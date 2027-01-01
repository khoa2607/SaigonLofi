'use strict';
// ===== Saigon city world — buildings: tube houses along the streets, mapped footprints by use, trees and street furniture (DOM-free) =====
const SGB = (() => {
  const { mix, h2, vn, em, S, prism, plane, wall, ball, obox, line, pool, at, LIGHT, SHADOW } = SGR, B = {};
  // 3 x 5 pixel letters, rows top to bottom as 3-bit numbers (the alphabet of js/core.js)
  const FONT = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25573', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757', 7: '71222', 8: '75757', 9: '75716', ' ': '00000', '-': '00700', '&': '25253' };
  B.text = (s, c, r) => { if (r < 0 || r > 4 || c < 0) return false; const i = c >> 2, k = c & 3; if (k === 3 || i >= s.length) return false; const g = FONT[s[i]]; return !!g && (+g[r] >> (2 - k) & 1) === 1; };
  const SHOPS = [['PHO', 0xc8402e], ['CA PHE', 0x6b4630], ['COM TAM', 0xd9822b], ['BANH MI', 0xe0a53a], ['BUN BO', 0xb5352c], ['TRA SUA', 0xe59ab0], ['HU TIEU', 0xc75a2e], ['TAP HOA', 0x3f7fa8], ['THUOC TAY', 0x3f9a62], ['VANG BAC', 0xb98a22], ['SUA XE', 0x3a5f9a], ['THOI TRANG', 0x8a5a9a], ['GIAY DEP', 0x4f6f7a], ['DIEN THOAI', 0x2f6fb5], ['CAT TOC', 0xa04a5a], ['HOA TUOI', 0x5a9a5a], ['NHA SACH', 0x386a8a], ['BIA HOI', 0xd0a030], ['CHE', 0xd87a8a], ['LAU', 0xb04030], ['OC', 0x4a8a8a], ['IN AN', 0x5060a0], ['GAS', 0x7a8a4a], ['NHA NGHI', 0x507a9a], ['SPA', 0x9a7ab0], ['ATM', 0x2a5a9a]];
  const HAN = ['HIEU THUOC', 'VAI SOI', 'HAI SAN', 'TRA', 'MI GIA', 'DIM SUM'];
  const WALLS = [0xf0dfb8, 0xe9c987, 0xe3b268, 0xf3ead8, 0xd9cdb8, 0xb9cdb4, 0xa9c3c4, 0xc2d3d8, 0xe6b9a4, 0xd99a82, 0xf1d3a0, 0xcfc3b4, 0xefe3cf, 0xa8b7a0, 0xd6b6b6, 0xe8d6c4], TRIM = [0xfbf3e2, 0xf7ecd2, 0xd8b98a, 0xb98b6a, 0xe9e2d3], METAL = [0x4f7f95, 0x58876a, 0x8a5a42, 0x9a9690, 0x3f5f6a, 0xb08a4a], TOLE = [0xa8553c, 0x8f4a3a, 0x5d86a0, 0x6f9a7c, 0xb3aaa0, 0x9c9288, 0xc0744a, 0x7f8f97];
  const GLASS = 0x53737a, GLASS2 = 0x7fa3a6, DARK = 0x3a2f30;
  const night = (s, i, j) => { const r = h2(s + i * 31, j * 17 + 5); return r < .52 ? em(r < .3 ? 0 : r < .42 ? 1 : 2, 1 + (r * 977 | 0) % 9) : 0; };   // a window's lamp: colour and bedtime
  // ---- shop front between the pavement and the first floor
  function shopFront(u, v, x, h, p, gf, st) {
    const W = h.w, sb = gf - .12, sa = gf - 1.02;
    if (v > sb) return st.trim;
    if (v > sa) {                                                      // sign board with real words
      const T = st.sign, px = x - S.X0, t = T[0], n = t.length * 4 - 1, sc = p >= 16 ? 2 : 1, full = st.sw; S.EM = em(st.neon, 10);
      if (p >= 8 && v > sa + .06) { const cw = n * sc, off = Math.max(2, (full - cw) >> 1), r = Math.floor((sb - v) * p) - (p >= 16 ? 2 : 1), c = px - off; if (B.text(t, Math.floor(c / sc), Math.floor(r / sc)) && c >= 0) { S.EM = em(st.ink, 10); return st.ink === 9 ? 0xfff6e0 : 0xf7d774; } }
      else if (p >= 4 && p < 8 && v > sa + .3 && v < sb - .25 && h2(px, st.seed) > .45 && u > W * .15 && u < W * .85) return 0xfff2d6;
      S.EM = em(15, 10); return v < sa + .1 || v > sb - .1 ? mix(T[1], 0xfff0c8, .4) : T[1];
    }
    if (u < .18 || u > W - .18) return st.trim;
    if (st.kind === 0) {                                               // roller shutter
      return p >= 4 ? (Math.floor(v * Math.min(p, 8) * .55) & 1 ? st.metal : mix(st.metal, 0xffffff, .16)) : st.metal; }
    S.EM = em(15, 10);
    if (st.kind === 1) { const k = Math.floor(u / 1.15), g = (u % 1.15); if (g < .1 || v > sa - .12) return 0x8a7a6a; if (v < .35) return mix(st.T1, DARK, .25); const r = h2(Math.floor(u * 3.2) + st.seed, Math.floor(v * 3)); if (v < 2 && r > .55) return [0xe0b060, 0xc86a4a, 0x8ab08a, 0xe8d8b8, 0x6a9ab0][(r * 97 | 0) % 5]; return mix(0xe8c98e, GLASS2, .3 + .25 * (v / 3)); }
    // open front: deep interior with goods, stools, a counter
    const r = h2(Math.floor(u * 4) + st.seed * 3, Math.floor(v * 4)), c = v < .9 && u > W * .12 && u < W * .55 ? mix(st.T1, 0xd8b88a, .5) : v < 2.1 && r > .5 ? [0xd8a050, 0xb85a42, 0x6a9a78, 0xe2d2b0, 0x5f8ba6, 0xd08a9a][(r * 89 | 0) % 6] : mix(0x7a5844, 0xe0b478, clampf((v - .4) / 3)); return v > sa - .2 ? mix(c, DARK, .4) : c;
  }
  const clampf = v => v < 0 ? 0 : v > 1 ? 1 : v;
  function houseStyle(h, hx) {
    const s = h.seed, R = k => ((s >>> k) & 255) / 255, dc = Math.hypot(h.x, h.y) / 1000, [gx, gy] = SG.geo(h.x, h.y), cho = gx < -2800 && gx > -6500 && gy > 1200 && gy < 3400;
    const shop = R(3) < (h.c < 4 ? .9 : h.c === 4 ? .8 : h.c === 5 ? .5 : .1), t = SHOPS[(s >>> 5) % SHOPS.length], T = cho && R(9) > .45 ? [HAN[(s >>> 7) % HAN.length], R(2) > .5 ? 0xb5352c : 0xc79a2e] : t, wall0 = WALLS[(s >>> 11) % WALLS.length], old = R(17);
    return { seed: s & 65535, wall: mix(wall0, 0x8d7763, old * .3), trim: TRIM[(s >>> 13) % TRIM.length], metal: METAL[(s >>> 15) % METAL.length], sign: T, T1: T[1], neon: [3, 4, 5, 6, 7, 8, 2][(s >>> 6) % 7], ink: R(4) > .5 ? 9 : 8, shop, kind: shop ? (R(7) < .16 ? 0 : R(7) < .45 ? 1 : 2) : 3, win: (s >>> 9) % 5, balc: R(12) < .62, rail: (s >>> 14) % 4, roof: R(21) < (h.c === 6 ? .68 : .34) ? 1 : 0, tole: TOLE[(s >>> 19) % TOLE.length], awn: shop && R(23) < .6, awnc: [0xc8503a, 0x3f7f9a, 0x4f9a68, 0xe0a840, 0xd8d0c0, 0x9a5a8a][(s >>> 8) % 6], set: R(16), old, colonial: dc < 2.2 && R(22) < .1 };
  }
  B.style = h => h._s || (h._s = houseStyle(h));
  function facade(h, st, p, FH, GF) {
    const W = h.w, bays = W > 5.4 ? 2 : 1, bw = W / bays, s = st.seed, lo = p < 4;
    return (u, v, x) => {
      if (v < GF) {
        if (lo) { if (v > GF - 1 && st.shop) { S.EM = em(15, 10); return st.T1; } if (st.shop && st.kind) { S.EM = em(15, 10); return 0xc99a68; } return st.shop ? st.metal : v < 2.3 && u > W * .25 && u < W * .8 ? st.metal : st.wall; }
        if (st.shop) return shopFront(u, v, x, h, p, GF, st);
        if (v > GF - .15) return st.trim; const g = u / W;            // house gate: metal leaves with a lit transom
        if (g > .14 && g < .86 && v < 2.55) { const k = (u * 3.4) % 1; if (v > 2.15) { S.EM = night(s, 0, 0); return GLASS; } return Math.abs(g - .5) < .02 ? mix(st.metal, DARK, .5) : k < .3 ? mix(st.metal, 0xffffff, .2) : v > 1.1 && k > .62 && p >= 8 ? mix(st.metal, DARK, .55) : st.metal; }
        return v < .5 ? mix(st.wall, 0x7a6a5c, .4) : st.wall;
      }
      const f = Math.floor((v - GF) / FH), y = v - GF - f * FH, b = Math.min(bays - 1, Math.floor(u / bw)), q = (u - b * bw) / bw;
      if (y < .22) return st.trim; if (u < .14 || u > W - .14) return mix(st.wall, st.trim, .5);
      const door = st.balc && (st.win !== 2 || b === 0), y0 = door ? .22 : 1, y1 = 2.5, a = st.win === 1 ? .12 : .2, z = 1 - a;
      if (q > a && q < z && y > y0 && y < y1) {
        const t = (q - a) / (z - a); if (!lo && (t < .06 || t > .94 || y > y1 - .12)) return st.trim; S.EM = night(s, f * 3 + b, s);
        const curtain = h2(s + f * 5, b) > .6; if (st.win === 3 && !lo) { const k = (t * 4) % 1; if (k < .14) return mix(st.metal, 0xffffff, .2); S.EM = (y * 5) % 1 < .5 ? S.EM : 0; return (y * 5) % 1 < .5 ? st.metal : mix(st.metal, DARK, .3); }   // louvred shutters
        if (!lo && (Math.abs(t - .5) < .04 || p >= 8 && Math.abs(y - 1.95) < .06)) return 0xe8dcc6; if (st.win === 4 && p >= 8 && ((u * 3.3) % 1 < .24)) return mix(st.metal, DARK, .2);
        return curtain && t < .5 ? mix(0xe9cfae, GLASS, .3) : y > 1.7 ? GLASS2 : t > .55 ? mix(GLASS, GLASS2, .4) : GLASS;
      }
      if (!lo && st.old > .6 && vn(u * 2.3 + s, v * .3) > .8) return mix(st.wall, 0x77695a, .16);                                            // rain stains
      if (p >= 8 && st.win !== 1 && y > 2.58 && y < 3.02 && q > .3 && q < .62 && h2(s, f) > .55) return (q * W * 9 | 0) % 4 ? 0xe6e0d6 : 0xa8a298;   // air conditioner
      return st.wall;
    };
  }
  const side = (h, st, p) => { const c = mix(st.wall, 0xc2b09a, .34), s = st.seed; return (u, v) => { if (p >= 4 && v > 4 && (v % 3.3) > 1.2 && (v % 3.3) < 2.2 && Math.abs((u % 5) - 2.5) < .45 && h2(s + (u / 5 | 0), v / 3.3 | 0) > .72) { S.EM = night(s, u / 5 | 0, v / 3.3 | 0); return GLASS; } if (p >= 8 && v % .42 < .06 && st.old > .55) return mix(c, 0x8a6f5c, .3); return v < .9 || vn(u * 1.9 + s, v * .28) > .8 ? mix(c, 0x6f6156, .1) : c; }; };
  const toleFn = (c, ux, uy, p) => (x, y) => { const k = (x * ux + y * uy) * 1.6; return p >= 4 ? ((k % 1 + 1) % 1 < .42 ? mix(c, 0x3a221c, .14) : vn(x, y) > .74 ? mix(c, 0x6a4632, .3) : c) : c; };
  function tank(R, x, y, z, r) { const q = []; for (let i = 0; i < 8; i++) q.push(x + Math.cos(i * .785) * r, y + Math.sin(i * .785) * r); prism(R, q, z + .5, z + 1.9, () => (u, v) => v > 1.1 || v < .15 ? 0xa9b2b4 : u > .2 * r && u < .5 * r ? 0xf3f5f2 : 0xc6cdcd, 0xe4e8e6); for (const k of [0, 2, 4, 6]) line(R, q[k * 2], q[k * 2 + 1], z, q[k * 2], q[k * 2 + 1], z + .5, 0x6f6a68); }
  const PLANT = [0x6f9a4a, 0x86ab55, 0x5d8747, 0x9ab868];
  B.house = function (R, h, o) {
    const p = R.p, st = B.style(h); if (h.ind) return shed(R, h, st, p);
    const GF = h.c < 6 ? 3.8 : 3.2, FH = 3.2, H = h.fl === 1 ? GF : GF + (h.fl - 1) * FH, X = (u, v) => [h.x + h.ux * u + h.nx * v, h.y + h.uy * u + h.ny * v], quad = (u0, u1, v0, v1) => { const a = X(u0, v0), b = X(u1, v0), c = X(u1, v1), d = X(u0, v1); return [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]]; };
    const front = -h.nx - h.ny > .02, W = h.w, D = h.d, roofc = st.roof ? st.tole : mix(0xd6c8b2, st.wall, .3);
    if (p < 2) { const w = st.wall, k = p < 1; prism(R, h.p, 0, H, (i) => i === 0 && p >= 1 ? (u, v) => { if (v < 3.4 && st.shop) { S.EM = em(15, 10); return v > 2.4 ? st.T1 : 0xc99a68; } if (v > 3.4 && (v - 3.4) % 3.2 > 1 && u > W * .25 && u < W * .75) { S.EM = night(st.seed, v | 0, 1); return GLASS; } return w; } : (u, v, x) => { if (h2(x + st.seed, v | 0) < (i ? .05 : .14)) S.EM = em(0, 1 + (st.seed + (v | 0)) % 9); return i ? mix(w, 0xa89a8a, .4) : w; }, st.roof ? roofc : mix(roofc, 0xb8a890, k ? .3 : .1)); return; }
    S.X0 = 0; st.sw = Math.max(1, Math.round(Math.abs((h.ux - h.uy) * W) * p));
    const setb = h.fl > 2 && st.set > .72 ? 1.6 : 0, ff = facade(h, st, p, FH, GF), sd = side(h, st, p), topc = (x, y) => { const u = (x - h.x) * h.ux + (y - h.y) * h.uy, v = (x - h.x) * h.nx + (y - h.y) * h.ny; return u < .25 || u > W - .25 || v < .25 || v > D - .25 ? mix(st.trim, 0xffffff, .1) : u < .7 || v < .7 ? mix(roofc, SHADOW, .3) : p >= 8 && (Math.abs(u % 1) < .07 || Math.abs(v % 1) < .07) ? mix(roofc, 0x8a7a6a, .25) : roofc; };
    const hT = setb ? H - FH : H; prism(R, h.p, 0, hT, i => i === 0 ? ff : sd, topc);
    if (setb) prism(R, quad(0, W, setb, D), hT, H, i => i === 0 ? (u, v, x) => ff(u, v + hT, x) : sd, topc);
    if (st.roof) { const r = .9, a = X(-.1, -.3), b = X(W + .1, -.3), c = X(W + .1, D), d = X(-.1, D), z1 = H + .25, z2 = H + r + .4, f = toleFn(st.tole, h.ux, h.uy, p); plane(R, [...a, z1, ...b, z1, ...c, z2, ...d, z2], f, { bias: .5 }); for (const [e, g] of [[b, c], [a, d]]) plane(R, [...e, H - .1, ...g, H - .1, ...g, z2, ...e, z1], mix(st.wall, SHADOW, .2)); plane(R, [...d, H, ...c, H, ...c, z2, ...d, z2], mix(st.wall, SHADOW, .3)); }
    else if (p >= 2 && h.fl > 1) {
      if (D > 9 && st.set < .8) { prism(R, quad(.3, W - .3, D * .5, D * .5 + 3), H, H + 2.3, () => (u, v) => u > W * .5 && u < W * .5 + .9 && v < 1.9 ? st.metal : st.wall, null); const a = X(.1, D * .5 - .3), b = X(W - .1, D * .5 - .3), c = X(W - .1, D * .5 + 3.3), d = X(.1, D * .5 + 3.3); plane(R, [...a, H + 2.35, ...b, H + 2.35, ...c, H + 2.8, ...d, H + 2.8], toleFn(st.tole, h.ux, h.uy, p)); }
      if (st.old < .75) { const t = X(W * .5, D * .5 + 4.6); tank(R, t[0], t[1], H + (D > 13 ? 0 : .2), .62); }
      if (p >= 4) for (let i = 0; i < 5; i++) if (h2(st.seed, i) > .45) { const t = X(.55 + h2(i, st.seed) * (W - 1.1), setb + .55 + i * .2); ball(R, t[0], t[1], H + .5, .32 + h2(i + 9, st.seed) * .25, PLANT[i & 3]); }
      if (p >= 4 && st.seed % 5 === 0) { const t = X(W * .3, 2.4), q = X(W * .8, 2.4); line(R, ...t, H, ...t, H + 1.7, 0x6f6a68); line(R, ...q, H, ...q, H + 1.7, 0x6f6a68); for (let i = 0; i < 5; i++) { const a = X(W * (.34 + i * .09), 2.4), b = X(W * (.4 + i * .09), 2.4); plane(R, [...a, H + .8, ...b, H + .8, ...b, H + 1.6, ...a, H + 1.6], [0xe8e0d0, 0xc86a5a, 0x6a9ab8, 0xe0b85a, 0x8aa87a][(i + st.seed) % 5]); } }
    }
    if (p >= 4 && h.fl > 1 && st.balc) for (let f = 1; f < h.fl; f++) { if (setb && f === h.fl - 1) break; const z = GF + (f - 1) * FH, dd = .85, rc = st.rail === 3 ? 0xbfd4d2 : st.metal, q = quad(.1, W - .1, -dd, 0); prism(R, q, z - .05, z + 1.05, () => (u, v) => v < .22 ? st.trim : v > .96 ? mix(rc, 0xffffff, .25) : st.rail === 0 ? (p >= 8 ? ((u * 4) % 1 < .34 ? rc : -1) : ((x => x & 1)(Math.floor(u * p)) ? rc : -1)) : st.rail === 1 ? (v > .5 ? st.wall : mix(st.wall, st.trim, .5)) : st.rail === 2 ? ((u * 2 + v * 2) % 1 < .3 || ((u * 2 - v * 2) % 1 + 1) % 1 < .3 ? rc : -1) : mix(GLASS2, 0xffffff, .35), null);
      if (front) for (let i = 0; i < 3; i++) if (h2(st.seed + f, i) > .5) { const t = X(.6 + i * (W - 1.2) / 2.2, -dd + .2); ball(R, t[0], t[1], z + 1.15, .3, h2(i, st.seed + f) > .8 ? 0xe07a8a : PLANT[(i + f) & 3]); } }
    if (p >= 4 && st.awn) { const a = X(.05, 0), b = X(W - .05, 0), c = X(W - .05, -1.5), d = X(.05, -1.5), c2 = mix(st.awnc, 0xfff4e0, .75); plane(R, [...a, 2.95, ...b, 2.95, ...c, 2.45, ...d, 2.45], (x, y) => { const u = (x - h.x) * h.ux + (y - h.y) * h.uy; return st.seed & 1 ? (Math.floor(u / .5) & 1 ? st.awnc : c2) : st.awnc; }, { bias: .3 }); plane(R, [...c, 2.45, ...d, 2.45, ...d, 2.2, ...c, 2.2], mix(st.awnc, DARK, .15)); }
    if (p >= 8 && st.shop && h.seed % 3 === 0 && front) { const a = X(W - .2, 0), b = X(W - .2, -.9); plane(R, [...a, GF + .3, ...b, GF + .3, ...b, GF + 2, ...a, GF + 2], (x, y, z) => { S.EM = em(st.neon, 10); return Math.abs(z - GF - 1.15) > .75 ? 0xf7ecd2 : Math.floor(z * 2.5) & 1 ? st.T1 : mix(st.T1, 0xffffff, .5); }); }
    if (st.shop && st.kind) { const c = X(W / 2, -1.1); if (p >= 1) pool(R, c[0], c[1], Math.max(2.3, W * .7), 20, .2); }
    if (o.decor) B.decorHouse(R, h, st, X, H, GF, o.decor, p);
  };
  function shed(R, h, st, p) { const c = TOLE[4 + (h.seed >>> 3) % 4], w = mix(0xc9c0b2, TOLE[(h.seed >>> 9) % 8], .25); prism(R, h.p, 0, 7.5, i => (u, v) => i === 0 && v < 4.6 && u > h.w * .35 && u < h.w * .65 ? mix(c, DARK, .25) : p >= 2 && (u * .9) % 1 < .3 ? mix(w, DARK, .1) : v < 1 ? 0xa89c8e : w, null); gable(R, h.p, 7.5, 2.2, c, p, w); }
  function gable(R, q, z, rise, c, p, endc, tile) {                     // ridge along the longer side of a quad
    const P = i => [q[i * 2], q[i * 2 + 1]], a = P(0), b = P(1), d = P(2), e = P(3), l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(d[0] - b[0], d[1] - b[1]), m = (x, y) => [(x[0] + y[0]) / 2, (x[1] + y[1]) / 2], [A, B2, D, E] = l1 >= l2 ? [a, b, d, e] : [b, d, e, a], r0 = m(A, E), r1 = m(B2, D), ux = (B2[0] - A[0]) / Math.max(l1, l2), uy = (B2[1] - A[1]) / Math.max(l1, l2);
    const f = tile ? (x, y, zz) => { const k = x * ux + y * uy, r = zz * 3.2; return p >= 4 ? ((r % 1 + 1) % 1 < .3 ? mix(c, DARK, .28) : ((k * 2.2 + (r | 0) * .5) % 1 + 1) % 1 < .18 ? mix(c, DARK, .14) : c) : c; } : toleFn(c, ux, uy, p);
    plane(R, [...A, z, ...B2, z, ...r1, z + rise, ...r0, z + rise], (x, y, k) => { const v = f(x, y, k); return A[0] + A[1] > E[0] + E[1] ? mix(v, LIGHT, .12) : mix(v, SHADOW, .18); }, { bias: .4 }); plane(R, [...E, z, ...D, z, ...r1, z + rise, ...r0, z + rise], (x, y, k) => { const v = f(x, y, k); return A[0] + A[1] > E[0] + E[1] ? mix(v, SHADOW, .18) : mix(v, LIGHT, .12); }, { bias: .4 });
    plane(R, [...A, z, ...E, z, ...r0, z + rise], endc); plane(R, [...B2, z, ...D, z, ...r1, z + rise], mix(endc, SHADOW, .25));
  }
  B.gable = gable;
  // ---- mapped footprints
  const APT = [0xe8dcc8, 0xd9c6a8, 0xe3cdb4, 0xcfd3cc, 0xe9d2b0, 0xd7b79a, 0xc9d3d6, 0xeadfd2], OFF = [[0x6f97a3, 0xb9d3d4], [0x5f8aa0, 0xa8c9d6], [0x7ba39a, 0xbfdad0], [0x8397a8, 0xc8d3da], [0x9b8f7e, 0xd8c8ae], [0x4f7688, 0x9fc4cc]];
  function tower(b, st, p) {                                          // facade for anything over four floors
    const s = b.seed & 65535, t = b.t, FH = b.h / Math.max(2, Math.round(b.h / 3.5)) * (b.hv / b.h), R8 = (b.seed >>> 9) % 8, lo = p * FH < 3.2;
    if (t === 2 || t === 8 && R8 < 4 || t === 3 && b.h > 26) { const [g, l] = OFF[(b.seed >>> 5) % 6], mu = 1.5 + (R8 & 1), sl = R8 > 4; return (u, v) => { const f = Math.floor(v / FH), y = v / FH - f, k = Math.floor(u / mu), q = u / mu - k; if (v < 4.5) { S.EM = em(15, 10); return y < .7 ? 0xd9b98a : 0x8a8078; } const r = h2(s + k, f); if (!lo) { if (y < (sl ? .3 : .12)) return sl ? st.wall : mix(g, 0x3a3a40, .35); if (q < .1 && p >= 4) return mix(g, 0xe8e8e0, .35); } if (r > .56) S.EM = em(r > .8 ? 1 : 0, 1 + (r * 991 | 0) % 7); const sky = ((u * .55 + v * .32 + s % 40) % 31 + 31) % 31; return sky < 7 ? l : sky < 9.5 || sky > 27 ? mix(g, l, .45) : r > .93 ? mix(g, 0xf0e0c0, .4) : g; }; }
    const bay = t === 1 ? 3.3 : 3, bal = t === 1 || t === 8, bc = [0xb9774f, 0x7f9a8a, 0xcf9a5a, 0x8a9fb0, 0xd8c8b0][(b.seed >>> 4) % 5];
    return (u, v) => { const f = Math.floor(v / FH), y = (v / FH - f) * 3.4, k = Math.floor(u / bay), q = u / bay - k, r = h2(s + k * 3, f); if (v < 4 && t !== 5) { S.EM = em(15, 10); return q < .1 ? st.wall : y < 2.5 ? 0xd2aa78 : bc; }
      if (lo) { if (r < .4 && q > .2) { S.EM = em(r < .28 ? 0 : 1, 1 + (r * 887 | 0) % 9); } return q > .25 && q < .85 && y > 1 ? GLASS : st.wall; }
      if (y < .3) return st.trim; if (bal && (k + (s & 1)) % 2 === 0) { if (y < 1.25) return p >= 4 && (u * 3) % 1 < .35 ? mix(bc, DARK, .2) : bc; if (q > .1 && q < .9 && y < 2.9) { S.EM = night(s, k, f); return y > 2.5 ? DARK : p >= 8 && r > .7 && y < 2 && q < .6 ? [0xd8d0c0, 0xc8705a, 0x6a95b5][(r * 91 | 0) % 3] : mix(GLASS, DARK, .35); } return st.wall; }
      if (q > .18 && q < .82 && y > 1.1 && y < 2.7) { S.EM = night(s, k, f); return Math.abs(q - .5) < .03 ? st.trim : y > 2 ? GLASS2 : GLASS; } if (p >= 8 && y > .4 && y < .85 && q > .3 && q < .6 && r > .5) return 0xe3ddd3; return f % 9 === 0 ? mix(st.wall, bc, .5) : st.wall; };
  }
  B.bld = function (R, b, o) {
    const p = R.p; if (b.lm && SGL[b.lm]) return SGL[b.lm](R, b, o);
    const s = b.seed, h = b.hv, W0 = b.t === 5 ? [0xe9c46e, 0xf0d898, 0xe8dcc8][s % 3] : b.t === 6 ? [0xe6b86a, 0xe9cfa0, 0xd88a6a][s % 3] : b.t === 7 ? [0xf0dca8, 0xe9c987, 0xe8e0d0][s % 3] : b.t === 9 ? 0xe9ece4 : b.t === 4 ? [0xc9c0b2, 0xa9b8c0, 0xd2c6ae][s % 3] : b.t === 1 ? APT[(s >>> 3) % 8] : WALLS[(s >>> 11) % 16];
    const st = b._s || (b._s = Object.assign(houseStyle({ seed: s, x: b.x, y: b.y, w: 5, c: b.t === 3 ? 3 : 5 }), { wall: W0 })), small = b.A < 170 && h < 24 && (b.t === 0 || b.t === 3), tile = b.t === 5 || b.t === 6 || b.t === 7, quad = b.p.length === 8, roofT = tile ? [0xa8523a, 0xb5623f, 0x9a4a38][s % 3] : 0;
    if (b.t === 10) { prism(R, b.p, h - .5, h, 0xc9b9a4, toleFn(st.tole, 1, 0, p)); return; }
    const top = mix(0xd2c5b0, W0, .35), q = b.p, rf = p < 2 ? (tile ? roofT : top) : (x, y) => h2(Math.floor((x - y) * p), Math.floor((x + y) * p / 2)) > .93 ? mix(top, 0x8a7c6c, .3) : p >= 8 && (Math.abs(x % 1.5) < .06 || Math.abs(y % 1.5) < .06) ? mix(top, 0x8a7c6c, .2) : top;
    if (p < .5) { prism(R, q, 0, h, () => (u, v, x) => { if (h2(x + s, v / 4 | 0) < .2) S.EM = em(0, 1 + (v / 4 | 0) % 9); return b.t === 2 ? OFF[(s >>> 5) % 6][0] : W0; }, tile ? roofT : b.t === 4 ? st.tole : top); return; }
    if (small) { const fake = { w: 5, fl: 1, c: 5 }, GF = 3.6, n = q.length; let bi = 0, bl = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, l = Math.hypot(q[j] - q[i], q[j + 1] - q[i + 1]), nx = (q[j + 1] - q[i + 1]) * (b.cw ? 1 : -1), ny = -(q[j] - q[i]) * (b.cw ? 1 : -1); if (nx + ny > 0 && l > bl && l < 9) { bl = l; bi = i / 2; } }
      prism(R, q, 0, h, (i, nx, ny, l) => { if (i !== bi || l < 2.6) return side(b, st, p); const hh = { w: l }, s2 = Object.assign({}, st, { sw: Math.round(Math.abs(nx + ny) * l * p) }); return facade(hh, s2, p, 3.2, GF); }, st.roof ? toleFn(st.tole, 1, 0, p) : rf); }
    else if (h < 17 && tile) { const FH = 3.5, arch = b.t === 6; prism(R, q, 0, h, () => (u, v) => { const f = Math.floor(v / FH), y = v - f * FH, k = u % 3.2; if (v > h - .5 || y < .2) return st.trim; if (k > .8 && k < 2.4 && y > (f ? .9 : .2) && y < 2.6 + (arch ? .4 - Math.abs(k - 1.6) * .6 : 0)) { S.EM = night(s, u / 3.2 | 0, f); return f ? GLASS : mix(st.metal, DARK, .2); } return k < .3 ? mix(W0, st.trim, .6) : W0; }, quad ? null : (x, y) => p >= 4 && ((x + y * .4) * 2.4 % 1 + 1) % 1 < .25 ? mix(roofT, DARK, .2) : roofT); if (quad) gable(R, q, h, Math.min(3.4, 1 + Math.sqrt(b.A) * .09), roofT, p, W0, true);
      if (b.t === 6 && p >= 2 && b.A > 60) { let a = 0; for (let i = 0; i < q.length; i += 2) if (q[i] + q[i + 1] > q[a] + q[a + 1]) a = i; for (const k of [0, 1]) { const t = (a + k * 2) % q.length; line(R, q[t], q[t + 1], h, b.x * .25 + q[t] * .75, b.y * .25 + q[t + 1] * .75, h + 2.2, 0xe2b04a, { w: 2 }); } } }
    else if (b.t === 4) { prism(R, q, 0, h, () => (u, v) => v < 4 && u % 14 > 5 && u % 14 < 9 ? mix(st.tole, DARK, .3) : p >= 2 && (u * .8) % 1 < .25 ? mix(W0, DARK, .1) : v > h - 1.4 && v < h - .6 && (u % 3) < 2 ? GLASS2 : W0, quad ? null : toleFn(st.tole, 1, 0, p)); if (quad) gable(R, q, h, 1.8, st.tole, p, W0); return; }
    else { const big = b.h > 45, ins = .06; prism(R, q, 0, h, () => tower(b, st, p), b.t === 3 && h < 16 ? toleFn(0xb8ada0, 1, 0, p) : rf);
      if (b.t === 11 && p >= 1) { const z = h; line(R, b.x, b.y, z, b.x, b.y, z + 18, 0xd8962e, { w: Math.max(1, p * .5 | 0) }); line(R, b.x - 7, b.y + 3, z + 16, b.x + 20, b.y - 9, z + 16, 0xd8962e, { w: Math.max(1, p * .3 | 0) }); line(R, b.x, b.y, z + 20, b.x + 19, b.y - 8.5, z + 16, 0x8a5a2a); }
      if (p >= 1 && b.A > 120) { const r = SG.rng(s), n = Math.min(9, b.A / 90 | 0), fr = { ux: (q[2] - q[0]) / (Math.hypot(q[2] - q[0], q[3] - q[1]) || 1), uy: (q[3] - q[1]) / (Math.hypot(q[2] - q[0], q[3] - q[1]) || 1) }; if (b.h > 14) { const k = Math.sqrt(b.A) * .16; if (SG.inRing(q, b.x, b.y)) obox(R, { x: b.x, y: b.y, ...fr }, -k, -k, h, k * 2, k * 2, big ? 5 : 3, W0); }
        if (p >= 2) for (let i = 0; i < n; i++) { const x = b.u0 * 0 + b.x + (r() - .5) * Math.sqrt(b.A) * 1.1, y = b.y + (r() - .5) * Math.sqrt(b.A) * 1.1; if (!SG.inRing(q, x, y) || !SG.inRing(q, x + 1.6, y + 1.6)) continue; if (i % 3 === 0) tank(R, x, y, h, .9); else obox(R, { x, y, ...fr }, 0, 0, h, 1.5, 1.1, 1, 0xcfcac0, (a, c) => h2(a * 5 | 0, c * 5 | 0) > .5 ? 0x8e8a84 : 0xbab5ab); }
        if (big && b.t !== 1 && p >= .5) line(R, b.x, b.y, h + 4, b.x, b.y, h + 14, 0xb8b0a8, { em: em(3, 11), w: Math.max(1, p * .4 | 0) }); } }
    if (o.decor && p >= 2) B.decorBld(R, b, st, o.decor);
  };
  // ---- festival dressing (Tet, 2/9, Halloween, Christmas): part of the tile, so it stands where it should in every street
  function flag(R, x, y, z, ux, uy, s) { line(R, x, y, z, x + ux * .5, y + uy * .5, z + 2.1 * s, 0xd8c8a8); const a = [x + ux * .5, y + uy * .5], f = R.p; plane(R, [a[0], a[1], z + 2.1 * s, a[0] + ux * 1.5 * s, a[1] + uy * 1.5 * s, z + 1.95 * s, a[0] + ux * 1.5 * s, a[1] + uy * 1.5 * s, z + .95 * s, a[0], a[1], z + 1.1 * s], (X, Y, Z) => { const q = Math.hypot(X - a[0] - ux * .75 * s, Y - a[1] - uy * .75 * s), w = Math.abs(Z - z - 1.52 * s); return q * q + w * w < .075 * s * s ? 0xffd84a : 0xd8302a; }); }
  B.flag = flag;
  const lantern = (R, x, y, z, c, e, r) => ball(R, x, y, z, r || .34, c, { em: e, sq: .85 });
  B.decorHouse = function (R, h, st, X, H, GF, d, p) {
    if (p < 2) return; const r = (h.seed >>> 7 & 255) / 255, W = h.w;
    if ((d === 'tet' && r < .62) || d === 'qk') { const a = X(.35, -.15); flag(R, a[0], a[1], Math.min(H - .8, GF + .2), -h.nx, -h.ny, 1); if (d === 'qk' && r < .4) { const b = X(W / 2, .3); flag(R, b[0], b[1], H, h.ux, h.uy, 1.1); } }
    if (d === 'tet' && p >= 4) { for (let i = 0; i < 3; i++) { const a = X(W * (.25 + i * .25), -.5); if (r > .3) lantern(R, a[0], a[1], GF - 1.35, 0xd8402e, em(10, 0)); } if (r < .5) { const a = X(W - .6, -1); potTree(R, a[0], a[1], r < .25 ? 0xf6c93a : 0xf08a2e); } }
    if (d === 'xm') { const c = [0xe0503a, 0x58b060, 0xf0c04a, 0x5a9ad8]; for (let i = 0, n = Math.ceil(W * 1.8); i <= n; i++) { const a = X(W * i / n, -.1); ball(R, a[0], a[1], GF - .1 - Math.sin(i * 1.7) * .15, Math.max(.12, .6 / p), c[i & 3], { em: em([3, 6, 8, 7][i & 3], 11), flat: 1 }); } if (r < .3 && p >= 4) { const a = X(.8, -.9); xtree(R, a[0], a[1], 2.1); } }
    if (d === 'hw' && p >= 4) { if (r < .55) for (let i = 0; i < 1 + (r * 7 | 0) % 3; i++) { const a = X(.6 + i * .8, -.7); lantern(R, a[0], a[1], .35, 0xe8832a, em(12, 11), .36); } if (r > .75) { const a = X(W / 2, -.4); ball(R, a[0], a[1], GF - 1.2, .45, 0xeae6e0, { em: em(1, 0), sq: 1.3 }); } }
  };
  B.decorBld = function (R, b, st, d) { const q = b.p, n = q.length; if (d !== 'tet' && d !== 'qk' && d !== 'xm') return; let L = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, l = Math.hypot(q[j] - q[i], q[j + 1] - q[i + 1]), ux = (q[j] - q[i]) / l, uy = (q[j + 1] - q[i + 1]) / l, g = b.cw ? 1 : -1, nx = uy * g, ny = -ux * g; if (nx + ny < 0 || l < 5) continue; for (let s = 2.5; s < l - 1; s += d === 'qk' ? 5 : 9) { const x = q[i] + ux * s + nx * .3, y = q[i + 1] + uy * s + ny * .3; if (d === 'xm') { for (let k = 0; k < 6; k++) ball(R, x + ux * k * .8, y + uy * k * .8, Math.min(b.hv - .5, 4.3), Math.max(.13, .6 / R.p), [0xe0503a, 0xf0c04a, 0x58b060][k % 3], { em: em([3, 8, 6][k % 3], 11), flat: 1 }); } else flag(R, x, y, Math.min(b.hv - 1, 3.4), nx, ny, 1.1); } } };
  function potTree(R, x, y, c) { obox(R, { x, y, ux: 1, uy: 0 }, -.3, -.3, 0, .6, .6, .5, 0xa8452e); for (let i = 0; i < 7; i++) ball(R, x + (h2(i, 3) - .5) * .9, y + (h2(i, 5) - .5) * .9, .9 + h2(i, 9) * 1, .34, i % 3 ? c : 0x6f9a4a); }
  function xtree(R, x, y, s) { for (let i = 0; i < 5; i++) ball(R, x, y, s * (.25 + i * .19), s * (.36 - i * .06), i & 1 ? 0x3f7a4a : 0x35693f, { sq: .6 }); for (let i = 0; i < 12; i++) { const a = i * 2.4, k = i / 12; ball(R, x + Math.cos(a) * s * .32 * (1 - k) + .15, y + Math.sin(a) * s * .32 * (1 - k) + .15, s * (.25 + k * .8), Math.max(.1, .6 / R.p), [0xf0c04a, 0xe0503a, 0x7ac0e0][i % 3], { em: em([8, 3, 5][i % 3], 11), flat: 1 }); } ball(R, x, y, s * 1.18, s * .08, 0xffe07a, { em: em(8, 0), flat: 1 }); }
  B.xtree = xtree;

  // ---- trees: a few species, drawn once per zoom and stamped
  const LEAF = { spring: [[0x6f9a48, 0x88b058, 0x557d3c], [0x7aa552, 0x9abb62, 0x5f8844]], summer: [[0x5f9040, 0x7cab50, 0x487034], [0x6f9f48, 0x8db85a, 0x54803c]], fall: [[0x93984a, 0xb3a552, 0x737a3c], [0xb08a42, 0xcfa852, 0x8a6c38]], winter: [[0x7f9a66, 0x9ab080, 0x647c52], [0x8a9a70, 0xa8b48c, 0x6d7c5a]] };
  const cache = new Map();
  // sp: 0 tall dipterocarp (sao, dau) 1 tamarind 2 flamboyant (phuong, red in summer) 3 lagerstroemia (bang lang, violet) 4 palm (cau / dua) 5 garden tree 6 shrub
  B.tree = function (sp, v, p, season) {
    const key = sp + '|' + v + '|' + p + '|' + season; let s = cache.get(key); if (s) return s;
    const L = LEAF[season] || LEAF.spring, leaf = L[sp === 1 || sp === 5 ? 1 : 0], r = SG.rng(sp * 71 + v * 13 + 5), H = [13, 8, 7.5, 6.5, 8, 6, 1.6][sp] * (.85 + r() * .35), W = [4.2, 4.4, 5, 3.4, 2.6, 3, 1][sp], w = Math.ceil(W * 3.2 * p) + 8, h = Math.ceil((H * 1.25 + W * 1.6) * p) + 10, R = SGR.surf(-(w >> 1), -h + Math.ceil(W * p) + 4, w, h, p), x = 0, y = 0;
    const col = sp === 2 && season === 'summer' ? [0xd8502e, 0xee7a3a, 0xa83a28] : sp === 3 && (season === 'summer' || season === 'spring') ? [0x9a6ab0, 0xb98acb, 0x7a5494] : leaf, tr = sp === 0 ? 0xb9a894 : 0x7d5c48;
    if (sp < 6) { const t = Math.max(.14, .5 / p) * (sp === 0 ? 1.5 : 1.2), top = sp === 4 ? H * .9 : H * .62; for (let i = 0; i <= 4; i++) { } prism(R, [-t, -t, t, -t, t, t, -t, t], 0, top, () => (u, v) => p >= 8 && v % .7 < .12 ? mix(tr, DARK, .2) : tr, tr); if (p >= 4 && sp < 4) for (let i = 0; i < 3; i++) line(R, 0, 0, top * (.6 + i * .12), (r() - .5) * W, (r() - .5) * W, top * (.95 + i * .1), mix(tr, DARK, .15), { w: p >= 8 ? 2 : 1 }); }
    if (sp === 4) { const z = H * .9; for (let i = 0; i < 9; i++) { const a = i * .7 + v, l = 2.3; for (let k = 0; k < 7; k++) { const t = k / 6; ball(R, Math.cos(a) * l * t, Math.sin(a) * l * t, z + Math.sin(t * 2.4) * .9 - t * t * 1.3, Math.max(.3 * (1 - t * .5), .5 / p), t > .5 ? leaf[1] : leaf[0], { sq: .7 }); } } ball(R, 0, 0, z, .35, 0xa88a42); }
    else { const n = sp === 6 ? 3 : 22, zc = sp === 6 ? .5 : H * .78; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * W * .62, zz = zc + (r() - .35) * W * (sp === 0 ? .95 : .55), rr = W * (.3 + r() * .2) * (sp === 2 ? .9 : 1); ball(R, Math.cos(a) * d, Math.sin(a) * d, zz, rr, (nx, ny, sx, sy) => { const q = h2(sx * 3 + i, sy), t = -ny * .7 - nx * .5; return t > .35 - q * .5 ? (q > .5 ? col[1] : col[0]) : t < -.3 + q * .4 ? col[2] : col[0]; }, { sq: sp === 2 ? .55 : .8, flat: 0 }); } }
    SGR.ink(R, .55, p >= 2); s = { C: R.C, H: R.H, E: R.E, w, h, ax: -R.x0, ay: -R.y0 }; for (let i = 0; i < R.n; i++) if (s.C[i] >= 0) s.H[i] = Math.max(1, s.H[i] + Math.round(p * .6)); cache.set(key, s); return s;
  };
  // ---- poles, wires, lamps, parked bikes, kiosks
  B.furniture = function (R, edges, Cs, o) {
    const p = R.p, near = (x, y, m, z) => { const a = (x - y) * p - R.x0, b = (x + y) * p / 2 - R.y0; return a > -m * p && a < R.w + m * p && b > -m * p && b < R.h + (z || 12) * p; };
    if (p < 1) return;
    for (const e of edges) { if (e.tn) continue;
      for (const l of SGG.lamps(e)) { if (!near(l.x, l.y, 12)) continue; const H = l.big ? 9 : 6.5, hx = l.x - l.dx * -(l.big ? 1.8 : 1), hy = l.y - l.dy * -(l.big ? 1.8 : 1); if (p >= 2) { line(R, l.x, l.y, l.z, l.x, l.y, l.z + H, l.big ? 0x8a9492 : 0x9a8f82, { w: p >= 8 ? 2 : 1 }); line(R, l.x, l.y, l.z + H, hx, hy, l.z + H + .2, 0x8a9492); ball(R, hx, hy, l.z + H, Math.max(.28, .8 / p), 0xfff0c8, { em: em(8, 0), flat: 1 }); } pool(R, hx, hy, l.big ? 9 : 6.5, l.big ? 46 : 38, l.z + 1.2); }
      if (p >= 4 && (e.c === 5 || e.c === 6 || e.c === 4) && !e.br && e.L > 24 && h2(e.nm || e.id, 3) < .8) {                                       // power poles with their bundles of cable
        const side = e.id & 1 ? 1 : -1, off = e.w / 2 + (e.c === 6 ? .1 : .5); let pr = null; for (let s = Math.max(4, e.ta + 1); s < e.L - 2; s += 27) { const q = SG.at(e, s, {}), x = q.x - q.uy * off * side, y = q.y + q.ux * off * side, t = { x, y, ux: q.ux, uy: q.uy }; if (near(x, y, 30)) { prism(R, [x - .16, y - .16, x + .16, y - .16, x + .16, y + .16, x - .16, y + .16], 0, 8, 0xb5aa9c, 0xc8beb0); line(R, x - q.uy, y + q.ux, 7.2, x + q.uy, y - q.ux, 7.2, 0x6a5a50, { w: 2 }); if (s % 3 < 1) obox(R, t, -.3, -.5, 5, .6, .5, .9, 0x8f9a98); if (pr) for (let k = 0; k < 5; k++) { const j = (k - 2) * .4, zz = 7.2 - (k > 2 ? 1 : 0) - k * .07; line(R, pr.x - pr.uy * j, pr.y + pr.ux * j, zz, x - q.uy * j, y + q.ux * j, zz, 0x3d3230, { sag: .5 + k * .12, keepE: 1, id: -9 }); } } pr = t; } }
      if (p >= 4 && e.c < 6 && e.c > 0 && !e.br && e.main) for (const g of e.ow ? [1] : [1, -1]) {                                                // parked motorbikes: rows on the pavement
        if (SG.SIDE[e.c] < 1.5) continue; for (let s = e.ta + 5; s < e.L - e.tb - 4; s += 1.15) { const k = Math.floor(s / 9); if (h2(e.id * 3 + g, k) > .42) { s = (k + 1) * 9; continue; } const q = SG.at(e, s, _q), off = e.w / 2 + SG.SIDE[e.c] * .62; const x = q.x - q.uy * off * g, y = q.y + q.ux * off * g; if (!near(x, y, 3, 3) || h2(e.id, s * 7 | 0) < .15 || SG.onRoad(edges, x, y, .9, e)) continue; const a = Math.atan2(q.ux * g, -q.uy * g) + .25, sp = SGSP.bike(e.id + (s * 13 | 0), a, p, 0, 0); SGR.blit(R, sp, x, y, 0); } }
      if (p >= 2 && (o.decor === 'tet' || o.decor === 'xm' || o.decor === 'qk' || o.decor === 'hw') && e.c < 6 && !e.br && e.L > 30) for (let s = 14; s < e.L - 10; s += 26) { const q = SG.at(e, s, _q); if (!near(q.x, q.y, 20)) continue; const w = e.w / 2 + 1.6, n = Math.ceil(w * 2 / 1.1); let px = 0; for (let i = 0; i <= n; i++) { const t = i / n, l = -w + 2 * w * t, x = q.x - q.uy * l, y = q.y + q.ux * l, z = 6.6 - 4 * t * (1 - t) * 1.1; if (o.decor === 'tet') { if (i % 2) ball(R, x, y, z - .3, .3, 0xd8402e, { em: em(10, 0), sq: .85 }); } else if (o.decor === 'qk') plane(R, [x, y, z, x - q.uy * .7, y + q.ux * .7, z, x - q.uy * .35, y + q.ux * .35, z - .8], i & 1 ? 0xd8302a : 0xf2c53a); else ball(R, x, y, z, Math.max(.14, .7 / p), o.decor === 'hw' ? 0xe8832a : [0xf0c04a, 0xe0503a, 0x58b060, 0x7ac0e0][i & 3], { em: o.decor === 'hw' ? em(i & 1 ? 12 : 4, 11) : em([8, 3, 6, 5][i & 3], 11), flat: 1 }); } for (const g of [-1, 1]) line(R, q.x - q.uy * w * g, q.y + q.ux * w * g, 0, q.x - q.uy * w * g, q.y + q.ux * w * g, 6.6, 0x8a7a6a); line(R, q.x + q.uy * w, q.y - q.ux * w, 6.6, q.x - q.uy * w, q.y + q.ux * w, 6.6, 0x5a4a44, { sag: 1.1, keepE: 1 }); }
    }
    for (const c of Cs) for (const s of c.stops) { if (p < 2 || !near(s[0], s[1], 5)) continue; const f = { x: s[0], y: s[1], ux: 1, uy: 0 }; line(R, s[0], s[1], 0, s[0], s[1], 2.8, 0x8a9492); plane(R, [s[0], s[1], 2.9, s[0] + .8, s[1], 2.9, s[0] + .8, s[1], 2, s[0], s[1], 2], (x, y, z) => { S.EM = em(7, 0); return z > 2.6 ? 0xf0f0e8 : 0x2f6fb5; }); }
  };
  const _q = {};
  return B;
})();
if (typeof module !== 'undefined') module.exports = SGB;
