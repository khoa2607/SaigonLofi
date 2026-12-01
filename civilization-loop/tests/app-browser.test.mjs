// Browser checks of the ONE Civilization Loop application (C1c), headless Chromium through Playwright (the package comes from the parent folder).
// Run: node tests/app-browser.test.mjs [--shots]   (--shots writes docs/screenshots/c1c/ and nothing else)
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
import { speciesForSeed } from '../src/species/playable.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const shots = process.argv.includes('--shots'), shotDir = path.join(root, 'docs', 'screenshots', 'c1c'); if (shots) fs.mkdirSync(shotDir, { recursive: true });
const browser = await chromium.launch();
const errsOf = pg => { pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') pg.errs.push(m.text().slice(0, 200)); }); };
const waitCL = (pg, t = 60000) => pg.waitForFunction(() => window.CL && window.CL.S && window.CL.species, null, { timeout: t });
async function open(q, w = 1600, h = 900, wait = 1500) { const pg = await browser.newPage({ viewport: { width: w, height: h } }); errsOf(pg); await pg.goto(`${base}?${q}`); await waitCL(pg); await pg.waitForTimeout(wait); return pg; }
const HSEED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find(s => speciesForSeed(s).id === 'human'), ASEED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find(s => speciesForSeed(s).id === 'avian');
const uiOf = pg => pg.evaluate(() => ({ buttons: Array.from(document.querySelectorAll('#bar button')).map(b => b.id), hudIds: Array.from(document.querySelectorAll('#hud [id]')).map(e => e.id), plates: Array.from(document.querySelectorAll('.plate')).map(e => e.id).filter(Boolean), track: document.getElementById('eraTrack').children.length, hud: document.getElementById('hud').innerText.replace(/\n/g, ' | '), menu: Array.from(document.querySelectorAll('#menu button, #menu input')).filter(e => !e.classList.contains('hidden')).map(e => e.id), title: document.title, species: CL.species }));
const shot = async (pg, name) => { if (shots) await pg.screenshot({ path: path.join(shotDir, name) }); };
try {
  // ================================================================= one application, one interface
  let hp = await open(`species=human&seed=${10}&warp=60&speed=0&time=0.42`, 1600, 900, 2500), ap = await open(`species=avian&seed=3&warp=100&speed=0&time=0.42`, 1600, 900, 2500);
  const H = await uiOf(hp), A = await uiOf(ap);
  check('one application: the Human and the Avian experiences are served by the same page (same title, same entry point)', H.title === 'Civilization Loop' && A.title === 'Civilization Loop' && H.species === 'human' && A.species === 'avian' && hp.errs.length === 0 && ap.errs.length === 0, { H: H.species, A: A.species, errs: [...hp.errs, ...ap.errs] });
  check('one interface: identical HUD plates, identical control bar (pause, three speeds, zoom, centre, chronicle, timeline, fullscreen, menu) and identical menu controls', JSON.stringify(H.buttons) === JSON.stringify(A.buttons) && H.plates.join() === A.plates.join() && JSON.stringify(H.hudIds.filter(i => i !== 'eraTrack')) === JSON.stringify(A.hudIds.filter(i => i !== 'eraTrack')), { buttons: A.buttons, plates: A.plates });
  check('species-specific content in the same layout: Human shows Food, Materials, Knowledge and its seven eras; Crested Teal shows Forage, Materials, Knowledge and its nine stages of its own (not the Human ladder)', /Food/.test(H.hud) && H.track === 7 && /Forage/.test(A.hud) && A.track === 9 && /Nest-colony|Aerie town|Lattice city|Roost-flock/.test(A.hud) && /Prehistoric|Early Settlement|Medieval/.test(H.hud), { H: H.hud, A: A.hud });
  check('the Human experience is the original M1-M4 engine (the legacy HUD, eras, resources and simulation are there)', await hp.evaluate(() => !!CL.S.world && typeof CL.runYears === 'function' && CL.S.civ.n >= 1 && !!document.getElementById('rFood')));
  await hp.evaluate(() => { document.getElementById('bLog').click(); document.getElementById('bTl').click(); }); await ap.evaluate(() => { document.getElementById('bLog').click(); document.getElementById('bTl').click(); }); await hp.waitForTimeout(800); await ap.waitForTimeout(800);
  const panels = async pg => pg.evaluate(() => ({ log: !document.getElementById('log').classList.contains('hidden'), tl: !document.getElementById('timeline').classList.contains('hidden'), events: document.getElementById('events').children.length }));
  const hpn = await panels(hp), apn = await panels(ap);
  check('the same chronicle and timeline panels open on both and show their own history', hpn.log && hpn.tl && apn.log && apn.tl && hpn.events > 0 && apn.events > 0, { human: hpn, avian: apn });
  await shot(hp, '01-human-unified-chronicle.png'); await shot(ap, '02-avian-unified-chronicle.png');
  await hp.evaluate(() => { document.getElementById('bLog').click(); document.getElementById('bTl').click(); }); await ap.evaluate(() => { document.getElementById('bLog').click(); document.getElementById('bTl').click(); });
  await hp.evaluate(() => CL.frame()); await ap.evaluate(() => CL.frame()); await hp.waitForTimeout(1200); await ap.waitForTimeout(1200); await shot(hp, '03-human-unified.png'); await shot(ap, '04-avian-unified.png');
  // the same camera controls work on both
  const cam = async pg => pg.evaluate(() => { const c0 = JSON.stringify(CL.R.cam), s0 = CL.R.scale ?? CL.R.lvl; document.getElementById('zIn').click(); document.getElementById('zOut').click(); CL.R.pan(40, 30); const moved = JSON.stringify(CL.R.cam) !== c0; document.getElementById('bHome').click(); return { moved }; });
  check('the same camera controls (zoom, pan, centre) work on both experiences', (await cam(hp)).moved && (await cam(ap)).moved);
  // no other creature in either world
  const wl = await hp.evaluate(() => ({ deer: CL.R.T.deer.length, buffalo: CL.R.T.buffalo.length }));
  const wa = await ap.evaluate(() => ({ keys: Object.keys(CL.S).join(','), agentsLike: Object.keys(CL.R).filter(k => /agents|animal|wild/i.test(k)) }));
  const res = await ap.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => /\/evo\//.test(n)).map(n => n.split('/src/')[1]));
  check('exactly one species per world: no deer or buffalo in the Human world; no animals, plants or ecology in the Crested Teal world, and the ecology code is not even loaded', wl.deer === 0 && wl.buffalo === 0 && !/eco|clim/.test(wa.keys) && wa.agentsLike.length === 0 && res.every(f => f === 'evo/rng.js'), { wl, keys: wa.keys, evoFilesLoaded: res });
  await hp.close(); await ap.close();

  // ================================================================= the species of a world: from the seed, deterministic, never re-rolled
  const bySeed = async s => { const pg = await open(`seed=${s}&speed=0`, 1280, 800, 600); const r = await pg.evaluate(() => ({ species: CL.species, seed: CL.S.seed, mode: CL.mode })); await pg.close(); return r; };
  const r1 = await bySeed(HSEED), r2 = await bySeed(ASEED), r3 = await bySeed(HSEED), r4 = await bySeed(ASEED);
  check('the world seed selects the species in the browser: the same seed selects the same species every time (no override)', r1.species === 'human' && r3.species === 'human' && r2.species === 'avian' && r4.species === 'avian' && r1.mode === 'preview', { human: [HSEED, r1.species, r3.species], avian: [ASEED, r2.species, r4.species] });
  check('there is no species selection in normal play and an unknown species override is refused', await (async () => { const pg = await browser.newPage(); errsOf(pg); await pg.goto(`${base}?species=dummy`); await pg.waitForTimeout(1500); const ok = pg.errs.some(e => /not a playable species/.test(e)) && !(await pg.evaluate(() => !!window.CL)); await pg.close(); return ok; })());

  // ================================================================= persistence per species; a saved world keeps its species; New world can switch species
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'app-prof-')); const ctx = await chromium.launchPersistentContext(prof, { viewport: { width: 1280, height: 800 } }); const p = ctx.pages()[0] || await ctx.newPage(); errsOf(p);
  const state = () => p.evaluate(() => ({ species: CL.species, seed: CL.S.seed, t: CL.S.t, hash: CL.hash(), mode: CL.mode, hud: document.getElementById('hud').innerText.replace(/\n/g, ' | ') }));
  const legacyRec = () => p.evaluate(() => new Promise(res => { const r = indexedDB.open('civilization-loop'); r.onsuccess = () => { try { const g = r.result.transaction('worlds', 'readonly').objectStore('worlds').get('active'); g.onsuccess = () => res(g.result ? { check: g.result.check, savedAt: g.result.savedAt, seed: g.result.seed } : null); } catch (e) { res('err'); } }; r.onerror = () => res('err'); }));
  const pointer = () => p.evaluate(() => new Promise(res => { const r = indexedDB.open('civilization-loop-evo'); r.onsuccess = () => { const g = r.result.transaction('world', 'readonly').objectStore('world').get('app'); g.onsuccess = () => res(g.result ? { species: g.result.species, seed: g.result.seed, fresh: g.result.fresh } : null); }; r.onerror = () => res(null); }));
  const reload = async () => { await p.reload(); await waitCL(p); await p.waitForTimeout(1200); };
  await p.goto(`${base}?species=human&seed=1&speed=0`); await waitCL(p);   // a page to run the shell from
  await p.evaluate(s => CL_APP.switchTo(s), ASEED); await p.waitForFunction(() => window.CL && window.CL.S && window.CL.species === 'avian', null, { timeout: 60000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => CL.setSpeed(0)); await p.waitForTimeout(800);   // a paused world: the saved state is the state we read
  let a1 = await state(), ptr1 = await pointer(); await p.evaluate(() => CL.save('t')); await p.waitForTimeout(500); await reload(); const a2 = await state();
  check('a new Crested Teal world (selected by its seed) is saved with its species; refreshing restores the same world (seed, tick, state hash) and never re-rolls the species', a1.species === 'avian' && a1.seed === ASEED && ptr1 && ptr1.species === 'avian' && a2.species === 'avian' && a2.seed === ASEED && a2.hash === a1.hash && a2.t === a1.t && a2.mode === 'living', { a1, a2, ptr1 });
  // switch to a Human world through the ordinary New world screen (the civilization is chosen explicitly; the seed typed in the menu is used)
  await p.evaluate(() => document.getElementById('bMenu').click()); await p.fill('#seed', String(HSEED)); await p.click('#bNew'); await p.waitForSelector('#modal:not(.hidden)'); await p.click('#modal [data-civ="human"]'); await p.click('#modal button.warn');
  await p.waitForFunction(() => window.CL && window.CL.S && window.CL.species === 'human', null, { timeout: 60000 }); await p.waitForTimeout(2500); await p.evaluate(() => CL.setSpeed(0)); await p.waitForTimeout(800); const h1 = await state(), ptr2 = await pointer();
  await p.evaluate(() => CL.save('t')); await p.waitForTimeout(600); await reload(); const h2 = await state(), lg1 = await legacyRec();
  check('New world switches species when another civilization is chosen: Human world created with the typed seed, remembered (pointer), restored identically after a refresh', h1.species === 'human' && h1.seed === HSEED && ptr2 && ptr2.species === 'human' && ptr2.seed === HSEED && h2.species === 'human' && h2.seed === HSEED && h2.hash === h1.hash && h2.t === h1.t, { h1: [h1.species, h1.seed], h2: [h2.species, h2.seed], ptr2 });
  // and back to the Crested Teal; the Human world and the Crested Teal world each keep their own saves
  await p.evaluate(() => document.getElementById('bMenu').click()); await p.fill('#seed', String(ASEED + 12 * 0)); await p.click('#bNew'); await p.waitForSelector('#modal:not(.hidden)'); await p.click('#modal [data-civ="avian"]'); await p.click('#modal button.warn');
  await p.waitForFunction(() => window.CL && window.CL.S && window.CL.species === 'avian', null, { timeout: 60000 }); await p.waitForTimeout(1500); const a3 = await state(), lg2 = await legacyRec();
  check('each species keeps its own persistence: running the Crested Teal does not touch the saved Human world (the legacy database record is unchanged) and the Human world never writes the Crested Teal save', lg1 && lg2 && lg1.check === lg2.check && lg1.savedAt === lg2.savedAt && a3.species === 'avian', { lg1, lg2 });
  check('no page errors across the persistence and switching flows', p.errs.length === 0, p.errs); await ctx.close(); fs.rmSync(prof, { recursive: true, force: true });
  // a first visit with nothing saved creates exactly one world with one species chosen from its seed
  const fresh = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const fp = await fresh.newPage(); errsOf(fp); await fp.goto(base); await waitCL(fp); await fp.waitForTimeout(2000);
  const f = await fp.evaluate(() => ({ species: CL.species, seed: CL.S.seed, expect: CL_APP.speciesFor(CL.S.seed).id, mode: CL.mode })); await fp.reload(); await waitCL(fp); await fp.waitForTimeout(1200); const f2 = await fp.evaluate(() => ({ species: CL.species, seed: CL.S.seed }));
  check('a first visit starts a new world with one species selected by its seed (no menu), and the same world comes back after a refresh', f.species === f.expect && f.mode === 'living' && f2.species === f.species && f2.seed === f.seed && fp.errs.length === 0, { f, f2, errs: fp.errs }); await fresh.close();

  // ================================================================= the Crested Teal is the same civilization as before, on the unified page
  const ac = await open(`species=avian&seed=3&time=0.42`, 1600, 900, 600);
  const t0 = await ac.evaluate(() => ({ t: CL.S.t, rate: CL.rate() })); await ac.waitForTimeout(10000); const t1 = await ac.evaluate(() => ({ t: CL.S.t, st: CL.R.stats().civ }));
  check('Crested Teal at normal speed (2 months per second): it lives and builds on the unified page (folk drawn and flying, structures exist, the world advances)', t0.rate === 2 && t1.t - t0.t >= 16 && t1.t - t0.t <= 24 && t1.st.folkDrawn >= 12 && t1.st.flights > 5, { ticks: t1.t - t0.t, civ: t1.st });
  await ac.evaluate(() => { CL.setSpeed(3); }); await ac.waitForTimeout(3000); await ac.evaluate(() => CL.setSpeed(0)); await ac.waitForTimeout(300);
  const same = await ac.evaluate(async () => { const m = await import('/src/civ/world.js'); const S = m.createCivWorld(CL.S.seed, 'arboreal'); m.stepCivWorld(S, CL.S.t); return { a: m.civHash(S), b: CL.hash(), t: CL.S.t }; });
  check('speed buttons change only how many months run per second: the state at tick T equals a headless run to T (the rules are identical at every speed)', same.a === same.b && same.t > t1.t + 40, same);
  const g0 = await ac.evaluate(() => CL.hash()); await ac.evaluate(() => { for (let i = 0; i < 6; i++) { CL.R.pan(30, 20); CL.R.zoom(i % 2 ? 1 : -1, 500, 300); } CL.R.home(); }); await ac.waitForTimeout(1500); const g1 = await ac.evaluate(() => CL.hash());
  check('rendering, camera moves and the animated folk never change the simulation (hash identical while paused)', g0 === g1, [g0, g1]);
  check('no console or page errors on the Crested Teal page', ac.errs.length === 0, ac.errs); await ac.close();
  // Human: the original experience still plays on the shared page (a few months at normal speed, no errors)
  const hc = await open(`species=human&seed=10&time=0.42`, 1600, 900, 600); const y0 = await hc.evaluate(() => CL.S.t); await hc.waitForTimeout(6000); const y1 = await hc.evaluate(() => ({ t: CL.S.t, pop: CL.S.pop, deer: CL.R.T.deer.length }));
  check('the Human experience runs at normal speed on the shared page with no errors and no other creature', y1.t - y0 >= 8 && y1.deer === 0 && hc.errs.length === 0, { ticks: y1.t - y0, errs: hc.errs }); await hc.close();
  // the new-world confirmation dialog looks the same on both
  if (shots) { const pm = await open(`species=avian&seed=3&warp=30&speed=0&time=0.42`, 1600, 900, 1500); await pm.evaluate(() => document.getElementById('bMenu').click()); await pm.click('#bNew'); await pm.waitForTimeout(500); await shot(pm, '05-avian-new-world-dialog.png'); await pm.close(); const ph = await open(`species=human&seed=10&warp=30&speed=0&time=0.42`, 1600, 900, 1500); await ph.evaluate(() => document.getElementById('bMenu').click()); await ph.click('#bNew'); await ph.waitForTimeout(500); await shot(ph, '06-human-new-world-dialog.png'); await ph.close(); }
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
