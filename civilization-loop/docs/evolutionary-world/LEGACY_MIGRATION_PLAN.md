# Legacy audit and migration plan

> **Partly superseded (2026-11-22):** "replace the economy / deprecate eras / freeze a copy in `src/legacy/`" is replaced by SC-2 and SC-3 (generalize, do not replace; see `docs/species-civilization-redesign/MIGRATION_AND_PRESERVATION_PLAN.md`). Kept as history.

Tags: **[LOCKED]** owner decision · **[PROPOSED]** recommendation · **[OPEN]** see `OPEN_DECISIONS.md`. Nothing here is implemented; no source file was
changed in this phase.

## 0. Verified baseline (this phase)

| Check | Result |
|---|---|
| Branch / HEAD / tag | `feature/civilization-first-prototype` / `29c0866` / `civ-loop-recovery-before-visual-evolution` present |
| Working tree | dirty: 49 status entries (all in `civilization-loop/` except two pre-existing `tmp-tayduky-*` folders at the repo root, which are not this project's); 0 stashes; nothing staged |
| What HEAD contains | the M1 prototype only (commits `092378d`, `29c0866`); **all of M2, M3 and M4 exist only as uncommitted working-tree changes** |
| `node tests/sim.test.mjs` | **81 checks, 0 failures** (run in this phase) |
| `node tests/browser.test.mjs` (no `--shots`; isolated temp browser profiles, nothing written) | **71 distinct checks, 0 failures** (the log shows 69 `PASS ` line starts because two result lines were merged by interleaved output; the suite prints PASS) |
| Screenshots | present and untouched: `docs/screenshots/prototype-v1`, root `stage-0N-*.png` (M2), `milestone-3/` (11 files), `milestone-4/` (10 files) |
| Discrepancy from the known baseline | none in branch/HEAD/tag; the baseline note "M2-M4 in the working tree" is confirmed. **Risk: all that work is uncommitted.** I recommend the owner commit and tag it (e.g. `civ-loop-m4-baseline`) before any implementation phase starts; I have not done so (no staging or commits in Phase 0). |

## 1. Existing implementation inventory (Keep / Refactor / Replace / Deprecate)

| Existing system | Current implementation | Decision | Reason |
|---|---|---|---|
| Sprite engine | `gfx.js`: z-buffered iso boxes, ray-marched height fields, cylinders, emissive frames, construction cut, ruin jag, wear and vines, outlines | **Keep, extend** | Species-neutral, high quality, already supports construction/decay; needs new primitives (hex prisms, tubes, shells, lattices) |
| RNG/noise | `rng.js`: seeded stream, `hash2`, `fbm`, `vnoise` | **Keep + add keyed streams** | Pure hashes already the right tool; stateful stream stays for legacy only |
| Terrain | `world.js`: 80x80 generator (mountains, river, delta, sea, cave, waterfall, lake, quarry hills), per-tile memory arrays | **Keep terrain; Refactor arrays** | Fixed original geography is a locked requirement; arrays `road/rail/hwy/apt/dock/roadGen` become generic structure/path layers; add ecology fields |
| Land-use plan | `plan.js`: stored plan parameters (D-031), lattice, human districts, rail/highway corridors | **Refactor into generators; Deprecate zones and corridors as defaults** | "Stored parameters + derived layout" pattern is right; the lattice and human districts become one generator among many |
| Civilization economy | `sim.js` (875 lines): pop scalar, food/wood/stone, builders, stall/waiting logic, strain, crises | **Replace the economy; Keep mechanisms** (construction progress cut, stall cancel, decay, ruins/foundations memory, mining, ledger, hash, snapshot/restore) | Human-centric but several mechanisms are generic |
| Era system | `eras.js` (37 lines) + `eraConditions/evaluateEra/setEra` and `era` used ~500 times across files | **Deprecate (legacy engine only)** | Locked decision L1 |
| Buildings catalogue | `buildings.js`: 17 human building types with per-era capacity/cost/work/names | **Deprecate; Refactor into structure *functions*** | Function kinds (dwelling, store, work, path, gathering, ...) are generic; the human catalogue stays for legacy |
| Architecture art | `art-bld.js`: 64+ hand designs `D['type/era']`, scaffolds, ruin shells | **Keep as legacy style family; Replace by generators** | Quality reference and legacy-world viewer; the ladder is replaced |
| Ground, mountain, trees, props | `art.js` (grass/farm/road/rail/runway/beach/sea tiles, mountains with cave/falls/tunnel/mined, trees, props, animals) | **Keep ground/mountain/tree; Refactor road/rail/farm kinds; Replace animals** | Terrain art is species-neutral; farm/road/rail tiles become structure-driven |
| People/creature sprites | `art.js personSprites` 9x16 biped, `deerSprite/buffaloSprite/birdSprite` fixed | **Replace** with the creature generator | Locked decision L6 |
| Vehicles | `art-veh.js` carts to flying cars, ships, trains | **Deprecate for the new engine (keep for legacy); Refactor ships/boats concept to species craft** | Vehicles are human-centric; aquatic/aerial transport comes from mobility capability |
| Traffic | `traffic.js`: cars on a road graph with lights, trains, ships, aircraft, flying cars, drones | **Replace** with a path/mobility flow layer; keep ideas (graph routing, lanes optional) | Roads are universal in this file |
| Life/crowd | `life.js` schedules (human working day), `people.js` representative crowd with routes, activities, celebrations | **Refactor** (keep representative-agent and LOD design) | Schedules become species diel/seasonal patterns; activities from species tasks |
| Renderer | `render.js` (641 lines): terrain bake, per-tile op lists, sliced buildings, emissive + bloom, shadows, sky, reflections, weather, shows | **Keep pipeline; Refactor the ~89 era references** | The depth ordering, light and weather machinery is valuable and neutral |
| Holograms / shows | `holo.js`, laser/firework/lantern shows | **Keep as optional cultural-light expression** | Not a stage; any advanced culture may use light displays |
| Persistence | `store.js`: IndexedDB, atomic backup rotation, validation, quarantine, legacy keys | **Keep, extend** (sections, history/observer stores, migration) | Locked decision L14 |
| Save format | `snapshot/restore` schema 4 (v3 migrates) | **Extend to schema 5** with per-section versions | See §4 |
| UI | `index.html` + `main.js`: era plate, resource chips, stability bar, era track, dev stage selector, diagnostics | **Refactor** (camera, save, modals, diagnostics stay) | Era/population/resource UI is replaced by the observer UI |
| Tests | 81 sim + 71 browser checks, deterministic style, isolated profiles | **Keep for legacy; reuse harness patterns** | New engine gets its own suites; legacy suites protect the legacy engine |
| Dev tools | `tools/gallery.html`, `tools/shot.mjs` | **Keep, extend** (creature and structure galleries) | Useful for visual review |
| Docs | `docs/*.md` (M1-M4) | **Keep; mark superseded items via `DECISIONS.md` when approved** | Do not overwrite; this folder supersedes for the new engine |
| Screenshots | milestone folders | **Keep untouched** | History and visual quality reference |

## 2. Human-centric assumptions found in the code (to remove or isolate)

1. **One species, one body**: `personSprites` (9x16 biped, two arms, two legs, hats/clothes by era); poses (walk, carry, sit, fish) assume hands and legs.
2. **Roads are universal**: `walkRoad`, `isRoad`, `W.road` used by people, cars, the street plan; "kind 1..4" streets; bridges tied to roads; `roadGen`.
3. **Buildings are human types**: `BT` (house, apartment, factory, office, tower, station, market, academy, temple ...); sizes `free/lot/block/field`; capacity per era.
4. **Agents walk on two legs** along sidewalks; schedules are a human working day (`life.js`: commute 7-9 and 17-19, office, shop, cafe).
5. **Tools need hands**: nothing models tools at all; `unlocked` = {farming, storage, workshop, well} are human inventions.
6. **History is human technology**: seven eras with fixed conditions (`K_NEED`, `POP_NEED`), `FARM_MUL`, `TRADE`, `IMPORT` (rail/station/highway/airport/skyport), `FACTORY_OUT`.
7. **Railways, highways, stations, airports, ports are the infrastructure**: `P.railC`, `P.hwyC`, `P.aptC`, `dockC`, trains/planes/cars in `traffic.js`.
8. **Every civilization uses the same settlement model**: a 5-tile street lattice with 4x4 blocks, 2x2 lots, human districts (RES/COM/IND/DOWN/TRANS), a station block, farms as 3x3 fields.
9. **Every people starts at the cave** (`newcomers`: `S.center = W.cave`, `S.civ` shelter), arrives as 14-20 humans, inherits `K_NEED[maxEra]*0.35`.
10. **One scalar population and one knowledge scalar**: `S.pop`, `S.K`, `S.civ.drive`; wildlife is `S.game`.
11. **Every era has fixed architectural assets**: `D['type/era']` with `designFor(type, era)`; era-indexed palettes, lamps (`LAMP[lv]`), props, vehicles, clothing.
12. **Collapse is a human strain model** (pollution, crashes, pandemic, grid failure, unrest) ending in `endCivilization` and a timed "gap".
13. **Tone and wording**: UI strings ("Population", "Metropolis", "Foraging Camp"), names (`civName`), celebrations (fireworks for skyscrapers).
14. **Stateful RNG** (`S.R`) makes results order-dependent (managed by fixed tick order).

These are not defects of M1-M4 (they are the M1-M4 product); they are the specific places the new engine must not inherit.

## 3. Strategy: three phases for the codebase [PROPOSED]

1. **Freeze, then extend alongside.** After the owner commits M2-M4 and tags a baseline, the legacy engine is **frozen** in `src/legacy/` (a copy kept
   working with its tests; the tag is the safety net, the folder is the runnable archive). The new engine grows in `src/sim/` + `src/render/` behind an engine
   flag (`engine=evo` in the save and `?engine=` for review). Shared modules (`gfx`, `store`, `rng`, `world`) are extended **backward-compatibly** and run
   against both test suites.
2. **Port by subsystem** (roadmap order). Each port moves a capability from legacy to new modules with tests; legacy keeps running until the last legacy
   dependency of the shared renderer is removed.
3. **Retire.** When the new engine covers the product, the legacy engine remains reachable only as "Legacy Viewer" (§5) and in the repository history.

## 4. Persistence and migration [LOCKED: no silent destruction]

**Schema ladder**: v2 (64x64 localStorage prototypes: kept untouched and explained, as today) -> v3 (80x80, M3) -> v4 (M4, plan parameters, generations) ->
**v5 (evolutionary, sections)**. `restore` already migrates 3->4 by creating arrays and the founding plan; the pattern extends.

Rules:
1. **Never overwrite on first load.** Before any conversion, the original record is copied to a new IndexedDB store `legacy` (or a keyed `backup-v4`)
   and exported on request; the conversion is non-destructive until the owner confirms "continue in the new engine".
2. **Per-section migrations** (`migrate(section, fromVersion)`), each unit-tested with fixtures from real saved worlds of each schema.
3. **Validation unchanged in spirit**: schema, sizes, hash; the new hash covers sections; failure -> quarantine + backup (existing behaviour).
4. **Rollback**: if conversion or the first validation of the converted world fails, the legacy record is restored and the user is told.
5. **Engine tag**: records carry `engine: 'legacy' | 'evo'`; the page opens each in the matching engine; one active world, as now (multiple slots are OPEN).

## 5. How a legacy human world can be represented [PROPOSED: feasible but lossy; two options, recommended: both]

**Option A: Legacy Viewer (default, zero loss).** A world with `engine: legacy` opens in the frozen M4 engine, exactly as it is today (living world,
persistence, all milestones). New worlds use the new engine. No conversion is required, nothing breaks, and the M1-M4 product remains usable.
This is the recommended default and the safe archival strategy for incompatible worlds.

**Option B: Conversion ("adopt into the evolutionary world")**, optional and per world:

| Legacy data | Becomes | Fidelity |
|---|---|---|
| Terrain arrays, original geography, `height0`, mined levels, tunnels, quarries, flood/burn/clearing memory | base layer + modification layers | exact |
| Ruins, foundations, roads, rails, docks, buildings (`W.bld` and `S.buildings`) | Structure records (`kind` mapped: house -> dwelling, farm -> cultivated field, road -> path, ...), legacy style family DNA, status from `done/abandoned/ruined` | good (function mapping is lossy) |
| `S.civ` (current or ended) and `S.civs` | Civilization records for a species `legacy-biped` ("Human-analog") with a derived capability vector (`era` -> capabilities by a fixed mapping table) and `O` from stability | approximate |
| `S.pop`, building occupancy | species population in the cells of its settlements | approximate |
| Ecosystem | initialised by the warm-start from `W.tree`, `forest`, `S.game` and terrain, so wildlife is synthetic (no legacy history) | synthetic |
| `S.log`, `S.milestones`, `S.ledger`, `S.hist` | event log entries tagged `legacy` | exact (text) |
| World Year | unchanged (continuous) | exact |
| Plan parameters (`S.civ.plan`) | the civilization's stored plan with generator `lattice` | exact |
| RNG state | not carried (new keyed streams start at conversion year) | n/a |

If the owner prefers a clean break, Option A alone is sufficient and conversion is dropped without loss of the legacy experience. **Legacy worlds are never
auto-converted.** A converted world is a *copy*; the original remains.

## 6. Conflicts between existing requirements/decisions and the Phase 0 locks (to record in `DECISIONS.md` on approval)

| Existing | Conflict | Resolution for the new engine |
|---|---|---|
| R-13 UI: era and civilization info | era removed | World Year + context line + species/civilization info (Observer spec) |
| R-22 era framework (nine eras) | removed as progression | superseded by L1 |
| R-23 later cycles may take non-human paths (mechanical, biological, digital) | replaced by species replacement and independent technology axes | superseded by L3/L7 |
| R-26 collapse scenarios | kept in spirit | collapse becomes causal civilization process, separate from extinction |
| R-35 reusable human-like character architecture | replaced | body-plan creature generator |
| R-50..R-58 (seven stages) and D-012, D-017, D-029 | stage model removed | legacy only |
| R-60..R-71 (daily life by era, cyberpunk spectacle, persistence) | era-specific parts removed; persistence (R-70) kept | schedules by species; persistence extended |
| R-80..R-85 and D-028..D-036 (World Year, generations, plan parameters, pacing) | **kept and generalised** | World Year unchanged; plan parameters pattern kept; pacing rules kept |
| D-020 persistence, D-021 coast, D-030 terrain modification | **kept** | locked L11/L14 |
| D-036 "alternative paths not built" | now superseded by this design (species replacement, not branches) | L3 |

## 7. Risks

1. **Uncommitted M2-M4 work** (largest risk): one mistaken command could destroy weeks of work. Mitigation: owner commits/tags before implementation;
   this phase made no changes.
2. **Shared-module regressions**: changing `gfx`, `store`, `rng`, `world` can break the legacy engine. Mitigation: both test suites on every change.
3. **Save corruption during schema 5**: mitigated by backups, per-section migrations, fixtures and quarantine.
4. **Scope**: the new engine is a rewrite of the simulation core; the roadmap splits it into verifiable milestones and keeps the legacy engine usable.
5. **Performance**: more systems per tick; mitigated by population-level model and job-queue yearly steps.
6. **Emergence tuning**: a world that never evolves intelligence is possible; this is accepted as a world outcome but the distribution must be tuned
   and measured over seed sweeps.
