import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { profiles, vehicles, type UserKind, type UserRole } from "@/lib/db/schema";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/config";
import { currentConsents, type ConsentState } from "@/lib/services/consents";
import { getAuth } from "./index";

export type ViewerVehicle = {
  id: string;
  modelId: string | null;
  modelLabel: string | null;
  plate: string | null;
  km: number | null;
  purchaseDate: string | null;
  lastServiceKm: number | null;
  insuranceEnd: string | null;
  techInspectionEnd: string | null;
  vignetteEnd: string | null;
};

export type Viewer = {
  userId: string;
  phone: string | null;
  role: UserRole;
  /** Null until the person has finished sign-up (chosen owner or guest and accepted data processing). */
  kind: UserKind | null;
  name: string | null;
  city: string | null;
  title: string | null;
  about: string | null;
  locale: Locale;
  isDemo: boolean;
  vehicle: ViewerVehicle | null;
  consents: ConsentState;
};

/** "Sanaâ Zagouri" → "Sanaâ": what a greeting uses. */
export function firstName(name: string | null): string | null {
  return name?.trim().split(/\s+/)[0] || null;
}

export async function loadViewer(userId: string, phone: string | null): Promise<Viewer> {
  const db = getDb();
  const [profileRows, vehicleRows, consents] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1),
    db.select().from(vehicles).where(eq(vehicles.userId, userId)).limit(1),
    currentConsents(userId),
  ]);
  const p = profileRows[0];
  const v = vehicleRows[0];
  return {
    userId,
    phone,
    role: p?.role ?? "customer",
    kind: p?.kind ?? null,
    name: p?.name ?? null,
    city: p?.city ?? null,
    title: p?.title ?? null,
    about: p?.about ?? null,
    locale: isLocale(p?.locale) ? p.locale : defaultLocale,
    isDemo: p?.isDemo ?? false,
    vehicle: v
      ? {
          id: v.id,
          modelId: v.modelId,
          modelLabel: v.modelLabel,
          plate: v.plate,
          km: v.km,
          purchaseDate: v.purchaseDate,
          lastServiceKm: v.lastServiceKm,
          insuranceEnd: v.insuranceEnd,
          techInspectionEnd: v.techInspectionEnd,
          vignetteEnd: v.vignetteEnd,
        }
      : null,
    consents,
  };
}

/** The signed-in person, or null. Memoised for the duration of one request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const phone = (session.user as { phoneNumber?: string | null }).phoneNumber ?? null;
  return loadViewer(session.user.id, phone);
});

/** For pages of the app: a signed-in person who has completed sign-up, otherwise the welcome screen. */
export async function requireViewer(locale: Locale): Promise<Viewer & { kind: UserKind }> {
  const viewer = await getViewer();
  // Auto Nejma staff use the sales view, not the customer app.
  if (viewer?.role === "staff" && !viewer.kind) redirect(`/${locale}/team`);
  if (!viewer || !viewer.kind || !viewer.consents.data_processing.granted) redirect(`/${locale}/welcome`);
  return viewer as Viewer & { kind: UserKind };
}

/** For the sales view: Auto Nejma staff only. Everyone else is sent back to their own app. */
export async function requireStaff(locale: Locale): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/${locale}/welcome`);
  if (viewer.role !== "staff") redirect(`/${locale}`);
  return viewer;
}

/** For server actions and API routes: never redirects, the caller answers 401. */
export async function getActiveViewer(): Promise<(Viewer & { kind: UserKind }) | null> {
  const viewer = await getViewer();
  if (!viewer || !viewer.kind || !viewer.consents.data_processing.granted) return null;
  return viewer as Viewer & { kind: UserKind };
}

export type ActiveViewer = Viewer & { kind: UserKind };
