/**
 * Seeds the database: real catalogue data (models, showrooms, chargers), default settings,
 * and the demo accounts with a believable history.
 *
 *   pnpm seed            idempotent: refreshes the catalogue and re-creates the demo data
 *   pnpm seed --reset-settings   also puts every setting back to its documented default
 *
 * Only people, bookings, conversations and leads are fictional. Demo dates are relative to
 * the day the seed runs, so re-run it before a demo to keep them fresh.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { eq, inArray, like, notInArray, sql } from "drizzle-orm";
import chargers from "../data/chargers.json";
import models from "../data/models.json";
import showrooms from "../data/showrooms.json";
import { closeDb, getDb } from "../lib/db";
import * as s from "../lib/db/schema";
import { bookableDays } from "../lib/domain/calendar";
import { addDays, todayIso } from "../lib/domain/dates";
import { getMessages } from "../lib/i18n";
import type { Locale } from "../lib/i18n/config";
import { DEFAULT_SETTINGS, SETTING_KEYS } from "../lib/settings";

const resetSettings = process.argv.includes("--reset-settings");
const today = todayIso();
const daysAgo = (n: number, hour = 10) => new Date(Date.now() - n * 86_400_000 + (hour - 12) * 3_600_000);

export const DEMO = {
  owner: { id: "demo-salma", phone: "+212611223344" },
  guest: { id: "demo-youssef", phone: "+212699887766" },
  staff: { id: "demo-staff", phone: "+212600000010" },
} as const;

async function seedCatalogue() {
  const db = getDb();
  for (const m of models) {
    const row = {
      id: m.id,
      name: m.name,
      powertrain: m.powertrain as s.Powertrain,
      bodyClass: m.bodyClass,
      shape: m.shape,
      priceFromMad: m.priceFromMad,
      trims: m.trims,
      specs: m.specs as s.ModelSpecs,
      specSource: m.specSource,
      specNotes: m.specNotes,
      highlight: m.highlight,
      sort: m.sort,
      active: true,
      sourceUrl: m.sourceUrl,
      verifiedAt: m.verifiedAt,
    };
    // The catalogue's own photo is applied; a model without one keeps whatever photo was set in the database.
    const photo = m.imageUrl ? { imageUrl: m.imageUrl } : {};
    await db.insert(s.carModels).values({ ...row, ...photo }).onConflictDoUpdate({ target: s.carModels.id, set: { ...row, ...photo } });
  }
  await db.update(s.carModels).set({ active: false }).where(notInArray(s.carModels.id, models.map((m) => m.id)));

  const all = [
    ...showrooms.map((p) => ({
      id: p.id,
      type: "showroom" as const,
      name: p.name,
      address: p.address,
      city: p.city,
      lat: p.lat,
      lng: p.lng,
      approx: p.approx,
      phone: p.phone,
      hours: p.hours,
      services: p.services as Array<"service" | "visit" | "test">,
      charger: null,
      mapsQuery: p.mapsUrl,
      source: p.source,
      sourceUrl: p.sourceUrl,
      verifiedAt: p.verifiedAt,
      active: true,
    })),
    ...chargers.map((p) => ({
      id: p.id,
      type: "charger" as const,
      name: p.name,
      address: p.address,
      city: p.city,
      lat: p.lat,
      lng: p.lng,
      approx: p.approx,
      phone: null,
      hours: null,
      services: [] as Array<"service" | "visit" | "test">,
      charger: p.charger as s.ChargerInfo,
      mapsQuery: null,
      source: p.source,
      sourceUrl: p.sourceUrl,
      verifiedAt: p.verifiedAt,
      active: true,
    })),
  ];
  for (let i = 0; i < all.length; i += 25) {
    await db
      .insert(s.places)
      .values(all.slice(i, i + 25))
      .onConflictDoUpdate({
        target: s.places.id,
        set: Object.fromEntries(
          ["type", "name", "address", "city", "lat", "lng", "approx", "phone", "hours", "services", "charger", "maps_query", "source", "source_url", "verified_at", "active"].map((c) => [
            c.replace(/_([a-z])/g, (_, x: string) => x.toUpperCase()),
            sql.raw(`excluded.${c}`),
          ]),
        ),
      });
  }
  await db.update(s.places).set({ active: false }).where(notInArray(s.places.id, all.map((p) => p.id)));
  console.log(`catalogue: ${models.length} models, ${showrooms.length} showrooms, ${chargers.length} chargers`);
}

async function seedSettings() {
  const db = getDb();
  for (const key of SETTING_KEYS) {
    const d = DEFAULT_SETTINGS[key];
    const row = { key, value: d.value as unknown, isPlaceholder: d.placeholder, note: d.note, updatedAt: new Date() };
    if (resetSettings) await db.insert(s.settings).values(row).onConflictDoUpdate({ target: s.settings.key, set: row });
    else await db.insert(s.settings).values(row).onConflictDoNothing();
  }
  console.log(`settings: ${SETTING_KEYS.length} keys ${resetSettings ? "reset to defaults" : "present (existing values kept)"}`);
}

type Person = {
  id: string;
  phone: string;
  name: string;
  city: string;
  kind: s.UserKind | null;
  role?: s.UserRole;
  joinedDaysAgo: number;
  consents: s.ConsentType[];
  locale?: Locale;
  title?: string;
  about?: string;
};

async function addPerson(p: Person) {
  const db = getDb();
  const created = daysAgo(p.joinedDaysAgo);
  await db.insert(s.user).values({ id: p.id, name: p.name, email: `${p.phone.replace(/\D/g, "")}@phone.fahim.invalid`, phoneNumber: p.phone, phoneNumberVerified: true, createdAt: created, updatedAt: created });
  await db.insert(s.profiles).values({ userId: p.id, role: p.role ?? "customer", kind: p.kind, name: p.name, city: p.city, locale: p.locale ?? "da", title: p.title ?? null, about: p.about ?? null, isDemo: true, createdAt: created, updatedAt: created });
  const locale = p.locale ?? "da";
  const m = getMessages(locale);
  const wording: Record<s.ConsentType, string> = { data_processing: m.consent, marketing: m.offersOpt, whatsapp: m.waOpt };
  for (const type of p.consents) {
    await db.insert(s.consents).values({ userId: p.id, type, granted: true, source: "seed", policyVersion: DEFAULT_SETTINGS.consent.value.policyVersion, locale, wording: wording[type], createdAt: created });
  }
}

async function addEvents(userId: string, events: Array<[number, s.SalesEventType, string | null]>) {
  await getDb()
    .insert(s.salesEvents)
    .values(events.map(([ago, type, modelId], i) => ({ userId, type, modelId, createdAt: new Date(daysAgo(ago).getTime() + i * 60_000) })));
}

async function addChat(userId: string, locale: Locale, startedDaysAgo: number, lines: Array<{ role: s.MessageRole; text: string; parts?: s.MessagePart[] }>) {
  const db = getDb();
  const start = daysAgo(startedDaysAgo, 19);
  const [conv] = await db.insert(s.conversations).values({ userId, locale, startedAt: start, lastMessageAt: new Date(start.getTime() + lines.length * 40_000) }).returning({ id: s.conversations.id });
  await db.insert(s.messages).values(lines.map((l, i) => ({ conversationId: conv.id, role: l.role, text: l.text, parts: l.parts ?? [], createdAt: new Date(start.getTime() + i * 40_000) })));
  return conv.id;
}

async function seedDemo() {
  const db = getDb();
  // Demo data is rebuilt from scratch each time (cascades remove everything attached to these accounts).
  const old = await db.select({ id: s.profiles.userId }).from(s.profiles).where(eq(s.profiles.isDemo, true));
  if (old.length) await db.delete(s.user).where(inArray(s.user.id, old.map((o) => o.id)));

  const rules = DEFAULT_SETTINGS.calendar.value;
  const days = bookableDays(today, rules);

  /* ── Salma, BYD owner ── */
  await addPerson({ id: DEMO.owner.id, phone: DEMO.owner.phone, name: "Salma", city: "casa", kind: "owner", joinedDaysAgo: 400, consents: ["data_processing", "whatsapp"] });
  const [car] = await db
    .insert(s.vehicles)
    .values({
      userId: DEMO.owner.id,
      modelId: "seagull",
      plate: "12345-أ-6",
      km: 18_600,
      purchaseDate: addDays(today, -400),
      lastServiceKm: 5_000,
      insuranceEnd: addDays(today, 21),
      techInspectionEnd: addDays(today, 300),
      vignetteEnd: addDays(today, -5),
    })
    .returning({ id: s.vehicles.id });
  await db.insert(s.serviceHistory).values([
    { vehicleId: car.id, date: addDays(today, -300), km: 5_000, city: "casa", label: { ar: "الصيانة الدورية الأولى", fr: "Premier entretien périodique", en: "First scheduled service" } },
    { vehicleId: car.id, date: addDays(today, -200), km: 9_800, city: "casa", label: { ar: "فحص عام وتحديث البرنامج", fr: "Contrôle général et mise à jour logicielle", en: "General check and software update" } },
    { vehicleId: car.id, date: addDays(today, -90), km: 14_200, city: "casa", label: { ar: "تبديل العجلات الأمامية", fr: "Remplacement des pneus avant", en: "Front tyres replaced" } },
  ]);
  await db.insert(s.bookings).values({ userId: DEMO.owner.id, type: "service", placeId: "casablanca-bahmad", date: days[2], time: "10:00", source: "seed", createdAt: daysAgo(2) });
  const stepId = "5c1f0f0e-8a54-4a0b-9d6c-1f3c2b7a9e01";
  await addChat(DEMO.owner.id, "da", 12, [
    { role: "user", text: "السلام فهيم، شعلات ليا واحد الضو صفر ف الطابلو، بحال شي عجلة فيها علامة تعجب" },
    { role: "assistant", text: "وعليكم السلام سلمى. هاد الضو غالبا ديال الضغط ديال البنوات، يعني شي عجلة ناقصها الريح. ماشي خطير دابا، ولكن ماتخليهاش بزاف. واش كتحسي بالطوموبيل كتجبد لشي جهة؟" },
    { role: "user", text: "لا، كتمشي عادي" },
    {
      role: "assistant",
      text: "مزيان، هادي علامة زوينة. نبداو بأول حاجة ساهلة.",
      parts: [{ type: "step", id: stepId, title: "ضو الضغط ديال البنوات", step: 1, total: 3, instruction: "وقفي ف شي محطة ديال ليصانص وقادي الريح ف الربعة ديال البنوات على حساب الرقم اللي مكتوب ف الباب ديال الشيفور، ومن بعد سوقي شي 5 دقايق.", answer: "fixed" }],
    },
    { role: "user", text: "درت المرحلة 1: الحمد لله زبطات." },
    { role: "assistant", text: "بالصحة والراحة! الضو طفى حيت الضغط رجع هو هاداك. إلا رجع شعل ف هاد اليامات، غادي يكون شي تقب صغير، وديك الساعة نحجز ليك رونديفو ف الكاراج." },
  ]);
  await addChat(DEMO.owner.id, "da", 2, [
    { role: "user", text: "بغيت نحجز الصيانة ف أقرب وقت" },
    { role: "assistant", text: `واخا سلمى. حجزت ليك رونديفو ديال الصيانة ف BYD الدار البيضاء باحماد، نهار ${new Intl.DateTimeFormat("ar-MA-u-nu-latn", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${days[2]}T12:00:00Z`))} مع 10:00. جيبي معاك غير الكارط كريز، والقهوة علينا.`, parts: [] },
  ]);

  /* ── Youssef, guest ── */
  await addPerson({ id: DEMO.guest.id, phone: DEMO.guest.phone, name: "Youssef", city: "casa", kind: "guest", joinedDaysAgo: 6, consents: ["data_processing", "marketing", "whatsapp"] });
  await db.insert(s.leadQualifications).values({ userId: DEMO.guest.id, budgetMad: 280_000, timeline: "1-3m", payment: "finance", models: ["atto-2-dm-i"], currentCar: "Dacia Logan 2017", usage: "famille, ville", updatedAt: daysAgo(3) });
  await addEvents(DEMO.guest.id, [
    [6, "open", null],
    [6, "view", "seagull"],
    [6, "view", "atto-2-dm-i"],
    [3, "open", null],
    [3, "cmp", "atto-2-dm-i"],
    [3, "fin", "atto-2-dm-i"],
    [1, "open", null],
  ]);
  await addChat(DEMO.guest.id, "da", 3, [
    { role: "user", text: "سلام، عندي داسيا لوگان 2017 وبغيت نبدلها بشي BYD للعائلة، غالبا بالكريدي" },
    { role: "assistant", text: "مرحبا يوسف! للعائلة وف المدينة، Atto 2 DM-i مزيانة بزاف: SUV هيبريد كتشارجا، كتبدا من 259,900 درهم. وإلا بغيتي كهربائية 100% وصغيرة، كاينة Seagull من 199,900 درهم. شحال الميزانية اللي ف بالك تقريبا؟" },
    { role: "user", text: "تقريبا 280 ألف درهم، ومن هنا شهرين ولا تلاتة" },
    { role: "assistant", text: "مزيان، بهاد الميزانية Atto 2 DM-i داخلة مرتاحة. تقدر تجرب الحاسبة ديال التمويل ف الصفحة الرئيسية باش تشوف الشهرية، وإلا بغيتي نحجز ليك تجربة قيادة باش تحكم بيديك ماشي غير بعينيك." },
  ]);

  /* ── The brand director's own demo account: the sales view, and the owner's app with a car to try everything ──
     Who she is comes from the press (docs/sources.md): nothing private. The car and its history are fictional, like every demo account's. */
  await addPerson({
    id: DEMO.staff.id,
    phone: DEMO.staff.phone,
    name: "Sanaâ Zagouri",
    city: "casa",
    kind: "owner",
    role: "staff",
    joinedDaysAgo: 365,
    consents: ["data_processing"],
    locale: "fr",
    title: "Directrice de la marque BYD Maroc · Auto Nejma",
    about:
      "Sanaâ Zagouri has led the BYD brand in Morocco at Auto Nejma, BYD's exclusive importer and distributor, since 1 December 2025. She is an engineer, a graduate of the École Mohammadia d'Ingénieurs. She joined the Auto Hall group in 2008 (spare parts manager, head of after-sales, then sales and marketing director for Ford Morocco) and from April 2021 led the launch of Autocaz, Auto Hall's used-car label, which she built on a digital customer journey, including its virtual assistant Loccazia. Her mission at BYD Morocco: strengthen the distribution network, accelerate sales, and bring the group's other brands, Denza and Fangchengbao, to Morocco. She is discovering Fahim through this demo account: its car, bookings and prospects are demo data.",
  });
  const [directorCar] = await db
    .insert(s.vehicles)
    .values({ userId: DEMO.staff.id, modelId: "sealion-7", plate: "2025-أ-1", km: 12_400, purchaseDate: addDays(today, -365), lastServiceKm: 0, insuranceEnd: addDays(today, 45), techInspectionEnd: addDays(today, 730), vignetteEnd: addDays(today, 60) })
    .returning({ id: s.vehicles.id });
  await db.insert(s.serviceHistory).values([{ vehicleId: directorCar.id, date: addDays(today, -350), km: 150, city: "casa", label: { ar: "تسليم السيارة وشرح التشغيل", fr: "Livraison et prise en main", en: "Delivery and handover" } }]);

  /* ── Other fictional customers: they fill the calendar and the sales team's list ── */
  const others: Array<Person & { events?: Array<[number, s.SalesEventType, string | null]>; qual?: Partial<typeof s.leadQualifications.$inferInsert> }> = [
    {
      id: "demo-karim", phone: "+212600000011", name: "Karim Bennani", city: "rabat", kind: "guest", joinedDaysAgo: 14, consents: ["data_processing", "marketing", "whatsapp"], locale: "fr",
      events: [[14, "open", null], [14, "view", "sealion-7"], [10, "view", "seal"], [10, "cmp", "sealion-7"], [8, "open", null], [8, "fin", "sealion-7"], [4, "open", null], [2, "open", null]],
      qual: { budgetMad: 520_000, timeline: "now", payment: "finance", models: ["sealion-7"], currentCar: "Volkswagen Tiguan 2019", usage: "longs trajets, famille" },
    },
    {
      id: "demo-nadia", phone: "+212600000012", name: "Nadia El Idrissi", city: "marrakech", kind: "guest", joinedDaysAgo: 3, consents: ["data_processing", "marketing"], locale: "fr",
      events: [[3, "open", null], [3, "view", "seagull"]],
    },
    {
      id: "demo-omar", phone: "+212600000013", name: "Omar Tazi", city: "tanger", kind: "guest", joinedDaysAgo: 9, consents: ["data_processing", "marketing", "whatsapp"], locale: "da",
      events: [[9, "open", null], [9, "view", "sealion-5-dm-i"], [9, "view", "seal-u-dm-i"], [5, "open", null], [5, "cmp", "sealion-5-dm-i"]],
      qual: { budgetMad: 300_000, timeline: "3-6m", payment: "cash", models: ["sealion-5-dm-i"], currentCar: "Hyundai Tucson 2016", usage: "ville, week-ends" },
    },
    { id: "demo-hajar", phone: "+212600000014", name: "Hajar Amrani", city: "casa", kind: "owner", joinedDaysAgo: 210, consents: ["data_processing", "whatsapp"] },
    { id: "demo-mehdi", phone: "+212600000015", name: "Mehdi Chraibi", city: "agadir", kind: "owner", joinedDaysAgo: 150, consents: ["data_processing"] },
    { id: "demo-imane", phone: "+212600000016", name: "Imane Berrada", city: "fes", kind: "guest", joinedDaysAgo: 20, consents: ["data_processing"] },
  ];
  for (const o of others) {
    await addPerson(o);
    if (o.qual) await db.insert(s.leadQualifications).values({ userId: o.id, models: [], ...o.qual, updatedAt: daysAgo(2) });
    if (o.events) await addEvents(o.id, o.events);
  }
  await db.insert(s.vehicles).values([
    { userId: "demo-hajar", modelId: "atto-3", plate: "48211-ب-1", km: 22_400, purchaseDate: addDays(today, -520), lastServiceKm: 15_000 },
    { userId: "demo-mehdi", modelId: "seal-u-dm-i", plate: "7731-د-33", km: 9_100, purchaseDate: addDays(today, -240), lastServiceKm: 0 },
  ]);

  // Karim: a hot prospect with real requests behind the score.
  await db.insert(s.bookings).values({ userId: "demo-karim", type: "test", modelId: "sealion-7", placeId: "rabat", date: days[1], time: "11:00", source: "seed", createdAt: daysAgo(2) });
  await addEvents("demo-karim", [[2, "test", "sealion-7"], [2, "finSend", "sealion-7"]]);
  await db.insert(s.leads).values([
    { userId: "demo-karim", kind: "finance", modelId: "sealion-7", department: "sales", payload: { downPct: 30, months: 60, ratePct: null, priceMad: 489_900 }, scoreAtCreation: 82, source: "seed", createdAt: daysAgo(2) },
    { userId: "demo-omar", kind: "trade_in", modelId: "sealion-5-dm-i", department: "sales", payload: { car: "Hyundai Tucson", year: 2016, km: 148_000, photoIds: [] }, scoreAtCreation: 38, source: "seed", createdAt: daysAgo(5) },
  ]);
  await addEvents("demo-omar", [[5, "trade", "sealion-5-dm-i"]]);
  await db.insert(s.handoffs).values({
    userId: "demo-hajar",
    department: "service",
    summaryFr: "Cliente propriétaire d'une Atto 3 (22 400 km) : message « vérifier le système de charge » apparu deux fois sur borne publique AC. Redémarrage et changement de câble essayés sans succès. Souhaite un rendez-vous atelier.",
    openedBy: "seed",
    channel: "callback",
    status: "requested",
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  });

  // Slots already taken by other customers, so availability looks like a working week.
  const filler = ["demo-hajar", "demo-mehdi", "demo-imane", "demo-nadia", "demo-omar"];
  const busy: Array<typeof s.bookings.$inferInsert> = [];
  let k = 0;
  for (const place of showrooms) {
    for (const [di, date] of days.entries()) {
      for (const [si, time] of rules.slots.entries()) {
        // Deterministic pattern: busier on the first days and in the morning.
        const score = (place.id.length * 7 + di * 13 + si * 5) % 10;
        if (score >= (di < 2 ? 5 : 3)) continue;
        if (place.id === "casablanca-bahmad" && date === days[2] && time === "10:00") continue; // Salma's slot
        if (place.id === "rabat" && date === days[1] && time === "11:00") continue; // Karim's slot
        const type: s.BookingType = place.services.includes("service") && (k % 3 !== 0 || !place.services.includes("test")) ? "service" : "test";
        busy.push({ userId: filler[k % filler.length], type, modelId: type === "test" ? models[k % models.length].id : null, placeId: place.id, date, time, source: "seed", createdAt: daysAgo(1 + (k % 5)) });
        k++;
      }
    }
  }
  for (let i = 0; i < busy.length; i += 50) await db.insert(s.bookings).values(busy.slice(i, i + 50));
  // A closed morning, as a real workshop calendar would have.
  await db.delete(s.calendarBlocks);
  await db.insert(s.calendarBlocks).values({ placeId: "casablanca-lissasfa", date: days[0], time: null, reason: "Inventaire atelier (exemple)" });

  console.log(`demo: Salma (owner), Youssef (guest), Sanaâ Zagouri (brand director: sales view and owner app), ${others.length} other fictional customers, ${busy.length + 2} bookings`);
}

/** Accounts left behind by interrupted test runs. The automated tests only ever use 06 99 0x xx xx. */
async function removeTestAccounts() {
  const db = getDb();
  const gone = await db.delete(s.user).where(like(s.user.phoneNumber, "+2126990%")).returning({ id: s.user.id });
  await db.delete(s.otpSends).where(like(s.otpSends.phone, "+2126990%"));
  if (gone.length) console.log(`tests: removed ${gone.length} leftover test account(s)`);
}

async function main() {
  await seedCatalogue();
  await seedSettings();
  await seedDemo();
  await removeTestAccounts();
  await closeDb();
  console.log("seed complete");
}

main().catch(async (err) => {
  console.error(err);
  await closeDb();
  process.exit(1);
});
