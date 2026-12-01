// The Civilization Loop application shell (C1c): ONE entry point for every civilization. It decides which species this world has, then starts that species' experience inside the
// same page, with the same HUD, controls, camera and persistence conventions:
//   1. a development/testing override  ?species=human|avian  (never saved, never offered in the interface);
//   2. a URL preview (?seed=, ?new, ?warp, ?era): the seed decides the species, nothing is saved;
//   3. the world already saved in this browser: its species is remembered (pointer 'app', or an existing Human save, or an existing Crested Teal save) and is NEVER re-rolled;
//   4. otherwise a new world: a random seed, the species chosen deterministically from the seed (src/species/playable.js).
// The only species choice in the interface is the New World screen (SC-17a, src/app/newworld.js), which records the chosen species through switchTo. Exactly one civilization species lives in a world. The experiences: Human (legacy engine, src/main.js) and Crested Teal (shared core, src/app/avian-app.js).
import { PLAYABLE, isPlayable, speciesForSeed, randomSeed } from '../species/playable.js';
import { civilizationById } from '../species/registry.js';
import { openAppDb, readPointer, writePointer, legacyWorldExists, hasKey } from './app-store.js';

const q = new URLSearchParams(location.search);
async function decide() {
  const forced = q.get('species'), seedQ = q.has('seed') ? (+q.get('seed') | 0) : null;
  if (forced) { if (!isPlayable(forced)) throw new Error(`"${forced}" is not a playable species`); return { species: forced, seed: seedQ, forced: true, preview: seedQ !== null || q.has('new') || q.has('era') || q.has('warp'), fresh: false }; }
  if (seedQ !== null || q.has('new') || q.has('warp') || q.has('era')) { const seed = seedQ !== null ? seedQ : 7; return { species: speciesForSeed(seed).id, seed, preview: true, fresh: false }; }
  let db = null; try { db = await openAppDb(); } catch (e) { db = null; }
  const ptr = db ? await readPointer(db) : null;
  if (ptr && isPlayable(ptr.species)) return { species: ptr.species, seed: ptr.seed, fresh: !!ptr.fresh, preview: false, db };
  if (await legacyWorldExists()) return { species: 'human', seed: null, fresh: false, preview: false, db };                   // an existing Human world is never re-rolled
  if (db && await hasKey(db, 'civ-active')) return { species: 'avian', seed: null, fresh: false, preview: false, db };       // neither is an existing Crested Teal world
  const seed = randomSeed(), species = speciesForSeed(seed).id; if (db) await writePointer(db, { species, seed, fresh: true });
  return { species, seed, fresh: true, preview: false, db };
}
const d = await decide();
let dbLive = d.db || null;
window.CL_APP = {
  species: d.species, seed: d.seed, fresh: d.fresh, forced: !!d.forced, preview: !!d.preview, pool: PLAYABLE.map(p => p.id), speciesFor: seed => speciesForSeed(seed),
  async db() { if (!dbLive) dbLive = await openAppDb(); return dbLive; },
  // remember which species the current world has (not for previews or the development override)
  async record(species, seed) { if (d.forced || d.preview) return; try { await writePointer(await this.db(), { species, seed, fresh: false }); } catch (e) { console.warn('could not record the world species', e); } },
  async clearFresh() { this.fresh = false; await this.record(this.species, this.seed); },
  // start a new world of whatever species its seed selects: the page is reloaded so that exactly one experience runs
  // start a new world of the given species (New World: the user's explicit choice; without one, the species its seed selects); the page reloads so that exactly one
  // experience runs. Inside the Lofi Worlds gallery frame the reload keeps ?embed=1, so the world keeps driving the gallery's shared music.
  async switchTo(seed, species) { const sp = species && isPlayable(species) ? species : speciesForSeed(seed).id; await writePointer(await this.db(), { species: sp, seed, fresh: true }); location.href = location.pathname + (q.get('embed') === '1' ? '?embed=1' : ''); },
};
await civilizationById(d.species).load(); if (window.CL && !window.CL.species) window.CL.species = d.species;   // the experience of this world's civilization (registry)
