/* ============================================================
 * CADENCE — device & app integrations
 *
 * Strava / Garmin / Apple Watch are OAuth handshakes in production;
 * here they simulate a connection and produce a plausible recent
 * activity list so the import flow can be tested end to end.
 *
 * The file upload is NOT simulated — GPX and TCX are parsed for
 * real, so a file exported from any watch gives true distance,
 * duration and splits.
 * ============================================================ */

/* Personal and Coaching only. */
const canIntegrate = u => u.profile.tier !== 'basic';

function renderIntegrations(u){
  return `<div class="card" style="margin-top:12px"><span class="b">Connected apps & devices</span>
    ${!canIntegrate(u) ? `
      <p class="small muted" style="margin:4px 0 12px">Auto-import from Strava, Garmin and Apple Watch is on Personal and above.</p>
      <button class="btn btn-primary btn-sm" style="width:100%" onclick="CV.tab='profile';renderClient();toast('Choose a plan below')">Upgrade to connect</button>`
    : `<p class="small muted" style="margin:4px 0 12px">Sessions you record elsewhere land in Cadence automatically, and your coach sees them too.</p>
      <div class="stack">${INTEGRATIONS.map(p => {
        const on = (u.integrations || []).includes(p.id);
        if(p.manual) return `<button class="opt" onclick="openFileImport()">
          <span class="oicn" style="background:rgba(142,107,255,.2);color:#C5B4FF">${icon('book',19)}</span>
          <span style="flex:1"><div class="t">${p.name}</div><div class="d">${p.blurb}</div></span>
          <span class="chip tag-line">Import</span></button>`;
        return `<button class="opt ${on?'on':''}" onclick="toggleIntegration('${p.id}')">
          <span class="oicn" style="background:${p.colour}22;color:${p.colour}">${icon(p.id==='apple'?'watch':p.id==='garmin'?'watch':'run',19)}</span>
          <span style="flex:1"><div class="t">${p.name}</div><div class="d">${on ? 'Connected · syncing automatically' : p.blurb}</div></span>
          <span class="chip ${on?'tag-good':'tag-line'}">${on ? 'Connected' : 'Connect'}</span></button>`;
      }).join('')}</div>`}
  </div>`;
}

function toggleIntegration(id){
  const u = activeUser();
  u.integrations = u.integrations || [];
  const p = INTEGRATIONS.find(x => x.id === id);
  if(u.integrations.includes(id)){
    u.integrations = u.integrations.filter(x => x !== id);
    API.setIntegration(u, id, false);
    renderClient(); toast(`${p.name} disconnected`);
    return;
  }
  toast(`Opening ${p.name} to authorise…`);
  setTimeout(() => {
    u.integrations.push(id);
    API.setIntegration(u, id, true);
    renderClient();
    toast(`${p.name} connected — pulling recent activity`);
  }, 900);
}

/* ---------- import picker ---------- */
/** Plausible recent activity from a connected provider, for the import sheet. */
function providerActivities(u, providerId){
  const seed = providerId.length + u.profile.days.length;
  const base = [
    {name:'Morning Run',    km:5.4,  min:31.8, kind:'run', ago:'Yesterday, 7:05 am'},
    {name:'Easy Shakeout',  km:3.1,  min:19.4, kind:'run', ago:'2 days ago, 6:40 pm'},
    {name:'Long Run',       km:11.2, min:68.5, kind:'run', ago:'4 days ago, 8:15 am'},
    {name:'Strength Session',km:0,   min:52.0, kind:'gym', ago:'3 days ago, 5:30 pm'},
  ];
  return base.map((a, i) => ({...a, id:providerId + i, km:+(a.km * (1 + ((seed + i) % 5) / 100)).toFixed(2)}));
}

function openImport(sessionKind){
  const u = activeUser();
  const connected = (u.integrations || []).filter(id => {
    const p = INTEGRATIONS.find(x => x.id === id);
    return p && p.kinds.includes(sessionKind);
  });
  sheet(`
    <h3 style="font-weight:700;margin-bottom:2px">Import a workout</h3>
    <p class="small muted" style="margin-bottom:14px">Pull it from a connected app, or upload a file from any watch.</p>
    ${connected.length ? connected.map(id => {
      const p = INTEGRATIONS.find(x => x.id === id);
      const acts = providerActivities(u, id).filter(a => a.kind === sessionKind);
      return `<div class="spread" style="margin:14px 2px 8px">
          <span class="b small row">${icon('run',15)} ${p.name}</span><span class="small muted">${acts.length} recent</span></div>
        <div class="stack">${acts.map(a => `<button class="opt" onclick="applyImport('${a.id}','${id}','${sessionKind}')">
          <span style="flex:1"><div class="t">${esc(a.name)}</div>
            <div class="d">${a.km ? a.km + ' km · ' : ''}${fmtTime(a.min)} · ${a.ago}</div></span>
          <span class="chip tag-brand">Use</span></button>`).join('')}</div>`;
    }).join('')
    : `<div class="card" style="margin-bottom:12px"><p class="small muted">No apps connected yet. Connect one in Profile, or upload a file below.</p></div>`}
    <div class="divider" style="margin:16px 0"></div>
    <button class="btn btn-line" onclick="openFileImport()">${icon('book',17)} Upload GPX, TCX or FIT</button>
    <p class="small muted" style="margin-top:8px;text-align:center">GPX and TCX are read directly — distance, duration and splits come from the file.</p>`);
}

function applyImport(actId, providerId, kind){
  const u = activeUser();
  const a = providerActivities(u, providerId).find(x => x.id === actId);
  const p = INTEGRATIONS.find(x => x.id === providerId);
  if(!CV.player) { closeSheet(); return; }
  if(kind === 'run'){
    CV.player.run.dist = a.km;
    CV.player.run.time = a.min;
    CV.player.run.source = p.name;
    CV.player.live = CV.player.live || {state:'done', elapsed:a.min*60000, km:a.km, laps:[]};
    CV.player.live.state = 'done';
  }
  closeSheet(); renderClient();
  toast(`Imported from ${p.name}`);
}

/* ---------- real file parsing ---------- */
function openFileImport(){
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.gpx,.tcx,.fit,.csv,application/gpx+xml,text/xml';
  input.onchange = async () => {
    const f = input.files[0]; if(!f) return;
    toast(`Reading ${f.name}…`);
    try {
      const text = await f.text();
      const parsed = parseActivityFile(f.name, text);
      if(!parsed) return toast('Could not read that file — try a GPX or TCX export');
      if(CV.player && CV.player.run){
        CV.player.run.dist = parsed.km;
        CV.player.run.time = parsed.min;
        CV.player.run.splits = parsed.splits;
        CV.player.run.source = f.name;
        CV.player.live = {state:'done', elapsed:parsed.min*60000, km:parsed.km, laps:[]};
        closeSheet(); renderClient();
      } else {
        closeSheet();
      }
      toast(`Imported ${parsed.km} km · ${fmtTime(parsed.min)}`);
    } catch(e){
      toast('Could not read that file');
    }
  };
  input.click();
}

const R_EARTH = 6371;
function haversine(a, b){
  const toRad = d => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const s = Math.sin(dLat/2)**2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon/2)**2;
  return 2 * R_EARTH * Math.asin(Math.sqrt(s));
}

/** Reads GPX or TCX and returns {km, min, splits[]}. Real parsing, no simulation. */
function parseActivityFile(name, text){
  const lower = name.toLowerCase();
  if(lower.endsWith('.fit')) return null;          // FIT is binary — needs a decoder library
  let doc;
  try { doc = new DOMParser().parseFromString(text, 'application/xml'); } catch(e){ return null; }
  if(doc.querySelector('parsererror')) return null;

  // GPX trackpoints, then TCX trackpoints
  let pts = [...doc.getElementsByTagName('trkpt')].map(n => ({
    lat:+n.getAttribute('lat'), lon:+n.getAttribute('lon'),
  }));
  if(!pts.length){
    pts = [...doc.getElementsByTagName('Trackpoint')].map(n => {
      const pos = n.getElementsByTagName('Position')[0];
      return pos ? {
        lat:+pos.getElementsByTagName('LatitudeDegrees')[0].textContent,
        lon:+pos.getElementsByTagName('LongitudeDegrees')[0].textContent,
      } : null;
    }).filter(Boolean);
  }
  const times = [...doc.getElementsByTagName('time'), ...doc.getElementsByTagName('Time')]
    .map(n => Date.parse(n.textContent)).filter(t => !isNaN(t)).sort((a,b) => a - b);

  if(pts.length < 2) return null;
  let km = 0; const splits = []; let lastSplitKm = 0, lastIdx = 0;
  for(let i = 1; i < pts.length; i++){
    km += haversine(pts[i-1], pts[i]);
    if(km - lastSplitKm >= 1){
      const frac = times.length ? (times[Math.min(i, times.length-1)] - times[lastIdx]) / 60000 : 0;
      splits.push({km:+(km - lastSplitKm).toFixed(2), min:+frac.toFixed(2)});
      lastSplitKm = km; lastIdx = i;
    }
  }
  const min = times.length >= 2 ? (times[times.length-1] - times[0]) / 60000 : km * 6;
  return {km:+km.toFixed(2), min:+min.toFixed(1), splits};
}
