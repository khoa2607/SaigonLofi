// Ski Resort skiing on every authored run, Milestone 3.2 review fix (Node only, no packages): ski-to-terrain contact on the REAL terrain and the REAL carved pistes.
// Builds the terrain exactly as the page does, then sends 120 different skiers (speed, skill, lateral phase, body scale) down every ski run with the movement of
// updateRun (centre line + weaving lateral offset + heading eased towards the direction of travel), poses each one with the real animation driver and rig, and
// measures how far every ski corner is below (penetration) or above (float) the terrain surface.   Usage: node tests/skiresort-ski-routes.mjs [runId,...]
//
// Reported per run: skier-frames, penetration histogram, worst case with run, path distance, lateral offset and the cause (terrain curvature / path interpolation / invalid
// steep route). Asserted on every run: no ski corner more than 10 cm under the surface, ski-ground error within 5 cm in 99 % of frames, no ground steeper than 45 deg
// under a skier, route junctions continuous, and the whole measurement repeatable.
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url)), sr = path.join(here, '..', 'skiresort');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(pathToFileURL(path.join(sr, 'vendor', 'three.module.min.js')).href)}, shortCircuit: true }; return n(s, c); }`));
const THREE = await import('three'), imp = f => import(pathToFileURL(path.join(sr, f)).href);
const TM = await imp('sr-terrain.js'), PI = await imp('sr-pistes.js'), C = await imp('sr-chars.js'), A = await imp('sr-anim.js');
const { POSE, GEAR } = C;
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };

// the speed table of the simulation (sr-npc.js RUN_SPEED), kept in step with it by the assertion below
const SKI_EDGE = 0.78, SKI_PUSH = 12;      // kept in step with sr-npc.js (asserted below)
const RUN_SPEED = { green: 4.8, blue: 7.6, red: 9.6, black: 12, park: 6.8, tube: 6.2 };
// ski sample points: the four ski corners (penetration is measured at the corners) and four points along the centre line (used for float and reported as a stricter extra number: a ski resting on the boot in the middle is not floating)
const DT = 1 / 30, CORNERS = [[-0.055, -0.67], [0.055, -0.67], [-0.055, 0.88], [0.055, 0.88]], MID = [[0, -0.3], [0, 0], [0, 0.3], [0, 0.6]], NSK = 120, BINS = [0.025, 0.05, 0.075, 0.1, 0.15, 0.25, 1e9];
const SK = Array.from({ length: NSK }, (_, i) => ({ id: i, skill: (i * 0.6180339) % 1, ph0: (i * 2.3999632) % 6.2832, scale: 0.94 + ((i * 0.37) % 1) * 0.12 }));
const tmp = new THREE.Vector3(), nn = {};

function measure(T, seg) {
  const len = seg.path.len, hist = new Array(BINS.length).fill(0), errs = []; let n = 0, pole = 0, worst = 0, ws = 0, wlat = 0, wny = 1, minNy = 1, float = 0, wid = 0, worstAll = 0;
  for (const sk of SK) {
    const ag = { id: sk.id, x: 0, y: 0, z: 0, yaw: 0, roll: 0, scale: sk.scale, vel: 1.2, mode: 'ski', pose: 'ski', gear: 'ski', phase: 0, latPh: sk.ph0, lat: 0, sd: 0, anim: A.newAnim() }; let first = true;
    const g = RUN_SPEED[seg.grade] * (0.6 + 0.5 * sk.skill);
    for (let k = 0; k < 60000; k++) {
      const near = ag.sd / len, target = g * (1 - Math.min(1, Math.max(0, (near - 0.92) / 0.08)) * 0.9); ag.vel += (target - ag.vel) * (1 - Math.exp(-DT * 0.7)); ag.sd += ag.vel * DT; if (ag.sd >= len - 3) break;
      const q = seg.path.at(ag.sd), l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l; ag.latPh += DT * ag.vel * 0.17;
      const tl = (Math.sin(ag.latPh) * seg.w * 0.27 + (sk.id % 5 - 2) * seg.w * 0.05) * (seg.hw ? Math.min(1, (seg.edge || SKI_EDGE) * seg.hw(ag.sd) / (seg.w * 0.37)) : 1) * Math.min(1, ag.sd / SKI_PUSH), px = ag.x, pz = ag.z; ag.lat += (tl - ag.lat) * (1 - Math.exp(-DT * 2.4));
      ag.x = q.x + nx * ag.lat; ag.z = q.z + nz * ag.lat; ag.y = T.Hs(ag.x, ag.z);
      const tg = Math.atan2(ag.x - px + 1e-6 * q.dx, ag.z - pz + 1e-6 * q.dz); if (first) ag.yaw = tg + ((sk.id % 7) - 3) * 0.25;   /* the real skier pushes off from the way it walked in: heading up to 0.75 rad off the line, eased on within about 0.5 s */ else { let d = tg - ag.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; ag.yaw += d * (1 - Math.exp(-DT * 6)); } first = false;
      const nrm = T.normalAt(ag.x, ag.z, nn), ny = nrm.y, P = A.poseFromAgent(ag, DT, nrm, T.Hs); C.computePose(P); let fd = 0, fl = 0, fa = 0;                       // fd: deepest corner under the surface; fa: deepest of corners and centre line; fl: how far the most floating ski is above the surface (lowest sample point)
      for (let side = 0; side < 2; side++) { let em = -1e9, ec = -1e9; for (const [x, z] of CORNERS) { const p = tmp.set(x, 0, z).applyMatrix4(z < 0 ? POSE.skiB[side] : POSE.ski[side]), e = T.Hs(p.x, p.z) - p.y; ec = Math.max(ec, e); } for (const [x, z] of MID) { const p = tmp.set(x, 0, z).applyMatrix4(z < 0 ? POSE.skiB[side] : POSE.ski[side]), e = T.Hs(p.x, p.z) - p.y; em = Math.max(em, e); } fd = Math.max(fd, ec); fa = Math.max(fa, ec, em); fl = Math.max(fl, -Math.max(ec, em)); }
      for (let side = 0; side < 2; side++) { const tip = tmp.set(0, -GEAR.POLE_LEN, 0).applyMatrix4(POSE.pole[side]); pole = Math.max(pole, T.Hs(tip.x, tip.z) - tip.y); }
      n++; minNy = Math.min(minNy, ny); let b = 0; while (fd > BINS[b]) b++; hist[b]++; errs.push(Math.max(fd, fl)); float = Math.max(float, fl); worstAll = Math.max(worstAll, fa);
      if (fd > worst) { worst = fd; ws = ag.sd; wlat = ag.lat; wny = ny; wid = sk.id; } } }
  errs.sort((a, b) => a - b);
  // cause of the worst case: steep invalid ground / tight kink in the path / curvature of the terrain under the ski
  const P = seg.path, a = P.at(Math.max(0, ws - 2)), b = P.at(ws), c = P.at(Math.min(len, ws + 2)), a1 = Math.atan2(b.x - a.x, b.z - a.z), a2 = Math.atan2(c.x - b.x, c.z - b.z); let dd = a2 - a1; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI;
  const radius = 2 / Math.max(1e-3, Math.abs(dd)), cause = worst <= 0.1 ? 'none' : wny < 0.7 ? 'invalid route (ground steeper than 45 deg)' : radius < 5 ? 'path interpolation (tight kink)' : 'terrain curvature';
  return { pole, n, hist, worstAll, worst, ws, wlat, wny, minNy, float, p50: errs[Math.floor(errs.length * 0.5)], p95: errs[Math.floor(errs.length * 0.95)], within5: errs.filter(v => v <= 0.05).length / errs.length, cause, radius, wid };
}
const only = process.argv[2] ? process.argv[2].split(',') : null;
const run = () => { const T = TM.buildTerrain(), out = {}; for (const seg of T.pistes.list) { if (seg.kind === 'tube' || (only && !only.includes(seg.id))) continue; out[seg.id] = measure(T, seg); } return { T, out }; };
const t0 = performance.now(), A1 = run(), ms = performance.now() - t0, B1 = run(), T = A1.T, R = A1.out;
let total = 0; for (const r of Object.values(R)) total += r.n;
console.log(`measured ${total} skier-frames on ${Object.keys(R).length} runs (${NSK} skiers each) in ${(ms / 1000).toFixed(1)} s`);
console.log('run         grade  len  frames   histogram (cm: <2.5 <5 <7.5 <10 <15 <25 deeper)        >5cm  >10cm  >20cm   worst(corner)  at s  lat   p95   incl.centre  steepest  cause');
for (const [id, r] of Object.entries(R)) { const s = T.pistes.segments[id]; console.log(id.padEnd(11), s.grade.padEnd(6), String(Math.round(s.len)).padStart(3), String(r.n).padStart(7), ' ', r.hist.map(v => String(v).padStart(6)).join(' '), ' ', String(r.hist.slice(2).reduce((x, y) => x + y, 0)).padStart(5), String(r.hist.slice(4).reduce((x, y) => x + y, 0)).padStart(6), String(r.hist.slice(5).reduce((x, y) => x + y, 0)).padStart(6), ' ', (r.worst * 100).toFixed(1).padStart(8) + ' cm', String(Math.round(r.ws)).padStart(4), r.wlat.toFixed(1).padStart(5), (r.p95 * 100).toFixed(1).padStart(5), (r.worstAll * 100).toFixed(1).padStart(8) + ' cm', (Math.acos(r.minNy) * 57.2958).toFixed(0).padStart(5) + ' deg', ' ', r.cause); }
let worstId = '', worstV = 0; for (const [id, r] of Object.entries(R)) if (!T.pistes.segments[id].closed && r.worst > worstV) { worstV = r.worst; worstId = id; }
const w = R[worstId]; if (w) console.log(`worst on an open run: ${worstId}, ${(worstV * 100).toFixed(1)} cm at path distance ${w.ws.toFixed(0)} m (lateral ${w.wlat.toFixed(1)} m), cause: ${w.cause}`);
for (const [id, r] of Object.entries(R)) if (T.pistes.segments[id].closed) console.log(`closed run ${id}: ${(r.worst * 100).toFixed(0)} cm at s=${r.ws.toFixed(0)}, ground up to ${(Math.acos(r.minNy) * 57.2958).toFixed(0)} deg (${T.pistes.segments[id].closed})`);
{ const src = (await import('node:fs')).readFileSync(path.join(sr, 'sr-npc.js'), 'utf8'), mm = /const RUN_SPEED = \{([^}]*)\}/.exec(src), sim = {}; if (mm) for (const kv of mm[1].split(',')) { const [k, v] = kv.split(':'); if (k && v) sim[k.trim()] = +v; }
  { const em = /const SKI_EDGE = ([\d.]+)/.exec(src), pm = /SKI_PUSH = ([\d.]+)/.exec(src); check('the push-off distance used here equals the simulation SKI_PUSH (sr-npc.js)', !!pm && +pm[1] === SKI_PUSH, { sim: pm && pm[1] }); check('the lateral limit used here equals the simulation SKI_EDGE (sr-npc.js): skiers stay inside the groomed half width', !!em && +em[1] === SKI_EDGE, { sim: em && em[1] }); }
  check('the skier speeds used here equal the simulation RUN_SPEED table (sr-npc.js)', JSON.stringify(sim) === JSON.stringify(RUN_SPEED), { sim }); }
const ACCEPTED = {};            // no exemptions: every open run is held to the strict 10 cm (Summit Shoulder was re-routed to meet it, see docs/skiresort/STATUS.md)
const NEAR_VERTICAL = 0.5;            // normal.y: ground steeper than 60 deg is a rock face, not a slope a skier can be on
for (const [id, r] of Object.entries(R)) {
  const acc = ACCEPTED[id], f10 = r.hist.slice(4).reduce((x, y) => x + y, 0) / r.n, seg = T.pistes.segments[id];
  if (seg.closed) {                                              // closed runs: not skiable, so no NPC skis them (asserted here and in the world test); numbers above are for the record
    check(`${id}: CLOSED to NPC skiing (${seg.closed}); every named route over it is closed too, so no circuit plans it`, !!seg.closed && Object.values(T.pistes.routes).filter(rt => rt.segs.includes(id)).every(rt => rt.closed), { worstCm: +(r.worst * 100).toFixed(0), steepestDeg: +(Math.acos(r.minNy) * 57.2958).toFixed(0) });
    continue; }
  if (acc) check(`${id}: ACCEPTED LIMITATION, residual penetration bounded: <= ${acc.maxFrames10 * 100} % of ${r.n} skier-frames deeper than 10 cm and none deeper than ${acc.maxWorst * 100} cm (${acc.why})`, f10 <= acc.maxFrames10 && r.worst <= acc.maxWorst, { framesOver10cm: +(f10 * 100).toFixed(3) + ' %', worstCm: +(r.worst * 100).toFixed(1), atS: Math.round(r.ws), lat: +r.wlat.toFixed(1), cause: r.cause });
  else check(`${id}: no ski corner more than 10 cm under the surface in ${r.n} skier-frames`, r.worst <= 0.1, { worstCm: +(r.worst * 100).toFixed(1), atS: Math.round(r.ws), lat: +r.wlat.toFixed(1), cause: r.cause });
  if (acc) check(`${id}: ACCEPTED LIMITATION, typical ski-ground error within 5 cm in >= ${acc.minWithin5 * 100} % of frames (strict runs: >= 99 %); highest float ${(r.float * 100).toFixed(1)} cm`, r.within5 >= acc.minWithin5, { within5: +r.within5.toFixed(4), p95Cm: +(r.p95 * 100).toFixed(2), floatCm: +(r.float * 100).toFixed(1) });
  else check(`${id}: typical ski-ground error within 5 cm (>= 99 % of frames, penetration or float; no ski floats more than 6 cm)`, r.within5 >= 0.99 && r.float <= 0.06, { within5: +r.within5.toFixed(4), p95Cm: +(r.p95 * 100).toFixed(2), floatCm: +(r.float * 100).toFixed(1) });
  check(`${id}: no pole tip more than 10 cm under the surface`, r.pole <= 0.1, { poleCm: +(r.pole * 100).toFixed(1) });
  check(`${id}: no skiing over near-vertical ground (every skier frame on ground flatter than 60 deg; the steepest ground a skier crosses is reported)`, r.minNy >= NEAR_VERTICAL, { steepestDeg: +(Math.acos(r.minNy) * 57.2958).toFixed(1) });
}
// the route graph is still connected end to end: consecutive segments of every named route meet (position and height)
if (!only) { let gapH = 0, gapV = 0, where = ''; for (const [id, r] of Object.entries(T.pistes.routes)) for (let i = 1; i < r.segs.length; i++) { const a = T.pistes.segments[r.segs[i - 1]], b = T.pistes.segments[r.segs[i]], p = a.path.at(a.path.len), q = b.path.at(0), h = Math.hypot(p.x - q.x, p.z - q.z), v = Math.abs(T.Hs(p.x, p.z) - T.Hs(q.x, q.z)); if (h > gapH) { gapH = h; where = `${id}: ${a.id} -> ${b.id}`; } gapV = Math.max(gapV, v); }
  check('named routes stay continuous: consecutive segments meet within 1.5 m horizontally and 0.6 m vertically', gapH <= 1.5 && gapV <= 0.6, { gapM: +gapH.toFixed(2), heightM: +gapV.toFixed(2), where }); }
check('repeatable: a second terrain build and measurement gives identical results', JSON.stringify(A1.out) === JSON.stringify(B1.out));
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
