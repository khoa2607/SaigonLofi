# Ecosystem specification

Tags: **[LOCKED]** owner decision · **[PROPOSED]** recommendation · **[OPEN]** see `OPEN_DECISIONS.md`. Nothing here is implemented.

## 0. What exists today (audit)

Wildlife in M1-M4 is a **single scalar**: `S.game` (a food gauge refilled toward `S.gameCap`), plus a few decorative deer, buffalo and birds drawn
by `traffic.js`. Forest cover is a per-tile level (`W.tree` 0..3) with logging, wildfire and slow regrowth in `sim.js annual()`. Floods, droughts and
fires exist as probabilistic events with partial causes (forest cover). There are no species, no food web, no populations. Terrain, water distance,
fertility and soil arrays (`W.fert`, `W.soil`, `W.waterDist`, `W.seaDist`) are reusable inputs. The design below replaces the scalar with a real model.

## 1. Spatial model [PROPOSED]

- **Tiles stay the visual and terrain unit** (80x80, as now).
- **Habitat cells** are the ecological unit: 8x8 tiles -> 10x10 = **100 cells**, each with a habitat descriptor computed from its tiles (area fractions of
  land cover, water, elevation band, slope, soil fertility, shade, distance to water and sea, human-made structure fractions). Cells are adjacent on an
  8-neighbour graph with a **permeability** per edge (a river, a cliff or the sea lowers it differently for walkers, fliers and swimmers).
- Aquatic cells (river, lake, delta, shore, open sea) use the same cell grid with an additional depth/salinity descriptor. The sea at the front of the
  map (about a quarter of the area) is a first-class habitat, not scenery.
- Why not per-tile: 6,400 tiles x 40 species would be 256k values updated monthly; 100 cells x 40 species is 4,000 and keeps the model inspectable.
  Per-tile detail is recovered by **downscaling**: a cell's population is distributed over its suitable tiles at render time (hash-seeded), which is
  also how visible representatives get positions. Cell size is an open parameter (`OPEN_DECISIONS` O-1).

## 2. Trophic structure [LOCKED: rich ecosystem]

Per cell the model keeps **pools** and **populations**:

| Layer | State (per cell) | Notes |
|---|---|---|
| Primary producers | biomass `B_k` for each producer guild: grasses, forbs, shrubs, canopy trees, wetland reeds, freshwater algae, kelp/seagrass, phytoplankton | Growth is logistic, driven by light x water x temperature x nutrients; `K` from habitat and soil |
| Herbivores / browsers / grazers / filter feeders | population `N_s` (float) per species | Intake from producer guilds they can eat (a preference vector) |
| Omnivores | same, with preferences over producers *and* animals | Switch to what is abundant (prey switching) |
| Carnivores (including insectivores, piscivores) | same | Prey preference vector; satiation |
| Scavengers | feed on the **carcass pool** `C` | Fed by deaths of all animals |
| Decomposers | act on **detritus pool** `D` (litter, dead wood, carcasses not scavenged) | Return nutrients `Nu` to soil; fungi, bacteria, invertebrates are one guild, not individual species |
| Nutrients | `Nu` per cell (links to existing `W.soil/fert`) | Fertility feedback: floods deposit silt; farming and logging deplete |

**The food web is a matrix**, not a chain. Each consumer species has a preference vector `P[s][prey]` over producer guilds and other species. The
matrix is part of the species record (it evolves slowly: a diet can broaden, an animal can become a scavenger). Predation and herbivory use a
**Holling type-II functional response with prey switching** so that a rare prey is under-eaten and an abundant one is over-eaten, which keeps
populations from collapsing into the textbook oscillation. How a change propagates (examples to test): fewer carnivores -> more herbivores -> more
browsing -> less shrub and sapling cover -> less cover and fewer nesting sites for a ground bird -> a smaller bird population; or fewer scavengers ->
a larger carcass pool -> more detritus -> faster nutrient return and more disease risk.

## 3. Population dynamics (practical model) [PROPOSED]

Monthly tick for each species `s` and each cell `c`:

```
intake      = min(demand_s, sum_prey P[s][prey] * f(prey_density) )          # type-II response, per-capita
energy      = efficiency_s * intake - upkeep_s(size, metabolism, season)      # ~10% trophic transfer, body-size scaling
births      = N * r_max_s * g(energy) * reproductive_season(s, month) * Allee(N)
deaths      = N * (base_mortality_s + starvation(energy) + predation_pressure + disease_s(N/K) + weather_stress)
migration   = diffusion over cell graph, biased up the suitability gradient, scaled by mobility_s and edge permeability
N_next      = N + births - deaths + migration_in - migration_out
```

- **Carrying capacity is emergent** (resources, not a constant): `K_s(c)` is whatever the producers and prey support; it is reported for display.
- **Competition** is resource competition (shared prey/producers with overlapping preference vectors) plus interference (territorial species reduce
  each other's effective habitat), not a separate rule.
- **Disease** is density dependent and species-specific (a cheap SIR-lite: infected fraction grows with `N/K`, recovers, kills a fraction, rarely
  spills to similar species). It is the "plague" of M1-M4 generalized; it stops being a human-only event.
- **Demographic stochasticity** applies only below a threshold (`N < ~30` individuals-equivalent): a deterministic keyed draw (see
  `TECHNICAL_ARCHITECTURE` §5) decides small-population fluctuations. This is what makes extinction possible and keeps large populations smooth.
- **Individuals-equivalent**: `N` is a float count of individuals so tiny populations are expressible; sub-1 values are rounded to extinction per cell.
- **Migration** has three drivers: dispersal of young (always), seasonal movement (some species follow green-up, water or winter shelter),
  and flight from poor habitat. Fliers cross cliffs, swimmers cross rivers; the sea is permeable only to aquatic and flying species.
- **Cost**: 100 cells x about 40 active species x a few dozen flops = well under 1 ms per monthly tick in JavaScript, in typed arrays
  (struct-of-arrays: `pop[sp*cells+c]`). The existing economy tick of M4 costs 0.1-0.2 ms, so the budget is comfortable.

Separation of concerns: the **population simulation owns truth**; the **visual agent layer** (§7) only samples it.

## 4. Biomes and vegetation succession [LOCKED: dynamic biomes]

Biomes are **derived, not painted**: each tile and cell is classified every year from `(moisture, temperature band, elevation, soil, vegetation
biomass, salinity, disturbance age)` into forest, shrubland, grassland, wetland, riparian, alpine/rock, river delta, shore, shallows, open water.
The existing tile arrays (`W.tree`, `W.farmed`, `W.burnt`, `W.flood`, `W.clearedYear`) become inputs/outputs of this classification.

**Succession**: bare/disturbed ground -> pioneer forbs and grasses -> shrubs -> young forest -> mature forest, each step with a minimum duration and a
seed source requirement (a forest only advances where a seed source is within reach, as M1 regrowth already assumes). Disturbance (fire, flood,
grazing pressure, abandonment of fields or buildings, mining) resets or shifts a patch. Grazing pressure can hold a grassland open; removal of
herbivores lets it close into scrub (a testable feedback). Wetlands form where drainage is poor and floods linger; they dry or silt in time.

**Habitat quality** for a species in a cell is a function of its needs: cover, forage, water access, nesting or den sites, temperature band,
salinity, and the presence of structures (ruins can be dens, bridges can shelter bats, quays can attract sea birds). This is the coupling that lets
civilization and abandoned infrastructure change the ecosystem in both directions.

## 5. Climate, seasons and events [LOCKED: causes, no spam]

- **State**: a seasonal cycle (spring, summer, autumn, winter), a slow multi-decade **oscillation** (wet and dry phases, warm and cool phases), and
  per-cell **weather states** (rain, dry, storm, snow cover on high ground).
- **Rain and snow** follow the oscillation and the season; snowpack on the range feeds the river (spring melt raises river level).
- **Drought**: a run of low-rain months in a dry phase; effects: producer growth falls, ponds shrink, herbivores concentrate at water, fire risk rises.
- **Flood**: high river level (snowmelt + rain) overtopping banks; deposits silt (fertility up), floods low-lying nests, destroys weak structures.
  Existing `flood()` and `W.flood` memory are the seed of this.
- **Wildfire**: ignition (lightning rate, rare structure fires) x fuel (dry litter and shrub biomass) x dryness x wind; spreads cell to cell through
  fuel; creates a succession reset and a nutrient pulse; some species and plants benefit. Existing `wildfire()` becomes a fuel-driven spread.
- **Storms** (sea storms raise surge and wreck weak coastal structures and nests), **cold snaps** (winter mortality), **heat waves** (aquatic stress).
- **Volcanic or geological events: not included** (no justification in the fixed geography) [PROPOSED].
- **Rule**: every event type has a stated cause variable and a stated list of consequences; the event log records the cause ("a dry phase, low
  river level, dry shrub fuel"). Tests assert causality (e.g. no fire in a cell with fuel below a threshold).

## 6. Ecological recovery and the always-active world [LOCKED]

After a civilization collapses: structures decay (Technology spec §5), vegetation reclaims (succession above, accelerated on abandoned fields by
seed rain), wildlife re-enters from neighbouring cells, and **species that benefited** from the civilization (commensals, scavengers, open-ground
species) decline while forest species return. Ruins are habitat. Nothing waits: the ecosystem tick never depends on a civilization existing, so
"waiting for the next civilization" is simply the world continuing to be a world. There is **no artificial empty-world state**; the M4 "gap" is
retired as a concept.

## 7. Visual agents [PROPOSED]

- Each animal species has a **representative count** per cell: `rep = clamp(round(a * log2(1 + N) ), 0, cap_s)` with a per-species cap, so a thousand
  rabbits are readable as a few dozen and a single remaining predator is exactly one animal. `a` scales with the camera level of detail.
- Representatives are chosen deterministically from `(world seed, species, cell, tile hash, year)` so a refresh restores the same animals in the
  same neighbourhoods; positions evolve visually (wander, graze, flee, follow trails) and **never feed back** into the simulation.
- Behaviours come from species traits and state: grazing, drinking, resting, hunting (visible chase or ambush), fleeing, nesting, migrating in a
  line, schooling, flocking. Time-of-day and season modulate (diurnal/nocturnal/crepuscular, hibernation).
- Camera LOD: zoomed out -> herds as clusters and specks; medium -> individuals with simple gaits; close -> richer animation and small behaviours.
- Death and predation are shown gently (an animal lies down and fades, a carcass marker draws scavengers), consistent with the tone rule.

## 8. Founder ecosystem [PROPOSED]

A new world is **warm-started** like Holdfast: the ecosystem is run for a fixed number of silent years before the first frame so that populations are
near an attractor and the opening view is alive. The founder set is about **14-18 Earth-inspired species** in a believable web, for example: three
grass/forb/shrub/tree producer guilds; two aquatic producer guilds; a grazing ungulate, a browsing ungulate, a small burrowing herbivore, a ground
bird, a canopy fruit-eater bird; an omnivorous primate-like or bear-like mammal, an omnivorous bird; a small carnivore, a larger pack carnivore, a
raptor; a freshwater fish, a river amphibian, a reptile; an insect pollinator guild, a decomposer guild; a marine fish and a shore invertebrate. Exact
set and the seed variation are `OPEN_DECISIONS` O-4. The set varies per world seed (which species, trait values, abundances) so that two worlds
differ from minute one.

## 9. Parameters, data, tests

- **Persisted ecology state** (see `TECHNICAL_ARCHITECTURE` §7): per-cell producer biomass, detritus, carcass, nutrients, per-species populations,
  per-species per-cell disease state, climate oscillation phase, weather state, succession timers.
- **Deterministic tests (Node, headless, no renderer):** (1) a founder ecosystem stays within sane bounds for 500 years (no negative or NaN,
  no total collapse of all herbivores); (2) removing carnivores raises herbivore numbers then lowers shrub biomass; (3) a drought lowers
  populations and fire risk behaves causally; (4) abandoned fields succeed from grass to forest within the configured time; (5) a species with no
  habitat in the cell cannot live there; (6) a single remaining pair can go extinct and a large population cannot; (7) the same seed gives the same
  history regardless of tick batching; (8) per-tick cost budget.
- **Browser checks:** wildlife is visible at default zoom in every season, herds follow green-up and water, a fire produces a visible burn scar that
  greens over, an overview of the whole valley shows more than one biome.
