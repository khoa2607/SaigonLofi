# Species civilization model [PROPOSED]

Everything here is **design**; nothing is implemented. It is a framework that lets one civilization core serve fundamentally different species, with the legacy human M1–M4 behaviour as one *profile* of it.

## 1. Layers

```
Species biology  ──(what the body can do)──────────────┐
Intelligence & social capability ──(what minds can do)─┼─► Capability set ──► Civilization core ──► Structures, economy, progression
Environment & history (terrain, climate, ecology, ruins)┘
```

The civilization core never asks "which species is this?". It asks about **capabilities and needs** (§2–§4). A species is a *definition*; a civilization is a *record* that
instantiates it in a place.

## 2. Species biology [PROPOSED]

A species definition (`SpeciesDef`, plain data) holds:

| Group | Fields (examples) | Drives |
|---|---|---|
| Identity & lineage | id, name seed, lineage id, parent species, divergence time | History, succession, naming |
| Anatomy | body mass, size class, symmetry, limb plan (digits, manipulators: hand/beak/mandible/trunk/tentacle/none), strength, reach, load capacity, fine-motor precision | Tool use, construction method, door/passage size, tool types |
| Locomotion | media + speeds: walk, climb, fly, swim, burrow, glide; endurance; terrain slopes tolerated; carrying penalty per medium | Settlement geometry, paths, transport, logistics cost |
| Senses | vision (range, colour, night), hearing, smell, touch/vibration, electro/other; active period (diel, crepuscular, nocturnal, seasonal) | Schedules, lighting needs, signalling, security |
| Feeding | diet vector over resource kinds; foraging mode (graze, hunt, filter, farm-capable, scavenge, store); daily/seasonal intake; fasting tolerance | Food economy, land use |
| Physiology | thermal range (ecto/endotherm, needs for heat/cool/humidity), water dependence, oxygen medium, sleep/dormancy (hibernation, aestivation) | Shelter requirements, seasonal behaviour |
| Reproduction | brood type (clutch, litter, colony brood, spawn, metamorphosis), maturation time, lifespan, brood-care effort | Population dynamics, social units, schools/nurseries |
| Adaptation | habitat affinity vector (reuses E1 `HAB`), tolerance ranges | Settlement siting |

The legacy human is the profile {bipedal, two manipulators with fine precision, diurnal, endotherm, omnivore with farming, ground walking, lifespan ≈ decades}.
(All anatomy numbers are **[ASSUMPTION]** until tuned by tests; they are relative scales, not realistic physiology.)

## 3. Intelligence and social capability [PROPOSED]

No single "intelligence number" and no single threshold. A **capability vector** with independent dimensions, each a 0–1 level that grows through lived conditions and stage advances:

| Capability | Meaning | Gates (examples) |
|---|---|---|
| Cognition & planning horizon | how far ahead planning works (days / seasons / years / generations) | storage, seasonal migration, long projects, infrastructure |
| Memory & knowledge retention | how much survives death (individual, oral, marked, recorded) | technology accumulation rate, loss during collapse |
| Social learning | imitation, teaching, apprenticeship, record | spread of techniques; stage advance speed |
| Communication | channel (visual, acoustic, chemical, tactile, electric), range, symbolic capacity | coordination scale, trade, culture, laws |
| Cooperation scale | pair → band → colony → federation; division of labour | project size (`BUILDERS` analogue), specialization, districts |
| Tool use & construction | from object use → tool making → composite machines → infrastructure | which structures and materials are possible |
| Problem solving | solving novel obstacles | invention rate (replaces `civ.drive`) |
| Culture | shared practices that alter behaviour and visible form | architecture style variance, rituals, art |

**Emergence is grounded:** intelligence and sociality are properties of the *lineage*, evolved or authored (see roadmap). Civilization begins when a lineage reaches minimum values on a **conjunction** of capabilities
(e.g. cooperation + tool use + knowledge retention + durable shelter need) *and* the environment supplies the means; there is no single score and no timer.
Rare/unknown: the exact conjunction rules — **[UNKNOWN]**, to be tuned in the slice with deterministic tests.

## 4. Civilization [PROPOSED]

A civilization record (`Civ`) generalizes M1–M4's `S.civ` + `S` fields:

| Concern | Generalization of M1–M4 | Species effect |
|---|---|---|
| **Population** | `pop` scalar → a small set of *cohorts* (life stages, castes/roles as species define); keeps scalar totals for performance | Life history, brood/larva/elder roles; colony with queen; seasonal clustering |
| **Social units** | `dwelling cap` → *social unit* (pair, nest, burrow family, brood chamber, school, colony chamber) with a species-defined size | What "housing" means |
| **Settlement** | planner zones → **functional areas** (shelter, store, work, food, gathering, craft, transit, defense, care, ritual) placed by species placement rules in the 3-D habitat volume | Morphology (surface, canopy, subsurface, floating, submerged, cliff) |
| **Housing / public / cultural spaces** | `house/market/temple/park` → *structure functions* realized by species generators | Different shapes, entries, volumes |
| **Resources** | `food wood stone` → open resource kinds (`food`, `fibre`, `timber`, `stone`, `clay`, `resin`, `silk`, `fuel`, `water`, `metal`, `ice`, `nutrient`, `knowledge`…) declared by the world's ecology and the species' diets and materials | Materials, production chains |
| **Production & economy** | factories by era → **production recipes** (inputs → outputs, labour, tool requirement, structure requirement) unlocked by advances | Different chains |
| **Storage** | `storage` → species storage behaviours (granary, cache, honey store, burrow larder, buoyancy cache) | Seasonal resilience |
| **Technology** | scalar `K` → set of *advances* with prerequisite capabilities, resources and practices (`SPECIES_PROGRESSION_FRAMEWORK.md`) | Different paths |
| **Infrastructure & transport** | roads/rail/air → **path networks per medium** (walk, climb, flight lanes, swim channels, tunnels, rope/silk bridges) with capacity and cost by locomotion | Different logistics |
| **Social organization & culture** | `stability` scalar → a few measured variables (cohesion, surplus, security, legitimacy, knowledge retention) with species-specific coupling | Cause of decline and collapse |

## 5. Species-differences must change *mechanics*, not skins [PROPOSED rules]

For any new species, at least these must differ in simulation, not just art:

1. Which structure functions exist and what they need (e.g. a brood chamber requires humidity range X; a perch roost requires clearance from ground predators).
2. Construction method and **labour model** (who can lift/place/dig/spin, how many individuals per project, how fast).
3. Movement cost model between functional areas (settlement shape is optimized against it).
4. Energy/food and heat budgets (an ectotherm needs sun exposure not fuel).
5. Knowledge transmission mode (affects retention and collapse behaviour).
6. Hazard exposure (e.g. fire, flood, predators, aerial threats differ with medium).

## 6. Civilizations over time (succession) [PROPOSED]

- **One dominant intelligent civilization at a time** in the world record; wildlife continues.
- **Collapse, species extinction, civilization succession are three separate event types.**
  - *Collapse*: civilization loses coherence (famine, disaster, war-like conflict, knowledge loss, ecological overshoot, infrastructure failure); the species may persist as scattered, low-capability populations.
  - *Extinction*: the species' population reaches zero (E1 already has extinction handling).
  - *Succession*: a new civilization begins when a lineage (possibly a descendant or unrelated species, or a recovered remnant) satisfies the emergence conjunction and the niche is free. No fixed timer.
- A new civilization begins in an early stage comparable to M1's initial camp, but with its own species behaviour and architecture.
- **Inheritance persists:** terrain modification memory (`mined`, `tunnel`, `height0`, `roadGen`, `ruin*`), ecological consequences (depleted forest, extinct species), and *discoverable remains* that a later species may or may not be able to read or use depending on its senses and capabilities (a species that cannot see old writing cannot read it; a burrower may reuse old tunnels).
- The first civilization of a world is an authored/seeded **founder species**; later ones come from the lineage model (roadmap C5–C6).

## 7. Determinism and persistence [PROPOSED]

- A `SpeciesDef` and `Civ` are plain serializable data; generation from `(worldSeed, speciesId, civIndex)` uses keyed RNG streams (`species`, `behavior`, new `civilization`, `architecture`).
- The civilization core is DOM-free and testable in Node.
- Saves are sectioned (world / ecology / species registry / civilizations / history); see `TARGET_TECHNICAL_ARCHITECTURE.md` §9.
