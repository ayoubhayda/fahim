"use client";

/**
 * Microphone capture with end-of-speech detection: recording stops by itself a moment after the
 * person stops talking, so a conversation with Fahim needs no button between turns.
 */

export type RecordingEnd = "silence" | "manual" | "timeout" | "nospeech" | "cancelled";

export type Recording = {
  /** Stop now. `send: false` throws the audio away. */
  stop: (send?: boolean) => void;
};

export type RecordingOptions = {
  /** Give up if nobody speaks for this long. */
  noSpeechMs?: number;
  maxMs?: number;
  /** Silence after speech that ends the turn. */
  silenceMs?: number;
  onLevel?: (level: number) => void;
  onSpeech?: () => void;
  onEnd: (audio: Blob | null, why: RecordingEnd) => void;
};

export function micSupported(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
}

const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

/** Rejects with a DOMException when the microphone is refused or missing. */
export async function startRecording(opts: RecordingOptions): Promise<Recording> {
  const { noSpeechMs = 8000, maxMs = 45000, silenceMs = 1100 } = opts;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  const mime = MIME_TYPES.find((m) => MediaRecorder.isTypeSupported(m));
  const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };

  const AC: typeof AudioContext = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  void ctx.resume().catch(() => {});
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);

  const startedAt = performance.now();
  let floor = 0.008;
  let voiced = 0;
  let spoke = false;
  let lastVoice = 0;
  let finished = false;
  let send = true;
  let why: RecordingEnd = "manual";

  const finish = (reason: RecordingEnd, keep: boolean) => {
    if (finished) return;
    finished = true;
    why = reason;
    send = keep;
    clearInterval(timer);
    try {
      recorder.stop();
    } catch {
      cleanup();
      opts.onEnd(null, reason);
    }
  };

  const cleanup = () => {
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close().catch(() => {});
  };

  recorder.onstop = () => {
    cleanup();
    const blob = send && chunks.length ? new Blob(chunks, { type: recorder.mimeType || mime || "audio/webm" }) : null;
    opts.onEnd(blob, why);
  };

  const TICK = 50;
  const timer = setInterval(() => {
    analyser.getByteTimeDomainData(samples);
    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
      const x = (samples[i] - 128) / 128;
      sum += x * x;
    }
    const rms = Math.sqrt(sum / samples.length);
    const now = performance.now();
    const elapsed = now - startedAt;
    // Learn the room's noise from the quiet moments, then ask for clearly more than that.
    if (!spoke && elapsed < 400) floor = Math.max(floor, Math.min(rms * 1.2, 0.03));
    const threshold = Math.max(0.018, floor * 2.2);
    opts.onLevel?.(Math.min(1, rms * 6));
    if (rms > threshold) {
      voiced += TICK;
      lastVoice = now;
      if (!spoke && voiced >= 150) {
        spoke = true;
        opts.onSpeech?.();
      }
    } else if (!spoke) {
      voiced = Math.max(0, voiced - TICK / 2);
    }
    if (spoke && now - lastVoice > silenceMs) return finish("silence", true);
    if (!spoke && elapsed > noSpeechMs) return finish("nospeech", false);
    if (elapsed > maxMs) return finish("timeout", spoke);
  }, TICK);

  recorder.start(250);
  return { stop: (keep = true) => finish(keep ? "manual" : "cancelled", keep) };
}

/** Sends a recording to be written down. Returns "" when nothing intelligible was said. */
export async function transcribe(audio: Blob, locale: string): Promise<{ ok: true; text: string } | { ok: false; error: "quota" | "rate_limited" | "failed" }> {
  try {
    const res = await fetch(`/api/voice/stt?locale=${locale}`, { method: "POST", headers: { "content-type": audio.type || "audio/webm" }, body: audio });
    if (res.status === 429) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: body.error === "quota" ? "quota" : "rate_limited" };
    }
    if (!res.ok) return { ok: false, error: "failed" };
    const body = (await res.json()) as { text?: string };
    return { ok: true, text: (body.text ?? "").trim() };
  } catch {
    return { ok: false, error: "failed" };
  }
}
