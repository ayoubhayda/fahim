"use server";

import { and, eq, gte, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { otpSends, profiles, user } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { isLocale, LOCALE_COOKIE, type Locale } from "@/lib/i18n/config";
import { normalizePhone } from "@/lib/phone";
import { guard } from "@/lib/security/arcjet";
import { ensureProfile } from "@/lib/services/profile";
import { smsDemoMode } from "@/lib/sms";
import { getAuth, OTP_TTL_SECONDS, otpContext } from "./index";

export type OtpRequestResult =
  | { ok: true; phone: string; expiresIn: number; /** Only in demo mode (no SMS provider): shown on screen. */ demoCode?: string }
  | { ok: false; error: "invalid_phone" | "rate_limited" | "staff_needs_sms" | "failed" };

async function ownerOf(phone: string) {
  const rows = await getDb()
    .select({ id: user.id, role: profiles.role, isDemo: profiles.isDemo })
    .from(user)
    .leftJoin(profiles, eq(profiles.userId, user.id))
    .where(eq(user.phoneNumber, phone))
    .limit(1);
  return rows[0] ?? null;
}

/** Step 1 of sign-in: send a one-time code to the phone. */
export async function requestOtp(input: { phone: string; locale: string }): Promise<OtpRequestResult> {
  const gate = await guard("auth", null);
  if (!gate.ok) return { ok: false, error: "rate_limited" };
  const phone = normalizePhone(String(input.phone ?? ""));
  if (!phone) return { ok: false, error: "invalid_phone" };

  const existing = await ownerOf(phone);
  // Seeded demo people are fictional: their numbers cannot be used to sign in.
  if (existing?.isDemo) return { ok: false, error: "invalid_phone" };
  // While codes are shown on screen, anyone could type a staff number: staff sign-in waits for real SMS.
  if (existing?.role === "staff" && smsDemoMode()) return { ok: false, error: "staff_needs_sms" };

  const db = getDb();
  const [recent] = await db
    .select({ tenMin: sql<number>`count(*) filter (where ${otpSends.createdAt} > now() - interval '10 minutes')::int`, day: sql<number>`count(*)::int` })
    .from(otpSends)
    .where(and(eq(otpSends.phone, phone), gte(otpSends.createdAt, new Date(Date.now() - 86_400_000))));
  if ((recent?.tenMin ?? 0) >= 3 || (recent?.day ?? 0) >= 10) return { ok: false, error: "rate_limited" };
  await db.insert(otpSends).values({ phone });

  const store: { message: (code: string) => string; demoCode?: string } = {
    message: (code) => `Fahim (BYD Maroc): ${code}`,
  };
  try {
    await otpContext.run(store, () => getAuth().api.sendPhoneNumberOTP({ body: { phoneNumber: phone }, headers: new Headers() }));
  } catch (err) {
    console.error("[auth] sending the code failed:", (err as Error).message);
    return { ok: false, error: "failed" };
  }
  return { ok: true, phone, expiresIn: OTP_TTL_SECONDS, ...(smsDemoMode() && store.demoCode ? { demoCode: store.demoCode } : {}) };
}

export type OtpVerifyResult = { ok: true; next: "home" | "setup" | "team" } | { ok: false; error: "bad_code" | "expired" | "rate_limited" | "failed" };

/** Step 2: check the code. On success the session cookie is set and the account exists. */
export async function verifyOtp(input: { phone: string; code: string; locale: string }): Promise<OtpVerifyResult> {
  const gate = await guard("auth", null);
  if (!gate.ok) return { ok: false, error: "rate_limited" };
  const phone = normalizePhone(String(input.phone ?? ""));
  const code = String(input.code ?? "").replace(/\D/g, "");
  if (!phone || code.length < 4 || code.length > 8) return { ok: false, error: "bad_code" };
  const existing = await ownerOf(phone);
  if (existing?.isDemo || (existing?.role === "staff" && smsDemoMode())) return { ok: false, error: "bad_code" };

  let userId: string | undefined;
  try {
    const res = await getAuth().api.verifyPhoneNumber({ body: { phoneNumber: phone, code }, headers: await headers() });
    userId = (res as { user?: { id?: string } } | null)?.user?.id;
  } catch (err) {
    const msg = String((err as { body?: { message?: string }; message?: string })?.body?.message ?? (err as Error)?.message ?? "");
    if (/expired|not found|too many/i.test(msg)) return { ok: false, error: "expired" };
    if (/invalid/i.test(msg)) return { ok: false, error: "bad_code" };
    console.error("[auth] verification failed:", msg);
    return { ok: false, error: "failed" };
  }
  if (!userId) return { ok: false, error: "failed" };
  const locale: Locale = isLocale(input.locale) ? input.locale : "da";
  await ensureProfile(userId, locale);
  const [p] = await getDb().select({ kind: profiles.kind, role: profiles.role }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return { ok: true, next: p?.role === "staff" ? "team" : p?.kind ? "home" : "setup" };
}

/** The owner and the sales view are the same demo person, entered by two doors. */
const DEMO_IDS = { owner: "demo-sanaa", guest: "demo-youssef", staff: "demo-sanaa" } as const;

/** One-tap demo accounts. Disabled by default as soon as a real SMS provider is configured. */
export async function signInDemo(which: "owner" | "guest" | "staff", locale: string): Promise<{ ok: false; error: "disabled" | "rate_limited" | "missing" }> {
  const loc: Locale = isLocale(locale) ? locale : "da";
  if (!env.demoAccountsEnabled || !(which in DEMO_IDS)) return { ok: false, error: "disabled" };
  const gate = await guard("auth", null);
  if (!gate.ok) return { ok: false, error: "rate_limited" };
  const id = DEMO_IDS[which];
  const [p] = await getDb().select({ isDemo: profiles.isDemo }).from(profiles).where(eq(profiles.userId, id)).limit(1);
  if (!p?.isDemo) return { ok: false, error: "missing" };
  await getAuth().api.demoSignIn({ body: { userId: id }, headers: await headers() });
  redirect(which === "staff" ? `/${loc}/team` : `/${loc}`);
}

export async function signOut(locale: string): Promise<void> {
  const loc: Locale = isLocale(locale) ? locale : "da";
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // Already signed out.
  }
  redirect(`/${loc}/welcome`);
}

/** Remembers the chosen language for the next visit (also saved on the profile when signed in). */
export async function rememberLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
