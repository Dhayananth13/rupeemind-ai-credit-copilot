import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, RefreshCw, Smartphone } from 'lucide-react';
import { explainMerchantDecision } from '../ai/agent.ts';
import type { DecisionExplanationResult, MerchantAnalysis } from '../types.ts';
import { formatINR } from '../utils/format.ts';
import { LegacyLoanForm } from './LegacyLoanForm.tsx';
import { RegulatoryPanel } from './RegulatoryPanel.tsx';

interface MerchantInsightScreenProps {
  analysis: MerchantAnalysis;
  aiEnabled: boolean;
  onTurnAiOn: () => void;
  onOpenMerchantApp: () => void;
  onOpenAgent: () => void;
}

export function MerchantInsightScreen({
  analysis,
  aiEnabled,
  onTurnAiOn,
  onOpenMerchantApp,
  onOpenAgent,
}: MerchantInsightScreenProps) {
  const { merchant, forecast, gap, risk, offer } = analysis;
  const [explanation, setExplanation] = useState<DecisionExplanationResult | null>(null);
  const [loadingExp, setLoadingExp] = useState(false);

  useEffect(() => {
    setExplanation(null);
  }, [merchant.id]);

  const loadExplanation = async () => {
    setLoadingExp(true);
    const res = await explainMerchantDecision(analysis);
    setExplanation(res);
    setLoadingExp(false);
  };

  // Build combined chart: last 90 historical days (or full 180 toggleable) + 30-day forecast
  const [showFull180, setShowFull180] = useState(true);
  const chartData = useMemo(() => {
    const startIdx = showFull180 ? 0 : 90;
    const rows: Array<{
      day: number;
      label: string;
      actual: number | null;
      forecast: number | null;
      bandRange: [number, number] | null;
      isHistoricalSlow: boolean;
      isFestival: boolean;
    }> = [];

    for (let i = startIdx; i < merchant.dailySettlements.length; i++) {
      const inSlow = merchant.historicalSlowWeeks.some((sw) => i >= sw.startDay && i <= sw.endDay);
      const inHistFest = i >= merchant.festivalHistoryStart && i < merchant.festivalHistoryStart + merchant.festivalHistoryLength;
      rows.push({
        day: i + 1,
        label: i === 179 ? 'Today' : `D${i + 1}`,
        actual: merchant.dailySettlements[i],
        forecast: i === 179 ? merchant.dailySettlements[i] : null,
        bandRange: i === 179 ? [merchant.dailySettlements[i], merchant.dailySettlements[i]] : null,
        isHistoricalSlow: inSlow,
        isFestival: inHistFest,
      });
    }

    for (const p of forecast.points) {
      rows.push({
        day: p.day,
        label: `+${p.dayOffset}d`,
        actual: null,
        forecast: p.forecast,
        bandRange: [p.lower, p.upper],
        isHistoricalSlow: p.isSlowWeek,
        isFestival: p.isFestival,
      });
    }

    return rows;
  }, [merchant, forecast, showFull180]);

  if (!aiEnabled) {
    return <LegacyLoanForm analysis={analysis} onTurnAiOn={onTurnAiOn} />;
  }

  const gapDay = 180 + gap.daysUntilGap;
  const festEndDay = gapDay + merchant.upcomingFestivalLength - 1;
  const slowStartDay = merchant.upcomingSlowWeekOffset ? 180 + merchant.upcomingSlowWeekOffset : null;

  // Risk gauge SVG arc math
  const radius = 58;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - risk.score / 100);
  const gaugeColor = risk.score >= 80 ? '#0F7C7A' : risk.score >= 55 ? '#F2A541' : '#E4572E';

  return (
    <div className="space-y-6">
      {/* Merchant header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#587479]">
            <span>{merchant.id}</span>
            <span aria-hidden="true">·</span>
            <span>{merchant.city}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{merchant.category}</span>
            <span aria-hidden="true">·</span>
            <span>{merchant.language}</span>
            <span aria-hidden="true">·</span>
            <span>{merchant.monthsOnPaytm} months on Paytm</span>
            <span aria-hidden="true">·</span>
            <span>{merchant.hasSoundbox ? 'Soundbox active' : 'No Soundbox'}</span>
            {risk.isNewToCredit && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#A4670B]">New to credit</span>
              </>
            )}
          </div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#0E3B43]">
            {merchant.shopName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenAgent}
            className="shrink-0 whitespace-nowrap rounded-lg border border-[#C6D8DB] bg-white px-3.5 py-2 text-sm font-medium text-[#0E3B43] transition-colors hover:bg-[#F4F8F9]"
          >
            Agent &amp; Soundbox
          </button>
          <button
            type="button"
            onClick={onOpenMerchantApp}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F7C7A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B615F]"
          >
            <Smartphone className="h-4 w-4" />
            Merchant app view
          </button>
        </div>
      </div>

      {/* Forecast chart */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-semibold text-[#0E3B43]">
              Daily Paytm QR Settlements &amp; 30-Day Forecast
            </h3>
            <p className="mt-0.5 text-xs text-[#587479]">
              Holt-Winters additive model with weekly seasonality, festival uplift ({Math.round(forecast.festivalUpliftLearned * 100)}%), and 80% confidence band. Backtest MAPE: <span className="font-medium tabular-nums text-[#0E3B43]">{forecast.backtestMape}%</span>
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-[#EEF4F5] p-1">
            <button
              type="button"
              onClick={() => setShowFull180(true)}
              className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                showFull180 ? 'bg-white text-[#0E3B43] shadow-sm' : 'text-[#587479]'
              }`}
            >
              180d + 30d
            </button>
            <button
              type="button"
              onClick={() => setShowFull180(false)}
              className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                !showFull180 ? 'bg-white text-[#0E3B43] shadow-sm' : 'text-[#587479]'
              }`}
            >
              90d + 30d
            </button>
          </div>
        </div>

        <div className="mt-4 h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 18, right: 16, left: 6, bottom: 4 }}>
              <XAxis
                dataKey="day"
                tick={{ fontSize: 11, fill: '#587479' }}
                tickFormatter={(d) => (d === 180 ? 'Today' : d > 180 ? `+${d - 180}d` : `D${d}`)}
                minTickGap={28}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#587479' }}
                tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                width={52}
              />
              <Tooltip
                formatter={(value: unknown, name: unknown) => {
                  if (Array.isArray(value)) {
                    return [`${formatINR(Number(value[0]))} – ${formatINR(Number(value[1]))}`, '80% band'];
                  }
                  const label = name === 'actual' ? 'Actual QR' : 'Forecast';
                  return [formatINR(Number(value || 0)), label];
                }}
                labelFormatter={(d) => (Number(d) <= 180 ? `History Day ${d}` : `Forecast Day +${Number(d) - 180}`)}
                contentStyle={{
                  borderRadius: 8,
                  border: '1px solid #D4E2E4',
                  fontSize: 12,
                }}
              />

              {/* Upcoming festival shaded area */}
              <ReferenceArea
                x1={gapDay}
                x2={Math.min(210, festEndDay)}
                fill="#F2A541"
                fillOpacity={0.14}
                label={{ value: gap.festivalName, position: 'insideTop', fill: '#9A5F0A', fontSize: 11 }}
              />

              {/* Post-festival slow week */}
              {slowStartDay && slowStartDay <= 209 && (
                <ReferenceArea
                  x1={slowStartDay}
                  x2={Math.min(210, slowStartDay + 6)}
                  fill="#E4572E"
                  fillOpacity={0.09}
                  label={{ value: 'Slow week', position: 'insideTop', fill: '#B83914', fontSize: 10 }}
                />
              )}

              {/* Historical slow weeks */}
              {merchant.historicalSlowWeeks
                .filter((sw) => showFull180 || sw.endDay >= 90)
                .map((sw) => (
                  <ReferenceArea
                    key={`sw-${sw.startDay}`}
                    x1={Math.max(showFull180 ? 1 : 91, sw.startDay + 1)}
                    x2={sw.endDay + 1}
                    fill="#94AEB3"
                    fillOpacity={0.16}
                  />
                ))}

              <ReferenceLine
                x={180}
                stroke="#0E3B43"
                strokeDasharray="4 4"
                label={{ value: 'Today', position: 'top', fill: '#0E3B43', fontSize: 10 }}
              />

              {gap.hasGap && (
                <ReferenceLine
                  x={gapDay}
                  stroke="#E4572E"
                  strokeWidth={2}
                  label={{
                    value: `Gap ${formatINR(gap.gapAmount)} in ${gap.daysUntilGap}d`,
                    position: 'top',
                    fill: '#E4572E',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}

              <Area
                type="monotone"
                dataKey="bandRange"
                fill="#0F7C7A"
                fillOpacity={0.14}
                stroke="none"
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="actual"
                stroke="#0E3B43"
                strokeWidth={1.6}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="forecast"
                stroke="#0F7C7A"
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Cash-gap calculation: four plain steps, assumptions labelled */}
        <div className="mt-4 border-t border-[#E6EFF0] pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#0E3B43]">How the gap is calculated</h4>
            <span className="text-[11px] text-[#9A5F0A]">
              Amber = assumption in the demo data; with real data it comes from the shop&apos;s own spending
            </span>
          </div>
          {gap.stockNeed > 0 ? (
            <ol className="mt-3 grid gap-3 md:grid-cols-4">
              <li className="rounded-lg bg-[#F5F9FA] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#587479]">1 · {gap.festivalName} sales</div>
                <div className="mt-1 font-display text-lg font-semibold text-[#0E3B43] tabular-nums">
                  {formatINR(gap.expectedFestivalSales7d)}
                </div>
                <div className="mt-0.5 text-xs text-[#587479]">
                  AI forecast for the 7 peak days, learned from 180 days of QR sales (+{Math.round(forecast.festivalUpliftLearned * 100)}% festival jump)
                </div>
              </li>
              <li className="rounded-lg bg-[#F5F9FA] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#587479]">2 · Stock needed</div>
                <div className="mt-1 font-display text-lg font-semibold text-[#0E3B43] tabular-nums">
                  {formatINR(gap.stockNeed)}
                </div>
                <div className="mt-0.5 text-xs text-[#587479]">
                  <span className="font-semibold text-[#9A5F0A]">{gap.stockMultiplier}×</span> festival sales, so shelves don&apos;t run out
                </div>
              </li>
              <li className="rounded-lg bg-[#F5F9FA] p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#587479]">3 · Cash in hand</div>
                <div className="mt-1 font-display text-lg font-semibold text-[#0E3B43] tabular-nums">
                  {formatINR(gap.availableCash)}
                </div>
                <div className="mt-0.5 text-xs text-[#587479]">
                  {formatINR(gap.last30Settlements)} last-30-day sales, minus{' '}
                  <span className="font-semibold text-[#9A5F0A]">{Math.round(gap.runningCostRatio * 100)}%</span> running costs,{' '}
                  <span className="font-semibold text-[#9A5F0A]">{Math.round(gap.cashBufferFactor * 100)}%</span> kept as usable cash
                </div>
              </li>
              <li className={`rounded-lg p-3 ${gap.hasGap ? 'bg-[#FDF5F2]' : 'bg-[#EBF5F5]'}`}>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#587479]">4 · Cash gap</div>
                <div className={`mt-1 font-display text-lg font-semibold tabular-nums ${gap.hasGap ? 'text-[#E4572E]' : 'text-[#0F7C7A]'}`}>
                  {gap.hasGap ? formatINR(gap.gapAmount) : 'No gap'}
                </div>
                <div className="mt-0.5 text-xs text-[#587479]">
                  {gap.hasGap
                    ? `Stock needed minus cash in hand, ${gap.daysUntilGap} days before ${gap.festivalName}. Offered only above ₹5,000.`
                    : 'Cash in hand covers the stock needed.'}
                </div>
              </li>
            </ol>
          ) : (
            <p className="mt-2 text-xs text-[#587479]">{gap.reason}</p>
          )}
        </div>
      </section>

      {/* Risk gauge + Offer card */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Risk Score card */}
        <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#0E3B43]">On-Time Repayment Score</h3>
              <p className="mt-0.5 text-xs text-[#587479]">
                {risk.isNewToCredit
                  ? 'No bureau score — underwritten from 180 days of Paytm QR data.'
                  : `Bureau score ${merchant.bureauScore} combined with Paytm QR cash-flow signals.`}
              </p>
            </div>
            <span className="text-xs font-medium text-[#587479]">Min threshold: 55</span>
          </div>

          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-[96px] w-[150px] shrink-0">
              <svg viewBox="0 0 150 96" className="h-full w-full" aria-label={`Risk score ${risk.score} out of 100`}>
                <path
                  d="M 17 80 A 58 58 0 0 1 133 80"
                  fill="none"
                  stroke="#E6EFF0"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M 17 80 A 58 58 0 0 1 133 80"
                  fill="none"
                  stroke={gaugeColor}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute inset-x-0 bottom-2 text-center">
                <span className="font-display text-3xl font-semibold text-[#0E3B43] tabular-nums">
                  {risk.score}
                </span>
                <span className="text-xs text-[#6B858A]">/100</span>
              </div>
            </div>

            <div className="w-full space-y-2">
              <div className="text-xs font-semibold text-[#4A686D]">Top 3 model reasons</div>
              {risk.reasons.map((r) => (
                <div
                  key={r.feature}
                  className="flex items-center justify-between gap-3 rounded-lg bg-[#F5F9FA] px-3 py-2 text-xs"
                >
                  <span className="text-[#0E3B43]">{r.label.replace(/\s*\([^)]*\)$/, '')}</span>
                  <span className={`shrink-0 font-semibold tabular-nums ${r.impact >= 0 ? 'text-[#0F7C7A]' : 'text-[#E4572E]'}`}>
                    {r.impact >= 0 ? `+${r.impact}` : `−${Math.abs(r.impact)}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Offer card */}
        <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#0E3B43]">
                {offer.eligible ? 'Pre-Sized Working-Capital Offer' : `Status: ${offer.status}`}
              </h3>
              <p className="mt-0.5 text-xs text-[#587479]">{offer.partnerName}</p>
            </div>
            {offer.eligible && (
              <span className="rounded-md bg-[#FDF4E6] px-2.5 py-1 text-xs font-semibold text-[#9A5F0A]">
                {Math.round(offer.riskMultiplier * 100)}% risk tier
              </span>
            )}
          </div>

          {offer.eligible ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#E6EFF0] pb-3">
                <span className="text-xs font-medium text-[#587479]">Offer amount</span>
                <span className="font-display text-3xl font-semibold text-[#0E3B43] tabular-nums">
                  {formatINR(offer.loanAmount)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <div className="text-xs text-[#587479]">Tenure</div>
                  <div className="mt-0.5 font-semibold text-[#0E3B43] tabular-nums">{offer.tenureDays} days</div>
                </div>
                <div>
                  <div className="text-xs text-[#587479]">Daily repay</div>
                  <div className="mt-0.5 font-semibold text-[#0F7C7A] tabular-nums">{offer.dailyRepayPct}%</div>
                </div>
                <div>
                  <div className="text-xs text-[#587479]">APR</div>
                  <div className="mt-0.5 font-semibold text-[#0E3B43] tabular-nums">{offer.apr}%</div>
                </div>
                <div>
                  <div className="text-xs text-[#587479]">Total cost</div>
                  <div className="mt-0.5 font-semibold text-[#0E3B43] tabular-nums">{formatINR(offer.totalCost)}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#587479]">
                <span>Interest {formatINR(offer.interestCost)} · Processing fee {formatINR(offer.processingFee)}</span>
                <button
                  type="button"
                  onClick={onOpenMerchantApp}
                  className="inline-flex items-center gap-1 font-semibold text-[#0F7C7A] hover:underline"
                >
                  Review KFS &amp; Accept <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* The merchant's real options for the same stock money */}
              <div className="rounded-lg border border-[#E1ECEE]">
                <div className="border-b border-[#E1ECEE] bg-[#F4F8F9] px-3 py-2 text-xs font-semibold text-[#0E3B43]">
                  {merchant.ownerName}&apos;s options for {formatINR(offer.loanAmount)} of {gap.festivalName} stock
                </div>
                <div className="divide-y divide-[#E6EFF0] text-xs">
                  <div className="grid grid-cols-[1fr_auto] gap-2 px-3 py-2">
                    <div>
                      <div className="font-medium text-[#0E3B43]">Moneylender (3% a month)</div>
                      <div className="text-[#6B858A]">Fixed repayments; no slow-week relief</div>
                    </div>
                    <div className="text-right font-semibold text-[#E4572E] tabular-nums">{formatINR(offer.moneylenderCost)}</div>
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-2 px-3 py-2">
                    <div>
                      <div className="font-medium text-[#0E3B43]">Distributor credit</div>
                      <div className="text-[#6B858A]">Often no interest, but usually limited to that distributor&apos;s goods and a short period; rarely covers a full festival order</div>
                    </div>
                    <div className="text-right font-semibold text-[#587479]">Limited</div>
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-2 bg-[#EBF5F5] px-3 py-2">
                    <div>
                      <div className="font-medium text-[#0B615F]">RupeeMind ({offer.apr}% APR)</div>
                      <div className="text-[#37555A]">Any supplier; repaid as {offer.dailyRepayPct}% of daily sales, 2% in a slow week</div>
                    </div>
                    <div className="text-right font-semibold text-[#0B615F] tabular-nums">{formatINR(offer.totalCost)}</div>
                  </div>
                </div>
                <div className="border-t border-[#E1ECEE] px-3 py-2 text-xs font-semibold text-[#0B615F]">
                  Saves about {formatINR(Math.max(0, offer.moneylenderCost - offer.totalCost))} against the moneylender
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <ul className="space-y-2 text-sm text-[#37555A]">
                {offer.declineReasons.map((reason) => (
                  <li key={reason} className="rounded-lg bg-[#FDF5F2] px-3 py-2 text-xs text-[#9C3515]">
                    {reason}
                  </li>
                ))}
              </ul>
              <div className="rounded-lg bg-[#F4F8F9] p-3 text-xs text-[#37555A]">
                <span className="font-semibold text-[#0E3B43]">How to improve: </span>
                {offer.improveTip}
              </div>
              {offer.shortHistory && offer.starterLimit > 0 && (
                <div className="rounded-lg border border-[#B8DEDC] bg-[#EBF5F5] p-3 text-xs text-[#0B615F]">
                  <span className="font-semibold">Starter limit: up to {formatINR(offer.starterLimit)}</span> · peer estimate from
                  established {merchant.category} shops in {merchant.city}. Grows as Paytm QR history builds.
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Gemini Decision Explanation */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-semibold text-[#0E3B43]">Explain This Decision</h3>
            <p className="mt-0.5 text-xs text-[#587479]">
              Plain 3-sentence summary for the human credit team and DPDP explainability audits.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {explanation && (
              <span className="rounded-md bg-[#EEF4F5] px-2.5 py-1 text-xs font-medium text-[#37555A]">
                AI: {explanation.source}
              </span>
            )}
            <button
              type="button"
              onClick={loadExplanation}
              disabled={loadingExp}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0E3B43] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#16505A] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingExp ? 'animate-spin' : ''}`} />
              {loadingExp ? 'Generating...' : explanation ? 'Regenerate explanation' : 'Explain this decision'}
            </button>
          </div>
        </div>

        <div className="mt-4">
          {loadingExp ? (
            <div className="space-y-2">
              <div className="h-4 w-full animate-pulse rounded bg-[#E6EFF0]" />
              <div className="h-4 w-11/12 animate-pulse rounded bg-[#E6EFF0]" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-[#E6EFF0]" />
            </div>
          ) : explanation ? (
            <div className="space-y-2 text-sm leading-relaxed text-[#29474C]">
              {explanation.sentences.map((s, idx) => (
                <p key={idx}>{s}</p>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#6B858A]">
              Click &ldquo;Explain this decision&rdquo; to generate a concise rationale grounded directly in {merchant.shopName}&apos;s forecast, risk score, and offer math.
            </p>
          )}
        </div>
      </section>

      <RegulatoryPanel />
    </div>
  );
}
