// The civilization registry (SC-17a), headless: the registered civilizations, their order and fields, the rules a new entry must follow, and that the
// first-visit pool (PLAYABLE) is exactly its available entries, in order (so a seed still selects the same species as before). Run: node tests/registry.test.mjs
import { civilizations, civilizationById, availableCivilizations, isAvailable, registerCivilization } from '../src/species/registry.js';
import { PLAYABLE, speciesForSeed } from '../src/species/playable.js';
import { keyed, STREAM } from '../src/evo/rng.js';
let fails = 0, n = 0; const check = (k, ok, info) => { n++; console.log((ok ? 'PASS ' : 'FAIL ') + k + (info !== undefined ? '  ' + JSON.stringify(info) : '')); if (!ok) fails++; };
const throws = f => { try { f(); return false; } catch (e) { return true; } };
const ids = civilizations().map(c => c.id);
check('registered: Human and Avian, in that order', JSON.stringify(ids) === '["human","avian"]', ids);
for (const c of civilizations()) check(`${c.id}: id, display name, title, description, stages, preview painter, status available, experience loader`, /^[a-z][a-z0-9-]*$/.test(c.id) && c.name && c.title && c.blurb.length > 40 && c.stages.length >= 5 && typeof c.preview === 'function' && c.status === 'available' && typeof c.load === 'function', { id: c.id, name: c.name, title: c.title, status: c.status });
check('Human texts: primitive settlements -> villages -> kingdoms -> industry -> modern cities -> Cyberpunk', /primitive settlements/.test(civilizationById('human').blurb) && /Cyberpunk/.test(civilizationById('human').blurb));
check('Avian texts: canopy settlements -> arboreal cities -> aerial civilizations -> Neon Grid -> Aurora Metropolis', /canopy/.test(civilizationById('avian').blurb) && /Aurora Metropolis/.test(civilizationById('avian').blurb) && civilizationById('avian').name === 'Crested Teal');
check('the first-visit pool is exactly the available civilizations, in registry order, with the same fields as before', JSON.stringify(PLAYABLE) === JSON.stringify([{ id: 'human', name: 'Human', engine: 'legacy' }, { id: 'avian', name: 'Crested Teal', engine: 'core', profile: 'arboreal' }]), PLAYABLE);
const OLD = s => ['human', 'avian'][Math.min(1, Math.floor(keyed(s | 0, STREAM.species, 0, 0, 1) * 2))];   // the selection formula before the registry, with its fixed pool
check('seed selection unchanged for a first visit (2000 seeds give the same species as the earlier fixed pool)', Array.from({ length: 2000 }, (_, i) => i - 300).every(s => speciesForSeed(s).id === OLD(s)));
// future civilizations: entries can be added without touching the screen; the rules keep fake playable ones out
check('a duplicate id is refused', throws(() => registerCivilization({ id: 'human', name: 'X', status: 'coming-soon' })));
check('an invalid id is refused', throws(() => registerCivilization({ id: 'Not Valid', name: 'X', status: 'coming-soon' })));
check('an unknown status is refused', throws(() => registerCivilization({ id: 'odd-status', name: 'X', status: 'beta' })));
check('an "available" civilization without an experience to load is refused (no fake playable civilizations)', throws(() => registerCivilization({ id: 'fake-playable', name: 'Fake', status: 'available' })));
const loc = registerCivilization({ id: 'test-locked', name: 'Locked test entry', status: 'locked', hint: 'reach the aurora', blurb: 'test' }), soon = registerCivilization({ id: 'test-soon', name: 'Coming soon test entry', blurb: 'test' });
check('a locked and a coming-soon civilization can be registered (status defaults to coming soon)', loc.status === 'locked' && soon.status === 'coming-soon' && civilizations().length === 4);
check('... they are listed, but never available, never in the first-visit pool, never selected by a seed', !isAvailable('test-locked') && !isAvailable('test-soon') && availableCivilizations().length === 2 && PLAYABLE.length === 2 && Array.from({ length: 300 }, (_, i) => speciesForSeed(i).id).every(id => id === 'human' || id === 'avian'));
check('entries are frozen (cannot be made available afterwards)', Object.isFrozen(loc) && throws(() => { 'use strict'; loc.status = 'available'; }) && loc.status === 'locked');
console.log(fails ? `FAIL (${fails} of ${n})` : `PASS (${n} checks)`); process.exit(fails ? 1 : 0);
