# Prototype status: seven civilization stages on a living coastal valley (2026-11-22)

> **Milestone 4 (2026-11-22):** one continuous World Year with Generation and Era shown separately; a different city plan for every civilization generation on the same fixed land (centres, railway corridors, stations, farms, street patterns, tower emphasis); persistent human modification of the land (mining, tunnels, inherited roads); no dead time (zombie remnants end, abandonments of 3-20 years, wildlife and migrants, hidden diagnostics). Decisions D-028..D-036; screenshots in `docs/screenshots/milestone-4/`; tests: 80 simulation checks and 71 browser checks. Developer view: `?era=N&gen=G`, Shift+G cycles generations, Shift+D diagnostics. **Honest limits:** streets stay an orthogonal lattice (organic towns thin it into plazas but do not curve it); blocks are 4x4, so layouts vary by centre, corridors and districts more than by block shape; fields vary by direction, crop and channel but are all 3x3; failed bands still make many short generations; old railway track off the new corridor stays as an overgrown ruin; tunnels are portals only (no underground track).

Built on `feature/civilization-first-prototype` from the owner's briefs "Major visual and simulation evolution" and "Milestone 3 —
living world, coastal geography, cyberpunk megacity and world persistence". Everything lives in `civilization-loop/`. Status labels as in
`CLAUDE.md`. The first prototype's screenshots are in `docs/screenshots/prototype-v1/`, milestone 2's in `docs/screenshots/stage-0N-*.png`,
milestone 3's in `docs/screenshots/milestone-3/`.

## Run it
`py -m http.server 8780` (or `npm run serve`, any static server) in `civilization-loop/`, then open `http://localhost:8780/`.

**The world is saved in this browser** (IndexedDB) and continues where it was when you come back; nothing happens while the page is
closed (Living World, `DECISIONS.md` D-020). The HUD shows "Saved hh:mm". **New world…** (in the `···` menu) asks before replacing it.

| Query | Effect |
|---|---|
| `?era=1..7` | **Developer stage selector**: the showcase world (seed 10) built up to that stage (`developTo`), paused; never saved |
| `?dev` | Shows the STAGE panel (buttons 1-7 and ↩ back to your saved world). Also: backtick toggles it; **Shift+1..7** jumps to a stage |
| `?seed=N&new`, `?warp=YEARS` | A **preview** world (default seed 7), optionally fast-forwarded; never saved, your saved world is untouched |
| `?speed=0..3`, `?scale=1..6`, `?time=0..1&freeze` | Speed, zoom, fixed time of day (0.28 morning, 0.55 afternoon, 0.755 sunset, 0.92 night) |

Controls: drag to pan, wheel or +/- to zoom (glides to crisp integer scales, anchored at the cursor), **O** the whole valley, H recentre,
Space pause, 1/2/3 speed, L chronicle, T timeline, F fullscreen, click a tile to read what the land remembers, Esc to close it.
Menu: seed for a new world, New world… (confirmed), Save, Export (JSON), Import (confirmed).

## Files
| File | Role |
|---|---|
| `src/eras.js` | The seven stages and every number that changes with the era |
| `src/world.js` | Terrain (80x80): mountain range with the cave and waterfall at the back, the river and its delta, the open sea and the beach at the front, lake, quarry hills, forest; every per-tile memory array (roads, rails, bridges, quays, highway, airport, fields, ruins, foundations, floods, fires) |
| `src/plan.js` | Land-use plan from the terrain: districts, street grid, blocks and lots, corridors (avenues, railways, highway, waterfront road, harbour, airport), the temple block |
| `src/buildings.js` | Building types, era-dependent capacity, cost, work and names |
| `src/sim.js` | Civilization Simulation: economy, knowledge and eras, placement, renewal, infrastructure (incl. the harbour), trade, strain, crises, collapse, newcomers, milestones and festivals, names and ages, `developTo`, saves (`snapshot`/`restore`, schema 3) |
| `src/store.js` | **Persistence**: IndexedDB, atomic saves with a backup, validation, quarantine, legacy saves |
| `src/life.js` | **Daily schedules** (DOM-free): share of people outdoors and the activity mix per era and hour; traffic rhythm |
| `src/people.js` | **The visible population** (DOM-free): places, routes on the street network, activities, entering and leaving buildings, crowds at celebrations |
| `src/gfx.js`, `src/art-bld.js`, `src/art.js`, `src/art-veh.js` | Pixel engine; architecture (64+ designs incl. the medieval temple complex); ground (sea, beach), people with poses, robots, props; vehicles and ships |
| `src/holo.js` | **Monumental holograms** (original procedural designs) |
| `src/traffic.js` | Visual agents: the crowd, animals, road traffic, trains (with the harbour terminus), river boats, ships, aircraft, flying cars and sky buses in 13 corridors, drones (circling and delivering), heavy transports, shuttles |
| `src/render.js` | Renderer: terrain bake, sliced depth-ordered objects, shadows, emissive layer with bloom, reflections, sky with sun and moon, weather, holograms, celebrations (lanterns, fireworks, lasers), smooth zoom with a 0.5 overview |
| `src/main.js`, `index.html` | Page, clock, compact HUD (people, era, civilization age), save indicator, New World / export / import, recovery, stage selector |
| `tools/gallery.html`, `tools/shot.mjs` | Development aids |

## Geography (same in every stage)
Mountains along the back edges (with the cave and the waterfall), forested foothills, the river crossing the valley and widening into a
bay with a small delta, the floodplain (farmland, later the airport) west of the river, the city on the east bank, the beach and the
waterfront road along the coast, the harbour at the end of the main railway, and the open sea across the front quarter of the map.
The river and coast develop with the eras: fishing from the banks and jetties, paddies, bridges (wood, stone, iron, concrete,
cable-stayed, neon), quays with derricks, container quays with gantry cranes, a neon waterfront; fishing boats, junks, steam freighters,
container ships, ferries, liners and hover ferries.

## How each stage looks
The table of milestone 2 still applies (stage 7 is now named **Cyberpunk**; 2088 is the visual reference). Milestone 3 adds:
- **Medieval**: the grand temple complex at the centre of the town (walls, gate, court, pavilions, main hall, seven-tier pagoda).
- **Every stage, all day**: people living visibly (see below), shadows, golden hours, lamps lighting up one by one, reflections at night.
- **Cyberpunk**: monumental holograms (a face, a dancer, a hand with a drink, a visor mask, a figure offering an orb on the waterfront, a
  koi), 110+ hover cars and sky buses in 13 corridors, delivery drones, heavy transports overhead, blinking corridor beacons, rain on some
  nights, and laser shows at festivals and completions.

## Daily life (how it works)
`life.js` gives, for each era and hour, the share of people outdoors and an activity mix (e.g. 1980s at 8:00: commuting, offices, shops,
stations; prehistoric at 21:00: the fire; 2088 at 23:30: nightlife, plazas, robots). The number of visible people is the population times a
share for the era, capped by a rendering budget (prehistoric: everyone; 1980s ~290 at the morning peak; 2088: 480), times the hour's
outdoor share. `people.js` gives each person a place (fires, forest, fields, markets, workshops, building sites, temple court, river banks
and jetties, factory yards, station platforms, shops and offices, parks, café terraces, the waterfront, plazas, sky bridges, neon streets)
and a route along the street network on the sidewalk; they work, carry, talk, sit, fish, cheer, and go in and out of doors. When fewer
people should be out (night), the extra people walk home and go in. Road traffic and flying traffic follow the same rhythm.

## Celebrations
Simulation milestones (`S.milestones`): the temple's completion (sky lanterns), a landmark or the first skyscraper in the 1980s/modern
eras (fireworks), the first megatower, the skyport and the 2088 landmark (laser shows with synchronised tower lights and holograms), and
scheduled festivals. They play the next evening; people gather around the building. `CL.celebrate('fireworks' | 'lasers' | 'lanterns')`
in the console plays one for review.

## Persistence
See `DECISIONS.md` D-020. Refreshing or reopening restores the exact state (simulation, RNG, terrain memory, buildings and construction,
roads, ruins, chronicle, milestones; the view: camera, zoom, speed, time of day; a paused world stays paused). Damaged saves are kept in a
quarantine store, the backup is restored, and the viewer is told; if no save can be read, a dialog offers to export the damaged save or
start a new world. Saves of the earlier 64x64 prototype (localStorage) are kept untouched and explained once; they cannot continue on the
coastal map.

## Verification
- `node tests/sim.test.mjs` (Node, ~60 s): **55 checks, all passing** — the 35 earlier checks (determinism, invariants, memory, collapse,
  inheritance, events, eras, districts, transport, the stage selector) and 20 new ones: geography for three seeds (mountains, sea,
  river reaching the sea, land area), the same geography in every era, jetties then quays, the temple at the heart of the town,
  milestone-driven celebrations with the right kind per era and none for ordinary buildings, civilization age vs world age vs era, the
  Cyberpunk naming, schema-3 saves (snapshot and JSON) restoring exactly and continuing identically, old and damaged saves refused
  clearly, era schedules (commuting, fires, fields, markets, quiet nights, nightlife), the visible crowd following the population, era
  activities in the crowd, walkers on walkable ground, the morning rush vs 3 am.
- `node tests/browser.test.mjs [--shots]` (headless Chromium via the parent folder's Playwright): **52 checks, all passing** — boot, HUD (name, era, civilization age, no calendar year), UI footprint, chronicle, timeline, clock and speeds, controls,
  inspection, zoom and the overview, determinism, every stage via the selector, neon only in 2088, people visible in every stage and in
  quantity in the modern cities, daily life and schedule, cyberpunk nightlife, robots, sky bridges, holograms, aerial traffic, the laser
  show with a gathering crowd, a recorded milestone waiting for the evening and its fireworks over the tower, day/night looks, road
  traffic and ships, trains on track with the harbour terminus, frame time, simulation cost, and persistence in a real browser profile
  (first save, refresh, close and reopen with no time passing, paused stays paused, running resumes, previews and the developer view never
  saved, New World with Cancel and confirm and the backup, a damaged save quarantined and recovered, an old prototype save kept and explained).

## Measured (headless Chromium, software rasteriser, 1920x1080, scale 2)
Frame (median / p95): Prehistoric 3.2 / 3.7 ms; Industrial 20.5 / 41.5 ms; Modern 23.4 / 44.8 ms; Cyberpunk at night 30.1 / 50.8 ms.
One simulated month: ~0.09 ms. Save: snapshot on the main thread 0.3 ms, the IndexedDB write 3-11 ms (asynchronous).
People out in the showcase cities: 289 (1980s), 420 (modern), 480 (cyberpunk); drawn in the default 1600x900 frame: 145-250. A GPU-backed browser draws several times faster.

## Screenshots (`docs/screenshots/milestone-3/`, from the running application)
`stage-02-daily-life.png`, `stage-03-medieval-landmark.png`, `stage-05-1980s-daily-life.png`, `stage-06-modern-traffic.png`,
`stage-06-skyscraper-fireworks.png`, `stage-07-cyberpunk-hologram.png`, `stage-07-cyberpunk-aerial-traffic.png`,
`stage-07-cyberpunk-laser-show.png`, `coastal-world-overview.png`, `day-night-comparison.png`, `stages-comparison-m3.png`.

## Known limitations
- People are representative (at most 480 visible) and simple (9 x 16 px, a few frames per pose). In dense downtowns many walk behind tall
  towers and are hidden there (correct depth order; no see-through silhouettes). They walk routes along the street graph; they do not avoid
  each other, and vehicles do not stop for them.
- Holograms are drawn over the city (light, not occluded by nearer towers) and are translucent; over very bright towers they lose contrast.
  Their designs are procedural vector shapes reduced to pixels; they are recognisable figures, not hand-painted portraits.
- Flying cars are still small at the default modern zoom (about 20 x 10 px in the low-resolution view); they read best at zoom 3 or at
  night with their light trails.
- Celebrations play once per milestone in the viewer's session; with the simulation at the fastest speed, milestones that pile up are
  thinned to the latest two. Laser shows and fireworks are visual only.
- Shadows fall on the ground only (not on other buildings); reflections are a blurred, smeared copy of the light layer masked to water,
  not mirrored geometry. Weather is rain and fog only.
- The developer stage view builds a typical city for each stage on the showcase seed, not the state of the running world, and its
  civilization ages are typical values.
- The earlier 64x64 saves cannot be migrated to the coastal map (they are kept and can be exported).
- Mountains remain terraced columns; residential high-rises of the late eras repeat a few forms.
- No audio or YouTube integration yet.
