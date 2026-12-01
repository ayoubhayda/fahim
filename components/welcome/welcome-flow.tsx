"use client";

import { ArrowLeft, CarFront, ChevronRight, Compass, Info, LogOut, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { FahimFace } from "@/components/brand/fahim-face";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Card, Checkbox, Field, Input, Note, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { completeSignup } from "@/lib/actions/account";
import { requestOtp, signInDemo, signOut, verifyOtp } from "@/lib/auth/actions";
import { cn } from "@/lib/cn";
import { CITIES } from "@/lib/domain/cities";

type Props = {
  /** Set when the person is signed in but has not finished sign-up yet. */
  signedInPhone: string | null;
  demoAccounts: boolean;
  smsDemo: boolean;
  guestMarketingRequired: boolean;
  models: Array<{ id: string; name: string }>;
};

type Step = "phone" | "code" | "choose" | "form";

export function WelcomeFlow({ signedInPhone, demoAccounts, smsDemo, guestMarketingRequired, models }: Props) {
  const { t, f, locale, href } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [step, setStep] = useState<Step>(signedInPhone ? "choose" : "phone");
  const [pending, start] = useTransition();
  const [demoPending, setDemoPending] = useState<string | null>(null);

  // phone + code
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  // sign-up choices
  const [consent, setConsent] = useState(false);
  const [offers, setOffers] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [kind, setKind] = useState<"owner" | "guest">("owner");

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step]);

  const failText = (e: string) => (e === "invalid_phone" ? t.phoneInvalid : e === "rate_limited" ? t.rateLimited : e === "staff_needs_sms" ? t.staffNeedsSms : e === "bad_code" ? t.badCode : e === "expired" ? t.codeExpired : t.actionFailed);

  /** `form` is given when the phone form is submitted: its field is the source of truth, even if it was typed before the page finished loading. */
  function send(form?: FormData) {
    const number = form ? String(form.get("phone") ?? "") : phone;
    if (form) setPhone(number);
    if (number.replace(/\D/g, "").length < 9) return setError(t.phoneInvalid);
    setError(null);
    start(async () => {
      const res = await requestOtp({ phone: number, locale });
      if (!res.ok) return setError(failText(res.error));
      setSentTo(res.phone);
      setDemoCode(res.demoCode ?? null);
      queuedCode.current = null;
      setCode("");
      setWait(30);
      setStep("code");
    });
  }

  // A code typed or pasted while the code screen is still settling is checked as soon as it has, instead of being ignored.
  const queuedCode = useRef<string | null>(null);

  function verify(value: string) {
    if (pending) return void (queuedCode.current = value);
    queuedCode.current = null;
    setError(null);
    start(async () => {
      const res = await verifyOtp({ phone: sentTo, code: value, locale });
      if (!res.ok) {
        setCode("");
        return setError(failText(res.error));
      }
      if (res.next === "setup") {
        setStep("choose");
        router.refresh();
      } else router.replace(href(res.next === "team" ? "/team" : "/"));
    });
  }

  const verifyRef = useRef(verify);
  useEffect(() => {
    verifyRef.current = verify;
  });
  useEffect(() => {
    if (!pending && step === "code" && queuedCode.current) verifyRef.current(queuedCode.current);
  }, [pending, step]);

  function demo(which: "owner" | "guest" | "staff") {
    setDemoPending(which);
    start(async () => {
      const res = await signInDemo(which, locale);
      if (res && !res.ok) toast(res.error === "rate_limited" ? t.rateLimited : t.actionFailed, "error");
      setDemoPending(null);
    });
  }

  function checkChoices(k: "owner" | "guest"): boolean {
    if (!consent) return toast(t.needConsent, "error"), false;
    if (k === "guest" && guestMarketingRequired && !offers) return toast(t.needOffers, "error"), false;
    return true;
  }

  function quick(k: "owner" | "guest") {
    if (!checkChoices(k)) return;
    setDemoPending(`quick-${k}`);
    start(async () => {
      const res = await completeSignup({ kind: k, mode: "quick", consent: true, offers, whatsapp: false, locale });
      if (res && !res.ok) toast(res.error === "need_offers" ? t.needOffers : res.error === "need_consent" ? t.needConsent : t.actionFailed, "error");
      setDemoPending(null);
    });
  }

  function submitForm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!checkChoices(kind)) return;
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    start(async () => {
      const res = await completeSignup({ kind, mode: "manual", consent: true, offers, whatsapp, locale, profile: data });
      if (res && !res.ok) toast(res.error === "need_offers" ? t.needOffers : res.error === "profile" ? t.actionFailed : t.actionFailed, "error");
    });
  }

  const consentBoxes = (
    <div className="flex flex-col gap-2.5">
      <Checkbox
        checked={consent}
        onChange={(e) => setConsent(e.target.checked)}
        label={
          <>
            {t.consent} <span className="whitespace-nowrap text-stone">({t.consentRequired})</span>
          </>
        }
      />
      <Checkbox checked={offers} onChange={(e) => setOffers(e.target.checked)} label={t.offersOpt} />
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {step === "phone" && (
        <>
          {demoAccounts && (
            <Card className="animate-rise !p-4">
              <div className="flex items-center justify-between gap-2 px-1">
                <h2 className="font-medium">{t.demoT}</h2>
                <span className="text-[0.8125rem] text-stone">{t.demoHint}</span>
              </div>
              <div className="mt-3 flex flex-col gap-2">
                {(
                  [
                    ["owner", t.demoO, CarFront],
                    ["guest", t.demoG, Compass],
                    ["staff", t.demoTeam, Users],
                  ] as const
                ).map(([which, label, Icon]) => (
                  // A form, so a tap made before the page has finished loading is replayed instead of lost.
                  <form key={which} action={() => demo(which)} className="contents">
                    <button
                      type="submit"
                      disabled={pending}
                      className="flex h-14 items-center gap-3 rounded-inner bg-mist px-3 text-start text-[0.9375rem] font-medium transition-colors hover:bg-fog disabled:opacity-50"
                    >
                      <span className="flex size-9 items-center justify-center rounded-full bg-paper">
                        <Icon className="size-[1.125rem]" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">{label}</span>
                      {demoPending === which ? <span className="size-4 animate-spin rounded-full border-2 border-ink border-e-transparent" /> : <ChevronRight className="flip-rtl size-4 text-stone" aria-hidden />}
                    </button>
                  </form>
                ))}
              </div>
            </Card>
          )}

          <Card className="animate-rise">
            <form action={send} className="flex flex-col gap-4" noValidate>
              <h2 className="text-xl font-medium">{t.loginT}</h2>
              <Field label={t.fPhone} htmlFor="phone" error={error}>
                <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="06 12 34 56 78" value={phone} onChange={(e) => setPhone(e.target.value)} className="text-start text-lg tracking-wide" required aria-invalid={!!error} />
              </Field>
              <Button type="submit" size="lg" loading={pending && !demoPending}>
                {t.sendCode}
              </Button>
              {smsDemo && (
                <p className="flex items-start gap-2 text-[0.8125rem] text-stone">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {t.smsDemoT}
                </p>
              )}
            </form>
          </Card>
        </>
      )}

      {step === "code" && (
        <Card className="animate-rise">
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-xl font-medium">{t.codeT}</h2>
              <p className="mt-1 text-sm text-stone">
                {f(t.codeSentTo, { p: "" })}
                <span className="ltr-inline font-medium text-ink">{sentTo}</span>
              </p>
            </div>
            {demoCode && (
              <div className="rounded-inner border border-dashed border-ash bg-snow p-4">
                <p className="text-sm font-medium">{t.smsDemoT}</p>
                <p className="mt-1 text-[0.8125rem] text-stone">{t.smsDemoB}</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="num font-mono text-2xl font-medium tracking-[0.3em]" dir="ltr" data-testid="demo-code">
                    {demoCode}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setCode(demoCode);
                      verify(demoCode);
                    }}
                    disabled={pending}
                  >
                    {t.useCode}
                  </Button>
                </div>
              </div>
            )}
            <Field label={t.codeL} htmlFor="code" error={error}>
              <Input
                ref={codeRef}
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                dir="ltr"
                value={code}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setCode(v);
                  if (v.length === 6) verify(v);
                }}
                className="num h-14 text-center font-mono text-2xl tracking-[0.4em]"
                aria-invalid={!!error}
              />
            </Field>
            <Button size="lg" loading={pending} disabled={code.length !== 6} onClick={() => verify(code)}>
              {pending ? t.verifying : t.verify}
            </Button>
            <div className="flex items-center justify-between gap-3 text-sm">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 font-medium text-stone hover:text-ink"
                onClick={() => {
                  setStep("phone");
                  setError(null);
                }}
              >
                <ArrowLeft className="flip-rtl size-4" aria-hidden />
                {t.changeNumber}
              </button>
              <button type="button" className="font-medium text-ink disabled:text-ash" disabled={wait > 0 || pending} onClick={() => send()}>
                {wait > 0 ? f(t.resendIn, { s: wait }) : t.resend}
              </button>
            </div>
          </div>
        </Card>
      )}

      {step === "choose" && (
        <Card className="animate-rise">
          <div className="flex flex-col gap-4">
            <h2 className="text-xl font-medium">{t.newUser}</h2>
            {consentBoxes}
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(
                [
                  ["owner", t.ownerB, t.ownerS, CarFront],
                  ["guest", t.guestB, t.guestS, Compass],
                ] as const
              ).map(([k, title, sub, Icon]) => (
                <button
                  key={k}
                  type="button"
                  disabled={pending}
                  data-testid={`quick-${k}`}
                  onClick={() => quick(k)}
                  className={cn("flex flex-col items-start gap-3 rounded-inner p-4 text-start transition-colors disabled:opacity-60", k === "owner" ? "bg-ink text-paper hover:bg-graphite" : "bg-mist hover:bg-fog")}
                >
                  <span className={cn("flex size-10 items-center justify-center rounded-full", k === "owner" ? "bg-paper/15" : "bg-paper")}>{demoPending === `quick-${k}` ? <span className="size-4 animate-spin rounded-full border-2 border-current border-e-transparent" /> : <Icon className="size-5" aria-hidden />}</span>
                  <span>
                    <span className="block font-medium">{title}</span>
                    <span className={cn("mt-0.5 block text-[0.8125rem] leading-snug", k === "owner" ? "text-paper/70" : "text-stone")}>{sub}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="flex items-start gap-2.5 rounded-inner bg-snow p-3 text-sm text-graphite">
              <FahimFace className="size-6 shrink-0" mood="still" />
              {t.fahimFills}
            </p>
            <div className="flex flex-col gap-1">
              {(
                [
                  ["owner", t.manualO],
                  ["guest", t.manualG],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className="flex h-11 items-center justify-between rounded-full px-3 text-sm font-medium text-graphite hover:bg-mist"
                  data-testid={`manual-${k}`}
                  onClick={() => {
                    if (!checkChoices(k)) return;
                    setKind(k);
                    setStep("form");
                  }}
                >
                  {label}
                  <ChevronRight className="flip-rtl size-4 text-stone" aria-hidden />
                </button>
              ))}
            </div>
          </div>
        </Card>
      )}

      {step === "form" && (
        <Card className="animate-rise">
          <form onSubmit={submitForm} className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setStep("choose")} aria-label={t.back} className="-ms-2 inline-flex size-10 items-center justify-center rounded-full hover:bg-mist">
                <ArrowLeft className="flip-rtl size-5" aria-hidden />
              </button>
              <h2 className="text-xl font-medium">{kind === "owner" ? t.ownerB : t.guestB}</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.fName} htmlFor="f-name">
                <Input id="f-name" name="name" autoComplete="given-name" required maxLength={60} />
              </Field>
              <Field label={t.fCity} htmlFor="f-city">
                <Select id="f-city" name="city" defaultValue="casa">
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "fr" ? c.fr : locale === "en" ? c.en : c.ar}
                    </option>
                  ))}
                </Select>
              </Field>
              {kind === "owner" && (
                <>
                  <Field label={t.fModel} htmlFor="f-model">
                    <Select id="f-model" name="model" defaultValue={models[0]?.id}>
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          BYD {m.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t.fPlate} htmlFor="f-plate">
                    <Input id="f-plate" name="plate" maxLength={24} placeholder="12345-أ-6" />
                  </Field>
                  <Field label={t.fKm} htmlFor="f-km">
                    <Input id="f-km" name="km" type="number" inputMode="numeric" min={0} max={1500000} dir="ltr" />
                  </Field>
                  <Field label={t.fBuy} htmlFor="f-buy">
                    <Input id="f-buy" name="purchaseDate" type="date" dir="ltr" />
                  </Field>
                  <Field label={t.fLastSvc} htmlFor="f-last">
                    <Input id="f-last" name="lastServiceKm" type="number" inputMode="numeric" min={0} max={1500000} dir="ltr" />
                  </Field>
                  <Field label={t.dIns} htmlFor="f-ins">
                    <Input id="f-ins" name="insuranceEnd" type="date" dir="ltr" />
                  </Field>
                  <Field label={t.dTech} htmlFor="f-tech">
                    <Input id="f-tech" name="techInspectionEnd" type="date" dir="ltr" />
                  </Field>
                  <Field label={t.dVig} htmlFor="f-vig">
                    <Input id="f-vig" name="vignetteEnd" type="date" dir="ltr" />
                  </Field>
                </>
              )}
            </div>
            {consentBoxes}
            <Checkbox checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} label={t.waOpt} />
            <Button type="submit" size="lg" loading={pending}>
              {t.save}
            </Button>
          </form>
        </Card>
      )}

      <div className="flex flex-col items-center gap-3 px-2 text-center">
        <Note className="flex items-start gap-2 text-start">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {t.privacy}{" "}
            <Link href={href("/privacy")} className="font-medium text-ink underline underline-offset-4">
              {t.privacyLink}
            </Link>
          </span>
        </Note>
        {signedInPhone && (
          <button type="button" onClick={() => start(() => signOut(locale))} className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-stone hover:bg-mist hover:text-ink">
            <LogOut className="flip-rtl size-4" aria-hidden />
            {t.logout}
          </button>
        )}
        <p className="text-xs text-ash">{t.credit}</p>
      </div>
    </div>
  );
}
