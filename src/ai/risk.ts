import type {
  CalibrationBucket,
  FeatureImportanceItem,
  Merchant,
  RiskFeatureReason,
  RiskModelReport,
  RiskPrediction,
  TestPredictionSample,
} from '../types.ts';

interface FeatureMeta {
  key: string;
  label: string;
}

const FEATURE_META: FeatureMeta[] = [
  { key: 'avgDailySales', label: 'Daily QR sales volume' },
  { key: 'salesVolatility', label: 'Sales volatility (CV)' },
  { key: 'monthsOnPaytm', label: 'Months active on Paytm QR' },
  { key: 'settlementRegularity', label: 'Settlement regularity' },
  { key: 'onTimeRepaymentRate', label: 'On-time payment record (loans or bills)' },
  { key: 'pastLoans', label: 'Past loans completed' },
  { key: 'hasSoundbox', label: 'Active Paytm Soundbox' },
  { key: 'bureauScore', label: 'Credit bureau score' },
  { key: 'isNewToCredit', label: 'New-to-credit profile' },
];

export interface MerchantRawFeatures {
  values: number[];
  avgDailySales: number;
  salesVolatility: number;
  settlementRegularity: number;
  isNewToCredit: boolean;
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

export function extractRawFeatures(merchant: Merchant, bureauMean: number): MerchantRawFeatures {
  const s = merchant.dailySettlements;
  const n = s.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += s[i];
  const avgDailySales = sum / Math.max(1, n);

  let sqDiff = 0;
  let activeDays = 0;
  const activeThreshold = Math.max(300, avgDailySales * 0.22);
  for (let i = 0; i < n; i++) {
    const d = s[i] - avgDailySales;
    sqDiff += d * d;
    if (s[i] >= activeThreshold) activeDays++;
  }
  const salesVolatility = Math.sqrt(sqDiff / Math.max(1, n)) / Math.max(1, avgDailySales);
  const settlementRegularity = activeDays / Math.max(1, n);
  const isNewToCredit = merchant.bureauScore === null;
  const bureauValue = isNewToCredit ? bureauMean : merchant.bureauScore!;

  const values = [
    avgDailySales,
    salesVolatility,
    merchant.monthsOnPaytm,
    settlementRegularity,
    merchant.onTimeRepaymentRate,
    merchant.pastLoans,
    merchant.hasSoundbox ? 1 : 0,
    bureauValue,
    isNewToCredit ? 1 : 0,
  ];

  return {
    values,
    avgDailySales,
    salesVolatility,
    settlementRegularity,
    isNewToCredit,
  };
}

/** Exact ROC AUC using Mann-Whitney U statistic with tie handling */
function computeAUC(labels: number[], probs: number[]): number {
  const pairs = labels.map((label, i) => ({ label, prob: probs[i] }));
  pairs.sort((a, b) => a.prob - b.prob);

  let posCount = 0;
  let negCount = 0;
  for (const p of pairs) {
    if (p.label === 1) posCount++;
    else negCount++;
  }
  if (posCount === 0 || negCount === 0) return 0.5;

  let rankSumPos = 0;
  let i = 0;
  while (i < pairs.length) {
    let j = i;
    while (j < pairs.length && pairs[j].prob === pairs[i].prob) j++;
    const avgRank = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) {
      if (pairs[k].label === 1) rankSumPos += avgRank;
    }
    i = j;
  }

  return (rankSumPos - (posCount * (posCount + 1)) / 2) / (posCount * negCount);
}

function buildReasonText(meta: FeatureMeta, merchant: Merchant, raw: MerchantRawFeatures, impact: number): string {
  const sign = impact >= 0 ? `+${impact}` : `−${Math.abs(impact)}`;
  switch (meta.key) {
    case 'monthsOnPaytm':
      return impact >= 0
        ? `Steady Paytm QR history for ${merchant.monthsOnPaytm} months (${sign})`
        : `Paytm QR history of ${merchant.monthsOnPaytm} months, below the portfolio average (${sign})`;
    case 'onTimeRepaymentRate': {
      const what = merchant.bureauScore === null ? 'bill & recharge payments on Paytm' : 'loan instalments';
      return impact >= 0
        ? `${Math.round(merchant.onTimeRepaymentRate * 100)}% on-time ${what} (${sign})`
        : `Only ${Math.round(merchant.onTimeRepaymentRate * 100)}% on-time ${what} (${sign})`;
    }
    case 'settlementRegularity':
      return impact >= 0
        ? `${Math.round(raw.settlementRegularity * 100)}% active daily settlements (${sign})`
        : `Irregular settlement days (${Math.round(raw.settlementRegularity * 100)}% active) (${sign})`;
    case 'salesVolatility':
      return impact >= 0
        ? `Low sales volatility (${Math.round(raw.salesVolatility * 100)}% CV) (${sign})`
        : `Higher sales swing (${Math.round(raw.salesVolatility * 100)}% CV) (${sign})`;
    case 'hasSoundbox':
      return merchant.hasSoundbox
        ? `Active Paytm Soundbox engagement (${sign})`
        : `No Paytm Soundbox device (${sign})`;
    case 'isNewToCredit':
      return merchant.bureauScore === null
        ? `New to credit, scored via QR data (${sign})`
        : `Existing credit bureau file (${sign})`;
    case 'bureauScore':
      return merchant.bureauScore === null
        ? `Bureau score imputed from QR cohort (${sign})`
        : `Bureau score ${merchant.bureauScore} (${sign})`;
    case 'avgDailySales':
      return impact >= 0
        ? `Strong daily QR turnover (${sign})`
        : `Modest daily QR turnover (${sign})`;
    case 'pastLoans':
      if (merchant.pastLoans === 0) return `No past formal loans (${sign})`;
      return impact >= 0
        ? `${merchant.pastLoans} prior loan cycles completed (${sign})`
        : `${merchant.pastLoans} past loans exposure (${sign})`;
    default:
      return `${meta.label} (${sign})`;
  }
}

export function trainRiskModel(merchants: Merchant[]): RiskModelReport {
  // Compute bureau mean from non-null records in training split (80/20 split: i % 5 !== 0 is train)
  const trainIndices: number[] = [];
  const testIndices: number[] = [];
  for (let i = 0; i < merchants.length; i++) {
    // Keep hero merchant in test set or train set cleanly; using deterministic 80/20 split
    if (i % 5 === 0 && i !== 0) {
      testIndices.push(i);
    } else if (i === 0) {
      testIndices.push(i);
    } else {
      trainIndices.push(i);
    }
  }

  let bureauSum = 0;
  let bureauCount = 0;
  for (const idx of trainIndices) {
    const b = merchants[idx].bureauScore;
    if (b !== null) {
      bureauSum += b;
      bureauCount++;
    }
  }
  const bureauMean = bureauCount > 0 ? bureauSum / bureauCount : 715;

  const rawAll = merchants.map((m) => extractRawFeatures(m, bureauMean));
  const numFeatures = FEATURE_META.length;

  // Standardize using ONLY training split stats
  const means = new Array(numFeatures).fill(0);
  const stds = new Array(numFeatures).fill(0);
  for (const idx of trainIndices) {
    const vals = rawAll[idx].values;
    for (let f = 0; f < numFeatures; f++) means[f] += vals[f];
  }
  for (let f = 0; f < numFeatures; f++) means[f] /= trainIndices.length;

  for (const idx of trainIndices) {
    const vals = rawAll[idx].values;
    for (let f = 0; f < numFeatures; f++) {
      const diff = vals[f] - means[f];
      stds[f] += diff * diff;
    }
  }
  for (let f = 0; f < numFeatures; f++) {
    stds[f] = Math.sqrt(stds[f] / trainIndices.length) || 1;
  }

  const Xtrain = trainIndices.map((idx) => rawAll[idx].values.map((v, f) => (v - means[f]) / stds[f]));
  const ytrain = trainIndices.map((idx) => merchants[idx].defaulted);

  const weights = new Array(numFeatures).fill(0);
  let bias = -1.2;

  const epochs = 500;
  const lr = 0.28;
  const l2 = 0.008;
  const m = Xtrain.length;

  for (let ep = 0; ep < epochs; ep++) {
    const gradW = new Array(numFeatures).fill(0);
    let gradB = 0;

    for (let i = 0; i < m; i++) {
      const xi = Xtrain[i];
      let z = bias;
      for (let f = 0; f < numFeatures; f++) z += weights[f] * xi[f];
      const pred = sigmoid(z);
      const err = pred - ytrain[i];
      gradB += err;
      for (let f = 0; f < numFeatures; f++) gradW[f] += err * xi[f];
    }

    const stepLr = lr / (1 + ep * 0.002);
    bias -= stepLr * (gradB / m);
    for (let f = 0; f < numFeatures; f++) {
      weights[f] -= stepLr * (gradW[f] / m + l2 * weights[f]);
    }
  }

  // Evaluate on held-out 20% test set
  const testLabels: number[] = [];
  const testProbs: number[] = [];
  let correctCount = 0;

  for (const idx of testIndices) {
    const x = rawAll[idx].values.map((v, f) => (v - means[f]) / stds[f]);
    let z = bias;
    for (let f = 0; f < numFeatures; f++) z += weights[f] * x[f];
    const pDefault = sigmoid(z);
    const label = merchants[idx].defaulted;
    testLabels.push(label);
    testProbs.push(pDefault);
    const predLabel = pDefault >= 0.5 ? 1 : 0;
    if (predLabel === label) correctCount++;
  }

  const auc = Math.round(computeAUC(testLabels, testProbs) * 1000) / 1000;
  const accuracy = Math.round((correctCount / Math.max(1, testIndices.length)) * 1000) / 10;
  const positiveRate = Math.round((ytrain.reduce((a, b) => a + b, 0) / Math.max(1, m)) * 1000) / 10;

  // 10-bucket calibration curve on test set
  const testPairs = testProbs.map((prob, i) => ({ prob, label: testLabels[i] }));
  testPairs.sort((a, b) => a.prob - b.prob);
  const calibration: CalibrationBucket[] = [];
  const bucketCount = 10;
  const bucketSize = Math.max(1, Math.floor(testPairs.length / bucketCount));

  for (let b = 0; b < bucketCount; b++) {
    const start = b * bucketSize;
    const end = b === bucketCount - 1 ? testPairs.length : Math.min(testPairs.length, start + bucketSize);
    const slice = testPairs.slice(start, end);
    if (slice.length === 0) continue;
    const avgPred = (slice.reduce((s, p) => s + p.prob, 0) / slice.length) * 100;
    const avgActual = (slice.reduce((s, p) => s + p.label, 0) / slice.length) * 100;
    calibration.push({
      bucket: `D${b + 1}`,
      predictedDefaultPct: Math.round(avgPred * 10) / 10,
      actualDefaultPct: Math.round(avgActual * 10) / 10,
      count: slice.length,
    });
  }

  const featureImportance: FeatureImportanceItem[] = FEATURE_META.map((meta, f) => ({
    feature: meta.key,
    label: meta.label,
    weight: Math.round(weights[f] * 1000) / 1000,
    absWeight: Math.round(Math.abs(weights[f]) * 1000) / 1000,
    direction: (weights[f] <= 0 ? 'reduces_risk' : 'increases_risk') as FeatureImportanceItem['direction'],
  })).sort((a, b) => b.absWeight - a.absWeight);

  const samplePredictions: TestPredictionSample[] = testIndices.slice(0, 10).map((idx, pos) => {
    const mc = merchants[idx];
    const pDef = testProbs[pos];
    const predLabel = pDef >= 0.5 ? 1 : 0;
    return {
      id: mc.id,
      shopName: mc.shopName,
      city: mc.city,
      isNewToCredit: mc.bureauScore === null,
      predictedScore: Math.round((1 - pDef) * 100),
      predictedDefaultPct: Math.round(pDef * 1000) / 10,
      actualDefaulted: mc.defaulted,
      correct: predLabel === mc.defaulted,
    };
  });

  // Weight index 4 is onTimeRepaymentRate; negative weight means higher rate lowers default prob (raises score)
  const monotonicOnTimePassed = weights[4] < 0;

  return {
    auc,
    accuracy,
    trainSize: trainIndices.length,
    testSize: testIndices.length,
    positiveRate,
    calibration,
    featureImportance,
    samplePredictions,
    weights,
    bias,
    means,
    stds,
    bureauMean,
    monotonicOnTimePassed,
  };
}

export function predictRisk(merchant: Merchant, model: RiskModelReport): RiskPrediction {
  const raw = extractRawFeatures(merchant, model.bureauMean);
  const standardized = raw.values.map((v, f) => (v - model.means[f]) / model.stds[f]);

  let z = model.bias;
  const allContributions: RiskFeatureReason[] = [];

  for (let f = 0; f < FEATURE_META.length; f++) {
    const contribLogit = model.weights[f] * standardized[f];
    z += contribLogit;
    // Invert sign so positive points = higher on-time repayment score
    const points = Math.round(-contribLogit * 14);
    const meta = FEATURE_META[f];
    allContributions.push({
      feature: meta.key,
      label: buildReasonText(meta, merchant, raw, points),
      impact: points,
    });
  }

  const defaultProbability = sigmoid(z);
  const score = Math.max(1, Math.min(99, Math.round((1 - defaultProbability) * 100)));

  // Pick top 3 most impactful reasons (excluding imputed bureauScore for new-to-credit to keep clear)
  const filtered = merchant.bureauScore === null
    ? allContributions.filter((c) => c.feature !== 'bureauScore')
    : allContributions.filter((c) => c.feature !== 'isNewToCredit');

  const sortedByAbs = [...filtered].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
  const reasons = sortedByAbs.slice(0, 3);

  return {
    defaultProbability: Math.round(defaultProbability * 1000) / 1000,
    score,
    reasons,
    allContributions: sortedByAbs,
    isNewToCredit: raw.isNewToCredit,
    avgDailySales: Math.round(raw.avgDailySales),
    salesVolatility: Math.round(raw.salesVolatility * 1000) / 1000,
    settlementRegularity: Math.round(raw.settlementRegularity * 1000) / 1000,
  };
}
