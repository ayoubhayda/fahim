"use client";

import { useCallback, useRef, useState } from "react";
import type { MessagePart } from "@/lib/db/schema";

export type UiMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  parts: MessagePart[];
  via?: string;
  /** Fahim is still writing this one. */
  pending?: boolean;
  /** The reply failed: "busy", "quota", "rate_limited" or "failed". */
  error?: string;
};

export type SendInput = {
  text: string;
  imageIds?: string[];
  via?: "text" | "voice" | "action";
  mode?: "chat" | "call";
  step?: { id: string; answer: "fixed" | "not_fixed" | "photo" };
};

export type SendHandlers = {
  onDelta?: (text: string) => void;
  onPart?: (part: MessagePart) => void;
  /** Always called once, whether the reply succeeded or not. */
  onSettled?: (result: { ok: boolean; text: string; error?: string }) => void;
};

type ServerEvent =
  | { type: "start"; userMessageId: string }
  | { type: "delta"; text: string }
  | { type: "part"; part: MessagePart }
  | { type: "done"; id: string | null; text: string; parts: MessagePart[] }
  | { type: "error"; code: string };

let localId = 0;
const nextId = () => `local-${Date.now()}-${++localId}`;

/** The conversation on screen, and the streaming connection to Fahim. */
export function useChat(initial: UiMessage[], locale: string) {
  const [messages, setMessages] = useState<UiMessage[]>(initial);
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);

  const send = useCallback(
    async (input: SendInput, handlers: SendHandlers = {}) => {
      if (busyRef.current) return false;
      const text = input.text.trim();
      const imageIds = input.imageIds ?? [];
      if (!text && !imageIds.length) return false;
      busyRef.current = true;
      setBusy(true);

      const userId = nextId();
      const botId = nextId();
      setMessages((list) => [
        ...list.map((m) => (input.step && m.parts.some((p) => p.type === "step" && p.id === input.step!.id) ? { ...m, parts: m.parts.map((p) => (p.type === "step" && p.id === input.step!.id ? { ...p, answer: input.step!.answer } : p)) } : m)),
        { id: userId, role: "user", text, parts: imageIds.map((fileId) => ({ type: "image" as const, fileId })), via: input.via ?? "text" },
        { id: botId, role: "assistant", text: "", parts: [], pending: true },
      ]);
      const patch = (fn: (m: UiMessage) => UiMessage) => setMessages((list) => list.map((m) => (m.id === botId ? fn(m) : m)));

      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let full = "";
      let settled = false;
      const settle = (ok: boolean, error?: string) => {
        if (settled) return;
        settled = true;
        handlers.onSettled?.({ ok, text: full, error });
      };
      const fail = (code: string) => {
        patch((m) => (m.text || m.parts.length ? { ...m, pending: false } : { ...m, pending: false, error: code }));
        settle(false, code);
      };

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, imageIds, via: input.via ?? "text", mode: input.mode ?? "chat", locale, step: input.step }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          fail(res.status === 429 ? (body.error === "quota" ? "quota" : "rate_limited") : res.status === 401 ? "unauthorized" : "failed");
          return false;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finished = false;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let cut: number;
          while ((cut = buffer.indexOf("\n\n")) >= 0) {
            const frame = buffer.slice(0, cut);
            buffer = buffer.slice(cut + 2);
            const line = frame.split("\n").find((l) => l.startsWith("data: "));
            if (!line) continue;
            let event: ServerEvent;
            try {
              event = JSON.parse(line.slice(6)) as ServerEvent;
            } catch {
              continue;
            }
            if (event.type === "delta") {
              full += event.text;
              const snapshot = full;
              patch((m) => ({ ...m, text: snapshot }));
              handlers.onDelta?.(event.text);
            } else if (event.type === "part") {
              const part = event.part;
              patch((m) => ({ ...m, parts: [...m.parts, part] }));
              handlers.onPart?.(part);
            } else if (event.type === "done") {
              finished = true;
              full = event.text;
              const final = event;
              patch((m) => ({ ...m, id: final.id ?? m.id, text: final.text, parts: final.parts, pending: false }));
              settle(true);
            } else if (event.type === "error") {
              finished = true;
              fail(event.code);
            }
          }
        }
        if (!finished) fail("failed");
        return finished;
      } catch {
        // Stopped by the person: keep what was written. Anything else is a network failure.
        if (ctrl.signal.aborted) {
          patch((m) => ({ ...m, pending: false }));
          setMessages((list) => list.filter((m) => m.id !== botId || m.text || m.parts.length));
          settle(false, "stopped");
        } else fail("offline");
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
        abortRef.current = null;
      }
    },
    [locale],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
  }, []);

  return { messages, busy, send, stop, reset };
}
