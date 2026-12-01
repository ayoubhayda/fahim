import { describe, expect, it } from "vitest";
import { chargingSavings, FINANCE_MONTHS, simulateFinance } from "@/lib/domain/finance";

describe("simulateFinance", () => {
  it("spreads the financed amount evenly at 0 %", () => {
    const r = simulateFinance({ priceMad: 200_000, downPct: 20, months: 60, annualRatePct: 0 });
    expect(r.downMad).toBe(40_000);
    expect(r.financedMad).toBe(160_000);
    expect(r.monthlyMad).toBeCloseTo(160_000 / 60, 6);
    expect(r.totalMad).toBeCloseTo(200_000, 6);
  });

  it("uses the annuity formula when there is a rate", () => {
    // 100,000 over 12 months at 12 %/year (1 %/month) → 8,884.88 per month
    const r = simulateFinance({ priceMad: 100_000, downPct: 0, months: 12, annualRatePct: 12 });
    expect(r.monthlyMad).toBeCloseTo(8884.88, 2);
    expect(r.totalMad).toBeCloseTo(8884.88 * 12, 0);
    expect(r.totalMad).toBeGreaterThan(100_000);
  });

  it("costs more in total over a longer term, less per month", () => {
    const short = simulateFinance({ priceMad: 259_900, downPct: 20, months: 36, annualRatePct: 7 });
    const long = simulateFinance({ priceMad: 259_900, downPct: 20, months: 84, annualRatePct: 7 });
    expect(long.monthlyMad).toBeLessThan(short.monthlyMad);
    expect(long.totalMad).toBeGreaterThan(short.totalMad);
  });

  it("keeps odd input within sane bounds", () => {
    expect(simulateFinance({ priceMad: 100_000, downPct: 150, months: 60, annualRatePct: 5 }).downMad).toBe(90_000);
    expect(simulateFinance({ priceMad: 100_000, downPct: -10, months: 60, annualRatePct: 5 }).downMad).toBe(0);
    expect(simulateFinance({ priceMad: 100_000, downPct: Number.NaN, months: 0, annualRatePct: Number.NaN })).toEqual({ downMad: 0, financedMad: 100_000, monthlyMad: 100_000, totalMad: 100_000 });
    expect(simulateFinance({ priceMad: 100_000, downPct: 0, months: 10, annualRatePct: -3 }).monthlyMad).toBe(10_000);
  });

  it("offers the reference terms", () => {
    expect([...FINANCE_MONTHS]).toEqual([24, 36, 48, 60, 72, 84]);
  });
});

describe("chargingSavings", () => {
  it("compares electricity with petrol for the same distance", () => {
    const r = chargingSavings({ kmPerMonth: 1200, kwhPer100: 15, elecDhPerKwh: 1.4, petrolDhPerL: 14.2, litresPer100: 7 });
    expect(r.evMonthly).toBeCloseTo(252, 6);
    expect(r.iceMonthly).toBeCloseTo(1192.8, 6);
    expect(r.monthly).toBeCloseTo(940.8, 6);
    expect(r.yearly).toBeCloseTo(940.8 * 12, 6);
  });

  it("treats empty or negative fields as zero instead of NaN", () => {
    const r = chargingSavings({ kmPerMonth: Number.NaN, kwhPer100: -4, elecDhPerKwh: 1.4, petrolDhPerL: 14.2, litresPer100: 7 });
    expect(r).toEqual({ evMonthly: 0, iceMonthly: 0, monthly: 0, yearly: 0 });
  });
});
