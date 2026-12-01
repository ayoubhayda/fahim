import "server-only";
import { and, desc, eq, inArray, max } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { conversations, handoffs, leads, profiles, salesEvents, user, type Department, type LeadKind, type PaymentMode, type Timeline } from "@/lib/db/schema";
import type { LeadScore } from "@/lib/domain/score";
import { currentConsents } from "@/lib/services/consents";
import { computeScore, loadQualification } from "@/lib/services/sales";

/**
 * Everything on the sales view. Staff only: the page that calls this checks the role first,
 * and nothing here is ever reachable from a customer's session.
 */
export type Prospect = {
  userId: string;
  name: string | null;
  phone: string | null;
  city: string | null;
  score: LeadScore;
  budgetMad: number | null;
  timeline: Timeline | null;
  payment: PaymentMode | null;
  currentCar: string | null;
  usage: string | null;
  consentSince: string | null;
  lastActive: string | null;
};
export type TeamLead = { id: string; kind: LeadKind; modelId: string | null; payload: Record<string, unknown>; score: number | null; source: string; createdAt: string; name: string | null; phone: string | null };
export type TeamHandoff = { id: string; department: Department | null; summaryFr: string; channel: string | null; status: string; openedBy: string; createdAt: string; name: string | null; phone: string | null };

export async function loadTeamView(opts: { demoOnly: boolean }): Promise<{ prospects: Prospect[]; leads: TeamLead[]; handoffs: TeamHandoff[] }> {
  const db = getDb();
  const people = await db
    .select({ userId: profiles.userId, name: profiles.name, city: profiles.city, kind: profiles.kind, phone: user.phoneNumber })
    .from(profiles)
    .innerJoin(user, eq(user.id, profiles.userId))
    .where(and(eq(profiles.role, "customer"), opts.demoOnly ? eq(profiles.isDemo, true) : undefined))
    .limit(500);
  const byId = new Map(people.map((p) => [p.userId, p]));
  const ids = people.map((p) => p.userId);
  if (!ids.length) return { prospects: [], leads: [], handoffs: [] };

  const guests = people.filter((p) => p.kind === "guest").slice(0, 80);
  const [lastEvents, lastChats] = await Promise.all([
    db.select({ userId: salesEvents.userId, at: max(salesEvents.createdAt) }).from(salesEvents).where(inArray(salesEvents.userId, ids)).groupBy(salesEvents.userId),
    db.select({ userId: conversations.userId, at: max(conversations.lastMessageAt) }).from(conversations).where(inArray(conversations.userId, ids)).groupBy(conversations.userId),
  ]);
  const last = new Map<string, Date>();
  for (const r of [...lastEvents, ...lastChats]) if (r.at && (!last.has(r.userId) || last.get(r.userId)! < r.at)) last.set(r.userId, r.at);

  const prospects = (
    await Promise.all(
      guests.map(async (p): Promise<Prospect | null> => {
        const consents = await currentConsents(p.userId);
        // No marketing consent, no analysis: the person is simply not listed.
        if (!consents.marketing.granted) return null;
        const [score, qual] = await Promise.all([computeScore(p.userId, true), loadQualification(p.userId)]);
        return {
          userId: p.userId,
          name: p.name,
          phone: p.phone,
          city: p.city,
          score,
          budgetMad: qual?.budgetMad ?? null,
          timeline: qual?.timeline ?? null,
          payment: qual?.payment ?? null,
          currentCar: qual?.currentCar ?? null,
          usage: qual?.usage ?? null,
          consentSince: consents.marketing.at?.toISOString() ?? null,
          lastActive: last.get(p.userId)?.toISOString() ?? null,
        };
      }),
    )
  )
    .filter((p): p is Prospect => !!p)
    .sort((a, b) => b.score.score - a.score.score);

  const [leadRows, handoffRows] = await Promise.all([
    db.select().from(leads).where(inArray(leads.userId, ids)).orderBy(desc(leads.createdAt)).limit(40),
    db.select().from(handoffs).where(inArray(handoffs.userId, ids)).orderBy(desc(handoffs.createdAt)).limit(30),
  ]);

  return {
    prospects,
    leads: leadRows.map((l) => ({ id: l.id, kind: l.kind, modelId: l.modelId, payload: l.payload, score: l.scoreAtCreation, source: l.source, createdAt: l.createdAt.toISOString(), name: byId.get(l.userId)?.name ?? null, phone: byId.get(l.userId)?.phone ?? null })),
    handoffs: handoffRows.map((h) => ({ id: h.id, department: h.department, summaryFr: h.summaryFr, channel: h.channel, status: h.status, openedBy: h.openedBy, createdAt: h.createdAt.toISOString(), name: byId.get(h.userId)?.name ?? null, phone: byId.get(h.userId)?.phone ?? null })),
  };
}
