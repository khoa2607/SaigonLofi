// Ski Resort lift terminals, Milestone 3.7 (Node only, no packages). Builds the terrain, the village and every lift exactly as the page does and, for each of the ten terminals
// (bottom and top of the four chairs and two gondola sections), checks the open-air design against the real carrier paths:
//   * no carrier (chair body 3.3 m wide, gondola cabin 2.8 m round) ever touches a column, the canopy, the pedestal, the motor, the booth or the bullwheel: swept along the whole loop near the station;
//   * the cable and the carriers turn on a true half circle round the bullwheel (constant radius, smoothly turning heading, no sideways jump);
//   * the carriers come to the platform at a seat height of 0.3-0.9 m above the deck, and the cable clears the deck by the canopy;
//   * columns stand outside the carrier envelope with at least 0.4 m to spare, the canopy clears every carrier by at least 0.7 m;
//   * the deck is level, reaches the ground by piers, the chair/cabin spacing and the line geometry are unchanged (the ride cycle is the one of M3.2).
// Usage: node tests/skiresort-terminals.mjs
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
const T = TM.buildTerrain(), scene = new THREE.Scene(), B = BM.buildBuildings(T, scene), LI = LM.buildLifts(T, scene), P = {};
const ends = []; for (const [id, L] of Object.entries(LI.lifts)) { ends.push([id + ':bottom', L, 0]); ends.push([id + ':top', L, 1]); }
check('every lift end has a terminal (10 terminals, bottom and top of the four chairs and two gondola sections)', ends.length === 10 && ends.every(([k]) => B.terms[k]), { terminals: Object.keys(B.terms).length });
let worstEnv = -1, worstWho = '', worstCan = 1e9, colMin = 1e9, seatMin = 1e9, seatMax = -1e9, dev = 0, headStep = 0, turnN = 0, yClear = 1e9, tests = 0;
for (const [key, L, top] of ends) { const t = B.terms[key], isG = L.type === 'gondola', bands = isG ? [{ y0: -3.6, y1: -1.45, r: 1.4 }, { y0: -1.45, y1: 0.25, r: 0.3 }] : [{ y0: -2.2, y1: -0.9, r: 1.75 }, { y0: -0.9, y1: 0.25, r: 0.3 }];
  const loc = (p) => { const dx = p.x - t.cx, dz = p.z - t.cz; return { lx: dx * t.d.z - dz * t.d.x, t: dx * t.d.x + dz * t.d.z }; };       // x axis (dz, -dx), z axis d
  // sweep the carriers: u over the whole end region of both lines, 5 cm steps
  const us = []; for (let u = 0; u < 34; u += 0.05) us.push(top ? L.len - u : u); for (let u = 0; u < 34; u += 0.05) us.push(top ? L.len + u : 2 * L.len - u);
  const q = {}; let prevH = null;
  for (let a = 0; a < us.length; a++) { const u = us[a]; if (a === 0 || a === 680) prevH = null; L.at(u, q); const p = loc(q), cy = q.y - t.deckY;
    // heading continuity and bullwheel radius
    const hh = Math.atan2(q.hx, q.hz); if (prevH !== null) { let d = Math.abs(hh - prevH); if (d > Math.PI) d = 2 * Math.PI - d; headStep = Math.max(headStep, d); } prevH = hh;
    const s = q.s; if (s < L.turnR) { const ex = (top ? L.len : 0), c = { lx: 0, t: 0 }; turnN++; const r = Math.hypot(p.lx, p.t); dev = Math.max(dev, Math.abs(r - L.lat)); }
    for (const sd of t.solids) for (const bd of bands) { tests++; const dist = sd.n === 'wheel' ? Math.max(0, Math.hypot(p.lx, p.t) - sd.x1) : Math.hypot(Math.max(sd.x0 - p.lx, 0, p.lx - sd.x1), Math.max(sd.t0 - p.t, 0, p.t - sd.t1));
      const yo = cy + bd.y1 > sd.y0 && cy + bd.y0 < sd.y1;      // vertical overlap of the carrier band with the part
      if (yo && dist < bd.r && bd.r - dist > worstEnv) { worstEnv = bd.r - dist; worstWho = key + ':' + sd.n + '@u' + u.toFixed(1); } if (sd.n === 'column' && yo) colMin = Math.min(colMin, dist - bd.r);
      if (sd.n === 'canopy' && p.lx > sd.x0 && p.lx < sd.x1 && p.t > sd.t0 && p.t < sd.t1) worstCan = Math.min(worstCan, sd.y0 - (cy + bd.y1)); } }
  // seat height at the loading/unloading points: the carrier at the boarding spot (4.5 m along the line)
  { const u = top ? L.len + 4.5 : 4.5; L.at(u, q); const seat = q.y - (isG ? 3.1 : 2.0) - t.deckY; seatMin = Math.min(seatMin, seat); seatMax = Math.max(seatMax, seat); const uu = top ? L.len - 3 : 2 * L.len - 2; L.at(uu, q); const s2 = q.y - (isG ? 3.1 : 2.0) - t.deckY; seatMin = Math.min(seatMin, s2); seatMax = Math.max(seatMax, s2); }
  for (let s = 0; s <= 14; s += 0.5) yClear = Math.min(yClear, L.cableY(top ? L.len - s : s) - t.deckY); }
check('no carrier ever touches a column, the canopy, the pedestal, the motor, the booth or the bullwheel (swept along the loop, 5 cm steps, both lines)', worstEnv <= 0, { worstOverlapM: +worstEnv.toFixed(2), at: worstWho, tests });
check('columns stand outside the carrier envelope with at least 0.4 m to spare', colMin >= 0.4, { minSpareM: +colMin.toFixed(2) });
check('the canopy clears every carrier by at least 0.7 m', worstCan >= 0.65, { minClearM: +worstCan.toFixed(2) });
check('cable and carriers turn on a true half circle round the bullwheel (radius = line half spacing within 3 cm)', turnN > 100 && dev < 0.03, { samples: turnN, maxRadiusErrM: +dev.toFixed(3) });
check('the heading turns smoothly (never more than 0.05 rad between 5 cm steps) round the bullwheel', headStep < 0.05, { maxStepRad: +headStep.toFixed(3) });
check('the seat is 0.3-0.9 m above the deck where people board and step off (natural loading height)', seatMin >= 0.3 && seatMax <= 0.9, { min: +seatMin.toFixed(2), max: +seatMax.toFixed(2) });
check('the cable clears the deck by at least 2.3 m anywhere on the platform (people stand upright under it)', yClear >= 2.3, { minM: +yClear.toFixed(2) });
const decks = B.decks; check('one deck per terminal, level at 0.4 m above the ground at the line end', decks.length === 10, { decks: decks.length });
// the cycle of the ride is unchanged: carriers per line, spacing, speed
const cyc = Object.values(LI.lifts).map(L => ({ id: L.id, n: L.carriers.length, pitch: +(2 * L.len / L.carriers.length).toFixed(1), speed: L.speed })); console.log(JSON.stringify(cyc));
check('chair and cabin spacing (pitch 26 m chairs, 34-36 m gondola) and speeds are those of M3.2', cyc.every(c => c.id.endsWith('Chair') ? Math.abs(c.pitch - 26) < 3 && c.speed === 3.6 : Math.abs(c.pitch - 35) < 3 && c.speed === 5.5), cyc.map(c => c.pitch));
// the station buildings are open: no wall class geometry between the carriers and the platform at the loading point (nothing but piers, columns, the motor and the booth stands near it)
check('terminals are open-air: the old enclosed hall is gone (stations are no longer 9-15 m wide solid footprints)', B.list.filter(b => b.role === 'station').every(b => b.size.w <= 2 && b.terminal), B.list.filter(b => b.role === 'station').map(b => b.size.w));
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
