import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local", quiet: true });

// Migrations use the direct (unpooled) connection.
const raw = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "";
const url = raw ? new URL(raw) : null;
url?.searchParams.delete("channel_binding");
if (url?.searchParams.get("sslmode") === "require") url.searchParams.set("sslmode", "verify-full");

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: url?.toString() ?? "" },
  strict: true,
});
