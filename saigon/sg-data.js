'use strict';
// ===== Saigon city world — geography: chunk decoding, projection, derived geometry (DOM-free, runs in workers and in Node) =====
// Map files: metres east and south of the square in front of Chợ Bến Thành ("geo"). World: the same metres turned by 60 degrees, so that north is up the screen and
// the street grids of most districts run diagonally across it (houses show two faces). SG.rot: geo -> world, SG.geo: world -> geo. Data: OpenStreetMap contributors (ODbL), see docs/saigon/GEODATA.md.
// Screen at zoom z: p = 2^(z-6) art pixels per metre;  sx = (x - y) p,  sy = (x + y) p / 2 - h ZS p   (2:1 isometric, true heights).
const SG = { CH: 1024, ZMIN: 0, ZMAX: 11, TILE: 384, ZS: 1.2247449, ppm: z => Math.pow(2, z - 6) };
const SQ3 = Math.sqrt(3) / 2; SG.rot = (x, y) => [x * .5 + y * SQ3, y * .5 - x * SQ3]; SG.geo = (x, y) => [x * .5 - y * SQ3, x * SQ3 + y * .5];
SG.rotP = p => { for (let i = 0; i < p.length; i += 2) { const x = p[i], y = p[i + 1]; p[i] = x * .5 + y * SQ3; p[i + 1] = y * .5 - x * SQ3; } return p; };
SG.GK = ['water', 'park', 'grass', 'forest', 'cemetery', 'pitch', 'pool', 'sand', 'plaza', 'campus', 'industrial', 'military', 'farm', 'construction', 'parking', 'wetland', 'temple', 'market', 'golf', 'airfield', 'zoo', 'zsand', 'zsavanna', 'zmud', 'zpave', 'zgrass'];
SG.SIDE = [0, 2.2, 3.6, 3.4, 3.0, 1.8, 0, .6, 1.2, 0];              // pavement width per road class (same table as tools/saigon-geo/build.py)
SG.A62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
SG.hc = h => h < 24 ? h : 24 + (h - 24) * .62;                        // towers keep their order but not their full height, so a street view still shows sky
SG.hash = (a, b) => { let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1); h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };
SG.rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
SG.LMH = { bitexco: 198, landmark81: 312, vcb: 146, timessquare: 120, saigoncentre: 134, ducba: 56, thungu: 34, tandinh: 48, ubnd: 42, dinhdoclap: 40, zmuseum: 30, ztemple: 18, zorchid: 8, zhall: 10, zquan: 7, zcafe: 7, zgiraffe: 9 };   // drawn heights of the hand-made landmarks
SG.lonlat = (lon, lat, o) => SG.rot((lon - o[1]) * o[2], (o[0] - lat) * o[3]);
SG.toLonLat = (x, y, o) => { const g = SG.geo(x, y); return [o[1] + g[0] / o[2], o[0] - g[1] / o[3]]; };

SG.undelta = function (d, ox, oy, k) { const n = d.length, o = new Float64Array(n); let x = 0, y = 0; for (let i = 0; i < n; i += 2) { x += d[i]; y += d[i + 1]; o[i] = ox + x * k; o[i + 1] = oy + y * k; } return o; };
// view box of a point list in (u = x - y, v = (x + y) / 2)
SG.ubox = function (p, m, o) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { const u = p[i] - p[i + 1], v = (p[i] + p[i + 1]) / 2; if (u < a) a = u; if (u > b) b = u; if (v < c) c = v; if (v > d) d = v; } o.u0 = a - m; o.u1 = b + m; o.v0 = c - m; o.v1 = d + m; return o; };
SG.len = function (p) { const n = p.length >> 1, s = new Float64Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); return s; };

// drawn heights of the families that have a model of their own (roofs and towers included)
SG.FMH = { church: () => 42, pagoda: b => b.A > 420 ? 30 : 15, hall: () => 13, hindu: () => 19, mosque: () => 21, caodai: () => 28, market: () => 16, metro: () => 20, mall: b => Math.max(13, Math.min(32, SG.hc(b.h))) + 4, sport: () => 28, edu: b => SG.hc(b.h) + (b.h < 19 ? 4 : 2) };
SG.decode = function (raw, cx, cy, lite) {                          // lite: no buildings (the page only needs roads, ground and stops for the simulation)
  if (lite) { raw.b = null; raw.h = null; raw.t = null; raw.r = null; raw.f = null; raw.y = null; raw.q = null; }
  const ox = cx * SG.CH, oy = cy * SG.CH, C = { cx, cy, ox, oy, edges: [], ground: [], blds: [], houses: [], trees: [], stops: [], edu: [], foot: [], rails: [], piers: [], pois: [], yards: [], stilts: [] };
  for (const r of raw.e || []) {
    const p = SG.undelta(r[12], ox, oy, .1), fl = r[4], s = SG.len(p);
    const e = { id: r[0], a: r[1], b: r[2], c: r[3], ow: fl & 1, br: fl >> 1 & 1, tn: fl >> 2 & 1, rb: fl >> 3 & 1, bus: fl >> 4 & 1, main: fl >> 5 & 1, l: r[5], w: r[6] / 10, nm: r[7], ta: r[8] / 10, tb: r[9] / 10, sa: r[10], sb: r[11], p, s, L: s[s.length - 1], z: null, cr: r[14] || null, refs: r[15] || null };
    if (r[13]) { e.z = new Float64Array(r[13].length); for (let i = 0; i < e.z.length; i++) e.z[i] = r[13][i] / 10; }
    SG.ubox(p, e.w / 2 + 5, e); C.edges.push(e);
  }
  for (const r of raw.g || []) { const g = { k: r[0], rings: r.slice(1).map(q => SG.undelta(q, ox, oy, .1)) }; C.ground.push(SG.ubox(g.rings[0], 1, g)); }
  for (const r of raw.b || []) {
    const p = SG.undelta(r[2], ox, oy, .1), b = { t: r[0], h: r[1] / 10, p, holes: r[3] ? r[3].map(q => SG.undelta(q, ox, oy, .1)) : null, lm: r[4] || null, fm: r[5] || null, nm: r[6] || 0, st: r[7] || 0, ek: r[8] || 0 };
    let A = 0, mx = 0, my = 0; const n = p.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; A += p[i] * p[j + 1] - p[j] * p[i + 1]; mx += p[i]; my += p[i + 1]; }
    b.A = Math.abs(A / 2); b.cw = A > 0; b.x = mx / n * 2; b.y = my / n * 2; b.seed = SG.hash(Math.round(b.x * 10), Math.round(b.y * 10)); if (!b.h) b.h = SG.guessH(b); b.hv = b.lm ? SG.LMH[b.lm] || 30 : b.fm && SG.FMH[b.fm] && b.A > 90 ? SG.FMH[b.fm](b) : SG.hc(b.h); SG.ubox(p, 2, b); C.blds.push(b);
  }
  for (const r of raw.h || []) {
    let x = ox + r[0] / 10, y = oy + r[1] / 10; const vil = r[3] & 32, a = r[2] / 1000, ux = Math.cos(a), uy = Math.sin(a), side = r[4], nx = -uy * side, ny = ux * side, s = r[5], ind = r[3] & 16, c = r[3] & 15;
    for (let i = 0; i < s.length; i += 3) {
      const wi = SG.A62.indexOf(s[i]), di = SG.A62.indexOf(s[i + 1]), fl = SG.A62.indexOf(s[i + 2]), w = ind ? 3 + wi * .5 : vil ? 6 + wi * .15 : 3 + wi * .1, d = ind ? 5 + di * .75 : 5 + di * .25;
      const h = { x, y, ux, uy, nx, ny, w, d, fl, c, ind, vil, seed: SG.hash(Math.round(x * 10), Math.round(y * 10)) };   // (x, y) front-left corner; u along the street, n away from it
      const X = [x, x + ux * w, x + ux * w + nx * d, x + nx * d], Y = [y, y + uy * w, y + uy * w + ny * d, y + ny * d]; h.p = [X[0], Y[0], X[1], Y[1], X[2], Y[2], X[3], Y[3]]; h.hv = (ind ? 8.5 : vil ? fl * 3.5 + 1 : fl * 3.3 + .6) + 3; SG.ubox(h.p, 2, h);
      C.houses.push(h); x += ux * w; y += uy * w;
    }
  }
  for (let i = 0; i < (raw.t || []).length; i += 2) C.trees.push([ox + raw.t[i] / 10, oy + raw.t[i + 1] / 10]);
  for (const r of raw.s || []) C.stops.push([ox + r[0] / 10, oy + r[1] / 10, r[2]]);
  for (let i = 0; i < (raw.o || []).length; i += 3) C.pois.push([ox + raw.o[i] / 10, oy + raw.o[i + 1] / 10, raw.o[i + 2]]);
  for (let i = 0, n = 0; i < (raw.y || []).length; i++) { n += raw.y[i]; const k = n >> 4, x = ox + k % SG.CH + .5, y = oy + (k / SG.CH | 0) + .5; C.yards.push({ x, y, c: n & 15, s: SG.hash(x | 0, y | 0) & 0xfffff }); }   // open spots inside the blocks, with the room around them
  for (const r of raw.f || []) { const f = { br: r[0] & 1, tk: r[0] >> 1, w: r[2] ? r[2] / 10 : 0, p: SG.undelta(r[1], ox, oy, .1) }; C.foot.push(SG.ubox(f.p, 2, f)); }
  for (const r of raw.r || []) { const f = { metro: r[0], br: r[1], yard: r[2], p: SG.undelta(r[3], ox, oy, .1) }; C.rails.push(SG.ubox(f.p, 6, f)); }
  for (const r of raw.p || []) { const f = { p: SG.undelta(r, ox, oy, .1) }; C.piers.push(SG.ubox(f.p, 2, f)); }
  for (let i = 0, q = raw.q || []; i < q.length; i += 5) { const x = ox + q[i] / 10, y = oy + q[i + 1] / 10, a = q[i + 2] / 1000, f = SG.rot(Math.cos(a), Math.sin(a)), g = SG.rot(x, y); C.stilts.push({ x: g[0], y: g[1], a: Math.atan2(f[1], f[0]), w: q[i + 3] / 10, d: q[i + 4] / 10, s: SG.hash(q[i], q[i + 1]) & 0xffff }); }   // houses on posts: middle of the land side, heading of the front
  for (const r of raw.u || []) C.edu.push(r[0] ? { t: r[0], x: ox + r[1] / 10, y: oy + r[2] / 10, a: (r[3] || 0) / 1000 - Math.PI / 3, r } : { t: 0, st: r[1], k: r[2], p: SG.undelta(r[3], ox, oy, .1) });      // what stands on the grounds of schools: walls, gates, flagpoles, courts, trees, bicycle stands
  // everything above is in map metres (sizes, seeds and heights depend on that); now turn it into the world
  const P = SG.rotP, V = (o, a, b) => { const q = SG.rot(o[a], o[b]); o[a] = q[0]; o[b] = q[1]; };
  for (const e of C.edges) SG.ubox(P(e.p), e.w / 2 + 5, e); for (const g of C.ground) { g.rings.forEach(P); SG.ubox(g.rings[0], 1, g); } for (const b of C.blds) { P(b.p); if (b.holes) b.holes.forEach(P); V(b, 'x', 'y'); if (typeof SGZ !== 'undefined') SGZ.sight(b); SG.ubox(b.p, 2, b); }
  for (const h of C.houses) { V(h, 'x', 'y'); V(h, 'ux', 'uy'); V(h, 'nx', 'ny'); SG.ubox(P(h.p), 2, h); } for (const l of [C.trees, C.stops]) for (const t of l) V(t, 0, 1); for (const t of C.pois) V(t, 0, 1); for (const t of C.yards) V(t, 'x', 'y'); for (const f of C.foot) SG.ubox(P(f.p), 2, f); for (const f of C.rails) SG.ubox(P(f.p), 6, f); for (const f of C.piers) SG.ubox(P(f.p), 2, f);
  for (const o of C.edu) { if (!o.t) { P(o.p); o.x = (o.p[0] + o.p[o.p.length - 2]) / 2; o.y = (o.p[1] + o.p[o.p.length - 1]) / 2; o.rr = SG.len(o.p).at(-1) / 2 + 1; continue; } V(o, 'x', 'y'); const r = o.r; if (o.t === 1) { o.a -= Math.PI / 2; o.w = r[4] / 10; o.st = r[5]; o.k = r[6]; o.nm = r[7]; o.lhp = r[8]; o.edge = r[9]; o.room = r.slice(10, 14); o.size = r[14]; if (r.length > 15) o.yard = [...SG.rot(ox + r[15] / 10, oy + r[16] / 10), r[17] / 10]; } else if (o.t === 3) { o.l = r[4] / 10; o.w = r[5] / 10; o.sm = r[6]; } else if (o.t === 5) o.l = r[4] / 10; o.rr = o.t === 1 ? 13 : o.t === 3 ? 18 : 7; delete o.r; }
  if (typeof SGZ !== 'undefined' && SGZ.on) C.houses = C.houses.filter(h => { const d = SGZ.before(h.x, h.y, 22); return !(d > 0 && d < 46) && !SGZ.inside(h.x, h.y); });        // filled-in houses leave the view of the zoo's main gate open
  return C;
};
SG.chunkBox = (cx, cy) => { const k = cx + ',' + cy, m = SG._cb || (SG._cb = new Map()); let b = m.get(k); if (!b) { const C = SG.CH; m.set(k, b = SG.ubox(SG.rotP([cx * C, cy * C, cx * C + C, cy * C, cx * C + C, cy * C + C, cx * C, cy * C + C]), 0, {})); } return b; };
// a believable height for footprints OSM has no height for: use, size, and a stable per-building draw
SG.guessH = function (b) {
  const r = (b.seed & 1023) / 1023, A = b.A, c = Math.hypot(b.x + 600, b.y - 300) / 1000, in1 = c < 2.2;
  switch (b.t) {
    case 1: return A > 350 ? 18 + r * r * 62 : 13 + r * 12; case 2: return A > 250 ? (in1 ? 26 : 18) + r * r * 60 : 12 + r * 16; case 3: return A > 2500 ? 13 : 5 + r * 11; case 4: return A > 800 ? 9 : 6.5; case 5: return 10 + r * 8;
    case 6: return A > 300 ? 11 : 7; case 7: return 9 + r * 10; case 8: return in1 ? 22 + r * 40 : 16 + r * 20; case 9: return 14 + r * 24; case 10: return 4.6; case 11: return 20 + r * 30;
  }
  if (A < 45) return 4 + r * 7; if (A < 160) return 7 + Math.floor(r * 4) * 3.3 + (in1 ? 3.3 : 0); if (A < 420) return 9 + r * r * (in1 ? 34 : 14); if (A < 1500) return 8 + r * r * (in1 ? 52 : 22); return 9 + r * 8;
};
// point, heading and height at distance s along an edge
SG.at = function (e, s, o) {
  const S = e.s, n = S.length; let i = 1; if (s <= 0) s = 0; else if (s >= e.L) { s = e.L; i = n - 1; } else if (n > 8) { let lo = 1, hi = n - 1; while (lo < hi) { const m = lo + hi >> 1; if (S[m] < s) lo = m + 1; else hi = m; } i = lo; } else while (i < n - 1 && S[i] < s) i++;
  const p = e.p, l = S[i] - S[i - 1] || 1e-6, f = (s - S[i - 1]) / l, x0 = p[i * 2 - 2], y0 = p[i * 2 - 1], dx = p[i * 2] - x0, dy = p[i * 2 + 1] - y0;
  o.x = x0 + dx * f; o.y = y0 + dy * f; o.ux = dx / l; o.uy = dy / l; o.z = e.z ? e.z[i - 1] + (e.z[i] - e.z[i - 1]) * f : 0; return o;
};
SG.inRing = function (p, x, y) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const yi = p[i + 1], yj = p[j + 1]; if ((yi > y) !== (yj > y) && x < (p[j] - p[i]) * (y - yi) / (yj - yi) + p[i]) c = !c; } return c; };
SG.inGround = function (g, x, y) { if (!SG.inRing(g.rings[0], x, y)) return false; for (let i = 1; i < g.rings.length; i++) if (SG.inRing(g.rings[i], x, y)) return false; return true; };
// which chunks a tile needs: everything whose ground, roofs or evening shadows can reach it (idx: 'cx,cy' -> tallest height)
SG.tileChunks = function (z, tx, ty, idx, m) { const p = SG.ppm(z), T = SG.TILE; return SG.boxChunks({ u0: tx * T / p - m, u1: (tx + 1) * T / p + m, v0: ty * T / p - m, v1: (ty + 1) * T / p + m }, idx); };      // (shadows of evening come from the left: see sunward)
SG.sunward = function (z, tx, ty, idx) { const p = SG.ppm(z), T = SG.TILE, m = z >= 7 ? 40 : 24; return SG.boxChunks({ u0: tx * T / p - (z >= 7 ? 136 : z >= 5 ? 60 : m), u1: (tx + 1) * T / p + m, v0: ty * T / p - m, v1: (ty + 1) * T / p + m }, idx); };
SG.boxChunks = function (B, idx, flat) {
  const C = SG.CH, H = flat ? 0 : 400, g = []; for (const u of [B.u0, B.u1]) for (const v of [B.v0, B.v1 + H]) g.push(SG.geo(v + u / 2, v - u / 2)); const X = g.map(q => q[0]), Y = g.map(q => q[1]), out = [];
  for (let cx = Math.floor(Math.min(...X) / C); cx <= Math.floor(Math.max(...X) / C); cx++) for (let cy = Math.floor(Math.min(...Y) / C); cy <= Math.floor(Math.max(...Y) / C); cy++) { const h = idx[cx + ',' + cy]; if (h === undefined) continue; const b = SG.chunkBox(cx, cy); if (b.u0 > B.u1 || b.u1 < B.u0 || b.v1 < B.v0 || b.v0 > B.v1 + (flat ? 0 : SG.hc(h) * SG.ZS + 6)) continue; out.push([cx, cy]); }
  return out;
};
// is a point on the carriageway of any road but its own (a flyover counts: what stands on a pavement must not stand under its deck either)
SG.onRoad = function (edges, x, y, m, own) { const u = x - y; for (const e of edges) { if (e === own || e.tn || e.c > 6 || u < e.u0 || u > e.u1) continue; const P = e.p, r = e.w / 2 + m; for (let i = 0; i < P.length - 2; i += 2) { const dx = P[i + 2] - P[i], dy = P[i + 3] - P[i + 1], l = dx * dx + dy * dy || 1, k = Math.max(0, Math.min(1, ((x - P[i]) * dx + (y - P[i + 1]) * dy) / l)), a = P[i] + dx * k - x, b = P[i + 1] + dy * k - y; if (a * a + b * b < r * r) return true; } } return false; };
// gzip'd JSON over the network; a host that already unpacked it is fine too
SG.fetchGz = async function (url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = new Uint8Array(await r.arrayBuffer()); if (b[0] !== 0x1f || b[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(b)); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json(); };
if (typeof module !== 'undefined') module.exports = SG;
