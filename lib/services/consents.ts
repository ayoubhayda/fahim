import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { consents, leadQualifications, salesEvents, type ConsentSource, type ConsentType } from "@/lib/db/schema";
import { getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

export const CONSENT_TYPES: ConsentType[] = ["data_processing", "marketing", "whatsapp"];

export type ConsentState = Record<ConsentType, { granted: boolean; at: Date | null }>;

const empty = (): ConsentState => ({
  data_processing: { granted: false, at: null },
  marketing: { granted: false, at: null },
  whatsapp: { granted: false, at: null },
});

/** Current state of each consent = its most recent journal entry. */
export async function currentConsents(userId: string): Promise<ConsentState> {
  const rows = await getDb()
    .selectDistinctOn([consents.type], { type: consents.type, granted: consents.granted, at: consents.createdAt })
    .from(consents)
    .where(eq(consents.userId, userId))
    .orderBy(consents.type, desc(consents.createdAt));
  const state = empty();
  for (const r of rows) if (r.type in state) state[r.type] = { granted: r.granted, at: r.at };
  return state;
}

export async function consentHistory(userId: string) {
  return getDb()
    .select({ id: consents.id, type: consents.type, granted: consents.granted, at: consents.createdAt, source: consents.source, policyVersion: consents.policyVersion })
    .from(consents)
    .where(eq(consents.userId, userId))
    .orderBy(desc(consents.createdAt));
}

/** The exact sentence the person agreed to, kept with the decision. */
export function consentWording(type: ConsentType, locale: Locale): string {
  const m = getMessages(locale);
  return type === "data_processing" ? m.consent : type === "marketing" ? m.offersOpt : m.waOpt;
}

/**
 * Appends one dated decision to the journal (rows are never edited or removed while the account exists).
 * Withdrawing marketing consent also erases the interest history it allowed us to keep.
 */
export async function recordConsent(input: {
  userId: string;
  type: ConsentType;
  granted: boolean;
  source: ConsentSource;
  locale: Locale;
  policyVersion: string;
  at?: Date;
}): Promise<void> {
  const db = getDb();
  await db.insert(consents).values({
    userId: input.userId,
    type: input.type,
    granted: input.granted,
    source: input.source,
    locale: input.locale,
    policyVersion: input.policyVersion,
    wording: consentWording(input.type, input.locale),
    ...(input.at ? { createdAt: input.at } : {}),
  });
  if (input.type === "marketing" && !input.granted) {
    await db.delete(salesEvents).where(eq(salesEvents.userId, input.userId));
    await db.delete(leadQualifications).where(eq(leadQualifications.userId, input.userId));
    await db.execute(sql`update leads set score_at_creation = null where user_id = ${input.userId}`);
  }
}
