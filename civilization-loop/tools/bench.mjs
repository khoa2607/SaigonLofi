// Civilization Loop frame-rate benchmark (headless Chromium, software rendering, real frames). Writes no files.
// node tools/bench.mjs [label] [--quick]     prints one line per scene and a JSON summary
// For each scene: the world runs at normal speed for 6 s after a 2.5 s warm-up; every requestAnimationFrame interval is recorded.
// Reported: average fps, frame-time p50/p95/p99 (ms), "1% low" fps (1000/p99), frames over 33 ms and 50 ms, time inside the renderer's draw
// call per frame (ms, Avian) and JS heap at start/end (MB).
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.join(here, '..', '..'), require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, s) => { const f = path.join(repo, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/`;
const label = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'run', quick = process.argv.includes('--quick');
const SCENES = [
  ['human-early-day', 'civilization-loop/index.html?species=human&seed=10&era=1&time=0.42'],
  ['human-medieval-day', 'civilization-loop/index.html?species=human&seed=10&era=4&time=0.42'],
  ['human-cyberpunk-night', 'civilization-loop/index.html?species=human&seed=10&era=7&time=0.0'],
  ['avian-early-day', 'civilization-loop/index.html?species=avian&seed=3&warp=20&time=0.42'],
  ['avian-crown-day', 'civilization-loop/index.html?species=avian&seed=3&warp=134&time=0.42'],
  ['avian-celestial-night', 'civilization-loop/index.html?species=avian&seed=11&warp=142&time=0.0'],
  ['avian-aurora-day', 'civilization-loop/index.html?species=avian&seed=11&warp=300&time=0.42'],
  ['avian-aurora-night', 'civilization-loop/index.html?species=avian&seed=11&warp=300&time=0.0'],
  ['avian-aurora-night-s5', 'civilization-loop/index.html?species=avian&seed=5&warp=300&time=0.0'],
].filter((s, i) => !quick || [2, 5, 7].includes(i));
const b = await chromium.launch(); const rows = [];
for (const [name, url] of SCENES) {
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await pg.goto(base + url); await pg.waitForTimeout(2500);
  const r = await pg.evaluate(async () => {
    try { if (window.CL && CL.setSpeed) CL.setSpeed(1); } catch (e) { }
    const R = window.CL && CL.R; let drawMs = 0, draws = 0; if (R && R.draw && !R.__wrapped) { const f = R.draw; R.draw = function (...a) { const t = performance.now(); const x = f.apply(this, a); drawMs += performance.now() - t; draws++; return x; }; R.__wrapped = true; }
    const heap0 = performance.memory ? performance.memory.usedJSHeapSize : 0; await new Promise(r => setTimeout(r, 500));
    const iv = []; let last = performance.now(); const t0 = last;
    await new Promise(res => { const f = t => { iv.push(t - last); last = t; if (t - t0 < 6000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const s = iv.slice(1).sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.floor(s.length * p))], avg = s.reduce((a, v) => a + v, 0) / s.length;
    return { frames: s.length, fps: +(1000 / avg).toFixed(1), avgMs: +avg.toFixed(1), p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), p99: +q(0.99).toFixed(1), low1: +(1000 / q(0.99)).toFixed(1), over33: s.filter(v => v > 33.4).length, over50: s.filter(v => v > 50).length, drawMs: draws ? +(drawMs / draws).toFixed(1) : null, heap0: +(heap0 / 1048576).toFixed(1), heap1: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : 0, structs: window.CL && CL.S && CL.S.civ && CL.S.civ.structures ? CL.S.civ.structures.length : (window.CL && CL.S && CL.S.buildings ? CL.S.buildings.length : null) };
  });
  rows.push({ name, ...r, errs: errs.length }); console.log(`${name.padEnd(24)} fps ${String(r.fps).padStart(5)}  avg ${r.avgMs}ms  p50 ${r.p50}  p95 ${r.p95}  p99 ${r.p99}  1%low ${r.low1}  >33ms ${r.over33}  >50ms ${r.over50}  draw ${r.drawMs}ms  heap ${r.heap0}->${r.heap1}MB  n=${r.structs}${errs.length ? '  ERR ' + errs[0] : ''}`);
  await ctx.close();
}
// gallery -> Civilization Loop startup: time from the click to the world objects of the framed world (it opens in a gallery frame, so the gallery's music keeps playing)
{ const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }), pg = await ctx.newPage(); await pg.goto(base); await pg.waitForTimeout(1500); const t0 = Date.now(); await pg.click('.mcard[data-world="civloop"]'); await pg.waitForFunction(() => { const f = document.getElementById('clFrame'), w = f && f.contentWindow; return !!(w && w.CL && (w.CL.R || w.CL.S)); }, null, { timeout: 30000 }); const tReady = Date.now() - t0; await pg.waitForTimeout(200); rows.push({ name: 'gallery-to-civloop', readyMs: tReady }); console.log(`gallery-to-civloop       ready after ${tReady} ms (click to world objects available, including the 560 ms card zoom)`); await ctx.close(); }
await b.close(); srv.close(); console.log('JSON ' + JSON.stringify({ label, rows }));
