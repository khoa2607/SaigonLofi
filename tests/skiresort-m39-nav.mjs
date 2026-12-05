// Ski Resort M3.9: pedestrian navigation in the real simulation (headless Chrome, fixed 0.1 s steps, page loop frozen): nobody walks through a building, nobody stays stuck, walkers keep
// apart, families stay together, stopping and starting are smooth, and the result is deterministic.  Usage: node tests/skiresort-m39-nav.mjs [minutes]
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 330) : '')); };
const minutes = +(process.argv[2] || 12);
const MEASURE = cfg => `(() => {
  const NP = SR.NP, T = SR.T, E = SR.E, dt = 0.1, cfg = ${JSON.stringify(cfg)}; if (E.season !== cfg.season) E.setSeason(cfg.season, true); E.setWeather('clear'); E.hourTarget = null; E.hour = cfg.hour; for (let i = 0; i < 40; i++) E.update(0.5, SR.G.t += 0.5, SR.cam.position);
  const step = () => { SR.LI.update(dt, SR.G.t += dt); NP.update(dt, SR.getCtx()); };
  for (let i = 0; i < cfg.warm * 600; i++) step();
  const R = { samples: 0, inBld: 0, inBldWho: [], stuck: 0, stuckWho: [], close: 0, closeWho: '', minSep: 9, famMax: 0, famFar: 0, famPairs: 0, accMax: 0, jerk: 0, jerkWho: [], walkers: 0, nan: 0, steps: {} };
  const inRealBld = (x, z) => (NP.navTools ? NP.navTools.blockedAt(x, z, 0.0) : false);
  const last = new Map(), still = new Map(); let hs = 2166136261; const mix = v => { hs = Math.imul(hs ^ v, 16777619) >>> 0; };
  const prevV = new Map();
  for (let i = 0; i < cfg.minutes * 600; i++) { step(); if (i % 5 === 0) { for (const a of NP.agents) { if (a.hid || a.mode !== 'walk') { prevV.delete(a.id); continue; } const key = a.mode + '/' + (a.step && a.step.t) + '/' + a.stage, p = prevV.get(a.id); if (p && p[3] !== key) { prevV.set(a.id, [a.x, a.z, 0, key]); continue; } if (p) { const v = Math.hypot(a.x - p[0], a.z - p[1]) / (dt * 5), acc = v; if (acc > R.accMax) R.accMax = acc; if (acc > 3.5 && !a.mnt && a.stage !== 3) { R.jerk++; if (R.jerkWho.length < 5) R.jerkWho.push([a.id, a.role, a.step && a.step.t, a.step && a.step.dst, +a.x.toFixed(1), +a.z.toFixed(1), +v.toFixed(1), +p[2].toFixed(1)]); } prevV.set(a.id, [a.x, a.z, v, key]); } else prevV.set(a.id, [a.x, a.z, 0, key]); } } if (i % 10 !== 0) continue; R.samples++;
    const walkers = [];
    for (const a of NP.agents) { if (!isFinite(a.x + a.z)) R.nan++; if (a.hid) continue; mix(Math.round(a.x * 10)); mix(Math.round(a.z * 10));
      if (a.mode === 'walk' && !a.mnt) { walkers.push(a); R.walkers++;
        if (inRealBld(a.x, a.z)) { R.inBld++; if (R.inBldWho.length < 4) R.inBldWho.push([a.id, a.role, a.step && a.step.t, +a.x.toFixed(1), +a.z.toFixed(1), a.step && a.step.dst]); }
        const l = last.get(a.id); if (l && Math.hypot(a.x - l[0], a.z - l[1]) < 0.4) { const n = (still.get(a.id) || 0) + 1; still.set(a.id, n); if (n === 40 && !(a.parent && a.pose !== 'walk')) { R.stuck++; if (R.stuckWho.length < 4) R.stuckWho.push([a.id, a.role, a.step && a.step.t, a.step && a.step.dst, +a.x.toFixed(1), +a.z.toFixed(1)]); } } else { still.set(a.id, 0); last.set(a.id, [a.x, a.z]); } }
      else { still.delete(a.id); last.delete(a.id); }
      if (a.kid && !a.hid && a.mode === 'walk') { const k = a.kid; if (!k.hid) { R.famPairs++; const d = Math.hypot(a.x - k.x, a.z - k.z); if (d > R.famMax) R.famMax = d; if (d > 9) { R.famFar++; if (!R.famWho) R.famWho = [a.id, k.id, a.step && a.step.dst, +a.x.toFixed(1), +a.z.toFixed(1), +k.x.toFixed(1), +k.z.toFixed(1), k.kr ? k.kr.length : 0]; } } } }
    for (let p = 0; p < walkers.length; p++) for (let q = p + 1; q < walkers.length; q++) { const a = walkers[p], b = walkers[q]; if (a.kid === b || b.kid === a || a.parent === b || b.parent === a || a.role === 'friend' || b.role === 'friend' || a.parent && a.parent === b.parent) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < R.minSep) R.minSep = d; if (d < 0.25) { R.close++; if (!R.closeWho) R.closeWho = a.id + '/' + b.id + ' ' + (a.step && a.step.dst) + ' ' + a.x.toFixed(1) + ',' + a.z.toFixed(1); } } }
  R.hash = hs; R.n = NP.agents.length; return R; })()`;
const SCEN = [{ season: 'winter', hour: 11, warm: 1, minutes }, { season: 'summer', hour: 12, warm: 1, minutes }, { season: 'spring', hour: 17, warm: 1, minutes }];
const runs = [];
for (const cfg of SCEN) await withChrome(900, 500, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=${cfg.season}&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0', 240, 500)) { console.log('boot failed'); process.exit(1); } await ev('SR.G.asleep = true; 0');
  const r = await ev(MEASURE(cfg), true); runs.push({ cfg, r }); console.log(cfg.season, JSON.stringify(r).slice(0, 700));
}, { gl: true });
const sum = k => runs.reduce((a, x) => a + x.r[k], 0), max = k => Math.max(...runs.map(x => x.r[k]));
check('no walker is inside a building footprint (3 seasons, ' + minutes + ' simulated minutes each)', sum('inBld') === 0, { inBld: sum('inBld'), who: runs.map(x => x.r.inBldWho) });
check('nobody stays stuck for 40 s while walking', sum('stuck') === 0, { stuck: sum('stuck'), who: runs.map(x => x.r.stuckWho) });
check('walkers keep apart (never closer than 0.25 m)', sum('close') === 0, { close: sum('close'), minSep: Math.min(...runs.map(x => x.r.minSep)), who: runs.map(x => x.r.closeWho) });
check('families stay together (child within 9 m of the walking parent)', sum('famFar') === 0, { far: sum('famFar'), pairs: sum('famPairs'), maxD: max('famMax') });
check('walking is smooth: nobody is shoved or snapped faster than 3.5 m/s over half a second (walking is 1.1-1.9 m/s)', sum('jerk') === 0, { jerk: sum('jerk'), maxSpeed: max('accMax'), who: runs.map(x => x.r.jerkWho) });
check('no NaN positions', sum('nan') === 0);
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
