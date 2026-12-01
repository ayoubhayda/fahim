import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import { notFound } from "next/navigation";
import { I18nProvider } from "@/components/i18n-provider";
import { ToastProvider } from "@/components/ui/toast";
import { appBaseUrl } from "@/lib/env";
import { getMessages } from "@/lib/i18n";
import { isLocale, localeMeta, locales } from "@/lib/i18n/config";
import "../globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });
// No generated fallback face for the Arabic font: it would claim every character and hide Geist for Latin text.
const plexArabic = IBM_Plex_Sans_Arabic({ variable: "--font-plex-arabic", subsets: ["arabic"], weight: ["400", "500", "600"], display: "swap", adjustFontFallback: false });

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = getMessages(isLocale(locale) ? locale : "da");
  return {
    metadataBase: new URL(appBaseUrl()),
    title: { default: `${t.appName} · BYD Maroc`, template: `%s · ${t.appName}` },
    description: t.tagline,
    applicationName: "Fahim",
    appleWebApp: { capable: true, title: "Fahim", statusBarStyle: "default" },
    formatDetection: { telephone: false },
    alternates: { languages: Object.fromEntries(locales.map((l) => [localeMeta[l].htmlLang, `/${l}`])) },
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#fafafa",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The on-screen keyboard shrinks the page instead of covering the message box.
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const meta = localeMeta[locale];
  const messages = getMessages(locale);
  return (
    <html lang={meta.htmlLang} dir={meta.dir} data-scroll-behavior="smooth" className={`${geist.variable} ${geistMono.variable} ${plexArabic.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[80] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">
          {messages.skip}
        </a>
        <I18nProvider locale={locale} messages={messages}>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
