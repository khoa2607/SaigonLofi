// Representative wildlife (E2). A species' population in a cell is shown by a few visible animals: rep = a * log2(1 + individuals), capped per species.
// The agents READ the simulation (populations, satiation, vegetation, moisture, temperature, rain, the month's predation flux) and never write to it: they are a
// visual expression of population state, not a second simulation. Their start positions are keyed on (seed, species, cell, slot), so a refresh puts the same
// animals back in the same neighbourhoods; their small movements use their own visual random numbers.
import { N } from '../world.js';
import { NC, TC, CN, CS } from './habitat.js';
import { NS, NG, NITEM, FOUNDERS, GI, ITEM_CARCASS } from './species.js';
import { keyed, STREAM } from './rng.js';

const MAXA = 460;                        // visible representatives of all species
const idxT = (x, y) => y * N + x;
const WT = new WeakMap();
function cellTiles(H) {                  // tiles of each cell by medium (derived from the habitat; cached)
  let T = WT.get(H); if (T) return T; T = [];
  for (let c = 0; c < NC; c++) {
    const cx = c % CN, cy = (c / CN) | 0, land = [], fresh = [], sea = [], wet = [], beach = [];
    for (let y = cy * CS; y < cy * CS + CS; y++) for (let x = cx * CS; x < cx * CS + CS; x++) {
      const t = idxT(x, y), k = H.cls[t];
      if (k === TC.SEA) sea.push(t); else if (k === TC.FRESH) fresh.push(t); else if (k === TC.MOUNT) { if (H.W.height[t] <= 10) land.push(t); } else { land.push(t); if (k === TC.BEACH) beach.push(t); if (H.W.waterDist[t] <= 3) wet.push(t); }
    }
    T.push({ land, fresh, sea, wet, beach });
  }
  WT.set(H, T); return T;
}
const rnd = a => { a.r ^= a.r << 13; a.r ^= a.r >>> 17; a.r ^= a.r << 5; return ((a.r >>> 0) % 100000) / 100000; };
const SPEED = { quad: 0.9, small: 0.8, bird: 0.9, fish: 0.9, insect: 1.1, amphi: 0.6, crab: 0.5 };

export function createAgents(S) {
  const A = { list: [], by: new Map(), nextId: 1, tick: -1, acc: new Map(), carcass: [], pending: [], stats: { feeds: 0, kills: 0, spawned: 0, scav: 0 }, view: null, lastKill: new Map() };
  syncPopulation(A, S); for (const a of A.list) a.alpha = 1; A.tick = S.t; return A;
}
const wantFor = (sp, N_ind) => { if (!sp.rep.cap) return 0; const w = Math.round(sp.rep.a * Math.log2(1 + N_ind)); return Math.min(sp.rep.cap, N_ind >= 0.4 ? Math.max(1, w) : 0); };

// Adjust the visible representatives to the populations (called when the month changes).
export function syncPopulation(A, S) {
  const E = S.eco, X = E.X, T = cellTiles(S.H), want = []; let total = 0;
  for (let s = 0; s < NS; s++) for (let c = 0; c < NC; c++) { const a = E.A[s][c]; if (a <= 0) continue; const sp = X.sp[s], w = wantFor(sp, a / sp.m); if (w > 0) { want.push([s, c, w]); total += w; } }
  const scale = total > MAXA ? MAXA / total : 1;
  for (const [s, c, w0] of want) {
    const key = s * NC + c, w = Math.max(1, Math.round(w0 * scale)); let arr = A.by.get(key); if (!arr) { arr = []; A.by.set(key, arr); }
    const live = arr.filter(a => a.st !== 'fade' && !a.leaving);
    if (live.length < w) for (let k = live.length; k < w; k++) { const a = spawn(A, S, T, s, c, k); if (a) { arr.push(a); A.list.push(a); } }
    else if (live.length > w) for (let k = live.length - 1; k >= w; k--) live[k].leaving = true;
  }
  // species/cells that are now empty: their animals leave
  for (const [key, arr] of A.by) { const s = (key / NC) | 0, c = key % NC; if (E.A[s][c] <= 0) for (const a of arr) a.leaving = true; }
}
function medium(sp) { return sp.mode === 'fresh' ? 'fresh' : sp.mode === 'sea' ? 'sea' : sp.mode === 'amphi' ? 'wet' : sp.id === 'crab' ? 'beach' : 'land'; }
function spawn(A, S, T, s, c, slot) {
  const sp = S.eco.X.sp[s], list = sp.mode === 'fly' ? (T[c].land.length ? T[c].land : T[c].sea.length ? T[c].sea : T[c].fresh) : T[c][medium(sp)].length ? T[c][medium(sp)] : T[c].land;
  if (!list || !list.length) return null;
  const u = keyed(S.seed, STREAM.visual, s * 1000 + c, slot, 1), tt = list[Math.floor(u * list.length)], x = (tt % N) + 0.15 + 0.7 * keyed(S.seed, STREAM.visual, s * 1000 + c, slot, 2), y = ((tt / N) | 0) + 0.15 + 0.7 * keyed(S.seed, STREAM.visual, s * 1000 + c, slot, 3);
  const a = { id: A.nextId++, s, c, slot, x, y, tx: x, ty: y, st: 'idle', t: 0.5 + 2 * keyed(S.seed, STREAM.visual, s * 1000 + c, slot, 4), ph: keyed(S.seed, STREAM.visual, s * 1000 + c, slot, 5) * 10, face: 1, alpha: 0.01, z: 0, r: ((A.nextId * 2654435761) ^ (s * 977 + c)) >>> 0 || 1, leaving: false, target: null, home: c };
  A.stats.spawned++; return a;
}

// The month's predation flux becomes visible kills: when a predator's kills in a cell add up to one prey animal, one visible chase happens (if both are on screen).
export function ingestMonth(A, S) {
  const X = S.eco.X, intake = X.intake; A.pending.length = 0;
  for (let s = 0; s < NS; s++) {
    const sp = X.sp[s]; if (sp.role === 'herbivore' || !sp.rep.cap) continue;
    for (const [it] of X.diets[s]) { if (it < NG || it >= NG + NS) continue; const p = it - NG, prey = X.sp[p]; if (!prey.rep.cap || prey.fam === 'insect' || prey.fam === 'none') continue;
      for (let c = 0; c < NC; c++) { const k = intake[(s * NITEM + it) * NC + c]; if (k <= 0) continue; const key = (s * NS + p) * NC + c, v = (A.acc.get(key) || 0) + k; if (v >= prey.m) { A.acc.set(key, v - prey.m); A.pending.push([s, p, c]); } else A.acc.set(key, v); } }
  }
}
function inView(A, x, y) { const v = A.view; return !v || (x >= v.x0 && x <= v.x1 && y >= v.y0 && y <= v.y1); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function updateAgents(A, S, dt, hour, view) {
  A.view = view || null; const E = S.eco, X = E.X, clim = S.clim, T = cellTiles(S.H), W = S.H.W;
  if (A.tick !== S.t) { A.tick = S.t; syncPopulation(A, S); ingestMonth(A, S); }
  // kills queued by the month's flux
  while (A.pending.length) {
    const [s, p, c] = A.pending.pop(), pred = pickAgent(A, s, c, null), prey = pickAgent(A, p, c, pred);
    if (!pred || !prey || pred.st === 'chase' || prey.st === 'fade' || !inView(A, pred.x, pred.y) || (A.lastKill.get(s * NC + c) || -9) > A.clock - 6) continue;
    pred.st = 'chase'; pred.target = prey; pred.t = 9; prey.st = 'flee'; prey.fleeFrom = pred; prey.t = 4; A.lastKill.set(s * NC + c, A.clock || 0);
  }
  A.clock = (A.clock || 0) + dt;
  const byCell = new Map(); for (const a of A.list) { let l = byCell.get(a.c); if (!l) byCell.set(a.c, l = []); l.push(a); }
  const alive = [];
  for (const a of A.list) {
    const sp = X.sp[a.s], onView = inView(A, a.x, a.y);
    if (!onView && a.st !== 'chase') { a.skip = (a.skip || 0) + 1; if (a.skip % 6) { if (a.alpha < 1) a.alpha = Math.min(1, a.alpha + dt); if (a.leaving) a.alpha = 0; if (a.alpha > 0 || !a.leaving) alive.push(a); continue; } a.sdt = dt * 6; } else a.sdt = dt;
    stepAgent(A, S, a, sp, a.sdt, hour, T, W, byCell);
    if (a.alpha > 0 || (!a.leaving && a.st !== 'dead')) alive.push(a);
  }
  A.list = alive;
  for (const [key, arr] of A.by) { const keep = arr.filter(a => alive.includes(a)); if (keep.length) A.by.set(key, keep); else A.by.delete(key); }
  A.carcass = A.carcass.filter(k => (k.life -= dt) > 0);
}
function pickAgent(A, s, c, not) {
  let best = null, bd = 1e9; for (const key of [s * NC + c]) { const arr = A.by.get(key); if (!arr) continue; for (const a of arr) if (a !== not && a.st !== 'fade' && !a.leaving && a.alpha > 0.5) { const d = not ? dist(a, not) : 0; if (d < bd) { bd = d; best = a; } } } return best;
}
function dayActivity(sp, hour, T, rain, cold) {
  const day = hour > 6 && hour < 18; let act = sp.act === 'diurnal' ? (day ? 1 : 0.22) : sp.act === 'nocturnal' ? (day ? 0.2 : 1) : (Math.abs(hour - 6) < 2.5 || Math.abs(hour - 18) < 2.5 ? 1 : 0.4);
  if (T < -2) act *= 0.5; if (rain > 2.2 && (sp.fam === 'small' || sp.fam === 'bird' || sp.fam === 'insect')) act *= 0.4; return act;
}
function stepAgent(A, S, a, sp, dt, hour, T, W, byCell) {
  const E = S.eco, c = a.c, clim = S.clim, tile = idxT(Math.max(0, Math.min(N - 1, Math.floor(a.x))), Math.max(0, Math.min(N - 1, Math.floor(a.y))));
  a.ph += dt; if (a.leaving) a.alpha = Math.max(0, a.alpha - dt * 0.8); else if (a.st === 'fade') a.alpha = Math.max(0, a.alpha - dt * 1.2); else a.alpha = Math.min(1, a.alpha + dt * 0.8);
  if (a.st === 'fade' || a.leaving) { if (a.alpha <= 0) a.st = 'dead'; return; }
  const sat = E.Sat[a.s][c], act = dayActivity(sp, hour, clim.T[c], clim.Rain[c], clim.T[c] < -2), fly = sp.mode === 'fly', speed = (SPEED[sp.fam] || 0.8) * (fly ? 1.7 : 1) * (0.7 + 0.5 * sat);
  a.t -= dt;
  if (a.st === 'chase') {
    const tg = a.target; if (!tg || tg.st === 'fade' || tg.st === 'dead' || a.t <= 0) { a.st = 'idle'; a.t = 1; a.target = null; return; }
    moveTo(a, tg.x, tg.y, speed * 2.1 * dt, sp); if (dist(a, tg) < 0.7) {   // contact: the prey is taken (its population loss already happened in the simulation)
      tg.st = 'fade'; A.carcass.push({ x: tg.x, y: tg.y, life: 22, v: tg.id, s: tg.s }); A.stats.kills++; a.st = 'feed'; a.t = 4 + 3 * rnd(a); a.target = null;
      for (const o of byCell.get(a.c) || []) if (o !== a && X_diet(S, o.s, ITEM_CARCASS) && o.st !== 'chase' && !o.leaving && dist(o, tg) < 14 && o.st !== 'feed') { o.target = { x: tg.x + 0.4, y: tg.y + 0.3 }; o.st = 'scav'; o.t = 14; A.stats.scav++; break; } }
    a.z = fly ? 8 : 0; return;
  }
  if (a.st === 'flee') { const f = a.fleeFrom; if (f && a.t > 0) { const dx = a.x - f.x, dy = a.y - f.y, d = Math.hypot(dx, dy) || 1; moveTo(a, clampT(a.x + dx / d * 3), clampT(a.y + dy / d * 3), speed * 2.4 * dt, sp, T[c]); } else { a.st = 'idle'; a.t = 1.5; } return; }
  if (a.st === 'scav') { if (a.t <= 0 || !a.target) { a.st = 'idle'; a.t = 1; return; } moveTo(a, a.target.x, a.target.y, speed * 1.5 * dt, sp); if (Math.hypot(a.x - a.target.x, a.y - a.target.y) < 0.5) { a.st = 'feed'; a.t = 5; A.stats.feeds++; } a.z = fly ? 0 : 0; return; }
  // predator avoidance: a herbivore near an awake hunter moves away
  if (sp.role !== 'carnivore' && a.st !== 'feed') { for (const o of byCell.get(c) || []) { const osp = S.eco.X.sp[o.s]; if (o === a || osp.role !== 'carnivore' || o.s === a.s) continue; if (X_diet(S, o.s, NG + a.s) && dist(a, o) < 2.2 && o.alpha > 0.5 && sp.fam !== 'insect') { a.st = 'flee'; a.fleeFrom = o; a.t = 2.5; return; } } }
  if (a.st === 'feed') { a.pose = 'graze'; if (a.t <= 0) { a.st = 'idle'; a.t = 1 + 2 * rnd(a); } return; }
  if (a.st === 'graze') { a.pose = 'graze'; if (a.t <= 0) { a.st = 'idle'; a.t = 0.5 + rnd(a); } return; }
  if (a.st === 'rest') { a.pose = 'rest'; if (a.t <= 0) { a.st = 'idle'; a.t = 0.5; } if (fly) a.z = 0; return; }
  if (a.st === 'idle') {
    a.pose = 'walk'; if (a.t > 0) { if (fly) a.z = 7 + Math.sin(a.ph * 3) * 1.5; return; }
    if (rnd(a) > act) { a.st = 'rest'; a.t = 3 + 5 * rnd(a); if (fly) a.z = 0; return; }
    const tg = pickTarget(A, S, a, sp, T, W); a.tx = tg.x; a.ty = tg.y; a.st = 'move'; a.t = 12; return;
  }
  // move
  const d = Math.hypot(a.tx - a.x, a.ty - a.y); a.pose = fly ? 'fly' : sp.mode === 'fresh' || sp.mode === 'sea' ? 'swim' : 'walk';
  if (fly) a.z = 8 + Math.sin(a.ph * 2.2) * 2; if (d < 0.25 || a.t <= 0) {
    a.st = 'idle'; a.t = 0.6 + 1.8 * rnd(a);
    if (sp.role === 'herbivore' && sp.mode === 'walk' || sp.id === 'groundbird' || sp.id === 'forager' || sp.id === 'burrower' || sp.id === 'crab') { if (rnd(a) < 0.75 && veg(S, a, sp, tile) > 0.04) { a.st = 'graze'; a.t = (3 + 4 * rnd(a)) * (1.5 - sat); A.stats.feeds++; if (fly) a.z = 0; } }
    else if ((sp.mode === 'fresh' || sp.mode === 'sea') && rnd(a) < 0.5) { a.st = 'feed'; a.t = 2; A.stats.feeds++; }
    return;
  }
  moveTo(a, a.tx, a.ty, speed * dt, sp, T[c]);
}
function X_diet(S, s, item) { for (const [it] of S.eco.X.diets[s]) if (it === item) return true; return false; }
const clampT = v => Math.max(0.3, Math.min(N - 0.3, v));
function moveTo(a, tx, ty, step, sp, tiles) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy); if (d < 1e-6) return; const k = Math.min(1, step / d), nx = a.x + dx * k, ny = a.y + dy * k;
  if (sp.mode !== 'fly' && tiles) { const t = idxT(Math.max(0, Math.min(N - 1, Math.floor(nx))), Math.max(0, Math.min(N - 1, Math.floor(ny)))); if (!okTile(sp, t)) { a.st = 'idle'; a.t = 0.4; return; } }
  a.x = nx; a.y = ny; a.face = dx - dy >= 0 ? 1 : -1;
}
let HCLS = null; const okMem = new Map();
function okTile(sp, t) { const k = HCLS && HCLS[t]; if (k === undefined) return true; const m = sp.mode; return m === 'fresh' ? k === TC.FRESH : m === 'sea' ? k === TC.SEA : m === 'amphi' ? (k === TC.OPEN || k === TC.BEACH) : (k === TC.OPEN || k === TC.BEACH || k === TC.MOUNT) && true; }
function veg(S, a, sp, tile) {
  const c = a.c, E = S.eco, K = E.X.K; let v = 0; for (const [it, w] of E.X.diets[a.s]) if (it < NG) { const k = K[it][c]; if (k > 0) v += w * Math.min(1, E.P[it][c] / (0.6 * k)) * Math.min(1, S.H.pot[it][tile] * 1.2); } return v;
}
function pickTarget(A, S, a, sp, T, W) {
  HCLS = S.H.cls; const c = a.c, cx = c % CN, cy = (c / CN) | 0, R = sp.mode === 'fly' ? 9 : sp.mode === 'walk' ? 4.5 : 4, E = S.eco, dry = S.clim.M[c] < 0.4;
  let best = null, bs = -1e9;
  for (let k = 0; k < 7; k++) {
    const ang = rnd(a) * 6.283, r = 1 + rnd(a) * R; let x = clampT(a.x + Math.cos(ang) * r), y = clampT(a.y + Math.sin(ang) * r);
    x = Math.max(cx * CS - 2, Math.min(cx * CS + CS + 2, x)); y = Math.max(cy * CS - 2, Math.min(cy * CS + CS + 2, y)); const t = idxT(Math.floor(x), Math.floor(y));
    if (sp.mode !== 'fly' && !okTile(sp, t)) continue;
    let sc = rnd(a) * 0.3;
    if (sp.role === 'herbivore' || sp.role === 'omnivore') sc += veg(S, a, sp, t) * 2;
    if (dry && sp.mode === 'walk') sc += 1.2 / (1 + W.waterDist[t]);                          // in a drought, walkers drift toward water
    if (sp.role === 'carnivore') { const arr = A.by; for (const [key, list] of arr) { const s2 = (key / NC) | 0; if (key % NC !== c || !X_diet(S, a.s, NG + s2)) continue; for (const o of list) if (o.alpha > 0.5) sc += 1.4 / (1 + Math.hypot(o.x - x, o.y - y)); } }
    if (sp.id === 'crab' && S.H.cls[t] === TC.BEACH) sc += 1; if ((sp.mode === 'fresh') && E.Sat[a.s][c] < 0.3) sc += 0.2 * rnd(a);
    if (sc > bs) { bs = sc; best = { x, y }; }
  }
  return best || { x: a.x, y: a.y };
}
