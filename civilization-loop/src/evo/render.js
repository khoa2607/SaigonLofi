// Isometric pixel-art renderer of the living world (E2). READ-ONLY: it draws the simulation state and the representative wildlife; it never changes either.
// Terrain, water, mountains and trees reuse the existing sprite functions (../art.js, ../gfx.js). Pipeline per frame:
//   sky + distant ranges -> baked ground (rebuilt only when seasons/moisture change the ground colours) -> animated water -> depth-ordered plants and animals
//   -> weather (rain, snow) -> day/night grade -> upscale with nearest-neighbour.
import { N, G } from '../world.js';
import * as A from '../art.js';
import { HW, HH, TH, mix, hex, mul, canvas as mkCanvas } from '../gfx.js';
import { hash2, vnoise } from '../rng.js';
import { clamp } from './rng.js';
import { NC, CN, CS, TC } from './habitat.js';
import { NG, GI } from './species.js';
import { monthOf, seasonOf } from './clock.js';
import { shrubSprite, reedSprite, tuftSprite, flowerSprite, carcassSprite, creatureSprite, ripple } from './art.js';
import { createAgents, updateAgents } from './agents.js';
import { createCivLayer } from '../civ/civ-render.js';

const DAY_LEN = 160;   // real seconds per day (visual only; the simulation steps in months)
const KF = [[0, 0x3a4680], [0.2, 0x4e5a92], [0.255, 0xf0a888], [0.31, 0xffe6cc], [0.42, 0xffffff], [0.68, 0xfff4dc], [0.75, 0xffb888], [0.81, 0x8a6a9a], [0.88, 0x3e4a84], [1, 0x3a4680]];
const SKY = [[0, 0x0c1430, 0x26305a], [0.2, 0x1a2450, 0x4a4a80], [0.26, 0x5a78b8, 0xf0b090], [0.32, 0x5aa0e0, 0xbfe4f8], [0.5, 0x4a98e4, 0xc8ecfc], [0.7, 0x5a9ade, 0xf8e0b8], [0.77, 0x4a5a9a, 0xf09868], [0.83, 0x262a5a, 0x7a5a8a], [0.9, 0x0e1638, 0x2a3060], [1, 0x0c1430, 0x26305a]];
const kfLerp = (K, t, k) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++; const a = K[i], b = K[i + 1]; return mix(a[k], b[k], (t - a[0]) / (b[0] - a[0])); };
const lumC = c => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
const BX0 = N * HW + 8, BY0 = 120, LEVELS = [0.5, 1, 2, 3, 4, 6];
const idx = (x, y) => y * N + x, inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const wpos = (tx, ty, z = 0) => [(tx - ty) * HW, (tx + ty) * HH - z];

export function createRenderer(canvas, S) {
  const g = canvas.getContext('2d'), view = mkCanvas(8, 8), vg = view.getContext('2d'), H = S.H, W = H.W, E = S.eco;
  const R = { cam: { x: 0, y: 0 }, lvl: 2, rs: 2, lw: 0, lh: 0, dayOffset: 0.38, dayT: 0.4, night: 0, bake: null, bakeSig: '', bakeAt: -9, ops: null, opsSig: '', rain: 0, flakes: 0, agents: createAgents(S), drawn: 0, opsDrawn: 0 };
  const cache = new Map(), cached = (k, f) => { let v = cache.get(k); if (!v) { v = f(); cache.set(k, v); } return v; };
  const flipCache = new WeakMap(), flipped = c => { let f = flipCache.get(c); if (!f) { f = mkCanvas(c.width, c.height); const k = f.getContext('2d'); k.translate(c.width, 0); k.scale(-1, 1); k.drawImage(c, 0, 0); flipCache.set(c, f); } return f; };
  const SX = wx => Math.round(wx - R.cam.x + R.lw / 2), SY = wy => Math.round(wy - R.cam.y + R.lh / 2);

  // ---------------------------------------------------------------- camera
  R.resize = () => { canvas.width = Math.max(1, canvas.clientWidth | 0); canvas.height = Math.max(1, canvas.clientHeight | 0); R.rs = LEVELS[R.lvl]; R.lw = Math.ceil(canvas.width / R.rs) + 2; R.lh = Math.ceil(canvas.height / R.rs) + 2; view.width = R.lw; view.height = R.lh; vg.imageSmoothingEnabled = false; };
  R.centerOn = (tx, ty, lift = 0) => { R.cam.x = (tx - ty) * HW; R.cam.y = (tx + ty + 1) * HH - lift; };
  R.zoom = (dir, mx, my) => {
    const nl = clamp(R.lvl + (dir > 0 ? 1 : -1), 0, LEVELS.length - 1); if (nl === R.lvl) return; mx = mx ?? canvas.width / 2; my = my ?? canvas.height / 2;
    const wx = R.cam.x + (mx - canvas.width / 2) / R.rs, wy = R.cam.y + (my - canvas.height / 2) / R.rs; R.lvl = nl; R.resize(); R.cam.x = wx - (mx - canvas.width / 2) / R.rs; R.cam.y = wy - (my - canvas.height / 2) / R.rs;
  };
  R.pan = (dx, dy) => { R.cam.x = clamp(R.cam.x - dx / R.rs, -N * HW, N * HW); R.cam.y = clamp(R.cam.y - dy / R.rs, -200, N * TH + 60); };
  R.setLevel = l => { R.lvl = clamp(l, 0, LEVELS.length - 1); R.resize(); };
  R.home = () => { R.lvl = canvas.width >= 1100 ? 2 : 1; R.resize(); if (S.civ) { R.lvl = canvas.width >= 1100 ? 3 : 2; R.resize(); R.centerOn(S.civ.anchor.x, S.civ.anchor.y, 22); } else R.centerOn(40, 33, 10); };
  R.overview = () => { R.lvl = canvas.width >= 1900 ? 1 : 0; R.resize(); R.centerOn(40, 34, 20); };
  R.getView = () => ({ cam: { x: R.cam.x, y: R.cam.y }, lvl: R.lvl, dayT: R.dayT });
  R.setView = v => { if (!v) return R.home(); if (typeof v.lvl === 'number') R.lvl = clamp(v.lvl | 0, 0, LEVELS.length - 1); R.resize(); if (v.cam) { R.cam.x = v.cam.x; R.cam.y = v.cam.y; } else R.home(); if (typeof v.dayT === 'number') R.setDayT(v.dayT); };
  R.setDayT = d => { R.pendingDayT = ((d % 1) + 1) % 1; };
  R.toTile = (px, py) => { const X = R.cam.x + (px - canvas.width / 2) / R.rs, Y = R.cam.y + (py - canvas.height / 2) / R.rs; return [(X / HW + Y / HH) / 2, (Y / HH - X / HW) / 2]; };

  // ---------------------------------------------------------------- ground colour state (season, moisture, snow) of each cell
  const palOf = c => { const t = S.t, season = seasonOf(t), T = S.clim.T[c], M = S.clim.M[c], snow = S.clim.Snow[c]; let p = season; if (season === 3 && snow < 0.3 && T > 1) p = 2; if (p < 3 && T < -1 && snow > 0.6) p = 3; if (p < 3 && M < 0.38) p = 2; else if (p === 1 && M > 0.82) p = 0; return p; };
  const groundSig = () => { let s = seasonOf(S.t) + ':'; for (let c = 0; c < NC; c++) s += palOf(c); return s; };

  // ---------------------------------------------------------------- the ground bake
  function bakeGround() {
    const season = seasonOf(S.t); if (!R.bake) R.bake = mkCanvas(BX0 * 2, N * TH + BY0 + 60);
    const bk = R.bake.getContext('2d'); bk.imageSmoothingEnabled = false; bk.clearRect(0, 0, R.bake.width, R.bake.height);
    const L = [BX0 - N * HW, BY0 + N * HH], Bm = [BX0, BY0 + N * TH], Rr = [BX0 + N * HW, BY0 + N * HH], dep = 26;   // the diorama slab under the two front edges
    for (const [a, b, c1, c2] of [[L, Bm, 0x6a4a32, 0x4a3426], [Bm, Rr, 0x553a28, 0x3a2a1e]]) { const gr = bk.createLinearGradient(0, a[1], 0, a[1] + dep + 40); gr.addColorStop(0, hex(c1)); gr.addColorStop(1, hex(c2)); bk.fillStyle = gr; bk.beginPath(); bk.moveTo(a[0], a[1]); bk.lineTo(b[0], b[1]); bk.lineTo(b[0], b[1] + dep); bk.lineTo(a[0], a[1] + dep); bk.closePath(); bk.fill(); bk.strokeStyle = 'rgba(0,0,0,0.18)'; for (let k = 6; k < dep; k += 7) { bk.beginPath(); bk.moveTo(a[0], a[1] + k); bk.lineTo(b[0], b[1] + k); bk.stroke(); } }
    for (let d = 0; d <= 2 * N - 2; d++) for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
      const y = d - x, t = idx(x, y), bx = (x - y) * HW + BX0, by = (x + y) * HH + BY0, v = Math.floor(hash2(x, y, 1) * 4), cls = H.cls[t], c = ((y / CS) | 0) * CN + ((x / CS) | 0);
      const mask = pred => (pred(x + 1, y) ? 1 : 0) | (pred(x, y + 1) ? 2 : 0) | (pred(x - 1, y) ? 4 : 0) | (pred(x, y - 1) ? 8 : 0);
      if (cls === TC.MOUNT) {
        const h = W.height[t], mv = Math.floor(hash2(x, y, 3) * 7), stream = W.stream[t], lower = (a, b) => inb(a, b) && (W.ground[idx(a, b)] !== G.MOUNT || W.height[idx(a, b)] < h);
        const falls = stream ? ((lower(x, y + 1) && (W.stream[idx(x, Math.min(N - 1, y + 1))] || W.ground[idx(x, Math.min(N - 1, y + 1))] === G.WATER) ? 1 : 0)) : 0, cave = x === W.cave.x && y === W.cave.y;
        const spr = cached(`mt${h}.${mv}.${season}.${stream}.${falls}.${cave ? 1 : 0}`, () => A.mountainSprite(h, mv, season, stream ? 'stream' : 'rock', { falls, cave, fire: false }));
        bk.drawImage(spr.c, bx - spr.ox, by - spr.oy);
        if (!stream && !cave && h <= 15 && hash2(x, y, 9) > 0.45) { const lv = 1 + Math.floor(hash2(x, y, 10) * 3), k = h <= 6 && hash2(x, y, 12) > 0.6 ? 'broad' : 'conifer', ts = cached(`mtt${k}.${lv}.${season}.${x % 3}`, () => A.treeSprite(lv, k, x % 3, season)); bk.drawImage(ts, bx - A.TREE_AX + Math.round((hash2(x, y, 11) - 0.5) * 6), by + HH - h * A.LV - A.TREE_AY + 2); }
        continue;
      }
      let key, make;
      if (cls === TC.SEA) { const m = mask((a, b) => !inb(a, b) || W.ground[idx(a, b)] === G.WATER || W.ground[idx(a, b)] === G.MOUNT) ^ 15, dp = clamp(Math.floor((y - W.coastY[x]) / 3), 0, 3); key = `s${m}.${dp}.${v}.${season}`; make = () => A.groundTile('sea', v, season, { mask: m, frame: 0, depth: dp }); }
      else if (cls === TC.FRESH) { const m = mask((a, b) => !inb(a, b) || W.ground[idx(a, b)] === G.WATER || W.ground[idx(a, b)] === G.MOUNT) ^ 15; key = `w${m}.${season}`; make = () => A.groundTile('water', 0, season, { mask: m, frame: 0 }); }
      else if (cls === TC.BEACH) { const m = mask((a, b) => inb(a, b) && W.sea[idx(a, b)] > 0); key = `be${m}.${v}.${season}`; make = () => A.groundTile('beach', v, season, { mask: m }); }
      else if (W.ground[t] === G.ROCK) { key = `r${v}.${season}`; make = () => A.groundTile('rock', v, season); }
      else { const p = palOf(c), marsh = W.waterDist[t] <= 1 && S.clim.M[c] > 0.7; key = marsh ? `m${v}.${p}` : `g${v}.${p}`; make = () => A.groundTile(marsh ? 'mud' : 'grass', v, p); }
      bk.drawImage(cached('gt' + key, make), bx - HW, by - A.TOP);
    }
  }

  // ---------------------------------------------------------------- plants (trees, shrubs, reeds, grass tufts, flowers) from the ecology state
  const cov = (g, c) => { const k = S.eco.X.K[g][c]; return k > 1e-6 ? Math.min(1, E.P[g][c] / (0.55 * k)) : 0; };
  function vegSig() { let s = seasonOf(S.t) + ':'; for (let c = 0; c < NC; c++) s += Math.round(cov(GI.tree, c) * 6) + '' + Math.round(cov(GI.shrub, c) * 5) + Math.round(cov(GI.reed, c) * 4) + Math.round(cov(GI.grass, c) * 5) + (S.clim.M[c] < 0.4 ? 'd' : '.'); return s; }
  function buildOps() {
    const season = seasonOf(S.t), ops = new Array(N * N); const add = (t, o) => { (ops[t] || (ops[t] = [])).push(o); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = idx(x, y), cls = H.cls[t]; if (cls === TC.SEA || cls === TC.FRESH) continue;
      const c = ((y / CS) | 0) * CN + ((x / CS) | 0), [wx, wy] = wpos(x + 0.5, y + 0.5), dry = S.clim.M[c] < 0.4, h1 = hash2(x, y, 21), h2 = hash2(x, y, 22), h3 = hash2(x, y, 23), v = Math.floor(h3 * 4);
      if (cls === TC.MOUNT) { if (W.height[t] <= 8 && h1 > 0.7) add(t, { c: tuftSprite(v, season, dry), wx: wx - 3, wy: wy - 4 }); continue; }
      if (W.ground[t] === G.ROCK) { const vv = Math.floor(h3 * 4), spr = cached(`bo${vv}.${season}`, () => A.boulderSprite(vv, season)); add(t, { c: spr.c, wx: wx - spr.ox, wy: wy - HH - spr.oy }); continue; }
      const tc = cov(GI.tree, c), r = E.P[GI.tree][c] / Math.max(1e-9, S.eco.X.K[GI.tree][c]), pT = H.pot[GI.tree][t] < 0.3 ? 0 : clamp(tc * H.pot[GI.tree][t] * 0.30, 0, 0.34);
      if (h1 < pT && cls !== TC.BEACH) {
        let lv = r > 0.5 ? 3 : r > 0.28 ? 2 : 1; lv = clamp(lv + (h2 > 0.82 ? 1 : h2 < 0.15 ? -1 : 0), 1, 3);
        const kind = (H.C.meanH[c] > 3 || W.height[idx(x, Math.max(0, y - 2))] > 4) ? 'conifer' : W.seaDist[t] <= 4 && h2 > 0.6 ? 'palm' : hash2(x, y, 24) > 0.985 ? 'blossom' : 'broad', tv = x % 3;
        const spr = cached(`t${kind}.${lv}.${season}.${tv}`, () => A.treeSprite(lv, kind, tv, season)); add(t, { c: spr, wx: wx - A.TREE_AX + Math.round((hash2(x, y, 13) - 0.5) * 6), wy: wy - A.TREE_AY + 2 + Math.round((hash2(x, y, 14) - 0.5) * 3) }); continue;
      }
      const sc = cov(GI.shrub, c), pS = clamp(sc * H.pot[GI.shrub][t] * 0.5, 0, 0.6);
      if (h2 < pS) { const spr = shrubSprite(v, season, dry); add(t, { c: spr, wx: wx - 6, wy: wy - 8 }); continue; }
      if (H.pot[GI.reed][t] > 0.3 && hash2(x, y, 25) < cov(GI.reed, c) * H.pot[GI.reed][t] * 0.7) { const spr = reedSprite(v, season); add(t, { c: spr, wx: wx - 5, wy: wy - 13 }); continue; }
      const gc = cov(GI.grass, c);
      if (h1 > 0.55 && hash2(x, y, 26) < gc * 0.45) { if (h3 < 0.18 && season < 3 && !dry) add(t, { c: flowerSprite(v), wx: wx - 2, wy: wy - 4 }); else add(t, { c: tuftSprite(v, season, dry), wx: wx - 3 + Math.round((h2 - 0.5) * 8), wy: wy - 4 + Math.round((h1 - 0.5) * 3) }); }
    }
    R.ops = ops;
  }

  // ---------------------------------------------------------------- sky, ranges
  const ranges = []; for (let L = 0; L < 3; L++) { const pts = []; for (let x = -3400; x <= 3400; x += 16) { const h = (L === 0 ? 150 : L === 1 ? 105 : 60) * (0.45 + 0.55 * vnoise(x / (L === 0 ? 260 : 170) + L * 11, L, 3)) + 18 * vnoise(x / 40, L + 5, 4); pts.push([x, -h]); } ranges.push(pts); }
  function drawSky() {
    const lw = R.lw, lh = R.lh, top = kfLerp(SKY, R.dayT, 1), hor = kfLerp(SKY, R.dayT, 2), gr = vg.createLinearGradient(0, 0, 0, lh); gr.addColorStop(0, hex(top)); gr.addColorStop(0.75, hex(hor)); gr.addColorStop(1, hex(hor)); vg.fillStyle = gr; vg.fillRect(0, 0, lw, lh);
    if (R.night > 0.4) { vg.fillStyle = `rgba(255,255,255,${(R.night - 0.4) * 1.2})`; for (let i = 0; i < 70; i++) vg.fillRect((hash2(i, 1, 7) * lw) | 0, (hash2(i, 2, 7) * lh * 0.5) | 0, 1, 1); }
    const t = R.dayT, sunK = (t - 0.22) / 0.58, horizonY = SY(0) + 30;
    if (sunK > -0.05 && sunK < 1.05) { const sx = lw * (0.85 - 0.7 * sunK), sy = horizonY - Math.sin(clamp(sunK, 0, 1) * Math.PI) * Math.min(220, horizonY * 0.8) - 10, low = 1 - Math.sin(clamp(sunK, 0, 1) * Math.PI); const halo = vg.createRadialGradient(sx, sy, 2, sx, sy, 60 + low * 50); halo.addColorStop(0, `rgba(255,${(230 - low * 90) | 0},${(160 - low * 90) | 0},0.55)`); halo.addColorStop(1, 'rgba(255,180,120,0)'); vg.fillStyle = halo; vg.fillRect(sx - 120, sy - 120, 240, 240); vg.fillStyle = low > 0.6 ? '#ffb070' : '#fff2c8'; vg.beginPath(); vg.arc(Math.round(sx), Math.round(sy), 7, 0, 6.3); vg.fill(); }
    const mk = ((t + 0.5) % 1 - 0.22) / 0.58; if (R.night > 0.3 && mk > -0.05 && mk < 1.05) { const mx = lw * (0.85 - 0.7 * mk), my = horizonY - Math.sin(clamp(mk, 0, 1) * Math.PI) * Math.min(200, horizonY * 0.75) - 10; vg.globalAlpha = Math.min(1, (R.night - 0.3) * 2); vg.fillStyle = '#e8ecf4'; vg.beginPath(); vg.arc(Math.round(mx), Math.round(my), 5, 0, 6.3); vg.fill(); vg.globalAlpha = 1; }
    const baseY = SY(0) + 70; 
    for (let L = 0; L < 3; L++) { const f = [0.35, 0.55, 0.78][L], col = mix([0x6a7a9a, 0x4f7a6a, 0x3f6e40][L], hor, [0.55, 0.35, 0.18][L]), ox = lw / 2 - R.cam.x * f, oy = baseY + R.cam.y * (1 - f) * 0.15 + L * 26; vg.fillStyle = hex(col); vg.beginPath(); vg.moveTo(ox + ranges[L][0][0], oy + 140); for (const [x, h] of ranges[L]) vg.lineTo(Math.round(ox + x), Math.round(oy + h)); vg.lineTo(ox + 3400, oy + 140); vg.closePath(); vg.fill(); }
    { const fc = mix(0x3f6e40, hor, 0.18), y0 = baseY + 52 + R.cam.y * 0.03, gr2 = vg.createLinearGradient(0, y0, 0, y0 + 90); gr2.addColorStop(0, hex(fc)); gr2.addColorStop(1, hex(mul(mix(hor, 0x2a4a34, 0.7), 0.62))); vg.fillStyle = gr2; vg.fillRect(0, y0, lw, 90); vg.fillStyle = hex(mul(mix(hor, 0x2a4a34, 0.7), 0.62)); vg.fillRect(0, y0 + 90, lw, lh); }
  }

  // ---------------------------------------------------------------- update (visual layer only)
  R.update = (dt, steps) => {
    if (R.civL) R.civL.update(dt, R.dayT * 24);
    if (R.pendingDayT != null) { R.dayOffset = ((R.pendingDayT - (R.time || 0) / DAY_LEN) % 1 + 1) % 1; R.pendingDayT = null; }
    const x0 = R.toTile(0, 0), x1 = R.toTile(canvas.width, 0), x2 = R.toTile(0, canvas.height), x3 = R.toTile(canvas.width, canvas.height), xs = [x0[0], x1[0], x2[0], x3[0]], ys = [x0[1], x1[1], x2[1], x3[1]];
    const view = { x0: Math.min(...xs) - 5, x1: Math.max(...xs) + 5, y0: Math.min(...ys) - 5, y1: Math.max(...ys) + 5 };
    updateAgents(R.agents, S, Math.min(dt, 0.1), R.dayT * 24, view);
  };
  R.stats = () => ({ civ: R.civL ? R.civL.stats() : null, agents: R.agents.list.length, drawn: R.drawn, feeds: R.agents.stats.feeds, kills: R.agents.stats.kills, scav: R.agents.stats.scav, rain: R.rain, flakes: R.flakes, dayT: R.dayT, ops: R.opsDrawn, carcass: R.agents.carcass.length });

  // ---------------------------------------------------------------- draw
  R.draw = now => {
    R.time = now; R.dayT = (R.dayOffset + now / DAY_LEN) % 1; const season = seasonOf(S.t);
    const tint = kfLerp(KF, R.dayT, 1); R.night = clamp((0.62 - lumC(tint)) / 0.38, 0, 1);
    const gs = groundSig(), rt = performance.now() / 1000;
    if ((gs !== R.bakeSig && (R.bakeAt < 0 || rt - R.bakeAt > 0.4)) || !R.bake) { bakeGround(); R.bakeSig = gs; R.bakeAt = rt; }
    const vs = vegSig(); if (vs !== R.opsSig || !R.ops) { buildOps(); R.opsSig = vs; }
    const lw = R.lw, lh = R.lh; drawSky(); vg.drawImage(R.bake, SX(-BX0), SY(-BY0));
    // water shimmer
    const fr = Math.floor(now * 1.6); vg.fillStyle = 'rgba(230,248,255,0.85)';
    for (let k = 0; k < 220; k++) { const t = (hash2(k, fr >> 2, 7) * N * N) | 0, c = H.cls[t]; if (c !== TC.FRESH && c !== TC.SEA) continue; const x = t % N, y = (t / N) | 0, [wx, wy] = wpos(x + hash2(k, fr, 1), y + hash2(k, fr, 2)), sx = SX(wx), sy = SY(wy); if (sx < 0 || sy < 0 || sx > lw || sy > lh) continue; vg.fillRect(sx, sy, 2, 1); }
    // agents bucketed by tile
    const bucket = new Map(), put = (a, tx, ty) => { const k = idx(clamp(Math.floor(tx), 0, N - 1), clamp(Math.floor(ty), 0, N - 1)); (bucket.get(k) || bucket.set(k, []).get(k)).push(a); };
    for (const a of R.agents.list) if (a.alpha > 0.02) put({ a }, a.x, a.y); for (const k of R.agents.carcass) put({ k }, k.x, k.y);
    if (R.civL) { R.civL.resetCounters(); R.civL.collect(put); }
    const yTop = R.cam.y - lh / 2 - 90, yBot = R.cam.y + lh / 2 + 70, xL = R.cam.x - lw / 2 - 60, xR = R.cam.x + lw / 2 + 60; let drawn = 0, od = 0;
    for (let d = 0; d <= 2 * N - 2; d++) {
      const rowY = d * HH; if (rowY < yTop || rowY > yBot) continue;
      for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
        const y = d - x, t = idx(x, y), wx = (x - y) * HW; if (wx < xL || wx > xR) continue;
        const L = R.ops[t]; if (L) for (const o of L) { const sx = SX(o.wx), sy = SY(o.wy); vg.drawImage(o.c, sx, sy); od++; }
        const B = bucket.get(t); if (B) for (const e of B) { if (e.a) { drawAnimal(e.a, now); drawn++; } else if (e.k) drawCarcass(e.k); else R.civL.draw(e, now); }
      }
    }
    R.drawn = drawn; R.opsDrawn = od; if (R.civL) R.civL.drawLinks(now);
    drawWeather(now, lw, lh);
    // day/night grade (multiply); wet weather greys the light
    let tc = tint; if (R.rain > 0.1) tc = mix(tc, 0x8a90a8, 0.22 * R.rain); if (season === 3) tc = mix(tc, 0xe4ecff, 0.12);
    vg.globalCompositeOperation = 'multiply'; vg.fillStyle = hex(tc); vg.fillRect(0, 0, lw, lh); vg.globalCompositeOperation = 'source-over';
    const gold = Math.max(0, 1 - Math.abs(R.dayT - 0.265) / 0.05) + Math.max(0, 1 - Math.abs(R.dayT - 0.755) / 0.06);
    if (gold > 0.01) { const gr = vg.createLinearGradient(0, 0, 0, lh); gr.addColorStop(0, `rgba(255,150,90,${0.14 * gold})`); gr.addColorStop(1, `rgba(255,110,140,${0.05 * gold})`); vg.globalCompositeOperation = 'screen'; vg.fillStyle = gr; vg.fillRect(0, 0, lw, lh); vg.globalCompositeOperation = 'source-over'; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = R.rs < 1; g.fillStyle = '#10141c'; g.fillRect(0, 0, canvas.width, canvas.height);
    const dw = lw * R.rs, dh = lh * R.rs; g.drawImage(view, Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), Math.round(dw), Math.round(dh));
  };
  function drawAnimal(a, now) {
    const sp = S.eco.X.sp[a.s], fly = sp.mode === 'fly', swim = sp.mode === 'fresh' || sp.mode === 'sea';
    const pose = a.st === 'feed' || a.st === 'graze' ? (swim ? 'swim' : 'graze') : a.st === 'rest' ? 'rest' : fly && a.z > 3 ? 'fly' : swim ? 'swim' : 'walk', moving = a.st === 'move' || a.st === 'chase' || a.st === 'flee' || a.st === 'scav';
    const fr = swim ? Math.floor(a.ph * 3) : fly ? Math.floor(a.ph * 8) : moving ? Math.floor(a.ph * 5) : 0, spr = creatureSprite(sp, pose, fr), [wx, wy] = wpos(a.x, a.y, a.z || 0), sx = SX(wx), sy = SY(wy);
    if (a.alpha < 1) vg.globalAlpha = a.alpha;
    if (fly && a.z > 3) { const [gx, gy] = wpos(a.x, a.y, 0); vg.fillStyle = 'rgba(0,0,0,0.16)'; vg.fillRect(SX(gx) - 3, SY(gy) - 1, 6, 2); }
    else if (!swim) { vg.fillStyle = 'rgba(0,0,0,0.20)'; const w = Math.max(4, Math.min(12, sp.size)); vg.fillRect(sx - (w >> 1), sy - 1, w, 2); }
    const dy = swim ? 1 : 0; if (swim) vg.globalAlpha = (a.alpha < 1 ? a.alpha : 1) * 0.92;
    vg.drawImage(a.face < 0 ? flipped(spr.c) : spr.c, sx - (a.face < 0 ? spr.w - spr.ax : spr.ax), sy - spr.ay + dy);
    if (swim && moving) { const rp = ripple(Math.floor(a.ph * 2) & 1); vg.globalAlpha = 0.55; vg.drawImage(rp, sx - 4, sy - 1); }
    vg.globalAlpha = 1;
  }
  function drawCarcass(k) { const [wx, wy] = wpos(k.x, k.y), spr = carcassSprite(k.v); vg.globalAlpha = Math.min(1, k.life / 5); vg.drawImage(spr, SX(wx) - 5, SY(wy) - 3); vg.globalAlpha = 1; }

  // ---------------------------------------------------------------- weather: driven by the simulation's monthly rain and temperature (cells in view); showers come and go within the month
  function drawWeather(now, lw, lh) {
    const [tx, ty] = R.toTile(canvas.width / 2, canvas.height / 2), c = clamp(Math.floor(ty / CS), 0, CN - 1) * CN + clamp(Math.floor(tx / CS), 0, CN - 1);
    const rain = S.clim.Rain[c], cold = S.clim.T[c] < 0.5, inten = clamp((rain - 1.3) / 2.2, 0, 1), shower = 0.5 + 0.5 * Math.sin(now * 0.21 + S.t * 1.7);
    const k = inten * clamp((shower - 0.25) * 2.2, 0, 1); R.rain = cold ? 0 : k; R.flakes = cold ? k : 0; if (k < 0.04) return;
    const n = Math.round((cold ? 140 : 260) * k), fr = Math.floor(now * 30);
    if (cold) { vg.fillStyle = 'rgba(245,250,255,0.85)'; for (let i = 0; i < n; i++) { const x = ((hash2(i, 3, 4) * (lw + 30) + now * 6 + Math.sin(now + i) * 3) % (lw + 30)) - 10, y = (hash2(i, 5, 6) * lh + now * 24) % lh; vg.fillRect(Math.round(x), Math.round(y), 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 3 === 0 ? 1 : 0)); } }
    else { vg.strokeStyle = `rgba(190,205,255,${0.4 * k + 0.1})`; vg.lineWidth = 1; vg.beginPath(); for (let i = 0; i < n; i++) { const x = (hash2(i, fr, 3) * (lw + 40)) - 20, y = hash2(i, fr, 4) * lh; vg.moveTo(x, y); vg.lineTo(x - 2, y + 7); } vg.stroke(); vg.fillStyle = `rgba(150,160,190,${0.07 * k})`; vg.fillRect(0, 0, lw, lh); }
  }
  R.civL = S.civ ? createCivLayer(S, { vg, wpos, SX, SY, flipped }) : null;   // a civilization (C1b), drawn read-only
  R.resize(); return R;
}
