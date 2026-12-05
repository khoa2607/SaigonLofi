// Ski Resort rig checks, Milestone 3.1 (Node only, no packages): terrain alignment, independent upper-body rotation, hand and foot targets,
// gear attachment, joint limits, lift-queue formation, cost. Numbers only; pictures come from tests/skiresort-shots.mjs.
// Usage: node tests/skiresort-rig.mjs
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import v8 from 'node:v8'; import vm from 'node:vm';
const here = path.dirname(fileURLToPath(import.meta.url)), sr = path.join(here, '..', 'skiresort');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(pathToFileURL(path.join(sr, 'vendor', 'three.module.min.js')).href)}, shortCircuit: true }; return n(s, c); }`));
const THREE = await import('three');
const C = await import(pathToFileURL(path.join(sr, 'sr-chars.js')).href), A = await import(pathToFileURL(path.join(sr, 'sr-anim.js')).href);
const { POSE, GEAR, LIMIT, RIG, CHAR_SCALE } = C;
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, rr = (a, b) => a + rnd() * (b - a);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const normal = (deg, az) => { const t = deg * Math.PI / 180; return V(Math.sin(t) * Math.cos(az), Math.cos(t), Math.sin(t) * Math.sin(az)); };
const soleAt = (side, out) => out.set(0, -RIG.SHIN, 0.035).applyMatrix4(POSE.shin[side]);
const at = (m, x, y, z) => V(x, y, z).applyMatrix4(m);
// a character standing at the origin of a plane through (0,0,0) with unit normal n (so height above the plane = p . n)
const base = (n, o = {}) => ({ x: 0, y: 0, z: 0, yaw: rr(-3, 3), scale: 1, arms: [0, 0], gear: 'none', nx: n.x, ny: n.y, nz: n.z, align: 0.4, ...o });
const above = (p, n) => p.dot(n);

// ---- 1. terrain alignment: soles on the ground plane, skis and board flat on it, nothing below it
{ let wInfo = null, worst = 0, worstSki = 0, worstUp = 0, below = 0, n = 0; const s = V(), cases = [];
  const poses = [
    ['stand', () => ({ crouch: 0 })], ['crouch', () => ({ crouch: 0.6, pitch: 0.2 })], ['walk', () => { const a = A.newAnim().P; return { feet: Float32Array.of(0.17, 0, -0.17, 0.05), hip: 0.335 }; }],
    ['ski', () => ({ crouch: 0.35, pitch: 0.25, gear: 'ski', poles: true, arms: [-0.35, -0.35] })], ['ski+wedge', () => ({ crouch: 0.3, gear: 'ski', wedge: 0.3, legSpread: 0.2, skiYaw: 0.2 })],
    ['board', () => ({ crouch: 0.4, gear: 'board', edge: 0.2 })]];
  for (const [name, mk] of poses) for (const deg of [0, 8, 18, 30]) for (let k = 0; k < 8; k++) {
    const nrm = normal(deg, k * 0.8), o = base(nrm, mk()); C.computePose(o); const sc = CHAR_SCALE, lift = o.gear === 'ski' ? GEAR.SKI_LIFT : o.gear === 'board' ? GEAR.BOARD_LIFT : 0;
    for (let side = 0; side < 2; side++) { soleAt(side, s); const h = above(s, nrm) / sc - lift; const stanceY = o.feet ? o.feet[side * 2 + 1] : 0; if (Math.abs(h - stanceY) > worst) { worst = Math.abs(h - stanceY); wInfo = [name, deg, k, side]; } n++; }
    if (POSE.skiOn) for (let side = 0; side < 2; side++) {
      const upv = V(0, 1, 0).transformDirection(POSE.ski[side]); worstUp = Math.max(worstUp, upv.angleTo(nrm));
      for (const [x, z] of [[-0.055, -0.67], [0.055, -0.67], [-0.055, 0.88], [0.055, 0.88], [0, 0]]) { const p = at(z < 0 ? POSE.skiB[side] : POSE.ski[side], x, 0, z), h = above(p, nrm); if (x === 0 && z === 0) worstSki = Math.max(worstSki, Math.abs(h)); if (h < -0.005) below++; } }
    if (POSE.boardOn && o.gear === 'board') for (const [x, z] of [[-0.66, -0.16], [0.66, 0.16], [-0.66, 0.16], [0.66, -0.16]]) { const h = above(at(POSE.board, x, 0, z), nrm); if (h < -0.02 - 0.2 * 0.7) below++; }
  }
  check('terrain: soles rest on the ground plane (<= 5 mm) in 6 poses x 4 slopes (to 30 deg) x 8 directions', worst <= 0.005, { worstMm: +(worst * 1000).toFixed(2), n, wInfo });
  check('terrain: skis lie flat on the slope (axis within 1 deg of the normal, boot point on the plane, no corner below it)', worstUp < 0.0175 && worstSki < 0.004 && below === 0, { upDeg: +(worstUp * 57.3).toFixed(3), originMm: +(worstSki * 1000).toFixed(2), below }); }

// ---- 2. upper-body rotation: the twist turns the torso, arms and head about the vertical; the legs and gear do not move; the hips stay under the body
{ const nrm = normal(15, 1), p0 = base(nrm, { crouch: 0.3, gear: 'ski', poles: true, arms: [-0.3, -0.3], yaw: 0.4 }); C.computePose(p0);
  const ref = { thigh: POSE.thigh.map(m => m.elements.slice()), shin: POSE.shin.map(m => m.elements.slice()), ski: POSE.ski.map(m => m.elements.slice()), body: POSE.body.elements.slice() };
  let legMove = 0, turn = 0, armToBody = 0; const f0 = V(0, 0, 1).transformDirection(new THREE.Matrix4().fromArray(ref.body));
  for (const t of [-0.9, -0.5, 0.5, 0.9]) {
    C.computePose({ ...p0, twist: t });
    for (const k of ['thigh', 'shin', 'ski']) for (let s = 0; s < 2; s++) POSE[k][s].elements.forEach((v, i) => { legMove = Math.max(legMove, Math.abs(v - ref[k][s][i])); });
    const f1 = V(0, 0, 1).transformDirection(POSE.body), up = V(0, 1, 0).transformDirection(POSE.body); turn = Math.max(turn, Math.abs(f0.angleTo(f1) - Math.abs(t)) > 0.2 ? 1 : 0);
    // each shoulder stays at the same place relative to the body (the arms turn with the torso)
    for (let s = 0; s < 2; s++) { const sh = RIG.SHOULDER, want = V((s ? 1 : -1) * sh[0], sh[1] - RIG.HIP_Y, sh[2]).applyMatrix4(POSE.body), got = V().setFromMatrixPosition(POSE.arm[s]); armToBody = Math.max(armToBody, want.distanceTo(got)); }
  }
  check('twist: legs, skis and boots do not move when the upper body turns', legMove < 1e-5, { maxDelta: legMove });
  check('twist: the torso turns by the requested angle; the shoulders stay on the torso', turn === 0 && armToBody < 1e-5, { turnErr: turn, shoulderMm: armToBody * 1000 });
  // joint gap: the hip joints (leg tops) stay inside the bean's cross-section at hip height at the largest twist
  const g = C.bodyGeo('near'), pos = g.attributes.position; let rx = 0, rz = 0; const y0 = RIG.HIP_Y + 0.06 - RIG.HIP_Y;      // bean rows about 6 cm above the hip pivot (local y of body frame)
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (Math.abs(y - (y0 + RIG.HIP_Y * 0)) < 0.05) { rx = Math.max(rx, Math.abs(pos.getX(i))); rz = Math.max(rz, Math.abs(pos.getZ(i))); } }
  let worstInside = 0; for (const t of [-LIMIT.twist, LIMIT.twist]) for (const s of [-1, 1]) { const x = s * RIG.LEG_X, cx = x * Math.cos(t), cz = x * Math.sin(t); worstInside = Math.max(worstInside, Math.hypot(cx / rx, cz / rz)); }
  check('twist: at the limit both hip joints stay inside the body outline (gap-free)', rx > 0.2 && worstInside < 0.8, { bodyHalfWidth: +rx.toFixed(3), bodyHalfDepth: +rz.toFixed(3), hipRadiusRatio: +worstInside.toFixed(3) }); }

// ---- 3. hand targets: the arm aims at the target; a target at arm's length is met, one further away is approached along the line; limits respected
{ let missReach = 0, n = 0, missFar = 0, limitHit = 0; const sh = RIG.SHOULDER;
  for (let k = 0; k < 400; k++) {
    const o = base(normal(rr(0, 25), rr(0, 6)), { crouch: rr(0, 0.5), pitch: rr(-0.2, 0.4), lean: rr(-0.2, 0.2), twist: rr(-0.5, 0.5), scale: rr(0.72, 1.06) });
    C.computePose(o); const sc = o.scale * CHAR_SCALE, side = k & 1, sd = side ? 1 : -1, shoulder = V().setFromMatrixPosition(POSE.arm[side]);
    // a direction well inside the joint limits: forward-down-outwards; the target is given in the root frame, so convert the world point back
    const dir = V(sd * rr(0.1, 0.9), -rr(0.1, 1), rr(0.1, 1)).normalize(), reach = GEAR.ARM_REACH * sc;
    const bodyQ = new THREE.Quaternion(); POSE.body.decompose(V(), bodyQ, V()); const tw = shoulder.clone().add(dir.clone().applyQuaternion(bodyQ).multiplyScalar(reach));
    // root frame: base matrix = translate * rotY(yaw) * tilt * scale; rebuild it independently of the code under test
    const qy = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), o.yaw), nn = V(o.nx, o.ny, o.nz), al = o.align, bl = V(o.nx * al, 1 + (o.ny - 1) * al, o.nz * al).normalize(), qt = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), bl), qb = qt.multiply(qy);
    const root = new THREE.Matrix4().compose(V(o.x, o.y, o.z), qb, V(sc, sc, sc)), local = tw.clone().applyMatrix4(root.clone().invert());
    const hands = new Float32Array(6).fill(NaN); hands[side * 3] = local.x; hands[side * 3 + 1] = local.y; hands[side * 3 + 2] = local.z;
    C.computePose({ ...o, hands }); missReach = Math.max(missReach, POSE.handErr[side]); n++;
    // unreachable: 3x as far on the same ray
    const far = shoulder.clone().add(dir.clone().applyQuaternion(bodyQ).multiplyScalar(reach * 3)).applyMatrix4(root.clone().invert()); hands[side * 3] = far.x; hands[side * 3 + 1] = far.y; hands[side * 3 + 2] = far.z;
    C.computePose({ ...o, hands }); missFar = Math.max(missFar, Math.abs(POSE.handErr[side] - reach * 2));
    // the other hand has no target: it hangs from its own swing
    if (POSE.handErr[1 - side] !== 0) limitHit++;
  }
  check('hands: a target at arm length is met within 1.5 cm (400 random poses, both hands, child to tall)', missReach <= 0.015, { worstCm: +(missReach * 100).toFixed(2), n });
  check('hands: an unreachable target is approached along the line (miss = distance - reach, within 1.5 cm)', missFar <= 0.015, { worstCm: +(missFar * 100).toFixed(2) });
  check('hands: a hand without a target is unaffected', limitHit === 0, { limitHit }); }

// ---- 4. foot targets: feet on skis and a board stay attached to them, under any heading, slope, twist and crouch; pedals are reachable
{ let skiOff = 0, skiHeight = 0, boardOff = 0, boardH = 0, nS = 0; const s = V(), s2 = V();
  for (let k = 0; k < 600; k++) {
    const nrm = normal(rr(0, 30), rr(0, 6)), kind = k % 3, o = base(nrm, { yaw: rr(-3.1, 3.1), twist: rr(-0.9, 0.9), pitch: rr(-0.1, 0.4), lean: rr(-0.25, 0.25), crouch: rr(0, 0.6), scale: rr(0.72, 1.06), skiYaw: kind === 0 ? rr(-0.4, 0.4) : 0, wedge: kind === 0 ? rr(0, 0.3) : 0, edge: rr(-0.4, 0.4),
      gear: kind === 2 ? 'board' : 'ski', poles: kind !== 2, arms: [rr(-1, 0.5), rr(-1, 0.5)], legSpread: kind === 2 ? 0.16 : rr(0, 0.25) });
    if (k % 2) { o.feet = Float32Array.of(rr(-0.15, 0.15), rr(0, 0.04), rr(-0.15, 0.15), rr(0, 0.04)); o.hip = 0.34; }
    C.computePose(o); const sc = o.scale * CHAR_SCALE; nS++;
    if (o.gear === 'ski') for (let side = 0; side < 2; side++) { soleAt(side, s); const l = s.clone().applyMatrix4(POSE.ski[side].clone().invert()); skiOff = Math.max(skiOff, Math.hypot(l.x, l.z) * sc); skiHeight = Math.max(skiHeight, Math.abs(l.y - GEAR.SKI_LIFT) * sc); }   // the sole in the ski's own frame: over its centre, on the binding
    else { soleAt(0, s); soleAt(1, s2); const mid = s.clone().add(s2).multiplyScalar(0.5), l = mid.applyMatrix4(POSE.board.clone().invert()); boardOff = Math.max(boardOff, Math.hypot(l.x, l.z) * sc); boardH = Math.max(boardH, Math.abs(l.y - GEAR.BOARD_LIFT) * sc); }
  }
  check('feet on skis: each boot stays on its ski, over the binding, in every heading, slope, twist and edge (<= 1 mm)', skiOff < 0.001 && skiHeight < 0.001, { inPlaneMm: +(skiOff * 1000).toFixed(4), heightMm: +(skiHeight * 1000).toFixed(4) });
  check('feet on a board: the board stays centred under both boots at binding height (<= 1 mm)', boardOff < 0.001 && boardH < 0.001, { inPlaneMm: +(boardOff * 1000).toFixed(4), heightMm: +(boardH * 1000).toFixed(4) });
  // pedals: a seated rider, soles following two points on a circle (radius 0.06, centre 0.12 ahead and 0.17 above the ground)
  let pedal = 0, pedalReach = 1; const sit = base(normal(0, 0), { sit: true, hip: 0.4, scale: 1 });
  for (let k = 0; k < 120; k++) { const a = k / 120 * 2 * Math.PI, f = [0.12 + Math.cos(a) * 0.06, 0.17 + Math.sin(a) * 0.06, 0.12 - Math.cos(a) * 0.06, 0.17 - Math.sin(a) * 0.06];
    C.computePose({ ...sit, feet: Float32Array.from(f), nx: 0, ny: 1, nz: 0 }); for (let side = 0; side < 2; side++) { soleAt(side, s); const want = V(0, 0, 0); want.set(0, f[side * 2 + 1], f[side * 2]); const m = new THREE.Matrix4().compose(V(0, 0, 0), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), sit.yaw), V(CHAR_SCALE, CHAR_SCALE, CHAR_SCALE)); want.applyMatrix4(m); const lx = (side ? 1 : -1) * RIG.LEG_X * CHAR_SCALE; want.add(V(lx, 0, 0).applyAxisAngle(V(0, 1, 0), sit.yaw)); pedal = Math.max(pedal, Math.hypot(s.x - want.x, s.y - want.y, s.z - want.z)); } }
  check('foot targets: a seated rider\'s soles follow pedal-circle targets within 3 mm', pedal <= 0.003, { worstMm: +(pedal * 1000).toFixed(2) }); }

// ---- 5. gear attachment: poles hang from the hands, the carried board from the left hand, whatever the body does
{ let poleOff = 0, carryOff = 0, poleTip = 1e9, poleTop = -1e9, boardLow = 1e9; const h = V(), id = new THREE.Matrix4();
  for (let k = 0; k < 600; k++) {
    const nrm = normal(rr(0, 30), rr(0, 6)), o = base(nrm, { yaw: rr(-3, 3), twist: rr(-0.9, 0.9), pitch: rr(-0.3, 0.5), lean: rr(-0.25, 0.25), crouch: rr(0, 0.5), scale: rr(0.72, 1.06), gear: 'ski', poles: true, arms: [rr(-1.2, 0.6), rr(-1.2, 0.6)], armOut: rr(0, 0.5) });
    C.computePose(o); const sc = o.scale * CHAR_SCALE;
    for (let side = 0; side < 2; side++) { h.setFromMatrixPosition(POSE.hand[side]); poleOff = Math.max(poleOff, h.distanceTo(V().setFromMatrixPosition(POSE.pole[side])) - 0.05 * sc);
      const tip = at(POSE.pole[side], 0, -GEAR.POLE_LEN, 0); const hh = above(tip, nrm), full = Math.hypot(POSE.pole[side].elements[4], POSE.pole[side].elements[5], POSE.pole[side].elements[6]) > sc * 0.999; poleTip = Math.min(poleTip, hh); if (!full) poleTop = Math.max(poleTop, hh); }
    const q = { ...o, gear: 'none', poles: false, boardHold: true, arms: [rr(-0.5, 0.5), -0.25], pitch: rr(-0.05, 0.1), crouch: 0, twist: 0 }; C.computePose(q);
    const want = POSE.hand[1].clone().multiply(new THREE.Matrix4().copy(POSE.hand[1]).invert().multiply(POSE.board)); carryOff = Math.max(carryOff, want.elements.reduce((m, v, i) => Math.max(m, Math.abs(v - POSE.board.elements[i])), 0));
    // the carried board relative to the hand is constant: compare two different poses
    for (const [x, z] of [[-0.66, 0], [0.66, 0]]) boardLow = Math.min(boardLow, above(at(POSE.board, x, 0, z), nrm));
  }
  check('poles: the grip stays on the hand (within 1 mm of the 5 cm hand offset), in every pose', poleOff < 0.001 && poleOff > -0.001, { offMm: +(poleOff * 1000).toFixed(3) });
  check('poles: the tip never goes below the snow (>= -5 mm); a shortened pole ends on the snow (within 2 cm)', poleTip >= -0.005 && poleTop <= 0.02, { lowestMm: +(poleTip * 1000).toFixed(1), highestMm: +(poleTop * 1000).toFixed(1) });
  const pa = { ...base(normal(10, 1)), boardHold: true, arms: [0, -0.25] }; C.computePose(pa); const rel1 = POSE.hand[1].clone().invert().multiply(POSE.board).elements.slice();
  let carryRelDiff = 0; for (let k = 0; k < 200; k++) { const o = base(normal(rr(0, 30), rr(0, 6)), { yaw: rr(-3, 3), twist: rr(-0.9, 0.9), pitch: rr(-0.3, 0.5), crouch: rr(0, 0.5), boardHold: true, arms: [rr(-0.5, 0.5), rr(-0.8, 0.2)], scale: 1 }); C.computePose(o); const rel = POSE.hand[1].clone().invert().multiply(POSE.board).elements; for (let i = 0; i < 12; i++) carryRelDiff = Math.max(carryRelDiff, Math.abs(rel[i] - rel1[i]));   // orientation: identical
    const dt = V(rel[12] - rel1[12], rel[13] - rel1[13], rel[14] - rel1[14]), ax = V(rel[0], rel[1], rel[2]).normalize(); carryRelDiff = Math.max(carryRelDiff, dt.addScaledVector(ax, -dt.dot(ax)).length()); }   // position: only a slide along the board
  check('carried board: fixed relative to the left hand in any pose, except a slide along its own length on side slopes (drift < 1e-5)', carryRelDiff < 1e-5, { drift: carryRelDiff });
  check('carried board: its lower end stays above the snow (>= 0) when walking or standing on a slope', boardLow >= -0.01, { lowestCm: +(boardLow * 100).toFixed(1) }); }

// ---- 6. joint limits: absurd inputs end at the limits
{ const o = base(normal(10, 0), { arms: [50, -50], armOut: 9, twist: 5, pitch: 9, crouch: 3 }); C.computePose(o);
  const lim = { ...o, arms: [LIMIT.arm[1], LIMIT.arm[0]], armOut: LIMIT.armOut[1], twist: LIMIT.twist, pitch: LIMIT.pitch[1] }; const ref = { arm: POSE.arm.map(m => m.elements.slice()), body: POSE.body.elements.slice() };
  C.computePose(lim); const same = ref.arm.every((e, i) => e.every((v, j) => Math.abs(v - POSE.arm[i].elements[j]) < 1e-6)) && ref.body.every((v, j) => Math.abs(v - POSE.body.elements[j]) < 1e-6);
  check('limits: arm swing, arm spread, twist and pitch are clamped to the joint limits', same);
  // knee and thigh over a sweep of foot targets (including out of reach): the angles between the segments stay in range
  let kneeMax = 0, kneeMin = 9, thighMax = -9, thighMin = 9; const dn = V(0, -1, 0);
  for (let k = 0; k < 1500; k++) { const p = base(normal(rr(0, 40), rr(0, 6)), { feet: Float32Array.of(rr(-0.6, 0.6), rr(-0.1, 0.5), rr(-0.6, 0.6), rr(-0.1, 0.5)), hip: rr(0.1, 0.6), yaw: 0, align: 0, nx: 0, ny: 1, nz: 0, scale: 1 }); C.computePose(p);
    for (let s = 0; s < 2; s++) { const t = dn.clone().transformDirection(POSE.thigh[s]), sh = dn.clone().transformDirection(POSE.shin[s]); kneeMax = Math.max(kneeMax, t.angleTo(sh)); kneeMin = Math.min(kneeMin, t.angleTo(sh)); const th = Math.atan2(t.z, -t.y); thighMax = Math.max(thighMax, th); thighMin = Math.min(thighMin, th); } }
  check('limits: knee bend 0..2.45 rad, thigh swing within -0.7..2.05 rad over 1500 foot targets (some unreachable)', kneeMax <= LIMIT.knee[1] + 1e-3 && kneeMin >= -1e-3 && thighMax <= LIMIT.thigh[1] + 1e-3 && thighMin >= LIMIT.thigh[0] - 1e-3, { knee: [+kneeMin.toFixed(3), +kneeMax.toFixed(3)], thigh: [+thighMin.toFixed(3), +thighMax.toFixed(3)] }); }

// ---- 7. lift queue: a line of skiers advancing one slot at a time. Same geometry and movement as the simulation (sr-npc.js updateQueue):
// lanes 0.7 m apart, 0.95 m between places, heading turns towards the lift at rate 3, speed 1.1 m/s.
{ const N = 14, tow = { x: 0, z: -1 }, anc = { x: 0, z: 0 }, ags = Array.from({ length: N }, (_, i) => ({ id: i, x: 0, y: 0, z: 0, yaw: Math.PI, roll: 0, scale: 0.94 + (i % 4) * 0.04, mode: 'queue', pose: 'stand', gear: 'ski', phase: 0, anim: A.newAnim() }));
  const list = ags.slice(), sx = -tow.x, sz = -tow.z, qpos = (i, ag) => ({ x: anc.x + sx * i * 1.05 + (-sz) * (ag.lane * 0.7 - 0.35), z: anc.z + sz * i * 1.05 + sx * (ag.lane * 0.7 - 0.35) });
  ags.forEach((a, i) => { a.lane = i % 2; const q = qpos(N + 2 + i, a); a.x = q.x - 4; a.z = q.z + 6; });                        // arriving from the side
  const dt = 1 / 60; let overlaps = 0, steps = 0, maxSkiYaw = 0, feetMoved = 0, frames = 0, minGap = 9; const seg = (a, side, s0, s1) => [at(POSE.ski[side], 0, 0, s0), at(POSE.ski[side], 0, 0, s1)];
  const dist2 = (p1, q1, p2, q2) => { // segment-segment distance in the ground plane
    const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b; let s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0, t = (b * s + f) / e;
    if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); } return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t)); };
  for (let step = 0; step < 130 * 60; step++) {
    if (step % (6 * 60) === 0 && list.length > 8) { const a = list.shift(); a.joined = false; a.lane = list[list.length - 1].lane ^ 1; const q = qpos(list.length, a); a.x = q.x + 4; a.z = q.z + 5; list.push(a); }          // the head of the line boards: it goes to the back
    list.forEach((ag, i) => { const q = qpos(i, ag), dx = q.x - ag.x, dz = q.z - ag.z, d = Math.hypot(dx, dz); if (d > 0.05) { const mv = Math.min(d, 1.1 * dt); ag.x += dx / d * mv; ag.z += dz / d * mv; ag.pose = 'walk'; } else ag.pose = 'stand'; ag.mode = d > 0.4 && ag.joined !== true ? 'walk' : (ag.joined = true, 'queue');
      const a = Math.atan2(sx * -1, sz * -1); let df = a - ag.yaw; df = Math.atan2(Math.sin(df), Math.cos(df)); ag.yaw += df * (1 - Math.exp(-dt * 3)); });
    if (step < 50 * 60 || step % 3) { for (const ag of list) A.poseFromAgent(ag, dt, { x: 0, y: 1, z: 0 }); continue; }
    frames++; const sk = [];
    for (const ag of list) { const P = A.poseFromAgent(ag, dt, { x: 0, y: 1, z: 0 }); C.computePose(P); if (!C.POSE.skiOn) continue; maxSkiYaw = Math.max(maxSkiYaw, Math.abs(P.skiYaw)); if (P.feet && ag.anim.w < 0.02) feetMoved = Math.max(feetMoved, Math.abs(P.feet[0]), Math.abs(P.feet[1])); const sc = ag.scale * CHAR_SCALE; sk.push([0, 1].map(s => seg(ag, s, -0.67 * 1, 0.88)));
      // the tip of a ski and its tail must not touch another character's skis: 11 cm wide skis
    }
    for (let i = 0; i < sk.length; i++) for (let j = i + 1; j < sk.length; j++) for (const a of sk[i]) for (const b of sk[j]) { const d = dist2(a[0], a[1], b[0], b[1]); minGap = Math.min(minGap, d); if (d < 0.12 * 0.94) { overlaps++; if (overlaps === 1) console.log(list.map((a, k) => k + ':' + a.x.toFixed(2) + ',' + a.z.toFixed(2) + '|' + a.lane).join(' ')), console.log('     first overlap: step', step, 'agents', i, j, list[i].x.toFixed(2), list[i].z.toFixed(2), list[j].x.toFixed(2), list[j].z.toFixed(2), 'yaw', list[i].yaw.toFixed(2), list[j].yaw.toFixed(2), 'lanes', list[i].lane, list[j].lane, 'slots', JSON.stringify(qpos(i, list[i])), JSON.stringify(qpos(j, list[j]))); } }
  }
  check('queue: skis never intersect another skier\'s skis while the line advances', overlaps === 0, { frames, closest: +minGap.toFixed(3) });
  check('queue: skis steer along the travel direction (<= 0.2 rad), no stepping (the soles stay on the ground, side by side)', maxSkiYaw <= 0.2 + 1e-6 && feetMoved < 0.005, { maxSkiYaw: +maxSkiYaw.toFixed(3), feetMoved }); }

// ---- 8. cost and allocation with every M3.1 feature on: 250 characters on a slope with hand targets
{ v8.setFlagsFromString('--expose_gc'); const gc = vm.runInNewContext('gc'), nrm = { x: 0.2, y: 0.96, z: 0.1 };
  const ags = Array.from({ length: 250 }, (_, i) => ({ x: i, y: 0, z: 0, yaw: i * 0.1, roll: 0, scale: 1, mode: i % 5 === 3 ? 'queue' : 'walk', pose: ['walk', 'stand', 'ski', 'sit', 'board'][i % 5], gear: ['none', 'none', 'ski', 'none', 'board'][i % 5], phase: 0, anim: A.newAnim() }));
  for (let i = 0; i < 250; i += 7) { const P = ags[i].anim.P; P.hands = Float32Array.of(0.3, 0.5, 0.4, NaN, NaN, NaN); }
  const frame = () => { for (const a of ags) { a.z += 0.02; const P = A.poseFromAgent(a, 1 / 60, nrm); if ((a.id = (a.id || 0)) % 7 === 0) P.hands = a.anim.hh || (a.anim.hh = Float32Array.of(0.3, 0.5, 0.4, NaN, NaN, NaN)); C.computePose(P); } }, empty = () => { for (const a of ags) { a.z += 0.02; } };
  const grow = fn => { for (let i = 0; i < 200; i++) fn(); gc(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 400; i++) fn(); return process.memoryUsage().heapUsed - h0; };
  const base0 = Math.min(grow(empty), grow(empty)), posed = Math.min(grow(frame), grow(frame)), t0 = performance.now(); for (let i = 0; i < 400; i++) frame(); const ms = (performance.now() - t0) / 400, per = (posed - base0) / 400 / 250;
  check('cost: 250 characters on a slope with terrain normals and hand targets: no per-frame objects (< 32 B per character per frame)', per < 32, { bytesPerCharacterFrame: +per.toFixed(1) });
  check('cost: 250 characters pose in < 0.8 ms (Node)', ms < 0.8, { ms: +ms.toFixed(3) }); }

console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
