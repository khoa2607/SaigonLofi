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


## Quality upgrade — Milestone 2 visual refinement (awaiting review)
* **Graded banks look like the mountain.** Every regraded cell is recorded (`M.carve`); it is coloured with the slope and hollow-ness the ground had before the pistes (so a bank on a rock face stays rock-coloured, on a meadow stays meadow, under winter snow stays snow) and is never faceted. Banks are gentler (7-18 m, wider where the cut or fill is deeper). No more grey quarry walls or green scars.
* **Readable network.** Groomed snow carries a grade tint that is faint close up and grows with distance (green, blue, red, dark grey for black, orange for the park), so the network reads from the overview without poles. Widths vary gently along each run (park and tube excepted). The groomed look follows the season (`uPiste`: full in winter, softer in spring, none in summer/autumn); summer/autumn pistes are a faint cleared corridor, never a strip over rock.
* **Terrain park.** Gap kickers (takeoff with a dyed lip line, open gap, landing ramp with a rounded knuckle, flags along both landing edges in the jump direction), boxes with a yellow deck, teal skirt, legs and a snow entry ramp, a round rail on A-frame supports with an entry ramp, a rope boundary on short poles along both edges, and a striped entrance arch with flags. Physics and NPCs ride the same shapes (entry ramps included).
* **Base area.** Groomed finish aprons where runs meet the lift bottoms (gondola base, Meadow Chair, Park Chair, mid station, Eagle Chair), a small fenced ski-school zone with slalom gates between the plaza and the lifts, and packed-snow walkways (gondola base -> Meadow Chair, plaza -> Park Chair) that are part of the walking network.
* **Validation.** `node tests/skiresort-browser.mjs` ALL PASS twice; NPC route diagnostic: every segment used, 0 off-piste frames in 23 528 skiing frames, 10 park riders over features. `node tests/lofi-audio-browser.mjs` PASS (42) twice. `node tests/holdfast-browser.mjs` twice: only the known card-count difference (expects 8 gallery cards, the branch has 9), all other checks pass. Earlier in Milestone 2 one run each of the audio suite and of the gallery "Civilization Loop opens" check failed once and passed on rerun (intermittent, not reproduced since).

## Quality upgrade — Milestone 2: ski piste network (awaiting review)
* **A route graph, not ribbons.** `sr-pistes.js` holds 11 nodes (lift stations + junctions), 14 segments, 5 lift links, 2 short walk links and 10 named descents. Every segment starts and ends on its node, never rises, every lift top has a piste leaving it, every piste is reachable from the gondola base, every named route ends at a lift bottom (all asserted). NPC ski circuits are lifts + a named route; in a 4-minute winter simulation every segment was used (23 061 skiing frames, 0 off-piste).
* **The terrain dictated the layout.** Above the mid-station band (~33 m) the mountain is steep alpine ground (~45°, the summit a cliff-ringed plateau) with natural benches at ~85–95 m; below it an even ~28 % slope runs to the village. So the upper mountain carries one graded black fall line, black and red serpentines and a blue cat-track traverse along the bench; greens and blues live on the mid and lower mountain, running diagonally where the fall line is too steep. Three sectors: west (Eagle Chair, Meadow Chair), centre (gondola), east (Park Chair).
* **Grading.** Profiles are filled from the top and cut from the bottom so stations keep their real heights, never rise and stay under each grade's steepest pitch — but never with more than 6–8 m of cut/fill: where that is not enough the piste follows the mountain and is simply steeper (large earthworks on a 45° face read as quarry terraces). Natural cross-slope is partly kept (traverses lean with the hill). Station pads are flattened before routing.

| Piste | Grade | Width | Length | Drop | Avg | Steepest 15 m | From → to |
|---|---|---|---|---|---|---|---|
| Sunny Meadow | green | 20 m | 75 m | 11 m | 14 % | 21 % | Meadow Chair top → bottom |
| Forest Trail | green | 12 m | 158 m | 25 m | 16 % | 25 % | Eagle Chair → Gondola Base |
| Pine Valley | blue | 15 m | 100 m | 23 m | 23 % | 32 % | Mid Station → Gondola Base |
| Eagle Traverse | blue | 13 m | 160 m | 44 m | 27 % | 69 % | Eagle Chair top → bottom |
| Panorama | blue | 12 m | 52 m | 8 m | 16 % | 30 % | Shoulder Junction → Park Chair top |
| Valley Run | blue | 12 m | 105 m | 19 m | 18 % | 28 % | Park entrance → Park Chair |
| Eagle Ridge | red | 13 m | 116 m | 44 m | 38 % | 51 % | Eagle Chair top → bottom |
| Eagle Lower | red | 13 m | 95 m | 25 m | 26 % | 37 % | Eagle Chair → Gondola Base |
| Summit Shoulder | red | 13 m | 99 m | 41 m | 41 % | 82 % | Summit Station → Shoulder Junction |
| East Bowl | red | 14 m | 158 m | 55 m | 35 % | 96 % | Park Chair top → Park entrance |
| Summit Face | black | 11 m | 157 m | 106 m | 67 % | 151 % | Summit Station → Mid Station |
| Couloir | black | 10 m | 97 m | 65 m | 67 % | 82 % | Shoulder Junction → Mid Station |
| Snow Park | park | 24 m | 89 m | 19 m | 21 % | 25 % | Park entrance → Park Chair |
| Tubing Lane | tube | 9 m | 47 m | 10 m | 22 % | 26 % | (unchanged, carpet lift) |

* **Appearance.** Groomed snow is a slightly cooler, smoother tone (applied after a soft highlight shoulder so it reads from the overview in bright sun), with corduroy along the direction of travel and a few faint S-shaped ski tracks close up, no sparkle (powder keeps it), a ragged powder edge with a brighter lip and berm shade, and natural 3.5–7.5 m tree margins. Summer pistes are mown strips. Grade-coloured poles every 24 m on both edges; a signpost at every station/junction with one arrow panel per piste (grade colour, pointing down it).
* **Terrain park** (mid mountain, winter): jump lane with a small kicker (0.9 m), a medium kicker (1.5 m) and a roller, ≥ 22 m between jumps with flagged landing zones; jib lane with two boxes and a rail; entrance arch. Features are structured data; the ski/board physics and NPC park riders ride `T.park.groundY` (asserted: 0.64 s airtime and 2.7 m peak height off the medium kicker at 11 m/s, the rail carries a rider along its top; 11 NPC riders rode features in the simulation).
* **Lift access.** Lift lines and stations are unchanged; towers now slide along their line so none stands on a piste (asserted). East Bowl's serpentines stay east of the Park Chair.
* **Also fixed (Milestone 1 bug):** a ridge's distant tail added a 2 m bump that switched off at a cut-off distance, leaving a 2 m step across the western valley floor; the smooth-max radius now shrinks with the contribution. Some elevations moved by a few metres (mid station 32 m, meadow top 18 m).
* **Measured:** 77 draw calls, ≈0.75 M triangles (unchanged from Milestone 1), JS ≈0.68 ms/frame, terrain build ≈160 ms in Node (routing + grading ≈20 ms of it). Tests: `node tests/skiresort-browser.mjs` all pass (new: piste network, gradients by grade, towers, park); review views `node tests/skiresort-shots.mjs --views=network,upperNet,lowerNet,eagleRuns,park,parkClose,piste,sign`.
* **Limitations.** The upper mountain is genuinely steep: Summit Face (black) has a 151 % pitch leaving the summit plateau, and Summit Shoulder / East Bowl (red) / Eagle Traverse (blue) have short pitches of 69–96 % where the earthworks cap leaves the natural slope; the reds and blue are honest on average but not everywhere. Serpentine benches still show modest grey cut faces on the upper central face. There is no blue or green from the summit (only black, and red → blue → red via the Panorama traverse). Piste names are not shown as text (signs carry grade colour and direction only). NPC skiers do not jump or grind yet (Milestone 3: animation); they ride over the features. The park is closed in spring (it now sits below the spring snow line).

## Quality upgrade — Milestone 1: mountain terrain and materials (approved, committed `db43b2b`)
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
