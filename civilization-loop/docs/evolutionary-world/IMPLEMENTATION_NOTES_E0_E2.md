# Evolutionary world — implementation notes (E0 + E1 + E2)

> **Note (2026-11-22):** what exists for E0–E2. Next steps follow `docs/species-civilization-redesign/REVISED_IMPLEMENTATION_ROADMAP.md`, not the old E3.

Status of the first vertical slice. Design lives in the other files of this folder; this file records what exists.

**Launch:** serve `civilization-loop/` (`py -m http.server 8780`), open `http://localhost:8780/?world=evolutionary` (redirects to `evo.html`; other query parameters are kept).
The legacy engine stays the default at `http://localhost:8780/`.
Parameters: `seed`, `new` (replace the saved evolutionary world), `preview` (unsaved), `paused`, `time` (0..1 time of day), `diag`. Hidden keys: `Space` pause, `Shift+T` developer acceleration (~11x ticks per second, nothing else changes), `Shift+D` diagnostics.

## Code (`src/evo/`)
| File | Role |
|---|---|
| `rng.js` | keyed counter-based RNG (`keyed(seed, stream, id, tick, purpose)`): pure, order independent, no saved RNG state |
| `clock.js` | one tick = one month; World Year = floor(t/12)+1; playback 2 months/s; dev multiplier 11 |
| `species.js` | 7 producer guilds, 20 founder consumer species, diet matrix, habitat affinities |
| `habitat.js` | 10x10 habitat cells over the legacy 80x80 terrain, per-guild tile potentials, neighbour graph |
| `climate.js` | seasonal temperature, rain, snow, soil moisture, slow wet/dry cycles |
| `ecology.js` | growth, functional-response feeding, respiration, mortality, migration, decomposition; biomass and nutrient ledgers |
| `sim.js` | world creation (silent 60-year warm start), `stepEvo`, hash, snapshot/restore |
| `store.js` | separate IndexedDB `civilization-loop-evo` (legacy DB and localStorage untouched) |
| `art.js`, `agents.js`, `render.js` | E2: procedural sprites, representative wildlife (read-only), isometric renderer with day/night, weather, seasons |
| `main.js` | page loop, HUD (World Year + season only), autosave, `window.EVO` |

## Tests
`node tests/evo.test.mjs` (headless E1: determinism, order independence, bounds, mass conservation, food-web causality, climate, save/restore, 500-year stability on 4 seeds, speed);
`node tests/evo-browser.test.mjs [--shots]` (E0 + E2 in headless Chromium; `--shots` writes `docs/screenshots/evolutionary-world/e2/`).
Legacy: `tests/sim.test.mjs`, `tests/browser.test.mjs` (the latter is timing-sensitive under load: re-run before suspecting a regression).

## Known limitations
- No evolution, speciation, intelligence or civilization (E3+ not started). Species are fixed founders.
- Representative animals are a visual sample of the monthly populations; kills/feeding are drawn from simulated flows, individuals are not simulated.
- Rare predators (pike, heron) stay at very low numbers; vegetation density is a visual function of ecological coverage.
- Music is not implemented for this world yet. English only.
