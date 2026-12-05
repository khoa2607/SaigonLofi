// The approved seasonal outfits of all ten characters (spring, summer, autumn; winter is the approved design in VARIANTS). Shown by char-preview.html ?view=seasons and,
// since M3.6, worn by the crowd in the world (sr-npc.js passes this module to buildCrowd; the data below is unchanged from the approved preview).
// Same kit conventions as sr-chars.js (zones 0..3 = palette, 4 = baked colour; hip-relative; the character faces +z). The plush bean body is never
// changed (round, chubby); the season changes sleeves, legs, footwear, hats, collars, hems, patterns and accessories.
import * as THREE from 'three';
import { SHAPE, RIG, buildKit, bodyGeo, beanR } from './sr-chars.js';
const { Z, ell, merge, frontZ, onFace, DEPTH, COLLAR_Y, FACE_Y, FACE_RX, FACE_RY, HAT_Y, HR, FZ } = SHAPE, H = -RIG.HIP_Y;
const SKIN = 0xf8d5ba, PI = Math.PI;
const cap = (r, l, y, z = 0, x = 0) => new THREE.CapsuleGeometry(r, l, 1, 8).translate(x, y, z);
const ring = (y, extra, tube, zone, baked) => Z(new THREE.TorusGeometry(beanR(y) + extra, tube, 5, 26).rotateX(PI / 2).scale(1, 1, DEPTH + 0.02).translate(0, y, 0), zone, baked);
const dot = (x, y, r, zone, baked) => Z(ell(r, r, r * 0.5, 6, 4).translate(x, y, frontZ(y, x) + r * 0.2), zone, baked);
const flower = (x, y, r = 0.045) => [dot(x, y, r, 1), dot(x, y, r * 0.45, 2)];

export function seasonalKit(lod = 'near') {
  const K = buildKit(lod);
  // ---- sleeves (shoulder pivot at the arm origin; the hand is bare skin)
  const hand = Z(ell(0.095, 0.095, 0.09, 8, 5).translate(0, -0.39, 0.01), 4, SKIN), shoulder = Z(ell(0.12, 0.12, 0.12, 8, 5).translate(-0.05, -0.04, 0), 0);
  K.arm_sleeve = merge([shoulder, Z(cap(0.11, 0.15, -0.18), 0), Z(new THREE.TorusGeometry(0.095, 0.022, 3, 8).rotateX(PI / 2).translate(0, -0.29, 0), 1), Z(cap(0.075, 0.03, -0.33), 4, SKIN), hand]);
  K.arm_light = merge([Z(ell(0.105, 0.105, 0.105, 8, 5).translate(-0.045, -0.04, 0), 0), Z(cap(0.093, 0.15, -0.18), 0), Z(new THREE.TorusGeometry(0.082, 0.014, 3, 8).rotateX(PI / 2).translate(0, -0.29, 0), 1), Z(cap(0.072, 0.03, -0.33), 4, SKIN), hand]);   // spring: a thin cotton sleeve
  K.arm_knit = merge([shoulder, Z(cap(0.125, 0.14, -0.17), 0), Z(new THREE.TorusGeometry(0.105, 0.04, 4, 10).rotateX(PI / 2).translate(0, -0.29, 0), 1), Z(cap(0.075, 0.03, -0.33), 4, SKIN), hand]);
  K.arm_short = merge([shoulder, Z(cap(0.125, 0.03, -0.09), 0), Z(new THREE.TorusGeometry(0.118, 0.02, 3, 8).rotateX(PI / 2).translate(0, -0.14, 0), 1), Z(cap(0.085, 0.13, -0.25), 4, SKIN), hand]);
  // ---- shoes and legs (the thigh is the trousers or shorts; the shin part carries the leg below and the shoe). palette: [trouser, shoe, sole or sock]
  const shoe = (ry, y, zone) => Z(ell(0.135, ry, 0.17, 8, 5).translate(0, y, 0.04), zone);
  K.shin_sneaker = merge([Z(cap(0.115, 0.03, -0.06), 0), shoe(0.075, -0.15, 1), Z(ell(0.14, 0.028, 0.18, 8, 3).translate(0, -0.205, 0.04), 2)]);
  K.shin_bare = merge([Z(cap(0.085, 0.07, -0.07), 4, SKIN), Z(new THREE.TorusGeometry(0.092, 0.03, 3, 8).rotateX(PI / 2).translate(0, -0.14, 0), 2), shoe(0.075, -0.155, 1), Z(ell(0.14, 0.028, 0.18, 8, 3).translate(0, -0.205, 0.04), 2)]);
  K.shin_sandal = merge([Z(cap(0.085, 0.09, -0.07), 4, SKIN), Z(ell(0.115, 0.05, 0.17, 8, 4).translate(0, -0.195, 0.04), 4, SKIN), Z(new THREE.TorusGeometry(0.1, 0.018, 3, 10).rotateX(PI / 2).translate(0, -0.175, 0.04), 1), Z(new THREE.BoxGeometry(0.1, 0.012, 0.045).translate(0, -0.185, 0.1), 1), Z(ell(0.135, 0.022, 0.19, 8, 3).translate(0, -0.222, 0.04), 2)]);
  K.shin_boot = merge([Z(cap(0.12, 0.03, -0.05), 0), Z(cap(0.13, 0.08, -0.12), 1), Z(new THREE.TorusGeometry(0.13, 0.03, 3, 10).rotateX(PI / 2).translate(0, -0.045, 0), 2), shoe(0.085, -0.15, 1), Z(ell(0.14, 0.03, 0.19, 8, 3).translate(0, -0.205, 0.04), 2)]);
  K.shin_rain = merge([Z(cap(0.12, 0.03, -0.05), 0), Z(cap(0.133, 0.1, -0.12), 1), Z(new THREE.TorusGeometry(0.135, 0.022, 3, 10).rotateX(PI / 2).translate(0, -0.035, 0), 1), shoe(0.085, -0.15, 1), Z(ell(0.145, 0.03, 0.19, 8, 3).translate(0, -0.205, 0.04), 2)]);
  K.body_plain = bodyGeo(lod, false);                                                     // tee, polo, hoodie, sweater, cardigan: no zipper, collar or piping
  // ---- hair for characters whose winter head shell is a hood or helmet
  K.fringe = Z(new THREE.SphereGeometry(1, 10, 3, 0, PI * 2, 0, PI * 0.45).scale(FACE_RX * 0.95, 0.16, 0.1).rotateX(0.35).translate(0, FACE_Y + FACE_RY - 0.08, FZ + 0.06), 0).translate(0, H, 0);
  // ---- garment details on the body (palette per part, see LOOKS)
  K.pocket = merge([Z(ell(0.3, 0.1, 0.07, 10, 5).translate(0, 0.54, frontZ(0.54) + 0.005), 1), Z(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5).translate(-0.08, 0.78, frontZ(0.78, 0.08) + 0.03), 2), Z(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5).translate(0.08, 0.78, frontZ(0.78, 0.08) + 0.03), 2)]).translate(0, H, 0);
  K.hoodDown = merge([Z(new THREE.TorusGeometry(0.4, 0.085, 6, 18, PI * 1.25).rotateZ(-PI * 0.125 + PI).rotateX(PI / 2).scale(1, 1, DEPTH).translate(0, COLLAR_Y + 0.03, -0.03), 0), Z(ell(0.3, 0.2, 0.12, 10, 6).translate(0, COLLAR_Y - 0.06, -frontZ(COLLAR_Y - 0.06) - 0.02), 0)]).translate(0, H, 0);
  K.hoodDownLight = merge([Z(new THREE.TorusGeometry(0.4, 0.055, 6, 18, PI * 1.25).rotateZ(-PI * 0.125 + PI).rotateX(PI / 2).scale(1, 1, DEPTH).translate(0, COLLAR_Y + 0.02, -0.03), 0), Z(ell(0.24, 0.13, 0.08, 10, 6).translate(0, COLLAR_Y - 0.05, -frontZ(COLLAR_Y - 0.05) - 0.01), 0)]).translate(0, H, 0);   // spring: a thin cotton hood lying on the shoulders
  K.poloCollar = merge([...[-1, 1].map(s => Z(new THREE.BoxGeometry(0.16, 0.035, 0.11).rotateZ(s * -0.5).rotateY(s * 0.25).translate(s * 0.1, COLLAR_Y - 0.02, frontZ(COLLAR_Y, 0.1) + 0.03), 1)), Z(new THREE.BoxGeometry(0.045, 0.2, 0.014).translate(0, COLLAR_Y - 0.14, frontZ(COLLAR_Y - 0.14) + 0.01), 1), Z(ell(0.016, 0.016, 0.01, 5, 3).translate(0, COLLAR_Y - 0.1, frontZ(COLLAR_Y - 0.1) + 0.016), 2), Z(ell(0.016, 0.016, 0.01, 5, 3).translate(0, COLLAR_Y - 0.2, frontZ(COLLAR_Y - 0.2) + 0.016), 2)]).translate(0, H, 0);
  K.cowl = merge([ring(COLLAR_Y + 0.02, 0.02, 0.07, 0), ring(COLLAR_Y - 0.05, 0.03, 0.035, 1)]).translate(0, H, 0);
  K.ribHem = merge([ring(0.31, 0.025, 0.05, 1)]).translate(0, H, 0);
  K.stripe = merge([ring(0.7, 0.012, 0.04, 1), ring(0.6, 0.012, 0.022, 1)]).translate(0, H, 0);
  { const strips = []; for (let y = 0.34; y < COLLAR_Y - 0.05; y += 0.06) strips.push(Z(new THREE.BoxGeometry(0.045, 0.07, 0.016).translate(0, y, frontZ(y) + 0.008), 0));
    K.cardi = merge([...strips, ...[0.45, 0.58, 0.71].map(y => Z(ell(0.022, 0.022, 0.012, 6, 4).translate(0.0, y, frontZ(y) + 0.02), 2)), ...[-1, 1].map(s => Z(new THREE.BoxGeometry(0.15, 0.11, 0.02).rotateZ(s * 0.08).translate(s * 0.27, 0.46, frontZ(0.46, 0.27) + 0.012), 1))]).translate(0, H, 0); }
  K.flowers = merge([...flower(-0.25, 0.64), ...flower(0.3, 0.52), ...flower(-0.1, 0.43), ...flower(0.14, 0.74), ...flower(-0.38, 0.45, 0.04), ...flower(0.4, 0.7, 0.04)]).translate(0, H, 0);
  K.skirt = merge([Z(new THREE.LatheGeometry([new THREE.Vector2(0.6, 0.265), new THREE.Vector2(0.55, 0.36), new THREE.Vector2(0.47, 0.5), new THREE.Vector2(0.4, 0.58)], 22).scale(1, 1, DEPTH + 0.04), 0), Z(new THREE.TorusGeometry(0.6, 0.022, 3, 24).rotateX(PI / 2).scale(1, 1, DEPTH + 0.04).translate(0, 0.27, 0), 1)]).translate(0, H, 0);
  // ---- hats: [crown, band or trim]
  K.sunhat = merge([Z(new THREE.CylinderGeometry(0.72, 0.7, 0.03, 26).scale(1, 1, DEPTH + 0.08).translate(0, HAT_Y + 0.1, 0), 0), Z(new THREE.SphereGeometry(1, 18, 5, 0, PI * 2, 0, PI * 0.5).scale(HR + 0.0, 0.3, (HR + 0.0) * DEPTH + 0.03).translate(0, HAT_Y + 0.1, 0), 0), Z(new THREE.TorusGeometry(HR + 0.0, 0.03, 4, 24).rotateX(PI / 2).scale(1, 1, DEPTH + 0.03).translate(0, HAT_Y + 0.14, 0), 1)]).translate(0, H, 0);
  K.bucket = merge([Z(new THREE.CylinderGeometry(0.4, 0.46, 0.27, 22, 1, true).scale(1, 1, DEPTH + 0.04).translate(0, HAT_Y + 0.14, 0), 0), Z(new THREE.CircleGeometry(0.4, 22).rotateX(-PI / 2).scale(1, 1, DEPTH + 0.04).translate(0, HAT_Y + 0.275, 0), 0), Z(new THREE.CylinderGeometry(0.46, 0.64, 0.07, 24).scale(1, 1, DEPTH + 0.06).translate(0, HAT_Y + 0.045, 0), 0), Z(new THREE.TorusGeometry(0.45, 0.025, 3, 24).rotateX(PI / 2).scale(1, 1, DEPTH + 0.05).translate(0, HAT_Y + 0.12, 0), 1)]).translate(0, H, 0);
  K.beret = merge([Z(ell(0.5, 0.15, 0.45, 14, 6).rotateZ(-0.18).translate(0.09, HAT_Y + 0.17, 0), 0), Z(ell(0.03, 0.04, 0.03, 5, 3).translate(0.0, HAT_Y + 0.31, 0), 1), Z(new THREE.TorusGeometry(HR - 0.02, 0.03, 4, 22).rotateX(PI / 2).scale(1, 1, DEPTH + 0.02).translate(0, HAT_Y + 0.03, 0), 1)]).translate(0, H, 0);
  K.flowerBand = merge([Z(new THREE.TorusGeometry(HR - 0.005, 0.025, 4, 24).rotateX(PI / 2 - 0.12).scale(1, 1, DEPTH + 0.02).translate(0, HAT_Y + 0.07, 0), 0), ...[-0.5, -0.18, 0.15, 0.48].flatMap(a => { const x = Math.sin(a) * (HR - 0.01), z = Math.cos(a) * (HR - 0.01) * DEPTH + 0.01, y = HAT_Y + 0.08 + 0.0; return [Z(ell(0.05, 0.05, 0.03, 6, 4).translate(x, y, z), 1), Z(ell(0.02, 0.02, 0.02, 4, 3).translate(x, y, z + 0.02), 2)]; })]).translate(0, H, 0);
  K.cap = merge([Z(new THREE.SphereGeometry(1, 18, 5, 0, PI * 2, 0, PI * 0.5).scale(HR + 0.012, 0.3, (HR + 0.012) * DEPTH + 0.02).translate(0, HAT_Y - 0.02, 0), 0), Z(ell(0.035, 0.022, 0.035, 6, 3).translate(0, HAT_Y + 0.275, 0), 1), Z(new THREE.CylinderGeometry(0.32, 0.32, 0.045, 20, 1, false, -PI * 0.42, PI * 0.84).scale(1, 1, 0.5 / 0.32).rotateX(0.1).translate(0, HAT_Y + 0.01, HR * DEPTH * 0.5), 1)]).translate(0, H, 0);
  K.visor = merge([Z(new THREE.TorusGeometry(HR - 0.005, 0.03, 4, 24).rotateX(PI / 2).scale(1, 1.6, DEPTH + 0.03).translate(0, HAT_Y, 0), 0), Z(new THREE.CylinderGeometry(0.32, 0.32, 0.045, 20, 1, false, -PI * 0.42, PI * 0.84).scale(1, 1, 0.48 / 0.32).rotateX(0.1).translate(0, HAT_Y, HR * DEPTH * 0.5), 1)]).translate(0, H, 0);
  K.sunglasses = merge([...[-1, 1].flatMap(s => { const ex = s * 0.115, ey = FACE_Y + 0.02, z = onFace(ex, ey) + 0.022; return [Z(ell(0.07, 0.056, 0.014, 12, 6).translate(ex, ey, z), 0), Z(new THREE.TorusGeometry(0.068, 0.011, 3, 16).scale(1, 0.82, 1).translate(ex, ey, z + 0.004), 1), Z(new THREE.BoxGeometry(0.014, 0.014, 0.24).translate(s * 0.19, ey + 0.015, z - 0.12), 1)]; }), Z(new THREE.BoxGeometry(0.06, 0.012, 0.012).translate(0, FACE_Y + 0.035, onFace(0, FACE_Y + 0.035) + 0.03), 1)]).translate(0, H, 0);
  { const bz = -frontZ(0.72) - 0.04; K.daypack = merge([Z(ell(0.22, 0.25, 0.12, 12, 8).translate(0, 0.72, bz), 0), Z(ell(0.15, 0.09, 0.06, 8, 5).translate(0, 0.6, bz - 0.1), 1), ...[-1, 1].map(s => Z(new THREE.TorusGeometry(0.17, 0.025, 3, 6, PI).rotateY(PI / 2).scale(1, 1.2, 1.4).translate(s * 0.19, 0.78, -0.06), 0))]).translate(0, H, 0); }
  return K;
}

// ---- the looks. Per character: identity parts that never change (hair, face, glasses, headphones, badge, camera, heart), then the four seasons.
// A look: b = body ('jacket' | 'plain'), a = arms ('long' | 'sleeve' | 'knit' | 'short'), s = shoes ('winter' | 'sneaker' | 'bare' | 'sandal' | 'boot' | 'rain'),
// body [garment, accent, head shell, face frame], arm [sleeve, cuff], thigh [trousers/shorts], shin [leg, shoe, sole/sock], plus parts with palettes.
const HAIR = { explorer: 0xd9bd7e, boarder: 0x3b2a22, musician: 0xc9b78c, freestyle: 0x3a2a26, rescue: 0x3a3236, instructor: 0x7a4a2c };
const KEEP = {   // identity parts worn in every season
  explorer: {}, lavender: { braids: [0x7b4a2d, 0xf29bb8] }, boarder: {}, musician: { headphones: [0xbdc1c8, 0x3a3d44] }, adventurer: { curls: [0x7a4a2c] }, freestyle: {},
  rescue: { cross: [0xffffff], radio: [0x26262c, 0x3a3d44] }, photographer: { braids: [0x7a4a2c, 0x7a4a2c], glasses: [0x9a7440], camera: [0x26262c, 0x3a3d44] }, instructor: { cross: [0xfbefe2] }, snowgirl: { bun: [0x7a4a2c, 0xf29bb8], heart: [0xf28fb0] },
};
const shell = c => HAIR[c] !== undefined ? [HAIR[c], HAIR[c]] : null;
export const OUTFITS = {
  explorer: {
    spring: { n: 'light overshirt, bucket hat, sneakers', b: 'plain', a: 'light', s: 'sneaker', body: [0xf6e6c8, 0xf08425], arm: [0xf6e6c8, 0xf08425], thigh: [0xcdbf9e], shin: [0xcdbf9e, 0xf6f2ea, 0xffffff], cardi: [0xf08425, 0xf6e6c8, 0xf6d9a8], poloCollar: [0, 0xe9d6ae, 0xf08425], bucket: [0xf6a65a, 0xf3e2c6], daypack: [0x3a3d44, 0x50545c] },
    summer: { n: 'striped tee, cargo shorts, cap, sunglasses, sandals', b: 'plain', a: 'short', s: 'sandal', body: [0xf3e7cf, 0xf08425], arm: [0xf3e7cf, 0xf08425], thigh: [0xc9b48a], shin: [0, 0x7a5a3a, 0xd8c8a8], stripe: [0xf08425], cap: [0xf08425, 0xf3e2c6], sunglasses: [0x2a2d38, 0x3a3d44], daypack: [0x3a3d44, 0x50545c] },
    fall: { n: 'cable-knit sweater, beanie, boots', b: 'plain', a: 'knit', s: 'boot', body: [0xf1e3c8, 0xd9b98a], arm: [0xf1e3c8, 0xd9b98a], thigh: [0x6a4f36], shin: [0x6a4f36, 0x4a3526, 0x2a2018], cowl: [0xf1e3c8, 0xd9b98a], ribHem: [0xd9b98a], beanie: [0xe08a3c, 0xf3e2c6], daypack: [0x3a3d44, 0x50545c] } },
  lavender: {
    spring: { n: 'floral hoodie, white trousers, bucket hat', b: 'plain', a: 'light', s: 'sneaker', body: [0xd8cdf3, 0xf3ecf8], arm: [0xd8cdf3, 0xf3ecf8], thigh: [0xf4f0fa], shin: [0xf4f0fa, 0xf6c3da, 0xffffff], hoodDownLight: [0xcbbff0], pocket: [0xcbbff0, 0xf3ecf8, 0xf3ecf8], flowers: [0, 0xf8dbe9, 0xfff3a8], bucket: [0xf8dbe9, 0xe8e1f4] },
    summer: { n: 'tee, flared skirt, sunhat, sandals', b: 'plain', a: 'short', s: 'sandal', body: [0xcdb8f0, 0xf3ecf8], arm: [0xcdb8f0, 0xf3ecf8], thigh: [0xf4f0fa], shin: [0, 0xf29bb8, 0xf3ecf8], skirt: [0xf6f2fb, 0xcdb8f0], sunhat: [0xe9d49a, 0xb9a4e6], sunglasses: [0xe879a8, 0xf6c3da] },
    fall: { n: 'plum cardigan, beret, scarf, boots', b: 'plain', a: 'knit', s: 'boot', body: [0x8a4a62, 0xf2e8dc], arm: [0x8a4a62, 0xf2e8dc], thigh: [0x4a3a46], shin: [0x4a3a46, 0x6a4430, 0x3a2a20], cardi: [0xf2e8dc, 0xf2e8dc, 0xf6e8c8], poloCollar: [0, 0xf2e8dc, 0xf6e8c8], beret: [0xf3e6d3, 0xf29bb8], scarf: [0xe9a9bf, 0xf6d3df] } },
  boarder: {
    spring: { n: 'zip hoodie, joggers, cap, sneakers', b: 'plain', a: 'light', s: 'sneaker', body: [0x7fa8ee, 0xe8f0fc], arm: [0x7fa8ee, 0xe8f0fc], thigh: [0xc4cfe2], shin: [0xc4cfe2, 0xffffff, 0xf2c330], hoodDownLight: [0x6f98e0], pocket: [0x6f98e0, 0xe8f0fc, 0xe8f0fc], cap: [0x3f6fd2, 0xf2c330] },
    summer: { n: 'tee, board shorts, visor, sunglasses, sandals', b: 'plain', a: 'short', s: 'sandal', body: [0x6fb4ef, 0xffffff], arm: [0x6fb4ef, 0xffffff], thigh: [0x2c4a8c], shin: [0, 0xf2c330, 0xe8d8a8], stripe: [0xffffff], visor: [0xffffff, 0x3f6fd2], sunglasses: [0x1f2430, 0x3f6fd2] },
    fall: { n: 'striped knit, beanie, jeans, boots', b: 'plain', a: 'knit', s: 'boot', body: [0x2c4a8c, 0xe8eef8], arm: [0x2c4a8c, 0xe8eef8], thigh: [0x35506e], shin: [0x35506e, 0x6a5240, 0x2a2018], stripe: [0xe8eef8], cowl: [0x2c4a8c, 0xe8eef8], ribHem: [0xe8eef8], beanie: [0x3f6fd2, 0x2c4a8c] } },
  musician: {
    spring: { n: 'cotton shirt-jacket, cap, sneakers', b: 'plain', a: 'light', s: 'sneaker', body: [0x9aa860, 0x56632c], arm: [0x9aa860, 0x56632c], thigh: [0xa89c78], shin: [0xa89c78, 0xf4f2ea, 0xffffff], cardi: [0x56632c, 0x8a9a4a, 0xf2e8c8], poloCollar: [0, 0x8a9a4a, 0xf2e8c8], cap: [0x56632c, 0x9aa860], daypack: [0x2f3238, 0x45484f] },
    summer: { n: 'graphic tee, shorts, bucket hat, sandals', b: 'plain', a: 'short', s: 'sandal', body: [0x8a9a4a, 0xf2e8c8], arm: [0x8a9a4a, 0xf2e8c8], thigh: [0x6b6a52], shin: [0, 0x6b5a48, 0xc8b898], stripe: [0xf2e8c8], bucket: [0x707f3b, 0xf2e8c8], daypack: [0x2f3238, 0x45484f] },
    fall: { n: 'mustard knit, slouch beanie, boots', b: 'plain', a: 'knit', s: 'boot', body: [0xb59a3a, 0x707f3b], arm: [0xb59a3a, 0x707f3b], thigh: [0x4d4a38], shin: [0x4d4a38, 0x5a4636, 0x2a2018], cowl: [0xb59a3a, 0x707f3b], ribHem: [0x707f3b], slouch: [0x5f6d31, 0x4e5a27], daypack: [0x2f3238, 0x45484f] } },
  adventurer: {
    spring: { n: 'light raincoat, rain boots, bucket hat', b: 'plain', a: 'light', s: 'rain', body: [0xf8d85a, 0xf6e8c8], arm: [0xf8d85a, 0xf6e8c8], thigh: [0x4a6a8c], shin: [0x4a6a8c, 0xf2c53a, 0xf2c53a], hoodDownLight: [0xf2c53a], cardi: [0xf6e8c8, 0xf2c53a, 0xf6e8c8], bucket: [0xf2c53a, 0xf6e8c8] },
    summer: { n: 'tee, denim shorts, straw hat, sandals', b: 'plain', a: 'short', s: 'sandal', body: [0xf2c53a, 0xf6e8c8], arm: [0xf2c53a, 0xf6e8c8], thigh: [0x5a7aa8], shin: [0, 0x9a6a3a, 0xd8c8a8], sunhat: [0xe9d49a, 0xe8918e], daypack: [0xb4683a, 0x9a5630] },
    fall: { n: 'mustard sweater, scarf, cords, boots', b: 'plain', a: 'knit', s: 'boot', body: [0xd9a21e, 0xf6e8c8], arm: [0xd9a21e, 0xf6e8c8], thigh: [0x7a5236], shin: [0x7a5236, 0x5a3a26, 0x2a2018], cowl: [0xd9a21e, 0xf6e8c8], ribHem: [0xf6e8c8], scarf: [0xe8918e, 0xf2b6b3], beanie: [0xf7f0dc, 0xf2d35a], daypack: [0xb4683a, 0x9a5630] } },
  freestyle: {
    spring: { n: 'hoodie, joggers, cap, sneakers', b: 'plain', a: 'light', s: 'sneaker', body: [0xb59ae6, 0x7d5fc0], arm: [0xb59ae6, 0x7d5fc0], thigh: [0x3a4266], shin: [0x3a4266, 0xffffff, 0x9b7bd9], hoodDownLight: [0xa88cdc], pocket: [0xa88cdc, 0x7d5fc0, 0xf4f4f4], cap: [0x2e3553, 0x9b7bd9] },
    summer: { n: 'tee, shorts, visor, sunglasses, sneakers', b: 'plain', a: 'short', s: 'bare', body: [0x9b7bd9, 0xf4f4f4], arm: [0x9b7bd9, 0xf4f4f4], thigh: [0x2e3553], shin: [0, 0x2e3553, 0xffffff], stripe: [0xf4f4f4], visor: [0x2e3553, 0xf4f4f4], sunglasses: [0x2a2d38, 0x9b7bd9] },
    fall: { n: 'plum knit, beanie, gaiter, boots', b: 'plain', a: 'knit', s: 'boot', body: [0x6f4a8a, 0xc9b6e6], arm: [0x6f4a8a, 0xc9b6e6], thigh: [0x2a2d33], shin: [0x2a2d33, 0x4a3a30, 0x1c1814], cowl: [0x6f4a8a, 0xc9b6e6], ribHem: [0xc9b6e6], beanie: [0x34373f, 0x2a2d33] } },
  rescue: {
    spring: { n: 'light patrol jacket, cap, boots', b: 'plain', a: 'light', s: 'boot', body: [0xd8473c, 0xa83229], arm: [0xd8473c, 0xa83229], thigh: [0x2f3238], shin: [0x2f3238, 0x3a3d44, 0x1c1c20], cardi: [0xffffff, 0xa83229, 0xffffff], poloCollar: [0, 0xffffff, 0xffffff], cap: [0xc93a30, 0xf4f4f4] },
    summer: { n: 'patrol polo, shorts, cap, sneakers', b: 'plain', a: 'short', s: 'bare', body: [0xd8473c, 0xffffff], arm: [0xd8473c, 0xffffff], thigh: [0x2f3238], shin: [0, 0x3a3d44, 0xffffff], poloCollar: [0, 0xffffff, 0xffffff], cap: [0xc93a30, 0xf4f4f4], sunglasses: [0x26262c, 0x3a3d44] },
    fall: { n: 'patrol fleece, beanie, boots', b: 'plain', a: 'knit', s: 'boot', body: [0xc83f35, 0x2f3238], arm: [0xc83f35, 0x2f3238], thigh: [0x2f3238], shin: [0x2f3238, 0x3a3d44, 0x1c1c20], cowl: [0xc83f35, 0x2f3238], ribHem: [0x2f3238], beanie: [0xc93a30, 0x2f3238] } },
  photographer: {
    spring: { n: 'floral cardigan, bucket hat, sneakers', b: 'plain', a: 'light', s: 'sneaker', body: [0xf4ead4, 0xe6a8b8], arm: [0xf4ead4, 0xe6a8b8], thigh: [0xe4d8bc], shin: [0xe4d8bc, 0xf4f2ea, 0xe6a8b8], cardi: [0xe6a8b8, 0xe6a8b8, 0xf4ead4], flowers: [0, 0xe9a9bf, 0xfff3a8], bucket: [0xf0e7d5, 0xe6a8b8] },
    summer: { n: 'tee, khaki skirt, sunhat, sandals', b: 'plain', a: 'short', s: 'sandal', body: [0xf3ead6, 0xd9c7a5], arm: [0xf3ead6, 0xd9c7a5], thigh: [0xd8c4a0], shin: [0, 0x9a7440, 0xd8c8a8], skirt: [0xd8c4a0, 0xb89a68], stripe: [0xd9c7a5], sunhat: [0xe9d49a, 0x7a4a2c] },
    fall: { n: 'camel sweater, beret, scarf, boots', b: 'plain', a: 'knit', s: 'boot', body: [0xc09a62, 0xefe3c9], arm: [0xc09a62, 0xefe3c9], thigh: [0x5a4636], shin: [0x5a4636, 0x4a3526, 0x2a2018], cowl: [0xc09a62, 0xefe3c9], ribHem: [0xefe3c9], beret: [0x7a4a2c, 0x5a3a26], scarf: [0xe2d2b3, 0xd2bf9b] } },
  instructor: {
    spring: { n: 'hoodie, cap, sneakers', b: 'plain', a: 'light', s: 'sneaker', body: [0xf59a4a, 0xf6e8d0], arm: [0xf59a4a, 0xf6e8d0], thigh: [0xf3e6d0], shin: [0xf3e6d0, 0xffffff, 0x3d6fc4], hoodDownLight: [0xe58a3a], pocket: [0xe58a3a, 0xf6e8d0, 0xf6e8d0], cap: [0xf6e8d0, 0xf2862e] },
    summer: { n: 'polo, shorts, visor, sunglasses, sneakers', b: 'plain', a: 'short', s: 'bare', body: [0xf2862e, 0xffffff], arm: [0xf2862e, 0xffffff], thigh: [0x3d6fc4], shin: [0, 0xffffff, 0xffffff], poloCollar: [0, 0xffffff, 0xffffff], visor: [0xf6e8d0, 0xf2862e], sunglasses: [0x26262c, 0xf2862e] },
    fall: { n: 'burnt-orange knit, scarf, beanie, boots', b: 'plain', a: 'knit', s: 'boot', body: [0xd8661e, 0xf6e8d0], arm: [0xd8661e, 0xf6e8d0], thigh: [0x4a4638], shin: [0x4a4638, 0x5a3a26, 0x2a2018], cowl: [0xd8661e, 0xf6e8d0], ribHem: [0xf6e8d0], scarf: [0xf3e6d3, 0xe2d2b3], beanie: [0xf6e8d0, 0xf2862e] } },
  snowgirl: {
    spring: { n: 'pastel cardigan, floral skirt, flower band, sneakers', b: 'plain', a: 'light', s: 'sneaker', body: [0xa9d0f0, 0xf4f7fb], arm: [0xa9d0f0, 0xf4f7fb], thigh: [0xf2e8f4], shin: [0xf2e8f4, 0xffffff, 0xf29bb8], cardi: [0xf4f7fb, 0xf4f7fb, 0xf29bb8], skirt: [0xf6c3da, 0xf29bb8], flowerBand: [0x7bbf7a, 0xf29bb8, 0xfff3a8], flowers: [0, 0xf29bb8, 0xfff3a8] },
    summer: { n: 'tee, white skirt, sunhat, sunglasses, sandals', b: 'plain', a: 'short', s: 'sandal', body: [0xf6d64a, 0xffffff], arm: [0xf6d64a, 0xffffff], thigh: [0xffffff], shin: [0, 0xf29bb8, 0xf2e8f4], skirt: [0xffffff, 0xf2e8f4], sunhat: [0xf0e0a8, 0xf29bb8], sunglasses: [0x4a3040, 0xf29bb8] },
    fall: { n: 'plum knit, beret, scarf, boots', b: 'plain', a: 'knit', s: 'boot', body: [0x7a4f8a, 0xe8d8c8], arm: [0x7a4f8a, 0xe8d8c8], thigh: [0x5a4a62], shin: [0x5a4a62, 0x6a4a3a, 0x2a2018], cowl: [0x7a4f8a, 0xe8d8c8], ribHem: [0xe8d8c8], beret: [0xf3e6d3, 0xf29bb8], scarf: [0xf3e6d3, 0xe8d8c8] } },
};
// the full look (a VARIANTS-style record) for a character and season; winter is the approved design (a key into VARIANTS)
export function lookFor(base, ch, season, VARIANTS) {
  if (season === 'winter') return { key: ch, set: 'jacket/long/winter' };
  const O = OUTFITS[ch][season], V0 = VARIANTS[ch], sh = shell(ch), keep = KEEP[ch], hairless = sh && !(keep.braids || keep.curls || keep.bun);
  const body = [O.body[0], O.body[1], sh ? sh[0] : V0.body[2], sh ? sh[1] : V0.body[3]];
  const V = { name: V0.name + ' · ' + season + ' (proposed)', eyes: V0.eyes, outfit: O.n, body, arm: [...O.arm, 0xf8d5ba], thigh: O.thigh, shin: O.shin };
  for (const [k, v] of Object.entries(keep)) V[k] = v;
  if (hairless) V.fringe = [HAIR[ch]];
  for (const k of Object.keys(O)) if (!['n', 'b', 'a', 's', 'body', 'arm', 'thigh', 'shin'].includes(k)) V[k] = O[k];
  return { V, set: O.b + '/' + (O.a) + '/' + O.s };
}
