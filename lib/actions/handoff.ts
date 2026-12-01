"use server";

import { summarizeForStaff } from "@/lib/ai/agent";
import { loadModels } from "@/lib/data/catalog";
import { loadSettings } from "@/lib/data/settings";
import type { Department } from "@/lib/db/schema";
import { DEPARTMENTS } from "@/lib/settings";
import { activeConversation, archiveConversations } from "@/lib/services/conversations";
import { createHandoff, getHandoff, latestOpenHandoff, markHandoff, staffMessage, whatsappLink } from "@/lib/services/handoffs";
import { createLead, leadsToday } from "@/lib/services/sales";
import { refresh } from "next/cache";
import { actor, subjectOf, type Fail } from "./shared";

export type HandoffView = {
  id: string;
  /** Department Fahim (or the summary) suggests, shown first. */
  suggested: Department | null;
  summary: string | null;
  departments: Record<Department, { phone: string | null; whatsappUrl: string | null; confirmed: boolean }>;
};

/**
 * Opens the transfer screen. If Fahim already prepared a transfer in the last half hour it is reused;
 * otherwise he writes the French summary from the current conversation now.
 */
export async function openHandoff(input: { handoffId?: string | null }): Promise<{ ok: true; handoff: HandoffView } | Fail> {
  const a = await actor();
  if ("ok" in a) return a;
  const { viewer } = a;
  const [settings, models] = await Promise.all([loadSettings(), loadModels()]);

  let row = input.handoffId ? await getHandoff(viewer.userId, input.handoffId) : null;
  if (!row) {
    const latest = await latestOpenHandoff(viewer.userId);
    if (latest && latest.openedBy === "fahim" && Date.now() - latest.createdAt.getTime() < 30 * 60_000) row = latest;
  }
  if (!row) {
    const conversationId = await activeConversation(viewer.userId, viewer.locale, false);
    const summary = conversationId ? await summarizeForStaff(conversationId, viewer.userId) : null;
    const id = await createHandoff({
      userId: viewer.userId,
      conversationId,
      department: summary?.department ?? null,
      summaryFr: summary?.summary ?? "Le client souhaite être mis en relation avec un conseiller. Aucune conversation préalable avec Fahim.",
      openedBy: "user",
    });
    row = await getHandoff(viewer.userId, id);
  }
  if (!row) return { ok: false, error: "failed" };

  const modelName = models.find((m) => m.id === viewer.vehicle?.modelId)?.name ?? null;
  const departments = {} as HandoffView["departments"];
  for (const d of DEPARTMENTS) {
    const c = settings.contacts[d];
    departments[d] = { phone: c.phone, whatsappUrl: whatsappLink(c.whatsapp, staffMessage(viewer, d, row.summaryFr, modelName)), confirmed: c.confirmed };
  }
  return { ok: true, handoff: { id: row.id, suggested: row.department, summary: row.openedBy === "user" && !row.conversationId ? null : row.summaryFr, departments } };
}

/** Records the channel used. A call-back request also reaches the team as a request to treat. */
export async function useHandoff(input: { handoffId: string; department: string; channel: string }): Promise<{ ok: true } | Fail<"limit">> {
  const a = await actor();
  if ("ok" in a) return a;
  if (!(DEPARTMENTS as string[]).includes(input.department) || !["whatsapp", "call", "callback"].includes(input.channel)) return { ok: false, error: "invalid" };
  const department = input.department as Department;
  const row = await getHandoff(a.viewer.userId, String(input.handoffId));
  if (!row) return { ok: false, error: "invalid" };
  if (input.channel === "callback") {
    if ((await leadsToday(a.viewer.userId)) >= 12) return { ok: false, error: "limit" };
    await createLead(subjectOf(a.viewer), { kind: "callback", department, source: "app", payload: { handoffId: row.id, summary: row.summaryFr } });
  }
  await markHandoff(a.viewer.userId, row.id, department, input.channel as "whatsapp" | "call" | "callback");
  return { ok: true };
}

/** "New chat": clears the screen; the previous conversation stays on record. */
export async function newChat(): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("ok" in a) return a;
  await archiveConversations(a.viewer.userId);
  refresh();
  return { ok: true };
}
