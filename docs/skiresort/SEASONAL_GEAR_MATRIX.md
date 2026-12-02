# Ski Resort — Seasonal Gear Matrix

Status: **draft for review** (Milestone 3 preparation). Defines every accessory's purpose, attachment, activities and seasons, and each character's
look per season. Attachment frame names (`hand.R`, `chest`, `back`, `seat`, …) are defined in [`CHARACTER_RIG_SPEC.md`](CHARACTER_RIG_SPEC.md) §4.5;
the motion of each activity is in [`ANIMATION_SPEC.md`](ANIMATION_SPEC.md).

References: `seasonal-character-and-gear-master.png` (looks per season, gear library) and the Milestone 3.1 board
`a_detailed_infographic_style_game_dev_art_board_fo.png` (correct and incorrect usage). **Written requirements override the images.**

## 1. Seasons

| Season | Simulation key (`E.season`) | Months (reference) | Snow |
|---|---|---|---|
| Winter | `winter` | Dec – Feb | everywhere; lake and river frozen |
| Spring | `spring` | Mar – May | above the melting snow line, plus the maintained tubing lane |
| Summer | `summer` | Jun – Aug | summit glacier only |
| Autumn | `fall` | Sep – Nov | above the (high) snow line only |

**Season rule.** Winter clothing and snow gear appear outside winter **only** on a character who is doing a snow activity that the simulation allows in
that season and place (spring skiing up high, spring tubing, summer glacier skiing on the summit). Such a character dresses in its **winter look** for
that activity and changes back when the activity ends (the change happens off-screen: at a lift station or indoors, never in view).

## 2. Gear library

Legend: ✔ available, — not available, ❄ only for a snow activity where snow exists that season. **Kit** says whether a mesh exists in
`sr-chars.js` today.

### 2.1 Snow gear

| Item | Purpose | In use (attachment) | Carried (not in use) | Activities | W | Sp | Su | Au | Kit |
|---|---|---|---|---|---|---|---|---|---|
| **Skis** (pair) | ski | **two separate skis, one bound under each sole** (`sole.R/L`), aligned to the travel direction and to the slope | both skis together over `shoulder.R`, tips forward and up; on a chairlift they stay on the boots and hang | ski downhill, carving, jump, beginner wedge | ✔ | ❄ | ❄ | ❄ | yes |
| **Ski poles** (pair) | balance, push, turn timing | one in **each hand** (`hand.R/L`), grip in the mitten, basket near the snow | in one hand with the skis, or both in one hand | every ski activity | ✔ | ❄ | ❄ | ❄ | yes (near only) |
| **Snowboard** | snowboard | **one board under both soles**, bindings at ±0.25 m along the board, rider **sideways**; on a chairlift the front foot stays strapped in | upright under the arm (`underArm.R`), or held upright beside the body (`boardHold`, exists) | snowboard, carving, jump, grind | ✔ | ❄ | ❄ | ❄ | yes |
| **Snow tube** | tubing | the character **sits inside** the ring, hips below the rim, legs forward over the front rim, hands on the side handles (`seat`) | towed behind on its strap (`hand.R`), or carried in front with both arms; on the carpet lift: towed, the character stands on the belt | snow tubing | ✔ | ✔ (tubing lane) | — | — | no (NPC has a box torus) |
| **Goggles** | eyes on snow | over the eyes (exists), or pushed up on the hat when stopped | on the hat | snow activities, the rescue helmet | ✔ | ❄ | ❄ | ❄ | yes |
| **Ski helmet** | protection | on the head (exists: Rescue) | — | rescue, park | ✔ | ❄ | ❄ | ❄ | yes |
| **Avalanche radio** | rescue | `chest` (exists) | — | rescue | ✔ | ✔ | ✔ | ✔ | yes |

### 2.2 Warm-season and year-round gear

| Item | Purpose | In use (attachment) | Carried | Activities | W | Sp | Su | Au | Kit |
|---|---|---|---|---|---|---|---|---|---|
| **Bicycle** | mountain biking | character **on the saddle** (`seat`), **hands on the grips**, **feet on the pedals**; pedalling turns the crank, and **the wheels rotate** with distance travelled | **pushed** while walking: one hand on the bar, the other on the saddle | biking, pushing uphill | — | ✔ (snow-free trails) | ✔ | ✔ | no |
| **Bike helmet** | protection | on the head | hangs on the bar | biking | — | ✔ | ✔ | ✔ | no |
| **Hiking backpack** | hiking | `back` (exists) | — | hiking, general | ✔ | ✔ | ✔ | ✔ | yes |
| **Daypack** | light carry | `back`, smaller | — | walking, sightseeing, biking | — | ✔ | ✔ | ✔ | no |
| **Hiking stick** | hiking | one hand (`hand.R`), planted every second step | in hand | hiking | — | ✔ | ✔ | ✔ | no |
| **Camera** | photography | **on its chest strap** (`chest`, exists) while walking; **held in front of the face with both hands** (`hands`) while shooting | strap | photography, sightseeing | ✔ | ✔ | ✔ | ✔ | yes (strap only) |
| **Binoculars** | sightseeing | held to the eyes with both hands (`hands`) | on a strap at the chest | sightseeing, bird watching | ✔ | ✔ | ✔ | ✔ | no |
| **Butterfly net** | catching butterflies (catch and release) | **held by the handle in one hand** (`hand.R`), the hoop up and forward | same hand, hoop up, over the shoulder | butterfly walk | — | ✔ | ✔ | — | no |
| **Float ring** (duck) | water tubing | the character **sits inside** the ring on the water (`seat`), legs forward over the rim, hands paddling | carried around the waist or under the arm | water tubing on the lake | — | — | ✔ | — | no |
| **Lake board** | relaxed lake-board paddling (not surfing) | lying prone on it to paddle, or sitting astride it; a surfing stance only on a wave (none exists: animation spec §3.11) | **under the arm** (`underArm.R`), fin back | lake board | — | — | ✔ | — | no |
| **Rescue board** | lifeguard | in one hand (`hand.R`), upright | under the arm | lifeguard duty at the lake | — | — | ✔ | — | no |
| **Whistle** | lifeguard | in the mouth or on a cord at the chest | `chest` | lifeguard duty | — | — | ✔ | — | no |
| **Cold drink / ice cream** | snack | one hand (`hand.R`), raised to the mouth now and then | same | strolling, picnic, beach | — | ✔ | ✔ | — | no |
| **Hot drink / thermos** | warm drink | one hand, raised to the mouth | same | strolling, campfire, café terrace | ✔ | ✔ | — | ✔ | no |
| **Flower bouquet** | spring stroll | one hand, held in front | same | strolling, picnic | — | ✔ | — | — | no |
| **Book** | reading | both hands, open, in front at chest height (`hands`) | under the arm | sitting, picnic, campfire, café | ✔ | ✔ | ✔ | ✔ | no |
| **Headphones** | music | on the head (exists: Musician) | around the neck | any | ✔ | ✔ | ✔ | ✔ | yes |

### 2.3 Seasonal clothing and headwear (no activity of their own)

| Item | Attachment | W | Sp | Su | Au | Kit |
|---|---|---|---|---|---|---|
| Thick padded jacket, beanie, pompom, hood, gaiter, scarf, earmuffs | as today | ✔ | ❄ | ❄ | ❄ | yes |
| Light jacket / hoodie | body trim (`trim: hoodie`) | — | ✔ | — | ✔ | no |
| T-shirt (short sleeves), shorts | trim `shirt`; skin-colour mitten and shin zones | — | — | ✔ | — | no |
| Knit sweater, vest | trim `sweater`, `vest` | — | — | — | ✔ | no |
| Bucket hat (with flowers in spring) | head | — | ✔ | ✔ | — | no |
| Cap | head | — | ✔ | ✔ | ✔ | no |
| Straw / sun hat | head | — | — | ✔ | — | no |
| Beret | head | — | — | — | ✔ | no |
| Autumn knit beanie, autumn scarf | head, neck (existing shapes, new palette) | — | — | — | ✔ | shape yes |
| Sunglasses | face | — | ✔ | ✔ | — | no |
| Snorkel mask | face | — | — | ✔ (at the lake) | — | no |

## 3. Activities: required, optional and forbidden gear

| Activity | Required | Optional | Forbidden |
|---|---|---|---|
| Ski downhill / carving | skis on both feet, two poles, goggles (or sunglasses in spring), winter look | helmet, backpack (small) | snowboard, tube, warm-season clothing |
| Snowboard carving | one board under both feet, sideways stance, goggles, winter look | helmet, backpack | poles, skis, a forward-facing stance |
| Snow tubing | snow tube with the character seated inside | goggles | standing on or above the tube; skis, board, poles |
| Terrain park jump | skis + poles **or** board | helmet | tube |
| Rail grind | board (or skis), helmet recommended | — | tube, poles held across the rail |
| Chairlift / gondola | the gear of the next run (skis on the feet on a chair, board on the front foot; carried inside a gondola cabin) | — | — |
| Biking | bicycle, bike helmet | daypack | skis, board, winter jacket, beanie |
| Hiking | walking shoes (boots), backpack or daypack | hiking stick, camera, binoculars | skis, board, tube, bicycle |
| Walking / strolling | — | drink, ice cream, flower, daypack, camera on its strap | snow gear in use (carrying it to or from a lift is allowed) |
| Water tubing | float ring, summer look | sunglasses, snorkel mask | skis, board, snow tube, winter jacket |
| Lake board | lake board, summer look | sunglasses | any snow gear; standing on the board on flat water |
| Photography / sightseeing | camera or binoculars | daypack | — |
| Lifeguard (Rescue, summer) | rescue board, whistle, red summer look | — | rescue helmet, skis |

## 4. Incorrect usage (never)

From the Milestone 3.1 board (§D) and the written requirements:

1. A character **standing on top of** a snow tube or float ring. (The current NPC tube is a ring drawn at the feet of a standing character while
   queuing or on the carpet lift; this is replaced in Milestone 3.)
2. A snowboarder facing forward along the board, or with poles.
3. A static model **slid** along a path: every moving activity moves limbs and gear (ANIMATION_SPEC §1).
4. Skis or a board floating above, or sunk into, the slope (CHARACTER_RIG_SPEC R1).
5. Winter jackets, beanies or goggles on biking, beach or lake characters (the season rule above).
6. Snow gear in use where there is no snow (the simulation already stops runs at the snow line; the character must then carry the gear).
7. A bicycle whose wheels do not turn, or a rider whose feet are not on the pedals.
8. A board ridden standing on flat water (the lake board is paddled prone or sat on).

## 5. Character looks per season

Winter is the approved set (exists). The other seasons follow the master reference, read column by column. **The master shows nine characters per
row in the winter order:**

> Explorer, Lavender, Boarder, Musician, Adventurer, Rescue, Photographer, Instructor, Snow Girl.

**Purple Freestyle does not appear in it.** The spring row shows eight (no Snow Girl). Cells marked *proposed* are not in the reference and need the
owner's approval. **Visual previews** of both characters in all four seasons: `skiresort/char-preview.html?view=seasons` (and `&angle=three`); they are
not final until the owner approves them.

| # | Character | Winter (approved) | Spring | Summer | Autumn |
|---|---|---|---|---|---|
| 1 | Snow Explorer | orange beanie, pompom, blue goggles, ivory hood, dark backpack, blue skis + poles | beige bucket hat with a white flower, brown hair, green light jacket, dark backpack, hiking stick | straw hat, sunglasses, orange floral shirt, white shorts, walking stick | cream knit beanie with pompom, orange scarf, cream jacket with a leaf patch, backpack |
| 2 | Lavender Ski Girl | braids, lilac beanie, purple lenses, pink poles | pink bucket hat with flowers, braids, pink hoodie, brown backpack | pink cap, sunglasses, pink shirt, braids, cold drink, backpack | red beret, braids, cream knit sweater, pink scarf |
| 3 | Blue Snowboarder | blue beanie, white-framed goggles, yellow board | navy cap, brown hair, yellow light jacket, **bicycle** | blue cap, navy shirt, **yellow duck float ring** (water tubing) | brown cap, yellow jacket, **camera on its strap** |
| 4 | Olive Mountain Musician | slouch beanie, headphones, happy eyes | grey **bike helmet**, headphones, teal jacket, pink flower bouquet, backpack | green beanie, headphones, green floral shirt, **ice cream**, happy eyes, backpack | green beanie, headphones, green jacket, happy eyes |
| 5 | Yellow Winter Adventurer | brown curls, pink scarf, backpack, skis | pink bucket hat with flowers, curls, pink jacket, **butterfly net** | yellow bucket hat with flowers, yellow shirt, **green bicycle**, backpack | mustard beanie, curls, red scarf, mustard jacket |
| 6 | Red Mountain Rescue | red helmet, white cross, radio, backpack, skis | grey cap, blue light jacket with a badge, backpack | **lifeguard**: red cap with a cross, red shirt, whistle, red **rescue board** | plaid cap, grey-purple vest, blue backpack |
| 7 | Cream Alpine Photographer | round glasses, braids, scarf, camera | cream bucket hat, round glasses, cream jacket, **camera held up** | cream sun hat, yellow shirt, camera | mustard beanie, round glasses, mustard jacket, **book** |
| 8 | Orange Happy Instructor | orange hood, goggles, happy eyes, cross badge, blue backpack, skis | teal cap, pink jacket, happy eyes, **butterfly net**, backpack | navy cap with goggles on it, navy shirt, **surfboard** | orange jacket, brown hair (no hat), backpack, thermos |
| 9 | Sky-blue Snow Girl | earmuffs, bun with braids, heart, pink goggles, backpack | *proposed (preview):* sky-blue hoodie with the hood down, bun, heart, pink sunglasses | yellow swim top, white shorts, **snorkel mask pushed up on the forehead** (the face stays visible) | cream earmuffs, purple jacket, thermos, backpack |
| 10 | Purple Freestyle | purple hood, smoked goggles, navy gaiter, dark board | *proposed (preview):* purple hoodie with the hood down, navy cap, sunglasses, dark hair | *proposed (preview):* purple T-shirt, navy visor, sunglasses, shorts, light lake board under the arm | *proposed (preview):* purple hoodie with the hood down, dark knit beanie, daypack |

Notes:

* **Hair under hats.** Outside winter, the master shows hair on Explorer, Boarder, Rescue and Instructor, who show none in their winter hoods or
  helmets. This is additive (a new `hairUnder` part, CHARACTER_RIG_SPEC R10); the face, eyes, body and proportions are unchanged.
* **Winter master vs approved design.** The master's winter Rescue wears a purple helmet and goggles; the approved Rescue has a **red** helmet. The
  approved design is kept.
* **Shown gear is a signature, not a rule.** A character's season look carries its signature item where the activity allows it. Any character may do
  any activity the simulation gives it (CHARACTER_RIG_SPEC §7) and then carries that activity's required gear, in a palette matched to the design.
* **Prints** (floral shirts, plaid cap) are optional (CHARACTER_RIG_SPEC §4.8); without them those garments use their main colour.
