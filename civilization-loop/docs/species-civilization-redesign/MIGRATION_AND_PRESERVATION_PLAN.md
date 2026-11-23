# Migration and preservation plan [PROPOSED]

This document records the **verified** state of the repository and backups on 2026-11-22 and proposes how to migrate without losing work.
No git command that changes state, no restore, no copy outside `civilization-loop/` was run for this audit.

## 1. Verified repository state

| Item | Value (verified by command) |
|---|---|
| Branch | `feature/civilization-first-prototype` |
| HEAD | `29c0866` ("Civilization Loop: browser tests, screenshots, balance and spacing tweaks, docs"); parent `092378d` (first playable prototype). HEAD = **M1 only** |
| Staged changes | none |
| Tracked modifications | 20 files (`CLAUDE.md`, `README.md`, 8 docs, `index.html`, `package.json`, `src/art.js buildings.js main.js render.js sim.js world.js`, `tests/browser.test.mjs sim.test.mjs`) |
| Tracked deletions | 5 (`docs/screenshots/01..05-*.png`); identical-named copies exist untracked in `docs/screenshots/prototype-v1/` (apparently moved, not lost) |
| Untracked (30 entries) | M2–M4 sources `src/art-bld.js art-veh.js eras.js gfx.js holo.js life.js people.js plan.js store.js traffic.js`, `tools/`, milestone screenshots (`milestone-3/`, `milestone-4/`, `prototype-v1/`, `stage-0x-*.png`, `stages-comparison.png`), **Phase 0 docs `docs/evolutionary-world/` (11 design docs + my E0–E2 notes file)**, **E0–E2**: `evo.html`, `src/evo/` (13 files), `tests/evo.test.mjs`, `tests/evo-browser.test.mjs`, `docs/screenshots/evolutionary-world/` |
| Outside this folder | two untracked paths shown in git status as `../tmp-tayduky-animation/` and `../tmp-tayduky-review/` — belong to the Tây Du Ký project, were not created by this work, **not touched** |
| Nothing is committed beyond M1 | **All of M2, M3, M4, Phase 0 and E0–E2 are uncommitted working-tree files.** A single disk or git mishap would lose them |

Tests (this session, no source changed after): `tests/sim.test.mjs` 82 PASS lines/0 FAIL; `tests/browser.test.mjs` last run 72 PASS/0 FAIL (two earlier runs had timing-related failures, see audit); `tests/evo.test.mjs` 33 PASS/0 FAIL; `tests/evo-browser.test.mjs` 22 PASS/0 FAIL. (PASS lines include the final summary line.)

## 2. Backup adequacy (verified by byte comparison)

External backup: `C:\Users\khoak\civloop-backups\20261122-183923\` (HEAD.txt = `29c0866…`, `git-status.txt`, `git-cached.txt`, `working-tree.diff`, two SHA-256 manifests, and a 79-file copy of the project at that time).

| Question | Answer |
|---|---|
| Contains M2–M4 working-tree work? | **Yes** — `src/art-bld.js … traffic.js`, modified `sim.js`, `render.js`, docs, tests are present |
| Contains Phase 0 design docs? | **Yes** (the 11 design documents in `docs/evolutionary-world/`) |
| Contains E0–E2? | **No.** The following are **not** in the backup: `evo.html`, all 13 files in `src/evo/`, `tests/evo.test.mjs`, `tests/evo-browser.test.mjs`, `docs/evolutionary-world/IMPLEMENTATION_NOTES_E0_E2.md`, `docs/screenshots/evolutionary-world/` |
| Does it match current `index.html`? | No — current `index.html` has the 2-line `?world=evolutionary` redirect added after the backup |
| Contains this redesign folder? | No (created after) |
| Where is it? | Drive `C:` (project is on `E:`); same machine, so it is not off-site |
| Verdict | **Adequately protects M1–M4 and Phase 0; does NOT protect E0–E2 or anything since.** |

I did not create a new backup because this task prohibits modifying anything outside `civilization-loop/` (the earlier backup was an explicitly permitted exception). **Recommended action (owner):** either (a) commit (see §3), or (b) authorize a fresh external backup with manifests.

## 3. Recommended preservation sequence (owner approval required for each git step)

| Step | Action | Who | Why |
|---|---|---|---|
| P0 | Authorize a fresh external backup (same script as before, now including E0–E2 and this folder) | owner → me | closes the E0–E2 gap immediately |
| P1 | Commit M2–M4 on the feature branch as one or a few commits; tag `civ-m1-m4-baseline` | owner decides; I can prepare staged-file lists and commit messages | nothing but M1 is in git today |
| P2 | Commit Phase 0 docs separately (`docs/evolutionary-world/`) | owner | keeps history readable |
| P3 | Commit E0–E2 separately; tag `civ-e0-e2-world` | owner | allows return to the ecosystem state |
| P4 | Each future milestone: new short-lived branch from the feature branch; backup before risky steps; tests before commit | both | rollback points |

I will not stage or commit without explicit instruction. Merging to `main` remains the owner's decision (`CLAUDE.md` §8).

## 4. Migration principles

1. **Never big-bang.** Introduce the new core alongside the legacy sim; both runnable at every milestone.
2. **Legacy is a protected product**: legacy files are only edited for owner-approved bug fixes or the existing one-line `?world=evolutionary` redirect. Legacy tests (82/72 baseline) are a gate for every merge.
3. **Moves last.** No directory restructure until the baseline commit/tag exists. New code goes in new directories (`src/core`, `src/world`, `src/species`, `src/civ`, `src/arch`, `src/render`) and re-exports `src/evo/*` before any move.
4. **Parity before replacement.** A legacy system is retired only after the generalized replacement passes the parity tests (see §6) *and* the owner approves.
5. **Saves are sacred.** No code path reads a legacy world into the new engine and writes it back; no silent conversion; legacy worlds always open in the legacy engine.
6. **Separate namespaces.** Legacy DB `civilization-loop`, localStorage `civilization-loop-save*`, evolutionary DB `civilization-loop-evo`. The new engine never writes to the legacy DB. (E0 verified in a browser that legacy records stay byte-identical.)
7. **Opt-in entry points.** Legacy stays at `/`; the new engine is reached by `?world=evolutionary` (existing) and, later, a gallery/launcher choice.

## 7. Migration stages (what changes, what stays)

| Stage | New | Legacy | Gate |
|---|---|---|---|
| M-A Preservation | commits/tags/backup (owner) | untouched | backup verified by manifest |
| M-B Skeleton alongside | species registry, civilization core v0, exchange API, structure grammars v0 in new dirs; page `evo.html` shows a settlement | untouched | legacy 82/72; evo suites; read-only renderer test |
| M-C Parity | Human profile on the core; golden traces from legacy | untouched; used as oracle | parity within agreed tolerances (not bit-exact) |
| M-D Shared render core | extracted from two renderers; used by the new page | `render.js` untouched | screenshot regression + frame time |
| M-E Persistence schema 2 | sectioned saves for the new engine | untouched | round-trip, damaged-record quarantine, legacy byte-identical check |
| M-F Optional legacy adoption | legacy may adopt shared modules | only with owner approval | all legacy tests + visual diff |
| M-G Retire (if ever) | — | per-system retirement | replacement verified + owner approval |

## 6. Parity policy (Human profile vs M1–M4)

Bit-identical output is **not** required (legacy uses a stateful RNG; the core uses keyed streams). Instead record golden traces from legacy for fixed seeds (e.g. showcase seed 10): population over time, stage/era entry years, building counts by type, resource stock curves, collapse/succession timing, and require the Human profile to match within stated tolerances (e.g. era entry within ±15 %, population envelope within ±20 %). Tolerances are **[UNKNOWN]** until measured; they are set once, from data, then fixed.

## 7b. Rollback and recovery points

1. **R0**: external backup (current one covers M1–M4 + Phase 0).
2. **R1**: owner commit + tag of M1–M4 baseline.
3. **R2**: owner commit + tag of E0–E2.
4. **R3**: tag at the end of every milestone, after tests.
5. Recovery procedure: do not reset or clean; copy needed files from the manifest-verified backup (`manifest-backup.sha256`) or check out a tag into a *new* worktree/branch.

## 8. Things I would not do

- Delete or rewrite `docs/evolutionary-world/` (kept as history; superseded where this folder says so).
- Remove the E0–E2 code (it is the world layer for the new engine).
- Rewrite the legacy simulation in place.
- Convert legacy saves, or delete IndexedDB data.

## 9. Open questions for the owner

1. Authorize a fresh external backup now (P0)?
2. Do you want me to prepare (not run) the commit plan P1–P3?
3. Should the new engine's page replace `evo.html` over time or become a launcher option? (**[OPEN]**)
4. Should a schema-1 evolutionary world (natural, no civilization) be offered "Begin civilization" or kept as a natural-world mode? (**[OPEN]**)
