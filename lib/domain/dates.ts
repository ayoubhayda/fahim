/** All business dates are Moroccan civil dates (Africa/Casablanca), stored as YYYY-MM-DD. */
export const TZ = "Africa/Casablanca";

const partsFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

export function todayIso(now: Date = new Date()): string {
  return partsFmt.format(now);
}

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

/** Whole years and fraction between two ISO dates. */
export function yearsBetween(fromIso: string, toIso: string): number {
  return daysBetween(fromIso, toIso) / 365.25;
}

export function formatDate(iso: string, intlLocale: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }): string {
  return new Intl.DateTimeFormat(intlLocale, { timeZone: "UTC", ...opts }).format(new Date(`${iso}T12:00:00Z`));
}

export function formatDateTime(d: Date, intlLocale: string): string {
  return new Intl.DateTimeFormat(intlLocale, { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
}

export function formatDay(d: Date, intlLocale: string): string {
  return new Intl.DateTimeFormat(intlLocale, { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(d);
}

export function formatNumber(n: number, intlLocale: string): string {
  return new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 0 }).format(Math.round(n));
}
