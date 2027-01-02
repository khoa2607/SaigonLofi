# Saigon: A Living City. Status

A continuous pixel-art map of Ho Chi Minh City in `saigon/`, opened from the gallery next to the original *Saigon Through Time*, which is unchanged.
Branch: `feature/saigon-world-redesign`. Not merged.

**In progress: the whole city in the street's art.** The refined street (`saigon/street/`) is the approved standard; its renderer and parts now paint the city itself. Done so far:

| Phase | State |
|---|---|
| A. Foundation: renderer, coordinates, chunks, pictures, first view | done |
| B. District 1 | landmarks and streets done; Nguyễn Huệ's promenade, hotel roofs still to refine |
| C. Districts 3, 4, 5, 10 | own character in place: villas and trees in 3, Chợ Lớn shophouses, assembly halls, Thiên Hậu and Cha Tam in 5, markets, pagodas; painted boards and lantern garlands over Lương Nhữ Học, Phùng Hưng, Triệu Quang Phục and Hải Thượng Lãn Ông |
| D. Districts 6, 7, 8 | markets in 6, malls, villas and wide green roads in 7, canal houses on posts in 8 (and 4); Phú Mỹ Hưng landscaping open |
| E. District 2 / Thu Thiem, District 9 | villas, towers, metro stations; farmland on the open outskirts of 9; Thủ Thiêm has its riverside park, the quarter behind it is still sparse |
| F. Integration and polish | open |
| Thảo Cầm Viên | done: mapped perimeter, no streets inside, main gate, museum, temple, 20 enclosures with 149 animals of 20 kinds, 1,717 trees, visitors, day to night and rain. gate and temple are drawn after photographs and 9 animals stand where the zoo's own visitor map shows them; the outlines of those pens, 3 whole enclosures and which animal lives in a fourth are estimated (`GEODATA.md`); 60 fps at 1280 × 860 |
| Colour | bright palette for every district, zoom, hour and weather (`ARCHITECTURE.md`, Colour). It replaces the dark grade of `screenshots/23` to `25`; before and after in `26` to `28`. The far view has lit windows and traffic at night but no street-lamp pools |
| Water, banks, boats | done for the whole map: nine kinds of bank, moving surface, ten kinds of boat, golden and blue hour, cloud shadows. Kinds of bank are mostly estimates: `WATER.md` |
| Kerbs, wet streets, traffic | one kerb system, dry streets in dry weather, dense motorbike streams: done. Open: no dropped kerbs at shop doors and driveways; paving patterns can change abruptly at a corner where two streets have different stones; below zoom 8 kerbs are the simpler bands; many plain side walls face the viewer |

## Audit of the original world, and what was decided

| Area | Found | Decision |
|---|---|---|
| Map and renderer (`js/city.js`, `js/build.js`, `js/main.js`) | one hand-made street corner per era, drawn whole into one canvas | **kept as its own world**; a city of 700 km² needs chunks and zoom levels, so the new world has its own renderer |
| Traffic (`js/sim.js`) | fixed routes on that corner | **replaced** in the new world by a simulation on the real road network |
| Radio, playlists, YouTube (`js/audio.js`, `js/library.js`, `js/yt.js`, `js/dock.js`) | shared by every world | **kept untouched**, the new world drives the gallery's one radio |
| Ambience (`js/ambient.js`) | shared engine | **kept**, the city feeds it from place, zoom, hour and weather |
| Seasons, time, weather, events, VI/EN | same controls in every world | **kept as controls**; drawn anew for the city; clouds, storm and fog added |
| Era switch (1960s to today) | belongs to the street corner | stays in the original world |

## Implemented

- **Geography.** 31.7 × 23.2 km from OpenStreetMap: 197,781 road links, 162,674 junctions, 81,631 mapped buildings, 1,657 bridge links, 756 signalled junctions, 7,950 crossings, 3,720 bus stops, rivers, canals, parks, metro line 1 and the Cát Lái ferry. Districts 1 to 11, Bình Thạnh, Phú Nhuận, Tân Bình, Tân Phú, Gò Vấp and Thủ Đức as labels.
- **One map, thirteen zoom levels.** No separate scenes. 768 chunks load and unload around the camera; tiles are painted in web workers.
- **21 hand-modelled landmarks plus 3 bridges**: Bến Thành, Bitexco, Notre-Dame, Post Office, Independence Palace, Opera House, City Hall, Landmark 81, Bình Tây, Turtle Lake, Tân Định, Nhà Rồng, Majestic, Continental, Rex, Vietcombank Tower, Times Square, Saigon Centre, Thủ Ngữ, War Remnants Museum, Jade Emperor Pagoda; Ba Son, Phú Mỹ and Mống bridges.
- **Schools and universities**: 998 named institutions at their real places, about 870 of them as campuses with gate, name board, walls, yard and trees; Lê Hồng Phong modelled by hand; labels, 15 entries in the places list; pupils, parents and busier streets at school hours. See [`SCHOOLS.md`](SCHOOLS.md).
- **Traffic**: motorbikes (one to three riders, helmets, delivery boxes, ponchos), bicycles, cyclos, hatchbacks, sedans, SUVs, taxis, ride-hailing cars, vans, minibuses, buses, trucks, container lorries, ambulances. They keep right, respect one-way streets, queue at stop lines, obey signals, overtake and turn on curves. Cyclos ride only on ordinary central and Chợ Lớn streets; no lanes were invented for them.
- **People and street life**: walkers on pavements and zebras, plazas, food carts with their own opening hours, parked motorbikes, umbrellas in rain. River boats, cruise ships, water bus, ferry, metro trains.
- **Day and night, weather** (clear, cloud, rain, storm, wind, fog), wet reflections, four seasons, **Tết** (lanterns, flags, lion dance on Nguyễn Huệ, fireworks), **2/9** (flags, lights, fireworks), **Halloween**, **Christmas**.
- Places list with fly-to, street names, landmark and district labels, phone layout, saved preferences.

## Partly implemented

- **Detail outside the centre.** Every district has its real streets, water, parks and mapped buildings, but most houses are generated: OpenStreetMap has few small houses, so about 1.8 million row houses were placed along real streets. They are plausible, not surveyed. District 1 is the art benchmark; elsewhere there are fewer special buildings.
- **Buses** run on streets of a real route number and call at real stops, but follow that route only inside the simulated area. No timetable.
- **Heights** come from the map where it gives them, else from size and type; towers are drawn about 40 % shorter than true scale so streets stay visible.
- **Signals**: real positions, invented timing (one 46-second cycle for all).
- **Neighbourhood activity** differs by density, carts, cyclos and opening hours; there are no unique scripted scenes per district except Nguyễn Huệ at Tết.
- **Roundabouts and underpasses** follow the mapped geometry; priority at roundabouts is simplified, and vehicles in tunnels are hidden.

## Planned

- Landmark models for the other districts (Thiên Hậu Temple, Giác Lâm, Tân Sơn Nhất, Suối Tiên).
- Construction sites with cranes, flood tide, flower boats at Bến Bình Đông before Tết.
- A street-by-street check of the generated houses in Districts 7 and 9.

## Limits

- **The reference video could not be watched**: the development network blocks YouTube. The art follows the written brief only; nothing was copied from the video.
- The map is a snapshot from July 2026 and includes OpenStreetMap's mistakes and gaps. No Google imagery or data was used.
- Only the area in view is simulated. Traffic starts afresh when the camera comes back.
- The world needs http (workers and `fetch`), like the other framed worlds, and a browser with `DecompressionStream` (2023 or later).
- Fronts of buildings of a family (churches, temples, markets) are turned towards the viewer's side, which is not always the real one. Footprints too ragged for a model stay ordinary buildings.
- The far view is a picture made with spring trees and no festival; seasons and festivals show from zoom 4.
- Map data adds 34 MB to the repository; a visit downloads only the overview (1.5 MB) and the chunks it sees.

## Measured (headless Chrome, software rendering, 1440 × 900)

Rush hour, night, rain: 56 to 60 fps at zoom 11 (44 to 51 before light changes were spread over frames), 60 fps at 9 and below (15 to 2 ms of script a frame). First picture after 0.9 to 1.5 s, full detail after 8 to 13 s on 4 cores, the far view complete after 0.6 to 1.4 s (the street prototype took 6 to 8 s to its first picture). Median tile about 180 ms in a worker, slowest 1 s. Page heap 330 to 350 MB. Phone-sized window at 3x: first picture 2.4 s. Real phones have not been tested.

## Tests

| Command | What |
|---|---|
| `node tests/saigon-geo.mjs` | landmark positions against published coordinates (worst 42 m), districts, connected road network (98.1 %), rivers and canals, raised bridges, houses clear of roads and water, tile seams |
| `node tests/saigon-grade.mjs` | the colour grade: navy darks, luminous highlights, readable shade, gold lamps, emerald leaves, neutral greys, unchanged skin, tiles and sprites lit alike, smooth hours, rain, no black holes in real places |
| `node tests/saigon-kerb.mjs` | kerbs: true corner circles, no steps, T-junctions, width changes; streets dry in dry weather, hollows fill by degrees; tile seams |
| `node tests/saigon-city-art.mjs` | ten districts painted and lit, every landmark modelled and on its footprint, light and shadow across tile edges, pictures of everything that moves, festivals, determinism |
| `node tests/saigon-city-kinds.mjs` | every building of a family is a full model on its footprint and within its height; villas and canal houses only where they belong, houses on posts over water with land at the door; yards on open ground; landmarks unique; far view complete |
| `node tests/saigon-sim.mjs [secs] [seed]` | no red-light running, right-hand traffic, lanes, overlaps, flow, pedestrians, cyclo streets, bus stops, carts, boats, determinism |
| `node tests/saigon-city-browser.mjs [page\|gallery] [--shots dir]` | zoom 0 to 12, streaming, day/night, weather, events, seasons, languages, preferences, fps; one radio through the gallery, sleep and wake, the original Saigon |

Screenshots: `docs/saigon/screenshots/`.
