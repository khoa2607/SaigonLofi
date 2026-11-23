# Target technical architecture [PROPOSED]

Constraints (from `CLAUDE.md`, verified in the repo): plain ES modules, Canvas 2D, no build step, no runtime dependencies, DOM-free simulation testable in Node, renderer reads simulation state only, determinism where practical, observer-only UI.
No framework and no full rewrite is proposed.

## 1. One engine, layered

```
┌──────────────────────────── Observer shell (page, HUD, camera, chronicle, persistence UI) ────────────────────────────┐
│                                           Renderer (shared pipeline, read-only)                                      │
│   terrain/water/sky/weather/day-night  ·  vegetation  ·  structures  ·  crowd & wildlife  ·  paths/infrastructure    │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Presentation sim (no authority): representative agents, schedules, effects, construction animation                    │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Civilization core  (species-independent)                                                                              │
│   cohorts · social units · resources · recipes · structures · path networks · advances · plateaus · events · history  │
│                      ▲ capabilities, needs                              ▲ architecture grammar outputs               │
│  Species layer: SpeciesDef registry · capability model · lineage graph · body-plan & behaviour profiles               │
│  Architecture layer: ArchDNA · structure grammars · morphology planner · occupancy layers                             │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ World layer (shared):  clock · keyed RNG · terrain + memory arrays · habitat grid · climate · ecology (guilds, species)│
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Rules: arrows point downward for *reads*; only a layer's own `step` writes its state; harvest/impact on ecology goes through explicit **exchange functions** at tick boundaries.
The renderer owns no simulation logic; the observer never controls the civilization.

## 2. Shared world layer (reuse)

| Module | Source | Change |
|---|---|---|
| Clock | `evo/clock.js` (identical convention to legacy) | none |
| RNG | `evo/rng.js` keyed | add streams `civilization`, `architecture`, `culture` |
| Terrain + memory arrays | legacy `world.js` (80×80 arrays) | add optional sparse layers (`sub`, `canopy`, `waterbed`) |
| Habitat + climate + ecology | `evo/habitat|climate|ecology|species.js` | add **exchange API**: `harvest(kind, cell/tile, amount)`, `deposit(kind…)`; resource potential queries |
| Event/consequence | legacy disasters + climate drivers | map disasters to climate causes in the new engine only |

World layer must remain **ignorant of civilization** except through the exchange API (so ecology tests remain valid).

## 3. Species layer

- **Registry** of `SpeciesDef` (data) with lineage links; first world seeds a founder intelligent species; extinct species remain in history.
- **Capability model**: derives capability vectors and needs from definition + lineage state.
- **Behaviour profile**: schedule (diel/seasonal), activities derived from functions present, movement costs — consumed by the presentation sim.
- Evolution (later): mutates definition traits across generations; produces new lineages. It *feeds* the registry; it is not on the critical path of the first slice.

## 4. Civilization core (the generalization of `sim.js`)

State (plain data, serializable): `civ` record (id, species, name, start year, plateau, DNA, plan params, status), cohorts, social units, stocks per resource kind, structures, path networks, advances set, knowledge store, axis metrics, chronicle, ledgers.
Step order per tick (month), matching legacy order where possible so parity tests are meaningful: `needs → production/allocation → construction → infrastructure → decay → events → progression (advances, plateaus) → demography → collapse/succession checks → bookkeeping`.

Legacy-parity design: the **Human profile** (species def + recipes + plateau graph + structure grammars wrapping `art-bld.js`) runs through the same core. Until parity is proven the legacy `sim.js` remains the authority for legacy worlds and the new core is separate; after parity, legacy worlds keep running on legacy code (no conversion). See `MIGRATION_AND_PRESERVATION_PLAN.md`.

## 5. Ecology ↔ civilization exchange [PROPOSED]

- Tick boundary order: world step (`climate → ecology`) → civilization step (reads resource availability from the *completed* world tick) → harvest deposits applied to ecology at the **next** world tick start (a sink term) → no mid-step mutation.
- Conservation: ecology biomass ledger includes `harvested` as an explicit outflow (like `respired`), so existing mass-conservation tests extend, not break.
- Tile-level views (`W.tree`, `W.fert`, `farmed`) are derived or owned by the civilization layer as *land-use* state; ecology guild potentials are consulted for productivity. Duplication of tree representation must be resolved before any logging code is written (risk R4).

## 6. Presentation sim and agents

Single **agent framework** (representative agents, LOD, deterministic placement, read-only), with two producers: wildlife (from E1 populations, existing `agents.js` pattern) and the civilization's people (species schedules). Replaces the two near-duplicate systems.

## 7. Renderer

- Extract a **render core** from the two renderers: camera/zoom, terrain bake with palette by season/moisture, sky/day-night/weather/lighting grade, depth-ordered op list, shadows, emissive/bloom (from legacy `render.js`), vegetation ops (from `evo/render.js`).
- Add **structure layer** (sprites from the architecture generator, with construction cut), **path layer**, **cutaway lens** for subsurface, **water-depth lens**.
- Legacy `render.js` is not refactored first. It stays the legacy engine's renderer; the render core is created alongside, proven by pixel/screenshot-regression tests on the evolutionary page, then optionally adopted by legacy later (**never required**).

## 8. Observer shell

One page for the new engine (`evo.html` evolves; or a successor such as `species.html`); legacy `index.html` unchanged apart from the existing `?world=evolutionary` redirect.
HUD shows: civilization name, species-appropriate plateau name, World Year (never reset), pause/resume, camera, optional chronicle, hidden developer tools (`Shift+T` ×11 acceleration, diagnostics, plateau showcase). No speed selector, resource bars, era track, placement, species/weather controls.

## 9. Persistence

- Keep legacy DB `civilization-loop` and localStorage untouched and read-only to the new engine.
- New engine owns `civilization-loop-evo` (currently schema 1 with stores `world`). Target **schema 2 sectioned record**: `{schema, seed, tick, sections: {world, ecology, species, civs[], history, view}, check}`; per-section version numbers; hash over canonical form; active/backup rotation (existing pattern); quarantine store for damaged records (copy the legacy pattern).
- A schema 1 evolutionary world (E0–E2) loads as a *natural world with no civilization* and is never silently altered; the owner chooses "Begin a civilization era in this world" or the world stays natural — **[OPEN]**.
- New-world creation always explicit and confirmed; refresh restores; preview worlds unsaved (already implemented in E0 for the evo page).

## 10. Determinism and testing

- Keyed RNG everywhere in the new core (order independent). A single `stateHash` per section.
- Test classes: unit (recipes, capabilities, grammar outputs), conservation (resources, biomass), determinism and batching invariance, save/load round trip, read-only renderer (hash unchanged), species-difference tests (fingerprint distances), **Human-profile parity** (against recorded legacy traces), 500-year stability across seeds, performance budgets (sim ms/tick, frame ms).
- Browser tests with isolated profiles; legacy browser test remains the guardian of legacy (and its timing flakiness should be investigated separately).

## 11. Performance considerations

Verified: E1 ≈1.6 ms/tick headless. Legacy `sim.js` step cost not measured in this audit (**[UNKNOWN]**; tests run in seconds). New costs: structure generation (cache by DNA+function+material+variant, as legacy caches sprites), layered occupancy (sparse), path networks (incremental). Budget target: sim < 8 ms/tick, 60 fps on a mid laptop at the default zoom (**[ASSUMPTION]**; must be measured, E2 frame rate is currently unmeasured).

## 12. Module layout proposal

```
src/core/      clock, keyed rng (moved/re-exported from evo), shared types
src/world/     terrain (legacy world.js reused), habitat, climate, ecology (from src/evo)
src/species/   defs, capabilities, lineage, body-plan sprites
src/civ/       civilization core, recipes, advances, plateaus, collapse/succession
src/arch/      DNA, grammars, morphology planner, occupancy, paths
src/render/    render core, structure/path/lens layers
src/legacy/    (no move until owner commits baseline) legacy files stay where they are at first
```
Moving legacy files is **not** proposed in early milestones: directory moves wait until a tagged baseline exists (see migration plan). New code starts in new directories; existing `src/evo/` is re-exported rather than moved.
