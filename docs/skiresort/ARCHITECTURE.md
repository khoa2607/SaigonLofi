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
| `sr-terrain.js` | The layout (`LAYOUT`), the 161×161 heightfield (3 m grid): massifs + ridged noise + rim, village plateau, lake basin, river channel, six carved ski runs, station/camp/viewpoint pads. One flat-shaded non-indexed mesh; `Hs`/`normalAt` are the shared ground truth for rendering, NPCs and physics. `recolor()` repaints triangles per season/snow cover (colour attribute only) |
| `sr-world.js` | Rock skirt + cloud sea, draped footpaths/bike trails, ~2900 trees (3 pine variants + larch, instanced, per-instance colour/scale), 900 rocks, 1800 wildflowers, flowing river ribbon, lake, season colouring |
| `sr-buildings.js` | Procedural alpine architecture (chalets, hotels, cafes with real interiors, chapel, stations): parts merged into 6 meshes (walls, roofs, roof snow, glowing windows, glass, trim) |
| `sr-lifts.js` | Gondola (base→mid→summit) and 3 chairlifts: towers raised until the cable clears the ground, cable catenary, carriers (instanced) that slow down in stations, plus the tubing carpet |
| `sr-props.js` | Lamps, fountain, Christmas tree, market/festival stalls, ice rink, camp, picnic tables, bridge, viewpoints, piste poles, snow-park features, snowmen; season groups are shown/hidden |
| `sr-env.js` | Sky dome shader (sun/moon/stars), sun path per season, shadows following the camera target, fog, drifting clouds, valley mist, GPU rain/snow/leaf/petal particles, seasons, day/night, weather state machine |
| `sr-camera.js` | Damped orbit camera (mouse, touch, keyboard), follow, fly-to, snapshot/restore, override hook for experiences |
| `sr-nav.js` | Walking graph from the authored paths + points of interest, A* route |
| `sr-npc.js` | The people: plans/steps state machine, lift queues and carrier boarding, run following, instanced rendering (12 meshes), screen-space picking, highlight |
| `sr-xp.js` | Experience framework + modes: POV, ski, snowboard, snow tube, walk, gondola, cafe |
| `sr-audio.js` | Layered alpine ambience on the shared radio's AudioContext (no second player) |
| `sr-events.js` | Window/lamp glow, campfire embers, New Year fireworks, notices |

## 3. Key design decisions
* **One ground truth.** Terrain, NPC paths, physics and cameras all sample `Hs(x,z)`; runs are carved into the grid so skiing follows real slope. Season, time and weather never rebuild geometry: terrain recolours its colour attribute, trees/rocks/flowers change instance colour/scale, snow roofs/props toggle visibility, rivers freeze by material.
* **Cheap people.** Agents are plain objects with a plan (list of steps). Walking uses an A* graph; skiing follows the run centre line with a weave; lifts are shared carriers (`c.occ`), so NPCs, the player's gondola ride and the queue all use the same mechanism. Cost: ~0.6 ms JS/frame for 250 agents (measured). Night/storms send guests indoors (`pop` threshold per agent).
* **Experiences borrow an NPC.** `XP.begin(agent, mode)` saves the observer camera, flags the agent `ctrl`, takes the camera; `XP.end()` restores the exact observer state (flight back), and `NP.replanFrom()` lets the NPC carry on. Simulation, lifts and schedules never pause.
* **Frame protocol.** Like Holdfast/Tây Du Ký the world runs in a kept-alive gallery iframe and drives the gallery's single radio (`window.LW`): no second global music player; ambience runs on `AU.amb`/`AU.str`.
* **Determinism.** World generation, NPC plans and auto-weather use seeded `mulberry32`; `Math.random` is only used for render-only effects (embers, bird chirps).

## 4. Controls
Observer: left-drag orbit · right-drag / Shift-drag pan · wheel zoom · Q/E rotate · WASD/arrows pan · +/- zoom · **R** overview · **H** hide UI · **Esc** (leave experience → close card → back to gallery) · **1–4** seasons · **N** night · **Space** music. Touch: one finger orbit, two fingers pinch/pan, tap an NPC. NPC card: *Follow* (chase camera), *View through their eyes* (passive POV), and the experiences available for that person.
Experiences: see `STATUS.md`.
