import type { City, Merchant, MerchantCategory, MerchantLanguage, SlowWeekWindow } from '../types.ts';

export const DEFAULT_SEED = 2026;
export const HISTORY_DAYS = 180;
export const MERCHANT_COUNT = 1000;

/** Deterministic seeded PRNG (mulberry32) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalRandom(rand: () => number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function sigmoid(x: number): number {
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

const CITIES: City[] = ['Madurai', 'Chennai', 'Coimbatore', 'Bengaluru', 'Pune', 'Hyderabad'];

const CITY_LANGUAGES: Record<City, MerchantLanguage[]> = {
  Madurai: ['Tamil', 'Tamil', 'Tamil', 'English'],
  Chennai: ['Tamil', 'Tamil', 'English', 'Hindi'],
  Coimbatore: ['Tamil', 'Tamil', 'English'],
  Bengaluru: ['Kannada', 'Kannada', 'English', 'Hindi'],
  Pune: ['Marathi', 'Marathi', 'Hindi', 'English'],
  Hyderabad: ['Telugu', 'Telugu', 'Hindi', 'English'],
};

/**
 * Regional festival calendar. A festival falls on the same date for every merchant
 * in a region, so the shopping window is shared, not random per merchant.
 * Pongal (Tamil Nadu) and Makar Sankranti (Karnataka, Telangana, Maharashtra) fall
 * on the same mid-January days.
 */
export const FESTIVAL_DAYS_AHEAD = 18;
const CITY_FESTIVAL: Record<City, string> = {
  Madurai: 'Pongal',
  Chennai: 'Pongal',
  Coimbatore: 'Pongal',
  Bengaluru: 'Makar Sankranti',
  Pune: 'Makar Sankranti',
  Hyderabad: 'Makar Sankranti',
};

/** Separate seeded stream for payer-pattern signals, so the main data stream is unchanged */
function payerPattern(seed: number, index: number, isHero: boolean) {
  const r = mulberry32(seed * 7919 + index * 104729 + 17);
  // ~2.5% of merchants show signs of pumped or circular QR volume
  const pumped = !isHero && r() < 0.025;
  const topPayerSharePct = pumped ? 38 + Math.round(r() * 30) : 4 + Math.round(r() * 14);
  const roundAmountSharePct = pumped ? 52 + Math.round(r() * 30) : 6 + Math.round(r() * 22);
  return { topPayerSharePct, roundAmountSharePct };
}

const CATEGORIES: MerchantCategory[] = [
  'kirana',
  'food stall',
  'pharmacy',
  'mobile & recharge shop',
  'tailor',
  'fruit & vegetable',
];

const CATEGORY_BASE_SALES: Record<MerchantCategory, [number, number]> = {
  kirana: [6800, 14500],
  'food stall': [3800, 8800],
  pharmacy: [7500, 16200],
  'mobile & recharge shop': [5800, 13200],
  tailor: [2600, 6200],
  'fruit & vegetable': [3200, 7600],
};

const CATEGORY_WEEKLY_PATTERN: Record<MerchantCategory, number[]> = {
  kirana: [0.93, 0.90, 0.94, 0.97, 1.02, 1.14, 1.10],
  'food stall': [0.90, 0.88, 0.92, 0.98, 1.06, 1.16, 1.10],
  pharmacy: [0.98, 0.97, 0.98, 1.00, 1.01, 1.04, 1.02],
  'mobile & recharge shop': [0.94, 0.92, 0.95, 0.99, 1.04, 1.10, 1.06],
  tailor: [0.89, 0.91, 0.95, 0.99, 1.05, 1.13, 1.08],
  'fruit & vegetable': [0.93, 0.91, 0.94, 0.97, 1.01, 1.14, 1.10],
};

const OWNERS_BY_CITY: Record<City, string[]> = {
  Madurai: ['Karthik', 'Senthil', 'Selvi', 'Arjun', 'Lakshmi', 'Balaji', 'Meena', 'Saravanan', 'Kavitha', 'Ramesh', 'Priya', 'Vijay'],
  Chennai: ['Suresh', 'Anitha', 'Prakash', 'Divya', 'Vignesh', 'Deepa', 'Ganesh', 'Revathi', 'Manoj', 'Shanthi', 'Harish', 'Nithya'],
  Coimbatore: ['Siva', 'Nandhini', 'Rajesh', 'Gayathri', 'Ashok', 'Banu', 'Dinesh', 'Keerthi', 'Mohan', 'Sudha', 'Kavin', 'Padma'],
  Bengaluru: ['Raghav', 'Kavya', 'Mahesh', 'Shweta', 'Santosh', 'Pooja', 'Girish', 'Rashmi', 'Harsha', 'Neha', 'Naveen', 'Smitha'],
  Pune: ['Sachin', 'Sneha', 'Amit', 'Prachi', 'Rohit', 'Vaishali', 'Nitin', 'Sonal', 'Vikram', 'Aarti', 'Omkar', 'Manisha'],
  Hyderabad: ['Venkat', 'Padmaja', 'Srinivas', 'Swathi', 'Kiran', 'Bhavani', 'Raju', 'Latha', 'Prasad', 'Shruti', 'Ajay', 'Sujatha'],
};

const SHOP_SUFFIXES: Record<MerchantCategory, string[]> = {
  kirana: ['General Stores', 'Provision Mart', 'Super Store', 'Grocers', 'Department Store', 'Kirana Centre'],
  'food stall': ['Tiffin Centre', 'Snacks Corner', 'Fast Food', 'Chai & Bites', 'Kitchen', 'Food Point'],
  pharmacy: ['Medicals', 'Pharmacy', 'Health Care', 'Chemists', 'Wellness Store', 'MedPlus Mart'],
  'mobile & recharge shop': ['Mobiles', 'Telecom', 'Communications', 'Mobile Care', 'Recharge Point', 'Digital Hub'],
  tailor: ['Tailors', 'Stitching Studio', 'Fashion Tailors', 'Mens & Ladies Tailors', 'Boutique', 'Alterations'],
  'fruit & vegetable': ['Fresh Fruits', 'Veg & Greens', 'Farm Fresh', 'Sabzi Mandi', 'Produce Mart', 'Fresh Basket'],
};

function generateDailySeries(
  rand: () => number,
  baseSales: number,
  weeklyPattern: number[],
  noiseStd: number,
  trendPerDay: number,
  festivalHistoryStart: number,
  festivalHistoryLength: number,
  festivalUplift: number,
  slowWeeks: SlowWeekWindow[],
  regularityProb: number
): number[] {
  const series: number[] = new Array(HISTORY_DAYS);
  for (let d = 0; d < HISTORY_DAYS; d++) {
    const seasonal = weeklyPattern[d % 7];
    const trend = 1 + trendPerDay * (d - HISTORY_DAYS / 2);
    let multiplier = seasonal * trend;

    // Historical festival uplift window
    if (d >= festivalHistoryStart && d < festivalHistoryStart + festivalHistoryLength) {
      const progress = (d - festivalHistoryStart) / Math.max(1, festivalHistoryLength - 1);
      const bell = Math.sin(progress * Math.PI) * 0.45 + 0.55;
      multiplier *= 1 + festivalUplift * 0.72 * bell;
    }

    // Slow week dips (-30% to -50%)
    for (let s = 0; s < slowWeeks.length; s++) {
      const sw = slowWeeks[s];
      if (d >= sw.startDay && d <= sw.endDay) {
        multiplier *= sw.dropFactor;
      }
    }

    // Occasional missed settlement day for lower-regularity merchants
    const isActiveDay = rand() <= regularityProb;
    if (!isActiveDay) {
      series[d] = Math.round(baseSales * (0.04 + rand() * 0.08));
      continue;
    }

    const noise = 1 + normalRandom(rand) * noiseStd;
    const value = Math.max(250, baseSales * multiplier * Math.max(0.65, Math.min(1.4, noise)));
    series[d] = Math.round(value);
  }
  return series;
}

export function generateMerchants(seed: number = DEFAULT_SEED, count: number = MERCHANT_COUNT): Merchant[] {
  const rand = mulberry32(seed);
  const merchants: Merchant[] = [];

  for (let i = 0; i < count; i++) {
    const isHero = i === 0;
    const id = `M-${String(i + 1).padStart(4, '0')}`;

    const city: City = isHero ? 'Madurai' : CITIES[Math.floor(rand() * CITIES.length)];
    const category: MerchantCategory = isHero ? 'kirana' : CATEGORIES[Math.floor(rand() * CATEGORIES.length)];
    const langPool = CITY_LANGUAGES[city];
    const language: MerchantLanguage = isHero ? 'Tamil' : langPool[Math.floor(rand() * langPool.length)];
    const ownerPool = OWNERS_BY_CITY[city];
    const ownerName = isHero ? 'Murugan' : ownerPool[Math.floor(rand() * ownerPool.length)];
    const suffixPool = SHOP_SUFFIXES[category];
    const shopName = isHero
      ? 'Murugan Stores'
      : `${ownerName} ${suffixPool[Math.floor(rand() * suffixPool.length)]}${i >= 180 ? ` #${Math.floor(i / 6)}` : ''}`;

    const monthsOnPaytm = isHero ? 26 : 3 + Math.floor(rand() * 70); // 3..72
    const hasSoundbox = isHero ? true : rand() < 0.8;
    const subscriptionPlan = isHero ? true : rand() < 0.9;

    let pastLoans = isHero ? 0 : Math.floor(rand() * 5); // 0..4
    // On-time payment record: loan instalments for borrowers, bill and recharge
    // payments made through Paytm for new-to-credit merchants
    const onTimeRepaymentRate = isHero
      ? 0.96
      : Math.round((0.55 + rand() * 0.45) * 100) / 100; // 0.55..1.0

    // 35% new-to-credit (null bureauScore)
    const isNewToCredit = isHero ? true : rand() < 0.35;
    // A merchant with no bureau file cannot have completed formal loans
    if (isNewToCredit) pastLoans = 0;
    const bureauScore: number | null = isNewToCredit
      ? null
      : Math.round(600 + rand() * 250);

    const [minSales, maxSales] = CATEGORY_BASE_SALES[category];
    const baseSales = isHero ? 9200 : minSales + rand() * (maxSales - minSales);
    const weeklyPattern = CATEGORY_WEEKLY_PATTERN[category];

    // Noise (tighter for reliable merchants so forecast & volatility are meaningful)
    const reliabilityFactor = (onTimeRepaymentRate - 0.55) / 0.45;
    const noiseStd = isHero ? 0.065 : 0.055 + (1 - reliabilityFactor) * 0.08 + rand() * 0.04;
    const trendPerDay = isHero ? 0.0005 : (rand() - 0.32) * 0.0012;

    const festivalHistoryStart = isHero ? 105 : 88 + Math.floor(rand() * 32); // inside 0..149
    const festivalHistoryLength = 10;

    // Distinct festival intensity per merchant (0 = minimal seasonal surge, 1.2 = strong festive surge)
    const isFestivalStockCategory =
      category === 'kirana' ||
      category === 'mobile & recharge shop' ||
      category === 'fruit & vegetable' ||
      category === 'food stall';

    const festivalIntensity = isHero
      ? 1.0
      : isFestivalStockCategory
        ? Math.round((0.10 + rand() * 0.88) * 100) / 100 // varied 0.10..0.98
        : Math.round((0.05 + rand() * 0.22) * 100) / 100; // modest for pharmacy & tailor

    // Effective historical & upcoming uplift scaled by merchant festival intensity
    const festivalUplift = isHero
      ? 0.95
      : Math.round(((0.50 + rand() * 0.55) * festivalIntensity) * 100) / 100;

    // Per-merchant operating cost ratio by category + individual variance
    const baseCostByCategory: Record<MerchantCategory, [number, number]> = {
      kirana: [0.44, 0.60],
      'food stall': [0.45, 0.62],
      pharmacy: [0.44, 0.58],
      'mobile & recharge shop': [0.46, 0.64],
      tailor: [0.36, 0.52],
      'fruit & vegetable': [0.45, 0.62],
    };
    const [costMin, costMax] = baseCostByCategory[category];
    const runningCostRatio = isHero
      ? 0.50
      : Math.round((costMin + rand() * (costMax - costMin)) * 100) / 100;

    // Retained cash buffer share of trailing 30d net surplus (longer tenure & steady shops keep more)
    const tenureBonus = Math.min(0.20, (monthsOnPaytm / 72) * 0.20);
    const cashBufferFactor = isHero
      ? 0.80
      : Math.round((0.78 + tenureBonus + (rand() - 0.30) * 0.42) * 100) / 100;

    // Draw kept so the seeded stream stays identical; the date now comes from the regional calendar
    void rand();
    const upcomingFestivalDaysAhead = FESTIVAL_DAYS_AHEAD;
    const upcomingFestivalLength = 10; // festival shopping window
    const upcomingFestivalName = CITY_FESTIVAL[city];

    const slowWeeks: SlowWeekWindow[] = [];
    if (isHero) {
      slowWeeks.push({ startDay: 52, endDay: 58, dropFactor: 0.62 });
      slowWeeks.push({ startDay: 132, endDay: 138, dropFactor: 0.64 });
    } else {
      const slowCount = rand() < 0.55 ? 2 : 1;
      slowWeeks.push({
        startDay: 24 + Math.floor(rand() * 46),
        endDay: 0,
        dropFactor: 0.5 + rand() * 0.2,
      });
      slowWeeks[0].endDay = slowWeeks[0].startDay + 6;
      if (slowCount === 2) {
        const s2 = 115 + Math.floor(rand() * 22);
        slowWeeks.push({
          startDay: s2,
          endDay: s2 + 6,
          dropFactor: 0.5 + rand() * 0.2,
        });
      }
    }

    // ~11% of non-hero merchants currently experiencing a slow week in the last 7 days
    const isInSlowWeek = isHero ? false : rand() < 0.11;
    if (isInSlowWeek) {
      slowWeeks.push({
        startDay: 173,
        endDay: 179,
        dropFactor: 0.54 + rand() * 0.12,
      });
    }

    const regularityProb = isHero
      ? 0.99
      : Math.min(0.995, Math.max(0.76, 0.84 + reliabilityFactor * 0.13 + (hasSoundbox ? 0.02 : -0.02) + (rand() - 0.5) * 0.06));

    const dailyCollections = generateDailySeries(
      rand,
      baseSales,
      weeklyPattern,
      noiseStd,
      trendPerDay,
      festivalHistoryStart,
      festivalHistoryLength,
      festivalUplift,
      slowWeeks,
      regularityProb
    );

    // 0% MDR on UPI settlements
    const dailySettlements = dailyCollections.slice();

    // Compute quick stats for hidden default probability generation
    let sum = 0;
    let activeDays = 0;
    for (let d = 0; d < HISTORY_DAYS; d++) {
      sum += dailySettlements[d];
      if (dailySettlements[d] > baseSales * 0.2) activeDays++;
    }
    const meanSales = sum / HISTORY_DAYS;
    let sqDiff = 0;
    for (let d = 0; d < HISTORY_DAYS; d++) {
      const diff = dailySettlements[d] - meanSales;
      sqDiff += diff * diff;
    }
    const salesCV = Math.sqrt(sqDiff / HISTORY_DAYS) / Math.max(1, meanSales);
    const settlementRegularity = activeDays / HISTORY_DAYS;

    // Hidden true default logit (used ONLY to create synthetic training labels)
    const bureauTerm = bureauScore === null ? 0.28 : -((bureauScore - 710) / 85) * 0.85;
    const logit =
      -1.25
      - (onTimeRepaymentRate - 0.78) * 8.5
      - (monthsOnPaytm - 28) * 0.035
      - (settlementRegularity - 0.9) * 6.5
      - (hasSoundbox ? 0.42 : -0.25)
      + (salesCV - 0.22) * 3.8
      + bureauTerm
      - (meanSales - 8000) / 22000
      + (pastLoans - 1.5) * 0.08
      + normalRandom(rand) * 0.45;

    const hiddenTrueDefaultProb = Math.min(0.96, Math.max(0.02, sigmoid(logit)));
    const defaulted = isHero ? 0 : rand() < hiddenTrueDefaultProb ? 1 : 0;
    const { topPayerSharePct, roundAmountSharePct } = payerPattern(seed, i, isHero);

    merchants.push({
      id,
      shopName,
      ownerName,
      city,
      category,
      language,
      monthsOnPaytm,
      hasSoundbox,
      subscriptionPlan,
      pastLoans,
      onTimeRepaymentRate,
      bureauScore,
      dailyCollections,
      dailySettlements,
      festivalHistoryStart,
      festivalHistoryLength,
      festivalUplift,
      festivalIntensity,
      runningCostRatio,
      cashBufferFactor,
      upcomingFestivalName,
      upcomingFestivalDaysAhead,
      upcomingFestivalLength,
      upcomingSlowWeekOffset: isHero ? upcomingFestivalDaysAhead + 10 : upcomingFestivalDaysAhead + 10,
      historicalSlowWeeks: slowWeeks,
      isInSlowWeek,
      isHero,
      hiddenTrueDefaultProb,
      defaulted,
      topPayerSharePct,
      roundAmountSharePct,
    });
  }

  return merchants;
}
