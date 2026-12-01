"use client";

import { CarFront, ChevronRight, Compass, FileLock2, LogOut, ShieldCheck, Trash2, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { useI18n } from "@/components/i18n-provider";
import { LocaleSwitch } from "@/components/shell/locale-switch";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardTitle, Field, Input, Note, Select } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { deleteMyAccount, saveProfile, setConsent, switchKind } from "@/lib/actions/account";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/cn";
import { CITIES } from "@/lib/domain/cities";

type Consent = { granted: boolean; at: string | null };
export type ProfileData = {
  name: string | null;
  phone: string;
  city: string | null;
  kind: "owner" | "guest";
  isDemo: boolean;
  isStaff: boolean;
  title: string | null;
  vehicle: { model: string; plate: string | null; km: number | null; purchaseDate: string | null; lastServiceKm: number | null; insuranceEnd: string | null; techInspectionEnd: string | null; vignetteEnd: string | null } | null;
  consents: { data_processing: Consent; marketing: Consent; whatsapp: Consent };
  history: Array<{ id: string; type: "data_processing" | "marketing" | "whatsapp"; granted: boolean; at: string }>;
};

export function ProfileView({ data, models }: { data: ProfileData; models: Array<{ id: string; name: string }> }) {
  const { t, f, d, locale, href } = useI18n();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const day = (iso: string) => d(iso, { day: "numeric", month: "long", year: "numeric" });
  const v = data.vehicle;
  const knownModel = v && models.some((m) => m.id === v.model);

  const run = (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    start(async () => {
      await fn();
      setBusy(null);
    });
  };

  const save = (key: string) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget).entries());
    run(key, async () => {
      const res = await saveProfile(values);
      toast(res.ok ? t.profSaved : res.error === "rate_limited" ? t.rateLimited : t.actionFailed, res.ok ? "ok" : "error");
    });
  };

  const consent = (type: "marketing" | "whatsapp", granted: boolean) =>
    run(`consent-${type}`, async () => {
      const res = await setConsent({ type, granted, locale });
      if (!res.ok) toast(t.actionFailed, "error");
    });

  const consentRows = [
    { type: "data_processing" as const, label: t.cData, text: t.consent, note: t.cDataNote, locked: true },
    { type: "marketing" as const, label: t.cMarketing, text: t.offersOpt, note: t.cMarketingNote, locked: false },
    { type: "whatsapp" as const, label: t.cWhatsapp, text: t.waOpt, note: null, locked: false },
  ];
  const labelOf = { data_processing: t.cData, marketing: t.cMarketing, whatsapp: t.cWhatsapp };

  const stack = "flex min-w-0 flex-col gap-4 lg:gap-5";
  const owner = data.kind === "owner";

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <header className="flex items-center gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-ink text-2xl font-medium text-paper" aria-hidden>
          {data.name?.trim()?.[0]?.toUpperCase() ?? <UserRound className="size-7" />}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[1.75rem] font-normal leading-tight">{data.name || t.profileT}</h1>
          {data.title ? <p className="text-[0.9375rem] leading-snug text-graphite">{data.title}</p> : null}
          <p className="text-sm text-stone">
            {f(t.phoneL, { p: "" })}
            <span className="ltr-inline">{data.phone}</span>
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge tone="ink">{data.kind === "owner" ? t.mOwner : t.mGuest}</Badge>
            {data.isDemo ? <Badge tone="outline">{t.demoAccount}</Badge> : null}
          </div>
        </div>
      </header>

      {/* Two stacks up to xl. From 3xl: three columns, with an owner's car in the middle one. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-5 3xl:grid-cols-3 3xl:grid-rows-[auto_1fr]">
        <div className={cn(stack, owner && "3xl:contents")}>
          <Card className={cn(owner && "3xl:col-start-1 3xl:row-start-1")}>
            <CardTitle icon={<UserRound className="size-[1.125rem]" aria-hidden />}>{t.infoT}</CardTitle>
            <form onSubmit={save("info")} className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label={t.fName} htmlFor="p-name">
                <Input id="p-name" name="name" defaultValue={data.name ?? ""} maxLength={60} autoComplete="given-name" required />
              </Field>
              <Field label={t.fCity} htmlFor="p-city">
                <Select id="p-city" name="city" defaultValue={data.city ?? "casa"}>
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "fr" ? c.fr : locale === "en" ? c.en : c.ar}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button type="submit" className="sm:col-span-2 lg:w-fit lg:px-10" loading={busy === "info"} disabled={pending}>
                {t.saveChanges}
              </Button>
            </form>
          </Card>

          {owner && (
            <Card className="3xl:col-start-2 3xl:row-span-2 3xl:row-start-1">
              <CardTitle icon={<CarFront className="size-[1.125rem]" aria-hidden />}>{t.carT}</CardTitle>
              <form onSubmit={save("car")} className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label={t.fModel} htmlFor="p-model">
                  <Select id="p-model" name="model" defaultValue={v?.model ?? ""}>
                    <option value="">—</option>
                    {v && v.model && !knownModel ? <option value={v.model}>{v.model}</option> : null}
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        BYD {m.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.fPlate} htmlFor="p-plate">
                  <Input id="p-plate" name="plate" defaultValue={v?.plate ?? ""} maxLength={24} placeholder="12345-أ-6" />
                </Field>
                <Field label={t.fKm} htmlFor="p-km">
                  <Input id="p-km" name="km" type="number" inputMode="numeric" min={0} max={1500000} dir="ltr" defaultValue={v?.km ?? ""} className="text-start" />
                </Field>
                <Field label={t.fLastSvc} htmlFor="p-last">
                  <Input id="p-last" name="lastServiceKm" type="number" inputMode="numeric" min={0} max={1500000} dir="ltr" defaultValue={v?.lastServiceKm ?? ""} className="text-start" />
                </Field>
                <Field label={t.fBuy} htmlFor="p-buy">
                  <Input id="p-buy" name="purchaseDate" type="date" dir="ltr" defaultValue={v?.purchaseDate ?? ""} />
                </Field>
                <Field label={t.dIns} htmlFor="p-ins">
                  <Input id="p-ins" name="insuranceEnd" type="date" dir="ltr" defaultValue={v?.insuranceEnd ?? ""} />
                </Field>
                <Field label={t.dTech} htmlFor="p-tech">
                  <Input id="p-tech" name="techInspectionEnd" type="date" dir="ltr" defaultValue={v?.techInspectionEnd ?? ""} />
                </Field>
                <Field label={t.dVig} htmlFor="p-vig">
                  <Input id="p-vig" name="vignetteEnd" type="date" dir="ltr" defaultValue={v?.vignetteEnd ?? ""} />
                </Field>
                <Button type="submit" className="sm:col-span-2 lg:w-fit lg:px-10" loading={busy === "car"} disabled={pending}>
                  {t.saveChanges}
                </Button>
              </form>
            </Card>
          )}

          <Card className={cn(owner && "3xl:col-start-1 3xl:row-start-2")}>
            <CardTitle>{t.langLabel}</CardTitle>
            <div className="mt-3">
              <LocaleSwitch variant="pills" />
            </div>
          </Card>
        </div>

        <div className={cn(stack, owner ? "3xl:col-start-3 3xl:row-span-2 3xl:row-start-1" : "3xl:col-span-2 3xl:grid 3xl:grid-cols-2 3xl:items-start")}>
          <Card>
            <CardTitle icon={<ShieldCheck className="size-[1.125rem]" aria-hidden />}>{t.consentsT}</CardTitle>
            <ul className="mt-2 flex flex-col divide-y divide-fog">
              {consentRows.map((row) => {
                const c = data.consents[row.type];
                return (
                  <li key={row.type} className="py-4 last:pb-0" data-testid={`consent-${row.type}`} data-granted={c.granted}>
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-snug">{row.label}</p>
                        <p className={cn("text-sm", c.granted ? "text-graphite" : "text-stone")}>{c.at ? f(c.granted ? t.cOn : t.cOff, { d: day(c.at) }) : t.cNever}</p>
                      </div>
                      {row.locked ? (
                        <Badge tone="outline">{t.consentRequired}</Badge>
                      ) : (
                        <Button size="sm" variant={c.granted ? "outline" : "primary"} loading={busy === `consent-${row.type}`} disabled={pending} onClick={() => consent(row.type as "marketing" | "whatsapp", !c.granted)}>
                          {c.granted ? t.withdraw : t.accept}
                        </Button>
                      )}
                    </div>
                    <p className="mt-2 text-[0.8125rem] leading-relaxed text-stone">{row.text}</p>
                    {row.note ? <Note className="mt-1">{row.note}</Note> : null}
                  </li>
                );
              })}
            </ul>
            {data.history.length > 0 && (
              <details className="group mt-4 rounded-inner bg-snow">
                <summary className="flex h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  {t.cHistory}
                  <ChevronRight className="flip-rtl size-4 text-stone transition-transform group-open:rotate-90 rtl:group-open:-rotate-90" aria-hidden />
                </summary>
                <ol className="flex flex-col gap-2 px-3 pb-3 text-[0.8125rem]">
                  {data.history.map((h) => (
                    <li key={h.id} className="flex items-baseline justify-between gap-3">
                      <span>
                        <span className="font-medium">{labelOf[h.type]}</span> · {h.granted ? t.cHistoryOn : t.cHistoryOff}
                      </span>
                      <span className="num shrink-0 text-stone">{day(h.at)}</span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
            <Link href={href("/privacy")} className="mt-3 flex h-11 items-center justify-between gap-2 rounded-full px-3 text-sm font-medium hover:bg-mist">
              <span className="flex items-center gap-2">
                <FileLock2 className="size-4" aria-hidden />
                {t.privacyLink}
              </span>
              <ChevronRight className="flip-rtl size-4 text-stone" aria-hidden />
            </Link>
          </Card>

          <div className={stack}>
          <Card className="!p-2">
            <ul className="flex flex-col">
              {data.isStaff ? (
                <li>
                  <Link href={href("/team")} className="flex h-12 items-center gap-3 rounded-full px-4 font-medium hover:bg-mist">
                    <Users className="size-5" aria-hidden />
                    {t.team}
                  </Link>
                </li>
              ) : null}
              <li>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run("kind", async () => {
                      const res = await switchKind(data.kind === "owner" ? "guest" : "owner");
                      if (!res.ok) toast(t.actionFailed, "error");
                    })
                  }
                  className="flex h-12 w-full items-center gap-3 rounded-full px-4 text-start font-medium hover:bg-mist disabled:opacity-50"
                >
                  {data.kind === "owner" ? <Compass className="size-5" aria-hidden /> : <CarFront className="size-5" aria-hidden />}
                  {data.kind === "owner" ? t.switchGuest : t.switchOwner}
                </button>
              </li>
              <li>
                <button type="button" disabled={pending} onClick={() => run("out", () => signOut(locale))} className="flex h-12 w-full items-center gap-3 rounded-full px-4 text-start font-medium hover:bg-mist disabled:opacity-50" data-testid="logout">
                  <LogOut className="flip-rtl size-5" aria-hidden />
                  {t.logout}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => (data.isDemo ? toast(t.demoLocked, "error") : setConfirmDelete(true))} className="flex h-12 w-full items-center gap-3 rounded-full px-4 text-start font-medium text-signal hover:bg-signal-soft">
                  <Trash2 className="size-5" aria-hidden />
                  {t.deleteT}
                </button>
              </li>
            </ul>
          </Card>
          <p className="px-2 text-center text-xs text-ash">{t.credit}</p>
          </div>
        </div>
      </div>

      <Sheet open={confirmDelete} onOpenChange={setConfirmDelete} title={t.deleteQ} description={t.deleteB}>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
            {t.cancelAction}
          </Button>
          <Button
            variant="danger"
            loading={busy === "delete"}
            onClick={() =>
              run("delete", async () => {
                const res = await deleteMyAccount(locale);
                if (res && !res.ok) {
                  setConfirmDelete(false);
                  toast(res.error === "demo" ? t.demoLocked : t.actionFailed, "error");
                }
              })
            }
          >
            {t.deleteYes}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
