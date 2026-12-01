import { expect, type Page } from "@playwright/test";

export type Locale = "da" | "ar" | "fr" | "en";

/** A fresh Moroccan mobile number in a range kept for tests (06 99 0x xx xx). */
export function testPhone(): string {
  return `06990${String(Math.floor(Math.random() * 100000)).padStart(5, "0")}`;
}

const DEMO = { owner: /Salma|سلمى/, guest: /Youssef|يوسف/, staff: /Auto Nejma|أوتو نجمة/ } as const;

/** One-tap demo account from the welcome screen. */
export async function signInDemo(page: Page, who: keyof typeof DEMO, locale: Locale = "en") {
  await page.goto(`/${locale}/welcome`);
  await page.getByRole("button", { name: DEMO[who] }).first().click();
  await page.waitForURL((u) => !u.pathname.endsWith("/welcome"));
}

/** Phone → code shown on screen (demo mode) → consents → "Fahim fills my profile" account. */
export async function signUp(page: Page, opts: { kind: "owner" | "guest"; locale?: Locale; phone?: string; offers?: boolean }): Promise<string> {
  const locale = opts.locale ?? "en";
  const phone = opts.phone ?? testPhone();
  await page.goto(`/${locale}/welcome`);
  await page.locator("#phone").fill(phone);
  await page.locator("form:has(#phone) button[type=submit]").click();
  const code = (await page.getByTestId("demo-code").innerText()).trim();
  expect(code).toMatch(/^\d{6}$/);
  await page.locator("#code").fill(code);
  const boxes = page.locator("input[type=checkbox]");
  await boxes.first().waitFor();
  await boxes.nth(0).check({ force: true });
  if (opts.offers ?? true) await boxes.nth(1).check({ force: true });
  await page.getByTestId(`quick-${opts.kind}`).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/welcome"));
  return phone;
}

/** Removes the signed-in test account for good (also proves "delete my account" works). */
export async function deleteAccount(page: Page, locale: Locale = "en") {
  await page.goto(`/${locale}/profile`);
  await interactive(page, '[data-testid="logout"]');
  await page.locator("button.text-signal").last().click();
  await page.getByRole("dialog").getByRole("button").last().click();
  await page.waitForURL((u) => u.pathname.endsWith("/welcome"));
}

/** Waits until React has taken over the element, so a scripted action is not faster than the page. */
export async function interactive(page: Page, selector: string) {
  await page.waitForFunction((sel) => {
    const el = document.querySelector(sel);
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  }, selector);
}

/** No horizontal scrolling: the page fits the screen. */
export async function expectFitsScreen(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(1);
}

/** A scripted reply from /api/chat, in the exact stream format the server uses. */
export function chatStream(events: unknown[]): string {
  return events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
}
