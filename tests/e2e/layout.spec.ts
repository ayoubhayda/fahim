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

test("cars: every model shows its real photo, whole", async ({ page }) => {
  await signInDemo(page, "guest", "en");
  await page.goto("/en/cars");
  const photos = page.locator('article img[alt^="BYD "]');
  await expect(photos).toHaveCount(11);
  for (const i of [0, 1, 10]) {
    const img = photos.nth(i);
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(300);
    // Shown whole inside its box, never cropped to fill it.
    expect(await img.evaluate((el) => getComputedStyle(el).objectFit)).toBe("contain");
  }
});

for (const locale of ["da", "ar", "fr", "en"] as const) {
  test(`buttons keep their label on one line · ${locale}`, async ({ page }) => {
    const wrapped = () =>
      page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>('button[class*="rounded-full"], a[class*="rounded-full"]')) {
          const box = el.getBoundingClientRect();
          if (!box.width || !box.height || getComputedStyle(el).visibility === "hidden") continue;
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.textContent?.trim() || node.parentElement?.closest(".sr-only")) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            const lines = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 4)));
            if (lines.size > 1) out.push(node.textContent.trim());
          }
        }
        return out;
      });
    await page.goto(`/${locale}/welcome`);
    await expect(page.locator("#phone")).toBeVisible();
    expect(await wrapped(), "welcome").toEqual([]);
    await signInDemo(page, "owner", locale);
    for (const path of ["", "/cars", "/bookings", "/profile"]) {
      await page.goto(`/${locale}${path}`);
      await page.waitForLoadState("networkidle");
      expect(await wrapped(), path || "home").toEqual([]);
    }
  });
}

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
