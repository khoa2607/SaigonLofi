// Scenery of the static world (C1c): shrubs, reeds, grass tufts and flowers, drawn in code (no external assets). Decoration only: nothing here is simulated. (Extracted from the
// E2 plant art; the animal sprites stay in src/evo/art.js and are not part of the application.)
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
