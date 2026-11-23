// A world with a civilization: the evolutionary world (src/evo) plus one civilization of the shared core (src/core), stepped together. One tick = one month.
// Order inside a tick: the world (climate, ecology) first, then the civilization, which reads the finished world tick and writes only through the exchange API.
// The natural world (no civilization) is unchanged: its state, hash and saves do not contain a civilization section.
import { createEvoWorld, stepEvo, stateHash, snapshot, restore, summary } from '../evo/sim.js';
import { createCiv, stepCiv, snapshotCiv, restoreCiv, hashCiv, summarize } from '../core/model.js';
import { createWorldEnv } from './world-env.js';
import { profileOf } from '../species/index.js';

function attach(S, profile, civ) {
  Object.defineProperty(S, 'P', { value: profile, enumerable: false, writable: true });
  Object.defineProperty(S, 'cenv', { value: createWorldEnv(S), enumerable: false, writable: true });
  S.civ = civ; return S;
}
export function createCivWorld(seed, profileId, opts = {}) {
  const S = createEvoWorld(seed, opts), P = opts.profile || profileOf(profileId); attach(S, P, null);   // `opts.profile`: a variant of a profile (tests, experiments)
  S.cenv.setTick(0); S.civ = createCiv(P, seed, S.cenv, { tick: 0 }); return S;
}
export function stepCivWorld(S, n = 1) {
  for (let i = 0; i < n; i++) { stepEvo(S, 1); S.cenv.setTick(S.t - 1); stepCiv(S.civ, S.P, S.cenv, S.t - 1); }
  return S;
}
export const civHash = S => (stateHash(S) ^ Math.imul(hashCiv(S.civ), 2654435761)) >>> 0;
export const snapshotCivWorld = S => ({ ...snapshot(S), civ: snapshotCiv(S.civ), profile: S.P.id });
export function restoreCivWorld(o) {
  if (!o || !o.civ || !o.profile) throw new Error('not a world with a civilization');
  const S = restore(o), P = profileOf(o.profile); attach(S, P, restoreCiv(o.civ)); S.cenv.setTick(S.t - 1); return S;
}
export const civSummary = S => ({ world: summary(S), civ: summarize(S.civ, S.P) });
