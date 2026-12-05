// Ski Resort character animation checks (Node only, no packages): the plush rig (skiresort/sr-chars.js) driven by the animation driver
// (skiresort/sr-anim.js). Measures numbers, not pictures: walking foot contact and slip, IK reach, standing contact, determinism, allocation,
// pose cost, and the crowd renderer's per-design shells.   Usage: node tests/skiresort-anim.mjs
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import v8 from 'node:v8'; import vm from 'node:vm';
const here = path.dirname(fileURLToPath(import.meta.url)), sr = path.join(here, '..', 'skiresort');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(pathToFileURL(path.join(sr, 'vendor', 'three.module.min.js')).href)}, shortCircuit: true }; return n(s, c); }`));
const THREE = await import('three');
const C = await import(pathToFileURL(path.join(sr, 'sr-chars.js')).href), A = await import(pathToFileURL(path.join(sr, 'sr-anim.js')).href);
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const sole = new THREE.Vector3(), soleAt = (side, out) => out.set(0, -C.RIG.SHIN, 0.035).applyMatrix4(C.POSE.shin[side]);

// one walking agent: speed v (m/s), turn rate w (rad/s), scale; flat ground at y = 0, 60 fps
function walk(v, w, scale, secs = 8) {
  const ag = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, scale, mode: 'walk', pose: 'walk', gear: 'none', phase: 0, anim: A.newAnim() }, dt = 1 / 60;
  const prev = [new THREE.Vector3(), new THREE.Vector3()], had = [false, false], slip = [0, 0];
  let maxSlipStance = 0, maxStanceY = 0, stances = 0, maxStep = 0, minReachMargin = 1, slipFrames = 0, frames = 0;
  for (let f = 0; f < secs * 60; f++) {
    ag.yaw += w * dt; ag.x += Math.sin(ag.yaw) * v * dt; ag.z += Math.cos(ag.yaw) * v * dt;
    const P = A.poseFromAgent(ag, dt); C.computePose(P); if (f < 30) continue;   // skip the blend-in
    frames++;
    for (let s = 0; s < 2; s++) {
      soleAt(s, sole); const q = (ag.anim.ph + s * 0.5) % 1, stance = q < 0.5 && q > 0.02 && q < 0.48;
      const d = Math.hypot(P.feet[s * 2] - 0, P.feet[s * 2 + 1] - P.hip); minReachMargin = Math.min(minReachMargin, C.LEG_REACH - d);
      if (stance) { maxStanceY = Math.max(maxStanceY, Math.abs(sole.y)); if (had[s]) { const st = Math.hypot(sole.x - prev[s].x, sole.z - prev[s].z); slip[s] += st; maxStep = Math.max(maxStep, st); if (st > 0.002) slipFrames++; } prev[s].copy(sole); had[s] = true; }
      else if (had[s]) { maxSlipStance = Math.max(maxSlipStance, slip[s]); slip[s] = 0; had[s] = false; stances++; }
    }
  }
  return { v, w, scale, stances, slipPerStance: +maxSlipStance.toFixed(4), maxStanceFootY: +maxStanceY.toFixed(4), maxFrameSlip: +maxStep.toFixed(4), reachMargin: +minReachMargin.toFixed(4), stepM: +A.stepLength(scale).toFixed(3), cadence: +(v / A.stepLength(scale)).toFixed(2) };
}
const runs = [walk(1.0, 0, 1), walk(1.3, 0, 1), walk(1.6, 0, 1.06), walk(1.15, 0, 0.72), walk(1.3, 0.6, 1), walk(1.1, 0, 0.94)];
check('walking: a planted foot slides <= 5 mm per stance (straight)', runs.filter(r => !r.w).every(r => r.slipPerStance <= 0.005 && r.stances > 10), runs.filter(r => !r.w));
check('walking: a planted foot slides <= 5 cm per stance while turning at 0.6 rad/s', runs.filter(r => r.w).every(r => r.slipPerStance <= 0.05), runs.filter(r => r.w));
check('walking: the stance foot is on the ground (|y| <= 1 cm)', runs.every(r => r.maxStanceFootY <= 0.01), runs.map(r => r.maxStanceFootY));
check('walking: foot targets stay within leg reach', runs.every(r => r.reachMargin > 0), runs.map(r => r.reachMargin));

// standing (gait blended out): both soles on the ground, under the hips
{ const ag = { x: 3, y: 1.5, z: -2, yaw: 0.7, roll: 0, scale: 1, mode: 'idle', pose: 'stand', gear: 'none', phase: 0, anim: A.newAnim() };
  for (let f = 0; f < 120; f++) { const P = A.poseFromAgent(ag, 1 / 60); C.computePose(P); }
  const e = [0, 1].map(s => +(soleAt(s, sole).y - 1.5).toFixed(4));
  check('standing: both soles on the ground (|dy| <= 2 cm)', e.every(v => Math.abs(v) <= 0.02), e); }
// the stride matches the distance travelled over a long walk (no foot skating at the cycle level)
{ const ag = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, scale: 1, mode: 'walk', pose: 'walk', gear: 'none', phase: 0, anim: A.newAnim() }; let cyc = 0, last = 0;
  for (let f = 0; f < 600; f++) { ag.z += 1.3 / 60; A.poseFromAgent(ag, 1 / 60); if (ag.anim.ph < last) cyc++; last = ag.anim.ph; }
  const dist = 1.3 * 10, expected = dist / (2 * A.stepLength(1));
  check('gait cycles = distance / (2 steps)', Math.abs(cyc - Math.floor(expected)) <= 1, { cycles: cyc, expected: +expected.toFixed(2) }); }
// determinism: the same agent state gives bit-identical matrices
{ const mk = () => ({ x: 1, y: 0, z: 1, yaw: 0.3, roll: 0, scale: 1, mode: 'walk', pose: 'walk', gear: 'none', phase: 0, anim: A.newAnim() }), a = mk(), b = mk(); let same = true;
  for (let f = 0; f < 200; f++) { a.z += 0.02; b.z += 0.02; C.computePose(A.poseFromAgent(a, 1 / 60)); const ma = C.POSE.thigh[0].elements.slice(); C.computePose(A.poseFromAgent(b, 1 / 60)); if (C.POSE.thigh[0].elements.some((v, i) => v !== ma[i])) same = false; }
  check('determinism: same state -> identical pose matrices', same); }
// allocation and cost: 250 agents posed per frame
{ v8.setFlagsFromString('--expose_gc'); const gc = vm.runInNewContext('gc');
  const ags = Array.from({ length: 250 }, (_, i) => ({ x: i, y: 0, z: 0, yaw: i * 0.1, roll: 0, scale: 1, mode: 'walk', pose: ['walk', 'stand', 'ski', 'sit', 'board'][i % 5], gear: ['none', 'none', 'ski', 'none', 'board'][i % 5], phase: 0, anim: A.newAnim() }));
  const frame = () => { for (const a of ags) { a.z += 0.02; C.computePose(A.poseFromAgent(a, 1 / 60)); } }, empty = () => { for (const a of ags) { a.z += 0.02; } };
  // V8's own bookkeeping grows the heap a little even for an empty loop: compare the pose loop against the same loop doing nothing
  const grow = fn => { for (let i = 0; i < 200; i++) fn(); gc(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 400; i++) fn(); return process.memoryUsage().heapUsed - h0; };
  const base = Math.min(grow(empty), grow(empty)), posed = Math.min(grow(frame), grow(frame));
  const t0 = performance.now(); for (let i = 0; i < 400; i++) frame(); const ms = (performance.now() - t0) / 400;
  // no objects are created per frame; V8 still boxes the odd double at a call boundary (measured ~4-20 B per character), which the young
  // generation collects for free. Fail if anything object-sized (>= 32 B per character per frame) appears.
  const perChar = (posed - base) / 400 / 250;
  check('pose 250 characters: no per-frame object allocation (< 32 B per character per frame beyond an empty loop)', perChar < 32, { bytesPerCharacterFrame: +perChar.toFixed(1) });
  check('pose 250 characters: < 0.6 ms per frame (Node)', ms < 0.6, { ms: +ms.toFixed(3) }); }
// crowd renderer: one shell per design and level, triangle counts, packing
{ const near = C.buildCrowd(48, { lod: 'near' }), far = C.buildCrowd(250, { lod: 'far' });
  const tri = (cw, k) => Math.round(cw.triangles[k] + cw.triangles.arm + cw.triangles.thigh + cw.triangles.shin);
  const nearT = Object.fromEntries(C.VARIANT_KEYS.map(k => [k, tri(near, k)])), farT = Object.fromEntries(C.VARIANT_KEYS.map(k => [k, tri(far, k)]));
  check('crowd: ten designs, a shell each at both levels', near.shells.length === 10 && far.shells.length === 10, { near: nearT, far: farT });
  check('crowd: far detail <= 1.1k triangles per character (without gear)', Object.values(farT).every(t => t <= 1100), farT);
  near.begin(); const ag = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, scale: 1, mode: 'ski', pose: 'ski', gear: 'ski', phase: 0, anim: A.newAnim() };
  for (let i = 0; i < 12; i++) near.add(i % 10, A.poseFromAgent(ag, 1 / 60)); near.end();
  check('crowd: packing (12 skiers: shells, limbs, skis, poles)', near.count === 12 && near.shells[0].count === 2 && near.mesh.arm.count === 24 && near.mesh.ski.count === 48 &&   /* M3.2 completion: each ski is two hinged halves drawn by the SAME mesh (2 skis x 2 halves = 4 instances per skier), so the draw-call count below is unchanged */ near.mesh.pole.count === 24 && near.mesh.board.count === 0,
    { count: near.count, shell0: near.shells[0].count, arm: near.mesh.arm.count, ski: near.mesh.ski.count, board: near.mesh.board.count });
  check('crowd: draw calls for 12 skiers of 10 designs', near.drawn() === 10 + 3 + 2, near.drawn()); }

console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
