import type { Metadata } from "next";
import { CarsView } from "@/components/cars/cars-view";
import { requireViewer } from "@/lib/auth/session";
import { getModels } from "@/lib/data/catalog";
import { getSettings } from "@/lib/data/settings";
import { formatNumber } from "@/lib/domain/dates";
import { fmt, getMessages } from "@/lib/i18n";
import { isLocale, localeMeta, type Locale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[locale]/cars">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getMessages(isLocale(locale) ? locale : "da").carsT };
}

export default async function CarsPage({ params }: PageProps<"/[locale]/cars">) {
  const locale = (await params).locale as Locale;
  await requireViewer(locale);
  const [models, settings] = await Promise.all([getModels(), getSettings()]);
  const t = getMessages(locale);
  const n = (v: number) => formatNumber(v, localeMeta[locale].intl);
  const term = (x: { years: number; km: number }) => `${fmt(t.yearsShort, { y: x.years })} / ${n(x.km)} ${t.unitKm}`;
  return <CarsView models={models} canTest warrantyText={`${term(settings.warranty.vehicle)} · ${t.wBat} ${term(settings.warranty.battery)}`} />;
}
