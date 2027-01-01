// The street edges of the Saigon city world, and when they are wet: one kerb line for the whole network, round corners, nothing standing on the carriageway, dry streets in dry weather.
//   node tests/saigon-kerb.mjs
import { loadX } from './sx-load.mjs';
const W = loadX(), { SG, STK: K, SXE } = W.X, N = SG.TILE; let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const road = (id, p, w, c) => { const e = { id, c, w, p, a: id * 2, b: id * 2 + 1, nm: 'r' + id }; e.s = SG.len(p); e.L = e.s[e.s.length - 1]; SG.ubox(p, w / 2 + 8, e); return e; };
// ---- a crossroads: the kerb is straight along the streets, turns on a true circle, and is one unbroken line
{ const E = [road(1, [-40, 0, 40, 0], 12, 2), road(2, [0, -40, 0, 40], 12, 2)], r = SXE.RAD[SXE.type(E[0])], at = (x, y) => SXE.at(E, x, y);
  ok(Math.abs(at(30, 6)) < .02 && Math.abs(at(30, 9) - 3) < .02 && at(30, 3) < -2.9, 'along a street the distance to the kerb is exact');
  let m = 0; for (let a = 5; a <= 85; a += 5) { const t = a * Math.PI / 180, x = 6 + r - r * Math.cos(t), y = 6 + r - r * Math.sin(t); m = Math.max(m, Math.abs(at(x, y))); } ok(m < .03, `the corner is a circle of ${r} m (largest error ${m.toFixed(3)} m)`);
  let j = 0; for (let i = 0; i < 4000; i++) { const x = -20 + i * .01, a = at(x, 7.3), b = at(x + .01, 7.3); if (a < 90 && b < 90) j = Math.max(j, Math.abs(a - b)); } ok(j < .03, `no step in it anywhere (${j.toFixed(3)} m in 1 cm)`); }
// ---- a T-junction: the far kerb runs straight past the side street
{ const E = [road(1, [-40, 0, 40, 0], 12, 2), road(2, [0, 0, 0, 40], 7, 5)]; let m = 0; for (let x = -15; x <= 15; x += .5) m = Math.max(m, Math.abs(SXE.at(E, x, -6))); ok(m < .02, `T-junction: the kerb opposite stays straight (${m.toFixed(3)} m)`); }
// ---- two widths of one street run into each other
{ const a = road(1, [0, 0, 60, 0], 14, 2), b = road(2, [60, 0, 120, 0], 9, 2); b.a = a.b; const o = SXE.ends([a, b]), h = (e, s) => SXE.halfAt(e, o.get(e), s); let j = 0; for (let s = .1; s < 60; s += .1) j = Math.max(j, Math.abs(h(a, s) - h(a, s - .1)), Math.abs(h(b, s) - h(b, s - .1))); ok(Math.abs(h(a, 60) - h(b, 0)) < .01 && h(a, 20) === 7 && h(b, 40) === 4.5 && j < .05, `14 m and 9 m meet at ${(h(a, 60) * 2).toFixed(1)} m without a step`); }
// ---- real streets
const P = { 'Ben Thanh': [20, 40], 'Cho Lon': [-4700, 2150], 'Hang Xanh': [1250, -3200], 'quiet street': [-1500, -1450], canal: [-3484, -1989] }, sum = c => (c & 255) + (c >> 8 & 255) + (c >> 16 & 255);
for (const n in P) { const p = SG.ppm(9), q = SG.rot(...P[n]), tx = Math.floor((q[0] - q[1]) * p / N), ty = Math.floor((q[0] + q[1]) * p / 2 / N), t = W.tile(9, tx, ty), r = W.tile(9, tx + 1, ty);
  const go = (t, w, d) => { const g = { C: t.C, S: t.S, S2: t.S2, L: t.L, E: t.E, F: t.F, M: t.M, T: new Int16Array(N * N), B: new Uint32Array(N * N), p, w: N }; K.paint(g, 0, 0, N, N, t.R, K.LIGHT.day, w, d); return g.B; };
  const dry = go(t, 0, 0), film = go(t, .5, 0), after = go(t, 0, .6), ch = B => { let c = 0; for (let i = 0; i < N * N; i++) if (t.M[i] > 0 && t.M[i] <= 100 && Math.abs(sum(B[i]) - sum(dry[i])) > 6) c++; return c; }; 
  const a = ch(film), d = ch(after), st = [0, .25, .5, .75, 1].map(v => { let c = 0; for (let i = 0; i < N * N; i++) if (t.M[i] > 0 && t.M[i] <= 100 && K.holds(t.M[i], v)) c++; return c; }); let g = 0; for (let i = 0; i < N * N; i++) if (t.M[i] > 0 && t.M[i] <= 100) g++;
  ok(!st[0] && g > N * N * .03, `${n}: no water stands on dry ground (${g} pixels of ground)`); ok(st.every((v, i) => !i || v > st[i - 1]) && st[4] < g * .35, `${n}: hollows fill by degrees (${st.slice(1).map(v => (v / g * 100).toFixed(0) + ' %')}), never the whole street`); ok(a > g * .8 && d < g * .35, `${n}: rain darkens nearly all of it (${(a / g * 100).toFixed(0)} %), afterwards only the hollows stay wet (${(d / g * 100).toFixed(0)} %)`);
  let s = 0, k = 0, s0 = 0; for (let y = 0; y < N; y++) { const A = t.C[y * N + N - 1], B = r.C[y * N], Z = t.C[y * N + N - 2]; s += Math.abs(sum(A) - sum(B)); s0 += Math.abs(sum(A) - sum(Z)); k++; } ok(s / k < s0 / k * 2 + 12, `${n}: tiles join (${(s / k).toFixed(0)} across the seam, ${(s0 / k).toFixed(0)} inside)`); }
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
