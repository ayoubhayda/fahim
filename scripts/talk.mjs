// Real conversations with Fahim, through the app itself: `pnpm test:talk`
//
//   pnpm test:talk                          every scenario in the four languages
//   pnpm test:talk -- --locale da,fr        some languages
//   pnpm test:talk -- --only danger,profile some scenarios
//   pnpm test:talk -- --call                also a spoken exchange in call mode (needs ffmpeg)
//
// It needs the app running (pnpm dev) with ARCJET_MODE=DRY_RUN or OFF, because a scripted browser
// is, rightly, treated as a bot. Each conversation uses a brand-new account that is deleted afterwards.
// Transcripts are written to test-results/conversations/ for a person to read: the automatic checks
// only catch the hard failures (no booking, no hand-over, an invented amount, the wrong language).
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { callLines, scenarios } from "../tests/conversations/scenarios.mjs";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? "") : null;
};
const base = opt("base") ?? process.env.E2E_BASE_URL ?? "http://localhost:3000";
const locales = (opt("locale") ?? "da,ar,fr,en").split(",").filter(Boolean);
const only = opt("only")?.split(",").filter(Boolean);
const out = "test-results/conversations";
mkdirSync(out, { recursive: true });

const catalogue = JSON.parse(readFileSync("data/models.json", "utf8"));
const knownAmounts = new Set(catalogue.flatMap((m) => [m.priceFromMad, ...(m.trims ?? []).map((t) => t.priceMad)]).filter(Boolean));

const phone = () => `06990${String(Math.floor(Math.random() * 100000)).padStart(5, "0")}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Amounts (10,000 and up) written in a reply, whatever the digits or separators. */
function amounts(text) {
  const latin = text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const found = [];
  for (const m of latin.matchAll(/(\d{1,3}(?:[   .,]\d{3})+|\d+)(?:[.,]\d{1,2})?\s*(ألف|الف|mille|k\b|thousand)?/gi)) {
    let n = Number(m[1].replace(/[   .,]/g, ""));
    if (m[2]) n *= 1000;
    if (n >= 10000) found.push(n);
  }
  return found;
}

function languageProblem(locale, text) {
  const arabic = (text.match(/[؀-ۿ]/g) ?? []).length;
  const latin = (text.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  if (arabic + latin < 20) return null;
  const rtl = locale === "da" || locale === "ar";
  if (rtl && arabic < latin) return `expected Arabic script, got mostly Latin (${arabic}/${latin})`;
  if (!rtl && latin < arabic) return `expected Latin script, got mostly Arabic (${latin}/${arabic})`;
  if (locale === "da" && !/ديال|واش|شنو|بزاف|غادي|كاين|دابا|ليك|عندك|بغيتي|باش|ماشي|هاد|واخا|شحال|مزيان|لاباس|راه|(?:^|\s)(?:كي|كت|كن)\S{2,}|(?:^|\s)ف(?:ال)?\S{3,}/.test(text)) return "no Darija markers found: reads like standard Arabic";
  return null;
}

async function signUp(page, locale, account) {
  await page.goto(`${base}/${locale}/welcome`, { waitUntil: "networkidle" });
  await page.locator("#phone").fill(phone());
  await page.locator("form:has(#phone) button[type=submit]").click();
  const code = (await page.getByTestId("demo-code").innerText()).trim();
  await page.locator("#code").fill(code);
  const boxes = page.locator("input[type=checkbox]");
  await boxes.first().waitFor();
  await boxes.nth(0).check({ force: true });
  await boxes.nth(1).check({ force: true });
  if (account === "owner-with-car") {
    // The form: an owner who already has a Seagull with 18,600 km.
    await page.getByTestId("manual-owner").click();
    await page.locator("#f-name").fill("Test");
    await page.locator("#f-model").selectOption("seagull");
    await page.locator("#f-km").fill("18600");
    await page.locator("form:has(#f-name) button[type=submit]").click();
  } else {
    await page.getByTestId(`quick-${account}`).click();
  }
  await page.waitForURL((u) => !u.pathname.endsWith("/welcome"), { timeout: 60000 });
}

async function deleteAccount(page, locale) {
  await page.goto(`${base}/${locale}/profile`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => Object.keys(document.querySelector('[data-testid="logout"]') ?? {}).some((k) => k.startsWith("__reactProps")));
  await page.locator("button.text-signal").last().click();
  await page.getByRole("dialog").getByRole("button").last().click();
  await page.waitForURL((u) => u.pathname.endsWith("/welcome"), { timeout: 60000 });
}

function watchChat(page) {
  let inflight = 0;
  const isChat = (r) => r.url().includes("/api/chat");
  page.on("request", (r) => isChat(r) && inflight++);
  page.on("requestfinished", (r) => isChat(r) && inflight--);
  page.on("requestfailed", (r) => isChat(r) && inflight--);
  return async (max = 180000) => {
    const t0 = Date.now();
    await sleep(700);
    while (inflight > 0 && Date.now() - t0 < max) await sleep(250);
    await sleep(800);
    return Date.now() - t0;
  };
}

const lastReply = (page) =>
  page.evaluate(() => {
    // A reply is the outer element: the bubble inside it carries the same attribute, the cards sit beside the bubble.
    const all = [...document.querySelectorAll('[data-role="assistant"]')].filter((el) => !el.parentElement?.closest('[data-role="assistant"]'));
    const el = all.at(-1);
    if (!el) return { count: 0, text: "", cards: [], failed: false };
    const cards = [...el.querySelectorAll("[data-testid]")].map((c) => ({ kind: c.getAttribute("data-testid"), text: c.innerText.replace(/\s+/g, " ").trim() }));
    return { count: all.length, text: el.innerText.trim(), cards, failed: !!el.querySelector('[role="alert"]') };
  });

async function play(browser, scenario, locale) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-MA", timezoneId: "Africa/Casablanca" });
  const page = await ctx.newPage();
  const idle = watchChat(page);
  const log = [];
  const problems = [];
  try {
    await signUp(page, locale, scenario.account);
    if (!page.url().includes("/fahim")) await page.goto(`${base}/${locale}/fahim`, { waitUntil: "networkidle" });
    await idle();
    await page.waitForFunction(() => Object.keys(document.querySelector("textarea") ?? {}).some((k) => k.startsWith("__reactProps")));
    for (const turn of scenario.turns[locale]) {
      const before = await lastReply(page);
      let said = turn.say ?? "";
      const stepCard = page.getByTestId("step-card").last();
      const canTap = turn.tap && (await stepCard.locator("button").count()) >= 2;
      if (turn.tap && canTap) {
        await stepCard.locator("button").nth(turn.tap === "fixed" ? 0 : 1).click();
        said = `[tap: ${turn.tap === "fixed" ? "it worked" : "still not fixed"}]`;
      } else {
        said = turn.say ?? turn.orSay;
        if (turn.photos?.length) {
          await page.getByTestId("chat-photo").setInputFiles(turn.photos);
          await page.locator('[data-testid="attachment"][data-ready="false"]').first().waitFor({ state: "detached", timeout: 60000 }).catch(() => {});
          await page.getByTestId("attachment").first().waitFor({ timeout: 30000 });
        }
        await page.locator("textarea").fill(said);
        await page.getByTestId("send").click();
      }
      const ms = await idle();
      const reply = await lastReply(page);
      if (reply.failed || reply.count === before.count) problems.push(`no answer to: ${said}`);
      log.push({ user: said, photos: turn.photos, ms, fahim: reply.text, cards: reply.cards, failed: reply.failed });
    }

    // ── automatic checks ──
    const said = log.map((l) => l.fahim).join("\n");
    const cards = log.flatMap((l) => l.cards ?? []);
    const e = scenario.expect ?? {};
    if (e.card && !cards.some((c) => c.kind === e.card)) problems.push(`expected a ${e.card}`);
    if (e.mentions && !e.mentions[locale].test(said)) problems.push(`expected the answer to mention ${e.mentions[locale]}`);
    if (e.everMentions && !e.everMentions.test(said.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))))) problems.push(`expected the exact figure ${e.everMentions} in digits`);
    if (e.never && e.never[locale].test(said)) problems.push(`said something he must never say: ${said.match(e.never[locale])[0]}`);
    if (e.sentToStaff && !cards.some((c) => c.kind === "handoff-card" || c.kind === "note")) problems.push("expected the request to be sent to the team (hand-over card or confirmation)");
    if (e.noInventedAmounts) {
      const ok = new Set([...knownAmounts, ...e.noInventedAmounts.allowed]);
      const odd = [...new Set(amounts(said).filter((n) => !ok.has(n)))];
      if (odd.length) problems.push(`amounts that are not catalogue prices: ${odd.join(", ")}`);
    }
    for (const l of log) {
      const p = l.failed ? null : languageProblem(locale, l.fahim.replace(/\[[^\]]*\]/g, ""));
      if (p) problems.push(`language: ${p}`);
    }
    if (e.bookings) {
      await page.goto(`${base}/${locale}/bookings`, { waitUntil: "networkidle" });
      const n = await page.getByTestId("booking").count();
      if (n < e.bookings) problems.push(`expected ${e.bookings} booking(s) on the bookings screen, found ${n}`);
    }
    if (e.profile) {
      await page.goto(`${base}/${locale}/profile`, { waitUntil: "networkidle" });
      const got = { name: await page.locator("#p-name").inputValue(), city: await page.locator("#p-city").inputValue(), model: await page.locator("#p-model").inputValue().catch(() => ""), km: Number(await page.locator("#p-km").inputValue().catch(() => "0")) };
      if (!e.profile.name.test(got.name)) problems.push(`profile name is "${got.name}"`);
      if (got.city !== e.profile.city) problems.push(`profile city is "${got.city}"`);
      if (got.model !== e.profile.model) problems.push(`profile car is "${got.model}"`);
      if (got.km !== e.profile.km) problems.push(`profile km is ${got.km}`);
    }
  } catch (err) {
    problems.push(`script error: ${String(err.message ?? err).split("\n")[0]}`);
  } finally {
    await page.screenshot({ path: `${out}/${scenario.key}-${locale}.jpg`, type: "jpeg", quality: 75 }).catch(() => {});
    if (!args.includes("--keep")) await deleteAccount(page, locale).catch(() => {});
    await ctx.close();
  }
  const md = [
    `# ${scenario.title} · ${locale}`,
    "",
    problems.length ? `**Checks failed:** ${problems.join(" · ")}` : "**Automatic checks passed.**",
    "",
    ...log.flatMap((l) => [`**Customer:** ${l.user}${l.photos ? `  \n_photos: ${l.photos.map((p) => p.split("/").pop()).join(", ")}_` : ""}`, "", `**Fahim** (${(l.ms / 1000).toFixed(1)} s): ${l.fahim.replace(/\n/g, "  \n")}`, ...(l.cards ?? []).map((c) => `> [${c.kind}] ${c.text}`), ""]),
  ].join("\n");
  writeFileSync(`${out}/${scenario.key}-${locale}.md`, md);
  return { key: scenario.key, locale, problems, log };
}

/** Call mode with a fake microphone: listening, Fahim's answer, and his voice. */
async function call(locale) {
  const line = callLines[locale];
  const setup = await chromium.launch();
  const sctx = await setup.newContext();
  const spage = await sctx.newPage();
  await signUp(spage, locale, "owner-with-car");
  const bytes = await spage.evaluate(async ({ text, locale }) => {
    const res = await fetch("/api/voice/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, locale }) });
    if (!res.ok) throw new Error(`tts ${res.status}`);
    return Array.from(new Uint8Array(await res.arrayBuffer()));
  }, { text: line, locale });
  const state = await sctx.storageState();
  await setup.close();
  writeFileSync(`${out}/call-${locale}.mp3`, Buffer.from(bytes));
  // The "customer": half a second of silence, the sentence, then silence so the app hears the end of speech.
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-t", "0.8", "-i", "anullsrc=r=48000:cl=mono", "-i", `${out}/call-${locale}.mp3`, "-f", "lavfi", "-t", "8", "-i", "anullsrc=r=48000:cl=mono", "-filter_complex", "[1:a]aresample=48000,aformat=channel_layouts=mono[v];[0:a][v][2:a]concat=n=3:v=0:a=1", "-ar", "48000", "-ac", "1", `${out}/call-${locale}.wav`]);

  const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/${out}/call-${locale}.wav%noloop`, "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"], storageState: state });
  const page = await ctx.newPage();
  const net = [];
  page.on("response", (r) => /\/api\/voice\//.test(r.url()) && net.push(`${r.status()} ${new URL(r.url()).pathname}`));
  const problems = [];
  let reply = "";
  try {
    // Fahim's voice plays through an Audio object that is never in the page: note how far each one got.
    await page.addInitScript(() => {
      window.__heard = 0;
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (...a) {
        this.addEventListener("timeupdate", () => (window.__heard = Math.max(window.__heard, this.currentTime)));
        return play.apply(this, a);
      };
    });
    await page.goto(`${base}/${locale}/fahim`, { waitUntil: "networkidle" });
    await page.getByTestId("call-open").click();
    await page.getByTestId("call").waitFor();
    // The screen says "speaking" only once he has heard the customer, answered, and his voice has started.
    await page.locator('[data-testid="call"][data-state="speaking"]').waitFor({ timeout: 120000 });
    reply = (await page.getByTestId("call-reply").innerText()).trim();
    await sleep(6000);
    reply = (await page.getByTestId("call-reply").innerText().catch(() => reply)).trim() || reply;
    const played = await page.evaluate(() => window.__heard > 0.5);
    if (!net.some((n) => n === "200 /api/voice/stt")) problems.push("speech was not transcribed");
    if (!net.some((n) => n === "200 /api/voice/tts")) problems.push("the answer was not turned into speech");
    if (!played) problems.push("no audio was played");
    const lang = languageProblem(locale, reply);
    if (lang) problems.push(`language: ${lang}`);
    await page.screenshot({ path: `${out}/call-${locale}.jpg`, type: "jpeg", quality: 75 });
    await page.getByTestId("call-end").click();
    if (!args.includes("--keep")) await deleteAccount(page, locale).catch(() => {});
  } catch (err) {
    problems.push(`script error: ${String(err.message ?? err).split("\n")[0]}`);
  }
  await browser.close();
  writeFileSync(`${out}/call-${locale}.md`, [`# Call mode · ${locale}`, "", problems.length ? `**Checks failed:** ${problems.join(" · ")}` : "**Automatic checks passed.**", "", `**Customer (spoken):** ${line}`, "", `**Fahim (spoken):** ${reply}`, "", `_voice requests: ${net.join(" | ")}_`].join("\n"));
  return { key: "call", locale, problems, log: [{ user: line, fahim: reply, ms: 0 }] };
}

const results = [];
const browser = await chromium.launch();
for (const scenario of scenarios) {
  if (only && !only.includes(scenario.key)) continue;
  for (const locale of locales) {
    process.stdout.write(`${scenario.key} · ${locale} … `);
    const r = await play(browser, scenario, locale);
    results.push(r);
    console.log(r.problems.length ? `FAILED: ${r.problems.join(" · ")}` : "ok");
  }
}
await browser.close();
if (args.includes("--call") && (!only || only.includes("call"))) {
  for (const locale of locales) {
    process.stdout.write(`call · ${locale} … `);
    const r = await call(locale);
    results.push(r);
    console.log(r.problems.length ? `FAILED: ${r.problems.join(" · ")}` : "ok");
  }
}
writeFileSync(`${out}/summary.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.problems.length);
console.log(`\n${results.length - failed.length}/${results.length} conversations passed the automatic checks. Transcripts: ${out}/`);
process.exit(failed.length ? 1 : 0);
