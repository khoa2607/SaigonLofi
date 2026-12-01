# Ski Resort — status (alpha)

Branch `feature/ski-resort-world`. Run: `python -m http.server 8765` (or `serve.bat`) in the repo root, open `http://localhost:8765/` and choose **Ski Resort**; or `http://localhost:8765/skiresort/index.html` directly. URL options: `?season=spring|summer|fall|winter|auto&time=morning|noon|dusk|night|auto&wx=clear|cloud|rain|snow|fog|wind|auto`.
Tests: `node tests/skiresort-browser.mjs [--shots=DIR]` (Node 22 + Chrome/Chromium; software WebGL is fine).

## What exists (implemented and covered by `tests/skiresort-browser.mjs`)
**World** — a 480 × 480 m bowl of real 3D terrain (peak ≈ 165 m, lake and river at ≈ 0 m): five areas, geographically connected.
* *Summit* — peak, gondola top station, glazed Gipfel restaurant, Summit Terrace viewpoint, black "Summit Face" (snow all year above the summer snow line).
* *Upper mountain* — Eagle Ridge (red) with its chairlift, Snow Park (park features, floodlit) with its chairlift.
* *Mid mountain* — gondola mid station, Pine Valley (blue), the tubing lane and carpet lift, forest bike trails, West Viewpoint.
* *Base village* — plaza (fountain, Christmas tree / harvest stalls), two hotels, café, lodge restaurant, chapel, shops, ~47 chalets, ice rink, gondola base.
* *Alpine valley* — lake, river with a plank bridge, lake trail, campsite, picnic spots, Sunny Meadow (green) with its chairlift.
* Three pine variants + larch, rocks and cliffs, wildflowers, draped paths; low-poly flat-shaded art, gradient sky, clouds, mist.

**Seasons** (buttons, `1–4`, optional auto-cycle; all change the actual world): *spring* melting snow line, fresh leaves, flowers, wide streams, petals, snow tubing and snowmen on the maintained tubing lane, skiing only up high; *summer* green, flowers, lake, hikers/bikers/picnic/camp, gondola sightseeing, glacier skiing on the summit only; *autumn* gold/orange foliage, falling leaves, harvest stalls and pumpkins, campfire, photographers; *winter* snow everywhere, frozen lake/river, snow on roofs, Christmas market and tree, ice rink, skiing/snowboarding/tubing, floodlit night skiing, New Year fireworks around midnight.

**Day/night and weather** (dock panel, no rebuilds): auto day cycle or Morning/Noon/Dusk/Night; sun path per season, shadows, stars/moon, glowing windows/lamps/glow sprites. Auto, Clear, Cloudy, Rain, Snow, Fog, Wind; precipitation is alpine-plausible (rain below the freezing level, snow above it, winter = snow; "Snow" in a warm season is a cold snap that dusts the ground and melts again), morning valley mist, drifting clouds, spindrift in winter wind.

**People** (250 desktop / 170 mobile): skiers, snowboarders, tubers, tourists, parents + children, hikers, mountain bikers, photographers, ice skaters, campers, lift operators, café staff, shopkeepers, ski patrol. They queue and ride the real gondola/chair carriers, ski the runs (they sometimes fall), tube, bike, hike, sit in cafés, build snowmen, skate, shop, stroll the market, and go indoors at night or in storms. Hover highlights, click opens a card (name, role, activity, destination).

**Experiences** (shared framework, camera restores exactly on exit, simulation never pauses): *View through their eyes* (passive POV for anyone), **Ski / Snowboard / Snow tube** (gravity along the real slope, edge grip, steering, tuck, brake, hop, jumps off drops, tree/rock/building collision with shake, water and no-snow handling, map edge, own skis/board visible), **Walk** (first-person, collision, slopes, water), **Gondola** (real cabin on the real cable: wait in the queue, board, base → mid → summit, ride back down, look around freely), **Café** (sit at a window table inside the modelled café, warm interior light, mountain view through the glass, change seat with A/D).

**UI / audio** — the shared Lofi Worlds look (VI/EN), season/time/weather/sound/zoom/hide/fullscreen/back controls, mobile layout with touch orbit/pinch and an on-screen pad for skiing/walking. Alpine ambience on the shared radio (wind, pines, snow wind, water, rain, lift hum/clanks, skis, café chatter, crowd, campfire, birds, owl, crickets, chapel bell, firework bangs). No second music player.


## Quality upgrade — Milestone 1: mountain terrain and materials (awaiting review)
* **Snow surface.** No more per-triangle brightness jitter on snow: colours are computed per grid vertex and interpolate smoothly; snow and grass use smooth shared normals. Exposed rock keeps flat facets taken from 6 m block triangles (big planar faces instead of 3 m crinkles), and the shader suppresses facets wherever the ground is snow-covered, so the same slope is smooth under winter snow and faceted rock in summer (no rebuild). Shaded snow gets a cool blue ambient tint (neutral at night and under heavy cloud), coherent low-frequency tone variation, baked concavity shading, and sparse view-dependent sparkle only on sunlit snow within ~95 m of the camera.
* **Mountain formations.** The stacked Gaussian blobs are replaced by a ridge network: a main crest with distinct summits (sharp main horn, notched twin summit, rounded eastern shoulder, western dome), spurs and arêtes with bowls between them, cliff bands (terraced ledges) on rocky high ground, and gullies/couloirs carved by a flow-accumulation pass. Key elevations kept close to before (gondola top 130 m, mid station 40 m, summit ≈154 m) so lifts, runs and stations still fit.
* **World edge.** The vertical rock skirt is gone. The terrain continues past the edge as a non-playable backdrop (exact edge heights at the seam, broad peaks 700–900 m out turning to silhouettes in the fog, foothills to the south sinking into the cloud sea) with a backdrop forest continuing the treeline. Playable dimensions are unchanged (480 × 480 m); the camera's ground clearance follows the backdrop.
* **Boulders** gather at the foot of slopes (talus) instead of dotting the faces; snow caps on their upper faces instead of whitening the whole rock. Frozen winter shores are snow, not a sand ring.
* **New check** in `tests/skiresort-browser.mjs`: *terrain: one ground truth* — mesh vertices equal the grid, `Hview = Hs` inside, the backdrop seam is continuous (max 0.57 m across a 0.5 m step), all walking NPCs stand exactly on `Hs` (193 sampled), no building sinks below `Hs`, the camera never dips under `Hview` in a full low-pitch orbit. Review screenshots: `node tests/skiresort-shots.mjs --out=DIR` (fixed views × seasons).
* **Measured** (suite view, software GL): 77 draw calls (was 76), ≈0.74 M triangles (was ≈0.51 M; +≈0.13 M backdrop forest, +≈0.05 M backdrop terrain, rest from views now showing more terrain), JS ≈0.68–0.74 ms/frame (was ≈0.6; terrain adds no per-frame JS), season switch 7–12 ms. Terrain build ≈150 ms in Node (was ≈130 ms). Real-GPU frame rate not measured.
* **Limitations.** On partly snowy steep ground the vertex-colour interpolation leaves grey wedge gradients between snow and rock vertices. The backdrop is decorative only (no NPCs, collisions or experiences beyond the edge; skiing/walking still stop at the world edge, which now looks like open terrain). Ski runs are unchanged (Milestone 2); building placement is unchanged (Milestone 4). Eagle Ridge's top is ≈18 m lower than before, so the red run is a little shorter.

## Tests run (final) and results
| Suite | Result |
|---|---|
| `node tests/skiresort-browser.mjs` (new; 40+ checks: boot, world content, seasons, no-rebuild, time/weather, people mix, picking + card, all 7 experiences incl. camera restore, gondola chain, tree collision, Esc stack, audio wiring, JS cost, mobile 390×844 touch, gallery open/return/resume/Esc, other worlds still open) | **ALL PASS** (desktop, mobile and gallery runs had zero console/page errors) |
| `node tests/lofi-audio-browser.mjs` (existing: one shared radio across gallery + framed worlds) | **PASS (42 checks)** on the branch |
| `node tests/holdfast-browser.mjs` (existing) | main: **PASS**. Branch: 9/10 checks pass; **one expected difference**: it hard-codes "8 gallery cards" and the gallery now has 9 (the new Ski Resort card). The existing test was deliberately **not** edited; update that count when this branch is merged. Holdfast boot, frame, back-to-gallery and Saigon smoke all pass. |
| Soak (ad-hoc, not committed): 4 seasons × 36 000 simulation steps (≈ 2 h of resort time at 0.2 s steps, auto weather cycling through all six states, auto time) | no page errors, 0 NaN positions, 0 agents stuck in a queue > 15 min or on a lift > 10 min, longest queue 8 people |

## Measurements (headless Chrome, software WebGL, 1366×800 — not a GPU)
* Static scene: 76 draw calls, ≈ 0.51 M triangles, 82 geometries, 4 textures; JS simulation + animation ≈ **0.6 ms/frame** for 250 people (measured by the suite).
* Season switch ≈ 12–32 ms; time/weather changes create no geometry (asserted).
* Software GL renders a frame in ≈ 0.4–0.8 s, so frame rate on real hardware was **not** measured here; the budget above is the evidence (draw calls/triangles are low for a mid-range laptop or phone).

## Known limitations / not done (honest list)
* No tree sway or animated cloth; wind is shown through clouds, particles, mist and audio. Water is a flat animated sheet (no reflections).
* Bikers are shown by POV/Walk only — no active mountain-biking control. Ice-skating is not an active experience either. Café has no interior walking (sit and look only).
* NPCs do not avoid each other or collide; faces and hands are minimal low-poly shapes; no speech. Families follow their parent with simple trailing.
* The "Snow Mountain" concept card that already existed in the gallery is untouched; Ski Resort is a separate, single live card.
* Visual tuning was done in software GL only; the thumbnail is a 2D pixel postcard like the other cards.
* Audio is synthesised noise/oscillator layers (no samples); it is tested for wiring and response to weather, not by ear.
* The tubing lane is groomed snow in spring only because it is a snow-maker run; other low runs are bare in spring/summer by design.
