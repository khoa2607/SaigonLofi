# Art Direction

Tags: CONFIRMED / DIRECTION / IDEA / FUTURE / OPEN.

## 1. Reference: Saigon Lofi — CONFIRMED (as a reference only)

The look, atmosphere and calm UI of Saigon Lofi are the quality bar: warm, graded, inked pixel art in a fixed isometric view, with a gentle
ambient presentation. It is a **visual reference, not a code or asset dependency**. This project must not copy its files and must not
modify it. (Look at it; re-derive techniques; do not paste.)

## 2. Isometric perspective — CONFIRMED
One fixed isometric camera angle for the whole project. One tile grid and projection convention, defined once and never varied per
era or per asset. Depth sorting by a single consistent rule. (OPEN: exact tile size and projection ratio — decide in Phase 1, record in `DECISIONS.md`.)

## 3. Pixel-art consistency — CONFIRMED
Constant pixel scale and density; crisp edges (no smoothing, nearest-neighbour, integer scaling); consistent proportions between
people, buildings, vehicles and terrain; consistent lighting direction and shading rules; consistent animation style. Eras change palette,
materials and architecture — **not** the artistic identity.

## 4. Procedural rendering — CONFIRMED (no external service), DIRECTION (techniques)
Everything is generated in code: terrain, vegetation, buildings, people, vehicles, effects. Prefer a small set of painters (per-material
pixel functions) applied to simple volumes with a shared ink/outline and a global colour grade, then cached as sprites. Technology choice
(Canvas 2D / PixiJS / other) is OPEN (`TECHNICAL_ARCHITECTURE.md` §2). No emoji or emoji-style assets.

## 5. Building DNA — CONFIRMED (concept), DIRECTION (fields)

A building is a **logical identity** plus a **DNA** record the renderer interprets per era and style:
footprint, height, roof, walls, materials, windows, decorations, technology level, architectural style (+ condition and construction state).

Residential example (CONFIRMED illustration): prehistoric hut → clay/stone house → timber-framed house → brick residential building → modern
apartment block → neon residential megatower. Same logical home, different skin. Other archetypes (DIRECTION): commerce, industry,
civic, religious/ceremonial, infrastructure, defence, wonder. A style is a bundle of material palettes, roof/window/decoration grammars and
height rules; styles can mix when civilizations inherit (e.g. a biological city grown around an ancient structure).
Avoid hundreds of unique static sprites; compose from parts and cache.

## 6. Character systems — CONFIRMED (concept), DIRECTION (details)
Reusable parts: head, body, arms, legs, clothing, hair, accessories, era-specific appearance. Shared animations: walk, stand, work, carry,
rest, interact. Specialised animation (era-specific tools, vehicles, rides, mounts, machinery) where needed. Recognisable silhouettes and
consistent proportions; avoid cheap geometric placeholders in the final look. Appearance is data-driven (era, culture, role, season).

## 7. Animation principles — DIRECTION
Few frames, clear poses, readable at small size; ambient motion everywhere (smoke, water, foliage, lights); activity has a visible
beginning, action and outcome (carry → place → built). Vehicles and machinery follow lanes/paths; no teleporting.

## 8. Construction and destruction — CONFIRMED
**Construction stages:** materials are transported → foundation → scaffolding → workers build → the structure visibly grows → it becomes
operational (lights on, smoke, traffic).
**Destruction/decay stages:** abandoned → unpowered/dark → deteriorating → cracks → roof/windows lost → overgrown → collapsed → ruin → foundation.
Implementation idea (DIRECTION): draw buildings in layers/slices that can be partially built or partially removed, with overlays for cracks,
moss, vines; the same mechanism drives both directions.

## 9. Lighting and atmosphere — CONFIRMED (day/night, weather), DIRECTION (technique)
Day/night cycle, weather, ambient mood as in Saigon Lofi. Emissive light (windows, lamps, neon, fires) at night; era palettes tint the
grade; collapse should read through lights going out. Weather interacts with the simulation, not only visuals. Seasons — IDEA/FUTURE.

## 10. Era look — DIRECTION
Prehistoric: earth/wood/hide, fire. Ancient: stone/clay/timber, monuments. Medieval/Renaissance: timber-frame, masonry, spires. Industrial:
brick, iron, chimneys, rails. Modern: concrete/glass, roads, traffic. Cyberpunk: neon, megatowers, drones. Super Civilization: exotic
materials/forms. Collapse: decay overlays, vegetation. Rebirth: return to earth tones, with remnants. Alternative branches get their own
material and form languages (organic, mechanical, digital).

## 11. UI look — DIRECTION
Match the Saigon Lofi philosophy: small translucent HUD plates, a bottom music dock, language toggle, nothing that competes with the world.
Built independently for this project.

## 12. The seven stages as implemented (2026-11-22) — DIRECTION (implemented; the owner judges the look)

Primary visual target: the owner's seven-stage reference image (vibrant isometric pixel art, lush valley, river and waterfall, a
skyline that grows to a neon megacity). Secondary benchmark: Saigon Lofi. The table in `PROTOTYPE.md` lists every family per stage.

- **Palette.** Vibrant greens and blues for the land (grass `#67ae3e`, water `#3a8cc8` with white foam and sandy banks), warm
  materials before the industrial era, brick reds and slate blues in the industrial era, pastel concrete in the 1980s, glass blues and
  whites in the modern era, dark violet panels edged with magenta/cyan/violet/orange neon in 2088.
- **Silhouettes per era.** Cones and beehives; steep hip thatch on stilts; curved tile roofs with upturned eaves and a multi-tier pagoda;
  sawtooth halls, chimneys and a clock tower; narrow tube houses with water tanks, slab blocks and a TV tower; stepped glass towers and
  a ~300 px sky tower with spire; ~380 px megatowers, arcology stacks, a mega spire with light rings, sky bridges, a skyport.
- **Construction and decay.** Any building rises behind era-appropriate scaffolding (bamboo, timber, steel with safety nets, a tower
  crane for tall buildings) by cutting its own volume at the current height; demolition lowers it the same way; abandoned buildings
  lose their lights and collect dust and vines; buildings of later eras leave broken, overgrown shells.
- **Light.** Consistent light from the upper left (top 1.0, left 0.86, right 0.66; roof slopes shaded by their normal). Time of day is a
  multiply grade (dawn rose, noon white, sunset orange, night blue, never black). Lights are a separate emissive layer: lit windows (warm
  before the modern era, cool after), lamps by street era (lanterns, gas, sodium, LED, neon poles), signboards, hologram billboards,
  campfires; a soft bloom; in 2088, haze, searchlights and a holographic koi.
- **Depth.** Sky gradient, three parallax ranges behind the map (a distant megacity skyline in 2088), the valley, and the diorama slab
  under the map's front edges.
- **People and vehicles** are dressed for the era (hides and spears; conical hats and shoulder poles; robes; caps and top hats; shirts
  and helmets; suits; dark coats with neon trims, visors and neon umbrellas). Vehicles are oriented volumes on the travel axis (never
  mirrored), with headlights and tail lights on the emissive layer.
- **Known gaps** (`PROTOTYPE.md`): small, few-frame people and vehicles; repetition among late-era residential towers; terraced mountains.

## 13. Milestone 3 additions (2026-11-22) — DIRECTION (implemented; the owner judges the look)

- **Coast.** The sea shades from turquoise shallows to deep blue with depth; foam and sand at the water's edge; a beach tile (dry sand,
  wet sand towards the sea, shells). Harbour quays by era: wooden jetties on posts; stone quays with timber derricks, crates and barrels;
  concrete quays with a yellow edge line, container stacks and red-and-white (later white-and-blue) gantry cranes; dark 2088 quays with a
  cyan edge light, magenta bollards and white cranes with light bands. Ships by era: fishing boats, junks with ribbed sails, steam
  freighters, container ships, ferries and liners, hover ferries.
- **People.** 9 x 16 figures with a 3 x 3 head, five-pixel shoulders, arms and two legs; poses: walk (four frames), work (a tool raised
  and lowered), carry (a basket pole, game, a crate, a glowing parcel), sit, talk (a gesture), cheer (arms up), fish (a rod); era dress as
  in §12; long hair on some. Café tables with parasols, delivery robots with blinking lights. Far zoom: 3 x 5 crowd specks.
- **Light through the day.** Sun shadows (cool violet-blue, long in the morning and evening); sun and moon; golden hour (warm wash at
  sunrise and sunset); lamps come on one by one at dusk; reflections of the lights on water (and wet streets in 2088); rain streaks
  darken the grade.
- **2088 spectacle.** Holograms are pixel art with posterised alpha, a bright rim, scanlines and two neon colours (magenta/cyan,
  cyan/violet, amber/pink, violet/magenta), glitching in slices now and then, a projector beam below the elevated ones. Flying cars are
  long low bodies with fins, a glass canopy, an underglow strip and light trails; sky buses; heavy transports with engine glow cross
  high above; navigation beacons blink along the corridors. Laser shows: beams from the tower crowns in four synchronised patterns
  (sweep, travelling wave, pulsing pillars, spinning fans), beams between towers, a projected ring, and a colour wave across all lit
  windows. Fireworks: shells with trails, peony, ring and willow bursts.
- **Medieval landmark.** See `DECISIONS.md` D-026: white tiers, red pillars, red tile roofs with gilded eaves, a gilded spire; lanterns
  in every tier at night.
