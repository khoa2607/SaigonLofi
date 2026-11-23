// Procedural pixel art for the land and its life: ground tiles (by era), mountains with the cave and the waterfall, trees,
// street furniture, people dressed for their era and animals. Buildings are in art-bld.js, vehicles in art-veh.js.
import { Buf, put, rect, outline, toCanvas, mix, mul, pick, H, TW, TH, HW, HH, INK, inDiamond, tileUV, Sprite, finish, packC, canvas } from './gfx.js';
import { vnoise, clamp } from './rng.js';
export { TW, TH, HW, HH } from './gfx.js';
export { glowSprite, mix, hex } from './gfx.js';

export const TILE_H = 16, TOP = 4;     // ground tiles are 24 x 16: 4 px of headroom above the diamond
const tileBuf = () => Buf(TW, TILE_H);
// ---------------------------------------------------------------- palettes (vibrant, after the reference image)
export const GRASS = [
  [0x67ae3e, 0x7cc04a, 0x58a036, 0x92d058, 0x4a8a30],     // spring
  [0x5ea438, 0x72b644, 0x509634, 0x88c654, 0x43822c],     // summer
  [0xa8a446, 0xbab050, 0x969440, 0xccb85a, 0x7e8038],     // autumn
  [0xd4dcd8, 0xe2e8e6, 0xc2ccc8, 0xf0f4f2, 0xaab8b2],     // winter (light snow)
];
const WATER = { deep: 0x2c74b0, mid: 0x3a8cc8, light: 0x5aa8dc, hi: 0xa8e0f4, foam: 0xe8f8ff, sand: 0xd8c68a, sand2: 0xc8b478 };
const SEA = [0x48b2d2, 0x379ac6, 0x2a7fb6, 0x2168a2];   // shallows to open sea
function grassPix(x, y, season, v) {
  const P = GRASS[season], n = vnoise(x / 3 + v * 7, y / 3, 11), r = H(x, y, v + 3);
  let c = n > 0.62 ? P[3] : n > 0.4 ? P[1] : P[0];
  if (r > 0.93) c = P[2]; else if (r < 0.04) c = P[4];
  if (season < 3 && r > 0.985) c = pick([0xf0e070, 0xf4f4f0, 0xe88aa8], H(x, y, v));   // wild flowers
  return c;
}
const ROADC = {   // surface colours per road level (1 footpath .. 7 smart street)
  1: [0xb8955e, 0xa8854e], 2: [0xa88a58, 0x987a4c], 3: [0x9c9488, 0x8a8478], 4: [0x6e6a66, 0x625e5a], 5: [0x5a5c60, 0x52545a], 6: [0x4e5258, 0x464a50], 7: [0x2c2a36, 0x24222e],
};
// ground tiles. opt: mask (bits 1 +x, 2 +y, 4 -x, 8 -y: neighbours of the same kind), frame, stage, era, packed...
export function groundTile(kind, v, season, opt = {}) {
  const P = tileBuf();
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    if (!inDiamond(x, y)) continue;
    const [u, w] = tileUV(x, y), gx = x + (v * 37) % 97, gy = y + (v * 53) % 89;   // (u, w): tile-local coordinates
    let c = grassPix(gx, gy, season, v & 3);
    if (kind === 'water' || kind === 'sea') {
      const m = opt.mask || 0, f = opt.frame || 0, edge = Math.min(m & 1 ? 1 - u : 9, m & 2 ? 1 - w : 9, m & 4 ? u : 9, m & 8 ? w : 9);
      const wave = Math.sin((gx * 0.7 + gy * 1.3) + f * 1.57) + Math.sin(gx * 0.31 - gy * 0.5 - f * 1.1);
      if (kind === 'sea') { const base = SEA[Math.min(3, opt.depth || 0)]; c = wave > 1.2 ? mix(base, 0xbfe8f8, 0.3) : wave < -1.1 ? mul(base, 0.86) : base; if (H(gx, gy + f * 7, 6) > 0.988) c = 0xe8f8ff; }
      else c = wave > 1.25 ? WATER.light : wave < -1.1 ? WATER.deep : WATER.mid;
      if (kind === 'water' && H(gx, gy + f * 7, 5) > 0.975) c = WATER.hi;
      if (season === 3 && edge > 0.2) c = mix(c, 0xc8e4f0, 0.35);
      if (edge < 0.12) c = edge < 0.06 ? (H(gx, gy, 2) > 0.5 ? WATER.sand : WATER.sand2) : WATER.foam;
      else if (edge < 0.2) c = mix(c, WATER.light, 0.5);
    } else if (kind === 'beach') {   // sand, wetter and darker towards the sea, with shells and drift lines
      const m = opt.mask || 0, wet = Math.min(m & 1 ? 1 - u : 9, m & 2 ? 1 - w : 9, m & 4 ? u : 9, m & 8 ? w : 9);
      c = H(gx, gy, 3) > 0.5 ? 0xe4d49c : 0xd8c88e; if (vnoise(gx / 2.5, gy / 2.5, 31) > 0.66) c = 0xeadcaa;
      if (wet < 0.35) c = mix(c, 0xb8a878, 0.55); if (H(gx, gy, 8) > 0.985) c = 0xf4ece0; if (wet > 0.7 && H(gx, gy, 9) > 0.93) c = grassPix(gx, gy, season, 1);
      if (season === 3) c = mix(c, 0xeef2f2, 0.3);
    } else if (kind === 'farm') {
      const st = opt.stage || 0, era = opt.era || 1, ou = opt.orient ? w : u, ow = opt.orient ? u : w, row = era >= 3 ? (Math.floor(ow * 8) % 2) : (Math.floor((ou + ow) * 4) % 2);   // furrows run one way or the other
      const soil = era >= 3 ? 0x8a5c38 : 0x7a5a3a;
      if (era >= 1 && era <= 2 && st <= 2) {   // rice paddies: flooded, then green, a raised dike around
        const dike = u < 0.08 || w < 0.08 || u > 0.94 || w > 0.94;
        const water = mix(0x6aa8c8, 0x8ac0d8, H(gx, gy, 3));
        c = dike ? 0x8a9a4a : st === 0 ? (H(gx, gy, 1) > 0.7 ? 0x9ad070 : water) : st === 1 ? (row ? 0x7ac050 : mix(water, 0x8ac860, 0.5)) : (row ? 0x6ab840 : 0x88cc58);
      } else {
        const crop = [[0x9ad070, soil], [0x7ac050, 0x5aa03a], [0x5aa83a, 0x76c04c], [0xe0c050, 0xd4a840], [0x9a8a5a, 0x8a7a4a], [0xb0a06a, 0x8a7448], [0x8a9a4a, 0x7a8a40]][st] || [0x7ac050, soil];
        c = row ? crop[0] : crop[1];
        if (st === 3 && H(gx, gy, 9) > 0.85) c = 0xf0d870;
        if (st === 6 && H(gx, gy, 4) > 0.6) c = grassPix(gx, gy, season, 1);
        if (era >= 6 && row) c = mix(c, 0x7a5aa0, 0.25);
      }
      if (opt.crop === 1 && st >= 2 && st <= 4) c = mix(c, 0xd8c060, 0.3); else if (opt.crop === 2 && st >= 2 && st <= 4) c = mix(c, 0x9a6ab0, 0.22);   // a different crop in some fields
      if (opt.ditch && (ou < 0.09 || (opt.ditch === 2 && ow < 0.07)) && !(era >= 1 && era <= 2 && st <= 2)) c = H(gx, gy, 3) > 0.7 ? 0x9ad0e8 : 0x5a98c0;   // an irrigation channel
      if (season === 3 && st !== 0) c = mix(c, 0xe8eeee, 0.55);
    } else if (kind === 'plot') {   // the ground of a building lot, by era
      const e = opt.era || 0;
      if (e <= 1) c = H(gx, gy, 4) > 0.5 ? 0xa88a5a : 0xb09464;
      else if (e === 2) c = ((Math.floor(u * 4) + Math.floor(w * 4)) & 1) ? 0xb0a898 : 0xa49c8c;
      else if (e === 3) c = (Math.floor(w * 6) % 2 === 0 && Math.floor(u * 12) % 3 === 0) ? 0x7a6e64 : ((Math.floor(u * 6) + Math.floor(w * 6)) & 1 ? 0x9c8a7a : 0x92806e);
      else if (e === 4) c = (u * 4 % 1 < 0.08 || w * 4 % 1 < 0.08) ? 0x9a968e : 0xbab6ac;
      else if (e === 5) c = (u * 4 % 1 < 0.06 || w * 4 % 1 < 0.06) ? 0xb8b8b0 : 0xd4d4cc;
      else c = (u * 4 % 1 < 0.06 || w * 4 % 1 < 0.06) ? 0x3a3a4a : 0x2a2a36;
      if (!opt.done) c = mix(c, 0x9a7a52, 0.5);
    } else if (kind === 'road') {
      const lvl = opt.level || 1, m = opt.mask || 0, col = ROADC[lvl];
      const ax = (m & 5) !== 0, ay = (m & 10) !== 0, cross = ax && ay, along = ax && !ay ? 'x' : ay && !ax ? 'y' : 'n';
      if (lvl <= 2) {   // dirt: a worn band, grass at the margins
        const dv = along === 'x' ? Math.abs(w - 0.5) : along === 'y' ? Math.abs(u - 0.5) : Math.min(Math.abs(w - 0.5), Math.abs(u - 0.5));
        const lim = lvl === 1 ? 0.22 : 0.36; c = dv < lim + (H(gx, gy, 3) - 0.5) * 0.12 ? (H(gx, gy, 5) > 0.5 ? col[0] : col[1]) : c;
        if (lvl === 2 && dv < 0.1 && H(gx, gy, 6) > 0.8) c = mul(col[1], 0.9);
        if (opt.overgrown && H(gx, gy, 8) > 0.6) c = grassPix(gx, gy, season, 2);
      } else {
        c = H(gx, gy, 5) > 0.5 ? col[0] : col[1];
        if (lvl === 3) { if ((Math.floor(u * 6) + Math.floor(w * 6 + (Math.floor(u * 6) & 1) * 0.5)) % 2 === 0) c = mul(c, 0.88); if (H(gx, gy, 9) > 0.9) c = mul(c, 1.12); }
        // sidewalks along the sides without a neighbouring road (from the industrial era)
        const side = (lvl >= 4) && ((!(m & 8) && w < 0.18) || (!(m & 2) && w > 0.82) || (!(m & 4) && u < 0.18) || (!(m & 1) && u > 0.82));
        const curb = (lvl >= 4) && ((!(m & 8) && w < 0.24) || (!(m & 2) && w > 0.76) || (!(m & 4) && u < 0.24) || (!(m & 1) && u > 0.76));
        if (side) c = lvl === 7 ? 0x3a3848 : lvl === 4 ? 0x9a9286 : 0xb8b4aa; else if (curb) c = lvl === 7 ? 0x6a5a8a : 0x8a8a86;
        if (lvl >= 5 && !side && !curb) {
          const lane = lvl === 7 ? 0x3cf0ff : lvl === 6 ? 0xf4f4f0 : 0xf0d860;
          if (along === 'x' && Math.abs(w - 0.5) < 0.04 && Math.floor(u * 6) % 2 === 0) c = lane;
          if (along === 'y' && Math.abs(u - 0.5) < 0.04 && Math.floor(w * 6) % 2 === 0) c = lane;
          if (cross) { const zx = (u < 0.22 || u > 0.78) && Math.floor(w * 10) % 2 === 0 && w > 0.25 && w < 0.75, zy = (w < 0.22 || w > 0.78) && Math.floor(u * 10) % 2 === 0 && u > 0.25 && u < 0.75; if (zx || zy) c = lvl === 7 ? 0x8a6aff : 0xf0f0ec; }
        }
        if (opt.overgrown) { if (H(gx, gy, 8) > 0.72) c = grassPix(gx, gy, season, 2); else if (H(gx, gy, 11) > 0.9) c = 0x2a2a2a; }
      }
      if (season === 3 && lvl <= 3) c = mix(c, 0xe8eeee, 0.45);
    } else if (kind === 'rail') {   // ballast, sleepers and two rails along the line
      const m = opt.mask || 0, alongX = (m & 5) !== 0 || !(m & 10), t = alongX ? w : u, s = alongX ? u : w, era = opt.era || 3;
      if (Math.abs(t - 0.5) < 0.34) { c = H(gx, gy, 3) > 0.5 ? 0x8a8278 : 0x7a7268; if (Math.floor(s * 8) % 2 === 0 && Math.abs(t - 0.5) < 0.3) c = era >= 4 ? 0xa8a49c : 0x5a3e2a; if (Math.abs(Math.abs(t - 0.5) - 0.17) < 0.035) c = era >= 5 ? 0xd8dce0 : 0x8a8e94; }
      if (opt.overgrown && H(gx, gy, 8) > 0.6) c = grassPix(gx, gy, season, 2);
    } else if (kind === 'runway') {
      c = H(gx, gy, 5) > 0.5 ? 0x4a4c52 : 0x44464c;
      if (opt.stage === 2) { if (Math.abs(w - 0.5) < 0.05 && Math.floor(u * 3) % 2 === 0) c = 0xf0f0ec; if (opt.edge && Math.abs(w - (opt.edge > 0 ? 0.92 : 0.08)) < 0.04) c = 0xf0f0ec; }
      else c = H(gx, gy, 5) > 0.5 ? 0xa8a8a2 : 0x9c9c96;
    } else if (kind === 'burnt') { const f = opt.fade || 0; c = mix(H(gx, gy, 6) > 0.7 ? 0x3a3028 : 0x4a3e34, c, f); }
    else if (kind === 'mud') c = mix(c, H(gx, gy, 6) > 0.5 ? 0x8a7a5a : 0x7a6a4a, 0.6);
    else if (kind === 'rock') { const n = vnoise(gx / 3, gy / 3, 13); c = n > 0.6 ? 0xb0a898 : n > 0.35 ? 0x9e978a : 0x8c8578; if (H(gx, gy, 3) > 0.9) c = grassPix(gx, gy, season, 1); }
    else if (kind === 'pit') c = mix(0x7a7268, 0x5e5850, Math.abs(u - 0.5) + Math.abs(w - 0.5));
    put(P, x, y + TOP, c);
  }
  return toCanvas(P);
}

// ---------------------------------------------------------------- mountains: one column per tile, cliffs with strata, a cave, a waterfall
export const LV = 4;   // pixels per mountain height level
const ROCK = { top: 0x9c9486, a: 0x8c8478, b: 0x7a7268, c: 0x6a635a, d: 0x585248 };
// kind: 'rock' | 'stream' ; falls: waterfall faces {left, right}; cave: draw the cave mouth on the left (+y) face
export function mountainSprite(h, v, season, kind, opt = {}) {
  const top = h * LV, B = Sprite(1, 1, top + 4, { pad: 1, frames: opt.frames || 1 });
  const snow = h >= 19, alp = h <= 9;
  B.box(0, 0, 0, 1, 1, top, ROCK.a, p => {
    if (p.face === 0) {
      if (kind === 'stream') { const f = (opt.frame || 0), wv = Math.sin(p.sx * 0.9 + p.sy * 1.4 + f * 1.6); return wv > 0.6 ? WATER.hi : wv < -0.5 ? WATER.deep : WATER.mid; }
      if (opt.mined) return H(p.sx, p.sy, v) > 0.5 ? 0xbcb4a2 : 0xa8a08e;   // a quarried bench: bare, pale stone
      if (snow && season !== 1) return H(p.sx, p.sy, v) > 0.25 ? 0xf0f4f8 : 0xc8d4dc;
      if (alp || H(p.sx >> 1, p.sy, v) > 0.45) return grassPix(p.sx, p.sy, season, 2);
      return H(p.sx, p.sy, v) > 0.5 ? ROCK.top : ROCK.a;
    }
    const z = p.zr, band = Math.floor((z + (v % 5)) / 5), n = vnoise(p.sx / 2, z / 3, v);
    let c = band % 3 === 0 ? ROCK.b : band % 3 === 1 ? ROCK.a : ROCK.c; if (n > 0.7) c = mul(c, 1.1); if (n < 0.2) c = ROCK.d;
    if ((p.sx + band) % 9 === 0 && H(p.sx, band, v) > 0.5) c = ROCK.d;                                           // cracks
    if (opt.mined) { c = mix(c, 0xd8cfba, 0.5); if (Math.floor(z) % 4 === 0) c = mul(c, 0.8); if (z > top - 2) return 0xcfc6b0; }   // cut faces in terraces, no grass
    else if (z > top - 3 && !snow) c = grassPix(p.sx, p.sy, season, 3);                                              // the grassy lip of the cliff
    if (snow && z > top - 4) c = 0xe8eef4;
    if (H(p.sx, Math.floor(z), v + 3) > 0.97 && z < top - 4 && season < 3) c = 0x4a8a3a;                       // tufts on ledges
    // waterfall: white water streaming down this face, animated
    if ((p.face === 1 && opt.falls & 1) || (p.face === 2 && opt.falls & 2)) {
      const along = p.a; if (along > 0.22 && along < 0.78) { const f = opt.frame || 0, s = (Math.floor(z * 0.6 + f * 2 + Math.floor(along * 12) * 1.7) % 5); return s === 0 ? WATER.light : s === 1 ? WATER.mid : s < 4 ? WATER.foam : WATER.hi; }
    }
    // the cave mouth: a dark arch on the valley side, firelight inside in the first era
    if (p.face === 1 && opt.cave) { const dx = (p.a - 0.5) / 0.32, dz = z / Math.min(top - 4, 20); if (dx * dx + dz * dz < 1 && z < top - 3 && dz >= 0) return dz < 0.45 && Math.abs(dx) < 0.4 && opt.fire ? [0x4a2a1a, 0xff9a40] : (dx * dx + dz * dz < 0.7 ? 0x1a1210 : 0x2a201a); }
    // a railway tunnel portal (the mouth of a line laid through the range; it stays when the line is abandoned): masonry frame, dark bore, track
    if (p.face === 1 && opt.tunnel) { const dx = Math.abs(p.a - 0.5) / 0.3, dz = z / 10; if (z < 12 && dx < 1.15 && dz <= 1.15) { if (dx < 0.82 && dz < 0.92) return z < 1.5 ? (Math.abs(p.a - 0.5) < 0.05 ? 0x9a948a : 0x2a2622) : [0x16110e, 0]; return opt.tunnel >= 5 ? 0xb8bcc0 : opt.tunnel >= 4 ? 0x8a8a86 : 0x7a6a5a; } }
    return c;
  });
  return finish(B, { edges: false });
}

// ---------------------------------------------------------------- trees (broadleaf, conifer, palm, bamboo, blossom)
const LEAF = [
  [0x2e7a34, 0x3f9a3e, 0x5cb84a, 0x8ad460],   // spring
  [0x2a7030, 0x388e3a, 0x52aa44, 0x7cc656],   // summer
  [0x9a4a1e, 0xc8702a, 0xe0a038, 0xf0cc5a],   // autumn
  [0x5a6a58, 0x7a8a76, 0xaab8aa, 0xf0f4f4],   // winter
];
const PINE = [[0x1e5a3a, 0x2a7448, 0x3a8e58, 0x5aaa70], [0x1c5434, 0x286c42, 0x368652, 0x529e68], [0x1e5a3a, 0x2a7448, 0x3a8e58, 0x5aaa70], [0x2a4a42, 0x3a6a5c, 0x7a9e94, 0xf0f4f4]];
const BLOSSOM = [0xc85a8a, 0xe88ab4, 0xf6b8d4, 0xffe0ee];
export const TREE_W = 34, TREE_H = 44, TREE_AX = 17, TREE_AY = 40;   // anchor = the base of the trunk
export function treeSprite(level, kind, variant, season) {
  const P = Buf(TREE_W, TREE_H), ax = TREE_AX, ay = TREE_AY, s = [0, 0.62, 0.82, 1][level] || 1;
  const blob = (cx, cy, r, pal, seed) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 1.1, d = Math.hypot(dx, dy) / r; const n = vnoise(x / 2.3 + seed, y / 2.3, seed); if (d > 1 + (n - 0.5) * 0.35) continue; const lit = (-dx - dy * 1.2) / r + n * 0.6; put(P, x, y, lit > 0.75 ? pal[3] : lit > 0.15 ? pal[2] : lit > -0.45 ? pal[1] : pal[0]); } };
  const trunk = (h, c = 0x6a4428) => { rect(P, ax - 1, ay - h, ax, ay, c); put(P, ax - 1, ay - h, mul(c, 1.2)); };
  if (kind === 'conifer') {
    const pal = PINE[season], h = Math.round(30 * s); trunk(4, 0x5a3a24);
    for (let i = 0; i < h; i++) { const y = ay - 3 - i, wdt = Math.round((1 - i / h) * 8 * s + 1 + ((h - i) % 6 < 2 ? 0 : 1)); for (let x = -wdt; x <= wdt; x++) { const k = x < -wdt * 0.3 ? 3 : x < wdt * 0.2 ? 2 : x < wdt * 0.7 ? 1 : 0; put(P, ax + x, y, (i % 6 === 0 && x > 0) ? pal[0] : pal[k]); } }
  } else if (kind === 'palm') {
    const h = Math.round(26 * s); for (let i = 0; i < h; i++) { const x = ax + Math.round(Math.sin(i / h * 1.6) * 3); put(P, x, ay - i, i % 3 ? 0x8a6a44 : 0x6a4a2e); put(P, x - 1, ay - i, 0x7a5a38); }
    const tx = ax + Math.round(Math.sin(1.6) * 3), ty = ay - h, pal = LEAF[Math.min(season, 1)];
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.5; for (let t = 0; t < 11 * s + 3; t++) { const x = tx + Math.cos(a) * t, y = ty + Math.sin(a) * t * 0.6 + t * t * 0.035; put(P, x, y, t < 4 ? pal[2] : pal[1]); put(P, x, y + 1, pal[0]); } }
    put(P, tx, ty + 1, 0x6a4a2a); put(P, tx + 1, ty + 2, 0x6a4a2a);
  } else if (kind === 'bamboo') {
    const pal = LEAF[Math.min(season, 2)];
    for (let k = 0; k < 6; k++) { const x0 = ax - 5 + k * 2 + (k % 2), h = Math.round((20 + H(k, variant, 3) * 12) * s); for (let i = 0; i < h; i++) put(P, x0 + Math.round(i * (k - 2.5) * 0.04), ay - i, i % 5 === 0 ? 0x6a8a3a : 0x9ab85a); }
    for (let i = 0; i < 22; i++) { const x = ax - 7 + H(i, variant, 5) * 14, y = ay - 10 - H(i, variant, 6) * 22 * s; for (let t = 0; t < 4; t++) put(P, x + t, y + t * 0.5, t < 2 ? pal[2] : pal[1]); }
  } else {
    const pal = kind === 'blossom' && season < 2 ? BLOSSOM : LEAF[season], r = 9 * s + 2;
    trunk(Math.round(8 * s) + 2, 0x5e3c24);
    if (season === 3 && kind !== 'blossom') { for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.4; for (let t = 0; t < r; t++) put(P, ax + Math.cos(a) * t, ay - 9 * s + Math.sin(a) * t, 0x5a4434); } blob(ax, ay - 9 * s - r * 0.9, r * 0.6, [0xa8b8b0, 0xc8d4d0, 0xe8eeee, 0xffffff], variant); }
    else { blob(ax - r * 0.35, ay - 8 * s - r * 0.7, r * 0.78, pal, variant); blob(ax + r * 0.4, ay - 8 * s - r * 0.6, r * 0.72, pal, variant + 1); blob(ax, ay - 8 * s - r * 1.15, r * 0.8, pal, variant + 2); }
  }
  outline(P); return toCanvas(P);
}
export const stumpSprite = v => { const P = Buf(12, 10); rect(P, 4, 5, 7, 8, 0x7a5638); rect(P, 4, 4, 7, 4, 0xc8a070); put(P, 5, 4, 0xe0c090); rect(P, 7, 5, 7, 8, 0x5a3e2a); if (v) rect(P, 1, 8, 2, 8, 0x6a4a30); outline(P); return toCanvas(P); };
export const snagSprite = v => { const P = Buf(12, 22), h = 10 + v * 4; for (let y = 0; y < h; y++) { const x = 6 + (y > h * 0.6 ? (v ? 1 : -1) : 0); put(P, x, 20 - y, y % 3 ? 0x2c2622 : 0x3a322c); put(P, x + 1, 20 - y, 0x221c18); } outline(P); return toCanvas(P); };
export function boulderSprite(v, season) {
  const B = Sprite(1, 1, 14, { pad: 2 }), r = 0.28 + (v % 3) * 0.05;
  B.field(0.5 - r - 0.05, 0.5 - r, 0, r * 2 + 0.1, r * 2, (lu, lv) => { const d = Math.hypot((lu - r) / r, (lv - r) / r); return d > 1 ? -1 : (9 + v * 1.5) * Math.sqrt(1 - d * d) * (0.8 + 0.2 * vnoise(lu * 9, lv * 9, v)); }, 0x9e978a, p => { const n = vnoise(p.sx / 2, p.sy / 2, v); return season === 3 && p.nz > 0.7 ? 0xeef2f4 : n > 0.6 ? 0xb0a898 : n < 0.3 ? 0x7a7268 : 0x968f82; });
  return finish(B, { edges: false });
}
// rubble of a collapsed early building (wood and stone); later buildings leave broken shells drawn by art-bld
export function ruinSprite(kind, v, age, season) {
  const P = Buf(24, 16), green = [0x4a7a3a, 0x5a8a44, 0x6a9a4e];
  for (let i = 0; i < 26; i++) { const x = 4 + H(i, v, 1) * 16, y = 5 + H(i, v, 2) * 8, c = H(i, v, 3) > 0.5 ? pick([0x9a948a, 0x8a847a, 0xa8a090], H(i, v, 4)) : pick([0x7a5a3a, 0x6a4a30], H(i, v, 5)); rect(P, x, y, x + 1 + (i % 2), y + 1, c); }
  const over = clamp(age / 60, 0, 1); for (let i = 0; i < 30 * over; i++) put(P, 3 + H(i, v, 7) * 18, 4 + H(i, v, 8) * 10, pick(green, H(i, v, 9)));
  outline(P); return toCanvas(P);
}
export function foundationSprite(v) {
  const P = Buf(24, 16);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { if (!inDiamond(x, y)) continue; const [u, w] = tileUV(x, y); if ((u < 0.14 || w < 0.14 || u > 0.86 || w > 0.86) && H(x, y, v) > 0.3) put(P, x, y + TOP, H(x, y, v + 1) > 0.5 ? 0x8a847a : 0x9a948a); }
  return toCanvas(P);
}

// ---------------------------------------------------------------- street furniture (lit at night)
// kind: 'torch' (medieval), 'gas' (industrial), 'lamp' (1980s), 'led' (modern), 'neon' (2088), 'pole' (telephone), 'signal' (traffic light)
export function propSprite(kind, v = 0) {
  const P = Buf(10, 30), E = Buf(10, 30), ax = 5, ay = 29;
  const pole = (h, c) => rect(P, ax, ay - h, ax, ay, c);
  const lamp = (x, y, c, e) => { put(P, x, y, c); put(E, x, y, e); };
  if (kind === 'torch') { pole(9, 0x6a4428); lamp(ax, ay - 10, 0xffa040, 0xffb050); lamp(ax, ay - 11, 0xffe080, 0xffd070); }
  else if (kind === 'gas') { pole(16, 0x2a2e2c); rect(P, ax - 1, ay - 19, ax + 1, ay - 17, 0x2a2e2c); lamp(ax, ay - 18, 0xfff0b0, 0xffe0a0); }
  else if (kind === 'lamp') { pole(20, 0x5a5c60); rect(P, ax, ay - 20, ax + 3, ay - 20, 0x5a5c60); lamp(ax + 3, ay - 19, 0xffe0a0, 0xffc870); }
  else if (kind === 'led') { pole(22, 0x9aa0a8); rect(P, ax - 3, ay - 22, ax, ay - 22, 0x9aa0a8); lamp(ax - 3, ay - 21, 0xf0f8ff, 0xe8f4ff); lamp(ax - 2, ay - 21, 0xf0f8ff, 0xe8f4ff); }
  else if (kind === 'neon') { pole(22, 0x3a3848); for (let i = 0; i < 18; i++) { const c = v % 2 ? 0x3cf0ff : 0xff3cc8; lamp(ax, ay - 4 - i, i % 4 === 0 ? c : 0x3a3848, i % 4 === 0 ? c : 0); } lamp(ax, ay - 23, 0xffffff, v % 2 ? 0x3cf0ff : 0xff3cc8); }
  else if (kind === 'pole') { pole(26, 0x6a5038); rect(P, ax - 3, ay - 24, ax + 3, ay - 24, 0x6a5038); rect(P, ax - 2, ay - 21, ax + 2, ay - 21, 0x6a5038); }
  else if (kind === 'cafe') { const c = [0xe84a4a, 0x2a8ad8, 0x3aa860][v % 3]; rect(P, ax - 1, ay - 4, ax + 1, ay - 4, 0x8a6a44); pole(9, 0x5a5a5a); rect(P, ax - 4, ay - 11, ax + 4, ay - 10, c); rect(P, ax - 3, ay - 12, ax + 3, ay - 12, mul(c, 1.15)); put(P, ax - 4, ay - 9, c); put(P, ax + 4, ay - 9, c); }
  else if (kind === 'signal') { pole(14, 0x3a3a3a); rect(P, ax - 1, ay - 19, ax + 1, ay - 14, 0x2a2a2a); lamp(ax, ay - 18, 0xe83a3a, v === 0 ? 0xff4040 : 0); lamp(ax, ay - 16, 0xe8b830, v === 1 ? 0xffc040 : 0); lamp(ax, ay - 15, 0x3ac85a, v === 2 ? 0x40ff70 : 0); }
  outline(P); let any = false; for (const p of E.u) if (p) { any = true; break; }
  return { c: toCanvas(P), e: any ? toCanvas(E) : null, ax, ay };
}

// ---------------------------------------------------------------- people (9 x 15), dressed for their era
const SKIN = [0xf0c8a0, 0xd8a878, 0xb88458, 0x8a5a38], HAIR = [0x2a1e18, 0x4a2e1e, 0x1e1a1a, 0x5a3a22, 0x8a7a5a];
const DRESS = [
  { top: [0x8a6a44, 0x9a7a50, 0x7a5a3a], bot: [0x6a4a2e], bare: 0.5, hat: [] },                                                         // hides
  { top: [0x3a4a6a, 0x5a4a3a, 0x8a6a4a, 0x2a2a2a, 0x6a7a5a], bot: [0x2a2a2a, 0x3a3a4a, 0x5a4a3a], hat: ['non', 'non', 'none'] },         // ao ba ba, conical hats
  { top: [0x9a3a2a, 0x3a5a8a, 0xc8a050, 0x6a3a6a, 0xe8e0d0], bot: [0x3a2a2a, 0x2a2a3a], hat: ['non', 'none', 'turban'] },                // robes and turbans
  { top: [0x3a3a3a, 0x5a4a3a, 0x4a5a6a, 0x8a3a3a, 0x6a6a5a], bot: [0x2a2a2a, 0x3a3a3a, 0x4a3a2a], hat: ['cap', 'tophat', 'none', 'cap'] },  // factory clothes, caps, top hats
  { top: [0xe84a4a, 0x4a8ae8, 0xf0d040, 0xf0f0f0, 0x4ab070, 0xe88ab0], bot: [0x3a4a7a, 0x3a3a4a, 0x8a7a5a], hat: ['none', 'none', 'non', 'helmet'] },  // shirts, jeans, helmets
  { top: [0x2a2a3a, 0xf0f0f0, 0x6a8ab0, 0xd8d0c0, 0x3a3a4a, 0xe86a5a], bot: [0x2a2a3a, 0x4a4a5a, 0xd8d0c0], hat: ['none'] },             // suits, casual
  { top: [0x1e1c2a, 0x2a2838, 0x3a2a4a, 0x1a2a3a], bot: [0x1a1a24, 0x2a2a3a], hat: ['none', 'hood', 'visor'], glow: [0xff3cc8, 0x3cf0ff, 0xffd060, 0xb070ff] },  // dark coats, neon trims
];
// A person is drawn in a 9 x 16 box, feet on the bottom row (anchor x 4, y 15), facing right; every pose is also pre-mirrored
// (people are symmetric enough; their light trims are mirrored with them so the emissive layer stays aligned).
// Poses: idle, walk (4 frames), work (2: a tool raised and lowered), carry (2: walking with a load), sit, talk (2), cheer (2), fish.
export const PERSON_W = 9, PERSON_H = 16, PERSON_AX = 4, PERSON_AY = 15;
const POSES = { idle: 1, walk: 4, work: 2, carry: 2, sit: 1, talk: 2, cheer: 2, fish: 1 };
export function personSprites(i, era) {
  const D = DRESS[era] || DRESS[1], skin = SKIN[i % 4], hair = HAIR[(i * 3) % 5], top = pick(D.top, H(i, 1, era)), bot = pick(D.bot, H(i, 2, era)), hat = pick(D.hat.length ? D.hat : ['none'], H(i, 3, era));
  const bare = D.bare && H(i, 4, 0) < D.bare, glow = D.glow ? pick(D.glow, H(i, 5, 6)) : 0, longHair = H(i, 7, 1) < 0.45, shoe = era >= 3 ? 0x2a2420 : mul(skin, 0.8);
  const load = era <= 0 ? 'meat' : era <= 2 ? 'basket' : era === 6 ? 'parcel' : 'box', tool = era <= 0 ? 'stick' : era <= 2 ? 'hoe' : 'hammer';
  const out = {};
  for (const pose in POSES) {
    out[pose] = [];
    for (let f = 0; f < POSES[pose]; f++) {
      const P = Buf(9, 16), E = Buf(9, 16);
      const L = (x, y, c) => put(P, x, y, c), G = (x, y, c) => { put(P, x, y, c); put(E, x, y, c); };
      // body offsets per pose: dy lowers the whole figure (sitting, bending), lean shifts the head forward
      const walk = pose === 'walk' || pose === 'carry', ph = walk ? f % 4 : 0, pass = walk && (ph === 1 || ph === 3);
      const dy = (pass ? 1 : 0) + (pose === 'sit' ? 3 : 0) + (pose === 'work' ? (f ? 2 : 1) : 0), lean = pose === 'work' ? (f ? 2 : 1) : 0;
      const t = bare ? skin : top, sh = bare ? mul(skin, 0.86) : mul(top, 0.82);
      // head (3 x 3) with hair, an eye facing right
      const hx = 3 + lean, hy = 1 + dy;
      rect(P, hx, hy, hx + 2, hy, hair); rect(P, hx, hy + 1, hx + 2, hy + 2, skin); L(hx, hy + 1, hair); L(hx + 2, hy + 1, mix(skin, 0x2a1e18, 0.55));
      if (longHair && hat !== 'helmet' && hat !== 'hood') { L(hx - 1, hy + 1, hair); L(hx - 1, hy + 2, hair); L(hx - 1, hy + 3, hair); }
      // torso (shoulders 5 wide), arms by pose
      const ty = 4 + dy;
      rect(P, 3 + Math.min(lean, 1), ty, 5 + Math.min(lean, 1), ty + 4, t); rect(P, 2 + Math.min(lean, 1), ty, 6 + Math.min(lean, 1), ty, t);
      if (bare) rect(P, 3, ty + 3, 5, ty + 4, bot);
      if (glow) { G(3 + Math.min(lean, 1), ty + 1, glow); G(5 + Math.min(lean, 1), ty + 3, glow); }
      const arm = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let k = 0; k <= n; k++) L(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), sh); L(x1, y1, skin); };
      if (pose === 'walk') { const s = [1, 0, -1, 0][ph]; arm(2, ty + 1, 2 - s, ty + 3); arm(6, ty + 1, 6 + s, ty + 3); }
      else if (pose === 'carry') {
        if (load === 'basket') { rect(P, 0, ty - 1, 8, ty - 1, 0x8a6a3a); rect(P, 0, ty, 1, ty + 2, 0xb89a5a); rect(P, 7, ty, 8, ty + 2, 0xb89a5a); arm(6, ty, 6, ty - 1); }
        else if (load === 'meat') { rect(P, 1, ty - 2, 7, ty - 1, 0x9a5a3a); L(1, ty - 2, 0xe8d8c0); L(7, ty - 1, 0xe8d8c0); arm(2, ty, 2, ty - 1); arm(6, ty, 6, ty - 1); }
        else { const c = load === 'parcel' ? 0x3a3848 : 0xa87a4a; rect(P, 5, ty + 1, 7, ty + 3, c); L(5, ty + 1, mul(c, 1.2)); if (load === 'parcel') G(6, ty + 2, 0x3cf0ff); arm(4, ty + 1, 5, ty + 2); }
      } else if (pose === 'work') {
        arm(5 + lean - 1, ty + 1, 6 + lean, ty + 3);
        const tc = tool === 'hoe' ? 0x8a6a44 : tool === 'stick' ? 0x7a5a3a : 0x5a5a60;
        if (f === 0) { L(7, ty - 1, tc); L(7, ty, tc); L(7, ty + 1, tc); L(8, ty - 1, tool === 'hammer' ? 0x8a8a90 : tc); }
        else { L(7, ty + 3, tc); L(8, ty + 4, tc); L(8, ty + 5, tool === 'hoe' ? 0x9a9a9a : tc); }
      } else if (pose === 'cheer') { const up = f ? 0 : 1; arm(2, ty, 1, ty - 3 + up); arm(6, ty, 7, ty - 3 + up); }
      else if (pose === 'talk') { arm(2, ty + 1, 2, ty + 3); if (f) arm(6, ty + 1, 7, ty); else arm(6, ty + 1, 6, ty + 3); }
      else if (pose === 'fish') { arm(6, ty + 1, 7, ty + 1); for (let k = 0; k < 6; k++) L(7 + Math.min(1, k >> 2), ty - k, 0x8a6a44); L(8, ty - 6, 0xe8e8e8); }
      else { arm(2, ty + 1, 2, ty + 3); arm(6, ty + 1, 6, ty + 3); }
      // legs (2 px apart) and feet
      const leg = era === 0 ? skin : bot, ly = ty + 5;
      if (pose === 'sit') { rect(P, 3, ly, 6, ly, leg); rect(P, 5, ly, 7, ly, leg); L(7, ly + 1, leg); L(7, ly + 2, shoe); L(6, ly + 2, shoe); }
      else {
        rect(P, 3, ly, 5, ly, leg);
        const st = walk ? [[2, 6], [4, 4], [6, 2], [4, 4]][ph] : [[3, 5], [3, 5]][0];
        const legLen = 15 - ly;
        for (const [lx0] of [[3], [5]]) { /* hips */ L(lx0, ly, leg); }
        const [fa, fb] = walk ? st : [3, 5];
        for (let k = 1; k <= legLen; k++) { const u = k / legLen; L(Math.round(3 + (fa - 3) * u), ly + k, leg); L(Math.round(5 + (fb - 5) * u), ly + k, leg); }
        L(fa, 15, shoe); L(fb, 15, shoe); if (walk && pass) { L(fa + 1, 15, shoe); }
      }
      // hats
      const by = dy, hx0 = lean;
      if (hat === 'non') { rect(P, 1 + hx0, by + 1, 7 + hx0, by + 1, 0xe8d498); rect(P, 2 + hx0, by, 6 + hx0, by, 0xd8c488); L(4 + hx0, by - 1 < 0 ? 0 : by - 1, 0xf0e0a8); }
      else if (hat === 'cap') { rect(P, 3 + hx0, by + 1, 5 + hx0, by + 1, 0x3a3a3a); L(6 + hx0, by + 1, 0x2a2a2a); }
      else if (hat === 'tophat') { rect(P, 3 + hx0, Math.max(0, by - 1), 5 + hx0, by + 1, 0x1a1a1a); rect(P, 2 + hx0, by + 1, 6 + hx0, by + 1, 0x1a1a1a); }
      else if (hat === 'turban') rect(P, 3 + hx0, by + 1, 5 + hx0, by + 1, 0xe8e0d0);
      else if (hat === 'helmet') rect(P, 2 + hx0, by + 1, 6 + hx0, by + 2, pick([0xe84a4a, 0xf0f0f0, 0x2a5ac8, 0xf0c030], H(i, 6, 4)));
      else if (hat === 'hood') { rect(P, 2 + hx0, by + 1, 5 + hx0, by + 4, top); L(6 + hx0, by + 1, top); }
      else if (hat === 'visor') { G(4 + hx0, by + 2, 0x3cf0ff); G(5 + hx0, by + 2, 0x3cf0ff); }
      if (era === 0 && i % 3 === 0 && pose !== 'carry' && pose !== 'work' && pose !== 'sit') { for (let k = 0; k < 12; k++) L(8, 2 + k + dy, 0x8a6a44); L(8, 1 + dy, 0xc8c0b0); }   // a spear
      if (era === 6 && i % 4 === 0 && (pose === 'walk' || pose === 'idle' || pose === 'talk')) { const c = glow || 0xff3cc8; rect(P, 1, dy, 7, dy, c); for (let x = 1; x <= 7; x++) put(E, x, dy, c); L(4, dy + 1, 0x3a3a4a); }   // a neon umbrella
      outline(P);
      let any = false; for (const p of E.u) if (p) { any = true; break; }
      const c = toCanvas(P), e = any ? toCanvas(E) : null;
      out[pose].push({ c, e, cf: flipCanvas(c), ef: e ? flipCanvas(e) : null });
    }
  }
  return out;
}
function flipCanvas(src) { const c = canvas(src.width, src.height), g = c.getContext('2d'); g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; }
// A delivery robot of 2088 (7 x 8): a wheeled box with a light; two frames (the light blinks).
export function robotSprite(f) {
  const P = Buf(9, 9), E = Buf(9, 9);
  rect(P, 1, 2, 7, 6, 0xd8dce4); rect(P, 1, 2, 7, 2, 0xf0f2f8); rect(P, 6, 3, 7, 6, 0xa8acb8); rect(P, 2, 4, 4, 4, 0x2a2838); put(P, 3, 4, f ? 0x3cf0ff : 0x2a8aa0); put(E, 3, 4, f ? 0x3cf0ff : 0);
  rect(P, 4, 0, 4, 1, 0x5a5a6a); put(P, 4, 0, f ? 0xff3cc8 : 0x8a3a6a); put(E, 4, 0, f ? 0xff3cc8 : 0);
  put(P, 2, 7, 0x2a2a30); put(P, 6, 7, 0x2a2a30); put(P, 2, 8, 0x1a1a20); put(P, 6, 8, 0x1a1a20);
  outline(P); return { c: toCanvas(P), e: toCanvas(E), cf: flipCanvas(toCanvas(P)), ef: flipCanvas(toCanvas(E)) };
}
// Crowd speck for far zoom (3 x 5): a dot of colour that still reads as a person in a crowd.
export function speckSprite(c) { const P = Buf(3, 5); put(P, 1, 0, 0x3a2a22); rect(P, 0, 1, 2, 3, c); put(P, 0, 4, 0x2a2a2a); put(P, 2, 4, 0x2a2a2a); return toCanvas(P); }
// ---------------------------------------------------------------- animals
export function deerSprite(f) { const P = Buf(18, 14), c = 0xa8784a, d = 0x7a5434, l = f ? 1 : -1;
  rect(P, 4, 4, 11, 7, c); rect(P, 4, 7, 11, 7, d); rect(P, 11, 2, 13, 5, c); rect(P, 13, 3, 14, 4, c); put(P, 14, 3, 0x2a1e18); rect(P, 12, 0, 12, 2, 0x8a6a44); put(P, 11, 0, 0x8a6a44); put(P, 13, 0, 0x8a6a44);
  for (const [x, dx] of [[5, l], [7, -l], [9, l], [11, -l]]) rect(P, x + dx, 8, x + dx, 12, d); put(P, 3, 4, 0xf4f0e8); put(P, 3, 5, 0xf4f0e8); outline(P); return toCanvas(P); }
export function buffaloSprite(f) { const P = Buf(20, 14), c = 0x4a4a50, d = 0x3a3a40, l = f ? 1 : -1;
  rect(P, 3, 4, 13, 8, c); rect(P, 3, 8, 13, 8, d); rect(P, 13, 4, 16, 7, c); put(P, 16, 6, 0x2a2a2e); rect(P, 12, 2, 13, 3, 0xd8d0c0); rect(P, 16, 2, 17, 3, 0xd8d0c0); put(P, 14, 4, 0xd8d0c0); put(P, 18, 3, 0xd8d0c0);
  for (const [x, dx] of [[4, l], [6, -l], [11, l], [13, -l]]) rect(P, x + dx, 9, x + dx, 12, d); put(P, 2, 5, d); outline(P); return toCanvas(P); }
export function birdSprite(f) { const P = Buf(9, 6); const w = f ? -1 : 1; rect(P, 3, 2, 5, 3, 0x3a3030); put(P, 2, 2 - w, 0x3a3030); put(P, 1, 2 - w * 2, 0x3a3030); put(P, 6, 2 - w, 0x3a3030); put(P, 7, 2 - w * 2, 0x3a3030); return toCanvas(P); }
export function fireSprite(f) { const P = Buf(10, 12), E = Buf(10, 12); const fl = [[0xd8501e, 0xff9a2e, 0xffe080]][0];
  rect(P, 1, 10, 8, 11, 0x5a4a3e); rect(P, 2, 9, 7, 9, 0x3a2a20);
  for (let i = 0; i < 14; i++) { const x = 3 + H(i, f, 1) * 4, y = 4 + H(i, f, 2) * 5 + (i % 3), c = y < 6 ? fl[2] : y < 8 ? fl[1] : fl[0]; put(P, x, y, c); put(E, x, y, c); }
  return { c: toCanvas(P), e: toCanvas(E) }; }
