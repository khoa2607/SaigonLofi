# Species progression framework [PROPOSED]

Goal: keep M1–M4's sense of *watching a civilization advance through meaningful, visible stages*, without a universal seven-era ladder, without a mandatory Cyberpunk endpoint, and without reproducing human history.

## 1. What M1–M4 does today (for reference; verified in `src/sim.js`, `src/eras.js`)

- Two parallel human ladders: 7 **stages** (`Foraging Camp … Megacity`, from population + building counts) and 7 **eras** (`Prehistoric … Cyberpunk`).
- An era is entered when conditions hold for 6 months and lost after 24 months of hardship (hysteresis); conditions are population, knowledge `K`, and specific infrastructure counts.
- Every number that varies by era (builders per project, logging cap, factory output, trade, farm multiplier) is an array indexed by era.
- Progression has visible consequences: building styles, road surface, vehicles, crowd activities, lights and shows all switch with the era.

The *mechanism* (conditions held over time, hysteresis, visible consequences) is good. The *content* (what the conditions are, how many stages, what they are called) must become data owned by the species.

## 2. Representation

Three concepts replace `era` and `stage`:

### 2.1 Advances (capabilities of practice)
A directed graph of **advances** (knowledge/practice nodes), defined per species *family* and extended by culture:

```
Advance { id, label seed, requires: [advance ids], capability gates: {cooperation>=…, toolUse>=…, planning>=…},
          resource gates: {kind: amount}, structure gates: [function ids present], effort: knowledge-months,
          unlocks: { functions, recipes, materials, path media, structure features, activities } }
```
Knowledge accumulation replaces scalar `K`: rate depends on population *and* social-learning, communication and retention capabilities of the species, minus loss events.
Invention timing is stochastic through keyed streams (`civ.drive` analogue = problem-solving × culture openness).

### 2.2 Plateaus (what the observer reads as "stages")
A **plateau** is a named, species-specific *regime* of the civilization defined by a predicate over measured state:

```
Plateau { id, name pattern, enter: predicate(held for Tup months), keep: predicate(hysteresis, Tdown months),
          transformations: { structure grammar parameters, settlement morphology, path network upgrades,
                             material palette, crowd activity mix, lighting/sound culture, resource availability } }
```
- Plateaus form a **graph, not a list**: edges may branch (alternative paths), skip, or loop (stagnation).
- A species definition supplies a *template graph*; the world instantiates it and may add or remove plateaus based on environment and history (§5).
- The observable "stage" is the current plateau (and, for UI, the nearest ancestor on a progression axis, if any).
- **No fixed count.** Different species may have 3 or 9 plateaus; a species may stay in its first plateau forever.

### 2.3 Axes
Progress is measured on a few independent **axes** (not one scalar): subsistence, shelter/structure, production/craft, mobility/infrastructure, knowledge retention, social scale, culture. Plateau predicates are written over axes; this avoids "more people = more advanced".

## 3. Visible transitions (hard requirement)

Every plateau transition declares at least three of: new structure functions/forms, changed settlement morphology, a new or upgraded path network, new materials, changed crowd activity/schedule, new light/sound culture.
Transitions are **animated** (construction slices, scaffolds, demolition, vegetation reclaiming) and logged in the chronicle; the observer is told in one calm line, never with a notification stream.
Test: for each declared transition, a deterministic test checks that the corresponding visible state changed (structure counts/forms, path tiles, activity mix).

## 4. Regression, stagnation, collapse

- **Regression**: keep-predicate fails for `Tdown` → fall to the nearest enabled plateau; structures built under the higher plateau decay if not maintainable (as legacy `decay/maintain`).
- **Stagnation**: no advance accumulates (retention too low, surplus too small, cohesion too low, environment hostile); plateau remains; no timer forces progress.
- **Collapse kinds** (separate from species extinction): famine/ecological overshoot, disaster, conflict, infrastructure failure, knowledge loss, cohesion failure, predation/disease. Collapse reduces capabilities (knowledge retention loss), abandons structures to ruin, may leave a remnant lineage.
- **Legacy parity:** the existing human 7 eras are represented as one plateau graph (the *Human profile*) whose predicates reproduce M1–M4 numbers; this is the test that the framework generalizes the old behaviour.

## 5. Same species, different civilizations

A species template graph is **parameterized by environment and history**:

| Influence | Example effect on the same species |
|---|---|
| Resources present | no stone → timber/earth plateaus; no timber → stone; coastal → shell/salt economy |
| Geography | valley vs delta vs highland → plateau order and morphology differ |
| Climate/season severity | storage and shelter plateaus come early or late |
| Hazards | flood plains favour raised structures; fire-prone forest favours subsurface or stone |
| Inherited ruins/knowledge | skips early advances if relics are readable (species-dependent) |
| Culture drift | keyed per-civilization "style" and tendencies (the stored `plan` analogue) |
| Neighbours/predators | defense plateaus, nesting height, secrecy |

Implementation: advances have *alternative prerequisite sets*; plateaus have environment predicates; the **architecture DNA** (see `SPECIES_ARCHITECTURE_SYSTEM.md`) carries culture and history into form.
Verification: two civilizations of the same species in different seeds/environments must differ in plateau order or timing *and* in settlement fingerprint (reuse `planFingerprint`/`jaccard` idea).

## 6. Illustrative examples (not templates; names are placeholders)

### A. Aerial canopy species — "skyfolk" (fictional avian-like; flight, small grasping feet/beak, diurnal, colonial)
| Plateau | Visible form | Key advances |
|---|---|---|
| Roost-flock | perches in tall trees, woven nest clusters, no ground paths | nest weaving, foraging calls |
| Nest-colony | clustered woven nests on shared branch platforms; aerial food runs | cooperative weaving, food caching |
| Aerie town | tiered platforms on cliff/tree stems, glide ramps, fibre cables | lashing, beam platforms, flight lanes |
| Lattice city | multi-tower lattice of poles and tension fibre, vertical markets, signal beacons | fibre rope, lever hoists, glass/ceramic lamps |
| Sky network | linked towers over a region, wind-powered machinery | wind mills, metal tensioners |
Not on this path: roads, wheels, ground districts. Collapse hazard: storms, tree loss (ecological overshoot).

### B. Burrowing species — "deepkin" (fictional mammalian-like; digging forelimbs, nocturnal/crepuscular, social colonies)
| Plateau | Visible form | Key advances |
|---|---|---|
| Warren | surface burrow mouths, spoil mounds | digging, larders |
| Gallery system | chambers on levels, ventilation shafts, tunnels | shoring, ventilation |
| Deep city | multi-level excavation, stone-lined halls, surface "market glades" | masonry, water lifts, heat sinks |
| Undermine metropolis | deep transport tunnels, ore works, surface vents | tracked haulers, smelting |
Surface looks sparse; the cutaway/cross-section view matters (see architecture doc §8). Collapse hazard: flooding, cave-ins, ventilation failure.

### C. Shallow-water / coastal aquatic species — "tideform" (fictional amphibian/cephalopod-like; swim, soft manipulators)
| Plateau | Visible form | Key advances |
|---|---|---|
| Reef-colony | shell and coral clusters on shoals | shell mortar, trap-keeping |
| Lagoon settlement | stilted and submerged domes, kelp farms | kelp farming, buoyant caches |
| Tidal harbour | breakwaters, channels, current-driven mills | stone-free breakwater (coral cement), currents |
| (branch) Deep-sea habitat | pressure domes | pressure materials |
Not on this path: fire; transport is swimming lanes and currents. A second branch (amphibious) may add shore structures.

These three differ in number of plateaus, branching, materials, structure geometry, transport and hazards, and none follows a human order.

## 7. UI implications [PROPOSED]

The HUD shows the civilization's name, a species-appropriate plateau name and the World Year; no seven-segment era track, no resource bars. A chronicle (opt-in panel) lists plateau transitions and major events.
Developer showcase (`?plateau=…`) lets the team inspect each plateau of a species without waiting (hidden, never in the observer UI).

## 8. Open questions [UNKNOWN]

- How many axes and which plateau predicates are *enough* for the slice (start with 4 plateaus for one non-human species + the human 7 as a regression profile).
- Whether a plateau graph is authored per species family or composed from advance modules automatically (start authored, factor out later).
