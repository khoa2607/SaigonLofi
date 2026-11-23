# Open decisions

**Approved** decisions are the 14 locks L1-L14 in `MASTER_DESIGN_SPEC.md` §2 (the Phase 0 brief). Everything else in this folder is **proposed**. Below are the
unresolved questions; each has a recommended default so work can proceed without a long questionnaire. "Approval" = whether I need the owner's explicit
answer before the affected milestone starts.

| ID | Problem | Approaches | Recommended default | Trade-offs | Approval needed? |
|---|---|---|---|---|---|
| **O-0** | M2-M4 exist only as uncommitted changes (HEAD `29c0866` is M1). Phase 1 must not start on an unprotected tree. | commit and tag now; or keep working tree and copy | Owner commits to the feature branch and tags `civ-loop-m4-baseline` | none vs. risk of total loss | **Yes, before E0** |
| O-1 | Ecology spatial resolution | 8x8 tile cells (100 cells); 5x5 (256); per-tile | **8x8 cells**, downscaled visually | coarser = cheaper and inspectable; finer = nicer ranges but costs and tuning | No |
| O-2 | Evolution tempo and the 30-60 minute promise | fixed `tempo` tuned per world; or adaptive tempo that speeds evolution while nothing is happening | **Fixed world constant**, tuned by seed sweeps; first proto-society median 300-450 world years (about 30-45 minutes at normal speed); some worlds never | adaptive tempo would hide dead time but violates "same rules"; fixed is honest | **Yes** (target distribution; may a world fail to produce a civilization within the hour?) |
| O-3 | How strictly must a civilization appear in every world? | guarantee a civilization by an hour; allow civilization-free worlds | **Allow it** (the brief says long periods without civilization are fine); the nature show must stand alone | a guaranteed civilization would force a rigged tempo | Yes (with O-2) |
| O-4 | Founder species set | fixed set of ~16; seed-varied selection and traits from a larger pool (~30) | **Pool of ~30 founders, 14-18 chosen and varied per seed** | variety vs. test and art cost | No (art scope is for E2) |
| O-5 | Creature art approach | modular pixel templates per body family; fully procedural silhouettes | **Modular templates** with parametric parts and gaits, extended per body family | templates are readable and consistent; fully procedural risks muddy sprites | No |
| O-6 | Legacy engine retention | git tag only; frozen `src/legacy/` copy; both | **Both**: tag + frozen runnable copy, opened by `engine: legacy` saves | repo size and maintenance of two engines for a time | **Yes** |
| O-7 | Music source | built-in generative lofi (Web Audio, no network); embedded YouTube; both | **Built-in first**, YouTube optional (loaded on action) | network/ToS/dependency of YouTube vs. musical quality of generated music | **Yes** (audio and external dependency, project rule R-04) |
| O-8 | Counter-based RNG for new systems | adopt keyed streams; keep stateful `S.R` | **Keyed streams** in new code | needs discipline; removes order dependence | No |
| O-9 | Observation speed controls for players | pause only; pause plus "slower"; pause plus two speeds | **Pause plus a half-speed option**; no fast-forward | players may want faster; owner explicitly rejected a quick mode | Yes (confirm "slower" is acceptable) |
| O-10 | Conflict and death tone | none; low-intensity territorial displays; visible predation | **Territorial displays and gentle predation/deaths** (no gore, fade-out, carcass markers) | realism vs. cozy tone | No |
| O-11 | Map size for the new engine | keep 80x80; enlarge to 120x120 | **Keep 80x80** until E6, then re-evaluate | more cells = richer ecology, higher costs and art area | No |
| O-12 | Language | English only; bilingual VI/EN | **English UI first**, keep the string table so VI can be added (R-Q01 stays OPEN) | translation effort vs. future flexibility | Yes (existing OPEN item) |
| O-13 | Does the observer's encyclopedia persist across New World? | per world; global (a "field guide" across worlds) | **Per world**, with an optional global "seen forms" list later | global is charming but mixes worlds | No |
| O-14 | Can a human-like species emerge? | forbidden; allowed like any species | **Allowed if evolution produces it**, with no special treatment | none | No |
| O-15 | Underground and underwater views | camera layers (cutaway/tint); separate scenes | **Camera layers** | complexity of rendering hidden structures vs. consistency of one world view | No |
| O-16 | Legacy conversion (Option B) | do it; skip it | **Implement Option A (legacy viewer) first; Option B only if the owner wants old worlds to continue in the new engine** | B is lossy; A is lossless | **Yes** |
| O-17 | Pace of structure decay vs. observation time | realistic (decades) vs. accelerated | **Decades to a few centuries**, tuned so that ruins and reclamation are visible within the hour | too fast = abrupt; too slow = nothing to see | No |
| O-18 | Number of simultaneous active species cap | 64; 128 | **64 active**, archive the rest | more = richer, costs perf | No |
| O-19 | Population units for civilised species | share the ecology float; separate count | **Share the ecology float** (one source of truth) | loses small-group individuality; individuals are drawn as representatives anyway | No |
| O-20 | Where the world "story" is shown | panel only; occasional soft toasts | **Panel plus rare soft toasts (cooldown >= 3 minutes)** | keeps the ambient feel | No |

**Questions that need an owner answer before work starts**: O-0 (commit baseline), O-2/O-3 (pacing promise), O-6 (legacy retention), O-7 (music), O-9
(slower option), O-12 (language), O-16 (conversion). Everything else proceeds on the recommended default unless the owner objects.
