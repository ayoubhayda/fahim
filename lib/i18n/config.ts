export const locales = ["da", "ar", "fr", "en"] as const;
export type Locale = (typeof locales)[number];

/** English is the default language, at the client's request. A visitor's own choice is remembered and wins. */
export const defaultLocale: Locale = "en";

export const LOCALE_COOKIE = "fahim_locale";

export const localeMeta: Record<
  Locale,
  { dir: "rtl" | "ltr"; htmlLang: string; intl: string; label: string; short: string; aiName: string; sttCode: string }
> = {
  da: {
    dir: "rtl",
    htmlLang: "ar-MA",
    intl: "ar-MA-u-nu-latn",
    label: "الدارجة",
    short: "دارجة",
    aiName: "Moroccan Darija written in Arabic script",
    sttCode: "ar",
  },
  ar: {
    dir: "rtl",
    htmlLang: "ar",
    intl: "ar-MA-u-nu-latn",
    label: "العربية",
    short: "ع",
    aiName: "Modern Standard Arabic",
    sttCode: "ar",
  },
  fr: { dir: "ltr", htmlLang: "fr", intl: "fr-FR", label: "Français", short: "FR", aiName: "French", sttCode: "fr" },
  en: { dir: "ltr", htmlLang: "en", intl: "en-GB", label: "English", short: "EN", aiName: "English", sttCode: "en" },
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (locales as readonly string[]).includes(v);
}

/** Latin-script locales read `fr`/`en` data fields; Arabic-script locales read `ar`. */
export function isLatin(locale: Locale): boolean {
  return locale === "fr" || locale === "en";
}

export type Localized = { ar: string; fr: string; en?: string };

/** Pick the right variant of a data string (catalog data is stored in ar / fr / en). */
export function pick(value: Localized | null | undefined, locale: Locale): string {
  if (!value) return "";
  if (locale === "en") return value.en ?? value.fr;
  if (locale === "fr") return value.fr;
  return value.ar;
}
