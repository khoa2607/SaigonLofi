// Ski Resort M3.12: the real simulation in headless Chrome (fixed 0.1 s steps, page loop frozen). Mountain-bike descents are followed from push-off to the last metre on every bikeable run, in
// summer, fall and spring (spring is mixed: skiers on the snow and bikers on the bare lower mountain at once), and lift compatibility is checked at every boarding.
// Usage: node tests/skiresort-m312-world.mjs [minutes] [minDescents]
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 900) : '')); };
const minutes = +(process.argv[2] || 30), MIN = +(process.argv[3] || 100);
const PAGE = cfg => `(() => {
  const NP = SR.NP, T = SR.T, E = SR.E, dt = 0.1, cfg = ${JSON.stringify(cfg)}; E.setSeason(cfg.season, true); E.setWeather('clear'); E.hourTarget = null; E.hour = cfg.hour; for (let i = 0; i < 60; i++) E.update(0.5, SR.G.t += 0.5, SR.cam.p ? SR.cam.p : undefined);
  const ctx = () => { const c = SR.getCtx(); if (cfg.snowLine !== undefined) c.snowLine = cfg.snowLine; return c; };
  const step = () => { SR.LI.update(dt, SR.G.t += dt); NP.update(dt, ctx()); };
  const routes = T.pistes.routes, node = id => T.pistes.nodes[id];
  const per = {}, rec = new Map(), glob = { jumps: 0, air: 0, inBld: 0, walk: 0, ride: 0, stuck: 0, maxStep: 0, wrongDesc: 0, wrongLift: 0, dupGear: 0, skiOnBare: 0, bikeOnSnow: 0, bikeLiftRides: 0, skiLiftRides: 0, maxSkiing: 0, maxBiking: 0, both: 0, runs: {}, water: {}, fish: 0, hike: 0 }, who = [], rideSeen = new Map();
  const P = n => per[n] || (per[n] = { n: 0, ok: 0, bad: 0, secs: 0, segs: 0, falls: 0 });
  const note = (...a) => { if (who.length < 10) who.push(a); };
  const endOf = (name) => { const R = routes[name]; if (R) { const nd = node(R.to); return [nd.x, nd.z]; } const C = NP.CIRC[name], s = C.segs || routes[C.route].segs, r = T.runs[s[s.length - 1]], q = r.path.at(r.path.len); return [q.x, q.z]; };
  const startOf = (name) => { const R = routes[name]; if (R) { const nd = node(R.from); return [nd.x, nd.z]; } const C = NP.CIRC[name], s = C.segs || routes[C.route].segs, r = T.runs[s[0]], q = r.path.at(0); return [q.x, q.z]; };
  let both = 0; const T0 = SR.G.t, ign = new Map();
  for (let i = 0; i < cfg.minutes * 600; i++) { step(); let sk = 0, bk = 0;
    for (const a of NP.agents) { if (a.hid) continue; const st = a.step; if (a.mode === 'ski') sk++; if (a.mode === 'bike') bk++;
      if (st && st.t === 'ride' && st.dir !== 'down' && a.mode === 'ride' && rideSeen.get(a.id) !== st) { rideSeen.set(a.id, st); const lm = NP.act.liftModes(st.lift), judge = cfg.snowLine === undefined;   /* the snow-free override swaps the snow away at t=0, so skiers already on their way (planned under the real snow) finish their plans: only the real-snow configurations are judged */
        if (a.gear === 'bike') { glob.bikeLiftRides++; if (judge && !lm.bike && cfg.season !== 'winter') { glob.wrongLift++; note(a.id, 'bike on lift', st.lift, JSON.stringify(lm)); } }
        else if ((a.gear === 'ski' || a.gear === 'board') && cfg.season !== 'winter') { glob.skiLiftRides++; if (judge && !lm.ski) { glob.wrongLift++; note(a.id, 'ski on lift', st.lift, JSON.stringify(lm)); } } }
      const biking = st && st.t === 'ski' && st.bike, d = rec.get(a.id);
      if (!d) { if (biking && a.mode === 'bike' && (SR.G.t - T0 < 30 && a.sd > 5 || ign.get(a.id) === st)) { ign.set(a.id, st); continue; }   /* already part-way down at the start of the observation (the world is warm-started with people on the mountain): not a descent that can be followed from push-off */
        if (biking && a.mode === 'bike') { const s0 = startOf(st.desc), r = P(st.desc); const startD = Math.hypot(a.x - s0[0], a.z - s0[1]); rec.set(a.id, { name: st.desc, r, px: a.x, pz: a.z, t0: SR.G.t, sdl: a.sd, still: 0, segs: 1, last: st.run, startD, bad: false }); glob.runs[st.run] = (glob.runs[st.run] || 0) + 1;
          if (cfg.snowLine === undefined && NP.act.mode(st.desc) !== 'bike') { glob.wrongDesc++; note(a.id, 'bike on', st.desc, NP.act.mode(st.desc)); } if (a.gear !== 'bike') glob.dupGear++; } continue; }
      if (biking && st.desc === d.name) { if (st.run !== d.last) { d.last = st.run; d.segs++; glob.runs[st.run] = (glob.runs[st.run] || 0) + 1; }
        if (a.mode === 'walk' || a.pose === 'walk') { if (!d.fw) { d.fw = 1; glob.walk++; d.bad = true; note(a.id, 'walk', d.name); } } else if (a.mode === 'ride' || a.mode === 'queue') { if (!d.fr) { d.fr = 1; glob.ride++; d.bad = true; note(a.id, 'ride', d.name); } }
        const mv = Math.hypot(a.x - d.px, a.z - d.pz); if (mv > glob.maxStep) glob.maxStep = mv; if (mv > 3 && !d.fj) { d.fj = 1; glob.jumps++; d.bad = true; note(a.id, 'jump', d.name, +mv.toFixed(1)); } d.px = a.x; d.pz = a.z;
        const gy = T.Hs(a.x, a.z); if (Math.abs(a.y - gy) > 0.08 && a.mode === 'bike' && !d.fa) { d.fa = 1; glob.air++; d.bad = true; note(a.id, 'air', d.name, +(a.y - gy).toFixed(2)); }
        if (NP.navTools.blockedAt(a.x, a.z, 0.0) && !d.fb) { d.fb = 1; glob.inBld++; d.bad = true; note(a.id, 'bld', d.name); }
        if (a.mode === 'fall') d.fell = 1; if (a.mode === 'bike') { if (a.sd - d.sdl < 0.02) { d.still += dt; if (d.still > 20 && !d.fs) { d.fs = 1; glob.stuck++; d.bad = true; note(a.id, 'stuck', d.name); } } else d.still = 0; } d.sdl = a.sd; continue; }
      const e = endOf(d.name), endD = Math.hypot(a.x - e[0], a.z - e[1]), r = d.r; r.n++; r.secs += SR.G.t - d.t0; r.segs += d.segs; if (d.fell) r.falls++;
      const ok = !d.bad && d.startD < 18 && endD < 9; if (d.startD >= 18) note(a.id, 'start', d.name, +d.startD.toFixed(1)); if (endD >= 9) note(a.id, 'end', d.name, +endD.toFixed(1)); if (ok) r.ok++; else r.bad++; rec.delete(a.id); }
    if (sk > glob.maxSkiing) glob.maxSkiing = sk; if (bk > glob.maxBiking) glob.maxBiking = bk; if (sk > 0 && bk > 0) both++;
    if (i % 50 === 0) { const seen = new Set(); for (const a of NP.agents) { if (a.hid || a.mode === 'ride' || a.mode === 'queue' || !a.gear || a.gear === 'none') continue; const k = a.gear; if (k === 'bike' && !(a.mode === 'bike' || a.mode === 'walk' || a.mode === 'idle' || a.mode === 'stand')) continue;
        if (a.mode === 'water') glob.water[a.gear] = (glob.water[a.gear] || 0) + 1; if (a.mode === 'fish') glob.fish++; } } }
  glob.both = both; let unfinished = 0; for (const d of rec.values()) if (SR.G.t - d.t0 > 400) unfinished++;
  const modes = {}; for (const n of Object.keys(NP.CIRC)) modes[n] = NP.act.mode(n);
  glob.skiable = Object.keys(T.runs).filter(k => !T.runs[k].closed);
  return { per, glob, who, unfinished, modes, agents: NP.agents.length }; })()`;
const configs = [{ season: 'summer', hour: 11, minutes, snowLine: 200, tag: 'summer, snow-free override (all 11 runs)' }, { season: 'summer', hour: 14, minutes: Math.ceil(minutes * 0.6), tag: 'summer (real snow line)' },
  { season: 'fall', hour: 13, minutes: Math.ceil(minutes * 0.6), tag: 'fall (real snow line)' }, { season: 'spring', hour: 12, minutes: Math.ceil(minutes * 0.8), tag: 'spring (mixed)' }, { season: 'winter', hour: 11, minutes: 10, tag: 'winter' }];
const results = [];
for (const cfg of configs) await withChrome(900, 500, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=${cfg.season}&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0', 240, 500)) { console.log('boot failed'); process.exit(1); } await ev('SR.G.asleep = true; 0');
  const r = await ev(PAGE(cfg), true); r.cfg = cfg; results.push(r); console.log('\n==', cfg.tag, 'modes', JSON.stringify(r.modes), 'unfinished', r.unfinished, JSON.stringify(r.who));
  console.log('run                descents ok  segs avgSec falls'); let tot = 0; for (const [n, a] of Object.entries(r.per)) { tot += a.n; console.log(n.padEnd(18), String(a.n).padStart(4), String(a.ok).padStart(4), (a.segs / Math.max(1, a.n)).toFixed(1).padStart(5), (a.secs / Math.max(1, a.n)).toFixed(0).padStart(6), String(a.falls).padStart(3)); }
  console.log('total bike descents', tot, JSON.stringify(r.glob));
}, { gl: true });
const R = tag => results.find(r => r.cfg.tag.startsWith(tag)), sumPer = (r, k) => Object.values(r.per).reduce((s, a) => s + a[k], 0), G = k => results.reduce((s, r) => s + r.glob[k], 0);
const bikeCfgs = results.filter(r => r.cfg.season !== 'winter'); const allPer = {}; for (const r of bikeCfgs) for (const [n, a] of Object.entries(r.per)) { const t = allPer[n] || (allPer[n] = { n: 0, ok: 0 }); t.n += a.n; t.ok += a.ok; }
const total = Object.values(allPer).reduce((s, a) => s + a.n, 0), okAll = Object.values(allPer).reduce((s, a) => s + a.ok, 0);
console.log('\nPER ROUTE (all bike configs):'); for (const [n, a] of Object.entries(allPer)) console.log(' ', n.padEnd(14), a.n, 'descents,', a.ok, 'clean');
check(`at least ${MIN} complete bike descents were simulated`, total >= MIN, { total });
{ const so = R('summer, snow-free'), want = so.glob.skiable.filter(k => k !== 'tube'), got = so.glob.runs; console.log('BIKE DESCENT SEGMENTS (snow-free):', JSON.stringify(got)); check(`every one of the ${want.length} skiable ski-run segments (the tube lane is for tubes only) was biked end to end at least once (snow-free configuration)`, want.length >= 11 && want.every(k => got[k] > 0), { skiable: want, missing: want.filter(k => !got[k]) }); }
check('every bike descent is clean: starts at the top, reaches the designated bottom, no walking, no lift, no jump, on the ground, off buildings, never stuck', okAll === total, { ok: okAll, total });
check('no biker walks, boards a lift or queues mid-descent', G('walk') === 0 && G('ride') === 0, { walk: G('walk'), ride: G('ride') });
check('no teleports (nobody moves more than 3 m in 0.1 s)', G('jumps') === 0, { maxStep: Math.max(...results.map(r => r.glob.maxStep)) });
check('bikers stay on the terrain and out of buildings', G('air') === 0 && G('inBld') === 0, { air: G('air'), bld: G('inBld') });
check('nobody sits still on a bike for 20 s and no descent is left unfinished', G('stuck') === 0 && results.every(r => r.unfinished === 0), { unfinished: results.map(r => r.unfinished) });
check('with the real snow line, a bike descent only starts on a circuit that is a bike circuit (never on snow)', G('wrongDesc') === 0, { wrong: G('wrongDesc') });
check('lift compatibility: bikers only board lifts a bike circuit uses, skiers only lifts a ski circuit uses', G('wrongLift') === 0, { bikeRides: G('bikeLiftRides'), skiRides: G('skiLiftRides'), wrong: G('wrongLift') });
check('every biker carries bike gear (no duplicate / wrong gear)', G('dupGear') === 0);
const sp = R('spring'); check('spring is mixed: skiers and bikers are on the mountain at the same time', sp.glob.both > 0 && sp.glob.maxSkiing > 0 && sp.glob.maxBiking > 0, { ski: sp.glob.maxSkiing, bike: sp.glob.maxBiking, ticks: sp.glob.both, modes: sp.modes });
const su = R('summer (real'), fa = R('fall'); check('summer and fall: bikers ride the bare runs, and only the snowfields (circuit upper) may be skied', su.glob.maxBiking > 0 && fa.glob.maxBiking > 0 && [su, fa].every(r => Object.entries(r.modes).every(([n, m]) => m !== 'ski' || n === 'upper' || n === 'summit' || n === 'eagle')), { su: [su.glob.maxSkiing, su.glob.maxBiking, su.modes], fa: [fa.glob.maxSkiing, fa.glob.maxBiking, fa.modes] });
const wi = R('winter'); check('winter is unchanged: skiers ski every run, nobody bikes', wi.glob.maxBiking === 0 && wi.glob.maxSkiing > 0 && Object.values(wi.modes).filter(m => m === 'bike').length === 0, { ski: wi.glob.maxSkiing, modes: wi.modes });
console.log('\nlake agents seen (mode water by gear / fishing samples) per config:'); for (const r of results) console.log(' ', r.cfg.tag, JSON.stringify(r.glob.water), 'fish', r.glob.fish);
check('fall and winter: nobody paddles', ['fall', 'winter'].every(s => results.filter(r => r.cfg.season === s).every(r => Object.keys(r.glob.water).length === 0)));
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
