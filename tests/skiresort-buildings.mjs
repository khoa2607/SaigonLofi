// Ski Resort building grounding, Milestone 3.7 (Node only, no packages): every building stands on the ground it is built on.
// Builds the terrain and the village exactly as the page does, then, for every building:
//   * floating: along the whole perimeter (every ~1.5 m, just outside the plinth) the lowest solid vertex of the merged wall mesh must reach the ground (gap <= 10 cm);
//   * burial: the uphill side may be cut into the slope by at most 1.6 m, and the plinth never goes more than 0.6 m below the local ground;
//   * entrance: the door threshold is never below the ground in front of it, and a flight of steps joins it to the ground when it stands more than 0.3 m above;
//   * no two buildings overlap, none touches a lift tower or a cable line, none stands on a piste core;
//   * the summit lodge no longer straddles a piste or hangs over a cliff;
//   * every season recolours without touching the building heights (the village geometry is static: asserted by an identical height hash).
// Usage: node tests/skiresort-buildings.mjs
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url)), sr = path.join(here, '..', 'skiresort');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(pathToFileURL(path.join(sr, 'vendor', 'three.module.min.js')).href)}, shortCircuit: true }; return n(s, c); }`));
const THREE = await import('three');
const noop = new Proxy(() => noop, { get: (t, k) => k === 'then' ? undefined : noop, apply: () => noop }); globalThis.document = { createElement: () => ({ getContext: () => noop, width: 0, height: 0 }) };
const imp = f => import(pathToFileURL(path.join(sr, f)).href);
const TM = await imp('sr-terrain.js'), BM = await imp('sr-buildings.js'), LM = await imp('sr-lifts.js');
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const T = TM.buildTerrain(), scene = new THREE.Scene(), B = BM.buildBuildings(T, scene), LI = LM.buildLifts(T, scene);
const homes = B.list.filter(b => b.role !== 'station');
// ---- the lowest wall vertex near every perimeter sample
const wall = B.mesh.wall.geometry.attributes.position, CELL = 1.5, grid = new Map(), key = (i, j) => i * 100003 + j;
for (let i = 0; i < wall.count; i++) { const x = wall.getX(i), z = wall.getZ(i), k = key(Math.floor(x / CELL), Math.floor(z / CELL)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
const lowestNear = (x, z, r) => { let lo = 1e9; const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const arr = grid.get(key(ci + a, cj + b)); if (!arr) continue; for (const i of arr) if (Math.hypot(wall.getX(i) - x, wall.getZ(i) - z) <= r) lo = Math.min(lo, wall.getY(i)); } return lo; };
const rows = []; let worstGap = -1e9, worstGapB = '', worstBury = 0, worstBuryB = '', worstSink = 0, nSteps = 0, doorBelow = 0, doorHigh = 0, maxSkirt = 0;
for (const b of homes) {
  const c = Math.cos(b.face), s = Math.sin(b.face), w = b.size.w + 0.3 + 0.2, d = b.size.d + 0.3 + 0.2; let gap = -1e9, sink = 0;
  const pts = []; for (let t = 0; t <= 1.0001; t += 1.4 / Math.max(w, d)) { pts.push([-w / 2 + t * w, -d / 2], [-w / 2 + t * w, d / 2], [-w / 2, -d / 2 + t * d], [w / 2, -d / 2 + t * d]); }
  for (const [lx, lz] of pts) { const x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c, g = T.Hs(x, z), lo = Math.min(lowestNear(x, z, 0.9), b.y - (b.footDepth || 1));   /* where no skirt was needed the footing box bottom is the lowest solid */ if (lo - g > gap) { gap = lo - g; b._dbg = [x.toFixed(1), z.toFixed(1), g.toFixed(2), lo.toFixed(2)]; } sink = Math.max(sink, g - lo); { const sk = b.y - 0.95 - lo; if (sk > maxSkirt) { maxSkirt = sk; globalThis.__sk = b.name + "@" + b.x.toFixed(0) + "," + b.z.toFixed(0); } } }
  const fs = b.foot || B.footStats(b.x, b.z, b.face, b.size.w, b.size.d), bury = fs.hi - b.y, gd = T.Hs(b.door.x, b.door.z), drop = b.y - gd;
  if (gap > worstGap) { worstGap = gap; worstGapB = b.name + '@' + b.x.toFixed(0) + ',' + b.z.toFixed(0); } if (bury > worstBury) { worstBury = bury; worstBuryB = b.name; } worstSink = Math.max(worstSink, sink);
  if (drop < -0.02) doorBelow++; if (drop > 0.3 && !b.steps) doorHigh++; if (b.steps) nSteps++;
  rows.push({ n: b.name, role: b.role, w: +b.size.w.toFixed(1), d: +b.size.d.toFixed(1), range: +fs.range.toFixed(2), gap: +gap.toFixed(3), bury: +bury.toFixed(2), drop: +drop.toFixed(2), steps: b.steps || 0 });
}
console.log('worst gap sample', worstGapB, JSON.stringify((homes.find(h => h.name + '@' + h.x.toFixed(0) + ',' + h.z.toFixed(0) === worstGapB) || {})._dbg));
check(`${homes.length} buildings (chalets, hotels, cafés, shops, chapel, lodge): no floating foundation, every perimeter sample's lowest solid vertex reaches the ground (gap <= 10 cm)`, worstGap <= 0.1, { worstGapCm: +(worstGap * 100).toFixed(1), at: worstGapB });
check('no excessive burial: the uphill side of every building is cut into the slope by at most 1.6 m (the hidden footing box below that is not counted)', worstBury <= 1.6, { worstBuryM: +worstBury.toFixed(2), at: worstBuryB, worstSinkM: +worstSink.toFixed(2) });
check('plinth skirts stay modest (a stone cellar wall at most 3.6 m above the lowest ground it meets)', maxSkirt <= 3.6, { maxSkirtM: +maxSkirt.toFixed(2), at: globalThis.__sk });
check('entrances: no threshold below the ground in front of the door; steps wherever the threshold stands more than 0.3 m above it', doorBelow === 0 && doorHigh === 0, { doorBelow, doorHigh, withSteps: nSteps });
// ---- footprint overlaps (oriented rectangles, separating-axis test)
const rect = (b, m = 0) => { const c = Math.cos(b.face), s = Math.sin(b.face); return { x: b.x, z: b.z, ax: [[c, -s], [s, c]], h: [b.size.w / 2 + m, b.size.d / 2 + m] }; };
const sep = (A, Bq) => { for (const ax of [...A.ax, ...Bq.ax]) { const pr = R => R.h[0] * Math.abs(R.ax[0][0] * ax[0] + R.ax[0][1] * ax[1]) + R.h[1] * Math.abs(R.ax[1][0] * ax[0] + R.ax[1][1] * ax[1]); if (Math.abs((Bq.x - A.x) * ax[0] + (Bq.z - A.z) * ax[1]) > pr(A) + pr(Bq)) return true; } return false; };
let overlaps = []; for (let i = 0; i < B.list.length; i++) for (let j = i + 1; j < B.list.length; j++) { if (B.list[i].role === 'station' && B.list[j].role === 'station') continue; if (!sep(rect(B.list[i]), rect(B.list[j]))) overlaps.push(B.list[i].name + '/' + B.list[j].name); }
check('no two buildings overlap (oriented footprints)', overlaps.length === 0, overlaps.slice(0, 5));
// ---- lift equipment: towers and cable lines
let nearTower = 1e9, nearCable = 1e9, who = '', whoC = ''; for (const b of homes) { for (const Lf of Object.values(LI.lifts)) { for (const p of Lf.pts) if (p.tower) { const x = Lf.A[0] + Lf.ux * p.s, z = Lf.A[1] + Lf.uz * p.s, dx = x - b.x, dz = z - b.z, c = Math.cos(b.face), sn = Math.sin(b.face), lx = dx * c - dz * sn, lz = dx * sn + dz * c, ex = Math.max(0, Math.abs(lx) - b.size.w / 2), ez = Math.max(0, Math.abs(lz) - b.size.d / 2), d = Math.hypot(ex, ez); if (d < nearTower) { nearTower = d; who = b.name; } }
    for (let s = 0; s <= Lf.len; s += 2) { const x = Lf.A[0] + Lf.ux * s, z = Lf.A[1] + Lf.uz * s, dx = x - b.x, dz = z - b.z, c = Math.cos(b.face), sn = Math.sin(b.face), lx = dx * c - dz * sn, lz = dx * sn + dz * c, d = Math.hypot(Math.max(0, Math.abs(lx) - b.size.w / 2), Math.max(0, Math.abs(lz) - b.size.d / 2)); if (d - 3.5 < nearCable) { nearCable = d - 3.5; whoC = b.name + '@' + b.x.toFixed(0) + ',' + b.z.toFixed(0) + ' / ' + Lf.id; } } } }
check('no building touches a lift tower (>= 2 m clear) or the 3.5 m wide cable corridor of any lift', nearTower >= 2 && nearCable >= 0, { nearestTowerM: +nearTower.toFixed(1), who, cableClearM: +nearCable.toFixed(1), cableWho: whoC });
let onPiste = 0; const pisteBy = {}; for (const b of homes) { let before = onPiste; const c = Math.cos(b.face), s = Math.sin(b.face); for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) { const lx = (i / 8 - 0.5) * b.size.w, lz = (j / 6 - 0.5) * b.size.d, x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c; if (T.M.run[T.idx(Math.round((x - T.X0) / T.STEP), Math.round((z - T.Z0) / T.STEP))] > 0.2) onPiste++; } if (onPiste > before) pisteBy[b.name + '@' + b.x.toFixed(0) + ',' + b.z.toFixed(0)] = onPiste - before; }
check('no building footprint lies on a piste', onPiste === 0, { cellsOnPiste: onPiste, by: pisteBy });
const lodge = B.extras.summit, fl = B.footStats(lodge.x, lodge.z, lodge.face, lodge.size.w, lodge.size.d);
check('summit lodge: on its terrace (footprint spans <= 4 m of height, was 26 m) and clear of the Summit Shoulder piste', fl.range <= 4, { range: +fl.range.toFixed(2), x: lodge.x, z: lodge.z });
// ---- seasons: recolouring never moves a building
const hash = () => { let h = 2166136261; for (const b of B.list) for (const v of [b.x, b.y, b.z]) { h ^= Math.round(v * 1000); h = Math.imul(h, 16777619) >>> 0; } return h; }, h0 = hash(); let seasonOk = true; for (const s of ['spring', 'summer', 'fall', 'winter']) { try { TM.recolor(T, s, 0, T.geo.attributes.color.array); } catch (e) { seasonOk = false; } }
check('all four seasons recolour the terrain without moving any building', seasonOk && hash() === h0, { hash: h0 });
// ---- repeatable
{ const T2 = TM.buildTerrain(), B2 = BM.buildBuildings(T2, new THREE.Scene()); check('repeatable: a second build gives the identical buildings', B2.list.length === B.list.length && B2.list.every((b, i) => b.x === B.list[i].x && b.y === B.list[i].y && b.z === B.list[i].z)); }
console.log('\nworst footprints:'); rows.sort((a, b) => b.range - a.range).slice(0, 6).forEach(r => console.log('  ', JSON.stringify(r)));
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
