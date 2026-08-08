#!/usr/bin/env node
/**
 * Headless smoke test — walks every screen on all three tiers plus the coach
 * portal, and fails on any console or page error.
 *
 *   npm test
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/json'};

const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : req.url.slice(1));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404).end('nope'); return; }
  res.writeHead(200, {'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream'});
  fs.createReadStream(f).pipe(res);
});

await new Promise(r => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
const shots = path.join(root, 'shots');
fs.mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errs = [];
const watch = pg => {
  pg.on('pageerror', e => errs.push(`PAGEERROR ${e.message}`));
  pg.on('console', m => { if (m.type() === 'error') errs.push(`CONSOLE ${m.text()}`); });
};

/* ---------- client app, all three tiers ---------- */
const pg = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 });
watch(pg);
await pg.goto(base);
await pg.waitForTimeout(1800);          // demo-mode boot has a fallback timer

for (const uid of ['test_basic', 'test_personal', 'test_coaching']) {
  await pg.evaluate(u => openTestClient(u), uid);
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${shots}/${uid}-today.png`, fullPage: true });
  for (const tab of ['coach', 'plan', 'progress', 'profile']) {
    await pg.evaluate(t => goTab(t), tab);
    await pg.waitForTimeout(200);
    await pg.screenshot({ path: `${shots}/${uid}-${tab}.png`, fullPage: true });
  }
  // start whatever session is next and finish it
  await pg.evaluate(() => { goTab('today'); const u = activeUser();
    const s = u.plan.sessions.find(x => !x.done && !x.missed); if (s) openSession(s.id); });
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${shots}/${uid}-player.png`, fullPage: true });
  await pg.evaluate(() => { if (CV.player && CV.player.run) { startTracker(); CV.player.live.speed = 60; } });
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { if (CV.player && CV.player.live) { lapTracker(); finishTracker(); } });
  await pg.evaluate(() => { CV.player.fb = { rpe: 7, fatigue: 3, pain: 0, note: 'smoke test' }; renderClient(); });
  await pg.waitForTimeout(200);
  await pg.evaluate(() => saveSession());
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: `${shots}/${uid}-saved.png`, fullPage: true });
}

// library + zoom booking
await pg.evaluate(() => { openTestClient('test_coaching'); });
await pg.waitForTimeout(300);
await pg.evaluate(() => openZoomBooking());
await pg.waitForTimeout(250);
await pg.screenshot({ path: `${shots}/zoom-booking.png` });
await pg.evaluate(() => bookCall(3, '7:00 am'));
await pg.waitForTimeout(300);
await pg.evaluate(() => { CV.library = true; renderClient(); });
await pg.waitForTimeout(250);
await pg.screenshot({ path: `${shots}/library.png`, fullPage: true });

/* ---------- coach portal ---------- */
const pg2 = await browser.newPage({ viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 2 });
watch(pg2);
await pg2.goto(base);
await pg2.waitForTimeout(1800);
await pg2.evaluate(() => setRole('coach'));
await pg2.waitForTimeout(400);
await pg2.screenshot({ path: `${shots}/coach-dashboard.png`, fullPage: true });
for (const [i, name] of [[2,'clients'], [3,'inbox'], [4,'library'], [5,'builder']]) {
  await pg2.click(`#coachhead .cn:nth-child(${i})`);
  await pg2.waitForTimeout(300);
  await pg2.screenshot({ path: `${shots}/coach-${name}.png`, fullPage: true });
}
await pg2.evaluate(() => openClient('test_coaching'));
await pg2.waitForTimeout(500);
await pg2.screenshot({ path: `${shots}/coach-client-detail.png`, fullPage: true });
await pg2.fill('#coachin', 'Smoke test reply');
await pg2.click('.chatbox .send');
await pg2.waitForTimeout(400);

await browser.close();
server.close();

if (errs.length) { console.error('FAILED:\n' + [...new Set(errs)].join('\n')); process.exit(1); }
console.log(`✅ all screens rendered clean — screenshots in shots/`);
