/* ============ CADENCE — client app ============ */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const CV = { tab:'today', ob:null, player:null, progressEx:null, reshuffled:false, cuesOpen:{} };

/* ---------- shell ---------- */
function renderClient(){
  const u = activeUser();
  if(CV.ob || !u){ $('screen').innerHTML = renderOnboarding(); $('tabbar').style.display='none'; return; }
  if(!CV.reshuffled){ CV.moved = reshuffleMissed(u); CV.reshuffled = true; }
  $('tabbar').style.display = 'flex';
  if(CV.player) { $('screen').innerHTML = renderPlayer(u); $('tabbar').style.display='none'; }
  else if(CV.library) $('screen').innerHTML = renderClientLibrary(u);
  else $('screen').innerHTML = {today:renderToday, plan:renderPlan, progress:renderProgress,
      coach:renderCoachTab, profile:renderProfile, community:renderCommunity}[CV.tab](u);
  renderTabbar(u);
  if(CV.tab==='progress' && !CV.player && !CV.library) mountProgressCharts(u);
  const sc = $('screen'); sc.scrollTop = 0;
}
function renderTabbar(u){
  const unread = u.msgs.filter(m => m.from==='coach' && !m.seenByClient).length;
  // Coach on the left, Today raised in the middle
  const tabs = [['coach','chat','Coach'],['community','user','Community'],['today','home','Today'],['progress','chart','Progress'],['profile','user','Profile']];
  $('tabbar').innerHTML = tabs.map(([id,icn,l]) =>
    `<button class="${CV.tab===id?'on':''} ${id==='today'?'mid':''}" onclick="goTab('${id}')"><span class="ticn">${icon(id==='community'?'community':icn, id==='today'?24:21)}</span>${l}
     ${id==='coach'&&unread?`<span class="badge">${unread}</span>`:''}</button>`).join('');
}
function goTab(t){ CV.tab = t; CV.player = null; CV.library = false;
  if(t === 'community' && CM.view === 'group') CM.view = 'feed';
  if(t==='coach'){ activeUser().msgs.forEach(m => m.seenByClient = true); API.markRead(activeUser(),'client'); }
  renderClient(); }

/* ---------- onboarding ---------- */
function startOnboarding(){ CV.ob = {step:0, d:{name:'', age:'', goal:null, focus:null, days:[], sessionLength:45, equip:null, experience:null, injuries:[], tier:'personal'}}; renderClient(); }
const OB_STEPS = 9;
function obHead(step, title, sub){
  return `<div style="padding-top:8px">
    <div class="ob-progress"><i style="width:${(step+1)/OB_STEPS*100}%"></i></div>
    <h1 style="font-size:24px;font-weight:800;margin-bottom:6px">${title}</h1>
    <p class="muted" style="margin-bottom:18px">${sub}</p></div>`;
}
function renderOnboarding(){
  const o = CV.ob, d = o.d;
  const next = (en, label='Continue') => `<div style="margin-top:20px"><button class="btn btn-primary" ${en?'':'disabled style="opacity:.4"'} onclick="obNext()">${label}</button></div>`;
  switch(o.step){
    case 0: return `<div style="padding:36px 6px 0;text-align:center">
      <div style="font-size:44px;font-weight:700;letter-spacing:-.05em">caden<span style="background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent">c</span>e</div>
      <p class="muted" style="margin:10px 0 26px">Gym + running, finally in one place.<br>Your week, built around you.</p>
      <div class="hero" style="text-align:left">
        <div class="chip" style="background:rgba(255,255,255,.2);color:#fff">2-MIN SETUP</div>
        <h2 style="margin:10px 0 6px">Let's build your training week</h2>
        <p style="font-size:13.5px;opacity:.9">A few questions, then your personalised program of gym sessions and runs is ready to go.</p></div>
      <div style="margin-top:22px" class="stack">
        <button class="btn btn-primary" onclick="obNext()">Get started</button>
        <button class="btn btn-line" onclick="CV.ob=null;renderClient()">I already have an account</button>
      </div></div>`;
    case 1: return obHead(1,'About you','So your coach knows who they’re talking to.') + `
      <div class="stack">
        <input class="ob-input" placeholder="First name" value="${esc(d.name)}" oninput="CV.ob.d.name=this.value;obEnable(this.value.trim().length>0 && CV.ob.d.age)">
        <input class="ob-input" placeholder="Age" type="number" inputmode="numeric" value="${esc(d.age)}" oninput="CV.ob.d.age=this.value;obEnable(this.value>=13 && CV.ob.d.name.trim())">
      </div>` + next(d.name.trim() && d.age >= 13);
    case 2: return obHead(2,'What’s your main goal?','We’ll shape sets, reps and runs around it.') + `
      <div class="stack">${GOALS.map(g => `<button class="opt ${d.goal===g.id?'on':''}" onclick="obSet('goal','${g.id}')">
        <span class="oicn">${g.icon}</span><span class="t">${g.label}</span></button>`).join('')}</div>` + next(d.goal);
    case 3: return obHead(3,'How do you want to train?','You can change this any time.') + `
      <div class="stack">${FOCUS.map(f => `<button class="opt ${d.focus===f.id?'on':''}" onclick="obSet('focus','${f.id}')">
        <span><div class="t">${f.label}</div><div class="d">${f.desc}</div></span></button>`).join('')}</div>` + next(d.focus);
    case 4: return obHead(4,'Which days can you train?','Pick every day that usually works. We’ll handle the rest.') + `
      <div class="daypick">${DAYNAMES.map((n,i) => `<button class="${d.days.includes(i)?'on':''}" onclick="obDay(${i})">${n[0]}</button>`).join('')}</div>
      <p class="small muted" style="margin-top:10px">${d.days.length ? d.days.length + ' days a week — ' + (d.days.length<3?'a great start':d.days.length<5?'a solid week':'ambitious! we’ll build in recovery') : 'Select at least 2 days'}</p>` + next(d.days.length>=2);
    case 5: return obHead(5,'How long per session?','Programs adapt to fit the time you actually have.') + `
      <div class="stack">${[30,45,60].map(m => `<button class="opt ${d.sessionLength===m?'on':''}" onclick="obSet('sessionLength',${m})">
        <span class="oicn">${icon('clock',20)}</span><span><div class="t">${m} minutes</div><div class="d">${m===30?'Short & sharp — 3 focused exercises':m===45?'The sweet spot for most people':'Full session with accessories'}</div></span></button>`).join('')}</div>` + next(true);
    case 6: return obHead(6,'What equipment do you have?','We only program exercises you can actually do.') + `
      <div class="stack">${EQUIP_OPTS.map(e => `<button class="opt ${d.equip===e.id?'on':''}" onclick="obSet('equip','${e.id}')">
        <span><div class="t">${e.label}</div><div class="d">${e.desc}</div></span></button>`).join('')}</div>` + next(d.equip);
    case 7: return obHead(7,'Your training background','This sets your starting difficulty — screening, not judging!') + `
      <div class="stack">${EXPERIENCE.map(e => `<button class="opt ${d.experience===e.id?'on':''}" onclick="obSet('experience',${e.id})">
        <span><div class="t">${e.label}</div><div class="d">${e.desc}</div></span></button>`).join('')}</div>
      <div class="divider" style="margin:14px 0"></div>
      <p class="b" style="margin-bottom:8px">Any niggles or injuries?</p>
      <div class="grid2">${INJURY_OPTS.map(i => `<button class="opt ${d.injuries.includes(i.id)?'on':''}" style="padding:11px" onclick="obInj('${i.id}')"><span class="t" style="font-size:14px">${i.label}</span></button>`).join('')}</div>
      <p class="small muted" style="margin-top:8px">We’ll automatically avoid exercises that load these areas.</p>` + next(d.experience);
    case 8: return obHead(8,'Pick your plan','Start anywhere — you can change or cancel whenever.') + `
      <div class="stack">${TIER_ORDER.map(t => { const D = TIER_DETAIL[t]; const on = d.tier === t;
        const feats = TIER_FEATURES.flatMap(g => g.items).filter(f => f.tiers.includes(t));
        const uniq = t === 'basic' ? feats.slice(0,4) : tierGains(TIER_ORDER[TIER_ORDER.indexOf(t)-1], t);
        return `<button class="tier ${on?'on':''}" style="text-align:left;width:100%" onclick="obSet('tier','${t}')">
          <div class="spread"><div class="row" style="gap:7px"><span class="b" style="font-size:16px">${D.name}</span>
            <span class="chip ${t==='personal'?'tag-accent':'tag-line'}">${D.tag}</span></div>
            <div style="text-align:right"><div class="b" style="color:#CBBCFF">${D.price}</div>
              <div class="small muted">${D.per}</div></div></div>
          <div class="small muted" style="margin-top:4px">${esc(D.line)}</div>
          <div style="margin-top:10px">${(on ? uniq : uniq.slice(0,2)).map(f => `
            <div class="feat">${icon('check',15)}<span>${esc(f.name)}${t!=='basic'?'':''}</span></div>`).join('')}
            ${t !== 'basic' ? `<div class="small muted" style="margin-top:7px">Everything in ${TIER_DETAIL[TIER_ORDER[TIER_ORDER.indexOf(t)-1]].name}, plus the above</div>` : ''}
            ${!on && uniq.length > 2 ? `<div class="small muted" style="margin-top:6px">+ ${uniq.length - 2} more</div>` : ''}</div>
        </button>`; }).join('')}</div>
      <p class="small muted" style="text-align:center;margin-top:12px">You can compare every feature later in Profile.</p>` + next(true, 'Build my program');
    case 9: return `<div style="padding-top:80px;text-align:center">
      <div style="color:var(--violet);display:flex;justify-content:center">${icon('bolt',40)}</div>
      <h1 style="font-size:22px;font-weight:800;margin:14px 0 8px">Building your week…</h1>
      <p class="muted">Balancing ${d.focus==='hybrid'?'gym + running':d.focus==='gym'?'your gym sessions':'your run week'} around ${d.days.length} training days</p></div>`;
  }
}
function obEnable(en){ const b = $('screen').querySelector('.btn-primary'); if(b){ b.disabled = !en; b.style.opacity = en?1:.4; } }
function obSet(k, v){ CV.ob.d[k] = v; renderClient(); }
function obDay(i){ const D = CV.ob.d.days; D.includes(i) ? D.splice(D.indexOf(i),1) : D.push(i); renderClient(); }
function obInj(i){ const I = CV.ob.d.injuries; I.includes(i) ? I.splice(I.indexOf(i),1) : I.push(i); renderClient(); }
function obNext(){
  const o = CV.ob; o.step++;
  if(o.step === 9){
    renderClient();
    setTimeout(() => {
      const d = o.d;
      const u = mkUser('you', {name:d.name||'You', age:d.age, goal:d.goal, focus:d.focus, days:d.days.sort((a,b)=>a-b),
        sessionLength:d.sessionLength, equip:d.equip, injuries:d.injuries, experience:d.experience, tier:d.tier},
        {weekNum:1, joined:'Just now', lastActive:'Now', msgs:[{from:'coach', text:`Welcome to Cadence, ${d.name||'friend'}! 🎉 I’m Coach Ash — I’ve looked over your week and it’s a great starting point. Message me here any time.`, time:nowStamp()}]});
      u.simDay = 0;
      DB.users = DB.users.filter(x => x.id !== 'you'); DB.users.push(u); DB.activeUserId = 'you';
      API.saveProfile(u); API.saveProgram(u);
      CV.ob = null; CV.tab = 'today'; CV.reshuffled = true; CV.moved = null;
      renderClient(); toast('Your Week 1 program is ready');
    }, 1600);
    return;
  }
  renderClient();
}

/* ---------- Today ---------- */
function sessIcon(s, size = 21){
  const n = s.kind === 'run' ? 'run' : {lower:'legs', glute:'legs', upper:'arm'}[s.template] || 'lift';
  return icon(n, size);
}
function renderToday(u){
  const today = u.simDay;
  const sToday = u.plan.sessions.find(s => s.day === today && !s.done && !s.missed);
  const doneCount = u.plan.sessions.filter(s=>s.done).length;
  const hr = new Date().getHours(); const greet = hr<12?'Morning':hr<18?'Afternoon':'Evening';
  return `<div class="apphead spread">
      <div><h1>${greet}, ${esc(u.profile.name)}</h1>
      <div class="small muted">Week ${u.weekNum} · ${DAYNAMES[today]} · ${doneCount}/${u.plan.sessions.length} sessions done</div></div>
      <div class="chip tag-brand">${TIER_DETAIL[u.profile.tier].name}</div>
    </div>
    ${CV.moved ? `<div class="card" style="background:var(--warn-bg);box-shadow:none;border-color:rgba(251,191,36,.3);margin-bottom:12px">
      <div class="row"><span style="color:var(--warn)">${icon('refresh',20)}</span><div class="small"><span class="b">Program updated.</span> ${CV.moved.moved
        ? `You missed ${DAYNAMES[CV.moved.from]}’s ${esc(CV.moved.title)} — we’ve moved it to ${DAYNAMES[CV.moved.to]} so your week still works.`
        : `${DAYNAMES[CV.moved.from]}’s ${esc(CV.moved.title)} couldn’t fit anywhere else this week, so we’ve let it go. No guilt — next week rebalances around it.`}</div></div></div>` : ''}
    ${sToday ? `<div class="hero">
      <div class="chip" style="background:rgba(255,255,255,.2);color:#fff">${sToday.kind==='run' ? RUN_TYPES[sToday.runType].badge + ' · ' + sToday.dist : 'TODAY · ' + u.profile.sessionLength + ' MIN'}</div>
      <h2 style="margin:10px 0 4px">${esc(sToday.title)}</h2>
      <p style="font-size:13px;opacity:.9;margin-bottom:14px">${sToday.kind==='run' ? esc(RUN_TYPES[sToday.runType].desc) : sToday.exercises.length + ' exercises · ' + sToday.exercises.map(e=>ex(e.exId).muscles[0]).filter((v,i,a)=>a.indexOf(v)===i).slice(0,3).join(', ')}</p>
      <button class="btn" onclick="openSession('${sToday.id}')">Start session</button></div>`
    : `<div class="hero" style="background:linear-gradient(135deg,#0F9D94,#1C6F8F)">
      ${(()=>{ const doneToday = u.plan.sessions.find(s => s.day === today && s.done);
        const next = u.plan.sessions.find(s => s.day > today && !s.done && !s.missed);
        if(doneCount === u.plan.sessions.length) return `<div style="margin-bottom:8px">${icon('medal',26)}</div><h2 style="margin-bottom:4px">Week complete</h2>
          <p style="font-size:13.5px;opacity:.92;margin-bottom:14px">Every session done. Next week unlocks with a little more challenge.</p>`;
        if(doneToday) return `<div style="margin-bottom:8px">${icon('check',26)}</div><h2 style="margin-bottom:4px">Today’s done</h2>
          <p style="font-size:13.5px;opacity:.92;margin-bottom:14px">${esc(doneToday.title)} logged.${next?` Next up: ${esc(next.title)} on ${DAYNAMES[next.day]}.`:''} Rest well tonight.</p>`;
        return `<div style="margin-bottom:8px">${icon('leaf',26)}</div><h2 style="margin-bottom:4px">Rest day</h2>
          <p style="font-size:13.5px;opacity:.92;margin-bottom:14px">Recovery is where the progress happens.${next?` Next up: ${esc(next.title)} on ${DAYNAMES[next.day]}.`:''}</p>`;
      })()}
      <button class="btn" style="background:#fff;color:#0B4A46;width:auto;padding:10px 18px" onclick="goTab('plan')">See this week</button></div>`}
    <div class="card" style="margin-top:12px">
      <div class="spread" style="margin-bottom:10px"><span class="b">Your week</span><span class="small muted">${u.plan.deload?'recovery week':'week '+u.weekNum}</span></div>
      <div class="weekdots">${DAYNAMES.map((n,i)=>{
        const s = u.plan.sessions.find(x=>x.day===i);
        const cls = [s?(s.kind==='run'?'run':''):'', s&&s.done?'done':'', s&&s.missed?'missed':'', i===today?'today':''].join(' ');
        return `<div class="wd ${cls}"><div class="dot">${s ? (s.done?icon('check',16): s.kind==='run'?icon('run',16):icon('lift',16)) : '·'}</div>${n}</div>`;}).join('')}
      </div></div>
    <div class="spread" style="margin:18px 2px 10px">
      <span class="b">This week</span>
      <button class="link small" onclick="goTab('plan')">Full plan ${icon('chevron',13)}</button></div>
    <div class="stack">
      ${u.plan.sessions.map(s => `<button class="card sess" style="text-align:left;width:100%" onclick="openSession('${s.id}')">
        <div class="icn ${s.done?'icn-done':s.kind==='run'?'icn-run':'icn-gym'}">${s.done?icon('check',21):sessIcon(s)}</div>
        <div style="flex:1"><div class="b">${esc(s.title)}</div>
          <div class="small muted">${DAYNAMES[s.day]} · ${s.kind==='run' ? s.dist : s.exercises.length+' exercises'}${s.missed?' · <span style="color:var(--crit)">missed</span>':''}</div></div>
        <div class="muted">${icon('chevron',18)}</div></button>`).join('')}
    </div>
    <div class="card" style="margin-top:12px;background:var(--violet-soft);box-shadow:none">
      <div class="row"><span style="color:var(--violet)">${icon(u.plan.deload?'leaf':'bulb',20)}</span><div class="small" style="color:var(--ink2)"><span class="b">${u.plan.deload ? 'Recovery week':'Coach note'}.</span> ${esc(u.plan.note)}</div></div></div>
    ${callReminder(u)}
    ${libraryCard(u)}`;
}

/* --- weekly video call — Coaching tier only --- */
function weekOfToday(){ return weekKey(new Date()); }

/* Today only nags you on the day itself. Booking lives on the Coach tab. */
function callReminder(u){
  if(u.profile.tier !== 'coaching') return '';
  const call = (u.calls || []).find(c => c.weekOf === weekOfToday() && c.status === 'booked');
  if(!call) return '';
  if(call.day === u.simDay) return `<div class="card" style="margin-top:12px;background:var(--teal-soft);border-color:rgba(56,220,214,.28)">
    <div class="spread"><div class="row"><span style="color:var(--teal)">${icon('video',22)}</span>
      <div><div class="b small">Call with Coach Ash today</div>
        <div class="small muted">${esc(call.time)} · 30 minutes</div></div></div>
      <button class="btn btn-sm btn-primary" style="width:auto" onclick="openCall('client','${u.id}')">${iconFill('play',13)} Join</button></div></div>`;
  if(call.day === u.simDay + 1) return `<div class="card" style="margin-top:12px">
    <div class="row"><span style="color:var(--teal)">${icon('clock',20)}</span>
      <div class="small"><span class="b">Call tomorrow.</span> ${DAYNAMES[call.day]} at ${esc(call.time)} with Coach Ash.</div></div></div>`;
  return '';
}

function zoomCard(u){
  if(u.profile.tier !== 'coaching') return '';
  const wk = weekOfToday();
  const call = (u.calls||[]).find(c => c.weekOf === wk && c.status !== 'cancelled');
  if(call) return `<div class="card" style="margin-top:12px;background:var(--teal-soft);box-shadow:none">
    <div class="spread"><div class="row"><span style="color:var(--teal)">${icon('video',22)}</span>
      <div><div class="b small">Zoom call booked</div>
        <div class="small muted">${DAYNAMES[call.day]} ${esc(call.time)} · 30 min with Coach Ash</div></div></div></div>
    <div class="row" style="margin-top:10px">
      <button class="btn btn-sm btn-primary" style="flex:1;width:auto" onclick="openCall('client','${u.id}')">${iconFill('play',13)} Join call</button>
      <button class="btn btn-sm btn-line" style="flex:1" onclick="openZoomBooking()">Reschedule</button>
      <button class="btn btn-sm btn-line" style="width:auto" onclick="cancelCall()">Cancel</button></div></div>`;
  return `<button class="card" style="margin-top:12px;width:100%;text-align:left;background:var(--teal-soft);box-shadow:none" onclick="openZoomBooking()">
    <div class="spread"><div class="row"><span style="color:var(--teal)">${icon('video',22)}</span>
      <div><div class="b small">Book your weekly call</div>
        <div class="small muted">One 30-min Zoom with Coach Ash per week — included in Coaching</div></div></div>
      <span class="chip tag-brand">Book ${icon('chevron',13)}</span></div></button>`;
}
const ZOOM_SLOTS = [
  {day:1, time:'7:00 am'}, {day:1, time:'6:30 pm'}, {day:2, time:'12:30 pm'},
  {day:3, time:'7:00 am'}, {day:3, time:'6:30 pm'}, {day:4, time:'5:45 pm'},
  {day:5, time:'9:00 am'}, {day:5, time:'10:00 am'}, {day:6, time:'4:00 pm'},
];
function openZoomBooking(){
  const u = activeUser(); const wk = weekOfToday();
  const existing = (u.calls||[]).find(c => c.weekOf === wk && c.status !== 'cancelled');
  const taken = new Set(DB.users.flatMap(x => (x.calls||[]).filter(c=>c.weekOf===wk && c.status!=='cancelled' && x.id!==u.id).map(c=>c.day+c.time)));
  sheet(`<h3 style="font-weight:800;margin-bottom:2px">${existing?'Reschedule':'Book'} your weekly call</h3>
    <p class="small muted" style="margin-bottom:14px">30 minutes with Coach Ash. One call per week is included on Coaching — pick whatever suits.</p>
    <div class="stack">${ZOOM_SLOTS.map(s => { const gone = taken.has(s.day+s.time);
      const on = existing && existing.day===s.day && existing.time===s.time;
      return `<button class="opt ${on?'on':''}" ${gone?'disabled style="opacity:.4"':''} onclick="bookCall(${s.day},'${s.time}')">
        <span class="oicn">${icon('calendar',19)}</span><span style="flex:1"><div class="t">${DAYNAMES[s.day]} · ${s.time}</div>
          <div class="d">${gone?'Already booked by another client':'30 min · Zoom'}</div></span>
        ${on?'<span class="chip tag-brand">yours</span>':''}</button>`; }).join('')}</div>`);
}
function bookCall(day, time){
  const u = activeUser(); const wk = weekOfToday();
  u.calls = (u.calls||[]).filter(c => c.weekOf !== wk);
  u.calls.push({weekOf:wk, day, time, status:'booked', zoom:'zoom.us/j/'+(920000000 + day*7717 + time.length*131)});
  u.msgs.push({from:'coach', text:`Locked in — see you ${DAYNAMES[day]} at ${time}. I'll go through your week and we can look at that form video together.`, time:nowStamp(), seenByClient:false});
  API.bookCall(u, u.calls[u.calls.length-1]);
  API.sendMessage(u, 'coach', u.msgs[u.msgs.length-1].text);
  closeSheet(); toast(`Call booked — ${DAYNAMES[day]} ${time}`); renderClient();
}
function cancelCall(){
  const u = activeUser(); const wk = weekOfToday();
  (u.calls||[]).forEach(c => { if(c.weekOf === wk) c.status = 'cancelled'; });
  API.cancelCall(u, wk);
  toast('Call cancelled'); renderClient();
}

/* --- exercise library entry point — Personal tier and above --- */
function libraryCard(u){
  if(u.profile.tier === 'basic') return `<div class="card" style="margin-top:12px">
    <div class="spread"><div class="row"><span class="muted">${icon('lock',22)}</span>
      <div><div class="b small">Full exercise library</div>
        <div class="small muted">${EXDB.length} exercises with technique videos and cues — on Personal and above</div></div></div>
      <button class="btn btn-sm" style="background:var(--violet);color:#fff" onclick="goTab('profile');toast('Choose a plan below')">Upgrade</button></div></div>`;
  return `<button class="card" style="margin-top:12px;width:100%;text-align:left" onclick="CV.library=true;renderClient()">
    <div class="spread"><div class="row"><span style="color:var(--violet-deep)">${icon('book',22)}</span>
      <div><div class="b small">Exercise library</div>
        <div class="small muted">All ${EXDB.length} exercises · videos, cues, progressions</div></div></div>
      <span class="muted">${icon('chevron',18)}</span></div></button>`;
}
function renderClientLibrary(u){
  return `<div class="spread" style="padding:6px 0 12px">
      <button class="btn-sm btn btn-line" onclick="CV.library=false;renderClient()">${icon('back',15)} Today</button>
      <div class="chip tag-brand">${EXDB.length} exercises</div></div>
    <h1 style="font-size:23px">Exercise library</h1>
    <p class="small muted" style="margin-bottom:14px">Sort by movement pattern or by the muscle you want to train. Technique video, cues and an easier and harder version on every one.</p>
    ${libControls('renderClient', u.profile)}
    ${libSections(libResults(u.profile), u.profile, u.prefs)}`;
}

/* ---------- workout / run player ---------- */
function openSession(id){
  const u = activeUser();
  const s = u.plan.sessions.find(x => x.id === id);
  if(s.kind === 'gym'){
    CV.player = {id, fb:null, entries: s.exercises.map(e => {
      const sug = suggestLoad(u, e.exId);
      const reps = parseInt(e.reps) || 10;
      return {exId:e.exId, rest:e.rest, targetReps:e.reps,
        sets: Array.from({length:e.sets}, () => ({w: sug ? sug.next : '', r: reps, done:false})), sug};
    })};
  } else CV.player = {id, run:{dist:'', time:'', done:false}, live:null, fb:null};
  renderClient();
}
function closePlayer(){ stopTracker(); CV.player = null; renderClient(); }
function renderPlayer(u){
  const s = u.plan.sessions.find(x => x.id === CV.player.id);
  if(CV.player.fb) return renderFeedback(u, s);
  if(s.kind === 'run') return renderRunPlayer(u, s);
  const P = CV.player;
  const total = P.entries.reduce((a,e)=>a+e.sets.length,0);
  const doneN = P.entries.reduce((a,e)=>a+e.sets.filter(x=>x.done).length,0);
  return `<div class="spread" style="padding:6px 0 12px">
      <button class="btn-sm btn btn-line" onclick="closePlayer()">${icon('back',15)} Back</button>
      <div class="chip tag-brand">${doneN}/${total} sets</div></div>
    <h1 style="font-size:22px;font-weight:800">${esc(s.title)}</h1>
    <div class="small muted" style="margin-bottom:14px">${DAYNAMES[s.day]} · Week ${u.weekNum}${u.plan.deload?' · recovery week — keep it light':''}</div>
    <div class="stack">
    ${P.entries.map((en,i) => { const E = ex(en.exId); const allDone = en.sets.every(x=>x.done);
      return `<div class="card">
        <div class="exrow">
          <div class="exnum ${allDone?'done':''}">${allDone?'✓':i+1}</div>
          <div style="flex:1">
            <div class="spread"><span class="b">${esc(E.name)}</span>
              <button class="btn-sm btn" style="background:var(--violet-soft);color:var(--violet);font-size:11.5px;padding:4px 10px" onclick="openSwap('${s.id}',${i});">swap</button></div>
            <div class="small muted">${E.muscles.join(' · ')} · rest ${en.rest}s${en.sug ? ` · last time <b>${en.sug.last}kg</b>${en.sug.next>en.sug.last?` → try <b style="color:var(--good)">${en.sug.next}kg</b>`:''}`:''}</div>
          </div></div>
        <div class="videobox" onclick="toast('Demo — technique video plays here')"><span class="play">${iconFill('play',13)}</span> Watch technique · 0:45</div>
        <button class="small" style="color:var(--violet);font-weight:700" onclick="CV.cuesOpen['${s.id}${i}']=!CV.cuesOpen['${s.id}${i}'];renderClient()">${CV.cuesOpen[s.id+''+i]?'Hide':'Show'} coaching cues</button>
        ${CV.cuesOpen[s.id+''+i] ? E.cues.map(c=>`<div class="cue">${esc(c)}</div>`).join('') : ''}
        ${formVideoRow(u, i, E)}
        <div class="setgrid">
          <div class="hd">Set</div><div class="hd">${E.time?'Secs':'kg'}</div><div class="hd">${E.time?'—':'Reps'}</div><div class="hd">✓</div>
          ${en.sets.map((st,j) => `
            <div class="setlbl">${j+1}</div>
            <input type="number" inputmode="decimal" placeholder="${E.time?'40':'kg'}" value="${st.w}" onchange="CV.player.entries[${i}].sets[${j}].w=+this.value">
            <input type="number" inputmode="numeric" value="${E.time?'':st.r}" ${E.time?'disabled style="opacity:.35"':''} onchange="CV.player.entries[${i}].sets[${j}].r=+this.value">
            <button class="ckset ${st.done?'on':''}" onclick="tickSet(${i},${j})">${icon('check',18)}</button>`).join('')}
        </div></div>`; }).join('')}
    </div>
    <div style="margin-top:16px"><button class="btn btn-dark" onclick="CV.player.fb={rpe:7,fatigue:3,pain:0,note:''};renderClient()">Finish session</button></div>`;
}
/* --- form photo/video, per exercise — Coaching tier only --- */
function formVideoRow(u, i, E){
  if(u.profile.tier !== 'coaching') return '';
  const v = CV.player.entries[i].video;
  if(v) return `<div class="card" style="box-shadow:inset 0 0 0 1px rgba(56,220,214,.28);background:var(--teal-soft);padding:10px;margin-top:8px">
    <div class="spread"><div class="row"><span style="color:var(--teal)">${icon(v.type==='photo'?'camera':'video',18)}</span>
      <div><div class="small b">${esc(v.name)}</div><div class="small muted">Queued for Ash's form analysis</div></div></div>
      <button class="small b" style="color:var(--crit)" onclick="CV.player.entries[${i}].video=null;renderClient()">Remove</button></div></div>`;
  return `<div class="row" style="margin-top:8px;gap:6px">
    <button class="btn btn-sm btn-line" style="flex:1;font-size:12.5px" onclick="addFormMedia(${i},'video')">${icon('video',16)} Form video</button>
    <button class="btn btn-sm btn-line" style="flex:1;font-size:12.5px" onclick="addFormMedia(${i},'photo')">${icon('camera',16)} Photo</button></div>`;
}
function addFormMedia(i, type){
  const E = ex(CV.player.entries[i].exId);
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = type === 'photo' ? 'image/*' : 'video/*';
  input.capture = 'environment';           // opens the camera on mobile
  input.onchange = () => {
    const f = input.files[0];
    CV.player.entries[i].video = {type, name: f ? f.name : `${E.name.toLowerCase().replace(/[^a-z]+/g,'-')}.${type==='photo'?'jpg':'mp4'}`, file: f || null};
    renderClient(); toast(`${type==='photo'?'Photo':'Video'} attached — Ash reviews it after you finish`);
  };
  // no file picker available (headless/demo) → attach a placeholder so the flow still works
  input.oncancel = () => {};
  input.click();
  setTimeout(() => { if(!CV.player.entries[i].video && !input.files.length){
    CV.player.entries[i].video = {type, name: `${E.name.toLowerCase().replace(/[^a-z]+/g,'-')}-set2.${type==='photo'?'jpg':'mp4'}`, file:null};
    renderClient();
  }}, 400);
}

function tickSet(i,j){ const st = CV.player.entries[i].sets[j]; st.done = !st.done;
  if(st.done && j < CV.player.entries[i].sets.length-1) toast(`Nice — rest ${CV.player.entries[i].rest}s ⏱️`);
  renderClient(); }
/* ---------- GPS-style live run tracker ---------- */
const clock = ms => { const t = Math.floor(ms/1000); const h = Math.floor(t/3600), m = Math.floor(t%3600/60), s = t%60;
  return (h?h+':'+String(m).padStart(2,'0'):m) + ':' + String(s).padStart(2,'0'); };
const paceStr = (min, km) => (km >= 0.01 && min > 0) ? fmtTime(min/km) + ' /km' : '--:-- /km';

/* Prescribed reps parsed out of the session structure so the tracker can guide intervals */
function repPlan(s){
  const line = s.struct.find(t => /\d+\s*×/.test(t));
  if(!line) return null;
  const m = line.match(/(\d+)\s*×\s*(\d+)\s*(m|min)/i);
  if(!m) return null;
  const n = +m[1], size = +m[2], unit = m[3].toLowerCase();
  return {n, size, unit, label:`${size}${unit==='m'?'m':' min'}`};
}

function startTracker(){
  const P = CV.player;
  P.live = {state:'running', startedAt:Date.now(), elapsed:0, km:0, laps:[], lapStart:0, lapKm:0,
    basePace:5.2 + Math.random()*0.8, speed:1};
  tick();
  CV.trackTimer = setInterval(tick, 1000);
  renderClient();
}
function tick(){
  const L = CV.player && CV.player.live; if(!L || L.state !== 'running') return;
  const mult = L.speed || 1;
  L.elapsed += 1000 * mult;
  // simulated GPS: pace drifts a little, so splits are never identical
  const drift = (Math.sin(L.elapsed/9000) * 0.25) + (Math.random()-0.5)*0.12;
  const pace = Math.max(3.2, L.basePace + drift);
  L.km += (mult/60) / pace;
  const el = $('trk'); if(el) el.innerHTML = trackerFace();
}
function pauseTracker(){ const L = CV.player.live; L.state = L.state==='running' ? 'paused' : 'running'; renderClient(); }
function stopTracker(){ if(CV.trackTimer){ clearInterval(CV.trackTimer); CV.trackTimer = null; } }
function lapTracker(){
  const L = CV.player.live;
  const lapMs = L.elapsed - L.lapStart, lapKm = L.km - L.lapKm;
  L.laps.push({ms:lapMs, km:lapKm});
  L.lapStart = L.elapsed; L.lapKm = L.km;
  renderClient(); toast(`Lap ${L.laps.length} · ${clock(lapMs)} · ${lapKm.toFixed(2)} km`);
}
function finishTracker(){
  const L = CV.player.live; stopTracker();
  CV.player.run.dist = +L.km.toFixed(2);
  CV.player.run.time = +(L.elapsed/60000).toFixed(1);
  CV.player.run.splits = L.laps.map(l => ({min:+(l.ms/60000).toFixed(2), km:+l.km.toFixed(2)}));
  L.state = 'done';
  renderClient();
}
function trackerFace(){
  const L = CV.player.live; const min = L.elapsed/60000;
  return `<div style="text-align:center;padding:6px 0">
      <div style="font-size:52px;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums;line-height:1.05">${clock(L.elapsed)}</div>
      <div class="small muted b" style="letter-spacing:.08em">ELAPSED</div></div>
    <div class="grid2 keep2" style="margin-top:6px">
      <div style="text-align:center"><div style="font-size:26px;font-weight:800;font-variant-numeric:tabular-nums">${L.km.toFixed(2)}</div>
        <div class="small muted b">KM</div></div>
      <div style="text-align:center"><div style="font-size:26px;font-weight:800;font-variant-numeric:tabular-nums">${paceStr(min, L.km)}</div>
        <div class="small muted b">AVG PACE</div></div></div>`;
}

function renderRunPlayer(u, s){
  const P = CV.player, R = P.run, RT = RUN_TYPES[s.runType], L = P.live, plan = repPlan(s);
  const head = `<div class="spread" style="padding:6px 0 12px"><button class="btn-sm btn btn-line" onclick="closePlayer()">${icon('back',15)} Back</button>
      <div class="chip tag-accent">${RT.badge}</div></div>
    <h1 style="font-size:22px;font-weight:800">${esc(s.title)}</h1>
    <div class="small muted" style="margin-bottom:14px">${DAYNAMES[s.day]} · target ${s.dist}</div>`;

  /* --- pre-start --- */
  if(!L) return head + `
    <div class="card"><span class="b">Session structure</span>
      ${s.struct.map(t=>`<div class="cue">${esc(t)}</div>`).join('')}
      <div class="divider" style="margin:12px 0"></div>
      <div class="small muted row" style="align-items:flex-start">${icon('bulb',16,'margin-top:1px')}<span>${esc(RT.desc)}</span></div></div>
    ${plan ? `<div class="card" style="margin-top:12px;background:var(--pink-soft);box-shadow:none">
      <div class="small"><span class="b">${plan.n} × ${plan.label} reps detected.</span> Hit <b>Lap</b> at the end of each rep and Cadence records the split for you.</div></div>`:''}
    <div class="card" style="margin-top:12px;text-align:center;padding:22px 16px">
      <div style="color:var(--violet);display:flex;justify-content:center">${icon('pin',32)}</div>
      <div class="b" style="margin:8px 0 2px">GPS ready</div>
      <p class="small muted" style="margin-bottom:16px">Tracks time, distance, pace and splits. Keep the app open or lock your phone — it keeps counting.</p>
      <button class="btn btn-primary" style="border-radius:99px;padding:16px" onclick="startTracker()">${iconFill('play',15)} Start run</button>
      <button class="btn btn-line btn-sm" style="width:100%;margin-top:10px" onclick="CV.player.live={state:'done',elapsed:0,km:0,laps:[]};renderClient()">Log it manually instead</button>
      ${canIntegrate(u) ? `<button class="btn btn-ghost btn-sm" style="width:100%;margin-top:8px" onclick="openImport('run')">${icon('watch',16)} Import from watch or file</button>` : ''}
    </div>`;

  /* --- finished / manual entry --- */
  if(L.state === 'done'){
    const splits = R.splits || [];
    return head + `
      <div class="card" style="text-align:center;background:linear-gradient(135deg,#4a3aa7,#6a4fc9);color:#fff;box-shadow:var(--shadow)">
        <div class="chip" style="background:rgba(255,255,255,.2);color:#fff">RUN COMPLETE</div>
        <div style="font-size:44px;font-weight:800;margin-top:8px;font-variant-numeric:tabular-nums">${R.dist||0} km</div>
        <div class="small" style="opacity:.9">${R.time?clock(R.time*60000):'0:00'} · ${paceStr(+R.time||0, +R.dist||0)}</div></div>
      ${splits.length ? `<div class="card" style="margin-top:12px"><span class="b">Splits</span>
        <table class="dtable" style="margin-top:6px"><thead><tr><th>Lap</th><th>Time</th><th>Distance</th><th>Pace</th></tr></thead><tbody>
        ${splits.map((x,i)=>`<tr><td>${i+1}</td><td>${clock(x.min*60000)}</td><td>${x.km} km</td><td>${paceStr(x.min,x.km)}</td></tr>`).join('')}
        </tbody></table></div>`:''}
      <div class="card" style="margin-top:12px"><span class="b">Adjust before saving</span>
        <div class="grid2 keep2" style="margin-top:10px">
          <div><div class="small muted b" style="margin-bottom:4px">Distance (km)</div>
            <input class="ob-input" type="number" inputmode="decimal" placeholder="5.0" value="${R.dist}" onchange="CV.player.run.dist=+this.value"></div>
          <div><div class="small muted b" style="margin-bottom:4px">Time (min)</div>
            <input class="ob-input" type="number" inputmode="decimal" placeholder="30" value="${R.time}" onchange="CV.player.run.time=+this.value"></div></div>
        ${canIntegrate(u) ? `<button class="btn btn-ghost" style="margin-top:10px" onclick="openImport('run')">${icon('watch',17)} Import from watch or file instead</button>`
          : `<p class="small muted" style="margin-top:10px">Watch and app import is available on Personal and above.</p>`}
        ${R.source ? `<p class="small muted row" style="margin-top:10px">${icon('check',14)} Imported from ${esc(R.source)}</p>` : ''}</div>
      <div style="margin-top:16px"><button class="btn btn-dark" onclick="CV.player.fb={rpe:6,fatigue:3,pain:0,note:''};renderClient()">Finish run</button></div>`;
  }

  /* --- live tracking --- */
  const done = L.laps.length;
  return head + `
    <div class="card" style="background:#141126;color:#fff;box-shadow:var(--shadow)">
      <div class="spread"><span class="chip" style="background:${L.state==='running'?'#0ca30c':'#fab219'};color:#fff">
        ${L.state==='running'?'TRACKING':'PAUSED'}</span>
        <span class="small" style="opacity:.6">GPS ▮▮▮▮</span></div>
      <div id="trk">${trackerFace()}</div></div>
    ${plan ? `<div class="card" style="margin-top:12px"><div class="spread"><span class="b small">Interval progress</span>
        <span class="small muted">${Math.min(done,plan.n)}/${plan.n} × ${plan.label}</span></div>
      <div class="row" style="gap:5px;margin-top:8px">${Array.from({length:plan.n},(_,i)=>
        `<div style="flex:1;height:8px;border-radius:99px;background:${i<done?'var(--pink)':'#eceae4'}"></div>`).join('')}</div></div>`:''}
    ${L.laps.length ? `<div class="card" style="margin-top:12px"><span class="b small">Splits</span>
      ${L.laps.map((x,i)=>`<div class="spread" style="padding:5px 0;border-bottom:1px solid var(--line)">
        <span class="small b">Lap ${i+1}</span>
        <span class="small" style="font-variant-numeric:tabular-nums">${clock(x.ms)} · ${x.km.toFixed(2)} km · ${paceStr(x.ms/60000, x.km)}</span></div>`).join('')}</div>`:''}
    <div class="row" style="margin-top:14px;gap:8px">
      <button class="btn btn-line" style="flex:1" onclick="pauseTracker()">${L.state==='running'?icon('pause',16)+' Pause':iconFill('play',14)+' Resume'}</button>
      <button class="btn btn-ghost" style="flex:1" onclick="lapTracker()">${icon('flag',16)} Lap</button></div>
    <button class="btn btn-dark" style="margin-top:8px" onclick="finishTracker()">${icon('stop',15)} Finish run</button>
    <button class="btn btn-line btn-sm" style="width:100%;margin-top:8px" onclick="CV.player.live.speed=(CV.player.live.speed===1?60:1);renderClient();toast(CV.player.live.speed===60?'Fast-forwarding 60× for testing':'Back to real time')">
      ${L.speed===60?'Real time':'Fast-forward ×60 (testing)'}</button>
    <p class="small muted" style="text-align:center;margin-top:10px">Demo note: distance is simulated here. In the shipped app this reads real GPS from the device.</p>`;
}

/* ---------- post-session feedback ---------- */
function renderFeedback(u, s){
  const f = CV.player.fb;
  const scale = (k, lbls) => `<input class="slider" type="range" min="0" max="10" value="${f[k]}" oninput="CV.player.fb.${k}=+this.value;$('${k}v').textContent=this.value">
    <div class="spread small muted"><span>${lbls[0]}</span><span class="b" style="color:var(--ink)" id="${k}v">${f[k]}</span><span>${lbls[1]}</span></div>`;
  return `<div style="padding-top:8px">
    <h1 style="font-size:23px">How was it?</h1>
    <p class="muted small" style="margin-bottom:16px">Your answers tune next week’s program${u.profile.tier!=='basic'?' and go straight to your coach':''}.</p>
    <div class="card"><span class="b">Effort (RPE)</span>${scale('rpe',['Easy','Max effort'])}</div>
    <div class="card" style="margin-top:10px"><span class="b">Fatigue level</span>${scale('fatigue',['Fresh','Exhausted'])}</div>
    <div class="card" style="margin-top:10px"><span class="b">Any pain?</span>${scale('pain',['None','Sharp pain'])}</div>
    <div class="card" style="margin-top:10px"><span class="b">Note to ${u.profile.tier==='basic'?'self':'your coach'}</span>
      <textarea class="ob-input" style="margin-top:8px;min-height:64px;resize:none" placeholder="Optional — how did it feel?" oninput="CV.player.fb.note=this.value"></textarea>
    </div>
    ${(() => { const vids = (CV.player.entries||[]).filter(e => e.video);
      return vids.length ? `<div class="card" style="margin-top:10px;background:var(--teal-soft);box-shadow:none">
        <span class="b small">${icon('video',15)} ${vids.length} clip${vids.length>1?'s':''} going to Coach Ash</span>
        ${vids.map(v=>`<div class="small muted" style="margin-top:4px">${esc(ex(v.exId).name)} — ${esc(v.video.name)}</div>`).join('')}</div>` : ''; })()}
    <div style="margin-top:16px" class="stack">
      <button class="btn btn-primary" onclick="saveSession()">Save session</button>
      <button class="btn btn-line" onclick="CV.player.fb=null;renderClient()">Back to session</button></div>`;
}
function saveSession(){
  const u = activeUser();
  const s = u.plan.sessions.find(x => x.id === CV.player.id);
  const f = CV.player.fb;
  let log;
  if(s.kind === 'gym'){
    log = {kind:'gym', date:new Date().toISOString(), title:s.title,
      entries: CV.player.entries.map(e => ({exId:e.exId, sets:e.sets.map(x=>({w:+x.w||0, r:+x.r||0, done:x.done}))})),
      rpe:f.rpe, fatigue:f.fatigue, pain:f.pain, note:f.note};
  } else {
    log = {kind:'run', date:new Date().toISOString(), title:s.title, runType:s.runType,
      distKm:+CV.player.run.dist||0, timeMin:+CV.player.run.time||0, splits:CV.player.run.splits||[],
      rpe:f.rpe, fatigue:f.fatigue, pain:f.pain, note:f.note};
  }
  // form media attached per exercise → coach review queue
  const media = (CV.player.entries||[]).filter(e => e.video);
  if(media.length){
    u.formMedia = u.formMedia || [];
    media.forEach(m => u.formMedia.push({exId:m.exId, ...m.video, session:s.title, time:nowStamp(), reviewed:false}));
    const vMsg = `Sent ${media.length} form clip${media.length>1?'s':''} from ${s.title} (${media.map(m=>ex(m.exId).name).join(', ')}) for review.`;
    const vFlag = `${media.length} form clip${media.length>1?'s':''} awaiting review — ${s.title}`;
    u.msgs.push({from:'client', text:vMsg, time:nowStamp(), seenByCoach:false});
    u.flags.push({type:'video', text:vFlag, time:nowStamp()});
    API.sendMessage(u, 'client', vMsg);
    API.addFlag(u, 'video', vFlag);
  }
  stopTracker();
  API.saveLog(u, log, u.remote ? s.id : null);
  media.forEach(m => API.uploadFormMedia(u, m.exId, m.file || null, u.remote ? s.id : null));
  const prevPb5k = u.pbs.run5k ? u.pbs.run5k.timeMin : null;
  u.logs.push(log); updatePBs(u, log);
  s.done = true;
  if(f.pain >= 4){
    const flagText = `Reported pain ${f.pain}/10 after ${s.title}`;
    u.flags.push({type:'pain', text:flagText, time:nowStamp()});
    API.addFlag(u, 'pain', flagText);
    if(u.profile.tier !== 'basic'){
      const reply = `Hey ${u.profile.name}, I saw you flagged some pain after ${s.title}. Let’s adjust — I’ve eased off that area for your next session. Tell me more when you can.`;
      u.msgs.push({from:'coach', text:reply, time:nowStamp()});
      API.sendMessage(u, 'coach', reply);
    }
  }
  if(f.note && u.profile.tier !== 'basic'){
    const noteMsg = `[Session note — ${s.title}] ${f.note}`;
    u.msgs.push({from:'client', text:noteMsg, time:nowStamp()});
    API.sendMessage(u, 'client', noteMsg);
  }
  CV.player = null; CV.tab = 'today';
  const newPb = log.kind==='run' && u.pbs.run5k && u.pbs.run5k.timeMin !== prevPb5k;
  renderClient();
  toast(newPb ? `New 5k best — ${fmtTime(u.pbs.run5k.timeMin)}!` : f.pain>=4 ? 'Saved — your coach has been notified' : 'Session saved. Great work.');
}

/* ---------- Weekly plan (reached from Today, no longer a tab) ---------- */
function renderPlan(u){
  return `<div style="padding:6px 0 12px">
      <button class="btn-sm btn btn-line" style="width:auto" onclick="goTab('today')">${icon('back',15)} Today</button></div>
    <div class="apphead"><h1>Weekly plan</h1>
      <div class="small muted">Week ${u.weekNum} · built around your ${u.plan.sessions.length}-day week</div></div>
    <div class="stack">
    ${u.plan.sessions.map(s => `<div class="card">
      <div class="spread" onclick="openSession('${s.id}')" style="cursor:pointer">
        <div class="sess"><div class="icn ${s.done?'icn-done':s.kind==='run'?'icn-run':'icn-gym'}">${s.done?icon('check',21):sessIcon(s)}</div>
          <div><div class="b">${esc(s.title)}</div>
            <div class="small muted">${DAYNAMES[s.day]}${s.kind==='run'?' · '+s.dist:''}${s.missed?' · <span style="color:var(--crit)">missed</span>':''}</div></div></div>
        <span class="muted">${icon('chevron',18)}</span></div>
      ${s.kind==='gym' ? `<div class="divider" style="margin:11px 0"></div>` + s.exercises.map((e,i) => `
        <div class="spread" style="padding:6px 0">
          <div class="small">${esc(ex(e.exId).name)} <span class="muted">· ${e.sets}×${e.reps}</span></div>
          <button class="btn-sm btn btn-line" style="font-size:11.5px;padding:5px 11px" onclick="openSwap('${s.id}',${i})">${icon('swap',13)} Swap</button>
        </div>`).join('')
      : `<div class="divider" style="margin:11px 0"></div>` + s.struct.map(t=>`<div class="cue">${esc(t)}</div>`).join('')}
    </div>`).join('')}
    </div>
    <div class="stack" style="margin-top:14px">
      <button class="btn btn-ghost" onclick="regenWeek()">${icon('refresh',17)} Regenerate my week</button>
      <button class="btn btn-line" onclick="simulateMiss()">Demo: simulate a missed session</button>
    </div>
    <p class="small muted" style="margin-top:10px;text-align:center">Miss a session and your week reshuffles itself. Swap or remove anything that isn’t working — we’ll ask why, and use it.</p>`;
}
function regenWeek(){ const u = activeUser(); u.plan = generateWeek(u.profile, u.weekNum, u.prefs);
  API.saveProgram(u); toast('Fresh week generated'); renderClient(); }
function simulateMiss(){
  const u = activeUser();
  let guard = 0;
  while(!u.plan.sessions.some(s => s.day < u.simDay) && guard++ < 7) u.simDay = Math.min(u.simDay + 1, 6);
  const past = u.plan.sessions.filter(s => s.day < u.simDay && !s.missed);
  if(!past.length){ toast('Nothing left to miss this week'); return; }
  past[past.length - 1].done = false;
  const r = reshuffleMissed(u);
  CV.moved = r;
  toast(r ? (r.moved ? `Moved ${r.title} → ${DAYNAMES[r.to]}` : `${r.title} let go — week rebalanced`) : 'Week already balanced');
  CV.tab = 'today'; renderClient();
}

/* ---------- swap & remove, with a required reason ---------- */
function openSwap(sid, i){
  const u = activeUser();
  const s = u.plan.sessions.find(x => x.id === sid);
  CV.swap = {sid, i, exId:s.exercises[i].exId, mode:'pick', pick:null, reason:null, note:''};
  renderSwapSheet();
}

function renderSwapSheet(){
  const u = activeUser(), S = CV.swap;
  const cur = ex(S.exId);
  const alts = availableExercises(u.profile, u.prefs).filter(e => e.pattern === cur.pattern && e.id !== cur.id);

  if(S.mode === 'pick') return sheet(`
    <h3 style="font-weight:700;margin-bottom:2px">Swap ${esc(cur.name)}</h3>
    <p class="small muted" style="margin-bottom:14px">Alternatives that train the same thing — ${esc(cur.pattern)} · ${cur.muscles.join(', ')}</p>
    <div class="stack">${alts.length ? alts.map(a => `<button class="opt ${S.pick===a.id?'on':''}" onclick="CV.swap.pick='${a.id}';renderSwapSheet()">
        <span class="oicn">${icon('lift',19)}</span>
        <span style="flex:1"><div class="t">${esc(a.name)}</div>
          <div class="d">${a.muscles.join(' · ')} · ${a.equip.map(q=>EQUIP[q]).slice(0,2).join(', ')}</div></span>
        ${S.pick===a.id?`<span style="color:var(--teal)">${icon('check',18)}</span>`:''}</button>`).join('')
      : '<p class="muted small">No alternatives available with your current equipment.</p>'}</div>
    <div class="stack" style="margin-top:16px">
      <button class="btn btn-primary" ${S.pick?'':'disabled style="opacity:.4"'} onclick="CV.swap.mode='reason';renderSwapSheet()">Continue</button>
      <button class="btn btn-line" onclick="CV.swap.mode='remove';CV.swap.reason=null;renderSwapSheet()">${icon('close',16)} Remove from future programs instead</button>
    </div>`);

  if(S.mode === 'reason') return sheet(`
    <h3 style="font-weight:700;margin-bottom:2px">Why are you swapping?</h3>
    <p class="small muted" style="margin-bottom:14px">This is the part that makes next week better — the engine uses your reason, it doesn’t just file it away.</p>
    <div class="stack">${SWAP_REASONS.map(r => `<button class="opt ${S.reason===r.id?'on':''}" onclick="CV.swap.reason='${r.id}';renderSwapSheet()">
        <span style="flex:1"><div class="t">${esc(r.label)}</div>
          ${S.reason===r.id?`<div class="d" style="color:var(--teal)">${esc(r.effect)}</div>`:''}</span></button>`).join('')}</div>
    <textarea class="ob-input" style="margin-top:12px;min-height:60px;resize:none"
      placeholder="Anything else? (optional)" oninput="CV.swap.note=this.value">${esc(S.note)}</textarea>
    <div class="stack" style="margin-top:14px">
      <button class="btn btn-primary" ${S.reason?'':'disabled style="opacity:.4"'} onclick="confirmSwap()">Confirm swap</button>
      <button class="btn btn-line" onclick="CV.swap.mode='pick';CV.swap.reason=null;renderSwapSheet()">${icon('back',15)} Back</button>
    </div>`);

  const chosen = REMOVE_REASONS.find(r => r.id === S.reason);
  return sheet(`
    <h3 style="font-weight:700;margin-bottom:2px">Remove ${esc(cur.name)}</h3>
    <p class="small muted" style="margin-bottom:14px">This takes it out of every future program, not just today. Tell us why so we replace it sensibly.</p>
    <div class="stack">${REMOVE_REASONS.map(r => `<button class="opt ${S.reason===r.id?'on':''}" onclick="CV.swap.reason='${r.id}';renderSwapSheet()">
        <span style="flex:1"><div class="t">${esc(r.label)}</div></span>
        ${r.flag && u.profile.tier !== 'basic' ? `<span class="chip tag-warn">coach alerted</span>` : ''}</button>`).join('')}</div>
    <textarea class="ob-input" style="margin-top:12px;min-height:60px;resize:none"
      placeholder="${u.profile.tier === 'basic' ? 'Add a note for your own records (optional)' : 'Tell your coach a bit more (optional)'}"
      oninput="CV.swap.note=this.value">${esc(S.note)}</textarea>
    ${chosen && chosen.flag && u.profile.tier !== 'basic'
      ? `<p class="small row" style="color:var(--warn);margin-top:10px">${icon('alert',14)} Coach Ash will be notified so they can check in with you.</p>` : ''}
    <div class="stack" style="margin-top:14px">
      <button class="btn btn-primary" ${S.reason?'':'disabled style="opacity:.4"'} onclick="confirmRemove()">Remove from my programs</button>
      <button class="btn btn-line" onclick="CV.swap.mode='pick';CV.swap.reason=null;renderSwapSheet()">${icon('back',15)} Back</button>
    </div>`);
}

function confirmSwap(){
  const u = activeUser(), S = CV.swap;
  const s = u.plan.sessions.find(x => x.id === S.sid);
  const from = ex(S.exId), to = ex(S.pick);
  const reason = SWAP_REASONS.find(r => r.id === S.reason);
  s.exercises[S.i].exId = S.pick;
  u.prefs.swaps.push({exId:S.exId, toId:S.pick, reason:S.reason, note:S.note, date:new Date().toISOString()});
  API.saveProgram(u);
  API.savePreference(u, S.exId, 'swapped', S.reason, S.note, S.pick);
  if(u.profile.tier !== 'basic'){
    const m = `Swapped ${from.name} → ${to.name}. Reason: ${reason.label}.${S.note ? ' “' + S.note + '”' : ''}`;
    u.msgs.push({from:'client', text:m, time:nowStamp(), seenByCoach:false});
    API.sendMessage(u, 'client', m);
  }
  CV.swap = null; closeSheet(); renderClient();
  toast(reason.effect);
}

function confirmRemove(){
  const u = activeUser(), S = CV.swap;
  const e = ex(S.exId);
  const reason = REMOVE_REASONS.find(r => r.id === S.reason);
  u.prefs.removed.push({exId:S.exId, reason:S.reason, note:S.note, date:new Date().toISOString()});
  API.savePreference(u, S.exId, 'removed', S.reason, S.note, null);

  const doneDays = u.plan.sessions.filter(x => x.done).map(x => x.day);
  u.plan = generateWeek(u.profile, u.weekNum, u.prefs);
  u.plan.sessions.forEach(x => { if(doneDays.includes(x.day)) x.done = true; });
  API.saveProgram(u);

  if(reason.flag){
    const flagText = `Removed ${e.name} — ${reason.label.toLowerCase()}`;
    u.flags.push({type:'note', text:flagText, time:nowStamp()});
    API.addFlag(u, 'note', flagText);
  }
  if(u.profile.tier !== 'basic'){
    const m = `Removed ${e.name} from my programs. Reason: ${reason.label}.${S.note ? ' “' + S.note + '”' : ''}`;
    u.msgs.push({from:'client', text:m, time:nowStamp(), seenByCoach:false});
    API.sendMessage(u, 'client', m);
    if(reason.flag){
      const reply = `Thanks for flagging that, ${u.profile.name}. I’ve taken ${e.name} out and swapped in something that trains the same pattern without loading it. Let’s talk it through.`;
      u.msgs.push({from:'coach', text:reply, time:nowStamp(), seenByClient:false});
      API.sendMessage(u, 'coach', reply);
    }
  }
  CV.swap = null; closeSheet(); CV.tab = 'plan'; renderClient();
  toast(`${e.name} removed — week rebuilt`);
}

function restoreExercise(exId){
  const u = activeUser();
  u.prefs.removed = u.prefs.removed.filter(r => r.exId !== exId);
  u.plan = generateWeek(u.profile, u.weekNum, u.prefs);
  API.saveProgram(u); API.deletePreference(u, exId);
  renderClient(); toast(`${ex(exId).name} is back in the mix`);
}
