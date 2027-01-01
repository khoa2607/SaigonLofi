# Saigon street benchmark

One street corner, its park and a canal that set the art standard for the Saigon city world. Open `saigon/street/` over http
(`?z=0|1|2`, `?light=day|dusk|night|auto`, `?rain=1`, `?x=&y=` in metres, `?seed=`). The city map itself still uses the earlier art.
The version before the depth and light pass is frozen in `saigon/street/v1/` as a regression benchmark: do not edit it.

## How it is made

| File | What |
|---|---|
| `st-kernel.js` | Shapes in metres to depth, normal and material; two sun shadow maps (high for day, low from the left for dusk), contact shading, edges; mirrored worlds; the light itself (`LIGHT`, `overcast`, `paint`) |
| `st-people.js` | People and riders, drawn in pixels: 62 px tall, 18 px heads, five tones a colour, folds, eleven garments, rain capes |
| `st-sprites.js` | Motorbikes, cars, van, bus, cyclo, sampan, looks by seed, picture cache. Each picture carries its day shadow, dusk shadow and contact shadow |
| `st-kit.js` | Plaster, tiles, bark, lettering with Vietnamese marks, house builder, trees, poles, wires, lamps, stalls |
| `st-river.js` | Canal: wandering shores, water by depth, mud and foam, rocks, reeds, nipa, lotus, stilt houses, jetty, skiffs |
| `st-scene.js` | The layout, where rain collects, and the tiles |
| `st-sim.js` | Signal, drivers, walkers, crossing, boats (no DOM, seeded) |
| `st-main.js`, `st-worker.js` | Page; painting in two (phone) to four workers; light steps, water, rain, leaves, mirror images of moving things, lamps of vehicles |

City is 16 CSS px a metre, Street 32, Close 64. Art is painted at 32 px a metre (16 at City on ordinary screens).

**Light.** A tile stores colour, two sun shares, lamp share, glow, sky share, kind and depth; light is only put on when it changes, in small
steps painted out of sight and shown at once. Nothing full-screen is relit every frame.
**Reflections.** Real mirrored geometry, squashed to 0.7, painted once per tile; the page only slides whole rows by whole pixels.
**Traffic.** A path is the middle of a carriageway; each driver has a place across it, speed, following distance, reaction time and nerve. A
last check on the real bodies keeps them apart.

## State

Implemented: street, side street, park and canal; day, dusk, night and a slow automatic cycle; rain with puddles; about 50 to 115 vehicles.

Partial: not in the gallery; no music, seasons or events; people have four facing directions; leaves sway by one pixel, trunks do not;
the sun has two positions and dusk blends between them, it does not travel; the cross street's signal has no lit lens of its own;
houses and trees are still generated from a small kit; the layout is invented (borrowed street names, and there is no canal at that corner).

Planned, only after the look is approved: use this art in the city renderer with the real street geometry.

Measured in headless Chrome, one page at a time: about 60 fps at every distance at 1440 x 810 and at 844 x 390 @3x, also in night rain;
9 to 15 ms (desktop) and 1 to 9 ms (phone size) to draw a frame; first full picture after about 8 s and 6 s. No real phone has been tested.

Tests: `node tests/saigon-street.mjs [seed]`, `node tests/saigon-street-browser.mjs [desktop|phone] [--shots <dir>]`.
Screenshots: `screenshots/street2-*.png` (this version), `screenshots/street-*.png` (v1).
