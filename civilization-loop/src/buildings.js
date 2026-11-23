// Building definitions: a building is a logical identity (type) plus the era it was built in; the art draws a different
// architectural family for every era (docs/ART_DIRECTION.md §5). Footprints are in tiles; `work` is builder-months to complete;
// costs are paid as construction progresses. Per-era arrays are indexed by the era of construction (0..6).
//   size: 'free' (placed by terrain), 'lot' (2x2 city lot), 'block' (a whole 4x4 city block), 'field' (3x3 farmland)
export const BT = {
  shelter:  { name: 'Shelter',  w: 2, d: 2, size: 'free', cap: 6, cost: { wood: 10, stone: 0 },  work: 4,  dwelling: true, minEra: 0 },
  house:    { name: 'House',    w: 2, d: 2, size: 'lot', cap: 5, capE: [5, 5, 7, 9, 12, 14, 16], cost: { wood: 14, stone: 3 },  work: 6,  dwelling: true, minEra: 0 },
  farm:     { name: 'Farm',     w: 3, d: 3, size: 'field', cap: 0, cost: { wood: 6,  stone: 0 },  work: 4, minEra: 0 },
  storage:  { name: 'Storage',  w: 2, d: 2, size: 'lot', cap: 0, cost: { wood: 22, stone: 6 },  work: 6, minEra: 0 },
  well:     { name: 'Well',     w: 2, d: 2, size: 'lot', cap: 0, cost: { wood: 3,  stone: 10 }, work: 4, minEra: 0, maxEra: 2 },
  workshop: { name: 'Workshop', w: 2, d: 2, size: 'lot', cap: 0, cost: { wood: 26, stone: 10 }, work: 8, minEra: 0, maxEra: 2 },
  market:   { name: 'Market',   w: 2, d: 2, size: 'lot', cap: 0, cost: { wood: 24, stone: 14 }, work: 8, minEra: 2 },
  academy:  { name: 'Academy',  w: 2, d: 2, size: 'lot', cap: 0, cost: { wood: 20, stone: 26 }, work: 10, minEra: 2 },
  temple:   { name: 'Temple',   w: 4, d: 4, size: 'block', cap: 0, cost: { wood: 50, stone: 90 }, work: 30, minEra: 2, landmark: true },
  apartment:{ name: 'Apartment', w: 2, d: 2, size: 'lot', cap: 0, capE: [0, 0, 0, 24, 48, 120, 260], cost: { wood: 18, stone: 60 }, work: 14, dwelling: true, minEra: 3 },
  factory:  { name: 'Factory',  w: 4, d: 4, size: 'block', cap: 0, cost: { wood: 30, stone: 120 }, work: 26, minEra: 3 },
  station:  { name: 'Station',  w: 4, d: 4, size: 'block', cap: 0, cost: { wood: 30, stone: 100 }, work: 24, minEra: 3 },
  office:   { name: 'Office',   w: 2, d: 2, size: 'lot', cap: 0, cost: { wood: 6, stone: 120 }, work: 18, minEra: 4 },
  tower:    { name: 'Tower',    w: 4, d: 4, size: 'block', cap: 0, capE: [0, 0, 0, 0, 0, 600, 1500], cost: { wood: 0, stone: 900 }, work: 70, dwelling: true, minEra: 5 },
  landmark: { name: 'Landmark', w: 4, d: 4, size: 'block', cap: 0, cost: { wood: 0, stone: 1400 }, work: 90, minEra: 4, landmark: true },
  park:     { name: 'Park',     w: 2, d: 2, size: 'lot', cap: 0, cost: { wood: 2, stone: 4 }, work: 3, minEra: 3 },
  port:     { name: 'Skyport',  w: 4, d: 4, size: 'block', cap: 0, cost: { wood: 0, stone: 1200 }, work: 60, minEra: 6 },
};
export const TYPES = Object.keys(BT);

// What a building of a given type is called in the era it was built (inspection text, chronicle).
export const NAMES = {
  shelter: ['hide tent', 'lean-to', 'shed', 'shack', 'shack', 'kiosk', 'pod'],
  house: ['hut', 'stilt house', 'tiled courtyard house', 'brick row house', 'concrete tube house', 'townhouse', 'capsule house'],
  farm: ['gathering patch', 'rice paddy', 'terraced field', 'estate farm', 'mechanised farm', 'agri-park', 'hydroponic field'],
  storage: ['cache', 'granary on stilts', 'storehouse', 'brick warehouse', 'depot', 'logistics hub', 'automated vault'],
  well: ['spring', 'village well', 'stone well', 'water tower', 'water tower', 'water tower', 'water tower'],
  workshop: ['knapping site', 'workshop', 'forge', 'machine shop', 'workshop', 'workshop', 'workshop'],
  market: ['', '', 'market hall', 'arcade', 'shopping street', 'shopping mall', 'neon bazaar'],
  academy: ['', '', 'academy', 'school', 'university', 'research campus', 'AI institute'],
  temple: ['', '', 'pagoda temple', 'pagoda temple', 'pagoda temple', 'pagoda temple', 'pagoda temple'],
  apartment: ['', '', '', 'tenement', 'apartment block', 'residential high-rise', 'arcology stack'],
  factory: ['', '', '', 'steam factory', 'assembly plant', 'tech plant', 'fusion foundry'],
  station: ['', '', '', 'railway station', 'railway station', 'metro interchange', 'maglev terminal'],
  office: ['', '', '', '', 'office building', 'glass skyscraper', 'neon skyscraper'],
  tower: ['', '', '', '', '', 'skyscraper', 'megatower'],
  landmark: ['', '', '', '', 'television tower', 'sky tower', 'mega spire'],
  park: ['', '', '', 'public garden', 'city park', 'city park', 'bio-dome park'],
  port: ['', '', '', '', '', '', 'skyport'],
};
export const nameOf = b => (NAMES[b.type] && NAMES[b.type][b.era || 0]) || BT[b.type].name.toLowerCase();
export const capOf = b => { const d = BT[b.type]; return d.capE ? d.capE[b.era || 0] : d.cap; };
// construction cost and work scale with the era (taller, more complex buildings)
export const COST_MUL = [1, 1, 1.4, 1.9, 2.4, 3, 3.6];
export const WORK_MUL = [1, 1, 1.3, 1.5, 1.6, 1.8, 2];
export const costOf = (type, era) => { const c = BT[type].cost, m = COST_MUL[era || 0]; return { wood: c.wood * (era >= 4 ? 0.4 : 1) * m, stone: c.stone * m }; };
export const workOf = (type, era) => BT[type].work * WORK_MUL[era || 0];
