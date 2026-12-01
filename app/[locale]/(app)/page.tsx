import { MyCarCard } from "@/components/home/my-car";
import { FinanceCalculator, SavingsCalculator, TradeInCard } from "@/components/home/calculators";
import { Hero } from "@/components/home/hero";
import { DocumentsCard, HistoryCard, ServicePlanCard, WarrantyCard, type DocRow } from "@/components/home/owner-cards";
import { QuickActions } from "@/components/home/quick-actions";
import { RangeList } from "@/components/home/range-list";
import { HandoffProvider } from "@/components/handoff/handoff-sheet";
import { Note } from "@/components/ui/primitives";
import { requireViewer } from "@/lib/auth/session";
import { getModels } from "@/lib/data/catalog";
import { listServiceHistory } from "@/lib/data/owner";
import { getSettings } from "@/lib/data/settings";
import { cityName } from "@/lib/domain/cities";
import { formatDate, todayIso } from "@/lib/domain/dates";
import { docState, serviceStatus, warrantyStatus } from "@/lib/domain/vehicle";
import { fmt, getMessages } from "@/lib/i18n";
import { localeMeta, type Locale } from "@/lib/i18n/config";
import { formatPhone } from "@/lib/phone";

export default async function HomePage({ params, searchParams }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  const viewer = await requireViewer(locale);
  const [settings, models, query] = await Promise.all([getSettings(), getModels(), searchParams]);
  const t = getMessages(locale);
  const base = `/${locale}`;
  const today = todayIso();
  const options = models.map((m) => ({ id: m.id, name: m.name, priceFromMad: m.priceFromMad }));
  const finModel = typeof query.fin === "string" ? query.fin : null;

  const finance = <FinanceCalculator models={options} officialRatePct={settings.finance.annualRatePct} defaultDownPct={settings.finance.defaultDownPct} defaultMonths={settings.finance.defaultMonths} initialModelId={finModel} />;
  const trade = <TradeInCard models={options} />;
  const footer = (
    <Note className="px-2 text-center">
      {fmt(t.dataNote, { d: formatDate(models.map((m) => m.verifiedAt ?? "").sort().at(-1) || today, localeMeta[locale].intl, { day: "numeric", month: "long", year: "numeric" }) })}
    </Note>
  );

  if (viewer.kind === "guest") {
    return (
      <HandoffProvider kind="guest">
        <div className="flex flex-col gap-4 lg:gap-5">
          <Hero name={viewer.name} kind="guest" />
          <QuickActions kind="guest" t={t} base={base} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-5">
            {/* Phone order follows the reference: range, finance, trade-in. On desktop finance sits beside the other two. */}
            <div className="min-w-0">
              <RangeList models={models} t={t} locale={locale} base={base} />
            </div>
            <div className="min-w-0 lg:row-span-2">{finance}</div>
            <div className="min-w-0">{trade}</div>
          </div>
          {footer}
        </div>
      </HandoffProvider>
    );
  }

  const v = viewer.vehicle;
  const model = models.find((m) => m.id === v?.modelId) ?? null;
  const carName = model?.name ?? v?.modelLabel ?? null;
  const history = v ? await listServiceHistory(v.id) : [];
  const assist = settings.contacts.assist;
  const docs: DocRow[] = [
    { key: "ins", label: t.dIns, state: docState(v?.insuranceEnd ?? null, today) },
    { key: "tech", label: t.dTech, state: docState(v?.techInspectionEnd ?? null, today) },
    { key: "vig", label: t.dVig, state: docState(v?.vignetteEnd ?? null, today) },
  ];
  // The roadside message is read by Auto Nejma's staff: always in French.
  const waText = ["SOS assistance BYD", carName ? `BYD ${carName}` : null, v?.plate, viewer.name, formatPhone(viewer.phone), cityName(viewer.city, "fr")].filter(Boolean).join(" · ");

  return (
    <HandoffProvider kind="owner">
      <div className="flex flex-col gap-4 lg:gap-5">
        <Hero name={viewer.name} kind="owner" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start lg:gap-5">
          <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
            <MyCarCard
              car={v ? { name: carName, shape: model?.shape ?? "hatch", imageUrl: model?.imageUrl ?? null, plate: v.plate, km: v.km, sinceYear: v.purchaseDate ? formatDate(v.purchaseDate, localeMeta[locale].intl, { month: "long", year: "numeric" }) : null } : null}
              sos={{ phone: assist.phone, whatsapp: assist.whatsapp ?? assist.phone, confirmed: assist.confirmed, waText }}
            />
            <QuickActions kind="owner" t={t} base={base} />
            <ServicePlanCard t={t} locale={locale} base={base} status={v ? serviceStatus(v.km, v.lastServiceKm, settings.service.intervalKm) : null} intervalKm={settings.service.intervalKm} />
            <DocumentsCard t={t} locale={locale} base={base} docs={docs} />
            <WarrantyCard t={t} locale={locale} base={base} status={v ? warrantyStatus(settings.warranty, v.purchaseDate, v.km, today) : null} terms={settings.warranty} />
            <HistoryCard t={t} locale={locale} items={history} />
          </div>
          <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
            <SavingsCalculator defaults={settings.calculator} />
            {finance}
            {trade}
          </div>
        </div>
        {footer}
      </div>
    </HandoffProvider>
  );
}
