import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, as = "section", ...rest }: Omit<ComponentProps<"section">, "ref"> & { as?: "section" | "div" | "article" | "li" }) {
  const Tag = as as "section";
  return <Tag className={cn("rounded-card border border-fog bg-paper p-5 sm:p-6", className)} {...rest} />;
}

export function CardTitle({ children, className, icon, aside }: { children: ReactNode; className?: string; icon?: ReactNode; aside?: ReactNode }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {icon ? <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mist text-ink">{icon}</span> : null}
      <h2 className="min-w-0 flex-1 text-lg font-medium leading-snug">{children}</h2>
      {aside}
    </div>
  );
}

type Tone = "neutral" | "ink" | "outline" | "signal" | "signal-soft";
const tones: Record<Tone, string> = {
  neutral: "bg-mist text-graphite",
  ink: "bg-ink text-paper",
  outline: "border border-fog text-graphite",
  signal: "bg-signal text-paper",
  "signal-soft": "bg-signal-soft text-signal",
};

export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium leading-none", tones[tone], className)}>{children}</span>;
}

export function Progress({ value, tone = "ink", label }: { value: number; tone?: "ink" | "signal"; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn("h-full rounded-full transition-[width] duration-500", tone === "signal" ? "bg-signal" : "bg-ink")} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** A card that opens and closes. Native <details>, so it works before any script loads. */
/**
 * A card that folds. `desktopOpen` keeps folding for phones and shows the same content as a plain open card
 * from the desktop breakpoint, where there is room: one of the two is always `display: none`.
 */
export function Disclosure({ title, icon, aside, children, defaultOpen, id, desktopOpen }: { title: ReactNode; icon?: ReactNode; aside?: ReactNode; children: ReactNode; defaultOpen?: boolean; id?: string; desktopOpen?: boolean }) {
  const folding = (
    <details id={id} open={defaultOpen} className={cn("group rounded-card border border-fog bg-paper [&[open]>summary_.chev]:rotate-180", desktopOpen && "lg:hidden")}>
      <summary className="flex list-none items-center gap-2.5 rounded-card p-5 sm:p-6">
        {icon ? <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mist">{icon}</span> : null}
        <h2 className="min-w-0 flex-1 text-lg font-medium leading-snug">{title}</h2>
        {aside}
        <ChevronDown className="chev size-5 shrink-0 text-stone transition-transform duration-200" aria-hidden />
      </summary>
      <div className="px-5 pb-5 sm:px-6 sm:pb-6">{children}</div>
    </details>
  );
  if (!desktopOpen) return folding;
  return (
    <>
      {folding}
      <section className="hidden rounded-card border border-fog bg-paper lg:block">
        <div className="flex items-center gap-2.5 p-6">
          {icon ? <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mist">{icon}</span> : null}
          <h2 className="min-w-0 flex-1 text-lg font-medium leading-snug">{title}</h2>
          {aside}
        </div>
        <div className="px-6 pb-6">{children}</div>
      </section>
    </>
  );
}

export function Field({ label, hint, error, htmlFor, children, className }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[0.8125rem] font-medium text-stone">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[0.8125rem] text-signal" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[0.8125rem] text-stone">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "h-12 w-full min-w-0 rounded-inner border border-fog bg-paper px-4 text-ink placeholder:text-ash transition-colors hover:border-ash focus:border-ink focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ink/10 disabled:bg-mist disabled:text-stone";

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...rest} />;
}

export function Select({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <div className="relative min-w-0">
      <select className={cn(inputClass, "appearance-none pe-10", className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2 text-stone" aria-hidden />
    </div>
  );
}

export function Checkbox({ label, className, ...rest }: Omit<ComponentProps<"input">, "type"> & { label: ReactNode }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-3 rounded-inner border border-fog bg-paper p-4 text-sm leading-relaxed transition-colors has-[:checked]:border-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink/20", className)}>
      <input type="checkbox" className="peer sr-only" {...rest} />
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-ash bg-paper text-transparent transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper" aria-hidden>
        <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 6.2 5 8.5l4.5-5" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">{label}</span>
    </label>
  );
}

/** Pill that toggles (filters, time slots, days). */
export function Chip({ selected, className, children, ...rest }: ComponentProps<"button"> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40",
        selected ? "border-ink bg-ink text-paper" : "border-fog bg-paper text-ink hover:border-ash",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: ReactNode; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-inner bg-snow px-6 py-8 text-center">
      {icon ? <span className="flex size-12 items-center justify-center rounded-full bg-mist text-stone">{icon}</span> : null}
      <p className="font-medium">{title}</p>
      {body ? <p className="max-w-sm text-sm text-stone">{body}</p> : null}
      {action}
    </div>
  );
}

export function Note({ children, className, tone = "neutral" }: { children: ReactNode; className?: string; tone?: "neutral" | "signal" }) {
  return <p className={cn("text-[0.8125rem] leading-relaxed", tone === "signal" ? "text-signal" : "text-stone", className)}>{children}</p>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}
