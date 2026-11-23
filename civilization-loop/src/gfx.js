// Pixel-art engine: colour helpers, pixel buffers and the iso sprite builder used by every procedural sprite.
// Everything is drawn into typed arrays at load time (or on first use) and cached as canvases; no image files.
//
// The sprite builder composes solid volumes in tile units (u along +x, v along +y, z in art pixels upwards) with:
//  - a depth buffer, so parts can be added in any order and still occlude correctly,
//  - boxes (exact faces) and height fields (roofs of any shape: hip, gable, pagoda eaves, domes, sawtooth),
//  - consistent light from the upper left (top 1.0, left face 0.86, right face 0.66; slopes shaded by their normal),
//  - an emissive layer with animation frames (lit windows, neon, signs) drawn without the night grade,
//  - a height cut (construction and demolition show the building rising or coming down),
//  - post passes: ink outline, internal edge lines, wear, vines.
import { hash2, vnoise, clamp } from './rng.js';

export const TW = 24, TH = 12, HW = 12, HH = 6;
export const INK = 0x2a1d1a;
export const R_ = c => (c >> 16) & 255, G_ = c => (c >> 8) & 255, B_ = c => c & 255;
export const rgb = (r, g, b) => ((clamp(r | 0, 0, 255)) << 16) | ((clamp(g | 0, 0, 255)) << 8) | clamp(b | 0, 0, 255);
export const mix = (a, b, t) => rgb(R_(a) + (R_(b) - R_(a)) * t, G_(a) + (G_(b) - G_(a)) * t, B_(a) + (B_(b) - B_(a)) * t);
export const mul = (c, k) => rgb(R_(c) * k, G_(c) * k, B_(c) * k);
export const lum = c => (R_(c) * 0.3 + G_(c) * 0.59 + B_(c) * 0.11) / 255;
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(r * arr.length)))];
export const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
export const H = hash2;

// ---------------------------------------------------------------- buffers
export function Buf(w, h) { return { w, h, u: new Uint32Array(w * h) }; }
export const packC = c => (0xFF000000 | (B_(c) << 16) | (G_(c) << 8) | R_(c)) >>> 0;
export const unpack = p => ((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255);
export function put(P, x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= P.w || y >= P.h) return; P.u[y * P.w + x] = packC(c); }
export function putA(P, x, y, c, a) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= P.w || y >= P.h) return; const i = y * P.w + x, o = P.u[i]; P.u[i] = o ? packC(mix(unpack(o), c, a)) : ((Math.round(a * 255) << 24) | (B_(c) << 16) | (G_(c) << 8) | R_(c)) >>> 0; }
export const get = (P, x, y) => (x < 0 || y < 0 || x >= P.w || y >= P.h) ? 0 : P.u[y * P.w + x];
export function rect(P, x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(P, x, y, c); }
export function outline(P, col = INK) {
  const out = P.u.slice(), k = packC(col);
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { if (P.u[y * P.w + x]) continue; if (get(P, x - 1, y) || get(P, x + 1, y) || get(P, x, y - 1) || get(P, x, y + 1)) out[y * P.w + x] = k; }
  P.u.set(out);
}
let mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function setCanvasFactory(f) { mkCanvas = f; }
export function canvas(w, h) { return mkCanvas(w, h); }
export function toCanvas(P) {
  const c = mkCanvas(P.w, P.h), g = c.getContext('2d'), id = g.createImageData(P.w, P.h);
  new Uint32Array(id.data.buffer).set(P.u); g.putImageData(id, 0, 0); return c;
}
const inDiamond = (x, y) => Math.abs(x + 0.5 - HW) / HW + Math.abs(y + 0.5 - HH) / HH <= 1;
export { inDiamond };
// tile-local coordinates of a pixel inside a 24x12 diamond: u (towards +x, lower right) and v (towards +y, lower left), 0..1
export const tileUV = (x, y) => { const dx = (x + 0.5 - HW) / HW, dy = (y + 0.5) / HH; return [(dy + dx) / 2, (dy - dx) / 2]; };

// ---------------------------------------------------------------- the iso sprite builder
const SHADE = [1.0, 0.86, 0.66];
export function Sprite(w, d, zmax, opt = {}) {
  const pad = opt.pad ?? 3, nf = opt.frames || 1;
  const SW = Math.ceil((w + d) * HW + pad * 2), SH = Math.ceil((w + d) * HH + zmax + pad * 2), OX = d * HW + pad, OY = zmax + pad;
  const P = Buf(SW, SH), Z = new Float32Array(SW * SH).fill(-1e9), E = [];
  for (let f = 0; f < nf; f++) E.push(new Uint32Array(SW * SH));
  const B = { P, Z, E, nf, OX, OY, SW, SH, cut: Infinity, jag: null, any: false, emit: false, top: 0, w, d };
  const write = (sx, sy, depth, c, z) => {
    const i = sy * SW + sx; if (depth <= Z[i]) return;
    if (B.jag && z > B.jag(sx)) return;
    let col = c, em = 0;
    if (Array.isArray(c)) { col = c[0]; em = c[1]; }
    if (col === -1) return;
    Z[i] = depth; P.u[i] = packC(col); B.any = true;
    if (em) { B.emit = true; if (typeof em === 'number') { for (let f = 0; f < nf; f++) E[f][i] = packC(em); } else for (let f = 0; f < nf; f++) E[f][i] = em[f] ? packC(em[f]) : 0; }
    else if (E[0][i]) for (let f = 0; f < nf; f++) E[f][i] = 0;
  };
  // a box: (bx,by) tile-unit origin, z0 base height in px, bw,bd tile-unit size, h height px; paint(p) -> colour | [colour, emissive] | -1 | undefined
  B.box = function (bx, by, z0, bw, bd, h, color, paint) {
    if (z0 >= B.cut) return; const z1 = Math.min(z0 + h, B.cut), capped = z0 + h > B.cut;
    B.top = Math.max(B.top, z1);
    const x0 = Math.floor(OX + (bx - (by + bd)) * HW) - 1, x1 = Math.ceil(OX + (bx + bw - by) * HW) + 1, y0 = Math.floor(OY + (bx + by) * HH - z1) - 1, y1 = Math.ceil(OY + (bx + bw + by + bd) * HH - z0) + 1;
    for (let sy = Math.max(0, y0); sy <= Math.min(SH - 1, y1); sy++) for (let sx = Math.max(0, x0); sx <= Math.min(SW - 1, x1); sx++) {
      const dx = sx + 0.5 - OX, dy = sy + 0.5 - OY; let face = -1, u = 0, v = 0, z = 0;
      const uu = ((dy + z1) / HH + dx / HW) / 2, vv = ((dy + z1) / HH - dx / HW) / 2;
      if (uu >= bx && uu < bx + bw && vv >= by && vv < by + bd) { face = 0; u = uu; v = vv; z = z1; }
      else { const vF = by + bd, uF = dx / HW + vF, zz = (uF + vF) * HH - dy; if (uF >= bx && uF < bx + bw && zz >= z0 && zz < z1) { face = 1; u = uF; v = vF; z = zz; }
        else { const uR = bx + bw, vR = uR - dx / HW, z2 = (uR + vR) * HH - dy; if (vR >= by && vR < by + bd && z2 >= z0 && z2 < z1) { face = 2; u = uR; v = vR; z = z2; } } }
      if (face < 0) continue;
      const p = { face, u, v, z, sx, sy, bx, by, bw, bd, h, z0, z1, a: face === 1 ? u - bx : face === 2 ? v - by : 0, len: face === 1 ? bw : face === 2 ? bd : 0, zr: z - z0, cutTop: face === 0 && capped };
      let c = p.cutTop ? 0x9a9184 : paint ? paint(p) : undefined;
      if (c === undefined) c = color;
      if (c === -1) continue;
      const sh = SHADE[face];
      if (Array.isArray(c)) write(sx, sy, u + v + z / HH, [mul(c[0], sh), c[1]], z); else write(sx, sy, u + v + z / HH, mul(c, sh), z);
    }
  };
  // a height field over a rectangle: f(lu, lv) -> height above z0 in px (or < 0 for nothing). Ray-marched front to back.
  // Where the field jumps (gable ends, the sides of a cylinder, stacked tiers) the ray meets a vertical wall at its own height.
  B.field = function (bx, by, z0, bw, bd, f, color, paint, opts = {}) {
    if (z0 >= B.cut) return;
    const cap = B.cut - z0;
    const F = (lu, lv) => { if (lu < 0 || lv < 0 || lu > bw || lv > bd) return -1; const h = f(lu, lv); return h < 0 ? h : Math.min(h, cap); };
    let hmax = opts.hmax ?? 0; if (opts.hmax === undefined) for (let j = 0; j <= 20; j++) for (let i = 0; i <= 20; i++) hmax = Math.max(hmax, F(bw * i / 20, bd * j / 20));
    hmax = Math.min(hmax, cap); if (hmax < 0) return; B.top = Math.max(B.top, z0 + hmax);
    const x0 = Math.floor(OX + (bx - (by + bd)) * HW) - 1, x1 = Math.ceil(OX + (bx + bw - by) * HW) + 1, y0 = Math.floor(OY + (bx + by) * HH - z0 - hmax) - 2, y1 = Math.ceil(OY + (bx + bw + by + bd) * HH - z0) + 1;
    const step = 0.35 / HH, e = 0.07;
    for (let sx = Math.max(0, x0); sx <= Math.min(SW - 1, x1); sx++) {
      const dx = (sx + 0.5 - OX) / HW;   // = u - v
      for (let sy = Math.max(0, y0); sy <= Math.min(SH - 1, y1); sy++) {
        const dy = sy + 0.5 - OY;
        const sMax = Math.min(2 * (bx + bw) - dx, 2 * (by + bd) + dx) - 1e-4, sMin = Math.max(2 * bx - dx, 2 * by + dx);
        if (sMax <= sMin) continue;
        let hit = 0, lu = 0, lv = 0, hz = 0;
        for (let s = sMax; s >= sMin - 1e-9; s -= step) {
          const rz = s * HH - dy - z0; if (rz < -0.01) continue;
          const u = (s + dx) / 2, v = (s - dx) / 2, h = F(u - bx, v - by); if (h < 0 || rz > h + 0.01) continue;
          lu = u - bx; lv = v - by; if (h - rz > 2.5) { hit = 2; hz = z0 + rz; } else { hit = 1; hz = z0 + h; } break;
        }
        if (!hit) continue;
        let p, sh;
        if (hit === 1) {
          const fu = (F(Math.min(bw, lu + 0.02), lv) - F(Math.max(0, lu - 0.02), lv)) / (0.04 * 12), fv = (F(lu, Math.min(bd, lv + 0.02)) - F(lu, Math.max(0, lv - 0.02))) / (0.04 * 12);
          const L = Math.hypot(fu, fv, 1), nu = -fu / L, nv = -fv / L, nz = 1 / L;
          if (nz < 0.25) { hit = 2; } else { sh = clamp(0.45 + 0.55 * nz + 0.41 * nv + 0.21 * nu, 0.32, 1.06); p = { face: 0, slope: nz < 0.999, u: lu + bx, v: lv + by, z: hz, sx, sy, bx, by, bw, bd, z0, lu, lv, nz, nu, nv, zr: hz - z0, a: 0 }; }
        }
        if (hit === 2) {
          const h0 = F(lu, lv), ou = Math.max(0, h0 - Math.max(0, F(lu + e, lv))), ov = Math.max(0, h0 - Math.max(0, F(lu, lv + e))), L = Math.hypot(ou, ov) || 1, nu = ou / L, nv = ov / L;
          sh = clamp(0.45 + 0.41 * nv + 0.21 * nu, 0.4, 0.9);
          const face = nv >= nu ? 1 : 2;
          p = { face, wall: true, u: lu + bx, v: lv + by, z: hz, sx, sy, bx, by, bw, bd, z0, lu, lv, nu, nv, nz: 0, zr: hz - z0, a: face === 1 ? lu : lv, len: face === 1 ? bw : bd };
        }
        let c = (p.wall && opts.wall) ? opts.wall(p) : paint ? paint(p) : undefined;
        if (c === undefined) c = p.wall && opts.wallColor !== undefined ? opts.wallColor : color;
        if (c === -1 || c === undefined) continue;
        if (Array.isArray(c)) write(sx, sy, p.u + p.v + hz / HH, [mul(c[0], sh), c[1]], hz); else write(sx, sy, p.u + p.v + hz / HH, mul(c, sh), hz);
      }
    }
  };
  // a cylinder (chimneys, silos, tanks, round towers): centre (cx,cy) in tile units, radius in tile units, h px
  B.cyl = function (cx, cy, z0, r, h, color, paint) {
    B.field(cx - r, cy - r, z0, r * 2, r * 2, (lu, lv) => (Math.hypot(lu - r, lv - r) <= r ? h : -1), color, p => {
      p.ang = Math.atan2(p.lv - r, p.lu - r); p.top = !p.wall; p.a = (p.ang + Math.PI) / (2 * Math.PI) * 2 * Math.PI * r; return paint ? paint(p) : undefined;
    }, { hmax: h });
  };
  return B;
}
// finish: internal edge lines (depth discontinuities), outline, canvases
export function finish(B, opt = {}) {
  const { P, Z, SW, SH } = B;
  if (opt.edges !== false) {
    const out = P.u.slice();
    for (let y = 1; y < SH; y++) for (let x = 0; x < SW; x++) {
      const i = y * SW + x; if (!P.u[i]) continue;
      const up = (y - 1) * SW + x, lf = i - 1;
      if ((P.u[up] && Z[up] - Z[i] > 1.4) || (x > 0 && P.u[lf] && Z[lf] - Z[i] > 1.4)) out[i] = packC(mix(unpack(P.u[i]), INK, opt.edgeK ?? 0.45));
    }
    P.u.set(out);
  }
  if (opt.wear || opt.ab || opt.vines) weather(B, opt.wear || 0, !!opt.ab, opt.seed || 1, opt.vines || 0);
  if (opt.outline !== false) outline(P, opt.ink ?? INK);
  // crop the empty sky above the sprite (sprites are created with generous headroom)
  let y0 = 0; outer: for (; y0 < SH - 1; y0++) { for (let x = 0; x < SW; x++) { const i = y0 * SW + x; if (P.u[i] || (B.emit && B.E[0][i])) break outer; } }
  y0 = Math.max(0, y0 - 1); const h = SH - y0;
  const crop = U => (y0 ? U.subarray(y0 * SW) : U);
  const r = { c: toCanvas({ w: SW, h, u: crop(P.u) }), ox: B.OX, oy: B.OY - y0, w: SW, h, top: B.top, e: null };
  if (B.emit && !opt.dark) {
    r.e = B.E.map(E => { let any = false; for (let i = 0; i < E.length; i++) if (E[i]) { any = true; break; } return any ? toCanvas({ w: SW, h, u: crop(E) }) : null; });
    if (!r.e.some(Boolean)) r.e = null;
  }
  return r;
}
// wear: darker patches and holes; abandonment: no lights, vines creeping up from the ground, broken panes
export function weather(B, wear, ab, seed, vines) {
  const { P, SW, SH } = B, green = [0x3d7a34, 0x4f9440, 0x67ad4c, 0x2f6a2c], amt = clamp((ab ? 0.45 : 0) + vines, 0, 1), base = B.OY + (B.w + B.d) * HH;
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const i = y * SW + x; if (!P.u[i]) continue; const r = hash2(x, y, seed + 17), c = unpack(P.u[i]);
    if (wear >= 1 && r > 0.86) P.u[i] = packC(mul(c, 0.74));
    if (wear >= 2 && hash2(x >> 1, y >> 1, seed + 9) > 0.86) P.u[i] = packC(mul(c, 0.42));
    if (amt > 0) {
      if (ab) P.u[i] = packC(mix(unpack(P.u[i]), 0x6e6c66, 0.28));                       // dust and grime
      const hgt = clamp((base - y) / Math.max(20, B.top + 10), 0, 1), n = vnoise(x / 5, y / 8, seed) * 0.75 + vnoise(x / 2, y / 2, seed + 1) * 0.25;
      if (n > 1 - amt * (1.1 - hgt) * 0.8) P.u[i] = packC(n > 1.06 - amt * (1.1 - hgt) * 0.8 ? pick([0x4f9440, 0x67ad4c], hash2(x, y, 5)) : pick([0x2f6a2c, 0x3d7a34], hash2(x, y, 6)));
    }
  }
}
// glow sprite for light pools
export function glowSprite(r, rgbStr = '255,200,110') {
  const c = mkCanvas(r * 2, r * 2), g = c.getContext('2d'), gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, `rgba(${rgbStr},0.9)`); gr.addColorStop(0.4, `rgba(${rgbStr},0.35)`); gr.addColorStop(1, `rgba(${rgbStr},0)`); g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); return c;
}
