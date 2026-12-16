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

interface BusinessCaseScreenProps {
  pipeline: PortfolioPipelineResult;
}

export function BusinessCaseScreen({ pipeline }: BusinessCaseScreenProps) {
  // Size-of-prize calculator (labeled "team estimate")
  const [subscriptionMerchantsCr, setSubscriptionMerchantsCr] = useState(1.64);
  const [currentPenetrationPct, setCurrentPenetrationPct] = useState(7.0);
  const [targetPenetrationPct, setTargetPenetrationPct] = useState(10.0);
  const [avgTicketINR, setAvgTicketINR] = useState(200000);

  // Pilot simulator controls (5,000 merchants in Madurai, 45 days, 50/50 A/B)
  const [aiTakeUpLift, setAiTakeUpLift] = useState(2.35);
  const [pauseDelinquencyReduction, setPauseDelinquencyReduction] = useState(0.9);

  const incrementalBorrowers = Math.max(
    0,
    Math.round(subscriptionMerchantsCr * 10000000 * ((targetPenetrationPct - currentPenetrationPct) / 100))
  );
  const incrementalDisbursalINR = incrementalBorrowers * avgTicketINR;

  // Derive pilot baseline dynamically from portfolio approval/repayment metrics
  const pilotMetrics = useMemo(() => {
    const baseApproval = pipeline.kpis.approvalRate;
    const baseOnTime = Math.max(82, Math.min(94, 100 - pipeline.riskModel.positiveRate * 0.45));
    const controlTakeUp = Math.round(Math.max(4.5, Math.min(9, baseApproval * 0.085)) * 10) / 10;
    const treatmentTakeUp = Math.round(controlTakeUp * aiTakeUpLift * 10) / 10;

    const controlOnTime = Math.round(baseOnTime * 10) / 10;
    const treatmentOnTime = Math.round(Math.min(98.5, controlOnTime + Math.max(-1.5, pauseDelinquencyReduction * 1.4)) * 10) / 10;

    const controlDelinquency = Math.round((100 - controlOnTime) * 0.42 * 10) / 10;
    const treatmentDelinquency = Math.round(Math.max(0.8, controlDelinquency - pauseDelinquencyReduction) * 10) / 10;

    const proves = treatmentTakeUp >= 2 * controlTakeUp && treatmentOnTime >= controlOnTime && treatmentDelinquency <= controlDelinquency;
    const kills = treatmentDelinquency > controlDelinquency;

    return {
      controlTakeUp,
      treatmentTakeUp,
      controlOnTime,
      treatmentOnTime,
      controlDelinquency,
      treatmentDelinquency,
      proves,
      kills,
    };
  }, [pipeline, aiTakeUpLift, pauseDelinquencyReduction]);

  const pilotChartData = [
    { metric: 'Take-up %', Control: pilotMetrics.controlTakeUp, RupeeMind: pilotMetrics.treatmentTakeUp },
    { metric: 'On-time %', Control: pilotMetrics.controlOnTime, RupeeMind: pilotMetrics.treatmentOnTime },
    { metric: '30d Delinq. %', Control: pilotMetrics.controlDelinquency, RupeeMind: pilotMetrics.treatmentDelinquency },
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
                Avg ticket {formatINR(avgTicketINR)}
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
              Madurai 45-Day A/B Pilot Simulator (5,000 Merchants · 50/50 Split)
            </h3>
            <p className="text-xs text-[#587479]">
              Treatment: AI-timed offers + flexible daily repay + Tamil Soundbox vs. Control: today&apos;s fixed-EMI journey.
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
                <label htmlFor="lift-slider">AI-timed offer take-up multiplier</label>
                <span className="tabular-nums text-[#0F7C7A]">{aiTakeUpLift.toFixed(2)}× control</span>
              </div>
              <input
                id="lift-slider"
                type="range"
                min="1.1"
                max="3.2"
                step="0.05"
                value={aiTakeUpLift}
                onChange={(e) => setAiTakeUpLift(Number(e.target.value))}
                className="mt-2 w-full accent-[#0F7C7A]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#0E3B43]">
                <label htmlFor="delinq-slider">30-day delinquency change (slow-week pause)</label>
                <span className="tabular-nums text-[#0F7C7A]">
                  {pauseDelinquencyReduction >= 0 ? `−${pauseDelinquencyReduction.toFixed(1)}` : `+${Math.abs(pauseDelinquencyReduction).toFixed(1)}`} pp
                </span>
              </div>
              <input
                id="delinq-slider"
                type="range"
                min="-1.5"
                max="2.2"
                step="0.1"
                value={pauseDelinquencyReduction}
                onChange={(e) => setPauseDelinquencyReduction(Number(e.target.value))}
                className="mt-2 w-full accent-[#0F7C7A]"
              />
            </div>

            <div className="rounded-lg bg-[#F4F8F9] p-3.5 text-xs leading-relaxed text-[#37555A]">
              <strong>Decision rule:</strong> Green <strong className="text-[#0B615F]">PROVES</strong> when take-up ≥ 2× control and on-time repayment ≥ control. Red <strong className="text-[#B83914]">KILLS</strong> immediately if 30-day delinquency exceeds control.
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

      <RegulatoryPanel compact />
    </div>
  );
}
