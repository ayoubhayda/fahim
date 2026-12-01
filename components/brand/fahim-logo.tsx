import { cn } from "@/lib/cn";
import { FahimFace } from "./fahim-face";

/**
 * Fahim's logo: his mark and his name, in the current text colour.
 * The only logo in the interface, so the black-and-white identity stays quiet.
 */
export function FahimLogo({ name, size = "md", className }: { name: string; size?: "md" | "lg"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center", size === "lg" ? "gap-2.5" : "gap-2", className)}>
      <FahimFace mood="still" className={size === "lg" ? "size-9" : "size-7"} />
      <span className={cn("font-medium leading-none tracking-tight", size === "lg" ? "text-[1.375rem]" : "text-lg")}>{name}</span>
    </span>
  );
}
