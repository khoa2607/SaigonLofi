# Ski Resort — Animation Specification

Status: **draft for review** (Milestone 3 preparation). Nothing here is implemented yet.
Rig terms (`twist`, `foot[]`, `hand[]`, `seat`, `squash`, `ground`, R1–R11) are defined in [`CHARACTER_RIG_SPEC.md`](CHARACTER_RIG_SPEC.md);
gear and seasons in [`SEASONAL_GEAR_MATRIX.md`](SEASONAL_GEAR_MATRIX.md). The Milestone 3.1 board's key poses (Ready, Push off, Gain speed, Tuck,
Glide, Recover; Approach, Lean, Mid-turn, Exit; heel and toe edge; Sit, Push off, Slide, Turn, Bounce, Recover; Approach, Takeoff, Airborne, Peak,
Descent, Landing) are the visual targets. **The written requirements and physics win where they disagree with an image.**

---

## 1. Principles

1. **Animation follows the simulation; it never drives it.** Each frame a DOM-free module (proposed `skiresort/sr-anim.js`) turns an agent's
   simulation state (mode, speed, heading, lateral acceleration, slope, airborne state, phase) into pose parameters. `sr-npc.js` passes them to
   `poseCharacter`. Interactive experiences (`sr-xp.js`) write the same agent fields (`x, y, z, yaw, spd, roll`, plus the new `air`, `vy`) and get the
   same animation for free.
2. **Determinism.** Poses are a pure function of agent state and time. No `Math.random` in a pose; per-agent variety comes from `hash(id)`.
3. **No allocation per frame.** Each agent gets one preallocated pose object at start-up. Blending writes into it.
4. **Never a slid statue.** Every moving activity moves limbs and gear in step with distance travelled:
   * walking feet advance with the ground (foot sliding ≤ 0.05 m per step);
   * bike wheels turn by distance / radius and the cranks with them;
   * skis and board edge and lean in proportion to the real lateral acceleration;
   * a tube or float spins, bounces and tilts with the surface.
5. **Physics-derived signals** (computed once per agent per frame, from positions the simulation already produces):

| Signal | Definition | Used for |
|---|---|---|
| `v` | ground speed (`ag.spd`) | cadence, crouch, tuck, fov |
| `ω` | heading rate (rad/s), smoothed over 0.15 s | turn direction |
| `aLat` | lateral acceleration `v·ω` (m/s²) | lean, edge, angulation |
| `leanPhys` | `atan(aLat / g)`, clamped to ±0.75 rad | body lean, bike lean, tube tilt |
| `slope` | terrain normal at the root (`T.normalAt`), plus the fall-line pitch along the heading | gear alignment (R1), uphill/downhill posture |
| `air`, `vy` | airborne flag and vertical speed (new simulation state for park jumps, §3.5) | take-off, flight, landing |
| `dist` | distance travelled (accumulated) | stride phase, wheel and crank angles |

Check of the existing NPC ski motion: runs follow the centre line with a lateral sine offset of amplitude `w · 0.27` (skis; board 0.34, tube 0.18)
and spatial wavelength `2π / 0.17 ≈ 37 m`, so one turn is ≈ 18 m. The peak lateral acceleration is `A·(0.17·v)²`. On a 12 m blue at 7.6 m/s that is
≈ 5.3 m/s², a lean of ≈ 28°; on a red at 9.6 m/s, ≈ 8.5 m/s² and ≈ 41°. Both are plausible carving angles, so **the existing simulated path already
supports physically correct lean**. (The smoothing of `lat` lowers the real values somewhat. Lean is measured from the actual motion, never
assumed from the sine.)

### 1.1 State machine and blending

Each activity is a small state machine: `idle → start → active (loop) → recovery → idle`, with interrupts (`fall`, `stop`). Each state produces a
**target** parameter set; the pose eases toward it with a per-state time constant τ. Angles use the exponential `p += (target − p)·(1 − e^(−dt/τ))`;
one-shot keys (pole plant, take-off, landing) use authored curves over a fixed duration.

| Transition kind | τ |
|---|---|
| between loop phases (turn to turn) | 0.12 s |
| activity start or stop | 0.3 s |
| sitting down or standing up | 0.25 s (plus a 0.1 s squash) |
| landing absorption | authored, 0.45 s |
| LOD switch | none (both levels share the pose) |

---

## 2. Activities and priorities

| Priority | Activity | Simulation mode today | Notes |
|---|---|---|---|
| 1 | Ski downhill | `ski` (gear `ski`) | |
| 2 | Ski carving | `ski` | the same run; carving is the turning phase |
| 3 | Snowboard carving | `ski` (gear `board`) | heel and toe edges |
| 4 | Snow tubing | `tube`, `carpet`, `queue` | seated inside the tube |
| 5 | Terrain park jump | `ski` on `park` | needs NPC flight (missing) |
| 6 | Rail grind | `ski` on `park` | needs lane lock (missing) |
| 7 | Biking | `bike` | rotating wheels and cranks |
| 8 | Hiking | `walk`, `idle` (`hike`, `view`) | |
| 9 | Walking | `walk`, `queue`, `idle` | the base cycle for everyone |
| 10 | Water tubing | — (missing) | lake, summer |
| 11 | Surfing | — (missing) | needs a decision: no waves exist |
| 12 | Photography and sightseeing | `idle` (`photo`, `look`) | camera raised to the face |

---

## 3. Activity specifications

Numbers are in model units at scale 1.0 unless marked as metres in the world (character height ≈ 1.97 m).

### 3.1 Ski downhill (priority 1)

| | |
|---|---|
| **Pose** | parallel skis hip-width apart (`legSpread` 0.04), knees bent (`crouch` 0.3), body pitched forward 0.25, hands forward and low, poles back |
| **Lean and rotation** | `lean` from §1 (straight running ≈ 0); `pitch` 0.2–0.3, plus 0.15 on steep pitches (> 30 %) to stay perpendicular to the slope |
| **Arms and legs** | hands in front of the hips (`hand` targets ≈ (±0.35, 0.3, 0.35) in the hip frame); legs absorb terrain changes through `foot[]` (R4) |
| **Gear** | one ski per sole, aligned to the **velocity** and to the **ground normal** (R1); poles in the hands, tips trailing 0.3 m above the snow |
| **Contact** | ski bases on the snow (≤ 0.04 m), both skis |
| **Physics** | speed and path from the simulation (`updateRun`), lean from `aLat`, pitch from the slope |
| **Loop** | glide with a breathing crouch (±0.05 at 0.4 Hz) and small pole-hand drift |

States (the board's key poses):

| State | Entry | Pose and motion | Exit |
|---|---|---|---|
| **Ready** | the run starts (`stage` 1) at speed < 1 m/s | stand tall (`crouch` 0.15), poles planted beside the boots, a look downhill (`twist` ±0.3 sweep) | after 0.6–1.2 s (hash of id) |
| **Push off** | from Ready | double-pole push: hands up and forward (0.25 s), then plant and pull back past the hips with `pitch` to 0.5 (0.35 s); 2 pushes, or 3 if the start is flat | `v` > 2.5 m/s |
| **Gain speed** | `v` < 0.8 · target | skating steps on flat ground (each ski angles out 0.3 rad in turn); otherwise compact glide | `v` ≥ 0.8 · target |
| **Tuck** | straight running (`|leanPhys|` < 0.1 for 1 s), `v` > 0.85 · target, red or black run | `crouch` 0.8, `pitch` 0.55, hands together in front of the chin, poles tucked under the arms parallel to the skis | a turn starts or `v` drops |
| **Glide** | default | as in the pose above | — |
| **Recover / stop** | run end (`sd ≥ len − 3`) or a lift queue | hockey stop: skis yaw to 1.3 rad across the travel direction over 0.35 s, edged 0.5 rad uphill, body leaning into the hill, `crouch` 0.5 → 0.15 | standing still |

### 3.2 Ski carving: alternating left and right turns (priority 2)

| | |
|---|---|
| **Pose** | as downhill, with inclination and angulation |
| **Lean and rotation** | total lean `λ = leanPhys`; the body takes `0.6·λ` (`lean`), the knees take `0.4·λ` (`kneeIn`), so the hips stay inside and the upper body more upright. The upper body stays square to the fall line (`twist` = −0.4 × the heading's angle off the fall line) |
| **Arms** | both hands forward; the **pole plant**: 0.25 s before each transition (`λ` crosses 0), the new turn's inside hand swings forward (`arms` −0.6), the pole tip touches the snow 0.5 m ahead and 0.35 m to the side for 0.15 s, then the hand returns as the body passes |
| **Legs** | the inside leg flexes more (`foot` raised by `0.12·|λ|`); the inside ski leads by 0.08; the outside leg extends |
| **Gear** | ski edge angle = `1.1·λ`, clamped to 0.9 rad; skis point along the velocity (carving: no skid). At `v` < 4 m/s, skidded turns instead: skis yaw up to 0.25 rad across the velocity |
| **Contact** | both ski edges on the snow; the inside ski's lift ≤ 0.02 |
| **Physics** | `aLat` from the simulated path; never a fixed sine |
| **Loop** | `Approach → Lean into turn (left) → Mid-turn (edge, peak λ) → Exit turn → Lean into turn (right) → Mid-turn → Exit`. Crouch: extension (0.25) at each transition, compression (0.5) at mid-turn |
| **Beginner wedge** | `skill` < 0.35 on a green run: `wedge` 0.3, `legSpread` 0.25, `crouch` 0.3, arms out (`armOut` 0.3), no pole plants, lean ≤ 0.15 (beginners turn by weighting the outside ski) |
| **Fall** | the existing `fall` mode (2.6 s): sit back and tumble, `pitch` −1.3, `squash` 0.2, skis crossed; get up over 0.8 s with a shake (`twist` ±0.2) |

### 3.3 Snowboard carving: heel and toe edges (priority 3)

| | |
|---|---|
| **Stance** | the board points along the velocity; the root yaw is `heading ± π/2`, so the rider faces the **toe edge**. Regular or goofy is fixed per agent (`hash(id)`: ≈ 70 % regular) and replaces today's `ag.sdir` default. The upper body twists 0.45 rad toward the nose (`twist`) and the front arm points down the run |
| **Lean** | for a sideways rider the turn lean is **fore-aft in the body frame**: project `aLat` onto the body's forward axis (toward the toes). Toe-side turn (turn centre in front of the rider): `pitch` +`|λ|`; heel-side turn: `pitch` −`|λ|` (sitting into the heels) |
| **Toe edge** | knees forward toward the snow (`crouch` 0.4, `foot` targets moved +0.05 z), hips forward, rear arm low and back, the front hand toward the nose |
| **Heel edge** | hips low and back (`crouch` 0.55, `pitch` −λ), arms forward for balance, shoulders over the heels |
| **Transition** | board flat (edge 0), stand taller (`crouch` 0.2) for 0.15–0.25 s, the shoulders rotate toward the new edge |
| **Gear** | board roll (edge) = `±1.0·λ`, clamped to 0.8 rad, toward the turn centre; aligned to the ground normal (R1); both soles in the bindings at ±0.25 along the board (≤ 0.03) |
| **Skid** | `v` < 4 m/s: the board scrubs, yawing up to 0.3 rad across the velocity with a smaller edge (`0.5·λ`) |
| **Loop** | `Glide (neutral) → Lean (heel edge) → Carve (left) → Transition → Lean (toe edge) → Carve (right)`, alternating with the sign of the projected lean |
| **Flat and queue** | skating: the rear foot is unstrapped and pushes (one leg's `foot` target cycles behind the board) at 1.2 pushes/s; on a chairlift the board hangs from the front foot |
| **Never** | a forward-facing stance; poles; both feet off the board on snow |

### 3.4 Snow tubing, seated inside the tube (priority 4)

New prop (R9): a ring, outer radius ≈ 1.08 m and tube radius ≈ 0.3 m, so the inner hole (≈ 0.48 m) holds the round bottom of the bean
(lower body radius ≈ 0.57 m at scale 1.0: the bean rests on the inner rim and sinks into the hole).

| | |
|---|---|
| **Pose** | seated **inside** the ring: `seat` = ring top − 0.12, `sit` with thighs forward and up 1.3 rad, knees 0.6, the soles resting on the front rim; hands on the side handles (`hand` targets at the rim, ±x) |
| **Lean and rotation** | character and tube are one unit; the tube tilts by `0.5·leanPhys` (more than a skier, since the tube banks), the body counter-leans `−0.2·leanPhys`; the unit spins (`ag.spin`), sometimes riding backwards |
| **Arms and legs** | holding on; short waves at high speed (one hand up for 0.6 s, hash-timed, ≤ once per run); legs bounce passively |
| **Gear** | the tube follows the ground normal (R1); bounce: a spring-damper on the tube height (k = 60, damping 8) driven by terrain curvature, with `squash` 0.1 on bumps |
| **Contact** | tube bottom on the snow (≤ 0.05 except during bounces); hip always inside the ring and below its top |
| **Physics** | path and speed from `updateRun(tube)` and the experience's tube physics; spin from the simulation |
| **States** | **Sit/Ready**: walk to the start, turn around, sit into the tube (0.6 s: squat, drop with `squash` 0.15). **Push off**: two hand pushes on the snow (arms down and back, 0.3 s each). **Slide (glide)**: loop. **Turn (lean)**: tilt with `aLat`. **Bounce (small)**: on terrain bumps. **Recover**: the run-out decelerates; stand up (0.7 s), take the strap |
| **Carpet lift and queue** | the character **stands on the belt** with the strap in one hand; the tube trails behind on the belt. **This replaces today's ring drawn around a standing character's feet**, which reads as "standing on the tube" (the board's incorrect-usage example) |

### 3.5 Terrain park jump (priority 5)

**Missing simulation capability.** NPCs follow `T.park.groundY`. Over a kicker's gap that is the bare snow, so today an NPC **drops 0.9–1.5 m in a
single frame** at the lip instead of flying. A small deterministic flight model is needed in `sr-npc.js` (only the experiences have one today):

* At the lip (`u = L`), launch with the run speed `v` and the lip angle `θ = atan(1.7·h / L)` relative to the snow (small kicker ≈ 19°, medium
  ≈ 23°): `vy = v·sin θ`, horizontal `v·cos θ`. Integrate `y` under gravity until it meets the landing surface (`surfaceY`), then resume ground following.
* **Speed check**: on the approach, ease the speed toward the value that lands in the first 20–60 % of `Ld` (solved analytically per feature). A
  skilled agent aims at 40–60 %, a novice at 20–40 %, or rolls the feature: `skill` < 0.3 rolls over the kicker slowly and skips the gap with a
  short straight-line hop.
* Estimates from today's layout: small kicker at ≈ 5.8 m/s gives ≈ 0.55 s of air; medium at ≈ 6.5 m/s gives ≈ 0.8 s. These are short, readable
  jumps that suit the cozy tone.

| State | Pose |
|---|---|
| **Approach** | lane-locked (no lateral wobble for 8 m before the feature), `crouch` 0.4, arms forward |
| **Take-off (extend)** | over the last 0.15 s before the lip: `crouch` 0.4 → 0.1, arms swing up, `squash` −0.15 (stretch) |
| **Airborne (tuck)** | `crouch` 0.7, knees up (`foot` targets raised 0.1); skilled agents (`skill` > 0.6) grab: one hand target on the board edge, or on a ski tip |
| **Peak** | maximum tuck; the body pitch follows the flight path at 0.5×, so the gear meets the landing parallel to the landing slope |
| **Descent** | open up (`crouch` 0.4), gear pitched to the landing slope, arms out |
| **Landing (knees bend)** | at touchdown, `crouch` jumps to 0.85 with `squash` 0.25, then eases to 0.35 over 0.45 s |
| **Loop** | return to Glide (the board's "return to glide") |
| **Roller** | no flight: absorb over the crest (`crouch` 0.55 at the top, 0.25 in the dip) |

Skiers keep their skis parallel and their poles back in the air. Snowboarders keep the sideways stance. Both are allowed (SEASONAL_GEAR_MATRIX §3).

### 3.6 Rail grind (priority 6)

**Missing simulation capability.** Jib-lane agents wobble ±0.25 m around the lane, while a rail is 0.14 m wide, so a rider would visibly hang off
it. Needed: a **lane lock** that puts the root exactly on the feature line from 8 m before the entry ramp to the end of the feature.

| | |
|---|---|
| **Entry** | ride up the 2.2 m snow ramp (exists) onto the feature. **Approved:** snowboarders **boardslide** (the board rotates 90° across the feature in 0.2 s) on suitable boxes and rails; skiers ride a **50-50** (skis along the feature). Both where the physics permits |
| **Pose (boardslide)** | the root yaw is the rail direction (the rider faces along the rail), the board is perpendicular to it under both soles, `crouch` 0.4, arms wide (`armOut` 0.6), eyes down the rail |
| **Pose (50-50, skiers)** | skis parallel along the box or rail, `crouch` 0.4, poles held out to the sides, arms wide |
| **Balance** | a small roll wobble (±0.06 rad at 1.3 Hz, phase from `hash(id)`) |
| **Contact** | board or ski base on the feature top (≤ 0.03); the board centre over the rail line (≤ 0.05) |
| **Physics** | friction on the feature is lower than on snow (the speed is held); the board is supported only by the feature |
| **Exit** | at the end, a small pop (`vy` 1.2 m/s), the board rotates back in the air, the landing as in §3.5 at a lighter scale (`squash` 0.12) |

### 3.7 Biking (spring, summer, autumn)

New prop (R9), **sized to the plush rig**. A normal saddle (0.8 m) is out of reach of 0.43 m legs. Wheel radius ≈ 0.27 m, wheelbase ≈ 0.95 m,
saddle ≈ 0.58 m, crank 0.1 m, bottom bracket ≈ 0.22 m, grips placed within arm reach of the riding pose. These numbers are tuned against the
hand-to-grip and sole-to-pedal tests (CHARACTER_RIG_SPEC §8), not by eye. Today's NPC bike uses 0.34 m wheels and does not animate.

| | |
|---|---|
| **Pose** | hip on the saddle (`seat`), `pitch` 0.35, hands on the grips (`hand` targets), soles on the pedals (`foot` targets, two-bone IK, knees forward) |
| **Wheels** | angle = `dist / r` (r ≈ 0.27 m); each wheel's contact point on the terrain (≤ 0.03); the frame pitch from the two contact heights |
| **Cranks** | angle = wheel angle / 2.0 (a fixed gear ratio); the pedals stay level to the ground; the feet follow them |
| **Coasting** | downhill steeper than 6 % or `v` > 6 m/s: cranks level and still, the rider rises 0.08 off the saddle (attack position), knees bent |
| **Climbing** | uphill steeper than 6 %: cadence up, `pitch` 0.5; if `v` < 1.2 m/s on a steep climb, dismount and push |
| **Steering and lean** | bar yaw `δ = atan(wheelbase · κ)`, with `κ = ω / v`; the bike and rider lean together by `leanPhys` |
| **States** | **Mount** (0.8 s: stand beside the bike, swing a leg over, sit), **Ride** (loop), **Coast**, **Brake** (body back, `pitch` 0.1), **Dismount**, **Push** (walk beside the bike, one hand on the bar, the other on the saddle; the wheels still roll) |
| **Physics** | path and speed from `updateBike` (exists: the speed follows the slope); wheel and crank angles from `dist` |
| **Never** | wheels that do not turn; feet off the pedals while riding; a winter jacket |

### 3.8 Hiking

| | |
|---|---|
| **Pose** | the walking cycle (§3.9) with a backpack or daypack, a slightly shorter stride uphill (`stride·(1 − 0.4·grade)`) |
| **Lean** | `pitch` = 0.5 × the uphill angle, or −0.3 × the downhill angle |
| **Hiking stick** | in `hand.R`; the tip plants 0.3 m ahead at each right-foot strike and stays planted while the body passes (≤ 0.03 slip) |
| **Rest** | at the destination (`idle`, `view`): stand, look around (`twist` sweep ±0.6 over 4 s), drink from a bottle (hand to the mouth, 1.5 s), photos (§3.12) |
| **Contact** | soles planted on the terrain during stance (per-foot `T.Hs`) |

### 3.9 Walking (everyone)

| | |
|---|---|
| **Cycle** | stride (one step) ≈ 0.38 m at scale 1.0. The phase advances by `π·v·dt / stride` per frame, so the feet move with the ground. At 1.3 m/s that is ≈ 3.4 steps/s: a brisk plush waddle. Today's `phase += 2.3·v·dt` implies ≈ 1.4 m steps, so the feet slide; this is replaced |
| **Legs** | thigh swing ±0.46 rad; the swing leg's knee bends 0.6 at mid-swing; the stance foot stays planted (`foot` target pinned until lift-off) |
| **Body** | waddle roll ±0.06 rad in step; bob 0.03 (twice per cycle); `pitch` 0.05 |
| **Arms** | counter-swing ±0.35 rad; when an arm holds something it is pinned to its prop |
| **Turning** | a yaw rate above 1.5 rad/s takes small in-place steps (no sliding pivot) |
| **Idle** | a breathing squash ±0.015 at 0.3 Hz; near detail blinks (eyes scale y → 0.1 for 0.12 s every 3–6 s, hash-timed); weight shifts every 4–8 s |
| **Carrying** (SEASONAL_GEAR_MATRIX §2) | skis on the right shoulder (right hand holds them), poles in the left hand; board or surfboard under the arm; tube towed on its strap 1.6 m behind (the tube slides on the ground); bike pushed |
| **Children** | the same cycle at scale 0.72 (stride scales with it), slightly bouncier (bob 0.04) |

### 3.10 Water tubing (summer)

**Missing capabilities:**

1. **A water-height function.** The lake ripple is computed in `W.update`
   (`y = sin(1.4t + 0.18x)·0.07 + cos(1.1t + 0.21z)·0.06`). It must be exposed as `W.waterY(x, z, t)` so that floats sit on the same surface the
   renderer draws.
2. **Lake entry points.** A data-only record (beach points on the shore, no geometry change).
3. **A float simulation** (drift, paddling, spin, a soft boundary).

| | |
|---|---|
| **Pose** | seated **inside** the float ring (as the snow tube, §3.4), the ring half submerged (centre at the water height + 0.05), the hip 0.1 below the water (hidden by the water); legs over the front rim |
| **Arms** | paddling: alternate hand circles at 0.8 Hz while moving, resting on the rim otherwise |
| **Motion** | drift with the wind (`0.05·E.wind`) plus paddling (≤ 0.4 m/s); a slow spin; stay within 0.6 × the lake radius (a soft turn back); bob and tilt with the water surface's height and slope (× 0.6) |
| **States** | walk from a beach point into the water to a depth of 0.35 m, sit into the ring (0.6 s), float (loop), paddle back, stand up, walk out |
| **Seasons** | summer only. The lake is frozen in winter, and spring and autumn are treated as too cold (not rendered) |
| **River tubing** | not recommended: the river runs through the village, under bridges and past rocks; out of scope |

### 3.11 Lake board (summer) and surfing

**Decided:** prone paddling on the lake is a relaxed **lake-board** activity, not surfing. True surfing needs a wave system and is considered separately.

#### Background (kept for that later decision)

The lake has only ripples (≤ 0.13 m). **A proper surfing stance on flat water would violate "surfboard: used in a proper surfing stance"**, which
assumes a wave. Options:

| Option | What it shows | Changes |
|---|---|---|
| **A (recommended for now)** | the surfboard **carried under the arm** to the lake, then **paddled prone** (lying on the board, arms paddling alternately, the board bobbing on `W.waterY`); a **sit-up** wait pose (sitting astride the board, legs in the water) | prop and animation only |
| **B (later, needs approval)** | river surfing on a **standing wave** at one fixed spot of the river (as on city river waves): a proper stance identical in topology to the snowboard (sideways, knees bent, arms out, carving across the wave face) | a new environment feature (a wave mesh, a spot on the map) |
| C | stand-up paddling on the lake with the same board | not in the references |

The stance itself (for B) reuses §3.3: sideways, toe and heel turns across the wave face, lean from `aLat`.

### 3.12 Photography and sightseeing

| | |
|---|---|
| **Walk-in** | the camera hangs on its chest strap (`chest`) while walking |
| **Raise** | at the spot: face the view (exists: `faceTo`), then both hands lift the camera from the chest to the face (0.5 s: the camera moves from `chest` to `hands`, held 0.15 in front of the face, at eye height) |
| **Shoot** | hold 1.5–3 s with a tiny sway; at the shutter, a 0.03 dip (`squash`); sometimes crouch for a low angle (`crouch` 0.5, `skill`-hashed) |
| **Look** | lower the camera, look around (`twist` sweep ±0.6), point (one arm raised forward), then shoot again (2–4 times) |
| **Binoculars** | the same states with binoculars held at the eyes |
| **Viewpoint telescope** | stand at the coin telescope (it exists at the viewpoints), lean in (`pitch` 0.2), hands on it |
| **Contact** | hands on the camera (≤ 0.03); the camera never inside the face |

### 3.13 Other existing poses (mapped, lower priority)

| Today's pose or mode | Plush version |
|---|---|
| `sit` (café, picnic, campfire) | `sit` with the hip on the seat point; a hot drink or book in hand by season (SEASONAL_GEAR_MATRIX) |
| chairlift (`ride` on a chair) | seated, legs swing (±0.1 at 1.2 Hz); skis stay on the boots and hang; the board hangs from the front foot; a look at the view (`twist`) |
| gondola | hidden in the cabin (exists) |
| `queue` | stand with gear (skis on, poles planted; board under the arm; tube on its strap); shuffle 2–3 short steps when the queue moves |
| `skate` (ice rink) | skating stride: alternating sideways pushes (`foot` targets out and back), arms swing, lean into the circle (`leanPhys`) |
| `snowman` | crouch over the snowman, hands on the ball, rolling |
| `snowball` | scoop (crouch), throw (one arm overhead, `twist` wind-up), duck |
| `work` (operator, barista, shop) | look around (`twist`), small hand gestures |
| `look` | `twist` sweep (replaces today's yaw wobble of the whole body) |
| `fall` | §3.2 |

---

## 4. Implementation order

Each step ends with Node tests (numbers), review screenshots and a frame-time measurement, then **stops for the owner's review**.

| Step | Content | Fixes the gaps |
|---|---|---|
| **3.0** | Put the plush characters into the NPC system: identity table (CHARACTER_RIG_SPEC §7), near/far LOD with hysteresis, shadows on the near set only, one `needsUpdate` per frame, today's poses mapped roughly, the new walking cycle. Measure draw calls, triangles and JS time against today | R8 |
| **3.1** | Rig extensions: ground frame, twist, hand aim, leg IK, squash; `sr-anim.js` with signals and blending; `tests/skiresort-anim.mjs` | R1–R4, R7 |
| **3.2** | Skiing: Ready, Push off, Gain speed, Tuck, Glide, carving with pole plants, wedge, Recover/stop, fall and get-up; skis on the shoulder while walking; on the chairlift | — |
| **3.3** | Snowboarding: stance, heel and toe edges, skid, skating, carrying, chairlift | — |
| **3.4** | Snow tube prop, seated tubing, carpet towing (removes the "standing on the tube" look) | R9 (tube) |
| **3.5** | Park: NPC flight over kickers with speed checking, landing absorption, lane lock, rail and box grinds | simulation: flight, lane lock |
| **3.6** | Warm seasons: trim split and seasonal outfits, hiking, biking (bike prop with wheels and cranks), photography and sightseeing props | R5, R6, R9, R10 |
| **3.7** | Water tubing and surfing, after decisions D3 and D4 | simulation: floats |

Steps 3.0–3.5 are winter; 3.6–3.7 are the other seasons (the board's "Step 2"). The board's "Step 3, NPC integration" is done first here (3.0)
because every later step needs the characters in the NPC system to be tested in place.

---

## 5. Performance risks

| Risk | Size | Mitigation |
|---|---|---|
| **Draw calls**: ≈ 28 near and ≈ 22 far part meshes, plus shadows, would roughly double the scene's 77 | high | rigid shells per (variant, season) (CHARACTER_RIG_SPEC §6): ≈ 10 shells + 3 limbs + the gear in use |
| **Triangles**: 250 near characters would be ≈ 0.9 M | high | near cap of 48 within 45 m: worst case ≈ 0.41 M, typically ≈ 0.25 M |
| **Shadow pass** doubles the near vertex cost | medium | near set only; far characters cast no shadow (the shadow camera already covers only the view) |
| **JS per frame**: ≈ 18 matrices per character, IK, terrain samples | medium | analytic IK; ≤ 4 `T.Hs` samples per character; LOD selection without sorting (a fixed-size max-heap of 48); measured in 3.0 and kept under ≈ 1.5 ms for 250 (today ≈ 0.7 ms) |
| **Instance upload** | low | `needsUpdate` once per mesh per frame; the far set could update at half rate beyond 120 m if needed |
| **Season change** rebuilds the shells | low | merge ten geometries (milliseconds); measured, done during the existing season crossfade |
| **Allocation** | — | asserted by the heap test (CHARACTER_RIG_SPEC §8) |

---

## 6. Acceptance tests (proposed, Node, deterministic)

| Test | Pass |
|---|---|
| Walking foot slide per step | ≤ 0.05 m |
| Ski base to snow on every run (sampled over 3 game minutes of NPC skiing) | 99 % of samples ≤ 0.04 m |
| Lean sign matches the turn direction; `|lean − leanPhys·0.6|` | ≤ 0.05 rad after blending |
| Snowboard: soles in the bindings; heel/toe edge sign matches the turn | 100 % |
| Tube: hip inside the ring and below its top, in every tubing frame | 100 % |
| Park: no frame-to-frame vertical drop > 0.25 m at a lip; landings within the first 60 % of `Ld` | 100 % / ≥ 90 % |
| Rail: the board centre within 0.05 m of the rail line while on it | 100 % |
| Bike: wheel angle = distance / r (≤ 1 %); soles on the pedals and hands on the grips | ≤ 0.03 m |
| Determinism: same seed and time → identical pose matrices | bit-identical |
| Current simulation unchanged by render-only steps (3.0–3.4): agent positions after 3 game days | bit-identical to the pre-change run |

---

## 7. Open decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
> **Owner decisions (2026-12-01).** Approved: D1 (persistent identity; face, hair, silhouette and identifying accessories kept across seasons; clothing and seasonal accessories change), all ten characters may ski and snowboard with gear and colours matched to character and activity, D4 (water-height support and lake entry points, for the water activities), D7 (snowboarders boardslide, skiers 50-50). Water tubing: seated inside the tube, legs forward, tube and character one unit. Deferred: D5 (patterns), D6 (instructor NPCs). D3: the lake board is a relaxed activity, not surfing. D2: visual previews first (`skiresort/char-preview.html?view=seasons`). Milestone 3.0 implemented (see STATUS.md).

| D1 | Identity: one design per agent for life, ski or board decided by the simulation (CHARACTER_RIG_SPEC §7) | yes |
| D2 | Seasonal looks for Purple Freestyle (all three seasons) and Snow Girl (spring) are not in the master | approve the proposals in SEASONAL_GEAR_MATRIX §5, or supply references |
| D3 | Surfing: carry and prone paddling now (A), a river wave later (B) | A now |
| D4 | Water tubing needs lake beach points (data only) and `W.waterY` | yes |
| D5 | Printed fabrics (floral shirts, plaid cap) | later, optional |
| D6 | Ski-school instructor agents (a new staff role in the slalom zone; a simulation change) | yes, small, in 3.2 |
| D7 | Board on boxes: a mix of boardslides and 50-50s | yes |
| D8 | Still open from the Milestone 3 plan: the piste end tolerance (`endHigh` ≤ 0.5 m and the final 6 m pitch ≤ 1.5 × the grade max), fixing Eagle Traverse and Forest Trail, and the review cadence | as proposed in the plan |
