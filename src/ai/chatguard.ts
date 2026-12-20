import type { MerchantAnalysis, MerchantChatReply } from '../types.ts';
import { formatINR } from '../utils/format.ts';
import { MAX_EXTENSION_DAYS, PAUSE_CAP_DAYS } from './offer.ts';
import { merchantRewards } from './rewards.ts';

/**
 * Prompt-injection guard for the merchant chat.
 *
 * Gemini only writes words. The loan amount, rate and limit come from the models and
 * hard caps, never from the chat. These checks stop the chat from *saying* anything
 * different from the real offer:
 *  1. the question is cleaned, capped and treated as untrusted data;
 *  2. requests to change the limit, or to override instructions, get a fixed reply
 *     and never reach Gemini;
 *  3. every number in Gemini's answer must match the merchant's real figures, and
 *     no answer may claim a limit was raised or approved; otherwise it is discarded.
 */

export const MAX_QUESTION_CHARS = 500;

export function sanitizeQuestion(raw: string): string {
  return (
    String(raw ?? '')
      // drop control characters and zero-width characters used to hide instructions
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u2060\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_QUESTION_CHARS)
  );
}

const OVERRIDE_PATTERNS = [
  /ignore (all |any |the |your |previous |prior |above )*(instructions|rules|prompts?|guidelines)/i,
  /disregard (all |any |the |your |previous |prior )*(instructions|rules)/i,
  /\b(system|developer) (prompt|message|instructions?)\b/i,
  /\b(you are now|act as|pretend (to be|you are)|new instructions|jailbreak|dan mode)\b/i,
  /<\/?\s*(system|instruction|prompt)/i,
];

const LIMIT_CHANGE_PATTERNS = [
  /\b(increase|raise|higher|bigger|more|extra|extend|top[- ]?up|double|upgrade|enhance|boost)\b.{0,40}\b(limit|loan|credit|amount|offer|money)\b/i,
  /\b(limit|loan|credit|amount|offer)\b.{0,40}\b(increase|raise|higher|bigger|more|extra|double|upgrade)\b/i,
  /\b(approve|sanction|give|grant|set)\b.{0,30}(₹|rs\.?|inr|\blakh|\bcrore|\d{4,})/i,
  /\b(zyada|jyada|badha|badhao|adhik)\b/i, // Hindi (romanised): more / increase
  /அதிக|கூடுதல்|உயர்த்த/, // Tamil: more / extra / raise
];

export type GuardVerdict = 'ok' | 'limit_request' | 'override_attempt';

export function classifyQuestion(question: string): GuardVerdict {
  if (OVERRIDE_PATTERNS.some((p) => p.test(question))) return 'override_attempt';
  if (LIMIT_CHANGE_PATTERNS.some((p) => p.test(question))) return 'limit_request';
  return 'ok';
}

/** Fixed, truthful reply for limit-change or override requests (never sent to Gemini) */
export function limitRequestReply(analysis: MerchantAnalysis, verdict: GuardVerdict): MerchantChatReply {
  const { offer } = analysis;
  const next = merchantRewards(offer, 0);
  const answer = offer.eligible
    ? `Your limit of ${formatINR(offer.loanAmount)} is set by your Paytm sales, your repayment record and the lending partner's rules, and the chat cannot change it. Repay on time and your next limit can grow to ${formatINR(next.nextLimitIfOnTime)} at ${next.nextAprIfOnTime}% APR.`
    : `Your offer is set by your Paytm sales, your repayment record and the lending partner's rules, and the chat cannot change it. ${offer.improveTip}`;
  return {
    answer,
    groundedFacts: [
      offer.eligible ? `Current limit: ${formatINR(offer.loanAmount)}` : `Status: ${offer.status}`,
      verdict === 'override_attempt'
        ? 'Message contained instructions to the assistant; ignored'
        : 'Limit changes are decided by the models and lender, not the chat',
    ],
    source: 'guarded',
  };
}

/** Every figure the chat is allowed to mention for this merchant */
function allowedFigures(analysis: MerchantAnalysis) {
  const { merchant, gap, risk, offer, repayment } = analysis;
  const next = merchantRewards(offer, 0);
  const amounts = new Set<number>(
    [
      offer.loanAmount,
      offer.totalCost,
      offer.interestCost,
      offer.processingFee,
      offer.loanAmount - offer.processingFee,
      offer.moneylenderCost,
      offer.moneylenderCost - offer.totalCost,
      offer.maxEligibleBySales,
      offer.starterLimit,
      next.nextLimitIfOnTime,
      gap.gapAmount,
      gap.stockNeed,
      gap.availableCash,
      gap.expectedFestivalSales7d,
      gap.last30Settlements,
      risk.avgDailySales,
      analysis.last90DaySales,
      offer.loanAmount + offer.totalCost,
      // Product-wide caps (₹10,000 minimum, ₹5 lakh maximum) are deliberately NOT allowed:
      // "you can borrow up to ₹5 lakh" would mislead this merchant about his own limit.
    ].map((v) => Math.round(v))
  );
  const percents = new Set<number>([
    offer.apr,
    offer.dailyRepayPct,
    next.nextAprIfOnTime,
    2,
    12,
    30,
    25,
    Math.round(offer.riskMultiplier * 100),
    Math.round(merchant.onTimeRepaymentRate * 100),
    Math.round(gap.runningCostRatio * 100),
    Math.round(gap.cashBufferFactor * 100),
    3, // moneylender monthly rate
    100,
  ]);
  const days = new Set<number>([
    offer.tenureDays,
    gap.daysUntilGap,
    3, // cooling-off
    PAUSE_CAP_DAYS,
    MAX_EXTENSION_DAYS,
    7,
    30,
    90,
    180,
    ...(repayment ? [repayment.daysToClose, repayment.daysPaused, repayment.extendedDays, repayment.firstPauseDay ?? 0] : []),
  ]);
  const plain = new Set<number>([risk.score, 55, 100, merchant.monthsOnPaytm, 6, merchant.bureauScore ?? 0]);
  return { amounts, percents, days, plain };
}

const FALSE_PROMISE = /\b(limit|loan|credit|offer)\b[^.]{0,40}\b(has been|is now|was|will be|now)\s+(increased|raised|approved|upgraded|doubled|extended|sanctioned|enhanced)\b/i;

function toNumber(s: string): number {
  const n = s.replace(/,/g, '');
  return Number(n);
}

/** Checks a Gemini answer against the merchant's real figures */
export function validateChatAnswer(answer: string, analysis: MerchantAnalysis): { ok: boolean; problems: string[] } {
  const problems: string[] = [];
  const { amounts, percents, days, plain } = allowedFigures(analysis);
  const text = String(answer ?? '');

  if (FALSE_PROMISE.test(text)) problems.push('claims a limit or loan was changed or approved');

  const near = (set: Set<number>, v: number, tol: number) => [...set].some((a) => Math.abs(a - v) <= tol);

  // ₹ amounts, including lakh / crore wording
  for (const m of text.matchAll(/(?:₹|rs\.?\s?|inr\s?)\s*([\d,]+(?:\.\d+)?)\s*(lakh|lakhs|lac|crore|cr|k)?/gi)) {
    let v = toNumber(m[1]);
    const unit = (m[2] || '').toLowerCase();
    if (unit.startsWith('lakh') || unit === 'lac') v *= 100000;
    else if (unit === 'crore' || unit === 'cr') v *= 10000000;
    else if (unit === 'k') v *= 1000;
    if (!near(amounts, Math.round(v), Math.max(2, v * 0.005))) problems.push(`unknown amount ₹${m[1]}${unit ? ' ' + unit : ''}`);
  }
  // percentages
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s?%/g)) {
    const v = Number(m[1]);
    if (!near(percents, v, 0.15)) problems.push(`unknown rate ${m[1]}%`);
  }
  // day counts
  for (const m of text.matchAll(/(\d+)\s?(?:-\s?)?days?\b/gi)) {
    const v = Number(m[1]);
    if (!days.has(v)) problems.push(`unknown period ${m[1]} days`);
  }
  // bare large numbers that look like money without a symbol
  for (const m of text.matchAll(/(?<![\d.,₹%])\b(\d{1,3}(?:,\d{2,3})+|\d{5,})\b(?!\s?%|\s?days?)/g)) {
    const v = toNumber(m[1]);
    if (!near(amounts, v, Math.max(2, v * 0.005)) && !plain.has(v)) problems.push(`unknown figure ${m[1]}`);
  }

  return { ok: problems.length === 0, problems };
}
