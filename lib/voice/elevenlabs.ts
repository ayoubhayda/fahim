import "server-only";
import { env } from "@/lib/env";
import { localeMeta, type Locale } from "@/lib/i18n/config";

const API = "https://api.elevenlabs.io/v1";

/** Voice and models can be changed without code: ELEVENLABS_VOICE_ID, ELEVENLABS_TTS_MODEL, ELEVENLABS_STT_MODEL. */
const voiceId = () => process.env.ELEVENLABS_VOICE_ID?.trim() || "nPczCjzI2devNBz1zQrb";
const ttsModel = () => process.env.ELEVENLABS_TTS_MODEL?.trim() || "eleven_turbo_v2_5";
const sttModel = () => process.env.ELEVENLABS_STT_MODEL?.trim() || "scribe_v2";

export const voiceAvailable = () => !!env.elevenLabsKey;

/** Speech to text. Darija and Arabic are both transcribed in Arabic script. */
export async function transcribe(audio: Blob, locale: Locale): Promise<string> {
  const form = new FormData();
  form.set("model_id", sttModel());
  form.set("language_code", localeMeta[locale].sttCode);
  form.set("tag_audio_events", "false");
  form.set("file", audio, `speech.${audio.type.includes("mp4") ? "mp4" : audio.type.includes("ogg") ? "ogg" : audio.type.includes("wav") ? "wav" : audio.type.includes("mpeg") ? "mp3" : "webm"}`);
  const res = await fetch(`${API}/speech-to-text`, { method: "POST", headers: { "xi-api-key": env.elevenLabsKey! }, body: form, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`speech-to-text failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { text?: string };
  return (json.text ?? "").replace(/\s+/g, " ").trim();
}

/** What gets spoken: no markdown leftovers, no emoji, no URLs read out letter by letter. */
export function speakable(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_#`>|~]/g, " ")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Text to speech, streamed as MP3 (plays in every mobile and desktop browser). */
export async function synthesize(text: string, locale: Locale, signal?: AbortSignal): Promise<Response> {
  const model = ttsModel();
  const body: Record<string, unknown> = { text, model_id: model, voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 1.05 } };
  // The fast multilingual models accept a language hint, which keeps Arabic from being read with another accent.
  if (/flash_v2_5|turbo_v2_5/.test(model)) body.language_code = localeMeta[locale].sttCode;
  return fetch(`${API}/text-to-speech/${encodeURIComponent(voiceId())}/stream?output_format=mp3_44100_64&optimize_streaming_latency=2`, {
    method: "POST",
    headers: { "xi-api-key": env.elevenLabsKey!, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify(body),
    signal: signal ?? AbortSignal.timeout(30_000),
  });
}
