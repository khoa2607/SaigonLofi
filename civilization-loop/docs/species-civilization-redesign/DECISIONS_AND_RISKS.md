# Decisions and risks

## 1. Decisions

The decisions SC-1..SC-16 (with statuses Approved / Proposed / Open / Superseded) are maintained **only** in `docs/DECISIONS.md`. This file keeps the conflicts, risks and unknowns of the audit.

## 2. Conflicts: existing documents vs actual code vs new direction (status as of the cleanup)

| # | Conflict | Detail | Resolution |
|---|---|---|---|
| X1 | Phase 0 sequence vs new direction | `docs/evolutionary-world/IMPLEMENTATION_ROADMAP.md` places civilization at E5 after E3 evolution and E4 intelligence; `CIVILIZATION_SPEC.md` §2 "One dominant species [LOCKED]" is compatible but §3 "Formation" assumes evolved emergence first | Superseded by `REVISED_IMPLEMENTATION_ROADMAP.md`; Phase 0 files unchanged | **Resolved** by SC-12/SC-14 (Phase 0 notice added).
| X2 | Phase 0 "L1" (seven historical eras removed as a progression model) | Phase 0 `MASTER_DESIGN_SPEC.md` L1 [LOCKED from the Phase 0 brief] removed era-like progression; the new brief requires progression to remain central, species-driven | The new brief supersedes: progression stays, but as plateaus; seven human eras survive only as the Human profile and the legacy engine. Needs an explicit owner confirmation (D-needed) | **Resolved** by SC-5.
| X3 | Phase 0 `LEGACY_MIGRATION_PLAN.md` "Replace the economy; Deprecate eras; freeze legacy in `src/legacy/` copy" | It recommended replacing `sim.js` economy and moving files | New direction: generalize, do not replace; no file moves before a tagged baseline | **Resolved** by SC-2/SC-3.
| X4 | `CLAUDE.md` (project) §8 | States alternative evolution/technology branches are "NOT built… do not build unless the owner requests" and describes the seven-stage prototype as the current stage | The owner now requests species civilizations; `CLAUDE.md` and `docs/DECISIONS.md` must be updated **after approval** (I did not edit them, per audit-only rules) | **Resolved**: `CLAUDE.md` rewritten as a concise guide; decisions recorded in `docs/DECISIONS.md`.
| X5 | `docs/evolutionary-world/IMPLEMENTATION_NOTES_E0_E2.md` (written by me) and its "next = E3" framing | Says E3+ not started (true) but implies evolution is next | Treat as historical; this folder supersedes the next-step order |
| X6 | Test counts in older docs | Phase 0 docs cite "81 sim + 71 browser"; PASS-line counts are now 82/72 (they include the final summary line) | No functional change; counts are consistent (81+1, 71+1) |
| X7 | Git status versus summary of "M1–M4 in HEAD" | Earlier notes sometimes imply M2–M4 are committed; verified: only M1 is | Stated clearly in the migration plan |
| X8 | Five tracked screenshots deleted from `docs/screenshots/` | They exist as untracked copies in `docs/screenshots/prototype-v1/` | Not modified; owner to confirm the move when committing |

## 3. Risks

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | **Uncommitted work (M2–M4, Phase 0, E0–E2) lost** | Medium | Severe | C0: fresh backup + owner commits/tags; backup currently lacks E0–E2 |
| R2 | Generalizing `sim.js` (875 dense lines, ~193 era refs) breaks balance tuned over M2–M4 | High | High | Build the core alongside; golden traces; parity tolerances from data; legacy untouched |
| R3 | "Species = skin" outcome (new species behaves like humans with different art) | Medium | High | Mechanics-first design; species-difference tests (§SC-6, C1 acceptance 3) |
| R4 | Duplicate world state (trees/fertility in `W.*` vs ecology guilds) causing inconsistency | High | Medium | Single ownership rule: ecology owns biomass, civilization owns land use; derive tile views |
| R5 | Two renderers diverge | Medium | Medium | Render core extraction; legacy renderer frozen |
| R6 | Subsurface/canopy occupancy and rendering order is harder than estimated | Medium | High | C1 uses canopy only; C3 adds subsurface with a cutaway; spike early in C3 |
| R7 | Scope explosion (many species, evolution, culture) before anything is visible | High | High | Vertical-slice-first roadmap; invisible work limited |
| R8 | Emergence rules (intelligence conjunction, succession) are opaque or arbitrary | Medium | Medium | Deterministic tests, chronicle explains *why*, tunable data tables |
| R9 | Performance: more agents, structures, networks, layered occupancy | Medium | Medium | Representative LOD; caches; budgets measured each milestone (frame rate of the E2 page is currently unmeasured) |
| R10 | Legacy browser test is timing-sensitive (2 and 4 failures on earlier runs, 0 on the last) | Medium | Low–medium | Investigate separately; do not use it as the only gate without reruns |
| R11 | Persistence: schema changes risking legacy/evo records | Low | Severe | Separate namespaces; byte-identical checks in browser tests; quarantine store |
| R12 | Visual quality drop for non-human art vs polished legacy art | Medium | High | Gallery review, owner approval of visuals per milestone; procedural-only art |
| R13 | Species realism claims exceed what is simulated | Medium | Low | Keep capability model transparent; status docs list limitations |

## 4. Assumptions and unknowns (collected)

- **[ASSUMPTION]** Relative numeric scales for anatomy/capabilities are enough to drive plausible differences; they will be tuned by tests.
- **[ASSUMPTION]** Frame budget 60 fps at default zoom is achievable on a mid laptop with the added layers.
- **[UNKNOWN]** Legacy sim per-tick cost, E2 page frame rate (not measured here).
- **[UNKNOWN]** Parity tolerances for Human-profile traces.
- **[UNKNOWN]** The best cutaway lens for subsurface settlements.
- **[UNKNOWN]** Whether a schema 1 evolutionary world should be offered a "begin civilization" action.
- **[UNKNOWN]** The cause of the legacy browser test's occasional failures.
- I did not inspect the contents of files inside the backup beyond comparing against the working tree; I did not read `working-tree.diff` line by line.

## 5. Owner decisions

Approved decisions: see `docs/DECISIONS.md` (SC-1..SC-15). Still open: OPEN-1..OPEN-5 in the same file. Pending owner action: authorize commits and tags (`COMMIT-AND-TAG-PLAN.md` in the latest external backup).
