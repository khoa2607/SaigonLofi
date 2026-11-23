// Climate and seasons (E1). Everything here has simulation consequences: temperature gates plant growth and animal activity, rain and snowmelt fill soil moisture,
// and a slow wet/dry oscillation produces droughts and wet years without any scripted disaster. Per-month weather noise is keyed (order independent).
import { keyed, STREAM, clamp } from './rng.js';
import { monthOf } from './clock.js';

export function createClimate(H, seed) {
  const n = H.NC;
  return { M: new Float64Array(n).fill(0.6), Snow: new Float64Array(n), T: new Float64Array(n), Rain: new Float64Array(n), osc: 0, tSea: 0 };
}
// the slow oscillation: wet and dry phases of years to decades (two incommensurate cycles)
export function oscillation(seed, t) {
  const p1 = keyed(seed, STREAM.climate, 0, 0, 11) * 6.283, p2 = keyed(seed, STREAM.climate, 0, 0, 12) * 6.283;
  return 0.40 * Math.sin(6.283 * t / (12 * 23) + p1) + 0.22 * Math.sin(6.283 * t / (12 * 7.3) + p2);
}
export function seasonalTemp(m) { return 11 + 12 * Math.sin(6.283 * (m - 1) / 12); }   // sea-level air temperature (deg C): hottest mid-summer, coldest mid-winter
export function stepClimate(clim, H, seed, t, rainMul = 1) {
  const C = H.C, m = monthOf(t), osc = oscillation(seed, t); clim.osc = osc;
  const Tb = seasonalTemp(m), seasonRain = 1 + 0.30 * Math.sin(6.283 * (m + 1.5) / 12), gnoise = 0.55 + 0.9 * keyed(seed, STREAM.climate, 0, t, 1);
  for (let c = 0; c < H.NC; c++) {
    const lapse = -0.26 * C.meanH[c], damp = 1 - 0.35 * C.seaFrac[c];
    const T = 11 + (Tb - 11) * damp + lapse + (keyed(seed, STREAM.climate, c + 1, t, 3) - 0.5) * 2.2; clim.T[c] = T;
    const rain = rainMul * Math.max(0, seasonRain * (1 + osc) * gnoise * (0.78 + 0.44 * keyed(seed, STREAM.climate, c + 1, t, 2)) * C.rainF[c]); clim.Rain[c] = rain;
    let M = clim.M[c], S = clim.Snow[c];
    if (T < 0.5) S += rain * 0.55; else M += rain * 0.30 * (1 - M);                 // rain feeds the soil; below freezing precipitation lies as snow
    if (T > 1 && S > 0) { const melt = Math.min(S, 0.18 * S + 0.05); S -= melt; M += melt * 0.55 * (1 - M); }
    M -= (0.05 + 0.19 * Math.max(0, T) / 20) * M;                                      // drainage and evaporation (stronger when hot)
    if (C.freshFrac[c] > 0.12 || C.seaFrac[c] > 0.5) M = Math.max(M, 0.92);           // water bodies keep their surroundings wet
    else if (C.nWet[c] > 14) M = Math.max(M, 0.55);                                      // wetland soils stay damp
    clim.M[c] = clamp(M, 0, 1); clim.Snow[c] = Math.min(S, 3);
  }
}
// Gates used by the ecology (all in 0..1)
export const growthTemp = (T, cold) => clamp((T - 1 * cold) / 12, 0, 1);                    // growth is slow when cold; trees and algae need warmer weather
export const growthMoist = M => clamp((M - 0.12) / 0.55, 0, 1);
export const lightFactor = m => 0.65 + 0.35 * Math.sin(6.283 * (m - 1) / 12);              // day length: longest in mid-summer
