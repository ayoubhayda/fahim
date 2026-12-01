"use client";

import { CalendarClock, CalendarDays, CalendarPlus, KeyRound, MapPin, MessageCircle, Store, Wrench, X, Zap, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FahimFace } from "@/components/brand/fahim-face";
import { useI18n } from "@/components/i18n-provider";
import { Button, ButtonAnchor, ButtonLink } from "@/components/ui/button";
import { Badge, Card, CardTitle, Chip, EmptyState, Field, Note, Select } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { availability as loadAvailability, book, cancel } from "@/lib/actions/bookings";
import { cn } from "@/lib/cn";
import type { BookingType } from "@/lib/db/schema";
import type { Availability, MyBooking } from "@/lib/services/bookings";

export type Centre = { id: string; name: string; nameFr: string; address: string; city: string; km: number; services: BookingType[] };

type Props = {
  bookings: MyBooking[];
  centres: Centre[];
  models: Array<{ id: string; name: string }>;
  availability: Availability;
  types: BookingType[];
  today: string;
  initial: { type: BookingType | null; modelId: string | null; placeId: string | null; first: boolean };
  /** WhatsApp lines (digits) to confirm with, by kind of appointment. */
  whatsapp: { service: string | null; sales: string | null };
  me: { name: string | null; phone: string };
  calendarIsPlaceholder: boolean;
};

const ICONS: Record<BookingType, LucideIcon> = { service: Wrench, visit: Store, test: KeyRound };
const TYPE_FR: Record<BookingType, string> = { service: "Entretien", visit: "Visite showroom", test: "Essai" };

function icsFile(b: MyBooking, title: string, place: string) {
  const stamp = (date: string, time: string, addHours = 0) => {
    const [h, m] = time.split(":").map(Number);
    return `${date.replaceAll("-", "")}T${String(h + addHours).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
  };
  const esc = (s: string) => s.replace(/([,;\\])/g, "\\$1");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fahim//BYD Maroc//FR",
    "BEGIN:VEVENT",
    `UID:${b.id}@fahim`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=Africa/Casablanca:${stamp(b.date, b.time)}`,
    `DTEND;TZID=Africa/Casablanca:${stamp(b.date, b.time, 1)}`,
    `SUMMARY:${esc(title)}`,
    `LOCATION:${esc(place)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
}

export function BookingsView({ bookings, centres, models, availability: initialAvailability, types, today, initial, whatsapp, me, calendarIsPlaceholder }: Props) {
  const { t, f, d, href } = useI18n();
  const toast = useToast();
  const firstType = initial.type && types.includes(initial.type) ? initial.type : types[0];
  const firstCentre = (initial.placeId && centres.find((c) => c.id === initial.placeId && c.services.includes(firstType))) || centres.find((c) => c.services.includes(firstType));
  // Arriving from "Quick service" / "Test drive": the nearest centre's first free time is already selected.
  const firstPick = initial.first && firstCentre ? firstFreeIn(initialAvailability, firstCentre.id) : null;

  const [avail, setAvail] = useState(initialAvailability);
  const [seen, setSeen] = useState(initialAvailability);
  if (seen !== initialAvailability) {
    // Fresh free times arrived from the server (after booking or cancelling).
    setSeen(initialAvailability);
    setAvail(initialAvailability);
  }
  const [type, setType] = useState<BookingType>(firstType);
  const [modelId, setModelId] = useState(initial.modelId && models.some((m) => m.id === initial.modelId) ? initial.modelId : "");
  const usable = useMemo(() => centres.filter((c) => c.services.includes(type)), [centres, type]);
  const [placeId, setPlaceId] = useState(firstCentre?.id ?? "");
  const [date, setDate] = useState<string>(firstPick?.date ?? initialAvailability.days[0] ?? "");
  const [time, setTime] = useState<string | null>(firstPick?.time ?? null);
  const [pending, start] = useTransition();
  const [toCancel, setToCancel] = useState<MyBooking | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the centre valid for the chosen kind of appointment.
  const place = usable.find((c) => c.id === placeId) ?? usable[0];
  const free = (place && avail.free[place.id]) || {};
  const slotsFree = free[date] ?? [];

  const pickFirstFree = () => {
    const first = place ? firstFreeIn(avail, place.id) : null;
    if (!place || !first) return toast(t.centreFull, "error");
    setPlaceId(place.id);
    setDate(first.date);
    setTime(first.time);
  };

  const cameForForm = initial.first || !!initial.type || !!initial.modelId || !!initial.placeId;
  useEffect(() => {
    if (cameForForm) formRef.current?.scrollIntoView({ block: "start" });
  }, [cameForForm]);

  const upcoming = bookings.filter((b) => b.date >= today);
  const past = bookings.filter((b) => b.date < today).reverse();
  const centreOf = (id: string) => centres.find((c) => c.id === id);
  const modelOf = (id: string | null) => (id ? models.find((m) => m.id === id)?.name : null);
  const title = (b: MyBooking) => `${t.types[b.type]}${modelOf(b.modelId) ? ` · BYD ${modelOf(b.modelId)}` : ""}`;

  const waHref = (b: MyBooking) => {
    const c = centreOf(b.placeId);
    const when = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${b.date}T12:00:00Z`));
    const text = [`Bonjour, je confirme mon rendez-vous pris via Fahim.`, `${TYPE_FR[b.type]}${modelOf(b.modelId) ? ` BYD ${modelOf(b.modelId)}` : ""} — ${c?.nameFr ?? ""}`, `${when} à ${b.time}`, [me.name, me.phone].filter(Boolean).join(" · ")].join("\n");
    const line = b.type === "service" ? whatsapp.service : whatsapp.sales;
    return `https://wa.me/${line ?? ""}?text=${encodeURIComponent(text)}`;
  };

  const saveReminder = (b: MyBooking) => {
    const url = URL.createObjectURL(icsFile(b, `${title(b)} · BYD`, centreOf(b.placeId)?.name ?? ""));
    const a = document.createElement("a");
    a.href = url;
    a.download = `fahim-${b.date}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const confirm = () => {
    if (!place || !time) return toast(t.pickSlot, "error");
    if (type === "test" && !modelId) return toast(t.whichModel, "error");
    start(async () => {
      const res = await book({ type, modelId: type === "service" ? null : modelId || null, placeId: place.id, date, time });
      if (res.ok) {
        toast(f(t.booked, { s: `${d(date)} · ${time}` }));
        setFresh(res.id);
        setTime(null);
        requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        return;
      }
      const message = res.error === "slot_taken" ? t.slotTaken : res.error === "limit" ? t.bookingLimit : res.error === "model_required" ? t.whichModel : res.error === "rate_limited" ? t.rateLimited : t.actionFailed;
      toast(message, "error");
      if (res.error === "slot_taken") {
        setTime(null);
        const again = await loadAvailability();
        if (again.ok) setAvail(again.data);
      }
    });
  };

  const doCancel = () => {
    const b = toCancel;
    if (!b) return;
    start(async () => {
      const res = await cancel(b.id);
      setToCancel(null);
      toast(res.ok ? t.cancelledToast : t.actionFailed, res.ok ? "ok" : "error");
    });
  };

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <header className="flex items-end justify-between gap-3">
        <h1 className="text-[1.75rem] font-normal leading-tight lg:text-4xl">{t.bookT}</h1>
        <Button size="sm" variant="secondary" onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })} icon={<CalendarPlus className="size-4" aria-hidden />} className="lg:hidden">
          {t.newBook}
        </Button>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
        {/* My bookings */}
        <div ref={listRef} className="flex min-w-0 scroll-mt-20 flex-col gap-3 lg:order-2">
          {upcoming.length === 0 ? (
            <Card>
              <EmptyState
                icon={<CalendarDays className="size-6" aria-hidden />}
                title={t.noBook}
                action={
                  <ButtonLink href={href("/fahim")} variant="secondary" size="sm" icon={<FahimFace className="size-4" mood="still" />}>
                    {t.appName}
                  </ButtonLink>
                }
              />
            </Card>
          ) : (
            <>
              <h2 className="px-1 text-[0.8125rem] font-medium text-stone">{t.upcoming}</h2>
              <div className="grid grid-cols-1 gap-3">
              {upcoming.map((b) => {
                const Icon = ICONS[b.type];
                const c = centreOf(b.placeId);
                return (
                  <Card key={b.id} as="article" className={cn("!p-4 transition-colors", fresh === b.id && "animate-rise border-ink")} data-testid="booking">
                    <div className="flex items-start gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-paper">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-medium leading-snug">{title(b)}</h3>
                        <p className="text-[0.9375rem] text-graphite">
                          {b.date === avail.days[0] && avail.days[0] === addDay(today) ? `${t.tomorrow} · ` : ""}
                          {d(b.date)} · <span className="num ltr-inline font-medium">{b.time}</span>
                        </p>
                        <p className="mt-0.5 flex items-start gap-1 text-sm text-stone">
                          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                          <span className="min-w-0">{c?.name}</span>
                        </p>
                      </div>
                      {b.source === "fahim" ? <Badge>{t.byFahim}</Badge> : null}
                    </div>
                    <div className="mt-3 grid grid-cols-[1fr_auto_auto] gap-2 lg:flex lg:flex-wrap lg:whitespace-nowrap">
                      <ButtonAnchor href={waHref(b)} target="_blank" rel="noopener" size="sm" className="lg:flex-1" icon={<MessageCircle className="size-4" aria-hidden />}>
                        {t.waConfirm}
                      </ButtonAnchor>
                      <Button size="sm" variant="secondary" onClick={() => saveReminder(b)} icon={<CalendarClock className="size-4" aria-hidden />}>
                        {t.cal}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setToCancel(b)} aria-label={`${t.cancel}: ${title(b)}`} icon={<X className="size-4" aria-hidden />}>
                        <span className="sr-only sm:not-sr-only">{t.cancel}</span>
                      </Button>
                    </div>
                  </Card>
                );
              })}
              </div>
            </>
          )}

          {past.length > 0 && (
            <details className="group px-1">
              <summary className="flex h-10 cursor-pointer list-none items-center gap-2 text-[0.8125rem] font-medium text-stone [&::-webkit-details-marker]:hidden">
                {t.past} · {past.length}
              </summary>
              <ul className="flex flex-col divide-y divide-fog">
                {past.map((b) => (
                  <li key={b.id} className="py-2.5 text-sm text-stone">
                    <span className="font-medium text-graphite">{title(b)}</span> · {d(b.date, { day: "numeric", month: "long", year: "numeric" })} · {centreOf(b.placeId)?.name}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        {/* New booking */}
        <div ref={formRef} id="new" className="min-w-0 scroll-mt-20 lg:order-1">
        <Card>
          <CardTitle icon={<CalendarPlus className="size-[1.125rem]" aria-hidden />}>{t.newBook}</CardTitle>

          <div className="mt-4 grid gap-1 rounded-full bg-mist p-1" style={{ gridTemplateColumns: `repeat(${types.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={t.newBook}>
            {types.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={type === k}
                onClick={() => {
                  setType(k);
                  setTime(null);
                }}
                className={cn("h-10 truncate rounded-full px-2 text-sm font-medium transition-colors", type === k ? "bg-ink text-paper" : "text-graphite hover:text-ink")}
              >
                {t.typesShort[k]}
              </button>
            ))}
          </div>

          <Button variant="secondary" className="mt-3 w-full" onClick={() => pickFirstFree()} icon={<Zap className="size-4" aria-hidden />} data-testid="first-free">
            {t.bFast}
          </Button>

          <div className="mt-4 flex flex-col gap-4">
            {type !== "service" && (
              <Field label={t.whichModel} htmlFor="b-model">
                <Select id="b-model" value={modelId} onChange={(e) => setModelId(e.target.value)}>
                  <option value="">{type === "test" ? "—" : t.all}</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      BYD {m.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label={t.where} htmlFor="b-centre" hint={place ? place.address : undefined}>
              <Select
                id="b-centre"
                value={place?.id ?? ""}
                onChange={(e) => {
                  setPlaceId(e.target.value);
                  setTime(null);
                }}
              >
                {usable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.km >= 1 ? ` · ≈ ${Math.round(c.km)} ${t.unitKm}` : ""}
                  </option>
                ))}
              </Select>
            </Field>

            <fieldset className="min-w-0">
              <legend className="text-[0.8125rem] font-medium text-stone">{t.when}</legend>
              <div className="no-scrollbar -mx-5 mt-1.5 flex gap-2 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible min-[90rem]:grid-cols-6 lg:px-0">
                {avail.days.map((day) => {
                  const full = !(free[day]?.length > 0);
                  const selected = day === date;
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={full}
                      aria-pressed={selected}
                      onClick={() => {
                        setDate(day);
                        setTime(null);
                      }}
                      className={cn("flex h-16 min-w-[4.25rem] shrink-0 flex-col items-center justify-center rounded-2xl border px-2 transition-colors", selected ? "border-ink bg-ink text-paper" : "border-fog bg-paper hover:border-ash", full && "opacity-40")}
                    >
                      <span className={cn("text-xs", selected ? "text-paper/70" : "text-stone")}>{day === addDay(today) ? t.tomorrow : d(day, { weekday: "short" })}</span>
                      <span className="num text-[0.9375rem] font-medium">{d(day, { day: "numeric", month: "short" })}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="min-w-0">
              <legend className="text-[0.8125rem] font-medium text-stone">{t.timeL}</legend>
              {slotsFree.length ? (
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {avail.slots.map((s) => (
                    <Chip key={s} selected={time === s} disabled={!slotsFree.includes(s)} onClick={() => setTime(s)} className="num w-full justify-center px-0 disabled:line-through disabled:opacity-35">
                      {s}
                    </Chip>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 rounded-inner bg-mist p-3 text-sm text-stone">{t.dayFull}</p>
              )}
            </fieldset>
          </div>

          <Button size="lg" className="mt-5 w-full" onClick={confirm} loading={pending && !toCancel} disabled={!time} data-testid="confirm-booking">
            {time ? `${t.confirm} · ${d(date, { weekday: "short", day: "numeric", month: "short" })} · ${time}` : t.pickSlot}
          </Button>
          {calendarIsPlaceholder ? <Note className="mt-3">{t.calendarNote}</Note> : null}
        </Card>
        </div>
      </div>

      <Sheet open={!!toCancel} onOpenChange={(o) => !o && setToCancel(null)} title={t.cancelQ} description={toCancel ? `${title(toCancel)} · ${d(toCancel.date)} · ${toCancel.time}` : undefined}>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" onClick={() => setToCancel(null)}>
            {t.keep}
          </Button>
          <Button variant="danger" onClick={doCancel} loading={pending}>
            {t.cancelYes}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

function firstFreeIn(avail: Availability, centreId: string): { date: string; time: string } | null {
  for (const day of avail.days) {
    const time = avail.free[centreId]?.[day]?.[0];
    if (time) return { date: day, time };
  }
  return null;
}

function addDay(iso: string): string {
  const dt = new Date(`${iso}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
}
