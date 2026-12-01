import type { PaymentMode, SalesEventType, Timeline } from "@/lib/db/schema";

/**
 * Buying-intent score for Auto Nejma's sales team.
 * Same rules as the reference. Computed on the server only, for guests who accepted
 * marketing analysis, and never sent to a customer's browser.
 */
export type ScoreEvent = { type: SalesEventType; modelId: string | null };
export type Qualification = { budgetMad: number | null; timeline: Timeline | null; payment: PaymentMode | null; models: string[] };
export type ReasonKey = "test" | "visit" | "trade" | "finSend" | "fin" | "cmp" | "views" | "time" | "budget" | "sales" | "back" | "optin";
export type Tier = "hot" | "warm" | "cold";
export type LeadScore = { score: number; tier: Tier; reasons: Array<{ key: ReasonKey; points: number }>; favModelId: string | null };

const WEIGHT: Partial<Record<SalesEventType, number>> = { test: 5, finSend: 4, fin: 2 };

/** The model this prospect leans towards. */
export function favouriteModel(events: ScoreEvent[], qual: Qualification | null): string | null {
  const w = new Map<string, number>();
  for (const e of events) if (e.modelId) w.set(e.modelId, (w.get(e.modelId) ?? 0) + (WEIGHT[e.type] ?? 1));
  for (const m of qual?.models ?? []) w.set(m, (w.get(m) ?? 0) + 3);
  let best: string | null = null;
  let top = 0;
  for (const [id, n] of w) if (n > top) [best, top] = [id, n];
  return best;
}

export function computeLeadScore(events: ScoreEvent[], qual: Qualification | null, opts: { marketingConsent: boolean; priceOf: (modelId: string) => number | null }): LeadScore {
  const has = (t: SalesEventType) => events.some((e) => e.type === t);
  const count = (t: SalesEventType) => events.filter((e) => e.type === t).length;
  const reasons: LeadScore["reasons"] = [];
  const add = (key: ReasonKey, points: number) => points > 0 && reasons.push({ key, points });

  if (has("test")) add("test", 25);
  if (has("visit")) add("visit", 12);
  if (has("trade")) add("trade", 15);
  if (has("finSend")) add("finSend", 15);
  else if (has("fin")) add("fin", 8);
  if (has("cmp")) add("cmp", 6);
  const viewed = new Set(events.filter((e) => e.type === "view" && e.modelId).map((e) => e.modelId)).size;
  if (viewed >= 2) add("views", Math.min(6, viewed * 2));
  if (qual?.timeline === "now") add("time", 20);
  else if (qual?.timeline === "1-3m") add("time", 12);
  else if (qual?.timeline === "3-6m") add("time", 6);
  const favModelId = favouriteModel(events, qual);
  const favPrice = favModelId ? opts.priceOf(favModelId) : null;
  if (qual?.budgetMad && favPrice && qual.budgetMad >= favPrice * 0.9) add("budget", 8);
  if (has("sales")) add("sales", 10);
  const opens = count("open");
  if (opens >= 2) add("back", Math.min(6, opens * 2));
  if (opts.marketingConsent) add("optin", 4);

  const score = Math.min(100, reasons.reduce((s, r) => s + r.points, 0));
  reasons.sort((a, b) => b.points - a.points);
  return { score, tier: score >= 60 ? "hot" : score >= 30 ? "warm" : "cold", reasons, favModelId };
}
