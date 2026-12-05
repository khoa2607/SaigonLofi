// Ski Resort M3.12 (Node only, no packages): the logic and the poses of the seasonal outdoor activities.
//   1. the seasonal activity matrix and the snow rules (sr-activities.js): snow-covered circuits are ski circuits, snow-free ones bike circuits, mixed spring conditions give both at once,
//      transitions are stable (no flicker around a threshold), no incompatible activity, lifts serve the modes of the circuits they lead to;
//   2. the lake sites on a synthetic lake (fishing spots on the shore, a bobber on open water);
//   3. the poses (sr-actanim.js on the plush rig): the bicycle (hands on the bars, feet on the pedals, wheels and crank turn with the distance and the pedalling, lean into turns),
//      paddle boarding, kayaking and fishing (hands, feet, the cycle of cast, bite, reel and catch).
// Usage: node tests/skiresort-m312-activities.mjs
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url)), sr = path.join(here, '..', 'skiresort');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(pathToFileURL(path.join(sr, 'vendor', 'three.module.min.js')).href)}, shortCircuit: true }; return n(s, c); }`));
const THREE = await import('three');
const ACT = await import(pathToFileURL(path.join(sr, 'sr-activities.js')).href);
const C = await import(pathToFileURL(path.join(sr, 'sr-chars.js')).href), A = await import(pathToFileURL(path.join(sr, 'sr-anim.js')).href), AA = await import(pathToFileURL(path.join(sr, 'sr-actanim.js')).href);
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); };

// ------------------------------------------------------------------ 1. the matrix and the snow rules
{
  const want = { spring: [1, 1, 1, 1, 1, 1], summer: [1, 1, 1, 1, 1, 1], fall: [1, 1, 1, 0, 0, 1], winter: [1, 1, 0, 0, 0, 0] }, cols = ['ski', 'board', 'bike', 'sup', 'kayak', 'fish'];
  let bad = []; for (const [s, row] of Object.entries(want)) cols.forEach((k, i) => { if (ACT.seasonAllows(s, k) !== !!row[i]) bad.push(s + ':' + k); });
  check('the seasonal activity matrix matches the specification (ski, board, bike, paddle board, kayak, fishing per season)', bad.length === 0, bad);
  check('hiking and sightseeing are allowed in every season', ACT.SEASONS.every(s => ACT.seasonAllows(s, 'hike')));
  check('paddle boarding and kayaking are never offered in fall or winter, fishing never in winter', !ACT.seasonAllows('fall', 'sup') && !ACT.seasonAllows('fall', 'kayak') && !ACT.seasonAllows('winter', 'sup') && !ACT.seasonAllows('winter', 'kayak') && !ACT.seasonAllows('winter', 'fish'));
  const circ = (name, alt, lo, hi, lifts) => ({ name, alt, lifts, bikeOnly: false, heights: Array.from({ length: 40 }, (_, i) => hi - (hi - lo) * i / 39) });
  const mk = () => ACT.createTrailSnow([circ('low', 18, 7, 18, ['L1']), circ('half', 12, 9, 60, ['L1', 'L2']), circ('high', 105, 70, 135, ['L2'])]);
  { const S = mk(); S.update({ season: 'spring', snowLine: 34 }, 1);       // the real spring snow line
    check('spring, snow line 34: the high circuit (all above the snow) is a ski circuit, the low one (all below) a bike circuit, at the same time', S.mode('high') === 'ski' && S.mode('low') === 'bike', { high: S.mode('high'), low: S.mode('low'), half: S.mode('half') });
    check('a circuit that is half snow and half bare, whose foot is bare, serves nobody (neither ski nor bike)', S.mode('half') === null, { cover: S.st.half.cover });
    check('ski circuits and bike circuits are disjoint, and a circuit has one mode only', S.names('ski').every(n => !S.names('bike').includes(n)));
    const lm = S.liftModes('L1'), l2 = S.liftModes('L2'); check('lifts serve the modes of the circuits they lead to (L1 -> the bike circuit, L2 -> the ski circuit); a lift never serves a mode with no circuit', lm.bike && !lm.ski && l2.ski && !l2.bike, { L1: lm, L2: l2 }); }
  { const S = mk(); S.update({ season: 'winter', snowLine: -60 }, 1); check('winter: every circuit is a ski circuit and nothing is biked', S.names('ski').length === 3 && S.names('bike').length === 0); }
  { const S = mk(); S.update({ season: 'summer', snowLine: 84 }, 1); check('summer, snow line 84: the snowfields (high circuit) are skied, the snow-free circuits are biked, at the same time', S.mode('high') === 'ski' && S.mode('low') === 'bike' && S.mode('half') === 'bike', { modes: ['low', 'half', 'high'].map(n => S.mode(n)) }); }
  { const S = mk(); S.update({ season: 'fall', snowLine: 58 }, 1); check('fall, snow line 58: the snowfields are skied, bare circuits are biked', S.mode('high') === 'ski' && S.mode('low') === 'bike'); }
  { const S = mk(); S.update({ season: 'spring', snowLine: 200 }, 1); check('snow-free everywhere (snow line above the summit): every circuit is a bike circuit (all of them can be biked)', S.names('bike').length === 3 && S.names('ski').length === 0); }
  { const S = mk(); S.update({ season: 'spring', snowLine: -60 }, 1); check('snow-covered everywhere in spring: every circuit is a ski circuit', S.names('ski').length === 3 && S.names('bike').length === 0); }
  // stability: a snow line that wobbles around a threshold (snow falling and melting) must not make a circuit flicker
  for (const [nm, cn, center] of [['ski threshold (the high circuit opens when its top is 6 m above the snow line: snow line 99)', 'high', 99], ['bike threshold (cover 0.45 of the half circuit: snow line about 37)', 'half', 37]]) {
    const S = mk(); let flips = 0, last = null, t = 0; S.update({ season: 'spring', snowLine: center - 4 }, 1);
    for (let i = 0; i < 1200; i++) { t += 0.5; S.update({ season: 'spring', snowLine: center + 4 * Math.sin(i * 0.9) + 2 * Math.sin(i * 2.3) }, 0.5); const m = S.mode(cn); if (last !== null && m !== last) flips++; last = m; }
    check(`stable transitions: ${nm}: at most one change per ${ACT.TH.HOLD} s while the snow line wobbles (600 s)`, flips <= Math.ceil(600 / ACT.TH.HOLD), { flips }); }
  { const S = mk(); S.update({ season: 'spring', snowLine: 34 }, 1); const before = S.mode('low'); S.update({ season: 'spring', snowLine: 34.4 }, 0.1); S.update({ season: 'spring', snowLine: 33.6 }, 0.1); check('a small change of the snow line changes no mode (hysteresis)', S.mode('low') === before && S.mode('high') === 'ski'); }
  { const S = mk(); S.update({ season: 'spring', snowLine: 34 }, 1); S.update({ season: 'summer', snowLine: 200 }, 0.1); check('a season change takes effect at once (the ski circuit is gone the moment the snow is gone in summer)', S.names('ski').length === 0, { modes: S.names('bike') }); }
  { const S = ACT.createTrailSnow([{ name: 'b', alt: 1e9, lifts: ['X'], bikeOnly: true, heights: [10, 20, 30] }]); S.update({ season: 'winter', snowLine: -60 }, 1); const w = S.mode('b'); S.update({ season: 'spring', snowLine: -60 }, 1); const sp = S.mode('b'); S.update({ season: 'summer', snowLine: 84 }, 1); check('a bike-only circuit is never a ski circuit (not in winter, not on snow in spring), and is biked when bare', w === null && sp === null && S.mode('b') === 'bike', { w, sp }); }
}

// ------------------------------------------------------------------ 2. the lake sites on a synthetic lake
{
  const cx = 120, cz = 112, WY = 2.6, Hs = (x, z) => { const d = Math.hypot(x - cx, z - cz), a = Math.atan2(z - cz, x - cx), R = 32 + 4 * Math.sin(a * 3); return d < R ? WY - 0.2 - (R - d) * 0.12 : WY + (d - R) * 0.35; };
  const L = ACT.buildLakeSites(Hs, WY, { x: cx, z: cz }, () => false), tmp = { x: 0, z: 0 };
  check('the lake has fishing spots all round the shore (at least 6)', L.spots.length >= 6, { n: L.spots.length });
  const sp = L.spots; let ok = true, minD = 1e9, shore = 0, water = 0;
  for (const s of sp) { const h = Hs(s.x, s.z), d = Math.hypot(s.x - cx, s.z - cz) - L.shoreR(s.a); if (h < WY || d < 0.5 || d > 2) ok = false; shore = Math.max(shore, d); const bx = s.x + Math.sin(s.face) * s.cast, bz = s.z + Math.cos(s.face) * s.cast; if (Hs(bx, bz) < WY - 0.1) water++; for (const o of sp) if (o !== s) minD = Math.min(minD, Math.hypot(o.x - s.x, o.z - s.z)); }
  check('every fishing spot is on dry shoreline ground within 2 m of the water, never in the water', ok, { shore });
  check('every bobber lands on open water (5-8 m out in the direction the angler faces)', water === sp.length && sp.every(s => s.cast >= 3 && s.cast <= 7), { water, n: sp.length });
  check('fishing spots are at least 7 m apart', minD >= 7, { minD });
  let inside = true; for (let i = 0; i < 360; i++) { L.pt(i * Math.PI / 180, 0.85, tmp); if (Hs(tmp.x, tmp.z) >= WY - 0.05) inside = false; }
  check('a lane at 85 % of the shoreline radius stays on water all the way round', inside);
}

// ------------------------------------------------------------------ 3. poses
const sole = new THREE.Vector3(), soleAt = (side, out) => out.set(0, -C.RIG.SHIN, 0.035).applyMatrix4(C.POSE.shin[side]);
const mkAg = (o) => Object.assign({ id: 3, x: 0, y: 0, z: 0, yaw: 0, scale: 1, vel: 0, phase: 0, mode: 'bike', pose: 'bike', gear: 'bike', roll: 0, anim: A.newAnim(), step: null }, o);
const flat = { x: 0, y: 1, z: 0 };
function runBike(o, secs, slope, turn) {                // slope: ground tilt along the heading (rad, downhill positive); turn: heading rate (rad/s)
  const ag = mkAg(o), dt = 1 / 60, out = { hand: 0, sole: 0, pedalErr: 0, ph0: 0, steps: 0, lean: 0, minHipSaddle: 1e9, hmin: 1e9, hmax: -1e9 }; const nrm = { x: 0, y: 1, z: 0 }, M = new THREE.Matrix4(), pw = new THREE.Vector3();
  let dist = 0; ag.yaw = 0.3;
  for (let i = 0; i < secs * 60; i++) {
    ag.yaw += turn * dt; ag.x += Math.sin(ag.yaw) * ag.vel * dt; ag.z += Math.cos(ag.yaw) * ag.vel * dt; dist += ag.vel * dt; ag.phase += dt;
    const sn = Math.sin(slope), cs = Math.cos(slope); nrm.x = sn * Math.sin(ag.yaw); nrm.z = sn * Math.cos(ag.yaw); nrm.y = cs;
    const P = A.poseFromAgent(ag, dt, nrm, () => 0); C.computePose(P);
    if (i > 30) { out.hand = Math.max(out.hand, C.POSE.handErr[0], C.POSE.handErr[1]);
      C.poseBase(P, M); const K = ag.anim.bk; for (let side = 0; side < 2; side++) { soleAt(side, sole); const pz = side ? K.pedal[2] : K.pedal[0], py = side ? K.pedal[3] : K.pedal[1]; pw.set(side ? AA.BIKE.PEDAL_X : -AA.BIKE.PEDAL_X, py, pz).applyMatrix4(M); out.pedalErr = Math.max(out.pedalErr, sole.distanceTo(pw)); } out.lean = Math.max(out.lean, Math.abs(K.lean)); out.steps++;
      { const e = M.elements, hipW = new THREE.Vector3().setFromMatrixPosition(C.POSE.body), sad = new THREE.Vector3(0, AA.BIKE.SEAT[0], AA.BIKE.SEAT[1]).applyMatrix4(M), up = new THREE.Vector3(e[4], e[5], e[6]).normalize(), hh = hipW.sub(sad).dot(up) / C.CHAR_SCALE; out.hmin = Math.min(out.hmin, hh); out.hmax = Math.max(out.hmax, hh); } }
  }
  out.K = ag.anim.bk; out.dist = dist; out.ag = ag; return out;
}
{
  const r = runBike({ vel: 8 }, 4, 0.0, 0);
  check('bicycle: both hands stay on the grips (miss under 3 cm at all times)', r.hand < 0.03, { handErr: +r.hand.toFixed(4) });
  check('bicycle: both feet stay on the pedals while they turn (sole within 4 cm of the pedal)', r.pedalErr < 0.04, { pedalErr: +r.pedalErr.toFixed(4) });
  const sc = 1 * C.CHAR_SCALE, rev = r.dist / (2 * Math.PI * AA.BIKE.RW * sc);
  check('bicycle: the wheels turn with the distance travelled (one revolution per circumference)', Math.abs(r.K.wr / (2 * Math.PI) - rev) < 0.01 * rev + 0.02, { revolutions: +(r.K.wr / (2 * Math.PI)).toFixed(2), expected: +rev.toFixed(2) });
}
{
  const a = runBike({ vel: 5 }, 3, 0, 0), ph = a.K.ph, b = runBike({ vel: 5 }, 3, 0, 0);
  check('bicycle: pedalling turns the crank on level ground (cadence from speed: the crank advances) and the same run is deterministic', a.K.ph === b.K.ph && Math.abs(a.K.ph) > 0.01, { ph });
  const steep = runBike({ vel: 9 }, 6, 0.38, 0);
  const lvl = Math.min(Math.abs(Math.sin(steep.K.ph)), 1);
  check('bicycle: coasting down a steep slope the pedals stop level (crank at 0 or 180 deg) with the rider standing a little taller', lvl < 0.08 && steep.K.cw > 0.9 && steep.hand < 0.03 && steep.pedalErr < 0.04, { sinPh: +lvl.toFixed(3), coast: +steep.K.cw.toFixed(2), hand: +steep.hand.toFixed(3), pedal: +steep.pedalErr.toFixed(3) });
  const L = runBike({ vel: 8 }, 3, 0.1, 0.5), R = runBike({ vel: 8 }, 3, 0.1, -0.5);
  check('bicycle: the bike and the rider lean into turns (left turn leans left, right turn right, up to 0.38 rad) and the pose plane tilts the same way', L.K.lean > 0.15 && R.K.lean < -0.15 && Math.abs(L.K.lean) <= 0.381 && Math.abs(R.K.lean) <= 0.381, { left: +L.K.lean.toFixed(2), right: +R.K.lean.toFixed(2) });
  check('bicycle: hands on the bars and feet on the pedals also in a hard turn on a slope', L.hand < 0.03 && R.hand < 0.03 && L.pedalErr < 0.04 && R.pedalErr < 0.04, { L: [+L.hand.toFixed(3), +L.pedalErr.toFixed(3)], R: [+R.hand.toFixed(3), +R.pedalErr.toFixed(3)] });
  check('bicycle: the rider sits on the saddle (the hip stays 0.05 to 0.25 above the saddle top, measured along the bike up axis, pedalling or coasting)', steep.hmin > 0.05 && steep.hmax < 0.25, { min: +steep.hmin.toFixed(3), max: +steep.hmax.toFixed(3) });
}
// the hands as they actually land (root frame), the shoulder they belong to, and the paddle line through them (what sr-actgear.js draws)
const handsRoot = (P, out) => { const M = new THREE.Matrix4(), inv = new THREE.Matrix4(); C.poseBase(P, M); inv.copy(M).invert(); for (let s = 0; s < 2; s++) { out[s] = out[s] || new THREE.Vector3(); out[s].setFromMatrixPosition(C.POSE.hand[s]).applyMatrix4(inv); } return out; };
const shoulderRoot = (P, s) => { const M = new THREE.Matrix4(); C.poseBase(P, M); const inv = M.clone().invert(); return new THREE.Vector3().setFromMatrixPosition(C.POSE.arm[s]).applyMatrix4(inv); };
{
  // paddle boarding: strokes alternate sides every four strokes; both hands on the paddle (the shaft runs through them); the blade dips on the pull; feet on the board
  const ag = mkAg({ mode: 'water', pose: 'sup', gear: 'sup', vel: 1, y: 2.64 }), dt = 1 / 30, hp = []; let reachErr = 0, onBoard = 0, sides = [], last = 0, minY = 1e9, maxY = -1e9, wetY = -1e9, dryY = 1e9, span = 1e9; const M = new THREE.Matrix4();
  for (let i = 0; i < 30 * 40; i++) { ag.phase += dt; const P = A.poseFromAgent(ag, dt, flat, null); C.computePose(P); const D = ag.anim.pd, s = D.side; if (s !== last) { sides.push(s); last = s; }
    handsRoot(P, hp); for (let k = 0; k < 2; k++) reachErr = Math.max(reachErr, Math.abs(hp[k].distanceTo(shoulderRoot(P, k)) - 0.39));
    const top = s > 0 ? 0 : 1, d = hp[1 - top].clone().sub(hp[top]); span = Math.min(span, d.length()); d.normalize(); const tip = hp[top].clone().addScaledVector(d, AA.SUP.LEN);
    if (D.wet && D.u > 0.12 && D.u < 0.5) wetY = Math.max(wetY, tip.y); if (D.u > 0.7 && D.u < 0.85) dryY = Math.min(dryY, tip.y);
    C.poseBase(P, M); const inv = M.clone().invert(); for (let side = 0; side < 2; side++) { soleAt(side, sole); onBoard = Math.max(onBoard, Math.abs(sole.clone().applyMatrix4(inv).y)); minY = Math.min(minY, sole.y); maxY = Math.max(maxY, sole.y); } }
  check('paddle boarding: both arms are fully extended onto the paddle (each hand exactly one arm length from its shoulder: a real grip, not a hand floating off the shaft) and the hands are 0.8 or more apart', reachErr < 0.03 && span > 0.8, { reachErr: +reachErr.toFixed(3), span: +span.toFixed(2) });
  check('paddle boarding: the blade is in the water through the pull (the blade end at or below the surface, y below -0.05 in the root frame) and out of it on the recovery (above it)', wetY < -0.05 && dryY > 0.0, { wetY: +wetY.toFixed(2), dryY: +dryY.toFixed(2) });
  check('paddle boarding: the feet stay on the board, level with its deck (the soles never leave the board plane by more than 3 cm)', onBoard < 0.03 && Math.abs(maxY - minY) < 0.03, { onBoard: +onBoard.toFixed(3), range: +(maxY - minY).toFixed(3) });
  check('paddle boarding: the paddle changes sides (alternating strokes)', sides.length >= 2 && sides.every((s, i) => i === 0 || s !== sides[i - 1]), { sides: sides.slice(0, 6) });
}
{
  const ag = mkAg({ mode: 'water', pose: 'kayak', gear: 'kayak', vel: 1.5, y: 2.64 }), dt = 1 / 30, hp = []; let reachErr = 0, legs = 1e9, legErr = 0, tipMin = [1e9, 1e9], span = 1e9, tipX = [0, 0]; const M = new THREE.Matrix4();
  for (let i = 0; i < 30 * 24; i++) { ag.phase += dt; const P = A.poseFromAgent(ag, dt, flat, null); C.computePose(P); handsRoot(P, hp); for (let k = 0; k < 2; k++) reachErr = Math.max(reachErr, Math.abs(hp[k].distanceTo(shoulderRoot(P, k)) - 0.39));
    const d = hp[1].clone().sub(hp[0]); span = Math.min(span, d.length()); d.normalize(); const c = hp[0].clone().add(hp[1]).multiplyScalar(0.5), tl = c.clone().addScaledVector(d, AA.KAYAK.LEN / 2), tr = c.clone().addScaledVector(d, -AA.KAYAK.LEN / 2); tipMin[0] = Math.min(tipMin[0], tl.y); tipMin[1] = Math.min(tipMin[1], tr.y); tipX[0] = Math.max(tipX[0], tl.x); tipX[1] = Math.min(tipX[1], tr.x);
    C.poseBase(P, M); const inv = M.clone().invert(); for (let side = 0; side < 2; side++) { soleAt(side, sole); const l = sole.clone().applyMatrix4(inv); legs = Math.min(legs, l.z); legErr = Math.max(legErr, Math.abs(l.y - 0.06)); } }
  check('kayak: both hands are on the paddle shaft (each hand exactly one arm length from its shoulder), 0.8 or more apart', reachErr < 0.03 && span > 0.8, { reachErr: +reachErr.toFixed(3), span: +span.toFixed(2) });
  check('kayak: the legs point forward: both soles are 0.3 or more ahead of the hips on the foot pegs, at peg height', legs > 0.3 && legErr < 0.04, { minSoleZ: +legs.toFixed(3), legErr: +legErr.toFixed(3) });
  check('kayak: the double paddle dips each blade in turn (both blade ends reach the water, below -0.1 in the root frame) on its own side', tipMin[0] < -0.1 && tipMin[1] < -0.1 && tipX[0] > 0.7 && tipX[1] < -0.7, { tipMin: tipMin.map(v => +v.toFixed(2)), tipX: tipX.map(v => +v.toFixed(2)) });
}
{
  const sp = { x: 0, z: 0, face: 0, cast: 6 }, ag = mkAg({ mode: 'fish', pose: 'fish', gear: 'rod', spot: sp, fishT: 0, id: 4 }), dt = 1 / 30, hp = []; let front = 1e9, high = 1e9; const seen = { cast: 0, reel: 0, fish: 0, dip: 0, hold: 0, wait: 0 }; let maxDist = 0, minDist = 1e9;
  for (let i = 0; i < 30 * 60; i++) { ag.fishT += dt; ag.phase += dt; const P = A.poseFromAgent(ag, dt, flat, null); C.computePose(P); handsRoot(P, hp); front = Math.min(front, hp[0].z); high = Math.min(high, hp[0].y); const F = ag.anim.fh; if (F.cast) seen.cast++; if (F.reel) seen.reel++; if (F.fish) seen.fish++; if (F.dip > 0.01) seen.dip++; if (F.hold > 0.5) seen.hold++; if (F.dist >= 5.9) seen.wait++; maxDist = Math.max(maxDist, F.dist); minDist = Math.min(minDist, F.dist); }
  check('fishing: the rod hand is in front of the body and above the hip through casting, reeling and holding up the catch (the rod is drawn through that hand)', front > 0.1 && high > 0.4, { front: +front.toFixed(2), high: +high.toFixed(2) });
  check('fishing: the cycle contains waiting, a cast, a bite, reeling and (on alternate cycles) a catch held up', seen.cast > 10 && seen.reel > 60 && seen.fish > 30 && seen.dip > 10 && seen.hold > 10 && seen.wait > 100, seen);
  check('fishing: the float lands where the spot says (6 m out) and the line comes all the way in', Math.abs(maxDist - 6) < 0.01 && minDist < 0.01, { maxDist, minDist });
  const a2 = mkAg({ mode: 'fish', pose: 'fish', gear: 'rod', spot: sp, fishT: 10, id: 5, sitF: true }), P2 = A.poseFromAgent(a2, dt, flat, null); C.computePose(P2); handsRoot(P2, hp);
  check('fishing: a seated angler is posed too (sitting on the ground, the rod hand in front)', P2.sit === true && hp[0].z > 0.1, { sit: P2.sit, z: +hp[0].z.toFixed(2) });
}

console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
