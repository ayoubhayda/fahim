import { expect, test } from "@playwright/test";
import { deleteAccount, interactive, signInDemo, signUp, testPhone } from "./helpers";

test.describe("sign-in", () => {
  test("opens in English, left to right, and sends signed-out visitors to the welcome screen", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en\/welcome$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await page.goto("/da/bookings");
    await expect(page).toHaveURL(/\/da\/welcome/);
  });

  test("a new guest signs up with the on-screen code, lands in the app and can delete the account", async ({ page }) => {
    await signUp(page, { kind: "guest" });
    await page.goto("/en");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByTestId("trade-photos")).toBeAttached();
    await deleteAccount(page);
    await page.goto("/en");
    await expect(page).toHaveURL(/\/en\/welcome/);
  });

  test("a wrong code is refused", async ({ page }) => {
    await page.goto("/en/welcome");
    await page.locator("#phone").fill(testPhone());
    await page.locator("form:has(#phone) button[type=submit]").click();
    const code = (await page.getByTestId("demo-code").innerText()).trim();
    const wrong = code === "000000" ? "111111" : "000000";
    await page.locator("#code").fill(wrong);
    await expect(page.locator("#code")).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/en\/welcome/);
  });

  test("the fictional demo people cannot be signed into with a code", async ({ page }) => {
    await page.goto("/en/welcome");
    await page.locator("#phone").fill("0611223344");
    await page.locator("form:has(#phone) button[type=submit]").click();
    await expect(page.locator("#phone")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("demo-code")).toHaveCount(0);
  });

  test("demo owner signs in with one tap and signs out", async ({ page }) => {
    await signInDemo(page, "owner");
    await expect(page).toHaveURL(/\/en$/);
    await page.goto("/en/profile");
    await interactive(page, '[data-testid="logout"]');
    await page.getByTestId("logout").click();
    await expect(page).toHaveURL(/\/en\/welcome/);
  });
});
