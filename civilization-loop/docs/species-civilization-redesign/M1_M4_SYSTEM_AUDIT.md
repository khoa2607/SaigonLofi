# M1–M4 system audit (from source)

All facts below were read from `src/*.js` in the working tree on 2026-11-22 (branch `feature/civilization-first-prototype`, HEAD `29c0866`, which contains only M1; M2–M4 are uncommitted).
Line counts are physical lines; the code is dense, so bytes are given where lines understate size. "era refs" is an approximate regular-expression count of the token `era`
(a measure of coupling, not an exact count of decisions).

## 0. Size and coupling

| File | Lines | Bytes | era refs | Role |
|---|---:|---:|---:|---|
| `sim.js` | 875 | 77,255 | 193 | Civilization simulation (economy, buildings, era/stage logic, events, collapse, succession, save/restore) |
| `render.js` | 641 | 73,011 | 57 | Renderer (terrain bake, depth-ordered ops, buildings, shadows, sky, weather, shows) |
| `art-bld.js` | 557 | 63,501 | 21 | Procedural buildings: 64 hand-authored designs `D['type/era']` |
| `art.js` | 331 | 32,036 | 35 | Ground, mountains, trees, props, **human people sprites**, animals |
| `traffic.js` | 247 | 24,040 | 36 | Cars, trains, ships, aircraft, flying cars, drones on roads/rails |
| `main.js` | 231 | 22,583 | 39 | Page, HUD, modals, persistence UI, developer showcase |
| `people.js` | 202 | 20,963 | 51 | Representative crowd (routes, activities) |
| `plan.js` | 186 | — | — | City plan generator (zones, blocks, roads), per-generation parameters |
| `gfx.js` | 180 | — | — | Pixel/iso sprite engine |
| `art-veh.js` | 88 | 14,306 | 3 | Vehicle sprites carts → flying cars, boats, ships |
| `holo.js` | 134 | — | — | Holograms |
| `world.js` | 131 | 10,850 | 3 | 80×80 terrain generator and per-tile memory arrays |
| `store.js` | 82 | 6,091 | 0 | IndexedDB persistence |
| `life.js` | 65 | 7,320 | 17 | Daily schedules |
| `buildings.js` | 52 | 5,209 | 13 | Building catalogue |
| `eras.js` | 37 | 3,119 | 7 | The seven eras and every per-era constant table |
| `rng.js` | 18 | 1,193 | 0 | Seeded stream + hash noise |

About **475** `era` token references across 12 files; `sim.js` alone has ~193. The era index is a pervasive coupling, not a label in one place.
Tests (last run in this audit session, no source changed since): `tests/sim.test.mjs` 82 PASS lines / 0 FAIL; `tests/browser.test.mjs` 72 PASS lines / 0 FAIL on the last full run (PASS lines include the final summary line).
Two earlier browser runs in the same session had 2 and 4 failures in timing-sensitive checks (train/track positions, new-world dialogs) with different checks failing each time; the third run was clean. **[PARTIAL]** — treated as flaky, cause not investigated.

Classification key used below: **A** reusable without change · **B** reusable after abstraction · **C** requires species-specific replacement · **D** must be redesigned · **E** safe to retire only after replacement is verified.

## 1. System-by-system

| System | What it does (verified) | Hidden human / era assumptions found | Class |
|---|---|---|---|
| **Tick loop** `step(S)` | One tick = one month; `year = floor(t/12)+1`; fixed order: `economy` → `decay` → `events` → annual/festival → remnant check → end/gap/newcomers; `world.ver++` | Order is hard-coded; economy runs only while `civ.status==='living'` | B |
| **Clock/seasons** | `month = t % 12`; `seasonOf = floor(m/3)`; Spring first | Same convention as E0 clock (`src/evo/clock.js`) | A |
| **RNG** `rng.js`, `S.R` | One stateful seeded stream per world (`S.R`) plus pure `hash2/vnoise` | Stateful stream makes results depend on call order; fine for legacy, not for new code | B (new code should use keyed streams) |
| **Population** | A single scalar `S.pop`; births/deaths/migration `S.flow`; `civ.peak`; remnant logic (<5 people for 36 months → scatter) | One undifferentiated population; no age/sex/caste/lineage; "people" assumed individually housed | C (needs species social units) |
| **Individual NPCs** `people.js`/`life.js` | **Representative** agents (not one per citizen): count derived from pop; routes over the road graph; 24 activities (`fire hunt gather farm carry market craft build temple fish walk talk commute factory station shop office park cafe promenade robot skywalk nightlife plaza`); 8 hour-buckets of a human working day; per-era outdoors share and activity mix | Human diurnal day, commuting, office/shop/cafe; `walkRoad` requires road surface; bipedal ground walking only | B for the agent/LOD design, C for schedules and activities |
| **Human body/sprites** `art.js personSprites` | 9×16 biped, poses idle/walk/work/carry/sit/talk/cheer/fish; `DRESS[era]`, `SKIN[4]`, `HAIR[5]`; load/tool by era (meat→basket→parcel; stick→hoe→hammer) | Entire body plan, dress and tools are human | C |
| **Building catalogue** `buildings.js` | 17 types (`shelter house farm storage well workshop market academy temple apartment factory station office tower landmark park port`) with footprint, `cap`/`capE[era]`, `cost{wood,stone}`, `work`, `minEra/maxEra`; per-era `NAMES`; `COST_MUL`, `WORK_MUL` | Human functions and Earth-historical names ("pagoda temple", "rice paddy", "television tower"); footprints on a ground grid (2×2 lots, 4×4 blocks, 3×3 fields) | D (function layer is reusable; the list is not) |
| **Economy** `economy()`,`allocate()` | Resources `food/wood/stone` (+caps); housing occupancy fill order; water from wells/mains; trade/imports by era + rail/highway/airport/port capacity; allocation of workers to farm/gather/wood/stone/build/maint; strain; `K` (knowledge) accrued by population | Three fixed resources; cold requires heat (`HEAT_WOOD`, `sat.cold`); farming is the food path; imports modelled only via human transport infrastructure | B (mechanisms) / C (resource set, needs, production chains) |
| **Production** | Factories output building materials (`FACTORY_OUT[era]`); logging/quarry capacity per era (`LOG_CAP`, `QUARRY_CAP`) | Industry is an era table, not a production graph | D |
| **Technology** | A single scalar `K` with thresholds `K_NEED=[0,0,60,520,2400,8000,22000]`; `unlocked{farming,storage,workshop,well}`; `civ.drive` (appetite for invention, 0.5–1.5) | One-dimensional, one linear ladder | D |
| **Stage logic** `evaluateStage` | 7 stages `Foraging Camp … Megacity` from pop + building counts | Thresholds of human settlement size | D |
| **Era logic** `eraConditions/evaluateEra/setEra` | Era n needs pop, K, and specific infrastructure (farming, workshops, factories ≥2, rail ≥20 + station, offices ≥4, towers ≥2 + landmark); advances after 6 months of conditions; regresses after 24 months of hardship; `ERA_TEXT` narrative per era | Fixed historical ladder ending in "Cyberpunk" | D → E (retire only after progression framework verified) |
| **Settlement planning** `plan.js` | Zones `WILD AGRI RES COM IND DOWN TRANS PARK AIR`; morphologies `grid organic river port industrial vertical`; 4×4 blocks, 2×2 lots; roads; per-generation `planParams` (stored in `S.civ.plan`, never re-planned on load); `planFingerprint`, `jaccard` to check generations differ | Zoning is modern-human land-use; street grid is the organizing primitive; layout is planar | B (the plan-as-stored-parameters idea and generation-to-generation variety) / C (the zones and morphologies) |
| **Building placement** `findSite/lotScore/canPlace` | Scores lots by zone, distance to centre, water, fertility; requires `W.ground[t]===G.GRASS`; 'waiting' land while old buildings are pulled down | Ground-surface only; grass-only footprint | C |
| **Construction** `construct()` | Builders-per-project `BUILDERS[era]`, progress from allocated worker-months, resources paid as it progresses; stall/cancel logic; sprites are *sliced by completion* so buildings visibly rise | Worker count and materials are human-industrial | B (progress/slice mechanic is excellent and species-neutral) |
| **Infrastructure** `infrastructure()` | Road surface level 1–7 by era; rail 1/2 (ground/elevated), highways, bridges, airport apron, docks; `S.infra{rail,hwy,apt,elevated,dock}`; transport capacity feeds imports | All surface-bound, wheeled/rail/air for humans | C |
| **Decay/ruins** `decay/maintain/collapse` | Condition decays; abandoned buildings become ruins with memory in `W.ruin*`; vegetation regrows; ruins reusable as salvage (`ruinWood/ruinStone`) | Salvage in wood/stone only | B |
| **Events** | Drought, flood, wildfire, plague, boom, crisis, festivals; milestones | Plague/festival assume human society | B |
| **Collapse** `endCivilization` | Pop ≤0.5 → `status:'gap'`; buildings abandoned/ruined; `gapLeft` 12×(10–20 yr for fallen city, 3–6 for failed band) | Collapse is only "population reaches zero" | B (needs causes/kinds) |
| **Succession** `newcomers()` | After the gap a new people arrives (pop 14–20, K inherited at 0.35×, `civ.n+1`, new `planParams`), shelters in the ancestral **cave**, may settle near most substantial ruins, knows farming if old fields exist | Always the same kind of arrivals (same species); fixed cave start; fixed gap timer rather than ecological cause | B (inheritance mechanism) / D (who arrives and when) |
| **World/terrain** `world.js` | 80×80; ground classes only `GRASS WATER ROCK MOUNT`; height levels; river, delta, sea (`coastY`, `sea`, `seaDist`), cave, waterfall, quarry hills; tile memory arrays: `road wear rail hwy bridge apt farmed ruin* quarried mined tunnel height0 roadGen flood burnt clearedYear tree` | **Surface-only 2D heightmap**: no underground volume, no canopy/aerial layer, no depth below water. `cave` at a fixed tile | B (arrays are excellent history memory; layers missing for non-surface species) |
| **Original vs modified land** | `originalWorld(seed)` is read-only; plans are made on it; human changes persist (`height0`,`mined`,`tunnel`,`roadGen`) | — | A |
| **Traffic** `traffic.js` | Cars (lights/signals), trains on laid track, ships, aircraft, flying cars, drones, pedestrians | Wheels, rails, runways, ports | C/E |
| **Renderer** `render.js` | Tile-op lists in depth order; terrain bake; buildings drawn sliced; emissive lights + bloom; shadows; reflections; sky/day-night/weather; shows (holograms, lasers, fireworks) | ~57 era refs; building sprite lookup keyed by `type/era`; people drawn from `personSprites` | B |
| **Sprite engine** `gfx.js` | z-buffered iso boxes, height-field roofs, cylinders, emissive frames, construction cut, ruin jag, wear/vines, outline | None found | A |
| **Building art** `art-bld.js` | 64 hand-designed `D['type/era']` generators (roof grammars: hip, gable, pagoda, sawtooth, dome…) | Human architecture; East-Asian flavours (pagoda, stilt/thatch/bamboo) | E (keep as the *Human* style family; do not extend) |
| **Vehicle art** `art-veh.js` | carts, carriages, trucks, trains, boats, ships | Human transport | E |
| **Holograms/shows** `holo.js` | Face/dancer/koi etc. holograms | Late-human culture; could be generic "light display" | B |
| **Persistence** `store.js` | IndexedDB `civilization-loop`: stores `worlds` (`active`,`backup` rotation in one transaction) and `quarantine`; record `{schema,savedAt,seq,seed,N,check,state,view}`; `validate()` recomputes state hash; `SAVE_SCHEMA` 4 (3 migrates); legacy localStorage keys never deleted | Engine-neutral container, but `validate` restores through `sim.js` | A/B |
| **Observer UI** `main.js` | HUD with Food/Wood/Stone, era name, 7-stage track, timeline, speed selector, save-state UI, modals (New World confirm), developer showcase `?era=1..7` | Human-economy HUD; speed selector (legacy) | B |
| **Tests** | `tests/sim.test.mjs` (81 checks), `tests/browser.test.mjs` (71 checks; isolated profiles, refresh/reopen persistence) | Encode era behaviour | A for protecting legacy; golden source for the generalization parity tests |

## 2. Where human assumptions hide (not just sprites)

Found by reading, not by variable names:

1. **A single scalar population housed in `dwelling` buildings that have `cap`** — assumes individuals live in discrete shelters (swarm, colony, school or herd societies do not).
2. **Resource set `food/wood/stone`** — wood and stone are *the* construction and heating materials; there is no notion of silk, clay, resin, excavation spoil, coral, ice, mineral nutrients, light, heat from other sources.
3. **`sat.cold` and `HEAT_WOOD`** — all citizens need external heat.
4. **`K` accumulates from population** — knowledge scales with headcount, not with transmission mode, memory, or longevity.
5. **Housing fill order "nearest to the centre first"** — assumes a single walkable centre.
6. **`walkRoad`/`road` arrays** — mobility is a surface path; the renderer's depth order and the `traffic` graph assume ground-level ordering.
7. **`canPlace` requires `G.GRASS` and a flat free footprint** — construction is always on the surface.
8. **Lots/blocks** (2×2, 4×4) and zones (residential/commercial/industrial/downtown) — modern land-use planning.
9. **Succession always uses the ancestral cave** (`W.cave`) as the shelter — a human-hunter assumption, and one fixed tile.
10. **Collapse = pop→0**; succession on a timer from `gapLeft`.
11. **HUD/text**: narratives mention hunters, rice, pagoda, television tower; `civName` generates human-sounding syllable names.
12. **Day schedule buckets** — a diurnal 8-bucket working day with commuting.
13. **`stage` vs `era`** are two parallel human ladders (7 stage names + 7 era names) both used by UI and sim.
14. **Terrain classes** have no representation for canopy, underground, shallows/deep water as habitable building zones.

## 3. What is strong and must be preserved

- The **layered "civilization decides, visuals show"** split (and DOM-free Node-testable simulation).
- **Visible construction/destruction** (sliced sprites, scaffolds, ruin shells), ruins with memory, vegetation reclaiming land.
- **World memory arrays** that make consequences persistent (floods, burns, mined levels, `roadGen` generations, `farmedYear`).
- **Stored per-generation plans** (`S.civ.plan`), never re-planned on load; `planFingerprint`/`jaccard` to verify generations differ.
- **Representative-agent LOD** for crowds (no per-citizen AI).
- **Persistence safety**: atomic backup rotation, hash validation, quarantine, never overwrite silently, explicit confirmed New World.
- **Test culture**: deterministic Node tests + isolated-profile browser tests, state hashes.
- **The sprite engine** (`gfx.js`) — already species-neutral.

## 4. Verdict

M1–M4 is a complete, polished civilization experience whose **mechanisms** are mostly generalizable and whose **content tables** (eras, building list, resources, schedules,
sprites, vehicles) are human. The correct migration is to **lift the mechanisms into a species-parameterized core** and demote the human content to one *profile* of that core
(see `TARGET_TECHNICAL_ARCHITECTURE.md`, `MIGRATION_AND_PRESERVATION_PLAN.md`).
