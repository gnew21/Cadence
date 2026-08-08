/* ============ CADENCE — app shell & bootstrap ============ */
let ROLE = 'client';

const TEST_ACCOUNTS = [
  {uid:'test_basic',    label:'Basic'},
  {uid:'test_personal', label:'Personal'},
  {uid:'test_coaching', label:'Coaching'},
];

function renderRoleBar(){
  const bar = document.getElementById('rolebar');
  if(API.mode === 'supabase'){
    const u = activeUser();
    bar.innerHTML = `<div class="brandmark">caden<span>c</span>e</div>
      ${API.role === 'coach'
        ? `<button class="rp on">Coach portal</button>`
        : `<button class="rp on">${esc(u ? u.profile.name : '')} · ${u ? TIER_DETAIL[u.profile.tier].name : ''}</button>`}
      <button class="rp" onclick="API.signOut()">Sign out</button>`;
    return;
  }
  const active = DB.activeUserId;
  bar.innerHTML = `<div class="brandmark">caden<span>c</span>e</div>
     ${TEST_ACCOUNTS.map(a => `<button class="rp ${ROLE==='client'&&active===a.uid?'on':''}" onclick="openTestClient('${a.uid}')">${a.label}</button>`).join('')}
     <button class="rp ${ROLE==='coach'?'on':''}" onclick="setRole('coach')">Coach portal</button>`;
}

function openTestClient(uid){
  DB.activeUserId = uid;
  CV.reshuffled = false; CV.moved = null; CV.tab = 'today'; CV.player = null; CV.library = false; CV.ob = null;
  stopTracker();
  setRole('client');
}

/* The role bar wraps on narrow screens, so its height isn't fixed. Measure it and
 * publish it as --topbar-h; the coach nav sticks to that instead of a magic number. */
function syncTopbarHeight(){
  const bar = document.getElementById('rolebar');
  if(!bar) return;
  document.documentElement.style.setProperty('--topbar-h', bar.offsetHeight + 'px');
}
window.addEventListener('resize', syncTopbarHeight);

function setRole(r){
  ROLE = r;
  document.getElementById('phone').style.display = r==='client' ? 'flex' : 'none';
  document.getElementById('coachwrap').style.display = r==='coach' ? 'flex' : 'none';
  renderRoleBar();
  syncTopbarHeight();
  r==='client' ? renderClient() : renderCoach();
  requestAnimationFrame(syncTopbarHeight);
}

async function bootApp(){
  if(API.mode === 'supabase'){
    const ok = await API.bootstrap();
    if(!ok){ renderAuth(); return; }
    setRole(API.role === 'coach' ? 'coach' : 'client');
    return;
  }
  // demo mode — everything in memory
  seedDB();
  setRole('client');
}

function boot(){
  if(window.__cadenceBooted) return;
  window.__cadenceBooted = true;
  document.getElementById('sheetwrap').addEventListener('click', e => {
    if(e.target.classList.contains('dim')) closeSheet();
  });
  if(API.mode === 'supabase' && !API.session) renderAuth();
  bootApp();
}

window.addEventListener('cadence:ready', boot);
// If the module script never runs (opened straight off disk, no network), boot in demo mode anyway.
setTimeout(boot, 1500);
