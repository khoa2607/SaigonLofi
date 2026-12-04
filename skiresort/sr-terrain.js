// Ski Resort: the alpine valley. A heightfield (shared by the mesh, the NPCs and the playable experiences) with carved ski runs, a river, a lake and the village plateau.
// Hs(x, z) / normalAt(x, z) are the single ground truth inside the world. Hview(x, z) extends it outwards for the non-playable backdrop (cameras only).
// Shading: snow and grass use smooth shared normals; steep exposed rock keeps flat facets (per-triangle blend). Seasons only recolour vertices (no rebuild).
import * as THREE from 'three';
import { fbm, ridged, smooth, smax, clamp, lerp, hash2, vnoise, spline, Path } from './sr-util.js';
import { buildPistes, buildPark } from './sr-pistes.js';

export const X0 = -240, Z0 = -260, STEP = 3, NX = 161, NZ = 161, X1 = X0 + (NX - 1) * STEP, Z1 = Z0 + (NZ - 1) * STEP;
export const WATER_Y = 2.6;

// ---------------------------------------------------------------- the authored layout (plan view, x east / z south; the mountain is to the north, -z)
export const LAYOUT = {
  village: { x: 0, z: 78, r: 62, y: 7.2 },
  plaza: { x: 0, z: 72 },
  lake: { x: 120, z: 112, r: 42 },
  river: [[96, -80], [80, -40], [90, -6], [98, 36], [108, 74], [118, 100]],
  gondola: { bottom: [-40, 40], mid: [-24, -46], top: [6, -150] },
  runs: {
    summit: { name: 'Summit Face', grade: 'black', w: 11, pts: [[6, -146], [-6, -124], [16, -100], [-4, -74], [-22, -52]] },
    eagle: { name: 'Eagle Ridge', grade: 'red', w: 10, pts: [[-92, -112], [-72, -88], [-82, -60], [-64, -34], [-50, -10], [-52, 18], [-44, 40]] },
    pine: { name: 'Pine Valley', grade: 'blue', w: 12, pts: [[-24, -48], [-8, -26], [-26, -2], [-18, 22], [-32, 40]] },
    meadow: { name: 'Sunny Meadow', grade: 'green', w: 14, pts: [[-84, 4], [-70, 20], [-82, 38], [-66, 56]] },
    park: { name: 'Snow Park', grade: 'park', w: 13, pts: [[36, -92], [48, -66], [34, -42], [46, -14], [36, 14]] },
    tube: { name: 'Tubing Lane', grade: 'tube', w: 9, pts: [[66, -18], [70, -4], [63, 10], [66, 26]] },
  },
  chairs: {
    eagle: { name: 'Eagle Chair', bottom: [-46, -50], top: [-94, -114] },
    meadow: { name: 'Meadow Chair', bottom: [-64, 58], top: [-86, 2] },
    park: { name: 'Park Chair', bottom: [34, 16], top: [38, -94] },
  },
  carpet: { bottom: [64, 30], top: [67, -16] },
  paths: {
    main: [[0, 150], [0, 118], [2, 96], [0, 76]],
    gondolaWalk: [[0, 76], [-14, 64], [-30, 54], [-46, 48]],                 // M3.7: ends beside the open gondola terminal (it used to end on the cable turn-around)
    east: [[0, 76], [20, 80], [44, 86], [60, 100]],
    west: [[0, 76], [-24, 82], [-48, 90], [-62, 106]],
    lakeTrail: [[0, 130], [30, 132], [64, 126], [96, 118]],
    bridge: [[58, 40], [80, 38], [96, 36], [112, 36]],
    hike: [[0, 76], [-8, 56], [18, 30], [44, 20], [58, 40], [84, 40]],
    viewW: [[-46, 48], [-70, 20], [-100, -6], [-112, -22]],
    forest: [[-62, 106], [-92, 112], [-120, 96], [-136, 70], [-120, 40]],
    summitWalk: [[6, -150], [12, -156], [14, -160]],
    ridgeWalk: [[6, -150], [24, -152], [44, -150], [60, -148]],
    meadowWalk: [[-46, 48], [-52, 50], [-58, 52], [-59, 53]],            // gondola base -> Meadow Chair (beginner slope)
    parkWalk: [[0, 60], [14, 52], [24, 46], [30, 30], [34, 18]],         // plaza -> ski school -> Park Chair
  },
  bike: [[-24, -46], [6, -36], [32, -22], [24, 0], [10, 20], [26, 46], [14, 66]],
  bike2: [[-24, -46], [-40, -60], [-24, -80], [12, -66], [30, -42]],
  camp: { x: 78, z: 122 },
  picnic: [{ x: -92, z: 120 }, { x: 40, z: 138 }, { x: -50, z: 140 }],
  viewpoints: [{ x: -112, z: -22, name: 'West Viewpoint' }, { x: 84, z: 40, name: 'River Bridge' }, { x: 14, z: -160, name: 'Summit Terrace' }],
  summitLodge: { x: 64, z: -149 },
  rink: { x: 38, z: 93, r: 9 },       // M3.9: moved clear of Hotel Alpenglow (M3.7 had put the hotel on the old rink at 34,76 r13)
};

// ---------------------------------------------------------------- mountain formations
// Ridge lines, each vertex [x, z, crest height, half-width, sharpness]. A ridge's cross-section is h * exp(-(d / w) ^ sharpness):
// sharpness ~1 gives a knife-edge crest with concave (glacier-carved) flanks, ~2 a rounded shoulder. Ridges meet through a smooth max,
// and the gaps between spurs read as bowls. Every peak gets its own height, width and sharpness so no two summits look alike.
const RIDGES = [
  // the main crest, west to east: a rounded western dome, a notched twin summit, the sharp main horn, a broad eastern shoulder
  [[-262, -150, 52, 46, 1.8], [-182, -178, 96, 48, 1.7], [-124, -154, 116, 36, 1.15], [-92, -180, 96, 40, 1.3], [-56, -196, 102, 34, 1.2],
   [-2, -186, 118, 32, 0.95], [52, -206, 104, 44, 1.4], [116, -160, 122, 50, 2.0], [178, -132, 90, 44, 1.6], [262, -92, 60, 46, 1.8]],
  // the summit spur carrying the gondola top station, falling south as a rounded shoulder
  [[-2, -186, 118, 32, 0.95], [6, -150, 84, 30, 1.5], [-2, -118, 60, 30, 1.9], [-10, -96, 40, 28, 2.2]],
  // western arête down towards the West Viewpoint
  [[-124, -154, 116, 36, 1.15], [-150, -108, 90, 34, 1.3], [-196, -66, 68, 40, 1.8], [-250, -30, 52, 44, 2.0]],
  // eastern arête
  [[116, -160, 122, 50, 2.0], [152, -112, 94, 34, 1.4], [200, -62, 70, 40, 1.7], [252, -16, 54, 44, 2.0]],
  // two minor spurs framing the central bowls (Eagle Ridge to the west, the Snow Park to the east)
  [[-56, -196, 102, 34, 1.2], [-44, -150, 74, 28, 1.5], [-30, -108, 50, 28, 2.1]],
  [[52, -206, 104, 44, 1.4], [62, -150, 78, 30, 1.5], [36, -100, 48, 30, 2.2]],
];
// distant backdrop peaks beyond the world edge: masked to zero inside the grid, so they only shape what Hview shows
const FAR = [
  // one broad arc of high peaks ~700-900 m out, west -> north -> east, well beyond the orbit camera; fog turns them into silhouettes
  [[-760, 180, 170, 170, 1.8], [-800, -160, 240, 180, 1.6], [-760, -480, 290, 180, 1.5], [-640, -720, 320, 190, 1.4], [-360, -800, 370, 200, 1.25],
   [-60, -820, 420, 210, 1.15], [250, -800, 380, 200, 1.25], [560, -720, 330, 190, 1.4], [760, -480, 290, 180, 1.5], [800, -140, 240, 180, 1.6], [760, 200, 170, 170, 1.8]],
];
const segs = L => { const S = []; for (const r of L) for (let i = 0; i < r.length - 1; i++) S.push([r[i], r[i + 1]]); return S; };
const SEGS = segs(RIDGES), FAR_SEGS = segs(FAR);

function ridgeHeight(x, z) {
  let m = ridgeSum(x, z, SEGS, 0);
  const out = Math.max(X0 - x, x - X1, Z0 - z, z - Z1);
  if (out > 0) { const e = smooth(0, 90, out); m = smax(m, ridgeSum(x, z, FAR_SEGS, 0) * e, Math.max(1e-3, 12 * e)); }   // blend radius fades to 0 at the edge: no seam bump
  return m;
}
function ridgeSum(x, z, S, m) {
  for (const [a, b] of S) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), px = a[0] + dx * t, pz = a[1] + dz * t;
    const w = lerp(a[3], b[3], t), d = Math.hypot(x - px, z - pz);
    if (d > w * 5) continue;
    const hc = lerp(a[2], b[2], t), e = lerp(a[4], b[4], t);
    const v = hc * Math.exp(-Math.pow(d / w, e)); if (v < 0.5) continue;
    m = smax(m, v, 8 * smooth(0.5, 20, v));       // blend radius shrinks with the contribution: tails add nothing, so no step where they are cut off
  }
  return m;
}

// The analytic mountain: valley tilt + ridges + rock texture + cliff bands. Defined everywhere (the backdrop samples it outside the grid).
function baseHeight(x, z, detail = 1) {
  const t = smooth(110, -150, z);
  let h = 4 + 46 * Math.pow(t, 1.2);
  // crest heights vary along each ridge (notches, gendarmes)
  const m = ridgeHeight(x, z) * (0.86 + 0.28 * fbm(x / 34 + 11, z / 34, 23, 3));
  const rock = smooth(10, 70, m);
  const rid = ridged(x / 46 + 3, z / 46, 5, 4), f = fbm(x / 22, z / 22, 9, 3), f2 = fbm(x / 9 + 40, z / 9, 13, 2);
  h += m + (rid - 0.45) * 24 * rock * (0.35 + 0.65 * detail) + (f - 0.5) * 4.5 * (0.4 + 0.6 * smooth(70, -60, z)) + (f2 - 0.5) * 1.6 * (0.3 + rock);
  // the enclosing rim (lower than before: the backdrop now frames the bowl), the valley opening southwards
  const rx = smooth(160, 240, Math.abs(x)), rz = smooth(160, 220, z);
  h += (rx * 34 + rz * 14) * (0.7 + 0.5 * fbm(x / 30, z / 30, 21, 2));
  // cliff bands: on rocky high ground the slope is pulled into ledges and short steep steps (terraces), broken up by noise
  const band = smooth(48, 72, h) * smooth(0.42, 0.62, fbm(x / 38 + 7, z / 38, 61, 3)) * rock;
  if (band > 0 && detail) {
    const P = 9 + 4 * vnoise(x / 60, z / 60, 63), q = (h + (vnoise(x / 18, z / 18, 64) - 0.5) * 6) / P, fl = Math.floor(q);
    h = lerp(h, (fl + smooth(0.5, 0.86, q - fl)) * P, band * 0.8);
  }
  return h;
}

// Gully pass on the grid: water-flow accumulation (steepest descent) cuts branching gullies and couloirs into the upper slopes.
// Channels are blurred into soft U shapes so they hold snow in winter and read as couloirs between rock ribs.
function carveGullies(H) {
  const n = NX * NZ, acc = new Float32Array(n).fill(1), order = new Uint32Array(n);
  for (let k = 0; k < n; k++) order[k] = k;
  order.sort((a, b) => H[b] - H[a]);
  for (const k of order) {
    const i = k % NX, j = (k / NX) | 0; let best = -1, drop = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue;
      const kk = jj * NX + ii, d = (H[k] - H[kk]) / (di && dj ? 1.414 : 1); if (d > drop) { drop = d; best = kk; }
    }
    if (best >= 0) acc[best] += acc[k];
  }
  let cut = new Float32Array(n);
  for (let k = 0; k < n; k++) { const a = acc[k]; if (a < 6) continue; cut[k] = Math.min(7.5, 1.7 * Math.log(a / 5)) * smooth(36, 70, H[k]); }
  for (let pass = 0; pass < 2; pass++) {
    const o = new Float32Array(n);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let s = 0, w = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = clamp(i + di, 0, NX - 1), jj = clamp(j + dj, 0, NZ - 1), ww = di || dj ? (di && dj ? 0.5 : 1) : 2; s += cut[jj * NX + ii] * ww; w += ww; } o[j * NX + i] = Math.max(cut[j * NX + i] * 0.7, s / w); }
    cut = o;
  }
  for (let k = 0; k < n; k++) H[k] -= cut[k];
}

export function padList() {
  const L = LAYOUT, g = L.gondola, P = [{ x: g.bottom[0], z: g.bottom[1], r: 11 }, { x: g.mid[0], z: g.mid[1], r: 11 }, { x: g.top[0], z: g.top[1], r: 12, dy: -1 }];
  for (const c of Object.values(L.chairs)) P.push({ x: c.bottom[0], z: c.bottom[1], r: 12 }, { x: c.top[0], z: c.top[1], r: 9 });      // M3.7: the open terminals need a levelled approach plaza
  { const c = L.chairs.park, dx = c.top[0] - c.bottom[0], dz = c.top[1] - c.bottom[1], l = Math.hypot(dx, dz); P.push({ x: c.bottom[0] - dx / l * 16, z: c.bottom[1] - dz / l * 16, r: 18 }); }      // the park chair's queue approach (16 m back) needs level ground too
  P.push({ x: L.summitLodge.x, z: L.summitLodge.z, r: 14 });                                  // the summit lodge stands on a levelled terrace on the east ridge (M3.7)
  P.push({ x: L.carpet.bottom[0], z: L.carpet.bottom[1], r: 8 }, { x: L.carpet.top[0], z: L.carpet.top[1], r: 6 }, { x: L.camp.x, z: L.camp.z, r: 9 });
  for (const p of L.picnic) P.push({ x: p.x, z: p.z, r: 6 }); for (const v of L.viewpoints) P.push({ x: v.x, z: v.z, r: 5 }); return P;
}
export function buildTerrain(opts = {}) {
  const n = NX * NZ, H = new Float32Array(n), M = { tube: new Float32Array(n), run: new Float32Array(n), path: new Float32Array(n), water: new Float32Array(n), village: new Float32Array(n), river: new Float32Array(n) };
  const idx = (i, j) => j * NX + i;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[idx(i, j)] = baseHeight(X0 + i * STEP, Z0 + j * STEP);
  carveGullies(H);
  const hAt0 = (x, z) => { const fx = clamp((x - X0) / STEP, 0, NX - 1.001), fz = clamp((z - Z0) / STEP, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return lerp(lerp(H[idx(i, j)], H[idx(i + 1, j)], u), lerp(H[idx(i, j + 1)], H[idx(i + 1, j + 1)], u), v); };
  // village plateau
  const V = LAYOUT.village;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP, d = Math.hypot((x - V.x) * 0.85, (z - V.z) * 1.15), w = 1 - smooth(V.r * 0.55, V.r * 1.2, d); if (w > 0) { H[idx(i, j)] = lerp(H[idx(i, j)], V.y + (fbm(x / 14, z / 14, 3, 2) - 0.5) * 1.2 - (z - V.z) * 0.012, w); M.village[idx(i, j)] = w; } }
  // lake basin and river channel
  const Lk = LAYOUT.lake, rp = new Path(spline(LAYOUT.river, 10));
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * STEP, z = Z0 + j * STEP, k = idx(i, j);
    const d = Math.hypot((x - Lk.x) * 0.9, (z - Lk.z) * 1.1) + (vnoise(x / 8, z / 8, 4) - 0.5) * 7;
    const lw = 1 - smooth(Lk.r * 0.65, Lk.r * 1.25, d); if (lw > 0) { const bed = WATER_Y - 3.2 + (1 - smooth(0, Lk.r, d)) * -3; H[k] = lerp(H[k], Math.min(H[k], WATER_Y + 4 - smooth(0, Lk.r, d) * 3), lw * 0.4); H[k] = lerp(H[k], bed, smooth(0.0, 0.7, lw) * (1 - smooth(Lk.r * 0.3, Lk.r * 1.0, d))); if (d < Lk.r) M.water[k] = 1; }
    const q = rp.nearest(x, z); if (q.d < 14) { const rw = 1 - smooth(3.5, 12, q.d); const lvl = Math.max(WATER_Y + 0.3, hAt0(rp.at(q.s).x, rp.at(q.s).z) - 1.6); H[k] = lerp(H[k], Math.min(H[k], lvl - 1.4), rw * 0.9); if (q.d < 5.2) M.river[k] = 1; }
  }
  // building and station pads (first: pistes start and end at their stations' real height): flatten a soft disc to the local height
  const PADS = padList();
  for (const p of PADS) { const cy = hAt0(p.x, p.z) + (p.dy || 0), r = p.r; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP, d = Math.hypot(x - p.x, z - p.z); if (d > r * 1.9) continue; const w = 1 - smooth(r * 0.75, r * 1.9, d); H[idx(i, j)] = lerp(H[idx(i, j)], cy, w); if (d < r * 0.9) M.path[idx(i, j)] = 1; } }

  // the piste network (sr-pistes.js): routed over this terrain, carved in, recorded as a route graph; segments double as T.runs
  const liftLines = [[LAYOUT.gondola.bottom, LAYOUT.gondola.mid], [LAYOUT.gondola.mid, LAYOUT.gondola.top], ...Object.values(LAYOUT.chairs).map(c => [c.bottom, c.top]), [LAYOUT.carpet.bottom, LAYOUT.carpet.top]].map(([a, b]) => ({ a, b }));
  const H0 = H.slice();                                                       // the ground before the pistes: graded banks are coloured like it
  const pistes = opts.noRuns ? null : buildPistes({ H, M, NX, NZ, X0, Z0, STEP, idx, lifts: liftLines, pads: padList() });
  const runs = pistes ? pistes.segments : {};
  // the grid is final: sampling helpers
  // Hs is the height of the VISIBLE ground: each cell is two flat triangles split along the same diagonal as the render mesh below
  // (cell (i,j): diagonal a-d when i+j is even, b-c when odd). A bilinear patch differs from those triangles by up to a quarter of the cell's
  // twist (tens of cm on steep, rough ground), which put skis and feet visibly under (or over) the surface that is drawn.
  const Hs = (x, z) => { const fx = clamp((x - X0) / STEP, 0, NX - 1.001), fz = clamp((z - Z0) / STEP, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = H[idx(i, j)], b = H[idx(i + 1, j)], c = H[idx(i, j + 1)], d = H[idx(i + 1, j + 1)];
    if ((i + j) & 1) return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
    return v >= u ? a + (d - c) * u + (c - a) * v : a + (b - a) * u + (d - b) * v; };
  const normalAt = (x, z, out) => { const e = 1.5, dx = Hs(x + e, z) - Hs(x - e, z), dz = Hs(x, z + e) - Hs(x, z - e); const l = Math.hypot(dx, 2 * e, dz); out = out || { x: 0, y: 0, z: 0 }; out.x = -dx / l; out.y = 2 * e / l; out.z = -dz / l; return out; };
  // Hview: the visible ground everywhere (cameras). Inside the world it is exactly Hs; outside, the analytic mountain takes over,
  // starting from the edge height (so the seam is continuous) and sinking into the sea of cloud far away.
  const Hview = (x, z) => {
    const cx = clamp(x, X0, X1), cz = clamp(z, Z0, Z1), d = Math.hypot(x - cx, z - cz);
    if (d === 0) return Hs(x, z);
    return backdropHeight(x, z, cx, cz, d, Hs(cx, cz));
  };

  // ---- per-vertex terrain data (smooth normal, slope, concavity, coherent noise): computed once, reused by every recolour
  const VN = new Float32Array(n * 3), vt = { slope: new Float32Array(n), conc: new Float32Array(n), nn: new Float32Array(n), nn2: new Float32Array(n), hv: new Float32Array(n) };
  const Hg = (i, j) => H[idx(clamp(i, 0, NX - 1), clamp(j, 0, NZ - 1))];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = idx(i, j), dx = Hg(i + 1, j) - Hg(i - 1, j), dz = Hg(i, j + 1) - Hg(i, j - 1), l = Math.hypot(dx, 2 * STEP, dz);
    VN[k * 3] = -dx / l; VN[k * 3 + 1] = 2 * STEP / l; VN[k * 3 + 2] = -dz / l; vt.slope[k] = 1 - VN[k * 3 + 1];
    let s = 0; for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]) s += Hg(i + a, j + b);
    vt.conc[k] = s / 8 - H[k];                                     // > 0 in hollows and gullies, < 0 on ridges and knolls
    const cv = M.carve ? M.carve[k] : 0;
    if (cv > 0) { const H0g = (a, b) => H0[idx(clamp(a, 0, NX - 1), clamp(b, 0, NZ - 1))], ax = H0g(i + 1, j) - H0g(i - 1, j), az = H0g(i, j + 1) - H0g(i, j - 1);
      let s0 = 0; for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]) s0 += H0g(i + a, j + b);
      vt.slope[k] = lerp(vt.slope[k], 1 - 2 * STEP / Math.hypot(ax, 2 * STEP, az), cv); vt.conc[k] = lerp(vt.conc[k], s0 / 8 - H0[k], cv); }
    const x = X0 + i * STEP, z = Z0 + j * STEP; vt.nn[k] = fbm(x / 14, z / 14, 31, 2); vt.nn2[k] = fbm(x / 6 + 5, z / 6, 33, 2); vt.hv[k] = hash2(i, j, 77);
  }

  // ---- the mesh: non-indexed triangles (so rock can keep its facets) whose normals and colours blend between the smooth
  // per-vertex values and the flat per-face values by a per-triangle "facet" weight: ~0 on snow, grass and pistes, ~1 on steep rock.
  const ntri = (NX - 1) * (NZ - 1) * 2, pos = new Float32Array(ntri * 9), col = new Float32Array(ntri * 9), nor = new Float32Array(ntri * 9), fno = new Float32Array(ntri * 9), fac = new Float32Array(ntri * 3), pst = new Float32Array(ntri * 12), PS = pistes && pistes.pst;
  const tc = { vi: new Uint32Array(ntri * 3), fv: new Uint32Array(ntri * 3), facet: new Float32Array(ntri), noise: new Float32Array(ntri) };
  // the big facet a point belongs to: 2 x 2 cell blocks split along a diagonal that alternates per block
  const bigFacet = (cx, cz) => {
    const bi = Math.min(NX - 3, Math.floor((cx - X0) / (2 * STEP)) * 2), bj = Math.min(NZ - 3, Math.floor((cz - Z0) / (2 * STEP)) * 2);
    const u = (cx - X0) / STEP - bi, v = (cz - Z0) / STEP - bj, alt = ((bi + bj) >> 1) & 1;
    const c00 = idx(bi, bj), c20 = idx(bi + 2, bj), c02 = idx(bi, bj + 2), c22 = idx(bi + 2, bj + 2);
    if (!alt) return u + v < 2 ? [c00, c02, c20, 0] : [c20, c02, c22, 1];
    return u > v ? [c00, c22, c20, 2] : [c00, c02, c22, 3];
  };
  const vp = k => [X0 + (k % NX) * STEP, H[k], Z0 + ((k / NX) | 0) * STEP];
  let t = 0;
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const flip = (i + j) & 1, a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1);
    const T = flip ? [[a, c, b], [b, c, d]] : [[a, c, d], [a, d, b]];
    for (const tri of T) {
      const P = tri.map(k => [X0 + (k % NX) * STEP, H[k], Z0 + ((k / NX) | 0) * STEP]);
      const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cz = (P[0][2] + P[1][2] + P[2][2]) / 3, BF = bigFacet(cx, cz), Q = [vp(BF[0]), vp(BF[1]), vp(BF[2])];
      const ex = Q[1][0] - Q[0][0], ey = Q[1][1] - Q[0][1], ez = Q[1][2] - Q[0][2], fx = Q[2][0] - Q[0][0], fy = Q[2][1] - Q[0][1], fz = Q[2][2] - Q[0][2];
      let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const noise = hash2(BF[0], BF[3], 3); tc.fv[t * 3] = BF[0]; tc.fv[t * 3 + 1] = BF[1]; tc.fv[t * 3 + 2] = BF[2]; let groomed = 0; for (const k of tri) groomed = Math.max(groomed, M.run[k], M.village[k] > 0.5 ? 1 : 0, M.path[k], M.carve ? M.carve[k] : 0);
      const f = clamp(smooth(0.4, 0.62, 1 - ny + (noise - 0.5) * 0.08) * (1 - groomed), 0, 1);
      tc.facet[t] = f; tc.noise[t] = noise;
      for (let v = 0; v < 3; v++) {
        const k = tri[v], o = t * 9 + v * 3; tc.vi[t * 3 + v] = k; pos[o] = P[v][0]; pos[o + 1] = P[v][1]; pos[o + 2] = P[v][2];
        nor[o] = VN[k * 3]; nor[o + 1] = VN[k * 3 + 1]; nor[o + 2] = VN[k * 3 + 2]; fno[o] = nx; fno[o + 1] = ny; fno[o + 2] = nz; fac[t * 3 + v] = f; if (PS) { const q4 = (t * 3 + v) * 4; pst[q4] = PS.mask[k]; pst[q4 + 1] = PS.s[k]; pst[q4 + 2] = PS.l[k]; pst[q4 + 3] = PS.grade[k]; }
      }
      t++;
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('fnormal', new THREE.BufferAttribute(fno, 3)); geo.setAttribute('facet', new THREE.BufferAttribute(fac, 1)); geo.setAttribute('pst', new THREE.BufferAttribute(pst, 4)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeBoundingSphere(); geo.computeBoundingBox();
  const T = { H, M, Hs, Hview, normalAt, idx, geo, tc, vt, ntri, vcol: new Float32Array(n * 3), runs, pistes, riverPath: rp, X0, Z0, X1, Z1, STEP, NX, NZ };
  T.park = buildPark(T);
  return T;
}

// the backdrop beyond the grid: the edge height carries outwards and fades into the analytic mountain within ~70 m,
// then everything sinks below the cloud sea far away (sooner to the south, where the valley opens)
export function backdropHeight(x, z, cx, cz, d, edgeH) {
  const b = baseHeight(x, z, 0), w = smooth(0, 70, d);
  let h = lerp(edgeH + (b - baseHeight(cx, cz, 0)), b, w);
  const south = smooth(-40, 160, z - Z1 + Math.abs(x) * 0.1), far = Math.max(Math.abs(x) - X1, Z0 - z, z - Z1);
  h = lerp(h, -80, smooth(lerp(660, 120, south), lerp(716, 420, south), far));
  return h;
}

// ---------------------------------------------------------------- seasonal colouring
const C = h => new THREE.Color(h);
const PAL = {
  // [low meadow, high meadow, accent/patch, spring mud]
  spring: [C(0x8cc157), C(0x93b255), C(0x6e8f3e), C(0xb9a46a)],
  summer: [C(0x62a043), C(0x7bad4a), C(0x4f8a38), C(0xa8a05c)],
  fall: [C(0xc8a444), C(0xb4852f), C(0x9c5e26), C(0xd2b45e)],
  winter: [C(0xdfe9ee), C(0xd2e0e8), C(0xc6d6e0), C(0xe9f1f4)],
  rock: [C(0x8a8588), C(0x716c72), C(0x7d7a80), C(0x5f5a62)],
  rockWarm: [C(0x9a8872), C(0x7e6e60)], slate: C(0x58606e),
  snow: C(0xf6f9fc), snowShade: C(0xe2ebf4),
  run: { winter: C(0xffffff), other: [C(0x9fd070), C(0x8bc060)] },
  sand: C(0xd8c58f), mud: C(0x7a5c3c), lawn: [C(0x78b24d), C(0x6aa044)],
  forest: { spring: C(0x3f6e3c), summer: C(0x2f5f34), fall: C(0x4e5a2e), winter: C(0x5d7468) },
};
const SNOWLINE = { winter: -60, spring: 34, summer: 84, fall: 58 };
export function snowLineFor(season, add) { return SNOWLINE[season] - (season === 'winter' ? 0 : add); }

// One ground colour from local facts; shared by the terrain and the backdrop so both agree at the seam.
// g: { h, slope, conc, nn, nn2, hv, run, tube, water, river, village, forest }
const tmp2 = new THREE.Color(), tmp3 = new THREE.Color();
export function groundColor(out, g, season, sl) {
  const meadow = PAL[season], { h, slope, conc, nn } = g;
  // vegetation: lawn in the valley, alpine pasture higher up, coherent darker patches
  const alt = smooth(8, 56, h); out.copy(meadow[0]).lerp(meadow[1], clamp(alt * 0.8 + (nn - 0.5) * 0.7, 0, 1)).lerp(meadow[2], smooth(0.5, 0.85, nn) * 0.55);
  if (season === 'spring') out.lerp(meadow[3], smooth(0.62, 0.9, g.nn2) * 0.7);
  if (g.village > 0.4) out.lerp(PAL.lawn[g.hv > 0.5 ? 0 : 1], 0.55 * g.village).lerp(season === 'winter' ? PAL.snow : season === 'fall' ? meadow[0] : PAL.lawn[0], 0.35);
  if (g.forest > 0) out.lerp(PAL.forest[season], g.forest);
  // exposed rock: steep ground and the high crests; ribs (convex) more than hollows
  const rockAmt = clamp(smooth(0.3, 0.52, slope + (nn - 0.5) * 0.16 - conc * 0.02) + smooth(80, 125, h) * 0.35, 0, 1);
  if (rockAmt > 0) { tmp2.copy(PAL.rock[(g.hv * 4) | 0]).lerp(PAL.rockWarm[(nn * 2) | 0], 0.3 * nn); if (season === 'winter') tmp2.lerp(PAL.slate, 0.5).multiplyScalar(0.78); out.lerp(tmp2, rockAmt); }
  // snow cover: above the seasonal snow line, broken up by coherent noise; hollows and gullies hold it longest, steep rock sheds it
  const steepShed = smooth(0.4, 0.62, slope + (nn - 0.5) * 0.14 - conc * 0.03);
  let cover = smooth(sl - 7, sl + 7, h + (nn - 0.5) * 18 + clamp(conc, -2, 4) * 3) * (1 - steepShed * 0.95);
  if (season === 'winter') cover = Math.max(cover, 1 - smooth(0.5, 0.7, slope + (nn - 0.5) * 0.16 - conc * 0.03) * 0.92);
  if (h > 96) cover = Math.max(cover, 0.95 - steepShed * 0.8);
  if (cover > 0) { tmp3.copy(PAL.snow).lerp(PAL.snowShade, clamp(0.25 + (g.nn2 - 0.5) * 0.5 + clamp(conc, 0, 3) * 0.1, 0, 1)); out.lerp(tmp3, clamp(cover, 0, 1)); }
  // groomed runs and shorelines
  if (g.run > 0.34) { if (season === 'winter' || h > sl + 4 || (season === 'spring' && g.tube > 0.3)) out.lerp(PAL.snow, 0.9); else out.lerp(PAL.run.other[g.hv > 0.5 ? 0 : 1], 0.16 * (1 - rockAmt)); }
  const shore = season === 'winter' ? PAL.snowShade : PAL.sand;
  if (g.water > 0.34 || g.river > 0.34) { if (h < WATER_Y + 0.5) { out.copy(shore); if (season !== 'winter') out.lerp(PAL.mud, 0.25 + g.hv * 0.3); } }
  if (h < WATER_Y + 1.1 && h > WATER_Y - 6 && (g.water > 0 || g.river > 0)) out.lerp(shore, 0.6);
  // baked ambient occlusion: hollows a touch darker, crests a touch lighter
  out.multiplyScalar(clamp(1 - conc * 0.03, 0.84, 1.04));
  return out;
}

const G = { h: 0, slope: 0, conc: 0, nn: 0, nn2: 0, hv: 0, run: 0, tube: 0, water: 0, river: 0, village: 0, forest: 0, carve: 0 }, tmp = new THREE.Color(), tri = new THREE.Color();
export function recolor(T, season, snowAdd, out) {
  const sl = snowLineFor(season, snowAdd), vt = T.vt, M = T.M, VC = T.vcol, n = T.NX * T.NZ;
  for (let k = 0; k < n; k++) {
    G.h = T.H[k]; G.slope = vt.slope[k]; G.conc = vt.conc[k]; G.nn = vt.nn[k]; G.nn2 = vt.nn2[k]; G.hv = vt.hv[k];
    G.run = M.run[k]; G.tube = M.tube[k]; G.water = M.water[k]; G.river = M.river[k]; G.village = M.village[k];
    groundColor(tmp, G, season, sl); VC[k * 3] = tmp.r; VC[k * 3 + 1] = tmp.g; VC[k * 3 + 2] = tmp.b;
  }
  // faceted triangles take one flat colour (their average, with a little per-face jitter); smooth ones keep the vertex gradient
  const tc = T.tc;
  for (let t = 0; t < T.ntri; t++) {
    const f = tc.facet[t], a = tc.vi[t * 3] * 3, b = tc.vi[t * 3 + 1] * 3, c = tc.vi[t * 3 + 2] * 3, o = t * 9, A = tc.fv[t * 3] * 3, B = tc.fv[t * 3 + 1] * 3, Cc = tc.fv[t * 3 + 2] * 3;
    if (f < 0.02 || snowOf(VC, a) > 0.98) { for (const [v, s] of [[0, a], [1, b], [2, c]]) { out[o + v * 3] = VC[s]; out[o + v * 3 + 1] = VC[s + 1]; out[o + v * 3 + 2] = VC[s + 2]; } continue; }
    const j = 1 + (tc.noise[t] - 0.5) * 0.12;
    tri.setRGB((VC[A] + VC[B] + VC[Cc]) / 3 * j, (VC[A + 1] + VC[B + 1] + VC[Cc + 1]) / 3 * j, (VC[A + 2] + VC[B + 2] + VC[Cc + 2]) / 3 * j);
    const fe = f * (1 - 0.9 * snowOf(VC, a));
    for (const [v, s] of [[0, a], [1, b], [2, c]]) { out[o + v * 3] = lerp(VC[s], tri.r, fe); out[o + v * 3 + 1] = lerp(VC[s + 1], tri.g, fe); out[o + v * 3 + 2] = lerp(VC[s + 2], tri.b, fe); }
  }
}
// how snowy a (linear) vertex colour is; mirrors the snow weight in the terrain shader
const snowOf = (VC, a) => smooth(0.42, 0.7, Math.min(VC[a], VC[a + 1], VC[a + 2]));
export function waterY() { return WATER_Y; }

// ---------------------------------------------------------------- terrain material
// Lambert + two touches, both driven by the albedo so they only affect snow:
//  * cool shadows: the ambient (sky) light reaching shaded snow is tinted blue, as on real snow; sunlit snow stays warm white
//  * sparkle: sparse glints on sunlit snow near the camera that twinkle as the view moves (never at night, in overcast or far away)
export function terrainMaterial(opts = {}) {
  // M3.4 night lighting: uLightMap = a baked map of light pools (R: village lamps and doors, G: night-skiing floodlights, B: lift stations) over the rectangle uLightRect (x0, z0, 1/width, 1/depth);
  // uLvl = how bright each channel is right now (the schedule of sr-lights.js). No dynamic lights: the pools are added to the snow's own shading.
  const U = { uCool: { value: new THREE.Color(0.8, 0.9, 1.14) }, uSpark: { value: 1 }, uPiste: { value: 1 }, uLightMap: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) }, uLightRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uLvl: { value: new THREE.Vector3() }, uWet: { value: 0 }, uTrailMap: { value: new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) }, uLvlT: { value: 0 } };      // uTrailMap / uLvlT (M3.7): the coloured night-trail light map (RGB = colour x strength) and how bright it is now      // uWet (M3.5): how wet the ground is (rain, spring melt)   // uPiste: how groomed the pistes look (season)
  U.uLightMap.value.needsUpdate = true; U.uTrailMap.value.needsUpdate = true;
  const { facets, ...mo } = opts, m = new THREE.MeshLambertMaterial({ vertexColors: true, ...mo });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n#ifdef SR_FACETS\nattribute vec3 fnormal; attribute float facet; attribute vec4 pst; varying vec4 vPst;\n#endif')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
#ifdef SR_FACETS
  { float sw = smoothstep(0.42, 0.7, min(color.r, min(color.g, color.b))); objectNormal = normalize(mix(objectNormal, fnormal, facet * (1.0 - 0.9 * sw))); }
#endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#ifdef SR_FACETS\nvPst = pst;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform vec3 uCool; uniform float uSpark; uniform float uPiste; uniform sampler2D uLightMap; uniform vec4 uLightRect; uniform vec3 uLvl; uniform float uWet; uniform sampler2D uTrailMap; uniform float uLvlT;\n#ifdef SR_FACETS\nvarying vec4 vPst;\n#endif\nfloat srH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float srPiste = 0.0; vec3 srTint = vec3(1.0);
#ifdef SR_FACETS
  if (vPst.x > 0.01 && uPiste > 0.0) {
    float sn = smoothstep(0.42, 0.7, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
    float dd = length(cameraPosition - vWP);
    float wob = sin(vWP.x * 0.37 + sin(vWP.z * 0.23) * 2.0) * 0.5 + sin(vWP.z * 0.53 + vWP.x * 0.11) * 0.5;
    float m = smoothstep(0.3, 0.8, vPst.x + wob * 0.16) * sn * uPiste;                       // soft, slightly ragged powder edge
    float berm = smoothstep(0.02, 0.22, vPst.x + wob * 0.16) * (1.0 - smoothstep(0.22, 0.42, vPst.x + wob * 0.16)) * sn;   // shade of the berm just outside
    float cord = 0.5 + 0.5 * cos(vPst.z * 10.47);                                   // corduroy ridges (0.6 m) along the direction of travel
    float tr = 0.0;
    for (int k = 0; k < 4; k++) { float fk = float(k); float c = (fk - 1.5) * 2.4 + sin(vPst.y / (8.0 + fk * 3.0) + fk * 1.7) * (1.1 + fk * 0.35); float d = abs(abs(vPst.z - c) - 0.11); tr += 1.0 - smoothstep(0.025, 0.06, d); }
    float fc = 1.0 - smoothstep(14.0, 60.0, dd), ft = 1.0 - smoothstep(8.0, 40.0, dd);
    float band = (1.0 - abs(m - 0.5) * 2.0) * sn;                                    // the powder berm along the edge, a touch brighter
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.9, 0.918, 0.95) * (1.0 + 0.035 * (cord - 0.5) * fc) * (1.0 - 0.06 * min(tr, 1.0) * ft), m) * (1.0 + 0.05 * band) * (1.0 - 0.06 * berm);
    srPiste = m;
    // grade tint, faint close up and clearer from the overview (green / blue / red / black / park), so the network reads from above
    float gc = floor(vPst.w + 0.5), far = smoothstep(60.0, 260.0, dd);
    vec3 gt = gc < 0.5 ? vec3(1.0) : gc < 1.5 ? vec3(0.86, 1.0, 0.88) : gc < 2.5 ? vec3(0.84, 0.92, 1.08) : gc < 3.5 ? vec3(1.08, 0.86, 0.86) : gc < 4.5 ? vec3(0.78, 0.79, 0.84) : gc < 5.5 ? vec3(1.08, 0.94, 0.8) : vec3(1.04, 1.0, 0.86);
    srTint = mix(vec3(1.0), gt, 0.2 + 0.45 * far);
  }
#endif`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  { float snowW = smoothstep(0.55, 0.82, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
    reflectedLight.indirectDiffuse *= mix(vec3(1.0), uCool, snowW);
    { float wk = uWet * (1.0 - 0.55 * snowW); reflectedLight.indirectDiffuse *= 1.0 - 0.3 * wk; reflectedLight.directDiffuse *= 1.0 - 0.36 * wk; }       // wet ground is darker (snow only a little greyer)
    // light pools on the ground (night): warm village lamps, cool-white floodlights, warm station lamps; strongest on bright snow, faint on rock and grass
    if (uLvl.x + uLvl.y + uLvl.z > 0.001) { vec3 lm = texture2D(uLightMap, (vWP.xz - uLightRect.xy) * uLightRect.zw).rgb; vec3 lc = lm.r * uLvl.x * vec3(1.0, 0.66, 0.32) + lm.g * uLvl.y * vec3(0.74, 0.86, 1.0) + lm.b * uLvl.z * vec3(1.0, 0.72, 0.38);
      float srUp = clamp(inverseTransformDirection(normal, viewMatrix).y, 0.0, 1.0);      // a pool of light lies on the ground: cliffs and steep rock do not catch it
      reflectedLight.indirectDiffuse += diffuseColor.rgb * lc * (0.2 + 0.8 * snowW) * srUp * srUp * 0.95; }
    if (uLvlT > 0.001) { vec3 tm = texture2D(uTrailMap, (vWP.xz - uLightRect.xy) * uLightRect.zw).rgb;      // coloured night trails (M3.7): electric light that follows the piste, strongest on snow
      float tUp = clamp(inverseTransformDirection(normal, viewMatrix).y, 0.0, 1.0);
      reflectedLight.indirectDiffuse += (diffuseColor.rgb * 0.75 + 0.25) * tm * uLvlT * (0.25 + 0.75 * snowW) * tUp * tUp * 0.23; }
    float direct = dot(reflectedLight.directDiffuse, vec3(0.333)) / max(0.05, dot(diffuseColor.rgb, vec3(0.333)));
    vec3 cell = floor(vWP * 3.0); vec3 vd = normalize(cameraPosition - vWP);
    float tw = srH(cell + floor(vd * 9.0));
    float dist = length(cameraPosition - vWP);
    float sp = step(0.992, tw) * (1.0 - srPiste * 0.85) * snowW * smoothstep(0.35, 0.9, direct) * (1.0 - smoothstep(25.0, 95.0, dist)) * uSpark;
    reflectedLight.directDiffuse += vec3(sp * 0.55); }`)
      // soft highlight shoulder: sunlit snow eases towards white instead of clipping, so groomed pistes and snow relief stay readable
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
        'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;\n  outgoingLight = mix(outgoingLight, 0.8 + 0.2 * (1.0 - exp(-(outgoingLight - 0.8) / 0.2)), step(0.8, outgoingLight));\n  outgoingLight *= mix(vec3(1.0), vec3(0.91, 0.925, 0.955) * srTint, srPiste);   // groomed tone on the final colour: readable even in bright sun');
  };
  if (facets !== false) m.defines = { SR_FACETS: '' };
  m.userData.U = U; m.customProgramCacheKey = () => 'sr-terrain' + (facets !== false ? 'F' : '');
  return m;
}
