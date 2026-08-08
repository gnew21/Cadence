#!/usr/bin/env node
/**
 * Creates the coach + three tier test clients in Supabase Auth,
 * fills their profiles and seeds one full week of training data each.
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed:users
 *
 * Safe to re-run: it upserts and clears the previous week of test data first.
 * NEVER ship the service role key to the browser — this runs on your machine only.
 */
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example)');
  process.exit(1);
}
const db = createClient(URL, KEY, { auth: { persistSession: false } });

/* Load the shared engine + data as classic scripts */
function load(...files) {
  const sandbox = {};
  const code = files.map(f => fs.readFileSync(path.join(root, 'app', f), 'utf8')).join('\n');
  new Function(`${code}\nthis.EXDB=EXDB; this.generateWeek=generateWeek; this.availableExercises=availableExercises;`).call(sandbox);
  return sandbox;
}
const { generateWeek } = load('data.js', 'engine.js');

const PASSWORD = process.env.TEST_USER_PASSWORD || 'CadenceTest123!';

const COACH = { email: 'coach@cadence.test', name: 'Coach Ash' };

const CLIENTS = [
  { email: 'basic@cadence.test', name: 'Tess', age: 19, goal: 'tone', focus: 'gym',
    training_days: [0,2,4], session_length: 45, equipment: 'basic', injuries: [], experience: 1, tier: 'basic',
    lifts: { goblet_squat:10, rdl_db:12, db_bench:8, db_row:9, db_ohp:6, split_squat:6, plank:0 } },
  { email: 'personal@cadence.test', name: 'Priya', age: 23, goal: 'balance', focus: 'hybrid',
    training_days: [0,2,4,6], session_length: 60, equipment: 'full', injuries: [], experience: 2, tier: 'personal',
    lifts: { back_squat:35, rdl_bb:40, db_bench:12, bb_row:30, lat_pulldown:28, hip_thrust:45,
             rfe_split_squat:10, db_ohp:8, plank_reach:0, hip_abduction:20, calf_raise:15 },
    runs: [{ km:5.1, min:31.2, rpe:5 }, { km:8.2, min:52.4, rpe:6 }] },
  { email: 'coaching@cadence.test', name: 'Amara', age: 25, goal: 'runfast', focus: 'run',
    training_days: [0,2,3,5,6], session_length: 45, equipment: 'full', injuries: [], experience: 3, tier: 'coaching',
    lifts: { rdl_db: 18 },
    runs: [{ km:6.0, min:34.8, rpe:4 }, { km:4.2, min:22.1, rpe:9,
              splits: Array.from({length:8},(_,i)=>({ min:+(1.52-i*0.01).toFixed(2), km:0.4 })) },
           { km:2.1, min:13.4, rpe:3 }, { km:5.0, min:26.4, rpe:8 }, { km:10.3, min:63.0, rpe:6 }] },
];

async function ensureUser(email, name) {
  const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const found = list.users.find(u => u.email === email);
  if (found) { console.log(`  · ${email} already exists`); return found.id; }
  const { data, error } = await db.auth.admin.createUser({
    email, password: PASSWORD, email_confirm: true, user_metadata: { name },
  });
  if (error) throw error;
  console.log(`  + created ${email}`);
  return data.user.id;
}

const mondayOf = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(0,0,0,0); return x; };
const iso = d => d.toISOString().slice(0, 10);

async function main() {
  console.log('Creating coach…');
  const coachId = await ensureUser(COACH.email, COACH.name);
  await db.from('coaches').upsert({ id: coachId, name: COACH.name, zoom_base_url: 'https://zoom.us/j/' });

  for (const c of CLIENTS) {
    console.log(`\nCreating ${c.tier} client ${c.name}…`);
    const uid = await ensureUser(c.email, c.name);

    await db.from('profiles').upsert({
      id: uid, email: c.email, name: c.name, age: c.age, goal: c.goal, focus: c.focus,
      training_days: c.training_days, session_length: c.session_length, equipment: c.equipment,
      injuries: c.injuries, experience: c.experience, tier: c.tier, coach_id: coachId,
      onboarded_at: new Date().toISOString(),
    });
    await db.from('notification_prefs').upsert({ user_id: uid });

    // wipe previous test data so re-running is idempotent
    await db.from('workout_logs').delete().eq('user_id', uid);
    await db.from('programs').delete().eq('user_id', uid);

    const profile = { goal: c.goal, focus: c.focus, days: c.training_days,
      sessionLength: c.session_length, equip: c.equipment, injuries: c.injuries, experience: c.experience };

    // ---- this week's program ----
    const thisMonday = mondayOf(new Date());
    const week = generateWeek(profile, 1);
    const { data: prog } = await db.from('programs').insert({
      user_id: uid, week_num: 1, week_start: iso(thisMonday), deload: week.deload, note: week.note,
    }).select().single();

    for (const [i, s] of week.sessions.entries()) {
      const { data: sess } = await db.from('sessions').insert({
        program_id: prog.id, user_id: uid, day_of_week: s.day, position: i, kind: s.kind, title: s.title,
        template_key: s.template || null, run_type: s.runType || null,
        target_distance: s.dist || null, structure: s.struct || [],
      }).select().single();
      if (s.kind === 'gym') {
        await db.from('session_exercises').insert(s.exercises.map((e, k) => ({
          session_id: sess.id, exercise_id: e.exId, position: k, sets: e.sets, reps: String(e.reps), rest_seconds: e.rest,
        })));
      }
    }

    // ---- last week, fully logged (the "1 week of data" for testing) ----
    const lastMonday = new Date(thisMonday); lastMonday.setDate(lastMonday.getDate() - 7);
    const lastWeek = generateWeek(profile, 1);
    let runIdx = 0;
    for (const [i, s] of lastWeek.sessions.entries()) {
      const when = new Date(lastMonday);
      when.setDate(when.getDate() + s.day); when.setHours(18, 0, 0, 0);

      if (s.kind === 'run' && c.runs) {
        const r = c.runs[runIdx++ % c.runs.length];
        await db.from('workout_logs').insert({
          user_id: uid, kind: 'run', title: s.title, performed_at: when.toISOString(),
          run_type: s.runType, distance_km: r.km, duration_min: r.min, splits: r.splits || [],
          rpe: r.rpe, fatigue: 3, pain: 0,
        });
      } else if (s.kind === 'gym') {
        const { data: log } = await db.from('workout_logs').insert({
          user_id: uid, kind: 'gym', title: s.title, performed_at: when.toISOString(),
          rpe: 6 + (i % 3), fatigue: 2 + (i % 3), pain: 0,
        }).select().single();
        const sets = [];
        s.exercises.forEach(e => {
          const w = c.lifts[e.exId] ?? 10;
          for (let n = 1; n <= e.sets; n++)
            sets.push({ log_id: log.id, exercise_id: e.exId, set_number: n,
              weight_kg: w, reps: parseInt(e.reps) || 10, completed: true });
        });
        if (sets.length) await db.from('set_logs').insert(sets);
      }
    }

    // ---- a couple of messages so the inbox isn't empty ----
    await db.from('messages').delete().eq('user_id', uid);
    if (c.tier !== 'basic') {
      await db.from('messages').insert([
        { user_id: uid, coach_id: coachId, sender: 'client', read_by_coach: true, read_by_client: true,
          body: 'Really enjoying the program so far — anything I should focus on this week?' },
        { user_id: uid, coach_id: coachId, sender: 'coach', read_by_coach: true,
          body: `Great to hear, ${c.name}! Keep the easy sessions genuinely easy and push the hard ones. 💜` },
      ]);
    }
    console.log(`  ✓ ${c.name} seeded with one full logged week`);
  }

  console.log(`\nDone. Sign in with any of:`);
  [COACH, ...CLIENTS].forEach(u => console.log(`  ${u.email}  /  ${PASSWORD}`));
}

main().catch(e => { console.error(e); process.exit(1); });
