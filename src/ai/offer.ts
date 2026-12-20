import type { ForecastResult, GapResult, Merchant, OfferResult, RiskPrediction } from '../types.ts';
import { formatINR } from '../utils/format.ts';
import { computeApr, interestForTargetApr } from './apr.ts';
import { checkVolumeIntegrity } from './integrity.ts';

export const LENDING_PARTNER_NAME = 'Shakti Finance NBFC (Illustrative RBI-Registered Partner)';
const MIN_LOAN = 10000;
const MAX_LOAN = 500000;
const MAX_DAILY_REPAY_PCT = 12; // 12% cap
const PROCESSING_FEE_PCT = 0.005; // 0.5%, deducted at disbursal
/** Lender rules written into the KFS: slow-week pause days are capped and cost nothing extra */
export const PAUSE_CAP_DAYS = 10;
export const MAX_EXTENSION_DAYS = 30;
/** Shops need this much Paytm QR history before a forecast-based offer */
export const MIN_HISTORY_MONTHS = 6;
/** Informal lender benchmark used for the comparison card (Murugan's moneylender) */
export const MONEYLENDER_MONTHLY_RATE = 0.03;

function getRiskMultiplier(score: number): number {
  if (score >= 85) return 1.0;
  if (score >= 70) return 0.8;
  if (score >= 55) return 0.6;
  return 0;
}

/** Risk-based all-inclusive APR (illustrative partner pricing) */
function getTargetApr(score: number): number {
  if (score >= 85) return 24;
  if (score >= 70) return 28;
  return 32;
}

function estimateSettlementsForTenure(forecast: ForecastResult, tenureDays: 60 | 90 | 120): number {
  const first30Sum = forecast.points.reduce((s, p) => s + p.forecast, 0);
  // Normalize baseline daily average excluding peak festival spike for conservative repayment sizing
  const nonFestDays = forecast.points.filter((p) => !p.isFestival);
  const normalDailyAvg =
    nonFestDays.length > 0
      ? nonFestDays.reduce((s, p) => s + p.forecast, 0) / nonFestDays.length
      : first30Sum / Math.max(1, forecast.points.length);

  if (tenureDays <= 30) return first30Sum;
  return first30Sum + normalDailyAvg * (tenureDays - 30);
}

export function buildOffer(
  merchant: Merchant,
  forecast: ForecastResult,
  gap: GapResult,
  risk: RiskPrediction
): OfferResult {
  const last90 = merchant.dailySettlements.slice(-90);
  const last90DaySales = Math.round(last90.reduce((a, b) => a + b, 0));
  const maxEligibleBySales = Math.round(last90DaySales * 0.25);

  const declineReasons: string[] = [];
  const shortHistory = merchant.monthsOnPaytm < MIN_HISTORY_MONTHS;
  if (shortHistory) {
    declineReasons.push(
      `Only ${merchant.monthsOnPaytm} months of Paytm QR history; a reliable sales forecast needs at least ${MIN_HISTORY_MONTHS}.`
    );
  }
  const integrity = checkVolumeIntegrity(merchant);
  if (integrity.flagged) {
    declineReasons.push(
      ...integrity.reasons.map((r) => `Held for human review: ${r}`)
    );
  }
  if (risk.score < 55) {
    declineReasons.push(
      `On-time repayment score (${risk.score}/100) is below the partner minimum threshold of 55.`
    );
  }
  if (merchant.isInSlowWeek) {
    declineReasons.push(
      'Merchant is currently in a slow sales week (>30% dip vs normal); offering new debt now risks strain.'
    );
  }

  if (declineReasons.length > 0) {
    const improveTip = shortHistory
      ? `Keep taking payments on the Paytm QR. A small starter limit based on similar shops is available now, and the full forecast-based offer unlocks at ${MIN_HISTORY_MONTHS} months.`
      : integrity.flagged
      ? 'A credit officer will review the payment pattern within 2 working days. Genuine shops are cleared and the offer is restored.'
      : risk.score < 55
        ? 'Keep daily Paytm QR settlements active for the next 30 days and maintain consistent Soundbox activity to cross score 55.'
        : 'Wait for 7 days of normal QR collections after this slow week ends; eligibility automatically refreshes.';
    return {
      status: 'Declined',
      eligible: false,
      loanAmount: 0,
      tenureDays: 90,
      dailyRepayPct: 0,
      interestCost: 0,
      processingFee: 0,
      totalCost: 0,
      apr: 0,
      riskMultiplier: 0,
      maxEligibleBySales,
      forecastSettlementsOverTenure: Math.round(estimateSettlementsForTenure(forecast, 90)),
      partnerName: LENDING_PARTNER_NAME,
      declineReasons,
      improveTip,
      pauseCapDays: PAUSE_CAP_DAYS,
      maxExtensionDays: MAX_EXTENSION_DAYS,
      integrityFlagged: integrity.flagged,
      moneylenderCost: 0,
      shortHistory,
      starterLimit: 0,
    };
  }

  if (!gap.hasGap) {
    return {
      status: 'Watch',
      eligible: false,
      loanAmount: 0,
      tenureDays: 90,
      dailyRepayPct: 0,
      interestCost: 0,
      processingFee: 0,
      totalCost: 0,
      apr: 0,
      riskMultiplier: getRiskMultiplier(risk.score),
      maxEligibleBySales,
      forecastSettlementsOverTenure: Math.round(estimateSettlementsForTenure(forecast, 90)),
      partnerName: LENDING_PARTNER_NAME,
      declineReasons: [
        `No working-capital gap above ₹5,000 detected for ${gap.festivalName}.`,
      ],
      improveTip: `Monitoring daily settlements. An offer unlocks automatically if projected cash falls more than ₹5,000 short of stock need.`,
      pauseCapDays: PAUSE_CAP_DAYS,
      maxExtensionDays: MAX_EXTENSION_DAYS,
      integrityFlagged: false,
      moneylenderCost: 0,
      shortHistory: false,
      starterLimit: 0,
    };
  }

  const riskMultiplier = getRiskMultiplier(risk.score);
  const rawSized = Math.min(gap.gapAmount, maxEligibleBySales) * riskMultiplier;
  const rounded = Math.round(rawSized / 1000) * 1000;
  const loanAmount = Math.max(MIN_LOAN, Math.min(MAX_LOAN, rounded));

  const tenures: Array<60 | 90 | 120> = [60, 90, 120];
  const targetApr = getTargetApr(risk.score);

  let chosenTenure: 60 | 90 | 120 = 120;
  let chosenDailyPct = 0;
  let chosenInterest = 0;
  let chosenFee = 0;
  let chosenTotalCost = 0;
  let chosenSettlements = 0;

  for (const tenure of tenures) {
    const fee = Math.round(loanAmount * PROCESSING_FEE_PCT);
    const interest = interestForTargetApr(loanAmount, fee, tenure, targetApr);
    const totalCost = interest + fee;
    const settlements = estimateSettlementsForTenure(forecast, tenure);
    const dailyPct = ((loanAmount + totalCost) / Math.max(1, settlements)) * 100;

    chosenTenure = tenure;
    chosenInterest = interest;
    chosenFee = fee;
    chosenTotalCost = totalCost;
    chosenSettlements = settlements;
    chosenDailyPct = dailyPct;

    if (dailyPct <= MAX_DAILY_REPAY_PCT) {
      break;
    }
  }

  // Hard cap at 12%
  const cappedDailyRepayPct = Math.min(MAX_DAILY_REPAY_PCT, Math.round(chosenDailyPct * 10) / 10);
  // All-inclusive APR on actual cash flows (fee deducted at disbursal, daily repayments)
  const apr = computeApr(loanAmount, chosenFee, loanAmount + chosenInterest, chosenTenure);

  return {
    status: 'Offer ready',
    eligible: true,
    loanAmount,
    tenureDays: chosenTenure,
    dailyRepayPct: cappedDailyRepayPct,
    interestCost: chosenInterest,
    processingFee: chosenFee,
    totalCost: chosenTotalCost,
    apr,
    riskMultiplier,
    maxEligibleBySales,
    forecastSettlementsOverTenure: Math.round(chosenSettlements),
    partnerName: LENDING_PARTNER_NAME,
    declineReasons: [],
    improveTip: `Sized at ${formatINR(loanAmount)} (${Math.round(riskMultiplier * 100)}% risk factor) so daily deduction stays at ${cappedDailyRepayPct}% of QR sales.`,
    pauseCapDays: PAUSE_CAP_DAYS,
    maxExtensionDays: MAX_EXTENSION_DAYS,
    integrityFlagged: false,
    moneylenderCost: Math.round(loanAmount * MONEYLENDER_MONTHLY_RATE * (chosenTenure / 30)),
    shortHistory: false,
    starterLimit: 0,
  };
}
