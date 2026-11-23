// C1a acceptance tests: the shared civilization core is species independent, deterministic, conserving and isolated; the Human reference reproduces M1-M4 within recorded
// tolerances; the legacy Human engine is unchanged (golden traces). Headless, Node only. Run: node tests/core.test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { createCiv, stepCiv, summarize, snapshotCiv, restoreCiv, hashCiv, totalPop } from '../src/core/model.js';
import { createGridEnv } from '../src/core/env-grid.js';
import { HUMAN_REF } from '../src/species/human-ref.js';
import { ARBOREAL } from '../src/species/arboreal.js';
import { runCiv, humanEnv, runHumanRef, DUMMY, dummyEnv } from './core-fixtures.mjs';
import { createCivWorld, stepCivWorld, civHash, snapshotCivWorld, restoreCivWorld } from '../src/civ/world.js';
import { totalStock, KINDS, createStaticWorld, stepStatic } from '../src/world/static.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

// ------------------------------------------------------------------ species independence: static evidence
const coreFiles = fs.readdirSync(path.join(root, 'src/core')).filter(f => f.endsWith('.js'));
const BANNED = /\b(bird|birds|nest|nests|roost|aerie|canopy|avian|beak|feet|wing|flock|skyfolk|human|humans|house|houses|road|roads|wood|stone|era|eras|farm|farms|factory|city|village|hamlet|hunter|fibre|twig|platform|lattice|cable|loom|burrow|dig|swim|fish|algae|silt|forage|food|tree|trees|medieval|industrial|cyberpunk)\b/i;
const leaks = []; for (const f of coreFiles) { const code = read('src/core/' + f), noComments = strip(code); const m = noComments.match(new RegExp(BANNED.source, 'gi')); if (m) leaks.push(f + ': ' + [...new Set(m)].join(',')); }
check('C1a: the shared core contains no species, material, structure or era literals (static scan of src/core, comments excluded)', leaks.length === 0, leaks);
const imports = coreFiles.flatMap(f => [...read('src/core/' + f).matchAll(/from '([^']+)'/g)].map(m => f + ' -> ' + m[1]));
check('C1a: the core imports only the keyed RNG of the world layer and its own files (no species profiles, no renderer, no persistence, no legacy engine)', imports.every(i => /-> (\.\/|\.\.\/evo\/rng\.js)/.test(i)), imports);
const impure = coreFiles.filter(f => /Math\.random|Date\.now|performance\.now|indexedDB|localStorage|document\.|window\./.test(strip(read('src/core/' + f))));
check('C1a: the core is DOM-free, storage-free and uses no ambient randomness or clock', impure.length === 0, impure);
const civLeak = ['world.js', 'static-env.js'].filter(f => /indexedDB|localStorage|document\./.test(strip(read('src/civ/' + f))));
check('C1a: persistence isolation: the civilization world modules never touch IndexedDB or localStorage (saves go through the evolutionary store only)', civLeak.length === 0, civLeak);

// ------------------------------------------------------------------ determinism, batching, persistence of the core
{
  const a = runCiv(HUMAN_REF, humanEnv(5), 5, 12 * 40).civ, b = runCiv(HUMAN_REF, humanEnv(5), 5, 12 * 40).civ;
  check('C1a: deterministic replay: same profile + seed + environment gives the same state hash', hashCiv(a) === hashCiv(b), [hashCiv(a), hashCiv(b)]);
  const c = runCiv(HUMAN_REF, humanEnv(6), 6, 12 * 40).civ; check('C1a: a different seed gives a different history', hashCiv(c) !== hashCiv(a));
  // snapshot in the middle, restore, continue: identical to the uninterrupted run
  const env1 = humanEnv(5); const civ = createCiv(HUMAN_REF, 5, env1); for (let t = 0; t < 200; t++) { env1.tick(t); stepCiv(civ, HUMAN_REF, env1, t); }
  const copy = restoreCiv(snapshotCiv(civ)); const env2 = humanEnv(5); for (let t = 0; t < 200; t++) env2.tick(t);   // the grid environment is rebuilt by replay; the civilization is restored
  const env3 = humanEnv(5); const civ3 = createCiv(HUMAN_REF, 5, env3); for (let t = 0; t < 200; t++) { env3.tick(t); stepCiv(civ3, HUMAN_REF, env3, t); }
  check('C1a: a civilization record survives snapshot/restore unchanged (hash equal) and continuing from the restored record equals continuing the original', hashCiv(copy) === hashCiv(civ) && (() => { for (let t = 200; t < 320; t++) { env2.tick(t); stepCiv(copy, HUMAN_REF, env2, t); env3.tick(t); stepCiv(civ3, HUMAN_REF, env3, t); } return hashCiv(copy) === hashCiv(civ3); })());
  let bad = false; try { const o = snapshotCiv(civ); o.pop.adult = -1; restoreCiv(o); } catch (e) { bad = true; } check('C1a: a damaged civilization record is rejected, never half-loaded', bad);
}

// ------------------------------------------------------------------ resource conservation (every kind: stock change = gathered + produced - spent - spoiled)
for (const [name, P, env] of [['Human reference', HUMAN_REF, humanEnv(10)], ['dummy species', DUMMY, dummyEnv(4)], ['arboreal on the grid environment', ARBOREAL, createGridEnv(4, { size: 28, resources: { forage: { tile: 9, density: 1, regen: 0.03, salt: 1 }, fibre: { tile: 6, density: 1, regen: 0.03, salt: 2 }, twig: { tile: 6, density: 1, regen: 0.02, salt: 3 } }, media: { canopy: { slots: 4 } } })]]) {
  const { civ } = runCiv(P, env, 10, 12 * 50); const L = civ.ledger; let worst = 0;
  for (const k in P.resources) { const start = (P.start.stock && P.start.stock[k]) || 0, net = start + (L.gathered[k] || 0) + (L.produced[k] || 0) - (L.spent[k] || 0) - (L.spoiled[k] || 0); worst = Math.max(worst, Math.abs(net - civ.stock[k])); }
  check(`C1a: resource conservation (${name}): stock = start + gathered + produced - spent - spoiled for every kind over 50 years`, worst < 1e-6, { worst });
}

// ------------------------------------------------------------------ the Human reference vs the M1-M4 golden traces
const legacy = JSON.parse(read('tests/golden/legacy-m1m4.json')), golden = JSON.parse(read('tests/golden/human-ref.json'));
{
  // generation 1 only is compared here: later generations changed deliberately in C1c and are guarded by legacy-later-generations.json (tests/legacy-remains.test.mjs)
  const { createSim, step } = await import('../src/sim.js'); let same = true, where = '';
  for (const seed of [10, 3, 7]) { const S = createSim(seed); let r = 0; for (let y = 1; y <= 60; y++) { for (let m = 0; m < 12; m++) step(S); if (y % 5 === 0) { const g = legacy.seeds[seed][r++]; if (S.civ.n !== 1) continue; const c = {}; for (const b of S.buildings) if (b.done && !b.ruined) c[b.type] = (c[b.type] || 0) + 1;
    if (Math.round(S.pop * 1000) / 1000 !== g.pop || S.era !== g.era || S.stage !== g.stage || JSON.stringify(c) !== JSON.stringify(g.buildings)) { same = false; where = `seed ${seed} year ${y}`; } } } }
  check('C1a: the LEGACY Human engine reproduces its golden traces exactly (population, era, stage, buildings; seeds 10, 3, 7, 60 years): M1-M4 behaviour is unchanged (first civilization of each world; later generations are guarded by their own trace)', same, where || undefined);
}
check('C1a: the Human reference on the core reproduces its own golden traces exactly (determinism guard for the core)', [10, 3, 7].every(s => JSON.stringify(runHumanRef(s, 60, 5)) === JSON.stringify(golden.seeds[s])));
{
  // tolerances fixed from the measured data (C1a): population within +-30 % of the legacy engine at years 10, 20, 30 (seeds that survive the early game: 10 and 3; seed 7 loses its
  // first band in the legacy engine, an event the reference does not model); the hamlet stage is entered between year 10 and 25; farms and houses at year 30 within +-40 %
  const rows = (o, s) => o.seeds[s]; let worst = 0, okPlateau = true, okBld = true; const info = [];
  for (const s of [10, 3]) for (const y of [10, 20, 30]) { const l = rows(legacy, s).find(r => r.year === y), h = rows(golden, s).find(r => r.year === y); const ratio = h.pop / l.pop; worst = Math.max(worst, Math.abs(ratio - 1)); info.push(+ratio.toFixed(2)); }
  for (const s of [10, 3]) { const first = rows(golden, s).find(r => r.plateau !== 'camp'); okPlateau &&= first && first.year >= 10 && first.year <= 25; const l = rows(legacy, s).find(r => r.year === 30).buildings, h = rows(golden, s).find(r => r.year === 30).structures; for (const [lk, hk] of [['farm', 'farm'], ['house', 'house']]) { const r = (h[hk] || 0) / (l[lk] || 1); if (r < 0.6 || r > 1.4) okBld = false; } }
  check('C1a: Human reference vs legacy M1-M4: population within +-30 % at years 10, 20, 30 on seeds 10 and 3', worst <= 0.3, { worst: +worst.toFixed(2), ratios: info });
  check('C1a: Human reference vs legacy M1-M4: the hamlet plateau is entered between World Year 10 and 25, farms and houses at year 30 within +-40 %', okPlateau && okBld, { okPlateau, okBld });
  const v = golden.seeds[10]; check('C1a: Human reference progression: camp -> settlement -> village is reached by the core without era tables', v.some(r => r.plateau === 'settlement') && v.some(r => r.plateau === 'village'));
}

// ------------------------------------------------------------------ the dummy species: different behaviour from data alone
{
  const a = runCiv(DUMMY, dummyEnv(4), 4, 12 * 60), h = runCiv(HUMAN_REF, humanEnv(4), 4, 12 * 60), s = summarize(a.civ, DUMMY), hs = summarize(h.civ, HUMAN_REF);
  const kinds = Object.keys(s.structures), stacked = a.civ.structures.some(x => x.level >= 1);
  check('C1a: dummy species (different medium, diet, social unit, labour methods) runs on the unchanged core and builds ITS structures (burrow/chamber), none of the Human ones', kinds.length > 0 && kinds.every(k => k in DUMMY.structures) && !kinds.some(k => k in HUMAN_REF.structures), { dummy: s.structures, human: hs.structures });
  check('C1a: a structure whose construction method the species lacks is never built (the species cannot do it)', !a.civ.structures.some(x => x.kind === 'hall'));
  check('C1a: stacking in the third dimension follows the species data (dummy stacks at least 2 levels; the Human reference never stacks)', stacked && h.civ.structures.every(x => x.level === 0), { maxLevel: s.maxLevel });
  check('C1a: the dummy species consumes and gathers its own resources (algae, silt), not the Human ones', (a.civ.ledger.gathered.algae || 0) > 10 && !('food' in a.civ.ledger.gathered) && s.plateau !== undefined);
  const x = runCiv(DUMMY, dummyEnv(4), 4, 12 * 60).civ; check('C1a: the dummy species is deterministic', hashCiv(x) === hashCiv(a.civ));
}

// ------------------------------------------------------------------ the real world (static, no ecosystem): deposits, determinism, persistence round trip
{
  const S = createCivWorld(3, 'arboreal'), m0 = KINDS.map(k => totalStock(S.world, k)), L0 = { ...S.world.ledger }; stepCivWorld(S, 12 * 40);
  const L = S.world.ledger, d = KINDS.reduce((a, k, i) => a + totalStock(S.world, k) - m0[i], 0), flow = (L.regrown - L0.regrown) - (L.harvested - L0.harvested);
  check('C1a: deposit conservation: d(total deposits) = regrown - harvested (40 years with a civilization; no other source or sink exists)', Math.abs(d - flow) < 1e-6 * Math.max(1, Math.abs(flow)), { d: +d.toFixed(3), flow: +flow.toFixed(3) });
  check('C1a: the civilization really takes from the land (units harvested from the deposits)', L.harvested - L0.harvested > 500, { harvested: +(L.harvested - L0.harvested).toFixed(1) });
  const A = createCivWorld(3, 'arboreal'), B = createCivWorld(3, 'arboreal'); stepCivWorld(A, 12 * 30); for (let i = 0; i < 12 * 30; i++) stepCivWorld(B, 1);
  check('C1a: batching invariance and determinism on the real world: 360 ticks in one batch or one by one give the same world+civilization hash', civHash(A) === civHash(B), [civHash(A), civHash(B)]);
  const snap = snapshotCivWorld(A), R = restoreCivWorld(snap); check('C1a: a world with a civilization survives snapshot/restore (hash equal) and keeps evolving identically', civHash(R) === civHash(A) && (() => { stepCivWorld(A, 60); stepCivWorld(R, 60); return civHash(R) === civHash(A); })());
  let bad = false; try { const o = snapshotCivWorld(A); o.world.stock.forage[5] = -3; restoreCivWorld(o); } catch (e) { bad = true; } check('C1a: a damaged world record is rejected, never half-loaded', bad);
  const keys = Object.keys(snapshotCivWorld(A)).concat(Object.keys(snapshotCivWorld(A).world));
  check('C1c: the world state contains no ecosystem: no animals, plants, populations, habitat or climate state, only terrain seed, deposits and the civilization', !keys.some(k => /eco|clim|habitat|animal|wild|species(?!$)|agent|biomass|prey|predator/i.test(k)) && !('eco' in A) && !('clim' in A) && !('H' in A), keys);
  const imports = ['src/civ/world.js', 'src/civ/static-env.js', 'src/world/static.js', 'src/civ/civ-agents.js', 'src/civ/civ-render.js', 'src/civ/civ-art.js', 'src/species/index.js', 'src/species/arboreal.js', 'src/species/human-ref.js', 'src/core/model.js'].flatMap(f => [...read(f).matchAll(/from '([^']+)'/g)].map(m => f + ' -> ' + m[1]));
  check('C1c: the active civilization path imports nothing of the ecosystem (no ecology, habitat, climate, wildlife or species roster; only the keyed random generator of the evolutionary folder)', imports.every(i => !/evo\//.test(i) || /evo\/rng\.js$/.test(i)), imports.filter(i => /evo\//.test(i) && !/rng/.test(i)));
}
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
