import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { PortfolioPipelineResult } from '../ai/pipeline.ts';
import { formatCrores, formatIndianNumber, formatINR } from '../utils/format.ts';
import { RegulatoryPanel } from './RegulatoryPanel.tsx';
import { REWARD_RULES, estimateGrowth } from '../ai/rewards.ts';

interface BusinessCaseScreenProps {
  pipeline: PortfolioPipelineResult;
}

export function BusinessCaseScreen({ pipeline }: BusinessCaseScreenProps) {
  // Size-of-prize calculator (labeled "team estimate")
  const [subscriptionMerchantsCr, setSubscriptionMerchantsCr] = useState(1.64);
  const [currentPenetrationPct, setCurrentPenetrationPct] = useState(7.0);
  const [targetPenetrationPct, setTargetPenetrationPct] = useState(10.0);
  const [avgTicketINR, setAvgTicketINR] = useState(200000);

  const [distributionFeePct, setDistributionFeePct] = useState(2.0);
  const [distributors, setDistributors] = useState(1000);
  const [shopsPerDistributor, setShopsPerDistributor] = useState(40);
  const [conversionPct, setConversionPct] = useState(20);
  const growth = estimateGrowth(distributors, shopsPerDistributor, conversionPct);

  // Pilot simulator inputs (5,000 merchants in Madurai over Pongal, 45 days, 50/50 A/B)
  const [controlDpdPct, setControlDpdPct] = useState(4.0);
  const [dpdReductionPct, setDpdReductionPct] = useState(30);

  const incrementalBorrowers = Math.max(
    0,
    Math.round(subscriptionMerchantsCr * 10000000 * ((targetPenetrationPct - currentPenetrationPct) / 100))
  );
  const incrementalDisbursalINR = incrementalBorrowers * avgTicketINR;
  const paytmRevenueINR = incrementalDisbursalINR * (distributionFeePct / 100);
  const rc = pipeline.repaymentComparison;

  // One metric decides the pilot: share of loans 30+ days past due (30+ DPD)
  const pilotMetrics = useMemo(() => {
    const controlDpd = Math.round(controlDpdPct * 10) / 10;
    const treatmentDpd = Math.round(controlDpd * (1 - dpdReductionPct / 100) * 100) / 100;
    const proves = treatmentDpd <= controlDpd * 0.75;
    const kills = treatmentDpd >= controlDpd;
    return { controlDpd, treatmentDpd, proves, kills };
  }, [controlDpdPct, dpdReductionPct]);

  const pilotChartData = [
    { metric: '30+ DPD %', Control: pilotMetrics.controlDpd, RupeeMind: pilotMetrics.treatmentDpd },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-[#0E3B43]">Business Case &amp; Pilot Plan</h2>
        <p className="mt-1 text-sm text-[#4A686D]">
          Sizing incremental lending opportunity and validating impact through a 45-day controlled A/B pilot in Madurai.
        </p>
      </div>

      {/* Size-of-Prize Calculator */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EFF0] pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#0E3B43]">Size-of-Prize Calculator</h3>
            <p className="text-xs text-[#587479]">Adjust assumptions below to recompute incremental borrowers and annual disbursal.</p>
          </div>
          <span className="rounded-md bg-[#FDF4E6] px-2.5 py-1 text-xs font-semibold text-[#9A5F0A]">
            Team estimate
          </span>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="calc-subs" className="block text-xs font-medium text-[#37555A]">
                Subscription merchants (crore)
              </label>
              <input
                id="calc-subs"
                type="number"
                step="0.05"
                min="0.1"
                max="5"
                value={subscriptionMerchantsCr}
                onChange={(e) => setSubscriptionMerchantsCr(Math.max(0.1, Number(e.target.value) || 0))}
                className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3 py-2 text-sm font-medium text-[#0E3B43] tabular-nums focus:border-[#0F7C7A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-ticket" className="block text-xs font-medium text-[#37555A]">
                Average ticket size (₹)
              </label>
              <input
                id="calc-ticket"
                type="number"
                step="10000"
                min="10000"
                max="500000"
                value={avgTicketINR}
                onChange={(e) => setAvgTicketINR(Math.max(10000, Number(e.target.value) || 0))}
                className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3 py-2 text-sm font-medium text-[#0E3B43] tabular-nums focus:border-[#0F7C7A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-curr" className="block text-xs font-medium text-[#37555A]">
                Current loan penetration (%)
              </label>
              <input
                id="calc-curr"
                type="number"
                step="0.5"
                min="0"
                max="30"
                value={currentPenetrationPct}
                onChange={(e) => setCurrentPenetrationPct(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3 py-2 text-sm font-medium text-[#0E3B43] tabular-nums focus:border-[#0F7C7A] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-target" className="block text-xs font-medium text-[#37555A]">
                Target loan penetration (%)
              </label>
              <input
                id="calc-target"
                type="number"
                step="0.5"
                min="0"
                max="40"
                value={targetPenetrationPct}
                onChange={(e) => setTargetPenetrationPct(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3 py-2 text-sm font-medium text-[#0E3B43] tabular-nums focus:border-[#0F7C7A] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="calc-fee" className="block text-xs font-medium text-[#37555A]">
                Paytm distribution fee (% of disbursal) · assumption, replace with actual take rate
              </label>
              <input
                id="calc-fee"
                type="number"
                step="0.25"
                min="0"
                max="10"
                value={distributionFeePct}
                onChange={(e) => setDistributionFeePct(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3 py-2 text-sm font-medium text-[#0E3B43] tabular-nums focus:border-[#0F7C7A] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-xl bg-[#F4F8F9] p-4">
              <div className="text-xs font-medium text-[#587479]">Incremental borrowers</div>
              <div className="mt-1 font-display text-3xl font-semibold text-[#0E3B43] tabular-nums">
                {formatIndianNumber(incrementalBorrowers)}
              </div>
              <div className="mt-0.5 text-xs text-[#6B858A]">
                +{(Math.max(0, targetPenetrationPct - currentPenetrationPct)).toFixed(1)} percentage points
              </div>
            </div>
            <div className="rounded-xl bg-[#0E3B43] p-4 text-white">
              <div className="text-xs text-[#B7D5D9]">Incremental disbursal (team estimate)</div>
              <div className="mt-1 font-display text-3xl font-semibold text-[#F2A541] tabular-nums">
                {formatCrores(incrementalDisbursalINR)}
              </div>
              <div className="mt-0.5 text-xs text-[#B7D5D9]">
                Avg ticket {formatINR(avgTicketINR)} · money the lending partner lends, not Paytm revenue
              </div>
            </div>
            <div className="rounded-xl bg-[#EBF5F5] p-4">
              <div className="text-xs font-medium text-[#0B615F]">Paytm revenue from it (team estimate)</div>
              <div className="mt-1 font-display text-3xl font-semibold text-[#0E3B43] tabular-nums">
                {formatCrores(paytmRevenueINR)}
              </div>
              <div className="mt-0.5 text-xs text-[#587479]">
                At {distributionFeePct}% distribution fee, plus payment volume kept on the Paytm QR
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pilot A/B Simulator */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#E6EFF0] pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-semibold text-[#0E3B43]">
              Madurai 45-Day A/B Pilot over Pongal (5,000 Merchants · 50/50 Split)
            </h3>
            <p className="text-xs text-[#587479]">
              Treatment: AI-timed offers, sales-linked repayment, Tamil Soundbox. Control: today&apos;s pre-approved offer with a fixed daily instalment.
            </p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-semibold ${
              pilotMetrics.kills
                ? 'border-[#F2C3B5] bg-[#FCECE7] text-[#B83914]'
                : pilotMetrics.proves
                  ? 'border-[#B8DEDC] bg-[#EBF5F5] text-[#0B615F]'
                  : 'border-[#F4D9AE] bg-[#FDF4E6] text-[#9A5F0A]'
            }`}
          >
            {pilotMetrics.kills ? <XCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {pilotMetrics.kills ? 'KILLS' : pilotMetrics.proves ? 'PROVES' : 'INCONCLUSIVE'}
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-xs font-medium text-[#0E3B43]">
                <label htmlFor="dpd-control">Control group 30+ DPD (input)</label>
                <span className="tabular-nums text-[#0F7C7A]">{controlDpdPct.toFixed(1)}%</span>
              </div>
              <input
                id="dpd-control"
                type="range"
                min="1"
                max="10"
                step="0.5"
                value={controlDpdPct}
                onChange={(e) => setControlDpdPct(Number(e.target.value))}
                className="mt-2 w-full accent-[#0F7C7A]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#0E3B43]">
                <label htmlFor="dpd-reduction">RupeeMind change in 30+ DPD (input)</label>
                <span className="tabular-nums text-[#0F7C7A]">
                  {dpdReductionPct >= 0 ? `−${dpdReductionPct}%` : `+${Math.abs(dpdReductionPct)}%`}
                </span>
              </div>
              <input
                id="dpd-reduction"
                type="range"
                min="-20"
                max="60"
                step="5"
                value={dpdReductionPct}
                onChange={(e) => setDpdReductionPct(Number(e.target.value))}
                className="mt-2 w-full accent-[#0F7C7A]"
              />
            </div>

            <div className="rounded-lg bg-[#F4F8F9] p-3.5 text-xs leading-relaxed text-[#37555A]">
              <strong>One metric decides it: 30+ DPD.</strong> Green <strong className="text-[#0B615F]">PROVES</strong> when RupeeMind&apos;s 30+ DPD is at least 25% below control. Red <strong className="text-[#B83914]">KILLS</strong> when it is equal to or above control. Also tracked: loan take-up, Paytm QR share of sales before vs after the loan, forecast accuracy, pause usage.
            </div>

            <div className="rounded-lg border border-[#D4E2E4] p-3.5 text-xs leading-relaxed text-[#37555A]">
              <strong>Why we expect a drop (simulation, {rc.borrowers} borrowers):</strong> on the same loans and sales, the fixed daily instalment left {rc.fixedBorrowersWithArrears} borrowers with arrears ({rc.fixedShortDays} short days) and took more than 12% of a day&apos;s sales on {formatIndianNumber(rc.fixedSqueezeDays)} days. RupeeMind: {rc.flexShortDays} short days, {rc.flexSqueezeDays} such days, about {formatINR(rc.avgSlowWeekCashGain)} more cash per shop in the slow week. Trade-off: loans close {rc.avgExtraDaysToClose} days later on average, at no extra cost.
            </div>
          </div>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pilotChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EFF0" />
                <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#0E3B43' }} />
                <YAxis tick={{ fontSize: 11, fill: '#587479' }} tickFormatter={(v) => `${v}%`} width={44} />
                <Tooltip
                  formatter={(v: unknown) => [`${Number(v).toFixed(1)}%`]}
                  contentStyle={{ borderRadius: 8, border: '1px solid #D4E2E4', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Control" fill="#9BB3B8" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="RupeeMind" fill="#0F7C7A" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Rewards and two-sided growth */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EFF0] pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#0E3B43]">Rewards and two-sided growth</h3>
            <p className="text-xs text-[#587479]">
              Reward digital supplier payments and on-time repayment, never borrowing more. Each distributor brings in the shops it supplies.
            </p>
          </div>
          <span className="rounded-md bg-[#FDF4E6] px-2.5 py-1 text-xs font-semibold text-[#9A5F0A]">Team estimate</span>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-xs font-medium text-[#37555A]">
                Distributors joining
                <input type="number" min={0} step={100} value={distributors}
                  onChange={(e) => setDistributors(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3 py-2 text-sm font-medium text-[#0E3B43] tabular-nums" />
              </label>
              <label className="block text-xs font-medium text-[#37555A]">
                Shops per distributor
                <input type="number" min={0} step={5} value={shopsPerDistributor}
                  onChange={(e) => setShopsPerDistributor(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3 py-2 text-sm font-medium text-[#0E3B43] tabular-nums" />
              </label>
              <label className="block text-xs font-medium text-[#37555A]">
                Shops that start paying via Paytm (%)
                <input type="number" min={0} max={100} step={5} value={conversionPct}
                  onChange={(e) => setConversionPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="mt-1.5 w-full rounded-lg border border-[#C6D8DB] px-3 py-2 text-sm font-medium text-[#0E3B43] tabular-nums" />
              </label>
            </div>
            <div className="overflow-hidden rounded-lg border border-[#E1ECEE]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F8F9] font-medium text-[#4A686D]">
                  <tr><th className="px-3 py-2">Who</th><th className="px-3 py-2">Rewarded for</th><th className="px-3 py-2">Reward (capped)</th></tr>
                </thead>
                <tbody className="divide-y divide-[#E6EFF0] text-[#37555A]">
                  <tr>
                    <td className="px-3 py-2 font-medium text-[#0E3B43]">Merchant</td>
                    <td className="px-3 py-2">Paying suppliers through Paytm (own money or credit, same rate)</td>
                    <td className="px-3 py-2">{REWARD_RULES.merchantPointsPer100} pt per ₹100, max {REWARD_RULES.merchantMonthlyCap}/month</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[#0E3B43]">Merchant</td>
                    <td className="px-3 py-2">Repaying on time</td>
                    <td className="px-3 py-2">Next limit +{REWARD_RULES.onTimeLimitUpPct}%, APR −{REWARD_RULES.onTimeAprCutPct} pts</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[#0E3B43]">Distributor</td>
                    <td className="px-3 py-2">Being paid by shops through Paytm</td>
                    <td className="px-3 py-2">{REWARD_RULES.distributorPointsPer100} pt per ₹100, max {formatIndianNumber(REWARD_RULES.distributorMonthlyCap)}/month</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-[#0E3B43]">Distributor</td>
                    <td className="px-3 py-2">Each shop it brings to pay via Paytm</td>
                    <td className="px-3 py-2">{REWARD_RULES.referralPoints} pts</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-[#6B858A]">1 point = ₹{REWARD_RULES.pointValueINR} (illustrative). Funded from Paytm&apos;s marketing budget; replace with actual costs.</p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-xl bg-[#F4F8F9] p-4">
              <div className="text-xs font-medium text-[#587479]">Shops reached through distributors</div>
              <div className="mt-1 font-display text-3xl font-semibold text-[#0E3B43] tabular-nums">{formatIndianNumber(growth.shopsReached)}</div>
              <div className="mt-0.5 text-xs text-[#6B858A]">{formatIndianNumber(growth.newMerchants)} start paying suppliers via Paytm, each a possible RupeeMind borrower</div>
            </div>
            <div className="rounded-xl bg-[#0E3B43] p-4 text-white">
              <div className="text-xs text-[#B7D5D9]">Maximum monthly reward budget</div>
              <div className="mt-1 font-display text-3xl font-semibold text-[#F2A541] tabular-nums">{formatINR(growth.monthlyRewardBudgetINR)}</div>
              <div className="mt-0.5 text-xs text-[#B7D5D9]">Worst case, everyone hits the cap · about {formatINR(growth.costPerNewMerchantINR)} per new merchant</div>
            </div>
          </div>
        </div>
      </section>

      {/* Key risks */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white p-6">
        <h3 className="text-base font-semibold text-[#0E3B43]">Key risks and how we handle them</h3>
        <div className="mt-4 overflow-hidden rounded-lg border border-[#E1ECEE]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F8F9] text-xs font-medium text-[#4A686D]">
              <tr>
                <th className="px-4 py-2.5">Risk</th>
                <th className="px-4 py-2.5">Mitigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EFF0] text-xs text-[#37555A]">
              <tr>
                <td className="px-4 py-3 font-medium text-[#0E3B43]">Forecast is wrong in a bad season</td>
                <td className="px-4 py-3">Loan capped at 25% of 90-day sales and by risk score; 80% prediction band shown; monthly retraining with drift checks.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#0E3B43]">Merchants pump QR volume for a bigger loan</td>
                <td className="px-4 py-3">Integrity check on payer concentration and round amounts holds the offer for human review ({pipeline.kpis.integrityHeld} held in this portfolio).</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#0E3B43]">Lending partner rejects sales-linked repayment</td>
                <td className="px-4 py-3">Pilot with one partner first; share the early-warning feed; partner sets the repay % cap and pause rules.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#0E3B43]">A pause is treated as loan restructuring</td>
                <td className="px-4 py-3">Pause is a contractual feature agreed in the KFS at sanction (max 10 days, no extra cost), not a change decided later. Lender decides.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#0E3B43]">Variable tenure makes APR disclosure harder</td>
                <td className="px-4 py-3">APR computed on the reference daily schedule with the fee deducted at disbursal; pauses add no cost, so APR can only fall. Format to confirm with partner.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#0E3B43]">Credit line on UPI eligibility</td>
                <td className="px-4 py-3">Per RBI/2023-24/58: partner must be a scheduled commercial or small finance bank (not a payments bank, RRB or NBFC); only for individuals, so sole-proprietor shops; prior consent captured in-app; the bank&apos;s policy sets limit, period and rate. Others get the loan in their own bank account instead.</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#0E3B43]">Paytm sees only part of the shop&apos;s sales</td>
                <td className="px-4 py-3">Bureau data with consent; a falling Paytm QR share after the loan is itself a risk signal; bank statements only with consent.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <RegulatoryPanel compact />
    </div>
  );
}
