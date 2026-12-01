"use client";

import { Check, ChevronDown, KeyRound, MessageCircle, Plus, Tag, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CarVisual } from "@/components/brand/car-shape";
import { useI18n } from "@/components/i18n-provider";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, Card, EmptyState, Note } from "@/components/ui/primitives";
import { track } from "@/lib/actions/sales";
import { queueForFahim } from "@/lib/client/image";
import { cn } from "@/lib/cn";
import type { CarModel } from "@/lib/data/catalog";
import { pick } from "@/lib/i18n/config";

type Row = { label: string; value: (m: CarModel) => string | null };

export function CarsView({ models, warrantyText, canTest }: { models: CarModel[]; warrantyText: string; canTest: boolean }) {
  const { t, f, n, href, locale } = useI18n();
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const price = (v: number | null) => (v ? `${n(v)} ${t.dh}` : t.priceAsk);

  // Opening a model from the home list (#model-id) expands it.
  useEffect(() => {
    const apply = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (id && models.some((m) => m.id === id)) {
        setOpen(id);
        void track("view", id);
      }
    };
    const frame = requestAnimationFrame(apply);
    window.addEventListener("hashchange", apply);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", apply);
    };
  }, [models]);

  const toggle = (id: string) =>
    setPicked((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      const next = [...cur, id].slice(-2);
      if (next.length === 2) {
        void track("cmp", id);
        requestAnimationFrame(() => tableRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
      }
      return next;
    });

  const [a, b] = picked.map((id) => models.find((m) => m.id === id)).filter((m): m is CarModel => !!m);

  const rows: Row[] = [
    { label: t.rType, value: (m) => t.pt[m.powertrain] },
    { label: t.rClass, value: (m) => pick(m.bodyClass, locale) },
    { label: t.rPrice, value: (m) => price(m.priceFromMad) },
    { label: t.rRange, value: (m) => (m.specs.rangeKm ? `${n(m.specs.rangeKm)} ${t.unitKm}` : null) },
    { label: t.rRangeTotal, value: (m) => (m.specs.combinedRangeKm ? `${n(m.specs.combinedRangeKm)} ${t.unitKm}` : null) },
    { label: t.rPower, value: (m) => (m.specs.powerHp ? `${n(m.specs.powerHp)} ${t.unitHp}` : null) },
    { label: t.rBattery, value: (m) => (m.specs.batteryKwh ? `${m.specs.batteryKwh} kWh` : null) },
    { label: t.rDc, value: (m) => (m.specs.dcKw ? `${m.specs.dcKw} kW` : null) },
    { label: t.rAccel, value: (m) => (m.specs.zeroTo100 ? `${m.specs.zeroTo100} s` : null) },
    { label: t.rLength, value: (m) => (m.specs.lengthMm ? `${(m.specs.lengthMm / 1000).toFixed(2)} m` : null) },
    { label: t.rBoot, value: (m) => (m.specs.bootL ? `${n(m.specs.bootL)} L` : null) },
    { label: t.rSeats, value: (m) => (m.specs.seats ? String(m.specs.seats) : null) },
  ];

  const ask = () => {
    if (!a || !b) return;
    queueForFahim({ text: f(t.askCmpMsg, { a: `BYD ${a.name}`, b: `BYD ${b.name}` }) });
    router.push(href("/fahim"));
  };

  if (!models.length) return <EmptyState title={t.carsEmpty} />;

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <header>
        <h1 className="text-[1.75rem] font-normal leading-tight lg:text-4xl">{t.carsT}</h1>
        <p className="mt-1 text-stone">{t.cmpHint}</p>
      </header>

      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:gap-4 min-[90rem]:grid-cols-3 min-[112.5rem]:grid-cols-4">
        {models.map((m, i) => {
          const on = picked.includes(m.id);
          const expanded = open === m.id;
          const facts = rows.slice(3).map((r) => [r.label, r.value(m)] as const).filter(([, v]) => v);
          return (
            <li key={m.id} id={m.id} className="scroll-mt-20">
              <Card as="article" className={cn("flex h-full flex-col !p-2 transition-colors", on && "border-ink")}>
                <div className="car-stage relative rounded-[1.375rem] px-6 pb-2 pt-9 sm:px-8">
                  <Badge tone={m.powertrain === "EV" ? "ink" : "outline"} className={cn("absolute start-3 top-3", m.powertrain !== "EV" && "bg-paper")}>
                    {t.pt[m.powertrain]}
                  </Badge>
                  <CarVisual shape={m.shape} imageUrl={m.imageUrl} name={m.name} className="mx-auto w-full max-w-[26rem]" priority={i < 2} />
                </div>
                <div className="flex flex-1 flex-col px-2.5 pb-2 pt-3.5 sm:px-3.5 sm:pb-3">
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-xl font-medium leading-tight">BYD {m.name}</h2>
                    <p className="mt-0.5 text-sm text-stone">{pick(m.bodyClass, locale)}</p>
                  </div>
                  <p className="shrink-0 text-end leading-tight">
                    <span className="block text-xs text-stone">{t.from}</span>
                    <span className="num block whitespace-nowrap text-lg font-medium">{price(m.priceFromMad)}</span>
                  </p>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-graphite">{pick(m.highlight, locale)}</p>

                <div className="mt-auto flex gap-2 pt-4 [&>*]:flex-auto">
                  <button type="button" onClick={() => toggle(m.id)} aria-pressed={on} className={buttonClass(on ? "primary" : "secondary", "sm", "px-2")}>
                    {on ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                    {on ? t.cmpOn.replace(/^✓\s*/, "") : t.cmpAdd}
                  </button>
                  {canTest ? (
                    <Link href={href(`/bookings?type=test&model=${m.id}`)} className={buttonClass("secondary", "sm", "px-2")}>
                      <KeyRound className="size-4" aria-hidden />
                      {t.test}
                    </Link>
                  ) : (
                    <Link href={href(`/bookings?type=visit`)} className={buttonClass("secondary", "sm", "px-2")}>
                      <KeyRound className="size-4" aria-hidden />
                      {t.typesShort.visit}
                    </Link>
                  )}
                  <Link href={href(`/?fin=${m.id}#finance`)} className={buttonClass("secondary", "sm", "px-2")}>
                    <Tag className="size-4" aria-hidden />
                    {t.deal}
                  </Link>
                </div>

                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => {
                    setOpen(expanded ? null : m.id);
                    if (!expanded) void track("view", m.id);
                  }}
                  className="mt-2 flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-medium text-stone hover:bg-mist hover:text-ink"
                >
                  {expanded ? t.hideDetails : t.details}
                  <ChevronDown className={cn("size-4 transition-transform", expanded && "rotate-180")} aria-hidden />
                </button>
                {expanded && (
                  <div className="animate-rise border-t border-fog pt-3">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                      {facts.map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-xs text-stone">{label}</dt>
                          <dd className="num font-medium" dir="ltr">
                            <span className="ltr-inline">{value}</span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {m.trims.length > 0 && (
                      <>
                        <h3 className="mt-4 text-[0.8125rem] font-medium text-stone">{t.trimsT}</h3>
                        <ul className="mt-1 divide-y divide-fog">
                          {m.trims.map((trim) => (
                            <li key={trim.name} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                              <span className="font-medium" dir="ltr">
                                {trim.name}
                              </span>
                              <span className="num text-graphite">{price(trim.priceMad)}</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <Note className="mt-2">{t.specNote}</Note>
                  </div>
                )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      {/* Comparison */}
      <div ref={tableRef} className="scroll-mt-20" aria-live="polite">
        {a && b ? (
          <Card className="animate-rise">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-medium">{t.cmpT}</h2>
              <button type="button" onClick={() => setPicked([])} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-stone hover:bg-mist hover:text-ink">
                <X className="size-4" aria-hidden />
                {t.cmpClear}
              </button>
            </div>
            <div className="-mx-5 mt-3 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
              <table className="w-full min-w-[19rem] border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className="w-[30%]" />
                    {[a, b].map((m) => (
                      <th key={m.id} scope="col" className="w-[35%] px-2 pb-3 text-start align-bottom font-medium">
                        <CarVisual shape={m.shape} imageUrl={m.imageUrl} name={m.name} className="w-28 sm:w-40" sizes="160px" />
                        <span className="mt-1 block text-base leading-tight">{m.name}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows
                    .filter((r) => r.value(a) || r.value(b))
                    .map((r) => (
                      <tr key={r.label}>
                        <th scope="row" className="border-t border-fog py-2.5 pe-2 text-start text-[0.8125rem] font-normal text-stone">
                          {r.label}
                        </th>
                        {[a, b].map((m) => (
                          <td key={m.id} className="num border-t border-fog px-2 py-2.5 font-medium">
                            {r.value(m) ?? "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  <tr>
                    <th scope="row" className="border-t border-fog py-2.5 pe-2 text-start align-top text-[0.8125rem] font-normal text-stone">
                      {t.rNote}
                    </th>
                    {[a, b].map((m) => (
                      <td key={m.id} className="border-t border-fog px-2 py-2.5 align-top text-[0.8125rem] leading-relaxed text-graphite">
                        {pick(m.highlight, locale)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-stone">
              {t.rWarr}: {warrantyText}
            </p>
            <Button className="mt-4 w-full" onClick={ask} icon={<MessageCircle className="size-[1.125rem]" aria-hidden />}>
              {t.askCmp}
            </Button>
            <Note className="mt-3">{t.specNote}</Note>
          </Card>
        ) : null}
      </div>

      {/* Picking bar */}
      {picked.length === 1 && a ? (
        <div className="fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-4 lg:bottom-6 lg:ps-64">
          <p className="flex animate-rise items-center gap-3 rounded-full bg-ink py-2 pe-2 ps-5 text-sm font-medium text-paper shadow-float">
            <span>
              {a.name} · {t.cmpPick}
            </span>
            <button type="button" onClick={() => setPicked([])} aria-label={t.cmpClear} className="flex size-8 items-center justify-center rounded-full bg-paper/15">
              <X className="size-4" aria-hidden />
            </button>
          </p>
        </div>
      ) : null}
    </div>
  );
}
