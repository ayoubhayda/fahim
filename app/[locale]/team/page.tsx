import { ArrowLeftRight, Headset, Landmark, PhoneCall, Tag, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { FahimFace } from "@/components/brand/fahim-face";
import { FahimLogo } from "@/components/brand/fahim-logo";
import { LocaleSwitch } from "@/components/shell/locale-switch";
import { SignOutButton } from "@/components/shell/sign-out-button";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, EmptyState, Note, Progress } from "@/components/ui/primitives";
import { requireStaff } from "@/lib/auth/session";
import { getModels } from "@/lib/data/catalog";
import { loadTeamView } from "@/lib/data/team";
import type { LeadKind } from "@/lib/db/schema";
import { cityName } from "@/lib/domain/cities";
import { formatDay, formatNumber } from "@/lib/domain/dates";
import { fmt, getMessages } from "@/lib/i18n";
import { isLocale, localeMeta, type Locale } from "@/lib/i18n/config";
import { formatPhone } from "@/lib/phone";
import { DEPARTMENT_FR } from "@/lib/services/handoffs";

export async function generateMetadata({ params }: PageProps<"/[locale]/team">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getMessages(isLocale(locale) ? locale : "da").teamT };
}

const LEAD_ICONS: Record<LeadKind, LucideIcon> = { finance: Landmark, trade_in: ArrowLeftRight, price: Tag, callback: PhoneCall };

/** Sales insight: Auto Nejma's team only. Customers are redirected away before anything is loaded. */
export default async function TeamPage({ params }: PageProps<"/[locale]/team">) {
  const locale = (await params).locale as Locale;
  const viewer = await requireStaff(locale);
  const [view, models] = await Promise.all([loadTeamView({ demoOnly: viewer.isDemo }), getModels()]);
  const t = getMessages(locale);
  const intl = localeMeta[locale].intl;
  const n = (v: number) => formatNumber(v, intl);
  const day = (iso: string) => formatDay(new Date(iso), intl);
  const modelName = (id: string | null) => (id ? (models.find((m) => m.id === id)?.name ?? id) : null);
  const tierLabel = { cold: t.tiers[0], warm: t.tiers[1], hot: t.tiers[2] };
  const who = (name: string | null, phone: string | null) => (
    <>
      <span className="font-medium">{name ?? "—"}</span>
      {phone ? (
        <>
          {" · "}
          <a href={`tel:${phone}`} className="ltr-inline num underline underline-offset-4">
            {formatPhone(phone)}
          </a>
        </>
      ) : null}
    </>
  );

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-fog/70 bg-snow/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[100rem] items-center justify-between gap-3 px-4 lg:h-16 lg:px-8 xl:px-10 2xl:px-12">
          <FahimLogo name={t.appName} />
          <div className="flex items-center gap-2">
            <LocaleSwitch />
            <SignOutButton />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto flex max-w-[100rem] flex-col gap-6 px-4 pb-16 pt-6 lg:px-8 lg:pt-10 xl:px-10 2xl:px-12">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            {viewer.name ? (
              <div className="mb-5 flex items-center gap-3.5">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-lg font-medium text-paper" aria-hidden>
                  {viewer.name.trim().charAt(0)}
                </span>
                <div className="min-w-0">
                  <p className="text-lg font-medium leading-tight">{fmt(t.hi, { n: viewer.name })}</p>
                  {viewer.title ? <p className="text-sm leading-snug text-stone">{viewer.title}</p> : null}
                </div>
              </div>
            ) : null}
            <h1 className="text-[1.75rem] font-normal leading-tight lg:text-4xl">{t.teamT}</h1>
            <p className="mt-1 max-w-2xl text-stone">{t.teamSub}</p>
            {viewer.isDemo ? <Note className="mt-2">{t.teamDemo}</Note> : null}
          </div>
          {viewer.kind ? (
            <ButtonLink href={`/${locale}`} variant="primary" className="self-start lg:self-auto" icon={<FahimFace className="size-5" mood="still" />}>
              {t.teamApp}
            </ButtonLink>
          ) : null}
        </div>

        {/* The day at a glance */}
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {(
            [
              [t.prospects, view.prospects.length, false],
              [tierLabel.hot, view.prospects.filter((p) => p.score.tier === "hot").length, true],
              [t.requestsT, view.leads.length, false],
              [t.transfersT, view.handoffs.length, false],
            ] as const
          ).map(([label, value, accent]) => (
            <div key={label} className="rounded-card border border-fog bg-paper p-4 lg:p-5">
              <dt className="text-sm text-stone">{label}</dt>
              <dd className={`num mt-1 text-4xl font-normal leading-none lg:text-5xl ${accent && value > 0 ? "text-signal" : ""}`}>{n(value)}</dd>
            </div>
          ))}
        </dl>

        <section aria-labelledby="prospects">
          <h2 id="prospects" className="mb-3 flex items-center gap-2 text-lg font-medium">
            {t.prospects} <Badge>{view.prospects.length}</Badge>
          </h2>
          {view.prospects.length === 0 ? (
            <Card>
              <EmptyState title={t.noProspects} />
            </Card>
          ) : (
            <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {view.prospects.map((p) => {
                const s = p.score;
                const hot = s.tier === "hot";
                return (
                  <li key={p.userId}>
                    <Card as="article" className="h-full" data-testid="prospect" data-tier={s.tier}>
                      <div className="flex items-start gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-lg leading-snug">{who(p.name, p.phone)}</p>
                          <p className="text-sm text-stone">
                            {[cityName(p.city, locale), p.lastActive ? fmt(t.lastActive, { d: day(p.lastActive) }) : null].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <div className="shrink-0 text-end">
                          <p className={`num text-4xl font-normal leading-none ${hot ? "text-signal" : ""}`} data-testid="score">
                            {s.score}
                          </p>
                          <Badge tone={hot ? "signal" : s.tier === "warm" ? "ink" : "neutral"} className="mt-1.5">
                            {tierLabel[s.tier]}
                          </Badge>
                        </div>
                      </div>
                      <div className="mt-3">
                        <Progress value={s.score / 100} tone={hot ? "signal" : "ink"} label={t.teamT} />
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                        {(
                          [
                            [t.insModel, modelName(s.favModelId) ? `BYD ${modelName(s.favModelId)}` : null],
                            [t.insBudget, p.budgetMad ? `${n(p.budgetMad)} ${t.dh}` : null],
                            [t.insTime, p.timeline ? t.tl[p.timeline] : null],
                            [t.insPay, p.payment ? t.pay[p.payment] : null],
                            [t.currentCar, p.currentCar],
                            [t.usageL, p.usage],
                          ] as const
                        ).map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-xs text-stone">{label}</dt>
                            <dd className="font-medium" dir="auto">
                              {value ?? "—"}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-4 rounded-inner bg-mist p-3.5">
                        <p className="text-xs font-medium text-stone">{t.insWhy}</p>
                        <ul className="mt-1.5 flex flex-wrap gap-1.5">
                          {s.reasons.length ? (
                            s.reasons.slice(0, 6).map((r) => (
                              <li key={r.key} className="rounded-full bg-paper px-2.5 py-1 text-[0.8125rem]">
                                {t.rs[r.key]} <span className="num font-medium">+{r.points}</span>
                              </li>
                            ))
                          ) : (
                            <li className="text-sm text-stone">—</li>
                          )}
                        </ul>
                      </div>
                      <div className="mt-3">
                        <p className="text-xs font-medium text-stone">{t.insNext}</p>
                        <p className="mt-0.5 text-[0.9375rem] leading-relaxed">{t.nx[s.tier]}</p>
                      </div>
                      {p.consentSince ? <Note className="mt-3">{fmt(t.consentSince, { d: day(p.consentSince) })}</Note> : null}
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
          <section aria-labelledby="requests">
            <h2 id="requests" className="mb-3 flex items-center gap-2 text-lg font-medium">
              {t.requestsT} <Badge>{view.leads.length}</Badge>
            </h2>
            <Card className="!p-2">
              {view.leads.length === 0 ? (
                <EmptyState title={t.noRequests} />
              ) : (
                <ul className="flex flex-col divide-y divide-fog">
                  {view.leads.map((l) => {
                    const Icon = LEAD_ICONS[l.kind];
                    const p = l.payload as Record<string, string | number | string[] | null | undefined>;
                    const detail =
                      l.kind === "finance"
                        ? [p.downPct != null ? `${p.downPct} %` : null, p.months ? `${p.months} mois` : null, p.monthlyMad ? `${n(Number(p.monthlyMad))} ${t.dh}${t.perMonth}` : null]
                        : l.kind === "trade_in"
                          ? [p.car, p.year, p.km ? `${n(Number(p.km))} ${t.unitKm}` : null]
                          : l.kind === "price"
                            ? [p.targetPriceMad ? `${n(Number(p.targetPriceMad))} ${t.dh}` : null, p.notes]
                            : [p.summary];
                    if (l.kind !== "price" && p.notes) detail.push(p.notes);
                    const photos = Array.isArray(p.photoIds) ? (p.photoIds as string[]) : [];
                    return (
                      <li key={l.id} className="flex items-start gap-3 p-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mist">
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="font-medium leading-snug">
                            {t.leadKinds[l.kind]}
                            {modelName(l.modelId) ? ` · BYD ${modelName(l.modelId)}` : ""}
                          </p>
                          <p>{who(l.name, l.phone)}</p>
                          <p className="text-stone" dir="auto">
                            {detail.filter(Boolean).join(" · ")}
                          </p>
                          {photos.length ? (
                            <div className="mt-2 flex gap-1.5">
                              {photos.slice(0, 3).map((id) => (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img key={id} src={`/api/files/${id}`} alt="" className="size-14 rounded-xl object-cover" loading="lazy" />
                              ))}
                            </div>
                          ) : null}
                          <p className="mt-1 text-xs text-ash">
                            {day(l.createdAt)}
                            {l.source === "fahim" ? " · Fahim" : ""}
                          </p>
                        </div>
                        {l.score !== null ? <span className="num rounded-full bg-ink px-2.5 py-1 text-xs font-medium text-paper">{l.score}</span> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </section>

          <section aria-labelledby="transfers">
            <h2 id="transfers" className="mb-3 flex items-center gap-2 text-lg font-medium">
              {t.transfersT} <Badge>{view.handoffs.length}</Badge>
            </h2>
            <Card className="!p-2">
              {view.handoffs.length === 0 ? (
                <EmptyState title={t.noTransfers} />
              ) : (
                <ul className="flex flex-col divide-y divide-fog">
                  {view.handoffs.map((h) => (
                    <li key={h.id} className="flex items-start gap-3 p-3">
                      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${h.department === "assist" ? "bg-signal-soft text-signal" : "bg-mist"}`}>
                        <Headset className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="font-medium leading-snug">{h.department ? t.depts[h.department][0] : "—"}</p>
                        <p>{who(h.name, h.phone)}</p>
                        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-graphite" dir="ltr" lang="fr">
                          {h.summaryFr}
                        </p>
                        <p className="mt-1 text-xs text-ash">
                          {day(h.createdAt)}
                          {h.channel ? ` · ${h.channel}` : ""}
                          {h.department ? ` · ${DEPARTMENT_FR[h.department]}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}
