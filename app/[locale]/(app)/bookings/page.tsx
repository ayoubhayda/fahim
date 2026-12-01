import type { Metadata } from "next";
import { BookingsView, type Centre } from "@/components/bookings/bookings-view";
import { requireViewer } from "@/lib/auth/session";
import { getModels, getShowrooms } from "@/lib/data/catalog";
import { getSettings } from "@/lib/data/settings";
import type { BookingType } from "@/lib/db/schema";
import { cityName, getCity } from "@/lib/domain/cities";
import { todayIso } from "@/lib/domain/dates";
import { distanceKm } from "@/lib/domain/geo";
import { getMessages } from "@/lib/i18n";
import { isLocale, pick, type Locale } from "@/lib/i18n/config";
import { formatPhone, waDigits } from "@/lib/phone";
import { bookingTypesFor, getAvailability, listBookings } from "@/lib/services/bookings";

export async function generateMetadata({ params }: PageProps<"/[locale]/bookings">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getMessages(isLocale(locale) ? locale : "en").bookT };
}

export default async function BookingsPage({ params, searchParams }: PageProps<"/[locale]/bookings">) {
  const locale = (await params).locale as Locale;
  const viewer = await requireViewer(locale);
  const [query, bookings, showrooms, models, settings, availability] = await Promise.all([searchParams, listBookings(viewer.userId), getShowrooms(), getModels(), getSettings(), getAvailability()]);
  const from = getCity(viewer.city);
  const centres: Centre[] = showrooms
    .map((p) => ({ id: p.id, name: pick(p.name, locale), nameFr: pick(p.name, "fr"), address: pick(p.address, locale), city: cityName(p.city, locale), km: distanceKm(from, p), services: p.services }))
    .sort((a, b) => a.km - b.km);
  const types = bookingTypesFor(viewer.kind);
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  const type = str(query.type);
  return (
    <BookingsView
      bookings={bookings}
      centres={centres}
      models={models.map((m) => ({ id: m.id, name: m.name }))}
      availability={availability}
      types={types}
      today={todayIso()}
      initial={{ type: types.includes(type as BookingType) ? (type as BookingType) : null, modelId: str(query.model), placeId: str(query.place), first: query.first === "1" }}
      whatsapp={{ service: waDigits(settings.contacts.service.whatsapp) || null, sales: waDigits(settings.contacts.sales.whatsapp) || null }}
      me={{ name: viewer.name, phone: formatPhone(viewer.phone) }}
      calendarIsPlaceholder={settings.placeholders.calendar}
    />
  );
}
