// Ski Resort: the piste network. A structured route graph (nodes = lift stations and junctions, segments = pistes with a grade and a width,
// routes = named descents chaining segments) laid onto the real heightfield.
//
// Each segment is routed by a direction-aware A* over the terrain: its cost keeps the downhill gradient inside the grade's band, limits the
// cross-slope (traverses and switchbacks appear on their own where the mountain is steep), avoids cliffs, water, the village, lift lines and
// other pistes. Authored `via` points only steer which side of a bowl a run takes. The routed centre line is then carved gently into the grid
// (smoothed, never-rising profile, part of the natural cross-slope kept, soft powder banks).
//
// Output (attached to the terrain as T.pistes; segments are also T.runs so NPCs, experiences, trees and props keep working):
//   nodes    { id: { x, z, kind, name } }
//   segments { id: { id, name, grade, w, from, to, path, prof, len, drop, avg, max, kind } }
//   routes   { id: { name, grade, segs: [segment ids], from, to } }     descents a skier can follow end to end
//   out      { nodeId: [segment ids starting there] }                   the graph's adjacency (with lifts in LIFT_LINKS)
//   pst      per grid vertex: mask (0..1), s (metres along the segment), l (signed lateral offset), seg index (+1, 0 = none)
import { clamp, lerp, smooth, fbm, spline, Path } from './sr-util.js';

// gradient bands (drop / horizontal distance) per grade: lo..hi preferred, max hard, cross = tolerated cross-slope, cliff = impassable terrain
export const GRADES = {
  green: { lo: 0.05, hi: 0.15, max: 0.22, cross: 0.3, cliff: 0.8, w: 18 },
  blue: { lo: 0.1, hi: 0.25, max: 0.33, cross: 0.4, cliff: 0.95, w: 15 },
  red: { lo: 0.18, hi: 0.38, max: 0.5, cross: 0.5, cliff: 1.1, w: 13 },
  black: { lo: 0.28, hi: 0.62, max: 0.85, cross: 0.6, cliff: 1.4, w: 10 },
  park: { lo: 0.08, hi: 0.2, max: 0.26, cross: 0.25, cliff: 0.8, w: 24 },
  tube: { lo: 0.05, hi: 0.3, max: 0.4, cross: 0.4, cliff: 0.8, w: 9 },
};

export const GRADE_CODE = { green: 1, blue: 2, red: 3, black: 4, park: 5, tube: 6 };
// groomed finish areas (no grade): where runs meet the lift bottoms, and the ski-school zone between the plaza and the lifts
export const APRONS = [{ x: -40, z: 34, r: 15 }, { x: -64, z: 52, r: 11 }, { x: 34, z: 10, r: 12 }, { x: -42, z: -46, r: 12 }, { x: -24, z: -40, r: 11 }, { x: -6, z: 47, r: 10 }];

// ---------------------------------------------------------------- the authored network
// The upper mountain is steep alpine terrain (most of it 45 deg): the summit is a small plateau ringed by cliffs, with gentler benches at
// ~85-95 m below it (the west gully floor, the east bench by the Park Chair) and a steep headwall down to the mid-station band (~33 m).
// Upper pistes are therefore authored centre lines (`pts`): one graded black fall line, hairpins and serpentines that reach blue/red
// gradients by length. The mid and lower mountain is routed automatically (`via` only steers).
export const PISTE_NODES = {
  summit: { x: 6, z: -142, kind: 'lift', name: 'Summit Station' },
  gully: { x: -4, z: -112, kind: 'junction', name: 'Shoulder Junction' },
  mid: { x: -24, z: -44, kind: 'lift', name: 'Mid Station' },
  eagleTop: { x: -94, z: -112, kind: 'lift', name: 'Eagle Chair top' },
  eagleBot: { x: -42, z: -50, kind: 'lift', name: 'Eagle Chair' },
  parkTop: { x: 38, z: -92, kind: 'lift', name: 'Park Chair top' },
  parkIn: { x: 24, z: -48, kind: 'junction', name: 'Park entrance' },
  parkBot: { x: 34, z: 14, kind: 'lift', name: 'Park Chair' },
  meadowTop: { x: -86, z: 4, kind: 'lift', name: 'Meadow Chair top' },
  meadowBot: { x: -64, z: 56, kind: 'lift', name: 'Meadow Chair' },
  base: { x: -40, z: 38, kind: 'lift', name: 'Gondola Base' },
};
// segments in carving order; `pts` = authored centre line, `via` = routed automatically through these steering points
// `closed` = no NPC skier uses the segment (set where the measured ground under a ski, after the piste is carved, is not skiable: see tests/skiresort-ski-routes.mjs)
export const PISTE_SEGS = [
  // west sector (Eagle Chair, Meadow Chair)
  { id: 'meadow', name: 'Sunny Meadow', grade: 'green', from: 'meadowTop', to: 'meadowBot', w: 20, pts: [[-86, 4], [-98, 18], [-96, 34], [-84, 46], [-64, 56]] },
  { id: 'eagle', name: 'Eagle Ridge', grade: 'red', from: 'eagleTop', to: 'eagleBot', w: 13, pts: [[-94, -112], [-87.5, -111.9], [-67.2, -108.8], [-60.2, -104.8], [-63.7, -98.4], [-64.2, -74.05], [-42, -50]] },
  { id: 'eagleWest', name: 'Eagle Traverse', grade: 'blue', from: 'eagleTop', to: 'eagleBot', w: 13, pts: [[-94, -112], [-107.9, -105.8], [-113.65, -90.9], [-97.8, -78.5], [-77, -83.2], [-94.95, -65.2], [-97.3, -60.1], [-88, -53], [-65.5, -54.9], [-47.3, -56.8], [-50.3, -52.8], [-42, -50]] },
  { id: 'eagleLower', name: 'Eagle Lower', grade: 'red', from: 'eagleBot', to: 'base', w: 13, pts: [[-42, -50], [-48, -30], [-42, -12], [-52, 6], [-46, 24], [-40, 38]] },
  { id: 'forest', name: 'Forest Trail', grade: 'green', from: 'eagleBot', to: 'base', w: 12, pts: [[-42, -50], [-86.7, -31.1], [-95.7, -15.3], [-70.1, 0.4], [-63.8, 30.6], [-40, 38]] },
  // central sector (gondola)
  { id: 'summit', name: 'Summit Face', grade: 'black', from: 'summit', to: 'mid', w: 11, closed: 'the chute below the summit and the central headwall are 45-75 deg: no ground a ski can follow', pts: [[6, -142], [-8, -144], [-20, -136], [-24, -120], [-26, -104], [-38, -94], [-22, -84], [-36, -72], [-20, -60], [-28, -52], [-24, -44]] },
  { id: 'shoulder', name: 'Summit Shoulder', grade: 'red', from: 'summit', to: 'gully', w: 13, edge: 0.3, keepStart: true, pts: [[6, -142], [12.25, -145.25], [15.75, -144.15], [24.75, -144.75], [11.8, -155.25], [0.6, -153.9], [-18.5, -143.35], [-17.35, -125.85], [13.3, -127], [18.95, -116.65], [12.65, -111.9], [-4, -112]] },
  { id: 'couloir', name: 'Couloir', grade: 'black', from: 'gully', to: 'mid', w: 10, closed: 'it crosses the central headwall (50-65 deg rock); narrowing it to 6-8 m does not help', pts: [[-4, -112], [-10, -98], [2, -86], [-6, -74], [4, -62], [-12, -52], [-24, -44]] },
  { id: 'panorama', name: 'Panorama', grade: 'blue', from: 'gully', to: 'parkTop', w: 12, pts: [[-4, -112], [3.75, -105.5], [16, -108], [26, -104], [32, -98], [38, -92]] },
  { id: 'pine', name: 'Pine Valley', grade: 'blue', from: 'mid', to: 'base', w: 15, pts: [[-24, -44], [-12, -30], [-16, -12], [-10, 4], [-22, 22], [-40, 38]] },
  // east sector (Park Chair)
  { id: 'eastBowl', name: 'East Bowl', grade: 'red', from: 'parkTop', to: 'parkIn', w: 14, pts: [[38, -92], [81.6, -111.7], [92.5, -97.8], [67.6, -75.7], [70.1, -58.9], [60.2, -45.2], [47.9, -49.7], [43.4, -50.1], [30.7, -50.9], [24, -48]] },
  { id: 'park', name: 'Snow Park', grade: 'park', from: 'parkIn', to: 'parkBot', w: 24, pts: [[24, -48], [10, -36], [22, -20], [10, -6], [24, 6], [34, 14]] },
  { id: 'valley', name: 'Valley Run', grade: 'blue', from: 'parkIn', to: 'parkBot', w: 12, via: [[48, -30], [50, -4]] },
  { id: 'tube', name: 'Tubing Lane', grade: 'tube', w: 9, pts: [[66, -18], [70, -4], [63, 10], [66, 26]] },
];
// lifts as graph links (uphill), so a route planner can chain descents and rides
export const LIFT_LINKS = [
  { lift: 'gA', from: 'base', to: 'mid' }, { lift: 'gB', from: 'mid', to: 'summit' }, { lift: 'eagleChair', from: 'eagleBot', to: 'eagleTop' },
  { lift: 'parkChair', from: 'parkBot', to: 'parkTop' }, { lift: 'meadowChair', from: 'meadowBot', to: 'meadowTop' },
];
// short walks on the flat between stations (skiers carry their skis): part of the graph, so routes and reachability are complete
export const WALK_LINKS = [{ from: 'mid', to: 'eagleBot' }, { from: 'base', to: 'meadowBot' }];
// named descents (start at a lift top, end at a lift bottom): what the signs and the NPCs use
export const PISTE_ROUTES = {
  meadow: { name: 'Sunny Meadow', grade: 'green', segs: ['meadow'] },
  forest: { name: 'Forest Trail', grade: 'green', segs: ['forest'] },
  pine: { name: 'Pine Valley', grade: 'blue', segs: ['pine'] },
  eagleWest: { name: 'Eagle Traverse', grade: 'blue', segs: ['eagleWest', 'forest'] },
  eagle: { name: 'Eagle Ridge', grade: 'red', segs: ['eagle', 'eagleLower'] },
  panorama: { name: 'Panorama', grade: 'red', segs: ['shoulder', 'panorama', 'eastBowl', 'valley'] },
  eastBowl: { name: 'East Bowl', grade: 'red', segs: ['eastBowl', 'valley'] },
  couloir: { name: 'Couloir', grade: 'black', segs: ['shoulder', 'couloir', 'pine'] },
  summit: { name: 'Summit Face', grade: 'black', segs: ['summit', 'pine'] },
  park: { name: 'Snow Park', grade: 'park', segs: ['eastBowl', 'park'] },
};

// ---------------------------------------------------------------- A* over the grid with heading (8 directions) in the state
const DI = [1, 1, 0, -1, -1, -1, 0, 1], DJ = [0, 1, 1, 1, 0, -1, -1, -1], TURN = [0, 1.2, 5];
class Heap {
  constructor() { this.k = []; this.v = []; }
  push(key, val) { const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val); while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
  pop() { const k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop(), n = k.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = lk; v[i] = lv; } return top; }
  get size() { return this.k.length; }
}

function routeAStar(G, from, to, grade, avoidNear) {
  const { NX, NZ, X0, Z0, STEP, Hp, slope, M, liftD } = G, Gr = GRADES[grade], n = NX * NZ;
  const cellOf = (x, z) => clamp(Math.round((z - Z0) / STEP), 0, NZ - 1) * NX + clamp(Math.round((x - X0) / STEP), 0, NX - 1);
  const s0 = cellOf(from[0], from[1]), g0 = cellOf(to[0], to[1]), gi = g0 % NX, gj = (g0 / NX) | 0;
  const dist = new Float32Array(n * 8).fill(Infinity), prev = new Int32Array(n * 8).fill(-1), heap = new Heap();
  const hEst = c => Math.hypot((c % NX) - gi, ((c / NX) | 0) - gj) * STEP;
  for (let d = 0; d < 8; d++) { dist[s0 * 8 + d] = 0; heap.push(hEst(s0), s0 * 8 + d); }
  let goal = -1;
  while (heap.size) {
    const st = heap.pop(), c = st >> 3, d = st & 7, cost = dist[st];
    if (c === g0 || Math.hypot((c % NX) - gi, ((c / NX) | 0) - gj) <= 1.01) { goal = st; break; }
    const ci = c % NX, cj = (c / NX) | 0;
    for (let t = -2; t <= 2; t++) {
      const nd = (d + t + 8) & 7, ni = ci + DI[nd], nj = cj + DJ[nd];
      if (ni < 4 || nj < 4 || ni >= NX - 4 || nj >= NZ - 4) continue;
      const nc = nj * NX + ni, len = (nd & 1 ? 1.4142 : 1) * STEP;
      if (M.water[nc] > 0 || M.river[nc] > 0) continue;
      const s = (Hp[c] - Hp[nc]) / len, g = slope[nc];
      let p = 0;
      if (s < -0.02) p += 40 + -s * 200;
      else if (s < Gr.lo) p += (Gr.lo - s) / Gr.lo * 0.8;
      if (s > Gr.hi) p += ((s - Gr.hi) / (Gr.max - Gr.hi)) ** 2 * 4;
      if (s > Gr.max) p += 30 + (s - Gr.max) * 100;
      const cr = Math.sqrt(Math.max(0, g * g - s * s)); p += cr * 0.8 + Math.max(0, cr - Gr.cross) * 10;
      if (g > Gr.cliff) p += 50;
      if (M.village[nc] > 0.55) p += 25;
      const x = X0 + ni * STEP, z = Z0 + nj * STEP;
      if (M.run[nc] > 0 && !avoidNear(x, z)) p += 4;
      if (liftD(x, z) < 6) p += 6;
      const dens = fbm(x / 70, z / 70, 41, 3); p += Math.max(0, dens - 0.5) * 2;
      const nCost = cost + len * (1 + p) + TURN[Math.abs(t)], ns = nc * 8 + nd;
      if (nCost < dist[ns]) { dist[ns] = nCost; prev[ns] = st; heap.push(nCost + hEst(nc), ns); }
    }
  }
  if (goal < 0) return null;
  const cells = []; for (let st = goal; st >= 0; st = prev[st]) cells.push(st >> 3);
  cells.reverse();
  const pts = [[from[0], from[1]]]; for (let k = 1; k < cells.length - 1; k++) { const c = cells[k]; pts.push([X0 + (c % NX) * STEP, Z0 + ((c / NX) | 0) * STEP]); } pts.push([to[0], to[1]]);
  return pts;
}
// Chaikin corner cutting, then an even 2 m resampling: smooth, natural curves without shortcutting switchbacks
function simplify(pts, tol) {
  if (pts.length < 3) return pts; const a = pts[0], b = pts[pts.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  let best = -1, bi = 0; for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((pts[i][0] - a[0]) * dz - (pts[i][1] - a[1]) * dx) / l; if (d > best) { best = d; bi = i; } }
  if (best < tol) return [a, b]; return simplify(pts.slice(0, bi + 1), tol).slice(0, -1).concat(simplify(pts.slice(bi), tol));
}
function smoothLine(pts, it = 3) {
  let p = it ? simplify(pts, 2.6) : pts; for (let k = 0; k < it; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p[p.length - 1]); p = q; }
  const P = new Path(p), out = []; for (let d = 0; d < P.len; d += 2) { const a = P.at(d); out.push([a.x, a.z]); } const e = P.at(P.len); out.push([e.x, e.z]); return out;
}

// ---------------------------------------------------------------- build: route, carve, record
const CURV = 0.1;         // largest curvature (1/m) of a groomed piste profile
const GROOM_PASSES = 3, GROOM_K = 0.8, opts_smooth = T0 => !T0.noGroom;
// the groomed width varies along the run (carving) by this factor; seg.hw(s) = half width of the groomed surface at path distance s
export const widthVar = (grade, s, si) => grade === 'park' || grade === 'tube' ? 1 : 1 + 0.16 * Math.sin(s / 21 + si * 1.7) + 0.08 * Math.sin(s / 8.3 + si);
export function buildPistes(T0) {
  const { H, M, NX, NZ, X0, Z0, STEP, idx, lifts, pads = [] } = T0, n = NX * NZ;
  const onPad = (x, z) => pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r * 1.3);
  const hAt = (A, x, z) => { const fx = clamp((x - X0) / STEP, 0, NX - 1.001), fz = clamp((z - Z0) / STEP, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return lerp(lerp(A[idx(i, j)], A[idx(i + 1, j)], u), lerp(A[idx(i, j + 1)], A[idx(i + 1, j + 1)], u), v); };
  // planning surface: the terrain blurred a little (routing should not chase 3 m bumps)
  const blur = A => { const o = new Float32Array(n); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let s = 0, w = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = clamp(i + a, 0, NX - 1), jj = clamp(j + b, 0, NZ - 1), ww = a || b ? 1 : 2; s += A[idx(ii, jj)] * ww; w += ww; } o[idx(i, j)] = s / w; } return o; };
  const liftSegs = lifts.map(l => [l.a, l.b]);
  const liftD = (x, z) => { let best = 1e9; for (const [a, b] of liftSegs) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0.06, 0.94); best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return best; };
  const pst = { mask: new Float32Array(n), s: new Float32Array(n), l: new Float32Array(n), seg: new Uint8Array(n), grade: new Uint8Array(n) };
  if (!M.carve) M.carve = new Float32Array(n);                                 // how much each cell was regraded (0..1): colours and facets use it
  const segments = {}, list = [];
  for (const def of PISTE_SEGS) {
    const Gr = GRADES[def.grade], w = def.w || Gr.w, wd = w * 0.5;
    let pts;
    if (def.pts) pts = smoothLine(spline(def.pts, 8), 0);
    else {
      const Hp = blur(blur(H)), slope = new Float32Array(n);
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = Hp[idx(Math.min(NX - 1, i + 1), j)] - Hp[idx(Math.max(0, i - 1), j)], b = Hp[idx(i, Math.min(NZ - 1, j + 1))] - Hp[idx(i, Math.max(0, j - 1))]; slope[idx(i, j)] = Math.hypot(a, b) / (2 * STEP); }
      const A = PISTE_NODES[def.from], B = PISTE_NODES[def.to], stops = [[A.x, A.z], ...(def.via || []), [B.x, B.z]];
      const near = (x, z) => Math.hypot(x - A.x, z - A.z) < 16 || Math.hypot(x - B.x, z - B.z) < 16;
      const G = { NX, NZ, X0, Z0, STEP, Hp, slope, M, liftD };
      let raw = [];
      for (let k = 0; k < stops.length - 1; k++) { const part = routeAStar(G, stops[k], stops[k + 1], def.grade, near); if (!part) throw new Error('no route for piste ' + def.id); raw = raw.concat(k ? part.slice(1) : part); }
      pts = smoothLine(raw);
    }
    const path = new Path(pts);
    // profile: terrain along the line smoothed over +-12 m, then graded by balanced cut and fill until it never rises and never
    // exceeds the grade's steepest allowed pitch (the earthworks a real piste gets; the rest of the mountain is left alone)
    const hs = pts.map(p => hAt(H, p[0], p[1])), ds = pts.length > 1 ? new Path(pts).len / (pts.length - 1) : 2;
    let prof = hs.map((_, i) => { let s = 0, c = 0; for (let k = -6; k <= 6; k++) { s += hs[clamp(i + k, 0, hs.length - 1)]; c++; } return s / c; });
    const nat = prof.slice();                                               // the natural line (smoothed), for the earthworks cap
    prof[0] = hs[0]; prof[prof.length - 1] = Math.min(hs[hs.length - 1], prof[0]);
    const maxDrop = Gr.max * 0.9 * ds, N = prof.length;
    // fill-only solution from the top (never drops faster than allowed) and cut-only solution from the bottom; both are valid profiles.
    // Blending them from "fill" at the top to "cut" at the bottom spreads the earthworks and keeps both stations at their real height.
    const F = prof.slice(), Cu = prof.slice();
    for (let i = 1; i < N; i++) F[i] = Math.min(F[i - 1], Math.max(prof[i], F[i - 1] - maxDrop));
    for (let i = N - 2; i >= 0; i--) Cu[i] = Math.max(Cu[i + 1], Math.min(prof[i], Cu[i + 1] + maxDrop));
    prof = F.map((f, i) => { const t = smooth(0, 1, i / (N - 1)); return f * (1 - t) + Cu[i] * t; });
    prof = prof.map((v, i) => { if (i === 0 || i === N - 1) return v; let s = 0, c = 0; for (let k = -2; k <= 2; k++) { s += prof[clamp(i + k, 0, N - 1)]; c++; } return s / c; });
    for (let i = 1; i < N; i++) prof[i] = clamp(prof[i], prof[i - 1] - maxDrop, prof[i - 1]);      // never rising, never steeper than allowed...
    // ...unless that needs more than a few metres of cut or fill: then the piste follows the mountain and is simply steeper there
    // (big earthworks on a 45 deg face read as quarry terraces, not as a ski run). The reported gradients show where this happens.
    const CAP = def.cap || { black: 6, red: 8, blue: 8, green: 6, park: 4, tube: 2 }[def.grade];
    for (let i = 1; i < N - 1; i++) prof[i] = Math.min(prof[i - 1], clamp(prof[i], nat[i] - CAP, nat[i] + CAP));
    // grooming limits the curvature of the profile (a piste has no knees): relax each sample towards its neighbours' mean by no more than a curvature bound,
    // so a 1.5 m ski over the carved line deviates from a straight line by at most ~L^2 * CURV / 8. Ends stay fixed (station and junction heights unchanged).
    { const c = CURV * ds * ds * 0.5; for (let it = 0; it < 60; it++) for (let i = 1; i < N - 1; i++) { const m = 0.5 * (prof[i - 1] + prof[i + 1]); prof[i] = clamp(prof[i], m - c, m + c); } for (let i = 1; i < N; i++) prof[i] = Math.min(prof[i], prof[i - 1]); }
    const endHigh = Math.max(0, prof[N - 1] - hs[N - 1]);                     // > 0: too short for its drop at this grade (design diagnostic)
    let profMax = 0; for (let i = 1; i < N; i++) profMax = Math.max(profMax, (prof[i - 1] - prof[i]) / ds);
    // keep part of the natural cross-slope (a piste is not a flat road)
    const cs = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; return clamp((hAt(H, p[0] + nx * 5, p[1] + nz * 5) - hAt(H, p[0] - nx * 5, p[1] - nz * 5)) / 10 * 0.7, -0.45, 0.45); });
    const si = list.length + 1, seg = { keepStart: !!def.keepStart, edge: def.edge || null, hw: s => 0.5 * w * widthVar(def.grade, s, si), id: def.id, name: def.name, grade: def.grade, w, from: def.from || null, to: def.to || null, path, prof, profMax, endHigh, kind: def.grade === "tube" ? "tube" : "piste", index: si, closed: def.closed || null };
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const pad = wd * 1.3 + 26, i0 = Math.max(0, Math.floor((x0 - pad - X0) / STEP)), i1 = Math.min(NX - 1, Math.ceil((x1 + pad - X0) / STEP)), j0 = Math.max(0, Math.floor((z0 - pad - Z0) / STEP)), j1 = Math.min(NZ - 1, Math.ceil((z1 + pad - Z0) / STEP));
    const step = path.len / (pts.length - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP, q = path.nearest(x, z); if (q.d > wd * 1.3 + 25) continue;
      const k = idx(i, j), ii = clamp(Math.round(q.s / step), 0, pts.length - 1), a = path.at(q.s), tl = Math.hypot(a.dx, a.dz) || 1;
      const lat = ((x - a.x) * -a.dz + (z - a.z) * a.dx) / tl;                    // signed lateral offset (left of travel > 0)
      const wv = widthVar(def.grade, q.s, si), ww = w * 0.5 * wv;
      const edge = q.d > ww ? (q.d - ww) * 0.22 : 0, tgt = prof[ii] - 0.2 + cs[ii] * clamp(lat, -ww, ww) + edge;
      // banks never touch another piste's surface or a station pad (only this piste's own core may, which is how pistes meet at junctions)
      if (q.d > ww && ((pst.mask[k] > 0 && pst.seg[k] !== si) || onPad(x, z))) continue;
      const dh = Math.abs(tgt - H[k]), bank = clamp(7 + dh * 1.8, 7, 18), wgt = 1 - smooth(ww * 0.85, ww + bank, q.d);
      M.carve[k] = Math.max(M.carve[k], clamp(dh * wgt / 1.5, 0, 1));
      H[k] = lerp(H[k], tgt, wgt);
      if (q.d < ww + 0.5) { M.run[k] = Math.max(M.run[k], 1); if (def.grade === 'tube') M.tube[k] = 1; }
      const mk = 1 - smooth(ww - 0.5, ww + 1.5, q.d);
      if (mk > pst.mask[k]) { pst.mask[k] = mk; pst.s[k] = q.s; pst.l[k] = lat; pst.seg[k] = si; pst.grade[k] = GRADE_CODE[def.grade]; }
    }
    segments[def.id] = seg; list.push(seg);
  }
  // grooming pass: the carved corridor is levelled across and along by a few mask-weighted 3x3 smoothing passes, so the 3 m cells inside the groomed
  // surface do not keep the twisted creases of the natural rock (a ski bridging a metre-deep crease cannot lie on the ground). Weight = the piste mask,
  // so banks and the surrounding mountain fade out untouched; station/junction heights are checked by tests/skiresort-ski-routes.mjs.
  if (opts_smooth(T0)) for (let pass = 0; pass < GROOM_PASSES; pass++) {
    const H2 = H.slice(); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = idx(i, j), m = pst.mask[k]; if (m < 0.05 || (pst.seg[k] > 0 && list[pst.seg[k] - 1].keepStart && pst.s[k] < 6)) continue;  /* the first metres of a run keep their carved height: smoothing there blends in the higher ground uphill of the start (a knoll) */ let sum = 0, wt = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ww = a || b ? 1 : 2; sum += H[idx(i + a, j + b)] * ww; wt += ww; } H2[k] = lerp(H[k], sum / wt, Math.min(1, m * GROOM_K)); }
    H.set(H2); }
  // finish aprons: groomed, no grade, corduroy across the slope; visual only (they do not displace buildings)
  for (const A of APRONS) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP, d = Math.hypot(x - A.x, (z - A.z) * 1.15); if (d > A.r + 3) continue;
    const k = idx(i, j), mk = 1 - smooth(A.r - 2, A.r + 2, d); if (mk > pst.mask[k]) { pst.mask[k] = mk; pst.s[k] = z; pst.l[k] = x; pst.seg[k] = 0; pst.grade[k] = 0; } }
  // statistics on the final (carved) surface: length, drop, average and steepest 15 m stretch
  for (const s of list) {
    const P = s.path, ys = []; for (let d = 0; d <= P.len; d += 1) { const a = P.at(d); ys.push(hAt(H, a.x, a.z)); }
    let mx = 0; for (let i = 15; i < ys.length; i++) mx = Math.max(mx, (ys[i - 15] - ys[i]) / 15);
    s.len = P.len; s.drop = ys[0] - ys[ys.length - 1]; s.avg = s.drop / P.len; s.max = mx; s.top = ys[0]; s.bottom = ys[ys.length - 1];
  }
  const out = {}; for (const s of list) if (s.from) (out[s.from] = out[s.from] || []).push(s.id);
  const routes = {}; for (const [id, r] of Object.entries(PISTE_ROUTES)) routes[id] = { ...r, from: segments[r.segs[0]].from, to: segments[r.segs[r.segs.length - 1]].to, closed: r.segs.some(sid => segments[sid].closed) };
  return { nodes: PISTE_NODES, segments, list, routes, out, lifts: LIFT_LINKS, walks: WALK_LINKS, pst };
}

// ---------------------------------------------------------------- the terrain park: structured, rideable features on the Snow Park segment
// Two lanes: jumps on the left (kickers and a roller), jibs on the right (boxes and a rail). Every jump keeps >= 22 m of clear landing
// before the next feature in its lane. surfaceY(x, z) is the ridable top of whatever feature is under (x, z), or -Infinity: kickers and the
// roller sit on the snow surface (Hs + shape), boxes and rails run straight between their end heights. Physics and NPCs take
// max(Hs, surfaceY) while the park is open (T.park.active, winter and spring).
export const PARK_LAYOUT = [
  { kind: 'kicker', size: 'small', s: 10, lane: 'jump', L: 4.5, h: 0.9, W: 4, gap: 3, Ld: 8 },
  { kind: 'box', s: 14, lane: 'jib', L: 6, h: 0.45, W: 0.7 },
  { kind: 'kicker', size: 'medium', s: 33, lane: 'jump', L: 6, h: 1.5, W: 5, gap: 5, Ld: 11 },
  { kind: 'rail', s: 38, lane: 'jib', L: 8, h: 0.7, W: 0.14 },
  { kind: 'roller', s: 64, lane: 'jump', L: 8, h: 0.8, W: 7 },
  { kind: 'box', s: 62, lane: 'jib', L: 7, h: 0.5, W: 0.8 },
];
const RAMP = 2.2;                                                            // snow entry ramp in front of a box or rail
// overall footprint length along the feature's direction (start may be negative: the entry ramp)
export const featureSpan = f => f.kind === 'kicker' ? [0, f.L + f.gap + f.Ld] : f.kind === 'roller' ? [0, f.L] : [-RAMP, f.L];
export function buildPark(T) {
  const seg = T.pistes && T.pistes.segments.park; if (!seg) return null;
  const P = seg.path, lanes = { jump: seg.w * 0.2, jib: -seg.w * 0.22 }, features = [];
  for (const d of PARK_LAYOUT) {
    if (d.s + featureSpan(d)[1] > P.len - 4) continue;
    const a = P.at(d.s), l = Math.hypot(a.dx, a.dz) || 1, fx = a.dx / l, fz = a.dz / l, nx = -fz, nz = fx, off = lanes[d.lane];
    const x = a.x + nx * off, z = a.z + nz * off, ex = x + fx * d.L, ez = z + fz * d.L;   // (ex, ez): end of the takeoff / of the box or rail
    features.push({ ...d, x, z, ex, ez, fx, fz, yaw: Math.atan2(fx, fz), y0: T.Hs(x, z), y1: T.Hs(ex, ez), laneOffset: off });
  }
  // the ridable offset of one feature at (x, z) in its local frame (u along, v across)
  const top = (f, x, z) => {
    const dx = x - f.x, dz = z - f.z, u = dx * f.fx + dz * f.fz, v = dx * -f.fz + dz * f.fx, hw = Math.max(f.W, 0.7) * 0.5, [u0, u1] = featureSpan(f);
    if (u < u0 || u > u1 || Math.abs(v) > hw) return -Infinity;
    if (f.kind === 'kicker') {                                                // takeoff, an open gap (the ground falls away: that is the launch), landing
      if (u <= f.L) return T.Hs(x, z) + f.h * Math.pow(u / f.L, 1.7);
      if (u < f.L + f.gap) return -Infinity;
      const t = (u - f.L - f.gap) / f.Ld; return T.Hs(x, z) + f.h * 0.75 * Math.pow(1 - t, 1.25);
    }
    if (f.kind === 'roller') return T.Hs(x, z) + f.h * Math.sin(Math.PI * u / f.L);
    if (u < 0) return T.Hs(x, z) + (f.y0 + f.h - T.Hs(x, z)) * (1 + u / RAMP);  // snow entry ramp up to the box / rail
    return lerp(f.y0, f.y1, u / f.L) + f.h;                                   // box / rail: straight between its end heights
  };
  const park = { seg: 'park', features, lanes, active: false,
    surfaceY(x, z) { let y = -Infinity; for (const f of features) { const r = featureSpan(f)[1] + 4; if (Math.abs(x - f.x) > r || Math.abs(z - f.z) > r) continue; const t = top(f, x, z); if (t > y) y = t; } return y; },
    groundY(x, z) { const h = T.Hs(x, z); if (!park.active) return h; const p = park.surfaceY(x, z); return p > h ? p : h; } };
  return park;
}
