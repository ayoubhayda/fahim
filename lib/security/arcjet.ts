import "server-only";
import arcjet, { detectBot, shield, slidingWindow, tokenBucket, request as arcjetRequest, type ArcjetNextRequest } from "@arcjet/next";
import { env } from "@/lib/env";

/**
 * Bot and abuse protection (Arcjet) in front of everything that costs money or writes data.
 * ARCJET_MODE: LIVE (default) blocks, DRY_RUN only logs, OFF disables (used by automated tests).
 * Per-user daily quotas in the database (lib/services/usage.ts) apply on top of this.
 */
type Mode = "LIVE" | "DRY_RUN";
const rawMode = (process.env.ARCJET_MODE ?? "LIVE").toUpperCase();
const mode: Mode = rawMode === "DRY_RUN" ? "DRY_RUN" : "LIVE";
const enabled = () => rawMode !== "OFF" && !!env.arcjetKey;

export type GuardKind = "auth" | "chat" | "voice" | "upload" | "action";

function build() {
  // Signed-in traffic is limited per account; sign-in itself (no account yet) per network address.
  const base = arcjet({
    key: env.arcjetKey!,
    characteristics: ["fingerprint"],
    rules: [shield({ mode })],
  });
  const byAddress = arcjet({
    key: env.arcjetKey!,
    characteristics: ["ip.src"],
    rules: [shield({ mode })],
  });
  const bots = detectBot({ mode, allow: [] });
  return {
    // Sign-in: a bounded number of attempts per network address, no automated clients.
    // (Codes are also limited per phone number in the database.)
    auth: byAddress.withRule(bots).withRule(slidingWindow({ mode, interval: "10m", max: 30 })),
    // Chat with Fahim: a burst of messages, then a steady refill.
    chat: base.withRule(bots).withRule(tokenBucket({ mode, refillRate: 12, interval: "1m", capacity: 24 })),
    voice: base.withRule(bots).withRule(tokenBucket({ mode, refillRate: 40, interval: "1m", capacity: 80 })),
    upload: base.withRule(bots).withRule(slidingWindow({ mode, interval: "10m", max: 40 })),
    action: base.withRule(bots).withRule(slidingWindow({ mode, interval: "1m", max: 40 })),
  };
}

let instances: ReturnType<typeof build> | undefined;

export type GuardResult = { ok: true } | { ok: false; reason: "rate_limit" | "bot" | "blocked" };

/**
 * `id` identifies who is being limited: the user id when signed in, otherwise left to the client IP.
 * Works in route handlers (pass the Request) and in server actions (omit it).
 */
export async function guard(kind: GuardKind, id: string | null, req?: Request): Promise<GuardResult> {
  if (!enabled()) return { ok: true };
  try {
    instances ??= build();
    const r: ArcjetNextRequest = (req as unknown as ArcjetNextRequest) ?? (await arcjetRequest());
    const fingerprint = id ?? "anonymous-ip";
    const decision =
      kind === "auth"
        ? await instances.auth.protect(r)
        : kind === "chat" || kind === "voice"
          ? await instances[kind].protect(r, { fingerprint, requested: 1 })
          : await instances[kind].protect(r, { fingerprint });
    if (decision.isDenied()) {
      console.warn(`[arcjet] ${kind} request refused: ${decision.reason.type}`);
      if (decision.reason.isRateLimit()) return { ok: false, reason: "rate_limit" };
      if (decision.reason.isBot()) return { ok: false, reason: "bot" };
      return { ok: false, reason: "blocked" };
    }
    return { ok: true };
  } catch (err) {
    // Arcjet is designed to fail open; our own quotas still apply.
    console.error("[arcjet]", (err as Error).message);
    return { ok: true };
  }
}

export function guardStatus(reason: "rate_limit" | "bot" | "blocked"): number {
  return reason === "rate_limit" ? 429 : 403;
}
