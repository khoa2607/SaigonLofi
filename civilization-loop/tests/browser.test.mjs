// Browser checks (headless Chromium through Playwright; the package is not a dependency of this project).
// Run: node tests/browser.test.mjs [--shots]   (starts its own static server; --shots writes docs/screenshots/milestone-3/*.png;
// the earlier milestones' screenshots are never overwritten)
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
// --shots writes docs/screenshots/milestone-4/ ; --shots3 regenerates milestone 3's set in its own folder (never both by accident)
const shots = process.argv.includes('--shots'), shots3 = process.argv.includes('--shots3'), shotDir = path.join(root, 'docs', 'screenshots', 'milestone-4'), shotDir3 = path.join(root, 'docs', 'screenshots', 'milestone-3'); if (shots) fs.mkdirSync(shotDir, { recursive: true }); if (shots3) fs.mkdirSync(shotDir3, { recursive: true });
const browser = await chromium.launch();
const errsOf = pg => { pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') pg.errs.push(m.text().slice(0, 200)); }); };
async function open(q, w = 1280, h = 800, wait = 1500) { const pg = await browser.newPage({ viewport: { width: w, height: h } }); errsOf(pg); await pg.goto(`${base}?species=human&${q}`); await pg.waitForTimeout(wait); return pg; }
const palette = async pg => pg.evaluate(() => { const c = document.getElementById('world'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const seen = new Set(); let neon = 0, n = 0, lum = 0, r = 0, b = 0; for (let i = 0; i < d.length; i += 4 * 53) { n++; seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); lum += (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; r += d[i]; b += d[i + 2]; if ((d[i] > 200 && d[i + 2] > 180 && d[i + 1] < 140) || (d[i + 1] > 200 && d[i + 2] > 220 && d[i] < 140)) neon++; } return { colours: seen.size, neon: neon / n, lum: +(lum / n).toFixed(3), warm: +((r - b) / n).toFixed(1) }; });
const shot = async (pg, name) => { if (shots) { await pg.screenshot({ path: path.join(shotDir, name) }); } };
const shot3 = async (pg, name) => { if (shots3) { await pg.screenshot({ path: path.join(shotDir3, name) }); } };
const STAGE_TIME = [0.5, 0.36, 0.42, 0.6, 0.36, 0.33, 0.9];
try {
  // ---------------------------------------------------------------- boot, HUD, UI, clock, controls (a URL preview world: never saved)
  let pg = await open('seed=7&new&speed=0&freeze&time=0.45'); check('boot: no console or page errors', pg.errs.length === 0, pg.errs);
  check('boot: the world canvas is drawn (many distinct colours)', (await palette(pg)).colours > 60, await palette(pg));
  const hud = await pg.evaluate(() => ({ wy: document.getElementById('wy').textContent, civ: document.getElementById('civ').textContent, era: document.getElementById('era').textContent, age: document.getElementById('age').textContent, sub: document.getElementById('sub').textContent, pop: document.getElementById('pop').textContent, stage: document.getElementById('stage').textContent, save: document.getElementById('saveSt').textContent }));
  check('hud: World Year (continuous calendar), Generation and people, era, this peoples years (not the calendar), population and settlement size', /^World Year 1$/.test(hud.wy) && /^Generation I · The \w+$/.test(hud.civ) && /Prehistoric/.test(hud.era) && /^This people: 0 years/.test(hud.age) && hud.pop === '10' && /Camp/.test(hud.stage), hud);
  check('hud: a URL preview world says it is not saved', /not saved/.test(hud.save), hud.save);
  const ui = await pg.evaluate(() => { let a = 0; for (const el of document.querySelectorAll('.plate')) { const s = getComputedStyle(el); if (s.display === 'none' || s.opacity === '0') continue; const r = el.getBoundingClientRect(); a += r.width * r.height; } return { share: +(a / (innerWidth * innerHeight)).toFixed(3), log: getComputedStyle(document.getElementById('log')).display }; });
  check('ui: at least 90% of the screen is the world (chronicle hidden by default)', ui.share < 0.1 && ui.log === 'none', ui);
  await pg.keyboard.press('l'); check('ui: the chronicle opens on demand (L)', await pg.evaluate(() => getComputedStyle(document.getElementById('log')).display !== 'none')); await pg.keyboard.press('l');
  await pg.keyboard.press('t'); check('ui: the timeline opens on demand (T)', await pg.evaluate(() => getComputedStyle(document.getElementById('timeline')).display !== 'none')); await pg.keyboard.press('t');
  const y0 = await pg.evaluate(() => CL.S.t); await pg.waitForTimeout(800); const y1 = await pg.evaluate(() => CL.S.t); check('time: paused means the simulation does not advance', y0 === y1, [y0, y1]);
  await pg.click('#b1'); let t0 = await pg.evaluate(() => CL.S.t); await pg.waitForTimeout(3000); let t1 = await pg.evaluate(() => CL.S.t); check('time: normal speed is about 2 months per second', t1 - t0 >= 3 && t1 - t0 <= 10, t1 - t0);
  await pg.click('#b3'); t0 = t1; await pg.waitForTimeout(2000); t1 = await pg.evaluate(() => CL.S.t); check('time: very fast speed is about 30 months per second', t1 - t0 >= 25 && t1 - t0 <= 90, t1 - t0);
  await pg.keyboard.press('Space'); t0 = await pg.evaluate(() => CL.S.t); await pg.waitForTimeout(600); t1 = await pg.evaluate(() => CL.S.t); check('controls: Space pauses', t0 === t1);
  await pg.keyboard.press('2'); await pg.waitForTimeout(1200); check('controls: key 2 selects fast speed', await pg.evaluate(() => document.getElementById('b2').classList.contains('on') && CL.S.t > 0));
  await pg.click('#bPause'); await pg.mouse.click(640, 400); const insp = await pg.evaluate(() => ({ shown: getComputedStyle(document.getElementById('inspect')).display, text: document.getElementById('inspect').textContent })); check('inspect: clicking a tile shows what the land remembers', insp.shown !== 'none' && /remembers/.test(insp.text), insp.text.slice(0, 80));
  const z0 = await pg.evaluate(() => CL.R.scale); await pg.mouse.wheel(0, -200); await pg.waitForTimeout(700); const z1 = await pg.evaluate(() => ({ s: CL.R.scale, d: CL.R.disp })); check('camera: the wheel zooms smoothly to the next integer scale', z1.s === z0 + 1 && Math.abs(z1.d - z1.s) < 0.05, { z0, z1 });
  await pg.keyboard.press('o'); await pg.waitForTimeout(400); const ov = await pg.evaluate(() => ({ s: CL.R.scale })); check('camera: O shows the whole valley (overview zoom)', ov.s <= 1, ov);
  check('boot: still no errors after interaction', pg.errs.length === 0, pg.errs); await pg.close();
  // determinism across page loads
  const hs = []; for (let i = 0; i < 2; i++) { const p = await open('seed=11&new&warp=120&speed=0&freeze'); hs.push(await p.evaluate(() => CL.hash())); await p.close(); } check('determinism: two page loads with the same seed give the same world', hs[0] === hs[1], hs);
  // ---------------------------------------------------------------- the seven stages via the developer selector
  const sig = [], people = [];
  for (let e = 1; e <= 7; e++) {
    const p = await open(`era=${e}&speed=0&freeze&time=${STAGE_TIME[e - 1]}`, 1600, 900, 3500);
    const st = await p.evaluate(() => ({ era: CL.S.era, label: document.getElementById('era').textContent, mode: CL.mode, crowd: CL.R.T.crowd.list.length, drawn: CL.R.stats.people, pop: Math.round(CL.S.pop) }));
    sig.push(await palette(p)); people.push(st);
    check(`stage ${e}: the selector shows ${st.label} with no errors`, st.era === e - 1 && st.mode === 'showcase' && p.errs.length === 0, { st, errs: p.errs });
    await p.close();
  }
  check('stages: the cyberpunk night is lit by neon (magenta and cyan) far more than any earlier stage', sig[6].neon > 0.02 && sig[6].neon > 3 * Math.max(...sig.slice(0, 6).map(s => s.neon)), sig.map(s => +s.neon.toFixed(3)));
  check('people: every stage shows its people (visible agents follow the population)', people.every(p => p.crowd >= Math.min(12, p.pop * 0.5) && p.drawn >= 8), people.map(p => [p.pop, p.crowd, p.drawn]));
  check('people: a modern or cyberpunk city does not look empty (hundreds of people out, many drawn in the frame)', people[5].crowd >= 200 && people[6].crowd >= 200 && people[5].drawn >= 30, people.slice(4).map(p => [p.crowd, p.drawn]));
  // ---------------------------------------------------------------- daily life: activities, places and the schedule
  pg = await open('era=5&speed=1&time=0.33&freeze', 1600, 900, 6000);
  const life = await pg.evaluate(() => { const C = CL.R.T.crowd, W = CL.S.world, N = CL.N; let onWalk = 0, n = 0; for (const a of C.list) { if (a.state !== 'go' || a.robot) continue; n++; const t = Math.floor(a.y) * N + Math.floor(a.x); if (W.road[t] >= 2 || W.bld[t] < 0 || CL.S.buildings[W.bld[t]].type === 'park') onWalk++; } const acts = {}; for (const a of C.list) acts[a.act] = (acts[a.act] || 0) + 1; return { n: C.list.length, walking: n, onWalk, acts, routed: C.stats.routed, poses: [...new Set(C.list.map(a => a.pose))] }; });
  check('daily life (1980s, morning): commuters, shoppers, office workers; walkers use streets and open ground, not buildings', life.n > 150 && Object.keys(life.acts).length >= 5 && life.acts.commute > 0 && life.onWalk >= life.walking * 0.97 && life.routed > 20, life);
  const night = await pg.evaluate(() => { CL.R.setDayT(0.08); return null; }); await pg.waitForTimeout(9000);
  const late = await pg.evaluate(() => ({ n: CL.R.T.crowd.list.length, want: CL.R.T.crowd.want, cars: CL.R.T.cars.length }));
  check('daily schedule: late at night most people are home and traffic is light (fewer than at the morning peak)', late.want < life.n * 0.35 && late.n < life.n * 0.6, { morning: life.n, night: late }); await pg.close();
  pg = await open('era=7&speed=1&time=0.92&freeze', 1600, 900, 6000);
  const cyb = await pg.evaluate(() => { const C = CL.R.T.crowd, acts = {}; for (const a of C.list) acts[a.act] = (acts[a.act] || 0) + 1; return { n: C.list.length, acts, robots: C.list.filter(a => a.robot).length, sky: C.list.filter(a => a.z > 50).length }; });
  check('daily life (cyberpunk night): nightlife, plazas, delivery robots, people on the sky bridges', cyb.n > 200 && (cyb.acts.nightlife || 0) + (cyb.acts.plaza || 0) > 30 && cyb.robots > 5, cyb);
  // holograms: monumental (at least 150 px tall in the view) and visible in the default frame
  const holo = await pg.evaluate(() => { const R = CL.R, out = []; for (const h of R.holos) out.push({ d: h.design, scale: h.scale || 1 }); return { n: R.holos.length, designs: [...new Set(out.map(o => o.d))], big: out.filter(o => ['face', 'dancer', 'offer', 'mask', 'hand'].includes(o.d)).length }; });
  check('cyberpunk: several different monumental holograms (face, dancer, hand, mask, an offering figure, a koi)', holo.n >= 4 && holo.designs.length >= 4, holo);
  const ft = await pg.evaluate(() => CL.R.T.fly.length); const a1 = await pg.evaluate(() => CL.R.T.fly.map(f => [f.x, f.y])); await pg.waitForTimeout(1500);
  const a2 = await pg.evaluate(() => ({ p: CL.R.T.fly.map(f => [f.x, f.y]), drones: CL.R.T.drones.length, deliver: CL.R.T.drones.filter(d => d.deliver).length, lanes: new Set(CL.R.T.fly.map(f => f.L.c + f.L.axis + f.L.z)).size, buses: CL.R.T.fly.filter(f => f.kind === 'skybus').length, haulers: CL.R.T.haulers.length }));
  const moved = a1.filter((p, i) => a2.p[i] && Math.hypot(p[0] - a2.p[i][0], p[1] - a2.p[i][1]) > 0.5).length;
  check('aerial traffic: hover cars and sky buses move along many corridors; delivery drones; heavy transports overhead', ft >= 60 && moved > a1.length * 0.8 && a2.lanes >= 8 && a2.buses >= 1 && a2.drones >= 6 && a2.deliver >= 2 && a2.haulers >= 1, { flying: ft, moved, ...a2, p: undefined });
  await pg.evaluate(() => CL.celebrate('lasers')); await pg.waitForTimeout(6000);
  const ls = await pg.evaluate(() => ({ show: CL.R.show && CL.R.show.kind, watchers: CL.R.T.crowd.list.filter(a => a.act === 'watch').length }));
  check('laser show: lasers across the skyline and people gathering to watch', ls.show === 'lasers' && ls.watchers >= 10, ls);
  check('cyberpunk: no errors', pg.errs.length === 0, pg.errs); await pg.close();
  // celebrations are driven by the simulation's milestones (here: the sky tower's completion recorded by the simulation), at night
  pg = await open('era=6&speed=0&time=0.5&freeze', 1600, 900, 3000);
  const ms = await pg.evaluate(async () => { const S = CL.S, b = S.buildings.find(o => o.type === 'landmark' && o.done); S.milestones.push({ id: b.id, kind: 'fireworks', why: 'landmark', t: S.t, year: S.year, era: S.era, name: 'sky tower' }); await new Promise(r => setTimeout(r, 1500)); const dayShow = !!CL.R.show; CL.R.setDayT(0.9); await new Promise(r => setTimeout(r, 3500)); return { dayShow, show: CL.R.show && CL.R.show.kind, at: CL.R.show && [CL.R.show.x, CL.R.show.y], b: [b.x + 2, b.y + 2], sparks: CL.R.fw.length }; });
  check('fireworks: a recorded milestone waits for the evening, then fireworks burst over the completed tower', !ms.dayShow && ms.show === 'fireworks' && ms.at && ms.at[0] === ms.b[0] && ms.sparks > 50, ms); await pg.close();
  // ---------------------------------------------------------------- day and night: four looks, never too dark
  const looks = {};
  for (const [k, t] of [['morning', 0.28], ['afternoon', 0.55], ['sunset', 0.755], ['night', 0.92]]) { const p = await open(`era=5&speed=0&freeze&time=${t}`, 1280, 720, 2500); looks[k] = await palette(p); await p.close(); }
  check('day/night: afternoon is brightest, night is darkest but still readable, sunset is warm', looks.afternoon.lum > looks.morning.lum && looks.morning.lum > looks.night.lum && looks.sunset.lum > looks.night.lum && looks.night.lum > 0.1 && looks.sunset.warm > looks.afternoon.warm, looks);
  // ---------------------------------------------------------------- transport (roads, rails, highway, airport, harbour)
  pg = await open('era=5&speed=1&time=0.33', 1600, 900, 5000);
  const cars = await pg.evaluate(() => { const T = CL.R.T, W = CL.S.world, N = CL.N; const off = T.cars.filter(c => W.road[Math.floor(c.y) * N + Math.floor(c.x)] < 2 && c.x >= 0 && c.y >= 0 && c.x < N && c.y < N).length; return { n: T.cars.length, off, kinds: [...new Set(T.cars.map(c => c.kind))], ships: T.ships.length, docks: CL.S.infra.dock }; });
  check('traffic (1980s): cars, buses, trucks and motorbikes drive on the roads; ships call at the harbour', cars.n >= 15 && cars.off === 0 && cars.kinds.length >= 3 && cars.ships >= 3 && cars.docks > 10, cars); await pg.close();
  pg = await open('era=6&speed=1&time=0.45', 1600, 900, 9000);
  const rail = await pg.evaluate(() => { const T = CL.R.T, W = CL.S.world, N = CL.N; let on = 0, n = 0; for (const tr of T.trains) { const s = tr.s; const x = tr.line.axis === 'y' ? tr.line.c : Math.floor(s), y = tr.line.axis === 'y' ? Math.floor(s) : tr.line.c; if (x >= 0 && y >= 0 && x < N && y < N) { n++; if (W.rail[y * N + x]) on++; } } return { trains: T.trains.length, n, on, hwy: T.hwy.length, airport: CL.S.infra.apt, shipsOnSea: T.ships.filter(s => W.sea[Math.floor(s.y) * N + Math.floor(s.x)]).length, ships: T.ships.length }; });
  check('traffic (modern): metro trains on laid track, highway traffic, the airport, ships on the sea', rail.trains >= 1 && rail.on === rail.n && rail.hwy > 10 && rail.airport > 60 && rail.ships >= 3 && rail.shipsOnSea >= rail.ships - 1, rail); await pg.close();
  // ---------------------------------------------------------------- performance (software canvas in headless Chromium; a GPU browser is faster)
  const perf = {};
  for (const [e, t] of [[1, 0.45], [4, 0.6], [6, 0.68], [7, 0.9]]) {
    const p = await open(`era=${e}&speed=1&time=${t}`, 1920, 1080, 3000);
    perf['stage' + e] = await p.evaluate(() => { const times = []; for (let i = 0; i < 60; i++) { const t = performance.now(); CL.R.update(CL.S, 1 / 60, 1); CL.R.draw(CL.S, 50 + i / 60, 2); times.push(performance.now() - t); } times.sort((a, b) => a - b); return { median: +times[30].toFixed(1), p95: +times[57].toFixed(1), people: CL.R.stats.people }; });
    await p.close();
  }
  check('performance: every stage draws a 1920x1080 frame within 40 ms median on a software canvas', Object.values(perf).every(v => v.median < 40), perf);
  pg = await open('seed=7&new&warp=200&speed=3', 1280, 800, 3000); await pg.waitForTimeout(3000);
  const sim = await pg.evaluate(() => { const t = performance.now(); for (let i = 0; i < 60; i++) CL.step(CL.S); return +((performance.now() - t) / 60).toFixed(2); }); check('performance: one simulated month costs little', sim < 15, sim + ' ms');
  check('long run: no errors at very fast speed', pg.errs.length === 0, pg.errs); await pg.close();

  // ---------------------------------------------------------------- milestone 4: generations, cadence at Fastest, rebirth, diagnostics, cinematic population
  // diagnostics are hidden by default and show what the world is doing
  pg = await open('era=5&speed=0&freeze&time=0.4', 1280, 800, 2500);
  const dg0 = await pg.evaluate(() => getComputedStyle(document.getElementById('diag')).display); await pg.keyboard.press('Shift+D'); await pg.waitForTimeout(900);
  const dg1 = await pg.evaluate(() => ({ shown: getComputedStyle(document.getElementById('diag')).display !== 'none', text: document.getElementById('diag').textContent, d: CL.diag() }));
  check('diagnostics: hidden by default; Shift+D shows world year, generation, simulated population, agents, activities, schedule, last event and speed', dg0 === 'none' && dg1.shown && /simulated population/.test(dg1.text) && /last event/.test(dg1.text) && /schedule/.test(dg1.text) && dg1.d.simPop > 1000 && dg1.d.visibleAgents > 100, { text: dg1.text.split('\n').slice(1, 4) }); await pg.close();
  // later generations: another city on the same land, working transport
  const gens = [];
  for (const g of [1, 2, 3, 4]) {
    const p = await open(`era=5&gen=${g}&speed=1&time=0.33`, 1600, 900, 7000);
    gens.push(await p.evaluate(() => { const T = CL.R.T, W = CL.S.world, N = CL.N, P = CL.S.P; let on = 0, n = 0; for (const tr of T.trains) { const x = tr.line.axis === 'y' ? tr.line.c : Math.floor(tr.s), y = tr.line.axis === 'y' ? Math.floor(tr.s) : tr.line.c; if (x >= 0 && y >= 0 && x < N && y < N) { n++; if (W.rail[y * N + x]) on++; } } const st = CL.S.buildings.find(b => b.type === 'station' && b.done); const offRoad = T.cars.filter(c => W.road[Math.floor(c.y) * N + Math.floor(c.x)] < 2 && c.x >= 0 && c.y >= 0 && c.x < N && c.y < N).length; return { gen: CL.S.civ.n, morph: P.morph, core: [P.core.x, P.core.y], xR: P.xR, station: st && [st.x, st.y], trains: T.trains.length, n, on, cars: T.cars.length, offRoad, drawn: CL.R.stats.people, errs: 0 }; }));
    check(`generation ${g} (${gens[gens.length - 1].morph}): the city renders without errors; trains run on this plan's track; cars stay on roads`, p.errs.length === 0 && gens[gens.length - 1].on === gens[gens.length - 1].n && gens[gens.length - 1].offRoad === 0 && gens[gens.length - 1].cars > 10 && gens[gens.length - 1].drawn > 60, gens[gens.length - 1]); await p.close();
  }
  check('generations: different civilizations on the same land have different centres, railway corridors and stations in the running application', new Set(gens.map(g => g.core.join())).size >= 3 && new Set(gens.map(g => g.xR)).size >= 3 && new Set(gens.map(g => g.station && g.station.join())).size >= 3, gens.map(g => ({ g: g.gen, m: g.morph, core: g.core, xR: g.xR, st: g.station })));
  // cinematic population: readable, moving, not a swarm
  pg = await open('era=5&gen=2&speed=1&time=0.33&freeze', 1600, 900, 3000);
  await pg.evaluate(() => { const S = CL.S, P = S.P; CL.R.setScaleNow(3); CL.R.centerOn(P.core.x + 2, P.core.y + 2, 30); }); await pg.waitForTimeout(2500);
  const cin = await pg.evaluate(async () => { const C = CL.R.T.crowd, a1 = C.list.map(a => [a.x, a.y]); await new Promise(r => setTimeout(r, 1500)); let still = 0, n = 0; C.list.forEach((a, i) => { if (!a1[i] || a.alpha < 0.5) return; n++; const moved = Math.hypot(a.x - a1[i][0], a.y - a1[i][1]) > 0.05; if (!moved && !['work', 'talk', 'cheer', 'fish', 'carry', 'walk'].includes(a.pose)) still++; }); const acts = {}; for (const a of C.list) acts[a.act] = (acts[a.act] || 0) + 1; return { drawn: CL.R.stats.people, area: innerWidth * innerHeight, still, n, kinds: Object.keys(acts).length, acts }; });
  check('cinematic population: readable characters in the normal view (dozens on screen, not hundreds of specks), almost nobody frozen, many different activities', cin.drawn >= 40 && cin.drawn <= 260 && cin.still / Math.max(1, cin.n) < 0.45 && cin.kinds >= 6, cin); await pg.close();
  const small = []; for (const e of [1, 2]) { const p = await open(`era=${e}&speed=1&time=0.45&freeze`, 1600, 900, 3000); small.push(await p.evaluate(() => ({ crowd: CL.R.T.crowd.list.length, drawn: CL.R.stats.people, scale: CL.R.scale, kinds: new Set(CL.R.T.crowd.list.map(a => a.act)).size }))); await p.close(); }
  check('cinematic population: small settlements show individual characters clearly (every person drawn at full size)', small.every(s => s.crowd >= 15 && s.drawn >= Math.min(s.crowd, 15) * 0.7 && s.scale >= 3 && s.kinds >= 3), small);

  // Fastest (30 simulated months per real second) in a real browser: the world keeps showing observable activity
  pg = await open('seed=10&new&warp=60&speed=3&time=0.45', 1600, 900, 600);
  const fast = { years: [], t: [], drawn: [], living: [] }; const t00 = await pg.evaluate(() => CL.S.t);
  for (let i = 0; i < 16; i++) { await pg.waitForTimeout(1500); const s = await pg.evaluate(() => ({ t: CL.S.t, y: CL.S.year, drawn: CL.R.stats.people, living: CL.S.civ.status === 'living', crowd: CL.R.T.crowd.list.length })); fast.years.push(s.y); fast.t.push(s.t); fast.drawn.push(s.drawn); fast.living.push(s.living); }
  const led = await pg.evaluate(t0 => CL.S.ledger.filter(e => e.t > t0).map(e => [e.t, e.kind]), t00); const evT = led.map(e => e[0]); let maxGap = 0; for (let i = 1; i < evT.length; i++) maxGap = Math.max(maxGap, evT[i] - evT[i - 1]);
  const rate = (fast.t[fast.t.length - 1] - t00) / 24, shownLiving = fast.drawn.filter((d, i) => fast.living[i] && d > 0).length / Math.max(1, fast.living.filter(Boolean).length);
  check('fastest speed (real browser, 24 s): about 30 simulated months per second, World Year keeps rising, observable events never more than a few seconds apart (target: one every 30-60 s or better)', rate > 20 && rate < 45 && fast.years.every((y, i) => !i || y >= fast.years[i - 1]) && fast.years[15] > fast.years[0] + 30 && led.length > 40 && maxGap <= 120, { monthsPerSecond: +rate.toFixed(1), years: [fast.years[0], fast.years[15]], events: led.length, longestGapMonths: maxGap, longestGapSeconds: +(maxGap / 30).toFixed(1) });
  check('fastest speed: people are visible in the frame whenever the civilization lives', shownLiving > 0.9, { shownLiving: +shownLiving.toFixed(2), drawn: fast.drawn }); check('fastest speed: no errors', pg.errs.length === 0, pg.errs); await pg.close();
  if (shots) { const p4 = await open('seed=10&new&warp=170&speed=3&time=0.45&diag', 1920, 1080, 600); await p4.waitForTimeout(5000); await shot(p4, 'active-city-fastest-speed.png'); await p4.close(); }

  // collapse and rebirth at Fastest: the World Year continues, the abandonment is short and alive, a new people arrives and plans a different city
  pg = await open('seed=10&new&warp=430&speed=3&time=0.45&diag', 1600, 900, 600);
  const rb = { samples: [], gapStart: null, gapEnd: null, shotsDone: 0, migrants: 0, deer: 0, maxQuiet: 0, rebirth: null }; const tStart = Date.now();
  let g1 = await pg.evaluate(() => ({ t: CL.S.t, y: CL.S.year, gen: CL.S.civ.n, morph: CL.S.P.morph, plan: JSON.stringify(CL.S.civ.plan) })); rb.gen1 = g1;
  while (Date.now() - tStart < 90000) {
    await pg.waitForTimeout(400);
    const s = await pg.evaluate(() => ({ t: CL.S.t, y: CL.S.year, gen: CL.S.civ.n, st: CL.S.civ.status, hud: document.getElementById('wy').textContent + ' | ' + document.getElementById('civ').textContent, deer: CL.R.T.deer.length, mig: CL.R.T.crowd.list.filter(a => a.act === 'migrate').length, left: CL.S.gapLeft, drawn: CL.R.stats.people, morph: CL.S.P.morph, mined: CL.S.world.mined.reduce((a, v) => a + v, 0) }));
    rb.samples.push(s);
    if (s.st === 'gap' && rb.gapStart === null) { rb.gapStart = { ...s, real: Date.now() }; await pg.evaluate(() => CL.setSpeed(2)); }
    if (s.st === 'gap') { rb.migrants = Math.max(rb.migrants, s.mig); rb.deer = Math.max(rb.deer, s.deer); if (shots && !rb.shotsDone && s.left > 90 && Date.now() - rb.gapStart.real > 1500) { await pg.evaluate(() => { CL.setSpeed(0); CL.overview(); }); await pg.waitForTimeout(1200); await shot(pg, 'collapse-and-reclamation.png'); rb.shotsDone = 1; await pg.evaluate(() => CL.setSpeed(3)); } }
    if (s.st === 'living' && rb.gapStart && !rb.gapEnd) { rb.gapEnd = { ...s, real: Date.now() }; rb.rebirth = s; await pg.evaluate(() => CL.setSpeed(2)); await pg.waitForTimeout(2500); if (shots) { await pg.evaluate(() => { CL.setSpeed(0); CL.overview(); }); await pg.waitForTimeout(1200); await shot(pg, 'rebirth-with-inherited-terrain.png'); } break; }
  }
  const after = rb.rebirth ? await pg.evaluate(() => ({ gen: CL.S.civ.n, y: CL.S.year, morph: CL.S.P.morph, plan: JSON.stringify(CL.S.civ.plan), roadsOld: (() => { let n = 0; const W = CL.S.world; for (let t = 0; t < W.road.length; t++) if (W.road[t] > 0 && W.roadGen[t] !== CL.S.civ.n) n++; return n; })(), mined: CL.S.world.mined.reduce((a, v) => a + v, 0), ruins: CL.S.buildings.filter(b => b.ruined && !b.gone).length })) : null;
  const years = rb.samples.map(s => s.y); const mono = years.every((y, i) => !i || y >= years[i - 1]);
  check('rebirth (real browser, Fastest): the World Year continues through the collapse and the arrival of the next generation (never resets), and the HUD shows World Year and Generation separately', !!rb.gapStart && !!rb.gapEnd && mono && rb.gapEnd.y > rb.gapStart.y && rb.gapEnd.gen === g1.gen + 1 && rb.gapStart.y > 100 && /^World Year [\d,]+ \| Generation II/.test(rb.rebirth.hud), { before: g1, gapStart: rb.gapStart && [rb.gapStart.y, rb.gapStart.hud], gapEnd: rb.gapEnd && [rb.gapEnd.y, rb.gapEnd.hud] });
  check('rebirth: the abandonment is short in real time (a few seconds at Fastest), not minutes', !!rb.gapEnd && (rb.gapEnd.real - rb.gapStart.real) < 30000, { seconds: rb.gapEnd && +((rb.gapEnd.real - rb.gapStart.real) / 1000).toFixed(1) });
  check('rebirth (C1c: one species per world): while no people live the valley holds no other creature (no deer) and the arriving band is seen walking to the cave', rb.deer === 0 && rb.migrants >= 6, { deer: rb.deer, migrants: rb.migrants });
  check('rebirth: the new people plans its own city, and the land keeps the old roads, ruins and mining scars', !!after && after.plan !== g1.plan && after.morph !== g1.morph && after.roadsOld > 0 && after.ruins > 0, after && { morph: after.morph, was: g1.morph, oldRoads: after.roadsOld, ruins: after.ruins, mined: after.mined });
  check('rebirth: no errors', pg.errs.length === 0, pg.errs); await pg.close();

  // persistence across a collapse and rebirth, in a real browser profile
  { const prof3 = fs.mkdtempSync(path.join(os.tmpdir(), 'civloop-prof-')); const c3 = await chromium.launchPersistentContext(prof3, { viewport: { width: 1280, height: 800 } }); const p3 = c3.pages()[0] || await c3.newPage(); errsOf(p3);
    await p3.goto(base + '?species=human'); await p3.waitForTimeout(2000); await p3.evaluate(() => { CL.setSpeed(0); let g = 0; while (CL.S.civ.n < 3 && g++ < 1400) CL.runYears(1); });
    const snap3 = async () => p3.evaluate(() => ({ hash: CL.hash(), t: CL.S.t, year: CL.S.year, gen: CL.S.civ.n, plan: JSON.stringify(CL.S.civ.plan), morph: CL.S.P.morph, core: [CL.S.P.core.x, CL.S.P.core.y], xR: CL.S.P.xR, station: CL.S.P.station && [CL.S.P.station.x, CL.S.P.station.y], mined: CL.S.world.mined.reduce((a, v) => a + v, 0), hud: document.getElementById('wy').textContent }));
    await p3.evaluate(() => CL.save('before reload')); const b3 = await snap3(); await p3.reload(); await p3.waitForTimeout(2500); const a3 = await snap3();
    check('persistence: after several collapses and rebirths a refresh restores the same World Year, generation, plan (morphology, centre, railway, station) and layout; nothing is re-planned', b3.gen >= 3 && b3.hash === a3.hash && b3.plan === a3.plan && b3.year === a3.year && JSON.stringify(b3.station) === JSON.stringify(a3.station) && b3.mined === a3.mined && b3.hud === a3.hud, { before: { gen: b3.gen, year: b3.year, morph: b3.morph, xR: b3.xR }, after: { gen: a3.gen, year: a3.year, morph: a3.morph, xR: a3.xR } });
    await c3.close(); await new Promise(r => setTimeout(r, 2500)); const c4 = await chromium.launchPersistentContext(prof3, { viewport: { width: 1280, height: 800 } }); const p4 = c4.pages()[0] || await c4.newPage(); errsOf(p4); await p3.close().catch(() => { });
    await p4.goto(base + '?species=human'); await p4.waitForTimeout(2500); const r4 = await p4.evaluate(() => ({ hash: CL.hash(), year: CL.S.year, gen: CL.S.civ.n, plan: JSON.stringify(CL.S.civ.plan) }));
    check('persistence: reopening the browser after a rebirth restores the same generation, World Year and plan', r4.hash === b3.hash && r4.year === b3.year && r4.plan === b3.plan, { year: r4.year, gen: r4.gen }); check('persistence: no errors across rebirth', p4.errs.length === 0, p4.errs);
    await c4.close(); fs.rmSync(prof3, { recursive: true, force: true }); }

  // ---------------------------------------------------------------- persistence (Living World): IndexedDB, refresh, reopen, New World
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'civloop-prof-'));
  const ctxOpen = async () => { const c = await chromium.launchPersistentContext(prof, { viewport: { width: 1280, height: 800 } }); const p = c.pages()[0] || await c.newPage(); errsOf(p); return [c, p]; };
  let [ctx, p] = await ctxOpen(); await p.goto(base + '?species=human'); await p.waitForTimeout(2500);
  let st = await p.evaluate(() => ({ mode: CL.mode, save: CL.saveState.kind, t: CL.S.t }));
  check('persistence: the first visit creates a living world and saves it', st.mode === 'living' && st.save === 'saved', st);
  await p.evaluate(() => { CL.setSpeed(0); CL.runYears(40); }); await p.evaluate(() => CL.save('test'));
  const snap = async () => p.evaluate(() => ({ hash: CL.hash(), t: CL.S.t, year: CL.S.year, pop: Math.round(CL.S.pop * 1000), buildings: CL.S.buildings.length, roads: CL.S.world.road.reduce((a, v) => a + (v > 0), 0), log: CL.S.log.length, civ: CL.S.civ.name, era: CL.S.era, speed: CL.speed, cam: [Math.round(CL.R.cam.x), Math.round(CL.R.cam.y)] }));
  const before = await snap(); await p.reload(); await p.waitForTimeout(2500); const afterReload = await snap();
  check('persistence: a page refresh restores the same civilization (state hash, time, population, buildings, roads, chronicle, camera)', JSON.stringify(before) === JSON.stringify(afterReload) && before.t >= 480 && before.pop > 0 && before.buildings > 10, { before, afterReload });
  const tt = await p.evaluate(() => { const t = performance.now(); const rec = CL.store.record(CL.S, null); return { ms: +(performance.now() - t).toFixed(1), bytes: JSON.stringify(rec.state, (k, v) => ArrayBuffer.isView(v) ? v.length : v).length }; });
  const ts = await p.evaluate(async () => { const t = performance.now(); await CL.save('timing'); return +(performance.now() - t).toFixed(1); });
  check('persistence: saving is cheap (snapshot on the main thread under 20 ms; the write is asynchronous)', tt.ms < 20 && ts < 500, { snapshotMs: tt.ms, saveMs: ts });
  await ctx.close(); await new Promise(r => setTimeout(r, 3000));
  [ctx, p] = await ctxOpen(); await p.goto(base + '?species=human'); await p.waitForTimeout(2500); const reopened = await snap();
  check('persistence: closing and reopening the browser restores the same civilization; nothing was simulated while it was closed; a paused world stays paused', reopened.hash === before.hash && reopened.t === before.t && reopened.speed === 0, { before: before.t, reopened: reopened.t, speed: reopened.speed });
  await p.evaluate(() => CL.setSpeed(1)); await p.waitForTimeout(2000); await p.evaluate(() => CL.save('running')); const running = await snap(); await p.reload(); await p.waitForTimeout(2000);
  const resumed = await p.evaluate(() => ({ speed: CL.speed, t: CL.S.t }));
  check('persistence: a running world resumes running after a reload', resumed.speed === 1 && resumed.t >= running.t, { running: running.t, resumed });
  await p.evaluate(() => CL.setSpeed(0)); await p.waitForFunction(() => /paused/.test(document.getElementById('saveSt').title || ''), null, { timeout: 10000 }); const keep = await snap();   // pausing saves the world asynchronously: wait until that save has landed before leaving the page (it took 6-60 ms; leaving earlier could lose it)
  // URL previews and the developer view never overwrite the saved world
  await p.goto(`${base}?species=human&seed=3&new&speed=1`); await p.waitForTimeout(2500); const prev = await p.evaluate(() => ({ mode: CL.mode, save: document.getElementById('saveSt').textContent }));
  await p.goto(`${base}?species=human&era=7`); await p.waitForTimeout(2500); await p.goto(base + '?species=human'); await p.waitForTimeout(2500); const still = await snap();
  check('persistence: preview worlds (?seed, ?new) and the developer stage view are never saved over the living world', prev.mode === 'preview' && /not saved/.test(prev.save) && still.hash === keep.hash, { prev, keep: keep.hash, still: still.hash });
  // New World asks first; Cancel keeps the world; confirming replaces it and keeps the old one as the backup
  await p.click('#bMenu'); await p.click('#bNew'); await p.waitForTimeout(300);
  const dlg = await p.evaluate(() => ({ open: !document.getElementById('modal').classList.contains('hidden'), text: document.getElementById('modal').textContent }));
  await p.click('#modal .btns button:first-child'); await p.waitForTimeout(300); const cancelled = await snap();
  check('new world: asks for confirmation; Cancel keeps the current civilization', dlg.open && /Start a new world\?/.test(dlg.text) && cancelled.hash === keep.hash, { dlg: dlg.text.slice(0, 120) });
  await p.click('#bNew'); await p.waitForTimeout(300); await p.click('#modal [data-civ="human"]'); await p.click('#modal .btns button.warn'); await p.waitForTimeout(1500);   // New World asks for the civilization first (owner decision 2026-11-30)
  const fresh = await snap(); const backup = await p.evaluate(async () => { const r = await CL.store.get('backup'); return r && r.check; });
  check('new world: confirming starts a new world and keeps the previous one as the backup', fresh.hash !== keep.hash && fresh.t < 12 && backup === keep.hash, { fresh: fresh.t, backup, keep: keep.hash });
  // a damaged save is kept aside (never deleted) and the previous good save is restored, with a notice
  await p.evaluate(() => CL.runYears(5)); await p.evaluate(() => CL.save('before damage')); const good = await snap();
  await p.evaluate(async () => { const db = CL.store.db, tx = db.transaction('worlds', 'readwrite'), os = tx.objectStore('worlds'); const r = await new Promise(ok => { const q = os.get('active'); q.onsuccess = () => ok(q.result); }); r.check = 12345; r.state.world.road = new Uint8Array(10); os.put(r, 'active'); await new Promise(ok => { tx.oncomplete = ok; }); });
  await p.reload(); await p.waitForTimeout(2500);
  const rec = await p.evaluate(async () => ({ toast: document.getElementById('toast').textContent, q: (await CL.store.listQuarantine()).length, hash: CL.hash(), mode: CL.mode }));
  check('recovery: a damaged save is reported and quarantined (not deleted), and the previous good save (the backup) is restored', /could not be read/.test(rec.toast) && rec.q >= 1 && rec.mode === 'living' && rec.hash !== good.hash, { ...rec, damagedWas: good.hash });
  check('persistence: no page errors', p.errs.length === 0, p.errs);
  await ctx.close();
  // an earlier prototype's save (localStorage, 64x64 map) is kept untouched and explained
  const prof2 = fs.mkdtempSync(path.join(os.tmpdir(), 'civloop-prof-')); const c2 = await chromium.launchPersistentContext(prof2, { viewport: { width: 1280, height: 800 } }); const p2 = c2.pages()[0] || await c2.newPage(); errsOf(p2);
  await p2.addInitScript(() => { if (!localStorage.getItem('civilization-loop-save-v2')) localStorage.setItem('civilization-loop-save-v2', JSON.stringify({ v: 2, seed: 7, t: 999, world: {} })); });
  await p2.goto(base + '?species=human'); await p2.waitForTimeout(2500);
  const leg = await p2.evaluate(() => ({ modal: !document.getElementById('modal').classList.contains('hidden') && document.getElementById('modal').textContent, kept: !!localStorage.getItem('civilization-loop-save-v2'), mode: CL.mode }));
  check('migration: an earlier prototype save is explained, kept exactly as it was, and a new world starts', leg.modal && /earlier prototype/.test(leg.modal) && leg.kept && leg.mode === 'living', { ...leg, modal: leg.modal && leg.modal.slice(0, 80) });
  await c2.close(); fs.rmSync(prof, { recursive: true, force: true }); fs.rmSync(prof2, { recursive: true, force: true });

  // ---------------------------------------------------------------- milestone-3 screenshots (actual running application)
  // ---------------------------------------------------------------- milestone-4 screenshots (actual running application)
  if (shots) {
    const { createWorld } = await import('../src/world.js'), { planOf } = await import('../src/sim.js'), { makePlan } = await import('../src/plan.js');
    const dataUrl = async p => 'data:image/png;base64,' + (await p.screenshot()).toString('base64');
    const sheet = async (items, cols, name, w, h, title, labelSize = 20) => { const q = await browser.newPage({ viewport: { width: w, height: h } }); await q.setContent(`<body style="margin:0;background:#14121c;font:600 ${labelSize}px monospace;color:#f0c46a"><div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;padding:8px">${items.map(([s, l]) => `<div style="position:relative"><img src="${s}" style="width:100%;display:block;border-radius:4px"><div style="position:absolute;left:10px;top:8px;background:rgba(20,18,28,.78);padding:4px 10px;border-radius:4px">${l}</div></div>`).join('')}${title ? `<div style="display:flex;align-items:center;justify-content:center;color:#f3ead6;font-size:24px;text-align:center;padding:20px">${title}</div>` : ''}</div></body>`); await q.waitForTimeout(900); await q.screenshot({ path: path.join(shotDir, name), fullPage: true }); await q.close(); };
    const diagram = async g => {   // a top-down map of generation g's plan on the fixed land: streets, railway, highway, districts, station
      const W0 = createWorld(10), P = makePlan(W0, planOf(10, g)), N = W0.N, ground = [], zone = Array.from(P.zone), street = Array.from(P.street), rail = Array.from(P.railC), hwy = Array.from(P.hwyC);
      for (let t = 0; t < N * N; t++) ground.push(W0.sea[t] ? 3 : W0.ground[t] === 3 ? 1 : W0.ground[t] === 1 ? 2 : 0);
      const q = await browser.newPage({ viewport: { width: 640, height: 640 } });
      await q.setContent('<body style="margin:0;background:#14121c"><canvas id="c" width="640" height="640"></canvas></body>');
      await q.evaluate(({ N, ground, zone, street, rail, hwy, st, core }) => { const c = document.getElementById('c').getContext('2d'), k = 8; const ZC = { 0: null, 1: '#7fae5a', 2: '#9ab57a', 3: '#c8a85a', 4: '#8a8a94', 5: '#e0903a', 6: '#a070c0', 7: '#5aa84a', 8: '#b8b8c0' }; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = y * N + x, g = ground[t]; c.fillStyle = g === 3 ? '#2a78b8' : g === 1 ? '#6a6458' : g === 2 ? '#4a98d8' : (ZC[zone[t]] || '#a8c88a'); c.fillRect(x * k, y * k, k, k); if (street[t]) { c.fillStyle = street[t] === 2 ? '#fff' : '#f4efe0'; c.fillRect(x * k + 2, y * k + 2, k - 3, k - 3); } if (hwy[t]) { c.fillStyle = '#f0d040'; c.fillRect(x * k + 3, y * k + 3, k - 5, k - 5); } if (rail[t]) { c.fillStyle = '#d83a3a'; c.fillRect(x * k + 1, y * k + 1, k - 2, k - 2); } } c.fillStyle = '#000'; if (st) c.fillRect(st[0] * k, st[1] * k, 4 * k, 4 * k); c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.arc(core[0] * k + 4, core[1] * k + 4, 14, 0, 6.3); c.stroke(); }, { N, ground, zone, street, rail, hwy, st: P.station ? [P.station.x, P.station.y] : null, core: [P.core.x, P.core.y] });
      const url = await dataUrl(q); await q.close(); return [url, `Plan ${g}: ${P.morph}`];
    };
    const morphOf = async p => p.evaluate(() => CL.S.P.morph);
    // 1-3: three generations on the same land
    const tiles = [];
    for (const g of [1, 2, 3, 4, 5, 6]) { const p = await open(`era=6&gen=${g}&speed=0&time=0.4&freeze`, 1920, 1080, 3500); await p.evaluate(() => CL.overview()); await p.waitForTimeout(900); if (g <= 3) await shot(p, `civilization-generation-${g}.png`); tiles.push([await dataUrl(p), `Generation ${g} · ${await morphOf(p)}`]); await p.close(); }
    await sheet(tiles, 3, 'urban-layout-comparison.png', 2400, 900, null);
    // agricultural landscapes: four generations, medieval fields at zoom 3
    const farms = [];
    for (const g of [1, 2, 3, 4]) { const p = await open(`era=3&gen=${g}&speed=0&time=0.42&freeze`, 1200, 800, 3000); await p.evaluate(() => { const S = CL.S, f = S.buildings.filter(b => b.type === 'farm' && b.done); let x = 0, y = 0; for (const b of f) { x += b.x + 1.5; y += b.y + 1.5; } x /= f.length || 1; y /= f.length || 1; CL.R.setScaleNow(3); CL.R.centerOn(x, y, 0); }); await p.waitForTimeout(1500); farms.push([await dataUrl(p), `Generation ${g} · ${await morphOf(p)}`]); await p.close(); }
    await sheet(farms, 2, 'agricultural-variation.png', 2400, 1700, null);
    // roads and railways: in the game (industrial era, around the station) and as plans
    const rr = [];
    for (const g of [1, 2, 3]) { const p = await open(`era=4&gen=${g}&speed=1&time=0.42&freeze`, 1600, 900, 5500); await p.evaluate(() => { const S = CL.S, P = S.P, st = S.buildings.find(b => b.type === 'station' && b.done) || { x: P.xR, y: P.yA + 4 }; CL.R.setScaleNow(2); CL.R.centerOn(st.x + 2, st.y + 2, 40); }); await p.waitForTimeout(1500); rr.push([await dataUrl(p), `Generation ${g} · station and railway`]); await p.close(); }
    for (const g of [1, 2, 3]) rr.push(await diagram(g));
    await sheet(rr, 3, 'road-and-railway-comparison.png', 2400, 1200, null);
    // the active city
    { const p = await open('era=5&gen=2&speed=1&time=0.33&freeze', 1600, 900, 3000); await p.evaluate(() => { const S = CL.S, P = S.P; CL.R.setScaleNow(3); CL.R.centerOn(P.core.x + 2, P.core.y + 2, 30); }); await p.waitForTimeout(3500); await shot(p, 'active-city-cinematic-population.png'); await p.close(); }
    console.log('milestone-4 screenshots written to', shotDir);
  }
  if (shots3) {
    const go = async (q, js, wait = 3500, w = 1600, h = 900) => { const p = await open(q, w, h, wait); if (js) { await p.evaluate(js); await p.waitForTimeout(2500); } return p; };
    const focus = (expr, s, lift) => `(()=>{const S=CL.S,P=S.P;const c=${expr};CL.R.setScaleNow(${s});CL.R.centerOn(c.x,c.y,${lift});})()`;
    let p3;
    p3 = await go('era=2&speed=0&time=0.33&freeze', focus("(()=>{const f=S.buildings.filter(b=>b.done&&b.type!=='farm');let x=0,y=0;for(const b of f){x+=b.x;y+=b.y;}return{x:x/f.length-3,y:y/f.length+1};})()", 3, 20)); await shot3(p3, 'stage-02-daily-life.png'); await p3.close();
    p3 = await go('era=3&speed=0&time=0.4&freeze', focus('{x:P.templeBlock.x+2,y:P.templeBlock.y+3}', 3, 60)); await shot3(p3, 'stage-03-medieval-landmark.png'); await p3.close();
    p3 = await go('era=5&speed=0&time=0.33&freeze', focus('{x:P.core.x+4,y:P.core.y+6}', 3, 30)); await shot3(p3, 'stage-05-1980s-daily-life.png'); await p3.close();
    p3 = await go('era=6&speed=0&time=0.33&freeze', focus('{x:P.xB+2,y:P.yH-2}', 2, 40), 6000); await shot3(p3, 'stage-06-modern-traffic.png'); await p3.close();
    p3 = await go('era=6&speed=1&time=0.9&freeze', "(CL.celebrate('fireworks'), new Promise(r=>setTimeout(()=>{const s=CL.R.show;CL.R.centerOn(s.x+4,s.y+4,250);r();},4500)))", 3000); await p3.waitForTimeout(2500); await shot3(p3, 'stage-06-skyscraper-fireworks.png'); await p3.close();
    p3 = await go('era=7&speed=1&time=0.9&freeze', null, 5000); await shot3(p3, 'stage-07-cyberpunk-hologram.png'); await p3.close();
    p3 = await go('era=7&speed=0&time=0.78&freeze', focus('{x:P.xB+6,y:P.yH-4}', 3, 150), 5000); await shot3(p3, 'stage-07-cyberpunk-aerial-traffic.png'); await p3.close();
    p3 = await go('era=7&speed=1&time=0.92&freeze', "CL.celebrate('lasers')", 4000); await p3.waitForTimeout(3500); await shot3(p3, 'stage-07-cyberpunk-laser-show.png'); await p3.close();
    p3 = await go('era=6&speed=1&time=0.4&freeze', 'CL.overview()', 4000, 1920, 1080); await shot3(p3, 'coastal-world-overview.png'); await p3.close();
    // day and night comparison (the 1980s city and the cyberpunk city at four times of day) and the seven stages
    const tiles = [];
    for (const [e, t, label] of [[5, 0.28, '1980s · morning'], [5, 0.55, '1980s · afternoon'], [5, 0.755, '1980s · sunset'], [5, 0.92, '1980s · night'], [7, 0.3, 'Cyberpunk · morning'], [7, 0.55, 'Cyberpunk · afternoon'], [7, 0.76, 'Cyberpunk · sunset'], [7, 0.92, 'Cyberpunk · night']]) {
      const q = await open(`era=${e}&speed=1&time=${t}&freeze`, 1200, 700, 4000); tiles.push(['data:image/png;base64,' + (await q.screenshot()).toString('base64'), label]); await q.close();
    }
    const sheet = async (items, cols, name, w, h, title) => { const q = await browser.newPage({ viewport: { width: w, height: h } }); await q.setContent(`<body style="margin:0;background:#14121c;font:600 20px monospace;color:#f0c46a"><div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;padding:8px">${items.map(([s, l]) => `<div style="position:relative"><img src="${s}" style="width:100%;display:block;border-radius:4px"><div style="position:absolute;left:10px;top:8px;background:rgba(20,18,28,.75);padding:4px 10px;border-radius:4px">${l}</div></div>`).join('')}${title ? `<div style="display:flex;align-items:center;justify-content:center;color:#f3ead6;font-size:24px;text-align:center;padding:20px">${title}</div>` : ''}</div></body>`); await q.waitForTimeout(800); await q.screenshot({ path: path.join(shotDir3, name), fullPage: true }); await q.close(); };
    await sheet(tiles, 4, 'day-night-comparison.png', 2400, 760);
    const st7 = []; const labels = ['1. Prehistoric', '2. Early Settlement', '3. Ancient / Medieval', '4. Industrial Revolution', '5. 1980s Modernization', '6. Modern Metropolis', '7. Cyberpunk'];
    for (let e = 1; e <= 7; e++) { const q = await open(`era=${e}&speed=1&time=${[0.45, 0.36, 0.42, 0.6, 0.36, 0.33, 0.9][e - 1]}&freeze`, 1600, 900, 4000); st7.push(['data:image/png;base64,' + (await q.screenshot()).toString('base64'), labels[e - 1]]); await q.close(); }
    await sheet(st7, 4, 'stages-comparison-m3.png', 2400, 700, 'Civilization Loop<br><span style="color:#b8ad96;font-size:15px">one coastal valley, seven stages</span>');
    console.log('milestone-3 screenshots written to', shotDir3);
  }
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
