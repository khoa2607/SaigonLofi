# Decisions

Format per entry: **Decision · Reasoning · Alternatives considered · Status · Date.**
Status values: Accepted (user-confirmed), Adopted (made by Claude, open to user review), Pending, Superseded.

## D-001 Independent project, repo and `main` branch
- **Decision:** Civilization Loop lives in its own folder with its own Git repository and `main`; no shared repo, branches or files with Holdfast, Tây Du Ký or Saigon Lofi.
- **Reasoning:** Tây Du Ký is still in development and must be protected; the user wants a standalone project; avoids scope bleed from previous work.
- **Alternatives:** a subfolder/branch of an existing repo (rejected — risks modifying existing projects).
- **Status:** Accepted (explicit user requirement). **Date:** 2026-11-21.

## D-002 Documentation before implementation
- **Decision:** Phase 0 produces documentation only; no code, no dependencies, no prototype until the user starts Phase 1.
- **Reasoning:** prevent scope drift; capture the vision durably.
- **Alternatives:** start a prototype alongside the docs (rejected by the user).
- **Status:** Accepted. **Date:** 2026-11-21.

## D-003 Procedural pixel art in code; no PixelLab
- **Decision:** all art generated programmatically; no external sprite-generation service.
- **Reasoning:** user requirement; keeps the project self-contained and cost-free.
- **Alternatives:** PixelLab / AI-generated sprites (rejected by the user); hand-made sprite sheets (not chosen; hundreds of assets per era do not scale).
- **Status:** Accepted. **Date:** 2026-11-21.

## D-004 Two-layer simulation (civilization vs visual)
- **Decision:** a Civilization Simulation decides what happens; a Visual Simulation shows it. No heavyweight per-NPC AI.
- **Reasoning:** keeps long-term history tractable and performance suitable for a browser.
- **Alternatives:** full agent-based simulation of every person (rejected by the user); pure visual loop with no real state (rejected: not a simulation).
- **Status:** Accepted. **Date:** 2026-11-21.

## D-005 Tagged documentation (CONFIRMED / DIRECTION / IDEA / FUTURE / OPEN)
- **Decision:** every statement of intent carries a status tag; ideas live in `IDEA_BACKLOG.md` and are never deleted.
- **Reasoning:** the user wants brainstorming kept distinct from requirements to avoid scope drift.
- **Alternatives:** untagged prose (risks promoting ideas to requirements silently).
- **Status:** Adopted. **Date:** 2026-11-21.

## D-006 Technology axes instead of a single era ladder (simulation model)
- **Decision (proposal):** model technology as several axes; the displayed era is derived.
- **Reasoning:** supports skipping, stagnation and alternative branches (CONFIRMED requirement) and inheritance accelerating one axis.
- **Alternatives:** a linear era counter (simple but contradicts branching); authored branch archetypes only.
- **Status:** Pending (direction only; revisit in Phase 2). **Date:** 2026-11-21.

## D-007 Location: a directory inside the SaigonLofi repository
- **Decision:** the project lives in `civilization-loop/` at the root of the existing SaigonLofi GitHub repository, on branch `feature/civilization-first-prototype`, fully self-contained. Supersedes D-001's "own repository" for now.
- **Reasoning:** the owner must retrieve the overnight work from another computer; only this repository is reachable from the cloud session.
- **Alternatives:** a separate repository (not reachable from this session); a bundle file (not durable). A later move to its own repository is a simple `git subtree split`.
- **Status:** Accepted (owner's explicit instruction). **Date:** 2026-11-22.

## D-008 Rendering: Canvas 2D, plain ES modules, zero dependencies
- **Decision:** one 2D canvas at low resolution, upscaled by an integer factor with nearest-neighbour; sprites generated at load; no framework, no bundler.
- **Reasoning:** the scene is 2,304 tiles plus a few hundred objects; measured frame cost is far below budget (see `PROTOTYPE.md`); full control of per-pixel painters; nothing to install.
- **Alternatives:** PixiJS (adds a dependency for a scale we do not need yet); WebGL (more effort). Keep the draw interface narrow so it can be swapped if later maps are much larger.
- **Status:** Adopted (owner asked for a quick decision). Revisit if maps exceed ~200x200 tiles. **Date:** 2026-11-22. Re-evaluated with a benchmark for the seven-stage renderer: see D-014.

## D-009 One simulation step = one month; fixed-step, frame-rate independent
- **Decision:** the civilization simulation advances in whole months, driven by a real-time accumulator (2 / 8 / 30 steps per second for normal / fast / very fast); rendering interpolates nothing and never feeds back. Seeded RNG only.
- **Reasoning:** seasons matter (harvest, winter heating); months keep numbers small; determinism enables tests (`tests/sim.test.mjs` checks that uneven batching gives identical results).
- **Alternatives:** daily steps (too fine), yearly steps (loses seasons). **Status:** Adopted. **Date:** 2026-11-22.

## D-010 The world arrays are the memory
- **Decision:** all history is stored in per-tile arrays (trees, clearedYear, burnt, flood, road, farmed, ruin, lastBld, ...) plus an append-only building registry. Nothing is reset when the civilization changes.
- **Reasoning:** makes "historical inheritance" a property of the data rather than scripted content, and gives the inspector and later Archaeology view their source.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-011 Development is condition-driven; decline emerges from pressures
- **Decision:** unlocks (farming, storage, workshop, well) fire on conditions (food stress, population, inherited ruins); stage is derived from population and building mix with hysteresis; decline comes from deforestation, soil exhaustion, disasters and plague, not from a timer.
- **Status:** Adopted. **Date:** 2026-11-22.

## Pending decisions (to resolve with research and the user)
| ID | Question | When |
|---|---|---|
| P-01 | ~~Rendering technology~~ — decided, see D-008 | done |
| P-02 | Isometric tile size / projection ratio and pixel scale | Phase 1 start |
| P-03 | ~~Build tooling~~ — no build, see D-008 | done |
| P-04 | UI languages (VI/EN?) | before UI shell |
| P-05 | Target devices (desktop first? phone?) | Phase 1 start |
| P-06 | Map size; fixed vs seeded-procedural vs presets | Phase 1 |
| P-07 | Persistence format and "return later" catch-up model | Phase 2 |
| P-08 | How a new civilization emerges (survivors, migrants, re-emergence) | Phase 4 |
| P-09 | Whether the viewer may nudge history | Phase 2 |
| P-10 | Hosting/deployment | before sharing |

---
Entries D-012 to D-019 come from the owner's brief of 2026-11-22, "Major visual and simulation evolution" (seven visible stages, districts, transport, UI; see `REQUIREMENTS.md` R-50..R-58).

## D-012 Seven visible civilization stages, entered by conditions
> Scope: legacy engine and Human profile only (see SC-5).
- **Decision:** the era framework becomes seven implemented stages: Prehistoric, Early Settlement, Ancient/Medieval, Industrial, 1980s, Modern Metropolis, Cyberpunk 2088 (`src/eras.js`). A civilization accumulates **knowledge** (population, stability, food, workshops, schools, markets, offices; scaled by a per-civilization **drive**) and enters the next stage only when that stage's conditions hold for six months: population, knowledge and stage-specific infrastructure (for example the 1980s need factories, a railway and a station; 2088 needs towers and a landmark). It slips back after two hard years. Every building keeps the era it was built in, so old and new architecture coexist.
- **Reasoning:** the owner requires a visible evolution to 2088 that is not timer-driven; conditions keep it a simulation, and the drive trait makes worlds diverge (some stagnate for centuries, some industrialise early).
- **Alternatives:** D-006 technology axes (still the long-term direction; one knowledge pool is the simpler first implementation); a timer (rejected by the owner).
- **Status:** Adopted. **Date:** 2026-11-22.

## D-013 A land-use plan derived from the terrain (districts, street grid, corridors)
- **Decision:** `src/plan.js` derives a fixed plan from the geography: farmland on the western floodplain; on the eastern plain a 5-tile street grid of 4x4 blocks split into 2x2 lots; districts by position (downtown around the first settlement, commercial along the avenues, an industrial belt along the industrial railway, residential elsewhere, a station block, parks at the water); corridors for two avenues, two railways, an elevated highway and an airport. The simulation decides what is built where and when; the plan only reserves land. Skyline types (towers, landmarks) are restricted to downtown and commercial blocks and redevelop old buildings rather than sprawl.
- **Reasoning:** the owner wants coherent districts (farmland on one side, the city on the other) and no skyscrapers among primitive farms. A plan derived from terrain is deterministic and needs no storage.
- **Alternatives:** emergent zoning from land values (more code, harder to keep legible); free placement (the prototype's scattered look, rejected).
- **Status:** Adopted. **Date:** 2026-11-22.

## D-014 Renderer: stay on Canvas 2D, rebuilt for large scenes (benchmarked)
- **Decision:** keep Canvas 2D and plain ES modules (D-008) with a new pipeline: the terrain (ground by era, mountains, cave, waterfall) is baked into one canvas and rebuilt only when the land changes; objects are drawn in iso depth order and multi-tile buildings are cut into half-tile columns so agents in front of a tower sort correctly; a separate **emissive layer** (windows, lamps, neon, holograms) is erased by every opaque object drawn in front of it, added after the time-of-day grade and given a two-level bloom; the sky has time-of-day gradients and parallax ranges (a distant skyline in 2088). Zoom glides to integer scales, so pixels are crisp when settled.
- **Benchmark (headless Chromium, software rasteriser, 1920x1080, scale 2; `tests/browser.test.mjs`):** median / p95 frame time: Prehistoric 2.3 / 2.6 ms, Industrial 16 / 37 ms, Modern 22 / 44 ms, Cyberpunk at night 26 / 47 ms (1,300 to 1,600 draw calls). A GPU-backed browser is several times faster. This meets an ambient 30-60 fps target without a WebGL dependency.
- **Alternatives:** PixiJS/WebGL (faster batching, but a dependency and a different crispness workflow; not needed at these numbers); Three.js with an orthographic camera (a 3D pipeline for a 2D pixel-art look). Revisit if maps grow beyond about 100x100 tiles or effects need shaders.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-015 A larger valley with relief (64x64), one geography for every era
- **Decision:** the map grows from 48x48 to 64x64 tiles and gains a mountain range with height levels, a cave at its foot (the first home, later an archaeological site), a mountain stream that falls as a waterfall into the river, a lake, quarry hills and forest. Every era uses this same geography.
- **Reasoning:** the owner asks for caves, waterfalls and room for a metropolis with districts.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-016 Transport is infrastructure the simulation builds, and trade depends on it
- **Decision:** streets are laid beside buildings and along the avenues, their surface upgraded each era (path, dirt, cobbles, macadam, asphalt, modern, smart street); river crossings are rebuilt each era (wood, stone arch, iron truss, concrete, cable-stayed, neon); railways are laid tile by tile from the station in the industrial era and raised onto viaducts in the modern era; a modern city builds the highway and the airport. Imports of food and materials are a capacity of this infrastructure (rail, station, highway, airport, skyport), which limits how large a city can grow. The Visual Simulation drives vehicles on the actual road graph (lanes, traffic lights at junctions, through-traffic entering and leaving at the edges), trains on laid track (stopping at the station), boats on the river, aircraft on the runway and in the sky, flying cars in air corridors above the avenues, drones around towers and shuttles from the skyport.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-017 The developer stage selector uses the simulation's own planner
- **Decision:** `developTo(S, era)` (`?era=1..7`, the STAGE panel shown with `?dev` or the backtick key, Shift+1..7) builds the showcase world (seed 10) up to a stage by running the normal planner, renewal and infrastructure rules with instant construction at a typical population for that stage, then hands the world back to the normal simulation.
- **Reasoning:** the owner must be able to inspect every stage at once; sharing the planner means the showcase shows what the rules build, not a hand-made diorama. The normal simulation still evolves by its own rules: seed 10's first civilization reaches 2088 by itself around year 271 (`tests/sim.test.mjs`).
- **Status:** Adopted. **Date:** 2026-11-22.

## D-018 Late-civilization strain and the end of a cycle
- **Decision:** from the industrial era a civilization accumulates **strain** (time spent in advanced eras, pollution, lost forest). Strain deepens crises (financial crash, pandemic, grid failure, unrest) and, past a threshold, lowers births and starts an exodus; the decline runs down through the eras to abandonment. Newcomers shelter in the ancestral cave, do not move into buildings beyond their understanding, and start with knowledge recovered from the ruins (D-010 inheritance).
- **Reasoning:** CONFIRMED vision: collapse is a process and the loop repeats; without it a 2088 city would last forever.
- **Status:** Adopted (first implementation; the other collapse scenarios of `CIVILIZATION_SIMULATION.md` §7 are still to be built). **Date:** 2026-11-22.

## D-019 Calm UI: the world takes over 90% of the screen
- **Decision:** one compact era plate (era, year, civilization, population, three small figures, a stability bar, a seven-step era track), a slim control bar (pause, speeds, zoom, recentre, chronicle, timeline, fullscreen, world menu), the chronicle and timeline hidden until asked for, tile inspection on click, a toast when an era begins. Measured: the visible UI covers 4.6% of a 1280x800 screen.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-020 Persistence: Living World (Option A), saved in IndexedDB
- **Decision (owner's choice, 2026-11-22):** **Option A — Living World: the simulation runs only while the page is open; it pauses when the
  browser is closed and resumes from the last saved state when it is opened again.** No time passes for the world while the page is
  closed, and nothing is simulated to catch up.
- **Implementation (`src/store.js`):** one IndexedDB database (`civilization-loop`) with a `worlds` store (`active`, `backup`) and a
  `quarantine` store. A record holds the schema version (3), the map size, the seed, a state hash, the simulation as plain data (typed
  arrays stored natively by the structured clone; no JSON on the main thread) and the view (camera, zoom, speed, time of day, the
  celebrations already played). Each save is one transaction that moves the previous good `active` to `backup` and writes the new one
  (all or nothing). Loading validates the schema, the map size, every array's length, the buildings and the state hash; a damaged
  record is copied to `quarantine` (never deleted), the backup is restored and the viewer is told. Saves happen every 15 s while the
  world changes (and every minute anyway), on pause, at a new era, a milestone, the end of a civilization or the arrival of a new one,
  and when the page is hidden or closed (best effort; the periodic save already covers it).
- **Rules:** a world opened from URL parameters (`?seed`, `?new`, `?warp`) is a preview and the developer stage view (`?era`) is never
  saved, so neither can overwrite the living world; **New world** asks for confirmation (the previous world stays as the backup until
  the next save); import asks before replacing; export downloads the world as JSON. Earlier prototypes' localStorage saves (64x64 map)
  cannot continue on the coastal map: they are left untouched, explained once and can be exported.
- **Alternatives:** localStorage only (synchronous, size-limited, blocks the frame for a large JSON string); offline catch-up (rejected
  by the owner: the world waits); multiple save slots (not needed now).
- **Status:** Adopted. **Date:** 2026-11-22.

## D-021 A coastal valley (80x80): mountains at the back, the sea at the front
- **Decision:** the map grows from 64x64 to 80x80 tiles. The mountain range, cave and waterfall stay along the back edges; the front
  quarter of the map is open sea behind a beach, and the river crosses the valley and reaches the sea through a bay with a small delta.
  The land plan adds a waterfront road along the beach, a harbour (quays built by the simulation from the industrial era; fishing
  jetties before) at the end of the main railway, a commercial waterfront, and moves the airport onto the floodplain above the coast.
  Imports gain a harbour term (`IMPORT.dock`). Supersedes the size in D-015 (the 64x64 valley's features are kept).
- **Reasoning:** the owner asks for mountains on one side and an open sea on the other, with room for ports and a waterfront city.
  80x80 fits the whole valley on a 1080p screen at scale 1 (and on smaller screens at the 0.5 overview zoom); the sea takes ~25%.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-022 A visible population: representative people driven by daily schedules
- **Decision:** visible people are representative agents, not one per citizen: their number follows the real population (everyone in a
  small band; a share of a large city, up to a rendering budget of 480) and the hour (`src/life.js`: share outdoors and an activity mix
  per era and hour). Each person has an activity with a place (fires, forest, fields, markets, workshops, sites, temple courtyards, river
  banks and jetties, factories, stations, shops, offices, parks, cafés, the waterfront, plazas, sky bridges, neon streets), walks there
  along the street network on the sidewalk (routes found on the road graph), and works, talks, sits, fishes, carries, goes in and out of
  buildings, or cheers at a celebration. Poses are drawn per era (`personSprites`: walk in four frames, work, carry, sit, talk, cheer,
  fish), pre-mirrored so lights behind a person are always hidden; far zoom shows crowd specks. Delivery robots walk the 2088 streets.
- **Reasoning:** the owner: a city of 11,000 must not look empty, people must be visible and doing era-appropriate things through the day.
  Per-citizen AI is unnecessary and too expensive; schedules plus places give recognisable rhythms deterministically.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-023 Time of day changes the light, not only the windows
- **Decision:** building shadows cast by the sun (long and warm in the morning and evening, short at noon, none at night), a sun and a
  moon crossing the sky, a golden-hour wash at sunrise and sunset, street lamps that come on one by one at dusk, lit windows rising with
  the night, light reflected on the river, the lake and the sea (and on the wet streets of the neon city), and a weather hook
  (`R.weather`: rain and fog; rain falls on some nights in the cyberpunk city and on a few days in other eras). Weather is visual only
  and can be extended without touching the simulation.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-024 Celebrations come from simulation milestones; holograms are monumental light
- **Decision:** the simulation records milestones when a landmark, the medieval temple, the first skyscraper of the modern era, the first
  megatower or the skyport is completed, and schedules festivals (a festival of light every 25 years in 2088, New Year fireworks every 40
  years in the 1980s and modern eras). The renderer plays them the next evening: sky lanterns over the temple (medieval), fireworks over
  the new tower (1980s, modern), and in 2088 a laser show from the tower crowns with the city's lights pulsing and changing colour in
  time and the holograms cycling their colours. People gather to watch. Ordinary buildings never trigger a show.
- **Holograms (`src/holo.js`):** original procedural designs (a face in profile, a dancer, a kneeling figure offering an orb, a giant hand
  with a drink of an invented brand, a visor mask with glyph columns, a koi), drawn with paths at native size and reduced to crisp pixels
  (posterised alpha, rim light, scanlines, two neon colours). They are 170-300 px tall in the low-resolution view (towers reach 380 px),
  placed beside and in front of the tallest towers of the city centre and on the waterfront, and drawn over the city in two passes (a glow
  in the light layer for the bloom; the figure after the night grade with a multiply then a screen pass, so it reads over lit towers).
- **Status:** Adopted. **Date:** 2026-11-22.

## D-025 Civilization age and era are separate labels; "2088" is a visual reference
- **Decision:** the HUD shows the people's name and number, the **era** (technology and architecture), the **civilization age** (years
  this people has lived in the valley; it restarts with a new people) and, smaller, the season and the world age. No label presents a
  simulation year as a calendar year. The last era is named **Cyberpunk**; "2088" remains only as the visual reference for its look.
  The seven stages are unchanged (the 1980s stage is kept). The full historical timeline is left to the owner.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-026 The medieval landmark: a grand temple complex at the heart of the town
- **Decision:** the medieval temple becomes a walled complex on a stone podium: a three-bay gate facing the town, a paved court with a
  lantern-lined path, bell and drum pavilions, the main hall and a seven-tier pagoda (~150 px) in white plaster with red pillars, red tile
  roofs with gilded eaves and a gilded spire. The land plan reserves the full block beside the old core for it until it is built, so it
  stands in the centre with the market streets around it; it outlives every era as heritage. Not the "Eternal Landmark" concept.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-027 Renderer re-evaluated for monumental effects: Canvas 2D still holds
- **Decision:** keep Canvas 2D (D-014). The proof of concept for this milestone (giant holograms, 110+ flying cars in 13 corridors,
  drones, heavy transports, laser shows, fireworks of ~1,000 particles, reflections, shadows, rain) runs in the existing pipeline.
  Measured on a software rasteriser at 1920x1080 (headless Chromium, `tests/browser.test.mjs`): see `PROTOTYPE.md` (cyberpunk at night
  ~30 ms median). A GPU-backed browser is several times faster.
- **Alternatives:** PixiJS or Three.js would batch particles and shaders more cheaply, but neither is needed at these numbers and both
  would change the crisp pixel workflow. Revisit if the map grows past ~100x100, or if real per-pixel lighting or volumetric effects are
  wanted.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-028 One continuous World Year; Generation is a separate identity
- **Decision (owner, 2026-11-22):** the world has ONE calendar. `S.year` is derived from the month counter `S.t` and never resets: not at collapse, abandonment, reclamation, migration, the arrival of a new people, or a change of era. The HUD shows **World Year**, **Generation** (the people's number and name) and **Era** as three independent values; "This people: N years" is secondary. An explicit New World starts again at World Year 1.
- **Verified:** `tests/sim.test.mjs` (four civilizations, three collapses, monotonic, one step = one month, a save in the middle of an abandonment) and `tests/browser.test.mjs` (real browser at Fastest, HUD text, refresh and reopen after a rebirth).
- **Status:** Adopted. **Date:** 2026-11-22.

## D-029 Era labels are visual and technology references, not a timeline
> Scope: legacy engine and Human profile only (see SC-5).
- **Decision:** Prehistoric ... Cyberpunk remain presets for architecture, art and economy, entered by conditions; they are not calendar periods and the seven are not a mandatory ladder. No dates are attached to them; the 1980s stage is kept. The owner will design the historical timeline; the progression code (`eraConditions`, `setEra`) stays a table of conditions that can be replaced.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-030 Original geography is fixed; human modification persists
- **Decision:** terrain is never re-seeded per civilization. `world.js` records the original relief in `height0`; human changes live in separate saved arrays that later peoples inherit: `mined` and `height` (quarried mountain edges, from the industrial era), `tunnel` (rail tunnel mouths, drawn as portals), `quarried`, `roadGen`, `road`, `rail`, `dock`, `farmed`, `clearedYear`, `flood`. Mountains are never raised above `height0`. Nature reclaims trees, fields and roads visually; it never erases a mined bench or a tunnel.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-031 Civilization-specific plans: parameters chosen by seed, generation and inheritance, stored in the save
- **Diagnosis:** `makePlan` was a pure function of the terrain whose every number was an offset from the first settlement site (avenues, railway x+10, industrial railway y+30, station beside the railway, farms on the west floodplain), so every civilization re-planned the identical city and trains ran on the same two lines.
- **Decision:** `planParams(world, seed, generation, previous)` (`src/plan.js`) draws a plan from a hash of the world seed and the generation (the civilization planning seed; separate from the simulation RNG, the visual `Math.random` and the traffic RNG). Parameters: morphology (grid, organic, river, port, industrial corridor, vertical metropolis; never one of the last three used), city centre, avenue positions, railway corridor, industrial railway, highway, station position, industrial belt width, street thinning (organic towns leave out segments that become plazas, connectivity checked), farm anchor, farmland on the far side of the city, tower emphasis. Generation 1 keeps the founding layout exactly (`legacyParams`). The parameters are stored in `S.civ.plan`; `makePlan` rebuilds the layout from them on the ORIGINAL terrain, so a saved world is never re-planned. Save schema 4; schema 3 saves migrate to the founding layout.
- **Inheritance:** a people may rebuild on the old centre or reuse the old railway corridor (about 22% each); roads of earlier peoples are ruins until adopted (`roadGen`) and are adopted when beside buildings or linked to the active network, so useful old corridors are reused and the rest is left to the forest. Ruins and foundations are reused by the existing scoring. Only track on the current plan's corridors is in service.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-032 Cinematic population density
- **Decision:** readable people over many specks: at most 480 visible agents, dozens to ~250 drawn in a normal frame, distributed by land use and schedule (`life.js`, `people.js`); every settlement size shows individual characters at full size; people use routes, work, carry, talk and sit. Zoomed far out they become specks.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-033 Balanced event cadence from an activity ledger
- **Decision:** `S.ledger` and `S.evCount` record observable happenings (building started or finished, harvest, road laid, migration, milestone, era, nature reclaiming) and are used by tests and diagnostics only. The target (an observable event at least every 30-60 s at Fastest) is met with a large margin by real world events: the longest silence is 0.4-2.3 s at 30 months/s. No random events are added to fill time.
- **Root cause of the "five empty minutes":** a living remnant of 2 people with no food and no projects was never declared extinct (the end check fired only below 0.5 people) and lingered 250 years (100 s at Fastest); plus 20-60 year abandonments after each of many failed bands (74-202 s of empty valley per 1,600 years). Fixed by the remnant rule (fewer than 5 people for 3 years: the survivors scatter), sturdier arrival bands (14-20 people, food, farming known if old fields exist) and shorter abandonments (D-034).
- **Status:** Adopted. **Date:** 2026-11-22.

## D-034 Short collapse and rebirth
- **Decision:** a fallen advanced civilization is abandoned for 10-20 years, a failed band for 3-6 years; abandoned buildings decay four times faster so ruins stand within about a decade; wildlife returns (11 deer), a natural event is recorded every year, and in the last four years a band of migrants is seen walking to the ancestral cave. The World Year continues throughout. Measured at Fastest: abandonments last 6-10 s of real time.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-035 Celebrations are prioritised on screen, never thinned in the record
- **Decision:** when several celebrations wait, the most spectacular plays (lasers, then fireworks, then lanterns; the latest of a kind); the others are skipped on screen only. `S.milestones` (now up to 200) and the chronicle keep every one.
- **Status:** Adopted. **Date:** 2026-11-22.

## D-036 Future evolution paths: not implemented
- Biological, mechanical, digital, ecological and hybrid civilizations remain future work (`IDEA_BACKLOG.md`). Plan parameters, the era table and the generation identity are separate objects so a later timeline or branch can replace them; no placeholders were added.
- **Status:** Adopted; **superseded in part by SC-1 and SC-5** (see the SC register at the end of this file; the legacy engine itself is unchanged). **Date:** 2026-11-22.

## Species civilization decisions (SC) — canonical register

Owner redirection of 2026-11-22. Rationale and design: `docs/species-civilization-redesign/` (`PRODUCT_DIRECTION.md`, `DECISIONS_AND_RISKS.md`). Other documents reference these IDs instead of restating them.
**Status key:** **Approved** (owner decided) · **Approved in principle** (direction approved, details still to be validated in implementation) · **Proposed** (recommended, not yet approved) · **Open** (undecided) · **Superseded**.

| ID | Decision | Status |
|---|---|---|
| SC-1 | Civilization is the product; the world is supporting infrastructure (C1c: the ecology is removed, see SC-18). Civilization is no longer exclusively human: species build fundamentally different civilizations. "The player does not build the world; the player watches civilizations emerge, develop, transform, and disappear." | Approved |
| SC-2 | M1–M4 is the primary civilization foundation. Its mechanisms are generalized into **one** species-independent core; human content (seven eras, 17 building types, food/wood/stone, schedules, vehicles) becomes the **Human profile**. No separate hardcoded per-species simulation. | Approved |
| SC-3 | Legacy `sim.js` stays authoritative for legacy worlds. Legacy saves are never converted or silently migrated; the legacy DB `civilization-loop` and `localStorage` are never written by the new engine. | Approved |
| SC-4 | A species is a capability-based definition (biology, cognition, sociality); no single intelligence number or threshold. | Approved in principle |
| SC-5 | Progression = **advances** (prerequisite graph) + **plateaus** (regimes with hysteresis, forming a graph) + **axes**. No universal seven-stage requirement, no fixed count or names, no mandatory Cyberpunk endpoint; every plateau transition visibly changes settlement, structures, infrastructure, materials or activities. The seven human eras belong to the Human profile and the legacy engine only. | Approved |
| SC-6 | Architecture is generated in seven layers (function, geometry, structural system, construction method, material, visual identity, placement) from an architectural DNA and structure grammars per structural paradigm — not a per-species catalogue. Art stays procedural (no PixelLab, no external art generation). | Approved in principle |
| SC-7 | Occupancy gains layers (surface, subsurface, canopy/air, water) beside the legacy arrays, which stay untouched. | Approved in principle |
| SC-8 | A civilization takes from its world only through explicit `harvest`/`deposit` calls at tick boundaries. (C1c: the world is now static resource deposits, not an ecology; the deposit ledger is `regrown - harvested`.) | Approved in principle; ecology part superseded by SC-18 |
| SC-9 | New code uses keyed random streams; the legacy engine keeps its stateful stream. | Approved in principle |
| SC-10 | A shared render core is extracted alongside; the legacy renderer is not refactored first; the renderer owns no simulation logic and the observer never controls the civilization. | Approved in principle |
| SC-11 | The first species is arboreal/aerial and biologically non-humanoid. A second, burrowing species (needs a cutaway view) follows later. | Approved (first species); Proposed (burrower as the second) |
| SC-12 | Phase 0's ecosystem-first roadmap E3–E11 is superseded; `docs/evolutionary-world/` is kept as history. Biological evolution exists only to serve civilization and is not a standalone milestone. | Approved |
| SC-13 | The new engine keeps the isolated namespace `civilization-loop-evo`. | Approved in principle |
| SC-14 | Milestone order: **C0** preservation → **C1a** extract only the shared mechanisms the first slice needs, record M1–M4 golden traces, build and test a minimal Human reference on the new core (proves species independence) → **C1b** the first non-human civilization on that same core → **C2** broader Human-profile parity. (Recorded from the owner's resolution of the C1/C2 contradiction.) | Approved |
| SC-15 | First-species constraints: flight and canopy movement; beak/feet manipulation; weaving and carrying; nest clusters and shared platforms; species-specific social units; vertical settlement morphology; aerial or fibre-linked infrastructure; no default human roads, cars, houses, jobs or factories. Roost-flock → nest-colony → aerie town → lattice city are specific to this prototype, not templates; C1b's deterministic progression targets are prototype acceptance tests, not a global timer. | Approved |
| SC-16 | Milestones C3–C8 (second species and subsurface; infrastructure and lifecycle; succession and sectioned persistence schema 2; biological lineage serving civilization; observer polish; legacy bridging) as outlined in `REVISED_IMPLEMENTATION_ROADMAP.md`. | Proposed |

| SC-17 | **Exactly one civilization species per world**, chosen at random from the pool of fully playable species by the world seed (deterministic: the same seed gives the same species), saved with the world and never re-rolled. The pool is `human` (the legacy Human engine behind the shell) and `avian` (the Crested Teal). The minimal Human reference and the dummy test species are never in the pool. No species menu; a development/testing URL override exists only for tests and is never saved. | Approved (owner brief C1c); **amended by SC-17a** (New World choice) |
| SC-17a | **New World lets the user choose the civilization** (owner brief 2026-11-30, supersedes the "no species menu" part of SC-17 for New World only). New World opens a selection screen built from the civilization registry (`src/species/registry.js`: id, names, description, preview painter, status available / locked / coming soon, experience loader); the chosen species is always the one created and is never replaced by the seed's species; the world seed stays random unless the user types one. A first visit with nothing saved still picks the species from its seed; saved worlds keep their species and are never converted. Only fully implemented civilizations can be `available`. | Approved (owner brief 2026-11-30) |
| SC-18 | **No wildlife and no ecosystem simulation in the active product.** A civilization world is terrain, fixed trees (scenery and structural anchors), static resource deposits that refill by a constant fraction, and deterministic weather. Nothing else lives in it: no animals, no food webs, no plant or biomass dynamics. The E0-E2 ecosystem code (`src/evo/`, `evo.html`, its tests) is kept as a historical developer harness and is not loaded by the application. | Approved (owner brief C1c) |
| SC-19 | Previous civilizations leave **inert historical remains**: ruins never take labour, never supply resources and never block construction; most settle into low overgrown foundations and a handful of notable ruins stay standing; worked-out quarries weather fresh stone during the gap. Applies to civilization 2 and later of the legacy Human engine only (civilization 1 is byte-identical to the M1-M4 baseline). | Approved (owner brief C1c) |
| SC-20 | **One application**: `index.html` is the single entry point and loads the shell (`src/app/shell.js`), which starts the world's species experience inside the same page with the same HUD, controls, camera, menu, chronicle, timeline and persistence conventions. Human content stays Human (legacy engine behind a compatibility adapter, behaviour unchanged); species-specific content (resources, stage names and count) fills the same layout. New world selects the species from its seed. Human parity on the shared core remains C2. | Approved (owner brief C1c) |

| SC-21 | **Avian art direction: solarpunk architecture with a teal palette.** An optimistic, nature-integrated aerial civilization that begins with natural woven nests and gradually becomes monumental architecture in giant tree crowns: teal and cyan accents, deep forest green, mint and turquoise detail, warm golden sunlight, amber night lighting; natural wood, fibre and weave early, translucent and light-transmitting materials only later; crisp readable pixel art (no bloom, no smooth 3D, no clutter). It must never become a recoloured Human city. Roadmap: **A1** visual excellence (implemented), **A2** crown metropolis, **A3** solarpunk future. Proposed future progression identities (not implemented): crown metropolis, sunweave civilization, celestial canopy; each needs real new capabilities, structures, infrastructure and activities, and no seed is forced to reach them. | Direction approved (owner); A1 implemented; A2, A3 and the three future plateaus Proposed |
| SC-22 | **Crown Metropolis (A2): the fifth Avian plateau is a multi-crown city, earned not scheduled.** Once the flock can span gaps it founds settlement nuclei (residential, craft, store; the civic core is the founding site) at seeded bearings, joins them by sky bridges into one connected network, and builds civic landmarks (grand plaza, canopy exchange, wind harps, sky observatory) and craft halls (weaveries), each gated by an advance and paid for progressively. The mechanism (hubs, districts, inter-nucleus links, structure-provided modifiers, landmark spacing `gap`) is generic and profile-driven in the shared core; every name, number and sprite is in the Avian profile/art. Layouts are seed-dependent; resource-poor worlds stagnate or fail. A1-era timelines and saves are unchanged. | Approved (owner mission A2, 2026-11-24) | SC-6, SC-9, SC-17, SC-21 |
| SC-23 | **Advanced solarpunk Avian civilization (A3): energy is a resource and light is architecture.** Art direction extends SC-21 (owner, 2026-11-24): advanced stages may be luminous (teal, cyan, mint, translucent film and glass, controlled neon); early stages stay natural. *Lumen* (daylight stored as light) is made only by sunweave membranes and held in luminous cells; it is a real cost of optical beacons, luminous spans and the two monuments (Grand Sunweave Canopy, Solar Beacon Spire), so energy gates what can be built, and the city's lights follow the lumen it holds. Three advances (sunweave, photonics, celestial) and two plateaus (sunweave civilization, celestial canopy) are earned like every other step; a seed may stall (seed 21 does) and nothing is dated. Generic core additions: `mesh` link kinds (redundant long spans once the nuclei are one network, about one per nucleus), nucleus fall-back when a nucleus has no free site, overflow kept out of the core, landmark spacing as the mean of two footprints, and forward-compatible defaults for advances/resources added after a save. Everything A3-specific is in the Avian profile and art. Structures built after the sunweave advance use a luminous palette; older ones keep theirs. | Approved (owner mission A2 finalization + A3, 2026-11-24) | SC-6, SC-9, SC-17, SC-21, SC-22 |
| SC-24 | **Avian visual excellence (A4): the camera is frozen; the civilization carries the quality.** The Avian Home/zoom/pan behaviour must not change (pinned by a test: seed 11 at 1600x900 = 1x, fill 0.48 x 0.55; seed 3 = 2x, fill 0.79 x 0.79). Individuals are drawn at half the resolution they are designed at (about 11 x 10 px against a Human of about 9 px tall). From the Crown Metropolis each kind of building has its district's colours and silhouette (residential amber/gold with thatch caps and planted edges; craft terracotta/orange under sawtooth roofs; storage slate/violet timber granaries; civic teal and gold); before it the natural palette stands. Energy cells show the city's actual charge (empty, partial, full) and their lamps, the membranes and the night lights follow the stored lumen; the neon palette is cyan, violet, amber and gold, warm lights only at dusk. Render-only: no simulation change. | Approved (owner mission A4, 2026-11-24) | SC-21, SC-23 |
| SC-25 | **Avian spaceflight belongs to the final stage, not to a new one.** The aurora metropolis includes a spaceyard (weaves HULL from cable and stored light), a launchpad and the *sky-ark*, a crested, beaked, wing-sailed ship on a solar-electric plasma drive; research (orbitals, plasma), materials, labour and light gate every step; ships add to what the flock learns; launches are an observable, render-only event that happens only while the city holds light. No space civilization, interplanetary simulation or extra plateau. | Approved (owner direction, 2026-11-24) | SC-23, SC-24 |
| SC-26 | **A8 living city: the traffic of an advanced Avian city is derived from the simulation and drawn, never simulated.** `src/civ/civ-transit.js` reads the record (advances gridcraft/skyways, stations, pads, yards, population, stored light) and animates sky-trains on guideways with station stops, wing-pods, cargo gliders, spaceport shuttles, holographic glyph boards and changing tower windows; schedules come from the seed and structure ids, positions from the clock. No vehicle exists before the neon grid; fewer and dimmer with little light. Vehicles are drawn with 2x2 pixels so they read at the unchanged 1x camera. | Approved (owner mission A8, 2026-11-29) | SC-23, SC-24, SC-25 |

### Open
| ID | Question | Notes |
|---|---|---|
| OPEN-1 | Offer "begin a civilization" in an existing E0–E2 (schema 1) natural world, or keep it as a natural-world mode? | Needs owner choice |
| OPEN-2 | Does the new observer page replace `evo.html` or become a launcher option? | Needs owner choice |
| OPEN-3 | Human-profile parity tolerances | Set once from measured golden traces in C1a |
| OPEN-4 | Cutaway lens for subsurface settlements | Resolved in C3 |
| OPEN-5 | Cause of the occasional failures of the legacy browser test | Investigate separately |

### Superseded
| What | Superseded by | Note |
|---|---|---|
| D-036 "future evolution paths: not implemented" | SC-1, SC-5 | Superseded in part; the legacy engine itself is unchanged |
| Phase 0 roadmap E3–E11 and its civilization-after-evolution sequencing (`docs/evolutionary-world/IMPLEMENTATION_ROADMAP.md`, `CIVILIZATION_SPEC.md` §3) | SC-12, SC-14 | Kept as history |
| Phase 0 locked rule L1 "seven historical eras removed as a progression model" (`MASTER_DESIGN_SPEC.md`) | SC-5 | Progression stays central, species-driven |
| Phase 0 migration recommendations "replace the economy", "deprecate eras", "freeze a copy in `src/legacy/`" (`LEGACY_MIGRATION_PLAN.md`) | SC-2, SC-3 | Generalize, do not replace; no file moves before a tagged baseline |
| D-012, D-029 (seven stages and era labels) | scope note | Still valid **for the legacy engine and the Human profile only** |
| The E0-E2 world layer (habitat, climate, ecology, wildlife) as the supporting world of civilizations (SC-1, SC-8 ecology exchange); the `?world=evolutionary` natural-world page | SC-18 | Kept as a historical developer harness, outside the application |
