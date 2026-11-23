// Shared helpers for the core tests and the golden-trace recorder: the standard environment of the Human reference and a dummy species.
import { createCiv, stepCiv, summarize } from '../src/core/model.js';
import { createGridEnv } from '../src/core/env-grid.js';
import { HUMAN_REF } from '../src/species/human-ref.js';

export const humanEnv = seed => createGridEnv(seed, { size: 28, resources: { food: { tile: 7, density: 1, regen: 0.03, salt: 1 }, wood: { tile: 22, density: 1, regen: 0.012, salt: 2 }, stone: { tile: 6, density: 0.8, regen: 0.0005, salt: 3 } }, media: { ground: { slots: 1 } } });
const round = v => Math.round(v * 1000) / 1000;
export function runCiv(P, env, seed, months, every = 60, hook) {
  const civ = createCiv(P, seed, env), rows = [];
  for (let t = 0; t < months; t++) { env.tick(t); stepCiv(civ, P, env, t); if (hook) hook(civ, t); if (t % every === every - 1) { const s = summarize(civ, P); rows.push({ year: s.year, pop: round(s.pop), plateau: s.plateau, advances: s.advances, structures: s.structures, stock: s.stock }); } }
  return { civ, rows };
}
export const runHumanRef = (seed, years, everyYears) => runCiv(HUMAN_REF, humanEnv(seed), seed, years * 12, everyYears * 12).rows;

// A dummy species used only by the species-independence test: it lives in water, digs rather than builds, eats a different resource, has a different social unit and no
// beak/hand methods. Nothing in the core knows about it; it is pure data.
export const DUMMY = {
  id: 'dummy',
  species: { id: 'burrowing-swimmer', name: 'Dummy', needs: [{ kind: 'algae', perCapita: 0.6, season: [1, 1, 1, 1] }], workShare: 0.5, travel: 0.02, speed: { water: 4 },
    labour: { graze: 1.2, scrape: 1.0, dig: 1.5 }, social: { unitSize: 9 }, life: { birth: 0.012, death: 0.001, juvDeath: 0.002, starve: 0.03, matureMonths: 24, softCap: true, refuge: 6 }, mind: { learn: 0.06, social: 0.3 } },
  resources: { algae: { cap: 90, spoil: 0.02 }, silt: { cap: 90 } },
  start: { adults: 12, juveniles: 6, stock: { algae: 40, silt: 20 }, structures: ['burrow'], advances: [] },
  names: [['Ou', 'Zu'], ['mo', 'ba'], null],
  text: { start: 'A school gathers in the shallows.', collapse: 'The school disperses.', ruin: null, regress: 'The school shrinks.', first: {} },
  settle: { medium: 'water', reach: 6, levels: 4, levelHeight: 1, wQuality: 1, wDist: 0.1, wStack: 0.8, wCluster: 0.4, wJitter: 0.2 },
  labour: { buildShare: 0.4, maintainShare: 0.08, buildEff: 1, logisticsCap: 0.5, maxActive: 2, upMonths: 6, downMonths: 24 },
  gather: [{ id: 'graze', kind: 'algae', method: 'graze', yield: 3.5, priority: 1, perCapita: 5, source: 'bed' }, { id: 'scrape', kind: 'silt', method: 'scrape', yield: 2, priority: 0.5, perCapita: 1, source: 'bed' }],
  structures: {
    burrow: { provides: { units: 1 }, cost: { silt: 6 }, work: 3, method: 'dig', decay: 0.004 },
    chamber: { provides: { units: 3, storage: { algae: 100 } }, cost: { silt: 18 }, work: 9, method: 'dig', decay: 0.003, requires: 'shoring' },
    hall: { provides: { units: 4 }, cost: { silt: 14 }, work: 8, method: 'weave', decay: 0.003 },   // needs a method this species does not have: it must never be built
  },
  links: { tunnel: { maxLen: 8, cost: { silt: 2 }, work: 2, method: 'dig', decay: 0.002, logistics: 0.8, requires: 'shoring' } }, linkOrder: ['tunnel'],
  plan: [{ kind: 'hall', when: [], limit: 5 }, { kind: 'chamber', when: [['slack', '<', 1.4]], limit: { per: 12 } }, { kind: 'burrow', when: [['slack', '<', 1.2]], limit: { per: 9 } }],
  advances: { shoring: { effort: 60, requires: [], when: [['pop', '>=', 14]], mod: { levels: 1 }, text: 'Shored tunnels hold.' } }, advanceOrder: ['shoring'],
  plateaus: [{ id: 'school', rank: 0, from: [], enter: [], text: null }, { id: 'warren', rank: 1, from: ['school'], enter: [['count.chamber', '>=', 2]], keep: [['pop', '>=', 8]], text: 'A warren of chambers.' }],
  hazards: { rainWear: 0.02, stormHit: 0.05, stormDamage: 0.05, levelExposure: 0.1 },
};
export const dummyEnv = seed => createGridEnv(seed, { size: 24, resources: { algae: { tile: 8, density: 1, regen: 0.04, salt: 1 }, silt: { tile: 10, density: 1, regen: 0.02, salt: 2 } }, media: { water: { slots: 4 } } });
