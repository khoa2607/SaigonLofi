// Ski Resort: small shared helpers (seeded randomness, noise, easing). Everything deterministic is seeded; Math.random is used only for render-only effects.
export function mulberry32(a) { return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash2 = (x, y, s = 0) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, s = 0, o = 4) => { let a = 0.5, f = 1, sum = 0, n = 0; for (let i = 0; i < o; i++) { sum += a * vnoise(x * f, y * f, s + i * 7); n += a; a *= 0.5; f *= 2; } return sum / n; };
export const ridged = (x, y, s = 0, o = 4) => { let a = 0.5, f = 1, sum = 0, n = 0; for (let i = 0; i < o; i++) { sum += a * (1 - Math.abs(vnoise(x * f, y * f, s + i * 11) * 2 - 1)); n += a; a *= 0.5; f *= 2; } return sum / n; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const smax = (a, b, k) => { const h = clamp(0.5 + 0.5 * (a - b) / k, 0, 1); return lerp(b, a, h) + k * h * (1 - h); };
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
// Catmull-Rom through points [[x,z],...] -> denser polyline
export function spline(pts, per = 8) {
  const out = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; out.push([0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3), 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
  }
  out.push(pts[n - 1].slice()); return out;
}
export function polyLen(pl) { const L = [0]; for (let i = 1; i < pl.length; i++) L.push(L[i - 1] + Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1])); return L; }
// a polyline with cumulative arc length, sampled by distance
export class Path {
  constructor(pts) { this.p = pts; this.L = polyLen(pts); this.len = this.L[this.L.length - 1]; }
  at(d) { d = clamp(d, 0, this.len); let lo = 0, hi = this.L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.L[m] <= d) lo = m; else hi = m; } const t = (d - this.L[lo]) / Math.max(1e-6, this.L[hi] - this.L[lo]), a = this.p[lo], b = this.p[hi]; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), dx: b[0] - a[0], dz: b[1] - a[1], i: lo }; }
  nearest(x, z) { let best = 1e9, bi = 0, bt = 0; for (let i = 0; i < this.p.length - 1; i++) { const a = this.p[i], b = this.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), px = a[0] + dx * t, pz = a[1] + dz * t, d = (x - px) ** 2 + (z - pz) ** 2; if (d < best) { best = d; bi = i; bt = t; } } return { d: Math.sqrt(best), s: this.L[bi] + bt * (this.L[bi + 1] - this.L[bi]) }; }
}
