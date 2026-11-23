// The environment of a civilization in the static world: it implements the environment interface of the shared core (see src/core/env-grid.js) over terrain, fixed trees and
// resource deposits. Reads freely; the only writes are harvest (a deposit loses what is taken) and deposit (a no-op record: waste simply disappears; there is no ecosystem to feed).
import { N, TILE, weatherAt, seasonOf } from '../world/static.js';
import { keyed, STREAM, clamp } from '../evo/rng.js';

export function createStaticEnv(world) {
  let tick = 0, anchorCache = null; const { W, cls, crown } = world;
  const env = {
    setTick(t) { tick = t; },
    season: () => seasonOf(tick),
    weather: () => weatherAt(world.seed, tick),
    // the founding site: a woodland with water nearby, away from the mountains and the sea, deterministic for the seed
    anchor() {
      if (anchorCache) return anchorCache; let best = -1, bx = 40, by = 40;
      for (let y = 6; y < N - 6; y += 2) for (let x = 6; x < N - 6; x += 2) {
        const t = y * N + x; if (cls[t] !== TILE.OPEN) continue; let tree = 0, wet = 0, mount = 0, n = 0;
        for (let j = -5; j <= 5; j += 2) for (let i = -5; i <= 5; i += 2) { const u = (y + j) * N + (x + i); n++; if (cls[u] === TILE.OPEN) tree += crown[u] / 3; if (cls[u] === TILE.FRESH) wet++; if (cls[u] === TILE.MOUNT) mount++; }
        const sc = tree / n + 0.5 * Math.min(1, wet / 3) - 1.2 * mount / n - Math.hypot(x - 40, y - 42) * 0.01 + keyed(world.seed, STREAM.civilization, 0, t, 1) * 0.15;
        if (sc > best) { best = sc; bx = x; by = y; }
      }
      anchorCache = { x: bx + 0.5, y: by + 0.5 }; return anchorCache;
    },
    // candidate sites for structures that live in tree crowns: land tiles with trees; `slots` is how many structures can be stacked in that crown
    sites(medium, x, y, r) {
      const out = [], x0 = Math.max(1, Math.floor(x - r)), x1 = Math.min(N - 2, Math.ceil(x + r)), y0 = Math.max(1, Math.floor(y - r)), y1 = Math.min(N - 2, Math.ceil(y + r));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        if (Math.hypot(i + 0.5 - x, j + 0.5 - y) > r) continue; const t = j * N + i, k = cls[t]; if (k !== TILE.OPEN && k !== TILE.MOUNT) continue; const tr = crown[t]; if (tr < 1) continue;
        out.push({ key: t, x: i + 0.5, y: j + 0.5, quality: tr / 3, slots: 1 + tr });
      }
      return out;
    },
    // gathering: take from the deposits of that kind within reach, in proportion to what each holds
    harvest(kind, x, y, r, amount) {
      const s = world.stock[kind]; if (!s || !(amount > 0)) return 0; const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(N - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(N - 1, Math.ceil(y + r)); let tot = 0;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) <= r) tot += s[j * N + i];
      const got = Math.min(amount, tot); if (got <= 0) return 0; const f = got / tot;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) <= r) s[j * N + i] *= 1 - f;
      world.ledger.harvested += got; return got;
    },
    deposit() {},
  };
  return env;
}
