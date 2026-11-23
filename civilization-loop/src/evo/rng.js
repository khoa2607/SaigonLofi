// Keyed (counter-based) random streams for the evolutionary world.
// A draw is a pure function of (world seed, stream, entity id, tick, purpose): there is no hidden state to save, and the result does not depend on the
// order in which entities are processed or on how ticks are batched (docs/evolutionary-world/TECHNICAL_ARCHITECTURE.md §5).
// Simulation code uses only this module (never Math.random); the visual layer uses VISUAL streams or Math.random and never feeds back into the simulation.

export const STREAM = { worldgen: 1, climate: 2, ecology: 3, population: 4, species: 5, behavior: 6, visual: 7, civilization: 8, architecture: 9 };

export function mix32(h) {
  h = (h ^ (h >>> 16)) >>> 0; h = Math.imul(h, 0x85ebca6b) >>> 0; h = (h ^ (h >>> 13)) >>> 0; h = Math.imul(h, 0xc2b2ae35) >>> 0; return (h ^ (h >>> 16)) >>> 0;
}
// uniform in [0, 1)
export function keyed(seed, stream, id = 0, tick = 0, purpose = 0) {
  let h = mix32((seed | 0) ^ Math.imul(stream + 1, 0x27d4eb2f));
  h = mix32(h ^ Math.imul(id | 0, 0x165667b1));
  h = mix32(h ^ Math.imul(tick | 0, 0x9e3779b1));
  h = mix32(h ^ Math.imul(purpose | 0, 0x85ebca77));
  return h / 4294967296;
}
// approximately standard normal (sum of three uniforms, scaled), also keyed
export function keyedNormal(seed, stream, id, tick, purpose = 0) {
  return (keyed(seed, stream, id, tick, purpose * 3 + 1) + keyed(seed, stream, id, tick, purpose * 3 + 2) + keyed(seed, stream, id, tick, purpose * 3 + 3) - 1.5) * 2;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
