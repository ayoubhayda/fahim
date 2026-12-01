import { expect, test } from "@playwright/test";
import { expectFitsScreen, interactive, signInDemo, type Locale } from "./helpers";

const LOCALES: Array<{ locale: Locale; dir: "rtl" | "ltr" }> = [
  { locale: "da", dir: "rtl" },
  { locale: "ar", dir: "rtl" },
  { locale: "fr", dir: "ltr" },
  { locale: "en", dir: "ltr" },
];
const SCREENS = ["", "/cars", "/bookings", "/map", "/profile", "/fahim"];

for (const who of ["owner", "guest"] as const) {
  for (const { locale, dir } of LOCALES) {
    test(`${who} · ${locale}: every screen renders in the right direction and fits the screen`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await signInDemo(page, who, locale);
      for (const path of SCREENS) {
        await page.goto(`/${locale}${path}`);
        await expect(page.locator("html")).toHaveAttribute("dir", dir);
        await expect(page.locator("main")).toBeVisible();
        await expect(page.locator("main")).not.toBeEmpty();
        await expectFitsScreen(page);
      }
      expect(errors).toEqual([]);
    });
  }
}

test("switching language keeps the page and flips the direction", async ({ page }) => {
  await signInDemo(page, "owner", "da");
  await page.goto("/da/cars");
  await interactive(page, "button[aria-pressed]");
  await page.locator('a[hreflang="fr"]:visible, button[aria-haspopup="menu"]:visible').first().click();
  const fr = page.locator('a[hreflang="fr"]:visible').first();
  if (!page.url().includes("/fr/")) await fr.click();
  await expect(page).toHaveURL(/\/fr\/cars/);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("html")).toHaveAttribute("lang", /^fr/);
});

test("cars: two models can be compared side by side", async ({ page }) => {
  await signInDemo(page, "guest", "en");
  await page.goto("/en/cars");
  await interactive(page, "button[aria-pressed]");
  const toggles = page.locator("button[aria-pressed]");
  await toggles.nth(0).click();
  await toggles.nth(1).click();
  await expect(page.locator("table")).toBeVisible();
  await expectFitsScreen(page);
});

test("map: showrooms and chargers are listed and can be filtered", async ({ page }) => {
  await signInDemo(page, "owner", "en");
  await page.goto("/en/map");
  const all = await page.getByTestId("place").count();
  expect(all).toBeGreaterThan(3);
  // The map itself fills its frame (it once collapsed to nothing beside the list).
  const canvas = page.locator("canvas.maplibregl-canvas");
  await expect(canvas).toBeVisible();
  expect((await canvas.boundingBox())?.height ?? 0).toBeGreaterThan(200);
  await page.goto("/en/map?filter=show");
  await expect(page.getByTestId("place").first()).toBeVisible();
  await expect(page.getByTestId("place").first().locator('a[href*="google.com/maps"], a[href*="maps"]').first()).toBeVisible();
});
