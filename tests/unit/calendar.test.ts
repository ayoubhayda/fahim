import { describe, expect, it } from "vitest";
import { bookableDays, firstFreeSlot, freeSlots, type CalendarRules } from "@/lib/domain/calendar";
import { weekday } from "@/lib/domain/dates";

const rules: CalendarRules = { slots: ["09:00", "10:00", "11:00"], closedWeekdays: [0], horizonDays: 6 };

describe("bookableDays", () => {
  it("starts tomorrow and skips closed days", () => {
    // 2026-12-04 is a Friday: Sat 5, (Sun 6 closed), Mon 7 … Fri 11
    expect(bookableDays("2026-12-04", rules)).toEqual(["2026-12-05", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
  });
  it("never offers today or a closed weekday", () => {
    const days = bookableDays("2026-12-01", { ...rules, closedWeekdays: [0, 6] });
    expect(days).toHaveLength(6);
    expect(days).not.toContain("2026-12-01");
    for (const d of days) expect([0, 6]).not.toContain(weekday(d));
  });
  it("stops instead of looping when every day is closed", () => {
    expect(bookableDays("2026-12-01", { ...rules, closedWeekdays: [0, 1, 2, 3, 4, 5, 6] })).toEqual([]);
  });
});

describe("freeSlots", () => {
  const taken = [
    { placeId: "a", date: "2026-12-05", time: "10:00" },
    { placeId: "b", date: "2026-12-05", time: "09:00" },
    { placeId: "a", date: "2026-12-07", time: null },
  ];
  it("removes only this centre's taken times on that day", () => {
    expect(freeSlots("a", "2026-12-05", rules, taken)).toEqual(["09:00", "11:00"]);
    expect(freeSlots("b", "2026-12-05", rules, taken)).toEqual(["10:00", "11:00"]);
    expect(freeSlots("a", "2026-12-08", rules, taken)).toEqual(rules.slots);
  });
  it("closes the whole day when the workshop blocks it", () => {
    expect(freeSlots("a", "2026-12-07", rules, taken)).toEqual([]);
  });
});

describe("firstFreeSlot", () => {
  it("returns the earliest free time, skipping full and blocked days", () => {
    const days = ["2026-12-05", "2026-12-07", "2026-12-08"];
    const taken = [...rules.slots.map((time) => ({ placeId: "a", date: "2026-12-05", time })), { placeId: "a", date: "2026-12-07", time: null }, { placeId: "a", date: "2026-12-08", time: "09:00" }];
    expect(firstFreeSlot("a", days, rules, taken)).toEqual({ date: "2026-12-08", time: "10:00" });
    expect(firstFreeSlot("b", days, rules, taken)).toEqual({ date: "2026-12-05", time: "09:00" });
  });
  it("is null when nothing is left", () => {
    expect(firstFreeSlot("a", ["2026-12-07"], rules, [{ placeId: "a", date: "2026-12-07", time: null }])).toBeNull();
    expect(firstFreeSlot("a", [], rules, [])).toBeNull();
  });
});
