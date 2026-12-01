import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { profiles, user, vehicles, type UserKind } from "@/lib/db/schema";
import type { CarModel } from "@/lib/data/catalog";
import { CITY_IDS } from "@/lib/domain/cities";
import { isIsoDate, todayIso } from "@/lib/domain/dates";
import { isLocale, type Locale } from "@/lib/i18n/config";

const isoDate = z.string().refine(isIsoDate, "date");
const clean = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1).max(max));

/** Everything a person (or Fahim, on their behalf) may change about their own profile. */
export const profilePatchSchema = z
  .object({
    name: clean(60),
    city: z.enum(CITY_IDS),
    /** Catalogue id, or free text for a model that is not in the catalogue. */
    model: clean(60),
    plate: clean(24),
    km: z.coerce.number().int().min(0).max(1_500_000),
    purchaseDate: isoDate,
    lastServiceKm: z.coerce.number().int().min(0).max(1_500_000),
    insuranceEnd: isoDate,
    techInspectionEnd: isoDate,
    vignetteEnd: isoDate,
  })
  .partial();
export type ProfilePatch = z.infer<typeof profilePatchSchema>;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/byd|dm-?i|dm-?p|phev|hybride|hybrid/g, "")
    .replace(/[^a-z0-9]/g, "");

/** "Atto 2", "BYD Seagull", "seal-5-dm-i" → catalogue id; unknown models stay free text. */
export function resolveModelId(input: string, models: Pick<CarModel, "id" | "name">[]): string | null {
  const n = norm(input);
  if (!n) return null;
  return models.find((m) => m.id === input)?.id ?? models.find((m) => norm(m.name) === n || norm(m.id) === n)?.id ?? null;
}

export async function ensureProfile(userId: string, locale: Locale): Promise<void> {
  await getDb().insert(profiles).values({ userId, locale }).onConflictDoNothing();
}

/**
 * Applies a validated patch. Car fields are only kept for owners.
 * Returns the names of the fields that were actually saved.
 */
export async function applyProfilePatch(subject: { userId: string; kind: UserKind | null }, patch: ProfilePatch, models: Pick<CarModel, "id" | "name">[]): Promise<string[]> {
  const db = getDb();
  const saved: string[] = [];
  const p: Partial<typeof profiles.$inferInsert> = {};
  if (patch.name !== undefined) {
      p.name = patch.name;
      saved.push("name");
    }
  if (patch.city !== undefined) {
      p.city = patch.city;
      saved.push("city");
    }
  if (Object.keys(p).length) {
    await db.update(profiles).set({ ...p, updatedAt: new Date() }).where(eq(profiles.userId, subject.userId));
    if (p.name) await db.update(user).set({ name: p.name, updatedAt: new Date() }).where(eq(user.id, subject.userId));
  }

  if (subject.kind === "owner") {
    const v: Partial<typeof vehicles.$inferInsert> = {};
    if (patch.model !== undefined) {
      const id = resolveModelId(patch.model, models);
      v.modelId = id;
      v.modelLabel = id ? null : patch.model;
      saved.push("model");
    }
    if (patch.plate !== undefined) {
      v.plate = patch.plate;
      saved.push("plate");
    }
    if (patch.km !== undefined) {
      v.km = patch.km;
      saved.push("km");
    }
    if (patch.purchaseDate !== undefined && patch.purchaseDate <= todayIso()) {
      v.purchaseDate = patch.purchaseDate;
      saved.push("purchaseDate");
    }
    if (patch.lastServiceKm !== undefined) {
      v.lastServiceKm = patch.lastServiceKm;
      saved.push("lastServiceKm");
    }
    if (patch.insuranceEnd !== undefined) {
      v.insuranceEnd = patch.insuranceEnd;
      saved.push("insuranceEnd");
    }
    if (patch.techInspectionEnd !== undefined) {
      v.techInspectionEnd = patch.techInspectionEnd;
      saved.push("techInspectionEnd");
    }
    if (patch.vignetteEnd !== undefined) {
      v.vignetteEnd = patch.vignetteEnd;
      saved.push("vignetteEnd");
    }
    if (Object.keys(v).length) {
      await db
        .insert(vehicles)
        .values({ userId: subject.userId, ...v })
        .onConflictDoUpdate({ target: vehicles.userId, set: { ...v, updatedAt: new Date() } });
    }
  }
  return saved;
}

export async function setKind(userId: string, kind: UserKind): Promise<void> {
  await getDb().update(profiles).set({ kind, updatedAt: new Date() }).where(eq(profiles.userId, userId));
}

export async function setProfileLocale(userId: string, locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  await getDb().update(profiles).set({ locale, updatedAt: new Date() }).where(eq(profiles.userId, userId));
}

/** Erases the account and, by cascade, everything attached to it (right to deletion, law 09-08). */
export async function deleteAccount(userId: string): Promise<void> {
  await getDb().delete(user).where(eq(user.id, userId));
}
