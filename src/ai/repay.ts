import type {
  FixedEdiDayPoint,
  FixedEdiSimulation,
  ForecastResult,
  Merchant,
  OfferResult,
  RepaymentComparison,
  RepaymentDayPoint,
  RepaymentSimulation,
} from '../types.ts';
import { mulberry32 } from '../data/generate.ts';

const SLOW_WEEK_PAUSE_PCT = 2.0; // Drops to 2% during a slow week
const SLOW_DAY_RATIO = 0.7; // a day counts as slow when sales < 70% of forecast
/** A share of sales above this level on one day is a "squeeze day" for the shop */
export const SQUEEZE_SHARE_PCT = 12;

interface SalesDay {
  day: number;
  expected: number;
  actual: number;
  isFestival: boolean;
  isSlowWeek: boolean;
}

/**
 * One post-disbursal sales path per merchant, shared by both repayment models so the
 * comparison is like for like: same festival, same slow week, same quiet days.
 */
export function simulateSalesPath(merchant: Merchant, forecast: ForecastResult, days: number): SalesDay[] {
  const idNum = parseInt(merchant.id.replace(/\D/g, ''), 10) || 1;
  const rand = mulberry32(9000 + idNum);

  const nonFestDays = forecast.points.filter((p) => !p.isFestival);
  const baselineDaily =
    nonFestDays.length > 0
      ? nonFestDays.reduce((s, p) => s + p.forecast, 0) / nonFestDays.length
      : merchant.dailySettlements.slice(-30).reduce((s, v) => s + v, 0) / 30;

  // Historical share of near-zero days (shop shut, network down, cash-only day)
  const hist = merchant.dailySettlements;
  const histAvg = hist.reduce((a, b) => a + b, 0) / Math.max(1, hist.length);
  const quietRate = hist.filter((v) => v < histAvg * 0.22).length / Math.max(1, hist.length);

  const slowStart = merchant.upcomingSlowWeekOffset ?? merchant.upcomingFestivalDaysAhead + 10;
  const slowEnd = slowStart + 6; // 7-day post-festival slow week

  const path: SalesDay[] = [];
  for (let d = 1; d <= days; d++) {
    const fcPoint = d <= forecast.points.length ? forecast.points[d - 1] : null;
    const isFestival = fcPoint ? fcPoint.isFestival : false;
    const expected = fcPoint
      ? fcPoint.forecast
      : Math.round(baselineDaily * (0.94 + (d % 7 === 5 || d % 7 === 6 ? 0.14 : 0)));

    const isSlowWeek = d >= slowStart && d <= slowEnd;
    const noise = 0.94 + rand() * 0.12;
    const quiet = rand() < quietRate;
    const slowFactor = merchant.isHero ? 0.56 : 0.58 + rand() * 0.08;
    let actual = isSlowWeek ? expected * slowFactor : expected * noise;
    if (quiet) actual = expected * 0.08;
    path.push({ day: d, expected, actual: Math.round(actual), isFestival, isSlowWeek });
  }
  return path;
}

function horizonFor(offer: OfferResult): number {
  return offer.tenureDays + offer.maxExtensionDays + 10;
}

export function simulateFlexibleRepayment(
  merchant: Merchant,
  forecast: ForecastResult,
  offer: OfferResult
): RepaymentSimulation | null {
  if (!offer.eligible || offer.loanAmount <= 0) {
    return null;
  }

  const totalDue = offer.loanAmount + offer.totalCost;
  let balance = totalDue;
  const path = simulateSalesPath(merchant, forecast, horizonFor(offer));

  const schedule: RepaymentDayPoint[] = [];
  const recentSlow: boolean[] = [];

  let daysPaused = 0;
  let totalRepaid = 0;
  let firstPauseDay: number | null = null;
  let dayClosed: number | null = null;

  for (const s of path) {
    // Pause when 2 of the last 3 days ran below 70% of forecast (one quiet day alone does not count)
    recentSlow.push(s.expected > 0 && s.actual < s.expected * SLOW_DAY_RATIO);
    if (recentSlow.length > 3) recentSlow.shift();
    const slowSignal = recentSlow.filter(Boolean).length >= 2;
    // Pause days are capped by the lender's KFS rule
    const paused = balance > 0 && slowSignal && daysPaused < offer.pauseCapDays;

    const repayPct = paused ? SLOW_WEEK_PAUSE_PCT : offer.dailyRepayPct;
    const rawDeduction = Math.round(s.actual * (repayPct / 100));
    const deduction = balance > 0 ? Math.min(balance, rawDeduction) : 0;

    if (balance > 0) {
      if (paused) {
        daysPaused++;
        if (firstPauseDay === null) firstPauseDay = s.day;
      }
      balance = Math.max(0, balance - deduction);
      totalRepaid += deduction;
      if (balance === 0 && dayClosed === null) {
        dayClosed = s.day;
      }
    }

    schedule.push({
      day: s.day,
      label: `Day ${s.day}`,
      sales: s.actual,
      forecast: s.expected,
      repayPct: balance === 0 && deduction === 0 ? 0 : repayPct,
      deduction,
      balance,
      paused,
      isFestival: s.isFestival,
      isSlowWeek: s.isSlowWeek,
    });

    if (balance === 0 && s.day >= (dayClosed ?? s.day) + 2) {
      break;
    }
  }

  const daysToClose = dayClosed ?? path.length;
  const extendedDays = Math.max(0, daysToClose - offer.tenureDays);
  const pctDaysPaused = daysToClose > 0 ? Math.round((daysPaused / daysToClose) * 1000) / 10 : 0;

  return {
    schedule,
    daysToClose,
    baseTenureDays: offer.tenureDays,
    extendedDays,
    daysPaused,
    pctDaysPaused,
    totalRepaid,
    fullyRepaid: balance === 0,
    firstPauseDay,
  };
}

/**
 * Today's journey on Paytm and its peers: the same pre-approved loan, repaid by a fixed
 * equated daily instalment (EDI) swept from settlements. A short day leaves arrears that
 * are added to the next day's sweep.
 */
export function simulateFixedDailyRepayment(
  merchant: Merchant,
  forecast: ForecastResult,
  offer: OfferResult
): FixedEdiSimulation | null {
  if (!offer.eligible || offer.loanAmount <= 0) return null;

  const totalDue = offer.loanAmount + offer.totalCost;
  const edi = Math.ceil(totalDue / offer.tenureDays);
  const path = simulateSalesPath(merchant, forecast, horizonFor(offer));

  let balance = totalDue;
  let arrears = 0;
  let shortDays = 0;
  let maxArrears = 0;
  let dayClosed: number | null = null;
  const schedule: FixedEdiDayPoint[] = [];

  for (const s of path) {
    if (balance <= 0) break;
    const due = Math.min(balance, edi + arrears);
    const deduction = Math.min(due, s.actual); // settlement sweep can take the whole day's sales
    if (deduction < due) shortDays++;
    arrears = due - deduction;
    maxArrears = Math.max(maxArrears, arrears);
    balance -= deduction;
    if (balance <= 0 && dayClosed === null) dayClosed = s.day;
    schedule.push({
      day: s.day,
      sales: s.actual,
      deduction,
      arrears,
      sharePct: s.actual > 0 ? Math.round((deduction / s.actual) * 1000) / 10 : 0,
      isSlowWeek: s.isSlowWeek,
    });
  }

  return {
    edi,
    schedule,
    shortDays,
    maxArrears,
    daysToClose: dayClosed ?? path.length,
    fullyRepaid: balance <= 0,
  };
}

function summarise(days: { sales: number; deduction: number; isSlowWeek: boolean }[]) {
  const active = days.filter((d) => d.deduction > 0 || d.sales > 0);
  const shares = active.map((d) => (d.sales > 0 ? (d.deduction / d.sales) * 100 : 0));
  const slow = active.filter((d) => d.isSlowWeek);
  return {
    peakSharePct: Math.round(Math.max(0, ...shares) * 10) / 10,
    squeezeDays: shares.filter((s) => s > SQUEEZE_SHARE_PCT).length,
    slowWeekCashLeft: Math.round(slow.reduce((sum, d) => sum + (d.sales - d.deduction), 0)),
  };
}

/** Same loan, same sales: today's fixed daily instalment vs RupeeMind's sales-linked repayment */
export function compareRepayment(
  merchant: Merchant,
  forecast: ForecastResult,
  offer: OfferResult
): RepaymentComparison | null {
  const flex = simulateFlexibleRepayment(merchant, forecast, offer);
  const fixed = simulateFixedDailyRepayment(merchant, forecast, offer);
  if (!flex || !fixed) return null;

  const flexDays = flex.schedule.filter((d) => d.day <= flex.daysToClose);
  const fixedDays = fixed.schedule;
  const f = summarise(flexDays);
  const x = summarise(fixedDays);

  const len = Math.max(flexDays.length, fixedDays.length);
  const chart = [];
  for (let i = 0; i < len; i++) {
    const a = fixedDays[i];
    const b = flexDays[i];
    const sales = (a ?? b)?.sales ?? 0;
    chart.push({
      day: i + 1,
      sales,
      fixedCashLeft: a ? a.sales - a.deduction : sales,
      flexCashLeft: b ? b.sales - b.deduction : sales,
      fixedSharePct: a ? a.sharePct : 0,
      flexSharePct: b && b.sales > 0 ? Math.round((b.deduction / b.sales) * 1000) / 10 : 0,
      isSlowWeek: (a ?? b)?.isSlowWeek ?? false,
    });
  }

  return {
    fixed: {
      edi: fixed.edi,
      shortDays: fixed.shortDays,
      maxArrears: fixed.maxArrears,
      daysToClose: fixed.daysToClose,
      peakSharePct: x.peakSharePct,
      squeezeDays: x.squeezeDays,
      slowWeekCashLeft: x.slowWeekCashLeft,
    },
    flex: {
      shortDays: 0,
      maxArrears: 0,
      daysToClose: flex.daysToClose,
      peakSharePct: f.peakSharePct,
      squeezeDays: f.squeezeDays,
      slowWeekCashLeft: f.slowWeekCashLeft,
      daysPaused: flex.daysPaused,
    },
    slowWeekCashGain: f.slowWeekCashLeft - x.slowWeekCashLeft,
    chart,
  };
}
