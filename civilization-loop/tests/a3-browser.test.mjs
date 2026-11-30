// A3 (Advanced Solarpunk) in a real browser: the sunweave civilization and the celestial canopy are drawn (translucent sails, luminous cells, beacons, spans, the canopy and the spire), lit by the
// energy the city holds, readable at dawn/sunset/night, different between seeds, framed whole, fast enough, and the Human world is untouched. Headless Chromium through Playwright.
// Run: node tests/a3-browser.test.mjs [--shots]   (writes docs/screenshots/a3/)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const shots = process.argv.includes('--shots'), dir = path.join(root, 'docs', 'screenshots', 'a3'); if (shots) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch(); const errs = [];
async function open(q, w = 1600, h = 900, wait = 3500) { const pg = await browser.newPage({ viewport: { width: w, height: h } }); pg.on('pageerror', e => errs.push(String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); await pg.goto(`${base}?${q.includes('species=') ? '' : 'species=avian&'}${q}`); await pg.waitForTimeout(wait); return pg; }
const shot = async (pg, name) => { if (shots) await pg.screenshot({ path: path.join(dir, name) }); };
// focus the camera on the first finished structure of a kind (or on the first luminous span)
const focus = (pg, kind, lvl = 3) => pg.evaluate(([kind, lvl]) => { const R = CL.R, c = CL.S.civ; let t = null; if (kind === 'span') { const l = c.links.find(l => l.kind === 'light-span' && l.done), a = l && c.structures.find(s => s.id === l.a), b = l && c.structures.find(s => s.id === l.b); if (l) t = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; } else t = c.structures.find(s => s.kind === kind && s.done); if (!t) return false; R.setLevel(lvl); R.centerOn(t.x, t.y, 30); return true; }, [kind, lvl]);
const stat = pg => pg.evaluate(() => { const c = CL.S.civ, st = CL.R.civL.stats(), k = {}; for (const s of c.structures) if (s.done && !s.ruined) k[s.kind] = (k[s.kind] || 0) + 1; return { plateau: c.plateau, hubs: c.hubs.length, spans: c.links.filter(l => l.kind === 'light-span' && l.done).length, bridges: c.links.filter(l => l.kind === 'sky-bridge' && l.done).length, kinds: k, lumen: Math.round(c.stock.lumen || 0), folk: st.folkDrawn, pop: Math.round(c.pop.adult + c.pop.juv), lvl: CL.R.lvl }; });
const fits = pg => pg.evaluate(() => { const R = CL.R, b = R.civL.bounds(), cw = R.lw, ch = R.lh, x0 = b.x0 - R.cam.x + cw / 2, x1 = b.x1 - R.cam.x + cw / 2, y0 = b.y0 - R.cam.y + ch / 2, y1 = b.y1 - R.cam.y + ch / 2; return { inside: x0 >= 0 && x1 <= cw && y0 >= 0 && y1 <= ch, fillW: +((x1 - x0) / cw).toFixed(2), fillH: +((y1 - y0) / ch).toFixed(2), lvl: R.lvl }; });
// how many bright cyan "light" pixels the frame holds (the luminous architecture), counted straight from the canvas
const cyan = pg => pg.evaluate(() => { const c = document.querySelector('canvas'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] >= 165 && d[i + 2] >= 165 && d[i] <= 150 && (d[i + 1] + d[i + 2]) / 2 - d[i] > 80) n++; return n; });
try {
  // ================================================================= the story of one world (seed 3): early, lattice, crown metropolis, emerging A3
  const e1 = await open('seed=3&time=0.42&freeze&warp=20&speed=0'); await shot(e1, '01-early-avian.png'); await e1.close();
  const e2 = await open('seed=3&time=0.42&freeze&warp=95&speed=0'); await shot(e2, '02-lattice-city.png'); const s2 = await stat(e2); await e2.close(); check('lattice city (year 95)', s2.plateau === 'lattice-city', s2);
  const e3 = await open('seed=3&time=0.42&freeze&warp=134&speed=0'); await shot(e3, '03-crown-metropolis.png'); const s3 = await stat(e3); await e3.close(); check('crown metropolis (year 134): no sunweave structure yet', s3.plateau === 'crown-metropolis' && !s3.kinds.membrane && !s3.kinds.beacon, s3);
  const e4 = await open('seed=3&time=0.42&freeze&warp=142&speed=0'); await shot(e4, '04-emerging-a3.png'); const s4 = await stat(e4);
  check('emerging A3 (year 142): the sunweave advance is known, sails are going up, the new plateau is not yet declared', s4.plateau === 'crown-metropolis' && (s4.kinds.membrane || 0) >= 1, s4);
  await focus(e4, 'membrane', 4); await e4.waitForTimeout(500); await shot(e4, '05-emerging-membranes.png'); await e4.close();
  // ================================================================= mature A3 (seed 11): the celestial canopy
  const m = await open('seed=11&time=0.42&freeze&warp=142&speed=0'); await shot(m, '06-mature-home.png'); const sm = await stat(m), fm = await fits(m);
  check('mature A3 (year 142): the celestial canopy; canopy and spire stand, 3+ membranes, 2+ beacons, 2+ luminous spans, a cell, at most 96 individuals drawn', sm.plateau === 'celestial-canopy' && sm.kinds.canopy === 1 && sm.kinds.spire === 1 && sm.kinds.membrane >= 3 && sm.kinds.beacon >= 2 && sm.spans >= 2 && sm.kinds.cell >= 1 && sm.folk <= 96, sm);
  check('Home view frames the whole city inside the window at 1600x900', fm.inside, fm);
  for (const [k, n, lv] of [['canopy', '07-canopy.png', 3], ['spire', '08-spire.png', 4], ['membrane', '09-membranes.png', 4], ['span', '10-luminous-spans.png', 4], ['beacon', '11-beacon.png', 4], ['cell', '12-cell.png', 5]]) { const ok = await focus(m, k, lv); await m.waitForTimeout(600); await shot(m, n); check(`focus on ${k}: it exists and the camera can frame it`, ok); }
  await m.close();
  // ================================================================= light: the luminous architecture is lit by night
  const ln = [];
  for (const [t, n] of [[0.27, '13-dawn.png'], [0.72, '14-sunset.png'], [0.0, '15-night.png']]) { const pg = await open(`seed=11&time=${t}&freeze&warp=142&speed=0`); await shot(pg, n); ln.push(await cyan(pg)); if (t === 0) { const full = ln[2]; await pg.evaluate(() => { CL.S.civ.stock.lumen = 0; }); await pg.waitForTimeout(500); ln.push(await cyan(pg)); await pg.evaluate(() => { CL.S.civ.stock.lumen = 160; }); await pg.waitForTimeout(300); await focus(pg, 'spire', 4); await pg.waitForTimeout(500); await shot(pg, '16-night-spire.png'); await focus(pg, 'canopy', 3); await pg.waitForTimeout(500); await shot(pg, '17-night-canopy.png'); } await pg.close(); }
  check('night: the luminous architecture glows (hundreds of bright cyan pixels), and its light follows the energy the city holds: with the stores emptied the same night scene is clearly dimmer', ln[2] > 600 && ln[2] > ln[3] * 1.3, { dawn: ln[0], sunset: ln[1], night: ln[2], nightNoLumen: ln[3] });
  // ================================================================= other seeds: different cities, and a world that has not finished
  const seeds = [];
  for (const [sd, yr, n] of [[3, 157, '18-seed3-mature.png'], [5, 177, '19-seed5-mature.png'], [21, 150, '20-seed21-sunweave-not-celestial.png']]) { const pg = await open(`seed=${sd}&time=0.42&freeze&warp=${yr}&speed=0`); await shot(pg, n); seeds.push({ sd, st: await stat(pg), pos: await pg.evaluate(() => CL.S.civ.hubs.map(h => Math.round(h.x - CL.S.civ.anchor.x) + ',' + Math.round(h.y - CL.S.civ.anchor.y)).join('|')) }); if (sd === 21) { await pg.setViewportSize({ width: 1280, height: 720 }); await pg.evaluate(() => { CL.R.resize(); CL.R.home(); }); await pg.waitForTimeout(400); seeds.push({ f720: await fits(pg) }); } await pg.close(); }
  check('seeds 3 and 5 reach the celestial canopy; seed 21 is still at the sunweave civilization with no canopy at year 150 (worlds progress at their own pace)', seeds[0].st.plateau === 'celestial-canopy' && seeds[1].st.plateau === 'celestial-canopy' && seeds[2].st.plateau === 'sunweave-civilization' && !seeds[2].st.kinds.canopy, seeds.filter(x => x.st).map(x => [x.sd, x.st.plateau]));
  check('the three cities have three different layouts', new Set([seeds[0].pos, seeds[1].pos, seeds[2].pos]).size === 3);
  check('Home view frames the whole city at 1280x720 as well', seeds[3].f720.inside, seeds[3].f720);
  // ================================================================= performance, with the whole luminous city
  const pf = await open('seed=11&time=0.0&warp=142', 1600, 900, 1500); await pf.evaluate(() => CL.setSpeed(1));
  const fps = await pf.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res({ fps: n / ((performance.now() - t0) / 1000), folk: CL.R.civL.stats().folkDrawn }); }; requestAnimationFrame(f); }));
  check('performance: the mature city by night runs at 30 fps or better in headless software rendering and draws at most 96 individuals', fps.fps >= 30 && fps.folk <= 96, { fps: +fps.fps.toFixed(1), folk: fps.folk }); console.log(`  note: A3 mature city at night, headless Chromium (software GL): ${fps.fps.toFixed(1)} fps`); await pf.close();
  // ================================================================= Human regression
  const hu = await open('species=human&seed=10&warp=60&speed=0', 1600, 900, 4000); await shot(hu, '21-human-regression.png');
  const hh = await hu.evaluate(() => ({ hud: document.getElementById('hud') ? document.getElementById('hud').innerText.slice(0, 80) : document.body.innerText.slice(0, 80) })); await hu.close();
  check('Human world still loads (legacy engine)', /World Year|Food/.test(hh.hud), hh);
  check('no console or page errors anywhere', errs.length === 0, errs);
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
