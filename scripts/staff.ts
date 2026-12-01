/**
 * Give or remove access to the sales view (/team) for a member of Auto Nejma's team.
 *
 *   pnpm staff list
 *   pnpm staff add 0612345678 "Prénom Nom"
 *   pnpm staff remove 0612345678
 *
 * The person then signs in with their phone number like anyone else and lands on the sales view.
 * Staff sign-in is refused while SMS is in demo mode (codes shown on screen), so connect an SMS
 * provider first: see README.md → What to add later.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../lib/db";
import { profiles, user } from "../lib/db/schema";
import { formatPhone, normalizePhone } from "../lib/phone";

async function main() {
  const [cmd, rawPhone, name] = process.argv.slice(2);
  const db = getDb();
  if (cmd === "list") {
    const rows = await db.select({ name: profiles.name, phone: user.phoneNumber, demo: profiles.isDemo }).from(profiles).innerJoin(user, eq(user.id, profiles.userId)).where(eq(profiles.role, "staff"));
    if (!rows.length) console.log("No staff accounts yet.");
    for (const r of rows) console.log(`${formatPhone(r.phone)}  ${r.name ?? ""}${r.demo ? "  (demo account: sees demo data only)" : ""}`);
    return;
  }
  const phone = normalizePhone(rawPhone ?? "");
  if ((cmd !== "add" && cmd !== "remove") || !phone) throw new Error('Usage: pnpm staff list | add <phone> ["Name"] | remove <phone>');
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.phoneNumber, phone)).limit(1);

  if (cmd === "remove") {
    if (!existing) throw new Error(`No account with ${formatPhone(phone)}.`);
    await db.update(profiles).set({ role: "customer", updatedAt: new Date() }).where(eq(profiles.userId, existing.id));
    console.log(`${formatPhone(phone)} no longer has access to the sales view.`);
    return;
  }

  const id = existing?.id ?? crypto.randomUUID();
  if (!existing) {
    await db.insert(user).values({ id, name: name ?? "", email: `${phone.replace(/\D/g, "")}@phone.fahim.invalid`, phoneNumber: phone, phoneNumberVerified: false, createdAt: new Date(), updatedAt: new Date() });
  }
  await db
    .insert(profiles)
    .values({ userId: id, role: "staff", name: name ?? null, locale: "fr" })
    .onConflictDoUpdate({ target: profiles.userId, set: { role: "staff", ...(name ? { name } : {}), updatedAt: new Date() } });
  console.log(`${formatPhone(phone)} can now open the sales view after signing in with this number.`);
}

main()
  .catch((err) => {
    console.error(err.message ?? err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
