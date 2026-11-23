# Observer experience specification

Tags: **[LOCKED]** owner decision · **[PROPOSED]** recommendation · **[OPEN]** see `OPEN_DECISIONS.md`. Nothing here is implemented.

## 0. What exists today (audit)

`index.html` + `main.js` provide a compact HUD (era plate, population, resources, stability bar, era track), a control bar (pause, three speeds, zoom, recentre,
chronicle, timeline, fullscreen, world menu), hidden chronicle/timeline/inspect/diagnostics panels, a modal for New World/recovery, and a developer stage selector
(`?era`, `?gen`). Camera: drag pan, wheel zoom to integer scales, a 0.5x overview. There is **no audio at all** (the Saigon Lofi radio and YouTube player
are not reproduced; project isolation forbids copying that code). The UI is mostly era- and population-centric and will be rebuilt around the new model.

## 1. Pure observer [LOCKED]

**Allowed**: pan, zoom (including the overview), pause/resume, change observation speed within the normal range, follow an animal or settlement
(camera only), inspect organisms, structures, tiles and species, open the encyclopedia and history, control music and volume, fullscreen.
**Forbidden, by design and by test**: creating species, choosing the next dominant species, controlling individuals, placing or destroying anything,
building roads, giving resources, forcing progress, forcing collapse, changing weather, directing migration or settlement. There are no buttons, shortcuts
or console APIs for these in the shipped build (the developer API is separate, §7).

## 2. Visual priority and the minimal interface [LOCKED]

The world is the interface. Always-visible elements are limited to a small top-left plate and a thin bottom bar that auto-fades after a few seconds
of mouse inactivity (like Saigon Lofi):

- **Plate**: *World Year*, the season icon and word, and a short *context line* that changes meaning with the world ("Wetland valley · 14 species",
  "The Pale Herd · settled", "No dominant species") -- no population counters, resources, stability bars or stage tracks.
- **Bar**: pause/play, music play/pause, volume, zoom -/+, overview, optional panels (Species, History), fullscreen.
Avoided: task lists, objectives, scores, quests, constant notifications, RTS panels, management dashboards. **Notifications** are rare and soft: a small
toast for a genuinely notable event (a first, an extinction, a new settlement, a collapse) at most every few minutes, dismissing itself; all are also in
the history panel. The existing "calm UI" budget (the visible UI covers under 10% of the screen) is kept as a test.

## 3. Camera and framing [PROPOSED]

- Keep the isometric camera, integer-snapped zoom, 0.5x overview and drag pan. Add **soft focus targets** the observer can click ("follow"): the
  camera drifts to keep a chosen individual, herd or settlement in view, with easing; any manual input cancels it.
- Default framing is a **world overview** at the start and a gentle auto-pan option ("drift") that visits places where something is happening (the
  ledger knows where), off by default and never mandatory.
- Camera layers for non-surface life: canopy (hide the tree layer or show see-through canopy), underground (a cutaway tint over the area with tunnels), aquatic
  (a depth-tint view of rivers, shores and shallow sea); toggled by the observer, with automatic hints when something relevant is present.
- Tall structures keep the existing per-stage framing lift logic generalised to "frame the highest structure in the focus area".

## 4. Observation speed and pacing [LOCKED: 30-60 minutes; developer acceleration is private]

- **Normal** speed is the product speed (about one world year per 6 real seconds, as M4's normal speed; so 45 minutes is about 450 world years).
  The player can pause, but has **no quick-forward button**. A small "slower" setting may be offered (half speed) for contemplation [OPEN O-9].
- `Shift+T` (developer only) multiplies the simulation speed by about 10-12; it uses identical rules and never resets or skips; it is invisible to normal
  users (no UI) and is compiled behind a developer flag.
- The ambient cinematic target (world with continuous visible activity) uses the pacing rules of M4 (events every few seconds) and the design of
  `TECHNICAL_ARCHITECTURE` §4.

## 5. Inspection [PROPOSED]

Click an organism -> a small card: species name and sprite, individual notes (age class, activity, state), a link to the species page; click a
structure -> kind, builder (civilization/species), age, condition and status, mobility and function; click a tile -> tile history (History spec §6);
click empty land -> habitat and biome. Cards are small, transient, and never block the main view; `Esc` closes. Inspection is read-only.

## 6. Species Encyclopedia, civilization history, records [LOCKED]

- **Encyclopedia (panel, key `E`)**: a gallery of discovered species with their sprites, filtered by status (wild, proto-cultural, civilised,
  extinct) and habitat. A species page shows identity, origin, anatomy (annotated sprite), locomotion, habitat map, diet web neighbours, social
  structure, a capability radar (shown as qualitative bars to avoid dashboards), culture items **the observer has watched**, historical appearances
  (a mini timeline), and survival/extinction status. Entries unlock on first sight and fill in as the observer watches relevant behaviour.
- **History (panel, key `H`)**: three timelines (species, civilizations, world events); extinction and collapse records; a "sites" list of ruins and landmarks;
  filter by region; click to centre the camera.
- **Discovery tone**: text is documentary and understated (a field-guide voice), no instruction, never revealing the future; entries note that the
  organisms in the world do not necessarily know this history (History spec §3).
- Persisted per world: *which entries the observer has unlocked* (observer data, separate from simulation state; survives refresh; per-world).

## 7. Developer experience [PROPOSED]

Developer-only tools (hidden by default; `?dev`): `Shift+T` acceleration; diagnostics panel (M4's, extended: species count, ecosystem health, population of
selected species, evolution step timings, current `O`, ledger cadence, time-to-civilization estimates); fixtures (load a prepared world state for
rendering review: a settled civilization of a given body plan, a ruin field, a wetland in autumn) replacing the old `?era=N` stage selector; a species gallery
(`tools/gallery.html` extended to creatures and structure generators); deterministic seed override. None of these is available to normal users.

## 8. Music and volume [LOCKED: music player and volume; PROPOSED: how]

The observer controls music and volume. Implementation options (details `OPEN_DECISIONS` O-7): (a) a built-in generative lofi player (Web Audio:
chord loops, filtered noise, vinyl crackle) with no network or licensing dependency, re-implemented in this project (no code copied from Saigon Lofi);
(b) an embedded YouTube player for user-chosen playlists (the M1 requirement), which needs a network dependency and the YouTube IFrame API and is loaded only
on the observer's action. Recommended default: (a) first, (b) as an optional source. Ambient world audio (wind, water, birds by biome and season,
insects at night, species calls) is a mixed layer under the music with its own subtle volume linked to the master; sound events come from the
simulation (a distinct call when a species is present), never from the player.

## 9. Accessibility and tone [PROPOSED]

Keyboard access for every control; reduced-motion setting; colour-blind-safe palettes for UI (not for the world); text sizes; the world's information
(species sprites) never relies on colour alone for the encyclopedia; bilingual UI remains OPEN (R-Q01).

## 10. Tests

Browser checks: UI footprint under 10%; the bar auto-hides and returns on movement; no control exists that can change the simulation (a scan of handlers
and the exposed `window` API in the production build); inspection is read-only; encyclopedia unlocking by observation only; refresh preserves unlocked
entries; pause works; `Shift+T` is inert without the developer flag; music and volume persist across refresh; no notification faster than the cooldown.
