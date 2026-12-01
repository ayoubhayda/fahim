import { daysBetween, yearsBetween } from "./dates";

export type WarrantyTerms = { vehicle: { years: number; km: number }; battery: { years: number; km: number } };

export type WarrantyLine = { expired: boolean; yearsLeft: number; kmLeft: number; pctLeft: number };

function line(terms: { years: number; km: number }, purchaseDate: string, km: number, today: string): WarrantyLine {
  const age = Math.max(0, yearsBetween(purchaseDate, today));
  const yearsLeft = Math.max(0, terms.years - age);
  const kmLeft = Math.max(0, terms.km - km);
  const pctLeft = Math.max(0, Math.min(1, Math.min(yearsLeft / terms.years, kmLeft / terms.km)));
  return { expired: yearsLeft <= 0 || kmLeft <= 0, yearsLeft, kmLeft, pctLeft };
}

/** What is left of the vehicle and traction-battery warranties (whichever limit comes first). */
export function warrantyStatus(terms: WarrantyTerms, purchaseDate: string | null, km: number | null, today: string) {
  if (!purchaseDate) return null;
  return { vehicle: line(terms.vehicle, purchaseDate, km ?? 0, today), battery: line(terms.battery, purchaseDate, km ?? 0, today) };
}

export type ServiceStatus = { nextKm: number; kmToGo: number; due: boolean; progress: number };

/** Next service by mileage: every `intervalKm` after the last recorded service. */
export function serviceStatus(km: number | null, lastServiceKm: number | null, intervalKm: number): ServiceStatus | null {
  if (km === null || km === undefined) return null;
  const last = lastServiceKm ?? 0;
  const nextKm = last + intervalKm;
  const kmToGo = nextKm - km;
  return { nextKm, kmToGo, due: kmToGo <= 0, progress: Math.max(0, Math.min(1, (km - last) / intervalKm)) };
}

export type DocState = { state: "none" } | { state: "ok" | "soon" | "expired"; date: string; days: number };

/** Insurance / roadworthiness / vignette: alert from 30 days before the end date. */
export function docState(endDate: string | null, today: string): DocState {
  if (!endDate) return { state: "none" };
  const days = daysBetween(today, endDate);
  if (days < 0) return { state: "expired", date: endDate, days };
  if (days <= 30) return { state: "soon", date: endDate, days };
  return { state: "ok", date: endDate, days };
}
