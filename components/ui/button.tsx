import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "inverse" | "inverse-ghost";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-[background-color,color,border-color,transform,opacity] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-graphite",
  secondary: "bg-mist text-ink hover:bg-fog",
  outline: "border border-fog bg-paper text-ink hover:border-ash hover:bg-snow",
  ghost: "text-ink hover:bg-mist",
  danger: "bg-signal text-paper hover:bg-[#b42318]",
  inverse: "bg-paper text-ink hover:bg-mist",
  "inverse-ghost": "border border-paper/20 bg-paper/10 text-paper hover:bg-paper/20",
};
const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-sm",
  md: "h-12 px-5 text-[0.9375rem]",
  lg: "h-14 px-6 text-base",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-e-transparent", className)} aria-hidden />;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean; icon?: ReactNode };

export function Button({ variant = "primary", size = "md", loading, icon, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

export function ButtonLink({ variant = "primary", size = "md", className, icon, children, ...rest }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size; icon?: ReactNode }) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

/** External link (WhatsApp, phone, maps) styled as a button. */
export function ButtonAnchor({ variant = "primary", size = "md", className, icon, children, ...rest }: ComponentProps<"a"> & { variant?: Variant; size?: Size; icon?: ReactNode }) {
  const external = typeof rest.href === "string" && /^https?:/.test(rest.href);
  return (
    <a className={buttonClass(variant, size, className)} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...rest}>
      {icon}
      {children}
    </a>
  );
}

const iconBase = "inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-40";
const iconVariants = {
  plain: "text-ink hover:bg-mist",
  soft: "bg-mist text-ink hover:bg-fog",
  outline: "border border-fog bg-paper text-ink hover:bg-snow",
  solid: "bg-ink text-paper hover:bg-graphite",
  inverse: "bg-paper/10 text-paper hover:bg-paper/20",
  active: "bg-ink text-paper",
};

export function IconButton({ label, variant = "plain", className, children, type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; variant?: keyof typeof iconVariants }) {
  return (
    <button type={type} aria-label={label} title={label} className={cn(iconBase, iconVariants[variant], className)} {...rest}>
      {children}
    </button>
  );
}

export function iconButtonClass(variant: keyof typeof iconVariants = "plain", className?: string) {
  return cn(iconBase, iconVariants[variant], className);
}
