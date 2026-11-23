# Product direction — species civilizations

**Status:** audit and design only. Nothing in this folder is implemented. Awaiting explicit owner approval (see `DECISIONS_AND_RISKS.md`).
**Written:** 2026-11-22, after inspecting the working tree (not previous reports).

Tags used throughout this folder:

| Tag | Meaning |
|---|---|
| **[VERIFIED]** | Seen in the actual source or in a test/command run during this audit |
| **[PARTIAL]** | Exists in code but incomplete or only for part of the need |
| **[PROPOSED]** | Recommended future behaviour; not built |
| **[ASSUMPTION]** | I believe it is true but did not verify |
| **[UNKNOWN]** | Could not be determined from inspection |

## 1. The product, restated

Civilization Loop is a **civilization simulator that is watched**, as M1–M4 already is: a small population shelters, builds, farms or forages, organizes
districts, produces goods, develops technology, builds infrastructure, grows through progression stages, may decline and collapse, and is later succeeded
by another civilization that inherits the land, the ruins and the consequences.

The one fundamental change: **civilization is not exclusively human.** Different biological species build civilizations whose bodies, behaviour, architecture,
infrastructure, economy and progression differ because their biology and environment differ.

> The player does not build the world. The player watches civilizations emerge, develop, transform, and disappear.

The ecosystem (E0–E2) is **support**: it supplies terrain, climate, resources, wildlife and consequences. It is not the product. The visible centre of the
experience is a settlement and the people (of whatever species) who live in it.

## 2. What is explicitly NOT the product

- A nature documentary where the observer waits for animals to evolve (the direction E0–E2 drifted towards; see `E0_E2_REUSE_AUDIT.md` §1).
- A human-history simulator with re-skinned sprites. A species is not a human NPC with a different sprite.
- A city builder, RTS, or game with a player role, objectives, score, or management dashboard.
- Biological evolution built for its own sake before any civilization can be seen.

## 3. Non-negotiable requirements carried from the owner brief

| # | Requirement | Where addressed |
|---|---|---|
| R1 | M1–M4 is the primary civilization foundation; reuse and generalize, do not rebuild | `M1_M4_SYSTEM_AUDIT.md`, `MIGRATION_AND_PRESERVATION_PLAN.md` |
| R2 | E0–E2 is a source of reusable *world* systems, not the primary architecture | `E0_E2_REUSE_AUDIT.md` |
| R3 | Species biology changes body, locomotion, senses, feeding, manipulation, tools, social behaviour, housing, construction, settlement, transport, production, technology, progression | `SPECIES_CIVILIZATION_MODEL.md`, `SPECIES_ARCHITECTURE_SYSTEM.md` |
| R4 | Architecture is genuinely different per species (structure, not skin) | `SPECIES_ARCHITECTURE_SYSTEM.md` |
| R5 | Progression stays central but is species-driven: variable stage count/names/paths, no fixed seven eras, no mandatory Cyberpunk | `SPECIES_PROGRESSION_FRAMEWORK.md` |
| R6 | One dominant intelligent civilization at a time; successor may come from another lineage; collapse, extinction and succession are separate events; terrain consequences persist; no fixed timer | `SPECIES_CIVILIZATION_MODEL.md` §6, `TARGET_TECHNICAL_ARCHITECTURE.md` |
| R7 | Runnable legacy M1–M4 kept; saves never silently converted; rollback points | `MIGRATION_AND_PRESERVATION_PLAN.md` |
| R8 | The first non-human civilization (arboreal/aerial, avian-like, non-humanoid) visibly builds and progresses, **on the same core already proven species-independent by a minimal Human reference** (C1a → C1b → C2) | `REVISED_IMPLEMENTATION_ROADMAP.md` |

## 4. Principles for every later decision

1. **Civilization first.** Each milestone must add something an observer can *see* in a settlement. Invisible biological machinery is deferred or built only as far as the next visible slice needs.
2. **Generalize M1–M4, do not discard it.** The core's species-independence is proven *before* any non-human code exists, in two steps (approved resolution): **C1a** extracts only the mechanisms the first slice needs, records M1–M4 golden traces and builds and tests a *minimal Human reference* against them; **C1b** then builds the first non-human civilization on that same core (never a separate hardcoded bird simulation); **C2** completes broader Human-profile parity. The legacy economy remains the reference implementation throughout.
3. **Capabilities, not labels.** What a species can do (reach, lift, dig, fly, swim, carry, communicate, plan) decides what it can build and how; no species list hard-codes buildings.
4. **One simulation, one renderer family, one persistence story.** No second parallel engine that duplicates economy, rendering or saves.
5. **Observer only.** The player cannot place, assign, steer or select species. (Carries over `CLAUDE.md` §5 and the Phase 0 observer rules.)
6. **Determinism and honesty.** Every behaviour has a deterministic test or a measured number; status reports state what exists and what does not.

## 4b. Approvals

SC-1..SC-15 are recorded in `docs/DECISIONS.md` (canonical). The four plateaus named for the first species and its C1b progression targets are prototype acceptance tests, not templates and not a global timer (SC-15).

## 5. Relationship to the earlier Phase 0 design (`docs/evolutionary-world/`)

Phase 0 was written for an ecosystem-first world in which civilization emerges only at milestone E5 after biological evolution (E3) and intelligence (E4).
That sequencing is **superseded** by this redirection (see `DECISIONS_AND_RISKS.md` §2 for the specific conflicts). Phase 0 documents are preserved unmodified;
parts remain useful (clock, keyed RNG, species identity, observer rules, persistence isolation).
