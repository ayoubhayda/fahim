import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bookings, calendarBlocks, salesEvents, settings } from "@/lib/db/schema";
import { bookableDays } from "@/lib/domain/calendar";
import { addDays, todayIso } from "@/lib/domain/dates";
import { BookingError, bookingTypesFor, cancelBooking, createBooking, findFirstFree, getAvailability, listBookings } from "@/lib/services/bookings";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { CENTRE, CENTRE_2, CHARGER, MODEL, SALES_ONLY, makeUser, startTestDb, type TestDb } from "../helpers/db";

let t: TestDb;
const rules = DEFAULT_SETTINGS.calendar.value;
const days = () => bookableDays(todayIso(), rules);
const code = (p: Promise<unknown>) => p.then(() => "ok", (e: unknown) => (e instanceof BookingError ? e.code : `unexpected: ${String(e)}`));

beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => {
  await t.close();
});
beforeEach(async () => {
  await t.db.delete(bookings);
  await t.db.delete(calendarBlocks);
  await t.db.delete(settings);
});

describe("booking an appointment", () => {
  it("saves the booking for the person who made it", async () => {
    const guest = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    const { id, place } = await createBooking(guest.subject, { type: "test", modelId: MODEL, placeId: CENTRE, date: day, time: "10:00" }, "app");
    expect(place.id).toBe(CENTRE);
    expect(await listBookings(guest.id)).toEqual([{ id, type: "test", modelId: MODEL, placeId: CENTRE, date: day, time: "10:00", status: "confirmed", source: "app" }]);
  });

  it("removes a booked time from what others are offered", async () => {
    const a = await makeUser(t.db, { kind: "owner" });
    const [day] = days();
    await createBooking(a.subject, { type: "service", placeId: CENTRE, date: day, time: "09:00" }, "fahim");
    const avail = await getAvailability([CENTRE, CENTRE_2]);
    expect(avail.free[CENTRE][day]).not.toContain("09:00");
    expect(avail.free[CENTRE_2][day]).toContain("09:00");
    expect(await findFirstFree(CENTRE)).toEqual({ date: day, time: "10:00" });
  });

  it("refuses a second booking of the same centre and time", async () => {
    const a = await makeUser(t.db, { kind: "owner" });
    const b = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    await createBooking(a.subject, { type: "service", placeId: CENTRE, date: day, time: "11:00" }, "app");
    const err = await createBooking(b.subject, { type: "visit", placeId: CENTRE, date: day, time: "11:00" }, "app").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BookingError);
    expect((err as BookingError).code).toBe("slot_taken");
    expect((err as BookingError).detail?.free).not.toContain("11:00");
    expect(await listBookings(b.id)).toEqual([]);
  });

  it("lets exactly one of several simultaneous attempts win", async () => {
    const people = await Promise.all(Array.from({ length: 6 }, () => makeUser(t.db, { kind: "guest" })));
    const [day] = days();
    const results = await Promise.all(people.map((p) => code(createBooking(p.subject, { type: "visit", placeId: CENTRE, date: day, time: "15:00" }, "app"))));
    expect(results.filter((r) => r === "ok")).toHaveLength(1);
    expect(results.filter((r) => r === "slot_taken")).toHaveLength(5);
    const rows = await t.db.select().from(bookings).where(eq(bookings.time, "15:00"));
    expect(rows).toHaveLength(1);
  });

  it("is backed by the database itself, not only by the check in code", async () => {
    const a = await makeUser(t.db, { kind: "guest" });
    const b = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    const row = { type: "visit" as const, placeId: CENTRE, date: day, time: "16:00" };
    await t.db.insert(bookings).values({ userId: a.id, ...row });
    await expect(t.db.insert(bookings).values({ userId: b.id, ...row })).rejects.toThrow();
  });

  it("frees the time again once the booking is cancelled", async () => {
    const a = await makeUser(t.db, { kind: "guest" });
    const b = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    const { id } = await createBooking(a.subject, { type: "visit", placeId: CENTRE, date: day, time: "14:00" }, "app");
    await cancelBooking(a.id, id);
    expect(await listBookings(a.id)).toEqual([]);
    expect(await code(createBooking(b.subject, { type: "visit", placeId: CENTRE, date: day, time: "14:00" }, "app"))).toBe("ok");
  });
});

describe("what the server refuses", () => {
  it("days outside the bookable window: today, the past, a closed day, too far ahead, nonsense", async () => {
    const guest = await makeUser(t.db, { kind: "guest" });
    const today = todayIso();
    const book = (date: string) => code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date, time: "10:00" }, "app"));
    expect(await book(today)).toBe("invalid_day");
    expect(await book(addDays(today, -1))).toBe("invalid_day");
    expect(await book(addDays(today, 40))).toBe("invalid_day");
    expect(await book("not-a-date")).toBe("invalid_day");
    const sunday = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1)).find((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 0)!;
    expect(await book(sunday)).toBe("invalid_day");
    expect(await listBookings(guest.id)).toEqual([]);
  });

  it("times that are not on the workshop's grid", async () => {
    const guest = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    for (const time of ["10:30", "03:00", "25:00", "", "10:00; drop table bookings"]) {
      expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: day, time }, "app")), time).toBe("invalid_time");
    }
  });

  it("times and days the workshop has blocked", async () => {
    const guest = await makeUser(t.db, { kind: "guest" });
    const [day, next] = days();
    await t.db.insert(calendarBlocks).values([
      { placeId: CENTRE, date: day, time: "10:00" },
      { placeId: CENTRE, date: next, time: null },
    ]);
    expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: day, time: "10:00" }, "app"))).toBe("slot_taken");
    expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: next, time: "09:00" }, "app"))).toBe("slot_taken");
    expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: day, time: "09:00" }, "app"))).toBe("ok");
  });

  it("places that are not a showroom offering that service", async () => {
    const owner = await makeUser(t.db, { kind: "owner" });
    const [day] = days();
    const book = (placeId: string, type: "service" | "visit") => code(createBooking(owner.subject, { type, placeId, date: day, time: "10:00" }, "app"));
    expect(await book("does-not-exist", "visit")).toBe("invalid_place");
    expect(await book(CHARGER, "visit")).toBe("invalid_place");
    expect(await book(SALES_ONLY, "service")).toBe("invalid_place");
    expect(await book(SALES_ONLY, "visit")).toBe("ok");
  });

  it("a workshop appointment for someone who is not an owner", async () => {
    expect(bookingTypesFor("owner")).toEqual(["service", "visit", "test"]);
    expect(bookingTypesFor("guest")).toEqual(["visit", "test"]);
    expect(bookingTypesFor(null)).toEqual(["visit", "test"]);
    const guest = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    expect(await code(createBooking(guest.subject, { type: "service", placeId: CENTRE, date: day, time: "10:00" }, "app"))).toBe("not_allowed");
  });

  it("a test drive without a model, or with a model that does not exist", async () => {
    const guest = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    expect(await code(createBooking(guest.subject, { type: "test", placeId: CENTRE, date: day, time: "10:00" }, "app"))).toBe("model_required");
    expect(await code(createBooking(guest.subject, { type: "test", modelId: "tesla", placeId: CENTRE, date: day, time: "10:00" }, "app"))).toBe("model_required");
  });

  it("hoarding: more upcoming bookings than one person may hold", async () => {
    const guest = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    const max = rules.maxUpcomingPerUser;
    for (let i = 0; i < max; i++) expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: day, time: rules.slots[i] }, "app"))).toBe("ok");
    expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: day, time: rules.slots[max] }, "app"))).toBe("limit");
    expect(await listBookings(guest.id)).toHaveLength(max);
  });
});

describe("other people's bookings", () => {
  it("cannot be cancelled or read by someone else", async () => {
    const a = await makeUser(t.db, { kind: "guest" });
    const b = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    const { id } = await createBooking(a.subject, { type: "visit", placeId: CENTRE, date: day, time: "10:00" }, "app");
    expect(await code(cancelBooking(b.id, id))).toBe("not_found");
    expect(await listBookings(b.id)).toEqual([]);
    expect((await listBookings(a.id)).map((x) => x.id)).toEqual([id]);
  });

  it("cannot be cancelled twice, nor once they are in the past", async () => {
    const a = await makeUser(t.db, { kind: "guest" });
    const [day] = days();
    const { id } = await createBooking(a.subject, { type: "visit", placeId: CENTRE, date: day, time: "10:00" }, "app");
    await cancelBooking(a.id, id);
    expect(await code(cancelBooking(a.id, id))).toBe("not_found");
    const [past] = await t.db.insert(bookings).values({ userId: a.id, type: "visit", placeId: CENTRE, date: addDays(todayIso(), -3), time: "10:00", source: "seed" }).returning({ id: bookings.id });
    expect(await code(cancelBooking(a.id, past.id))).toBe("not_found");
    expect(await code(cancelBooking(a.id, "00000000-0000-0000-0000-000000000000"))).toBe("not_found");
  });
});

describe("configuration", () => {
  it("follows the calendar stored in settings, without a code change", async () => {
    await t.db.insert(settings).values({ key: "calendar", value: { slots: ["08:30", "13:30"], closedWeekdays: [0, 6], horizonDays: 3, maxUpcomingPerUser: 1 }, isPlaceholder: false });
    const avail = await getAvailability([CENTRE]);
    expect(avail.slots).toEqual(["08:30", "13:30"]);
    expect(avail.days).toHaveLength(3);
    const guest = await makeUser(t.db, { kind: "guest" });
    expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: avail.days[0], time: "10:00" }, "app"))).toBe("invalid_time");
    expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: avail.days[0], time: "08:30" }, "app"))).toBe("ok");
    expect(await code(createBooking(guest.subject, { type: "visit", placeId: CENTRE, date: avail.days[0], time: "13:30" }, "app"))).toBe("limit");
  });

  it("records a test drive as a sales signal only for guests who accepted marketing analysis", async () => {
    const consenting = await makeUser(t.db, { kind: "guest", marketing: true });
    const silent = await makeUser(t.db, { kind: "guest", marketing: false });
    const owner = await makeUser(t.db, { kind: "owner", marketing: true });
    const [day] = days();
    await createBooking(consenting.subject, { type: "test", modelId: MODEL, placeId: CENTRE, date: day, time: "09:00" }, "app");
    await createBooking(silent.subject, { type: "test", modelId: MODEL, placeId: CENTRE, date: day, time: "10:00" }, "app");
    await createBooking(owner.subject, { type: "test", modelId: MODEL, placeId: CENTRE, date: day, time: "11:00" }, "app");
    const events = await t.db.select().from(salesEvents);
    expect(events.map((e) => [e.userId, e.type, e.modelId])).toEqual([[consenting.id, "test", MODEL]]);
  });
});
