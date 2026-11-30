// A2 (Crown Metropolis) in a real browser: the metropolis is framed whole at the Home view, the landmarks and sky bridges are drawn, construction is visible in progress, light at dawn/sunset/night,
// another seed looks different, the frame rate holds, and the Human world is untouched. Headless Chromium through Playwright. Run: node tests/a2-browser.test.mjs [--shots]   (writes docs/screenshots/a2/)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const shots = process.argv.includes('--shots'), dir = path.join(root, 'docs', 'screenshots', 'a2'); if (shots) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
async function open(q, w = 1600, h = 900, wait = 2500) { const pg = await browser.newPage({ viewport: { width: w, height: h } }); pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') pg.errs.push(m.text().slice(0, 200)); }); await pg.goto(`${base}?${q.includes("species=") ? "" : "species=avian&"}${q}`); await pg.waitForTimeout(wait); return pg; }
const shot = async (pg, name) => { if (shots) await pg.screenshot({ path: path.join(dir, name) }); };
// focus the camera on the first finished structure of a kind (or on a sky bridge)
const focus = (pg, kind, lvl = 4) => pg.evaluate(([kind, lvl]) => { const R = CL.R, c = CL.S.civ; let t = null; if (kind === 'bridge') { const l = c.links.find(l => l.kind === 'sky-bridge' && l.done), a = c.structures.find(s => s.id === l.a), b = c.structures.find(s => s.id === l.b); t = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; } else t = c.structures.find(s => s.kind === kind && s.done); if (!t) return false; R.setLevel(lvl); R.centerOn(t.x, t.y, 30); return true; }, [kind, lvl]);
const stat = pg => pg.evaluate(() => { const c = CL.S.civ, st = CL.R.civL.stats(), k = {}; for (const s of c.structures) if (s.done && !s.ruined) k[s.kind] = (k[s.kind] || 0) + 1; return { plateau: c.plateau, hubs: c.hubs.length, bridges: c.links.filter(l => l.kind === 'sky-bridge' && l.done).length, kinds: k, folk: st.folkDrawn, pop: Math.round(c.pop.adult + c.pop.juv), lvl: CL.R.lvl }; });
// does the whole built city (its sprites) lie inside the window at Home view?
const fits = pg => pg.evaluate(() => { const R = CL.R, b = R.civL.bounds(), cw = R.lw, ch = R.lh, x0 = b.x0 - R.cam.x + cw / 2, x1 = b.x1 - R.cam.x + cw / 2, y0 = b.y0 - R.cam.y + ch / 2, y1 = b.y1 - R.cam.y + ch / 2; return { inside: x0 >= 0 && x1 <= cw && y0 >= 0 && y1 <= ch, fillW: +((x1 - x0) / cw).toFixed(2), fillH: +((y1 - y0) / ch).toFixed(2), lvl: R.lvl }; });
try {
  // ================================================================= early, lattice city, emerging, metropolis (seed 3)
  const early = await open('seed=3&time=0.42&freeze&warp=20&speed=0', 1600, 900, 3500); await shot(early, '01-early-avian.png'); await early.close();
  const lat = await open('seed=3&time=0.42&freeze&warp=95&speed=0', 1600, 900, 3500); await shot(lat, '02-lattice-city.png'); const sl = await stat(lat); await lat.close();
  check('lattice city (year 95): the fourth plateau, before any crown plateau', sl.plateau === 'lattice-city', sl);
  const em = await open('seed=3&time=0.42&freeze&warp=104&speed=0', 1600, 900, 3500); await shot(em, '03-metropolis-emerging.png'); const se = await stat(em); await em.close();
  check('emerging (year 104): several nuclei exist and are joined by bridges, the crown metropolis not yet declared', se.hubs >= 3 && se.plateau !== 'crown-metropolis', se);
  const met = await open('seed=3&time=0.42&freeze&warp=134&speed=0', 1600, 900, 3500); await shot(met, '04-crown-metropolis.png'); const sm = await stat(met), fm = await fits(met);
  check('crown metropolis (year 134): fifth plateau, 3+ nuclei, 3+ sky bridges, plaza, exchange, harps and an observatory standing, at most 96 individuals drawn', sm.plateau === 'crown-metropolis' && sm.hubs >= 3 && sm.bridges >= 3 && sm.kinds.plaza === 1 && sm.kinds.exchange === 1 && sm.kinds.harp >= 1 && sm.kinds.observatory === 1 && sm.folk <= 96, sm);
  check('Home view frames the whole metropolis at 1600x900: all of it inside the window and filling at least a third of its width', fm.inside && fm.fillW >= 0.33, fm);
  await shot(met, '04b-home.png');
  for (const [k, n, lv] of [['plaza', '05-crown-districts.png', 3], ['bridge', '06-sky-bridges.png', 4], ['observatory', '07-landmarks.png', 4]]) { const ok = await focus(met, k, lv); await met.waitForTimeout(600); await shot(met, n); check(`focus on ${k}: it exists and the camera can frame it`, ok); }
  const e1 = [...met.errs]; await met.close();
  // ================================================================= light
  for (const [t, n] of [[0.27, '08-dawn.png'], [0.72, '09-sunset.png'], [0.0, '10-night.png']]) { const pg = await open(`seed=3&time=${t}&freeze&warp=134&speed=0`, 1600, 900, 3500); await shot(pg, n); e1.push(...pg.errs); await pg.close(); }
  // ================================================================= another seed: a different layout
  const alt = await open('seed=11&time=0.42&freeze&warp=115&speed=0', 1600, 900, 3500); await shot(alt, '11-alternate-seed.png'); const sa = await stat(alt), fa = await fits(alt);
  const posA = await alt.evaluate(() => CL.S.civ.hubs.map(h => Math.round(h.x - CL.S.civ.anchor.x) + ',' + Math.round(h.y - CL.S.civ.anchor.y)).join('|')), pos3 = await (async () => { const p = await open('seed=3&freeze&warp=130&speed=0', 800, 500, 2500); const r = await p.evaluate(() => CL.S.civ.hubs.map(h => Math.round(h.x - CL.S.civ.anchor.x) + ',' + Math.round(h.y - CL.S.civ.anchor.y)).join('|')); await p.close(); return r; })();
  check('alternate seed: a metropolis of a different shape, framed whole', sa.plateau === 'crown-metropolis' && posA !== pos3 && fa.inside, { sa, fa, posA, pos3 }); e1.push(...alt.errs);
  // smaller window
  await alt.setViewportSize({ width: 1280, height: 720 }); await alt.evaluate(() => { CL.R.resize(); CL.R.home(); }); await alt.waitForTimeout(500); const fs2 = await fits(alt);
  check('Home view also frames the whole metropolis at 1280x720', fs2.inside, fs2); await alt.close();
  // ================================================================= performance
  const pf = await open('seed=3&time=0.42&warp=134', 1600, 900, 1500); await pf.evaluate(() => CL.setSpeed(1));
  const fps = await pf.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res({ fps: n / ((performance.now() - t0) / 1000), folk: CL.R.civL.stats().folkDrawn }); }; requestAnimationFrame(f); }));
  check('performance: the metropolis runs at 30 fps or better in headless software rendering and draws at most 96 individuals', fps.fps >= 30 && fps.folk <= 96, { fps: +fps.fps.toFixed(1), folk: fps.folk }); console.log(`  note: A2 metropolis, headless Chromium (software GL): ${fps.fps.toFixed(1)} fps`); e1.push(...pf.errs); await pf.close();
  // ================================================================= Human regression
  const hu = await open('species=human&seed=10&warp=60&speed=0', 1600, 900, 4000); await shot(hu, '12-human-regression.png');
  const hh = await hu.evaluate(() => ({ hud: document.getElementById('hud') ? document.getElementById('hud').innerText.slice(0, 80) : document.body.innerText.slice(0, 80) })); e1.push(...hu.errs); await hu.close();
  check('Human world still loads (legacy engine) with no errors', /World Year|Food/.test(hh.hud), hh);
  check('no console or page errors anywhere', e1.length === 0, e1);
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
