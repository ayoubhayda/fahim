import { expect, test } from "@playwright/test";
import { chatStream, interactive, signInDemo } from "./helpers";

/**
 * The chat screen against a scripted /api/chat, so these checks cost nothing and never depend on the
 * model's mood. Fahim's real answers are checked separately with `pnpm test:ai` and `pnpm test:talk`.
 */
test.describe("chat screen", () => {
  test("streams a reply and shows an interactive troubleshooting step", async ({ page }) => {
    await signInDemo(page, "owner");
    const bodies: Array<Record<string, unknown>> = [];
    await page.route("**/api/chat", async (route) => {
      bodies.push(route.request().postDataJSON());
      const step = { type: "step", id: "s1", title: "Tyre pressure warning", step: 1, total: 3, instruction: "Check the four tyre pressures at a station, then tell me." };
      await route.fulfill({
        status: 200,
        headers: { "content-type": "text/event-stream; charset=utf-8" },
        body: chatStream([
          { type: "start", userMessageId: "u1" },
          { type: "delta", text: "No stress, " },
          { type: "delta", text: "we will sort it out together." },
          { type: "part", part: step },
          { type: "done", id: "a1", text: "No stress, we will sort it out together.", parts: [step] },
        ]),
      });
    });
    await page.goto("/en/fahim");
    await interactive(page, "textarea");
    await page.locator("textarea").fill("A yellow light came on");
    await page.getByTestId("send").click();

    await expect(page.locator('[data-role="user"]').last()).toContainText("A yellow light came on");
    await expect(page.locator('[data-role="assistant"]').last()).toContainText("we will sort it out together");
    const card = page.getByTestId("step-card").last();
    await expect(card).toContainText("Check the four tyre pressures");
    expect(bodies[0]).toMatchObject({ text: "A yellow light came on", locale: "en", mode: "chat" });

    // Answering the step sends the answer back to Fahim.
    await card.getByRole("button").first().click();
    await expect.poll(() => bodies.length).toBe(2);
    expect(bodies[1]).toMatchObject({ step: { id: "s1", answer: "fixed" } });
  });

  test("says clearly when Fahim cannot answer, and keeps the message", async ({ page }) => {
    await signInDemo(page, "owner");
    await page.route("**/api/chat", (route) =>
      route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: chatStream([{ type: "start", userMessageId: "u1" }, { type: "error", code: "busy" }]) }),
    );
    await page.goto("/en/fahim");
    await interactive(page, "textarea");
    await page.locator("textarea").fill("Hello?");
    await page.getByTestId("send").click();
    await expect(page.locator('[data-role="user"]').last()).toContainText("Hello?");
    await expect(page.locator('[data-role="assistant"]').last()).toContainText(/busy|try again/i);
  });

  test("a photo is uploaded privately and sent with the message", async ({ page }) => {
    await signInDemo(page, "owner");
    let sent: Record<string, unknown> | null = null;
    await page.route("**/api/chat", async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: chatStream([{ type: "start", userMessageId: "u1" }, { type: "done", id: "a1", text: "I can see it.", parts: [] }]) });
    });
    await page.goto("/en/fahim");
    await interactive(page, "textarea");
    await page.getByTestId("chat-photo").setInputFiles("tests/fixtures/dashboard-warning.jpg");
    await expect(page.getByTestId("attachment")).toHaveAttribute("data-ready", "true");
    await page.locator("textarea").fill("What is this light?");
    await page.getByTestId("send").click();
    await expect(page.locator('[data-role="assistant"]').last()).toContainText("I can see it.");
    const ids = (sent as { imageIds?: string[] } | null)?.imageIds ?? [];
    expect(ids).toHaveLength(1);
    // The stored photo is served to its owner…
    const mine = await page.request.get(`/api/files/${ids[0]}`);
    expect(mine.status()).toBe(200);
    expect(mine.headers()["content-type"]).toContain("image/");
    // …and to nobody else.
    const anonymous = await page.context().browser()!.newContext();
    const other = await anonymous.request.get(`${new URL(page.url()).origin}/api/files/${ids[0]}`);
    expect([401, 404]).toContain(other.status());
    await anonymous.close();
  });
});
