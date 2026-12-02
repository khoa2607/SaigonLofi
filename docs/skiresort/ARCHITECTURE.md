# Ski Resort — architecture and technical plan

*A living alpine resort in real low-poly 3D, framed in the Lofi Worlds gallery. Working name for the world: **Ski Resort — Thung lũng tuyết / Alpine Lofi**.*
Branch: `feature/ski-resort-world`. Nothing outside `skiresort/`, `tests/skiresort-browser.mjs`, `docs/skiresort/` and two small registration edits
(`js/menu.js`: gallery card + frame entry + thumbnail; `docs/WORLD_REGISTRY.md`) was changed. Saigon Lofi, Holdfast, Tây Du Ký and Civilization Loop are untouched.

## 1. Technology choice
| Option | Verdict |
|---|---|
| Canvas 2D / isometric (the other worlds) | Cannot give a freely orbiting camera, first-person skiing or real terrain. Rejected. |
| Raw WebGL | Would re-implement instancing, shadows, picking maths, materials. Rejected as unjustified effort. |
| **Three.js r171 (vendored, MIT)** | Real 3D, instancing, merged geometry, shadow maps, custom shaders, no build step. **Chosen.** |
| React/Babylon/Phaser/other frameworks | Unneeded weight. Rejected. |

Three.js is vendored under `skiresort/vendor/` (`three.module.min.js`, `three.core.min.js`, `BufferGeometryUtils.js`, `THREE-LICENSE.txt`) and loaded through an import map in
`skiresort/index.html` — no bundler, no npm runtime dependency, no CDN. This is the only dependency the repository gains.

## 2. Modules (`skiresort/`)
| File | Responsibility |
|---|---|
| `index.html`, `sr-theme.css` | Page: the shared Lofi Worlds dock/HUD markup (`../css/lofi-ui.css`, `../js/dock.js`, `../js/i18n.js`) with an alpine palette; NPC card; experience bar; touch pad; loading card |
| `sr-main.js` | Boot in stages with a progress card, UI wiring (season/time/weather/sound/zoom/hide/language), NPC hover + click, experience start/stop, gallery frame protocol (`{lw:'exit'|'sleep'|'wake'}`), preferences, main loop |
| `sr-util.js` | Seeded RNG, noise, easing, Catmull-Rom splines, `Path` (arc-length polyline with `at`/`nearest`) |
| `sr-terrain.js` | The layout (`LAYOUT`), the 161×161 heightfield (3 m grid). Mountains are a **ridge network** (crest lines with per-vertex height, width and sharpness: knife-edge horns, rounded shoulders, bowls between spurs), rock texture, **cliff bands** (terraced ledges on rocky high ground) and a **gully pass** (flow accumulation carves branching couloirs); then the village plateau, lake basin, river channel and station pads, then the piste network (`sr-pistes.js`) carved in. `Hs`/`normalAt` are the shared ground truth inside the world; `Hview` extends it outwards for the backdrop and the camera only. Mesh: non-indexed triangles carrying a smooth per-vertex normal, a facet normal (6 m block triangles) and a facet weight; the shader blends them and suppresses facets on snow, so snow and grass are smooth and exposed rock is faceted. `recolor()` computes one colour per grid vertex (`groundColor`, shared with the backdrop: snow line, coherent noise, baked concavity AO, gullies hold snow) and writes it per triangle vertex (colour attribute only). `terrainMaterial()` = Lambert + cool blue ambient on shaded snow + view-dependent sparkle on sunlit powder near the camera + groomed pistes (per-vertex `pst` attribute: mask, distance along, lateral offset → corduroy, faint S-shaped ski tracks, ragged powder edge with berm shade, groomed tone applied after a soft highlight shoulder so it reads in bright sun) (uniforms driven by `sr-env.js`) |
| `sr-pistes.js` | The piste network as data: `PISTE_NODES` (lift stations, junctions), `PISTE_SEGS` (grade, width, authored centre line `pts` or automatic routing through `via` points), `LIFT_LINKS`, `WALK_LINKS`, `PISTE_ROUTES` (named descents chaining segments). `buildPistes()` routes (`via`: direction-aware A* whose cost keeps the downhill gradient in the grade's band and avoids cliffs, water, village, lift lines and other pistes), grades (fill-from-the-top / cut-from-the-bottom profile that never rises and respects the grade's steepest pitch, capped to a few metres of earthworks so steep faces stay natural), carves (natural cross-slope partly kept, adaptive banks that never touch another piste or a station pad), and records statistics (length, drop, average, steepest 15 m). Output `T.pistes` = { nodes, segments (also `T.runs`), routes, out (adjacency), lifts, walks, pst }. `buildPark()` = `T.park`: structured features (`PARK_LAYOUT`: small/medium kickers, roller, boxes, rail on a jump lane and a jib lane) with `surfaceY`/`groundY` used by physics and NPCs |
| `sr-world.js` | Backdrop terrain beyond the edge (12 m grid on `Hview`, recoloured with the terrain, sinks into the cloud sea far away) + a backdrop pine forest (one instanced mesh, no shadows) + cloud sea, draped footpaths/bike trails, ~2900 trees (3 pine variants + larch, instanced, per-instance colour/scale), ~470 boulders (talus at the foot of slopes, snow caps by shader above the snow line), 1800 wildflowers, flowing river ribbon, lake, season colouring |
| `sr-buildings.js` | Procedural alpine architecture (chalets, hotels, cafes with real interiors, chapel, stations): parts merged into 6 meshes (walls, roofs, roof snow, glowing windows, glass, trim) |
| `sr-lifts.js` | Gondola (base→mid→summit) and 3 chairlifts: towers raised until the cable clears the ground, cable catenary, carriers (instanced) that slow down in stations, plus the tubing carpet; towers slide along their line so none stands on a piste |
| `sr-props.js` | Lamps, fountain, Christmas tree, market/festival stalls, ice rink, camp, picnic tables, bridge, viewpoints, piste poles in grade colours, signposts with one arrow panel per piste at every station/junction, the terrain park (arch, features built from the same shapes the physics rides, landing-zone flags; winter only), snowmen; season groups are shown/hidden |
| `sr-env.js` | Sky dome shader (sun/moon/stars), sun path per season, shadows following the camera target, fog, drifting clouds, valley mist, GPU rain/snow/leaf/petal particles, seasons, day/night, weather state machine |
| `sr-camera.js` | Damped orbit camera (mouse, touch, keyboard), follow, fly-to, snapshot/restore, override hook for experiences |
| `sr-nav.js` | Walking graph from the authored paths + points of interest, A* route |
| `sr-npc.js` | The people: plans/steps state machine, lift queues and carrier boarding, ski circuits = lifts + a named route of the piste graph, run following (park riders hold a jump or jib lane and ride over the features), rendering through the plush crowd (near/far detail, frustum culling), screen-space picking, highlight |
| `sr-chars.js` | The plush character kit: parts with colour zones, the plush material, ten designs, the articulated pose (`computePose`: hip, upper-body twist, shoulders with hand targets, knees, two-bone leg IK onto the ground plane, skis, poles, board; joint limits) and the crowd renderer (`buildCrowd`: one shell per design + shared limbs and gear, packed instances) |
| `sr-skianim.js` | Skiing animation (DOM-free, render-only): heading rate, speed and acceleration -> carving, edging, weight transfer, pole plants, glide / fast / stopping; read by `sr-anim.js` |
| `sr-anim.js` | Animation driver (DOM-free, render-only): agent state -> pose parameters; walking gait with planted feet, terrain normal filter, lift-queue ski glide |
| `sr-xp.js` | Experience framework + modes: POV, ski, snowboard, snow tube, walk, gondola, cafe; ski/board ground = `T.park.groundY` (snow or the top of a park feature), so kickers launch and rails/boxes can be ridden |
| `sr-audio.js` | Layered alpine ambience on the shared radio's AudioContext (no second player) |
| `sr-events.js` | Window/lamp glow, campfire embers, New Year fireworks, notices |

## 3. Key design decisions
* **One ground truth.** Terrain, NPC paths, physics and cameras all sample `Hs(x,z)` (the camera's clearance uses `Hview`, which equals `Hs` inside the world and continues it over the non-playable backdrop); runs are carved into the grid so skiing follows real slope. Season, time and weather never rebuild geometry: terrain recolours its colour attribute, trees/rocks/flowers change instance colour/scale, snow roofs/props toggle visibility, rivers freeze by material.
* **Cheap people.** Agents are plain objects with a plan (list of steps). Walking uses an A* graph; skiing follows the run centre line with a weave; lifts are shared carriers (`c.occ`), so NPCs, the player's gondola ride and the queue all use the same mechanism. Cost: ~0.6 ms JS/frame for 250 agents (measured). Night/storms send guests indoors (`pop` threshold per agent).
* **Experiences borrow an NPC.** `XP.begin(agent, mode)` saves the observer camera, flags the agent `ctrl`, takes the camera; `XP.end()` restores the exact observer state (flight back), and `NP.replanFrom()` lets the NPC carry on. Simulation, lifts and schedules never pause.
* **Frame protocol.** Like Holdfast/Tây Du Ký the world runs in a kept-alive gallery iframe and drives the gallery's single radio (`window.LW`): no second global music player; ambience runs on `AU.amb`/`AU.str`.
* **Determinism.** World generation, NPC plans and auto-weather use seeded `mulberry32`; `Math.random` is only used for render-only effects (embers, bird chirps).

## 4. Controls
Observer: left-drag orbit · right-drag / Shift-drag pan · wheel zoom · Q/E rotate · WASD/arrows pan · +/- zoom · **R** overview · **H** hide UI · **Esc** (leave experience → close card → back to gallery) · **1–4** seasons · **N** night · **Space** music. Touch: one finger orbit, two fingers pinch/pan, tap an NPC. NPC card: *Follow* (chase camera), *View through their eyes* (passive POV), and the experiences available for that person.
Experiences: see `STATUS.md`.
