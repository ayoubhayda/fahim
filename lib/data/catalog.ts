import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/lib/db";
import { carModels, places, type ChargerInfo, type ModelSpecs, type ModelTrim, type Powertrain } from "@/lib/db/schema";
import type { Localized } from "@/lib/i18n/config";

export type CarModel = {
  id: string;
  name: string;
  powertrain: Powertrain;
  bodyClass: Localized;
  shape: string;
  priceFromMad: number | null;
  trims: ModelTrim[];
  specs: ModelSpecs;
  highlight: Localized;
  imageUrl: string | null;
  verifiedAt: string | null;
};

export type Place = {
  id: string;
  type: "showroom" | "charger";
  name: Localized;
  address: Localized;
  city: string | null;
  lat: number;
  lng: number;
  approx: boolean;
  phone: string | null;
  services: Array<"service" | "visit" | "test">;
  charger: ChargerInfo | null;
  mapsUrl: string | null;
};

export async function loadModels(): Promise<CarModel[]> {
  const rows = await getDb().select().from(carModels).where(eq(carModels.active, true)).orderBy(asc(carModels.sort));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    powertrain: r.powertrain,
    bodyClass: r.bodyClass,
    shape: r.shape,
    priceFromMad: r.priceFromMad,
    trims: r.trims,
    specs: r.specs,
    highlight: r.highlight,
    imageUrl: r.imageUrl,
    verifiedAt: r.verifiedAt,
  }));
}

export async function loadPlaces(): Promise<Place[]> {
  const rows = await getDb().select().from(places).where(eq(places.active, true));
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    name: r.name,
    address: r.address,
    city: r.city,
    lat: r.lat,
    lng: r.lng,
    approx: r.approx,
    phone: r.phone,
    services: r.services,
    charger: r.charger,
    mapsUrl: r.mapsQuery,
  }));
}

/** The BYD range sold in Morocco. */
export async function getModels(): Promise<CarModel[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return loadModels();
}

/** Showrooms and charging points. */
export async function getPlaces(): Promise<Place[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  return loadPlaces();
}

export async function getShowrooms(): Promise<Place[]> {
  return (await getPlaces()).filter((p) => p.type === "showroom");
}
