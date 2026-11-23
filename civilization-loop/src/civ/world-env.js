// The real environment of a civilization: an adapter over the evolutionary world (terrain, habitat cells, climate, ecology). It implements the environment interface
// of the shared core (see src/core/env-grid.js). READS terrain and ecology freely; the ONLY writes are the explicit exchange calls (harvest from a producer guild,
// deposit into the detritus), both recorded in the ecology's biomass ledger (SC-8).
import { N } from '../world.js';
import { CS, CN, TC, terrainFor } from '../evo/habitat.js';
import { GI } from '../evo/species.js';
import { harvestGuild, depositDetritus } from '../evo/ecology.js';
import { seasonOf } from '../evo/clock.js';
import { keyed, STREAM, clamp } from '../evo/rng.js';

const cellOf = (x, y) => clamp(Math.floor(y / CS), 0, CN - 1) * CN + clamp(Math.floor(x / CS), 0, CN - 1);

export function createWorldEnv(S) {
  const H = S.H, E = S.eco, W = terrainFor(S.seed); let tick = 0, anchorCache = null;
  const cov = (g, c) => { const k = E.X.K[g][c]; return k > 1e-6 ? clamp(E.P[g][c] / (0.55 * k), 0, 1.3) : 0; };
  const env = {
    setTick(t) { tick = t; },
    season: () => seasonOf(tick),
    weather() { const a = S.civ ? S.civ.anchor : anchorCache, c = a ? cellOf(a.x, a.y) : 0, rain = S.clim.Rain[c]; return { rain: clamp(rain / 3, 0, 1.5), storm: clamp((rain - 1.8) / 1.5, 0, 1) * (S.clim.T[c] > 2 ? 1 : 0.4), temp: S.clim.T[c] }; },
    // the founding site: a woodland with water nearby, away from the mountains and the sea, deterministic for the seed
    anchor(medium) {
      if (anchorCache) return anchorCache; let best = -1, bx = 40, by = 40;
      for (let y = 6; y < N - 6; y += 2) for (let x = 6; x < N - 6; x += 2) {
        const t = y * N + x; if (H.cls[t] !== TC.OPEN) continue; let tree = 0, wet = 0, n = 0;
        for (let j = -5; j <= 5; j += 2) for (let i = -5; i <= 5; i += 2) { const u = (y + j) * N + (x + i); if (u < 0 || u >= N * N) continue; n++; if (H.cls[u] === TC.OPEN) tree += H.pot[GI.tree][u]; if (H.cls[u] === TC.FRESH) wet++; }
        const mountain = H.C.mountFrac[cellOf(x, y)], sc = tree / n + 0.5 * Math.min(1, wet / 3) - 1.2 * mountain - Math.hypot(x - 40, y - 42) * 0.01 + keyed(S.seed, STREAM.civilization, 0, t, 1) * 0.15;
        if (sc > best) { best = sc; bx = x; by = y; }
      }
      anchorCache = { x: bx + 0.5, y: by + 0.5 }; return anchorCache;
    },
    // candidate sites for structures that live in the canopy: land tiles whose tree cover can carry them; `slots` is how many structures can be stacked in that crown
    sites(medium, x, y, r) {
      const out = [], x0 = Math.max(1, Math.floor(x - r)), x1 = Math.min(N - 2, Math.ceil(x + r)), y0 = Math.max(1, Math.floor(y - r)), y1 = Math.min(N - 2, Math.ceil(y + r));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        if (Math.hypot(i + 0.5 - x, j + 0.5 - y) > r) continue; const t = j * N + i, k = H.cls[t]; if (k !== TC.OPEN && k !== TC.MOUNT) continue;
        const c = cellOf(i, j), q = H.pot[GI.tree][t] * cov(GI.tree, c); if (q < 0.3) continue;
        out.push({ key: t, x: i + 0.5, y: j + 0.5, quality: q, slots: 1 + Math.floor(q * 4.2) });
      }
      return out;
    },
    // gathering: `source` lists producer guilds with a share and the biomass that one unit of the resource costs; the request is spread over the cells in reach
    harvest(kind, x, y, r, amount, source) {
      // `frac` (per source): the most that can be taken from a cell's standing biomass in one month (a gentle tap on slow-growing guilds)
      if (!(amount > 0) || !source) return 0; let units = 0; const cx0 = clamp(Math.floor((x - r) / CS), 0, CN - 1), cx1 = clamp(Math.floor((x + r) / CS), 0, CN - 1), cy0 = clamp(Math.floor((y - r) / CS), 0, CN - 1), cy1 = clamp(Math.floor((y + r) / CS), 0, CN - 1);
      for (const s of source) {
        const g = GI[s.guild], want = amount * s.w * s.unit; if (want <= 0) continue; const cells = []; let tot = 0;
        for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) { const c = cy * CN + cx, d = Math.hypot((cx + 0.5) * CS - x, (cy + 0.5) * CS - y); if (d > r + CS * 0.7) continue; const w = E.P[g][c] * (H.area[g][c] > 0 ? 1 : 0); if (w > 0) { cells.push([c, w]); tot += w; } }
        if (tot <= 0) continue; let got = 0; for (const [c, w] of cells) got += harvestGuild(E, g, c, Math.min(want * w / tot, E.P[g][c] * (s.frac === undefined ? 0.5 : s.frac))); units += got / s.unit;
      }
      return units;
    },
    deposit(kind, x, y, amount) { depositDetritus(E, cellOf(x, y), amount * 10); },
  };
  return env;
}
