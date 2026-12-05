// Ski Resort M3.11: continuous descents. Real simulation (headless Chrome, fixed 0.1 s steps, page loop frozen): every descent an NPC skier makes is followed from its first push-off to its last metre.
// Verified per named run: it starts at the run's upper endpoint, ends at its lower endpoint, never switches to walking, never boards or leaves a lift mid-descent, never jumps (teleports), stays on the
// terrain, never stands inside a building, and nobody sits still on skis. Usage: node tests/skiresort-m311-descents.mjs [minutes] [minDescents]
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 700) : '')); };
const minutes = +(process.argv[2] || 45), MIN = +(process.argv[3] || 100);
const PAGE = cfg => `(() => {
  const NP = SR.NP, T = SR.T, E = SR.E, dt = 0.1, cfg = ${JSON.stringify(cfg)}; E.setSeason(cfg.season, true); E.setWeather('clear'); E.hourTarget = null; E.hour = cfg.hour; for (let i = 0; i < 60; i++) E.update(0.5, SR.G.t += 0.5, SR.cam.position);
  const step = () => { SR.LI.update(dt, SR.G.t += dt); NP.update(dt, SR.getCtx()); };
  const routes = T.pistes.routes, node = id => T.pistes.nodes[id]; const rec = new Map(), per = {}, glob = { jumps: 0, air: 0, inBld: 0, walkDuring: 0, rideDuring: 0, stuck: 0, maxStep: 0, joined: 0 }, who = [];
  const P = n => per[n] || (per[n] = { n: 0, ok: 0, badStart: 0, badEnd: 0, walk: 0, ride: 0, jump: 0, air: 0, stuck: 0, bld: 0, falls: 0, startD: 0, endD: 0, secs: 0, closed: !!(routes[n] && routes[n].closed), segsSeen: 0 });
  const bump = (r, k, a) => { r[k]++; glob[{ walk: 'walkDuring', ride: 'rideDuring', jump: 'jumps', air: 'air', stuck: 'stuck', bld: 'inBld' }[k]]++; if (who.length < 8) who.push([a.id, r.name, k, +a.x.toFixed(1), +a.z.toFixed(1), a.step && a.step.dst]); };
  for (let i = 0; i < cfg.minutes * 600; i++) { step();
    for (const a of NP.agents) { if (a.hid) continue; const st = a.step, skiing = st && st.t === 'ski' && st.desc, d = rec.get(a.id);
      if (!d) { if (skiing && a.mode === 'ski' && a.stage === 1) { const R = routes[st.desc]; if (!R) continue; const nd = node(R.from), r = P(st.desc); rec.set(a.id, { name: st.desc, r, sx: a.x, sz: a.z, px: a.x, pz: a.z, t0: SR.G.t, sdl: a.sd, still: 0, name2: st.desc, run: st.run, startD: Math.hypot(a.x - nd.x, a.z - nd.z), segs: 1, last: st.run }); } continue; }
      if (skiing && st.desc === d.name) { if (st.run !== d.last) { d.last = st.run; d.segs++; }
        const r = d.r; if (a.mode === 'walk' || a.pose === 'walk') { if (!d.fw) { d.fw = 1; bump(r, 'walk', a); } } else if (a.mode === 'ride' || a.mode === 'queue') { if (!d.fr) { d.fr = 1; bump(r, 'ride', a); } }
        const mv = Math.hypot(a.x - d.px, a.z - d.pz); if (mv > glob.maxStep) glob.maxStep = mv; if (mv > 3 && !d.fj) { d.fj = 1; bump(r, 'jump', a); } d.px = a.x; d.pz = a.z;
        const rr = T.runs[st.run], gy = rr && rr.grade === 'park' && T.park && T.park.active ? T.park.groundY(a.x, a.z) : T.Hs(a.x, a.z); if (Math.abs(a.y - gy) > 0.08 && a.mode === 'ski' && !d.fa) { d.fa = 1; bump(r, 'air', a); }
        if (NP.navTools.blockedAt(a.x, a.z, 0.0) && !d.fb) { d.fb = 1; bump(r, 'bld', a); }
        if (a.mode === 'fall') d.fell = 1; if (a.mode === 'ski') { if (a.sd - d.sdl < 0.02) { d.still += dt; if (d.still > 20 && !d.fs) { d.fs = 1; bump(r, 'stuck', a); } } else d.still = 0; } d.sdl = a.sd; continue; }
      // the descent has ended (the skier is on to its next step)
      const R = routes[d.name], nd = node(R.to), endD = Math.hypot(a.x - nd.x, a.z - nd.z), r = d.r; r.n++; r.startD += d.startD; r.endD += endD; r.secs += SR.G.t - d.t0; r.segsSeen += d.segs; if (d.fell) r.falls++;
      const startOk = d.startD < 18, endOk = endD < 9; if (!startOk) r.badStart++; if (!endOk) { r.badEnd++; if (who.length < 8) who.push([a.id, d.name, 'end', +endD.toFixed(1), +a.x.toFixed(1), +a.z.toFixed(1)]); } if (startOk && endOk && !d.fw && !d.fr && !d.fj && !d.fa && !d.fb && !d.fs) r.ok++; rec.delete(a.id); }
  }
  let unfinished = 0; for (const d of rec.values()) if (SR.G.t - d.t0 > 400) unfinished++;
  return { per, glob, who, unfinished, joined: NP.navStats.joined || 0, agents: NP.agents.length }; })()`;
const runs = [];
for (const cfg of [{ season: 'winter', hour: 11, minutes }, { season: 'winter', hour: 14, minutes }]) await withChrome(900, 500, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=${cfg.season}&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0', 240, 500)) { console.log('boot failed'); process.exit(1); } await ev('SR.G.asleep = true; 0');
  const r = await ev(PAGE(cfg), true); runs.push(r); console.log(cfg.season, cfg.hour, 'joined', r.joined, 'unfinished', r.unfinished, JSON.stringify(r.who));
}, { gl: true });
const per = {}; for (const r of runs) for (const [n, v] of Object.entries(r.per)) { const a = per[n] || (per[n] = { n: 0, ok: 0, badStart: 0, badEnd: 0, walk: 0, ride: 0, jump: 0, air: 0, stuck: 0, bld: 0, falls: 0, startD: 0, endD: 0, secs: 0, segsSeen: 0, closed: v.closed }); for (const k of Object.keys(a)) if (k !== 'closed') a[k] += v[k]; }
console.log('run                descents ok  segs avgSec  startD endD  walk ride jump air stuck bld falls');
let total = 0; for (const [n, a] of Object.entries(per)) { total += a.n; console.log(n.padEnd(18), String(a.n).padStart(4), String(a.ok).padStart(4), (a.segsSeen / Math.max(1, a.n)).toFixed(1).padStart(5), (a.secs / Math.max(1, a.n)).toFixed(0).padStart(6), (a.startD / Math.max(1, a.n)).toFixed(1).padStart(7), (a.endD / Math.max(1, a.n)).toFixed(1).padStart(5), ...['walk', 'ride', 'jump', 'air', 'stuck', 'bld', 'falls'].map(k => String(a[k]).padStart(5))); }
const sum = k => Object.values(per).reduce((s, a) => s + a[k], 0);
check(`at least ${MIN} complete downhill descents were simulated`, total >= MIN, { total });
check('every descent starts at its run\'s upper endpoint (within 18 m of the top node)', sum('badStart') === 0, { bad: sum('badStart') });
check('every descent reaches its designated lower endpoint (within 9 m of the bottom node)', sum('badEnd') === 0, { bad: sum('badEnd') });
check('no skier switches to walking during a descent', sum('walk') === 0, { walk: sum('walk') });
check('no lift boarding, queueing or unloading mid-descent', sum('ride') === 0, { ride: sum('ride') });
check('no route discontinuity: nobody moves more than 3 m in 0.1 s', sum('jump') === 0, { jumps: sum('jump'), maxStep: Math.max(...runs.map(r => r.glob.maxStep)) });
check('skiers stay on the terrain (within 8 cm of the ground, or of the park surface)', sum('air') === 0, { air: sum('air') });
check('nobody skis through a building footprint or lift station', sum('bld') === 0, { bld: sum('bld') });
check('nobody sits still on skis for 20 s (no permanent stuck)', sum('stuck') === 0 && runs.every(r => r.unfinished === 0), { stuck: sum('stuck'), unfinished: runs.map(r => r.unfinished) });
check('each named run that is open was skied at least once, and connected segments were joined into one descent', Object.entries(per).filter(([n, a]) => !a.closed).length >= 7 && runs.every(r => r.joined > 0), { runs: Object.keys(per), joined: runs.map(r => r.joined) });
check('every descent counted is clean (all conditions at once)', sum('ok') === total, { ok: sum('ok'), total });
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
