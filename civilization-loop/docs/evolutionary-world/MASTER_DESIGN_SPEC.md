# Evolutionary World: master design specification

> **Partly superseded (2026-11-22):** locked rule L1 (seven eras removed as a progression model) is replaced by species-driven progression, SC-5 in `docs/DECISIONS.md`; the roadmap E3–E11 is superseded by SC-12/SC-14. Kept as history.

Status of this document set: **Phase 0 (design only), 2026-11-22.** Nothing described here is implemented. The existing M1-M4 implementation is untouched.
Tags used in all documents of this folder: **[LOCKED]** an owner decision from the Phase 0 brief; **[PROPOSED]** my recommendation, open to change;
**[OPEN]** unresolved (see `OPEN_DECISIONS.md`).

Document set: `MASTER_DESIGN_SPEC` (this file) · `ECOSYSTEM_SPEC` · `SPECIES_EVOLUTION_SPEC` · `CIVILIZATION_SPEC` · `TECHNOLOGY_ARCHITECTURE_SPEC` ·
`WORLD_HISTORY_SPEC` · `OBSERVER_EXPERIENCE_SPEC` · `TECHNICAL_ARCHITECTURE` · `LEGACY_MIGRATION_PLAN` · `IMPLEMENTATION_ROADMAP` · `OPEN_DECISIONS`.

## 1. The product

Civilization Loop becomes **an autonomous, cinematic, evolutionary living-world simulation**. A world of ecosystems, wildlife, evolving species, emerging
intelligence, civilizations, architecture, technology, collapse, extinction and ecological succession runs by itself. The person watching is an
**observer**. It is not a human-history simulator, not a god game and not a management game. The experience stays what the Saigon Lofi reference
promises: open it, see a beautiful living world, listen to music, notice daily life, and slowly discover that something unexpected has changed.

> **[LOCKED] "The world evolves independently. The player watches."**

## 2. Locked decisions (the contract)

| # | Decision | Where it is specified |
|---|---|---|
| L1 | The seven historical eras are removed as a progression model (no mandatory Prehistoric ... Cyberpunk, no 1980s role, no seven-stage timeline). Existing visuals may survive as reusable assets only. | Tech/Architecture §1, Legacy plan §3 |
| L2 | One dominant intelligent species per civilization at a time; other species stay wildlife. The system stays extensible but does not implement competing civilizations. | Civilization §2 |
| L3 | Species replacement, not branching civilizations: a successor is an independent lineage, never automatically the previous species. Wildlife evolves continuously. Collapse and extinction are different events. | Species §6-7 |
| L4 | Intelligence develops gradually from several independent capabilities; no single number, no instant threshold. | Species §4-5 |
| L5 | Earth-inspired founder lineages (mammals, birds, reptiles, amphibians, fish, insects, other invertebrates); evolution may produce coherent fictional species. | Species §2-3 |
| L6 | No universal humanoid body: body plan drives movement, manipulation, tool use, construction, social behaviour and architecture. | Species §2, Technology §3 |
| L7 | Architecture is genuinely different between civilizations, even of one species: it emerges from `biology + environment + resources + technology + culture + history`, not from templates. | Technology §2 |
| L8 | Cinematic pacing: about 30-60 minutes of observable development at normal speed (an experience target, not a quota); developer-only acceleration (about 10-12x, `Shift+T`) uses identical rules; evolutionary time is separate from simulation speed. | Technical §4 |
| L9 | Pure observer: pan, zoom, pause, inspect, read history, music and volume. No creating, selecting, steering, building, giving, destroying, forcing or weather control. | Observer §1 |
| L10 | Rich ecosystem: food webs, producers, herbivores, carnivores, omnivores, scavengers, decomposers, population dynamics, migration, succession; population-level simulation plus representative visible agents. | Ecosystem |
| L11 | The original geography is fixed (mountains, river, coast, sea, cave, waterfall, valley); civilization and environmental changes persist (mining, deforestation, river works, tunnels, quarries, dams). Later civilizations inherit consequences, not city plans. | History §5 |
| L12 | Infrastructure is not permanent: maintained, abandoned, overgrown, dismantled, buried, collapsed, reused, preserved. Species decide what infrastructure they need (no assumed roads or railways). | Technology §5 |
| L13 | World Year never resets. World Year, Civilization Generation, Species Identity, Civilization Identity and Biological Lineage are separate concepts. | History §1 |
| L14 | The IndexedDB persistence system is preserved wherever feasible, extended with a versioned migration; legacy worlds are never silently destroyed. | Technical §8, Legacy plan |

## 3. What "evolutionary world" means in one page

1. **A natural world comes first.** A new world starts with a working ecosystem (grass, shrubs, forest, wetlands, rivers, sea) and a few dozen founder
   species. There is no prebuilt civilization.
2. **Populations live by flows.** Biomass moves up the food web; births, deaths, migration and disease follow food, habitat, competition and predators
   (Ecosystem spec). Seasons, rain, drought, floods and fires have causes.
3. **Species change.** Each species carries heritable traits and a body plan. Selection (computed from how well the trait works in the current ecosystem),
   mutation and drift change them over generations; isolated populations may split into new species; others go extinct (Species spec).
4. **Intelligence accumulates.** Cognition, memory, learning, social learning, communication, cooperation, problem solving, manipulation, tool use, planning
   and cultural transmission each evolve separately. Behaviour that the observer can see appears first: caching food, cracking nuts with stones, building
   better shelters, gathering at fixed places (Species spec §5).
5. **Civilization is a state a species can enter and leave.** When capabilities, cooperation, stable surplus, cultural retention and a way to modify the
   environment hold together long enough, a *society* forms: it chooses settlements, stores, builds, develops technology along independent axes and
   leaves structures (Civilization spec). It can decline and collapse while the species lives on.
6. **Architecture is generated from the situation**, not picked from a list (Technology spec).
7. **History is the world's memory**: geography, scars, ruins, registers of species and civilizations (History spec).
8. **The observer is a documentary viewer** with a calm interface and an encyclopedia (Observer spec).

## 4. Product-level principles [PROPOSED, binding for design]

- **Cause before effect.** Every visible event (a fire, an extinction, a new species, a collapse) traces to simulated state; no random decoration.
  The existing M4 rule "events come from the world, not a timer" carries over.
- **Gradual, legible change.** Intermediate states must be observable. Visible adaptations change sprites (size, colour, pattern, limb use); behaviours
  appear before institutions; institutions before cities.
- **Population-level truth, representative visuals.** The simulation tracks populations (floats per habitat cell); the screen shows a readable subset of
  representatives chosen deterministically from them (as M3/M4 already do for people).
- **Determinism.** Everything is reproducible from the world seed plus the saved state; a refresh never reinvents a species or a plan.
- **No dead time and no spectacle spam.** The M4 pacing rules (observable event every few seconds at the fastest speed, short empty periods) are kept.
  A world without civilization is not "empty": it is the ecosystem show.
- **Cozy tone.** No gore; death and extinction are shown as quiet disappearance, covered remains and records, as Holdfast does.
- **Species-neutral language everywhere in code and UI**: "individual", "dwelling", "path", not "person", "house", "road" unless the species-specific
  generator produced those.

## 5. What is deliberately NOT in scope

Multiple simultaneous civilizations; player-controlled anything; combat as a mechanic; a tech tree with fixed order; a campaign; scores and objectives;
network features; a rewrite of the pixel renderer (the sprite engine is extended, not replaced); any PixelLab or external art service (project rule R-03).

## 6. Acceptance outcomes (testable)

The 21 outcomes of Phase 0 §13 are mapped to milestone tests in `IMPLEMENTATION_ROADMAP.md` §3 (each outcome has at least one deterministic simulation
test or a browser check).

## 7. Relationship to existing project documents

The M1-M4 documents (`PROJECT_VISION`, `REQUIREMENTS`, `DECISIONS` D-001..D-036, `CIVILIZATION_SIMULATION`, ...) stay unchanged and valid for the
legacy engine. Where they conflict with this set, **this set supersedes them for the new engine**; the conflicts are listed in
`LEGACY_MIGRATION_PLAN.md` §6 so they can be recorded in `DECISIONS.md` when the owner approves the design.
