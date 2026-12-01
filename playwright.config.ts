import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

/**
 * Browser tests for the critical flows. They run against a real server and the database in
 * `.env.local`, create their own accounts through the normal sign-up, and delete them afterwards.
 * Bot protection is switched off for the test server only (a headless browser is, rightly, a bot).
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 20_000 },
  // One shared database and per-number sign-in limits: keep the run sequential.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL, trace: "retain-on-failure", locale: "fr-MA", timezoneId: "Africa/Casablanca" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testMatch: /layout\.spec\.ts/ },
    { name: "wide", use: { ...devices["Desktop Chrome"], viewport: { width: 1920, height: 1080 } }, testMatch: /layout\.spec\.ts/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm dev --port ${PORT}`,
        url: `${baseURL}/en/welcome`,
        reuseExistingServer: true,
        timeout: 240_000,
        env: { ARCJET_MODE: "OFF" },
      },
});
