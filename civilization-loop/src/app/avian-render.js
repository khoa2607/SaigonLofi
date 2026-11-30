// Renderer of a civilization world without an ecosystem (C1c): isometric ground baked per season, fixed trees and scenery, sky with day/night, deterministic weather, and the
// civilization layer (structures, links, people). READ-ONLY: it draws the world and the civilization; it never changes either. There are no animals and no ecology here.
// Terrain, mountains, water and trees reuse the existing sprite functions (../art.js, ../gfx.js).
import { N, G } from '../world.js';
import * as A from '../art.js';
import { HW, HH, TH, mix, hex, mul, canvas as mkCanvas } from '../gfx.js';
import { hash2, vnoise } from '../rng.js';
import { clamp } from '../evo/rng.js';
import { TILE, seasonOf, weatherAt } from '../world/static.js';
import { shrubSprite, reedSprite, tuftSprite, flowerSprite } from './scenery-art.js';
import { createCivLayer } from '../civ/civ-render.js';
import { SPRITE_HEIGHT } from '../civ/civ-art.js';

const DAY_LEN = 160;   // real seconds per day (visual only; the simulation steps in months)
const KF = [[0, 0x486ea6], [0.2, 0x5a82b8], [0.255, 0xf4bcc8], [0.31, 0xffeee0], [0.42, 0xffffff], [0.68, 0xfff6e2], [0.75, 0xffbc84], [0.81, 0xa48aaa], [0.88, 0x5272ac], [1, 0x486ea6]];   // multiplied over the scene: a readable teal-blue night, rose-gold dawn and sunset
const SKY = [[0, 0x0c1430, 0x26305a], [0.2, 0x1a2450, 0x4a4a80], [0.26, 0x4a8cb8, 0xf4b898], [0.32, 0x5aa8e0, 0xc4ece8], [0.5, 0x4a98e4, 0xc8ecfc], [0.7, 0x5a9ade, 0xf8e0b8], [0.77, 0x3e6aa0, 0xf4a070], [0.83, 0x203e72, 0x8a6a9a], [0.9, 0x0e1638, 0x2a3060], [1, 0x0c1430, 0x26305a]];
const kfLerp = (K, t, k) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++; const a = K[i], b = K[i + 1]; return mix(a[k], b[k], (t - a[0]) / (b[0] - a[0])); };
const lumC = c => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
const BX0 = N * HW + 8, BY0 = 120, LEVELS = [0.5, 1, 2, 3, 4, 6];
const idx = (x, y) => y * N + x, inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const wpos = (tx, ty, z = 0) => [(tx - ty) * HW, (tx + ty) * HH - z];

export function createAvianRenderer(canvas, S) {
  const g = canvas.getContext('2d'), view = mkCanvas(8, 8), vg = view.getContext('2d'), W = S.world.W, cls = S.world.cls, crown = S.world.crown;
  const R = { cam: { x: 0, y: 0 }, lvl: 2, rs: 2, lw: 0, lh: 0, dayOffset: 0.38, dayT: 0.4, night: 0, stat: null, rain: 0, flakes: 0, drawn: 0, opsDrawn: 0 };
  const cache = new Map(), cached = (k, f) => { let v = cache.get(k); if (!v) { v = f(); cache.set(k, v); } return v; };
  const flipCache = new WeakMap(), flipped = c => { let f = flipCache.get(c); if (!f) { f = mkCanvas(c.width, c.height); const k = f.getContext('2d'); k.translate(c.width, 0); k.scale(-1, 1); k.drawImage(c, 0, 0); flipCache.set(c, f); } return f; };
  const SX = wx => Math.round(wx - R.cam.x + R.lw / 2), SY = wy => Math.round(wy - R.cam.y + R.lh / 2);

  // ---------------------------------------------------------------- camera (the same controls as the Human experience: zoom levels, pan, home, overview)
  R.resize = () => { canvas.width = Math.max(1, canvas.clientWidth | 0); canvas.height = Math.max(1, canvas.clientHeight | 0); R.rs = LEVELS[R.lvl]; R.lw = Math.ceil(canvas.width / R.rs) + 2; R.lh = Math.ceil(canvas.height / R.rs) + 2; view.width = R.lw; view.height = R.lh; vg.imageSmoothingEnabled = false; };
  R.centerOn = (tx, ty, lift = 0) => { R.cam.x = (tx - ty) * HW; R.cam.y = (tx + ty + 1) * HH - lift; };
  R.zoom = (dir, mx, my) => {
    const nl = clamp(R.lvl + (dir > 0 ? 1 : -1), 0, LEVELS.length - 1); if (nl === R.lvl) return; mx = mx ?? canvas.width / 2; my = my ?? canvas.height / 2;
    const wx = R.cam.x + (mx - canvas.width / 2) / R.rs, wy = R.cam.y + (my - canvas.height / 2) / R.rs; R.lvl = nl; R.resize(); R.cam.x = wx - (mx - canvas.width / 2) / R.rs; R.cam.y = wy - (my - canvas.height / 2) / R.rs;
  };
  R.pan = (dx, dy) => { R.cam.x = clamp(R.cam.x - dx / R.rs, -N * HW, N * HW); R.cam.y = clamp(R.cam.y - dy / R.rs, -200, N * TH + 60); };
  R.setLevel = l => { R.lvl = clamp(l, 0, LEVELS.length - 1); R.resize(); };
  // Frame the settlement: the largest zoom (at most 4x) at which everything built fits in seven eighths of the window's width and clear of the control dock, centred a little right of and below the HUD plate.
  R.home = () => {
    const b = R.civL && R.civL.bounds(); if (!b) { R.lvl = canvas.width >= 1100 ? 3 : 2; R.resize(); R.centerOn(S.civ.anchor.x, S.civ.anchor.y, 22); return; }
    const cw = canvas.width, ch = canvas.height, w = b.x1 - b.x0, h = b.y1 - b.y0; let lvl = 1; for (let l = 4; l >= 1; l--) { lvl = l; if (w * LEVELS[l] <= cw * 0.88 && h * LEVELS[l] <= ch - 90) break; }
    R.lvl = lvl; R.resize(); R.cam.x = (b.x0 + b.x1) / 2 - 0.04 * cw / R.rs; R.cam.y = (b.y0 + b.y1) / 2 + 20 / R.rs;   // a little above the middle: the control dock lies along the bottom edge
  };
  R.overview = () => { R.lvl = canvas.width >= 1900 ? 1 : 0; R.resize(); R.centerOn(N / 2, N / 2 + 4, 30); };
  R.getView = () => ({ cam: { x: R.cam.x, y: R.cam.y }, lvl: R.lvl, dayT: R.dayT });
  R.setView = v => { if (!v) return R.home(); if (typeof v.lvl === 'number') R.lvl = clamp(v.lvl | 0, 0, LEVELS.length - 1); R.resize(); if (v.cam) { R.cam.x = v.cam.x; R.cam.y = v.cam.y; } else R.home(); if (typeof v.dayT === 'number') R.setDayT(v.dayT); };
  R.setDayT = d => { R.pendingDayT = ((d % 1) + 1) % 1; };
  R.toTile = (px, py) => { const X = R.cam.x + (px - canvas.width / 2) / R.rs, Y = R.cam.y + (py - canvas.height / 2) / R.rs; return [(X / HW + Y / HH) / 2, (Y / HH - X / HW) / 2]; };

  // ---------------------------------------------------------------- the ground bake (rebuilt when the season changes)
  function* bakeSteps(season, cv) {   // the ground of one season into the canvas cv; yields after each diagonal so a background build can be time-sliced
    const bk = cv.getContext('2d'); bk.imageSmoothingEnabled = false; bk.clearRect(0, 0, cv.width, cv.height);
    const L = [BX0 - N * HW, BY0 + N * HH], Bm = [BX0, BY0 + N * TH], Rr = [BX0 + N * HW, BY0 + N * HH], dep = 26;   // the diorama slab under the two front edges
    for (const [a, b, c1, c2] of [[L, Bm, 0x6a4a32, 0x4a3426], [Bm, Rr, 0x553a28, 0x3a2a1e]]) { const gr = bk.createLinearGradient(0, a[1], 0, a[1] + dep + 40); gr.addColorStop(0, hex(c1)); gr.addColorStop(1, hex(c2)); bk.fillStyle = gr; bk.beginPath(); bk.moveTo(a[0], a[1]); bk.lineTo(b[0], b[1]); bk.lineTo(b[0], b[1] + dep); bk.lineTo(a[0], a[1] + dep); bk.closePath(); bk.fill(); bk.strokeStyle = 'rgba(0,0,0,0.18)'; for (let k = 6; k < dep; k += 7) { bk.beginPath(); bk.moveTo(a[0], a[1] + k); bk.lineTo(b[0], b[1] + k); bk.stroke(); } }
    for (let d = 0; d <= 2 * N - 2; d++) { yield; for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
      const y = d - x, t = idx(x, y), bx = (x - y) * HW + BX0, by = (x + y) * HH + BY0, v = Math.floor(hash2(x, y, 1) * 4), k = cls[t];
      const mask = pred => (pred(x + 1, y) ? 1 : 0) | (pred(x, y + 1) ? 2 : 0) | (pred(x - 1, y) ? 4 : 0) | (pred(x, y - 1) ? 8 : 0);
      if (k === TILE.MOUNT) {
        const h = W.height[t], mv = Math.floor(hash2(x, y, 3) * 7), stream = W.stream[t], lower = (a, b) => inb(a, b) && (W.ground[idx(a, b)] !== G.MOUNT || W.height[idx(a, b)] < h);
        const falls = stream ? ((lower(x, y + 1) && (W.stream[idx(x, Math.min(N - 1, y + 1))] || W.ground[idx(x, Math.min(N - 1, y + 1))] === G.WATER) ? 1 : 0)) : 0, cave = x === W.cave.x && y === W.cave.y;
        const spr = cached(`mt${h}.${mv}.${season}.${stream}.${falls}.${cave ? 1 : 0}`, () => A.mountainSprite(h, mv, season, stream ? 'stream' : 'rock', { falls, cave, fire: false }));
        bk.drawImage(spr.c, bx - spr.ox, by - spr.oy);
        if (!stream && !cave && h <= 15 && hash2(x, y, 9) > 0.45) { const lv = 1 + Math.floor(hash2(x, y, 10) * 3), kd = h <= 6 && hash2(x, y, 12) > 0.6 ? 'broad' : 'conifer', ts = cached(`mtt${kd}.${lv}.${season}.${x % 3}`, () => A.treeSprite(lv, kd, x % 3, season)); bk.drawImage(ts, bx - A.TREE_AX + Math.round((hash2(x, y, 11) - 0.5) * 6), by + HH - h * A.LV - A.TREE_AY + 2); }
        continue;
      }
      let key, make;
      if (k === TILE.SEA) { const m = mask((a, b) => !inb(a, b) || W.ground[idx(a, b)] === G.WATER || W.ground[idx(a, b)] === G.MOUNT) ^ 15, dp = clamp(Math.floor((y - W.coastY[x]) / 3), 0, 3); key = `s${m}.${dp}.${v}.${season}`; make = () => A.groundTile('sea', v, season, { mask: m, frame: 0, depth: dp }); }
      else if (k === TILE.FRESH) { const m = mask((a, b) => !inb(a, b) || W.ground[idx(a, b)] === G.WATER || W.ground[idx(a, b)] === G.MOUNT) ^ 15; key = `w${m}.${season}`; make = () => A.groundTile('water', 0, season, { mask: m, frame: 0 }); }
      else if (k === TILE.BEACH) { const m = mask((a, b) => inb(a, b) && W.sea[idx(a, b)] > 0); key = `be${m}.${v}.${season}`; make = () => A.groundTile('beach', v, season, { mask: m }); }
      else if (W.ground[t] === G.ROCK) { key = `r${v}.${season}`; make = () => A.groundTile('rock', v, season); }
      else { const marsh = W.waterDist[t] <= 1; key = marsh ? `m${v}.${season}` : `g${v}.${season}`; make = () => A.groundTile(marsh ? 'mud' : 'grass', v, season); }
      bk.drawImage(cached('gt' + key, make), bx - HW, by - A.TOP);
    } }
  }

  const shadowOf = lv => cached('shadow' + lv, () => { const w = 20 + 2 * lv, c = mkCanvas(w, 9), g2 = c.getContext('2d'); g2.fillStyle = 'rgba(8,36,34,0.30)'; g2.beginPath(); g2.ellipse(w / 2, 4.5, w / 2 - 1, 3.6, 0, 0, 6.3); g2.fill(); g2.fillStyle = 'rgba(8,36,34,0.16)'; g2.beginPath(); g2.ellipse(w / 2, 4.5, w / 2, 4.4, 0, 0, 6.3); g2.fill(); return c; });
  // ---------------------------------------------------------------- fixed scenery: the crowns (trees), boulders, shrubs, reeds, grass tufts and flowers (decoration only; nothing here is simulated)
  // Crown variation (A2): each crown gets one of four tints (plain, warm, cool, deep) from its tile, so that a forest is not one repeated green.
  const TINTS = [null, 'rgba(255,214,90,0.15)', 'rgba(40,130,170,0.16)', 'rgba(8,48,30,0.17)'], tinted = (key, spr, i) => (i === 0 ? spr : cached(`${key}.tn${i}`, () => { const c = mkCanvas(spr.width, spr.height), q = c.getContext('2d'); q.drawImage(spr, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = TINTS[i]; q.fillRect(0, 0, spr.width, spr.height); return c; }));
  // Performance (A9): the fixed scenery (every crown, shrub, reed, tuft and flower) is drawn ONCE per season into a static layer together with the ground, instead of as
  // per-tile sprites every frame. Buildings, people and traffic still draw depth-sorted on top of it each frame, and the few crowns that stand in front of them are drawn again (see indexOps).
  // The layer depends only on the season and on the set of nuclei (their glades); each season's layer is cached and the others are built in the background in slices of
  // a few milliseconds, so neither a season change nor the warm-up costs a long frame.
  function buildOps(season) {
    const civ = S.civ, ops = new Array(N * N);
    // Settlement openings: the heart of each nucleus is a thinned glade (its ground shows, so the district reads).
    const glades = civ.hubs.filter(h => civ.structures.some(t => (t.hub || 0) === h.id && !t.ruined)).map(h => ({ x: h.x, y: h.y, r: h.district === 'core' ? 6.5 : 2.6, clear: h.district === 'core' ? 2.6 : 0 }));
    const gMask = new Uint8Array(N * N);   // 1 = thinned glade, 2 = cleared heart
    for (const q of glades) for (let y = Math.max(0, Math.floor(q.y - q.r)); y <= Math.min(N - 1, Math.ceil(q.y + q.r)); y++) for (let x = Math.max(0, Math.floor(q.x - q.r)); x <= Math.min(N - 1, Math.ceil(q.x + q.r)); x++) { const d = Math.hypot(q.x - (x + 0.5), q.y - (y + 0.5)); if (d < q.r) { const t = idx(x, y); if (!gMask[t]) gMask[t] = d < q.clear ? 2 : 1; } }
    const add = (t, o) => { (ops[t] || (ops[t] = [])).push(o); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = idx(x, y), k = cls[t]; if (k === TILE.SEA || k === TILE.FRESH) continue;
      const [wx, wy] = wpos(x + 0.5, y + 0.5), h1 = hash2(x, y, 21), h2 = hash2(x, y, 22), h3 = hash2(x, y, 23), v = Math.floor(h3 * 4), lv0 = crown[t], gm = gMask[t];
      let lv = lv0;
      if (k === TILE.MOUNT) { if (W.height[t] <= 8 && h1 > 0.7) add(t, { c: tuftSprite(v, season, false), wx: wx - 3, wy: wy - 4 }); continue; }
      if (W.ground[t] === G.ROCK) { const vv = Math.floor(h3 * 4), spr = cached(`bo${vv}.${season}`, () => A.boulderSprite(vv, season)); add(t, { c: spr.c, wx: wx - spr.ox, wy: wy - HH - spr.oy }); continue; }
      if (lv > 0 && gm === 2) lv = 0; else if (lv > 1 && gm) lv--;
      if (lv > 0 && k !== TILE.BEACH) {
        const kind = W.height[idx(x, Math.max(0, y - 2))] > 4 ? 'conifer' : W.seaDist[t] <= 4 && h2 > 0.6 ? 'palm' : hash2(x, y, 24) > 0.985 ? 'blossom' : 'broad', tv = x % 3;
        const base = cached(`t${kind}.${lv}.${season}.${tv}`, () => A.treeSprite(lv, kind, tv, season)), tn = hash2(x, y, 31), ti = tn < 0.4 ? 0 : tn < 0.62 ? 1 : tn < 0.82 ? 2 : 3, spr = tinted(`t${kind}.${lv}.${season}.${tv}`, base, ti); add(t, { c: shadowOf(lv), wx: wx - 10 - lv, wy: wy - 4, sh: 1 }); add(t, { c: spr, wx: wx - A.TREE_AX + Math.round((hash2(x, y, 13) - 0.5) * 6), wy: wy - A.TREE_AY + 2 + Math.round((hash2(x, y, 14) - 0.5) * 3) }); continue;
      }
      if (h2 < 0.07 * (W.fert[t] || 0.5) * 2) { add(t, { c: shrubSprite(v, season, false), wx: wx - 6, wy: wy - 8 }); continue; }
      if (W.waterDist[t] <= 2 && hash2(x, y, 25) < 0.35) { add(t, { c: reedSprite(v, season), wx: wx - 5, wy: wy - 13 }); continue; }
      if (h1 > 0.55 && hash2(x, y, 26) < 0.45) { if (h3 < 0.18 && season < 3) add(t, { c: flowerSprite(v), wx: wx - 2, wy: wy - 4 }); else add(t, { c: tuftSprite(v, season, false), wx: wx - 3 + Math.round((h2 - 0.5) * 8), wy: wy - 4 + Math.round((h1 - 0.5) * 3) }); }
    }
    return ops;
  }
  function* staticSteps(bake, ops, out) {   // the ground plus every scenery op, in depth order
    const sg = out.getContext('2d'); sg.imageSmoothingEnabled = false; sg.clearRect(0, 0, out.width, out.height); sg.drawImage(bake, 0, 0); let n = 0;
    for (let d = 0; d <= 2 * N - 2; d++) { yield; for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
      const L = ops[idx(x, d - x)]; if (L) for (const o of L) { if (o.a) sg.globalAlpha = o.a; sg.drawImage(o.c, o.wx + BX0, o.wy + BY0); if (o.a) sg.globalAlpha = 1; n++; }
    } }
    return n;
  }
  function* seasonJob(season, sk) {   // builds one season's static layer; the ground bake is drawn into it and then dropped
    const bake = mkCanvas(BX0 * 2, N * TH + BY0 + 60); yield* bakeSteps(season, bake); const ops = buildOps(season); yield;
    const stat = mkCanvas(bake.width, bake.height), n = yield* staticSteps(bake, ops, stat); yield; R.sc[season] = { sk, stat, n, ix: indexOps(ops) };
  }
  R.sc = {};
  function useSeason(season, sk) {   // the season in view: built at once if it is not cached yet
    let c = R.sc[season]; if (!c || c.sk !== sk) { const t0 = performance.now(); for (const _ of seasonJob(season, sk)); c = R.sc[season]; R.buildMs = Math.round(performance.now() - t0); }
    R.stat = c.stat; R.statOps = c.n; R.ix = c.ix;
  }
  // Crowns in front of the city (A9). The static layer holds every crown, so a building or a bird drawn later would appear over the crowns that stand in front of it.
  // Each frame, the scenery sprites (not their flat shadows) whose tile comes later in depth order than a structure's or bird's tile and whose rectangle overlaps it are
  // drawn again at their own place in the depth order: the result is the same as drawing all scenery per tile (scenery sprites are opaque pixel art). The crowns just in
  // front of mid-height landmarks are drawn see-through there, as before.
  const OCELL = 64;
  function indexOps(ops) {
    const recs = [], grid = new Map();
    for (let d = 0; d <= 2 * N - 2; d++) for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
      const t = idx(x, d - x), L = ops[t]; if (!L) continue;
      for (const o of L) {
        if (o.sh) continue; const r = { o, t, ord: d * N + x, id: recs.length, x0: o.wx, y0: o.wy, x1: o.wx + o.c.width, y1: o.wy + o.c.height }; recs.push(r);
        for (let cy = Math.floor(r.y0 / OCELL); cy <= Math.floor(r.y1 / OCELL); cy++) for (let cx = Math.floor(r.x0 / OCELL); cx <= Math.floor(r.x1 / OCELL); cx++) { const k = (cy + 2048) * 4096 + cx + 2048; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(r); }
      }
    }
    return { recs, grid };
  }
  function seeMask() {   // the tiles whose crowns are drawn see-through: just in front of mid-height landmarks (not the great towers)
    const civ = S.civ, sig = civ.structures.length + ':' + civ.structures.filter(t => t.ruined).length; if (R.seeSig === sig) return R.see; R.seeSig = sig;
    const m = R.see = new Uint8Array(N * N), tall = civ.structures.filter(t => !t.ruined && (SPRITE_HEIGHT[t.kind] || 0) >= 50 && (SPRITE_HEIGHT[t.kind] || 0) <= 120 && t.kind !== 'arcology');
    for (const q of tall) for (let y = Math.max(0, Math.floor(q.y + 0.7)); y <= Math.min(N - 1, Math.ceil(q.y + 3.3)); y++) for (let x = Math.max(0, Math.floor(q.x + 0.7)); x <= Math.min(N - 1, Math.ceil(q.x + 3.3)); x++) if (x + 0.5 > q.x + 1.2 && x + 0.5 < q.x + 3.8 && y + 0.5 > q.y + 1.2 && y + 0.5 < q.y + 3.8) m[idx(x, y)] = 1;
    return m;
  }
  function warmSeasons() {   // builds the other seasons in the background, a few milliseconds per task
    R.warmT = null; const sk0 = R.curKey; if (!sk0) return; const cur = +sk0.split(':')[0], hubs = sk0.split(':')[1];
    for (let k = 1; k < 4; k++) {
      const s2 = (cur + k) % 4, key = s2 + ':' + hubs, c = R.sc[s2]; if (c && c.sk === key) continue; const job = seasonJob(s2, key);
      const step = () => { const t0 = performance.now(); let r; do r = job.next(); while (!r.done && performance.now() - t0 < 6); R.warmT = setTimeout(r.done ? warmSeasons : step, r.done ? 200 : 0); };
      R.warmT = setTimeout(step, 0); return;
    }
  }

  // ---------------------------------------------------------------- sky and distant ranges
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

  R.civL = createCivLayer(S, { vg, wpos, SX, SY, flipped });
  R.update = dt => { if (R.pendingDayT != null) { R.dayOffset = ((R.pendingDayT - (R.time || 0) / DAY_LEN) % 1 + 1) % 1; R.pendingDayT = null; } R.civL.update(dt, R.dayT * 24); };
  R.stats = () => ({ civ: R.civL.stats(), drawn: R.drawn, rain: R.rain, flakes: R.flakes, dayT: R.dayT, ops: R.opsDrawn });

  // ---------------------------------------------------------------- draw
  R.draw = now => {
    R.time = now; R.dayT = (R.dayOffset + now / DAY_LEN) % 1; const season = seasonOf(S.t);
    const tint = kfLerp(KF, R.dayT, 1); R.night = clamp((0.74 - lumC(tint)) / 0.34, 0, 1);
    // (A9) the ground bake and the static scenery are cached per season: a season change swaps canvases instead of rebuilding them (the other seasons are warmed in the background)
    const sk = season + ':' + S.civ.hubs.length; if (R.curKey !== sk) { useSeason(season, sk); R.curKey = sk; if (!R.warmT) R.warmT = setTimeout(warmSeasons, 1200); }
    const lw = R.lw, lh = R.lh; drawSky(); vg.drawImage(R.stat, SX(-BX0), SY(-BY0));
    const fr = Math.floor(now * 1.6); vg.fillStyle = 'rgba(230,248,255,0.85)';   // water shimmer
    for (let k = 0; k < 220; k++) { const t = (hash2(k, fr >> 2, 7) * N * N) | 0, c = cls[t]; if (c !== TILE.FRESH && c !== TILE.SEA) continue; const x = t % N, y = (t / N) | 0, [wx, wy] = wpos(x + hash2(k, fr, 1), y + hash2(k, fr, 2)), sx = SX(wx), sy = SY(wy); if (sx < 0 || sy < 0 || sx > lw || sy > lh) continue; vg.fillRect(sx, sy, 2, 1); }
    const bucket = new Map(), put = (a, tx, ty) => { const k = idx(clamp(Math.floor(tx), 0, N - 1), clamp(Math.floor(ty), 0, N - 1)); (bucket.get(k) || bucket.set(k, []).get(k)).push(a); };
    const ix = R.ix, over = new Map(); let nOver = 0; const st = R.ovStamp = (R.ovStamp || 0) + 1; if (!R.ovMark || R.ovMark.length < ix.recs.length) R.ovMark = new Uint32Array(ix.recs.length); const mark = R.ovMark;
    const occlude = (e, k) => {   // the crowns in front of entry e (drawn at tile k) that overlap it
      const r = R.civL.rectOf(e, now), kx = k % N, ord = (kx + ((k / N) | 0)) * N + kx;
      for (let cy = Math.floor(r[1] / OCELL); cy <= Math.floor(r[3] / OCELL); cy++) for (let cx = Math.floor(r[0] / OCELL); cx <= Math.floor(r[2] / OCELL); cx++) {
        const a = ix.grid.get((cy + 2048) * 4096 + cx + 2048); if (a) for (const q of a) if (q.ord > ord && mark[q.id] !== st && q.x0 < r[2] && q.x1 > r[0] && q.y0 < r[3] && q.y1 > r[1]) { mark[q.id] = st; let l = over.get(q.t); if (!l) over.set(q.t, l = []); l.push(q); nOver++; }
      }
    };
    const put2 = (a, tx, ty) => { put(a, tx, ty); occlude(a, idx(clamp(Math.floor(tx), 0, N - 1), clamp(Math.floor(ty), 0, N - 1))); };
    R.civL.resetCounters(); R.civL.collect(put2); const see = seeMask();
    const yTop = R.cam.y - lh / 2 - 90, yBot = R.cam.y + lh / 2 + 70, xL = R.cam.x - lw / 2 - 60, xR = R.cam.x + lw / 2 + 60; let drawn = 0;
    for (let d = 0; d <= 2 * N - 2; d++) {
      const rowY = d * HH; if (rowY < yTop || rowY > yBot) continue;
      for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
        const y = d - x, t = idx(x, y), wx = (x - y) * HW; if (wx < xL || wx > xR) continue;
        const O = over.get(t); if (O) { if (O.length > 1) O.sort((p, q) => p.id - q.id); for (const q of O) { if (see[t]) vg.globalAlpha = 0.5; vg.drawImage(q.o.c, SX(q.o.wx), SY(q.o.wy)); if (see[t]) vg.globalAlpha = 1; } }
        const B = bucket.get(t); if (B) for (const e of B) { R.civL.draw(e, now); drawn++; }
      }
    }
    R.drawn = drawn; R.opsDrawn = R.statOps; R.overDrawn = nOver;   // scenery sprites inside the static layer; those redrawn in front of the city this frame
    R.civL.drawGround(now); R.civL.drawLinks(now); drawWeather(now, lw, lh);
    { // depth: a cool haze over the far (upper) part of the valley, a darker foreground and soft edges separate the planes without hiding anything.
      // Performance (A9): the three gradients are painted into one cached overlay (source-over is associative, so the pixels are identical) and redrawn only when the light or the
      // window changes measurably; the frame then pays one copy instead of three full-screen gradient fills.
      const okey = lw + 'x' + lh + ':' + Math.round(R.dayT * 600) + ':' + Math.round(R.night * 60);
      if (!R.ovl || R.ovlKey !== okey) { if (!R.ovl || R.ovl.width !== lw || R.ovl.height !== lh) R.ovl = mkCanvas(lw, lh); const o = R.ovl.getContext('2d'); o.clearRect(0, 0, lw, lh);
      const hor = kfLerp(SKY, R.dayT, 2), golden = Math.max(0, 1 - Math.abs(R.dayT - 0.265) / 0.07) + Math.max(0, 1 - Math.abs(R.dayT - 0.755) / 0.08), ha = (0.26 + 0.12 * Math.min(1, golden)) * (1 - 0.5 * R.night);
      const hz = o.createLinearGradient(0, 0, 0, lh * 0.62); hz.addColorStop(0, `rgba(${(hor >> 16) & 255},${(hor >> 8) & 255},${hor & 255},${ha.toFixed(3)})`); hz.addColorStop(1, `rgba(${(hor >> 16) & 255},${(hor >> 8) & 255},${hor & 255},0)`); o.fillStyle = hz; o.fillRect(0, 0, lw, lh * 0.62);
      const fg = o.createLinearGradient(0, lh * 0.7, 0, lh); fg.addColorStop(0, 'rgba(6,28,26,0)'); fg.addColorStop(1, 'rgba(6,28,26,0.20)'); o.fillStyle = fg; o.fillRect(0, lh * 0.7, lw, lh * 0.3);
      const vgn = o.createRadialGradient(lw / 2, lh / 2, Math.min(lw, lh) * 0.45, lw / 2, lh / 2, Math.max(lw, lh) * 0.78); vgn.addColorStop(0, 'rgba(0,0,0,0)'); vgn.addColorStop(1, 'rgba(0,18,20,0.22)'); o.fillStyle = vgn; o.fillRect(0, 0, lw, lh);
        R.ovlKey = okey; }
      vg.drawImage(R.ovl, 0, 0);
    }
    let tc = tint; if (R.rain > 0.1) tc = mix(tc, 0x84a0aa, 0.24 * R.rain); if (season === 3) tc = mix(tc, 0xe4ecff, 0.12);
    vg.globalCompositeOperation = 'multiply'; vg.fillStyle = hex(tc); vg.fillRect(0, 0, lw, lh); vg.globalCompositeOperation = 'source-over';
    const dawn = Math.max(0, 1 - Math.abs(R.dayT - 0.27) / 0.06), dusk = Math.max(0, 1 - Math.abs(R.dayT - 0.755) / 0.07);   // dawn: cool rose with a teal haze; sunset: deep gold
    if (dawn > 0.01 || dusk > 0.01) { const gr = vg.createLinearGradient(0, 0, 0, lh); gr.addColorStop(0, dawn > dusk ? `rgba(255,150,176,${0.2 * dawn})` : `rgba(255,172,92,${0.24 * dusk})`); gr.addColorStop(1, dawn > dusk ? `rgba(120,210,200,${0.10 * dawn})` : `rgba(255,112,120,${0.08 * dusk})`); vg.globalCompositeOperation = 'screen'; vg.fillStyle = gr; vg.fillRect(0, 0, lw, lh); vg.globalCompositeOperation = 'source-over'; }

    if (R.night > 0.15) { vg.globalCompositeOperation = 'screen'; vg.fillStyle = `rgba(26,74,92,${(0.16 * R.night).toFixed(3)})`; vg.fillRect(0, 0, lw, lh); vg.globalCompositeOperation = 'source-over'; }   // teal moonlight lifts the shadows
    R.civL.drawGlows(R.night, now);
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = R.rs < 1;
    const dw = lw * R.rs, dh = lh * R.rs, ox = Math.round((canvas.width - dw) / 2), oy = Math.round((canvas.height - dh) / 2);
    // (A9) the view is opaque (the sky fills it first), so the backdrop fill is needed only where the view does not cover the whole window
    if (ox > 0 || oy > 0 || ox + Math.round(dw) < canvas.width || oy + Math.round(dh) < canvas.height) { g.fillStyle = '#10141c'; g.fillRect(0, 0, canvas.width, canvas.height); }
    g.drawImage(view, ox, oy, Math.round(dw), Math.round(dh));
  };
  // weather: a deterministic function of the seed and the month; showers come and go within the month
  function drawWeather(now, lw, lh) {
    const w = weatherAt(S.seed, S.t), cold = w.temp < 2, inten = clamp((w.rain - 0.85) / 0.7, 0, 1), shower = 0.5 + 0.5 * Math.sin(now * 0.21 + S.t * 1.7), k = inten * clamp((shower - 0.25) * 2.2, 0, 1);
    R.rain = cold ? 0 : k; R.flakes = cold ? k : 0; if (k < 0.04) return; const n = Math.round((cold ? 140 : 260) * k), fr = Math.floor(now * 30);
    if (cold) { vg.fillStyle = 'rgba(245,250,255,0.85)'; for (let i = 0; i < n; i++) { const x = ((hash2(i, 3, 4) * (lw + 30) + now * 6 + Math.sin(now + i) * 3) % (lw + 30)) - 10, y = (hash2(i, 5, 6) * lh + now * 24) % lh; vg.fillRect(Math.round(x), Math.round(y), 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 3 === 0 ? 1 : 0)); } }
    else { vg.strokeStyle = `rgba(190,205,255,${0.4 * k + 0.1})`; vg.lineWidth = 1; vg.beginPath(); for (let i = 0; i < n; i++) { const x = (hash2(i, fr, 3) * (lw + 40)) - 20, y = hash2(i, fr, 4) * lh; vg.moveTo(x, y); vg.lineTo(x - 2, y + 7); } vg.stroke(); vg.fillStyle = `rgba(150,160,190,${0.07 * k})`; vg.fillRect(0, 0, lw, lh); }
  }
  R.resize(); return R;
}
