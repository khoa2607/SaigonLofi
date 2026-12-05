// Ski Resort M3.12 completion: simultaneous activity counts over a simulated observation (fixed 0.1 s steps, page loop frozen).
// Counts agents doing each activity AT THE SAME TIME (never unique agents). Usage: node tests/skiresort-m312-density.mjs [minutes] [--diag]
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 700) : '')); };
const minutes = +(process.argv[2] || 10), DIAG = process.argv.includes('--diag');
const PAGE = cfg => `(() => {
  const NP = SR.NP, E = SR.E, dt = 0.1, cfg = ${JSON.stringify(cfg)}; E.setSeason(cfg.season, true); E.setWeather('clear'); E.hourTarget = null; E.hour = cfg.hour; for (let i = 0; i < 60; i++) E.update(0.5, SR.G.t += 0.5);
  const step = () => { SR.LI.update(dt, SR.G.t += dt); NP.update(dt, SR.getCtx()); };
  const warm = cfg.warm * 600, N = cfg.minutes * 600, S = { n: 0, sum: {}, max: {}, min: {}, series: [], minSep: 1e9, dupBoard: 0, overlap: 0, lanesUsed: new Set(), spotsUsed: new Set(), laneMismatch: 0, circ: {}, stage: { queue: 0, ride: 0, down: 0, bottom: 0 }, bikeLen: 0 };
  const cnt = () => { const o = { bike: 0, bikeAll: 0, ski: 0, sup: 0, kayak: 0, fish: 0, bikeQueue: 0, bikeLift: 0 };
    for (const a of NP.agents) { if (a.hid) continue; if (a.mode === 'bike') o.bike++; if (a.gear === 'bike' && a.mode !== 'inside') o.bikeAll++; if (a.gear === 'bike' && a.mode === 'queue') o.bikeQueue++; if (a.gear === 'bike' && a.mode === 'ride') o.bikeLift++;
      if (a.mode === 'ski') o.ski++; if (a.mode === 'water' && a.lk) o[a.lk.kind]++; if (a.mode === 'fish') o.fish++; } return o; };
  for (let i = 0; i < warm; i++) step();
  const claimed = new Map();
  for (let i = 0; i < N; i++) { step();
    if (i % 10 === 0) { const o = cnt(); S.n++; for (const k in o) { S.sum[k] = (S.sum[k] || 0) + o[k]; if (k === 'sup' && o.sup >= 4 && o.sup <= 10) S.supOK = (S.supOK || 0) + 1; S.max[k] = Math.max(S.max[k] || 0, o[k]); S.min[k] = Math.min(S.min[k] === undefined ? 1e9 : S.min[k], o[k]); }
      if (i % 600 === 0) S.series.push(o);
      const w = NP.agents.filter(a => !a.hid && a.mode === 'water' && a.lk); for (let p = 0; p < w.length; p++) for (let q = p + 1; q < w.length; q++) { const d = Math.hypot(w[p].x - w[q].x, w[p].z - w[q].z); if (d < S.minSep) S.minSep = d; if (d < 1.0) { S.overlap++; if ((S.oi = S.oi || []).length < 6) S.oi.push([+d.toFixed(2), +w[p].lk.k.toFixed(2), +w[q].lk.k.toFixed(2), w[p].lk.slot, w[q].lk.slot, w[p].t > 0 ? 'in' : 'out']); } }
      for (const a of w) { S.lanesUsed.add(a.lk.slot); if (NP.lake.slots[a.lk.slot] !== a.id) S.laneMismatch++; }
      const ids = new Set(); for (const a of w) { if (ids.has(a.lk.slot)) S.dupBoard++; ids.add(a.lk.slot); }
      for (const a of NP.agents) if (a.mode === 'fish' && a.spot) S.spotsUsed.add(a.spot.id);
      for (const a of NP.agents) if (a.mode === 'bike' && a.step && a.step.desc) S.circ[a.step.desc] = (S.circ[a.step.desc] || 0) + 1; } }
  // stranded reservations: a slot or spot whose owner is not actually using it
  let stranded = 0; NP.lake.slots.forEach((id, k) => { if (id !== null) { const a = NP.byId[id]; if (!a || !a.lk || a.lk.slot !== k) stranded++; } }); NP.lake.spots.forEach(s => { if (s.user !== null) { const a = NP.byId[s.user]; if (!a || a.spot !== s) stranded++; } });
  const avg = {}; for (const k in S.sum) avg[k] = +(S.sum[k] / S.n).toFixed(2);
  return { supOK: (S.supOK || 0) / S.n, oi: S.oi, avg, max: S.max, min: S.min, series: S.series, minSep: S.minSep, overlap: S.overlap, dupBoard: S.dupBoard, laneMismatch: S.laneMismatch, lanes: [...S.lanesUsed].length, nLanes: NP.lake.slots.length, spots: [...S.spotsUsed].length, nSpots: NP.lake.spots.length, circ: S.circ, stranded, agents: NP.agents.length, visible: NP.agents.filter(a => !a.hid).length, modes: Object.fromEntries(Object.keys(NP.CIRC).map(n => [n, NP.act.mode(n)])) }; })()`;
const cfgs = (process.env.ONLY ? [{ season: process.env.ONLY, hour: 12 }] : [{ season: 'spring', hour: 12 }, { season: 'summer', hour: 12 }, { season: 'summer', hour: 15 }, { season: 'fall', hour: 12 }, { season: 'winter', hour: 12 }]).map(c => ({ ...c, minutes, warm: 4 }));
const R = {};
for (const cfg of cfgs) await withChrome(900, 500, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=${cfg.season}&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0', 240, 500)) { console.log('boot failed'); process.exit(1); } await ev('SR.G.asleep = true; 0');
  const r = await ev(PAGE(cfg), true); R[cfg.season + cfg.hour] = r; console.log('\n==', cfg.season, cfg.hour + 'h', JSON.stringify({ avg: r.avg, max: r.max, min: r.min }), '\n   lanes', r.lanes + '/' + r.nLanes, 'spots', r.spots + '/' + r.nSpots, 'minSep', +r.minSep.toFixed(2), 'overlap', r.overlap, JSON.stringify(r.oi), 'dupBoard', r.dupBoard, 'mismatch', r.laneMismatch, 'stranded', r.stranded, 'visible', r.visible + '/' + r.agents, '\n   circuits', JSON.stringify(r.circ), 'modes', JSON.stringify(r.modes));
  if (DIAG) console.log('   series', JSON.stringify(r.series));
}, { gl: true });
if (DIAG) process.exit(0);
const sp = R.spring12, su = R.summer12, su2 = R.summer15, fa = R.fall12, wi = R.winter12;
const circUsed = r => Object.keys(r.circ).filter(n => r.circ[n] > 0).length, bikeCircs = r => Object.entries(r.modes).filter(([, m]) => m === 'bike').length;
check('spring: skiers and mountain bikers are on the mountain at the same time (>=4 each on average)', sp.avg.ski >= 4 && sp.avg.bike >= 4, { ski: sp.avg.ski, bike: sp.avg.bike });
for (const [k, r] of [['summer 12h', su], ['summer 15h', su2], ['fall', fa]]) { check(k + ': a meaningful number of mountain bikers is riding at any moment (average >=8, never fewer than 4)', r.avg.bike >= 8 && r.min.bike >= 4, { avg: r.avg.bike, min: r.min.bike, max: r.max.bike });
  check(k + ': riders are spread over several circuits (at least 3, or all of a smaller bike set)', circUsed(r) >= Math.min(3, bikeCircs(r)) && circUsed(r) >= 3, { used: circUsed(r), bikeCircuits: bikeCircs(r), circ: r.circ }); }
for (const [k, r] of [['spring', sp], ['summer 12h', su], ['summer 15h', su2]]) { check(k + ': 5-10 paddle boarders are on the lake at the same time (10-minute average 5-10, 4-10 for at least 70 % of the time, never more than 10)', r.avg.sup >= 5 && r.avg.sup <= 10 && r.supOK >= 0.7 && r.max.sup <= 10, { avg: r.avg.sup, min: r.min.sup, max: r.max.sup, share4to10: +r.supOK.toFixed(2) });
  check(k + ': kayaks and anglers are present too (average >=1 kayak, >=1 angler)', r.avg.kayak >= 1 && r.avg.fish >= 1, { kayak: r.avg.kayak, fish: r.avg.fish });
  check(k + ': paddling lanes are reserved while occupied, never shared, no overlap, nothing stranded', r.dupBoard === 0 && r.laneMismatch === 0 && r.overlap === 0 && r.stranded === 0 && r.minSep >= 1.0, { minSep: r.minSep, stranded: r.stranded });
  check(k + ': boarders are spread over the lake (at least 6 distinct lanes used)', r.lanes >= 6, { lanes: r.lanes }); }
check('fall: fishing and biking, no paddle boards or kayaks', fa.max.sup === 0 && fa.max.kayak === 0 && fa.avg.fish >= 1 && fa.avg.bike >= 8, { fish: fa.avg.fish });
check('winter: no bikes, no lake activity, skiing as before', wi.max.bike === 0 && wi.max.sup === 0 && wi.max.kayak === 0 && wi.max.fish === 0 && wi.avg.ski > 10, { ski: wi.avg.ski });
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
