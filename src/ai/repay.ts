import type { ForecastResult, Merchant, OfferResult, RepaymentDayPoint, RepaymentSimulation } from '../types.ts';
import { mulberry32 } from '../data/generate.ts';

const SLOW_WEEK_PAUSE_PCT = 2.0; // Drops to 2% during slow week
const SLOW_WEEK_TRIGGER_DROP = 0.7; // 3-day sales < 70% of forecast (>30% fall)
const PARTNER_MAX_EXTENSION_DAYS = 90;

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
  const maxDays = offer.tenureDays + PARTNER_MAX_EXTENSION_DAYS;

  // Seeded realistic noise per merchant for post-disbursal sales simulation
  const idNum = parseInt(merchant.id.replace(/\D/g, ''), 10) || 1;
  const rand = mulberry32(9000 + idNum);

  const nonFestDays = forecast.points.filter((p) => !p.isFestival);
  const baselineDaily =
    nonFestDays.length > 0
      ? nonFestDays.reduce((s, p) => s + p.forecast, 0) / nonFestDays.length
      : merchant.dailySettlements.slice(-30).reduce((s, v) => s + v, 0) / 30;

  const schedule: RepaymentDayPoint[] = [];
  const salesHistory: number[] = [];
  const forecastHistory: number[] = [];

  const slowStart = merchant.upcomingSlowWeekOffset ?? merchant.upcomingFestivalDaysAhead + 10;
  const slowEnd = slowStart + 6; // 7-day post-Diwali slow week

  let daysPaused = 0;
  let totalRepaid = 0;
  let firstPauseDay: number | null = null;
  let dayClosed: number | null = null;

  for (let d = 1; d <= maxDays; d++) {
    const fcPoint = d <= forecast.points.length ? forecast.points[d - 1] : null;
    const isFestival = fcPoint ? fcPoint.isFestival : false;
    const expectedSales = fcPoint
      ? fcPoint.forecast
      : Math.round(baselineDaily * (0.94 + ((d % 7 === 5 || d % 7 === 6) ? 0.14 : 0)));

    // Inject realistic post-Diwali slow week (-42% vs forecast) so pause triggers visibly
    const isSlowWeek = d >= slowStart && d <= slowEnd;
    const noise = 0.94 + rand() * 0.12;
    const actualSales = Math.round(
      isSlowWeek
        ? expectedSales * (merchant.isHero ? 0.56 : 0.58 + rand() * 0.08)
        : expectedSales * noise
    );

    salesHistory.push(actualSales);
    forecastHistory.push(expectedSales);

    // Check trailing 3-day sales vs forecast
    let paused = false;
    if (salesHistory.length >= 3) {
      const s3 = salesHistory.slice(-3).reduce((a, b) => a + b, 0);
      const f3 = forecastHistory.slice(-3).reduce((a, b) => a + b, 0);
      if (f3 > 0 && s3 < f3 * SLOW_WEEK_TRIGGER_DROP) {
        paused = true;
      }
    }

    const repayPct = paused ? SLOW_WEEK_PAUSE_PCT : offer.dailyRepayPct;
    const rawDeduction = Math.round(actualSales * (repayPct / 100));
    const deduction = balance > 0 ? Math.min(balance, rawDeduction) : 0;

    if (balance > 0) {
      if (paused) {
        daysPaused++;
        if (firstPauseDay === null) firstPauseDay = d;
      }
      balance = Math.max(0, balance - deduction);
      totalRepaid += deduction;
      if (balance === 0 && dayClosed === null) {
        dayClosed = d;
      }
    }

    schedule.push({
      day: d,
      label: `Day ${d}`,
      sales: actualSales,
      forecast: expectedSales,
      repayPct: balance === 0 && deduction === 0 ? 0 : repayPct,
      deduction,
      balance,
      paused,
      isFestival,
      isSlowWeek,
    });

    if (balance === 0 && d >= Math.min(maxDays, (dayClosed ?? d) + 2)) {
      break;
    }
  }

  const daysToClose = dayClosed ?? maxDays;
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
