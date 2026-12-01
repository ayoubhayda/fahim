"use server";

import { z } from "zod";
import { loadModels } from "@/lib/data/catalog";
import { simulateFinance, FINANCE_MONTHS } from "@/lib/domain/finance";
import { CLIENT_EVENTS, createLead, leadsToday, recordSalesEvent } from "@/lib/services/sales";
import { ownedImageIds } from "@/lib/storage";
import type { SalesEventType } from "@/lib/db/schema";
import { actor, subjectOf, type Fail } from "./shared";

const MAX_LEADS_PER_DAY = 12;

const financeSchema = z.object({
  modelId: z.string().max(60),
  downPct: z.coerce.number().min(0).max(90),
  months: z.coerce.number().refine((n) => (FINANCE_MONTHS as readonly number[]).includes(n)),
  ratePct: z.coerce.number().min(0).max(40),
});

/** "Send to an advisor" from the finance calculator. The figures are recomputed here from the catalogue price. */
export async function sendFinanceLead(input: unknown): Promise<{ ok: true } | Fail<"limit">> {
  const a = await actor();
  if ("ok" in a) return a;
  const parsed = financeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const model = (await loadModels()).find((m) => m.id === parsed.data.modelId);
  if (!model?.priceFromMad) return { ok: false, error: "invalid" };
  if ((await leadsToday(a.viewer.userId)) >= MAX_LEADS_PER_DAY) return { ok: false, error: "limit" };
  const sim = simulateFinance({ priceMad: model.priceFromMad, downPct: parsed.data.downPct, months: parsed.data.months, annualRatePct: parsed.data.ratePct });
  await createLead(subjectOf(a.viewer), {
    kind: "finance",
    modelId: model.id,
    department: "sales",
    source: "app",
    payload: { priceMad: model.priceFromMad, downPct: parsed.data.downPct, months: parsed.data.months, ratePct: parsed.data.ratePct, monthlyMad: Math.round(sim.monthlyMad), downMad: Math.round(sim.downMad) },
  });
  return { ok: true };
}

const tradeSchema = z.object({
  car: z.string().trim().min(2).max(80),
  year: z.coerce.number().int().min(1980).max(2100).optional(),
  km: z.coerce.number().int().min(0).max(1_500_000).optional(),
  wantedModelId: z.string().max(60).optional(),
  photoIds: z.array(z.string()).max(3).default([]),
});

export async function sendTradeInLead(input: unknown): Promise<{ ok: true } | Fail<"limit">> {
  const a = await actor();
  if ("ok" in a) return a;
  const raw = (input ?? {}) as Record<string, unknown>;
  const parsed = tradeSchema.safeParse({ ...raw, year: raw.year === "" ? undefined : raw.year, km: raw.km === "" ? undefined : raw.km, wantedModelId: raw.wantedModelId || undefined });
  if (!parsed.success) return { ok: false, error: "invalid" };
  if ((await leadsToday(a.viewer.userId)) >= MAX_LEADS_PER_DAY) return { ok: false, error: "limit" };
  const models = await loadModels();
  const wanted = models.find((m) => m.id === parsed.data.wantedModelId)?.id ?? null;
  // Only photos this person uploaded can be attached.
  const photoIds = await ownedImageIds(a.viewer.userId, parsed.data.photoIds);
  await createLead(subjectOf(a.viewer), {
    kind: "trade_in",
    modelId: wanted,
    department: "sales",
    source: "app",
    payload: { car: parsed.data.car, year: parsed.data.year ?? null, km: parsed.data.km ?? null, photoIds },
  });
  return { ok: true };
}

/**
 * Interest signals the browser may report (a model viewed, a comparison, the calculator used).
 * Only low-weight, de-duplicated signals are accepted from the client; anything that weighs
 * more is recorded by the server when the real action happens.
 */
export async function track(type: string, modelId?: string | null): Promise<void> {
  if (!(CLIENT_EVENTS as string[]).includes(type)) return;
  const a = await actor();
  if ("ok" in a) return;
  let id: string | null = null;
  if (modelId) {
    id = (await loadModels()).find((m) => m.id === modelId)?.id ?? null;
    if (!id) return;
  }
  await recordSalesEvent(subjectOf(a.viewer), type as SalesEventType, id);
}
