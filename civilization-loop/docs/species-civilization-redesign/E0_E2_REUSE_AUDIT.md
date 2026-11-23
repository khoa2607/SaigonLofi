# E0–E2 reuse audit (from source)

Inspected: `src/evo/*.js` (13 files), `evo.html`, the one-line redirect in `index.html`, `tests/evo.test.mjs`, `tests/evo-browser.test.mjs`. Everything is uncommitted and **not in the external backup** (see `MIGRATION_AND_PRESERVATION_PLAN.md` §1).
Results this session: `tests/evo.test.mjs` 33 PASS lines / 0 FAIL; `tests/evo-browser.test.mjs` 22 PASS lines / 0 FAIL (E0 persistence/launch + E2 render checks); simulation cost measured ≈1.6 ms/tick headless (assertion < 4 ms/tick).
Rendering frame rate of the new page was **not** measured (**[UNKNOWN]**).

## 1. Honest assessment of direction

E0–E2 produces a coherent natural ecosystem that is nice to look at, and it was built to the Phase 0 plan. But it implements the *ecosystem-first* reading of the brief:
the only visible actors are animals, there is no settlement, building, production, technology or progression, and the HUD is just "World Year" and a season.
That is a good *world layer* and the wrong *product*. Its value is the substrate a civilization stands on.

## 2. Component audit

| Component | File(s) | Verified behaviour | Reuse | Notes |
|---|---|---|---|---|
| **Keyed RNG** | `rng.js` | `keyed(seed, stream, id, tick, purpose)` pure hash; streams `worldgen climate ecology population species behavior visual`; order independent; no saved RNG state; test-proven independent of processing order | **Reuse as the shared RNG for all new code** | Legacy `S.R` is a stateful stream; legacy keeps it. New civilization code must use keyed streams |
| **Clock** | `clock.js` | One tick = one month; World Year `floor(t/12)+1`; month 0 early spring; `seasonOf=floor(m/3)`; playback 2 months/s; developer ×11 multiplier changes only ticks per second | **Reuse; already compatible with M1–M4** | Legacy: one step = one month, `year=floor(t/12)+1`, Spring first — **[VERIFIED] identical convention**. This makes a combined clock trivial |
| **Terrain** | `habitat.js` `terrainFor(seed)` | Calls legacy `createWorld(seed)` (80×80) and classifies tiles OPEN/MOUNT/FRESH/SEA/BEACH | **Reuse as is** — it already shares the M1–M4 terrain generator | Strongest existing integration point; both engines already see the same land |
| **Habitat grid** | `habitat.js` | 10×10 cells of 8×8 tiles; per-guild tile potentials `pot[g][tile]`; per-cell aggregates; 8-neighbour graph with permeability by medium; `cellBiome()` | **Reuse as the coarse "resource landscape"** | Tile potentials are exactly what civilization resource siting needs (where wood, forage, fibre, game can be harvested) |
| **Climate** | `climate.js` | Seasonal temperature, elevation lapse, sea damping, wet/dry oscillation, per-cell rain, snow accumulate/melt, soil moisture; drought emerges causally | **Reuse** | Legacy has events (drought, flood, wildfire) as probabilistic; climate drivers can replace them with causes. Needs a legacy-compatible event bridge |
| **Ecology** | `ecology.js`, `species.js` | 7 producer guilds + 20 founder consumer species; food web; type-III response; biomass and nutrient ledgers; migration; 20/20 species survive 500 years on 4 seeds; mass conserved | **Reuse as a resource supplier and consequence engine; keep separate from the civilization core** | Civilization draws from guild biomass (wood, forage, game, fish) and returns detritus/nutrient; harvest must be a *sink term*, not an overwrite |
| **Wildlife agents** | `agents.js` | Representative animals (≤460 cap; ~940 observed because of per-species caps) with behaviours idle/move/graze/rest/flee/chase/feed/scav; read-only | **Reuse the representative-agent *pattern*** (read-only, deterministic placement, LOD) | Civilization crowds already have the same pattern in `people.js`; unify the agent framework rather than keep two |
| **Procedural art** | `art.js` | shrubs, reeds, tufts, flowers, carcass; creature families (quad, bird, fish, insect, frog, crab) via `gfx.js` | **Reuse as the wildlife/vegetation sprite set** | Creature generator is the seed of a **species body-plan sprite generator** (see `SPECIES_ARCHITECTURE_SYSTEM.md` §9) |
| **Renderer** | `render.js` | Isometric: baked ground by season/moisture/snow; ops from ecology coverage; depth-ordered animals; sky, sun/moon, ranges, day/night grade, rain/snow; read-only; camera pan/zoom | **Do not carry forward as a second renderer.** Extract shared parts | It re-implements sky, day/night, weather, terrain bake that `render.js` (legacy) already has. Two parallel renderers is the largest duplication risk |
| **Persistence** | `store.js`, `sim.js snapshot/restore` | Separate IndexedDB `civilization-loop-evo` (store `world`, keys `active`/`backup`, schema 1, check hash); legacy DB untouched (browser-verified); `?seed=` different from saved is an unsaved preview | **Reuse the isolation concept**; the new species engine should own the `civilization-loop-evo` namespace or a successor | Do not write civilization state into the legacy DB |
| **Page/HUD** | `main.js`, `evo.html` | World Year + season; pause; pan/zoom; Shift+T developer ×11; autosave; `window.EVO` | **Replace/merge**: observer chrome must become a single page showing civilization HUD (see `TARGET_TECHNICAL_ARCHITECTURE.md` §8) | Speed selector rule: hidden developer acceleration only in the new engine |
| **Tests** | `tests/evo*.mjs` | Determinism, order independence, bounds, mass conservation, causal experiments, 500-year stability, save isolation, read-only renderer | **Keep and extend** | Harness style reusable for civilization tests |

## 2.5 Conflicts and duplications with M1–M4

| Concern | Legacy | E0–E2 | Resolution proposal |
|---|---|---|---|
| Trees/forest | `W.tree` (0..3 canopy per tile), `forestCover`, logging reduces; `clearedYear` | Tree guild biomass per cell; renderer derives tree sprites from coverage | Ecology owns *biomass*; `W.tree` becomes a derived tile view for rendering/logging; harvest writes to ecology (§5 of `TARGET_TECHNICAL_ARCHITECTURE.md`). **[PROPOSED]** |
| Water/fertility | `W.fert`, `W.waterDist`, farming arrays | Moisture `M`, nutrient index `Nu`, grass guild | Crops/fields consume `Nu` and occupy tiles (grass guild potential) |
| Events | Random disasters with conditions | Climate-driven drought/snow | Disasters become *consequences* of climate state; keep legacy probabilistic events untouched in the legacy engine |
| RNG | Stateful `S.R` | Keyed | Legacy keeps `S.R`; new core uses keyed only |
| Sky/weather/day-night | `render.js` | `evo/render.js` | One shared module |
| Animals | `art.js deerSprite/buffaloSprite/birdSprite` and ambient animals | 20 species with simulated populations | New engine uses E1 populations; legacy keeps its ambient animals |
| Crowd | `people.js` | `agents.js` | One agent layer |
| Persistence | DB `civilization-loop` (schema 4) | DB `civilization-loop-evo` (schema 1) | Remain separate; no migration of legacy saves |

## 3. What should NOT be carried forward

- The ecosystem-only HUD and product framing; the idea that *wildlife is the visible subject*.
- The standalone E3 plan (species evolution before civilization). Evolution returns later as a **cause of a new intelligent lineage** (see roadmap).
- A second, separate renderer and a second, separate page. (Keep `evo.html` only as a transitional development harness until the shared renderer exists.)
- Founder species roster as a *fixed* list of 20: it is test scaffolding. The intelligent species of a civilization must come from a definition (see `SPECIES_CIVILIZATION_MODEL.md`) that is at least partly authored per world, not from this list.

## 4. What limits E0–E2 for civilization purposes (verified gaps)

- No notion of *harvest* or *occupation*: the ecology cannot lose biomass to a settlement.
- Cell resolution is 8×8 tiles; civilization needs tile-level occupation (legacy arrays) and sub-tile structures.
- Habitat classes are surface-oriented (OPEN/MOUNT/FRESH/SEA/BEACH); no underground, canopy or deep-water volume model.
- Species are fixed founders; there is no heredity/traits yet (this is what E3 was to add).
- Wildlife agents are visual samples with no persistent identity beyond population counts (acceptable for crowds).

## 5. Verdict

Keep: keyed RNG, clock, terrain/habitat, climate, ecology-as-resource-supplier, creature/vegetation art, test harness, persistence isolation pattern.
Merge: renderer, agents, page/HUD, persistence namespace.
Do not extend as product: the ecosystem-only presentation.
