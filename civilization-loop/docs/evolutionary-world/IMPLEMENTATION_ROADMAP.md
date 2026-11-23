# Implementation roadmap

> **Superseded (2026-11-22):** the ecosystem-first sequence E3–E11 below is replaced by `docs/species-civilization-redesign/REVISED_IMPLEMENTATION_ROADMAP.md` (SC-12, SC-14 in `docs/DECISIONS.md`). Kept as history.

Tags: **[PROPOSED]** unless stated; the order is subject to the owner's approval. Nothing is implemented. Each milestone ends with a verified, demonstrable
state and leaves the legacy engine working. **No milestone may start before the owner approves this roadmap**, and the owner should first commit and tag
the M2-M4 working tree (`LEGACY_MIGRATION_PLAN` §0).

## 1. Dependency graph

```
E0 Foundation ─┬─ E1 Ecology core ── E2 Wildlife & climate visuals ── E3 Species & evolution ── E4 Intelligence & culture ── E5 Civilization emergence ─┐
               │                                                                                                                                       │
               └─ E10 Observer experience (shell + audio, early, parallelisable) ───────────────────────────────────────────────────────────────────────┤
                                                                                                                                                       ▼
        E6 Species-specific settlements & infrastructure lifecycle ── E7 Technology engine ── E8 Architecture DNA & generators ── E9 History, succession & extinction loop
                                                                                                                                                       │
                                                                                                                       E11 Persistence, migration & performance hardening
```
E10 (UI shell, audio) can start after E0 and run in parallel with E1-E5; E11's migration work starts early (schema design in E0) and completes last.

## 2. Milestones

Each milestone: **Objective · Scope · Systems affected · Reuse · Refactor · New data · Risks · Tests · Browser validation · Visual acceptance · Completion**.

### E0 Foundation and compatibility
- **Objective:** a safe base for everything else.
- **Scope:** owner commits/tags M2-M4; freeze legacy into `src/legacy/` with its tests; engine flag; keyed RNG module; module folder skeleton and interface
  contracts (state sections, tick scheduler with monthly/yearly jobs, event/history API stub); schema 5 design draft and migration test harness with fixtures
  of v3/v4 saves; diagnostics additions (timing counters).
- **Systems affected:** `rng.js` (extend), `store.js` (stub sections only), build/test scripts. **Reuse:** all. **Refactor:** none of behaviour.
- **New data:** `engine` field, section registry. **Risks:** accidental behaviour change of shared modules.
- **Tests:** legacy suites unchanged (81+71); keyed RNG determinism and batch independence; fixture migrations 3->4->5 dry run (non-destructive).
- **Browser validation:** legacy world loads and runs identically (hash equal to the pre-change fixture).
- **Visual acceptance:** none new (no visible change). **Completion:** all legacy tests pass, baseline tag exists, the skeleton compiles, fixtures round-trip.

### E1 Ecology core (headless first)
- **Objective:** a working food web and populations without civilization.
- **Scope:** habitat cells, producers, herbivores, carnivores, omnivores, scavengers, decomposers; population dynamics; migration; disease (SIR-lite);
  seasons; founder ecosystem generator (14-18 species) with warm start; vegetation succession to biome classification; debug overlay (cell heat map) only.
- **Systems affected:** new `ecology/population/species(initial)`; `world.js` (read arrays, add fields). **Reuse:** terrain, `W.tree/fert/soil`, monthly tick.
- **Refactor:** `annual()` forest regrowth -> succession model. **New data:** cell arrays, species records v0, `pop[sp][cell]`.
- **Risks:** instability (oscillation/extinction cascades), tuning cost. **Tests:** bounds and no-NaN for 500 years over 20 seeds; carnivore removal effect;
  drought effect; succession timing; small-population extinction only; batch independence; tick cost < 1 ms.
- **Browser validation:** the overlay shows plausible spatial structure; no console errors. **Visual acceptance:** heat map shows different biomes/herbivore ranges
  and seasonal shifts. **Completion:** a founder world sustains itself 500 simulated years in every swept seed.

### E2 Wildlife presentation, climate and events
- **Objective:** the ecosystem is visible, causal and beautiful.
- **Scope:** creature sprite generator v1 (modular pixel bodies for 6-8 body families with gaits), representative agents with LOD/caps, behaviours (graze, drink, flee,
  hunt, migrate, nest), diel/seasonal activity, climate oscillation, drought/flood/fire with causes and visible scars, wildlife audio hooks.
- **Systems affected:** `render` (agent layer), `art` (creatures), `life/people/traffic` (replace wildlife part), climate module. **Reuse:** renderer pipeline, shadows, weather.
- **New data:** weather state, burn/flood scars. **Risks:** readability at zoom, performance of many animals. **Tests:** causal fire/flood/drought assertions; deterministic
  representative placement; frame budget. **Browser:** wildlife visible at default zoom in each season, herds follow green-up, fire scar greens over.
- **Visual acceptance:** screenshots at four seasons and a fire sequence; at least 8 clearly different animals. **Completion:** a 45-minute observation of a pure-nature world is engaging (cadence metrics).

### E3 Species registry and biological evolution
- **Objective:** species change, split and go extinct.
- **Scope:** species records, phylogeny, trait evolution with selection from the ecosystem, mutation/drift with keyed streams, body-plan grammar and coherence checker,
  discrete innovations, speciation by isolation, extinction with causes, fossils in terrain memory, encyclopedia data model (no UI yet), visible trait-driven sprite change.
- **Systems affected:** `species`, `evolution`, `history` (registry), `creatures`. **New data:** genomes, phylogeny, innovation state.
- **Risks:** runaway or frozen evolution, incoherent forms. **Tests:** grammar acceptance/rejection golden sets; selection direction; isolation speciation; extinction; tree integrity;
  seed reproducibility; yearly step cost within budget (job queue).
- **Browser:** compare screenshots of one species across 300 years (sprite change). **Visual acceptance:** a new species appears with a coherent new body; an extinct species disappears
  gently. **Completion:** over a 600-year sweep, species count changes (births and deaths) and the phylogeny is a valid tree.

### E4 Intelligence and culture
- **Objective:** gradual, observable intelligence.
- **Scope:** the 11 capabilities with costs, culture items with fidelity and loss, cumulative culture, observable behaviour ladder (caching, tool use, teaching, group hunting, controlled
  resource use), organization `O` (computation only), proto-cultural states, event log entries.
- **Systems affected:** `cognition`, `creatures` (props/animations), `history`. **New data:** capability vectors, culture sets.
- **Risks:** triviality (behaviours that do not matter) or runaway. **Tests:** capabilities evolve under pressure and with costs; culture items spread, decay in small populations; behaviours
  appear only when prerequisites hold; no single threshold exists in the code (a lint-style test that capabilities are never summed into one gate).
- **Browser:** a species visibly caches food, cracks nuts, etc. **Visual acceptance:** the behaviours are recognisable at medium zoom. **Completion:** at least three species in a seed sweep develop different capability profiles.

### E5 Civilization emergence (first societies)
- **Objective:** a species crosses into a settled proto-society and then a civilization, by its own conditions.
- **Scope:** the seven readiness conditions, hysteresis, dominance/pre-emption, settlement site selection by habitat dimension, founding, first structures (simple species-aware shelters),
  society states, civilization records, generation counter and World Year continuity, one new settlement form beyond the surface cluster (burrow or canopy) to prove generality.
- **Systems affected:** `civilization`, `planner v0`, `structures v0`, `creatures`. **Reuse:** construction cut, decay/ruins, ledger, plan-parameter storage.
- **Risks:** civilizations never form or form too fast; tuning with seed sweeps. **Tests:** conditions must all hold; sweep statistics (first-society time distribution, fraction forming); dominance exclusivity;
  species differ across seeds; refresh restores the same founding sites.
- **Browser:** watch a settlement being founded by non-humans. **Visual acceptance:** the first structures match the body plan. **Completion:** 20-seed sweep: at least 60% form a civilization within 600 world years; the distribution is documented.

### E6 Species-specific civilization and infrastructure lifecycle
- **Objective:** societies behave and build according to biology, and infrastructure ages.
- **Scope:** generalised resource flows, social structure forms, territory/conflict-strain, budding/migration, collapse and de-civilization, the full structure status machine
  (maintained -> abandoned -> overgrown -> collapsed/dismantled/buried/reused), mobility masks and species-compatible paths (path, perch, tunnel, channel), habitat coupling of structures,
  inheritance of ruins and terrain scars, collapse without extinction.
- **Systems affected:** `civilization`, `structures`, `planner` generators (lattice, radial, dendritic, tunnel, canopy), `life` (species schedules). **Refactor:** the M1-M4 decay/ruin/salvage code.
- **Risks:** combinatorial explosion of generators. **Tests:** status machine transitions; compatibility rules; reuse decisions; collapse leaves the species alive and shrinking; wildlife uses ruins (habitat effect).
- **Browser:** a collapse and reclamation sequence; a ruin used by animals. **Visual acceptance:** a flier, a burrower and a walker civilization look and move differently. **Completion:** three body families found societies with three different infrastructure kits.

### E7 Technology engine
- **Objective:** independent technology axes and discoveries.
- **Scope:** capability axes, affordance graph, discovery by exploration, resource and energy dependence, species-specific axes, effects on capacity (spans, yield, mobility).
- **Systems affected:** `technology`, `civilization`, `structures`. **Remove:** `eras.js` use in the new engine. **Tests:** no metal without ore; different civilizations reach different vectors; axes advance independently; no era index in new code.
- **Browser:** diagnostics display the capability vector per civilization. **Visual acceptance:** visible tools and craft differ by technology. **Completion:** sweep shows broad diversity in technology vectors.

### E8 Architectural DNA and generators
- **Objective:** genuinely different architecture.
- **Scope:** DNA genes, structural systems, material palettes, geometry vocabulary, new `gfx` primitives, at least six layout/morphology generators, genome-hash sprite cache, construction methods and scaffolds,
  lighting, ornament, landmarks; legacy family as one DNA region.
- **Systems affected:** `architecture`, `gfx` (extend), `planner`, `render`. **Risks:** visual quality and cost of generators; sprite cache growth. **Tests:** pairwise plan and silhouette fingerprint similarity across 20 civilizations (same species) under thresholds;
  biological-plausibility tests; cache hit rate; frame budget.
- **Browser:** galleries of buildings for different DNA; in-world views. **Visual acceptance:** reviewers cannot identify two cities as "the same template"; skylines differ. **Completion:** 10 DNA instances for one species show different structural systems, materials and silhouettes.

### E9 History, succession and extinction loop
- **Objective:** the full lifecycle repeats with independent successors.
- **Scope:** civilization/species registries completed, extinction records, successor emergence from ecology/evolution, no-dominant-species periods, event log compaction, long-run soak (thousands of years),
  causal chronicle rendering, tile history queries.
- **Systems affected:** `history`, `civilization`, `species`. **Tests:** World Year monotonic across extinction and gaps; tree integrity; successor not a fixed rotation (statistics over seeds); intermediate states always observable; no dead time (ledger cadence) in nature-only periods; save/restore across collapse, extinction and succession.
- **Browser:** a full multi-civilization world run at developer speed (`Shift+T`) with identical results to normal speed on the same seed (state hash equality at equal world years).
- **Visual acceptance:** a documentary-quality sequence of three screenshots across a succession. **Completion:** 20 seeds x 3000 world years without invariant violations; at least one extinction and one succession in most worlds.

### E10 Observer experience (can start after E0)
- **Objective:** the calm, pure-observer interface.
- **Scope:** new plate and bar with auto-fade, inspection cards, follow camera, camera layers (canopy, underground, aquatic), species encyclopedia and history panels with unlock-by-observation, music and ambient audio (built-in generative player; optional YouTube), forbidden-action audit, developer tools (`Shift+T`, fixtures, gallery).
- **Systems affected:** `main.js`, `index.html`, new `ui` modules, `audio`. **Tests:** footprint < 10%, no mutating API in production, read-only inspection, unlock persistence, music/volume persistence, accessibility keyboard paths.
- **Browser:** full UI run; `Shift+T` inert without the developer flag. **Visual acceptance:** screenshots with all panels closed/open. **Completion:** a new observer can use the app without instructions.

### E11 Persistence, migration and performance hardening
- **Objective:** safe saves and smooth long runs.
- **Scope:** schema 5 with sections, new stores (`history`, `observer`, `meta`), per-section migration and validation, legacy viewer and optional conversion (Option B), recovery, soak tests, profiling and optimisation (job queue, LOD, caches), memory caps.
- **Tests:** migration fixtures v2..v5 including damaged records; round-trip determinism; 1080p frame budget with the heaviest civilization; save latency; restore identity after refresh and browser restart; backup/quarantine behaviour; long soak.
- **Browser:** real-profile refresh/reopen across a succession; legacy world opens in the legacy engine unchanged. **Completion:** all earlier suites green; no legacy save is ever overwritten silently.

## 3. Traceability: Phase 0 acceptance outcomes -> milestones

| # | Outcome | First testable at |
|---|---|---|
| 1, 2, 3 | natural ecosystem at start, responsive populations, active without civilization | E1 (E2 visually) |
| 4, 5 | gradual species and multi-capability intelligence | E3, E4 |
| 6, 7 | different body plans move/interact differently; no inherited human anatomy | E2 (movement), E5-E6 (interaction/building) |
| 8, 9, 10 | collapse without extinction; survival as wildlife; extinction | E6 (collapse), E9 (extinction records) |
| 11, 12 | succession from ecology/evolution; long civilization-free periods | E5, E9 |
| 13 | genuinely different architecture | E8 |
| 14 | infrastructure abandoned/dismantled/reused/preserved | E6 |
| 15, 16 | geography and terrain changes persist; World Year never resets | E0 (retained), E6, E9 |
| 17, 18 | 30-60 minute pacing; developer acceleration same rules | E9 (measured), E10 |
| 19 | no player manipulation | E10 |
| 20 | refresh/reopen preserve the same world | E0 onward, E11 |
| 21 | M1-M4 protected | E0 and every milestone |

## 4. Global rules for every milestone

Small commits only when the owner requests them; per-milestone screenshot folders (never overwritten); headless seed-sweep tests before visual work; the diagnostics extended with each subsystem; a milestone report listing what was measured vs. assumed; no milestone combines unrelated features; each ends with the legacy suites green.
