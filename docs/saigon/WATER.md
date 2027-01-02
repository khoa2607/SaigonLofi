# Saigon: water, banks, boats, air

One system paints and moves all water of the map: river, canals, creeks, ponds. Nothing in `geo/` was changed for it.

## How it works

| Step | Where | What |
|---|---|---|
| Course | `SGW.at` in `saigon/sg-water.js` | half width, direction of flow and name of the nearest mapped course (54 courses) |
| Shore | `SGW.shore` | the water outline of a square cut into pieces of at most 20 m, each with its land side and its kind of bank |
| Banks | `SXW.bank`, `SXW.face`, `SGW.props` | ground strip, wall and furniture of each kind |
| Still colours | `SXW.finish` in `saigon/sx-water.js` | depth, silt near the shore, river / canal / pond palettes, broad streaks, how strongly each place mirrors |
| Moving surface | `SXW.surface` | two ripple patterns crossing each other plus a slow one, carried by the flow, 12 steps a second; troughs, sky light, crests, glints, foam at the shore, rain rings |
| Mirrors | `SXT` and `SXV.paint` | houses, trees, bridges with their undersides, boats; the sky of the hour in wide soft bands; lamps and windows as broken columns after dark |
| Boats | `water()` in `saigon/sg-sim.js`, `F.BOAT` in `saigon/sx-fleet.js` | see below |
| Air | `V.clouds`, `V.puffs` in `saigon/sx-view.js` | soft cloud shadows up to zoom 8, clouds seen from above at zooms 2 to 5, birds |

Level of detail: only rows of the screen that hold water are touched. Zooms 0 to 3 use finer, calmer patterns; boats there are a few pixels with a wake.
Boats away from the camera move every 16th step. Moored boats and hyacinth exist only round the camera.

## The nine kinds of bank

`quay` Bến Bạch Đằng's promenade; `tt` Thủ Thiêm's riverside park; `wall` embankment with rail, lamps, steps; `port` high wall with bollards, tyres, crates;
`house` houses on posts with jetties; `park`; `green` earth bank with reeds and bushes; `nipa` nipa palm in the south; `pond`.
`SGW.kind` picks by place, by the built-up grid and by what stands on the shore.

## Boats

Sampan, trip boat, water taxi, cargo boat, barge, tug, river bus, dinner boat, ferry, ship. A boat stays on the stretch where the channel has room for it in both
directions, keeps right, and waits behind a slower one. Speed decides the lane. Courses are rounded off at bends and corrected for speed over ground.
Dinner boats sail from 16:00 to 01:00, south of Ba Son bridge. River bus and ferry lines are the mapped ones.

## Known and estimated

| From sources | Estimated |
|---|---|
| positions and outlines of all water, bridges, piers, ferry and river bus lines (OpenStreetMap) | the kind of bank on most stretches, and its material |
| Bến Bạch Đằng is a renovated riverside park with the river bus pier and dinner boats | where exactly boats are moored, how many, their colours |
| Thủ Thiêm's riverside park between Ba Son bridge and the tunnel, with sunflowers, and its pier | the size of the flower beds |
| thousands of houses on or over the canals of Districts 4, 7 and 8 | which houses; clearance of these banks is under way, so the map shows a state that is passing |
| | water hyacinth, flow speeds (the real river turns with the tide; here it always runs downstream) |

## Limits

- Mirrors of moving things are simple flips.
- The Thủ Thiêm side is sparse after dark because little is mapped there yet.
- Trees and houses do not sway with the cloud shadows; shadows stop at zoom 8 (zoom 6 on phones) to keep frames steady.

Test: `node tests/saigon-water.mjs`.
