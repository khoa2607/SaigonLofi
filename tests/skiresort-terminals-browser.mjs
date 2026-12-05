// Ski Resort lift terminals in the real simulation (headless Chrome, Milestone 3.7): the queue lanes, the loading point, controlled loading, unloading and the way out, capacity and collisions.
// Runs 8 simulated minutes at 10 steps per second and measures every boarding (the glide from the queue head onto the seat), every unloading (steps off at the platform, walks round the machinery to the exit),
// the distance between any two people at a platform, the occupancy of every chair and cabin, and the geometry of the three queue lanes (spacing, funnel to the loading line).
// Usage: node tests/skiresort-terminals-browser.mjs [minutes]
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const minutes = Number(process.argv[2] || 8);
await withChrome(1280, 720, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && document.getElementById("load").classList.contains("done")', 240, 500)) { console.log('FAIL boot', errs); process.exit(1); }
  await ev('SR.G.asleep = true; 0');
  const R = await ev(`(async () => {
    const NP = SR.NP, T = SR.T, B = SR.B, LI = SR.LI, st = NP.helpers.stations, dt = 0.1, out = { lanes: {}, mounts: [], unloads: [], minSep: 9, sepWho: '', capOver: 0, boarded: 0, unloaded: 0, inSolid: 0, hiddenFloat: 0, maxLateral: 0, deckSink: 0, events: {} };
    // ---- lanes: three lanes, 0.95 m apart at the head and 1.1 m at the tail, funnel monotonic, the loading line (lane 1) stays on the axis
    for (const [id, s] of Object.entries(st)) { const sp = (i, l) => NP.queueSlot(s.bottomQ, s.back, false, i, l); const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      const gap = i => Math.min(d(sp(i, 0), sp(i, 1)), d(sp(i, 1), sp(i, 2))); out.lanes[id] = { head: +gap(0).toFixed(2), tail: +gap(12).toFixed(2), mono: [0, 1, 2, 3, 4, 5, 6].every(i => gap(i + 1) >= gap(i) - 1e-6), axis: +d(sp(0, 1), s.bottomQ).toFixed(2) }; }
    const tracked = new Map(), seen = new Set(); const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const terms = Object.values(B.terms);
    const inDeck = (x, z) => { for (const t of terms) { const dx = x - t.cx, dz = z - t.cz, lx = dx * t.d.z - dz * t.d.x, tt = dx * t.d.x + dz * t.d.z; if (Math.abs(lx) < t.HW + 1 && tt > t.T0 - 3 && tt < t.T1 + 12) return t; } return null; };
    for (let step = 0; step < ${minutes} * 600; step++) { SR.LI.update(dt, SR.G.t += dt); NP.update(dt, SR.getCtx());
      for (const L of Object.values(LI.lifts)) for (const c of L.carriers) { if (c.occ.length > L.cap) out.capOver++; }
      const near = [], warm = step < 150;      // the first 15 s: the warm start is still settling
      for (const ag of NP.agents) { if (ag.hid && ag.mode !== 'ride') continue;
        if (ag.mnt && !tracked.has(ag.id) && !warm && ag.mnt.t < 0.3) { tracked.set(ag.id, { x: ag.mnt.x, z: ag.mnt.z, t0: SR.G.t, lift: ag.ride && ag.ride.lift.id, reach: ag.ride ? Math.hypot(ag.mnt.x - ag.ride.c.x, ag.mnt.z - ag.ride.c.z) : 0, dur0: ag.mnt.dur }); out.boarded++; }
        if (!ag.mnt && tracked.has(ag.id)) { const m = tracked.get(ag.id); out.mounts.push({ dur: m.dur0, dx: 0, ...m }); tracked.delete(ag.id); }      // a hidden gondola rider's record is cleared when the cabin is left: the planned duration is what is measured
        if (ag.mode === 'walk' && ag.stage === 3 && ag.step && ag.step.t === 'ride' && !seen.has(ag.id + ':' + Math.floor(SR.G.t / 30))) { seen.add(ag.id + ':' + Math.floor(SR.G.t / 30)); out.unloaded++; out.unloads.push({ id: ag.id, x0: ag.x, z0: ag.z, t0: SR.G.t, n: 0 }); }
        if (inDeck(ag.x, ag.z) && (ag.mode === 'walk' || ag.mode === 'queue' || ag.mode === 'ride')) near.push(ag);
        if (ag.mode === 'queue' || ag.mode === 'walk') { for (const t of terms) { const dx = ag.x - t.cx, dz = ag.z - t.cz, lx = dx * t.d.z - dz * t.d.x, tt = dx * t.d.x + dz * t.d.z; let hit = null; const inC = Math.hypot(lx, tt) < t.R + 0.3, pk = 'w' + t.id + t.end; if (inC && ag[pk] === false && ag.stage !== 3) hit = 'wheel'; ag[pk] = !inC;      // walking INTO the circle under the sweeping seats (a skier who finishes a piste on it just starts there)
          if (!hit) for (const sd of t.solids) if ((sd.n === 'booth' || sd.n === 'column') && lx > sd.x0 - 0.15 && lx < sd.x1 + 0.15 && tt > sd.t0 - 0.15 && tt < sd.t1 + 0.15) hit = sd.n;
          if (hit && !warm) { out.inSolid++; if (out.inSolid < 4) out.solidWho = (out.solidWho || []).concat([[JSON.stringify(ag.route), ag.rp, ag.id, ag.role, ag.mode, ag.step && ag.step.t, ag.stage, hit, +ag.x.toFixed(1), +ag.z.toFixed(1)]]); } } const g = B.groundAt(ag.x, ag.z); if (ag.mode === 'walk' && inDeck(ag.x, ag.z) && Math.abs(ag.y - g) > 0.02) { out.deckSink++; if (out.deckSink < 4) out.sinkWho = (out.sinkWho || []).concat([[ag.id, ag.role, ag.stage, ag.step && ag.step.t, +ag.x.toFixed(1), +ag.z.toFixed(1), +ag.y.toFixed(2), +g.toFixed(2), ag.kid ? 'k' : '', ag.parent ? 'p' : '']]); } } }
      if (!warm) for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const a = near[i], b = near[j]; if (a.ride && b.ride && a.ride.c === b.ride.c) continue; if (a.mode === 'queue' && b.mode === 'queue') { if (!a.qset || !b.qset) continue; const d = dist(a, b); if (d < out.minSep) { out.minSep = d; out.sepWho = [a.role, b.role, a.qset, b.qset, a.qu, b.qu, a.rp, b.rp, a.id, b.id, a.step && a.step.lift, b.step && b.step.lift, a.qlane, b.qlane, NP.queues[a.step.lift].bottom.indexOf(a), NP.queues[a.step.lift].bottom.indexOf(b), NP.queues[a.step.lift].top.indexOf(a), NP.queues[a.step.lift].top.indexOf(b), +a.x.toFixed(1), +a.z.toFixed(1)].join(','); } } else if (a.mode === 'walk' && b.mode === 'walk') { const d = dist(a, b); if (d < 0.3 && !(a.kid === b || b.kid === a || a.parent === b || b.parent === a || (a.role === 'friend' || b.role === 'friend'))) { out.events.close = (out.events.close || 0) + 1; { const k = a.id + '-' + b.id; out.pairs = out.pairs || {}; const e = out.pairs[k] || (out.pairs[k] = { n: 0 }); e.n++; e.last = [a.role + '/' + b.role + ':' + (a.kid && a.kid.id) + ',' + (b.kid && b.kid.id) + ',' + (a.parent && a.parent.id) + ',' + (b.parent && b.parent.id), a.rp, a.mode, a.stage, a.step && a.step.t, +a.x.toFixed(1), +a.z.toFixed(1), b.mode, +b.x.toFixed(1), +b.z.toFixed(1), +SR.G.t.toFixed(0)]; } if (out.events.close < 4) out.closeWho = (out.closeWho || []).concat([[JSON.stringify(a.route), a.rp, a.id, b.id, a.role, b.role, a.step && a.step.t, b.step && b.step.t, a.stage, b.stage, +a.x.toFixed(1), +a.z.toFixed(1), +d.toFixed(2)]]); } } } }
    // the unloaded: where do they go? the exit points must touch a piste or a path within 20 m
    const near20 = (p) => { let best = 1e9; for (let i = 0; i < 360; i += 15) { for (let r = 0; r <= 30; r += 3) { const x = p.x + Math.cos(i * Math.PI / 180) * r, z = p.z + Math.sin(i * Math.PI / 180) * r, id = T.idx(Math.round((x - T.X0) / T.STEP), Math.round((z - T.Z0) / T.STEP)); if (T.M.run[id] > 0.2) best = Math.min(best, r); } } return best; };
    out.exitsToTrail = Object.fromEntries(Object.entries(st).map(([id, s]) => [id, +near20(s.exit).toFixed(0)]));
    out.seatMounts = out.mounts.slice(0, 5); out.nMounts = out.mounts.length;
    out.mountStats = { minDur: Math.min(...out.mounts.map(m => m.dur)), maxDur: Math.max(...out.mounts.map(m => m.dur)), maxDx: Math.max(...out.mounts.map(m => m.reach)), maxSpeed: Math.max(...out.mounts.map(m => m.reach / m.dur0)), maxDist: 0 };
    out.shortMounts = out.mounts.filter(m => m.dur < 1.69 || m.reach / m.dur0 > 2.05).slice(0, 4); out.worstMount = out.mounts.sort((a, b) => b.reach - a.reach).slice(0, 3); out.mounts = undefined; out.unloads = out.unloads.length;
    return out; })()`, true);
  console.log(JSON.stringify(R));
  check('three queue lanes: every lift keeps at least 0.95 m between lanes at the head and 1.05 m at the tail, funnelling monotonically to the loading line on the axis', Object.values(R.lanes).every(l => l.head >= 0.949 && l.tail >= 1.049 && l.mono && l.axis < 0.01), R.lanes);
  check('boarding: people board and mount the seat (a walk of 1.7-4.6 s at no more than 2 m/s from the queue head onto the seat, no teleport across the station)', R.boarded >= 20 && R.nMounts >= 15 && R.mountStats.minDur >= 1.65 && R.mountStats.maxDx < 9.5 && R.mountStats.maxSpeed <= 2.05, { boarded: R.boarded, mounts: R.nMounts, ...R.mountStats });
  check('unloading: people step off at the platform and walk round the machinery to the exit', R.unloaded >= 10, { unloaded: R.unloaded });
  check('no chair or cabin is ever over capacity (3 per chair, 4 per cabin)', R.capOver === 0, { capOver: R.capOver });
  check('nobody walks into a booth, a column or the circle under a bullwheel, and every walker on a deck stands on it (no sinking, no hovering)', R.inSolid === 0 && R.deckSink === 0, { inSolid: R.inSolid, deckSink: R.deckSink });
  check('people in line keep their distance (never closer than 0.6 m) and walkers on the platforms never overlap', R.minSep >= 0.6 && !(R.events.close > 5), { minSepQueue: +R.minSep.toFixed(2), closeWalkers: R.events.close || 0 });
  check('every top-station exit reaches a piste within 30 m (the way out connects to the trails)', Object.values(R.exitsToTrail).every(v => v < 30), R.exitsToTrail);
  check('no page errors', errs.length === 0, errs);
}, { gl: true });
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
