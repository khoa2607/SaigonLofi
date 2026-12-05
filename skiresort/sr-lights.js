// Ski Resort: night lighting (Milestone 3.4). Everything follows the world clock (E.hour, the sun elevation E.sunE, the season and the weather); there is no second clock and no dynamic light:
//   * windows: every window has its own switch-on threshold and a kind (chalet, hotel, café/restaurant, shop, chapel, lift station); the windows of one merged mesh are lit by a small shader on the
//     existing material, so they come on one by one through dusk, the hotels and cafés stay lit while the chalets go dark after midnight, the cafés close, the chapel keeps a candle glow;
//   * glow sprites (one additive Points object for windows, street lamps, floodlights, tower markers and station lamps; colour, size and schedule per point);
//   * pools of light on the snow: a baked light map (R village lamps and doors, G night-skiing floodlights, B lift stations) sampled by the terrain shader (sr-terrain.js), scaled by the schedule;
//   * lift stations (lamps and pools), gondola cabins (emissive glass), tower markers on the lifts near the village, floodlight masts on the night-skiing runs;
//   * the mountain stays dark: nothing above the village and the base lifts gets a pool of light.
// `schedule` is a pure function of the clock so that the tests can sweep a day.
import * as THREE from 'three';
import { clamp, smooth, hash2 } from './sr-util.js';
import { inFootprint } from './sr-life.js';

// kinds of light (index into the level array)
export const KIND = { home: 0, hotel: 1, cafe: 2, shop: 3, chapel: 4, station: 5, street: 6, flood: 7, tower: 8, lamp: 9, tree: 10, stall: 11, camp: 12, trail: 13, accent: 14 };      // tree, stall and camp: seasonal decorations; trail and accent (M3.7): the coloured night-trail fixtures and the tower / station accents
export const NKIND = 15;
const ROLE_KIND = { home: 0, hotel: 1, cafe: 2, restaurant: 2, shop: 3, chapel: 4, station: 5 };
// piecewise-linear curve through (hour, value) points (first at 0, last at 24)
const pw = (h, pts) => { for (let i = 1; i < pts.length; i++) if (h <= pts[i][0]) { const a = pts[i - 1], b = pts[i], t = (h - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; } return pts[pts.length - 1][1]; };
// how much of each kind of building is "awake" at an hour of the day (0 = all dark, 1 = every window may be lit)
export const OCC = {
  home: [[0, 0.2], [1, 0.12], [5, 0.12], [7.5, 0.6], [12, 0.6], [17, 0.95], [23, 0.95], [24, 0.2]],
  hotel: [[0, 0.8], [1, 0.55], [5, 0.55], [7, 0.9], [12, 0.9], [17, 1], [24, 0.8]],
  cafe: [[0, 0], [10.5, 0], [11, 1], [21.5, 1], [22.3, 0.05], [24, 0]],          // opening hours
  shop: [[0, 0], [8.5, 0], [9, 1], [19.5, 1], [20.3, 0.1], [24, 0]],
  chapel: [[0, 0.3], [5, 0.3], [6, 0.7], [22.5, 0.8], [23.5, 0.3], [24, 0.3]],   // candles
  station: [[0, 0.25], [5.5, 0.25], [6.3, 1], [22.8, 1], [23.6, 0.25], [24, 0.25]],
  street: [[0, 1], [1, 0.62], [5.5, 0.62], [6.5, 1], [24, 1]],                  // the village dims its lamps in the small hours
  flood: [[0, 0], [12, 0], [12.5, 1], [21.9, 1], [22.9, 0], [24, 0]],                        // night skiing runs until about 22:30 (the guests are indoors by 22:50)
};
// c: { hour, e (sun elevation), season, gray (overcast 0..1) } -> out.lv[NKIND] levels (0..1), out.dusk
export function schedule(c, out) {
  const dusk = smooth(0.12, -0.06, c.e), eff = Math.max(dusk, 0.4 * clamp((c.gray - 0.3) / 0.7, 0, 1) * (1 - smooth(0.4, 0.9, c.e))), h = ((c.hour % 24) + 24) % 24, lv = out.lv;     // lights come on from 45 min before sunset to 30 min after; a dark overcast day switches some on
  lv[KIND.home] = eff * pw(h, OCC.home); lv[KIND.hotel] = eff * pw(h, OCC.hotel); lv[KIND.cafe] = eff * pw(h, OCC.cafe); lv[KIND.shop] = eff * pw(h, OCC.shop); lv[KIND.chapel] = eff * pw(h, OCC.chapel); lv[KIND.station] = eff * pw(h, OCC.station);
  lv[KIND.street] = eff * pw(h, OCC.street); lv[KIND.flood] = c.season === 'winter' ? eff * pw(h, OCC.flood) : 0; lv[KIND.tower] = eff * 0.7 * pw(h, OCC.station) ; lv[KIND.lamp] = lv[KIND.station];
  lv[KIND.tree] = c.season === 'winter' ? lv[KIND.street] : 0; lv[KIND.stall] = c.season === 'winter' || c.season === 'fall' ? lv[KIND.street] : 0; lv[KIND.camp] = c.season === 'spring' ? 0 : lv[KIND.street];
  lv[KIND.trail] = c.season === 'winter' ? smooth(0.22 + 0.1 * clamp(c.gray, 0, 1), -0.03, c.e) : 0; lv[KIND.accent] = eff * pw(h, OCC.station) * (c.season === 'winter' ? 1 : 0.6); out.dusk = eff; return out;      // the coloured trails are decoration, not night-skiing: winter only, they follow the sun alone (fade in through golden hour from about 45 min before sunset, clearly on at dusk, full all night, fade out as the sun rises; a grey sky brings them on a little earlier) and no longer stop at 22:30 with the floodlights; the tower and station accents the lift stations' hours
}

const glowVS = `attribute float aKind; attribute float aThr; attribute float aSize; uniform float uLv[15]; uniform vec3 uCol[15]; uniform float scale, uOp; varying vec3 vC; varying float vA; varying float vD;
void main(){ int k = int(aKind + 0.5); float lv = uLv[k]; float on = smoothstep(0.0, 0.1, lv - aThr); vC = uCol[k]; vA = on * uOp * (0.55 + 0.45 * lv);
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vD = -mv.z; gl_PointSize = clamp(aSize * scale / max(1.0, -mv.z), 1.0, 64.0); }`;
const glowFS = `varying vec3 vC; varying float vA; varying float vD; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); if (d > .5) discard; float a = pow(1.0 - d * 2.0, 1.6) * vA * (1.0 - smoothstep(180.0, 520.0, vD)); gl_FragColor = vec4(vC, a); }`;
const trailVS = `attribute vec3 aCol; attribute float aSize; attribute float aGrp; uniform float scale, uOp, uLvT, uLvA, uHalo; varying vec3 vC; varying float vA; varying float vD;
void main(){ float lv = aGrp < 0.5 ? uLvT : uLvA; vC = aCol; vA = smoothstep(0.0, 0.08, lv) * uOp * (0.6 + 0.4 * lv);
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vD = -mv.z; gl_PointSize = clamp(aSize * uHalo * scale / max(1.0, -mv.z), 1.5, 72.0); }`;
const trailFS = `varying vec3 vC; varying float vA; varying float vD; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); if (d > .5) discard; float core = pow(1.0 - d * 2.0, 2.6), halo = pow(1.0 - d * 2.0, 1.2) * 0.35; float a = (core + halo) * vA * (1.0 - smoothstep(420.0, 900.0, vD)); gl_FragColor = vec4(mix(vC, vec3(1.0), core * 0.55), a); }`;
const COL = [[1.0, 0.70, 0.36], [1.0, 0.76, 0.42], [1.0, 0.80, 0.46], [1.0, 0.82, 0.55], [1.0, 0.66, 0.32], [1.0, 0.86, 0.62], [1.0, 0.74, 0.40], [0.82, 0.90, 1.0], [1.0, 0.70, 0.40], [1.0, 0.78, 0.50], [1.0, 0.80, 0.52], [1.0, 0.76, 0.46], [1.0, 0.62, 0.28], [0.2, 0.6, 1.0], [0.4, 0.8, 1.0]];
const SIZE = [5.0, 5.6, 6.8, 5.2, 5.0, 5.4, 5.6, 12, 3.2, 6.5, 2.6, 4.2, 7.5, 6, 5];

// ---- coloured night trails (M3.7): the three night-skiing runs are lit in organised sections of 30-60 m, each in one electric colour (blue, cyan, purple, magenta, and now and then red); some sections fade
// gradually into the next colour. The colour is baked into a light map (CPU, deterministic), the fixtures are instanced snow poles with an LED cap, the glow is one more Points object.
// M3.11: every skiable piste segment is lit (the two closed black chutes, Summit Face and Couloir, have no ground a ski can follow, and the Tubing Lane is not a ski run)
export const TRAIL_RUNS = ['meadow', 'eagle', 'eagleWest', 'eagleLower', 'forest', 'shoulder', 'panorama', 'pine', 'eastBowl', 'park', 'valley'];
export const TRAIL_PAL = { blue: [0.16, 0.40, 1.0], cyan: [0.04, 0.88, 1.0], purple: [0.55, 0.22, 1.0], magenta: [1.0, 0.14, 0.82], red: [1.0, 0.12, 0.18] };
const TRAIL_SEQ = ['blue', 'cyan', 'purple', 'magenta', 'cyan', 'blue', 'red', 'purple', 'cyan', 'magenta', 'blue', 'purple', 'magenta', 'cyan', 'blue'];
const trailPick = (k, i) => { const c = TRAIL_SEQ[i % TRAIL_SEQ.length]; return c === 'red' && k % 5 !== 4 ? 'magenta' : c; };      // the single red section is on the Forest Trail; elsewhere the sequence's red step is magenta
export function trailSections(len, k) { const out = []; let d = 0, i = [0, 4, 9][k % 3]; while (d < len - 0.5) { const L = Math.min(len - d, 30 + 22 * hash2(k + 3, i, 7)), a = trailPick(k, i), b = trailPick(k, i + 1); out.push({ d0: d, d1: d + L, a, b, fade: hash2(k + 5, i, 11) < 0.4 && a !== 'red' && b !== 'red' }); d += L; i++; } return out; }
// colour at a distance along the run (a flat section blends into its neighbours over 4 m, a fading section runs from its colour to the next one)
export function trailColour(secs, d, out) { let i = 0; while (i < secs.length - 1 && d >= secs[i].d1) i++; const sc = secs[i], A = TRAIL_PAL[sc.a], B = TRAIL_PAL[sc.b], t = clamp((d - sc.d0) / Math.max(1e-6, sc.d1 - sc.d0), 0, 1);
  if (sc.fade) { const u = smooth(0.15, 0.85, t); out[0] = A[0] + (B[0] - A[0]) * u; out[1] = A[1] + (B[1] - A[1]) * u; out[2] = A[2] + (B[2] - A[2]) * u; }
  else { let r = A[0], g = A[1], b = A[2]; const eb = smooth(0, 4, d - sc.d0), ee = smooth(0, 4, sc.d1 - d); if (eb < 1 && i > 0) { const P = secs[i - 1], pc = P.fade ? TRAIL_PAL[P.b] : TRAIL_PAL[P.a], w = 0.5 * (1 - eb); r += (pc[0] - r) * w; g += (pc[1] - g) * w; b += (pc[2] - b) * w; } if (ee < 1 && i < secs.length - 1) { const N = secs[i + 1], nc = TRAIL_PAL[N.a], w = 0.5 * (1 - ee); r += (nc[0] - r) * w; g += (nc[1] - g) * w; b += (nc[2] - b) * w; } out[0] = r; out[1] = g; out[2] = b; }
  return out; }

// light map rectangle (metres): the village, the base, the night-skiing runs and the lower lifts; the high mountain is outside on purpose
export const LMAP = { x0: -130, z0: -165, w: 256, d: 328, nx: 512, nz: 656 };      // 2 px per metre; x from -130 to 126, z from -165 (the Summit Shoulder) to 163 (the lake trail)

export function buildLights(C) {
  const { scene, T, B, LI, PR, E, L, W } = C, LT = { lv: new Float32Array(NKIND), dusk: 0, counts: {} }, Hs = T.Hs;
  const LV = { value: LT.lv }, COLU = { value: COL.map(c => new THREE.Vector3(...c)) }, UDAY = { value: 1 };
  // ---- windows: kind and switch-on threshold per window, classified by the building the window belongs to
  const wmesh = B.mesh && B.mesh.win, wins = [];                                                        // wins: { x, y, z, kind, thr }
  if (wmesh) { const g = wmesh.geometry, p = g.attributes.position, nv = p.count, aKind = new Float32Array(nv), aLit = new Float32Array(nv);
    const norm = (b, x, z) => { const dx = x - b.x, dz = z - b.z, cc = Math.cos(b.face), ss = Math.sin(b.face), lx = dx * cc - dz * ss, lz = dx * ss + dz * cc; return Math.max(Math.abs(lx) / (b.size.w / 2), Math.abs(lz) / (b.size.d / 2)); };
    for (let i = 0; i + 35 < nv; i += 36) { let x = 0, y = 0, z = 0; for (let k = 0; k < 36; k++) { x += p.getX(i + k); y += p.getY(i + k); z += p.getZ(i + k); } x /= 36; y /= 36; z /= 36;
      let bi = -1, bn = 1.25; B.list.forEach((b, j) => { const n = norm(b, x, z); if (n < bn) { bn = n; bi = j; } });
      const kind = bi >= 0 ? (ROLE_KIND[B.list[bi].role] ?? 0) : 0, thr = 0.04 + 0.9 * hash2(bi + 11, Math.round(x * 3), Math.round(z * 3 + y * 7)) ** (kind === 1 ? 1.5 : 1);
      for (let k = 0; k < 36; k++) { aKind[i + k] = kind; aLit[i + k] = thr; } wins.push({ x, y, z, kind, thr }); }
    g.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1)); g.setAttribute('aLit', new THREE.BufferAttribute(aLit, 1));
    const mat = B.mat.win;
    mat.onBeforeCompile = sh => { sh.uniforms.uLv = LV; sh.uniforms.uDayLit = UDAY;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; attribute float aLit; uniform float uLv[15]; varying float vOn; varying float vKind; varying float vTone;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOn = smoothstep(0.0, 0.1, uLv[int(aKind + 0.5)] - aLit); vKind = aKind; vTone = fract(aLit * 37.0);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDayLit; varying float vOn; varying float vKind; varying float vTone;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  { // after dusk an unlit window is dark glass; a lit one glows in the colour of its kind (chalet, hotel, café, shop, chapel, station) with a little variation per window
    vec3 tone = vKind < 0.5 ? vec3(1.0, 0.70, 0.38) : vKind < 1.5 ? vec3(1.0, 0.77, 0.44) : vKind < 2.5 ? vec3(1.0, 0.83, 0.50) * 1.15 : vKind < 3.5 ? vec3(1.0, 0.86, 0.58) : vKind < 4.5 ? vec3(1.0, 0.64, 0.32) * 0.85 : vec3(1.0, 0.88, 0.66);
    diffuseColor.rgb = mix(mix(vec3(0.04, 0.062, 0.105), diffuseColor.rgb, uDayLit), tone * (0.8 + 0.32 * vTone), vOn); }`);
    }; mat.needsUpdate = true; }
  // ---- sources of glow and of ground light
  const glow = { pos: [], kind: [], thr: [], size: [] }, pools = [];
  const addGlow = (x, y, z, kind, thr = 0, sz = 1) => { glow.pos.push(x, y, z); glow.kind.push(kind); glow.thr.push(thr); glow.size.push(SIZE[kind] * sz); };
  for (const w of wins) addGlow(w.x, w.y, w.z, w.kind, w.thr, 1);
  PR.lampPts.forEach((l, i) => { const k = l[3] || 'street', thr = 0.02 + 0.2 * hash2(i, 5, 17);                        // street lamps give a pool on the ground; the seasonal decorations (tree, stalls, camp fire) only glow
    if (k === 'street') { addGlow(l[0], l[1], l[2], KIND.street, thr, 1); pools.push({ x: l[0], z: l[2], r: 6.5, a: 0.6, ch: 0 }); } else addGlow(l[0], l[1], l[2], k === 'tree' ? KIND.tree : k === 'stall' ? KIND.stall : KIND.camp, thr, 1); });
  (PR.floodPts || []).forEach(f => { addGlow(f[0], f[1], f[2], KIND.flood, 0, 1); const rw = T.runs[f[3]] ? T.runs[f[3]].w : 16; pools.push({ x: f[4], z: f[5], r: 0.8 * rw + 7, a: 0.95, ch: 1, soft: true }); });      // the pool lies on the run itself (the mast stands beside it)
  // buildings: a lamp pool in front of every door; the stations get canopy lamps and a bigger pool
  for (const b of B.list) if (b.door && b.role === 'home') { const ox = Math.sin(b.face), oz = Math.cos(b.face); addGlow(b.door.x + ox * 0.5, Hs(b.door.x, b.door.z) + 2.3, b.door.z + oz * 0.5, KIND.lamp, 0, 1); }      // a porch lamp beside every chalet door (M3.7)
  for (const b of B.list) { if (!b.door || b.role === 'home') continue; const ox = Math.sin(b.face), oz = Math.cos(b.face), st = b.role === 'station', big = { hotel: 10, restaurant: 8.5, cafe: 7.5, chapel: 6.5, shop: 6.5, station: 12 }[b.role] || 6;
    if (b.terminal) { const tm = b.term; pools.push({ x: b.x + (tm.load.x - b.x) * 0.5, z: b.z + (tm.load.z - b.z) * 0.5, r: 13, a: 0.85, ch: 2 }); pools.push({ x: tm.exitPt.x, z: tm.exitPt.z, r: 7, a: 0.6, ch: 2 }); for (const l of b.lamps) addGlow(l.x, l.y, l.z, KIND.lamp, 0, 1); for (const q of [tm.operator, tm.load, tm.exitPt]) addGlow(q.x, Hs(q.x, q.z) + (q === tm.exitPt ? 3.2 : 2.6), q.z, KIND.lamp, 0, 1); continue; }      // M3.7: the open terminals light the loading area, the exit and the four canopy lamps
    pools.push({ x: b.door.x + ox * 2.4, z: b.door.z + oz * 2.4, r: big, a: st ? 0.85 : 0.8, ch: st ? 2 : 0 });
    if (st) { const cx = Math.cos(b.face), sx = Math.sin(b.face); for (const k of [-1, 1]) { const x = b.x + sx * (b.size.d / 2 + 0.4) + cx * k * b.size.w * 0.38, z = b.z + oz * (b.size.d / 2 + 0.4) - sx * k * b.size.w * 0.38; addGlow(x, Hs(x, z) + 4.1, z, KIND.lamp, 0, 1); } } }
  // café and restaurant interiors: a warm lamp glow above every third table seat (visible through the glass, hidden by the walls), on the café schedule
  for (const b of B.list) if (b.seats && b.role !== 'home') b.seats.forEach((sd, i) => { if (i % 3 === 0) addGlow(sd.x, sd.y + 1.45, sd.z, KIND.cafe, 0.05 + 0.25 * hash2(i, b.id || 3, 9), 1.5); });
  // lifts: boarding and unloading areas near each end (queue side and exit side), and tower markers on the lifts next to the village
  for (const [id, Lf] of Object.entries(LI.lifts)) { const near = id === 'gA' || id === 'meadowChair' || id === 'parkChair';
    for (const [P0, s] of [[Lf.A, -1], [Lf.B, 1]]) { pools.push({ x: P0[0] + Lf.ux * s * 9, z: P0[1] + Lf.uz * s * 9, r: 10, a: 0.42, ch: 2 }); }
    if (near) for (const p of Lf.pts) if (p.tower) { const x = Lf.A[0] + Lf.ux * p.s, z = Lf.A[1] + Lf.uz * p.s; addGlow(x, p.y + 0.5, z, KIND.tower, 0, 1); } }
  // ---- coloured night trails (M3.7): sections, instanced edge poles with an LED cap, glow points, and the colour light map over the same rectangle as the village map
  const TR = { runs: {}, poles: 0, glowN: 0, towerAccents: 0, stationAccents: 0 }, tglow = { pos: [], col: [], size: [], grp: [] }, col3 = [0, 0, 0];
  // where a trail pole may stand: not inside the groomed width of any piste (of any run, its own folded-back legs and the tubing lane included; the width varies along a run: r.hw(s)), not in a building
  // footprint (1.5 m margin), not within a lift terminal and not within 1.4 m of a tree
  const terms = B.list.filter(b => b.terminal).map(b => b.term), bls = B.list.filter(b => b.size && b.face !== undefined), allRuns = Object.values(T.runs), TC = 6, tgrid = new Map();
  for (const t of (C.W && C.W.treeSpots) || []) { const k = Math.floor(t.x / TC) + ',' + Math.floor(t.z / TC); (tgrid.get(k) || tgrid.set(k, []).get(k)).push(t); }
  const poleBlocked = (x, z) => { if (T.M.run[T.idx(Math.round((x - T.X0) / T.STEP), Math.round((z - T.Z0) / T.STEP))] > 0.5) return true; for (const r2 of allRuns) { const q = r2.path.nearest(x, z); if (q.d < (r2.hw ? r2.hw(q.s) : r2.w * 0.5) + 0.3) return true; } for (const t of terms) if (Math.hypot(x - t.cx, z - t.cz) < t.R + 1.2) return true;
    for (const b of bls) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > 900) continue; const c = Math.cos(b.face), sn = Math.sin(b.face), lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.abs(lx) < b.size.w / 2 + 1.5 && Math.abs(lz) < b.size.d / 2 + 1.5) return true; }
    const gx = Math.floor(x / TC), gz = Math.floor(z / TC); for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) { const l = tgrid.get((gx + i) + ',' + (gz + k)); if (l) for (const t of l) if ((t.x - x) ** 2 + (t.z - z) ** 2 < 1.4 * 1.4) return true; } return false; };
  const POLE = { step: 7, off: 0.9, h: 1.4 }, poleInst = [];      // a pole every 7 m on both edges of every night trail, 0.9 m beyond the groomed edge
  TRAIL_RUNS.forEach((id, k) => { const r = T.runs[id]; if (!r) return; const len = r.path.len, secs = trailSections(len, k); TR.runs[id] = { id, len, w: r.w, secs };
    for (let d = 4, j = 0; d < len - 3; d += POLE.step, j++) { const q = r.path.at(d), l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l; trailColour(secs, d, col3);
      for (const side of [-1, 1]) { let x = 0, z = 0, y = 0, ok = false; for (const [extra, along] of [[0, 0], [1.5, 0], [0, -2.5], [0, 2.5], [3, 0], [2, 2.5], [2, -2.5], [5, 0], [7.5, 0]]) { const o = (r.hw ? r.hw(d) : r.w * 0.5) + POLE.off + extra; x = q.x + nx * side * o + (q.dx / l) * along; z = q.z + nz * side * o + (q.dz / l) * along; y = Hs(x, z); if (!poleBlocked(x, z)) { ok = true; break; } } if (!ok) continue;      // never on another piste, inside a building or under a lift station (the runs meet near the park and at the lift bottoms): stand a little further out, else leave the spot
        poleInst.push([x, y, z, col3[0], col3[1], col3[2]]); tglow.pos.push(x, y + POLE.h + 0.12, z); tglow.col.push(col3[0], col3[1], col3[2]); tglow.size.push(3.8); tglow.grp.push(0); } } });
  // fill pass: walk every run every 2 m; where an edge position has no marker within 9 m (hairpins, junctions and the foot of a lift, where the regular poles had to move or were dropped) add one on the nearest free spot
  { const near = (x, z) => { let b = 1e9; for (const q of poleInst) { const d = (q[0] - x) ** 2 + (q[2] - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); }, inTerm = (x, z) => terms.some(t => Math.hypot(x - t.cx, z - t.cz) < t.R + 3); let added = 0;
    TRAIL_RUNS.forEach(id => { const r = T.runs[id], run = TR.runs[id]; if (!r || !run) return; const len = r.path.len;
      for (let d = 0; d <= len; d += 2) { const q = r.path.at(Math.min(d, len)), l = Math.hypot(q.dx, q.dz) || 1, tx = q.dx / l, tz = q.dz / l, nx = -tz, nz = tx;
        for (const side of [-1, 1]) { const o = (r.hw ? r.hw(Math.min(d, len)) : r.w * 0.5) + POLE.off, ex = q.x + nx * side * o, ez = q.z + nz * side * o; if (inTerm(ex, ez) || near(ex, ez) <= 9) continue;
          let best = null, bs = 1e9; for (const out of [0, 1.5, 3, 5, 7.5]) for (const al of [0, -3, 3, -6, 6]) { const x = ex + nx * side * out + tx * al, z = ez + nz * side * out + tz * al; if (poleBlocked(x, z)) continue; const sc = Math.hypot(x - ex, z - ez) + 0.5 * near(x, z) * -1 * 0; if (near(x, z) < 3.5) continue; if (sc < bs) { bs = sc; best = [x, z]; } }
          if (!best) continue; trailColour(run.secs, Math.min(d, len), col3); const y = Hs(best[0], best[1]); poleInst.push([best[0], y, best[1], col3[0], col3[1], col3[2]]); tglow.pos.push(best[0], y + POLE.h + 0.12, best[1]); tglow.col.push(col3[0], col3[1], col3[2]); tglow.size.push(3.8); tglow.grp.push(0); added++; } } });
    TR.filled = added; }
  TR.poles = poleInst.length;
  // lift towers of the night lifts and every terminal canopy carry coloured accents too (a ring of LED on the tower head, LED strips under the canopy edge)
  for (const [id, Lf] of Object.entries(LI.lifts)) { const night = id === 'parkChair' || id === 'meadowChair' || id === 'gA' || id === 'gB' || id === 'eagleChair', cols = Object.keys(TRAIL_PAL);
    if (night) for (const p of Lf.pts) if (p.tower) { const x = Lf.A[0] + Lf.ux * p.s, z = Lf.A[1] + Lf.uz * p.s, c = TRAIL_PAL[cols[Math.floor(p.s / 40 + (id.length)) % 4]]; tglow.pos.push(x, p.y + 0.6, z); tglow.col.push(c[0], c[1], c[2]); tglow.size.push(4.2); tglow.grp.push(1); TR.towerAccents++; } }
  for (const b of B.list) if (b.terminal) { const tm = b.term, c = TRAIL_PAL[['cyan', 'blue', 'purple', 'magenta'][(b.term.id.length + (b.term.end === 'top' ? 1 : 0)) % 4]];
    for (const l of b.lamps) { tglow.pos.push(l.x, l.y - 0.1, l.z); tglow.col.push(c[0], c[1], c[2]); tglow.size.push(5.4); tglow.grp.push(1); TR.stationAccents++; } }
  { const pg = new THREE.BoxGeometry(0.17, POLE.h, 0.17, 1, 4, 1).translate(0, POLE.h / 2, 0), pp = pg.attributes.position, cc = new Float32Array(pp.count * 3);
    for (let i = 0; i < pp.count; i++) { const y = pp.getY(i), cap = clamp((y - POLE.h * 0.72) / (POLE.h * 0.28), 0, 1), v = 0.1 + 0.9 * cap * cap; cc[i * 3] = v; cc[i * 3 + 1] = v; cc[i * 3 + 2] = v * (0.96 + 0.04 * cap); }
    pg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const pm = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), im = new THREE.InstancedMesh(pg, pm, Math.max(1, poleInst.length)), m4 = new THREE.Matrix4(), c3 = new THREE.Color();
    poleInst.forEach((q, i) => { m4.makeTranslation(q[0], q[1], q[2]); im.setMatrixAt(i, m4); c3.setRGB(q[3], q[4], q[5], THREE.LinearSRGBColorSpace); im.setColorAt(i, c3); }); im.count = poleInst.length; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.renderOrder = 2; scene.add(im); TR.poleMesh = im; TR.poleMat = pm; }
  { const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tglow.pos, 3)); tg.setAttribute('aCol', new THREE.Float32BufferAttribute(tglow.col, 3)); tg.setAttribute('aSize', new THREE.Float32BufferAttribute(tglow.size, 1)); tg.setAttribute('aGrp', new THREE.Float32BufferAttribute(tglow.grp, 1)); tg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const tu = { scale: { value: 700 }, uOp: { value: 0.9 }, uLvT: { value: 0 }, uLvA: { value: 0 }, uHalo: { value: 1 } };
    const tp = new THREE.Points(tg, new THREE.ShaderMaterial({ vertexShader: trailVS, fragmentShader: trailFS, uniforms: tu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); tp.frustumCulled = false; tp.renderOrder = 7; scene.add(tp); TR.glow = tp; TR.glowU = tu; TR.glowN = tglow.size.length; }
  // the colour light map (RGB = colour x strength): a faint ribbon along the piste, in the colour of the nearest section, plus a pool round every pole (so the light comes in pools, brighter at the edges, and follows the piste)
  { const NX = LMAP.nx, NZ = LMAP.nz, K = NX / LMAP.w, data = new Uint8Array(NX * NZ * 4), rib = new Float32Array(NX * NZ), pool = new Float32Array(NX * NZ), near = new Float32Array(NX * NZ).fill(1e9), col = new Float32Array(NX * NZ * 3), cc = [0, 0, 0]; for (let i = 3; i < data.length; i += 4) data[i] = 255;
    for (const id of TRAIL_RUNS) { const run = TR.runs[id]; if (!run) continue; const r = T.runs[id], R = run.w * 0.5 + 7.5;
      for (let d = 0; d <= run.len; d += 1.5) { const q = r.path.at(d); trailColour(run.secs, d, cc); const px = (q.x - LMAP.x0) * K, pz = (q.z - LMAP.z0) * K, rr = R * K, x0 = Math.max(0, Math.floor(px - rr)), x1 = Math.min(NX - 1, Math.ceil(px + rr)), z0 = Math.max(0, Math.floor(pz - rr)), z1 = Math.min(NZ - 1, Math.ceil(pz + rr));
        for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) { const dist = Math.hypot(xx + 0.5 - px, zz + 0.5 - pz) / K; if (dist >= R) continue; const o = zz * NX + xx; if (dist >= near[o]) continue; near[o] = dist; rib[o] = (1 - smooth(run.w * 0.3, R, dist)) * 0.42; col[o * 3] = cc[0]; col[o * 3 + 1] = cc[1]; col[o * 3 + 2] = cc[2]; } } }
    const PR2 = 8.5; for (const q of poleInst) { const px = (q[0] - LMAP.x0) * K, pz = (q[2] - LMAP.z0) * K, rr = PR2 * K, x0 = Math.max(0, Math.floor(px - rr)), x1 = Math.min(NX - 1, Math.ceil(px + rr)), z0 = Math.max(0, Math.floor(pz - rr)), z1 = Math.min(NZ - 1, Math.ceil(pz + rr));
      for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) { const dist = Math.hypot(xx + 0.5 - px, zz + 0.5 - pz) / K; if (dist >= PR2) continue; const f = 1 - dist / PR2; pool[zz * NX + xx] += f * f * 0.42; } }
    for (let o = 0; o < NX * NZ; o++) { if (near[o] > 1e8) continue; const v = Math.min(1, rib[o] + pool[o]), e = o * 4; data[e] = Math.min(255, col[o * 3] * v * 255); data[e + 1] = Math.min(255, col[o * 3 + 1] * v * 255); data[e + 2] = Math.min(255, col[o * 3 + 2] * v * 255); }
    const tex = new THREE.DataTexture(data, NX, NZ, THREE.RGBAFormat); tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
    const U2 = T.mat && T.mat.userData.U; if (U2) { U2.uTrailMap.value = tex; LT.UT = U2; } TR.map = data; TR.mapW = NX; TR.mapH = NZ; }
  LT.trail = TR; TR.pal = TRAIL_PAL; LT.KIND = KIND; LT.trailColour = trailColour;
  const nP = glow.pos.length / 3, gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glow.pos, 3)); gg.setAttribute('aKind', new THREE.Float32BufferAttribute(glow.kind, 1)); gg.setAttribute('aThr', new THREE.Float32BufferAttribute(glow.thr, 1)); gg.setAttribute('aSize', new THREE.Float32BufferAttribute(glow.size, 1)); gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const gu = { scale: { value: 700 }, uOp: { value: 0.8 }, uLv: LV, uCol: COLU };
  const pts = new THREE.Points(gg, new THREE.ShaderMaterial({ vertexShader: glowVS, fragmentShader: glowFS, uniforms: gu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts); LT.glow = pts;
  // ---- the baked light map (one 512x512 texture over LMAP): additive radial pools per channel, drawn once
  { const NX = LMAP.nx, NZ = LMAP.nz, c = document.createElement('canvas'); c.width = NX; c.height = NZ; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, NX, NZ); g.globalCompositeOperation = 'lighter'; const K = NX / LMAP.w;
    for (const s of pools) { const px = (s.x - LMAP.x0) * K, py = (s.z - LMAP.z0) * K, r = s.r * K; if (px < -r || py < -r || px > NX + r || py > NZ + r) continue; const col = s.ch === 0 ? '255,0,0' : s.ch === 1 ? '0,255,0' : '0,0,255', gr = g.createRadialGradient(px, py, 0, px, py, r);
      if (s.soft) { gr.addColorStop(0, `rgba(${col},${s.a})`); gr.addColorStop(0.4, `rgba(${col},${s.a * 0.62})`); gr.addColorStop(0.72, `rgba(${col},${s.a * 0.26})`); gr.addColorStop(1, `rgba(${col},0)`); } else { gr.addColorStop(0, `rgba(${col},${s.a})`); gr.addColorStop(0.3, `rgba(${col},${s.a * 0.5})`); gr.addColorStop(0.65, `rgba(${col},${s.a * 0.14})`); gr.addColorStop(1, `rgba(${col},0)`); } g.fillStyle = gr; g.fillRect(px - r, py - r, 2 * r, 2 * r); }
    const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
    const U = T.mat && T.mat.userData.U; if (U) { U.uLightMap.value = tex; U.uLightRect.value.set(LMAP.x0, LMAP.z0, 1 / LMAP.w, 1 / LMAP.d); LT.U = U; } LT.lightMap = c; LT.rect = LMAP; }
  LT.pools = pools; LT.counts = { trailPoles: TR.poles, trailGlow: TR.glowN, windows: wins.length, glow: nP, pools: pools.length, floodMasts: (PR.floodPts || []).length, towers: glow.kind.filter(k => k === KIND.tower).length };
  // ---- per frame: the schedule from the world clock, then the few uniforms and colours that show it
  const cabinC = new THREE.Color(), cLamp0 = new THREE.Color(0xcfd8de), cLamp1 = new THREE.Color(0xffd08a), cFlood1 = new THREE.Color(0xf2f7ff), tmp = {};
  LT.update = (dt, time) => {
    const gray = clamp(E.cloud * 0.75 + E.fog * 0.3 + E.precip * 0.3, 0, 1); schedule({ hour: E.hour, e: E.sunE, season: E.season, gray }, LT); LT.dusk = LT.dusk;
    gu.uOp.value = 0.8 * (E.precip > 0.6 ? 0.7 : 1); UDAY.value = 1 - clamp(LT.dusk * 1.6, 0, 1);
    if (LT.U) LT.U.uLvl.value.set(LT.lv[KIND.street], LT.lv[KIND.flood], LT.lv[KIND.lamp]);
    { const fogK = clamp(E.fog * 0.6 + E.precip * 0.25, 0, 1), lvT = LT.lv[KIND.trail], lvA = LT.lv[KIND.accent];      // fog and falling snow dim the pools a little and widen the halo round each LED
      if (LT.UT) LT.UT.uLvlT.value = lvT * (1 - 0.22 * fogK);
      if (TR.glowU) { TR.glowU.uLvT.value = lvT; TR.glowU.uLvA.value = lvA; TR.glowU.uOp.value = 0.42 * (E.precip > 0.6 ? 0.85 : 1); TR.glowU.uHalo.value = 1 + 0.7 * fogK; }
      if (TR.poleMat) TR.poleMat.color.setScalar(0.55 + 0.95 * lvT);
      if (TR.poleMesh) TR.poleMesh.visible = E.season === 'winter'; }      // the posts belong to the winter night-skiing season: no dark posts along the summer pistes
    if (PR.lampMat) PR.lampMat.color.copy(cLamp0).lerp(cLamp1, LT.lv[KIND.street]);
    if (PR.floodMat) PR.floodMat.color.copy(cLamp0).multiplyScalar(0.55).lerp(cFlood1, LT.lv[KIND.flood]);
    const cab = LT.lv[KIND.lamp]; for (const Lf of Object.values(LI.lifts)) if (Lf.glass) Lf.glass.material.emissive.setRGB(1.0, 0.74, 0.4).multiplyScalar(0.95 * cab);
  };
  return LT;
}
