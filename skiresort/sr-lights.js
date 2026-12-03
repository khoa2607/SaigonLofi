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
export const KIND = { home: 0, hotel: 1, cafe: 2, shop: 3, chapel: 4, station: 5, street: 6, flood: 7, tower: 8, lamp: 9, tree: 10, stall: 11, camp: 12 };      // tree, stall and camp: seasonal decorations
export const NKIND = 13;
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
  lv[KIND.tree] = c.season === 'winter' ? lv[KIND.street] : 0; lv[KIND.stall] = c.season === 'winter' || c.season === 'fall' ? lv[KIND.street] : 0; lv[KIND.camp] = c.season === 'spring' ? 0 : lv[KIND.street]; out.dusk = eff; return out;
}

const glowVS = `attribute float aKind; attribute float aThr; attribute float aSize; uniform float uLv[13]; uniform vec3 uCol[13]; uniform float scale, uOp; varying vec3 vC; varying float vA; varying float vD;
void main(){ int k = int(aKind + 0.5); float lv = uLv[k]; float on = smoothstep(0.0, 0.1, lv - aThr); vC = uCol[k]; vA = on * uOp * (0.55 + 0.45 * lv);
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vD = -mv.z; gl_PointSize = clamp(aSize * scale / max(1.0, -mv.z), 1.0, 64.0); }`;
const glowFS = `varying vec3 vC; varying float vA; varying float vD; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); if (d > .5) discard; float a = pow(1.0 - d * 2.0, 1.6) * vA * (1.0 - smoothstep(180.0, 520.0, vD)); gl_FragColor = vec4(vC, a); }`;
const COL = [[1.0, 0.70, 0.36], [1.0, 0.76, 0.42], [1.0, 0.80, 0.46], [1.0, 0.82, 0.55], [1.0, 0.66, 0.32], [1.0, 0.86, 0.62], [1.0, 0.74, 0.40], [0.82, 0.90, 1.0], [1.0, 0.70, 0.40], [1.0, 0.78, 0.50], [1.0, 0.80, 0.52], [1.0, 0.76, 0.46], [1.0, 0.62, 0.28]];
const SIZE = [5.0, 5.6, 6.8, 5.2, 5.0, 5.4, 5.6, 12, 3.2, 6.5, 2.6, 4.2, 7.5];

// light map rectangle (metres): the village, the base, the night-skiing runs and the lower lifts; the high mountain is outside on purpose
export const LMAP = { x0: -130, z0: -125, w: 256, d: 288, nx: 512, nz: 576 };      // 2 px per metre; x from -130 to 126, z from -125 (the Park Chair's East Bowl) to 163 (the lake trail)

export function buildLights(C) {
  const { scene, T, B, LI, PR, E, L } = C, LT = { lv: new Float32Array(NKIND), dusk: 0, counts: {} }, Hs = T.Hs;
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
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; attribute float aLit; uniform float uLv[13]; varying float vOn; varying float vKind; varying float vTone;')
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
  for (const b of B.list) { if (!b.door || b.role === 'home') continue; const ox = Math.sin(b.face), oz = Math.cos(b.face), st = b.role === 'station', big = { hotel: 10, restaurant: 8.5, cafe: 7.5, chapel: 6.5, shop: 6.5, station: 12 }[b.role] || 6;
    pools.push({ x: b.door.x + ox * 2.4, z: b.door.z + oz * 2.4, r: big, a: st ? 0.85 : 0.8, ch: st ? 2 : 0 });
    if (st) { const cx = Math.cos(b.face), sx = Math.sin(b.face); for (const k of [-1, 1]) { const x = b.x + sx * (b.size.d / 2 + 0.4) + cx * k * b.size.w * 0.38, z = b.z + oz * (b.size.d / 2 + 0.4) - sx * k * b.size.w * 0.38; addGlow(x, Hs(x, z) + 4.1, z, KIND.lamp, 0, 1); } } }
  // café and restaurant interiors: a warm lamp glow above every third table seat (visible through the glass, hidden by the walls), on the café schedule
  for (const b of B.list) if (b.seats && b.role !== 'home') b.seats.forEach((sd, i) => { if (i % 3 === 0) addGlow(sd.x, sd.y + 1.45, sd.z, KIND.cafe, 0.05 + 0.25 * hash2(i, b.id || 3, 9), 1.5); });
  // lifts: boarding and unloading areas near each end (queue side and exit side), and tower markers on the lifts next to the village
  for (const [id, Lf] of Object.entries(LI.lifts)) { const near = id === 'gA' || id === 'meadowChair' || id === 'parkChair';
    for (const [P0, s] of [[Lf.A, -1], [Lf.B, 1]]) { pools.push({ x: P0[0] + Lf.ux * s * 9, z: P0[1] + Lf.uz * s * 9, r: 10, a: 0.42, ch: 2 }); }
    if (near) for (const p of Lf.pts) if (p.tower) { const x = Lf.A[0] + Lf.ux * p.s, z = Lf.A[1] + Lf.uz * p.s; addGlow(x, p.y + 0.5, z, KIND.tower, 0, 1); } }
  const nP = glow.pos.length / 3, gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glow.pos, 3)); gg.setAttribute('aKind', new THREE.Float32BufferAttribute(glow.kind, 1)); gg.setAttribute('aThr', new THREE.Float32BufferAttribute(glow.thr, 1)); gg.setAttribute('aSize', new THREE.Float32BufferAttribute(glow.size, 1)); gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const gu = { scale: { value: 700 }, uOp: { value: 0.8 }, uLv: LV, uCol: COLU };
  const pts = new THREE.Points(gg, new THREE.ShaderMaterial({ vertexShader: glowVS, fragmentShader: glowFS, uniforms: gu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts); LT.glow = pts;
  // ---- the baked light map (one 512x512 texture over LMAP): additive radial pools per channel, drawn once
  { const NX = LMAP.nx, NZ = LMAP.nz, c = document.createElement('canvas'); c.width = NX; c.height = NZ; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, NX, NZ); g.globalCompositeOperation = 'lighter'; const K = NX / LMAP.w;
    for (const s of pools) { const px = (s.x - LMAP.x0) * K, py = (s.z - LMAP.z0) * K, r = s.r * K; if (px < -r || py < -r || px > NX + r || py > NZ + r) continue; const col = s.ch === 0 ? '255,0,0' : s.ch === 1 ? '0,255,0' : '0,0,255', gr = g.createRadialGradient(px, py, 0, px, py, r);
      if (s.soft) { gr.addColorStop(0, `rgba(${col},${s.a})`); gr.addColorStop(0.4, `rgba(${col},${s.a * 0.62})`); gr.addColorStop(0.72, `rgba(${col},${s.a * 0.26})`); gr.addColorStop(1, `rgba(${col},0)`); } else { gr.addColorStop(0, `rgba(${col},${s.a})`); gr.addColorStop(0.3, `rgba(${col},${s.a * 0.5})`); gr.addColorStop(0.65, `rgba(${col},${s.a * 0.14})`); gr.addColorStop(1, `rgba(${col},0)`); } g.fillStyle = gr; g.fillRect(px - r, py - r, 2 * r, 2 * r); }
    const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
    const U = T.mat && T.mat.userData.U; if (U) { U.uLightMap.value = tex; U.uLightRect.value.set(LMAP.x0, LMAP.z0, 1 / LMAP.w, 1 / LMAP.d); LT.U = U; } LT.lightMap = c; LT.rect = LMAP; }
  LT.pools = pools; LT.counts = { windows: wins.length, glow: nP, pools: pools.length, floodMasts: (PR.floodPts || []).length, towers: glow.kind.filter(k => k === KIND.tower).length };
  // ---- per frame: the schedule from the world clock, then the few uniforms and colours that show it
  const cabinC = new THREE.Color(), cLamp0 = new THREE.Color(0xcfd8de), cLamp1 = new THREE.Color(0xffd08a), cFlood1 = new THREE.Color(0xf2f7ff), tmp = {};
  LT.update = (dt, time) => {
    const gray = clamp(E.cloud * 0.75 + E.fog * 0.3 + E.precip * 0.3, 0, 1); schedule({ hour: E.hour, e: E.sunE, season: E.season, gray }, LT); LT.dusk = LT.dusk;
    gu.uOp.value = 0.8 * (E.precip > 0.6 ? 0.7 : 1); UDAY.value = 1 - clamp(LT.dusk * 1.6, 0, 1);
    if (LT.U) LT.U.uLvl.value.set(LT.lv[KIND.street], LT.lv[KIND.flood], LT.lv[KIND.lamp]);
    if (PR.lampMat) PR.lampMat.color.copy(cLamp0).lerp(cLamp1, LT.lv[KIND.street]);
    if (PR.floodMat) PR.floodMat.color.copy(cLamp0).multiplyScalar(0.55).lerp(cFlood1, LT.lv[KIND.flood]);
    const cab = LT.lv[KIND.lamp]; for (const Lf of Object.values(LI.lifts)) if (Lf.glass) Lf.glass.material.emissive.setRGB(1.0, 0.74, 0.4).multiplyScalar(0.95 * cab);
  };
  return LT;
}
