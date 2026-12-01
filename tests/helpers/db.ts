import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { setTestDb, type Db } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import type { UserKind, UserRole } from "@/lib/db/schema";
import type { Subject } from "@/lib/services/sales";

/** Showrooms and models every integration test can rely on. */
export const CENTRE = "test-casa";
export const CENTRE_2 = "test-rabat";
export const SALES_ONLY = "test-sales-only";
export const CHARGER = "test-charger";
export const MODEL = "seagull";
export const MODEL_2 = "atto-2-dm-i";

export type TestDb = { db: Db; close: () => Promise<void> };

/**
 * A private in-memory Postgres (PGlite) with the real migrations applied,
 * plugged in where the app normally uses Neon. Nothing leaves the process.
 */
export async function startTestDb(): Promise<TestDb> {
  const client = new PGlite();
  const pg = drizzle(client, { schema });
  await migrate(pg, { migrationsFolder: "drizzle" });
  const db = pg as unknown as Db;
  setTestDb(db);

  const text = (s: string) => ({ ar: s, fr: s, en: s });
  await db.insert(schema.carModels).values([
    { id: MODEL, name: "BYD Seagull", powertrain: "EV", bodyClass: text("Citadine"), shape: "hatch", priceFromMad: 199_900, highlight: text("Citadine électrique"), sort: 1 },
    { id: MODEL_2, name: "BYD Atto 2 DM-i", powertrain: "DM-i", bodyClass: text("SUV compact"), shape: "suv", priceFromMad: 259_900, highlight: text("SUV hybride rechargeable"), sort: 2 },
  ]);
  await db.insert(schema.places).values([
    { id: CENTRE, type: "showroom", name: text("BYD Casablanca"), address: text("Casablanca"), city: "casa", lat: 33.57, lng: -7.59, services: ["service", "visit", "test"] },
    { id: CENTRE_2, type: "showroom", name: text("BYD Rabat"), address: text("Rabat"), city: "rabat", lat: 34.02, lng: -6.83, services: ["service", "visit", "test"] },
    { id: SALES_ONLY, type: "showroom", name: text("BYD Corner"), address: text("Tanger"), city: "tanger", lat: 35.76, lng: -5.83, services: ["visit", "test"] },
    { id: CHARGER, type: "charger", name: text("Borne test"), address: text("Casablanca"), city: "casa", lat: 33.58, lng: -7.6, services: [] },
  ]);
  return {
    db,
    close: async () => {
      setTestDb(undefined);
      await client.close();
    },
  };
}

let seq = 0;

/** A signed-up person, with the consents they gave at sign-up. */
export async function makeUser(db: Db, opts: { kind?: UserKind | null; role?: UserRole; name?: string; marketing?: boolean; isDemo?: boolean } = {}) {
  seq += 1;
  const id = `u_${seq}_${randomUUID().slice(0, 8)}`;
  const kind = opts.kind === undefined ? "guest" : opts.kind;
  const name = opts.name ?? `Test ${seq}`;
  await db.insert(schema.user).values({ id, name, email: `${id}@test.invalid`, phoneNumber: `+2126${String(10_000_000 + seq).padStart(8, "0")}`, phoneNumberVerified: true });
  await db.insert(schema.profiles).values({ userId: id, kind, role: opts.role ?? "customer", name, city: "casa", isDemo: opts.isDemo ?? false });
  const marketing = opts.marketing ?? false;
  const subject: Subject = { userId: id, kind, marketing };
  return { id, subject };
}
