import { expect, test } from "@playwright/test";
import { deleteAccount, interactive, signUp } from "./helpers";

test("an owner books the first free service slot, sees it, and cancels it", async ({ page }) => {
  await signUp(page, { kind: "owner" });
  await page.goto("/en/bookings");
  await interactive(page, '[data-testid="first-free"]');
  await expect(page.getByTestId("booking")).toHaveCount(0);

  await page.getByTestId("first-free").click();
  await expect(page.getByTestId("confirm-booking")).toBeEnabled();
  await page.getByTestId("confirm-booking").click();

  const booking = page.getByTestId("booking");
  await expect(booking).toHaveCount(1);
  // The confirmation goes to Auto Nejma by WhatsApp link, and the reminder is a calendar file.
  await expect(booking.locator('a[href^="https://wa.me/"]')).toBeVisible();

  // It survives a reload: it is in the database, not in the browser.
  await page.reload();
  await expect(page.getByTestId("booking")).toHaveCount(1);

  await page.getByTestId("booking").getByRole("button").last().click();
  await page.getByRole("dialog").getByRole("button").last().click();
  await expect(page.getByTestId("booking")).toHaveCount(0);

  await deleteAccount(page);
});

test("a guest arriving from a car card gets the test-drive form with that model", async ({ page }) => {
  await signUp(page, { kind: "guest" });
  await page.goto("/en/cars");
  await interactive(page, "button[aria-pressed]");
  await page.locator('a[href*="/bookings?type=test"]').first().click();
  await expect(page).toHaveURL(/type=test&model=/);
  await page.getByTestId("first-free").click();
  await page.getByTestId("confirm-booking").click();
  await expect(page.getByTestId("booking")).toHaveCount(1);
  await deleteAccount(page);
});
