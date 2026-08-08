/* ============ CADENCE — shared state (client app ⇄ coach portal) ============ */

function mkProfile(o){ return Object.assign({
  name:'', age:'', goal:'tone', focus:'hybrid', days:[0,2,4], sessionLength:45,
  equip:'full', injuries:[], experience:1, tier:'personal', gymAccess:true,
}, o); }

/* Seed a user with generated history so charts & coach views have real data */
function seedHistory(user, weeks, opts){
  const now = new Date();
  for(let w = weeks; w >= 1; w--){
    const done = opts.consistency[weeks - w] ?? user.profile.days.length;
    for(let i = 0; i < done; i++){
      const dayOffset = w*7 - i*2 - 1;
      const date = new Date(now - dayOffset*864e5);
      if(opts.runEvery && i === done-1 && w % opts.runEvery === 0){
        const t = opts.runBase - (weeks - w) * opts.runImprove;
        user.logs.push({kind:'run', date:date.toISOString(), runType:'tempo', title:'5k Time Trial',
          distKm:5, timeMin:+t.toFixed(1), rpe:8, pain:0, fatigue:3});
      } else {
        const entries = opts.lifts.map(L => {
          const w0 = L.start + (weeks - w) * L.inc + (i%2 ? 0 : L.inc/2);
          return {exId:L.exId, sets:[1,2,3].map(()=>({w:+w0.toFixed(1), r:L.reps, done:true}))};
        });
        user.logs.push({kind:'gym', date:date.toISOString(), title:i%2?'Upper Body':'Lower Body',
          entries, rpe:6 + (i%3), pain:0, fatigue:2 + (i%3)});
      }
    }
  }
}

function mkUser(id, profile, opts){
  const u = {
    id, profile: mkProfile(profile),
    plan: null, weekNum: opts.weekNum || 1, simDay: opts.simDay ?? 2,
    logs: [], msgs: [], pbs: {}, joined: opts.joined || '6 weeks ago',
    lastActive: opts.lastActive || 'Today',
    notifications: {workout:true, goals:true, program:true, summary:true, recovery:true},
    checkinDue: opts.checkinDue || false, flags: [], calls: [], formMedia: [], test: !!opts.test,
    prefs: {removed: [], swaps: []},
    integrations: opts.integrations || [],
  };
  u.plan = generateWeek(u.profile, u.weekNum, u.prefs);
  if(opts.history) seedHistory(u, opts.history.weeks, opts.history);
  (opts.msgs||[]).forEach(m => u.msgs.push(m));
  if(opts.doneToday !== undefined){
    u.plan.sessions.forEach(s => { if(s.day < u.simDay) s.done = true; });
  }
  return u;
}

const DB = { users: [], activeUserId: null, coachNotes: {}, community: null };

/* One full logged week for a test user: every planned day of LAST week, logged. */
function seedOneWeek(u, lifts, runs){
  const today = new Date();
  const mondayThisWeek = new Date(today - ((today.getDay()+6)%7)*864e5);
  const days = u.profile.days;
  let runIdx = 0;
  days.forEach((d, i) => {
    const date = new Date(mondayThisWeek - 7*864e5 + d*864e5 + 18*36e5);
    const s = u.plan.sessions[i];
    const isRun = s && s.kind === 'run';
    if(isRun && runs){
      const r = runs[runIdx++ % runs.length];
      u.logs.push({kind:'run', date:date.toISOString(), title:s.title, runType:s.runType,
        distKm:r.km, timeMin:r.min, splits:r.splits||[], rpe:r.rpe, fatigue:r.fatigue ?? 3, pain:0, note:r.note||''});
    } else {
      const entries = (s && s.kind==='gym' ? s.exercises : []).map((e, k) => {
        // exercises outside the seeded map: bodyweight moves log 0, everything else a light default
        const known = lifts.find(x => x.exId === e.exId);
        const E = ex(e.exId);
        const fallback = (E && E.equip.length === 1 && E.equip[0] === 'bw') ? 0 : 8;
        const L = known || {start: fallback, inc: 0};
        const w = +(L.start + (i % 2) * (L.inc || 0)).toFixed(1);
        const reps = parseInt(e.reps) || 10;
        return {exId: e.exId, sets: Array.from({length:e.sets}, () => ({w, r:reps, done:true}))};
      });
      u.logs.push({kind:'gym', date:date.toISOString(), title:(s&&s.title)||'Session',
        entries, rpe:6 + (i%3), fatigue:2 + (i%3), pain:0, note:''});
    }
  });
}

function seedDB(){
  DB.users = [
    mkUser('mia', {name:'Mia', age:22, goal:'balance', focus:'hybrid', days:[0,1,3,5], sessionLength:60,
      equip:'full', injuries:[], experience:2, tier:'personal'},
      { weekNum:6, joined:'6 weeks ago', lastActive:'Today', doneToday:true, simDay:3,
        history:{weeks:6, consistency:[3,4,4,3,4,4], runEvery:2, runBase:33.5, runImprove:0.45,
          lifts:[
            {exId:'back_squat', start:30, inc:2.5, reps:8},
            {exId:'hip_thrust', start:40, inc:5, reps:10},
            {exId:'db_bench', start:10, inc:1, reps:10},
            {exId:'lat_pulldown', start:25, inc:2.5, reps:10},
          ]},
        msgs:[
          {from:'client', text:'Hey! Squats felt heavy this week — is it okay to stay at the same weight?', time:'Tue 6:12 pm'},
          {from:'coach', text:'Totally fine, Mia. Hold 40kg for one more week and focus on depth — progress isn’t linear! 💜', time:'Tue 7:03 pm'},
        ]}),
    mkUser('sophie', {name:'Sophie', age:17, goal:'tone', focus:'gym', days:[1,3], sessionLength:45,
      equip:'basic', injuries:['knee'], experience:1, tier:'basic'},
      { weekNum:2, joined:'2 weeks ago', lastActive:'Yesterday',
        history:{weeks:2, consistency:[2,2],
          lifts:[
            {exId:'goblet_squat', start:8, inc:1, reps:10},
            {exId:'db_row', start:7, inc:1, reps:10},
            {exId:'glute_bridge', start:0, inc:0, reps:12},
          ]},
        msgs:[]}),
    mkUser('jess', {name:'Jess', age:24, goal:'runfast', focus:'run', days:[0,2,3,5,6], sessionLength:45,
      equip:'full', injuries:['ankle'], experience:3, tier:'coaching'},
      { weekNum:9, joined:'9 weeks ago', lastActive:'2 hours ago', checkinDue:true,
        history:{weeks:8, consistency:[4,5,5,4,5,3,5,5], runEvery:2, runBase:26.8, runImprove:0.25,
          lifts:[{exId:'rdl_db', start:16, inc:1, reps:10}]},
        msgs:[
          {from:'client', text:'Felt a niggle in my left ankle on yesterday’s intervals. Not painful today but wanted to flag it.', time:'Today 7:40 am'},
        ]}),
  ];
  // Jess pain flag for coach dashboard
  DB.users[2].flags.push({type:'pain', text:'Reported ankle niggle after intervals', time:'Today 7:40 am'});

  /* ---- Three tier test accounts, one per subscription, each with a full logged week ---- */
  const t1 = mkUser('test_basic', {name:'Tess', age:19, goal:'tone', focus:'gym', days:[0,2,4], sessionLength:45,
    equip:'basic', injuries:[], experience:1, tier:'basic'},
    {weekNum:2, joined:'2 weeks ago', lastActive:'Today', simDay:0, test:true});
  seedOneWeek(t1, [{exId:'goblet_squat', start:10, inc:2},{exId:'rdl_db', start:12, inc:2},{exId:'db_bench', start:8, inc:1},
    {exId:'db_row', start:9, inc:1},{exId:'db_ohp', start:6, inc:1},{exId:'split_squat', start:6, inc:2},{exId:'plank', start:0, inc:0}]);

  const t2 = mkUser('test_personal', {name:'Priya', age:23, goal:'balance', focus:'hybrid', days:[0,2,4,6], sessionLength:60,
    equip:'full', injuries:[], experience:2, tier:'personal'},
    {weekNum:3, joined:'3 weeks ago', lastActive:'Today', simDay:0, test:true,
     msgs:[{from:'client', text:'Loving the hybrid split — is 4 days sustainable long term?', time:'Mon 8:15 pm'},
           {from:'coach', text:'Absolutely. Four days with one long run is the sweet spot for most people. Keep the easy runs genuinely easy. 💜', time:'Mon 9:02 pm'}]});
  seedOneWeek(t2, [{exId:'back_squat', start:35, inc:2.5},{exId:'rdl_bb', start:40, inc:5},{exId:'db_bench', start:12, inc:1},
    {exId:'bb_row', start:30, inc:2.5},{exId:'lat_pulldown', start:28, inc:2.5},{exId:'hip_thrust', start:45, inc:5},
    {exId:'rfe_split_squat', start:10, inc:2},{exId:'db_ohp', start:8, inc:1},{exId:'plank_reach', start:0, inc:0},
    {exId:'hip_abduction', start:20, inc:5},{exId:'calf_raise', start:15, inc:2.5}],
    [{km:5.1, min:31.2, rpe:5, note:'Easy and steady'},{km:8.2, min:52.4, rpe:6, note:'Long run felt great'}]);

  const t3 = mkUser('test_coaching', {name:'Amara', age:25, goal:'runfast', focus:'run', days:[0,2,3,5,6], sessionLength:45,
    equip:'full', injuries:[], experience:3, tier:'coaching'},
    {weekNum:4, joined:'4 weeks ago', lastActive:'Today', simDay:0, test:true, checkinDue:true,
     msgs:[{from:'client', text:'Intervals are getting easier — can we push the pace next week?', time:'Tue 7:20 am'},
           {from:'coach', text:'Love it. I\'ll drop the target 5s/km and we can talk it through on the call. 🔥', time:'Tue 8:05 am'}]});
  seedOneWeek(t3, [{exId:'rdl_db', start:18, inc:2}],
    [{km:6.0, min:34.8, rpe:4, note:'Easy'},
     {km:4.2, min:22.1, rpe:9, note:'8×400m — all under target', splits:[{min:1.52,km:0.4},{min:1.50,km:0.4},{min:1.51,km:0.4},{min:1.49,km:0.4},{min:1.50,km:0.4},{min:1.48,km:0.4},{min:1.47,km:0.4},{min:1.45,km:0.4}]},
     {km:2.1, min:13.4, rpe:3, note:'Recovery jog'},
     {km:5.0, min:26.4, rpe:8, note:'Tempo — new 5k best'},
     {km:10.3, min:63.0, rpe:6, note:'Long run'}]);
  t3.calls = [];
  t3.formMedia = [{exId:'rdl_db', type:'video', name:'rdl-set2.mp4', session:'Strength Session', time:'Tue 6:40 pm', reviewed:false}];
  t3.flags.push({type:'video', text:'1 form clip awaiting review — Dumbbell Romanian Deadlift', time:'Tue 6:40 pm'});

  // give the paid tiers a connected device and one prior swap, so the features have state
  t2.integrations = ['strava'];
  t3.integrations = ['garmin', 'apple'];
  t2.prefs.swaps.push({exId:'bb_row', toId:'seated_row', reason:'equipment',
    note:'Bar area was rammed at 6pm', date:new Date(Date.now()-3*864e5).toISOString()});
  t3.prefs.removed.push({exId:'kb_swing', reason:'pain', note:'Lower back pinches at the top',
    date:new Date(Date.now()-5*864e5).toISOString()});
  t3.flags.push({type:'note', text:'Removed Kettlebell Swing — it causes pain', time:'5 days ago'});

  DB.users.push(t1, t2, t3);
  DB.activeUserId = 'test_personal';
  // compute PBs from history
  DB.users.forEach(u => u.logs.forEach(l => updatePBs(u, l)));
  seedCommunity();
}

function updatePBs(u, log){
  if(log.kind === 'gym'){
    log.entries.forEach(en => {
      const top = Math.max(...en.sets.filter(s=>s.done).map(s => s.w||0), 0);
      if(top > 0){
        const reps = en.sets.find(s => (s.w||0) === top)?.r || 8;
        const est = e1rm(top, +reps || 8);
        if(!u.pbs[en.exId] || est > u.pbs[en.exId].e1rm)
          u.pbs[en.exId] = {w: top, r: reps, e1rm: est, date: log.date};
      }
    });
  } else if(log.kind === 'run' && log.distKm >= 4.8 && log.distKm <= 5.6 && log.timeMin){
    if(!u.pbs.run5k || log.timeMin < u.pbs.run5k.timeMin)
      u.pbs.run5k = {timeMin: log.timeMin, date: log.date};
  }
}

const activeUser = () => DB.users.find(u => u.id === DB.activeUserId);
const fmtTime = m => `${Math.floor(m)}:${String(Math.round((m%1)*60)).padStart(2,'0')}`;
const nowStamp = () => 'Today ' + new Date().toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}).toLowerCase();
