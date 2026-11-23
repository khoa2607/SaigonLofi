// Architecture: one family of buildings per era (docs/ART_DIRECTION.md §5, §10). A building is a logical type plus the era it was
// built in; every era has its own materials, roof grammar, heights and lights, so the stage of a civilization reads from the skyline.
//   0 Prehistoric: hide tents, beehive huts            1 Early settlement: stilt houses, thatch, bamboo, mud brick, granaries
//   2 Medieval: tiled roofs with upturned eaves, plaster, brick, stone, pagodas, markets
//   3 Industrial: brick, slate, sawtooth factory halls, chimneys, iron and glass      4 1980s: concrete tube houses, slab blocks, signboards
//   5 Modern: glass skyscrapers, high-rises, a sky tower                               6 Cyberpunk 2088: megatowers, neon, holograms
import { Sprite, finish, mix, mul, pick, H, HW, HH } from './gfx.js';
import { clamp, vnoise } from './rng.js';

const nz = (c, p, seed = 1, k = 0.06) => mul(c, 1 + (H(p.sx, p.sy, seed) - 0.5) * 2 * k);
// ---------------------------------------------------------------- roof shapes (height fields over bw x bd, rise in px)
export const ROOF = {
  hip: (bw, bd, rise) => (lu, lv) => rise * Math.min(1, Math.min(lu, bw - lu, lv, bd - lv) / (Math.min(bw, bd) / 2)),
  gableU: (bw, bd, rise) => (lu, lv) => rise * (1 - Math.abs(lv - bd / 2) / (bd / 2)),
  gableV: (bw, bd, rise) => (lu, lv) => rise * (1 - Math.abs(lu - bw / 2) / (bw / 2)),
  pagoda: (bw, bd, rise, flare = 4) => (lu, lv) => {
    const half = Math.min(bw, bd) / 2, d = Math.min(1, Math.min(lu, bw - lu, lv, bd - lv) / half), du = Math.min(lu, bw - lu) / (bw / 2), dv = Math.min(lv, bd - lv) / (bd / 2);
    return rise * Math.pow(d, 0.62) + flare * Math.pow(1 - du, 5) * Math.pow(1 - dv, 5) + flare * 0.35 * (Math.pow(1 - du, 7) + Math.pow(1 - dv, 7)) * (1 - d);
  },
  cone: (bw, bd, rise, pow = 1) => (lu, lv) => { const r = Math.hypot(lu - bw / 2, lv - bd / 2) / (Math.min(bw, bd) / 2); return r > 1 ? -1 : rise * Math.pow(1 - r, pow); },
  dome: (bw, bd, rise) => (lu, lv) => { const r = Math.hypot(lu - bw / 2, lv - bd / 2) / (Math.min(bw, bd) / 2); return r > 1 ? -1 : rise * Math.sqrt(1 - r * r); },
  saw: (bw, bd, rise, n) => (lu, lv) => rise * ((lu * n / bw) % 1),
  barrelV: (bw, bd, rise) => (lu, lv) => { const t = (lu - bw / 2) / (bw / 2); return rise * Math.sqrt(Math.max(0, 1 - t * t)); },
  barrelU: (bw, bd, rise) => (lu, lv) => { const t = (lv - bd / 2) / (bd / 2); return rise * Math.sqrt(Math.max(0, 1 - t * t)); },
};
// ---------------------------------------------------------------- materials
const M = {
  thatch: (base = 0xcaa04c, seed = 3) => p => { const n = H(p.sx, p.sy, seed), s = vnoise(p.sx / 1.5 + seed, p.sy / 3, 7); let c = s > 0.62 ? mix(base, 0xf6dc8c, 0.32) : s < 0.32 ? mix(base, 0x6a4a22, 0.3) : base; if (n > 0.93) c = mix(c, 0xfff0b0, 0.4); if ((p.sy + (p.sx >> 2)) % 4 === 0) c = mul(c, 0.86); return c; },
  palm: (base = 0x6f9a3c) => p => { const s = (p.sx + p.sy * 2) % 5; return s === 0 ? mul(base, 0.7) : s === 2 ? mix(base, 0xb8d070, 0.3) : H(p.sx, p.sy, 4) > 0.9 ? 0x9a7a3a : base; },
  tiles: (base = 0xb4523a) => p => { const rib = (p.sx + ((p.sy >> 1) & 1)) % 3 === 0, row = p.sy % 3 === 0; return rib ? mul(base, 0.78) : row ? mul(base, 0.9) : H(p.sx, p.sy, 9) > 0.92 ? mix(base, 0xe08a60, 0.4) : base; },
  slate: (base = 0x5a6472) => p => ((p.sy % 3 === 0) ? mul(base, 0.8) : ((p.sx + (Math.floor(p.sy / 3) & 1) * 2) % 4 === 0) ? mul(base, 0.88) : nz(base, p, 5, 0.05)),
  metal: (base = 0x9aa4ac) => p => ((p.sx % 3 === 0) ? mul(base, 0.84) : base),
  brick: (base = 0xa84e36) => p => { const zr = Math.floor(p.z), a = Math.floor(p.a * 12); if (zr % 3 === 0) return mix(base, 0xd8c8b0, 0.45); if ((a + (Math.floor(zr / 3) & 1) * 3) % 6 === 0) return mix(base, 0xd8c8b0, 0.3); return nz(base, p, 11, 0.07); },
  plaster: (base = 0xece0c4) => p => nz(base, p, 13, 0.035),
  stone: (base = 0x9a948a) => p => { const zr = Math.floor(p.z), a = Math.floor(p.a * 12); if (zr % 4 === 0 || (a + (Math.floor(zr / 4) & 1) * 4) % 8 === 0) return mul(base, 0.8); return nz(base, p, 17, 0.08); },
  bamboo: (base = 0xc8b06a) => p => { const a = Math.floor(p.a * 12); let c = a % 2 ? base : mul(base, 0.86); if (Math.floor(p.zr) % 5 === 0) c = mul(c, 0.8); return c; },
  planks: (base = 0x8a5a36) => p => { const a = Math.floor(p.a * 12); return a % 3 === 0 ? mul(base, 0.72) : nz(base, p, 19, 0.06); },
  mud: (base = 0xb98d5c) => p => { const n = vnoise(p.sx / 3, p.sy / 3, 21); return n > 0.7 ? mul(base, 1.08) : n < 0.25 ? mul(base, 0.9) : base; },
  concrete: (base = 0xbdb8ae) => p => nz(base, p, 23, 0.04),
  dark: (base = 0x2c2a3c) => p => nz(base, p, 29, 0.05),
};
// ---------------------------------------------------------------- facades: walls with floors, bays and windows (lit at night)
const WARM = [0xffd27a, 0xffe2a0, 0xffc46a], COOL = [0xa8c8e8, 0x98b8e0, 0xd8d0b8], NEON = [0xff3cc8, 0x3cf0ff, 0xb070ff, 0xff9a30, 0x4cff9a, 0x3c8cff];
function facade(o) {
  const fh = o.floorH || 7, bay = o.bay || 0.34, g0 = o.base || 0, lit = o.lit ?? 0.55, seed = o.seed || 1, wx0 = o.wx0 ?? 0.22, wx1 = o.wx1 ?? 0.78, wy0 = o.wy0 ?? 2, wy1 = o.wy1 ?? fh - 1;
  return p => {
    if (p.face === 0) return o.roof;
    const a = p.a, zr = p.zr, len = p.len;
    let c = typeof o.wall === 'function' ? o.wall(p) : o.wall;
    if (o.door && p.face === o.door.face && Math.abs(a - o.door.at * len) < o.door.w / 2 && zr < (o.door.h || 8)) return o.door.c ?? 0x3a2a22;
    if (o.shop && zr < o.shop.h) return o.shop.fn(p);
    const zz = zr - g0; if (zz < 0) return o.plinth ?? c;
    const fl = Math.floor(zz / fh), fz = zz - fl * fh;
    if (o.floors && fl >= o.floors) return o.parapet ?? c;
    if (o.band && fz < 1) return o.band;
    if (a < (o.edge ?? 0.1) || a > len - (o.edge ?? 0.1)) return o.corner ?? c;
    const b = Math.floor(a / bay), fa = (a - b * bay) / bay;
    if (!(fa > wx0 && fa < wx1 && fz >= wy0 && fz < wy1)) return o.spandrel && fz >= wy1 ? o.spandrel : c;
    const on = H(b + p.face * 131, fl, seed) < lit, glass = o.glass ? o.glass(p, fz, fa) : (fz < wy0 + 1 ? 0x7c96b0 : 0x3a4658);
    if (o.frame && (fa < wx0 + 0.12 || fz < wy0 + 0.6)) return o.frame;
    const lc = o.litC ? (Array.isArray(o.litC) ? pick(o.litC, H(b, fl, seed + 7)) : o.litC) : pick(WARM, H(b, fl, seed + 7));
    return on ? [glass, lc] : glass;
  };
}
// a glass curtain wall: mullions, floor lines, sky reflection that darkens with height; offices lit at night
function curtain(o) {
  const fh = o.floorH || 6, glassA = o.glass || 0x5c9ccc, glassB = o.glass2 || 0x9fd2ee, seed = o.seed || 3, lit = (o.lit ?? 0.6) * 0.75, mull = o.mull ?? 0xd8e4ec, bay = o.bay || 0.25;
  return p => {
    if (p.face === 0) return o.roof;
    const zr = p.zr, fl = Math.floor(zr / fh), fz = zr - fl * fh, a = p.a;
    if (fz < 1) return o.band ?? mul(mull, 0.8);
    if (Math.abs(a / bay - Math.round(a / bay)) < 0.13) return mull;
    const t = clamp((p.z - (o.zRef || 0)) / (o.H || 120), 0, 1), diag = ((p.sx + p.sy * 0.5 + (o.sheen || 0)) % 40) / 40;
    let c = mix(glassB, glassA, 0.35 + 0.5 * t); if (diag < 0.12) c = mix(c, 0xf4fbff, 0.35); if (p.face === 2) c = mul(c, 0.95);
    const b = Math.floor(a / bay), on = H(b + p.face * 97, fl, seed) < lit;
    return on ? [c, pick(o.litC || COOL, H(b, fl, seed + 1))] : c;
  };
}
// cyberpunk skin: dark panels with strips of light, neon edges
function cyber(o) {
  const fh = o.floorH || 5, seed = o.seed || 5, base = o.base || 0x262438, neon = o.neon || NEON[0], neon2 = o.neon2 || NEON[1], lit = (o.lit ?? 0.7) * 0.62;
  return p => {
    if (p.face === 0) return o.roof ?? 0x1e1c2a;
    const a = p.a, len = p.len, zr = p.zr, fl = Math.floor(zr / fh), fz = zr - fl * fh;
    if (a < 0.06 || a > len - 0.06) return [mix(neon, 0xffffff, 0.2), neon];                                  // glowing vertical edges
    if (o.bands && fl % o.bands === 0 && fz < 1.2) return [mix(neon2, 0xffffff, 0.1), neon2];               // light bands
    if (fz < 1) return mul(base, 0.8);
    const b = Math.floor(a / 0.17), on = H(b + p.face * 53, fl, seed) < lit;
    if ((a / 0.17) % 1 < 0.3) return nz(base, p, seed, 0.05);
    const w = mix(base, 0x5a6a9a, 0.35);
    return on ? [w, mul(pick(o.litC || [0x9ad8ff, 0xffc07a, 0xff8ad8, 0xc8a8ff], H(b, fl, seed + 2)), 0.78)] : w;
  };
}
// animated hologram billboard frames (abstract glyph columns, scanning stripes, a koi silhouette in some frames)
function holo(seed, w, h, nf, palette) {
  return (lx, ly) => {   // lx 0..1 across, ly 0..1 down -> per-frame emissive colours
    const out = [];
    for (let f = 0; f < nf; f++) {
      const mode = (Math.floor(seed * 7) + f) % 3, c1 = palette[(f + Math.floor(seed * 5)) % palette.length], c2 = palette[(f + 2) % palette.length];
      let c = 0;
      if (lx < 0.06 || lx > 0.94 || ly < 0.04 || ly > 0.96) c = c1;
      else if (mode === 0) { const col = Math.floor(lx * 4), gl = H(col, Math.floor(ly * 9 + f * 0.5), seed * 100 + col) > 0.45; c = gl && (lx * 4 % 1) > 0.18 && (lx * 4 % 1) < 0.82 && (ly * 9 % 1) > 0.15 ? c1 : (Math.floor(ly * h + f * 3) % 7 === 0 ? mul(c2, 0.5) : 0); }
      else if (mode === 1) { const dx = lx - 0.5, dy = ly - 0.5 - 0.1 * Math.sin(f); const body = (dx * dx) / 0.09 + (dy * dy) / 0.02 < 1, tail = Math.abs(dx - 0.32) < 0.08 && Math.abs(dy) < 0.12; c = body || tail ? c1 : (Math.floor(ly * h) % 3 === 0 ? mul(c2, 0.35) : 0); }
      else { const band = Math.floor((ly + f / nf) * 6) % 2; c = band ? mix(c1, c2, lx) : mul(c2, 0.45); if (Math.abs(ly - 0.5) < 0.08 && (lx * 10 % 1) < 0.6) c = 0xffffff; }
      out.push(c);
    }
    return out;
  };
}
// helpers
const posts = (B, pts, z0, h, c = 0x6a4428, r = 0.06) => { for (const [x, y] of pts) B.box(x - r, y - r, z0, r * 2, r * 2, h, c); };
const corners = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
const mk = (w, d, zmax, frames) => Sprite(w, d, zmax, { frames });

// ================================================================ the catalogue
// Each designer draws into B (w x d footprint in tiles) and returns nothing. v = variant 0..999, s = seed.
const D = {}, B_FRAMES = {};
// ---------------------------------------------------------------- 0 prehistoric
D['shelter/0'] = (B, v) => {   // hide tent over poles, a drying rack
  const cx = 0.95, cy = 0.95;
  B.field(cx - 0.72, cy - 0.72, 0, 1.44, 1.44, ROOF.cone(1.44, 1.44, 17, 1.05), 0x9a7448, p => { const k = (Math.floor(Math.atan2(p.lv - 0.72, p.lu - 0.72) * 3) + 8) % 3; let c = k === 0 ? 0x8a6640 : k === 1 ? 0xa88454 : 0x9a7448; if (p.sy % 5 === 0) c = mul(c, 0.85); if (p.lv > 1.05 && Math.abs(p.lu - 0.72) < 0.16 && p.zr < 8) c = 0x2a1c14; return c; });
  for (const [dx, dy] of [[-0.12, -0.05], [0.1, -0.1], [0.02, 0.12]]) B.box(cx + dx - 0.03, cy + dy - 0.03, 15, 0.06, 0.06, 6, 0x5a3c24);
  posts(B, [[1.62, 0.3], [1.62, 1.1]], 0, 7, 0x6a4a2c, 0.045); B.box(1.58, 0.3, 6.5, 0.08, 0.8, 0.8, 0x6a4a2c); B.box(1.6, 0.45, 3.5, 0.05, 0.5, 3, 0xb89060);
};
D['house/0'] = (B, v) => {   // beehive hut: mud wall, conical thatch
  B.cyl(1, 1, 0, 0.62, 7, 0xb08458, p => (p.wall && Math.abs(p.ang - 1.2) < 0.32 && p.zr < 6) ? 0x2a1c14 : M.mud(0xb08458)(p));
  B.field(0.22, 0.22, 6, 1.56, 1.56, ROOF.cone(1.56, 1.56, 13, 0.9), 0xc49a4a, M.thatch(0xc49a4a, v));
};
// ---------------------------------------------------------------- 1 early settlement (bamboo, thatch, palm leaf, mud brick)
D['house/1'] = (B, v) => {
  const k = v % 3;
  if (k === 0) {   // stilt house (nha san): posts, a bamboo platform, bamboo walls, a big hip roof of thatch
    posts(B, [[0.3, 0.35], [1.7, 0.35], [0.3, 1.65], [1.7, 1.65], [1.0, 0.35], [1.0, 1.65]], 0, 6, 0x6a4428, 0.06);
    B.box(0.2, 0.25, 6, 1.6, 1.5, 1.2, 0xa88a50, M.bamboo(0xb09658));
    B.box(0.32, 0.4, 7.2, 1.36, 1.2, 8, 0xc8b06a, facade({ wall: M.bamboo(0xc6ae66), floorH: 8, bay: 0.45, wx0: 0.3, wx1: 0.7, wy0: 3, wy1: 6, lit: 0.6, seed: v, door: { face: 1, at: 0.35, w: 0.32, h: 7, c: 0x4a3020 }, frame: 0x7a5a30 }));
    B.field(0.05, 0.12, 14.5, 1.9, 1.76, ROOF.hip(1.9, 1.76, 13), 0xcaa04c, M.thatch(0xcaa04c, v));
    for (let i = 0; i < 4; i++) B.box(0.5 + i * 0.06, 1.66 + i * 0.12, 6 - i * 1.6, 0.25, 0.1, 0.7, 0x7a5430);   // ladder
  } else if (k === 1) {   // mud-brick house with a thatched gable roof
    B.box(0.25, 0.3, 0, 1.5, 1.4, 1.5, 0x8a8478, M.stone(0x8f887a));
    B.box(0.3, 0.35, 1.5, 1.4, 1.3, 8, 0xb88a5a, facade({ wall: M.mud(0xb98d5c), floorH: 8, bay: 0.5, wx0: 0.35, wx1: 0.65, wy0: 3, wy1: 6, seed: v, door: { face: 1, at: 0.55, w: 0.3, h: 7, c: 0x4a3020 }, frame: 0x6a4428 }));
    B.field(0.12, 0.2, 9.5, 1.76, 1.6, ROOF.gableU(1.76, 1.6, 11), 0xc49a48, M.thatch(0xc49a48, v + 1), { wall: p => M.mud(0xa47a4c)(p) });
  } else {   // palm-leaf hut on a low earth plinth, with a lean-to porch
    B.box(0.3, 0.3, 0, 1.4, 1.4, 1, 0x9a7a50);
    B.box(0.38, 0.38, 1, 1.24, 1.2, 7, 0xb8a060, facade({ wall: M.bamboo(0xbca464), floorH: 7, bay: 0.6, wx0: 0.4, wx1: 0.6, wy0: 3, wy1: 5, seed: v, door: { face: 1, at: 0.4, w: 0.28, h: 6, c: 0x3a2818 } }));
    B.field(0.15, 0.15, 7.5, 1.7, 1.6, ROOF.gableV(1.7, 1.6, 13), 0x7a9a3c, M.palm(0x7c9c40), { wall: p => M.bamboo(0xb09a5a)(p) });
    posts(B, [[0.5, 1.75], [1.4, 1.75]], 0, 6, 0x6a4428, 0.04); B.field(0.4, 1.55, 5.5, 1.1, 0.35, (lu, lv) => 2.5 * (1 - lv / 0.35), 0x8aa448, M.palm(0x86a446));
  }
};
D['shelter/1'] = (B, v) => { posts(B, [[0.4, 0.5], [1.6, 0.5]], 0, 9, 0x6a4428, 0.05); B.field(0.3, 0.4, 0, 1.4, 1.2, (lu, lv) => 9 * (1 - lv / 1.2), 0xb89a50, M.thatch(0xb89a50, v)); };
D['storage/1'] = (B, v) => {   // granary on stilts with rat guards
  posts(B, corners(0.45, 0.45, 1.55, 1.55), 0, 6, 0x6a4428, 0.06); for (const [x, y] of corners(0.45, 0.45, 1.55, 1.55)) B.box(x - 0.12, y - 0.12, 5, 0.24, 0.24, 0.8, 0x8a847a);
  B.box(0.38, 0.38, 6, 1.24, 1.24, 8, 0xa07a48, M.planks(0x9c7446));
  B.field(0.18, 0.18, 13.5, 1.64, 1.64, ROOF.hip(1.64, 1.64, 12), 0xcaa04c, M.thatch(0xc8a04e, v + 2));
};
D['well/1'] = (B, v) => {
  B.box(0.3, 0.3, 0, 1.4, 1.4, 0.8, 0x9a8a6a, M.stone(0x9a907c));
  B.cyl(1, 1, 0.8, 0.36, 4, 0x8a8278, p => p.top ? (Math.hypot(p.lu - 0.36, p.lv - 0.36) < 0.24 ? 0x2a5a78 : 0x9a948a) : M.stone(0x8f887c)(p));
  posts(B, [[0.68, 1], [1.32, 1]], 0.8, 10, 0x6a4428, 0.045); B.box(0.66, 0.96, 10.5, 0.7, 0.08, 0.8, 0x6a4428); B.box(0.97, 0.97, 6, 0.06, 0.06, 4.5, 0xc8b898); B.box(0.93, 0.93, 4.6, 0.14, 0.14, 1.6, 0x7a5a36);
  B.box(1.45, 1.4, 0.8, 0.3, 0.3, 3, 0x7a5a36, M.planks(0x7a5a36));
};
D['workshop/1'] = (B, v) => {   // open shed with a pottery kiln
  posts(B, corners(0.25, 0.3, 1.45, 1.6), 0, 9, 0x6a4428, 0.05);
  B.field(0.1, 0.15, 9, 1.5, 1.6, ROOF.gableU(1.5, 1.6, 7), 0xc49a48, M.thatch(0xc49a48, v), { wall: p => M.bamboo()(p) });
  B.box(0.4, 0.5, 0, 0.8, 0.4, 3, 0x8a6a40, M.planks(0x8a6a44)); B.box(0.5, 0.55, 3, 0.15, 0.15, 1.4, 0xa86a3a); B.box(0.8, 0.55, 3, 0.15, 0.15, 1.8, 0xb0703c);
  B.field(1.25, 1.1, 0, 0.7, 0.7, ROOF.dome(0.7, 0.7, 9), 0xa86a48, p => (p.wall || p.lv > 0.55 && Math.abs(p.lu - 0.35) < 0.1 && p.zr < 3) ? 0x3a2418 : M.mud(0xa86a48)(p));
};
// ---------------------------------------------------------------- 2 medieval / ancient (plaster, brick, stone, curved tile roofs)
const PLASTER = [0xefe4c8, 0xe8d6a8, 0xf0e8d8, 0xe6c79a], TILEC = [0xb4523a, 0x9a4632, 0xa85a3a, 0x6e5a4e];
D['house/2'] = (B, v) => {
  const k = v % 3, wall = pick(PLASTER, ((v >> 2) % 7) / 7), tile = pick(TILEC, ((v >> 3) % 5) / 5);
  if (k === 0) {   // courtyard house on a stone plinth, hip roof with upturned eaves
    B.box(0.12, 0.12, 0, 1.76, 1.76, 2, 0x8e887c, M.stone(0x948d80));
    B.box(0.25, 0.25, 2, 1.5, 1.5, 10, wall, facade({ wall: M.plaster(wall), floorH: 10, bay: 0.5, wx0: 0.3, wx1: 0.7, wy0: 3, wy1: 7, seed: v, frame: 0x6a3a24, door: { face: 1, at: 0.5, w: 0.34, h: 8, c: 0x7a2e22 }, glass: (p, fz) => (Math.floor(p.a * 12) % 2 ? 0x3a2a24 : 0x6a4a34) }));
    B.field(-0.02, -0.02, 11.5, 2.04, 2.04, ROOF.pagoda(2.04, 2.04, 11, 4), tile, M.tiles(tile));
    B.box(0.97, 0.97, 22, 0.08, 0.08, 2.5, 0x7a3a28);
  } else if (k === 1) {   // two-storey shophouse with a wooden balcony
    B.box(0.2, 0.3, 0, 1.6, 1.4, 16, wall, facade({ wall: M.plaster(wall), floorH: 8, bay: 0.4, wx0: 0.25, wx1: 0.75, wy0: 2, wy1: 6, seed: v, frame: 0x6a3a24, shop: { h: 7, fn: p => (Math.floor(p.a * 12) % 3 === 0 ? 0x5a3420 : 0x8a5434) }, glass: () => 0x4a3428 }));
    B.box(0.15, 1.7, 8, 1.7, 0.18, 0.8, 0x6a3a24); for (let i = 0; i < 7; i++) B.box(0.2 + i * 0.25, 1.82, 8.8, 0.05, 0.05, 3, 0x6a3a24); B.box(0.15, 1.8, 11.6, 1.7, 0.08, 0.5, 0x6a3a24);
    B.field(0.05, 0.15, 16, 1.9, 1.7, ROOF.gableU(1.9, 1.7, 9), tile, M.tiles(tile), { wall: p => M.plaster(wall)(p) });
    B.box(0.15, 1.75, 6.5, 1.7, 0.35, 0.6, 0x8a3a2a, M.tiles(0x9a4632));
  } else {   // red-brick house with a dark tiled gable
    B.box(0.25, 0.25, 0, 1.5, 1.5, 11, 0xa84e36, facade({ wall: M.brick(0xa04a34), floorH: 11, bay: 0.5, wx0: 0.32, wx1: 0.68, wy0: 4, wy1: 8, seed: v, frame: 0xe8dcc0, door: { face: 1, at: 0.3, w: 0.3, h: 8, c: 0x4a2a1e } }));
    B.field(0.1, 0.15, 11, 1.8, 1.7, ROOF.gableV(1.8, 1.7, 10), 0x5a4a44, M.tiles(0x5e4c46), { wall: p => M.brick(0x9a4632)(p) });
    B.box(1.3, 0.6, 15, 0.22, 0.22, 7, 0x8a4a34);
  }
};
D['shelter/2'] = D['shelter/1'];
D['storage/2'] = (B, v) => { B.box(0.15, 0.15, 0, 1.7, 1.7, 12, 0x9a948a, facade({ wall: M.stone(0x9e978a), floorH: 12, bay: 0.6, wx0: 0.4, wx1: 0.6, wy0: 6, wy1: 9, seed: v, lit: 0.1, door: { face: 1, at: 0.5, w: 0.5, h: 9, c: 0x5a3a24 } })); B.field(0.0, 0.05, 12, 2.0, 1.9, ROOF.gableU(2.0, 1.9, 9), 0x9a4632, M.tiles(0x9a4632), { wall: p => M.stone()(p) }); };
D['well/2'] = (B, v) => {
  B.box(0.1, 0.1, 0, 1.8, 1.8, 0.8, 0xa8a090, p => ((Math.floor(p.u * 4) + Math.floor(p.v * 4)) & 1 ? 0xb0a898 : 0x9c9486));
  B.cyl(1, 1, 0.8, 0.4, 4.5, 0x8a8478, p => p.top ? (Math.hypot(p.lu - 0.4, p.lv - 0.4) < 0.27 ? 0x2a5a78 : 0x9a948a) : M.stone(0x8f887c)(p));
  posts(B, corners(0.45, 0.45, 1.55, 1.55), 0.8, 11, 0x8a2e22, 0.05); B.field(0.25, 0.25, 11.5, 1.5, 1.5, ROOF.pagoda(1.5, 1.5, 7, 3), 0xa84a34, M.tiles(0xa84a34));
};
D['workshop/2'] = (B, v) => {   // forge: brick, tile roof, chimney
  B.box(0.2, 0.2, 0, 1.6, 1.6, 11, 0xa04a34, facade({ wall: M.brick(0x9c4832), floorH: 11, bay: 0.5, wx0: 0.3, wx1: 0.7, wy0: 4, wy1: 8, lit: 0.9, litC: [0xff9a40, 0xffb060], seed: v, door: { face: 1, at: 0.6, w: 0.5, h: 8, c: 0x2a1a14 } }));
  B.field(0.05, 0.1, 11, 1.9, 1.8, ROOF.gableU(1.9, 1.8, 8), 0x6a5048, M.tiles(0x6e544a), { wall: p => M.brick()(p) });
  B.box(1.3, 0.35, 11, 0.32, 0.32, 16, 0x8a4430, M.brick(0x8a4430));
};
D['market/2'] = (B, v) => {   // market hall: tiles on red columns, stalls with awnings
  posts(B, [[0.2, 0.2], [1.0, 0.2], [1.8, 0.2], [0.2, 1.8], [1.0, 1.8], [1.8, 1.8], [0.2, 1.0], [1.8, 1.0]], 0, 10, 0x9a2e24, 0.06);
  B.field(-0.05, -0.05, 10, 2.1, 2.1, ROOF.pagoda(2.1, 2.1, 9, 3.5), 0xa84a34, M.tiles(0xaa4c36));
  const aw = [0xd84a3a, 0x3a8ac8, 0xe8b830, 0x4aa060];
  for (let i = 0; i < 3; i++) { const x = 0.35 + i * 0.5; B.box(x, 1.25, 0, 0.4, 0.4, 3, 0x8a6a44, M.planks()); B.box(x + 0.05, 1.3, 3, 0.3, 0.3, 0.8, pick([0xe0a040, 0x7ab050, 0xd06040], (i + v) % 3 / 3)); B.field(x - 0.03, 1.2, 6, 0.46, 0.5, (lu, lv) => 2 * (1 - lv / 0.5), aw[(i + v) % 4], p => (Math.floor(p.lu * 12) % 2 ? aw[(i + v) % 4] : 0xf4ecd8)); posts(B, [[x, 1.65], [x + 0.4, 1.65]], 0, 6, 0x6a4a2c, 0.03); }
};
D['academy/2'] = (B, v) => {   // hall of learning: stone terrace, red pillars, a double roof
  B.box(0.05, 0.05, 0, 1.9, 1.9, 2.5, 0x9a948a, M.stone()); B.box(0.6, 1.95, 0, 0.8, 0.1, 1.2, 0x8a847a);
  posts(B, [[0.3, 0.3], [1.7, 0.3], [0.3, 1.7], [1.7, 1.7], [0.75, 1.7], [1.25, 1.7]], 2.5, 10, 0x9a2e24, 0.055);
  B.box(0.4, 0.4, 2.5, 1.2, 1.2, 10, 0xe8dcc0, facade({ wall: M.plaster(0xece2c8), floorH: 10, bay: 0.4, wx0: 0.25, wx1: 0.75, wy0: 2, wy1: 8, seed: v, glass: (p) => (Math.floor(p.a * 12) % 2 ? 0x6a3a24 : 0x8a5434), lit: 0.8 }));
  B.field(0.0, 0.0, 12.5, 2.0, 2.0, ROOF.pagoda(2.0, 2.0, 6, 3), 0x6a5a50, M.tiles(0x6a5a50));
  B.field(0.45, 0.45, 18, 1.1, 1.1, ROOF.pagoda(1.1, 1.1, 8, 3), 0x6a5a50, M.tiles(0x6a5a50));
  B.box(0.55, 0.55, 17.5, 0.9, 0.9, 1.5, 0x9a2e24);
};
// The grand temple complex: the medieval town's landmark, seen from anywhere in the valley (one per civilization; it outlives every era
// as heritage). A stone podium with steps, perimeter walls with tiled copings, a three-bay gate facing the town, a paved courtyard with a
// lantern-lined path, a bell pavilion and a drum pavilion, the main hall at the back and a seven-tier pagoda (~140 px) with a gilded spire.
D['temple/2'] = (B, v) => {
  const RED = 0x9a2e24, GOLD = 0xe0b040, LANTERN = [0xffb050, 0xffd27a];
  B.box(0.0, 0.0, 0, 4, 4, 1.6, 0xa8a090, p => (p.face === 0 ? ((Math.floor(p.u * 6) + Math.floor(p.v * 6)) & 1 ? 0xc4bcac : 0xb8b0a0) : M.stone(0xa49c8c)(p)));   // podium and paved court
  for (let k = 0; k < 3; k++) B.box(1.45 - k * 0.08, 3.98 + k * 0.0, 0, 1.1 + k * 0.16, 0.06, 1.6 - k * 0.5, 0x9a948a, M.stone(0xa49c8c));   // front steps
  B.box(1.85, 2.45, 1.6, 0.3, 1.5, 0.15, 0xd8d0c0);                                                                                       // the path to the pagoda
  const wall = (x, y, w, d) => { B.box(x, y, 1.6, w, d, 5, 0xe8d8b8, M.plaster(0xeadcc0)); B.box(x - 0.04, y - 0.04, 6.6, w + 0.08, d + 0.08, 1.4, 0x8a3a2a, M.tiles(0x9a4632)); };
  wall(0.05, 0.05, 3.9, 0.16); wall(0.05, 0.05, 0.16, 3.9); wall(3.79, 0.05, 0.16, 3.9); wall(0.05, 3.79, 1.35, 0.16); wall(2.6, 3.79, 1.35, 0.16);
  // the three-bay gate (two tiers of roof)
  posts(B, [[1.42, 3.86], [1.8, 3.86], [2.2, 3.86], [2.58, 3.86]], 1.6, 10, RED, 0.07);
  B.box(1.38, 3.7, 9.6, 1.24, 0.32, 2.2, RED, p => (p.face === 1 && p.zr > 0.6 && p.zr < 1.6 && Math.abs(p.u - 2) < 0.3 ? 0xe0b040 : undefined));
  B.field(1.2, 3.5, 11.8, 1.6, 0.66, ROOF.pagoda(1.6, 0.66, 4, 3.5), 0xb84a34, M.tiles(0xb84a34)); B.field(1.5, 3.62, 16.5, 1.0, 0.42, ROOF.pagoda(1.0, 0.42, 3.5, 3), 0xa84434, M.tiles(0xa84434));
  // the main hall at the back (left), a double roof
  B.box(0.35, 0.3, 1.6, 1.5, 1.05, 10, 0xe2d2b0, facade({ wall: M.plaster(0xeadcc0), floorH: 10, bay: 0.3, wx0: 0.3, wx1: 0.7, wy0: 2, wy1: 8, seed: v, lit: 0.85, litC: LANTERN, glass: () => 0x6a2a1c }));
  posts(B, [[0.4, 1.38], [0.8, 1.38], [1.2, 1.38], [1.6, 1.38]], 1.6, 9, RED, 0.05);
  B.field(0.18, 0.15, 11.6, 1.84, 1.38, ROOF.pagoda(1.84, 1.38, 6, 4), 0x6a4a3e, M.tiles(0x6a4a40)); B.field(0.5, 0.42, 17.5, 1.2, 0.8, ROOF.pagoda(1.2, 0.8, 5, 3.5), 0x7a3a2c, M.tiles(0x7a3a2c));
  // bell and drum pavilions in the front corners of the court
  for (const [x, y] of [[0.55, 2.95], [3.05, 2.2]]) { posts(B, [[x, y], [x + 0.42, y], [x, y + 0.42], [x + 0.42, y + 0.42]], 1.6, 8, RED, 0.04); B.box(x + 0.12, y + 0.12, 4, 0.2, 0.2, 2.5, 0x8a6a3a); B.field(x - 0.14, y - 0.14, 9.6, 0.72, 0.72, ROOF.pagoda(0.72, 0.72, 4, 3), 0xb84a34, M.tiles(0xb84a34)); B.field(x - 0.0, y - 0.0, 13.5, 0.44, 0.44, ROOF.pagoda(0.44, 0.44, 3, 2), 0xa84434, M.tiles(0xa84434)); }
  // stone lanterns along the path, an incense burner
  for (const y of [2.6, 3.15]) for (const x of [1.62, 2.38]) { B.box(x - 0.05, y - 0.05, 1.6, 0.1, 0.1, 3, 0x9a948a, M.stone()); B.box(x - 0.08, y - 0.08, 4.6, 0.16, 0.16, 1.6, 0xa8a090, p => (p.face && p.zr > 0.3 && p.zr < 1.2 ? [0x6a4a2a, LANTERN[0]] : undefined)); }
  B.cyl(2.0, 3.45, 1.6, 0.13, 2.2, 0x6a5a3a, p => (p.top ? [0x4a3a2a, 0xff8a30] : 0x7a6a4a));
  // the pagoda: seven tiers on a stone base, red balconies, upturned eaves, a gilded spire
  const cx = 2.35, cy = 1.75; B.box(cx - 0.85, cy - 0.85, 1.6, 1.7, 1.7, 3, 0x9a948a, M.stone());
  let z = 4.6, s = 1.5;
  for (let t = 0; t < 7; t++) {
    const h = t === 0 ? 14 : 12 - t * 0.6, o = s / 2;
    B.box(cx - o + 0.1, cy - o + 0.1, z, s - 0.2, s - 0.2, h, 0xf0e6d0, facade({ wall: M.plaster(0xf2e8d4), floorH: h, bay: 0.26, wx0: 0.28, wx1: 0.72, wy0: 2.5, wy1: h - 2.5, seed: v + t, lit: 0.85, litC: LANTERN, glass: () => RED, frame: RED }));
    for (const [px, py] of [[cx - o + 0.1, cy + o - 0.16], [cx + o - 0.16, cy - o + 0.1], [cx + o - 0.16, cy + o - 0.16]]) B.box(px, py, z, 0.06, 0.06, h, RED);   // red corner pillars
    B.box(cx - o + 0.04, cy - o + 0.04, z + h - 1.6, s - 0.08, s - 0.08, 0.9, RED);                                                                     // balcony rail
    const rs = s + 0.8 - t * 0.03; B.field(cx - rs / 2, cy - rs / 2, z + h, rs, rs, ROOF.pagoda(rs, rs, 6 - t * 0.4, 6.5 - t * 0.4), 0xb44432, p => { const c = M.tiles(t % 2 ? 0xb84a36 : 0xa8402e)(p); return !p.wall && p.zr < 0.9 ? GOLD : c; });
    z += h + 4.6; s *= 0.86;
  }
  B.box(cx - 0.05, cy - 0.05, z - 2, 0.1, 0.1, 16, GOLD); for (let k = 0; k < 4; k++) B.box(cx - 0.11, cy - 0.11, z + 1.5 + k * 2.6, 0.22, 0.22, 1.1, 0xf0c848, () => [0xf0c848, k === 3 ? 0xffd27a : 0]);
};
// ---------------------------------------------------------------- 3 industrial (brick, slate, iron, glass, chimneys)
const BRICK = [0xa04a34, 0x8e4232, 0xb0583c, 0x7e3e30];
D['house/3'] = (B, v) => {   // brick row house: two storeys, slate roof, chimneys
  const br = pick(BRICK, (v % 4) / 4);
  B.box(0.2, 0.2, 0, 1.6, 1.6, 16, br, facade({ wall: M.brick(br), floorH: 8, bay: 0.4, wx0: 0.3, wx1: 0.7, wy0: 2, wy1: 7, seed: v, frame: 0xe8e0d0, door: { face: 1, at: 0.25, w: 0.24, h: 7, c: 0x2a3a3a }, band: mix(br, 0xe8dcc0, 0.4) }));
  B.field(0.12, 0.15, 16, 1.76, 1.7, ROOF.gableU(1.76, 1.7, 10), 0x56606e, M.slate(), { wall: p => M.brick(br)(p) });
  B.box(0.3, 0.75, 20, 0.22, 0.24, 9, 0x8a4232, M.brick(0x8a4232)); B.box(1.5, 0.75, 20, 0.22, 0.24, 9, 0x8a4232, M.brick(0x8a4232));
  B.box(0.85, 1.55, 18, 0.35, 0.25, 4, 0xe8e0d0); B.field(0.82, 1.52, 22, 0.42, 0.3, ROOF.gableV(0.42, 0.3, 3), 0x56606e, M.slate());
};
D['apartment/3'] = (B, v) => {   // tenement: four storeys of brick, flat roof bristling with chimney pots, an iron fire escape
  const br = pick(BRICK, ((v >> 1) % 4) / 4), h = 30 + (v % 2) * 6;
  B.box(0.12, 0.12, 0, 1.76, 1.76, h, br, facade({ wall: M.brick(br), floorH: 7, bay: 0.32, wx0: 0.28, wx1: 0.72, wy0: 2, wy1: 6, seed: v, frame: 0xd8d0c0, door: { face: 1, at: 0.5, w: 0.26, h: 6, c: 0x2a2a2a }, band: mix(br, 0xe8dcc0, 0.35), lit: 0.6 }));
  B.box(0.08, 0.08, h, 1.84, 1.84, 2, mix(br, 0xe8dcc0, 0.3));
  for (let i = 0; i < 5; i++) B.box(0.3 + i * 0.32, 0.3 + (i % 2) * 1.1, h, 0.16, 0.16, 5 + (i % 3), 0x7a3a2c);
  for (let f = 1; f < Math.floor(h / 7); f++) { B.box(1.9, 0.5, f * 7, 0.18, 0.9, 0.5, 0x2a2c30); for (let i = 0; i < 4; i++) B.box(2.04, 0.52 + i * 0.28, f * 7, 0.03, 0.03, 3, 0x2a2c30); }
};
D['storage/3'] = (B, v) => { const br = pick(BRICK, ((v >> 2) % 4) / 4); B.box(0.1, 0.1, 0, 1.8, 1.8, 22, br, facade({ wall: M.brick(br), floorH: 11, bay: 0.45, wx0: 0.3, wx1: 0.7, wy0: 3, wy1: 9, seed: v, frame: 0x3a3a3a, lit: 0.3, door: { face: 1, at: 0.5, w: 0.45, h: 10, c: 0x3a2a22 } })); B.field(0.02, 0.05, 22, 1.96, 1.9, ROOF.gableV(1.96, 1.9, 9), 0x56606e, M.slate(), { wall: p => M.brick(br)(p) }); B.box(0.9, 1.9, 24, 0.2, 0.4, 0.6, 0x2a2a2a); };
D['market/3'] = (B, v) => {   // covered arcade: brick piers and a glass barrel roof
  B.box(0.1, 0.1, 0, 1.8, 1.8, 14, 0xa84e36, facade({ wall: M.brick(0xa4503a), floorH: 14, bay: 0.45, wx0: 0.15, wx1: 0.85, wy0: 1, wy1: 11, seed: v, lit: 0.8, frame: 0x2a3a30, glass: (p, fz) => (fz > 7 ? 0x6a9ab0 : 0x3a4a48) }));
  B.field(0.15, 0.1, 14, 1.7, 1.8, ROOF.barrelV(1.7, 1.8, 7), 0x8ab8c8, p => (Math.floor(p.lv * 12) % 3 === 0 ? 0x2a3a30 : mix(0x8ab8c8, 0xe8f4f8, (p.sy % 5) / 8)));
};
D['academy/3'] = (B, v) => {   // school: stone, symmetrical, a pediment and a bell cupola
  B.box(0.1, 0.15, 0, 1.8, 1.7, 18, 0xd8ccb0, facade({ wall: M.stone(0xd4c8ac), floorH: 9, bay: 0.36, wx0: 0.3, wx1: 0.7, wy0: 2, wy1: 7, seed: v, frame: 0xf0e8d8, door: { face: 1, at: 0.5, w: 0.3, h: 8, c: 0x4a3a2e } }));
  B.field(0.05, 0.1, 18, 1.9, 1.8, ROOF.hip(1.9, 1.8, 7), 0x56606e, M.slate());
  B.box(0.8, 0.8, 22, 0.4, 0.4, 6, 0xe8e0d0); B.field(0.75, 0.75, 28, 0.5, 0.5, ROOF.cone(0.5, 0.5, 5), 0x4a7a6a);
};
D['factory/3'] = (B, v) => {   // steam factory: brick halls with sawtooth roofs, tall chimneys, a water tank, coal heaps
  B.box(0.0, 0.0, 0, 4, 4, 0.4, 0x6a6460, p => (H(p.sx, p.sy, 3) > 0.7 ? 0x5a5450 : 0x6e6864));
  const hall = (x, y, w, d, h) => { B.box(x, y, 0, w, d, h, 0xa04a34, facade({ wall: M.brick(0x9c4632), floorH: h, bay: 0.4, wx0: 0.25, wx1: 0.75, wy0: 3, wy1: h - 3, seed: v + x, lit: 0.8, litC: [0xffb060, 0xffc870], frame: 0x3a3a3a, glass: (p, fz) => (fz > h - 7 ? 0x5a6a6a : 0x3a4040) }));
    B.field(x, y, h, w, d, ROOF.saw(w, d, 7, Math.round(w * 2.2)), 0x56606e, p => (p.wall ? (H(p.sx >> 1, p.sy >> 1, 7) < 0.3 ? [0x8ab0c0, 0xc89850] : 0x7a98a8) : M.slate(0x5a6470)(p))); };
  hall(0.2, 0.3, 2.6, 1.6, 18); hall(0.2, 2.2, 2.0, 1.5, 15);
  for (const [x, y, h] of [[3.2, 0.6, 72], [3.3, 1.5, 84], [2.7, 3.3, 60]]) { B.cyl(x, y, 0, 0.2, h, 0x8a3e2e, p => p.top ? 0x1a1414 : (p.zr > h - 6 && p.zr < h - 3) ? 0x2a2420 : M.brick(0x8a3e2e)(Object.assign(p, { a: p.a }))); }
  posts(B, corners(2.6, 2.4, 3.1, 2.9), 0, 14, 0x3a3a40, 0.04); B.cyl(2.85, 2.65, 14, 0.32, 7, 0x6a5a48, M.planks(0x7a6450));
  B.field(3.2, 2.2, 0, 0.75, 1.0, ROOF.dome(0.75, 1.0, 5), 0x24222a, p => (H(p.sx, p.sy, 9) > 0.8 ? 0x3a3840 : 0x1e1c22));
};
D['station/3'] = (B, v) => {   // railway station: brick hall, a clock tower, an iron-and-glass train shed over the platforms
  B.box(0.0, 0.0, 0, 4, 4, 0.5, 0x9a948a, M.stone(0xa09a90));
  for (let i = 0; i < 5; i++) posts(B, [[0.15, 0.3 + i * 0.85], [1.35, 0.3 + i * 0.85]], 0.5, 12, 0x2e3a36, 0.04);
  B.field(0.05, 0.1, 12, 1.4, 3.8, ROOF.barrelV(1.4, 3.8, 8), 0x8ab0bc, p => ((Math.floor(p.lv * 6) % 2 === 0 && p.lv * 6 % 1 < 0.15) || Math.floor(p.lu * 12) % 4 === 0 ? 0x2e3a36 : mix(0x9ac4d0, 0xe8f6fa, ((p.sy % 6) / 10))));
  B.box(1.7, 0.4, 0.5, 2.1, 3.2, 16, 0xa84e36, facade({ wall: M.brick(0xaa5038), floorH: 8, bay: 0.4, wx0: 0.3, wx1: 0.7, wy0: 2, wy1: 7, seed: v, frame: 0xe8e0d0, band: 0xd8ccb0, door: { face: 1, at: 0.5, w: 0.5, h: 8, c: 0x3a2a22 } }));
  B.field(1.6, 0.3, 16.5, 2.3, 3.4, ROOF.hip(2.3, 3.4, 7), 0x56606e, M.slate());
  B.box(2.4, 3.0, 0.5, 0.75, 0.75, 38, 0xa84e36, facade({ wall: M.brick(0xa84e36), floorH: 38, bay: 0.75, wx0: 0.25, wx1: 0.75, wy0: 26, wy1: 33, seed: v, lit: 1, litC: 0xfff0c0, glass: (p, fz) => (Math.abs(fz - 29.5) < 1 ? 0x2a2a2a : 0xf4ecd8) }));
  B.field(2.35, 2.95, 38.5, 0.85, 0.85, ROOF.hip(0.85, 0.85, 9), 0x4a7a6a);
};
D['park/3'] = (B, v) => {   // public garden: iron railings, a fountain, gas lamps (trees are drawn as tree sprites by the renderer)
  for (let i = 0; i < 9; i++) { B.box(0.05 + i * 0.235, 0.05, 0, 0.03, 0.03, 4, 0x2a2e2c); B.box(0.05, 0.05 + i * 0.235, 0, 0.03, 0.03, 4, 0x2a2e2c); }
  B.box(0.05, 0.05, 3.5, 1.9, 0.03, 0.5, 0x2a2e2c); B.box(0.05, 0.05, 3.5, 0.03, 1.9, 0.5, 0x2a2e2c);
  B.cyl(1, 1, 0, 0.35, 1.5, 0xa8a090, p => p.top ? (Math.hypot(p.lu - 0.35, p.lv - 0.35) < 0.27 ? 0x4a9ac8 : 0xb0a898) : M.stone(0xa8a090)(p)); B.box(0.96, 0.96, 1.5, 0.08, 0.08, 4, 0xb0a898);
  posts(B, [[1.8, 1.8]], 0, 11, 0x2a2e2c, 0.03); B.box(1.75, 1.75, 11, 0.1, 0.1, 2, 0xf0e0a0, () => [0xf0e0a0, 0xffe6a0]);
};
// ---------------------------------------------------------------- 4 the 1980s (concrete tube houses, slab blocks, signboards, water tanks)
const PASTEL = [0xf2d27a, 0xf0a8a0, 0x9fd8c0, 0x9cc4e8, 0xf4f0e4, 0xe8b880, 0xc8a8d8, 0xb8d890];
const SIGN = [0xe83a3a, 0x2a6ad8, 0xf0c030, 0x30a060, 0xe86a20, 0xd83a8a];
function tank(B, x, y, z) { B.cyl(x, y, z + 2, 0.12, 4, 0xd8dce0, p => (p.top ? 0xb8bcc0 : mix(0xe8ecf0, 0x9aa0a8, 0.5 - (p.side || 0) * 0.4))); B.box(x - 0.1, y - 0.1, z, 0.2, 0.2, 2, 0x6a6a6a); }
function antenna(B, x, y, z, h = 10) { B.box(x, y, z, 0.03, 0.03, h, 0x4a4a50); for (let i = 0; i < 3; i++) B.box(x - 0.12 + i * 0.02, y, z + h - 2 - i * 2, 0.26 - i * 0.04, 0.03, 0.4, 0x4a4a50); }
function signboard(B, x, y, z, w, col, face = 1, seed = 1) {   // a shop sign on the street face, lit at night
  const glyph = p => { const g = H(Math.floor(p.a * 8), Math.floor(p.zr), seed) > 0.55 && Math.floor(p.zr) % 3 !== 0; return g ? [0xf8f4e8, mix(col, 0xffffff, 0.5)] : [col, mul(col, 0.9)]; };
  if (face === 1) B.box(x, y, z, w, 0.06, 3.5, col, glyph); else B.box(x, y, z, 0.06, w, 3.5, col, glyph);
}
function tubeHouse(B, x, y, w, d, floors, col, v) {
  const h = floors * 7 + 2;
  B.box(x, y, 0, w, d, h, col, facade({ wall: M.plaster(col), floorH: 7, base: 2, bay: w / 2, wx0: 0.2, wx1: 0.8, wy0: 2, wy1: 6, seed: v, frame: mul(col, 0.7), shop: { h: 6, fn: p => (p.face === 1 ? (Math.floor(p.zr) % 2 ? 0x8a8a90 : 0x6a6a72) : M.plaster(col)(p)) }, lit: 0.6 }));
  for (let f = 1; f < floors; f++) { B.box(x + 0.05, y + d, 2 + f * 7, w - 0.1, 0.2, 0.6, mul(col, 0.85)); B.box(x + 0.05, y + d + 0.17, 2.6 + f * 7, w - 0.1, 0.03, 2.4, 0x4a4a50, p => (Math.floor(p.a * 12) % 2 ? -1 : 0x4a4a50)); if (H(f, v, 3) > 0.5) B.box(x + 0.1 + H(f, v, 4) * (w - 0.4), y + d + 0.02, 2.6 + f * 7, 0.18, 0.12, 2, 0x4a9a3a); }
  signboard(B, x + 0.05, y + d + 0.05, 6.2, w - 0.1, pick(SIGN, H(v, x, 9)), 1, v + x * 10);
  B.box(x - 0.02, y - 0.02, h, w + 0.04, d + 0.04, 1.2, mul(col, 0.9));
  tank(B, x + w * 0.5, y + 0.4, h + 1.2); if (H(v, x, 2) > 0.4) antenna(B, x + w * 0.3, y + d - 0.4, h + 1.2, 9);
}
D['house/4'] = (B, v) => {   // two narrow tube houses (nha ong) side by side, different heights and colours
  tubeHouse(B, 0.1, 0.15, 0.88, 1.65, 3 + (v % 3), pick(PASTEL, (v % 8) / 8), v);
  tubeHouse(B, 1.02, 0.15, 0.88, 1.65, 2 + ((v >> 2) % 4), pick(PASTEL, ((v >> 3) % 8) / 8), v + 1);
};
D['shelter/4'] = (B, v) => { B.box(0.5, 0.5, 0, 1, 1, 8, 0x9cc4e8, facade({ wall: 0x9cc4e8, floorH: 8, bay: 0.5, wy0: 2, wy1: 6, seed: v })); B.box(0.45, 0.45, 8, 1.1, 1.1, 0.8, 0x7a8a9a); };
D['apartment/4'] = (B, v) => {   // five-storey slab block: balconies, laundry, air conditioners, water tanks on the roof
  const col = pick([0xe8e0cc, 0xd8d4c8, 0xf0dca0, 0xc8d8d0], (v % 4) / 4), floors = 5 + (v % 2), h = floors * 7 + 2;
  B.box(0.12, 0.12, 0, 1.76, 1.76, h, col, facade({ wall: M.concrete(col), floorH: 7, base: 2, bay: 0.3, wx0: 0.2, wx1: 0.8, wy0: 2, wy1: 6, seed: v, band: mul(col, 0.82), frame: 0x6a6a6a, door: { face: 1, at: 0.5, w: 0.3, h: 6, c: 0x3a3a3a }, lit: 0.62 }));
  for (let f = 1; f < floors; f++) { B.box(0.2, 1.88, 2 + f * 7, 1.6, 0.16, 2.5, mul(col, 0.9), p => (H(Math.floor(p.a * 6), f, v) > 0.8 ? pick([0xe84a4a, 0x4a8ae8, 0xf0f0f0, 0xe8c040], H(p.sx, f, 2)) : mul(col, 0.88))); if (f % 2) B.box(1.88, 0.3 + (f % 3) * 0.4, 3 + f * 7, 0.12, 0.25, 2, 0xd8d8d8); }
  B.box(0.08, 0.08, h, 1.84, 1.84, 1.5, mul(col, 0.85)); tank(B, 0.5, 0.5, h + 1.5); tank(B, 0.85, 0.5, h + 1.5); antenna(B, 1.5, 1.4, h + 1.5, 12);
};
D['office/4'] = (B, v) => {   // 1980s office: concrete bands and ribbon windows of tinted glass, a rooftop sign
  const floors = 7 + (v % 3), h = floors * 6 + 3, glass = pick([0x3a7a8a, 0x4a6a9a, 0x5a8a7a], (v % 3) / 3);
  B.box(0.15, 0.15, 0, 1.7, 1.7, h, 0xd0ccc0, facade({ wall: M.concrete(0xd4d0c4), floorH: 6, base: 3, bay: 0.2, wx0: -0.1, wx1: 1.1, wy0: 2, wy1: 5.5, seed: v, edge: 0.15, glass: (p, fz) => (fz > 4.5 ? mix(glass, 0xc0e0e8, 0.4) : glass), litC: COOL, lit: 0.5, door: { face: 1, at: 0.5, w: 0.5, h: 3, c: 0x2a3a40 } }));
  B.box(0.3, 0.3, h, 1.4, 1.4, 4, 0xb8b4aa); B.box(0.4, 1.5, h + 4, 1.1, 0.08, 4, 0xd83a3a, p => (H(Math.floor(p.a * 7), Math.floor(p.zr), v) > 0.5 && Math.floor(p.zr) % 3 ? [0xf8f0e8, 0xff6a5a] : [0xd83a3a, 0xa82a2a]));
  antenna(B, 0.6, 0.6, h + 4, 14);
};
D['market/4'] = (B, v) => {   // shopping street block: shops below, signboards everywhere
  const col = pick(PASTEL, (v % 8) / 8);
  B.box(0.1, 0.1, 0, 1.8, 1.8, 20, col, facade({ wall: M.plaster(col), floorH: 7, base: 6, bay: 0.36, wx0: 0.2, wx1: 0.8, wy0: 2, wy1: 6, seed: v, lit: 0.7, shop: { h: 6, fn: p => (Math.floor(p.a * 12) % 4 === 0 ? 0x5a5a5a : [0x8ab0c0, 0xffe8b0]) } }));
  for (let i = 0; i < 3; i++) { signboard(B, 0.15 + i * 0.6, 1.9, 7 + (i % 2) * 7, 0.5, pick(SIGN, H(v, i, 3)), 1, v + i); signboard(B, 1.9, 0.15 + i * 0.6, 8 + (i % 2) * 6, 0.5, pick(SIGN, H(v, i, 5)), 2, v + i + 9); }
  B.field(0.1, 1.85, 4.5, 1.8, 0.4, (lu, lv) => 1.6 * (1 - lv / 0.4), 0xd84a3a, p => (Math.floor(p.lu * 8) % 2 ? 0xd84a3a : 0xf4ecd8));
  tank(B, 0.5, 0.5, 20); antenna(B, 1.4, 0.6, 20, 10);
};
D['academy/4'] = (B, v) => { B.box(0.1, 0.1, 0, 1.8, 1.8, 28, 0xe0d8c8, facade({ wall: M.concrete(0xe0d8c8), floorH: 7, bay: 0.28, wx0: 0.15, wx1: 0.85, wy0: 2, wy1: 6, seed: v, band: 0xc8c0b0, frame: 0x5a6a7a, lit: 0.5, door: { face: 1, at: 0.5, w: 0.5, h: 5, c: 0x2a3a4a } })); B.box(0.0, 0.0, 28, 2, 2, 1.5, 0xc8c0b0); B.box(1.7, 1.7, 29.5, 0.03, 0.03, 14, 0xd0d0d0); B.box(1.73, 1.72, 39, 0.02, 0.4, 2.5, 0xd83a3a); };
D['storage/4'] = (B, v) => { B.box(0.1, 0.15, 0, 1.8, 1.7, 11, 0xc8ccd0, facade({ wall: M.metal(0xc4c8cc), floorH: 11, bay: 0.6, wx0: 0.15, wx1: 0.85, wy0: 0.5, wy1: 7, seed: v, lit: 0.2, glass: (p, fz) => (Math.floor(fz) % 2 ? 0x7a8088 : 0x6a7078) })); B.field(0.05, 0.1, 11, 1.9, 1.8, ROOF.gableU(1.9, 1.8, 3), 0x5a7aa8, M.metal(0x5a7aa8)); };
D['factory/4'] = (B, v) => {   // assembly plant: corrugated sheds with blue roofs, silos, a striped chimney
  B.box(0.0, 0.0, 0, 4, 4, 0.4, 0x8a8a88);
  B.box(0.2, 0.2, 0, 2.6, 2.0, 16, 0xd8dcdc, facade({ wall: M.metal(0xd4d8d8), floorH: 16, bay: 0.5, wx0: 0.2, wx1: 0.8, wy0: 10, wy1: 13, seed: v, lit: 0.6, litC: COOL }));
  B.field(0.15, 0.15, 16, 2.7, 2.1, ROOF.gableU(2.7, 2.1, 5), 0x3a6aa8, M.metal(0x3a6aa8));
  B.box(0.3, 2.5, 0, 1.8, 1.2, 12, 0xe8e4d8, facade({ wall: M.metal(0xe4e0d4), floorH: 12, bay: 0.6, wx0: 0.15, wx1: 0.85, wy0: 1, wy1: 8, seed: v + 1, lit: 0.3, glass: (p, fz) => (Math.floor(fz) % 2 ? 0x8a8a8a : 0x7a7a7a) })); B.box(0.25, 2.45, 12, 1.9, 1.3, 1.5, 0x3a6aa8);
  for (const [x, y] of [[3.0, 0.6], [3.5, 0.6], [3.0, 1.2], [3.5, 1.2]]) B.cyl(x, y, 0, 0.24, 26, 0xe8ecec, p => (p.top ? 0xc8cccc : mix(0xf4f6f6, 0xa8b0b0, 0.5 - (p.side || 0) * 0.5)));
  B.cyl(3.2, 3.1, 0, 0.17, 92, 0xe8e8e8, p => (p.top ? 0x2a2a2a : (Math.floor(p.zr / 9) % 2 && p.zr > 50 ? 0xd83a32 : 0xece8e4)));
  B.box(2.95, 1.6, 20, 0.08, 1.2, 1, 0x6a6a70);
};
D['station/4'] = (B, v) => {
  B.box(0.0, 0.0, 0, 4, 4, 0.5, 0xb8b4aa);
  for (let i = 0; i < 5; i++) posts(B, [[0.4, 0.3 + i * 0.85], [1.1, 0.3 + i * 0.85]], 0.5, 9, 0x8a8a8a, 0.05);
  B.box(0.0, 0.1, 9.5, 1.5, 3.8, 1.2, 0xe8e4d8);
  B.box(1.7, 0.3, 0.5, 2.1, 3.4, 18, 0xe8e0cc, facade({ wall: M.concrete(0xe6dcc8), floorH: 9, bay: 0.3, wx0: 0.1, wx1: 0.9, wy0: 2, wy1: 7, seed: v, glass: () => 0x4a7a9a, litC: COOL, lit: 0.6, band: 0xd8392f }));
  B.box(1.6, 0.2, 18.5, 2.3, 3.6, 2, 0xd0c8b4); signboard(B, 2.0, 3.72, 12, 1.4, 0x2a6ad8, 1, v);
};
D['park/4'] = (B, v) => { B.box(0.75, 0.8, 0, 0.5, 0.4, 6, 0xf0e0b0, facade({ wall: 0xf0e0b0, floorH: 6, bay: 0.25, wy0: 2, wy1: 5, seed: v })); B.field(0.65, 0.7, 6, 0.7, 0.6, ROOF.hip(0.7, 0.6, 3), 0xd84a3a); for (const [x, y] of [[0.4, 1.7], [1.6, 0.4]]) B.box(x, y, 0, 0.3, 0.08, 1.5, 0x8a5a3a); };
D['landmark/4'] = (B, v) => {   // television tower: a concrete shaft, an observation pod, a striped mast
  B.box(0.8, 0.8, 0, 2.4, 2.4, 10, 0xe0dccf, facade({ wall: M.concrete(0xdcd8cc), floorH: 10, bay: 0.4, wx0: 0.1, wx1: 0.9, wy0: 2, wy1: 8, seed: v, glass: () => 0x4a6a8a, litC: COOL }));
  B.cyl(2, 2, 10, 0.26, 108, 0xd8d4c8, p => (p.top ? 0xb0aca0 : M.concrete(0xd8d4c8)(p)));
  B.cyl(2, 2, 92, 0.62, 5, 0xe8e4d8, p => (p.top ? 0xc8c4b8 : (p.zr > 1 && p.zr < 4 ? [0x4a6a8a, 0xffe0a0] : 0xe8e4d8)));
  B.cyl(2, 2, 97, 0.5, 6, 0x5a7a9a, p => (p.top ? 0xd0ccc0 : [mix(0x5a8aaa, 0xb0d0e0, 0.5 - (p.side || 0) * 0.3), 0xffe8b0]));
  B.cyl(2, 2, 118, 0.08, 46, 0xe8e8e8, p => (p.top ? [0xff3030, 0xff3030] : (Math.floor(p.zr / 6) % 2 ? 0xd83a32 : 0xf0f0f0)));
};
// ---------------------------------------------------------------- 5 modern metropolis (glass, steel, high-rises, the sky tower)
const GLASS5 = [[0x3f7fb8, 0x9fd2ee], [0x3a8a9a, 0xa8e0e0], [0x5a6a8a, 0xc0d0e8], [0x2f6aa0, 0x88c4f0], [0x4a8a7a, 0xb0e0d0]];
D['tower/5'] = (B, v) => {
  const k = v % 3, g = GLASS5[v % 5];
  B.box(0.0, 0.0, 0, 4, 4, 0.5, 0xd8d8d0, p => ((Math.floor(p.u * 4) + Math.floor(p.v * 4)) & 1 ? 0xe0e0d8 : 0xc8c8c0));
  if (k === 0) {   // stepped glass tower with a spire
    const H1 = 130 + (v % 4) * 12;
    B.box(0.5, 0.5, 0.5, 3, 3, 12, 0xd0d4d8, curtain({ glass: 0x4a6a80, glass2: 0x8ab0c8, floorH: 6, H: 20, seed: v, mull: 0xe8eef2 }));
    B.box(0.8, 0.8, 12.5, 2.4, 2.4, H1, g[0], curtain({ glass: g[0], glass2: g[1], H: H1 + 40, seed: v + 1, roof: 0xc8d0d8 }));
    B.box(1.1, 1.1, 12.5 + H1, 1.8, 1.8, 30, g[0], curtain({ glass: g[0], glass2: g[1], H: H1 + 40, zRef: -20, seed: v + 2, roof: 0xc8d0d8 }));
    B.box(1.45, 1.45, 42.5 + H1, 1.1, 1.1, 14, 0xd0d8e0, curtain({ glass: 0x6a8aa8, glass2: 0xc8e0f0, H: 20, seed: v + 3, roof: 0xb8c0c8, lit: 0.9 }));
    B.box(1.95, 1.95, 56.5 + H1, 0.1, 0.1, 34, 0xd8dce0); B.box(1.93, 1.93, 90 + H1, 0.14, 0.14, 1.5, 0xff4040, () => [0xff4040, 0xff4040]);
  } else if (k === 1) {   // twin slender towers joined by a sky bridge
    const H1 = 140 + (v % 4) * 10;
    for (const [x, y, hh] of [[0.5, 0.5, H1], [2.1, 2.1, H1 + 14]]) {
      B.box(x, y, 0.5, 1.4, 1.4, hh, g[0], curtain({ glass: g[0], glass2: g[1], H: hh, seed: v + x * 10, roof: 0xd0d8e0 }));
      B.box(x + 0.2, y + 0.2, 0.5 + hh, 1.0, 1.0, 10, 0xd0d8e0, curtain({ glass: 0x8ab0c8, glass2: 0xd8ecf4, H: 20, seed: v, lit: 0.9 })); B.box(x + 0.66, y + 0.66, 10.5 + hh, 0.08, 0.08, 22, 0xd8dce0);
    }
    B.box(1.7, 1.6, 0.5 + H1 * 0.55, 0.5, 0.6, 6, 0xd0d8e0, curtain({ glass: 0x6a90b0, glass2: 0xc0dcec, H: 10, seed: v, lit: 0.9 }));
  } else {   // a tapering tower of stacked glass drums, crowned with light
    let z = 0.5, s = 3.0; const n = 6, seg = 26 + (v % 3) * 3;
    for (let i = 0; i < n; i++) { const o = 2 - s / 2; B.box(o, o, z, s, s, seg, g[0], curtain({ glass: g[0], glass2: g[1], H: n * seg, zRef: 0, seed: v + i, roof: 0xc8d0d8, band: i % 2 ? 0xe8f0f4 : undefined })); z += seg; s -= 0.3; }
    B.box(1.6, 1.6, z, 0.8, 0.8, 10, 0xe8eef2, () => [0xe8eef2, 0xc8e8ff]); B.box(1.96, 1.96, z + 10, 0.08, 0.08, 28, 0xd8dce0);
  }
};
D['apartment/5'] = (B, v) => {   // residential high-rise: bands of balconies with glass between; two forms, several finishes
  const h = 80 + (v % 4) * 14, col = pick([0xf0f0ec, 0xe8e4dc, 0xdce4e8, 0xe8d8c8, 0xd0dce0, 0xf0e6d0], (v % 6) / 6), form = (v >> 1) % 2;
  if (form) { B.box(0.15, 0.15, 0, 1.7, 1.7, h * 0.6, col, p => (p.face === 0 ? 0x9ab87a : undefined)); B.box(0.15, 0.15, h * 0.6, 1.7, 1.7, 2, mul(col, 0.85)); }
  B.box(form ? 0.45 : 0.15, form ? 0.45 : 0.15, form ? h * 0.6 + 2 : 0, form ? 1.2 : 1.7, form ? 1.2 : 1.7, form ? h * 0.55 : h, col, p => { if (p.face === 0) return 0xc8c8c0; const fl = Math.floor(p.zr / 6), fz = p.zr - fl * 6; if (fz < 1.5) return mul(col, 0.92); const b = Math.floor(p.a / 0.28), on = H(b + p.face * 19, fl, v) < 0.6; if ((p.a / 0.28) % 1 < 0.15) return col; const g = mix(0x5a8ab0, 0xa8d0e8, (p.sx % 7) / 9); return on ? [g, pick(WARM, H(b, fl, v + 3))] : g; });
  const ht = form ? h * 1.15 + 2 : h, rc = pick([0x3a8ad8, 0xd86a3a, 0x3aa880, 0xb8b8b0], (v % 4) / 4);
  B.box(form ? 0.55 : 0.3, form ? 0.55 : 0.3, ht, form ? 0.9 : 1.4, form ? 0.9 : 1.4, 8, mul(col, 0.9), facade({ wall: mul(col, 0.9), floorH: 8, bay: 0.35, wy0: 2, wy1: 6, seed: v, glass: () => 0x6a9ab8, litC: COOL }));
  B.box(form ? 0.65 : 0.55, form ? 0.65 : 0.55, ht + 8, form ? 0.7 : 0.9, form ? 0.7 : 0.9, 3, rc);
};
D['office/5'] = (B, v) => { const h = 100 + (v % 5) * 10, g = GLASS5[(v + 2) % 5]; B.box(0.2, 0.2, 0, 1.6, 1.6, h, g[0], curtain({ glass: g[0], glass2: g[1], H: h, seed: v, roof: 0xc8d0d8 })); B.field(0.2, 0.2, h, 1.6, 1.6, (lu, lv) => 14 * Math.max(0, 1 - (lu + lv) / 3.2), g[0], curtain({ glass: g[0], glass2: g[1], H: h, seed: v + 1 }), { hmax: 14 }); B.box(1.6, 1.6, h, 0.08, 0.08, 18, 0xd0d4d8); };
D['house/5'] = (B, v) => { const col = pick([0xf4f4f0, 0xe0dcd4, 0xd8d0c4], (v % 3) / 3); for (const [x, hh] of [[0.12, 22], [1.04, 26]]) { B.box(x, 0.2, 0, 0.84, 1.6, hh, col, facade({ wall: col, floorH: 7, bay: 0.42, wx0: 0.1, wx1: 0.9, wy0: 1.5, wy1: 6, seed: v + x, glass: () => 0x5a7a90, litC: WARM, frame: 0x3a3a3a })); B.box(x - 0.02, 0.18, hh, 0.88, 1.64, 1.2, 0x4a4a4a); B.box(x + 0.15, 1.8, 7, 0.55, 0.1, 0.5, 0x3a3a3a); } };
D['market/5'] = (B, v) => {   // shopping mall: a glass atrium and a giant LED screen
  B.box(0.05, 0.05, 0, 1.9, 1.9, 22, 0xe8e8e4, curtain({ glass: 0x5a90b8, glass2: 0xc8e4f4, H: 30, floorH: 7, seed: v, mull: 0xf0f0f0, lit: 0.8, litC: WARM }));
  B.box(0.2, 1.97, 6, 1.2, 0.05, 13, 0x1a1a22, p => { const c = holo(v / 1000 + 0.31, 20, 13, 4, [0xff5a8a, 0x5ac8ff, 0xffd85a, 0x8aff8a])(p.a / 1.2, 1 - p.zr / 13); return [0x2a2a36, c]; });
  B.field(0.4, 0.4, 22, 1.2, 1.2, ROOF.dome(1.2, 1.2, 6), 0xa8d8f0, p => [mix(0x9ad0ec, 0xffffff, 0.3), 0xd8f0ff]);
};
B_FRAMES['market/5'] = 4;
D['academy/5'] = (B, v) => { B.box(0.1, 0.1, 0, 1.8, 1.8, 26, 0xe8ece8, curtain({ glass: 0x4a8a8a, glass2: 0xb0e0d8, H: 30, floorH: 6.5, seed: v, mull: 0xf4f4f0, litC: COOL })); B.box(0.0, 0.0, 26, 2, 2, 1.5, 0x5a9a4a, p => (p.face === 0 ? (H(p.sx, p.sy, 3) > 0.5 ? 0x5aa04a : 0x4a8a3a) : 0x8a8a84)); };
D['storage/5'] = (B, v) => { B.box(0.05, 0.1, 0, 1.9, 1.8, 14, 0xeef0f0, facade({ wall: 0xeef0f0, floorH: 14, bay: 0.95, wx0: 0.1, wx1: 0.9, wy0: 1, wy1: 9, seed: v, lit: 0.3, glass: (p, fz) => (Math.floor(fz) % 2 ? 0x9aa4ac : 0x8a949c), band: 0x3a8ad8 })); };
D['factory/5'] = (B, v) => {   // clean tech plant: white halls, solar roofs, cooling units
  B.box(0.0, 0.0, 0, 4, 4, 0.4, 0xb0b4b4);
  B.box(0.2, 0.3, 0, 2.4, 2.2, 18, 0xf0f2f2, curtain({ glass: 0x5a8aa8, glass2: 0xd0e8f4, H: 20, floorH: 9, seed: v, mull: 0xf4f6f6, roof: 0x2a4a7a, litC: COOL }));
  B.box(0.3, 0.4, 18, 2.2, 2.0, 0.6, 0x2a4a7a, p => (p.face === 0 && (Math.floor(p.u * 8) % 2 === 0 || Math.floor(p.v * 6) % 3 === 0) ? 0x9ab0c8 : 0x23406a));
  B.box(0.3, 2.8, 0, 3.4, 1.0, 10, 0xe4e8e8, facade({ wall: 0xe4e8e8, floorH: 10, bay: 0.4, wx0: 0.1, wx1: 0.9, wy0: 3, wy1: 7, seed: v, glass: () => 0x6a9ab8, litC: COOL }));
  for (const [x, y] of [[3.1, 0.6], [3.1, 1.6]]) B.cyl(x, y, 0, 0.4, 16, 0xd8dcdc, p => (p.top ? (Math.hypot(p.lu - 0.4, p.lv - 0.4) < 0.3 ? 0x3a3a40 : 0xc8cccc) : mix(0xf0f2f2, 0xa0a8a8, 0.5 - (p.side || 0) * 0.5)));
};
D['station/5'] = (B, v) => {   // metro interchange: a curved glass roof on the line, a glass concourse
  B.box(0.0, 0.0, 0, 4, 4, 0.5, 0xd8d8d0);
  B.field(0.05, 0.1, 22, 1.6, 3.8, ROOF.barrelV(1.6, 3.8, 9), 0x9ad0e8, p => (Math.floor(p.lv * 5) % 2 === 0 && (p.lv * 5) % 1 < 0.12 ? 0xe8eef2 : [mix(0x8ac4e0, 0xe8f6fc, (p.sy % 7) / 9), 0xc8f0ff]));
  B.box(1.8, 0.4, 0.5, 2.0, 3.2, 24, 0xe0e4e8, curtain({ glass: 0x5a90b8, glass2: 0xc8e4f4, H: 30, seed: v, litC: COOL, lit: 0.8 }));
  B.box(1.7, 0.3, 24.5, 2.2, 3.4, 1.5, 0xd8dce0);
};
D['park/5'] = (B, v) => { B.cyl(1, 1, 0, 0.45, 0.8, 0x6ab0d8, p => (p.top ? (Math.hypot(p.lu - 0.45, p.lv - 0.45) < 0.38 ? [0x5ab0e0, 0x5ab0e0] : 0xe0e0d8) : 0xd8d8d0)); B.box(0.97, 0.97, 0.8, 0.06, 0.06, 6, 0xc8f0ff, () => [0xc8f0ff, 0x9ae0ff]); };
D['landmark/5'] = (B, v) => {   // the sky tower: a glass podium, stacked tapering segments with light bands, a crown and spire (~300 px)
  B.box(0.2, 0.2, 0, 3.6, 3.6, 18, 0xe0e4e8, curtain({ glass: 0x4a80a8, glass2: 0xc0e0f0, H: 30, floorH: 6, seed: v, litC: WARM }));
  let z = 18, s = 2.3; const segs = [44, 42, 40, 38, 34, 30, 24];
  for (let i = 0; i < segs.length; i++) {
    const o = 2 - s / 2, h = segs[i];
    B.box(o, o, z, s, s, h, 0x3f7fb8, curtain({ glass: 0x2f6aa8, glass2: 0x9fd2ee, H: 260, zRef: 18, seed: v + i, roof: 0xd8e0e8, band: 0xe8f0f8 }));
    B.box(o - 0.05, o - 0.05, z + h - 1.5, s + 0.1, s + 0.1, 1.5, 0xe8f0f8, () => [0xe8f0f8, 0xbfe6ff]);
    z += h; s *= 0.86;
  }
  const o = 2 - s / 2; B.field(o, o, z, s, s, ROOF.cone(s, s, 26, 1.4), 0xd8e4ee, p => [mix(0xd8e4ee, 0xffffff, 0.2), 0xbfe6ff]);
  B.box(1.96, 1.96, z + 22, 0.08, 0.08, 40, 0xe0e4e8); B.box(1.94, 1.94, z + 61, 0.12, 0.12, 1.5, 0xff4040, () => [0xff4040, 0xff4040]);
};
// ---------------------------------------------------------------- 6 cyberpunk 2088 (megatowers, neon, holograms, landing pads)
const NEONPAIR = [[0xff3cc8, 0x3cf0ff], [0x3cf0ff, 0xb070ff], [0xff9a30, 0xff3cc8], [0xb070ff, 0x3cf0ff], [0x4cff9a, 0xff3cc8]];
D['tower/6'] = (B, v) => {   // megatower: dark tiers edged with neon, a hologram billboard, a landing pad, a spire
  const [n1, n2] = NEONPAIR[v % 5], k = v % 2, h1 = 70 + (v % 3) * 10, h2 = 120 + (v % 4) * 14, h3 = 90 + (v % 5) * 10;
  B.box(0.0, 0.0, 0, 4, 4, 0.5, 0x1e1c28, p => (p.face === 0 && (Math.floor(p.u * 8) + Math.floor(p.v * 8)) % 5 === 0 ? [0x3a2a4a, n1] : 0x22202e));
  B.box(0.25, 0.25, 0.5, 3.5, 3.5, h1, 0x262438, cyber({ neon: n1, neon2: n2, bands: 4, seed: v, base: 0x2a2840 }));
  B.box(0.7, 0.7, 0.5 + h1, 2.6, 2.6, h2, 0x242236, cyber({ neon: n2, neon2: n1, bands: 6, seed: v + 1, base: 0x282640 }));
  B.box(0.4, 0.4, h1 + 50, 3.2, 3.2, 3, 0x2a2a3a, p => (p.face === 0 ? ((Math.hypot(p.u - 2, p.v - 2) % 0.5 < 0.08) ? [0x3a3a4a, n1] : 0x2e2e3e) : [0x3a3a4a, n2]));   // landing deck ring
  B.box(1.1, 1.1, 0.5 + h1 + h2, 1.8, 1.8, h3, 0x22202e, cyber({ neon: n1, neon2: n2, bands: 3, seed: v + 2, base: 0x26243a, lit: 0.8 }));
  const zt = 0.5 + h1 + h2 + h3;
  B.field(1.1, 1.1, zt, 1.8, 1.8, ROOF.cone(1.8, 1.8, 18, 0.7), 0x2a2838, p => (p.sy % 4 === 0 ? [0x3a3850, n2] : 0x2a2838));
  B.box(1.97, 1.97, zt + 14, 0.06, 0.06, 44, 0x4a4a5a); B.box(1.94, 1.94, zt + 57, 0.12, 0.12, 1.5, 0xff3030, () => [0xff3030, [0xff2020, 0, 0xff2020, 0, 0xff2020, 0]]);
  // the hologram billboard on the street side
  const bz = h1 + 12 + (v % 3) * 8, bh = 46, bw = 1.6, bx = 1.0, fn = holo(v / 997 + 0.13, 16, bh, 6, [n1, n2, 0xffd060, 0xffffff]);
  B.box(bx, 3.32, bz, bw, 0.06, bh, 0x101018, p => [0x16161e, fn(p.a / bw, 1 - p.zr / bh)]);
  if (k) { const fn2 = holo(v / 991 + 0.57, 12, 30, 6, [n2, n1, 0xffffff]); B.box(3.32, 1.2, h1 + 30, 0.06, 1.2, 30, 0x101018, p => [0x16161e, fn2(p.a / 1.2, 1 - p.zr / 30)]); }
};
B_FRAMES['tower/6'] = 6;
D['apartment/6'] = (B, v) => {   // arcology stack: offset modules, dense windows of every colour, vertical neon signs
  const [n1, n2] = NEONPAIR[(v + 2) % 5]; let z = 0;
  const mods = [[0.1, 0.1, 1.8, 1.8, 40], [0.25, 0.05, 1.6, 1.85, 36], [0.05, 0.3, 1.85, 1.5, 34], [0.3, 0.25, 1.45, 1.5, 30]].slice(0, 3 + (v % 2));
  for (const [x, y, w, d, h] of mods) { B.box(x, y, z, w, d, h, 0x2a2838, cyber({ neon: n1, neon2: n2, bands: 5, seed: v + z, base: 0x2c2a40, lit: 0.82, litC: [0xffb070, 0x9ad8ff, 0xff8ad8, 0xfff0a0, 0x8affc8] })); B.box(x - 0.06, y - 0.06, z + h, w + 0.12, d + 0.12, 1.5, 0x3a3850, () => [0x3a3850, n2]); z += h + 1.5; }
  const sg = (x, y, face, zz, hh, col) => { const fn = p => { const r = Math.floor(p.zr / 3), g = H(r, Math.floor(p.a * 10), v + x) > 0.45 && Math.floor(p.zr) % 3 !== 0 && (p.a * 10) % 1 > 0.2; return [0x1a1a24, g ? mix(col, 0xffffff, 0.35) : mul(col, 0.35)]; }; if (face === 1) B.box(x, y, zz, 0.3, 0.07, hh, 0x1a1a24, fn); else B.box(x, y, zz, 0.07, 0.3, hh, 0x1a1a24, fn); };
  sg(0.4, 1.93, 1, 12, 28, n1); sg(1.93, 0.5, 2, 20, 30, n2); sg(1.3, 1.93, 1, 46, 22, 0xffd060);
  B.box(1.0, 1.0, z, 0.05, 0.05, 20, 0x4a4a5a); B.box(0.98, 0.98, z + 20, 0.1, 0.1, 1.2, 0xff3030, () => [0xff3030, 0xff3030]);
};
D['office/6'] = (B, v) => { const [n1, n2] = NEONPAIR[(v + 1) % 5], h = 130 + (v % 4) * 15; B.box(0.2, 0.2, 0, 1.6, 1.6, h, 0x22202e, cyber({ neon: n1, neon2: n2, bands: 8, seed: v, base: 0x26243a, lit: 0.72 })); B.box(0.1, 0.1, h * 0.6, 1.8, 1.8, 2, 0x2a2838, () => [0x2a2838, n2]); B.box(0.35, 0.35, h, 1.3, 1.3, 6, 0x2a2838, () => [0x2a2838, n1]); B.box(0.97, 0.97, h + 6, 0.06, 0.06, 26, 0x4a4a5a); B.box(0.95, 0.95, h + 32, 0.1, 0.1, 1.2, 0xff3030, () => [0xff3030, 0xff3030]); };
D['house/6'] = (B, v) => {   // capsule houses: stacked pods with glowing portholes
  const [n1] = NEONPAIR[v % 5];
  for (let i = 0; i < 4 + (v % 3); i++) { const x = 0.15 + (i % 2) * 0.85, y = 0.2 + ((i >> 1) % 2) * 0.1, z = Math.floor(i / 2) * 9; B.box(x, y, z, 0.8, 1.55, 8.5, 0xd8dce4, p => { if (p.face === 0) return 0xc8ccd4; const c = Math.hypot((p.a % 0.4) - 0.2, (p.zr % 8.5) - 4.5); return c < 2.2 && c > 0.12 && p.face === 1 ? [0x3a3a4a, pick([0xffc070, 0x9ad8ff, n1], H(i, v, 2))] : mix(0xe0e4ec, 0x9aa0b0, (p.sy % 5) / 10); }); }
};
D['market/6'] = (B, v) => {   // neon bazaar: stalls stacked with signs, umbrellas and a scrolling screen
  const [n1, n2] = NEONPAIR[(v + 3) % 5];
  B.box(0.1, 0.1, 0, 1.8, 1.8, 16, 0x2a2838, cyber({ neon: n1, neon2: n2, bands: 2, seed: v, base: 0x2e2c40, lit: 0.9, floorH: 8 }));
  for (let i = 0; i < 3; i++) B.field(0.15 + i * 0.6, 1.6, 0, 0.5, 0.5, ROOF.cone(0.5, 0.5, 2.5), 0, p => [mul(pick([n1, n2, 0xffd060], (i + v) % 3 / 3), 0.6), pick([n1, n2, 0xffd060], (i + v) % 3 / 3)], { hmax: 2.5 });
  const fn = holo(v / 993 + 0.71, 20, 10, 6, [n1, n2, 0xffd060]); B.box(0.2, 1.93, 9, 1.6, 0.05, 8, 0x111118, p => [0x16161e, fn(p.a / 1.6, 1 - p.zr / 8)]);
  B.box(0.3, 0.3, 16, 1.4, 1.4, 6, 0x2a2838, cyber({ neon: n2, neon2: n1, bands: 2, seed: v + 1, base: 0x2e2c40 }));
};
B_FRAMES['market/6'] = 6;
D['academy/6'] = (B, v) => { B.box(0.2, 0.2, 0, 1.6, 1.6, 40, 0x1e1c2a, cyber({ neon: 0x3cf0ff, neon2: 0xb070ff, bands: 4, seed: v, lit: 0.5 })); B.field(0.4, 0.4, 40, 1.2, 1.2, ROOF.dome(1.2, 1.2, 10), 0x3a3a5a, p => [0x2a2a4a, (p.sy % 3 === 0) ? 0x3cf0ff : 0x6a8aff]); };
D['storage/6'] = (B, v) => { B.box(0.1, 0.1, 0, 1.8, 1.8, 18, 0x262432, p => (p.face === 0 ? 0x2a2838 : (Math.floor(p.zr) % 6 === 0 ? [0x2e2c3a, 0x3c8cff] : nz(0x2a2836, p, v)))); for (let i = 0; i < 3; i++) B.box(0.3 + i * 0.5, 1.92, 4, 0.3, 0.05, 6, 0x101018, () => [0x101018, 0xffb030]); };
D['factory/6'] = (B, v) => {   // fusion foundry: domes with glowing seams, cooling stacks ringed with light
  B.box(0.0, 0.0, 0, 4, 4, 0.5, 0x1e1c28);
  for (const [x, y, r] of [[1.2, 1.2, 1.0], [2.9, 2.6, 0.8]]) B.field(x - r, y - r, 0.5, r * 2, r * 2, ROOF.dome(r * 2, r * 2, r * 22), 0x3a3a4a, p => ((Math.floor(Math.atan2(p.lv - r, p.lu - r) * 4) % 2 === 0 && p.sy % 2) ? [0x3a3a4a, 0x3cf0ff] : (p.sy % 6 === 0 ? [0x4a4a5a, 0x2a90c0] : 0x34344a)));
  for (const [x, y] of [[3.2, 0.7], [0.8, 3.2]]) B.cyl(x, y, 0.5, 0.32, 60, 0x2e2e3e, p => (p.top ? [0x3a3a4a, 0x3cf0ff] : (Math.floor(p.zr) % 12 === 0 ? [0x3a3a4a, 0x3cf0ff] : nz(0x2e2e3e, p, 4))));
  B.box(1.6, 2.6, 0.5, 0.8, 1.2, 14, 0x2a2838, cyber({ neon: 0x3cf0ff, neon2: 0xff9a30, bands: 2, seed: v }));
};
D['station/6'] = (B, v) => {   // maglev terminal: a sleek elongated hall with neon trim
  B.box(0.0, 0.0, 0, 4, 4, 0.5, 0x1e1c28);
  B.field(0.0, 0.1, 22, 1.7, 3.8, ROOF.barrelV(1.7, 3.8, 10), 0x2a2a3a, p => ((p.lv * 8) % 1 < 0.1 ? [0x3a3a4a, 0xff3cc8] : [0x2a3048, 0x2a5a8a]));
  B.box(1.8, 0.3, 0.5, 2.0, 3.4, 30, 0x22202e, cyber({ neon: 0x3cf0ff, neon2: 0xff3cc8, bands: 3, seed: v }));
  B.field(1.8, 0.3, 30.5, 2.0, 3.4, ROOF.barrelU(2.0, 3.4, 8), 0x2a2838, p => [0x2a2838, p.sy % 5 === 0 ? 0x3cf0ff : 0]);
};
D['park/6'] = (B, v) => { B.field(0.1, 0.1, 0, 1.8, 1.8, ROOF.dome(1.8, 1.8, 22), 0x6ac8b8, p => { const rib = (Math.floor(p.lu * 6) + Math.floor(p.lv * 6)) % 3 === 0 && (p.lu * 6 % 1) < 0.15; if (rib) return [0x8ae8e0, 0x3cf0ff]; const inside = vnoise(p.sx / 3, p.sy / 3, 5) > 0.5; return inside ? mix(0x3a8a4a, 0x8ad8d0, 0.35) : mix(0x7ad0c8, 0xe8fffa, 0.25); }); };
D['landmark/6'] = (B, v) => {   // the mega spire: a vast tapering core with rings of light and a beam (the city's crown)
  B.box(0.0, 0.0, 0, 4, 4, 30, 0x22202e, cyber({ neon: 0xff3cc8, neon2: 0x3cf0ff, bands: 3, seed: v, base: 0x262438 }));
  B.field(0.4, 0.4, 30, 3.2, 3.2, (lu, lv) => { const r = Math.hypot(lu - 1.6, lv - 1.6); return r > 1.6 ? -1 : 330 * Math.pow(1 - r / 1.6, 1.8); }, 0x2a2838, p => {
    const ring = [80, 150, 215, 265].some(z => Math.abs(p.zr - z) < 1.6), stripe = (Math.floor(Math.atan2(p.lv - 1.6, p.lu - 1.6) * 5) % 2 === 0) && p.sy % 2 === 0;
    if (ring) return [0xe8d8ff, 0xff3cc8]; if (stripe && p.zr > 20) return [0x3a3a5a, 0x3cf0ff]; return H(p.sx, p.sy, 9) > 0.93 ? [0x4a4a6a, 0xffd060] : nz(0x2c2a3e, p, 3);
  }, { hmax: 330 });
  for (const z of [80, 150, 215]) { const r = (1 - Math.pow(z / 330, 1 / 1.8)) * 1.6 + 0.55; B.field(2 - r, 2 - r, 30 + z, r * 2, r * 2, (lu, lv) => { const d = Math.hypot(lu - r, lv - r); return d <= r && d > r - 0.22 ? 2 : -1; }, 0x3a3a5a, () => [0x3a3a5a, 0xff3cc8], { hmax: 2 }); }
  B.box(1.97, 1.97, 352, 0.06, 0.06, 36, 0x6a6a7a); B.box(1.94, 1.94, 388, 0.12, 0.12, 1.5, 0xff3030, () => [0xff3030, 0xff3030]);
};
D['port/6'] = (B, v) => {   // skyport: a pedestal tower with a landing deck and a control cab
  B.box(1.2, 1.2, 0, 1.6, 1.6, 90, 0x22202e, cyber({ neon: 0xff9a30, neon2: 0x3cf0ff, bands: 5, seed: v }));
  B.box(0.1, 0.1, 90, 3.8, 3.8, 3, 0x2e2e3e, p => { if (p.face !== 0) return [0x3a3a4a, 0xff9a30]; const d = Math.hypot(p.u - 2, p.v - 2); if (Math.abs(d - 1.4) < 0.06) return [0x3a3a4a, 0x3cf0ff]; if (Math.abs(p.u - 2) < 0.08 && Math.abs(p.v - 2) < 0.6 || Math.abs(p.v - 2) < 0.08 && Math.abs(p.u - 2) < 0.4 && Math.abs(p.u - 2) > 0.1) return [0xe8e8e8, 0xffffff]; return 0x30303e; });
  B.box(0.3, 0.3, 93, 0.6, 0.6, 10, 0x2a2838, cyber({ neon: 0x3cf0ff, neon2: 0xff9a30, bands: 2, seed: v + 1, lit: 1 }));
  for (const [x, y] of [[0.15, 0.15], [3.85, 0.15], [0.15, 3.85], [3.85, 3.85]]) B.box(x - 0.05, y - 0.05, 93, 0.1, 0.1, 1.2, 0xffd060, () => [0xffd060, 0xffd060]);
};

// ---------------------------------------------------------------- farm structures (the fields themselves are ground tiles)
D['farm/0'] = (B, v) => { B.box(2.3, 2.3, 0, 0.3, 0.3, 2.5, 0x9a7a4a, M.planks(0xa07c4a)); B.box(2.45, 2.0, 0, 0.04, 0.04, 9, 0x6a4a2c); };
D['farm/1'] = (B, v) => {   // a field hut on stilts and a scarecrow in a conical hat
  posts(B, corners(2.25, 2.25, 2.85, 2.85), 0, 4, 0x6a4428, 0.04); B.box(2.2, 2.2, 4, 0.7, 0.7, 0.6, 0xa88a50); B.field(2.1, 2.1, 4.6, 0.9, 0.9, ROOF.hip(0.9, 0.9, 6), 0xc8a04c, M.thatch(0xc8a04c, v));
  B.box(1.48, 1.48, 0, 0.04, 0.04, 9, 0x6a4a2c); B.box(1.3, 1.48, 6.5, 0.4, 0.04, 0.5, 0x6a4a2c); B.box(1.42, 1.42, 6, 0.16, 0.16, 3, 0x5a6a8a); B.field(1.3, 1.3, 9, 0.4, 0.4, ROOF.cone(0.4, 0.4, 3), 0xe8d090);
};
D['farm/2'] = (B, v) => { D['farm/1'](B, v); B.box(0.3, 2.5, 0, 0.3, 0.3, 3, 0x9a948a, M.stone()); B.field(0.25, 2.45, 3, 0.4, 0.4, ROOF.pagoda(0.4, 0.4, 2.5, 1.5), 0xa84a34, M.tiles()); };
D['farm/3'] = (B, v) => {   // a red barn and a wind pump
  B.box(2.0, 2.0, 0, 0.9, 0.85, 8, 0xa83a2a, facade({ wall: M.planks(0xa43a2a), floorH: 8, bay: 0.45, wx0: 0.3, wx1: 0.7, wy0: 4, wy1: 6, seed: v, door: { face: 1, at: 0.5, w: 0.4, h: 6, c: 0x4a2a20 } }));
  B.field(1.95, 1.95, 8, 1.0, 0.95, ROOF.gableU(1.0, 0.95, 5), 0x5a5a5a, M.slate(0x5e5e60), { wall: p => M.planks(0xa43a2a)(p) });
  B.box(0.5, 2.5, 0, 0.05, 0.05, 16, 0x6a6a6a); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; B.box(0.5 + Math.cos(a) * 0.22, 2.5, 16 + Math.sin(a) * 2.6, 0.08, 0.04, 0.8, 0xd8d8d0); }
};
D['farm/4'] = (B, v) => { B.box(2.1, 2.1, 0, 0.8, 0.7, 7, 0xc8ccd0, M.metal()); B.field(2.05, 2.05, 7, 0.9, 0.8, ROOF.gableU(0.9, 0.8, 2.5), 0x3a6aa8, M.metal(0x3a6aa8)); B.cyl(1.7, 2.6, 0, 0.22, 14, 0xd8dcdc, p => (p.top ? 0xc0c4c4 : mix(0xeceeee, 0xa0a8a8, 0.5 - (p.side || 0) * 0.5))); B.box(0.6, 0.6, 0, 0.35, 0.22, 2.5, 0xd84a2a); B.box(0.7, 0.62, 2.5, 0.15, 0.18, 1.5, 0x3a3a3a); };
D['farm/5'] = (B, v) => { B.box(1.45, 1.45, 0, 0.1, 0.1, 4, 0x9aa0a8); for (let i = 0; i < 6; i++) B.box(1.5 + i * 0.22, 1.47, 3.5 - i * 0.2, 0.22, 0.05, 0.4, 0xb8c0c8); B.box(2.3, 2.3, 0, 0.6, 0.55, 6, 0xf0f2f2, M.metal(0xeef0f0)); };
D['farm/6'] = (B, v) => {   // hydroponic towers under violet grow-lights
  for (let i = 0; i < 4; i++) { const x = 0.5 + (i % 2) * 1.6, y = 0.5 + (i >> 1) * 1.6; B.box(x, y, 0, 0.45, 0.45, 14, 0x2a2838, p => (p.face === 0 ? 0x2a2838 : (Math.floor(p.zr) % 3 === 0 ? [0x3a2a4a, 0xc060ff] : (H(p.sx, p.sy, i) > 0.4 ? 0x3a8a4a : 0x2a6a3a)))); }
};
// fallbacks: types not drawn for an era reuse the nearest earlier era's design
const LATEST = {};
export function designFor(type, era) { for (let e = era; e >= 0; e--) if (D[`${type}/${e}`]) return [D[`${type}/${e}`], `${type}/${e}`]; for (let e = era; e < 7; e++) if (D[`${type}/${e}`]) return [D[`${type}/${e}`], `${type}/${e}`]; return [D['house/1'], 'house/1']; }
const ZMAX = { tower: 470, landmark: 440, port: 120, office: 200, apartment: 210, temple: 190, factory: 110, station: 60 };
function B_FRAMES_GET(key) { return B_FRAMES[key] || 1; }
// ---------------------------------------------------------------- construction scaffolding (era-appropriate) and cranes
function scaffold(B, w, d, top, era, cut, s) {
  const pole = era <= 2 ? 0xb8a060 : era === 3 ? 0x8a6a44 : 0x8a8f98, n = Math.max(2, Math.round((w + d) * 1.5));
  const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([0.05 + (w - 0.1) * t, d - 0.02], [w - 0.02, 0.05 + (d - 0.1) * t]); }
  for (const [x, y] of pts) B.box(x - 0.025, y - 0.025, 0, 0.05, 0.05, cut + 4, pole);
  for (let z = 6; z < cut + 2; z += 6) { B.box(0.05, d - 0.03, z, w - 0.1, 0.05, 0.6, pole); B.box(w - 0.03, 0.05, z, 0.05, d - 0.1, 0.6, pole); }
  if (era >= 3) for (let z = 6; z < cut; z += 12) B.box(0.05, d + 0.02, z - 0.2, w - 0.1, 0.12, 0.4, era >= 4 ? 0x5a8a3a : 0x9a7a50);   // planks / safety nets
  if (era >= 4 && top > 60) {   // a tower crane
    const cx = w * 0.2, cy = d * 0.2, ch = Math.min(top + 30, cut + 40);
    B.box(cx, cy, 0, 0.12, 0.12, ch, 0xe8b830, p => ((Math.floor(p.zr / 3) % 2) ? 0xe8b830 : 0xc89820)); B.box(cx - 0.5, cy, ch, w * 0.9 + 0.5, 0.1, 1.2, 0xe8b830); B.box(cx - 0.5, cy - 0.05, ch - 2, 0.35, 0.2, 2.5, 0x6a6a6a); B.box(cx + w * 0.6, cy + 0.03, ch - 22, 0.03, 0.03, 22, 0x3a3a3a);
  }
}
// ---------------------------------------------------------------- the public entry point
// opts: { progress (0..1, < 1 = under construction), raze (0..1 demolition), wear 0..2, ab (abandoned), ruin (age in years, a broken shell) }
export function buildingSprite(type, era, v, w, d, opts = {}) {
  const [fn, key] = designFor(type, era), zmax = ZMAX[type] ?? 130, nf = opts.ruin !== undefined || opts.ab ? 1 : B_FRAMES_GET(key);
  const B = Sprite(w, d, zmax, { frames: nf });
  // probe the design's height once (cached per key+variant) to know where to cut during construction
  const prog = opts.progress ?? 1, raze = opts.raze || 0;
  let full = HEIGHT_CACHE.get(key + ':' + v);
  if (full === undefined && (prog < 1 || raze > 0 || opts.ruin !== undefined)) { const T = Sprite(w, d, zmax); fn(T, v, era); full = T.top; HEIGHT_CACHE.set(key + ':' + v, full); }
  if (prog < 1) { B.cut = Math.max(1, full * prog); }
  if (raze > 0) { B.cut = Math.max(0.5, full * (1 - raze)); }
  if (opts.ruin !== undefined) { const keep = clamp(0.5 - opts.ruin / 200, 0.08, 0.5), base = full * keep; B.jag = sx => base * (0.55 + 0.45 * vnoise(sx / 3.5, v % 97, 5)) + 2; }
  if (prog < 1 && prog < 0.08) { B.box(0.05, 0.05, 0, w - 0.1, d - 0.1, 1.2, 0x8a8478, p => (H(p.sx, p.sy, 4) > 0.5 ? 0x9a948a : 0x8a847a)); }
  else fn(B, v, era);
  if (prog < 1) scaffold(B, w, d, full, era, B.cut, v);
  return finish(B, { wear: opts.ruin !== undefined ? 2 : opts.wear || 0, ab: !!opts.ab || opts.ruin !== undefined, vines: opts.ruin !== undefined ? clamp(opts.ruin / 120, 0.2, 0.75) : 0, seed: v, dark: !!opts.ab || opts.ruin !== undefined || prog < 1 && false });
}
const HEIGHT_CACHE = new Map();
export const DESIGNS = Object.keys(D);
