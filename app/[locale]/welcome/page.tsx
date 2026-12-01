import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CarVisual } from "@/components/brand/car-shape";
import { FahimFace, Sparkle } from "@/components/brand/fahim-face";
import { LocaleSwitch } from "@/components/shell/locale-switch";
import { Skeleton } from "@/components/ui/primitives";
import { WelcomeFlow } from "@/components/welcome/welcome-flow";
import { getViewer } from "@/lib/auth/session";
import { getModels } from "@/lib/data/catalog";
import { getSettings } from "@/lib/data/settings";
import { env } from "@/lib/env";
import { getMessages } from "@/lib/i18n";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { formatPhone } from "@/lib/phone";
import { smsDemoMode } from "@/lib/sms";

export async function generateMetadata({ params }: PageProps<"/[locale]/welcome">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getMessages(isLocale(locale) ? locale : "en").wT };
}

export default async function WelcomePage({ params }: PageProps<"/[locale]/welcome">) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = getMessages(locale);
  return (
    <div className="min-h-dvh bg-ink lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:bg-snow 2xl:grid-cols-[minmax(0,1fr)_minmax(0,40rem)]">
      {/* Fahim introduces himself */}
      <div className="on-ink relative flex flex-col overflow-hidden bg-ink px-6 pb-10 pt-[max(1rem,env(safe-area-inset-top))] text-paper lg:min-h-dvh lg:justify-between lg:p-12 2xl:p-16">
        <div className="flex items-center justify-end">
          <LocaleSwitch tone="dark" />
        </div>
        <div className="mt-8 flex flex-col items-start gap-5 lg:mt-0">
          <div className="relative">
            <FahimFace className="size-24 lg:size-40 2xl:size-48" title={t.appName} />
          </div>
          <div>
            <h1 className="text-[2rem] font-normal leading-tight lg:text-5xl lg:leading-[1.1] 2xl:text-6xl 2xl:leading-[1.08]">{t.wT}</h1>
            <p className="mt-2 text-lg text-paper/70 lg:text-xl 2xl:mt-3 2xl:text-2xl">{t.wS}</p>
          </div>
        </div>
        <div className="mt-6 hidden items-end justify-between gap-8 lg:flex">
          <p className="flex max-w-[15rem] items-start gap-2 pb-3 text-sm leading-relaxed text-paper/50 xl:max-w-xs">
            <Sparkle className="mt-1 size-3 shrink-0" />
            {t.fQuote}
          </p>
          {/* A brand picture, not catalogue data: the page shell stays static. */}
          <CarVisual shape="coupe" imageUrl="/cars/sealion-7.webp" name="Sealion 7" className="-me-4 hidden w-[58%] max-w-[46rem] shrink-0 xl:block 2xl:-me-6" sizes="(min-width: 1280px) 45vw, 1px" />
        </div>
        <Sparkle className="pointer-events-none absolute -end-6 top-24 size-28 text-paper/[0.06] lg:end-10 lg:top-40 lg:size-56 2xl:end-16 2xl:size-72" />
      </div>

      {/* Sign-in */}
      <main id="main" className="-mt-5 min-h-[60dvh] rounded-t-[1.75rem] bg-snow px-5 pb-10 pt-6 lg:mt-0 lg:flex lg:min-h-dvh lg:flex-col lg:justify-center lg:rounded-none lg:px-12">
        <div className="mx-auto w-full max-w-md">
          <Suspense
            fallback={
              <div className="flex flex-col gap-4" aria-busy="true">
                <Skeleton className="h-36 w-full !rounded-[1.5rem]" />
                <Skeleton className="h-56 w-full !rounded-[1.5rem]" />
              </div>
            }
          >
            <Gate locale={locale} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function Gate({ locale }: { locale: Locale }) {
  const viewer = await getViewer();
  if (viewer?.kind && viewer.consents.data_processing.granted) redirect(`/${locale}`);
  if (viewer?.role === "staff") redirect(`/${locale}/team`);
  const [settings, models] = await Promise.all([getSettings(), getModels()]);
  return (
    <WelcomeFlow
      signedInPhone={viewer ? formatPhone(viewer.phone) || "…" : null}
      demoAccounts={env.demoAccountsEnabled}
      smsDemo={smsDemoMode()}
      guestMarketingRequired={settings.consent.guestMarketingRequired}
      models={models.map((m) => ({ id: m.id, name: m.name }))}
    />
  );
}
