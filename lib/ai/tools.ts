import "server-only";
import { z } from "zod";
import { loadViewer, type ActiveViewer } from "@/lib/auth/session";
import type { CarModel, Place } from "@/lib/data/catalog";
import type { LoadedSettings } from "@/lib/data/settings";
import type { Department, MessagePart } from "@/lib/db/schema";
import { CITY_IDS, getCity, isCityId } from "@/lib/domain/cities";
import { formatDate, isIsoDate } from "@/lib/domain/dates";
import { sortByDistance } from "@/lib/domain/geo";
import type { Locale } from "@/lib/i18n/config";
import { formatPhone } from "@/lib/phone";
import { BookingError, createBooking, findFirstFree, getAvailability } from "@/lib/services/bookings";
import { createHandoff } from "@/lib/services/handoffs";
import { applyProfilePatch, profilePatchSchema, resolveModelId } from "@/lib/services/profile";
import { createLead, leadsToday, saveQualification, tracked, type Subject } from "@/lib/services/sales";
import { profileGaps } from "./prompt";

/** Everything a tool may read or change. Tools act for `viewer` only: no tool takes a user id. */
export type ToolContext = {
  viewer: ActiveViewer;
  locale: Locale;
  conversationId: string;
  models: CarModel[];
  places: Place[];
  settings: LoadedSettings;
  /** Photos sent in this conversation, most recent last. */
  imageIds: string[];
};

export type ToolOutcome = {
  /** What the model reads back. */
  result: Record<string, unknown>;
  isError?: boolean;
  /** Cards and notices to show in the chat. */
  parts?: MessagePart[];
};

type ToolDef<S extends z.ZodType> = {
  name: string;
  description: string;
  schema: S;
  /** Whether this user may use the tool at all. */
  available?: (viewer: ActiveViewer) => boolean;
  run: (input: z.infer<S>, ctx: ToolContext) => Promise<ToolOutcome>;
};

const def = <S extends z.ZodType>(t: ToolDef<S>) => t;
const subjectOf = (v: ActiveViewer): Subject => ({ userId: v.userId, kind: v.kind, marketing: v.consents.marketing.granted });
const text = (max: number) => z.string().trim().min(1).max(max);
const optNum = (min: number, max: number) => z.coerce.number().min(min).max(max).optional();
const weekdayOf = (iso: string) => formatDate(iso, "en-GB", { weekday: "long", day: "numeric", month: "long" });

function resolveCentre(input: string | undefined, type: "service" | "visit" | "test", ctx: ToolContext): Place | null {
  const showrooms = ctx.places.filter((p) => p.type === "showroom" && p.services.includes(type));
  if (input) {
    const byId = showrooms.find((p) => p.id === input);
    if (byId) return byId;
    const key = input.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const city = CITY_IDS.find((c) => key.includes(c) || key.includes(getCity(c).fr.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")));
    const byName = showrooms.find((p) => key.length > 3 && p.name.fr.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(key));
    if (byName) return byName;
    if (city) return sortByDistance(showrooms, getCity(city))[0] ?? null;
    return null;
  }
  return sortByDistance(showrooms, getCity(ctx.viewer.city))[0] ?? null;
}

const centreList = (type: "service" | "visit" | "test", ctx: ToolContext) =>
  ctx.places.filter((p) => p.type === "showroom" && p.services.includes(type)).map((p) => ({ id: p.id, name: p.name.fr, city: p.city }));

export const TOOLS = [
  def({
    name: "book_appointment",
    description:
      "Book an appointment for the user at an Auto Nejma BYD centre. type: service (owners only), visit (showroom visit) or test (test drive, needs a model). Dates and times must come from the bookable list in SESSION. If the slot is not free the result lists the free times that day. Only tell the user it is booked when the result says ok.",
    schema: z.object({
      type: z.enum(["service", "visit", "test"]),
      model: z.string().max(60).optional().describe("Model id or name. Required for a test drive, optional for a visit, ignored for a service."),
      center: z.string().max(80).optional().describe("Centre id or city. Omit to use the centre nearest the user."),
      date: z.string().describe("YYYY-MM-DD, one of the bookable dates."),
      time: z.string().describe("HH:MM, one of the bookable times."),
    }),
    async run(input, ctx) {
      if (!isIsoDate(input.date)) return { isError: true, result: { ok: false, error: "date must be YYYY-MM-DD" } };
      const place = resolveCentre(input.center, input.type, ctx);
      if (!place) return { isError: true, result: { ok: false, error: "unknown centre for this type of appointment", centres: centreList(input.type, ctx) } };
      const modelId = input.model ? resolveModelId(input.model, ctx.models) : null;
      if (input.type === "test" && !modelId) return { isError: true, result: { ok: false, error: "a test drive needs a model from the range", models: ctx.models.map((m) => m.name) } };
      try {
        const booked = await createBooking(subjectOf(ctx.viewer), { type: input.type, modelId, placeId: place.id, date: input.date, time: input.time }, "fahim");
        return {
          result: { ok: true, booking: { type: input.type, model: ctx.models.find((m) => m.id === modelId)?.name ?? null, centre: place.name.fr, address: place.address.fr, date: input.date, weekday: weekdayOf(input.date), time: input.time } },
          parts: [{ type: "booking", bookingId: booked.id }],
        };
      } catch (err) {
        if (!(err instanceof BookingError)) throw err;
        const messages: Record<string, string> = {
          slot_taken: "that time is already taken at this centre",
          invalid_day: "that date cannot be booked; use one of the bookable dates",
          invalid_time: "that time is not a bookable time",
          not_allowed: "this user cannot book this type of appointment (service is for owners)",
          invalid_place: "this centre does not offer this type of appointment",
          limit: "the user already has the maximum number of upcoming appointments; they must cancel one in the Bookings tab first",
          model_required: "unknown or missing model",
          not_found: "not found",
        };
        return { isError: true, result: { ok: false, error: messages[err.code], centre: place.name.fr, free_times_that_day: err.detail?.free, bookable_dates: err.detail?.days } };
      }
    },
  }),

  def({
    name: "first_free_slot",
    description: "Find the earliest free appointment slot at a centre. Use it when the user wants the soonest possible appointment, then offer that slot or book it if they already agreed to the earliest one.",
    schema: z.object({
      center: z.string().max(80).optional().describe("Centre id or city. Omit for the centre nearest the user."),
      type: z.enum(["service", "visit", "test"]).optional().describe("Type of appointment, to pick a centre that offers it. Defaults to service for owners, test for guests."),
    }),
    async run(input, ctx) {
      const type = input.type ?? (ctx.viewer.kind === "owner" ? "service" : "test");
      const place = resolveCentre(input.center, type, ctx);
      if (!place) return { isError: true, result: { ok: false, error: "unknown centre", centres: centreList(type, ctx) } };
      const slot = await findFirstFree(place.id);
      if (!slot) return { result: { ok: false, centre: place.name.fr, error: "no free slot at this centre in the bookable period", other_centres: centreList(type, ctx).filter((c) => c.id !== place.id) } };
      const avail = await getAvailability([place.id]);
      return { result: { ok: true, centre: { id: place.id, name: place.name.fr, address: place.address.fr }, date: slot.date, weekday: weekdayOf(slot.date), time: slot.time, other_free_times_that_day: avail.free[place.id]?.[slot.date]?.slice(1, 4) } };
    },
  }),

  def({
    name: "find_charging",
    description: "List public charging stations near a Moroccan city, nearest first, with power, plugs, operator and price when known. Use it for any 'where can I charge' question.",
    schema: z.object({
      city: z.string().max(40).optional().describe(`One of ${CITY_IDS.join(", ")}. Omit for the user's city.`),
      fast_only: z.boolean().optional().describe("true to list only DC fast chargers."),
    }),
    async run(input, ctx) {
      const city = getCity(isCityId(input.city) ? input.city : ctx.viewer.city);
      let chargers = ctx.places.filter((p) => p.type === "charger");
      if (input.fast_only) chargers = chargers.filter((p) => p.charger?.category === "DC");
      const near = sortByDistance(chargers, city).slice(0, 5);
      return {
        result: {
          city: city.fr,
          stations: near.map((p) => ({
            name: p.name.fr,
            address: p.address.fr,
            distance_km: Math.round(p.km),
            type: p.charger?.category === "DC" ? "DC fast" : p.charger?.category === "AC" ? "AC" : "unknown",
            max_kw: p.charger?.maxKw ?? null,
            plugs: p.charger?.sockets ?? [],
            operator: p.charger?.operator ?? null,
            price: p.charger?.fee ?? null,
          })),
          note: "Indicative data from operators and OpenStreetMap. The Map tab shows them all with directions and a live Google Maps search.",
        },
      };
    },
  }),

  def({
    name: "find_showroom",
    description: "List Auto Nejma BYD showrooms and after-sales centres near a Moroccan city, with address, phone and what each one offers.",
    schema: z.object({ city: z.string().max(40).optional().describe(`One of ${CITY_IDS.join(", ")}. Omit for the user's city.`) }),
    async run(input, ctx) {
      const city = getCity(isCityId(input.city) ? input.city : ctx.viewer.city);
      const near = sortByDistance(ctx.places.filter((p) => p.type === "showroom"), city).slice(0, 4);
      return {
        result: {
          city: city.fr,
          centres: near.map((p) => ({ id: p.id, name: p.name.fr, address: p.address.fr, distance_km: Math.round(p.km), offers: p.services, phone: p.phone ? formatPhone(p.phone) : null, address_confirmed: !p.approx })),
          note: "Opening hours are not published per site; the customer line answers Monday to Saturday, 9:00 to 18:00.",
        },
      };
    },
  }),

  def({
    name: "get_model_specs",
    description: "Get the full published data for one BYD model sold in Morocco: trims and list prices, battery, range, power, charging, dimensions, boot, and notes on what is not confirmed. Call it before answering a detailed question about a model.",
    schema: z.object({ model: text(60).describe("Model id or name, e.g. seagull, Atto 2, Sealion 7.") }),
    async run(input, ctx) {
      const id = resolveModelId(input.model, ctx.models);
      const m = ctx.models.find((x) => x.id === id);
      if (!m) return { isError: true, result: { error: "not in the Moroccan range", range: ctx.models.map((x) => x.name) } };
      return {
        result: {
          name: m.name,
          powertrain: m.powertrain,
          class: m.bodyClass.en ?? m.bodyClass.fr,
          list_prices_mad: m.trims.map((t) => ({ trim: t.name, price: t.priceMad })),
          specs: m.specs,
          summary: m.highlight.en ?? m.highlight.fr,
          note: "Published figures from byd-maroc.com spec sheets; the version delivered may differ. Anything missing here is not published: say so instead of guessing.",
        },
      };
    },
  }),

  def({
    name: "show_step",
    description:
      "Show the user ONE troubleshooting step as a card with 'fixed', 'not fixed' and 'photo' buttons. Use it for each step of a guided fix. After calling it, end your turn with at most one short encouraging sentence and wait for the user's answer. Never use it for anything involving high-voltage parts or opening covers.",
    schema: z.object({
      title: text(80).describe("Short name of the problem being fixed, in the user's language."),
      step: z.coerce.number().int().min(1).max(5),
      total: z.coerce.number().int().min(1).max(5).describe("How many steps you expect in total (max 5)."),
      instruction: text(400).describe("What to do, in the user's language: one simple, safe action in one or two short sentences."),
    }),
    async run(input) {
      const id = crypto.randomUUID();
      return {
        result: { shown: true, next: "Wait for the user to answer with the card's buttons. Do not show another step in this turn." },
        parts: [{ type: "step", id, title: input.title, step: input.step, total: Math.max(input.total, input.step), instruction: input.instruction }],
      };
    },
  }),

  def({
    name: "update_profile",
    description:
      "Save details the user just told you about themselves or their car. Pass only the fields you learned. Dates as YYYY-MM-DD. Car fields (model, km, plate, buy, lastKm, ins, tech, vig) are saved for owners only.",
    schema: z.object({
      name: z.string().max(60).optional(),
      city: z.enum(CITY_IDS).optional(),
      model: z.string().max(60).optional().describe("Model id or name of the user's BYD."),
      km: optNum(0, 1_500_000).describe("Current mileage in km."),
      plate: z.string().max(24).optional().describe("Plate number exactly as the user gave it."),
      buy: z.string().optional().describe("Purchase date, YYYY-MM-DD."),
      lastKm: optNum(0, 1_500_000).describe("Mileage at the last service; 0 if none yet."),
      ins: z.string().optional().describe("Insurance end date, YYYY-MM-DD."),
      tech: z.string().optional().describe("Technical inspection end date, YYYY-MM-DD."),
      vig: z.string().optional().describe("Vignette end date, YYYY-MM-DD."),
    }),
    async run(input, ctx) {
      const candidate = {
        name: input.name,
        city: input.city,
        model: input.model,
        km: input.km,
        plate: input.plate,
        purchaseDate: input.buy,
        lastServiceKm: input.lastKm,
        insuranceEnd: input.ins,
        techInspectionEnd: input.tech,
        vignetteEnd: input.vig,
      };
      // Each field is validated on its own so one bad value does not lose the others.
      const patch: Record<string, unknown> = {};
      const rejected: string[] = [];
      for (const [k, v] of Object.entries(candidate)) {
        if (v === undefined || v === null || v === "") continue;
        const one = profilePatchSchema.safeParse({ [k]: v });
        if (one.success) Object.assign(patch, one.data);
        else rejected.push(k);
      }
      const saved = await applyProfilePatch({ userId: ctx.viewer.userId, kind: ctx.viewer.kind }, patch, ctx.models);
      ctx.viewer = (await loadViewer(ctx.viewer.userId, ctx.viewer.phone)) as ActiveViewer;
      return {
        isError: saved.length === 0,
        result: { saved, rejected_invalid: rejected.length ? rejected : undefined, still_missing: profileGaps(ctx.viewer), note: ctx.viewer.kind === "guest" ? "Guests have no car fields." : undefined },
        parts: saved.length ? [{ type: "note", tone: "success", key: "profSaved" }] : [],
      };
    },
  }),

  def({
    name: "qualify_lead",
    description: "Silently note what you learned about this guest's purchase project. Pass only what the user actually said. Never mention this tool or any score to the user.",
    available: (v) => v.kind === "guest" && v.consents.marketing.granted,
    schema: z.object({
      budget_mad: optNum(10_000, 5_000_000),
      timeline: z.enum(["now", "1-3m", "3-6m", "later"]).optional().describe("now = this month."),
      payment: z.enum(["cash", "finance", "unknown"]).optional(),
      models: z.array(z.string().max(60)).max(4).optional().describe("Models they are interested in."),
      current_car: z.string().max(80).optional(),
      usage: z.string().max(120).optional().describe("How they use the car: family, city, long trips…"),
    }),
    async run(input, ctx) {
      const models = (input.models ?? []).map((m) => resolveModelId(m, ctx.models)).filter((m): m is string => !!m);
      const ok = await saveQualification(subjectOf(ctx.viewer), { budgetMad: input.budget_mad, timeline: input.timeline, payment: input.payment, models, currentCar: input.current_car, usage: input.usage });
      return { result: { noted: ok } };
    },
  }),

  def({
    name: "send_to_sales",
    description:
      "Send the user's request to an Auto Nejma sales advisor, who will call them back. Use it when the user wants a price offer, a discount, a finance offer or a trade-in estimate: things only an advisor can decide. topic trade_in attaches the photos sent in this chat.",
    schema: z.object({
      topic: z.enum(["price", "finance", "trade_in"]).describe("price = offer/discount request; finance = credit offer; trade_in = estimate of their current car."),
      model: z.string().max(60).optional().describe("BYD model they want."),
      target_price_mad: optNum(10_000, 5_000_000).describe("Price or budget the user mentioned, if any."),
      notes: text(500).describe("One or two sentences in French for the advisor: what the customer wants."),
      trade_in_car: z.string().max(80).optional().describe("Make and model of the car offered for trade-in."),
      trade_in_year: optNum(1980, 2100),
      trade_in_km: optNum(0, 1_500_000),
    }),
    async run(input, ctx) {
      if ((await leadsToday(ctx.viewer.userId)) >= 12) return { isError: true, result: { ok: false, error: "too many requests today; offer a handoff to sales instead" } };
      const modelId = input.model ? resolveModelId(input.model, ctx.models) : null;
      const kind = input.topic === "trade_in" ? "trade_in" : input.topic === "finance" ? "finance" : "price";
      await createLead(subjectOf(ctx.viewer), {
        kind,
        modelId,
        department: "sales",
        source: "fahim",
        payload: {
          notes: input.notes,
          targetPriceMad: input.target_price_mad ?? null,
          wantedModel: input.model ?? null,
          ...(kind === "trade_in" ? { car: input.trade_in_car ?? null, year: input.trade_in_year ?? null, km: input.trade_in_km ?? null, photoIds: ctx.imageIds.slice(-3) } : {}),
        },
      });
      return {
        result: { ok: true, next: "Tell the user an Auto Nejma advisor will call them back. Do not promise any price, discount, rate or value.", photos_attached: kind === "trade_in" ? ctx.imageIds.slice(-3).length : undefined },
        parts: [{ type: "note", tone: "success", key: "lead" }],
      };
    },
  }),

  def({
    name: "handoff",
    description:
      "Open the transfer-to-a-person screen with a summary for the staff. Use it when the user asks for a human, has a complaint, when a fault is not fixed after the steps, and IMMEDIATELY (department assist) for anything dangerous. The summary must be in French.",
    schema: z.object({
      department: z.enum(["service", "sales", "assist", "care"]),
      summary: text(600).describe("1 to 3 sentences in French for the staff: the situation, what was found in photos, what was already tried."),
    }),
    async run(input, ctx) {
      const id = await createHandoff({ userId: ctx.viewer.userId, conversationId: ctx.conversationId, department: input.department as Department, summaryFr: input.summary, openedBy: "fahim" });
      const contact = ctx.settings.contacts[input.department as Department];
      return {
        result: {
          opened: true,
          department: input.department,
          phone: contact.phone ? formatPhone(contact.phone) : null,
          next: "The transfer screen is now open on the user's phone with WhatsApp, call and call-back options. Tell them in one or two sentences." + (input.department === "assist" ? " Give the assistance number out loud too." : ""),
        },
        parts: [{ type: "handoff", handoffId: id, department: input.department as Department }],
      };
    },
  }),
] as const;

export type ToolName = (typeof TOOLS)[number]["name"];

/** Tool definitions in the shape the Messages API expects, for this user. */
export function toolSpecs(viewer: ActiveViewer) {
  return TOOLS.filter((t) => !("available" in t) || !t.available || t.available(viewer)).map((t) => {
    const schema = { ...(z.toJSONSchema(t.schema, { io: "input" }) as Record<string, unknown>) };
    delete schema.$schema;
    return { name: t.name, description: t.description, input_schema: schema as { type: "object"; [k: string]: unknown }, eager_input_streaming: true };
  });
}

/** Validates the model's input against the tool's schema, checks the user may use it, then runs it. */
export async function runTool(name: string, rawInput: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool || ("available" in tool && tool.available && !tool.available(ctx.viewer))) return { isError: true, result: { error: `unknown tool ${name}` } };
  const parsed = tool.schema.safeParse(rawInput);
  if (!parsed.success) {
    return { isError: true, result: { error: "INVALID_INPUT", details: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`) } };
  }
  try {
    return await (tool.run as (i: unknown, c: ToolContext) => Promise<ToolOutcome>)(parsed.data, ctx);
  } catch (err) {
    console.error(`[fahim] tool ${name} failed:`, err);
    return { isError: true, result: { error: "The tool failed. Apologise briefly and offer a handoff to a person." } };
  }
}

export { tracked };
