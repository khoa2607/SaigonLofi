# Saigon street benchmark

One street corner that sets the art standard for the Saigon city world. Open `saigon/street/index.html` over http
(`?z=0|1|2`, `?light=day|dusk|night`, `?x=&y=` in metres, `?seed=`). The city map itself still uses the earlier art.

## How it is made

| File | What |
|---|---|
| `st-kernel.js` | Shapes in metres (faces, capsules, ellipsoids, lofts, leaves) to depth, normal and material; sun shadow map, contact shading, edges. Also the flat-tone, inked pictures of vehicles |
| `st-people.js` | People and riders, drawn in pixels: 62 px tall, 18 px heads from hand-set pixel maps, two or three tones, ink outline. Riders are placed by the bike's own seat, grips and foot boards and hidden by depth |
| `st-sprites.js` | Five motorbike models, cars, van, bus, cyclo, looks by seed, picture cache. The modelled people only throw shadows |
| `st-kit.js` | Plaster, tiles, bark, lettering with Vietnamese marks, house builder, shop rooms, five tree species and palms, poles, wires, lamps, stalls |
| `st-scene.js` | The layout and its tiles |
| `st-sim.js` | Signal, traffic, walkers, crossing (no DOM, seeded) |
| `st-main.js`, `st-worker.js` | Page; painting in up to four workers; moving pictures put in by depth |

City is 16 CSS px a metre, Street 32, Close 64. Art is painted at 32 px a metre (16 at City on ordinary screens).

## State

Implemented: the street, side street and park edge; day, dusk and night; 50 to 80 vehicles, most of them motorbikes.

Partial: the page has its own small controls and is not in the gallery; no music, rain, seasons or events; trees do not sway;
only four facing directions for people; the layout is invented, its two street names are borrowed and it is not the real junction.

Planned, only after the look is approved: use this art in the city renderer with the real street geometry.

Measured in headless Chrome: 60 fps at every distance at 1440 x 810 and at 844 x 390 @3x; 7 s to paint one view when
run alone. No real phone has been tested.
