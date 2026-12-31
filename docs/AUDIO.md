# Lofi Worlds audio

One shared music player for every world, three independent layers, a soundscape per world, and an original 8-bit soundtrack that only Tây Du Ký offers. The radio plays **recorded songs** (`music/*.mp3`, listed in `js/library.js`); ambience, world sounds and the 8-bit suite are synthesized with the Web Audio API at run time.

## The song library
- **Why the first radio sounded synthetic:** its six "tracks" were not recordings. `scheduleBar` in `js/audio.js` played one four-chord loop per track with sine/triangle oscillators, noise-burst drums and randomly chosen pentatonic plucks, all in the same arrangement through a 3 kHz low-pass and pitch wobble. Those pieces are now only the safety net when no song can be loaded; they are never counted with the songs.
- **Records:** one per file, with id, title, artist, `ai`, language, vocal, genre, mood, source, license, duration, measured loudness and file hash. `tools/music-import.mjs` writes them; nothing is typed by hand, so a title without a real file cannot appear.
- **Adding songs:** put `song.wav` (or flac/mp3/m4a/ogg) and `song.json` (what cannot be measured, see the tool's header) in a folder, then `node tools/music-import.mjs <folder>` and `node tools/music-import.mjs --check`. Only add audio you have the right to redistribute; `source` and `license` are required.
- **Current songs:** original, generated for this project with ACE-Step 1.5 XL Turbo (open weights, MIT license) from lyrics and style prompts written for it. No artist is named or imitated in any prompt. They are marked `ai: true` and shown as "AI" in the player.
- **Making more:** `tools/music-gen/songs.py` holds every lyric and style prompt, `gen.py` renders them (Python with `torch`, `diffusers`, `transformers`, `soundfile`; about 3.5 minutes per song on 4 CPU cores, `mkdir out` first). Each sung take was transcribed with Whisper and kept only if at least 70 % of the lyric's words, ignoring tones, were recognised; four songs were rendered twice. Automated checks cannot judge taste: listen before adding.
- **Music Direction V2 (pilot, in review):** five modern songs (`set: "v2"`, category *Bản thử V2*): alternative R&B, indie pop, dream pop, chill electronic, R&B duet. `tools/music-gen/pilot_v2.py` holds lyrics and production notes, `master_v2.py` the section times and the low-end automation (bass 7-10 dB lower in verses and pre-choruses, full at the chorus, strongest in the last one). The first 41 songs stay until the owner has reviewed the pilot.
- **Pilot, version 2 (in review):** each pilot song exists twice in *Bản thử V2*, "bản 2" directly before "bản 1". Version 2 has rewritten, rhymed lyrics (`tools/music-gen/lyrics_v3.py`) and a new voice on the **unchanged** beat of version 1. Steps: separate the old song (`separate_v3.py`, Mel-Band RoFormer), sing the new lyrics along it (`revoice_v3.py` with `jobs_v3.json`: ACE-Step 1.5 XL SFT, task `cover`, then a Turbo pass from 60 % noise), separate the new voice, take each section from the take with the clearer words, add small pitch movement (`humanize_v3.py`), and mix it on the old instrumental at the old voice's level (`mix_v3.py`). The lines keep the old syllable counts, because the cover follows the old melody. Not checked by ear; automatic quality scores are slightly below version 1.
- **Categories** (`TRACK_CATS`) are rules over the metadata; a category without songs is not shown. Next, Previous and the count use `trackQueue()`, the playable songs of the chosen category. A song that belongs to a newly chosen category keeps playing.
- **Playback:** two `<audio>` decks on the one AudioContext feed `AU.rec` -> `AU.mus` (same volume, mute and meter). Songs crossfade over 3 s, the next one is loaded 25 s ahead, and each deck's gain brings its song to the same loudness (`REF_LUFS`). Pause, YouTube and the 8-bit suite keep the song's place.
- **Failures:** a file that errors or stalls for 15 s leaves the queue and the count for ten minutes and the next song starts. Three in a row mean the connection is gone: the live band covers for a minute and the dock says so.

## Why the music stopped in Tây Du Ký (root cause)
The radio (`js/audio.js` built-in lofi band, `js/yt.js` YouTube player) lives in the gallery page (`index.html`). Holdfast opens in a kept-alive iframe and drives that radio (`window.LW`). Tây Du Ký and Civilization Loop were opened with `location.href = …`, which **replaced the gallery page**: its AudioContext and YouTube player were destroyed, and the Tây Du Ký page built a second radio of its own, which browsers keep silent until the next user gesture (autoplay policy). Hence "press Play again". Civilization Loop had no radio at all.

**Fix:** every world but Saigon is a framed world (`FRAMED` in `js/menu.js`: Holdfast, Tây Du Ký, Civilization Loop). Opened with `?embed=1`, a world drives `window.parent.LW`; opened on its own page it uses its own copy (same code). Frames are kept alive while hidden (no reload on return); the gallery tells them `sleep` / `wake` (`{lw, world}` messages), and a world leaves with `{lw: 'exit', world}`.

## Architecture
| Part | File | Role |
|---|---|---|
| Song library | `js/library.js`, `music/`, `tools/music-import.mjs` | song records, category rules, importer and checker |
| Radio (music service) | `js/audio.js` | the one AudioContext; the two song decks; layers `AU.mus` (music + vinyl), `AU.amb` (ambience), `AU.str` (world sounds/events); the shared playlist `lofi` (TRACKS) and Tây Du Ký's exclusive `chip` (CHIP); `setPlaylist`, `leaveExclusive`, `setMute`, `musicLevel`; `AU.sched` counts the bars scheduled per playlist |
| 8-bit suite | `js/chip.js` | sequencer and voices of *8-bit Tây Du Ký*; scheduled bar by bar by the radio, on its own bus (not through the lofi tape filter) |
| YouTube | `js/yt.js` | official IFrame API, player kept visible (200x200); follows the music volume and mute |
| Shared state | `window.LW` (gallery) | the radio object every framed world uses |
| Ambient mixer | `js/ambient.js` | `lwAmbient(MW)`: beds crossfaded by scene, spot sounds from a 200 ms timer, reverb, voice cap 6 |
| Dock controls | `js/dock.js` (`lwExtrasInit`, `lwTrackName`, …) | the three mutes in Saigon, Holdfast and Tây Du Ký; the playlist switch exists only in Tây Du Ký's dock |
| Preferences | `localStorage['saigonlofi']` | `vol`, `mute`, `track`/`tid` (always the shared playlist's song, by index and id), `cat` (category), `streetOn` (read-modify-write by every world; the gallery restores them at load) |
| Profiles | `tayduky/td-audio.js`, `civilization-loop/src/app/sound.js`; Saigon `js/audio.js` (`ambTick`), Holdfast `holdfast/hf-audio.js` | what each world sounds like |

Layers (each with its volume slider and mute): **Music** (`vol.music`, default 70 %, mutes the band, the 8-bit soundtrack, the vinyl and YouTube), **Ambience** (`vol.amb`, default 50 % of a layer mixed 12-20 dB under the music), **Sounds** (`vol.street`, default 40 %, the existing World/street switch is its mute). Like before, all world sound follows the radio's play/pause. No audio work runs in a render loop: scenes update every 0.5 s, spot sounds every 0.2 s; all beds and buses are created once; spot and note voices stop themselves.

## The 8-bit Tây Du Ký suite (original homage)
An original composition written for this game in homage to the spirit of the 1986 television music (the opening theme 《云宫迅音》 by Xu Jingqing): a driving sixteenth-note synthesizer ostinato, a bold pentatonic lead that scoops into notes like an erhu, parallel fourths, woodblock (mõ) and gong. **No melody, harmony or recording of the original is used, and it is not an official soundtrack.**
- Material: E minor pentatonic (E G A B D). Sections: intro (4 bars, once), A (heroic theme, 8), A2 (with fourths), B (lyrical, long scooped notes, half-time), C (playful call and response in sixteenths), A3 (full), B2. One pass of the main arrangement is 48 bars (about 80 s at 144 bpm) and loops seamlessly (the sequencer runs bar by bar; there is no audio-file seam).
- Voices: pulse 12.5/25/50 % (band-limited periodic waves), triangle bass, LFSR "metallic" noise hat (clocked at 22 kHz), noise snare, triangle kick, woodblock, gong (inharmonic partials), bells, an echo. Envelopes have 5 ms attacks and exponential releases (no clicks).
- Four arrangements of the same theme: **Cân Đẩu Vân** (journey, 144 bpm), **Chuông Lôi Âm** (temple: triangle flute, bells, woodblock, 92 bpm), **Động Yêu Tinh** (demon: the same contour in a darker mode, B->Bb and D->C, nasal 12.5 % lead, pedal bass, 112 bpm), **Thiên Cung Rực Rỡ** (celestial: sparkling arpeggios an octave up, long echo, 128 bpm).
- **Only Tây Du Ký offers it.** Its dock shows *Nhạc nền*: **Lofi chung** (shared Lofi) and **8-bit Tây Du Ký · riêng** (exclusive), with a note that the 8-bit soundtrack replaces the shared Lofi only while you are there. The gallery, Saigon, Holdfast and Civilization Loop show only the shared Lofi player. Choosing 8-bit switches the one player (no second stream: 8-bit starts when the Lofi bar already scheduled ends) and remembers Lofi's track and bar. Leaving Tây Du Ký, to the gallery or any world, makes the gallery call `leaveExclusive()`: Lofi resumes at that track and bar. The 8-bit choice is never saved. *Đổi bản phối theo vùng đất* (on by default) lets the suite follow the place and story phase, changing arrangement only between sections, in the same player.
- Measured offline (OfflineAudioContext, 100 s each): no clipping, peaks 0.11-0.18, **0 clicks** at bar and loop boundaries, loudness -30.2 to -31.7 dB RMS, matched to the lofi tracks (about -29 to -32 dB).

## Soundscapes
**Saigon** (unchanged identity): city hum, murmur by population, rain, wind gusts, cicadas, birds, the era's street events (bells, motorbikes, horns, EVs); added: now and then a café cup set down.
**Holdfast** (unchanged identity): wind, leaves, creek, river, rain, murmur, crickets, birds, owl, era-specific events; added: a soft campfire crackle at dusk and night when settlers are in view.
**Tây Du Ký** (`td-audio.js`): the biome under the camera chooses the place and that biome's story phase colours it (`peace` -> `fore` -> `sig` (climax) -> `after`); day and night swap birds, monkeys and roosters for frogs, owls and crickets.

| Place | Sound |
|---|---|
| Hoa Quả Sơn | waterfall, monkeys, birds, crickets at night |
| Ngũ Hành Sơn | high mountain wind, an eagle, a far bell |
| Cao Lão Trang | village: pond, murmur, pigs, wood, rooster and cow by day, frogs at night |
| Thông Thiên Hà | river roar, splashes, frogs |
| Thiên Cung, Lòng Bàn Tay Phật | celestial shimmer, chimes, bells, chant (palm), long reverb |
| Lôi Âm Tự, Ngũ Trang Quán | chant, temple bells, wooden fish, chimes, birds |
| Bạch Cốt Lĩnh, Hắc Phong Sơn, Sư Đà Lĩnh | dark drone, eerie or howling wind, whispers, crows, growls, a distant roar |
| Bàn Tơ Động, Liên Hoa Động | cave drips, resonance, insects (silk cave), whispers |
| Hỏa Vân Động, Hỏa Diệm Sơn | fire, heat wind, pops, a roar |
| between places | open-sky wind |

Story phase: *fore* gathers tension (drone, whispers; sacred places shimmer), *sig* is the climax (a cue sound on the Sounds layer, then darker beds and creatures, or bells and chant in sacred places), *after* is relief. All changes crossfade over seconds (beds have a 2.5 s time constant).

**Civilization Loop** (`sound.js`), from the simulation every 0.5 s. Human, by era: cave (wind, campfire, footsteps, birds, crickets) -> settlement (water, wood, saw, cow, rooster, frogs) -> medieval (hammer, temple bell) -> industrial (factory hum and rumble, steam, clank, thumps, trains) -> 1980s (traffic, horns) -> metropolis (hum, mains hum, metro) -> cyberpunk (electric city, flybys, digital blips, neon zaps); collapse leaves wind and crows. Crested Teal (Avian), by plateau: canopy (the teal's two-note calls, wings, flocks, insects) -> lattice (weaving) -> crown metropolis (gliders, wind chimes) -> sunweave/celestial (shimmer, energy tones) -> neon grid (sky-pods, mains hum) -> aurora (aurora tones at night, energy). The two never share more than a third of their spot sounds at any stage. Night, rain, population and traffic scale the scene; a new era/plateau and construction give cues on the Sounds layer.

Balance (offline, default mix, 30 s scenes): ambience is 15-20 dB under the music in most places (a calm temple and a village night about 20 dB under, the demon climax about 11 dB under). Peaks stay under 0.06 against the music's 0.38.

## Tests and measurements
- `node tests/radio-library.mjs [--shots <dir>]`: every song file loads, categories, Next/Previous/count, crossfade at the end of a song, pause, layer independence, failed file, lost connection, preferences, phone layout.
- `node tests/lofi-audio-browser.mjs` (42 checks, headless Chrome, writes no files). Measured on the actual audio: signal level on the Lofi bus and on the 8-bit bus (analysers), bars scheduled per playlist, AudioContexts created in all frames, playback clock and position. Scenarios: gallery -> Saigon -> Holdfast -> Civilization Loop -> Tây Du Ký keep one Lofi stream (same track, 8-bit bus silent); choosing 8-bit in Tây Du Ký replaces Lofi (Lofi bus silent, only 8-bit bars); places and story phases change the arrangement within the same player; leaving Tây Du Ký stops 8-bit and resumes Lofi at the remembered track and bar; the gallery shows the shared track; the 8-bit option is absent from every other world and never saved; Tây Du Ký (8-bit) -> gallery -> Holdfast hears Lofi only; the ambience plays with the music muted and its own mute leaves the music untouched; plus the soundscapes (places, phases, day/night, crossfades, Human/Avian progressions) and preferences after a reload.
- Frame rate with audio running vs silent: no measurable change (Avian aurora night alternating 44.7 / 44.2 / 40.9 / 48.4 fps, Human cyberpunk night 39.2 / 39.7, Tây Du Ký 58-60 / 60). JS heap flat (24.8 MB over 90 s with the 8-bit suite and 270 forced spot sounds; voice cap held).

## Limitations
- Headless tests verify state, scheduling, levels and signal properties; nobody listened to every scene in a real browser yet. Rendered WAVs of each arrangement and scene can be produced with the offline harness for listening.
- A direct visit to a world page (not from the gallery) has its own radio: the browser requires a click before it can play.
- YouTube playback needs the network and http://; the YouTube status line in Civilization Loop's panel mirrors the gallery's language.
- Civilization Loop loads the shared radio scripts only when it is served inside this repository (path `/civilization-loop/`); served from its own folder (`npm run serve:win`) it has no radio and hides its Music button.
