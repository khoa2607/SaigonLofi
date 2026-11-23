# Requirements

Each item is tagged (see `CLAUDE.md` §4). IDs are stable; do not renumber, add new ones at the end of a section.

## 1. Confirmed requirements (CONFIRMED)

**Project**
- R-01 Independent project: own folder, own Git repo, own `main`, own `CLAUDE.md` and docs. No changes to Holdfast, Tây Du Ký, Saigon Lofi.
- R-02 Standalone browser-based pixel-art civilization simulation. Not an extension of any existing project.
- R-03 No dependency on PixelLab or any external sprite-generation service; art is procedural/modular and produced in code.
- R-04 No unnecessary frameworks or dependencies; technology choice researched and documented before implementation.

**Experience**
- R-10 Primarily passive observation and relaxation; no win condition, missions, armies, or required interaction.
- R-11 Users can open the site, select or observe a civilization, play YouTube music, and watch the world evolve; returning later shows progressed history.
- R-12 Saigon Lofi's ambient presentation and UI philosophy: minimal, unobtrusive controls; the world is the main attraction.
- R-13 UI includes: main isometric scene, embedded YouTube player, day/night, weather, simulation speed control, pause/resume, era and civilization info, optional timeline/history interface, fullscreen where appropriate.

**World and history**
- R-20 One persistent geography that evolves across eras; no background replacement per era; familiar features recognisable across millennia.
- R-21 The cycle: birth → development → peak → decline → collapse → disappearance → new civilization, repeating indefinitely.
- R-22 Starting era framework: Prehistoric, Ancient, Medieval/Renaissance, Industrial, Modern, Futuristic/Cyberpunk, Super Civilization, Collapse/Post-Civilization, Rebirth/New Prehistoric — a framework, not a rigid ladder (skips, stagnation, early collapse, alternative branches allowed).
- R-23 Later cycles may take non-human-history paths (mechanical, biological, digital/AI, organic, hybrid).
- R-24 Historical inheritance: new civilizations can discover and reuse remnants of older ones; outcomes emerge from rules and events, not fixed scripts.
- R-25 The world accumulates history (building records, foundations, ruins, landmarks, artifacts, abandoned technology, cultural/technological inheritance) rather than resetting (staged implementation allowed).
- R-26 Collapse is a gradual, visible process with multiple scenarios (natural reclamation, environmental, technological singularity, great exodus, slow decline); different civilizations can end differently.
- R-27 Nature reclaims abandoned areas; animals return; ruins become part of the next landscape.

**Simulation and visuals**
- R-30 Two layers: Civilization Simulation decides what happens; Visual Simulation shows it (see `TECHNICAL_ARCHITECTURE.md`).
- R-31 No complicated AI agent per individual NPC; combine high-level simulation, visible individual NPC behaviour and procedural events.
- R-32 Browser performance suitable for an ambient experience.
- R-33 Construction is shown in stages (materials → foundation → scaffolding → workers → growth → operational); destruction is gradual (abandoned, unpowered, deteriorating, cracked, roofless/windowless, overgrown, collapsed). No instant replacement.
- R-34 Buildings use reusable archetypes and modular visual properties (footprint, height, roof, walls, materials, windows, decorations, technology level, style) — not hundreds of independent static sprites. A building's logical identity may persist while its look changes by era.
- R-35 Reusable procedural character architecture (head, body, arms, legs, clothing, hair, accessories, era-specific appearance) with shared animations (walk, stand, work, carry, rest, interact); recognisable silhouettes and consistent proportions; no cheap geometric placeholders in final art.
- R-36 Visual consistency: isometric angle, pixel scale and density, proportions, lighting conventions, rendering rules and animation style stay constant; eras vary by palette, materials and architecture.
- R-37 Layered events at four time scales (micro seconds; routine tens of seconds–minutes; unexpected minutes; long-term tens of minutes+) with logical relationships and consequences, not purely random animation.

**Process**
- R-40 Scope protection rules in `CLAUDE.md` §5 apply to all future work.
- R-41 Documentation is updated whenever direction changes; decisions are recorded in `DECISIONS.md`.

## 2. Strong design preferences (DIRECTION)

- D-01 First cycles follow recognisable human history; later cycles diverge.
- D-02 Prefer a small number of reusable building archetypes (residential, commercial, industrial, civic, religious/ceremonial, infrastructure, defensive, wonder) with era-specific skins.
- D-03 Individual NPCs are visible and simple; most "population" is statistical and only a subset is rendered.
- D-04 Validate the visual experience (Phase 1) before building the full simulation.
- D-05 Seeded randomness so a world's history can be reproduced and inspected.
- D-06 Day/night and weather are first-class, not decoration (they interact with events and activity).
- D-07 Persistence of world history in the browser (and/or exportable); exact mechanism OPEN.
- D-08 A Vietnamese/English UI toggle like Saigon Lofi's — **OPEN**, confirm with the user.

## 3. Future features (FUTURE — preserved, not early scope)

- F-01 Civilization Archaeology: select a location and inspect how it changed through eras (cave → temple → settlement → factory → megatower → ruin).
- F-02 Historical Timeline: civilization age, current era, population history, major events, technology milestones, collapse history, previous civilizations.
- F-03 Civilization Genealogy: inheritance of technology, culture, structures and artifacts.
- F-04 Rich unexpected-event catalogue: rediscovered technology, reactivated robots, mysterious structures, environmental shifts, new tech branches, unusual cultures.
- F-05 Full alternative-evolution paths (agrarian, biological, mechanical, digital/AI, stagnant, unexpected).
- F-06 Advanced collapse-aftermath: artifact rediscovery, cultural reinterpretation (e.g. an ancient robot as a deity).

## 4. Optional ideas (IDEA — see `IDEA_BACKLOG.md`)

Not requirements. Preserved in the backlog so that they are not lost.

## 5. Non-goals

- Not a strategy game: no armies, unit orders, tech-tree micromanagement, scoring, victory or defeat.
- Not a conventional city builder requiring constant input or player construction.
- Not a re-skin or extension of Holdfast, Tây Du Ký or Saigon Lofi; no copied source or assets without explicit authorisation.
- No PixelLab / external sprite generators.
- No complex strategy dashboard UI.
- No per-NPC heavyweight AI.
- No era "slideshow" where the scene is replaced wholesale.

## 6. Open requirement questions (OPEN)

- Q-01 Languages (VI/EN toggle?). Q-02 Target devices (desktop only first, or phone too?). Q-03 Hosting/deployment target. Q-04 Whether the viewer may influence history lightly (nudge events) or never. Q-05 Persistence scope (per-browser world save, share by seed, both). Q-06 Map size and whether the map is fixed, seeded-procedural, or chosen from presets. Q-07 Audio beyond YouTube (ambient synthesis as in Saigon Lofi).

## 7. Confirmed by the owner's brief of 2026-11-22 ("Major visual and simulation evolution") — CONFIRMED

- R-50 The civilization visibly evolves through seven stages: Prehistoric (cave age), Early Settlement, Ancient/Medieval, Industrial
  Revolution, 1980s Modernization, Modern Metropolis, Cyberpunk 2088. The stage must be recognisable from the world alone.
- R-51 Each stage has its own architectural families, heights, transport and atmosphere (the owner's reference image is the primary
  visual target; Saigon Lofi the secondary quality benchmark). No reusing one sprite with different colours; no geometric placeholders.
- R-52 One persistent geography across stages; landscape features and infrastructure evolve in place (cave to archaeological site,
  path to road, wooden to stone to iron to modern bridges, railway to metro, skyways in 2088).
- R-53 Coherent districts: agricultural, residential, commercial, industrial, transport, downtown. Farmland on one side, the city on
  the other; no skyscrapers among primitive farms; downtown becomes increasingly vertical.
- R-54 Transport is a real system per era (walking and animals; carts; carriages; steam trains; cars, buses, trucks, motorbikes; metro,
  trains, aircraft; flying cars, drones, spacecraft), following roads, tracks and air corridors; traffic grows with the city.
- R-55 Progression depends on conditions (population, food, resources, infrastructure, knowledge, stability, industry, transport),
  never on a timer; civilizations may stagnate, decline, collapse and restart. A deterministic showcase world reaches all seven stages.
- R-56 A developer-only stage selector shows every stage immediately for review and testing.
- R-57 UI: at least about 90% of the screen for the world; compact era, population and resource information; compact speed and camera
  controls; optional timeline; the chronicle behind a button; tile inspection on demand; fullscreen.
- R-58 Visual deliverables: one screenshot per stage (`docs/screenshots/stage-0N-*.png`) and a comparison sheet; tests for era
  progression, districts, transport and the stage selector.

Implementation status: all of R-50..R-58 are implemented in a first version (`PROTOTYPE.md`, `DECISIONS.md` D-012..D-019), with the
limitations listed in `PROTOTYPE.md`.

## 8. Confirmed by the owner's brief "Milestone 3 — living world, coastal geography, cyberpunk megacity and world persistence" — CONFIRMED

- R-60 The population is visibly represented: readable people at normal zoom in streets, homes, markets, fields, factories, stations,
  parks, the waterfront, transport hubs and (2088) elevated walkways; density follows the real population; level of detail by zoom.
- R-61 Each stage has its own daily activities (campfires and hunting; rice fields, harvests, buffalo, fishing, small markets; busy
  markets, crafts, construction, carts, temple courtyards; factory shifts, trains, warehouses; 1980s pedestrians, motorbikes, cars,
  buses, trucks, shops, commuting; modern commuters, metro, offices, aircraft, restaurants and parks; 2088 robots, drones, flying
  vehicles, elevated walkways, holograms and nightlife). The 1980s stage is kept and distinct.
- R-62 A daily schedule changes the activity through the day, adapted to each era (no office hours for prehistoric people; nightlife and
  aerial rhythm in 2088); efficient (schedules and behaviour states, no per-citizen AI).
- R-63 Morning, afternoon, sunset and night look different (light, shadows, sky, lamps, windows, vehicle lights); night stays readable;
  the cyberpunk night has its own atmosphere (neon, holograms, reflections, haze, moving aerial lights, lasers). Weather can be extended
  later (rain and fog first); no climate simulation in this milestone.
- R-64 Cyberpunk: monumental holographic projections (faces, full figures, products) visible from the normal camera, several designs,
  original art; varied futuristic architecture; three transport layers (ground, elevated, aerial) with recognisable flying cars, drones,
  shuttles and larger vessels in corridors between towers; occasional laser shows and light festivals, not permanent noise.
- R-65 The completion of a major skyscraper or landmark is celebrated (fireworks in the modern eras, laser and hologram shows in 2088,
  people gathering), driven by simulation milestones, not by ordinary buildings.
- R-66 Geography: mountains on one side, the open sea on the opposite side, a river from the mountains through the valley to the sea
  (delta or estuary), with room for agriculture, city districts, industry, ports and an airport; the same geography in every stage; the
  river and coast develop with the eras (fishing, irrigation, bridges, docks, ports, a futuristic waterfront).
- R-67 Camera: pan, zoom in and out, a good default framing, a view of the whole geography, tall buildings framed.
- R-68 Medieval: a large recognisable temple or pagoda complex (courtyard, several roofs, surrounding buildings, a plaza or market).
- R-69 UI: civilization name, civilization age and era as separate labels (no simulation year shown as a calendar year; "2088" is a
  visual reference only), population, compact status, play/pause, speed, camera controls and a subtle saved indicator; the chronicle
  collapsed by default.
- R-70 Persistence, **Option A (Living World)**: refreshing or reopening the browser restores the same civilization; nothing advances while
  the browser is closed; IndexedDB storage with periodic, on-pause, on-event and on-leave saves; atomic writes; a versioned, validated
  save format; error handling and recovery that never silently replaces a valid world; an explicit, confirmed New World; one active
  world; earlier saves kept and explained if they cannot be migrated; export and import.
- R-71 Tests cover persistence, daily schedules, people visibility and the new features; screenshots come from the running application
  and do not overwrite earlier milestones' screenshots (`docs/screenshots/milestone-3/`).

## 9. Confirmed by the owner's brief "Milestone 4 - procedural diversity, continuous world history and meaningful simulation time" - CONFIRMED
- R-80 The World Year never resets (collapse, abandonment, migration, rebirth); Generation and Era are separate labels; era labels are not a finalized timeline.
- R-81 The original geography is fixed; human modification (mining, tunnels, quarries, roads, rail, clearing, floods) persists and is inherited.
- R-82 Each civilization generation has its own deterministic plan (morphology, district positions, farms, roads, railway, station, building distribution) stored in the save; the same generation always reproduces the same plan; refresh never re-plans.
- R-83 Trains run on the generated railway; roads connect meaningful destinations; earlier infrastructure is reused, repaired, abandoned or left as ruins.
- R-84 No dead time: cinematic population density, ambient activity, a balanced cadence of observable events at Fastest, a short abandonment, active wildlife while no people live; hidden developer diagnostics.
- R-85 Tests: layout fingerprints over 10 generations, geography unchanged, transport, continuous World Year across several collapses, a save across a collapse, time utilisation, cinematic population, existing behaviour; screenshots in `docs/screenshots/milestone-4/`.
