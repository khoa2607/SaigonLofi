# Ski Resort — Character Rig Specification

Status: **draft for review** (Milestone 3 preparation). Nothing in this document is implemented yet unless it is marked *exists*.
Companion documents: [`ANIMATION_SPEC.md`](ANIMATION_SPEC.md) (what each activity looks like and how it moves) and
[`SEASONAL_GEAR_MATRIX.md`](SEASONAL_GEAR_MATRIX.md) (what each character wears and carries, per season).

Sources of truth, in priority order:

1. The written requirements (the owner's briefs). **If a reference image conflicts with them, the written requirements win.**
2. The approved Snow Explorer (round 2) and the nine variants built on it in `skiresort/sr-chars.js` (geometry, palette, material).
3. `docs/skiresort/references/npc-character-style-reference.png`: the plush style.
4. `docs/skiresort/references/seasonal-character-and-gear-master.png`: the seasonal looks and the gear library.
5. `docs/skiresort/references/a_detailed_infographic_style_game_dev_art_board_fo.png`: the character, gear and animation board
   (turnaround, correct and incorrect gear usage, key poses). It shows intent and key poses. It is not a substitute for correct physics.

---

## 1. Conventions

| Item | Value |
|---|---|
| Units | metres; model units are scaled by `CHAR_SCALE` = 1.08 (and by the agent's own `scale`, 0.94–1.06 for adults, 0.72 for children) |
| Axes | +y up; the character faces **+z** in its local frame, so **+x is the character's left** and −x its right |
| Yaw | rotation about +y; `yaw = atan2(dx, dz)` of the travel direction (same as `sr-npc.js`) |
| Height | ≈ 1.97 m standing at scale 1.0 (bean top at model y ≈ 1.52, plus pompom) |
| Body width | ≈ 1.15 m across the bean at scale 1.0 (the board's "≈ 1.0 m" is approximate); arms add ≈ 0.1 m each side |
| Euler order | `'YXZ'` everywhere (yaw, then pitch, then roll), as in the existing code |

> Side naming: in `poseCharacter`, `sd = −1` (the −x side, the character's **right**) is index 0 of `arms[]`, and `sd = +1` (+x, its **left**)
> is index 1. This document writes paired values as `[R, L]` in that index order; every new paired parameter keeps it.

---

## 2. The rig as it exists (`skiresort/sr-chars.js`)

### 2.1 Joints (model units, before `CHAR_SCALE`)

| Joint | Parent | Position | Degrees of freedom today |
|---|---|---|---|
| `root` | world | `(x, y, z)` on the ground | yaw only (`tBase`) |
| `hip` (body pivot) | root | `(0, hipY, 0)`, `hipY = 0.40 − hipDrop (+0.06 on a board)` | pitch (`P.pitch`), roll (`P.lean`) |
| `shoulder.R/L` | hip | `(∓0.44, 0.74 − 0.40, 0.02)` | swing about x (`arms[i]`), out about z (`0.32 + armOut`) |
| `hand.R/L` (mitten) | shoulder | `(0, −0.39, 0.01)` | none (fixed at the end of a one-piece arm) |
| `legRoot.R/L` | root (not hip) | `(∓(0.17 + spread/2), hipY, 0)` | pitch `−th`, roll `lean·0.6 ± spread·0.4` |
| `knee.R/L` | legRoot | `(0, −0.17, 0)` | pitch `kn` |
| `sole.R/L` | knee | `(0, −0.225, 0.035)` | none |

`th` and `kn` come from one scalar, `crouch` (0..1): `th = 0.12 + 0.85·crouch`, `kn = 0.22 + 1.55·crouch`, and the hip drops by exactly what
keeps the soles on y = 0. Sitting uses fixed `th = 1.45`, `kn = 1.4`.

### 2.2 Parts and how they attach

| Class | Parts | Attachment |
|---|---|---|
| Body-rigid | `body` (bean, face, jacket details baked in), `eyes` / `eyesHappy`, hats (`beanie`, `slouch`, `helmet`, `hood`, `pompom`), `goggles`, hair (`braids`, `curls`, `bun`), `headphones`, `earmuffs`, `scarf`, `gaiter`, `glasses`, `camera`, `cross`, `radio`, `heart`, `backpack` | the hip matrix; optional per-character *fit* matrix (goggles over a helmet or hood) |
| Limbs (paired) | `arm`, `thigh`, `shin` | shoulder, legRoot, knee |
| Gear | `ski` (paired, one per sole), `pole` (paired, one per hand, near detail only), `board` (one, under both soles along body x; or carried, `boardHold`) | sole / hand / root |

### 2.3 Pose parameters today (`poseCharacter(S, i, P)`)

`x, y, z, yaw, pitch, lean, crouch, arms[R,L], armOut, legSpread, skiYaw, wedge, edge, sit, gear ('ski'|'board'|'none'), poles, scale, boardHold`.

### 2.4 What already works and is reused

* Instancing: one `InstancedMesh` per part, slots only for the characters that wear it, palettes in per-instance attributes (`iC0..iC3`),
  one shared plush material. **Reused unchanged.**
* Two detail levels with identical silhouettes (near ≈ 3.0–4.1 k triangles, far ≈ 0.7–1.06 k). **Reused**; switching rules in §6.
* Allocation-free posing (module-level temporaries). **Reused**; every extension below must keep this.
* Crouch that keeps the soles planted, a sideways board stance, per-foot skis with wedge and edge, sitting, a carried board. **Reused.**

---

## 3. Gaps found during inspection

Numbered so that the animation spec and the implementation plan can refer to them.

| # | Gap | Consequence today | Needed for |
|---|---|---|---|
| **R1** | The root has **yaw only**: skis, board, tube, bike never follow the slope. | On a 20–40 % piste a 1.5 m ski is 0.15–0.3 m in the snow at one end and floating at the other. | everything on a slope |
| **R2** | No **upper-body twist**: legs and body share the yaw. | A snowboarder cannot face downhill while the board points along the travel direction; nobody can look around without turning their feet. | snowboard, grind, sightseeing, chairlift |
| **R3** | The arm is **one segment with no elbow and no aim**: the mitten is wherever two angles put it. | Hands cannot be placed on handlebars, a camera, a tube handle or a net handle. | bike, camera, tube, net, carrying |
| **R4** | Legs are driven by **one scalar (`crouch`)**: no per-leg target, no ankle. | Feet cannot follow pedals, uneven landings, stairs, or a tilted board on an edge. | bike, jump landing, carving angulation, boardslide |
| **R5** | No **hand-held prop slot**: camera, poles and board are special cases in `poseCharacter`. | Every new prop would need new code paths. | camera, binoculars, net, drink, book, flower, surfboard, rescue board |
| **R6** | `camera` is **body-rigid** only. | It can hang on its strap but cannot be raised to the face. | photography |
| **R7** | No **squash and stretch** on the body. | Landings and bounces look rigid, which loses the plush feel. | jumps, tube bounce, walking bob |
| **R8** | `instanceMatrix.needsUpdate` is set for **every part on every `poseCharacter` call**, and nothing selects near or far. | Harmless at 10 characters; wasteful at 250. | integration |
| **R9** | **No vehicle or float props** in the kit: snow tube, bicycle (frame, two wheels, crank), float ring, surfboard, rescue board. | The current NPC versions are static boxes; the bike's wheels do not turn. | tubing, biking, water tubing, surfing |
| **R10** | **No seasonal outfit parts**: bucket hat, cap, straw hat, beret, bike helmet, sunglasses, snorkel mask, daypack, short sleeves or shorts, hair under hats. Jacket details (zipper, collar, piping) are **baked into the body geometry**. | Warm-season looks would need a full body geometry per outfit. | spring, summer, autumn |
| **R11** | **The head cannot turn separately**: it is part of the bean, by design. | Gaze is shown by turning the whole upper body (R2). This is accepted, not a defect: a plush toy turns its whole body. | — |

---

## 4. Rig extensions (proposed)

> **Status (M3.1, implemented, awaiting review):** R1 ground frame (`P.nx/ny/nz`, `P.align`; soles solved onto the ground plane, skis and board flat, poles planted), R2 upper-body twist (`P.twist`, ±0.9 rad), R3 arm aim (`P.hands`; one segment, so the hand lands on the ray at the arm's length, `POSE.handErr`), R4 leg targets on slopes/skis/board/pedals, R5/R6 attachment frames (`POSE.hand`, poles at the grip, board carried in the left hand) and the joint limits (`LIMIT`) are in `sr-chars.js`; checks in `tests/skiresort-rig.mjs`. R7 squash/stretch, R9 vehicles/floats and R10 seasonal outfits are not started. Measured numbers: `STATUS.md` (Milestone 3.1).

Every extension is **additive and backwards compatible**: a call that passes only today's parameters produces today's pose.

### 4.1 Ground frame (R1)

* New `P.ground = [nx, ny, nz]` (unit terrain normal at the root, from `T.normalAt`) or `P.slope` pitch and roll.
* The **gear frame** (skis, board, tube, bike, float) aligns to the ground normal. The **body stays gravity-upright** (plus its own pitch and lean),
  which is what a real skier does.
* Each sole is placed on the gear (ski or board top) or on the ground at its own x, z (`T.Hs` per foot, sampled once per frame).
  The legs absorb the difference with R4.
* Tolerance: the gap between a ski's base and the snow surface at its tip, middle and tail is ≤ 0.04 m at scale 1.0 (a test number, §8).

### 4.2 Upper-body twist (R2)

* New `P.twist` (rad): yaw of the hip frame relative to the root. Legs, soles and gear keep the root yaw; body, head parts and arms follow the twist.
* Limits: ±1.2 rad (a plush body is round, so there is no visible torsion seam to limit it further).
* Uses: snowboard (shoulders turn ≈ 0.5 rad toward the nose), boardslide (≈ 1.4 rad between board and body, done by rotating the *board*, see the animation spec),
  looking around, the chairlift (look at the view).

### 4.3 Arm aim (R3)

* The arm stays **one plush segment** (the reference arms are short and stubby; an elbow would show a crease that is not in the style).
* New `P.hand = [[x, y, z] | null, [x, y, z] | null]`: a hand target in the hip frame. The shoulder angles are solved analytically: aim the arm axis
  from the shoulder at the target, then clamp to the reach (0.39 model units) and to a cone in front of and beside the body (no arm through the bean:
  the target direction must have `z > −0.15` or `|x| > 0.35`).
* If the target is out of reach the hand stops at full reach on the line to it, and the solver returns the miss distance (a test number).
* Arm twist about its own axis is not needed (round mitten).

### 4.4 Leg targets (R4)

* New `P.foot = [[x, y, z] | null, [x, y, z] | null]`: a sole target in the root frame. **Two-bone analytic IK** (thigh 0.17, shin 0.225) in the
  leg's own plane, with the knee pointing forward (along the leg plane's +z, or along the board's toe side for a snowboard).
* Reach limit 0.395; beyond it the leg straightens and the hip is lowered instead (the hip-drop rule already does this for `crouch`).
* `crouch` remains the shortcut for symmetric stances; `foot[]` overrides it per leg.
* Per-leg roll for **angulation** (knees into the turn while the hip stays over the edge): `P.kneeIn` (rad).

### 4.5 Attachment frames and held props (R5, R6)

A small fixed table of named frames. A prop is posed from **one** frame (or the midpoint of two), with a per-prop local offset.

| Frame | Parent | Local origin (model units) | Used by |
|---|---|---|---|
| `hand.R`, `hand.L` | arm | `(0, −0.39, 0.01)`, +y along the forearm | poles, net, drink, ice cream, flower, hiking stick, rescue board, tube strap |
| `hands` | midpoint of both hands | — | camera (raised), binoculars, book, handlebars (each hand goes to its grip, the bar follows the bike), tube handles |
| `chest` | hip | `(0, 0.66 − 0.40, front surface)` | camera (on strap), radio, badges |
| `back` | hip | `(0, 0.76 − 0.40, back surface − 0.06)` | backpack, daypack, skis carried on the back (A-frame) |
| `shoulder.R` | hip | shoulder + `(0, 0.08, 0)` | skis carried on the shoulder |
| `underArm.R/L` | hip | `(∓0.55, 0.55 − 0.40, 0)` | snowboard and surfboard carried under the arm (the arm wraps it: `armOut` ≈ 0.1, hand target on the board edge) |
| `seat` | vehicle | saddle top, or tube or float centre | the hip goes **to** the seat (bike, tube, float, chair) |
| `sole.R/L` | shin | `(0, −0.225, 0.035)` | skis, board bindings, pedals |

* Rules: a prop is never interpenetrating the bean (checked by a sphere test in the tests, §8); a carried prop never touches the ground while walking.
* A held prop may move between frames during an animation (camera: `chest` → `hands` while the photo is taken). This is just a different matrix
  for the same instance: no new geometry, no allocation.

### 4.6 Squash and stretch (R7)

* New `P.squash` (−0.3..0.3): the body scales by `(1 + s·0.5, 1 − s, 1 + s·0.5)` about the hip (volume roughly kept).
  Positive is squashed (landing, sitting down hard), negative is stretched (take-off).
* Applies to the body and the body-rigid parts only (limbs keep their length so contacts stay valid).

### 4.7 Vehicles and floats (R9)

Vehicles are **separate instanced props with their own transforms**, not parts of the character. The character is posed relative to them.

| Prop | Parts (instanced separately) | Driven by |
|---|---|---|
| Snow tube | ring (torus), two handles (baked) | root + ground frame (R1), spin yaw, bounce |
| Bicycle | frame (with fork and bars baked), front wheel, rear wheel, crank with two pedals | position, heading, slope pitch from both wheel contacts, lean; wheel angle = distance / 0.34 m; crank angle = wheel angle / gear ratio |
| Float ring (duck) | ring, duck head (baked) | water surface height and slope (§6.3 of the animation spec), drift, spin |
| Surfboard | board | under the arm, or under both soles (same layout as the snowboard, a longer board) |
| Rescue board | board | held in one hand, or under the arm |

### 4.8 Seasonal outfits (R10)

* Split the jacket details (collar, zipper, piping, pockets) out of `body` into a **`trim`** part with outfit variants: `jacket` (today), `hoodie`,
  `shirt` (short sleeves: the arm's zone 0 becomes the skin colour), `sweater` (rib rings), `vest`.
  The bean itself stays one shared geometry, so the approved silhouette cannot drift.
* New head parts: `bucketHat`, `cap` (with a short peak), `strawHat`, `beret`, `bikeHelmet`, `visor`, `sunglasses`, `snorkel`;
  `hairUnder` (a short fringe and side hair that shows under a cap, for the characters who show hair outside winter); `daypack` (smaller than `backpack`).
* Shorts: the thigh's zone 0 is the shorts colour; the shin's zone 0 becomes the skin or sock colour. Palette only, no new geometry.
* Prints (floral shirts, plaid caps) are **optional**: an `iPattern` instance attribute read by the plush shader (procedural flowers, stripes or check
  on zone 0). They are left out of the first implementation unless the owner asks for them.

---

## 5. Extended pose parameters

The complete parameter object after the extensions (new parameters in **bold**; all optional):

| Parameter | Range | Meaning |
|---|---|---|
| `x, y, z, yaw` | — | root position on the ground and travel heading |
| **`ground`** | unit vector | terrain normal at the root (R1) |
| `pitch` | −0.6..1.2 | body forward lean (tuck ≈ 0.5) |
| `lean` | −0.8..0.8 | body roll into a turn |
| **`twist`** | −1.2..1.2 | upper body yaw relative to the legs (R2) |
| `crouch` | 0..1 | symmetric knee bend |
| **`foot[R,L]`** | point or null | sole targets (R4) |
| **`kneeIn`** | −0.4..0.4 | angulation |
| `arms[R,L]`, `armOut` | rad | arm swing and spread (still used when no hand target is given) |
| **`hand[R,L]`** | point or null | hand targets (R3) |
| `legSpread`, `skiYaw`, `wedge`, `edge` | — | as today |
| `sit` | bool | as today; with a `seat` the hip is placed on it |
| **`seat`** | point | hip target when seated (bike saddle, tube, float, chair) |
| `gear` | `'ski' \| 'board' \| 'tube' \| 'bike' \| 'float' \| 'surf' \| 'none'` | what the soles and hips attach to |
| `poles`, `boardHold` | bool | as today |
| **`carry`** | `'skisShoulder' \| 'board' \| 'surf' \| 'tubeTow' \| 'bikePush' \| null` | carried gear while walking or queuing |
| **`prop`**, **`propFrame`** | name, frame | a held prop and where it is held (camera, binoculars, net, drink, flower, book, stick) |
| **`squash`** | −0.3..0.3 | R7 |
| **`eyes`** | `'open' \| 'happy'` | expression override (the happy ^^ eyes for celebrations, the instructor and the musician by default) |
| `scale` | 0.7..1.1 | per agent |

---

## 6. Level of detail and instancing at 250 NPCs

| Rule | Value |
|---|---|
| Near set capacity | **48** characters (fixed `InstancedMesh` capacity); chosen each frame as the closest visible characters within **45 m** of the camera |
| Hysteresis | a character switches to far at 49 m and back to near at 41 m (no flicker at the boundary) |
| Far set | all 250 slots; a character shown near has its far instances zeroed and the reverse |
| Shadows | as implemented in M3.0: **both** sets cast shadows. Near-only shadows made shadows pop at the switch distance (the sun's shadow camera covers ±90 m) |
| Hidden characters | (indoors, in a gondola cabin, `povHide`) are zeroed once, as `sr-npc.js` does today |
| Matrix upload | `needsUpdate` is set **once per frame** per mesh that changed, not per character (R8) |
| Draw calls | the near set must not add more than ≈ 30 draw calls plus shadows. With one mesh per part the near kit is ≈ 28 meshes, which **doubles** the scene's draw calls (77 today). Recommended: build one **rigid shell per (variant, season)**: body, trim, eyes, hat, hair and fixed accessories merged into one geometry at load or season change, so the near set is ≈ 10 shells + 3 limbs + the gear in use. Animated or movable parts (goggles, camera, props) stay separate. |
| Triangles | worst case 48 × 4.1 k + 202 × 1.06 k ≈ **0.41 M** (the scene is ≈ 0.75 M today). Typical ≈ 0.25 M. |
| Allocation | none per frame: all temporaries are module-level; vehicles and props use the same pattern |

---

## 7. Identity: which agent is which character (decision needed)

The ten approved designs are kept exactly. Variety among 250 agents comes from the design, scale (0.94–1.06), children (0.72), gear and activity.

**Recommended:** each agent keeps **one design for life**, chosen from its id (no simulation random number is consumed, so the simulation and its
tests stay unchanged), weighted by role:

| Role in `sr-npc.js` | Designs |
|---|---|
| `patrol` | Red Mountain Rescue |
| ski school (the slalom zone; no instructor agents exist today) | Orange Happy Instructor |
| `operator`, `barista`, `shop` | any design except Rescue and Instructor, with the staff look kept by role props (no palette change) |
| `sporty`, `casual`, `parent`, `child` | all ten except Rescue and Instructor, evenly |

Because the simulation decides ski versus board (`ag.pref < 0.5`) and the design is fixed per agent, **every design needs both a ski and a board
palette**. The signature gear (Explorer's blue skis, Boarder's yellow board, Freestyle's dark board) is used when the simulation's choice matches it,
and a design-matched default otherwise. The alternative, letting the design decide ski or board, changes the skier/boarder ratio and the simulation's
random sequence; it is **not** recommended.

---

## 8. Verification (numbers, not screenshots)

A Node test (`tests/skiresort-anim.mjs`, proposed) poses characters through `poseCharacter` and measures the resulting instance matrices:

| Check | Pass |
|---|---|
| Soles on the ground or gear (standing, walking contact phase, skiing, boarding) | ≤ 0.03 m |
| Ski base to snow (tip, middle, tail) on 0–40 % slopes | ≤ 0.04 m |
| Board under both soles (binding to sole) | ≤ 0.03 m |
| Hand to target (handlebar grip, tube handle, camera, pole grip) | ≤ 0.03 m when within reach |
| Hip inside the tube ring and below its top | always |
| No prop or limb inside the bean (sphere test) | always |
| Pose call allocates nothing (heap delta over 10 000 calls) | ≈ 0 |
| Pose time, 250 characters, Node | < 0.6 ms per frame |
| Same agent, same time → same matrices | bit-identical |

---

## 9. Limitations accepted by design

* No elbows, ankles or fingers: plush mittens and stubby limbs, as in the references. Hands reach targets by aiming the whole arm.
* The head turns only with the upper body (R11).
* Far-detail characters have no poles, glasses, camera or cheeks (already the case). A far skier without poles is acceptable at > 45 m.
