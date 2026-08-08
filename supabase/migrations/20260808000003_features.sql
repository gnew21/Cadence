-- ============================================================
-- Cadence — preferences, integrations, in-platform calls, community
-- ============================================================

create type pref_action    as enum ('swapped','removed');
create type call_provider  as enum ('internal','zoom','meet');

-- ---------- why a client swapped or removed an exercise ----------
-- One row per (user, exercise): the latest decision wins, and the
-- program engine reads this table every time it builds a week.
create table exercise_preferences (
  id             uuid primary key default uuid_generate_v4(),
  user_id        uuid not null references profiles(id) on delete cascade,
  exercise_id    text not null references exercises(id),
  action         pref_action not null,
  reason         text not null,          -- SWAP_REASONS / REMOVE_REASONS id
  note           text,
  replacement_id text references exercises(id),   -- what they swapped to
  created_at     timestamptz not null default now(),
  unique (user_id, exercise_id)
);
create index exercise_preferences_user_idx on exercise_preferences(user_id, action);

-- ---------- connected apps and devices ----------
create table integrations (
  user_id      uuid not null references profiles(id) on delete cascade,
  provider     text not null,            -- strava | garmin | apple | file
  external_id  text,
  access_token text,                     -- encrypt at rest or keep server-side only
  connected_at timestamptz not null default now(),
  last_sync_at timestamptz,
  primary key (user_id, provider)
);

-- Imported activities keep their origin so a coach can tell what came
-- from a watch versus what was logged by hand.
alter table workout_logs add column source text default 'manual';
alter table workout_logs add column external_id text;
create unique index workout_logs_external_uniq
  on workout_logs(user_id, source, external_id) where external_id is not null;

-- ---------- in-platform calls ----------
alter table coach_calls add column provider call_provider not null default 'internal';
alter table coach_calls add column room_id text;
alter table coach_calls add column started_at timestamptz;
alter table coach_calls add column ended_at timestamptz;
alter table coach_calls add column duration_min int;
alter table coach_calls add column notes text;

-- ---------- community ----------
create table groups (
  id         text primary key,
  name       text not null,
  blurb      text,
  icon       text,
  tags       text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table group_members (
  group_id  text not null references groups(id) on delete cascade,
  user_id   uuid not null references profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table posts (
  id         uuid primary key default uuid_generate_v4(),
  group_id   text not null references groups(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  body       text not null,
  stat_label text,
  stat_value text,
  log_id     uuid references workout_logs(id) on delete set null,
  created_at timestamptz not null default now()
);
create index posts_group_idx on posts(group_id, created_at desc);

create table post_likes (
  post_id uuid not null references posts(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  primary key (post_id, user_id)
);

create table post_comments (
  id         uuid primary key default uuid_generate_v4(),
  post_id    uuid not null references posts(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now()
);
create index post_comments_post_idx on post_comments(post_id, created_at);

create table group_messages (
  id         uuid primary key default uuid_generate_v4(),
  group_id   text not null references groups(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now()
);
create index group_messages_group_idx on group_messages(group_id, created_at desc);

create table challenges (
  id         text primary key,
  title      text not null,
  descr      text,
  starts_on  date,
  ends_on    date
);
create table challenge_members (
  challenge_id text not null references challenges(id) on delete cascade,
  user_id      uuid not null references profiles(id) on delete cascade,
  joined_at    timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

-- ============================================================
-- RLS
-- ============================================================
alter table exercise_preferences enable row level security;
alter table integrations         enable row level security;
alter table groups               enable row level security;
alter table group_members        enable row level security;
alter table posts                enable row level security;
alter table post_likes           enable row level security;
alter table post_comments        enable row level security;
alter table group_messages       enable row level security;
alter table challenges           enable row level security;
alter table challenge_members    enable row level security;

-- preferences: the client owns them, their coach can read them
create policy exercise_preferences_access on exercise_preferences
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

-- integrations: strictly the client's own. Tokens never reach a coach.
create policy integrations_owner on integrations
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- groups and challenges are public reading for signed-in users
create policy groups_read     on groups     for select to authenticated using (true);
create policy challenges_read on challenges for select to authenticated using (true);

create policy challenge_members_own on challenge_members
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy challenge_members_read on challenge_members for select to authenticated using (true);

-- you manage your own membership; everyone can see who's in a group
create policy group_members_read on group_members for select to authenticated using (true);
create policy group_members_own  on group_members
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- posts and messages are readable by members of that group, writable as yourself
create or replace function in_group(g text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members m where m.group_id = g and m.user_id = auth.uid());
$$;

create policy posts_read   on posts for select to authenticated using (in_group(group_id));
create policy posts_write  on posts for insert to authenticated with check (user_id = auth.uid() and in_group(group_id));
create policy posts_modify on posts for update to authenticated using (user_id = auth.uid());
create policy posts_delete on posts for delete to authenticated using (user_id = auth.uid());

create policy post_likes_read  on post_likes for select to authenticated using (true);
create policy post_likes_own   on post_likes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy post_comments_read on post_comments for select to authenticated
  using (exists (select 1 from posts p where p.id = post_id and in_group(p.group_id)));
create policy post_comments_write on post_comments for insert to authenticated
  with check (user_id = auth.uid());
create policy post_comments_delete on post_comments for delete to authenticated
  using (user_id = auth.uid());

create policy group_messages_read  on group_messages for select to authenticated using (in_group(group_id));
create policy group_messages_write on group_messages for insert to authenticated
  with check (user_id = auth.uid() and in_group(group_id));

alter publication supabase_realtime add table group_messages;
alter publication supabase_realtime add table posts;

-- ============================================================
-- seed the groups and challenges that ship with the app
-- ============================================================
insert into groups (id, name, blurb, icon, tags) values
  ('g_hybrid',  'Hybrid Crew',  'Gym plus running, all levels. Weekly session check-ins.', 'bolt',  ARRAY['Hybrid','All levels']),
  ('g_5k',      'First 5k',     'Couch to 5k and everyone chasing that first finish line.','run',   ARRAY['Running','Beginner']),
  ('g_strength','Strength Club','PB chasing, technique talk, and progressive overload.',    'lift',  ARRAY['Gym','Intermediate']),
  ('g_morning', '5am Club',     'Early risers keeping each other accountable before work.', 'clock', ARRAY['Accountability']),
  ('g_students','Uni Lifters',  'Training around lectures, budgets and shared gyms.',       'user',  ARRAY['Students','Social'])
on conflict (id) do update set name = excluded.name, blurb = excluded.blurb,
  icon = excluded.icon, tags = excluded.tags;

insert into challenges (id, title, descr) values
  ('ch_aug', 'August Consistency', 'Complete every planned session for 4 weeks'),
  ('ch_100', '100km in a Month',   'Run 100km across the month, any pace')
on conflict (id) do update set title = excluded.title, descr = excluded.descr;
