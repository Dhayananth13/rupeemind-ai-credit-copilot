import type { ForecastPoint, ForecastResult, Merchant, PortfolioBacktestSummary } from '../types.ts';

const SEASON_LEN = 7;
const Z_80 = 1.2816; // 80% two-sided prediction interval

function fitHoltWintersAdditive(
  series: number[],
  alpha = 0.2,
  beta = 0.008,
  gamma = 0.14
): {
  level: number;
  trend: number;
  seasonals: number[];
  residualStd: number;
} {
  const n = series.length;
  if (n < SEASON_LEN * 2) {
    const avg = series.reduce((a, b) => a + b, 0) / Math.max(1, n);
    return {
      level: avg,
      trend: 0,
      seasonals: new Array(SEASON_LEN).fill(0),
      residualStd: Math.max(150, avg * 0.1),
    };
  }

  // Initialize level and trend from first two full weeks
  let sumW1 = 0;
  let sumW2 = 0;
  for (let i = 0; i < SEASON_LEN; i++) {
    sumW1 += series[i];
    sumW2 += series[SEASON_LEN + i];
  }
  const avgW1 = sumW1 / SEASON_LEN;
  const avgW2 = sumW2 / SEASON_LEN;

  let level = avgW1;
  let trend = (avgW2 - avgW1) / SEASON_LEN;

  // Initialize seasonal components using median-filtered weeks across full training series
  const globalSorted = [...series].sort((a, b) => a - b);
  const globalMedian = globalSorted[Math.floor(globalSorted.length / 2)] || avgW1;
  const seasonals = new Array(SEASON_LEN).fill(0);
  const seasonCounts = new Array(SEASON_LEN).fill(0);
  const totalWeeks = Math.floor(n / SEASON_LEN);
  for (let w = 0; w < totalWeeks; w++) {
    let wMean = 0;
    for (let j = 0; j < SEASON_LEN; j++) wMean += series[w * SEASON_LEN + j];
    wMean /= SEASON_LEN;
    // Skip anomalous festival/slow weeks during seasonal initialization
    if (wMean < globalMedian * 0.72 || wMean > globalMedian * 1.28) continue;
    for (let j = 0; j < SEASON_LEN; j++) {
      seasonals[j] += series[w * SEASON_LEN + j] - wMean;
      seasonCounts[j] += 1;
    }
  }
  for (let j = 0; j < SEASON_LEN; j++) {
    seasonals[j] = seasonCounts[j] > 0 ? seasonals[j] / seasonCounts[j] : 0;
  }

  const residuals: number[] = [];

  for (let t = 0; t < n; t++) {
    const sIdx = t % SEASON_LEN;
    const prevSeasonal = seasonals[sIdx];
    const yHat = Math.max(1, level + trend + prevSeasonal);
    const y = series[t];

    // Robust damping on extreme outliers (slow weeks / festival spikes) so level stays clean
    const rawResidual = y - yHat;
    const maxAbs = Math.max(500, Math.abs(level) * 0.22);
    const clampedErr = Math.max(-maxAbs, Math.min(maxAbs, rawResidual));
    if (t >= SEASON_LEN * 2) {
      residuals.push(rawResidual);
    }

    const prevLevel = level;
    level = alpha * (y - prevSeasonal - (rawResidual - clampedErr) * 0.85) + (1 - alpha) * (level + trend);
    trend = beta * (level - prevLevel) + (1 - beta) * trend;
    const maxTrend = Math.max(8, Math.abs(level) * 0.0025);
    trend = Math.max(-maxTrend, Math.min(maxTrend, trend));
    seasonals[sIdx] = gamma * ((y - rawResidual + clampedErr) - level) + (1 - gamma) * prevSeasonal;
  }

  // Re-center seasonals so their sum is zero
  const seasonalMean = seasonals.reduce((a, b) => a + b, 0) / SEASON_LEN;
  for (let j = 0; j < SEASON_LEN; j++) {
    seasonals[j] -= seasonalMean;
  }

  // Residual std (robust blend so confidence interval matches typical forecast error)
  const sqErr = residuals.reduce((acc, r) => acc + r * r, 0);
  const rawStd = Math.sqrt(sqErr / Math.max(1, residuals.length));
  const absSorted = residuals.map((r) => Math.abs(r)).sort((a, b) => a - b);
  const madStd = (absSorted[Math.floor(absSorted.length * 0.5)] || rawStd * 0.7) * 1.4826;
  const residualStd = Math.max(level * 0.05, Math.min(rawStd, madStd * 1.55));

  return { level, trend, seasonals, residualStd };
}

function learnFestivalUplift(series: number[], start: number, length: number, fallback: number): number {
  const trainLen = series.length;
  if (start + length > trainLen || start < 14) {
    return fallback * 0.85;
  }
  const preSlice = series.slice(Math.max(0, start - 14), start);
  const festSlice = series.slice(start, start + length);
  const preAvg = preSlice.reduce((a, b) => a + b, 0) / Math.max(1, preSlice.length);
  const festAvg = festSlice.reduce((a, b) => a + b, 0) / Math.max(1, festSlice.length);
  if (preAvg <= 0) return fallback * 0.85;
  const observedLift = (festAvg - preAvg) / preAvg;
  // Keep observed lift inside realistic bounds [0.0, 1.35] so low-intensity shops stay modest
  return Math.max(0.0, Math.min(1.35, (observedLift / 0.72) * 0.85));
}

export function forecastMerchant(merchant: Merchant, horizonDays = 30): ForecastResult {
  const settlements = merchant.dailySettlements;
  const n = settlements.length; // 180

  // ---- Backtest: train on days 1..150 (index 0..149), predict 151..180 (index 150..179) ----
  const split = 150;
  const trainSeries = settlements.slice(0, split);
  const testActuals = settlements.slice(split, n);
  const btModel = fitHoltWintersAdditive(trainSeries);

  const btPreds: number[] = [];
  const btLowers: number[] = [];
  const btUppers: number[] = [];
  let mapeSum = 0;
  let validMapeCount = 0;
  let coveredCount = 0;

  for (let h = 1; h <= testActuals.length; h++) {
    const dayIdx = split + h - 1;
    const basePred = Math.max(100, btModel.level + btModel.trend * h + btModel.seasonals[dayIdx % SEASON_LEN]);
    const bandHalf = Z_80 * btModel.residualStd * Math.sqrt(1 + 0.03 * h);
    const lower = Math.max(0, basePred - bandHalf);
    const upper = basePred + bandHalf;

    btPreds.push(Math.round(basePred));
    btLowers.push(Math.round(lower));
    btUppers.push(Math.round(upper));

    const actual = testActuals[h - 1];
    if (actual > basePred * 0.3) {
      mapeSum += Math.abs(actual - basePred) / actual;
      validMapeCount++;
    }
    if (actual >= lower && actual <= upper) {
      coveredCount++;
    }
  }

  const backtestMape = validMapeCount > 0 ? (mapeSum / validMapeCount) * 100 : 12;
  const backtestCoverage = testActuals.length > 0 ? (coveredCount / testActuals.length) * 100 : 80;

  // ---- Full forecast: train on all 180 days, predict next 30 days ----
  const fullModel = fitHoltWintersAdditive(settlements);
  const festivalUpliftLearned = learnFestivalUplift(
    settlements,
    merchant.festivalHistoryStart,
    merchant.festivalHistoryLength,
    merchant.festivalUplift
  );

  // Use a blend of learned historical festival uplift and merchant festival profile
  const effectiveLift = 0.55 * festivalUpliftLearned + 0.45 * merchant.festivalUplift;

  const points: ForecastPoint[] = [];
  const festStart = merchant.upcomingFestivalDaysAhead;
  const festEnd = festStart + merchant.upcomingFestivalLength - 1;

  for (let h = 1; h <= horizonDays; h++) {
    const dayIdx = n + h - 1;
    const isFestival = h >= festStart && h <= festEnd;
    const isSlowWeek =
      merchant.upcomingSlowWeekOffset !== null &&
      h >= merchant.upcomingSlowWeekOffset &&
      h < merchant.upcomingSlowWeekOffset + 7;

    let point = Math.max(150, fullModel.level + fullModel.trend * h + fullModel.seasonals[dayIdx % SEASON_LEN]);

    if (isFestival) {
      const progress = (h - festStart) / Math.max(1, merchant.upcomingFestivalLength - 1);
      const bell = Math.sin(progress * Math.PI) * 0.42 + 0.58;
      point *= 1 + effectiveLift * bell;
    }

    const bandHalf = Z_80 * fullModel.residualStd * Math.sqrt(1 + 0.03 * h);
    const forecastVal = Math.round(point);

    points.push({
      day: dayIdx + 1,
      dayOffset: h,
      label: `Day +${h}`,
      forecast: forecastVal,
      lower: Math.max(0, Math.round(point - bandHalf)),
      upper: Math.round(point + bandHalf),
      isFestival,
      isSlowWeek,
    });
  }

  return {
    points,
    residualStd: fullModel.residualStd,
    backtestMape: Math.round(backtestMape * 10) / 10,
    backtestCoverage: Math.round(backtestCoverage * 10) / 10,
    festivalUpliftLearned: Math.round(effectiveLift * 100) / 100,
    backtestActuals: testActuals,
    backtestPreds: btPreds,
    backtestLowers: btLowers,
    backtestUppers: btUppers,
  };
}

export function summarizePortfolioBacktest(forecasts: ForecastResult[]): PortfolioBacktestSummary {
  const mapes = forecasts.map((f) => f.backtestMape).sort((a, b) => a - b);
  const avgMape = mapes.reduce((a, b) => a + b, 0) / Math.max(1, mapes.length);
  const medianMape = mapes[Math.floor(mapes.length / 2)] || 0;
  const coveragePct = forecasts.reduce((a, f) => a + f.backtestCoverage, 0) / Math.max(1, forecasts.length);
  return {
    avgMape: Math.round(avgMape * 10) / 10,
    medianMape: Math.round(medianMape * 10) / 10,
    coveragePct: Math.round(coveragePct * 10) / 10,
    merchantsEvaluated: forecasts.length,
  };
}
