import type { IntegrityCheck, Merchant } from '../types.ts';

/** Thresholds for signs of pumped or circular QR volume */
export const TOP_PAYER_SHARE_LIMIT = 35; // % of 30-day QR value from top 3 payers
export const ROUND_AMOUNT_SHARE_LIMIT = 50; // % of payments in round amounts

/**
 * Flags merchants whose QR volume looks inflated to win a bigger loan:
 * a few payers paying repeatedly, or many round-figure payments.
 * A flag never auto-rejects for good: it holds the offer for human review.
 */
export function checkVolumeIntegrity(merchant: Merchant): IntegrityCheck {
  const reasons: string[] = [];
  if (merchant.topPayerSharePct > TOP_PAYER_SHARE_LIMIT) {
    reasons.push(
      `${merchant.topPayerSharePct}% of the last 30 days' QR value came from just 3 payers (limit ${TOP_PAYER_SHARE_LIMIT}%), a sign of circular payments.`
    );
  }
  if (merchant.roundAmountSharePct > ROUND_AMOUNT_SHARE_LIMIT) {
    reasons.push(
      `${merchant.roundAmountSharePct}% of payments were round amounts (limit ${ROUND_AMOUNT_SHARE_LIMIT}%), unusual for a ${merchant.category}.`
    );
  }
  return { flagged: reasons.length > 0, reasons };
}
