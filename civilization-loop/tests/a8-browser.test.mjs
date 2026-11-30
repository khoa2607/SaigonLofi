// A8 (Avian living city) in a real browser: at the unchanged 1x Home camera the advanced city shows sky-trains on guideways, wing-pods, cargo gliders, spaceport shuttles and holographic
// glyph boards; they move; night is far more luminous than day; the traffic follows the simulation (none before the neon grid); the frame rate holds; nothing errors.
// Headless Chromium through Playwright. Run: node tests/a8-browser.test.mjs [--shots]   (writes docs/screenshots/a8/)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const shots = process.argv.includes('--shots'), dir = path.join(root, 'docs', 'screenshots', 'a8'); if (shots) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch(); const errs = [];
async function open(q, w = 1600, h = 900, wait = 3500) { const pg = await browser.newPage({ viewport: { width: w, height: h } }); pg.on('pageerror', e => errs.push(String(e).slice(0, 200))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); await pg.goto(`${base}?species=avian&${q}`); await pg.waitForTimeout(wait); return pg; }
const shot = async (pg, n) => { if (shots) await pg.screenshot({ path: path.join(dir, n) }); };
const transit = pg => pg.evaluate(() => CL.R.civL.stats().transit);
const lumPx = pg => pg.evaluate(() => { const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, sum = 0, px = 0; for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); sum += l; px++; if (l > 150 && sat > 70) n++; } return { lit: n, mean: Math.round(sum / px) }; });
const frameDiff = pg => pg.evaluate(async () => { const c = document.querySelector('canvas'), g = c.getContext('2d'), a = g.getImageData(0, 0, c.width, c.height).data.slice(); await new Promise(r => setTimeout(r, 1000)); const b = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < a.length; i += 16) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n; });
try {
  // ================================================================= the living city at night (seed 11, aurora metropolis), the camera untouched
  const n = await open('seed=11&time=0.0&speed=0&warp=300'); const lvl = await n.evaluate(() => CL.R.lvl);
  let mx = { trains: 0, carriages: 0, pods: 0, cargo: 0, shuttles: 0, signs: 0, lines: 0 }; for (let i = 0; i < 10; i++) { const t = await transit(n); for (const k in mx) mx[k] = Math.max(mx[k], t[k]); if (shots && (i === 0 || i === 5)) await shot(n, `living-night-1600x900-${i}.png`); await n.waitForTimeout(1500); }
  check('the camera is the unchanged Home view (1x for this large city)', lvl === 1, lvl);
  check('a connected transit system: 1+ guideway lines with 2+ sky-trains and 8+ carriages, 10+ wing-pods, 2+ cargo gliders, 5+ glyph boards', mx.lines >= 1 && mx.trains >= 2 && mx.carriages >= 8 && mx.pods >= 10 && mx.cargo >= 2 && mx.signs >= 5, mx);
  check('spaceport shuttles fly at least some of the time over 15 seconds', mx.shuttles >= 1, mx.shuttles);
  const moveN = await frameDiff(n); check('the city moves: a second apart, thousands of sampled pixels change (vehicles, trails, signs, lights)', moveN > 400, moveN);
  await n.close();
  // brightness is compared on still frames with the time of day held (the dev flag `freeze` also stops the render clock); traffic and motion are measured on live pages
  const nf = await open('seed=11&time=0.0&freeze&speed=0&warp=300'); await shot(nf, 'living-night-still-1600x900.png'); const nightLum = await lumPx(nf); await nf.close();
  const df = await open('seed=11&time=0.42&freeze&speed=0&warp=300'); await shot(df, 'living-day-1600x900.png'); const dayLum = await lumPx(df); await df.close();
  const d = await open('seed=11&time=0.42&speed=0&warp=300'); const dayT = await transit(d), moveD = await frameDiff(d); await d.close();
  check('day and night are distinct moods: the night picture is far darker overall (mean luminance under 60 % of the day) yet holds 15,000+ bright saturated light pixels', nightLum.mean < dayLum.mean * 0.6 && nightLum.lit > 15000, { nightLum, dayLum });
  check('by day the traffic still runs (vehicles present and moving)', dayT.pods >= 10 && dayT.carriages >= 8 && moveD > 200, { dayT, moveD });
  // ================================================================= traffic follows the simulation: none before the neon grid
  const e = await open('seed=3&time=0.0&speed=0&warp=134'), et = await transit(e), pl = await e.evaluate(() => CL.S.civ.plateau); await e.close();
  check('no vehicles exist in a crown metropolis (the traffic comes with gridcraft and skyways, not with time)', et.pods + et.trains + et.cargo + et.shuttles === 0, { pl, et });
  // ================================================================= 1280x720 and the frame rate in the measured scene
  const s = await open('seed=11&time=0.0&speed=1&warp=300', 1280, 720); await shot(s, 'living-night-1280x720.png'); const st = await transit(s); await s.close();
  check('at 1280x720 the transit system is on screen as well', st.carriages >= 6 && st.pods >= 6, st);
  const pf = await open('seed=11&time=0.0&warp=142', 1600, 900, 2000); await pf.evaluate(() => CL.setSpeed(1));
  const fps = await pf.evaluate(() => new Promise(res => { let k = 0; const t0 = performance.now(); const f = () => { k++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(k / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); })); await pf.close();
  check('performance: the night city with its traffic runs at 30 fps or better in headless software rendering (seed 11, year 142)', fps >= 30, +fps.toFixed(1));
  check('no console or page errors', errs.length === 0, errs);
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
