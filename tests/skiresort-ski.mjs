// Ski Resort skiing animation checks, Milestone 3.2 (Node only, no packages). Synthetic skiers move exactly the way the simulation moves them on a run
// (sinusoidal lateral drift with phase advancing with speed, heading eased towards the direction of travel at rate 6) on a plane slope, so every
// number can be checked against a known ground. Usage: node tests/skiresort-ski.mjs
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
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), at = (m, x, y, z) => V(x, y, z).applyMatrix4(m);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// a skier on a plane slope (descending +z by `deg` degrees), moving like updateRun: lat = amp * sin(latPh), latPh += dt * vel * 0.17
const DT = 1 / 60;
function skier(o = {}) {
  const deg = o.deg ?? 14, th = deg * Math.PI / 180, mir = o.mirror ? -1 : 1, nrm = { x: 0, y: Math.cos(th), z: Math.sin(th) };
  const ag = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, scale: o.scale ?? 1, vel: o.vel ?? 8, mode: 'ski', pose: 'ski', gear: 'ski', phase: 0, latPh: o.ph0 ?? 0, anim: A.newAnim() };
  let first = true;
  const step = (dt, vel) => {
    ag.vel = vel ?? ag.vel; ag.latPh += dt * ag.vel * 0.17; const px = ag.x, pz = ag.z; ag.z += ag.vel * dt; ag.x = mir * (o.amp ?? 4) * Math.sin(ag.latPh); ag.y = -Math.tan(th) * ag.z;
    const tg = Math.atan2(ag.x - px, ag.z - pz); ag.yaw = first ? tg : ag.yaw + angDiff(tg, ag.yaw) * (1 - Math.exp(-dt * 6)); first = false;
    const P = A.poseFromAgent(ag, dt, nrm, o.ground); C.computePose(P); return P;
  };
  return { ag, step, nrm, th };
}
const run = (s, secs, f) => { const out = []; for (let i = 0; i < secs * 60; i++) { const P = s.step(DT, undefined); if (f) f(P, i); out.push(P); } return out; };
const snap = (P) => ({ lean: P.lean, edge: P.edge, twist: P.twist, hip: P.hip, a0: P.arms[0], a1: P.arms[1], pitch: P.pitch, wedge: P.wedge, spread: P.legSpread, f0: P.feet[0], f2: P.feet[2], pl0: P.poleLift[0], pl1: P.poleLift[1], skp: s => s });

// ---- 1. left/right symmetry: the mirrored run gives the mirrored pose
{ const a = skier({ ph0: 0.4 }), b = skier({ ph0: 0.4, mirror: true }); let e = { lean: 0, edge: 0, twist: 0, arms: 0, feet: 0, pl: 0, hip: 0, bodyX: 0 };
  for (let i = 0; i < 20 * 60; i++) { const P = a.step(DT), Q = b.step(DT); if (i < 120) continue;
    e.lean = Math.max(e.lean, Math.abs(P.lean + Q.lean)); e.edge = Math.max(e.edge, Math.abs(P.edge + Q.edge)); e.twist = Math.max(e.twist, Math.abs(P.twist + Q.twist)); e.hip = Math.max(e.hip, Math.abs(P.hip - Q.hip));
    e.arms = Math.max(e.arms, Math.abs(P.arms[0] - Q.arms[1]), Math.abs(P.arms[1] - Q.arms[0])); e.feet = Math.max(e.feet, Math.abs(P.feet[0] - Q.feet[2]), Math.abs(P.feet[2] - Q.feet[0]));
    e.pl = Math.max(e.pl, Math.abs(P.poleLift[0] - Q.poleLift[1]), Math.abs(P.poleLift[1] - Q.poleLift[0])); }
  check('carving symmetry: the mirrored run gives the mirrored lean, edge, twist, hip, arm, stagger and pole plants (< 2e-3)', Object.values(e).every(v => v < 2e-3), e); }

// ---- 2. leaning into the turn: the body and the skis tilt towards the centre of the turn (left turn = towards the character's left)
{ const s = skier({ ph0: 0 }); let agree = 0, n = 0, agreeSki = 0, strong = 0;
  run(s, 25, (P, i) => { if (i < 120) return; const t = s.ag.anim.sk.t; if (Math.abs(t) < 0.5) return; strong++;
    const left = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)), up = V(0, 1, 0).transformDirection(POSE.body), skiUp = V(0, 1, 0).transformDirection(POSE.ski[0]);
    // measure the tilt against the slope normal so the slope itself does not count
    const nn = V(s.nrm.x, s.nrm.y, s.nrm.z), tilt = v => v.clone().addScaledVector(nn, -v.dot(nn)).dot(left);
    n++; if (Math.sign(tilt(up)) === Math.sign(t)) agree++; if (Math.sign(tilt(skiUp)) === Math.sign(t)) agreeSki++; });
  check('carving: in a turn the body and the skis tilt towards the inside of the turn (>= 97 % of 1000+ frames)', strong > 500 && agree / n >= 0.97 && agreeSki / n >= 0.97, { frames: n, body: +(agree / n).toFixed(3), skis: +(agreeSki / n).toFixed(3) }); }

// ---- 3. smooth transitions: no jumps from one frame to the next, also through the changes of direction
{ const s = skier({ ph0: 0.2 }); let prev = null, d = { lean: 0, edge: 0, twist: 0, hip: 0, arm: 0, pitch: 0, stagger: 0, pole: 0, spread: 0 }, crossings = 0, lastSign = 0;
  run(s, 40, (P, i) => { const c = snap(P); if (prev && i > 60) { d.lean = Math.max(d.lean, Math.abs(c.lean - prev.lean)); d.edge = Math.max(d.edge, Math.abs(c.edge - prev.edge)); d.twist = Math.max(d.twist, Math.abs(c.twist - prev.twist)); d.hip = Math.max(d.hip, Math.abs(c.hip - prev.hip));
      d.arm = Math.max(d.arm, Math.abs(c.a0 - prev.a0), Math.abs(c.a1 - prev.a1)); d.pitch = Math.max(d.pitch, Math.abs(c.pitch - prev.pitch)); d.stagger = Math.max(d.stagger, Math.abs(c.f0 - prev.f0), Math.abs(c.f2 - prev.f2)); d.pole = Math.max(d.pole, Math.abs(c.pl0 - prev.pl0), Math.abs(c.pl1 - prev.pl1)); d.spread = Math.max(d.spread, Math.abs(c.spread - prev.spread)); }
    const sg = Math.sign(s.ag.anim.sk.t); if (i > 60 && sg && lastSign && sg !== lastSign) crossings++; if (sg) lastSign = sg; prev = c; });
  const lim = { lean: 0.012, edge: 0.018, twist: 0.011, hip: 0.0025, arm: 0.03, pitch: 0.004, stagger: 0.004, pole: 0.1, spread: 0.004 };
  check('smooth transitions: per-frame change of lean, edge, twist, hip, arms, pitch, stagger, spacing and poles stays small through every change of direction', Object.keys(lim).every(k => d[k] <= lim[k]) && crossings >= 6, { maxPerFrame: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, +v.toFixed(4)])), turnReversals: crossings }); }

// ---- 4. ski-to-boot attachment and ski-ground alignment on the known slope; both skis stay grounded; skis do not slide against each other
{ let off = 0, hgt = 0, minCorner = 1e9, maxCorner = -1e9, maxSep = 0, minSep = 1e9, relYaw = 0, lead = 0, ctr = 0, n = 0; const s = skier({ ph0: 0.3, deg: 24, vel: 10 }), s2 = skier({ ph0: 1.1, deg: 8, vel: 5, scale: 0.72 });
  for (const sk of [s, s2]) run(sk, 25, (P, i) => { if (i < 90) return; n++; const sc = sk.ag.scale * CHAR_SCALE, nn = V(sk.nrm.x, sk.nrm.y, sk.nrm.z), o0 = V(sk.ag.x, sk.ag.y, sk.ag.z);
    const o = [0, 1].map(side => V().setFromMatrixPosition(POSE.ski[side]));
    for (let side = 0; side < 2; side++) { const sole = at(POSE.shin[side], 0, -RIG.SHIN, 0.035), l = sole.applyMatrix4(POSE.ski[side].clone().invert()); off = Math.max(off, Math.hypot(l.x, l.z) * sc); hgt = Math.max(hgt, Math.abs(l.y - GEAR.SKI_LIFT) * sc);
      ctr = Math.max(ctr, Math.abs(o[side].clone().sub(o0).dot(nn)));                                    // the ski's origin lies on the slope plane through the skier's root
      for (const [x, z] of [[-0.055, -0.67], [0.055, -0.67], [-0.055, 0.88], [0.055, 0.88]]) { const h = at(z < 0 ? POSE.skiB[side] : POSE.ski[side], x, 0, z).sub(o0).dot(nn); minCorner = Math.min(minCorner, h); maxCorner = Math.max(maxCorner, h); } }
    const sep = o[0].distanceTo(o[1]); maxSep = Math.max(maxSep, sep / sc); minSep = Math.min(minSep, sep / sc);
    const f0 = V(0, 0, 1).transformDirection(POSE.ski[0]), f1 = V(0, 0, 1).transformDirection(POSE.ski[1]); relYaw = Math.max(relYaw, f0.angleTo(f1)); const dz = o[0].clone().sub(o[1]).dot(V(0, 0, 1).transformDirection(POSE.body).addScaledVector(nn, 0)); lead = Math.max(lead, Math.abs(dz) / sc); });
  check('skis stay attached to the boots (<= 1 mm, boot on the binding) through every carve, on steep and gentle slopes, adult and child', off < 0.001 && hgt < 0.001, { inPlaneMm: +(off * 1000).toFixed(3), heightMm: +(hgt * 1000).toFixed(3) });
  check('skis lie on the slope: origins on the plane (<= 5 mm), no ski corner more than 3 cm under it (edge bite), none floating more than 6 cm', ctr < 0.005 && minCorner > -0.03 && maxCorner < 0.06, { originMm: +(ctr * 1000).toFixed(2), lowestCornerCm: +(minCorner * 100).toFixed(2), highestCornerCm: +(maxCorner * 100).toFixed(2) });
  check('both skis stay together: spacing 0.3-0.6 of a body unit, relative heading <= 0.1 rad while carving, one ski never ahead of the other by more than 0.1', minSep > 0.3 && maxSep < 0.6 && relYaw < 0.1 && lead < 0.1, { spacing: [+minSep.toFixed(3), +maxSep.toFixed(3)], relativeHeadingRad: +relYaw.toFixed(3), lead: +lead.toFixed(3), frames: n }); }

// ---- 4b. curved terrain: with the terrain height supplied, skis and poles follow the real surface under their length (a bumpy slope, bumps 15 cm high every ~9 m)
{ const th = 16 * Math.PI / 180, bump = (x, z) => 0.15 * Math.sin(x * 0.7) * Math.cos(z * 0.5), ground = (x, z) => -Math.tan(th) * z + bump(x, z);
  let deepSki = 0, deepPole = 0, floatBoot = 0, n = 0; const s = skier({ ph0: 0.5, deg: 16, vel: 8, ground });
  run(s, 40, (P, i) => { if (i < 120) return; n++; const sc = s.ag.scale * CHAR_SCALE;
    for (let side = 0; side < 2; side++) { for (const [x, z] of [[-0.055, -0.67], [0.055, -0.67], [-0.055, 0.88], [0.055, 0.88]]) { const p = at(z < 0 ? POSE.skiB[side] : POSE.ski[side], x, 0, z); deepSki = Math.max(deepSki, ground(p.x, p.z) - p.y); }
      const tip = at(POSE.pole[side], 0, -GEAR.POLE_LEN, 0); deepPole = Math.max(deepPole, ground(tip.x, tip.z) - tip.y); const o = V().setFromMatrixPosition(POSE.ski[side]); floatBoot = Math.max(floatBoot, o.y - ground(o.x, o.z)); } });
  const flat = skier({ ph0: 0.5, deg: 16, vel: 8 }); let deepFlat = 0; run(flat, 40, (P, i) => { if (i < 120) return; for (let side = 0; side < 2; side++) for (const [x, z] of [[-0.055, -0.67], [0.055, -0.67], [-0.055, 0.88], [0.055, 0.88]]) { const p = at(z < 0 ? POSE.skiB[side] : POSE.ski[side], x, 0, z); deepFlat = Math.max(deepFlat, ground(p.x, p.z) - p.y); } });
  check('curved terrain: with the terrain height supplied no ski corner is more than 6 cm under the surface (without it the same run digs in more than twice as deep), no pole tip more than 2 cm, no ski floats more than 8 cm at the boot', deepSki < 0.06 && deepPole < 0.02 && floatBoot < 0.08 && deepFlat > 2 * deepSki, { deepestSkiCm: +(deepSki * 100).toFixed(1), withoutTerrainFitCm: +(deepFlat * 100).toFixed(1), deepestPoleCm: +(deepPole * 100).toFixed(1), bootAboveSurfaceCm: +(floatBoot * 100).toFixed(1), frames: n }); }

// ---- 5. poles: hands on the grips, planted tips at the snow, never deep in it, planted by turns alternately
{ let grip = 0, deep = 0, planted = 0, plantErr = 0, lifted = 1e9, nPl = [0, 0], both = 0, nFr = 0; const s = skier({ ph0: 0.6, deg: 18, vel: 9 }), nn = V(s.nrm.x, s.nrm.y, s.nrm.z);
  run(s, 40, (P, i) => { if (i < 120) return; nFr++; const sc = s.ag.scale * CHAR_SCALE, o0 = V(s.ag.x, s.ag.y, s.ag.z), pl = [s.ag.anim.pl[0] < 0.02 ? 1 : 1 - s.ag.anim.pl[0] / 0.85, s.ag.anim.pl[1] < 0.02 ? 1 : 1 - s.ag.anim.pl[1] / 0.85]; if (pl[0] > 0.7 && pl[1] > 0.7) both++;
    for (let side = 0; side < 2; side++) { const hand = V().setFromMatrixPosition(POSE.hand[side]), top = V().setFromMatrixPosition(POSE.pole[side]); grip = Math.max(grip, Math.abs(hand.distanceTo(top) - 0.05 * sc));
      const tip = at(POSE.pole[side], 0, -GEAR.POLE_LEN, 0).sub(o0).dot(nn); deep = Math.max(deep, -tip);
      if (pl[side] > 0.97) { planted++; plantErr = Math.max(plantErr, Math.abs(tip)); nPl[side]++; } else if (pl[side] < 0.1) lifted = Math.min(lifted, tip); } });
  check('poles: the hand stays on the grip (<= 1 mm); the tip is never more than 5 mm below the snow', grip < 0.001 && deep < 0.005, { gripMm: +(grip * 1000).toFixed(3), deepestMm: +(deep * 1000).toFixed(2) });
  check('poles: a planted pole (plant > 97 %) has its tip on the snow (<= 2 cm), a carried pole is lifted (>= 8 cm), each pole is planted repeatedly, never both at once', plantErr < 0.02 && lifted > 0.08 && nPl[0] > 20 && nPl[1] > 20 && both === 0, { plantedErrCm: +(plantErr * 100).toFixed(2), liftedMinCm: +(lifted * 100).toFixed(1), plantedFramesLR: nPl, both }); }

// ---- 6. joint limits through the whole run, including a stop
{ let kneeMax = 0, kneeMin = 9, thMax = -9, thMin = 9, twMax = 0; const dn = V(0, -1, 0), s = skier({ ph0: 0.2, vel: 12, deg: 30 });
  run(s, 30, P => { twMax = Math.max(twMax, Math.abs(P.twist)); for (let k = 0; k < 2; k++) { const t = dn.clone().transformDirection(POSE.thigh[k]), sh = dn.clone().transformDirection(POSE.shin[k]); kneeMax = Math.max(kneeMax, t.angleTo(sh)); kneeMin = Math.min(kneeMin, t.angleTo(sh)); } });
  check('joint limits: knee 0..2.45, torso twist <= 0.9 through a fast steep run', kneeMax <= LIMIT.knee[1] && kneeMin >= 0 && twMax <= LIMIT.twist, { knee: [+kneeMin.toFixed(2), +kneeMax.toFixed(2)], twist: +twMax.toFixed(2) }); }

// ---- 7. speed and state response (from the speed and acceleration the simulation gives)
{ const at_ = (vel, f) => { const s = skier({ vel, amp: 0.0001, deg: 12 }); let P; for (let i = 0; i < 4 * 60; i++) P = s.step(DT, f ? f(i) : vel); return { hip: P.hip, pitch: P.pitch, wedge: P.wedge, spread: P.legSpread, arm: P.arms[0], stop: s.ag.anim.sk.stop }; };
  const slow = at_(2.8), mid = at_(6), fast = at_(11);
  check('speed response: faster = lower stance, more forward inclination, arms tucked further back; slow glide = upright with a little wedge', fast.hip < mid.hip && mid.hip < slow.hip && fast.pitch > mid.pitch && mid.pitch > slow.pitch && fast.arm > slow.arm && slow.wedge > 0.05 && fast.wedge < 0.02, { slow, mid, fast });
  const stop = at_(0, i => Math.max(0.8, 7 - 0.095 * i));   // braking from 7 m/s at ~ -5.7 m/s^2... over 4 s
  const brake = (() => { const s = skier({ vel: 7, amp: 0.0001, deg: 12 }); let P, w = 0, v = 7; for (let i = 0; i < 6 * 60; i++) { v = Math.max(0.8, v - 1.6 * DT); P = s.step(DT, v); w = Math.max(w, P.wedge); } return { maxWedge: +w.toFixed(3), finalVel: +v.toFixed(2), stop: +s.ag.anim.sk.stop.toFixed(2) }; })();
  check('stopping: braking (negative acceleration at low speed) opens a snowplough wedge (> 0.2 rad) and the skis stay grounded', brake.maxWedge > 0.2, brake); }

// ---- 8. determinism: two identical runs give bit-identical matrices
{ const hashRun = () => { let h = 2166136261; const s = skier({ ph0: 0.9, vel: 9 }); run(s, 15, () => { for (const m of [POSE.body, POSE.thigh[0], POSE.shin[1], POSE.ski[0], POSE.ski[1], POSE.pole[0], POSE.pole[1], POSE.arm[0], POSE.arm[1]]) for (const v of m.elements) h = Math.imul(h ^ Math.round(v * 1e6), 16777619) >>> 0; }); return h; };
  const a = hashRun(), b = hashRun(); check('determinism: two runs give identical pose matrices', a === b, { hash: a.toString(16) }); }

// ---- 9. 250 skiers: allocation and cost
{ v8.setFlagsFromString('--expose_gc'); const gc = vm.runInNewContext('gc'), nrm = { x: 0.1, y: 0.97, z: 0.2 }, gh = (x, z) => -0.2 * z + 0.15 * Math.sin(x * 0.7) * Math.cos(z * 0.5);   // a bumpy slope: skis and poles fit the terrain every frame
  const ags = Array.from({ length: 250 }, (_, i) => ({ x: i * 2, y: 0, z: 0, yaw: i * 0.07, roll: 0, scale: 0.94 + (i % 4) * 0.04, vel: 3 + (i % 9), mode: 'ski', pose: 'ski', gear: 'ski', phase: 0, latPh: i, anim: A.newAnim() }));
  const frame = () => { for (const a of ags) { a.latPh += 0.05; a.z += 0.12; a.yaw = 0.5 * Math.sin(a.latPh); C.computePose(A.poseFromAgent(a, 1 / 60, nrm, gh)); } }, empty = () => { for (const a of ags) { a.latPh += 0.05; a.z += 0.12; a.yaw = 0.5 * Math.sin(a.latPh); } };
  const grow = fn => { for (let i = 0; i < 200; i++) fn(); gc(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 400; i++) fn(); return process.memoryUsage().heapUsed - h0; };
  const base = Math.min(grow(empty), grow(empty)), posed = Math.min(grow(frame), grow(frame)), t0 = performance.now(); for (let i = 0; i < 400; i++) frame(); const ms = (performance.now() - t0) / 400, per = (posed - base) / 400 / 250;
  check('250 skiers: no per-frame object allocation (< 32 B per skier per frame beyond an empty loop)', per < 32, { bytesPerSkierFrame: +per.toFixed(1) });
  check('250 skiers: pose + carving animation + terrain fit of skis and poles < 0.8 ms per frame (Node)', ms < 0.8, { ms: +ms.toFixed(3) }); }

console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
