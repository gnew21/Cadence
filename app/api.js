/* ============================================================
 * CADENCE — data layer
 *
 * The UI always reads from the in-memory `DB` object in store.js.
 * This file is the only place that knows whether that object came
 * from Supabase or from the built-in demo seed.
 *
 *   API.mode === 'demo'      → everything in memory, no backend
 *   API.mode === 'supabase'  → hydrate from Postgres, write through
 *
 * Every write is fire-and-forget against Supabase and applied to the
 * in-memory object immediately, so the UI never waits on the network.
 * ============================================================ */

const API = {
  mode: 'demo',
  sb: null,            // supabase client, set by app/supabase-client.js
  session: null,       // auth session
  role: 'client',      // 'client' | 'coach'
  coachId: null,

  configured(){
    const c = window.CADENCE_CONFIG || {};
    return !!(c.SUPABASE_URL && c.SUPABASE_ANON_KEY);
  },

  /* ---------- auth ---------- */
  async signIn(email, password){
    const {data, error} = await API.sb.auth.signInWithPassword({email, password});
    if(error) throw error;
    API.session = data.session;
    return data.user;
  },
  async signUp(email, password, name){
    const {data, error} = await API.sb.auth.signUp({email, password, options:{data:{name}}});
    if(error) throw error;
    API.session = data.session;
    return data.user;
  },
  async signOut(){ await API.sb.auth.signOut(); API.session = null; location.reload(); },

  /* ---------- hydrate ---------- */
  async loadExercises(){
    const {data, error} = await API.sb.from('exercises').select('*');
    if(error || !data || !data.length) return;         // fall back to the bundled library
    EXDB.length = 0;
    data.forEach(r => EXDB.push({
      id:r.id, name:r.name, pattern:r.pattern, muscles:r.muscles, equip:r.equipment,
      level:r.level, avoid:r.avoid, cues:r.cues, prog:r.progression_id, reg:r.regression_id,
      time:r.is_time_based, uni:r.is_unilateral, video:r.video_url,
    }));
  },

  /** Pull one client (and everything hanging off them) into the in-memory shape. */
  async loadClient(profileRow){
    const uid = profileRow.id;
    const [logsR, msgsR, callsR, mediaR, flagsR, prefsR, progR, exPrefR, intR] = await Promise.all([
      API.sb.from('workout_logs').select('*, set_logs(*)').eq('user_id', uid).order('performed_at'),
      API.sb.from('messages').select('*').eq('user_id', uid).order('created_at'),
      API.sb.from('coach_calls').select('*').eq('user_id', uid).neq('status','cancelled'),
      API.sb.from('form_media').select('*').eq('user_id', uid).order('created_at', {ascending:false}),
      API.sb.from('flags').select('*').eq('user_id', uid).eq('resolved', false),
      API.sb.from('notification_prefs').select('*').eq('user_id', uid).maybeSingle(),
      API.sb.from('programs').select('*, sessions(*, session_exercises(*))').eq('user_id', uid)
        .order('week_start', {ascending:false}).limit(1).maybeSingle(),
      API.sb.from('exercise_preferences').select('*').eq('user_id', uid),
      API.sb.from('integrations').select('*').eq('user_id', uid),
    ]);

    const u = {
      id: uid, remote: true,
      profile: mkProfile({
        name: profileRow.name, age: profileRow.age, goal: profileRow.goal, focus: profileRow.focus,
        days: profileRow.training_days, sessionLength: profileRow.session_length,
        equip: profileRow.equipment, injuries: profileRow.injuries,
        experience: profileRow.experience, tier: profileRow.tier,
      }),
      weekNum: progR.data ? progR.data.week_num : 1,
      simDay: (new Date().getDay() + 6) % 7,
      logs: [], msgs: [], pbs: {}, flags: [], calls: [], formMedia: [],
      joined: profileRow.created_at ? timeAgo(profileRow.created_at) : 'recently',
      lastActive: profileRow.last_active_at ? timeAgo(profileRow.last_active_at) : 'Today',
      notifications: prefsR.data
        ? {workout:prefsR.data.workout, goals:prefsR.data.goals, program:prefsR.data.program,
           summary:prefsR.data.summary, recovery:prefsR.data.recovery}
        : {workout:true, goals:true, program:true, summary:true, recovery:true},
      checkinDue: false, test: false,
      prefs: {removed: [], swaps: []},
      integrations: (intR.data || []).map(r => r.provider),
    };
    (exPrefR.data || []).forEach(p => {
      const row = {exId:p.exercise_id, toId:p.replacement_id, reason:p.reason, note:p.note, date:p.created_at};
      (p.action === 'removed' ? u.prefs.removed : u.prefs.swaps).push(row);
    });

    (logsR.data || []).forEach(l => {
      if(l.kind === 'gym'){
        const byEx = {};
        (l.set_logs || []).sort((a,b)=>a.set_number-b.set_number).forEach(s => {
          (byEx[s.exercise_id] = byEx[s.exercise_id] || []).push({w:+s.weight_kg||0, r:s.reps, done:s.completed});
        });
        u.logs.push({kind:'gym', id:l.id, date:l.performed_at, title:l.title, rpe:l.rpe, fatigue:l.fatigue,
          pain:l.pain, note:l.note, entries: Object.entries(byEx).map(([exId, sets]) => ({exId, sets}))});
      } else {
        u.logs.push({kind:'run', id:l.id, date:l.performed_at, title:l.title, runType:l.run_type,
          distKm:+l.distance_km||0, timeMin:+l.duration_min||0, splits:l.splits||[],
          rpe:l.rpe, fatigue:l.fatigue, pain:l.pain, note:l.note});
      }
    });

    (msgsR.data || []).forEach(m => u.msgs.push({
      id:m.id, from:m.sender, text:m.body, time:shortTime(m.created_at),
      seenByClient:m.read_by_client, seenByCoach:m.read_by_coach}));

    (callsR.data || []).forEach(c => {
      const d = new Date(c.scheduled_for);
      u.calls.push({id:c.id, weekOf:c.week_start, day:(d.getDay()+6)%7,
        time:d.toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}).toLowerCase(),
        status:c.status, zoom:c.zoom_url});
    });

    (mediaR.data || []).forEach(m => u.formMedia.push({id:m.id, exId:m.exercise_id, type:m.media_type,
      name:m.storage_path.split('/').pop(), session:'Session', time:shortTime(m.created_at),
      reviewed:!!m.reviewed_at, feedback:m.coach_feedback}));

    (flagsR.data || []).forEach(f => u.flags.push({id:f.id, type:f.type, text:f.body, time:shortTime(f.created_at)}));

    // program: use the stored one if this week's exists, otherwise generate and save
    const thisMonday = mondayISO();
    if(progR.data && progR.data.week_start === thisMonday){
      u.planRow = progR.data;
      u.plan = {
        week: progR.data.week_num, deload: progR.data.deload, note: progR.data.note,
        sessions: (progR.data.sessions || []).sort((a,b)=>a.day_of_week-b.day_of_week).map(s => ({
          id:s.id, day:s.day_of_week, kind:s.kind, title:s.title, template:s.template_key,
          runType:s.run_type, dist:s.target_distance, struct:s.structure || [],
          done:s.status==='completed', missed:s.status==='missed',
          exercises:(s.session_exercises || []).sort((a,b)=>a.position-b.position)
            .map(e => ({exId:e.exercise_id, sets:e.sets, reps:e.reps, rest:e.rest_seconds})),
        })),
      };
    } else {
      u.plan = generateWeek(u.profile, u.weekNum, u.prefs);
      await API.saveProgram(u);
    }

    u.logs.forEach(l => updatePBs(u, l));
    return u;
  },

  /** Called after sign-in. Decides client vs coach and fills DB. */
  async bootstrap(){
    const {data:{session}} = await API.sb.auth.getSession();
    if(!session) return false;
    API.session = session;
    await API.loadExercises();

    const {data: coach} = await API.sb.from('coaches').select('*').eq('id', session.user.id).maybeSingle();
    if(coach){
      API.role = 'coach'; API.coachId = coach.id;
      const {data: clients} = await API.sb.from('profiles').select('*').eq('coach_id', coach.id).order('name');
      DB.users = [];
      for(const p of (clients || [])) DB.users.push(await API.loadClient(p));
      DB.activeUserId = DB.users[0] ? DB.users[0].id : null;
      const {data: notes} = await API.sb.from('coach_notes').select('*').eq('coach_id', coach.id);
      (notes || []).forEach(n => DB.coachNotes[n.user_id] = n.body);
    } else {
      API.role = 'client';
      const {data: p} = await API.sb.from('profiles').select('*').eq('id', session.user.id).single();
      DB.users = [await API.loadClient(p)];
      DB.activeUserId = p.id;
      API.coachId = p.coach_id;
    }
    API.subscribeMessages();
    return true;
  },

  /** Live chat both ways. */
  subscribeMessages(){
    API.sb.channel('cadence-messages')
      .on('postgres_changes', {event:'INSERT', schema:'public', table:'messages'}, payload => {
        const m = payload.new;
        const u = DB.users.find(x => x.id === m.user_id);
        if(!u || u.msgs.some(x => x.id === m.id)) return;
        u.msgs.push({id:m.id, from:m.sender, text:m.body, time:shortTime(m.created_at),
          seenByClient:m.read_by_client, seenByCoach:m.read_by_coach});
        (window.ROLE === 'coach' ? renderCoach : renderClient)();
      })
      .subscribe();
  },

  /* ---------- writes ---------- */
  async saveProgram(u){
    if(API.mode !== 'supabase') return;
    const week_start = mondayISO();
    await API.sb.from('programs').delete().eq('user_id', u.id).eq('week_start', week_start);
    const {data: prog, error} = await API.sb.from('programs').insert({
      user_id:u.id, week_num:u.weekNum, week_start, deload:u.plan.deload, note:u.plan.note,
    }).select().single();
    if(error) return console.warn('saveProgram', error);
    for(const [i, s] of u.plan.sessions.entries()){
      const {data: sess} = await API.sb.from('sessions').insert({
        program_id:prog.id, user_id:u.id, day_of_week:s.day, position:i, kind:s.kind, title:s.title,
        template_key:s.template || null, run_type:s.runType || null,
        target_distance:s.dist || null, structure:s.struct || [],
        status: s.done ? 'completed' : s.missed ? 'missed' : 'planned',
      }).select().single();
      if(!sess) continue;
      s.id = sess.id;
      if(s.kind === 'gym' && s.exercises.length)
        await API.sb.from('session_exercises').insert(s.exercises.map((e,k)=>({
          session_id:sess.id, exercise_id:e.exId, position:k, sets:e.sets, reps:String(e.reps), rest_seconds:e.rest})));
    }
  },

  async saveProfile(u){
    if(API.mode !== 'supabase') return;
    const P = u.profile;
    await API.sb.from('profiles').update({
      name:P.name, age:P.age ? +P.age : null, goal:P.goal, focus:P.focus, training_days:P.days,
      session_length:P.sessionLength, equipment:P.equip, injuries:P.injuries,
      experience:P.experience, tier:P.tier, last_active_at:new Date().toISOString(),
    }).eq('id', u.id);
  },

  async saveNotifications(u){
    if(API.mode !== 'supabase') return;
    await API.sb.from('notification_prefs').upsert({user_id:u.id, ...u.notifications});
  },

  async saveLog(u, log, sessionId){
    if(API.mode !== 'supabase') return;
    const base = {user_id:u.id, session_id:sessionId || null, kind:log.kind, title:log.title,
      performed_at:log.date, rpe:log.rpe, fatigue:log.fatigue, pain:log.pain, note:log.note || null};
    if(log.kind === 'run') Object.assign(base, {run_type:log.runType, distance_km:log.distKm,
      duration_min:log.timeMin, splits:log.splits || []});
    const {data, error} = await API.sb.from('workout_logs').insert(base).select().single();
    if(error) return console.warn('saveLog', error);
    log.id = data.id;
    if(log.kind === 'gym'){
      const rows = [];
      log.entries.forEach(en => en.sets.forEach((s, i) => rows.push({
        log_id:data.id, exercise_id:en.exId, set_number:i+1,
        weight_kg:s.w || null, reps:s.r || null, completed:!!s.done})));
      if(rows.length) await API.sb.from('set_logs').insert(rows);
    }
    if(sessionId) await API.sb.from('sessions').update({status:'completed'}).eq('id', sessionId);
    await API.savePBs(u);
  },

  async savePBs(u){
    if(API.mode !== 'supabase') return;
    const rows = Object.entries(u.pbs).map(([k, p]) => k === 'run5k'
      ? {user_id:u.id, exercise_id:null, metric:'run_5k', duration_min:p.timeMin, achieved_at:p.date}
      : {user_id:u.id, exercise_id:k, metric:'lift', weight_kg:p.w, reps:p.r, e1rm:p.e1rm, achieved_at:p.date});
    if(rows.length) await API.sb.from('personal_bests').upsert(rows, {onConflict:'user_id,exercise_id,metric'});
  },

  async sendMessage(u, from, text){
    if(API.mode !== 'supabase') return;
    await API.sb.from('messages').insert({user_id:u.id, coach_id:API.coachId, sender:from, body:text,
      read_by_client: from === 'client', read_by_coach: from === 'coach'});
  },

  async markRead(u, who){
    if(API.mode !== 'supabase') return;
    const col = who === 'client' ? 'read_by_client' : 'read_by_coach';
    await API.sb.from('messages').update({[col]:true}).eq('user_id', u.id).eq(col, false);
  },

  async bookCall(u, call){
    if(API.mode !== 'supabase') return;
    await API.sb.from('coach_calls').update({status:'cancelled'})
      .eq('user_id', u.id).eq('week_start', call.weekOf).eq('status','booked');
    const monday = new Date(call.weekOf + 'T00:00:00');
    const when = new Date(monday); when.setDate(when.getDate() + call.day);
    const [h, mm] = call.time.replace(/\s?(am|pm)/, '').split(':').map(Number);
    when.setHours(call.time.includes('pm') && h !== 12 ? h + 12 : h, mm || 0, 0, 0);
    const {data} = await API.sb.from('coach_calls').insert({user_id:u.id, coach_id:API.coachId,
      week_start:call.weekOf, scheduled_for:when.toISOString(), zoom_url:call.zoom, status:'booked'})
      .select().single();
    if(data) call.id = data.id;
  },

  async cancelCall(u, weekOf){
    if(API.mode !== 'supabase') return;
    await API.sb.from('coach_calls').update({status:'cancelled'})
      .eq('user_id', u.id).eq('week_start', weekOf).eq('status','booked');
  },

  /** Uploads the real file when given one; falls back to a placeholder path in demo. */
  async uploadFormMedia(u, exId, file, sessionId){
    if(API.mode !== 'supabase') return null;
    const ext = file ? file.name.split('.').pop() : 'mp4';
    const path = `${u.id}/${Date.now()}-${exId}.${ext}`;
    if(file){
      const {error} = await API.sb.storage.from('form-media').upload(path, file);
      if(error) return console.warn('upload', error), null;
    }
    const {data} = await API.sb.from('form_media').insert({user_id:u.id, session_id:sessionId || null,
      exercise_id:exId, media_type: file && file.type.startsWith('image') ? 'photo' : 'video',
      storage_path:path}).select().single();
    return data;
  },

  async reviewFormMedia(id, feedback){
    if(API.mode !== 'supabase') return;
    await API.sb.from('form_media').update({coach_feedback:feedback, reviewed_at:new Date().toISOString()}).eq('id', id);
  },

  async addFlag(u, type, body){
    if(API.mode !== 'supabase') return;
    await API.sb.from('flags').insert({user_id:u.id, type, body});
  },
  async resolveFlags(u){
    if(API.mode !== 'supabase') return;
    await API.sb.from('flags').update({resolved:true}).eq('user_id', u.id).eq('resolved', false);
  },
  async savePreference(u, exId, action, reason, note, replacementId){
    if(API.mode !== 'supabase') return;
    await API.sb.from('exercise_preferences').upsert({user_id:u.id, exercise_id:exId, action,
      reason, note:note || null, replacement_id:replacementId || null}, {onConflict:'user_id,exercise_id'});
  },
  async deletePreference(u, exId){
    if(API.mode !== 'supabase') return;
    await API.sb.from('exercise_preferences').delete().eq('user_id', u.id).eq('exercise_id', exId);
  },
  async setIntegration(u, provider, connected){
    if(API.mode !== 'supabase') return;
    connected
      ? await API.sb.from('integrations').upsert({user_id:u.id, provider, connected_at:new Date().toISOString()})
      : await API.sb.from('integrations').delete().eq('user_id', u.id).eq('provider', provider);
  },
  async setGroupMembership(u, groupId, joined){
    if(API.mode !== 'supabase') return;
    joined
      ? await API.sb.from('group_members').upsert({user_id:u.id, group_id:groupId})
      : await API.sb.from('group_members').delete().eq('user_id', u.id).eq('group_id', groupId);
  },
  async saveCoachNote(uid, body){
    if(API.mode !== 'supabase') return;
    await API.sb.from('coach_notes').upsert({user_id:uid, coach_id:API.coachId, body,
      updated_at:new Date().toISOString()});
  },
};

/* ---------- small helpers shared by the layer ---------- */
function mondayISO(d = new Date()){
  const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(0,0,0,0);
  return x.toISOString().slice(0, 10);
}
function shortTime(ts){
  const d = new Date(ts), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const t = d.toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}).toLowerCase();
  return sameDay ? `Today ${t}` : `${DAYNAMES[(d.getDay()+6)%7]} ${t}`;
}
function timeAgo(ts){
  const days = Math.floor((Date.now() - new Date(ts)) / 864e5);
  if(days < 1) return 'today';
  if(days < 7) return days + ' days ago';
  const w = Math.floor(days / 7);
  return w + (w === 1 ? ' week ago' : ' weeks ago');
}
