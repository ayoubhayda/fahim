"use client";

import { ArrowRight, CalendarCheck, Camera, Check, CircleCheck, Headset, LifeBuoy, X } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import type { MessagePart } from "@/lib/db/schema";
import type { MyBooking } from "@/lib/services/bookings";

type StepPart = Extract<MessagePart, { type: "step" }>;

/** One troubleshooting step with its three answers. Only the latest step can be answered. */
export function StepCard({ part, active, onAnswer }: { part: StepPart; active: boolean; onAnswer: (answer: "fixed" | "not_fixed" | "photo") => void }) {
  const { t, f } = useI18n();
  const answered = part.answer;
  return (
    <div className={cn("w-full rounded-[1.25rem] border bg-paper p-4", answered || !active ? "border-fog" : "border-ink")} data-testid="step-card">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-[0.8125rem] font-medium text-stone">{part.title}</p>
        <span className="num shrink-0 rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-paper">{f(t.stepOf, { a: part.step, b: part.total })}</span>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {Array.from({ length: part.total }, (_, i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full", i < part.step ? "bg-ink" : "bg-fog")} />
        ))}
      </div>
      <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed" dir="auto">
        {part.instruction}
      </p>
      {answered ? (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-[0.8125rem] font-medium text-graphite">
          {answered === "fixed" ? <Check className="size-3.5" aria-hidden /> : answered === "photo" ? <Camera className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
          {answered === "fixed" ? t.stepDone : answered === "photo" ? t.stepPhotoSent : t.stepFail}
        </p>
      ) : active ? (
        <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
          <Button size="sm" onClick={() => onAnswer("fixed")} icon={<Check className="size-4" aria-hidden />}>
            {t.stepDone}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => onAnswer("not_fixed")} icon={<X className="size-4" aria-hidden />}>
            {t.stepFail}
          </Button>
          <Button size="sm" variant="outline" onClick={() => onAnswer("photo")} aria-label={t.stepPhoto} icon={<Camera className="size-4" aria-hidden />}>
            <span className="sr-only sm:not-sr-only">{t.stepPhoto}</span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function BookingCard({ booking, placeName, modelName }: { booking: MyBooking | null | undefined; placeName: string | null; modelName: string | null }) {
  const { t, d, href } = useI18n();
  return (
    <div className="w-full rounded-[1.25rem] border border-fog bg-paper p-4" data-testid="booking-card">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-paper">
          <CalendarCheck className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          {booking ? (
            <>
              <p className="font-medium leading-snug">
                {t.types[booking.type]}
                {modelName ? ` · BYD ${modelName}` : ""}
              </p>
              <p className="text-sm text-graphite">
                {d(booking.date)} · <span className="num ltr-inline">{booking.time}</span>
              </p>
              {placeName ? <p className="truncate text-sm text-stone">{placeName}</p> : null}
            </>
          ) : booking === null ? (
            <p className="font-medium text-stone">
              {t.bookT} · {t.cancelled}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5 py-1">
              <span className="skeleton h-4 w-40 rounded-full" />
              <span className="skeleton h-3 w-28 rounded-full" />
            </div>
          )}
        </div>
        {booking ? <Badge>{t.byFahim}</Badge> : null}
      </div>
      <Link href={href("/bookings")} className="mt-3 flex h-10 items-center justify-center gap-2 rounded-full bg-mist text-sm font-medium transition-colors hover:bg-fog">
        {t.viewBookings}
        <ArrowRight className="flip-rtl size-4" aria-hidden />
      </Link>
    </div>
  );
}

export function HandoffCard({ part, onOpen }: { part: Extract<MessagePart, { type: "handoff" }>; onOpen: () => void }) {
  const { t, f } = useI18n();
  const urgent = part.department === "assist";
  return (
    <div className={cn("w-full rounded-[1.25rem] border p-4", urgent ? "border-signal/40 bg-signal-soft" : "border-fog bg-paper")} data-testid="handoff-card">
      <div className="flex items-center gap-3">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", urgent ? "bg-signal text-paper" : "bg-mist")}>{urgent ? <LifeBuoy className="size-5" aria-hidden /> : <Headset className="size-5" aria-hidden />}</span>
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug">{f(t.hoReady, { d: t.depts[part.department][0] })}</p>
          <p className="text-sm text-stone">{t.depts[part.department][1]}</p>
        </div>
      </div>
      <Button className="mt-3 w-full" variant={urgent ? "danger" : "primary"} size="sm" onClick={onOpen}>
        {t.openTransfer}
      </Button>
    </div>
  );
}

export function NoteChip({ part }: { part: Extract<MessagePart, { type: "note" }> }) {
  const { t, f } = useI18n();
  const template = (t as unknown as Record<string, unknown>)[part.key];
  if (typeof template !== "string") return null;
  return (
    <p className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.8125rem] font-medium", part.tone === "danger" ? "bg-signal-soft text-signal" : "bg-mist text-graphite")} data-testid="note" data-key={part.key}>
      <CircleCheck className="size-4" aria-hidden />
      {part.vars ? f(template, part.vars) : template}
    </p>
  );
}
