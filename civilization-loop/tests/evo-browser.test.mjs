// Browser checks for the evolutionary world (headless Chromium through Playwright; the package comes from the parent folder, it is not a dependency of this project).
// Run: node tests/evo-browser.test.mjs [--shots]   (--shots writes docs/screenshots/evolutionary-world/e2/ and never touches other screenshot folders)
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const shots = process.argv.includes('--shots'), shotDir = path.join(root, 'docs', 'screenshots', 'evolutionary-world', 'e2'); if (shots) fs.mkdirSync(shotDir, { recursive: true });
const browser = await chromium.launch();
const errsOf = pg => { pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') pg.errs.push(m.text().slice(0, 200)); }); };
async function open(q, w = 1600, h = 900, wait = 2500) { const pg = await browser.newPage({ viewport: { width: w, height: h } }); errsOf(pg); await pg.goto(`${base}/evo.html?${q}`); await pg.waitForFunction(() => window.EVO && window.EVO.S, null, { timeout: 30000 }); await pg.waitForTimeout(wait); return pg; }
const FORBIDDEN = /Food|Materials|Knowledge|Stability|Era\b|Prehistoric|Settlement|Medieval|Industrial|1980s|Metropolis|Cyberpunk|Population|Generation|Civilization age/i;
try {
  // ================================================================= E0: the new engine starts independently; legacy still launches
  let pg = await open('seed=11&preview&paused', 1280, 800, 1500);
  const st0 = await pg.evaluate(() => ({ hud: document.getElementById('hud').innerText, title: document.title, mode: EVO.mode, t: EVO.S.t, year: EVO.summary().year }));
  check('E0: the evolutionary page starts on its own with no console errors, shows World Year 1 and the season, and no human-civilization HUD (no resources, eras, stages, population)', pg.errs.length === 0 && /World Year 1\b/.test(st0.hud) && /Spring/.test(st0.hud) && !FORBIDDEN.test(st0.hud) && st0.t === 0, { hud: st0.hud.replace(/\n/g, ' | '), errs: pg.errs });
  const ui = await pg.evaluate(() => Array.from(document.querySelectorAll('button')).map(b => b.textContent.trim())); check('E0: the interface offers only observation: pause/resume, zoom, whole-valley view, fullscreen (no speed selector, no placement, no species or weather controls)', ui.length <= 5 && ui.every(t => /Pause|Resume|^−$|^\+$|Valley|⛶/.test(t)), ui);
  await pg.close();
  // ticking, pause, resume, developer acceleration
  pg = await open('seed=11&preview', 1280, 800, 800);
  const t0 = await pg.evaluate(() => EVO.S.t); await pg.waitForTimeout(4000); const t1 = await pg.evaluate(() => EVO.S.t);
  check('E0: normal playback is about 2 months per second (one World Year per 6 s) with the real clock only setting the rate', t1 - t0 >= 6 && t1 - t0 <= 10, { ticks: t1 - t0 });
  await pg.keyboard.press('Space'); const p0 = await pg.evaluate(() => EVO.S.t); await pg.waitForTimeout(1500); const p1 = await pg.evaluate(() => EVO.S.t); await pg.keyboard.press('Space'); await pg.waitForTimeout(1500); const p2 = await pg.evaluate(() => EVO.S.t);
  check('E0: pause freezes the world (no ticks), resume continues it', p0 === p1 && p2 > p1, [p0, p1, p2]);
  await pg.keyboard.press('Shift+T'); const d0 = await pg.evaluate(() => ({ t: EVO.S.t, h: EVO.hash() })); await pg.waitForTimeout(3000); const d1 = await pg.evaluate(() => EVO.S.t); await pg.keyboard.press('Shift+T');
  const dev = (d1 - d0.t) / 3; check('E0: the hidden developer acceleration (Shift+T) runs about 10-12x faster (ticks per second)', dev >= 15 && dev <= 30, { ticksPerSecond: +dev.toFixed(1) });
  check('E0: no player-facing fast-forward control exists and the world rules are identical at any speed (same ticks, same hash as a headless run)', await pg.evaluate(async () => { const { createEvoWorld, stepEvo, stateHash } = await import('/src/evo/sim.js'); const S = createEvoWorld(EVO.S.seed); stepEvo(S, EVO.S.t); return stateHash(S) === EVO.hash(); }), { note: 'compared at tick ' + (await pg.evaluate(() => EVO.S.t)) });
  check('E0: no errors during ticking', pg.errs.length === 0, pg.errs); await pg.close();
  // the legacy engine still launches, by default and through its own URL; ?world=evolutionary reaches the new one
  const lg = await browser.newPage({ viewport: { width: 1280, height: 800 } }); errsOf(lg); await lg.goto(`${base}/index.html?species=human&seed=7&new&speed=0`); await lg.waitForTimeout(2000);
  const legacy = await lg.evaluate(() => ({ food: !!document.getElementById('rFood'), era: document.getElementById('era').textContent, stage: document.getElementById('eraTrack').children.length, has: typeof CL !== 'undefined' }));
  check('E0: the legacy engine still launches by default with its own HUD (resources, era, seven-stage track)', legacy.food && legacy.stage === 7 && legacy.has && lg.errs.length === 0, { legacy, errs: lg.errs }); await lg.close();
  // C1c: there is ONE application; the old ?world=evolutionary redirect to the natural-world harness no longer exists (evo.html is a developer harness only)
  const rd = await browser.newPage({ viewport: { width: 1280, height: 800 } }); errsOf(rd); await rd.goto(`${base}/index.html?world=evolutionary&species=human&seed=21&preview&speed=0`); await rd.waitForTimeout(1500);
  check('E0 (C1c): index.html?world=evolutionary no longer leaves the application for the natural world: it stays in the one Civilization Loop page', /index\.html/.test(rd.url()) && !/evo\.html/.test(rd.url()) && (await rd.evaluate(() => typeof EVO === 'undefined' && !!window.CL)) && rd.errs.length === 0, { url: rd.url() }); await rd.close();
  // persistence isolation: a legacy world is saved, the evolutionary world is used, the legacy records stay byte-identical
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'evo-prof-')); let ctx = await chromium.launchPersistentContext(prof, { viewport: { width: 1280, height: 800 } }); let p = ctx.pages()[0] || await ctx.newPage(); errsOf(p);
  const legacyRec = async () => p.evaluate(() => new Promise(res => { const r = indexedDB.open('civilization-loop'); r.onsuccess = () => { try { const tx = r.result.transaction('worlds', 'readonly'), g = tx.objectStore('worlds').get('active'); g.onsuccess = () => res(g.result ? { check: g.result.check, savedAt: g.result.savedAt, seed: g.result.seed, schema: g.result.schema, t: g.result.t } : null); } catch (e) { res('err ' + e.message); } }; r.onerror = () => res('err'); }));
  await p.goto(`${base}/index.html?species=human`); await p.waitForTimeout(3500); const ls0 = await p.evaluate(() => { try { localStorage.setItem('civilization-loop-save-v2', '{"v":2,"marker":"keep"}'); } catch (e) { } return Object.keys(localStorage).sort().join(','); }); const before = await legacyRec();
  await p.goto(`${base}/evo.html?seed=31`); await p.waitForFunction(() => window.EVO && window.EVO.S); await p.waitForTimeout(3000); await p.evaluate(() => EVO.save('test')); await p.waitForTimeout(800);
  const evoRec = await p.evaluate(() => new Promise(res => { const r = indexedDB.open('civilization-loop-evo'); r.onsuccess = () => { const g = r.result.transaction('world', 'readonly').objectStore('world').get('active'); g.onsuccess = () => res(g.result ? { seed: g.result.seed, schema: g.result.schema, check: g.result.check } : null); }; }));
  await p.goto(`${base}/index.html?species=human&seed=3&new&speed=0`); await p.waitForTimeout(500); await p.goto(`${base}/index.html?species=human`); await p.waitForTimeout(2500);
  const after = await legacyRec(), ls1 = await p.evaluate(() => ({ keys: Object.keys(localStorage).sort().join(','), marker: localStorage.getItem('civilization-loop-save-v2') }));
  check('E0: the evolutionary world saves into its own database (civilization-loop-evo) and the legacy IndexedDB record and localStorage keys are untouched', before && typeof before === 'object' && evoRec && evoRec.seed === 31 && after.check === before.check && after.savedAt === before.savedAt && ls1.marker === '{"v":2,"marker":"keep"}' && ls1.keys === ls0, { before, evo: evoRec, after });
  // refresh restores the same evolutionary world (no reinvention)
  await p.goto(`${base}/evo.html?paused`); await p.waitForFunction(() => window.EVO && window.EVO.S); await p.waitForTimeout(500); const a = await p.evaluate(() => ({ seed: EVO.S.seed, t: EVO.S.t, h: EVO.hash() })); await p.evaluate(() => EVO.save('again')); await p.waitForTimeout(600);
  await p.reload(); await p.waitForFunction(() => window.EVO && window.EVO.S); await p.waitForTimeout(500); const b = await p.evaluate(() => ({ seed: EVO.S.seed, t: EVO.S.t, h: EVO.hash() }));
  check('E0: refreshing restores the same evolutionary world (seed, World Year/tick and full state hash); a requested different seed is a preview that never replaces it', a.seed === 31 && a.h === b.h && a.t === b.t, { a, b });
  await p.goto(`${base}/evo.html?seed=99&paused`); await p.waitForFunction(() => window.EVO && window.EVO.S); const pv = await p.evaluate(() => ({ seed: EVO.S.seed, mode: EVO.mode })); await p.goto(`${base}/evo.html?paused`); await p.waitForFunction(() => window.EVO && window.EVO.S); const still = await p.evaluate(() => EVO.S.seed);
  check('E0: a different requested seed opens as an unsaved preview and the saved world is still there afterwards', pv.seed === 99 && pv.mode === 'preview' && still === 31, { pv, still });
  check('E0: no page errors across persistence checks', p.errs.length === 0, p.errs); await ctx.close(); fs.rmSync(prof, { recursive: true, force: true });
  // ================================================================= E2: the living world is visible, read-only and driven by the simulation
  const lumOf = () => pg2.evaluate(() => { const c = document.getElementById('world'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let s = 0, n = 0; const cols = new Set(); for (let i = 0; i < d.length; i += 4 * 37) { s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n++; cols.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); } return { lum: s / n, colors: cols.size }; });
  const shot = async (name) => { if (shots) await pg2.screenshot({ path: path.join(shotDir, name) }); };
  var pg2 = await open('seed=11&preview&paused&time=0.42', 1600, 900, 2500);
  const rs = await pg2.evaluate(() => ({ st: EVO.R.stats(), h: EVO.hash(), hud: document.getElementById('hud').innerText, biomes: (async () => 0)() }));
  const look = await lumOf();
  check('E2: the world renders as a coloured natural scene (many distinct colours), with plants and wildlife drawn and no console errors', look.colors > 60 && rs.st.ops > 300 && rs.st.drawn > 50 && pg2.errs.length === 0, { look, stats: rs.st, errs: pg2.errs });
  check('E2: the HUD stays an observer HUD (World Year, season; no resources, stages, eras or management)', !FORBIDDEN.test(rs.hud), rs.hud.replace(/\n/g, ' | '));
  const bio = await pg2.evaluate(async () => { const { cellBiome } = await import('/src/evo/habitat.js'); const s = new Set(); for (let c = 0; c < 100; c++) s.add(cellBiome(EVO.S.H, c)); return [...s]; });
  check('E2: the valley has distinct habitat regions (at least 5 biome types: sea, mountain, river, coast, forest/grassland...)', bio.length >= 5, bio);
  await shot('01-overview.png');
  // read-only: rendering, camera moves, zoom and agent updates never change the simulation state
  const h0 = await pg2.evaluate(() => EVO.hash()); await pg2.evaluate(() => { for (let i = 0; i < 6; i++) { EVO.R.pan(40, 20); EVO.R.zoom(i % 2 ? 1 : -1, 400, 300); } EVO.R.home(); }); await pg2.keyboard.press('Space'); await pg2.waitForTimeout(100); await pg2.keyboard.press('Space'); await pg2.waitForTimeout(1500); const h1 = await pg2.evaluate(() => EVO.hash());
  check('E2: rendering, camera pan/zoom and the wildlife layer never change simulation state (state hash identical while paused)', h0 === h1, [h0, h1]);
  // day / night
  const times = {}; for (const [n, t] of [['dawn', 0.26], ['day', 0.42], ['dusk', 0.76], ['night', 0.97]]) { await pg2.evaluate(t => { EVO.R.setDayT(t); }, t); await pg2.waitForTimeout(500); times[n] = (await lumOf()).lum; if (n !== 'dusk') await shot(`04-time-${n}.png`); else await shot('04-time-dusk.png'); }
  check('E2: day and night look different (night much darker than day; dawn/dusk in between)', times.night < times.day * 0.65 && times.dawn < times.day && times.dusk < times.day, times);
  // close-up of wildlife + interaction
  await pg2.evaluate(() => { EVO.R.setDayT(0.42); EVO.R.setLevel(4); }); await pg2.close();
  pg2 = await open('seed=11&preview&time=0.42', 1600, 900, 500);
  await pg2.evaluate(() => { EVO.R.setLevel(3); const land = x => x.st !== 'dead' && EVO.S.eco.X.sp[x.s].mode === 'walk', a = EVO.R.agents.list.filter(land).sort((p, q) => (q.st === 'graze') - (p.st === 'graze'))[0]; if (a) EVO.R.centerOn(a.x, a.y, 0); });
  await pg2.waitForFunction(() => EVO.R.stats().feeds >= 1, null, { timeout: 60000 }).catch(() => { });
  const sx = await pg2.evaluate(() => EVO.R.stats()); await shot('02-wildlife-closeup.png');
  check('E2: at least one ecological interaction is visible (animals feed/graze; predation and scavenging events come from the monthly food-web flows)', sx.feeds >= 1, sx);
  // pause + movement: animals move while the sim runs; world advances without input
  const a0 = await pg2.evaluate(() => ({ t: EVO.S.t, h: EVO.hash() })); await pg2.waitForTimeout(3500); const a1 = await pg2.evaluate(() => ({ t: EVO.S.t, h: EVO.hash(), y: EVO.summary().year }));
  check('E2: the world evolves while the observer does nothing (tick and state advance)', a1.t > a0.t && a1.h !== a0.h, [a0, a1]);
  // habitats: wander the camera over regions for screenshots, seasons by warping
  await pg2.evaluate(() => { EVO.R.setLevel(2); EVO.R.centerOn(14, 62, 10); }); await pg2.waitForTimeout(400); await shot('03-habitat-coast.png');
  await pg2.evaluate(() => { EVO.R.centerOn(60, 16, 10); }); await pg2.waitForTimeout(400); await shot('03-habitat-mountain.png');
  await pg2.evaluate(() => { EVO.R.centerOn(40, 42, 10); }); await pg2.waitForTimeout(400); await shot('03-habitat-valley.png');
  check('E2: no console or page errors during all E2 browser checks', pg2.errs.length === 0, pg2.errs); await pg2.close();
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
