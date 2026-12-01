// New World: the civilization is the user's explicit choice (SC-17a). Headless Chromium through Playwright, persistent profile (saves survive reloads).
// Checks the species of the world that is actually created and saved (CL.species, the app pointer in IndexedDB, the world's seed and state), not only the UI.
// Also reproduces the old cause: New World reused the open world's seed (pre-filled in the menu) and so always gave the same species. Writes no files.
// Run: node tests/newworld-browser.test.mjs
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
import { speciesForSeed } from '../src/species/playable.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0, n = 0; const check = (k, ok, i) => { n++; console.log((ok ? 'PASS ' : 'FAIL ') + k + (i !== undefined ? '  ' + JSON.stringify(i).slice(0, 360) : '')); if (!ok) fails++; };
const errsOf = pg => { pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') pg.errs.push(m.text().slice(0, 200)); }); };
const waitCL = (pg, sp, t = 60000) => pg.waitForFunction(s => window.CL && window.CL.S && window.CL.species && (!s || window.CL.species === s), sp || null, { timeout: t });
const HSEED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find(s => speciesForSeed(s).id === 'human'), ASEED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find(s => speciesForSeed(s).id === 'avian');
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'nw-prof-')); const ctx = await chromium.launchPersistentContext(prof, { viewport: { width: 1280, height: 800 } }); const p = ctx.pages()[0] || await ctx.newPage(); errsOf(p);
const state = () => p.evaluate(() => ({ species: CL.species, app: window.CL_APP && CL_APP.species, seed: CL.S.seed, t: CL.S.t, hash: CL.hash ? CL.hash() : null, mode: CL.mode || null, hud: document.getElementById('civ').textContent }));
const pointer = () => p.evaluate(() => new Promise(res => { const r = indexedDB.open('civilization-loop-evo'); r.onsuccess = () => { try { const g = r.result.transaction('world', 'readonly').objectStore('world').get('app'); g.onsuccess = () => res(g.result ? { species: g.result.species, seed: g.result.seed, fresh: g.result.fresh } : null); } catch (e) { res(null); } }; r.onerror = () => res(null); }));
const openNW = async () => { await p.evaluate(() => { if (document.getElementById('menu').classList.contains('hidden')) document.getElementById('bMenu').click(); }); await p.click('#bNew'); await p.waitForSelector('#modal:not(.hidden) .civcard'); };
// create a world of `sp` through the screen; resolves when that species' world is running
const create = async (sp, seed) => { await openNW(); if (seed !== undefined) await p.fill('#nwSeed', String(seed)); await p.click(`#modal [data-civ="${sp}"]`); await p.click('#nwCreate'); await waitCL(p, sp); await p.waitForTimeout(1500); return state(); };
const hashOf = async () => p.evaluate(() => CL.hash ? CL.hash() : JSON.stringify([CL.S.seed, CL.S.t]));
try {
  // a living Crested Teal world (as a returning user would have)
  await p.goto(`${base}?species=human&seed=1&speed=0`); await waitCL(p);
  await p.evaluate(s => CL_APP.switchTo(s, 'avian'), ASEED); await waitCL(p, 'avian'); await p.waitForTimeout(1500);
  // ---------------------------------------------------------------- the old cause, reproduced on the old logic
  const cause = await p.evaluate(() => ({ field: document.getElementById('seed').value, seed: CL.S.seed, sameSpecies: CL_APP.speciesFor(+document.getElementById('seed').value).id === CL.species }));
  check('cause: the menu seed field is pre-filled with the open world\'s seed, which selects the open world\'s species (the old New World reused it every time)', +cause.field === cause.seed && cause.sameSpecies, cause);
  // ---------------------------------------------------------------- 1. New World opens the selection screen
  await openNW();
  const scr = await p.evaluate(() => ({ text: document.getElementById('modal').textContent, cards: [...document.querySelectorAll('#modal .civcard')].map(b => ({ id: b.dataset.civ, status: b.querySelector('.civstatus').textContent, disabled: b.disabled, art: (() => { const c = b.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) k++; return k; })(), blurb: b.querySelector('.civblurb').textContent })), create: document.getElementById('nwCreate').disabled, seed: document.getElementById('nwSeed').value }));
  check('1. New World opens the civilization screen: Human and Avian, both Available, both selectable, with pixel-art previews and descriptions', /Start a new world\?/.test(scr.text) && scr.cards.map(c => c.id).join() === 'human,avian' && scr.cards.every(c => /Available/.test(c.status) && !c.disabled && c.art > 8000 && c.blurb.length > 40), scr.cards.map(c => [c.id, c.status, c.art]));
  check('1. ... Create stays disabled until a civilization is chosen, and the open world\'s seed is not reused (empty = random)', scr.create === true && scr.seed === '', { create: scr.create, seed: scr.seed });
  // ---------------------------------------------------------------- 8. Back / Escape / backdrop do not create a world
  await p.click('#nwBack'); await p.evaluate(() => CL.setSpeed(0)); await p.waitForTimeout(800); await openNW();   // a paused world: any change would come from the screen
  const before = { st: await state(), ptr: await pointer(), h: await hashOf(), url: p.url() };
  await p.click('#modal [data-civ="human"]'); await p.click('#nwBack'); await p.waitForTimeout(800);
  await openNW(); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await openNW(); await p.mouse.click(5, 5); await p.waitForTimeout(800);
  const after = { st: await state(), ptr: await pointer(), h: await hashOf(), hidden: await p.evaluate(() => document.getElementById('modal').classList.contains('hidden')), url: p.url() };
  check('8. Back, Escape and a click outside close the screen and create nothing (same species, seed, state, saved pointer, no reload)', after.hidden && after.url === before.url && after.st.species === 'avian' && after.st.seed === before.st.seed && after.h === before.h && JSON.stringify(after.ptr) === JSON.stringify(before.ptr), { before: [before.st.species, before.st.seed, before.st.t], after: [after.st.species, after.st.seed, after.st.t], hidden: after.hidden, ptr: after.ptr });
  // ---------------------------------------------------------------- 2. choose Human (from the Avian world) -> a Human world
  const h1 = await create('human'), ph1 = await pointer();
  check('2. choosing Human creates a Human world (the Human engine runs; the saved pointer says human)', h1.species === 'human' && h1.app === 'human' && ph1.species === 'human' && h1.t < 24, { h1, ph1 });
  check('4. the choice survives confirmation and initialization (pointer and world agree; the new seed is a fresh random one, not the old world\'s)', ph1.seed === h1.seed && h1.seed !== before.st.seed, { seed: h1.seed, old: before.st.seed });
  // ---------------------------------------------------------------- 5. repeated New World never overrides the choice (same page and across pages, any seed)
  const reps = [];
  for (const [sp, seed] of [['human'], ['human', ASEED], ['human'], ['avian', HSEED], ['avian'], ['avian', ASEED], ['human', HSEED]]) { const s = await create(sp, seed), ptr = await pointer(); reps.push({ want: sp, got: s.species, ptr: ptr.species, seed: s.seed, seedWanted: seed === undefined ? 'random' : seed, seedSays: speciesForSeed(s.seed).id }); }
  check('5. seven New Worlds in a row: every world is the chosen civilization, even when the seed would select the other one (incl. a Human world from an Avian seed and vice versa)', reps.every(r => r.got === r.want && r.ptr === r.want) && reps.some(r => r.seedSays !== r.want), reps.map(r => `${r.want}:${r.got}/${r.ptr}@${r.seed}(${r.seedSays})`));
  check('5. ... typed seeds are used, empty seeds give a new random world each time', reps.every(r => r.seedWanted === 'random' || r.seed === r.seedWanted) && new Set(reps.filter(r => r.seedWanted === 'random').map(r => r.seed)).size === reps.filter(r => r.seedWanted === 'random').length, reps.map(r => [r.seedWanted, r.seed]));
  // ---------------------------------------------------------------- 3. choose Avian (from a Human world) -> an Avian world
  const a1 = await create('avian'), pa1 = await pointer();
  check('3. choosing Avian creates a Crested Teal world (the shared-core experience runs, Avian HUD; the saved pointer says avian)', a1.species === 'avian' && a1.app === 'avian' && pa1.species === 'avian' && /Crested Teal|flock/i.test(await p.evaluate(() => document.getElementById('hud').innerText)), { a1, pa1 });
  // ---------------------------------------------------------------- 7. an existing Avian save loads as Avian
  await p.evaluate(() => CL.setSpeed(0)); await p.waitForTimeout(600); await p.evaluate(() => CL.save('t')); await p.waitForTimeout(400); const aS = await state();
  await p.goto(base); await waitCL(p); await p.waitForTimeout(1500); const aL = await state();
  check('7. the saved Avian world loads as Avian (same seed, tick and state hash)', aL.species === 'avian' && aL.seed === aS.seed && aL.t === aS.t && aL.hash === aS.hash, { aS: [aS.species, aS.seed, aS.t], aL: [aL.species, aL.seed, aL.t] });
  // ---------------------------------------------------------------- 6. an existing Human save loads as Human
  const h2 = await create('human', HSEED); await p.evaluate(() => CL.setSpeed(0)); await p.waitForTimeout(600); await p.evaluate(() => CL.save('t')); await p.waitForTimeout(500); const hS = await state(), hh = await hashOf();
  await p.goto(base); await waitCL(p); await p.waitForTimeout(1500); const hL = await state();
  check('6. the saved Human world loads as Human (same seed, tick and state)', hL.species === 'human' && hL.seed === hS.seed && hL.t === hS.t && (await hashOf()) === hh, { hS: [hS.species, hS.seed, hS.t], hL: [hL.species, hL.seed, hL.t] });
  // ---------------------------------------------------------------- the same civilization as the open one: created in place, the old world kept as the backup (as before)
  const keep = await hashOf(), sameT0 = await state(); await create('human'); const sameT1 = await state(), backup = await p.evaluate(async () => { const r = await CL.store.get('backup'); return r && r.check; });
  check('choosing the open world\'s civilization creates a new world in place and keeps the previous one as the backup', sameT1.species === 'human' && sameT1.seed !== sameT0.seed && backup === keep, { backup, keep, seeds: [sameT0.seed, sameT1.seed] });
  // ---------------------------------------------------------------- 9. future civilizations: a locked and a coming-soon entry appear, greyed and unselectable
  await p.evaluate(async () => { const R = await import('./src/species/registry.js'); R.registerCivilization({ id: 'test-locked', name: 'Test Locked', status: 'locked', hint: 'reach the aurora', blurb: 'A registry test entry, not a civilization.' }); R.registerCivilization({ id: 'test-soon', name: 'Test Soon', blurb: 'A registry test entry, not a civilization.' }); });
  await openNW(); await p.click('#modal [data-civ="test-locked"]', { force: true }).catch(() => { }); await p.click('#modal [data-civ="test-soon"]', { force: true }).catch(() => { });
  const fut = await p.evaluate(() => ({ cards: [...document.querySelectorAll('#modal .civcard')].map(b => [b.dataset.civ, b.disabled, b.getAttribute('aria-pressed'), b.querySelector('.civstatus').textContent]), create: document.getElementById('nwCreate').disabled }));
  check('9. registry entries with status locked / coming soon appear on the screen without changing it, greyed and not selectable; Create stays disabled', fut.cards.length === 4 && fut.cards[2][1] === true && fut.cards[3][1] === true && /Locked/.test(fut.cards[2][3]) && /Coming soon/.test(fut.cards[3][3]) && fut.cards.every(c => c[2] === 'false') && fut.create, fut);
  await p.click('#nwBack');
  // ---------------------------------------------------------------- 10. responsive: a phone keeps the screen inside the viewport
  await p.setViewportSize({ width: 390, height: 844 }); await openNW();
  const ph = await p.evaluate(() => { const R = e => e.getBoundingClientRect(), box = R(document.querySelector('#modal .box')), cards = [...document.querySelectorAll('#modal .civcard')].slice(0, 2).map(R); return { box: [box.left, box.right, box.top, box.bottom], cards: cards.map(c => [Math.round(c.left), Math.round(c.right)]), sw: document.documentElement.scrollWidth, vw: innerWidth, oneCol: cards[0].left === cards[1].left }; });
  check('10. phone (390x844): the screen fits the viewport, the cards stack in one column, no horizontal scroll', ph.box[0] >= 0 && ph.box[1] <= ph.vw && ph.box[2] >= 0 && ph.box[3] <= 844 && ph.oneCol && ph.cards.every(c => c[0] >= 0 && c[1] <= ph.vw) && ph.sw <= ph.vw, ph);
  await p.click('#modal [data-civ="avian"]'); await p.locator('#nwCreate').scrollIntoViewIfNeeded(); await p.click('#nwCreate'); await waitCL(p, 'avian'); await p.waitForTimeout(1200);
  check('10. ... and creating from the phone works (Avian world)', (await state()).species === 'avian');
  await p.setViewportSize({ width: 1280, height: 800 });
  // ---------------------------------------------------------------- 10. navigation: inside the Lofi Worlds frame (?embed=1) a species switch keeps the frame flag (so it keeps the gallery's music)
  await p.goto(base + '?embed=1'); await waitCL(p, 'avian'); await p.waitForTimeout(1200);
  await create('human'); const emb = p.url();
  check('10. switching civilization inside the gallery frame reloads with ?embed=1 kept', /[?&]embed=1/.test(emb) && (await state()).species === 'human', emb.replace(/^http:\/\/[^/]+/, ''));
  await p.goBack().catch(() => { }); await p.waitForTimeout(1500); await waitCL(p).catch(() => { });
  check('10. browser Back after a switch shows the saved world of the current choice (no stale world, no error)', (await state()).species === 'human', (await state()).species);
  check('no page errors', p.errs.length === 0, p.errs.slice(0, 3));
} catch (e) { console.log('FAIL exception ' + String(e).slice(0, 400)); fails++; }
await ctx.close(); fs.rmSync(prof, { recursive: true, force: true }); srv.close();
console.log(fails ? `FAIL (${fails} of ${n})` : `PASS (${n} checks)`); process.exit(fails ? 1 : 0);
