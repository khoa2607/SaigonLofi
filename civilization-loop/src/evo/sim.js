// The evolutionary world: orchestrates the subsystems in a fixed order (E0). Pure simulation: no DOM, no renderer, no legacy imports.
//   World (terrain, from ../world.js, read-only)  ->  Habitat cells (derived)  ->  Climate  ->  Ecology (producers, populations, food web)
// One tick = one month. A world is a function of (seed, cfg, number of ticks): the same inputs always give the same state.
import { CFG_DEFAULT, yearOf, monthOf, seasonOf } from './clock.js';
import { buildHabitat } from './habitat.js';
import { createClimate } from './climate.js';
import { createEcology, stepEcology, totals, speciesBiomass } from './ecology.js';
import { NS, NG } from './species.js';

export const EVO_SCHEMA = 1;
const HCACHE = new Map();
export function habitatFor(seed) { let h = HCACHE.get(seed); if (!h) { h = buildHabitat(seed); HCACHE.set(seed, h); } return h; }

export function createEvoWorld(seed, opts = {}) {
  const cfg = { ...CFG_DEFAULT, ...(opts.cfg || {}) }, H = habitatFor(seed);
  const S = { schema: EVO_SCHEMA, seed, cfg, t: 0, clim: createClimate(H, seed), eco: createEcology(H, seed) };
  Object.defineProperty(S, 'H', { value: H, enumerable: false, writable: true });
  // warm start: a silent ecological history (negative ticks) so that the first frame already shows a settled ecosystem
  const warm = opts.warmStart === undefined ? cfg.warmStartYears * 12 : opts.warmStart;
  for (let k = -warm; k < 0; k++) stepEcology(S.eco, H, S.clim, seed, k, cfg);
  return S;
}
export function stepEvo(S, n = 1) { for (let i = 0; i < n; i++) { stepEcology(S.eco, S.H, S.clim, S.seed, S.t, S.cfg); S.t++; } return S; }

export const worldYear = S => yearOf(S.t), worldMonth = S => monthOf(S.t), worldSeason = S => seasonOf(S.t);

// ---- state hash (deterministic replay checks): FNV over every state array
export function stateHash(S) {
  let h = 2166136261 >>> 0; const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  const mix = v => { f[0] = v; h = Math.imul(h ^ u[0], 16777619) >>> 0; h = Math.imul(h ^ u[1], 16777619) >>> 0; };
  mix(S.t); for (const a of S.eco.P) for (const v of a) mix(v); for (const a of S.eco.A) for (const v of a) mix(v);
  for (const v of S.eco.Dt) mix(v); for (const v of S.eco.Cr) mix(v); for (const v of S.eco.Nu) mix(v); for (const a of S.eco.Sat) for (const v of a) mix(v);
  for (const v of S.clim.M) mix(v); for (const v of S.clim.Snow) mix(v); return h >>> 0;
}
// ---- persistence of the world (plain data with typed arrays; the habitat is derived from the seed and never saved)
export function snapshot(S) {
  return { schema: EVO_SCHEMA, seed: S.seed, cfg: { ...S.cfg }, t: S.t,
    clim: { M: Float64Array.from(S.clim.M), Snow: Float64Array.from(S.clim.Snow), T: Float64Array.from(S.clim.T), Rain: Float64Array.from(S.clim.Rain), osc: S.clim.osc },
    eco: { P: S.eco.P.map(a => Float64Array.from(a)), A: S.eco.A.map(a => Float64Array.from(a)), Sat: S.eco.Sat.map(a => Float64Array.from(a)), Dt: Float64Array.from(S.eco.Dt), Cr: Float64Array.from(S.eco.Cr), Nu: Float64Array.from(S.eco.Nu), ledger: { ...S.eco.ledger } } };
}
export function restore(o) {
  if (!o || o.schema !== EVO_SCHEMA) throw new Error('not an evolutionary world save (schema ' + (o && o.schema) + ')');
  const H = habitatFor(o.seed), S = { schema: EVO_SCHEMA, seed: o.seed, cfg: { ...CFG_DEFAULT, ...o.cfg }, t: o.t, clim: createClimate(H, o.seed), eco: createEcology(H, o.seed) };
  const NC = H.NC, chk = (a, n, nm) => { if (!a || a.length !== n) throw new Error(`save damaged: ${nm} has ${a && a.length} entries, expected ${n}`); };
  for (const k of ['M', 'Snow', 'T', 'Rain']) { chk(o.clim[k], NC, 'clim.' + k); S.clim[k].set(o.clim[k]); } S.clim.osc = o.clim.osc;
  if (o.eco.P.length !== NG || o.eco.A.length !== NS) throw new Error('save damaged: species or guild count differs');
  for (let g = 0; g < NG; g++) { chk(o.eco.P[g], NC, 'P'); S.eco.P[g].set(o.eco.P[g]); }
  for (let s = 0; s < NS; s++) { chk(o.eco.A[s], NC, 'A'); S.eco.A[s].set(o.eco.A[s]); chk(o.eco.Sat[s], NC, 'Sat'); S.eco.Sat[s].set(o.eco.Sat[s]); }
  for (const k of ['Dt', 'Cr', 'Nu']) { chk(o.eco[k], NC, k); S.eco[k].set(o.eco[k]); } S.eco.ledger = { harvested: 0, deposited: 0, ...o.eco.ledger };
  for (const a of [...S.eco.P, ...S.eco.A, S.eco.Dt, S.eco.Cr, S.eco.Nu]) for (const v of a) if (!Number.isFinite(v) || v < 0) throw new Error('save damaged: a negative or non-finite value');
  Object.defineProperty(S, 'H', { value: H, enumerable: false, writable: true });
  return S;
}
// ---- summary for diagnostics and tests
export function summary(S) { const T = totals(S.eco), sb = speciesBiomass(S.eco); return { year: worldYear(S), month: worldMonth(S), tick: S.t, ...T, speciesPresent: sb.filter(v => v > 1e-6).length, species: sb }; }
