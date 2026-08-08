# Supabase setup, step by step

Fifteen minutes end to end. Nothing here needs the CLI except step 2, and there's a copy-paste alternative for that too.

## 1. Create the project

At [supabase.com](https://supabase.com) → New project. Pick a region near your users. Once it's up, go to **Project Settings → API** and note three things:

- **Project URL** — `https://xxxx.supabase.co`
- **anon public key** — safe in the browser
- **service_role key** — server only, never in the browser

## 2. Create the schema

With the CLI:

```bash
npm i -g supabase
supabase login
supabase link --project-ref xxxx        # the bit before .supabase.co
supabase db push
```

Without it, open the SQL editor and run these three files in order:

1. `supabase/migrations/20260808000001_init.sql` — tables, types, triggers
2. `supabase/migrations/20260808000002_rls.sql` — row-level security, storage bucket
3. `supabase/seed_exercises.sql` — the 35-exercise library

## 3. Point the app at it

```bash
cp app/config.example.js app/config.js
```

```js
window.CADENCE_CONFIG = {
  SUPABASE_URL: 'https://xxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOi...',
};
```

`app/config.js` is gitignored so your keys never reach GitHub. On Vercel or Netlify, add a build step that writes this file from environment variables:

```bash
echo "window.CADENCE_CONFIG={SUPABASE_URL:'$SUPABASE_URL',SUPABASE_ANON_KEY:'$SUPABASE_ANON_KEY'};" > app/config.js
```

## 4. Create the test users

```bash
cp .env.example .env
# paste SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY into .env
npm run seed:users
```

This creates a coach plus one client per tier, each with this week's generated program and last week fully logged, so the progress charts and the coach dashboard have something to show on first load. Re-run it any time to reset.

If you'd rather sign up by hand: create the account through the app, then set `tier` and `coach_id` on that row in the `profiles` table.

## 5. Turn off email confirmation while testing

**Authentication → Providers → Email** → turn off "Confirm email". Otherwise every test signup waits on an inbox. Turn it back on before you have real users.

## Things worth knowing

**RLS is on everywhere.** If a query returns an empty array when you expect rows, the policy is the first place to look — not the query. The rule is always "this row belongs to me, or I'm the coach of the person it belongs to."

**One call per week is enforced in the database**, not just the UI — there's a partial unique index on `(user_id, week_start) where status = 'booked'`. Booking again cancels the old one first.

**Form media** goes to a private storage bucket partitioned by user id. The coach can read a client's folder; nobody else can. Clips are never public.

**The exercise library is generated.** Edit `app/data.js`, run `npm run gen:seed`, re-run the generated SQL. Don't hand-edit `seed_exercises.sql` — it gets overwritten.

## Troubleshooting

*Sign-in works but the app is empty* — the profile row exists but has no `coach_id`, or the program failed to save. Check the browser console; `api.js` logs write failures rather than throwing.

*Coach portal shows no clients* — clients are found by `profiles.coach_id = <coach's auth id>`. The seed script sets this; manual signups don't.

*Chat doesn't update live* — realtime needs the publication from the RLS migration. Confirm `messages` is listed under Database → Replication.
