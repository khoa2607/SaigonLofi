// The first non-human civilization (C1b): an arboreal / aerial, avian-like, biologically NON-humanoid species (placeholder name "skyfolk"), as DATA for the shared core.
// Biology drives the mechanics through this table, not through code: they fly and climb (ground is slow and dangerous), manipulate with beak and grasping feet (strong at
// weaving, lashing and spinning, unable to fell trees or quarry stone), live in pair-nest social units, store food in caches, and build vertically in tree crowns, linking
// structures with branch bridges, fibre cables and flight lanes. There are no roads, houses, jobs or factories here.
// Plateaus (roost-flock, nest-colony, aerie town, lattice city) are specific to this prototype; they are not templates for other species.
export const ARBOREAL = {
  id: 'arboreal',
  species: {
    id: 'skyfolk', name: 'Skyfolk',
    needs: [{ kind: 'forage', perCapita: 0.8, season: [1, 0.9, 1.05, 1.35] }],
    workShare: 0.72, travel: 0.05, speed: { canopy: 3, air: 6, ground: 0.6 },
    labour: { pluck: 1.15, strip: 1.0, snap: 0.9, weave: 1.4, lash: 1.0, spin: 1.1, carry: 0.9 },   // beak and feet: precise weaving, no felling or quarrying methods exist
    social: { unitSize: 4 },   // a nesting pair and two fledglings
    life: { birth: 0.0105, death: 0.0011, juvDeath: 0.003, starve: 0.025, matureMonths: 36, softCap: true, refuge: 4 },
    mind: { learn: 0.07, social: 0.8 },
    visual: { body: 0x2f7f86, wing: 0x1f5a66, belly: 0xe7d8a8, crest: 0xe8793a, beak: 0xf0b030 },
  },
  resources: { forage: { cap: 70, spoil: 0.03 }, fibre: { cap: 60 }, twig: { cap: 70 }, cable: { cap: 40 } },
  start: { adults: 8, juveniles: 4, stock: { forage: 36, fibre: 10, twig: 8 }, structures: [], advances: ['calls'] },
  names: [['Kir', 'Tel', 'Sree', 'Vi', 'Qua'], ['wi', 'lo', 'ee', 'ra', 'thi'], ['k', 'th', 'n', 'ssa']],
  text: {
    start: 'A flock of twelve settles in a tall woodland by the water.',
    collapse: 'The last of the flock leaves the empty crowns.', ruin: null, regress: 'Storms and hunger scatter part of the flock: the settlement shrinks back.',
    first: { nest: 'The first woven nest hangs in the crown.', platform: 'The first shared branch platform is lashed together.', loom: 'A spinning perch makes the first fibre cable.', aerie: 'The first tiered aerie rises above the canopy.', lattice: 'A lattice tower of poles and cable stands over the woodland.', 'link:fibre-cable': 'The first fibre cable spans between two crowns.', 'link:flight-lane': 'The first flight lane is marked across the valley.' },
  },
  settle: { medium: 'canopy', reach: 8, levels: 2, levelHeight: 1.0, wQuality: 1.2, wDist: 0.1, wStack: -0.3, wCluster: 0.3, wJitter: 0.5 },
  labour: { buildShare: 0.4, maintainShare: 0.08, buildEff: 1.0, logisticsCap: 0.9, maxActive: 3, upMonths: 6, downMonths: 30 },
  gather: [
    { id: 'pluck', kind: 'forage', method: 'pluck', yield: 3.6, priority: 1.0, perCapita: 4.5, source: [{ guild: 'tree', w: 0.3, unit: 60, frac: 0.01 }, { guild: 'shrub', w: 0.4, unit: 36, frac: 0.3 }, { guild: 'grass', w: 0.3, unit: 28, frac: 0.4 }] },
    { id: 'strip', kind: 'fibre', method: 'strip', yield: 3.2, priority: 0.8, perCapita: 1.6, source: [{ guild: 'reed', w: 0.4, unit: 26, frac: 0.3 }, { guild: 'grass', w: 0.3, unit: 26, frac: 0.4 }, { guild: 'shrub', w: 0.3, unit: 30, frac: 0.2 }] },
    { id: 'snap', kind: 'twig', method: 'snap', yield: 2.6, priority: 0.75, perCapita: 1.8, source: [{ guild: 'tree', w: 0.6, unit: 70, frac: 0.01 }, { guild: 'shrub', w: 0.4, unit: 34, frac: 0.25 }] },
  ],
  structures: {
    roost: { provides: { units: 2 }, cost: { twig: 3, fibre: 2 }, work: 6, method: 'lash', decay: 0.006 },
    nest: { provides: { units: 1 }, cost: { fibre: 8, twig: 4 }, work: 16, method: 'weave', decay: 0.0045, requires: 'weaving' },
    larder: { provides: { storage: { forage: 90, fibre: 40, twig: 40 } }, cost: { fibre: 8, twig: 8 }, work: 12, method: 'weave', decay: 0.003, requires: 'caching' },
    platform: { provides: { units: 3 }, cost: { twig: 16, fibre: 8 }, work: 34, method: 'lash', decay: 0.003, requires: 'lashing' },
    loom: { provides: {}, cost: { twig: 8, fibre: 4 }, work: 14, method: 'lash', decay: 0.004, requires: 'cordage', recipe: { in: { fibre: 2 }, out: { cable: 1 }, rate: 1.2, slots: 2, method: 'spin', priority: 0.9, perCapita: 0.7 } },
    aerie: { provides: { units: 6, storage: { forage: 80, fibre: 30 } }, cost: { twig: 30, cable: 6, fibre: 10 }, work: 70, method: 'lash', decay: 0.0025, requires: 'beams' },
    lattice: { provides: { units: 10, storage: { forage: 120, fibre: 60, twig: 60, cable: 30 } }, cost: { twig: 50, cable: 14 }, work: 150, method: 'lash', decay: 0.002, requires: 'frames' },
  },
  links: {
    'branch-bridge': { maxLen: 5, cost: { twig: 3 }, work: 5, method: 'lash', decay: 0.004, logistics: 0.5, requires: 'lashing' },
    'fibre-cable': { maxLen: 10, cost: { cable: 2 }, work: 9, method: 'lash', decay: 0.0025, logistics: 1.2, requires: 'cordage' },
    'flight-lane': { maxLen: 16, cost: { fibre: 1 }, work: 3, method: 'weave', decay: 0.001, logistics: 0.9, requires: 'lanes' },
  },
  linkOrder: ['branch-bridge', 'flight-lane', 'fibre-cable'],
  plan: [   // most advanced structures first: they must not be starved of project slots by the basic ones
    { kind: 'lattice', when: [['pop', '>=', 70], ['count.aerie', '>=', 1]], limit: { per: 55 } },
    { kind: 'aerie', when: [['pop', '>=', 38]], limit: { per: 30 } },
    { kind: 'platform', when: [['slack', '<', 1.35]], limit: { per: 9 } },
    { kind: 'loom', when: [['count.nest', '>=', 3]], limit: { per: 60 }, minFunded: 0.4 },
    { kind: 'larder', when: [['pop', '>=', 16], ['count.nest', '>=', 2]], limit: { per: 45 } },
    { kind: 'nest', when: [['slack', '<', 1.35]], limit: { per: 3.4 } },
    { kind: 'roost', when: [['slack', '<', 1.0], ['adv.weaving', '<', 1]], limit: 3, minFunded: 0.2 },
  ],
  advances: {
    calls: { effort: 1, requires: [], text: null },
    weaving: { effort: 55, requires: ['calls'], when: [['pop', '>=', 10]], mod: { labour: { weave: 0.1 } }, text: 'Fibre and twig are woven into the first proper nests.' },
    caching: { effort: 160, requires: ['weaving'], when: [['pop', '>=', 14]], mod: { learn: 0.05 }, text: 'Food is cached in woven larders against the winter.' },
    lashing: { effort: 380, requires: ['weaving'], when: [['pop', '>=', 20]], mod: { labour: { lash: 0.15 }, levels: 1 }, text: 'Lashing joins branches into platforms several flocks can share.' },
    cordage: { effort: 700, requires: ['lashing'], when: [['pop', '>=', 28]], mod: { labour: { spin: 0.2 }, reach: 2 }, text: 'Spun fibre cable can span the gaps between crowns.' },
    lanes: { effort: 1100, requires: ['cordage'], when: [['pop', '>=', 40]], mod: { reach: 3, yield: { forage: 0.1 } }, text: 'Marked flight lanes carry loads across the valley.' },
    beams: { effort: 1500, requires: ['lashing', 'caching'], when: [['pop', '>=', 45], ['count.platform', '>=', 2]], mod: { levels: 2, labour: { lash: 0.15 } }, text: 'Beams and tiered frames let the settlement rise above the canopy.' },
    frames: { effort: 2800, requires: ['beams', 'cordage'], when: [['pop', '>=', 80], ['count.aerie', '>=', 1]], mod: { levels: 2, labour: { lash: 0.2 }, learn: 0.1 }, text: 'Tension frames of pole and cable hold lattice towers.' },
  },
  advanceOrder: ['weaving', 'caching', 'lashing', 'cordage', 'lanes', 'beams', 'frames'],
  plateaus: [
    { id: 'roost-flock', label: 'Roost-flock', rank: 0, from: [], enter: [], text: null },
    { id: 'nest-colony', label: 'Nest-colony', rank: 1, from: ['roost-flock'], enter: [['adv.weaving', '>=', 1], ['count.nest', '>=', 3], ['pop', '>=', 18]], keep: [['pop', '>=', 7]], text: 'The flock becomes a nest-colony: woven nests cluster in the crowns.' },
    { id: 'aerie-town', label: 'Aerie town', rank: 2, from: ['nest-colony'], enter: [['adv.beams', '>=', 1], ['count.platform', '>=', 2], ['count.aerie', '>=', 1], ['pop', '>=', 45]], keep: [['pop', '>=', 22]], text: 'Tiered aeries and shared platforms make an aerie town.' },
    { id: 'lattice-city', label: 'Lattice city', rank: 3, from: ['aerie-town'], enter: [['adv.frames', '>=', 1], ['count.lattice', '>=', 1], ['maxLevel', '>=', 3], ['pop', '>=', 85], ['linkLen', '>=', 30]], keep: [['pop', '>=', 45]], text: 'Lattice towers and cable networks rise over the woodland: a lattice city.' },
  ],
  hazards: { rainWear: 0.06, stormHit: 0.12, stormDamage: 0.12, levelExposure: 0.2 },
};
