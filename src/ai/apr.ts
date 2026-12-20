/**
 * All-inclusive APR on the actual cash flows, as the RBI Key Fact Statement requires.
 *
 * The merchant receives the loan minus the processing fee on day 0, then repays the
 * total due in equal daily instalments over the tenure (the KFS reference schedule;
 * sales-linked repayment varies around it). APR is the internal rate of return of
 * those cash flows, annualised (daily rate × 365).
 *
 * A flat "cost ÷ loan × 365 ÷ tenure" figure understates the true rate on a daily
 * amortising loan by roughly half, because the merchant holds the full amount only
 * on day 1.
 */
export function computeApr(loanAmount: number, processingFee: number, totalRepayable: number, tenureDays: number): number {
  const netDisbursed = loanAmount - processingFee;
  if (netDisbursed <= 0 || tenureDays <= 0 || totalRepayable <= netDisbursed) return 0;
  const instalment = totalRepayable / tenureDays;

  const pv = (r: number) => {
    // Present value of an annuity of `instalment` for `tenureDays` days at daily rate r
    if (r === 0) return instalment * tenureDays;
    return (instalment * (1 - Math.pow(1 + r, -tenureDays))) / r;
  };

  let lo = 0;
  let hi = 0.02; // 2% a day is far above any realistic price
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > netDisbursed) lo = mid;
    else hi = mid;
  }
  const daily = (lo + hi) / 2;
  return Math.round(daily * 365 * 1000) / 10; // % with one decimal
}

/**
 * Interest needed so the all-inclusive APR equals a target, given the fee.
 * Solved numerically on the same cash flows as computeApr.
 */
export function interestForTargetApr(
  loanAmount: number,
  processingFee: number,
  tenureDays: number,
  targetAprPct: number
): number {
  let lo = 0;
  let hi = loanAmount; // interest can never reach the principal at these prices
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const apr = computeApr(loanAmount, processingFee, loanAmount + mid, tenureDays);
    if (apr < targetAprPct) lo = mid;
    else hi = mid;
  }
  return Math.round(hi);
}
