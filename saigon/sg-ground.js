'use strict';
// ===== Saigon city world — ground: soil, parks, water, pavements, carriageways, markings, decks of bridges and the metro viaduct (DOM-free) =====
const SGG = (() => {
  const { mix, h2, vn, em, S } = SGR, G = {}, _a = {}, _b = {};
  const SEA = { spring: [0x86a65a, 0x6f9450], summer: [0x7ba24c, 0x648c40], fall: [0x9aa055, 0x858a47], winter: [0x94a676, 0x7d9366] };
  const dith = (a, b, v, sx, sy) => ((sx & 1) ^ (sy & 1) ? v > .5 : v > .62) ? a : b;
  function kindFn(k, p, o) {
    const g = SEA[o.season] || SEA.spring, hi = p >= 4;
    switch (k) {
      case 0: return (x, y, sx, sy) => { const v = vn(x / 14, y / 14); return dith(0x7f9a84, 0x7a9681, v, sx, sy); };
      case 1: case 2: case 18: return (x, y, sx, sy) => { const v = vn(x / 7, y / 7), r = h2(sx, sy); return r > .965 && hi ? (k === 1 && r > .99 ? (r > .995 ? 0xf0c85a : 0xe89aa8) : mix(g[1], 0x4a6a34, .4)) : k === 18 ? (Math.floor((x + y) / 9) & 1 ? g[0] : mix(g[0], g[1], .5)) : dith(g[0], g[1], v, sx, sy); };
      case 3: return (x, y, sx, sy) => dith(mix(g[1], 0x4f6b3a, .35), g[1], vn(x / 5, y / 5), sx, sy);
      case 4: return (x, y, sx, sy) => { const u = x % 4.5, v = y % 3; return p >= 2 && u > 1 && u < 2.9 && v > .8 && v < 2 && h2(Math.floor(x / 4.5), Math.floor(y / 3)) > .25 ? (v < 1.2 ? 0xa59c94 : 0xd9d0c4) : dith(g[0], g[1], vn(x / 6, y / 6), sx, sy); };
      case 5: return (x, y, sx, sy) => Math.floor(x / 5) & 1 ? 0x7da652 : 0x74994c;
      case 6: return (x, y, sx, sy) => h2(sx >> 1, sy) > .9 ? 0xc4ecec : 0x7ccfd6;
      case 7: return (x, y, sx, sy) => dith(0xe2cb9c, 0xd8bf90, vn(x / 5, y / 5), sx, sy);
      case 8: case 17: return (x, y, sx, sy) => { const a = Math.floor(x / 1.2), b = Math.floor(y / 1.2), c = (a + b) & 1 ? 0xd9c6ab : 0xcfbb9f; return p >= 8 && (x - a * 1.2 < .09 || y - b * 1.2 < .09) ? 0xb39d84 : h2(a, b) > .9 ? mix(c, 0xb88f74, .35) : c; };
      case 9: return (x, y, sx, sy) => p >= 8 && (Math.abs(x % 2.4) < .1 || Math.abs(y % 2.4) < .1) ? 0xb3a58e : dith(0xcbbca2, 0xc3b399, vn(x / 6, y / 6), sx, sy);
      case 10: return (x, y, sx, sy) => dith(0xb9ada0, 0xafa294, vn(x / 9, y / 9), sx, sy);
      case 11: return (x, y, sx, sy) => dith(0xaaa67e, 0xa0a077, vn(x / 12, y / 12), sx, sy);
      case 12: return (x, y, sx, sy) => { const q = Math.floor(x / 42) * 7 + Math.floor(y / 30) * 3, c = [0x9ab05e, 0xa9b566, 0x86a158, 0xb5ac6c][(q & 1023) % 4]; return p >= 1 && (x % 42 + 42) % 42 < 1.5 ? 0x8a7c56 : (Math.floor(y / 2.2) & 1) && p >= 2 ? mix(c, 0x5c7038, .18) : c; };
      case 13: return (x, y, sx, sy) => dith(0xc9a982, 0xbb9a74, vn(x / 7, y / 7), sx, sy);
      case 14: return (x, y, sx, sy) => p >= 4 && ((x % 2.6) + 2.6) % 2.6 < .16 && ((y % 11) + 11) % 11 < 4.6 ? 0xe6dfd2 : 0x8e8784;
      case 15: return (x, y, sx, sy) => dith(0x8ea56c, 0x7d9a78, vn(x / 8, y / 8), sx, sy);
      case 16: return (x, y, sx, sy) => p >= 8 && (Math.abs(x % 1) < .09 || Math.abs(y % 1) < .09) ? 0xad8467 : dith(0xcda585, 0xc49b7b, vn(x / 5, y / 5), sx, sy);
      case 19: return (x, y, sx, sy) => dith(0x9d9a97, 0x959290, vn(x / 20, y / 20), sx, sy);
    }
    return 0xc9b89a;
  }
  // a strip along one segment: lateral range l0..l1 (left of travel is negative), s range in metres
  function strip(R, ax, ay, bx, by, s0, s1, l0, l1, c, hv, e) { const L = Math.hypot(bx - ax, by - ay) || 1e-6, ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, q = [ax + ux * s0 + nx * l0, ay + uy * s0 + ny * l0, ax + ux * s1 + nx * l0, ay + uy * s1 + ny * l0, ax + ux * s1 + nx * l1, ay + uy * s1 + ny * l1, ax + ux * s0 + nx * l1, ay + uy * s0 + ny * l1]; SGR.poly(R, [q], typeof c === 'function' ? (x, y, sx, sy) => c((x - ax) * ux + (y - ay) * uy, (x - ax) * nx + (y - ay) * ny, sx, sy) : c, hv, e); }
  function disc(R, x, y, r, c, hv, e) { const q = []; for (let i = 0; i < 12; i++) q.push(x + Math.cos(i * Math.PI / 6) * r * 1.02, y + Math.sin(i * Math.PI / 6) * r * 1.02); SGR.poly(R, [q], c, hv, e); }
  function band(R, e, l0, l1, c, hv, lt) {                             // along a whole edge, discs at its vertices close the joints
    const p = e.p, n = p.length; for (let i = 0; i < n - 2; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); strip(R, p[i], p[i + 1], p[i + 2], p[i + 3], 0, L, l0, l1, c, hv, lt); }
    if (l0 < 0 && l1 > 0 && Math.min(-l0, l1) * R.p > 1.2) { const r = Math.min(-l0, l1), f = typeof c === 'function' ? (x, y, sx, sy) => c(x * .7 + y * .7, 0, sx, sy) : c; for (let i = 0; i < n; i += 2) disc(R, p[i], p[i + 1], r, f, hv, lt); }
  }
  // dashes, lines and bars at an offset from the centre line, between distances s0..s1 of the edge
  function paint(R, e, s0, s1, l, w, c) { const P = e.p, D = e.s; for (let i = 1; i < D.length; i++) { const a = Math.max(s0, D[i - 1]), b = Math.min(s1, D[i]); if (b <= a) continue; strip(R, P[i * 2 - 2], P[i * 2 - 1], P[i * 2], P[i * 2 + 1], a - D[i - 1], b - D[i - 1], l - w / 2, l + w / 2, c, -1); } }
  G.stop = (e, end) => { const t = end ? e.tb : e.ta; return t < .1 ? 0 : t + ((end ? e.sb : e.sa) >= 0 && e.L > t * 2 + 14 ? 5 : .6); };      // where traffic waits, metres from that end
  const ASPH = [0x6f6a6c, 0x716b6b, 0x736d6c, 0x77706e, 0x7b7370, 0x827a74, 0xb0a08a, 0x736d6c, 0xa99683, 0xcdb89b];
  function asphalt(c, p) { const b = ASPH[c], d = mix(b, 0x4e464a, .2), l = mix(b, 0xd8c8b0, .16); return c === 9 ? (s, t) => (Math.floor(s / .9) + Math.floor(t / .9)) & 1 ? 0xd6c2a5 : 0xc9b394 : c === 6 || c === 8 ? (s, t, sx, sy) => { const r = h2(sx, sy); return p >= 8 && Math.abs(s % 3) < .1 ? mix(b, 0x6e5c50, .3) : r > .95 ? d : r < .05 ? l : b; } : (s, t, sx, sy) => { const r = h2(sx, sy); return r > .955 ? d : r < .04 ? l : b; }; }
  const pave = p => (s, t, sx, sy) => p >= 8 && (Math.abs(s % .8) < .085 || Math.abs(t % .8) < .085) ? 0xb59079 : h2(Math.floor(s / .8), Math.floor(t / .8)) > .82 ? 0xcfa98b : 0xd8b799;      // gach Tau pavement
  function markings(R, e) {
    const p = R.p, W = e.w, hw = W / 2, W0 = 0xe9e2d3, Y = 0xe6b64a, a = Math.max(G.stop(e, 0), .5), b = e.L - Math.max(G.stop(e, 1), .5), lw = Math.max(.16, .9 / p), n = e.l, major = e.c < 5 || e.c === 7;
    if (b - a > 6 && major) {
      if (!e.ow && n > 1) { if (n > 2) { paint(R, e, a, b, -lw * .9, lw, Y); paint(R, e, a, b, lw * .9, lw, Y); } else for (let s = a; s < b - 2; s += 7) paint(R, e, s, s + 3.4, 0, lw, Y); }
      if (n > 1 && p >= 2) for (let k = 1; k < n; k++) { const l = -hw + .4 + (W - .8) * k / n; if (!e.ow && Math.abs(l) < .6) continue; for (let s = a; s < b - 2; s += 8) paint(R, e, s, s + 3.2, l, lw, W0); if (b - a > 40) { paint(R, e, b - 16, b, l, lw, W0); } }
      if (p >= 4) { if (e.ow) paint(R, e, a, b, -hw + .35, lw, Y); paint(R, e, a, b, hw - .35, lw, W0); if (!e.ow) paint(R, e, a, b, -hw + .35, lw, W0); }
    } else if (e.c === 5 && W > 6 && b - a > 14 && p >= 4) for (let s = a; s < b - 2; s += 7) paint(R, e, s, s + 2.6, 0, lw, mix(W0, ASPH[5], .25));
    if (p < 2) return;
    const zebra = s => { for (let l = -hw + .5; l < hw - .3; l += 1.1) paint(R, e, s, s + 3, l + .25, .55, W0); };
    for (const end of [0, 1]) if ((end ? e.sb : e.sa) >= 0 && e.L > (end ? e.tb : e.ta) * 2 + 14) {
      const t = end ? e.L - e.tb : e.ta; zebra(end ? t - 3.9 : t + .9); const into = end || !e.ow, q = end ? t - 4.9 : t + 4.5; if (into) { const l0 = e.ow ? -hw + .4 : end ? .2 : -hw + .4, l1 = e.ow ? hw - .4 : end ? hw - .4 : -.2; paint(R, e, q, q + .4, (l0 + l1) / 2, l1 - l0, W0);
        if (p >= 4 && e.L > 45 && n > 1) { const m = e.ow ? n : n >> 1; for (let k = 0; k < m; k++) { const l = e.ow ? -hw + .4 + (W - .8) * (k + .5) / n : (end ? 1 : -1) * (.2 + (hw - .6) * (k + .5) / m), s = end ? q - 9 : q + 9, d = end ? 1 : -1; paint(R, e, Math.min(s, s + d * 2.4), Math.max(s, s + d * 2.4), l, .22, W0); for (let j = 0; j < 4; j++) { const z = s + d * (2.4 + j * .3); paint(R, e, Math.min(z, z + d * .32), Math.max(z, z + d * .32), l, .9 - j * .24, W0); } if (k === 0 && m > 1) { const z = s + d * .8; paint(R, e, z - .15, z + .15, l - d * .5, 1, W0); } } } } }
    if (e.cr && e.c < 6) for (const s of e.cr) if (s > a + 3 && s < b - 5) zebra(s - 1.5);
  }
  // street furniture positions shared by the painter and the simulation
  G.lamps = e => { if (e.tn || e.c > 5 && e.c !== 8 || e.L < 18) return []; if (e._l) return e._l; const o = [], st = e.c < 5 ? 30 : 36, off = e.w / 2 + .7; let k = e.id & 1; for (let s = Math.max(10, e.ta + 5); s < e.L - Math.max(6, e.tb + 3); s += st) { const q = SG.at(e, s, _a), d = e.ow || e.c < 4 && e.w > 12 ? 1 : k++ & 1 ? 1 : -1; for (const g of !e.ow && e.w > 12 ? [1, -1] : [d]) o.push({ x: q.x - q.uy * off * g, y: q.y + q.ux * off * g, z: q.z, dx: q.uy * g, dy: -q.ux * g, big: e.c < 5 }); } return e._l = o; };
  G.streetTrees = e => { if (e.br || e.tn || e.c === 0 || e.c > 5 || e.c === 5 && e.w < 6.5 || e.L < 16) return []; if (e._t) return e._t; const o = [], sw = SG.SIDE[e.c], r = h2(e.nm || e.id, 77), den = e.c === 5 ? .22 : .35 + r * .6, sp = r > .66 ? 0 : r > .4 ? 1 : r > .2 ? 2 : 3, st = sp === 0 ? 10 : 12; for (let s = e.ta + 7; s < e.L - e.tb - 6; s += st) for (const g of e.ow ? [1] : [1, -1]) { if (h2(e.id + g, s | 0) > den) continue; const q = SG.at(e, s + (h2(e.id, s + g | 0) - .5) * 2, _a), off = e.w / 2 + (e.ow && g < 0 ? .9 : Math.min(1.2, sw * .45)); o.push({ x: q.x - q.uy * off * g, y: q.y + q.ux * off * g, sp, v: h2(s | 0, e.id + g) }); } return e._t = o; };

  G.paint = function (R, Cs, edges, o) {
    const { p, w, h, x0, y0, C, H } = R; let i = 0; const b0 = p < 1 ? 0xc6ad8d : 0xcdb798, b1 = mix(b0, 0x9a8068, .22);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { C[i] = h2(x + x0, y + y0) > .86 ? b1 : b0; H[i] = 0; }
    if (p >= 2) { const b2 = mix(b0, 0xe6d8c0, .2), b3 = mix(b0, 0x8f8478, .13), jn = mix(b0, 0x8a705c, .2); i = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const u = (x + x0 + .5) / p, v = (y + y0 + .5) * 2 / p, X = (v + u) / 2, Y = (v - u) / 2, a = Math.floor(X / 2.5), b = Math.floor(Y / 2.5); if (p >= 4 && (X - a * 2.5 < .5 / p + .05 || Y - b * 2.5 < .5 / p + .05)) C[i] = jn; else { const r = h2(a, b); if (r > .84) C[i] = b2; else if (r < .1) C[i] = b3; } } }      // yards and lanes are cast concrete, not soil
    for (const c of Cs) for (const g of c.ground) { if (!o.hits(g)) continue; SGR.poly(R, g.rings, kindFn(g.k, p, o), g.k === 0 || g.k === 6 ? -2 : g.k === 14 || g.k === 8 ? -1 : 0, g.k === 8 || g.k === 17 ? 24 : g.k === 14 || g.k === 5 ? 15 : undefined); if (g.k === 5 && p >= 2 && g.rings[0].length < 24) { const r = g.rings[0]; for (let j = 0, k = r.length - 2; j < r.length; k = j, j += 2) strip(R, r[k], r[k + 1], r[j], r[j + 1], 0, Math.hypot(r[j] - r[k], r[j + 1] - r[k + 1]), -Math.max(.2, 1 / p), 0, 0xe9ecd8); } }
    // quay walls: the far bank of every water body shows its stone face
    const q = Math.min(40, Math.round(1.7 * p)); if (q >= 1) for (let x = 0; x < w; x++) { let run = 99; for (let y = 0; y < h; y++) { const k = y * w + x; if (H[k] !== -2) { run = 0; continue; } if (run < q) { run++; H[k] = 0; C[k] = run === 1 ? 0xd8c7aa : (run % Math.max(3, Math.round(p * .5))) === 0 ? 0x7d6a5c : h2(x + x0 >> 1, y + y0) > .8 ? 0x8e7b6a : 0x99866f; if (run > q - 1) C[k] = 0x54604f; } } }
    for (const c of Cs) for (const f of c.foot) if (!f.br && o.hits(f) && p >= 1) for (let k = 0; k < f.p.length - 2; k += 2) strip(R, f.p[k], f.p[k + 1], f.p[k + 2], f.p[k + 3], 0, Math.hypot(f.p[k + 2] - f.p[k], f.p[k + 3] - f.p[k + 1]) + .5, -1.1, 1.1, f.tk ? 0xb79a74 : p >= 4 ? (s, t) => Math.abs(s % 1.1) < .09 ? 0xb89f84 : 0xd9c5a8 : 0xd6c2a4, 0);
    for (const c of Cs) for (const r of c.rails) if (!r.br && o.hits(r)) for (let k = 0; k < r.p.length - 2; k += 2) { const L = Math.hypot(r.p[k + 2] - r.p[k], r.p[k + 3] - r.p[k + 1]); strip(R, r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3], 0, L + .3, -1.9, 1.9, p >= 4 ? (s, t) => Math.abs(Math.abs(t) - .55) < .07 + .25 / p ? 0xcac2ba : Math.abs(s % .9) < .28 && Math.abs(t) < 1.1 ? 0x6e5645 : 0x9c8d7e : 0x8a7a6c, 0); }
    const gl = p < 1 ? 1 : 0;                                          // far away, lit streets draw the city at night
    const E = edges.filter(e => !e.br && !e.tn).sort((a, b) => b.c - a.c || a.id - b.id);
    if (p >= 1) { const pv = pave(p); for (const e of E) { const s = SG.SIDE[e.c]; if (s > .2) band(R, e, -e.w / 2 - (e.ow && e.c < 5 ? Math.min(s, 1.8) : s), e.w / 2 + s, pv, -1); } if (p >= 4) for (const e of E) if (SG.SIDE[e.c] > .2) band(R, e, -e.w / 2 - .28, e.w / 2 + .28, 0xe4d3ba, -1); }
    for (const e of E) { const hw = Math.max(e.w / 2, .5 / p * (e.c < 4 ? 1.5 : 1)); if (e.c > 5 && p < .5) continue; band(R, e, -hw, hw, p >= 2 ? asphalt(e.c, p) : ASPH[e.c], -1, gl ? [20, 20, 18, 15, 12, 7, 4, 15, 6, 8][e.c] : undefined); }
    if (p >= 1) for (const e of E) markings(R, e);
  };

  // ---- raised things: bridges, flyovers, the metro viaduct
  G.decks = function (R, Cs, edges, o) {
    const p = R.p;
    for (const e of edges) {
      if (!e.br || e.tn || !e.z || e.c > 5 && p < .5) continue; const P = e.p, hw = e.w / 2, k = e.c < 5 ? 1.6 : .7, n = e.z.length, as = asphalt(e.c, p), lw = Math.max(.16, .9 / p), nl = e.l, W = e.w, gl = p < 1 ? [20, 20, 18, 15, 12, 7, 4, 15, 6, 8][e.c] : 0; let due = 14 - (e.id % 7);
      for (let i = 0; i < n - 1; i++) {
        const ax = P[i * 2], ay = P[i * 2 + 1], bx = P[i * 2 + 2], by = P[i * 2 + 3], za = e.z[i], zb = e.z[i + 1], L = Math.hypot(bx - ax, by - ay) || 1e-6, ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, s0 = e.s[i], ho = hw + k, x = (l, e1) => e1 ? [bx + ux * .4 + nx * l, by + uy * .4 + ny * l, zb] : [ax - ux * .4 + nx * l, ay - uy * .4 + ny * l, za];
        if (p >= .5) {
          for (const g of [1, -1]) if ((nx + ny) * g > 0) {             // girder face + parapet on the side we see; the far parapet is drawn from inside
            const a = x(ho * g, 0), b = x(ho * g, 1); SGR.plane(R, [...a, ...b, b[0], b[1], Math.max(0, b[2] - 1.5), a[0], a[1], Math.max(0, a[2] - 1.5)], (wx, wy, z) => 0xb7a58e, {}); }
          const f = (wx, wy) => { const s = (wx - ax) * ux + (wy - ay) * uy + s0, l = (wx - ax) * nx + (wy - ay) * ny, al = Math.abs(l); if (al > hw) return al < hw + .3 ? 0xe4d3ba : 0xcdb294; if (e.c < 5 || e.c === 7) { if (!e.ow && nl > 1 && al < lw * (nl > 2 ? 1.5 : .7) && (nl > 2 ? al > lw * .45 : s % 7 < 3.4)) return 0xe6b64a; if (p >= 2) { for (let q = 1; q < nl; q++) { const t = -hw + .4 + (W - .8) * q / nl; if ((e.ow || Math.abs(t) > .6) && Math.abs(l - t) < lw / 2 && s % 8 < 3.2) return 0xe9e2d3; } if (Math.abs(al - hw + .4) < lw / 2) return 0xe9e2d3; } } return as(s, l, Math.floor((wx - wy) * p), Math.floor((wx + wy) * p / 2)); };
          SGR.plane(R, [...x(-ho, 0), ...x(-ho, 1), ...x(ho, 1), ...x(ho, 0)], f, { bias: .7, em: gl });
          if (p >= 2) for (const g of [1, -1]) { const a = x((ho - .1) * g, 0), b = x((ho - .1) * g, 1); SGR.plane(R, [...a, ...b, b[0], b[1], b[2] + 1, a[0], a[1], a[2] + 1], (wx, wy, z) => { const s = (wx - ax) * ux + (wy - ay) * uy, t = z - za - (zb - za) * s / L; return t > .8 || t < .3 ? 0xd9c8ae : (s * 1.0 + 100) % 1.5 < .3 ? 0xcdbb9f : p >= 8 && ((s + 100) % .5 < .14) ? 0xb9a78d : -1; }, { bias: .2 }); }
        } else for (let j = 0; j <= 2; j++) SGR.line(R, ax, ay, za, bx, by, zb, ASPH[e.c], { em: gl });
        while (due < e.s[i + 1]) { const t = (due - s0) / L, z = za + (zb - za) * t; due += 26; if (z > 3.2 && z < 32 && p >= .5) { const cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t, r = Math.min(1.1, hw * .3), fr = { x: cx, y: cy, ux, uy }; SGR.obox(R, fr, -r / 2 - .2, -Math.min(hw * .6, 6), 0, r + .4, Math.min(hw * 1.2, 12), z - 1.5, 0xa4937f, null); } }
      }
    }
    for (const c of Cs) for (const f of c.foot) if (f.br && o.hits(f) && p >= 1) for (let k = 0, L = 0, T = SG.len(f.p), tot = T[T.length - 1]; k < f.p.length - 2; k += 2) { const z = s => Math.min(4.6, Math.min(s, tot - s) * .35), a = T[k / 2], b = T[k / 2 + 1], l = b - a || 1, ux = (f.p[k + 2] - f.p[k]) / l, uy = (f.p[k + 3] - f.p[k + 1]) / l, m = Math.max(1, Math.ceil(l / 6)); for (let j = 0; j < m; j++) { const s0 = a + l * j / m, s1 = a + l * (j + 1) / m, X = s => [f.p[k] + ux * (s - a), f.p[k + 1] + uy * (s - a)], A = X(s0), B = X(s1), nx = -uy * 1.3, ny = ux * 1.3; SGR.plane(R, [A[0] - nx, A[1] - ny, z(s0), B[0] - nx, B[1] - ny, z(s1), B[0] + nx, B[1] + ny, z(s1), A[0] + nx, A[1] + ny, z(s0)], 0xcfbfa8, { bias: .7 }); for (const g of [1, -1]) SGR.plane(R, [A[0] + nx * g, A[1] + ny * g, z(s0), B[0] + nx * g, B[1] + ny * g, z(s1), B[0] + nx * g, B[1] + ny * g, z(s1) + 1, A[0] + nx * g, A[1] + ny * g, z(s0) + 1], (x, y, q) => p >= 4 && Math.abs((x + y) % .8) > .3 ? -1 : 0x6f9a8e, { bias: .2 }); } }
    for (const c of Cs) for (const r of c.rails) if (r.br && o.hits(r)) { const T = SG.len(r.p); for (let k = 0; k < r.p.length - 2; k += 2) { const ax = r.p[k], ay = r.p[k + 1], bx = r.p[k + 2], by = r.p[k + 3], L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, z = r.metro ? 10.5 : 5, ho = r.metro ? 2.9 : 2.6, q = (l, e1, zz) => [(e1 ? bx : ax) + nx * l, (e1 ? by : ay) + ny * l, zz];
      for (const g of [1, -1]) { if ((nx + ny) * g > 0) SGR.plane(R, [...q(ho * g, 0, z), ...q(ho * g, 1, z), ...q(ho * g, 1, z - 1.7), ...q(ho * g, 0, z - 1.7)], 0xb9aa97); }
      SGR.plane(R, [...q(-ho, 0, z), ...q(-ho, 1, z), ...q(ho, 1, z), ...q(ho, 0, z)], p >= 4 ? (x, y) => { const l = Math.abs((x - ax) * nx + (y - ay) * ny), s = (x - ax) * ux + (y - ay) * uy; return Math.abs(l - .75) < .07 + .25 / p ? 0xd8d2cb : l > ho - .4 ? 0xdccbb3 : (s + 90) % .9 < .3 && l < 1.3 ? 0x94867a : 0xada091; } : 0xb3a594, { bias: .7 });
      if (p >= 1) for (const g of [1, -1]) SGR.plane(R, [...q(ho * g, 0, z), ...q(ho * g, 1, z), ...q(ho * g, 1, z + 1), ...q(ho * g, 0, z + 1)], 0xcbbba3, { bias: .1 });
      for (let s = 30 - T[k / 2] % 30; s < L && p >= .5; s += 30) SGR.obox(R, { x: ax + ux * s, y: ay + uy * s, ux, uy }, -.9, -.9, 0, 1.8, 1.8, z - 1.7, 0xa99a87, null); } }
  };
  return G;
})();
if (typeof module !== 'undefined') module.exports = SGG;
