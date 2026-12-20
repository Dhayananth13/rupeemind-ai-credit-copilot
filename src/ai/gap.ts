import type { ForecastResult, GapResult, Merchant, MerchantCategory } from '../types.ts';
import { formatINR } from '../utils/format.ts';

const GAP_THRESHOLD_INR = 5000;
export const STOCK_MULTIPLIER = 1.5; // 1.5 × expected festival sales for 7 days

/** Categories where pre-festival inventory restocking creates a genuine working-capital surge */
export const FESTIVAL_STOCK_CATEGORIES: ReadonlySet<MerchantCategory> = new Set([
  'kirana',
  'mobile & recharge shop',
  'fruit & vegetable',
  'food stall',
]);

export function detectCashGap(merchant: Merchant, forecast: ForecastResult): GapResult {
  const settlements = merchant.dailySettlements;

  // Base available cash on actual 30-day settlement history minus merchant-specific running costs & float retention
  const last30 = settlements.slice(-30);
  const last30Settlements = last30.reduce((a, b) => a + b, 0);
  const runningCosts30d = last30Settlements * merchant.runningCostRatio;
  const availableCash = Math.max(
    0,
    Math.round((last30Settlements - runningCosts30d) * merchant.cashBufferFactor)
  );

  // Also expose 14-day running costs slice for display continuity
  const last14 = settlements.slice(-14);
  const runningCosts14d = Math.round(last14.reduce((a, b) => a + b, 0) * merchant.runningCostRatio);

  const appliesFestivalStock = FESTIVAL_STOCK_CATEGORIES.has(merchant.category);

  // Non-festival-surge categories (e.g. pharmacy, tailor) do not face festive bulk-stock gaps
  if (!appliesFestivalStock) {
    return {
      hasGap: false,
      gapAmount: 0,
      daysUntilGap: merchant.upcomingFestivalDaysAhead,
      stockNeed: 0,
      availableCash,
      expectedFestivalSales7d: 0,
      runningCosts14d,
      festivalName: merchant.upcomingFestivalName,
      last30Settlements: Math.round(last30Settlements),
      runningCostRatio: merchant.runningCostRatio,
      cashBufferFactor: merchant.cashBufferFactor,
      stockMultiplier: STOCK_MULTIPLIER,
      reason: `No ${merchant.upcomingFestivalName} bulk-stock surge applies for ${merchant.category}; actual cash reserve is ${formatINR(availableCash)}.`,
    };
  }

  // Take 7 peak upcoming festival days from the forecast
  const festDays = forecast.points.filter((p) => p.isFestival);
  let expectedFestivalSales7d = 0;

  if (festDays.length >= 7) {
    expectedFestivalSales7d = festDays.slice(0, 7).reduce((sum, p) => sum + p.forecast, 0);
  } else if (festDays.length > 0) {
    const avgFest = festDays.reduce((sum, p) => sum + p.forecast, 0) / festDays.length;
    expectedFestivalSales7d = avgFest * 7;
  } else {
    const avgNormal = forecast.points.slice(0, 7).reduce((sum, p) => sum + p.forecast, 0) / 7;
    expectedFestivalSales7d = avgNormal * (1 + forecast.festivalUpliftLearned) * 7;
  }

  expectedFestivalSales7d = Math.round(expectedFestivalSales7d);
  const stockNeed = Math.round(STOCK_MULTIPLIER * expectedFestivalSales7d);
  const rawGap = Math.max(0, stockNeed - availableCash);
  const hasGap = rawGap > GAP_THRESHOLD_INR;
  const daysUntilGap = merchant.upcomingFestivalDaysAhead;

  const reason = hasGap
    ? `${merchant.upcomingFestivalName} stock need (${formatINR(stockNeed)}) exceeds retained cash (${formatINR(availableCash)}, ${Math.round(merchant.runningCostRatio * 100)}% cost ratio) in ${daysUntilGap} days.`
    : `Retained cash (${formatINR(availableCash)}) covers projected ${merchant.upcomingFestivalName} stock need (${formatINR(stockNeed)}).`;

  return {
    hasGap,
    gapAmount: Math.round(rawGap),
    daysUntilGap,
    stockNeed,
    availableCash,
    expectedFestivalSales7d,
    runningCosts14d,
    festivalName: merchant.upcomingFestivalName,
    last30Settlements: Math.round(last30Settlements),
    runningCostRatio: merchant.runningCostRatio,
    cashBufferFactor: merchant.cashBufferFactor,
    stockMultiplier: STOCK_MULTIPLIER,
    reason,
  };
}
