import { BadgeCheck, CalendarClock, FileText, History, MessageCircle, ShieldCheck, Wrench } from "lucide-react";
import { ButtonAnchor, ButtonLink } from "@/components/ui/button";
import { Badge, Card, CardTitle, Disclosure, EmptyState, Note, Progress } from "@/components/ui/primitives";
import { formatDate, formatNumber } from "@/lib/domain/dates";
import type { DocState, ServiceStatus, WarrantyLine } from "@/lib/domain/vehicle";
import { fmt, type Messages } from "@/lib/i18n";
import { localeMeta, pick, type Locale, type Localized } from "@/lib/i18n/config";

type Common = { t: Messages; locale: Locale; base: string };

export function ServicePlanCard({ t, locale, base, status, intervalKm }: Common & { status: ServiceStatus | null; intervalKm: number }) {
  const n = (v: number) => formatNumber(v, localeMeta[locale].intl);
  return (
    <Card>
      <CardTitle icon={<Wrench className="size-[1.125rem]" aria-hidden />} aside={status ? <Badge tone={status.due ? "signal" : "neutral"}>{fmt(t.nextSvcAt, { k: n(status.nextKm) })}</Badge> : null}>
        {t.svcPlan}
      </CardTitle>
      {status ? (
        <>
          <p className={`mt-4 text-2xl font-medium leading-tight ${status.due ? "text-signal" : ""}`}>{status.due ? t.svcDue : fmt(t.svcIn, { k: n(status.kmToGo) })}</p>
          <div className="mt-3">
            <Progress value={status.progress} tone={status.due ? "signal" : "ink"} label={t.svcPlan} />
          </div>
        </>
      ) : (
        <p className="mt-4 text-sm text-stone">{t.svcNeedKm}</p>
      )}
      <ButtonLink href={status ? `${base}/bookings?type=service&first=1` : `${base}/profile`} className="mt-5 w-full" icon={<CalendarClock className="size-[1.125rem]" aria-hidden />}>
        {status ? t.qFastLong : t.carMissingForm}
      </ButtonLink>
      <Note className="mt-3">{fmt(t.svcEx, { k: n(intervalKm) })}</Note>
    </Card>
  );
}

export type DocRow = { key: "ins" | "tech" | "vig"; label: string; state: DocState };

export function DocumentsCard({ t, locale, base, docs }: Common & { docs: DocRow[] }) {
  const alerts = docs.filter((d) => d.state.state === "soon" || d.state.state === "expired").length;
  const date = (iso: string) => formatDate(iso, localeMeta[locale].intl, { day: "numeric", month: "long", year: "numeric" });
  const allEmpty = docs.every((d) => d.state.state === "none");
  return (
    <Disclosure desktopOpen title={t.docsT} icon={<FileText className="size-[1.125rem]" aria-hidden />} aside={alerts ? <Badge tone="signal">{fmt(t.docsAlert, { n: alerts })}</Badge> : null} defaultOpen={alerts > 0}>
      <ul className="flex flex-col divide-y divide-fog">
        {docs.map((d) => {
          const s = d.state;
          const text = s.state === "none" ? t.dNone : s.state === "expired" ? t.dBad : s.state === "soon" ? fmt(t.dSoon, { n: s.days }) : fmt(t.dOk, { d: date(s.date) });
          return (
            <li key={d.key} className="flex items-center gap-3 py-3 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug">{d.label}</p>
                <p className={`text-sm ${s.state === "expired" || s.state === "soon" ? "font-medium text-signal" : "text-stone"}`}>
                  {text}
                  {s.state === "soon" || s.state === "expired" ? <span className="font-normal text-stone"> · {date(s.date)}</span> : null}
                </p>
              </div>
              {s.state !== "none" ? (
                <ButtonAnchor
                  href={`https://wa.me/?text=${encodeURIComponent(fmt(t.remindMsg, { doc: d.label, d: date(s.date) }))}`}
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                  icon={<MessageCircle className="size-4" aria-hidden />}
                >
                  {t.remind}
                </ButtonAnchor>
              ) : null}
            </li>
          );
        })}
      </ul>
      {allEmpty ? (
        <ButtonLink href={`${base}/profile`} variant="secondary" size="sm" className="mt-1">
          {t.docsSet}
        </ButtonLink>
      ) : null}
      <Note className="mt-3">
        {t.docsEx} {t.remindSelf}
      </Note>
    </Disclosure>
  );
}

export function WarrantyCard({ t, locale, base, status, terms }: Common & { status: { vehicle: WarrantyLine; battery: WarrantyLine } | null; terms: { vehicle: { years: number; km: number }; battery: { years: number; km: number } } }) {
  const n = (v: number) => formatNumber(v, localeMeta[locale].intl);
  const term = (x: { years: number; km: number }) => `${fmt(t.yearsShort, { y: x.years })} / ${n(x.km)} ${t.unitKm}`;
  const rows = status
    ? ([
        [t.wCar, status.vehicle],
        [t.wBat, status.battery],
      ] as const)
    : [];
  return (
    <Disclosure desktopOpen title={t.warrT} icon={<ShieldCheck className="size-[1.125rem]" aria-hidden />} aside={status && !status.vehicle.expired ? <BadgeCheck className="size-5 text-ink" aria-hidden /> : null}>
      {status ? (
        <ul className="flex flex-col gap-4">
          {rows.map(([label, line]) => (
            <li key={label}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-medium">{label}</p>
                <p className={`text-sm ${line.expired ? "font-medium text-signal" : "text-stone"}`}>{line.expired ? t.wOver : fmt(t.wLeft, { y: (Math.floor(line.yearsLeft * 10) / 10).toString(), k: n(line.kmLeft) })}</p>
              </div>
              <div className="mt-2">
                <Progress value={line.pctLeft} tone={line.expired ? "signal" : "ink"} label={label} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-stone">{t.warrNeed}</p>
          <ButtonLink href={`${base}/profile`} variant="secondary" size="sm">
            {t.carMissingForm}
          </ButtonLink>
        </div>
      )}
      <Note className="mt-4">{fmt(t.warrEx, { car: term(terms.vehicle), bat: term(terms.battery) })}</Note>
    </Disclosure>
  );
}

export function HistoryCard({ t, locale, items }: Omit<Common, "base"> & { items: Array<{ id: string; date: string; km: number; label: Localized }> }) {
  const n = (v: number) => formatNumber(v, localeMeta[locale].intl);
  return (
    <Disclosure desktopOpen title={t.histT} icon={<History className="size-[1.125rem]" aria-hidden />} aside={items.length ? <Badge>{items.length}</Badge> : null}>
      {items.length ? (
        <ol className="relative flex flex-col gap-4 ps-5 before:absolute before:inset-y-1.5 before:start-[0.3125rem] before:w-px before:bg-fog">
          {items.map((h) => (
            <li key={h.id} className="relative">
              <span className="absolute -start-5 top-1.5 size-[0.6875rem] rounded-full border-2 border-ink bg-paper" aria-hidden />
              <p className="font-medium leading-snug">{pick(h.label, locale)}</p>
              <p className="text-sm text-stone">
                {formatDate(h.date, localeMeta[locale].intl, { day: "numeric", month: "long", year: "numeric" })} · {fmt(t.histAt, { k: n(h.km) })}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState title={t.histNone} />
      )}
    </Disclosure>
  );
}
