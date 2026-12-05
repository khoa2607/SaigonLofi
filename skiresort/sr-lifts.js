// Ski Resort: gondola (two sections via a mid station), three chairlifts and a tubing carpet.
// Cables run over real towers raised until they clear the terrain; carriers ride the cable curve, slow down in stations and can carry NPCs.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { LAYOUT } from './sr-terrain.js';
import { clamp, lerp, smooth, hash2, TAU } from './sr-util.js';

const col = h => new THREE.Color(h), ni = g => (g.index ? g.toNonIndexed() : g);
function paint(g, c) { const a = new Float32Array(g.attributes.position.count * 3), cc = col(c); for (let i = 0; i < a.length; i += 3) { a[i] = cc.r; a[i + 1] = cc.g; a[i + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const part = (g, c) => { const q = ni(g); q.deleteAttribute('uv'); return paint(q, c); };

function makeLine(T, id, name, type, A, B, o) {
  const dx = B[0] - A[0], dz = B[1] - A[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
  const gy = (x, z) => T.Hs(x, z), endUp = o.endLift;
  const ntow = Math.max(1, Math.round(len / o.spacing) - 1), pts = [];   // [s, y]
  pts.push({ s: 0, y: gy(A[0], A[1]) + o.stationY });
  const LEVEL = Math.min(15, len * 0.3);          // M3.7: the cable runs level through the terminal (people load and unload at one seat height) before it climbs to the first tower
  pts.push({ s: LEVEL, y: gy(A[0], A[1]) + o.stationY });
  // towers never stand on a piste: each slides along the line (within half the spacing) to the nearest spot clear of every piste core
  const onPiste = (x, z) => { if (!T.M) return false; for (const [ox, oz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const i = Math.round((x + ox - T.X0) / T.STEP), j = Math.round((z + oz - T.Z0) / T.STEP); if (i >= 0 && j >= 0 && i < T.NX && j < T.NZ && T.M.run[T.idx(i, j)] > 0) return true; } return false; };
  for (let i = 1; i <= ntow; i++) { let s = len * i / (ntow + 1); const lim = (len / (ntow + 1)) * 0.5;
    for (let d = 0; d <= lim; d += 1.5) { if (!onPiste(A[0] + ux * (s + d), A[1] + uz * (s + d))) { s += d; break; } if (!onPiste(A[0] + ux * (s - d), A[1] + uz * (s - d))) { s -= d; break; } }
    pts.push({ s, y: gy(A[0] + ux * s, A[1] + uz * s) + o.towerH, tower: true }); }
  pts.push({ s: len - LEVEL, y: gy(B[0], B[1]) + o.stationY });
  pts.push({ s: len, y: gy(B[0], B[1]) + o.stationY });
  // raise towers until every span clears the ground
  for (let it = 0; it < 8; it++) { let ch = false; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; for (let k = 1; k < 12; k++) { const t = k / 12, s = lerp(a.s, b.s, t), y = lerp(a.y, b.y, t) - sag(b.s - a.s, t), need = gy(A[0] + ux * s, A[1] + uz * s) + lerp(o.stationY + 0.6, o.clear, smooth(5, 26, Math.min(s, len - s))); if (y < need) { const d = need - y + 0.2; if (a.tower) { a.y += d * 0.6; ch = true; } if (b.tower) { b.y += d * 0.6; ch = true; } } } } if (!ch) break; }
  function sag(span, t) { return o.sag * span * 0.01 * 4 * t * (1 - t); }
  const L = { id, name, type, A, B, len, ux, uz, nx, nz, pts, cap: o.cap, speed: o.speed, lat: o.lat, carriers: [], boardLen: o.boardLen || 9, stationY: o.stationY, bottom: { x: A[0], z: A[1], y: gy(A[0], A[1]) }, top: { x: B[0], z: B[1], y: gy(B[0], B[1]) } };
  L.cableY = s => { s = clamp(s, 0, len); let i = 0; while (i < pts.length - 2 && pts[i + 1].s < s) i++; const a = pts[i], b = pts[i + 1], t = (s - a.s) / (b.s - a.s); return lerp(a.y, b.y, t) - sag(b.s - a.s, t); };
  // position of a carrier at loop parameter u in [0, 2len): up the near line then down the far line
  const R = o.lat, Q = Math.PI * R / 2, K = (len - 2 * R) / (len - 2 * Q);      // the bullwheel: the cable and the carriers swing round a half circle of radius lat (its centre R from the end); u runs at the carriers' own speed all the way
  L.turnR = R; L.turnQ = Q; L.uT = t => Q + t / K;                                // loop position of the carrier t metres beyond the wheel centre (into the line)
  L.at = (u, out) => { const up = u < len, v = up ? u : 2 * len - u, side = up ? 1 : -1; let s, lat, ha, hc; out.arc = false;      // (ha, hc): heading along / across the line
    if (v < Q) { const th = v / R; s = R * (1 - Math.cos(th)); lat = R * Math.sin(th); ha = (up ? 1 : -1) * Math.sin(th); hc = Math.cos(th); out.arc = true; }
    else if (v > len - Q) { const th = (v - (len - Q)) / R; s = len - R + R * Math.sin(th); lat = R * Math.cos(th); ha = (up ? 1 : -1) * Math.cos(th); hc = -Math.sin(th); out.arc = true; }
    else { s = R + (v - Q) * K; lat = R; ha = up ? 1 : -1; hc = 0; }
    lat *= side; out.x = A[0] + ux * s + nx * lat; out.z = A[1] + uz * s + nz * lat; out.y = L.cableY(s); out.hx = ux * ha + nx * hc; out.hz = uz * ha + nz * hc; out.s = s; out.up = up; return out; };
  L.speedAt = u => { const s = u < len ? u : 2 * len - u, e = Math.min(s, len - s); return o.speed * (o.slow + (1 - o.slow) * smooth(1, 16, e)); };
  const n = Math.max(2, Math.round(2 * len / o.pitch)); for (let i = 0; i < n; i++) L.carriers.push({ u: i * (2 * len / n), occ: [], i });
  L.update = dt => { if (L.closed && !L.carriers.some(c => c.occ && c.occ.length)) return; for (const c of L.carriers) { c.u = (c.u + L.speedAt(c.u) * dt) % (2 * len); } };
  L.boardable = c => c.u < L.boardLen + 3 && c.u > 1.5 && c.occ.length < L.cap;
  L.cabinY = o.hang;
  return L;
}

export const STATION_Y = { chair: 2.9, gondola: 3.95 };
export function buildLifts(T, scene) {
  const G = LAYOUT.gondola, K = LAYOUT.chairs, lifts = {};
  lifts.gA = makeLine(T, 'gA', 'Gondola · Base → Mid', 'gondola', G.bottom, G.mid, { spacing: 44, towerH: 12, stationY: STATION_Y.gondola, clear: 9, sag: 1.0, cap: 4, speed: 5.5, slow: 0.32, lat: 1.9, pitch: 34, hang: 3.0 });
  lifts.gB = makeLine(T, 'gB', 'Gondola · Mid → Summit', 'gondola', G.mid, G.top, { spacing: 46, towerH: 13, stationY: STATION_Y.gondola, clear: 9, sag: 1.0, cap: 4, speed: 5.5, slow: 0.32, lat: 1.9, pitch: 36, hang: 3.0 });
  for (const [id, c] of Object.entries(K)) lifts[id + 'Chair'] = makeLine(T, id + 'Chair', c.name, 'chair', c.bottom, c.top, { spacing: 34, towerH: 8.5, stationY: STATION_Y.chair, clear: 5.4, sag: 0.8, cap: 3, speed: 3.6, slow: 0.4, lat: 1.7, pitch: 26, hang: 2.6, boardLen: 8 });
  const group = new THREE.Group(); scene.add(group); const out = { lifts, group, carpet: null };

  // ---- towers (merged), cables (instanced thin boxes)
  const tp = [], cableM = [], P2 = {};
  const seg = (ax, ay, az, bx, by, bz, th) => { const m = new THREE.Matrix4(), a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), mid = a.clone().add(b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()); m.compose(mid, q, new THREE.Vector3(th, th, a.distanceTo(b))); cableM.push(m); };
  for (const L of Object.values(lifts)) {
    for (let i = 0; i < L.pts.length; i++) { const p = L.pts[i]; if (p.tower) { const x = L.A[0] + L.ux * p.s, z = L.A[1] + L.uz * p.s, gy = T.Hs(x, z) - 0.6, h = p.y - gy, w0 = L.type === 'gondola' ? 1.5 : 1.1, yaw = Math.atan2(L.ux, L.uz);
      const pole = new THREE.CylinderGeometry(w0 * 0.34, w0 * 0.55, h, 6).translate(0, h / 2, 0); const arm = new THREE.BoxGeometry(L.lat * 2 + 2.6, 0.45, 0.9).translate(0, h - 0.1, 0); const sh = [-1, 1].map(s => new THREE.BoxGeometry(0.5, 0.7, 1.6).translate(s * L.lat, h + 0.3, 0)); const base = new THREE.BoxGeometry(w0 * 1.6, 0.8, w0 * 1.6).translate(0, 0.2, 0);
      for (const [g, c] of [[pole, 0x66788a], [arm, 0x4d5b6a], [sh[0], 0x2f3a46], [sh[1], 0x2f3a46], [base, 0x7c858c]]) { const q = part(g, c); q.rotateY(yaw); q.translate(x, gy, z); tp.push(q); } } }
    const uu = [], NA = 12; for (let k = 0; k <= NA; k++) uu.push(L.turnQ * k / NA); for (let k = 1; k < 120; k++) uu.push(L.turnQ + (L.len - 2 * L.turnQ) * k / 120); for (let k = 0; k <= NA; k++) uu.push(L.len - L.turnQ + L.turnQ * k / NA);
    for (const dn of [0, 1]) { let prev = null; for (const u of uu) { L.at(dn ? 2 * L.len - u : u, P2); if (prev) seg(prev[0], prev[1], prev[2], P2.x, P2.y, P2.z, 0.1); prev = [P2.x, P2.y, P2.z]; } }
  }
  const tm = new THREE.Mesh(mergeGeometries(tp), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); tm.frustumCulled = false; tm.castShadow = true; group.add(tm);
  const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x2b3440 }), cableM.length); cableM.forEach((m, i) => cm.setMatrixAt(i, m)); cm.frustumCulled = false; group.add(cm);

  // ---- carriers: gondola cabins and chairs (instanced; per-instance colour on the body)
  const cabin = () => { const parts = [part(new THREE.BoxGeometry(0.16, 1.5, 0.16).translate(0, -0.75, 0), 0x2f3a46), part(new THREE.CylinderGeometry(1.15, 1.35, 0.5, 6).translate(0, -1.7, 0), 0xffffff), part(new THREE.CylinderGeometry(1.35, 1.35, 1.15, 6).translate(0, -2.5, 0), 0xffffff), part(new THREE.CylinderGeometry(1.1, 1.35, 0.4, 6).translate(0, -3.3, 0), 0xffffff)]; return mergeGeometries(parts); };
  const glass = () => mergeGeometries([part(new THREE.CylinderGeometry(1.42, 1.42, 0.62, 6).translate(0, -2.45, 0), 0x2c4258)]);
  const chair = () => { const k = []; k.push(part(new THREE.BoxGeometry(0.1, 1.9, 0.1).translate(0, -0.95, 0), 0x2f3a46)); k.push(part(new THREE.BoxGeometry(3.3, 0.18, 0.9).translate(0, -2.0, 0.1), 0xffffff)); k.push(part(new THREE.BoxGeometry(3.3, 0.7, 0.12).translate(0, -1.6, -0.35), 0xffffff)); k.push(part(new THREE.BoxGeometry(0.08, 0.1, 1.2).translate(-1.7, -1.3, 0.2), 0x2f3a46)); k.push(part(new THREE.BoxGeometry(0.08, 0.1, 1.2).translate(1.7, -1.3, 0.2), 0x2f3a46)); return mergeGeometries(k); };
  const CABCOL = [0xd2483a, 0x2f7ec2, 0xe8b23a, 0x3a9a6a, 0xd2483a, 0xe8e2d6];
  const dummy = new THREE.Object3D(), tmpc = new THREE.Color(), P = {};
  for (const L of Object.values(lifts)) { const n = L.carriers.length, isG = L.type === 'gondola', body = new THREE.InstancedMesh(isG ? cabin() : chair(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), n); body.frustumCulled = false; body.castShadow = true; group.add(body);
    let gl = null; if (isG) { gl = new THREE.InstancedMesh(glass(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), n); gl.frustumCulled = false; group.add(gl); }
    L.carriers.forEach((c, i) => { tmpc.set(CABCOL[(i + L.id.length) % CABCOL.length]); body.setColorAt(i, tmpc); }); body.instanceColor.needsUpdate = true; L.body = body; L.glass = gl;
    L.draw = () => { for (let i = 0; i < n; i++) { const c = L.carriers[i]; L.at(c.u, P); dummy.position.set(P.x, P.y, P.z); dummy.rotation.set(0, Math.atan2(P.hx, P.hz) + (isG ? 0 : 0), 0); const sw = Math.sin(c.u * 0.07 + i) * 0.015; dummy.rotation.z = sw; dummy.updateMatrix(); body.setMatrixAt(i, dummy.matrix); if (gl) gl.setMatrixAt(i, dummy.matrix); c.x = P.x; c.y = P.y - (isG ? 2.4 : 2.0); c.z = P.z; c.hx = P.hx; c.hz = P.hz; } body.instanceMatrix.needsUpdate = true; if (gl) gl.instanceMatrix.needsUpdate = true; };
    L.draw(); }

  // ---- carpet lift (tubing): a belt with moving stripes
  { const c = LAYOUT.carpet, A = c.bottom, B = c.top, dx = B[0] - A[0], dz = B[1] - A[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, nx = -uz, nz = ux, N = 24, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const s = len * i / N; for (const sd of [-1, 1]) { const x = A[0] + ux * s + nx * 1.1 * sd, z = A[1] + uz * s + nz * 1.1 * sd; pos.push(x, T.Hs(x, z) + 0.3, z); uv.push(sd < 0 ? 0 : 1, i * 0.8); } } for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const cv = document.createElement('canvas'); cv.width = 8; cv.height = 16; const cg = cv.getContext('2d'); cg.fillStyle = '#2f3a46'; cg.fillRect(0, 0, 8, 16); cg.fillStyle = '#556677'; cg.fillRect(0, 0, 8, 3); const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); group.add(mesh);
    const rails = []; for (const sd of [-1, 1]) for (let i = 0; i < 12; i++) { const s = len * (i + 0.5) / 12, x = A[0] + ux * s + nx * 1.5 * sd, z = A[1] + uz * s + nz * 1.5 * sd; rails.push(part(new THREE.BoxGeometry(0.15, 0.7, 0.15).translate(x, T.Hs(x, z) + 0.35, z), 0xc0603f)); }
    group.add(new THREE.Mesh(mergeGeometries(rails), new THREE.MeshLambertMaterial({ vertexColors: true })));
    out.carpet = { A, B, len, ux, uz, speed: 1.6, tex, at: s => ({ x: A[0] + ux * s, z: A[1] + uz * s, y: T.Hs(A[0] + ux * s, A[1] + uz * s) + 0.35 }) }; }
  out.update = (dt, time) => { for (const L of Object.values(lifts)) { L.update(dt); L.draw(); } if (out.carpet) out.carpet.tex.offset.y = -time * out.carpet.speed * 0.0; };
  return out;
}
