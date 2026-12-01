export type LatLng = { lat: number; lng: number };

/** Great-circle distance in km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function sortByDistance<T extends LatLng>(items: T[], from: LatLng): Array<T & { km: number }> {
  return items.map((p) => ({ ...p, km: distanceKm(from, p) })).sort((x, y) => x.km - y.km);
}

export function directionsUrl(p: LatLng & { mapsUrl?: string | null }): string {
  return p.mapsUrl ?? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
}
