-- ============================================================
-- Cadence — initial schema
-- ============================================================
create extension if not exists "uuid-ossp";

-- ---------- enums ----------
create type subscription_tier as enum ('basic','personal','coaching');
create type training_focus    as enum ('hybrid','gym','run');
create type equipment_level   as enum ('full','basic','none');
create type session_kind      as enum ('gym','run');
create type session_status    as enum ('planned','completed','missed','moved');
create type message_sender    as enum ('client','coach');
create type call_status       as enum ('booked','completed','cancelled');
create type flag_type         as enum ('pain','video','adherence','note');

-- ---------- coaches ----------
create table coaches (
  id           uuid primary key references auth.users(id) on delete cascade,
  name         text not null,
  bio          text,
  avatar_url   text,
  zoom_base_url text,
  created_at   timestamptz not null default now()
);

-- ---------- profiles (one row per client) ----------
create table profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text,
  name            text not null,
  age             int check (age is null or age between 13 and 100),
  goal            text not null default 'tone',
  focus           training_focus not null default 'hybrid',
  training_days   int[] not null default '{0,2,4}',      -- 0 = Monday … 6 = Sunday
  session_length  int  not null default 45,              -- minutes
  equipment       equipment_level not null default 'full',
  injuries        text[] not null default '{}',
  experience      int  not null default 1 check (experience between 1 and 3),
  tier            subscription_tier not null default 'basic',
  coach_id        uuid references coaches(id) on delete set null,
  onboarded_at    timestamptz,
  last_active_at  timestamptz default now(),
  created_at      timestamptz not null default now()
);
create index profiles_coach_idx on profiles(coach_id);

-- ---------- notification preferences ----------
create table notification_prefs (
  user_id  uuid primary key references profiles(id) on delete cascade,
  workout  boolean not null default true,
  goals    boolean not null default true,
  program  boolean not null default true,
  summary  boolean not null default true,
  recovery boolean not null default true
);

-- ---------- exercise library (global, read-only for clients) ----------
create table exercises (
  id            text primary key,
  name          text not null,
  pattern       text not null,
  muscles       text[] not null default '{}',
  equipment     text[] not null default '{}',
  level         int not null default 1 check (level between 1 and 3),
  avoid         text[] not null default '{}',   -- injury ids this exercise loads
  cues          text[] not null default '{}',
  progression_id text references exercises(id),
  regression_id  text references exercises(id),
  video_url     text,
  is_time_based boolean not null default false,
  is_unilateral boolean not null default false
);
create index exercises_pattern_idx on exercises(pattern);

-- ---------- generated weekly programs ----------
create table programs (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references profiles(id) on delete cascade,
  week_num   int  not null,
  week_start date not null,
  deload     boolean not null default false,
  note       text,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);
create index programs_user_idx on programs(user_id, week_start desc);

create table sessions (
  id             uuid primary key default uuid_generate_v4(),
  program_id     uuid not null references programs(id) on delete cascade,
  user_id        uuid not null references profiles(id) on delete cascade,
  day_of_week    int  not null check (day_of_week between 0 and 6),
  position       int  not null default 0,
  kind           session_kind not null,
  title          text not null,
  template_key   text,                 -- gym: fullA / lower / upper …
  run_type       text,                 -- run: easy / tempo / intervals / long / recovery
  target_distance text,
  structure      jsonb not null default '[]'::jsonb,  -- run: array of instruction strings
  status         session_status not null default 'planned',
  created_at     timestamptz not null default now()
);
create index sessions_user_idx on sessions(user_id, day_of_week);

create table session_exercises (
  id           uuid primary key default uuid_generate_v4(),
  session_id   uuid not null references sessions(id) on delete cascade,
  exercise_id  text not null references exercises(id),
  position     int  not null default 0,
  sets         int  not null default 3,
  reps         text not null default '10',
  rest_seconds int  not null default 60
);
create index session_exercises_session_idx on session_exercises(session_id, position);

-- ---------- what actually happened ----------
create table workout_logs (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references profiles(id) on delete cascade,
  session_id   uuid references sessions(id) on delete set null,
  kind         session_kind not null,
  title        text not null,
  performed_at timestamptz not null default now(),
  rpe          int check (rpe between 0 and 10),
  fatigue      int check (fatigue between 0 and 10),
  pain         int check (pain between 0 and 10),
  note         text,
  -- run only
  run_type     text,
  distance_km  numeric(6,2),
  duration_min numeric(7,2),
  splits       jsonb not null default '[]'::jsonb
);
create index workout_logs_user_idx on workout_logs(user_id, performed_at desc);

create table set_logs (
  id          uuid primary key default uuid_generate_v4(),
  log_id      uuid not null references workout_logs(id) on delete cascade,
  exercise_id text not null references exercises(id),
  set_number  int  not null,
  weight_kg   numeric(6,2),
  reps        int,
  completed   boolean not null default true
);
create index set_logs_log_idx on set_logs(log_id);
create index set_logs_exercise_idx on set_logs(exercise_id);

create table personal_bests (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references profiles(id) on delete cascade,
  exercise_id  text references exercises(id),
  metric       text not null,          -- 'lift' | 'run_5k' | 'run_10k'
  weight_kg    numeric(6,2),
  reps         int,
  e1rm         numeric(6,2),
  duration_min numeric(7,2),
  achieved_at  timestamptz not null default now(),
  unique (user_id, exercise_id, metric)
);

-- ---------- coach ⇄ client ----------
create table messages (
  id             uuid primary key default uuid_generate_v4(),
  user_id        uuid not null references profiles(id) on delete cascade,
  coach_id       uuid references coaches(id) on delete set null,
  sender         message_sender not null,
  body           text not null,
  attachment_url  text,
  attachment_type text,
  read_by_client boolean not null default false,
  read_by_coach  boolean not null default false,
  created_at     timestamptz not null default now()
);
create index messages_user_idx on messages(user_id, created_at);

-- form photo/video attached to a specific exercise in a session (Coaching tier)
create table form_media (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references profiles(id) on delete cascade,
  session_id    uuid references sessions(id) on delete set null,
  exercise_id   text not null references exercises(id),
  media_type    text not null default 'video',   -- 'video' | 'photo'
  storage_path  text not null,
  coach_feedback text,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index form_media_user_idx on form_media(user_id, created_at desc);

-- one Zoom call per client per week (Coaching tier)
create table coach_calls (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references profiles(id) on delete cascade,
  coach_id     uuid references coaches(id) on delete set null,
  week_start   date not null,
  scheduled_for timestamptz not null,
  zoom_url     text,
  status       call_status not null default 'booked',
  created_at   timestamptz not null default now()
);
-- enforces "one call per week" for booked calls
create unique index coach_calls_one_per_week
  on coach_calls(user_id, week_start) where status = 'booked';

create table flags (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references profiles(id) on delete cascade,
  type       flag_type not null,
  body       text not null,
  resolved   boolean not null default false,
  created_at timestamptz not null default now()
);
create index flags_user_idx on flags(user_id) where resolved = false;

create table coach_notes (
  user_id    uuid primary key references profiles(id) on delete cascade,
  coach_id   uuid references coaches(id) on delete cascade,
  body       text not null default '',
  updated_at timestamptz not null default now()
);

-- ---------- helper: is the caller the coach of this client? ----------
create or replace function is_coach_of(client uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = client and p.coach_id = auth.uid());
$$;

create or replace function is_coach()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from coaches c where c.id = auth.uid());
$$;

-- ---------- auto-create a profile row on signup ----------
create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  insert into public.notification_prefs (user_id) values (new.id) on conflict do nothing;
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
