import { DEFAULT_SEED, MERCHANT_COUNT, generateMerchants } from '../data/generate.ts';
import type {
  MerchantAnalysis,
  PortfolioBacktestSummary,
  RiskModelReport,
} from '../types.ts';
import { forecastMerchant, summarizePortfolioBacktest } from './forecast.ts';
import { detectCashGap } from './gap.ts';
import { buildOffer } from './offer.ts';
import { simulateFlexibleRepayment } from './repay.ts';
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
    const last90 = merchant.dailySettlements.slice(-90);
    const last90DaySales = Math.round(last90.reduce((a, b) => a + b, 0));

    analyses.push({
      merchant,
      forecast,
      gap,
      risk,
      offer,
      repayment,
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
    },
  };
}

export function getCachedPortfolio(): PortfolioPipelineResult {
  if (!cachedResult) {
    cachedResult = runPortfolioPipeline();
  }
  return cachedResult;
}
