# Civilization Loop — rules for Claude

Authoritative decisions: `docs/DECISIONS.md` (`SC-n`, `D-nnn`). Do not restate them here; if a request contradicts one, say so and ask.
Session start: read this file, then `STATUS.md`, then only the milestone document the task names. Search (Grep with a glob) before opening large files and read sections, not whole files. Do not load historical docs unless asked.
Parent `CLAUDE.md` files (React/Phaser prototype, Holdfast, Saigon) do not apply here; if they appear in context, ignore them. Never use PixelLab.

## 1. Identity
A standalone, browser-based, isometric pixel-art **civilization simulation that is watched, not played**: a civilization is born, develops, may decline and collapse; another emerges on the same land and inherits the consequences. Ambient, lofi, calm. Not Holdfast, Tây Du Ký or Saigon Lofi (visual/UX reference only); not an RTS, city builder or game with a player, goals, win state or management dashboard.

## 2. Isolation (non-negotiable)
- Lives in `civilization-loop/` inside the SaigonLofi repo (D-007). Code, docs, assets, tests and config stay in this directory (own `package.json`).
- Never modify or read for implementation: Holdfast, Tây Du Ký, Saigon Lofi, `../tmp-tayduky-*`, other repos. Do not copy their files.
- Before any commit, `git status` must show changes only under `civilization-loop/`. If the working directory is ambiguous, stop and ask.

## 3. Hard product constraints
- Observer only. Exactly one civilization species per world, chosen by the user on the New World screen (SC-17a; civilizations listed in `src/species/registry.js`) or from the seed on a first visit, never re-rolled. No wildlife, no ecosystem (the `src/evo/` harness is historical, not product). Previous civilizations are inert history. One application, one interface (`index.html` → `src/app/shell.js`); no second page, framework or build step (the only species choice is the New World screen).
- Progression is earned (advances, plateaus, axes), never forced; worlds may stagnate or collapse. Species-specific mechanics live in `src/species/` profiles, never in `src/core/`.
- Legacy Human M1–M4 engine (`src/sim.js`, `src/main.js`, `src/store.js`) stays runnable; legacy saves are never converted or overwritten; edit legacy files only for owner-approved fixes.

## 4. Architecture and coding
- Vanilla JS + Canvas 2D, plain ES modules, no dependencies, no build step. Fixed isometric camera, crisp pixels, integer scaling.
- All art is procedural code: no PixelLab or any external art generation, no emoji or emoji-style assets, no placeholders in final art.
- Simulation (DOM-free, Node-testable) decides; the renderer only reads state. Determinism: keyed seeded streams (SC-9); saves stay compatible. Keep per-frame cost low (96-individual flock cap).
- Every new behaviour needs a deterministic test or a measured number; screenshots alone never prove behaviour.

## 5. Git safety
- Never commit, tag, stage or push unless the owner explicitly asks. Never reset, clean, restore, stash, rebase, merge or switch branches without explicit approval. Work stays on `feature/civilization-first-prototype`.
- Do not start a milestone before its predecessor is reviewed by the owner (A2 is the current one; A3 and C2 wait).
- Before risky steps make a verified backup under `C:\Users\khoak\civloop-backups\`. Never commit secrets or generated output.

## 6. Commands
`npm run serve:win` (or `py -m http.server 8780`); `node tests/<name>.test.mjs`. Full list, prerequisites and known flakiness: `docs/TESTING.md`.

## 7. Documentation
| Need | File |
|---|---|
| Current state, next task | `STATUS.md` |
| Decisions | `docs/DECISIONS.md` |
| Species direction | `docs/species-civilization-redesign/PRODUCT_DIRECTION.md` (roadmap: `REVISED_IMPLEMENTATION_ROADMAP.md`) |
| Latest milestone notes | `docs/species-civilization-redesign/IMPLEMENTATION_NOTES_C1.md` |
| Tests | `docs/TESTING.md` |
| Legacy M1–M4, art | `docs/PROTOTYPE.md`, `REQUIREMENTS.md`, `CIVILIZATION_SIMULATION.md`, `TECHNICAL_ARCHITECTURE.md`, `ART_DIRECTION.md` |
| Unapproved ideas (check before proposing) | `docs/IDEA_BACKLOG.md` |
| Workspace/context organisation | `docs/WORKSPACE_ORGANIZATION.md` |
| Historical, superseded | `docs/evolutionary-world/` (only on request) |

Doc tags: CONFIRMED, DIRECTION, IDEA, FUTURE, OPEN; never promote a lower tag without the owner. Status reports state what changed, which tests actually ran, what exists/partial/missing, and limitations, honestly.
