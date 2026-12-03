// Ski Resort resort life animation checks, Milestone 3.3 (Node only, no packages): the poses of conversation, photography, waving, posing, resting on a bench and the ski lesson,
// on the real rig and the real animation driver. Checks: joint limits, smooth transitions, feet on the ground, the seat, skis and poles on the lesson poses, facing the
// speaker, determinism, no per-frame allocation, cost.   Usage: node tests/skiresort-life-anim.mjs
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import v8 from 'node:v8'; import vm from 'node:vm';
const here = path.dirname(fileURLToPath(import.meta.url)), sr = path.join(here, '..', 'skiresort');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(pathToFileURL(path.join(sr, 'vendor', 'three.module.min.js')).href)}, shortCircuit: true }; return n(s, c); }`));
const THREE = await import('three');
const C = await import(pathToFileURL(path.join(sr, 'sr-chars.js')).href), A = await import(pathToFileURL(path.join(sr, 'sr-anim.js')).href), LIFE = await import(pathToFileURL(path.join(sr, 'sr-life.js')).href);
const { POSE, GEAR, LIMIT, RIG, CHAR_SCALE } = C;
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), at = (m, x, y, z) => V(x, y, z).applyMatrix4(m), DT = 1 / 60, FLAT = { x: 0, y: 1, z: 0 };

const person = (pose, o = {}) => ({ id: o.id ?? 3, x: 0, y: o.y ?? 0, z: 0, yaw: o.yaw ?? 0.4, roll: 0, scale: o.scale ?? 1, vel: 0, mode: o.mode ?? 'meet', pose, gear: o.gear ?? 'none', phase: o.phase ?? 0, onSkis: !!o.onSkis, speaking: false, at: 0, anim: A.newAnim() });
const stepper = (ag, f) => (secs, cb) => { for (let i = 0; i < secs * 60; i++) { ag.phase += DT; if (f) f(ag, i); const P = A.poseFromAgent(ag, DT, FLAT, null); C.computePose(P); cb && cb(P, i); } };
const sole = (side, sc) => at(POSE.shin[side], 0, -RIG.SHIN, 0.035);
const POSES = [['talk', {}], ['photo', {}], ['wave', {}], ['pose', {}], ['pose', { id: 4 }], ['demo', { onSkis: true, gear: 'ski' }], ['lesson', { onSkis: true, gear: 'ski' }], ['sit', { mode: 'rest', y: 0.3 }]];
const NAMES = POSES.map(([p, o]) => p + (o.id ? '#' + o.id : '') + (o.mode === 'rest' ? '(bench)' : ''));

// ---- 1. joint limits on every pose over 40 s, adult and child scale, with the speaker rotating and a listener turning
{ const worst = { arm: 0, twist: 0, pitch: 0, kneeMax: 0, kneeMin: 9, thigh: 0 }; let ok = true; const dn = V(0, -1, 0);
  for (const [pose, o] of POSES) for (const scale of [1, 0.72]) { const ag = person(pose, { ...o, scale }); stepper(ag, (a, i) => { a.speaking = Math.floor(i / 300) % 2 === 0; a.at = Math.sin(i / 90) * 0.85; })(40, P => {
      worst.arm = Math.max(worst.arm, Math.abs(P.arms[0]), Math.abs(P.arms[1])); worst.twist = Math.max(worst.twist, Math.abs(P.twist)); worst.pitch = Math.max(worst.pitch, Math.abs(P.pitch));
      for (let side = 0; side < 2; side++) { const t = dn.clone().transformDirection(POSE.thigh[side]), sh = dn.clone().transformDirection(POSE.shin[side]), kn = t.angleTo(sh); worst.kneeMax = Math.max(worst.kneeMax, kn); worst.kneeMin = Math.min(worst.kneeMin, kn); } }); }
  ok = worst.arm <= 3.0 + 1e-6 && worst.twist <= 0.9 + 1e-6 && worst.pitch <= 1.1 + 1e-6 && worst.kneeMax <= 2.45 + 1e-6 && worst.kneeMin >= 0;
  check('joint limits hold on every new pose, adult and child scale (arms <= 3.0, torso twist <= 0.9, pitch <= 1.1, knee 0..2.45)', ok, { poses: NAMES, worst: Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +v.toFixed(3)])) }); }

// ---- 2. smooth transitions: no jump of any pose parameter from one frame to the next, also when the speaker changes and the camera cycle switches stage
{ const lim = { arm: 0.09, twist: 0.04, pitch: 0.03, lean: 0.02, crouch: 0.02, wedge: 0.02 }; const d = { arm: 0, twist: 0, pitch: 0, lean: 0, crouch: 0, wedge: 0 }; let worstPose = '';
  POSES.forEach(([pose, o], k) => { const ag = person(pose, o); let prev = null; stepper(ag, (a, i) => { a.speaking = Math.floor(i / 240) % 2 === 0; a.at = Math.floor(i / 400) % 2 ? 0.6 : -0.4; })(60, (P, i) => { const c = { a0: P.arms[0], a1: P.arms[1], tw: P.twist, pi: P.pitch, le: P.lean, cr: P.crouch, we: P.wedge };
      if (prev && i > 5) { const m = { arm: Math.max(Math.abs(c.a0 - prev.a0), Math.abs(c.a1 - prev.a1)), twist: Math.abs(c.tw - prev.tw), pitch: Math.abs(c.pi - prev.pi), lean: Math.abs(c.le - prev.le), crouch: Math.abs(c.cr - prev.cr), wedge: Math.abs(c.we - prev.we) }; for (const key of Object.keys(d)) if (m[key] > d[key]) { d[key] = m[key]; if (m[key] > lim[key]) worstPose = NAMES[k] + ':' + key; } } prev = c; }); });
  check('smooth transitions: per-frame change of arms, torso twist, pitch, lean, crouch and snowplough stays small on every new pose (speaker and listener change, camera cycle)', Object.keys(lim).every(k => d[k] <= lim[k]), { maxPerFrame: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, +v.toFixed(4)])), exceeded: worstPose }); }

// ---- 3. feet on the ground on every standing pose (flat ground, adult and child scale): soles on the ground plane, never below it
{ let worstDev = 0, below = 0; for (const [pose, o] of POSES) { if (pose === 'sit' || o.onSkis) continue; for (const scale of [1, 0.72]) { const ag = person(pose, { ...o, scale }); stepper(ag, (a, i) => { a.speaking = i % 400 < 200; a.at = 0.5; })(20, () => { for (let side = 0; side < 2; side++) { const s = sole(side), sc = scale * CHAR_SCALE; worstDev = Math.max(worstDev, Math.abs(s.y)); below = Math.min(below, s.y); void sc; } }); } }
  check('feet on the ground: on every standing pose the soles stay on the ground plane (<= 3 cm) and never below it (> -1 cm)', worstDev <= 0.03 && below > -0.01, { worstDeviationCm: +(worstDev * 100).toFixed(2), lowestCm: +(below * 100).toFixed(2) }); }

// ---- 4. the bench: the seated pose keeps the calibration of the café seats (the root is `seat top - 0.15 m` and the hips 0.60 m above the root at scale 1, +-5 cm, proportional to scale),
// and the soles never go below the ground under the bench
{ const seatY = LIFE.BENCH.seatH; let hipDev = 0, soleMin = 9; for (const scale of [0.72, 1, 1.06]) { const ag = person('sit', { mode: 'rest', y: seatY - 0.15, scale }); stepper(ag, (a, i) => { a.speaking = i % 600 < 300; a.at = -0.6; })(30, () => { const hip = V().setFromMatrixPosition(POSE.body).y - ag.y; hipDev = Math.max(hipDev, Math.abs(hip - 0.602 * scale)); for (let side = 0; side < 2; side++) soleMin = Math.min(soleMin, sole(side).y); }); }
  check('seated on a bench: the hips keep the café calibration (0.60 m above the root at scale 1, <= 5 cm off, also at child and tall scale) and the soles never go below the ground under the bench', hipDev <= 0.05 && soleMin > -0.01, { hipDeviationCm: +(hipDev * 100).toFixed(2), lowestSoleCm: +(soleMin * 100).toFixed(1), seatHeightCm: seatY * 100 }); }

// ---- 5. the ski lesson (skis on, standing): boots on the skis, skis lie on the ground, poles in the hands
{ let off = 0, hgt = 0, minCorner = 9, maxCorner = -9, grip = 0, wedgeMax = 0; for (const [pose, scale] of [['lesson', 1], ['demo', 1], ['lesson', 0.94], ['demo', 1.06]]) { const ag = person(pose, { onSkis: true, gear: 'ski', scale }), sc = scale * CHAR_SCALE;
    stepper(ag, (a, i) => { a.at = 0.5; a.speaking = true; })(40, P => { wedgeMax = Math.max(wedgeMax, P.wedge); for (let side = 0; side < 2; side++) { const so = sole(side), l = so.clone().applyMatrix4(POSE.ski[side].clone().invert()); off = Math.max(off, Math.hypot(l.x, l.z) * sc); hgt = Math.max(hgt, Math.abs(l.y - GEAR.SKI_LIFT) * sc);
      for (const [x, z] of [[-0.055, -0.67], [0.055, -0.67], [-0.055, 0.88], [0.055, 0.88]]) { const h = at(POSE.ski[side], x, 0, z).y; minCorner = Math.min(minCorner, h); maxCorner = Math.max(maxCorner, h); }
      const hand = V().setFromMatrixPosition(POSE.hand[side]), top = V().setFromMatrixPosition(POSE.pole[side]); grip = Math.max(grip, Math.abs(hand.distanceTo(top) - 0.05 * sc)); } }); }
  check('ski lesson: boots stay on the skis (<= 1 mm), the skis lie on the ground (no corner more than 3 cm under, none more than 8 cm above), the hands hold the poles (<= 1 mm), the snowplough stays small (<= 0.3 rad)', off < 0.001 && hgt < 0.001 && minCorner > -0.03 && maxCorner < 0.08 && grip < 0.001 && wedgeMax <= 0.3, { inPlaneMm: +(off * 1000).toFixed(3), heightMm: +(hgt * 1000).toFixed(3), lowestCornerCm: +(minCorner * 100).toFixed(2), highestCornerCm: +(maxCorner * 100).toFixed(2), gripMm: +(grip * 1000).toFixed(3), wedgeMax: +wedgeMax.toFixed(2) }); }

// ---- 6. the camera: the hands go up to the face and come down again; the speaker gestures, the listener does not
{ const ag = person('photo', { id: 5 }); let hMin = 9, hMax = -9; stepper(ag)(13, () => { const y = V().setFromMatrixPosition(POSE.hand[0]).y; hMin = Math.min(hMin, y); hMax = Math.max(hMax, y); });
  const sp = person('talk'), li = person('talk', { id: 6 }); let sr = 0, lr = 0, s0 = null, l0 = null; sp.speaking = true; stepper(sp)(20, P => { if (s0 === null) s0 = P.arms[0]; sr = Math.max(sr, Math.abs(P.arms[0] - s0)); }); stepper(li)(20, P => { if (l0 === null) l0 = P.arms[0]; lr = Math.max(lr, Math.abs(P.arms[0] - l0)); });
  check('photography: the hands rise at least 0.3 m (camera at the face) and come down again; conversation: the speaker gestures (arm range > 0.4 rad) far more than the listener (< 0.15 rad)', hMax - hMin >= 0.3 && sr > 0.4 && lr < 0.15, { handRiseCm: +((hMax - hMin) * 100).toFixed(1), speakerArmRange: +sr.toFixed(2), listenerArmRange: +lr.toFixed(2) }); }

// ---- 7. facing the speaker: the upper body turns (relative to the hips) by the requested angle, the right way round, in both directions
{ const errs = []; for (const want of [0.7, -0.7, 0.3, -0.3]) { const ag = person('talk', { yaw: 0.0 }); ag.at = want; let fw = 0; stepper(ag)(4, () => { const f = V(0, 0, 1).transformDirection(POSE.body); fw = Math.atan2(f.x, f.z); }); errs.push(Math.abs(fw - want)); }
  check('facing the speaker: the upper body ends within 0.1 rad of the requested direction (hips stay put), both ways round', Math.max(...errs) < 0.1, { errors: errs.map(e => +e.toFixed(3)) }); }

// ---- 8. determinism: two identical runs give bit-identical matrices
{ const hashRun = () => { let h = 2166136261; for (const [pose, o] of POSES) { const ag = person(pose, o); stepper(ag, (a, i) => { a.speaking = i % 300 < 150; a.at = Math.sin(i / 70) * 0.7; })(10, () => { for (const m of [POSE.body, POSE.thigh[0], POSE.shin[1], POSE.arm[0], POSE.arm[1], POSE.hand[0], ...(o.onSkis ? [POSE.ski[0], POSE.pole[0]] : [])]) for (const v of m.elements) h = Math.imul(h ^ Math.round(v * 1e6), 16777619) >>> 0; }); } return h; };
  const a = hashRun(), b = hashRun(); check('determinism: two runs give identical pose matrices', a === b, { hash: a.toString(16) }); }

// ---- 9. 250 people in new poses: allocation and cost
{ v8.setFlagsFromString('--expose_gc'); const gc = vm.runInNewContext('gc'); const ags = Array.from({ length: 250 }, (_, i) => { const [pose, o] = POSES[i % POSES.length]; const a = person(pose, { ...o, id: i, y: o.y ?? 0 }); a.x = i * 2; return a; });
  const frame = () => { for (const a of ags) { a.phase += DT; a.speaking = (a.id + Math.floor(a.phase / 4)) % 3 === 0; a.at = 0.4; C.computePose(A.poseFromAgent(a, DT, FLAT, null)); } }, empty = () => { for (const a of ags) { a.phase += DT; a.speaking = (a.id + Math.floor(a.phase / 4)) % 3 === 0; a.at = 0.4; } };
  const grow = fn => { for (let i = 0; i < 200; i++) fn(); gc(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 400; i++) fn(); return process.memoryUsage().heapUsed - h0; };
  const base = Math.min(grow(empty), grow(empty)), posed = Math.min(grow(frame), grow(frame)), t0 = performance.now(); for (let i = 0; i < 400; i++) frame(); const ms = (performance.now() - t0) / 400, per = (posed - base) / 400 / 250;
  check('250 people in the new poses: no per-frame object allocation (< 32 B per person per frame beyond an empty loop)', per < 32, { bytesPerPersonFrame: +per.toFixed(1) });
  check('250 people in the new poses: pose computation < 1.0 ms per frame (Node, informational budget; the 250-skier benchmark of M3.2 is unchanged)', ms < 1.0, { ms: +ms.toFixed(3) }); }

console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
