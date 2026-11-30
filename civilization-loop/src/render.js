// Visual Simulation layer: draws the persistent world from the simulation state. Rendering never changes the simulation.
// Canvas 2D, low-resolution view upscaled with nearest-neighbour (crisp pixels). Pipeline per frame:
//   sky + distant ranges  ->  baked terrain (ground by era, mountains, cave, waterfall; rebuilt only when the land changes)
//   ->  animated water  ->  objects and agents in iso depth order (big buildings sliced into half-tile columns so agents in front
//   of a tower are never hidden)  ->  smoke, aircraft, holograms  ->  time-of-day grade  ->  emissive layer (windows, lamps, neon;
//   occluded correctly because every object erases the lights behind it)  ->  bloom  ->  haze  ->  upscale.
import { N, G, idx, inb } from './world.js';
import { BT } from './buildings.js';
import { hash2, clamp, vnoise } from './rng.js';
import { Sprite, finish, mix, mul, hex, HW, HH, TW, TH, glowSprite, canvas as mkCanvas } from './gfx.js';
import * as A from './art.js';
import { buildingSprite } from './art-bld.js';
import { vehicleSprite } from './art-veh.js';
import { createTraffic, updateTraffic, trainCars, signalPhase, DECK, HWY_Z, RAIL_Z } from './traffic.js';
import { seasonOf } from './sim.js';
import { Z } from './plan.js';
import { drawHolo } from './holo.js';
import { airLanes } from './traffic.js';

const DAY_LEN = 160;   // real seconds per in-world day (visual only)
const KF = [[0, 0x3a4680], [0.2, 0x4e5a92], [0.255, 0xf0a888], [0.31, 0xffe6cc], [0.42, 0xffffff], [0.68, 0xfff4dc], [0.75, 0xffb888], [0.81, 0x8a6a9a], [0.88, 0x3e4a84], [1, 0x3a4680]];
const SKY = [[0, 0x0c1430, 0x26305a], [0.2, 0x1a2450, 0x4a4a80], [0.26, 0x5a78b8, 0xf0b090], [0.32, 0x5aa0e0, 0xbfe4f8], [0.5, 0x4a98e4, 0xc8ecfc], [0.7, 0x5a9ade, 0xf8e0b8], [0.77, 0x4a5a9a, 0xf09868], [0.83, 0x262a5a, 0x7a5a8a], [0.9, 0x0e1638, 0x2a3060], [1, 0x0c1430, 0x26305a]];
const kfLerp = (K, t, k) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++; const a = K[i], b = K[i + 1]; return mix(a[k], b[k], (t - a[0]) / (b[0] - a[0])); };
const lumC = c => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
const BX0 = N * HW + 8, BY0 = 120;   // bake canvas offsets (room for mountains above the map)
const LAMP = { 3: 'torch', 4: 'gas', 5: 'lamp', 6: 'led', 7: 'neon' };
const TREEKIND = ['broad', 'broad', 'broad', 'conifer', 'blossom', 'palm', 'bamboo'];

export function createRenderer(canvas) {
  const view = mkCanvas(8, 8), vg = view.getContext('2d'), g = canvas.getContext('2d');
  const emit = mkCanvas(8, 8), eg = emit.getContext('2d'), bl1 = mkCanvas(8, 8), bg1 = bl1.getContext('2d'), bl2 = mkCanvas(8, 8), bg2 = bl2.getContext('2d');
  const shc = mkCanvas(8, 8), sg = shc.getContext('2d'), rfl = mkCanvas(8, 8), rg = rfl.getContext('2d');   // building shadows; reflections on water
  const R = { canvas, cam: { x: 0, y: 0 }, scale: 2, disp: 2, rs: 2, lw: 0, lh: 0, hover: null, sel: null, time: 0, dayOffset: 0.36, dayT: 0.4, night: 0, cache: new Map(), T: createTraffic(), smoke: [], mist: [],
    bake: null, bakeKey: '', bakeAt: -1, ops: null, opsKey: '', emitters: [], tops: [], anchor: null, stats: { ops: 0 }, lightsOn: true,
    shadowers: [], holos: [], show: null, fw: [], weather: { rain: 0, fog: 0 }, forceWeather: null, waterMask: null };
  const cached = (key, make) => { let c = R.cache.get(key); if (!c) { c = make(); R.cache.set(key, c); } return c; };
  R.glow = glowSprite(32); R.glowCool = glowSprite(32, '190,230,255'); R.glowPink = glowSprite(32, '255,90,200'); R.glowCyan = glowSprite(32, '80,240,255');

  R.resize = () => {
    canvas.width = Math.max(1, Math.floor(canvas.clientWidth)); canvas.height = Math.max(1, Math.floor(canvas.clientHeight));
    R.rs = R.disp < 0.99 ? 0.5 : Math.max(1, Math.floor(R.disp + 1e-6));
    R.lw = Math.ceil(canvas.width / R.rs) + 2; R.lh = Math.ceil(canvas.height / R.rs) + 2;
    for (const c of [view, emit]) { c.width = R.lw; c.height = R.lh; }
    shc.width = R.lw; shc.height = R.lh; rfl.width = Math.ceil(R.lw / 4); rfl.height = Math.ceil(R.lh / 4);
    bl1.width = Math.ceil(R.lw / 4); bl1.height = Math.ceil(R.lh / 4); bl2.width = Math.ceil(R.lw / 10); bl2.height = Math.ceil(R.lh / 10);
    vg.imageSmoothingEnabled = false; eg.imageSmoothingEnabled = false; g.imageSmoothingEnabled = false;
  };
  // zoom: integer target scale; the displayed scale glides to it, anchored at the cursor (or the centre)
  // the time of day (visual clock): restore a saved hour by shifting the day's phase
  R.setDayT = d => { R.pendingDayT = ((d % 1) + 1) % 1; };
  R.played = new Set();
  R.setScale = (s, mx, my) => {
    const ns = s < 1 ? 0.5 : clamp(Math.round(s), 1, 6); if (ns === R.scale && R.anchor) return;   // 0.5: the whole-valley overview
    mx = mx ?? canvas.width / 2; my = my ?? canvas.height / 2;
    R.anchor = { wx: R.cam.x + (mx - canvas.width / 2) / R.disp, wy: R.cam.y + (my - canvas.height / 2) / R.disp, mx, my };
    R.scale = ns;
  };
  R.setScaleNow = s => { R.scale = R.disp = s < 1 ? 0.5 : clamp(Math.round(s), 1, 6); R.anchor = null; R.resize(); };
  R.centerOn = (tx, ty, lift = 0) => { R.cam.x = (tx - ty) * HW; R.cam.y = (tx + ty + 1) * HH - lift; };
  R.pan = (dx, dy) => { R.cam.x = clamp(R.cam.x - dx / R.disp, -N * HW, N * HW); R.cam.y = clamp(R.cam.y - dy / R.disp, -260, N * TH); R.anchor = null; };
  R.toTile = (px, py) => { const X = R.cam.x + (px - canvas.width / 2) / R.disp, Y = R.cam.y + (py - canvas.height / 2) / R.disp, x = Math.floor((X / HW + Y / HH) / 2), y = Math.floor((Y / HH - X / HW) / 2); return inb(x, y) ? { x, y } : null; };
  const SX = (wx) => Math.round(wx - R.cam.x + R.lw / 2), SY = (wy) => Math.round(wy - R.cam.y + R.lh / 2);
  const wpos = (tx, ty, z = 0) => [(tx - ty) * HW, (tx + ty) * HH - z];   // world-screen position of a map point (tile units)

  // ---------------------------------------------------------------- the terrain bake
  function groundKey(S, x, y, season) {
    const W = S.world, t = idx(x, y), v = Math.floor(hash2(x, y, 1) * 4), gnd = W.ground[t];
    const mask = pred => (pred(x + 1, y) ? 1 : 0) | (pred(x, y + 1) ? 2 : 0) | (pred(x - 1, y) ? 4 : 0) | (pred(x, y - 1) ? 8 : 0);
    if (gnd === G.WATER) { const m = mask((a, b) => !inb(a, b) || W.ground[idx(a, b)] === G.WATER || W.ground[idx(a, b)] === G.MOUNT) ^ 15; if (W.sea[t]) { const dep = clamp(Math.floor((y - W.coastY[x]) / 3), 0, 3); return [`s${m}.${dep}.${v}.${season}`, () => A.groundTile('sea', v, season, { mask: m, frame: 0, depth: dep }), m]; } return [`w${m}.${season}`, () => A.groundTile('water', 0, season, { mask: m, frame: 0 }), m]; }
    if (W.apt[t]) { const e = W.apt[t] === 2 ? (y === S.P.air.runwayY ? -1 : 1) : 0; return [`rw${W.apt[t]}.${e}`, () => A.groundTile('runway', v, season, { stage: W.apt[t], edge: e })]; }
    if (W.rail[t] === 1 && !W.road[t]) { const m = mask((a, b) => inb(a, b) && W.rail[idx(a, b)] > 0); const ov = (S.civ.status !== 'living' && S.year - (W.roadUsed[t] || 0) > 30) || (S.civ.status === 'living' && !S.P.railC[t]); return [`rl${m}.${W.railEra[t]}.${ov ? 1 : 0}.${season}`, () => A.groundTile('rail', v, season, { mask: m, era: W.railEra[t], overgrown: ov })]; }
    if (W.road[t]) {
      const lv = W.road[t], m = mask((a, b) => inb(a, b) && W.road[idx(a, b)] > 0 && W.ground[idx(a, b)] !== G.MOUNT), over = S.year - W.roadUsed[t] > 40 && S.civ.status !== 'living' || (S.civ.status === 'living' && (S.year - W.roadUsed[t] > 80 && lv <= 2 || W.roadGen[t] !== S.civ.n));   // roads of earlier peoples are overgrown until adopted
      return [`d${lv}.${m}.${v}.${over ? 1 : 0}.${season}`, () => A.groundTile('road', v, season, { level: lv, mask: m, overgrown: over })];
    }
    if (gnd === G.ROCK) return [`r${v}.${W.quarried[t]}.${season}`, () => A.groundTile(W.quarried[t] ? 'pit' : 'rock', v, season)];
    const bi = W.bld[t];
    if (bi >= 0) {
      const b = S.buildings[bi];
      if (b.type === 'farm') {
        let st = 0; const m = S.month;
        if (b.done) st = b.fallow ? 5 : b.abandoned ? 6 : (W.soil[t] * W.fert[t] < 0.2 ? 4 : m < 1 ? 0 : m < 3 ? 1 : m < 6 ? 2 : m < 9 ? 3 : 4);
        const orient = (b.v >> 1) & 1, crop = (b.v + (b.civ || 1)) % 3, ditch = b.v % 5 === 0 ? 1 : b.v % 7 === 0 ? 2 : 0;   // every field has its own furrow direction, crop and channel
        return [`f${st}.${Math.min(6, b.era)}.${v}.${season}.${orient}${crop}${ditch}`, () => A.groundTile('farm', v, season, { stage: st, era: Math.max(1, b.era), orient, crop, ditch })];
      }
      if (b.type === 'shelter' || (b.type === 'house' && b.era <= 1) || b.type === 'park') return [`g${v}.${season}`, () => A.groundTile('grass', v, season)];
      return [`p${b.era}.${b.done ? 1 : 0}.${v}`, () => A.groundTile('plot', v, season, { era: b.era, done: b.done })];
    }
    if (gnd === G.GRASS && W.seaDist[t] === 1 && !W.farmed[t]) { const m = mask((a, b) => inb(a, b) && W.sea[idx(a, b)] > 0); return [`be${m}.${v}.${season}`, () => A.groundTile('beach', v, season, { mask: m })]; }
    if (W.farmed[t] === 2) return [`f6.1.${v}.${season}`, () => A.groundTile('farm', v, season, { stage: 6, era: 3 })];
    if (W.burnt[t] > 0) { const fade = Math.round((15 - W.burnt[t]) / 15 * 8) / 10; return [`b${v}.${fade}.${season}`, () => A.groundTile('burnt', v, season, { fade })]; }
    if (W.flood[t] && S.t - S.lastFlood < 30) return [`m${v}.${season}`, () => A.groundTile('mud', v, season)];
    return [`g${v}.${season}`, () => A.groundTile('grass', v, season)];
  }
  function bakeTerrain(S, season) {
    if (!R.bake) { R.bake = mkCanvas(BX0 * 2, N * TH + BY0 + 60); }
    for (const _ of bakeSteps(S, season, R.bake));
  }
  // (A9 performance) the bake as steps (one per diagonal), so that a rebuild after a small change of the land can be spread over several frames into a back buffer
  function* bakeSteps(S, season, bc) {
    const W = S.world, bk = bc.getContext('2d'); bk.imageSmoothingEnabled = false; bk.clearRect(0, 0, bc.width, bc.height);
    // the diorama slab under the two front edges
    const L = [BX0 - N * HW, BY0 + N * HH], Bm = [BX0, BY0 + N * TH], Rr = [BX0 + N * HW, BY0 + N * HH], dep = 26;
    for (const [a, b, c1, c2] of [[L, Bm, 0x6a4a32, 0x4a3426], [Bm, Rr, 0x553a28, 0x3a2a1e]]) {
      const gr = bk.createLinearGradient(0, a[1], 0, a[1] + dep + 40); gr.addColorStop(0, hex(c1)); gr.addColorStop(1, hex(c2)); bk.fillStyle = gr;
      bk.beginPath(); bk.moveTo(a[0], a[1]); bk.lineTo(b[0], b[1]); bk.lineTo(b[0], b[1] + dep); bk.lineTo(a[0], a[1] + dep); bk.closePath(); bk.fill();
      bk.strokeStyle = 'rgba(0,0,0,0.18)'; for (let k = 6; k < dep; k += 7) { bk.beginPath(); bk.moveTo(a[0], a[1] + k); bk.lineTo(b[0], b[1] + k); bk.stroke(); }
      bk.fillStyle = hex(mul(0x5ea438, 0.8)); bk.beginPath(); bk.moveTo(a[0], a[1]); bk.lineTo(b[0], b[1]); bk.lineTo(b[0], b[1] + 3); bk.lineTo(a[0], a[1] + 3); bk.closePath(); bk.fill();
    }
    for (let d = 0; d <= 2 * N - 2; d++) { yield; for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
      const y = d - x, t = idx(x, y), bx = (x - y) * HW + BX0, by = (x + y) * HH + BY0;
      if (W.ground[t] === G.MOUNT) {
        const h = W.height[t], v = Math.floor(hash2(x, y, 3) * 7), stream = W.stream[t], lower = (a, b) => inb(a, b) && (W.ground[idx(a, b)] !== G.MOUNT || W.height[idx(a, b)] < h);
        const falls = stream ? ((lower(x, y + 1) && (W.stream[idx(x, Math.min(N - 1, y + 1))] || W.ground[idx(x, Math.min(N - 1, y + 1))] === G.WATER) ? 1 : 0)) : 0;
        const cave = x === W.cave.x && y === W.cave.y, tun = W.tunnel[t] ? Math.min(6, Math.max(3, W.railEra[t] || 3)) : 0, mined = W.mined[t] > 0 ? 1 : 0;
        const spr = cached(`mt${h}.${v}.${season}.${stream}.${falls}.${cave ? 1 : 0}.${tun}.${mined}`, () => A.mountainSprite(h, v, season, stream ? 'stream' : 'rock', { falls, cave, fire: false, tunnel: tun, mined }));
        bk.drawImage(spr.c, bx - spr.ox, by - spr.oy);
        if (!stream && !cave && h <= 15 && hash2(x, y, 9) > 0.45) { const lv = 1 + Math.floor(hash2(x, y, 10) * 3), k = h <= 6 && hash2(x, y, 12) > 0.6 ? 'broad' : 'conifer', ts = cached(`t${k}.${lv}.${season}.${x % 3}`, () => A.treeSprite(lv, k, x % 3, season)); bk.drawImage(ts, bx - A.TREE_AX + Math.round((hash2(x, y, 11) - 0.5) * 6), by + HH - h * A.LV - A.TREE_AY + 2); }
        continue;
      }
      const [key, make] = groundKey(S, x, y, season);
      bk.drawImage(cached('gt' + key, make), bx - HW, by - A.TOP);
      if (W.ruin[t] === 2) bk.drawImage(cached(`fd${Math.floor(hash2(x, y, 3) * 3)}`, () => A.foundationSprite(Math.floor(hash2(x, y, 3) * 3))), bx - HW, by - A.TOP);
      if (W.ground[t] === G.GRASS && W.bld[t] < 0 && !W.road[t] && !W.tree[t]) {
        if (W.ruin[t] === 1 && (W.ruinEra[t] <= 2 || !ruinShellOf(S, t))) { const age = S.year - W.ruinYear[t], vv = Math.floor(hash2(x, y, 3) * 5); bk.drawImage(cached(`ru${vv}.${Math.floor(age / 25)}.${season}`, () => A.ruinSprite(W.ruinKind[t], vv, age, season)), bx - 12, by + HH - 12); }
        else if (W.burnt[t] > 0 && hash2(x, y, 4) > 0.45) { const vv = hash2(x, y, 5) > 0.5 ? 1 : 0; bk.drawImage(cached(`sn${vv}`, () => A.snagSprite(vv)), bx - 6, by + HH - 19); }
        else if (S.year - W.clearedYear[t] < 40 && W.clearedYear[t] > -9000 && W.ruin[t] === 0 && hash2(x, y, 6) > 0.5 && !S.P.city[t]) { const vv = hash2(x, y, 7) > 0.5 ? 1 : 0; bk.drawImage(cached(`st${vv}`, () => A.stumpSprite(vv)), bx - 6, by + HH - 8); }
      }
    } }
  }
  // a mask of the water (and, in the rainy neon city, the streets) in bake coordinates: where lights are reflected
  function bakeWaterMask(S) {
    const W = S.world, wet = S.era >= 6 && S.civ.status === 'living';
    if (!R.waterMask) R.waterMask = mkCanvas(R.bake.width, R.bake.height);
    const m = R.waterMask, g2 = m.getContext('2d'); g2.clearRect(0, 0, m.width, m.height); g2.fillStyle = '#fff';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = idx(x, y); if (!(W.ground[t] === G.WATER || (wet && W.road[t] >= 2))) continue;
      const bx = (x - y) * HW + BX0, by = (x + y) * HH + BY0; g2.beginPath(); g2.moveTo(bx, by); g2.lineTo(bx + HW, by + HH); g2.lineTo(bx, by + TH); g2.lineTo(bx - HW, by + HH); g2.closePath(); g2.fill();
    }
  }
  function ruinShellOf(S, t) { const k = S.world.lastBld[t]; if (k < 0) return null; const b = S.buildings[k]; return b && b.ruined && !b.gone && (b.era || 0) >= 3 ? b : null; }

  // ---------------------------------------------------------------- static objects per tile (rebuilt when the world changes)
  function treeKind(S, x, y) {
    const W = S.world, t = idx(x, y), r = hash2(x, y, 21);
    if (W.waterDist[t] <= 2 && r > 0.55) return r > 0.8 ? 'bamboo' : 'palm';
    if (y - W.foot[x] < 4 || (W.fert[t] < 0.35 && r > 0.4)) return 'conifer';
    if (r > 0.94) return 'blossom';
    return 'broad';
  }
  function buildOps(S, season) {
    const W = S.world, P = S.P, ops = new Array(N * N), era = S.era, live = S.civ.status === 'living';
    const add = (t, o) => { (ops[t] || (ops[t] = [])).push(o); };
    const img = (t, c, wx, wy, e, extra) => add(t, Object.assign({ c, e: e || null, sx: 0, sy: 0, sw: c.width, sh: c.height, wx, wy }, extra || {}));
    R.emitters = []; R.tops = []; R.shadowers = []; R.holos = []; const topOf = new Map();
    // trees, boulders, street furniture
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = idx(x, y), [wx, wy] = wpos(x + 0.5, y + 0.5);
      if (W.ground[t] === G.GRASS && W.bld[t] < 0 && W.tree[t] > 0 && !W.road[t] && !W.rail[t] && !W.apt[t]) {
        const k = treeKind(S, x, y), lv = W.tree[t], vv = Math.floor(hash2(x, y, 9) * 3), spr = cached(`t${k}.${lv}.${season}.${vv}`, () => A.treeSprite(lv, k, vv, season));
        img(t, spr, wx - A.TREE_AX + Math.round((hash2(x, y, 13) - 0.5) * 6), wy - A.TREE_AY + 2 + Math.round((hash2(x, y, 14) - 0.5) * 3));
      } else if (W.ground[t] === G.ROCK && !W.quarried[t] && !W.road[t]) { const vv = Math.floor(hash2(x, y, 8) * 4), spr = cached(`bo${vv}.${season}`, () => A.boulderSprite(vv, season)); img(t, spr.c, wx - spr.ox, wy - HH - spr.oy); }
      // lamps along streets (the street's own era), traffic lights at junctions, telephone poles in the 1980s
      const lv = W.road[t];
      if (lv >= 3 && W.ground[t] !== G.WATER) {
        const nb = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => inb(x + dx, y + dy) && W.road[idx(x + dx, y + dy)] > 0), n = nb.filter(Boolean).length;
        const kind = LAMP[lv];
        if (n >= 3 && lv >= 5) { add(t, { signal: true, wx: wx - 5 + HW * 0.5, wy: wy - 29 - HH * 0.2, x, y }); }
        else if ((x * 3 + y * 5) % 3 === 0 && n <= 2) {
          const side = !nb[1] ? [0, 0.42] : !nb[0] ? [0.42, 0] : !nb[3] ? [0, -0.42] : [-0.42, 0], [lx, ly] = wpos(x + 0.5 + side[0], y + 0.5 + side[1]);
          const p = cached(`lp${kind}.${(x + y) % 2}`, () => A.propSprite(kind, (x + y) % 2));
          add(t, { c: p.c, e: p.e, sx: 0, sy: 0, sw: p.c.width, sh: p.c.height, wx: lx - p.ax, wy: ly - p.ay, lamp: lv, glow: { x: lx, y: ly - 4, r: lv >= 6 ? 18 : 15, k: lv === 7 ? ((x + y) % 2 ? 'cyan' : 'pink') : lv >= 6 ? 'cool' : 'warm' } });
          if (lv === 5 && (x + y) % 2 === 0) { const q = cached('pole', () => A.propSprite('pole')), [qx, qy] = wpos(x + 0.5 - side[0], y + 0.5 - side[1]); img(t, q.c, qx - q.ax, qy - q.ay); }
        }
      }
      // bridges, elevated railways, the highway
      if (W.ground[t] === G.WATER && (W.road[t] || W.rail[t])) {
        const isRail = W.rail[t] && !W.road[t], axisX = (inb(x + 1, y) && (W.road[idx(x + 1, y)] || W.rail[idx(x + 1, y)])) || (inb(x - 1, y) && (W.road[idx(x - 1, y)] || W.rail[idx(x - 1, y)]));
        const be = isRail ? Math.min(7, (W.railEra[t] || 3) + 1) : W.bridge[t] || 2, mid = (hash2(x, y, 1) > 0.5 ? 1 : 0);
        const spr = cached(`br${isRail ? 'r' : 'd'}${be}.${axisX ? 'x' : 'y'}.${mid}`, () => bridgeSprite(be, axisX, isRail, mid));
        img(t, spr.c, wx - spr.ox, wy - HH - spr.oy, spr.e ? spr.e[0] : null);
      }
      if (W.rail[t] === 2) { const ax = P.railC[t] === 2, e = W.railEra[t], spr = cached(`vi${e}.${ax ? 'x' : 'y'}.${(x + y) % 2}`, () => deckSprite(e, ax, RAIL_Z, (x + y) % 2 === 0, true)); img(t, spr.c, wx - spr.ox, wy - HH - spr.oy, spr.e ? spr.e[0] : null); }
      if (W.dock[t]) { const spr = cached(`dk${W.dock[t]}.${x % 4}`, () => dockSprite(W.dock[t], x % 4)); img(t, spr.c, wx - spr.ox, wy - HH - spr.oy, spr.e ? spr.e[0] : null); }
      if (W.hwy[t]) { const e = W.hwy[t], spr = cached(`hw${e}.${x % 3}`, () => deckSprite(e, true, HWY_Z, x % 3 === 0, false)); img(t, spr.c, wx - spr.ox, wy - HH - spr.oy, spr.e ? spr.e[0] : null); }
    }
    // the cave: firelight in the first eras, a heritage marker later
    { const cv = W.cave, t = idx(cv.x, Math.min(N - 1, cv.y + 1)), [wx, wy] = wpos(cv.x + 0.5, cv.y + 1.15);
      if (live && era <= 1) add(t, { fire: true, wx: wx - 5, wy: wy - 12, glow: { x: wx, y: wy - 4, r: 26, k: 'warm' } });
      else if (era >= 3) { const spr = cached(`her${Math.min(era, 6)}`, () => heritageSprite(Math.min(era, 6))), [hx, hy] = wpos(cv.x, cv.y + 1); img(t, spr.c, hx - spr.ox, hy - spr.oy, spr.e ? spr.e[0] : null); } }
    // buildings (sliced into half-tile columns, each drawn with the front tile it stands over), ruins of later eras as broken shells
    for (const b of S.buildings) {
      if (b.waiting) continue;
      let spr, key;
      if (b.ruined) {
        if (b.gone) continue; const t0 = idx(b.x, b.y); if (W.lastBld[t0] !== b.id || W.ruin[t0] !== 1 || (b.era || 0) < 3) continue;
        const age = Math.floor((S.year - (b.ruinedYear || S.year)) / 30); key = `ru.${b.type}.${b.era}.${b.v % 6}.${age}`; spr = cached(key, () => buildingSprite(b.type, b.era, b.v % 6, b.w, b.d, { ruin: age * 30 }));
      } else {
        const prog = b.done ? 1 : Math.max(0.04, Math.round(b.progress * 8) / 8), raze = b.razing ? Math.min(0.95, Math.ceil(b.razing * 4) / 4) : 0, wear = b.cond > 0.6 ? 0 : b.cond > 0.3 ? 1 : 2, ab = b.abandoned && b.type !== 'farm' ? 1 : 0;
        key = `b.${b.type}.${b.era}.${b.v % 6}.${prog}.${raze}.${wear}.${ab}`; spr = cached(key, () => buildingSprite(b.type, b.era, b.v % 6, b.w, b.d, { progress: prog, raze, wear, ab: !!ab }));
      }
      if (b.type === 'farm' && b.v % 3 !== 0 && b.era < 6) continue;   // most fields have no hut
      sliceBuilding(b, spr, add);
      if (!b.ruined && b.type !== 'farm' && b.type !== 'park') { R.shadowers.push({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d, h: spr.top || spr.h * 0.5 }); topOf.set(b.id, spr.top || spr.h * 0.5); }
      if (!b.ruined && b.done && !b.abandoned) emittersFor(S, b, spr);
      if (b.type === 'park' && !b.ruined && b.era <= 5) for (const [dx, dy] of [[0.25, 0.3], [1.55, 0.35], [0.4, 1.6], [1.6, 1.5]]) { const x = b.x + dx, y = b.y + dy, t = idx(Math.floor(x), Math.floor(y)), k = hash2(b.id, dx * 10, 3) > 0.7 ? 'blossom' : 'broad', s2 = cached(`t${k}.2.${season}.1`, () => A.treeSprite(2, k, 1, season)), [wx, wy] = wpos(x, y); img(t, s2, wx - A.TREE_AX, wy - A.TREE_AY + 2); }
      if (b.type === 'shelter' && b.done && !b.ruined && b.era <= 1) { const t = idx(b.x + 1, Math.min(N - 1, b.y + b.d)), [wx, wy] = wpos(b.x + 1, b.y + b.d + 0.35); add(t, { fire: true, wx: wx - 5, wy: wy - 12, glow: { x: wx, y: wy - 4, r: 22, k: 'warm' }, need: b }); }
      if ((b.type === 'tower' || b.type === 'landmark' || b.type === 'port') && b.done && !b.ruined) R.tops.push({ b, z: spr.top });
    }
    // 2088: sky bridges between neighbouring megatowers
    if (era >= 6) { const tw = S.buildings.filter(b => b.type === 'tower' && b.done && !b.ruined && b.era >= 6); for (const a of tw) for (const c of tw) { if (c.x === a.x + 5 && c.y === a.y) { const t = idx(a.x + 4, a.y + 3), spr = cached('sky.x', () => skyBridge(true)), [wx, wy] = wpos(a.x + 3.6, a.y + 1.6); img(t, spr.c, wx - spr.ox, wy - spr.oy, spr.e ? spr.e[0] : null); } if (c.y === a.y + 5 && c.x === a.x) { const t = idx(a.x + 3, a.y + 4), spr = cached('sky.y', () => skyBridge(false)), [wx, wy] = wpos(a.x + 1.6, a.y + 3.6); img(t, spr.c, wx - spr.ox, wy - spr.oy, spr.e ? spr.e[0] : null); } } }
    // 2088: monumental holograms beside the tallest towers, on a plaza and on the waterfront (in the depth order: towers in front hide them)
    if (era >= 6 && live) {
      const tall = S.buildings.filter(b => b.done && !b.ruined && !b.abandoned && (b.type === 'tower' || b.type === 'landmark' || b.type === 'port') && (b.era || 0) >= 6).sort((a, c) => (topOf.get(c.id) || 0) - (topOf.get(a.id) || 0));
      // placements: the face beside the tallest tower (screen-left), the dancer on the plaza in front of the skyline, the hand and the
      // mask on the flanks; projections of light, they are drawn over the city (fxAndSky), not hidden by it
      let cxm = 0, cym = 0, nb = 0; for (const b of S.buildings) if (b.done && !b.ruined && b.type !== 'farm') { cxm += b.x + b.w / 2; cym += b.y + b.d / 2; nb++; } cxm /= nb || 1; cym /= nb || 1;   // the city's centre (where the camera looks)
      const top5 = tall.slice(0, 9).sort((a, c) => Math.hypot(a.x + 2 - cxm, a.y + 2 - cym) - Math.hypot(c.x + 2 - cxm, c.y + 2 - cym)).slice(0, 6), front = top5.slice().sort((a, c) => (c.x + c.y) - (a.x + a.y))[0];
      const put = (b, design, pal, x, y, zf, mirror, scale = 1) => { if (!b) return; R.holos.push({ design, palette: pal, x, y, z: Math.round((topOf.get(b.id) || 200) * zf), mirror, seed: b.id % 17, beam: zf > 0, scale }); };
      // the face floats above the middle of the skyline, larger than any tower's crown
      if (top5[0]) R.holos.push({ design: 'face', palette: 0, x: cxm + 0.5, y: cym - 2.5, z: Math.round((topOf.get(top5[0].id) || 300) * 0.22), mirror: false, seed: 4, beam: true, scale: 1.3 });
      if (front && front !== top5[0]) put(front, 'dancer', 1, front.x + front.w / 2 + 0.6, front.y + front.d + 1.4, 0, false, 1.35);
      else if (top5[1]) put(top5[1], 'dancer', 1, top5[1].x + top5[1].w / 2 + 0.6, top5[1].y + top5[1].d + 1.4, 0, false, 1.35);
      const rest = top5.filter(b => b !== top5[0] && b !== front);
      if (rest[0]) put(rest[0], 'hand', 2, rest[0].x + rest[0].w + 0.9, rest[0].y + 0.2, 0.3, true, 1.2);
      const far = tall.slice(0, 12).filter(b => !top5.slice(0, 3).includes(b)).sort((a, c) => Math.hypot(c.x - cxm, c.y - cym) - Math.hypot(a.x - cxm, a.y - cym))[0];
      if (far && Math.hypot(far.x + 2 - cxm, far.y + 2 - cym) > 12) put(far, 'mask', 3, far.x - 0.4, far.y + far.d + 0.4, 0.5, false, 1.0);   // only at the edge of the city
      // the waterfront: a kneeling figure offering a glowing orb to the promenade
      const P2 = S.P, mx = clamp(P2.xR + 4, 0, N - 1), cy0 = Math.floor(W.coastY[mx]) - 2;
      if (tall.length >= 2) R.holos.push({ design: 'offer', palette: 1, x: mx + 0.5, y: cy0 + 0.5, z: 0, mirror: false, seed: 9, beam: false, scale: 1.3 });
    }
    R.ops = ops;
  }
  function sliceBuilding(b, spr, add) {
    const x0 = b.x, y0 = b.y, x1 = b.x + b.w - 1, y1 = b.y + b.d - 1, [wx, wy] = wpos(x0, y0), left = wx - spr.ox, top = wy - spr.oy;
    const kmin = x0 - y1 - 1, kmax = x1 - y0;
    for (let k = kmin; k <= kmax; k++) {
      let s0 = k * HW, s1 = (k + 1) * HW;                           // world-screen x range of the slice
      if (k === kmin) s0 = left; if (k === kmax) s1 = left + spr.w;
      const sx = Math.max(0, Math.round(s0 - left)), sw = Math.min(spr.w, Math.round(s1 - left)) - sx; if (sw <= 0) continue;
      const tile = (k + 0.5 < x1 - y1) ? idx(clamp(k + 1 + y1, x0, x1), y1) : idx(x1, clamp(x1 - k, y0, y1));
      add(tile, { c: spr.c, e: spr.e, sx, sy: 0, sw, sh: spr.h, wx: left + sx, wy: top, bld: b });
    }
  }
  function emittersFor(S, b, spr) {
    const era = b.era, [cx, cy] = wpos(b.x + b.w / 2, b.y + b.d / 2);
    if ((b.type === 'house' || b.type === 'shelter') && era <= 2 && b.occ > 0) R.emitters.push({ x: cx, y: cy - (spr.top || 14) + 2, k: 0, b });
    if (b.type === 'workshop' && era <= 2) R.emitters.push({ x: cx + 6, y: cy - (spr.top || 20), k: 1, b });
    if (b.type === 'factory' && era === 3) for (const [dx, dy, h] of [[3.2, 0.6, 72], [3.3, 1.5, 84], [2.7, 3.3, 60]]) { const [x, y] = wpos(b.x + dx, b.y + dy, h); R.emitters.push({ x, y, k: 2, b }); }
    if (b.type === 'factory' && era === 4) { const [x, y] = wpos(b.x + 3.2, b.y + 3.1, 92); R.emitters.push({ x, y, k: 3, b }); }
    if (b.type === 'factory' && era === 6) for (const [dx, dy] of [[3.2, 0.7], [0.8, 3.2]]) { const [x, y] = wpos(b.x + dx, b.y + dy, 60); R.emitters.push({ x, y, k: 3, b }); }
  }
  // ---------------------------------------------------------------- infrastructure sprites
  function bridgeSprite(be, axisX, rail, mid) {   // be: era + 1 of the crossing
    const e = be - 1, z = DECK[be] || 4, B = Sprite(1, 1, 60, { pad: 2 }), L = (a0, a1, w0, w1, z0, h, c, p) => axisX ? B.box(a0, w0, z0, a1 - a0, w1 - w0, h, c, p) : B.box(w0, a0, z0, w1 - w0, a1 - a0, h, c, p);
    if (e <= 1) { L(0, 1, 0.15, 0.85, z - 1, 1.2, 0x9a7446, p => (p.face === 0 && Math.floor((axisX ? p.u : p.v) * 8) % 2 ? 0x8a6440 : 0x9e784a)); for (const a of [0.1, 0.9]) for (const w of [0.18, 0.82]) L(a - 0.04, a + 0.04, w - 0.04, w + 0.04, -4, z + 4, 0x6a4a2c); L(0, 1, 0.12, 0.16, z, 3, 0x7a5432); L(0, 1, 0.84, 0.88, z, 3, 0x7a5432); }
    else if (e === 2) { L(0, 1, 0.1, 0.9, -4, z + 4, 0x9a948a, p => { if (p.face === 0) return ((Math.floor(p.u * 6) + Math.floor(p.v * 6)) & 1) ? 0xa8a090 : 0x9a948a; const a = (axisX ? p.u : p.v) % 1, arch = Math.hypot(a - 0.5, (p.zr - 0) / 7) < 0.36; return arch ? -1 : ((Math.floor(p.z) % 3 === 0) ? 0x8a847a : 0xa29b8e); }); L(0, 1, 0.08, 0.14, z, 2.5, 0x8e887c); L(0, 1, 0.86, 0.92, z, 2.5, 0x8e887c); }
    else if (e === 3) { L(0, 1, 0.12, 0.88, z - 1.5, 1.5, 0x3a3a3c); for (const w of [0.12, 0.84]) L(0, 1, w, w + 0.04, z, 9, 0x3a4440, p => { if (p.face === 0) return undefined; const a = ((axisX ? p.u : p.v) * 4) % 1, zz = p.zr / 9; return (Math.abs(a - zz) < 0.12 || Math.abs(a - (1 - zz)) < 0.12 || zz > 0.88 || zz < 0.12) ? 0x3a4440 : -1; }); L(0.46, 0.54, 0.4, 0.6, -4, z + 2, 0x8a847a); }
    else if (e === 4) { L(0, 1, 0.08, 0.92, z - 2, 2.5, 0xb8b4aa); L(0.42, 0.58, 0.25, 0.75, -4, z + 2, 0xa8a49a); L(0, 1, 0.08, 0.12, z, 2.5, 0xd8d4c8); L(0, 1, 0.88, 0.92, z, 2.5, 0xd8d4c8); }
    else if (e === 5) { L(0, 1, 0.06, 0.94, z - 2, 2.5, 0xd8dce0); L(0, 1, 0.06, 0.1, z, 2, 0xe8ecf0); L(0, 1, 0.9, 0.94, z, 2, 0xe8ecf0); if (mid) { L(0.45, 0.55, 0.45, 0.55, -4, 46, 0xe8ecf0); for (let k = 1; k < 6; k++) { L(0.48 - k * 0.09, 0.5 - k * 0.09 + 0.01, 0.07, 0.09, z, 40 - k * 7, 0xd0d4d8, p => (p.zr > 40 - k * 7 - 1.5 ? 0xd0d4d8 : -1)); L(0.5 + k * 0.09, 0.52 + k * 0.09, 0.91, 0.93, z, 40 - k * 7, 0xd0d4d8, p => (p.zr > 40 - k * 7 - 1.5 ? 0xd0d4d8 : -1)); } } }
    else { L(0, 1, 0.06, 0.94, z - 2, 2.5, 0x2a2838, p => (p.face ? [0x3a3848, 0xff3cc8] : 0x2a2838)); L(0, 1, 0.06, 0.1, z, 2, 0x3a3848, () => [0x3a3848, 0x3cf0ff]); L(0, 1, 0.9, 0.94, z, 2, 0x3a3848, () => [0x3a3848, 0x3cf0ff]); L(0.42, 0.58, 0.3, 0.7, -4, z + 2, 0x2a2838); }
    if (rail) { L(0, 1, 0.3, 0.34, z, 0.6, 0x8a8e94); L(0, 1, 0.66, 0.7, z, 0.6, 0x8a8e94); }
    return finish(B, { edges: false });
  }
  function deckSprite(e, axisX, z, pillar, rail) {   // elevated railway viaduct or highway segment
    const B = Sprite(1, 1, z + 14, { pad: 2 }), L = (a0, a1, w0, w1, z0, h, c, p) => axisX ? B.box(a0, w0, z0, a1 - a0, w1 - w0, h, c, p) : B.box(w0, a0, z0, w1 - w0, a1 - a0, h, c, p);
    const cy = e >= 6, base = cy ? 0x2a2838 : 0xc8c8c0, side = cy ? () => [0x3a3848, rail ? 0x3cf0ff : 0xff3cc8] : undefined;
    if (pillar) L(0.42, 0.58, 0.32, 0.68, 0, z - 2, cy ? 0x22202e : 0xb0b0a8, p => (cy && p.face && Math.floor(p.zr) % 6 === 0 ? [0x2a2838, 0xb070ff] : undefined));
    L(0, 1, rail ? 0.18 : 0.04, rail ? 0.82 : 0.96, z - 2, 2.5, base, p => (p.face === 0 ? (rail ? (Math.abs((axisX ? p.v : p.u) - 0.5) % 0.34 < 0.05 ? 0x8a8e94 : (cy ? 0x2e2c3e : 0x9a968e)) : (Math.abs((axisX ? p.v : p.u) - 0.5) < 0.03 && Math.floor((axisX ? p.u : p.v) * 4) % 2 ? (cy ? 0x3cf0ff : 0xf0f0ec) : (cy ? 0x2a2838 : 0x5a5c60))) : side ? side() : undefined));
    L(0, 1, rail ? 0.16 : 0.02, rail ? 0.2 : 0.06, z + 0.5, 2, cy ? 0x3a3848 : 0xe0e0d8, side); L(0, 1, rail ? 0.8 : 0.94, rail ? 0.84 : 0.98, z + 0.5, 2, cy ? 0x3a3848 : 0xe0e0d8, side);
    return finish(B, { edges: false });
  }
  // harbour quays and piers by era (W.dock = era + 1): wooden jetties, stone quays with derricks, concrete quays with gantry cranes and
  // container stacks, neon quays of 2088. A dock tile is a sea tile against the shore (the land is behind it, towards -y).
  function dockSprite(L, k) {
    const e = L - 1, B = Sprite(1, 1, 80, { pad: 2 });
    if (e <= 2) {   // a wooden jetty on posts
      for (const [x, y] of [[0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]]) B.box(x - 0.04, y - 0.04, -4, 0.08, 0.08, 7, 0x5a3e26);
      B.box(0.1, 0.0, 2, 0.8, 0.9, 1, 0x9a7446, p => (p.face === 0 && Math.floor(p.v * 8) % 2 ? 0x8a6440 : 0xa27c4c));
      if (k === 1) B.box(0.75, 0.75, 3, 0.1, 0.1, 3, 0x6a4a30);
      return finish(B, { edges: false });
    }
    if (e === 3) {   // a stone quay, bollards, a timber derrick, crates and barrels
      B.box(0, 0, -4, 1, 1, 7.5, 0x8a847a, p => (p.face === 0 ? ((Math.floor(p.u * 4) + Math.floor(p.v * 4)) & 1 ? 0x9a948a : 0x8e887e) : stoneC(p)));
      B.box(0.15, 0.82, 3.5, 0.1, 0.1, 1.5, 0x2a2a2a); B.box(0.75, 0.82, 3.5, 0.1, 0.1, 1.5, 0x2a2a2a);
      if (k === 0) { B.box(0.45, 0.25, 3.5, 0.1, 0.1, 26, 0x6a4a30); B.box(0.5, 0.3, 26, 0.06, 0.9, 0.8, 0x6a4a30); B.box(0.52, 1.1, 14, 0.02, 0.02, 12, 0x3a3a3a); }
      if (k === 2) { for (const [x, y, c] of [[0.15, 0.15, 0x9a6a3a], [0.42, 0.15, 0x8a5a32], [0.15, 0.42, 0xa87a4a]]) B.box(x, y, 3.5, 0.24, 0.24, 3, c); B.cyl(0.7, 0.3, 3.5, 0.1, 3, 0x7a4a2a); }
      return finish(B, { edges: false });
    }
    if (e <= 5) {   // a concrete quay: a yellow edge line, containers, a gantry crane every few tiles, lights
      B.box(0, 0, -4, 1, 1, 8, 0xb8b4aa, p => (p.face === 0 ? (p.v > 0.86 ? 0xe8c030 : hash2(p.sx, p.sy, 3) > 0.5 ? 0xc4c0b6 : 0xbab6ac) : 0xa8a49a));
      if (k === 1 || k === 3) { const cs = [0xd8483a, 0x3a7ad8, 0xe8a030, 0x3aa860, 0xe8e4d8]; for (let s = 0; s < 2; s++) B.box(0.1, 0.12 + s * 0.36, 4, 0.8, 0.3, 3 + ((k + s) % 2) * 3, cs[(k + s * 2) % 5], p => (p.face && Math.floor(p.zr) % 2 ? 0x2a2a2a : undefined)); }
      if (k === 0) { const c1 = e === 5 ? 0xe8eaee : 0xd8482a, c2 = e === 5 ? 0x3a7ad8 : 0xf0f0ec; for (const x of [0.12, 0.8]) B.box(x, 0.2, 4, 0.08, 0.08, 40, c1, p => (Math.floor(p.zr / 4) % 2 ? c1 : c2)); B.box(0.08, -0.4, 44, 0.84, 2.2, 2.5, c1, p => (p.face ? [c1, Math.floor(p.u * 8) % 2 ? 0xff4040 : 0] : c1)); B.box(0.4, 1.2, 30, 0.2, 0.2, 14, 0x3a3a3a); }
      if (k === 2) { B.box(0.48, 0.15, 4, 0.04, 0.04, 14, 0x9aa0a8); B.box(0.44, 0.12, 18, 0.12, 0.12, 0.8, 0xe8f4ff, () => [0xe8f4ff, 0xffe8b0]); }
      return finish(B, { edges: false });
    }
    // 2088: a dark quay with a cyan edge light, magenta bollards, a white crane with light bands, a hologram buoy
    B.box(0, 0, -4, 1, 1, 8, 0x2a2838, p => (p.face === 0 ? (p.v > 0.88 ? [0x2a2838, 0x3cf0ff] : 0x2e2c3e) : (p.zr > 6.5 ? [0x2a2838, 0x3cf0ff] : 0x24222e)));
    for (const x of [0.2, 0.8]) B.box(x, 0.86, 4, 0.08, 0.08, 1.5, 0x3a3848, () => [0x3a3848, 0xff3cc8]);
    if (k === 0) { for (const x of [0.15, 0.8]) B.box(x, 0.2, 4, 0.08, 0.08, 46, 0xe8ecf4, p => (Math.floor(p.zr) % 8 === 0 ? [0xe8ecf4, 0xb070ff] : 0xe8ecf4)); B.box(0.1, -0.5, 50, 0.8, 2.4, 2.5, 0xe8ecf4, p => (p.face ? [0xd8dce4, Math.floor(p.u * 6) % 2 ? 0x3cf0ff : 0] : 0xe8ecf4)); }
    if (k === 2) { B.box(0.3, 0.2, 4, 0.4, 0.4, 5, 0x3a3848, p => (p.face ? [0x2a3a5a, 0x9af0ff] : 0x3a3848)); }
    return finish(B, { edges: false });
  }
  const stoneC = p => { const zr = Math.floor(p.z), a = Math.floor((p.a || 0) * 12); return (zr % 4 === 0 || (a + (Math.floor(zr / 4) & 1) * 4) % 8 === 0) ? 0x7a746a : (hash2(p.sx, p.sy, 17) > 0.5 ? 0x9a948a : 0x908a80); };
  function heritageSprite(e) {   // the ancestral cave as an archaeological site
    const B = Sprite(1, 1, 30, { pad: 2 });
    for (let i = 0; i < 6; i++) B.box(0.08 + i * 0.16, 0.85, 0, 0.04, 0.04, 4, e >= 6 ? 0x3a3848 : 0x6a5a48, e >= 6 ? () => [0x3a3848, 0x3cf0ff] : undefined);
    B.box(0.08, 0.85, 3, 0.84, 0.03, 0.6, e >= 6 ? 0x3a3848 : 0x6a5a48);
    B.box(0.7, 0.55, 0, 0.06, 0.06, 6, 0x5a5a5a); B.box(0.62, 0.53, 6, 0.24, 0.04, 4, e >= 5 ? 0x2a4a6a : 0x8a6a3a, () => (e >= 4 ? [0x2a4a6a, 0xd8f0ff] : 0x8a6a3a));
    if (e >= 6) B.box(0.2, 0.3, 4, 0.5, 0.04, 14, 0x000000, p => [0x101820, (Math.floor(p.zr) % 3 ? 0x3cf0ff : 0)]);
    return finish(B, { edges: false });
  }
  function skyBridge(axisX) {
    const B = Sprite(2, 2, 130, { pad: 2 }), L = (a0, a1, w0, w1, z0, h, c, p) => axisX ? B.box(a0, w0, z0, a1 - a0, w1 - w0, h, c, p) : B.box(w0, a0, z0, w1 - w0, a1 - a0, h, c, p);
    L(0, 1.8, 0, 0.5, 100, 6, 0x2a2838, p => (p.face && p.zr > 1.5 && p.zr < 4.5 ? [0x3a5a8a, 0x9ad8ff] : [0x2a2838, p.zr < 1 ? 0xff3cc8 : 0]));
    L(0, 1.8, 0.1, 0.4, 62, 3, 0x2a2838, () => [0x2a2838, 0x3cf0ff]);
    return finish(B, { edges: false });
  }
  const fireFrames = [0, 1, 2].map(f => A.fireSprite(f));
  function koiSprite() {   // a holographic koi for the 2088 sky (emissive only)
    const W = 90, Hh = 40, c = mkCanvas(W, Hh), k = c.getContext('2d'), id = k.createImageData(W, Hh), d = new Uint32Array(id.data.buffer);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const u = x / W, v = (y - Hh / 2) / (Hh / 2); const bodyW = 0.42 * Math.sin(Math.min(1, u / 0.85) * Math.PI) + (u > 0.85 ? 0.5 * (u - 0.85) / 0.15 : 0), inB = Math.abs(v) < bodyW; if (!inB) continue; const edge = Math.abs(Math.abs(v) - bodyW) < 0.08, scale = (x + y) % 4 === 0, fin = u > 0.85; const a = edge ? 230 : fin ? 120 : scale ? 170 : 90; const r = 80 + u * 60, gg = 220, b = 255; d[y * W + x] = (a << 24) | (b << 16) | (gg << 8) | r; }
    k.putImageData(id, 0, 0); return c;
  }
  // ---------------------------------------------------------------- the main draw
  R.draw = function (S, now, speed) {
    if (R.pendingDayT != null) { R.dayOffset = ((R.pendingDayT - now / DAY_LEN) % 1 + 1) % 1; R.pendingDayT = null; }
    R.time = now; R.dayT = (R.dayOffset + now / DAY_LEN) % 1; R.T.hour = R.dayT * 24;
    const W = S.world, season = seasonOf(S.month), era = S.era, live = S.civ.status === 'living', cyber = live && era >= 6;
    const tint = kfLerp(KF, R.dayT, 1); R.night = clamp((0.62 - lumC(tint)) / 0.38, 0, 1); R.T.night = R.night;
    R.lightsOn = live && era >= 1;
    // glide the zoom
    if (Math.abs(R.disp - R.scale) > 0.001) { R.disp += (R.scale - R.disp) * Math.min(1, 0.22); if (Math.abs(R.disp - R.scale) < 0.02) R.disp = R.scale; if ((R.disp < 0.99 ? 0.5 : Math.floor(R.disp + 1e-6)) !== R.rs) R.resize(); if (R.anchor) { R.cam.x = R.anchor.wx - (R.anchor.mx - canvas.width / 2) / R.disp; R.cam.y = R.anchor.wy - (R.anchor.my - canvas.height / 2) / R.disp; } }
    else R.anchor = null;
    // rebuild the terrain bake and the object lists when the land changes (throttled)
    const key = `${W.ver}.${season}.${era}.${S.civ.status}.${S.civ.n}`;
    // (A9) when only the land or the season changed (a building, a road, a cleared tile, the next season) the new bake is drawn into a back buffer a few milliseconds per frame and swapped in when complete,
    // and swapped together with the scenery, instead of stalling one frame for 12-60 ms; a new era, collapse or world is still baked at once
    const rt = performance.now() / 1000, hard = `${era}.${S.civ.status}.${S.civ.n}`;
    if (key !== R.bakeKey && (R.bakeAt < 0 || rt - R.bakeAt > 0.35 || !R.bakeKey) && (!R.bakeJob || hard !== R.bakeHard)) {
      if (!R.bake || hard !== R.bakeHard) { R.bakeJob = null; bakeTerrain(S, season); bakeWaterMask(S); buildOps(S, season); }
      else { if (!R.bakeBack) R.bakeBack = mkCanvas(R.bake.width, R.bake.height); R.bakeJob = { it: bakeSteps(S, season, R.bakeBack), season }; }
      R.bakeKey = key; R.bakeHard = hard; R.bakeAt = rt;
    }
    if (R.bakeJob) { const t0 = performance.now(); let r; do r = R.bakeJob.it.next(); while (!r.done && performance.now() - t0 < 4); if (r.done) { const b = R.bake; R.bake = R.bakeBack; R.bakeBack = b; R.bakeJob = null; bakeWaterMask(S); buildOps(S, season); } }
    const lw = R.lw, lh = R.lh, emitOn = R.night > 0.04 || cyber;
    // ---- sky and distant ranges
    drawSky(S, cyber);
    vg.drawImage(R.bake, SX(-BX0), SY(-BY0));
    // ---- water shimmer (animated) over the bake
    const fr = Math.floor(now * 1.6);
    vg.fillStyle = 'rgba(230,248,255,0.85)';
    for (let k = 0; k < 160; k++) { const t = (hash2(k, fr >> 2, 7) * N * N) | 0; if (W.ground[t] !== G.WATER) continue; const x = t % N, y = (t / N) | 0, [wx, wy] = wpos(x + hash2(k, fr, 1), y + hash2(k, fr, 2)); const sx = SX(wx), sy = SY(wy); if (sx < 0 || sy < 0 || sx > lw || sy > lh) continue; vg.fillRect(sx, sy, 2, 1); }
    drawShadows(lw, lh);
    // ---- emissive canvas
    eg.globalCompositeOperation = 'source-over'; eg.clearRect(0, 0, lw, lh); let emitUsed = false;
    const frame = Math.floor(now * 3);
    // ---- agents bucketed by tile
    const bucket = new Map(), put = (x, y, e) => { if (x < 0 || y < 0 || x >= N || y >= N) { const k = -1; (bucket.get(k) || bucket.set(k, []).get(k)).push(e); return; } const k = idx(Math.floor(x), Math.floor(y)); (bucket.get(k) || bucket.set(k, []).get(k)).push(e); };
    const T = R.T;
    for (const a of T.crowd.list) if (a.alpha > 0.02) put(a.x, a.y, { p: a });
    for (const s of T.ships) put(clamp(s.x, 0, N - 1), clamp(s.y, 0, N - 1), { ship: s });
    for (const a of T.deer) put(a.x, a.y, { deer: a }); for (const a of T.buffalo) put(a.x, a.y, { buf: a });
    for (const c of T.cars) put(c.x, c.y, { car: c });
    for (const h of T.hwy) if (h.on) put(h.x, h.y, { hw: h });
    for (const tr of T.trains) for (const c of trainCars(tr, W)) put(c.x, c.y, { tc: c, tr });
    for (const b of T.boats) put(b.x, b.y, { boat: b });
    for (const f of T.fly) put(f.x, f.y, { fly: f });
    for (const p of T.planes) if (!p.high && p.z < 70) put(p.x, p.y, { plane: p });
    // ---- objects and agents in depth order
    const ops = R.ops; let drawn = 0; R.stats.people = 0;
    const drawImg = (c, sx, sy, sw, sh, dx, dy, e, ef) => {
      if (dx > lw || dy > lh || dx + sw < 0 || dy + sh < 0) return;
      vg.drawImage(c, sx, sy, sw, sh, dx, dy, sw, sh); drawn++;
      if (!emitOn) return;
      if (emitUsed) { eg.globalCompositeOperation = 'destination-out'; eg.drawImage(c, sx, sy, sw, sh, dx, dy, sw, sh); eg.globalCompositeOperation = 'source-over'; }
      const em = e ? (Array.isArray(e) ? e[ef % e.length] : e) : null;
      if (em) { eg.drawImage(em, sx, sy, sw, sh, dx, dy, sw, sh); emitUsed = true; }
    };
    const glowAt = (gx, gy, r, k, a = 1) => { if (!emitOn) return; const s = k === 'cool' ? R.glowCool : k === 'pink' ? R.glowPink : k === 'cyan' ? R.glowCyan : R.glow; eg.globalCompositeOperation = 'lighter'; eg.globalAlpha = a; eg.drawImage(s, gx - r, gy - r, r * 2, r * 2); eg.globalAlpha = 1; eg.globalCompositeOperation = 'source-over'; emitUsed = true; };
    const yTop = R.cam.y - lh / 2 - 500, yBot = R.cam.y + lh / 2 + 60, xL = R.cam.x - lw / 2 - 120, xR = R.cam.x + lw / 2 + 120;
    for (let d = 0; d <= 2 * N - 2; d++) {
      const rowY = d * HH; if (rowY < yTop || rowY > yBot) continue;
      for (let x = Math.max(0, d - N + 1); x <= Math.min(N - 1, d); x++) {
        const y = d - x, t = idx(x, y), wx = (x - y) * HW; if (wx < xL || wx > xR) continue;
        const L = ops[t];
        if (L) for (const o of L) {
          if (o.fire) { if (!R.lightsOn || (o.need && (o.need.abandoned || o.need.ruined))) continue; const f = fireFrames[Math.floor(now * 8 + x) % 3]; drawImg(f.c, 0, 0, f.c.width, f.c.height, SX(o.wx), SY(o.wy), f.e, 0); glowAt(SX(o.glow.x), SY(o.glow.y), o.glow.r * (0.9 + 0.1 * Math.sin(now * 9 + x)), 'warm', 0.9); continue; }
          if (o.holo) { if (!emitOn) continue; const h = o.holo, [hx, hy] = wpos(h.x, h.y, h.z), show = R.show && R.show.kind === 'lasers' ? 1 : 0; drawHolo(eg, vg, h.design, (h.palette + (show ? Math.floor(now * 0.8) : 0)) % 4, SX(hx), SY(hy), now, { mirror: h.mirror, seed: h.seed, alpha: 0.95, dayAlpha: (1 - R.night) * 0.5, beam: h.beam }); emitUsed = true; continue; }
          if (o.signal) { const ph = signalPhase(R.T, o.x, o.y), p = cached(`sig${ph ? 0 : 2}`, () => A.propSprite('signal', ph ? 0 : 2)); drawImg(p.c, 0, 0, p.c.width, p.c.height, SX(o.wx), SY(o.wy), R.lightsOn ? p.e : null, 0); continue; }
          const lampOn = o.lamp ? R.lightsOn && R.night > 0.05 + hash2(x, y, 77) * 0.3 : true;   // street lamps come on one by one at dusk
          drawImg(o.c, o.sx, o.sy, o.sw, o.sh, SX(o.wx), SY(o.wy), lampOn ? o.e : null, frame);
          if (o.glow && o.lamp && lampOn) glowAt(SX(o.glow.x), SY(o.glow.y), o.glow.r, o.glow.k, 0.75);
        }
        const list = bucket.get(t); if (list) for (const e of list) drawAgent(S, e, drawImg, glowAt, now);
      }
    }
    const off = bucket.get(-1); if (off) for (const e of off) drawAgent(S, e, drawImg, glowAt, now);
    R.stats.ops = drawn;
    // ---- smoke, mist, birds, aircraft, drones, holograms (above everything)
    fxAndSky(S, now, drawImg, glowAt, cyber);
    // ---- grade, lights, bloom, haze
    let tc = tint; if (S.droughtLeft > 0) tc = mix(tc, 0xf0d8a0, 0.2); if (season === 3) tc = mix(tc, 0xe4ecff, 0.18); if (cyber) tc = mix(tc, R.night > 0.3 ? 0x6a58b0 : 0xc8b8f0, R.night > 0.3 ? 0.35 : 0.22);
    if (R.weather.rain > 0.02) tc = mix(tc, 0x8a90a8, 0.18 * R.weather.rain);
    vg.globalCompositeOperation = 'multiply'; vg.fillStyle = hex(tc); vg.fillRect(0, 0, lw, lh); vg.globalCompositeOperation = 'source-over';
    // golden hour: a warm wash at sunrise and sunset
    const gold = Math.max(0, 1 - Math.abs(R.dayT - 0.265) / 0.05) + Math.max(0, 1 - Math.abs(R.dayT - 0.755) / 0.06);
    if (gold > 0.01) { const gr = vg.createLinearGradient(0, 0, 0, lh); gr.addColorStop(0, `rgba(255,150,90,${0.16 * gold})`); gr.addColorStop(1, `rgba(255,110,140,${0.06 * gold})`); vg.globalCompositeOperation = 'screen'; vg.fillStyle = gr; vg.fillRect(0, 0, lw, lh); vg.globalCompositeOperation = 'source-over'; }
    if (emitOn && emitUsed) {
      let ea = Math.max(R.night, cyber ? 0.3 : 0);
      if (R.show && R.show.kind === 'lasers') {   // the towers' lights pulse and change colour in time with the show
        const st = R.show.t, beat = 0.5 + 0.5 * Math.sin(st * 4.2), h0 = (st * 40) % 360; ea = Math.min(1.15, ea * (1 + 0.3 * beat));
        const gr = eg.createLinearGradient(0, 0, lw, 0); for (let k = 0; k <= 4; k++) gr.addColorStop(k / 4, `hsla(${(h0 + k * 70 + Math.sin(st * 2 + k) * 30) % 360},100%,62%,${0.16 + 0.12 * beat})`);   // a wave of colour across the skyline
        eg.globalCompositeOperation = 'source-atop'; eg.fillStyle = gr; eg.fillRect(0, 0, lw, lh); eg.globalCompositeOperation = 'source-over';
      }
      vg.globalCompositeOperation = 'lighter'; vg.globalAlpha = ea * 0.8; vg.drawImage(emit, 0, 0);
      bg1.imageSmoothingEnabled = true; bg1.clearRect(0, 0, bl1.width, bl1.height); bg1.drawImage(emit, 0, 0, bl1.width, bl1.height);
      bg2.imageSmoothingEnabled = true; bg2.clearRect(0, 0, bl2.width, bl2.height); bg2.drawImage(bl1, 0, 0, bl2.width, bl2.height);
      vg.imageSmoothingEnabled = true; vg.globalAlpha = ea * 0.45; vg.drawImage(bl1, 0, 0, lw, lh); vg.globalAlpha = ea * 0.4; vg.drawImage(bl2, 0, 0, lw, lh); vg.imageSmoothingEnabled = false;
      vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over';
      // reflections: the city's lights smeared downwards on the water (and on wet streets in the neon city)
      if (R.waterMask && ea > 0.2) {
        rg.globalCompositeOperation = 'source-over'; rg.clearRect(0, 0, rfl.width, rfl.height); rg.imageSmoothingEnabled = true;
        for (let k = 1; k <= 4; k++) { rg.globalAlpha = 0.55 - k * 0.1; rg.drawImage(bl1, 0, k * 2 + 1, rfl.width, rfl.height * (1 + k * 0.05)); }
        rg.globalAlpha = 1; rg.globalCompositeOperation = 'destination-in'; rg.drawImage(R.waterMask, SX(-BX0) / 4, SY(-BY0) / 4, R.waterMask.width / 4, R.waterMask.height / 4); rg.globalCompositeOperation = 'source-over';
        vg.globalCompositeOperation = 'lighter'; vg.globalAlpha = Math.min(1, ea * (cyber ? 0.9 : 0.6)) * (1 + R.weather.rain * 0.4); vg.imageSmoothingEnabled = true; vg.drawImage(rfl, 0, 0, lw, lh); vg.imageSmoothingEnabled = false; vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over';
      }
    }
    if (cyber) drawHolos(now, 'pic');
    drawRain(lw, lh, now);
    if (cyber) { const gr = vg.createLinearGradient(0, 0, 0, lh); gr.addColorStop(0, `rgba(120,60,200,${0.18 + 0.12 * R.night})`); gr.addColorStop(0.55, 'rgba(255,60,200,0.04)'); gr.addColorStop(1, `rgba(40,200,255,${0.06 + 0.06 * R.night})`); vg.globalCompositeOperation = 'screen'; vg.fillStyle = gr; vg.fillRect(0, 0, lw, lh); vg.globalCompositeOperation = 'source-over'; }
    // selection
    for (const [tt, col] of [[R.hover, 'rgba(255,255,255,0.35)'], [R.sel, 'rgba(255,230,140,0.85)']]) { if (!tt) continue; const [wx, wy] = wpos(tt.x, tt.y), sx = SX(wx), sy = SY(wy); vg.strokeStyle = col; vg.lineWidth = 1; vg.beginPath(); vg.moveTo(sx, sy + 0.5); vg.lineTo(sx + HW, sy + HH + 0.5); vg.lineTo(sx, sy + TH + 0.5); vg.lineTo(sx - HW, sy + HH + 0.5); vg.closePath(); vg.stroke(); }
    // ---- upscale to the screen (integer while settled; a brief glide while zooming)
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = R.disp < 0.99; g.fillStyle = '#10141c'; g.fillRect(0, 0, canvas.width, canvas.height);
    const dw = lw * R.disp, dh = lh * R.disp; g.drawImage(view, Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), Math.round(dw), Math.round(dh));
  };
  // ---------------------------------------------------------------- agents
  const peopleCache = new Map();
  function drawAgent(S, e, drawImg, glowAt, now) {
    const W = S.world, emitTrail = R.night > 0.04 || S.era >= 6;
    if (e.p) {
      const a = e.p, [wx, wy] = wpos(a.x, a.y, a.z || 0), sx = SX(wx), sy = SY(wy);
      if (sx < -12 || sy < -20 || sx > R.lw + 12 || sy > R.lh + 20) return;
      if (a.alpha < 1) vg.globalAlpha = a.alpha;
      if (a.robot) { const r = cached(`rob${Math.floor(a.ph * 2) & 1}`, () => A.robotSprite(Math.floor(a.ph * 2) & 1)); vg.fillStyle = 'rgba(0,0,0,0.22)'; vg.fillRect(sx - 3, sy - 1, 7, 2); drawImg(a.flip ? r.cf : r.c, 0, 0, 9, 9, sx - 4, sy - 8, a.flip ? r.ef : r.e, 0); vg.globalAlpha = 1; return; }
      if (R.disp < 1.5) {   // far zoom: crowd specks that still read as people
        const sp = cached(`spk${a.i % 6}.${S.era}`, () => A.speckSprite([0xe84a4a, 0x4a8ae8, 0xf0d040, 0xf0f0f0, 0x4ab070, 0x8a6a44][a.i % 6])); vg.drawImage(sp, sx - 1, sy - 4); vg.globalAlpha = 1; return;
      }
      const k = `${a.i % 40}.${S.era}`; let set = peopleCache.get(k); if (!set) { set = A.personSprites(a.i % 40, S.era); peopleCache.set(k, set); }
      const pose = a.pose || 'idle', fr = set[pose] || set.idle, n = fr.length;
      const f = pose === 'walk' ? Math.floor(a.ph * 7) % 4 : pose === 'carry' ? Math.floor(a.ph * 5) % 2 : pose === 'work' ? Math.floor(a.ph * 2.2 + (a.i & 3)) % 2 : pose === 'talk' ? Math.floor(a.ph * 1.4 + a.i) % 2 : pose === 'cheer' ? Math.floor(a.ph * 3) % 2 : 0;
      const s = fr[f % n];
      if (a.act === 'cafe' && a.state === 'do') { const tb = cached('cafe', () => A.propSprite('cafe', a.i % 3)); drawImg(tb.c, 0, 0, tb.c.width, tb.c.height, sx + 2 - tb.ax + (a.flip ? -7 : 7), sy - tb.ay, null, 0); }
      vg.fillStyle = 'rgba(0,0,0,0.22)'; vg.fillRect(sx - 3, sy - 1, 6, 2);
      drawImg(a.flip ? s.cf : s.c, 0, 0, 9, 16, sx - 4, sy - 15, R.lightsOn || S.era >= 6 ? (a.flip ? s.ef : s.e) : null, 0); R.stats.people++;
      vg.globalAlpha = 1;
      return;
    }
    if (e.ship) {
      const s = e.ship, spr = cached(`v.${s.kind}.${s.axis}.${s.dir > 0 ? 1 : -1}.${s.v % 6}`, () => vehicleSprite(s.kind, s.axis, s.dir > 0 ? 1 : -1, s.v % 6)), [wx, wy] = wpos(s.x, s.y, -1), sx = SX(wx), sy = SY(wy);
      drawImg(spr.c, 0, 0, spr.c.width, spr.c.height, sx - spr.ax, sy - spr.ay, spr.e && R.lightsOn ? spr.e[0] : null, 0);
      if (s.wait <= 0 && Math.random() < 0.5) { vg.fillStyle = 'rgba(240,250,255,0.7)'; const k = s.axis === 'x' ? [-s.dir * HW * 1.2, -s.dir * HH * 1.2] : [s.dir * HW * 1.2, -s.dir * HH * 1.2]; vg.fillRect(sx + k[0] + ((Math.random() * 6) | 0) - 3, sy + k[1] + 2, 2, 1); }
      return;
    }
    if (e.deer || e.buf) {
      const a = e.deer || e.buf, f = a.moving ? Math.floor(a.ph * 4) & 1 : 0, c = e.deer ? cached(`de${f}`, () => A.deerSprite(f)) : cached(`bu${f}`, () => A.buffaloSprite(f)), [wx, wy] = wpos(a.x, a.y), sx = SX(wx), sy = SY(wy);
      vg.fillStyle = 'rgba(0,0,0,0.18)'; vg.fillRect(sx - 5, sy - 1, 10, 2);
      if (a.flip) { vg.save(); vg.translate(sx + c.width / 2, 0); vg.scale(-1, 1); vg.drawImage(c, 0, sy - c.height + 1); vg.restore(); } else vg.drawImage(c, sx - c.width / 2, sy - c.height + 1);
      return;
    }
    let kind, axis, sgn, v, x, y, z = 0, smoke = false;
    if (e.car) ({ kind, axis, sgn, v, x, y, z } = e.car);
    else if (e.hw) { kind = e.hw.kind; axis = 'x'; sgn = e.hw.dir; v = e.hw.v; x = e.hw.x; y = e.hw.y; z = HWY_Z; }
    else if (e.tc) { kind = e.tc.kind; axis = e.tc.axis; sgn = e.tc.dir; v = 1; x = e.tc.x; y = e.tc.y; z = e.tc.z; smoke = e.tc.loco && kind === 'loco3'; }
    else if (e.boat) { kind = e.boat.kind; axis = 'y'; sgn = e.boat.dir; v = e.boat.v; x = e.boat.x; y = e.boat.y; z = -1; }
    else if (e.fly) { kind = e.fly.kind || 'flycar'; axis = e.fly.L.axis; sgn = e.fly.dir; v = e.fly.v; x = e.fly.x; y = e.fly.y; z = e.fly.z + e.fly.bob; }
    else if (e.plane) { kind = 'plane'; axis = 'x'; sgn = 1; v = 0; x = e.plane.x; y = e.plane.y; z = e.plane.z; }
    if (!kind) return;
    const spr = cached(`v.${kind}.${axis}.${sgn > 0 ? 1 : -1}.${v % 8}`, () => vehicleSprite(kind, axis, sgn > 0 ? 1 : -1, v % 8)), [wx, wy] = wpos(x, y, z), sx = SX(wx), sy = SY(wy);
    if (z > 30) { const [gx, gy] = wpos(x, y, 0); vg.fillStyle = 'rgba(0,0,0,0.12)'; vg.fillRect(SX(gx) - 4, SY(gy) - 1, 8, 2); }
    drawImg(spr.c, 0, 0, spr.c.width, spr.c.height, sx - spr.ax, sy - spr.ay, R.lightsOn ? spr.e && spr.e[0] : null, 0);
    if (e.fly && R.T) { glowAt(sx, sy + 2, 7, (v % 2) ? 'pink' : 'cyan', 0.6); if (emitTrail) { const [tx, ty] = axis === 'x' ? [-HW, -HH] : [HW, -HH]; eg.globalCompositeOperation = 'lighter'; for (let k = 1; k <= 7; k++) { eg.globalAlpha = 0.55 - k * 0.07; eg.fillStyle = v % 2 ? '#ff5ad0' : '#50f0ff'; eg.fillRect(sx + tx * sgn * k * 0.45 - 1, sy - 2 + ty * sgn * k * 0.45, 3, 1); } eg.globalAlpha = 1; eg.globalCompositeOperation = 'source-over'; } }
    if (smoke && Math.random() < 0.3) R.smoke.push({ x: wx + sgn * (axis === 'x' ? 8 : -8), y: wy - 14, life: 0, ttl: 2.4, k: 2, ox: Math.random() * 2 });
  }
  // ---------------------------------------------------------------- sky, smoke and the aerial top layer
  const ranges = [];
  for (let L = 0; L < 3; L++) { const pts = []; for (let x = -1500; x <= 1500; x += 16) { const h = (L === 0 ? 150 : L === 1 ? 105 : 60) * (0.45 + 0.55 * vnoise(x / (L === 0 ? 260 : 170) + L * 11, L, 3)) + 18 * vnoise(x / 40, L + 5, 4); pts.push([x, -h]); } ranges.push(pts); }
  const skyline = []; for (let x = -1500; x <= 1500; x += 9) { const h = 40 + 220 * Math.pow(vnoise(x / 120, 9, 2), 2) * (0.5 + 0.5 * hash2(x, 3, 1)); skyline.push([x, h, hash2(x, 5, 2)]); }
  function drawSky(S, cyber) {
    const lw = R.lw, lh = R.lh, top = kfLerp(SKY, R.dayT, 1), hor = kfLerp(SKY, R.dayT, 2);
    const gr = vg.createLinearGradient(0, 0, 0, lh); gr.addColorStop(0, hex(cyber ? mix(top, 0x1a0a3a, 0.4) : top)); gr.addColorStop(0.75, hex(cyber ? mix(hor, 0x8a3a9a, 0.35) : hor)); gr.addColorStop(1, hex(hor)); vg.fillStyle = gr; vg.fillRect(0, 0, lw, lh);
    if (R.night > 0.4) { vg.fillStyle = `rgba(255,255,255,${(R.night - 0.4) * 1.2})`; for (let i = 0; i < 70; i++) vg.fillRect((hash2(i, 1, 7) * lw) | 0, (hash2(i, 2, 7) * lh * 0.5) | 0, 1, 1); }
    // the sun crosses the sky from the right (morning) to the left (evening); the moon follows at night
    { const t = R.dayT, sunK = (t - 0.22) / 0.58, horizonY = SY(0) + 30;
      if (sunK > -0.05 && sunK < 1.05) { const sx = lw * (0.85 - 0.7 * sunK), sy = horizonY - Math.sin(clamp(sunK, 0, 1) * Math.PI) * Math.min(220, horizonY * 0.8) - 10, low = 1 - Math.sin(clamp(sunK, 0, 1) * Math.PI);
        const halo = vg.createRadialGradient(sx, sy, 2, sx, sy, 60 + low * 50); halo.addColorStop(0, `rgba(255,${(230 - low * 90) | 0},${(160 - low * 90) | 0},0.55)`); halo.addColorStop(1, 'rgba(255,180,120,0)'); vg.fillStyle = halo; vg.fillRect(sx - 120, sy - 120, 240, 240);
        vg.fillStyle = low > 0.6 ? '#ffb070' : '#fff2c8'; vg.beginPath(); vg.arc(Math.round(sx), Math.round(sy), 7, 0, 6.3); vg.fill(); }
      const mk = ((t + 0.5) % 1 - 0.22) / 0.58; if (R.night > 0.3 && mk > -0.05 && mk < 1.05) { const mx = lw * (0.85 - 0.7 * mk), my = horizonY - Math.sin(clamp(mk, 0, 1) * Math.PI) * Math.min(200, horizonY * 0.75) - 10; vg.globalAlpha = Math.min(1, (R.night - 0.3) * 2); vg.fillStyle = '#e8ecf4'; vg.beginPath(); vg.arc(Math.round(mx), Math.round(my), 5, 0, 6.3); vg.fill(); vg.fillStyle = '#c0c8d8'; vg.fillRect(Math.round(mx) - 2, Math.round(my) - 1, 2, 2); vg.fillRect(Math.round(mx) + 1, Math.round(my) + 1, 1, 1); vg.globalAlpha = 1; } }
    // distant ranges, hazier with distance, anchored behind the top of the map with a little parallax
    const baseY = SY(0) + 70;
    for (let L = 0; L < 3; L++) {
      const f = [0.35, 0.55, 0.78][L], col = mix([0x6a7a9a, 0x4f7a6a, 0x3f6e40][L], hor, [0.55, 0.35, 0.18][L]), ox = lw / 2 - R.cam.x * f, oy = baseY + (R.cam.y - 0) * (1 - f) * 0.15 + L * 26;
      vg.fillStyle = hex(cyber && L === 0 ? mix(col, 0x4a2a6a, 0.4) : col); vg.beginPath(); vg.moveTo(ox + ranges[L][0][0], lh + 10);
      for (const [x, h] of ranges[L]) vg.lineTo(Math.round(ox + x), Math.round(oy + h)); vg.lineTo(ox + 1500, lh + 10); vg.closePath(); vg.fill();
      if (L === 1 && cyber) {   // a megacity beyond the hills
        const sox = lw / 2 - R.cam.x * 0.45; for (const [x, h, r] of skyline) { const sx = Math.round(sox + x), sy = Math.round(oy - h * 0.8); if (sx < -10 || sx > lw + 10) continue; vg.fillStyle = '#241a3a'; vg.fillRect(sx, sy, 8, h * 0.8 + 40); vg.fillStyle = r > 0.5 ? 'rgba(255,80,210,0.7)' : 'rgba(80,240,255,0.7)'; for (let k = 0; k < h * 0.8; k += 7) if (hash2(x, k, 3) > 0.55) vg.fillRect(sx + 1 + ((hash2(x, k, 4) * 6) | 0), sy + k, 1, 1); }
      }
    }
  }
  const koi = koiSprite();
  function fxAndSky(S, now, drawImg, glowAt, cyber) {
    const dt = Math.min(0.1, now - (R.lastFx || now)); R.lastFx = now;
    // smoke from chimneys, kilns and hearths
    if (S.civ.status === 'living') for (const em of R.emitters) { const rate = em.k === 0 ? 0.6 : em.k === 1 ? 1.2 : em.k === 2 ? 2.5 : 1.6; if (Math.random() < rate * dt) R.smoke.push({ x: em.x, y: em.y, life: 0, ttl: em.k >= 2 ? 4 : 2.4, k: em.k, ox: Math.random() * 2 }); }
    if (R.smoke.length > 400) R.smoke.splice(0, R.smoke.length - 400);
    for (const p of R.smoke) { p.life += dt; const k = p.life / p.ttl, s = p.k >= 2 ? (k < 0.3 ? 3 : k < 0.7 ? 5 : 7) : (k < 0.3 ? 2 : k < 0.7 ? 3 : 4), x = SX(p.x + p.ox + k * (p.k >= 2 ? 16 : 7) + Math.sin(p.life * 2 + p.x) * 1.5), y = SY(p.y - k * (p.k >= 2 ? 40 : 22)); const c = p.k === 2 ? 70 : p.k === 3 ? 235 : 215; vg.fillStyle = `rgba(${c},${c},${c + 4},${((p.k === 2 ? 0.55 : 0.45) * (1 - k)).toFixed(2)})`; vg.fillRect(x, y, s, s); }
    R.smoke = R.smoke.filter(p => p.life < p.ttl);
    // waterfall mist
    const fw = S.world.falls, [fx, fy] = wpos(fw.x + 0.5, fw.y + 1.2);
    for (let i = 0; i < 14; i++) { const a = (now * 0.8 + i * 0.37) % 1, x = SX(fx + Math.sin(i * 2.1 + now) * 8 * a), y = SY(fy - a * 10); vg.fillStyle = `rgba(240,250,255,${(0.5 * (1 - a)).toFixed(2)})`; vg.fillRect(x, y, 2 + (i % 2), 2); }
    // birds by day
    if (!globalThis.CL_APP && R.night < 0.6 && S.month > 2 && !cyber) for (let i = 0; i < 5; i++) { const t = now * 0.04 + i * 0.23, bx = ((t % 1) * (R.lw + 80)) - 40, by = R.lh * (0.14 + 0.08 * Math.sin(i * 2.3 + now * 0.3)) + Math.sin(now * 2 + i) * 3; vg.drawImage(cached(`bi${Math.floor(now * 5 + i) & 1}`, () => A.birdSprite(Math.floor(now * 5 + i) & 1)), Math.round(bx), Math.round(by)); }
    const T = R.T;
    // aircraft high overhead and climbing out
    for (const p of T.planes) { if (!p.high && p.z < 70) continue; const spr = cached(`v.plane.${p.axis || 'x'}.${p.dir > 0 || !p.high ? 1 : -1}.0`, () => vehicleSprite('plane', p.axis || 'x', p.dir > 0 || !p.high ? 1 : -1, 0)), [wx, wy] = wpos(p.x, p.y, p.z); drawImg(spr.c, 0, 0, spr.c.width, spr.c.height, SX(wx) - spr.ax, SY(wy) - spr.ay, spr.e && R.night > 0.3 ? spr.e[0] : null, 0); if (R.night > 0.3 && Math.floor(now * 2) % 2) glowAt(SX(wx), SY(wy) - 4, 5, 'pink', 0.9); }
    // drones and shuttles
    for (const h of T.haulers) { const spr = cached(`v.hauler.${h.axis}.${h.dir}.0`, () => vehicleSprite('hauler', h.axis, h.dir, 0)), [wx, wy] = wpos(h.x, h.y, h.z), sx = SX(wx), sy = SY(wy); drawImg(spr.c, 0, 0, spr.c.width, spr.c.height, sx - spr.ax, sy - spr.ay, spr.e ? spr.e[0] : null, 0); if (Math.floor(now * 1.5 + h.v) % 2) glowAt(sx, sy - 18, 6, 'pink', 0.9); glowAt(sx + (h.axis === 'x' ? -h.dir : h.dir) * 30, sy - 8 - (h.axis === 'x' ? -h.dir : -h.dir) * 0, 12, 'warm', 0.7); }
    for (const d of T.drones) { if (d.x === undefined) continue; const dk = d.deliver ? 'droneP' : 'drone', spr = cached(`v.${dk}.x.1.${d.v % 2}`, () => vehicleSprite(dk, 'x', 1, d.v % 2)), [wx, wy] = wpos(d.x, d.y, d.z + Math.sin(now * 3 + d.v) * 2); drawImg(spr.c, 0, 0, spr.c.width, spr.c.height, SX(wx) - spr.ax, SY(wy) - spr.ay, spr.e ? spr.e[0] : null, 0); glowAt(SX(wx), SY(wy) - 2, 4, d.v % 2 ? 'pink' : 'cyan', 0.7); }
    for (const s of T.shuttles) { const spr = cached('v.shuttle', () => vehicleSprite('shuttle', 'x', 1, 0)), [wx, wy] = wpos(s.x, s.y, s.z); drawImg(spr.c, 0, 0, spr.c.width, spr.c.height, SX(wx) - spr.ax, SY(wy) - spr.ay, spr.e ? spr.e[0] : null, 0); glowAt(SX(wx), SY(wy) + 4, 16, 'warm', 1); for (let i = 0; i < 6; i++) { vg.fillStyle = `rgba(255,${180 + i * 10},120,${0.5 - i * 0.07})`; vg.fillRect(SX(wx) - 2 + ((Math.random() * 4) | 0), SY(wy) + 4 + i * 4, 4, 4); } }
    // 2088: navigation beacons along the air corridors (they blink in sequence, so the corridors read at night)
    if (cyber && R.night > 0.15) { const lanes = R._lanes || (R._lanes = airLanes(S.P, S.world)); let k = 0; for (const L of lanes) for (let s = 2; s < N - 1; s += 5) { k++; const ph = (now * 2.2 - s * 0.35 + k * 0.01) % 2; if (ph > 0.35) continue; const [wx, wy] = L.axis === 'x' ? wpos(s, L.c, L.z - 4) : wpos(L.c, s, L.z - 4), bx = SX(wx), by = SY(wy); if (bx < 0 || by < 0 || bx > R.lw || by > R.lh) continue; eg.fillStyle = k % 2 ? '#ff5ad0' : '#50f0ff'; eg.fillRect(bx - 1, by - 1, 2, 2); glowAt(bx, by, 5, k % 2 ? 'pink' : 'cyan', 0.6); } }
    // 2088: the monumental holograms (light, drawn over the city); in a laser show they cycle their colours in time
    if (cyber) drawHolos(now, 'glow');
    drawShow(S, now, R.rdt || 0, glowAt);
    // 2088: searchlights from the crowns of the tallest towers, and a holographic koi swimming over downtown
    if (cyber) {
      eg.globalCompositeOperation = 'lighter';
      for (const [i, tp] of R.tops.entries()) { if (i > 5) break; const b = tp.b, [wx, wy] = wpos(b.x + 2, b.y + 2, tp.z - 6), sx = SX(wx), sy = SY(wy), a = now * 0.4 + i * 1.7, len = 260; const ex = sx + Math.cos(a) * 120, ey = sy - len; const gr = eg.createLinearGradient(sx, sy, ex, ey); gr.addColorStop(0, i % 2 ? 'rgba(80,240,255,0.35)' : 'rgba(255,90,210,0.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); eg.fillStyle = gr; eg.beginPath(); eg.moveTo(sx - 1, sy); eg.lineTo(ex - 14, ey); eg.lineTo(ex + 14, ey); eg.lineTo(sx + 1, sy); eg.closePath(); eg.fill(); }
      const P = S.P, ang = now * 0.12, cx = P.core.x + 2 + Math.cos(ang) * 6, cy = P.core.y + 3 + Math.sin(ang) * 6, [wx, wy] = wpos(cx, cy, 190 + Math.sin(now * 0.7) * 10);
      drawHolo(eg, vg, 'koi', 1, SX(wx), SY(wy) + 40, now, { mirror: Math.cos(ang + Math.PI / 2) < 0, seed: 3, alpha: 0.9, dayAlpha: (1 - R.night) * 0.4 });
      eg.globalCompositeOperation = 'source-over';
    }
  }
  R.celebrate = (S, kind) => { R.forceShow = kind || true; };
  // Celebrations: when the simulation records a milestone (a landmark, the first skyscraper, the temple, the skyport, a festival), the
  // show plays the next evening (lanterns at dusk, fireworks and laser shows after dark) and the people gather to watch.
  function scheduleShow(S, dt) {
    if (R.show) { R.show.t += dt; if (R.show.t > R.show.dur) { R.show = null; R.T.crowd.watch = null; R.fw.length = 0; } return; }
    if (S.civ.status !== 'living') return;
    // Several celebrations may be waiting (fast time): the most spectacular plays (lasers, then fireworks, then lanterns; the latest of a kind).
    // The others are only skipped on screen: they stay in S.milestones and in the chronicle (the historical record is never thinned).
    const RANK = { lasers: 3, fireworks: 2, lanterns: 1 }, pend = (S.milestones || []).filter(m => !R.played.has(`${m.t}.${m.id}.${m.kind}`)).sort((a, c) => (RANK[c.kind] - RANK[a.kind]) || (c.t - a.t));
    for (const m of pend.slice(1)) { R.played.add(`${m.t}.${m.id}.${m.kind}`); R.skipped = (R.skipped || 0) + 1; }
    let m = pend[0] || null;
    if (R.forceShow) m = { kind: typeof R.forceShow === 'string' ? R.forceShow : S.era >= 6 ? 'lasers' : S.era >= 4 ? 'fireworks' : 'lanterns', id: -1, t: -1, why: 'requested' };
    if (!m || !(R.forceShow || (m.kind === 'lanterns' ? R.night > 0.3 : R.night > 0.55))) return;
    if (!R.forceShow) R.played.add(`${m.t}.${m.id}.${m.kind}`); R.forceShow = null;
    let b = m.id >= 0 ? S.buildings[m.id] : null; if (!b || b.ruined) b = S.buildings.filter(o => o.done && !o.ruined && (o.type === 'landmark' || o.type === 'tower' || o.type === 'temple')).sort((a, c) => (c.type === 'landmark') - (a.type === 'landmark') || (c.era || 0) - (a.era || 0))[0] || null;
    const x = b ? b.x + b.w / 2 : S.P.core.x, y = b ? b.y + b.d / 2 : S.P.core.y, top = b ? (R.tops.find(t => t.b === b)?.z || (b.type === 'temple' ? 150 : 120)) : 80;
    R.show = { kind: m.kind, why: m.why, x, y, top, t: 0, dur: m.kind === 'lanterns' ? 40 : 50, next: 0 };
    R.T.crowd.watch = { x, y: y + (b ? b.d / 2 + 1.5 : 2), r: 4.5, n: m.kind === 'lanterns' ? 60 : 90 };
  }
  // holograms in two passes: a soft glow in the light layer (bloom) before the grade, and the figure itself on the picture after the
  // grade (screen blend), so its colours stay true at night and it still reads in daylight
  function drawHolos(now, pass) {
    const show = R.show && R.show.kind === 'lasers';
    for (const h of R.holos) {
      const [hx, hy] = wpos(h.x, h.y, h.z), pal = (h.palette + (show ? Math.floor(now * 0.8) : 0)) % 4, o = { mirror: h.mirror, seed: h.seed, beam: h.beam && pass === 'glow', scale: h.scale || 1 };
      if (pass === 'glow') drawHolo(eg, null, h.design, pal, SX(hx), SY(hy), now, { ...o, alpha: 0.22 });
      else drawHolo(null, vg, h.design, pal, SX(hx), SY(hy), now, { ...o, dayAlpha: 0.6 + 0.3 * R.night });
    }
  }
  function drawShow(S, now, dt, glowAt) {
    const sh = R.show; if (!sh) return; const [ax, ay] = wpos(sh.x, sh.y, 0), fade = Math.min(1, sh.t / 2, (sh.dur - sh.t) / 3);
    eg.globalCompositeOperation = 'lighter';
    if (sh.kind === 'fireworks') {
      sh.next -= dt; if (sh.next <= 0 && sh.t < sh.dur - 4) { sh.next = 0.25 + Math.random() * 0.5; const n = 1 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) R.fw.push({ x: ax + (Math.random() - 0.5) * 260, y: ay, vx: (Math.random() - 0.5) * 30, vy: -(250 + Math.random() * 60), life: 0, ttl: 1.6 + Math.random() * 0.5, shell: true, col: [[255, 90, 90], [255, 210, 90], [120, 220, 255], [190, 120, 255], [120, 255, 160], [255, 140, 220]][(Math.random() * 6) | 0], kind: (Math.random() * 3) | 0 }); }
      const out = [];
      for (const p of R.fw) {
        p.life += dt; p.vy += (p.shell ? 120 : 34) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.shell) { p.vx *= 1 - dt * 1.2; p.vy *= 1 - dt * 0.6; }
        if (p.shell && p.life >= p.ttl) { const n = 90 + ((Math.random() * 60) | 0), sp = 105 + Math.random() * 50; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + Math.random() * 0.1, s = p.kind === 1 ? sp : sp * (0.4 + Math.random() * 0.6); out.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.85, life: 0, ttl: p.kind === 2 ? 3 : 2, col: k % 5 === 0 ? [255, 255, 255] : p.col }); } glowAt(SX(p.x), SY(p.y), 60, 'warm', 1); continue; }
        if (p.life < p.ttl) out.push(p);
      }
      R.fw = out.slice(-1400);
      for (const p of R.fw) { const a = (1 - p.life / p.ttl) * fade, sx = SX(p.x), sy = SY(p.y); const c = `rgba(${p.col[0]},${p.col[1]},${p.col[2]},${a.toFixed(2)})`; eg.fillStyle = c; eg.fillRect(sx - 1, sy - 1, p.shell ? 2 : 3, p.shell ? 4 : 3); vg.fillStyle = c; vg.fillRect(sx, sy, 2, p.shell ? 3 : 2); }
    } else if (sh.kind === 'lasers') {
      const tops = R.tops.slice(0, 9), mode = Math.floor(sh.t / 7) % 4, L = 520;
      tops.forEach((tp, i) => {
        const b = tp.b, [wx, wy] = wpos(b.x + b.w / 2, b.y + b.d / 2, tp.z - 4), sx = SX(wx), sy = SY(wy), hue = (sh.t * 50 + i * (mode === 0 ? 0 : 40)) % 360;
        const beams = mode === 2 ? 1 : 3;
        for (let k = 0; k < beams; k++) {
          let ang;
          if (mode === 0) ang = -Math.PI / 2 + Math.sin(sh.t * 1.3) * 0.9 + (k - 1) * 0.18;                        // all towers sweep together
          else if (mode === 1) ang = -Math.PI / 2 + Math.sin(sh.t * 2 + i * 0.7) * 0.7 + (k - 1) * 0.35;            // a travelling wave across the skyline
          else if (mode === 2) ang = -Math.PI / 2;                                                                    // pillars of light, pulsing
          else ang = sh.t * 1.6 + i * 0.7 + k * 2.09;                                                                  // spinning fans
          const pulse = mode === 2 ? (Math.sin(sh.t * 6 + i) > 0 ? 1 : 0.2) : 1, ex = sx + Math.cos(ang) * L, ey = sy + Math.sin(ang) * L * (mode === 3 ? 0.5 : 1);
          const gr = eg.createLinearGradient(sx, sy, ex, ey); gr.addColorStop(0, `hsla(${hue},100%,65%,${0.85 * fade * pulse})`); gr.addColorStop(1, `hsla(${hue},100%,60%,0)`);
          eg.strokeStyle = gr; eg.lineWidth = 2; eg.beginPath(); eg.moveTo(sx, sy); eg.lineTo(ex, ey); eg.stroke();
          vg.strokeStyle = `hsla(${hue},100%,85%,${0.5 * fade * pulse})`; vg.lineWidth = 1; vg.beginPath(); vg.moveTo(sx, sy); vg.lineTo(sx + (ex - sx) * 0.55, sy + (ey - sy) * 0.55); vg.stroke();
        }
        glowAt(sx, sy, 14, i % 2 ? 'pink' : 'cyan', fade);
      });
      // beams criss-crossing between towers, and a projected ring on the sky
      if (tops.length >= 2 && mode !== 2) for (let i = 0; i + 1 < tops.length; i += 1) { const a = tops[i], c = tops[(i + 3) % tops.length]; const [x1, y1] = wpos(a.b.x + 2, a.b.y + 2, a.z * 0.7), [x2, y2] = wpos(c.b.x + 2, c.b.y + 2, c.z * 0.8); eg.strokeStyle = `hsla(${(sh.t * 60 + i * 70) % 360},100%,65%,${0.5 * fade})`; eg.lineWidth = 1; eg.beginPath(); eg.moveTo(SX(x1), SY(y1)); eg.lineTo(SX(x2), SY(y2)); eg.stroke(); }
      const [rx, ry] = wpos(sh.x, sh.y, sh.top + 120), rr = 60 + 20 * Math.sin(sh.t * 2); eg.strokeStyle = `hsla(${(sh.t * 80) % 360},100%,70%,${0.6 * fade})`; eg.lineWidth = 2; eg.beginPath(); eg.ellipse(SX(rx), SY(ry), rr, rr * 0.35, 0, 0, 6.3); eg.stroke(); eg.beginPath(); eg.ellipse(SX(rx), SY(ry) - 18, rr * 0.7, rr * 0.25, 0, 0, 6.3); eg.stroke();
    } else {   // lanterns: paper sky lanterns drifting up from the temple
      sh.next -= dt; if (sh.next <= 0 && sh.t < sh.dur - 6) { sh.next = 0.12 + Math.random() * 0.25; R.fw.push({ x: ax + (Math.random() - 0.5) * 60, y: ay - 10, vx: (Math.random() - 0.5) * 4, vy: -(8 + Math.random() * 7), life: 0, ttl: 22, ph: Math.random() * 6 }); }
      for (const p of R.fw) { p.life += dt; p.x += (p.vx + Math.sin(p.life + p.ph) * 3) * dt; p.y += p.vy * dt; const a = Math.min(1, p.life) * (1 - p.life / p.ttl) * fade, sx = SX(p.x), sy = SY(p.y); vg.fillStyle = `rgba(255,190,110,${a})`; vg.fillRect(sx, sy, 2, 3); eg.fillStyle = `rgba(255,170,80,${a})`; eg.fillRect(sx, sy, 2, 3); glowAt(sx + 1, sy + 1, 6, 'warm', a * 0.8); }
      R.fw = R.fw.filter(p => p.life < p.ttl);
    }
    eg.globalCompositeOperation = 'source-over';
  }
  // building shadows from the sun: long and warm in the morning and evening, short at noon, none at night
  function drawShadows(lw, lh) {
    const t = R.dayT; if (t < 0.245 || t > 0.785) return;
    const k = (t - 0.245) / 0.54, elev = Math.sin(k * Math.PI), alpha = 0.3 * Math.min(1, elev * 4) * (1 - R.weather.rain * 0.7); if (alpha < 0.02) return;
    const len = clamp(0.55 / Math.max(0.14, elev) - 0.3, 0.25, 3.4), ang = Math.PI * k, dx = -Math.cos(ang), dy = -Math.sin(ang) * 0.85;
    sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(0, 0, lw, lh); sg.fillStyle = '#141a3c'; sg.beginPath();
    for (const s of R.shadowers) {
      const L = s.h / TH * len * 0.45, ox = dx * L, oy = dy * L, pts = [];
      for (const [x, y] of [[s.x0, s.y0], [s.x1, s.y0], [s.x1, s.y1], [s.x0, s.y1]]) { const [a, b] = wpos(x, y), [c, d] = wpos(x + ox, y + oy); pts.push([SX(a), SY(b)], [SX(c), SY(d)]); }
      if (pts.every(p => p[0] < -50 || p[0] > lw + 50) || pts.every(p => p[1] < -50 || p[1] > lh + 50)) continue;
      const hull = convexHull(pts); sg.moveTo(hull[0][0], hull[0][1]); for (let i = 1; i < hull.length; i++) sg.lineTo(hull[i][0], hull[i][1]); sg.closePath();
    }
    sg.fill(); vg.globalAlpha = alpha; vg.drawImage(shc, 0, 0); vg.globalAlpha = 1;
  }
  function convexHull(P) { P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } up.pop(); lo.pop(); return lo.concat(up); }
  // Weather (extensible: rain and fog for now). Rain falls on some nights in the neon city and on a few days in other eras; it darkens
  // the grade, wets the streets (stronger reflections) and draws streaks. R.forceWeather ('rain' | 'clear') overrides for reviews.
  function updateWeather(S, dt) {
    const day = Math.floor(R.time / DAY_LEN + R.dayOffset), cyber = S.era >= 6 && S.civ.status === 'living', nightish = R.night > 0.35;
    let target = R.forceWeather === 'rain' ? 1 : R.forceWeather === 'clear' ? 0 : cyber ? (hash2(day, 7, 1) < 0.5 && nightish ? 0.85 : 0) : (hash2(day, S.era, 2) < 0.1 && seasonOf(S.month) !== 3 ? 0.6 : 0);
    R.weather.rain += (target - R.weather.rain) * Math.min(1, dt * 0.4); R.weather.fog = cyber ? 0.3 + R.weather.rain * 0.3 : R.weather.rain * 0.3;
  }
  function drawRain(lw, lh, now) {
    const r = R.weather.rain; if (r < 0.03) return; const n = Math.round(320 * r), fr = Math.floor(now * 30);
    vg.strokeStyle = `rgba(190,205,255,${0.35 * r})`; vg.lineWidth = 1; vg.beginPath();
    for (let i = 0; i < n; i++) { const x = (hash2(i, fr, 3) * (lw + 40)) - 20, y = hash2(i, fr, 4) * lh; vg.moveTo(x, y); vg.lineTo(x - 2, y + 7); }
    vg.stroke();
    if (R.weather.fog > 0.05) { vg.fillStyle = `rgba(150,140,200,${0.08 * R.weather.fog})`; vg.fillRect(0, 0, lw, lh); }
  }
  R.update = function (S, dt, simSpeed) {
    const sp = clamp(1 + Math.log2(Math.max(1, simSpeed)) * 0.25, 1, 2.2);
    if (R.bakeKey) { let n = 0; const W = S.world; if (!R._rc || R._rcKey !== R.bakeKey) { for (let t = 0; t < N * N; t++) if (W.road[t] >= 2) n++; R._rc = n; R._rcKey = R.bakeKey; } R.T.roadCount = R._rc; }
    updateTraffic(R.T, S, dt, sp);
    R.rdt = dt; scheduleShow(S, dt); updateWeather(S, dt);
  };
  R.resize();
  return R;
}
