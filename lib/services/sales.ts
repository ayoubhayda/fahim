import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { leadQualifications, leads, salesEvents, type LeadKind, type PaymentMode, type SalesEventType, type Timeline, type UserKind } from "@/lib/db/schema";
import { loadModels } from "@/lib/data/catalog";
import { computeLeadScore, type LeadScore } from "@/lib/domain/score";

/** Who the action is for. Interest signals are only ever kept for guests who accepted marketing analysis. */
export type Subject = { userId: string; kind: UserKind | null; marketing: boolean };

export const tracked = (s: Subject) => s.kind === "guest" && s.marketing;

/** Events the browser may report. Everything that weighs more is created by the server as a side effect of a real action. */
export const CLIENT_EVENTS: SalesEventType[] = ["open", "view", "cmp", "fin"];

export async function recordSalesEvent(subject: Subject, type: SalesEventType, modelId: string | null = null): Promise<void> {
  if (!tracked(subject)) return;
  const db = getDb();
  if (CLIENT_EVENTS.includes(type)) {
    // Low-weight signals are de-duplicated so repeating them cannot inflate a score.
    const since = new Date(Date.now() - (type === "open" ? 6 : 1) * 3_600_000);
    const recent = await db
      .select({ id: salesEvents.id })
      .from(salesEvents)
      .where(
        and(
          eq(salesEvents.userId, subject.userId),
          eq(salesEvents.type, type),
          modelId ? eq(salesEvents.modelId, modelId) : sql`${salesEvents.modelId} is null`,
          gte(salesEvents.createdAt, since),
        ),
      )
      .limit(1);
    if (recent.length) return;
  }
  await db.insert(salesEvents).values({ userId: subject.userId, type, modelId });
}

export async function loadQualification(userId: string) {
  const rows = await getDb().select().from(leadQualifications).where(eq(leadQualifications.userId, userId)).limit(1);
  return rows[0] ?? null;
}

export async function saveQualification(
  subject: Subject,
  patch: { budgetMad?: number; timeline?: Timeline; payment?: PaymentMode; models?: string[]; currentCar?: string; usage?: string },
): Promise<boolean> {
  if (!tracked(subject)) return false;
  const db = getDb();
  const existing = await loadQualification(subject.userId);
  const models = [...new Set([...(existing?.models ?? []), ...(patch.models ?? [])])].slice(0, 6);
  const values = {
    budgetMad: patch.budgetMad ?? existing?.budgetMad ?? null,
    timeline: patch.timeline ?? existing?.timeline ?? null,
    payment: patch.payment ?? existing?.payment ?? null,
    models,
    currentCar: patch.currentCar ?? existing?.currentCar ?? null,
    usage: patch.usage ?? existing?.usage ?? null,
    updatedAt: new Date(),
  };
  await db
    .insert(leadQualifications)
    .values({ userId: subject.userId, ...values })
    .onConflictDoUpdate({ target: leadQualifications.userId, set: values });
  return true;
}

/** Staff-only. Never return this to a customer. */
export async function computeScore(userId: string, marketing: boolean): Promise<LeadScore> {
  const db = getDb();
  const [events, qual, models] = await Promise.all([
    db.select({ type: salesEvents.type, modelId: salesEvents.modelId }).from(salesEvents).where(eq(salesEvents.userId, userId)),
    loadQualification(userId),
    loadModels(),
  ]);
  const price = new Map(models.map((m) => [m.id, m.priceFromMad]));
  return computeLeadScore(events, qual, { marketingConsent: marketing, priceOf: (id) => price.get(id) ?? null });
}

export async function createLead(
  subject: Subject,
  input: { kind: LeadKind; modelId?: string | null; department?: string | null; payload: Record<string, unknown>; source: "app" | "fahim" },
): Promise<string> {
  const db = getDb();
  // The matching interest signal is recorded first so the stored score reflects this request.
  const event: SalesEventType | null = input.kind === "finance" ? "finSend" : input.kind === "trade_in" ? "trade" : input.kind === "price" ? "sales" : input.department === "sales" ? "sales" : null;
  if (event) await recordSalesEvent(subject, event, input.modelId ?? null);
  const score = tracked(subject) ? (await computeScore(subject.userId, true)).score : null;
  const [row] = await db
    .insert(leads)
    .values({
      userId: subject.userId,
      kind: input.kind,
      modelId: input.modelId ?? null,
      department: input.department ?? null,
      payload: input.payload,
      scoreAtCreation: score,
      source: input.source,
    })
    .returning({ id: leads.id });
  return row.id;
}

/** Bounds how many requests one account can file in a day. */
export async function leadsToday(userId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 3_600_000);
  const rows = await getDb().select({ n: sql<number>`count(*)::int` }).from(leads).where(and(eq(leads.userId, userId), gte(leads.createdAt, since)));
  return rows[0]?.n ?? 0;
}

export async function listLeads(userId: string) {
  return getDb().select().from(leads).where(eq(leads.userId, userId)).orderBy(desc(leads.createdAt));
}
