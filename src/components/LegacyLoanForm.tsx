import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatINR } from '../utils/format.ts';

interface LegacyLoanFormProps {
  merchantName: string;
  onTurnAiOn: () => void;
}

export function LegacyLoanForm({ merchantName, onTurnAiOn }: LegacyLoanFormProps) {
  const [requestedAmount, setRequestedAmount] = useState(100000);
  const [tenureMonths, setTenureMonths] = useState(6);
  const [submitted, setSubmitted] = useState(false);

  // Fixed flat EMI (no AI sizing, no cash-flow forecast, no slow-week pause)
  const flatAnnualRate = 0.24;
  const totalInterest = Math.round(requestedAmount * flatAnnualRate * (tenureMonths / 12));
  const fixedMonthlyEmi = Math.round((requestedAmount + totalInterest) / tenureMonths);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#F0C6B8] bg-[#FDF5F2] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E4572E]" />
            <div>
              <h2 className="text-lg font-semibold text-[#0E3B43]">
                AI is OFF — Today&apos;s Standard Loan Journey
              </h2>
              <p className="mt-1 text-sm text-[#4A686D]">
                Without RupeeMind&apos;s AI models, there is no cash-gap prediction, no dynamic loan sizing, no Paytm QR credit score, no flexible daily repayment, and no multilingual Soundbox guidance.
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
          <h3 className="text-base font-semibold text-[#0E3B43]">Generic Loan Application</h3>
          <p className="mt-1 text-sm text-[#587479]">
            Applicant: {merchantName} · Manual self-service request · Fixed EMI
          </p>

          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
          >
            <div>
              <label htmlFor="legacy-amount" className="block text-sm font-medium text-[#0E3B43]">
                Requested Loan Amount (self-entered)
              </label>
              <input
                id="legacy-amount"
                type="number"
                min={25000}
                max={500000}
                step={5000}
                value={requestedAmount}
                onChange={(e) => {
                  setRequestedAmount(Math.max(0, Number(e.target.value) || 0));
                  setSubmitted(false);
                }}
                className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3.5 py-2.5 text-sm text-[#0E3B43] tabular-nums focus:border-[#0F7C7A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="legacy-tenure" className="block text-sm font-medium text-[#0E3B43]">
                Fixed Tenure
              </label>
              <select
                id="legacy-tenure"
                value={tenureMonths}
                onChange={(e) => {
                  setTenureMonths(Number(e.target.value));
                  setSubmitted(false);
                }}
                className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3.5 py-2.5 text-sm text-[#0E3B43] focus:border-[#0F7C7A] focus:outline-none"
              >
                <option value={3}>3 months (Fixed EMI)</option>
                <option value={6}>6 months (Fixed EMI)</option>
                <option value={12}>12 months (Fixed EMI)</option>
              </select>
            </div>

            <div>
              <label htmlFor="legacy-pan" className="block text-sm font-medium text-[#0E3B43]">
                Credit Bureau Check
              </label>
              <input
                id="legacy-pan"
                type="text"
                readOnly
                value="Requires formal bureau history (new-to-credit often declined)"
                className="mt-1.5 w-full rounded-lg border border-[#E1ECEE] bg-[#F7FAFA] px-3.5 py-2.5 text-sm text-[#6B858A]"
              />
            </div>

            <div className="rounded-lg bg-[#F4F8F9] p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#4A686D]">Fixed monthly EMI (no pause)</span>
                <span className="font-display text-lg font-semibold text-[#0E3B43] tabular-nums">
                  {formatINR(fixedMonthlyEmi)}/mo
                </span>
              </div>
              <p className="mt-1 text-xs text-[#6B858A]">
                Same deduction due even during a slow sales week.
              </p>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg border border-[#0E3B43] bg-[#0E3B43] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#174E58]"
            >
              Apply for loan
            </button>

            {submitted && (
              <div className="flex items-start gap-2 rounded-lg border border-[#DCE7E9] bg-[#F4F8F9] p-3 text-xs text-[#37555A]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4A686D]" />
                <span>
                  Application queued for manual review (5–7 business days). Because AI is OFF, no pre-approved offer, QR-based score, or KFS preview is generated.
                </span>
              </div>
            )}
          </form>
        </div>

        <div className="rounded-xl border border-[#D4E2E4] bg-white p-6">
          <h3 className="text-base font-semibold text-[#0E3B43]">What Disappears When AI Is OFF</h3>
          <div className="mt-4 overflow-hidden rounded-lg border border-[#E1ECEE]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F8F9] text-xs font-medium text-[#4A686D]">
                <tr>
                  <th className="px-4 py-2.5">Capability</th>
                  <th className="px-4 py-2.5">AI ON (RupeeMind)</th>
                  <th className="px-4 py-2.5">AI OFF (Today)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EFF0] text-xs">
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Cash-flow forecast</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">30-day Holt-Winters + gap alert</td>
                  <td className="px-4 py-3 text-[#E4572E]">None</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">New-to-credit access</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">Scored via Paytm QR settlements</td>
                  <td className="px-4 py-3 text-[#E4572E]">Rejected or manual</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Loan sizing</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">Gap-matched &amp; risk-capped</td>
                  <td className="px-4 py-3 text-[#E4572E]">Merchant guesses amount</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Repayment</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">Daily % + 2% slow-week pause</td>
                  <td className="px-4 py-3 text-[#E4572E]">Rigid fixed EMI</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0E3B43]">Language &amp; voice</td>
                  <td className="px-4 py-3 text-[#0F7C7A]">6 Indian languages + Soundbox</td>
                  <td className="px-4 py-3 text-[#E4572E]">English static form</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
