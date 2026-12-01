'use strict';
// ===== Tây Du Ký — soundscape (shared engine js/ambient.js) and the 8-bit suite following the journey =====
// Reads only what the page already shows: the biome under the camera (TWNAV.biomeHere), that biome's story phase (TWS.biomes[id].phase:
// peace -> fore(shadowing) -> sig(nature: the story's climax) -> after) and the clock (TWR.clock). Every 0.5 s it turns them into a scene; the engine
// crossfades the beds over ~2.5 s, so moving from a forest into a temple or a demon's lair dissolves rather than cuts.
(function () {
  const KIND = { hqs: 'mountain', nhs: 'mountain', clt: 'village', tth: 'river', tc: 'heaven', btp: 'heaven', lat: 'temple', ntq: 'temple',
    bcl: 'demon', hps: 'demon', sdl: 'demon', btd: 'cave', lhd: 'cave', hvd: 'fire', hds: 'fire' };
  // per place: beds (0..1), drone (Hz) / chant (Hz), reverb, spots per minute; `day` / `night` spots only by day or by night
  const PLACE = {
    hqs: { beds: { wind: 0.3, water: 0.8, roar: 0.35, air: 0.4 }, rev: 0.15, spots: { bird: 8, songbird: 2 }, day: { monkey: 5 }, night: { frog: 3, owl: 0.8 }, ins: 0.5 },   // the Water Curtain falls
    nhs: { beds: { wind: 0.85, air: 0.25 }, wind: 520, rev: 0.25, spots: { eagle: 1.2, bell: 0.4 }, day: { bird: 3 }, night: { owl: 1 } },                          // a stone mountain, wind and a far bell
    clt: { beds: { wind: 0.2, water: 0.25, air: 0.35, murmur: 0.3 }, rev: 0.05, spots: { pig: 1.5, wood: 1.2 }, day: { bird: 7, rooster: 0.8, cow: 0.8 }, night: { frog: 5, owl: 0.6 }, ins: 0.8 },
    tth: { beds: { water: 0.45, roar: 0.9, wind: 0.35 }, rev: 0.1, spots: { splash: 3 }, day: { bird: 3, eagle: 0.6 }, night: { frog: 6 } },
    tc: { beds: { shimmer: 0.85, air: 0.45, wind: 0.12 }, rev: 0.65, spots: { chimes: 5, bell: 1 }, chant: 220 },
    btp: { beds: { shimmer: 0.5, chant: 0.55, air: 0.3 }, chant: 98, rev: 0.75, spots: { bell: 1.6, woodfish: 2.5, chimes: 1.5 } },
    lat: { beds: { chant: 0.5, air: 0.3, shimmer: 0.2, wind: 0.15 }, chant: 110, rev: 0.6, spots: { bell: 2.4, woodfish: 3.5 }, day: { bird: 4 }, night: { owl: 0.5 } },
    ntq: { beds: { air: 0.45, wind: 0.2, water: 0.2, shimmer: 0.15 }, rev: 0.4, spots: { chimes: 3.5, bell: 1.2, woodfish: 1.2 }, day: { bird: 7, songbird: 2 }, night: { frog: 2 }, ins: 0.4 },
    bcl: { beds: { wind: 0.6, drone: 0.5 }, drone: 49, wind: 360, rev: 0.35, spots: { whisper: 2.5, crow: 2.5, growl: 0.8 } },
    hps: { beds: { wind: 1, drone: 0.4, air: 0.2 }, drone: 44, wind: 640, rev: 0.3, spots: { howl: 3, growl: 1.2, whisper: 0.8 } },
    sdl: { beds: { wind: 0.7, drone: 0.55 }, drone: 41, rev: 0.3, spots: { roar: 1.2, growl: 1.8, crow: 1.5, whisper: 1.2 } },
    btd: { beds: { drone: 0.3, insects: 0.5, water: 0.12 }, drone: 62, rev: 0.55, spots: { drip: 8, whisper: 1.8 } },
    lhd: { beds: { drone: 0.45, water: 0.2 }, drone: 46, rev: 0.6, spots: { drip: 7, whisper: 2.2, growl: 1 } },
    hvd: { beds: { fire: 0.75, drone: 0.4, roar: 0.2 }, drone: 52, rev: 0.5, spots: { firepop: 7, drip: 2, growl: 0.8, roar: 0.4 } },
    hds: { beds: { fire: 0.95, wind: 0.5, roar: 0.3, drone: 0.2 }, drone: 41, wind: 300, rev: 0.15, spots: { firepop: 10, roar: 0.5 } },
    sky: { beds: { wind: 0.5, air: 0.45 }, rev: 0.2, spots: { bird: 1, eagle: 0.4 } }   // between the places: clouds and sea
  };
  const ARR_OF = { heaven: 3, temple: 1, demon: 2, cave: 2, fire: 2, mountain: 0, village: 0, river: 0 };   // 8-bit suite: journey 0, temple 1, demon 2, celestial 3
  let amb = null, MW = null, lastPhase = {}, follow = true, asleep = false;   // asleep: the gallery hides this frame (its timers still run)
  try { follow = localStorage.getItem('tayduky-chipfollow') !== '0'; } catch (e) { }
  function sceneFor(id, phase, hour) {
    const P = PLACE[id] || PLACE.sky, kind = KIND[id] || 'sky', night = hour < 5.5 || hour > 19.5, dusk = hour > 18 && hour < 20.5, beds = Object.assign({}, P.beds), spots = Object.assign({}, P.spots, night ? P.night : P.day);
    if (P.ins) { if (night || dusk) beds.night = P.ins; else beds.insects = P.ins * 0.6; }
    const dark = kind === 'demon' || kind === 'cave' || kind === 'fire', holy = kind === 'temple' || kind === 'heaven';
    // the story phase colours the place: tension gathers (fore), the climax (sig), and relief (after)
    if (phase === 'fore') { if (dark) { beds.drone = (beds.drone || 0) + 0.25; spots.whisper = (spots.whisper || 0) + 1.5; } else if (holy) beds.shimmer = (beds.shimmer || 0) + 0.2; else beds.drone = (beds.drone || 0) + 0.15; for (const k of ['bird', 'songbird', 'monkey']) if (spots[k]) spots[k] *= 0.5; }
    else if (phase === 'sig') { if (dark || !holy) { beds.drone = Math.min(1, (beds.drone || 0) + 0.5); spots.growl = (spots.growl || 0) * 2 + 1; spots.whisper = (spots.whisper || 0) * 2 + 1; for (const k of ['bird', 'songbird', 'monkey', 'rooster', 'cow']) delete spots[k]; } else { beds.chant = Math.min(1, (beds.chant || 0) + 0.3); beds.shimmer = Math.min(1, (beds.shimmer || 0) + 0.3); spots.bell = (spots.bell || 0) * 2 + 1; } }
    else if (phase === 'after') { if (spots.bell) spots.bell *= 1.5; }
    if (night) { beds.wind = (beds.wind || 0) * 0.8; if (spots.chimes) spots.chimes *= 0.6; }
    return { beds, spots, rev: P.rev, drone: P.drone || 55, chant: P.chant || 110, wind: P.wind || 420 };
  }
  function update() {
    if (!window.TWNAV || !TWNAV.biomeHere || !MW || asleep) return;
    if (!amb && MW.AU.ctx && MW.AU.playing) start(MW);
    const id = TWNAV.biomeHere() || 'sky', B = window.TWS && TWS.biomes && TWS.biomes[id], phase = B ? B.phase : 'peace', hour = window.TWR ? TWR.clock : 12;
    if (amb) {
      amb.scene(sceneFor(id, phase, hour));
      // an event cue when the story in view reaches its climax (on the Sounds layer)
      if (phase === 'sig' && lastPhase[id] && lastPhase[id] !== 'sig') { const k = KIND[id]; amb.spot(k === 'temple' || k === 'heaven' ? 'gong' : k === 'demon' || k === 'cave' || k === 'fire' ? 'roar' : 'gong'); }
    }
    if (B) lastPhase[id] = phase;
    // the 8-bit suite follows the place (between sections, never mid-phrase) when it is the chosen playlist and the switch is on
    const C = MW.CHIP; if (C && MW.AU.list === 'chip' && follow && !(MW.YTS && MW.YTS.on)) { const k = KIND[id], want = phase === 'sig' && (k === 'mountain' || k === 'village' || k === 'river') ? 2 : (k ? ARR_OF[k] : 0); C.want = want; if (window.updateUI) updateUI(); }
  }
  function start(mw) { MW = mw || MW; if (amb || !MW || !window.lwAmbient) return; amb = lwAmbient(MW); if (!amb.start()) amb = null; else update(); }
  window.TDA = { start, silence: on => { asleep = !!on; if (amb) amb.silence(on); if (on && MW && MW.CHIP) MW.CHIP.want = null; }, get amb() { return amb; }, sceneFor, PLACE, KIND,
    setFollow(on) { follow = !!on; try { localStorage.setItem('tayduky-chipfollow', on ? '1' : '0'); } catch (e) { } if (!on && MW && MW.CHIP) MW.CHIP.want = null; } };
  const init = () => { MW = window.TD_MW || null; const cb = document.getElementById('chipFollow'); if (cb) { cb.checked = follow; cb.onchange = () => TDA.setFollow(cb.checked); } setInterval(update, 500); };
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
