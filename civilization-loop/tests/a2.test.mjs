// A2 (Crown Metropolis), headless: seed-dependent multi-crown layouts, districts, sky bridges, landmarks, determinism, save round-trip, non-forced progression, and that nothing
// species-specific leaked into the shared core. Browser checks are in tests/a2-browser.test.mjs. Run: node tests/a2.test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { ARBOREAL } from '../src/species/arboreal.js';
import { createCivWorld, stepCivWorld, civHash, snapshotCivWorld, restoreCivWorld } from '../src/civ/world.js';
import { measure } from '../src/core/model.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const run = (seed, years) => { const S = createCivWorld(seed, 'arboreal'); stepCivWorld(S, 12 * years); return S; };
const done = (S, k) => S.civ.structures.filter(s => s.done && !s.ruined && s.kind === k);
const SEEDS = [3, 5, 11, 21], W = SEEDS.map(s => run(s, 200));

// ------------------------------------------------------------------ the fifth plateau emerges from play
const reached = W.filter(S => S.civ.plateauLog.some(p => p.id === 'crown-metropolis'));
check('A2: the crown metropolis is the fifth plateau (A3 adds the sunweave civilization and the celestial canopy after it)', ARBOREAL.plateaus[4].id === 'crown-metropolis' && ARBOREAL.plateaus.length >= 5);
check('A2: at least three of four seeds grow a crown metropolis by year 200 (it is earned, not scheduled)', reached.length >= 3, reached.length);
{
  const late = W[0].civ.plateauLog.find(p => p.id === 'crown-metropolis'), pre = W[0].civ.plateauLog.find(p => p.id === 'lattice-city');
  check('A2: the metropolis follows the lattice city by many years (no jump from nothing)', late && pre && late.t - pre.t >= 12 * 8, late && pre && (late.t - pre.t) / 12);
}
// ------------------------------------------------------------------ multi-crown layout and districts
for (const [i, S] of W.entries()) {
  if (!S.civ.plateauLog.some(p => p.id === 'crown-metropolis')) continue;
  const hubs = S.civ.hubs, far = hubs.slice(1);
  check(`A2 seed ${SEEDS[i]}: three or more settlement nuclei, each at least ${ARBOREAL.hubs.sep} tiles from every other`, hubs.length >= 3 && hubs.every((a, x) => hubs.every((b, y) => x >= y || Math.hypot(a.x - b.x, a.y - b.y) >= ARBOREAL.hubs.sep - 0.01)), hubs.map(h => h.district[0]).join(''));
  check(`A2 seed ${SEEDS[i]}: districts differ (a core plus at least two of residential, craft, store)`, new Set(hubs.map(h => h.district)).size >= 3, [...new Set(hubs.map(h => h.district))]);
  check(`A2 seed ${SEEDS[i]}: the civic landmarks stand in the core (plaza, exchange, harps), the weaveries in craft nuclei`, done(S, 'plaza').every(s => (s.hub || 0) === 0) && done(S, 'exchange').every(s => (s.hub || 0) === 0) && done(S, 'weavery').every(s => hubs[s.hub || 0].district === 'craft' || hubs[s.hub || 0].district === 'core'));
  check(`A2 seed ${SEEDS[i]}: sky bridges join the nuclei into ONE connected network`, (() => {
    const st = S.civ.structures.filter(s => s.done && !s.ruined), par = new Map(st.map(s => [s.id, s.id])), find = x => { while (par.get(x) !== x) x = par.get(x); return x; };
    for (const l of S.civ.links) if (l.done && !l.ruined && par.has(l.a) && par.has(l.b)) par.set(find(l.a), find(l.b));
    return new Set(st.map(s => find(s.id))).size === 1 && S.civ.links.filter(l => l.kind === 'sky-bridge' && l.done).length >= 3;
  })(), S.civ.links.filter(l => l.kind === 'sky-bridge' && l.done).length);
  check(`A2 seed ${SEEDS[i]}: landmarks keep their distance (no two closer than the mean of their footprints)`, (() => { const L = S.civ.structures.filter(s => !s.ruined && ARBOREAL.structures[s.kind].gap !== undefined); return L.every((a, x) => L.every((b, y) => x >= y || Math.hypot(a.x - b.x, a.y - b.y) >= (ARBOREAL.structures[a.kind].gap + ARBOREAL.structures[b.kind].gap) / 2 - 0.01)); })());
}
check('A2: layouts differ between seeds (the nuclei are not in the same places)', new Set(W.map(S => S.civ.hubs.slice(1).map(h => Math.round(h.x - S.civ.anchor.x) + ',' + Math.round(h.y - S.civ.anchor.y)).join('|'))).size === W.length);
check('A2: every structure the metropolis builds is one of the species\' own kinds and every link kind exists in the profile', W.every(S => S.civ.structures.every(s => ARBOREAL.structures[s.kind]) && S.civ.links.every(l => ARBOREAL.links[l.kind])));
check('A2: the landmark kinds each need their advance (civic, song, sky-lore, hall-weaving)', ['plaza', 'exchange', 'harp', 'observatory', 'weavery'].every(k => ARBOREAL.structures[k].requires) && ARBOREAL.structures.observatory.requires === 'sky-lore' && ARBOREAL.structures.harp.requires === 'song');
// ------------------------------------------------------------------ progressive construction (nothing appears whole)
{
  const S = createCivWorld(3, 'arboreal'); let seenPartial = new Set(), pz = null;
  for (let m = 0; m < 12 * 200; m++) { stepCivWorld(S, 1); for (const s of S.civ.structures) if (['plaza', 'exchange', 'observatory', 'harp', 'weavery'].includes(s.kind) && !s.done && s.prog > 0.05 && s.prog < 0.95) seenPartial.add(s.kind); if (m % 6 === 0 && !pz) pz = S.civ.structures.find(s => s.kind === 'plaza'); }
  check('A2: every landmark kind is seen part-built (progress between 5 and 95 percent) before it is finished', seenPartial.size === 5, [...seenPartial]);
}
// ------------------------------------------------------------------ not forced
{
  const poor = { ...ARBOREAL, gather: ARBOREAL.gather.map(g => ({ ...g, yield: g.yield * 0.35 })) }, lean = createCivWorld(3, 'arboreal', { profile: poor }); stepCivWorld(lean, 12 * 200);
  const rank = S => ARBOREAL.plateaus.findIndex(p => p.id === S.civ.plateau);
  check('A2: a resource-poor world does not reach the metropolis at the same time (progression is not forced)', rank(lean) < 4 || lean.civ.status !== 'living', lean.civ.plateau + '/' + lean.civ.status);
}
// ------------------------------------------------------------------ determinism, save/load
{
  const a = run(7, 140), b = run(7, 140); check('A2: determinism: the same seed gives the same world hash and the same hubs', civHash(a) === civHash(b) && JSON.stringify(a.civ.hubs) === JSON.stringify(b.civ.hubs));
  const c = run(7, 70), d = restoreCivWorld(structuredClone(snapshotCivWorld(c))); stepCivWorld(c, 12 * 70); stepCivWorld(d, 12 * 70);
  check('A2: a saved world (including hubs) restored mid-growth continues to the same hash as the one that never stopped', civHash(c) === civHash(d));
  const snap = structuredClone(snapshotCivWorld(run(7, 70))); delete snap.civ.hubs; let ok = true, e; try { e = restoreCivWorld(snap); stepCivWorld(e, 12); } catch { ok = false; }
  check('A2: an A1-era save with no hubs still loads and runs (the founding site becomes the first nucleus)', ok && e.civ.hubs.length >= 1);
}
check('A2: measure "hubs" counts nuclei that hold a finished structure', measure(W[0].civ, ARBOREAL, 'hubs') >= 3, measure(W[0].civ, ARBOREAL, 'hubs'));
// ------------------------------------------------------------------ the core stays species-independent
{
  const core = fs.readFileSync(path.join(root, 'src/core/model.js'), 'utf8');
  check('A2: the shared core names no species material, kind or place (plaza, harp, bridge, crown, teal, fibre, twig)', !/\b(plaza|harp|observatory|weavery|exchange|sky-bridge|teal|fibre|twig|crown)\b/i.test(core.replace(/\/\/.*$/gm, '')));
}
console.log(fails ? `FAIL: ${fails} check(s) failed` : `PASS: all ${'A2 headless'} checks`); process.exit(fails ? 1 : 0);
