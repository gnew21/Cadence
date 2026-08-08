/* ============ CADENCE — tiny SVG chart kit (line + bars, hover tooltips) ============ */
/* Validated with the dataviz palette checker in dark mode against the #211B45 chart
   surface: lightness band, chroma floor, CVD separation, normal-vision floor and
   contrast all pass. Re-run the validator if you change any of these. */
const CH = {ink:'#F2F0FF', ink2:'rgba(242,240,255,.72)', muted:'rgba(242,240,255,.5)',
  grid:'rgba(255,255,255,.10)', axis:'rgba(255,255,255,.18)',
  s1:'#8b7ce8', s2:'#d9743e', s3:'#1aa8a0', s1soft:'rgba(139,124,232,.45)', surface:'#211B45'};

function niceTicks(min, max, n=4){
  if(min === max){ min -= 1; max += 1; }
  const span = max - min, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1,2,2.5,5,10].map(m=>m*mag).find(s => span/s <= n+0.5) || mag*10;
  const lo = Math.floor(min/step)*step, hi = Math.ceil(max/step)*step;
  const t = []; for(let v=lo; v<=hi+1e-9; v+=step) t.push(+v.toFixed(6));
  return t;
}

/* series: [{name, color, points:[{x label, y}]}] — shared x categories */
function lineChart(el, {series, yFmt = v=>v, h=190, invertBetter=false}){
  const W = 340, H = h, padL = 38, padR = 10, padT = 12, padB = 24;
  const cats = series[0].points.map(p => p.x);
  const ys = series.flatMap(s => s.points.map(p => p.y));
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys));
  const y0 = ticks[0], y1 = ticks[ticks.length-1];
  const X = i => padL + (cats.length===1 ? (W-padL-padR)/2 : i * (W-padL-padR) / (cats.length-1));
  const Y = v => padT + (1 - (v - y0)/(y1 - y0)) * (H-padT-padB);
  let g = `<rect x="0" y="0" width="${W}" height="${H}" rx="16" fill="${CH.surface}"/>`;
  ticks.forEach(t => { g += `<line x1="${padL}" x2="${W-padR}" y1="${Y(t)}" y2="${Y(t)}" stroke="${CH.grid}" stroke-width="1"/>
    <text x="${padL-6}" y="${Y(t)+3.5}" text-anchor="end" font-size="9.5" fill="${CH.muted}" style="font-variant-numeric:tabular-nums">${yFmt(t)}</text>`; });
  const step = Math.ceil(cats.length / 6);
  const minGap = (W-padL-padR) / 7;
  cats.forEach((c,i) => {
    const isLast = i === cats.length-1;
    if(!isLast && i % step === 0 && (X(cats.length-1) - X(i)) < minGap) return; // avoid colliding with last label
    if(i % step === 0 || isLast){
    const last = i === cats.length-1, first = i === 0;
    const anch = last ? 'end' : first ? 'start' : 'middle';
    const xx = last ? W-2 : first ? padL-4 : X(i);
    g += `<text x="${xx}" y="${H-7}" text-anchor="${anch}" font-size="9.5" fill="${CH.muted}">${c}</text>`; } });
  series.forEach(s => {
    const d = s.points.map((p,i) => `${i?'L':'M'}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    s.points.forEach((p,i) => { g += `<circle cx="${X(i)}" cy="${Y(p.y)}" r="3" fill="${s.color}" stroke="${CH.surface}" stroke-width="2"/>`; });
    const lp = s.points[s.points.length-1];
    if(series.length > 1)
      g += `<text x="${X(s.points.length-1)-7}" y="${Y(lp.y)-9}" text-anchor="end" font-size="10" font-weight="700"
        fill="${CH.ink2}" stroke="${CH.surface}" stroke-width="3" paint-order="stroke" stroke-linejoin="round">${s.name}</text>`;
  });
  g += `<line id="xh" x1="0" x2="0" y1="${padT}" y2="${H-padB}" stroke="${CH.axis}" stroke-width="1" opacity="0"/>`;
  el.classList.add('viz','viz-root');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="chart">${g}</svg><div class="tip"></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = el.querySelector('#xh');
  function move(ev){
    const r = svg.getBoundingClientRect();
    const px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
    const vx = px / r.width * W;
    let best = 0, bd = 1e9;
    cats.forEach((c,i) => { const d = Math.abs(X(i)-vx); if(d<bd){bd=d; best=i;} });
    xh.setAttribute('x1', X(best)); xh.setAttribute('x2', X(best)); xh.setAttribute('opacity', .8);
    const lines = series.map(s => `<span style="opacity:.65">${s.name}:</span> <b>${yFmt(s.points[best].y)}</b>`);
    tip.innerHTML = `<div style="opacity:.7">${cats[best]}</div>` + lines.join('<br>');
    const topY = Math.min(...series.map(s => Y(s.points[best].y)));
    tip.style.left = (X(best)/W*100) + '%';
    tip.style.top = (topY/H*100) + '%';
    tip.style.opacity = 1;
  }
  function leave(){ tip.style.opacity = 0; xh.setAttribute('opacity', 0); }
  svg.addEventListener('mousemove', move); svg.addEventListener('touchstart', move, {passive:true});
  svg.addEventListener('touchmove', move, {passive:true});
  svg.addEventListener('mouseleave', leave); svg.addEventListener('touchend', leave);
  if(series.length > 1){
    el.insertAdjacentHTML('beforeend', `<div class="legend">` +
      series.map(s=>`<span class="li"><span class="sw" style="background:${s.color}"></span>${s.name}</span>`).join('') + `</div>`);
  }
}

/* bars: [{x, y}] single series, with target line optional */
function barChart(el, {bars, target, yFmt = v=>v, h=170, color = CH.s1}){
  const W = 340, H = h, padL = 30, padR = 8, padT = 12, padB = 24;
  const ymax = Math.max(...bars.map(b=>b.y), target||0, 1);
  const ticks = niceTicks(0, ymax, 3);
  const y1t = ticks[ticks.length-1];
  const bw = (W-padL-padR) / bars.length;
  const Y = v => padT + (1 - v/y1t) * (H-padT-padB);
  let g = `<rect width="${W}" height="${H}" rx="16" fill="${CH.surface}"/>`;
  ticks.forEach(t => { g += `<line x1="${padL}" x2="${W-padR}" y1="${Y(t)}" y2="${Y(t)}" stroke="${CH.grid}"/>
    <text x="${padL-5}" y="${Y(t)+3.5}" text-anchor="end" font-size="9.5" fill="${CH.muted}">${yFmt(t)}</text>`; });
  const maxW = 64;
  bars.forEach((b,i) => {
    const w = Math.min(bw*0.64, maxW);
    const x = padL + i*bw + (bw - w)/2, y = Y(b.y), hh = Math.max(H-padB-y, 2);
    g += `<path class="bar" data-i="${i}" d="M${x},${H-padB} L${x},${y+4} Q${x},${y} ${x+4},${y} L${x+w-4},${y} Q${x+w},${y} ${x+w},${y+4} L${x+w},${H-padB} Z"
      fill="${b.hl ? color : CH.s1soft}"/>`;
    g += `<text x="${x+w/2}" y="${H-7}" text-anchor="middle" font-size="9.5" fill="${CH.muted}">${b.x}</text>`;
  });
  if(target) g += `<line x1="${padL}" x2="${W-padR}" y1="${Y(target)}" y2="${Y(target)}" stroke="${CH.ink2}" stroke-dasharray="4 4" stroke-width="1.2" opacity=".55"/>
    <text x="${padL+3}" y="${Y(target)-5}" text-anchor="start" font-size="9" font-weight="600" fill="${CH.ink2}"
      stroke="${CH.surface}" stroke-width="3" paint-order="stroke" stroke-linejoin="round">target</text>`;
  el.classList.add('viz','viz-root');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}</svg><div class="tip"></div>`;
  const tip = el.querySelector('.tip'), svg = el.querySelector('svg');
  svg.querySelectorAll('.bar').forEach(p => {
    const show = () => { const i = +p.dataset.i;
      tip.innerHTML = `<div style="opacity:.7">${bars[i].x}</div><b>${yFmt(bars[i].y)}</b>${bars[i].note?` <span style="opacity:.7">${bars[i].note}</span>`:''}`;
      const x = padL + i*bw + bw/2;
      tip.style.left = (x/W*100)+'%'; tip.style.top = (Y(bars[i].y)/H*100)+'%'; tip.style.opacity = 1; };
    p.addEventListener('mouseenter', show); p.addEventListener('touchstart', show, {passive:true});
    p.addEventListener('mouseleave', () => tip.style.opacity = 0);
  });
  svg.addEventListener('touchend', () => setTimeout(()=>tip.style.opacity=0, 1200));
}
