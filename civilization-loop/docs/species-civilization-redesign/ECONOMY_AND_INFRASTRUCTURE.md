# Economy and infrastructure [PROPOSED, generalizing verified M1–M4 mechanics]

## 1. What M1–M4 does (verified in `src/sim.js`, `src/eras.js`, `src/buildings.js`)

- Resources `food/wood/stone` with storage caps; capacities from storage buildings.
- Housing: people fill dwellings nearest the centre first; vacancy abandons buildings; `sat.house/water/food/cold`.
- `allocate()` splits the workforce into `farm, gather, wood, stone, build, maint, idle, salvage`.
- Era tables: `FARM_MUL`, `TRADE`, `IMPORT` (per rail tile, station, highway tile, airport tile, port, dock), `BUILDERS`, `LOG_CAP`, `QUARRY_CAP`, `HEAT_WOOD`, `FACTORY_OUT`.
- Construction is paid progressively; stalled projects cancel; old buildings are salvaged for `ruinWood/ruinStone`.
- Pollution, strain, stability scalar; disasters (drought, flood, wildfire, plague).
- Infrastructure arrays on the terrain: `road` (levels 1–7), `rail` (ground/elevated), `hwy`, `bridge`, `apt`, `dock`, with `S.infra` counts feeding import capacity.
The structure is a **simple stock-and-allocation economy driven by a population scalar**. It is robust and tuned (tests, balance passes), which is why it should be generalized, not replaced.

## 2. Generalized resource model

- **Resource kinds are data**, declared by (a) the world's ecology/terrain (what exists where) and (b) the species' diet/material recipes. A kind has: where it is produced, regeneration rule, storage rule, decay rate, transport weight/medium.
- **Sources** map to E1 guilds and terrain: forage ← grass/shrub biomass; timber/fibre ← tree/reed; game/fish ← consumer species; stone/clay/ore ← terrain tiles (legacy `stone`, `quarried`, `mined`); water ← `waterDist`/rivers; nutrients ← `Nu`.
- **Harvest is a sink on the ecology** (never an overwrite): requests are met from guild biomass in the cell/tile; ecology regrows and food webs respond (over-hunting shifts wolves, over-logging changes habitats). This makes ecological consequences automatic.
- **Sinks**: consumption by cohorts (diet vector), construction, maintenance, heating/cooling (per physiology), crafting, trade.
- Population needs come from the species' physiology (thermal budget, water, diet), not hard-coded `sat.cold`.

## 3. Production

- **Recipes** replace era-indexed factory tables: `Recipe { inputs, outputs, labour (worker-months by capability), tool/structure requirement, unlocked-by advance }`.
- Labour is expressed as **capability-weighted worker-months** (a species with strong diggers has high excavation labour per head and low weaving labour).
- Production structures are structure *functions* (`work(craft)`, `food-prep`, `store`) whose geometry the architecture system decides.
- The M1–M4 era tables become the **Human profile's recipe set** (so parity is testable): e.g. `FACTORY_OUT[era]` becomes a recipe's output at a given plateau.

## 4. Transport and infrastructure per medium

A **path network** is a graph with edge cost and capacity per *medium*:

| Medium | Examples | Edge types |
|---|---|---|
| Ground walk | paths, roads, ramps | legacy `road` arrays (levels), surfaces |
| Climb | vines, rope ladders, trunk steps | tile → canopy band edges |
| Flight | glide lanes, perches/launch ramps, wind beacons | aerial corridors with capacity and wind cost |
| Swim | channels, currents, locks | water-bed/column edges |
| Subsurface | tunnels, shafts, rails/haulers | `sub` layer edges |
| Rope/cable/bridge | spans over gaps | edges with load limits |

Each species has a locomotion cost per medium; the planner builds the network that minimizes weighted travel between functional areas given materials/advances.
Capacity of the network sets **import/logistics capacity** (the generalization of `IMPORT.rail/hwy/apt`): cargo per month that can be moved given species carry capacity and network edges.

- Legacy road/rail/air/ship rendering remains for the Human profile only.
- Visible **infrastructure lifecycle** (build, wear, repair, abandonment, ruin) uses the existing `wear`/`roadGen`-style memory.

## 5. Trade and external supply

M1–M4 allows imports from era 2 onward without infrastructure up to `TRADE[era]` plus infrastructure-based capacity. Generalize as **inter-settlement and off-map exchange capacity** from network capacity and species carry capacity; no unexplained imports before the species can organize carrying.
(There is no other civilization on the map in the first slices; "trade" is off-map supply abstracted as in legacy.)

## 6. Storage and seasonality

Storage structures buffer seasonal production using E0 climate seasons (a verified legacy convention too). Species differences: hibernators reduce consumption seasonally; migrants leave and return (population cohort changes visible); ectotherms need warmth sources instead of fuel.

## 7. Settlement lifecycle

Founding → growth → stratification of functional areas → specialization → decline/maintenance failure → abandonment → ruin → regrowth → rediscovery. Reuses legacy ruin memory and vegetation reclaim; ecology fills the land (E1 succession) consistent with the world-memory arrays.

## 8. Stability / cohesion

Replace the single `stability` scalar by a few measured variables (cohesion, surplus, security, knowledge retention, health) with species-specific coupling; collapse predicates use them. Tests compare Human-profile outcomes to M1–M4 baselines (not necessarily bit-identical: see parity policy in `MIGRATION_AND_PRESERVATION_PLAN.md`).

## 9. Determinism and tests

- Core economy in Node, keyed RNG, tick = month. Tests: resource conservation (inputs − sinks = Δstock) per kind; harvest/regrowth coupling; labour model; recipe unlocks; path capacity bounds; and the Human-profile parity suite.

## 10. Unknowns

- How much of the legacy `allocate()` logic is worth keeping verbatim versus re-expressing (**[UNKNOWN]**, resolved in the extraction milestone by reading `allocate`/`economy` against golden traces).
- Exact tuning ranges for non-human recipes — to be established by deterministic experiments in the vertical slice.
