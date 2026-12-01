import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { Localized } from "@/lib/i18n/config";

const bytea = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType() {
    return "bytea";
  },
});

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/* ───────────────────────── Auth (Better Auth) ───────────────────────── */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  phoneNumber: text("phone_number").unique(),
  phoneNumberVerified: boolean("phone_number_verified"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: ts("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* ───────────────────────── People ───────────────────────── */

export type UserKind = "owner" | "guest";
export type UserRole = "customer" | "staff";

/** App profile. `kind` stays null until the person has chosen owner/guest and given consent. */
export const profiles = pgTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  role: text("role").$type<UserRole>().notNull().default("customer"),
  kind: text("kind").$type<UserKind>(),
  name: text("name"),
  city: text("city"),
  locale: text("locale").notNull().default("da"),
  /** Job title, shown under the name (set by Auto Nejma for its own people, never by customers). */
  title: text("title"),
  /** What Auto Nejma wants Fahim to know about this person, in English. Never shown on screen. */
  about: text("about"),
  /** Seeded demo account (owner, guest, fictional customers). */
  isDemo: boolean("is_demo").notNull().default(false),
  /** Demo staff only ever see demo prospects. */
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    modelId: text("model_id"),
    /** Free text when the car is not in the catalogue. */
    modelLabel: text("model_label"),
    plate: text("plate"),
    km: integer("km"),
    purchaseDate: date("purchase_date", { mode: "string" }),
    lastServiceKm: integer("last_service_km"),
    insuranceEnd: date("insurance_end", { mode: "string" }),
    techInspectionEnd: date("tech_inspection_end", { mode: "string" }),
    vignetteEnd: date("vignette_end", { mode: "string" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("vehicles_user_idx").on(t.userId)],
);

export const serviceHistory = pgTable(
  "service_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    km: integer("km").notNull(),
    city: text("city"),
    label: jsonb("label").$type<Localized>().notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("service_history_vehicle_idx").on(t.vehicleId)],
);

/* ───────────────────────── Consents (loi 09-08) ───────────────────────── */

export type ConsentType = "data_processing" | "marketing" | "whatsapp";
export type ConsentSource = "signup" | "profile" | "seed";

/**
 * Append-only journal: one row per decision, never updated or deleted while the account exists.
 * The current state of a consent is its most recent row.
 */
export const consents = pgTable(
  "consents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").$type<ConsentType>().notNull(),
    granted: boolean("granted").notNull(),
    source: text("source").$type<ConsentSource>().notNull(),
    /** Version of the wording the person saw. */
    policyVersion: text("policy_version").notNull(),
    locale: text("locale").notNull(),
    /** Exact text shown, for traceability. */
    wording: text("wording").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("consents_user_idx").on(t.userId, t.type, t.createdAt)],
);

/* ───────────────────────── Catalogue (real-world data) ───────────────────────── */

export type Powertrain = "EV" | "DM-i" | "DM-p";
export type ModelSpecs = Partial<{
  batteryKwh: number;
  batteryType: string;
  rangeKm: number;
  rangeCycle: string;
  rangeUrbanKm: number;
  combinedRangeKm: number;
  powerHp: number;
  powerKw: number;
  torqueNm: number;
  zeroTo100: number;
  topSpeedKmh: number;
  drive: string;
  acKw: number;
  dcKw: number;
  dcTime: string;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  wheelbaseMm: number;
  bootL: number;
  seats: number;
}>;
export type ModelTrim = { name: string; priceMad: number | null; note?: string };

export const carModels = pgTable("car_models", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  powertrain: text("powertrain").$type<Powertrain>().notNull(),
  bodyClass: jsonb("body_class").$type<Localized>().notNull(),
  /** Silhouette used until official photos are supplied. */
  shape: text("shape").notNull().default("suv"),
  priceFromMad: integer("price_from_mad"),
  trims: jsonb("trims").$type<ModelTrim[]>().notNull().default([]),
  specs: jsonb("specs").$type<ModelSpecs>().notNull().default({}),
  specSource: text("spec_source"),
  specNotes: text("spec_notes"),
  highlight: jsonb("highlight").$type<Localized>().notNull(),
  /** Official photo, when Auto Nejma supplies one (URL or /public path). */
  imageUrl: text("image_url"),
  sort: integer("sort").notNull().default(0),
  active: boolean("active").notNull().default(true),
  sourceUrl: text("source_url"),
  verifiedAt: date("verified_at", { mode: "string" }),
});

export type PlaceType = "showroom" | "charger";
export type ChargerInfo = {
  category: "DC" | "AC" | "unknown";
  maxKw: number | null;
  operator: string | null;
  sockets: string[];
  access: string | null;
  fee: string | null;
};

export const places = pgTable(
  "places",
  {
    id: text("id").primaryKey(),
    type: text("type").$type<PlaceType>().notNull(),
    name: jsonb("name").$type<Localized>().notNull(),
    address: jsonb("address").$type<Localized>().notNull(),
    city: text("city"),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    /** True when coordinates are street/area level rather than the exact door. */
    approx: boolean("approx").notNull().default(false),
    phone: text("phone"),
    hours: text("hours"),
    /** Showrooms: which appointments can be booked here. */
    services: jsonb("services").$type<Array<"service" | "visit" | "test">>().notNull().default([]),
    charger: jsonb("charger").$type<ChargerInfo>(),
    mapsQuery: text("maps_query"),
    source: text("source"),
    sourceUrl: text("source_url"),
    verifiedAt: date("verified_at", { mode: "string" }),
    active: boolean("active").notNull().default(true),
  },
  (t) => [index("places_type_idx").on(t.type)],
);

/* ───────────────────────── Bookings ───────────────────────── */

export type BookingType = "service" | "visit" | "test";
export type BookingStatus = "confirmed" | "cancelled";

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").$type<BookingType>().notNull(),
    modelId: text("model_id"),
    placeId: text("place_id")
      .notNull()
      .references(() => places.id),
    date: date("date", { mode: "string" }).notNull(),
    time: text("time").notNull(),
    status: text("status").$type<BookingStatus>().notNull().default("confirmed"),
    source: text("source").$type<"app" | "fahim" | "seed">().notNull().default("app"),
    createdAt: ts("created_at").notNull().defaultNow(),
    cancelledAt: ts("cancelled_at"),
  },
  (t) => [
    index("bookings_user_idx").on(t.userId, t.date),
    // The database, not the browser, guarantees a slot is never sold twice.
    uniqueIndex("bookings_slot_unique").on(t.placeId, t.date, t.time).where(sql`${t.status} = 'confirmed'`),
  ],
);

/** Slots closed by the workshop (holidays, capacity). Fed by Auto Nejma's real calendar when connected. */
export const calendarBlocks = pgTable(
  "calendar_blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    placeId: text("place_id")
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    /** Null = whole day. */
    time: text("time"),
    reason: text("reason"),
  },
  (t) => [index("calendar_blocks_idx").on(t.placeId, t.date)],
);

/* ───────────────────────── Sales: leads, events, qualification ───────────────────────── */

export type LeadKind = "finance" | "trade_in" | "price" | "callback";
export type LeadStatus = "new" | "contacted" | "closed";

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").$type<LeadKind>().notNull(),
    modelId: text("model_id"),
    department: text("department"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    /** Snapshot of the intent score when the request was made. Staff only; null without marketing consent. */
    scoreAtCreation: integer("score_at_creation"),
    source: text("source").$type<"app" | "fahim" | "seed">().notNull().default("app"),
    status: text("status").$type<LeadStatus>().notNull().default("new"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("leads_user_idx").on(t.userId, t.createdAt)],
);

export type SalesEventType = "open" | "view" | "cmp" | "fin" | "finSend" | "trade" | "test" | "visit" | "sales";

/** Interest signals of guests who accepted marketing analysis. Deleted when that consent is withdrawn. */
export const salesEvents = pgTable(
  "sales_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").$type<SalesEventType>().notNull(),
    modelId: text("model_id"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("sales_events_user_idx").on(t.userId, t.createdAt)],
);

export type Timeline = "now" | "1-3m" | "3-6m" | "later";
export type PaymentMode = "cash" | "finance" | "unknown";

export const leadQualifications = pgTable("lead_qualifications", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  budgetMad: integer("budget_mad"),
  timeline: text("timeline").$type<Timeline>(),
  payment: text("payment").$type<PaymentMode>(),
  models: jsonb("models").$type<string[]>().notNull().default([]),
  currentCar: text("current_car"),
  usage: text("usage"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/* ───────────────────────── Conversations ───────────────────────── */

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    locale: text("locale").notNull().default("da"),
    startedAt: ts("started_at").notNull().defaultNow(),
    lastMessageAt: ts("last_message_at").notNull().defaultNow(),
    /** Set when the person starts a new chat; the old one is kept for the staff trail. */
    archivedAt: ts("archived_at"),
  },
  (t) => [index("conversations_user_idx").on(t.userId, t.archivedAt)],
);

/** What the chat UI renders besides plain text. */
export type MessagePart =
  | { type: "image"; fileId: string }
  | { type: "step"; id: string; title: string; step: number; total: number; instruction: string; answer?: "fixed" | "not_fixed" | "photo" }
  | { type: "note"; tone: "info" | "success" | "danger"; key: string; vars?: Record<string, string> }
  | { type: "booking"; bookingId: string }
  | { type: "handoff"; handoffId: string; department: Department };

export type MessageRole = "user" | "assistant";

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").$type<MessageRole>().notNull(),
    text: text("text").notNull().default(""),
    parts: jsonb("parts").$type<MessagePart[]>().notNull().default([]),
    /** Tool calls and results of the turn (no reasoning blocks), replayed as context on later turns. */
    apiTrace: jsonb("api_trace").$type<unknown[]>(),
    /** How the message was entered: typed, spoken, a button, or the scripted onboarding greeting. */
    via: text("via").$type<"text" | "voice" | "action" | "onboarding">().notNull().default("text"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

/* ───────────────────────── Handoffs ───────────────────────── */

export type Department = "service" | "sales" | "assist" | "care";
export type HandoffChannel = "whatsapp" | "call" | "callback";

export const handoffs = pgTable(
  "handoffs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "set null" }),
    department: text("department").$type<Department | null>(),
    /** Written in French for Auto Nejma's staff. */
    summaryFr: text("summary_fr").notNull(),
    openedBy: text("opened_by").$type<"fahim" | "user" | "seed">().notNull(),
    channel: text("channel").$type<HandoffChannel>(),
    status: text("status").$type<"open" | "requested" | "closed">().notNull().default("open"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("handoffs_user_idx").on(t.userId, t.createdAt)],
);

/* ───────────────────────── Files (photos) ───────────────────────── */

export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    purpose: text("purpose").$type<"chat" | "trade_in">().notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    /** "db" keeps the bytes in Postgres; "blob" keeps them in Vercel Blob (when BLOB_READ_WRITE_TOKEN is set). */
    storage: text("storage").$type<"db" | "blob">().notNull(),
    data: bytea("data"),
    blobUrl: text("blob_url"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("files_user_idx").on(t.userId)],
);

/* ───────────────────────── Settings & usage ───────────────────────── */

/**
 * Everything Auto Nejma has not supplied yet lives here, flagged `isPlaceholder`,
 * and can be replaced with `pnpm settings set <key> <json>` — no code change.
 */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  isPlaceholder: boolean("is_placeholder").notNull().default(false),
  note: text("note"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** Per-user daily counters that cap AI and voice spend. */
export const usageDaily = pgTable(
  "usage_daily",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    chatMessages: integer("chat_messages").notNull().default(0),
    images: integer("images").notNull().default(0),
    ttsChars: integer("tts_chars").notNull().default(0),
    sttRequests: integer("stt_requests").notNull().default(0),
    uploads: integer("uploads").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** OTP send journal, used to throttle codes per phone number (independent of the SMS provider). */
export const otpSends = pgTable(
  "otp_sends",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phone: text("phone").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("otp_sends_phone_idx").on(t.phone, t.createdAt)],
);
