// Ski Resort lift queues in the real simulation (headless Chrome): skiers in a queue keep their lanes, never cross or touch another skier's skis,
// stay on the snow with their skis flat, and the line advances without stepping. Also writes review screenshots when --out=DIR is given.
// Usage: node tests/skiresort-queue.mjs [--out=DIR] [--minutes=40]
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait } from './cdp.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(a => a.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const out = opt('out', null); if (out) fs.mkdirSync(out, { recursive: true });
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
await withChrome(1366, 800, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 500)); });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && document.getElementById("load").classList.contains("done")', 240, 500)) { console.log('FAIL boot', errs); process.exit(1); }
  await ev('SR.G.asleep = true; for (const id of ["hud","dock","lang","eras","info","status","ticker","hint"]) { const e = document.getElementById(id); if (e) e.style.visibility = "hidden"; }');
  // run the simulation until a queue of at least 5 builds up (or the time budget ends); remember the lift and the moment
  const r = await ev(`(async () => {
    const C = await import('/skiresort/sr-chars.js'), A = await import('/skiresort/sr-anim.js'), NP = SR.NP, T = SR.T, THREE = SR.THREE; window.__C = C; window.__A = A;
    const dt = 0.1, maxSteps = ${Number(opt('minutes', 40)) * 600}; let best = { n: 0 }, steps = 0, found = null;
    const queues = () => { const q = []; for (const [id, Q] of Object.entries(NP.queues)) for (const k of ['bottom', 'top']) q.push({ id, k, list: Q[k] }); return q; };
    for (; steps < maxSteps; steps++) { SR.LI.update(dt, SR.G.t += dt); NP.update(dt, SR.getCtx()); if (steps % 10 === 0) for (const q of queues()) if (q.list.length > best.n) best = { n: q.list.length, id: q.id, k: q.k }; if (best.n >= 5) { found = steps; break; } }
    return { found, steps, best, minutes: steps * dt / 60 };
  })()`, true);
  console.log('queue found:', JSON.stringify(r));
  check('a lift queue of at least 5 skiers forms in the simulation', r.best.n >= 5, r);
  // regression: no queue place (48 places x 2 lanes at the bottom queue, 16 at the top queue of every lift) lies inside a building footprint or on steep
  // ground, and no queued skier is ever inside a building (footprint + 0.5 m) or under a roof
  const geo = await ev(`(() => { const NP = SR.NP, T = SR.T, bad = [], st = NP.helpers.stations; let n = 0;
    const slot = (anc, bk, i, lane) => ({ x: anc.x + bk.x * i * 1.05 - bk.z * (lane * 0.7 - 0.35), z: anc.z + bk.z * i * 1.05 + bk.x * (lane * 0.7 - 0.35) });
    for (const [id, s] of Object.entries(st)) for (const [k, anc, bk] of [['bottom', s.bottomQ, s.back], ['top', s.topQ, { x: -s.backDown.x, z: -s.backDown.z }]]) for (let i = 0; i < (k === 'top' ? 16 : 48); i++) for (const lane of [0, 1]) { const p = slot(anc, bk, i, lane); n++; if (NP.inBuilding(p.x, p.z, 0.8) || (k === 'bottom' && T.normalAt(p.x, p.z).y < 0.85)) bad.push(id + '.' + k + '#' + i); }
    return { places: n, bad: bad.slice(0, 12), nbad: bad.length }; })()`);
  check('queue layout: every queue place of every lift (48 at the bottom, 16 at the top) lies clear of all building footprints (0.8 m margin); bottom queues also of steep ground', geo.nbad === 0, geo);
  // measure: for the next 3 simulated minutes (30 fps) compare every queued skier's skis with every other's
  const m = await ev(`(async () => {
    const C = window.__C, A = window.__A, NP = SR.NP, T = SR.T, THREE = SR.THREE, dt = 1 / 30, nrm = { x: 0, y: 1, z: 0 };
    const seg = (m, s0, s1) => [new THREE.Vector3(0, 0, s0).applyMatrix4(m), new THREE.Vector3(0, 0, s1).applyMatrix4(m)];
    const dist2 = (p1, q1, p2, q2) => { const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b; let s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0, t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); } return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t)); };
    let walkIn = 0, maxDepth = 0, inB = 0, roof = 0, frames = 0, minGap = 9, overlaps = 0, maxQ = 0, skiers = 0, feetMax = 0, belowSnow = 0, laneSwaps = 0; const lastLane = new Map(), n = new THREE.Vector3();
    for (let step = 0; step < 3 * 60 * 30; step++) {
      SR.LI.update(dt, SR.G.t += dt); NP.update(dt, SR.getCtx());
      if (step % 2) continue; frames++; const sk = [], seen = new Set();
      for (const ag of NP.agents) if (!ag.hid && NP.inBuilding(ag.x, ag.z, 0.5)) { if (ag.mode === 'queue') inB++; else if (ag.mode === 'walk' && ag.step && ag.step.t === 'ride' && ag.stage === 0) walkIn++; }     // in line: never inside a building (a walker on its way to a lift can still cut a corner: the walking network has no obstacle avoidance anywhere in the resort)
      for (const ag of NP.agents) { if (ag.mode !== 'queue' || ag.gear !== 'ski' || ag.hid) continue; if (ag.anim.px !== ag.anim.px) ag.anim.px = ag.x, ag.anim.pz = ag.z;
        const nn = T.normalAt(ag.x, ag.z, {}); const P = A.poseFromAgent(ag, dt * 2, nn); C.computePose(P); if (!C.POSE.skiOn) continue; skiers++; if (P.feet && ag.anim.w < 0.01) feetMax = Math.max(feetMax, Math.abs(P.feet[0]), Math.abs(P.feet[1]));
        n.set(nn.x, nn.y, nn.z); for (let s = 0; s < 2; s++) { const sc = ag.scale * 1.08; for (const [x, z] of [[-0.055, -0.67], [0.055, -0.67], [-0.055, 0.88], [0.055, 0.88]]) { const m = z < 0 ? C.POSE.skiB[s] : C.POSE.ski[s], p = new THREE.Vector3(x, 0, z).applyMatrix4(m), g = T.Hs(p.x, p.z); if (p.y < g - 0.2) belowSnow++; maxDepth = Math.max(maxDepth, g - p.y); } }
        sk.push({ id: ag.id, lane: ag.qlane, s: [0, 1].map(s => [new THREE.Vector3(0, 0, -0.67).applyMatrix4(C.POSE.skiB[s]), new THREE.Vector3(0, 0, 0.88).applyMatrix4(C.POSE.ski[s])]) }); seen.add(ag.id); if (lastLane.has(ag.id) && lastLane.get(ag.id) !== ag.qlane) laneSwaps++; lastLane.set(ag.id, ag.qlane); }
      for (const id of [...lastLane.keys()]) if (!seen.has(id)) lastLane.delete(id);
      maxQ = Math.max(maxQ, sk.length);
      for (let i = 0; i < sk.length; i++) for (let j = i + 1; j < sk.length; j++) { if (Math.hypot(sk[i].s[0][0].x - sk[j].s[0][0].x, sk[i].s[0][0].z - sk[j].s[0][0].z) > 4) continue; for (const a of sk[i].s) for (const b of sk[j].s) { const d = dist2(a[0], a[1], b[0], b[1]); minGap = Math.min(minGap, d); if (d < 0.1) overlaps++; } }
    }
    return { walkIn, maxDepth: +maxDepth.toFixed(3), inB, frames, skierFrames: skiers, maxQ, minGap: +minGap.toFixed(3), overlaps, feetMax: +feetMax.toFixed(4), belowSnow, laneSwaps };
  })()`, true);
  console.log('queue measurement:', JSON.stringify(m));
  check('queue: skis of different skiers never overlap (min clearance > 10 cm) over 3 simulated minutes', m.overlaps === 0 && m.skierFrames > 200, m);
  check('queue: no character in a queue (once it has reached the line) is ever inside a building footprint (0.5 m margin) over 3 simulated minutes', m.inB === 0, { inB: m.inB, info_walkersCuttingCornersOnTheWayToALift_frames: m.walkIn });
  check('queue: a skier keeps one lane for the whole wait (lines advance straight)', m.laneSwaps === 0, { laneSwaps: m.laneSwaps });
  check('queue: queued skiers do not step (soles stay put) and their skis stay on the snow', m.feetMax < 0.01 && m.belowSnow === 0, { feetMax: m.feetMax, belowSnow: m.belowSnow });
  if (out) {  // screenshots of the longest queue seen now
    const shot = async (name, V) => { await ev(`(() => { const o = SR.OC, V = ${JSON.stringify(V)}; V.ty = SR.T.Hs(V.tx, V.tz) + 1.5; o.t = { ...V }; o.c = { ...V }; o.fly = null; o.follow = null; for (let i = 0; i < 3; i++) { o.update(0.016); SR.E.update(0.016, SR.G.t, new SR.THREE.Vector3(o.c.tx, o.c.ty, o.c.tz)); } SR.NP.lodForce = 'near'; for (let i = 0; i < 3; i++) SR.NP.render(1 / 60, SR.cam.position); SR.renderer.render(SR.scene, SR.cam); })()`); await wait(200); const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(s.data, 'base64')); };
    const spot = await ev(`(() => { let best = null; for (const [id, Q] of Object.entries(SR.NP.queues)) for (const k of ['bottom', 'top']) { const l = Q[k].filter(a => a.mode === 'queue' && a.qset); if (l.length >= 3 && (!best || l.length > best.n)) { const h = l.slice(0, 7); best = { n: l.length, x: h.reduce((s, a) => s + a.x, 0) / h.length, z: h.reduce((s, a) => s + a.z, 0) / h.length, yaw: h[0].yaw }; } } return best; })()`);
    console.log('queue shot at', JSON.stringify(spot)); if (spot) { await shot('queue-top', { yaw: spot.yaw + Math.PI, pitch: 1.1, dist: 13, tx: spot.x, tz: spot.z }); await shot('queue-close', { yaw: spot.yaw + Math.PI + 0.7, pitch: 0.3, dist: 10, tx: spot.x, tz: spot.z }); await shot('queue-mid', { yaw: spot.yaw + Math.PI + 0.5, pitch: 0.38, dist: 20, tx: spot.x, tz: spot.z }); } }
  check('no page errors', errs.length === 0, errs);
}, { gl: true });
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
