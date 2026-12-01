import "server-only";
import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { bookings, calendarBlocks, type BookingType, type UserKind } from "@/lib/db/schema";
import { loadSettings } from "@/lib/data/settings";
import { loadModels, loadPlaces, type Place } from "@/lib/data/catalog";
import { bookableDays, firstFreeSlot, freeSlots, type CalendarRules, type Taken } from "@/lib/domain/calendar";
import { todayIso } from "@/lib/domain/dates";
import { recordSalesEvent, type Subject } from "./sales";

export type BookingErrorCode = "slot_taken" | "invalid_place" | "invalid_day" | "invalid_time" | "not_allowed" | "limit" | "model_required" | "not_found";

export class BookingError extends Error {
  constructor(
    public code: BookingErrorCode,
    public detail?: { free?: string[]; days?: string[] },
  ) {
    super(code);
  }
}

export function bookingTypesFor(kind: UserKind | null): BookingType[] {
  return kind === "owner" ? ["service", "visit", "test"] : ["visit", "test"];
}

async function takenFor(placeIds: string[], days: string[]): Promise<Taken[]> {
  if (!placeIds.length || !days.length) return [];
  const db = getDb();
  const [booked, blocked] = await Promise.all([
    db
      .select({ placeId: bookings.placeId, date: bookings.date, time: bookings.time })
      .from(bookings)
      .where(and(inArray(bookings.placeId, placeIds), inArray(bookings.date, days), eq(bookings.status, "confirmed"))),
    db
      .select({ placeId: calendarBlocks.placeId, date: calendarBlocks.date, time: calendarBlocks.time })
      .from(calendarBlocks)
      .where(and(inArray(calendarBlocks.placeId, placeIds), inArray(calendarBlocks.date, days))),
  ]);
  return [...booked, ...blocked];
}

export type Availability = { days: string[]; slots: string[]; free: Record<string, Record<string, string[]>> };

/** Free times per centre and day for the bookable horizon. */
export async function getAvailability(placeIds?: string[]): Promise<Availability> {
  const [settings, places] = await Promise.all([loadSettings(), loadPlaces()]);
  const rules: CalendarRules = settings.calendar;
  const days = bookableDays(todayIso(), rules);
  const ids = (placeIds ?? places.filter((p) => p.type === "showroom").map((p) => p.id)).filter((id) => places.some((p) => p.id === id && p.type === "showroom"));
  const taken = await takenFor(ids, days);
  const free: Availability["free"] = {};
  for (const id of ids) {
    free[id] = {};
    for (const d of days) free[id][d] = freeSlots(id, d, rules, taken);
  }
  return { days, slots: rules.slots, free };
}

export async function findFirstFree(placeId: string): Promise<{ date: string; time: string } | null> {
  const settings = await loadSettings();
  const days = bookableDays(todayIso(), settings.calendar);
  return firstFreeSlot(placeId, days, settings.calendar, await takenFor([placeId], days));
}

export type BookingInput = { type: BookingType; modelId?: string | null; placeId: string; date: string; time: string };

/**
 * Books an appointment. Every rule is enforced here, on the server:
 * who may book what, where, on which day, and that the slot is still free
 * (a unique index makes double-booking impossible even under a race).
 */
export async function createBooking(subject: Subject, input: BookingInput, source: "app" | "fahim"): Promise<{ id: string; place: Place }> {
  const db = getDb();
  const [settings, places, models] = await Promise.all([loadSettings(), loadPlaces(), loadModels()]);
  if (!bookingTypesFor(subject.kind).includes(input.type)) throw new BookingError("not_allowed");
  const place = places.find((p) => p.id === input.placeId && p.type === "showroom");
  if (!place || !place.services.includes(input.type)) throw new BookingError("invalid_place");
  const modelId = input.type === "service" ? null : (input.modelId ?? null);
  if (modelId && !models.some((m) => m.id === modelId)) throw new BookingError("model_required");
  if (input.type === "test" && !modelId) throw new BookingError("model_required");

  const days = bookableDays(todayIso(), settings.calendar);
  if (!days.includes(input.date)) throw new BookingError("invalid_day", { days });
  if (!settings.calendar.slots.includes(input.time)) throw new BookingError("invalid_time", { free: freeSlots(place.id, input.date, settings.calendar, await takenFor([place.id], [input.date])) });
  const free = freeSlots(place.id, input.date, settings.calendar, await takenFor([place.id], [input.date]));
  if (!free.includes(input.time)) throw new BookingError("slot_taken", { free });

  const upcoming = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(bookings)
    .where(and(eq(bookings.userId, subject.userId), eq(bookings.status, "confirmed"), gte(bookings.date, todayIso())));
  if ((upcoming[0]?.n ?? 0) >= settings.calendar.maxUpcomingPerUser) throw new BookingError("limit");

  try {
    const [row] = await db
      .insert(bookings)
      .values({ userId: subject.userId, type: input.type, modelId, placeId: place.id, date: input.date, time: input.time, source })
      .returning({ id: bookings.id });
    if (input.type === "test" || input.type === "visit") await recordSalesEvent(subject, input.type, modelId);
    return { id: row.id, place };
  } catch (err) {
    if (isUniqueViolation(err)) throw new BookingError("slot_taken", { free: free.filter((t) => t !== input.time) });
    throw err;
  }
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string }; message?: string };
  return e?.code === "23505" || e?.cause?.code === "23505" || /bookings_slot_unique|duplicate key/.test(e?.message ?? "");
}

/** Only the owner of a booking can cancel it, and only while it is still ahead. */
export async function cancelBooking(userId: string, bookingId: string): Promise<void> {
  const rows = await getDb()
    .update(bookings)
    .set({ status: "cancelled", cancelledAt: new Date() })
    .where(and(eq(bookings.id, bookingId), eq(bookings.userId, userId), eq(bookings.status, "confirmed"), gte(bookings.date, todayIso())))
    .returning({ id: bookings.id });
  if (!rows.length) throw new BookingError("not_found");
}

export type MyBooking = { id: string; type: BookingType; modelId: string | null; placeId: string; date: string; time: string; status: "confirmed" | "cancelled"; source: "app" | "fahim" | "seed" };

export async function listBookings(userId: string): Promise<MyBooking[]> {
  return getDb()
    .select({ id: bookings.id, type: bookings.type, modelId: bookings.modelId, placeId: bookings.placeId, date: bookings.date, time: bookings.time, status: bookings.status, source: bookings.source })
    .from(bookings)
    .where(and(eq(bookings.userId, userId), eq(bookings.status, "confirmed")))
    .orderBy(asc(bookings.date), asc(bookings.time));
}
