/* ============================================================
 * CADENCE — in-platform video call
 *
 * DEMO WIRING. The UI, state machine and controls are real; the
 * media layer is not. To go live, replace the three functions
 * marked PROVIDER HOOK with your SDK of choice (Daily, LiveKit,
 * Twilio, Whereby embed) — nothing else in this file changes.
 *
 * Local camera preview does use the real getUserMedia when the
 * browser allows it, so the self-tile is genuine.
 * ============================================================ */

const CALL = {
  open:false, side:'client', userId:null,
  state:'lobby',          // lobby | connecting | live | ended
  mic:true, cam:true, startedAt:0, elapsed:0, timer:null,
  chatOpen:false, chat:[], stream:null, camError:null, notes:'',
};

/* ---------- PROVIDER HOOK 1: join a room ---------- */
async function callConnect(){
  CALL.state = 'connecting'; renderCall();
  await new Promise(r => setTimeout(r, 900));       // replace with room.join()
  CALL.state = 'live';
  CALL.startedAt = Date.now();
  CALL.timer = setInterval(() => {
    CALL.elapsed = Date.now() - CALL.startedAt;
    const el = document.getElementById('call-timer');
    if(el) el.textContent = clock(CALL.elapsed);
  }, 1000);
  renderCall();
}
/* ---------- PROVIDER HOOK 2: leave ---------- */
function callDisconnect(){
  if(CALL.timer){ clearInterval(CALL.timer); CALL.timer = null; }
  if(CALL.stream){ CALL.stream.getTracks().forEach(t => t.stop()); CALL.stream = null; }
}
/* ---------- PROVIDER HOOK 3: publish track state ---------- */
function callPublish(){
  if(CALL.stream) CALL.stream.getVideoTracks().forEach(t => t.enabled = CALL.cam);
  if(CALL.stream) CALL.stream.getAudioTracks().forEach(t => t.enabled = CALL.mic);
}

async function startLocalPreview(){
  if(CALL.stream || CALL.camError) return;
  try {
    CALL.stream = await navigator.mediaDevices.getUserMedia({video:true, audio:true});
    const v = document.getElementById('selfvid');
    if(v){ v.srcObject = CALL.stream; v.play().catch(()=>{}); }
    callPublish();
  } catch(e){
    CALL.camError = 'Camera unavailable in this preview';
    renderCall();
  }
}

function openCall(side, userId){
  const u = DB.users.find(x => x.id === userId);
  CALL.open = true; CALL.side = side; CALL.userId = userId;
  CALL.state = 'lobby'; CALL.mic = true; CALL.cam = true; CALL.elapsed = 0;
  CALL.chatOpen = false; CALL.camError = null; CALL.notes = '';
  CALL.chat = side === 'coach' ? [] : [{from:'coach', text:`Hi ${u.profile.name} — join whenever you're ready.`, time:'just now'}];
  document.getElementById('callwrap').classList.add('open');
  renderCall();
  setTimeout(startLocalPreview, 120);
}
function closeCall(){
  callDisconnect();
  CALL.open = false;
  document.getElementById('callwrap').classList.remove('open');
  (ROLE === 'coach' ? renderCoach : renderClient)();
}
function toggleMic(){ CALL.mic = !CALL.mic; callPublish(); renderCall(); }
function toggleCam(){
  CALL.cam = !CALL.cam; callPublish(); renderCall();
  if(CALL.cam) setTimeout(() => { const v = document.getElementById('selfvid');
    if(v && CALL.stream){ v.srcObject = CALL.stream; v.play().catch(()=>{}); } }, 40);
}
function endCall(){
  if(CALL.timer){ clearInterval(CALL.timer); CALL.timer = null; }
  CALL.state = 'ended'; renderCall();
}
function sendCallChat(){
  const el = document.getElementById('callchatin'); if(!el) return;
  const t = el.value.trim(); if(!t) return;
  CALL.chat.push({from:CALL.side, text:t, time:'now'});
  el.value = ''; renderCall();
  setTimeout(() => { const c = document.getElementById('callchat'); if(c) c.scrollTop = c.scrollHeight; }, 30);
}

function tile(name, colour, big, muted, isSelf){
  return `<div class="calltile ${big?'big':'pip'}">
    ${isSelf && CALL.cam && !CALL.camError
      ? `<video id="selfvid" autoplay playsinline muted></video>`
      : `<div class="callavatar" style="background:${colour}">${esc(name[0])}</div>`}
    <div class="calltag">${esc(name)}${muted?` ${icon('micoff',12)}`:''}</div>
  </div>`;
}

function renderCall(){
  if(!CALL.open) return;
  const u = DB.users.find(x => x.id === CALL.userId);
  const meIsCoach = CALL.side === 'coach';
  const other = meIsCoach ? {name:u.profile.name, colour:avatarColor(u.id)} : {name:'Coach Ash', colour:'#8E6BFF'};
  const me = meIsCoach ? {name:'You (Coach Ash)', colour:'#8E6BFF'} : {name:'You', colour:avatarColor(u.id)};
  const box = document.getElementById('callbody');

  if(CALL.state === 'lobby'){
    box.innerHTML = `
      <div class="callhead"><span class="b">Weekly check-in</span>
        <button class="btn btn-sm btn-line" style="width:auto" onclick="closeCall()">${icon('close',15)}</button></div>
      <div class="callstage">
        <div class="calltile big">
          ${CALL.cam && !CALL.camError ? `<video id="selfvid" autoplay playsinline muted></video>`
            : `<div class="callavatar" style="background:${me.colour}">${esc(me.name[0])}</div>`}
          <div class="calltag">${esc(me.name)}</div>
          ${CALL.camError ? `<div class="callnote">${esc(CALL.camError)} — the call still works, you'll just appear as your initial.</div>` : ''}
        </div>
      </div>
      <div class="callctl">
        <button class="cbtn ${CALL.mic?'':'off'}" onclick="toggleMic()">${icon(CALL.mic?'mic':'micoff',20)}<span>${CALL.mic?'Mic on':'Muted'}</span></button>
        <button class="cbtn ${CALL.cam?'':'off'}" onclick="toggleCam()">${icon('video',20)}<span>${CALL.cam?'Camera on':'Camera off'}</span></button>
      </div>
      <div style="padding:0 18px 22px">
        <p class="small muted" style="text-align:center;margin-bottom:12px">
          ${meIsCoach ? esc(u.profile.name) + ' will be notified when you start.' : 'Coach Ash is ready and waiting.'}</p>
        <button class="btn btn-primary" onclick="callConnect()">${iconFill('play',15)} Join call</button>
      </div>`;
    setTimeout(startLocalPreview, 60);
    return;
  }

  if(CALL.state === 'connecting'){
    box.innerHTML = `<div class="callstage" style="justify-content:center">
      <div style="text-align:center"><div class="callpulse"></div>
      <p class="b" style="margin-top:16px">Connecting…</p>
      <p class="small muted">Securing the room</p></div></div>`;
    return;
  }

  if(CALL.state === 'ended'){
    box.innerHTML = `
      <div class="callstage" style="justify-content:center">
        <div style="text-align:center;padding:0 22px">
          <div style="color:var(--teal);display:flex;justify-content:center">${icon('check',40)}</div>
          <h2 style="margin:14px 0 6px">Call ended</h2>
          <p class="small muted">${clock(CALL.elapsed)} with ${esc(other.name)}</p>
        </div>
      </div>
      <div style="padding:0 18px 22px">
        ${meIsCoach ? `<div class="card" style="margin-bottom:12px"><span class="b small">Notes from the call</span>
          <textarea class="ob-input" style="margin-top:8px;min-height:80px;resize:vertical"
            placeholder="What did you agree on?" oninput="CALL.notes=this.value"></textarea></div>` : ''}
        <button class="btn btn-primary" onclick="finishCall()">${meIsCoach ? 'Save and close' : 'Done'}</button>
      </div>`;
    return;
  }

  // live
  box.innerHTML = `
    <div class="callhead">
      <span class="row" style="gap:8px"><span class="livedot"></span>
        <span class="b small" id="call-timer">${clock(CALL.elapsed)}</span></span>
      <span class="small muted">${esc(other.name)}</span>
      <button class="btn btn-sm btn-line" style="width:auto" onclick="CALL.chatOpen=!CALL.chatOpen;renderCall()">${icon('chat',16)}</button>
    </div>
    <div class="callstage">
      ${tile(other.name, other.colour, true, false, false)}
      ${tile(me.name, me.colour, false, !CALL.mic, true)}
      ${CALL.chatOpen ? `<div class="callchatpanel">
        <div class="msgs" id="callchat" style="flex:1;overflow-y:auto">
          ${CALL.chat.length ? CALL.chat.map(m => `<div class="msg ${m.from===CALL.side?'client':'coach'}" style="max-width:88%;font-size:13px">${esc(m.text)}</div>`).join('')
            : '<p class="small muted" style="text-align:center;padding:20px">Share a link or a note here.</p>'}
        </div>
        <div class="chatbox"><input id="callchatin" placeholder="Message…" onkeydown="if(event.key==='Enter')sendCallChat()">
          <button class="send" onclick="sendCallChat()">${icon('send',18)}</button></div>
      </div>` : ''}
    </div>
    <div class="callctl">
      <button class="cbtn ${CALL.mic?'':'off'}" onclick="toggleMic()">${icon(CALL.mic?'mic':'micoff',20)}<span>${CALL.mic?'Mute':'Unmute'}</span></button>
      <button class="cbtn ${CALL.cam?'':'off'}" onclick="toggleCam()">${icon('video',20)}<span>${CALL.cam?'Stop video':'Start video'}</span></button>
      <button class="cbtn" onclick="toast('Demo — screen share would start here')">${icon('screen',20)}<span>Share</span></button>
      <button class="cbtn end" onclick="endCall()">${iconFill('hangup',20)}<span>Leave</span></button>
    </div>`;
  setTimeout(() => { const v = document.getElementById('selfvid');
    if(v && CALL.stream){ v.srcObject = CALL.stream; v.play().catch(()=>{}); } }, 40);
}

function finishCall(){
  const u = DB.users.find(x => x.id === CALL.userId);
  const mins = Math.max(1, Math.round(CALL.elapsed / 60000));
  if(CALL.side === 'coach'){
    if(CALL.notes.trim()){
      DB.coachNotes[u.id] = (DB.coachNotes[u.id] ? DB.coachNotes[u.id] + '\n\n' : '') +
        `[Call ${new Date().toLocaleDateString()}] ${CALL.notes.trim()}`;
      API.saveCoachNote(u.id, DB.coachNotes[u.id]);
    }
    const m = `Great call — ${mins} min. Everything we agreed is in your plan.`;
    u.msgs.push({from:'coach', text:m, time:nowStamp(), seenByClient:false});
    API.sendMessage(u, 'coach', m);
  }
  const wk = weekOfToday();
  (u.calls || []).forEach(c => { if(c.weekOf === wk && c.status === 'booked') c.status = 'completed'; });
  u.checkinDue = false;
  closeCall();
  toast(`Call ended · ${mins} min`);
}
