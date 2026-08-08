/* ============ CADENCE — coach portal (reads/writes the same DB) ============ */
const CO = { tab:'dashboard', clientId:null, libQ:'', libPattern:'All' };

function renderCoach(){
  const tabs = [['dashboard','Dashboard'],['clients','Clients'],['inbox','Inbox'],['library','Exercise library'],['programs','Program builder']];
  const unread = DB.users.reduce((a,u)=>a+u.msgs.filter(m=>m.from==='client' && !m.seenByCoach).length, 0);
  $('coachhead').innerHTML = tabs.map(([id,l]) =>
    `<button class="cn ${CO.tab===id?'on':''}" onclick="CO.tab='${id}';CO.clientId=null;renderCoach()">${l}${id==='inbox'&&unread?` <span class="chip tag-crit" style="padding:0 6px;margin-left:2px">${unread}</span>`:''}</button>`).join('');
  const body = CO.clientId ? coachClientDetail(DB.users.find(u=>u.id===CO.clientId))
    : {dashboard:coachDashboard, clients:coachClients, inbox:coachInbox, library:coachLibrary, programs:coachPrograms}[CO.tab]();
  $('coachbody').innerHTML = body;
  if(CO.clientId){
    mountCoachCharts(DB.users.find(u=>u.id===CO.clientId));
    const c = $('convoscroll'); if(c) c.scrollTop = c.scrollHeight;   // land on the newest message
  }
  if(CO.tab==='dashboard' && !CO.clientId) mountDashCharts();
  if(typeof syncTopbarHeight === 'function') syncTopbarHeight();
  window.scrollTo({top:0});
}

const adherence = u => {
  const logs = u.logs; const wk = {}; logs.forEach(l => { const k = weekKey(l.date); wk[k]=(wk[k]||0)+1; });
  const ks = Object.keys(wk).sort().slice(-4);
  if(!ks.length) return 0;
  return Math.round(ks.reduce((a,k)=>a+Math.min(wk[k]/u.profile.days.length,1),0)/ks.length*100);
};
const lastRPE = u => { const l = u.logs[u.logs.length-1]; return l ? l.rpe : null; };

function coachDashboard(){
  const clients = DB.users;
  const flagged = clients.filter(u => u.flags.length);
  const unreadMsgs = clients.flatMap(u => u.msgs.filter(m=>m.from==='client' && !m.seenByCoach).map(m=>({u,m})));
  const avgAdh = Math.round(clients.reduce((a,u)=>a+adherence(u),0)/clients.length);
  const sessionsThisWeek = clients.reduce((a,u)=>a+u.logs.filter(l=>weekKey(l.date)===weekKey(new Date())).length,0);
  return `<div class="spread"><div><h1 style="font-size:24px;font-weight:800">Coach dashboard</h1>
      <p class="muted small">Saturday 8 August · ${clients.length} active clients</p></div>
      <div class="avatar" style="background:var(--grad)">A</div></div>
    <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
      <div class="tile"><div class="v">${clients.length}</div><div class="l">Active clients</div></div>
      <div class="tile"><div class="v">${avgAdh}%</div><div class="l">Avg adherence (4wk)</div><div class="d ${avgAdh>=80?'up':'dn'}">${avgAdh>=80?'▲ healthy':'▼ needs attention'}</div></div>
      <div class="tile"><div class="v">${sessionsThisWeek}</div><div class="l">Sessions logged this week</div></div>
      <div class="tile"><div class="v">${flagged.length}</div><div class="l">Clients needing attention</div></div>
    </div>

    ${flagged.length ? `<div class="card"><span class="b row">${icon('alert',17)} Needs your attention</span>
      <div class="stack" style="margin-top:10px">${flagged.flatMap(u => u.flags.map(f => `
        <button class="client-row card" style="box-shadow:inset 0 0 0 1px rgba(194,44,60,.28);background:var(--crit-bg)" onclick="openClient('${u.id}')">
          <div class="avatar" style="background:${avatarColor(u.id)}">${esc(u.profile.name[0])}</div>
          <div style="flex:1"><div class="b">${esc(u.profile.name)}</div><div class="small" style="color:var(--crit)">${esc(f.text)}</div></div>
          <div class="small muted">${esc(f.time)}</div></button>`)).join('')}</div></div>`:''}

    ${unreadMsgs.length ? `<div class="card"><div class="spread"><span class="b row">${icon('chat',17)} Unread messages</span>
      <button class="btn-sm btn" style="background:var(--violet-soft);color:var(--violet)" onclick="CO.tab='inbox';renderCoach()">Open inbox</button></div>
      <div class="stack" style="margin-top:10px">${unreadMsgs.slice(0,3).map(({u,m}) => `
        <button class="client-row" onclick="openClient('${u.id}')" style="padding:6px 0">
          <div class="avatar" style="background:${avatarColor(u.id)};width:34px;height:34px;font-size:13px">${esc(u.profile.name[0])}</div>
          <div style="flex:1;min-width:0"><div class="small b">${esc(u.profile.name)}</div>
            <div class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.text)}</div></div>
          <span class="small muted">${esc(m.time)}</span></button>`).join('')}</div></div>`:''}

    <div class="card"><div class="spread"><span class="b">Client adherence — last 4 weeks</span><span class="small muted">% of planned sessions completed</span></div>
      <div id="ch-adh" style="margin-top:10px"></div>
      <p class="small muted" style="margin-top:8px">Anything under 70% is where a check-in message usually moves the needle most.</p></div>

    <div class="card"><span class="b">All clients</span>
      <table class="dtable" style="margin-top:8px"><thead><tr><th>Client</th><th>Tier</th><th>Week</th><th>Adherence</th><th>Last active</th></tr></thead><tbody>
      ${clients.map(u => `<tr style="cursor:pointer" onclick="openClient('${u.id}')">
        <td class="b">${esc(u.profile.name)}</td>
        <td><span class="chip ${u.profile.tier==='coaching'?'tag-ink':u.profile.tier==='personal'?'tag-brand':'tag-line'}">${TIER_DETAIL[u.profile.tier].name}</span></td>
        <td>${u.weekNum}</td>
        <td><span class="b" style="color:${adherence(u)>=80?'var(--good)':adherence(u)>=60?'var(--warn)':'var(--crit)'}">${adherence(u)}%</span></td>
        <td class="muted">${esc(u.lastActive)}</td></tr>`).join('')}
      </tbody></table></div>`;
}
function mountDashCharts(){
  const el = $('ch-adh'); if(!el) return;
  barChart(el, {bars: DB.users.map(u=>({x:u.profile.name, y:adherence(u), hl:adherence(u)>=80})), target:80, yFmt:v=>v+'%', h:170});
}

function coachClients(){
  return `<h1 style="font-size:24px;font-weight:800">Clients</h1>
    <input class="searchbar" placeholder="Search clients…" oninput="filterClients(this.value)">
    <div class="stack" id="clientlist">${DB.users.map(clientCard).join('')}</div>`;
}
function clientCard(u){
  const adh = adherence(u);
  return `<button class="card client-row" data-name="${esc(u.profile.name.toLowerCase())}" onclick="openClient('${u.id}')">
    <div class="avatar" style="background:${avatarColor(u.id)}">${esc(u.profile.name[0])}</div>
    <div style="flex:1">
      <div class="row"><span class="b">${esc(u.profile.name)}, ${u.profile.age}</span>
        <span class="chip ${u.profile.tier==='coaching'?'tag-ink':u.profile.tier==='personal'?'tag-brand':'tag-line'}">${TIER_DETAIL[u.profile.tier].name}</span>
        ${u.flags.length?`<span class="chip tag-crit">${icon('alert',12)} flag</span>`:''}</div>
      <div class="small muted">${FOCUS.find(f=>f.id===u.profile.focus).label} · ${GOALS.find(g=>g.id===u.profile.goal).label} · week ${u.weekNum}</div>
      <div class="small" style="margin-top:3px">Adherence <b style="color:${adh>=80?'var(--good)':adh>=60?'var(--warn)':'var(--crit)'}">${adh}%</b>
        <span class="muted">· ${u.logs.length} sessions · last active ${esc(u.lastActive)}</span></div></div>
    <span class="muted">${icon('chevron',18)}</span></button>`;
}
function filterClients(q){ q = q.toLowerCase();
  document.querySelectorAll('#clientlist [data-name]').forEach(el => el.style.display = el.dataset.name.includes(q) ? '' : 'none'); }
function openClient(id){ CO.clientId = id; const u = DB.users.find(x=>x.id===id);
  u.msgs.forEach(m => m.seenByCoach = true); API.markRead(u, 'coach'); renderCoach(); }

function coachClientDetail(u){
  const P = u.profile, adh = adherence(u);
  const pbList = Object.entries(u.pbs).filter(([k])=>k!=='run5k');
  return `<button class="btn-sm btn btn-line" style="align-self:flex-start" onclick="CO.clientId=null;renderCoach()">${icon('back',15)} All clients</button>
    <div class="card client-row">
      <div class="avatar" style="background:${avatarColor(u.id)};width:54px;height:54px;font-size:20px">${esc(P.name[0])}</div>
      <div style="flex:1"><div class="row"><span class="b" style="font-size:19px">${esc(P.name)}, ${P.age}</span>
        <span class="chip ${P.tier==='coaching'?'tag-ink':P.tier==='personal'?'tag-brand':'tag-line'}">${TIERS.find(t=>t.id===P.tier).name}</span></div>
        <div class="small muted">Joined ${esc(u.joined)} · week ${u.weekNum} · last active ${esc(u.lastActive)}</div></div>
      <button class="btn-sm btn" style="background:var(--violet);color:#fff" onclick="focusReply()">Reply</button></div>

    <div class="card" id="msgcard"><span class="b">Conversation</span>
      <div class="msgs" id="convoscroll" style="margin-top:10px;max-height:380px;overflow-y:auto">
        ${u.msgs.length ? u.msgs.map(m=>`<div class="msg ${m.from==='coach'?'client':'coach'}" style="max-width:78%">${esc(m.text)}<div class="mt">${esc(m.time)}</div></div>`).join('')
        : '<p class="small muted" style="padding:14px;text-align:center">No messages yet.</p>'}</div>
      <div class="chatbox"><input id="coachin" placeholder="Reply to ${esc(P.name)}…" onkeydown="if(event.key==='Enter')coachSend('${u.id}')">
        <button class="send" onclick="coachSend('${u.id}')">${icon('send',18)}</button></div>
      <div class="row" style="margin-top:8px;flex-wrap:wrap">
        ${['Great work this week','Let’s ease off and reassess','Try adding 2.5kg next session'].map(q=>
          `<button class="btn-sm btn btn-line" style="font-weight:500;font-size:12px" onclick="coachQuick('${u.id}','${esc(q).replace(/'/g,'&#39;')}')">${esc(q)}</button>`).join('')}
        ${P.tier==='coaching'?`<button class="btn-sm btn" style="background:var(--accent);color:#fff;font-size:12px" onclick="sendCheckin('${u.id}')">${icon('video',15)} Send weekly check-in</button>`:''}
      </div></div>


    ${P.tier==='coaching' ? coachCallCard(u) : ''}
    ${(u.prefs && (u.prefs.removed.length || u.prefs.swaps.length)) ? `<div class="card">
      <span class="b row">${icon('swap',17)} What they've changed, and why</span>
      <p class="small muted" style="margin:4px 0 10px">Every swap and removal carries a reason, and the engine already acted on it.</p>
      ${u.prefs.removed.length ? `<div class="small b" style="margin-bottom:6px">Removed from future programs</div>
        <div class="stack" style="margin-bottom:12px">${u.prefs.removed.map(r => {
          const rr = REMOVE_REASONS.find(x=>x.id===r.reason) || {label:r.reason};
          return `<div class="card card-solid" style="padding:11px 13px">
            <div class="spread"><div><div class="small b">${esc(ex(r.exId)?ex(r.exId).name:r.exId)}</div>
              <div class="small" style="color:${rr.flag?'var(--crit)':'var(--muted)'}">${esc(rr.label)}</div>
              ${r.note?`<div class="small muted" style="margin-top:3px">“${esc(r.note)}”</div>`:''}</div>
              ${rr.flag?`<span class="chip tag-crit">review</span>`:''}</div></div>`; }).join('')}</div>` : ''}
      ${u.prefs.swaps.length ? `<div class="small b" style="margin-bottom:6px">Swaps</div>
        <div class="stack">${u.prefs.swaps.slice(-5).reverse().map(sw => `<div class="card card-solid" style="padding:11px 13px">
          <div class="small b">${esc(ex(sw.exId)?ex(sw.exId).name:sw.exId)} → ${esc(ex(sw.toId)?ex(sw.toId).name:sw.toId)}</div>
          <div class="small muted">${esc((SWAP_REASONS.find(x=>x.id===sw.reason)||{label:sw.reason}).label)}${sw.note?` · “${esc(sw.note)}”`:''}</div></div>`).join('')}</div>` : ''}
    </div>` : ''}
    ${(u.formMedia||[]).length ? `<div class="card"><span class="b row">${icon('video',17)} Form review queue</span>
      <div class="stack" style="margin-top:10px">${u.formMedia.map((m,i)=>`
        <div class="card" class="card-solid">
          <div class="spread"><div class="row"><span style="color:var(--teal)">${icon(m.type==='photo'?'camera':'video',18)}</span>
            <div><div class="small b">${esc(ex(m.exId)?ex(m.exId).name:m.exId)}</div>
              <div class="small muted">${esc(m.session)} · ${esc(m.time)}</div></div></div>
            ${m.reviewed?'<span class="chip tag-good">reviewed</span>':'<span class="chip tag-warn">new</span>'}</div>
          <div class="videobox" style="height:78px" onclick="toast('Demo — clip plays here for frame-by-frame review')">
            <span class="play">${iconFill('play',13)}</span> ${esc(m.name)}</div>
          ${m.reviewed ? `<div class="small" style="margin-top:8px;color:var(--ink2)">“${esc(m.feedback)}”</div>`
          : `<div class="chatbox" style="padding-top:8px"><input id="fb${i}" placeholder="Form feedback for ${esc(u.profile.name)}…"
              onkeydown="if(event.key==='Enter')reviewMedia('${u.id}',${i})">
            <button class="send" onclick="reviewMedia('${u.id}',${i})">➤</button></div>`}
        </div>`).join('')}</div></div>`:''}
    ${u.flags.length ? `<div class="card" style="background:var(--crit-bg);box-shadow:inset 0 0 0 1px rgba(194,44,60,.28)">
      <span class="b row" style="color:var(--crit)">${icon('alert',16)} Flags</span>
      ${u.flags.map(f=>`<div class="spread" style="padding:6px 0"><span class="small">${esc(f.text)}</span><span class="small muted">${esc(f.time)}</span></div>`).join('')}
      <button class="btn btn-line btn-sm" style="margin-top:6px" onclick="clearFlags('${u.id}')">Mark as reviewed</button></div>`:''}

    <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">
      <div class="tile"><div class="v">${adh}%</div><div class="l">4-week adherence</div></div>
      <div class="tile"><div class="v">${u.logs.length}</div><div class="l">Sessions logged</div></div>
      <div class="tile"><div class="v">${lastRPE(u) ?? '—'}</div><div class="l">Last session RPE</div></div>
      <div class="tile"><div class="v">${u.pbs.run5k ? fmtTime(u.pbs.run5k.timeMin) : '—'}</div><div class="l">5k best</div></div>
    </div>

    <div class="card"><span class="b">Onboarding profile</span>
      <div class="divider" style="margin:10px 0"></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px">
      ${[['Goal', GOALS.find(g=>g.id===P.goal).label],['Training type', FOCUS.find(f=>f.id===P.focus).label],
         ['Days', P.days.map(d=>DAYNAMES[d]).join(', ')],['Session length', P.sessionLength+' min'],
         ['Equipment', EQUIP_OPTS.find(e=>e.id===P.equip).label],['Experience', EXPERIENCE.find(e=>e.id===P.experience).label],
         ['Injuries', P.injuries.length?P.injuries.map(i=>INJURY_OPTS.find(o=>o.id===i).label).join(', '):'None']]
        .map(([k,v])=>`<div><div class="small muted">${k}</div><div class="small b">${esc(v)}</div></div>`).join('')}</div></div>

    <div class="card"><div class="spread"><span class="b">Consistency</span><span class="small muted">sessions per week · target ${P.days.length}</span></div>
      <div id="cc-adh" style="margin-top:10px"></div></div>

    ${(() => { const ids = [...new Set(u.logs.filter(l=>l.kind==='gym').flatMap(l=>l.entries.map(e=>e.exId)))];
      return ids.length ? `<div class="card"><div class="spread" style="margin-bottom:8px"><span class="b">Strength trend</span>
      <select id="ccex" class="libsel" onchange="CO.ex=this.value;renderCoach()">
        ${ids.map(id=>`<option value="${id}" ${CO.ex===id?'selected':''}>${esc(ex(id).name)}</option>`).join('')}
      </select></div><div id="cc-str"></div></div>` : ''; })()}

    <div class="card"><div class="spread"><span class="b">This week's program</span>
      <button class="btn-sm btn" style="background:var(--violet-soft);color:var(--violet)" onclick="coachRegen('${u.id}')">Regenerate</button></div>
      <div class="stack" style="margin-top:10px">
      ${u.plan.sessions.map(s => `<div class="card" class="card-solid">
        <div class="spread"><div class="row"><span class="icn ${s.done?'icn-done':s.kind==='run'?'icn-run':'icn-gym'}" style="width:34px;height:34px;border-radius:11px">${s.done?icon('check',18):sessIcon(s,18)}</span>
          <div><div class="b small">${esc(s.title)}</div><div class="small muted">${DAYNAMES[s.day]}${s.kind==='run'?' · '+s.dist:''}</div></div></div>
          ${s.kind==='gym'?`<button class="btn-sm btn btn-line" onclick="coachEditSession('${u.id}','${s.id}')">Edit</button>`:''}</div>
        ${s.kind==='gym'?`<div style="margin-top:8px">${s.exercises.map(e=>`<div class="spread" style="padding:3px 0">
          <span class="small">${esc(ex(e.exId).name)}</span><span class="small muted">${e.sets}×${e.reps} · ${e.rest}s rest</span></div>`).join('')}</div>`
        :`<div style="margin-top:8px">${s.struct.map(t=>`<div class="cue">${esc(t)}</div>`).join('')}</div>`}
      </div>`).join('')}</div></div>

    ${pbList.length?`<div class="card"><span class="b">Personal bests</span>
      <table class="dtable" style="margin-top:8px"><thead><tr><th>Lift</th><th>Best set</th><th>Est. 1RM</th></tr></thead><tbody>
      ${pbList.map(([id,p])=>`<tr><td>${esc(ex(id)?ex(id).name:id)}</td><td>${p.w}kg × ${p.r}</td><td class="b">${p.e1rm}kg</td></tr>`).join('')}
      </tbody></table></div>`:''}

    <div class="card"><span class="b">Session history</span>
      <table class="dtable" style="margin-top:8px"><thead><tr><th>Date</th><th>Session</th><th>RPE</th><th>Fatigue</th><th>Pain</th></tr></thead><tbody>
      ${u.logs.slice(-8).reverse().map(l=>`<tr><td>${new Date(l.date).toLocaleDateString(undefined,{day:'numeric',month:'short'})}</td>
        <td>${esc(l.title)}${l.kind==='run'&&l.distKm?` <span class="muted">${l.distKm}km · ${fmtTime(l.timeMin)}</span>`:''}</td>
        <td>${l.rpe??'—'}</td><td>${l.fatigue??'—'}</td>
        <td>${l.pain>=4?`<span class="chip tag-crit">${l.pain}</span>`:(l.pain??'—')}</td></tr>`).join('')}
      </tbody></table></div>

    <div class="card"><span class="b">Private coach notes</span>
      <textarea class="ob-input" style="margin-top:8px;min-height:80px;resize:vertical" placeholder="Only you can see this…"
        oninput="DB.coachNotes['${u.id}']=this.value;API.saveCoachNote('${u.id}',this.value)">${esc(DB.coachNotes[u.id]||'')}</textarea></div>`;
}
function coachCallCard(u){
  const wk = weekOfToday();
  const call = (u.calls||[]).find(c => c.weekOf === wk && c.status !== 'cancelled');
  return `<div class="card" style="background:var(--teal-soft);box-shadow:none;border-color:rgba(15,157,148,.2)">
    <div class="spread"><div class="row"><span style="color:var(--teal)">${icon('video',22)}</span>
      <div><div class="b small">Weekly Zoom call</div>
        <div class="small muted">${call ? `${DAYNAMES[call.day]} ${esc(call.time)} · ${esc(call.zoom)}`
          : `${esc(u.profile.name)} hasn't booked this week yet`}</div></div></div>
      ${call ? `<button class="btn-sm btn" style="background:var(--teal);color:#fff" onclick="toast('Opening ${esc(call.zoom)}')">Join</button>`
        : `<button class="btn-sm btn" style="background:var(--violet);color:#fff" onclick="nudgeCall('${u.id}')">Send a nudge</button>`}</div></div>`;
}
function nudgeCall(id){ const u = DB.users.find(x=>x.id===id);
  const t = 'Don\'t forget to book your call this week — I\'ve got slots open Wed and Fri. 📹';
  u.msgs.push({from:'coach', text:t, time:nowStamp(), seenByClient:false});
  API.sendMessage(u, 'coach', t);
  renderCoach(); toast('Nudge sent'); }
function reviewMedia(id, i){
  const u = DB.users.find(x=>x.id===id); const el = $('fb'+i);
  const t = (el && el.value.trim()) || 'Looks solid — keep the hips driving through at the top.';
  u.formMedia[i].reviewed = true; u.formMedia[i].feedback = t;
  API.reviewFormMedia(u.formMedia[i].id, t);
  const fbMsg = `Form feedback on your ${ex(u.formMedia[i].exId).name}: ${t}`;
  u.msgs.push({from:'coach', text:fbMsg, time:nowStamp(), seenByClient:false});
  API.sendMessage(u, 'coach', fbMsg);
  u.flags = u.flags.filter(f => f.type !== 'video');
  renderCoach(); toast('Feedback sent to ' + u.profile.name);
}

function mountCoachCharts(u){
  const wk = {}; u.logs.forEach(l => { const k = weekKey(l.date); wk[k]=(wk[k]||0)+1; });
  const ks = Object.keys(wk).sort().slice(-8);
  const el = $('cc-adh');
  if(el) barChart(el, {bars: ks.map((k,i)=>({x:weekLabel(k), y:wk[k], hl:i===ks.length-1})), target:u.profile.days.length, h:160});
  const se = $('cc-str');
  if(se){
    const ids = [...new Set(u.logs.filter(l=>l.kind==='gym').flatMap(l=>l.entries.map(e=>e.exId)))];
    const id = ids.includes(CO.ex) ? CO.ex : ids[0];
    const pts = [];
    u.logs.filter(l=>l.kind==='gym').forEach(l => { const en = l.entries.find(e=>e.exId===id); if(!en) return;
      const done = en.sets.filter(s=>s.done&&s.w>0); if(!done.length) return;
      const top = done.reduce((a,s)=>s.w>a.w?s:a, done[0]);
      pts.push({x:new Date(l.date).toLocaleDateString(undefined,{day:'numeric',month:'short'}), w:top.w, e:e1rm(top.w, top.r||8)}); });
    if(pts.length>1) lineChart(se, {series:[{name:'Top set', color:CH.s1, points:pts.map(p=>({x:p.x,y:p.w}))},
      {name:'Est. 1RM', color:CH.s2, points:pts.map(p=>({x:p.x,y:p.e}))}], yFmt:v=>v+'kg', h:200});
    else se.innerHTML = '<p class="small muted">Not enough data yet for this lift.</p>';
  }
}
function coachSend(id){ const el = $('coachin'); const t = el.value.trim(); if(!t) return;
  const u = DB.users.find(x=>x.id===id);
  u.msgs.push({from:'coach', text:t, time:nowStamp(), seenByClient:false});
  API.sendMessage(u, 'coach', t);
  el.value=''; renderCoach(); toast(`Sent to ${u.profile.name} — appears in their app instantly`); scrollToMsg(); }
function coachQuick(id, t){ const u = DB.users.find(x=>x.id===id);
  u.msgs.push({from:'coach', text:t, time:nowStamp(), seenByClient:false});
  API.sendMessage(u, 'coach', t); renderCoach(); toast('Sent →'); scrollToMsg(); }
function sendCheckin(id){ const u = DB.users.find(x=>x.id===id); u.checkinDue = true;
  u.msgs.push({from:'coach', text:'📹 Your weekly video check-in is ready — I go through your run splits and squat depth in it.', time:nowStamp(), seenByClient:false});
  renderCoach(); toast('Check-in sent — client sees it on their Coach tab'); }
function clearFlags(id){ const u = DB.users.find(x=>x.id===id); u.flags = []; API.resolveFlags(u); renderCoach(); toast('Flags cleared'); }
function coachRegen(id){ const u = DB.users.find(x=>x.id===id); u.plan = generateWeek(u.profile, u.weekNum, u.prefs);
  API.saveProgram(u);
  u.msgs.push({from:'coach', text:'I’ve refreshed your program for this week — take a look at your Plan tab.', time:nowStamp(), seenByClient:false});
  renderCoach(); toast('Program regenerated & client notified'); }
function scrollToMsg(){ setTimeout(()=>{ const c = $('msgcard'); if(c) c.scrollIntoView({behavior:'smooth', block:'nearest'}); }, 60); }
function focusReply(){ setTimeout(()=>{ const i = $('coachin'); if(i) i.focus(); }, 60); }

function coachEditSession(uid, sid){
  const u = DB.users.find(x=>x.id===uid); const s = u.plan.sessions.find(x=>x.id===sid);
  sheet(`<h3 style="font-weight:800;margin-bottom:2px">Edit ${esc(s.title)}</h3>
    <p class="small muted" style="margin-bottom:12px">${esc(u.profile.name)} · ${DAYNAMES[s.day]}. Changes appear in their app immediately.</p>
    <div class="stack">${s.exercises.map((e,i)=>`<div class="card" class="card-solid">
      <div class="spread"><span class="b small">${esc(ex(e.exId).name)}</span>
        <button class="btn-sm btn" style="background:var(--violet-soft);color:var(--violet);font-size:11.5px" onclick="coachSwap('${uid}','${sid}',${i})">swap</button></div>
      <div class="row" style="margin-top:8px">
        <div style="flex:1"><div class="small muted b">Sets</div>
          <input class="ob-input" style="padding:8px" type="number" value="${e.sets}" onchange="coachSetVal('${uid}','${sid}',${i},'sets',+this.value)"></div>
        <div style="flex:1"><div class="small muted b">Reps</div>
          <input class="ob-input" style="padding:8px" value="${e.reps}" onchange="coachSetVal('${uid}','${sid}',${i},'reps',this.value)"></div>
        <div style="flex:1"><div class="small muted b">Rest (s)</div>
          <input class="ob-input" style="padding:8px" type="number" value="${e.rest}" onchange="coachSetVal('${uid}','${sid}',${i},'rest',+this.value)"></div>
      </div>
      <button class="btn btn-line btn-sm" style="margin-top:8px;width:100%" onclick="coachRemove('${uid}','${sid}',${i})">Remove exercise</button>
    </div>`).join('')}</div>
    <button class="btn btn-ghost" style="margin-top:12px" onclick="coachAdd('${uid}','${sid}')">+ Add exercise</button>
    <button class="btn btn-primary" style="margin-top:8px" onclick="closeSheet();renderCoach();toast('Program saved — ${esc(u.profile.name)} notified')">Save changes</button>`);
}
function coachSetVal(uid,sid,i,k,v){ const s = DB.users.find(x=>x.id===uid).plan.sessions.find(x=>x.id===sid); s.exercises[i][k]=v; }
function coachRemove(uid,sid,i){ const s = DB.users.find(x=>x.id===uid).plan.sessions.find(x=>x.id===sid);
  s.exercises.splice(i,1); coachEditSession(uid,sid); renderCoach(); $('sheetwrap').classList.add('open'); }
function coachSwap(uid,sid,i){
  const u = DB.users.find(x=>x.id===uid); const s = u.plan.sessions.find(x=>x.id===sid);
  const cur = ex(s.exercises[i].exId);
  const alts = availableExercises(u.profile, u.prefs).filter(e=>e.pattern===cur.pattern && e.id!==cur.id);
  sheet(`<h3 style="font-weight:800;margin-bottom:12px">Swap ${esc(cur.name)}</h3>
    <div class="stack">${alts.map(a=>`<button class="opt" onclick="coachDoSwap('${uid}','${sid}',${i},'${a.id}')">
      <span><div class="t">${esc(a.name)}</div><div class="d">${a.muscles.join(' · ')}</div></span></button>`).join('')}</div>
    <button class="btn btn-line" style="margin-top:12px" onclick="coachEditSession('${uid}','${sid}')">${icon('back',15)} Back</button>`);
}
function coachDoSwap(uid,sid,i,exId){ const s = DB.users.find(x=>x.id===uid).plan.sessions.find(x=>x.id===sid);
  s.exercises[i].exId = exId; API.saveProgram(DB.users.find(x=>x.id===uid)); coachEditSession(uid,sid); renderCoach(); $('sheetwrap').classList.add('open'); toast('Swapped'); }
function coachAdd(uid,sid){
  const u = DB.users.find(x=>x.id===uid); const s = u.plan.sessions.find(x=>x.id===sid);
  const pool = availableExercises(u.profile, u.prefs);
  sheet(`<h3 style="font-weight:800;margin-bottom:12px">Add exercise</h3>
    <div class="stack">${pool.map(a=>`<button class="opt" onclick="coachDoAdd('${uid}','${sid}','${a.id}')">
      <span><div class="t">${esc(a.name)}</div><div class="d">${a.pattern} · ${a.muscles.join(' · ')}</div></span></button>`).join('')}</div>`);
}
function coachDoAdd(uid,sid,exId){ const u = DB.users.find(x=>x.id===uid); const s = u.plan.sessions.find(x=>x.id===sid);
  const sr = setsReps(u.profile.goal, false);
  s.exercises.push({exId, sets:sr.sets, reps:sr.reps, rest:sr.rest});
  coachEditSession(uid,sid); renderCoach(); $('sheetwrap').classList.add('open'); toast('Added'); }

function coachInbox(){
  const items = DB.users.flatMap(u => u.msgs.map((m,i)=>({u,m,i}))).filter(x=>x.m.from==='client')
    .sort((a,b)=> (b.m.seenByCoach?0:1)-(a.m.seenByCoach?0:1));
  return `<h1 style="font-size:24px;font-weight:800">Inbox</h1>
    <p class="muted small">Client messages and session notes. Replies land in their app instantly.</p>
    <div class="stack">${items.length ? items.map(({u,m}) => `
      <button class="card client-row" onclick="openClient('${u.id}')" style="${m.seenByCoach?'':'box-shadow:inset 0 0 0 2px var(--violet)'}">
        <div class="avatar" style="background:${avatarColor(u.id)}">${esc(u.profile.name[0])}</div>
        <div style="flex:1;min-width:0"><div class="spread"><span class="b">${esc(u.profile.name)}</span><span class="small muted">${esc(m.time)}</span></div>
          <div class="small" style="color:var(--ink2)">${esc(m.text)}</div></div>
        ${m.seenByCoach?'':'<span class="chip tag-brand">new</span>'}</button>`).join('')
      : '<div class="card"><p class="muted small">Inbox is clear.</p></div>'}</div>`;
}

function coachLibrary(){
  return `<h1 style="font-size:24px">Exercise library</h1>
    <p class="muted small">${EXDB.length} exercises. Sort by movement pattern to build a session, or by muscle when a client asks for something specific.</p>
    ${libControls('renderCoach', null)}
    ${libSections(libResults(null), null, null)}`;
}

function focusSearch(){ const el = document.querySelector('.searchbar'); if(el){ el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
function showEx(id){
  const e = ex(id);
  sheet(`<div class="spread"><h3 style="font-weight:800">${esc(e.name)}</h3><span class="chip tag-brand">Level ${e.level}</span></div>
    <div class="small muted" style="margin:2px 0 12px">${e.pattern} · ${e.muscles.join(' · ')} · ${e.equip.map(q=>EQUIP[q]).join(', ')}</div>
    <div class="videobox"><span class="play">▶</span> Technique video (0:45)</div>
    <p class="b small" style="margin-top:12px">Coaching cues</p>
    ${e.cues.map(c=>`<div class="cue">${esc(c)}</div>`).join('')}
    <div class="grid2" style="margin-top:14px">
      <div class="card" class="card-solid"><div class="small muted b">Regression ↓</div>
        <div class="small b">${e.reg?esc(ex(e.reg).name):'—'}</div></div>
      <div class="card" class="card-solid"><div class="small muted b">Progression ↑</div>
        <div class="small b">${e.prog?esc(ex(e.prog).name):'—'}</div></div></div>
    ${e.avoid.length?`<p class="small muted" style="margin-top:12px">⚠️ Auto-excluded for clients who flag: ${e.avoid.join(', ')}</p>`:''}
    <button class="btn btn-line" style="margin-top:14px" onclick="closeSheet()">Close</button>`);
}

function coachPrograms(){
  return `<h1 style="font-size:24px;font-weight:800">Program builder</h1>
    <p class="muted small">The rules engine that generates every client's week. Adjust a client's inputs and see the output change.</p>
    <div class="card"><span class="b">Session templates</span>
      <p class="small muted" style="margin:2px 0 10px">Each template is a sequence of movement patterns. The engine fills each slot with the best exercise for that client's equipment, injuries and experience.</p>
      <div class="libgrid">${Object.entries(GYM_TEMPLATES).map(([k,t])=>`<div class="card" class="card-solid">
        <div class="b small">${t.title}</div>
        <div class="small muted" style="margin-top:4px">${t.slots.join(' → ')}</div></div>`).join('')}</div></div>
    <div class="card"><span class="b">Weekly split logic</span>
      <table class="dtable" style="margin-top:8px"><thead><tr><th>Days</th><th>Hybrid</th><th>Gym only</th><th>Running only</th></tr></thead><tbody>
        <tr><td>2</td><td>Full Body + Long run</td><td>Full A / Full B</td><td>Easy + Long</td></tr>
        <tr><td>3</td><td>Full A + Easy + Full B</td><td>Full A / Full B / Glutes</td><td>Easy + Tempo + Long</td></tr>
        <tr><td>4</td><td>Lower + Easy + Upper + Long</td><td>Lower / Upper / Glutes / Full</td><td>Easy + Intervals + Recovery + Long</td></tr>
        <tr><td>5</td><td>Lower + Intervals + Upper + Easy + Long</td><td>+ second Upper</td><td>+ Tempo</td></tr>
      </tbody></table>
      <p class="small muted" style="margin-top:8px">Session length trims slots (30 min → 3 exercises, 45 min → 4, 60 min → 5). Goal sets the rep scheme: strength 4×5, tone 3×8–10, fat loss 3×12–15. Every 4th week is an automatic recovery week.</p></div>
    <div class="card"><span class="b">Try it — generate a week</span>
      <p class="small muted" style="margin:2px 0 10px">Pick a client and regenerate to see the engine run live.</p>
      <div class="stack">${DB.users.map(u=>`<div class="spread card" class="card-solid">
        <div><div class="b small">${esc(u.profile.name)}</div>
          <div class="small muted">${FOCUS.find(f=>f.id===u.profile.focus).label} · ${u.profile.days.length} days · ${u.profile.sessionLength}min · ${EQUIP_OPTS.find(e=>e.id===u.profile.equip).label}${u.profile.injuries.length?' · avoiding '+u.profile.injuries.join(', '):''}</div></div>
        <button class="btn-sm btn" style="background:var(--violet);color:#fff" onclick="openClient('${u.id}')">View →</button></div>`).join('')}</div></div>`;
}
