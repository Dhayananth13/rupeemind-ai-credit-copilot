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
import { CREDIT_LINE_BANK, CREDIT_LINE_RULE, splitDistributorPayment } from '../ai/creditline.ts';
import { REWARD_RULES, distributorRewards, merchantRewards } from '../ai/rewards.ts';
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
  const { merchant, gap, offer, repayment, comparison } = analysis;
  const [kfsOpen, setKfsOpen] = useState(false);
  const [kfsViewed, setKfsViewed] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [payDistributor, setPayDistributor] = useState(true);
  const [orderAmount, setOrderAmount] = useState(80000);
  const [ownFunds, setOwnFunds] = useState(30000);
  const [creditUsed, setCreditUsed] = useState(0);
  const [upiLinkConsent, setUpiLinkConsent] = useState(false);
  const [payments, setPayments] = useState<{ own: number; credit: number }[]>([]);
  const distributorName = `${merchant.city} ${merchant.category === 'kirana' ? 'Provision' : 'Trade'} Agencies (demo)`;

  const isAccepted = Boolean(acceptedMerchantIds[merchant.id]);

  useEffect(() => {
    setKfsOpen(false);
    setKfsViewed(false);
    setConsentChecked(false);
    setPayDistributor(true);
    setOrderAmount(80000);
    setOwnFunds(30000);
    setCreditUsed(0);
    setUpiLinkConsent(false);
    setPayments([]);
  }, [merchant.id]);

  if (!aiEnabled) {
    return <LegacyLoanForm analysis={analysis} onTurnAiOn={onTurnAiOn} />;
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

                    <label className="flex items-start gap-2.5 rounded-lg border border-[#DCE7E9] bg-white p-3 text-xs text-[#37555A]">
                      <input
                        type="checkbox"
                        checked={payDistributor}
                        onChange={(e) => setPayDistributor(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-[#8AA3A8] accent-[#0F7C7A]"
                      />
                      <span>
                        Let me pay my distributor for {gap.festivalName} stock straight from this limit as a bank credit line on Paytm UPI, in full or in parts (optional; for sole-proprietor shops).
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
                      {payDistributor
                        ? `${formatINR(offer.loanAmount)} limit approved as a pre-sanctioned credit line from ${CREDIT_LINE_BANK}. Link it to your UPI below to use it; nothing is drawn until you pay.`
                        : `${formatINR(offer.loanAmount - offer.processingFee)} credited by the lending partner directly to ${merchant.shopName}'s own bank account (as RBI digital lending rules require).`}{' '}
                      Repayment is {offer.dailyRepayPct}% of daily QR settlements on what you use, dropping to 2% in a slow week.
                    </p>
                    {payDistributor && (() => {
                      const fullSplit = splitDistributorPayment(orderAmount, ownFunds, offer, creditUsed);
                      // Without prior consent to link the credit line to UPI, only own money can be used
                      const split = upiLinkConsent
                        ? fullSplit
                        : { ...fullSplit, fromCredit: 0, shortfall: fullSplit.shortfall + fullSplit.fromCredit, estCost: 0 };
                      return (
                        <div className="rounded-lg border border-[#B8DEDC] bg-white p-3 text-[#0E3B43]">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#587479]">Pay your distributor</div>
                          <div className="mt-1 font-semibold">{distributorName}</div>
                          <div className="mt-0.5 text-[#587479]">
                            Credit line on UPI · {formatINR(offer.loanAmount - creditUsed)} of {formatINR(offer.loanAmount)} unused
                          </div>

                          <label className="mt-2 flex items-start gap-2 rounded-md border border-[#F4D9AE] bg-[#FFFBF4] p-2 text-[11px] text-[#6B4A10]">
                            <input
                              type="checkbox"
                              checked={upiLinkConsent}
                              onChange={(e) => setUpiLinkConsent(e.target.checked)}
                              className="mt-0.5 h-3.5 w-3.5 accent-[#0F7C7A]"
                            />
                            <span>
                              <strong>Required by RBI:</strong> I, as an individual, consent to link this pre-sanctioned credit line from {CREDIT_LINE_BANK} to my UPI ID for payments to merchants. The bank sets the limit, period and interest.
                            </span>
                          </label>

                          <div className="mt-2 grid grid-cols-2 gap-2">
                            <label className="block">
                              <span className="text-[11px] text-[#587479]">This payment (₹)</span>
                              <input
                                type="number"
                                min={0}
                                step={1000}
                                value={orderAmount}
                                onChange={(e) => setOrderAmount(Math.max(0, Number(e.target.value) || 0))}
                                className="mt-0.5 w-full rounded-md border border-[#C6D8DB] px-2 py-1 text-xs tabular-nums"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[11px] text-[#587479]">From my own money (₹)</span>
                              <input
                                type="number"
                                min={0}
                                step={1000}
                                value={ownFunds}
                                onChange={(e) => setOwnFunds(Math.max(0, Number(e.target.value) || 0))}
                                className="mt-0.5 w-full rounded-md border border-[#C6D8DB] px-2 py-1 text-xs tabular-nums"
                              />
                            </label>
                          </div>

                          <div className="mt-2 space-y-1 rounded-md bg-[#F5F9FA] p-2 tabular-nums">
                            <div className="flex justify-between"><span>1 · From my bank account</span><span className="font-semibold">{formatINR(split.fromOwn)}</span></div>
                            <div className="flex justify-between"><span>2 · From credit line</span><span className="font-semibold text-[#0F7C7A]">{formatINR(split.fromCredit)}</span></div>
                            {split.shortfall > 0 && (
                              <div className="flex justify-between text-[#E4572E]"><span>{upiLinkConsent ? 'Not covered (above limit)' : 'Needs credit line link (consent above)'}</span><span className="font-semibold">{formatINR(split.shortfall)}</span></div>
                            )}
                            <div className="flex justify-between border-t border-[#E1ECEE] pt-1 text-[#587479]">
                              <span>Cost only on credit used</span><span>~{formatINR(split.estCost)}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={split.fromOwn + split.fromCredit === 0}
                            onClick={() => {
                              setPayments((prev) => [...prev, { own: split.fromOwn, credit: split.fromCredit }]);
                              setCreditUsed((u) => u + split.fromCredit);
                            }}
                            className="mt-2 w-full rounded-lg bg-[#0E3B43] px-3 py-2 text-xs font-semibold text-white hover:bg-[#16505A] disabled:opacity-45"
                          >
                            Pay {formatINR(split.fromOwn + split.fromCredit)} as {split.fromOwn > 0 && split.fromCredit > 0 ? '2 UPI payments' : '1 UPI payment'} (demo)
                          </button>

                          {payments.length > 0 && (
                            <ul className="mt-2 space-y-1">
                              {payments.map((pmt, i) => (
                                <li key={i} className="flex items-start gap-1.5 text-[#0B615F]">
                                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                  <span>
                                    Payment {i + 1}: {formatINR(pmt.own + pmt.credit)} ({formatINR(pmt.own)} own + {formatINR(pmt.credit)} credit) · receipt saved
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {payments.length > 0 && (() => {
                            const paidTotal = payments.reduce((sum, x) => sum + x.own + x.credit, 0);
                            const mr = merchantRewards(offer, paidTotal);
                            const dr = distributorRewards(paidTotal, 0);
                            return (
                              <div className="mt-2 space-y-2">
                                <div className="rounded-md border border-[#F4D9AE] bg-[#FFFBF4] p-2">
                                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#9A5F0A]">Your rewards</div>
                                  <div className="mt-1 flex justify-between">
                                    <span>Paying suppliers on Paytm</span>
                                    <span className="font-semibold tabular-nums">
                                      {mr.points} pts · ₹{mr.cashbackINR}
                                      {mr.capped ? ' (monthly cap)' : ''}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[#6B4A10]">
                                    Repay on time → next limit {formatINR(mr.nextLimitIfOnTime)} at {mr.nextAprIfOnTime}% APR
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#8A6A2A]">
                                    Same points from own money or credit: we reward paying digitally and repaying on time, not borrowing more.
                                  </div>
                                </div>
                                <div className="rounded-md border border-[#D4E2E4] bg-[#F5F9FA] p-2">
                                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#587479]">Your distributor gets</div>
                                  <div className="mt-1 flex justify-between">
                                    <span>Paid through Paytm</span>
                                    <span className="font-semibold tabular-nums">{dr.points} pts · ₹{dr.cashbackINR}</span>
                                  </div>
                                  <div className="mt-0.5 text-[#37555A]">
                                    +{REWARD_RULES.referralPoints} pts for every shop they bring to pay them on Paytm
                                  </div>
                                </div>
                              </div>
                            );
                          })()}

                          <p className="mt-2 text-[11px] leading-relaxed text-[#587479]">
                            Pay in full or in parts. Interest runs only on credit used, and repayment as a share of daily sales frees the limit again.
                            RBI circular {CREDIT_LINE_RULE.circular}: issued by a scheduled commercial or small finance bank (not payments banks, regional rural banks or NBFCs), to individuals, with prior consent; the bank&apos;s policy sets the terms. Loan money never goes into the wallet.
                          </p>
                        </div>
                      );
                    })()}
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
                {offer.shortHistory && offer.starterLimit > 0 && (
                  <div className="mt-3 rounded-lg border border-[#B8DEDC] bg-[#EBF5F5] p-3 text-xs text-[#0B615F]">
                    <div className="font-semibold">Starter limit: up to {formatINR(offer.starterLimit)}</div>
                    <div className="mt-0.5">Based on similar {merchant.category} shops in {merchant.city}. Grows as your Paytm QR history builds.</div>
                  </div>
                )}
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
                    If 2 of the last 3 days run more than 30% below forecast, the deduction drops to 2%, for at most {offer.pauseCapDays} pause days per loan (lender rule, written into the KFS).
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

          {/* Same loan, same sales: today's fixed daily instalment vs RupeeMind */}
          {offer.eligible && comparison && (
            <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
              <h3 className="text-base font-semibold text-[#0E3B43]">Same loan, same sales: fixed daily vs RupeeMind</h3>
              <p className="mt-0.5 text-xs text-[#587479]">
                Share of each day&apos;s sales taken for repayment. Today&apos;s fixed instalment of{' '}
                {formatINR(comparison.fixed.edi)}/day against RupeeMind&apos;s {offer.dailyRepayPct}% of sales.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-[#F5F9FA] p-3">
                  <div className="text-xs text-[#587479]">Peak share of sales</div>
                  <div className="mt-0.5 font-display text-lg font-semibold tabular-nums">
                    <span className="text-[#E4572E]">{comparison.fixed.peakSharePct}%</span>
                    <span className="text-[#9BB3B8]"> → </span>
                    <span className="text-[#0F7C7A]">{comparison.flex.peakSharePct}%</span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#F5F9FA] p-3">
                  <div className="text-xs text-[#587479]">Days taking &gt;12% of sales</div>
                  <div className="mt-0.5 font-display text-lg font-semibold tabular-nums">
                    <span className="text-[#E4572E]">{comparison.fixed.squeezeDays}</span>
                    <span className="text-[#9BB3B8]"> → </span>
                    <span className="text-[#0F7C7A]">{comparison.flex.squeezeDays}</span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#F5F9FA] p-3">
                  <div className="text-xs text-[#587479]">Extra cash in slow week</div>
                  <div className="mt-0.5 font-display text-lg font-semibold text-[#0F7C7A] tabular-nums">
                    +{formatINR(Math.max(0, comparison.slowWeekCashGain))}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F5F9FA] p-3">
                  <div className="text-xs text-[#587479]">Days to close</div>
                  <div className="mt-0.5 font-display text-lg font-semibold tabular-nums">
                    <span className="text-[#0E3B43]">{comparison.fixed.daysToClose}</span>
                    <span className="text-[#9BB3B8]"> → </span>
                    <span className="text-[#A4670B]">{comparison.flex.daysToClose}</span>
                  </div>
                  <div className="text-xs text-[#6B858A]">the trade-off, at no extra cost</div>
                </div>
              </div>

              <div className="mt-4 h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={comparison.chart} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#587479' }} tickFormatter={(d) => `D${d}`} minTickGap={16} />
                    <YAxis tick={{ fontSize: 11, fill: '#587479' }} tickFormatter={(v) => `${v}%`} width={40} />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [
                        `${Number(val).toFixed(1)}% of sales`,
                        name === 'fixedSharePct' ? 'Fixed daily instalment' : 'RupeeMind',
                      ]}
                      labelFormatter={(d) => `Day ${d}`}
                      contentStyle={{ borderRadius: 8, border: '1px solid #D4E2E4', fontSize: 12 }}
                    />
                    {(() => {
                      const slow = comparison.chart.filter((p) => p.isSlowWeek);
                      return slow.length > 0 ? (
                        <ReferenceArea
                          x1={slow[0].day}
                          x2={slow[slow.length - 1].day}
                          fill="#F2A541"
                          fillOpacity={0.18}
                          label={{ value: 'Slow week', position: 'insideTop', fill: '#9A5F0A', fontSize: 11 }}
                        />
                      ) : null;
                    })()}
                    <Line type="stepAfter" dataKey="fixedSharePct" stroke="#E4572E" strokeWidth={2} dot={false} isAnimationActive={false} />
                    <Line type="stepAfter" dataKey="flexSharePct" stroke="#0F7C7A" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex gap-4 text-xs text-[#4A686D]">
                <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-[#E4572E]" /> Fixed daily instalment (today)</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-[#0F7C7A]" /> RupeeMind (% of sales)</span>
              </div>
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
                <dt className="text-[#587479]">
                  Annualised APR (all-inclusive)
                  <span className="block text-[11px] text-[#6B858A]">On the daily repayment schedule, fee deducted at disbursal</span>
                </dt>
                <dd className="font-semibold text-[#0F7C7A] tabular-nums">{offer.apr}%</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Tenure</dt>
                <dd className="text-right text-[#0E3B43] tabular-nums">
                  {offer.tenureDays} days (may extend up to {offer.maxExtensionDays} days after pauses)
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#587479]">Repayment method</dt>
                <dd className="text-right text-[#0E3B43]">{offer.dailyRepayPct}% of daily QR settlement</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#587479]">Slow-week pause</dt>
                <dd className="text-right text-[#0E3B43]">
                  Deduction drops to 2% when sales fall over 30% below forecast, for up to {offer.pauseCapDays} days per
                  loan. No extra interest or fee for paused days.
                </dd>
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
