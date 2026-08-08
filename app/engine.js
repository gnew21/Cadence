/* ============ CADENCE — rules-based program engine ============ */

const ex = id => EXDB.find(e => e.id === id);

/* Filter DB by profile: equipment, injuries, level, and the client's own removals.
 * `prefs` is optional so callers that only have a profile still work. */
function availableExercises(profile, prefs){
  const eqSet = (EQUIP_OPTS.find(o=>o.id===profile.equip)||EQUIP_OPTS[0]).set;
  const removed = new Set((prefs && prefs.removed || []).map(r => r.exId));
  return EXDB.filter(e =>
    !removed.has(e.id) &&
    e.equip.some(q => eqSet.includes(q)) &&
    !e.avoid.some(a => profile.injuries.includes(a)) &&
    e.level <= profile.experience + 1
  );
}

/* Swap history nudges future picks:
 *   too_hard  → prefer the regression      too_easy → prefer the progression
 *   anything else → push that exercise down the ranking rather than banning it. */
function swapBias(prefs, exId){
  if(!prefs || !prefs.swaps) return 0;
  const hits = prefs.swaps.filter(s => s.exId === exId);
  return hits.length ? 2 + hits.length : 0;   // higher = less likely to be chosen
}
function swapRedirect(prefs, e){
  if(!prefs || !prefs.swaps) return null;
  const last = [...prefs.swaps].reverse().find(s => s.exId === e.id);
  if(!last) return null;
  if(last.reason === 'too_hard' && e.reg) return e.reg;
  if(last.reason === 'too_easy' && e.prog) return e.prog;
  return null;
}

/* Pick one exercise for a pattern slot: closest to the client's level, not already
 * used this week, and pushed down the list if they've swapped out of it before. */
function pickFor(pattern, pool, used, profile, prefs){
  let c = pool.filter(e => e.pattern === pattern && !used.has(e.id));
  if(!c.length) c = pool.filter(e => e.pattern === pattern);
  if(!c.length) return null;
  const score = e => Math.abs(e.level - profile.experience) + swapBias(prefs, e.id);
  c.sort((a,b) => score(a) - score(b));
  let pick = c[0];
  const redirect = swapRedirect(prefs, pick);
  if(redirect){
    const alt = pool.find(e => e.id === redirect);
    if(alt) pick = alt;
  }
  used.add(pick.id);
  return pick;
}

/* Sets & reps by goal */
function setsReps(goal, isMain){
  if(goal === 'strength') return isMain ? {sets:4, reps:'5', rest:150} : {sets:3, reps:'8', rest:90};
  if(goal === 'fatloss')  return isMain ? {sets:3, reps:'12', rest:60} : {sets:3, reps:'15', rest:45};
  return isMain ? {sets:3, reps:'8–10', rest:90} : {sets:3, reps:'10–12', rest:60}; // tone / default
}

/* Gym session templates: array of pattern slots (main first) */
const GYM_TEMPLATES = {
  fullA: {title:'Full Body A', slots:['Squat','Push (Horizontal)','Pull (Horizontal)','Hinge','Core']},
  fullB: {title:'Full Body B', slots:['Hinge','Push (Vertical)','Pull (Vertical)','Lunge','Core']},
  lower: {title:'Lower Body', slots:['Squat','Hinge','Lunge','Glutes','Calves']},
  upper: {title:'Upper Body', slots:['Push (Horizontal)','Pull (Horizontal)','Push (Vertical)','Pull (Vertical)','Core']},
  glute: {title:'Glutes & Lower', slots:['Hinge','Squat','Glutes','Lunge','Core']},
  strength: {title:'Strength Session', slots:['Squat','Push (Horizontal)','Pull (Horizontal)','Core']},
};

function buildGymSession(templateKey, profile, used, prefs){
  const t = GYM_TEMPLATES[templateKey];
  const pool = availableExercises(profile, prefs);
  let slots = t.slots.slice();
  if(profile.sessionLength <= 30) slots = slots.slice(0, 3);
  else if(profile.sessionLength <= 45) slots = slots.slice(0, 4);
  const exercises = [];
  slots.forEach((pattern, i) => {
    const pick = pickFor(pattern, pool, used, profile, prefs);
    if(!pick) return;
    const sr = setsReps(profile.goal, i === 0);
    exercises.push({exId: pick.id, sets: sr.sets, reps: pick.time ? '30–45s' : sr.reps, rest: sr.rest});
  });
  return {kind:'gym', title:t.title, template:templateKey, exercises};
}

function buildRunSession(type, profile){
  const exp = profile.experience;
  const R = {
    easy:      {dist: exp===1? '2–3 km' : exp===2? '4 km' : '5–6 km', struct:['Easy conversational pace the whole way','Finish feeling like you could do more']},
    recovery:  {dist:'2 km', struct:['Very easy jog — slower than feels natural','Walk breaks are completely fine']},
    tempo:     {dist: exp===1? '3 km' : '5 km', struct:['10 min easy warm-up','' + (exp===1? '2 × 5 min' : '3 × 6 min') + ' at comfortably-hard pace, 2 min jog between','5 min easy cool-down']},
    intervals: {dist:'4 km total', struct:['10 min easy warm-up + 4 strides','' + (exp===1? '6 × 400m' : '8 × 400m') + ' fast with 90s recovery jogs','5 min easy cool-down']},
    long:      {dist: exp===1? '4 km' : exp===2? '6 km' : '8–10 km', struct:['Slowest pace of the week — truly easy','Take water, enjoy it']},
  }[type];
  return {kind:'run', runType:type, title:RUN_TYPES[type].name, dist:R.dist, struct:R.struct};
}

/* ---- Weekly plan generator ---- */
function generateWeek(profile, weekNum = 1, prefs = null){
  const days = profile.days.slice().sort((a,b)=>a-b); // 0=Mon ... 6=Sun
  const n = days.length;
  const used = new Set();
  let sessions = [];

  const runGoal = ['run5k','runfast'].includes(profile.goal);
  if(profile.focus === 'gym'){
    const seq = n<=2 ? ['fullA','fullB']
             : n===3 ? (profile.goal==='strength' ? ['strength','fullB','fullA'] : ['fullA','fullB','glute'])
             : n===4 ? ['lower','upper','glute','fullA']
             : ['lower','upper','glute','fullA','upper'];
    sessions = seq.slice(0,n).map(k => buildGymSession(k, profile, used, prefs));
  } else if(profile.focus === 'run'){
    const seq = n<=2 ? ['easy','long']
             : n===3 ? ['easy', runGoal&&profile.experience>1?'intervals':'tempo', 'long']
             : n===4 ? ['easy','intervals','recovery','long']
             : ['easy','intervals','recovery','tempo','long'];
    sessions = seq.slice(0,n).map(t => buildRunSession(t, profile));
    if(profile.sessionLength >= 45 && n >= 3){
      // add core finisher to one easy day
      buildGymSession('fullA', {...profile, sessionLength:30}, used, prefs);
    }
  } else { // hybrid
    const plans = {
      2:['fullA','long'],
      3:['fullA','easy','fullB'],
      4:['lower','easy','upper','long'],
      5:['lower','intervals','upper','easy','long'],
      6:['lower','intervals','upper','recovery','glute','long'],
    };
    const seq = plans[Math.min(Math.max(n,2),6)];
    sessions = seq.slice(0,n).map(k =>
      GYM_TEMPLATES[k] ? buildGymSession(k, profile, used, prefs) : buildRunSession(k, profile));
  }

  const deload = weekNum % 4 === 0;
  return {
    week: weekNum,
    deload,
    note: deload ? 'Recovery week — weights drop ~10% and runs shorten so you absorb the last 3 weeks of work.'
         : weekNum === 1 ? 'Week 1 is about learning the movements. Pick weights that leave 2–3 reps in the tank.'
         : 'Progression week — aim to nudge weights or reps up from last week.',
    sessions: sessions.map((s, i) => ({...s, day: days[i], id:'s'+weekNum+'_'+i, done:false, missed:false})),
  };
}

/* Suggested next load: last top weight + progression rule */
function suggestLoad(user, exId){
  const hist = user.logs.filter(l => l.kind==='gym').flatMap(l => l.entries.filter(e => e.exId===exId));
  if(!hist.length) return null;
  const last = hist[hist.length-1];
  const top = Math.max(...last.sets.map(s => s.w || 0));
  if(!top) return null;
  const allDone = last.sets.every(s => s.done);
  const inc = top >= 40 ? 2.5 : 1;
  return {last: top, next: allDone ? +(top + inc).toFixed(1) : top};
}

/* Missed-session reshuffle: pushes an unfinished session to the next free day */
function reshuffleMissed(user){
  const wk = user.plan;
  const today = user.simDay; // 0..6 within demo week
  let result = null;
  wk.sessions.forEach(s => {
    if(!s.done && s.day < today && !s.missed){
      const free = [];
      for(let d = today; d <= 6; d++) if(!wk.sessions.some(o => o.day===d && !o.done && !o.missed)) free.push(d);
      if(free.length){ result = {moved:true, title:s.title, from:s.day, to:free[0]}; s.day = free[0]; }
      else { s.missed = true; result = {moved:false, title:s.title, from:s.day}; }
    }
  });
  wk.sessions.sort((a,b)=>a.day-b.day);
  return result;
}

/* Estimated 1RM (Epley) for charts */
const e1rm = (w, r) => +(w * (1 + r/30)).toFixed(1);
const DAYNAMES = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
