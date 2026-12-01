/**
 * Central, lazy access to environment variables.
 * Nothing here is ever sent to the browser except values prefixed NEXT_PUBLIC_.
 */

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. See README.md → Environment variables.`);
  return v;
}

function optional(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

const isLocalUrl = (u?: string) => !u || /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(u);

/**
 * Public base URL of the app.
 * On Vercel the localhost values from `.env.local` are ignored on purpose, so the
 * app works as soon as the same variables are pasted into the Vercel project.
 */
export function appBaseUrl(): string {
  const explicit = optional("BETTER_AUTH_URL") ?? optional("NEXT_PUBLIC_APP_URL");
  if (process.env.VERCEL) {
    if (!isLocalUrl(explicit)) return explicit!.replace(/\/$/, "");
    const host =
      (process.env.VERCEL_ENV === "production" ? optional("VERCEL_PROJECT_PRODUCTION_URL") : undefined) ??
      optional("VERCEL_BRANCH_URL") ??
      optional("VERCEL_URL");
    if (host) return `https://${host}`;
  }
  return (explicit ?? "http://localhost:3000").replace(/\/$/, "");
}

export const env = {
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  get databaseUrlUnpooled() {
    return optional("DATABASE_URL_UNPOOLED") ?? required("DATABASE_URL");
  },
  get authSecret() {
    return required("BETTER_AUTH_SECRET");
  },
  get anthropicKey() {
    return required("ANTHROPIC_API_KEY");
  },
  /**
   * Only for an Anthropic key scoped to the whole organization: the workspace each request runs in (wrkspc_…).
   * A key scoped to one workspace does not need it.
   */
  get anthropicWorkspaceId() {
    return optional("ANTHROPIC_WORKSPACE_ID");
  },
  get elevenLabsKey() {
    return optional("ELEVENLABS_API_KEY");
  },
  get arcjetKey() {
    return optional("ARCJET_KEY");
  },
  /** Main model for Fahim. Override with FAHIM_MODEL. */
  get fahimModel() {
    return optional("FAHIM_MODEL") ?? "claude-opus-5-5";
  },
  /** Reasoning effort for Fahim (low | medium | high). Chat replies are short, so low keeps voice snappy. */
  get fahimEffort() {
    const e = optional("FAHIM_EFFORT");
    return e === "medium" || e === "high" ? e : "low";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  get isVercel() {
    return !!process.env.VERCEL;
  },

  // ── Not available yet: adding the key(s) is enough, no code change ──
  /** SMS: Twilio (TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM) or Infobip (INFOBIP_API_KEY + INFOBIP_BASE_URL + INFOBIP_FROM). */
  get sms() {
    const twilio =
      optional("TWILIO_ACCOUNT_SID") && optional("TWILIO_AUTH_TOKEN") && (optional("TWILIO_FROM") || optional("TWILIO_MESSAGING_SERVICE_SID"))
        ? {
            provider: "twilio" as const,
            accountSid: optional("TWILIO_ACCOUNT_SID")!,
            authToken: optional("TWILIO_AUTH_TOKEN")!,
            from: optional("TWILIO_FROM"),
            messagingServiceSid: optional("TWILIO_MESSAGING_SERVICE_SID"),
          }
        : null;
    const infobip =
      optional("INFOBIP_API_KEY") && optional("INFOBIP_BASE_URL")
        ? {
            provider: "infobip" as const,
            apiKey: optional("INFOBIP_API_KEY")!,
            baseUrl: optional("INFOBIP_BASE_URL")!.replace(/\/$/, ""),
            from: optional("INFOBIP_FROM") ?? "Fahim",
          }
        : null;
    return twilio ?? infobip;
  },
  /** File storage: photos live in Postgres until BLOB_READ_WRITE_TOKEN (Vercel Blob) is added. */
  get blobToken() {
    return optional("BLOB_READ_WRITE_TOKEN");
  },
  /** Demo accounts (Salma, Youssef, sales-team view). Default: on while SMS is in demo mode, off once a provider is set. */
  get demoAccountsEnabled() {
    const flag = optional("FAHIM_DEMO_ACCOUNTS");
    if (flag === "on") return true;
    if (flag === "off") return false;
    return this.sms === null;
  },
};

export type SmsConfig = NonNullable<(typeof env)["sms"]>;
