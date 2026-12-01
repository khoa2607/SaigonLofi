// Ski Resort: street furniture and seasonal props. Merged into a handful of static meshes; each season group is just shown/hidden.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { LAYOUT } from './sr-terrain.js';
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
  const S = { all: new Acc(), winter: new Acc(), fall: new Acc(), warm: new Acc(), notWinter: new Acc(), wm: new Acc(), spring: new Acc() }, heads = new Acc(), fl = new Acc();   // heads: emissive lamp heads; fl: flame cones
  // ---- street lamps along the main walks
  const lampAt = (x, z) => { const y = Hs(x, z); S.all.cyl(0.14, 0.1, 4.2, 5, 0x3a4048, x, y, z); S.all.box(0.9, 0.12, 0.12, 0x3a4048, x, y + 4.1, z); heads.add(new THREE.BoxGeometry(0.5, 0.5, 0.5).translate(0, 0.25, 0), 0xffffff, x, y + 3.85, z); P.lampPts.push([x, y + 4.1, z]); };
  for (const [k, step, lim] of [['main', 14, 80], ['gondolaWalk', 15, 60], ['east', 16, 56], ['west', 16, 56], ['lakeTrail', 22, 130], ['bridge', 20, 60]]) { const p = paths[k]; for (let d = 6; d < Math.min(p.len, lim); d += step) { const q = p.at(d), l = Math.hypot(q.dx, q.dz) || 1; for (const s of [1]) lampAt(q.x + (-q.dz / l) * 3.3 * s, q.z + (q.dx / l) * 3.3 * s); } }
  // ---- plaza: fountain, christmas tree (winter), market stalls (winter market / autumn festival)
  const pz = L.plaza, py = Hs(pz.x, pz.z);
  { const fx = -11, fz = pz.z - 2, y = Hs(fx, fz); S.all.cyl(4.0, 3.7, 0.9, 10, 0x9aa0a6, fx, y, fz); S.all.cyl(0.7, 0.5, 2.4, 6, 0xb8bec4, fx, y, fz); S.all.cyl(1.7, 1.2, 0.35, 8, 0xb8bec4, fx, y + 1.7, fz);
    P.fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.12, 14), new THREE.MeshLambertMaterial({ color: 0x59a8cc, transparent: true, opacity: 0.9 })); P.fountainWater.position.set(fx, y + 0.9, fz); P.group.add(P.fountainWater); P.fountain = { x: fx, z: fz }; }
  { const tx = 12, tz = pz.z - 3, y = Hs(tx, tz); S.winter.cyl(0.5, 0.3, 2, 6, 0x6b4a32, tx, y, tz); for (let i = 0; i < 5; i++) S.winter.add(new THREE.ConeGeometry(4.2 - i * 0.72, 3.4, 8).translate(0, 2 + i * 2.1 + 1.7, 0), i % 2 ? 0x2f6b4a : 0x38774f, tx, y, tz); S.winter.add(flat(new THREE.OctahedronGeometry(0.5, 0)).translate(0, 13.4, 0), 0xf0c040, tx, y, tz);
    const R = mulberry32(8); for (let i = 0; i < 26; i++) { const a = R() * TAU, h = 2.6 + R() * 8.2, r = Math.max(0.5, (4 - (h - 2) * 0.39)) * 0.95; heads.add(new THREE.OctahedronGeometry(0.22, 0).translate(Math.cos(a) * r, h, Math.sin(a) * r), 0xffffff, tx, y, tz); P.lampPts.push([tx + Math.cos(a) * r, y + h, tz + Math.sin(a) * r]); } P.xmasTree = { x: tx, z: tz }; }
  function flat(g) { return ni(g); }
  const stallAt = (acc, x, z, face, awn, awn2) => { const y = Hs(x, z), c = Math.cos(face), s = Math.sin(face); const q = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c]; acc.box(3.4, 1.0, 1.6, 0x7a4c32, x, y, z, face); acc.box(3.6, 0.12, 1.9, 0xcdb18a, x, y + 1.0, z, face); for (const [a, b] of [[-1.7, -0.8], [1.7, -0.8], [-1.7, 0.8], [1.7, 0.8]]) { const [px, pz] = q(a, b); acc.box(0.12, 2.5, 0.12, 0x5b3f2c, px, y, pz); }
    for (let i = 0; i < 6; i++) { const [px, pz] = q(-1.55 + i * 0.62, 0); acc.box(0.64, 0.12, 2.3, i % 2 ? awn2 : awn, px, y + 2.5 + 0.0, pz, face); } const [gx, gz] = q(0, 0.2); acc.box(2.6, 0.45, 0.8, 0xe8b95a, gx, y + 1.12, gz, face); { const [lx, lz] = q(0, 0.3); P.lampPts.push([lx, y + 2.3, lz]); } };
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2, r = 15 + (i % 2) * 1.5, x = pz.x + Math.cos(a) * r * 1.25, z = pz.z + Math.sin(a) * r * 0.9; if (z > pz.z + 12 && Math.abs(x) < 6) continue; stallAt(S.winter, x, z, Math.atan2(pz.x - x, pz.z - z), 0xc2392f, 0xf5f0e6); stallAt(S.fall, x + 0.0, z, Math.atan2(pz.x - x, pz.z - z), 0xd9792a, 0xe8c24a); }
  // pumpkins, hay bales, flower tubs
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 6 + rnd() * 12, x = pz.x + Math.cos(a) * r * 1.2, z = pz.z + Math.sin(a) * r * 0.85, y = Hs(x, z); S.fall.add(flat(new THREE.IcosahedronGeometry(0.4 + rnd() * 0.15, 0)).scale(1, 0.8, 1).translate(0, 0.35, 0), 0xe0792a, x, y, z); if (i % 3 === 0) S.fall.add(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 7).rotateZ(Math.PI / 2).translate(0, 0.45, 0), 0xd9b85a, x + 1, y, z); }
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, x = pz.x + Math.cos(a) * 24, z = pz.z + Math.sin(a) * 19, y = Hs(x, z); S.warm.box(1.1, 0.6, 0.7, 0x7a4c32, x, y, z, a); S.warm.add(flat(new THREE.IcosahedronGeometry(0.5, 0)).translate(0, 0.9, 0), [0xea5a6a, 0xf2c640, 0xc9a6ee, 0xffffff][i % 4], x, y, z); }
  // ---- ice rink (winter), with boards
  { const r = L.rink, y = Hs(r.x, r.z) + 0.2; S.winter.add(new THREE.CylinderGeometry(r.r, r.r, 0.3, 24).translate(0, 0.0, 0), 0xcfeaf6, r.x, y, r.z); for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; S.winter.box(2.3, 0.9, 0.2, i % 2 ? 0xc0603f : 0xeee8de, r.x + Math.cos(a) * (r.r + 0.2), y, r.z + Math.sin(a) * (r.r + 0.2), -a + Math.PI / 2); } }
  // ---- camp and picnic
  { const c = L.camp, y = Hs(c.x, c.z); [[-5, -3, 0xd2483a], [4, -4, 0x2f7ec2], [0, 5.5, 0xe8b23a]].forEach(([dx, dz, tc], i) => { S.warm.add(new THREE.ConeGeometry(2.3, 2.6, 4).rotateY(Math.PI / 4).translate(0, 1.3, 0), tc, c.x + dx, Hs(c.x + dx, c.z + dz), c.z + dz, i * 1.1); S.warm.box(0.8, 0.12, 0.06, 0x2f3a46, c.x + dx, Hs(c.x + dx, c.z + dz) + 0.1, c.z + dz + 1, i * 1.1); });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; S.warm.add(new THREE.CylinderGeometry(0.14, 0.14, 1.6, 5).rotateZ(Math.PI / 2).translate(0, 0.2, 0), 0x5b3f2c, c.x + Math.cos(a) * 1.4, y, c.z + Math.sin(a) * 1.4, -a); } for (const a of [0.5, 2.6, 4.4]) S.warm.add(new THREE.BoxGeometry(2.2, 0.35, 0.6).translate(0, 0.2, 0), 0x7a4c32, c.x + Math.cos(a) * 3.6, y, c.z + Math.sin(a) * 3.6, -a + Math.PI / 2);
    fl.add(new THREE.ConeGeometry(0.55, 1.5, 5).translate(0, 0.8, 0), 0xffa030, c.x, y + 0.1, c.z); P.campfire = { x: c.x, y: y + 0.1, z: c.z }; P.lampPts.push([c.x, y + 1.2, c.z]); }
  for (const p of L.picnic) { const y = Hs(p.x, p.z); S.notWinter.box(3.0, 0.2, 1.3, 0x7a4c32, p.x, y + 0.85, p.z); S.notWinter.box(3.0, 0.14, 0.5, 0x7a4c32, p.x, y + 0.45, p.z - 1.0); S.notWinter.box(3.0, 0.14, 0.5, 0x7a4c32, p.x, y + 0.45, p.z + 1.0); for (const sx of [-1.2, 1.2]) S.notWinter.box(0.2, 0.9, 1.6, 0x5b3f2c, p.x + sx, y, p.z); S.warm.box(2.8, 0.04, 2.8, 0xd2483a, p.x + 3.4, y + 0.02, p.z + 0.6, 0.3); }
  // ---- the river bridge: planked deck with rails
  { const A = [88.5, 36.3], Bp = [107.5, 36.0], y = Math.max(Hs(...A), Hs(...Bp)) + 0.9, len = Bp[0] - A[0]; S.all.box(len, 0.35, 3.0, 0x8a5a3a, (A[0] + Bp[0]) / 2, y, 36.15); for (const s of [-1, 1]) { S.all.box(len, 0.12, 0.14, 0x5b3f2c, (A[0] + Bp[0]) / 2, y + 1.0, 36.15 + s * 1.5); for (let i = 0; i <= 8; i++) S.all.box(0.14, 1.0, 0.14, 0x5b3f2c, A[0] + i * len / 8, y + 0.3, 36.15 + s * 1.5); } for (const x of [A[0] + 3, (A[0] + Bp[0]) / 2, Bp[0] - 3]) S.all.cyl(0.35, 0.35, y - Hs(x, 36), 5, 0x5b3f2c, x, Hs(x, 36) - 0.5, 35.2); P.bridge = { A, B: Bp, y: y + 0.18 }; }
  // ---- viewpoints: decks with railings and a coin telescope
  for (const v of L.viewpoints) { const y = Hs(v.x, v.z); S.all.box(6, 0.3, 6, 0x8a5a3a, v.x, y - 0.1, v.z); for (let i = 0; i <= 6; i++) for (const e of [-3, 3]) { S.all.box(0.14, 1.0, 0.14, 0x5b3f2c, v.x - 3 + i, y + 0.15, v.z + e); if (e === 3) S.all.box(0.14, 1.0, 0.14, 0x5b3f2c, v.x + e, y + 0.15, v.z - 3 + i); } S.all.box(6, 0.12, 0.14, 0x5b3f2c, v.x, y + 1.1, v.z + 3); S.all.cyl(0.2, 0.14, 1.4, 5, 0x66788a, v.x + 1.8, y + 0.2, v.z - 1.5); S.all.box(0.5, 0.35, 0.6, 0x2f3a46, v.x + 1.8, y + 1.55, v.z - 1.5); }
  // ---- piste poles and entrance boards
  const GRADE = { green: 0x3fa35a, blue: 0x2f7ec2, red: 0xd2483a, black: 0x2a2a30, park: 0xf0903a, tube: 0xf2cf40 };
  for (const r of Object.values(T.runs)) { const gc = GRADE[r.grade]; for (let d = 8; d < r.path.len - 4; d += 22) { const q = r.path.at(d), l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l, off = r.w * 0.5 + 0.8; for (const s of [-1, 1]) { const x = q.x + nx * off * s, z = q.z + nz * off * s, y = Hs(x, z); S.all.box(0.12, 2.3, 0.12, 0x2f3a46, x, y, z); S.all.box(0.22, 0.5, 0.22, gc, x, y + 1.9, z); } }
    const q0 = r.path.at(3), x = q0.x, z = q0.z, y = Hs(x, z); S.all.box(0.18, 2.6, 0.18, 0x2f3a46, x - r.w * 0.5 - 1, y, z); S.all.box(0.18, 2.6, 0.18, 0x2f3a46, x + r.w * 0.5 + 1, y, z); S.all.box(r.w + 2.2, 1.0, 0.18, gc, x, y + 2.4, z); }
  // floodlights for night skiing on the two beginner/park runs
  for (const id of ['park', 'meadow']) { const r = T.runs[id]; for (let d = 14; d < r.path.len - 6; d += 26) { const q = r.path.at(d), l = Math.hypot(q.dx, q.dz) || 1, o = r.w * 0.5 + 2.2; lampAt(q.x + (-q.dz / l) * o, q.z + (q.dx / l) * o); } }
  // ---- snow-park features along Snow Park, shown in winter/spring
  { const rp = T.runs.park; for (const [d, kind] of [[26, 'jump'], [52, 'rail'], [78, 'jump'], [104, 'box'], [126, 'jump']]) { if (d > rp.path.len - 8) continue; const q = rp.path.at(d), l = Math.hypot(q.dx, q.dz) || 1, ry = Math.atan2(q.dx, q.dz), x = q.x + (kind === 'jump' ? -2 : 2) * -q.dz / l, z = q.z + (kind === 'jump' ? -2 : 2) * q.dx / l, y = Hs(x, z);
    if (kind === 'jump') S.wm.add(new THREE.BoxGeometry(4, 0.6, 5.2).rotateX(-0.32).translate(0, 0.7, 0), 0xf3f8fb, x, y - 0.1, z, ry);
    else if (kind === 'rail') { S.wm.box(0.2, 0.2, 9, 0x6c7780, x, y + 0.7, z, ry); for (const e of [-4, 0, 4]) S.wm.box(0.2, 0.7, 0.2, 0x3a4048, x + Math.sin(ry) * e, y, z + Math.cos(ry) * e, ry); } else S.wm.box(1.1, 0.7, 6, 0x6c7780, x, y, z, ry); } }
  // ---- snowmen: many in winter, a few melted ones in spring (smaller, greyer)
  const SM = [[-14, 62], [16, 66], [28, 70], [-30, 78], [4, 88], [40, 70], [-20, 96], [24, 100], [66, 40], [60, 30], [70, 22], [-60, 52], [-52, 60], [8, 60]];
  SM.forEach(([x, z], i) => { const y = Hs(x, z), g = (r, yy, c) => S.winter.add(flat(new THREE.IcosahedronGeometry(r, 1)).translate(0, yy, 0), c, x, y, z); g(0.78, 0.65, 0xf6fafc); g(0.56, 1.6, 0xf6fafc); g(0.4, 2.3, 0xf6fafc); S.winter.add(new THREE.ConeGeometry(0.09, 0.5, 4).rotateX(Math.PI / 2).translate(0, 2.3, 0.45), 0xe8782a, x, y, z, i); S.winter.add(new THREE.CylinderGeometry(0.36, 0.36, 0.38, 6).translate(0, 2.8, 0), 0x2f3a46, x, y, z); S.winter.add(new THREE.BoxGeometry(0.9, 0.1, 0.5).translate(0, 1.95, 0.3), i % 2 ? 0xd2483a : 0x2f7ec2, x, y, z, i);
    if (i < 4) { const gs = (r, yy) => S.spring.add(flat(new THREE.IcosahedronGeometry(r, 1)).translate(0, yy, 0), 0xe4e8ea, x + 1.5, Hs(x + 1.5, z), z); gs(0.5, 0.3); gs(0.34, 0.85); } });
  // ---- build the meshes
  const sm = (acc, vis) => { const m = acc.mesh(lam); if (m) { P.group.add(m); P.season[vis] = m; } return m; };
  P.meshAll = sm(S.all, 'all'); P.meshW = sm(S.winter, 'winter'); P.meshF = sm(S.fall, 'fall'); P.meshWarm = sm(S.warm, 'warm'); P.meshNW = sm(S.notWinter, 'notWinter'); P.meshWM = sm(S.wm, 'wm'); P.meshSp = sm(S.spring, 'spring');
  P.lampMat = new THREE.MeshBasicMaterial({ color: 0xcfd8de }); { const h = heads.g.length ? new THREE.Mesh(mergeGeometries(heads.g), P.lampMat) : null; if (h) { h.material = P.lampMat; h.geometry.deleteAttribute('color'); P.group.add(h); h.frustumCulled = false; } }
  P.flameMat = new THREE.MeshBasicMaterial({ color: 0xffa030 }); P.flame = fl.g.length ? new THREE.Mesh(mergeGeometries(fl.g), P.flameMat) : null; if (P.flame) { P.flame.geometry.deleteAttribute('color'); P.group.add(P.flame); }
  P.applySeason = (s) => { const w = s === 'winter', f = s === 'fall', sp = s === 'spring', su = s === 'summer'; const v = (k, b) => { if (P.season[k]) P.season[k].visible = b; }; v('winter', w); v('fall', f); v('warm', su || sp); v('notWinter', !w); v('wm', w || sp); v('spring', sp);
    P.fountainWater.material.color.set(w ? 0xdff0f6 : 0x59a8cc); P.fountainWater.material.opacity = w ? 0.98 : 0.9; if (P.flame) P.flame.visible = su || f || w; P.rinkOn = w; };
  P.update = (dt, time, warm, season) => { if (P.flame) { const k = 0.85 + Math.sin(time * 11) * 0.12 + Math.sin(time * 17.3) * 0.08; P.flame.scale.set(k, 0.8 + k * 0.4, k); P.flame.visible = season !== 'spring' && (warm > 0.15 || season === 'fall'); } };
  return P;
}
