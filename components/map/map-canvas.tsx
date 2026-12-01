"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";

export type MapPoint = { id: string; kind: "showroom" | "dc" | "ac"; lat: number; lng: number; label: string };

const STYLE = "https://tiles.openfreemap.org/styles/positron";
const GLYPHS: Record<MapPoint["kind"], string> = {
  showroom: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>',
  dc: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/></svg>',
  ac: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/></svg>',
};

function markerElement(p: MapPoint): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `fahim-pin fahim-pin-${p.kind}`;
  el.setAttribute("aria-label", p.label);
  el.innerHTML = GLYPHS[p.kind];
  return el;
}

/** The map itself. Everything it shows is also in the list beside it, so the screen works without it. */
export function MapCanvas({ points, origin, selected, onSelect, className }: { points: MapPoint[]; origin: { lat: number; lng: number; zoom: number }; selected: string | null; onSelect: (id: string) => void; className?: string }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    const pins = markers.current;
    (async () => {
      try {
        const maplibre = await import("maplibre-gl");
        if (cancelled || !box.current) return;
        lib.current = maplibre;
        maplibre.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
        map = new maplibre.Map({
          container: box.current,
          style: STYLE,
          center: [origin.lng, origin.lat],
          zoom: origin.zoom,
          minZoom: 4,
          maxZoom: 17,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          cooperativeGestures: false,
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-left");
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        let loaded = false;
        map.on("load", () => {
          loaded = true;
          if (cancelled || !map) return;
          // Place names in Latin script only: right-to-left labels need an extra text engine the map does not ship with.
          for (const layer of map.getStyle().layers ?? []) {
            if (layer.type === "symbol" && layer.layout?.["text-field"]) map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name:latin"], ["get", "name_fr"], ""]);
          }
          mapRef.current = map;
          setState("ready");
        });
        map.on("error", () => {
          if (!loaded && !cancelled) setState("failed");
        });
      } catch {
        if (!cancelled) setState("failed");
      }
    })();
    return () => {
      cancelled = true;
      pins.forEach((m) => m.remove());
      pins.clear();
      mapRef.current = null;
      map?.remove();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pins
  useEffect(() => {
    const map = mapRef.current;
    const maplibre = lib.current;
    if (state !== "ready" || !map || !maplibre) return;
    const keep = new Set(points.map((p) => p.id));
    markers.current.forEach((m, id) => {
      if (!keep.has(id)) {
        m.remove();
        markers.current.delete(id);
      }
    });
    for (const p of points) {
      if (markers.current.has(p.id)) continue;
      const el = markerElement(p);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectRef.current(p.id);
      });
      markers.current.set(p.id, new maplibre.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map));
    }
  }, [points, state]);

  // Selection
  useEffect(() => {
    markers.current.forEach((m, id) => m.getElement().classList.toggle("is-selected", id === selected));
    const map = mapRef.current;
    const p = points.find((x) => x.id === selected);
    if (state === "ready" && map && p) map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 13.5), duration: 700 });
  }, [selected, state]); // eslint-disable-line react-hooks/exhaustive-deps

  // City or "near me" changed
  useEffect(() => {
    const map = mapRef.current;
    if (state === "ready" && map) map.flyTo({ center: [origin.lng, origin.lat], zoom: origin.zoom, duration: 800 });
  }, [origin.lat, origin.lng, origin.zoom, state]);

  return (
    <div className={cn("relative overflow-hidden rounded-card border border-fog bg-mist", className)}>
      <div ref={box} className="absolute inset-0 size-full" dir="ltr" />
      {state === "loading" ? <div className="skeleton absolute inset-0" aria-hidden /> : null}
      {state === "failed" ? <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-stone">{t.mapDown}</p> : null}
    </div>
  );
}
