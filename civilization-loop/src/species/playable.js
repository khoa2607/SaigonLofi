// The species that can be the one civilization species of a new world (C1c). Only fully implemented, playable species are listed:
//   human  : the Human civilization of M1-M4, run by the legacy engine behind the application shell (src/main.js; broader parity on the shared core is C2)
//   avian  : the Crested Teal, an arboreal / aerial species on the shared core (profile 'arboreal')
// NOT in the pool: the minimal Human reference profile and the dummy test species (development and tests only), and any future species until it is implemented.
// The list comes from the civilization registry (src/species/registry.js: its available entries, in order). A first visit with nothing saved picks the species
// deterministically from the world seed; New World lets the user choose explicitly (src/app/newworld.js). A saved world remembers its species and is never re-rolled.
import { keyed, STREAM } from '../evo/rng.js';
import { availableCivilizations } from './registry.js';

export const PLAYABLE = Object.freeze(availableCivilizations().map(c => Object.freeze({ id: c.id, name: c.name, engine: c.engine, ...(c.profile ? { profile: c.profile } : {}) })));
export const isPlayable = id => PLAYABLE.some(p => p.id === id);
export const playableById = id => PLAYABLE.find(p => p.id === id) || null;
export function speciesForSeed(seed) { const k = keyed(seed | 0, STREAM.species, 0, 0, 1); return PLAYABLE[Math.min(PLAYABLE.length - 1, Math.floor(k * PLAYABLE.length))]; }
export const randomSeed = () => (Math.random() * 1e6) | 0;
