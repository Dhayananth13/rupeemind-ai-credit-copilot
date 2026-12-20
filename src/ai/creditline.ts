import type { OfferResult } from '../types.ts';

export interface SplitPayment {
  /** Paid from the merchant's own bank account via UPI */
  fromOwn: number;
  /** Paid from the pre-sanctioned bank credit line via UPI */
  fromCredit: number;
  /** Part of the order neither source can cover right now */
  shortfall: number;
  /** Credit limit still unused after this payment */
  limitLeft: number;
  /** Estimated cost of the credit used, pro rata to the offer's total cost */
  estCost: number;
}

/**
 * Splits a distributor payment between the merchant's own money and the credit line.
 * One UPI payment uses one funding account, so the app makes two payments:
 * own money first, then the rest from the credit line, up to the unused limit.
 * Cost is charged only on the credit actually used.
 */
export function splitDistributorPayment(
  orderAmount: number,
  ownFunds: number,
  offer: OfferResult,
  alreadyUsed = 0
): SplitPayment {
  const order = Math.max(0, Math.round(orderAmount));
  const own = Math.max(0, Math.min(order, Math.round(ownFunds)));
  const available = Math.max(0, offer.loanAmount - alreadyUsed);
  const fromCredit = Math.min(order - own, available);
  const shortfall = order - own - fromCredit;
  const estCost = offer.loanAmount > 0 ? Math.round((offer.totalCost * fromCredit) / offer.loanAmount) : 0;
  return { fromOwn: own, fromCredit, shortfall, limitLeft: available - fromCredit, estCost };
}
