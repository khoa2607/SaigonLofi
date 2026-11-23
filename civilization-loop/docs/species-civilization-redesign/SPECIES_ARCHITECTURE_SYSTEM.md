# Species architecture and settlement system [PROPOSED]

Highest-priority design area. The existing generator (`art-bld.js`: 64 hand-authored `D['type/era']` designs, `buildings.js`: 17 human types, `plan.js`: human zoning) is a quality reference, not a base to re-skin.

## 1. Separation of concerns

A built thing is described by **seven independent layers**. Species, environment, technology, culture and history act on different layers; mixing them is what produces "human buildings in a costume".

| Layer | Question | Decided by | Example outputs |
|---|---|---|---|
| **Function** | What is it *for*? | Needs of the species + stage | `shelter`, `brood`, `store`, `work(craft)`, `food-prep`, `gather`, `ritual`, `care`, `defense`, `transit-node`, `water`, `waste/spoil` |
| **Geometry** | What volume and topology? (rooms, chambers, shafts, platforms, towers, floats, domes, passages) | Anatomy (size, reach, turning radius, head clearance), locomotion, senses, social unit size | A burrow with ventilation shaft; a ring perch; a spiral ramp; a submerged dome with an air lock |
| **Structural system** | How does it carry loads and resist hazards? | Materials + technology + hazards (flood, wind, cave-in, fire) | Excavated + shored; woven tension network; stacked shell masonry; frame + membrane |
| **Construction method** | How is it built? (who does which operation, in what order, how long) | Manipulation capability, group size, tools | Dig-and-spoil; weave-and-lash; deposit-and-cement; carry-and-stack; secrete |
| **Material** | What is it made of? | Local resources (ecology guild potentials, terrain), recipes unlocked | Clay, stone, timber, fibre, resin, shell, silt, ice, metal |
| **Visual identity** | How does it look? | Culture DNA + species palette/pattern + materials + wear + age | Colours, ornament, markings, lights/emissives |
| **Settlement placement** | Where, relative to what? | Habitat, resources, hazards, paths, defence, existing ruins, plan DNA | Cliff face, canopy ring, riverbank mound, shoal |

A building is a **record** `{function, geometry params, structure, method, material, identity, site, owner civ, built-at, condition}`; rendering reads the record; the simulation uses function, capacity and condition; ruins keep geometry + material.

## 2. How biology shapes the layers

| Biological factor | Effect on architecture (examples) |
|---|---|
| Body size/shape | Passage width/height, room volume per individual, door/entrance geometry, stair vs ramp vs perch |
| Manipulation (hand, beak, mandible, trunk, tentacle, none/secretion) | Possible construction operations: weave, stack, dig, mould, glue, lash, cut, carry; precision limits ornament and joinery |
| Locomotion | Vertical vs horizontal organization; paths per medium; whether ground exists as a movement surface at all |
| Senses | Lighting needs (nocturnal ones need little light; visual ones use lamps/colour), orientation marks (scent trails, vibration, sound channels, light beacons) |
| Physiology (thermal, humidity, oxygen medium) | Insulation, thermal mass, ventilation, water access; sun-exposure terraces for ectotherms |
| Reproduction | Brood chambers, nurseries, hatcheries, schools; scale of "household" |
| Social structure | Public vs private balance, hierarchy in layout, size of gathering volumes |
| Diet | Food processing and storage structures (granary, larder, cache, farm analogues, fisheries) |
| Activity period | Shading, lighting, security |

## 3. Technology, culture, history

- **Technology** changes the *structural system, method and materials* available (a new advance unlocks e.g. shoring, lashing, cement, arches, lifts) and so the achievable geometry (taller towers, deeper levels, larger spans).
- **Culture** is a keyed DNA that changes *identity and layout conventions* (symmetry, ornament, preferred forms), constant within a civilization, drifting slowly.
- **History** leaves **remains** (ruins, tunnels, foundations) that later civilizations may reuse, misread or avoid depending on their senses and capabilities; the stored plan and site memory (`ruin*`, `mined`, `tunnel`, `roadGen`) already model this for humans.

## 4. Architectural DNA

A deterministic parameter set per **civilization** (stored in the civilization record like legacy `S.civ.plan`, never regenerated on load):

```
ArchDNA = f( speciesDef, environment summary, resource profile, unlocked advances, culture seed, inherited remains )
  grammar:    which structure grammars apply (burrow, platform-lattice, dome-cluster, mound, stilt, float, ...)
  proportions: scale factors derived from body (volume per individual, passage metrics)
  structure:  allowed spans/heights/depths by material & advance
  layout:     placement rules (cluster / ring / stack / tree / strand), connectivity pattern
  identity:   palette, pattern, ornament density, symmetry, light style
  variance:   per-building keyed variation range
```
Generation is deterministic: `keyed(worldSeed, STREAM.architecture, civIndex, buildingId, purpose)`.
**Two civilizations of the same species differ** because `environment`, `resources`, `advances`, `culture seed` and `inherited remains` differ (verification: fingerprint distance, as `plan.js planFingerprint/jaccard` already does for city plans).

## 5. Generators, not catalogues

- **Structure grammars** are small authored programs (data + shape functions) that turn `{function, DNA, material, site}` into a **volumetric model** compatible with the sprite engine `gfx.js` (boxes, height fields, cylinders, emissive layer, construction cut, ruin jag, wear/vines — all species-neutral).
- A grammar family exists per *structural paradigm*, not per species: `excavation`, `platform-lattice`, `woven-shell`, `mound/mud`, `stacked-masonry`, `dome/membrane`, `float/raft`, `submerged-shell`, `frame-and-panel`, `cavity-in-trunk/cliff`.
  A species selects and combines paradigms by capability, so new species reuse paradigms in new combinations.
- Legacy human architecture (`art-bld.js`) is wrapped as the **Human style family** for the Human profile only and is not extended.

## 6. Settlement morphology

Plan generation becomes **volumetric** and capability-aware (generalizing `plan.js`):

1. Determine habitable *media* at the site (ground surface, canopy volume above trees, underground column below, shoals/water column, cliff face) from terrain + ecology potentials.
2. Choose a **morphology** from the species+environment (e.g. `canopy-ring`, `cliff-terraces`, `warren-levels`, `reef-cluster`, `mound-colony`, `riverbank-strand`) — the old `grid/organic/river/port/industrial/vertical` list is the *human* subset.
3. Place **functional areas** (not zoned lots) by minimizing movement cost over the species' locomotion graph and satisfying adjacency rules (e.g. brood near store, work near resource).
4. Generate the **path network** per medium (`ECONOMY_AND_INFRASTRUCTURE.md` §4).
5. Plans are stored per civilization (`planParams`-like) and grow with progression; later plateaus transform morphology (e.g. warren → gallery levels).

Not every species places buildings on a 2×2 ground lot. The occupation model (§7) must therefore allow tiles with **multiple layers**.

## 7. Occupation model: more than a ground grid [PROPOSED]

Legacy: one building id per tile `W.bld[t]` on grass only. Proposed: a **layered occupancy** per tile and per vertical band:

| Layer | Used by | Notes |
|---|---|---|
| `surface` | ground builders | legacy `bld`, `road`, `rail`, `farmed` arrays stay as is |
| `sub` (underground levels 1..k) | excavators | sparse data (only where excavated); rendered via cutaway/overlay; entrances on the surface |
| `canopy/air` (height bands) | flyers/climbers | structures attached to trees/cliffs/poles; supports declared |
| `water` (surface / mid / bed) | aquatic | uses `sea`, `waterDist`; depth classes |
Legacy arrays remain authoritative for the legacy engine; the new core adds layers without touching them. **Risk:** rendering depth order with sub/canopy layers (see §8).

## 8. Rendering consequences

- Isometric stays. Surface and canopy structures use the existing depth-ordered tile pipeline (the renderer already sorts by diagonal and draws tall sprites).
- **Subsurface** needs an *observer-friendly* view: structures appear as surface entrances/mounds/vents by default plus a **cutaway lens** (toggle or hover region) that fades the ground and shows levels. This is the largest rendering unknown for burrowers — **[UNKNOWN]**, to be solved in the slice or deferred by choosing a surface/canopy species first (see roadmap).
- **Underwater**: tint + depth fade over shoals; structures drawn under a translucent water layer.
- Construction/destruction remain animated using the existing `cut` slicing and scaffold approach, applied by the generator's *construction order* (digging reveals depth; weaving adds strands), not just height cuts.

## 9. Species body sprites (creatures that live in the settlement)

- Generalize `evo/art.js` `creatureSprite(sp, pose, frame)` (families quad/bird/fish/insect/frog/crab) into a **body-plan sprite generator** parameterized by anatomy fields, plus *work poses* (carry, build, dig, weave, trade, rest, care) and species-appropriate gear/markings from culture.
- Representative crowd uses species schedules (diel pattern from senses/physiology) and activity sets derived from functions present (not the human 24-activity list).

## 10. Quality bar and verification

- Every new paradigm ships with **gallery sheets** (extend `tools/gallery.html`) showing construction stages, ruins, and variants, and a deterministic test that the output differs across DNA.
- A "species swap test": render the *same* settlement plan structure functions with two species; geometry/material/layout must differ in measurable ways (footprint distribution, vertical profile, path network topology), not only colours.
- No external art generation (PixelLab prohibited by project rules); all art stays procedural.

## 11. What is deliberately deferred

Pre-built catalogues for many species, interior simulation, per-individual building behaviour, physics-accurate structural engineering. The system only needs *plausible, measurable* differences driven by capabilities.
