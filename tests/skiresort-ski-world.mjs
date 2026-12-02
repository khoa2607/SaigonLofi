// Ski Resort skiing animation in the real simulation (headless Chrome), Milestone 3.2: real runs, real terrain, real speeds. Poses every skiing NPC at 30 fps
// for 3 simulated minutes and measures contact with the actual terrain and the use of the simulation's signals.  Usage: node tests/skiresort-ski-world.mjs
//
// Repeatable by construction: the page's own render loop is frozen as soon as the world exists (it would otherwise step the simulation an arbitrary number of
// frames before the test takes over, so every run would start from a different state). The test then steps the simulation itself with fixed time steps. The whole
// measurement runs in two fresh page loads and the two results must be identical.
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };

const MEASURE = `(async () => {
  const C = await import('/skiresort/sr-chars.js'), A = await import('/skiresort/sr-anim.js'), NP = SR.NP, T = SR.T, THREE = SR.THREE, dt = 1 / 30, nn = {}; const { POSE, RIG, GEAR, LIMIT, CHAR_SCALE } = C;
  for (let s = 0; s < 3000; s++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); }          // warm up: skiers on the runs
  let hs = 2166136261; const mix = v => { hs = Math.imul(hs ^ v, 16777619) >>> 0; };
  const tmp = new THREE.Vector3(), inv = new THREE.Matrix4(), dn = new THREE.Vector3(0, -1, 0);
  const mk = () => ({ n: 0, ski: 0, pole: 0, o10: 0, p10: 0, o5: 0, ws: 0 });
  const K2 = { ok: mk(), steep: mk(), wall: mk() }, RUN = {}; let frames = 0, featFrames = 0, skiers = new Set(), off = 0, hgt = 0, kneeMax = 0, kneeMin = 9, twMax = 0, leanMax = 0, edgeMax = 0, wedgeMax = 0, deepSki = 0, deepPole = 0, grip = 0, steepest = 1, hist = [0, 0, 0, 0, 0, 0, 0, 0], gapMax = 0, errSum = 0, err5 = 0, errN = 0;
  const cls = { glide: 0, normal: 0, fast: 0, turning: 0, stopping: 0 };
  for (let step = 0; step < 3 * 60 * 30; step++) { SR.LI.update(dt, SR.G.t += dt); NP.update(dt, SR.getCtx());
    for (const ag of NP.agents) { if (ag.mode !== 'ski' || ag.gear !== 'ski' || ag.pose !== 'ski' || ag.hid) continue;
      const nrm = T.normalAt(ag.x, ag.z, nn), ny = nrm.y, Gd = T.Hs, onFeat = !!(T.park && T.park.active && T.park.surfaceY(ag.x, ag.z) > T.Hs(ag.x, ag.z) + 0.02);   /* frames on a terrain-park feature (kicker, box, rail) ride the feature, not the snow: counted and reported separately, not in the snow-contact checks */ if (onFeat) { featFrames++; continue; } const P = A.poseFromAgent(ag, dt, nrm, Gd); C.computePose(P); frames++; skiers.add(ag.id); const S = ag.anim.sk, sc = ag.scale * CHAR_SCALE; let fd = 0, fp = 0, fl = 0;
      for (let side = 0; side < 2; side++) { const sole = tmp.set(0, -RIG.SHIN, 0.035).applyMatrix4(POSE.shin[side]); inv.copy(POSE.ski[side]).invert(); sole.applyMatrix4(inv); off = Math.max(off, Math.hypot(sole.x, sole.z) * sc); hgt = Math.max(hgt, Math.abs(sole.y - GEAR.SKI_LIFT) * sc);
        const t = dn.clone().transformDirection(POSE.thigh[side]), sh = dn.clone().transformDirection(POSE.shin[side]), kn = t.angleTo(sh); kneeMax = Math.max(kneeMax, kn); kneeMin = Math.min(kneeMin, kn);
        let em = -1e9; for (const [x, z] of [[-0.055, -0.67], [0.055, -0.67], [-0.055, 0.88], [0.055, 0.88], [0, -0.3], [0, 0], [0, 0.3], [0, 0.6]]) { const p = tmp.set(x, 0, z).applyMatrix4(z < 0 ? POSE.skiB[side] : POSE.ski[side]); const e = Gd(p.x, p.z) - p.y; fd = Math.max(fd, e); em = Math.max(em, e); } fl = Math.max(fl, -em);
        const hand = new THREE.Vector3().setFromMatrixPosition(POSE.hand[side]), top = new THREE.Vector3().setFromMatrixPosition(POSE.pole[side]); grip = Math.max(grip, Math.abs(hand.distanceTo(top) - 0.05 * sc));
        const tip = tmp.set(0, -GEAR.POLE_LEN, 0).applyMatrix4(POSE.pole[side]); fp = Math.max(fp, Gd(tip.x, tip.z) - tip.y); }
      { const c = K2[ny >= 0.8 ? 'ok' : ny >= 0.6 ? 'steep' : 'wall']; c.n++; c.ski = Math.max(c.ski, fd); c.pole = Math.max(c.pole, fp); if (fd > 0.1) c.o10++; if (fd > 0.05) c.o5++; if (fp > 0.1) c.p10++; }
      { const id = ag.step ? ag.step.run : '?', r = RUN[id] || (RUN[id] = { n: 0, ski: 0, pole: 0, o10: 0, p10: 0, ws: 0, wlat: 0, minNy: 1, steepFrames: 0 }); r.n++; if (fd > r.ski) { r.ski = fd; r.ws = ag.sd; r.wlat = ag.lat; } r.pole = Math.max(r.pole, fp); if (fd > 0.1) r.o10++; if (fp > 0.1) r.p10++; r.minNy = Math.min(r.minNy, ny); if (ny < 0.7) r.steepFrames++; }
      steepest = Math.min(steepest, ny); deepSki = Math.max(deepSki, fd); deepPole = Math.max(deepPole, fp); hist[Math.min(7, Math.max(0, Math.floor(fd / 0.025)))]++;
      { const e = Math.max(fd, fl); errSum += e; errN++; if (e <= 0.05) err5++; gapMax = Math.max(gapMax, fl); }
      twMax = Math.max(twMax, Math.abs(P.twist)); leanMax = Math.max(leanMax, Math.abs(P.lean)); edgeMax = Math.max(edgeMax, Math.abs(P.edge)); wedgeMax = Math.max(wedgeMax, P.wedge);
      mix(Math.round(ag.x * 1e3)); mix(Math.round(ag.z * 1e3)); mix(Math.round(fd * 1e4));
      if (S.stop > 0.4) cls.stopping++; else if (Math.abs(S.t) > 0.45) cls.turning++; else if (ag.vel < 3.5) cls.glide++; else if (ag.vel > 9) cls.fast++; else cls.normal++; } }
  for (const r of Object.values(RUN)) { r.ski = +r.ski.toFixed(4); r.pole = +r.pole.toFixed(4); r.ws = +r.ws.toFixed(1); r.wlat = +r.wlat.toFixed(2); r.minNy = +r.minNy.toFixed(3); }
  return { K2, RUN, frames, featFrames, skiers: skiers.size, off, hgt, kneeMax, kneeMin, twMax, leanMax, edgeMax, wedgeMax, deepSki, deepPole, grip, cls, steepest, hist, gapMax, err5: err5 / errN, errMean: errSum / errN, hash: hs.toString(16) }; })()`;

const results = [], SEASONS = ['winter', 'winter', 'summer'];     // passes 0 and 1 must be identical; pass 2 is the summer glacier skiing
for (let pass = 0; pass < SEASONS.length; pass++) {
  await withChrome(1366, 800, async ({ base, send, ev, on }) => {
    const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });   // freeze the page loop once the world exists
    await send('Page.navigate', { url: `${base}skiresort/index.html?season=${SEASONS[pass]}&time=noon&wx=clear` });
    if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0', 240, 500)) { console.log('FAIL boot', errs); process.exit(1); }
    const m = await ev(MEASURE, true); m.errs = errs; results.push(m);
  }, { gl: true });
}
const m = results[0];
console.log(JSON.stringify({ frames: m.frames, skiers: m.skiers, hash: m.hash, steepestNormalY: +m.steepest.toFixed(3) }));
check('repeatable: two fresh page loads give the identical measurement (same frames, same ground contact, same hash of every skier position)', JSON.stringify({ ...results[0], errs: 0 }) === JSON.stringify({ ...results[1], errs: 0 }), { hashes: results.map(r => r.hash), frames: results.map(r => r.frames) });
check('real runs: at least 8 different skiers and 5000 skier-frames measured', m.skiers >= 8 && m.frames >= 5000, { skiers: m.skiers, frames: m.frames });
check('real runs: boots stay on the skis (<= 1 mm) in every frame', m.off < 0.001 && m.hgt < 0.001, { inPlaneMm: +(m.off * 1000).toFixed(3), heightMm: +(m.hgt * 1000).toFixed(3) });
check('real runs: joint limits hold (knee 0..2.45, torso twist <= 0.9)', m.kneeMax <= 2.45 + 1e-6 && m.kneeMin >= 0 && m.twMax <= 0.9, { knee: [+m.kneeMin.toFixed(2), +m.kneeMax.toFixed(2)], twist: +m.twMax.toFixed(2) });
const f = c => ({ frames: c.n, deepestSkiCm: +(c.ski * 100).toFixed(1), deepestPoleCm: +(c.pole * 100).toFixed(1), skiFramesOver10cm: c.o10, poleFramesOver10cm: c.p10 });
const all = ['ok', 'steep', 'wall'].reduce((a, k) => ({ n: a.n + m.K2[k].n, o10: a.o10 + m.K2[k].o10, p10: a.p10 + m.K2[k].p10 }), { n: 0, o10: 0, p10: 0 });
// ACCEPTED LIMITATION (owner decision, M3.2 review): Summit Shoulder keeps a small residual penetration, bounded here; every other run is held to the strict 10 cm. Summit Face and Couloir are closed.
const strictRuns = Object.entries(m.RUN).filter(([id]) => id !== 'shoulder'), SH = m.RUN.shoulder;
check('real terrain, every open run except Summit Shoulder: no ski corner more than 10 cm under the surface and no pole tip more than 10 cm in any frame', strictRuns.every(([, r]) => r.o10 === 0 && r.p10 === 0 && r.ski < 0.1 && r.pole < 0.1), Object.fromEntries(strictRuns.map(([id, r]) => [id, { frames: r.n, worstSkiCm: +(r.ski * 100).toFixed(1), worstPoleCm: +(r.pole * 100).toFixed(1) }])));
check('ACCEPTED LIMITATION, Summit Shoulder: <= 0.5 % of its skier-frames deeper than 10 cm (skis and poles) and none deeper than 40 cm', !SH || ((SH.o10 / SH.n) <= 0.005 && (SH.p10 / SH.n) <= 0.005 && SH.ski < 0.4 && SH.pole < 0.4), SH ? { frames: SH.n, skiFramesOver10cm: SH.o10, poleFramesOver10cm: SH.p10, worstSkiCm: +(SH.ski * 100).toFixed(1), worstPoleCm: +(SH.pole * 100).toFixed(1) } : 'not visited');
check('closed runs are never skied: no skier-frame on Summit Face or Couloir', !('summit' in m.RUN) && !('couloir' in m.RUN), Object.keys(m.RUN));
check('no NPC skis over near-vertical ground: the ground under every skiing frame is flatter than 60 deg (normal.y >= 0.5); the steepest ground crossed is reported', m.steepest >= 0.5, { steepestDeg: +(Math.acos(m.steepest) * 57.2958).toFixed(1) });
check('ski-ground error is typically within 5 cm (>= 99 % of frames; no ski floats more than 6 cm above the surface)', m.err5 >= 0.99 && m.gapMax <= 0.06, { within5cm: +m.err5.toFixed(4), meanCm: +(m.errMean * 100).toFixed(2), highestFloatCm: +(m.gapMax * 100).toFixed(1) });
console.log('     info: slope classes: <37 deg', JSON.stringify(f(m.K2.ok)), ' 37-53 deg', JSON.stringify(f(m.K2.steep)), ' >53 deg', JSON.stringify(f(m.K2.wall)));
console.log('     info: terrain-park feature frames (kicker, box, rail: not part of the snow-contact checks)', JSON.stringify(results.map(r => r.featFrames)));
console.log('     info: penetration histogram of the worst ski corner (frames per 2.5 cm bin, last bin = 17.5 cm and deeper)', JSON.stringify(m.hist));
console.log('     info: per run (frames, worst ski cm at path distance s and lateral offset, worst pole cm, steepest ground deg)');
for (const [id, r] of Object.entries(m.RUN).sort((a, b) => b[1].ski - a[1].ski)) console.log('       ' + id.padEnd(10), String(r.n).padStart(6), 'worst', (r.ski * 100).toFixed(1).padStart(5), 'cm @ s=' + r.ws, 'lat', r.wlat, ' pole', (r.pole * 100).toFixed(1).padStart(5), 'cm  steepest', (Math.acos(r.minNy) * 57.2958).toFixed(0) + ' deg');
check('real runs: the hand stays on the grip (<= 1 mm); lean, edge and wedge stay moderate (lean <= 0.3, edge <= 0.45, wedge <= 0.4)', m.grip < 0.001 && m.leanMax <= 0.31 && m.edgeMax <= 0.46 && m.wedgeMax <= 0.41, { gripMm: +(m.grip * 1000).toFixed(3), lean: +m.leanMax.toFixed(2), edge: +m.edgeMax.toFixed(2), wedge: +m.wedgeMax.toFixed(2) });
check('real runs: every state occurs (slow glide, normal, fast, turning, stopping)', Object.values(m.cls).every(v => v > 0), m.cls);
{ const u = results[2];
  console.log('     info: summer pass, per run', JSON.stringify(Object.fromEntries(Object.entries(u.RUN).map(([k, r]) => [k, { frames: r.n, worstSkiCm: +(r.ski * 100).toFixed(1), worstPoleCm: +(r.pole * 100).toFixed(1) }]))));
  check('summer (the upper snowfields: Summit Shoulder and Panorama): skiers ski (>= 1000 frames, 3+ skiers), boots stay on the skis, no ski corner or pole tip more than 10 cm under the surface (Summit Shoulder within its bound), no ground steeper than 60 deg, joint limits hold, closed runs not skied',
    u.frames >= 1000 && u.skiers >= 3 && u.off < 0.001 && u.hgt < 0.001 && Object.entries(u.RUN).every(([id, r]) => id === 'shoulder' ? (r.o10 / r.n <= 0.005 && r.ski < 0.4) : (r.o10 === 0 && r.p10 === 0)) && u.steepest >= 0.5 && u.kneeMax <= 2.45 + 1e-6 && u.twMax <= 0.9 && !('summit' in u.RUN) && !('couloir' in u.RUN), { frames: u.frames, skiers: u.skiers, deepestSkiCm: +(u.deepSki * 100).toFixed(1), deepestPoleCm: +(u.deepPole * 100).toFixed(1), steepestDeg: +(Math.acos(u.steepest) * 57.2958).toFixed(1) }); }
check('no page errors', results.every(r => r.errs.length === 0), results.map(r => r.errs));
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
