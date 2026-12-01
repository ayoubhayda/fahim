"use client";

import { LifeBuoy, MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { CarVisual } from "@/components/brand/car-shape";
import { useI18n } from "@/components/i18n-provider";
import { Button, ButtonAnchor, ButtonLink } from "@/components/ui/button";
import { Card, Note } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { formatPhone, waDigits } from "@/lib/phone";

export type CarInfo = { name: string | null; shape: string; imageUrl: string | null; plate: string | null; km: number | null; sinceYear: string | null };
export type SosInfo = { phone: string | null; whatsapp: string | null; confirmed: boolean; waText: string };

/** "My car" with the 24/7 roadside help button. Red is used here and nowhere decorative. */
export function MyCarCard({ car, sos, className }: { car: CarInfo | null; sos: SosInfo; className?: string }) {
  const { t, f, n, href } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <Card className={cn("flex flex-col", className)}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[0.8125rem] font-medium text-stone">{t.myCar}</p>
          {car?.name ? (
            <>
              <h2 className="mt-0.5 text-2xl font-medium leading-tight">BYD {car.name}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {car.plate ? <bdo dir="ltr" className="whitespace-nowrap rounded-lg border border-ink px-2 py-0.5 font-mono text-sm font-medium tracking-wide">{car.plate}</bdo> : null}
                {car.km !== null ? <span className="text-sm text-stone">{car.sinceYear ? f(t.kmL, { k: n(car.km), y: car.sinceYear }) : `${n(car.km)} ${t.unitKm}`}</span> : null}
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-0.5 text-xl font-medium leading-snug">{t.carMissingT}</h2>
              <p className="mt-1 text-sm text-stone">{t.carMissingB}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <ButtonLink href={href("/fahim")} size="sm">
                  {t.carMissingChat}
                </ButtonLink>
                <ButtonLink href={href("/profile")} size="sm" variant="secondary">
                  {t.carMissingForm}
                </ButtonLink>
              </div>
            </>
          )}
        </div>
        {car?.name ? <CarVisual shape={car.shape} imageUrl={car.imageUrl} name={car.name} className="h-16 w-36 shrink-0 sm:h-20 sm:w-48 lg:h-16 lg:w-36 xl:h-20 xl:w-48" /> : null}
      </div>

      <div className="mt-auto pt-5">
        <Button variant={open ? "danger" : "outline"} className={open ? "w-full" : "w-full border-signal/40 text-signal hover:border-signal hover:bg-signal-soft"} onClick={() => setOpen((v) => !v)} aria-expanded={open} icon={<LifeBuoy className="size-[1.125rem]" aria-hidden />}>
          {t.sos}
        </Button>
        {open && (
          <div className="mt-3 animate-rise rounded-inner bg-signal-soft p-4">
            <p className="text-[0.9375rem] font-medium leading-snug text-ink">{t.sosTxt}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {sos.phone ? (
                <ButtonAnchor href={`tel:${sos.phone}`} variant="danger" icon={<Phone className="size-4" aria-hidden />}>
                  {t.sosCall}
                </ButtonAnchor>
              ) : (
                <Button variant="danger" disabled icon={<Phone className="size-4" aria-hidden />}>
                  {t.hoNoNumber}
                </Button>
              )}
              <ButtonAnchor href={`https://wa.me/${waDigits(sos.whatsapp)}?text=${encodeURIComponent(sos.waText)}`} variant="inverse" icon={<MessageCircle className="size-4" aria-hidden />}>
                {t.sosWa}
              </ButtonAnchor>
            </div>
            {sos.phone ? <p className="ltr-inline mt-3 font-mono text-sm font-medium">{formatPhone(sos.phone)}</p> : null}
            <Note className="mt-1">{t.sosOpenNote}</Note>
            {!sos.confirmed ? <Note className="mt-1">{sos.phone ? t.placeholderPhone : t.sosNote}</Note> : null}
          </div>
        )}
      </div>
    </Card>
  );
}
