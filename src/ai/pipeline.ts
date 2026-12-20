import { DEFAULT_SEED, MERCHANT_COUNT, generateMerchants } from '../data/generate.ts';
import type {
  MerchantAnalysis,
  PortfolioBacktestSummary,
  RiskModelReport,
} from '../types.ts';
import { forecastMerchant, summarizePortfolioBacktest } from './forecast.ts';
import { detectCashGap } from './gap.ts';
import { buildOffer } from './offer.ts';
import { compareRepayment, simulateFlexibleRepayment } from './repay.ts';
import { predictRisk, trainRiskModel } from './risk.ts';

export interface PortfolioPipelineResult {
  analyses: MerchantAnalysis[];
  hero: MerchantAnalysis;
  riskModel: RiskModelReport;
  backtestSummary: PortfolioBacktestSummary;
  generationMs: number;
  pipelineMs: number;
  kpis: {
    totalMerchants: number;
    gapsPredicted: number;
    offersGenerated: number;
    declinedCount: number;
    declinedGapsCount: number;
    watchCount: number;
    approvalRate: number;
    totalOfferValue: number;
    avgRiskScore: number;
    newToCreditTotal: number;
    newToCreditServed: number;
    integrityHeld: number;
    shortHistoryCount: number;
  };
  /** Same borrowers, same sales paths: today's fixed daily instalment vs RupeeMind */
  repaymentComparison: {
    borrowers: number;
    fixedBorrowersWithArrears: number;
    fixedShortDays: number;
    flexShortDays: number;
    fixedSqueezeDays: number;
    flexSqueezeDays: number;
    avgSlowWeekCashGain: number;
    avgExtraDaysToClose: number;
  };
}

let cachedResult: PortfolioPipelineResult | null = null;

export function runPortfolioPipeline(seed = DEFAULT_SEED, count = MERCHANT_COUNT): PortfolioPipelineResult {
  const t0 = performance.now();
  const merchants = generateMerchants(seed, count);
  const tGen = performance.now();

  const riskModel = trainRiskModel(merchants);
  const analyses: MerchantAnalysis[] = [];

  for (let i = 0; i < merchants.length; i++) {
    const merchant = merchants[i];
    const forecast = forecastMerchant(merchant, 30);
    const gap = detectCashGap(merchant, forecast);
    const risk = predictRisk(merchant, riskModel);
    const offer = buildOffer(merchant, forecast, gap, risk);
    const repayment = simulateFlexibleRepayment(merchant, forecast, offer);
    const comparison = compareRepayment(merchant, forecast, offer);
    const last90 = merchant.dailySettlements.slice(-90);
    const last90DaySales = Math.round(last90.reduce((a, b) => a + b, 0));

    analyses.push({
      merchant,
      forecast,
      gap,
      risk,
      offer,
      repayment,
      comparison,
      last90DaySales,
      avgDailySales: risk.avgDailySales,
    });
  }

  const backtestSummary = summarizePortfolioBacktest(analyses.map((a) => a.forecast));
  const hero = analyses.find((a) => a.merchant.isHero) || analyses[0];

  const gapsPredicted = analyses.filter((a) => a.gap.hasGap).length;
  const offersGenerated = analyses.filter((a) => a.offer.status === 'Offer ready').length;
  const declinedGapsCount = analyses.filter((a) => a.gap.hasGap && a.offer.status === 'Declined').length;
  const declinedCount = analyses.filter((a) => a.offer.status === 'Declined').length;
  const watchCount = analyses.filter((a) => a.offer.status === 'Watch').length;
  const approvalRate =
    gapsPredicted > 0
      ? Math.round((offersGenerated / gapsPredicted) * 1000) / 10
      : 0;
  const totalOfferValue = analyses.reduce((sum, a) => sum + a.offer.loanAmount, 0);
  const avgRiskScore =
    Math.round((analyses.reduce((sum, a) => sum + a.risk.score, 0) / Math.max(1, analyses.length)) * 10) / 10;
  const newToCreditTotal = analyses.filter((a) => a.risk.isNewToCredit).length;
  const newToCreditServed = analyses.filter((a) => a.risk.isNewToCredit && a.offer.status === 'Offer ready').length;

  // Peer-based starter limit for shops new to Paytm: 2% of the median 90-day sales of
  // established shops of the same type in the same city, between ₹5,000 and ₹25,000
  for (const a of analyses) {
    if (!a.offer.shortHistory) continue;
    const peers = analyses
      .filter(
        (p) =>
          !p.offer.shortHistory &&
          p.merchant.city === a.merchant.city &&
          p.merchant.category === a.merchant.category
      )
      .map((p) => p.last90DaySales)
      .sort((x, y) => x - y);
    if (peers.length === 0) continue;
    const median = peers[Math.floor(peers.length / 2)];
    a.offer.starterLimit = Math.max(5000, Math.min(25000, Math.round((median * 0.02) / 1000) * 1000));
  }
  const shortHistoryCount = analyses.filter((a) => a.offer.shortHistory).length;

  const integrityHeld = analyses.filter((a) => a.offer.integrityFlagged).length;

  const comps = analyses.map((a) => a.comparison).filter((c): c is NonNullable<typeof c> => c !== null);
  const n = Math.max(1, comps.length);
  const repaymentComparison = {
    borrowers: comps.length,
    fixedBorrowersWithArrears: comps.filter((c) => c.fixed.shortDays > 0).length,
    fixedShortDays: comps.reduce((s, c) => s + c.fixed.shortDays, 0),
    flexShortDays: comps.reduce((s, c) => s + c.flex.shortDays, 0),
    fixedSqueezeDays: comps.reduce((s, c) => s + c.fixed.squeezeDays, 0),
    flexSqueezeDays: comps.reduce((s, c) => s + c.flex.squeezeDays, 0),
    avgSlowWeekCashGain: Math.round(comps.reduce((s, c) => s + c.slowWeekCashGain, 0) / n),
    avgExtraDaysToClose:
      Math.round((comps.reduce((s, c) => s + (c.flex.daysToClose - c.fixed.daysToClose), 0) / n) * 10) / 10,
  };

  const tEnd = performance.now();

  return {
    analyses,
    hero,
    riskModel,
    backtestSummary,
    generationMs: Math.round(tGen - t0),
    pipelineMs: Math.round(tEnd - t0),
    kpis: {
      totalMerchants: analyses.length,
      gapsPredicted,
      offersGenerated,
      declinedCount,
      declinedGapsCount,
      watchCount,
      approvalRate,
      totalOfferValue,
      avgRiskScore,
      newToCreditTotal,
      newToCreditServed,
      integrityHeld,
      shortHistoryCount,
    },
    repaymentComparison,
  };
}

export function getCachedPortfolio(): PortfolioPipelineResult {
  if (!cachedResult) {
    cachedResult = runPortfolioPipeline();
  }
  return cachedResult;
}
