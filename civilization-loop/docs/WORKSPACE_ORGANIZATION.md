# Workspace organisation and context loading (proposal + what is active)

Written 2026-11-24. Scope: Civilization Loop's own files only. Nothing outside `civilization-loop/` was modified; sibling worlds' source, assets, tests and Git history were not read.

## 1. Layout and repository boundaries
- `E:\game\web-lofi\` — Git repo A (earlier React/Phaser/PixelLab prototype; has its own `CLAUDE.md`).
- `E:\game\web-lofi\testFableLofi\` — Git repo B ("Lofi Worlds"; has `CLAUDE.md`, `AGENTS.md`). Contains the worlds `holdfast/`, `tayduky/`, Saigon (`js/`, `css/`), shared `tests/`, `docs/`, and `civilization-loop/`.
- `civilization-loop/` is a directory in repo B (D-007), not its own repo. Only it has its own `CLAUDE.md`; `holdfast/` and `tayduky/` have none (checked by name only).

## 2. What Claude Code loads when opened in `civilization-loop/`
Claude Code reads `CLAUDE.md` from the working directory and every ancestor. Before this task that was three files (about 25 KB): repo A's (4.9 KB), repo B's (10.7 KB), and this project's (9.8 KB). `AGENTS.md` is not read by Claude Code. Verified after the change with a fresh headless session: only `civilization-loop/CLAUDE.md` is in context (see section 5).

## 3. Classification of the parent rules
| Rule (source) | Class |
|---|---|
| No emoji art; no secrets in the repo; keep pixels crisp, camera isometric (A, B) | A. Shared in spirit across worlds |
| Small verified commits, short-lived feature branches, never merge to `main` without the owner (B) | A. Shared, **but** conflicts with this project's "never commit, stage or push unless asked" (B says "commit... push the branch after each milestone") |
| React owns chrome, Phaser owns canvas, 960x540 viewport, PixelLab budget (A) | B. Belongs to the React/Phaser prototype only. The PixelLab budget contradicts this project's ban |
| Holdfast architecture table, three-era rules, test table, Parallel development (Opus ∥ Codex) (B) | B. Holdfast-specific; the Parallel section labels itself historical (C) |
| Saigon rules, `tests/ui-snapshot.mjs`, serve instructions (B) | B. Saigon-specific |
| Civilization Loop product, species, decisions, tests (this project) | B. Stays in this project's `CLAUDE.md`/docs |

Nothing in A or B is both needed by Civilization Loop and absent from its own file.

## 4. Parent files: not edited (stop-and-explain)
Reducing the parents as the task envisaged would lose rules: `holdfast/` and `tayduky/` have no `CLAUDE.md`, so the Holdfast and Saigon rules in repo B's file have no other home, and creating those files means writing inside sibling worlds, which this task forbids. Repo A's file describes a different repository. So the parents were left byte-identical and their inheritance is cut for Civilization Loop with `claudeMdExcludes` instead (section 5), which costs the other worlds nothing.

Proposed later, with the owner's approval and in a task that may touch those worlds:
1. Create `holdfast/CLAUDE.md` from the Holdfast sections of repo B's file (architecture row, product tone, code rules, test table, parallel-development section if still wanted).
2. Create a Saigon section (or `js/CLAUDE.md`) for Saigon rules; tayduky: establish rules separately (not invented here).
3. Reduce repo B's file to about 2 KB of shared rules (the A-class items) and resolve the commit-policy conflict explicitly (per-world).
4. Leave repo A's file as the React/Phaser prototype's own file.

## 5. Isolation actually in place (verified against the installed schema, Claude Code 2.1.329 / extension 2.1.331)
- `.claude/settings.json` (shareable): `permissions.blockReadsOutsideWorkingDirectories: true` and `permissions.blockWritesOutsideWorkingDirectories: true`. These refuse the file tools (Read, Grep, Glob; Write, Edit) outside the working directory in every permission mode. Bash is only asked about, or denied where the sandbox is on; the sandbox was not enabled.
- `.claude/settings.local.json` (machine-specific absolute paths): `claudeMdExcludes` for the two parent `CLAUDE.md` files. Verified: a fresh `claude -p` in this directory lists only `civilization-loop/CLAUDE.md`.
- Still only instructions: "do not touch `../tmp-tayduky-*`", "no PixelLab", Git rules. Optional hard guards (not applied; add on request): `permissions.deny` rules such as `Read(../tmp-tayduky-*/**)`, and `sandbox.enabled` with `sandbox.filesystem` allowances. Syntax for these was not tested here.
- Side effects to know: reads of the parent `CLAUDE.md` files and sibling worlds are now refused from this directory (turn the first flag off to audit them again); settings files cannot be edited by the file tools while the write block is on.
- Not solvable at project level: user-level MCP servers (PixelLab, Gmail, Blender, Docs) and user skills. `enabledMcpjsonServers`/`disabledMcpjsonServers` only concern servers from a project `.mcp.json`; this project has none. Options: remove those servers at the account level, or start Claude with a separate `CLAUDE_CONFIG_DIR` that omits them (not done; affects global setup).
- `.claude/settings.local.json` should stay uncommitted; the repo has no `.gitignore` entry for it.

## 6. Working method for future tasks
1. Read `CLAUDE.md`, `STATUS.md`, then only the named milestone document. 2. Grep with a glob for symbols before opening large files. 3. Read sections of `model.js`, `sim.js`, `render.js`, `civ-art.js` with offset/limit; do not re-read whole files. 4. Do not open `docs/evolutionary-world/` or legacy specs unless asked. 5. Load a skill only when it materially helps. 6. Milestone prompts state only new requirements and refer to `CLAUDE.md` for permanent rules; the A–K report format could live in `docs/REPORT_TEMPLATE.md`.

## 7. Documentation cleanup (proposal only; nothing moved or deleted)
Sizes on disk, `docs/` markdown: 33 files, about 356 KB, of which `DECISIONS.md` 40 KB.
- **Superseded, archive candidate:** `docs/evolutionary-world/` (12 files, 129 KB; ecosystem-first Phase 0 plan, superseded for sequencing).
- **Legacy and overlapping:** `PROTOTYPE.md`, `REQUIREMENTS.md`, `CIVILIZATION_SIMULATION.md`, `TECHNICAL_ARCHITECTURE.md`, `ART_DIRECTION.md`, `PROJECT_VISION.md`, `ROADMAP.md`. They still describe the Human M1–M4 engine and are authoritative for it; keep, but mark which parts the species redesign supersedes before archiving anything.
- **Redesign set,** `docs/species-civilization-redesign/` (12 files, 114 KB): keep; `E0_E2_REUSE_AUDIT.md`, `M1_M4_SYSTEM_AUDIT.md` and `MIGRATION_AND_PRESERVATION_PLAN.md` are one-off audits and are archive candidates after C2.
- **Proposed structure:** `docs/archive/evolutionary-world/` and `docs/archive/legacy-audits/`, plus `docs/archive/README.md` with a one-line index and the old paths, so references can be fixed in one pass. Moving files will break relative links and cross-references (about 23 docs mention `DECISIONS.md`, `PRODUCT_DIRECTION.md` or similar) should be rechecked then.

### Should `DECISIONS.md` be split?
Probably not yet. Claude reads decisions by searching for an ID or heading, so a large file costs little when accessed with Grep and an offset. A split would pay off only if it is read whole at session start, which `CLAUDE.md` no longer asks for. A cheaper step: add an index table of one-line decision titles at the top, and revisit after A2 refinement.
