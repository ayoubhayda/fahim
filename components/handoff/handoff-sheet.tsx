"use client";

import { Headset, HeartHandshake, LifeBuoy, MessageCircle, Phone, PhoneCall, Tag, Wrench, type LucideIcon } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState, useTransition, type ReactNode } from "react";
import { FahimFace } from "@/components/brand/fahim-face";
import { useI18n } from "@/components/i18n-provider";
import { Button, ButtonAnchor } from "@/components/ui/button";
import { Badge, Note, Skeleton } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { openHandoff, useHandoff as recordHandoff, type HandoffView } from "@/lib/actions/handoff";
import { cn } from "@/lib/cn";
import type { Department } from "@/lib/db/schema";
import { formatPhone } from "@/lib/phone";

const ICONS: Record<Department, LucideIcon> = { service: Wrench, sales: Tag, assist: LifeBuoy, care: HeartHandshake };

type Api = { open: (handoffId?: string | null) => void };
const Ctx = createContext<Api | null>(null);

/**
 * "Talk to a person": four departments, each reachable by WhatsApp (with Fahim's summary pre-written),
 * by phone, or by asking to be called back.
 */
export function HandoffProvider({ kind, children, onCallbackRequested }: { kind: "owner" | "guest"; children: ReactNode; onCallbackRequested?: (department: Department) => void }) {
  const { t, f } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<HandoffView | null>(null);
  const [failed, setFailed] = useState(false);
  const [, startLoad] = useTransition();
  const [pendingCb, startCb] = useTransition();
  const [done, setDone] = useState<Department | null>(null);

  const load = useCallback(
    (handoffId?: string | null) => {
      setFailed(false);
      setData(null);
      setDone(null);
      startLoad(async () => {
        const res = await openHandoff({ handoffId: handoffId ?? null });
        if (res.ok) setData(res.handoff);
        else setFailed(true);
      });
    },
    [startLoad],
  );

  const api = useMemo<Api>(
    () => ({
      open: (handoffId) => {
        setOpen(true);
        load(handoffId);
      },
    }),
    [load],
  );

  // Fahim's choice first; otherwise the order that fits owners or guests.
  const base: Department[] = kind === "owner" ? ["service", "assist", "sales", "care"] : ["sales", "care", "service", "assist"];
  const suggested = data?.suggested ?? null;
  const order = suggested ? [suggested, ...base.filter((d) => d !== suggested)] : base;

  const callback = (d: Department) =>
    startCb(async () => {
      if (!data) return;
      const res = await recordHandoff({ handoffId: data.id, department: d, channel: "callback" });
      if (!res.ok) return toast(res.error === "rate_limited" || res.error === "limit" ? t.rateLimited : t.actionFailed, "error");
      setDone(d);
      toast(f(t.hoCbDone, { d: t.depts[d][0] }));
      onCallbackRequested?.(d);
    });

  return (
    <Ctx.Provider value={api}>
      {children}
      <Sheet open={open} onOpenChange={setOpen} title={t.hoT} description={t.hoS}>
        {failed ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="font-medium">{t.errorTitle}</p>
            <Button variant="secondary" onClick={() => load()}>
              {t.retry}
            </Button>
          </div>
        ) : !data ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <p className="flex items-center gap-2 text-sm text-stone">
              <FahimFace className="size-5" mood="thinking" />
              {t.hoPreparing}
            </p>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28 w-full !rounded-[1rem]" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="rounded-inner bg-mist p-4">
              <p className="flex items-center gap-2 text-[0.8125rem] font-medium text-stone">
                <FahimFace className="size-4" mood="still" />
                {t.hoSum}
              </p>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed" dir="ltr" lang="fr">
                {data.summary ?? t.hoSummaryEmpty}
              </p>
            </div>
            {order.map((d, i) => {
              const c = data.departments[d];
              const Icon = ICONS[d];
              const urgent = d === "assist";
              const mark = (channel: "whatsapp" | "call") => void recordHandoff({ handoffId: data.id, department: d, channel });
              return (
                <section key={d} className={cn("rounded-inner border p-4", i === 0 && data.suggested === d ? "border-ink" : "border-fog")}>
                  <div className="flex items-start gap-3">
                    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", urgent ? "bg-signal-soft text-signal" : "bg-mist")}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium leading-snug">{t.depts[d][0]}</h3>
                      <p className="text-sm text-stone">{t.depts[d][1]}</p>
                    </div>
                    {i === 0 && data.suggested === d ? <Badge tone="ink">{t.hoSuggested}</Badge> : null}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <ButtonAnchor href={c.whatsappUrl ?? "#"} size="sm" variant={urgent ? "danger" : "primary"} className="col-span-2" onClick={() => mark("whatsapp")} icon={<MessageCircle className="size-4" aria-hidden />}>
                      {t.hoWa}
                    </ButtonAnchor>
                    {c.phone ? (
                      <ButtonAnchor href={`tel:${c.phone}`} size="sm" variant="secondary" onClick={() => mark("call")} icon={<Phone className="size-4" aria-hidden />}>
                        <span className="ltr-inline num">{formatPhone(c.phone)}</span>
                      </ButtonAnchor>
                    ) : (
                      <Button size="sm" variant="secondary" disabled icon={<Phone className="size-4" aria-hidden />}>
                        {t.hoNoNumber}
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" disabled={pendingCb || done === d} onClick={() => callback(d)} icon={<PhoneCall className="size-4" aria-hidden />}>
                      {t.hoCb}
                    </Button>
                  </div>
                </section>
              );
            })}
            {Object.values(data.departments).some((c) => !c.confirmed) ? <Note>{t.hoNote}</Note> : null}
          </div>
        )}
      </Sheet>
    </Ctx.Provider>
  );
}

export function useHandoffSheet(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error("useHandoffSheet must be used inside <HandoffProvider>");
  return v;
}

export function HandoffTrigger({ className, children }: { className?: string; children?: ReactNode }) {
  const { open } = useHandoffSheet();
  const { t } = useI18n();
  return (
    <button type="button" className={className} onClick={() => open()}>
      {children ?? (
        <>
          <Headset className="size-[1.125rem]" aria-hidden />
          {t.humanBig}
        </>
      )}
    </button>
  );
}
