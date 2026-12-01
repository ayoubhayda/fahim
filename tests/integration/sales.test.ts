import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadTeamView } from "@/lib/data/team";
import { leads, salesEvents } from "@/lib/db/schema";
import { recordConsent } from "@/lib/services/consents";
import { createHandoff } from "@/lib/services/handoffs";
import { CLIENT_EVENTS, computeScore, createLead, leadsToday, listLeads, loadQualification, recordSalesEvent, saveQualification, tracked } from "@/lib/services/sales";
import { MODEL, MODEL_2, makeUser, startTestDb, type TestDb } from "../helpers/db";

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => {
  await t.close();
});

const consent = (userId: string, granted: boolean) => recordConsent({ userId, type: "marketing", granted, source: granted ? "signup" : "profile", locale: "fr", policyVersion: "2026-12" });
const eventsOf = (userId: string) => t.db.select().from(salesEvents).where(eq(salesEvents.userId, userId));

describe("who is analysed", () => {
  it("only guests who accepted marketing analysis", () => {
    expect(tracked({ userId: "x", kind: "guest", marketing: true })).toBe(true);
    expect(tracked({ userId: "x", kind: "guest", marketing: false })).toBe(false);
    expect(tracked({ userId: "x", kind: "owner", marketing: true })).toBe(false);
    expect(tracked({ userId: "x", kind: null, marketing: true })).toBe(false);
  });

  it("keeps no interest signal and no qualification for anyone else", async () => {
    const silent = await makeUser(t.db, { kind: "guest", marketing: false });
    const owner = await makeUser(t.db, { kind: "owner", marketing: true });
    for (const s of [silent.subject, owner.subject]) {
      await recordSalesEvent(s, "test", MODEL);
      await recordSalesEvent(s, "view", MODEL);
      expect(await saveQualification(s, { budgetMad: 300_000, timeline: "now" })).toBe(false);
      expect(await eventsOf(s.userId)).toEqual([]);
      expect(await loadQualification(s.userId)).toBeNull();
    }
  });
});

describe("interest signals", () => {
  it("cannot be inflated by repeating what the browser reports", async () => {
    const guest = await makeUser(t.db, { kind: "guest", marketing: true });
    expect(CLIENT_EVENTS).toEqual(["open", "view", "cmp", "fin"]);
    for (let i = 0; i < 25; i++) {
      await recordSalesEvent(guest.subject, "open");
      await recordSalesEvent(guest.subject, "view", MODEL);
      await recordSalesEvent(guest.subject, "cmp");
      await recordSalesEvent(guest.subject, "fin", MODEL);
    }
    await recordSalesEvent(guest.subject, "view", MODEL_2);
    const events = await eventsOf(guest.id);
    expect(events.map((e) => `${e.type}:${e.modelId ?? ""}`).sort()).toEqual(["cmp:", `fin:${MODEL}`, "open:", `view:${MODEL_2}`, `view:${MODEL}`]);
    // fin 8 + cmp 6 + two models viewed 4 + opt-in 4; one "open" is not "coming back"
    expect((await computeScore(guest.id, true)).score).toBe(22);
  });

  it("merges what Fahim learns across the conversation", async () => {
    const guest = await makeUser(t.db, { kind: "guest", marketing: true });
    expect(await saveQualification(guest.subject, { budgetMad: 280_000, models: [MODEL_2] })).toBe(true);
    expect(await saveQualification(guest.subject, { timeline: "1-3m", payment: "finance", models: [MODEL_2, MODEL], currentCar: "Dacia Logan 2017" })).toBe(true);
    expect(await loadQualification(guest.id)).toMatchObject({ budgetMad: 280_000, timeline: "1-3m", payment: "finance", models: [MODEL_2, MODEL], currentCar: "Dacia Logan 2017", usage: null });
  });
});

describe("requests sent to sales", () => {
  it("stores the request with a score snapshot for a consenting guest", async () => {
    const guest = await makeUser(t.db, { kind: "guest", marketing: true });
    await saveQualification(guest.subject, { timeline: "now", budgetMad: 300_000 });
    const id = await createLead(guest.subject, { kind: "finance", modelId: MODEL_2, payload: { downPct: 30, months: 60 }, source: "fahim" });
    const [lead] = await listLeads(guest.id);
    expect(lead).toMatchObject({ id, kind: "finance", modelId: MODEL_2, payload: { downPct: 30, months: 60 }, source: "fahim", status: "new" });
    // finSend 15 + now 20 + budget 8 + opt-in 4
    expect(lead.scoreAtCreation).toBe(47);
    expect((await eventsOf(guest.id)).map((e) => e.type)).toEqual(["finSend"]);
    expect(await leadsToday(guest.id)).toBe(1);
  });

  it("stores the request without any score for owners and for guests who did not consent", async () => {
    const owner = await makeUser(t.db, { kind: "owner", marketing: true });
    const silent = await makeUser(t.db, { kind: "guest", marketing: false });
    for (const s of [owner.subject, silent.subject]) {
      await createLead(s, { kind: "trade_in", modelId: MODEL, payload: { brand: "Dacia Logan", year: 2017, km: 120_000 }, source: "app" });
      const [lead] = await listLeads(s.userId);
      expect(lead.kind).toBe("trade_in");
      expect(lead.scoreAtCreation).toBeNull();
      expect(await eventsOf(s.userId)).toEqual([]);
    }
  });

  it("only lists a person's own requests", async () => {
    const a = await makeUser(t.db, { kind: "guest", marketing: true });
    const b = await makeUser(t.db, { kind: "guest", marketing: true });
    await createLead(a.subject, { kind: "price", modelId: MODEL, payload: {}, source: "fahim" });
    expect(await listLeads(b.id)).toEqual([]);
    expect(await leadsToday(b.id)).toBe(0);
    expect(await t.db.select().from(leads).where(eq(leads.userId, a.id))).toHaveLength(1);
  });
});

describe("the sales team's view", () => {
  it("lists consenting guests by score, and nobody else", async () => {
    const hot = await makeUser(t.db, { kind: "guest", marketing: true, name: "Hot Prospect" });
    const cold = await makeUser(t.db, { kind: "guest", marketing: true, name: "Cold Prospect" });
    const silent = await makeUser(t.db, { kind: "guest", marketing: false, name: "No Consent" });
    const owner = await makeUser(t.db, { kind: "owner", marketing: true, name: "An Owner" });
    const staff = await makeUser(t.db, { kind: null, role: "staff", name: "Staff Member" });
    for (const u of [hot, cold, owner]) await consent(u.id, true);
    await recordSalesEvent(hot.subject, "test", MODEL);
    await recordSalesEvent(hot.subject, "trade", MODEL);
    await saveQualification(hot.subject, { timeline: "now", budgetMad: 250_000 });

    const view = await loadTeamView({ demoOnly: false });
    const mine = view.prospects.filter((p) => [hot.id, cold.id, silent.id, owner.id, staff.id].includes(p.userId));
    expect(mine.map((p) => p.name)).toEqual(["Hot Prospect", "Cold Prospect"]);
    expect(mine[0].score).toMatchObject({ score: 72, tier: "hot", favModelId: MODEL });
    expect(mine[0]).toMatchObject({ budgetMad: 250_000, timeline: "now" });
    expect(mine[0].consentSince).not.toBeNull();
    expect(mine[1].score).toMatchObject({ score: 4, tier: "cold" });
    const scores = view.prospects.map((p) => p.score.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it("drops a guest from the list as soon as they withdraw marketing consent", async () => {
    const guest = await makeUser(t.db, { kind: "guest", marketing: true, name: "Changed Mind" });
    await consent(guest.id, true);
    await recordSalesEvent(guest.subject, "test", MODEL);
    expect((await loadTeamView({ demoOnly: false })).prospects.some((p) => p.userId === guest.id)).toBe(true);

    await consent(guest.id, false);
    const view = await loadTeamView({ demoOnly: false });
    expect(view.prospects.some((p) => p.userId === guest.id)).toBe(false);
    expect(await eventsOf(guest.id)).toEqual([]);

    // accepting again starts from a clean slate
    await consent(guest.id, true);
    const again = (await loadTeamView({ demoOnly: false })).prospects.find((p) => p.userId === guest.id);
    expect(again?.score.score).toBe(4);
  });

  it("shows a demo staff member only the demo accounts", async () => {
    const demo = await makeUser(t.db, { kind: "guest", marketing: true, name: "Demo Guest", isDemo: true });
    const real = await makeUser(t.db, { kind: "guest", marketing: true, name: "Real Customer" });
    for (const u of [demo, real]) {
      await consent(u.id, true);
      await createLead(u.subject, { kind: "price", modelId: MODEL, payload: {}, source: "app" });
      await createHandoff({ userId: u.id, conversationId: null, department: "sales", summaryFr: `Demande de ${u.id}`, openedBy: "user" });
    }
    const view = await loadTeamView({ demoOnly: true });
    expect(view.prospects.map((p) => p.name)).toEqual(["Demo Guest"]);
    expect(view.leads.map((l) => l.name)).toEqual(["Demo Guest"]);
    expect(view.handoffs.map((h) => h.name)).toEqual(["Demo Guest"]);
    expect(JSON.stringify(view)).not.toContain("Real Customer");
  });
});
