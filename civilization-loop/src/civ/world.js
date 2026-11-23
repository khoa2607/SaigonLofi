// A world with ONE civilization (C1c): the static world (terrain, fixed trees, resource deposits; no ecosystem) plus one civilization of the shared core, stepped together.
// One tick = one month. Order inside a tick: the deposits refill, then the civilization acts (reads the deposits, writes only through harvest). Deterministic; plain data.
import { createStaticWorld, stepStatic, staticHash, snapshotStatic, restoreStatic } from '../world/static.js';
import { createCiv, stepCiv, snapshotCiv, restoreCiv, hashCiv, summarize } from '../core/model.js';
import { createStaticEnv } from './static-env.js';
import { profileOf } from '../species/index.js';

function attach(S, profile, civ) {
  Object.defineProperty(S, 'P', { value: profile, enumerable: false, writable: true });
  Object.defineProperty(S, 'cenv', { value: createStaticEnv(S.world), enumerable: false, writable: true });
  S.civ = civ; return S;
}
export function createCivWorld(seed, profileId, opts = {}) {
  const P = opts.profile || profileOf(profileId), S = { seed, species: P.id, t: 0, world: createStaticWorld(seed) }; attach(S, P, null);   // `opts.profile`: a variant of a profile (tests)
  S.cenv.setTick(0); S.civ = createCiv(P, seed, S.cenv, { tick: 0 }); return S;
}
export function stepCivWorld(S, n = 1) {
  for (let i = 0; i < n; i++) { stepStatic(S.world, S.t); S.cenv.setTick(S.t); stepCiv(S.civ, S.P, S.cenv, S.t); S.t++; }
  return S;
}
export const civHash = S => (staticHash(S.world) ^ Math.imul(hashCiv(S.civ), 2654435761)) >>> 0;
export const snapshotCivWorld = S => ({ schema: 2, seed: S.seed, t: S.t, species: S.P.id, world: snapshotStatic(S.world), civ: snapshotCiv(S.civ) });
export function restoreCivWorld(o) {
  if (!o || o.schema !== 2 || !o.civ || !o.species) throw new Error('not a world with a civilization');
  const P = profileOf(o.species), S = { seed: o.seed, species: o.species, t: o.t, world: restoreStatic(o.world) }; attach(S, P, restoreCiv(o.civ)); S.cenv.setTick(S.t); return S;
}
export const civSummary = S => ({ tick: S.t, civ: summarize(S.civ, S.P) });
