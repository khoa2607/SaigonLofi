// Civilization Simulation layer (what happens). DOM-free: runs in Node for tests. One step = one month.
// Everything that happens is written into the persistent world arrays (world.js), so history is never reset.
// The settlement economy (people, food, timber, stone, construction, decay, disasters, collapse, newcomers) is the prototype's;
// on top of it: knowledge and seven civilization eras entered by conditions, a land-use plan (plan.js) that places buildings in
// districts, redevelopment of old buildings, transport infrastructure (roads, bridges, railways, highway, airport) and trade.
import { rng, hash2, clamp } from './rng.js';
import { createWorld, forestSum, N, G, idx, inb } from './world.js';
import { BT, TYPES, capOf, costOf, workOf, nameOf } from './buildings.js';
import { makePlan, planParams, legacyParams, MORPH_NAME, Z, ZNAME } from './plan.js';
import { ERAS, K_NEED, POP_NEED, POP_KEEP, FARM_MUL, TRADE, IMPORT, BUILDERS, LOG_CAP, QUARRY_CAP, HEAT_WOOD, FACTORY_OUT, SHOW_POP, SHOW_YEAR } from './eras.js';

export const STAGES = ['Foraging Camp', 'Hamlet', 'Village', 'Town', 'City', 'Metropolis', 'Megacity'];
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const seasonOf = m => Math.floor(m / 3);
export { ERAS };
const FARM_MULT = [0.3, 0.5, 0.8, 1.0, 1.1, 1.2, 1.7, 1.6, 1.2, 0.3, 0.1, 0.1];   // planting, growth, harvest, winter
const ROAD_LVL = [1, 2, 3, 4, 5, 6, 7];                                             // street surface laid in each era
const DURABLE = [1, 0.9, 0.6, 0.45, 0.35, 0.3, 0.25];                               // decay speed by era of construction
const CAVE_CAP = 14;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function createSim(seed = 1) {
  const world = createWorld(seed);
  const S = {
    v: 2, seed, R: rng((seed * 2654435761) ^ 0x9e3779b9), world, t: 0, year: 1, month: 0,
    pop: 10, res: { food: 36, wood: 30, stone: 8 }, cap: { food: 80, wood: 80, stone: 80 },
    buildings: [], log: [], stage: 0, stageDown: 0, stability: 0.7,
    game: 0, gameCap: 1, droughtLeft: 0, boomLeft: 0, foodStress: 0, cutAcc: 0, stoneAcc: 0,
    lastPlague: -999, lastFlood: -999, lastFire: -999, lastDrought: -999, lastCrisis: -999,
    gapLeft: 0, civ: { n: 1, start: 1, end: null, peak: 10, status: 'living', maxEra: 0 }, civs: [],
    unlocked: { farming: false, storage: false, workshop: false, well: false },
    alloc: { farm: 0, gather: 0, wood: 0, stone: 0, build: 0, maint: 0, idle: 0, salvage: 0 },
    sat: { food: 1, water: 1, house: 1, cold: 1 }, flow: { born: 0, died: 0, left: 0, came: 0 },
    center: { x: world.cave.x + 0.5, y: world.cave.y + 3 }, forest0: forestSum(world), forest: 1,
    cutSite: null, quarrySite: null, salvageSite: null, hist: [], stats: { cut: 0, quarried: 0, floods: 0, fires: 0, droughts: 0, plagues: 0, starved: 0, salvaged: 0, collapsed: 0, demolished: 0, crises: 0 },
    last: { kind: '', t: -999 },
    era: 0, K: 0, eraUp: 0, eraDown: 0, eras: [{ era: 0, year: 1, civ: 1 }], imports: 0, trade: 0, pollution: 0, strain: 0, factories: 0,
    infra: { rail: 0, hwy: 0, apt: 0, elevated: 0, dock: 0 }, showcase: false, milestones: [], ledger: [],
  };
  S.civ.plan = legacyParams(world);   // the founding civilization keeps the original layout; later generations plan their own (planParams)
  attachPlan(S);
  S.civ.drive = +(0.55 + S.R() * 0.95).toFixed(3);   // this people's appetite for invention (varies by civilization)
  S.civ.name = civName(seed, 1);
  S.game = S.gameCap = gameCapacity(S); S.capHousing = 6 + CAVE_CAP;
  const site = findSite(S, 'shelter');
  addBuilding(S, 'shelter', site.x, site.y, true);
  logEv(S, 'start', 'A band of ten hunters and gatherers shelters in a cave above the river.');
  recordHist(S);
  return S;
}
const ORIG = new Map();   // the original terrain per seed (read-only: plans are made on it, never on the modified world)
const originalWorld = seed => { let w = ORIG.get(seed); if (!w) { w = createWorld(seed); ORIG.set(seed, w); } return w; };
export function planOf(seed, gen) { let prev = null, p = null; for (let g = 1; g <= gen; g++) { p = planParams(originalWorld(seed), seed, g, prev); prev = p; } return p; }   // the plan of generation `gen` in a world where every earlier generation also lived
function attachPlan(S) {
  if (!S.civ.plan) S.civ.plan = legacyParams(originalWorld(S.seed));
  const P = makePlan(originalWorld(S.seed), S.civ.plan);
  P.streetList = []; for (let t = 0; t < N * N; t++) if (P.street[t]) P.streetList.push(t);
  P.dockList = []; for (let t = 0; t < N * N; t++) if (P.dockC[t]) P.dockList.push(t);
  P.jettyList = P.dockList.slice().sort((a, b) => (a % N) - (b % N));                                    // nearest the river mouth first
  P.dockList.sort((a, b) => Math.abs(a % N - (P.xR + 3)) - Math.abs(b % N - (P.xR + 3)));               // from the railway's end outwards
  P.streetList.sort((a, b) => dist(a % N, (a / N) | 0, P.core.x, P.core.y) - dist(b % N, (b / N) | 0, P.core.x, P.core.y));
  Object.defineProperty(S, 'P', { value: P, enumerable: false, writable: true, configurable: true });
  Object.defineProperty(S, '_c', { value: null, enumerable: false, writable: true, configurable: true });
}

// A name for each people, from the world seed and the civilization's number (a pure hash: it does not touch the simulation's RNG).
const SYL_A = ['Va', 'Ka', 'Lo', 'Mi', 'Te', 'Su', 'Ha', 'No', 'Ri', 'Da', 'Phu', 'An', 'Tha', 'Ke', 'Yo', 'Bao', 'Lin', 'Ora', 'Se', 'Ma'];
const SYL_B = ['ren', 'thi', 'lan', 'mor', 'ka', 'vi', 'sen', 'dar', 'nu', 'ri', 'shan', 'el', 'ko', 'tai', 'ma', 'rin'];
const SYL_C = ['', '', 'i', 'a', 'esh', 'ori', 'an', 'u'];
export function civName(seed, n) { const p = (k, A) => A[Math.floor(hash2(seed * 31 + n * 7, k, 977) * A.length)]; return p(1, SYL_A) + p(2, SYL_B) + p(3, SYL_C); }

// ------------------------------------------------------------------ helpers
// The activity ledger: a compact record of OBSERVABLE happenings (a building started or finished, a harvest, a road laid, a migration,
// a festival, an era, nature reclaiming the land). The chronicle is for history; the ledger is for pacing: tests and the developer
// diagnostics measure how long the world goes without anything happening. Never read by the simulation itself.
export function note(S, kind) { const L = S.ledger || (S.ledger = []), C = S.evCount || (S.evCount = {}); L.push({ t: S.t, kind }); if (L.length > 1200) L.shift(); C[kind] = (C[kind] || 0) + 1; S.lastEvent = { kind, t: S.t }; }
export function logEv(S, kind, text) { S.log.push({ year: S.year, month: S.month, kind, text }); if (S.log.length > 600) S.log.shift(); S.last = { kind, t: S.t }; }
const changed = S => { S._c = null; };
function lists(S) {
  if (S._c && S._c.n === S.buildings.length) return S._c;
  const live = [], byType = {}; for (const b of S.buildings) if (b.done && !b.ruined && !b.razing) { live.push(b); (byType[b.type] || (byType[b.type] = [])).push(b); }
  S._c = { n: S.buildings.length, live, byType }; return S._c;
}
const active = (S, type) => type ? (lists(S).byType[type] || []) : lists(S).live;
const working = (S, type) => active(S, type).filter(b => !b.abandoned);
const projectsOf = S => S.buildings.filter(b => !b.done && !b.ruined);
export const forestCover = S => S.forest0 ? clamp(forestSum(S.world) / S.forest0, 0, 1.2) : 0;
const zoneAt = (S, x, y) => S.P.zone[idx(x, y)];

function gameCapacity(S) {
  const W = S.world; let f = 0;
  for (let y = Math.max(0, Math.round(S.center.y) - 12); y < Math.min(N, Math.round(S.center.y) + 13); y++) for (let x = Math.max(0, Math.round(S.center.x) - 12); x < Math.min(N, Math.round(S.center.x) + 13); x++) { const t = idx(x, y); if (W.tree[t] > 0) f++; else if (W.ground[t] === G.MOUNT && W.height[t] < 15) f += 0.9; }   // the wooded lower slopes of the range are hunting ground too
  return 14 + 0.45 * f;
}

export function addBuilding(S, type, x, y, done, opt = {}) {
  const W = S.world, d = BT[type];
  const b = { id: S.buildings.length, type, x, y, w: d.w, d: d.d, progress: done ? 1 : 0, done: !!done, cond: 1, built: done ? S.year : null, started: S.year,
    era: S.era, skin: S.era, abandoned: false, empty: 0, occ: 0, fallow: false, idle: 0, ruined: false, ruinedYear: null, reuse: 0, civ: S.civ.n, yield: 0,
    v: Math.floor(hash2(x * 7 + type.length, y * 13, S.seed + S.buildings.length) * 1000) };
  if (opt.waiting) b.waiting = true; else stamp(S, b);
  S.buildings.push(b); changed(S); if (!done && !opt.waiting) note(S, 'started'); return b;
}
function stamp(S, b) {
  const W = S.world; let ruinTiles = 0; b.waiting = false;
  for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) {
    const t = idx(b.x + i, b.y + j);
    W.bld[t] = b.id; W.lastBld[t] = b.id;
    if (W.tree[t] > 0) { S.res.wood += W.tree[t] * 1.5; W.tree[t] = 0; W.clearedYear[t] = S.year; }
    if (W.ruin[t]) { ruinTiles += W.ruin[t] === 2 ? 1 : 0.6; W.ruin[t] = 0; W.ruinWood[t] = W.ruinStone[t] = 0; }
    if (b.type === 'farm') { W.farmed[t] = 1; W.farmedYear[t] = S.year; } else if (BT[b.type].size !== 'free' && W.road[t] === 1) W.road[t] = 0;   // a footpath across the lot
  }
  b.reuse = ruinTiles / (b.w * b.d); W.ver++;
}
function clearOf(S, b) { const W = S.world; for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) { const k = W.bld[idx(b.x + i, b.y + j)]; if (k >= 0 && k !== b.id) return false; } return true; }

// ---- where things may stand
const templeKept = (S, t, type) => S.P.tmask && S.P.tmask[t] && type !== 'temple' && S.era <= 2 && !S.buildings.some(b => b.type === 'temple' && !b.ruined);   // the temple block waits for its temple
const tileFree = (S, t, type) => { const W = S.world; return W.ground[t] === G.GRASS && W.bld[t] < 0 && !W.apt[t] && (type === 'farm' ? !W.road[t] && !W.ruin[t] : true) && !templeKept(S, t, type); };
export function canPlace(S, x, y, w, d, type) {
  const W = S.world, P = S.P;
  if (x < 1 || y < 1 || x + w > N - 1 || y + d > N - 1) return false;
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const t = idx(x + i, y + j);
    if (!tileFree(S, t, type) || P.reserved[t] || W.rail[t] || W.hwy[t]) return false;
    if (type !== 'farm' && W.tree[t] > 1) return false;                                  // fields may be cleared out of the forest (see siteScore)
    if (type === 'farm' && P.zone[t] !== Z.AGRI && P.zone[t] !== Z.AIR) return false;
  }
  return true;
}
// zone preferences (bonus per district) for each building type once the town is a real city (era >= 3); earlier they only nudge
const ZP = {
  shelter: {}, house: { [Z.RES]: 6, [Z.COM]: 2, [Z.DOWN]: 2, [Z.IND]: -9 }, apartment: { [Z.RES]: 6, [Z.DOWN]: 4, [Z.COM]: 4, [Z.IND]: -9 },
  storage: { [Z.IND]: 7, [Z.COM]: 2, [Z.RES]: -2, [Z.DOWN]: -4 }, well: { [Z.DOWN]: 3, [Z.RES]: 2, [Z.COM]: 2 }, workshop: { [Z.IND]: 5, [Z.COM]: 3, [Z.DOWN]: 1 },
  market: { [Z.COM]: 9, [Z.DOWN]: 7, [Z.RES]: 1, [Z.IND]: -6 }, academy: { [Z.DOWN]: 6, [Z.COM]: 4, [Z.RES]: 3, [Z.IND]: -8 }, office: { [Z.DOWN]: 10, [Z.COM]: 7, [Z.RES]: -6, [Z.IND]: -20 },
  park: { [Z.PARK]: 30, [Z.RES]: -10, [Z.DOWN]: -10, [Z.COM]: -10, [Z.IND]: -20 },
  temple: { [Z.DOWN]: 10, [Z.COM]: 4, [Z.IND]: -30 }, factory: { [Z.IND]: 30, [Z.RES]: -40, [Z.COM]: -40, [Z.DOWN]: -60 }, station: { [Z.TRANS]: 60 },
  tower: { [Z.DOWN]: 30, [Z.COM]: 12, [Z.RES]: -20, [Z.IND]: -60 }, landmark: { [Z.DOWN]: 30, [Z.COM]: 6, [Z.IND]: -60, [Z.RES]: -30 }, port: { [Z.COM]: 14, [Z.DOWN]: 10, [Z.IND]: 8, [Z.RES]: -10 },
};
const FORBID = (type, z) => (z === Z.AGRI && !['farm', 'house', 'storage', 'well', 'shelter'].includes(type)) || (z === Z.TRANS && type !== 'station') || (z === Z.PARK && type !== 'park') || (type === 'station' && z !== Z.TRANS) || (type === 'park' && z !== Z.PARK) || (type === 'factory' && z !== Z.IND && z !== Z.WILD)
  || ((type === 'tower' || type === 'landmark') && z !== Z.DOWN && z !== Z.COM) || (type === 'office' && (z === Z.RES || z === Z.IND));   // the skyline belongs to downtown
function lotScore(S, type, x, y, w, d, z) {
  const P = S.P, W = S.world, cx = x + w / 2, cy = y + d / 2, dc = dist(cx, cy, P.core.x + 0.5, P.core.y + 0.5), late = S.era >= 3, zp = (ZP[type] || {})[z] || 0;
  let s = hash2(x, y, S.seed) * 0.8 - dc * (late ? 0.32 : 1) + zp * (late ? 1 : 0.25);
  let ruin = 0, flood = 0; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const t = idx(x + i, y + j); ruin += W.ruin[t] ? 1 : 0; flood += W.flood[t]; }
  return s + ruin / (w * d) * 3 - flood / (w * d) * (S.era >= 3 ? 1 : 6);
}
function waitingMask(S) {   // land promised to buildings waiting for old ones to be pulled down
  const m = new Uint8Array(N * N); for (const b of S.buildings) if (b.waiting && !b.ruined) for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) m[idx(b.x + i, b.y + j)] = 1; return m;
}
export function findSite(S, type) {
  const bt = BT[type], W = S.world, P = S.P, wm = waitingMask(S);
  if (bt.size === 'lot' || bt.size === 'block') {
    let best = null, bs = -1e9;
    if (bt.size === 'lot') for (const L of P.lots) {
      const z = zoneAt(S, L.x, L.y); if (FORBID(type, z)) continue;
      let ok = true; for (let j = 0; j < 2 && ok; j++) for (let i = 0; i < 2; i++) if (!tileFree(S, idx(L.x + i, L.y + j), type) || wm[idx(L.x + i, L.y + j)]) { ok = false; break; }
      if (!ok) continue; const s = lotScore(S, type, L.x, L.y, 2, 2, z); if (s > bs) { bs = s; best = { x: L.x, y: L.y }; }
    } else for (const B of P.blocks) {
      if (!B.full || FORBID(type, B.zone)) continue;
      let ok = true; for (let j = 0; j < 4 && ok; j++) for (let i = 0; i < 4; i++) if (!tileFree(S, idx(B.x + i, B.y + j), type) || wm[idx(B.x + i, B.y + j)]) { ok = false; break; }
      if (!ok) continue; const s = lotScore(S, type, B.x, B.y, 4, 4, B.zone) + (type === 'temple' && B === P.templeBlock ? 60 : 0); if (s > bs) { bs = s; best = { x: B.x, y: B.y }; }
    }
    return best && bs > -40 ? best : null;
  }
  // 'free' (shelters) and 'field' (farms): scan the land around the settlement
  const R = bt.size === 'field' ? 26 : Math.min(24, 5 + Math.sqrt(S.pop) * 1.4 + S.buildings.length * 0.12);
  let best = null, bs = -1e9;
  for (let pass = 0; pass < 2 && !best; pass++) {
    const r = pass ? 30 : R;
    for (let y = Math.floor(S.center.y - r); y <= S.center.y + r; y++) for (let x = Math.floor(S.center.x - r); x <= S.center.x + r; x++) {
      if (!inb(x, y) || !canPlace(S, x, y, bt.w, bt.d, type) || wm[idx(x, y)] || wm[idx(x + bt.w - 1, y + bt.d - 1)]) continue;
      const s = siteScore(S, type, x, y); if (s > bs) { bs = s; best = { x, y }; }
    }
  }
  return best;
}
function siteScore(S, type, x, y) {
  const W = S.world, bt = BT[type], n = bt.w * bt.d; let fert = 0, flood = 0, road = 0, ruin = 0, wd = 99, farmed = 0, lot = 0, trees = 0;
  for (let j = 0; j < bt.d; j++) for (let i = 0; i < bt.w; i++) { const t = idx(x + i, y + j); fert += W.fert[t] * W.soil[t]; flood += W.flood[t]; road += W.road[t] ? 1 : 0; ruin += W.ruin[t] ? 1 : 0; wd = Math.min(wd, W.waterDist[t]); farmed += W.farmed[t] ? 1 : 0; lot += S.P.lotOf[t] >= 0 ? 1 : 0; trees += W.tree[t]; }
  fert /= n; flood /= n; road /= n; ruin /= n; farmed /= n; lot /= n; trees /= n;
  const dc = dist(x + bt.w / 2, y + bt.d / 2, S.center.x, S.center.y);
  let s = hash2(x, y, S.seed) * 0.8;
  const fa = S.P.farmAnchor;
  if (type === 'farm') s += (fa ? -dc * 0.12 - dist(x + 1.5, y + 1.5, fa.x, fa.y) * 0.3 + (hash2(x >> 2, y >> 2, S.civ.n * 31 + 5) - 0.5) * 3 : -dc * 0.35) + fert * 14 + (wd <= 4 ? 2 : 0) + farmed * 1.5 - trees * 5;   // open land first; forest is cleared only when needed
  else { s += -dc + road * 3 + ruin * 3 - flood * 6 - lot * 1.5; if (bt.dwelling) s += (wd <= 5 ? 2 : 0) - (wd <= 1 ? 3 : 0); }
  if (type !== 'farm') { let adj = 0; for (let j = -1; j <= bt.d; j++) for (let i = -1; i <= bt.w; i++) { if (i >= 0 && j >= 0 && i < bt.w && j < bt.d) continue; if (inb(x + i, y + j) && W.bld[idx(x + i, y + j)] >= 0) adj++; } s -= adj * 0.35; }   // leave lanes between shelters
  return s;
}
// When no free land is left in the right district, old buildings are pulled down to make room (urban renewal).
function findRedevelop(S, type) {
  const bt = BT[type], W = S.world, P = S.P, era = S.era, wm = waitingMask(S); let best = null, bs = -1e9;
  const victimsOf = (x, y, w, d) => { const v = new Set(); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const t = idx(x + i, y + j); if (W.ground[t] !== G.GRASS || wm[t]) return null; const k = W.bld[t]; if (k < 0) continue; const o = S.buildings[k]; if (!o.done || o.razing || BT[o.type].landmark || o.type === 'farm' || o.era >= era || (o.era === era - 1 && era < 5 && o.type !== 'shelter' && o.type !== 'house')) return null; v.add(o); } return [...v]; };
  const consider = (x, y, w, d, z) => { if (FORBID(type, z)) return; const v = victimsOf(x, y, w, d); if (!v) return; for (const o of v) if (o.x < x || o.y < y || o.x + o.w > x + w || o.y + o.d > y + d) return;
    const s = lotScore(S, type, x, y, w, d, z) - v.reduce((a, o) => a + capOf(o) * 0.02 + (era - o.era < 2 ? 3 : 0), 0); if (s > bs) { bs = s; best = { x, y, victims: v }; } };
  if (bt.size === 'lot') for (const L of P.lots) consider(L.x, L.y, 2, 2, zoneAt(S, L.x, L.y));
  else if (bt.size === 'block') for (const B of P.blocks) if (B.full) consider(B.x, B.y, 4, 4, B.zone);
  return best && bs > -40 ? best : null;
}
function place(S, type, instant) {
  const site = findSite(S, type);
  if (site) return addBuilding(S, type, site.x, site.y, instant);
  if (S.era >= 2 && BT[type].size !== 'free' && BT[type].size !== 'field') {
    const r = findRedevelop(S, type); if (!r) return null;
    if (instant) { for (const o of r.victims) removeBuilding(S, o); return addBuilding(S, type, r.x, r.y, true); }
    for (const o of r.victims) o.razing = 0.0001; changed(S);
    const b = addBuilding(S, type, r.x, r.y, false, { waiting: true });
    if (r.victims.length && hash2(S.t, b.id) < 0.5) logEv(S, 'renew', `An old ${nameOf(r.victims[0])} is pulled down to make way for a ${nameOf(b)}.`);
    return b;
  }
  return null;
}
function removeBuilding(S, b) {
  const W = S.world; b.ruined = true; b.gone = true; b.goneYear = S.year; b.razing = 0; S.stats.demolished++;
  for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) { const t = idx(b.x + i, b.y + j); if (W.bld[t] === b.id) W.bld[t] = -1; if (b.type === 'farm') W.farmed[t] = 2; }
  changed(S); W.ver++;
}

// ------------------------------------------------------------------ the monthly step
export function step(S) {
  S.t++; S.month = S.t % 12; S.year = Math.floor(S.t / 12) + 1;
  S.flow = { born: 0, died: 0, left: 0, came: 0 };
  if (S.civ.status === 'living') economy(S);
  decay(S);
  S.game = clamp(S.game + (S.gameCap - S.game) * 0.03, 0, S.gameCap * 1.2);
  if (S.droughtLeft > 0) S.droughtLeft--; if (S.boomLeft > 0) S.boomLeft--;
  events(S);
  if (S.civ.status === 'living' && S.month === 8 && S.era <= 5 && S.buildings.some(b => b.type === 'farm' && b.done && !b.ruined && !b.abandoned)) note(S, 'harvest');
  if (S.month === 0) { annual(S); festival(S); }
  // a remnant too small to survive (a handful of people, no food) does not linger for centuries: after three years the survivors scatter
  if (S.civ.status === 'living') { S.remnant = S.pop < 5 ? (S.remnant || 0) + 1 : 0; if (S.remnant >= 36 && S.pop > 0.5) { logEv(S, 'end', 'The last few survivors give up and scatter into the hills.'); S.pop = 0; } S.remnant = S.pop > 0.5 ? S.remnant : 0; }
  if (S.civ.status === 'living' && S.pop <= 0.5) endCivilization(S);
  else if (S.civ.status === 'gap') { S.gapLeft--; if (S.gapLeft <= 0) newcomers(S); }
  if (S.pop > S.civ.peak) S.civ.peak = S.pop;
  if (S.month === 0) recordHist(S);
  S.world.ver++;
}
export function runMonths(S, n) { for (let i = 0; i < n; i++) step(S); return S; }
export function runYears(S, y) { return runMonths(S, y * 12); }

function economy(S) {
  const W = S.world, m = S.month, season = seasonOf(m), pop = S.pop, era = S.era;
  // ---- housing and occupancy (people fill the homes nearest the centre first; the cave shelters the first band)
  const dw = active(S).filter(b => BT[b.type].dwelling && (b.era || 0) <= Math.max(2, era + 1)).sort((a, b) => dist(a.x, a.y, S.center.x, S.center.y) - dist(b.x, b.y, S.center.x, S.center.y) || a.id - b.id);
  const cave = era <= 1 && S.civ.n === 1 ? CAVE_CAP : era <= 1 ? CAVE_CAP * 0.5 : 0;
  let capH = cave, left = Math.max(0, pop - cave), selfWatered = Math.min(pop, cave);
  for (const b of dw) {
    const c = capOf(b) * (b.cond < 0.3 ? 0.6 : 1); capH += c; b.occ = Math.min(c, left); left -= b.occ;
    if (b.occ > 0) { b.empty = 0; b.abandoned = false; if (W.waterDist[idx(b.x, b.y)] <= 5) selfWatered += b.occ; } else { b.empty++; if (b.empty >= (era >= 3 ? 30 : 6) && (era < 3 || pop < S.civ.peak * 0.6)) b.abandoned = true; }   // vacancy is normal in a healthy city
  }
  const nWells = working(S, 'well').length;
  S.capHousing = capH;
  S.sat.house = pop > 0 ? clamp(capH / pop, 0, 1) : 1;
  S.sat.water = pop > 0 ? (era >= 3 ? 1 : clamp((selfWatered + nWells * 25) / pop, 0, 1)) : 1;   // from the industrial era: water mains
  // ---- trade: once there is transport, food and materials can be imported
  const stations = working(S, 'station').length, tf = clamp(S.stability * 1.4, 0, 1);
  const importCap = era < 2 ? 0 : (TRADE[era] + (stations ? S.infra.rail * IMPORT.rail : 0) + stations * IMPORT.station + S.infra.hwy * IMPORT.hwy + S.infra.apt * IMPORT.apt + working(S, 'port').length * IMPORT.port + (S.infra.dock || 0) * IMPORT.dock) * tf * (1 - S.strain * 0.5);
  S.trade = tf; S.importCap = importCap;
  // ---- who works where
  allocate(S, importCap);
  const A = S.alloc, nW = working(S, 'workshop').length, tool = 1 + 0.15 * Math.min(3, nW + (era >= 3 ? 3 : 0));
  const dr = S.droughtLeft > 0 ? (era >= 4 ? 0.8 : 0.45) : 1, boom = S.boomLeft > 0 ? 1.3 : 1;
  // ---- production
  const farms = active(S, 'farm').filter(b => !b.abandoned);
  let farmFood = 0; const farmers = farms.filter(b => !b.fallow);
  for (const f of farms) {
    let fs = 0; const tiles = []; for (let j = 0; j < f.d; j++) for (let i = 0; i < f.w; i++) tiles.push(idx(f.x + i, f.y + j));
    for (const t of tiles) fs += W.fert[t] * W.soil[t]; fs /= tiles.length;
    if (f.fallow) { for (const t of tiles) W.soil[t] = Math.min(1, W.soil[t] + 0.0035); if (fs > 0.78 * 0.9 || tiles.every(t => W.soil[t] > 0.8)) f.fallow = false; f.yield = 0; continue; }
    const per = A.farm / Math.max(1, farmers.length), eff = Math.min(1, per / 3);
    f.yield = 7.0 * fs * FARM_MULT[m] * eff * tool * dr * boom * FARM_MUL[era]; farmFood += f.yield;
    if (eff > 0) for (const t of tiles) { W.soil[t] = Math.max(0.2, W.soil[t] - 0.0022 * eff / (era >= 3 ? 2 : 1)); W.farmed[t] = 1; W.farmedYear[t] = S.year; }
    if (S.stage >= 1 && tiles.every(t => W.soil[t] < 0.5)) f.fallow = true;   // rotation: rest worn-out fields
  }
  for (const f of active(S, 'farm')) { if (f.abandoned || f.fallow) continue; f.idle = (A.farm / Math.max(1, farmers.length)) < 0.5 ? f.idle + 1 : 0; if (f.idle >= 18) f.abandoned = true; }
  S.gameCap = gameCapacity(S); const gf = S.gameCap > 0 ? S.game / S.gameCap : 0;
  const fishing = W.waterDist[idx(clamp(Math.round(S.center.x), 0, N - 1), clamp(Math.round(S.center.y), 0, N - 1))] <= 8 ? 0.35 : 0;
  const take = A.gather * 0.4 * gf; S.game = Math.max(0, S.game - take);
  const wildFood = A.gather * (fishing + 0.9 * gf);
  const imports = era >= 2 ? clamp(pop * 0.5 * 1.08 - farmFood - wildFood - Math.max(0, S.res.food - pop * 1.5) * 0.25, 0, importCap) : 0;
  S.imports = imports; S.res.food += farmFood + wildFood + imports;
  // logging (trees are really removed: forests stay depleted)
  const woodOut = A.wood * 3.2 * tool; S.cutAcc += woodOut / 6; let cut = 0;
  while (S.cutAcc >= 1) { const t = nearestTile(S, t2 => W.tree[t2] > 0 && W.bld[t2] < 0, 0.8); if (t < 0) { S.cutAcc = 0; S.res.wood += Math.min(3, A.wood * 0.7); break; } cut++; S.cutAcc--; W.tree[t]--; if (W.tree[t] === 0) W.clearedYear[t] = S.year; S.cutSite = { x: t % N, y: Math.floor(t / N) }; S.stats.cut++; }
  S.res.wood += cut * 6;
  // quarrying (stone is finite)
  S.stoneAcc += A.stone * 2.2 * tool; let q = Math.floor(S.stoneAcc); S.stoneAcc -= q;
  while (q > 0) { const t = nearestTile(S, t2 => W.ground[t2] === G.ROCK && W.stone[t2] > 0 && !W.road[t2], 0.3); if (t < 0) { S.stoneAcc = 0; break; } const k = Math.min(q, W.stone[t]); W.stone[t] -= k; q -= k; S.res.stone += k; S.stats.quarried += k; S.quarrySite = { x: t % N, y: Math.floor(t / N) }; if (W.stone[t] === 0) W.quarried[t] = 1; }
  // industry: factories turn labour and imported ore into building materials
  const fac = working(S, 'factory'); S.factories = fac.length;
  if (fac.length) { const staff = clamp(A.idle / (fac.length * 25), 0.2, 1); S.res.stone += fac.length * FACTORY_OUT[era] * staff * tf; S.res.wood += fac.length * FACTORY_OUT[era] * 0.25 * staff * tf; }
  if (era >= 3) { S.res.stone += importCap * 0.08; S.res.wood += importCap * 0.04; }   // freight: materials arrive with the food
  // salvage from ruins (inheritance): old stone and timber are reused
  if (A.salvage > 0) {
    const t = nearestTile(S, t2 => W.ruin[t2] === 1 && (W.ruinWood[t2] > 0 || W.ruinStone[t2] > 0), 0.5);
    if (t >= 0) { const sw = S.res.stone < 14 ? 'stone' : 'wood'; let got = 0;
      for (const k of [sw, sw === 'stone' ? 'wood' : 'stone']) { const arr = k === 'stone' ? W.ruinStone : W.ruinWood, g = Math.min(arr[t], 5 * A.salvage); arr[t] -= g; S.res[k] += g; got += g; if (got > 0) break; }
      S.stats.salvaged += got; S.salvageSite = { x: t % N, y: Math.floor(t / N) };
      if (W.ruinWood[t] <= 0.01 && W.ruinStone[t] <= 0.01) { W.ruin[t] = 2; if (S.stats.salvaged > 0 && hash2(t, S.year) < 0.2) logEv(S, 'salvage', 'Settlers strip the stone and timber from the old ruins to build anew.'); } }
  }
  // ---- consumption and storage
  const winter = season === 3, heat = winter && HEAT_WOOD[era] ? pop * 0.07 : 0;
  const eat = Math.min(S.res.food, pop * 0.5), foodSat = pop > 0 ? clamp(eat / (pop * 0.5), 0, 1) : 1;
  S.res.food -= eat; S.sat.food = foodSat;
  const heated = Math.min(S.res.wood, heat); S.res.wood -= heated; S.sat.cold = heat > 0 ? clamp(heated / heat, 0, 1) : 1;
  const st = working(S, 'storage').length, big = era >= 3 ? 1 : 0;
  S.cap = { food: 80 + 140 * st + big * pop * 3, wood: 80 + 160 * st + big * (pop * 1.5 + 300), stone: 80 + 200 * st + big * (pop * 4 + fac.length * 500 + 600) };
  S.res.food *= 1 - 0.025 * (1 - Math.min(0.85, st * 0.3 + big * 0.5));   // spoilage
  for (const k of ['food', 'wood', 'stone']) S.res[k] = clamp(S.res[k], 0, S.cap[k]);
  S.foodStress = foodSat < 0.95 ? S.foodStress + 1 : Math.max(0, S.foodStress - 1);
  // ---- construction, maintenance, roads and transport
  construct(S); maintain(S); paths(S); infrastructure(S);
  for (const k of ['food', 'wood', 'stone']) S.res[k] = Math.max(0, S.res[k]);   // (floating-point dust)
  // ---- people
  const crowd = capH > 0 ? pop / capH : 2, homeless = Math.max(0, pop - capH);
  let births = 0; if (foodSat > 0.85) births = pop * 0.0046 * (0.4 + S.stability) * clamp((capH * 1.05 - pop) / (capH * 0.1 + 2), 0, 1) * clamp(1 - Math.max(0, S.strain - 0.5) * 1.6, 0, 1);
  const med = 1 - Math.min(0.6, era * 0.1);
  let deaths = pop * 0.0022 * med + pop * 0.05 * Math.pow(1 - foodSat, 1.2) + (winter ? homeless * 0.02 * med + pop * 0.03 * (1 - S.sat.cold) : 0) + pop * 0.0004 * (1 + (1 - S.sat.water) * 5 + Math.max(0, crowd - 1) * 2);
  let leave = (S.stability < 0.35 ? pop * 0.01 * (0.35 - S.stability) / 0.35 : 0) + pop * 0.015 * Math.max(0, S.strain - 0.6) / 0.4;   // late strain: people start to leave for good
  if (foodSat < 0.5) S.stats.starved += pop * 0.05 * Math.pow(1 - foodSat, 1.2);
  let came = 0;
  if (S.stability > 0.65 && capH - pop >= 3 && S.stage >= 1 && S.R() < 0.012) { came = 2 + Math.floor(S.R() * 4); logEv(S, 'migrate', `${came} newcomers arrive and join the settlement.`); }
  if (era >= 3 && S.stability > 0.5 && foodSat > 0.97 && S.res.food > pop * 0.4 && capH - pop > 4) came += Math.min((capH - pop) * 0.03, pop * 0.012) * S.stability * (1 - S.strain);   // cities draw people from the countryside while there is food
  S.pop = Math.max(0, pop + births - deaths - leave + came); S.flow = { born: births, died: deaths, left: leave, came };
  // ---- stability follows conditions (and the strain of an old, polluted, overgrown civilization)
  S.pollution = fac.length * [0, 0, 0, 1, 0.7, 0.4, 0.25][era] / (1 + working(S, 'park').length * 0.25);
  const recent = Math.max(0, 1 - (S.t - Math.max(S.lastPlague, S.lastFlood, S.lastFire, S.lastDrought, S.lastCrisis)) / 120);
  const target = clamp(0.1 + 0.35 * foodSat + 0.2 * S.sat.water + 0.2 * S.sat.house + 0.1 * S.sat.cold + (S.stage >= 2 ? 0.08 : 0) - 0.25 * recent - Math.min(0.15, S.pollution * 0.03) - S.strain * 0.25, 0, 1);
  S.stability += (target - S.stability) * 0.15;
  // ---- knowledge: people, schools and workshops accumulate it; it opens the next era
  const schools = working(S, 'academy').length, mk = working(S, 'market').length;
  S.K += (S.civ.drive || 1) * 0.0035 * Math.pow(pop, 0.75) * (0.4 + S.stability) * foodSat * (1 + 0.25 * Math.min(3, nW) + 0.5 * Math.min(6, schools) + 0.08 * Math.min(10, mk) + 0.06 * Math.min(10, working(S, 'office').length));
  // ---- condition-driven progress
  unlocks(S); plan(S); renew(S); evaluateStage(S); evaluateEra(S);
}

// workers go where the settlement's needs are (later eras: machines replace loggers and quarrymen, most people work in services)
function allocate(S, importCap) {
  const pop = S.pop, era = S.era, W = Math.floor(pop * 0.65), A = { farm: 0, gather: 0, wood: 0, stone: 0, build: 0, maint: 0, idle: 0, salvage: 0 };
  const farms = active(S, 'farm').filter(b => !b.abandoned && !b.fallow), projects = projectsOf(S).filter(b => !b.waiting || clearOf(S, b));
  let w = W; const take = n => { const k = Math.max(0, Math.min(w, n)); w -= k; return k; };
  const gf = S.gameCap > 0 ? S.game / S.gameCap : 0, eff = 0.35 + 0.9 * gf, foodNeed = pop * 0.5;
  const farmExp = farms.reduce((a, f) => a + Math.max(f.yield, 0), 0) * 0.9;
  let gWant = Math.ceil(Math.max(0, foodNeed * (S.res.food < pop * 4 ? 1.35 : 0.6) - farmExp - importCap) / Math.max(0.2, eff)); if (era >= 3) gWant = Math.min(gWant, 20);
  const hungry = S.res.food < pop * 1.5, lWant = Math.min(LOG_CAP[era], S.res.wood < 26 + pop * (era >= 3 ? 0.1 : 1.0) ? Math.max(1, Math.ceil(W * 0.25)) : 0);
  const razing = S.buildings.some(b => b.razing > 0);
  const starving = hungry && S.sat.food < 0.8 && pop < 40;                   // a small starving band drops everything to find food
  A.build = take((projects.length || razing) && (!starving || projects.some(b => b.type === 'farm')) ? 1 : 0);   // ...but still sows its field
  A.wood = take(hungry ? Math.min(starving ? 0 : 1, lWant) : lWant);
  if (pop >= 8 && !starving) A.maint = take(Math.ceil(active(S).length / 14));
  if (starving) A.gather = take(gWant);                                     // hunger first: hunt and fish before tending fields that yield nothing this season
  // A later people (civilization 2+): the remains of earlier peoples are inert history. They never take labour (no salvage), and when stone runs short while food is comfortable a few workers
  // fetch stone BEFORE the fields are staffed: otherwise three workers per field leave nobody for the quarry and a small settlement never gets the stone for a single house (C1c).
  if (S.civ.n > 1 && S.res.stone < 14 && S.res.food > pop * 1.5) A.stone = take(Math.max(1, Math.ceil(W * 0.25)));
  A.farm = take(farms.length * 3);
  if (projects.some(b => b.stall > 4) && S.res.stone < 3 && S.res.food > pop) { if (S.civ.n === 1 && S.world.ruin.some(v => v === 1)) A.salvage = take(1); else A.stone += take(1); }   // someone fetches stone for a stalled project
  A.gather += take(gWant - A.gather);
  A.wood += take(lWant - A.wood);
  A.build += take((projects.length + (razing ? 1 : 0)) * BUILDERS[era] - A.build);
  const pend = projects.reduce((a, b) => { const c = costOf(b.type, b.era); return { wood: a.wood + c.wood * (1 - b.progress), stone: a.stone + c.stone * (1 - b.progress) }; }, { wood: 0, stone: 0 });
  const needW = S.res.wood < 30 + pop * (era >= 3 ? 0.1 : 1.5) + pend.wood, needS = S.res.stone < 14 + pop * 0.4 + pend.stone;
  if (S.civ.n === 1 && needS && S.res.stone < 14 && S.world.ruin.some(v => v === 1) && w > 0) A.salvage = take(1);
  if (era >= 3) { if (needW) A.wood += take(LOG_CAP[era] - A.wood); if (needS) A.stone += take(QUARRY_CAP[era]); A.idle = w; }
  else if (needW && needS) { const x = Math.ceil(w * 0.6); A.wood += x; A.stone += w - x; } else if (needW) A.wood += w; else if (needS) A.stone += w; else A.idle = w;
  S.alloc = A;
}

function construct(S) {
  const W = S.world, A = S.alloc, era = S.era;
  const razing = S.buildings.filter(b => b.razing > 0 && !b.ruined), projects = projectsOf(S);
  if (!projects.length && !razing.length) return;
  const share = A.build / Math.max(1, projects.filter(b => !b.waiting).length + razing.length);
  for (const b of razing) { b.razing += share / (workOf(b.type, b.era) * 0.25); if (b.razing >= 1) { removeBuilding(S, b); } }
  for (const b of projects) {
    if (b.waiting) { if (clearOf(S, b)) stamp(S, b); else { b.wait = (b.wait || 0) + 1; if (b.wait > 60) { b.ruined = true; b.gone = true; b.goneYear = S.year; changed(S); } continue; } }
    const mult = 1 - 0.4 * b.reuse, c = costOf(b.type, b.era), work = workOf(b.type, b.era);
    let dp = Math.min(share / work, 1 - b.progress);
    b.stall = (b.stall || 0) + 1;
    const needW = c.wood * mult * dp, needS = c.stone * mult * dp;
    const k = Math.min(1, needW > 0 ? S.res.wood / needW : 1, needS > 0 ? S.res.stone / needS : 1); dp *= k;
    S.res.wood -= c.wood * mult * dp; S.res.stone -= c.stone * mult * dp; b.progress += dp; if (dp > 1e-4) b.stall = 0;
    if (b.stall > 48) { removeBuilding(S, b); S.stats.demolished--; logEv(S, 'build', `Work on the unfinished ${nameOf(b)} is given up.`); continue; }
    if (b.progress >= 0.999) { b.progress = 1; b.done = true; b.built = S.year; S.last = { kind: 'build', t: S.t }; changed(S); note(S, 'built');
      if (b.type !== 'shelter' || S.buildings.length > 3) { const nm = nameOf(b), big = BT[b.type].size === 'block' || BT[b.type].landmark;
        if (big || era < 3 || hash2(b.id, 7) < 0.25) logEv(S, 'build', `A${/^[aeiou]/.test(nm) ? 'n' : ''} ${nm} is completed${b.reuse > 0 ? ' on the foundations of an older building' : ''}.`); }
      milestone(S, b); }
  }
}
// Milestones the city celebrates: the completion of a landmark, the medieval temple complex, the first skyscraper of the modern era,
// the first megatower and the skyport of 2088. The renderer plays the celebration (lanterns, fireworks, a laser show) the evening
// after; it reads S.milestones and never changes them.
function milestone(S, b) {
  const e = b.era || 0; let why = null;
  if (b.type === 'landmark') why = 'landmark';
  else if (b.type === 'temple' && e >= 2) why = 'temple';
  else if (b.type === 'tower' && e >= 5 && active(S, 'tower').filter(o => (o.era || 0) === e && o.civ === S.civ.n).length === 1) why = 'first-tower';
  else if (b.type === 'port' && e >= 6) why = 'skyport';
  if (!why) return;
  const kind = e >= 6 ? 'lasers' : e >= 4 ? 'fireworks' : 'lanterns';
  S.milestones.push({ id: b.id, kind, why, t: S.t, year: S.year, era: e, name: nameOf(b) }); if (S.milestones.length > 200) S.milestones.shift(); note(S, 'milestone');
  logEv(S, 'milestone', `The ${nameOf(b)} is completed. ${kind === 'lasers' ? 'The city answers with a laser show across the skyline.' : kind === 'fireworks' ? 'That evening, fireworks light the sky over the crowds.' : 'Lanterns are lit and the people gather in the courtyard.'}`);
}
// Scheduled celebrations: a festival of light every 25 years in 2088, New Year fireworks every 40 years in the 1980s and modern eras.
function festival(S) {
  if (S.civ.status !== 'living') return;
  if (S.era >= 6 && S.year % 25 === 0) S.milestones.push({ id: -1, kind: 'lasers', why: 'festival', t: S.t, year: S.year, era: 6, name: 'festival of light' });
  else if (S.era >= 4 && S.era <= 5 && S.year % 40 === 0) S.milestones.push({ id: -1, kind: 'fireworks', why: 'festival', t: S.t, year: S.year, era: S.era, name: 'New Year' });
  if (S.milestones.length > 200) S.milestones.shift();
}
function maintain(S) {
  const m = S.alloc.maint; if (m <= 0) return;
  let budget = 0.05 * m; const late = S.era >= 3;
  const list = active(S).filter(b => !b.abandoned && b.cond < 0.97).sort((a, b) => a.cond - b.cond);
  for (const b of list) { if (budget <= 0) break; const need = Math.min(1 - b.cond, budget), cost = need * 8, have = late ? S.res.stone : S.res.wood, k = Math.min(1, have / Math.max(0.01, cost)); if (k <= 0) break; b.cond += need * k; budget -= need * k; if (late) S.res.stone -= cost * k; else S.res.wood -= cost * k; if (!late) break; }
}
// footpaths: in the first eras, people wear paths between their homes and the store (they stay in the land's memory)
function paths(S) {
  if (S.era >= 2) return;
  const W = S.world, hub = nearestOf(S, 'storage') || S.center;
  for (const b of active(S)) {
    if (b.abandoned || b.occ <= 0 && b.type !== 'farm' && b.type !== 'workshop') continue;
    const traffic = b.type === 'farm' ? 0.3 : 0.05 * Math.max(1, b.occ || 3);
    const x0 = b.x + (b.w >> 1), y0 = b.y + b.d, x1 = Math.round(hub.x), y1 = Math.round(hub.y), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / (n || 1)), y = Math.round(y0 + (y1 - y0) * i / (n || 1)); if (!inb(x, y)) continue; const t = idx(x, y);
      if (W.ground[t] !== G.GRASS || W.bld[t] >= 0) continue;
      W.wear[t] += traffic; W.roadUsed[t] = S.year;
      if (W.wear[t] > 3 && !W.road[t]) W.road[t] = 1; if (W.wear[t] > 14 && S.stage >= 2 && W.road[t] < 2) W.road[t] = 2;
    }
  }
}
// Transport infrastructure grows tile by tile from the centre: streets beside buildings, the two avenues, the river crossings,
// then (industrial era) the railway lines, (modern era) the elevated metro, the highway and the airport.
function infrastructure(S, budgetMul = 1) {
  const W = S.world, P = S.P, era = S.era; if (era < 1) return;
  const lvl = ROAD_LVL[era];
  let budget = Math.round((3 + era * 5) * budgetMul);
  const beside = t => { const x = t % N, y = (t / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = idx(clamp(x + dx, 0, N - 1), clamp(y + dy, 0, N - 1)); if (W.bld[u] >= 0 && S.buildings[W.bld[u]].done) return true; } return false; };
  const gen = S.civ.n, mine = t => W.road[t] >= 2 && W.roadGen[t] === gen;   // roads of earlier generations are ruins until this people adopts them
  const linked = t => { const x = t % N, y = (t / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(x + dx, y + dy) && mine(idx(x + dx, y + dy))) return true; return false; };
  const reach = 6 + Math.sqrt(S.pop) * 1.6 + era * 5; let laid = 0;
  for (const t of P.streetList) {
    if (budget <= 0) break;
    if (W.road[t] >= lvl && (W.ground[t] !== G.WATER || W.bridge[t] === era + 1)) { if (W.roadGen[t] !== gen && W.road[t] >= 2 && (beside(t) || linked(t))) { W.roadGen[t] = gen; W.roadUsed[t] = S.year; S.stats.reused = (S.stats.reused || 0) + 1; } continue; }   // an old road good enough for this era is simply taken back into use
    const x = t % N, y = (t / N) | 0, kind = P.street[t], d = dist(x, y, P.core.x, P.core.y);
    let use = mine(t) || beside(t) || (W.road[t] >= 2 && linked(t));
    if (!use && kind === 2 && (d < reach || W.ground[t] === G.WATER) && linked(t)) use = true;                                     // the avenues reach out from the centre
    if (!use && kind === 2 && x === P.xB && y === P.yA) use = true;
    if (!use && kind === 3 && active(S, 'farm').length > 3 && linked(t)) use = true;
    if (!use && kind === 1 && linked(t) && d < reach * 0.6 && era >= 3) use = true;
    if (!use && kind === 4 && linked(t) && (d < reach * 1.3 || era >= 4) && era >= 3) use = true;                                 // the waterfront road
    if (!use) continue;
    if (W.ground[t] === G.WATER) { if (!linked(t)) continue; W.bridge[t] = era + 1; }
    if (W.ground[t] === G.ROCK && W.stone[t] > 0) { W.stone[t] = 0; W.quarried[t] = 1; }
    if (W.tree[t]) { W.tree[t] = 0; W.clearedYear[t] = S.year; }
    if (kind === 3 && era >= 3) { W.road[t] = Math.max(W.road[t], 2); W.roadGen[t] = gen; budget--; laid++; continue; }       // country lanes stay simple
    W.road[t] = lvl; W.roadUsed[t] = S.year; W.roadGen[t] = gen; budget--; laid++;
  }
  if (laid) note(S, 'road');
  // docks: a few fishing jetties at the river mouth in the early eras; from the industrial era the harbour quays grow along the shore
  {
    const L = era <= 2 ? P.jettyList.slice(0, 3) : P.dockList.slice(0, [0, 0, 0, 12, 20, 30, 999][era]);
    let db = Math.round((era >= 3 ? 3 : 1) * budgetMul);
    for (const t of L) { if (db <= 0) break; if (W.dock[t] >= era + 1) continue; W.dock[t] = era + 1; db--; }
    let dk = 0; for (const t of P.dockList) if (W.dock[t] >= 4) dk++; S.infra.dock = dk;
  }
  // railways (industrial era and later): grow from the station along the main line, then along the industrial line
  if (era >= 3) {
    let rb = Math.round((era >= 5 ? 4 : 2) * budgetMul); const want = era >= 5 ? 2 : 1;
    const grow = (corr) => { for (let k = 0; k < N * N && rb > 0; k++) { if (P.railC[k] !== corr) continue; if (W.rail[k] >= want && W.railEra[k] >= Math.min(era, 6)) continue;
        const x = k % N, y = (k / N) | 0; const seed = corr === 1 ? (y === P.yA) : (x === P.xR);
        let adj = seed; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(x + dx, y + dy) && W.rail[idx(x + dx, y + dy)] && (W.rail[idx(x + dx, y + dy)] >= want || corr !== P.railC[idx(x + dx, y + dy)] || true)) adj = true;
        if (!adj && !W.rail[k]) continue;
        if (W.tree[k]) { W.tree[k] = 0; W.clearedYear[k] = S.year; } if (W.bld[k] >= 0) continue;
        W.rail[k] = want; W.railEra[k] = era; if (W.ground[k] === G.MOUNT) W.tunnel[k] = 1; rb--; } };
    grow(1); if (S.infra.rail > 20) grow(2);
    let r = 0; for (let k = 0; k < N * N; k++) if (W.rail[k] && P.railC[k]) r++; S.infra.rail = r;   // only track on the current plan's corridors is in service; old track is a ruin
  }
  // the elevated highway and the airport (modern metropolis and later)
  if (era >= 5) {
    let hb = Math.round(3 * budgetMul);
    for (let x0 = 0; x0 < N && hb > 0; x0++) for (const x of [P.xB + x0, P.xB - x0 - 1]) { if (!inb(x, P.yH) || hb <= 0) continue; const t = idx(x, P.yH); if (!P.hwyC[t] || W.hwy[t] >= era) continue; W.hwy[t] = era; if (W.tree[t]) W.tree[t] = 0; hb--; }
    let h = 0; for (let x = 0; x < N; x++) if (W.hwy[idx(x, P.yH)]) h++; S.infra.hwy = h;
    if (h > N * 0.6) {
      for (const f of active(S, 'farm')) if (f.x + f.w > P.air.x0 && f.x <= P.air.x1 && f.y + f.d > P.air.y0 && f.y <= P.air.y1) removeBuilding(S, f);
      let ab = Math.round(10 * budgetMul);
      for (let y = P.air.y0; y <= P.air.y1 && ab > 0; y++) for (let x = P.air.x0; x <= P.air.x1 && ab > 0; x++) { const t = idx(x, y); if (!P.aptC[t] || W.apt[t] || W.bld[t] >= 0) continue; W.apt[t] = P.aptC[t]; W.tree[t] = 0; W.farmed[t] = 0; ab--; }
      let a = 0; for (let t = 0; t < N * N; t++) if (W.apt[t]) a++; S.infra.apt = a;
    }
  }
}
function nearestOf(S, type) { let best = null, bd = 1e9; for (const b of active(S, type)) { const d = dist(b.x, b.y, S.center.x, S.center.y); if (d < bd) { bd = d; best = b; } } return best; }
function nearestTile(S, pred, noise) {
  let best = -1, bd = 1e9;
  for (let t = 0; t < N * N; t++) { if (!pred(t)) continue; const x = t % N, y = (t / N) | 0, d = dist(x, y, S.center.x, S.center.y) + hash2(t, S.t >> 3) * 3 * noise; if (d < bd) { bd = d; best = t; } }
  return best;
}

function decay(S) {
  const winter = seasonOf(S.month) === 3 ? 1.3 : 1;
  for (const b of S.buildings) {
    if (b.ruined || !b.done) continue;
    if (b.type !== 'farm' && S.pop < 8 && b.type !== 'shelter' && b.type !== 'house') b.abandoned = true;
    const base = 0.0022 * (b.type === 'shelter' ? 2.2 : 1) * DURABLE[b.era || 0] * (b.abandoned ? 3 : 1) * (S.civ.status === 'gap' ? 4 : 1) * winter;   // empty cities fall to ruin within a decade or two
    b.cond -= base; if (b.cond <= 0) collapse(S, b);
  }
}
function collapse(S, b) {
  const W = S.world, d = BT[b.type], kind = TYPES.indexOf(b.type) + 1, c = costOf(b.type, b.era); b.ruined = true; b.ruinedYear = S.year; b.razing = 0; S.stats.collapsed++; changed(S);
  for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) {
    const t = idx(b.x + i, b.y + j); W.bld[t] = -1;
    if (b.type === 'farm') { W.farmed[t] = 2; continue; }
    W.ruin[t] = 1; W.ruinKind[t] = kind; W.ruinYear[t] = S.year; W.ruinEra[t] = b.era || 0; W.ruinWood[t] = c.wood * 0.22 / (b.w * b.d) * 3; W.ruinStone[t] = Math.max(0.5, c.stone * 0.55 / (b.w * b.d) * 3);
  }
  const prev = S.log[S.log.length - 1];   // several collapses in one year read as a single chronicle entry
  if (prev && prev.kind === 'ruin' && prev.year === S.year) { prev.n = (prev.n || 1) + 1; prev.text = `${prev.n} buildings collapse and become ruins.`; }
  else logEv(S, 'ruin', `${b.abandoned ? 'An abandoned' : 'A'} ${nameOf(b)} collapses and becomes a ruin.`);
}

// ------------------------------------------------------------------ development decisions (conditions, not elapsed time)
function unlocks(S) {
  const U = S.unlocked, pop = S.pop, W = S.world, ruinKinds = new Set(); for (let t = 0; t < N * N; t++) if (W.ruin[t]) ruinKinds.add(W.ruinKind[t]);
  const had = k => S.buildings.some(b => b.type === k && !b.ruined) || ruinKinds.has(TYPES.indexOf(k) + 1);
  if (!U.farming && (S.foodStress >= 4 || pop >= 14 || W.farmed.some(v => v))) { U.farming = true; logEv(S, 'tech', 'The people begin to plant rice and crops on the floodplain across the river.'); }
  if (!U.storage && U.farming && (pop >= 18 || had('storage'))) { U.storage = true; logEv(S, 'tech', 'Surplus grain needs a place to keep dry: granaries will be built.'); }
  if (!U.workshop && pop >= 24 && S.stage >= 1) { U.workshop = true; logEv(S, 'tech', 'Skilled hands set up a workshop for tools.'); }
  if (!U.well && (pop >= 22 || S.t - S.lastPlague < 240 || had('well'))) { U.well = true; logEv(S, 'tech', S.t - S.lastPlague < 240 ? 'After the sickness, the village digs wells for clean water.' : 'The settlement digs its first well.'); }
}
// One planning decision per call: the most pressing need that can be met. `instant` builds it at once (developer showcase).
function dwellingType(S) {
  const e = S.era; if (e === 0) return S.unlocked.farming || S.pop >= 12 ? 'house' : 'shelter';
  if (e <= 2) return 'house';
  const towers = active(S, 'tower').length + projectsOf(S).filter(b => b.type === 'tower').length;
  if (e >= 5 && towers < Math.round(Math.min(e === 6 ? 12 : 8, Math.floor(S.pop / 1500) + 1) * S.P.vertical)) return 'tower';
  const r = hash2(S.t, S.buildings.length, 3);
  return r < [0, 0, 0, 0.55, 0.78, 0.9, 0.94][e] ? 'apartment' : 'house';
}
export function plan(S, instant = false) {
  const era = S.era, maxProj = [1, 2, 3, 5, 7, 9, 11][era];
  const projects = projectsOf(S).length;
  if (!instant && (projects >= maxProj || S.pop < 3)) return false;
  const U = S.unlocked, pop = S.pop, cnt = t => active(S, t).filter(b => !b.abandoned).length + projectsOf(S).filter(b => b.type === t).length;
  const pending = projectsOf(S).filter(b => BT[b.type].dwelling).reduce((a, b) => a + capOf(b), 0);
  const cave = era <= 1 ? CAVE_CAP : 0;
  const slack = (S.capHousing || cave) + pending - pop * (era >= 3 ? 1.18 : 1.12), needs = [];
  if (slack < 0) needs.push([dwellingType(S), 90 - slack * 3]);
  if (U.farming) {
    const want = Math.max([0, 4, 9, 14, 18, 20, 18][era], Math.ceil(Math.max(0, pop * 0.5 - (S.importCap || 0) * 0.8) * 1.25 / (4.2 * FARM_MUL[era])));
    if (cnt('farm') < want) needs.push(['farm', 80 + (want - cnt('farm')) * 2 + (S.foodStress >= 3 ? 50 : 0) + (S.res.food < pop * 2 ? 30 : 0)]);
  }
  if (U.storage && cnt('storage') < (era >= 3 ? Math.min(8, Math.floor(pop / 500) + 1) : Math.floor(pop / 40) + 1)) needs.push(['storage', 55]);
  if (U.well && era <= 2) { const unwatered = pop * (1 - S.sat.water); if (unwatered > 3 || (S.t - S.lastPlague < 240 && cnt('well') < 2)) needs.push(['well', 70]); }
  if (U.workshop && era <= 2 && cnt('workshop') < Math.min(3, Math.floor(pop / 45) + 1)) needs.push(['workshop', 45]);
  if (era >= 2) {
    if (cnt('market') < Math.min([0, 0, 3, 5, 8, 10, 12][era], Math.floor(pop / 60) + 1)) needs.push(['market', 40]);
    if (cnt('academy') < Math.min([0, 0, 2, 3, 4, 5, 6][era], Math.floor(pop / 150) + 1)) needs.push(['academy', 38]);
    if (pop >= 60 && cnt('temple') < 1) needs.push(['temple', 30]);
  }
  if (era >= 3) {
    if (cnt('factory') < Math.min([0, 0, 0, 7, 8, 6, 5][era], Math.floor(pop / 160) + 1)) needs.push(['factory', 62]);
    if (cnt('station') < 1) needs.push(['station', 64]);
    if (cnt('park') < Math.min(12, Math.floor(pop / 120) + 1)) needs.push(['park', 20]);
  }
  if (era >= 4) {
    if (cnt('office') < Math.round(Math.min([0, 0, 0, 0, 14, 22, 26][era], Math.floor(pop / (era === 4 ? 110 : 260))) * Math.min(1.4, S.P.vertical))) needs.push(['office', 46]);
    const lm = active(S, 'landmark').filter(b => !b.abandoned), lmp = projectsOf(S).filter(b => b.type === 'landmark').length;
    if (!lm.length && !lmp && pop > [0, 0, 0, 0, 900, 1500, 4000][era]) needs.push(['landmark', 35]);
  }
  if (era >= 6 && cnt('port') < 1 && pop > 6000) needs.push(['port', 33]);
  needs.sort((a, b) => b[1] - a[1]);
  for (const [type] of needs) {
    if (!instant) { const c = costOf(type, era); if (S.res.wood < c.wood * 0.3 || S.res.stone < c.stone * 0.3) continue; }
    if (place(S, type, instant)) return true;
  }
  return false;
}
// Urban renewal: buildings two or more eras out of date are rebuilt in the current style, and an old landmark is replaced by
// the era's own (the temple, as heritage, is never pulled down). A few old houses survive as heritage among the new city.
const RENEW_TO = { shelter: 'house', well: 'park', workshop: 'storage' };
function renew(S, instant = false) {
  const era = S.era; if (era < 2 || (!instant && (S.t % 4 !== 0 || projectsOf(S).length >= [1, 2, 3, 5, 7, 9, 11][era]))) return false;
  const P = S.P; let best = null, bs = -1e9;
  for (const b of active(S)) {
    if (b.type === 'farm' || b.type === 'temple' || b.razing || b.abandoned && era < 3) continue;
    const z = P.zone[idx(b.x, b.y)], gap = era - (b.era || 0);
    const landmark = b.type === 'landmark' && gap >= 1;
    if (!landmark && gap < (z === Z.DOWN || z === Z.COM ? 1 : 2) + (b.type === 'factory' || b.type === 'station' ? 1 : 0)) continue;
    if (!landmark && b.type === 'house' && hash2(b.id, 11) < 0.12) continue;          // heritage house
    const s = gap * 3 - dist(b.x, b.y, P.core.x, P.core.y) * 0.2 + (z === Z.DOWN ? 4 : 0) + (landmark ? 20 : 0);
    if (s > bs) { bs = s; best = b; }
  }
  if (!best) return false;
  let type = RENEW_TO[best.type] || best.type; if (BT[type].dwelling && type !== 'tower') type = dwellingType(S);
  if (era >= 4 && BT[best.type].size === 'lot' && P.zone[idx(best.x, best.y)] === Z.DOWN && hash2(best.id, 5) < 0.6) type = 'office';   // the old centre becomes the business district if (type === 'tower' && BT[best.type].size !== 'block') type = 'apartment';
  if (BT[type].size !== BT[best.type].size || (BT[type].maxEra !== undefined && era > BT[type].maxEra) || era < BT[type].minEra) type = BT[best.type].size === 'lot' ? (BT[best.type].dwelling ? 'apartment' : 'market') : best.type;
  if (BT[type].size !== BT[best.type].size) return false;
  if (instant) { removeBuilding(S, best); addBuilding(S, type, best.x, best.y, true); return true; }
  best.razing = 0.0001; changed(S); addBuilding(S, type, best.x, best.y, false, { waiting: true });
  if (hash2(best.id, S.t) < 0.4) logEv(S, 'renew', `The old ${nameOf(best)} (built year ${best.built}) is replaced by a${/^[aeiou]/.test(nameOf({ type, era })) ? 'n' : ''} ${nameOf({ type, era })}.`);
  return true;
}
function evaluateStage(S) {
  const c = t => active(S, t).length, houses = active(S).filter(b => BT[b.type].dwelling && b.type !== 'shelter').length, pop = S.pop;
  let s = 0;
  if (pop >= 14 && (c('farm') >= 1 || houses >= 1)) s = 1;
  if (pop >= 35 && houses >= 4 && (c('workshop') + c('factory')) >= 1 && c('storage') >= 1) s = 2;
  if (pop >= 80 && houses >= 8 && (c('workshop') >= 2 || S.era >= 3) && (c('well') >= 2 || S.era >= 3) && c('storage') >= 2) s = 3;
  if (s === 3 && pop >= 400 && S.era >= 3) s = 4;
  if (s === 4 && pop >= 2000 && S.era >= 4) s = 5;
  if (s === 5 && pop >= 8000 && S.era >= 5) s = 6;
  if (s > S.stage) { S.stage = s; S.stageDown = 0; logEv(S, 'stage', `The settlement has grown into a ${STAGES[s].toLowerCase()}.`); }
  else if (s < S.stage) { if (++S.stageDown > 24) { S.stage = s; S.stageDown = 0; logEv(S, 'stage', `The settlement shrinks back to a ${STAGES[s].toLowerCase()}.`); } } else S.stageDown = 0;
}
// The era advances when the civilization meets the next era's conditions for half a year, and slips back after two hard years.
export function eraConditions(S, n) {
  const c = t => working(S, t).length, pop = S.pop, K = S.K;
  const need = { pop: pop >= POP_NEED[n], knowledge: K >= K_NEED[n] };
  if (n === 1) Object.assign(need, { farming: S.unlocked.farming, hamlet: S.stage >= 1 });
  if (n === 2) Object.assign(need, { village: S.stage >= 2, stable: S.stability >= 0.4 });
  if (n === 3) Object.assign(need, { town: S.stage >= 3, workshops: c('workshop') >= 2 || c('factory') >= 1, fed: S.sat.food >= 0.9, stable: S.stability >= 0.45 });
  if (n === 4) Object.assign(need, { factories: c('factory') >= 2, railway: S.infra.rail >= 20 && c('station') >= 1, stable: S.stability >= 0.45 });
  if (n === 5) Object.assign(need, { offices: c('office') >= 4, fed: S.sat.food >= 0.9, stable: S.stability >= 0.5 });
  if (n === 6) Object.assign(need, { towers: c('tower') >= 2, landmark: c('landmark') >= 1, stable: S.stability >= 0.5 });
  return { ok: Object.values(need).every(Boolean), need };
}
const ERA_TEXT = [
  'People return to the caves and the hunt.',
  'Villages of thatch and bamboo rise beside the rice fields: the age of settlement begins.',
  'Brick, stone and tiled roofs: the village becomes a walled town with temples and markets.',
  'The age of steam: factories, chimneys and the first railway reach the valley.',
  'Concrete, electricity and traffic: the town becomes a modern city of the 1980s.',
  'Glass towers, an elevated metro and an airport: the city becomes a metropolis.',
  'Neon, megatowers and flying traffic: the metropolis becomes a cyberpunk megacity.',
];
function evaluateEra(S) {
  const e = S.era;
  if (e < 6 && eraConditions(S, e + 1).ok) { if (++S.eraUp >= 6) setEra(S, e + 1); } else S.eraUp = 0;
  if (e > 0 && (S.pop < POP_KEEP[e] || (e >= 3 && S.stability < 0.2))) { if (++S.eraDown >= 24) { setEra(S, e - 1); logEv(S, 'era', `Hard times: the civilization slips back into the ${ERAS[e - 1].name} era.`); } } else S.eraDown = 0;
}
function setEra(S, e) {
  const up = e > S.era; S.era = e; S.eraUp = 0; S.eraDown = 0; S.civ.maxEra = Math.max(S.civ.maxEra || 0, e);
  S.eras.push({ era: e, year: S.year, civ: S.civ.n }); if (S.eras.length > 200) S.eras.shift();
  if (up) { logEv(S, 'era', `${ERAS[e].name}. ${ERA_TEXT[e]}`); note(S, 'era'); }
}

// ------------------------------------------------------------------ disasters and other events (probabilities depend on conditions)
function events(S) {
  const W = S.world, m = S.month, season = seasonOf(m), R = S.R, cover = forestCover(S), pop = S.pop, era = S.era;
  if (S.droughtLeft <= 0 && season >= 1 && season <= 2 && R() < 0.0028 * (1 + 2.2 * (1 - cover))) {
    S.droughtLeft = 12 + Math.floor(R() * 18); S.lastDrought = S.t; S.stats.droughts++;
    logEv(S, 'drought', `A drought grips the land${cover < 0.6 ? ' (the felled forests no longer hold the rain)' : ''}. Harvests will fail.`);
    if (pop > 0) S.stability = Math.max(0, S.stability - 0.08);
  }
  if (season <= 1 && R() < 0.0028 * (1 + 2.6 * (1 - cover))) flood(S);
  if (R() < 0.001 * (season === 1 ? 2.5 : season === 2 ? 1.3 : 0.4) * (S.droughtLeft > 0 ? 2.5 : 1) * Math.min(2, 0.5 + treesNear(S, 10) / 40)) wildfire(S);
  if (pop > 25 && R() < 0.0018 * (1 - Math.min(0.7, era * 0.12)) * (1 + 4 * (1 - S.sat.water) + 2 * Math.max(0, pop / Math.max(1, S.capHousing || 1) - 1))) plague(S);
  if (S.boomLeft <= 0 && season === 0 && R() < 0.003) { S.boomLeft = 12; logEv(S, 'good', 'Good rains: the fields promise a bountiful year.'); }
  // advanced civilizations accumulate strain (age, pollution, lost forests); strain makes crises likelier and deeper
  if (era >= 3 && S.civ.status === 'living') {
    const was = S.strain; S.strain = clamp(S.strain + 0.00008 * (S.pollution * 0.2 + (1 - cover) * 0.8) + [0, 0, 0, 0.00002, 0.00004, 0.0001, 0.0003][era], 0, 1);
    if (was < 0.6 && S.strain >= 0.6) logEv(S, 'crisis', 'The old city is tired: fewer children are born, and families begin to leave for good.');
    if (R() < 0.0016 * (1 + S.strain * 6)) crisis(S);
  }
  if (S.strain > 0.6 && S.civ.status === 'living') {   // strain is this civilization's lasting fatigue: it does not heal while the same people remain
    if (R() < 0.002) crisis(S);
  }
}
const CRISES = [
  ['A financial crash empties the shops and halts construction.', 0.18, 0.02],
  ['A pandemic sweeps through the crowded city.', 0.12, 0.08],
  ['The power grid fails for weeks; the city goes dark.', 0.16, 0.03],
  ['Unrest fills the streets.', 0.22, 0.02],
];
function crisis(S) {
  const R = S.R, k = CRISES[Math.floor(R() * CRISES.length)], deep = 1 + S.strain * 2;
  S.lastCrisis = S.t; S.stats.crises++; S.stability = Math.max(0, S.stability - k[1] * deep); S.pop *= 1 - k[2] * deep;
  logEv(S, 'crisis', k[0]);
}
function treesNear(S, r) { const W = S.world; let n = 0; for (let y = Math.max(0, Math.round(S.center.y) - r); y < Math.min(N, Math.round(S.center.y) + r); y++) for (let x = Math.max(0, Math.round(S.center.x) - r); x < Math.min(N, Math.round(S.center.x) + r); x++) if (W.tree[idx(x, y)] > 0) n++; return n; }
function flood(S) {
  const W = S.world, levee = S.era >= 3 ? 0.25 : 1; S.lastFlood = S.t; S.stats.floods++; let hit = 0, damaged = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = idx(x, y); if (W.ground[t] === G.GRASS && W.waterDist[t] <= 2) { W.flood[t] = Math.min(255, W.flood[t] + 1); W.soil[t] = Math.min(1, W.soil[t] + 0.15); W.fert[t] = Math.min(1, W.fert[t] + 0.01); hit++; } }
  for (const b of S.buildings) if (b.done && !b.ruined && W.waterDist[idx(b.x, b.y)] <= 2) { b.cond -= 0.45 * levee; damaged++; if (b.cond <= 0) collapse(S, b); }
  S.stability = Math.max(0, S.stability - 0.1 * levee);
  logEv(S, 'flood', `The river floods its banks${damaged ? `, damaging ${damaged} building${damaged > 1 ? 's' : ''}` : ''}. The silt will enrich the soil — and the land will remember where the water reached.`);
}
function wildfire(S) {
  const W = S.world; let best = -1, bd = 1e9;
  for (let t = 0; t < N * N; t++) if (W.tree[t] > 0) { const d = dist(t % N, (t / N) | 0, S.center.x, S.center.y) + S.R() * 8; if (d < bd) { bd = d; best = t; } }
  if (best < 0) return; S.lastFire = S.t; S.stats.fires++;
  const limit = 10 + Math.floor(S.R() * 35), q = [best], seen = new Set([best]); let burned = 0;
  while (q.length && burned < limit) {
    const t = q.shift(); W.tree[t] = 0; W.burnt[t] = 15; W.burntYear[t] = S.year; W.clearedYear[t] = S.year; burned++;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (t % N) + dx, y = ((t / N) | 0) + dy; if (!inb(x, y)) continue; const u = idx(x, y); if (!seen.has(u) && W.tree[u] > 0 && S.R() < 0.6) { seen.add(u); q.push(u); } }
  }
  let dmg = 0; const brigade = S.era >= 3 ? 0.3 : 1;
  for (const b of S.buildings) if (b.done && !b.ruined) { let near = false; for (let j = -1; j <= b.d && !near; j++) for (let i = -1; i <= b.w; i++) { const x = b.x + i, y = b.y + j; if (inb(x, y) && W.burnt[idx(x, y)] === 15) { near = true; break; } } if (near) { b.cond -= 0.55 * brigade; dmg++; if (b.cond <= 0) collapse(S, b); } }
  S.game *= 0.6; S.pop *= 0.99; S.stability = Math.max(0, S.stability - 0.06);
  logEv(S, 'fire', `A wildfire sweeps the forest, scorching ${burned} tiles${dmg ? ` and damaging ${dmg} building${dmg > 1 ? 's' : ''}` : ''}.`);
}
function plague(S) {
  S.lastPlague = S.t; S.stats.plagues++; const k = 0.1 + S.R() * 0.2, dead = S.pop * k; S.pop -= dead; S.stability = Math.max(0, S.stability - 0.15);
  logEv(S, 'plague', `Sickness spreads through the crowded, thirsty settlement; ${Math.round(dead)} people die.`);
}

// ------------------------------------------------------------------ the yearly environment (forests regrow slowly; the land keeps its scars)
// Human modification of the land that never heals by itself: mountain edges are quarried and mined down (W.height < W.height0).
function mining(S) {
  const W = S.world, P = S.P; if (S.era < 3 || S.civ.status !== 'living') return;
  const cave = idx(W.cave.x, W.cave.y), n = S.era >= 5 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    let best = -1, bs = -1e9;
    for (let t = 0; t < N * N; t++) {
      if (W.ground[t] !== G.MOUNT || W.stream[t] || W.height[t] < 3 || t === cave) continue;
      const x = t % N, y = (t / N) | 0; let edge = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(x + dx, y + dy) && W.ground[idx(x + dx, y + dy)] !== G.MOUNT) edge = true;
      if (!edge) continue;
      const s = -dist(x, y, P.core.x, P.core.y) * 0.12 + hash2(t, S.year >> 2, 61) * 3 + W.mined[t] * 1.5;   // a pit is worked on until it is deep
      if (s > bs) { bs = s; best = t; }
    }
    if (best >= 0) { W.height[best] = Math.max(2, W.height[best] - 1); W.mined[best] = Math.min(255, W.mined[best] + 1); W.ver++; S.stats.mined = (S.stats.mined || 0) + 1; }
  }
  if (S.stats.mined === 1 || (S.stats.mined > 1 && S.stats.mined % 40 === 0)) logEv(S, 'mine', 'Quarrymen cut into the mountain edge; the scar will remain long after they are gone.');
}
function annual(S) {
  const W = S.world, R = S.R;
  mining(S); if (S.civ.status === 'gap') note(S, 'nature');
  const settled = new Uint8Array(N * N); for (const b of S.buildings) if (b.done && !b.ruined) for (let j = -2; j < b.d + 2; j++) for (let i = -2; i < b.w + 2; i++) if (inb(b.x + i, b.y + j)) settled[idx(b.x + i, b.y + j)] = 1;
  const next = W.tree.slice(), parkTrees = S.era >= 3;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y);
    if (W.burnt[t] > 0) W.burnt[t]--;
    if (W.ground[t] !== G.GRASS) continue;
    if (W.bld[t] >= 0 || W.road[t] || W.rail[t] || W.apt[t] || settled[t] || W.burnt[t] > 0) continue;
    if (W.farmed[t] === 2 || (W.farmed[t] === 1 && W.bld[t] < 0)) W.soil[t] = Math.min(1, W.soil[t] + 0.03);
    let nb = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inb(x + dx, y + dy)) nb = Math.max(nb, W.tree[idx(x + dx, y + dy)]);
    const age = S.year - W.clearedYear[t];
    if (W.tree[t] === 0 && age >= 25 && ((nb >= 2 && R() < 0.05) || R() < 0.004)) next[t] = 1;    // seedlings spread from neighbours, and by wind from afar
    else if (W.tree[t] > 0 && W.tree[t] < 3 && R() < 0.02) next[t] = W.tree[t] + 1;
    else if (W.tree[t] === 0 && W.farmed[t] === 2 && nb >= 1 && age >= 25 && R() < 0.04) next[t] = 1;    // abandoned fields turn to woodland
  }
  W.tree.set(next);
  // the centre of the settlement follows where people actually live
  const act = active(S).filter(b => !b.abandoned && (BT[b.type].dwelling || b.type === 'storage'));
  if (act.length) { let sx = 0, sy = 0; for (const b of act) { sx += b.x + b.w / 2; sy += b.y + b.d / 2; } S.center = { x: sx / act.length, y: sy / act.length }; }
  S.forest = forestCover(S);
}

// ------------------------------------------------------------------ the end of a civilization and the arrival of the next
function endCivilization(S) {
  S.pop = 0; S.civ.status = 'gap'; S.civ.end = S.year; S.civ.maxEra = Math.max(S.civ.maxEra || 0, S.era); S.civs.push({ ...S.civ });
  S.gapLeft = 12 * ((S.civ.maxEra || 0) >= 2 ? 10 + Math.floor(S.R() * 11) : 3 + Math.floor(S.R() * 4));   // SHORT abandonment: a fallen city 10-20 years, a failed band 3-6 years S.stage = 0; S.era = 0; S.eras.push({ era: -1, year: S.year, civ: S.civ.n });
  for (const b of S.buildings) if (b.done && !b.ruined) b.abandoned = true;
  for (const b of S.buildings) if (!b.done && !b.ruined) { b.ruined = true; b.gone = true; b.goneYear = S.year; for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) { const t = idx(b.x + i, b.y + j); if (S.world.bld[t] === b.id) S.world.bld[t] = -1; } }
  for (const b of S.buildings) b.razing = 0;
  changed(S);
  logEv(S, 'end', `The last inhabitants leave. After ${S.year - S.civ.start} years, the ${ERAS[S.civ.maxEra || 0].name.toLowerCase()} civilization falls silent.`);
}
// C1c: previous civilizations leave history, not competition. Over the long gap the rock outcrops weather fresh stone (the quarries the last people worked out can be worked again;
// mined mountain levels and tunnels are NOT restored), and the remains of earlier peoples settle into low overgrown foundations, except a handful of notable ruins that stay standing
// as landmarks. Ruins never supply, consume or block anything.
const NOTABLE_RUINS = 5;
function quietRemains(S) {
  const W = S.world, O = originalWorld(S.seed);
  for (let t = 0; t < N * N; t++) if (W.ground[t] === G.ROCK && O.ground[t] === G.ROCK && W.stone[t] < O.stone[t]) { W.stone[t] = O.stone[t]; W.quarried[t] = 0; }
  const notable = S.buildings.filter(b => b.ruined && !b.gone).sort((a, b) => (b.era || 0) * 100 + b.w * b.d - ((a.era || 0) * 100 + a.w * a.d) || a.id - b.id).slice(0, NOTABLE_RUINS), keep = new Set();
  for (const b of notable) for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) keep.add(idx(b.x + i, b.y + j));
  for (let t = 0; t < N * N; t++) if (W.ruin[t] === 1 && !keep.has(t)) { W.ruin[t] = 2; W.ruinWood[t] = W.ruinStone[t] = 0; }
  W.ver++;
}
function newcomers(S) {
  const W = S.world, n = S.civ.n + 1;
  let ruins = 0; for (let t = 0; t < N * N; t++) if (W.ruin[t]) ruins++;
  const inherit = S.civs.reduce((a, c) => Math.max(a, c.maxEra || 0), 0);
  const prevPlan = S.civ.plan || null;
  S.civ = { n, start: S.year, end: null, peak: 0, status: 'living', maxEra: 0, plan: planParams(originalWorld(S.seed), S.seed, n, prevPlan) };   // this people plans its own city (plan.js)
  attachPlan(S); note(S, 'migration');
  S.pop = 14 + Math.floor(S.R() * 7); S.stability = 0.65; S.stage = 0; S.stageDown = 0; S.foodStress = 0;
  S.res = { food: 60, wood: 40, stone: 10 }; S.droughtLeft = 0; S.era = 0; S.eraUp = 0; S.eraDown = 0; S.strain = 0; S.civ.drive = +(0.5 + S.R() * 1.1).toFixed(3); S.civ.name = civName(S.seed, n);
  S.K = inherit >= 2 ? K_NEED[Math.min(inherit, 6)] * 0.35 : 0;                 // what can be learned from the remains
  S.eras.push({ era: 0, year: S.year, civ: n });
  // they settle near the most substantial remains, if there are any
  let best = null, bd = -1; for (const b of S.buildings) if ((b.ruined && !b.gone) || b.done && !b.ruined) { const v = b.type === 'farm' ? 1 : 2 + costOf(b.type, b.era).stone * 0.1 / (1 + (b.era || 0)); if (v > bd) { bd = v; best = b; } }
  S.center = { x: W.cave.x + 0.5, y: W.cave.y + 3 };   // they shelter in the ancestral cave, at the edge of the old city
  logEv(S, 'newcomers', `A new people arrives: the ${S.civ.name} (civilization ${n}). ${ruins > 0 || best ? `They find the remains of the ${ERAS[inherit].name.toLowerCase()} city and build among them${inherit >= 2 ? ', learning from what the old builders left' : ''}.` : 'The land is empty.'}`);
  quietRemains(S);   // C1c: remains stay as history but never compete with the new people
  S.unlocked = { farming: inherit >= 1, storage: false, workshop: false, well: false };   // they know farming if they find old fields
  S.game = Math.min(S.game, S.gameCap);
  const site = findSite(S, 'shelter'); if (site) addBuilding(S, 'shelter', site.x, site.y, true);
}

// ------------------------------------------------------------------ developer showcase: build the world as a civilization at a given era
// Uses the simulation's own planner with instant construction (the same rules decide what is built and where); then the normal
// simulation continues from that state. This is a development and review tool, not how history normally unfolds.
export function developTo(S, target, opt = {}) {
  target = clamp(target | 0, 0, 6); S.showcase = true;
  if (opt.gen > 1) { S.civ.n = opt.gen; S.civ.name = civName(S.seed, opt.gen); S.civ.plan = planOf(S.seed, opt.gen); attachPlan(S); }   // review a later civilization's city on the same land
  const W = S.world;
  for (let e = 0; e <= target; e++) {
    if (e > 0) setEra(S, e);
    S.t = SHOW_YEAR[e] * 12; S.year = SHOW_YEAR[e] + 1; S.month = 4;
    S.K = Math.max(S.K, K_NEED[e]); S.pop = SHOW_POP[e]; S.stability = 0.8;
    if (e >= 1) S.unlocked = { farming: true, storage: true, workshop: true, well: true };
    S.res = { food: S.pop * 3, wood: 400 + S.pop * 2, stone: 400 + S.pop * 4 };
    S.center = { x: S.P.core.x + 0.5, y: S.P.core.y + 0.5 };
    if (e === 0) { for (let i = 0; i < 2; i++) { const s = findSite(S, 'shelter'); if (s) addBuilding(S, 'shelter', s.x, s.y, true); } continue; }
    for (let k = 0; k < 40; k++) renew(S, true);
    for (let i = 0; i < 900; i++) { recount(S); if (!plan(S, true)) break; }
    for (let k = 0; k < 60; k++) infrastructure(S, 6);
    // the land around a growing city has been logged: clear the plain near the centre in proportion to the era
    const r = [0, 6, 10, 15, 21, 27, 31][e];
    for (let t = 0; t < N * N; t++) { const x = t % N, y = (t / N) | 0, d = dist(x, y, S.P.core.x, S.P.core.y); if (W.tree[t] && S.P.zone[t] !== Z.PARK && d < r * (0.75 + hash2(x, y, 5) * 0.5) && (S.P.city[t] || S.P.zone[t] === Z.AGRI && e >= 2)) { W.tree[t] = 0; W.clearedYear[t] = S.year - 30; } }
    // from the 1980s, lots along paved streets are cleared too (a few street trees are kept)
    if (e >= 4) for (let t = 0; t < N * N; t++) { if (!W.tree[t] || !S.P.city[t] || S.P.zone[t] === Z.PARK || hash2(t, 7, 3) < 0.12) continue; const x = t % N, y = (t / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2], [-2, 0], [0, -2]]) if (inb(x + dx, y + dy) && W.road[idx(x + dx, y + dy)] >= 4) { W.tree[t] = 0; W.clearedYear[t] = S.year - 30; break; } }
    // paths worn in the first eras
    if (e <= 1) for (let k = 0; k < 24; k++) paths(S);
  }
  // parks keep (and plant) their trees; occupancy, satisfaction and the centre are recomputed by one ordinary month
  for (const b of active(S, 'park')) for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) { /* the park sprite draws its own trees */ }
  recount(S); S.eraUp = 0; S.stage = Math.max(S.stage, [0, 1, 2, 3, 4, 5, 6][target]);
  for (const b of S.buildings) { b.cond = Math.max(b.cond, 0.75 + hash2(b.id, 3) * 0.25); if (!b.ruined) b.abandoned = false; }
  S.hist = []; recordHist(S); W.ver++;
  logEv(S, 'era', `Showcase: the valley as a ${ERAS[target].name} civilization (developer view).`);
  return S;
}
function recount(S) { let cap = S.era <= 1 ? CAVE_CAP : 0; for (const b of active(S)) if (BT[b.type].dwelling && (b.era || 0) <= Math.max(2, S.era + 1)) cap += capOf(b); S.capHousing = cap; }

// ------------------------------------------------------------------ summaries for the UI, tests and saves
export function recordHist(S) { S.hist.push({ year: S.year, pop: Math.round(S.pop), food: Math.round(S.res.food), forest: +forestCover(S).toFixed(2), stage: S.stage, civ: S.civ.n, era: S.era }); if (S.hist.length > 2000) S.hist.shift(); }
export function summary(S) {
  const live = active(S), pop = Math.floor(S.pop);
  let status = S.civ.status === 'gap' ? 'Abandoned' : STAGES[S.stage];
  const h = S.hist, past = h[Math.max(0, h.length - 21)];
  if (S.civ.status === 'living' && past && S.stage >= 1 && S.pop < past.pop * 0.7 && S.year - past.year >= 10) status += ' (declining)';
  return { year: S.year, month: S.month, season: SEASONS[seasonOf(S.month)], pop, stage: S.stage, status, civ: S.civ.n, civName: S.civ.name || civName(S.seed, S.civ.n),
    civAge: S.civ.status === 'living' ? S.year - S.civ.start : 0, worldAge: S.year - 1, worldYear: S.year, civGen: S.civ.n, morph: MORPH_NAME[(S.P && S.P.morph) || 'legacy'], sinceEnd: S.civ.status === 'gap' ? S.year - (S.civ.end || S.year) : 0, era: S.era, eraName: S.civ.status === 'gap' ? 'Wilderness' : ERAS[S.era].name, knowledge: Math.floor(S.K),
    res: { food: Math.floor(S.res.food), wood: Math.floor(S.res.wood), stone: Math.floor(S.res.stone) }, cap: S.cap, imports: Math.round(S.imports || 0),
    stability: S.stability, water: S.sat.water, housing: S.capHousing || 0, forest: forestCover(S), buildings: live.length, ruins: S.buildings.filter(b => b.ruined && !b.gone).length, droughtLeft: S.droughtLeft,
    rail: S.infra.rail, highway: S.infra.hwy, airport: S.infra.apt };
}
export function describeTile(S, x, y) {
  const W = S.world, P = S.P, t = idx(x, y), L = [], nm = ['Grass', 'Water', 'Rock', 'Mountain'][W.ground[t]];
  L.push(`${nm} (${x}, ${y})${P.zone[t] ? ' · ' + ZNAME[P.zone[t]] : ''}`);
  if (x === W.cave.x && y === W.cave.y) L.push(S.era >= 3 ? 'The ancestral cave: an archaeological site, where the first people lived' : 'A cave: the first people sheltered here');
  if (W.stream[t]) L.push('A mountain stream; it falls into the valley as a waterfall');
  if (W.ground[t] === G.WATER) { if (W.bridge[t]) L.push(`A ${['', 'wooden', 'wooden', 'stone', 'iron', 'concrete', 'cable-stayed', 'skyway'][W.bridge[t]]} bridge`); if (W.rail[t]) L.push('A railway bridge'); return L; }
  if (W.ground[t] === G.MOUNT) return L;
  L.push(`Fertility ${(W.fert[t] * 100) | 0}%, soil health ${(W.soil[t] * 100) | 0}%`);
  if (W.tree[t]) L.push(`Forest, canopy ${W.tree[t]}/3`);
  if (W.ground[t] === G.ROCK) L.push(W.quarried[t] ? 'A quarry pit: the stone is worked out' : `Stone remaining: ${W.stone[t]}`);
  if (W.clearedYear[t] > -9000) L.push(`Trees last cleared in year ${W.clearedYear[t]}`);
  if (W.burntYear[t] > -9000) L.push(`Scorched by wildfire in year ${W.burntYear[t]}`);
  if (W.flood[t]) L.push(`Reached by floods ${W.flood[t]} time${W.flood[t] > 1 ? 's' : ''}`);
  if (W.farmed[t]) L.push(W.farmed[t] === 2 ? `Abandoned field (last farmed year ${W.farmedYear[t]})` : `Field, farmed since year ${W.farmedYear[t]}`);
  if (W.road[t]) L.push(['', 'Worn footpath', 'Dirt road', 'Cobbled street', 'Macadam road', 'Asphalt street', 'Modern avenue', 'Smart street'][W.road[t]]);
  if (W.rail[t]) L.push(W.rail[t] === 2 ? 'Elevated railway' : 'Railway line');
  if (W.hwy[t]) L.push('Elevated highway');
  if (W.apt[t]) L.push(W.apt[t] === 2 ? 'Airport runway' : 'Airport');
  const b = W.bld[t] >= 0 ? S.buildings[W.bld[t]] : null;
  if (b) L.push(`${nameOf(b)[0].toUpperCase() + nameOf(b).slice(1)} (${ERAS[b.era || 0].short})${b.done ? '' : ' (under construction ' + Math.round(b.progress * 100) + '%)'}${b.razing ? ' (being demolished)' : ''}, built year ${b.built ?? b.started}, condition ${(b.cond * 100) | 0}%${b.abandoned ? ', abandoned' : ''}${capOf(b) ? `, home to ${Math.round(b.occ)}` : ''}`);
  else if (W.lastBld[t] >= 0) { const o = S.buildings[W.lastBld[t]]; if (o && o.gone) L.push(`Site of a demolished ${nameOf(o)} (built year ${o.built}, pulled down year ${o.goneYear})`); else if (o && o.ruined) L.push(`${W.ruin[t] === 2 ? 'Foundations' : 'Ruins'} of a ${nameOf(o)} (civilization ${o.civ}, ${ERAS[o.era || 0].short}, built year ${o.built}, fell year ${o.ruinedYear})`); }
  return L;
}
export function stateHash(S) { let h = 2166136261; const mix = v => { h ^= v | 0; h = Math.imul(h, 16777619) >>> 0; }; mix(S.t); mix(S.pop * 1000); mix(S.res.food * 100); mix(S.res.wood * 100); mix(S.res.stone * 100); mix(S.buildings.length); mix(S.era); mix(S.K * 10); for (const k of ['tree', 'road', 'farmed', 'bld', 'ruin', 'rail']) { const a = S.world[k]; for (let i = 0; i < a.length; i += 3) mix(a[i]); } return h >>> 0; }
// Saves. Schema 3 = the 80x80 coastal map (milestone 3). `snapshot` gives plain data with typed arrays (IndexedDB stores them natively);
// `serialize` gives JSON (export, tests). Both restore through `restore`, which rebuilds the plan and checks every array's size.
export const SAVE_SCHEMA = 4;   // 3 = the 80x80 coastal map (milestone 3); 4 adds plan parameters, road generations, mining, the activity ledger
export function snapshot(S) { return { ...S, v: SAVE_SCHEMA, N, R: S.R.get(), world: { ...S.world } }; }
export function restore(o) {
  if (!o || typeof o !== 'object') throw new Error('not a saved world');
  if (typeof structuredClone === 'function') o = structuredClone(o);   // a restored world never shares objects with its source
  if (!o.v || o.v < 3) throw new Error(o.v === 2 || !o.N ? 'a save of the earlier 64x64 prototype: it cannot continue on the coastal map' : `old save format ${o.v}`);
  if (o.v > SAVE_SCHEMA) throw new Error(`a save from a newer version (${o.v})`);
  if (o.N !== N) throw new Error(`map size ${o.N} does not match ${N}`);
  if (!o.world || !Array.isArray(o.buildings) || !o.civ || !o.R) throw new Error('incomplete save');
  const proto = createWorld(o.seed), W = {};
  for (const k of Object.keys(proto)) {
    if (ArrayBuffer.isView(proto[k])) { const src = o.world[k]; if (src === undefined) { W[k] = proto[k]; continue; } if (src.length !== proto[k].length) throw new Error(`world.${k} has ${src.length} entries, expected ${proto[k].length}`); W[k] = proto[k].constructor.from(src); }
    else W[k] = o.world[k] !== undefined ? o.world[k] : proto[k];
  }
  const migrated = o.v < SAVE_SCHEMA;
  const S = { ...o, v: SAVE_SCHEMA, world: W, R: rng(1), milestones: o.milestones || [], ledger: o.ledger || [] }; S.R.set(o.R);
  if (migrated) { for (let t = 0; t < N * N; t++) if (W.road[t] > 0 && !W.roadGen[t]) W.roadGen[t] = S.civ.n; S.migratedFrom = o.v; }   // schema 3 -> 4: every generation so far used the founding layout (legacy plan)
  attachPlan(S);
  for (const b of S.buildings) if (!b || typeof b.x !== 'number' || !BT[b.type]) throw new Error('a building in the save is damaged');
  return S;
}
export function serialize(S) {
  const o = snapshot(S), w = {}; for (const k of Object.keys(o.world)) w[k] = ArrayBuffer.isView(o.world[k]) ? Array.from(o.world[k]) : o.world[k];
  return JSON.stringify({ ...o, world: w });
}
export function deserialize(json) { return restore(JSON.parse(json)); }
