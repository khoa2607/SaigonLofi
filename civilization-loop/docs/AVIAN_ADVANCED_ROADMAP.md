# Avian advanced civilization â€” roadmap (goal started 2026-11-24)

Goal: an advanced Solarpunk/Neon Avian civilization comparable in richness to the Human Cyberpunk era at the same viewport and the UNCHANGED camera. Constraints: no camera/Home change, no Human code change, no wildlife/ecosystem/species, no PixelLab, no commit/stage/push.

## Baseline (start of this goal)
A1-A4 done (see `STATUS.md`, `IMPLEMENTATION_NOTES_C1.md`). 7 stages; A5/A6 work in the tree had broken `a2`/`a3` tests. Largest gaps found by measurement:
1. **Maintenance collapse** (root cause of ruined monuments, broken connectivity, stalled progression): at year 200 the city needed ~3,100 labour-units/month of upkeep and had ~10; mean condition 0.48.
2. **No path past stage 7** and a food-limited population (~300).
3. **City reads small at the unchanged Home camera**: Home zooms by city extent; a 55-tile-wide city frames at 1x while the Human megacity frames at 3x.
4. District identity and colour were weak before A4 (A4 fixed much of it).

## Acceptance criteria added 2026-11-24 (owner): spacecraft technology is part of the FINAL Avian stage (Aurora metropolis); no new stage, no separate space civilization, no interplanetary simulation
- S1. Distinctive Avian spacecraft (the *sky-ark*: crested, beaked, wing-sailed, plasma-driven; not a rocket with decoration).
- S2. Spacecraft manufacturing in the metropolis (*spaceyard*) and launch infrastructure (*launchpad* with talon gantries); hull is a real resource made from cable and stored light.
- S3. Gated by research (orbitals, plasma), materials (hull, cable), labour (work 1400/1600/3500) and energy (light costs); worlds without light or the research never build them; the aurora metropolis plateau requires a spaceyard and a launchpad.
- S4. Observable construction (progressive sprites) and occasional launch events (render-only, only while the city holds enough light), plus a real effect (each ship adds to learning).
- S5. Headless test `tests/a7.test.mjs` and a browser check; camera and all other constraints unchanged.

## Milestones
| # | Milestone | Acceptance | Status |
|---|---|---|---|
| M1 | Sustainable upkeep and a working neon tier in the simulation | maintenance keeps condition ~0.85; light economy healthy; stage 8 *Neon grid* and 9 *Aurora metropolis* reachable by some seeds, not all; headless suites green | **done** (see Evidence) |
| M2 | Neon-tier art verified in the browser (arcology, skyport, array, orchard, aurora ring, conduit) at 1280x720 and 1600x900, day and night, next to Human Cyberpunk | screenshots inspected; defects fixed | **done for this pass**: arcologies rebuilt as 236 px megatowers (setbacks, terraces, 7-colour window grids, neon edges, crown lens); shots in `docs/screenshots/avian-advanced/` |
| M3 | Density and silhouette at the unchanged camera | quantified before/after; honest comparison | **partial**: skyline of tower clusters achieved; city extent still 45-60 tiles so Home frames at 1x (see Evidence) |
| M4 | Colour and lighting progression and animation | before/after shots | **partial**: banded multi-colour tower facades, magenta accent, ground light pools, rising elevator lights, pulsing/alternating beacons done; early-stage warm accents tried (district palette from nest-colony) but it made the daytime picture as amber as the night one and broke the A1 night-lights assertion, so it was reverted and is still open; light traffic between skyports still open |
| M5 | Full regression (headless, browser, legacy Human) and docs | all suites run and reported honestly | todo |

## Evidence log
- **M1.** `maintainShare` 0.08 -> 0.24: condition stays 0.85, no ruins at year 200 (was 24 ruined). Light production rebalanced (membrane rate 1.0, 4 slots; array 1.5, 6 slots), array/skyport/ring footprints tightened, `tower` and `summit` districts, hub limits raised in steps, outer ring [15,30]. Simulation (4 seeds, year 440): seeds 5 and 11 reach *Aurora metropolis*, seeds 3 and 21 stop at *Neon grid*; populations ~670-940. Headless suites: see `STATUS.md`.

- **M2/M3 (visual).** Final shots: `docs/screenshots/avian-advanced/` (`before-A4-*`, `after-*` at 1280x720 and 1600x900 for crown, sunweave, celestial, neon grid, aurora; aurora at dawn/sunset/night; `human-cyberpunk-*` day/night). Inspected: towers form a real skyline and the night view (warm windows, cyan membranes, violet beacons, light-line spans, aurora ring) is compelling. **Honest gap vs Human Cyberpunk at the same camera:** Human is denser and more saturated (thousands of lit windows, pink/violet neon, traffic, 3x zoom because its city is compact). Avian frames at 1x because ~500 structures span 45-60 tiles; ring tightening was tried twice and only created more nuclei and starved progression, so it was reverted. Daytime towers were dark slabs; second pass added banded facades (teal/violet/amber/magenta per tower), a magenta accent and coloured light pools under towers, skyports and the ring at night; the final `after-*` shots include it.
- **Tests (executed):** headless sim 82, core 29, civ 28, app 14, legacy-remains 9, a1 10, a2 34, a3 31 PASS; browser a1 13, a2 13, a3 19, a4 8 (camera function pinned with fixed boxes: 3x/2x/1x/1x), app 20 PASS; legacy Human `browser.test.mjs` is intermittent: runs gave 68, 72, 70 PASS (3, 0, 1 failures) in persistence/new-world checks. Cause located in the test: it pauses the world, snapshots at once, then navigates away, so the result depends on whether the paused state was saved in between. No legacy source changed. Assertion untouched.
- Test edits made (explained): a3 plateau-count assertion now requires the first nine plateau ids (stricter on identity, open on count); app-browser expects nine Avian stages; a2/a3-browser scenario years moved to the current stage timeline; a4 camera pin now tests the Home function with fixed city boxes instead of one seed's fill.

- **Pass 3 (density).** Arcology limit per 22 inhabitants and larger tower nuclei: 23-25 megatowers per city at year 300 (was ~12), forming a downtown cluster (see `after-*` shots); progression unchanged (all four seeds neon grid by year 145-181). New generic rule: a new structure's connecting span starts at placement (keeps the settlement one network at any instant; a2 and a3 connectivity checks pass again). Home camera still frames at 1x: bounds include 236 px towers, so a 2x frame would need an extent under about 54 x 28 tiles, which a 25-tower city cannot meet; density is therefore pursued at 1x.

- **Pass 4 (spaceflight, A7).** Advances *orbitals* (3600) and *plasma* (4200) after *skyways*; structures `spaceyard`, `launchpad`, `starship`; resource `hull`; `port` district; aurora metropolis needs yard + pad. Simulation (executed): seeds 5 and 11 reach the aurora metropolis at years 195 and 159 with 3 and 2 spaceyards, 2 pads and 3 and 2 sky-arks; `tests/a7.test.mjs` 17 PASS (gating, no-light world builds none, determinism, mid-build save, pre-spaceflight save, core free of space names). Art: three new sprite grammars (spaceyard, launchpad, sky-ark) and a launch cycle (climb on a plasma flame, shock ring, empty cradle, next ark lowered in; about every 64 s per ship, only above a light threshold). Inspected in the browser: ships stand on pads and one was caught mid-launch. Weaknesses: the port nucleus sits close to the tower cluster, so ships are partly hidden by 236 px towers at the default view; the ark's hull still reads somewhat rocket-like at small size.

- **Pass 4 tests (executed):** headless sim 82, core 29, civ 28, app 14, legacy-remains 9, a1 10, a2 34, a3 31, a7 17; browser a1 13, a2 13, a3 19, a4 8, a7 6, app 20, legacy Human 72/72 (run alone). Defect found and fixed on the way: frame rate fell below 30 fps (see TESTING.md performance note); an intermediate "60 fps" reading was an artefact of a renderer error and is not claimed.
- **Final report:** `docs/AVIAN_FINAL_REPORT.md`.

- **Measured blocker for acceptance 4 (2026-11-25).** Home bounds (world px) seed 11 at 1600x900: year 134 (185 structures, no towers) 924x597; year 200/300 (462 structures, 24 towers) 1008x648. The unchanged Home function needs w<=704 and h<=405 for a 2x frame (w<=469, h<=270 for 3x). Even the pre-tower city is 30-45 % over the 2x limit, and the towers (236 px) alone exceed the 2x height limit. Therefore, with the camera frozen, Avian cannot be framed at Human's scale by any layout tuning; matching Human's apparent size would need either a city under ~700x400 px (about 50 buildings, which is not a metropolis) or a Home change, which the goal forbids. **Decision needed from the owner: allow a Home that frames the dense core for large cities, or accept 1x framing with detail at close zoom.**
- **Second full regression (executed, nothing else running):** browser a1 13, a2 13, a3 19, a4 8, a7 7, app 20, legacy Human 72/72.

- **Seed 3 / 21 attempt (2026-11-25):** a generic districtFallback rule and smaller footprints let skyports appear in those seeds but reshuffled placements and broke seed 5, so the footprints were reverted to the verified values (the unused fallback hook stays in the core). Seeds 3 and 21 still stop at the neon grid: documented variation, with the cause being placement room in the tower and summit nuclei.

## Remaining work (not done)
1. **Density parity with Human Cyberpunk at the same camera:** (facade colour and ground light pools are done) still missing: animated traffic of light between skyports, more windows/neon per tower district, and a smaller nucleus count so the city's extent shrinks; needs simulation support (towers in fewer, larger nuclei) without starving progression.
2. Early/middle stage colour progression pass (warm accents in roost/nest stages) was not revisited in this goal.
3. Only 2 of 4 seeds reach the final stage by year 440 (seeds 3, 21 stop at the neon grid): intended variation, but final-stage timing is long.

## Owner decision (2026-11-25)
Asked whether Home may frame the dense core at 2x for large cities. **Answer: keep 1x, accept the gap.** Acceptance item 4 (visual comparability to Human Cyberpunk at identical camera) is therefore recorded as **not achievable under the camera rule** and the goal is closed as **partially met**: items 3, 5 (diverse colour, compelling day/night), 6, 7, 8 and the spaceflight criteria S1-S5 are met; items 1 and 2 are met for seeds 5 and 11 (nine stages, dense connected tower/port districts) and seeds 3 and 21 stop at the neon grid by design of the placement room; item 4 is not met.

## Next exact step (only if the owner reopens the goal)
Remaining work item 1: start with facade colour/daytime richness and ground light pools in `civ-art.js` (`arcology`) and `civ-render.js` (`drawNeon`), then re-measure.

