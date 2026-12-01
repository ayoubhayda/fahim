import type { Metadata } from "next";
import { MapView } from "@/components/map/map-view";
import { requireViewer } from "@/lib/auth/session";
import { getPlaces } from "@/lib/data/catalog";
import { getMessages } from "@/lib/i18n";
import { isLocale, type Locale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[locale]/map">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getMessages(isLocale(locale) ? locale : "da").mapT };
}

export default async function MapPage({ params, searchParams }: PageProps<"/[locale]/map">) {
  const locale = (await params).locale as Locale;
  const viewer = await requireViewer(locale);
  const [places, query] = await Promise.all([getPlaces(), searchParams]);
  const filter = query.filter === "charge" ? "charge" : query.filter === "show" ? "show" : "all";
  return <MapView places={places} city={viewer.city ?? "casa"} filter={filter} />;
}
