"use client";

import { ChevronDown, Mic, PhoneOff, Send, Square } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { FahimFace } from "@/components/brand/fahim-face";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";

export type CallState = "idle" | "listening" | "thinking" | "speaking" | "nomic";

type Props = {
  state: CallState;
  /** What Fahim is saying (or last said). */
  reply: string;
  /** What the person last said. */
  heard: string;
  error: string | null;
  /** The orb's ring follows the microphone level through the CSS variable --lvl on this element. */
  orbRef: RefObject<HTMLDivElement | null>;
  onOrb: () => void;
  onEnd: () => void;
  onMinimise: () => void;
  onType: (text: string) => void;
};

/** Call mode: a hands-free spoken conversation. Fahim listens, answers aloud, then listens again. */
export function CallOverlay({ state, reply, heard, error, orbRef, onOrb, onEnd, onMinimise, onType }: Props) {
  const { t } = useI18n();
  const [typed, setTyped] = useState("");
  const replyRef = useRef<HTMLParagraphElement>(null);
  const label = { idle: t.callIdle, listening: t.callListening, thinking: t.callThinking, speaking: t.callSpeaking, nomic: t.callIdle }[state];
  const mood = state === "nomic" ? "idle" : state;

  useEffect(() => {
    replyRef.current?.scrollTo({ top: replyRef.current.scrollHeight });
  }, [reply]);

  // Keep the screen awake during a call where the browser allows it.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock
      ?.request("screen")
      .then((l) => (lock = l))
      .catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, []);

  return (
    <div className="on-ink fixed inset-0 z-50 flex animate-fade flex-col bg-ink text-paper" role="dialog" aria-modal="true" aria-label={t.callT} data-testid="call" data-state={state}>
      <div className="flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onMinimise} aria-label={t.minimise} className="flex size-11 items-center justify-center rounded-full bg-paper/10 hover:bg-paper/20">
          <ChevronDown className="size-5" aria-hidden />
        </button>
        <p className="text-sm font-medium text-paper/70">{t.callT}</p>
        <span className="size-11" aria-hidden />
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6">
        <div ref={orbRef} className="relative flex size-44 items-center justify-center sm:size-52" style={{ "--lvl": 0 } as React.CSSProperties}>
          <span className={cn("absolute inset-0 rounded-full border border-paper/25 transition-transform duration-100", state === "speaking" ? "animate-ring" : state !== "listening" && "opacity-40")} style={state === "listening" ? { transform: "scale(calc(1 + var(--lvl) * 0.3))" } : undefined} aria-hidden />
          <span className={cn("absolute inset-4 rounded-full border border-paper/15", state === "speaking" && "animate-ring [animation-delay:400ms]")} aria-hidden />
          <button
            type="button"
            onClick={onOrb}
            aria-label={state === "listening" ? t.micStop : state === "speaking" ? t.stopGen : t.callReady}
            className={cn("relative flex size-32 items-center justify-center rounded-full bg-paper text-ink transition-transform active:scale-95 sm:size-36", state === "thinking" && "animate-breathe")}
          >
            <FahimFace className="size-20 sm:size-24" mood={mood} />
          </button>
        </div>

        <p className="text-lg font-medium" aria-live="polite" data-testid="call-state">
          {label}
        </p>

        <div className="flex w-full max-w-md flex-col items-center gap-3 text-center">
          {heard ? (
            <p className="line-clamp-2 text-sm text-paper/50" dir="auto">
              <span className="text-paper/40">{t.callYou}: </span>
              {heard}
            </p>
          ) : null}
          {error ? (
            <p className="rounded-2xl bg-paper/10 px-4 py-3 text-[0.9375rem]">{error}</p>
          ) : (
            <p ref={replyRef} className="no-scrollbar max-h-[30dvh] overflow-y-auto whitespace-pre-wrap text-lg leading-relaxed text-paper/90" dir="auto" data-testid="call-reply">
              {reply || (state === "nomic" ? t.callNoMic : state === "idle" ? t.tapTalk : "")}
            </p>
          )}
        </div>
      </div>

      <div className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {state === "nomic" ? (
          <form
            className="mx-auto mb-5 flex max-w-md items-center gap-2 rounded-full bg-paper/10 p-1.5 ps-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!typed.trim()) return;
              onType(typed.trim());
              setTyped("");
            }}
          >
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t.ph} aria-label={t.ph} className="min-w-0 flex-1 bg-transparent text-base text-paper outline-none placeholder:text-paper/40" />
            <button type="submit" aria-label={t.send} className="flex size-11 items-center justify-center rounded-full bg-paper text-ink disabled:opacity-40" disabled={!typed.trim()}>
              <Send className="flip-rtl size-5" aria-hidden />
            </button>
          </form>
        ) : (
          <p className="mb-5 text-center text-[0.8125rem] text-paper/45">{state === "listening" ? t.callTapStop : t.callAuto}</p>
        )}
        <div className="mx-auto flex max-w-md items-center justify-center gap-6">
          {state !== "nomic" ? (
            <button type="button" onClick={onOrb} className="flex h-16 min-w-16 items-center justify-center gap-2 rounded-full bg-paper/15 px-6 font-medium hover:bg-paper/20" data-testid="call-mic">
              {state === "listening" || state === "speaking" ? <Square className="size-5 fill-current" aria-hidden /> : <Mic className="size-6" aria-hidden />}
              <span className="text-[0.9375rem]">{state === "listening" ? t.micStop : state === "speaking" ? t.stopGen : t.micStart}</span>
            </button>
          ) : null}
          <button type="button" onClick={onEnd} className="flex h-16 items-center justify-center gap-2 rounded-full bg-signal px-6 font-medium text-paper hover:brightness-110" data-testid="call-end">
            <PhoneOff className="size-6" aria-hidden />
            <span className="text-[0.9375rem]">{t.endCall}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
