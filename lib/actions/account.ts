"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAuth } from "@/lib/auth";
import { getViewer } from "@/lib/auth/session";
import { loadModels } from "@/lib/data/catalog";
import { loadSettings } from "@/lib/data/settings";
import { getMessages } from "@/lib/i18n";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { guard } from "@/lib/security/arcjet";
import { recordConsent } from "@/lib/services/consents";
import { activeConversation, addMessage } from "@/lib/services/conversations";
import { applyProfilePatch, deleteAccount, ensureProfile, profilePatchSchema, setKind, setProfileLocale } from "@/lib/services/profile";
import { recordSalesEvent } from "@/lib/services/sales";
import { actor, type Fail } from "./shared";

/** Empty form fields mean "not provided", not "erase". */
function compact(raw: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (raw && typeof raw === "object") for (const [k, v] of Object.entries(raw)) if (v !== "" && v !== null && v !== undefined) out[k] = v;
  return out;
}

const signupSchema = z.object({
  kind: z.enum(["owner", "guest"]),
  /** quick = Fahim asks the details by voice; manual = the form. */
  mode: z.enum(["quick", "manual"]),
  consent: z.literal(true),
  offers: z.boolean(),
  whatsapp: z.boolean(),
  locale: z.string(),
  profile: z.unknown().optional(),
});

/**
 * Finishes sign-up: owner or guest, plus the consents, each recorded separately with its date and wording.
 * Nothing about the person is stored before data-processing consent is given.
 */
export async function completeSignup(input: unknown): Promise<Fail<"need_consent" | "need_offers" | "profile">> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "unauthorized" };
  if (viewer.role === "staff") return { ok: false, error: "invalid" };
  const gate = await guard("action", viewer.userId);
  if (!gate.ok) return { ok: false, error: "rate_limited" };
  const raw = input as { consent?: unknown } | null;
  if (raw?.consent !== true) return { ok: false, error: "need_consent" };
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const data = parsed.data;
  const locale: Locale = isLocale(data.locale) ? data.locale : "en";
  const settings = await loadSettings();
  if (data.kind === "guest" && settings.consent.guestMarketingRequired && !data.offers) return { ok: false, error: "need_offers" };

  let patch = {};
  if (data.mode === "manual") {
    const p = profilePatchSchema.safeParse(compact(data.profile));
    if (!p.success || !p.data.name) return { ok: false, error: "profile" };
    patch = p.data;
  }

  await ensureProfile(viewer.userId, locale);
  await setProfileLocale(viewer.userId, locale);
  const base = { userId: viewer.userId, source: "signup" as const, locale, policyVersion: settings.consent.policyVersion };
  if (!viewer.consents.data_processing.granted) await recordConsent({ ...base, type: "data_processing", granted: true });
  if (data.offers && !viewer.consents.marketing.granted) await recordConsent({ ...base, type: "marketing", granted: true });
  if (data.whatsapp && !viewer.consents.whatsapp.granted) await recordConsent({ ...base, type: "whatsapp", granted: true });
  await setKind(viewer.userId, data.kind);
  if (data.mode === "manual") await applyProfilePatch({ userId: viewer.userId, kind: data.kind }, patch, await loadModels());
  await recordSalesEvent({ userId: viewer.userId, kind: data.kind, marketing: data.offers }, "open");

  if (data.mode === "quick") {
    // Fahim opens the conversation and collects the details by talking.
    const conversationId = await activeConversation(viewer.userId, locale);
    const m = getMessages(locale);
    await addMessage({ conversationId: conversationId!, role: "assistant", text: data.kind === "owner" ? m.onbO : m.onbG, via: "onboarding" });
    redirect(`/${locale}/fahim`);
  }
  redirect(`/${locale}`);
}

/** Edit my details / my car. */
export async function saveProfile(input: unknown): Promise<{ ok: true; saved: string[] } | Fail> {
  const a = await actor();
  if ("ok" in a) return a;
  const parsed = profilePatchSchema.safeParse(compact(input));
  if (!parsed.success) return { ok: false, error: "invalid" };
  const saved = await applyProfilePatch({ userId: a.viewer.userId, kind: a.viewer.kind }, parsed.data, await loadModels());
  refresh();
  return { ok: true, saved };
}

/** Give or withdraw a consent. Each decision is a new dated entry; nothing is overwritten. */
export async function setConsent(input: { type: string; granted: boolean; locale: string }): Promise<{ ok: true } | Fail<"required">> {
  const a = await actor();
  if ("ok" in a) return a;
  if (input.type !== "marketing" && input.type !== "whatsapp") return { ok: false, error: input.type === "data_processing" ? "required" : "invalid" };
  const granted = input.granted === true;
  if (a.viewer.consents[input.type].granted === granted) return { ok: true };
  const settings = await loadSettings();
  await recordConsent({ userId: a.viewer.userId, type: input.type, granted, source: "profile", locale: isLocale(input.locale) ? input.locale : a.viewer.locale, policyVersion: settings.consent.policyVersion });
  refresh();
  return { ok: true };
}

export async function switchKind(kind: string): Promise<{ ok: true } | Fail> {
  const a = await actor();
  if ("ok" in a) return a;
  if (kind !== "owner" && kind !== "guest") return { ok: false, error: "invalid" };
  await setKind(a.viewer.userId, kind);
  refresh();
  return { ok: true };
}

export async function saveLocale(locale: string): Promise<void> {
  const viewer = await getViewer();
  if (viewer && isLocale(locale)) await setProfileLocale(viewer.userId, locale);
}

/** Right to erasure: removes the account and everything attached to it. */
export async function deleteMyAccount(locale: string): Promise<Fail<"demo">> {
  const a = await actor();
  if ("ok" in a) return a;
  if (a.viewer.isDemo) return { ok: false, error: "demo" };
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // The session disappears with the account anyway.
  }
  await deleteAccount(a.viewer.userId);
  redirect(`/${isLocale(locale) ? locale : "en"}/welcome`);
}
