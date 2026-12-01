import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CarVisual } from "@/components/brand/car-shape";
import { Card, CardTitle } from "@/components/ui/primitives";
import type { CarModel } from "@/lib/data/catalog";
import { formatNumber } from "@/lib/domain/dates";
import type { Messages } from "@/lib/i18n";
import { localeMeta, pick, type Locale } from "@/lib/i18n/config";

/** Guests: the first models of the range, with the way to the full list. */
export function RangeList({ models, t, locale, base }: { models: CarModel[]; t: Messages; locale: Locale; base: string }) {
  return (
    <Card>
      <CardTitle>{t.range}</CardTitle>
      <ul className="mt-3 flex flex-col divide-y divide-fog">
        {models.slice(0, 3).map((m) => (
          <li key={m.id}>
            <Link href={`${base}/cars#${m.id}`} className="flex items-center gap-4 py-3.5">
              <CarVisual shape={m.shape} imageUrl={m.imageUrl} name={m.name} className="h-11 w-28 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-snug">BYD {m.name}</span>
                <span className="block truncate text-sm text-stone">
                  {t.pt[m.powertrain]} · {pick(m.bodyClass, locale)}
                </span>
              </span>
              <span className="shrink-0 text-end">
                <span className="block text-xs text-stone">{t.from}</span>
                <span className="num block font-medium">
                  {m.priceFromMad ? `${formatNumber(m.priceFromMad, localeMeta[locale].intl)} ${t.dh}` : t.priceAsk}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href={`${base}/cars`} className="mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-mist text-[0.9375rem] font-medium transition-colors hover:bg-fog">
        {t.seeAll}
        <ArrowRight className="flip-rtl size-4" aria-hidden />
      </Link>
    </Card>
  );
}
