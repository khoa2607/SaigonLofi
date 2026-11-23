// Habitat: the ecological cells laid over the existing terrain (E1). The terrain generator (../world.js) is reused read-only: mountains with a cave and waterfall,
// the river and delta, lake and sea, beach, fertility. Nothing here depends on the legacy civilization (eras, population, buildings).
// The map is 80x80 tiles; habitat cells are 8x8 tiles (a 10x10 grid = 100 cells), the unit of ecological simulation. Cells are derived data: the same seed always gives
// the same cells, so they are never saved.
import { createWorld, N, G } from '../world.js';
import { NG, GI } from './species.js';

export const CS = 8, CN = N / CS, NC = CN * CN;
export const TC = { OPEN: 0, MOUNT: 1, FRESH: 2, SEA: 3, BEACH: 4 };   // tile classes
const idx = (x, y) => y * N + x;
const WORLDS = new Map();
export function terrainFor(seed) { let w = WORLDS.get(seed); if (!w) { w = createWorld(seed); WORLDS.set(seed, w); } return w; }

export function buildHabitat(seed) {
  const W = terrainFor(seed), n = N * N;
  const cls = new Uint8Array(n), pot = Array.from({ length: NG }, () => new Float32Array(n));   // pot[g][tile]: how much of a tile a producer guild can use (0..1)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y), g = W.ground[t], h = W.height[t], fert = W.fert[t] || 0.5, wd = W.waterDist[t];
    if (W.sea[t]) { cls[t] = TC.SEA; const depth = y - W.coastY[x]; pot[GI.phyto][t] = 1; pot[GI.seagrass][t] = depth < 3 ? 1 : depth < 6 ? 0.35 : 0; continue; }
    if (g === G.WATER) { cls[t] = TC.FRESH; pot[GI.algae][t] = 1; continue; }
    if (g === G.MOUNT) {
      cls[t] = TC.MOUNT; const k = 0.4 + 0.8 * fert;
      pot[GI.grass][t] = (h <= 8 ? 0.55 : h <= 14 ? 0.2 : 0.05) * k; pot[GI.shrub][t] = (h <= 12 ? 0.6 : h <= 18 ? 0.2 : 0) * k; pot[GI.tree][t] = (h <= 12 ? 0.85 : h <= 16 ? 0.3 : 0) * k; continue;
    }
    // land: open ground, riverbank and shore
    const beach = W.seaDist[t] === 1, k = 0.4 + 0.8 * fert, slope = Math.max(0, 7 - (y - (W.foot[x] || 0))) / 7;
    cls[t] = beach ? TC.BEACH : TC.OPEN;
    if (beach) { pot[GI.grass][t] = 0.2; pot[GI.shrub][t] = 0.2 * k; continue; }
    const rock = g === G.ROCK ? 0.45 : 1;
    pot[GI.grass][t] = 1 * rock * k; pot[GI.shrub][t] = (0.35 + 0.45 * slope) * rock * k; pot[GI.tree][t] = (wd <= 1 ? 0.55 : 0.95) * rock * k;
    pot[GI.reed][t] = wd <= 2 ? (wd <= 1 ? 1 : 0.55) * k : 0;
  }
  // cell aggregation
  const cells = [], area = Array.from({ length: NG }, () => new Float64Array(NC));
  const C = { nLand: new Float64Array(NC), nMount: new Float64Array(NC), nFresh: new Float64Array(NC), nSea: new Float64Array(NC), nBeach: new Float64Array(NC), nShallow: new Float64Array(NC), nWet: new Float64Array(NC),
    meanH: new Float64Array(NC), fert: new Float64Array(NC), rainF: new Float64Array(NC), seaFrac: new Float64Array(NC), freshFrac: new Float64Array(NC), mountFrac: new Float64Array(NC), cx: new Float64Array(NC), cy: new Float64Array(NC) };
  for (let cy = 0; cy < CN; cy++) for (let cx = 0; cx < CN; cx++) {
    const c = cy * CN + cx; let hs = 0, hn = 0, fs = 0, fn = 0;
    for (let y = cy * CS; y < cy * CS + CS; y++) for (let x = cx * CS; x < cx * CS + CS; x++) {
      const t = idx(x, y), k = cls[t];
      if (k === TC.SEA) { C.nSea[c]++; if (y - W.coastY[x] < 4) C.nShallow[c]++; } else if (k === TC.FRESH) C.nFresh[c]++; else if (k === TC.MOUNT) { C.nMount[c]++; hs += W.height[t]; hn++; } else { C.nLand[c]++; if (k === TC.BEACH) C.nBeach[c]++; fs += W.fert[t] || 0.5; fn++; if (W.waterDist[t] <= 2 && k !== TC.BEACH) C.nWet[c]++; }
      for (let g = 0; g < NG; g++) area[g][c] += pot[g][t];
    }
    C.meanH[c] = hn ? hs / hn : 0; C.fert[c] = fn ? fs / fn : 0.5; C.cx[c] = cx; C.cy[c] = cy;
    C.seaFrac[c] = C.nSea[c] / (CS * CS); C.freshFrac[c] = C.nFresh[c] / (CS * CS); C.mountFrac[c] = C.nMount[c] / (CS * CS);
    C.rainF[c] = Math.max(0.5, 1 + 0.6 * C.mountFrac[c] - 0.15 * C.seaFrac[c]);   // orographic rain: wetter near the range
  }
  // neighbour graph (8 neighbours) with permeability for walkers, fliers and swimmers
  const nb = Array.from({ length: NC }, () => []);
  for (let cy = 0; cy < CN; cy++) for (let cx = 0; cx < CN; cx++) {
    const c = cy * CN + cx;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= CN || y >= CN) continue; const m = y * CN + x, w = dx && dy ? 0.7 : 1;   // diagonal neighbours are farther
      const seaBlock = Math.max(C.seaFrac[c], C.seaFrac[m]) > 0.85, river = (C.freshFrac[c] > 0.08) !== (C.freshFrac[m] > 0.08) ? 0.55 : 1;
      const climb = 1 - 0.5 * Math.max(C.mountFrac[c], C.mountFrac[m]);
      const walk = seaBlock ? 0 : w * river * climb, fly = w;
      const fresh = C.freshFrac[c] > 0.05 && C.freshFrac[m] > 0.05 ? w : (C.freshFrac[c] > 0.05 && C.seaFrac[m] > 0.05) || (C.seaFrac[c] > 0.05 && C.freshFrac[m] > 0.05) ? 0.25 * w : 0;
      const sea = C.seaFrac[c] > 0.15 && C.seaFrac[m] > 0.15 ? w : 0;
      nb[c].push({ m, walk, fly, fresh, sea });
    }
  }
  return { seed, W, cls, pot, area, C, nb, NC, CN, CS };
}
// Static fractions (0..1 of a cell's 64 tiles) used for the habitat vector and diagnostics.
export function cellBiome(H, c) {
  const C = H.C, sea = C.seaFrac[c], fresh = C.freshFrac[c], mount = C.mountFrac[c];
  if (sea > 0.5) return 'sea'; if (mount > 0.5) return 'mountain'; if (fresh > 0.18) return 'river'; if (C.nBeach[c] > 4 || sea > 0.1) return 'coast';
  if (C.nWet[c] > 16) return 'wetland'; return H.area[GI.tree][c] > H.area[GI.grass][c] * 0.9 ? 'forest' : 'grassland';
}
