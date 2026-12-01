import { z } from "zod";
import type { Department } from "@/lib/db/schema";

/**
 * Operational settings: everything Auto Nejma may want to change, or has not supplied yet.
 * Values live in the `settings` table (one JSON row per key) and are edited with
 * `pnpm settings set <key> '<json>'` — never in code. The defaults below are what the seed writes.
 */

const contact = z.object({
  /** E.164, or null when no number is known yet. */
  phone: z.string().nullable(),
  /** E.164 of the WhatsApp line, or null. */
  whatsapp: z.string().nullable(),
  /** False until Auto Nejma confirms this is the right line for this department. */
  confirmed: z.boolean(),
});
export type Contact = z.infer<typeof contact>;

export const settingsSchema = {
  contacts: z.object({
    service: contact,
    sales: contact,
    assist: contact,
    care: contact,
    /** Where the numbers come from, shown to staff in the README/CLI, not to customers. */
    source: z.string(),
  }),
  calendar: z.object({
    slots: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1),
    closedWeekdays: z.array(z.number().int().min(0).max(6)),
    horizonDays: z.number().int().min(1).max(30),
    maxUpcomingPerUser: z.number().int().min(1).max(20),
  }),
  finance: z.object({
    /** Annual rate of Auto Nejma's lender, in %. Null until supplied: customers then type their own. */
    annualRatePct: z.number().min(0).max(40).nullable(),
    defaultDownPct: z.number().min(0).max(90),
    defaultMonths: z.number().int(),
  }),
  service: z.object({ intervalKm: z.number().int().min(1000), intervalMonths: z.number().int().min(1) }),
  warranty: z.object({
    vehicle: z.object({ years: z.number(), km: z.number() }),
    battery: z.object({ years: z.number(), km: z.number() }),
  }),
  calculator: z.object({
    kmPerMonth: z.number(),
    kwhPer100: z.number(),
    elecDhPerKwh: z.number(),
    petrolDhPerL: z.number(),
    litresPer100: z.number(),
  }),
  consent: z.object({
    /** Wording version stored with every consent decision. */
    policyVersion: z.string(),
    /** The reference requires guests to accept offers to sign up. Set false to make it optional. */
    guestMarketingRequired: z.boolean(),
  }),
  limits: z.object({
    chatPerDay: z.number().int(),
    imagesPerDay: z.number().int(),
    ttsCharsPerDay: z.number().int(),
    sttPerDay: z.number().int(),
    uploadsPerDay: z.number().int(),
  }),
};

export type SettingKey = keyof typeof settingsSchema;
export type Settings = { [K in SettingKey]: z.infer<(typeof settingsSchema)[K]> };
export const SETTING_KEYS = Object.keys(settingsSchema) as SettingKey[];

const BYD_LINE = "+212801010010";

/** Seed values. `placeholder: true` marks what must be replaced by Auto Nejma's real data. */
export const DEFAULT_SETTINGS: { [K in SettingKey]: { value: Settings[K]; placeholder: boolean; note: string } } = {
  contacts: {
    value: {
      service: { phone: BYD_LINE, whatsapp: BYD_LINE, confirmed: false },
      sales: { phone: BYD_LINE, whatsapp: BYD_LINE, confirmed: false },
      assist: { phone: "+212522106456", whatsapp: BYD_LINE, confirmed: false },
      care: { phone: BYD_LINE, whatsapp: BYD_LINE, confirmed: false },
      source: "byd-maroc.com (public customer line 'Eco BYD' and 'Assistance BYD Maroc'), read 2026-12-01",
    },
    placeholder: true,
    note: "Public numbers from byd-maroc.com. Replace with the direct line of each department and set confirmed=true.",
  },
  calendar: {
    value: { slots: ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00"], closedWeekdays: [0], horizonDays: 6, maxUpcomingPerUser: 4 },
    placeholder: true,
    note: "Indicative opening slots (same as the prototype). Replace when the workshop's real calendar is connected.",
  },
  finance: {
    value: { annualRatePct: null, defaultDownPct: 20, defaultMonths: 60 },
    placeholder: true,
    note: "annualRatePct is unknown: set the lender's annual rate (%) when Auto Nejma supplies it.",
  },
  service: {
    value: { intervalKm: 15000, intervalMonths: 12 },
    placeholder: true,
    note: "15,000 km comes from Auto Nejma's June 2026 network announcement (press). Per-model schedule to be confirmed.",
  },
  warranty: {
    value: { vehicle: { years: 6, km: 150000 }, battery: { years: 8, km: 200000 } },
    placeholder: false,
    note: "6 yrs/150,000 km vehicle, 8 yrs/200,000 km traction battery (byd-maroc.com + Moroccan press, 2026).",
  },
  calculator: {
    value: { kmPerMonth: 1200, kwhPer100: 15, elecDhPerKwh: 1.4, petrolDhPerL: 14.2, litresPer100: 7 },
    placeholder: false,
    note: "Defaults of the savings calculator. Electricity: ONEE residential 301–500 kWh band (≈1.38). Petrol: indicative price on 2026-12-01.",
  },
  consent: {
    value: { policyVersion: "2026-12", guestMarketingRequired: true },
    placeholder: false,
    note: "guestMarketingRequired mirrors the prototype. Law 09-08 favours freely given consent: consider setting it to false after legal review.",
  },
  limits: {
    value: { chatPerDay: 120, imagesPerDay: 30, ttsCharsPerDay: 60000, sttPerDay: 200, uploadsPerDay: 40 },
    placeholder: false,
    note: "Per-user daily caps that bound AI and voice spend.",
  },
};

export const DEPARTMENTS: Department[] = ["service", "sales", "assist", "care"];
