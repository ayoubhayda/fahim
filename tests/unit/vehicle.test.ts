import { describe, expect, it } from "vitest";
import { docState, serviceStatus, warrantyStatus, type WarrantyTerms } from "@/lib/domain/vehicle";

const terms: WarrantyTerms = { vehicle: { years: 6, km: 150_000 }, battery: { years: 8, km: 200_000 } };

describe("warrantyStatus", () => {
  it("is unknown without a purchase date", () => {
    expect(warrantyStatus(terms, null, 10_000, "2026-12-01")).toBeNull();
  });
  it("counts down years and kilometres separately for vehicle and battery", () => {
    const w = warrantyStatus(terms, "2025-12-01", 30_000, "2026-12-01")!;
    expect(w.vehicle.expired).toBe(false);
    expect(w.vehicle.yearsLeft).toBeCloseTo(5, 1);
    expect(w.vehicle.kmLeft).toBe(120_000);
    expect(w.battery.yearsLeft).toBeCloseTo(7, 1);
    expect(w.battery.kmLeft).toBe(170_000);
    // the tighter of the two limits drives the gauge: 120,000 / 150,000
    expect(w.vehicle.pctLeft).toBeCloseTo(0.8, 2);
  });
  it("expires on whichever limit comes first", () => {
    const byKm = warrantyStatus(terms, "2025-12-01", 160_000, "2026-12-01")!;
    expect(byKm.vehicle).toMatchObject({ expired: true, kmLeft: 0, pctLeft: 0 });
    expect(byKm.battery.expired).toBe(false);
    const byAge = warrantyStatus(terms, "2019-01-01", 20_000, "2026-12-01")!;
    expect(byAge.vehicle).toMatchObject({ expired: true, yearsLeft: 0 });
    expect(byAge.battery.expired).toBe(false);
  });
  it("treats an unknown mileage as zero", () => {
    expect(warrantyStatus(terms, "2026-06-01", null, "2026-12-01")!.vehicle.kmLeft).toBe(150_000);
  });
});

describe("serviceStatus", () => {
  it("is unknown without a mileage", () => {
    expect(serviceStatus(null, 5000, 15_000)).toBeNull();
  });
  it("plans the next service one interval after the last one", () => {
    expect(serviceStatus(18_600, 5000, 15_000)).toEqual({ nextKm: 20_000, kmToGo: 1400, due: false, progress: (18_600 - 5000) / 15_000 });
  });
  it("starts from zero when no service was recorded", () => {
    expect(serviceStatus(3000, null, 15_000)).toMatchObject({ nextKm: 15_000, kmToGo: 12_000, due: false });
  });
  it("is due once the mileage is reached or passed", () => {
    expect(serviceStatus(15_000, 0, 15_000)).toMatchObject({ kmToGo: 0, due: true, progress: 1 });
    expect(serviceStatus(21_000, 0, 15_000)).toMatchObject({ kmToGo: -6000, due: true, progress: 1 });
  });
});

describe("docState", () => {
  const today = "2026-12-01";
  it("has nothing to say without a date", () => {
    expect(docState(null, today)).toEqual({ state: "none" });
  });
  it("is fine more than 30 days ahead", () => {
    expect(docState("2027-01-01", today)).toEqual({ state: "ok", date: "2027-01-01", days: 31 });
  });
  it("warns from 30 days before, including the last day", () => {
    expect(docState("2026-12-31", today)).toEqual({ state: "soon", date: "2026-12-31", days: 30 });
    expect(docState(today, today)).toMatchObject({ state: "soon", days: 0 });
  });
  it("is expired the day after", () => {
    expect(docState("2026-11-30", today)).toEqual({ state: "expired", date: "2026-11-30", days: -1 });
  });
});
