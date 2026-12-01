import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { handoffs, type Department, type HandoffChannel } from "@/lib/db/schema";
import { cityName } from "@/lib/domain/cities";
import { formatPhone } from "@/lib/phone";
import type { Viewer } from "@/lib/auth/session";

export async function createHandoff(input: { userId: string; conversationId: string | null; department: Department | null; summaryFr: string; openedBy: "fahim" | "user" }): Promise<string> {
  const [row] = await getDb()
    .insert(handoffs)
    .values({ ...input, summaryFr: input.summaryFr.slice(0, 1200) })
    .returning({ id: handoffs.id });
  return row.id;
}

export async function getHandoff(userId: string, id: string) {
  const rows = await getDb()
    .select()
    .from(handoffs)
    .where(and(eq(handoffs.id, id), eq(handoffs.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function latestOpenHandoff(userId: string) {
  const rows = await getDb()
    .select()
    .from(handoffs)
    .where(and(eq(handoffs.userId, userId), eq(handoffs.status, "open")))
    .orderBy(desc(handoffs.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

/** Records which department and channel the person finally used. */
export async function markHandoff(userId: string, id: string, department: Department, channel: HandoffChannel): Promise<boolean> {
  const rows = await getDb()
    .update(handoffs)
    .set({ department, channel, status: "requested", updatedAt: new Date() })
    .where(and(eq(handoffs.id, id), eq(handoffs.userId, userId)))
    .returning({ id: handoffs.id });
  return rows.length > 0;
}

export const DEPARTMENT_FR: Record<Department, string> = {
  service: "Après-vente",
  sales: "Commercial",
  assist: "Assistance routière",
  care: "Service client",
};

/**
 * The message staff receive, always in French: who is writing, about which car, and Fahim's summary,
 * so the customer does not have to repeat anything.
 */
export function staffMessage(viewer: Pick<Viewer, "name" | "phone" | "city" | "kind" | "vehicle">, department: Department, summaryFr: string, modelName?: string | null): string {
  const lines = [`Bonjour, je vous contacte depuis l'application Fahim (BYD Maroc) — ${DEPARTMENT_FR[department]}.`];
  const who = [viewer.name, viewer.phone ? formatPhone(viewer.phone) : null, viewer.city ? cityName(viewer.city, "fr") : null].filter(Boolean).join(" · ");
  if (who) lines.push(`Client : ${who} (${viewer.kind === "owner" ? "propriétaire BYD" : "visiteur"})`);
  if (viewer.kind === "owner" && viewer.vehicle) {
    const v = viewer.vehicle;
    const car = [modelName ?? v.modelLabel ? `BYD ${modelName ?? v.modelLabel}` : null, v.plate, v.km !== null ? `${v.km.toLocaleString("fr-FR")} km` : null].filter(Boolean).join(" · ");
    if (car) lines.push(`Véhicule : ${car}`);
  }
  lines.push(`Résumé (Fahim) : ${summaryFr}`);
  return lines.join("\n");
}

export function whatsappLink(whatsappE164: string | null, text: string): string {
  const digits = (whatsappE164 ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
