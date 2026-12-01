import "server-only";
import { env, type SmsConfig } from "@/lib/env";

export type SmsResult = { delivered: boolean; provider: "twilio" | "infobip" | "demo" };

/** True while no SMS provider key is configured: codes are shown on screen instead of being sent. */
export function smsDemoMode(): boolean {
  return env.sms === null;
}

/**
 * Sends a text message through the configured provider.
 * Adding the provider's keys (see README) is all it takes to leave demo mode.
 */
export async function sendSms(to: string, body: string): Promise<SmsResult> {
  const cfg = env.sms;
  if (!cfg) return { delivered: false, provider: "demo" };
  if (cfg.provider === "twilio") await sendTwilio(cfg, to, body);
  else await sendInfobip(cfg, to, body);
  return { delivered: true, provider: cfg.provider };
}

async function sendTwilio(cfg: Extract<SmsConfig, { provider: "twilio" }>, to: string, body: string) {
  const form = new URLSearchParams({ To: to, Body: body });
  if (cfg.messagingServiceSid) form.set("MessagingServiceSid", cfg.messagingServiceSid);
  else if (cfg.from) form.set("From", cfg.from);
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.accountSid)}/Messages.json`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: form,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Twilio SMS failed (${res.status})`);
}

async function sendInfobip(cfg: Extract<SmsConfig, { provider: "infobip" }>, to: string, body: string) {
  const res = await fetch(`${cfg.baseUrl.startsWith("http") ? cfg.baseUrl : `https://${cfg.baseUrl}`}/sms/2/text/advanced`, {
    method: "POST",
    headers: { authorization: `App ${cfg.apiKey}`, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ messages: [{ from: cfg.from, destinations: [{ to: to.replace(/^\+/, "") }], text: body }] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Infobip SMS failed (${res.status})`);
}
