# Civilization Loop — operating guide for Claude

Concise by design: this file holds rules and pointers, not design discussion. **Authoritative decisions live in `docs/DECISIONS.md` (IDs `SC-n` and `D-nnn`); do not restate them here.**
If a request contradicts an approved decision, say so and ask; do not silently follow either side.

## 1. What this is (current direction)

A standalone, browser-based, isometric **pixel-art civilization simulation that is watched, not played**: a civilization is born, develops, may decline and collapse, and another emerges on the same land and inherits the consequences. Ambient, lofi, calm UI (Saigon Lofi is a visual/UX reference only).
It is NOT Holdfast, Tây Du Ký, a Saigon Lofi mode, an RTS, a city builder, or a game with a player, objectives, win state or management dashboard.

**Approved direction (owner, 2026-11-22; SC-1..SC-20):** civilization is the product and ecology is supporting infrastructure; civilization is **no longer exclusively human** — different species build fundamentally different civilizations (a species is not a human NPC with a different sprite). M1–M4 is the primary foundation, generalized into one species-independent core (human content = the *Human profile*); progression is advances + plateaus + axes with no universal seven-stage ladder. The first species is arboreal/aerial and non-humanoid (the Crested Teal; art direction SC-21: solarpunk architecture, teal palette, natural materials early). **One species per world, chosen at random from the seed, never re-rolled (SC-17); no wildlife and no ecosystem (SC-18); previous civilizations are inert history (SC-19); one application with one interface (SC-20).** Details: `docs/species-civilization-redesign/PRODUCT_DIRECTION.md`.

## 2. Where to read (in this order)

| Need | Document |
|---|---|
| Current approved/open/superseded decisions | `docs/DECISIONS.md` (canonical) |
| Product direction and design of the species civilization work | `docs/species-civilization-redesign/` (`PRODUCT_DIRECTION.md` first; roadmap in `REVISED_IMPLEMENTATION_ROADMAP.md`; risks in `DECISIONS_AND_RISKS.md`) |
| Legacy M1–M4 behaviour and requirements | `docs/PROTOTYPE.md`, `docs/REQUIREMENTS.md`, `docs/CIVILIZATION_SIMULATION.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/ART_DIRECTION.md` |
| Phase 0 ecosystem-first designs (**historical, superseded for sequencing**) | `docs/evolutionary-world/` — read only when a task explicitly needs them |
| Ideas not yet approved | `docs/IDEA_BACKLOG.md` (check before proposing anything "new") |

## 3. Project isolation (non-negotiable)

- This project lives in `civilization-loop/` at the root of the `SaigonLofi` repository (D-007). All code, docs, assets, tests and configuration stay **inside this directory** with its own `package.json`; it shares nothing with the rest of the repo. Work on feature branches (`feature/civilization-first-prototype`), never directly on `main`.
- **Holdfast**, **Tây Du Ký** (in active development; protect it) and **Saigon Lofi** (reference only) must never be modified: no edits, branches, commits, moves, deletes, or changes to their `CLAUDE.md`/configuration. Do not copy their files or code here without explicit authorization.
- Before any commit, `git status` must show changes only under `civilization-loop/` (never the root `package.json`, `index.html`, `js/`, `holdfast/`, `css/`, `tests/`, Tây Du Ký files, or `../tmp-tayduky-*`). If the working directory is ambiguous, **stop and ask**.

## 4. Status labels and scope

Doc statements are tagged **CONFIRMED** (owner requirement: never remove, weaken or reinterpret), **DIRECTION** (current, refinable), **IDEA** (not a requirement; do not build unasked), **FUTURE** (keep, not now), **OPEN** (resolve only with a recorded decision). Decisions use **Approved / Proposed / Open / Superseded**. Never promote a lower tag to a higher one without the owner.

Scope rules:
1. Never silently remove a documented feature or idea; never turn the project into a generic city builder, slideshow, or a game with goals.
2. Never replace historical inheritance with random decoration; never trade visual quality for features.
3. No unnecessary frameworks or dependencies (justify in `docs/DECISIONS.md`). Simplifying an implementation is allowed; changing the product vision is not.
4. Every major decision gets a `docs/DECISIONS.md` entry; update docs in the same change when direction changes.
5. Do not start a milestone before its predecessor is reviewed by the owner (C0.5, C1a, C1b and C1c are implemented and tagged `civ-c1a-shared-core`, `civ-c1b-arboreal-civilization`, `civ-c1c-product-consolidation`; **C2 and later wait for the owner's review**). Do not start the superseded Phase 0 E3–E11 plan.
6. Do not build the Eternal Landmark concept or other IDEA-tagged features without the owner's request. Bilingual UI (VI/EN) is **OPEN**; do not assume either way.

## 5. Art and technical principles

- Fixed isometric camera; one pixel scale; crisp pixels (nearest-neighbour, integer scaling). **All art is procedural code; no PixelLab or other external art generation; no emoji or emoji-style assets**; no cheap placeholders in final art (`docs/ART_DIRECTION.md`).
- Canvas 2D, plain ES modules, no dependencies, no build step (D-008, D-014). Serve with `py -m http.server 8780` or `npm run serve`.
- Two layers: a DOM-free, Node-testable **simulation** decides; the **renderer** only reads state and owns no simulation logic; the observer never controls the civilization.
- Browser performance for an ambient experience is a hard constraint. No heavyweight per-NPC AI: high-level simulation + representative visible agents.
- Determinism: legacy engine uses its seeded stream; new code uses keyed random streams (SC-9). Every new behaviour needs a deterministic test or a measured number; screenshots alone never prove behaviour.

## 6. Legacy M1–M4 engine, the application shell and the static world

- The legacy engine (`index.html`, `src/sim.js` and its modules, `src/store.js`) stays runnable and authoritative for legacy worlds. **Legacy saves are never converted or silently migrated.** The legacy IndexedDB `civilization-loop` and `localStorage` keys `civilization-loop-save*` are never written by the new engine. Edit legacy files only for owner-approved fixes.
- Legacy invariants (D-020..D-036): the Living World persists in IndexedDB and resumes exactly; never overwrite a valid save silently; New World is explicit and confirmed; URL preview worlds and the developer stage view are never saved; the World Year never resets (World Year, Generation and Era are separate values); the original geography is fixed and human modification persists (`height0`, `mined`, `tunnel`, `roadGen`); each generation's plan is stored (`S.civ.plan`) and never re-planned on load.
- **One application:** `index.html` loads `src/app/shell.js`, which picks the world's species (`src/species/playable.js`) and starts either the Human experience (legacy engine, `src/main.js`) or the Crested Teal experience (`src/app/avian-app.js`) in the same page with the same HUD. Do not create a second page or interface per species. Saves: Human in the legacy DB; Crested Teal and the species pointer in `civilization-loop-evo` (`civ-active`, `civ-backup`, `app`).
- **Static world** (`src/world/static.js`): terrain, fixed trees, resource deposits, deterministic weather. No wildlife, no ecosystem. The E0–E2 ecosystem code (`src/evo/`, `evo.html`, `tests/evo*.test.mjs`) is a **historical developer harness**, not loaded by the application and never to be extended into the product.
- Human worlds show no other creature (ambient deer, buffalo and sky birds are off inside the application); the first civilization of a Human world is unchanged from the M1–M4 baseline, later generations follow C1c (inert remains).

## 7. Workflow, tests and safety

- Short-lived feature branches; never merge into `main` without the owner. Small, verified commits **only when the owner asks**; never stage, commit, tag or push on your own. Never commit secrets, credentials, browser profiles, generated output or `node_modules`.
- Uncommitted work is precious: before risky steps make a verified external backup under `C:\Users\khoak\civloop-backups\` (manifests + hash verification). Never reset, clean, restore, stash, rebase or switch branches without explicit approval.
- Tests (baseline 2026-11-22; counts are PASS lines including the final summary line): `node tests/sim.test.mjs` (82), `node tests/browser.test.mjs [--shots]` (72; timing-sensitive — rerun before suspecting a regression), `node tests/core.test.mjs` (29), `node tests/civ.test.mjs` (28), `node tests/app.test.mjs` (14), `node tests/legacy-remains.test.mjs` (9), `node tests/a1.test.mjs` (10), `node tests/a1-browser.test.mjs [--shots]` (Avian visuals; `--shots` writes `docs/screenshots/a1/`), `node tests/app-browser.test.mjs [--shots]` (the unified application; `--shots` writes `docs/screenshots/c1c/`), and the historical harness `node tests/evo.test.mjs` (33), `node tests/evo-browser.test.mjs` (22). Legacy browser tests open `index.html?species=human&...` (the development override). Browser tests need the `playwright` package from the parent environment. `--shots` writes only to the milestone's own screenshot folder and never overwrites earlier ones.
- Review visuals with the developer stage selector (`?era=1..7`, `?dev`) and `tools/gallery.html`.
- Status reports state what changed, tests/diagnostics actually run, what exists vs partial vs missing, and known limitations — honestly.
