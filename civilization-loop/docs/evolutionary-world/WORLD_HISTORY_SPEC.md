# World history specification

Tags: **[LOCKED]** owner decision · **[PROPOSED]** recommendation · **[OPEN]** see `OPEN_DECISIONS.md`. Nothing here is implemented.

## 0. What exists today (audit)

M4 already keeps one continuous World Year (`S.year` derived from the month counter `S.t`; D-028), a generation counter (`S.civ.n`), per-generation stored plan
parameters (`S.civ.plan`), a chronicle (`S.log`, capped at 600 entries), the milestone list, an activity ledger, terrain memory arrays (`ruin`, `ruinEra`,
`ruinYear`, `farmed`, `flood`, `burnt`, `clearedYear`, `mined`, `height0`, `tunnel`, `roadGen`) and the per-civilization record `S.civs` with `maxEra`.
The model is *single-species*: the civilization is "the people". Everything below generalises it.

## 1. Identities and clocks [LOCKED: keep separate]

| Concept | Definition | Changes when |
|---|---|---|
| **World Year** | the world's one calendar, `floor(t/12)+1`, never resets within a world (only New World restarts it) | continuous |
| **Biological time** | per-species generation counts (`years / g`); a derived quantity, never a second calendar | evolution steps |
| **Civilization Generation** | a world-wide counter of civilizations (1, 2, 3 ...) | a society forms |
| **Civilization Identity** | the record `Civilization` (name, species, founding/ending years, DNA, plan, culture, technology vector) | a society forms/ends |
| **Species Identity** | the record `Species` with permanent id | speciation/anagenesis |
| **Biological Lineage** | the phylogeny: parent-child links between species records, with the lineage id shared by close relatives | speciation |
| **Developmental state** (internal, replaces "era") | per-civilization `O` (organization), technology vector, culture set: continuous, never an enum shown as "era" | continuous |

The HUD shows World Year, and optionally the current civilization's generation and species name; "era" disappears from the UI.

## 2. Registries (the world's memory) [PROPOSED]

All registries are append-mostly, versioned, and persisted (the heavy ones in a separate IndexedDB store; `TECHNICAL_ARCHITECTURE` §7):

1. **Species registry / phylogeny**: all species ever, parent links, origin, status, extinction cause and year, peak population and range, body plan, trait
   snapshots at key times (origin, peak, end) for the encyclopedia's "then and now".
2. **Civilization registry**: every civilization with founding cause, peak, collapse cause, technology vector at peak, DNA, territory, notable events.
3. **Structure and landmark registry**: structures with historical value, ruins, monuments, with provenance.
4. **Event log**: typed, causal events with `{year, kind, cause, participants, location}`: speciation, extinction, innovation, new behaviour, settlement
   founded/abandoned, collapse, disaster, ecological shift (first forest return on abandoned fields), terrain modification, discovery by a civilization.
   The chronicle shown to the observer is a filtered, prose-rendered view.
5. **Terrain modification ledger** (§5): tile-level scars with year, civilization and cause.
6. **Population history**: coarse time series (decadal samples per species, per civilization) for the observer's timelines.
Caps and compaction: the event log keeps recent detail and compacts old years into summaries; registries never delete a species or civilization.

## 3. Succession of civilizations [LOCKED: independent successors]

The registry records for each new civilization: its species, whether the species is a **descendant** of the previous civilization's species (lineage
distance), what it **inherited physically** (terrain scars, ruins by id, cleared land) and what it **knows** (only its own culture). It does **not**
know its predecessors' history unless it finds and understands remains (Technology spec §5); discovery of old ruins can be an event ("the Pale Herd found
the tunnel and sheltered there") that does not transfer technology. The **observer** can read everything (the player may know more than the organisms).

## 4. Collapse, extinction, reclamation (history entries)

The three are separate event kinds with separate records (Species spec §7): *civilization collapse* (ends or demotes the civilization record, species
continues), *species extinction* (ends the species, may leave fossils), and *ecological reclamation* (a series of ecological events: first pioneer plants,
shrub cover, canopy closure, wildlife return, ruin use by wildlife, with years). A world interval with no civilization is a **normal history period**,
labelled in the timeline as "no dominant species".

## 5. Geography and persistent environmental change [LOCKED: original geography fixed]

- **Original geography** (the generated mountains, river path, coast, sea, cave, waterfall, valley, lake) is recorded once as the **base layer**
  (M4's `height0`, original `ground` etc.) and never regenerated or rerolled.
- **Modification layers** (saved, inherited, separate from the base): mined/quarried levels and pits, tunnels and portals, dams and reservoirs, canals and
  re-routed channels, drained or flooded land, terraces, cleared and deforested patches with their age, cultivated soils and their depletion,
  coastal works (quays, breakwaters, reclaimed land), buried structures, fossil sites, burn scars, silt deposits.
- **Rules**: human/civilised modifications never exceed physical plausibility (mountains are not raised); *natural processes* may change terrain
  believably (river meanders and delta growth in long time, silt filling a reservoir, a collapsed tunnel); reclamation by vegetation never erases a
  mined bench or a tunnel; sea level is constant (no climate-scale terrain rewrite).
- **Deforestation consequence** is ecological: soil loss, runoff and flood peaks, habitat change (Ecosystem spec §4) tracked in cells.
- Terrain modifications are stored with `{year, civId, cause}` so the history layer can answer "who cut this and when?".

## 6. Historical discovery for the observer [PROPOSED]

- **Tile history**: inspecting a tile lists, newest first, what stood there, who built it, when it fell, which species lived there, scars and events; it
  builds on M1's "what the land remembers".
- **Timeline views**: a species timeline (appearance, peak, decline, extinction), a civilization timeline, a "world story" timeline that interleaves
  the three, with World Year on the axis.
- **Fossil and ruin sites** appear as inspectable map markers once seen.
- **Reveal rules**: the history panel only shows what has already happened; the encyclopedia unlocks entries by observation (Observer spec §6); future
  events are never leaked.

## 7. Determinism and tests

Event ids are derived from `(year, kind, subject, sequence)`; registries are rebuilt identically from the saved state; tests: World Year monotonic over
a long run with extinctions, collapses and gaps; lineage links form a tree without cycles; no species deleted; the terrain base layer unchanged and
modification layers persist through save/load and across civilizations; the history panel never contains future years; compaction preserves counts.
