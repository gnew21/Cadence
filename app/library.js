/* ============================================================
 * CADENCE — exercise library
 * One filter/sort engine shared by the client app and the coach
 * portal, so the two can never drift apart.
 * ============================================================ */

const LIB = {q:'', pattern:'All', muscles:[], sort:'pattern', equipOnly:false};

function libReset(){ LIB.q=''; LIB.pattern='All'; LIB.muscles=[]; LIB.sort='pattern'; LIB.equipOnly=false; }

/** Apply the current filters and return exercises grouped into sections. */
function libResults(profile){
  const mine = profile ? new Set(availableExercises(profile).map(e => e.id)) : null;
  let list = EXDB.filter(e => {
    if(LIB.pattern !== 'All' && e.pattern !== LIB.pattern) return false;
    if(LIB.muscles.length && !LIB.muscles.some(m => e.muscles.includes(m))) return false;
    if(LIB.equipOnly && mine && !mine.has(e.id)) return false;
    if(LIB.q){
      const hay = (e.name + ' ' + e.pattern + ' ' + e.muscles.join(' ') + ' ' +
                   e.equip.map(q => EQUIP[q]).join(' ')).toLowerCase();
      if(!hay.includes(LIB.q)) return false;
    }
    return true;
  });

  const byName = (a,b) => a.name.localeCompare(b.name);

  if(LIB.sort === 'name')  return [{title:null, items:list.sort(byName)}];
  if(LIB.sort === 'level') return [1,2,3].map(l => ({
      title: ['Beginner','Intermediate','Advanced'][l-1],
      items: list.filter(e => e.level === l).sort(byName),
    })).filter(g => g.items.length);

  if(LIB.sort === 'muscle'){
    // An exercise appears under every muscle it trains — that's the point of this view.
    // But if you've filtered to specific muscles, only those sections are shown, otherwise
    // asking for "glutes" would still surface a Quads and a Back section.
    const shown = LIB.muscles.length ? LIB.muscles : ALL_MUSCLES;
    return shown.map(m => ({
      title: m,
      items: list.filter(e => e.muscles.includes(m)).sort(byName),
    })).filter(g => g.items.length);
  }

  // default: movement pattern, in the order the engine builds sessions
  const order = ['Squat','Hinge','Lunge','Push (Horizontal)','Push (Vertical)',
                 'Pull (Horizontal)','Pull (Vertical)','Core','Glutes','Calves'];
  const seen = [...new Set(list.map(e => e.pattern))]
    .sort((a,b) => (order.indexOf(a)+99)%100 - (order.indexOf(b)+99)%100);
  return seen.map(p => ({title:p, items:list.filter(e => e.pattern === p).sort(byName)}));
}

function libCount(){ return libResults(null).reduce((a,g) => a + g.items.length, 0); }

/** The filter bar. `onchange` is the name of the re-render function to call. */
function libControls(rerender, profile){
  const patterns = ['All', ...new Set(EXDB.map(e => e.pattern))];
  const active = LIB.muscles.length + (LIB.pattern !== 'All' ? 1 : 0) + (LIB.equipOnly ? 1 : 0);
  return `
    <div style="position:relative">
      <input class="searchbar" style="padding-left:42px" placeholder="Search exercises, muscles or kit…"
        value="${esc(LIB.q)}" oninput="LIB.q=this.value.toLowerCase();${rerender}();libFocus()">
      <span class="muted" style="position:absolute;left:14px;top:50%;transform:translateY(-50%)">${icon('search',18)}</span>
    </div>

    <div class="spread" style="margin-top:12px">
      <div class="row" style="gap:7px">
        <span class="small muted b">Sort</span>
        <select class="libsel" onchange="LIB.sort=this.value;${rerender}()">
          ${LIB_SORTS.map(o => `<option value="${o.id}" ${LIB.sort===o.id?'selected':''}>${o.label}</option>`).join('')}
        </select>
      </div>
      <span class="small muted">${libCount()} of ${EXDB.length}${active?` · ${active} filter${active>1?'s':''}`:''}</span>
    </div>

    <div class="filterscroll" style="margin-top:10px">
      ${patterns.map(p => `<button class="chip ${LIB.pattern===p?'tag-ink':'tag-line'}" style="padding:7px 13px;cursor:pointer"
        onclick="LIB.pattern='${p}';${rerender}()">${p === 'All' ? 'All movements' : p}</button>`).join('')}
    </div>

    <div style="margin-top:8px">
      ${Object.entries(MUSCLE_GROUPS).map(([group, muscles]) => `
        <div class="row" style="align-items:flex-start;gap:9px;margin-top:7px">
          <span class="small muted b" style="min-width:78px;padding-top:6px">${group}</span>
          <div class="filterwrap">${muscles.map(m => `<button class="chip ${LIB.muscles.includes(m)?'tag-brand':'tag-line'}"
            style="padding:6px 12px;cursor:pointer" onclick="libToggleMuscle('${m}');${rerender}()">${m}</button>`).join('')}</div>
        </div>`).join('')}
    </div>

    ${profile ? `<label class="row" style="margin-top:12px;cursor:pointer">
      <div class="tgl ${LIB.equipOnly?'on':''}" onclick="LIB.equipOnly=!LIB.equipOnly;${rerender}()"></div>
      <span class="small">Only show what I can do with my kit</span></label>` : ''}

    ${active ? `<button class="link small" style="margin-top:10px" onclick="libReset();${rerender}()">Clear filters</button>` : ''}`;
}

function libToggleMuscle(m){
  const i = LIB.muscles.indexOf(m);
  i >= 0 ? LIB.muscles.splice(i, 1) : LIB.muscles.push(m);
}
function libFocus(){
  const el = document.querySelector('.searchbar');
  if(el){ el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}

/** One exercise row, shared by both surfaces. */
function libRow(e, profile, prefs){
  const mine = profile ? availableExercises(profile).some(x => x.id === e.id) : true;
  const removed = prefs && (prefs.removed || []).some(r => r.exId === e.id);
  return `<button class="card" style="text-align:left;width:100%${removed?';opacity:.55':''}" onclick="showEx('${e.id}')">
    <div class="spread"><span class="b small">${esc(e.name)}</span>
      ${removed ? '<span class="chip tag-crit">removed</span>'
        : profile ? (mine ? `<span class="chip tag-good">${icon('check',12)} your kit</span>`
                          : '<span class="chip tag-line">needs other kit</span>')
        : `<span class="chip tag-brand">L${e.level}</span>`}</div>
    <div class="small muted" style="margin-top:4px">${e.pattern} · ${e.muscles.join(' · ')}</div>
    <div class="small muted" style="margin-top:2px">${e.equip.map(q=>EQUIP[q]).join(', ')}</div>
  </button>`;
}

/** Render grouped results. */
function libSections(groups, profile, prefs){
  if(!groups.length || !groups.some(g => g.items.length))
    return `<div class="card" style="margin-top:12px"><p class="muted small">Nothing matches those filters.</p></div>`;
  return groups.map(g => `
    ${g.title ? `<div class="spread" style="margin:18px 2px 8px">
      <span class="b small">${esc(g.title)}</span><span class="small muted">${g.items.length}</span></div>` : '<div style="height:12px"></div>'}
    <div class="stack">${g.items.map(e => libRow(e, profile, prefs)).join('')}</div>`).join('');
}
