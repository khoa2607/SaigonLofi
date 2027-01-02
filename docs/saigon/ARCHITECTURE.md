# Saigon city world: architecture

Plain scripts, no build step. Everything except the page is DOM-free and runs in Node for the tests (`tests/saigon-load.mjs`).

| File | Role |
|---|---|
| `tools/saigon-geo/build.py` | offline: OpenStreetMap extract to `saigon/geo/` |
| `saigon/geo/overview.gz`, `geo/c/<cx>_<cy>.gz` | city overview; 1024 m chunks (roads, ground, buildings, houses, trees, stops) |
| `sg-data.js` (SG) | projection, chunk decoding, geometry helpers |
| `street/st-kernel.js` (STK), `st-kit.js` (STT), `st-people.js`, `st-sprites.js` | the street benchmark's renderer and parts, shared by the city: shapes resolved to pixels, two sun maps, lamps, mirrors, houses, trees, people, riders, vehicles |
| `sx-kerb.js` (SXE) | the edge of every street: distance to the kerb line, corners, width changes, street types |
| `sx-ground.js` (SXG) | ground, roads, markings, pavements, river banks as one raster per tile |
| `sx-kit.js` (SXK) | houses and mapped buildings in the street's art, varied by district; facades, curtain walls, shops, roofs |
| `sx-land.js` (SXL) | hand-modelled landmarks and bridges, on their real footprints and headings |
| `sx-city.js` (SXC) | buildings with an architecture of their own: churches, pagodas, assembly halls, temples, mosques, Cao Đài, markets, metro stations, malls, sport; villas and gardens, canal houses, yards |
| `sx-scene.js` (SXT) | one tile from its chunks (zoom 4 to 11), or from a ready picture (0 to 3) |
| `geo/o/<z>_<x>_<y>.webp` | the ready pictures of zoom 0 to 3: colours above; sun, windows, lamplight and water below, so they still follow the hour. `SGT.overview` draws the tile if one is missing |
| `sg-zoo.js` (SGZ) | Thảo Cầm Viên: plan of the garden, what stands where, path net, seeded animals and visitors. DOM-free, used by page, workers and tests |
| `sg-water.js` (SGW) | water: courses, shores, kinds of bank, what stands on them, moored boats, hyacinth. DOM-free, page, workers and tests |
| `sx-water.js` (SXW) | water: colours, banks' art, the moving surface. See `WATER.md` |
| `sg-edu.js` (SGE) | schools: names and labels, who comes and goes at the gates by the hour, how much busier their streets are. DOM-free, page and tests |
| `sx-edu.js` (SXE2) | schools: Lê Hồng Phong, the building family `edu` with the looks of known campuses, gates, walls, courts, stands. What stands on the grounds comes in the chunk key `u`, laid out by `tools/saigon-geo/edu.py` |
| `sx-zoo.js` (SXZ) | its art: gates, museum, temple, pens, plants, kiosks, and every animal in eight poses |
| `sx-fleet.js` (SXF) | pictures of everything that moves, by kind, look, heading, pose and size |
| `sx-worker.js` | paints tiles and pictures off the main thread |
| `sx-view.js` (SXV) | light by hour and weather; tiles, shadows, mirrors, vehicles, people, rain, leaves, fireworks into one frame |
| `sg-sim.js` (SGS) | traffic, people, boats, trains around the camera; seeded |
| `sg-tile/ground/build/sprites/landmarks/scene/view.js` | the first art. Parts are still used: geometry helpers (trees, lamps, text), the overview, decoding. `sg-worker.js` is no longer loaded |
| `sg-audio.js` (SGA) | what the place sounds like, for the shared ambience engine |
| `sg-main.js`, `index.html`, `sg-theme.css` | page: camera, streaming, clock, labels, dock, gallery frame |

**Coordinates.** Map metres: x east, y south, origin 10.7719 N 106.6983 E; used in `geo/`, URLs, saved preferences and place lists. World metres are the same map turned by 60 degrees (`SG.rot`, back with `SG.geo`), done once when a chunk is decoded. The turn makes District 1's street grid run along the picture's diagonals, so most fronts face the viewer. North is therefore to the upper right, not up. The river keeps its shape and neighbours their places.

Screen: `sx = (x - y) p`, `sy = (x + y) p / 2 - 1.2247 z p`, `p = 2^(zoom - 6)` art pixels a metre, heights true to scale with the ground. Towers above 24 m are drawn about 40 % shorter than life, all by the same rule, so that streets stay visible.

**Tiles.** 384 x 384 art pixels, each independent of its neighbours: what stands outside but reaches in (roofs, shadows, lamplight, reflections) is included. To keep that reach finite, things cast evening shadows only up to 34 m of their height, and day shadows up to 50 m. A tile carries colour, height, material, day sun, evening sun, lamplight, glowing windows, sky share and, for water and hollows in the road, the mirrored scene. One tile serves every hour and weather; season and festival are part of its key because leaves and lanterns are painted in.

**Kerbs.** Every ground pixel knows its distance F to the kerb line of the whole road network (`SXE.field`; `SXE.at` for one point). Gutter, kerb stone, verge, walkway and building strip are bands of that one number, so they turn corners together and cannot cross or leave gaps. A corner is the circle touching both carriageways (radius by street type); two pieces of one street meet at a common width. Types: boulevard, town street, quiet street, small street without a formal pavement, lane, walking street, motorway. Below 4 pixels a metre the simpler bands are used.

**Wetness.** Roads are painted dry. Each ground pixel stores how easily it holds water (M 1 to 46, lowest places first), shines (47 to 70) or only darkens (71 to 100). Two states are driven by the weather: `wet`, the film (dries in 30 to 60 s), and `pud`, the hollows (fill slowly, dry in 100 to 160 s). Both are 0 in clear weather.

**Traffic density.** `DEN` (vehicles per km and lane by street class) x `P.rush` (district, main road, a fixed factor per street name) x `P.busy` (hour: busy from six to ten at night, two peaks). Motorbikes spawn in bunches, take free lateral lines, and draw over before a turn. Vehicles do not enter a junction they cannot leave; a ring of vehicles blocking each other is untied. The cap falls when a frame costs more than 11 ms.

**Colour.** Three steps, none of them a filter over the finished frame, so edges stay as painted. (1) *Pigment* (`STK.pigment`): when a tile or a moving picture is finished in a worker, its plain colours are made richer by hue: sunlit leaves to yellow-green and deep ones to blue-green, water to blue-green, roofs to terracotta, painted walls a little stronger; greys and skin stay. Crowns also lean a little to gold or blue every few metres. (2) *Light* (`STK.LIGHT`, hours in `SXV.light`): light blue-violet shade from the sky, warm sun and lamps, and never so dark that a wall in the shade loses its colour; dawn, day, dusk, a blue quarter of an hour, night; `STK.overcast` for rain. (3) *Film* (`STK.tone`): a curve per colour channel, blended with the hours, whose dark end is navy and whose bright end bends instead of burning out. Tiles (`SXV.paint`), vehicles, people and mirrors (`STK.lit`) use the same tables. Changing `LIGHT` needs nothing else; changing `pigment` needs the far view rebuilt (`overview.mjs`, `overview.py`). Checked by `tests/saigon-grade.mjs`.

**First picture.** Coarse tiles two levels up are asked for first and fill the screen, then the fine ones from the middle outwards, then one ring around the view, one at a time. Vehicles and people get their pictures from the same workers.

**Levels of detail.** 0 to 3: the painted city, shrunk beforehand. 4 to 5: real blocks as small boxes. 6 to 7: facades, trees, traffic as small pictures. 8 to 10: whole houses, shops, people, carts, furniture. 11: the street benchmark's 32 pixels a metre. 12: the same art twice as large.

**Budget.** Up to 720 vehicles and 340 people near the ground, 900 vehicles at zoom 7, 60 % of that on a phone; if a frame takes too long the crowd thins out. Vehicles keep their lit pictures between frames.

**Gallery frame.** `index.html?embed=1` uses the parent's `LW` radio, takes `{lw: 'sleep' | 'wake', lang}` and sends `{lw: 'exit', world: 'saigoncity'}`.

**URL parameters.** `x`, `y`, `z`, `hour`, `time`, `season`, `wx`, `ev`, `labels=0`, `seed`.
