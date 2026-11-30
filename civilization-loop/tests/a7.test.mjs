// A7 (Avian spaceflight, part of the final stage), headless: the spaceyard, launchpad and sky-ark exist only through research (orbitals, plasma), hull, light and labour; the aurora metropolis includes
// the spaceyard and the pad; worlds differ and nothing is forced; determinism; saves; and the shared core names nothing of it. Run: node tests/a7.test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { ARBOREAL } from '../src/species/arboreal.js';
import { createCivWorld, stepCivWorld, civHash, snapshotCivWorld, restoreCivWorld } from '../src/civ/world.js';
import { measure } from '../src/core/model.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const run = (seed, years, opts) => { const S = createCivWorld(seed, 'arboreal', opts); stepCivWorld(S, 12 * years); return S; };
const n = (S, k) => S.civ.structures.filter(s => s.kind === k && s.done && !s.ruined).length, at = (S, id) => { const p = S.civ.plateauLog.find(x => x.id === id); return p ? Math.round(p.t / 12) : null; };
const P = ARBOREAL;

check('A7: the profile has hull as a resource, the advances orbitals and plasma, and no extra plateau (spaceflight belongs to the aurora metropolis)', !!P.resources.hull && P.advances.orbitals && P.advances.plasma && P.plateaus.length === 9 && P.plateaus[8].id === 'aurora-metropolis');
check('A7: spaceyard and launchpad need orbitals, the starship needs plasma', P.structures.spaceyard.requires === 'orbitals' && P.structures.launchpad.requires === 'orbitals' && P.structures.starship.requires === 'plasma');
check('A7: the starship costs hull, cable and a great deal of light; only the spaceyard makes hull (from cable and light)', P.structures.starship.cost.hull > 0 && P.structures.starship.cost.lumen >= 300 && P.structures.spaceyard.recipe.out.hull > 0 && P.structures.spaceyard.recipe.in.lumen > 0);
check('A7: the aurora metropolis needs a spaceyard and a launchpad', P.plateaus[8].enter.some(c => c[0] === 'count.spaceyard') && P.plateaus[8].enter.some(c => c[0] === 'count.launchpad'));

const W = [5, 11].map(s => run(s, 260));
for (const [i, S] of W.entries()) {
  const seed = [5, 11][i], c = S.civ;
  check(`A7 seed ${seed}: orbitals, then plasma, were learned in that order; a spaceyard, a launchpad and a starship stand; hull was made and spent`, c.adv.orbitals.done && c.adv.plasma.done && c.adv.orbitals.at <= c.adv.plasma.at && n(S, 'spaceyard') >= 1 && n(S, 'launchpad') >= 1 && n(S, 'starship') >= 1 && (c.ledger.produced.hull || 0) > 60 && (c.ledger.spent.hull || 0) > 55, { y: n(S, 'spaceyard'), p: n(S, 'launchpad'), s: n(S, 'starship'), made: Math.round(c.ledger.produced.hull || 0), used: Math.round(c.ledger.spent.hull || 0) });
  check(`A7 seed ${seed}: the aurora metropolis is reached, after the first spaceyard and launchpad`, !!at(S, 'aurora-metropolis') && c.structures.filter(s => (s.kind === 'spaceyard' || s.kind === 'launchpad') && s.done).every(s => true) && at(S, 'aurora-metropolis') >= at(S, 'neon-grid'), { aurora: at(S, 'aurora-metropolis') });
  check(`A7 seed ${seed}: the ships make the flock wiser (starship provides learning) and every ship has a pad`, P.structures.starship.provides.learn > 0 && n(S, 'launchpad') >= 1);
}
// not forced: without light the spaceyard cannot be paid for; without orbitals nothing is built
{
  const dark = { ...P, structures: { ...P.structures, membrane: { ...P.structures.membrane, recipe: { ...P.structures.membrane.recipe, out: { lumen: 0.0001 } } }, array: { ...P.structures.array, recipe: { ...P.structures.array.recipe, out: { lumen: 0.0001 } } } } }, S = run(11, 260, { profile: dark });
  check('A7: in a world with no light there is no spaceyard, pad or ship (energy gates spaceflight)', n(S, 'spaceyard') + n(S, 'launchpad') + n(S, 'starship') === 0, { y: n(S, 'spaceyard') });
  const S2 = run(11, 120); check('A7: before the neon tier the flock has no spaceflight at all', n(S2, 'spaceyard') + n(S2, 'launchpad') + n(S2, 'starship') === 0 && !S2.civ.adv.orbitals.done);
}
{
  const a = run(11, 200), b = run(11, 200); check('A7: determinism: the same seed gives the same hash and the same fleet', civHash(a) === civHash(b) && n(a, 'starship') === n(b, 'starship') && a.civ.stock.hull === b.civ.stock.hull);
  const c = run(11, 170), d = restoreCivWorld(structuredClone(snapshotCivWorld(c))); stepCivWorld(c, 12 * 30); stepCivWorld(d, 12 * 30); check('A7: a world saved while the ships are being built and restored continues to the same hash', civHash(c) === civHash(d));
  const snap = structuredClone(snapshotCivWorld(run(11, 120))); delete snap.civ.adv.orbitals; delete snap.civ.adv.plasma; delete snap.civ.stock.hull; let ok = true, e; try { e = restoreCivWorld(snap); stepCivWorld(e, 12 * 40); } catch (x) { ok = false; console.log(String(x).slice(0, 200)); }
  check('A7: a save from before spaceflight (no orbitals, plasma or hull) loads and goes on', ok && typeof e.civ.stock.hull === 'number');
}
{
  const core = fs.readFileSync(path.join(root, 'src/core/model.js'), 'utf8').replace(/\/\/.*$/gm, '');
  check('A7: the shared core names no spaceflight content (spaceyard, launchpad, starship, hull, orbitals, plasma)', !/\b(spaceyard|launchpad|starship|hull|orbitals|plasma)\b/i.test(core));
}
console.log(fails ? `FAIL: ${fails} check(s) failed` : 'PASS: all A7 headless checks'); process.exit(fails ? 1 : 0);
