/* ============ CADENCE — client: progress, coach chat, profile ============ */

function weekKey(d){ const dt = new Date(d); const day = (dt.getDay()+6)%7; const mon = new Date(dt - day*864e5);
  return mon.toISOString().slice(0,10); }
function weekLabel(k){ const d = new Date(k); return d.toLocaleDateString(undefined,{day:'numeric',month:'short'}); }

function renderProgress(u){
  const logs = u.logs.slice().sort((a,b)=> new Date(a.date)-new Date(b.date));
  // consistency by week
  const byWeek = {};
  logs.forEach(l => { const k = weekKey(l.date); byWeek[k] = (byWeek[k]||0)+1; });
  const weeks = Object.keys(byWeek).sort().slice(-8);
  // lift options
  const liftIds = [...new Set(logs.filter(l=>l.kind==='gym').flatMap(l=>l.entries.map(e=>e.exId)))];
  if(!CV.progressEx || !liftIds.includes(CV.progressEx)) CV.progressEx = liftIds[0];
  const runs = logs.filter(l => l.kind==='run' && l.timeMin > 0 && l.distKm >= 4);
  const totalSessions = logs.length;
  const avgPerWeek = weeks.length ? (weeks.reduce((a,k)=>a+byWeek[k],0)/weeks.length).toFixed(1) : '0';
  const thisWk = byWeek[weeks[weeks.length-1]] || 0, prevWk = byWeek[weeks[weeks.length-2]] || 0;
  const totalVol = logs.filter(l=>l.kind==='gym').reduce((a,l)=>a+l.entries.reduce((b,e)=>b+e.sets.reduce((c,s)=>c+(s.done?(s.w||0)*(s.r||0):0),0),0),0);
  const totalKm = logs.filter(l=>l.kind==='run').reduce((a,l)=>a+(l.distKm||0),0);
  const pbList = Object.entries(u.pbs).filter(([k])=>k!=='run5k');

  return `<div class="apphead"><h1>Progress</h1><div class="small muted">${totalSessions} sessions since you joined ${esc(u.joined)}</div></div>
    <div class="tiles">
      <div class="tile"><div class="v">${totalSessions}</div><div class="l">Sessions completed</div></div>
      <div class="tile"><div class="v">${avgPerWeek}</div><div class="l">Avg sessions / week</div>
        <div class="d ${thisWk>=prevWk?'up':'dn'}">${thisWk>=prevWk?'▲':'▼'} ${thisWk} this week</div></div>
      <div class="tile"><div class="v">${(totalVol/1000).toFixed(1)}<span style="font-size:14px">t</span></div><div class="l">Total weight lifted</div></div>
      <div class="tile"><div class="v">${totalKm.toFixed(0)}<span style="font-size:14px">km</span></div><div class="l">Distance run</div></div>
    </div>

    <div class="card" style="margin-top:12px">
      <div class="spread"><span class="b">Consistency</span><span class="small muted">sessions per week</span></div>
      <div id="ch-consistency" style="margin-top:10px"></div>
      <p class="small muted" style="margin-top:8px">Target line is your planned ${u.profile.days.length} sessions a week. Consistency beats intensity — this is the chart that predicts results.</p>
    </div>

    ${liftIds.length ? `<div class="card" style="margin-top:12px">
      <div class="spread" style="margin-bottom:8px"><span class="b">Strength trend</span>
        <select id="exsel" class="libsel" onchange="CV.progressEx=this.value;renderClient()">
          ${liftIds.map(id=>`<option value="${id}" ${CV.progressEx===id?'selected':''}>${esc(ex(id).name)}</option>`).join('')}
        </select></div>
      <div id="ch-strength"></div>
      <p class="small muted" style="margin-top:8px">Top set weight and estimated 1-rep max over time.</p>
    </div>`:''}

    ${runs.length>1 ? `<div class="card" style="margin-top:12px">
      <div class="spread"><span class="b">Running pace</span><span class="small muted">min / km</span></div>
      <div id="ch-run" style="margin-top:10px"></div>
      <p class="small muted" style="margin-top:8px">Lower is faster. You've taken <b>${((runs[0].timeMin/runs[0].distKm)-(runs[runs.length-1].timeMin/runs[runs.length-1].distKm)).toFixed(2)} min/km</b> off your pace since starting.</p>
    </div>`:''}

    <div class="card" style="margin-top:12px">
      <span class="b row">${icon('medal',17)} Personal bests</span>
      ${u.pbs.run5k ? `<div class="spread" style="padding:8px 0;border-bottom:1px solid var(--line)">
        <span class="small b">5k run</span><span class="small b" style="color:var(--violet);font-variant-numeric:tabular-nums">${fmtTime(u.pbs.run5k.timeMin)}</span></div>`:''}
      ${pbList.length ? pbList.map(([id,p]) => `<div class="spread" style="padding:8px 0;border-bottom:1px solid var(--line)">
        <span class="small">${esc(ex(id)?ex(id).name:id)}</span>
        <span class="small b" style="font-variant-numeric:tabular-nums">${p.w}kg × ${p.r} <span class="muted" style="font-weight:400">· e1RM ${p.e1rm}kg</span></span></div>`).join('')
      : '<p class="small muted" style="margin-top:6px">Log a few sessions and your bests will appear here.</p>'}
    </div>

    <div class="card" style="margin-top:12px">
      <div class="spread" style="margin-bottom:8px"><span class="b">Recent sessions</span><span class="small muted">${logs.length} total</span></div>
      <table class="dtable"><thead><tr><th>Date</th><th>Session</th><th>RPE</th></tr></thead><tbody>
      ${logs.slice(-6).reverse().map(l => `<tr><td>${new Date(l.date).toLocaleDateString(undefined,{day:'numeric',month:'short'})}</td>
        <td>${esc(l.title)}${l.kind==='run'&&l.distKm?` <span class="muted">${l.distKm}km</span>`:''}</td>
        <td>${l.rpe??'—'}${l.pain>=4?' <span class="chip tag-crit" style="padding:1px 6px">pain</span>':''}</td></tr>`).join('')}
      </tbody></table></div>`;
}

function mountProgressCharts(u){
  const logs = u.logs.slice().sort((a,b)=> new Date(a.date)-new Date(b.date));
  const byWeek = {}; logs.forEach(l => { const k = weekKey(l.date); byWeek[k] = (byWeek[k]||0)+1; });
  const weeks = Object.keys(byWeek).sort().slice(-8);
  const cEl = $('ch-consistency');
  if(cEl) barChart(cEl, {bars: weeks.map((k,i)=>({x:weekLabel(k), y:byWeek[k], hl:i===weeks.length-1})),
    target:u.profile.days.length, yFmt:v=>v, h:160});

  const sEl = $('ch-strength');
  if(sEl && CV.progressEx){
    const pts = [];
    logs.filter(l=>l.kind==='gym').forEach(l => {
      const en = l.entries.find(e=>e.exId===CV.progressEx); if(!en) return;
      const done = en.sets.filter(s=>s.done && s.w>0); if(!done.length) return;
      const top = done.reduce((a,s)=> s.w>a.w?s:a, done[0]);
      pts.push({x:new Date(l.date).toLocaleDateString(undefined,{day:'numeric',month:'short'}), w:top.w, e:e1rm(top.w, top.r||8)});
    });
    if(pts.length>1) lineChart(sEl, {series:[
      {name:'Top set', color:CH.s1, points:pts.map(p=>({x:p.x, y:p.w}))},
      {name:'Est. 1RM', color:CH.s2, points:pts.map(p=>({x:p.x, y:p.e}))}], yFmt:v=>v+'kg', h:200});
    else sEl.innerHTML = '<p class="small muted">Log this lift twice to see a trend.</p>';
  }

  const rEl = $('ch-run');
  if(rEl){
    const runs = logs.filter(l=>l.kind==='run' && l.timeMin>0 && l.distKm>=4);
    if(runs.length>1) lineChart(rEl, {series:[{name:'Pace', color:CH.s1,
      points:runs.map(l=>({x:new Date(l.date).toLocaleDateString(undefined,{day:'numeric',month:'short'}), y:+(l.timeMin/l.distKm).toFixed(2)}))}],
      yFmt:v=>fmtTime(v), h:180});
  }
}

/* ---------- coach chat ---------- */
function renderCoachTab(u){
  const locked = u.profile.tier === 'basic';
  if(locked) return `<div class="apphead"><h1>Your coach</h1></div>
    <div class="card" style="text-align:center;padding:28px 18px">
      <div style="color:var(--violet);display:flex;justify-content:center">${icon('chat',34)}</div>
      <h3 style="font-weight:800;margin:10px 0 6px">Coaching is on Personal & up</h3>
      <p class="small muted" style="margin-bottom:16px">Upgrade to message Coach Ash, get weekly program updates based on your achievements, and unlock the full exercise library.</p>
      <button class="btn btn-primary" onclick="CV.tab='profile';renderClient();toast('Choose a plan below')">See plans</button></div>
    <div class="card" style="margin-top:12px;background:var(--violet-soft);box-shadow:none">
      <div class="small" style="color:var(--ink2)"><span class="b">Meanwhile:</span> your program still auto-updates every week based on the sessions you log — no coach needed for that.</div></div>`;
  return `<div class="apphead spread"><div><h1>Coach Ash</h1>
      <div class="small muted">Usually replies within a few hours${u.profile.tier==='coaching'?' · weekly video check-in Fri 6pm':''}</div></div>
      <div class="avatar" style="background:var(--grad)">A</div></div>
    ${zoomCard(u)}
    ${u.checkinDue ? `<div class="card" style="background:var(--pink-soft);box-shadow:none;margin-bottom:12px;margin-top:12px">
      <div class="spread"><div class="small"><span class="b">${icon('video',15)} Weekly check-in ready.</span> Ash left you a video reviewing this week.</div>
      <button class="btn-sm btn btn-primary" style="width:auto" onclick="openCall('client','${u.id}')">${iconFill('play',13)} Join</button></div></div>`:''}
    <div class="card"><div class="msgs" id="msgs">
      ${u.msgs.length ? u.msgs.map(m => `<div class="msg ${m.from}">${esc(m.text)}<div class="mt">${esc(m.time)}</div></div>`).join('')
      : '<p class="small muted" style="text-align:center;padding:18px">No messages yet — say hi to your coach</p>'}
    </div>
    <div class="chatbox"><input id="chatin" placeholder="Ask a question…" onkeydown="if(event.key==='Enter')sendMsg()">
      <button class="send" onclick="sendMsg()">${icon('send',18)}</button></div></div>
    ${u.profile.tier==='coaching' ? `<button class="btn btn-ghost" style="margin-top:12px" onclick="toast('Demo — photo / video upload')">${icon('camera',17)} Send a photo or form video</button>`:''}
    <div class="card" style="margin-top:12px"><span class="b">Quick questions</span>
      <div class="stack" style="margin-top:8px">
        ${['Can I swap tomorrow’s run for a gym session?','How do I know if the weight is too heavy?','I’m travelling next week — what should I do?'].map(q =>
          `<button class="btn btn-line btn-sm" style="width:100%;justify-content:flex-start;text-align:left;font-weight:500" onclick="quickAsk('${esc(q).replace(/'/g,'&#39;')}')">${esc(q)}</button>`).join('')}
      </div></div>`;
}
function sendMsg(){
  const el = $('chatin'); const t = el.value.trim(); if(!t) return;
  const u = activeUser();
  u.msgs.push({from:'client', text:t, time:nowStamp(), seenByCoach:false});
  API.sendMessage(u, 'client', t);
  el.value = ''; renderClient();
  setTimeout(()=>{ const c = $('msgs'); if(c) c.scrollTop = c.scrollHeight; }, 30);
  toast('Sent to Coach Ash');
}
function quickAsk(q){ const u = activeUser(); u.msgs.push({from:'client', text:q, time:nowStamp(), seenByCoach:false});
  API.sendMessage(u, 'client', q); renderClient(); toast('Sent to Coach Ash'); }

/* ---------- profile & settings ---------- */
function renderProfile(u){
  const P = u.profile;
  return `<div class="apphead"><h1>Profile</h1></div>
    <div class="card sess">
      <div class="avatar" style="background:linear-gradient(135deg,var(--violet),var(--pink));width:52px;height:52px;font-size:19px">${esc(P.name[0]||'?')}</div>
      <div style="flex:1"><div class="b" style="font-size:17px">${esc(P.name)}</div>
        <div class="small muted">${P.age?P.age+' · ':''}${GOALS.find(g=>g.id===P.goal)?.label} · joined ${esc(u.joined)}</div></div></div>

    <div class="card" style="margin-top:12px"><span class="b">Your setup</span>
      <div class="divider" style="margin:10px 0"></div>
      ${[['Training type', FOCUS.find(f=>f.id===P.focus).label],
         ['Training days', P.days.map(d=>DAYNAMES[d]).join(', ')],
         ['Session length', P.sessionLength + ' min'],
         ['Equipment', EQUIP_OPTS.find(e=>e.id===P.equip).label],
         ['Experience', EXPERIENCE.find(e=>e.id===P.experience).label],
         ['Injuries flagged', P.injuries.length ? P.injuries.map(i=>INJURY_OPTS.find(o=>o.id===i).label).join(', ') : 'None']]
        .map(([k,v])=>`<div class="spread" style="padding:6px 0"><span class="small muted">${k}</span><span class="small b">${esc(v)}</span></div>`).join('')}
      <button class="btn btn-ghost" style="margin-top:10px" onclick="openEditSetup()">Edit & regenerate program</button></div>

    ${renderPlanSection(u)}

    <div class="card" style="margin-top:12px"><span class="b">Notifications</span>
      <div class="divider" style="margin:10px 0"></div>
      ${[['workout','Time to work out','Your planned session for the day'],
         ['goals','Goal achieved','Steps, sleep, run times, personal bests'],
         ['program','Program updates','When your week changes'],
         ['summary','Weekly summary','Sunday recap of your week'],
         ['recovery','Recovery day reminders','Stretch & sleep nudges']]
        .map(([k,t,d])=>`<div class="spread" style="padding:8px 0">
          <div><div class="small b">${t}</div><div class="small muted">${d}</div></div>
          <div class="tgl ${u.notifications[k]?'on':''}" onclick="activeUser().notifications['${k}']=!activeUser().notifications['${k}'];API.saveNotifications(activeUser());renderClient()"></div></div>`).join('')}</div>

    ${renderIntegrations(u)}
    ${renderTrainingPrefs(u)}

    <div class="stack" style="margin-top:12px">
      <button class="btn btn-line" onclick="startOnboarding()">${icon('refresh',16)} Restart onboarding (demo)</button>
      <button class="btn btn-line" onclick="switchDemoUser()">${icon('user',16)} Switch demo client</button></div>
    <p class="small muted" style="text-align:center;margin-top:14px">Cadence · demo prototype</p>`;
}
/* Everything the client has swapped or removed, with an undo. */
function renderTrainingPrefs(u){
  const removed = u.prefs.removed || [], swaps = u.prefs.swaps || [];
  if(!removed.length && !swaps.length) return '';
  return `<div class="card" style="margin-top:12px"><span class="b">Training preferences</span>
    <p class="small muted" style="margin:2px 0 10px">What you've told us, and what we did with it.</p>
    ${removed.length ? `<div class="small b" style="margin-bottom:6px">Removed from programs</div>
      <div class="stack" style="margin-bottom:12px">${removed.map(r => `<div class="card card-solid" style="padding:11px 13px">
        <div class="spread"><div><div class="small b">${esc(ex(r.exId) ? ex(r.exId).name : r.exId)}</div>
          <div class="small muted">${esc((REMOVE_REASONS.find(x=>x.id===r.reason)||{label:r.reason}).label)}</div></div>
          <button class="link small" onclick="restoreExercise('${r.exId}')">Undo</button></div></div>`).join('')}</div>` : ''}
    ${swaps.length ? `<div class="small b" style="margin-bottom:6px">Recent swaps</div>
      <div class="stack">${swaps.slice(-4).reverse().map(sw => `<div class="card card-solid" style="padding:11px 13px">
        <div class="small b">${esc(ex(sw.exId)?ex(sw.exId).name:sw.exId)} → ${esc(ex(sw.toId)?ex(sw.toId).name:sw.toId)}</div>
        <div class="small muted">${esc((SWAP_REASONS.find(x=>x.id===sw.reason)||{label:sw.reason}).label)}</div></div>`).join('')}</div>` : ''}
  </div>`;
}

/* ---------- plans: what you're on, and exactly what you'd gain ---------- */
function renderPlanSection(u){
  const cur = u.profile.tier;
  const curIdx = TIER_ORDER.indexOf(cur);
  const d = TIER_DETAIL[cur];
  const next = TIER_ORDER[curIdx + 1];

  return `<div class="card" style="margin-top:12px">
    <div class="spread"><span class="b">Your plan</span>
      <button class="link small" onclick="openPlanCompare()">Compare all plans</button></div>

    <div class="card card-solid" style="margin-top:10px;padding:14px">
      <div class="spread"><div>
        <div class="row" style="gap:7px"><span class="b" style="font-size:17px">${d.name}</span>
          <span class="chip tag-brand">current</span></div>
        <div class="small muted" style="margin-top:2px">${esc(d.line)}</div></div>
        <div style="text-align:right"><div class="b" style="font-size:16px">${d.price}</div>
          <div class="small muted">${d.per}</div></div></div>
    </div>

    ${next ? (() => {
      const nd = TIER_DETAIL[next], gains = tierGains(cur, next);
      return `<div style="margin-top:14px">
        <div class="spread" style="margin-bottom:8px">
          <span class="b small">Move up to ${nd.name}</span>
          <span class="small muted">${nd.price} ${nd.per}</span></div>
        <p class="small muted" style="margin-bottom:10px">${esc(nd.best)}</p>
        <div class="stack" style="gap:8px">${gains.map(f => `
          <div class="row" style="align-items:flex-start;gap:9px">
            <span style="color:var(--teal);margin-top:1px">${icon('check',16)}</span>
            <div><div class="small b">${esc(f.name)}</div>
              <div class="small muted">${esc(f.why)}</div></div></div>`).join('')}</div>
        <button class="btn btn-primary" style="margin-top:14px" onclick="setTier('${next}')">
          Upgrade to ${nd.name} — ${nd.price}${nd.per === 'per week' ? '/wk' : ''}</button>
        <p class="small muted" style="text-align:center;margin-top:8px">Change or cancel any time. Your program carries over.</p>
      </div>`;
    })() : `<p class="small muted" style="margin-top:12px">You're on everything Cadence offers. ${esc(d.best)}</p>`}

    ${curIdx > 0 ? `<button class="link small" style="margin-top:14px" onclick="openPlanCompare()">
      Looking to spend less? See what ${TIER_DETAIL[TIER_ORDER[curIdx-1]].name} includes</button>` : ''}
  </div>`;
}

/** Full side-by-side matrix. */
function openPlanCompare(){
  const u = activeUser(), cur = u.profile.tier;
  const dot = (has, tier) => has
    ? `<span style="color:${tier===cur?'var(--teal)':'var(--ink2)'}">${icon('check',15)}</span>`
    : `<span class="muted" style="opacity:.35">—</span>`;
  sheet(`
    <h3 style="font-weight:700;margin-bottom:2px">Compare plans</h3>
    <p class="small muted" style="margin-bottom:14px">Every line here is something the app actually gates — nothing is marketing.</p>

    <div class="stack" style="gap:8px">${TIER_ORDER.map(t => {
      const d = TIER_DETAIL[t];
      return `<div class="tier ${t===cur?'on':''}" style="padding:14px">
        <div class="spread"><div class="row" style="gap:7px">
          <span class="b">${d.name}</span>
          ${t===cur ? '<span class="chip tag-brand">current</span>' : `<span class="chip tag-line">${d.tag}</span>`}</div>
          <div style="text-align:right"><span class="b">${d.price}</span>
            <span class="small muted"> ${d.per === 'per week' ? '/wk' : ''}</span></div></div>
        <div class="small muted" style="margin-top:4px">${esc(d.best)}</div>
        ${t !== cur ? `<button class="btn btn-sm ${TIER_ORDER.indexOf(t) > TIER_ORDER.indexOf(cur) ? 'btn-primary' : 'btn-line'}"
          style="width:100%;margin-top:10px" onclick="setTier('${t}');closeSheet()">
          ${TIER_ORDER.indexOf(t) > TIER_ORDER.indexOf(cur) ? 'Upgrade' : 'Switch'} to ${d.name}</button>` : ''}
      </div>`; }).join('')}</div>

    <table class="dtable" style="margin-top:20px">
      <thead><tr><th style="width:49%"></th>
        ${TIER_ORDER.map(t => `<th style="text-align:center;font-size:10px;letter-spacing:.04em;${t===cur?'color:var(--teal)':''}">${TIER_DETAIL[t].name}</th>`).join('')}</tr></thead>
      <tbody>
      ${TIER_FEATURES.map(g => `
        <tr><td colspan="4" style="padding-top:16px;border:0">
          <span class="small b" style="text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">${g.group}</span></td></tr>
        ${g.items.map(f => `<tr>
          <td><div class="small b">${esc(f.name)}</div>
            <div class="small muted" style="font-size:11.5px">${esc(f.why)}</div></td>
          ${TIER_ORDER.map(t => `<td style="text-align:center">${dot(f.tiers.includes(t), t)}</td>`).join('')}
        </tr>`).join('')}`).join('')}
      </tbody></table>

    <button class="btn btn-line" style="margin-top:18px" onclick="closeSheet()">Close</button>`);
}

function setTier(id){
  const u = activeUser(), was = u.profile.tier;
  u.profile.tier = id; API.saveProfile(u);
  const up = TIER_ORDER.indexOf(id) > TIER_ORDER.indexOf(was);
  const gains = up ? tierGains(was, id) : [];
  renderClient();
  toast(up ? `Welcome to ${TIER_DETAIL[id].name} — ${gains.length} things just unlocked` : `Switched to ${TIER_DETAIL[id].name}`);
}
function switchDemoUser(){
  sheet(`<h3 style="font-weight:800;margin-bottom:10px">Switch demo client</h3>
    <div class="stack">${DB.users.map(u => `<button class="opt ${DB.activeUserId===u.id?'on':''}" onclick="DB.activeUserId='${u.id}';CV.reshuffled=false;CV.moved=null;closeSheet();CV.tab='today';renderClient()">
      <span class="avatar" style="background:${avatarColor(u.id)};width:36px;height:36px;font-size:14px">${esc(u.profile.name[0])}</span>
      <span><div class="t">${esc(u.profile.name)}, ${u.profile.age}</div><div class="d">${FOCUS.find(f=>f.id===u.profile.focus).label} · ${TIER_DETAIL[u.profile.tier].name} · week ${u.weekNum}</div></span></button>`).join('')}</div>`);
}
function openEditSetup(){
  const P = activeUser().profile;
  sheet(`<h3 style="font-weight:800;margin-bottom:2px">Edit your setup</h3>
    <p class="small muted" style="margin-bottom:14px">Changes regenerate your week instantly.</p>
    <p class="b small" style="margin-bottom:6px">Training days</p>
    <div class="daypick">${DAYNAMES.map((n,i)=>`<button class="${P.days.includes(i)?'on':''}" onclick="editDay(${i})">${n[0]}</button>`).join('')}</div>
    <p class="b small" style="margin:14px 0 6px">Session length</p>
    <div class="pill-toggle">${[30,45,60].map(m=>`<button class="${P.sessionLength===m?'on':''}" onclick="editSet('sessionLength',${m})">${m} min</button>`).join('')}</div>
    <p class="b small" style="margin:14px 0 6px">Training type</p>
    <div class="pill-toggle">${FOCUS.map(f=>`<button class="${P.focus===f.id?'on':''}" onclick="editSet('focus','${f.id}')">${f.label.split(' —')[0]}</button>`).join('')}</div>
    <p class="b small" style="margin:14px 0 6px">Equipment</p>
    <div class="pill-toggle">${EQUIP_OPTS.map(e=>`<button class="${P.equip===e.id?'on':''}" onclick="editSet('equip','${e.id}')">${e.label.split(' /')[0]}</button>`).join('')}</div>
    <p class="b small" style="margin:14px 0 6px">Injuries to work around</p>
    <div class="grid2">${INJURY_OPTS.map(i=>`<button class="opt ${P.injuries.includes(i.id)?'on':''}" style="padding:10px" onclick="editInj('${i.id}')"><span class="t" style="font-size:13.5px">${i.label}</span></button>`).join('')}</div>
    <button class="btn btn-primary" style="margin-top:16px" onclick="closeSheet();toast('Program regenerated ✨')">Done</button>`);
}
function editSet(k,v){ const u = activeUser(); u.profile[k]=v; u.plan = generateWeek(u.profile, u.weekNum);
  API.saveProfile(u); API.saveProgram(u); openEditSetup(); renderClient(); reopenSheetFix(); }
function editDay(i){ const D = activeUser().profile.days; D.includes(i)?D.splice(D.indexOf(i),1):D.push(i); D.sort((a,b)=>a-b);
  if(D.length<1) D.push(i); const u=activeUser(); u.plan = generateWeek(u.profile,u.weekNum);
  API.saveProfile(u); API.saveProgram(u); openEditSetup(); renderClient(); reopenSheetFix(); }
function editInj(id){ const I = activeUser().profile.injuries; I.includes(id)?I.splice(I.indexOf(id),1):I.push(id);
  const u=activeUser(); u.plan = generateWeek(u.profile,u.weekNum);
  API.saveProfile(u); API.saveProgram(u); openEditSetup(); renderClient(); reopenSheetFix(); }
function reopenSheetFix(){ $('sheetwrap').classList.add('open'); }
/* Distinct, dark-surface-legible avatar colours — deterministic per client so the
   same person is always the same colour in the app and the coach portal. */
const AVATAR_COLORS = ['#8E6BFF','#FF6BA8','#38DCD6','#F59E0B','#4ADE80','#60A5FA','#F472B6','#A78BFA'];
function avatarColor(id){
  const fixed = {mia:'#8E6BFF', sophie:'#FF6BA8', jess:'#38DCD6',
                 test_basic:'#F59E0B', test_personal:'#4ADE80', test_coaching:'#60A5FA', you:'#A78BFA'};
  if(fixed[id]) return fixed[id];
  let h = 0; for(let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/* ---------- sheet + toast ---------- */
function sheet(html){ $('sheet').innerHTML = '<div class="grab"></div>' + html; $('sheetwrap').classList.add('open'); }
function closeSheet(){ $('sheetwrap').classList.remove('open'); }
let toastT;
function toast(msg){ const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove('show'), 2400); }
