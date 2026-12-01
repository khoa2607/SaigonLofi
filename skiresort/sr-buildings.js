// Ski Resort: alpine architecture. Every building is composed from a few low-poly parts and merged into five static meshes
// (walls, roofs, roof snow, glowing windows, glass), so the whole village costs five draw calls.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { mulberry32, hash2, clamp, lerp, TAU } from './sr-util.js';
import { LAYOUT } from './sr-terrain.js';

const col = h => new THREE.Color(h);
function paint(g, c, jit = 0, seed = 1) { const n = g.attributes.position.count, a = new Float32Array(n * 3), cc = col(c); for (let i = 0; i < n; i += 3) { const j = 1 + (hash2(i, seed, 5) - 0.5) * jit; for (let k = 0; k < 3 && i + k < n; k++) { a[(i + k) * 3] = cc.r * j; a[(i + k) * 3 + 1] = cc.g * j; a[(i + k) * 3 + 2] = cc.b * j; } } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const ni = g => (g.index ? g.toNonIndexed() : g);
const CLS = ['wall', 'roof', 'snow', 'win', 'glass', 'deco'];
class Kit {            // collects parts in a building's local space (x right, y up, z front), then bakes them to world space
  constructor() { this.p = {}; CLS.forEach(c => this.p[c] = []); }
  add(cls, g, c, jit = 0.06) { const q = ni(g); q.deleteAttribute('uv'); if (c !== null) paint(q, c, jit, this.p[cls].length + 3); this.p[cls].push(q); return q; }
  box(cls, w, h, d, x, y, z, c, jit) { return this.add(cls, new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c, jit); }
  gable(w, d, h, ov, y, c, snowC) {     // ridge along x; eaves overhang in z, gable overhang in x
    const hw = w / 2 + ov, hd = d / 2 + ov, t = 0.3, mk = (inset, lift, thick) => { const a = hw - inset * 0.5, b = hd - inset, hh = h * (b / hd) ;
      const v = [[-a, 0, b], [a, 0, b], [a, hh, 0], [-a, hh, 0], [-a, 0, -b], [a, 0, -b]]; const f = [[0, 1, 2], [0, 2, 3], [5, 4, 3], [5, 3, 2]]; const pos = []; for (const t3 of f) for (const k of t3) pos.push(v[k][0], v[k][1] + lift, v[k][2]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    const r = mk(0, y, 0); this.p.roof.push(paint(r, c, 0.1, 9)); if (snowC !== undefined) this.p.snow.push(paint(mk(0.15, y + 0.28, 0), snowC, 0.04, 4)); }
  gableEnd(w, d, h, y, c) { const hw = w / 2, hd = d / 2, pos = []; for (const s of [-1, 1]) pos.push(s * hw, y, -hd, s * hw, y, hd, s * hw, y + h, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); this.p.wall.push(paint(g, c, 0.04, 7)); }
  windowAt(x, y, z, facing, w = 1.0, h = 1.3, frame = 0x5a4332) {   // facing: +1 front(+z) / -1 back / 'l','r'
    const g = new THREE.BoxGeometry(w, h, 0.12), f = new THREE.BoxGeometry(w + 0.34, h + 0.34, 0.1); let rot = 0; if (facing === 'r') rot = Math.PI / 2; else if (facing === 'l') rot = -Math.PI / 2; else if (facing === -1) rot = Math.PI;
    for (const [geo, cls, c, dz] of [[f, 'deco', frame, 0.0], [g, 'win', 0xffffff, 0.08]]) { const q = geo.clone().translate(0, 0, dz); q.rotateY(rot); q.translate(x, y, z); this.add(cls, q, c, 0); } }
  bake(x, y, z, rot, out) { for (const c of CLS) for (const g of this.p[c]) { const q = g.clone(); q.rotateY(rot); q.translate(x, y, z); out[c].push(q); } }
}
export function windowRowsFacade(k, w, d, floors, fh, y0, cols, front = true, sides = true) { for (let f = 0; f < floors; f++) { const y = y0 + f * fh + fh * 0.55; for (let c = 0; c < cols; c++) { const x = -w / 2 + (c + 0.5) * (w / cols); if (front) { k.windowAt(x, y, d / 2 + 0.02, 1); k.windowAt(x, y, -d / 2 - 0.02, -1); } } if (sides) for (const s of [-1, 1]) { k.windowAt(s * (w / 2 + 0.02), y, 0, s > 0 ? 'r' : 'l', 1, 1.3); } } }

// ---------- building types (local space; footprint centred on x,z; ground at y=0)
const WALL = [0xeadfc8, 0xe4d2b0, 0xf0e8d8, 0xd9c8a6, 0xe9d6bd], WOOD = [0x8a5a3a, 0x7a4c32, 0x9a6a44], ROOF = [0x8f4637, 0x5d4a40, 0x4c5662, 0x7a3b30, 0x6a5240];
export function chalet(rnd, big = false) {
  const k = new Kit(), w = big ? 12 + rnd() * 4 : 7 + rnd() * 3, d = big ? 9 + rnd() * 2 : 6.5 + rnd() * 1.5, floors = big ? 2 : 1 + (rnd() < 0.55 ? 1 : 0), fh = 3.1, H = floors * fh, wallC = WALL[(rnd() * WALL.length) | 0], woodC = WOOD[(rnd() * WOOD.length) | 0], roofC = ROOF[(rnd() * ROOF.length) | 0];
  k.box('wall', w + 0.3, 1.2, d + 0.3, 0, -1.0, 0, 0x8a8a86, 0.15);     // stone footing, sunk below the ground
  k.box('wall', w, 0.9, d, 0, 0, 0, 0x8d8780, 0.12);
  k.box('wall', w, H - 0.9, d, 0, 0.9, 0, wallC, 0.05);
  if (floors > 1) k.box('wall', w + 0.4, 0.7, d + 0.4, 0, fh + 0.3, 0, woodC, 0.1);   // timber upper storey band
  k.gableEnd(w, d, 2.4, H, wallC); k.gable(w, d, 2.8, 0.9, H, roofC, 0xf6fafc);
  k.box('wall', 0.8, 1.6, 0.8, w * 0.28, H + 0.9, -d * 0.18, 0x7a6c60, 0.1);                // chimney
  k.box('snow', 0.9, 0.12, 0.9, w * 0.28, H + 2.46, -d * 0.18, 0xf6fafc, 0);
  k.box('deco', 1.2, 2.2, 0.18, -w * 0.18, 0.0, d / 2 + 0.06, 0x5b3f2c, 0.1);                 // door
  windowRowsFacade(k, w, d, floors, fh, 0.7, Math.max(2, Math.round(w / 3.4)), true, true);
  if (floors > 1) { k.box('deco', w * 0.6, 0.18, 1.5, w * 0.12, fh + 0.2, d / 2 + 0.7, woodC, 0.08); for (let i = 0; i <= 6; i++) k.box('deco', 0.12, 0.9, 0.12, w * 0.12 - w * 0.3 + i * (w * 0.6 / 6), fh + 0.38, d / 2 + 1.4, woodC, 0.05); }
  k.box('deco', w + 0.6, 0.12, 0.12, 0, H - 0.1, d / 2 + 0.1, woodC, 0.05);                  // front beam
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box('deco', 0.3, H - 0.9, 0.3, s * w / 2, 0.9, -d / 2 + i * d / 2, woodC, 0.05);   // timber corner posts
  k.size = { w, d, h: H + 2.8 }; k.kind = 'chalet'; return k;
}
export function hotel(rnd, flip = 1) {
  const k = new Kit(), w = 28, d = 14, floors = 4, fh = 3.3, H = floors * fh, wallC = 0xefe3c8, woodC = 0x7a4c32, roofC = 0x7a3b30;
  k.box('wall', w + 0.4, 1.4, d + 0.4, 0, -1.2, 0, 0x8a8a86, 0.1); k.box('wall', w, 1.6, d, 0, 0, 0, 0x8d8780, 0.1); k.box('wall', w, H - 1.6, d, 0, 1.6, 0, wallC, 0.04);
  for (let f = 1; f < floors; f++) k.box('deco', w + 0.2, 0.22, d + 0.2, 0, f * fh + 0.4, 0, woodC, 0.05);
  k.gableEnd(w, d, 3.6, H, wallC); k.gable(w, d, 3.6, 1.3, H, roofC, 0xf6fafc);
  k.box('wall', 8, H - 0.6, 6, -w / 2 + 4, 0, d / 2 + 3, wallC, 0.05); k.box('wall', 8, H - 0.6, 6, w / 2 - 4, 0, d / 2 + 3, wallC, 0.05);
  const wing2 = (sx) => { const ww = 8, dd = 6, x = sx * (w / 2 - 4), z = d / 2 + 3, hh = H - 0.6; const geoRoof = new Kit(); geoRoof.gable(dd, ww, 3.0, 0.8, hh, roofC, 0xf6fafc); for (const c of ['roof', 'snow']) for (const g of geoRoof.p[c]) { const q = g.clone(); q.rotateY(Math.PI / 2); q.translate(x, 0, z); k.p[c].push(q); } };
  wing2(-1); wing2(1);
  for (let f = 0; f < floors; f++) { const y = f * fh + 2.2; for (let c = 0; c < 8; c++) { const x = -w / 2 + 1.6 + c * 3.4; if (Math.abs(x) > 5.5 || Math.abs(x) < 0) k.windowAt(x, y, d / 2 + 0.03, 1, 1.1, 1.5); k.windowAt(x, y, -d / 2 - 0.03, -1, 1.1, 1.5); } for (const s of [-1, 1]) { k.windowAt(s * (w / 2 + 0.03), y, 0, s > 0 ? 'r' : 'l', 1.2, 1.5); k.windowAt(s * (w / 2 - 4 + 4.03), y, d / 2 + 3, s > 0 ? 'r' : 'l', 1.2, 1.5); k.windowAt(s * (w / 2 - 4) + 0, y, d / 2 + 6.03, 1, 1.1, 1.5); } }
  k.box('deco', 5, 3.6, 0.3, 0, 0, d / 2 + 0.2, 0x5b3f2c, 0.05); k.box('deco', 6.2, 0.35, 2.4, 0, 3.6, d / 2 + 1.3, woodC, 0.05);   // entrance with canopy
  k.box('wall', 3, 0.5, 1.6, 0, 0, d / 2 + 2.6, 0x9d9890, 0.08);
  for (let i = 0; i < 4; i++) k.box('deco', 0.4, 3.6, 0.4, -2.5 + i * 1.7, 0, d / 2 + 2.4, woodC, 0.05);
  k.size = { w, d: d + 6, h: H + 3.6 }; k.kind = 'hotel'; return k;
}
export function cafe(rnd, id = 'cafe', big = false) {   // an open-fronted timber lodge with a real interior (the Cafe experience sits inside it): glazed wall faces +z
  const k = new Kit(), w = big ? 18 : 12, d = big ? 12 : 9, H = 3.8, woodC = 0x7a4c32, wallC = 0xeadfc8; k.interior = { w, d, H };
  k.box('wall', w + 0.4, 1.0, d + 0.4, 0, -0.9, 0, 0x8a8a86, 0.1);
  k.box('deco', w, 0.15, d, 0, 0.0, 0, 0xa8794f, 0.15); // floor
  k.box('wall', w, H, 0.4, 0, 0, -d / 2, wallC, 0.05); for (const s of [-1, 1]) k.box('wall', 0.4, H, d, s * w / 2, 0, 0, wallC, 0.05);     // back and side walls
  // glazed front: sill, posts and lintel with big open panes
  k.box('wall', w, 0.9, 0.4, 0, 0, d / 2, 0x8d8780, 0.1); k.box('deco', w + 0.4, 0.6, 0.5, 0, H - 0.4, d / 2, woodC, 0.05); const n = Math.round(w / 2.6);
  for (let i = 0; i <= n; i++) k.box('deco', 0.3, H, 0.4, -w / 2 + i * (w / n), 0, d / 2, woodC, 0.05);
  const gl = new THREE.PlaneGeometry(w, H - 1.3).translate(0, 0.9 + (H - 1.3) / 2, d / 2 + 0.05); k.add('glass', gl, null);
  const roofKit = new Kit(); roofKit.gable(w, d, 3.2, 1.0, H, id === 'summit' ? 0x4c5662 : 0x8f4637, 0xf6fafc); for (const c of ['roof', 'snow']) k.p[c].push(...roofKit.p[c]);
  k.gableEnd(w, d, 2.9, H, wallC);
  for (let i = 0; i < 3; i++) k.box('deco', 0.3, 0.3, d, -w * 0.3 + i * w * 0.3, H - 0.3, 0, woodC, 0.05);           // ceiling beams
  k.box('deco', 5, 1.1, 1.0, -w / 2 + 3.2, 0, -d / 2 + 1.0, 0x6a4a32, 0.1); k.box('deco', 5.2, 0.12, 1.2, -w / 2 + 3.2, 1.1, -d / 2 + 1.0, 0xcdb18a, 0.05);   // counter
  k.box('deco', 0.9, 2.6, 0.3, w / 2 - 1.2, 0, -d / 2 + 0.3, 0x5b3f2c, 0.1);                                                     // kitchen door
  k.seats = [];
  const rows = big ? 3 : 2, cols = big ? 4 : 3;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = -w / 2 + 3 + (c + 0.5) * ((w - 5.5) / cols) + 1.4, z = d / 2 - 2.3 - r * 2.6; k.box('deco', 1.1, 0.12, 1.1, x, 0.75, z, 0xb88a5a, 0.05); k.box('deco', 0.14, 0.75, 0.14, x, 0, z, 0x5b3f2c, 0.05);
    for (const s of [-1, 1]) { k.box('deco', 0.5, 0.1, 0.5, x + s * 0.95, 0.48, z, 0x7a4c32, 0.05); k.box('deco', 0.5, 0.5, 0.08, x + s * 0.95, 0.5, z - 0.3, 0x7a4c32, 0.05); k.seats.push({ x: x + s * 0.95, z, face: s > 0 ? -Math.PI / 2 : Math.PI / 2, table: { x, z } }); } }
  k.size = { w, d, h: H + 3 }; k.kind = id; return k;
}
export function chapel(rnd) {
  const k = new Kit(), w = 7, d = 10, H = 5; k.box('wall', w + 0.4, 1.0, d + 0.4, 0, -0.9, 0, 0x8a8a86, 0.1); k.box('wall', w, H, d, 0, 0, 0, 0xf1e9d8, 0.04); k.gableEnd(w, d, 3, H, 0xf1e9d8); k.gable(w, d, 3.2, 0.6, H, 0x4c5662, 0xf6fafc);
  k.box('wall', 3, 7, 3, 0, 0, d / 2 + 0.6, 0xf1e9d8, 0.04); const cone = new THREE.ConeGeometry(2.6, 5.5, 4).rotateY(Math.PI / 4).translate(0, 7 + 2.75, d / 2 + 0.6); k.add('roof', cone, 0x4c5662); const sn = new THREE.ConeGeometry(2.4, 2, 4).rotateY(Math.PI / 4).translate(0, 7 + 5.2, d / 2 + 0.6); k.add('snow', sn, 0xf6fafc);
  k.box('deco', 0.2, 1.8, 0.2, 0, 12.4, d / 2 + 0.6, 0xe0b94a, 0); k.box('deco', 0.9, 0.2, 0.2, 0, 13.3, d / 2 + 0.6, 0xe0b94a, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.windowAt(s * (w / 2 + 0.03), 3, -1.5 + i * 3.8, s > 0 ? 'r' : 'l', 0.9, 2.0); k.windowAt(0, 5, d / 2 + 2.15, 1, 0.8, 1.2); k.box('deco', 1.4, 2.4, 0.2, 0, 0, d / 2 + 2.15, 0x5b3f2c, 0.1);
  k.size = { w, d: d + 3, h: 14 }; k.kind = 'chapel'; return k;
}
export function station(kind, big) {       // gondola/lift terminals: a low timber-and-glass hall the cables run through
  const k = new Kit(), w = big ? 15 : 9, d = big ? 9 : 6, H = big ? 5.2 : 4, woodC = 0x6a4a32;
  k.box('wall', w + 0.4, 1.0, d + 0.4, 0, -0.9, 0, 0x8a8a86, 0.1); k.box('wall', w, 1.1, d, 0, 0, 0, 0x9a948c, 0.1); k.box('wall', w, H - 1.1, d, 0, 1.1, 0, kind === 'summit' ? 0xe6e1d8 : 0xdfd2b8, 0.05);
  k.box('deco', w + 0.4, 0.4, d + 0.4, 0, H, 0, woodC, 0.05); k.gable(w, d, 1.6, 0.9, H + 0.4, 0x4c5662, 0xf6fafc);
  for (let i = 0; i < 3; i++) k.windowAt(-w / 2 + (i + 0.5) * w / 3, 2.6, d / 2 + 0.03, 1, 1.6, 1.3); k.windowAt(-w / 2 - 0.03, 2.6, 0, 'l', 1.6, 1.3); k.windowAt(w / 2 + 0.03, 2.6, 0, 'r', 1.6, 1.3);
  k.box('deco', 1.3, 2.5, 0.2, 0, 0, d / 2 + 0.06, 0x2f4258, 0.05); k.box('deco', 0.8, 0.45, 0.14, 0, H - 1.1, d / 2 + 0.1, 0xf0b45a, 0);
  k.size = { w, d, h: H + 2 }; k.kind = 'station'; return k;
}

export function buildBuildings(T, scene, rnd = mulberry32(777)) {
  const B = { list: [], group: new THREE.Group(), lamps: [], stalls: [], interiors: {}, extras: {} }, out = {}; CLS.forEach(c => out[c] = []);
  scene.add(B.group);
  const Lo = LAYOUT, plaza = Lo.plaza, V = Lo.village;
  const put = (k, x, z, face, name, o = {}) => { // face: yaw (front direction), grounded on the highest corner so nothing floats
    const hw = k.size.w / 2, hd = k.size.d / 2; let y = -1e9; for (const [a, b] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]]) { const c = Math.cos(face), s = Math.sin(face); y = Math.max(y, T.Hs(x + a * c + b * s, z - a * s + b * c)); }
    k.bake(x, y, z, face, out); const rec = { kind: k.kind, x, z, y, face, name, size: k.size, ...o }; B.list.push(rec);
    if (k.seats) { const c = Math.cos(face), s = Math.sin(face); rec.seats = k.seats.map(q => ({ x: x + q.x * c + q.z * s, z: z - q.x * s + q.z * c, y: y + 0.55, face: face + q.face, tx: x + q.table.x * c + q.table.z * s, tz: z - q.table.x * s + q.table.z * c })); rec.door = { x: x + (k.size.d / 2 + 1.2) * s, z: z + (k.size.d / 2 + 1.2) * c }; rec.interior = k.interior; B.interiors[name] = rec; }
    else rec.door = { x: x + (k.size.d / 2 + 1.4) * Math.sin(face), z: z + (k.size.d / 2 + 1.4) * Math.cos(face) };
    return rec; };
  const toward = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  const faceP = (x, z) => toward(x, z, plaza.x, plaza.z);
  // the plaza ring: two hotels, the cafe, the lodge restaurant, the chapel
  put(hotel(rnd), -38, 60, faceP(-38, 60) + 0, 'Hotel Edelweiss', { role: 'hotel' });
  put(hotel(rnd), 38, 58, faceP(38, 58), 'Hotel Alpenglow', { role: 'hotel' });
  put(cafe(rnd, 'cafe', false), -12, 92, faceP(-12, 92), 'Café Schneeflocke', { role: 'cafe' });
  put(cafe(rnd, 'lodge', true), 17, 94, faceP(17, 94), 'Bergstube Lodge', { role: 'restaurant' });
  put(chapel(rnd), 54, 98, toward(54, 98, 20, 80), 'Bergkapelle', { role: 'chapel' });
  // shops and small chalets along the main street and the lanes
  const shops = [[-30, 82, 'Ski Rental'], [-27, 100, 'Alpine Gifts'], [12, 112, 'Bakery'], [-16, 112, 'Outdoor Shop'], [28, 82, 'Ice Cream Hut'], [4, 124, 'Tourist Info']];
  for (const [x, z, n] of shops) put(chalet(rnd, false), x, z, faceP(x, z) + (rnd() - 0.5) * 0.3, n, { role: 'shop' });
  // chalets: a loose ring on the village slopes
  for (let i = 0; i < 44; i++) { let ok = false, x = 0, z = 0; for (let t = 0; t < 30 && !ok; t++) { const a = rnd() * TAU, r = 38 + rnd() * 52; x = V.x + Math.cos(a) * r * 1.1; z = V.z + Math.sin(a) * r * 0.85 + 6; if (z < -2 || z > 150 || Math.hypot(x - plaza.x, z - plaza.z) < 32) continue; if (Math.abs(x - V.x) < 44 && z < 72 && z > 48) continue; ok = B.list.every(b => Math.hypot(b.x - x, b.z - z) > (b.size.w + 12) * 0.62); const y = T.Hs(x, z); if (y < 3.5 || T.normalAt(x, z).y < 0.93) ok = false; if (Math.hypot(x - Lo.lake.x, z - Lo.lake.z) < 52 || T.riverPath.nearest(x, z).d < 14) ok = false; if (T.M.run[T.idx(Math.round((x - T.X0) / T.STEP), Math.round((z - T.Z0) / T.STEP))] > 0.2) ok = false; }
    if (ok) put(chalet(rnd, rnd() < 0.2), x, z, toward(x, z, plaza.x, plaza.z) + (rnd() - 0.5) * 1.1, 'Chalet', { role: 'home' }); }
  // stations
  const g = Lo.gondola; for (const [id, p, big] of [['bottom', g.bottom, true], ['mid', g.mid, true], ['top', g.top, true]]) { const face = id === 'bottom' ? toward(p[0], p[1], 0, 76) : id === 'top' ? Math.PI : toward(p[0], p[1], g.top[0], g.top[1]) + Math.PI; B.extras['gondola_' + id] = put(station(id === 'top' ? 'summit' : 'gondola', big), p[0], p[1], face, 'Gondola ' + id, { role: 'station' }); }
  for (const [id, c] of Object.entries(Lo.chairs)) for (const e of ['bottom', 'top']) put(station('chair', false), c[e][0], c[e][1], toward(c[e][0], c[e][1], ...(e === 'bottom' ? c.top : c.bottom)) + Math.PI, c.name + ' ' + e, { role: 'station' });
  // the summit restaurant: a big glazed lodge on the rim of the peak, looking down the valley
  { const sx = g.top[0] + 4, sz = g.top[1] + 2; B.extras.summit = put(cafe(rnd, 'summit', true), sx + 18, sz - 6, Math.atan2(-0.35, 0.94) + 1.35 + Math.PI * 0.0, 'Gipfel Restaurant', { role: 'restaurant' }); }
  // merged static meshes
  const MATS = { wall: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), roof: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), snow: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), deco: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    win: new THREE.MeshBasicMaterial({ color: 0x8fb2c8 }), glass: new THREE.MeshBasicMaterial({ color: 0xbfe0f0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }) };
  B.mat = MATS; B.mesh = {};
  for (const c of CLS) { if (!out[c].length) continue; const geo = mergeGeometries(out[c].map(g => { if (c === 'win' || c === 'glass') { g.deleteAttribute('color'); } else if (!g.attributes.color) paint(g, 0xffffff); return g; }), false); const m = new THREE.Mesh(geo, MATS[c]); m.frustumCulled = false; m.castShadow = c !== 'win' && c !== 'glass'; m.receiveShadow = c !== 'win' && c !== 'glass'; B.group.add(m); B.mesh[c] = m; }
  return B;
}
