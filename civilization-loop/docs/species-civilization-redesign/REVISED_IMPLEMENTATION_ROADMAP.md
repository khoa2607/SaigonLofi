# Revised implementation roadmap [PROPOSED — requires owner approval]

Replaces the Phase 0 roadmap E3–E11 (nature-first order). The old E3 "species registry and biological evolution" is **not started** and **not continued as a standalone milestone**.
Principle: **the first milestone after preservation must put a visibly progressing non-human civilization on screen.** Invisible machinery is built only as far as the next visible slice needs.

## 0. Sequence at a glance

| # | Milestone | Visible to the observer | Depends on |
|---|---|---|---|
| **C0** | Preservation (owner-gated) | — | owner approval |
| **C1a** | **Shared core mechanisms + minimal Human reference** (proves species independence) | A small human settlement (legacy art) running on the new core, matching recorded M1–M4 golden traces within tolerances | C0, E0–E2 |
| **C1b** | **First Settlement: the first non-human civilization on the same core** (vertical slice) | A small arboreal/aerial colony gathers, weaves, builds nest clusters and platforms, organizes a vertical settlement and advances through ≥3 plateaus | C1a |
| **C2** | Broader Human-profile parity | The full legacy-like human civilization (all seven eras, districts, transport) on the core as a *regression profile* | C1b |
| **C3** | Second species with different mechanics (+ subsurface cutaway) | A burrowing (or aquatic) civilization with a different settlement and economy | C1b, C2 |
| **C4** | Infrastructure, logistics and settlement lifecycle | Path networks per medium, ruins, repair, abandonment, collapse kinds | C1b |
| **C5** | Succession, inheritance and persistence schema 2 | Collapse → remnant → successor species on the same land with inherited remains | C3, C4 |
| **C6** | Biological lineage in service of civilization | New intelligent lineage appears gradually (old E3, reframed) | C5 |
| **C7** | Observer experience and hardening | Chronicle, camera, music, localization, performance | any |
| **C8** | Legacy bridging / retirement decisions (owner) | — | C2, C5 |

## C0 Preservation (no implementation)
- Owner authorizes: fresh external backup including E0–E2; commit and tag plan P0–P3 (`MIGRATION_AND_PRESERVATION_PLAN.md`).
- Acceptance: manifest-verified backup contains every working-tree file; owner confirms commits/tags (or opts out knowingly).

## C1a Shared core mechanisms + minimal Human reference (approved resolution of the C1/C2 contradiction)
Purpose: prove the new core is **genuinely species-independent before any non-human code exists**, without a big-bang rewrite and without a separate bird simulation.
- **Extract only the mechanisms the first slice needs**, as species-parameterized modules in new directories (`src/core`, `src/civ`, `src/world` re-exporting `src/evo`): cohorts and social units, resource kinds and stocks, the ecology exchange (`harvest`/`deposit`), labour allocation, construction progress (paid as it advances, visibly sliced), structure records with condition/decay/ruin memory, advances and plateaus with hysteresis, and the tick order. Legacy `sim.js` is **not edited**; it is the oracle.
- **Record M1–M4 golden traces** from the legacy engine for fixed seeds (including showcase seed 10): population over time, stage/era entry years, building counts by type, resource curves, first-collapse timing. Store them as test fixtures using the tolerance rule of `MIGRATION_AND_PRESERVATION_PLAN.md` §6 (tolerances decided once, from data).
- **Build and test a minimal Human reference** on the core: the Human `SpeciesDef`, only the first three plateaus' worth of human content (foraging camp, early settlement, village: shelter, house, farm, storage, well, workshop, through the existing sprite functions via a thin adapter), recipes for those, and the legacy schedules for those stages. It is a regression reference, not a product feature.
- **Species-independence proof (acceptance):**
  1. the core contains no references to any particular species, building type, era or resource name outside species/profile data (a static test scans the core for such literals);
  2. the Human reference matches the golden traces within tolerance for the covered stages;
  3. a *test-only dummy species* with a different definition (locomotion medium, manipulation, diet) changes behaviour through data alone, with no code change in the core;
  4. determinism and batching invariance;
  5. resource conservation;
  6. legacy 82/72 and evo 33/22 suites unchanged;
  7. renderer read-only.
- **Out of C1a:** any non-human art or behaviour, later human eras (C2), subsurface, evolution, succession, any persistence schema beyond a minimal experimental section.
- **Review gate:** the owner reviews the C1a report (traces, tolerances, independence proof) before C1b starts.

## C1b First Settlement — the first non-human civilization (vertical slice)
Runs on the **same core** delivered by C1a. There is no hardcoded bird simulation: all species behaviour comes from the species definition, recipes, grammars and data.

**First species (approved):** an arboreal/aerial, avian-like, **biologically non-humanoid** species — not a human NPC with bird art. Required mechanics:
- Flight and canopy movement (movement costs by medium: fly, climb, perch; the ground is a costly, hazardous medium).
- Beak-and-feet manipulation: carrying and weaving limits come from anatomy (load, precision), not from human hands.
- Weaving and carrying construction materials (fibre, twigs, resin, mud) gathered from the ecology through `harvest`.
- Nest clusters and shared platforms as structure functions (shelter/brood, store, craft, gather, roost, signal).
- Species-specific social units (e.g. pair-nests grouped into flocks and colonies, shared brood care) instead of "households".
- Vertical settlement morphology on the canopy occupancy layer (trees, cliff faces, later poles and lattices).
- Aerial or fibre-linked infrastructure (flight lanes, perch/landing nodes, cable and rope spans, beacons) instead of roads.
- **Forbidden:** default human roads, cars, houses, jobs, factories, human-style zoning, humanoid sprites.

**Illustrative plateaus for this prototype only** (not templates; other species and civilizations get different graphs): **roost-flock → nest-colony → aerie town → lattice city**, each with declared visible transformations (see `SPECIES_PROGRESSION_FRAMEWORK.md` §6A).

Sub-steps, each with a visible result, a screenshot review and tests:
- **C1b-1 Species definition and founding.** `SpeciesDef`, capability vector, founding flock placed by habitat potentials, foraging by day, harvest from the ecology. *Visible:* a small flock foraging and roosting.
- **C1b-2 Architecture v0 and renderer layers.** ArchDNA; grammars `woven-shell` and `platform-lattice`; canopy occupancy; construction animation by strands; avian body-plan sprites with work poses (perch, fly, carry, weave); diel crowd schedule. *Visible:* nest clusters being woven in trees, birds carrying fibre.
- **C1b-3 Progression and observer.** About 8 advances, 4 plateaus, recipes (weave, cache, lamp), functional areas, hazards (storm, tree loss), HUD with civilization name, plateau name and World Year only; hidden `?plateau=` showcase.

**Acceptance (deterministic or measured). These are prototype acceptance tests, not a global timer imposed on future civilizations; their numbers live in data and do not apply to other species:**
1. A fresh seed starts with a small flock (about 10–20) and no structures; the first shelters appear within about 2 World Years of normal playback.
2. At least 3 plateau transitions occur without observer input within about 150 World Years on at least 3 seeds; each transition changes at least 3 visible properties (verified by test).
3. **Species-difference test:** measured differences in footprints, vertical profile and path-network topology versus the Human reference settlement (not only colours); the same species in two seeds/environments yields different settlement fingerprints.
4. Resource conservation; harvest reduces ecology biomass and the ecology regrows; over-harvest produces visible tree loss and a measurable response.
5. Renderer read-only; legacy 82/72 and evo 33/22 unchanged; legacy URL still launches; legacy saves untouched.
6. Observer-only HUD (no resources, eras, stage track, placement, speed selector).
7. Frame time and sim time measured and reported.
8. Screenshots reviewed and shown for the owner's visual approval; honest limitations.

**Out of C1b:** evolution/speciation, multiple civilizations, collapse/succession, subsurface, music, localization, final persistence schema.

## C2 Broader Human-profile parity
- Extend the Human profile on the core from the C1a minimal reference to the **full legacy human civilization**: all seven human eras as the Human plateau graph, districts and plan morphologies, transport (roads, rail, highways, air, docks), holograms and shows via adapters, collapse and rebirth, all schedules.
- Reconcile the remaining `allocate()`/`economy()` mechanisms against the core (keep or re-express per function) and extend the golden traces to the later stages.
- Acceptance: parity report within tolerances for all stages; the core is still species-independent (static scan and dummy-species test still pass); legacy untouched. *Visible:* the full human city through the new page as a regression profile.

## C3 Second species and subsurface
- Burrower species and an excavation grammar family; sub-layer occupancy; cutaway lens; underground paths; ventilation/flood hazards; different recipes.
- Acceptance: species-swap tests extended; subsurface rendering performance; same-species-different-environment test.

## C4 Infrastructure and lifecycle
- Path networks per medium with capacity feeding logistics (generalized `IMPORT`); wear/repair/abandonment/ruin memory; collapse kinds with distinct causes and visuals; stagnation behaviour.
- Acceptance: lifecycle tests, collapse-kind tests, stagnation does not force progress.

## C5 Succession, inheritance, schema 2
- Collapse/extinction/succession as separate events; successor from the species registry chosen by emergence conditions (no timer); readable-remains rules per species; world-history record; sectioned persistence with quarantine; refresh and reopen fidelity.
- Acceptance: successor starts in an early plateau with its own architecture; inherited ruins/tunnels persist; legacy DB byte-identical in browser test; schema 1 evolutionary world loads without alteration.

## C6 Biological lineage serving civilization (old E3 reframed)
- Heredity/mutation/selection producing *new* intelligent lineages via the registry; gradual capability growth; speciation; lineage graph.
- Acceptance: a successor lineage arises from conditions (not a timer); capabilities derive from traits; deterministic replay.

## C7 Observer experience and hardening
Chronicle panel, calm notifications, camera helpers, original lofi music (procedural), localization hooks, performance budgets, long-run (500-year) stability across seeds, accessibility.

## C8 Legacy bridging (owner decisions)
Shared render core adoption by legacy (optional), documentation reconciliation, retirement of legacy subsystems only if replacements are verified and the owner approves.

## Sizing
No time estimates are given (none can be defended without measurements). C1 is the largest risk-bearing step; it should be reviewed by the owner before C2+ begins.

## Rules for every milestone
Branch per milestone; backup before risky steps; tests before commit (legacy 82/72, evo 33/22, new suites); screenshots to a milestone-specific folder only; no commits/pushes without the owner; docs updated in the same change; status report lists what exists, what is partial, what is missing.
