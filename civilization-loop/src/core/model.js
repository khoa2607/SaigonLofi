// Shared civilization core (C1a). Species-independent: it knows nothing about any particular species, material, structure or era.
// Everything that differs between civilizations is DATA in a profile (src/species/*.js): the species definition (body, diet, life history, social unit, labour
// efficiencies) and the content tables (resources, structures, recipes, links, advances, plateaus, hazards, planning rules). The core runs the mechanisms:
//   demography (cohorts, social units, housing)  ->  needs and consumption  ->  labour allocation  ->  gathering / production / progressive construction
//   ->  settlement planning (sites in the habitat, stacking)  ->  links (infrastructure)  ->  advances (knowledge)  ->  decay, hazards, ruins  ->  plateaus.
// DOM-free, deterministic (keyed random streams only), plain serialisable state. The renderer reads this state and never writes it.
import { keyed, STREAM, clamp } from '../evo/rng.js';

const OPS = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b, '==': (a, b) => a === b };
const SEASON_MONTHS = 3;
const R3 = v => Math.round(v * 1000) / 1000;

// ------------------------------------------------------------------ creation
export function createCiv(P, seed, env, opts = {}) {
  const id = opts.id || 1, sp = P.species;
  const civ = { v: 1, id, seed, profile: P.id, t: 0, born: opts.tick || 0, status: 'living', name: nameOf(P, seed, id),
    pop: { juv: 0, adult: 0 }, stock: {}, structures: [], links: [], nextId: 1, K: 0, adv: {}, plateau: P.plateaus[0].id, plateauSince: 0, up: 0, down: 0,
    plateauLog: [{ t: 0, id: P.plateaus[0].id }], anchor: env.anchor(P.settle.medium), alloc: {}, sat: {}, flow: { born: 0, died: 0, starved: 0 }, ledger: { gathered: {}, produced: {}, spent: {}, spoiled: {}, deposited: {} },
    drive: R3(0.7 + 0.6 * keyed(seed, STREAM.civilization, id, 0, 1)), vigour: R3(0.88 + 0.24 * keyed(seed, STREAM.civilization, id, 0, 2)),
    hist: [], chronicle: [], ruins: [], cleared: {}, stats: { built: 0, ruined: 0, lost: 0, peak: 0 }, built: {} };
  civ.hubs = [{ id: 0, x: civ.anchor.x, y: civ.anchor.y, district: 'core', at: 0 }];   // settlement nuclei: the founding site is the first
  const s = P.start; civ.pop.adult = s.adults; civ.pop.juv = s.juveniles || 0;
  for (const k of Object.keys(P.resources)) civ.stock[k] = (s.stock && s.stock[k]) || 0;
  for (const a of Object.keys(P.advances)) civ.adv[a] = { prog: 0, done: false, at: -1 };
  for (const a of s.advances || []) { civ.adv[a].done = true; civ.adv[a].prog = P.advances[a].effort; civ.adv[a].at = 0; }
  note(civ, 'start', P.text.start);
  for (const k of s.structures || []) { const st = addStructure(civ, P, env, k, true); if (!st) break; }
  civ.stats.peak = civ.pop.adult + civ.pop.juv; return civ;
}
function nameOf(P, seed, id) { const A = P.names; const p = (k, L) => L[Math.floor(keyed(seed, STREAM.civilization, id, 0, 90 + k) * L.length)]; return p(1, A[0]) + p(2, A[1]) + (A[2] ? p(3, A[2]) : ''); }
export const totalPop = c => c.pop.juv + c.pop.adult;

// ------------------------------------------------------------------ measures (what plateau and planning predicates read)
export function measure(civ, P, path) {
  const [a, b] = path.split('.');
  switch (a) {
    case 'pop': return totalPop(civ);
    case 'adults': return civ.pop.adult;
    case 'units': return unitsHoused(civ, P);
    case 'housingCover': { const n = totalPop(civ); return n > 0 ? unitsHoused(civ, P) * P.species.social.unitSize / n : 1; }
    case 'slack': { const n = totalPop(civ); return n > 0 ? housingUnits(civ, P) * P.species.social.unitSize / n : 9; }
    case 'sat': return civ.sat[b] === undefined ? 1 : civ.sat[b];
    case 'stock': return civ.stock[b] || 0;
    case 'count': return countOf(civ, b, true);
    case 'building': return countOf(civ, b, false);
    case 'maxLevel': { let m = 0; for (const s of civ.structures) if (s.done && !s.ruined && s.level > m) m = s.level; return m; }
    case 'hubs': { const seen = new Set(); for (const st of civ.structures) if (st.done && !st.ruined) seen.add(st.hub || 0); return seen.size; }
    case 'linkLen': { let n = 0; for (const l of civ.links) if (l.done && !l.ruined) n += l.len; return n; }
    case 'links': { let n = 0; for (const l of civ.links) if (l.done && !l.ruined && l.kind === b) n++; return n; }
    case 'adv': return civ.adv[b] && civ.adv[b].done ? 1 : 0;
    case 'advances': { let n = 0; for (const k in civ.adv) if (civ.adv[k].done) n++; return n; }
    case 'knowledge': return civ.K;
    case 'months': return civ.t - civ.plateauSince;
    case 'cond': { let n = 0, c = 0; for (const s of civ.structures) if (s.done && !s.ruined) { n++; c += s.cond; } return n ? c / n : 1; }
    default: throw new Error('unknown measure ' + path);
  }
}
const holds = (civ, P, conds) => !conds || conds.every(([p, op, v]) => OPS[op](measure(civ, P, p), v));
function countOf(civ, kind, doneOnly) { let n = 0; for (const s of civ.structures) if (s.kind === kind && !s.ruined && !s.abandoned && (!doneOnly || s.done)) n++; return n; }
function housingUnits(civ, P) { let u = 0; for (const s of civ.structures) if (s.done && !s.ruined && !s.abandoned) { const pv = P.structures[s.kind].provides; if (pv && pv.units) u += pv.units * (s.cond < 0.3 ? 0.6 : 1); } return u; }
const unitsHoused = (civ, P) => Math.min(housingUnits(civ, P), Math.ceil(totalPop(civ) / P.species.social.unitSize - 1e-9));
function storageCap(civ, P, kind) { let c = P.resources[kind].cap; for (const s of civ.structures) if (s.done && !s.ruined && !s.abandoned) { const pv = P.structures[s.kind].provides; if (pv && pv.storage && pv.storage[kind]) c += pv.storage[kind] * (s.cond < 0.3 ? 0.6 : 1); } return c; }
const mods = (civ, P) => { const m = { reach: 0, levels: 0, labour: {}, yield: {}, learn: 0, projects: 0 }; for (const st of civ.structures) if (st.done && !st.ruined && !st.abandoned) { const pv = P.structures[st.kind].provides; if (pv && pv.learn) m.learn += pv.learn * (st.cond < 0.3 ? 0.5 : 1); } for (const a in civ.adv) if (civ.adv[a].done) { const d = P.advances[a].mod; if (!d) continue; m.reach += d.reach || 0; m.projects += d.projects || 0; m.levels += d.levels || 0; m.learn += d.learn || 0; for (const k in d.labour || {}) m.labour[k] = (m.labour[k] || 0) + d.labour[k]; for (const k in d.yield || {}) m.yield[k] = (m.yield[k] || 0) + d.yield[k]; } return m; };
const unlockedAdv = (civ, a) => !a || (civ.adv[a] && civ.adv[a].done);
const unlockedStructure = (civ, P, kind) => unlockedAdv(civ, P.structures[kind].requires);

// ------------------------------------------------------------------ the monthly step
export function stepCiv(civ, P, env, tick) {
  if (civ.status !== 'living') return civ;
  for (const k in P.advances) if (!civ.adv[k]) civ.adv[k] = { prog: 0, done: false, at: -1 }; for (const k in P.resources) if (civ.stock[k] === undefined) civ.stock[k] = 0;   // a record saved before the profile grew new advances or resources continues with them unlearned and empty
  civ.t = tick - civ.born; const sp = P.species, season = env.season(), M = mods(civ, P), wx = env.weather();
  civ.flow = { born: 0, died: 0, starved: 0 };
  // ---- needs and consumption (diet and other needs are species data; seasons change them)
  const n = totalPop(civ); const sat = {}; let worst = 1;
  for (const need of sp.needs) {
    const want = n * need.perCapita * (need.season ? need.season[season] : 1); let got = 0;
    if (want > 0) { got = Math.min(want, civ.stock[need.kind] || 0); civ.stock[need.kind] -= got; spend(civ, need.kind, got); }
    const s = want > 0 ? got / want : 1; sat[need.kind] = s; if (need.critical !== false) worst = Math.min(worst, s);
  }
  civ.sat = sat;
  // ---- labour pool and allocation
  const workers = civ.pop.adult * sp.workShare * (0.4 + 0.6 * worst);
  const active = civ.structures.filter(s => !s.done && !s.ruined), activeLinks = civ.links.filter(l => !l.done && !l.ruined);
  const bshare = (active.length || activeLinks.length) ? P.labour.buildShare : 0, maintain = Math.min(workers * P.labour.maintainShare, maintenanceNeed(civ, P));
  const free = Math.max(0, workers - workers * bshare - maintain);
  const jobs = jobList(civ, P, M); let wsum = 0;
  for (const j of jobs) { j.deficit = Math.max(0, j.target - (civ.stock[j.kind] || 0)) + 0.05 * j.target; j.w = j.deficit * j.priority; wsum += j.w; }
  const alloc = { build: workers * bshare, maintain, idle: 0 };
  const logi = logistics(civ, P), reach = P.settle.reach + M.reach;
  for (const j of jobs) {
    const w = wsum > 0 ? free * j.w / wsum : 0; alloc[j.id] = w; if (w <= 0) continue;
    if (j.type === 'gather') {
      const dist = reach * 0.55, eff = ((sp.labour[j.method] || 0)) * (1 + (M.labour[j.method] || 0)) * (1 + (M.yield[j.kind] || 0)) / (1 + dist * sp.travel / (sp.speed[P.settle.medium] || 1)) * logi;
      const cap = storageCap(civ, P, j.kind) - (civ.stock[j.kind] || 0), ask = Math.min(w * j.yield * eff, Math.max(0, cap));
      const got = ask > 0 ? env.harvest(j.kind, civ.anchor.x, civ.anchor.y, reach, ask, j.source) : 0;
      civ.stock[j.kind] += got; add(civ.ledger.gathered, j.kind, got);
    } else {   // production at structures that carry a recipe: labour is shared by the working structures
      const r = j.recipe, eff = ((sp.labour[r.method] || 0)) * (1 + (M.labour[r.method] || 0));
      let runs = w * r.rate * eff; for (const k in r.in) runs = Math.min(runs, (civ.stock[k] || 0) / r.in[k]);
      runs = Math.min(runs, j.slots * r.rate * 1.2);
      if (runs > 0) { for (const k in r.in) { civ.stock[k] -= r.in[k] * runs; spend(civ, k, r.in[k] * runs); } for (const k in r.out) { const room = Math.max(0, storageCap(civ, P, k) - (civ.stock[k] || 0)); const o = Math.min(room, r.out[k] * runs); civ.stock[k] = (civ.stock[k] || 0) + o; add(civ.ledger.produced, k, o); } }
    }
  }
  civ.alloc = alloc;
  // ---- progressive construction (structures first, then links), labour limited by missing materials
  let lab = alloc.build; const ceff = P.labour.buildEff;
  // with several nuclei the connections come first: a settlement in pieces cannot use its own work
  for (const p of (civ.hubs.length > 1 ? [...activeLinks, ...active] : [...active, ...activeLinks])) { if (lab <= 1e-9) break; lab = progress(civ, P, p, lab, M, logi, ceff); }
  // ---- maintenance
  if (maintain > 0) doMaintenance(civ, P, maintain);
  // ---- settlement planning
  plan(civ, P, env, M);
  // ---- demography
  demography(civ, P, worst, tick);
  // ---- advances
  learn(civ, P, M, tick);
  // ---- decay, hazards, ruins, spoilage
  decay(civ, P, env, wx, tick);
  // ---- plateau
  plateaus(civ, P);
  const nn = totalPop(civ); if (nn > civ.stats.peak) civ.stats.peak = nn;
  if (civ.t % 12 === 11) { civ.hist.push([civ.t, Math.round(nn), P.plateaus.findIndex(p => p.id === civ.plateau)]); if (civ.hist.length > 1500) civ.hist.shift(); }   // one sample per World Year for the observer's timeline
  if (nn <= 0.5) { civ.status = 'collapsed'; civ.endedAt = civ.t; note(civ, 'collapse', P.text.collapse); }
  return civ;
}
const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
const spend = (civ, k, v) => add(civ.ledger.spent, k, v);
function jobList(civ, P, M) {
  const n = totalPop(civ), jobs = [];
  const demand = {};   // what active projects still need, so that gathering follows construction needs
  for (const p of [...civ.structures, ...civ.links]) if (!p.done && !p.ruined) { const d = (p.defn || defOf(P, p)); for (const k in d.cost) demand[k] = (demand[k] || 0) + d.cost[k] * (1 - p.prog); }
  for (const g of P.gather) { if (g.requires && !unlockedAdv(civ, g.requires)) continue; jobs.push({ id: 'g:' + g.id, type: 'gather', kind: g.kind, method: g.method, yield: g.yield, source: g.source, priority: g.priority, target: n * (g.perCapita || 0) + (demand[g.kind] || 0) }); }
  const used = {};
  for (const s of civ.structures) if (s.done && !s.ruined && !s.abandoned) { const r = P.structures[s.kind].recipe; if (r) { const u = used[s.kind] || (used[s.kind] = { slots: 0 }); u.slots += r.slots * (s.cond < 0.3 ? 0.6 : 1); } }
  for (const k in used) { const r = P.structures[k].recipe, out = Object.keys(r.out)[0]; jobs.push({ id: 'r:' + k, type: 'make', recipe: r, slots: used[k].slots, kind: out, priority: r.priority, target: n * (r.perCapita || 0) + (demand[out] || 0) }); }
  return jobs;
}
function defOf(P, p) { return p.link ? P.links[p.kind] : P.structures[p.kind]; }
function logistics(civ, P) { let b = 0, n = 0; for (const st of civ.structures) if (st.done && !st.ruined) { const pv = P.structures[st.kind].provides; if (pv && pv.logistics) b += pv.logistics * (st.cond < 0.3 ? 0.5 : 1); } for (const l of civ.links) if (l.done && !l.ruined) b += P.links[l.kind].logistics * (l.cond < 0.3 ? 0.5 : 1); n = Math.max(1, countAll(civ)); return 1 + Math.min(P.labour.logisticsCap, b / n * 2); }
const countAll = civ => { let n = 0; for (const s of civ.structures) if (s.done && !s.ruined) n++; return n; };
function maintenanceNeed(civ, P) { let n = 0; for (const s of civ.structures) if (s.done && !s.ruined && s.cond < 0.85) n += (0.85 - s.cond) * P.structures[s.kind].work * 0.25; for (const l of civ.links) if (l.done && !l.ruined && l.cond < 0.85) n += (0.85 - l.cond) * P.links[l.kind].work * 0.25; return n; }
function doMaintenance(civ, P, lab) {
  const list = [...civ.structures, ...civ.links].filter(p => p.done && !p.ruined && p.cond < 0.85).sort((a, b) => a.cond - b.cond || a.id - b.id);
  for (const p of list) { if (lab <= 0) break; const d = defOf(P, p), need = (0.85 - p.cond) * d.work * 0.25, use = Math.min(lab, need); p.cond += use / (d.work * 0.25); lab -= use; }
}
function progress(civ, P, p, lab, M, logi, ceff) {
  const d = defOf(P, p), sp = P.species, eff = ceff * ((sp.labour[d.method] || 0)) * (1 + (M.labour[d.method] || 0)) * (1 + (logi - 1) * 0.5);
  const need = d.work * (1 - p.prog) / Math.max(eff, 1e-6), use = Math.min(lab, need); let frac = use * eff / d.work;
  for (const k in d.cost) { const per = d.cost[k], avail = (civ.stock[k] || 0); if (per * frac > avail) frac = Math.min(frac, avail / per); }
  if (frac <= 1e-9) { p.stall = (p.stall || 0) + 1; return lab - use * 0.25; }   // waiting for materials: only a little labour is wasted
  for (const k in d.cost) { const c = d.cost[k] * frac; civ.stock[k] -= c; spend(civ, k, c); }
  p.prog = Math.min(1, p.prog + frac); p.stall = 0;
  if (p.prog >= 1 - 1e-9) { p.prog = 1; p.done = true; p.cond = 1; p.doneAt = civ.t; civ.stats.built++; const key = (p.link ? 'link:' : '') + p.kind; if (!civ.built[key]) { civ.built[key] = civ.t; note(civ, 'first', (P.text.first && P.text.first[key]) || null); } }
  return lab - frac * d.work / Math.max(eff, 1e-6);   // the labour that this progress actually took
}

// ------------------------------------------------------------------ planning: what to start, and where
function plan(civ, P, env, M) {
  const open = civ.structures.filter(s => !s.done && !s.ruined).length + civ.links.filter(l => !l.done && !l.ruined).length;
  let started = 0;
  if (civ.hubs.length > 1 && open < P.labour.maxActive + M.projects) { const before = civ.links.length; planLinks(civ, P, M); if (civ.links.length > before) started++; }   // joining the nuclei is planned before new buildings
  for (const rule of P.plan) {
    if (open + started >= P.labour.maxActive + M.projects) break;
    if (!unlockedStructure(civ, P, rule.kind) || !holds(civ, P, rule.when) || !(P.species.labour[P.structures[rule.kind].method] > 0)) continue;   // a species without the method cannot build it
    const have = countOf(civ, rule.kind, false); const lim = rule.limit === undefined ? 1e9 : typeof rule.limit === 'number' ? rule.limit : Math.ceil(totalPop(civ) / rule.limit.per);
    if (have >= lim) continue;
    if (rule.once && civ.structures.some(s => s.kind === rule.kind && !s.done && !s.ruined)) continue;
    const d = P.structures[rule.kind], cost = Object.keys(d.cost).reduce((a, k) => a + (d.cost[k] > 0 ? Math.min(1, (civ.stock[k] || 0) / d.cost[k]) : 1), 0) / Math.max(1, Object.keys(d.cost).length);
    if (cost < (rule.minFunded === undefined ? 0.3 : rule.minFunded)) continue;
    if (addStructure(civ, P, env, rule.kind, false, M)) started++;
  }
  // infrastructure: connect finished structures that are not yet linked
  if (open + started < P.labour.maxActive + M.projects) planLinks(civ, P, M);
}
export function addStructure(civ, P, env, kind, instant, M, tried = []) {   // `tried`: nuclei that had no free site for this kind (the next best nucleus is tried instead)
  M = M || mods(civ, P); const d = P.structures[kind], levelsMax = P.settle.levels + M.levels; let cx = civ.anchor.x, cy = civ.anchor.y, rad = P.settle.reach + M.reach, hub = null;
  // Settlement nuclei (hubs, districts): a species whose profile defines them grows by founding new nuclei at spaced, seeded places once it can span the gaps; before that, and for
  // every species without them, everything is placed around the founding site exactly as before.
  if (P.hubs && !instant && (civ.hubs.length > 1 || P.districtOf[kind] === 'civic' || hubLimit(civ, P) > 1)) {
    hub = pickHub(civ, P, env, kind, M, tried); if (!hub) return null; if (hub) { cx = hub.x; cy = hub.y; rad = (P.districts[hub.district] && P.districts[hub.district].radius) || P.hubs.radius; }
  }
  const sites = env.sites(d.medium || P.settle.medium, cx, cy, rad);
  const occ = occupancy(civ), near = nearGrid(civ), gapped = d.gap ? civ.structures.filter(t => !t.ruined && P.structures[t.kind].gap !== undefined) : null; let best = null, bs = -1e9;   // (A9) the spacing and cluster scans use these precomputed lists; results are identical
  for (const s of sites) {
    const o = occ.get(s.key) || 0; if (o >= Math.min(s.slots, levelsMax)) continue;
    if (gapped && gapped.some(t => Math.hypot(t.x - s.x, t.y - s.y) < (d.gap + P.structures[t.kind].gap) / 2)) continue;   // landmarks keep their distance (the mean of their two footprints) so that each has its own silhouette
    const dist = Math.hypot(s.x - cx, s.y - cy), jitter = keyed(civ.seed, STREAM.civilization, civ.id, civ.nextId, 100 + (s.key | 0) % 997);
    const sc = s.quality * P.settle.wQuality - dist * P.settle.wDist + (o > 0 ? (hub && P.hubs.wStack !== undefined ? P.hubs.wStack : P.settle.wStack) : 0) * (o < levelsMax ? 1 : 0) + clusterNear(near, s, P) + jitter * P.settle.wJitter;
    if (sc > bs) { bs = sc; best = s; }
  }
  if (!best) { if (hub && tried.length < 4 && civ.hubs.length > tried.length + 1) return addStructure(civ, P, env, kind, instant, M, [...tried, hub.id]); return null; }
  const st = { id: civ.nextId++, kind, x: best.x, y: best.y, key: best.key, hub: hub ? hub.id : 0, level: occ.get(best.key) || 0, prog: instant ? 1 : 0, done: !!instant, cond: 1, v: Math.floor(keyed(civ.seed, STREAM.architecture, civ.id, civ.nextId, 7) * 1000), at: civ.t, doneAt: instant ? civ.t : -1 };
  civ.structures.push(st);
  if (P.hubs && !instant && civ.hubs.length > 1) attachNew(civ, P, st);   // a new structure's span is started with it, so that it is joined to the settlement by the time it is finished
  return st;
}
function attachNew(civ, P, st) {
  const local = P.linkOrder.filter(k => unlockedAdv(civ, P.links[k].requires) && !P.links[k].inter), inter = Object.keys(P.links).filter(k => P.links[k].inter && !P.links[k].mesh && unlockedAdv(civ, P.links[k].requires)).sort((a, b) => P.links[a].maxLen - P.links[b].maxLen);
  let best = null, bd = 1e9, kind = null;
  for (const t of civ.structures) {
    if (t === st || t.ruined) continue; const same = (t.hub || 0) === (st.hub || 0), d = Math.hypot(t.x - st.x, t.y - st.y, (t.level - st.level) * P.settle.levelHeight);
    if (d >= bd || d <= 0) continue; const k = same ? local.slice().reverse().find(q => d <= P.links[q].maxLen) : inter.find(q => d <= P.links[q].maxLen); if (k) { bd = d; best = t; kind = k; }
  }
  if (best) civ.links.push({ id: civ.nextId++, link: true, kind, a: st.id, b: best.id, len: Math.max(1, bd), prog: 0, done: false, cond: 1, at: civ.t });
}
// ---- hubs
const hubLimit = (civ, P) => { let m = 1; for (const r of P.hubs.limit) if (r.max > m && holds(civ, P, r.when)) m = r.max; return m; };
const hubCap = (P, d) => (P.districts[d] && P.districts[d].capacity) || 12;
function hubCount(civ, id) { let n = 0; for (const s of civ.structures) if (!s.ruined && (s.hub || 0) === id) n++; return n; }
function pickHub(civ, P, env, kind, M, tried) {
  const d = P.districtOf[kind] || 'core', hubs = civ.hubs.filter(h => !tried.includes(h.id)), fits = h => (h.district === d || (h.district === 'core' && d === 'civic')) && hubCount(civ, h.id) < hubCap(P, h.district);
  let h = hubs.find(fits); if (h) return h;
  if (d !== 'civic' && civ.hubs.length < hubLimit(civ, P)) { h = foundHub(civ, P, env, d); if (h) return h; }
  // a full nucleus overflows into another nucleus with room, and only then into the core (which is kept for the civic landmarks)
  const room = x => hubCount(civ, x.id) < (x.district === 'core' && d !== 'civic' ? Math.floor(hubCap(P, 'core') * (1 - ((P.districts.core && P.districts.core.reserve) || 0))) : hubCap(P, x.district));   // part of the core is kept for the civic landmarks
  const fb = P.districtFallback && P.districtFallback[d]; if (fb) { const h2 = hubs.find(x => x.district === fb && room(x)); if (h2) return h2; }   // a district that cannot found a nucleus of its own builds in the named one
  if (P.districtStrict && P.districtStrict.includes(kind)) return hubs.find(x => x.district === 'core' && room(x)) || null;   // some kinds stay in their own district: they wait rather than overflow
  return (d !== 'civic' && hubs.find(x => x.district !== 'core' && room(x))) || hubs.find(x => x.district === 'core' && room(x)) || hubs.find(room) || (d === 'civic' ? hubs[0] : null);   // nothing has room: a non-civic building waits until a nucleus does
}
// A new nucleus: a place with enough sites around it, at a seeded bearing (each nucleus turns by the golden angle from the first, so different worlds grow in different directions),
// at a distance that grows with their number, never closer than `sep` to another.
function foundHub(civ, P, env, district) {
  const H = P.hubs, k = civ.hubs.length;
  for (const ring of [(H.ringBy && H.ringBy[district]) || H.ring, H.outer].filter(Boolean)) {   // the inner ring first; a profile may name an outer ring for when the inner one is full
    const sites = env.sites(P.settle.medium, civ.anchor.x, civ.anchor.y, ring[1] + H.radius);
    if (!sites.length) continue; const grid = new Map(); for (const s of sites) grid.set(Math.floor(s.x) * 4096 + Math.floor(s.y), s);
    const th0 = keyed(civ.seed, STREAM.civilization, civ.id, 0, 40) * 6.283185307, thK = th0 + k * 2.39996323, rIdeal = ring[0] + (ring[1] - ring[0]) * Math.min(1, 0.3 + 0.18 * k);
    let best = null, bs = -1e9;
    for (const s of sites) {
      const dx = s.x - civ.anchor.x, dy = s.y - civ.anchor.y, r = Math.hypot(dx, dy); if (r < ring[0] || r > ring[1]) continue;
      if (civ.hubs.some(h => Math.hypot(h.x - s.x, h.y - s.y) < ((H.sepBy && H.sepBy[district]) || H.sep))) continue;
      let n = 0; const ix = Math.floor(s.x), iy = Math.floor(s.y); for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j <= 9 && grid.has((ix + i) * 4096 + iy + j)) n++;
      const dens = Math.min(1, n / 22); if (dens < 0.4) continue;
      let da = Math.atan2(dy, dx) - thK; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
      const sc = dens * 1.4 - 1.1 * da / Math.PI - 1.6 * Math.abs(r - rIdeal) / ring[1] + keyed(civ.seed, STREAM.civilization, civ.id, k, 41 + (s.key | 0) % 499) * 0.25;
      if (sc > bs) { bs = sc; best = s; }
    }
    if (best) { const hub = { id: k, x: best.x, y: best.y, district, at: civ.t }; civ.hubs.push(hub); note(civ, 'hub', P.text.hub && P.text.hub[district]); return hub; }
  }
  return null;
}
function occupancy(civ) { const o = new Map(); for (const s of civ.structures) if (!s.ruined) o.set(s.key, (o.get(s.key) || 0) + 1); return o; }
// (A9) structures bucketed by tile, each with its index in civ.structures, so the cluster bonus of a site only looks at its neighbourhood and still sums in the original order
function nearGrid(civ) { const g = new Map(); civ.structures.forEach((s, i) => { if (s.ruined) return; const k = Math.floor(s.x) * 4096 + Math.floor(s.y); let a = g.get(k); if (!a) g.set(k, a = []); a.push(i, s); }); return g; }
function clusterNear(g, site, P) {
  const fx = Math.floor(site.x), fy = Math.floor(site.y), hit = [];
  for (let x = fx - 4; x <= fx + 4; x++) for (let y = fy - 4; y <= fy + 4; y++) { const a = g.get(x * 4096 + y); if (a) for (let i = 0; i < a.length; i += 2) { const s = a[i + 1], d = Math.abs(s.x - site.x) + Math.abs(s.y - site.y); if (d > 0 && d <= 3) hit.push(a[i], d); } }
  if (hit.length > 2) { const ord = []; for (let i = 0; i < hit.length; i += 2) ord.push([hit[i], hit[i + 1]]); ord.sort((p, q) => p[0] - q[0]); hit.length = 0; for (const [i, d] of ord) hit.push(i, d); }
  let b = 0; for (let i = 0; i < hit.length; i += 2) b += P.settle.wCluster / hit[i + 1]; return Math.min(b, P.settle.wCluster * 2);
}
function planLinks(civ, P, M) {
  const done = civ.structures.filter(s => s.done && !s.ruined),
    linked = new Set(); for (const l of civ.links) if (!l.ruined) { linked.add(l.a); linked.add(l.b); }
  if (done.length < 2) return;
  if (civ.hubs.length > 1 && planInterLinks(civ, P, done, true)) return;   // keeping the settlement in one piece comes before tidying a nucleus
  // between separate nuclei only the long-span links apply (the nearest-site search below skips other nuclei)
  const kinds = P.linkOrder.filter(k => unlockedAdv(civ, P.links[k].requires) && !P.links[k].inter);
  if (!kinds.length && !(civ.hubs.length > 1)) return;
  for (const s of done) {
    if (linked.has(s.id)) continue;
    let best = null, bd = 1e9; for (const t of done) { if (t === s || (!linked.has(t.id) && done.length > 2 && t.id > s.id) || (civ.hubs.length > 1 && (t.hub || 0) !== (s.hub || 0))) continue; const d = Math.hypot(t.x - s.x, t.y - s.y, (t.level - s.level) * P.settle.levelHeight); if (d < bd && d > 0) { bd = d; best = t; } }
    if (!best) continue;
    const pick = kinds.slice().reverse().find(k => bd <= P.links[k].maxLen); if (!pick) continue;
    civ.links.push({ id: civ.nextId++, link: true, kind: pick, a: s.id, b: best.id, len: Math.max(1, bd), prog: 0, done: false, cond: 1, at: civ.t }); return;
  }
  if (civ.hubs.length > 1) planInterLinks(civ, P, done);
}
// Everything built must end up in ONE connected network: while the settlement is in separate pieces, the closest pair of structures of two different nuclei is joined by a long-span link
// (a link kind marked `inter`), one at a time, with the cheapest span that reaches.
function planInterLinks(civ, P, done, noMesh) {   // true when it started a span
  const inter = Object.keys(P.links).filter(k => P.links[k].inter && unlockedAdv(civ, P.links[k].requires)).sort((a, b) => P.links[a].maxLen - P.links[b].maxLen); if (!inter.length) return;
  if (civ.links.filter(l => !l.done && !l.ruined && P.links[l.kind].inter && !P.links[l.kind].mesh).length >= 3) return;   // at most three connecting spans under way at once (mesh spans have their own turn)
  const par = new Map(done.map(s => [s.id, s.id])), find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
  for (const l of civ.links) if (!l.ruined && par.has(l.a) && par.has(l.b)) par.set(find(l.a), find(l.b));
  const roots = new Set(done.map(s => find(s.id))); if (roots.size < 2) { if (!noMesh) planMeshLinks(civ, P, done); return false; }
  // the closest pair of structures of two different pieces; between nuclei the long-span kinds apply, inside one nucleus the ordinary short kinds
  const local = P.linkOrder.filter(k => unlockedAdv(civ, P.links[k].requires) && !P.links[k].inter);
  const pick = (d, same) => same ? local.slice().reverse().find(k => d <= P.links[k].maxLen) : inter.find(k => d <= P.links[k].maxLen);
  let best = null, bd = 1e9, kind = null;
  for (let i = 0; i < done.length; i++) for (let j = i + 1; j < done.length; j++) {
    const a = done[i], b = done[j]; if (find(a.id) === find(b.id)) continue;
    const d = Math.hypot(a.x - b.x, a.y - b.y, (a.level - b.level) * P.settle.levelHeight), k = d < bd ? pick(d, (a.hub || 0) === (b.hub || 0)) : null; if (k && d > 0) { bd = d; best = [a, b]; kind = k; }
  }
  if (!best) return;
  civ.links.push({ id: civ.nextId++, link: true, kind, a: best[0].id, b: best[1].id, len: Math.max(1, bd), prog: 0, done: false, cond: 1, at: civ.t }); return true;
}

// Once the nuclei form one network, a link kind marked `mesh` adds redundant long spans: the closest pair of structures of two nuclei that no mesh span joins yet, one at a time. They give
// the settlement a second, higher layer of connections (more routes, more logistics); each costs materials and labour like any other link.
function planMeshLinks(civ, P, done) {
  const meshKinds = Object.keys(P.links).filter(k => P.links[k].mesh && unlockedAdv(civ, P.links[k].requires)).sort((a, b) => P.links[a].maxLen - P.links[b].maxLen); if (!meshKinds.length) return;
  if (civ.links.some(l => !l.done && !l.ruined && P.links[l.kind].mesh)) return;
  const byId = new Map(civ.structures.map(s => [s.id, s]));
  for (const kind of meshKinds) {   // each mesh kind forms its own layer: about one span per nucleus, between pairs that kind does not join yet
    const mine = civ.links.filter(l => !l.ruined && l.kind === kind); if (mine.length >= civ.hubs.length) continue;
    const joined = new Set(); for (const l of mine) { const a = byId.get(l.a), b = byId.get(l.b); if (a && b) joined.add(Math.min(a.hub || 0, b.hub || 0) * 64 + Math.max(a.hub || 0, b.hub || 0)); }
    const maxLen = P.links[kind].maxLen; let best = null, bd = 1e9;
    for (let i = 0; i < done.length; i++) for (let j = i + 1; j < done.length; j++) {
      const a = done[i], b = done[j], ha = a.hub || 0, hb = b.hub || 0; if (ha === hb || joined.has(Math.min(ha, hb) * 64 + Math.max(ha, hb))) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y, (a.level - b.level) * P.settle.levelHeight); if (d < bd && d <= maxLen && d > 4) { bd = d; best = [a, b]; }
    }
    if (best) { civ.links.push({ id: civ.nextId++, link: true, kind, a: best[0].id, b: best[1].id, len: Math.max(1, bd), prog: 0, done: false, cond: 1, at: civ.t }); return; }
  }
}

// ------------------------------------------------------------------ demography, learning, decay, plateaus
function demography(civ, P, worst, tick) {
  const sp = P.species, n = totalPop(civ), cover = n > 0 ? Math.min(1, unitsHoused(civ, P) * sp.social.unitSize / n) : 1;
  const cap = sp.life.softCap ? Math.max(0, 1 - n / (housingUnits(civ, P) * sp.social.unitSize * 1.15 + sp.life.refuge)) : 1;
  let born = civ.vigour * civ.pop.adult * sp.life.birth * Math.pow(worst, 2) * (0.35 + 0.65 * cover) * cap;
  const mature = civ.pop.juv / sp.life.matureMonths, jd = sp.life.juvDeath * (1 + 2 * (1 - worst)), ad = (sp.life.death + (1 - worst) * sp.life.starve) * (1 + (cover < 0.9 ? (0.9 - cover) : 0));
  const dj = civ.pop.juv * jd, da = civ.pop.adult * ad;
  civ.pop.juv = Math.max(0, civ.pop.juv + born - mature - dj); civ.pop.adult = Math.max(0, civ.pop.adult + mature - da);
  civ.flow.born = born; civ.flow.died = dj + da; civ.flow.starved = (1 - worst) * civ.pop.adult * sp.life.starve;
  // an individual cannot be a fraction below a small remnant: very small remnants fade
  if (totalPop(civ) < 1.2 && civ.t > 12) { civ.pop.juv *= 0.5; civ.pop.adult *= 0.5; }
}
function learn(civ, P, M, tick) {
  const sp = P.species, n = civ.pop.adult; if (n <= 0) return;
  const rate = civ.drive * n * sp.mind.learn * (1 + sp.mind.social * Math.min(1, n / 40)) * (1 + M.learn) * (0.5 + 0.5 * (civ.sat[P.species.needs[0].kind] === undefined ? 1 : civ.sat[P.species.needs[0].kind]));
  let pool = rate;
  for (const id of P.advanceOrder) {
    const a = P.advances[id], st = civ.adv[id]; if (st.done) continue;
    if (!a.requires.every(r => civ.adv[r].done) || !holds(civ, P, a.when)) continue;
    const effort = a.effort * (0.8 + 0.4 * keyed(civ.seed, STREAM.civilization, civ.id, 0, 200 + P.advanceOrder.indexOf(id)));
    const take = Math.min(pool, effort - st.prog); st.prog += take; pool -= take; civ.K += take;
    if (st.prog >= effort - 1e-9) { st.done = true; st.at = civ.t; note(civ, 'advance', a.text); }
    if (pool <= 1e-9) break;
  }
}
function decay(civ, P, env, wx, tick) {
  const exposure = wx.storm || 0;
  for (const s of civ.structures) {
    if (!s.done || s.ruined) continue; const d = P.structures[s.kind]; let rate = d.decay * (1 + wx.rain * P.hazards.rainWear);
    if (exposure > 0 && keyed(civ.seed, STREAM.civilization, civ.id, tick, 300 + s.id) < P.hazards.stormHit * exposure * (1 + s.level * P.hazards.levelExposure)) { rate += P.hazards.stormDamage * (0.5 + keyed(civ.seed, STREAM.civilization, civ.id, tick, 400 + s.id)); civ.stats.lost++; }
    s.cond -= rate; if (s.cond <= 0.05) ruin(civ, P, env, s);
  }
  for (const l of civ.links) { if (!l.done || l.ruined) continue; l.cond -= P.links[l.kind].decay * (1 + wx.rain * P.hazards.rainWear); const A = civ.structures.find(s => s.id === l.a), B = civ.structures.find(s => s.id === l.b); if (l.cond <= 0.05 || !A || !B || A.ruined || B.ruined) l.ruined = true; }
  // spoilage of perishable stock returns to the land (explicit deposit)
  for (const k in civ.stock) { const sp = P.resources[k].spoil; if (sp && civ.stock[k] > 0) { const loss = civ.stock[k] * sp; civ.stock[k] -= loss; add(civ.ledger.spoiled, k, loss); env.deposit(k, civ.anchor.x, civ.anchor.y, loss); add(civ.ledger.deposited, k, loss); } const over = civ.stock[k] - storageCap(civ, P, k); if (over > 0) { civ.stock[k] -= over; add(civ.ledger.spoiled, k, over); env.deposit(k, civ.anchor.x, civ.anchor.y, over); add(civ.ledger.deposited, k, over); } }
  // structures without a home for anyone stay empty; a structure no one maintains and that has not been used decays on (above)
}
function ruin(civ, P, env, s) {
  s.ruined = true; s.ruinedAt = civ.t; civ.stats.ruined++; civ.ruins.push({ x: s.x, y: s.y, kind: s.kind, level: s.level, t: civ.t, v: s.v });
  const d = P.structures[s.kind]; for (const k in d.cost) { const back = d.cost[k] * 0.4; env.deposit(k, s.x, s.y, back); add(civ.ledger.deposited, k, back); }
  note(civ, 'ruin', P.text.ruin);
}
function plateaus(civ, P) {
  const cur = P.plateaus.find(p => p.id === civ.plateau); let target = null;
  for (const p of P.plateaus) { if (p.id === civ.plateau || !(p.from || []).includes(civ.plateau)) continue; if (holds(civ, P, p.enter) && (!target || p.rank > target.rank)) target = p; }
  if (target) { if (++civ.up >= P.labour.upMonths) setPlateau(civ, P, target); } else civ.up = 0;
  if (cur.keep && !holds(civ, P, cur.keep)) { if (++civ.down >= P.labour.downMonths) { const back = P.plateaus.find(p => (cur.from || [])[0] === p.id); if (back) { setPlateau(civ, P, back, true); } } } else civ.down = 0;
}
function setPlateau(civ, P, p, down) { civ.plateau = p.id; civ.plateauSince = civ.t; civ.up = 0; civ.down = 0; civ.plateauLog.push({ t: civ.t, id: p.id, down: !!down }); note(civ, down ? 'regress' : 'plateau', down ? P.text.regress : p.text); }
function note(civ, kind, text) { if (!text) return; civ.chronicle.push({ t: civ.t, kind, text }); if (civ.chronicle.length > 200) civ.chronicle.shift(); }

// ------------------------------------------------------------------ persistence helpers and hashing
export function snapshotCiv(civ) { return JSON.parse(JSON.stringify(civ)); }
export function restoreCiv(o) {
  if (!o || o.v !== 1 || !o.pop || !Array.isArray(o.structures)) throw new Error('not a civilization record');
  const c = JSON.parse(JSON.stringify(o)); if (!c.hist) c.hist = []; if (!c.hubs) c.hubs = [{ id: 0, x: c.anchor.x, y: c.anchor.y, district: 'core', at: 0 }];
  for (const v of [c.pop.juv, c.pop.adult, c.K, ...Object.values(c.stock)]) if (!Number.isFinite(v) || v < 0) throw new Error('civilization record damaged: a negative or non-finite value');
  return c;
}
export function hashCiv(civ) {
  let h = 2166136261 >>> 0; const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  const mix = v => { f[0] = v; h = Math.imul(h ^ u[0], 16777619) >>> 0; h = Math.imul(h ^ u[1], 16777619) >>> 0; };
  mix(civ.t); mix(civ.pop.juv); mix(civ.pop.adult); mix(civ.K); for (const k of Object.keys(civ.stock).sort()) mix(civ.stock[k]);
  for (const s of civ.structures) { mix(s.id); mix(s.x); mix(s.y); mix(s.level); mix(s.prog); mix(s.cond); mix(s.ruined ? 1 : 0); }
  for (const l of civ.links) { mix(l.id); mix(l.prog); mix(l.cond); }
  for (const a of Object.keys(civ.adv).sort()) mix(civ.adv[a].prog); for (const ch of civ.plateau) mix(ch.charCodeAt(0)); return h >>> 0;
}
export function summarize(civ, P) {
  const o = { t: civ.t, year: Math.floor(civ.t / 12) + 1, pop: R3(totalPop(civ)), adults: R3(civ.pop.adult), plateau: civ.plateau, K: R3(civ.K), status: civ.status, structures: {}, links: {}, stock: {} };
  for (const s of civ.structures) if (s.done && !s.ruined) o.structures[s.kind] = (o.structures[s.kind] || 0) + 1;
  for (const l of civ.links) if (l.done && !l.ruined) o.links[l.kind] = (o.links[l.kind] || 0) + 1;
  for (const k in civ.stock) o.stock[k] = R3(civ.stock[k]);
  o.advances = Object.keys(civ.adv).filter(a => civ.adv[a].done).length; o.maxLevel = measure(civ, P, 'maxLevel'); return o;
}
