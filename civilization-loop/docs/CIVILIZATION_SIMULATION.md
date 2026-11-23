# Civilization Simulation

Design for the *Civilization Simulation* layer (what happens). The Visual Simulation (how it looks) is in `TECHNICAL_ARCHITECTURE.md` and
`ART_DIRECTION.md`. Tags: CONFIRMED / DIRECTION / IDEA / FUTURE / OPEN.

## 1. Lifecycle of a civilization — CONFIRMED (shape), DIRECTION (mechanics)

`Emergence → Growth → Flourishing/Peak → Strain → Decline → Collapse → Aftermath/Ruin → (new) Emergence`

A civilization is a record: id, founding site and time, culture traits, technology profile, population history, settlements, notable
structures, events, ending type, legacy. Many civilizations occur over one persistent world; there is always a **current** one (or a gap
between them).

## 2. Eras — CONFIRMED (framework) / DIRECTION (use)

Prehistoric → Ancient → Medieval/Renaissance → Industrial → Modern → Futuristic/Cyberpunk → Super Civilization → Collapse/Post-Civilization →
Rebirth/New Prehistoric. An "era" is a *label over technology and culture state*, not a switch. A civilization has a **technology profile**
(see §5); the displayed era is derived from it. Skipping, stalling, regressing and branching are legal.

## 3. Alternative evolution — CONFIRMED (concept), FUTURE (breadth)

Branches beyond realistic history: mechanical, biological, digital/AI, organic living cities, cyberpunk megacities, hybrids, agrarian
stagnation. DIRECTION: first cycles are recognisably human; branch likelihood rises with cycle number and with what was inherited.
OPEN: whether branches are authored archetypes with parameters, or emerge from technology-axis weights (preferred idea: weighted axes, see §5).

## 4. Population and resources — DIRECTION

- **Population:** an aggregate (births, deaths, migration, per settlement) plus a **small rendered subset** of visible individuals.
- **Resources (initial set, OPEN):** food, materials (wood/stone/metal…), energy (muscle → fire → fuel → electricity → exotic), knowledge.
- **Environment:** fertility, water, climate, pollution, biodiversity, hazards. Land use changes it; it feeds back on resources and stability.
- **Social stability:** a derived pressure value (scarcity, inequality, crowding, disasters, cultural cohesion) that drives migration, unrest and collapse risk.
- Keep the model small enough to read and tune: a handful of variables per settlement, updated on a coarse tick (e.g. "season" or "year"), with the visual layer interpolating.

## 5. Technology — DIRECTION / OPEN

Technology as **several axes** rather than one ladder, e.g. materials, energy, transport, agriculture, medicine/biology, computation,
construction, social organisation. Era label = function of axis values. Inherited knowledge and artifacts can raise an axis early
(the "robotics much earlier than expected" example). OPEN: axis list, ranges, how discoveries are triggered (research points vs events vs
need-driven).

## 6. Infrastructure and the built world — CONFIRMED (evolution of buildings/roads), DIRECTION (model)

Settlements grow along geography (rivers, fords, harbours, resources). Roads/bridges/rails/power/data corridors are *persistent*
infrastructure that outlast their civilization. Each building has a **logical identity** (house, market, temple, workshop…), a footprint
on the persistent map, a **construction state** and a **condition** (0–1), and a **building DNA** the renderer interprets by era
(`ART_DIRECTION.md` §5). Condition decays without maintenance (maintenance requires population, materials, energy, will).

## 7. Collapse — CONFIRMED (scenarios) / DIRECTION (mechanics)

Collapse is a **process driven by pressures**, never a scripted reset.

| Scenario | Typical drivers | What the viewer sees |
|---|---|---|
| Natural reclamation | Slow disinterest, resource shift, low birth rate, land returns to wild | Gradual abandonment, vegetation, animals |
| Environmental collapse | Pollution, drought, floods, climate shift, soil loss | Dying fields, flooded districts, migration |
| Technological singularity | Autonomous machines/AI take over infrastructure | Humans fade from streets, machines keep running, lights still on |
| Great exodus | Humanity leaves the planet | Launches, emptying districts, silence |
| Slow decline | Shrinking population, failing maintenance | Dark windows, cracked roads, shrinking settlements |

Each civilization has a **vulnerability profile** from its culture and technology (an AI civilisation has singularity risk; a polluting
industrial one has environmental risk). Collapse begins when pressure outruns resilience for long enough; the scenario emerges from which
pressure dominates (OPEN: exact thresholds, hybrid endings allowed — FUTURE).

Phases: **Strain → Cascade → Abandonment → Ruin → Reclamation**. Visual effects follow state: lights turn off, transport stops, roads crack,
buildings lose roofs/windows, vegetation spreads, animals return.

## 8. Rebirth and historical inheritance — CONFIRMED (inheritance), DIRECTION (mechanics)

After a gap, a new civilization emerges (a few survivors, a new migrating group, a re-emerging culture — OPEN) on the persistent world.
It **inherits the world's memory**:

- **Terrain and ecology** as left by the previous one (cleared land, polluted ground, flooded plains, forest regrown).
- **Ruins and foundations** it can build on, quarry, avoid, or revere.
- **Artifacts and caches** (buried cores, dormant robots, sealed vaults, libraries) it may discover.
- **Cultural residue:** myths, place names, taboos (FUTURE).

**Discovery** is rule-driven: when a settlement's reach overlaps a ruin/artifact and its technology and culture satisfy conditions, a
**discovery event** may fire with an **interpretation** chosen by culture/technology (reuse, revere, fear, ignore, excavate, scavenge).
Outcomes feed back into technology axes, architecture and culture. Illustrations (CONFIRMED as illustrations, not as scripts): a biological
city built around an ancient structure; an early robotics boom from an excavated core; a prehistoric tribe treating a robot as a deity.

World memory records (minimum, DIRECTION): building history (built/by whom/when/condition/demolished), notable events, artifacts and their
state, former land use. Enough to support Archaeology and Timeline later without re-simulation.

## 9. Event system — CONFIRMED (time scales), DIRECTION (design)

| Scale | Examples | Source |
|---|---|---|
| Micro (seconds) | NPCs look around, vehicles pass, smoke rises, lights flicker, animals move, small tasks | Visual layer, ambient |
| Routine (tens of seconds–minutes) | Deliveries, construction, markets, transport, NPC interactions | Driven by civilization state (stocks, orders) |
| Unexpected (minutes) | Accidents, discoveries, odd weather, infrastructure failures, cultural events, small chains | Event director with preconditions |
| Long-term (tens of minutes+) | Growth, new buildings, tech, expansion, environmental change, decline, rebirth | Civilization simulation |

Rules (DIRECTION): events have **preconditions, effects and aftermath**; chains are allowed (a flood → bridge fails → supply stops →
construction pauses). Avoid pure randomness: prefer *state-driven* triggers with some randomness for timing. An **event director**
keeps a steady supply of watchable moments without repeating itself (cooldowns, variety tracking). OPEN: event data format and authoring.

## 10. Time model — OPEN

Layered clocks: real seconds → in-world day/night (minutes) → season/year (tens of minutes) → era/cycle (hours of wall time at normal
speed, with a speed control). The user can pause or speed up (CONFIRMED UI). OPEN: default speed, how "history returns later" works when the
page was closed (catch-up simulation vs sampled summary).

## 11. Determinism and inspection — DIRECTION

Seeded randomness and a compact event/history log, so a run can be reproduced and inspected, and so Archaeology/Timeline can be built on the same record.

## 12. As implemented (2026-11-22) — the seven-stage first version

`src/sim.js`, `src/eras.js`, `src/plan.js`; decisions D-012, D-013, D-016, D-017, D-018.

| Next stage | Conditions (held for six months) |
|---|---|
| Early Settlement | farming known; a hamlet (14+ people with fields or houses) |
| Ancient / Medieval | a village (35+ people, 4 houses, a workshop, a store); knowledge 60; stability 0.4 |
| Industrial | a town (80+ people, workshops, wells, stores); 110 people; knowledge 520; fed; stability 0.45 |
| 1980s | 340 people; knowledge 2,400; 2 working factories; a railway (20+ tiles) and a station |
| Modern Metropolis | 1,100 people; knowledge 8,000; 4 office buildings; fed; stability 0.5 |
| Cyberpunk 2088 | 3,600 people; knowledge 22,000; 2 towers and a landmark; stability 0.5 |

A stage is lost after two years below its population floor (or with stability under 0.2 from the industrial era). Knowledge per month
grows with population^0.75, stability, food, workshops, schools, markets and offices, times the civilization's **drive** (0.5-1.6).

- **Economy by era:** field yields rise (tools, irrigation, fertiliser, machines, vertical farms); heating stops burning wood from the
  industrial era; machines cap loggers and quarrymen; factories and freight bring building materials; imports of food are a capacity of
  the transport infrastructure (railway, station, highway, airport, skyport). Builders per project, storage and medicine grow by era.
- **Placement:** fields on the western floodplain (cleared out of the forest when needed); homes, shops, schools, offices on city lots
  scored by district; factories only in the industrial belt; the station on its block; towers and landmarks downtown or on the
  commercial avenues, redeveloping old buildings when no block is free.
- **Renewal:** buildings two eras out of date (one in the centre) are pulled down and rebuilt in the current style; from the 1980s the
  old centre's houses become offices; landmarks are replaced by each era's own (TV tower, sky tower, mega spire); the temple and some old
  houses are kept as heritage.
- **End of a cycle:** strain accumulates from the industrial era (time, pollution, lost forest); crises (crash, pandemic, grid failure,
  unrest) deepen with it; past 0.6 births fall and people leave; the city empties through the eras to abandonment; buildings decay into
  overgrown shells. Newcomers shelter in the ancestral cave, use only buildings they understand, and start with a third of the knowledge
  of the most advanced era they find.
- **Measured** (10 seeds, first civilization): early settlement in years 12-17; medieval 40-72; industrial 85-172; 1980s 126-272;
  modern 192-447; 2088 250-603; decline from 2088 begins 100-190 years later; most worlds see a new people rise again before year 1000,
  often after several failed bands.

## 13. Milestone 3 (2026-11-22): the coast, milestones, names and ages, saves

- **Coast and harbour (`world.js`, `plan.js`, `sim.js infrastructure`).** The sea is part of the terrain (`W.sea`, `W.seaDist`,
  `W.coastY`); the river reaches it through a delta. Early peoples build up to three fishing jetties at the river mouth; from the
  industrial era quays grow along the shore from the end of the main railway (`W.dock` = era + 1, rebuilt each era like roads). Each
  industrial-or-later quay adds `IMPORT.dock` (8) food per month to the import capacity. The waterfront road (street kind 4) is laid from
  the industrial era. Floods also reach the coast (storm surges).
- **Milestones (`S.milestones`).** Completing a landmark, the medieval temple, the first skyscraper (modern era) or first megatower
  (2088) of a people, or the skyport records `{ id, kind, why, t, year, era, name }` with kind `lanterns` (before the 1980s),
  `fireworks` (1980s, modern) or `lasers` (2088), and a chronicle entry. Festivals: every 25 years in 2088 (`lasers`), every 40 years in
  the 1980s and modern eras (`fireworks`). The renderer plays them; the simulation never waits for it.
- **Names and ages.** Each people has a name derived from the world seed and its number (`civName`, a pure hash: it does not consume the
  simulation's random numbers). `summary()` reports `civName`, `civAge` (years since this people arrived; 0 between civilizations),
  `worldAge`, and `sinceEnd` during a gap.
- **The temple block.** The full block beside the old core is reserved for the temple complex until it is built (in the first three
  eras); then it is the temple's, as heritage.
- **Saves (`SAVE_SCHEMA` 3).** `snapshot(S)` gives plain data with typed arrays (IndexedDB), `serialize` gives JSON; both restore through
  `restore`, which deep-copies, rebuilds the plan and validates the schema, the map size, every array and every building. Schema 2 saves
  (64x64) are refused with an explanation.
- **Daily life (`life.js`, visual layer).** Not part of the simulation state: schedules read the population and the era and decide how
  many people are visible and what they do; the simulation never depends on them.

## 14. Milestone 4 (2026-11-22): generations, plans, pacing
- **World Year and Generation.** `S.year` is the one calendar; `S.civ.n` is the generation; `S.civ.plan` its stored plan parameters. `summary()` reports `worldYear`, `civGen`, `morph`.
- **Plans.** See `DECISIONS.md` D-031. Morphologies shift the centre, avenues, railway, station, industrial belt, farm anchor, street thinning and tower emphasis. Farms are scored by a per-generation anchor and may fill the far side of the city; every field has its own furrow direction, crop colour and irrigation channel.
- **Land memory.** `mined` / `height0`, `tunnel`, `roadGen` (D-030). Mining starts in the industrial era (1-2 mountain-edge levels per year; a pit is worked until deep).
- **Pacing.** `S.ledger`, `S.evCount`, the remnant rule, arrival bands of 14-20, abandonment 10-20 / 3-6 years (D-033, D-034).
- **Random streams.** Simulation: `S.R` (saved). Plans and building variation: pure hashes of the world seed, generation and position. Visual effects, crowd and traffic: `Math.random` (never saved, never read by the simulation).
