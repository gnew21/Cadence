-- ============================================================
-- Cadence — row level security
-- Rule of thumb: a client sees only their own rows; a coach sees
-- the rows of clients whose profiles.coach_id = the coach's id.
-- ============================================================

alter table profiles           enable row level security;
alter table notification_prefs enable row level security;
alter table coaches            enable row level security;
alter table exercises          enable row level security;
alter table programs           enable row level security;
alter table sessions           enable row level security;
alter table session_exercises  enable row level security;
alter table workout_logs       enable row level security;
alter table set_logs           enable row level security;
alter table personal_bests     enable row level security;
alter table messages           enable row level security;
alter table form_media         enable row level security;
alter table coach_calls        enable row level security;
alter table flags              enable row level security;
alter table coach_notes        enable row level security;

-- ---------- exercises: readable by every signed-in user ----------
create policy exercises_read on exercises
  for select to authenticated using (true);

-- ---------- coaches ----------
create policy coaches_read on coaches
  for select to authenticated using (true);
create policy coaches_self_write on coaches
  for update to authenticated using (id = auth.uid());

-- ---------- profiles ----------
create policy profiles_self on profiles
  for select to authenticated using (id = auth.uid() or coach_id = auth.uid());
create policy profiles_self_update on profiles
  for update to authenticated using (id = auth.uid() or coach_id = auth.uid());
create policy profiles_self_insert on profiles
  for insert to authenticated with check (id = auth.uid());

create policy prefs_owner on notification_prefs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- generic owner-or-coach policy for the client data tables ----------
create policy programs_access on programs
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

create policy sessions_access on sessions
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

create policy session_exercises_access on session_exercises
  for all to authenticated
  using (exists (select 1 from sessions s where s.id = session_id
                 and (s.user_id = auth.uid() or is_coach_of(s.user_id))))
  with check (exists (select 1 from sessions s where s.id = session_id
                 and (s.user_id = auth.uid() or is_coach_of(s.user_id))));

create policy workout_logs_access on workout_logs
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

create policy set_logs_access on set_logs
  for all to authenticated
  using (exists (select 1 from workout_logs w where w.id = log_id
                 and (w.user_id = auth.uid() or is_coach_of(w.user_id))))
  with check (exists (select 1 from workout_logs w where w.id = log_id
                 and (w.user_id = auth.uid() or is_coach_of(w.user_id))));

create policy personal_bests_access on personal_bests
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

create policy messages_access on messages
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

create policy form_media_access on form_media
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

create policy coach_calls_access on coach_calls
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

create policy flags_access on flags
  for all to authenticated
  using (user_id = auth.uid() or is_coach_of(user_id))
  with check (user_id = auth.uid() or is_coach_of(user_id));

-- coach notes are private to the coach
create policy coach_notes_coach_only on coach_notes
  for all to authenticated
  using (coach_id = auth.uid())
  with check (coach_id = auth.uid());

-- ---------- storage bucket for form videos ----------
insert into storage.buckets (id, name, public)
values ('form-media', 'form-media', false)
on conflict (id) do nothing;

create policy "form media upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'form-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "form media read" on storage.objects
  for select to authenticated
  using (bucket_id = 'form-media' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or is_coach_of(((storage.foldername(name))[1])::uuid)
  ));

-- realtime for the chat
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table flags;
