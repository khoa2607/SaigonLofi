// The first non-human civilization (C1b): an arboreal / aerial, avian-like, biologically NON-humanoid species (the Crested Teal), as DATA for the shared core.
// Biology drives the mechanics through this table, not through code: they fly and climb (ground is slow and dangerous), manipulate with beak and grasping feet (strong at
// weaving, lashing and spinning, unable to fell trees or quarry stone), live in pair-nest social units, store food in caches, and build vertically in tree crowns, linking
// structures with branch bridges, fibre cables and flight lanes. There are no roads, houses, jobs or factories here.
// Plateaus (roost-flock, nest-colony, aerie town, lattice city, crown metropolis) are specific to this prototype; they are not templates for other species.
// A2: once the flock can span the gaps between crowns it founds new settlement nuclei (hubs) with districts (residential, craft, store; civic at the centre), joins them with sky bridges
// and builds civic landmarks (a grand plaza, a canopy exchange, wind harps, a sky observatory) and craft halls. Nothing here is a timer: every step needs knowledge, materials and labour.
// A3: sunweave membranes (sails of translucent woven film on masts) turn daylight into LUMEN, stored in luminous cells; lumen is a real cost of the advanced works: optical beacons,
// luminous spans between the nuclei (a second, multi-level layer of bridges), and the two monuments, the Grand Sunweave Canopy and the Solar Beacon Spire. Plateaus: sunweave
// civilization, celestial canopy. A6 (the neon tier): the light economy now also FEEDS the city (orchards turn lumen into forage, which lifts the population the land alone can carry), heliostat
// arrays make far more light, conduits carry it between the nuclei, arcology towers house thousands, skyports gather the traffic of the air and an aurora ring crowns the city: the neon grid and the
// aurora metropolis. Spaceflight is part of that last stage (A7): a spaceyard weaves HULL (composite wing-sail panels) from cable, twig and light; a launchpad with talon gantries holds the sky-ark,
// a crested, wing-sailed ship built panel by panel and driven by a solar-electric plasma drive; the ship adds to what the city knows. Every step still needs knowledge, materials, labour and light; nothing is scheduled and a world may stall, shrink or collapse before it.
export const ARBOREAL = {
  id: 'arboreal',
  species: {
    id: 'crested-teal', name: 'Crested Teal',
    needs: [{ kind: 'forage', perCapita: 0.8, season: [1, 0.9, 1.05, 1.35] }],
    workShare: 0.72, travel: 0.05, speed: { canopy: 3, air: 6, ground: 0.6 },
    labour: { pluck: 1.15, strip: 1.0, snap: 0.9, weave: 1.4, lash: 1.0, spin: 1.1, carry: 0.9 },   // beak and feet: precise weaving, no felling or quarrying methods exist
    social: { unitSize: 4 },   // a nesting pair and two fledglings
    life: { birth: 0.0105, death: 0.0011, juvDeath: 0.003, starve: 0.025, matureMonths: 36, softCap: true, refuge: 4 },
    mind: { learn: 0.07, social: 0.8 },
    visual: { body: 0x2f7f86, wing: 0x1f5a66, belly: 0xe7d8a8, crest: 0xe8793a, beak: 0xf0b030 },
  },
  resources: { forage: { cap: 70, spoil: 0.03 }, fibre: { cap: 60 }, twig: { cap: 70 }, cable: { cap: 40 }, lumen: { cap: 40, spoil: 0.012 }, hull: { cap: 120 } },
  start: { adults: 8, juveniles: 4, stock: { forage: 36, fibre: 10, twig: 8 }, structures: [], advances: ['calls'] },
  names: [['Kir', 'Tel', 'Sree', 'Vi', 'Qua'], ['wi', 'lo', 'ee', 'ra', 'thi'], ['k', 'th', 'n', 'ssa']],
  text: {
    start: 'A flock of twelve settles in a tall woodland by the water.',
    hub: { home: 'A new residential crown is begun across the gap.', craft: 'Looms and racks move to a crown of their own.', store: 'Larders gather in a storage crown.', solar: 'Sails and cells gather in a crown of their own, open to the sun.', tower: 'A crown is cleared for the first towers.', summit: 'A summit crown is cleared for the skyports and the ring.', port: 'A far crown is cleared and levelled for the spaceport.' },
    collapse: 'The last of the flock leaves the empty crowns.', ruin: null, regress: 'Storms and hunger scatter part of the flock: the settlement shrinks back.',
    first: { nest: 'The first woven nest hangs in the crown.', platform: 'The first shared branch platform is lashed together.', loom: 'A spinning perch makes the first fibre cable.', aerie: 'The first tiered aerie rises above the canopy.', lattice: 'A lattice tower of poles and cable stands over the woodland.', 'link:fibre-cable': 'The first fibre cable spans between two crowns.', 'link:flight-lane': 'The first flight lane is marked across the valley.', membrane: 'The first sunweave sail catches the light.', cell: 'The first luminous cell stores a day of sun.', beacon: 'The first optical beacon answers across the crowns.', 'link:light-span': 'The first luminous span is strung between two crowns.', canopy: 'The Grand Sunweave Canopy closes over the plaza.', spire: 'The Solar Beacon Spire lights the sky.', orchard: 'The first orchard of terraced light bears fruit.', array: 'The first heliostat array fills the cells.', arcology: 'The first arcology tower rises out of the crowns.', skyport: 'The first skyport opens its deck to the air.', 'aurora-ring': 'The aurora ring is raised over the city.', 'link:conduit': 'The first conduit carries light between two crowns.', spaceyard: 'The first spaceyard weaves wing-sail panels under light.', launchpad: 'The first launchpad opens its talon gantries to the sky.', starship: 'The first sky-ark stands complete on its pad.' },
  },
  settle: { medium: 'canopy', reach: 8, levels: 2, levelHeight: 1.0, wQuality: 1.2, wDist: 0.1, wStack: -0.3, wCluster: 0.3, wJitter: 0.5 },
  labour: { buildShare: 0.4, maintainShare: 0.24, buildEff: 1.0, logisticsCap: 0.9, maxActive: 3, upMonths: 6, downMonths: 30 },
  gather: [
    { id: 'pluck', kind: 'forage', method: 'pluck', yield: 3.6, priority: 1.0, perCapita: 4.5, source: 'deposits' },
    { id: 'strip', kind: 'fibre', method: 'strip', yield: 3.2, priority: 0.8, perCapita: 1.6, source: 'deposits' },
    { id: 'snap', kind: 'twig', method: 'snap', yield: 2.6, priority: 0.75, perCapita: 1.8, source: 'deposits' },
  ],
  structures: {
    roost: { provides: { units: 2 }, cost: { twig: 3, fibre: 2 }, work: 6, method: 'lash', decay: 0.006 },
    nest: { provides: { units: 1 }, cost: { fibre: 8, twig: 4 }, work: 16, method: 'weave', decay: 0.0045, requires: 'weaving' },
    larder: { provides: { storage: { forage: 90, fibre: 40, twig: 40 } }, cost: { fibre: 8, twig: 8 }, work: 12, method: 'weave', decay: 0.003, requires: 'caching' },
    platform: { provides: { units: 3 }, cost: { twig: 16, fibre: 8 }, work: 34, method: 'lash', decay: 0.003, requires: 'lashing' },
    loom: { provides: {}, cost: { twig: 8, fibre: 4 }, work: 14, method: 'lash', decay: 0.004, requires: 'cordage', recipe: { in: { fibre: 2 }, out: { cable: 1 }, rate: 1.2, slots: 2, method: 'spin', priority: 0.9, perCapita: 0.7 } },
    aerie: { provides: { units: 6, storage: { forage: 80, fibre: 30 } }, cost: { twig: 30, cable: 6, fibre: 10 }, work: 70, method: 'lash', decay: 0.0025, requires: 'beams' },
    plaza: { provides: { units: 8, learn: 0.04 }, cost: { twig: 90, cable: 20, fibre: 40 }, work: 520, gap: 6, method: 'lash', decay: 0.0015, requires: 'civic' },   // the grand crown plaza: a wide communal platform at the heart of the city
    exchange: { provides: { storage: { forage: 160, fibre: 80, twig: 80, cable: 40 }, logistics: 0.15 }, cost: { twig: 70, cable: 16, fibre: 30 }, work: 440, gap: 6, method: 'weave', decay: 0.002, requires: 'civic' },   // the canopy exchange: a great open pavilion where loads are gathered and handed on
    harp: { provides: { learn: 0.03 }, cost: { twig: 40, cable: 18 }, work: 260, gap: 4, method: 'lash', decay: 0.0018, requires: 'song' },   // a wind harp: a slender mast of tuned cords, where the flock gathers to sing and teach
    observatory: { provides: { units: 2, learn: 0.06 }, cost: { twig: 80, cable: 30 }, work: 620, gap: 6, method: 'lash', decay: 0.0015, requires: 'sky-lore' },   // a sky observatory: a domed room on tall stilts, where the watchers chart the sky
    weavery: { provides: {}, cost: { twig: 60, fibre: 50, cable: 10 }, work: 280, gap: 4, method: 'weave', decay: 0.0025, requires: 'hall-weaving', recipe: { in: { fibre: 3 }, out: { cable: 2 }, rate: 1.0, slots: 4, method: 'spin', priority: 0.9, perCapita: 0.7 } },   // a craft hall of looms and racks
    membrane: { provides: {}, cost: { twig: 44, fibre: 44, cable: 14 }, work: 240, gap: 3, method: 'weave', decay: 0.003, requires: 'sunweave', recipe: { in: {}, out: { lumen: 1 }, rate: 1.0, slots: 4, method: 'weave', priority: 1.5, perCapita: 0.6 } },   // a sunweave membrane: a mast and a great sail of translucent woven film that drinks daylight
    cell: { provides: { storage: { lumen: 140 } }, cost: { twig: 30, fibre: 20, cable: 12 }, work: 170, gap: 2.2, method: 'weave', decay: 0.002, requires: 'sunweave' },   // a luminous cell: a glass-banded drum that holds the stored light
    beacon: { provides: { learn: 0.04, logistics: 0.3 }, cost: { cable: 22, twig: 26, lumen: 16 }, work: 260, gap: 3.2, method: 'lash', decay: 0.002, requires: 'photonics' },   // an optical beacon: a slim mast with a lens cage, answering the next beacon by light
    canopy: { provides: { units: 12, learn: 0.08 }, cost: { twig: 130, fibre: 140, cable: 64, lumen: 90 }, work: 2200, gap: 6, method: 'weave', decay: 0.0012, requires: 'celestial' },   // the Grand Sunweave Canopy: a vast translucent shell over a public deck
    spire: { provides: { learn: 0.1, logistics: 0.5 }, cost: { cable: 80, twig: 110, lumen: 140 }, work: 2600, gap: 4.5, method: 'lash', decay: 0.001, requires: 'celestial' },   // the Solar Beacon Spire: the tallest thing in the city, crowned with a lens
    orchard: { provides: {}, cost: { twig: 40, fibre: 60, cable: 10, lumen: 20 }, work: 300, gap: 2.6, method: 'weave', decay: 0.003, requires: 'sunfarm', recipe: { in: { lumen: 0.5 }, out: { forage: 4 }, rate: 0.8, slots: 4, method: 'weave', priority: 1.0, perCapita: 5.5 } },   // an orchard of terraced light: planters under membranes that turn stored light into food
    array: { provides: {}, cost: { twig: 90, fibre: 80, cable: 40, lumen: 30 }, work: 700, gap: 3, method: 'weave', decay: 0.0025, requires: 'gridcraft', recipe: { in: {}, out: { lumen: 1 }, rate: 1.5, slots: 6, method: 'weave', priority: 1.5, perCapita: 1.4 } },   // a heliostat array: tiers of tilted film that make several times the light of a sail
    arcology: { provides: { units: 36, storage: { forage: 60, lumen: 60 } }, cost: { twig: 150, fibre: 170, cable: 60, lumen: 90 }, work: 1000, gap: 3.2, method: 'lash', decay: 0.0015, requires: 'gridcraft' },   // an arcology: a tapering tower of terraces and hanging gardens, a district in one building
    skyport: { provides: { units: 6, learn: 0.05, logistics: 0.8 }, cost: { cable: 90, twig: 120, lumen: 100 }, work: 1500, gap: 4.5, method: 'lash', decay: 0.0015, requires: 'skyways' },   // a skyport: a wide elevated deck where the traffic of the air lands and is sorted
    'aurora-ring': { provides: { learn: 0.15, logistics: 0.8, units: 12 }, cost: { cable: 200, twig: 260, lumen: 400 }, work: 5000, gap: 5.5, method: 'lash', decay: 0.0008, requires: 'aurora' },   // the aurora ring: a halo of light on two great pylons over the heart of the city
    spaceyard: { provides: {}, cost: { twig: 140, fibre: 120, cable: 70, lumen: 80 }, work: 1400, gap: 2.4, method: 'weave', decay: 0.002, requires: 'orbitals', recipe: { in: { cable: 1, lumen: 2 }, out: { hull: 1 }, rate: 0.5, slots: 4, method: 'weave', priority: 1.0, perCapita: 0.1 } },   // a spaceyard: a ribbed hall where wing-sail panels and hull ribs are woven and cured under light
    launchpad: { provides: { logistics: 0.3, units: 2 }, cost: { twig: 150, cable: 100, lumen: 120 }, work: 1600, gap: 2.6, method: 'lash', decay: 0.0015, requires: 'orbitals' },   // a launchpad: a wide ring deck with talon gantries and a flame trench
    starship: { provides: { learn: 0.12 }, cost: { hull: 60, cable: 80, lumen: 300 }, work: 3500, gap: 1, method: 'lash', decay: 0.001, requires: 'plasma' },   // a sky-ark: a crested, wing-sailed ship on a solar-electric plasma drive
    lattice: { provides: { units: 10, storage: { forage: 120, fibre: 60, twig: 60, cable: 30 } }, cost: { twig: 50, cable: 14 }, work: 150, method: 'lash', decay: 0.002, requires: 'frames' },
  },
  links: {
    'branch-bridge': { maxLen: 5, cost: { twig: 3 }, work: 5, method: 'lash', decay: 0.004, logistics: 0.5, requires: 'lashing' },
    'fibre-cable': { maxLen: 10, cost: { cable: 2 }, work: 9, method: 'lash', decay: 0.0025, logistics: 1.2, requires: 'cordage' },
    'sky-bridge': { maxLen: 28, cost: { cable: 5, twig: 8 }, work: 16, method: 'lash', decay: 0.0015, logistics: 1.6, requires: 'spans', inter: true },
    'light-span': { maxLen: 30, cost: { cable: 6, lumen: 10 }, work: 380, method: 'weave', decay: 0.0012, logistics: 2.6, requires: 'photonics', inter: true, mesh: true },   // a luminous span: a long, rail-lit bridge; once the nuclei are joined, further spans mesh them into a second, higher layer
    conduit: { maxLen: 26, cost: { cable: 5, lumen: 14 }, work: 300, method: 'weave', decay: 0.001, logistics: 3.5, requires: 'gridcraft', inter: true, mesh: true },   // a conduit: a luminous energy line that links the nuclei into a grid
    'flight-lane': { maxLen: 16, cost: { fibre: 1 }, work: 3, method: 'weave', decay: 0.001, logistics: 0.9, requires: 'lanes' },
  },
  linkOrder: ['branch-bridge', 'flight-lane', 'fibre-cable'],   // the sky bridge is an inter-nucleus link: it only joins separate nuclei (see core planInterLinks)
  plan: [   // most advanced structures first: they must not be starved of project slots by the basic ones
    { kind: 'starship', when: [['adv.plasma', '>=', 1], ['count.launchpad', '>=', 1], ['stock.hull', '>=', 30]], limit: { per: 380 }, minFunded: 0.7 },
    { kind: 'launchpad', when: [['adv.orbitals', '>=', 1], ['count.spaceyard', '>=', 1]], limit: { per: 380 }, minFunded: 0.8 },
    { kind: 'spaceyard', when: [['adv.orbitals', '>=', 1]], limit: { per: 380 }, minFunded: 0.8 },
    { kind: 'aurora-ring', when: [['adv.aurora', '>=', 1], ['count.skyport', '>=', 1]], limit: 1, minFunded: 0.8 },
    { kind: 'skyport', when: [['adv.skyways', '>=', 1], ['count.arcology', '>=', 4]], limit: { per: 400 }, minFunded: 0.8 },
    { kind: 'arcology', when: [['adv.gridcraft', '>=', 1], ['count.array', '>=', 1]], limit: { per: 22 }, minFunded: 0.8 },
    { kind: 'array', when: [['adv.gridcraft', '>=', 1]], limit: { per: 130 }, minFunded: 0.75 },
    { kind: 'orchard', when: [['adv.sunfarm', '>=', 1], ['stock.lumen', '>=', 80]], limit: { per: 38 }, minFunded: 0.7 },
    { kind: 'canopy', when: [['adv.celestial', '>=', 1]], limit: 1, minFunded: 0.85 },
    { kind: 'spire', when: [['adv.celestial', '>=', 1], ['count.canopy', '>=', 1]], limit: 1, minFunded: 0.85 },
    { kind: 'beacon', when: [['adv.photonics', '>=', 1], ['count.membrane', '>=', 2]], limit: { per: 60 }, minFunded: 0.85 },
    { kind: 'membrane', when: [['adv.sunweave', '>=', 1]], limit: { per: 32 } },
    { kind: 'cell', when: [['adv.sunweave', '>=', 1], ['count.membrane', '>=', 1]], limit: { per: 100 } },
    { kind: 'plaza', when: [['adv.civic', '>=', 1], ['pop', '>=', 100]], limit: 1 },
    { kind: 'exchange', when: [['count.plaza', '>=', 1]], limit: 1 },
    { kind: 'observatory', when: [['adv.sky-lore', '>=', 1], ['count.exchange', '>=', 1]], limit: 1 },
    { kind: 'harp', when: [['count.plaza', '>=', 1]], limit: { per: 110 } },
    { kind: 'weavery', when: [['adv.hall-weaving', '>=', 1]], limit: { per: 100 } },
    { kind: 'aerie', when: [['adv.spans', '>=', 1], ['slack', '<', 1.4], ['pop', '>=', 110]], limit: { per: 14 } },
    { kind: 'platform', when: [['adv.spans', '>=', 1], ['slack', '<', 1.4]], limit: { per: 6 } },
    { kind: 'larder', when: [['adv.spans', '>=', 1], ['pop', '>=', 130]], limit: { per: 24 } },
    { kind: 'lattice', when: [['pop', '>=', 70], ['count.aerie', '>=', 1]], limit: { per: 55 } },
    { kind: 'aerie', when: [['pop', '>=', 38]], limit: { per: 30 } },
    { kind: 'platform', when: [['slack', '<', 1.35]], limit: { per: 9 } },
    { kind: 'loom', when: [['count.nest', '>=', 3]], limit: { per: 60 }, minFunded: 0.4 },
    { kind: 'larder', when: [['pop', '>=', 16], ['count.nest', '>=', 2]], limit: { per: 45 } },
    { kind: 'nest', when: [['slack', '<', 1.35]], limit: { per: 3.4 } },
    { kind: 'roost', when: [['slack', '<', 1.0], ['adv.weaving', '<', 1]], limit: 3, minFunded: 0.2 },
    // prosperity (A5): a city that holds a surplus of fibre and twig invests it where it already lives, in more homes, commons, halls and stores, so that its nuclei fill up instead of staying a few buildings each
    { kind: 'platform', when: [['adv.spans', '>=', 1], ['stock.fibre', '>=', 300], ['stock.twig', '>=', 300]], limit: { per: 9 }, minFunded: 0.7 },
    { kind: 'nest', when: [['adv.spans', '>=', 1], ['stock.fibre', '>=', 300], ['stock.twig', '>=', 300]], limit: { per: 5 }, minFunded: 0.7 },
    { kind: 'larder', when: [['adv.spans', '>=', 1], ['stock.fibre', '>=', 300], ['stock.twig', '>=', 300]], limit: { per: 14 }, minFunded: 0.7 },
    { kind: 'loom', when: [['adv.hall-weaving', '>=', 1], ['stock.fibre', '>=', 300]], limit: { per: 70 }, minFunded: 0.7 },
    { kind: 'aerie', when: [['adv.spans', '>=', 1], ['stock.fibre', '>=', 400], ['stock.twig', '>=', 400], ['stock.cable', '>=', 100]], limit: { per: 18 }, minFunded: 0.7 },
  ],
  advances: {
    calls: { effort: 1, requires: [], text: null },
    weaving: { effort: 55, requires: ['calls'], when: [['pop', '>=', 10]], mod: { labour: { weave: 0.1 } }, text: 'Fibre and twig are woven into the first proper nests.' },
    caching: { effort: 160, requires: ['weaving'], when: [['pop', '>=', 14]], mod: { learn: 0.05 }, text: 'Food is cached in woven larders against the winter.' },
    lashing: { effort: 380, requires: ['weaving'], when: [['pop', '>=', 20]], mod: { labour: { lash: 0.15 }, levels: 1 }, text: 'Lashing joins branches into platforms several flocks can share.' },
    cordage: { effort: 700, requires: ['lashing'], when: [['pop', '>=', 28]], mod: { labour: { spin: 0.2 }, reach: 2 }, text: 'Spun fibre cable can span the gaps between crowns.' },
    lanes: { effort: 1100, requires: ['cordage'], when: [['pop', '>=', 40]], mod: { reach: 3, yield: { forage: 0.1 } }, text: 'Marked flight lanes carry loads across the valley.' },
    beams: { effort: 1500, requires: ['lashing', 'caching'], when: [['pop', '>=', 45], ['count.platform', '>=', 2]], mod: { levels: 2, labour: { lash: 0.15 } }, text: 'Beams and tiered frames let the settlement rise above the canopy.' },
    spans: { effort: 1400, requires: ['frames'], when: [['pop', '>=', 100]], mod: { reach: 3, projects: 1, labour: { lash: 0.1 } }, text: 'Long spans of cable and pole carry broad sky bridges from crown to crown.' },
    civic: { effort: 1800, requires: ['spans'], when: [['pop', '>=', 120]], mod: { reach: 2, projects: 1, learn: 0.05 }, text: 'Whole flocks gather on civic platforms in the great crowns to trade and to decide.' },
    'hall-weaving': { effort: 2000, requires: ['spans'], when: [['pop', '>=', 130]], mod: { labour: { spin: 0.25, weave: 0.2 } }, text: 'Long halls of looms and racks turn out cable by the mile.' },
    song: { effort: 2200, requires: ['civic'], when: [['count.plaza', '>=', 1]], mod: { learn: 0.04 }, text: 'Tuned cords sing in the wind: wind harps mark the great crowns.' },
    'sky-lore': { effort: 2600, requires: ['song'], when: [['count.harp', '>=', 1]], mod: { learn: 0.05 }, text: 'Watchers chart the sky from high observatories.' },
    sunweave: { effort: 3000, requires: ['hall-weaving', 'sky-lore'], when: [['pop', '>=', 180]], mod: { learn: 0.05, labour: { weave: 0.1 } }, text: 'Sails of woven film are raised on masts to drink the sun: stored light becomes a new kind of wealth.' },
    photonics: { effort: 3800, requires: ['sunweave'], when: [['count.membrane', '>=', 2]], mod: { projects: 1, reach: 2, learn: 0.06 }, text: 'Lenses of spun glass-silk carry signals of light from crown to crown: beacons and luminous spans.' },
    celestial: { effort: 4600, requires: ['photonics'], when: [['count.beacon', '>=', 2]], mod: { projects: 1, learn: 0.08 }, text: 'The whole city turns toward the sky: a great canopy of light and a beacon spire crown the crowns.' },
    sunfarm: { effort: 2600, requires: ['celestial'], when: [['pop', '>=', 220], ['count.cell', '>=', 2]], mod: { learn: 0.05 }, text: 'Terraced orchards under the sails turn stored light into fruit and grain: the land no longer limits the flock.' },
    gridcraft: { effort: 3000, requires: ['sunfarm'], when: [['count.orchard', '>=', 3]], mod: { projects: 1, learn: 0.08, labour: { lash: 0.1 } }, text: 'Conduits carry light between the crowns and heliostat arrays multiply it: the nuclei become one luminous grid.' },
    skyways: { effort: 3400, requires: ['gridcraft'], when: [['count.arcology', '>=', 3]], mod: { projects: 1, reach: 2, learn: 0.08 }, text: 'Towers of terraces rise out of the crowns and the traffic of the air needs ports of its own.' },
    aurora: { effort: 4200, requires: ['skyways'], when: [['count.skyport', '>=', 1]], mod: { learn: 0.1 }, text: 'A ring of light is raised over the city: the aurora that can be seen from every crown.' },
    orbitals: { effort: 3600, requires: ['skyways'], when: [['count.skyport', '>=', 1]], mod: { learn: 0.06, projects: 1 }, text: 'Watchers chart the paths above the sky itself: yards and pads are needed to reach them.' },
    plasma: { effort: 4200, requires: ['orbitals'], when: [['count.spaceyard', '>=', 1]], mod: { learn: 0.08 }, text: 'Light stored in the cells drives a plasma flame: a ship can leave the sky behind.' },
    frames: { effort: 2800, requires: ['beams', 'cordage'], when: [['pop', '>=', 80], ['count.aerie', '>=', 1]], mod: { levels: 2, labour: { lash: 0.2 }, learn: 0.1 }, text: 'Tension frames of pole and cable hold lattice towers.' },
  },
  advanceOrder: ['weaving', 'caching', 'lashing', 'cordage', 'lanes', 'beams', 'frames', 'spans', 'civic', 'hall-weaving', 'song', 'sky-lore', 'sunweave', 'photonics', 'celestial', 'sunfarm', 'gridcraft', 'skyways', 'aurora', 'orbitals', 'plasma'],
  plateaus: [
    { id: 'roost-flock', label: 'Roost-flock', rank: 0, from: [], enter: [], text: null },
    { id: 'nest-colony', label: 'Nest-colony', rank: 1, from: ['roost-flock'], enter: [['adv.weaving', '>=', 1], ['count.nest', '>=', 3], ['pop', '>=', 18]], keep: [['pop', '>=', 7]], text: 'The flock becomes a nest-colony: woven nests cluster in the crowns.' },
    { id: 'aerie-town', label: 'Aerie town', rank: 2, from: ['nest-colony'], enter: [['adv.beams', '>=', 1], ['count.platform', '>=', 2], ['count.aerie', '>=', 1], ['pop', '>=', 45]], keep: [['pop', '>=', 22]], text: 'Tiered aeries and shared platforms make an aerie town.' },
    { id: 'lattice-city', label: 'Lattice city', rank: 3, from: ['aerie-town'], enter: [['adv.frames', '>=', 1], ['count.lattice', '>=', 1], ['maxLevel', '>=', 2], ['pop', '>=', 85], ['linkLen', '>=', 30]], keep: [['pop', '>=', 45]], text: 'Lattice towers and cable networks rise over the woodland: a lattice city.' },
    { id: 'crown-metropolis', label: 'Crown metropolis', rank: 4, from: ['lattice-city'], enter: [['adv.civic', '>=', 1], ['count.plaza', '>=', 1], ['hubs', '>=', 3], ['links.sky-bridge', '>=', 3], ['pop', '>=', 140]], keep: [['pop', '>=', 75]], text: 'Great crowns linked by sky bridges around a civic plaza make a crown metropolis.' },
    { id: 'sunweave-civilization', label: 'Sunweave civilization', rank: 5, from: ['crown-metropolis'], enter: [['adv.photonics', '>=', 1], ['count.membrane', '>=', 3], ['count.cell', '>=', 1], ['count.beacon', '>=', 2], ['links.light-span', '>=', 2], ['pop', '>=', 190]], keep: [['pop', '>=', 100]], text: 'Sails drink the sun, cells hold the light and beacons answer one another across the crowns: a sunweave civilization.' },
    { id: 'celestial-canopy', label: 'Celestial canopy', rank: 6, from: ['sunweave-civilization'], enter: [['adv.celestial', '>=', 1], ['count.canopy', '>=', 1], ['count.spire', '>=', 1], ['pop', '>=', 210]], keep: [['pop', '>=', 120]], text: 'A vast canopy of light closes over the city and its beacon spire reaches into the sky: a celestial canopy.' },
    { id: 'neon-grid', label: 'Neon grid', rank: 7, from: ['celestial-canopy'], enter: [['adv.gridcraft', '>=', 1], ['count.orchard', '>=', 3], ['count.array', '>=', 2], ['count.arcology', '>=', 3], ['links.conduit', '>=', 3], ['pop', '>=', 400]], keep: [['pop', '>=', 250]], text: 'Orchards feed the city, arrays fill the cells and conduits carry the light everywhere: a neon grid, with towers rising from the crowns.' },
    { id: 'aurora-metropolis', label: 'Aurora metropolis', rank: 8, from: ['neon-grid'], enter: [['adv.aurora', '>=', 1], ['count.skyport', '>=', 2], ['count.aurora-ring', '>=', 1], ['count.arcology', '>=', 8], ['count.spaceyard', '>=', 1], ['count.launchpad', '>=', 1], ['pop', '>=', 650]], keep: [['pop', '>=', 400]], text: 'A ring of light crowns a city of towers and skyports: an aurora metropolis.' },
  ],
  // settlement nuclei and districts (A2): residential, craft and store nuclei ring the civic centre; each new nucleus turns by the golden angle from a seeded bearing
  districts: { core: { capacity: 90, radius: 13, reserve: 0.5 }, home: { capacity: 32, radius: 5.5 }, craft: { capacity: 30, radius: 6.5 }, store: { capacity: 18, radius: 5 }, solar: { capacity: 90, radius: 9.5 }, tower: { capacity: 60, radius: 10 }, summit: { capacity: 30, radius: 12 }, port: { capacity: 14, radius: 9 } },
  districtOf: { roost: 'home', nest: 'home', platform: 'home', aerie: 'home', lattice: 'home', larder: 'store', loom: 'craft', weavery: 'craft', plaza: 'civic', exchange: 'civic', harp: 'civic', observatory: 'civic', membrane: 'solar', cell: 'solar', beacon: 'solar', canopy: 'civic', spire: 'civic', orchard: 'solar', array: 'solar', arcology: 'tower', skyport: 'summit', 'aurora-ring': 'summit', spaceyard: 'port', launchpad: 'port', starship: 'port' },
  districtStrict: ['weavery'],   // a craft hall is built in a craft nucleus or not at all
  hubs: { radius: 3.2, sep: 10, wStack: 0.35, outer: [15, 30], ring: [10, 15], ringBy: { home: [10, 15], craft: [9, 14], store: [9, 13], solar: [9, 14], tower: [10, 15], summit: [9, 15], port: [12, 22] }, limit: [{ when: [['adv.spans', '>=', 1]], max: 3 }, { when: [['adv.civic', '>=', 1]], max: 5 }, { when: [['adv.civic', '>=', 1], ['pop', '>=', 200]], max: 6 }, { when: [['adv.civic', '>=', 1], ['pop', '>=', 250]], max: 8 }, { when: [['adv.sunweave', '>=', 1], ['pop', '>=', 220]], max: 10 }, { when: [['adv.sunfarm', '>=', 1], ['pop', '>=', 300]], max: 12 }, { when: [['adv.gridcraft', '>=', 1], ['pop', '>=', 330]], max: 16 }, { when: [['adv.skyways', '>=', 1], ['pop', '>=', 350]], max: 18 }, { when: [['adv.orbitals', '>=', 1], ['pop', '>=', 350]], max: 20 }] },
  hazards: { rainWear: 0.06, stormHit: 0.12, stormDamage: 0.12, levelExposure: 0.2 },
};
