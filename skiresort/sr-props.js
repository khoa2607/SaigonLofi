// Ski Resort: street furniture and seasonal props. Merged into a handful of static meshes; each season group is just shown/hidden.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { LAYOUT } from './sr-terrain.js';
import { benchSpots, BENCH } from './sr-life.js';
import { mulberry32, hash2, clamp, lerp, TAU } from './sr-util.js';

const col = h => new THREE.Color(h), ni = g => (g.index ? g.toNonIndexed() : g);
function paint(g, c) { const a = new Float32Array(g.attributes.position.count * 3), cc = col(c); for (let i = 0; i < a.length; i += 3) { a[i] = cc.r; a[i + 1] = cc.g; a[i + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
class Acc { constructor() { this.g = []; } add(g, c, x = 0, y = 0, z = 0, ry = 0) { const q = ni(g); q.deleteAttribute('uv'); paint(q, c); if (ry) q.rotateY(ry); q.translate(x, y, z); this.g.push(q); return q; }
  box(w, h, d, c, x, y, z, ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), c, x, y, z, ry); }
  cyl(r0, r1, h, seg, c, x, y, z) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0), c, x, y, z); }
  mesh(mat) { if (!this.g.length) return null; const m = new THREE.Mesh(mergeGeometries(this.g), mat); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; return m; } }

export function buildProps(T, paths, scene, B) {
  const P = { group: new THREE.Group(), season: {}, lampPts: [], flames: [], snowmen: [], campfire: null }, L = LAYOUT, rnd = mulberry32(31337);
  scene.add(P.group); const lam = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), Hs = T.Hs;
  const fheads = new Acc();
  const S = { all: new Acc(), winter: new Acc(), fall: new Acc(), warm: new Acc(), notWinter: new Acc(), wm: new Acc(), spring: new Acc(), park: new Acc() }, heads = new Acc(), fl = new Acc();   // heads: emissive lamp heads; fl: flame cones
  // ---- street lamps along the main walks
  const lampAt = (x, z) => { const y = Hs(x, z); S.all.cyl(0.14, 0.1, 4.2, 5, 0x3a4048, x, y, z); S.all.box(0.9, 0.12, 0.12, 0x3a4048, x, y + 4.1, z); heads.add(new THREE.BoxGeometry(0.5, 0.5, 0.5).translate(0, 0.25, 0), 0xffffff, x, y + 3.85, z); P.lampPts.push([x, y + 4.1, z, 'street']); };
  for (const [k, step, lim] of [['main', 14, 80], ['gondolaWalk', 15, 60], ['east', 16, 56], ['west', 16, 56], ['lakeTrail', 22, 130], ['bridge', 20, 60]]) { const p = paths[k]; for (let d = 6; d < Math.min(p.len, lim); d += step) { const q = p.at(d), l = Math.hypot(q.dx, q.dz) || 1; for (const s of [1]) lampAt(q.x + (-q.dz / l) * 3.3 * s, q.z + (q.dx / l) * 3.3 * s); } }
  // ---- plaza: fountain, christmas tree (winter), market stalls (winter market / autumn festival)
  const pz = L.plaza, py = Hs(pz.x, pz.z);
  { const fx = -11, fz = pz.z - 2, y = Hs(fx, fz); S.all.cyl(4.0, 3.7, 0.9, 10, 0x9aa0a6, fx, y, fz); S.all.cyl(0.7, 0.5, 2.4, 6, 0xb8bec4, fx, y, fz); S.all.cyl(1.7, 1.2, 0.35, 8, 0xb8bec4, fx, y + 1.7, fz);
    P.fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.12, 14), new THREE.MeshLambertMaterial({ color: 0x59a8cc, transparent: true, opacity: 0.9 })); P.fountainWater.position.set(fx, y + 0.9, fz); P.group.add(P.fountainWater); P.fountain = { x: fx, z: fz }; }
  { const tx = 12, tz = pz.z - 3, y = Hs(tx, tz); S.winter.cyl(0.5, 0.3, 2, 6, 0x6b4a32, tx, y, tz); for (let i = 0; i < 5; i++) S.winter.add(new THREE.ConeGeometry(4.2 - i * 0.72, 3.4, 8).translate(0, 2 + i * 2.1 + 1.7, 0), i % 2 ? 0x2f6b4a : 0x38774f, tx, y, tz); S.winter.add(flat(new THREE.OctahedronGeometry(0.5, 0)).translate(0, 13.4, 0), 0xf0c040, tx, y, tz);
    const R = mulberry32(8); for (let i = 0; i < 26; i++) { const a = R() * TAU, h = 2.6 + R() * 8.2, r = Math.max(0.5, (4 - (h - 2) * 0.39)) * 0.95; heads.add(new THREE.OctahedronGeometry(0.22, 0).translate(Math.cos(a) * r, h, Math.sin(a) * r), 0xffffff, tx, y, tz); P.lampPts.push([tx + Math.cos(a) * r, y + h, tz + Math.sin(a) * r, 'tree']); } P.xmasTree = { x: tx, z: tz }; }
  function flat(g) { return ni(g); }
  const stallAt = (acc, x, z, face, awn, awn2) => { const y = Hs(x, z), c = Math.cos(face), s = Math.sin(face); const q = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c]; acc.box(3.4, 1.0, 1.6, 0x7a4c32, x, y, z, face); acc.box(3.6, 0.12, 1.9, 0xcdb18a, x, y + 1.0, z, face); for (const [a, b] of [[-1.7, -0.8], [1.7, -0.8], [-1.7, 0.8], [1.7, 0.8]]) { const [px, pz] = q(a, b); acc.box(0.12, 2.5, 0.12, 0x5b3f2c, px, y, pz); }
    for (let i = 0; i < 6; i++) { const [px, pz] = q(-1.55 + i * 0.62, 0); acc.box(0.64, 0.12, 2.3, i % 2 ? awn2 : awn, px, y + 2.5 + 0.0, pz, face); } const [gx, gz] = q(0, 0.2); acc.box(2.6, 0.45, 0.8, 0xe8b95a, gx, y + 1.12, gz, face); { const [lx, lz] = q(0, 0.3); P.lampPts.push([lx, y + 2.3, lz, 'stall']); } };
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2, r = 15 + (i % 2) * 1.5, x = pz.x + Math.cos(a) * r * 1.25, z = pz.z + Math.sin(a) * r * 0.9; if (z > pz.z + 12 && Math.abs(x) < 6) continue; stallAt(S.winter, x, z, Math.atan2(pz.x - x, pz.z - z), 0xc2392f, 0xf5f0e6); stallAt(S.fall, x + 0.0, z, Math.atan2(pz.x - x, pz.z - z), 0xd9792a, 0xe8c24a); }
  // pumpkins, hay bales, flower tubs
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 6 + rnd() * 12, x = pz.x + Math.cos(a) * r * 1.2, z = pz.z + Math.sin(a) * r * 0.85, y = Hs(x, z); S.fall.add(flat(new THREE.IcosahedronGeometry(0.4 + rnd() * 0.15, 0)).scale(1, 0.8, 1).translate(0, 0.35, 0), 0xe0792a, x, y, z); if (i % 3 === 0) S.fall.add(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 7).rotateZ(Math.PI / 2).translate(0, 0.45, 0), 0xd9b85a, x + 1, y, z); }
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, x = pz.x + Math.cos(a) * 24, z = pz.z + Math.sin(a) * 19, y = Hs(x, z); S.warm.box(1.1, 0.6, 0.7, 0x7a4c32, x, y, z, a); S.warm.add(flat(new THREE.IcosahedronGeometry(0.5, 0)).translate(0, 0.9, 0), [0xea5a6a, 0xf2c640, 0xc9a6ee, 0xffffff][i % 4], x, y, z); }
  // ---- ice rink (winter), with boards
  { const r = L.rink, y = Hs(r.x, r.z) + 0.2; S.winter.add(new THREE.CylinderGeometry(r.r, r.r, 0.3, 24).translate(0, 0.0, 0), 0xcfeaf6, r.x, y, r.z); for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; S.winter.box(2.3, 0.9, 0.2, i % 2 ? 0xc0603f : 0xeee8de, r.x + Math.cos(a) * (r.r + 0.2), y, r.z + Math.sin(a) * (r.r + 0.2), -a + Math.PI / 2); } }
  // ---- camp and picnic
  { const c = L.camp, y = Hs(c.x, c.z); [[-5, -3, 0xd2483a], [4, -4, 0x2f7ec2], [0, 5.5, 0xe8b23a]].forEach(([dx, dz, tc], i) => { S.warm.add(new THREE.ConeGeometry(2.3, 2.6, 4).rotateY(Math.PI / 4).translate(0, 1.3, 0), tc, c.x + dx, Hs(c.x + dx, c.z + dz), c.z + dz, i * 1.1); S.warm.box(0.8, 0.12, 0.06, 0x2f3a46, c.x + dx, Hs(c.x + dx, c.z + dz) + 0.1, c.z + dz + 1, i * 1.1); });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; S.warm.add(new THREE.CylinderGeometry(0.14, 0.14, 1.6, 5).rotateZ(Math.PI / 2).translate(0, 0.2, 0), 0x5b3f2c, c.x + Math.cos(a) * 1.4, y, c.z + Math.sin(a) * 1.4, -a); } for (const a of [0.5, 2.6, 4.4]) S.warm.add(new THREE.BoxGeometry(2.2, 0.35, 0.6).translate(0, 0.2, 0), 0x7a4c32, c.x + Math.cos(a) * 3.6, y, c.z + Math.sin(a) * 3.6, -a + Math.PI / 2);
    fl.add(new THREE.ConeGeometry(0.55, 1.5, 5).translate(0, 0.8, 0), 0xffa030, c.x, y + 0.1, c.z); P.campfire = { x: c.x, y: y + 0.1, z: c.z }; P.lampPts.push([c.x, y + 1.2, c.z, 'camp']); }
  for (const p of L.picnic) { const y = Hs(p.x, p.z); S.notWinter.box(3.0, 0.2, 1.3, 0x7a4c32, p.x, y + 0.85, p.z); S.notWinter.box(3.0, 0.14, 0.5, 0x7a4c32, p.x, y + 0.45, p.z - 1.0); S.notWinter.box(3.0, 0.14, 0.5, 0x7a4c32, p.x, y + 0.45, p.z + 1.0); for (const sx of [-1.2, 1.2]) S.notWinter.box(0.2, 0.9, 1.6, 0x5b3f2c, p.x + sx, y, p.z); S.warm.box(2.8, 0.04, 2.8, 0xd2483a, p.x + 3.4, y + 0.02, p.z + 0.6, 0.3); }
  // ---- the river bridge: planked deck with rails
  { const A = [88.5, 36.3], Bp = [107.5, 36.0], y = Math.max(Hs(...A), Hs(...Bp)) + 0.9, len = Bp[0] - A[0]; S.all.box(len, 0.35, 3.0, 0x8a5a3a, (A[0] + Bp[0]) / 2, y, 36.15); for (const s of [-1, 1]) { S.all.box(len, 0.12, 0.14, 0x5b3f2c, (A[0] + Bp[0]) / 2, y + 1.0, 36.15 + s * 1.5); for (let i = 0; i <= 8; i++) S.all.box(0.14, 1.0, 0.14, 0x5b3f2c, A[0] + i * len / 8, y + 0.3, 36.15 + s * 1.5); } for (const x of [A[0] + 3, (A[0] + Bp[0]) / 2, Bp[0] - 3]) S.all.cyl(0.35, 0.35, y - Hs(x, 36), 5, 0x5b3f2c, x, Hs(x, 36) - 0.5, 35.2); P.bridge = { A, B: Bp, y: y + 0.18 }; }
  // ---- viewpoints: decks with railings and a coin telescope
  for (const v of L.viewpoints) { const y = Hs(v.x, v.z); S.all.box(6, 0.3, 6, 0x8a5a3a, v.x, y - 0.1, v.z); for (let i = 0; i <= 6; i++) for (const e of [-3, 3]) { S.all.box(0.14, 1.0, 0.14, 0x5b3f2c, v.x - 3 + i, y + 0.15, v.z + e); if (e === 3) S.all.box(0.14, 1.0, 0.14, 0x5b3f2c, v.x + e, y + 0.15, v.z - 3 + i); } S.all.box(6, 0.12, 0.14, 0x5b3f2c, v.x, y + 1.1, v.z + 3); S.all.cyl(0.2, 0.14, 1.4, 5, 0x66788a, v.x + 1.8, y + 0.2, v.z - 1.5); S.all.box(0.5, 0.35, 0.6, 0x2f3a46, v.x + 1.8, y + 1.55, v.z - 1.5); }
  // ---- benches: sr-life.js decides where they stand (the same list gives the seats of the simulation): a timber seat and back on two iron legs, facing the view
  for (const b of benchSpots(T, B, L, paths)) { const c = Math.cos(b.face), sn = Math.sin(b.face), at = (lx, lz) => [b.x + lx * c + lz * sn, b.z - lx * sn + lz * c];
    S.all.box(BENCH.len, 0.07, 0.46, 0x9a6a42, b.x, b.y + BENCH.seatH - 0.07, b.z, b.face); { const [bx, bz] = at(0, -0.22); S.all.box(BENCH.len, 0.34, 0.06, 0x8a5a38, bx, b.y + BENCH.seatH + 0.0, bz, b.face); }
    for (const lx of [-0.78, 0.78]) { const [qx, qz] = at(lx, 0); S.all.box(0.09, BENCH.seatH - 0.07, 0.4, 0x3a4048, qx, b.y, qz, b.face); } }
  // ---- piste markers and signs (from the route graph): grade-coloured poles along both edges, a signpost at every station and junction
  // with one arrow panel per piste leaving it (grade colour, pointing down the piste), and an entrance arch for the Snow Park
  const GRADE = { green: 0x3fa35a, blue: 0x2f7ec2, red: 0xd2483a, black: 0x2a2a30, park: 0xf0903a, tube: 0xf2cf40 };
  const PI = T.pistes;
  for (const r of Object.values(T.runs)) { if (r.grade === 'tube') continue; const gc = GRADE[r.grade];
    for (let d = 10; d < r.path.len - 6; d += 24) { const q = r.path.at(d), l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l, off = r.w * 0.5 + 0.9;
      for (const sd of [-1, 1]) { const x = q.x + nx * off * sd, z = q.z + nz * off * sd, y = Hs(x, z); S.all.box(0.1, 1.5, 0.1, 0x2f3a46, x, y, z); S.all.box(0.16, 0.7, 0.16, gc, x, y + 1.45, z); } } }
  if (PI) for (const [nid, segs] of Object.entries(PI.out)) { const nd = PI.nodes[nid], a0 = PI.segments[segs[0]].path.at(0);
    // the post stands beside the first piste's start, uphill side of the junction
    const d0 = Math.hypot(a0.dx, a0.dz) || 1, px = nd.x - a0.dz / d0 * (PI.segments[segs[0]].w * 0.5 + 1.6), pz = nd.z + a0.dx / d0 * (PI.segments[segs[0]].w * 0.5 + 1.6), y = Hs(px, pz);
    S.all.box(0.16, 2.2 + segs.length * 0.42, 0.16, 0x5b3f2c, px, y, pz);
    segs.forEach((sid, k) => { const sg = PI.segments[sid], q = sg.path.at(Math.min(14, sg.path.len)), yaw = Math.atan2(q.x - px, q.z - pz) - Math.PI / 2;
      S.all.add(new THREE.BoxGeometry(1.35, 0.32, 0.06).translate(0.75, 0, 0), GRADE[sg.grade], px, y + 1.9 + k * 0.42, pz, yaw);
      S.all.add(new THREE.ConeGeometry(0.2, 0.3, 3).rotateZ(-Math.PI / 2).translate(1.55, 0, 0), GRADE[sg.grade], px, y + 1.9 + k * 0.42, pz, yaw); }); }
  // ---- the terrain park (winter): entrance arch, rope boundary, features built from the same shapes the physics rides
  if (T.park) { const pk = T.park, sg = T.runs.park, PK = S.park, ORANGE = GRADE.park, DARK = 0x2f3a46;
    const frame = d => { const q = sg.path.at(d), l = Math.hypot(q.dx, q.dz) || 1; return { x: q.x, z: q.z, fx: q.dx / l, fz: q.dz / l, nx: -q.dz / l, nz: q.dx / l }; };
    // entrance arch: two posts, a banner with dark stripes, flags either side
    { const f = frame(3), hw = sg.w * 0.5 + 0.8, yaw = Math.atan2(f.fx, f.fz) + Math.PI / 2;
      for (const sd of [-1, 1]) { const x = f.x + f.nx * hw * sd, z = f.z + f.nz * hw * sd, y = Hs(x, z); PK.box(0.36, 4.4, 0.36, DARK, x, y, z); PK.box(0.6, 0.3, 0.6, DARK, x, y, z);
        const fx = x + f.nx * 2.2 * sd, fz = z + f.nz * 2.2 * sd, fy = Hs(fx, fz); PK.box(0.08, 3.4, 0.08, DARK, fx, fy, fz); PK.box(0.05, 1.3, 0.75, ORANGE, fx + f.fx * 0.4, fy + 2.0, fz + f.fz * 0.4, yaw + Math.PI / 2); }
      const yc = Hs(f.x, f.z) + 3.7; PK.box(sg.w + 2, 1.0, 0.22, ORANGE, f.x, yc, f.z, yaw);
      for (let i = 0; i < 7; i++) { const o = (i - 3) * (sg.w + 2) / 7; PK.box(0.5, 1.04, 0.24, DARK, f.x + f.nx * o, yc - 0.02, f.z + f.nz * o, yaw); } }
    // rope boundary along both edges: short poles every 6 m, a rope between them (orange/dark alternating poles)
    for (const sd of [-1, 1]) { let prev = null, n = 0; for (let d = 8; d < sg.path.len - 2; d += 6, n++) { const f = frame(d), off = sg.w * 0.5 + 0.6, x = f.x + f.nx * off * sd, z = f.z + f.nz * off * sd, y = Hs(x, z);
      if (sg.path.nearest(x, z).d < off - 0.8) { prev = null; continue; }            // inside a tight curve the offset folds back: no pole there
      PK.box(0.09, 1.1, 0.09, n % 2 ? ORANGE : DARK, x, y, z); const top = [x, y + 0.95, z];
      if (prev && Math.hypot(top[0] - prev[0], top[2] - prev[2]) < 9) { const dx = top[0] - prev[0], dy = top[1] - prev[1], dz = top[2] - prev[2], L = Math.hypot(dx, dy, dz), g = new THREE.BoxGeometry(0.04, 0.04, L);
        g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(dx, dz)).multiply(new THREE.Matrix4().makeRotationX(-Math.atan2(dy, Math.hypot(dx, dz))))); PK.add(g, ORANGE, (top[0] + prev[0]) / 2, (top[1] + prev[1]) / 2, (top[2] + prev[2]) / 2); }
      prev = top; } }
    // a snow solid along a feature: top surface hgt(u) between u0 and u1, trapezoid section (top width W, base W + 2 * flare)
    const solid = (f, u0, u1, hgt, W, flare, col, nu = 10) => { const pos = [], loc = (u, v) => [f.x + f.fx * u - f.fz * v, f.z + f.fz * u + f.fx * v];
      const P3 = (u, v, top) => { const [x, z] = loc(u, v); return [x, Hs(x, z) + (top ? hgt(u) : -0.25), z]; }, hw = W / 2, bw = hw + flare;
      for (let i = 0; i < nu; i++) { const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu;
        const tl0 = P3(a, -hw, 1), tl1 = P3(b, -hw, 1), tr0 = P3(a, hw, 1), tr1 = P3(b, hw, 1), bl0 = P3(a, -bw, 0), bl1 = P3(b, -bw, 0), br0 = P3(a, bw, 0), br1 = P3(b, bw, 0);
        pos.push(...tl0, ...tr0, ...tl1, ...tl1, ...tr0, ...tr1, ...bl0, ...tl0, ...bl1, ...bl1, ...tl0, ...tl1, ...br0, ...br1, ...tr0, ...tr0, ...br1, ...tr1); }
      const end = (u, flip) => { const a = P3(u, -hw, 1), b = P3(u, hw, 1), c = P3(u, -bw, 0), d = P3(u, bw, 0); if (flip) pos.push(...c, ...a, ...d, ...d, ...a, ...b); else pos.push(...c, ...d, ...a, ...a, ...d, ...b); };
      if (hgt(u0) > 0.05) end(u0, false); if (hgt(u1) > 0.05) end(u1, true);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); PK.add(g, col); };
    const flag = (x, z, yaw) => { const y = Hs(x, z); PK.box(0.06, 1.5, 0.06, DARK, x, y, z); PK.add(new THREE.BoxGeometry(0.55, 0.34, 0.04).translate(0.3, 0, 0), ORANGE, x, y + 1.25, z, yaw); };
    const SNOW = 0xf4f8fb, SIDE = 0xdde7ef;
    for (const f of pk.features) {
      const loc = (u, v) => [f.x + f.fx * u - f.fz * v, f.z + f.fz * u + f.fx * v], yawL = f.yaw - Math.PI / 2;
      if (f.kind === 'kicker') {
        solid(f, 0, f.L, u => f.h * Math.pow(u / f.L, 1.7), f.W, 0.9, SNOW);                                   // takeoff
        { const [x, z] = loc(f.L - 0.05, 0); PK.add(new THREE.BoxGeometry(f.W + 0.05, 0.05, 0.18), 0x3a7bd5, x, Hs(x, z) + f.h + 0.01, z, f.yaw); }   // dyed lip line
        const u0 = f.L + f.gap; solid(f, u0 - 0.8, u0 + f.Ld, u => u < u0 ? f.h * 0.75 * Math.sin((u - u0 + 0.8) / 0.8 * Math.PI / 2) : f.h * 0.75 * Math.pow(1 - (u - u0) / f.Ld, 1.25), f.W + 1.5, 1.2, SIDE, 12);   // knuckle + landing
        for (const u of [u0 + 1, u0 + f.Ld * 0.5, u0 + f.Ld]) for (const sd of [-1, 1]) { const [x, z] = loc(u, sd * ((f.W + 1.5) / 2 + 1.8)); flag(x, z, yawL); }
      } else if (f.kind === 'roller') {
        solid(f, 0, f.L, u => f.h * Math.sin(Math.PI * u / f.L), f.W, 1.2, SIDE, 12);
      } else {
        // entry ramp of packed snow, then the box deck / the rail on its supports, straight between its end heights
        solid(f, -2.2, 0, u => (f.y0 + f.h - Hs(...loc(0, 0))) * (1 + u / 2.2), Math.max(f.W, 0.7) + 0.6, 0.5, SNOW, 4);
        const mx = (f.x + f.ex) / 2, mz = (f.z + f.ez) / 2, my = (f.y0 + f.y1) / 2 + f.h, pitch = Math.atan2(f.y0 - f.y1, f.L);
        const m4 = () => new THREE.Matrix4().makeRotationY(f.yaw).multiply(new THREE.Matrix4().makeRotationX(pitch));
        if (f.kind === 'box') {
          PK.add(new THREE.BoxGeometry(f.W, 0.1, f.L).applyMatrix4(m4()), 0xf2c230, mx, my - 0.05, mz);                         // yellow deck
          PK.add(new THREE.BoxGeometry(f.W * 0.96, 0.22, f.L).applyMatrix4(m4()), 0x2f6f8f, mx, my - 0.21, mz);                   // teal skirt
          for (const u of [0.4, f.L / 2, f.L - 0.4]) for (const v of [-f.W * 0.35, f.W * 0.35]) { const [x, z] = loc(u, v), y = lerp(f.y0, f.y1, u / f.L); PK.box(0.1, f.h - 0.3, 0.1, DARK, x, y - 0.2, z); }
        } else {
          PK.add(new THREE.CylinderGeometry(0.06, 0.06, f.L, 8).rotateX(Math.PI / 2).applyMatrix4(m4()), 0xb8c2ca, mx, my, mz);   // round rail
          for (const u of [0.5, f.L - 0.5]) { const [x, z] = loc(u, 0), y = lerp(f.y0, f.y1, u / f.L);                          // A-frame supports
            for (const sd of [-1, 1]) { const g = new THREE.BoxGeometry(0.08, f.h + 0.35, 0.08).translate(0, (f.h + 0.35) / 2, 0); g.rotateZ(sd * 0.32); g.rotateY(f.yaw); PK.add(g, DARK, x, y - 0.3, z); }
            PK.box(0.9, 0.08, 0.3, DARK, x, y - 0.3, z, f.yaw + Math.PI / 2); }
        }
      }
    }
  }
  // ---- ski school (between the plaza and the lifts): a low fenced beginner area with slalom gates and cones
  { const sx = -6, sz = 47, ax = 8.5, az = 5.5, FENCE = 0xd2483a, N = 26;
    for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU; if (i === 19 || i === 20) continue;             // opening towards the gondola walk
      const x0 = sx + Math.cos(a0) * ax, z0 = sz + Math.sin(a0) * az, x1 = sx + Math.cos(a1) * ax, z1 = sz + Math.sin(a1) * az, y0 = Hs(x0, z0);
      S.winter.box(0.08, 0.8, 0.08, 0x5b3f2c, x0, y0, z0); S.winter.add(new THREE.BoxGeometry(0.05, 0.22, Math.hypot(x1 - x0, z1 - z0)), FENCE, (x0 + x1) / 2, y0 + 0.6, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0)); }
    for (let i = 0; i < 5; i++) { const x = sx - 5 + i * 2.5, z = sz + (i % 2 ? 1.6 : -1.6), y = Hs(x, z); S.winter.box(0.06, 1.2, 0.06, i % 2 ? 0x2f7ec2 : 0xd2483a, x, y, z); S.winter.add(new THREE.BoxGeometry(0.5, 0.35, 0.03).translate(0.26, 0, 0), i % 2 ? 0x2f7ec2 : 0xd2483a, x, y + 0.95, z); }
    for (const [cx, cz] of [[-2, 49.5], [-1, 44.5], [1.5, 47], [-10, 50], [-11, 44.5]]) S.winter.add(new THREE.ConeGeometry(0.18, 0.4, 6).translate(0, 0.2, 0), 0xf0903a, sx + cx + 6, Hs(sx + cx + 6, sz + cz - 47), sz + cz - 47);
    { const x = sx + ax + 0.8, z = sz - 1, y = Hs(x, z); S.winter.box(0.12, 2.0, 0.12, 0x5b3f2c, x, y, z); S.winter.box(1.6, 0.8, 0.08, 0x2f7ec2, x, y + 1.6, z, Math.PI / 2); } P.skiSchool = { x: sx, z: sz, ax, az }; }
  // floodlights for night skiing (M3.4): 7 m masts on both sides of the night-skiing runs: Sunny Meadow (the beginner green) and the Park Chair's run, East Bowl down to the Snow Park (low and wide, close to the village, each
  // served by its own chair; these are the circuits the guests ski after dark, East Bowl being the only way down from the Park Chair), alternating sides every 26 m so that the pools of light overlap along the run. Each mast carries a bank of three lamps tilted over the piste.
  P.floodPts = [];
  for (const id of ['park', 'eastBowl', 'meadow']) { const r = T.runs[id]; let k = 0; for (let d = 14; d < r.path.len - 6; d += id === 'eastBowl' ? 20 : 26, k++) { const q = r.path.at(d), l = Math.hypot(q.dx, q.dz) || 1, side = k % 2 ? 1 : -1, o = r.w * 0.5 + 2.2, nx = -q.dz / l, nz = q.dx / l, x = q.x + nx * side * o, z = q.z + nz * side * o, y = Hs(x, z), yaw = Math.atan2(-nx * side, -nz * side);
      S.all.cyl(0.17, 0.12, 7.2, 5, 0x3a4048, x, y, z); S.all.box(0.9, 0.14, 0.14, 0x3a4048, x, y + 6.95, z, yaw + Math.PI / 2);
      for (const dx of [-0.45, 0, 0.45]) { const hx = x + Math.sin(yaw) * 0.25 + Math.cos(yaw) * dx, hz = z + Math.cos(yaw) * 0.25 - Math.sin(yaw) * dx; fheads.add(new THREE.BoxGeometry(0.34, 0.2, 0.3).translate(0, 0.1, 0), 0xffffff, hx, y + 7.05, hz, yaw); }
      P.floodPts.push([x + Math.sin(yaw) * 0.3, y + 7.15, z + Math.cos(yaw) * 0.3, id, q.x, q.z]); } }
  // ---- snowmen: many in winter, a few melted ones in spring (smaller, greyer)
  const SM = [[-14, 62], [16, 66], [28, 70], [-30, 78], [4, 88], [40, 70], [-20, 96], [24, 100], [66, 40], [60, 30], [70, 22], [-60, 52], [-52, 60], [8, 60]];
  SM.forEach(([x, z], i) => { const y = Hs(x, z), g = (r, yy, c) => S.winter.add(flat(new THREE.IcosahedronGeometry(r, 1)).translate(0, yy, 0), c, x, y, z); g(0.78, 0.65, 0xf6fafc); g(0.56, 1.6, 0xf6fafc); g(0.4, 2.3, 0xf6fafc); S.winter.add(new THREE.ConeGeometry(0.09, 0.5, 4).rotateX(Math.PI / 2).translate(0, 2.3, 0.45), 0xe8782a, x, y, z, i); S.winter.add(new THREE.CylinderGeometry(0.36, 0.36, 0.38, 6).translate(0, 2.8, 0), 0x2f3a46, x, y, z); S.winter.add(new THREE.BoxGeometry(0.9, 0.1, 0.5).translate(0, 1.95, 0.3), i % 2 ? 0xd2483a : 0x2f7ec2, x, y, z, i);
    if (i < 4) { const gs = (r, yy) => S.spring.add(flat(new THREE.IcosahedronGeometry(r, 1)).translate(0, yy, 0), 0xe4e8ea, x + 1.5, Hs(x + 1.5, z), z); gs(0.5, 0.3); gs(0.34, 0.85); } });
  // ---- build the meshes
  const sm = (acc, vis) => { const m = acc.mesh(lam); if (m) { P.group.add(m); P.season[vis] = m; } return m; };
  P.meshAll = sm(S.all, 'all'); P.meshW = sm(S.winter, 'winter'); P.meshF = sm(S.fall, 'fall'); P.meshWarm = sm(S.warm, 'warm'); P.meshNW = sm(S.notWinter, 'notWinter'); P.meshWM = sm(S.wm, 'wm'); P.meshSp = sm(S.spring, 'spring'); P.meshPark = sm(S.park, 'park');
  P.floodMat = new THREE.MeshBasicMaterial({ color: 0xcfd8de }); { const h = fheads.g.length ? new THREE.Mesh(mergeGeometries(fheads.g), P.floodMat) : null; if (h) { h.geometry.deleteAttribute('color'); h.frustumCulled = false; P.group.add(h); } }
  P.lampMat = new THREE.MeshBasicMaterial({ color: 0xcfd8de }); { const h = heads.g.length ? new THREE.Mesh(mergeGeometries(heads.g), P.lampMat) : null; if (h) { h.material = P.lampMat; h.geometry.deleteAttribute('color'); P.group.add(h); h.frustumCulled = false; } }
  P.flameMat = new THREE.MeshBasicMaterial({ color: 0xffa030 }); P.flame = fl.g.length ? new THREE.Mesh(mergeGeometries(fl.g), P.flameMat) : null; if (P.flame) { P.flame.geometry.deleteAttribute('color'); P.group.add(P.flame); }
  P.applySeason = (s) => { const w = s === 'winter', f = s === 'fall', sp = s === 'spring', su = s === 'summer'; const v = (k, b) => { if (P.season[k]) P.season[k].visible = b; }; v('winter', w); v('fall', f); v('warm', su || sp); v('notWinter', !w); v('wm', w || sp); v('spring', sp); v('park', w); if (T.park) T.park.active = w;
    P.fountainWater.material.color.set(w ? 0xdff0f6 : 0x59a8cc); P.fountainWater.material.opacity = w ? 0.98 : 0.9; if (P.flame) P.flame.visible = su || f || w; P.rinkOn = w; };
  P.update = (dt, time, warm, season) => { if (P.flame) { const k = 0.85 + Math.sin(time * 11) * 0.12 + Math.sin(time * 17.3) * 0.08; P.flame.scale.set(k, 0.8 + k * 0.4, k); P.flame.visible = season !== 'spring' && (warm > 0.15 || season === 'fall'); } };
  return P;
}
