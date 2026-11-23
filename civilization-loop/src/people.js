// The visible population (Visual Simulation layer). It reads the simulation (population, era, buildings, roads, fields, the coast)
// and the daily schedules (life.js), and shows a representative crowd: how many people are outdoors and what they do depends on
// the city's real population, its places and the hour. People walk the street network on the sidewalks (routes are found on the
// road graph), go in and out of homes, shops, offices and factories, work the fields, gather at fires, markets, temples, parks and
// the waterfront, and crowd around a celebration. Rendering only: it never changes the simulation; randomness here is visual.
import { N, G, idx, inb } from './world.js';
import { BT } from './buildings.js';
import { Z } from './plan.js';
import { visibleCount, activityMix, pickActivity } from './life.js';

const rnd = Math.random, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pickOf = a => a[(rnd() * a.length) | 0];
export function createCrowd() { return { list: [], places: null, key: '', era: -1, want: 0, watch: null, prev: new Int32Array(N * N), seen: new Int32Array(N * N), stamp: 0, stats: { routed: 0, straight: 0 } }; }

// ---------------------------------------------------------------- places (rebuilt when the world changes)
const walkRoad = (W, t, era) => W.road[t] >= (era <= 1 ? 1 : 2) && (W.ground[t] !== G.WATER || W.bridge[t] > 0);
function doorOf(S, b) {
  const W = S.world, era = S.era;
  for (let i = 0; i < b.w; i++) { const x = b.x + i, y = b.y + b.d; if (inb(x, y) && walkRoad(W, idx(x, y), era)) return { x: b.x + b.w / 2, y: b.y + b.d + 0.22, rt: idx(Math.floor(b.x + b.w / 2) < b.x + b.w ? Math.min(b.x + b.w - 1, Math.floor(b.x + b.w / 2)) : x, y), b }; }
  for (let j = 0; j < b.d; j++) { const x = b.x + b.w, y = b.y + j; if (inb(x, y) && walkRoad(W, idx(x, y), era)) return { x: b.x + b.w + 0.22, y: b.y + b.d / 2, rt: idx(x, Math.min(b.y + b.d - 1, Math.floor(b.y + b.d / 2))), b }; }
  return { x: b.x + b.w / 2, y: Math.min(N - 0.5, b.y + b.d + 0.22), rt: -1, b };
}
function buildPlaces(S) {
  const W = S.world, P = S.P, era = S.era, live = S.buildings.filter(b => b.done && !b.ruined && !b.abandoned && !b.waiting);
  const by = t => live.filter(b => t.includes(b.type));
  const L = { homes: [], fields: [], markets: [], workshops: [], sites: [], temples: [], fish: [], forest: [], fires: [], factories: [], stations: [], shops: [], offices: [], parks: [], cafes: [], promenade: [], plaza: [], streets: [], nightlife: [], skywalks: [], docks: [] };
  for (const b of by(['house', 'apartment', 'shelter', 'tower'])) L.homes.push(doorOf(S, b));
  for (const b of by(['farm'])) L.fields.push({ b, x: b.x, y: b.y });
  for (const b of by(['market'])) { const d = doorOf(S, b); L.markets.push(d); L.shops.push(d); }
  for (const b of by(['workshop', 'storage'])) L.workshops.push(doorOf(S, b));
  for (const b of S.buildings) if (!b.done && !b.ruined && !b.waiting) L.sites.push(doorOf(S, b));
  for (const b of by(['temple'])) { for (let i = 0; i < b.w; i++) L.temples.push({ x: b.x + i + 0.5, y: b.y + b.d - 0.35, b }); for (let j = 0; j < b.d; j++) L.temples.push({ x: b.x + b.w - 0.35, y: b.y + j + 0.5, b }); const d = doorOf(S, b); L.temples.push(d, d); }
  for (const b of by(['factory'])) { const d = doorOf(S, b); L.factories.push(d); for (let i = 0; i < b.w; i += 2) L.factories.push({ x: b.x + i + 0.5, y: b.y + b.d - 0.3, b }); }
  for (const b of by(['station'])) { for (let i = 0; i < b.w; i++) L.stations.push({ x: b.x + i + 0.5, y: b.y + b.d - 0.3, b }); L.stations.push(doorOf(S, b)); }
  for (const b of by(['office', 'tower', 'landmark', 'port', 'academy'])) L.offices.push(doorOf(S, b));
  for (const b of by(['park'])) for (let k = 0; k < 4; k++) L.parks.push({ x: b.x + 0.3 + rnd() * 1.4, y: b.y + 0.3 + rnd() * 1.4, b });
  if (era >= 6) for (const b of by(['tower', 'landmark', 'port'])) { const d = doorOf(S, b); L.plaza.push(d); if (d.rt >= 0) L.plaza.push({ x: (d.rt % N) + 0.5, y: ((d.rt / N) | 0) + 0.5 }); }
  // the cave and the shelters: fires and the camp
  if (era <= 1) { const cv = W.cave; L.fires.push({ x: cv.x + 0.5, y: cv.y + 1.15, r: 0.85 }); for (const b of by(['shelter'])) L.fires.push({ x: b.x + 1, y: b.y + b.d + 0.35, r: 0.7 }); }
  // tiles: streets (by district), the waterfront, river banks for fishing, the forest edge
  const cx = S.center.x, cy = S.center.y;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y), d = Math.hypot(x - cx, y - cy);
    if (walkRoad(W, t, era) && W.ground[t] !== G.WATER) {
      L.streets.push(t); let z = P.zone[t]; if (!z) for (const [dx, dy] of DIRS) { const u = inb(x + dx, y + dy) ? P.zone[idx(x + dx, y + dy)] : 0; if (u === Z.DOWN || u === Z.COM) { z = u; break; } }   // a street takes its neighbours' district
      if ((z === Z.DOWN || z === Z.COM) && era >= 4) { L.nightlife.push(t); if (rnd() < 0.08) L.cafes.push({ x: x + 0.2 + rnd() * 0.6, y: y + 0.2 + rnd() * 0.6 }); }
      if (P.street[t] === 4) L.promenade.push(t);
    }
    if (W.ground[t] === G.GRASS && W.seaDist[t] === 1 && era >= 3 && x > P.mouthX && W.bld[t] < 0 && !W.tree[t]) L.promenade.push(t);
    if (era <= 3 && W.ground[t] === G.GRASS && W.waterDist[t] === 1 && !W.sea[t] && W.bld[t] < 0 && d < 16) L.fish.push({ x: x + 0.5, y: y + 0.5 });
    if (W.dock[t] && era <= 3) L.docks.push({ x: x + 0.5, y: y + 0.4 }); else if (W.dock[t]) L.docks.push({ x: x + 0.5, y: y + 0.4 });
    if (era <= 2 && W.tree[t] > 0 && W.ground[t] === G.GRASS && d > 4 && d < 13) L.forest.push({ x: x + 0.5, y: y + 0.5 });
  }
  for (const d of L.docks) if (era <= 3) L.fish.push(d);
  // sky bridges between neighbouring megatowers (the renderer draws the same pairs)
  if (era >= 6) { const tw = live.filter(b => b.type === 'tower' && (b.era || 0) >= 6); for (const a of tw) for (const c of tw) { if (c.x === a.x + 5 && c.y === a.y) L.skywalks.push({ x0: a.x + 3.7, x1: a.x + 5.3, y: a.y + 1.85, axis: 'x', z: 104 }); if (c.y === a.y + 5 && c.x === a.x) L.skywalks.push({ y0: a.y + 3.7, y1: a.y + 5.3, x: a.x + 1.85, axis: 'y', z: 104 }); } }
  // streets near the centre are busier: sort by distance and keep a weighted index
  L.streets.sort((a, b) => Math.hypot(a % N - cx, (a / N | 0) - cy) - Math.hypot(b % N - cx, (b / N | 0) - cy));
  return L;
}
// which activities have places right now
function available(L, era) {
  return { fire: L.fires.length, hunt: L.forest.length, gather: L.forest.length, farm: L.fields.length, carry: L.fields.length + L.workshops.length + L.factories.length + L.docks.length + (era === 0 && L.fires.length && L.forest.length ? 1 : 0), market: L.markets.length,
    craft: L.workshops.length, build: L.sites.length, temple: L.temples.length, fish: L.fish.length, walk: L.streets.length || era <= 1, talk: L.streets.length || L.fires.length, commute: L.homes.length && (L.factories.length + L.offices.length + L.workshops.length) && L.streets.length,
    factory: L.factories.length, station: L.stations.length, shop: L.shops.length + L.offices.length, office: L.offices.length, park: L.parks.length, cafe: L.cafes.length, promenade: L.promenade.length,
    robot: L.streets.length, skywalk: L.skywalks.length, nightlife: L.nightlife.length, plaza: L.plaza.length };
}

// ---------------------------------------------------------------- routes on the road graph (breadth-first, bounded)
function route(C, S, from, to) {
  const W = S.world, era = S.era; if (from < 0 || to < 0 || from === to) return null;
  const st = ++C.stamp, prev = C.prev, seen = C.seen, q = [from]; seen[from] = st; prev[from] = -1; let qi = 0;
  while (qi < q.length && qi < 2600) {
    const t = q[qi++]; if (t === to) break;
    const x = t % N, y = (t / N) | 0;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const u = idx(nx, ny); if (seen[u] === st || !walkRoad(W, u, era)) continue; seen[u] = st; prev[u] = t; q.push(u); }
  }
  if (seen[to] !== st) return null;
  const path = []; for (let t = to; t !== -1; t = prev[t]) path.push(t); path.reverse(); return path;
}
// waypoints on the sidewalk: tile centres offset to the walker's side of the street
function waypoints(path, lane) {
  const pts = [];
  for (let k = 0; k < path.length; k++) {
    const t = path[k], x = t % N, y = (t / N) | 0, n = path[Math.min(path.length - 1, k + 1)], p = path[Math.max(0, k - 1)];
    let dx = (n % N) - (p % N), dy = ((n / N) | 0) - ((p / N) | 0); const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    pts.push({ x: x + 0.5 - dy * lane, y: y + 0.5 + dx * lane });
  }
  return pts;
}
const nearestStreet = (S, x, y, L) => { const W = S.world; let best = -1, bd = 1e9; for (let r = 0; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const tx = Math.floor(x) + dx, ty = Math.floor(y) + dy; if (!inb(tx, ty)) continue; const t = idx(tx, ty); if (!walkRoad(W, t, S.era) || W.ground[t] === G.WATER) continue; const d = Math.abs(dx) + Math.abs(dy); if (d < bd) { bd = d; best = t; } } return best; };
function streetNear(L, bias) { const n = L.streets.length; if (!n) return -1; const k = Math.floor(Math.pow(rnd(), bias) * n); return L.streets[Math.min(n - 1, k)]; }

// ---------------------------------------------------------------- agents
function newAgent(era) { return { i: (rnd() * 4000) | 0, era, x: 0, y: 0, z: 0, act: 'walk', pts: null, pi: 0, tx: 0, ty: 0, state: 'do', t: 0, pose: 'idle', ph: rnd() * 10, flip: rnd() < 0.5, alpha: 1, lane: (rnd() < 0.5 ? -1 : 1) * (0.3 + rnd() * 0.1), robot: false }; }
// send the agent to (x, y) (along the streets when there are streets), then do `then` for `dur` seconds
function goTo(C, S, a, x, y, then, dur, opts = {}) {
  a.tx = x; a.ty = y; a.then = then; a.dur = dur; a.carry = !!opts.carry; a.enter = !!opts.enter; a.face = opts.face || null; a.home = !!opts.home;
  const L = C.places, from = nearestStreet(S, a.x, a.y, L), to = nearestStreet(S, x, y, L);
  let path = S.era >= 2 && from >= 0 && to >= 0 ? route(C, S, from, to) : null;
  if (path && path.length > 1) { a.pts = waypoints(path, a.lane); a.pts.push({ x, y }); a.pi = 0; C.stats.routed++; } else { a.pts = [{ x, y }]; a.pi = 0; C.stats.straight++; }
  a.state = 'go';
}
function place(a, p) { a.x = p.x; a.y = p.y; }
const tileXY = t => ({ x: (t % N) + 0.2 + rnd() * 0.6, y: ((t / N) | 0) + 0.2 + rnd() * 0.6 });
// choose what the agent does next (and where), from the hour's activity mix
// (the visual layer must never break the page: a place that vanished between two rebuilds sends the person to stand near the centre)
function assign(C, S, a, hour, fresh) {
  try { assignTo(C, S, a, hour, fresh); }
  catch (e) { a.act = 'walk'; a.robot = false; a.z = 0; if (fresh || !Number.isFinite(a.x)) { a.x = S.center.x + (rnd() - 0.5) * 3; a.y = S.center.y + (rnd() - 0.5) * 3; } doing(a, 'idle', 2 + rnd() * 3); C.stats.fallback = (C.stats.fallback || 0) + 1; }
}
function assignTo(C, S, a, hour, fresh) {
  const L = C.places, era = S.era;
  if (C.watch && rnd() < 0.75) { const w = C.watch, ang = rnd() * 6.283, r = w.r * (0.45 + rnd() * 0.55), x = clamp(w.x + Math.cos(ang) * r, 1, N - 2), y = clamp(w.y + Math.sin(ang) * r * 0.8 + w.r * 0.35, 1, N - 2); a.act = 'watch'; return fresh ? (place(a, { x, y }), doing(a, 'cheer', 20 + rnd() * 30, w)) : goTo(C, S, a, x, y, 'cheer', 20 + rnd() * 30, { face: w }); }
  const mix = activityMix(era, hour, available(L, era)); const act = pickActivity(mix, rnd()); a.act = act; a.robot = act === 'robot'; a.z = 0;
  const near = p => p, home = L.homes.length ? pickOf(L.homes) : null;
  const go = (p, then, dur, o) => fresh ? (place(a, p), doing(a, then, dur * rnd(), o && o.face)) : goTo(C, S, a, p.x, p.y, then, dur, o);
  switch (act) {
    case 'fire': { const f = pickOf(L.fires), ang = rnd() * 6.283; return go({ x: f.x + Math.cos(ang) * f.r, y: f.y + Math.sin(ang) * f.r * 0.7 }, 'sit', 25 + rnd() * 40, { face: f }); }
    case 'hunt': case 'gather': { const p = pickOf(L.forest); return go(p, act === 'hunt' ? 'idle' : 'work', 6 + rnd() * 10); }
    case 'farm': { const f = pickOf(L.fields); return go({ x: f.x + 0.4 + rnd() * 2.2, y: f.y + 0.4 + rnd() * 2.2 }, 'work', 14 + rnd() * 20); }
    case 'carry': {   // goods to the store: game and roots back to the cave, harvests to the granary, crates from the factories and the docks
      const src = era === 0 && L.forest.length ? pickOf(L.forest) : L.fields.length && era <= 2 ? (() => { const f = pickOf(L.fields); return { x: f.x + 1.5, y: f.y + 2.9 }; })() : pickOf(L.factories.length ? L.factories : L.docks.length ? L.docks : L.workshops);
      const dst = era === 0 && L.fires.length ? pickOf(L.fires) : pickOf(L.workshops.length ? L.workshops : L.markets.length ? L.markets : L.homes);
      if (!dst) return doing(a, 'idle', 3);
      if (fresh) place(a, src || dst); return goTo(C, S, a, dst.x, dst.y, dst.b ? 'enter' : 'idle', 4, { carry: true, enter: !!dst.b }); }
    case 'market': { const m = pickOf(L.markets); return go({ x: m.x + (rnd() - 0.5) * 1.6, y: m.y + rnd() * 0.5 }, rnd() < 0.5 ? 'talk' : 'idle', 10 + rnd() * 20); }
    case 'craft': { const w = pickOf(L.workshops); return go({ x: w.x + (rnd() - 0.5) * 0.8, y: w.y }, 'work', 12 + rnd() * 16); }
    case 'build': { const s = pickOf(L.sites); return go({ x: s.x + (rnd() - 0.5) * 1.6, y: s.y + rnd() * 0.3 }, 'work', 12 + rnd() * 16); }
    case 'temple': { const p = pickOf(L.temples); return go({ x: p.x + (rnd() - 0.5) * 0.5, y: p.y + (rnd() - 0.5) * 0.3 }, rnd() < 0.6 ? 'idle' : 'talk', 15 + rnd() * 25, { face: p.b ? { x: p.b.x + 2, y: p.b.y + 2 } : null }); }
    case 'fish': { const p = pickOf(L.fish); return go(p, 'fish', 20 + rnd() * 30); }
    case 'factory': { const f = pickOf(L.factories); return go({ x: f.x + (rnd() - 0.5) * 1.2, y: f.y + rnd() * 0.3 }, rnd() < 0.5 ? 'work' : 'idle', 10 + rnd() * 15); }
    case 'station': { const p = pickOf(L.stations); return go({ x: p.x + (rnd() - 0.5) * 0.6, y: p.y }, 'idle', 15 + rnd() * 20); }
    case 'shop': case 'office': { const d = pickOf(act === 'shop' && L.shops.length ? L.shops : L.offices.length ? L.offices : L.shops); if (fresh) place(a, tileXY(streetNear(L, 1.6))); return goTo(C, S, a, d.x, d.y, 'enter', 6 + rnd() * 14, { enter: true }); }
    case 'commute': {
      const work = pickOf([...L.factories, ...L.offices, ...L.workshops].filter(p => p.b)) || pickOf(L.offices) || pickOf(L.workshops), toWork = hour < 13;
      const from = toWork ? home : work, to = toWork ? work : home; if (!from || !to) return assign(C, S, a, hour, fresh);
      if (fresh) place(a, tileXY(streetNear(L, 1.3))); else place(a, from); a.alpha = fresh ? 1 : 0; return goTo(C, S, a, to.x, to.y, 'enter', 30, { enter: true });
    }
    case 'park': { const p = pickOf(L.parks); return go(p, rnd() < 0.6 ? 'sit' : 'idle', 15 + rnd() * 30); }
    case 'cafe': { const p = pickOf(L.cafes); a.cafe = p; return go(p, 'sit', 20 + rnd() * 30); }
    case 'promenade': { const t = pickOf(L.promenade); const p = tileXY(t); return go(p, rnd() < 0.4 ? 'idle' : 'walkon', 10 + rnd() * 15); }
    case 'skywalk': { const s = pickOf(L.skywalks); a.z = s.z; const u = rnd(); if (s.axis === 'x') { a.x = s.x0 + (s.x1 - s.x0) * u; a.y = s.y; a.pts = [{ x: rnd() < 0.5 ? s.x0 : s.x1, y: s.y }]; } else { a.y = s.y0 + (s.y1 - s.y0) * u; a.x = s.x; a.pts = [{ x: s.x, y: rnd() < 0.5 ? s.y0 : s.y1 }]; } a.pi = 0; a.state = 'go'; a.then = 'idle'; a.dur = 3 + rnd() * 5; a.sky = s; return; }
    case 'plaza': { const p = pickOf(L.plaza); return go({ x: p.x + (rnd() - 0.5) * 1.4, y: p.y + (rnd() - 0.5) * 0.8 }, rnd() < 0.5 ? 'idle' : 'talk', 15 + rnd() * 25); }
    case 'nightlife': { const t = pickOf(L.nightlife); return go(tileXY(t), rnd() < 0.5 ? 'talk' : 'walkon', 8 + rnd() * 14); }
    case 'talk': { const t = L.streets.length ? streetNear(L, 1.5) : -1; const p = t >= 0 ? tileXY(t) : (L.fires[0] || { x: S.center.x, y: S.center.y }); return go(p, 'talk', 10 + rnd() * 18); }
    case 'robot': default: {
      if (!L.streets.length) { const p = { x: S.center.x + (rnd() - 0.5) * 6, y: S.center.y + (rnd() - 0.5) * 6 }; return go(p, 'idle', 3 + rnd() * 5); }
      const t = streetNear(L, act === 'robot' ? 1.2 : 1.6); const p = tileXY(t);
      if (fresh) { place(a, tileXY(streetNear(L, 1.6))); }
      return goTo(C, S, a, p.x, p.y, act === 'robot' ? 'idle' : 'walkon', act === 'robot' ? 1 : 2 + rnd() * 4);
    }
  }
}
function doing(a, pose, dur, face) { a.state = 'do'; a.pose = pose === 'walkon' ? 'idle' : pose; a.t = dur; a.face = face || null; a.pts = null; if (face) a.flip = (face.x - a.x) - (face.y - a.y) < 0; }

// ---------------------------------------------------------------- update
export function updateCrowd(C, S, dt, sp, hour, lod) {
  const W = S.world, era = S.era, live = S.civ.status === 'living';
  const key = `${W.ver >> 4}.${era}.${S.civ.status}`;   // places are rebuilt every 16 world changes or on an era change
  if (!C.places || (key !== C.key && (C.placesAt === undefined || C.t - C.placesAt > 1.2)) || era !== C.era) { C.places = buildPlaces(S); C.key = key; C.placesAt = C.t || 0; }
  C.t = (C.t || 0) + dt;
  const eraChanged = era !== C.era; C.era = era; if (eraChanged) C.list.length = 0;
  C.want = live ? visibleCount(era, S.pop, hour) + (C.watch ? Math.min(90, 20 + (C.watch.n || 60)) : 0) : 0;
  // a new people is seen arriving: in the last months of the abandonment a band of migrants walks to the ancestral cave
  const gap = S.civ.status === 'gap';
  if (gap && S.gapLeft <= 48) {
    if (!C.band) { C.band = true; C.list.length = 0; const cv = W.cave; for (let k = 0; k < 14; k++) { const a = newAgent(0); const ang = 0.4 + k * 0.17; a.x = clamp(cv.x + 0.5 + Math.cos(ang) * (13 + (k % 3)), 2, N - 3); a.y = clamp(cv.y + 3 + Math.sin(ang) * (11 + (k % 4)), 2, N - 3); a.act = 'migrate'; goTo(C, S, a, cv.x + 0.5 + (rnd() - 0.5) * 2.4, cv.y + 1.8 + rnd() * 0.8, 'sit', 40 + rnd() * 30, { carry: k % 2 === 0 }); C.list.push(a); } }
  } else if (!gap) C.band = false;
  // fill: at once when the crowd is empty (the world is alive on the first frame), then a few people per second from their doors
  const fresh = C.list.length === 0;
  let budget = fresh ? C.want : Math.max(1, Math.round(dt * 14));
  while (C.list.length < C.want && budget-- > 0 && !gap) { const a = newAgent(era); assign(C, S, a, hour, fresh); C.list.push(a); }
  // too many outdoors for the hour: the extra people walk home and go in
  if (C.list.length > C.want && !(gap && C.band)) { let extra = C.list.length - C.want; for (const a of C.list) { if (extra <= 0) break; if (!a.home && a.act !== 'watch' && a.state !== 'in') { const h = C.places.homes.length ? pickOf(C.places.homes) : null; if (h && era >= 1 && !a.robot && !a.sky) goTo(C, S, a, h.x, h.y, 'enter', 1, { enter: true, home: true }); else a.gone = true; extra--; } } }
  const cap = Math.round(C.want * 1.6 + (C.band ? 24 : 10)); if (C.list.length > cap) C.list.splice(0, C.list.length - cap);
  const mv = dt * sp;
  for (const a of C.list) {
    a.ph += dt;
    if (a.state === 'go') {
      const p = a.pts[a.pi], dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy), v = (a.robot ? 0.95 : a.sky ? 0.5 : a.carry ? 0.55 : 0.68) * mv;
      if (d > 1e-3) { const s = Math.min(d, v); a.x += dx / d * s; a.y += dy / d * s; if (Math.abs(dx - dy) > 0.02) a.flip = dx - dy < 0; }
      if (d <= v + 1e-3) { a.pi++; if (a.pi >= a.pts.length) { if (a.enter) { a.state = 'in'; a.t = a.home ? 0 : a.dur; } else doing(a, a.then, a.dur, a.face); } }
      a.pose = a.carry ? 'carry' : 'walk'; a.alpha = Math.min(1, a.alpha + dt * 2);
    } else if (a.state === 'do') {
      a.t -= dt; if (a.face) a.flip = (a.face.x - a.x) - (a.face.y - a.y) < 0;
      if (a.act === 'watch' && C.watch) a.pose = (Math.floor(a.ph * 1.2 + a.i) % 5 === 0) ? 'cheer' : 'idle';
      if (a.t <= 0) { if (a.act === 'watch' && C.watch && rnd() < 0.85) { a.t = 10 + rnd() * 20; } else assign(C, S, a, hour, false); }
    } else if (a.state === 'in') { a.alpha = Math.max(0, a.alpha - dt * 2.5); a.t -= dt; if (a.t <= 0) { if (a.home) a.gone = true; else { a.alpha = 0; assign(C, S, a, hour, false); } } }
    if (a.gone) continue;
  }
  if (C.list.some(a => a.gone || (a.state === 'in' && a.home && a.alpha <= 0))) C.list = C.list.filter(a => !a.gone && !(a.state === 'in' && a.home && a.alpha <= 0));
  // a celebration ended: watchers go back to their lives
  if (!C.watch) for (const a of C.list) if (a.act === 'watch' && a.state === 'do') a.t = Math.min(a.t, rnd() * 4);
}
// statistics for tests and diagnostics
export function crowdStats(C) {
  const by = {}; let vis = 0, onRoad = 0, moving = 0;
  for (const a of C.list) { by[a.act] = (by[a.act] || 0) + 1; if (a.state !== 'in' && a.alpha > 0.3) vis++; if (a.state === 'go') moving++; }
  return { count: C.list.length, visible: vis, want: C.want, moving, by, routed: C.stats.routed, straight: C.stats.straight };
}
