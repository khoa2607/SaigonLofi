// Visual agents (Visual Simulation layer): people, animals, road vehicles, trains, boats, aircraft and the aerial traffic of 2088.
// They read the simulation state (population, era, roads, rails, the airport) and never change it. Movement follows real paths:
// vehicles drive the road graph in lanes and stop at traffic lights, trains run on laid track, boats follow the river,
// aircraft use the runway, flying cars keep to air corridors above the avenues. Randomness here is visual only.
import { N, G, idx, inb } from './world.js';
import { createCrowd, updateCrowd } from './people.js';
import { trafficShare } from './life.js';
import { BT } from './buildings.js';
import { ROAD_KINDS, TRAIN, BOATS, SHIPS } from './art-veh.js';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const rnd = Math.random;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const DECK = [0, 3, 3, 4, 5, 6, 7, 8];   // bridge deck height (px) by bridge era + 1
export const HWY_Z = 26, RAIL_Z = 20;

export function createTraffic() {
  return { crowd: createCrowd(), deer: [], buffalo: [], cars: [], hwy: [], trains: [], boats: [], ships: [], planes: [], fly: [], drones: [], shuttles: [], haulers: [], t: 0, lightT: 0, hour: 12 };
}
let curGen = 0;   // the civilization generation whose roads are in use (older roads are ruins until adopted)
const isRoad = (W, x, y) => inb(x, y) && W.road[idx(x, y)] >= 2 && W.roadGen[idx(x, y)] === curGen && (W.ground[idx(x, y)] !== G.WATER || W.bridge[idx(x, y)]);
const intersection = (W, x, y) => { let n = 0; for (const [dx, dy] of DIRS) if (isRoad(W, x + dx, y + dy)) n++; return n >= 3; };
export function signalPhase(T, x, y) { return Math.floor((T.lightT + ((x * 7 + y * 13) % 5)) / 7) % 2; }   // 0: x-axis green, 1: y-axis green

export function updateTraffic(T, S, dt, sp) {
  const W = S.world, P = S.P, era = S.era, live = S.civ.status === 'living', night = T.night || 0; curGen = S.civ.n;
  T.t += dt; T.lightT += dt;
  const mv = dt * sp;
  // ---------------------------------------------------------------- people: the visible population and its daily life (people.js, life.js)
  updateCrowd(T.crowd, S, dt, sp, T.hour);
  const rush = trafficShare(era, T.hour);   // the hour's traffic rhythm (commuter peaks, quiet nights; 2088 never sleeps)
  // ---------------------------------------------------------------- animals: deer in the forest (wild game), buffalo by the fields
  // C1c: inside the application there is exactly ONE species per world, so no other creature is drawn (the `game` resource of the economy is unchanged; it is only no longer shown as deer)
  const wantD = globalThis.CL_APP ? 0 : !live ? 11 : clamp(Math.round(S.game / Math.max(1, S.gameCap) * (era <= 1 ? 7 : 3)), 0, 8);   // standalone: while the valley is empty the wildlife returns
  while (T.deer.length < wantD) { const p = randomTile(S, t => W.tree[t] > 0 || (W.ground[t] === G.GRASS && !P.city[t])); if (!p) break; T.deer.push({ x: p[0], y: p[1], tx: p[0], ty: p[1], wait: rnd() * 4, ph: rnd() * 9 }); }
  while (T.deer.length > wantD) T.deer.pop();
  const farms = live && era >= 1 && era <= 3 ? S.buildings.filter(b => b.type === 'farm' && b.done && !b.ruined) : [];
  const wantB = globalThis.CL_APP ? 0 : Math.min(farms.length, era <= 2 ? 6 : 2);
  while (T.buffalo.length < wantB) { const f = farms[(rnd() * farms.length) | 0]; T.buffalo.push({ x: f.x + 1.5, y: f.y + 1.5, tx: f.x + 1.5, ty: f.y + 1.5, farm: f, wait: rnd() * 5, ph: rnd() * 9 }); }
  while (T.buffalo.length > wantB) T.buffalo.pop();
  for (const e of T.deer) wander(S, e, dt * 0.55, 8, 4);
  for (const e of T.buffalo) { if (e.farm && (e.farm.ruined || !e.farm.done)) { e.farm = null; } const f = e.farm; if (f) { const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy); if (d > 0.1) { const st = Math.min(d, 0.25 * dt); e.x += dx / d * st; e.y += dy / d * st; e.moving = true; e.flip = dx - dy < 0; } else { e.moving = false; e.wait -= dt; if (e.wait <= 0) { e.tx = f.x + 0.4 + rnd() * 2.2; e.ty = f.y + 0.4 + rnd() * 2.2; e.wait = 3 + rnd() * 6; } } } e.ph += dt; }
  // ---------------------------------------------------------------- road vehicles on the road graph
  const kinds = ROAD_KINDS[era] || [], roadsN = T.roadCount ?? 0;
  const wantC = live && kinds.length ? Math.round(Math.min([0, 3, 6, 12, 60, 80, 64][era], Math.round(Math.sqrt(S.pop) * [0, 0.25, 0.4, 0.55, 1.5, 1.2, 0.7][era]), Math.floor(roadsN / 4)) * rush) : 0;
  T.occ = new Map(); for (const c of T.cars) { const k = c.tx * 128 + c.ty; (T.occ.get(k) || T.occ.set(k, []).get(k)).push(c); }
  let guard = 0; while (T.cars.length < wantC && guard++ < 4) { const c = spawnCar(S, kinds); if (c) T.cars.push(c); else break; }
  if (T.cars.length > wantC) T.cars.splice(0, T.cars.length - wantC);
  for (let i = T.cars.length - 1; i >= 0; i--) { const c = T.cars[i]; if (!driveCar(T, S, c, mv)) T.cars.splice(i, 1); }
  // ---------------------------------------------------------------- the elevated highway (modern and later)
  const hwyTiles = S.infra.hwy || 0, wantH = live && era >= 5 && hwyTiles > 20 ? Math.round((era === 6 ? 20 : 28) * rush) : 0;
  while (T.hwy.length < wantH) { const dir = rnd() < 0.5 ? 1 : -1; let x = dir > 0 ? -rnd() * 30 : N + rnd() * 30; T.hwy.push({ x, y: P.yH + 0.5 + (dir > 0 ? 0.2 : -0.2), dir, sp: 2.4 + rnd() * 1.2, kind: kinds[(rnd() * kinds.length) | 0] || 'car5', v: (rnd() * 1000) | 0 }); }
  while (T.hwy.length > wantH) T.hwy.pop();
  for (const h of T.hwy) { h.x += h.dir * h.sp * mv; if (h.x > N + 2) h.x = -2; if (h.x < -2) h.x = N + 2; h.on = inb(Math.floor(h.x), P.yH) && W.hwy[idx(clamp(Math.floor(h.x), 0, N - 1), P.yH)] > 0; }
  // ---------------------------------------------------------------- trains on the laid track
  const TR = TRAIN[era], railOk = live && TR && (S.infra.rail || 0) > 20;
  if (!railOk) T.trains.length = 0;
  else if (T.trains.length < 2 && (T.trains.length === 0 || rnd() < dt * 0.25)) spawnTrain(T, S, TR);   // a line in service always has a train on it
  for (let i = T.trains.length - 1; i >= 0; i--) { if (!runTrain(T.trains[i], S, mv)) T.trains.splice(i, 1); }
  // ---------------------------------------------------------------- boats on the river (from below the falls down to the river mouth)
  const wantBoat = live ? [1, 2, 3, 3, 3, 3, 3][era] : 0, bk = BOATS[era] || ['canoe'];
  const top = W.foot[W.src] + 1, mouth = Math.floor(W.coastY[clamp(Math.round(W.riverX[50]), 0, N - 1)]) - 1.5;
  while (T.boats.length < wantBoat) { const down = rnd() < 0.5; T.boats.push({ y: top + rnd() * (mouth - top), dir: down ? 1 : -1, sp: 0.35 + rnd() * 0.3, kind: bk[(rnd() * bk.length) | 0], off: (rnd() - 0.5) * 0.8, v: (rnd() * 1000) | 0 }); }
  while (T.boats.length > wantBoat) T.boats.pop();
  for (const b of T.boats) { b.y += b.dir * b.sp * mv; if (b.y > mouth || b.y < top) { b.dir *= -1; b.y = clamp(b.y, top, mouth); } const yi = clamp(Math.floor(b.y), 0, N - 1); b.x = W.riverX[yi] + (W.riverX[clamp(yi + 1, 0, N - 1)] - W.riverX[yi]) * (b.y - yi) + b.off; }
  // ---------------------------------------------------------------- ships on the sea: along the coast, and calling at the harbour quays
  const sk = SHIPS[era] || [], docks = live ? dockBerths(S) : [], wantShip = live && sk.length ? Math.min([0, 3, 4, 5, 7, 8, 9][era], 2 + docks.length) : 0;
  while (T.ships.length < wantShip) T.ships.push(newShip(S, sk, docks));
  while (T.ships.length > wantShip) T.ships.pop();
  for (let i = T.ships.length - 1; i >= 0; i--) if (!sail(T.ships[i], mv, dt)) T.ships.splice(i, 1);
  // ---------------------------------------------------------------- aircraft: the airport (modern and later) and airliners high overhead
  const airport = live && era >= 5 && (S.infra.apt || 0) > 60;
  if (airport && T.planes.length < 2 && rnd() < dt * 0.12) T.planes.push(newFlight(P, rnd() < 0.5));
  if (live && era >= 5 && T.planes.filter(p => p.high).length < 1 && rnd() < dt * 0.05) { const dir = rnd() < 0.5 ? 1 : -1; T.planes.push({ high: true, axis: rnd() < 0.5 ? 'x' : 'y', x: dir > 0 ? -6 : N + 6, y: 4 + rnd() * (N - 8), z: 230 + rnd() * 60, dir, sp: 3 }); }
  for (let i = T.planes.length - 1; i >= 0; i--) { if (!fly(T.planes[i], P, mv)) T.planes.splice(i, 1); }
  if (!live || era < 5) T.planes.length = 0;
  // ---------------------------------------------------------------- 2088: flying cars in air corridors, drones, shuttles from the skyport
  const cyber = live && era >= 6;
  // three layers: ground traffic (above), the elevated maglev and highway, and aerial corridors at several heights between the towers
  if (cyber && (!T.lanes || T.lanesVer !== W.ver >> 6)) { T.lanes = airLanes(P, W, cityBox(S)); T.lanesVer = W.ver >> 6; }
  const lanes = cyber ? T.lanes : [], wantF = cyber ? Math.round(118 * (0.55 + 0.45 * rush)) : 0;
  while (T.fly.length < wantF) { const L = lanes[(rnd() * lanes.length) | 0], dir = rnd() < 0.5 ? 1 : -1, bus = rnd() < 0.12; T.fly.push({ L, s: L.s0 + rnd() * (L.s1 - L.s0), dir, sp: bus ? 1.3 : 1.8 + rnd() * 2.2, z: L.z + (dir > 0 ? 0 : 9), kind: bus ? 'skybus' : 'flycar', v: (rnd() * 1000) | 0 }); }
  while (T.fly.length > wantF) T.fly.pop();
  for (const f of T.fly) { f.s += f.dir * f.sp * mv; if (f.s > f.L.s1 + 3) f.s = f.L.s0 - 3; if (f.s < f.L.s0 - 3) f.s = f.L.s1 + 3; if (f.L.axis === 'x') { f.x = f.s; f.y = f.L.c + (f.dir > 0 ? 0.3 : -0.3); } else { f.y = f.s; f.x = f.L.c + (f.dir > 0 ? -0.3 : 0.3); } f.bob = Math.sin(T.t * 2 + f.v) * 0.8; }
  // heavy transport vessels crossing high above the valley, slowly
  const wantHaul = cyber ? 2 : 0;
  while (T.haulers.length < wantHaul) { const dir = rnd() < 0.5 ? 1 : -1, ax = rnd() < 0.5 ? 'x' : 'y'; T.haulers.push({ axis: ax, dir, s: dir > 0 ? -10 - rnd() * 40 : N + 10 + rnd() * 40, c: 12 + rnd() * (N - 30), z: 250 + rnd() * 70, sp: 0.5 + rnd() * 0.3, v: (rnd() * 1000) | 0 }); }
  for (let i = T.haulers.length - 1; i >= 0; i--) { const h = T.haulers[i]; h.s += h.dir * h.sp * mv; if (h.axis === 'x') { h.x = h.s; h.y = h.c; } else { h.y = h.s; h.x = h.c; } if (h.s > N + 60 || h.s < -60 || !cyber) T.haulers.splice(i, 1); }
  const tall = cyber ? S.buildings.filter(b => b.done && !b.ruined && (b.type === 'tower' || b.type === 'landmark' || b.type === 'port' || b.type === 'office')) : [];
  const wantDr = cyber ? Math.min(30, 6 + tall.length * 2) : era === 5 && live ? 5 : 0;
  // drones: some circle the towers, others deliver parcels from tower to tower (they fly straight, hover at the drop, and go on)
  while (T.drones.length < wantDr && (tall.length || era === 5)) { const b = tall[(rnd() * tall.length) | 0] || { x: P.core.x, y: P.core.y, w: 2, d: 2 }; T.drones.push({ b, a: rnd() * 6.28, r: 1 + rnd() * 2.5, z: 40 + rnd() * 150, w: (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.6), deliver: cyber && rnd() < 0.55, wait: 0, v: (rnd() * 1000) | 0 }); }
  while (T.drones.length > wantDr) T.drones.pop();
  for (const d of T.drones) {
    if (d.deliver) {
      if (d.x === undefined) { d.x = d.b.x + d.b.w / 2; d.y = d.b.y + d.b.d + 0.4; }
      if (!d.to || d.wait > 0) { d.wait -= dt; if (d.wait <= 0 && tall.length) { const nb = tall[(rnd() * tall.length) | 0]; d.to = { x: nb.x + nb.w / 2 + (rnd() - 0.5), y: nb.y + nb.d + 0.4 }; } continue; }
      const dx = d.to.x - d.x, dy = d.to.y - d.y, dd = Math.hypot(dx, dy), s = Math.min(dd, 2.2 * mv); if (dd > 1e-3) { d.x += dx / dd * s; d.y += dy / dd * s; d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
      if (dd < 0.05) { d.to = null; d.wait = 1.5 + rnd() * 3; }
      continue;
    }
    d.a += d.w * mv * 0.5; const cx = d.b.x + d.b.w / 2, cy = d.b.y + d.b.d / 2; const tx = cx + Math.cos(d.a) * d.r, ty = cy + Math.sin(d.a) * d.r; d.x = d.x === undefined ? tx : d.x + (tx - d.x) * Math.min(1, dt * 1.5); d.y = d.y === undefined ? ty : d.y + (ty - d.y) * Math.min(1, dt * 1.5);
  }
  const port = cyber ? S.buildings.find(b => b.type === 'port' && b.done && !b.ruined) : null;
  if (port && T.shuttles.length < 1 && rnd() < dt * 0.04) T.shuttles.push({ x: port.x + 2, y: port.y + 2, z: 96, vz: 0 });
  for (let i = T.shuttles.length - 1; i >= 0; i--) { const s = T.shuttles[i]; s.vz += mv * 6; s.z += s.vz * mv; if (s.z > 900) T.shuttles.splice(i, 1); }
  if (!cyber) T.shuttles.length = 0;
}
// Air corridors run above the avenues and the street grid (between the tower blocks), along the waterfront and out over the sea,
// at several heights; each spans [s0, s1] along its axis.
function cityBox(S) { let x0 = N, y0 = N, x1 = 0, y1 = 0; for (const b of S.buildings) if (b.done && !b.ruined && b.type !== 'farm') { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.d); } return x1 > x0 ? { x0, y0, x1, y1 } : null; }
export function airLanes(P, W, box) {
  const coast = W ? Math.floor(Math.min(...W.coastY.slice(P.mouthX + 4, P.xR + 16))) - 2 : P.yA + 30;
  const L = [{ axis: 'x', c: P.yA + 0.5, z: 70 }, { axis: 'x', c: P.yA + 0.5, z: 125 }, { axis: 'y', c: P.xB + 0.5, z: 95 }, { axis: 'y', c: P.xB + 0.5, z: 160 }, { axis: 'x', c: P.yH + 0.5, z: 58 },
    { axis: 'y', c: P.xR + 0.5, z: 110 }, { axis: 'x', c: P.yA + 10.5, z: 140 }, { axis: 'y', c: P.xB + 5.5, z: 185 }, { axis: 'x', c: P.yA + 5.5, z: 92 }, { axis: 'y', c: P.xB - 4.5, z: 130 },
    { axis: 'x', c: coast + 0.5, z: 64 }, { axis: 'x', c: coast + 6.5, z: 120 }, { axis: 'y', c: P.xR + 10.5, z: 150 }];
  for (const l of L) { if (box) { l.s0 = Math.max(-2, (l.axis === 'x' ? box.x0 : box.y0) - 6); l.s1 = Math.min(N + 2, (l.axis === 'x' ? box.x1 : box.y1) + 6); } else { l.s0 = -2; l.s1 = N + 2; } } return L;
}
// harbour berths: the outer edge of the quays built so far (the ships moor against them)
function dockBerths(S) { const W = S.world, out = []; for (const t of S.P.dockList) { if (!W.dock[t]) continue; const x = t % N, y = (t / N) | 0; if (inb(x, y + 1) && W.sea[idx(x, y + 1)] && !W.dock[idx(x, y + 1)]) out.push({ x: x + 0.5, y: y + 1.6, big: W.dock[t] >= 4 }); } return out; }
function newShip(S, kinds, docks) {
  const W = S.world, kind = kinds[(rnd() * kinds.length) | 0], big = kind === 'cargo' || kind === 'cruise' || kind === 'freighter', ly = Math.max(...W.coastY) + (big ? 6 : 3) + rnd() * 6;
  const dir = rnd() < 0.5 ? 1 : -1, x0 = dir > 0 ? 1 + rnd() * 20 : N - 2 - rnd() * 20, x1 = dir > 0 ? N - 1.5 : 1.5;   // ships stay on the map's sea
  const berth = docks.length && (big || kind === 'ferry' || kind === 'hoverferry' || kind === 'fishing') && rnd() < 0.6 ? docks[(rnd() * docks.length) | 0] : null;
  const pts = berth && (big ? berth.big : true) ? [{ x: berth.x, y: ly }, { x: berth.x, y: berth.y + (big ? 1.5 : 0.4), stop: 18 + rnd() * 20 }, { x: berth.x, y: ly }, { x: x1, y: ly }] : [{ x: x1, y: ly }];
  return { kind, x: x0, y: ly, pts, pi: 0, sp: big ? 0.45 : 0.6 + rnd() * 0.3, wait: 0, v: (rnd() * 1000) | 0, axis: 'x', dir };
}
function sail(s, mv, dt) {
  if (s.wait > 0) { s.wait -= dt; return true; }
  const p = s.pts[s.pi]; if (!p) return false;
  const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy), st = Math.min(d, s.sp * mv * (d < 2 ? 0.5 : 1));
  if (d > 1e-3) { s.x += dx / d * st; s.y += dy / d * st; s.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'; s.dir = (s.axis === 'x' ? dx : dy) >= 0 ? 1 : -1; }
  if (d < 0.05) { if (p.stop) s.wait = p.stop; s.pi++; }
  return s.pi < s.pts.length;
}
// ---------------------------------------------------------------- helpers
function walkable(S, x, y) {
  if (x < 0.2 || y < 0.2 || x >= N - 0.2 || y >= N - 0.2) return false;
  const W = S.world, t = idx(Math.floor(x), Math.floor(y)), g = W.ground[t];
  if (g === G.WATER) return W.bridge[t] > 0 || (Math.floor(y) === S.P.yA);   // bridges, and the ford on the avenue line
  if (g === G.MOUNT) return false;
  const b = W.bld[t]; if (b >= 0) { const B = S.buildings[b]; if (B.type !== 'farm' && B.type !== 'park') return false; }
  return true;
}
function randomTile(S, pred) { for (let k = 0; k < 60; k++) { const x = 1 + rnd() * (N - 2), y = 1 + rnd() * (N - 2); if (pred(idx(Math.floor(x), Math.floor(y)))) return [x, y]; } return null; }
function spawnPerson(S, era) {
  const B = S.buildings.filter(b => b.done && !b.ruined && b.type !== 'farm'), b = B.length ? B[(rnd() * B.length) | 0] : null;
  const x = b ? b.x + b.w / 2 : S.center.x, y = b ? b.y + b.d + 0.4 : S.center.y + 1;
  const a = { i: (rnd() * 1000) | 0, x, y, tx: x, ty: y, wait: rnd() * 2, ph: rnd() * 10, era, moving: false, flip: false, role: 'walk' };
  if (!walkable(S, a.x, a.y)) { a.x = a.tx = S.center.x; a.y = a.ty = S.center.y + 1.5; }
  return a;
}
function pickTarget(S, a) {
  const W = S.world, r = rnd(), era = S.era;
  if (era <= 2) {   // working the land: fields, the forest edge, building sites, the cave
    if (r < 0.35) { const f = S.buildings.filter(b => b.type === 'farm' && b.done && !b.ruined); if (f.length) { const b = f[(rnd() * f.length) | 0]; a.tx = b.x + 0.4 + rnd() * 2.2; a.ty = b.y + 0.4 + rnd() * 2.2; a.work = true; return; } }
    if (r < 0.5 && S.cutSite) { a.tx = S.cutSite.x + rnd() * 2 - 0.5; a.ty = S.cutSite.y + rnd() * 2 - 0.5; a.work = true; return; }
    if (r < 0.6) { const p = S.buildings.filter(b => !b.done && !b.ruined && !b.waiting); if (p.length) { const b = p[(rnd() * p.length) | 0]; a.tx = b.x + rnd() * b.w; a.ty = b.y + b.d + 0.3; a.work = true; return; } }
    if (r < 0.7 && era === 0) { a.tx = W.cave.x + 0.5 + (rnd() - 0.5) * 2; a.ty = W.cave.y + 1.6 + rnd(); a.work = false; return; }
  }
  // stroll along the streets near the centre
  a.work = false;
  for (let k = 0; k < 12; k++) { const x = Math.floor(S.center.x + (rnd() - 0.5) * 18), y = Math.floor(S.center.y + (rnd() - 0.5) * 18); if (isRoad(W, x, y) || (era <= 1 && walkable(S, x + 0.5, y + 0.5))) { const side = rnd() < 0.5 ? 0.15 : 0.85; a.tx = x + (rnd() < 0.5 ? side : rnd()); a.ty = y + (rnd() < 0.5 ? side : rnd()); return; } }
  a.tx = S.center.x + (rnd() - 0.5) * 6; a.ty = S.center.y + (rnd() - 0.5) * 6;
}
function wander(S, e, sp, r, w) {
  const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy);
  if (d > 0.2) { const st = Math.min(d, sp), nx = e.x + dx / d * st, ny = e.y + dy / d * st; if (walkable(S, nx, ny)) { e.x = nx; e.y = ny; e.moving = true; } else e.wait = 0, e.tx = e.x, e.ty = e.y; e.flip = dx - dy < 0; }
  else { e.moving = false; e.wait -= sp; if (e.wait <= 0) { e.tx = clamp(e.x + (rnd() - 0.5) * r, 1, N - 2); e.ty = clamp(e.y + (rnd() - 0.5) * r, 1, N - 2); e.wait = w + rnd() * 6; } }
  e.ph += sp;
}
function spawnCar(S, kinds) {
  const W = S.world, edge = rnd() < 0.5;
  for (let k = 0; k < 30; k++) {
    let x, y, dir;
    if (edge) { const s = (rnd() * 4) | 0, p = (rnd() * N) | 0; if (s === 0) { x = 0; y = p; dir = 0; } else if (s === 1) { x = p; y = 0; dir = 1; } else if (s === 2) { x = N - 1; y = p; dir = 2; } else { x = p; y = N - 1; dir = 3; } }
    else { x = (rnd() * N) | 0; y = (rnd() * N) | 0; dir = (rnd() * 4) | 0; }
    if (!isRoad(W, x, y)) continue;
    const [dx, dy] = DIRS[dir]; if (!isRoad(W, x + dx, y + dy) && !isRoad(W, x - dx, y - dy)) continue;
    if (!isRoad(W, x + dx, y + dy)) dir = (dir + 2) % 4;
    return { tx: x, ty: y, dir, t: 0, sp: 0.9 + rnd() * 0.7, kind: kinds[(rnd() * kinds.length) | 0], v: (rnd() * 1000) | 0, x: x + 0.5, y: y + 0.5, wait: 0 };
  }
  return null;
}
function driveCar(T, S, c, mv) {
  const W = S.world, [dx, dy] = DIRS[c.dir];
  // stop for a red light before entering an intersection, or for the car ahead
  let go = true;
  if (c.t > 0.62 && c.t < 0.8 && S.era >= 4) { const nx = c.tx + dx, ny = c.ty + dy; if (intersection(W, nx, ny) && signalPhase(T, nx, ny) !== (dx ? 0 : 1)) go = false; }
  const same = T.occ.get(c.tx * 128 + c.ty); if (go && same) for (const o of same) if (o !== c && o.dir === c.dir && o.t > c.t && o.t - c.t < 0.42) { go = false; break; }
  if (go) c.t += c.sp * mv;
  if (c.t >= 1) {
    c.t -= 1; c.tx += dx; c.ty += dy;
    if (!inb(c.tx, c.ty)) return false;                                     // left the map
    if (!isRoad(W, c.tx, c.ty)) return false;
    // choose the next direction at the tile (no U-turns unless it is a dead end)
    const opts = []; for (let d = 0; d < 4; d++) { if (d === (c.dir + 2) % 4) continue; const [ex, ey] = DIRS[d]; if (isRoad(W, c.tx + ex, c.ty + ey) || !inb(c.tx + ex, c.ty + ey)) opts.push(d); }
    if (opts.length) { const straight = opts.includes(c.dir); c.dir = straight && rnd() < 0.62 ? c.dir : opts[(rnd() * opts.length) | 0]; } else c.dir = (c.dir + 2) % 4;
  }
  const [ex, ey] = DIRS[c.dir], lane = 0.2;
  c.x = c.tx + 0.5 + ex * (c.t - 0.5) - ey * lane; c.y = c.ty + 0.5 + ey * (c.t - 0.5) + ex * lane;   // keep to the right-hand lane
  c.axis = ex ? 'x' : 'y'; c.sgn = ex || ey;
  const t = idx(clamp(c.tx, 0, N - 1), clamp(c.ty, 0, N - 1)); c.z = W.ground[t] === G.WATER ? DECK[W.bridge[t]] : 0;
  return true;
}
function spawnTrain(T, S, TR) {
  const P = S.P, W = S.world, main = rnd() < 0.65 || !(S.infra.rail > 70);
  const line = main ? { axis: 'y', c: P.xR } : { axis: 'x', c: P.yS };
  const tiles = []; for (let k = 0; k < N; k++) { const x = line.axis === 'y' ? line.c : k, y = line.axis === 'y' ? k : line.c; if (inb(x, y) && W.rail[idx(x, y)]) tiles.push(k); }
  if (tiles.length < 8) return;
  const lo = tiles[0], hi = tiles[tiles.length - 1], dir = rnd() < 0.5 ? 1 : -1;
  // an end of the line inside the map (the harbour terminus) is a buffer stop: trains start there and turn back there;
  // ends at the map edge or at the tunnel mouth in the range lead out of the valley
  const loOut = lo === 0 || W.ground[line.axis === 'y' ? idx(line.c, lo) : idx(lo, line.c)] === G.MOUNT, hiOut = hi === N - 1;
  const s0 = dir > 0 ? (loOut ? lo - TR.n * 1.5 : lo + TR.n * 1.42 + 0.5) : (hiOut ? hi + 1 + TR.n * 1.5 : hi + 0.5 - TR.n * 1.42);
  T.trains.push({ line, lo, hi, loOut, hiOut, s: s0, dir, sp: [0, 0, 0, 1.3, 1.8, 2.6, 3.6][S.era], TR, stop: 0, stopped: false, era: S.era });
}
function runTrain(tr, S, mv) {
  const P = S.P;
  const st = P.station; if (tr.line.axis === 'y' && st && !tr.stopped) { const sy = st.y + 2; if ((tr.dir > 0 && tr.s >= sy && tr.s - tr.sp * mv < sy) || (tr.dir < 0 && tr.s <= sy && tr.s + tr.sp * mv > sy)) { tr.stopped = true; tr.stop = 3.5; } }
  if (tr.stop > 0) { tr.stop -= mv; return true; }
  tr.s += tr.dir * tr.sp * mv;
  if (tr.dir > 0 && !tr.hiOut && tr.s >= tr.hi + 0.5) { tr.s = tr.hi + 0.5; tr.stop = 5; tr.dir = -1; tr.s -= tr.TR.n * 1.42; tr.stopped = false; return true; }   // the terminus: turn back
  if (tr.dir < 0 && !tr.loOut && tr.s <= tr.lo + 0.5) { tr.s = tr.lo + 0.5; tr.stop = 5; tr.dir = 1; tr.s += tr.TR.n * 1.42; tr.stopped = false; return true; }
  return tr.dir > 0 ? tr.s < tr.hi + 3 + tr.TR.n * 1.5 : tr.s > tr.lo - 3 - tr.TR.n * 1.5;
}
export function trainCars(tr, W) {   // positions of the locomotive and cars (only on laid track)
  const out = [];
  for (let i = 0; i <= tr.TR.n; i++) {
    const s = tr.s - tr.dir * i * 1.42; if (s < tr.lo - 0.2 || s > tr.hi + 1.2) continue;
    const x = tr.line.axis === 'y' ? tr.line.c + 0.5 : s, y = tr.line.axis === 'y' ? s : tr.line.c + 0.5, t = idx(clamp(Math.floor(x), 0, N - 1), clamp(Math.floor(y), 0, N - 1));
    if (!W.rail[t]) continue;
    out.push({ x, y, z: W.rail[t] === 2 ? RAIL_Z : (W.ground[t] === G.WATER ? 5 : 0), kind: i === 0 ? tr.TR.loco : tr.TR.car, axis: tr.line.axis, dir: tr.dir, loco: i === 0 });
  }
  return out;
}
function newFlight(P, takeoff) {
  const y = P.air.runwayY + 1, x0 = P.air.x0 + 1, x1 = P.air.x1;
  return takeoff ? { phase: 'roll', x: x0, y, z: 0, dir: 1, sp: 0.4, axis: 'x', x1 } : { phase: 'approach', x: x0 - 22, y, z: 150, dir: 1, sp: 3.2, axis: 'x', x0, x1 };
}
function fly(p, P, mv) {
  if (p.high) { p[p.axis] += p.dir * p.sp * mv; return p[p.axis] > -8 && p[p.axis] < N + 8; }
  if (p.phase === 'roll') { p.sp = Math.min(4, p.sp + mv * 0.9); p.x += p.sp * mv; if (p.x > p.x1 - 5) p.phase = 'climb'; }
  else if (p.phase === 'climb') { p.x += p.sp * mv; p.z += mv * 26; if (p.x > N + 14) return false; }
  else if (p.phase === 'approach') { p.x += p.sp * mv; p.z = Math.max(0, 150 * (p.x0 + 4 - p.x) / 26); if (p.z <= 0) { p.phase = 'brake'; } }
  else if (p.phase === 'brake') { p.sp = Math.max(0.3, p.sp - mv * 1.1); p.x += p.sp * mv; if (p.x > p.x1 - 1) return false; }
  return true;
}
