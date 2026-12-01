import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadViewer } from "@/lib/auth/session";
import { bookings, consents, conversations, files, handoffs, leadQualifications, leads, messages, profiles, salesEvents, usageDaily, user, vehicles } from "@/lib/db/schema";
import { bookableDays } from "@/lib/domain/calendar";
import { addDays, todayIso } from "@/lib/domain/dates";
import { createBooking } from "@/lib/services/bookings";
import { recordConsent } from "@/lib/services/consents";
import { activeConversation, addMessage } from "@/lib/services/conversations";
import { createHandoff } from "@/lib/services/handoffs";
import { applyProfilePatch, deleteAccount, ensureProfile, profilePatchSchema, setKind, setProfileLocale } from "@/lib/services/profile";
import { createLead, recordSalesEvent, saveQualification } from "@/lib/services/sales";
import { consume } from "@/lib/services/usage";
import { saveImage } from "@/lib/storage";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { CENTRE, MODEL, makeUser, startTestDb, type TestDb } from "../helpers/db";

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => {
  await t.close();
});

const models = [
  { id: "seagull", name: "BYD Seagull" },
  { id: "atto-2-dm-i", name: "BYD Atto 2 DM-i" },
];
const vehicleOf = async (userId: string) => (await t.db.select().from(vehicles).where(eq(vehicles.userId, userId)))[0] ?? null;
const profileOf = async (userId: string) => (await t.db.select().from(profiles).where(eq(profiles.userId, userId)))[0];
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);

describe("profile changes", () => {
  it("saves an owner's details and car, matching the model to the catalogue", async () => {
    const owner = await makeUser(t.db, { kind: "owner" });
    const patch = profilePatchSchema.parse({ name: "Salma", city: "rabat", model: "Atto 2", plate: "12345-أ-6", km: 18_600, purchaseDate: "2025-10-12", lastServiceKm: 5000, insuranceEnd: "2027-01-15" });
    const saved = await applyProfilePatch(owner.subject, patch, models);
    expect(saved.sort()).toEqual(["city", "insuranceEnd", "km", "lastServiceKm", "model", "name", "plate", "purchaseDate"]);
    expect(await profileOf(owner.id)).toMatchObject({ name: "Salma", city: "rabat", kind: "owner", role: "customer" });
    expect((await t.db.select().from(user).where(eq(user.id, owner.id)))[0].name).toBe("Salma");
    expect(await vehicleOf(owner.id)).toMatchObject({ modelId: "atto-2-dm-i", modelLabel: null, plate: "12345-أ-6", km: 18_600, purchaseDate: "2025-10-12", lastServiceKm: 5000, insuranceEnd: "2027-01-15", techInspectionEnd: null });
  });

  it("updates one field without erasing the others, and keeps a single car per owner", async () => {
    const owner = await makeUser(t.db, { kind: "owner" });
    await applyProfilePatch(owner.subject, { model: "seagull", km: 1000, plate: "1-A-1" }, models);
    await applyProfilePatch(owner.subject, { km: 2500 }, models);
    expect(await t.db.select().from(vehicles).where(eq(vehicles.userId, owner.id))).toHaveLength(1);
    expect(await vehicleOf(owner.id)).toMatchObject({ modelId: "seagull", km: 2500, plate: "1-A-1" });
  });

  it("keeps a model outside the catalogue as free text", async () => {
    const owner = await makeUser(t.db, { kind: "owner" });
    await applyProfilePatch(owner.subject, { model: "Dolphin" }, models);
    expect(await vehicleOf(owner.id)).toMatchObject({ modelId: null, modelLabel: "Dolphin" });
  });

  it("ignores a purchase date in the future", async () => {
    const owner = await makeUser(t.db, { kind: "owner" });
    const saved = await applyProfilePatch(owner.subject, { km: 10, purchaseDate: addDays(todayIso(), 30) }, models);
    expect(saved).toEqual(["km"]);
    expect((await vehicleOf(owner.id))?.purchaseDate).toBeNull();
    expect(await applyProfilePatch(owner.subject, { purchaseDate: todayIso() }, models)).toEqual(["purchaseDate"]);
  });

  it("never stores car fields for a guest", async () => {
    const guest = await makeUser(t.db, { kind: "guest" });
    const saved = await applyProfilePatch(guest.subject, { name: "Youssef", model: "seagull", plate: "X", km: 5 }, models);
    expect(saved).toEqual(["name"]);
    expect(await vehicleOf(guest.id)).toBeNull();
    expect((await profileOf(guest.id)).name).toBe("Youssef");
  });

  it("only ever touches the person it is called for", async () => {
    const a = await makeUser(t.db, { kind: "owner", name: "A" });
    const b = await makeUser(t.db, { kind: "owner", name: "B" });
    await applyProfilePatch(b.subject, { km: 777 }, models);
    await applyProfilePatch(a.subject, { name: "A2", km: 1 }, models);
    expect((await profileOf(b.id)).name).toBe("B");
    expect((await vehicleOf(b.id))?.km).toBe(777);
  });

  it("switches between owner and guest, and remembers the language", async () => {
    const u = await makeUser(t.db, { kind: "guest" });
    await setKind(u.id, "owner");
    await setProfileLocale(u.id, "en");
    expect(await profileOf(u.id)).toMatchObject({ kind: "owner", locale: "en" });
    await setProfileLocale(u.id, "klingon");
    expect((await profileOf(u.id)).locale).toBe("en");
  });

  it("creates a profile once, without overwriting an existing one", async () => {
    const u = await makeUser(t.db, { kind: "owner", name: "Kept" });
    await ensureProfile(u.id, "fr");
    expect(await profileOf(u.id)).toMatchObject({ kind: "owner", name: "Kept", locale: "da" });
  });

  it("builds the signed-in person from the database, with a customer role by default", async () => {
    const owner = await makeUser(t.db, { kind: "owner", name: "Salma" });
    await applyProfilePatch(owner.subject, { model: "seagull", km: 42 }, models);
    await recordConsent({ userId: owner.id, type: "data_processing", granted: true, source: "signup", locale: "da", policyVersion: "2026-12" });
    const viewer = await loadViewer(owner.id, "+212611223344");
    expect(viewer).toMatchObject({ userId: owner.id, role: "customer", kind: "owner", name: "Salma", isDemo: false, locale: "da" });
    expect(viewer.vehicle).toMatchObject({ modelId: "seagull", km: 42 });
    expect(viewer.consents.data_processing.granted).toBe(true);
    expect(viewer.consents.marketing.granted).toBe(false);
  });
});

describe("deleting an account", () => {
  it("removes everything attached to the person and nothing of anyone else", async () => {
    const gone = await makeUser(t.db, { kind: "guest", marketing: true });
    const stays = await makeUser(t.db, { kind: "guest", marketing: true });
    const [day] = bookableDays(todayIso(), DEFAULT_SETTINGS.calendar.value);
    let slot = 0;
    for (const u of [gone, stays]) {
      await recordConsent({ userId: u.id, type: "marketing", granted: true, source: "signup", locale: "fr", policyVersion: "2026-12" });
      await createBooking(u.subject, { type: "test", modelId: MODEL, placeId: CENTRE, date: day, time: DEFAULT_SETTINGS.calendar.value.slots[slot++] }, "app");
      await recordSalesEvent(u.subject, "cmp");
      await saveQualification(u.subject, { budgetMad: 200_000 });
      await createLead(u.subject, { kind: "price", modelId: MODEL, payload: {}, source: "app" });
      const conversationId = (await activeConversation(u.id, "fr"))!;
      await addMessage({ conversationId, role: "user", text: "Bonjour" });
      await createHandoff({ userId: u.id, conversationId, department: "sales", summaryFr: "Demande de prix.", openedBy: "fahim" });
      expect(await saveImage(u.id, "trade_in", JPEG)).toHaveProperty("id");
      await consume(u.id, "chat_messages", 1, 100);
    }
    await applyProfilePatch({ userId: gone.id, kind: "owner" }, { km: 5 }, models);

    const rowsFor = async (id: string) => ({
      user: (await t.db.select().from(user).where(eq(user.id, id))).length,
      profiles: (await t.db.select().from(profiles).where(eq(profiles.userId, id))).length,
      vehicles: (await t.db.select().from(vehicles).where(eq(vehicles.userId, id))).length,
      consents: (await t.db.select().from(consents).where(eq(consents.userId, id))).length,
      bookings: (await t.db.select().from(bookings).where(eq(bookings.userId, id))).length,
      salesEvents: (await t.db.select().from(salesEvents).where(eq(salesEvents.userId, id))).length,
      leadQualifications: (await t.db.select().from(leadQualifications).where(eq(leadQualifications.userId, id))).length,
      leads: (await t.db.select().from(leads).where(eq(leads.userId, id))).length,
      conversations: (await t.db.select().from(conversations).where(eq(conversations.userId, id))).length,
      handoffs: (await t.db.select().from(handoffs).where(eq(handoffs.userId, id))).length,
      files: (await t.db.select().from(files).where(eq(files.userId, id))).length,
      usageDaily: (await t.db.select().from(usageDaily).where(eq(usageDaily.userId, id))).length,
    });
    const before = await rowsFor(gone.id);
    expect(Object.values(before).every((n) => n > 0), JSON.stringify(before)).toBe(true);
    const others = await rowsFor(stays.id);

    await deleteAccount(gone.id);

    const after = await rowsFor(gone.id);
    expect(Object.values(after).every((n) => n === 0), JSON.stringify(after)).toBe(true);
    // the other person's data is exactly as it was
    expect(await rowsFor(stays.id)).toEqual(others);
    expect(await t.db.select().from(messages)).toHaveLength(1);
    // the slot the deleted person held is free again
    const again = await makeUser(t.db, { kind: "guest" });
    await expect(createBooking(again.subject, { type: "visit", placeId: CENTRE, date: day, time: DEFAULT_SETTINGS.calendar.value.slots[0] }, "app")).resolves.toHaveProperty("id");
  });
});
