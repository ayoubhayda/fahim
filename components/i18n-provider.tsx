"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { fmt, type Messages } from "@/lib/i18n";
import { localeMeta, type Locale } from "@/lib/i18n/config";

type I18n = {
  locale: Locale;
  dir: "rtl" | "ltr";
  t: Messages;
  /** Fill {placeholders}. */
  f: (template: string, vars: Record<string, string | number>) => string;
  /** Whole number with thousands separators (Western digits in every language). */
  n: (value: number) => string;
  /** Prefix an in-app path with the current language. */
  href: (path: string) => string;
  /** YYYY-MM-DD → readable date. */
  d: (iso: string, opts?: Intl.DateTimeFormatOptions) => string;
};

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  const value = useMemo<I18n>(() => {
    const meta = localeMeta[locale];
    const nf = new Intl.NumberFormat(meta.intl, { maximumFractionDigits: 0 });
    return {
      locale,
      dir: meta.dir,
      t: messages,
      f: fmt,
      n: (v) => nf.format(Math.round(v)),
      href: (path) => `/${locale}${path === "/" ? "" : path}`,
      d: (iso, opts = { weekday: "long", day: "numeric", month: "long" }) => new Intl.DateTimeFormat(meta.intl, { timeZone: "UTC", ...opts }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`)),
    };
  }, [locale, messages]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n must be used inside <I18nProvider>");
  return v;
}
