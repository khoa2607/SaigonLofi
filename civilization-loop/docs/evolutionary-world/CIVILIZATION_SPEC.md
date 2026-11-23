# Civilization specification

> **Partly superseded (2026-11-22):** civilization emergence after biological evolution (§3) is replaced by the milestone order SC-14 and the species civilization design in `docs/species-civilization-redesign/`. Kept as history.

Tags: **[LOCKED]** owner decision · **[PROPOSED]** recommendation · **[OPEN]** see `OPEN_DECISIONS.md`. Nothing here is implemented.

## 0. What exists today (audit) and what it assumes

M1-M4 simulate one civilization in `sim.js` (875 lines, about 230 references to `era`, 122 to `pop`, 22 to the cave): one scalar population,
resources `food/wood/stone`, one knowledge scalar `K`, `unlocked` flags (farming, storage, workshop, well), a building catalogue of human types
(`BT`: shelter, house, farm, storage, well, workshop, market, academy, temple, apartment, factory, station, office, tower, landmark, park, port), a
4x4-block street lattice (`plan.js`) with human districts, roads/rails/highway/airport infrastructure, settlement at the cave, seven eras with
conditions, strain and collapse, newcomers arriving at the cave. These **human-centric assumptions** (full list in `LEGACY_MIGRATION_PLAN` §2) are
replaced below. Reusable: the monthly tick, project/stall/waiting construction logic, decay and ruin memory, the activity ledger, deterministic
plan parameters stored in the state (M4 D-031), save/restore.

## 1. The civilization as a record [PROPOSED]

```
Civilization {
  id, generation (world-wide counter), speciesId, foundingYear, status: forming | flourishing | declining | collapsed | dissolved,
  organization O (0..1), population (derived from species cells it controls), culture items, technology capability vector, social structure,
  settlements[], territory (cells), resources ledger, architectural DNA, plan parameters (stored), history (events), endYear?, endCause?
}
```

World Year, Civilization Generation, Species identity, Civilization identity and Biological lineage are **independent** (History spec §1).

## 2. One dominant species [LOCKED]

At most one civilization is `forming`/`flourishing`/`declining` at a time. Other species stay wildlife (they may have proto-culture). The data model
keeps `civilizations[]` and `speciesId` per civilization, so multiple concurrent societies are structurally possible later without implementing
them now.

## 3. Formation [PROPOSED]

1. **Proto-culture** (Species spec §5): behaviours and a repertoire of items; wandering.
2. **Settlement selection.** The species' **habitat dimension** decides where it can live, scored over habitat cells and tiles:
   - *surface walkers*: gentle slope, water within reach, forage, shelter material, defensibility;
   - *arboreal/canopy*: large trees, branch connectivity, fruit availability;
   - *burrowers*: soft soil with drainage above the water table, root-free depth;
   - *aquatic*: sheltered shallows, rivers, shoals, reef-like structure, salinity range;
   - *fliers*: cliffs, tall trees, towers, thermals.
   A site must also offer a **persistent resource** (sedentism pressure), shelter material and safety from predators and floods. The existing cave
   becomes one candidate among many; the assumption "everyone starts at the cave" is deleted.
3. **Foundation.** A group of adequate size (set by cooperation capacity) occupies the best site; the first structures are species-appropriate
   (a nest cluster, a burrow entrance, a lodge, a platform) produced by the Architecture engine.
4. **Growth.** Population grows within resource limits; new settlement sites are founded when an existing one nears its limit (**budding**) or when
   conditions elsewhere are better (**migration**).

## 4. Society: population, resources, organization [PROPOSED]

- **Population** is the species' population in the cells its settlements control plus dependants; it is part of the ecosystem's population state, not a
  separate scalar, so civilization and wildlife compete and interact through the same model (a civilised species also eats, is preyed on, suffers
  disease and is affected by drought).
- **Resource management.** Generalise `food/wood/stone` to **flows by kind**: energy (food), structural materials (stone, wood, fibre, clay, resin,
  bone/chitin, metal, ceramic), water, shelter capacity, medicine/biological resources, information (culture). Each civilization has a *needs profile*
  derived from its biology (a grazer needs forage and water; an aquatic species needs clean shallows) and a *production repertoire* from its technology.
- **Organization `O`** (Species spec §6) is also the civilization's internal coherence: it rises with surplus, cooperation institutions, knowledge
  retention and shared infrastructure, and falls with scarcity, disease, overshoot and internal strain.
- **Division of labour and social structure** are small discrete forms chosen by biology and ecology: egalitarian bands, kin groups, queen-centred
  colonies, hierarchies by size, guild-like specialisation, seasonal assemblies. They change how settlements are organised (a colony has brood
  chambers; a herd culture has gathering grounds) and what the observer sees (roles by body type or marking). No human social labels are required.
- **Cultural development** = growth of culture items and institutions (storage rules, shared sites, rituals, aesthetic traditions, signal systems); it
  feeds architecture (motifs) and technology (knowledge).
- **Territorial behaviour and conflict** [PROPOSED, tone-controlled]: territories are marked and contested at low intensity (displays, relocation,
  blocked paths). Violent conflict is **not** a mechanic; strain from conflict is a number that can lower `O` and cause relocation. No gore.
- **Exchange** (trade): settlements exchange surplus via the species' mobility mode; long-range exchange needs transport capability; it is optional and
  appears only when surplus and distance justify it.

## 5. Decline, collapse, abandonment, relocation [LOCKED separation from extinction]

Triggers, all causal: resource overshoot (soil, forage, water or material depletion), ecological shock (drought, flood, fire, disease), loss of
knowledge (small population), infrastructure failure, internal strain (population density, inequity, conflict strain), climate phase change. Stages:
**decline** (O falling, settlements shrink or merge), **abandonment** of settlements (individually, in a staggered order: periphery first), **relocation**
(budding or migration if a better site exists), **collapse** (O below the held level), **dissolution** or **de-civilization**. The species population falls
but need not hit zero; the transition is visible (lights and activity fade, paths grow over, stores empty, individuals disperse). Collapse is not a
reset: structures enter the lifecycle in `TECHNOLOGY_ARCHITECTURE_SPEC` §5 and terrain memory persists (History spec §5).

## 6. Non-human civilization forms [LOCKED: support different forms]

The settlement planner (below) supports at least these **forms**, chosen by biology, environment, technology and culture, not by species label:

- *distributed scatter* (many small sites, light paths); *vertical* (towers, stacked terraces, spires, nest-stacks);
- *underground networks* (galleries, chambers, ventilation, farms in the dark); *canopy settlements* (platforms, rope or silk bridges, trunk dwellings);
- *aquatic settlements* (reef-like walls, kelp gardens, tide pools, underwater domes); *organic/grown structures* (hives, mounds, living walls);
- *colony cities* (large brood-and-store complexes); *linear* (along rivers or coasts); *floating* (rafts, mats).

Nothing assumes roads, railways, stations, factories, skyscrapers or districts. When a species walks on legs and carries goods, **paths** appear; when it
flies, **perches, landings and flyways**; when it burrows, **tunnels**; when it swims, **channels and docks**; the generator produces whatever the body
plan implies (Technology spec §3).

## 7. Settlement planner [PROPOSED; evolves M4's plan parameters]

- Plan **parameters** are chosen deterministically from `(world seed, civilization id, species, culture, terrain, history)` and **stored** in the
  civilization record (the M4 pattern, D-031, is kept: refresh never re-plans).
- A plan is a **graph**: settlement sites (nodes with a role: home, store, nursery, work, gathering, defence, shrine), connections (edges typed by the
  mobility of the species), zones as soft fields, and a **growth order**. Layout **generators** (lattice, radial, dendritic/branching, clustered nodes,
  linear along a feature, stacked layers, tunnel network, floating) are chosen by compatibility score; the old street lattice becomes **one**
  generator among many.
- Districts are no longer fixed names (residential, commercial, industrial) but **functional fields** that appear because the civilization has that
  function (a nursery field for a brooding species, a smoke-curing yard for a fire-using one).
- Inherited remains and terrain modification feed scoring (a tunnel is an asset only if the species can use it).

## 8. Daily life and observable activity [PROPOSED]

The existing representative-agent approach (`life.js`/`people.js`) generalises to **species activity schedules** (diurnal, nocturnal, tidal, seasonal),
activity kinds from the species' tasks (forage, haul, build, tend young, craft, gather, rest, patrol), and routes along species-appropriate
networks. The M4 "no dead time" rules stay: a thriving settlement always shows work; the observable event cadence is kept.

## 9. Interactions civilization <-> ecosystem [LOCKED coupling]

Civilization changes the habitat (clearing, cultivation or husbandry equivalents, mining, channels, structures as new niches, waste, fire use),
competes with and relies on other species, and is changed by them (pests, predators, pollinators, disease, collapsing fisheries). All of it uses the
Ecosystem engine's habitat and population state; there is no parallel "human economy" outside the ecosystem.

## 10. Persistence and determinism

The civilization record, its plan parameters, culture items and technology vector are state; settlement geometry is derived from stored parameters plus
terrain and structure state; keyed random streams only; tests per milestone in `IMPLEMENTATION_ROADMAP.md`.
