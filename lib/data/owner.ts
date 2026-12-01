import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { serviceHistory } from "@/lib/db/schema";

/** A vehicle's workshop history, newest first. */
export async function listServiceHistory(vehicleId: string) {
  const rows = await getDb().select().from(serviceHistory).where(eq(serviceHistory.vehicleId, vehicleId)).orderBy(desc(serviceHistory.date)).limit(30);
  return rows.map((r) => ({ id: r.id, date: r.date, km: r.km, city: r.city, label: r.label }));
}
