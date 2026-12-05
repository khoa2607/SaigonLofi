// Ski Resort: everything that grows out of the terrain: the backdrop mountains beyond the edge, draped trails, pines and larches, rocks, wildflowers, river and lake.
// All geometry is built once; seasons only change instance colours/scales and material colours.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { mulberry32, clamp, lerp, smooth, hash2, fbm, spline, Path, TAU } from './sr-util.js';
import { LAYOUT, WATER_Y, X0, X1, Z0, Z1, terrainMaterial, groundColor, snowLineFor } from './sr-terrain.js';

const col = h => new THREE.Color(h);
function paint(g, c, jit = 0, seed = 1) { const n = g.attributes.position.count, a = new Float32Array(n * 3), cc = col(c); for (let i = 0; i < n; i += 3) { const j = 1 + (hash2(i, seed, 5) - 0.5) * jit; for (let k = 0; k < 3 && i + k < n; k++) { a[(i + k) * 3] = cc.r * j; a[(i + k) * 3 + 1] = cc.g * j; a[(i + k) * 3 + 2] = cc.b * j; } } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const flat = g => g.index ? g.toNonIndexed() : g;
const mat = (o = {}) => new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true, ...o });
// faceted rock whose upward-facing faces carry snow above a snow line (uLine, world height): snow caps instead of whitened boulders
function snowCapMat() {
  const U = { uLine: { value: -100 } }, m = mat();
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 srW = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
srW = instanceMatrix * srW;
#endif
vWP = (modelMatrix * srW).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uLine;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n{ vec3 wn = normalize(vec3(transpose(viewMatrix) * vec4(normal, 0.0))); float cap = smoothstep(0.6, 0.8, wn.y) * smoothstep(uLine - 5.0, uLine + 5.0, vWP.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 0.99), cap); }'); };
  m.userData.U = U; m.customProgramCacheKey = () => 'sr-snowcap'; return m;
}

// ------------------------------------------------------------ trails and paths (draped ribbons)
export function buildPaths(T) {
  const P = {}; for (const [k, pts] of Object.entries(LAYOUT.paths)) P[k] = new Path(spline(pts, 8));
  P.bike = new Path(spline(LAYOUT.bike, 8)); P.bike2 = new Path(spline(LAYOUT.bike2, 8));
  return P;
}
function ribbon(T, pl, w, lift, uvScale = 0.1) {
  const pos = [], uv = [], idx = [], n = pl.length;
  for (let i = 0; i < n; i++) { const a = pl[Math.max(0, i - 1)], b = pl[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const nx = -dz, nz = dx;
    for (const s of [-1, 1]) { const x = pl[i][0] + nx * w * 0.5 * s, z = pl[i][1] + nz * w * 0.5 * s; pos.push(x, T.Hs(x, z) + lift, z); uv.push(s < 0 ? 0 : 1, i * uvScale); } }
  for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildWorld(T, paths, scene) {
  const W = { group: new THREE.Group(), season: 'winter', treeList: [], blockers: [] };
  // wind (M3.5): one pair of shared uniforms (time, wind strength with gusts; written by the environment every frame) and one patch for every swaying material: foliage and trunks lean with height squared,
  // each tree with its own phase from its position; flowers sway a little. No extra geometry, no per-tree objects.
  W.wind = { uT: { value: 0 }, uW: { value: 0.25 } };
  const swayMat = (m, amp) => { m.onBeforeCompile = sh => { sh.uniforms.uT = W.wind.uT; sh.uniforms.uW = W.wind.uW; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform float uW;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  { float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17; float hh = max(transformed.y, 0.0); float a = ${amp.toFixed(3)} * uW * hh * hh * 0.004; float sw = sin(uT * 1.9 + ph) * 0.65 + sin(uT * 3.1 + ph * 1.7) * 0.35; transformed.x += sw * a; transformed.z += cos(uT * 1.4 + ph) * a * 0.6; }
#endif`); }; m.customProgramCacheKey = () => 'sr-sway' + amp; return m; };
  scene.add(W.group);
  const rnd = mulberry32(20261201);

  // ---- the backdrop: the mountains carry on beyond the world edge (T.Hview) and sink into the sea of cloud far away.
  // Not playable; it replaces the old vertical rock skirt so the bowl is framed by terrain instead of a wall. A 12 m grid aligned with the world
  // grid; its quads overlap the world edge by one cell (sunk 3 m below it) so no crack can open along the seam.
  { const S = 12, R = 60, NB = R * 2 + Math.round((X1 - X0) / S) + 1, ox = X0 - R * S, oz = Z0 - R * S, nv = NB * NB;
    const pos = new Float32Array(nv * 3), inside = new Uint8Array(nv), idx = [];
    for (let j = 0; j < NB; j++) for (let i = 0; i < NB; i++) { const k = j * NB + i, x = ox + i * S, z = oz + j * S, inn = x > X0 && x < X1 && z > Z0 && z < Z1; inside[k] = inn; pos[k * 3] = x; pos[k * 3 + 1] = inn ? T.Hs(x, z) - 3 : T.Hview(x, z); pos[k * 3 + 2] = z; }
    for (let j = 0; j < NB - 1; j++) for (let i = 0; i < NB - 1; i++) { const a = j * NB + i, b = a + 1, c = a + NB, d = c + 1; const x = ox + i * S, z = oz + j * S; if (x >= X0 + S && x + S <= X1 - S && z >= Z0 + S && z + S <= Z1 - S) continue; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(idx); g.computeVertexNormals();
    const nrm = g.attributes.normal, info = [];
    for (let k = 0; k < nv; k++) { const x = pos[k * 3], z = pos[k * 3 + 2], h = pos[k * 3 + 1], slope = 1 - nrm.getY(k);
      const forest = smooth(0.44, 0.6, fbm(x / 90, z / 90, 71, 3)) * smooth(-6, 4, h) * smooth(80, 60, h) * (1 - smooth(0.32, 0.45, slope)) * 0.8;
      info.push({ h, slope, conc: 0, nn: fbm(x / 14, z / 14, 31, 2), nn2: fbm(x / 6 + 5, z / 6, 33, 2), hv: hash2(k, 3, 79), run: 0, tube: 0, water: 0, river: 0, village: 0, forest }); }
    const m = new THREE.Mesh(g, terrainMaterial({ facets: false })); m.receiveShadow = true; W.group.add(m); W.backdrop = m;
    W.backdropH = (x, z) => { const fx = clamp((x - ox) / S, 0, NB - 1.001), fz = clamp((z - oz) / S, 0, NB - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, Y = k => pos[k * 3 + 1];
      const a = Y(j * NB + i), b = Y(j * NB + i + 1), c = Y((j + 1) * NB + i), d = Y((j + 1) * NB + i + 1); return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); };
    const tc = new THREE.Color();
    W.recolorBackdrop = (season, snowAdd) => { const sl = snowLineFor(season, snowAdd), ca = g.attributes.color; for (let k = 0; k < nv; k++) { groundColor(tc, info[k], season, sl); ca.setXYZ(k, tc.r, tc.g, tc.b); } ca.needsUpdate = true; };
    const sea = new THREE.Mesh(new THREE.CircleGeometry(2600, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xdfeaf2, fog: true })); sea.position.y = -52; W.group.add(sea); W.sea = sea; }

  // ---- ribbons: footpaths and bike trails (season changes only their colour)
  W.ribbons = {};
  const mkRib = (id, pl, w, lift, c) => { const m = new THREE.Mesh(ribbon(T, pl, w, lift), new THREE.MeshLambertMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; W.group.add(m); W.ribbons[id] = m; return m; };
  for (const [k, p] of Object.entries(paths)) { if (k === 'main') mkRib(k, p.p, 5.2, 0.12, 0xcdbf9d); else if (k === 'bike' || k === 'bike2') mkRib(k, p.p, 2.4, 0.1, 0x8a6a47); else if (k === 'bridge') mkRib(k, p.p, 3, 0.1, 0x8a6a47); else mkRib(k, p.p, 3.2, 0.1, 0xb59b72); }

  // ---- trees
  const pineGeo = (tiers, r0, h0, th, seed) => { const parts = []; for (let i = 0; i < tiers; i++) { const f = i / (tiers - 1 || 1), r = r0 * (1 - f * 0.7), h = h0 * (1 - f * 0.25), y = th + i * (h0 * 0.62); const c = new THREE.ConeGeometry(r, h, 7, 1).translate(0, y + h / 2, 0); c.rotateY(hash2(i, seed, 4) * 6); const p = flat(c); paint(p, 0xffffff, 0.22, seed * 31 + i); parts.push(p); } return mergeGeometries(parts); };
  const blobGeo = (seed) => { const parts = []; for (const [x, y, z, r] of [[0, 3.7, 0, 2.3], [1.1, 3.0, 0.6, 1.6], [-1, 3.2, -0.7, 1.7], [0.2, 4.7, -0.4, 1.4]]) { const g = flat(new THREE.IcosahedronGeometry(r, 0)).translate(x, y, z); paint(g, 0xffffff, 0.3, seed + Math.round(x * 7)); parts.push(g); } return mergeGeometries(parts); };
  const trunk = (h, r) => paint(flat(new THREE.CylinderGeometry(r * 0.7, r, h, 5).translate(0, h / 2, 0)), 0x4d3a2c, 0.2, 3);
  const VARS = [
    { id: 'pineA', fol: pineGeo(4, 2.3, 3.6, 1.4, 1), tr: trunk(2.2, 0.38), kind: 'pine' }, { id: 'pineB', fol: pineGeo(5, 2.0, 3.4, 1.2, 2), tr: trunk(2.0, 0.34), kind: 'pine' }, { id: 'pineC', fol: pineGeo(3, 2.9, 4.2, 1.6, 3), tr: trunk(2.4, 0.42), kind: 'pine' },
    { id: 'larch', fol: blobGeo(5), tr: trunk(3.4, 0.36), kind: 'leaf' }];
  const treeSpots = [];
  const near = (x, z) => { let d = 1e9; for (const p of Object.values(paths)) d = Math.min(d, p.nearest(x, z).d); return d; };
  const runD = (x, z) => { let d = 1e9; for (const r of Object.values(T.runs)) { const q = r.path.nearest(x, z); d = Math.min(d, q.d - r.w * 0.5); } return d; };
  const lk = LAYOUT.lake, V = LAYOUT.village, CH = [LAYOUT.camp, ...LAYOUT.picnic];
  for (let n = 0; n < 17000 && treeSpots.length < 3600; n++) {
    const x = X0 + 4 + rnd() * (X1 - X0 - 8), z = Z0 + 4 + rnd() * (Z1 - Z0 - 8), y = T.Hs(x, z);
    if (y < WATER_Y + 1.2 || y > 82) continue; const nz = T.normalAt(x, z); if (nz.y < 0.76) continue;
    const dens = fbm(x / 70, z / 70, 41, 3); const alt = smooth(80, 18, y); if (rnd() > (0.15 + dens * 1.2) * (0.25 + alt)) continue;
    { const dv = Math.hypot((x - V.x) * 0.85, (z - V.z - 12)); if (dv < 38 || (dv < 78 && rnd() < 0.82)) continue; }
    if (Math.hypot(x - lk.x, z - lk.z) < lk.r * 1.05 || T.riverPath.nearest(x, z).d < 9) continue;
    if (runD(x, z) < 3.5 + rnd() * 4 || near(x, z) < 3) continue; if (CH.some(c => Math.hypot(x - c.x, z - c.z) < 11)) continue;
    let ok = true; for (const s of treeSpots.slice(-260)) if ((s.x - x) ** 2 + (s.z - z) ** 2 < 14) { ok = false; break; } if (!ok) continue;
    const leafy = y < 30 && fbm(x / 40 + 9, z / 40, 17, 2) > 0.5 && rnd() < 0.7; const v = leafy ? 3 : (y > 55 ? (rnd() < 0.7 ? 0 : 1) : (rnd() * 3) | 0);
    treeSpots.push({ x, y, z, v, s: (leafy ? 0.9 : 0.75) + rnd() * 0.75 + (1 - alt) * 0.1 * 0, r: rnd() * TAU, j: rnd(), lean: (rnd() - 0.5) * 0.1 }); }
  W.trees = []; W.treeSpots = treeSpots;
  for (const V0 of VARS) {
    const list = treeSpots.filter(s => s.v === VARS.indexOf(V0)); const fol = new THREE.InstancedMesh(V0.fol, swayMat(mat(), 1), list.length), tr = new THREE.InstancedMesh(V0.tr, swayMat(mat(), 1), list.length);
    fol.frustumCulled = tr.frustumCulled = false; fol.castShadow = true; tr.castShadow = false; W.group.add(fol, tr); W.trees.push({ v: V0, list, fol, tr });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    list.forEach((t, i) => { e.set(t.lean, t.r, t.lean * 0.7); q.setFromEuler(e); p.set(t.x, t.y - 0.25, t.z); s.setScalar(t.s); m.compose(p, q, s); tr.setMatrixAt(i, m); t.im = m.clone(); fol.setMatrixAt(i, m); }); tr.instanceMatrix.needsUpdate = true; fol.instanceMatrix.needsUpdate = true;
    fol.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
  }
  for (const s of treeSpots) W.blockers.push({ x: s.x, z: s.z, r: 0.9 * s.s });

  // ---- backdrop forest: the treeline carries on past the world edge (one instanced pine, no shadows, not collidable)
  { const spots = [], r2 = mulberry32(777), BH = W.backdropH;
    for (let n = 0; n < 60000 && spots.length < 3000; n++) {
      const x = X0 - 300 + r2() * (X1 - X0 + 600), z = Z0 - 240 + r2() * (Z1 - Z0 + 520), out = Math.max(X0 - x, x - X1, Z0 - z, z - Z1); if (out < 3) continue;
      const y = BH(x, z); if (y < 2 || y > 80) continue;
      const gx = (BH(x + 3, z) - BH(x - 3, z)) / 6, gz = (BH(x, z + 3) - BH(x, z - 3)) / 6; if (Math.hypot(gx, gz) > 0.8) continue;
      const dens = fbm(x / 70, z / 70, 41, 3); if (r2() > (0.15 + dens * 1.2) * (0.25 + smooth(80, 18, y)) * smooth(320, 140, out)) continue;
      spots.push({ x, y, z, s: 0.8 + r2() * 0.7, r: r2() * TAU, j: r2() }); }
    const geo = VARS[2].fol.clone().translate(0, -1.3, 0), fm = new THREE.InstancedMesh(geo, swayMat(mat(), 1), spots.length), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    spots.forEach((t, i) => { e.set(0, t.r, 0); q.setFromEuler(e); p.set(t.x, t.y - 0.4, t.z); sc.setScalar(t.s); mm.compose(p, q, sc); fm.setMatrixAt(i, mm); });
    fm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(spots.length * 3), 3); fm.frustumCulled = false; W.group.add(fm); W.farTrees = { mesh: fm, spots }; }

  // ---- rocks and cliff boulders
  const rockGeo = k => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const h = hash2(Math.round(p.getX(i) * 50) + k * 9, Math.round(p.getY(i) * 50), Math.round(p.getZ(i) * 50) + k); const f = 0.72 + h * 0.5; p.setXYZ(i, p.getX(i) * f * 1.2, p.getY(i) * f * 0.8, p.getZ(i) * f); } const t = flat(g); t.computeVertexNormals(); return paint(t, 0xffffff, 0.3, k); };
  const rockSpots = [];
  for (let n = 0; n < 9000 && rockSpots.length < 900; n++) { const x = X0 + 6 + rnd() * (X1 - X0 - 12), z = Z0 + 6 + rnd() * (Z1 - Z0 - 12), y = T.Hs(x, z), nm = T.normalAt(x, z); const steep = 1 - nm.y; if (rnd() > smooth(0.12, 0.2, steep) * (1 - smooth(0.3, 0.42, steep)) * 0.3 + smooth(0.42, 0.6, steep) * 0.05) continue; if (y < WATER_Y - 0.5 || runD(x, z) < 2 || near(x, z) < 2.5) continue; if (Math.hypot(x - V.x, z - V.z) < 48) continue; rockSpots.push({ x, y, z, s: (0.8 + rnd() * rnd() * 4.5) * (steep > 0.4 ? 0.6 : 1), r: rnd() * TAU, tilt: rnd() * 0.5, c: rnd() }); }
  W.rockMat = snowCapMat(); W.rocks = new THREE.InstancedMesh(rockGeo(1), W.rockMat, rockSpots.length); W.rocks.frustumCulled = false; W.rocks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(rockSpots.length * 3), 3); W.rockSpots = rockSpots;
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(); rockSpots.forEach((r, i) => { e.set(r.tilt, r.r, r.tilt * 0.5); q.setFromEuler(e); p.set(r.x, r.y + r.s * 0.18, r.z); s.set(r.s, r.s * (0.8 + r.c * 0.5), r.s); m.compose(p, q, s); W.rocks.setMatrixAt(i, m); if (r.s > 2.2) W.blockers.push({ x: r.x, z: r.z, r: r.s * 0.9 }); }); } W.group.add(W.rocks);

  // ---- wildflowers (spring/summer), fallen leaf patches (autumn)
  const fSpots = []; for (let n = 0; n < 9000 && fSpots.length < 1800; n++) { const x = X0 + 6 + rnd() * (X1 - X0 - 12), z = Z0 + 6 + rnd() * (Z1 - Z0 - 12), y = T.Hs(x, z); if (y < WATER_Y + 0.8 || y > 62 || T.normalAt(x, z).y < 0.85) continue; if (fbm(x / 22, z / 22, 51, 2) < 0.5 && rnd() < 0.8) continue; if (runD(x, z) < 1 || near(x, z) < 1.4) continue; fSpots.push({ x, y, z, c: rnd(), s: 0.5 + rnd() * 0.7 }); }
  const fg = flat(new THREE.OctahedronGeometry(0.42, 0)).translate(0, 0.45, 0); paint(fg, 0xffffff, 0.2, 8);
  W.flowers = new THREE.InstancedMesh(fg, swayMat(mat(), 14), fSpots.length); W.flowers.frustumCulled = false; W.flowers.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(fSpots.length * 3), 3); W.fSpots = fSpots; W.group.add(W.flowers);

  // ---- river (flowing ribbon) and lake
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 128; { const g = cv.getContext('2d'); g.fillStyle = '#5aa6cc'; g.fillRect(0, 0, 32, 128); g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 9; i++) { const y = (i * 14.2) | 0; g.fillRect(4 + (i * 7) % 18, y, 8 + (i % 3) * 4, 3); } }
  W.flowTex = new THREE.CanvasTexture(cv); W.flowTex.wrapS = W.flowTex.wrapT = THREE.RepeatWrapping; W.flowTex.magFilter = THREE.NearestFilter; W.flowTex.colorSpace = THREE.SRGBColorSpace;
  W.riverMat = new THREE.MeshLambertMaterial({ map: W.flowTex, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  W.riverW = 0; W.river = new THREE.Mesh(new THREE.BufferGeometry(), W.riverMat); W.group.add(W.river);
  W.setRiver = (w) => { if (Math.abs(w - W.riverW) < 0.01) return; W.riverW = w; W.river.geometry.dispose(); const rp = T.riverPath, pl = rp.p; const pos = [], uv = [], idx = [], n = pl.length;
    for (let i = 0; i < n; i++) { const a = pl[Math.max(0, i - 1)], b = pl[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const y = Math.max(WATER_Y + 0.1, T.Hs(pl[i][0], pl[i][1]) + 0.9 * (0.4 + w * 0.4)); for (const s of [-1, 1]) { pos.push(pl[i][0] - dz * w * s, y, pl[i][1] + dx * w * s); uv.push(s < 0 ? 0 : 1, i * 0.15); } }
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); W.river.geometry = g; };
  W.setRiver(4.2);
  // ---- spring melt streams (M3.5): small streams that come down from the snow line. Each starts at a fixed seed on a gentle slope around the valley and follows the steepest descent
  // (smoothed) until it reaches the lake or the river, the village, a run or flat ground. Drawn as flowing ribbons on the same texture as the river; their visibility follows the season and the wet ground.
  W.streams = []; { const R = mulberry32(2105), cands = [];
    for (let n = 0; n < 6000 && cands.length < 80; n++) { const x = X0 + 8 + R() * (X1 - X0 - 16), z = Z0 + 8 + R() * (Z1 - Z0 - 16), y = T.Hs(x, z); if (y < 36 || y > 78) continue; const nm = T.normalAt(x, z); if (nm.y < 0.8 || nm.y > 0.97) continue; if (runD(x, z) < 8 || near(x, z) < 6) continue; if (Math.hypot((x - V.x) * 0.85, z - V.z - 12) < 70 || Math.hypot(x - lk.x, z - lk.z) < lk.r) continue; cands.push([x, z]); }
    const hg = (x, z) => { const e = 2; return [(T.Hs(x + e, z) - T.Hs(x - e, z)) / (2 * e), (T.Hs(x, z + e) - T.Hs(x, z - e)) / (2 * e)]; };
    for (const [sx, sz] of cands) { if (W.streams.length >= 6) break; if (W.streams.some(s => Math.hypot(s.p[0][0] - sx, s.p[0][1] - sz) < 55)) continue;
      const p = [[sx, sz]]; let x = sx, z = sz, dx = 0, dz = 0, ok = false;
      for (let i = 0; i < 160; i++) { const g = hg(x, z), gl = Math.hypot(g[0], g[1]); if (gl < 0.02) break; dx = dx * 0.7 - g[0] / gl * 0.3; dz = dz * 0.7 - g[1] / gl * 0.3; const dl = Math.hypot(dx, dz) || 1; x += dx / dl * 3; z += dz / dl * 3; p.push([x, z]);
        const y = T.Hs(x, z); if (y < WATER_Y + 0.9 || Math.hypot(x - lk.x, z - lk.z) < lk.r * 0.9 || T.riverPath.nearest(x, z).d < 3.5) { ok = true; break; } if (runD(x, z) < 1.5 || Math.hypot((x - V.x) * 0.85, z - V.z - 12) < 52) break; }
      if (!ok || p.length < 14) continue; const sm = p.map((q, i) => { let a = 0, b = 0, c = 0; for (let k = -2; k <= 2; k++) { const r = p[clamp(i + k, 0, p.length - 1)]; a += r[0]; b += r[1]; c++; } return [a / c, b / c]; }); sm[0] = p[0]; sm[sm.length - 1] = p[p.length - 1]; W.streams.push({ p: sm, len: sm.length * 3 }); }
    W.streamMat = new THREE.MeshLambertMaterial({ map: W.flowTex, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false });
    W.streamMesh = []; for (const s of W.streams) { const m = new THREE.Mesh(ribbon(T, s.p, 1.5, 0.14, 0.2), W.streamMat); m.visible = false; m.frustumCulled = false; W.group.add(m); W.streamMesh.push(m); }
    W.streamVis = 0; W.setStreams = v => { if (Math.abs(v - W.streamVis) < 0.015 && !(v === 0 && W.streamVis !== 0)) return; W.streamVis = v; W.streamMat.opacity = 0.92 * Math.pow(clamp(v, 0, 1), 0.7); for (const m of W.streamMesh) m.visible = v > 0.02; }; }
  const lg = new THREE.CircleGeometry(lk.r * 1.5, 40).rotateX(-Math.PI / 2); W.lakeBase = Float32Array.from(lg.attributes.position.array);
  W.lakeMat = new THREE.MeshLambertMaterial({ color: 0x4a9bc4, transparent: true, opacity: 0.88, flatShading: true }); W.lake = new THREE.Mesh(lg, W.lakeMat); W.lake.position.set(lk.x, WATER_Y, lk.z); W.group.add(W.lake);
  // a wider water sheet to hide the carved basin edges outside the lake; it stays below every other surface (terrain is >= WATER_Y there)
  W.lakeSheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), W.lakeMat);

  // ---- season state ------------------------------------------------------
  const FOL = { pine: { spring: 0x3f7b46, summer: 0x2c6a3b, fall: 0x35633a, winter: 0x3a6a4a }, leaf: { spring: 0x9bd05c, summer: 0x5c9a3a, fall: 0xe28a2a, winter: 0xdfe6ea } };
  const tmp = new THREE.Color(), snow = col(0xf4f9fc), mm = new THREE.Matrix4();
  W.applySeason = (season, snowCover) => {      // snowCover 0..1 = how much of the pine/rock snow is present (winter 1; light spring/summer dustings at height)
    W.season = season;
    for (const tg of W.trees) { const leaf = tg.v.kind === 'leaf'; tg.list.forEach((t, i) => { const base = FOL[tg.v.kind][season]; tmp.set(base); if (leaf && season === 'fall') tmp.setHSL(0.07 + t.j * 0.07, 0.72, 0.5 + (t.j - 0.5) * 0.12); else if (leaf && season === 'spring') tmp.offsetHSL((t.j - 0.5) * 0.05, 0, (t.j - 0.5) * 0.1); else tmp.offsetHSL((t.j - 0.5) * 0.03, 0, (t.j - 0.5) * 0.06);
      const hi = smooth(26, 60, t.y), sn = clamp((season === 'winter' ? 0.45 + hi * 0.4 : hi * snowCover * 0.7), 0, 1) * (leaf ? 0.1 : 1); if (sn > 0) tmp.lerp(snow, sn); tg.fol.setColorAt(i, tmp);
      if (leaf) { const sc = season === 'winter' ? 0.34 : season === 'spring' ? 0.7 : 1; mm.copy(t.im).scale(new THREE.Vector3(1, 1, 1)); const e = mm.elements; if (sc !== 1) { for (let k = 0; k < 3; k++) { e[k] *= sc; e[4 + k] *= sc; e[8 + k] *= sc; } } tg.fol.setMatrixAt(i, mm); } });
      tg.fol.instanceColor.needsUpdate = true; tg.fol.instanceMatrix.needsUpdate = true; }
    { const F = W.farTrees; F.spots.forEach((t, i) => { tmp.set(FOL.pine[season]).offsetHSL((t.j - 0.5) * 0.03, 0, (t.j - 0.5) * 0.06); const sn = clamp(season === 'winter' ? 0.45 + smooth(26, 60, t.y) * 0.4 : smooth(26, 60, t.y) * snowCover * 0.7, 0, 1); if (sn > 0) tmp.lerp(snow, sn); F.mesh.setColorAt(i, tmp); }); F.mesh.instanceColor.needsUpdate = true; }
    W.rockSpots.forEach((r, i) => { tmp.setHSL(0.07 + r.c * 0.05, 0.06 + r.c * 0.07, (season === 'winter' ? 0.34 : 0.4) + r.c * 0.16); W.rocks.setColorAt(i, tmp); }); W.rocks.instanceColor.needsUpdate = true;
    { const U = W.rockMat.userData.U; U.uLine.value = season === 'winter' ? -100 : ({ spring: 40, summer: 92, fall: 64 }[season] - (snowCover - 0.12) * 46); }
    const FL = { spring: [0xf2c6dc, 0xf6e27a, 0xffffff, 0xc9a6ee], summer: [0xf5d24a, 0xea5a6a, 0xffffff, 0x8f7be8, 0xff9b3d], fall: [0xd9a441, 0xc9703a], winter: [0xffffff] }[season];
    W.fSpots.forEach((f, i) => { tmp.set(FL[(f.c * FL.length) | 0]); W.flowers.setColorAt(i, tmp); mm.makeTranslation(f.x, f.y, f.z); const sc = season === 'winter' ? 0.0001 : season === 'fall' ? f.s * 0.5 : season === 'spring' ? f.s * 0.8 : f.s; mm.scale(new THREE.Vector3(sc, sc, sc)); W.flowers.setMatrixAt(i, mm); }); W.flowers.instanceColor.needsUpdate = true; W.flowers.instanceMatrix.needsUpdate = true;
    const frozen = season === 'winter'; W.lakeMat.color.set(frozen ? 0xcfe8f2 : season === 'spring' ? 0x5fb0cf : season === 'fall' ? 0x4a8cae : 0x3f9ec8); W.lakeMat.opacity = frozen ? 0.97 : 0.88; W.riverMat.color.set(frozen ? 0xcfe3ee : 0xffffff); W.riverMat.opacity = frozen ? 0.98 : 0.92; W.riverMat.map = frozen ? null : W.flowTex; W.riverMat.needsUpdate = true; W.frozen = frozen;
    W.setRiver(season === 'spring' ? 6.2 : season === 'summer' ? 3.6 : season === 'fall' ? 4.0 : 3.2);
    const PC = { spring: 0xb4a07a, summer: 0xbfa97c, fall: 0xb2905f, winter: 0xd3dce6 };   // winter: trodden, packed-snow walkways for (const [k, m] of Object.entries(W.ribbons)) m.material.color.set(k === 'bike' || k === 'bike2' ? (frozen ? 0xdfe9ef : 0x8a6a47) : PC[season]);
  };
  W.update = (dt, time) => { W.flowTex.offset.y = -time * 0.5; if (!W.frozen) { const a = W.lake.geometry.attributes.position, b = W.lakeBase; for (let i = 0; i < a.count; i++) a.setY(i, Math.sin(time * 1.4 + b[i * 3] * 0.18) * 0.07 + Math.cos(time * 1.1 + b[i * 3 + 2] * 0.21) * 0.06); a.needsUpdate = true; } };
  return W;
}
