// The static world of a civilization (C1c). There is NO ecosystem here: no animals, no food webs, no population or biomass dynamics. A world is the terrain of the valley
// (src/world.js, read-only), trees as fixed scenery that also carry structures, and a few kinds of resource DEPOSITS on the land: fruit and seed (forage), plant fibre and
// twigs. A deposit has a fixed capacity and refills by a constant fraction of what is missing each month (slower in winter); nothing competes for it, nothing reproduces.
// Weather is a deterministic function of the seed and the month. DOM-free; the same (seed, ticks) always gives the same world.
import { createWorld, N, G } from '../world.js';
import { keyed, STREAM, clamp } from '../evo/rng.js';
import { hash2 } from '../rng.js';

export const TILE = { OPEN: 0, MOUNT: 1, FRESH: 2, SEA: 3, BEACH: 4 };
export const KINDS = ['forage', 'fibre', 'twig'];
const REGEN = { forage: 0.07, fibre: 0.06, twig: 0.03 }, SEASON_REGEN = [1.2, 1, 0.55, 0.12];   // fraction of the missing amount that comes back each month; by season
const TERRAIN = new Map();
const terrainOf = seed => { let w = TERRAIN.get(seed); if (!w) { w = createWorld(seed); TERRAIN.set(seed, w); } return w; };
export const seasonOf = t => Math.floor((((t % 12) + 12) % 12) / 3);

export function createStaticWorld(seed) {
  const W = terrainOf(seed), n = N * N, cls = new Uint8Array(n), crown = new Uint8Array(n), cap = {}, stock = {};
  for (const k of KINDS) { cap[k] = new Float64Array(n); stock[k] = new Float64Array(n); }
  for (let t = 0; t < n; t++) {
    const g = W.ground[t];
    if (W.sea[t]) { cls[t] = TILE.SEA; continue; }
    if (g === G.WATER) { cls[t] = TILE.FRESH; continue; }
    if (g === G.MOUNT) cls[t] = TILE.MOUNT; else cls[t] = W.seaDist[t] === 1 ? TILE.BEACH : TILE.OPEN;
    if (cls[t] === TILE.BEACH || g === G.ROCK) continue;
    const x = t % N, y = (t / N) | 0, fert = W.fert[t] || 0.5, wet = W.waterDist[t] <= 3 ? 1.6 : 1;
    // trees are fixed scenery: the terrain's canopy, thinned a little so that the woodland is not solid (a crown level 0..3 per tile; the same map is drawn, carries structures and bears twigs)
    const tree = crown[t] = W.tree[t] >= 2 ? W.tree[t] : W.tree[t] === 1 && hash2(x, y, 31) < 0.6 ? 1 : 0;
    if (cls[t] === TILE.MOUNT) { if (W.height[t] <= 10 && tree > 0) { cap.twig[t] = 2.5 * tree; cap.forage[t] = 0.9 * tree; } continue; }
    cap.forage[t] = 10 * fert * (0.45 + 0.3 * tree);                 // fruit, nuts and seeds: richer under trees, on fertile ground
    cap.fibre[t] = tree === 0 ? 7 * fert * wet : 2.2 * fert * wet;    // grass, reed and bark fibre: richest on open, wet ground
    cap.twig[t] = tree * 4.2;                                          // fallen twigs and light branches: where trees stand
  }
  for (const k of KINDS) stock[k].set(cap[k]);
  const world = { seed, t: 0, W, cls, crown, cap, stock, ledger: { harvested: 0, regrown: 0 } };
  Object.defineProperty(world, 'W', { enumerable: false });
  return world;
}
// one month: deposits refill (simple, constant fractions; no dynamics)
export function stepStatic(world, t) {
  const sf = SEASON_REGEN[seasonOf(t)];
  for (const k of KINDS) { const c = world.cap[k], s = world.stock[k], r = REGEN[k] * sf; let add = 0; for (let i = 0; i < s.length; i++) { const d = (c[i] - s[i]) * r; s[i] += d; add += d; } world.ledger.regrown += add; }
  world.t = t + 1;
}
// weather: deterministic from the seed and the month (rain 0..1.5, storms in the stormy months, a seasonal temperature)
export function weatherAt(seed, t) {
  const m = (((t % 12) + 12) % 12), r = keyed(seed, STREAM.climate, 0, t, 5), season = Math.floor(m / 3);
  return { rain: 0.25 + 0.75 * r + (season === 0 || season === 2 ? 0.2 : 0), storm: r > 0.84 && (m < 4 || m > 8) ? 1 : 0, temp: [9, 21, 11, -2][season] };
}
export const staticHash = world => { let h = 2166136261 >>> 0; const f = new Float64Array(1), u = new Uint32Array(f.buffer); const mix = v => { f[0] = v; h = Math.imul(h ^ u[0], 16777619) >>> 0; h = Math.imul(h ^ u[1], 16777619) >>> 0; }; mix(world.t); for (const k of KINDS) for (let i = 0; i < world.stock[k].length; i += 3) mix(world.stock[k][i]); return h >>> 0; };
export const snapshotStatic = w => ({ seed: w.seed, t: w.t, stock: Object.fromEntries(KINDS.map(k => [k, Float64Array.from(w.stock[k])])), ledger: { ...w.ledger } });
export function restoreStatic(o) {
  if (!o || !o.stock) throw new Error('not a static world record'); const w = createStaticWorld(o.seed);
  for (const k of KINDS) { const a = o.stock[k]; if (!a || a.length !== w.stock[k].length) throw new Error('static world record damaged: ' + k); for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i]) || a[i] < 0 || a[i] > w.cap[k][i] + 1e-6) throw new Error('static world record damaged: a deposit is out of range'); w.stock[k].set(a); }
  w.t = o.t; w.ledger = { harvested: 0, regrown: 0, ...(o.ledger || {}) }; return w;
}
export const totalStock = (w, k) => { let s = 0; for (const v of w.stock[k]) s += v; return s; };
export { N };
