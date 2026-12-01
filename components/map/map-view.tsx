"use client";

import { BatteryCharging, CalendarPlus, CarFront, ExternalLink, LocateFixed, Navigation, Phone, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import { Button, ButtonAnchor, ButtonLink } from "@/components/ui/button";
import { Badge, Chip, EmptyState, Note, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Place } from "@/lib/data/catalog";
import { CITIES, getCity } from "@/lib/domain/cities";
import { directionsUrl, distanceKm } from "@/lib/domain/geo";
import { pick } from "@/lib/i18n/config";
import { formatPhone } from "@/lib/phone";
import { MapCanvas, type MapPoint } from "./map-canvas";

type Filter = "all" | "show" | "charge";
const PAGE = 10;

export function MapView({ places, city: initialCity, filter: initialFilter }: { places: Place[]; city: string; filter: Filter }) {
  const { t, f, n, locale, href } = useI18n();
  const toast = useToast();
  const [city, setCity] = useState(getCity(initialCity).id as string);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [selected, setSelected] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);

  const cityInfo = getCity(city);
  const origin = useMemo(() => (here ? { ...here, zoom: 12.5 } : { lat: cityInfo.lat, lng: cityInfo.lng, zoom: 10.8 }), [here, cityInfo.lat, cityInfo.lng]);

  const list = useMemo(
    () =>
      places
        .filter((p) => filter === "all" || (filter === "show" ? p.type === "showroom" : p.type === "charger"))
        .map((p) => ({ ...p, km: distanceKm(origin, p) }))
        .sort((a, b) => a.km - b.km),
    [places, filter, origin],
  );
  const points = useMemo<MapPoint[]>(() => list.map((p) => ({ id: p.id, kind: p.type === "showroom" ? "showroom" : p.charger?.category === "DC" ? "dc" : "ac", lat: p.lat, lng: p.lng, label: pick(p.name, locale) })), [list, locale]);
  const nearestId = list[0]?.id;
  const ordered = selected ? [...list.filter((p) => p.id === selected), ...list.filter((p) => p.id !== selected)] : list;

  const locate = () => {
    if (!navigator.geolocation) return toast(t.locateFail, "error");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSelected(null);
      },
      () => {
        setLocating(false);
        toast(t.locateFail, "error");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 },
    );
  };

  const filters: Array<[Filter, string]> = [
    ["all", t.all],
    ["show", t.shows],
    ["charge", t.charge],
  ];

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <header>
        <h1 className="text-[1.75rem] font-normal leading-tight lg:text-4xl">{t.mapT}</h1>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="map-city">
          {t.myCity}
        </label>
        <Select
          id="map-city"
          value={here ? "" : city}
          onChange={(e) => {
            setHere(null);
            setCity(e.target.value);
            setSelected(null);
            setShown(PAGE);
          }}
          className="!h-11 w-auto min-w-40 flex-1 sm:flex-none"
        >
          {here ? <option value="">{t.locate}</option> : null}
          {CITIES.map((c) => (
            <option key={c.id} value={c.id}>
              {locale === "fr" ? c.fr : locale === "en" ? c.en : c.ar}
            </option>
          ))}
        </Select>
        <Button variant={here ? "primary" : "secondary"} size="sm" className="h-11" onClick={locate} loading={locating} icon={<LocateFixed className="size-4" aria-hidden />}>
          {locating ? t.locating : t.locate}
        </Button>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0" role="group" aria-label={t.mapT}>
        {filters.map(([k, label]) => (
          <Chip
            key={k}
            selected={filter === k}
            onClick={() => {
              setFilter(k);
              setSelected(null);
              setShown(PAGE);
            }}
          >
            {label}
          </Chip>
        ))}
        <span className="ms-auto hidden items-center text-sm text-stone sm:flex">{f(t.placesCount, { n: list.length })}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:items-start lg:gap-5">
        <MapCanvas points={points} origin={origin} selected={selected} onSelect={(id) => setSelected(id)} className="h-72 lg:sticky lg:top-6 lg:order-2 lg:h-[calc(100dvh-3rem)]" />

        <div className="flex min-w-0 flex-col gap-3 lg:order-1">
          {filter !== "show" ? (
            <a
              href={`https://www.google.com/maps/search/${encodeURIComponent(`borne de recharge voiture électrique ${cityInfo.fr}`)}`}
              target="_blank"
              rel="noopener"
              className="flex items-center gap-3 rounded-card border border-ink bg-paper p-4 transition-colors hover:bg-snow"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper">
                <Zap className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-snug">{f(t.chargeAll, { c: locale === "fr" ? cityInfo.fr : locale === "en" ? cityInfo.en : cityInfo.ar })}</span>
                <span className="block text-sm text-stone">{t.chargeAllS}</span>
              </span>
              <ExternalLink className="size-4 shrink-0 text-stone" aria-hidden />
            </a>
          ) : null}

          {ordered.length === 0 ? <EmptyState title={t.mapEmpty} /> : null}

          <ul className="flex flex-col gap-3">
            {ordered.slice(0, selected ? shown + 1 : shown).map((p) => {
              const isShowroom = p.type === "showroom";
              const c = p.charger;
              const active = p.id === selected;
              return (
                <li key={p.id} id={`place-${p.id}`}>
                  <article className={cn("rounded-card border bg-paper p-4 transition-colors", active ? "border-ink" : "border-fog")} data-testid="place">
                    <button type="button" onClick={() => setSelected(active ? null : p.id)} className="flex w-full items-start gap-3 text-start" aria-pressed={active}>
                      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", isShowroom ? "bg-ink text-paper" : c?.category === "DC" ? "border-2 border-ink" : "border border-ash text-stone")}>
                        {isShowroom ? <CarFront className="size-5" aria-hidden /> : <BatteryCharging className="size-5" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium leading-snug">{pick(p.name, locale)}</span>
                        <span className="block text-sm text-stone">{pick(p.address, locale)}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="num text-sm font-medium">{f(t.approxKm, { k: p.km < 10 ? p.km.toFixed(1) : n(p.km) })}</span>
                          {p.id === nearestId ? <Badge tone="ink">{t.near}</Badge> : null}
                          {isShowroom ? (
                            <>
                              {p.services.includes("visit") ? <Badge tone="outline">{t.showroomTag}</Badge> : null}
                              {p.services.includes("service") ? <Badge tone="outline">{t.serviceTag}</Badge> : null}
                            </>
                          ) : c ? (
                            <>
                              <Badge tone="outline">
                                {c.category === "DC" ? t.dc : c.category === "AC" ? t.ac : t.charger}
                                {c.maxKw ? ` · ${f(t.kwUpTo, { k: c.maxKw })}` : ""}
                              </Badge>
                              {c.operator ? <Badge>{c.operator}</Badge> : null}
                            </>
                          ) : null}
                        </span>
                        {!isShowroom && c && (c.sockets.length > 0 || c.fee) ? (
                          <span className="mt-1.5 block text-[0.8125rem] text-stone" dir="ltr">
                            <span className="ltr-inline">{[c.sockets.join(" · "), c.fee].filter(Boolean).join(" — ")}</span>
                          </span>
                        ) : null}
                        {p.approx ? <span className="mt-1.5 block text-[0.8125rem] text-stone">{t.placeApprox}</span> : null}
                      </span>
                    </button>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <ButtonAnchor href={directionsUrl(p)} target="_blank" rel="noopener" size="sm" className="flex-1" icon={<Navigation className="size-4" aria-hidden />}>
                        {t.go}
                      </ButtonAnchor>
                      {p.phone ? (
                        <ButtonAnchor href={`tel:${p.phone}`} size="sm" variant="secondary" icon={<Phone className="size-4" aria-hidden />} aria-label={`${t.callPlace} ${formatPhone(p.phone)}`}>
                          {t.callPlace}
                        </ButtonAnchor>
                      ) : null}
                      {isShowroom ? (
                        <ButtonLink href={href(`/bookings?place=${p.id}`)} size="sm" variant="secondary" icon={<CalendarPlus className="size-4" aria-hidden />}>
                          {t.bookHere}
                        </ButtonLink>
                      ) : null}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>

          {ordered.length > shown ? (
            <Button variant="secondary" onClick={() => setShown((v) => v + PAGE)}>
              {t.showMore} · {ordered.length - shown}
            </Button>
          ) : null}

          <Note>
            {t.mapNote} {t.osm}
          </Note>
        </div>
      </div>
    </div>
  );
}
