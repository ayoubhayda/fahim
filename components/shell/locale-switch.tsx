"use client";

import { Check, Globe } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { Suspense } from "react";
import { saveLocale } from "@/lib/actions/account";
import { rememberLocale } from "@/lib/auth/actions";
import { cn } from "@/lib/cn";
import { localeMeta, locales, type Locale } from "@/lib/i18n/config";
import { useI18n } from "@/components/i18n-provider";

function useSwitchHref() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return (target: Locale) => {
    const rest = pathname.split("/").slice(2).join("/");
    return `/${target}${rest ? `/${rest}` : ""}${search ? `?${search}` : ""}`;
  };
}

function remember(locale: Locale) {
  void rememberLocale(locale);
  void saveLocale(locale);
}

function Menu({ tone }: { tone: "light" | "dark" }) {
  const { locale, t } = useI18n();
  const hrefFor = useSwitchHref();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium outline-none transition-colors", tone === "dark" ? "bg-paper/10 text-paper hover:bg-paper/20" : "border border-fog bg-paper text-ink hover:bg-snow")}
        aria-label={t.langLabel}
      >
        <Globe className="size-4" aria-hidden />
        <span>{localeMeta[locale].short}</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className="z-[60] min-w-44 animate-pop rounded-2xl border border-fog bg-paper p-1.5 shadow-float">
          {locales.map((l) => (
            <DropdownMenu.Item key={l} asChild>
              <Link
                href={hrefFor(l)}
                hrefLang={localeMeta[l].htmlLang}
                lang={localeMeta[l].htmlLang}
                onClick={() => remember(l)}
                className={cn("flex h-11 items-center justify-between gap-3 rounded-xl px-3 text-[0.9375rem] outline-none data-[highlighted]:bg-mist", l === locale && "font-medium")}
              >
                {localeMeta[l].label}
                {l === locale ? <Check className="size-4" aria-hidden /> : null}
              </Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function Pills() {
  const { locale, t } = useI18n();
  const hrefFor = useSwitchHref();
  return (
    <nav aria-label={t.langLabel} className="grid grid-cols-4 gap-1 rounded-full bg-mist p-1">
      {locales.map((l) => (
        <Link
          key={l}
          href={hrefFor(l)}
          hrefLang={localeMeta[l].htmlLang}
          lang={localeMeta[l].htmlLang}
          onClick={() => remember(l)}
          aria-current={l === locale ? "true" : undefined}
          title={localeMeta[l].label}
          className={cn("flex h-9 items-center justify-center rounded-full text-[0.8125rem] font-medium transition-colors", l === locale ? "bg-paper text-ink shadow-sm" : "text-stone hover:text-ink")}
        >
          {localeMeta[l].short}
        </Link>
      ))}
    </nav>
  );
}

/** Language switch: ع / دارجة / FR / EN. Keeps the person on the same screen. */
export function LocaleSwitch({ variant = "menu", tone = "light" }: { variant?: "menu" | "pills"; tone?: "light" | "dark" }) {
  // useSearchParams needs a Suspense boundary so the surrounding shell can be prerendered.
  return <Suspense fallback={<span className="inline-block h-10 w-16" />}>{variant === "pills" ? <Pills /> : <Menu tone={tone} />}</Suspense>;
}
