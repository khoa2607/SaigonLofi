// Ecology core (E1): producers, consumers, scavengers and decomposition on habitat cells. Pure simulation: no DOM, no rendering, no legacy imports.
//
// State per habitat cell (typed arrays, struct-of-arrays):
//   P[g][c]   producer biomass of guild g          A[s][c]  animal biomass of species s      Dt[c]  detritus (litter, dead wood, plankton rain, droppings)
//   Cr[c]     carcass pool (dead animals, uneaten kills)     Nu[c]  nutrient index (soil/water fertility)       Sat[s][c]  satiation of species s (0..1, smoothed)
//
// The food web is the diet matrix of species.js (producer guilds, species, carcass, detritus). A consumer's intake is a type-III functional response on
// *relative* availability (biomass / the cell's capacity for that item), shared proportionally between consumers when an item is over-demanded, so no pool can go negative.
//
// MASS ACCOUNTING (biomass, documented transfers; checked by tests): producers gain `input` (production from sunlight, the only source) and lose to senescence (-> detritus)
//   and to consumers; a consumer converts intake I into growth e*I, droppings f*I (-> detritus) and respiration (1-e-f)*I (lost); predation also leaves uneaten remains
//   (-> carcass); animals lose maintenance respiration (lost) and die (-> carcass); carcass decays to detritus (60%) and respiration (40%); detritus decays to respiration.
//   Movement between cells conserves biomass. Hence:  d(total biomass) = input - respired  exactly.
// The nutrient index Nu is a separate bounded pool (weathering in, plant uptake, decomposition return, leaching out) with its own ledger.
import { keyed, STREAM, clamp } from './rng.js';
import { NG, NS, NITEM, ITEM_CARCASS, ITEM_DETRITUS, GUILDS, GI, HAB, founders, resolveDiet } from './species.js';
import { stepClimate, growthTemp, growthMoist, lightFactor } from './climate.js';
import { monthOf } from './clock.js';

const NU_USE = 0.03, NU_RET = 0.03, NU_WEATHER = 0.05, NU_LEACH = 0.01;
const RESP_SCALE = 0.7, MU_SCALE = 0.7;
const MAXFRAC = 0.5;                       // at most this fraction of any pool is eaten per month (applied per sub-step as MAXFRAC*dt)

export function createEcology(H, seed) {
  const NC = H.NC, sp = founders(seed), diets = sp.map(resolveDiet);
  const K = Array.from({ length: NG }, (_, g) => { const a = new Float64Array(NC); for (let c = 0; c < NC; c++) a[c] = GUILDS[g].K * H.area[g][c]; return a; });
  const sumK = new Float64Array(NC); for (let c = 0; c < NC; c++) for (let g = 0; g < NG; g++) sumK[c] += K[g][c];
  // static habitat vector (full vegetation) for capacities; the dynamic one is recomputed every month from the actual vegetation
  const hvStatic = habitatVector(H, K, null, null);
  // species capacity per cell: how much of this species the cell's food supports at full habitat (computed through the web in a few relaxation passes)
  const cap = Array.from({ length: NS }, () => new Float64Array(NC));
  const ETA = { herbivore: 0.07, detritivore: 0.05, omnivore: 0.05, carnivore: 0.045, scavenger: 0.04 };
  for (let pass = 0; pass < 4; pass++) for (let s = 0; s < NS; s++) for (let c = 0; c < NC; c++) {
    let food = 0; for (const [it, w] of diets[s]) food += w * (it < NG ? K[it][c] : it < NG + NS ? cap[it - NG][c] : it === ITEM_CARCASS ? 0.008 * sumK[c] : 0.08 * sumK[c]);
    cap[s][c] = suitOf(sp[s], hvStatic, c) * food * (ETA[sp[s].role] || 0.05) * 0.5;
  }
  const E = {
    P: Array.from({ length: NG }, () => new Float64Array(NC)), A: Array.from({ length: NS }, () => new Float64Array(NC)), Sat: Array.from({ length: NS }, () => new Float64Array(NC).fill(0.5)),
    Dt: new Float64Array(NC), Cr: new Float64Array(NC), Nu: new Float64Array(NC),
    ledger: { input: 0, respired: 0, nuIn: 0, nuOut: 0, harvested: 0, deposited: 0 },
  };
  const nuRef = new Float64Array(NC); for (let c = 0; c < NC; c++) nuRef[c] = NU_USE * sumK[c] * 8;
  for (let g = 0; g < NG; g++) for (let c = 0; c < NC; c++) E.P[g][c] = K[g][c] * 0.55;
  for (let c = 0; c < NC; c++) { E.Nu[c] = nuRef[c] * 0.85; E.Dt[c] = sumK[c] * 0.02; }
  for (let s = 0; s < NS; s++) for (let c = 0; c < NC; c++) { const f = sp[s].role === 'carnivore' ? 0.10 : 0.15; E.A[s][c] = suitOf(sp[s], hvStatic, c) > 0.12 ? cap[s][c] * f * (0.8 + 0.4 * keyed(seed, STREAM.ecology, s * 1000 + c, 0, 1)) : 0; }
  // scratch (not saved) and static tables
  const X = { sp, diets, K, sumK, cap, nuRef, hv: Array.from({ length: HAB.length }, () => new Float64Array(NC)), suit: Array.from({ length: NS }, () => new Float64Array(NC)), env: Array.from({ length: NS }, () => new Float64Array(NC)),
    intake: new Float32Array(NS * NITEM * NC), want: new Float64Array(NS * NITEM * NC), itemDemand: new Float64Array(NITEM * NC), gtmp: new Float64Array(16),
    dA: new Float64Array(NS * NC), dP: new Float64Array(NG * NC), dDt: new Float64Array(NC), dCr: new Float64Array(NC) };
  Object.defineProperty(E, 'X', { value: X, enumerable: false, writable: true });
  return E;
}
function habitatVector(H, K, P, hvOut) {
  const NC = H.NC, C = H.C, hv = hvOut || Array.from({ length: HAB.length }, () => new Float64Array(NC)), cov = g => (c) => (P ? Math.min(1, P[g][c] / Math.max(1e-9, 0.55 * K[g][c])) : 0.8);
  for (let c = 0; c < NC; c++) {
    const gr = cov(GI.grass)(c), sh = cov(GI.shrub)(c), tr = cov(GI.tree)(c), re = cov(GI.reed)(c);
    hv[0][c] = H.area[GI.grass][c] * gr / 64; hv[1][c] = H.area[GI.shrub][c] * sh / 64; hv[2][c] = H.area[GI.tree][c] * tr / 64; hv[3][c] = H.area[GI.reed][c] * (0.5 + 0.5 * re) / 64;
    hv[4][c] = C.freshFrac[c]; hv[5][c] = C.mountFrac[c]; hv[6][c] = (C.nBeach[c] + 0.5 * C.nShallow[c]) / 64; hv[7][c] = C.seaFrac[c];
  }
  return hv;
}
function suitOf(sp, hv, c) {
  let s = 0; for (let k = 0; k < HAB.length; k++) { const a = sp.aff[HAB[k]]; if (a) s += a * hv[k][c]; }
  // the medium of the body plan is a hard requirement: swimmers need water of their kind in the cell, walkers need dry ground
  const land = Math.max(0, 1 - hv[4][c] - hv[7][c]);
  if (sp.mode === 'fresh') s *= Math.min(1, hv[4][c] / 0.04); else if (sp.mode === 'sea') s *= Math.min(1, hv[7][c] / 0.04);
  else if (sp.mode === 'walk' || sp.mode === 'amphi') s *= Math.min(1, land / 0.30);
  return Math.min(1, s);
}
const MODE_PERM = { walk: n => n.walk, fly: n => n.fly, fresh: n => n.fresh, sea: n => n.sea, amphi: n => Math.max(0.6 * n.walk, n.fresh) };

export function stepEcology(E, H, clim, seed, t, cfg) {
  const X = E.X, sp = X.sp, NC = H.NC, m = monthOf(t), subs = cfg.subSteps, dt = 1 / subs, L = E.ledger;
  stepClimate(clim, H, seed, t, cfg.rainMul === undefined ? 1 : cfg.rainMul);
  // ---- monthly derived fields: dynamic habitat vector, suitability and temperature response
  habitatVector(H, X.K, E.P, X.hv);
  for (let s = 0; s < NS; s++) for (let c = 0; c < NC; c++) {
    X.suit[s][c] = suitOf(sp[s], X.hv, c); const z = (clim.T[c] - sp[s].Topt) / sp[s].Tw; X.env[s][c] = Math.max(0.12, Math.exp(-0.5 * z * z));
  }
  X.intake.fill(0); const light = lightFactor(m);
  for (let sub = 0; sub < subs; sub++) {
    // ---------------- 1. producers: growth, crowding, senescence; nutrient uptake
    for (let g = 0; g < NG; g++) {
      const G = GUILDS[g], K = X.K[g], P = E.P[g];
      for (let c = 0; c < NC; c++) {
        const k = K[c]; if (k <= 1e-9) continue; const p = P[c];
        const tf = growthTemp(clim.T[c], G.cold), mf = G.deep ? 1 : growthMoist(clim.M[c]), nf = Math.min(1, 1.3 * E.Nu[c] / (E.Nu[c] + 0.25 * X.nuRef[c]));
        const lim = tf * mf * nf * (G.deep ? 0.5 + 0.5 * light : light);
        let gross = G.r * lim * (p + 0.0025 * k) * dt;           // the small additive term is seed rain from outside the cell (recolonisation of cleared ground)
        const uptake = Math.min(NU_USE * gross, E.Nu[c]); if (uptake < NU_USE * gross) gross = uptake / NU_USE; E.Nu[c] -= uptake;
        const crowd = gross * Math.min(1, p / k), sen = Math.min(p, G.sen * p * dt);
        P[c] = Math.max(0, p + gross - crowd - sen); E.Dt[c] += crowd + sen; L.input += gross;
        if (P[c] > 1.5 * k) { const ex = P[c] - 1.5 * k; P[c] -= ex; E.Dt[c] += ex; }
      }
    }
    // ---------------- 2. consumption: every consumer decides from the same snapshot of the pools; per-item scaling keeps every pool non-negative;
    //                     all changes are accumulated as deltas and applied together (no dependence on the order of items or species)
    const want = X.want.fill(0), itemDemand = X.itemDemand.fill(0);
    for (let s = 0; s < NS; s++) {
      const S = sp[s], diet = X.diets[s], A = E.A[s];
      for (let c = 0; c < NC; c++) {
        const a = A[c]; if (a <= 1e-9) continue; const sf = Math.min(1, X.suit[s][c] / 0.30); if (sf <= 0) continue;
        let f = 0; const nd = diet.length, g = X.gtmp;
        for (let j = 0; j < nd; j++) {
          const it = diet[j][0], w = diet[j][1]; let x, cp;
          if (it < NG) { x = E.P[it][c]; cp = X.K[it][c]; } else if (it < NG + NS) { x = E.A[it - NG][c]; cp = X.cap[it - NG][c]; } else if (it === ITEM_CARCASS) { x = E.Cr[c]; cp = 0.008 * X.sumK[c]; } else { x = E.Dt[c]; cp = 0.08 * X.sumK[c]; }
          const rel = cp > 1e-9 ? x / cp : 0; g[j] = w * rel * rel / (rel + 0.22); f += g[j];
        }
        if (f <= 0) continue;
        const sat = f / (f + (S.role === 'carnivore' ? 0.07 : S.role === 'scavenger' ? 0.06 : 0.18));
        const total = S.q * a * (0.4 + 0.6 * X.env[s][c]) * sf * sat * dt;
        for (let j = 0; j < nd; j++) { const it = diet[j][0], v = total * g[j] / f; want[(s * NITEM + it) * NC + c] = v; itemDemand[it * NC + c] += v; }
      }
    }
    const dA = X.dA.fill(0), dP = X.dP.fill(0), dDt = X.dDt.fill(0), dCr = X.dCr.fill(0);
    for (let it = 0; it < NITEM; it++) for (let c = 0; c < NC; c++) {
      const dem = itemDemand[it * NC + c]; if (dem <= 0) continue;
      const animal = it >= NG && it < NG + NS, stock = it < NG ? E.P[it][c] : animal ? E.A[it - NG][c] : it === ITEM_CARCASS ? E.Cr[c] : E.Dt[c], cp = MAXFRAC * dt * stock;
      const scale = dem > cp ? cp / dem : 1;                                   // an over-demanded item is shared proportionally between its consumers
      let removed = 0;
      for (let s = 0; s < NS; s++) {
        const w = want[(s * NITEM + it) * NC + c]; if (w <= 0) continue; const I = w * scale, S = sp[s];
        const kill = animal ? I / 0.85 : I, left = kill - I;                    // a predator eats 85% of what it kills; the rest is left as carcass
        removed += kill; dA[s * NC + c] += S.e * I; dDt[c] += S.f * I; L.respired += (1 - S.e - S.f) * I; if (left > 0) dCr[c] += left;
        X.intake[(s * NITEM + it) * NC + c] += kill;
      }
      if (it < NG) dP[it * NC + c] -= removed; else if (animal) dA[(it - NG) * NC + c] -= removed; else if (it === ITEM_CARCASS) dCr[c] -= removed; else dDt[c] -= removed;
    }
    for (let g = 0; g < NG; g++) for (let c = 0; c < NC; c++) E.P[g][c] = Math.max(0, E.P[g][c] + dP[g * NC + c]);
    for (let s = 0; s < NS; s++) for (let c = 0; c < NC; c++) E.A[s][c] = Math.max(0, E.A[s][c] + dA[s * NC + c]);
    for (let c = 0; c < NC; c++) { E.Dt[c] = Math.max(0, E.Dt[c] + dDt[c]); E.Cr[c] = Math.max(0, E.Cr[c] + dCr[c]); }
    // ---------------- 3. metabolism, mortality (stress, crowding) -> carcass
    for (let s = 0; s < NS; s++) {
      const S = sp[s], A = E.A[s], aquatic = S.mode === 'fresh' || S.mode === 'sea';
      for (let c = 0; c < NC; c++) {
        const a = A[c]; if (a <= 0) continue;
        const dm = 1 - (S.dorm || 0) * (1 - X.env[s][c]);   // small cold-blooded species overwinter dormant: low maintenance, no cold mortality
        const respL = Math.min(0.9 * a, RESP_SCALE * S.resp * a * dt * dm * (0.6 + 0.8 * X.env[s][c]));
        const T = clim.T[c], cold = Math.max(0, (S.Topt - 1.8 * S.Tw) - T) / S.Tw, heat = Math.max(0, T - (S.Topt + 1.8 * S.Tw)) / S.Tw, dry = aquatic ? 0 : Math.max(0, 0.30 - clim.M[c]) / 0.30;
        const stress = (1 - (S.dorm || 0)) * 1.2 * cold + 1.0 * heat + (S.mode === 'fly' ? 0.4 : 1.0) * 1.4 * dry;
        const capA = Math.max(1e-6, X.cap[s][c] * Math.max(0.2, X.suit[s][c] / Math.max(1e-6, 0.8)));
        const die = Math.min(a - respL, a * dt * (MU_SCALE * S.mu * dm * (1 + stress) + S.kappa * 0.06 * (a / capA)) + (X.suit[s][c] < 0.05 ? 0.2 * a * dt : 0));
        const left = a - respL - Math.max(0, die); L.respired += respL; E.Cr[c] += Math.max(0, die);
        if (left < 1e-7) { E.Cr[c] += Math.max(0, left); A[c] = 0; } else A[c] = left;
      }
    }
    // ---------------- 4. decomposition: carcass -> detritus (60%) / respiration (40%); detritus -> respiration, returning nutrients
    for (let c = 0; c < NC; c++) {
      const T = clim.T[c], tf = clamp((T + 2) / 18, 0.05, 1.2), mf = 0.3 + 0.7 * clim.M[c];
      const xc = Math.min(E.Cr[c], 0.45 * tf * mf * E.Cr[c] * dt); E.Cr[c] -= xc; E.Dt[c] += 0.6 * xc; L.respired += 0.4 * xc;
      const yd = Math.min(E.Dt[c], 0.12 * tf * mf * E.Dt[c] * dt); E.Dt[c] -= yd; L.respired += yd; E.Nu[c] += NU_RET * yd; L.nuIn += NU_RET * yd;
      const w = NU_WEATHER * X.nuRef[c] * dt * 0.25, lk = NU_LEACH * E.Nu[c] * dt; E.Nu[c] += w - lk; L.nuIn += w; L.nuOut += lk;
    }
  }
  // ---------------- 5. migration (once a month): animals drift toward better satiation and habitat; biomass is conserved
  migrate(E, H, clim);
  // satiation index (for migration and display): how well the species ate this month relative to its maximum
  for (let s = 0; s < NS; s++) for (let c = 0; c < NC; c++) {
    const a = E.A[s][c]; if (a <= 1e-9) { E.Sat[s][c] *= 0.9; continue; }
    let ate = 0; for (let it = 0; it < NITEM; it++) ate += X.intake[(s * NITEM + it) * NC + c];
    const maxI = Math.max(1e-9, sp[s].q * a); E.Sat[s][c] = 0.7 * E.Sat[s][c] + 0.3 * clamp(ate * sp[s].e / (maxI * 0.35), 0, 1);
  }
}
function migrate(E, H, clim) {
  const X = E.X, sp = X.sp, NC = H.NC, delta = new Float64Array(NC);
  for (let s = 0; s < NS; s++) {
    delta.fill(0); const S = sp[s], perm = MODE_PERM[S.mode], A = E.A[s];
    for (let c = 0; c < NC; c++) {
      const a = A[c]; if (a <= 1e-9) continue; const q0 = X.suit[s][c] * (0.4 + 0.6 * E.Sat[s][c]) * X.env[s][c];
      const nb = H.nb[c]; let tot = 0; const w = new Array(nb.length);
      for (let j = 0; j < nb.length; j++) { const n = nb[j], p = perm(n); if (p <= 0 || X.suit[s][n.m] <= 0.02) { w[j] = 0; continue; } const qn = X.suit[s][n.m] * (0.4 + 0.6 * E.Sat[s][n.m]) * X.env[s][n.m]; w[j] = p * (0.12 + 1.8 * Math.max(0, qn - q0)); tot += w[j]; }
      if (tot <= 0) continue;
      const out = Math.min(0.6 * a, a * S.mob * Math.min(1, tot / 1.2) * 1.0);
      for (let j = 0; j < nb.length; j++) if (w[j] > 0) { const f = out * w[j] / tot; delta[c] -= f; delta[nb[j].m] += f; }
    }
    for (let c = 0; c < NC; c++) { A[c] += delta[c]; if (A[c] < 0) A[c] = 0; }
  }
}

// ---------------- queries used by tests, diagnostics and the visual layer (read-only)
// Exchange with a civilization (SC-8): the only way a civilization changes the ecology. Harvest is a SINK on a producer guild (never more than half of a cell's
// standing biomass at once) and deposit adds organic matter to the detritus; both are recorded in the biomass ledger, so mass conservation stays checkable:
//   d(total mass) = input - respired - harvested + deposited.
export function harvestGuild(E, g, c, amount) { const take = Math.min(amount, E.P[g][c] * 0.5); if (!(take > 0)) return 0; E.P[g][c] -= take; E.ledger.harvested += take; return take; }
export function depositDetritus(E, c, amount) { if (!(amount > 0)) return; E.Dt[c] += amount; E.ledger.deposited += amount; }
export function totals(E) {
  let P = 0, A = 0; for (const a of E.P) for (const v of a) P += v; for (const a of E.A) for (const v of a) A += v;
  let D = 0, C = 0, N = 0; for (let c = 0; c < E.Dt.length; c++) { D += E.Dt[c]; C += E.Cr[c]; N += E.Nu[c]; }
  return { P, A, D, C, N, mass: P + A + D + C };
}
export function speciesBiomass(E) { return E.A.map(a => { let s = 0; for (const v of a) s += v; return s; }); }
export function guildBiomass(E) { return E.P.map(a => { let s = 0; for (const v of a) s += v; return s; }); }
