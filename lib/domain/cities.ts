import type { Locale } from "@/lib/i18n/config";

/** Cities offered in the app (same list as the reference). */
export const CITIES = [
  { id: "casa", ar: "الدار البيضاء", fr: "Casablanca", en: "Casablanca", lat: 33.57, lng: -7.59 },
  { id: "rabat", ar: "الرباط", fr: "Rabat", en: "Rabat", lat: 34.02, lng: -6.83 },
  { id: "fes", ar: "فاس", fr: "Fès", en: "Fez", lat: 34.03, lng: -5.0 },
  { id: "oujda", ar: "وجدة", fr: "Oujda", en: "Oujda", lat: 34.68, lng: -1.91 },
  { id: "tanger", ar: "طنجة", fr: "Tanger", en: "Tangier", lat: 35.76, lng: -5.83 },
  { id: "marrakech", ar: "مراكش", fr: "Marrakech", en: "Marrakech", lat: 31.63, lng: -8.0 },
  { id: "agadir", ar: "أكادير", fr: "Agadir", en: "Agadir", lat: 30.42, lng: -9.6 },
  { id: "meknes", ar: "مكناس", fr: "Meknès", en: "Meknes", lat: 33.9, lng: -5.55 },
  { id: "kenitra", ar: "القنيطرة", fr: "Kénitra", en: "Kenitra", lat: 34.26, lng: -6.58 },
] as const;

export type CityId = (typeof CITIES)[number]["id"];
export const CITY_IDS = CITIES.map((c) => c.id) as [CityId, ...CityId[]];
export const DEFAULT_CITY: CityId = "casa";

export function isCityId(v: unknown): v is CityId {
  return typeof v === "string" && (CITY_IDS as readonly string[]).includes(v);
}

export function getCity(id: string | null | undefined) {
  return CITIES.find((c) => c.id === id) ?? CITIES[0];
}

export function cityName(id: string | null | undefined, locale: Locale): string {
  if (!id) return "";
  const c = CITIES.find((x) => x.id === id);
  if (!c) return id;
  return locale === "fr" ? c.fr : locale === "en" ? c.en : c.ar;
}
