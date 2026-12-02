import { z } from "zod";
import { loadSettings } from "@/lib/data/settings";
import { activeViewerFromRequest, json, sameOrigin } from "@/lib/http";
import { isLocale } from "@/lib/i18n/config";
import { guard, guardStatus } from "@/lib/security/arcjet";
import { consume } from "@/lib/services/usage";
import { speakable, synthesize, voiceAvailable } from "@/lib/voice/elevenlabs";
import { spokenText } from "@/lib/voice/spoken";

export const maxDuration = 60;

const bodySchema = z.object({ text: z.string().min(1).max(700), locale: z.string() });

/** Text to speech for Fahim's replies, one sentence or two at a time. Returns MP3. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const viewer = await activeViewerFromRequest(req);
  if (!viewer) return json({ error: "unauthorized" }, 401);
  if (!voiceAvailable()) return json({ error: "unavailable" }, 503);
  const gate = await guard("voice", viewer.userId, req);
  if (!gate.ok) return json({ error: gate.reason }, guardStatus(gate.reason));

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isLocale(parsed.data.locale)) return json({ error: "invalid" }, 400);
  const shown = speakable(parsed.data.text);
  if (!shown) return new Response(null, { status: 204 });
  // Arabic and Darija: figures are written out in words for the voice. The daily allowance still counts what the person reads.
  const text = spokenText(shown, parsed.data.locale);

  const settings = await loadSettings();
  if (!(await consume(viewer.userId, "tts_chars", shown.length, settings.limits.ttsCharsPerDay))) return json({ error: "quota" }, 429);
  try {
    const upstream = await synthesize(text, parsed.data.locale, req.signal);
    if (!upstream.ok || !upstream.body) {
      console.error("[voice] tts failed:", upstream.status, (await upstream.text()).slice(0, 200));
      return json({ error: "failed" }, 502);
    }
    return new Response(upstream.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  } catch (err) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    console.error("[voice]", (err as Error).message);
    return json({ error: "failed" }, 502);
  }
}
