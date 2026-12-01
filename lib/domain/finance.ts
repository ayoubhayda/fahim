export type FinanceInput = { priceMad: number; downPct: number; months: number; annualRatePct: number };
export type FinanceResult = { downMad: number; financedMad: number; monthlyMad: number; totalMad: number };

export const FINANCE_MONTHS = [24, 36, 48, 60, 72, 84] as const;

/** Classic annuity. With a 0% rate the financed amount is simply spread over the term. */
export function simulateFinance({ priceMad, downPct, months, annualRatePct }: FinanceInput): FinanceResult {
  const pct = Math.min(90, Math.max(0, Number.isFinite(downPct) ? downPct : 0));
  const n = Math.max(1, Math.round(months));
  const downMad = (priceMad * pct) / 100;
  const financedMad = priceMad - downMad;
  const r = Math.max(0, Number.isFinite(annualRatePct) ? annualRatePct : 0) / 1200;
  const monthlyMad = r > 0 ? (financedMad * r) / (1 - Math.pow(1 + r, -n)) : financedMad / n;
  return { downMad, financedMad, monthlyMad, totalMad: monthlyMad * n + downMad };
}

export type SavingsInput = { kmPerMonth: number; kwhPer100: number; elecDhPerKwh: number; petrolDhPerL: number; litresPer100: number };

export function chargingSavings(i: SavingsInput) {
  const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  const evMonthly = (pos(i.kmPerMonth) / 100) * pos(i.kwhPer100) * pos(i.elecDhPerKwh);
  const iceMonthly = (pos(i.kmPerMonth) / 100) * pos(i.litresPer100) * pos(i.petrolDhPerL);
  const monthly = iceMonthly - evMonthly;
  return { evMonthly, iceMonthly, monthly, yearly: monthly * 12 };
}
