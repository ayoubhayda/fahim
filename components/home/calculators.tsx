"use client";

import { ArrowLeftRight, BatteryCharging, Camera, Landmark, MessageCircle, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { useI18n } from "@/components/i18n-provider";
import { Button, Spinner } from "@/components/ui/button";
import { Card, CardTitle, Chip, Field, Input, Note, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { sendFinanceLead, sendTradeInLead, track } from "@/lib/actions/sales";
import { queueForFahim, uploadPhoto } from "@/lib/client/image";
import { chargingSavings, FINANCE_MONTHS, simulateFinance } from "@/lib/domain/finance";

type ModelOption = { id: string; name: string; priceFromMad: number | null };

function useNumber(initial: number | "") {
  const [raw, setRaw] = useState(initial === "" ? "" : String(initial));
  const value = raw === "" ? 0 : Number(raw.replace(",", "."));
  return { raw, setRaw, value: Number.isFinite(value) ? value : 0 };
}

function NumberField({ label, state, step, min = 0, max, suffix }: { label: string; state: ReturnType<typeof useNumber>; step?: number; min?: number; max?: number; suffix?: string }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id}>
      <div className="relative">
        <Input id={id} type="number" inputMode="decimal" dir="ltr" min={min} max={max} step={step ?? "any"} value={state.raw} onChange={(e) => state.setRaw(e.target.value)} className={suffix ? "pe-12 text-start rtl:pe-4 rtl:ps-12 rtl:text-right" : "text-start rtl:text-right"} />
        {suffix ? <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-sm text-stone">{suffix}</span> : null}
      </div>
    </Field>
  );
}

/** Owners: what charging costs compared with petrol. */
export function SavingsCalculator({ defaults }: { defaults: { kmPerMonth: number; kwhPer100: number; elecDhPerKwh: number; petrolDhPerL: number; litresPer100: number } }) {
  const { t, f, n } = useI18n();
  const km = useNumber(defaults.kmPerMonth);
  const cons = useNumber(defaults.kwhPer100);
  const elec = useNumber(defaults.elecDhPerKwh);
  const fuel = useNumber(defaults.petrolDhPerL);
  const l100 = useNumber(defaults.litresPer100);
  const r = chargingSavings({ kmPerMonth: km.value, kwhPer100: cons.value, elecDhPerKwh: elec.value, petrolDhPerL: fuel.value, litresPer100: l100.value });
  return (
    <Card id="savings">
      <CardTitle icon={<BatteryCharging className="size-[1.125rem]" aria-hidden />}>{t.chargeT}</CardTitle>
      <div className="mt-5 grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-2 min-[90rem]:grid-cols-3">
        <NumberField label={t.cKm} state={km} step={50} />
        <NumberField label={t.cCons} state={cons} step={0.5} />
        <NumberField label={t.cElec} state={elec} step={0.05} />
        <NumberField label={t.cFuel} state={fuel} step={0.1} />
        <NumberField label={t.cL100} state={l100} step={0.5} />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3" aria-live="polite">
        <div className="rounded-inner bg-ink p-4 text-paper">
          <p className="text-[0.8125rem] text-paper/65">{t.cEV}</p>
          <p className="num mt-1 text-2xl font-medium">
            {n(r.evMonthly)} <span className="text-sm font-normal text-paper/65">{t.dh}</span>
          </p>
        </div>
        <div className="rounded-inner bg-mist p-4">
          <p className="text-[0.8125rem] text-stone">{t.cICE}</p>
          <p className="num mt-1 text-2xl font-medium">
            {n(r.iceMonthly)} <span className="text-sm font-normal text-stone">{t.dh}</span>
          </p>
        </div>
      </div>
      {r.monthly > 0 ? <p className="mt-4 text-[0.9375rem] font-medium leading-snug">{f(t.cSave, { m: n(r.monthly), y: n(r.yearly) })}</p> : null}
      <Note className="mt-2">{t.cNote}</Note>
    </Card>
  );
}

/** Monthly payment estimate. The lender's rate comes from settings when Auto Nejma supplies it. */
export function FinanceCalculator({ models, officialRatePct, defaultDownPct, defaultMonths, initialModelId }: { models: ModelOption[]; officialRatePct: number | null; defaultDownPct: number; defaultMonths: number; initialModelId?: string | null }) {
  const { t, f, n, href } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const priced = useMemo(() => models.filter((m) => m.priceFromMad), [models]);
  const [modelId, setModelId] = useState(initialModelId && priced.some((m) => m.id === initialModelId) ? initialModelId : (priced[0]?.id ?? ""));
  const down = useNumber(defaultDownPct);
  const rate = useNumber(officialRatePct ?? "");
  const [months, setMonths] = useState(defaultMonths);
  const [pending, start] = useTransition();
  const tracked = useRef(false);
  const ids = { car: useId() };
  const model = priced.find((m) => m.id === modelId);
  const sim = model ? simulateFinance({ priceMad: model.priceFromMad!, downPct: down.value, months, annualRatePct: rate.value }) : null;

  const touch = () => {
    if (tracked.current || !modelId) return;
    tracked.current = true;
    void track("fin", modelId);
  };

  // Arriving from a car's "Price" button: bring the calculator into view.
  useEffect(() => {
    if (initialModelId) document.getElementById("finance")?.scrollIntoView({ block: "start" });
  }, [initialModelId]);

  if (!model || !sim) return null;

  const send = () =>
    start(async () => {
      const res = await sendFinanceLead({ modelId, downPct: down.value, months, ratePct: rate.value });
      toast(res.ok ? t.lead : res.error === "rate_limited" || res.error === "limit" ? t.rateLimited : t.actionFailed, res.ok ? "ok" : "error");
    });

  const ask = () => {
    const vars = { car: `BYD ${model.name}`, down: Math.round(Math.min(90, Math.max(0, down.value))), n: months, m: n(sim.monthlyMad) };
    queueForFahim({ text: f(rate.value > 0 ? t.askFinMsg : t.askFinNoRate, vars) });
    router.push(href("/fahim"));
  };

  return (
    <Card id="finance" className="scroll-mt-20">
      <CardTitle icon={<Landmark className="size-[1.125rem]" aria-hidden />}>{t.finT}</CardTitle>
      <div className="mt-5 grid items-end gap-3 sm:grid-cols-2">
        <Field label={t.fCar} htmlFor={ids.car} className="sm:col-span-2">
          <Select
            id={ids.car}
            value={modelId}
            onChange={(e) => {
              setModelId(e.target.value);
              tracked.current = false;
            }}
          >
            {priced.map((m) => (
              <option key={m.id} value={m.id}>
                BYD {m.name} · {n(m.priceFromMad!)} {t.dh}
              </option>
            ))}
          </Select>
        </Field>
        <div onChange={touch}>
          <NumberField label={t.fDown} state={down} min={0} max={90} step={5} suffix="%" />
        </div>
        <div onChange={touch}>
          <NumberField label={t.fRate} state={rate} min={0} max={40} step={0.1} suffix="%" />
        </div>
      </div>
      <fieldset className="mt-4 min-w-0">
        <legend className="text-[0.8125rem] font-medium text-stone">{t.fMonths}</legend>
        <div className="no-scrollbar -mx-1 mt-1.5 flex gap-2 overflow-x-auto px-1 pb-1">
          {FINANCE_MONTHS.map((m) => (
            <Chip
              key={m}
              selected={months === m}
              onClick={() => {
                setMonths(m);
                touch();
              }}
              className="num min-w-12"
            >
              {m}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 rounded-inner bg-ink p-5 text-paper" aria-live="polite">
        <p className="text-[0.8125rem] text-paper/65">{t.fMonthly}</p>
        <p className="num mt-1 text-4xl font-normal leading-none">
          {n(sim.monthlyMad)} <span className="text-base text-paper/65">{t.dh} {t.perMonth}</span>
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-paper/15 pt-4 text-sm">
          <div>
            <dt className="text-paper/65">{t.fDownAmt}</dt>
            <dd className="num mt-0.5 font-medium">
              {n(sim.downMad)} {t.dh}
            </dd>
          </div>
          <div>
            <dt className="text-paper/65">{rate.value > 0 ? `${rate.raw} %` : t.noRate}</dt>
            <dd className="num mt-0.5 text-[0.8125rem] leading-snug">{f(t.fTotalT, { a: n(sim.financedMad), t: n(sim.totalMad) })}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:whitespace-nowrap lg:[&>*]:flex-1 lg:[&>*]:basis-44">
        <Button onClick={send} loading={pending} icon={<Send className="flip-rtl size-4" aria-hidden />}>
          {t.fSend}
        </Button>
        <Button variant="secondary" onClick={ask} icon={<MessageCircle className="size-4" aria-hidden />}>
          {t.fAsk}
        </Button>
      </div>
      <Note className="mt-3">
        {officialRatePct !== null ? f(t.fRateOfficial, { r: officialRatePct }) : t.fRatePending} {t.fNote}
      </Note>
    </Card>
  );
}

type Photo = { key: number; url: string; id: string | null; failed?: boolean };

/** Trade-in request: details, up to three photos, sent to an advisor or discussed with Fahim. */
export function TradeInCard({ models }: { models: ModelOption[] }) {
  const { t, f, n, href } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [car, setCar] = useState("");
  const [year, setYear] = useState("");
  const [km, setKm] = useState("");
  const [wanted, setWanted] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const nextKey = useRef(1);
  const ids = { car: useId(), year: useId(), km: useId(), to: useId() };
  const uploading = photos.some((p) => !p.id && !p.failed);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function addFiles(files: FileList | null) {
    if (!files) return;
    const room = 3 - photos.length;
    for (const file of [...files].slice(0, room)) {
      const key = nextKey.current++;
      const url = URL.createObjectURL(file);
      setPhotos((list) => [...list, { key, url, id: null }]);
      try {
        const id = await uploadPhoto(file, "trade_in");
        setPhotos((list) => list.map((p) => (p.key === key ? { ...p, id } : p)));
      } catch {
        setPhotos((list) => list.filter((p) => p.key !== key));
        URL.revokeObjectURL(url);
        toast(t.photoFail, "error");
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  const ready = car.trim().length >= 2;
  const photoIds = photos.map((p) => p.id).filter((x): x is string => !!x);

  const send = () => {
    if (!ready) return toast(t.tNeed, "error");
    start(async () => {
      const res = await sendTradeInLead({ car, year, km, wantedModelId: wanted, photoIds });
      if (!res.ok) return toast(res.error === "rate_limited" || res.error === "limit" ? t.rateLimited : t.actionFailed, "error");
      toast(t.tradeSent);
      setCar("");
      setYear("");
      setKm("");
      setPhotos([]);
    });
  };

  const ask = () => {
    if (!ready) return toast(t.tNeed, "error");
    const to = models.find((m) => m.id === wanted);
    queueForFahim({
      text: f(t.askTradeMsg, { car: car.trim(), year: year ? ` ${year}` : "", km: km ? ` (${n(Number(km))} ${t.unitKm})` : "", to: to ? `BYD ${to.name}` : t.askTradeAny }),
      imageIds: photoIds.slice(0, 3),
    });
    router.push(href("/fahim"));
  };

  return (
    <Card id="trade" className="scroll-mt-20">
      <CardTitle icon={<ArrowLeftRight className="size-[1.125rem]" aria-hidden />}>{t.tradeT}</CardTitle>
      <p className="mt-2 text-sm text-stone">{t.tradeS}</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Field label={t.tBrand} htmlFor={ids.car} className="sm:col-span-2">
          <Input id={ids.car} value={car} onChange={(e) => setCar(e.target.value)} maxLength={80} placeholder="Dacia Logan" autoComplete="off" />
        </Field>
        <Field label={t.tYear} htmlFor={ids.year}>
          <Input id={ids.year} type="number" inputMode="numeric" dir="ltr" min={1980} max={2100} value={year} onChange={(e) => setYear(e.target.value)} placeholder="2017" className="text-start" />
        </Field>
        <Field label={t.tKm} htmlFor={ids.km}>
          <Input id={ids.km} type="number" inputMode="numeric" dir="ltr" min={0} value={km} onChange={(e) => setKm(e.target.value)} placeholder="120000" className="text-start" />
        </Field>
        <Field label={t.tTo} htmlFor={ids.to} className="sm:col-span-2">
          <Select id={ids.to} value={wanted} onChange={(e) => setWanted(e.target.value)}>
            <option value="">—</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                BYD {m.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="mt-4">
        <p className="text-[0.8125rem] font-medium text-stone">{t.tPhotos}</p>
        <div className="mt-1.5 flex gap-2.5">
          {photos.map((p) => (
            <div key={p.key} className="relative size-20 overflow-hidden rounded-inner bg-mist">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="size-full object-cover" />
              {!p.id ? (
                <span className="absolute inset-0 flex items-center justify-center bg-ink/40 text-paper">
                  <Spinner />
                </span>
              ) : null}
              <button type="button" aria-label={t.photoRemove} onClick={() => setPhotos((list) => list.filter((x) => x.key !== p.key))} className="absolute end-1 top-1 flex size-6 items-center justify-center rounded-full bg-ink/80 text-paper">
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          ))}
          {photos.length < 3 ? (
            <button type="button" onClick={() => fileRef.current?.click()} className="flex size-20 flex-col items-center justify-center gap-1 rounded-inner border border-dashed border-ash text-stone transition-colors hover:border-ink hover:text-ink" aria-label={t.addPhoto}>
              <Camera className="size-5" aria-hidden />
              <span className="num text-xs">{photos.length}/3</span>
            </button>
          ) : null}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => void addFiles(e.target.files)} data-testid="trade-photos" />
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:whitespace-nowrap lg:[&>*]:flex-1 lg:[&>*]:basis-44">
        <Button onClick={send} loading={pending} disabled={uploading} icon={<Send className="flip-rtl size-4" aria-hidden />}>
          {t.tSend}
        </Button>
        <Button variant="secondary" onClick={ask} disabled={uploading} icon={<MessageCircle className="size-4" aria-hidden />}>
          {t.tAsk}
        </Button>
      </div>
    </Card>
  );
}
