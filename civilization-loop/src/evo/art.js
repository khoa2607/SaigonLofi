// Procedural pixel art of the living world (E2): wildlife and ground plants, drawn in code (no external assets, no PixelLab). Terrain, mountains, water and trees reuse the
// existing sprite functions of ../art.js. Creature sprites face right; the renderer mirrors them. Every sprite is a pure function of (species definition, pose, frame):
// the same species always looks the same, nothing is randomised while rendering.
import { Buf, put, rect, outline, toCanvas, mix, mul } from '../gfx.js';

const cache = new Map();
const cached = (k, f) => { let v = cache.get(k); if (!v) { v = f(); cache.set(k, v); } return v; };

// ---------------------------------------------------------------- ground plants
const LEAF = [[0x6fb840, 0x4a8c2c, 0x9ad058], [0x5ea438, 0x3f7e28, 0x86c452], [0xb8a040, 0x8a7430, 0xd8bc58], [0xd8e0dc, 0xaab8b2, 0xf4f8f6]];   // spring, summer, autumn, winter (snow-covered)
export function shrubSprite(v, season, dry) {
  return cached(`shrub.${v % 4}.${season}.${dry ? 1 : 0}`, () => {
    const P = Buf(13, 11), L = LEAF[dry && season < 3 ? 2 : season], bw = 9 + (v % 3);
    for (let y = 2; y < 9; y++) for (let x = 0; x < 13; x++) { const dx = (x - 6) / (bw / 2), dy = (y - 5.5) / 3.4; if (dx * dx + dy * dy < 1) put(P, x, y, (x + y * 3 + v) % 5 === 0 ? L[2] : (x + y) % 4 === 0 ? L[1] : L[0]); }
    rect(P, 6, 9, 6, 10, 0x5a4028); if (season === 0) { put(P, 4, 4, 0xf4f0e8); put(P, 8, 6, 0xf0a0c0); put(P, 6, 3, 0xf4f0e8); }
    outline(P); return toCanvas(P);
  });
}
export function reedSprite(v, season) {
  return cached(`reed.${v % 3}.${season}`, () => {
    const P = Buf(10, 16), col = season === 3 ? 0xc8b88a : season === 2 ? 0x9a8a44 : 0x5a9a3a;
    for (const [x, h] of [[2, 9 + (v % 3)], [4, 13], [6, 11 + (v % 2)], [8, 8]]) { for (let y = 15 - h; y < 16; y++) put(P, x, y, y % 3 === 0 ? mul(col, 0.85) : col); if (season !== 3 && h > 10) { put(P, x, 15 - h, 0x6a4a2a); put(P, x, 16 - h, 0x6a4a2a); } }
    outline(P); return toCanvas(P);
  });
}
export function tuftSprite(v, season, dry) { return cached(`tuft.${v % 3}.${season}.${dry ? 1 : 0}`, () => { const P = Buf(7, 6), L = LEAF[dry && season < 3 ? 2 : season]; for (const [x, h] of [[1, 3], [3, 5], [5, 3]]) for (let y = 5 - h; y < 6; y++) put(P, x + (v % 2 === 0 && y < 3 ? 1 : 0), y, y < 2 ? L[2] : L[0]); return toCanvas(P); }); }
export function flowerSprite(v) { return cached(`flower.${v % 4}`, () => { const P = Buf(5, 5), c = [0xf0e070, 0xf4f4f0, 0xe88aa8, 0xa8a0e8][v % 4]; put(P, 2, 4, 0x4a8a30); put(P, 2, 3, 0x4a8a30); put(P, 2, 2, c); put(P, 1, 2, c); put(P, 3, 2, c); put(P, 2, 1, c); put(P, 2, 2, 0xf8e060); return toCanvas(P); }); }
export function carcassSprite(v) { return cached(`carcass.${v % 2}`, () => { const P = Buf(11, 5); rect(P, 1, 2, 9, 3, 0x6a4a3a); rect(P, 2, 1, 8, 1, 0x7a5a48); for (const x of [2, 4, 6, 8]) put(P, x, 4, 0xe8e0d0); put(P, 0, 3, 0xe8e0d0); outline(P); return toCanvas(P); }); }
export function ripple(f) { return cached(`rip.${f}`, () => { const P = Buf(9, 5); const r = 1 + f; for (let x = 4 - r - 1; x <= 4 + r + 1; x++) { put(P, x, 2, 0xe8f8ff); } return toCanvas(P); }); }

// ---------------------------------------------------------------- wildlife
// poses: 'walk' (2 frames), 'graze' (head down), 'rest', 'fly' (2 frames), 'swim' (2 frames), 'hop'. Returns { c, ax, ay } (anchor at the feet / body centre).
export function creatureSprite(sp, pose, frame) {
  return cached(`cr.${sp.id}.${pose}.${frame & 1}`, () => {
    const fn = { quad: quad, small: quad, bird: bird, fish: fish, insect: insect, amphi: frog, crab, none: insect }[sp.fam] || quad;
    return fn(sp, pose, frame & 1);
  });
}
const darken = (c, k) => mul(c, k);
function finishC(P, ax, ay) { outline(P); return { c: toCanvas(P), ax, ay, w: P.w, h: P.h }; }
function quad(sp, pose, f) {
  const L = sp.size, small = sp.fam === 'small', ll = small ? 2 : Math.max(2, Math.round(L * 0.26)), bh = small ? Math.max(3, L - 3) : Math.max(4, Math.round(L * 0.34)), Lb = small ? L - 1 : L - 3, W = L + 6, Hh = ll + bh + 7 + (sp.horns ? 3 : 0);
  const P = Buf(W, Hh), base = Hh - 1, x0 = 3, top = base - ll - bh + 1, [main, belly] = sp.col, dark = darken(main, 0.72);
  const lie = pose === 'rest', yb = lie ? base - bh + 1 : top;
  // legs (four): two phases of a walk
  if (!lie) for (let i = 0; i < 4; i++) { const x = x0 + (i < 2 ? 1 + i * 2 : Lb - 4 + (i - 2) * 2), up = pose === 'walk' && ((i + f) & 1) ? 1 : 0, ln = ll - up; for (let y = 0; y < ln; y++) put(P, x, base - y, i & 1 ? dark : mul(main, 0.85)); put(P, x, base - ln + 1, dark); }
  // body
  for (let y = 0; y < bh; y++) for (let x = 0; x < Lb; x++) { const edge = (y === 0 && (x === 0 || x === Lb - 1)) || (y === bh - 1 && (x === 0 || x === Lb - 1)); if (!edge) put(P, x0 + x, yb + y, y >= bh - 1 || (y === bh - 2 && bh > 5) ? belly : (x + y) % 5 === 0 ? mul(main, 1.08) : main); }
  if (sp.bulk) for (let x = 2; x < Lb - 2; x++) put(P, x0 + x, yb - 1, mul(main, 1.05));
  // head (front, lowered when grazing), neck, eye, ears, horns
  const hs = small ? 3 : Math.max(3, Math.round(L * 0.26)), hx = x0 + Lb - 1, grazing = pose === 'graze', hy = grazing ? yb + bh - hs + 1 : yb - 1;
  rect(P, hx, hy, hx + hs - 1, hy + hs - 1, main); put(P, hx + hs - 1, hy + hs - 1, 0x2a2018); if (!grazing) put(P, hx + hs - 2, hy, 0x1a1210); else put(P, hx + hs - 2, hy + 1, 0x1a1210);
  if (!small) { put(P, hx, hy - 1, dark); put(P, hx + 1, hy - 1, dark); }
  if (sp.horns && !grazing) { put(P, hx, hy - 2, 0xd8c8a0); put(P, hx - 1, hy - 3, 0xd8c8a0); put(P, hx + 2, hy - 2, 0xd8c8a0); put(P, hx + 3, hy - 3, 0xd8c8a0); }
  if (sp.id === 'grazer' && !grazing) { put(P, hx + 1, hy - 1, belly); }
  // tail
  if (sp.tail) { const ty = yb + 1; put(P, x0 - 1, ty, dark); put(P, x0 - 2, ty - 1, dark); put(P, x0 - 2, ty, belly); } else put(P, x0 - 1, yb + 1, belly);
  return finishC(P, (W >> 1) - 1, base);
}
function bird(sp, pose, f) {
  const L = sp.size, W = L + 8, flying = pose === 'fly', wide = sp.wide ? 2 : 0, leg = sp.leggy ? 5 : flying ? 0 : 2, bh = Math.max(3, Math.round(L * 0.34)), Hh = bh + leg + 9 + wide * 2;
  const P = Buf(W, Hh), [main, belly] = sp.col, base = Hh - 1, bx = 4, by = base - leg - bh + 1, Lb = L - 2;
  for (let y = 0; y < bh; y++) for (let x = 0; x < Lb; x++) { const dx = (x - Lb / 2 + 0.5) / (Lb / 2), dy = (y - bh / 2 + 0.5) / (bh / 2); if (dx * dx + dy * dy < 1.25) put(P, bx + x, by + y, y >= bh - 1 ? belly : main); }
  const hx = bx + Lb - 1, hy = by - 1 + (pose === 'graze' ? bh - 1 : 0); rect(P, hx, hy, hx + 2, hy + 2, main); put(P, hx + 2, hy + 1, 0x1a1210); put(P, hx + 3, hy + 2, sp.id === 'raptor' || sp.id === 'vulture' ? 0xe8c040 : 0xe8a030); if (sp.leggy) { put(P, hx + 3, hy + 2, 0xd8a040); put(P, hx + 4, hy + 3, 0xd8a040); put(P, hx + 1, hy + 3, main); put(P, hx + 1, hy + 4, main); }
  put(P, bx - 1, by + 1, mul(main, 0.75)); put(P, bx - 2, by + 2, mul(main, 0.75));
  if (flying) { const up = f === 0, wl = 4 + wide * 2; for (let i = 0; i < wl; i++) { put(P, bx + 3 + i, up ? by - 1 - i : by + 1 + (i >> 1), mul(main, 0.85)); put(P, bx + 2 + i, up ? by - 1 - i + 1 : by + 2 + (i >> 1), main); } }
  else { const lx = [bx + 3, bx + 5]; for (const x of lx) for (let y = 0; y < leg; y++) put(P, x + (pose === 'walk' && f && y === leg - 1 ? 1 : 0), base - y, 0xc89a50); }
  return finishC(P, (W >> 1) - 1, base - (flying ? 0 : 0));
}
function fish(sp, pose, f) {
  const L = sp.size + (sp.long ? 3 : 0), W = L + 5, bh = Math.max(3, Math.round(L * 0.3)), Hh = bh + 6, P = Buf(W, Hh), [main, belly] = sp.col, cy = 3 + (bh >> 1);
  for (let x = 0; x < L - 3; x++) { const t = x / (L - 3), th = Math.max(1, Math.round(bh * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 0.95)); for (let y = 0; y < th; y++) put(P, 2 + x, cy - (th >> 1) + y, y >= th - 1 ? belly : main); }
  const tx = 2 + L - 3, tw = f ? 2 : 1; for (let k = 0; k < 3; k++) { put(P, tx + k, cy - tw - (k >> 1) + (f ? 1 : 0), mul(main, 0.8)); put(P, tx + k, cy + tw + (k >> 1) - (f ? 0 : 1), mul(main, 0.8)); } put(P, tx, cy, mul(main, 0.9));
  put(P, 2 + L - 5, cy - 1, 0x1a1a1a); if (sp.fin) { for (let k = 0; k < 4; k++) put(P, 6 + k, cy - bh / 2 - 1 - (k < 2 ? k : 3 - k), mul(main, 0.7)); } else put(P, 5, cy - (bh >> 1) - 1, mul(main, 0.8));
  return finishC(P, W >> 1, cy);
}
function insect(sp, pose, f) { const P = Buf(7, 6), [main] = sp.col; put(P, 3, 3, main); put(P, 4, 3, 0x2a2a2a); put(P, 2, 3, main); const wing = 0xe8f4ff; if (f) { put(P, 2, 1, wing); put(P, 4, 1, wing); put(P, 3, 2, wing); } else { put(P, 1, 2, wing); put(P, 5, 2, wing); put(P, 3, 2, wing); } return { c: toCanvas(P), ax: 3, ay: 4, w: 7, h: 6 }; }
function frog(sp, pose, f) {
  const P = Buf(11, 9), [main, belly] = sp.col, up = pose === 'walk' && f;
  rect(P, 2, 4 - (up ? 1 : 0), 7, 6 - (up ? 1 : 0), main); rect(P, 3, 7 - (up ? 1 : 0), 6, 7 - (up ? 1 : 0), belly); put(P, 6, 3 - (up ? 1 : 0), 0xf0f0d0); put(P, 8, 3 - (up ? 1 : 0), 0xf0f0d0); put(P, 8, 4 - (up ? 1 : 0), 0x1a1a1a); rect(P, 8, 5 - (up ? 1 : 0), 9, 6 - (up ? 1 : 0), main);
  put(P, 1, 7, mul(main, 0.7)); put(P, 2, 8, mul(main, 0.7)); put(P, 4, 8, mul(main, 0.7)); put(P, 7, 8, mul(main, 0.7)); put(P, 3, 5, mul(main, 1.15)); put(P, 5, 4, mul(main, 1.15));
  return finishC(P, 5, 8);
}
function crab(sp, pose, f) {
  const P = Buf(11, 7), [main, belly] = sp.col; rect(P, 3, 3, 7, 5, main); put(P, 4, 3, mul(main, 1.15)); put(P, 6, 3, mul(main, 1.15)); put(P, 4, 2, 0x1a1a1a); put(P, 6, 2, 0x1a1a1a);
  const cl = f ? 1 : 0; put(P, 1, 2 - cl, belly); put(P, 0, 1 - cl, main); put(P, 1, 1 - cl, main); put(P, 9, 2 - (1 - cl), belly); put(P, 10, 1 - (1 - cl), main); put(P, 9, 1 - (1 - cl), main);
  for (const x of [2, 4, 6, 8]) put(P, x, 6, mul(main, 0.7)); put(P, 3, 6 - (f ? 0 : 1), mul(main, 0.7));
  return finishC(P, 5, 6);
}
