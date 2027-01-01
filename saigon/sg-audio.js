'use strict';
// ===== Saigon city world — what the place under the camera sounds like (on the shared ambience engine, js/ambient.js) =====
// scene from: zoom, hour, weather, how much traffic, people and water are in view, and the neighbourhood. Music is not touched here.
const SGA = { make(MW) { const A = lwAmbient(MW), S = { A, last: null, bellAt: -1 };
  S.start = () => A.start(); S.silence = on => A.silence(on);
  S.update = c => {                                                     // c: {z, hour, night, rain, wind, veh, ped, water 0..1, park 0..1, place, event, season, metro}
    const near = Math.min(1, Math.max(0, (c.z - 5) / 4)), high = Math.min(1, Math.max(0, (6 - c.z) / 4)), car = Math.min(1, c.veh / 220) * (.35 + .65 * near), day = 1 - c.night, dry = 1 - c.rain;
    const beds = { hum: .22 + .6 * car + .2 * high * (1 - c.night * .4), murmur: Math.min(1, c.ped / 160) * near * .8, water: c.water * (.25 + .5 * near), rain: c.rain, wind: .12 + .5 * high + c.wind * .7, air: .15 + .2 * c.park, insects: c.park * day * dry * (c.season === 'summer' ? 1 : .35), night: c.night * dry * (.25 + .6 * c.park), elec: c.night * near * .2 };
    const spots = { car: 9 * car, horn: 5 * car * (c.hour > 6 && c.hour < 22 ? 1 : .2), bird: 7 * c.park * day * dry + 1.5 * day * dry, footsteps: 5 * near * Math.min(1, c.ped / 90), splash: 2.5 * c.water * near, wood: c.place === 'cholon' ? 3 * near * day : .8 * near * day, hammer: day * near * (c.place === 'thuthiem' || c.place === 'landmark' ? 3 : .8), rooster: c.hour > 4.8 && c.hour < 6.8 ? 3 : 0, frog: c.night * c.water * 3, train: c.metro ? 3 : 0, crow: 0 }; if (c.event === 'tet') spots.gong = 2.2;
    S.last = { beds, spots }; A.scene({ beds, spots, rev: c.place === 'centre' ? .22 : .12, wind: 300 + c.wind * 500 });
    const h = Math.floor(c.hour); if (h !== S.bellAt) { const was = S.bellAt; S.bellAt = h; if (was >= 0 && c.cathedral && (h === 5 || h === 12 || h === 17) && near > .3) for (let i = 0; i < 3; i++) setTimeout(() => A.spot('bell'), i * 1700); }
  };
  S.boom = () => A.spot('thump'); S.thunder = () => A.spot('roar'); return S; } };
