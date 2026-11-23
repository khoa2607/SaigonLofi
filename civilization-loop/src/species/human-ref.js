// Human REFERENCE profile (C1a): a deliberately minimal human civilization (the first stages of M1-M4: a foraging camp, an early settlement, a village) expressed as
// DATA for the shared core. It exists to prove that the core is species independent and that the M1-M4 behaviour can be reproduced by a profile; it is not a product
// feature and does not replace the legacy engine (src/sim.js), which stays the authoritative Human simulation. Broader parity is milestone C2.
export const HUMAN_REF = {
  id: 'human-ref',
  species: {
    id: 'human', name: 'Human',
    needs: [{ kind: 'food', perCapita: 1.0, season: [1, 0.95, 1.05, 1.25] }, { kind: 'wood', perCapita: 0.12, season: [0.6, 0.2, 0.8, 2.0], critical: false }],
    workShare: 0.62, travel: 0.06, speed: { ground: 1 },
    labour: { forage: 1.0, fell: 1.0, quarry: 0.9, build: 1.0, farm: 1.0, craft: 1.0 },
    social: { unitSize: 5.5 }, life: { birth: 0.011, death: 0.0013, juvDeath: 0.002, starve: 0.03, matureMonths: 60, softCap: true, refuge: 4 },
    mind: { learn: 0.05, social: 0.5 },
  },
  resources: { food: { cap: 80, spoil: 0.01 }, wood: { cap: 80 }, stone: { cap: 80 } },
  start: { adults: 7, juveniles: 3, stock: { food: 36, wood: 30, stone: 8 }, structures: ['shelter'], advances: [] },
  names: [['Lo', 'Ma', 'Ta', 'Ki'], ['ko', 'ra', 'ni', 'su'], ['n', 'm', 'ri']],
  text: { start: 'A band of ten people shelters near water.', collapse: 'The last inhabitants leave.', ruin: null, regress: 'Hard times: the settlement shrinks back.', first: { farm: 'The first field is sown.', house: 'The first permanent houses are built.' } },
  settle: { medium: 'ground', reach: 7, levels: 1, levelHeight: 0, wQuality: 1.2, wDist: 0.12, wStack: 0, wCluster: 0.35, wJitter: 0.25 },
  labour: { buildShare: 0.36, maintainShare: 0.08, buildEff: 1.0, logisticsCap: 0.6, maxActive: 3, upMonths: 6, downMonths: 24 },
  gather: [
    { id: 'forage', kind: 'food', method: 'forage', yield: 4.2, priority: 1.0, perCapita: 5, source: 'wild' },
    { id: 'fell', kind: 'wood', method: 'fell', yield: 3.5, priority: 0.8, perCapita: 1.6, source: 'timber' },
    { id: 'quarry', kind: 'stone', method: 'quarry', yield: 1.6, priority: 0.45, perCapita: 0.4, source: 'rock' },
  ],
  structures: {
    shelter: { provides: { units: 1 }, cost: { wood: 10 }, work: 4, method: 'build', decay: 0.004 },
    house: { provides: { units: 1 }, cost: { wood: 14, stone: 3 }, work: 6, method: 'build', decay: 0.0025, requires: 'farming' },
    farm: { provides: {}, cost: { wood: 6 }, work: 4, method: 'build', decay: 0.002, requires: 'farming', recipe: { in: {}, out: { food: 1 }, rate: 2.6, slots: 3, method: 'farm', priority: 1.0, perCapita: 5 } },
    storage: { provides: { storage: { food: 120, wood: 80, stone: 80 } }, cost: { wood: 22, stone: 6 }, work: 6, method: 'build', decay: 0.002, requires: 'storing' },
  },
  links: {}, linkOrder: [],
  plan: [
    { kind: 'shelter', when: [['slack', '<', 1.1], ['adv.farming', '<', 1]], limit: 3 },
    { kind: 'farm', when: [['sat.food', '>=', 0.5]], limit: { per: 7 } },
    { kind: 'house', when: [['slack', '<', 1.4]], limit: { per: 4.2 } },
    { kind: 'storage', when: [['pop', '>=', 20]], limit: { per: 40 } },
  ],
  advances: {
    farming: { effort: 70, requires: [], when: [['pop', '>=', 10]], mod: { labour: { farm: 0.0 } }, text: 'Seeds are saved and sown: the people begin to farm.' },
    storing: { effort: 150, requires: ['farming'], mod: { learn: 0.1 }, text: 'Granaries keep the harvest through the winter.' },
    crafts: { effort: 420, requires: ['storing'], mod: { labour: { build: 0.2 } }, text: 'Specialised craftsmen improve the tools.' },
  },
  advanceOrder: ['farming', 'storing', 'crafts'],
  plateaus: [
    { id: 'camp', rank: 0, from: [], enter: [], text: null },
    { id: 'settlement', rank: 1, from: ['camp'], enter: [['pop', '>=', 14], ['adv.farming', '>=', 1], ['count.farm', '>=', 1]], keep: [['pop', '>=', 8]], text: 'The camp becomes a hamlet of huts and fields.' },
    { id: 'village', rank: 2, from: ['settlement'], enter: [['pop', '>=', 35], ['count.house', '>=', 4], ['adv.storing', '>=', 1]], keep: [['pop', '>=', 20]], text: 'The settlement has grown into a village.' },
  ],
  hazards: { rainWear: 0.05, stormHit: 0.01, stormDamage: 0.05, levelExposure: 0 },
};
