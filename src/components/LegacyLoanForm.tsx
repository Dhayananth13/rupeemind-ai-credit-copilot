import { AlertTriangle } from 'lucide-react';
import type { MerchantAnalysis } from '../types.ts';
import { formatINR } from '../utils/format.ts';

interface LegacyLoanFormProps {
  analysis: MerchantAnalysis;
  onTurnAiOn: () => void;
}

/**
 * AI OFF = today's merchant-loan journey on Paytm and its peers, shown honestly:
 * a standing pre-approved limit from past transactions, repaid by a fixed equated
 * daily instalment (EDI) swept from settlements. RupeeMind builds on this; it does
 * not replace a manual application form.
 */
export function LegacyLoanForm({ analysis, onTurnAiOn }: LegacyLoanFormProps) {
  const { merchant, offer, comparison } = analysis;
  const standingLimit = Math.round(offer.maxEligibleBySales / 1000) * 1000;
  const fixed = comparison?.fixed;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#F0C6B8] bg-[#FDF5F2] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E4572E]" />
            <div>
              <h2 className="text-lg font-semibold text-[#0E3B43]">
                AI is OFF: today&apos;s merchant loan journey
              </h2>
              <p className="mt-1 text-sm text-[#4A686D]">
                Merchants already get pre-approved offers from their transactions and repay through daily settlement
                deductions. What is missing is timing, gap-based sizing and repayment that moves with sales.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onTurnAiOn}
            className="shrink-0 whitespace-nowrap rounded-lg bg-[#0F7C7A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B615F]"
          >
            Turn AI ON
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#D4E2E4] bg-white p-6">
          <h3 className="text-base font-semibold text-[#0E3B43]">Pre-approved offer (today)</h3>
          <p className="mt-1 text-sm text-[#587479]">
            {merchant.shopName} · always-on limit · fixed equated daily instalment (EDI)
          </p>

          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-lg bg-[#F4F8F9] px-4 py-3">
              <dt className="text-[#4A686D]">Standing limit (from past 90-day sales)</dt>
              <dd className="font-semibold text-[#0E3B43] tabular-nums">up to {formatINR(standingLimit)}</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F4F8F9] px-4 py-3">
              <dt className="text-[#4A686D]">When it is offered</dt>
              <dd className="font-semibold text-[#0E3B43]">Always on, not timed to a need</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F4F8F9] px-4 py-3">
              <dt className="text-[#4A686D]">Daily deduction</dt>
              <dd className="font-semibold text-[#0E3B43] tabular-nums">
                {fixed ? `${formatINR(fixed.edi)} every day` : 'Fixed amount every day'}
              </dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F4F8F9] px-4 py-3">
              <dt className="text-[#4A686D]">Slow week</dt>
              <dd className="font-semibold text-[#E4572E]">Same amount; shortfall added to next day</dd>
            </div>
          </dl>

          {fixed && (
            <div className="mt-5 rounded-lg border border-[#F0C6B8] bg-[#FDF5F2] p-4 text-xs text-[#6B3A2A]">
              On the same {formatINR(offer.loanAmount)} loan and the same sales, the fixed instalment takes up to{' '}
              <strong>{fixed.peakSharePct}%</strong> of a day&apos;s sales and takes more than 12% on{' '}
              <strong>{fixed.squeezeDays}</strong> days
              {fixed.shortDays > 0 ? (
                <>
                  , with <strong>{fixed.shortDays}</strong> short days rolling into arrears
                </>
              ) : null}
              .
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#D4E2E4] bg-white p-6">
          <h3 className="text-base font-semibold text-[#0E3B43]">What RupeeMind adds</h3>
          <div className="mt-4 overflow-hidden rounded-lg border border-[#E1ECEE]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F8F9] text-xs font-medium text-[#4A686D]">
                <tr>
                  <th className="px-4 py-2.5">Capability</th>
                  <th className="px-4 py-2.5">AI ON (RupeeMind)</th>
                  <th className="px-4 py-2.5">AI OFF (today)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EFF0] text-xs">
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Timing</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">Forecast flags the cash gap ~18 days ahead</td>
                  <td className="px-4 py-3 text-[#E4572E]">Always-on limit</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Sizing</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">Matched to the coming gap, risk-capped</td>
                  <td className="px-4 py-3 text-[#E4572E]">Multiple of past sales</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Repayment</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">% of daily sales, capped slow-week pause</td>
                  <td className="px-4 py-3 text-[#E4572E]">Fixed daily amount, arrears roll over</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Gaming check</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">Flags circular or round-amount QR volume</td>
                  <td className="px-4 py-3 text-[#E4572E]">Volume taken at face value</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Language &amp; voice</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">6 Indian languages on Soundbox</td>
                  <td className="px-4 py-3 text-[#E4572E]">App notification</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-[#6B858A]">
            Comparison uses the same loan and the same simulated sales path. Synthetic data.
          </p>
        </div>
      </div>
    </div>
  );
}
