import type { ForecastResult, GapResult, Merchant, OfferResult, RiskPrediction } from '../types.ts';
import { formatINR } from '../utils/format.ts';

export const LENDING_PARTNER_NAME = 'Shakti Finance NBFC (Illustrative RBI-Registered Partner)';
const MIN_LOAN = 10000;
const MAX_LOAN = 500000;
const MAX_DAILY_REPAY_PCT = 12; // 12% cap

function getRiskMultiplier(score: number): number {
  if (score >= 85) return 1.0;
  if (score >= 70) return 0.8;
  if (score >= 55) return 0.6;
  return 0;
}

function getMonthlyRate(score: number): number {
  if (score >= 85) return 0.0125; // 1.25% flat/month equivalent
  if (score >= 70) return 0.0145;
  return 0.017;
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
    const improveTip =
      risk.score < 55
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
    };
  }

  const riskMultiplier = getRiskMultiplier(risk.score);
  const rawSized = Math.min(gap.gapAmount, maxEligibleBySales) * riskMultiplier;
  const rounded = Math.round(rawSized / 1000) * 1000;
  const loanAmount = Math.max(MIN_LOAN, Math.min(MAX_LOAN, rounded));

  const tenures: Array<60 | 90 | 120> = [60, 90, 120];
  const monthlyRate = getMonthlyRate(risk.score);
  const processingFeePct = risk.score >= 85 ? 0.012 : 0.015;

  let chosenTenure: 60 | 90 | 120 = 120;
  let chosenDailyPct = 0;
  let chosenInterest = 0;
  let chosenFee = 0;
  let chosenTotalCost = 0;
  let chosenSettlements = 0;

  for (const tenure of tenures) {
    const months = tenure / 30;
    const interest = Math.round(loanAmount * monthlyRate * months);
    const fee = Math.round(loanAmount * processingFeePct);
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
  // Annualised all-inclusive APR
  const apr = Math.round(((chosenTotalCost / loanAmount) * (365 / chosenTenure)) * 1000) / 10;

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
  };
}
