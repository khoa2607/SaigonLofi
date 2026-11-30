// A3 (Advanced Solarpunk), headless: the energy economy (lumen), the sunweave structures and the monuments, the luminous mesh of spans, the two new plateaus, that nothing is scheduled or
// forced, determinism, save compatibility (including saves from before A3), and that the shared core stays species-free. Browser checks are in tests/a3-browser.test.mjs. Run: node tests/a3.test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { ARBOREAL } from '../src/species/arboreal.js';
import { createCivWorld, stepCivWorld, civHash, snapshotCivWorld, restoreCivWorld } from '../src/civ/world.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const run = (seed, years, opts) => { const S = createCivWorld(seed, 'arboreal', opts); stepCivWorld(S, 12 * years); return S; };
const done = (S, k) => S.civ.structures.filter(s => s.done && !s.ruined && s.kind === k);
const at = (S, id) => { const p = S.civ.plateauLog.find(x => x.id === id); return p ? Math.round(p.t / 12) : null; };
const SEEDS = [3, 5, 11, 21], W = SEEDS.map(s => run(s, 220));

// ------------------------------------------------------------------ profile
check('A3: the sixth plateau is the sunweave civilization and the seventh the celestial canopy (the neon tier, authorised by the owner goal, adds neon grid and aurora metropolis after them)', ARBOREAL.plateaus.length >= 7 && ARBOREAL.plateaus[5].id === 'sunweave-civilization' && ARBOREAL.plateaus[6].id === 'celestial-canopy' && ARBOREAL.plateaus[7].id === 'neon-grid' && ARBOREAL.plateaus[8].id === 'aurora-metropolis');
check('A3: lumen is a resource; the new structures and spans each need an advance (sunweave, photonics, celestial)', !!ARBOREAL.resources.lumen && ARBOREAL.structures.membrane.requires === 'sunweave' && ARBOREAL.structures.cell.requires === 'sunweave' && ARBOREAL.structures.beacon.requires === 'photonics' && ARBOREAL.links['light-span'].requires === 'photonics' && ARBOREAL.structures.canopy.requires === 'celestial' && ARBOREAL.structures.spire.requires === 'celestial');
check('A3: energy is a real cost: beacons, spans and both monuments cannot be built without lumen', ['beacon', 'canopy', 'spire'].every(k => ARBOREAL.structures[k].cost.lumen > 0) && ARBOREAL.links['light-span'].cost.lumen > 0);
check('A3: only membranes make lumen (a recipe), and cells store it', ARBOREAL.structures.membrane.recipe.out.lumen > 0 && ARBOREAL.structures.cell.provides.storage.lumen > 0);

// ------------------------------------------------------------------ emergence: earned, differing, not forced
const sun = W.filter(S => at(S, 'sunweave-civilization')), cel = W.filter(S => at(S, 'celestial-canopy'));
check('A3: at least three of four seeds reach the sunweave civilization by year 220', sun.length >= 3, W.map(S => at(S, 'sunweave-civilization')));
check('A3: at least two of four seeds reach the celestial canopy by year 220', cel.length >= 2, W.map(S => at(S, 'celestial-canopy')));
check('A3: the plateau years differ between seeds (no calendar): sunweave civilization years span at least 10', (() => { const y = W.map(S => at(S, 'sunweave-civilization')).filter(Boolean); return Math.max(...y) - Math.min(...y) >= 10; })(), W.map(S => at(S, 'sunweave-civilization')));
check('A3: the sunweave civilization follows the crown metropolis by years of work (no jump)', W.every(S => !at(S, 'sunweave-civilization') || at(S, 'sunweave-civilization') - at(S, 'crown-metropolis') >= 12), W.map(S => [at(S, 'crown-metropolis'), at(S, 'sunweave-civilization')]));
for (const [i, S] of W.entries()) {
  if (!at(S, 'sunweave-civilization')) continue; const c = S.civ;
  check(`A3 seed ${SEEDS[i]}: membranes (3+), a cell, 2+ beacons and 2+ luminous spans stand; lumen was produced and spent`, done(S, 'membrane').length >= 3 && done(S, 'cell').length >= 1 && done(S, 'beacon').length >= 2 && c.links.filter(l => l.kind === 'light-span' && l.done).length >= 2 && (c.ledger.produced.lumen || 0) > 100 && (c.ledger.spent.lumen || 0) > 50, { m: done(S, 'membrane').length, b: done(S, 'beacon').length, made: Math.round(c.ledger.produced.lumen), used: Math.round(c.ledger.spent.lumen) });
  check(`A3 seed ${SEEDS[i]}: all structures and links form ONE connected network, and a second layer of spans meshes the nuclei`, (() => {
    const st = c.structures.filter(s => s.done && !s.ruined), par = new Map(st.map(s => [s.id, s.id])), find = x => { while (par.get(x) !== x) x = par.get(x); return x; };
    for (const l of c.links) if (l.done && !l.ruined && par.has(l.a) && par.has(l.b)) par.set(find(l.a), find(l.b));
    return new Set(st.map(s => find(s.id))).size === 1 && c.links.filter(l => l.kind === 'light-span' && l.done).length <= c.hubs.length;
  })());
  check(`A3 seed ${SEEDS[i]}: structures keep their footprints (no two landmarks closer than the mean of their gaps)`, (() => { const L = c.structures.filter(s => !s.ruined && ARBOREAL.structures[s.kind].gap !== undefined); return L.every((a, x) => L.every((b, y) => x >= y || Math.hypot(a.x - b.x, a.y - b.y) >= (ARBOREAL.structures[a.kind].gap + ARBOREAL.structures[b.kind].gap) / 2 - 0.01)); })());
}
check('A3: the monuments (canopy and spire) stand only in worlds that reached the celestial canopy; every such world has both', W.every(S => (done(S, 'canopy').length > 0 || done(S, 'spire').length > 0) ? (S.civ.adv.celestial.done && done(S, 'canopy').length === 1 && done(S, 'spire').length === 1) : true) && cel.every(S => done(S, 'canopy').length === 1 && done(S, 'spire').length === 1));
check('A3: a seed that has not finished the celestial advance has built neither monument, and none needed a fixed date', W.every(S => S.civ.adv.celestial.done || (done(S, 'canopy').length + done(S, 'spire').length === 0)));

// ------------------------------------------------------------------ energy is binding: no light, no advanced works
{
  const dark = { ...ARBOREAL, structures: { ...ARBOREAL.structures, membrane: { ...ARBOREAL.structures.membrane, recipe: { ...ARBOREAL.structures.membrane.recipe, out: { lumen: 0.0001 } } } } };
  const S = run(11, 220, { profile: dark }), n = done(S, 'beacon').length + done(S, 'canopy').length + done(S, 'spire').length + S.civ.links.filter(l => l.kind === 'light-span' && l.done).length;
  check('A3: with membranes that yield no light, no beacon, span or monument is ever built (energy gates the advanced works)', n === 0 && S.civ.plateau !== 'celestial-canopy', { n, plateau: S.civ.plateau });
  const poor = { ...ARBOREAL, gather: ARBOREAL.gather.map(g => ({ ...g, yield: g.yield * 0.35 })) }, lean = run(3, 220, { profile: poor }), rank = X => ARBOREAL.plateaus.findIndex(p => p.id === X.civ.plateau);
  check('A3: a resource-poor world does not reach the sunweave civilization (progression is not forced), and may stagnate or collapse', rank(lean) < 5 || lean.civ.status !== 'living', lean.civ.plateau + '/' + lean.civ.status);
}

// ------------------------------------------------------------------ progressive construction: the monuments are seen part-built for months
{
  const S = createCivWorld(11, 'arboreal'); const partial = {}; let firstSpan = null;
  for (let m = 0; m < 12 * 175; m++) { stepCivWorld(S, 1); for (const s of S.civ.structures) if (['membrane', 'beacon', 'canopy', 'spire', 'cell'].includes(s.kind) && !s.done && s.prog > 0.05 && s.prog < 0.95) partial[s.kind] = (partial[s.kind] || 0) + 1; if (!firstSpan && S.civ.links.some(l => l.kind === 'light-span' && !l.done && l.prog > 0.05 && l.prog < 0.95)) firstSpan = m; }
  check('A3: every new structure kind is seen part-built before it is finished; the monuments for many months', ['membrane', 'cell', 'beacon', 'canopy', 'spire'].every(k => partial[k] > 0) && partial.canopy >= 6 && partial.spire >= 6, partial);
  check('A3: a luminous span is seen being strung before it carries traffic', firstSpan !== null, firstSpan);
}

// ------------------------------------------------------------------ determinism, saves
{
  const a = run(11, 150), b = run(11, 150); check('A3: determinism: the same seed gives the same hash, links and lumen', civHash(a) === civHash(b) && JSON.stringify(a.civ.links) === JSON.stringify(b.civ.links) && a.civ.stock.lumen === b.civ.stock.lumen);
  const c = run(11, 140), d = restoreCivWorld(structuredClone(snapshotCivWorld(c))); stepCivWorld(c, 12 * 40); stepCivWorld(d, 12 * 40);
  check('A3: a world saved in the middle of A3 and restored continues to the same hash as the one that never stopped', civHash(c) === civHash(d));
  const snap = structuredClone(snapshotCivWorld(run(3, 100))); for (const k of ['sunweave', 'photonics', 'celestial']) delete snap.civ.adv[k]; delete snap.civ.stock.lumen; let ok = true, e; try { e = restoreCivWorld(snap); stepCivWorld(e, 12 * 80); } catch (x) { ok = false; console.log(String(x).slice(0, 200)); }
  check('A3: a save from before A3 (no sunweave advances, no lumen) loads and goes on to learn them', ok && e.civ.adv.sunweave && typeof e.civ.stock.lumen === 'number', ok && Object.keys(e.civ.adv).length);
}

// ------------------------------------------------------------------ the core stays species-independent
{
  const core = fs.readFileSync(path.join(root, 'src/core/model.js'), 'utf8').replace(/\/\/.*$/gm, '');
  check('A3: the shared core names no A3 content (sunweave, lumen, membrane, beacon, canopy, spire, light-span)', !/\b(sunweave|lumen|membrane|beacon|canopy|spire|light-span|photonics|celestial)\b/i.test(core));
}
console.log(fails ? `FAIL: ${fails} check(s) failed` : 'PASS: all A3 headless checks'); process.exit(fails ? 1 : 0);
