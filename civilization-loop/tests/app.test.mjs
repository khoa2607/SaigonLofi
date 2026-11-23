// C1c: the application rules, headless (Node only): exactly one species per world, chosen deterministically from the seed, a fixed pool of fully playable species, no ecosystem
// anywhere in the active product. Browser checks of the unified shell are in tests/app-browser.test.mjs. Run: node tests/app.test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { PLAYABLE, speciesForSeed, isPlayable } from '../src/species/playable.js';
import { PROFILES } from '../src/species/index.js';
import { createCivWorld, stepCivWorld, snapshotCivWorld } from '../src/civ/world.js';
import { createSim } from '../src/sim.js';
import { HUMAN_REF } from '../src/species/human-ref.js';
import { DUMMY } from './core-fixtures.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };

// ------------------------------------------------------------------ the pool and the selection
check('pool: exactly the fully implemented playable species are in the selection pool: Human (legacy engine behind the shell) and Crested Teal (shared core)', JSON.stringify(PLAYABLE.map(p => p.id)) === JSON.stringify(['human', 'avian']), PLAYABLE.map(p => p.id));
check('pool: the minimal Human reference profile and the dummy test species can never be selected', !isPlayable(HUMAN_REF.id) && !isPlayable(DUMMY.id) && !isPlayable('human-ref') && !isPlayable('dummy') && !PLAYABLE.some(p => p.profile === HUMAN_REF.id || p.profile === DUMMY.id));
check('pool: every playable species is really implemented (a legacy Human engine that creates a world, or a core profile with plateaus, advances, structures and a species definition)', PLAYABLE.every(p => p.engine === 'legacy' ? typeof createSim === 'function' && createSim(5).civ.status === 'living' : (() => { const P = PROFILES[p.profile]; return !!P && P.plateaus.length >= 3 && Object.keys(P.advances).length >= 5 && Object.keys(P.structures).length >= 4 && !!P.species.name; })()));
const seeds = Array.from({ length: 400 }, (_, i) => i + 1), pick = seeds.map(s => speciesForSeed(s).id);
check('selection: deterministic: the same seed always selects the same species (400 seeds, evaluated twice)', seeds.every((s, i) => speciesForSeed(s).id === pick[i]) && seeds.every(s => speciesForSeed(s) === speciesForSeed(s)));
const share = id => pick.filter(x => x === id).length / pick.length;
check('selection: it is a real random choice over the pool: both species occur, each in at least 35 % of 400 seeds', PLAYABLE.every(p => share(p.id) >= 0.35), Object.fromEntries(PLAYABLE.map(p => [p.id, +share(p.id).toFixed(3)])));
check('selection: only playable species are ever selected, for any integer seed (including 0, negative and large seeds)', [0, -1, -999, 123456789, 2147483647, 7, 10].every(s => isPlayable(speciesForSeed(s).id)));

// ------------------------------------------------------------------ one species per world
{
  const A = createCivWorld(3, 'arboreal'); stepCivWorld(A, 120); const snap = snapshotCivWorld(A);
  check('world: a Crested Teal world records its single species (the saved state holds exactly one species id and one civilization)', snap.species === 'arboreal' && snap.civ.profile === 'arboreal' && !Array.isArray(snap.civ) && !('civs' in snap));
  const H = createSim(10); check('world: a Human world holds exactly one civilization at its start (generation 1), and no other species', H.civ.n === 1 && !('species' in H) && !H.buildings.some(b => !/^(shelter|house|farm|storage|well|workshop|market|academy|temple|apartment|factory|station|office|tower|landmark|park|port)$/.test(b.type)));
  check('world: the Crested Teal world contains only Crested Teal structures and people: no other creature appears in its state (no animal or plant population arrays, no agents of another species)', !JSON.stringify(Object.keys(A)).match(/eco|animal|wild|agents/i) && A.civ.structures.every(s => s.kind in PROFILES.arboreal.structures));
}

// ------------------------------------------------------------------ no ecosystem in the active product (static import closure of the entry points)
{
  const seen = new Set(), walk = f => { if (seen.has(f)) return; seen.add(f); const src = fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1'); for (const m of src.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)'(\.[^']+)'/g)) { const p = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])); if (fs.existsSync(path.join(root, p))) walk(p); } };
  for (const e of ['src/app/shell.js', 'src/main.js', 'src/app/avian-app.js']) walk(e);
  const evo = [...seen].filter(f => f.startsWith('src/evo/')), forbidden = [...seen].filter(f => /(ecology|habitat|climate|agents|species|sim|render|main|store|clock|art)\.js$/.test(f) && f.startsWith('src/evo/'));
  check('no ecosystem: the files the application loads (both experiences, transitive imports) include no ecology, habitat, climate, wildlife agents, wildlife art, evolutionary simulation or evolutionary page: only the keyed random generator', forbidden.length === 0 && evo.every(f => f === 'src/evo/rng.js'), evo);
  const src = [...seen].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
  check('no ecosystem: the application code mentions no wildlife, predators, prey, food web, biomass or species roster', !/predator|\bprey\b|food ?web|biomass|wildlife|carcass|scaveng|ecosystem simulation/i.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));
}
// ------------------------------------------------------------------ the shell has no species menu and no leaked override
{
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), shell = fs.readFileSync(path.join(root, 'src/app/shell.js'), 'utf8');
  check('shell: index.html is the one entry point and loads the shell; there is no species selection control anywhere in the page', /src\/app\/shell\.js/.test(html) && !/<select|<option|species/i.test(html.replace(/aria-label="[^"]*"/g, '')) && !/world=evolutionary/.test(html));
  check('shell: the species override exists only as a development/testing URL parameter that is never saved, and unknown species are rejected', /forced/.test(shell) && /is not a playable species/.test(shell) && /if \(d\.forced \|\| d\.preview\) return;/.test(shell));
}
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
