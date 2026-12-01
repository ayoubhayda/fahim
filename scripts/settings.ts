/**
 * Read or change operational settings without touching code.
 *
 *   pnpm settings list
 *   pnpm settings get contacts
 *   pnpm settings set finance '{"annualRatePct":6.9,"defaultDownPct":20,"defaultMonths":60}'
 *   pnpm settings set contacts.sales '{"phone":"+2125XXXXXXXX","whatsapp":"+2126XXXXXXXX","confirmed":true}'
 *
 * A value set here is marked as real (no longer a placeholder). Changes show in the app within a minute.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../lib/db";
import { settings } from "../lib/db/schema";
import { DEFAULT_SETTINGS, SETTING_KEYS, settingsSchema, type SettingKey } from "../lib/settings";

async function current(key: SettingKey) {
  const rows = await getDb().select().from(settings).where(eq(settings.key, key)).limit(1);
  return rows[0] ?? { key, value: DEFAULT_SETTINGS[key].value as unknown, isPlaceholder: DEFAULT_SETTINGS[key].placeholder, note: DEFAULT_SETTINGS[key].note };
}

async function main() {
  const [cmd, path, json] = process.argv.slice(2);
  if (cmd === "list") {
    for (const key of SETTING_KEYS) {
      const row = await current(key);
      console.log(`\n${key}${row.isPlaceholder ? "   ← PLACEHOLDER, to be replaced" : ""}\n  ${row.note ?? ""}\n  ${JSON.stringify(row.value)}`);
    }
    return;
  }
  const [key, sub] = (path ?? "").split(".") as [SettingKey, string | undefined];
  if (!SETTING_KEYS.includes(key)) throw new Error(`Unknown setting "${path}". Known: ${SETTING_KEYS.join(", ")}`);
  const row = await current(key);
  if (cmd === "get") {
    console.log(JSON.stringify(sub ? (row.value as Record<string, unknown>)[sub] : row.value, null, 2));
    return;
  }
  if (cmd !== "set" || json === undefined) throw new Error("Usage: pnpm settings list | get <key> | set <key[.field]> '<json>'");
  const incoming: unknown = JSON.parse(json);
  const next = sub ? { ...(row.value as Record<string, unknown>), [sub]: incoming } : incoming;
  const parsed = settingsSchema[key].safeParse(next);
  if (!parsed.success) throw new Error(`Invalid value for ${key}:\n${parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")}`);
  const values = { key, value: parsed.data as unknown, isPlaceholder: false, note: row.note ?? null, updatedAt: new Date() };
  await getDb().insert(settings).values(values).onConflictDoUpdate({ target: settings.key, set: values });
  console.log(`${key} updated:`, JSON.stringify(parsed.data));
}

main()
  .catch((err) => {
    console.error(err.message ?? err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
