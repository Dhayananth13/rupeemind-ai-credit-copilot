import type { OfferResult } from '../types.ts';

/**
 * RBI circular RBI/2023-24/58, "Operation of Pre-Sanctioned Credit Lines at Banks through
 * UPI" (September 04, 2023, updated February 12, 2025):
 * - issued by a Scheduled Commercial Bank (payment banks and regional rural banks excluded;
 *   small finance banks are no longer excluded);
 * - to individuals, with the individual customer's prior consent;
 * - the bank's Board-approved policy sets the terms (credit limit, period, rate of interest).
 */
export const CREDIT_LINE_RULE = {
  circular: 'RBI/2023-24/58 (Sep 04, 2023, updated Feb 12, 2025)',
  eligibleIssuers: ['Scheduled commercial bank', 'Small finance bank'],
  excludedIssuers: ['Payments bank', 'Regional rural bank', 'NBFC'],
  borrower: 'Individuals only (sole-proprietor shops); not companies or partnership firms',
} as const;

export const CREDIT_LINE_BANK = 'Partner Bank (illustrative scheduled commercial bank)';

export type IssuerType = 'Scheduled commercial bank' | 'Small finance bank' | 'Payments bank' | 'Regional rural bank' | 'NBFC';
export type BorrowerType = 'Individual' | 'Company' | 'Partnership firm';

/** Whether a credit line on UPI is allowed for this issuer, borrower and consent state */
export function creditLineAllowed(issuer: IssuerType, borrower: BorrowerType, consent: boolean): { allowed: boolean; reason: string } {
  if (!(CREDIT_LINE_RULE.eligibleIssuers as readonly string[]).includes(issuer)) {
    return { allowed: false, reason: `${issuer}s cannot issue credit lines on UPI under ${CREDIT_LINE_RULE.circular}.` };
  }
  if (borrower !== 'Individual') {
    return { allowed: false, reason: 'Credit lines on UPI are issued to individuals only.' };
  }
  if (!consent) {
    return { allowed: false, reason: 'The customer must give prior consent to link the credit line to UPI.' };
  }
  return { allowed: true, reason: 'Allowed: bank-issued credit line to an individual, with prior consent.' };
}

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
