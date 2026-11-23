// Records the golden traces used by tests/core.test.mjs. Run only on purpose: node tests/golden/record.mjs [--legacy] [--human]
//  legacy-m1m4.json  : the LEGACY Human engine (src/sim.js) for fixed seeds, every 5 years. This is the guard that M1-M4 behaviour is unchanged (compared exactly) and the
//                      oracle that the Human reference on the shared core is compared with (compared within recorded tolerances).
//  human-ref.json    : the Human REFERENCE profile on the shared core (src/species/human-ref.js on the grid environment): a determinism guard for the core (compared exactly).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), all = !args.length;
const round = v => Math.round(v * 1000) / 1000;
if (all || args.includes('--legacy')) {
  const { createSim, step } = await import('../../src/sim.js'); const out = { note: 'legacy engine, one row per 5 World Years', seeds: {} };
  for (const seed of [10, 3, 7]) {
    const S = createSim(seed), rows = [];
    for (let y = 1; y <= 60; y++) { for (let m = 0; m < 12; m++) step(S); if (y % 5 === 0) { const c = {}; for (const b of S.buildings) if (b.done && !b.ruined) c[b.type] = (c[b.type] || 0) + 1; rows.push({ year: y, pop: round(S.pop), era: S.era, stage: S.stage, food: round(S.res.food), wood: round(S.res.wood), stone: round(S.res.stone), buildings: c }); } }
    out.seeds[seed] = rows;
  }
  fs.writeFileSync(path.join(dir, 'legacy-m1m4.json'), JSON.stringify(out, null, 1));
}
if (all || args.includes('--human')) {
  const { runHumanRef } = await import('../core-fixtures.mjs'); const out = { note: 'Human reference on the shared core, one row per 5 World Years', seeds: {} };
  for (const seed of [10, 3, 7]) out.seeds[seed] = runHumanRef(seed, 60, 5);
  fs.writeFileSync(path.join(dir, 'human-ref.json'), JSON.stringify(out, null, 1));
}
console.log('recorded');
