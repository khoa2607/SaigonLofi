// The visible people of a civilization (C1b): representative individuals of the species, one per living individual up to a cap. They READ the civilization record
// (population, structures, what the labour allocation is doing this month) and the clock; they never write to the simulation. What they do on screen follows the simulation:
// when the allocation puts labour into building they fly bundles to the construction sites and weave; when it puts labour into gathering they fly out to the woodland, pluck,
// strip or snap and carry the load home; at night they roost. Movement is flight (arcs) between perches; nothing here walks on roads.
import { keyed, STREAM } from '../evo/rng.js';
import { STRUCT_BASE, LEVEL_STEP } from './civ-art.js';
import { TILE, N } from '../world/static.js';

const MAXA = 96, FLY = 4.2;   // tiles per second; at most 96 individuals are drawn (a larger flock is shown by its first 96): enough to feel alive, few enough to leave the architecture readable
export function createCivAgents(S) { const A = { list: [], nextId: 1, month: -1, sites: [], near: [], bridges: [], stats: { gathered: 0, hauled: 0, woven: 0, flights: 0 }, hour: 12 }; syncAgents(A, S); return A; }
const rnd = (A, S, a, k) => keyed(S.seed, STREAM.visual, a.id * 7 + 3, a.n++, k);

// A perch BESIDE a structure, not on it: to the left or right of its picture (half its width + a margin), at a height along its side, so that the flock frames the architecture
// instead of covering it (A1). Positions are deterministic per individual and structure.
const HALFW = { roost: 13, nest: 11, larder: 9, platform: 17, loom: 12, aerie: 22, lattice: 21, plaza: 34, exchange: 26, harp: 8, observatory: 14, weavery: 22, membrane: 26, cell: 11, beacon: 11, canopy: 60, spire: 15, arcology: 26, skyport: 46, array: 24, orchard: 20, 'aurora-ring': 50 }, HGT = { roost: 6, nest: 10, larder: 8, platform: 20, loom: 14, aerie: 36, lattice: 60, plaza: 8, exchange: 20, harp: 50, observatory: 55, weavery: 16, membrane: 40, cell: 20, beacon: 60, canopy: 30, spire: 100, arcology: 150, skyport: 20, array: 30, orchard: 16, 'aurora-ring': 60 };
function perchOf(S, s, a) {
  const base = (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP, side = keyed(S.seed, STREAM.visual, a.id, s.id, 5) < 0.5 ? -1 : 1, u = ((HALFW[s.kind] || 12) + 5) / 24, j = keyed(S.seed, STREAM.visual, a.id, s.id, 6) - 0.5;
  return { x: s.x + side * u + j * 0.5, y: s.y - side * u + j * 0.5, z: base + keyed(S.seed, STREAM.visual, a.id, s.id, 8) * (HGT[s.kind] || 8) - 2 };
}
// Flight along the city's own infrastructure (A2): between nuclei the flock follows the sky bridges instead of cutting straight across the gaps. The bridge graph is rebuilt monthly
// from the finished inter-nucleus links; a route is the chain of bridges from the nucleus the individual last worked in to the nucleus of the destination structure.
function bridgeGraph(S) {
  const civ = S.civ, byId = new Map(civ.structures.map(s => [s.id, s])), out = [];
  for (const l of civ.links) { if (!l.done || l.ruined) continue; const a = byId.get(l.a), b = byId.get(l.b); if (!a || !b || a.ruined || b.ruined || (a.hub || 0) === (b.hub || 0)) continue; out.push({ a, b }); }
  return out;
}
function bridgeRoute(A, from, to) {   // breadth-first over nuclei: the list of [near end, far end] structure pairs to cross, or null
  if (from === to || !A.bridges.length) return null; const seen = new Map([[from, null]]), qu = [from];
  while (qu.length) { const h = qu.shift(); if (h === to) break; for (const e of A.bridges) { for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) if ((x.hub || 0) === h && !seen.has(y.hub || 0)) { seen.set(y.hub || 0, [h, x, y]); qu.push(y.hub || 0); } } }
  if (!seen.has(to)) return null; const route = []; for (let h = to; seen.get(h); h = seen.get(h)[0]) route.unshift([seen.get(h)[1], seen.get(h)[2]]); return route;
}
const deckZ = s => (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP + 7;
// fly to a perch beside structure s, crossing by the bridges when s belongs to another nucleus
function flyVia(A, S, a, s, p, zlift, arc) {
  const dest = s.hub || 0, cur = a.hub === undefined ? dest : a.hub, route = cur !== dest ? bridgeRoute(A, cur, dest) : null; a.hub = dest;
  if (!route) { goTo(a, p.x, p.y, p.z + zlift, arc); return; }
  a.q = []; for (const [x, y] of route) { a.q.push({ x: x.x, y: x.y, z: deckZ(x), arc: 1.5 }); a.q.push({ x: y.x, y: y.y, z: deckZ(y), arc: 0.8 }); } a.q.push({ x: p.x, y: p.y, z: p.z + zlift, arc });
  const f = a.q.shift(); goTo(a, f.x, f.y, f.z, f.arc);
}
function homes(S) { return S.civ.structures.filter(s => s.done && !s.ruined && (S.P.structures[s.kind].provides || {}).units); }
export function syncAgents(A, S) {
  const civ = S.civ, want = Math.min(MAXA, Math.round(civ.pop.adult + civ.pop.juv)), H = homes(S);
  while (A.list.length < want) { const id = A.nextId++, h = H.length ? H[id % H.length] : null, ax = civ.anchor.x, ay = civ.anchor.y, a = { id, n: 0, x: h ? h.x : ax, y: h ? h.y : ay, z: 14, tx: 0, ty: 0, tz: 0, sx: 0, sy: 0, sz: 0, t: 0, dur: 1, st: 'perch', task: 'idle', carry: null, face: 1, ph: keyed(S.seed, STREAM.visual, id, 0, 1) * 10, v: id & 3, wait: keyed(S.seed, STREAM.visual, id, 0, 2) * 3, juv: id % 5 === 0, home: h ? h.id : -1, hub: h ? (h.hub || 0) : 0, arc: 0, alpha: 1 }; if (h) { const p = perchOf(S, h, a); a.x = p.x; a.y = p.y; a.z = p.z; } A.list.push(a); }
  while (A.list.length > want) A.list.pop();
}
function candidateSites(A, S) {
  const civ = S.civ, r = S.P.settle.reach + 8, ax = civ.anchor.x, ay = civ.anchor.y, out = [], cls = S.world.cls, tree = S.world.crown;
  for (let j = Math.max(1, Math.floor(ay - r)); j < Math.min(N - 1, ay + r); j++) for (let i = Math.max(1, Math.floor(ax - r)); i < Math.min(N - 1, ax + r); i++) { const t = j * N + i; const d = Math.hypot(i - ax, j - ay); if (cls[t] === TILE.OPEN && d >= 5.5 && d < r && keyed(S.seed, STREAM.visual, 0, t, 9) < 0.45) out.push({ x: i + 0.5, y: j + 0.5, tree: tree[t] / 3 }); }   // foraging and resting happen in the woodland AROUND the settlement, not over it
  A.bridges = bridgeGraph(S); A.sites = out; A.near = out.filter(o => Math.hypot(o.x - ax, o.y - ay) < 10);   // crowns close to the settlement: where individuals rest by day
}
function goTo(a, x, y, z, arc) { a.sx = a.x; a.sy = a.y; a.sz = a.z; a.tx = x; a.ty = y; a.tz = z; a.t = 0; a.dur = Math.max(0.5, Math.hypot(x - a.x, y - a.y) / FLY); a.arc = arc === undefined ? 4 : arc; a.st = 'fly'; if (Math.abs(x - a.x) > 0.05) a.face = x > a.x ? 1 : -1; }
function chooseTask(A, S, a, hour) {
  a.hidden = false;
  const civ = S.civ, al = civ.alloc || {}, sites = A.sites; let tot = 0; const w = [];
  const pend = civ.structures.filter(s => !s.done && !s.ruined);
  const jobs = [['build', pend.length ? (al.build || 0) : 0], ...Object.keys(al).filter(k => k.startsWith('g:') || k.startsWith('r:')).map(k => [k, al[k]]), ['idle', 0.25 + (al.idle || 0)]];
  for (const j of jobs) { tot += Math.max(0, j[1]); w.push(tot); }
  let r = rnd(A, S, a, 11) * tot, k = 0; while (k < w.length - 1 && r > w[k]) k++;
  const job = jobs[k][0];
  if (job === 'build' && pend.length) { const s = pend[(a.id + a.n) % pend.length], p = perchOf(S, s, a); a.task = 'build'; a.site = s.id; a.carry = rnd(A, S, a, 12) < 0.5 ? 'twig' : 'fibre'; flyVia(A, S, a, s, p, 4, 5); return; }
  if (job.startsWith('g:') && sites.length) { const s = sites[Math.floor(rnd(A, S, a, 13) * sites.length)], kind = job.slice(2); a.task = 'gather'; a.kind = kind === 'pluck' ? 'forage' : kind === 'strip' ? 'fibre' : 'twig'; a.carry = null; goTo(a, s.x, s.y, kind === 'strip' ? 2 : 12 + 6 * s.tree, 5); return; }
  if (job.startsWith('r:')) { const looms = civ.structures.filter(s => s.kind === job.slice(2) && s.done && !s.ruined); if (looms.length) { const s = looms[(a.id + a.n) % looms.length], p = perchOf(S, s, a); a.task = 'spin'; a.carry = 'fibre'; flyVia(A, S, a, s, p, 0, 4); return; } }
  if (A.near.length && rnd(A, S, a, 15) < 0.7) { const c = A.near[Math.floor(rnd(A, S, a, 16) * A.near.length)]; a.task = 'idle'; goTo(a, c.x, c.y, 15 + 6 * c.tree, 3); return; }   // by day most rest in the crowns around the settlement
  const H = homes(S); if (H.length) { const s = H[Math.floor(rnd(A, S, a, 14) * H.length)], p = perchOf(S, s, a); a.task = 'idle'; flyVia(A, S, a, s, p, 0, 3); return; }
  a.st = 'perch'; a.wait = 2;
}
export function updateAgents(A, S, dt, hour) {
  if (A.month !== S.t) { A.month = S.t; syncAgents(A, S); candidateSites(A, S); }
  A.hour = hour; const night = hour < 5.2 || hour > 19.3, civ = S.civ;
  for (const a of A.list) {
    a.ph += dt;
    if (a.st === 'fly') {
      a.t += dt / a.dur; const t = Math.min(1, a.t), e = t * t * (3 - 2 * t);
      a.x = a.sx + (a.tx - a.sx) * e; a.y = a.sy + (a.ty - a.sy) * e; a.z = a.sz + (a.tz - a.sz) * e + Math.sin(Math.PI * t) * a.arc;
      if (t >= 1 && a.q && a.q.length) { const n = a.q.shift(); goTo(a, n.x, n.y, n.z, n.arc); continue; }
      if (t >= 1) { a.st = 'work'; a.wait = a.task === 'gather' ? 4 + rnd(A, S, a, 21) * 5 : a.task === 'build' ? 2.5 + rnd(A, S, a, 22) * 3 : a.task === 'spin' ? 2 : a.task === 'haul' ? 0.35 : 1 + rnd(A, S, a, 23) * 3; A.stats.flights++; if (a.task === 'sleep') a.hidden = (a.id % 5) < 3; }   // by night three in five are inside their nests (not drawn)
    } else if (a.st === 'work' || a.st === 'perch') {
      a.wait -= dt;
      if (a.wait <= 0) {
        if (night) { const H = homes(S); if (H.length && a.task !== 'sleep') { a.task = 'sleep'; a.carry = null; if ((a.id % 5) >= 3 && A.near.length) { const c = A.near[Math.floor(rnd(A, S, a, 17) * A.near.length)]; goTo(a, c.x, c.y, 15 + 6 * c.tree, 2); } else { const s = H[a.id % H.length], p = perchOf(S, s, a); goTo(a, p.x, p.y, p.z, 2); } } else { a.st = 'perch'; a.task = 'sleep'; a.wait = 5; a.hidden = (a.id % 5) < 3; } }
        else if (a.task === 'gather' && !a.carry) { a.carry = a.kind; A.stats.gathered++; const H = homes(S), st = civ.structures.filter(s => s.done && !s.ruined && (s.kind === 'larder' || s.kind === 'platform' || s.kind === 'nest')); const s = (st.length ? st : H)[a.id % Math.max(1, (st.length ? st : H).length)]; if (s) { const p = perchOf(S, s, a); a.task = 'haul'; flyVia(A, S, a, s, p, 2, 5); } else chooseTask(A, S, a, hour); }
        else if (a.task === 'haul') { A.stats.hauled++; a.carry = null; chooseTask(A, S, a, hour); }
        else if (a.task === 'build') { if (a.carry) { a.carry = null; a.wait = 2 + rnd(A, S, a, 24) * 3; a.weaving = true; } else { A.stats.woven++; a.weaving = false; chooseTask(A, S, a, hour); } }
        else chooseTask(A, S, a, hour);
      }
    }
    if (a.task !== 'build') a.weaving = false;
  }
}
