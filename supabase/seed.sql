-- ============================================================
-- Cadence — seed
--
-- Run order:
--   1. migrations (supabase db push  — or paste them into the SQL editor)
--   2. this file
--   3. npm run seed:users        ← creates auth users + one week of data
--
-- The exercise rows live in seed_exercises.sql and are regenerated from
-- app/data.js with `npm run gen:seed`, so the app and the database can
-- never drift apart.
-- ============================================================

\i seed_exercises.sql
