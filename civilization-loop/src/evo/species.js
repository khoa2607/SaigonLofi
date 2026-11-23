// Producer guilds and the founder wildlife of the evolutionary world (E1). These are DATA: every number is a per-month rate or a biomass in abstract mass units.
// The food web is the `diet` matrix (who eats which producer guild, which species, carcasses or detritus); it is a web, not a chain.
// Founder traits are varied slightly per world seed (see `founders`), so two worlds differ from the first month.
import { keyed, STREAM } from './rng.js';

// Habitat components of a cell (used by `aff`, the habitat affinity of a species).
export const HAB = ['grass', 'shrub', 'forest', 'wetland', 'fresh', 'rock', 'shore', 'sea'];
export const HI = Object.fromEntries(HAB.map((k, i) => [k, i]));

// Producer guilds: r = gross growth per month, K = biomass capacity per fully suitable tile, lit = how much the winter light/cold stops growth, sen = senescence/litter fraction per month.
export const GUILDS = [
  { id: 'grass',    name: 'Grasses and forbs',   r: 0.75, K: 520,  sen: 0.05, cold: 1.0, deep: 0 },
  { id: 'shrub',    name: 'Shrubs and brush',    r: 0.30, K: 900,  sen: 0.02, cold: 0.8, deep: 0 },
  { id: 'tree',     name: 'Trees',               r: 0.07, K: 4200, sen: 0.006, cold: 0.6, deep: 0 },
  { id: 'reed',     name: 'Reeds and wet plants', r: 0.55, K: 1100, sen: 0.05, cold: 1.0, deep: 0 },
  { id: 'algae',    name: 'Freshwater algae',    r: 1.10, K: 170,  sen: 0.12, cold: 0.5, deep: 1 },
  { id: 'seagrass', name: 'Seagrass and kelp',   r: 0.45, K: 420,  sen: 0.04, cold: 0.4, deep: 1 },
  { id: 'phyto',    name: 'Sea plankton',        r: 1.30, K: 120,  sen: 0.15, cold: 0.5, deep: 1 },
];
export const GI = Object.fromEntries(GUILDS.map((g, i) => [g.id, i]));
export const NG = GUILDS.length;

// mode: how the species crosses the land ('walk' over land, 'fly' anywhere, 'fresh' only river/lake cells, 'sea' only sea cells, 'amphi' land and water edges)
// diet keys: producer guild ids, species ids, 'carcass', 'detritus'. q = intake demand per unit biomass per month, e = assimilation, f = fraction to detritus,
// resp = maintenance loss per month, mu = base mortality per month, kappa = crowding (interference) strength, half = prey/plant density at half saturation (fraction of a cell's capacity scale).
// m = mass of one individual (used only to show representative animals), rep = visual representative cap and scale, act = daily activity pattern.
const S = (o) => o;
export const FOUNDERS = [
  S({ id: 'grazer',   name: 'Plains grazer',     role: 'herbivore', mode: 'walk', m: 250,  diet: { grass: 1, reed: 0.15 },                                 aff: { grass: 1, shrub: 0.3, wetland: 0.25, shore: 0.1 },                     Topt: 14, Tw: 13, q: 0.55, e: 0.22, f: 0.30, resp: 0.030, mu: 0.010, kappa: 0.5, half: 0.30, mob: 0.10, act: 'diurnal',     rep: { cap: 16, a: 1.7 }, fam: 'quad',  col: [0xa8784a, 0xe8d8b0], size: 15 }),
  S({ id: 'browser',  name: 'Woodland browser',  role: 'herbivore', mode: 'walk', m: 160,  diet: { shrub: 1, tree: 0.45, grass: 0.1 },                      aff: { shrub: 1, forest: 0.8, grass: 0.25 },                                  Topt: 12, Tw: 12, q: 0.50, e: 0.22, f: 0.30, resp: 0.030, mu: 0.010, kappa: 0.5, half: 0.30, mob: 0.09, act: 'crepuscular', rep: { cap: 12, a: 1.6 }, fam: 'quad',  col: [0x6a5a3e, 0xc8b890], size: 14, horns: 1 }),
  S({ id: 'burrower', dorm: 0.7, name: 'Burrowing gnawer',  role: 'herbivore', mode: 'walk', m: 0.6,  diet: { grass: 0.8, shrub: 0.25 },                               aff: { grass: 1, shrub: 0.5, forest: 0.2 },                                   Topt: 13, Tw: 12, q: 1.10, e: 0.28, f: 0.30, resp: 0.060, mu: 0.030, kappa: 0.8, half: 0.25, mob: 0.05, act: 'crepuscular', rep: { cap: 20, a: 1.4 }, fam: 'small', col: [0x9a8060, 0xd8c8a0], size: 7 }),
  S({ id: 'insects', dorm: 0.7,  name: 'Meadow insects',    role: 'herbivore', mode: 'fly',  m: 0.002, diet: { grass: 0.5, shrub: 0.4, reed: 0.4, tree: 0.15 },        aff: { grass: 1, shrub: 1, forest: 0.6, wetland: 1.2, shore: 0.3 },           Topt: 18, Tw: 9,  q: 2.00, e: 0.30, f: 0.30, resp: 0.150, mu: 0.080, kappa: 1.0, half: 0.20, mob: 0.12, act: 'diurnal',     rep: { cap: 20, a: 0.7 }, fam: 'insect', col: [0xe8c840, 0x3a3a2a], size: 4 }),
  S({ id: 'litter', dorm: 0.7,   name: 'Litter fauna',      role: 'detritivore', mode: 'walk', m: 0.01, diet: { detritus: 1 },                                         aff: { grass: 0.8, shrub: 1, forest: 1, wetland: 0.8, shore: 0.4 },           Topt: 12, Tw: 12, q: 0.60, e: 0.25, f: 0.25, resp: 0.080, mu: 0.040, kappa: 2.0, half: 0.25, mob: 0.03, act: 'nocturnal',   rep: { cap: 0, a: 0 },    fam: 'none',  col: [0x5a4a3a, 0x3a2a1a], size: 3 }),
  S({ id: 'groundbird', name: 'Ground bird',     role: 'omnivore',  mode: 'walk', m: 1.2,  diet: { insects: 1, grass: 0.35, shrub: 0.2 },                   aff: { grass: 1, shrub: 0.8, forest: 0.3, wetland: 0.3 },                     Topt: 14, Tw: 12, q: 0.60, e: 0.25, f: 0.30, resp: 0.040, mu: 0.016, kappa: 0.6, half: 0.25, mob: 0.07, act: 'diurnal',     rep: { cap: 14, a: 1.5 }, fam: 'bird',  col: [0x8a5a3a, 0xe8d8b8], size: 9 }),
  S({ id: 'fruitbird', name: 'Canopy bird',      role: 'omnivore',  mode: 'fly',  m: 0.4,  diet: { tree: 0.7, shrub: 0.5, insects: 0.3 },                   aff: { forest: 1, shrub: 0.6, wetland: 0.2 },                                 Topt: 14, Tw: 12, q: 0.50, e: 0.26, f: 0.30, resp: 0.050, mu: 0.020, kappa: 0.9, half: 0.25, mob: 0.14, act: 'diurnal',     rep: { cap: 14, a: 1.5 }, fam: 'bird',  col: [0x3a8aa8, 0xe8f0f0], size: 8, fly: 1 }),
  S({ id: 'forager',  name: 'Forest forager',    role: 'omnivore',  mode: 'walk', m: 80,   diet: { shrub: 0.5, tree: 0.3, insects: 0.3, burrower: 0.5, groundbird: 0.2, carcass: 0.45 }, aff: { forest: 1, shrub: 0.8, grass: 0.4, wetland: 0.3 },        Topt: 12, Tw: 13, q: 0.28, e: 0.22, f: 0.30, resp: 0.020, mu: 0.008, kappa: 0.5, half: 0.30, mob: 0.08, act: 'crepuscular', rep: { cap: 8, a: 1.3 },  fam: 'quad',  col: [0x5a3a2a, 0xa88868], size: 13, bulk: 1 }),
  S({ id: 'fox',      name: 'Small hunter',      role: 'carnivore', mode: 'walk', m: 6,    diet: { burrower: 1, groundbird: 0.25, insects: 0.3, frog: 0.3 }, aff: { grass: 0.8, shrub: 1, forest: 0.5, wetland: 0.6 },                    Topt: 12, Tw: 13, q: 0.20, e: 0.26, f: 0.25, resp: 0.020, mu: 0.012, kappa: 0.6, half: 0.30, mob: 0.07, act: 'crepuscular', rep: { cap: 8, a: 1.3 },  fam: 'quad',  col: [0xc86a2a, 0xf0e8d8], size: 10, tail: 1 }),
  S({ id: 'wolf',     name: 'Pack hunter',       role: 'carnivore', mode: 'walk', m: 40,   diet: { grazer: 1, browser: 0.8, burrower: 0.15 },               aff: { grass: 1, forest: 0.7, shrub: 0.5, rock: 0.2 },                        Topt: 8,  Tw: 14, q: 0.15, e: 0.25, f: 0.25, resp: 0.015, mu: 0.008, kappa: 0.5, half: 0.35, mob: 0.10, act: 'crepuscular', rep: { cap: 6, a: 1.2 },  fam: 'quad',  col: [0x7a7a80, 0xd0d0d4], size: 14, tail: 1 }),
  S({ id: 'raptor',   name: 'Soaring raptor',    role: 'carnivore', mode: 'fly',  m: 2,    diet: { burrower: 1, groundbird: 0.3, frog: 0.3, fish: 0.25, carcass: 0.15 }, aff: { grass: 1, forest: 0.6, wetland: 0.6, shore: 0.4, fresh: 0.3, rock: 0.4 }, Topt: 12, Tw: 14, q: 0.16, e: 0.30, f: 0.25, resp: 0.016, mu: 0.010, kappa: 0.5, half: 0.30, mob: 0.16, act: 'diurnal',     rep: { cap: 5, a: 1.2 },  fam: 'bird',  col: [0x4a3a2a, 0xe8e0d0], size: 11, fly: 1, wide: 1 }),
  S({ id: 'fish',     name: 'River fish',        role: 'herbivore', mode: 'fresh', m: 1,   diet: { algae: 1, insects: 0.3 },                                aff: { fresh: 1, wetland: 0.5 },                                              Topt: 13, Tw: 11, q: 0.65, e: 0.24, f: 0.30, resp: 0.040, mu: 0.016, kappa: 0.6, half: 0.25, mob: 0.12, act: 'diurnal',     rep: { cap: 12, a: 1.5 }, fam: 'fish',  col: [0x6a9ab0, 0xe8f0f4], size: 8 }),
  S({ id: 'pike',     name: 'River hunter fish', role: 'carnivore', mode: 'fresh', m: 5,   diet: { fish: 1, frog: 0.3, insects: 0.15 },                               aff: { fresh: 1, wetland: 0.4 },                                              Topt: 12, Tw: 11, q: 0.25, e: 0.30, f: 0.25, resp: 0.016, mu: 0.008, kappa: 0.5, half: 0.30, mob: 0.10, act: 'crepuscular', rep: { cap: 5, a: 1.1 },  fam: 'fish',  col: [0x4a6a4a, 0xc8d8b0], size: 12, long: 1 }),
  S({ id: 'frog', dorm: 0.7,     name: 'Marsh amphibian',   role: 'carnivore', mode: 'amphi', m: 0.05, diet: { insects: 1, algae: 0.2 },                               aff: { wetland: 1, fresh: 0.6, shrub: 0.1, forest: 0.15 },                    Topt: 15, Tw: 10, q: 0.70, e: 0.28, f: 0.25, resp: 0.060, mu: 0.030, kappa: 0.8, half: 0.25, mob: 0.04, act: 'nocturnal',   rep: { cap: 12, a: 1.3 }, fam: 'amphi', col: [0x5a9a3a, 0xd8e8a0], size: 6 }),
  S({ id: 'heron',    name: 'Wading bird',       role: 'carnivore', mode: 'fly',  m: 3,    diet: { fish: 0.8, frog: 1, insects: 0.3, crab: 0.7 },                 aff: { wetland: 1, fresh: 0.5, shore: 0.6 },                                  Topt: 13, Tw: 12, q: 0.20, e: 0.26, f: 0.25, resp: 0.025, mu: 0.012, kappa: 0.5, half: 0.30, mob: 0.12, act: 'diurnal',     rep: { cap: 6, a: 1.2 },  fam: 'bird',  col: [0x8a98a8, 0xf0f0f0], size: 12, fly: 1, leggy: 1 }),
  S({ id: 'vulture',  name: 'Carrion bird',      role: 'scavenger', mode: 'fly',  m: 6,    diet: { carcass: 1 },                                            aff: { grass: 0.7, forest: 0.5, rock: 0.5, shore: 0.5, wetland: 0.4, shrub: 0.5 }, Topt: 14, Tw: 15, q: 0.20, e: 0.24, f: 0.25, resp: 0.020, mu: 0.012, kappa: 0.5, half: 0.20, mob: 0.20, act: 'diurnal',     rep: { cap: 6, a: 1.2 },  fam: 'bird',  col: [0x2a2a2e, 0xb8a090], size: 12, fly: 1, wide: 1 }),
  S({ id: 'sfish',    name: 'Shoal fish',        role: 'herbivore', mode: 'sea',  m: 1,    diet: { phyto: 1, seagrass: 0.4 },                               aff: { sea: 1, shore: 0.5 },                                                  Topt: 14, Tw: 12, q: 0.60, e: 0.24, f: 0.30, resp: 0.040, mu: 0.016, kappa: 0.6, half: 0.25, mob: 0.14, act: 'diurnal',     rep: { cap: 16, a: 1.6 }, fam: 'fish',  col: [0x5a8ac8, 0xe0ecf8], size: 8 }),
  S({ id: 'shark',    name: 'Sea hunter',        role: 'carnivore', mode: 'sea',  m: 25,   diet: { sfish: 1 },                                              aff: { sea: 1 },                                                              Topt: 14, Tw: 12, q: 0.16, e: 0.26, f: 0.25, resp: 0.018, mu: 0.010, kappa: 0.5, half: 0.30, mob: 0.12, act: 'crepuscular', rep: { cap: 4, a: 1.0 },  fam: 'fish',  col: [0x4a5a6a, 0xd0d8e0], size: 15, long: 1, fin: 1 }),
  S({ id: 'crab', dorm: 0.7,     name: 'Shore invertebrate', role: 'detritivore', mode: 'walk', m: 0.05, diet: { seagrass: 0.5, detritus: 0.6, carcass: 0.2 },        aff: { shore: 1, sea: 0.15, wetland: 0.4 },                                   Topt: 14, Tw: 11, q: 0.80, e: 0.26, f: 0.28, resp: 0.050, mu: 0.025, kappa: 0.8, half: 0.25, mob: 0.04, act: 'nocturnal',   rep: { cap: 10, a: 1.2 }, fam: 'crab',  col: [0xc86a4a, 0xf0d8c0], size: 6 }),
  S({ id: 'gull',     name: 'Sea bird',          role: 'carnivore', mode: 'fly',  m: 1.5,  diet: { sfish: 0.6, crab: 1, carcass: 0.2 },                     aff: { shore: 1, sea: 0.6, wetland: 0.2 },                                    Topt: 12, Tw: 13, q: 0.30, e: 0.26, f: 0.27, resp: 0.030, mu: 0.014, kappa: 0.5, half: 0.28, mob: 0.16, act: 'diurnal',     rep: { cap: 10, a: 1.3 }, fam: 'bird',  col: [0xe8eaf0, 0x5a6a80], size: 9, fly: 1, wide: 1 }),
];
export const NS = FOUNDERS.length;
export const SI = Object.fromEntries(FOUNDERS.map((s, i) => [s.id, i]));

// Founder traits for one world: the same definitions with small seed-dependent variation of rates and tolerances (keyed, order-independent).
export function founders(seed) {
  return FOUNDERS.map((sp, i) => {
    const v = (purpose, amp) => 1 + (keyed(seed, STREAM.species, i + 1, 0, purpose) - 0.5) * 2 * amp;
    return { ...sp, idx: i, q: sp.q * v(1, 0.10), e: sp.e * v(2, 0.06), mu: sp.mu * v(3, 0.15), Topt: sp.Topt + (keyed(seed, STREAM.species, i + 1, 0, 4) - 0.5) * 4, Tw: sp.Tw * v(5, 0.12), mob: sp.mob * v(6, 0.2) };
  });
}
// Diet matrix: resolved to numeric item indices. Items 0..NG-1 are producer guilds, NG..NG+NS-1 species, then carcass and detritus.
export const ITEM_CARCASS = NG + NS, ITEM_DETRITUS = NG + NS + 1, NITEM = NG + NS + 2;
export function resolveDiet(sp) {
  const out = [];
  for (const k of Object.keys(sp.diet)) { const idx = k in GI ? GI[k] : k in SI ? NG + SI[k] : k === 'carcass' ? ITEM_CARCASS : k === 'detritus' ? ITEM_DETRITUS : -1; if (idx < 0) throw new Error(`unknown diet item ${k} of ${sp.id}`); out.push([idx, sp.diet[k]]); }
  return out;
}
