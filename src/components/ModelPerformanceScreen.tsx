import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PortfolioPipelineResult } from '../ai/pipeline.ts';
import { formatINR } from '../utils/format.ts';

interface ModelPerformanceScreenProps {
  pipeline: PortfolioPipelineResult;
}

export function ModelPerformanceScreen({ pipeline }: ModelPerformanceScreenProps) {
  const { riskModel, backtestSummary, hero } = pipeline;

  const heroBtData = hero.forecast.backtestActuals.map((actual, idx) => ({
    day: `D${151 + idx}`,
    actual,
    predicted: hero.forecast.backtestPreds[idx],
    lower: hero.forecast.backtestLowers[idx],
    upper: hero.forecast.backtestUppers[idx],
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-[#0E3B43]">Model Performance</h2>
        <p className="mt-1 text-sm text-[#4A686D]">
          Every model is trained and evaluated live in your browser on the seeded 1,000-merchant dataset ({pipeline.pipelineMs} ms total runtime).
        </p>
        <div className="mt-3 rounded-lg border border-[#F4D9AE] bg-[#FDF4E6] px-4 py-3 text-xs leading-relaxed text-[#6B4A10]">
          <strong>Read these numbers honestly.</strong> The synthetic default labels are generated from the same kinds of
          signals the risk model learns from, so a high AUC here shows the pipeline works end to end, not real-world
          accuracy. Week 0 of the pilot retrains and validates every model on Paytm&apos;s anonymised transaction and
          repayment sample before any merchant sees an offer.
        </div>
      </div>

      {/* Headline metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#D4E2E4] bg-white p-5">
          <div className="text-xs font-medium text-[#587479]">Portfolio Forecast MAPE</div>
          <div className="mt-2 font-display text-3xl font-semibold text-[#0F7C7A] tabular-nums">
            {backtestSummary.avgMape}%
          </div>
          <div className="mt-1 text-xs text-[#6B858A]">Target &lt; 15% · Hero: {hero.forecast.backtestMape}%</div>
        </div>

        <div className="rounded-xl border border-[#D4E2E4] bg-white p-5">
          <div className="text-xs font-medium text-[#587479]">80% Band Coverage</div>
          <div className="mt-2 font-display text-3xl font-semibold text-[#0E3B43] tabular-nums">
            {backtestSummary.coveragePct}%
          </div>
          <div className="mt-1 text-xs text-[#6B858A]">Days 151–180 out-of-sample</div>
        </div>

        <div className="rounded-xl border border-[#D4E2E4] bg-white p-5">
          <div className="text-xs font-medium text-[#587479]">Risk Model ROC AUC</div>
          <div className="mt-2 font-display text-3xl font-semibold text-[#0F7C7A] tabular-nums">
            {riskModel.auc.toFixed(3)}
          </div>
          <div className="mt-1 text-xs text-[#6B858A]">Target ≥ 0.75 · {riskModel.testSize} test merchants</div>
        </div>

        <div className="rounded-xl border border-[#D4E2E4] bg-white p-5">
          <div className="text-xs font-medium text-[#587479]">Test Set Accuracy</div>
          <div className="mt-2 font-display text-3xl font-semibold text-[#0E3B43] tabular-nums">
            {riskModel.accuracy}%
          </div>
          <div className="mt-1 text-xs text-[#6B858A]">{riskModel.trainSize}/{riskModel.testSize} train/test split</div>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 10-bucket Calibration Chart */}
        <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
          <h3 className="text-base font-semibold text-[#0E3B43]">10-Bucket Risk Calibration Curve</h3>
          <p className="mt-0.5 text-xs text-[#587479]">
            Predicted default probability vs. observed synthetic default rate across deciles on the held-out test set.
          </p>
          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={riskModel.calibration} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EFF0" />
                <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#587479' }} />
                <YAxis tick={{ fontSize: 11, fill: '#587479' }} tickFormatter={(v) => `${v}%`} width={44} />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [
                    `${Number(v).toFixed(1)}%`,
                    name === 'predictedDefaultPct' ? 'Predicted default %' : 'Observed default %',
                  ]}
                  contentStyle={{ borderRadius: 8, border: '1px solid #D4E2E4', fontSize: 12 }}
                />
                <Line type="monotone" dataKey="predictedDefaultPct" stroke="#0E3B43" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} isAnimationActive={false} />
                <Line type="monotone" dataKey="actualDefaultPct" stroke="#0F7C7A" strokeWidth={2.4} dot={{ r: 4 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Feature Importance Bar Chart */}
        <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
          <h3 className="text-base font-semibold text-[#0E3B43]">Logistic Regression Feature Weights</h3>
          <p className="mt-0.5 text-xs text-[#587479]">
            Standardized coefficients learned by gradient descent (teal reduces default risk; coral increases risk).
          </p>
          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={riskModel.featureImportance}
                layout="vertical"
                margin={{ top: 6, right: 20, left: 12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EFF0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#587479' }} />
                <YAxis type="category" dataKey="label" tick={{ fontSize: 11, fill: '#0E3B43' }} width={145} />
                <ReferenceLine x={0} stroke="#0E3B43" />
                <Tooltip
                  formatter={(v: unknown) => [Number(v).toFixed(3), 'Logit weight']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #D4E2E4', fontSize: 12 }}
                />
                <Bar dataKey="weight" radius={[4, 4, 4, 4]} isAnimationActive={false}>
                  {riskModel.featureImportance.map((entry) => (
                    <Cell
                      key={entry.feature}
                      fill={entry.weight <= 0 ? '#0F7C7A' : '#E4572E'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Hero Forecast Backtest Chart */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white p-5">
        <h3 className="text-base font-semibold text-[#0E3B43]">
          Murugan Stores Forecast Backtest (Days 151–180)
        </h3>
        <p className="mt-0.5 text-xs text-[#587479]">
          Trained on days 1–150, evaluated out-of-sample on days 151–180 · MAPE <span className="font-semibold text-[#0E3B43] tabular-nums">{hero.forecast.backtestMape}%</span> · 80% CI coverage <span className="font-semibold text-[#0E3B43] tabular-nums">{hero.forecast.backtestCoverage}%</span>
        </p>
        <div className="mt-4 h-[230px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={heroBtData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6EFF0" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#587479' }} minTickGap={16} />
              <YAxis tick={{ fontSize: 11, fill: '#587479' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} width={48} />
              <Tooltip
                formatter={(v: unknown, name: unknown) => [
                  formatINR(Number(v)),
                  name === 'actual' ? 'Actual QR' : 'Predicted QR',
                ]}
                contentStyle={{ borderRadius: 8, border: '1px solid #D4E2E4', fontSize: 12 }}
              />
              <Line type="monotone" dataKey="actual" stroke="#0E3B43" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
              <Line type="monotone" dataKey="predicted" stroke="#0F7C7A" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Sample of 10 Test Predictions */}
      <section className="rounded-xl border border-[#D4E2E4] bg-white">
        <div className="border-b border-[#E6EFF0] px-5 py-4">
          <h3 className="text-base font-semibold text-[#0E3B43]">Sample Test-Set Predictions vs. Actual Labels</h3>
          <p className="mt-0.5 text-xs text-[#587479]">First 10 held-out merchants from the 20% evaluation split.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[#E6EFF0] bg-[#F5F9FA] text-xs font-medium text-[#4A686D]">
              <tr>
                <th className="px-5 py-2.5">Merchant</th>
                <th className="px-5 py-2.5">Bureau</th>
                <th className="px-5 py-2.5 text-right">Score (on-time)</th>
                <th className="px-5 py-2.5 text-right">Pred. default %</th>
                <th className="px-5 py-2.5 text-right">Actual label</th>
                <th className="px-5 py-2.5 text-right">Prediction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF3F4] text-xs">
              {riskModel.samplePredictions.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-3">
                    <span className="font-medium text-[#0E3B43]">{row.shopName}</span>
                    <span className="ml-2 text-[#6B858A]">{row.city}</span>
                  </td>
                  <td className="px-5 py-3 text-[#4A686D]">
                    {row.isNewToCredit ? 'New to credit' : 'Has bureau'}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-[#0E3B43] tabular-nums">
                    {row.predictedScore}/100
                  </td>
                  <td className="px-5 py-3 text-right text-[#4A686D] tabular-nums">
                    {row.predictedDefaultPct}%
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className={row.actualDefaulted === 1 ? 'font-medium text-[#E4572E]' : 'text-[#0F7C7A]'}>
                      {row.actualDefaulted === 1 ? 'Defaulted' : 'On-time'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className={`font-semibold ${row.correct ? 'text-[#0F7C7A]' : 'text-[#E4572E]'}`}>
                      {row.correct ? 'Correct' : 'Missed'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
