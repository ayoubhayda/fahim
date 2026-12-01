import { loadSettings } from "@/lib/data/settings";
import { activeViewerFromRequest, json, sameOrigin } from "@/lib/http";
import { isLocale } from "@/lib/i18n/config";
import { guard, guardStatus } from "@/lib/security/arcjet";
import { consume } from "@/lib/services/usage";
import { transcribe, voiceAvailable } from "@/lib/voice/elevenlabs";

export const maxDuration = 60;
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

/** Speech to text for the mic button and call mode. Body: the recorded audio; ?locale=da|ar|fr|en */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const viewer = await activeViewerFromRequest(req);
  if (!viewer) return json({ error: "unauthorized" }, 401);
  if (!voiceAvailable()) return json({ error: "unavailable" }, 503);
  const gate = await guard("voice", viewer.userId, req);
  if (!gate.ok) return json({ error: gate.reason }, guardStatus(gate.reason));

  const locale = new URL(req.url).searchParams.get("locale");
  if (!isLocale(locale)) return json({ error: "invalid" }, 400);
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!/^audio\/(webm|mp4|ogg|wav|mpeg|x-m4a|aac)$/.test(type)) return json({ error: "invalid" }, 415);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO_BYTES) return json({ error: "too_large" }, 413);
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength < 800) return json({ text: "" });
  if (bytes.byteLength > MAX_AUDIO_BYTES) return json({ error: "too_large" }, 413);

  const settings = await loadSettings();
  if (!(await consume(viewer.userId, "stt_requests", 1, settings.limits.sttPerDay))) return json({ error: "quota" }, 429);
  try {
    return json({ text: await transcribe(new Blob([bytes], { type }), locale) });
  } catch (err) {
    console.error("[voice]", (err as Error).message);
    return json({ error: "failed" }, 502);
  }
}
