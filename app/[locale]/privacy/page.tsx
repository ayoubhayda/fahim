import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FahimFace } from "@/components/brand/fahim-face";
import { FahimLogo } from "@/components/brand/fahim-logo";
import { LocaleSwitch } from "@/components/shell/locale-switch";
import { getMessages } from "@/lib/i18n";
import { isLocale, type Locale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getMessages(isLocale(locale) ? locale : "en").pvT };
}

/** How personal data is used (law 09-08), readable before signing in. */
export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const locale = (await params).locale as Locale;
  const t = getMessages(locale);
  const sections = [
    [t.pv1T, t.pv1B],
    [t.pv2T, t.pv2B],
    [t.pv3T, t.pv3B],
    [t.pv4T, t.pv4B],
    [t.pv5T, t.pv5B],
    [t.pv6T, t.pv6B],
  ];
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-fog/70 bg-snow/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
          <Link href={`/${locale}`} aria-label={t.back} className="-ms-2 flex size-10 items-center justify-center rounded-full hover:bg-mist">
            <ArrowLeft className="flip-rtl size-5" aria-hidden />
          </Link>
          <FahimLogo name={t.appName} />
          <LocaleSwitch />
        </div>
      </header>
      <main id="main" className="mx-auto max-w-2xl px-5 pb-16 pt-8">
        <h1 className="text-[2rem] font-normal leading-tight">{t.pvT}</h1>
        <p className="mt-3 text-lg leading-relaxed text-graphite">{t.pvIntro}</p>
        <div className="mt-8 flex flex-col gap-7">
          {sections.map(([title, body]) => (
            <section key={title}>
              <h2 className="text-lg font-medium">{title}</h2>
              <p className="mt-1.5 leading-relaxed text-graphite">{body}</p>
            </section>
          ))}
        </div>
        <p className="mt-10 flex items-start gap-3 rounded-card bg-mist p-5 leading-relaxed">
          <FahimFace className="size-7 shrink-0" mood="still" />
          {t.pvFahim}
        </p>
      </main>
    </div>
  );
}
