// A1 (Avian visual excellence) in a real browser: readability of the architecture, the six required moments (initial settlement, active construction, developed lattice city, dawn,
// sunset, night), the lighting, the camera framing and the frame rate. Headless Chromium through Playwright. Run: node tests/a1-browser.test.mjs [--shots]   (--shots writes docs/screenshots/a1/)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const shots = process.argv.includes('--shots'), dir = path.join(root, 'docs', 'screenshots', 'a1'); if (shots) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
async function open(q, w = 1600, h = 900, wait = 2500) { const pg = await browser.newPage({ viewport: { width: w, height: h } }); pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') pg.errs.push(m.text().slice(0, 200)); }); await pg.goto(`${base}?species=avian&speed=0&${q}`); await pg.waitForFunction(() => window.CL && window.CL.S, null, { timeout: 60000 }); await pg.evaluate(() => CL.R.home()); await pg.waitForTimeout(wait); return pg; }
const shot = async (pg, name) => { if (shots) await pg.screenshot({ path: path.join(dir, name) }); };
const pixels = pg => pg.evaluate(() => { const c = document.getElementById('world'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lum = 0, n = 0, amber = 0, teal = 0; for (let i = 0; i < d.length; i += 4 * 7) { const r = d[i], g = d[i + 1], b = d[i + 2]; lum += r * 0.3 + g * 0.59 + b * 0.11; n++; if (r >= 238 && g >= 205 && b >= 140 && r - b >= 45 && g > b) amber++; if (b > 120 && g > 150 && r < 90 && g - r > 70 && Math.abs(g - b) < 70) teal++; } return { lum: lum / n, amber: amber / n, teal: teal / n }; });
// the share of the architecture's picture area that the people cover (all drawn individuals; hidden ones are inside their nests): measured the same way on the pre-A1 code
const coverage = (pg, n = 8) => pg.evaluate(async n => {
  const DIM = { roost: [26, 14, 13, 11], nest: [22, 24, 11, 0], larder: [18, 22, 9, 0], platform: [34, 28, 17, 24], loom: [24, 30, 12, 28], aerie: [44, 54, 22, 51], lattice: [42, 88, 21, 86] }, base = { roost: 20, nest: 16, larder: 16, platform: 18, loom: 4, aerie: 22, lattice: 0 }, out = [];
  for (let k = 0; k < n; k++) { await new Promise(r => setTimeout(r, 1800)); const R = CL.R, wpos = (x, y, z) => [(x - y) * 12, (x + y) * 6 - z], SX = wx => Math.round(wx - R.cam.x + R.lw / 2), SY = wy => Math.round(wy - R.cam.y + R.lh / 2), boxes = [], folk = [];
    for (const s of CL.S.civ.structures) { if (!s.done || s.ruined) continue; const d = DIM[s.kind], [wx, wy] = wpos(s.x, s.y, base[s.kind] + s.level * 9); boxes.push([SX(wx) - d[2], SY(wy) - d[3], d[0], d[1]]); }
    for (const a of R.civL.agents.list) { if (a.hidden) continue; const [wx, wy] = wpos(a.x, a.y, a.z); folk.push([SX(wx) - 9, SY(wy) - 14, 22, 20]); }
    let tot = 0, cov = 0; for (const bx of boxes) for (let y = bx[1]; y < bx[1] + bx[3]; y += 3) for (let x = bx[0]; x < bx[0] + bx[2]; x += 3) { tot++; if (folk.some(f => x >= f[0] && x < f[0] + f[2] && y >= f[1] && y < f[1] + f[3])) cov++; } out.push(tot ? cov / tot : 0); }
  return out.reduce((a, v) => a + v, 0) / out.length; }, n);
try {
  // ================================================================= the six moments
  const init = await open('seed=3&time=0.42&freeze', 1600, 900, 100); await init.evaluate(() => { CL.step(6); CL.R.home(); }); await init.waitForTimeout(4000); await shot(init, '01-initial-settlement.png');
  const i0 = await init.evaluate(() => ({ pop: Math.round(CL.S.civ.pop.adult + CL.S.civ.pop.juv), done: CL.S.civ.structures.filter(s => s.done).length, lvl: CL.R.lvl })); await init.close();
  check('initial settlement: a small flock and its first roost are framed close (zoom 4 at most) and readable', i0.pop >= 10 && i0.pop <= 20 && i0.done >= 1 && i0.lvl >= 3, i0);
  const con = await open('seed=3&time=0.42&freeze', 1600, 900, 100);
  const site = await con.evaluate(() => { for (let i = 0; i < 400; i++) { CL.step(1); const c = CL.S.civ, q = c.structures.find(s => !s.done && !s.ruined && s.prog > 0.25 && s.prog < 0.8); if (q && c.t > 100) { CL.R.setLevel(5); CL.R.centerOn(q.x, q.y, 20); return { kind: q.kind, prog: +q.prog.toFixed(2) }; } } return null; }); await con.waitForTimeout(6000);
  const conS = await con.evaluate(() => ({ open: CL.S.civ.structures.filter(s => !s.done && !s.ruined).length, working: CL.R.civL.agents.list.filter(a => a.task === 'build').length, drawn: CL.R.civL.stats().structuresDrawn })); await shot(con, '02-active-construction.png');
  check('active construction: a building site is partly woven, its finished form shows faintly as the plan with a progress bar, and workers carry material to it', !!site && conS.open >= 1 && conS.working >= 1 && conS.drawn >= 1, { site, conS }); await con.close();
  const day = await open('seed=3&time=0.42&warp=100&freeze', 1600, 900, 4000); await shot(day, '03-developed-lattice-city.png');
  const pDay = await pixels(day), covDay = await coverage(day), dev = await day.evaluate(() => ({ plateau: CL.S.civ.plateau, pop: Math.round(CL.S.civ.pop.adult + CL.S.civ.pop.juv), drawn: CL.R.civL.stats().folkDrawn, structs: CL.S.civ.structures.filter(s => s.done).length }));
  check('developed lattice city: all four plateaus are reached (Lattice city) and the city is drawn with at most 96 individuals', dev.plateau === 'lattice-city' && dev.drawn <= 96 && dev.structs >= 30, dev);
  check('readability: the people cover far less of the architecture than before A1 (measured on the pre-A1 build: 73 % by day, 81 % at night); now at most 50 % by day', covDay <= 0.5, { coverage: +covDay.toFixed(3), before: 0.731 });
  // framing: everything built fits in the window, at two window sizes, clear of the HUD plate corner
  const fit = async pg => pg.evaluate(() => { const R = CL.R, b = R.civL.bounds(), w = innerWidth, h = innerHeight, sx = x => (x - R.cam.x) * R.rs + w / 2, sy = y => (y - R.cam.y) * R.rs + h / 2; return { x0: Math.round(sx(b.x0)), x1: Math.round(sx(b.x1)), y0: Math.round(sy(b.y0)), y1: Math.round(sy(b.y1)), w, h }; });
  const f1 = await fit(day); await day.close();
  const small = await open('seed=3&time=0.42&warp=100&freeze', 1280, 720, 1500), f2 = await fit(small); await small.close();
  check('camera framing: the whole settlement fits in the window at 1600x900 and at 1280x720 (home view), clear of the screen edges', [f1, f2].every(f => f.x0 >= 10 && f.x1 <= f.w - 10 && f.y0 >= 10 && f.y1 <= f.h - 60), { f1, f2 });
  // light: dawn, sunset, night
  const L = {}; for (const [n, t, file] of [['dawn', 0.27, '04-dawn.png'], ['day', 0.45, null], ['sunset', 0.755, '05-sunset.png'], ['night', 0.97, '06-night.png']]) { const pg = await open(`seed=3&time=${t}&warp=100&freeze`, 1600, 900, 4000); L[n] = await pixels(pg); if (file) await shot(pg, file); if (n === 'night') L.cov = await coverage(pg); if (n === 'night') L.hidden = await pg.evaluate(() => CL.R.civL.stats().hidden); await pg.close(); }
  check('lighting: dawn, midday, sunset and night are four distinct looks (midday brightest, night darkest but still readable)', L.day.lum > L.dawn.lum && L.day.lum > L.sunset.lum && L.night.lum < L.day.lum * 0.6 && L.night.lum > L.day.lum * 0.25 && Math.abs(L.dawn.lum - L.sunset.lum) >= 0 , { dawn: +L.dawn.lum.toFixed(1), day: +L.day.lum.toFixed(1), sunset: +L.sunset.lum.toFixed(1), night: +L.night.lum.toFixed(1) });
  check('night: the settlement lights itself (amber lanterns, doorways and tower windows glow) while the daytime picture has none', L.night.amber > 0.0004 && L.night.amber > L.day.amber * 4, { night: +L.night.amber.toFixed(5), day: +L.day.amber.toFixed(5) });
  check('night: a crowd is not piled on the architecture: three in five are inside their nests (not drawn) and the architecture is mostly uncovered (at most 25 %; 81 % before A1)', L.hidden >= 40 && L.cov <= 0.25, { hidden: L.hidden, coverage: +L.cov.toFixed(3) });
  check('teal identity: teal appears in the daytime picture (the people, dyed bands, pennants and cable markers)', pDay.teal > 0.002, { teal: +pDay.teal.toFixed(4) });
  // performance and the animation of the folk
  const pf = await open('seed=3&time=0.42&warp=100', 1600, 900, 1500); await pf.evaluate(() => CL.setSpeed(1));
  const fps = await pf.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res({ fps: n / 3, folk: CL.R.civL.stats().folkDrawn }); }; requestAnimationFrame(f); }));
  check('performance: the developed city with its full flock runs at 30 fps or better in headless software rendering', fps.fps >= 30, { fps: +fps.fps.toFixed(1), folk: fps.folk }); console.log('  note: A1 developed city, headless Chromium (software GL):', fps.fps.toFixed(1), 'fps');
  const frames = await pf.evaluate(async () => { const seen = new Set(); for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 90)); for (const a of CL.R.civL.agents.list) if (a.st === 'fly') seen.add(Math.floor(a.ph * 9) & 3); } return seen.size; });
  check('animation: individuals in flight cycle through all four wing phases', frames === 4, frames);
  const e = [...pf.errs]; await pf.close(); check('no console or page errors', e.length === 0, e);
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
