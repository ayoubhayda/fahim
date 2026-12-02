# Decisions

Every choice made without asking, with the reasoning. Newest sections are not newer decisions: the file is grouped by subject.

## Product scope

**Same app as the prototype, section for section.** The prototype in `docs/reference/prototype/` is the functional reference: welcome and sign-in, owner home, guest home, cars and comparison, Fahim chat and call mode, bookings, map, hand-over to a human, profile, finance simulator, trade-in, warranty, documents, service plan, charging savings, sales insight. Order and purpose are kept.

**The "Rose driver" mode is left out**, as the brief asks. It is disabled in the prototype.

**The sales insight moved from the guest's home to a staff-only screen (`/team`).** The prototype shows the buying score on the guest's own home screen as a demo device. The brief is explicit: "The sales score is never visible to customers. It exists only for Auto Nejma's team." So the score is computed on the server, never sent to a customer's browser, and shown only on `/team` to accounts with the staff role. A demo staff account ("Sales team view") makes it visible in demos.

**The brief mentions a PDF in the source zip; there is none.** `docs/reference/fahim-source.zip` contains the prototype (one HTML file and a small server) and nothing else. Nothing was built from a document I could not read.

**Extra tool for Fahim: `find_showroom`.** The prototype promises showrooms and chargers but only has a charger tool. Fahim now really finds both.

## Design

**Black, white and grey, plus one accent used only where it carries meaning.** Auto Nejma's identity is black and white. A single red (`signal`) marks safety and urgency: roadside assistance, a dangerous-fault hand-over, a "hot" prospect for staff, destructive actions. Nothing decorative uses it.

**Type: Geist for Latin, IBM Plex Sans Arabic for Arabic and Darija.** Both are neutral, modern and read well at small sizes; Plex Arabic was designed to sit next to a geometric Latin. Large regular-weight headings, soft cards and pill controls take the feel of the Elle UI kit without its features or colours.

**The signature is Fahim himself.** The mascot from the supplied logo, with a four-point sparkle, is the one recurring graphic element: on the welcome screen, as the raised centre tab on phones, as the call-mode orb.

**Real photos of every car, cut out and uniform.** The client asked for real cars instead of the silhouettes of the first version. Each of the 11 models has an official BYD studio picture (sources per model in `docs/sources.md`), processed the same way: background removed, one soft shadow, placed on the same transparent 2:1 canvas with the wheels on a common line and the car facing the same way. The interface always shows the whole canvas (`object-contain` in a 2:1 box), so no screen size can crop a car, and the cut-outs sit on white cards and on the black welcome panel alike. Files are in `public/cars`; the catalogue (`data/models.json`, `imageUrl`) points to them, and a model without a photo falls back to the silhouette. These are BYD's pictures, used here for BYD's own distributor: Auto Nejma should confirm it is happy with each one, or send its own, before the public launch. The Seagull picture is the same car photographed for a market where it is called Dolphin Mini (the name is readable on its number plate at full size), because the Moroccan site only has a 304-pixel thumbnail; the Ti7 is cut out of a road photo from the Moroccan site, as no studio three-quarter view of it is published.

**No dark mode.** The identity is already black on white with black hero surfaces; a second theme would double the visual testing for no brief requirement.

**Phone first, and a real desktop layout, not a stretched phone.** Bottom tabs with a raised Fahim button on phones. On desktop a side rail, and the content uses the width of the screen (up to 1600 px): two columns from 1024 px, three from 1680 px, where the hero sits beside the owner's car and the three calculators stand side by side. Cards are never narrower than they are on a phone, so a third column only appears when it is comfortable; labels and buttons that do not fit on one line stack instead of wrapping inside a pill. The reading order in the page stays the phone order. The chat takes the whole screen on phones, like a native messenger.

**One word on a button wherever one word says it.** "Type", "Advisor", "WhatsApp", "Compare", "Fault", "Service": a button label never wraps to a second line, in any of the four languages, at any width. Buttons are `nowrap` by design and a browser test checks every screen for a wrapped label.

**On desktop, cards that fold on a phone are simply open.** Warranty, documents and service history fold to save space on a phone; from 1024 px there is room, so they are shown open and the two columns end at about the same height. The booking form comes first on desktop, with the upcoming bookings beside it.

**One logo: Fahim's.** The BYD + Auto Nejma lockup was removed from the interface at the client's request (it cluttered the header). The logo is Fahim's mark with his name, in the text colour; on the welcome screen the large mark is the only logo. BYD and Auto Nejma remain named in the text.

**Right-to-left is real, not mirrored by hand.** All spacing uses logical properties, icons that imply direction flip, and Latin fragments (plates, phone numbers, prices) keep their own direction inside Arabic text.

**Map labels are in Latin script only.** Arabic map labels need an extra text-shaping plugin that would have to be loaded as a script from a third party. The security policy stays strict instead; the app's own labels around the map are translated.

## Languages

**English is the default** (the root URL redirects to `/en`), at the client's request after the first review; the brief had Darija. Darija, Arabic and French are one tap away, and a visitor's choice is remembered for the next visit and saved on their profile. Darija is written in Arabic script with the French loanwords Moroccans actually use (rendez-vous, kilométrage), and was written as Darija, not translated from Arabic.

**The prototype's wording is kept where it was good** (its message files were imported), and new strings were written per language.

**Messages to staff are always in French**: hand-over summaries, the WhatsApp booking confirmation and the roadside SOS text, because Auto Nejma's teams work in French.

## Accounts and sign-in

**Phone number + one-time code, with Better Auth.** Sessions are HTTP-only cookies. The auth library's own HTTP endpoints are not mounted: every sign-in step goes through a server action that applies bot protection and rate limits first, so there is no second, unguarded door.

**Demo mode while there is no SMS provider.** The code is 6 digits, valid 5 minutes, 3 attempts, and it is shown on screen in a clearly labelled "Demo mode: no SMS is sent" box. Adding Twilio or Infobip keys switches to real SMS with no code change, and the box disappears.

**Demo accounts are entered with one tap, and cannot be entered any other way.** The owner (Sanaâ Zagouri), the guest (Youssef) and the sales view have buttons on the welcome screen. Their phone numbers are refused by the code flow, so nobody can take over a demo account by typing its number. The buttons hide automatically once an SMS provider is configured (`FAHIM_DEMO_ACCOUNTS=on` keeps them).

**The owner demo account is the brand director's, and so is the sales view.** The app is to be shown to Sanaâ Zagouri, who leads the BYD brand in Morocco at Auto Nejma, and the client asked that she meets it as a customer: the owner of a luxury BYD. The owner demo button is hers, with a BYD Han (the flagship of the range), its service history, documents to renew, a booked service and past conversations in French. The sales view button opens the same account by another door: a welcome by name, the day's figures, and "Open the app" to go back to her car. One person, one account, so a request she makes as a customer is the one she then sees in the sales view. Her profile carries her title, and Fahim is told who she is so he addresses her properly. Everything about her comes from two press articles (`docs/sources.md`): name, title, employer, training and career. Nothing private, no photo, no phone number, no LinkedIn data (her profile was not opened: viewing it from the client's account would have shown up as a visit). Her name stays in Latin letters in every language, as the press writes it. The car, its plate, the bookings and the prospects are demo data. The account is flagged as a demo, so its sales view only ever lists demo prospects. Remove the demo accounts (`FAHIM_DEMO_ACCOUNTS=off`) before the public launch: until then anyone with the link can open these buttons.

**Staff cannot sign in while codes are shown on screen.** Otherwise anyone who knew a staff number could read the code and see every prospect. Real staff sign-in starts working the moment SMS is real. The demo staff account only ever sees demo-flagged people.

**Guests must accept commercial contact at sign-up, as in the prototype, but it is a setting.** The prototype makes marketing consent a condition of the guest account. Law 09-08 favours freely given consent, so `consent.guestMarketingRequired` can be switched off without code after legal review.

**Sign-in survives a slow phone.** The demo buttons and the phone field are real forms: a tap, or a number typed, before the page has finished loading is replayed instead of being lost. A code typed or pasted in the instant the code screen appears is checked as soon as the screen has settled, instead of being ignored.

## Data

**Everything the prototype faked in the browser is in Postgres** (Neon): accounts, profiles, vehicles, bookings, leads, sales events, consents, conversations, hand-overs, photos, settings, usage counters.

**Real-world data is real and dated.** Models and prices come from byd-maroc.com (Auto Nejma's official BYD site) cross-checked with Wandaloo; showrooms from byd-maroc.com and autonejma.ma; chargers only from operators that publish their own locations (FastVolt, Shell Recharge, a few OpenStreetMap entries); warranty and service interval from BYD Maroc and the Moroccan press. Each row keeps its source and verification date; `docs/sources.md` lists everything, including what could not be verified. A figure that could not be confirmed is left empty rather than guessed.

**Only 64 charging stations, on purpose.** Listing unverified stations would send drivers to chargers that may not exist. For everything else, the map offers a live Google Maps search for the chosen city, as the prototype does.

**What we do not have yet is a setting, flagged as a placeholder.** Department phone and WhatsApp numbers, the workshop calendar, the lender's rate and the service interval live in the `settings` table with `is_placeholder = true` and are changed with `pnpm settings set …`. The app says so where it matters: "official numbers will be added by Auto Nejma", "indicative availability", "rate not announced yet".

**Public numbers are used as placeholders for contacts**, because a hand-over that calls nobody is useless: the BYD customer line and Assistance BYD Maroc, both published on byd-maroc.com, marked `confirmed: false`.

**No financing rate is invented.** Until the lender's rate is set, the simulator asks the customer for a rate and labels the result as an estimate; Fahim refuses to quote one.

**The service interval is 15,000 km**, from Auto Nejma's June 2026 announcement relayed by the press. The prototype used 20,000 km without a source.

**Photos are stored in Postgres by default.** That works locally and on Vercel with no extra service, and photos are kept after the conversation. They are compressed in the browser first (longest side 1568 px, JPEG), checked by their bytes on the server, and only ever served through an authenticated route. If `BLOB_READ_WRITE_TOKEN` is set, they go to a private Vercel Blob store instead; nothing else changes.

**Demo history is relative to the day the seed runs**, so bookings are always "next Friday" and never in the past. Re-run `pnpm seed` before a demo.

## Fahim

**Model: Claude Opus 5.5, low effort, adaptive thinking, streamed.** Fahim's answers are short and often spoken, so latency matters more than long reasoning; photos and tool use need the strongest model. `FAHIM_MODEL` and `FAHIM_EFFORT` change this without code. If the main model declines a request, Anthropic's server-side fallback answers instead of failing.

**Every tool runs on the server for the signed-in person only.** The model never receives a user id as an argument, so it cannot be talked into acting on someone else's bookings, leads or profile. Tool inputs are validated against their schema before anything runs.

**Rules that are never left to the model alone.** Prices come only from the catalogue given to him each turn; he has no rate and no trade-in grid, and is told to hand over instead of estimating. Lead qualification tools do not exist for him unless the guest has given marketing consent. A booking goes through the same server rules as the booking screen (opening days, free slots, a unique index against double booking).

**Safety first.** Smoke, fire, a burning smell, brake or steering failure, a battery warning with heat, an accident: he tells the customer to stop safely and get out, and opens an urgent hand-over to roadside assistance in the same answer, before any question.

**Troubleshooting is step by step with cards.** One instruction at a time, three answers (it worked, still not fixed, send a photo). He never states a diagnosis as certain; the chat carries a permanent note that his diagnosis is guidance, not a technician's check.

**He sees photos.** Photos are sent to the model as images, with the last three re-sent on later turns so "and now?" works. In the prototype's standalone version they never reached the AI.

**Hand-over summaries are written in French for staff**, with the department that fits. If the AI cannot be reached, staff still receive the customer's own last messages, clearly labelled as not summarised.

**"Discuss with Fahim" never puts text in the URL.** Calculator and comparison hand-overs to the chat go through session storage, so nothing personal ends up in history or logs.

**Fahim is cheerful and courteous with everyone, and on the customer's side when they are upset.** Asked by the client after the first review: people who feel at ease use the app more. He welcomes anyone warmly by first name, keeps one small good-natured smile per reply at most, and never lectures. With an annoyed or angry customer he first says, in one sincere sentence, that they are right to be bothered and that he is with them, then helps; he never says "calm down", never argues, and saves any lightness for after they feel heard. He does not ask profile questions in the middle of a fault or a complaint. When there is danger he turns serious: calm, direct, reassuring. The "upset" conversation in `pnpm test:talk` plays this in the four languages.

**Fahim uses his tools before he speaks.** Text written before a tool call is shown and read aloud like any other, and twice it was not meant for the customer (a note to himself in English, an English sentence in an Arabic conversation), both in the emergency scenario. He now calls the tool first and speaks once, after its result. In an emergency the hand-over card with the call button therefore appears first and the safety instructions a moment later, in one piece and in the right language.

## Voice

**ElevenLabs for both directions, through our own server routes.** Scribe v2 for listening (it handles Darija well), Turbo v2.5 for speaking, streamed sentence by sentence so Fahim starts talking before he has finished writing. The key never reaches the browser.

**Call mode releases the microphone while Fahim speaks.** On iPhones an open microphone forces audio through the earpiece and makes Fahim hear himself. He listens, thinks, speaks, then listens again; a tap interrupts him.

**Using the mic turns spoken replies on**, as in the prototype; the speaker button turns them off.

**Browser speech APIs are not used.** They do not understand Darija and behave differently on every phone.

**The speech recogniser is given the names of the range.** Without them "Atto 3" came back as "Toyota", "Auto 3" or "A23", in all four languages, and Fahim answered about the wrong car. The brand, the importer and every model name are sent as key terms with each recording (ElevenLabs may bill key terms at a higher rate; if a model or plan refuses them, the recording is transcribed without). Fahim is also told that dictated names can be misheard, so a near miss still lands on the right model. `pnpm test:talk -- --call` checks the whole spoken exchange in the four languages: heard, answered, and his voice actually played.

**In Arabic and Darija the voice is given words, not digits; nothing else about the voice changes.** Asked by the client after listening: everything is right except figures in Arabic and Darija, and the Darija accent. Measured on Fahim's voice by transcribing each clip back and reading its sounds with a phoneme recogniser: "339 900 درهم" was said as 3 900, a phone number as noise, "Atto 3" as something else. The same voice reads the same figure correctly once it is written out, so `lib/voice/spoken.ts` does that on the server, just before the text goes to ElevenLabs: prices, times, dates, phone numbers, decimals, percentages, ranges, units and the figure in a model name, each said the way that language says it ("ميتين وتسعود وخمسين ألف وتسعمية" in Darija, "مئتين وتسعة وخمسين ألف وتسعمئة" in Arabic; 14:30 is "الجوج ونص ديال العشية" or "الثانية والنصف بعد الزوال"). The screen, the saved conversation and Fahim's own writing keep their digits, so no figure can be mis-said by the model. The voice, its model, its settings, its pace and the way a reply is cut into clips are untouched, and French and English do not pass through this code.
- *Arabic number words carry their vowel marks, Darija ones do not.* Left bare, the Arabic ones slipped into a colloquial reading ("miteen", "alfeen") and garbled the same price twice in five tries; marked, they were right nine times out of nine, at the cost of about half a second on a price. In Darija it is the reverse: bare words come out the Moroccan way, and marks made them less clean.
- *An Arabic phone number is given bare and without commas.* With commas the voice babbled before the last pair one time in two; without, nine clean readings out of nine. Darija keeps its commas (eight out of eight).
- *The Darija accent: the voice read the letter qaf the Egyptian way* ("te'dar" for تقدر, "wa'af" for وقف, "di'i'a" for دقيقة), which is what made Darija sound foreign. A short list of everyday words (can, stop, minute, time, road, the app, "you are right", don't worry, a lot, you want) is given the few vowel marks that make the voice keep the qaf, "to say" and "to drive" are written with the g Moroccans use (گول، كتسوگ), and any other qaf opening a long syllable gets its vowel. Only those words are marked; the rest of the sentence is sent as Fahim wrote it.
What this does not do: the voice is still one multilingual voice, not a Moroccan speaker. A qaf at the very end of a word (الطريق) is still dropped about one time in two, and Darija words outside the list are read as before. A machine can check that the right sounds are there; whether it now sounds like home is for a Moroccan ear, and the client's is the judge. An earlier attempt went further (Fahim writing every reply with vowel marks, another speech model, one sentence per clip) and was withdrawn at the client's request: it changed the voice he liked.

## Security and privacy

**No key ever reaches the browser.** AI, voice and storage are only reachable through authenticated, same-origin server routes with per-user daily quotas (messages, photos, speech).

**Bot and abuse protection with Arcjet**: bot detection, attack shielding and rate limits on sign-in (per network address), chat, voice, uploads and actions (per account). `ARCJET_MODE` is `LIVE` by default; automated tests set it to `OFF` because a scripted browser is, correctly, blocked.

**Nobody can tamper with bookings, leads or scores.** All writes go through server actions that take the user from the session, never from the request. The score is not stored anywhere a customer can write: it is recomputed on the server from server-recorded events when staff open their view.

**Consents follow law 09-08 as an append-only journal.** Data processing, commercial contact and WhatsApp are separate; each change is a new dated row with the exact wording shown, the policy version, the language and where it was given. The profile shows the current state, the date, and the full history; withdrawing is one tap. Withdrawing marketing consent removes the person from the staff view at once.

**Delete my account deletes everything**: profile, vehicle, bookings, conversations, photos, leads, consents.

**A strict Content-Security-Policy.** No third-party scripts; the map library's worker is self-hosted for that reason.

**Search engines are told not to index the app**, and the privacy notice is readable without an account.

## Technical

**Next.js 16 with cached components and partial prerendering.** Every screen has an instant static shell and its own loading skeleton; personal data streams in. This version's documentation in `node_modules/next/dist/docs/` was followed, not memory.

**Drizzle + `pg` on Neon's pooled connection.** Node's connection-attempt timeout is raised from 250 ms to 2.5 s, because the default gives up before a distant database answers on a slow network.

**The server should run near the database.** The Neon database is in Ohio (`us-east-2`). Vercel's default function region (Washington, `iad1`) is close to it, so nothing is pinned in the repository. If the database is later moved closer to Morocco, move the function region with it: this is the main lever on response time.

**MapLibre with OpenFreeMap tiles.** No API key, no usage bill, and a quiet grey style that fits the identity.

**Tests at three levels.** Pure rules and database behaviour in Vitest against an in-memory Postgres (never the real database); the critical flows in a real browser with Playwright; Fahim's real answers with `pnpm test:talk`, which plays seven situations in the four languages through the app and writes transcripts for a person to read.

## Found during the build

**The Anthropic key supplied in `.env.local` is scoped to the whole organization.** Anthropic then requires every request to name a workspace (`anthropic-workspace-id`), and the workspace ID is not in `.env.local` and cannot be looked up with the key itself. The app reads `ANTHROPIC_WORKSPACE_ID` for this. Until it is set, Fahim answers "busy, try again", and everything else works. See the README.
