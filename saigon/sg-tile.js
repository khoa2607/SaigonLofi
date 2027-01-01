'use strict';
// ===== Saigon city world — software rasteriser and ground painter (DOM-free) =====
// Every picture (map tiles, vehicles, people, trees) is drawn by the same few primitives into typed arrays:
//   C colour 0xRRGGBB, or -1 empty · H height in pixels above the ground point seen at that pixel (also the depth: at one pixel, higher = nearer) ·
//   E light code · F face id (for the ink lines). Ground values of H: 0 plain, -1 paved (gets wet and mirrors), -2 water.
// Light codes: 0 none · 1..63 light falling on the surface · 64 + colour * 12 + phase: a lit thing (phase = when it is switched on, see SG.lightTables in sg-view.js).
const SGR = (() => {
  const INK = 0x2b1a16, SHADOW = 0x6a3f45, LIGHT = 0xfff1d6;
  const mix = (a, b, t) => { const ar = a >> 16 & 255, ag = a >> 8 & 255, ab = a & 255; return ((ar + ((b >> 16 & 255) - ar) * t) << 16) | ((ag + ((b >> 8 & 255) - ag) * t) << 8) | (ab + ((b & 255) - ab) * t); };
  const sh = (c, f) => f > 0 ? mix(c, LIGHT, f) : f < 0 ? mix(c, 0x3a221c, -f) : c;
  const h2 = (x, y) => { let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1); h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h ^= h >>> 13; return (h >>> 8 & 1023) / 1023; };
  const vn = (x, y) => { const a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), p = h2(a, b), q = h2(a + 1, b), r = h2(a, b + 1), s = h2(a + 1, b + 1); return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v; };
  const em = (c, ph) => 64 + c * 12 + ph;
  const S = { EM: 0, X0: 0 };                                                // shaders set S.EM to light the pixel they return
  // drawing surface: x0, y0 = absolute screen pixel of its top-left corner at p pixels per metre
  function surf(x0, y0, w, h, p) { const n = w * h; return { x0, y0, w, h, p, n, C: new Int32Array(n).fill(-1), H: new Int16Array(n).fill(-32000), E: new Uint8Array(n), F: new Int32Array(n), M: null, id: 1 }; }
  // filled polygon on the ground. rings: metre lists. fn(wx, wy, sx, sy) -> colour / -1, or a colour
  const xs = new Float64Array(4096);
  function poly(R, rings, c, hv, em0) {
    const { x0, y0, w, h, p, C, H, E } = R, fn = typeof c === 'function' ? c : null; let a = 1e9, b = -1e9;
    for (const r of rings) for (let i = 0; i < r.length; i += 2) { const y = (r[i] + r[i + 1]) * p / 2 - y0; if (y < a) a = y; if (y > b) b = y; }
    const ya = Math.max(0, Math.ceil(a - .5)), yb = Math.min(h - 1, Math.floor(b - .5));
    for (let y = ya; y <= yb; y++) {
      const yy = y + .5 + y0; let n = 0;
      for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const q0 = (r[j] + r[j + 1]) * p / 2, q1 = (r[i] + r[i + 1]) * p / 2; if ((q0 <= yy) !== (q1 <= yy)) { const u0 = (r[j] - r[j + 1]) * p, u1 = (r[i] - r[i + 1]) * p; if (n < 4096) xs[n++] = u0 + (u1 - u0) * (yy - q0) / (q1 - q0) - x0; } }
      if (n < 2) continue; if (n === 2) { if (xs[0] > xs[1]) { const t = xs[0]; xs[0] = xs[1]; xs[1] = t; } } else xs.subarray(0, n).sort();
      for (let k = 0; k + 1 < n; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k] - .5)), xb = Math.min(w - 1, Math.floor(xs[k + 1] - .5 - 1e-9)); let o = y * w + xa;
        for (let x = xa; x <= xb; x++, o++) { let q = c; if (fn) { const u = (x + x0 + .5) / p, v = yy * 2 / p; S.EM = 0; q = fn((v + u) / 2, (v - u) / 2, x + x0, y + y0); if (q < 0) continue; if (S.EM) E[o] = S.EM; } C[o] = q; if (hv !== undefined) H[o] = hv; if (em0 !== undefined) E[o] = em0; }
      }
    }
  }
  // sloped or flat polygon in space: pts [x, y, z, ...] in metres. fn(wx, wy, z) -> colour / -1
  function plane(R, P, c, o) {
    o = o || {}; const { x0, y0, w, h, p, C, H, E, F } = R, n = P.length / 3, fn = typeof c === 'function' ? c : null, id = ++R.id; let a = 1e9, b = -1e9;
    const X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n); let flat = true;
    for (let i = 0; i < n; i++) { X[i] = (P[i * 3] - P[i * 3 + 1]) * p - x0; Z[i] = P[i * 3 + 2] * p; Y[i] = (P[i * 3] + P[i * 3 + 1]) * p / 2 - Z[i] - y0; if (Y[i] < a) a = Y[i]; if (Y[i] > b) b = Y[i]; if (Z[i] !== Z[0]) flat = false; }
    let gx = 0, gy = 0, g0 = Z[0];
    if (!flat) { let best = 0; for (let i = 1; i < n - 1; i++) { const d = (X[i] - X[0]) * (Y[i + 1] - Y[0]) - (X[i + 1] - X[0]) * (Y[i] - Y[0]); if (Math.abs(d) > Math.abs(best)) { best = d; gx = ((Z[i] - Z[0]) * (Y[i + 1] - Y[0]) - (Z[i + 1] - Z[0]) * (Y[i] - Y[0])) / d; gy = ((X[i] - X[0]) * (Z[i + 1] - Z[0]) - (X[i + 1] - X[0]) * (Z[i] - Z[0])) / d; } } if (Math.abs(best) < .5) return; g0 = Z[0] - gx * X[0] - gy * Y[0]; }
    const ya = Math.max(0, Math.ceil(a - .5)), yb = Math.min(h - 1, Math.floor(b - .5)), bias = o.bias || 0;
    for (let y = ya; y <= yb; y++) {
      const yy = y + .5; let m = 0; for (let i = 0, j = n - 1; i < n; j = i++) if ((Y[j] <= yy) !== (Y[i] <= yy)) xs[m++] = X[j] + (X[i] - X[j]) * (yy - Y[j]) / (Y[i] - Y[j]); if (m < 2) continue; if (m === 2) { if (xs[0] > xs[1]) { const t = xs[0]; xs[0] = xs[1]; xs[1] = t; } } else xs.subarray(0, m).sort();
      for (let k = 0; k + 1 < m; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k] - .5)), xb = Math.min(w - 1, Math.floor(xs[k + 1] - .5 - 1e-9)); let q = y * w + xa;
        for (let x = xa; x <= xb; x++, q++) { const z = flat ? g0 : g0 + gx * (x + .5) + gy * yy; if (z + bias < H[q]) continue; let v = c; if (fn) { const u = (x + x0 + .5) / p, t = (yy + y0 + z) * 2 / p; S.EM = o.em || 0; v = fn((t + u) / 2, (t - u) / 2, z / p); if (v < 0) continue; E[q] = S.EM; } else E[q] = o.em || 0; C[q] = v; H[q] = z; F[q] = id; }
      }
    }
  }
  // upright wall from (ax, ay) to (bx, by), z0..z1. fn(u, v, x) -> colour / -1: u metres from the wall's LEFT end on screen, v metres above z0
  function wall(R, ax, ay, bx, by, z0, z1, c, o) {
    o = o || {}; let sa = (ax - ay) * R.p, sb = (bx - by) * R.p; if (sa > sb) { let t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; t = sa; sa = sb; sb = t; }
    const { x0, y0, w, h, p, C, H, E, F } = R, L = Math.hypot(bx - ax, by - ay), fn = typeof c === 'function' ? c : null, id = ++R.id, ga = (ax + ay) * p / 2, gb = (bx + by) * p / 2, d = sb - sa; if (d < .01) return;
    const xa = Math.max(0, Math.ceil(sa - x0 - .5)), xb = Math.min(w - 1, Math.floor(sb - x0 - .5 - 1e-9)), bias = o.bias || 0; S.X0 = Math.ceil(sa - .5);
    for (let x = xa; x <= xb; x++) {
      const t = (x + x0 + .5 - sa) / d, g = ga + (gb - ga) * t - y0, u = t * L, ya = Math.max(0, Math.ceil(g - z1 * p - .5)), yb = Math.min(h - 1, Math.floor(g - z0 * p - .5)); let q = ya * w + x;
      for (let y = ya; y <= yb; y++, q += w) { const H1 = g - y - .5; if (H1 + bias < H[q]) continue; let v = c; if (fn) { S.EM = o.em || 0; v = fn(u, H1 / p - z0, x + x0); if (v < 0) continue; E[q] = S.EM; } else E[q] = o.em || 0; C[q] = v; H[q] = H1 + .5; F[q] = id; }
    }
  }
  // ball (canopies, heads, helmets, lanterns): shaded disc, squash = height / width
  function ball(R, x, y, z, r, c, o) {
    o = o || {}; const { x0, y0, w, h, p, C, H, E, F } = R, sq = o.sq || 1, sx = (x - y) * p - x0, g = (x + y) * p / 2, sy = g - z * p - y0, rx = r * p, ry = r * p * sq, id = ++R.id, fn = typeof c === 'function' ? c : null, bulge = r * p * .6;
    for (let yy = Math.max(0, Math.ceil(sy - ry - .5)); yy <= Math.min(h - 1, Math.floor(sy + ry - .5)); yy++) {
      const ny = (yy + .5 - sy) / ry, hw = rx * Math.sqrt(Math.max(0, 1 - ny * ny)); let xa = Math.max(0, Math.ceil(sx - hw - .5)); const xb = Math.min(w - 1, Math.floor(sx + hw - .5 - 1e-9));
      for (let q = yy * w + xa; xa <= xb; xa++, q++) { const nx = (xa + .5 - sx) / rx, hh = g - y0 - yy - .5 + bulge * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); if (hh < H[q]) continue; const l = (-nx * .5 - ny * .8); let v = fn ? fn(nx, ny, xa + x0, yy + y0) : c; if (v < 0) continue; if (!o.flat) v = l > .55 ? mix(v, LIGHT, .22) : l < -.35 ? mix(v, SHADOW, .34) : v; C[q] = v; H[q] = hh; E[q] = o.em || 0; F[q] = id; }
    }
  }
  // upright prism over a footprint [x, y, ...] (either winding). wall(i, ax, ay, bx, by, face) -> shader / colour; roof shader / colour / null
  function shadeOf(nx, ny) { return Math.max(0, Math.min(1, (nx - ny + 1) / 2)) * .31; }         // +y faces are lit, +x faces fall into plum shade
  function prism(R, p, z0, z1, wc, rc, o) {
    o = o || {}; const n = p.length; let A = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; A += p[i] * p[j + 1] - p[j] * p[i + 1]; } const sg = A > 0 ? 1 : -1;
    for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, ax = p[i], ay = p[i + 1], bx = p[j], by = p[j + 1], l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l * sg, ny = -(bx - ax) / l * sg; if (nx + ny <= 1e-6 || z1 <= z0) continue;
      const s = shadeOf(nx, ny), f = typeof wc === 'function' ? wc(i / 2, nx, ny, l, s) : wc; if (f === null) continue;
      wall(R, ax, ay, bx, by, z0, z1, typeof f === 'function' ? (u, v, x) => { const c = f(u, v, x); return c < 0 ? c : s ? mix(c, SHADOW, s) : c; } : mix(f, SHADOW, s), o); }
    if (rc !== null && rc !== undefined) { const P = []; for (let i = 0; i < n; i += 2) P.push(p[i], p[i + 1], z1); plane(R, P, rc, o); }
  }
  // box centred on a local frame: o = origin {x, y, ux, uy} (u along, v to the left of u)
  function obox(R, f, u0, v0, z0, du, dv, dz, c, top, o) { const q = [], a = [[u0, v0], [u0 + du, v0], [u0 + du, v0 + dv], [u0, v0 + dv]]; for (const [u, v] of a) q.push(f.x + f.ux * u - f.uy * v, f.y + f.uy * u + f.ux * v); prism(R, q, z0, z0 + dz, () => c, top === undefined ? (typeof c === 'number' ? mix(c, LIGHT, .16) : null) : top, o); }
  const at = (f, u, v) => [f.x + f.ux * u - f.uy * v, f.y + f.uy * u + f.ux * v];
  // thin line in space (wires, masts, cables)
  function line(R, x1, y1, z1, x2, y2, z2, c, o) {
    o = o || {}; const { x0, y0, w, h, p, C, H, E, F } = R, a = (x1 - y1) * p - x0, b = (x1 + y1) * p / 2 - y0, a2 = (x2 - y2) * p - x0, b2 = (x2 + y2) * p / 2 - y0, n = Math.ceil(Math.max(Math.abs(a2 - a), Math.abs(b2 - b - (z2 - z1) * p), 1)), sag = o.sag || 0, th = o.w || 1;
    if (Math.max(a, a2) < 0 || Math.min(a, a2) > w) return;
    for (let i = 0; i <= n; i++) { const t = i / n, z = (z1 + (z2 - z1) * t - sag * 4 * t * (1 - t)) * p, x = Math.floor(a + (a2 - a) * t), y = Math.floor(b + (b2 - b) * t - z); for (let k = 0; k < th; k++) { const xx = x + k; if (xx < 0 || y < 0 || xx >= w || y >= h) continue; const q = y * w + xx; if (z < H[q]) continue; C[q] = c; H[q] = z; if (!o.keepE) E[q] = o.em || 0; F[q] = o.id || -7; } }
  }
  // soft pool of light on whatever is near the ground
  function pool(R, x, y, r, lv, zmax) { const { x0, y0, w, h, p, H, E } = R, sx = (x - y) * p - x0, sy = (x + y) * p / 2 - y0, rx = r * p * 1.41, ry = rx / 2, zm = (zmax || 2) * p; for (let b = Math.max(0, Math.ceil(sy - ry)); b < Math.min(h, sy + ry); b++) for (let a = Math.max(0, Math.ceil(sx - rx)); a < Math.min(w, sx + rx); a++) { const d = ((a - sx) / rx) ** 2 + ((b - sy) / ry) ** 2; if (d >= 1) continue; const q = b * w + a; if (H[q] > zm || E[q] > 63) continue; const l = Math.round(lv * (1 - d) * (1 - d * .4) + ((a ^ b) & 1 ? .25 : -.25)); if (l > E[q]) E[q] = l; } }
  // drop shadow: footprint swept along the light; only darkens ground pixels, never twice
  function shadow(R, p, hgt) {
    if (!R.M) R.M = new Uint8Array(R.n); const l = Math.min(hgt, 34) * .5, dx = l * .86, dy = -l * .3, n = p.length, M = R.M, mark = pts => { const { x0, y0, w, h } = R, q = R.p; let a = 1e9, b = -1e9; for (let i = 0; i < pts.length; i += 2) { const y = (pts[i] + pts[i + 1]) * q / 2 - y0; a = Math.min(a, y); b = Math.max(b, y); } for (let y = Math.max(0, Math.ceil(a - .5)); y <= Math.min(h - 1, Math.floor(b - .5)); y++) { const yy = y + .5 + y0; let m = 0; for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) { const s0 = (pts[j] + pts[j + 1]) * q / 2, s1 = (pts[i] + pts[i + 1]) * q / 2; if ((s0 <= yy) !== (s1 <= yy)) xs[m++] = (pts[j] - pts[j + 1]) * q + ((pts[i] - pts[i + 1]) - (pts[j] - pts[j + 1])) * q * (yy - s0) / (s1 - s0) - x0; } if (m < 2) continue; if (m === 2) { if (xs[0] > xs[1]) { const t = xs[0]; xs[0] = xs[1]; xs[1] = t; } } else xs.subarray(0, m).sort(); for (let k = 0; k + 1 < m; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - .5)), e = Math.min(w - 1, Math.floor(xs[k + 1] - .5)); x <= e; x++) M[y * w + x] = 1; } };
    const t = new Float64Array(n); for (let i = 0; i < n; i += 2) { t[i] = p[i] + dx; t[i + 1] = p[i + 1] + dy; } mark(t); for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; mark([p[i], p[i + 1], p[j], p[j + 1], t[j], t[j + 1], t[i], t[i + 1]]); }
  }
  function applyShadow(R) { const { M, C, H } = R; if (!M) return; for (let i = 0; i < R.n; i++) if (M[i] && H[i] <= 0) C[i] = mix(C[i], H[i] === -2 ? 0x1f3a44 : 0x4a2f3c, .34); }
  // cocoa ink: crease lines where faces meet, stronger where the picture jumps in depth
  function ink(R, k, sil) {
    const { w, h, C, H, F } = R, o = C.slice(); k = k === undefined ? 1 : k;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, hi = H[i]; if (C[i] < 0 || hi <= 0) continue; const f = F[i]; let a = 0;
      for (const j of [i - 1, i + 1, i - w, i + w]) { if (F[j] === f && C[j] >= 0) continue; const e = C[j] < 0 ? 99 : hi - H[j]; if (e > 3) a = Math.max(a, .5); else if (e > 1.2) a = Math.max(a, .26); else if (j === i - 1 || j === i - w) a = Math.max(a, .12); }
      if (a) o[i] = mix(C[i], INK, a * k); }
    if (sil) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (C[i] >= 0) continue; let j = -1; if (x > 0 && C[i - 1] >= 0) j = i - 1; else if (x < w - 1 && C[i + 1] >= 0) j = i + 1; else if (y > 0 && C[i - w] >= 0) j = i - w; else if (y < h - 1 && C[i + w] >= 0) j = i + w; if (j >= 0) { o[i] = mix(C[j], INK, .8); H[i] = H[j]; } }
    R.C.set(o);
  }
  // copy a ready sprite (SG sprite format, see sg-sprites.js) so that its foot stands at (x, y, z)
  function blit(R, s, x, y, z) { const { x0, y0, w, h, p, C, H, E, F } = R, px = Math.round((x - y) * p) - x0 - s.ax, zz = Math.round((z || 0) * p), py = Math.round((x + y) * p / 2) - y0 - s.ay - zz, id = ++R.id; if (px >= w || py >= h || px + s.w < 0 || py + s.h < 0) return; for (let b = Math.max(0, -py); b < Math.min(s.h, h - py); b++) for (let a = Math.max(0, -px), q = b * s.w + a, r = (b + py) * w + a + px; a < Math.min(s.w, w - px); a++, q++, r++) { const c = s.C[q]; if (c < 0) continue; const hh = s.H[q] + zz; if (hh < H[r]) continue; C[r] = c; H[r] = hh; E[r] = s.E[q]; F[r] = id; } }
  return { S, surf, poly, plane, wall, ball, prism, obox, at, line, pool, shadow, applyShadow, ink, blit, mix, sh, h2, vn, em, shadeOf, INK, SHADOW, LIGHT };
})();
if (typeof module !== 'undefined') module.exports = SGR;
