import type { OfferResult } from '../types.ts';

/**
 * Rewards reward good behaviour, never borrowing more:
 * - paying suppliers digitally earns the same points whether the money comes from the
 *   merchant's own account or the credit line;
 * - on-time repayment earns a cheaper, larger next limit;
 * - distributors earn points for being paid through Paytm and for bringing their shops in.
 * All values are illustrative team estimates, funded and capped from Paytm's marketing budget.
 */
export const REWARD_RULES = {
  merchantPointsPer100: 1, // 1 point per ₹100 paid to a supplier through Paytm
  merchantMonthlyCap: 500, // points per merchant per month
  distributorPointsPer100: 0.5, // points per ₹100 received from shops through Paytm
  distributorMonthlyCap: 2000,
  referralPoints: 200, // per shop that starts paying the distributor through Paytm
  pointValueINR: 0.25, // 1 point = ₹0.25 cashback (illustrative)
  onTimeAprCutPct: 0.25, // next limit priced 0.25 percentage points lower
  onTimeLimitUpPct: 20, // next limit 20% larger
  maxLimit: 500000,
} as const;

export interface MerchantRewards {
  points: number;
  cashbackINR: number;
  capped: boolean;
  nextLimitIfOnTime: number;
  nextAprIfOnTime: number;
}

/** Points come from total digital supplier payments, not from how much credit was used */
export function merchantRewards(offer: OfferResult, supplierPaymentsTotal: number): MerchantRewards {
  const raw = Math.floor(Math.max(0, supplierPaymentsTotal) / 100) * REWARD_RULES.merchantPointsPer100;
  const points = Math.min(raw, REWARD_RULES.merchantMonthlyCap);
  const nextLimit = Math.min(
    REWARD_RULES.maxLimit,
    Math.round((offer.loanAmount * (1 + REWARD_RULES.onTimeLimitUpPct / 100)) / 1000) * 1000
  );
  return {
    points,
    cashbackINR: Math.round(points * REWARD_RULES.pointValueINR),
    capped: raw > REWARD_RULES.merchantMonthlyCap,
    nextLimitIfOnTime: nextLimit,
    nextAprIfOnTime: Math.round((offer.apr - REWARD_RULES.onTimeAprCutPct) * 10) / 10,
  };
}

export interface DistributorRewards {
  points: number;
  cashbackINR: number;
  referralPoints: number;
}

export function distributorRewards(receivedTotal: number, shopsReferred: number): DistributorRewards {
  const paymentPoints = Math.min(
    Math.floor(Math.max(0, receivedTotal) / 100) * REWARD_RULES.distributorPointsPer100,
    REWARD_RULES.distributorMonthlyCap
  );
  const referralPoints = Math.max(0, shopsReferred) * REWARD_RULES.referralPoints;
  const points = paymentPoints + referralPoints;
  return { points, cashbackINR: Math.round(points * REWARD_RULES.pointValueINR), referralPoints };
}

export interface GrowthEstimate {
  shopsReached: number;
  newMerchants: number;
  monthlyRewardBudgetINR: number;
  costPerNewMerchantINR: number;
}

/** Two-sided growth: each distributor brings in some of the shops it supplies */
export function estimateGrowth(distributors: number, shopsPerDistributor: number, conversionPct: number): GrowthEstimate {
  const shopsReached = Math.round(distributors * shopsPerDistributor);
  const newMerchants = Math.round(shopsReached * (conversionPct / 100));
  const merchantMax = REWARD_RULES.merchantMonthlyCap * REWARD_RULES.pointValueINR;
  const distributorMax = REWARD_RULES.distributorMonthlyCap * REWARD_RULES.pointValueINR;
  const referralCost = newMerchants * REWARD_RULES.referralPoints * REWARD_RULES.pointValueINR;
  // Worst case: every new merchant and distributor hits the monthly cap
  const monthlyRewardBudgetINR = Math.round(newMerchants * merchantMax + distributors * distributorMax + referralCost);
  return {
    shopsReached,
    newMerchants,
    monthlyRewardBudgetINR,
    costPerNewMerchantINR: newMerchants > 0 ? Math.round(monthlyRewardBudgetINR / newMerchants) : 0,
  };
}
