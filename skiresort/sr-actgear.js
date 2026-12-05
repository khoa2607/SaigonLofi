// Ski Resort M3.12: the gear of the outdoor activities, drawn in the rider's own base frame (sr-chars.js poseBase) so it follows the rider on slopes, in turns and on the water:
//   * a mountain bike: frame with fork, handlebar and saddle; two wheels that turn with the distance travelled; a crank with two pedals that turns with the pedalling;
//   * a stand-up paddle board with a single-bladed paddle; a kayak with a double-bladed paddle;
//   * a fishing rod, its line, the float, a ripple where the float lands or dips, and the catch.
// One InstancedMesh per kind of part (shared by every rider); a mesh with no instance is hidden, so it costs no draw call. Render-only: it reads agent.anim (sr-actanim.js).
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { poseBase, POSE, VARIANTS, VARIANT_KEYS, CHAR_SCALE } from './sr-chars.js';
import { BIKE, SUP, KAYAK, FISH } from './sr-actanim.js';
import { WATER_Y } from './sr-terrain.js';

const col = h => new THREE.Color(h), ni = g => (g.index ? g.toNonIndexed() : g);
function paint(g, c) { const q = ni(g); q.deleteAttribute('uv'); const a = new Float32Array(q.attributes.position.count * 3), cc = col(c); for (let i = 0; i < a.length; i += 3) { a[i] = cc.r; a[i + 1] = cc.g; a[i + 2] = cc.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; }
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
// a strut between two points (a box of the given section)
function strut(a, b, t, c) { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length(); const g = new THREE.BoxGeometry(t, t, l); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.normalize()); g.applyQuaternion(q); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return paint(g, c); }
const merge = gs => mergeGeometries(gs);
const FR = 0xffffff, DK = 0x2a2d31, MT = 0x8d939a, WOOD = 0xc89b63;

// ---- geometry
function bikeFrame() {
  const B = BIKE, bb = [0, B.BBY, B.BBZ], seat = [0, B.SEAT[0], B.SEAT[1]], head = [0, B.HEAD[0], B.HEAD[1]], headL = [0, B.HEAD[0] - 0.13, B.HEAD[1] + 0.02], rax = [0, B.AXY, B.RAX], fax = [0, B.AXY, B.FAX];
  const stay = [0, B.AXY + 0.02, B.RAX + 0.02];
  return merge([strut(bb, head, 0.045, FR), strut(seat, head, 0.034, FR), strut(bb, seat, 0.04, FR), strut(bb, stay, 0.03, FR), strut(seat, rax, 0.024, FR),
    strut(headL, fax, 0.03, MT), strut([0, B.HEAD[0] - 0.02, B.HEAD[1] - 0.01], [0, B.BAR[0], B.BAR[1] - 0.04], 0.03, DK), box(B.GRIP_X * 2 + 0.06, 0.03, 0.03, 0, B.BAR[0], B.BAR[1], DK),
    box(0.06, 0.04, 0.06, B.GRIP_X + 0.03, B.BAR[0], B.BAR[1], 0x111315), box(0.06, 0.04, 0.06, -B.GRIP_X - 0.03, B.BAR[0], B.BAR[1], 0x111315),
    box(0.14, 0.04, 0.26, 0, B.SEAT[0] + 0.015, B.SEAT[1] - 0.02, 0x15171a), box(0.03, 0.03, 0.08, 0, B.SEAT[0] - 0.03, B.SEAT[1], MT), box(0.08, 0.14, 0.07, 0, B.AXY + 0.04, B.RAX + 0.04, 0xc7ccd1)]);
}
function bikeWheel() {
  const B = BIKE, t = new THREE.TorusGeometry(B.RW, B.TUBE, 5, 14).rotateY(Math.PI / 2), g = [paint(t, 0x1b1d20)];
  for (let k = 0; k < 3; k++) { const s = new THREE.BoxGeometry(0.012, B.RW * 2 - 0.02, 0.012).rotateX(k * Math.PI / 3); g.push(paint(s, 0xb9bec4)); }
  g.push(paint(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 6).rotateZ(Math.PI / 2), 0x6c7178)); return merge(g);
}
function bikeCrank() { const B = BIKE; return merge([box(0.025, 0.03, B.CR * 1.1, -0.1, 0, B.CR * 0.5, MT), box(0.025, 0.03, B.CR * 1.1, 0.1, 0, -B.CR * 0.5, MT), paint(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6).rotateZ(Math.PI / 2), 0x6c7178)]); }
const bikePedal = () => box(0.08, 0.022, 0.11, 0, 0, 0, 0x16181b);
function boardGeo() {   // a rounded stand-up board, 1.9 long and 0.62 wide, deck at y = 0
  const sh = new THREE.Shape(); const L = 0.95, W = 0.31; sh.moveTo(0, -L); sh.bezierCurveTo(W * 1.1, -L * 0.8, W * 1.05, L * 0.45, 0, L); sh.bezierCurveTo(-W * 1.05, L * 0.45, -W * 1.1, -L * 0.8, 0, -L);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0); g.scale(1, 1, 1);   // shape (x, y) -> (x, z); extrusion up from y 0 .. 0.08
  g.translate(0, -0.085, 0); g.rotateY(0);
  const stripe = box(0.1, 0.006, 1.2, 0, 0.0, 0.0, 0xf3efe6); return merge([paint(g, FR), paint(stripe.clone(), 0xe9e4d8)]);
}
function paddleGeo() {   // a single-bladed paddle along +z from the grip (0) to the blade end (SUP.LEN)
  const L = SUP.LEN; return merge([paint(new THREE.CylinderGeometry(0.024, 0.024, L - 0.3, 5).rotateX(Math.PI / 2).translate(0, 0, (L - 0.3) / 2), 0xf4f1ea), box(0.09, 0.035, 0.035, 0, 0, 0, 0x2a2d31), box(0.22, 0.026, 0.44, 0, 0, L - 0.2, 0xe8704a)]);
}
function paddle2Geo() { const L = KAYAK.LEN / 2; return merge([paint(new THREE.CylinderGeometry(0.015, 0.015, L * 2 - 0.4, 5).rotateZ(Math.PI / 2), 0x3b3f45), box(0.32, 0.016, 0.16, L - 0.18, 0, 0, 0xe8704a), box(0.32, 0.016, 0.16, -(L - 0.18), 0.0, 0, 0xe8704a)]); }
function hullGeo() {   // a sit-on-top kayak: a lofted hull 3.2 long, 0.7 wide, the deck at y = 0 (the rider's seat), the ends turned up
  const NS = 14, NR = 7, pos = [], col3 = [], idx = [], Lh = 1.6, c1 = col(0xffffff), c2 = col(0xd9dde0);
  const ring = (s) => { const t = s / NS * 2 - 1, z = t * Lh, w = 0.36 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.4)), 0.55) + 0.015, up = 0.14 * Math.pow(Math.abs(t), 3); const r = []; for (let k = 0; k < NR; k++) { const a = -Math.PI / 2 + k / (NR - 1) * Math.PI; r.push([w * Math.sin(a), -0.02 - 0.25 * Math.cos(a) * (1 - 0.35 * Math.pow(Math.abs(t), 2)) + up, z]); } return r; };
  const rs = []; for (let s = 0; s <= NS; s++) rs.push(ring(s));
  const P = (v, c) => { pos.push(v[0], v[1], v[2]); col3.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  for (let s = 0; s < NS; s++) for (let k = 0; k < NR - 1; k++) { const a = rs[s][k], b = rs[s][k + 1], c = rs[s + 1][k], d = rs[s + 1][k + 1], cc = k % 2 ? c1 : c2; const i = P(a, cc), j = P(b, cc), l = P(c, cc), m = P(d, cc); idx.push(i, l, j, j, l, m); }
  for (let s = 0; s < NS; s++) { const a = rs[s][0], b = rs[s][NR - 1], c = rs[s + 1][0], d = rs[s + 1][NR - 1], cc = col(0xcfd4d8); const i = P(a, cc), j = P(b, cc), l = P(c, cc), m = P(d, cc); idx.push(i, j, l, j, m, l); }       // the deck
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col3, 3)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals();
  const seat = box(0.34, 0.05, 0.3, 0, 0.0, -0.02, 0x2a2d31), pegs = merge([box(0.1, 0.03, 0.06, 0.12, 0.03, 0.36, DK), box(0.1, 0.03, 0.06, -0.12, 0.03, 0.36, DK)]);
  return merge([q, seat, pegs]);
}
function rodGeo() {   // along +z from the butt (0) to the tip (FISH.LEN)
  const L = FISH.LEN; return merge([paint(new THREE.CylinderGeometry(0.006, 0.016, L, 5).rotateX(-Math.PI / 2).translate(0, 0, L / 2), 0x2a2420), box(0.035, 0.035, 0.34, 0, 0, 0.17, 0x6b4a2b), box(0.05, 0.07, 0.07, 0, -0.06, 0.4, 0xb9bec4)]);
}
const lineGeo = () => paint(new THREE.BoxGeometry(0.006, 0.006, 1).translate(0, 0, 0.5), 0xf2f0ea);
function floatGeo() { return merge([paint(new THREE.SphereGeometry(0.055, 6, 4).translate(0, 0.02, 0), 0xe04632), paint(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 4).translate(0, 0.1, 0), 0xf4f4f4)]); }
function fishGeo() { return merge([paint(new THREE.SphereGeometry(0.12, 6, 4).scale(2.0, 0.8, 0.8).rotateY(Math.PI / 2).translate(0, -0.1, 0), 0xc9d4da), paint(new THREE.ConeGeometry(0.07, 0.14, 4).rotateX(-Math.PI / 2).translate(0, -0.1, -0.31), 0xe8a24a)]); }

export function buildActGear(group, cap) {
  const G = {}, mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const mk = (geo, n, o = {}) => { const m = new THREE.InstancedMesh(geo, o.mat || mat, n); m.frustumCulled = false; m.count = 0; m.visible = false; m.castShadow = !o.mat; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); group.add(m); m.userData.n = 0; return m; };
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
  const M = { frame: mk(bikeFrame(), cap), wheel: mk(bikeWheel(), cap * 2), crank: mk(bikeCrank(), cap), pedal: mk(bikePedal(), cap * 2), board: mk(boardGeo(), cap), paddle: mk(paddleGeo(), cap), hull: mk(hullGeo(), cap), paddle2: mk(paddle2Geo(), cap),
    rod: mk(rodGeo(), cap), line: mk(lineGeo(), cap), float: mk(floatGeo(), cap), fish: mk(fishGeo(), cap), ripple: mk(new THREE.RingGeometry(0.78, 1, 18).rotateX(-Math.PI / 2), cap * 3, { mat: rippleMat }) };
  G.meshes = M; const B = new THREE.Matrix4(), T = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
  const C = new THREE.Color(), WATER = new THREE.Color(0x4a9bc4), UP = new THREE.Vector3(0, 1, 0);
  const put = (key, base, local, color) => { const m = M[key], i = m.userData.n++; L.multiplyMatrices(base, local); m.setMatrixAt(i, L); if (color !== undefined) m.setColorAt(i, color); };
  const loc = (x, y, z, rx = 0, ry = 0, rz = 0) => { E.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(E); return T.compose(V.set(x, y, z), Q, S1); };
  // a matrix that puts +z along the direction (dx, dy, dz) from the point p
  const aim = (px, py, pz, dx, dy, dz, sz = 1) => { Z.set(dx, dy, dz).normalize(); X.crossVectors(UP, Z); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); L.makeBasis(X, Y, Z); Q.setFromRotationMatrix(L); return T.compose(V.set(px, py, pz), Q, V2.set(1, 1, sz)); };
  const tint = ag => C.set(VARIANTS[VARIANT_KEYS[ag.look]].body[1]);
  const ripple = (x, z, u, o = 1) => { const m = M.ripple, i = m.userData.n++; if (i >= m.instanceMatrix.count) { m.userData.n--; return; } const s = 0.15 + 1.1 * u * o; T.compose(V.set(x, WATER_Y + 0.045, z), Q.identity(), V2.set(s, 1, s)); m.setMatrixAt(i, T); C.setRGB(1, 1, 1).lerp(WATER, u); m.setColorAt(i, C); };
  G.begin = () => { for (const k in M) M[k].userData.n = 0; };
  G.end = () => { for (const k in M) { const m = M[k], n = m.userData.n; m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } };
  const tipW = new THREE.Vector3(), SC = new THREE.Vector3(), HP = [new THREE.Vector3(), new THREE.Vector3()], DR = new THREE.Vector3();
  // a matrix with its local axis `along` ('z' or 'x') along the direction d, at position p, scaled by s; the other axes follow world up
  const along = (p, d, s, ax) => { Z.copy(d).normalize(); if (ax === 'z') { X.crossVectors(UP, Z); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); L.makeBasis(X, Y, Z); } else { Y.copy(UP).addScaledVector(Z, -UP.dot(Z)); if (Y.lengthSq() < 1e-8) Y.set(0, 0, 1); Y.normalize(); X.crossVectors(Z, Y); L.makeBasis(Z, Y, X); } Q.setFromRotationMatrix(L); return T.compose(p, Q, SC.set(s, s, s)); };
  G.add = (ag, P) => {
    const A = ag.anim, mode = ag.mode; if (mode !== 'bike' && mode !== 'water' && mode !== 'fish') return;
    poseBase(P, B); const sc = (P.scale || 1) * CHAR_SCALE;
    if (mode === 'bike') {
      const K = A.bk, c = BIKE; tint(ag); put('frame', B, T.identity(), C);
      C.set(0xffffff); put('wheel', B, loc(0, c.AXY, c.RAX, K.wr), C); put('wheel', B, loc(0, c.AXY, c.FAX, K.wr), C);
      put('crank', B, loc(0, c.BBY, c.BBZ, K.ph), C); put('pedal', B, loc(-c.PEDAL_X, K.pedal[1], K.pedal[0]), C); put('pedal', B, loc(c.PEDAL_X, K.pedal[3], K.pedal[2]), C);
    } else if (mode === 'water' && ag.pose === 'sup') {
      // the paddle runs through both hands as they actually landed: the grip end at the far hand, the blade SUP.LEN along the line
      const D = A.pd, top = D.side > 0 ? 0 : 1; HP[0].setFromMatrixPosition(POSE.hand[top]); HP[1].setFromMatrixPosition(POSE.hand[1 - top]); DR.copy(HP[1]).sub(HP[0]);
      tint(ag); put('board', B, T.identity(), C); C.set(0xffffff); const m = M.paddle, i = m.userData.n++; m.setMatrixAt(i, along(HP[0].addScaledVector(DR.normalize(), -0.12 * sc), DR, sc, 'z')); m.setColorAt(i, C);
      water(ag, 0.9);
    } else if (mode === 'water') {
      // the double paddle: centred between the hands, along the line through them
      HP[0].setFromMatrixPosition(POSE.hand[0]); HP[1].setFromMatrixPosition(POSE.hand[1]); DR.copy(HP[1]).sub(HP[0]); V.copy(HP[0]).add(HP[1]).multiplyScalar(0.5);
      tint(ag); put('hull', B, T.identity(), C); C.set(0xffffff); const m = M.paddle2, i = m.userData.n++; m.setMatrixAt(i, along(V, DR, sc, 'x')); m.setColorAt(i, C);
      water(ag, 1.25);
    } else if (mode === 'fish') {
      const F = A.fh; HP[0].setFromMatrixPosition(POSE.hand[0]);
      // rod direction (root frame): forward and up by alpha, a little inwards; the butt sits behind the hand that holds it
      DR.set(0.1, Math.sin(F.alpha), Math.cos(F.alpha)).normalize().transformDirection(B); V.copy(HP[0]).addScaledVector(DR, -FISH.BUTT * sc);
      C.set(0xffffff); { const m = M.rod, i = m.userData.n++; m.setMatrixAt(i, along(V, DR, sc, 'z')); m.setColorAt(i, C); }
      tipW.copy(V).addScaledVector(DR, FISH.LEN * sc);
      // the float: out on the water along the spot's facing (a little to one side per person); in the air it follows an arc, reeled in it comes back along the line
      const sp = ag.spot, fa = (sp ? sp.face : ag.yaw) + ((ag.id * 37) % 11 - 5) * 0.035, d = F.dist, fx = (sp ? sp.x : ag.x) + Math.sin(fa) * d, fz = (sp ? sp.z : ag.z) + Math.cos(fa) * d, fy = WATER_Y + 0.02 + (F.cast ? 1.6 * Math.sin(Math.PI * clampU(d / (sp ? sp.cast : 6))) : 0) - F.dip;
      const ddx = fx - tipW.x, ddy = fy - tipW.y, ddz = fz - tipW.z, ln = Math.hypot(ddx, ddy, ddz);
      if (F.dist > 0.2) { const m = M.line, i = m.userData.n++; m.setMatrixAt(i, aim(tipW.x, tipW.y, tipW.z, ddx, ddy, ddz, ln)); m.setColorAt(i, C);
        const f = M.float, j = f.userData.n++; T.compose(V.set(fx, fy, fz), Q.identity(), S1); f.setMatrixAt(j, T); f.setColorAt(j, C); }
      if (F.fish) { const m = M.fish, i = m.userData.n++, hang = F.hold > 0.05; if (hang) T.compose(V.set(tipW.x, tipW.y - 0.35, tipW.z), Q.setFromAxisAngle(UP, ag.yaw + Math.PI / 2 + Math.sin(ag.fishT * 6) * 0.3), S1); else T.compose(V.set(fx, fy, fz), Q.setFromAxisAngle(UP, ag.yaw + Math.sin(ag.fishT * 9) * 0.6), S1); m.setMatrixAt(i, T); m.setColorAt(i, C);
        if (hang) { const m2 = M.line, k = m2.userData.n++; m2.setMatrixAt(k, aim(tipW.x, tipW.y, tipW.z, 0, -0.3, 0, 0.3)); m2.setColorAt(k, C); } }
      if (F.rip >= 0 && F.rip < 1.6) ripple(fx, fz, F.rip / 1.6, 0.9);
    }
  };
  const clampU = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  // ripples around a craft: two rings spreading and fading in turn
  function water(ag, size) { const u0 = ((ag.phase || 0) * 0.55 + ag.id * 0.31) % 1; for (let k = 0; k < 2; k++) { const u = (u0 + k * 0.5) % 1; ripple(ag.x, ag.z, u, size * (k ? 1.6 : 1.3)); } }
  // upload every part to the GPU once, at start: a part that is first drawn much later (a rare catch, a float) would otherwise create a geometry in the middle of play
  G.warm = (renderer, scene, cam) => { const keep = []; for (const k in M) { const m = M[k]; keep.push([m, m.count, m.visible]); m.count = 1; m.visible = true; } renderer.render(scene, cam); for (const [m, c, v] of keep) { m.count = c; m.visible = v; } };
  return G;
}
