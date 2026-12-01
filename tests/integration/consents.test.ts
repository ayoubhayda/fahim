import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { consents, leadQualifications, leads, salesEvents } from "@/lib/db/schema";
import { getMessages } from "@/lib/i18n";
import { CONSENT_TYPES, consentHistory, consentWording, currentConsents, recordConsent } from "@/lib/services/consents";
import { createLead, recordSalesEvent, saveQualification } from "@/lib/services/sales";
import { MODEL, makeUser, startTestDb, type TestDb } from "../helpers/db";

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => {
  await t.close();
});

const at = (iso: string) => new Date(iso);
const base = { source: "signup" as const, locale: "fr" as const, policyVersion: "2026-12" };

describe("consents (law 09-08)", () => {
  it("starts with nothing granted", async () => {
    const u = await makeUser(t.db);
    expect(await currentConsents(u.id)).toEqual({
      data_processing: { granted: false, at: null },
      marketing: { granted: false, at: null },
      whatsapp: { granted: false, at: null },
    });
    expect(await consentHistory(u.id)).toEqual([]);
  });

  it("keeps each consent separate: accepting one says nothing about the others", async () => {
    const u = await makeUser(t.db);
    expect(CONSENT_TYPES).toEqual(["data_processing", "marketing", "whatsapp"]);
    await recordConsent({ ...base, userId: u.id, type: "data_processing", granted: true, at: at("2026-11-01T10:00:00Z") });
    const now = await currentConsents(u.id);
    expect(now.data_processing).toEqual({ granted: true, at: at("2026-11-01T10:00:00Z") });
    expect(now.marketing.granted).toBe(false);
    expect(now.whatsapp.granted).toBe(false);
  });

  it("dates every decision and stores the exact sentence, its language, version and origin", async () => {
    const u = await makeUser(t.db);
    await recordConsent({ ...base, userId: u.id, type: "marketing", granted: true, locale: "da", at: at("2026-11-02T09:00:00Z") });
    const [row] = await t.db.select().from(consents).where(eq(consents.userId, u.id));
    expect(row).toMatchObject({ type: "marketing", granted: true, source: "signup", locale: "da", policyVersion: "2026-12", wording: getMessages("da").offersOpt });
    expect(row.createdAt).toEqual(at("2026-11-02T09:00:00Z"));
    expect(consentWording("data_processing", "fr")).toBe(getMessages("fr").consent);
    expect(consentWording("whatsapp", "en")).toBe(getMessages("en").waOpt);
  });

  it("stamps the decision with the current time when none is given", async () => {
    const u = await makeUser(t.db);
    const before = Date.now();
    await recordConsent({ ...base, userId: u.id, type: "whatsapp", granted: true });
    const { at: when } = (await currentConsents(u.id)).whatsapp;
    expect(when!.getTime()).toBeGreaterThanOrEqual(before - 5000);
    expect(when!.getTime()).toBeLessThanOrEqual(Date.now() + 5000);
  });

  it("is revocable, and withdrawing never rewrites history", async () => {
    const u = await makeUser(t.db);
    await recordConsent({ ...base, userId: u.id, type: "whatsapp", granted: true, at: at("2026-11-01T10:00:00Z") });
    await recordConsent({ ...base, userId: u.id, type: "whatsapp", granted: false, source: "profile", at: at("2026-11-10T10:00:00Z") });
    await recordConsent({ ...base, userId: u.id, type: "whatsapp", granted: true, source: "profile", at: at("2026-11-20T10:00:00Z") });
    await recordConsent({ ...base, userId: u.id, type: "whatsapp", granted: false, source: "profile", at: at("2026-11-25T10:00:00Z") });

    expect((await currentConsents(u.id)).whatsapp).toEqual({ granted: false, at: at("2026-11-25T10:00:00Z") });
    const history = await consentHistory(u.id);
    expect(history.map((h) => [h.granted, h.source, h.at.toISOString().slice(0, 10)])).toEqual([
      [false, "profile", "2026-11-25"],
      [true, "profile", "2026-11-20"],
      [false, "profile", "2026-11-10"],
      [true, "signup", "2026-11-01"],
    ]);
    expect(new Set(history.map((h) => h.id)).size).toBe(4);
  });

  it("never mixes two people's journals", async () => {
    const a = await makeUser(t.db);
    const b = await makeUser(t.db);
    await recordConsent({ ...base, userId: a.id, type: "marketing", granted: true });
    expect((await currentConsents(b.id)).marketing.granted).toBe(false);
    expect(await consentHistory(b.id)).toEqual([]);
  });

  it("erases the interest history when marketing consent is withdrawn, and keeps the requests the person sent", async () => {
    const guest = await makeUser(t.db, { kind: "guest", marketing: true });
    await recordConsent({ ...base, userId: guest.id, type: "marketing", granted: true, at: at("2026-11-01T10:00:00Z") });
    await recordSalesEvent(guest.subject, "test", MODEL);
    await saveQualification(guest.subject, { budgetMad: 250_000, timeline: "now" });
    const leadId = await createLead(guest.subject, { kind: "finance", modelId: MODEL, payload: { months: 60 }, source: "app" });
    const [before] = await t.db.select().from(leads).where(eq(leads.id, leadId));
    expect(before.scoreAtCreation).toBeGreaterThan(0);

    await recordConsent({ ...base, userId: guest.id, type: "marketing", granted: false, source: "profile" });

    expect(await t.db.select().from(salesEvents).where(eq(salesEvents.userId, guest.id))).toEqual([]);
    expect(await t.db.select().from(leadQualifications).where(eq(leadQualifications.userId, guest.id))).toEqual([]);
    const [after] = await t.db.select().from(leads).where(eq(leads.id, leadId));
    expect(after.scoreAtCreation).toBeNull();
    expect(after.payload).toEqual({ months: 60 });
    // the journal itself still shows both decisions
    expect((await consentHistory(guest.id)).filter((h) => h.type === "marketing")).toHaveLength(2);
  });

  it("leaves other consents and other people untouched when one is withdrawn", async () => {
    const a = await makeUser(t.db, { kind: "guest", marketing: true });
    const b = await makeUser(t.db, { kind: "guest", marketing: true });
    await recordSalesEvent(a.subject, "test", MODEL);
    await recordSalesEvent(b.subject, "test", MODEL);
    await recordConsent({ ...base, userId: a.id, type: "data_processing", granted: true });
    await recordConsent({ ...base, userId: a.id, type: "whatsapp", granted: false });
    expect(await t.db.select().from(salesEvents).where(eq(salesEvents.userId, a.id))).toHaveLength(1);
    await recordConsent({ ...base, userId: a.id, type: "marketing", granted: false });
    expect(await t.db.select().from(salesEvents).where(eq(salesEvents.userId, b.id))).toHaveLength(1);
    expect((await currentConsents(a.id)).data_processing.granted).toBe(true);
  });
});
