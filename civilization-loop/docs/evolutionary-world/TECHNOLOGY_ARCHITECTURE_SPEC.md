# Technology, architecture and infrastructure specification

Tags: **[LOCKED]** owner decision · **[PROPOSED]** recommendation · **[OPEN]** see `OPEN_DECISIONS.md`. Nothing here is implemented.

## 0. What exists today (audit)

Technology is one scalar `K` plus seven era thresholds (`eras.js`: `K_NEED`, `POP_NEED`, `FARM_MUL`, `TRADE`, `IMPORT`, `BUILDERS` ...). Architecture is
`art-bld.js`: 64+ hand-written designs `D['type/era']` (557 lines), one family per building type per era, chosen by `designFor(type, era)`;
infrastructure is `road`, `rail`, `hwy`, `apt`, `dock`, `bridge` arrays with era-indexed sprites. The sprite engine `gfx.js` (z-buffered boxes, height
fields, cylinders, emissive frames, cuts for construction, jagged cuts for ruins, wear and vines) is **excellent and species-neutral**: it is the part to keep.
The design here removes the era ladder from both layers (**[LOCKED] L1**).

## 1. Technology as independent capabilities [LOCKED]

Each civilization has a **capability vector** `T` of independent axes, each a continuous value with its own discovered-item list; there is no order and
no total:

| Axis | Examples of what it unlocks (illustrative, not a ladder) |
|---|---|
| Construction | spans, heights, load paths, joinery, shells, tunnelling, floating, grown structures |
| Materials | which of: earth, clay, stone, timber, fibre, bone/chitin, resin, silk/secretion, ceramic, glass, metal, composite, living material |
| Energy | muscle, fire, water/wind mills, stored heat, chemical, electric, bio-luminescent or metabolic energy |
| Tools | manipulation extensions: levers, cutting edges, presses, precision tools, machines |
| Communication | signals, marks, records, relay, networks; information density |
| Mobility / transport | what moves goods and bodies: paths, ramps, bridges, canals, rafts, flyways, rails or none, vehicles, powered flight |
| Environmental engineering | irrigation, drainage, terracing, dams, reservoirs, coastal works, climate buffering |
| Biological engineering | cultivation and husbandry equivalents, symbiont gardens, selective breeding, medicine, grown structures |
| Computation / automation | counting, mechanical devices, programmable control, autonomous helpers |
| **Species-specific axes** | defined by the body plan: acoustic engineering (echolocators), silk engineering, chemical signalling infrastructure, thermal engineering (ectotherms), light engineering, etc. |

**Discovery works on an affordance graph**, not a tech tree: resources -> processes -> products. A *process* needs a **resource set**, an **energy
source**, a **manipulation capability** and **knowledge items**; a civilization discovers a process by *exploring* what its environment and body allow,
at a rate that depends on population, cooperation, culture fidelity and available surplus. Examples: kiln-fired ceramics need clay, a combustible fuel,
a controllable heat source and a manipulator able to shape; a silk-using species needs silk glands plus a drawing method and discovers rope bridges;
an aquatic species with no fire may reach advanced chemistry through secretions and never smelt metal. A world with no ore deposits near
the civilization never gets metal there, so the capability vector depends on the actual land. **There is no mandatory cyberpunk (or any) destination.**
Advanced states may exist (automation, biological engineering, synchronised light displays) and are reached by their own prerequisites.

Capability changes feed: building capacity (max span and height, durability), settlement scale, food production, mobility range, communication reach,
and the visual vocabulary of the Architecture engine.

## 2. Architectural DNA [LOCKED: genuinely different architecture]

**Architecture emerges from** `Species Biology + Environment + Resources + Technology + Culture + Civilization History`. Each civilization holds
an **Architectural DNA** `A` (plus a stored seed), a structured vector from which the generator builds every structure:

| Gene group | Content |
|---|---|
| Spatial morphology | the layout generator id and its parameters (Civilization spec §7): lattice, radial, dendritic, clustered, linear, stacked, tunnel network, floating; growth rules (infill, budding, spiralling) |
| Geometry vocabulary | base cell shape (rect, hex, round, spiral, tubular, lens, polyhedral), roof/top form (dome, spire, terrace, awning, canopy, none), symmetry (bilateral, radial, fractal, organic-irregular), aspect ratios, curvature, openings shaped by the species' bodies and senses |
| Structural system | compression (masonry, arches), tension (rope, membrane, tensegrity), frame, shell, excavation, grown/secreted, floating, stacked modular cells |
| Material palette | chosen from locally available resources and technology: each material has density, strength, workability, colour, weathering, how it decays |
| Verticality & scale | unit length from body size (doors, steps, perches scale to the species); height ceiling from construction capability and the structural system |
| Colour & surface | palette from vision (a species with ultraviolet or limited colour vision biases colours), culture motifs, material colours, weathering |
| Lighting | fire, bioluminescence, reflected light, electric; light colour from visual sensitivity and cultural taste |
| Cultural identity | ornament grammar, landmark archetypes (a gathering mound, a beacon, a stacked tower, a shrine), meaning of orientation (toward a river, the sun, the sea) |
| Infrastructure kit | the set of path and service forms: roads or perches or tunnels or canals or silk lines, bridges, storage, water systems |
| Environmental adaptation | insulation, ventilation, flood response (stilts, mounds, floating), fire safety, shade |

**Why two civilizations of one species differ radically.** `A` is derived from many inputs that differ between civilizations of the same species: the
**local resources and climate** (a river-delta clay civilization vs a forest-edge timber one), **technology vector** (a civilization with tension-structure
knowledge builds hanging villages), **culture seed** (motifs, orientation, symmetry preference drawn from the civilization's keyed stream and shaped by early
cultural items), **history** (inherited ruins push reuse, or rejection, of certain forms; trauma such as floods biases to stilts/mounds), and
**founding circumstances**. Two bird civilizations might build canopy lattices of woven fibre in one world and basalt perch-towers on a cliff in another.
Variation is structural (different generators, structural systems, geometry, materials, layouts), **not** palette swaps or moved templates; the M4 test
approach (layout fingerprints and similarity thresholds over many generations) extends to buildings: silhouette and plan fingerprints must differ.

## 3. Biological plausibility [LOCKED]

The generator consults the body plan and rejects incompatible solutions; compatible ones appear because they are the cheapest fit:

| Capability | Typical results (examples, not templates) |
|---|---|
| Fliers | elevated landing structures, cliff and tower dwellings, thermal-shaft towers, open-sided platforms, flyway markers |
| Climbers/arboreal | vertical pathways, branch lattices, trunk-wrapped dwellings, rope and silk bridges, canopy terraces |
| Burrowers | tunnel networks, chambers with ventilation, underground gardens, surface mounds, collapse-resistant arches, sealed entrances |
| Aquatic | submerged domes, reef-like walls, kelp pens, floating platforms, tidal weirs, sound/vibration beacons |
| Multi-limbed / specialised manipulators | modular prefabrication with several simultaneous tasks, woven or secreted construction, fine-detail structures, tool arrays |
| Large/slow | few, massive, long-lived structures, wide gentle paths, earthworks |
| Small/fast | dense small cells, mass construction, short-lived renewable structures |
| Nocturnal or low-light | structures lit for a species' sensitivity, soft colours, acoustic design |

Apertures, steps, ramps, handholds and spacing derive from locomotion and body size; this is **also what the agent layer uses** to route
individuals (a ladder is a path for a climber, a wall for a walker). Construction method is body-dependent: shaping clay with limbs, weaving with a
beak, secreting a shell, piling by group effort, grafting growth. Construction *animation* (workers, scaffolds) reflects the method (M1's cut-based
construction is kept: the building's sprite is revealed by a height cut, with method-specific scaffolds).

## 4. Rendering architecture, assets and reuse [PROPOSED]

- Keep `gfx.js` (z-buffer boxes, height fields, cylinders, emissive layer, cuts, jag, weather) and add **primitives** needed by non-rectilinear forms:
  prisms (hex), spheres/domes (exists as `ROOF.dome`), tubes and torus segments, bent ribbons (bridges, silk lines), lattices, shells (height field over curved
  footprints), extruded profiles, and cutaway/underground and underwater views (see Observer spec for camera layers).
- Replace `D['type/era']` by **generators** `build(function, A, siteContext, seed) -> sprite` with a cache keyed by the genome hash (structures
  with the same DNA, function and size reuse sprites; hundreds of unrelated static sprites are avoided as R-34 already requires).
- The existing 64 hand-built designs are **kept as a legacy style family** ("Human-analog masonry/steel/glass") selectable by a DNA whose genes land
  near them; they are used in legacy-world viewing and as reference quality, not as a ladder.
- Cyberpunk's neon/hologram/aerial-traffic spectacle (`holo.js`, emissive effects, flying vehicles, laser shows) is **kept as optional cultural expression**
  (light engineering and communication axes) that any sufficiently advanced civilization may develop in its own style; it is no longer a stage.
- Visual consistency rules (isometric camera, pixel density, cocoa ink outline, warm grade, light from upper left) stay constant; variety comes from
  geometry and materials, as the art direction already demands.

## 5. Infrastructure lifecycle [LOCKED]

**Structure record** (every building, path, bridge, tunnel, store, wall, channel):

```
Structure { id, kind(function), builderCivId, ownerCivId?, builderSpeciesId, footprint, geometry(from DNA + seed), materials[], condition 0..1,
            builtYear, age, maintenanceDebt, purpose, mobilityMask (which locomotion modes can use it), historicalValue,
            status, statusSince, parentRuinOf? }
status: planned | building | active | maintained | neglected | abandoned | overgrown | collapsed | dismantled | buried | ruin | reused
```

- **Ownership and purpose**: owned by a civilization (or unowned after collapse); purpose is a function kind (dwelling, store, nursery, work, path, bridge,
  gathering, defence, monument).
- **Condition and maintenance**: condition decays by `material_durability x climate x biotic factors (roots, termites, salt)`; a maintenance budget keeps
  important structures up (the existing `maintain()` logic generalises); unmaintained structures cross thresholds to *neglected* then *abandoned*.
- **Overgrowth and burial**: vegetation (succession) and sediment (floods, dunes, silt) cover abandoned structures progressively; some become **buried** (terrain
  memory marks them as unseen but present; erosion or digging can reveal them).
- **Collapse**: from condition and load/shock (floods, fire, storms, earthquakes are not simulated); leaves a ruin whose volume and material depend on the structure.
- **Dismantling and salvage**: a civilization may take materials from ruins when its needs and capability justify it (the existing salvage logic).
- **Reuse**: a later civilization can adopt a structure if (a) its **mobilityMask** matches the new species' locomotion, (b) its function is *understood*
  (knowledge match) or it works as generic shelter/path regardless of understanding, (c) the cost of repair is below building new. Otherwise it is ignored,
  used as habitat, quarried, or left as a landmark. A new species may use a tunnel as a den without knowing it was a railway.
- **Preservation**: monuments and heritage structures are maintained by culture for symbolic value even when functionally useless (the M2 heritage idea).
- **Historical value**: a structure accumulates a value for the encyclopedia and the observer's history layer (age, builder, events witnessed).
- **Species compatibility**: infrastructure is generated from mobility and capability; there are no universal roads.
- **Ecological coupling**: structures are habitat modifiers (dens, nests, bat roosts, fish nurseries in weirs); the Ecosystem engine reads them.
- **Persistence**: structures are state; terrain-level scars (mined levels, tunnel mouths, quarry pits, dams, canals) are copied to the **terrain memory**
  (History spec §5) so they survive the loss of the structure record.

## 6. Determinism and tests

Keyed streams per `(civ, structure/plan id, purpose)`; generators are pure functions of `(DNA, seed, site)`; tests: (1) generated architectures for 20
civilizations of one species have pairwise silhouette and plan fingerprints below similarity thresholds; (2) a flier civilization never produces
ground-only access without a flyway; (3) a burrower civilization has underground volume exceeding surface volume; (4) structure status machine transitions
and persistence; (5) reuse only when compatible; (6) the same save reproduces the same buildings after refresh; (7) the technology vector depends on
available resources (a world without ore never has metal); (8) no code path references an era index.
