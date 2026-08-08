#!/usr/bin/env node
/**
 * Inlines the whole app into one shareable HTML file (demo mode only).
 * Handy for sending the prototype to someone with no server involved.
 *
 *   node scripts/build-single-file.mjs   →  dist/cadence-preview.html
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const SCRIPTS = ['icons.js','data.js','engine.js','store.js','charts.js','library.js','api.js',
  'client.js','client2.js','community.js','integrations.js','call.js','coach.js','auth.js','main.js'];

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1">
<meta name="theme-color" content="#F2EFFB">
<title>Cadence — preview</title>
<style>
${read('app/fonts.css')}
${read('app/styles.css')}
</style>
</head>
<body>
<div id="aurora"><i class="a1"></i><i class="a2"></i><i class="a3"></i></div>
<div id="rolebar"></div>
<div id="frame">
  <div id="phone"><div id="screen"></div><div id="tabbar"></div></div>
  <div id="coachwrap" style="display:none">
    <div class="co-head" id="coachhead"></div>
    <div class="co-body" id="coachbody"></div>
  </div>
</div>
<div id="callwrap"><div id="callbody"></div></div>
<div id="sheetwrap"><div class="dim"></div><div id="sheet"></div></div>
<div id="toast"></div>
<script>
window.CADENCE_CONFIG = {};   // single-file build is always demo mode
${SCRIPTS.map(f => read('app/' + f)).join('\n')}
window.dispatchEvent(new Event('cadence:ready'));
</script>
</body>
</html>`;

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/cadence-preview.html'), html);
console.log(`dist/cadence-preview.html — ${(html.length / 1024).toFixed(1)} KB`);
