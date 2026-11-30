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
- Persistence of a civilization world is handled by `snapshotCivWorld`/`restoreCivWorld`; the page's save slot is added in C1b (below).

## C1b: the first non-human civilization (arboreal / aerial, "skyfolk")

**Launch:** serve `civilization-loop/` (`py -m http.server 8780`) and open `http://localhost:8780/evo.html?civ` (add `&seed=3` for a fixed world; `&preview` to avoid saving; `&warp=N` starts N World Years in; `&paused`, `&time=0..1` for the light). `?world=evolutionary` without `civ` still opens the natural world. The legacy Human engine stays at `http://localhost:8780/`.

| Part | Files |
|---|---|
| Species data (all behaviour comes from this table) | `src/species/arboreal.js` |
| Architecture: DNA from materials gathered, culture seed and body scale; grammars for woven shells, lashed platforms, spun-cable frames; construction stages | `src/civ/civ-art.js` |
| Visible people: one individual per living individual (cap 140), flight arcs, gathering, hauling, weaving, roosting | `src/civ/civ-agents.js` |
| Drawing inside the isometric renderer (read-only), structures, links, folk | `src/civ/civ-render.js`, `src/evo/render.js` |
| Page, HUD (name, plateau, World Year), calm plateau notices, separate save slot (`civ-active`, `civ-backup`) | `src/evo/main.js`, `src/evo/store.js` |
| Tests | `tests/civ.test.mjs` (headless), `tests/evo-browser.test.mjs` (C1b block; `--shots` writes `docs/screenshots/evolutionary-world/c1b/`) |

**Mechanics that make the species different (measured, not just art):** it flies and climbs (canopy sites, ground is slow); manipulates with beak and feet (strong weaving and lashing; no felling or quarrying method exists, so it cannot build what needs them); lives in pair-nest social units of four and counts housing in units; stores food in woven larders; makes cable at spinning perches; builds nests, shared platforms, tiered aeries and lattice towers in tree crowns and links them with branch bridges, fibre cables and flight lanes. Resources are forage, fibre, twig and cable, drawn from the shrub, grass, reed and tree guilds through harvest with a sustainable-fraction cap, so the woodland that carries the settlement survives while shrubs and grass are visibly depleted locally.

**Prototype acceptance results (deterministic):** seeds 3, 5, 11 each go roost-flock to nest-colony (World Year 11 to 12), aerie town (64 to 70) and lattice city (77 to 85) with no observer input; every transition changes at least three visible properties; seeds differ in timing, anchor and layout (layout Jaccard 0.13 to 0.15); in a resource-poor variant of the same species the flock stays in the first plateau; after a catastrophe a lattice city regresses; a civilization can collapse. These numbers are acceptance tests of this prototype, not a timer.

**Performance:** simulation about 1.7 ms per tick headless including the ecology; the page ran at about 60 fps in headless Chromium with software rendering and 15 to 140 individuals drawn (a mid-range desktop with real GPU compositing was not measured).

## Limitations of C1b
- One civilization per world; no succession, no second species, no species evolution (later milestones).
- Folk are representative individuals and fly between points; there is no per-individual cognition or pathing around obstacles.
- Subsurface and water settlements, species-specific audio and a chronicle panel do not exist yet.
- Structures are placed on tree crowns only; a woodland without cover cannot host a settlement.
- Several 140-individual crowds overlap the structures at close zoom; the early settlement is compact.

## C1c: product consolidation (one world, one species, no ecosystem, one application)

**Launch:** serve `civilization-loop/` (`py -m http.server 8780`) and open `http://localhost:8780/`. A first visit starts a new world: a random seed selects exactly one species (`src/species/playable.js`, pool: Human via the legacy engine, Crested Teal on the shared core); the world remembers it (pointer `app` in `civilization-loop-evo`, or the existing Human save) and is never re-rolled. `?seed=N` previews the world that seed selects (not saved); `?species=human|avian` is a development/testing override (never saved). New world in the menu picks the species from the new seed.

| Area | What changed |
|---|---|
| Species per world | `src/species/playable.js` (pool, deterministic `speciesForSeed`), `src/app/shell.js` (decides, starts one experience), `src/app/app-store.js` (pointer and Crested Teal saves) |
| No ecosystem | the Crested Teal world is `src/world/static.js` (terrain, fixed tree crowns, forage/fibre/twig deposits that refill by a constant fraction, deterministic weather) with `src/civ/static-env.js`; `src/civ/world-env.js` (ecology adapter) is gone; scenery art is `src/app/scenery-art.js`; the application loads nothing of `src/evo/` except the keyed RNG; Human worlds no longer draw deer, buffalo or sky birds (3 guarded lines in `traffic.js` and `render.js`) |
| Previous civilizations | `src/sim.js` (civilization 2+ only): no salvage labour, stone fetched before fields are staffed, quarries weather fresh stone, remains settle into foundations except 5 notable ruins; civilization 1 is byte-identical to the baseline |
| One interface | `index.html` loads the shell; `src/app/avian-app.js` fills the same HUD plate, control bar, menu, chronicle, timeline, inspect and modal as the Human page; `src/app/avian-render.js` is the ecosystem-free renderer |
| Tests | `tests/app.test.mjs`, `tests/app-browser.test.mjs`, `tests/legacy-remains.test.mjs`; `core.test` and `civ.test` rewritten for deposits; the historical `evo*.test.mjs` keep running on the harness |

**Measured defect behind the previous-civilization fix:** before it, the second people of seed 10 stayed at 17 people for 35+ years and of seed 7 at about 20 for about 100 years with stone at 0, because three workers per field left nobody for stone while 1,094 ruin tiles with about 90,000 stone lay unused. After it they reach 270 and 1,614 people in 60 years (they inherit knowledge, as designed), and standing ruins drop from 1,094 to 80 tiles.

**Human compatibility adapter:** the Human experience is still `src/main.js` + `src/sim.js` unchanged in behaviour (three small shell hooks in `main.js`); it is not yet on the shared core (C2).

## Limitations of C1c
- Human worlds keep the legacy HUD vocabulary (era, food, materials, knowledge); the Crested Teal uses the same layout with its own words. Unifying the engines (C2) is not done.
- The Human experience no longer shows ambient animals; this is a deliberate visual change, not a bug.
- Seeds in the Crested Teal world differ in timing and layout but follow the same four plateaus; there is no succession and no second civilization.
- The natural-world page (`evo.html`) still exists as a developer harness; it is not linked from the application.

## A1: Avian visual excellence (art direction SC-21)

Visual work only: the simulation, species profile, world and core are unchanged (seed 3 still reaches nest-colony in month 138, aerie town 839, lattice city 1080; `tests/a1.test.mjs` checks this and that no simulation file imports art or renderer code).

| Area | Change |
|---|---|
| Identity | one signature teal family (teal, bright, deep, mint; the culture picks one) as dyed bands, ribbons, pennants, bindings and cable markers; materials stay straw, olive, tan and brown, so early structures read as craft, not technology |
| Architecture | woven nests with dyed bands and ribbons; platforms with pennant posts and dyed lashing; aeries that vary in width, with balcony rings, dyed bands and a teal-tinted thatch cone; towers with teal bindings, a teal-roofed hut and a pennant; cables with teal markers |
| Construction | the finished form shows faintly as the plan, the built part is solid, a small teal bar shows progress, the site is drawn over its neighbours and the foliage; a bug that drew unbuilt parts as black is fixed (it dated from C1b) |
| People | brighter teal with a rim-lit back and an amber crest; perch bob, crest flick, tail flick, weaving head bob; at most 96 individuals drawn (was 140); they perch beside, not on, the architecture; forage and rest in the woodland around the settlement; deliveries are brief; at night three in five are inside their nests and the rest roost in surrounding crowns |
| Camera | Home frames the whole settlement (largest zoom up to 4x that fits about 60 % of the window), placed clear of the HUD plate |
| Depth | soft tree shadows, a cool haze over the far valley, a darker foreground and soft vignette |
| Light | readable teal-blue night with teal moonlight; the settlement's own amber lights (nest doorways, platform lanterns, aerie door and balcony, tower hut windows and deck lanterns) only on occupied dwellings; rose-and-teal dawn, deep-gold sunset |

**Measured:** the share of the architecture's picture covered by people fell from 73 % to 44 % by day and from 81 % to 11 % at night; the developed city runs at about 60 fps in headless software rendering. Screenshots: `docs/screenshots/a1/`.

**Remaining visual issues:** the settlement is still compact (46 structures in about 8x7 tiles), so deliveries and foraging flights cross it; aeries share one silhouette family; early structures can sit under foliage; winter makes every crown white. Layout and silhouettes are A2's subject.

## A2: Crown Metropolis (SC-22)

**What exists.** A fifth Avian plateau, *Crown metropolis*, reached by seeds 3, 5, 11 and 21 at about years 111, 120, 97 and 107 (the lattice city arrives at about years 80-94). It needs the advances *spans* and *civic*, a plaza, three nuclei, three sky bridges and a population of 140.
- **Shared core (generic):** settlement nuclei ("hubs") with districts and capacities; seeded founding (bearing + golden angle, ring distance, minimum separation, crown-density threshold); a long-span `inter` link kind joined through union-find so everything built ends up in one network; structure-provided modifiers (`provides.learn`, `provides.logistics`); an advance modifier `projects` (more concurrent projects); a landmark spacing rule (`gap`); measure `hubs`. Active only when a profile defines `hubs` AND the settlement has more than one nucleus or builds civic structures, so A1 timelines, plateau months and saves stay identical (seed 3: nest-colony 138, aerie 839, lattice city 1080 months). Old saves without hubs get the founding site as nucleus 0.
- **Avian profile:** plaza, exchange, harp, observatory, weavery; link `sky-bridge`; advances spans, civic, hall-weaving, song, sky-lore; districts (core, home, craft, store); hub placement numbers. Landmarks take 3-5 times the labour of a nest, so they are visibly under construction for months.
- **Art:** five new sprite grammars (wide plaza deck with a medallion and pennant posts; open pavilion under a striped roof; tall tuned-cord harp; stilted domed observatory with a tube; long humped weavery), sky-bridge drawing (planked deck, rope rail, pennants), night glows for the civic landmarks. Home framing now fits the city in about two thirds of the window (was 60 % x 56 %).
- **Tests:** `node tests/a2.test.mjs` (headless: plateau, layouts, districts, bridges, connectivity, landmark spacing, progressive construction, not-forced, determinism, save round-trip incl. a no-hubs A1 save, core stays species-free) and `node tests/a2-browser.test.mjs [--shots]` (framing at two window sizes, landmarks, different seed, fps, Human regression; screenshots in `docs/screenshots/a2/`). `app-browser` now expects five stages.

## A2 refinement (SC-22, second pass)
- **Simulation:** landmark spacing is now the mean of two footprints (plaza 7, exchange 7, harp 5, observatory 7, weavery 5), the core radius is 13, outer nuclei sit on a ring of 14-22 tiles (separation 13) with larger radii, a nucleus with no free site hands the structure to the next one, and overflow no longer fills the core. All four seeds now build an observatory (seeds 5 and 21 did not before).
- **Camera:** Home fits the city in seven eighths of the window's width and clear of the bottom dock (1600x900: fill 79 % at 2x; 1280x720: 53 % at 1x, was 32 %). The A1 framing test caught a first version that dipped under the dock; the fit rule was fixed, not the test.
- **Foliage:** every crown gets one of four tints from its tile; crowns in front of tall architecture are drawn half transparent; each nucleus has a thinned glade.
- **Agents:** flights between nuclei follow the sky and luminous spans (breadth-first over the bridge graph, waypoints on the decks).
- **Districts:** a soft coloured zone with rings under each nucleus and a district pennant above every building (core mint, residential amber, craft orange, storage slate). The zone wash is faint; this is the weakest part of A2.

## Limitations of A2
- The civic core is dense: plaza, exchange, harps and observatory sit within about 8 tiles and overlap at low zoom; outer nuclei are small (3-5 buildings).
- At 1280x720 the Home view stays at 1x zoom (the fit rule has no level between 1x and 2x), so the city fills about 30 % of the width.
- No foliage-variation work and no agent routing along bridges were done: the 96-individual flock still moves as in A1.
- Seeds 5 and 21 had not built an observatory by year 200 (site or labour limited); this is by design (not forced).
- (Second pass) Remaining: the pre-metropolis buildings still stand in the core, so it reads as a dense heart with a sprawling ring; district identity rests on small pennants and a faint zone wash, not on distinct building silhouettes per district.

## A3: Advanced solarpunk civilization (SC-23)

**What exists.** Two plateaus after the crown metropolis: *Sunweave civilization* (seeds 3, 5, 11, 21 at about years 146, 161, 128, 144) and *Celestial canopy* (seeds 3, 5, 11 at about years 154, 172, 137; seed 21 stays at the sunweave civilization by year 220).
- **Energy:** `lumen` is made by sunweave membranes (a recipe with no input), stored in luminous cells, spoils slowly, and is a cost of beacons (16), luminous spans (10 each) and the monuments (90 and 140). With membranes that yield no light, none of those is ever built (tested). The HUD shows "Light n" beside Materials once any exists.
- **Advances:** sunweave (3000), photonics (3800), celestial (4600), each after the previous one and each needing what the earlier step built (membranes, beacons).
- **Structures:** membrane (mast and ribbed translucent sail), cell (glass-banded drum), beacon (slender lens mast), Grand Sunweave Canopy (wide deck under a see-through luminous shell, 2200 work), Solar Beacon Spire (tall tapering tower with a neon spiral, halo ring and crown lens, 2600 work). Spans: `light-span` (long, rail-lit; 380 work), meshed between nuclei after the network is connected.
- **Light:** lit parts glow by night (and faintly by day) in proportion to the lumen held; beacons and the spire answer the nearest beacon with a travelling dotted beam; spans carry pulses of light. Structures built after the sunweave advance use a luminous palette (pale teal-tinted weave, cyan trim); older ones keep the natural palette. The beacons' `learn`/`logistics` and the spans' logistics are real effects; the beams themselves are drawn from state, not simulated.
- **Core (generic only):** `mesh` links, nucleus fall-back, forward-compatible defaults for advances/resources a saved record lacks (a save from before A3 loads and learns them: tested).
- **Tests:** `node tests/a3.test.mjs` (31 PASS lines: energy gating, emergence and variation between seeds, connectivity, footprints, part-built monuments and spans, determinism, mid-A3 save round-trip, pre-A3 save, core stays free of A3 names) and `node tests/a3-browser.test.mjs [--shots]` (19 PASS lines; screenshots in `docs/screenshots/a3/`; the night light is shown to follow the stored lumen: 4884 bright cyan pixels with full stores versus 95 with empty ones). `app-browser` expects seven Avian stages.

## Limitations of A3
- **Home framing:** an A3 city is spread over about 45 tiles, so Home frames it whole at 1x and it fills only about half of the window; the quality is in the close views (zoom in or use the level controls). A Home that frames the dense heart at 2x would show more detail but would cut the outer nuclei.
- Birds are still drawn at A1 scale, large next to small structures; the 96 cap is unchanged. Agents do not use the luminous structures themselves beyond crossing the spans.
- The zone wash and district pennants are subtle; the beacon beams are only a visual link between beacons (no simulated signalling delay).
- The sprites were reviewed in screenshots at several zooms but not tuned in a long iteration loop; sail and canopy read as flat teal grids at close zoom.

## A4: visual excellence (SC-24), render-only
- **Camera:** untouched (pinned by `tests/a4-browser.test.mjs`).
- **Birds:** designed at 22 x 20 px, now halved (each 2x2 block becomes one pixel, then outlined): 11 x 10 px per pose (was 24 x 22 with outline); the shadow is smaller. Population and behaviour unchanged.
- **Districts:** `districtDna()` gives each district its palette; larder is now a slatted timber granary under a slate hipped roof, the weavery and loom have sawtooth roofs, nests get thatch caps, platforms planted edges. Pennants removed; the zone wash is fainter.
- **Materials:** the membrane is a tensioned sail (edges sag inward) with a dark back film, solar cells with silver busbars, a reflection streak, neon rim, spars and light thrown on the deck; the canopy has two translucent layers in opposite dither phases, curved ribs, a hem pulled up between ribs, a reflection streak, a shaded far side, warm light inside, hung lanterns and a gold finial; the cell is a drum with a glass window and a gauge lamp whose look follows the charge (quantised to quarters, cached per level).
- **Light:** tints cyan, violet, amber and gold; beacons alternate cyan and violet; warm lights (craft windows, exchange, canopy interior) switch on at dusk; cell and lamp glow follow the stored lumen.
- **Tests:** `node tests/a4-browser.test.mjs [--shots]` (8 PASS lines): camera pins, bird sprite size, district colour and silhouette differences, empty/half/full cell differences, Human loads, no errors; screenshots in `docs/screenshots/a3/visual-excellence/` (`before-*` = the A3 state, `after-*` = now, `human-*` = the Human world at the same viewports).

## Limitations of A4
- **Density at Home:** the camera is frozen, and an A3 city spans about 45 tiles with about 80 buildings, so at Home it is a small, sparse city beside the dense Human town. Closing that gap needs a layout decision in the simulation (compact nuclei, more buildings per nucleus), which this task excluded.
- Districts read well at close and mid zoom; at Home they are small coloured accents.
- Sprites are hand-coded pixel art reviewed in screenshots, not iterated at length.
