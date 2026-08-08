/* ============ CADENCE — sign in / sign up (Supabase mode only) ============ */
const AUTH = {view:'signin', busy:false, err:''};

const TEST_LOGINS = [
  {email:'basic@cadence.test',    label:'Tess · Basic',     icon:'user'},
  {email:'personal@cadence.test', label:'Priya · Personal', icon:'user'},
  {email:'coaching@cadence.test', label:'Amara · Coaching', icon:'user'},
  {email:'coach@cadence.test',    label:'Coach Ash',        icon:'chat'},
];

function renderAuth(){
  document.getElementById('rolebar').innerHTML = `<div class="brandmark" style="position:static;transform:none">caden<span>c</span>e</div>`;
  document.getElementById('phone').style.display = 'flex';
  document.getElementById('coachwrap').style.display = 'none';
  document.getElementById('tabbar').style.display = 'none';
  const signup = AUTH.view === 'signup';
  document.getElementById('screen').innerHTML = `
    <div style="padding:34px 6px 0;text-align:center">
      <div style="font-size:42px;font-weight:700;letter-spacing:-.05em">caden<span style="background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent">c</span>e</div>
      <p class="muted" style="margin:8px 0 24px">Gym + running, finally in one place.</p>
    </div>
    <div class="card">
      <div class="pill-toggle" style="margin-bottom:14px">
        <button class="${!signup?'on':''}" onclick="AUTH.view='signin';AUTH.err='';renderAuth()">Sign in</button>
        <button class="${signup?'on':''}" onclick="AUTH.view='signup';AUTH.err='';renderAuth()">Create account</button>
      </div>
      <div class="stack">
        ${signup?`<input class="ob-input" id="au-name" placeholder="First name" autocomplete="given-name">`:''}
        <input class="ob-input" id="au-email" type="email" placeholder="Email" autocomplete="email">
        <input class="ob-input" id="au-pass" type="password" placeholder="Password" autocomplete="${signup?'new-password':'current-password'}"
          onkeydown="if(event.key==='Enter')doAuth()">
      </div>
      ${AUTH.err?`<p class="small" style="color:#8f2020;margin-top:10px">${esc(AUTH.err)}</p>`:''}
      <button class="btn btn-primary" style="margin-top:14px" ${AUTH.busy?'disabled style="opacity:.5"':''}
        onclick="doAuth()">${AUTH.busy?'…':signup?'Create account':'Sign in'}</button>
    </div>
    <div class="card" style="margin-top:12px">
      <span class="b small">Test accounts</span>
      <p class="small muted" style="margin:2px 0 10px">Seeded by <code>npm run seed:users</code>. Password: <b>CadenceTest123!</b></p>
      <div class="stack">${TEST_LOGINS.map(t=>`<button class="opt" onclick="quickLogin('${t.email}')">
        <span class="oicn">${icon(t.icon,19)}</span><span><div class="t">${t.label}</div><div class="d">${t.email}</div></span></button>`).join('')}</div>
    </div>`;
}
function quickLogin(email){
  document.getElementById('au-email').value = email;
  document.getElementById('au-pass').value = 'CadenceTest123!';
  doAuth();
}
async function doAuth(){
  const email = document.getElementById('au-email').value.trim();
  const pass = document.getElementById('au-pass').value;
  const name = (document.getElementById('au-name')||{}).value;
  if(!email || !pass){ AUTH.err = 'Email and password are both required.'; return renderAuth(); }
  AUTH.busy = true; AUTH.err = ''; renderAuth();
  try {
    if(AUTH.view === 'signup') await API.signUp(email, pass, name);
    else await API.signIn(email, pass);
    await bootApp();
  } catch(e){
    AUTH.busy = false;
    AUTH.err = e.message || 'Could not sign in.';
    renderAuth();
  }
}
