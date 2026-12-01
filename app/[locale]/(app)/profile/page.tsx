import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";
import { requireViewer } from "@/lib/auth/session";
import { getModels } from "@/lib/data/catalog";
import { getMessages } from "@/lib/i18n";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { formatPhone } from "@/lib/phone";
import { consentHistory } from "@/lib/services/consents";

export async function generateMetadata({ params }: PageProps<"/[locale]/profile">): Promise<Metadata> {
  const { locale } = await params;
  return { title: getMessages(isLocale(locale) ? locale : "da").profileT };
}

export default async function ProfilePage({ params }: PageProps<"/[locale]/profile">) {
  const locale = (await params).locale as Locale;
  const viewer = await requireViewer(locale);
  const [models, history] = await Promise.all([getModels(), consentHistory(viewer.userId)]);
  const v = viewer.vehicle;
  const iso = (d: Date | null) => (d ? d.toISOString() : null);
  return (
    <ProfileView
      // Saved values come back as new defaults: remount the forms when they change.
      key={JSON.stringify([viewer.name, viewer.city, viewer.kind, v])}
      models={models.map((m) => ({ id: m.id, name: m.name }))}
      data={{
        name: viewer.name,
        phone: formatPhone(viewer.phone) || "—",
        city: viewer.city,
        title: viewer.title,
        kind: viewer.kind,
        isDemo: viewer.isDemo,
        isStaff: viewer.role === "staff",
        vehicle: v ? { model: v.modelId ?? v.modelLabel ?? "", plate: v.plate, km: v.km, purchaseDate: v.purchaseDate, lastServiceKm: v.lastServiceKm, insuranceEnd: v.insuranceEnd, techInspectionEnd: v.techInspectionEnd, vignetteEnd: v.vignetteEnd } : null,
        consents: {
          data_processing: { granted: viewer.consents.data_processing.granted, at: iso(viewer.consents.data_processing.at) },
          marketing: { granted: viewer.consents.marketing.granted, at: iso(viewer.consents.marketing.at) },
          whatsapp: { granted: viewer.consents.whatsapp.granted, at: iso(viewer.consents.whatsapp.at) },
        },
        history: history.map((h) => ({ id: h.id, type: h.type, granted: h.granted, at: h.at.toISOString() })),
      }}
    />
  );
}
