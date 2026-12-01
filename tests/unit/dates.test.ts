import { describe, expect, it } from "vitest";
import { addDays, daysBetween, formatDate, formatNumber, isIsoDate, todayIso, weekday, yearsBetween } from "@/lib/domain/dates";

describe("dates", () => {
  it("reads today in Morocco, not in UTC or the server's zone", () => {
    // July 2024: Morocco is on UTC+1, so 23:30 UTC is already the next day in Casablanca.
    expect(todayIso(new Date("2024-07-01T23:30:00Z"))).toBe("2024-07-02");
    expect(todayIso(new Date("2024-07-01T12:00:00Z"))).toBe("2024-07-01");
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("accepts only real calendar dates", () => {
    expect(isIsoDate("2026-12-01")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("01/12/2026")).toBe(false);
    expect(isIsoDate("2026-12-1")).toBe(false);
    expect(isIsoDate(20261201)).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("knows the weekday (0 = Sunday)", () => {
    expect(weekday("2026-12-06")).toBe(0);
    expect(weekday("2026-12-01")).toBe(2);
  });

  it("measures spans", () => {
    expect(daysBetween("2026-12-01", "2026-12-31")).toBe(30);
    expect(daysBetween("2026-12-31", "2026-12-01")).toBe(-30);
    expect(yearsBetween("2024-12-01", "2026-12-01")).toBeCloseTo(2, 2);
  });

  it("formats dates and numbers for each language with Latin digits", () => {
    expect(formatDate("2026-12-04", "fr-FR")).toBe("vendredi 4 décembre");
    expect(formatDate("2026-12-04", "en-GB")).toBe("Friday 4 December");
    expect(formatDate("2026-12-04", "ar-MA-u-nu-latn")).toMatch(/4/);
    expect(formatDate("2026-12-04", "ar-MA-u-nu-latn")).not.toMatch(/[٠-٩]/);
    expect(formatNumber(199900.4, "en-GB")).toBe("199,900");
    expect(formatNumber(199900, "ar-MA-u-nu-latn")).not.toMatch(/[٠-٩]/);
  });
});
