// Ski Resort: the plush character kit. Round, toy-like winter mascots (docs/skiresort/references/npc-character-style-reference.png).
// The approved base design is the Snow Explorer; every other character is the same body with different parts, palette and accessories.
//
// Every part is one shared geometry whose vertices carry a colour ZONE (0..3 = one of the instance's palette colours, 4 = baked colour such
// as skin, eyes, cheeks, zipper). One shared plush material turns zone + per-instance palette into colour, softens the light, adds a fuzz
// sheen at the silhouette and fine fleece clumps up close. Each part is one InstancedMesh for all characters that wear it (its instance
// count = its holders, so absent parts cost nothing). Two levels of detail share the same shapes: 'near' (~3k triangles) and 'far' (~700).
// The rig is articulated (hip, shoulders, knees, per-foot skis, board) for skiing, snowboarding, walking, sitting, jumping and grinding.
//
// Character frame: metres, y up, the face looks along +z, the character's left is +x, origin on the ground between the feet.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

const col = h => new THREE.Color(h);
// prepare a primitive for merging: non-indexed, no uv, zone + baked colour attributes
function Z(g, zone, baked = 0xffffff) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const n = g.attributes.position.count, z = new Float32Array(n).fill(zone), c = new Float32Array(n * 3), cc = col(baked);
  for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; }
  g.setAttribute('zone', new THREE.BufferAttribute(z, 1)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const ell = (rx, ry, rz, ws, hs) => new THREE.SphereGeometry(1, ws, hs).scale(rx, ry, rz);
const merge = list => mergeGeometries(list.filter(Boolean));

// ---- detail levels: same shapes, different segment counts
const DETAIL = {
  near: { lathe: 16, rows: 13, face: [12, 7], frame: 22, tube: 3, big: [10, 6], mid: [8, 5], small: [6, 3], ring: [4, 16], cap: [1, 8], limbCap: [1, 7], limbSph: [7, 4], pack: [8, 5], ico: 1, details: true },
  far: { lathe: 8, rows: 8, face: [6, 4], frame: 0, tube: 3, big: [6, 4], mid: [5, 3], small: [4, 2], ring: [3, 8], cap: [1, 5], limbCap: [1, 4], limbSph: [4, 2], pack: [5, 3], ico: 0, details: false },
};

// ---- the bean: an inflated oval body (lower ellipse) blended into the head (upper ellipse); no neck, no straight sides, round bottom
const BODY_E = { cy: 0.7, rx: 0.53, ry: 0.45 }, HEAD_E = { cy: 1.1, rx: 0.44, ry: 0.42 };
const ellR = (E, y) => { const t = (y - E.cy) / E.ry; return t <= -1 || t >= 1 ? 0 : E.rx * Math.sqrt(1 - t * t); };
const smaxR = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (a - b) / k)); return b + (a - b) * h + k * h * (1 - h); };
const BEAN_Y0 = BODY_E.cy - BODY_E.ry, BEAN_Y1 = HEAD_E.cy + HEAD_E.ry;
export const beanR = y => y <= BEAN_Y0 || y >= BEAN_Y1 ? 0 : smaxR(ellR(BODY_E, y), ellR(HEAD_E, y), 0.09);
const DEPTH = 0.9;                                                       // front-back squash of the bean
const COLLAR_Y = 0.84, FACE_Y = 1.07, FACE_RX = 0.33, FACE_RY = 0.245, HAT_Y = 1.24;
const frontZ = (y, x = 0) => { const r = beanR(y); return Math.sqrt(Math.max(0, r * r - x * x)) * DEPTH; };
const FZ = frontZ(FACE_Y) - 0.075, FD = 0.11;                            // face ellipsoid centre depth and thickness
const onFace = (x, y) => FZ + FD * Math.sqrt(Math.max(0, 1 - (x / FACE_RX) ** 2 - ((y - FACE_Y) / FACE_RY) ** 2));
export const RIG = { HIP_Y: 0.4, SHOULDER: [0.44, 0.74, 0.02], LEG_X: 0.17, THIGH: 0.17, SHIN: 0.225 };   // SHIN = knee to sole
const HR = beanR(HAT_Y) + 0.035;                                         // hat radius at the brim

function beanGeo(D) {
  // a lathe split into the jacket (zone 0) below the collar and the head shell (zone 2: hood or hair) above it; rows spaced evenly in y
  const prof = (a, b, n) => { const P = []; for (let i = 0; i <= n; i++) { const y = a + (b - a) * i / n; P.push(new THREE.Vector2(i === 0 && a === BEAN_Y0 ? 0 : i === n && b === BEAN_Y1 ? 0 : beanR(y), y)); } return P; };
  const nl = Math.round(D.rows * 0.45), nu = D.rows - nl;
  const up = Z(new THREE.LatheGeometry(prof(COLLAR_Y, BEAN_Y1, nu), D.lathe).scale(1, 1, DEPTH), 2), P = up.attributes.position, zn = up.attributes.zone;
  // under the chin the shell is collar (jacket colour), not hood or hair: hair frames the face at the sides only
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (z > 0.1 && Math.abs(x) < FACE_RX + 0.04 && y < FACE_Y - 0.06) zn.setX(i, 0); }
  return [Z(new THREE.LatheGeometry(prof(BEAN_Y0, COLLAR_Y, nl), D.lathe).scale(1, 1, DEPTH), 0), up];
}
// a soft round piping that lies on the bean's front surface through (x, y) points (zipper, seams, face frame)
function surfTube(pts, r, zone, baked, closed, lift, D, segPer = 2) {
  const P3 = pts.map(([x, y]) => new THREE.Vector3(x, y, frontZ(y, x) + lift));
  return Z(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P3, closed), Math.max(6, Math.round(pts.length * segPer)), r, D.tube, closed), zone, baked);
}
// ---- the face: a peach window in the hood, rosy cheeks, a tiny smile (the eyes are their own part: open or happy)
function faceParts(D, bakeEyes) {
  const P = [Z(ell(FACE_RX, FACE_RY, FD, ...D.face).translate(0, FACE_Y, FZ), 4, 0xf8d5ba)];   // skin
  if (D.frame) { const arc = (a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.cos(a) * (FACE_RX + 0.015), FACE_Y + Math.sin(a) * (FACE_RY + 0.015)]; });
    P.push(surfTube(arc(-0.25, Math.PI + 0.25, 13), 0.026, 3, 0xffffff, false, 0.012, D, 1.25), surfTube(arc(Math.PI + 0.2, Math.PI * 2 - 0.2, 9), 0.026, 1, 0xffffff, false, 0.012, D, 1.25)); }   // face frame: upper arc (frame colour), lower arc (accent)
  if (D.details) for (const s of [-1, 1]) { const cx = s * 0.2, cy = FACE_Y - 0.06; P.push(Z(ell(0.07, 0.042, 0.02, ...D.small).translate(cx, cy, onFace(cx, cy) - 0.008), 4, 0xf4a6a2)); }   // cheeks
  if (D.details) P.push(Z(new THREE.TorusGeometry(0.034, 0.008, 3, 8, Math.PI).rotateZ(Math.PI).translate(0, FACE_Y - 0.035, onFace(0, FACE_Y - 0.035) + 0.002), 4, 0x3a2620));   // smile
  if (bakeEyes) for (const s of [-1, 1]) { const ex = s * 0.115, ey = FACE_Y + 0.02; P.push(Z(ell(0.05, 0.056, 0.03, 4, 3).translate(ex, ey, onFace(ex, ey) - 0.004), 4, 0x18181e)); }
  return P;
}
function eyesGeo(D, happy) {
  const P = [];
  for (const s of [-1, 1]) {
    const ex = s * 0.115, ey = FACE_Y + 0.02, z = onFace(ex, ey);
    if (happy) P.push(Z(new THREE.TorusGeometry(0.04, 0.011, 3, 8, Math.PI).translate(ex, ey - 0.012, z + 0.004), 4, 0x18181e));   // ^ ^ happy closed eyes
    else { P.push(Z(ell(0.046, 0.052, 0.025, ...D.mid).translate(ex, ey, z - 0.004), 4, 0x18181e)); P.push(Z(ell(0.015, 0.015, 0.01, ...D.small).translate(ex + 0.016, ey + 0.022, z + 0.018), 4, 0xffffff)); }
  }
  return merge(P).translate(0, -RIG.HIP_Y, 0);
}
// ---- the jacket: soft collar, zipper with teeth, trim piping, pocket seams
function jacketParts(D) {
  if (!D.details) return [];
  const P = [Z(new THREE.TorusGeometry(beanR(COLLAR_Y) - 0.03, 0.034, 3, D.ring[1] + 2).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, COLLAR_Y, 0), 0)];   // soft collar under the chin
  const ys = []; for (let y = 0.44; y <= COLLAR_Y - 0.03; y += 0.08) ys.push(y);
  P.push(surfTube(ys.map(y => [0, y]), 0.014, 4, 0xc9ccd2, false, 0.004, D));                                  // zipper
  for (const s of [-1, 1]) {
    P.push(surfTube([0.5, 0.62, COLLAR_Y - 0.06].map(y => [s * 0.075, y]), 0.013, 1, 0xffffff, false, 0.003, D));   // trim piping beside the zipper
    P.push(surfTube([[s * 0.22, 0.63], [s * 0.29, 0.6], [s * 0.36, 0.56]], 0.012, 1, 0xffffff, false, 0.003, D));  // pocket seam
  }
  return P;
}
const onChest = (x, y, lift = 0) => [x, y, frontZ(y, x) + lift, Math.atan2(x, frontZ(y, x) / DEPTH)];   // a point on the jacket and the yaw of its normal

// ---- the body (bean, face, jacket details); jacket: false gives a plain garment (shirt, swim top) for seasonal looks
export function bodyGeo(lod = 'near', jacket = true) { const D = DETAIL[lod]; return merge([...beanGeo(D), ...faceParts(D, lod === 'far'), ...(jacket ? jacketParts(D) : [])]).translate(0, -RIG.HIP_Y, 0); }
// shape helpers and measurements for parts built outside this file (seasonal preview parts)
export const SHAPE = { Z, ell, merge, frontZ, onFace, DETAIL, DEPTH, COLLAR_Y, FACE_Y, FACE_RX, FACE_RY, HAT_Y, HR, FZ };
// ---- the parts of one detail level
export function buildKit(lod = 'near') {
  const D = DETAIL[lod], H = -RIG.HIP_Y, K = {};
  K.body = bodyGeo(lod);
  if (lod === 'near') { K.eyes = eyesGeo(D, false); K.eyesHappy = eyesGeo(D, true); }
  // headwear: knit beanie (approved base), tall slouch beanie, rescue helmet, hood
  const dome = (r, hgt, ws, hs) => new THREE.SphereGeometry(1, ws, hs, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(r, hgt, r * DEPTH + 0.02);
  K.beanie = merge([Z(dome(HR, 0.4, D.lathe + 2, Math.max(3, D.big[1] - 2)).translate(0, HAT_Y, 0), 0),
    Z(new THREE.TorusGeometry(HR - 0.02, 0.05, D.ring[0], D.ring[1]).rotateX(Math.PI / 2).scale(1, 1, DEPTH + 0.03).translate(0, HAT_Y + 0.03, 0), 1)]).translate(0, H, 0);
  K.slouch = merge([Z(dome(HR + 0.01, 0.4, D.lathe + 2, Math.max(3, D.big[1] - 2)).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, -0.3)).translate(0, HAT_Y, -0.015), 0),   // slouches back
    Z(new THREE.TorusGeometry(HR - 0.015, 0.032, D.ring[0], D.ring[1]).rotateX(Math.PI / 2).scale(1, 1, DEPTH + 0.03).translate(0, HAT_Y + 0.02, 0), 1),
    D.details && Z(new THREE.TorusGeometry(HR - 0.025, 0.022, 3, D.ring[1]).rotateX(Math.PI / 2).scale(1, 1, DEPTH + 0.03).translate(0, HAT_Y + 0.085, -0.005), 1),
    Z(ell(0.045, 0.03, 0.045, ...D.small).translate(0, HAT_Y + 0.39, -0.13), 1)]).translate(0, H, 0);
  K.helmet = merge([Z(dome(HR + 0.045, 0.43, D.lathe + 2, Math.max(3, D.big[1] - 2)).translate(0, HAT_Y - 0.02, 0), 0),
    Z(new THREE.TorusGeometry(HR + 0.03, 0.03, D.ring[0], D.ring[1]).rotateX(Math.PI / 2).scale(1, 1, DEPTH + 0.05).translate(0, HAT_Y - 0.02, 0), 1),
    ...[-1, 1].map(s => Z(ell(0.07, 0.13, 0.13, ...D.mid).translate(s * (HR + 0.01), HAT_Y - 0.12, -0.02), 1))]).translate(0, H, 0);
  K.hood = merge([Z(dome(HR - 0.005, 0.37, D.lathe + 2, Math.max(3, D.big[1] - 2)).translate(0, HAT_Y - 0.01, -0.01), 0),
    Z(new THREE.TorusGeometry(HR - 0.02, 0.03, D.ring[0], D.ring[1]).rotateX(Math.PI / 2).scale(1, 1, DEPTH + 0.02).translate(0, HAT_Y - 0.01, -0.01), 1)]).translate(0, H, 0);
  K.pompom = Z(new THREE.IcosahedronGeometry(0.14, D.ico), 0).translate(0, HAT_Y + 0.47 + H, -0.02);
  K.goggles = merge([
    D.details && Z(new THREE.TorusGeometry(HR * 0.93, 0.026, 3, D.ring[1]).rotateX(Math.PI / 2 - 0.2).scale(1, 1, DEPTH + 0.06).translate(0, HAT_Y + 0.15, -0.01), 0),   // strap
    D.details && Z(new THREE.CapsuleGeometry(0.09, 0.38, D.cap[0], D.cap[1]).rotateZ(Math.PI / 2).scale(1, 1, 0.55).rotateX(-0.45).translate(0, HAT_Y + 0.16, HR * DEPTH - 0.01), 1),   // frame
    Z(new THREE.CapsuleGeometry(0.072, 0.35, D.cap[0], D.cap[1]).rotateZ(Math.PI / 2).scale(1, 1, 0.42).rotateX(-0.45).translate(0, HAT_Y + 0.165, HR * DEPTH + 0.025), 2),   // lens
    D.details && Z(new THREE.BoxGeometry(0.1, 0.022, 0.01).rotateZ(0.5).rotateX(-0.45).translate(0.12, HAT_Y + 0.19, HR * DEPTH + 0.05), 4, 0xe8f2ff)]).translate(0, H, 0);   // glint
  // hair (zone 0 hair, zone 1 ties): a fringe under the brim, plus braids, curls or a bun with short braids
  const fringe = () => Z(new THREE.SphereGeometry(1, D.mid[0] + 2, 3, 0, Math.PI * 2, 0, Math.PI * 0.45).scale(FACE_RX * 0.95, 0.16, 0.1).rotateX(0.35).translate(0, FACE_Y + FACE_RY - 0.08, FZ + 0.06), 0);
  const braid = (s, n) => { const P = []; for (let k = 0; k < n; k++) P.push(Z(ell(0.075 - k * 0.006, 0.085, 0.07, ...D.mid).translate(s * (0.45 + k * 0.004), 0.98 - k * 0.11, 0.08 - k * 0.012), 0)); P.push(Z(new THREE.TorusGeometry(0.042, 0.016, 3, 8).rotateX(Math.PI / 2).translate(s * (0.45 + n * 0.004), 0.98 - n * 0.11 + 0.065, 0.08 - n * 0.012), 1)); P.push(Z(ell(0.05, 0.06, 0.05, ...D.small).translate(s * (0.45 + n * 0.004), 0.98 - n * 0.11 + 0.015, 0.08 - n * 0.012), 0)); return P; };
  K.braids = merge([fringe(), ...braid(-1, 3), ...braid(1, 3)]).translate(0, H, 0);
  K.curls = merge([fringe(), ...[-1, 1].flatMap(s => [[0.44, 1.02, 0.02, 0.11], [0.5, 0.9, 0.0, 0.12], [0.6, 0.86, -0.03, 0.1], [0.68, 0.92, -0.04, 0.08], [0.42, 0.88, -0.14, 0.11]].map(([x, y, z, r]) => Z(ell(r, r * 0.95, r, ...D.mid).translate(s * x, y, z), 0)))]).translate(0, H, 0);
  K.bun = merge([fringe(), Z(ell(0.15, 0.14, 0.14, ...D.mid).translate(0.12, HAT_Y + 0.2, -0.33), 0), Z(new THREE.TorusGeometry(0.1, 0.025, 3, 10).rotateX(0.9).translate(0.12, HAT_Y + 0.13, -0.27), 1), ...braid(-1, 2), ...braid(1, 2)]).translate(0, H, 0);
  // over the ears: headphones (band + cups), fluffy earmuffs
  K.headphones = merge([Z(new THREE.TorusGeometry(0.56, 0.035, D.ring[0] - 1, D.ring[1], Math.PI).scale(1, 1.08, 1).translate(0, 1.07, -0.06), 0),
    ...[-1, 1].flatMap(s => [Z(new THREE.CylinderGeometry(0.13, 0.13, 0.1, D.ring[1]).rotateZ(Math.PI / 2).translate(s * 0.51, 1.05, -0.04), 0), Z(new THREE.CylinderGeometry(0.11, 0.11, 0.05, D.ring[1]).rotateZ(Math.PI / 2).translate(s * 0.45, 1.05, -0.04), 1)])]).translate(0, H, 0);
  K.earmuffs = merge([Z(new THREE.TorusGeometry(0.5, 0.022, 3, D.ring[1], Math.PI).translate(0, 1.07, -0.06), 1),
    ...[-1, 1].flatMap(s => [Z(ell(0.1, 0.15, 0.15, ...D.big).translate(s * 0.47, 1.05, -0.02), 0), D.details && Z(ell(0.07, 0.1, 0.1, ...D.small).translate(s * 0.53, 1.09, 0.02), 0)])]).translate(0, H, 0);
  // neck: a scarf with a hanging tail, a neck gaiter
  K.scarf = merge([Z(new THREE.TorusGeometry(beanR(COLLAR_Y) - 0.01, 0.075, D.ring[0], D.ring[1]).rotateX(Math.PI / 2).scale(1, 1, DEPTH + 0.02).translate(0, COLLAR_Y + 0.03, 0), 0),
    Z(new THREE.CapsuleGeometry(0.06, 0.2, D.cap[0], D.cap[1]).scale(1.2, 1, 0.55).rotateZ(0.12).translate(0.2, COLLAR_Y - 0.17, frontZ(COLLAR_Y - 0.17, 0.2) + 0.04), 0),
    D.details && Z(new THREE.BoxGeometry(0.13, 0.04, 0.05).rotateZ(0.12).translate(0.17, COLLAR_Y - 0.33, frontZ(COLLAR_Y - 0.33, 0.17) + 0.04), 1)]).translate(0, H, 0);
  K.gaiter = Z(new THREE.TorusGeometry(beanR(COLLAR_Y) - 0.005, 0.08, D.ring[0], D.ring[1]).rotateX(Math.PI / 2).scale(1, 1.15, DEPTH + 0.03).translate(0, COLLAR_Y + 0.01, 0), 0).translate(0, H, 0);
  if (lod === 'near') {
    // face and chest details (too small to matter at range)
    K.glasses = merge([...[-1, 1].flatMap(s => { const ex = s * 0.115, ey = FACE_Y + 0.02, z = onFace(ex, ey) + 0.03; return [Z(new THREE.TorusGeometry(0.068, 0.009, 3, 14).translate(ex, ey, z), 0), Z(new THREE.BoxGeometry(0.012, 0.012, 0.22).translate(s * 0.19, ey + 0.01, z - 0.11), 0)]; }),
      Z(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 4).rotateZ(Math.PI / 2).translate(0, FACE_Y + 0.03, onFace(0, FACE_Y + 0.03) + 0.035), 0)]).translate(0, H, 0);
    const [cx, cy, cz, cyaw] = onChest(0, 0.6, 0.07);
    K.camera = merge([Z(new THREE.BoxGeometry(0.21, 0.14, 0.09).translate(0, 0, 0), 0), Z(new THREE.BoxGeometry(0.07, 0.04, 0.06).translate(-0.05, 0.08, 0), 0), Z(new THREE.CylinderGeometry(0.052, 0.058, 0.08, 12).rotateX(Math.PI / 2).translate(0.01, 0, 0.08), 1),
      Z(new THREE.CircleGeometry(0.04, 10).translate(0.01, 0, 0.121), 4, 0x6a86b8)].map(g => g.rotateY(cyaw).translate(cx, cy, cz)).concat([
      Z(new THREE.TorusGeometry(0.22, 0.012, 3, 12, Math.PI).rotateZ(Math.PI).rotateX(-0.35).scale(1.4, 1.1, 1).translate(0, COLLAR_Y - 0.06, frontZ(COLLAR_Y - 0.06) - 0.04), 0)])).translate(0, H, 0);
    const badge = (x, y, sz) => { const [bx, by, bz, yaw] = onChest(x, y, 0.012); return [Z(new THREE.BoxGeometry(sz, sz * 0.32, 0.02).rotateY(yaw).translate(bx, by, bz), 0), Z(new THREE.BoxGeometry(sz * 0.32, sz, 0.02).rotateY(yaw).translate(bx, by, bz), 0)]; };
    K.cross = merge(badge(-0.24, 0.66, 0.15)).translate(0, H, 0);
    { const [rx, ry, rz, yaw] = onChest(0.24, 0.68, 0.04); K.radio = merge([Z(new THREE.BoxGeometry(0.09, 0.16, 0.06), 0), Z(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4).translate(0.025, 0.13, 0), 0), Z(new THREE.BoxGeometry(0.06, 0.03, 0.01).translate(0, 0.03, 0.032), 1)].map(g => g.rotateY(yaw).translate(rx, ry, rz))).translate(0, H, 0); }
    { const [hx, hy, hz, yaw] = onChest(-0.24, 0.66, 0.012); K.heart = merge([Z(ell(0.035, 0.035, 0.015, 8, 5).translate(-0.024, 0.012, 0), 0), Z(ell(0.035, 0.035, 0.015, 8, 5).translate(0.024, 0.012, 0), 0), Z(new THREE.ConeGeometry(0.048, 0.07, 4).rotateZ(Math.PI).scale(1, 1, 0.3).translate(0, -0.03, 0), 0)].map(g => g.rotateY(yaw).translate(hx, hy, hz))).translate(0, H, 0); }
  }
  // the puffy backpack
  const bz = -frontZ(0.75) - 0.06;
  K.backpack = (D.details ? merge([Z(ell(0.3, 0.33, 0.17, ...D.pack).translate(0, 0.76, bz), 0), Z(ell(0.2, 0.13, 0.08, ...D.limbSph).translate(0, 0.62, bz - 0.14), 1), Z(ell(0.26, 0.09, 0.15, ...D.limbSph).translate(0, 0.98, bz - 0.01), 1),
    ...[-1, 1].map(s => Z(new THREE.TorusGeometry(0.21, 0.03, 3, 6, Math.PI).rotateY(Math.PI / 2).scale(1, 1.25, 1.55).translate(s * 0.21, 0.82, -0.06), 0))]) : Z(ell(0.3, 0.33, 0.17, ...D.pack).translate(0, 0.76, bz), 0)).translate(0, H, 0);
  // limbs (pivots at the joint): padded arm with cuff and mitten, thigh, shin with boot
  K.arm = D.details ? merge([Z(ell(0.13, 0.13, 0.13, ...D.limbSph).translate(-0.06, -0.04, 0), 0), Z(new THREE.CapsuleGeometry(0.125, 0.12, ...D.limbCap).translate(0, -0.17, 0), 0),
    Z(new THREE.TorusGeometry(0.1, 0.035, 3, 8).rotateX(Math.PI / 2).translate(0, -0.29, 0), 1), Z(ell(0.115, 0.11, 0.105, ...D.limbSph).translate(0, -0.39, 0.01), 2), Z(ell(0.045, 0.06, 0.045, 4, 2).translate(0.07, -0.36, 0.06), 2)])
    : merge([Z(new THREE.CapsuleGeometry(0.13, 0.16, ...D.limbCap).translate(-0.02, -0.15, 0), 0), Z(ell(0.115, 0.11, 0.105, ...D.limbSph).translate(0, -0.37, 0.01), 2)]);
  K.thigh = Z(new THREE.CapsuleGeometry(0.13, 0.06, ...D.limbCap).translate(0, -0.1, 0), 0);
  K.shin = merge([Z(new THREE.CapsuleGeometry(0.12, 0.04, ...D.limbCap).translate(0, -0.06, 0), 0), Z(ell(0.135, 0.095, 0.18, ...D.limbSph).translate(0, -0.13, 0.035), 1)]);
  // equipment
  // a ski is two halves hinged at the boot (a real ski flexes over a crest or a dip, a rigid one floats on one and digs into the other). K.ski is one half, boot to tip; the
  // rear half (boot to tail) is the same mesh turned round and shortened to 0.76 in the instance matrix (REAR_FLIP), so the crowd keeps ONE ski mesh and one draw call
  K.ski = merge([Z(new THREE.BoxGeometry(0.11, 0.035, 0.83).translate(0, 0.018, 0.415), 0), Z(new THREE.BoxGeometry(0.11, 0.035, 0.16).rotateX(-0.45).translate(0, 0.05, 0.88), 0),
    D.details && Z(new THREE.BoxGeometry(0.03, 0.01, 0.32).rotateY(0.5).translate(0, 0.037, 0.45), 1), D.details && Z(new THREE.BoxGeometry(0.03, 0.01, 0.2).rotateY(-0.5).translate(0, 0.037, 0.26), 1), Z(new THREE.BoxGeometry(0.1, 0.05, 0.22).translate(0, 0.05, 0), 4, 0x2a2d33)]);
  K.board = merge([Z(new THREE.CapsuleGeometry(0.16, 1.16, D.cap[0] + 1, D.cap[1] + 4).rotateZ(Math.PI / 2).scale(1, 0.13, 1).translate(0, 0.025, 0), 0),
    D.details && Z(new THREE.BoxGeometry(0.34, 0.012, 0.04).rotateY(0.5).translate(-0.12, 0.048, 0), 1), D.details && Z(new THREE.BoxGeometry(0.22, 0.012, 0.04).rotateY(-0.5).translate(0.1, 0.048, 0.03), 1),
    ...[-1, 1].map(s => Z(new THREE.BoxGeometry(0.16, 0.06, 0.24).translate(s * 0.25, 0.06, 0), 4, 0x2a2d33))]);   // board along local x, bindings at +-0.25
  if (lod === 'near') K.pole = merge([Z(new THREE.CylinderGeometry(0.016, 0.016, 1.02, 5).translate(0, -0.51, 0), 0), Z(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6).translate(0, -0.04, 0), 1), Z(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 8).translate(0, -0.93, 0), 1)]);
  return K;
}
// which parts are paired (one instance per side) and where each attaches
const PAIRED = { arm: 1, thigh: 1, shin: 1, ski: 1, pole: 1 };
const LIMB = ['arm', 'thigh', 'shin'];

// ---- the plush material: zone -> palette colour; softer light; fuzz sheen; fleece clumps up close (approved look, unchanged)
export function plushMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float zone; attribute vec3 iC0; attribute vec3 iC1; attribute vec3 iC2; attribute vec3 iC3; varying vec3 vTone; varying vec3 vLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = zone < 0.5 ? iC0 : zone < 1.5 ? iC1 : zone < 2.5 ? iC2 : zone < 3.5 ? iC3 : vec3(1.0); vLoc = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vTone; varying vec3 vLoc;
float chH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float chN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(chH(i), chH(i + vec3(1,0,0)), f.x), mix(chH(i + vec3(0,1,0)), chH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(chH(i + vec3(0,0,1)), chH(i + vec3(1,0,1)), f.x), mix(chH(i + vec3(0,1,1)), chH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= vTone;
  { float d = length(vViewPosition), near = 1.0 - smoothstep(4.0, 16.0, d);
    float fl = chN(vLoc * 38.0) * 0.6 + chN(vLoc * 90.0) * 0.4;                         // soft fleece clumps, two scales
    diffuseColor.rgb *= 1.0 + (fl - 0.5) * 0.09 * near; }`)
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', `vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
  { // softer light: lift the shadow side towards the lit side (light wraps round a stuffed toy)
    vec3 lit = outgoingLight, flatL = diffuseColor.rgb * (reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.02)) + 0.55);
    outgoingLight = mix(lit, max(lit, flatL), 0.45);
    // fuzz: fibres catch light at grazing angles, a soft bright sheen along the silhouette
    float ndv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), rim = pow(1.0 - ndv, 1.8);
    outgoingLight += mix(diffuseColor.rgb, vec3(1.0), 0.35) * rim * 0.32; }`);
  };
  m.customProgramCacheKey = () => 'sr-plush';
  return m;
}

// ---- the ten characters. Each lists the parts it wears and their palettes ([zone0, zone1, zone2, zone3]); body/arm/thigh/shin are always worn.
// body: [jacket, accent piping & cuffs, head shell (hood or hair), face frame]; fit: per-part offset/scale (goggles over a helmet or a hood).
export const VARIANTS = {
  explorer: { name: 'Snow Explorer', gear: 'ski', eyes: 'eyes',
    body: [0xf1e3c8, 0xf08425, 0xf4e9d6, 0xf08425], beanie: [0xf6a65a, 0xf3e2c6], pompom: [0xf7b46b], goggles: [0x26262c, 0x3a3d44, 0x3f7ee0], backpack: [0x3a3d44, 0x50545c],
    arm: [0xf1e3c8, 0xf08425, 0x2a2a2e], thigh: [0xeadbc1], shin: [0xeadbc1, 0x3b3b42], ski: [0x3b6fc4, 0xf4f6f8], pole: [0x26262c, 0x3a3d44] },
  lavender: { name: 'Lavender Ski Girl', gear: 'ski', eyes: 'eyes',
    body: [0xb9a4e6, 0xf3ecf8, 0x7b4a2d, 0x7b4a2d], beanie: [0xe8e1f4, 0xf7f2fb], pompom: [0xf8dbe9], goggles: [0xece8f3, 0xdcd5ea, 0x9a6ad8], braids: [0x7b4a2d, 0xf29bb8],
    arm: [0xb9a4e6, 0xf3ecf8, 0xf6f1fa], thigh: [0xe7d2ec], shin: [0xe7d2ec, 0xcbb7dc], ski: [0xc6b0ee, 0xffffff], pole: [0xe879a8, 0xf6c3da] },
  boarder: { name: 'Blue Snowboarder', gear: 'board', eyes: 'eyes',
    body: [0x3f6fd2, 0x90b5ea, 0x6d97e0, 0xd2def3], beanie: [0x3f6fd2, 0x3561c0], pompom: [0xf4f7fb], goggles: [0x26262c, 0xeef1f5, 0x3f7ee0],
    arm: [0x3f6fd2, 0x90b5ea, 0x3f6fd2], thigh: [0x90b2e6], shin: [0x90b2e6, 0x37538f], board: [0xf2c330, 0xffffff] },
  musician: { name: 'Olive Mountain Musician', gear: 'none', eyes: 'eyesHappy',
    body: [0x707f3b, 0x56632c, 0xede4d0, 0xede4d0], slouch: [0x5f6d31, 0x4e5a27], headphones: [0xbdc1c8, 0x3a3d44], backpack: [0x2f3238, 0x45484f],
    arm: [0x707f3b, 0x56632c, 0x707f3b], thigh: [0x4d5726], shin: [0x4d5726, 0x6b5a48] },
  adventurer: { name: 'Yellow Winter Adventurer', gear: 'ski', eyes: 'eyes',
    body: [0xf2c53a, 0xf6e8c8, 0x7a4a2c, 0x7a4a2c], beanie: [0xf7f0dc, 0xf2d35a], pompom: [0xfaf5e8], goggles: [0xeff1f4, 0xe6eaf0, 0x3f7ee0], curls: [0x7a4a2c], scarf: [0xe8918e, 0xf2b6b3], backpack: [0xb4683a, 0x9a5630],
    arm: [0xf2c53a, 0xf6e8c8, 0x4a3a30], thigh: [0xf3ead6], shin: [0xf3ead6, 0x8a6a4c], ski: [0xf0b829, 0xffffff], pole: [0x2f3238, 0x45484f] },
  freestyle: { name: 'Purple Freestyle Rider', gear: 'board', eyes: 'eyes',
    body: [0x9b7bd9, 0x7d5fc0, 0x8b6dca, 0x7d5fc0], hood: [0x8b6dca, 0x7356b8], goggles: [0x2f3238, 0x8a8f99, 0x3c4152], gaiter: [0x2a2f4a], backpack: [0x2e3553, 0x3a4266],
    arm: [0x9b7bd9, 0x7d5fc0, 0x9b7bd9], thigh: [0x6f56b0], shin: [0x6f56b0, 0x3b3550], board: [0x34373f, 0xf4f4f4], fit: { goggles: { s: 0.985, dy: -0.025 } } },
  rescue: { name: 'Red Mountain Rescue', gear: 'ski', eyes: 'eyes',
    body: [0xd8473c, 0xa83229, 0x3a3236, 0x2a2a2e], helmet: [0xc93a30, 0x2f3238], goggles: [0x26262c, 0x3a3d44, 0x3f7ee0], cross: [0xffffff], radio: [0x26262c, 0x3a3d44], backpack: [0x3a3d44, 0x50545c],
    arm: [0xd8473c, 0xa83229, 0xd8473c], thigh: [0x8f3a2c], shin: [0x8f3a2c, 0x6a4a3a], ski: [0xd8473c, 0xffffff], pole: [0x26262c, 0x3a3d44], fit: { goggles: { s: 1.075, dy: -0.035 } } },
  photographer: { name: 'Cream Alpine Photographer', gear: 'none', eyes: 'eyes',
    body: [0xefe3c9, 0xd9c7a5, 0x7a4a2c, 0x7a4a2c], beanie: [0xf0e7d5, 0xe5d9c2], pompom: [0xf5efe3], glasses: [0x9a7440], braids: [0x7a4a2c, 0x7a4a2c], scarf: [0xe2d2b3, 0xd2bf9b], camera: [0x26262c, 0x3a3d44],
    arm: [0xefe3c9, 0xd9c7a5, 0xefe3c9], thigh: [0xd8c4a0], shin: [0xd8c4a0, 0x6b5240] },
  instructor: { name: 'Orange Happy Instructor', gear: 'ski', eyes: 'eyesHappy',
    body: [0xf2862e, 0xf6e8d0, 0xf2862e, 0xf9b46a], hood: [0xf2862e, 0xe0701f], goggles: [0xe0701f, 0xf08a2a, 0x3f8ee0], cross: [0xfbefe2], backpack: [0x3d6fc4, 0x2f5aa8],
    arm: [0xf2862e, 0xf6e8d0, 0xf2862e], thigh: [0xf3e6d0], shin: [0xf3e6d0, 0x6b5a48], ski: [0x3d6fc4, 0xffffff], pole: [0x2f3238, 0x45484f], fit: { goggles: { s: 0.985, dy: -0.025 } } },
  snowgirl: { name: 'Sky-blue Snow Girl', gear: 'none', eyes: 'eyes',
    body: [0x9dc8eb, 0xf4f7fb, 0x7a4a2c, 0x7a4a2c], beanie: [0xf6eff3, 0xf3d8e2], goggles: [0xf2c2d6, 0xf5e0ea, 0xc87ad8], earmuffs: [0xf5c6d4, 0xf6eff3], bun: [0x7a4a2c, 0xf29bb8], heart: [0xf28fb0], backpack: [0x9a6a4a, 0x7d5638],
    arm: [0x9dc8eb, 0xf4f7fb, 0x9dc8eb], thigh: [0xe8e0f1], shin: [0xe8e0f1, 0xbab1c9] },
};
export const VARIANT_KEYS = Object.keys(VARIANTS);

// ---- an instanced character set of one detail level. Parts get instance slots only for the characters that wear them.
export function buildCharacterSet(n, opts = {}) {
  const lod = opts.lod || 'near', kit = opts.kit || buildKit(lod), mat = opts.mat || plushMaterial();
  const S = { n, lod, kit, mat, mesh: {}, slot: {}, fit: {}, parts: [], who: new Array(n).fill(null), group: new THREE.Group() };
  S.rigid = Object.keys(kit).filter(p => p !== 'body' && !PAIRED[p] && p !== 'board');   // parts that move with the body (head, hair, accessories)
  for (const [p, g0] of Object.entries(kit)) {
    const cap = p === 'ski' ? n * 4 : PAIRED[p] ? n * 2 : n, g = g0.clone();
    for (let k = 0; k < 4; k++) g.setAttribute('iC' + k, new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3));
    const m = new THREE.InstancedMesh(g, mat, cap); m.count = 0; m.castShadow = !opts.noShadows; m.frustumCulled = false; S.mesh[p] = m; S.slot[p] = new Int32Array(n).fill(-1); S.group.add(m);
  }
  // give character i a look: claim slots in every part it wears, write their palettes, remember per-part fits (no allocation later)
  S.setVariant = (i, key) => {
    const V = VARIANTS[key]; S.who[i] = key;
    const parts = ['body', 'arm', 'thigh', 'shin', ...Object.keys(V).filter(k => S.mesh[k] && Array.isArray(V[k]) && !['body', 'arm', 'thigh', 'shin'].includes(k))];
    if (S.mesh[V.eyes]) parts.push(V.eyes);
    for (const p of parts) {
      const m = S.mesh[p]; if (!m || !V[p] && !LIMB.includes(p) && p !== V.eyes && p !== 'body') continue;
      const per = p === 'ski' ? 4 : PAIRED[p] ? 2 : 1; if (S.slot[p][i] < 0) { S.slot[p][i] = m.count / per; m.count += per; }
      const pal = V[p] || [0xffffff], s = S.slot[p][i], reps = p === 'ski' ? [s * 4, s * 4 + 1, s * 4 + 2, s * 4 + 3] : PAIRED[p] ? [s * 2, s * 2 + 1] : [s];
      for (let k = 0; k < 4; k++) { const a = m.geometry.attributes['iC' + k], c = col(pal[Math.min(k, pal.length - 1)]); for (const r of reps) a.setXYZ(r, c.r, c.g, c.b); a.needsUpdate = true; }
    }
    const f = V.fit || {}; for (const [p, o] of Object.entries(f)) { (S.fit[p] = S.fit[p] || {})[i] = new THREE.Matrix4().makeTranslation(0, (o.dy || 0) + (HAT_Y + 0.15 - RIG.HIP_Y) * (1 - o.s), 0).multiply(new THREE.Matrix4().makeScale(o.s, o.s, o.s)); }
  };
  return S;
}

// ---- pose core. P: { x, y, z, yaw, lean (roll into a turn), pitch (forward), twist (the upper body turns against the hips), crouch 0..1,
// arms [R, L] swing (+ = back, - = forward), armOut, legSpread, skiYaw, wedge, edge, sit, sitSki (skis stay on the boots while seated),
// gear ('ski' | 'board' | 'none'), poles, scale, boardHold (the board is carried in the left hand),
// nx, ny, nz + align: the unit terrain normal under the character and how far the body tilts with it (0 upright .. 1 square to the slope).
//   The soles, skis and board always follow the ground plane exactly; align only sets the body lean.
// hip + feet: an explicit hip height (model units) and sole targets [zR, yR, zL, yL] in the root frame (forward, height above the ground), solved
//   by two-bone leg IK so a stance foot can stay planted on the ground (also on a slope, and on skis or a board),
// hands: [xR, yR, zR, xL, yL, zL] hand targets in the root frame (NaN = free): each arm aims at its target, within the joint limits (it has no
//   elbow, so the hand lands where the ray from the shoulder meets the arm's length; POSE.handErr[side] reports the miss in metres) }.
// Index 0 is the character's right (-x), 1 its left (+x). computePose fills POSE; poseCharacter (preview sets) and the crowd renderer copy the
// matrices out. POSE.hand[side] is the grip frame of each hand (origin at the mitten, -y along the arm, +z in front of the palm): props
// (poles, camera, handlebars, tube handles, the carried board) attach to it and so follow the arm exactly. Allocation-free.
const tBase = new THREE.Matrix4(), tLoc = new THREE.Matrix4(), tM = new THREE.Matrix4();
const tQ = new THREE.Quaternion(), tE = new THREE.Euler(), tV = new THREE.Vector3(), tS = new THREE.Vector3(), tP = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const qBase = new THREE.Quaternion(), qFull = new THREE.Quaternion(), qTilt = new THREE.Quaternion(), qInv = new THREE.Quaternion(), qS = new THREE.Quaternion(), qBody = new THREE.Quaternion();
const vN = new THREE.Vector3(), vA = new THREE.Vector3(), vNL = new THREE.Vector3(), vL = new THREE.Vector3(), vT = new THREE.Vector3(), vSh = new THREE.Vector3(), vH = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
const QFIT = [new THREE.Quaternion(), new THREE.Quaternion()], FITTED = [false, false], qS0 = new THREE.Quaternion(), REAR_FLIP = new THREE.Matrix4().makeRotationY(Math.PI).multiply(new THREE.Matrix4().makeScale(1, 1, 0.67 / 0.88)), tRear = new THREE.Matrix4();   // rear half: z in [0, 0.88] -> [-0.67, 0] of the ski frame
const soleW = [new THREE.Vector3(), new THREE.Vector3()], FT = new Float64Array(4), DY = new Float64Array(2), DTH = new Float64Array(2), DTHB = new Float64Array(2);   // FT: sole targets (forward, height) of both legs
const local = (x, y, z, rx, ry, rz, out = tLoc) => { tE.set(rx, ry, rz, 'YXZ'); tQ.setFromEuler(tE); return out.compose(tV.set(x, y, z), tQ, ONE); };
const M4 = () => new THREE.Matrix4();
export const POSE = { body: M4(), arm: [M4(), M4()], hand: [M4(), M4()], thigh: [M4(), M4()], shin: [M4(), M4()], ski: [M4(), M4()], skiB: [M4(), M4()], pole: [M4(), M4()], board: M4(), handErr: new Float32Array(2), skiOn: false, poleOn: false, boardOn: false };
export const CHAR_SCALE = 1.08;                                          // same standing height as the previous NPCs (~1.97 m)
// joint limits (radians): the pose is clamped to these, whatever it is asked for
export const LIMIT = { twist: 0.9, pitch: [-1.6, 1.1], arm: [-3.0, 1.4], armOut: [-0.45, 1.2], thigh: [-0.7, 2.05], knee: [0, 2.45] };
export const GEAR = { POLE_LEN: 1.02, SKI_LIFT: 0.05, BOARD_LIFT: 0.06, HAND_Y: -0.39, HAND_Z: 0.01, ARM_REACH: 0.39 };   // boots rest on the bindings; the hand is 0.39 below the shoulder
// the sole sits 0.035 ahead of the shin axis: the IK treats knee -> sole as one bone of length SHIN_B at angle SHIN_BETA from the shin axis
const SOLE_Z = 0.035, SHIN_B = Math.hypot(RIG.SHIN, SOLE_Z), SHIN_BETA = Math.atan2(SOLE_Z, RIG.SHIN);
export const LEG_REACH = RIG.THIGH + SHIN_B;
const c1 = v => v < -1 ? -1 : v > 1 ? 1 : v, cl = (v, r0, r1) => v < r0 ? r0 : v > r1 ? r1 : v, IKO = [0, 0];
let gNX = 0, gNY = 1, gNZ = 0;                                           // the ground normal in the character's base frame (set per call)
const ground = (lx, lz) => -(gNX * lx + gNZ * lz) / gNY;                 // height of the ground plane under a point of the base frame
function legIK(dz, dy) {                                                 // leg root -> sole target (forward, up) => thigh swing th, knee bend kn
  const a = RIG.THIGH, b = SHIN_B, d = Math.min(Math.max(Math.hypot(dz, dy), b - a + 1e-4), a + b - 1e-5), phi = Math.atan2(dz, -dy);
  const al = Math.acos(c1((a * a + d * d - b * b) / (2 * a * d))), be = Math.acos(c1((b * b + d * d - a * a) / (2 * b * d)));
  IKO[0] = phi + al; IKO[1] = al + be + SHIN_BETA; return IKO;            // knee forward of the hip-sole line
}
const thighRoll = (F, roll, sd, spread) => (F ? 0 : roll * 0.6) + sd * spread * 0.4;     // the leg swings sideways by this about the hip (planted feet do not sway with the body roll)
// FT[side*2] = forward, FT[side*2+1] = height above the root of the sole target of each leg, measured on the ground plane at the sole's own
// lateral position (the leg's roll carries the sole sideways by -dy * tan(roll), so look the ground up there)
function footTargets(P, F, hipY, th0, kn0, lift, spread, roll) {
  for (let side = 0; side < 2; side++) {
    const sd = side ? 1 : -1, lx = sd * (RIG.LEG_X + spread * 0.5), tn = Math.tan(thighRoll(F, roll, sd, spread)); let tz, ty;
    if (F) { tz = P.feet[side * 2]; ty = P.feet[side * 2 + 1] + lift; }
    else { tz = RIG.THIGH * Math.sin(th0) + SHIN_B * Math.sin(th0 - kn0 + SHIN_BETA); ty = lift; }       // the default stance: the foot where the plain pose would put it
    let y = ty + ground(lx, tz); y = ty + ground(lx - (y - hipY) * tn, tz); FT[side * 2] = tz; FT[side * 2 + 1] = ty + ground(lx - (y - hipY) * tn, tz) + DY[side];
  }
}
// Skis on real, curved terrain (P.groundH(x, z) = terrain height): the ski lies along the terrain under its own length. For each ski the heights under its tail and
// tip give the pitch (about the ski's lateral axis, at most 0.45 rad off the slope plane) and the height of the boot above the plane through the root (DY, can be
// negative); the soles are then solved at that height, so the skis neither dig into a bump nor float over a dip. DTH = the pitch correction applied to the ski.
const SKI_BEND = 0.5, SKI_BEND_T = Math.tan(0.5);   // largest bend of a ski at the boot (rad)
const SKI_ST = [-1, -0.45, 0, 0.5, 1], SD = new Float64Array(5), SH = new Float64Array(5), PAIR = (() => { const o = []; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) o.push(i, j); return o; })();
function fitSkis(P, sc, spread, yaw, hipY, F, roll) {
  const G = P.groundH;
  for (let side = 0; side < 2; side++) {
    const sd = side ? 1 : -1, tz = FT[side * 2], lx = sd * (RIG.LEG_X + spread * 0.5) - (FT[side * 2 + 1] - hipY) * Math.tan(thighRoll(F, roll, sd, spread));   // the ski sits where the swung leg puts the sole (see footTargets), not at the nominal stance x
    qS.setFromAxisAngle(UPV, yaw + (P.skiYaw || 0) - sd * (P.wedge || 0)); qS.premultiply(qFull); QFIT[side].copy(qS); FITTED[side] = true;     // the flat ski orientation: reused by the pose below
    vL.set(lx, ground(lx, tz), tz).applyMatrix4(tBase);                                  // where the ski origin would be on the plane (world)
    vN.set(0, 0, 1).applyQuaternion(qS); const hor = Math.hypot(vN.x, vN.z) || 1e-6, dT = 0.67 * sc * hor, dH = 0.88 * sc * hor;
    // the ski rests on the terrain under its whole length: heights are read at five stations (tail, boot, tip and the two between) at both ski edges, because the
    // visible ground is flat triangles and a crease between the old three sample points could hide a bump. Of the lines through two stations take the one that
    // clears every station and keeps the boot lowest (on a hump the ski rests on the hump, over a dip it bridges it, against a wall its tip rides up the wall)
    const th0 = Math.atan2(vN.y, hor), m0 = Math.tan(th0), lo = Math.tan(th0 - 0.8), hi = Math.tan(th0 + 0.8);
    for (let k = 0; k < 5; k++) { const f = SKI_ST[k], d = f < 0 ? f * 0.67 * sc : f * 0.88 * sc, x = vL.x + vN.x * d, z = vL.z + vN.z * d; SD[k] = d * hor; SH[k] = G(x, z); }
    { const ex = Math.abs(P.nx * -vN.z / hor + P.nz * vN.x / hor) / Math.max(0.2, P.ny) * 0.055 * sc; for (let k = 0; k < 5; k++) SH[k] += ex; }   // the higher ski edge: half the ski width times the cross slope of the ground plane (no extra height reads)
    // hinged ski: the boot pivot rests on the ground under the boot; the front half takes the steepest line from the pivot that clears its stations, the rear half the
    // matching line behind it, so each half lies along the snow it covers. The bend at the boot is limited (a dip raises the pivot until the bend is acceptable,
    // a crest lets the ends lift a little instead of bending further).
    let yb = SH[2], mF = 0, mR = 0;
    for (let it = 0; it < 16; it++) {
      mF = -1e9; mR = 1e9; for (let k = 3; k < 5; k++) mF = Math.max(mF, (SH[k] - yb) / SD[k]); for (let k = 0; k < 2; k++) mR = Math.min(mR, (SH[k] - yb) / SD[k]);
      mF = cl(mF, lo, hi); mR = cl(mR, lo, hi); const bend = (mF - mR) / (1 + mF * mR);                      // > 0: a dip under the boot (the tips are higher than the boot)
      if (bend > SKI_BEND_T) { yb += 0.03; continue; } if (bend < -SKI_BEND_T) { const mid = 0.5 * (Math.atan(mF) + Math.atan(mR)); mF = Math.tan(mid - SKI_BEND * 0.5); mR = Math.tan(mid + SKI_BEND * 0.5); } break;
    }
    const oy = yb, dth = Math.atan(mF) - th0; DTHB[side] = Math.atan(mR) - th0;
    DY[side] = cl(oy - vL.y, -0.4, 0.7) / sc; DTH[side] = dth;
  }
}
// the base frame of a pose exactly as computePose builds it (position, heading, then the tilt with the ground by P.align). Gear that is not part of the rig (the bicycle,
// the paddle board, the kayak, the fishing rod: sr-actgear.js) is placed in this frame, so it follows the rider on slopes and in turns. Writes into out and returns it.
export function poseBase(P, out) {
  const al = P.align || 0, sc = (P.scale || 1) * CHAR_SCALE; tE.set(0, P.yaw || 0, 0, 'YXZ'); qBase.setFromEuler(tE);
  if (al > 0 && P.ny !== undefined && P.ny < 0.99999) { vA.set(P.nx * al, 1 + (P.ny - 1) * al, P.nz * al).normalize(); qTilt.setFromUnitVectors(UPV, vA); qBase.premultiply(qTilt); }
  return out.compose(tV.set(P.x, P.y, P.z), qBase, tS.set(sc, sc, sc));
}
const CARRY = new THREE.Matrix4(); let carryReady = false;               // the carried board relative to the left hand (see initCarry)
export function computePose(P) {
  const sc = (P.scale || 1) * CHAR_SCALE, cr = P.crouch || 0, sit = !!P.sit, board = P.gear === 'board' && !sit, skiG = P.gear === 'ski' && (!sit || !!P.sitSki);
  const yaw = P.yaw || 0, al = P.align || 0, tilted = !sit && P.ny !== undefined && P.ny < 0.99999, F = !!P.feet;
  tE.set(0, yaw, 0, 'YXZ'); qBase.setFromEuler(tE);
  if (tilted) {
    vN.set(P.nx, P.ny, P.nz); qFull.setFromUnitVectors(UPV, vN);
    if (al > 0) { vA.set(P.nx * al, 1 + (P.ny - 1) * al, P.nz * al).normalize(); qTilt.setFromUnitVectors(UPV, vA); qBase.premultiply(qTilt); }
    qInv.copy(qBase).invert(); vNL.copy(vN).applyQuaternion(qInv); gNX = vNL.x; gNY = vNL.y; gNZ = vNL.z;
  } else { qFull.identity(); gNX = 0; gNY = 1; gNZ = 0; }
  tBase.compose(tV.set(P.x, P.y, P.z), qBase, tS.set(sc, sc, sc));
  // legs: without targets the thigh swings forward by th (knee ahead of the hip), the shin back by kn, and crouching lowers the hip so the boots stay down
  const th0 = sit ? 1.45 : 0.12 + cr * 0.85, kn0 = sit ? 1.4 : 0.22 + cr * 1.55, hipDrop = sit ? 0 : RIG.THIGH * (1 - Math.cos(th0)) + RIG.SHIN * (1 - Math.cos(kn0 - th0));
  const lift = skiG ? GEAR.SKI_LIFT : board ? GEAR.BOARD_LIFT : 0, hipLift = sit ? 0 : lift;
  const spread = P.legSpread !== undefined ? P.legSpread : board ? 0.16 : 0, roll = P.lean || 0;
  // sole targets of both feet (forward, height of the sole above the plane through the root, plus the leg's own roll), and the hip they need
  let hipY = F ? P.hip + hipLift : RIG.HIP_Y - hipDrop + hipLift; const useIK = F || !sit;
  if (useIK) {
    DY[0] = DY[1] = DTH[0] = DTH[1] = DTHB[0] = DTHB[1] = 0; FITTED[0] = FITTED[1] = false; footTargets(P, F, hipY, th0, kn0, lift, spread, roll);
    if (P.groundH && skiG && !sit) { fitSkis(P, sc, spread, yaw, hipY, F, roll); FT[1] += DY[0]; FT[3] += DY[1]; }   // footTargets adds DY to the sole height and nothing else depends on it: no second pass needed
    // on a slope the downhill foot is lower: if its leg would be over-stretched the hip comes down (the other leg bends)
    const lim = LEG_REACH * 0.985, top = Math.min(FT[1] + Math.sqrt(Math.max(0, lim * lim - FT[0] * FT[0])), FT[3] + Math.sqrt(Math.max(0, lim * lim - FT[2] * FT[2])));
    if (hipY > top) { hipY = top; footTargets(P, F, hipY, th0, kn0, lift, spread, roll); }
  }
  const pitch = cl(P.pitch || 0, LIMIT.pitch[0], LIMIT.pitch[1]), twist = cl(P.twist || 0, -LIMIT.twist, LIMIT.twist);
  local(0, hipY, 0, pitch, twist, roll); POSE.body.multiplyMatrices(tBase, tLoc);
  tE.set(pitch, twist, roll, 'YXZ'); qBody.setFromEuler(tE); qBody.premultiply(qBase); qInv.copy(qBody).invert();   // the upper body's orientation (for hand targets)
  POSE.poleOn = !!(P.poles && P.gear === 'ski'); POSE.skiOn = skiG;
  const sh = RIG.SHOULDER, hands = P.hands;
  for (let side = 0; side < 2; side++) {
    const sd = side ? 1 : -1, A = POSE.arm[side], aim = hands && hands[side * 3] === hands[side * 3];
    let sw = P.arms ? P.arms[side] : 0, out = P.armOut || 0;
    if (aim) {                                                           // swing the arm onto the line from the shoulder to the target
      vT.set(hands[side * 3], hands[side * 3 + 1], hands[side * 3 + 2]).applyMatrix4(tBase);
      vSh.set(sd * sh[0], sh[1] - RIG.HIP_Y, sh[2]).applyMatrix4(POSE.body); vL.copy(vT).sub(vSh).applyQuaternion(qInv).normalize();
      out = sd * Math.asin(c1(vL.x)) - 0.32; sw = Math.atan2(-vL.z, -vL.y);
    }
    sw = cl(sw, LIMIT.arm[0], LIMIT.arm[1]); out = cl(out, LIMIT.armOut[0], LIMIT.armOut[1]);
    local(sd * sh[0], sh[1] - RIG.HIP_Y, sh[2], sw, 0, sd * (0.32 + out)); A.multiplyMatrices(POSE.body, tLoc);
    tM.makeTranslation(0, GEAR.HAND_Y, GEAR.HAND_Z); POSE.hand[side].multiplyMatrices(A, tM); vH.setFromMatrixPosition(POSE.hand[side]);
    POSE.handErr[side] = aim ? vH.distanceTo(vT) : 0;
    if (POSE.poleOn) {                                                   // the pole hangs from the grip, leaning with the heading and standing on the slope
      tE.set(-0.25 + sw * 0.5, yaw, 0, 'YXZ'); qS.setFromEuler(tE); qS.premultiply(qFull); vL.set(0, 0.05 * sc, 0).applyQuaternion(qFull);
      // the pole is as long as the grip is high above the snow (a pole in the hand of a short, round character would otherwise end underground);
      // on real terrain (P.groundH) the snow height is read under the tip, so a pole planted on a bump or a dip still ends on the surface
      vT.set(0, -1, 0).applyQuaternion(qS); const plv = P.poleLift ? P.poleLift[side] : 0, len = GEAR.POLE_LEN * sc;
      let k = cl((vH.dot(vN.set(P.nx || 0, P.ny === undefined ? 1 : P.ny, P.nz || 0)) - P.y * (P.ny === undefined ? 1 : P.ny) - (P.x || 0) * (P.nx || 0) - (P.z || 0) * (P.nz || 0) + 0.05 * sc) / (-vT.dot(vN) * len + 1e-6), 0.05, 1);
      if (P.groundH) { vH.add(vL); for (let it = 0; it < 2; it++) { const ke = k * (1 - 0.5 * plv), gh = vH.y - P.groundH(vH.x + vT.x * len * ke, vH.z + vT.z * len * ke); k = cl(gh / (-vT.y * len + 1e-6), 0.05, 1); } vH.sub(vL); }
      POSE.pole[side].compose(vH.add(vL), qS, tS.set(sc, sc * k * (1 - 0.5 * plv), sc));
    }
    let th = th0, kn = kn0; const lx = sd * (RIG.LEG_X + spread * 0.5);
    if (useIK) { const r = legIK(FT[side * 2], (FT[side * 2 + 1] - hipY) / Math.cos(thighRoll(F, roll, sd, spread))); th = r[0]; kn = r[1]; }
    th = cl(th, LIMIT.thigh[0], LIMIT.thigh[1]); kn = cl(kn, LIMIT.knee[0], LIMIT.knee[1]);
    local(lx, hipY, 0, -th, 0, thighRoll(F, roll, sd, spread)); POSE.thigh[side].multiplyMatrices(tBase, tLoc);   // planted feet do not sway with the body roll
    local(0, -RIG.THIGH, 0, kn, 0, 0); POSE.shin[side].multiplyMatrices(POSE.thigh[side], tLoc);
    soleW[side].set(0, -RIG.SHIN, SOLE_Z).applyMatrix4(POSE.shin[side]);
    // ski under each boot, along the travel direction (independent of the body), flat on the ground; the boot rests on the binding
    if (POSE.skiOn) { /* wedge: both tips towards each other (a snowplough); then each half is pitched to its own line */
      tE.set(0, yaw + (P.skiYaw || 0) - sd * (P.wedge || 0), P.edge || 0, 'YXZ'); qS0.setFromEuler(tE); qS0.premultiply(qFull);
      if (FITTED[side]) tQ.copy(QFIT[side]); else { tE.set(0, yaw + (P.skiYaw || 0) - sd * (P.wedge || 0), 0, 'YXZ'); tQ.setFromEuler(tE); tQ.premultiply(qFull); }
      vN.set(1, 0, 0).applyQuaternion(tQ);
      for (let h = 0; h < 2; h++) { if (h && DTHB[side] === DTH[side]) { POSE.skiB[side].copy(POSE.ski[side]); break; } const d = h ? DTHB[side] : DTH[side]; qS.copy(qS0); if (d) { tQ.setFromAxisAngle(vN, -d); qS.premultiply(tQ); } vL.set(0, GEAR.SKI_LIFT * sc, 0).applyQuaternion(qS); tP.copy(soleW[side]).sub(vL); (h ? POSE.skiB : POSE.ski)[side].compose(tP, qS, tS.set(sc, sc, sc)); } }
  }
  // snowboard: under both feet (centred between the soles), the rider stands sideways on it; or carried upright in the left hand
  POSE.boardOn = board || !!P.boardHold;
  if (board) { tP.copy(soleW[0]).add(soleW[1]).multiplyScalar(0.5); tE.set(0, yaw, P.edge || 0, 'YXZ'); qS.setFromEuler(tE); qS.premultiply(qFull); vL.set(0, GEAR.BOARD_LIFT * sc, 0).applyQuaternion(qS); tP.sub(vL); POSE.board.compose(tP, qS, tS.set(sc, sc, sc)); }
  else if (P.boardHold) {
    if (carryReady) {
      POSE.board.multiplyMatrices(POSE.hand[1], CARRY);
      // on a side slope the lower end of the board would dig into the rising snow: the hand grips it a little further along its length instead
      // (the board slides along its own axis, at most 0.3 of a board's half-length, and keeps its orientation)
      if (tilted) { const e = POSE.board.elements, l = Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), c = (e[0] * P.nx + e[1] * P.ny + e[2] * P.nz) / l;   // c: the board's long axis against the ground normal
        const h = (e[12] - P.x) * P.nx + (e[13] - P.y) * P.ny + (e[14] - P.z) * P.nz, low = h - 0.66 * l * Math.abs(c) - 0.03;
        if (low < 0 && Math.abs(c) > 0.3) { const d = Math.min(-low / Math.abs(c), 0.3 * l) * (c > 0 ? 1 : -1) / l; e[12] += e[0] * d; e[13] += e[1] * d; e[14] += e[2] * d; } }
    } else { local(0.74, 0.8, 0.02, 0, -Math.PI / 2 + 0.3, Math.PI / 2, POSE.board); POSE.board.premultiply(tBase); } }
  return POSE;
}
// the carried board hangs from the left hand: its placement relative to the hand, taken from the approved carry pose (arms [0, -0.25], scale 1)
{ const P0 = { x: 0, y: 0, z: 0, yaw: 0, scale: 1 / CHAR_SCALE, arms: [0, -0.25], gear: 'none' }; computePose(P0);
  const old = local(0.74, 0.8, 0.02, 0, -Math.PI / 2 + 0.3, Math.PI / 2, new THREE.Matrix4()); CARRY.copy(POSE.hand[1]).invert().multiply(old); carryReady = true; }
// ---- pose one character of a preview set (buildCharacterSet)
export function poseCharacter(S, i, P) {
  computePose(P);
  const put = (p, m) => { const s = S.slot[p] && S.slot[p][i]; if (s === undefined || s < 0) return; const F = S.fit[p] && S.fit[p][i]; if (F) { tM.multiplyMatrices(m, F); S.mesh[p].setMatrixAt(s, tM); } else S.mesh[p].setMatrixAt(s, m); };
  put('body', POSE.body); for (const p of S.rigid) put(p, POSE.body);
  for (let side = 0; side < 2; side++) {
    const as = S.slot.arm[i], ls = S.slot.thigh[i], ss = S.slot.shin[i], ps = S.slot.pole && S.slot.pole[i], ks = S.slot.ski && S.slot.ski[i];
    if (as >= 0) S.mesh.arm.setMatrixAt(as * 2 + side, POSE.arm[side]); if (ls >= 0) S.mesh.thigh.setMatrixAt(ls * 2 + side, POSE.thigh[side]); if (ss >= 0) S.mesh.shin.setMatrixAt(ss * 2 + side, POSE.shin[side]);
    if (ps >= 0) S.mesh.pole.setMatrixAt(ps * 2 + side, POSE.poleOn ? POSE.pole[side] : ZERO); if (ks >= 0) S.mesh.ski.setMatrixAt(ks * 4 + side, POSE.skiOn ? POSE.ski[side] : ZERO); if (ks >= 0) { tRear.multiplyMatrices(POSE.skiB[side], REAR_FLIP); S.mesh.ski.setMatrixAt(ks * 4 + 2 + side, POSE.skiOn ? tRear : ZERO); }
  }
  const bs = S.slot.board && S.slot.board[i]; if (bs >= 0) S.mesh.board.setMatrixAt(bs, POSE.boardOn ? POSE.board : ZERO);
  for (const p in S.mesh) S.mesh[p].instanceMatrix.needsUpdate = true;
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// ---- the crowd renderer (the NPCs). Per detail level:
//   * one rigid SHELL per character design: body, face, eyes, headwear, hair and accessories merged into one geometry with the design's palette baked
//     into the vertex colours (the same colours the zone palette gives, so it looks identical), posed by the body matrix;
//   * articulated LIMBS (arm, thigh, shin) and GEAR (ski, pole, board) shared by all designs, with per-instance palettes.
// Every frame the visible characters are packed into consecutive instances (begin / add / end): no slots for absent characters, no zero
// matrices, and a palette is rewritten only when a different design lands on an instance. Draw calls: 10 shells + 3 limbs + the gear in use.
const GEAR_PARTS = ['ski', 'pole', 'board'];
function shellGeo(kit, V) {
  const parts = ['body'];
  if (kit[V.eyes]) parts.push(V.eyes);
  for (const k of Object.keys(V)) if (kit[k] && Array.isArray(V[k]) && k !== 'body' && !LIMB.includes(k) && !GEAR_PARTS.includes(k) && !k.startsWith('eyes')) parts.push(k);
  const fitM = new THREE.Matrix4(), sM = new THREE.Matrix4(), cc = new THREE.Color();
  return mergeGeometries(parts.map(p => {
    const g = kit[p].clone(), o = V.fit && V.fit[p];
    if (o) g.applyMatrix4(fitM.makeTranslation(0, (o.dy || 0) + (HAT_Y + 0.15 - RIG.HIP_Y) * (1 - o.s), 0).multiply(sM.makeScale(o.s, o.s, o.s)));
    const pal = p === 'body' ? V.body : (V[p] || [0xffffff]), zn = g.attributes.zone, c = g.attributes.color;
    for (let i = 0; i < zn.count; i++) { const z = Math.round(zn.getX(i)); if (z > 3) continue; cc.set(pal[Math.min(z, pal.length - 1)]); c.setXYZ(i, c.getX(i) * cc.r, c.getY(i) * cc.g, c.getZ(i) * cc.b); zn.setX(i, 4); }
    return g;
  }));
}
// per design, per articulated part: 4 palette colours as rgb triples. Designs without their own skis, poles or board get gear in their jacket colour.
let PALS = null;
function palettes() {
  if (PALS) return PALS; const cc = new THREE.Color();
  PALS = VARIANT_KEYS.map(k => { const V = VARIANTS[k], out = {};
    const pal = { arm: V.arm, thigh: V.thigh, shin: V.shin, ski: V.ski || [V.body[0], 0xffffff], pole: V.pole || [0x2f3238, 0x45484f], board: V.board || [V.body[0], 0xffffff] };
    for (const [p, list] of Object.entries(pal)) { const a = new Float32Array(12); for (let z = 0; z < 4; z++) { cc.set(list[Math.min(z, list.length - 1)]); a[z * 3] = cc.r; a[z * 3 + 1] = cc.g; a[z * 3 + 2] = cc.b; } out[p] = a; }
    return out; });
  return PALS;
}
// Seasonal outfits (M3.6). opts.outfits = { kit(lod), look(character, season) } (char-seasons.js): the approved spring / summer / autumn looks. Winter is the base look above.
// A season gets, lazily and once, its own shell per design, one arm mesh (the sleeve of the season) and one shin mesh per shoe type in use (sneaker, boot, rain boot, sandal, bare);
// the thigh mesh is shared (the colour is the trousers, skirt or shorts). The meshes of the other seasons stay invisible (count 0), so a season change is only a switch of the
// current season (C.setSeason): nothing is rebuilt and no outfit state is kept. A character with snow gear (skis, board, tube) wears its winter look in every season (it dresses for the
// activity), so C.add(v, pose, winterLook) takes a flag; the world passes it for gear 'ski' / 'board' / 'tube'.
const SEASONS = ['spring', 'summer', 'fall'];
// The approved seasonal shoes are drawn on a floor strip in the preview, which hid that some reach below the sole plane of the rig (rain boot shaft 7.8 cm, boots 6.5 cm, sandal 2 cm): on terrain
// they would sink into the snow or grass. The vertices below the winter foot's lowest point are flattened onto it (the part that was under the ground); nothing else changes.
function soleClamp(g, winterShin) { winterShin.computeBoundingBox(); const y0 = winterShin.boundingBox.min.y, p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < y0) p.setY(i, y0); p.needsUpdate = true; g.computeBoundingBox(); return g; }
export function buildCrowd(cap, opts = {}) {
  const lod = opts.lod || 'near', kit = opts.kit || buildKit(lod), mat = opts.mat || plushMaterial(), P = palettes();
  const C = { cap, lod, group: new THREE.Group(), shells: [], mesh: {}, triangles: {}, season: 'winter', seasonTriangles: {} };
  const mk = (g, n, pal) => {
    if (pal) for (let k = 0; k < 4; k++) g.setAttribute('iC' + k, new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = opts.shadows !== false;
    m.userData.owner = new Int16Array(n).fill(-1); m.userData.dirty = false; C.group.add(m); return m; };
  VARIANT_KEYS.forEach(k => { const g = shellGeo(kit, VARIANTS[k]); C.triangles[k] = g.attributes.position.count / 3; C.shells.push(mk(g, cap, false)); });
  for (const p of ['arm', 'thigh', 'shin', 'ski', 'pole']) if (kit[p]) C.mesh[p] = mk(kit[p].clone(), cap * (p === 'ski' ? 4 : 2), true);
  C.mesh.board = mk(kit.board.clone(), cap, true);
  for (const p of LIMB) C.triangles[p] = kit[p].attributes.position.count / 3 * 2;
  const shellN = new Int32Array(VARIANT_KEYS.length), N = { thigh: 0, arm: 0, shin: 0, ski: 0, pole: 0, board: 0 };
  const pal = (m, idx, v, a) => { if (m.userData.owner[idx] === v) return; m.userData.owner[idx] = v; const at = m.geometry.attributes; at.iC0.setXYZ(idx, a[0], a[1], a[2]); at.iC1.setXYZ(idx, a[3], a[4], a[5]); at.iC2.setXYZ(idx, a[6], a[7], a[8]); at.iC3.setXYZ(idx, a[9], a[10], a[11]); m.userData.dirty = true; };
  const rgb = (list) => { const cc = new THREE.Color(), a = new Float32Array(12); for (let z = 0; z < 4; z++) { cc.set(list[Math.min(z, list.length - 1)]); a[z * 3] = cc.r; a[z * 3 + 1] = cc.g; a[z * 3 + 2] = cc.b; } return a; };
  // ---- the seasonal sets
  const SET = {}; let sk = null, cur = null;
  const seasonSet = season => {
    if (SET[season]) return SET[season];
    const K = opts.outfits.kit(lod), ks = { ...K, body: K.body_plain }, S = { season, shells: [], pal: [], shinType: [], shin: {}, shinN: {}, arm: null, shellN: new Int32Array(VARIANT_KEYS.length), armN: 0, tri: 0 };
    let armType = null;
    VARIANT_KEYS.forEach((ch, v) => {
      const L = opts.outfits.look(null, ch, season, VARIANTS), V = L.V, [, a, sh] = L.set.split('/');
      if (armType && armType !== a) throw new Error('seasonal looks of one season must share one sleeve type');
      armType = a; const g = shellGeo(ks, V); S.tri += g.attributes.position.count / 3; S.shells.push(mk(g, cap, false));
      S.pal.push({ arm: rgb(V.arm), thigh: rgb(V.thigh), shin: rgb(V.shin) }); S.shinType.push(sh);
      if (!S.shin[sh]) { S.shin[sh] = mk(soleClamp(K['shin_' + sh].clone(), kit.shin), cap * 2, true); S.shinN[sh] = 0; S.tri += K['shin_' + sh].attributes.position.count / 3 * 2; }
    });
    S.arm = mk(K['arm_' + armType].clone(), cap * 2, true); S.tri += K['arm_' + armType].attributes.position.count / 3 * 2; C.seasonTriangles[season] = S.tri;
    return SET[season] = S;
  };
  // switch the season (the world's one season: E.season); 'winter' = the approved winter looks for everybody. Idempotent.
  C.sets = SET;                                                  // season -> { shells, arm, shin: { type: mesh }, shinType, tri } (built lazily; review and tests)
  C.setSeason = season => { if (season === C.season) return; C.season = season; sk = season !== 'winter' && opts.outfits ? seasonSet(season) : null; };
  C.begin = () => { shellN.fill(0); N.thigh = N.arm = N.shin = N.ski = N.pole = N.board = 0; if (sk) { sk.shellN.fill(0); sk.armN = 0; for (const t in sk.shinN) sk.shinN[t] = 0; } };
  // add one character of design v (index into VARIANT_KEYS) in pose Pz; returns false when the set is full. winterLook: wear the winter outfit whatever the season.
  C.add = (v, Pz, winterLook) => {
    if (N.thigh >= cap) return false; computePose(Pz);
    const S = winterLook ? null : sk, Pv = P[v], t = N.thigh++;
    if (S) {
      S.shells[v].setMatrixAt(S.shellN[v]++, POSE.body); const a = S.armN++, ty = S.shinType[v], sh = S.shin[ty], si = S.shinN[ty]++, id = v + 64 * (SEASONS.indexOf(S.season) + 1), Ps = S.pal[v];
      for (let side = 0; side < 2; side++) { S.arm.setMatrixAt(a * 2 + side, POSE.arm[side]); pal(S.arm, a * 2 + side, v, Ps.arm); C.mesh.thigh.setMatrixAt(t * 2 + side, POSE.thigh[side]); pal(C.mesh.thigh, t * 2 + side, id, Ps.thigh); sh.setMatrixAt(si * 2 + side, POSE.shin[side]); pal(sh, si * 2 + side, v, Ps.shin); }
    } else {
      C.shells[v].setMatrixAt(shellN[v]++, POSE.body); const a = N.arm++, si = N.shin++;
      for (let side = 0; side < 2; side++) { C.mesh.arm.setMatrixAt(a * 2 + side, POSE.arm[side]); pal(C.mesh.arm, a * 2 + side, v, Pv.arm); C.mesh.thigh.setMatrixAt(t * 2 + side, POSE.thigh[side]); pal(C.mesh.thigh, t * 2 + side, v, Pv.thigh); C.mesh.shin.setMatrixAt(si * 2 + side, POSE.shin[side]); pal(C.mesh.shin, si * 2 + side, v, Pv.shin); }
    }
    if (POSE.skiOn) { const j = N.ski++; for (let side = 0; side < 2; side++) { C.mesh.ski.setMatrixAt(j * 4 + side, POSE.ski[side]); pal(C.mesh.ski, j * 4 + side, v, Pv.ski); tRear.multiplyMatrices(POSE.skiB[side], REAR_FLIP); C.mesh.ski.setMatrixAt(j * 4 + 2 + side, tRear); pal(C.mesh.ski, j * 4 + 2 + side, v, Pv.ski); } }
    if (POSE.poleOn && C.mesh.pole) { const j = N.pole++; for (let side = 0; side < 2; side++) { C.mesh.pole.setMatrixAt(j * 2 + side, POSE.pole[side]); pal(C.mesh.pole, j * 2 + side, v, Pv.pole); } }
    if (POSE.boardOn) { const j = N.board++; C.mesh.board.setMatrixAt(j, POSE.board); pal(C.mesh.board, j, v, Pv.board); }
    return true;
  };
  const fin = (m, n) => { m.count = n; m.visible = n > 0; if (n > 0) m.instanceMatrix.needsUpdate = true; if (m.userData.dirty) { const a = m.geometry.attributes; a.iC0.needsUpdate = a.iC1.needsUpdate = a.iC2.needsUpdate = a.iC3.needsUpdate = true; m.userData.dirty = false; } };
  C.end = () => {
    C.shells.forEach((m, v) => fin(m, shellN[v])); fin(C.mesh.arm, N.arm * 2); fin(C.mesh.shin, N.shin * 2); fin(C.mesh.thigh, N.thigh * 2); fin(C.mesh.ski, N.ski * 4); if (C.mesh.pole) fin(C.mesh.pole, N.pole * 2); fin(C.mesh.board, N.board);
    for (const key in SET) { const S = SET[key], on = S === sk; S.shells.forEach((m, v) => fin(m, on ? S.shellN[v] : 0)); fin(S.arm, on ? S.armN * 2 : 0); for (const t in S.shin) fin(S.shin[t], on ? S.shinN[t] * 2 : 0); }
    C.count = N.thigh;
  };
  C.drawn = () => { let calls = 0; C.group.children.forEach(m => { if (m.visible) calls++; }); return calls; };
  return C;
}
export const triangleCounts = lod => { const K = buildKit(lod), out = {}; for (const [k, g] of Object.entries(K)) out[k] = g.attributes.position.count / 3 * (PAIRED[k] ? 2 : 1); return out; };

// ---- dev only (?proto=char): the ten characters among the NPCs north of the plaza, for scale and style review
export function placePrototypes(scene, T, variant = 'all', NP = null) {
  const keys = variant === 'all' ? VARIANT_KEYS : [variant], S = buildCharacterSet(keys.length); scene.add(S.group);
  const spots = keys.map((k, i) => [3.5 + (i % 5) * 3.2, 51.5 + Math.floor(i / 5) * 4, 0.2 - (i % 5) * 0.1]);
  keys.forEach((k, i) => { S.setVariant(i, k); const [x, z, yaw] = spots[i], V = VARIANTS[k];
    poseCharacter(S, i, V.gear === 'ski' && i % 3 === 0 ? { x, y: T.Hs(x, z), z, yaw, crouch: 0.5, pitch: 0.22, lean: -0.22, gear: 'ski', poles: true, arms: [-0.35, -0.35], edge: -0.22 }
      : V.gear === 'board' ? { x, y: T.Hs(x, z), z, yaw: yaw + Math.PI / 2, crouch: 0.35, pitch: 0.1, gear: 'board', arms: [-0.5, 0.4], armOut: 0.25 }
      : { x, y: T.Hs(x, z), z, yaw, gear: V.gear, poles: V.gear === 'ski' }); });
  // one current NPC stands beside them for a direct size comparison
  const pin = () => { const a = NP && NP.agents.find(a => !a.child && !a.kid && a.gear === 'none' && !a.post); if (a) { a.steps = []; a.step = null; a.mode = 'idle'; a.t = 1e9; a.hid = false; a.pose = 'stand'; a.x = 19.5; a.z = 53.5; a.y = T.Hs(a.x, a.z); a.yaw = 0.2; } return a; };
  return { S, spots, pin };
}
