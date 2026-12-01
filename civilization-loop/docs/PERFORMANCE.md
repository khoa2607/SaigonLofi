# Performance (A9, 2026-11-30)

Measured with `node tools/bench.mjs [label] [--quick]`: headless Chromium, **software rendering**, 1600x900, real frames. Each scene runs 6 s at normal speed after a 2.5 s warm-up. A desktop GPU is faster; the numbers are for comparison between versions. Never run it while another browser suite is running.

## Before / after

| Scene | Before fps | After fps | Before 1% low | After 1% low | Before p99 ms | After p99 ms | Draw ms before → after |
|---|---|---|---|---|---|---|---|
| Human early, day | 58.7 | 60 | – | 59.5 | – | 16.8 | → 2.8 |
| Human medieval, day | 58.8 | 60 | – | 59.5 | – | 16.8 | → 6.3 |
| Human cyberpunk, night | 38.2 | 37.6 | 15 | 20 | 66.6 | 50 | 24.3 → 24.0 (draw max 97 → 42) |
| Avian early, day | 59.3 | 60 | – | 59.5 | – | 16.8 | → 1.5 |
| Avian crown metropolis, day | 43.4 | 59.8 | 20 | 59.5 | 50 | 16.8 | 21.4 → 8.7 |
| Avian celestial canopy, night | 36.3 | 60 | – | 59.5 | – | 16.8 | 25.9 → 14.0 |
| Avian aurora metropolis (462 structures), day | 33.4 | 55.0 | 10 | 29.9 | 100 | 33.4 | → 15.9 |
| Avian aurora metropolis (462), night | 26.8 | 41.9 | 10 | 20 | 100 | 49.9 | 34.3 → 21.4 |
| Avian aurora metropolis seed 5 (499), night | 27.3 | 39.9 | 8.6 | 29.9 | 116.7 | 33.5 | → 22.2 |
| Gallery → Civilization Loop ready | 820 ms | 737 ms | | | | | |

"–" = not recorded in the baseline run. Worst case after: the aurora metropolis at night, about 40-42 fps with a 1% low of 20-30 fps; it was 27 fps with 100 ms hitches. Frames over 50 ms in the aurora night scene: 11 → 2. JS heap stays flat during each run (no growth). The four cached seasons' static layers take about 35 MB of canvas memory (1936x1140 each).

## What changed
- **Avian static scenery layer** (`src/app/avian-render.js`). The ~3,600-4,100 crowns, shrubs, reeds, tufts and flowers are drawn once per season with the ground, not as per-tile sprites every frame. Depth is kept exact: every frame, the scenery sprites whose tile lies in front of a structure or bird and whose rectangle overlaps it are redrawn at their own place in the depth order (`indexOps`, `rectOf` in `src/civ/civ-render.js`); the see-through crowns before mid-height landmarks are kept. Checked by side-by-side screenshots against the previous renderer.
- **Season cache, time-sliced.** Each season's layer is cached; the other seasons are built in the background in slices of about 6 ms (was one 66-86 ms task each, three hitches after every load).
- **Cached overlay.** Haze, foreground and vignette gradients are painted once into an overlay that is redrawn only when the light changes measurably (exact: source-over is associative). The backdrop fill is skipped when the opaque view covers the window.
- **Cached light discs** (`src/civ/civ-glow.js`): glows, pools and halos are stamped from sprites instead of arcs. Measured neutral on software rendering (the cost is fill area, not geometry); kept because it is equivalent and cheaper on the CPU side.
- **Human terrain rebake in slices** (`src/render.js`, legacy renderer, drawing unchanged): after a land or season change the terrain is baked into a back buffer about 4 ms per frame and swapped in with the scenery, instead of a 12-60 ms stall about twice a second. A new era, collapse or world still bakes at once.
- **Core placement** (`src/core/model.js`): the cluster bonus and landmark spacing use a tile index instead of scanning every structure for every site. Results are identical (civ hashes at years 60/140/220/300, seeds 3/5/11/21), and the four-seed 300-year simulation takes 70 s instead of 142 s.

## Tried and reverted
- Skipping the Human emissive cut-outs (`destination-out`) where no light had been drawn yet (16 px cell grid). Proven exact: about 405,000 skipped cut-outs over eras 1-7, all on fully transparent pixels. But in the neon city only 8% of cut-outs could be skipped and the frame rate did not change, so it was removed.

## Not changed (deliberately)
Canvas resolution, camera, zoom (Avian stays 1x), population, structures, vehicles, lighting, animation and the simulation itself. The remaining cost in the heaviest scenes is the fill rate of software rendering: the full-screen grade passes (multiply, moonlight, overlay) and the lit glows. Human cyberpunk night is bound by its emissive light layer (each sprite is drawn up to three times).
