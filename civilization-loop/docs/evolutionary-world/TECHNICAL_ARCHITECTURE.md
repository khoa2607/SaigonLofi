# Technical architecture (evolutionary world)

Tags: **[LOCKED]** owner decision · **[PROPOSED]** recommendation · **[OPEN]** see `OPEN_DECISIONS.md`. Nothing here is implemented. This file does not
replace `docs/TECHNICAL_ARCHITECTURE.md` (M1-M4); it describes the target for the new engine and how it relates to the existing code.

## 1. Existing code, in numbers (audit, 2026-11-22)

`src/` is 4,621 lines of plain ES modules (no dependencies, no build step, Canvas 2D). Largest: `sim.js` 875, `render.js` 641, `art-bld.js` 557, `art.js` 331,
`traffic.js` 247, `main.js` 231, `people.js` 202, `plan.js` 186, `gfx.js` 180, `holo.js` 134, `world.js` 131, `art-veh.js` 88, `store.js` 82, `life.js` 65,
`buildings.js` 52, `eras.js` 37, `rng.js` 18. Era coupling (occurrences of "era"): `sim.js` 230, `render.js` 89, `people.js` 53, `main.js` 49, `traffic.js` 39,
`art.js` 35, `art-bld.js` 22, `life.js` 17, `buildings.js` 13. Seeded randomness: `S.R` (stateful stream, 9 call sites in `sim.js`), pure hashes `hash2` (52 uses),
`Math.random` only in visual code (12 uses). Tests: 81 simulation checks and 71 browser checks pass (verified in this phase). The simulation core is DOM-free
(runs in Node), the renderer reads the state and never mutates it (R-30 layering), and saves are IndexedDB schema 4.

## 2. Target architecture: subsystems [PROPOSED]

The 16 suggested logical subsystems, mapped to existing code and grouped into four **layers** that keep the proven two-layer rule (simulation decides,
visual layer shows) and add a third (history/observer):

| # | Subsystem | Owns (state) | Inputs | Outputs | Rate | Persisted | Determinism | Perf notes | Existing code |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **World & terrain** | base geography, tile arrays, modification layers | seed | tile queries, terrain change events | on change | yes (arrays) | seeded gen, pure hashes | typed arrays | `world.js` (keep, extend) |
| 2 | **Environment & climate** | oscillation phase, weather state, snow/river level, season | seed, month | per-cell weather, event causes | monthly (+ per-frame cosmetics) | small | keyed | trivial | `sim.js events/flood/wildfire` (refactor) |
| 3 | **World ecology** | producer biomass, detritus, carcass, nutrients, biome classes, succession | climate, terrain, structures, populations | habitat quality, vegetation tiles | monthly; biome yearly | yes (typed arrays) | deterministic float math | 100 cells x ~8 pools | new; reads `W.tree/fert/soil` |
| 4 | **Population simulation** | `pop[species][cell]`, disease, migration flow | ecology, species traits | births/deaths/flows, population series | monthly | yes | keyed small-pop draws | struct-of-arrays, <1 ms | new |
| 5 | **Species registry** | species records, phylogeny | evolution engine, population | queries, encyclopedia data | on change | yes (separate store) | ids from keyed hash | small | new |
| 6 | **Evolution engine** | trait means, innovation state, speciation clocks | populations, ecology (for selection) | trait updates, new/extinct species | yearly (spread over frames) | with species | keyed draws per `(species, year)` | few evals per species | new |
| 7 | **Intelligence & culture** | capability vectors, culture items, organization `O` | species traits, population, ecology | behaviours, civilization-readiness | yearly (+ seasonal for culture) | yes | keyed | cheap | new |
| 8 | **Civilization engine** | civilization records, settlements, resource flows, social state | species, culture, ecology, structures | growth, decisions, collapse | monthly (flows), yearly (decisions) | yes | keyed | replaces economy | `sim.js economy/allocate/construct` (refactor) |
| 9 | **Settlement planner** | plan parameters, graphs, growth order | terrain, civilization, DNA | site/graph/zone queries | on decision | parameters stored | pure from params | derived data not saved | `plan.js` (refactor to generators) |
| 10 | **Technology engine** | capability vector, discovered processes | resources, culture, surplus | capacities (span, height, yield) | yearly | yes | keyed | tiny | `eras.js` replaced |
| 11 | **Architecture engine** | architectural DNA, generators, sprite cache | DNA, function, site | geometry/sprites | on build (cached) | DNA stored, sprites not | pure from `(DNA, seed, site)` | cache by genome hash | `art-bld.js` (legacy family + new generators) |
| 12 | **Infrastructure engine** | structure records, path graphs, status machine | civilization, materials, ecology | structures, paths, reuse decisions | monthly (decay), events | yes | keyed | status-driven | `sim.js infrastructure/decay/collapse` (refactor) |
| 13 | **Life simulation (visual agents)** | representatives, positions, animation state | populations, schedules, graphs | what is drawn | per frame | **no** (re-derived) | hash-seeded, visual-only RNG | LOD, caps | `people.js/life.js/traffic.js` (replace/generalise) |
| 14 | **History engine** | registries, event log, terrain ledger | all engines | records, timelines, tile histories | on event | yes (separate store) | ids deterministic | append-only, compaction | `S.log/S.civs/S.ledger` (generalise) |
| 15 | **Persistence engine** | save schema, migrations, stores, recovery | state sections | records | periodic/on events | n/a | hash validation | async writes | `store.js` (keep, extend) |
| 16 | **Rendering & assets** | bake caches, sprite caches | state | pixels | per frame | no | visual-only | existing budget | `render.js/gfx.js/art*.js` (keep pipeline) |
| 17 | **Observer experience** | UI state, unlocked encyclopedia entries, camera, audio prefs | state, input | panels, camera | per frame | observer store | n/a | DOM minimal | `main.js` (refactor) |

(Counted as 16 + the observer layer; rendering and persistence stay shared services.) **Dependency direction**: world -> climate -> ecology ->
population -> evolution -> intelligence -> civilization -> planner/technology/architecture -> infrastructure -> history; life simulation and
rendering and the observer only **read**. No subsystem below calls a subsystem above it (events flow up through the history engine, not down).

## 3. Code organisation [PROPOSED]

New folder structure under `src/` (plain ES modules, no build step, DOM-free simulation modules runnable in Node, as now):
`sim/` (`world`, `climate`, `ecology`, `population`, `species`, `evolution`, `cognition`, `civilization`, `planner`, `technology`, `structures`, `history`,
`rng`, `tick`), `render/` (`gfx`, `bake`, `ops`, `agents`, `creatures`, `architecture`, `fx`, `ui`), `data/` (trait tables, body-plan grammar, material tables),
`legacy/` (the frozen M4 engine, read-only, see the migration plan). The existing files are **moved by milestone**, not all at once; the old modules keep
working until their replacement is proven. Module boundaries follow the table above, but are introduced only where a milestone needs them
(the roadmap's Foundation milestone adds the folder and the interfaces, not all 16 modules).

## 4. Simulation time [LOCKED: separate timescales; no skipping]

| Clock | Meaning | Rule |
|---|---|---|
| **Real time** | wall-clock seconds | drives the loop only |
| **Simulation speed** | world months per real second (normal about 2 = one world year per 6 s; developer about 20-24) | player-visible: pause, normal; developer: `Shift+T` |
| **World Year** | `floor(t/12)+1`, global and continuous | the only calendar |
| **Biological timescale** | species generations per world year = `1/g_species`; evolution steps run yearly with selection/mutation scaled by the world constant `tempo` | a property of the *world* chosen at creation and saved; **independent of speed** |
| **Civilization timescale** | culture and technology advance per year from rates set by population, surplus and fidelity | same tick, species-specific rates |

**Cinematic evolution without skipping**: nothing is time-warped. The tick order is fixed (monthly: climate -> ecology -> population; seasonal: migration
targets, culture exchange; yearly: evolution, intelligence, civilization decisions, history compaction). Faster speed runs *more ticks per second* with
the **same** per-tick rules and the same keyed random streams, so results are identical regardless of speed or batching (M1 already tests this property:
"frame-rate independence"). The catch-up loop is capped per frame; if the real time cannot afford the requested speed, the speed degrades; visual
effects are dropped before simulation steps are skipped; no event is silently dropped (events are processed in chronological order, as M4 §6.5 requires).
The 30-60 minute target is achieved by **tuning `tempo` and the founder state** (a warm-started ecosystem, founders with seeds of cognitive traits, a
suitable mutation scale) so that notable changes -- adaptation, behaviour, a new species, a settlement -- occur on the order of minutes at normal
speed; the distribution of first-civilization time is a **measured target** over many seeds (headless, in world years), not a quota (`OPEN_DECISIONS` O-2).
Initial target: median first settled proto-society at 300-450 world years, with some worlds taking longer or never forming one.

## 5. Determinism [LOCKED]

- **Keyed (counter-based) random streams**: `u = H(worldSeed, stream, entityId, tick, purpose)` returning a uniform in [0,1) from a good integer hash; no
  hidden state to save, no dependence on processing order. Streams: `worldgen`, `climate`, `ecology`, `population`, `evolution`, `innovation`, `cognition`,
  `culture`, `civPlan`, `architecture`, `events`; visual randomness (`Math.random`) never feeds the simulation (existing rule, kept).
- The existing stateful `S.R` is **kept for legacy** only; new modules use keyed streams (replaces the order-dependence risk that M1-M4 manage by
  fixed tick order).
- Saved state + seed reproduces the future exactly (tested by the "batch independence" and "restore continues identically" tests the project already has).
- Derived data (layouts, sprites, representative positions) is a pure function of saved state and **never re-rolled** on load; plan parameters, DNA and
  genomes are stored (the M4 principle).

## 6. Performance [LOCKED target: smooth 1080p]

Budgets (software-rendered Chromium, 1080p; a GPU is faster): frame <= 30 ms median (current M4: 3-30 ms depending on scene); monthly tick <= 2 ms
(ecology 100 cells x 40 species ~0.5 ms; civilization ~0.2 ms; M4 tick is 0.2 ms); yearly step <= 20 ms, **spread over 20 frames** by a job queue
(evolution for N species, history compaction, planner updates run incrementally); representative cap: <= 480 visible agents of all kinds plus wildlife
<= 300; sprite caches keyed by genome hash with LRU cap; baked terrain unchanged; per-agent computation is visual-only and LOD-limited; no per-individual
simulation (population floats only). **Complexity guard**: max active species 64 (extinct and ancient ones are archived), cells 100; larger maps raise cells
not agents. Instrument first: add timing counters in the diagnostics before optimising.

## 7. Persistence and save schema [LOCKED: preserve IndexedDB; PROPOSED: how]

Current: IndexedDB `civilization-loop` v1: stores `worlds` (`active`, `backup`) and `quarantine`; records `{schema, savedAt, seq, seed, N, check, state, view}`;
validation by schema, map size, array lengths, buildings and a state hash; atomic two-key rotation; periodic and event saves; legacy localStorage kept.
**Proposed** (schema 5, DB version 2): keep `worlds`/`quarantine` and the transaction pattern; the record's `state` becomes **sections**, each with its own
version and checksum, so partial corruption is diagnosable and migrations are per section:

```
state: { core:{seed,t,tempo,engine:'evo'}, terrain:{base,mods}, climate, ecology, species, evolution, cognition, civs, structures, plans, rng/keys, ledger }
```

New object stores: `history` (registries and event log, append-only, compacted; written in the same transaction as the snapshot when it changes),
`observer` (unlocked encyclopedia entries, camera/zoom, music prefs, reading position; **not** part of determinism), `meta` (engine version, migration
log). The save `view` keeps camera/zoom/speed/time-of-day. Save cost target: snapshot clone <= 5 ms on the main thread for the typed-array state (M4: 0.3 ms),
write asynchronous; large registries are saved only when changed. Validation: per-section schema + hash, species referential integrity (every
parent id exists), civilization-species links, structure-civilization links. Recovery: keep the M4 quarantine+backup behaviour.
Migration details: `LEGACY_MIGRATION_PLAN.md`.

## 8. Testing strategy [PROPOSED]

Headless simulation tests per subsystem (Node, as `tests/sim.test.mjs` today) with **seed sweeps** (e.g. 20 seeds) and statistical assertions for
emergent outcomes (time to first proto-culture, fraction of worlds forming civilizations, extinction rates), invariants (no NaN, bounded populations,
tree phylogeny), determinism and batch-independence, migration round trips; browser tests with isolated profiles (as now: `launchPersistentContext` temp
dirs) for visuals, cadence and persistence; **no test asserts a screenshot is identical**; screenshots are reviewed by inspection and kept in
per-milestone folders (never overwritten). The existing 81+71 checks are retained for the legacy engine and run in CI-style before any change to shared
modules (`gfx`, `store`, `rng`, `world`).
