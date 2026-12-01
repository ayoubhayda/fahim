import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { nextCookies } from "better-auth/next-js";
import { phoneNumber } from "better-auth/plugins";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { account, session, user, verification } from "@/lib/db/schema";
import { appBaseUrl, env } from "@/lib/env";
import { sendSms } from "@/lib/sms";

export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 300;

/**
 * Carries per-request context into Better Auth's `sendOTP` callback:
 * the wording of the SMS, and (demo mode only) a slot to hand the code back to the caller.
 */
type OtpStore = { message: (code: string) => string; demoCode?: string };
declare global {
  var __fahimOtpContext: AsyncLocalStorage<OtpStore> | undefined;
}
// Kept on globalThis like the auth instance below: the two must always be the same pair, even when
// this module is evaluated more than once in a process (separate server bundles, hot reload).
export const otpContext = (globalThis.__fahimOtpContext ??= new AsyncLocalStorage<OtpStore>());

/**
 * Server-only endpoint that opens a session for a seeded demo account.
 * The Better Auth HTTP handler is deliberately not mounted in this app, so this
 * can only be reached through `signInDemo` in lib/auth/actions.ts.
 */
function demoAccess() {
  return {
    id: "fahim-demo",
    endpoints: {
      demoSignIn: createAuthEndpoint(
        "/fahim-demo/sign-in",
        { method: "POST", body: z.object({ userId: z.string().min(1) }) },
        async (ctx) => {
          const found = await ctx.context.internalAdapter.findUserById(ctx.body.userId);
          if (!found) throw new APIError("NOT_FOUND", { message: "Unknown demo account" });
          const created = await ctx.context.internalAdapter.createSession(found.id);
          if (!created) throw new APIError("INTERNAL_SERVER_ERROR", { message: "Could not create session" });
          await setSessionCookie(ctx, { session: created, user: found });
          return ctx.json({ ok: true });
        },
      ),
    },
  };
}

function createAuth() {
  const baseURL = appBaseUrl();
  return betterAuth({
    appName: "Fahim",
    baseURL,
    secret: env.authSecret,
    database: drizzleAdapter(getDb(), { provider: "pg", schema: { user, session, account, verification } }),
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      // Signed short-lived copy of the session in a cookie: most requests skip the database.
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: {
      cookiePrefix: "fahim",
      useSecureCookies: env.isVercel || baseURL.startsWith("https://"),
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
    },
    plugins: [
      phoneNumber({
        otpLength: OTP_LENGTH,
        expiresIn: OTP_TTL_SECONDS,
        allowedAttempts: 3,
        phoneNumberValidator: (p) => /^\+[1-9]\d{7,14}$/.test(p),
        signUpOnVerification: {
          getTempEmail: (p) => `${p.replace(/\D/g, "")}@phone.fahim.invalid`,
          getTempName: () => "",
        },
        sendOTP: async ({ phoneNumber: to, code }) => {
          const store = otpContext.getStore();
          const text = store ? store.message(code) : `Fahim: ${code}`;
          const result = await sendSms(to, text);
          // Demo mode (no SMS provider): the code goes back to the caller to be shown on screen.
          if (!result.delivered && store) store.demoCode = code;
        },
      }),
      demoAccess(),
      nextCookies(),
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
declare global {
  var __fahimAuth: Auth | undefined;
}

export function getAuth(): Auth {
  if (!globalThis.__fahimAuth) globalThis.__fahimAuth = createAuth();
  return globalThis.__fahimAuth;
}
