# Avian advanced civilization: final report (2026-11-25)

**Status (updated 2026-11-25): the goal is closed as PARTIALLY MET by owner decision ("keep 1x, accept the gap"). The original line follows: the goal is NOT fully met. Acceptance item 4 (visual comparability to Human Cyberpunk at the identical viewport and camera) is not achieved. No shutdown was started for that reason.**

## What exists now
- **Progression:** nine Avian stages, ending in *Neon grid* and *Aurora metropolis*. Seeds differ: all four reach the neon grid by year ~145-181; seeds 5 and 11 reach the aurora metropolis (years 195 and 159); seeds 3 and 21 stop earlier. Not forced (a no-light world builds none of it).
- **Simulation:** sustainable upkeep (root cause of earlier ruins found and fixed), a light economy (lumen) that also feeds the city (orchards), arrays, arcology megatowers, skyports, conduits, aurora ring, new districts, spans that start at placement.
- **Spaceflight (inside the aurora metropolis, no new stage):** advances *orbitals* and *plasma*; `hull` resource woven in a *spaceyard*; *launchpad* with talon gantries; the crested, beaked, wing-sailed *sky-ark* on a solar-electric plasma drive; ships add to learning; the aurora metropolis requires a spaceyard and a pad; progressive construction is visible; launches (plasma flame, shock ring, empty cradle, next ark lowered) happen only while the city holds light.
- **Visuals:** megatower skyline with banded multi-colour facades, coloured light pools, elevator lights, air traffic along spans, warm/cyan/violet/magenta night light driven by stored energy, tensioned solar sails, layered canopy, charge-driven cells.
- **Camera:** unchanged; pinned by tests on the Home function.

## Evidence (all executed)
Headless: sim 82, core 29, civ 28, app 14, legacy-remains 9, a1 10, a2 34, a3 31, a7 17. Browser: a1 13, a2 13, a3 19, a4 8, a7 6, app 20, legacy Human `browser.test.mjs` 72/72 when run alone (it was intermittent earlier; mechanism of the persistence flake is in TESTING.md). Screenshots: `docs/screenshots/avian-advanced/` (before-A4, after-*, human-cyberpunk-*, spaceflight-*).

## Measured blocker for acceptance item 4
Home bounds at 1600x900: 924x597 px for a tower-less 185-structure city, 1008x648 for 462 structures with 24 towers. A 2x Home frame needs 704x405 or less (3x: 469x270). The unchanged camera therefore cannot show Avian at Human's scale, whatever the layout. **Owner decision required:** allow a Home that frames the dense core for large cities, or accept 1x framing.

## Latest regression (second full run, nothing else running)
Browser: a1 13, a2 13, a3 19, a4 8, a7 7, app 20, legacy Human 72/72. Headless as above.

## Not achieved / remaining
1. Density and saturation parity with Human Cyberpunk at the unchanged camera: Avian frames at 1x (bounds include 236 px towers over a 45-60 tile city) while Human frames at 3x.
2. Early/middle-stage warm colour (tried; conflicts with the A1 night-light assertion, reverted).
3. The port nucleus sits near the tower cluster, so ships are partly hidden; the ark's hull reads somewhat rocket-like at small size.
4. Largest city (about 460 structures) renders at about 28 fps in headless software rendering.
5. Only two of four seeds reach the final stage by year 440.

## Test edits made (all explained in the roadmap)
A3 plateau check asserts the first nine plateau ids; app-browser expects nine stages; a2/a3/a4 scenario years and the camera pin were moved to the current timeline (the pin now tests the Home function with fixed boxes). No Human test or source was changed.

## Git
Nothing staged, committed, tagged or pushed; work is uncommitted on `feature/civilization-first-prototype`. No sibling or parent files modified.
