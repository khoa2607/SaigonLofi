# Implementation notes — C1a (shared core) and C1b (first non-human civilization)

What exists, concisely. Design intent lives in the other files of this folder; decisions in `docs/DECISIONS.md` (SC-n).

## C1a: the shared civilization core

| Layer | Files | Role |
|---|---|---|
| Core (species independent) | `src/core/model.js`, `src/core/env-grid.js` | Mechanisms only: cohorts and social units, needs and consumption, labour allocation, gathering, recipes, progressive construction, planning and stacking, links, advances, plateaus with hysteresis, decay, hazards, ruins, spoilage. Plain serialisable state, keyed randomness only |
| Profiles (data) | `src/species/human-ref.js`, `arboreal.js`, `index.js` | A profile = species definition (needs, labour methods, social unit, life history, mind) + content tables (resources, gather jobs, structures, recipes, links, advances, plateaus, plan rules, hazards, names, texts) |
| World integration | `src/civ/world.js`, `src/civ/world-env.js`, `src/evo/ecology.js` (`harvestGuild`, `depositDetritus`) | The evolutionary world plus one civilization, stepped together (world first, then civilization). The civilization changes the ecology only through harvest and deposit; both are in the biomass ledger |
| Tests | `tests/core.test.mjs`, `tests/core-fixtures.mjs`, `tests/golden/*` | Species-independence evidence, determinism, conservation, golden traces |

Boundaries: the core imports only the keyed RNG; it never imports profiles, the renderer, persistence or the legacy engine. The renderer reads civilization state and never writes it. The natural world (no civilization) is unchanged: same state, hash and saves.

**Environment interface** (implemented by `env-grid.js` for tests and `world-env.js` for the real world): `season()`, `weather()`, `anchor(medium)`, `sites(medium, x, y, r)`, `harvest(kind, x, y, r, amount, source)`, `deposit(kind, x, y, amount)`.

**Species-independence evidence:** a static scan finds no species, material, structure or era literal in `src/core`; the Human reference, a dummy species (water, digging, a different diet and social unit) and the arboreal species all run on the same unchanged core, and a species that lacks a construction method never builds the structures that need it.

**Golden traces:** `tests/golden/legacy-m1m4.json` guards the legacy Human engine exactly (seeds 10, 3, 7, 60 years); `human-ref.json` guards the Human reference on the core exactly. Re-record only on purpose: `node tests/golden/record.mjs`.

**Human reference tolerances (set once from the measured data):** population within ±30 % of the legacy engine at years 10/20/30 on seeds 10 and 3 (measured worst deviation 20 %); hamlet entered between World Year 10 and 25; farms and houses at year 30 within ±40 %. Seed 7 is excluded because the legacy engine loses its first band early, an event the reference does not model.

## Limitations of C1a
- The Human reference covers only the first three stages (camp, settlement, village) and renders nothing through the new page; full parity is C2.
- The core has one dominant civilization per world and no succession yet.
- Persistence of a civilization world is handled by `snapshotCivWorld`/`restoreCivWorld`; the page's save slot is added in C1b.
