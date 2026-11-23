// Deterministic tests for the civilization simulation (Node only, no packages). Run: node tests/sim.test.mjs
import { createSim, step, runYears, runMonths, summary, stateHash, serialize, deserialize, describeTile, forestCover, developTo, eraConditions, snapshot, restore, SAVE_SCHEMA, planOf } from '../src/sim.js';
import { makePlan, planFingerprint, jaccard } from '../src/plan.js';
import { Z } from '../src/plan.js';
import { N, G, createWorld, idx } from '../src/world.js';
import { ERAS } from '../src/eras.js';
import { outdoorShare, activityMix, visibleBase } from '../src/life.js';
import { createCrowd, updateCrowd } from '../src/people.js';
const clamp0 = v => Math.max(0, Math.min(N - 1, v));
import { BT } from '../src/buildings.js';

let fails = 0;
const check = (name, ok, info) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); if (!ok) fails++; };
const count = (a, f) => { let n = 0; for (let i = 0; i < a.length; i++) if (f(a[i], i)) n++; return n; };
const finite = S => [S.pop, S.stability, ...Object.values(S.res)].every(Number.isFinite);

// ---- determinism and time independence
{
  const a = createSim(5), b = createSim(5), c = createSim(6); runYears(a, 300); runYears(b, 300); runYears(c, 300);
  check('determinism: the same seed gives the same history', stateHash(a) === stateHash(b), [stateHash(a), stateHash(b)]);
  check('determinism: a different seed gives a different history', stateHash(a) !== stateHash(c));
  const d = createSim(5); for (let i = 0; i < 300; i++) { runMonths(d, 7); runMonths(d, 5); }   // stepping in uneven chunks (as different frame rates would) changes nothing
  check('time: the result does not depend on how the steps are batched (frame-rate independent)', stateHash(a) === stateHash(d));
}
// ---- invariants over long runs
{
  const seeds = [1, 2, 3, 4, 5, 6], res = [];
  for (const sd of seeds) {
    const S = createSim(sd); let ok = true, maxPop = 0, minRes = 1e9, consistent = true;
    for (let y = 0; y < 800 && ok; y++) {
      runYears(S, 1); ok = finite(S) && S.pop >= 0 && S.pop < 20000 && Object.values(S.res).every(v => v >= 0); maxPop = Math.max(maxPop, S.pop);
      if (y % 40 === 0) { const W = S.world; for (let t = 0; t < N * N; t++) { if (W.bld[t] >= 0) { const b = S.buildings[W.bld[t]]; if (!b || b.ruined || t % N < b.x || t % N >= b.x + b.w) consistent = false; } if (W.ground[t] === G.WATER && (W.bld[t] >= 0 || W.tree[t])) consistent = false; } }
    }
    res.push({ sd, ok, consistent, maxPop: Math.round(maxPop), civ: S.civ.n, buildings: S.buildings.length });
  }
  check('invariants: finite, non-negative, bounded, footprints consistent (6 seeds x 800 years)', res.every(r => r.ok && r.consistent), res);
}
// ---- development depends on conditions, not on time
{
  const good = [1, 2, 3].map(sd => { const S = createSim(sd); runYears(S, 120); return S.stage; });
  check('progress: with fertile land the settlement reaches village or town within 120 years', good.filter(s => s >= 2).length >= 2, good);
  const poor = createSim(1); poor.world.fert.fill(0.02); for (let t = 0; t < N * N; t++) poor.world.soil[t] = 0.3; runYears(poor, 300);
  check('progress: barren land keeps it small however long it waits (conditions, not elapsed time)', poor.stage <= 1 && poor.pop < 60, { stage: poor.stage, pop: Math.round(poor.pop) });
  const S = createSim(2); runYears(S, 80); const a = summary(S);
  check('functional buildings: houses shelter people, farms feed, storage raises caps, wells give water, workshops raise output',
    S.buildings.some(b => b.type === 'house' && b.done && b.occ > 0) && S.buildings.some(b => b.type === 'farm' && b.done && b.yield > 0) && S.cap.food > 80 && S.buildings.some(b => b.type === 'well' && b.done) && S.buildings.some(b => b.type === 'workshop' && b.done) && S.capHousing > 20,
    { cap: S.cap, housing: S.capHousing, types: [...new Set(S.buildings.filter(b => b.done).map(b => b.type))] });
}
// ---- the land remembers
{
  const S = createSim(3); runYears(S, 120); const W = S.world, cleared = [];
  for (let t = 0; t < N * N; t++) if (W.clearedYear[t] > -9000 && W.tree[t] === 0 && W.bld[t] < 0 && W.ground[t] === G.GRASS) cleared.push(t);
  runYears(S, 10); const still = cleared.filter(t => W.tree[t] === 0).length;
  check('memory: harvested forest stays depleted (logging removes trees, regrowth is slow)', S.stats.cut > 50 && cleared.length > 5 && still / cleared.length > 0.7, { cut: S.stats.cut, cleared: cleared.length, stillBare: still });
  const roads = count(W.road, v => v > 0), fields = count(W.farmed, v => v > 0);
  check('memory: roads and fields exist and are kept in the world', roads > 5 && fields > 9, { roads, fields });
  // force the end of the settlement and see what the land keeps
  const beforeB = S.buildings.filter(b => b.done && !b.ruined).length; S.pop = 0.2; runYears(S, 1); const status = S.civ.status;
  S.gapLeft = 12 * 90; runYears(S, 70);
  const ruins = count(W.ruin, v => v > 0), abandonedFields = count(W.farmed, v => v === 2), roads2 = count(W.road, v => v > 0);
  check('collapse: the civilization ends, buildings are left to decay into ruins (not erased)', status === 'gap' && S.stats.collapsed > 0 && ruins > 5 && S.buildings.filter(b => b.ruined).length > beforeB * 0.3, { status, collapsed: S.stats.collapsed, ruinTiles: ruins, before: beforeB });
  check('memory: abandoned fields and roads remain visible', abandonedFields > 0 && roads2 >= roads, { abandonedFields, roads, roads2 });
  check('memory: nature reclaims (the forest regrows on abandoned land)', forestCover(S) >= 0.3 || count(W.tree, v => v > 0) > 40, { forest: forestCover(S).toFixed(2) });
  const t0 = (() => { for (let t = 0; t < N * N; t++) if (W.ruin[t]) return t; return -1; })(); const lines = describeTile(S, t0 % N, (t0 / N) | 0);
  check('inspection: a ruin can be asked what it was', lines.some(l => /Ruins|Foundations/.test(l)), lines);
}
// ---- inheritance: a new civilization arrives, finds the ruins and builds on them
{
  const out = [];
  for (const sd of [1, 2, 3, 4]) {
    const S = createSim(sd); runYears(S, 100); S.pop = 0.2; runYears(S, 1); S.gapLeft = 12 * 40; runYears(S, 45);
    const n = S.civ.n; runYears(S, 120);
    const reused = S.buildings.filter(b => b.civ === 2 && b.reuse > 0).length, onRuins = S.log.some(l => /foundations of an older/.test(l.text)), salv = S.stats.salvaged;
    out.push({ sd, civ: S.civ.n, reused, salv: Math.round(salv), hasFarms: S.unlocked.farming });
  }
  check('inheritance: a second civilization arrives and reuses old foundations in most worlds', out.every(o => o.civ >= 2) && out.filter(o => o.reused > 0).length >= 3, out);
  check('inheritance: newcomers recognise the old fields (farming is known from the start)', out.every(o => o.hasFarms));
}
// ---- environment and events
{
  const tot = { floods: 0, fires: 0, droughts: 0, plagues: 0 }; let floodMarks = 0, burntSeen = 0, declines = 0;
  for (const sd of [1, 2, 3, 4, 5, 6]) { const S = createSim(sd); let peak = 0, dec = false; for (let y = 0; y < 700; y++) { runYears(S, 1); peak = Math.max(peak, S.pop); if (peak > 60 && S.pop < peak * 0.55) dec = true; } for (const k of Object.keys(tot)) tot[k] += S.stats[k]; floodMarks += count(S.world.flood, v => v > 0); burntSeen += count(S.world.burntYear, v => v > -9000); if (dec) declines++; }
  check('events: floods, fires and droughts all occur over a few centuries', tot.floods > 3 && tot.fires > 3 && tot.droughts > 3, tot);
  check('events: floods leave permanent marks, fires leave scorched ground records', floodMarks > 20 && burntSeen > 20, { floodMarks, burntSeen });
  check('decline: populations rise and fall (a >45% fall from the peak happens in most worlds)', declines >= 3, { declines });
}
// ---- save and load
{
  const a = createSim(9); runYears(a, 150); const b = deserialize(serialize(a)); check('save: a world round-trips exactly', stateHash(a) === stateHash(b));
  runYears(a, 60); runYears(b, 60); check('save: a loaded world continues identically', stateHash(a) === stateHash(b), [stateHash(a), stateHash(b)]);
}
// ---- starting point
{
  const S = createSim(1), a = summary(S);
  check('start: 10 settlers, a shelter, food, a forest, water and room to grow', Math.round(S.pop) === 10 && S.buildings.length === 1 && a.res.food > 0 && S.forest0 > 100 && S.world.ground.some(g => g === G.WATER) && S.world.fert.some(f => f > 0.8));
}

// ================================================================ the seven civilization stages (visual and simulation evolution)
const SHOWCASE = 10;   // the showcase world (src/main.js SHOWCASE_SEED)
const cnt = (S, t) => S.buildings.filter(b => b.type === t && b.done && !b.ruined).length;
{
  // the showcase world's first civilization climbs all seven stages by its own rules, entering each only when its conditions hold
  const S = createSim(SHOWCASE); const entered = []; let violated = 0, prev = 0;
  for (let m = 0; m < 12 * 420; m++) { step(S); if (S.era > prev && S.civ.n === 1) { entered.push([S.era, S.year]); if (!eraConditions(S, S.era).ok) violated++; } prev = S.era; }
  const order = entered.map(e => e[0]);
  check('eras: the showcase world passes through all seven stages in order (prehistoric -> cyberpunk)', [1, 2, 3, 4, 5, 6].every((e, i) => order[i] === e), entered);
  check('eras: each era is entered only when its conditions hold (population, knowledge, infrastructure, stability)', violated === 0, { violated });
  check('eras: progression takes centuries, not a timer (cyberpunk after year 150)', entered.length >= 6 && entered[5][1] > 150, entered.map(e => e[1]));
  const yrs = [1, 2, 3, 4, 8].map(sd => { const T = createSim(sd); runYears(T, 300); const e = T.eras.find(e => e.era === 3 && e.civ === 1); return e ? e.year : null; });
  check('eras: different worlds industrialise at different times (or not at all)', new Set(yrs).size >= 3, yrs);
  const poor = createSim(1); poor.world.fert.fill(0.02); for (let t = 0; t < N * N; t++) poor.world.soil[t] = 0.3; runYears(poor, 300);
  check('eras: a barren valley never leaves the earliest stages', poor.era <= 1 && poor.civs.every(c => (c.maxEra || 0) <= 1), { era: poor.era, civs: poor.civs.map(c => c.maxEra) });
}
{
  // districts and transport in a modern city grown by the simulation (no showcase shortcuts)
  const S = createSim(SHOWCASE); runYears(S, 260); const P = S.P, W = S.world, live = S.buildings.filter(b => b.done && !b.ruined);
  const zoneOf = b => P.zone[(b.y + 1) * N + b.x + 1];
  const farmsOut = live.filter(b => b.type === 'farm' && zoneOf(b) !== Z.AGRI && zoneOf(b) !== Z.AIR).length;
  const factOut = live.filter(b => b.type === 'factory' && zoneOf(b) !== Z.IND).length, towerOut = live.filter(b => b.type === 'tower' && ![Z.DOWN, Z.COM].includes(zoneOf(b))).length;
  check('districts: farms stay in the agricultural district, factories in the industrial district, towers downtown', farmsOut === 0 && factOut === 0 && towerOut === 0, { era: S.era, farmsOut, factOut, towerOut, farms: cnt(S, 'farm'), factories: cnt(S, 'factory'), towers: cnt(S, 'tower') });
  const westFarms = live.filter(b => b.type === 'farm' && b.x + 1.5 < W.riverX[b.y + 1]).length, eastCity = live.filter(b => b.type !== 'farm' && b.x > W.riverX[b.y]).length, cityAll = live.filter(b => b.type !== 'farm').length;
  check('districts: farmland on one side of the river, the city on the other', westFarms === cnt(S, 'farm') && eastCity / cityAll > 0.97, { westFarms, farms: cnt(S, 'farm'), eastCity, cityAll });
  const dt = live.filter(b => zoneOf(b) === Z.DOWN && ['tower', 'office', 'landmark'].includes(b.type)).length, res = live.filter(b => zoneOf(b) === Z.RES && ['tower', 'office'].includes(b.type)).length;
  check('districts: downtown is the vertical core (towers and offices), not the residential edge', dt > res && dt >= 4, { downtownTall: dt, residentialTall: res });
  const roads = []; for (let t = 0; t < N * N; t++) if (W.road[t] >= 2) roads.push(t);
  const seen = new Set([roads[0]]), q = [roads[0]]; while (q.length) { const t = q.pop(), x = t % N, y = (t / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = (y + dy) * N + x + dx; if (x + dx >= 0 && y + dy >= 0 && x + dx < N && y + dy < N && W.road[u] >= 2 && !seen.has(u)) { seen.add(u); q.push(u); } } }
  const edges = roads.filter(t => t % N === 0 || t % N === N - 1 || ((t / N) | 0) === N - 1).length, bridges = roads.filter(t => W.ground[t] === G.WATER).length;
  check('transport: one connected street network that reaches the map edges and crosses the river', seen.size / roads.length > 0.9 && edges >= 4 && bridges >= 2, { roads: roads.length, connected: seen.size, edges, bridges });
  let off = 0, rails = 0, hwy = 0; for (let t = 0; t < N * N; t++) { if (W.rail[t]) { rails++; if (!P.railC[t]) off++; } if (W.hwy[t]) { hwy++; if (!P.hwyC[t]) off++; } }
  check('transport: railways, the elevated highway and the airport are built on their corridors', rails > 60 && off === 0 && hwy > 40 && S.infra.apt > 60 && cnt(S, 'station') === 1, { era: S.era, rails, hwy, apt: S.infra.apt, off });
  check('transport: trade over the railway, highway and airport feeds the city', S.importCap > S.pop * 0.3 && S.imports > 0, { importCap: Math.round(S.importCap), imports: Math.round(S.imports), pop: Math.round(S.pop) });
}
{
  // the developer stage selector builds each stage with the simulation's own planner, and the world keeps running from there
  const out = []; let ok = true;
  for (let e = 0; e < 7; e++) {
    const S = createSim(SHOWCASE); developTo(S, e);
    const live = S.buildings.filter(b => b.done && !b.ruined), maxEra = Math.max(...live.map(b => b.era));
    const big = live.filter(b => ['tower', 'landmark', 'office', 'apartment', 'factory'].includes(b.type)).length;
    const want = [['shelter'], ['house', 'farm'], ['house', 'temple', 'market'], ['factory', 'station', 'apartment'], ['office', 'apartment', 'landmark'], ['tower', 'landmark', 'office'], ['tower', 'landmark', 'port']][e];
    const has = want.every(t => live.some(b => b.type === t && (b.era === e || t === 'temple')));
    let fine = true; try { runYears(S, 5); fine = [S.pop, S.stability, ...Object.values(S.res)].every(Number.isFinite) && S.era >= e - 1; } catch (err) { fine = false; }
    out.push({ stage: e + 1, era: S.era, maxEra, has, big, fine }); if (!has || !fine || maxEra !== e) ok = false;
  }
  check('stage selector: every stage is built with its own architecture and the simulation runs on from it', ok, out);
  const tall = out.map(o => o.big); check('density: the city grows denser and taller with each stage', tall[3] > tall[2] && tall[5] >= tall[4] * 0.8 && tall[6] > 0, tall);
}
{
  // collapse is a process, and a new people inherits the ruins of 2088
  const S = createSim(SHOWCASE); runYears(S, 620);
  const ended = S.civs.find(c => c.n === 1), next = S.civ.n >= 2;
  const ruinsOf2088 = S.buildings.filter(b => b.ruined && !b.gone && b.civ === 1 && b.era >= 5).length;
  check('collapse: the cyberpunk civilization declines and ends, and a new people arrives among its ruins', !!ended && ended.maxEra === 6 && next && ruinsOf2088 > 0 && S.log.some(l => /cyberpunk civilization falls silent/i.test(l.text)), { end: ended && ended.end, maxEra: ended && ended.maxEra, civ: S.civ.n, ruinsOf2088 });
}
// ------------------------------------------------------------------ milestone 3: coast, daily life, celebrations, age and era, persistence
{
  // geography: mountains along the back, the open sea along the front, the river reaches the sea; the same land in every era
  for (const seed of [7, 10, 3]) {
    const W = createWorld(seed); let back = 0, front = 0, sea = 0, land = 0;
    for (let x = 0; x < N; x++) { if (W.ground[idx(x, 2)] === G.MOUNT) back++; if (W.sea[idx(x, N - 3)]) front++; }
    for (let t = 0; t < N * N; t++) { if (W.sea[t]) sea++; else if (W.ground[t] !== G.MOUNT && W.ground[t] !== G.WATER) land++; }
    // the river: flood fill through river water from below the falls must reach the sea
    const start = idx(Math.floor(W.riverX[W.foot[W.src] + 1]), W.foot[W.src] + 1), seen = new Uint8Array(N * N), q = [start]; seen[start] = 1; let reached = false;
    while (q.length) { const t = q.pop(); if (W.sea[t]) { reached = true; break; } const x = t % N, y = (t / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = idx(x + dx, y + dy); if (x + dx < 0 || y + dy < 0 || x + dx >= N || y + dy >= N || seen[u] || W.ground[u] !== G.WATER) continue; seen[u] = 1; q.push(u); } }
    check(`geography (seed ${seed}): mountains along one side, the open sea along the opposite side, the river flows into the sea, room for city and farms`, back >= N * 0.9 && front === N && sea / (N * N) > 0.18 && reached && land > 2800, { back, front, seaShare: +(sea / N / N).toFixed(2), reached, land });
  }
  const S0 = createSim(10), g0 = S0.world.ground.slice(), s0 = S0.world.sea.slice(); developTo(S0, 6);
  let diff = 0; for (let t = 0; t < N * N; t++) if (S0.world.sea[t] !== s0[t] || (g0[t] === G.WATER) !== (S0.world.ground[t] === G.WATER) || (g0[t] === G.MOUNT) !== (S0.world.ground[t] === G.MOUNT)) diff++;
  check('geography: the coast, the river and the mountains are the same in the cyberpunk era as in the cave age', diff === 0, { diff });
  // the coast through the eras: jetties, then quays and the harbour; ships need it
  const SE = createSim(10); developTo(SE, 2); const jet = SE.world.dock.reduce((a, v) => a + (v > 0), 0); developTo(SE, 4); const quays = SE.infra.dock;
  check('coast: fishing jetties in the early eras, a harbour of quays from the industrial era', jet >= 1 && jet <= 3 && quays >= 12, { jetties: jet, quays });
  // the medieval landmark: the temple complex stands on its block beside the old core
  const SM = createSim(10); developTo(SM, 2); const tb = SM.P.templeBlock, tmp = SM.buildings.find(b => b.type === 'temple' && b.done);
  check('medieval: the grand temple complex stands at the heart of the town (its reserved block beside the old core)', !!tmp && tmp.x === tb.x && tmp.y === tb.y && Math.hypot(tb.x + 2 - SM.P.core.x, tb.y + 2 - SM.P.core.y) < 8, { temple: tmp && [tmp.x, tmp.y], block: tb && [tb.x, tb.y] });
  // celebrations come from simulation milestones (completions), with the right kind for the era
  const SC = createSim(SHOWCASE); runYears(SC, 300);
  const kinds = SC.milestones.map(m => `${m.why}:${m.kind}:${m.era}`), log = SC.log.filter(l => l.kind === 'milestone').length;
  const okKinds = SC.milestones.every(m => m.kind === (m.era >= 6 ? 'lasers' : m.era >= 4 ? 'fireworks' : 'lanterns'));
  check('celebrations: completions of the temple, landmarks, the first skyscraper and the skyport are recorded as milestones (lanterns, fireworks, lasers by era)', SC.milestones.some(m => m.why === 'landmark' && m.kind === 'fireworks') && SC.milestones.some(m => m.kind === 'lasers') && SC.milestones.some(m => m.why === 'temple') && okKinds && log > 0, kinds.slice(0, 12));
  check('celebrations: ordinary buildings do not trigger them', SC.milestones.every(m => ['landmark', 'temple', 'first-tower', 'skyport', 'festival'].includes(m.why)), [...new Set(SC.milestones.map(m => m.why))]);
  // age and era are different things; neither is a calendar year
  const SA = createSim(SHOWCASE); runYears(SA, 700); const sa = summary(SA);
  check('age and era: the civilization age counts this people\'s years in the valley (it restarts with a new people); the world age keeps counting; the era is separate', SA.civ.n >= 2 && sa.civAge === SA.year - SA.civ.start && sa.worldAge === SA.year - 1 && sa.civAge < sa.worldAge && typeof sa.civName === 'string' && sa.civName.length >= 3, { civ: SA.civ.n, civAge: sa.civAge, worldAge: sa.worldAge, era: sa.eraName, name: sa.civName });
  check('age and era: the final era is named Cyberpunk (2088 is a visual reference, not a calendar year)', ERAS[6].name === 'Cyberpunk' && !ERAS.some(e => /\b20\d\d\b/.test(e.name)), ERAS.map(e => e.name));
}
{
  // saves: schema 3, exact round trips through the plain snapshot (IndexedDB) and JSON (export), validation, older saves refused clearly
  const a = createSim(9); runYears(a, 220); a.milestones.push({ id: 1, kind: 'lanterns', why: 'temple', t: a.t, year: a.year, era: 2, name: 'x' });
  const snap = snapshot(a), b = restore(snap), c = deserialize(serialize(a));
  check('save: schema 3 with the map size; snapshot and JSON both restore the exact world (terrain, buildings, chronicle, milestones, RNG)', snap.v === SAVE_SCHEMA && snap.N === N && stateHash(b) === stateHash(a) && stateHash(c) === stateHash(a) && b.milestones.length === a.milestones.length && b.log.length === a.log.length && ArrayBuffer.isView(snap.world.road), { v: snap.v, N: snap.N });
  runYears(a, 80); runYears(b, 80); runYears(c, 80); check('save: restored worlds continue identically (deterministic continuation)', stateHash(a) === stateHash(b) && stateHash(a) === stateHash(c));
  let e1 = '', e2 = '', e3 = ''; try { restore({ v: 2, seed: 7, world: {}, buildings: [], civ: {} }); } catch (e) { e1 = e.message; }
  try { const s = snapshot(createSim(3)); s.world = { ...s.world, road: new Uint8Array(5) }; restore(s); } catch (e) { e2 = e.message; }
  try { const s = snapshot(createSim(3)); s.buildings = [{ type: 'nonsense' }]; restore(s); } catch (e) { e3 = e.message; }
  check('save: an earlier prototype save, a damaged array and a damaged building are all refused with a clear reason (never loaded half-way)', /earlier 64x64 prototype/.test(e1) && /road/.test(e2) && /building/.test(e3), [e1, e2, e3]);
}
{
  // daily schedules (life.js): era-appropriate rhythms
  const out = (e, h) => outdoorShare(e, h), mixAt = (e, h) => activityMix(e, h);
  check('schedule: industrial and later cities commute at 7-9 and 17-19; earlier peoples do not commute', [3, 4, 5, 6].every(e => (mixAt(e, 8).commute || 0) > 0.2 && (mixAt(e, 18).commute || 0) > 0.2 && (mixAt(e, 13).commute || 0) < 0.1) && [0, 1, 2].every(e => !mixAt(e, 8).commute), [3, 4, 5, 6].map(e => +(mixAt(e, 8).commute || 0).toFixed(2)));
  check('schedule: prehistoric people gather at the fire at night; farmers are in the fields by day; the medieval town has market days', (mixAt(0, 21).fire || 0) > 0.4 && (mixAt(1, 10).farm || 0) > 0.2 && (mixAt(2, 11).market || 0) > 0.2, { fire: mixAt(0, 21).fire, farm: mixAt(1, 10).farm, market: mixAt(2, 11).market });
  check('schedule: most people are indoors late at night, except in the cyberpunk city where nightlife peaks', [1, 2, 3, 4, 5].every(e => out(e, 2) < 0.15) && out(6, 23.5) > 0.7 && (mixAt(6, 23.5).nightlife || 0) > 0.2, [out(4, 2), out(6, 23.5)]);
  check('schedule: the visible crowd follows the population (more people, more visible people, up to a rendering budget)', visibleBase(5, 500) < visibleBase(5, 3000) && visibleBase(5, 3000) <= visibleBase(5, 20000) && visibleBase(0, 12) === 12, [visibleBase(5, 500), visibleBase(5, 3000), visibleBase(5, 20000)]);
  // the visible crowd in Node (people.js is DOM-free): activities by era, walkers on walkable ground, and the hour changes the crowd
  const crowdAt = (era, hour, secs = 20) => { const S = createSim(SHOWCASE); developTo(S, era); const C = createCrowd(); for (let i = 0; i < secs * 5; i++) updateCrowd(C, S, 0.2, 1, hour); return [S, C]; };
  const [S1, C1] = crowdAt(1, 10), [S3, C3] = crowdAt(3, 8), [S6, C6] = crowdAt(6, 22), [S4a, C4a] = crowdAt(4, 8), [S4b, C4b] = crowdAt(4, 3);
  const acts = C => { const m = {}; for (const a of C.list) m[a.act] = (m[a.act] || 0) + 1; return m; };
  check('people: farmers in the settlement fields, factory workers and commuters in the industrial town, robots and nightlife in the cyberpunk city', (acts(C1).farm || 0) > 3 && ((acts(C3).factory || 0) + (acts(C3).commute || 0)) > 10 && (acts(C6).robot || 0) > 5 && (acts(C6).nightlife || 0) > 5, { s: acts(C1), i: acts(C3), c: acts(C6) });
  const W4 = S4a.world; let bad = 0, walking = 0; for (const a of C4a.list) { if (a.state !== 'go') continue; walking++; const t = idx(clamp0(Math.floor(a.x)), clamp0(Math.floor(a.y))); const bi = W4.bld[t]; if (W4.ground[t] === G.MOUNT || (W4.ground[t] === G.WATER && !W4.bridge[t] && !W4.dock[t]) || (bi >= 0 && !['farm', 'park'].includes(S4a.buildings[bi].type) && a.alpha > 0.5)) bad++; }
  check('people: walkers keep to streets, sidewalks and open ground (not through buildings, water or mountains)', walking > 50 && bad <= walking * 0.03, { walking, bad, routed: C4a.stats.routed });
  check('people: the morning rush fills the streets; at 3 am the 1980s city is quiet', C4a.list.length > 150 && C4b.list.length < C4a.list.length * 0.3, { morning: C4a.list.length, night: C4b.list.length });
}
// ------------------------------------------------------------------ milestone 4: procedural diversity, continuous world history, time utilisation
const median = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
const setOf = (S, pred) => { const o = new Set(); for (const b of S.buildings) if (b.done && !b.ruined && pred(b)) o.add(b.x * 1000 + b.y); return o; };
{
  // ---- procedural diversity: ten consecutive generations on the same fixed geography
  for (const seed of [10, 3]) {
    const W0 = createWorld(seed), fps = [], plans = [];
    for (let g = 1; g <= 10; g++) { const pr = planOf(seed, g); plans.push(pr); fps.push(planFingerprint(makePlan(W0, pr))); }
    const sims = [], sims2 = []; for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) { sims.push(jaccard(fps[i].streets, fps[j].streets)); sims2.push(jaccard(fps[i].down, fps[j].down)); }
    const distinct = f => new Set(fps.map(f)).size;
    check(`diversity (seed ${seed}): 10 generations plan different cities (morphologies, centres, railway corridors, stations, street networks)`, new Set(plans.map(p => p.morph)).size >= 4 && distinct(f => f.core.join()) >= 6 && distinct(f => f.xR) >= 4 && distinct(f => f.station && f.station.join()) >= 6 && median(sims) < 0.45 && median(sims2) < 0.45, { morphs: [...new Set(plans.map(p => p.morph))], cores: distinct(f => f.core.join()), rails: distinct(f => f.xR), stations: distinct(f => f.station && f.station.join()), streetSim: +median(sims).toFixed(2), downtownSim: +median(sims2).toFixed(2) });
    const again = planOf(seed, 7); check(`diversity (seed ${seed}): the same world and generation always give the same plan`, JSON.stringify(again) === JSON.stringify(plans[6]) && planFingerprint(makePlan(W0, again)).streets.size === fps[6].streets.size);
    check(`diversity (seed ${seed}): no two consecutive generations share a morphology`, plans.every((p, i) => !i || p.morph !== plans[i - 1].morph), plans.map(p => p.morph));
  }
  // developed cities: buildings, farms and roads really land in different places
  const cities = []; for (let g = 1; g <= 6; g++) { const S = createSim(10); developTo(S, 5, { gen: g }); cities.push(S); }
  const bsim = [], fsim = [], tsim = [], rsim = [];
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const A = cities[i], B = cities[j], tall = b => ['tower', 'office', 'landmark'].includes(b.type);
    bsim.push(jaccard(setOf(A, b => b.type !== 'farm'), setOf(B, b => b.type !== 'farm'))); fsim.push(jaccard(setOf(A, b => b.type === 'farm'), setOf(B, b => b.type === 'farm'))); tsim.push(jaccard(setOf(A, tall), setOf(B, tall)));
    const ra = new Set(), rb = new Set(); for (let t = 0; t < N * N; t++) { if (A.world.road[t] >= 2) ra.add(t); if (B.world.road[t] >= 2) rb.add(t); } rsim.push(jaccard(ra, rb));
  }
  check('diversity: building, farm, tall-building and road layouts of different civilizations differ meaningfully (similarity of developed cities, median of 15 pairs)', median(bsim) < 0.55 && median(fsim) < 0.5 && median(tsim) < 0.4 && median(rsim) < 0.55, { buildings: +median(bsim).toFixed(2), farms: +median(fsim).toFixed(2), tall: +median(tsim).toFixed(2), roads: +median(rsim).toFixed(2) });
  const g0 = createWorld(10); let geoDiff = 0;
  for (const S of cities) { const W = S.world; for (let t = 0; t < N * N; t++) if (W.ground[t] !== g0.ground[t] || W.sea[t] !== g0.sea[t] || W.stream[t] !== g0.stream[t] || W.height0[t] !== g0.height[t]) geoDiff++; if (W.cave.x !== g0.cave.x || W.cave.y !== g0.cave.y || W.falls.x !== g0.falls.x) geoDiff++; }
  check('geography: mountains, river, coast, sea, waterfall and cave are identical for every civilization (the original relief is kept in height0)', geoDiff === 0, { geoDiff });
  // ---- transport: connected, purposeful, different per generation
  for (let g = 2; g <= 4; g++) {
    const S = cities[g - 1], W = S.world, P = S.P, roads = []; for (let t = 0; t < N * N; t++) if (W.road[t] >= 2) roads.push(t);
    const seen = new Set([roads[0]]), q = [roads[0]]; while (q.length) { const t = q.pop(), x = t % N, y = (t / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = (y + dy) * N + x + dx; if (x + dx >= 0 && x + dx < N && y + dy >= 0 && y + dy < N && W.road[u] >= 2 && !seen.has(u)) { seen.add(u); q.push(u); } } }
    const st = S.buildings.find(b => b.type === 'station' && b.done); let railOff = 0, rails = 0; for (let t = 0; t < N * N; t++) if (W.rail[t]) { rails++; if (!P.railC[t]) railOff++; }
    let reaches = false; if (st) for (let j = -1; j <= 4 && !reaches; j++) for (let i = -1; i <= 4; i++) { const x = st.x + i, y = st.y + j; if (x >= 0 && y >= 0 && x < N && y < N && seen.has(y * N + x)) { reaches = true; break; } }
    check(`transport (generation ${g}, ${P.morph}): one connected road network, a station beside the railway that roads reach, rails only on this plan's corridors`, seen.size / roads.length > 0.9 && !!st && st.x >= P.xR - 1 && st.x <= P.xR + 7 && reaches && railOff === 0 && rails > 60, { roads: roads.length, connected: seen.size, station: st && [st.x, st.y], xR: P.xR, rails, railOff });
  }
  const rails = cities.map(S => S.P.xR + ':' + S.P.yS), stations = new Set(cities.map(S => { const st = S.buildings.find(b => b.type === 'station'); return st && st.x + ',' + st.y; }));
  check('transport: railway routes and station positions are not the same in every generation', new Set(rails).size >= 4 && stations.size >= 4, { rails, stations: stations.size });
}
{
  // ---- World Year never resets: four civilizations, three collapses, a save in the middle of an abandonment; the land keeps its scars
  const S = createSim(SHOWCASE); let prevYear = S.year, monotonic = true, jumps = 0, prevStatus = 'living', snapGap = null; const ends = [], arrivals = [];
  for (let m = 0; m < 12 * 1500 && S.civ.n < 4; m++) {
    step(S); if (S.year < prevYear) monotonic = false; if (S.year - prevYear > 1) jumps++; prevYear = S.year;
    if (S.civ.status === 'gap' && prevStatus === 'living') { ends.push({ year: S.year, gen: S.civ.n }); if (!snapGap && S.civ.maxEra >= 3) snapGap = snapshot(S); }
    if (S.civ.status === 'living' && prevStatus === 'gap') arrivals.push({ year: S.year, gen: S.civ.n }); prevStatus = S.civ.status;
  }
  const mined = S.world.mined.reduce((a, v) => a + v, 0); let lowered = 0, above = 0; for (let t = 0; t < N * N; t++) { if (S.world.height[t] < S.world.height0[t]) lowered++; if (S.world.height[t] > S.world.height0[t]) above++; }
  check('world year: continuous and monotonic through several collapses and rebirths (never returns to year 1; one step = one month)', monotonic && jumps === 0 && S.civ.n >= 4 && ends.length >= 3 && arrivals.length >= 3 && S.year > ends[0].year + 20, { gens: S.civ.n, collapses: ends, arrivals, year: S.year });
  check('world year: each new civilization arrives at a later World Year than the last one ended, after a SHORT abandonment (a fallen city 10-20 years, a failed band 3-6 years)', arrivals.every((a, i) => a.year > ends[i].year && a.year - ends[i].year <= 22 && a.year - ends[i].year >= 2), arrivals.map((a, i) => a.year - ends[i].year));
  check('terrain memory: mined mountain edges (height below the original relief) persist through collapse and later generations; the original relief is never exceeded', mined > 0 && lowered > 0 && above === 0, { minedLevels: mined, loweredTiles: lowered });
  const planGens = S.civs.map(c => c.plan && c.plan.morph).concat(S.civ.plan.morph);
  check('generations: each generation keeps its own stored plan; later generations plan differently from the founding city', S.civs.length >= 3 && planGens[0] === 'legacy' && new Set(planGens).size >= 3 && S.civ.plan.gen === S.civ.n, planGens);
  if (snapGap) {
    const a = restore(snapGap), b = restore(snapGap), yr = a.year; runYears(a, 45); runYears(b, 45);
    check('save: a world saved during an abandonment resumes identically through the arrival of the next civilization (same plan, same year)', stateHash(a) === stateHash(b) && a.civ.n === snapGap.civ.n + 1 && a.year === yr + 45 && JSON.stringify(a.civ.plan) === JSON.stringify(b.civ.plan) && planFingerprint(a.P).streets.size === planFingerprint(b.P).streets.size, { gen: a.civ.n, year: a.year, morph: a.civ.plan.morph });
  } else check('save: a world saved during an abandonment resumes identically', false, 'no collapse of an advanced civilization was captured');
  const live = createSim(7); runYears(live, 60); live.civ.plan = planOf(7, 3); live.civ.n = 3; const r1 = restore(snapshot(live)), r2 = deserialize(serialize(live));
  check('save: the stored plan parameters (morphology, centre, railway, station, farm anchor) survive snapshot and JSON; the layout is not regenerated', JSON.stringify(r1.civ.plan) === JSON.stringify(live.civ.plan) && JSON.stringify(r2.civ.plan) === JSON.stringify(live.civ.plan) && r1.P.xR === live.civ.plan.xR && !!r1.P.station, { morph: r1.civ.plan.morph, xR: r1.P.xR });
  // a milestone-3 (schema 3) save is migrated, not rejected
  const old = createSim(9); runYears(old, 120); const o3 = snapshot(old); o3.v = 3; o3.civ = { ...o3.civ }; delete o3.civ.plan; delete o3.ledger; o3.world = { ...o3.world }; delete o3.world.roadGen; delete o3.world.mined; delete o3.world.tunnel; delete o3.world.height0;
  const m3 = restore(o3); let genOk = true; for (let t = 0; t < N * N; t++) if (m3.world.road[t] > 0 && m3.world.roadGen[t] !== m3.civ.n) genOk = false;
  check('save: a schema-3 (milestone 3) save is migrated: the founding layout, roads adopted by the current people, new arrays created', m3.v === SAVE_SCHEMA && m3.P.morph === 'legacy' && genOk && Array.isArray(m3.ledger) && stateHash(m3) === stateHash(old), { v: m3.v, migratedFrom: m3.migratedFrom });
}
{
  // ---- time utilisation: the activity ledger never goes quiet for long; abandonments are short; nothing happens twice
  for (const seed of [SHOWCASE, 7, 5]) {
    const S = createSim(seed); let quiet = 0, maxQuiet = 0, empty = 0, run = 0, maxRun = 0, low = 0; const n = 12 * 900;
    for (let m = 0; m < n; m++) { step(S); if (S.lastEvent && S.lastEvent.t === S.t) quiet = 0; else quiet++; maxQuiet = Math.max(maxQuiet, quiet); if (S.civ.status !== 'living') { empty++; run++; maxRun = Math.max(maxRun, run); } else run = 0; if (S.civ.status === 'living' && S.pop < 5) low++; }
    check(`pacing (seed ${seed}): at Fastest (30 months/s) nothing observable is missing for more than 20 s; no abandonment lasts over 10 s; the empty valley is under 8% of history`, maxQuiet <= 600 && maxRun <= 300 && empty / n < 0.08 && low < 400, { longestQuietSeconds: +(maxQuiet / 30).toFixed(1), longestEmptySeconds: +(maxRun / 30).toFixed(1), emptyShare: +(empty / n).toFixed(3), lowPopMonths: low, generations: S.civ.n });
  }
  const a = createSim(SHOWCASE), b = createSim(SHOWCASE); runMonths(a, 12 * 420); for (let i = 0; i < 12 * 420; i++) step(b);
  const ids = a.milestones.map(m => `${m.t}.${m.id}.${m.kind}`);
  check('events: ledger, milestones and chronicle are identical whether time advances in one large step or month by month; no duplicate milestones', JSON.stringify(a.ledger) === JSON.stringify(b.ledger) && JSON.stringify(a.milestones) === JSON.stringify(b.milestones) && a.log.length === b.log.length && new Set(ids).size === ids.length, { ledger: a.ledger.length, milestones: ids.length, chronicle: a.log.length });
  const kinds = a.evCount;
  check('events: observable events come from the world (buildings started and finished, harvests, roads), not from a timer', (kinds.built || 0) > 0 && (kinds.harvest || 0) > 0 && (kinds.started || 0) > 0, kinds);
  const SM = createSim(SHOWCASE); runYears(SM, 300); const chron = SM.log.filter(l => l.kind === 'milestone').length;
  check('events: every celebrated completion stays in the historical record (milestones and chronicle), however many the screen can show', chron > 0 && SM.milestones.filter(m => m.why !== 'festival').length === chron, { milestones: SM.milestones.length, chronicle: chron });
  const SG = createSim(SHOWCASE); let nature = 0, gapMonths = 0; for (let m = 0; m < 12 * 600; m++) { step(SG); if (SG.civ.status === 'gap') { gapMonths++; if (SG.lastEvent && SG.lastEvent.kind === 'nature' && SG.lastEvent.t === SG.t) nature++; } }
  check('nature: while no people live, the land keeps changing (a natural event every year of the abandonment)', gapMonths > 0 && nature >= Math.floor(gapMonths / 12) - 1, { gapMonths, natureEvents: nature });
}
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
