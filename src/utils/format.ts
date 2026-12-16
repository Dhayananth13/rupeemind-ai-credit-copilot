const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Format rupees in Indian grouping: ₹1,25,000 */
export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}₹${inrFormatter.format(Math.abs(safe))}`;
}

/** Format rupees in lakhs: ₹12.4 L */
export function formatLakhs(amount: number): string {
  const lakhs = amount / 100000;
  return `₹${inrDecimalFormatter.format(lakhs)} L`;
}

/** Format rupees in crores: ₹9,800 Cr */
export function formatCrores(amount: number): string {
  const crores = amount / 10000000;
  if (crores >= 100) {
    return `₹${inrFormatter.format(Math.round(crores))} Cr`;
  }
  return `₹${inrDecimalFormatter.format(crores)} Cr`;
}

/** Format integer in Indian grouping: 1,64,00,000 */
export function formatIndianNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return inrFormatter.format(Math.round(n));
}

export function formatPct(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '0%';
  return `${val.toFixed(decimals)}%`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const LANGUAGE_BCP47: Record<string, string> = {
  Tamil: 'ta-IN',
  Hindi: 'hi-IN',
  Telugu: 'te-IN',
  Kannada: 'kn-IN',
  Marathi: 'mr-IN',
  English: 'en-IN',
};
