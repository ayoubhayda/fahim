import net from "node:net";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

/**
 * Any Postgres-flavoured Drizzle database with our schema.
 * Production uses node-postgres against Neon's pooled endpoint; tests use PGlite.
 */
export type Db = NodePgDatabase<typeof schema>;

declare global {
  var __fahimPool: Pool | undefined;
  var __fahimDb: Db | undefined;
  var __fahimTestDb: Db | undefined;
}

// Node tries each address of the host for only 250 ms by default. From a distant or mobile network
// that is shorter than one round trip to the database, and every address "times out". Give it room.
if (net.getDefaultAutoSelectFamilyAttemptTimeout() < 2500) net.setDefaultAutoSelectFamilyAttemptTimeout(2500);

function createPool(): Pool {
  // `channel_binding=require` is a libpq option that node-postgres does not understand; TLS is still enforced by sslmode.
  const url = new URL(env.databaseUrl);
  url.searchParams.delete("channel_binding");
  // Silence the pg deprecation notice: keep today's strict behaviour explicitly.
  if (url.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");
  const pool = new Pool({
    connectionString: url.toString(),
    max: env.isVercel ? 3 : 5,
    idleTimeoutMillis: env.isVercel ? 20_000 : 120_000,
    connectionTimeoutMillis: 15_000,
  });
  pool.on("error", (err) => console.error("[db] idle client error", err.message));
  return pool;
}

/** The database handle. Lazy, and shared across hot reloads and warm serverless invocations. */
export function getDb(): Db {
  if (globalThis.__fahimTestDb) return globalThis.__fahimTestDb;
  if (!globalThis.__fahimDb) {
    globalThis.__fahimPool = createPool();
    globalThis.__fahimDb = drizzle(globalThis.__fahimPool, { schema });
  }
  return globalThis.__fahimDb;
}

/** Tests swap in an in-memory database. */
export function setTestDb(db: Db | undefined) {
  globalThis.__fahimTestDb = db;
}

export async function closeDb() {
  await globalThis.__fahimPool?.end();
  globalThis.__fahimPool = undefined;
  globalThis.__fahimDb = undefined;
}

export { schema };
