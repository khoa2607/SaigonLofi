# Civilization Loop

> A civilization is born, flourishes, collapses — and another one rises from its ruins.

**Civilization Loop** (working title) is a planned browser-based, isometric, pixel-art civilization simulation that you *watch* rather
than play. Open it, put on some music, and observe thousands of years of fictional history unfold on one persistent piece of land.

## What makes it different

- **One persistent world.** The same river, hills and coast evolve from prehistory to megacity to ruin. No background swapping.
- **Historical inheritance.** Each new civilization discovers, reuses or misunderstands what earlier ones left behind — a buried core, a
  ruined temple, an ancient robot treated as a god.
- **Collapse is a process.** Lights go out, roads crack, forests return, animals come back — and there are several kinds of endings.
- **Visible construction and decay.** Scaffolding, workers and materials; cracks, abandonment, overgrowth.
- **Branching evolution.** Later civilizations may be agrarian, biological, mechanical, AI-driven or stranger.
- **Pure procedural pixel art** drawn in code — no external sprite service.
- **Calm, lofi presentation** inspired by Saigon Lofi: ambient scene, day/night, weather, YouTube music, minimal controls.

## Status

**Playable prototype with seven civilization stages** (branch `feature/civilization-first-prototype`). A 64x64 valley with mountains, a cave, a waterfall, a river and a lake. A people of hunters becomes a village of stilt houses and rice paddies, a tiled medieval town with a pagoda, an industrial town of brick and chimneys with a railway, a 1980s concrete city with traffic, a glass metropolis with a metro, a highway and an airport, and finally a neon megacity of 2088 with flying traffic. Each stage is entered by the simulation's own conditions, not a timer. Then the city declines, empties and becomes an overgrown ruin, and a new people starts again in the old cave. Since milestone 3 the valley opens onto the sea (mountains behind, a harbour and a waterfront in front), people live visibly through the day, the cyberpunk city has monumental holograms, flying traffic and laser shows, and the world is saved in the browser: closing it pauses the world, opening it again continues the same civilization. Screenshots: `docs/screenshots/` (`stages-comparison.png`). Details: `docs/PROTOTYPE.md`.

```
cd civilization-loop
py -m http.server 8780        # or: npm run serve (python3), or any static server
# open http://localhost:8780/   (?seed=3&new  ?warp=100 (years)  ?speed=2)
# every stage at once (developer stage selector): http://localhost:8780/?era=7   (1..7; ?dev shows the STAGE panel)
node tests/sim.test.mjs          # simulation (Node only)
node tests/browser.test.mjs      # browser checks (needs Playwright from the parent folder); --shots writes the screenshots
```

Controls: drag to pan, wheel or +/- to zoom, Space pause, 1/2/3 speed, H recentre, L chronicle, T timeline, F fullscreen, click a tile to ask the land what it remembers, Shift+1..7 jump to a stage (developer). The world autosaves.

| Start here | |
|---|---|
| `CLAUDE.md` | Project rules and instructions for Claude sessions |
| `docs/PROJECT_VISION.md` | The creative vision |
| `docs/REQUIREMENTS.md` | Confirmed requirements vs. ideas vs. non-goals |
| `docs/ROADMAP.md` | Phases 0–5 with acceptance criteria and current status |
| `docs/PROTOTYPE.md` | What the prototype contains, how it works, known limits |

## Planned direction

Phase 1 visual prototype (isometric terrain, procedural buildings and people, one persistent map) → Phase 2 civilization simulation →
Phase 3 civilization evolution → Phase 4 collapse and rebirth → Phase 5 long-term experience (archaeology, timeline, genealogy).
Seven of the nine framework eras are built (Prehistoric to Cyberpunk 2088, with collapse and rebirth). Super Civilization, alternative technology branches, artifacts and the archaeology views are documented but not yet built.

## Independence

This is a standalone project with its own repository. It is not part of, and does not modify, Holdfast, Tây Du Ký or Saigon Lofi
(Saigon Lofi is a visual and UX reference only).
