// A small deterministic environment on a square grid. It implements the environment interface that the shared core expects, and exists so that civilizations can be
// run and tested without the full ecological world (headless tests, the species-independence proof). The real adapter over the ecology is src/civ/world-env.js.
//   env.season()  env.weather()  env.anchor(medium)  env.sites(medium, x, y, r)  env.harvest(kind, x, y, r, amount, source)  env.deposit(kind, x, y, amount)  env.tick(t)
import { keyed, STREAM } from '../evo/rng.js';

export function createGridEnv(seed, opts = {}) {
  const n = opts.size || 28, N = n * n, kinds = opts.resources || {}, media = opts.media || { ground: { slots: 2 } };
  const stock = {}, cap = {}, fertile = new Float32Array(N); let t = 0;
  for (let i = 0; i < N; i++) fertile[i] = 0.3 + 0.7 * keyed(seed, STREAM.worldgen, 0, i, 1);
  for (const k in kinds) { cap[k] = new Float32Array(N); stock[k] = new Float32Array(N); for (let i = 0; i < N; i++) { const rich = fertile[i] * (kinds[k].density || 1) * (0.5 + keyed(seed, STREAM.worldgen, 0, i, 2 + kinds[k].salt)); cap[k][i] = kinds[k].tile * rich; stock[k][i] = cap[k][i]; } }
  const env = {
    n, stock, cap, deposited: {},
    season: () => Math.floor((((t % 12) + 12) % 12) / 3),
    weather: () => { const m = ((t % 12) + 12) % 12, r = keyed(seed, STREAM.climate, 0, t, 5); return { rain: 0.3 + 0.7 * r, storm: r > 0.82 && (m < 3 || m > 8) ? 1 : 0, temp: 0 }; },
    tick(tk) { t = tk; for (const k in kinds) { const g = kinds[k].regen; for (let i = 0; i < N; i++) stock[k][i] = Math.min(cap[k][i], stock[k][i] + cap[k][i] * g); } },
    anchor() { let best = -1, bi = 0; const c = (n - 1) / 2; for (let i = 0; i < N; i++) { const x = i % n, y = (i / n) | 0, d = Math.hypot(x - c, y - c); if (d > n * 0.3) continue; let s = 0; for (const k in kinds) s += cap[k][i]; s += keyed(seed, STREAM.worldgen, 0, i, 9) * 0.5 * (kinds[Object.keys(kinds)[0]].tile); if (s > best) { best = s; bi = i; } } return { x: bi % n + 0.5, y: ((bi / n) | 0) + 0.5 }; },
    sites(medium, x, y, r) {
      const m = media[medium] || { slots: 1 }, out = [], x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(n - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(n - 1, Math.ceil(y + r));
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { if (Math.hypot(i + 0.5 - x, j + 0.5 - y) > r) continue; const k = j * n + i; out.push({ key: k, x: i + 0.5, y: j + 0.5, quality: fertile[k], slots: m.slots }); }
      return out;
    },
    harvest(kind, x, y, r, amount) {
      const s = stock[kind]; if (!s || amount <= 0) return 0; const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(n - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(n - 1, Math.ceil(y + r)); let tot = 0;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) <= r) tot += s[j * n + i];
      const got = Math.min(amount, tot * 0.6); if (got <= 0) return 0; const f = got / tot;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) <= r) s[j * n + i] *= 1 - f;
      return got;
    },
    deposit(kind, x, y, amount) { env.deposited[kind] = (env.deposited[kind] || 0) + amount; },
  };
  return env;
}
