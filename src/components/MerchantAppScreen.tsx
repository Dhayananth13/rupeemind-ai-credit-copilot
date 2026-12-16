import { useEffect, useState } from 'react';
import {
  Area,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, FileText, PauseCircle, Shield, X } from 'lucide-react';
import { buildFallbackAgentMessage } from '../ai/agent.ts';
import type { MerchantAnalysis } from '../types.ts';
import { formatINR } from '../utils/format.ts';
import { LegacyLoanForm } from './LegacyLoanForm.tsx';

interface MerchantAppScreenProps {
  analysis: MerchantAnalysis;
  aiEnabled: boolean;
  acceptedMerchantIds: Record<string, boolean>;
  onAcceptOffer: (merchantId: string) => void;
  onTurnAiOn: () => void;
  onOpenAgent: () => void;
}

export function MerchantAppScreen({
  analysis,
  aiEnabled,
  acceptedMerchantIds,
  onAcceptOffer,
  onTurnAiOn,
  onOpenAgent,
}: MerchantAppScreenProps) {
  const { merchant, gap, offer, repayment } = analysis;
  const [kfsOpen, setKfsOpen] = useState(false);
  const [kfsViewed, setKfsViewed] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const isAccepted = Boolean(acceptedMerchantIds[merchant.id]);

  useEffect(() => {
    setKfsOpen(false);
    setKfsViewed(false);
    setConsentChecked(false);
  }, [merchant.id]);

  if (!aiEnabled) {
    return <LegacyLoanForm merchantName={merchant.shopName} onTurnAiOn={onTurnAiOn} />;
  }

  const localized = buildFallbackAgentMessage(analysis, 'offer', merchant.language);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-[#0E3B43]">Merchant App View</h2>
        <p className="mt-1 text-sm text-[#4A686D]">
          How {merchant.ownerName} experiences the offer inside Paytm for Business, with mandatory Key Fact Statement (KFS) and DPDP consent before acceptance.
        </p>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[380px_1fr]">
        {/* Phone Frame */}
        <div className="mx-auto w-full max-w-[380px] rounded-[2rem] border-4 border-[#0E3B43] bg-white p-3 shadow-lg">
          <div className="mx-auto mb-3 h-1.5 w-20 rounded-full bg-[#D4E2E4]" />
          <div className="rounded-[1.35rem] bg-[#F4F8F9] p-4">
            <div className="flex items-center justify-between border-b border-[#DCE7E9] pb-2.5 text-xs">
              <span className="font-semibold text-[#0E3B43]">Paytm for Business</span>
              <span className="text-[#587479]">{merchant.language}</span>
            </div>

            {offer.eligible ? (
              <div className="mt-4 space-y-3.5">
                {/* Notification card */}
                <div className="rounded-xl border border-[#F4D9AE] bg-[#FFFBF4] p-3.5">
                  <div className="text-xs font-semibold text-[#9A5F0A]">
                    {gap.festivalName} Stock Alert · {gap.daysUntilGap} days ahead
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#0E3B43]">
                    {localized.message}
                  </p>
                  <p className="mt-2 border-t border-[#F2E2C4] pt-2 text-xs leading-relaxed text-[#587479]">
                    {localized.englishTranslation}
                  </p>
                </div>

                {/* Offer summary */}
                <div className="rounded-xl border border-[#D4E2E4] bg-white p-3.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[#587479]">Pre-sized limit</span>
                    <span className="font-display text-2xl font-semibold text-[#0E3B43] tabular-nums">
                      {formatINR(offer.loanAmount)}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-[#E6EFF0] pt-2.5 text-xs">
                    <div>
                      <div className="text-[#6B858A]">Daily %</div>
                      <div className="font-semibold text-[#0F7C7A] tabular-nums">{offer.dailyRepayPct}%</div>
                    </div>
                    <div>
                      <div className="text-[#6B858A]">Total cost</div>
                      <div className="font-semibold text-[#0E3B43] tabular-nums">{formatINR(offer.totalCost)}</div>
                    </div>
                    <div>
                      <div className="text-[#6B858A]">APR</div>
                      <div className="font-semibold text-[#0E3B43] tabular-nums">{offer.apr}%</div>
                    </div>
                  </div>
                </div>

                {!isAccepted ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setKfsOpen(true);
                        setKfsViewed(true);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#0F7C7A] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F7C7A] transition-colors hover:bg-[#EBF5F5]"
                    >
                      <FileText className="h-4 w-4" />
                      {kfsViewed ? 'Re-open Key Fact Statement (Viewed)' : 'Open Key Fact Statement (Required)'}
                    </button>

                    <label className="flex items-start gap-2.5 rounded-lg border border-[#DCE7E9] bg-white p-3 text-xs text-[#37555A]">
                      <input
                        type="checkbox"
                        checked={consentChecked}
                        onChange={(e) => setConsentChecked(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#8AA3A8] accent-[#0F7C7A]"
                      />
                      <span>
                        I consent under the DPDP Act to share my Paytm QR settlement summary with Shakti Finance NBFC solely for this loan offer and daily repayment.
                      </span>
                    </label>

                    <button
                      type="button"
                      disabled={!kfsViewed || !consentChecked}
                      onClick={() => onAcceptOffer(merchant.id)}
                      className="w-full rounded-lg bg-[#0F7C7A] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B615F] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Accept Offer ({formatINR(offer.loanAmount)})
                    </button>

                    {(!kfsViewed || !consentChecked) && (
                      <p className="text-center text-xs text-[#6B858A]">
                        Open KFS and tick DPDP consent to enable Accept.
                      </p>
                    )}
                  </>
                ) : (
                  <div className="space-y-3 rounded-xl border border-[#B8DEDC] bg-[#EBF5F5] p-3.5 text-xs text-[#0B615F]">
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="h-4 w-4" />
                      Offer accepted &amp; flexible schedule active
                    </div>
                    <p className="leading-relaxed">
                      Disbursal moves directly from Shakti Finance NBFC to {merchant.shopName}&apos;s bank account. Daily repayment starts at {offer.dailyRepayPct}% of QR settlements and drops to 2% if a slow week occurs.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAgent}
                      className="font-semibold underline"
                    >
                      Hear Soundbox reminder →
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-[#DCE7E9] bg-white p-4 text-sm text-[#37555A]">
                <div className="font-semibold text-[#0E3B43]">No active offer right now</div>
                <p className="mt-1.5 text-xs leading-relaxed">
                  {offer.declineReasons[0] || offer.improveTip}
                </p>
                <p className="mt-2 text-xs text-[#587479]">{offer.improveTip}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right column: Flexible Repayment Simulator */}
        <div className="space-y-5">
          {offer.eligible && repayment ? (
            <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-semibold text-[#0E3B43]">
                    Flexible Repayment Simulator {isAccepted ? '(Active)' : '(Preview)'}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#587479]">
                    If trailing 3-day QR sales drop &gt;30% below forecast, daily deduction automatically pauses to 2% until recovery.
                  </p>
                </div>
                {repayment.daysPaused > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#FDF4E6] px-2.5 py-1 text-xs font-semibold text-[#9A5F0A]">
                    <PauseCircle className="h-3.5 w-3.5" />
                    Paused {repayment.daysPaused}d at 2%
                  </span>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-[#F5F9FA] p-3">
                  <div className="text-xs text-[#587479]">Days to close</div>
                  <div className="mt-0.5 font-display text-xl font-semibold text-[#0E3B43] tabular-nums">
                    {repayment.daysToClose}d
                  </div>
                  <div className="text-xs text-[#6B858A]">+{repayment.extendedDays}d extended</div>
                </div>
                <div className="rounded-lg bg-[#F5F9FA] p-3">
                  <div className="text-xs text-[#587479]">Days paused</div>
                  <div className="mt-0.5 font-display text-xl font-semibold text-[#A4670B] tabular-nums">
                    {repayment.pctDaysPaused}%
                  </div>
                  <div className="text-xs text-[#6B858A]">{repayment.daysPaused} days at 2%</div>
                </div>
                <div className="rounded-lg bg-[#F5F9FA] p-3">
                  <div className="text-xs text-[#587479]">Normal repay %</div>
                  <div className="mt-0.5 font-display text-xl font-semibold text-[#0F7C7A] tabular-nums">
                    {offer.dailyRepayPct}%
                  </div>
                  <div className="text-xs text-[#6B858A]">Capped at 12%</div>
                </div>
                <div className="rounded-lg bg-[#F5F9FA] p-3">
                  <div className="text-xs text-[#587479]">Total repaid</div>
                  <div className="mt-0.5 font-display text-xl font-semibold text-[#0E3B43] tabular-nums">
                    {formatINR(repayment.totalRepaid)}
                  </div>
                  <div className="text-xs text-[#6B858A]">{repayment.fullyRepaid ? 'Closed cleanly' : 'Extending'}</div>
                </div>
              </div>

              <div className="mt-4 h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={repayment.schedule} margin={{ top: 16, right: 16, left: 6, bottom: 4 }}>
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#587479' }} tickFormatter={(d) => `D${d}`} minTickGap={16} />
                    <YAxis yAxisId="bal" tick={{ fontSize: 11, fill: '#587479' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} width={50} />
                    <YAxis yAxisId="pct" orientation="right" domain={[0, 14]} tick={{ fontSize: 11, fill: '#587479' }} tickFormatter={(v) => `${v}%`} width={38} />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => {
                        if (name === 'balance') return [formatINR(Number(val)), 'Outstanding balance'];
                        if (name === 'repayPct') return [`${Number(val).toFixed(1)}%`, 'Daily repay %'];
                        return [formatINR(Number(val)), 'Daily sales'];
                      }}
                      labelFormatter={(d) => `Repayment Day ${d}`}
                      contentStyle={{ borderRadius: 8, border: '1px solid #D4E2E4', fontSize: 12 }}
                    />
                    {repayment.firstPauseDay && (
                      <ReferenceArea
                        yAxisId="bal"
                        x1={repayment.firstPauseDay}
                        x2={Math.min(repayment.schedule.length, repayment.firstPauseDay + Math.max(2, repayment.daysPaused - 1))}
                        fill="#F2A541"
                        fillOpacity={0.22}
                        label={{ value: 'Slow-week pause (2%)', position: 'insideTop', fill: '#9A5F0A', fontSize: 11 }}
                      />
                    )}
                    <Area
                      yAxisId="bal"
                      type="monotone"
                      dataKey="balance"
                      stroke="#0E3B43"
                      fill="#0E3B43"
                      fillOpacity={0.09}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="pct"
                      type="stepAfter"
                      dataKey="repayPct"
                      stroke="#0F7C7A"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>
          ) : (
            <section className="rounded-xl border border-[#D4E2E4] bg-white p-6 text-sm text-[#4A686D]">
              Select an eligible merchant such as <strong>Murugan Stores</strong> to simulate flexible daily QR repayment and the slow-week pause.
            </section>
          )}

          {/* KFS Inline reminder */}
          <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0E3B43]">
              <Shield className="h-4 w-4 text-[#0F7C7A]" />
              Mandatory RBI Key Fact Statement (KFS) Gate
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4A686D]">
              The Accept button remains locked until the merchant reviews the Key Fact Statement sheet showing lender name, APR, total cost, repayment method, 3-day cooling-off period, and grievance officer contact, and explicitly ticks DPDP Act data consent.
            </p>
          </section>
        </div>
      </div>

      {/* KFS Modal Sheet */}
      {kfsOpen && offer.eligible && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kfs-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-[#E6EFF0] pb-4">
              <div>
                <h3 id="kfs-title" className="text-lg font-semibold text-[#0E3B43]">
                  Key Fact Statement (KFS)
                </h3>
                <p className="text-xs text-[#587479]">RBI Digital Lending Disclosure · {merchant.shopName}</p>
              </div>
              <button
                type="button"
                aria-label="Close KFS"
                onClick={() => setKfsOpen(false)}
                className="rounded-md p-1 text-[#587479] hover:bg-[#EEF4F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 divide-y divide-[#E6EFF0] text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Regulated lending partner</dt>
                <dd className="text-right font-medium text-[#0E3B43]">Shakti Finance NBFC</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Loan principal amount</dt>
                <dd className="font-semibold text-[#0E3B43] tabular-nums">{formatINR(offer.loanAmount)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Interest cost</dt>
                <dd className="text-[#0E3B43] tabular-nums">{formatINR(offer.interestCost)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Processing fee</dt>
                <dd className="text-[#0E3B43] tabular-nums">{formatINR(offer.processingFee)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Total cost of credit</dt>
                <dd className="font-semibold text-[#0E3B43] tabular-nums">{formatINR(offer.totalCost)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Annualised APR (all-inclusive)</dt>
                <dd className="font-semibold text-[#0F7C7A] tabular-nums">{offer.apr}%</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Tenure</dt>
                <dd className="text-[#0E3B43] tabular-nums">{offer.tenureDays} days (flexible extension)</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Repayment method</dt>
                <dd className="text-right text-[#0E3B43]">{offer.dailyRepayPct}% of daily QR settlement (2% slow-week pause)</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Cooling-off period</dt>
                <dd className="text-[#0E3B43]">3 days (exit with zero penalty)</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Grievance officer (demo)</dt>
                <dd className="text-right text-xs text-[#37555A]">
                  A. Krishnan · grievance@shaktifinance-demo.in · 1800-000-0000
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => setKfsOpen(false)}
              className="mt-5 w-full rounded-lg bg-[#0E3B43] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#16505A]"
            >
              I have reviewed the Key Fact Statement
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
