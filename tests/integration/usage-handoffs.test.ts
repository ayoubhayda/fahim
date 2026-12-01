import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { handoffs, messages, usageDaily } from "@/lib/db/schema";
import { todayIso } from "@/lib/domain/dates";
import { activeConversation, addMessage, answerStep, archiveConversations, listMessages } from "@/lib/services/conversations";
import { createHandoff, DEPARTMENT_FR, getHandoff, latestOpenHandoff, markHandoff, staffMessage, whatsappLink } from "@/lib/services/handoffs";
import { consume } from "@/lib/services/usage";
import { ownedImageIds, readImage, saveImage, sniffImage } from "@/lib/storage";
import { makeUser, startTestDb, type TestDb } from "../helpers/db";

let t: TestDb;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => {
  await t.close();
});

describe("daily quotas", () => {
  it("allows use up to the limit and refuses beyond it", async () => {
    const u = await makeUser(t.db);
    expect(await consume(u.id, "chat_messages", 1, 3)).toBe(true);
    expect(await consume(u.id, "chat_messages", 1, 3)).toBe(true);
    expect(await consume(u.id, "chat_messages", 1, 3)).toBe(true);
    expect(await consume(u.id, "chat_messages", 1, 3)).toBe(false);
    expect(await consume(u.id, "chat_messages", 1, 3)).toBe(false);
  });

  it("counts each kind of use and each person separately", async () => {
    const a = await makeUser(t.db);
    const b = await makeUser(t.db);
    expect(await consume(a.id, "tts_chars", 500, 600)).toBe(true);
    expect(await consume(a.id, "tts_chars", 200, 600)).toBe(false);
    expect(await consume(a.id, "stt_requests", 1, 1)).toBe(true);
    expect(await consume(a.id, "images", 3, 3)).toBe(true);
    expect(await consume(a.id, "uploads", 1, 1)).toBe(true);
    expect(await consume(b.id, "tts_chars", 500, 600)).toBe(true);
    const [row] = await t.db.select().from(usageDaily).where(eq(usageDaily.userId, a.id));
    expect(row).toMatchObject({ day: todayIso(), ttsChars: 700, sttRequests: 1, images: 3, uploads: 1, chatMessages: 0 });
  });

  it("cannot be slipped past with simultaneous requests", async () => {
    const u = await makeUser(t.db);
    const results = await Promise.all(Array.from({ length: 12 }, () => consume(u.id, "chat_messages", 1, 5)));
    expect(results.filter(Boolean)).toHaveLength(5);
  });
});

describe("handing over to a person", () => {
  it("stores Fahim's French summary for the person it concerns", async () => {
    const u = await makeUser(t.db, { kind: "owner" });
    const conversationId = (await activeConversation(u.id, "da"))!;
    const summary = "Cliente propriétaire d'une Seagull (18 600 km) : voyant de pression des pneus allumé après regonflage. Souhaite un rendez-vous atelier.";
    const id = await createHandoff({ userId: u.id, conversationId, department: "service", summaryFr: summary, openedBy: "fahim" });
    expect(await getHandoff(u.id, id)).toMatchObject({ id, userId: u.id, conversationId, department: "service", summaryFr: summary, openedBy: "fahim", status: "open", channel: null });
    expect((await latestOpenHandoff(u.id))?.id).toBe(id);
  });

  it("cannot be read or changed by someone else", async () => {
    const a = await makeUser(t.db);
    const b = await makeUser(t.db);
    const id = await createHandoff({ userId: a.id, conversationId: null, department: "sales", summaryFr: "Demande de prix Atto 2.", openedBy: "user" });
    expect(await getHandoff(b.id, id)).toBeNull();
    expect(await latestOpenHandoff(b.id)).toBeNull();
    expect(await markHandoff(b.id, id, "care", "whatsapp")).toBe(false);
    expect(await getHandoff(a.id, id)).toMatchObject({ department: "sales", status: "open" });
  });

  it("records the department and channel the person finally used", async () => {
    const u = await makeUser(t.db);
    const id = await createHandoff({ userId: u.id, conversationId: null, department: null, summaryFr: "Souhaite être rappelé.", openedBy: "user" });
    expect(await markHandoff(u.id, id, "care", "whatsapp")).toBe(true);
    expect(await getHandoff(u.id, id)).toMatchObject({ department: "care", channel: "whatsapp", status: "requested" });
    expect(await latestOpenHandoff(u.id)).toBeNull();
  });

  it("bounds the length of a summary", async () => {
    const u = await makeUser(t.db);
    const id = await createHandoff({ userId: u.id, conversationId: null, department: "care", summaryFr: "x".repeat(5000), openedBy: "fahim" });
    const [row] = await t.db.select().from(handoffs).where(eq(handoffs.id, id));
    expect(row.summaryFr).toHaveLength(1200);
  });

  it("writes the staff message in French, with the customer, the car and the summary", () => {
    const text = staffMessage(
      { name: "Salma", phone: "+212611223344", city: "casa", kind: "owner", vehicle: { id: "v", modelId: "seagull", modelLabel: null, plate: "12345-أ-6", km: 18_600, purchaseDate: null, lastServiceKm: null, insuranceEnd: null, techInspectionEnd: null, vignetteEnd: null } },
      "assist",
      "Fumée sous le capot, véhicule à l'arrêt sur l'A1.",
      "Seagull",
    );
    expect(text.split("\n")).toEqual([
      "Bonjour, je vous contacte depuis l'application Fahim (BYD Maroc) — Assistance routière.",
      "Client : Salma · 06 11 22 33 44 · Casablanca (propriétaire BYD)",
      expect.stringMatching(/^Véhicule : BYD Seagull · 12345-أ-6 · 18.600 km$/),
      "Résumé (Fahim) : Fumée sous le capot, véhicule à l'arrêt sur l'A1.",
    ]);
    expect(Object.values(DEPARTMENT_FR)).toEqual(["Après-vente", "Commercial", "Assistance routière", "Service client"]);
    const guest = staffMessage({ name: "Youssef", phone: null, city: null, kind: "guest", vehicle: null }, "sales", "Demande de prix.");
    expect(guest).toContain("Client : Youssef (visiteur)");
    expect(guest).not.toContain("Véhicule");
  });

  it("builds a WhatsApp link that carries the whole message", () => {
    const link = whatsappLink("+212 801-010010", "Bonjour & merci\nligne 2");
    expect(link).toBe("https://wa.me/212801010010?text=Bonjour%20%26%20merci%0Aligne%202");
  });
});

describe("conversations", () => {
  it("keeps one open conversation per person, and archives instead of deleting", async () => {
    const u = await makeUser(t.db);
    expect(await activeConversation(u.id, "fr", false)).toBeNull();
    const first = (await activeConversation(u.id, "fr"))!;
    expect(await activeConversation(u.id, "fr")).toBe(first);
    await addMessage({ conversationId: first, role: "user", text: "Bonjour", via: "voice" });
    await addMessage({ conversationId: first, role: "assistant", text: "Bonjour !" });
    expect((await listMessages(first)).map((m) => [m.role, m.text, m.via])).toEqual([
      ["user", "Bonjour", "voice"],
      ["assistant", "Bonjour !", "text"],
    ]);
    await archiveConversations(u.id);
    const second = (await activeConversation(u.id, "fr"))!;
    expect(second).not.toBe(first);
    expect(await listMessages(first)).toHaveLength(2);
  });

  it("lets a troubleshooting step be answered once, by its owner only", async () => {
    const a = await makeUser(t.db);
    const b = await makeUser(t.db);
    const conversationId = (await activeConversation(a.id, "fr"))!;
    const messageId = await addMessage({ conversationId, role: "assistant", text: "", parts: [{ type: "step", id: "s1", title: "Pression des pneus", step: 1, total: 3, instruction: "Vérifiez la pression." }] });
    expect(await answerStep(b.id, conversationId, "s1", "fixed")).toBe(false);
    expect(await answerStep(a.id, conversationId, "nope", "fixed")).toBe(false);
    expect(await answerStep(a.id, conversationId, "s1", "not_fixed")).toBe(true);
    expect(await answerStep(a.id, conversationId, "s1", "fixed")).toBe(false);
    const [row] = await t.db.select().from(messages).where(eq(messages.id, messageId));
    expect(row.parts[0]).toMatchObject({ type: "step", id: "s1", answer: "not_fixed" });
  });
});

describe("photos", () => {
  const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 2, 3]);
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);

  it("trusts the bytes, not the label", () => {
    expect(sniffImage(JPEG)).toBe("image/jpeg");
    expect(sniffImage(PNG)).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("RIFF0000WEBPVP8 "))).toBe("image/webp");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("%PDF-1.7 not an image"))).toBeNull();
  });

  it("stores a photo privately and returns the same bytes to its owner", async () => {
    const u = await makeUser(t.db);
    const saved = await saveImage(u.id, "chat", JPEG);
    if ("error" in saved) throw new Error(saved.error);
    expect(saved.mime).toBe("image/jpeg");
    const back = await readImage(saved.id, u.id);
    expect(back?.userId).toBe(u.id);
    expect(Array.from(back!.bytes)).toEqual(Array.from(JPEG));
  });

  it("refuses files that are not images, are empty or are too large", async () => {
    const u = await makeUser(t.db);
    expect(await saveImage(u.id, "chat", new TextEncoder().encode("<html><script>alert(1)</script></html>"))).toEqual({ error: "type" });
    expect(await saveImage(u.id, "chat", new Uint8Array(0))).toEqual({ error: "size" });
    const big = new Uint8Array(4 * 1024 * 1024 + 1);
    big.set(JPEG);
    expect(await saveImage(u.id, "chat", big)).toEqual({ error: "size" });
  });

  it("never lets someone attach or read another person's photo", async () => {
    const a = await makeUser(t.db);
    const b = await makeUser(t.db);
    const mine = await saveImage(a.id, "trade_in", PNG);
    const theirs = await saveImage(b.id, "chat", JPEG);
    if ("error" in mine || "error" in theirs) throw new Error("upload failed");
    expect(await ownedImageIds(a.id, [mine.id, theirs.id, "not-an-id", "00000000-0000-0000-0000-000000000000"])).toEqual([mine.id]);
    expect(await readImage(theirs.id, a.id)).toBeNull();
    expect(await readImage("../../etc/passwd", a.id)).toBeNull();
    expect(await ownedImageIds(a.id, [])).toEqual([]);
  });
});
