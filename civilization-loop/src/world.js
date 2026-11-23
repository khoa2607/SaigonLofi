// The persistent world: terrain plus everything that remembers what happened to it. Nothing here is ever reset when the civilization advances.
// Geography (same for every era, varied slightly per seed): a mountain range along the back edges with a cave and a waterfall,
// a river that falls from the range, crosses the valley and reaches the sea through a small delta; the open sea fills the front
// of the map (the side opposite the range) behind a beach; a lake under the western massif, rocky hills to quarry, forest.
import { fbm, vnoise, hash2, clamp } from './rng.js';

export const N = 80;
export const G = { GRASS: 0, WATER: 1, ROCK: 2, MOUNT: 3 };
export const idx = (x, y) => y * N + x;
export const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

export function createWorld(seed) {
  const n = N * N, ph = k => hash2(seed, k) * 6.283;
  const W = {
    N, seed, ver: 0,
    ground: new Uint8Array(n), fert: new Float32Array(n), soil: new Float32Array(n).fill(1),
    height: new Uint8Array(n),                        // mountain height in levels (0 = valley floor)
    stream: new Uint8Array(n),                        // water running over mountain tiles (the waterfall's source)
    tree: new Uint8Array(n),                          // 0..3 canopy level
    clearedYear: new Int16Array(n).fill(-9999),       // last year the trees here were removed (logging / fire / building)
    burnt: new Uint8Array(n), burntYear: new Int16Array(n).fill(-9999),
    flood: new Uint8Array(n),                         // how many times a flood has reached this tile (never forgotten)
    road: new Uint8Array(n), wear: new Float32Array(n), roadUsed: new Int16Array(n),   // road surface level 1 path .. 7 (see eras)
    rail: new Uint8Array(n),                          // 1 ground track, 2 elevated viaduct
    railEra: new Uint8Array(n), hwy: new Uint8Array(n), bridge: new Uint8Array(n),       // bridge = era + 1 of the crossing standing here
    apt: new Uint8Array(n),                           // airport ground (runway / apron)
    farmed: new Uint8Array(n),                        // 0 never, 1 field, 2 abandoned field (the furrows stay)
    farmedYear: new Int16Array(n),
    bld: new Int16Array(n).fill(-1), lastBld: new Int16Array(n).fill(-1),
    ruin: new Uint8Array(n), ruinKind: new Uint8Array(n), ruinYear: new Int16Array(n), ruinWood: new Float32Array(n), ruinStone: new Float32Array(n), ruinEra: new Uint8Array(n),
    stone: new Uint16Array(n), quarried: new Uint8Array(n),
    waterDist: new Uint8Array(n),
    sea: new Uint8Array(n), seaDist: new Uint8Array(n),   // the open sea (and the estuary), and the distance from it (beach, waterfront)
    dock: new Uint8Array(n),
    roadGen: new Uint8Array(n),                       // which civilization generation laid / last adopted this road (older roads are ruins until adopted)
    mined: new Uint8Array(n), tunnel: new Uint8Array(n), height0: new Uint8Array(n),   // human modifications of the land: mined mountain levels, rail tunnel mouths; height0 = the ORIGINAL relief
                              // harbour quays and piers: era + 1 of the docks standing here
    coastY: [],
    site: { x: 0, y: 0 }, cave: { x: 0, y: 0 }, falls: { x: 0, y: 0 }, foot: [], riverX: [], src: 0,
  };
  // ---- the mountain range along the back (small y), with a western massif along the back-left edge (small x)
  const foot = [];   // first valley row in each column
  for (let x = 0; x < N; x++) foot[x] = Math.round(8.5 + 2.2 * Math.sin(x * 0.16 + ph(1)) + 1.3 * Math.sin(x * 0.43 + ph(2)) + (x < 12 ? (12 - x) * 0.55 : 0));
  const westFoot = y => 3.2 + 2 * Math.sin(y * 0.27 + ph(3)) - Math.max(0, y - 14) * 0.32;   // massif depth along x, fading out to the south
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y), a = foot[x] - y, b = westFoot(y) - x, depth = Math.max(a, b);
    if (depth > 0) { W.ground[t] = G.MOUNT; W.height[t] = clamp(Math.round(depth * 1.9 + Math.pow(fbm(x / 3.5, y / 3.5, seed + 70), 1.6) * 12 - 1), 1, 26); }
  }
  // ---- the river: falls from the range and meanders to the front-left edge
  const xs = 27 + Math.round((hash2(seed, 4) - 0.5) * 4); W.src = xs;
  const fy = foot[xs], rx = [];
  for (let y = 0; y < N; y++) { const k = Math.max(0, y - fy); rx[y] = xs + 0.5 + 3.0 * Math.sin(k * 0.105 + ph(5)) * Math.min(1, k / 6) + 1.4 * Math.sin(k * 0.29 + ph(6)) * Math.min(1, k / 10) - k * 0.07; }
  W.riverX = rx; W.foot = foot;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y), wid = 1.55 + 0.4 * Math.sin(y * 0.19 + ph(7));
    if (W.ground[t] === G.MOUNT) { if (Math.abs(x + 0.5 - rx[y]) < 0.9 && y < fy) { W.stream[t] = 1; } continue; }
    if (Math.abs(x + 0.5 - rx[y]) < wid) W.ground[t] = G.WATER;
  }
  // ---- the sea: the front of the map behind a gently curving coast, with a bay at the river mouth (an estuary and a small delta)
  const mouthX = rx[Math.min(N - 1, 56)], coastY = [];
  for (let x = 0; x < N; x++) coastY[x] = 57.5 + 1.8 * Math.sin(x * 0.13 + ph(8)) + 1.1 * Math.sin(x * 0.37 + ph(9)) - 3.2 * Math.exp(-Math.pow((x - mouthX) / 5, 2)) + (x > N - 12 ? (x - (N - 12)) * 0.35 : 0);
  W.coastY = coastY;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (W.ground[t] === G.MOUNT) continue;
    if (y >= coastY[x]) { W.ground[t] = G.WATER; W.sea[t] = 1; continue; }
    // the delta: the river widens and splits into channels in its last tiles before the sea
    const k = y - (coastY[x] - 7); if (k > 0) { const c = rx[y]; if (Math.abs(x + 0.5 - (c - k * 0.75)) < 0.75 || Math.abs(x + 0.5 - (c + k * 0.6)) < 0.7 || Math.abs(x + 0.5 - c) < 1.55 + k * 0.12) W.ground[t] = G.WATER; }
  }
  // carve a gorge for the stream so it cascades down the range
  for (let y = fy - 1; y >= 0; y--) for (let x = 0; x < N; x++) { const t = idx(x, y); if (W.stream[t]) W.height[t] = clamp(Math.round((fy - y) * 1.4), 1, 18); }
  W.falls = { x: Math.floor(rx[fy - 1]), y: fy - 1 };
  // ---- the lake below the western massif and a pond on the eastern plain
  const lake = { x: xs - 14, y: fy + 2 }, pond = { x: xs + 25, y: fy + 30 };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (W.ground[t] === G.MOUNT || W.sea[t]) continue;
    if (Math.hypot((x - lake.x) * 0.8, y - lake.y) < 3.0 + 0.7 * vnoise(x, y, seed + 5)) W.ground[t] = G.WATER;
    if (Math.hypot(x - pond.x, y - pond.y) < 2.1 + 0.6 * vnoise(x, y, seed + 6)) W.ground[t] = G.WATER;
  }
  // distance to the nearest water (chebyshev, capped)
  for (let t = 0; t < n; t++) W.waterDist[t] = W.ground[t] === G.WATER ? 0 : 99;
  for (let pass = 0; pass < 14; pass++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); let b = W.waterDist[t];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inb(x + dx, y + dy)) b = Math.min(b, W.waterDist[idx(x + dx, y + dy)] + 1);
    W.waterDist[t] = b;
  }
  for (let t = 0; t < n; t++) W.seaDist[t] = W.sea[t] ? 0 : 99;
  for (let pass = 0; pass < 12; pass++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); let b = W.seaDist[t];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inb(x + dx, y + dy)) b = Math.min(b, W.seaDist[idx(x + dx, y + dy)] + 1);
    W.seaDist[t] = b;
  }
  // ---- the cave: a cliff at the foot of the range, east of the falls, opening towards the valley
  let cave = null, cs = -1e9;
  for (let x = xs + 4; x <= xs + 11; x++) { const y = foot[x] - 1, t = idx(x, y); if (!inb(x, y + 1) || W.ground[t] !== G.MOUNT || W.ground[idx(x, y + 1)] !== G.GRASS) continue; const s = W.height[t] * 2 - Math.abs(x - (xs + 7)); if (s > cs) { cs = s; cave = { x, y }; } }
  if (!cave) cave = { x: xs + 7, y: foot[xs + 7] - 1 };
  W.height[idx(cave.x, cave.y)] = Math.max(W.height[idx(cave.x, cave.y)], 9); W.cave = cave;
  // ---- settlement site: an open meadow on the east bank, a short walk from the cave and the river
  let site = null, bestS = -1e9;
  for (let y = fy + 3; y < fy + 14; y++) for (let x = xs + 4; x < xs + 14; x++) {
    const t = idx(x, y); if (!inb(x, y) || W.ground[t] !== G.GRASS) continue;
    const s = -Math.abs(W.waterDist[t] - 5) * 1.2 - Math.hypot(x - (cave.x + 1), y - (cave.y + 8)) * 0.6;
    if (s > bestS) { bestS = s; site = { x, y }; }
  }
  W.site = site;
  // ---- rocky hills to quarry: under the range in the east, and a few outcrops a walk away from the settlement
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (W.ground[t] !== G.GRASS) continue;
    const near = y - foot[x];
    const hill = (x > xs + 16 && near >= 0 && near < 4 ? 0.62 - near * 0.12 : 0) + fbm(x / 3.5, y / 3.5, seed + 11) * 0.55;
    if (hill > 0.72 && Math.hypot(x - site.x, y - site.y) > 9 && W.seaDist[t] > 3) { W.ground[t] = G.ROCK; W.stone[t] = 45 + Math.floor(hash2(x, y, seed) * 60); }
  }
  for (let k = 0; k < 4; k++) { // outcrops near (but not on) the settlement
    const a = 2.5 + k * 0.32 + hash2(seed, k + 20) * 0.25, r = 11 + hash2(seed, k + 30) * 4, ox = Math.round(site.x + Math.cos(a) * r), oy = Math.round(site.y + Math.sin(a) * r);   // across the river, west
    for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) { const x = ox + dx, y = oy + dy; if (inb(x, y) && W.ground[idx(x, y)] === G.GRASS && W.seaDist[idx(x, y)] > 3) { W.ground[idx(x, y)] = G.ROCK; W.stone[idx(x, y)] = 35 + Math.floor(hash2(x, y, seed + 1) * 40); } }
  }
  // fertility: an alluvial plain beside the river, poor on stone
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (W.ground[t] !== G.GRASS) { W.fert[t] = 0; continue; }
    W.fert[t] = clamp((0.24 + 0.28 * fbm(x / 6, y / 6, seed + 40) + Math.max(0, 1 - W.waterDist[t] / 10) * 0.5 + (x < rx[y] ? 0.08 : 0)) * (W.seaDist[t] <= 2 ? 0.45 : W.seaDist[t] <= 4 ? 0.8 : 1), 0.05, 1);   // salty sand by the sea
  }
  // forest: clustered; the settlement meadow, the river banks and the western floodplain are kept open
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (W.ground[t] !== G.GRASS) continue;
    const dS = Math.hypot(x - site.x, y - site.y), west = x < rx[y] ? Math.max(0, 1 - Math.abs(x - (rx[y] - 8)) / 7) * 0.14 : 0;
    const f = fbm(x / 7 + 10, y / 7, seed + 60) - (dS < 9 ? (9 - dS) * 0.055 : 0) - (W.waterDist[t] <= 1 ? 0.12 : 0) - west + (hash2(x, y, seed + 7) - 0.5) * 0.07 + (y - foot[x] < 3 ? 0.06 : 0);
    W.tree[t] = W.seaDist[t] <= 1 ? 0 : f > 0.6 ? 3 : f > 0.54 ? 2 : f > 0.48 ? 1 : 0;
  }
  W.height0.set(W.height);   // the original geography is recorded once; human modifications change `height`, never `height0`
  return W;
}
export const forestSum = W => { let s = 0; for (let i = 0; i < W.tree.length; i++) s += W.tree[i]; return s; };
