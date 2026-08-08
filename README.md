# Cadence

Personalised gym + running coaching. One codebase, two apps: a client app (phone-shaped) and a coach portal (desktop), both reading and writing the same data.

Runs two ways. With no configuration at all it runs in **demo mode** — everything in memory, three built-in test accounts, no backend. Add Supabase credentials and the same UI runs against real auth, a real Postgres database and real file storage.

---

## Run it locally

```bash
git clone <your-repo-url> cadence
cd cadence
npm install
npm run dev            # http://localhost:5173
```

That's demo mode. There is no build step and no bundler — it's static files, so you can also just open `index.html`, or drop the folder on Vercel, Netlify, Cloudflare Pages or GitHub Pages as-is.

---

## Connect Supabase

**1. Create a project** at supabase.com and grab the URL and both keys from Project Settings → API.

**2. Run the migrations.** Either with the CLI:

```bash
npm i -g supabase
supabase link --project-ref YOUR-PROJECT-REF
supabase db push
```

…or by pasting `supabase/migrations/*.sql` into the SQL editor in order, then `supabase/seed_exercises.sql`.

**3. Point the browser at it.**

```bash
cp app/config.example.js app/config.js
```

Fill in `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Both are safe in the browser — the anon key can only do what the RLS policies allow. `app/config.js` is gitignored; for hosted deploys, generate it at build time from environment variables.

**4. Create the test users.**

```bash
cp .env.example .env      # add SUPABASE_SERVICE_ROLE_KEY
npm run seed:users
```

That creates a coach and three clients, one per subscription tier, each with **a full week of logged training** plus this week's generated program:

| Email | Tier | Who | Training |
|---|---|---|---|
| `basic@cadence.test` | Basic | Tess, 19 | Gym only, 3 days, home setup |
| `personal@cadence.test` | Personal | Priya, 23 | Hybrid, 4 days, full gym |
| `coaching@cadence.test` | Coaching | Amara, 25 | Running, 5 days |
| `coach@cadence.test` | — | Coach Ash | Sees all three |

Password for all of them: `CadenceTest123!` (override with `TEST_USER_PASSWORD`).

The script is idempotent — re-run it any time to reset the test data.

---

## What's in the box

### The program engine (`app/engine.js`)

Not templates with names swapped in. The questionnaire answers drive real logic:

Equipment and injuries filter the exercise pool first — flag your knees and every knee-loading exercise disappears from every session, permanently. Experience caps difficulty. Session templates are sequences of *movement patterns*, and each slot gets filled with the best available exercise for that person, so no two clients with different setups get the same session. Session length trims the slot count (30 min → 3 exercises, 45 → 4, 60 → 5). The goal sets the rep scheme: strength 4×5, tone 3×8–10, fat loss 3×12–15. Every fourth week is an automatic recovery week. Weight suggestions come from the last logged session — all sets completed means the next target goes up 1–2.5 kg depending on the load.

Miss a session and it reshuffles into the next free day. If the week is genuinely full, it says so instead of pretending.

### Swaps and removals carry a reason

Swapping an exercise asks why, from a fixed list, and the reason changes what you get next week rather than sitting in a log. "Too hard" drops you to the regression; "too easy" moves you up to the progression; everything else pushes that exercise down the ranking so it appears less often without being banned outright.

Removing is separate and heavier. It takes the exercise out of every future program, rebuilds the current week around the gap, and — when the reason is pain, injury, feeling unsafe or medical advice — raises a flag on the coach dashboard and sends the coach a message. Both surfaces show the full history: the client sees it under Profile → Training preferences with an undo, the coach sees it on the client page under "What they've changed, and why".

The engine reads `exercise_preferences` on every generation, so this is real behaviour, not a record.

### Tier gating

`TIER_FEATURES` in `app/data.js` is the single source of truth: onboarding, the Profile plan section and the full comparison sheet all read from it, so the pitch can never claim something the app doesn't actually gate. `tierGains(from, to)` returns exactly what an upgrade unlocks, which is what the Profile screen shows rather than a generic feature list.

| | Basic | Personal | Coaching |
|---|---|---|---|
| Personalised program, auto-updates | ✓ | ✓ | ✓ |
| Self-serve session customisation | ✓ | ✓ | ✓ |
| Coach messaging | | ✓ | ✓ |
| Full exercise library | | ✓ | ✓ |
| Community, groups and challenges | ✓ | ✓ | ✓ |
| Strava / Garmin / Apple Watch import | | ✓ | ✓ |
| Form photo/video analysis | | | ✓ |
| Weekly video call | | | ✓ |

### The exercise library

Sorted by movement pattern by default — the same order the engine builds sessions in — or by muscle targeted, A–Z, or easiest first. Filter by pattern, by any combination of muscles, and by "only what I can do with my kit". When you filter to specific muscles, the muscle-sorted view only shows those sections; without that rule, asking for glutes still surfaces a Quads section, because most exercises train several things.

The whole filter and sort engine is one file (`app/library.js`) used by both the client app and the coach portal, so they can't drift apart.

### In-platform video calls

Booking, lobby, live call and post-call summary all live inside Cadence — no external link, no separate app. The lobby shows a real local camera preview via `getUserMedia` (and degrades to your initial if the browser blocks it). The live view has mute, camera, screen share, an in-call chat panel and a timer; ending a call writes the duration back to `coach_calls` and, on the coach side, appends the notes to that client's private record.

The media transport is the one piece that's stubbed. `app/call.js` has three functions marked **PROVIDER HOOK** — join, leave, publish. Drop in Daily, LiveKit or Twilio there and nothing else in the file changes.

### Watch and app import

Strava, Garmin and Apple Watch appear in Profile → Connected apps for Personal and Coaching. The OAuth handshake is stubbed; the import flow around it is complete, including a list of recent activities to pick from inside the run player.

The file import is not stubbed. `parseActivityFile()` reads GPX and TCX for real — walking the trackpoints, computing distance with the haversine formula, deriving duration from the timestamps and cutting kilometre splits. Export from any watch and the numbers that come back are the file's own. FIT is binary and returns null until a decoder is added.

### Community

A Community tab with groups you join, a feed of posts from those groups with likes and comments, a chat per group, and challenges. Posting attaches your most recent session as a stat card automatically. Plan moved out of the tab bar and now lives inside Today, so the bar is Coach, Community, Today, Progress, Profile.

### The run tracker

Strava-style. Big start button, live elapsed time, distance, rolling average pace, lap button with a splits table. For interval sessions it parses the prescription out of the session structure (`8 × 400m`) and shows a progress bar that fills as you tap Lap. Finishing prefills the log, which you can still adjust before saving.

In the prototype GPS is simulated with a drifting pace so splits look plausible; there's a ×60 fast-forward button so you can test a whole run in seconds. Swapping in `navigator.geolocation.watchPosition` is a change to one function — `tick()` in `app/client.js`.

---

## Layout

```
index.html                     no build step; scripts load in order
app/
  config.js                    your Supabase keys (gitignored)
  data.js                      exercise library + onboarding option sets
  engine.js                    program generation, progression, reshuffling
  store.js                     in-memory shape + demo seed
  api.js                       the only file that knows about Supabase
  charts.js                    small SVG chart kit (line, bar, tooltips)
  client.js / client2.js       client app screens
  coach.js                     coach portal
  auth.js                      sign in / sign up
  main.js                      shell + bootstrap
  library.js                   shared filter/sort engine for the exercise library
  community.js                 groups, feed, comments, group chat
  call.js                      in-platform video call (PROVIDER HOOK ×3)
  integrations.js              Strava/Garmin/Apple + real GPX & TCX parsing
supabase/
  migrations/                  schema, RLS, then features
  seed_exercises.sql           generated — npm run gen:seed
scripts/
  create-test-users.mjs        auth users + one week of data each
  gen-exercise-seed.mjs        keeps JS and SQL in sync
```

`api.js` is the seam. The UI always reads the same in-memory object; `api.js` decides whether that object was hydrated from Postgres or from the demo seed, and writes every mutation through. Nothing in the UI knows Supabase exists. That's what makes the React Native port a rewrite of the view layer only.

---

## Security notes

Row-level security is on for every table. Clients reach only their own rows; a coach reaches a client's rows only when `profiles.coach_id` matches them. Coach notes are coach-only — the client can't read them. Form media lives in a private storage bucket, partitioned by user id, with the same coach-or-owner rule.

The service role key bypasses all of that. It belongs in `.env` on your machine and in your CI secrets, nowhere else. It is never read by anything under `app/`.

---

## Design system — Aurora Glass

Everything visual is a token in the `:root` block at the top of `app/styles.css`. Rebranding means editing that block; nothing else in the codebase hardcodes a colour, radius or shadow.

The canvas is deep indigo with three blurred colour blooms — pink top-right, teal mid-left, violet bottom — living in a single **fixed** layer (`#aurora`) behind everything. Fixed matters for a reason worth remembering: the blooms used to sit inside the page wrappers via `::before`/`::after`, which forced `overflow:hidden` onto those wrappers, and an `overflow:hidden` ancestor silently disables `position:sticky` on any descendant. That's what was hiding the coach portal's page title behind its own nav. One fixed layer fixes the bug and looks better anyway — the glow stays put while content scrolls over it.

Cards sit on top as frosted glass: white at 7.5% opacity, a 22px backdrop blur, a light 1px border. The one place colour goes full-bleed is the hero and the primary button, both carrying the same pink → violet gradient, which keeps the eye going to the single next action on every screen.

The coach nav sticks to `--topbar-h`, a CSS variable measured from the real role-bar height on load and resize rather than hard-coded — the bar wraps to two lines on narrow screens, and a magic number would put the nav in the wrong place there.

Type is **Space Grotesk**, self-hosted and inlined in `app/fonts.css` — no network font request, no layout shift, works offline. Headings run tight (-0.03 to -0.045em) which is what makes them read as designed rather than default.

Buttons are one shape language: full pills throughout, four levels that never compete. Primary is the gradient with a coloured shadow, used once per screen. Dark is the solid ink pill for destructive-adjacent confirmations. Ghost is a violet wash for secondary actions. Line is a hairline outline for tertiary. Anything below that is plain underlined text, because when everything is a box nothing reads as important.

Icons are a hand-built stroked set in `app/icons.js` — 24px grid, 1.8 stroke, round caps, inheriting `currentColor`. Call `icon('run', 20)`. There are no emoji anywhere in the UI.

Chart colours are violet `#8b7ce8`, orange `#d9743e` and teal `#1aa8a0`, validated in dark mode against the `#211B45` chart surface for lightness band, chroma floor, colourblind separation, normal-vision separation and contrast. If you change them, re-validate rather than eyeballing — adjacent hues that look distinct to you can collapse for 8% of men.

## Roadmap

Not yet wired: watch/Strava import (the button is a stub), real Zoom API booking (slots are generated locally; swapping in the Zoom API means one call in `API.bookCall`), push notifications (preferences are stored, delivery isn't built), and payments.
