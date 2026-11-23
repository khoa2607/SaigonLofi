// Land-use plan: districts, the street grid, transport corridors, blocks and building lots.
// Milestone 4: the plan is no longer a fixed function of the terrain. Each civilization generation gets its own PLAN PARAMETERS
// (`planParams`: morphology, the centre of the city, avenue and railway positions, the industrial belt, the station, farm anchors,
// street thinning ...) chosen deterministically from the world seed, the generation number and what the earlier generations left
// behind. The parameters are stored in the world state (S.civ.plan), so a saved world never re-plans; `makePlan` turns parameters
// into the layout and uses only the ORIGINAL terrain, so the same parameters always give the same plan.
// The plan only *reserves* land; what is actually built, and when, is decided by the simulation.
import { N, G, idx, inb } from './world.js';
import { hash2 } from './rng.js';

export const Z = { WILD: 0, AGRI: 1, RES: 2, COM: 3, IND: 4, DOWN: 5, TRANS: 6, PARK: 7, AIR: 8 };
export const ZNAME = ['Wild land', 'Agricultural district', 'Residential district', 'Commercial district', 'Industrial district', 'Downtown', 'Transport district', 'Park', 'Airport'];
export const MORPHS = ['grid', 'organic', 'river', 'port', 'industrial', 'vertical'];
export const MORPH_NAME = { legacy: 'Founding city', grid: 'Planned grid city', organic: 'Organic market town', river: 'River city', port: 'Port city', industrial: 'Industrial corridor', vertical: 'Vertical metropolis' };
const mod = (a, m) => ((a % m) + m) % m;
const clampI = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));

// ---------------------------------------------------------------- plan parameters (deterministic, stored in the save)
function coastMin(W, x0 = 0) { let m = N; for (let x = Math.max(0, x0); x < N; x++) m = Math.min(m, W.coastY[x]); return Math.floor(m); }
function validCore(W, x, y) {
  if (!inb(x, y) || x >= N - 12) return false; const t = idx(x, y);
  return W.ground[t] === G.GRASS && W.seaDist[t] > 10 && y >= W.foot[x] + 4 && x > W.riverX[y] + 6 && W.waterDist[t] >= 3;
}
function nearestCore(W, x, y) {
  for (let r = 0; r < 16; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; if (validCore(W, x + dx, y + dy)) return { x: x + dx, y: y + dy }; }
  return null;
}
export function legacyParams(W) {   // the founding civilization: exactly the first prototypes' layout (kept so saved worlds and the showcase do not change)
  const core = { x: W.site.x, y: W.site.y };
  return { v: 1, gen: 1, morph: 'legacy', core, xB: core.x + 2, yA: core.y + 2, xR: core.x + 12, yS: core.y + 32, yH: core.y + 17, thin: 0, vertical: 1, indW: 8, sdy: 3, eastFarms: false, farmR: 99, farmAnchor: null, reuseRail: false, airDx: 0 };
}
export function planParams(W, seed, gen, prev) {
  if (gen <= 1) return legacyParams(W);
  const hh = k => hash2(seed * 131 + gen * 977, k, 4242);
  const cm = coastMin(W, W.site.x - 4);
  const seen = prev ? [prev.morph, ...(prev.past || [])].slice(0, 3) : [];   // avoid the morphologies of the last three generations
  let mi = Math.floor(hh(1) * MORPHS.length); for (let k = 0; k < MORPHS.length && seen.includes(MORPHS[mi]); k++) mi = (mi + 1) % MORPHS.length;
  const morph = MORPHS[mi], x0 = W.site.x - 2, y0 = W.site.y - 2, ymax = Math.max(y0 + 2, Math.min(cm - 24, W.site.y + 22));
  let cx, cy;
  if (morph === 'river') { cy = y0 + Math.floor(hh(3) * (ymax - y0 + 1)); cx = Math.round(W.riverX[cy]) + 8; }
  else if (morph === 'port') { cy = cm - 27 + Math.floor(hh(3) * 4); cx = Math.round(W.riverX[clampI(cm - 2, 0, N - 1)]) + 9 + Math.floor(hh(4) * 9); }
  else { cx = x0 + Math.floor(hh(4) * 24); cy = y0 + Math.floor(hh(3) * (ymax - y0 + 1)); }
  let core = nearestCore(W, cx, cy);
  if (prev && hh(5) < 0.22) core = { x: prev.core.x, y: prev.core.y };   // some peoples rebuild on the old centre
  if (!core) core = { x: W.site.x, y: W.site.y };
  const xB = core.x + [2, 3, -2][Math.floor(hh(6) * 3)], yA = Math.max(W.foot[clampI(core.x, 0, N - 1)] + 3, core.y + [2, 3, -3][Math.floor(hh(7) * 3)]);
  let xR = clampI(xB + (morph === 'industrial' ? 5 : 8) + Math.floor(hh(8) * 7), xB + 5, N - 9), reuseRail = false;
  if (prev && prev.xR && hh(9) < 0.22 && prev.xR > xB + 4 && prev.xR < N - 8) { xR = prev.xR; reuseRail = true; }   // they find the old railway corridor and use it again
  const yS = Math.max(yA + 8, Math.min(yA + 20 + Math.floor(hh(10) * 10), cm - 8));
  const yH = clampI(yA + 5 + Math.floor(hh(11) * Math.max(1, yS - yA - 9)), yA + 4, yS - 3);
  const fy = clampI(core.y + Math.floor((hh(15) - 0.5) * 26), W.foot[W.src] + 8, cm - 14), fx = Math.max(4, Math.round(W.riverX[fy]) - 8 - Math.floor(hh(16) * 6));
  return { v: 1, gen, morph, core, xB, yA, xR, yS, yH, thin: { organic: 0.45, river: 0.25, port: 0.2 }[morph] || 0, vertical: { vertical: 1.7, industrial: 0.85, organic: 0.9 }[morph] || 1,
    indW: morph === 'industrial' ? 12 : 8, sdy: 2 + Math.floor(hh(12) * 8), eastFarms: hh(13) < 0.5, farmR: 26 + Math.floor(hh(14) * 10), farmAnchor: { x: fx, y: fy }, reuseRail, airDx: Math.floor(hh(17) * 3), past: prev ? [prev.morph, ...(prev.past || [])].slice(0, 3) : [] };
}

// ---------------------------------------------------------------- the plan itself
export function makePlan(W, params) {
  const pr = params || legacyParams(W), core = { x: pr.core.x, y: pr.core.y }, n = N * N, rx = W.riverX, foot = W.foot;
  const P = {
    core, zone: new Uint8Array(n), street: new Uint8Array(n), railC: new Uint8Array(n), hwyC: new Uint8Array(n), aptC: new Uint8Array(n), dockC: new Uint8Array(n),
    city: new Uint8Array(n), reserved: new Uint8Array(n), blockOf: new Int16Array(n).fill(-1), lotOf: new Int16Array(n).fill(-1), blocks: [], lots: [],
    params: pr, morph: pr.morph, vertical: pr.vertical || 1, farmAnchor: pr.farmAnchor || null,
  };
  P.yA = pr.yA; P.xB = pr.xB; P.xR = pr.xR; P.yS = pr.yS; P.yH = pr.yH;
  const gx = mod(P.xB, 5), gy = mod(P.yA, 5); P.gx = gx; P.gy = gy;
  P.xF = Math.max(3, Math.floor(rx[Math.min(N - 1, Math.max(0, core.y))]) - 13);   // farm track on the western floodplain
  const river = (x, y) => Math.abs(x + 0.5 - rx[y]) < 3.2 && W.ground[idx(x, y)] === G.WATER;
  const eastEdge = [], westEdge = [];
  for (let y = 0; y < N; y++) { let e = -1, w = N; for (let x = 0; x < N; x++) if (river(x, y)) { e = Math.max(e, x); w = Math.min(w, x); } eastEdge[y] = e < 0 ? Math.floor(rx[y]) : e; westEdge[y] = e < 0 ? Math.floor(rx[y]) : w; }
  P.eastEdge = eastEdge; P.westEdge = westEdge;
  const valley = (x, y) => inb(x, y) && W.ground[idx(x, y)] !== G.MOUNT && !W.sea[idx(x, y)];
  // the airport ground: the western floodplain just above the coast
  let cmin = N; for (let x = 0; x <= 21; x++) cmin = Math.min(cmin, Math.floor(W.coastY[x]));
  { const y1 = cmin - 3, y0 = y1 - 8; P.air = { x0: 3 + (pr.airDx || 0), y0, x1: 19, y1, runwayY: y0 + 4 }; }
  P.mouthX = Math.round(rx[Math.min(N - 1, Math.floor(W.coastY[Math.round(rx[50])] || 55) - 1)]);
  // ---- the city ground: the eastern plain, one tile back from the river bank and the foot of the range
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (!valley(x, y)) continue;
    if (x >= eastEdge[y] + 2 && y >= foot[x] + 1 && W.ground[t] !== G.WATER && W.seaDist[t] > 1) P.city[t] = 1;
  }
  // ---- corridors that cross the whole map (they run to the edges, so traffic can enter and leave)
  for (let x = 0; x < N; x++) {
    if (valley(x, P.yA)) P.street[idx(x, P.yA)] = 2;
    if (valley(x, P.yH)) P.hwyC[idx(x, P.yH)] = 1;
    if (valley(x, P.yS) && x <= P.xR) P.railC[idx(x, P.yS)] = 2;
  }
  for (let y = 0; y < N; y++) {
    if (valley(P.xB, y) && y >= foot[P.xB]) P.street[idx(P.xB, y)] = 2;
    if (inb(P.xR, y) && y >= foot[P.xR] - 1 && y < W.coastY[P.xR] - 1) P.railC[idx(P.xR, y)] = 1;   // from the tunnel mouth in the range to the harbour
    if (valley(P.xF, y) && y > P.yA && y < P.air.y0 - 1) P.street[idx(P.xF, y)] = 3;
  }
  // ---- the waterfront road along the beach east of the river mouth (kind 4), and the harbour: quays on the sea along that shore
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y);
    if (valley(x, y) && W.ground[t] === G.GRASS && W.seaDist[t] === 1 && x >= eastEdge[y] + 2 && x > P.mouthX + 2) P.street[t] = P.street[t] || 4;
    if (W.sea[t] && W.seaDist[t] === 0 && x > P.mouthX + 3 && x < P.xR + 18) { let land = false; for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) if (inb(x + dx, y + dy) && !W.sea[idx(x + dx, y + dy)] && W.ground[idx(x + dx, y + dy)] === G.GRASS) land = true; if (land) P.dockC[t] = Math.abs(x - (P.xR + 3)) < 7 ? 2 : 1; }   // 2: the main cargo harbour at the railway's end
  }
  // ---- the local street grid on the city ground
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (!P.city[t]) continue;
    if ((mod(x, 5) === gx || mod(y, 5) === gy) && !P.railC[t]) P.street[t] = P.street[t] || 1;
  }
  // ---- organic towns: some street segments between junctions are left out (they become small plazas), keeping the network connected
  if (pr.thin > 0) {
    const segs = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!P.city[idx(x, y)] || mod(x, 5) !== gx || mod(y, 5) !== gy) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) { const tiles = []; for (let k = 1; k <= 4; k++) { if (!inb(x + dx * k, y + dy * k)) { tiles.length = 0; break; } const u = idx(x + dx * k, y + dy * k); if (P.street[u] !== 1) { tiles.length = 0; break; } tiles.push(u); } if (tiles.length === 4) segs.push(tiles); }
    }
    const reach = () => { const seen = new Uint8Array(n), st = [idx(P.xB, P.yA)]; seen[st[0]] = 1; let c = 1; while (st.length) { const t = st.pop(), x = t % N, y = (t / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = idx(x + dx, y + dy); if (inb(x + dx, y + dy) && !seen[u] && P.street[u]) { seen[u] = 1; c++; st.push(u); } } } return c; };
    let r0 = reach();   // the streets reachable from the avenues: a segment is left out only if nothing else becomes unreachable
    for (const tiles of segs) {
      const near = Math.hypot(tiles[1] % N - core.x, ((tiles[1] / N) | 0) - core.y) < 7;
      if (near || hash2(tiles[0], pr.gen * 7 + 3, 91) > pr.thin) continue;
      for (const u of tiles) P.street[u] = 0;
      const r1 = reach(); if (r1 === r0 - 4) r0 = r1; else for (const u of tiles) P.street[u] = 1;
    }
  }
  for (let t = 0; t < n; t++) if (P.railC[t] || P.street[t] || P.hwyC[t]) P.reserved[t] = 1;   // the highway runs above a street; its pillars need the ground
  // ---- airport on the floodplain above the coast (built only by a modern civilization)
  for (let y = P.air.y0; y <= P.air.y1; y++) for (let x = P.air.x0; x <= P.air.x1; x++) {
    if (!valley(x, y) || W.ground[idx(x, y)] === G.WATER) continue;
    const t = idx(x, y); P.aptC[t] = (y === P.air.runwayY || y === P.air.runwayY + 1) ? 2 : (y <= P.air.y0 + 2 && x >= 6 && x <= 11) ? 3 : 1;
  }
  // ---- blocks and lots
  const blockAt = new Map();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (!P.city[t] || P.reserved[t]) continue;
    const bx = Math.floor((x - gx - 1) / 5), by = Math.floor((y - gy - 1) / 5), key = bx * 1000 + by;
    if (!blockAt.has(key)) blockAt.set(key, { id: 0, x: gx + 1 + bx * 5, y: gy + 1 + by * 5, w: 4, d: 4, lots: [], zone: Z.RES, tiles: 0 });
    blockAt.get(key).tiles++;
  }
  const buildable = (x, y) => inb(x, y) && P.city[idx(x, y)] && !P.reserved[idx(x, y)] && W.ground[idx(x, y)] === G.GRASS;
  for (const b of [...blockAt.values()].sort((a, c) => a.y - c.y || a.x - c.x)) {
    b.id = P.blocks.length;
    for (const [qx, qy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
      const x = b.x + qx, y = b.y + qy; let ok = true;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (!buildable(x + i, y + j)) ok = false;
      if (!ok) continue;
      const lot = { id: P.lots.length, x, y, w: 2, d: 2, block: b.id }; P.lots.push(lot); b.lots.push(lot.id);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) P.lotOf[idx(x + i, y + j)] = lot.id;
    }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (inb(b.x + i, b.y + j)) P.blockOf[idx(b.x + i, b.y + j)] = b.id;
    b.full = b.lots.length === 4;
    P.blocks.push(b);
  }
  // ---- districts
  const bc = b => ({ x: b.x + 2, y: b.y + 2 });
  for (const b of P.blocks) {
    const c = bc(b), d = Math.hypot(c.x - core.x, c.y - core.y);
    let z = Z.RES;
    const onA = Math.abs(c.y - P.yA) <= 3, onB = Math.abs(c.x - P.xB) <= 3;
    if (d <= 11) z = Z.DOWN;
    else if (c.y >= P.yS - (pr.indW - 1) && c.y <= P.yS + 8 && c.x < P.xR + 6) z = Z.IND;      // the industrial belt along the industrial railway
    else if ((onA || onB) && d < 18) z = Z.COM;
    else if (Math.abs(c.y - P.yH) <= 3 && c.x < P.xR + 10) z = Z.COM;
    else if (W.seaDist[idx(Math.min(N - 1, c.x), Math.min(N - 1, c.y))] <= 5 && c.x > P.mouthX + 4) z = Z.COM;          // the waterfront
    if (b.full && !P.station && c.x > P.xR && c.x < P.xR + 6 && Math.abs(c.y - (P.yA + pr.sdy)) < 3) { z = Z.TRANS; P.station = b; }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = b.x + i, y = b.y + j; if (inb(x, y) && W.ground[idx(x, y)] === G.WATER && Math.abs(x + 0.5 - rx[y]) > 4) z = Z.PARK; }
    if (pr.eastFarms && d > pr.farmR && (z === Z.RES || z === Z.COM) && P.station !== b) z = Z.AGRI;   // farmland on the far side of the city
    b.zone = z; b.dist = d;
  }
  if (!P.station) { const cand = P.blocks.filter(b => b.full && b.x > P.xR && b.zone !== Z.IND).sort((a, c) => Math.abs(a.y - (P.yA + pr.sdy)) - Math.abs(c.y - (P.yA + pr.sdy)))[0]; if (cand) { cand.zone = Z.TRANS; P.station = cand; } }
  // a park beside downtown
  const rp = P.blocks.filter(b => b.zone === Z.RES || b.zone === Z.COM).filter(b => b.y > P.yA && b.y < P.yA + 12).sort((a, c) => a.x - c.x)[0]; if (rp) rp.zone = Z.PARK;
  for (const b of P.blocks) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = b.x + i, y = b.y + j; if (inb(x, y) && P.city[idx(x, y)]) P.zone[idx(x, y)] = b.zone; }
  // farmland: the western floodplain (and the future airport ground)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const t = idx(x, y); if (!valley(x, y) || W.ground[t] === G.WATER) continue;
    if (x <= westEdge[y] - 2 && y >= foot[x] + 1) P.zone[t] = P.aptC[t] ? Z.AIR : Z.AGRI;
  }
  // the central business district grows outward from the old core: blocks are ordered by distance
  P.byDist = P.blocks.slice().sort((a, c) => a.dist - c.dist);
  // the temple block: a full block beside the old core, kept for the medieval temple complex (the town's landmark)
  P.templeBlock = P.byDist.find(b => b.full && b.zone === Z.DOWN && b.dist >= 2) || null; P.tmask = new Uint8Array(n);
  if (P.templeBlock) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) P.tmask[idx(P.templeBlock.x + i, P.templeBlock.y + j)] = 1;
  return P;
}
export const blockCenter = b => ({ x: b.x + 2, y: b.y + 2 });
// A compact fingerprint of a plan, to compare layouts (tests, diagnostics): streets, zones, corridors and the station.
export function planFingerprint(P) {
  const set = (arr, pred) => { const s = new Set(); for (let t = 0; t < arr.length; t++) if (pred(arr[t])) s.add(t); return s; };
  return { morph: P.morph, core: [P.core.x, P.core.y], xR: P.xR, yS: P.yS, yH: P.yH, yA: P.yA, xB: P.xB, station: P.station ? [P.station.x, P.station.y] : null,
    streets: set(P.street, v => v === 1 || v === 2), down: set(P.zone, v => v === Z.DOWN), ind: set(P.zone, v => v === Z.IND), agri: set(P.zone, v => v === Z.AGRI), rail: set(P.railC, v => v > 0) };
}
export function jaccard(a, b) { let i = 0; for (const x of a) if (b.has(x)) i++; const u = a.size + b.size - i; return u ? i / u : 1; }
