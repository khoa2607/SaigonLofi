# Testing

Counts are PASS lines (including the summary line) observed at the last recorded run; they drift as tests are added, so a different count is not by itself a failure. Run only the suite that matches what you changed.

## Prerequisites
- Node only for headless suites (no packages).
- Browser suites need the `playwright` package from the parent environment (they print `SKIP` if missing) and headless Chromium. They serve the repo on a random local port.
- `--shots` writes only into the milestone's own folder under `docs/screenshots/` and never overwrites earlier ones.
- Dev URL parameters: `?species=avian|human&seed=&warp=<years>&speed=0&freeze&time=<0..1>`; page hooks `window.CL`.

## Headless suites
| Command | Covers | Last count |
|---|---|---|
| `node tests/sim.test.mjs` (`npm test`) | Legacy Human M1–M4 simulation | 82 |
| `node tests/core.test.mjs` | Species-independent core | 29 |
| `node tests/civ.test.mjs` | Civilization integration (Human reference + arboreal) | 28 |
| `node tests/app.test.mjs` | Application shell, species pick, saves | 14 |
| `node tests/legacy-remains.test.mjs` | Inert remains of earlier civilizations | 9 |
| `node tests/a1.test.mjs` | Avian A1 | 10 |
| `node tests/a2.test.mjs` | Avian A2 Crown Metropolis: hubs, districts, bridges, landmarks, determinism, saves, core stays species-free | 34 |
| `node tests/a3.test.mjs` | Avian A3 (neon tier plateaus asserted by id): lumen economy and its gating, new plateaus and their variation between seeds, mesh spans, monuments, determinism, saves (incl. pre-A3), core stays free of A3 names | 31 |
| `node tests/registry.test.mjs` | Civilization registry (SC-17a): Human and Avian entries, first-visit pool unchanged (2000 seeds), rules for new entries (no fake playable civilizations), locked / coming soon | 14 |
| `node tests/a7.test.mjs` | Avian spaceflight inside the aurora metropolis: research/material/energy gating, fleet, determinism, saves, core free of space names | 17 |

## Browser suites
| Command | Covers |
|---|---|
| `node tests/a1-browser.test.mjs [--shots]` | Avian visuals; shots to `docs/screenshots/a1/` |
| `node tests/a2-browser.test.mjs [--shots]` | A2 metropolis framing, landmarks, bridges, light, alternate seed, fps, Human regression; shots to `docs/screenshots/a2/` |
| `node tests/a3-browser.test.mjs [--shots]` | A3 city: emerging and mature scenes, close-ups of the monuments, spans, beacon and cell, dawn/sunset/night (light follows stored lumen), three seeds, framing at two window sizes, fps, Human regression; shots to `docs/screenshots/a3/` |
| `node tests/a4-browser.test.mjs [--shots]` | A4 visual excellence: camera pins, bird sprite size, district colours and silhouettes, cell charge states, Human loads; shots to `docs/screenshots/a3/visual-excellence/` (the `before-*` files are never overwritten) |
| `node tests/a7-browser.test.mjs [--shots]` | Spaceflight in the browser: yard/pad/ark exist, camera function unchanged, progressive ark sprite, plasma-flame light seen over 75 s, no launch light with empty stores; shots `docs/screenshots/avian-advanced/spaceflight-*` |
| `node tests/a8-browser.test.mjs [--shots]` | A8 living city at the unchanged camera: transit system present (lines, trains, carriages, pods, cargo, shuttles, glyph boards), motion between frames, night darker yet full of light, no traffic before the neon grid, 1280x720, fps; shots `docs/screenshots/a8/`. Note: brightness is measured on `freeze` stills (the dev flag also stops the render clock), motion on live paused pages |
| `node tests/lofi-hub-browser.test.mjs [--shots]` | The Lofi Worlds gallery (repository root): four live worlds, card size, card animation, reduced motion, navigation incl. Human/Avian, the Lofi Worlds button, Escape and the loading card in both experiences, no errors (24 PASS lines); shots `docs/screenshots/lofi-hub/` |
| `node tests/newworld-browser.test.mjs` | New World civilization choice (SC-17a), checked on the created and saved world: the old cause (menu seed reused), the screen, Back/Escape/outside create nothing, Human and Avian created as chosen, seven repeated New Worlds never overridden by the seed, saved Human and Avian worlds reload as themselves, in-place creation keeps the backup, locked/coming-soon entries greyed, phone layout, `?embed=1` kept, browser Back. Writes no files |
| `node tests/app-browser.test.mjs [--shots]` | The unified application (seven Avian stages); shots to `docs/screenshots/c1c/` |

## Human legacy regression
- `node tests/browser.test.mjs [--shots]` (72 PASS at baseline 2026-11-22): legacy engine opened with `index.html?species=human&...`.
- **Known timing-sensitive.** Intermittent failures (persistence and new-world checks) occurred earlier with no legacy code changed (four consecutive reruns: 4, 3, 2, then 0 failures). They did not reproduce later: three consecutive full runs (72/72), each with nothing else using the browser. A later run failed one different check (legacy trains on their track, 1 of 2 on it) and passed on the next two runs, again with no legacy code touched. **Root cause of the persistence/new-world flake located (2026-11-24):** the check pauses the world, snapshots at once and navigates away, so it passes only if the paused state was saved in that gap; no legacy source changed. Earlier flakes (trains-on-track) remain unexplained; load or timing is the suspicion, not a finding. Rerun before suspecting a regression; investigate only a failure that repeats.

## Historical harness (not product)
`node tests/evo.test.mjs` (33), `node tests/evo-browser.test.mjs` (22): E0–E2 ecosystem harness, never extended.

## Rules
- Do not weaken assertions to make a test pass. Do not run browser suites repeatedly without a reason.
- Visual claims need a real-browser screenshot that was actually looked at; tests alone do not show readability.

## Performance note (2026-11-25)
See-through foliage (alpha-blended crowns in front of tall structures) was the dominant frame cost once cities held hundreds of structures; it is now limited to mid-height landmarks (not arcologies). Measured headless software rendering: crown scene 44 fps, mature night scene 37 fps, a 460-structure aurora city 28 fps (the suites assert 30 fps on the first two). Do not run perf measurements while another browser suite runs: a concurrent run made the legacy Human frame-time check fail once.

## Frame-rate benchmark (2026-11-30)
`node tools/bench.mjs [label] [--quick]` measures Human and Avian scenes (early, dense, day, night, two heavy seeds) and gallery-to-world startup in headless software rendering; it writes no files. Results and what changed: `docs/PERFORMANCE.md`. Run it alone. After the A9 changes the full regression ran green: sim 82, core 29, civ 28, app 14, legacy-remains 9, a1 10, a2 34, a3 31, a7 17; a1-browser 13, a2-browser 13, a3-browser 19, a4-browser 8, a7-browser 7, a8-browser 11, app-browser 20, lofi-hub-browser 24, legacy `browser.test.mjs` 72 (one run had a single persistence failure, "a running world resumes running after a reload", which passed on the immediate rerun; timing-sensitive like the earlier persistence flake, no save code changed).
