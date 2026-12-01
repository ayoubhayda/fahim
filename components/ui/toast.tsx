"use client";

import { AlertCircle, Check } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Toast = { id: number; message: string; tone: "ok" | "error" };
const Ctx = createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});

/** Short confirmations and errors, announced to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const push = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    const id = next.current++;
    setToasts((list) => [...list.slice(-2), { id, message, tone }]);
    timers.current.set(id, setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), tone === "error" ? 5200 : 3400));
  }, []);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[70] flex flex-col items-center gap-2 px-4" aria-live="polite" role="status">
        {toasts.map((x) => (
          <div key={x.id} className={cn("pointer-events-auto flex max-w-md animate-pop items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-float", x.tone === "error" ? "bg-signal text-paper" : "bg-ink text-paper")}>
            {x.tone === "error" ? <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <Check className="mt-0.5 size-4 shrink-0" aria-hidden />}
            <span>{x.message}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
