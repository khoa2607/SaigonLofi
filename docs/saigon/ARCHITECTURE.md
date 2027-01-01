# Saigon city world: architecture

Plain scripts, no build step. Everything except the page is DOM-free and runs in Node for the tests (`tests/saigon-load.mjs`).

| File | Role |
|---|---|
| `tools/saigon-geo/build.py` | offline: OpenStreetMap extract to `saigon/geo/` |
| `saigon/geo/overview.gz`, `geo/c/<cx>_<cy>.gz` | city overview; 1024 m chunks (roads, ground, buildings, houses, trees, stops) |
| `sg-data.js` (SG) | projection, chunk decoding, geometry helpers |
| `sg-tile.js` (SGR) | raster kernel: prisms, planes, lines, shadows, ink, height buffer |
| `sg-ground.js` (SGG), `sg-build.js` (SGB), `sg-landmarks.js` (SGL) | ground, roads and markings; houses, buildings, street furniture; landmarks |
| `sg-sprites.js` (SGSP) | vehicles, people, boats, trains, carts, drawn by code at any angle |
| `sg-scene.js` (SGT) | one tile from its chunks (zoom 4 to 10) or the overview (0 to 3) |
| `sg-worker.js` | paints tiles off the main thread |
| `sg-sim.js` (SGS) | traffic, people, boats, trains around the camera; seeded |
| `sg-view.js` (SGV) | puts tiles, light, water, moving things and weather into one frame |
| `sg-audio.js` (SGA) | what the place sounds like, for the shared ambience engine |
| `sg-main.js`, `index.html`, `sg-theme.css` | page: camera, streaming, clock, labels, dock, gallery frame |

**Coordinates.** Metres, x east, y south, origin 10.7719 N 106.6983 E. Screen: `sx = (x - y) p`, `sy = (x + y) p / 2 - z p`, with `p = 2^(zoom - 6)` art pixels per metre. Tiles are 256 × 256 art pixels.

**Tiles.** Each has colour, height and light buffers. Height hides traffic behind buildings and finds wet ground and water for reflections; the light buffer lets one tile serve noon and midnight. Season and event are part of the tile key, because blossoms and lanterns are painted in.

**Levels of detail.** Zoom 0 to 3: overview, traffic as dots on main roads. 4 to 5: real buildings, dots. 6: simulated vehicles as small marks with lights. 7 to 10: full sprites, people, carts.

**Budget.** Up to 620 vehicles and 300 people; if a frame takes more than 15 ms of script the crowd thins out.

**Gallery frame.** `index.html?embed=1` uses the parent's `LW` radio, takes `{lw: 'sleep' | 'wake', lang}` and sends `{lw: 'exit', world: 'saigoncity'}`.

**URL parameters.** `x`, `y`, `z`, `hour`, `time`, `season`, `wx`, `ev`, `labels=0`, `seed`.
