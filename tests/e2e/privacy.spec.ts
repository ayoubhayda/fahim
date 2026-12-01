import { expect, test } from "@playwright/test";
import { deleteAccount, interactive, signInDemo, signUp } from "./helpers";

test.describe("privacy and access", () => {
  test("the sales score exists for staff only", async ({ page }) => {
    await signInDemo(page, "staff");
    await expect(page).toHaveURL(/\/en\/team$/);
    await expect(page.getByTestId("prospect").first()).toBeVisible();
    await expect(page.getByTestId("score").first()).toHaveText(/^\d{1,3}$/);
  });

  test("a customer never sees a score, and cannot open the staff view", async ({ page }) => {
    await signInDemo(page, "guest");
    for (const path of ["/en", "/en/profile", "/en/cars", "/en/fahim"]) {
      await page.goto(path);
      await expect(page.getByTestId("score")).toHaveCount(0);
      await expect(page.getByTestId("prospect")).toHaveCount(0);
    }
    await page.goto("/en/team");
    await expect(page).not.toHaveURL(/\/team/);
    const html = await page.content();
    expect(html).not.toMatch(/"score"\s*:/);
  });

  test("the AI, voice and photo routes refuse anyone who is not signed in", async ({ request }) => {
    const origin = { origin: new URL(test.info().project.use.baseURL!).origin };
    const chat = await request.post("/api/chat", { data: { text: "hi", locale: "en" }, headers: origin });
    expect(chat.status()).toBe(401);
    const tts = await request.post("/api/voice/tts", { data: { text: "hi", locale: "en" }, headers: origin });
    expect(tts.status()).toBe(401);
    const stt = await request.post("/api/voice/stt?locale=en", { data: "x", headers: { ...origin, "content-type": "audio/webm" } });
    expect(stt.status()).toBe(401);
    const upload = await request.post("/api/files?purpose=chat", { data: "x", headers: { ...origin, "content-type": "image/jpeg" } });
    expect(upload.status()).toBe(401);
    const file = await request.get("/api/files/00000000-0000-0000-0000-000000000000");
    expect([401, 404]).toContain(file.status());
  });

  test("requests from another website are refused", async ({ page, request }) => {
    await signInDemo(page, "owner");
    const cookies = (await page.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.post("/api/chat", { data: { text: "hi", locale: "en" }, headers: { origin: "https://evil.example", cookie: cookies } });
    expect(res.status()).toBe(403);
  });

  test("consents are separate, dated and revocable, with a visible history", async ({ page }) => {
    await signUp(page, { kind: "guest", offers: true });
    await page.goto("/en/profile");
    await interactive(page, '[data-testid="consent-marketing"] button');
    const marketing = page.getByTestId("consent-marketing");
    const whatsapp = page.getByTestId("consent-whatsapp");
    await expect(page.getByTestId("consent-data_processing")).toHaveAttribute("data-granted", "true");
    await expect(marketing).toHaveAttribute("data-granted", "true");
    await expect(whatsapp).toHaveAttribute("data-granted", "false");

    await marketing.getByRole("button").click();
    await expect(marketing).toHaveAttribute("data-granted", "false");
    // WhatsApp is its own consent: withdrawing marketing did not touch it, and it can be given alone.
    await whatsapp.getByRole("button").click();
    await expect(whatsapp).toHaveAttribute("data-granted", "true");
    await expect(marketing).toHaveAttribute("data-granted", "false");

    await page.reload();
    await expect(page.getByTestId("consent-marketing")).toHaveAttribute("data-granted", "false");
    await page.locator("details summary").first().click();
    // sign-up (data + marketing) + withdrawal + WhatsApp = at least four dated lines
    expect(await page.locator("details ol li").count()).toBeGreaterThanOrEqual(4);

    await deleteAccount(page);
  });

  test("the privacy notice is readable without an account, in every language", async ({ page }) => {
    for (const locale of ["da", "ar", "fr", "en"]) {
      await page.goto(`/${locale}/privacy`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("body")).toContainText("09-08");
    }
  });
});
