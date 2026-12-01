import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { todayIso } from "@/lib/domain/dates";

type Counter = "chat_messages" | "images" | "tts_chars" | "stt_requests" | "uploads";

/**
 * Adds to one of the person's daily counters and says whether they are still within the cap.
 * Atomic in the database, so parallel requests cannot slip past the limit.
 */
export async function consume(userId: string, counter: Counter, amount: number, limit: number): Promise<boolean> {
  const col = sql.raw(counter);
  const res = await getDb().execute(sql`
    insert into usage_daily (user_id, day, ${col}) values (${userId}, ${todayIso()}, ${amount})
    on conflict (user_id, day) do update set ${col} = usage_daily.${col} + ${amount}
    returning ${col} as used`);
  const rows = (res as unknown as { rows: Array<{ used: number }> }).rows;
  return Number(rows[0]?.used ?? 0) <= limit;
}
