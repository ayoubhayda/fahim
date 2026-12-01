import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/lib/db";
import { settings as settingsTable } from "@/lib/db/schema";
import { DEFAULT_SETTINGS, SETTING_KEYS, settingsSchema, type SettingKey, type Settings } from "@/lib/settings";

export type LoadedSettings = Settings & { placeholders: Record<SettingKey, boolean> };

export async function loadSettings(): Promise<LoadedSettings> {
  const rows = await getDb().select().from(settingsTable);
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const out = { placeholders: {} } as LoadedSettings;
  for (const key of SETTING_KEYS) {
    const row = byKey.get(key);
    const parsed = row ? settingsSchema[key].safeParse(row.value) : null;
    // A malformed row never breaks the app: the documented default is used instead.
    (out as Record<string, unknown>)[key] = parsed?.success ? parsed.data : DEFAULT_SETTINGS[key].value;
    out.placeholders[key] = row && parsed?.success ? row.isPlaceholder : DEFAULT_SETTINGS[key].placeholder;
  }
  return out;
}

/** Settings, cached for a minute so every request does not re-read them. */
export async function getSettings(): Promise<LoadedSettings> {
  "use cache";
  cacheTag("settings");
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  return loadSettings();
}
