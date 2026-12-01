import { addDays, weekday } from "./dates";

export type CalendarRules = {
  /** Bookable start times, HH:MM. */
  slots: string[];
  /** Days the centres are closed, 0 = Sunday. */
  closedWeekdays: number[];
  /** How many open days ahead can be booked. */
  horizonDays: number;
};

/** The next bookable days, starting tomorrow, skipping closed weekdays. */
export function bookableDays(today: string, rules: CalendarRules): string[] {
  const out: string[] = [];
  for (let i = 1; out.length < rules.horizonDays && i < 60; i++) {
    const d = addDays(today, i);
    if (!rules.closedWeekdays.includes(weekday(d))) out.push(d);
  }
  return out;
}

export type Taken = { placeId: string; date: string; time: string | null };

/** Free times of a centre on a day, given confirmed bookings and workshop blocks. */
export function freeSlots(placeId: string, date: string, rules: CalendarRules, taken: Taken[]): string[] {
  const mine = taken.filter((t) => t.placeId === placeId && t.date === date);
  if (mine.some((t) => t.time === null)) return [];
  const busy = new Set(mine.map((t) => t.time));
  return rules.slots.filter((s) => !busy.has(s));
}

export function firstFreeSlot(placeId: string, days: string[], rules: CalendarRules, taken: Taken[]): { date: string; time: string } | null {
  for (const date of days) {
    const free = freeSlots(placeId, date, rules, taken);
    if (free.length) return { date, time: free[0] };
  }
  return null;
}
