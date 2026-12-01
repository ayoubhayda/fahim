"use client";

/**
 * Fahim's voice. Text arrives as it is written; it is cut into sentences, each sentence is turned
 * into audio on the server, and the clips are played back to back on one <audio> element.
 * Cutting by sentence is what makes him start speaking after about a second instead of after the whole reply.
 */

const BOUNDARY = /[.!?؟…:;\n]+["»”)]*\s+/g;
const FIRST_MIN = 24;
const NEXT_MIN = 70;
const MAX_CHUNK = 560;

function silentWav(): Blob {
  const samples = 2205; // 50 ms at 44.1 kHz, 8-bit mono
  const buf = new ArrayBuffer(44 + samples);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples, true);
  str(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 44100, true);
  v.setUint32(28, 44100, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, "data");
  v.setUint32(40, samples, true);
  new Uint8Array(buf, 44).fill(128);
  return new Blob([buf], { type: "audio/wav" });
}

export class Speaker {
  private audio: HTMLAudioElement | null = null;
  private queue: Array<Promise<string | null>> = [];
  private buffer = "";
  private spoken = 0;
  private playing = false;
  private inputOpen = false;
  private ctrl = new AbortController();
  private generation = 0;
  unlocked = false;
  /** Called when he starts or stops being audible. */
  onSpeaking: (speaking: boolean) => void = () => {};
  /** Called once a whole reply has been spoken (or skipped). */
  onFinished: () => void = () => {};
  /** Called when the voice service refuses (daily limit, service down). */
  onUnavailable: (reason: "quota" | "failed") => void = () => {};

  constructor(private locale: string) {}

  setLocale(locale: string) {
    this.locale = locale;
  }

  private element(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = "auto";
      this.audio.setAttribute("playsinline", "");
    }
    return this.audio;
  }

  /** Browsers only let a page play sound after a tap. Call this inside a tap handler. */
  async unlock(): Promise<boolean> {
    if (this.unlocked) return true;
    const el = this.element();
    const url = URL.createObjectURL(silentWav());
    try {
      el.src = url;
      await el.play();
      this.unlocked = true;
    } catch {
      this.unlocked = false;
    } finally {
      URL.revokeObjectURL(url);
    }
    return this.unlocked;
  }

  /** Start of a new reply. */
  begin() {
    this.stop();
    this.inputOpen = true;
  }

  push(delta: string) {
    if (!this.inputOpen) return;
    this.buffer += delta;
    this.drain(false);
  }

  /** End of the reply: speak whatever is left. */
  end() {
    if (!this.inputOpen) return;
    this.drain(true);
    this.inputOpen = false;
    if (!this.playing && !this.queue.length) this.onFinished();
  }

  /** Speak a complete text (used for short confirmations). */
  say(text: string) {
    this.begin();
    this.push(text);
    this.end();
  }

  stop() {
    this.generation++;
    this.ctrl.abort();
    this.ctrl = new AbortController();
    this.queue = [];
    this.buffer = "";
    this.spoken = 0;
    this.inputOpen = false;
    if (this.audio && !this.audio.paused) this.audio.pause();
    if (this.playing) {
      this.playing = false;
      this.onSpeaking(false);
    }
  }

  get busy() {
    return this.playing || this.queue.length > 0 || this.inputOpen;
  }

  private drain(final: boolean) {
    for (;;) {
      const min = this.spoken === 0 ? FIRST_MIN : NEXT_MIN;
      let cut = -1;
      BOUNDARY.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = BOUNDARY.exec(this.buffer))) {
        const end = m.index + m[0].length;
        if (end >= min) {
          cut = end;
          break;
        }
      }
      if (cut < 0 && this.buffer.length > MAX_CHUNK) cut = this.buffer.lastIndexOf(" ", MAX_CHUNK) > 0 ? this.buffer.lastIndexOf(" ", MAX_CHUNK) : MAX_CHUNK;
      if (cut < 0) break;
      this.enqueue(this.buffer.slice(0, cut));
      this.buffer = this.buffer.slice(cut);
    }
    if (final && this.buffer.trim()) {
      this.enqueue(this.buffer);
      this.buffer = "";
    }
  }

  private enqueue(text: string) {
    const clean = text.trim();
    if (!clean) return;
    this.spoken += clean.length;
    const signal = this.ctrl.signal;
    const clip = fetch("/api/voice/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: clean.slice(0, 700), locale: this.locale }), signal })
      .then(async (res) => {
        if (res.status === 204) return null;
        if (!res.ok) {
          this.onUnavailable(res.status === 429 ? "quota" : "failed");
          return null;
        }
        return URL.createObjectURL(await res.blob());
      })
      .catch(() => null);
    this.queue.push(clip);
    if (!this.playing) void this.next();
  }

  private async next() {
    const gen = this.generation;
    const clip = this.queue.shift();
    if (!clip) {
      if (this.playing) {
        this.playing = false;
        this.onSpeaking(false);
      }
      if (!this.inputOpen) this.onFinished();
      return;
    }
    if (!this.playing) {
      this.playing = true;
      this.onSpeaking(true);
    }
    const url = await clip;
    if (gen !== this.generation) {
      if (url) URL.revokeObjectURL(url);
      return;
    }
    if (!url) return void this.next();
    const el = this.element();
    await new Promise<void>((resolve) => {
      const done = () => {
        el.removeEventListener("ended", done);
        el.removeEventListener("error", done);
        el.removeEventListener("pause", onPause);
        resolve();
      };
      // A pause that is not the natural end means stop() was called.
      const onPause = () => {
        if (!el.ended) done();
      };
      el.addEventListener("ended", done);
      el.addEventListener("error", done);
      el.addEventListener("pause", onPause);
      el.src = url;
      el.play().catch(done);
    });
    URL.revokeObjectURL(url);
    if (gen !== this.generation) return;
    void this.next();
  }
}
