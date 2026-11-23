# Species, evolution, intelligence and succession specification

> **Reframed (2026-11-22):** biological evolution now serves civilization and is not a standalone milestone (SC-12, SC-16 in `docs/DECISIONS.md`). Kept as history.

Tags: **[LOCKED]** owner decision · **[PROPOSED]** recommendation · **[OPEN]** see `OPEN_DECISIONS.md`. Nothing here is implemented.

## 0. What exists today (audit)

There are no species in M1-M4. The only organism that matters is "the people": `S.pop` (a float), `S.K` (one knowledge scalar), `S.civ.drive`
(a 0.5-1.6 multiplier), and `personSprites()` (one 9x16 bipedal sprite family dressed per era). Intelligence is a constant. This document is a new
subsystem; the only reusable ideas are deterministic naming (`civName`), the registry-style `S.civs` list and the chronicle.

## 1. Species as a record [PROPOSED]

A **species** is a record in a registry, a node in a phylogeny tree:

```
Species {
  id, name(from keyed syllable grammar), lineageId, parentSpeciesId, originYear, originKind (founder | anagenesis | speciation | recombination),
  status: wild | proto-cultural | civilized(dominant) | post-civilized | extinct,  extinctYear?, successorOf?
  body:     BodyPlan                       // §2
  traits:   continuous trait vector        // size, metabolism, fecundity, lifespan, generation time g, mobility, temperature/salinity tolerance,
                                           // diet preference vector, activity pattern (diel/seasonal), sociality, territoriality, coat/colour genes
  cognition: CapabilityVector              // §4
  culture:  CultureState                   // §5, per population, not heritable
  ecology:  populations per cell (owned by the Ecosystem engine), range, niche descriptor
  history:  appearances, peak population, events
}
```

Species identity is permanent; a species can leave and re-enter the wild or civilised states, and keeps its encyclopedia entry forever.

## 2. Body plans [LOCKED: no universal humanoid; coherent, not random]

A body plan is a **composition of modules** validated by a coherence grammar, not a bag of parts:

| Module family | Options (examples, extensible) |
|---|---|
| Axis & symmetry | bilateral; radial; elongated (serpentine); segmented (many segments) |
| Locomotion set (one primary, optional secondary) | walk (2, 4, 6, 8 legs), hop, climb, glide, flap flight, swim (undulating, finned, jet), burrow, slither, arboreal brachiation |
| Limb layout | count and position (0-8+), plus fins, wings, tails |
| Manipulators | none (mouth only), beak, jaws, forepaws, paws with digits, hand-like digits, tentacles, pincers, trunk, prehensile tail, silk glands, secretion organs |
| Senses | vision (acuity, colour range), olfaction, hearing, echolocation, vibration, electric field, thermal; **a species may lack some** |
| Covering & size | fur, feather, scale, chitin, skin, shell; size class (tiny ... large) with allometric costs |
| Metabolism | endotherm, ectotherm, hibernator; diet type |

**Coherence grammar** ("is this a viable animal?") encodes constraints: flight needs a power-to-weight bound (size, wing area or flap organ);
limb count and symmetry agree; large bodies need strong support and slow generation; echolocation needs a specialised sound organ and an inner
ear equivalent; burrowing excludes large delicate manipulators; manipulator dexterity bounded by limb count and digit count; aquatic gill vs lung rules.
Mutations that violate the grammar are rejected, which is what makes fictional species *coherent* (a six-legged burrowing manipulator with
vibration sense, a gliding tree-dweller with prehensile tail and fine digits) rather than chimeras. The grammar and a "coherence score" for
every species are unit-testable.

Body plan **drives** (not decorates): movement and gait generator, interaction range and object handling, what tools and structures are
possible (Technology spec §3), social posture, and sprite construction (§9). The legacy single human sprite is retired as the default.

## 3. Lifecycle [LOCKED: origin ... extinction]

1. **Origin.** Founder species at world creation (Earth-inspired, §8 of the Ecosystem spec); later species by **anagenesis** (a lineage's mean traits cross a
   naming distance), **speciation** (isolated sub-populations diverge beyond a distance), or rarely **recombination** (a coherent new module combination
   appears, typically after a niche opens, e.g. a new habitat or a mass die-off).
2. **Establishment.** A new species starts from a small population in the parent's range; Allee effects and demographic stochasticity apply.
3. **Adaptation.** Each year the **Evolution Engine** shifts trait means (below).
4. **Reproduction & behavioural evolution.** Generation time `g` per species (days to decades) sets how many generations occur per world year; behaviour
   parameters (boldness, flocking, nest type, foraging strategy) are traits too.
5. **Anatomical evolution.** Continuous traits drift smoothly (size, limb proportion, beak, coat); module changes are rare discrete **innovations** with
   ecological preconditions and prerequisite modules (fins -> limbs only in a fluctuating shore niche; wings from gliding membranes; manipulators from
   climbing paws), validated by the grammar.
6. **Speciation / emergence.** Isolation by geography (river, cliff, sea, fragmented habitat) or by niche splits the population record.
7. **Decline.** Falling fitness, habitat loss, competition or predation reduces `N`.
8. **Extinction.** Total population below a viability bound for several years (Allee and stochastic loss), or loss of the last suitable cell. Recorded with
   a cause. An extinct species can leave **fossils** in terrain memory (decoration, encyclopedia).

**Evolution step** (yearly, per species, in the Evolution Engine; cost is a handful of fitness evaluations):

```
dz  = tempo * h2 * S(z)      +  mutation(sigma_z, keyed draw)  +  drift(1/Ne, keyed draw)
S(z) = d fitness / d z         # estimated by evaluating per-capita growth with trait offsets +-delta in the current ecosystem (cells, prey, predators)
```

- `tempo` is the **evolutionary tempo constant**, a world parameter (not the simulation speed), chosen so that adaptations are observable over decades
  to centuries of world time (`TECHNICAL_ARCHITECTURE` §4). It scales heritable change per generation; it does not skip generations.
- `h2` heritability per trait; trade-offs are explicit costs (a bigger brain costs metabolism and fecundity; a bigger body costs reproduction rate).
- Selection is computed from the **real ecosystem**, so predator/prey and competitor changes co-evolve (a faster prey favours faster predators).

## 4. Intelligence as a capability vector [LOCKED: gradual, multi-dimensional]

Eleven independent capabilities, each 0..1 with its own genetic basis, metabolic cost and trait-specific expression; **no sum, no single threshold**:

| Capability | What it does in the world |
|---|---|
| Cognition (processing) | speed and complexity of decisions; bounds the others |
| Memory | spatial map of resources and dangers; episodic cues; retention of cultural items |
| Individual learning | adjusts behaviour from experience (avoids a poisoned plant, remembers a hunting ground) |
| Social learning | copies behaviours from others (spread of a technique through a group) |
| Communication | signal repertoire (calls, gestures, scents, light, vibration, dance) and its information content |
| Cooperation | group hunting, sentinel behaviour, shared nests, reciprocity, group-size limit |
| Problem solving | novel solutions; combines cues; planning of multi-step actions |
| Manipulation (body-dependent) | dexterity from the manipulator module (beak vs tentacle vs hand-like digits), force, precision |
| Tool use | **derived** behaviour: needs manipulation, problem solving and learning above bounds; tool kinds depend on the body (a stick, a stone, silk, a mud ball, a bubble net) |
| Planning horizon | how far ahead choices consider (a day, a season, a year, generations): storage, seasonal migration, construction programmes |
| Cultural transmission fidelity | how accurately learned items pass between individuals and generations (feeds §5) |

Different species rise at different rates: an octopus-like species may have high individual learning and manipulation with little social learning; a
colonial insect high cooperation and communication with low individual cognition; a corvid-like bird high problem solving with a beak for a manipulator.
Each capability evolves by the same selection mechanism, with costs and benefits computed from ecological use (a niche that rewards caching selects
spatial memory).

## 5. Culture and observable intelligence [LOCKED: recognisable visual behaviours]

**Culture** is a per-population set of **items** (techniques, tool recipes, signal meanings, routes, shelter forms, taboos) with a *fidelity* each;
unlike genes they are learned, can be lost when the population is small or isolated, and can accumulate (**cumulative culture** requires
social learning x communication x memory x population connectivity above bounds; a larger connected population retains more items). Items are
discrete, named in the encyclopedia once discovered by the observer.

**Observable behaviour ladder** (not stages; any subset can appear in any order and each is a visible, testable change):

- Food caching and retrieval; seasonal storing; foraging routes remembered.
- Probing, cracking, digging with an object; throwing; sheltering under constructed cover; nest or burrow improvement beyond instinct.
- Play (young animals), imitation, teaching (a parent demonstrates), alarm signals with different meanings.
- Group hunting with roles, sentinels, shared feeding sites, communal nests.
- Controlled use of an environmental resource (fire where combustible plus ignition plus a manipulator exist; water channels; managed plants or herds).
- Fixed gathering places, repeated returns, marking territory, decorations/offerings (proto-ritual), storage structures.
- Settlement: a place occupied across seasons with built elements.

Visuals: each behaviour has an animation or a small prop (an animal carrying a nut to a stone, cracking it; a tool on the ground; a cache mark; a
glowing ember), so an observer can notice that "these animals have started doing something".

## 6. Civilization-capable species [LOCKED: no single threshold]

Define **organization** `O` per population, a continuous variable (0..1) integrating capabilities and conditions; a species is **civilization-capable**
when a *set of conditions* hold at the same time for a sustained period (hysteresis, so there is no flicker):

1. Sustained cumulative culture: the number of retained culture items stays above a bound for >= `Ngen` generations.
2. Cooperation capacity gives stable groups above a minimum size; communication carries enough information to coordinate tasks.
3. A route to change the environment exists in the body plan (some manipulator, burrowing, secretion, group construction).
4. Planning horizon reaches at least a season (storage is meaningful).
5. Ecological surplus: the local carrying capacity for the species exceeds subsistence by a margin for a run of years.
6. Population stability: a population above a viability bound for >= 50 years, with low extinction risk.
7. Sedentism pressure or benefit: persistent resources (a river fish run, a fruit grove, a mound-building substrate, a cave) make staying in one place pay off.

`O` rises when these hold, falls when they do not (disease, drought, loss of culture). Crossing a *held* level moves the population along
**proto-cultural -> settled proto-society -> civilization** (three visibly different states: wandering culture; a home site with simple structures;
an organised society that plans, stores and builds programmes). Because `O` is built from several slowly evolving capabilities plus ecological and
cultural state, civilization arrives **late and unevenly** in some worlds and never in others.

## 7. Dominance, replacement and succession [LOCKED: one dominant species; independent successors]

- **One dominant civilised species at a time.** If another population reaches high `O` while a civilization exists, it is held back by niche pre-emption
  (competition for the same sites and resources); it can keep proto-culture as wildlife.
- **Civilization collapse versus extinction (separate transitions)**:

| Event | Trigger examples | Effect on species | Effect on culture/structures |
|---|---|---|---|
| Civilization collapse | resource overshoot, ecological shock, disease, long drought, internal strain, loss of keystone knowledge | population falls but persists | organization `O` falls; structures enter their decay lifecycle; culture decays at a rate set by transmission fidelity and population size |
| De-civilization | prolonged low `O` | species returns to proto-culture or wild | partial cultural memory kept for a while |
| Recovery | stability returns and culture persisted | population grows again | the same species can re-found a society (a new civilization identity, same species) |
| Extinction | population below viability, habitat loss, predation, competition | species ends | culture ends with it; structures remain as unreadable ruins |
| Succession | no dominant species and another lineage's `O` grows | previous species may be wildlife, depleted or extinct | the new civilization inherits **land and ruins**, not knowledge |

- **Successor selection is not a roll.** There is no `random(["human","dog","cat","bird"])` and no rotation: the candidate is whichever lineage's `O`
  trajectory crosses the *held* civilization level first, in whatever ecological and evolutionary situation the world happens to be in. A world can
  have several species with partial intelligence developing in parallel, long periods with none ready, or a quick rebound of the same species; the
  previous dominant species is neither privileged nor excluded.
- **Independence**: a new civilization's culture items start from its own population; it does not receive the previous civilization's knowledge. What
  it can use are physical remains (ruins, tunnels, quarries, cleared land) whose function it may or may not understand (Technology spec §5).
- **Lineage change over time**: wildlife lineages keep evolving; a successor may descend from the previous dominant species' lineage or from an unrelated
  one. We do not run parallel branching civilizations; the phylogeny simply records ancestry.

## 8. Species Encyclopedia [LOCKED]

The registry doubles as the **Species Encyclopedia** (Observer spec §6): identity, origin, body plan and anatomy diagram (drawn from the same
sprite generator), locomotion, habitat map, diet (the food-web edges), social structure, capability radar chart, culture items **discovered by the
observer**, historical appearances (years and cells), status and extinction cause. Entries become fuller as the observer sees more (seeing a tool
being used unlocks the tool-use line); they never reveal future events.

## 9. Visual identity from the genome [PROPOSED]

A creature sprite is generated from `(BodyPlan, traits, activity, age/sex, season coat)` by modular pixel templates: body segments, limb
sets with per-locomotion gaits (quadruped trot/gallop, hexapod tripod, biped walk, serpentine wave, wing flap/glide, fin undulation, burrow
push), head and sense organs, covering pattern, size class, with an outline in the project's cocoa ink and palette drawn from coat genes constrained
to a harmonious palette set. Evolution changes the inputs, so the sprite changes **gradually and visibly**. Species of different size classes
are drawn at readable sizes (a tiny insect is a cluster or a small dot only when zoomed in).

## 10. Determinism and tests

- Randomness uses **keyed streams** (`hash(worldSeed, stream, speciesId, year, purpose)`); no hidden global state; results are independent of tick batching.
- Tests (headless): grammar rejects incoherent mutants and accepts a set of golden species; selection moves a trait toward a better value in a
  controlled ecosystem; isolation produces speciation, mixing does not; extinction occurs for a small isolated population and never for a large one; a
  species with low cooperation never forms a society while one with all conditions does; collapse leaves the species alive; successor choice differs
  between seeds and is not a fixed rotation; the encyclopedia never contains undiscovered future data; a fixed seed reproduces the phylogeny exactly.
