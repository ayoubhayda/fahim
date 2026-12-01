"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { isIsoDate } from "@/lib/domain/dates";
import { BookingError, cancelBooking, createBooking, getAvailability, listBookings, type Availability, type BookingErrorCode, type MyBooking } from "@/lib/services/bookings";
import { actor, subjectOf, type Fail } from "./shared";

const bookingSchema = z.object({
  type: z.enum(["service", "visit", "test"]),
  modelId: z.string().max(60).nullish(),
  placeId: z.string().min(1).max(80),
  date: z.string().refine(isIsoDate),
  time: z.string().regex(/^\d{2}:\d{2}$/),
});

export async function book(input: unknown): Promise<{ ok: true; id: string } | { ok: false; error: BookingErrorCode; free?: string[] } | Fail> {
  const a = await actor();
  if ("ok" in a) return a;
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  try {
    const { id } = await createBooking(subjectOf(a.viewer), parsed.data, "app");
    refresh();
    return { ok: true, id };
  } catch (err) {
    if (err instanceof BookingError) return { ok: false, error: err.code, free: err.detail?.free };
    console.error("[bookings] create failed:", err);
    return { ok: false, error: "failed" };
  }
}

export async function cancel(bookingId: string): Promise<{ ok: true } | Fail<"not_found">> {
  const a = await actor();
  if ("ok" in a) return a;
  try {
    await cancelBooking(a.viewer.userId, String(bookingId));
    refresh();
    return { ok: true };
  } catch (err) {
    if (err instanceof BookingError) return { ok: false, error: "not_found" };
    return { ok: false, error: "failed" };
  }
}

/** Fresh free times, so the form never offers a slot someone just took. */
export async function availability(): Promise<{ ok: true; data: Availability } | Fail> {
  const a = await actor();
  if ("ok" in a) return a;
  return { ok: true, data: await getAvailability() };
}

/** The person's own confirmed bookings, for the cards Fahim shows after booking. */
export async function myBookings(): Promise<{ ok: true; bookings: MyBooking[] } | Fail> {
  const a = await actor();
  if ("ok" in a) return a;
  return { ok: true, bookings: await listBookings(a.viewer.userId) };
}
