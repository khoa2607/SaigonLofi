// Ski Resort: the alpine valley. A heightfield (shared by the mesh, the NPCs and the playable experiences) with carved ski runs, a river, a lake and the village plateau.
// The mesh is flat-shaded low-poly; seasons only recolour its triangles (no rebuild).
import * as THREE from 'three';
import { fbm, ridged, smooth, smax, clamp, lerp, hash2, vnoise, spline, Path, mulberry32 } from './sr-util.js';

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
    gondolaWalk: [[0, 76], [-14, 64], [-30, 50], [-40, 40]],
    east: [[0, 76], [20, 80], [44, 86], [60, 100]],
    west: [[0, 76], [-24, 82], [-48, 90], [-62, 106]],
    lakeTrail: [[0, 130], [30, 132], [64, 126], [96, 118]],
    bridge: [[58, 40], [80, 38], [96, 36], [112, 36]],
    hike: [[0, 76], [-8, 56], [18, 30], [44, 20], [58, 40], [84, 40]],
    viewW: [[-40, 40], [-70, 20], [-100, -6], [-112, -22]],
    forest: [[-62, 106], [-92, 112], [-120, 96], [-136, 70], [-120, 40]],
    summitWalk: [[6, -150], [12, -156], [14, -160]],
  },
  bike: [[-24, -46], [6, -36], [32, -22], [24, 0], [10, 20], [26, 46], [14, 66]],
  bike2: [[-24, -46], [-40, -60], [-24, -80], [12, -66], [30, -42]],
  camp: { x: 78, z: 122 },
  picnic: [{ x: -92, z: 120 }, { x: 40, z: 138 }, { x: -50, z: 140 }],
  viewpoints: [{ x: -112, z: -22, name: 'West Viewpoint' }, { x: 84, z: 40, name: 'River Bridge' }, { x: 14, z: -160, name: 'Summit Terrace' }],
  rink: { x: 34, z: 76, r: 13 },
};

function baseHeight(x, z) {
  const t = smooth(110, -150, z);
  let h = 4 + 46 * Math.pow(t, 1.2);
  const P = [[0, -178, 132, 70, 58], [-122, -148, 94, 64, 56], [118, -152, 100, 62, 58], [-196, -66, 64, 46, 54], [198, -54, 70, 50, 56], [-62, -238, 112, 62, 42], [64, -240, 106, 64, 42], [-30, -108, 58, 44, 34], [34, -96, 50, 40, 32]];
  let m = 0;
  for (const [px, pz, ph, sx, sz] of P) { const dx = (x - px) / sx, dz = (z - pz) / sz; m = smax(m, ph * 0.82 * Math.exp(-(dx * dx + dz * dz)), 14); }
  const mask = smooth(70, -60, z);
  const rid = ridged(x / 52 + 3, z / 52, 5, 4), f = fbm(x / 20, z / 20, 9, 3), f2 = fbm(x / 9 + 40, z / 9, 13, 2);
  h += m + (rid - 0.45) * 30 * smooth(8, 70, m) + (f - 0.5) * 7 * (0.3 + mask) + (f2 - 0.5) * 2.6;
  // an enclosing rim so the world reads as a bowl, with the valley opening gently southwards
  const rx = smooth(150, 236, Math.abs(x)), rz = smooth(150, 218, z);
  h += (rx * 62 + rz * 34) * (0.7 + 0.5 * fbm(x / 30, z / 30, 21, 2));
  return h;
}

export function padList() {
  const L = LAYOUT, g = L.gondola, P = [{ x: g.bottom[0], z: g.bottom[1], r: 11 }, { x: g.mid[0], z: g.mid[1], r: 11 }, { x: g.top[0], z: g.top[1], r: 12, dy: -1 }];
  for (const c of Object.values(L.chairs)) P.push({ x: c.bottom[0], z: c.bottom[1], r: 7 }, { x: c.top[0], z: c.top[1], r: 7 });
  P.push({ x: L.carpet.bottom[0], z: L.carpet.bottom[1], r: 8 }, { x: L.carpet.top[0], z: L.carpet.top[1], r: 6 }, { x: L.camp.x, z: L.camp.z, r: 9 });
  for (const p of L.picnic) P.push({ x: p.x, z: p.z, r: 6 }); for (const v of L.viewpoints) P.push({ x: v.x, z: v.z, r: 5 }); return P;
}
export function buildTerrain() {
  const n = NX * NZ, H = new Float32Array(n), M = { tube: new Float32Array(n), run: new Float32Array(n), path: new Float32Array(n), water: new Float32Array(n), village: new Float32Array(n), river: new Float32Array(n) };
  const idx = (i, j) => j * NX + i;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[idx(i, j)] = baseHeight(X0 + i * STEP, Z0 + j * STEP);
  const hAt0 = (x, z) => { const fx = clamp((x - X0) / STEP, 0, NX - 1.001), fz = clamp((z - Z0) / STEP, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return lerp(lerp(H[idx(i, j)], H[idx(i + 1, j)], u), lerp(H[idx(i, j + 1)], H[idx(i + 1, j + 1)], u), v); };
  // village plateau
  const V = LAYOUT.village;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP, d = Math.hypot((x - V.x) * 0.85, (z - V.z) * 1.15), w = 1 - smooth(V.r * 0.55, V.r * 1.2, d); if (w > 0) { H[idx(i, j)] = lerp(H[idx(i, j)], V.y + (fbm(x / 14, z / 14, 3, 2) - 0.5) * 1.2 - (z - V.z) * 0.012, w); M.village[idx(i, j)] = w; } }
  // lake basin and river channel
  const Lk = LAYOUT.lake, rp = new Path(spline(LAYOUT.river, 10));
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * STEP, z = Z0 + j * STEP, k = idx(i, j);
    const d = Math.hypot((x - Lk.x) * 0.9, (z - Lk.z) * 1.1) + (vnoise(x / 8, z / 8, 4) - 0.5) * 7;
    const lw = 1 - smooth(Lk.r * 0.65, Lk.r * 1.25, d); if (lw > 0) { const bed = WATER_Y - 3.2 + (1 - smooth(0, Lk.r, d)) * -3; H[k] = lerp(H[k], Math.min(H[k], WATER_Y + 4 - smooth(0, Lk.r, d) * 3) , lw * 0.4); H[k] = lerp(H[k], bed, smooth(0.0, 0.7, lw) * (1 - smooth(Lk.r * 0.3, Lk.r * 1.0, d)) ) ; if (d < Lk.r) M.water[k] = 1; }
    const q = rp.nearest(x, z); if (q.d < 14) { const rw = 1 - smooth(3.5, 12, q.d); const lvl = Math.max(WATER_Y + 0.3, hAt0(rp.at(q.s).x, rp.at(q.s).z) - 1.6); H[k] = lerp(H[k], Math.min(H[k], lvl - 1.4) , rw * 0.9); if (q.d < 5.2) M.river[k] = 1; }
  }
  // ski runs: a draped centre line with a smoothed profile, carved flat across with soft banks
  const runs = {};
  for (const [id, r] of Object.entries(LAYOUT.runs)) {
    const pl = spline(r.pts, 10), path = new Path(pl), hs = pl.map(p => hAt0(p[0], p[1]));
    const sm = hs.map((_, i) => { let s = 0, c = 0; for (let k = -6; k <= 6; k++) { const q = hs[clamp(i + k, 0, hs.length - 1)]; s += q; c++; } return s / c; });
    runs[id] = { id, ...r, path, prof: sm };
    const wd = r.w * 0.5;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP; let bx0 = 1e9; for (const p of r.pts) bx0 = Math.min(bx0, Math.abs(p[0] - x) + Math.abs(p[1] - z));
      if (bx0 > 140) continue; const q = path.nearest(x, z); if (q.d > wd + 9) continue;
      const si = clamp(Math.round(q.s / (path.len / (pl.length - 1))), 0, pl.length - 1), tgt = sm[si] - 0.2, w = 1 - smooth(wd * 0.8, wd + 8, q.d), k = idx(i, j);
      H[k] = lerp(H[k], tgt + (q.d > wd ? (q.d - wd) * 0.25 : 0), w); if (q.d < wd + 0.5) { M.run[k] = Math.max(M.run[k], 1); if (r.grade === 'tube') M.tube[k] = 1; }
    }
  }

  // building and station pads: flatten a soft disc to the local height so stations, camps and viewpoints sit on level ground
  const PADS = padList();
  for (const p of PADS) { const cy = hAt0(p.x, p.z) + (p.dy || 0), r = p.r; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP, d = Math.hypot(x - p.x, z - p.z); if (d > r * 1.9) continue; const w = 1 - smooth(r * 0.75, r * 1.9, d); H[idx(i, j)] = lerp(H[idx(i, j)], cy, w); if (d < r * 0.9) M.path[idx(i, j)] = 1; } }
  // the grid is final: sampling helpers
  const Hs = (x, z) => { const fx = clamp((x - X0) / STEP, 0, NX - 1.001), fz = clamp((z - Z0) / STEP, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return lerp(lerp(H[idx(i, j)], H[idx(i + 1, j)], u), lerp(H[idx(i, j + 1)], H[idx(i + 1, j + 1)], u), v); };
  const normalAt = (x, z, out) => { const e = 1.5, dx = Hs(x + e, z) - Hs(x - e, z), dz = Hs(x, z + e) - Hs(x, z - e); const l = Math.hypot(dx, 2 * e, dz); out = out || { x: 0, y: 0, z: 0 }; out.x = -dx / l; out.y = 2 * e / l; out.z = -dz / l; return out; };
  // ---- the low-poly mesh (non-indexed, flat shaded): per-triangle data for the seasonal recolouring
  const tris = NX - 1, ntri = (NX - 1) * (NZ - 1) * 2, pos = new Float32Array(ntri * 9), col = new Float32Array(ntri * 9);
  const tc = { x: new Float32Array(ntri), z: new Float32Array(ntri), h: new Float32Array(ntri), ny: new Float32Array(ntri), nz: new Float32Array(ntri), run: new Float32Array(ntri), water: new Float32Array(ntri), village: new Float32Array(ntri), river: new Float32Array(ntri), noise: new Float32Array(ntri), shore: new Float32Array(ntri), tube: new Float32Array(ntri) };
  let t = 0; const v = (i, j) => [X0 + i * STEP, H[idx(i, j)], Z0 + j * STEP];
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const flip = (i + j) & 1, a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1), ids = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]];
    const T = flip ? [[a, c, b, [0, 2, 1]], [b, c, d, [1, 2, 3]]] : [[a, c, d, [0, 2, 3]], [a, d, b, [0, 3, 1]]];
    for (const [p, q, r, ix] of T) {
      pos.set([...p, ...q, ...r], t * 9);
      const ex = q[0] - p[0], ey = q[1] - p[1], ez = q[2] - p[2], fx = r[0] - p[0], fy = r[1] - p[1], fz = r[2] - p[2];
      let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; const l = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      tc.x[t] = (p[0] + q[0] + r[0]) / 3; tc.z[t] = (p[2] + q[2] + r[2]) / 3; tc.h[t] = (p[1] + q[1] + r[1]) / 3; tc.ny[t] = ny / l; tc.nz[t] = nz / l;
      let run = 0, wat = 0, vil = 0, riv = 0, tub = 0; for (const k of ix) { const [ii, jj] = ids[k], kk = idx(ii, jj); tub += M.tube[kk]; run += M.run[kk]; wat += M.water[kk]; vil += M.village[kk]; riv += M.river[kk]; }
      tc.tube[t] = tub / 3; tc.run[t] = run / 3; tc.water[t] = wat / 3; tc.village[t] = vil / 3; tc.river[t] = riv / 3; tc.noise[t] = hash2(t, 7, 3); tc.shore[t] = 0;
      t++;
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.computeBoundingBox();
  return { H, M, Hs, normalAt, idx, geo, tc, ntri, runs, riverPath: rp, X0, Z0, X1, Z1, STEP, NX, NZ };
}

// ---------------------------------------------------------------- seasonal colouring of the triangles
const C = h => new THREE.Color(h);
const PAL = {
  // [low meadow, high meadow, accent/patch]
  spring: [C(0x8cc157), C(0x93b255), C(0x6e8f3e), C(0xb9a46a)],
  summer: [C(0x62a043), C(0x7bad4a), C(0x4f8a38), C(0xa8a05c)],
  fall: [C(0xc8a444), C(0xb4852f), C(0x9c5e26), C(0xd2b45e)],
  winter: [C(0xdfe9ee), C(0xd2e0e8), C(0xc6d6e0), C(0xe9f1f4)],
  rock: [C(0x8a8588), C(0x716c72), C(0x9a9490), C(0x5f5a62)],
  rockWarm: [C(0x9a8872), C(0x7e6e60)],
  snow: [C(0xf5f9fc), C(0xe6eef6), C(0xdae6f2)],
  run: { winter: C(0xffffff), other: [C(0x9fd070), C(0x8bc060)] },
  sand: C(0xd8c58f), mud: C(0x7a5c3c), dirt: C(0x8a6e4c), lawn: [C(0x78b24d), C(0x6aa044)],
};
const SNOWLINE = { winter: -60, spring: 34, summer: 84, fall: 58 };
const tmp = new THREE.Color(), tmp2 = new THREE.Color();
export function snowLineFor(season, add) { return SNOWLINE[season] - (season === 'winter' ? 0 : add); }
export function recolor(T, season, snowAdd, out) {
  const tc = T.tc, col = out, sl = snowLineFor(season, snowAdd), meadow = PAL[season];
  for (let t = 0; t < T.ntri; t++) {
    const h = tc.h[t], ny = tc.ny[t], nz = tc.nz[t], n = tc.noise[t], x = tc.x[t], z = tc.z[t];
    const slope = 1 - ny, nn = fbm(x / 14, z / 14, 31, 2);
    // ground: lawn in the valley, alpine pasture above, rock on steep or very high ground
    const alt = smooth(8, 56, h); tmp.copy(meadow[0]).lerp(meadow[1], alt * 0.8 + (nn - 0.5) * 0.7).lerp(meadow[2], smooth(0.5, 0.85, nn) * 0.55);
    if (season === 'spring') tmp.lerp(meadow[3], smooth(0.62, 0.9, fbm(x / 6 + 5, z / 6, 33, 2)) * 0.7);   // mud and brown patches where the snow left
    if (tc.village[t] > 0.4) tmp.lerp(PAL.lawn[n > 0.5 ? 0 : 1], 0.55 * tc.village[t]).lerp(season === 'winter' ? PAL.snow[0] : season === 'fall' ? meadow[0] : PAL.lawn[0], 0.35);
    const rockAmt = smooth(0.25, 0.5, slope + (nn - 0.5) * 0.2) + smooth(70, 118, h) * 0.4;
    if (rockAmt > 0) { const rc = PAL.rock[(n * 4) | 0]; tmp2.copy(rc).lerp(PAL.rockWarm[(n * 2) | 0], 0.35 * nn); tmp.lerp(tmp2, clamp(rockAmt, 0, 1)); }
    // snow: above the (seasonal) snow line, softly broken up; steep faces hold less
    let cover = smooth(sl - 7, sl + 7, h + (nn - 0.5) * 18) * (1 - smooth(0.3, 0.62, slope) * (season === 'winter' ? 0.55 : 0.85));
    if (season === 'winter') cover = Math.max(cover, 0.94 - smooth(0.4, 0.7, slope) * 0.5);
    if (h > 96) cover = Math.max(cover, 0.92 - smooth(0.5, 0.8, slope) * 0.5);
    if (cover > 0) { tmp2.copy(PAL.snow[(n * 3) | 0]); tmp.lerp(tmp2, clamp(cover, 0, 1)); }
    // groomed runs and shorelines
    if (tc.run[t] > 0.34) { if (season === 'winter' || h > sl + 4 || (season === 'spring' && tc.tube[t] > 0.3)) { tmp.lerp(PAL.run.winter, 0.9); if (!(tc.tube[t] > 0.3)) tmp.multiplyScalar(0.965 + 0.05 * ((t >> 1) & 1)); } else tmp.lerp(PAL.run.other[n > 0.5 ? 0 : 1], 0.8); }
    if (tc.water[t] > 0.34 || tc.river[t] > 0.34) { if (h < WATER_Y + 0.5) tmp.copy(PAL.sand).lerp(PAL.mud, 0.25 + n * 0.3); }
    if (h < WATER_Y + 1.1 && h > WATER_Y - 6 && (tc.water[t] > 0 || tc.river[t] > 0)) tmp.lerp(PAL.sand, 0.6);
    // facet jitter keeps the low-poly look alive
    const j = 0.94 + n * 0.12; const k = t * 9;
    for (let c = 0; c < 3; c++) { col[k + c * 3] = tmp.r * j; col[k + c * 3 + 1] = tmp.g * j; col[k + c * 3 + 2] = tmp.b * j; }
  }
}
export function waterY() { return WATER_Y; }
