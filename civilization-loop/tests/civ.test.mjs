// C1b acceptance tests: the first non-human civilization (arboreal / aerial species) on the shared core, in the real ecological world. Headless, Node only.
// The numbers below are PROTOTYPE acceptance targets for this species, not a timer for civilizations in general. Run: node tests/civ.test.mjs
import { createCivWorld, stepCivWorld, civHash } from '../src/civ/world.js';
import { createStaticWorld, stepStatic, totalStock, KINDS, N } from '../src/world/static.js';
import { ARBOREAL } from '../src/species/arboreal.js';
import { HUMAN_REF } from '../src/species/human-ref.js';
import { summarize, hashCiv } from '../src/core/model.js';
import { createCivAgents, updateAgents } from '../src/civ/civ-agents.js';
import { runCiv, humanEnv } from './core-fixtures.mjs';

let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const SEEDS = [3, 5, 11], YEARS = 150;
// run once per seed, capturing the state at each plateau change
const runs = SEEDS.map(seed => {
  const S = createCivWorld(seed, 'arboreal'), snaps = []; let last = S.civ.plateau;
  const prof = c => ({ plateau: c.plateau, t: c.t, kinds: Object.keys(summarize(c, ARBOREAL).structures).sort(), linkKinds: Object.keys(summarize(c, ARBOREAL).links).sort(), maxLevel: summarize(c, ARBOREAL).maxLevel, adv: summarize(c, ARBOREAL).advances, n: c.structures.filter(s => s.done && !s.ruined).length, linkLen: Math.round(c.links.filter(l => l.done && !l.ruined).reduce((a, l) => a + l.len, 0)), cable: Math.round(c.ledger.produced.cable || 0), pop: Math.round(c.pop.adult + c.pop.juv) });
  snaps.push(prof(S.civ)); let firstShelter = null;
  for (let m = 0; m < 12 * YEARS; m++) { stepCivWorld(S, 1); if (firstShelter === null && S.civ.structures.some(s => s.done)) firstShelter = S.civ.t; if (S.civ.plateau !== last) { last = S.civ.plateau; snaps.push(prof(S.civ)); } }
  return { seed, S, snaps, firstShelter };
});
for (const r of runs) {
  const order = r.snaps.map(s => s.plateau);
  check(`C1b: seed ${r.seed}: the flock starts small (10-20) with no structures, and its first shelter is built within 2 World Years`, r.snaps[0].n === 0 && r.snaps[0].pop >= 10 && r.snaps[0].pop <= 20 && r.firstShelter !== null && r.firstShelter <= 24, { start: r.snaps[0].pop, firstShelter: r.firstShelter });
  check(`C1b: seed ${r.seed}: at least three plateau transitions without any observer input within ${YEARS} World Years (roost-flock -> nest-colony -> aerie-town -> lattice-city)`, JSON.stringify(order.slice(0, 4)) === JSON.stringify(['roost-flock', 'nest-colony', 'aerie-town', 'lattice-city']), { order, months: r.snaps.map(s => s.t) });
  let ok = true; const det = [];
  for (let i = 1; i < r.snaps.length && i < 4; i++) { const a = r.snaps[i - 1], b = r.snaps[i]; let ch = 0; if (b.kinds.join() !== a.kinds.join()) ch++; if (b.linkKinds.join() !== a.linkKinds.join()) ch++; if (b.maxLevel !== a.maxLevel) ch++; if (b.n >= a.n * 1.25 + 1) ch++; if (b.linkLen > a.linkLen) ch++; if (b.cable > a.cable) ch++; if (b.adv > a.adv) ch++; det.push(ch); if (ch < 3) ok = false; }
  check(`C1b: seed ${r.seed}: each transition changes at least three visible properties (structure kinds, link kinds, height, structure count, cable network, materials, advances)`, ok, det);
}
{
  const ts = runs.map(r => r.snaps.map(s => s.t).join('/')), uniq = new Set(ts);
  const sig = r => JSON.stringify(r.S.civ.structures.filter(s => s.done && !s.ruined).map(s => `${s.kind}@${Math.round(s.x - r.S.civ.anchor.x)},${Math.round(s.y - r.S.civ.anchor.y)}`).sort());
  const sets = runs.map(r => new Set(JSON.parse(sig(r)))), jac = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i); };
  check('C1b: different seeds give different outcomes: transition months differ, anchors differ, and the settlements are not the same layout', uniq.size === runs.length && new Set(runs.map(r => r.S.civ.anchor.x + ',' + r.S.civ.anchor.y)).size === runs.length && jac(sets[0], sets[1]) < 0.5 && jac(sets[0], sets[2]) < 0.5, { transitions: ts, jaccard: [+jac(sets[0], sets[1]).toFixed(2), +jac(sets[0], sets[2]).toFixed(2)] });
}

// ------------------------------------------------------------------ the species is genuinely different from the Human reference (measured, not just art)
{
  const S = runs[0].S, civ = S.civ, done = civ.structures.filter(s => s.done && !s.ruined), h = runCiv(HUMAN_REF, humanEnv(3), 3, 12 * 60).civ, hd = h.structures.filter(s => s.done && !s.ruined);
  const kindsA = new Set(done.map(s => s.kind)), kindsH = new Set(hd.map(s => s.kind)), shared = [...kindsA].filter(k => kindsH.has(k));
  check('C1b: structure kinds: the arboreal settlement shares no structure kind with the Human reference', shared.length === 0, { arboreal: [...kindsA], human: [...kindsH] });
  const levels = done.map(s => s.level), maxL = Math.max(...levels), vertical = civ.structures.some(s => s.done && s.level >= 1), height = Math.max(...done.map(s => (ARBOREAL.structures[s.kind].provides.units || 0) > 0 ? s.level : 0));
  check('C1b: vertical settlement morphology: structures stand at several heights in the crowns (levels above the first); the Human reference never builds above the ground', vertical && hd.every(s => s.level === 0), { maxLevel: maxL });
  const linkKinds = new Set(civ.links.filter(l => l.done && !l.ruined).map(l => l.kind));
  check('C1b: infrastructure is aerial and fibre-linked (branch bridges, fibre cables, flight lanes), not roads: every link kind is an aerial one and the species has no ground-road kind', [...linkKinds].length >= 2 && [...linkKinds].every(k => k in ARBOREAL.links) && !Object.keys(ARBOREAL.links).some(k => /road|rail|street/i.test(k)));
  check('C1b: beak-and-feet labour: the species cannot fell or quarry (no such methods) yet is the best weaver; the Human reference has the opposite profile', !('fell' in ARBOREAL.species.labour) && !('quarry' in ARBOREAL.species.labour) && ARBOREAL.species.labour.weave > ARBOREAL.species.labour.pluck && 'fell' in HUMAN_REF.species.labour && !('weave' in HUMAN_REF.species.labour));
  check('C1b: the social unit is a nesting pair with fledglings (unit size 4) and housing is counted in units, differently from the Human household (5.5)', ARBOREAL.species.social.unitSize === 4 && HUMAN_REF.species.social.unitSize === 5.5 && summarize(civ, ARBOREAL).structures.nest > 0);
  check('C1b: the arboreal economy uses its own resources (forage, fibre, twig, spun cable) and none of the Human ones (food, wood, stone)', ['forage', 'fibre', 'twig', 'cable'].every(k => k in ARBOREAL.resources) && !['food', 'wood', 'stone'].some(k => k in ARBOREAL.resources) && (civ.ledger.produced.cable || 0) > 20);
  check('C1b: no default human roads, cars, houses, jobs or factories exist anywhere in the arboreal profile', !/\b(road|car|cars|house|houses|job|jobs|factory|factories|street|worker)\b/i.test(JSON.stringify(ARBOREAL).replace(/"text":\{[^}]*\}/g, '')));
}

// ------------------------------------------------------------------ the civilization lives on a static world: it takes from the deposits, which refill; trees stay
{
  const S = createCivWorld(3, 'arboreal'); stepCivWorld(S, 12 * 60); const twin = createStaticWorld(3); for (let t = 0; t < 12 * 60; t++) stepStatic(twin, t);
  const local = (w, k) => { let sum = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x + 0.5 - S.civ.anchor.x, y + 0.5 - S.civ.anchor.y) <= 11) sum += w.stock[k][y * N + x]; return sum; };
  const lf = [local(S.world, 'forage'), local(twin, 'forage')], lt = [local(S.world, 'twig'), local(twin, 'twig')];
  check('C1b: the civilization measurably uses the land: the forage deposits around the settlement are well below an identical world without it', lf[0] < lf[1] * 0.8, { forage: lf.map(Math.round), twig: lt.map(Math.round) });
  check('C1b: trees are fixed scenery and structural anchors: the crown map never changes, and the crowns that carry the settlement are still there after 60 years', JSON.stringify(Array.from(S.world.crown)) === JSON.stringify(Array.from(twin.crown)) && S.cenv.sites('canopy', S.civ.anchor.x, S.civ.anchor.y, 10).length > 20);
  const gap = lf[1] - lf[0], before = lf[0]; S.civ.status = 'collapsed'; for (let t = S.t; t < S.t + 12 * 15; t++) stepStatic(S.world, t);
  check('C1b: deposits refill by a constant fraction when nobody takes from them (at least half of the gap is back after 15 years)', local(S.world, 'forage') - before >= gap * 0.5, { before: Math.round(before), after: Math.round(local(S.world, 'forage')), undisturbed: Math.round(lf[1]) });
}

// ------------------------------------------------------------------ nothing is forced: stagnation, regression, collapse are possible
{
  // the SAME species in a poor valley (every foraging yield x0.35, a data variant of the profile): conditions, not a timer, decide how far it gets
  const poor = { ...ARBOREAL, gather: ARBOREAL.gather.map(g => ({ ...g, yield: g.yield * 0.35 })) }, lean = createCivWorld(3, 'arboreal', { profile: poor }); stepCivWorld(lean, 12 * YEARS);
  const normal = runs[0].S.civ, rank = c => ARBOREAL.plateaus.find(p => p.id === c.plateau).rank;
  check('C1b: progression is not forced: with scarce resources the same species stagnates below the plateau it reaches in the normal valley (or fails), at the same World Year', rank(lean.civ) < rank(normal) || lean.civ.status !== 'living', { lean: lean.civ.plateau + '/' + lean.civ.status + '/pop' + Math.round(lean.civ.pop.adult + lean.civ.pop.juv), normal: normal.plateau });
  const S = createCivWorld(5, 'arboreal'); stepCivWorld(S, 12 * 105); const was = S.civ.plateau; S.civ.pop.adult *= 0.04; S.civ.pop.juv *= 0.04; stepCivWorld(S, 12 * 6);   // a catastrophe (test input)
  check('C1b: a civilization can regress: after losing most of its flock a lattice city slips back to a lower plateau (hysteresis, not instantly)', was === 'lattice-city' && ARBOREAL.plateaus.find(p => p.id === S.civ.plateau).rank < 3, { was, now: S.civ.plateau });
  const ruin = createCivWorld(5, 'arboreal'); stepCivWorld(ruin, 12 * 40); ruin.civ.pop.adult = 0.3; ruin.civ.pop.juv = 0; stepCivWorld(ruin, 6);
  check('C1b: a civilization can collapse and end (status collapsed, recorded in the chronicle); the world goes on', ruin.civ.status === 'collapsed' && ruin.civ.chronicle.some(e => e.kind === 'collapse'));
}

// ------------------------------------------------------------------ the visible people: read-only, deterministic, driven by the simulation
{
  const S = createCivWorld(3, 'arboreal'); stepCivWorld(S, 12 * 30); const A = createCivAgents(S), h0 = civHash(S);
  for (let i = 0; i < 1500; i++) updateAgents(A, S, 0.05, 6 + (i / 1500) * 12);
  check('C1b: the visible people never change the simulation (world + civilization hash identical after 1500 animation updates)', civHash(S) === h0);
  const st = A.stats, n = Math.round(S.civ.pop.adult + S.civ.pop.juv);
  check('C1b: one visible individual per living individual (up to the cap) and they work: gathering trips, hauling and weaving all happen in 75 seconds of animation', A.list.length === Math.min(140, n) && st.gathered > 5 && st.hauled > 3 && st.flights > 20, { folk: A.list.length, pop: n, ...st });
  const B = createCivAgents(S); for (let i = 0; i < 400; i++) updateAgents(B, S, 0.05, 9); const C = createCivAgents(S); for (let i = 0; i < 400; i++) updateAgents(C, S, 0.05, 9);
  check('C1b: the animation is deterministic (same world, same updates, same positions)', JSON.stringify(B.list.map(a => [a.x, a.y, a.z, a.st])) === JSON.stringify(C.list.map(a => [a.x, a.y, a.z, a.st])));
  const night = createCivAgents(S); for (let i = 0; i < 600; i++) updateAgents(night, S, 0.05, 23);
  const sleeping = night.list.filter(a => a.task === 'sleep').length / night.list.length; check('C1b: at night the flock roosts (most individuals asleep at their nests)', sleeping > 0.8, { sleeping: +sleeping.toFixed(2) });
}
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
