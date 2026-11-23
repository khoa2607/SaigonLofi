// C1c: previous civilizations leave history, not competition (legacy Human engine, later generations only). Headless, Node only. Run: node tests/legacy-remains.test.mjs
// Background (measured before the fix): a second people in seed 10 stayed at 17 people for 35+ years and in seed 7 at ~20 for ~100 years, with stone at 0, because three workers
// per field left nobody for the quarry or the ruin salvage, while 1,094 ruin tiles holding ~90,000 stone lay unused. The fix applies to civilization 2+ only.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { createSim, step } from '../src/sim.js'; import { N, G } from '../src/world.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const round = v => Math.round(v * 1000) / 1000, count = (A, f) => { let n = 0; for (let i = 0; i < A.length; i++) if (f(A[i])) n++; return n; };

// ---- run seed 7 and seed 10 across the arrival of the second people, observing every month
function observe(seed, years, after) {
  const S = createSim(seed), o = { seed, salvageMonths: 0, salvagedBefore: null, salvagedEnd: 0, arrival: null, before: null, after: null, popAt: {}, minPopAfter: 1e9, laborOnRuins: 0, houses: 0 };
  let t0 = -1;
  for (let m = 0; m < 12 * years; m++) {
    const prevN = S.civ.n, W = S.world; let minedBefore = 0, ruinsBefore = 0; if (S.civ.status === 'gap') { for (let t = 0; t < N * N; t++) { if (W.height[t] < W.height0[t]) minedBefore++; if (W.ruin[t] > 0) ruinsBefore++; } }
    step(S);
    if (t0 < 0 && S.civ.n > 1 && S.civ.status === 'living' && prevN !== S.civ.n) {
      t0 = S.t; let mined = 0, ruins = 0, tall = 0, stoneTiles = 0; for (let t = 0; t < N * N; t++) { if (W.height[t] < W.height0[t]) mined++; if (W.ruin[t] > 0) ruins++; if (W.ruin[t] === 1) tall++; if (W.ground[t] === G.ROCK && W.stone[t] > 0) stoneTiles++; }
      o.arrival = { year: S.year, minedBefore, mined, ruinsBefore, ruins, tall, stoneTiles, salvaged: S.stats.salvaged }; o.salvagedBefore = S.stats.salvaged;
    }
    if (t0 >= 0 && S.civ.status === 'living') { if (S.alloc.salvage > 0) o.salvageMonths++; const k = Math.floor((S.t - t0) / 120) * 10; o.popAt[k] = S.pop; o.minPopAfter = Math.min(o.minPopAfter, S.pop); if ((S.t - t0) / 12 >= after) break; }
  }
  o.salvagedEnd = S.stats.salvaged; o.S = S; return o;
}
const a = observe(7, 120, 60), b = observe(10, 560, 60);
check('remains: a later people never spends labour on the ruins of earlier peoples (no salvage month in 60 years of civilization 2, seeds 7 and 10) and nothing is salvaged', a.salvageMonths === 0 && b.salvageMonths === 0 && a.salvagedEnd === a.salvagedBefore && b.salvagedEnd === b.salvagedBefore, { a: [a.salvageMonths, a.salvagedBefore, a.salvagedEnd], b: [b.salvageMonths, b.salvagedBefore, b.salvagedEnd] });
check('remains: the second people can develop: no stall at a handful of people (seed 7: >= 150 people and seed 10: >= 300 after 60 years; before the fix both stayed under 25)', a.popAt[60] >= 150 && b.popAt[60] >= 300, { seed7: Math.round(a.popAt[60]), seed10: Math.round(b.popAt[60]) });
check('remains: the second people keeps its population (it never falls below 10 while it builds up)', a.minPopAfter >= 10 && b.minPopAfter >= 10, [Math.round(a.minPopAfter), Math.round(b.minPopAfter)]);
const ar = b.arrival;
check('remains: history is kept, not deleted: after the arrival the old city is still marked on the land as foundations (ruin tiles remain) and the mined mountain stays mined', ar.ruins >= ar.ruinsBefore * 0.95 && ar.mined >= ar.minedBefore && ar.ruins > 200, ar);
check('remains: but they do not dominate: only a handful of notable ruins stay standing (at most 5 buildings, <= 90 tiles) where there were hundreds', ar.tall <= 90 && ar.ruinsBefore > 400, { standing: ar.tall, remains: ar.ruinsBefore });
check('remains: the land gives the new people stone again (worked-out rock outcrops weather fresh stone during the gap)', ar.stoneTiles > 10, { outcropsWithStone: ar.stoneTiles });

// ---- generation 1 is untouched (same traces as the M1-M4 baseline) and later generations follow their own recorded trace exactly
const g1 = JSON.parse(fs.readFileSync(path.join(root, 'tests/golden/legacy-m1m4.json'), 'utf8')), later = JSON.parse(fs.readFileSync(path.join(root, 'tests/golden/legacy-later-generations.json'), 'utf8'));
{
  let same = true, rows = 0;
  for (const seed of [10, 3, 7]) { const S = createSim(seed); let r = 0; for (let y = 1; y <= 60; y++) { for (let m = 0; m < 12; m++) step(S); if (y % 5 === 0) { const g = g1.seeds[seed][r++]; if (S.civ.n !== 1) continue; rows++; const c = {}; for (const bb of S.buildings) if (bb.done && !bb.ruined) c[bb.type] = (c[bb.type] || 0) + 1; if (round(S.pop) !== g.pop || S.era !== g.era || S.stage !== g.stage || round(S.res.food) !== g.food || round(S.res.stone) !== g.stone || JSON.stringify(c) !== JSON.stringify(g.buildings)) same = false; } } }
  check('legacy generation 1 is byte-for-byte the baseline: population, era, stage, food, stone and buildings of every civilization-1 sample (seeds 10, 3, 7) equal the M1-M4 golden traces', same && rows >= 20, { samples: rows });
}
{
  let same = true; const got = {};
  for (const [seed, o] of [[7, a], [10, b]]) { got[seed] = []; }
  for (const [seed, years] of [[7, 90], [10, 560]]) { const S = createSim(seed), rows = []; let t0 = -1; for (let m = 0; m < 12 * years; m++) { step(S); if (t0 < 0 && S.civ.n > 1 && S.civ.status === 'living') t0 = S.t; if (t0 >= 0 && (S.t - t0) % 120 === 0 && S.t > t0) { let tall = 0; for (let t = 0; t < N * N; t++) if (S.world.ruin[t] === 1) tall++; rows.push({ since: (S.t - t0) / 12, civ: S.civ.n, pop: round(S.pop), era: S.era, stage: S.stage, stone: round(S.res.stone), tallRuinTiles: tall, salvaged: round(S.stats.salvaged) }); if (rows.length >= 6) break; } } if (JSON.stringify(rows) !== JSON.stringify(later.seeds[seed])) same = false; }
  check('legacy later generations are deterministic and equal their recorded trace (seeds 7 and 10, civilization 2, 60 years)', same);
}
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
