# Fahim

Fahim is the AI assistant app for BYD customers in Morocco, offered by Intlaka to Auto Nejma, the exclusive BYD distributor. Owners look after their car (service plan, documents, warranty, roadside help, faults), guests discover the range (prices, comparison, finance, trade-in, test drives), and both talk to Fahim by text, photo or voice in Darija, Arabic, French or English.

This repository is the production rebuild of the prototype kept in `docs/reference/prototype/`.

- Why things are the way they are: [`docs/decisions.md`](docs/decisions.md)
- Where the real-world data comes from: [`docs/sources.md`](docs/sources.md)

## One thing to do first

**Fahim cannot answer until `ANTHROPIC_WORKSPACE_ID` is added.** The Anthropic key in `.env.local` is scoped to the whole organization, and Anthropic then requires each request to name a workspace. That ID is not in `.env.local` and cannot be looked up with the key.

1. Open the Claude Console → Settings → **Workspaces**, and copy the **ID** of the workspace to use (it starts with `wrkspc_`; the default workspace is listed too).
2. Add it to `.env.local`, and to the Vercel project:

   ```
   ANTHROPIC_WORKSPACE_ID=wrkspc_…
   ```

   Or create a key scoped to one workspace and use that as `ANTHROPIC_API_KEY`; then no ID is needed.
3. Restart the app and run `pnpm test:talk` (see [Testing](#testing)) to check Fahim's real answers.

Until then everything else works: sign-in, home screens, cars, bookings, map, profile, calculators, trade-in, hand-over to a human, voice recognition and speech. Fahim replies "busy, try again", and the server log says exactly what is missing.

## Run it locally

You need Node 20.9 or newer and pnpm.

```bash
pnpm install
pnpm db:setup   # creates the tables and seeds the database (safe to run again)
pnpm dev        # http://localhost:3000
```

`.env.local` already holds the keys. `pnpm db:setup` is only needed on a new, empty database: the one in `.env.local` is already migrated and seeded.

Open http://localhost:3000. The welcome screen has three one-tap demo accounts:

| Account | What it shows |
| --- | --- |
| **Sanaâ Zagouri** (owner, BYD Han) | Owner home: car, service due soon, documents to renew, warranty, service history, an upcoming service booking, past conversations. She is the BYD brand director at Auto Nejma (public press facts only); the car and its history are demo data |
| **Youssef** (guest, Casablanca) | Guest home: range, finance, trade-in, with a browsing history that gives him a "warm" score on the sales view |
| **BYD · Sales view** | `/team`: prospects with their score, tier, reasons and next action, requests with photos, transfers, and the day's figures. Same account as the owner, entered by another door: "Open the app" goes to her car, and her profile links back here (demo data only) |

To try sign-up as a new person, type any Moroccan mobile number. There is no SMS provider yet, so the code is shown on screen in a box labelled "Demo mode".

Automated browsers are blocked by bot protection, as they should be. If you drive the app with a script, start it with `ARCJET_MODE=DRY_RUN pnpm dev`.

To run the production build on your machine:

```bash
pnpm build
ARCJET_ENV=development pnpm start
```

`ARCJET_ENV=development` is only for this local case: bot protection needs the visitor's network address, which exists on Vercel but not on `localhost` in production mode.

## Seed and settings

```bash
pnpm seed                    # refresh the catalogue and rebuild the demo accounts
pnpm seed --reset-settings   # also put every setting back to its default
```

The seed is repeatable. Models, showrooms, chargers, warranty terms and prices are real (see `docs/sources.md`); only people, bookings, conversations and leads are fictional. Demo dates are relative to the day the seed runs, so **run it again before a demo** to keep bookings in the future.

Everything Auto Nejma has not supplied yet is a setting in the database, changed without touching code and live within a minute:

```bash
pnpm settings list                      # shows every setting; placeholders are flagged
pnpm settings get contacts
pnpm settings set contacts.sales '{"phone":"+2125XXXXXXXX","whatsapp":"+2126XXXXXXXX","confirmed":true}'
pnpm settings set finance '{"annualRatePct":6.9,"defaultDownPct":20,"defaultMonths":60}'
```

Access to the sales view for real team members:

```bash
pnpm staff add 0612345678 "Prénom Nom"
pnpm staff list
pnpm staff remove 0612345678
```

## Testing

```bash
pnpm test         # 172 unit and database tests (in-memory Postgres, no network)
pnpm test:e2e     # 64 browser tests: phone, desktop and wide desktop (starts the app if it is not running)
pnpm test:talk    # real conversations with Fahim, through the app (uses the AI and voice keys)
pnpm typecheck && pnpm lint
```

- `pnpm test` never touches the real database or any paid service.
- `pnpm test:e2e` uses the database in `.env.local`. It creates its own accounts through the normal sign-up (numbers `06 99 0x xx xx`) and deletes them. The first time, run `npx playwright install chromium`. If the app is already running, it must have been started with `ARCJET_MODE=DRY_RUN` or `OFF`.
- `pnpm test:talk` plays eight situations in the four languages: booking a test drive by talking, a warning light from a photo guided to a fix, an angry owner whose car will not charge, a dangerous fault, a price negotiation, a trade-in with photos, a profile completed through conversation, and a request for a human. It checks the hard facts automatically (a booking exists, an urgent hand-over was opened, no amount outside the catalogue, the right language) and writes every transcript to `test-results/conversations/` for a person to read. Options: `-- --locale da,fr`, `-- --only danger,profile`, `-- --call` (a spoken exchange in call mode through a fake microphone; needs `ffmpeg`). The app must be running with `ARCJET_MODE=DRY_RUN` or `OFF`.

## Deploy to Vercel

1. Import the repository in Vercel. Framework: Next.js. No build settings to change.
2. Add the environment variables from `.env.local` (Project → Settings → Environment Variables), plus `ANTHROPIC_WORKSPACE_ID`. `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` may keep their `localhost` values or be left out: on Vercel the app uses the deployment's own address. Set them to your custom domain when you have one.
3. Deploy.

The database in `.env.local` is already migrated and seeded, so the deployed app works at once with the same demo accounts. For a new database, run `pnpm db:setup` once with its `DATABASE_URL` in `.env.local`.

The database is in Ohio (`us-east-2`); Vercel's default region (Washington) is close to it. If you move one, move the other.

## Environment variables

| Variable | Needed | What it is for |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres (Neon), pooled connection. Used by the app |
| `DATABASE_URL_UNPOOLED` | for migrations | Direct connection, used by `pnpm db:migrate` |
| `BETTER_AUTH_SECRET` | yes | Signs session cookies. Changing it signs everyone out |
| `ANTHROPIC_API_KEY` | yes | Fahim (Claude). Server only |
| `ANTHROPIC_WORKSPACE_ID` | with an organization-scoped key | The workspace requests run in (`wrkspc_…`). See [One thing to do first](#one-thing-to-do-first) |
| `ELEVENLABS_API_KEY` | for voice | Listening and speaking. Without it the voice buttons say that voice is unavailable, and the typed chat still works |
| `ARCJET_KEY` | recommended | Bot detection, attack shielding and rate limits. Without it only the per-user daily limits apply |
| `ARCJET_PROJECT_ID` | no | Not read by the app; kept for reference |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` | no | Public address of the app. Defaults to `http://localhost:3000` locally and to the deployment address on Vercel |
| `ARCJET_ENV` | no | Set to `development` only when running the production build on `localhost` (see [Run it locally](#run-it-locally)). Never on Vercel |
| `ARCJET_MODE` | no | `LIVE` (default) blocks, `DRY_RUN` only logs, `OFF` disables. Use `DRY_RUN`/`OFF` only for scripted tests |
| `FAHIM_MODEL` | no | Claude model for Fahim. Default `claude-opus-5-5` |
| `FAHIM_EFFORT` | no | `low` (default), `medium` or `high` |
| `FAHIM_DEBUG` | no | Any value logs each model step and its token usage |
| `ELEVENLABS_VOICE_ID`, `ELEVENLABS_TTS_MODEL`, `ELEVENLABS_STT_MODEL` | no | Fahim's voice and the speech models. Defaults: a multilingual male voice, `eleven_turbo_v2_5`, `scribe_v2` |
| `FAHIM_DEMO_ACCOUNTS` | no | `on` / `off`. Default: on while SMS is in demo mode, off once a provider is set |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` (or `TWILIO_MESSAGING_SERVICE_SID`) | later | Real SMS through Twilio |
| `INFOBIP_API_KEY`, `INFOBIP_BASE_URL`, `INFOBIP_FROM` | later | Real SMS through Infobip (alternative to Twilio) |
| `BLOB_READ_WRITE_TOKEN` | optional | Store photos in a private Vercel Blob store instead of Postgres |

No variable is exposed to the browser except `NEXT_PUBLIC_APP_URL`.

## What to add later

Each item needs a key or a setting, never a code change.

| What | Today | To make it real |
| --- | --- | --- |
| **Anthropic workspace** | Fahim cannot answer | Add `ANTHROPIC_WORKSPACE_ID` (see above) |
| **SMS** | Demo mode: the sign-in code is shown on screen, clearly labelled. Works locally and on Vercel | Add the Twilio variables, or the Infobip ones. Codes are then sent by SMS, the on-screen box and the demo buttons disappear, and staff can sign in |
| **Photo storage** | Photos are kept in Postgres. Nothing is missing: they work locally and on Vercel, and are kept after the conversation | Optional, for volume: create a Vercel Blob store and add `BLOB_READ_WRITE_TOKEN`. New photos go there; old ones stay readable |
| **Official phone and WhatsApp numbers** | Public BYD Maroc numbers, flagged "to be confirmed" on the hand-over screen | `pnpm settings set contacts.<service\|sales\|assist\|care> '{"phone":"+212…","whatsapp":"+212…","confirmed":true}'` |
| **Workshop calendar** | Indicative slots (Monday to Saturday, eight slots a day), flagged as indicative on the booking screen. Double booking is already impossible | `pnpm settings set calendar '{…}'` for real opening slots. Connecting a live workshop system is the one item that would need development |
| **Financing rate** | Not invented: the simulator asks for a rate and Fahim refuses to quote one | `pnpm settings set finance '{"annualRatePct":…,"defaultDownPct":20,"defaultMonths":60}'` |
| **Service interval** | 15,000 km (Auto Nejma announcement, press) | `pnpm settings set service '{"intervalKm":…,"intervalMonths":12}'` |
| **Car photos** | Official BYD pictures, cut out, in `public/cars` (sources in `docs/sources.md`). Auto Nejma should confirm or replace them | Drop a transparent 2:1 WebP in `public/cars`, set `imageUrl` for the model in `data/models.json`, then `pnpm seed` |
| **Sales team accounts** | A demo view with demo prospects | `pnpm staff add <phone> "Name"` once SMS is connected |
| **Guest marketing consent** | Required at sign-up, as in the prototype | After legal review: `pnpm settings set consent '{"policyVersion":"2026-12","guestMarketingRequired":false}'` |
| **WhatsApp** | Works through `wa.me` links, as in the prototype | Nothing to add |

Note: the brief mentions a PDF inside `docs/reference/fahim-source.zip`. The archive contains only the prototype; no PDF was found.

## How it is built

| Folder | Contents |
| --- | --- |
| `app/[locale]/` | Screens: `welcome`, `(app)/` (home, `cars`, `fahim`, `bookings`, `map`, `profile`), `team` (staff), `privacy` |
| `app/api/` | `chat` (Fahim, streamed), `voice/stt`, `voice/tts`, `files` (private photos) |
| `components/` | Interface, by screen. `components/ui` is the small design system |
| `lib/ai/` | Fahim: system prompt, tools, the agent loop |
| `lib/services/`, `lib/actions/` | Business rules and the server actions that expose them |
| `lib/domain/` | Pure rules: finance, lead score, calendar, warranty, dates |
| `lib/db/`, `drizzle/` | Schema and migrations |
| `lib/i18n/` | The four languages |
| `lib/security/`, `lib/auth/` | Bot protection, rate limits, sign-in |
| `data/` | Verified catalogue data with sources |
| `scripts/` | `seed`, `settings`, `staff`, `talk` |
| `tests/` | `unit`, `integration`, `e2e`, `conversations` |
| `docs/` | Decisions, sources, and the prototype used as reference |

Next.js 16 (App Router, React 19), Tailwind CSS 4, Postgres on Neon with Drizzle, Better Auth, Claude through the Anthropic SDK, ElevenLabs, Arcjet, MapLibre.
