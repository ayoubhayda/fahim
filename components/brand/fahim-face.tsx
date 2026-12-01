import { cn } from "@/lib/cn";
import { FAHIM_EYE_LEFT, FAHIM_EYE_RIGHT, FAHIM_HEAD, FAHIM_SPARKLE_BIG, FAHIM_SPARKLE_SMALL, FAHIM_VIEWBOX } from "./fahim-paths";

export type FahimMood = "idle" | "listening" | "thinking" | "speaking" | "still";

/**
 * The official Fahim mark, drawn inline so it takes the text colour and can come alive:
 * he blinks, and his two sparkles twinkle while he listens, thinks or speaks.
 */
export function FahimFace({ mood = "idle", className, title }: { mood?: FahimMood; className?: string; title?: string }) {
  const alive = mood !== "still";
  const busy = mood === "thinking" || mood === "speaking" || mood === "listening";
  const part = "[transform-box:fill-box] [transform-origin:center]";
  return (
    <svg viewBox={FAHIM_VIEWBOX} className={cn("fill-current", className)} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path fillRule="evenodd" d={FAHIM_HEAD} />
      <g className={cn(part, alive && "animate-blink")}>
        <path fillRule="evenodd" d={FAHIM_EYE_LEFT} />
        <path fillRule="evenodd" d={FAHIM_EYE_RIGHT} />
      </g>
      <path d={FAHIM_SPARKLE_BIG} className={cn(part, busy && "animate-twinkle")} style={mood === "thinking" ? { animationDuration: "1.1s" } : undefined} />
      <path d={FAHIM_SPARKLE_SMALL} className={cn(part, busy && "animate-twinkle")} style={{ animationDelay: "0.4s", ...(mood === "thinking" ? { animationDuration: "1.1s" } : {}) }} />
    </svg>
  );
}

/** The four-point star from Fahim's mark (Nejma means star): used as the app's one decorative motif. */
export function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("fill-current", className)} aria-hidden>
      <path d="M12 0c.6 6.9 5.1 11.4 12 12-6.9.6-11.400 5.100-12 12-.6-6.900-5.100-11.400-12-12C6.900 11.400 11.400 6.900 12 0Z" />
    </svg>
  );
}
