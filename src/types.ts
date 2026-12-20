export type City = 'Madurai' | 'Chennai' | 'Coimbatore' | 'Bengaluru' | 'Pune' | 'Hyderabad';

export type MerchantCategory =
  | 'kirana'
  | 'food stall'
  | 'pharmacy'
  | 'mobile & recharge shop'
  | 'tailor'
  | 'fruit & vegetable';

export type MerchantLanguage = 'Tamil' | 'Hindi' | 'Telugu' | 'Kannada' | 'Marathi' | 'English';

export type AgentMessageType = 'offer' | 'reminder' | 'slow-week' | 'thank-you';

export interface SlowWeekWindow {
  startDay: number;
  endDay: number;
  dropFactor: number; // e.g., 0.6 means -40%
}

export interface Merchant {
  id: string;
  shopName: string;
  ownerName: string;
  city: City;
  category: MerchantCategory;
  language: MerchantLanguage;
  monthsOnPaytm: number;
  hasSoundbox: boolean;
  subscriptionPlan: boolean;
  pastLoans: number;
  onTimeRepaymentRate: number; // 0.55 - 1.0
  bureauScore: number | null; // null = new-to-credit
  dailyCollections: number[]; // length 180
  dailySettlements: number[]; // length 180 (0 MDR on UPI)
  festivalHistoryStart: number; // historical festival window index in 0..179
  festivalHistoryLength: number;
  festivalUplift: number; // e.g. 0.85 means +85%
  festivalIntensity: number; // 0.0 - 1.2 merchant-specific festival exposure
  runningCostRatio: number; // 0.42 - 0.68 merchant-specific operating cost share
  cashBufferFactor: number; // 0.65 - 1.25 retained share of 30d surplus
  upcomingFestivalName: string;
  upcomingFestivalDaysAhead: number; // days after day 179 (e.g. 18)
  upcomingFestivalLength: number; // 10 days
  upcomingSlowWeekOffset: number | null; // days after upcoming festival starts, or post-festival dip
  historicalSlowWeeks: SlowWeekWindow[];
  isInSlowWeek: boolean;
  isHero: boolean;
  /** Used strictly to generate synthetic binary labels for training/testing the logistic regression model */
  hiddenTrueDefaultProb: number;
  /** Synthetic ground-truth label (1 = defaulted, 0 = repaid on time) */
  defaulted: number;
  /** Share of last-30-day QR value from the top 3 payers (circular-volume signal) */
  topPayerSharePct: number;
  /** Share of last-30-day QR payments in round amounts (₹500, ₹1,000 …) */
  roundAmountSharePct: number;
}

export interface IntegrityCheck {
  flagged: boolean;
  reasons: string[];
}

export interface ForecastPoint {
  day: number; // 180..209
  dayOffset: number; // 1..30
  label: string;
  forecast: number;
  lower: number;
  upper: number;
  isFestival: boolean;
  isSlowWeek: boolean;
}

export interface ForecastResult {
  points: ForecastPoint[];
  residualStd: number;
  backtestMape: number;
  backtestCoverage: number;
  festivalUpliftLearned: number;
  backtestActuals: number[];
  backtestPreds: number[];
  backtestLowers: number[];
  backtestUppers: number[];
}

export interface PortfolioBacktestSummary {
  avgMape: number;
  medianMape: number;
  coveragePct: number;
  merchantsEvaluated: number;
}

export interface GapResult {
  hasGap: boolean;
  gapAmount: number;
  daysUntilGap: number;
  stockNeed: number;
  availableCash: number;
  expectedFestivalSales7d: number;
  runningCosts14d: number;
  festivalName: string;
  reason: string;
  /** Inputs shown on screen so the gap calculation is explainable */
  last30Settlements: number;
  runningCostRatio: number;
  cashBufferFactor: number;
  stockMultiplier: number;
}

export interface RiskFeatureReason {
  feature: string;
  label: string;
  impact: number; // signed points contribution toward on-time score
}

export interface RiskPrediction {
  defaultProbability: number;
  score: number; // 0..100 probability of on-time repayment
  reasons: RiskFeatureReason[];
  allContributions: RiskFeatureReason[];
  isNewToCredit: boolean;
  avgDailySales: number;
  salesVolatility: number;
  settlementRegularity: number;
}

export interface CalibrationBucket {
  bucket: string;
  predictedDefaultPct: number;
  actualDefaultPct: number;
  count: number;
}

export interface FeatureImportanceItem {
  feature: string;
  label: string;
  weight: number;
  absWeight: number;
  direction: 'reduces_risk' | 'increases_risk';
}

export interface TestPredictionSample {
  id: string;
  shopName: string;
  city: City;
  isNewToCredit: boolean;
  predictedScore: number;
  predictedDefaultPct: number;
  actualDefaulted: number;
  correct: boolean;
}

export interface RiskModelReport {
  auc: number;
  accuracy: number;
  trainSize: number;
  testSize: number;
  positiveRate: number;
  calibration: CalibrationBucket[];
  featureImportance: FeatureImportanceItem[];
  samplePredictions: TestPredictionSample[];
  weights: number[];
  bias: number;
  means: number[];
  stds: number[];
  bureauMean: number;
  monotonicOnTimePassed: boolean;
}

export type OfferStatus = 'Offer ready' | 'Watch' | 'Declined';

export interface OfferResult {
  status: OfferStatus;
  eligible: boolean;
  loanAmount: number;
  tenureDays: 60 | 90 | 120;
  dailyRepayPct: number; // percentage e.g. 6.4 (0..12)
  interestCost: number;
  processingFee: number;
  totalCost: number;
  apr: number; // annualized all-inclusive %
  riskMultiplier: number;
  maxEligibleBySales: number;
  forecastSettlementsOverTenure: number;
  partnerName: string;
  declineReasons: string[];
  improveTip: string;
  /** Most slow-week pause days allowed per loan (written into the KFS) */
  pauseCapDays: number;
  /** Most extra days the tenure can stretch because of pauses, at no extra cost */
  maxExtensionDays: number;
  /** True when the offer is held because QR volume looks pumped or circular */
  integrityFlagged: boolean;
  /** Cost of the same amount for the same days from a moneylender at 3% a month */
  moneylenderCost: number;
  /** True when the shop has too little Paytm QR history for a forecast-based offer */
  shortHistory: boolean;
  /** Peer-based starter limit for shops new to Paytm (same type of shop, same city) */
  starterLimit: number;
}

export interface RepaymentDayPoint {
  day: number;
  label: string;
  sales: number;
  forecast: number;
  repayPct: number;
  deduction: number;
  balance: number;
  paused: boolean;
  isFestival: boolean;
  isSlowWeek: boolean;
}

export interface RepaymentSimulation {
  schedule: RepaymentDayPoint[];
  daysToClose: number;
  baseTenureDays: number;
  extendedDays: number;
  daysPaused: number;
  pctDaysPaused: number;
  totalRepaid: number;
  fullyRepaid: boolean;
  firstPauseDay: number | null;
}

export interface FixedEdiDayPoint {
  day: number;
  sales: number;
  deduction: number;
  arrears: number;
  sharePct: number;
  isSlowWeek: boolean;
}

export interface FixedEdiSimulation {
  edi: number;
  schedule: FixedEdiDayPoint[];
  shortDays: number;
  maxArrears: number;
  daysToClose: number;
  fullyRepaid: boolean;
}

export interface RepaymentModelSummary {
  shortDays: number;
  maxArrears: number;
  daysToClose: number;
  peakSharePct: number;
  squeezeDays: number;
  slowWeekCashLeft: number;
}

export interface RepaymentComparisonPoint {
  day: number;
  sales: number;
  fixedCashLeft: number;
  flexCashLeft: number;
  fixedSharePct: number;
  flexSharePct: number;
  isSlowWeek: boolean;
}

export interface RepaymentComparison {
  fixed: RepaymentModelSummary & { edi: number };
  flex: RepaymentModelSummary & { daysPaused: number };
  slowWeekCashGain: number;
  chart: RepaymentComparisonPoint[];
}

export interface MerchantAnalysis {
  merchant: Merchant;
  forecast: ForecastResult;
  gap: GapResult;
  risk: RiskPrediction;
  offer: OfferResult;
  repayment: RepaymentSimulation | null;
  comparison: RepaymentComparison | null;
  last90DaySales: number;
  avgDailySales: number;
}

export interface AgentComplianceCheck {
  mentionsAPR: boolean;
  noThreats: boolean;
  withinCallHours: boolean;
}

export interface AgentMessageResult {
  language: MerchantLanguage;
  channel: 'Paytm for Business notification' | 'Paytm Soundbox voice' | 'SMS';
  message: string;
  englishTranslation: string;
  scheduledHour: number;
  complianceCheck: AgentComplianceCheck;
  source: 'live' | 'fallback';
}

export interface DecisionExplanationResult {
  sentences: string[];
  summary: string;
  source: 'live' | 'fallback';
}

export interface MerchantChatReply {
  answer: string;
  groundedFacts: string[];
  /** guarded = blocked by the prompt-injection guard (fixed reply, or Gemini answer failed the check) */
  source: 'live' | 'fallback' | 'guarded';
}

export interface SelfTestCheck {
  id: string;
  name: string;
  target: string;
  actual: string;
  passed: boolean;
  durationMs: number;
}

export type ScreenId =
  | 'portfolio'
  | 'merchant'
  | 'app'
  | 'agent'
  | 'models'
  | 'business'
  | 'selftest'
  | 'paytm';
