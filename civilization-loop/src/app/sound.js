// Civilization Loop — music panel and living soundscape (both experiences, Human and Crested Teal). READ-ONLY with respect to the simulation.
// Music: the Lofi Worlds radio (js/audio.js, js/chip.js, js/yt.js). Framed in the gallery (?embed=1) it drives the gallery's radio, so the track, its position,
// YouTube and the volumes carry on across worlds; opened on its own it uses this page's copy. Preferences live in the same record as the other worlds.
// Soundscape: the shared engine (js/ambient.js) fed every 0.5 s with a scene built from the civilization's actual state: Human era, Avian plateau rank,
// day/night, rain, population and traffic; construction and new eras/plateaus give event cues. Human and Avian use different sound vocabularies.
const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search), EMBED = Q.get('embed') === '1';
const LOCAL = typeof AU !== 'undefined' ? { AU, YTS, TRACKS, curTracks, trackQueue, trackCats, setCategory, radioRestore, radioPrefs, musicLevel, setMute, audioInit, audioPlay, audioPause, nextTrack, setVol, ytLoad, ytOff, ytToggle, ytNext, ytVolume } : null;
let MW = LOCAL; try { if (EMBED && window.parent !== window && window.parent.LW && window.parent.LW.AU) MW = window.parent.LW; } catch (e) { MW = LOCAL; }
const remote = MW !== LOCAL;
const KEY = 'saigonlofi';   // the radio's preference record, shared with Saigon, Holdfast and Tây Du Ký (read-modify-write)
function loadPrefs() { if (remote || !MW) return; let st = {}; try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { }
  if (st.vol) Object.assign(MW.AU.vol, st.vol); if (st.mute) Object.assign(MW.AU.mute, st.mute); if (st.streetOn === false) MW.AU.streetOn = false;
  MW.radioRestore(st); }   // the shared Lofi playlist only
function savePrefs() { const A = MW.AU; let st = {}; try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { } Object.assign(st, { vol: A.vol, ...MW.radioPrefs(), mute: A.mute, streetOn: A.streetOn }); delete st.list; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } }
const EN = k => (typeof UI !== 'undefined' && UI[k] ? UI[k][1] : k);
// ---------------------------------------------------------------- the music panel
function trackName() {
  const A = MW.AU; if (MW.YTS && MW.YTS.on) return [MW.YTS.title || 'YouTube', 'YouTube playlist'];
  const k = MW.TRACKS[A.track], q = MW.trackQueue(); return [k.nameKey ? EN(k.nameKey) : k.title, k.fb ? EN('tnum.fb') : `Lofi radio · ${q.indexOf(A.track) + 1}/${q.length}` + (k.live ? '' : ` · ${k.vocal ? EN('lang.' + k.lang) : EN('kind.inst')}${k.ai ? " · AI" : ""} · ${k.artist}`)];
}
function ytStatus() { try { const d = remote ? window.parent.document : document, e = d.getElementById('ytMsg'); return e ? [e.textContent, e.classList.contains('bad')] : ['', false]; } catch (e) { return ['', false]; } }
function cats() {   // the category menu, from the same metadata as the other docks
  const s = $('mCat'), list = MW.trackCats(), key = list.map(c => c.id).join(); if (s.dataset.key !== key) { s.dataset.key = key; s.replaceChildren(...list.map(c => new Option(c.names[1], c.id))); } s.value = MW.AU.cat;
}
function ui() {
  if (!MW) return; cats(); const A = MW.AU, yt = !!(MW.YTS && MW.YTS.on), playing = yt ? MW.YTS.playing : A.playing, [n1, n2] = trackName();
  $('mName').textContent = n1; $('mNum').textContent = n2; $('mPlay').classList.toggle('playing', !!playing); $('mPlay').setAttribute('aria-label', playing ? 'Pause the music' : 'Play the music');
  $('bMusic').classList.toggle('on', !$('music').classList.contains('hidden'));
  $('mMuteMusic').setAttribute('aria-pressed', A.mute.music); $('mMuteAmb').setAttribute('aria-pressed', A.mute.amb); $('mMuteFx').setAttribute('aria-pressed', !A.streetOn);
  $('mVolMusic').value = A.vol.music * 100; $('mVolAmb').value = A.vol.amb * 100; $('mVolFx').value = A.vol.street * 100;
  const [msg, bad] = ytStatus(); $('mYtMsg').textContent = yt || msg ? msg : 'Paste a YouTube playlist and press Play. The built-in music stays as it is.'; $('mYtMsg').classList.toggle('bad', bad); $('mYtOff').disabled = !yt;
}
function viz() {   // a 10-bar level meter, like the other worlds' docks
  const c = $('mViz'), g = c.getContext('2d'), A = MW.AU; g.clearRect(0, 0, c.width, c.height); g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--jade').trim() || '#2f7f78';
  let a = null; if (A.an && A.playing && !$('music').classList.contains('hidden')) { a = new Uint8Array(A.an.frequencyBinCount); A.an.getByteFrequencyData(a); }
  for (let i = 0; i < 10; i++) { const v = a ? a[i + 1] / 255 : 0.06, h = Math.max(1, Math.round(v * 13)); g.fillRect(i * 4, 14 - h, 3, h); }
}
function play() { if (!MW) return; startSound(); if (MW.YTS && MW.YTS.on) MW.ytToggle(); else if (MW.AU.playing) MW.audioPause(); else MW.audioPlay(); ui(); }
function wire() {
  $('bMusic').onclick = () => { const m = $('music'); m.classList.toggle('hidden'); ui(); if (!m.classList.contains('hidden')) $('mPlay').focus({ preventScroll: true }); };
  $('mClose').onclick = () => { $('music').classList.add('hidden'); ui(); };
  $('mPlay').onclick = play;
  $('mPrev').onclick = () => { if (MW.YTS.on) MW.ytNext(-1); else MW.nextTrack(-1); ui(); savePrefs(); };
  $('mNext').onclick = () => { if (MW.YTS.on) MW.ytNext(1); else MW.nextTrack(1); ui(); savePrefs(); };
  $('mCat').onchange = e => { MW.setCategory(e.target.value); ui(); savePrefs(); };
  const vol = (id, k, after) => $(id).oninput = e => { MW.AU.vol[k] = e.target.value / 100; MW.setVol(); if (after) after(); savePrefs(); };
  vol('mVolMusic', 'music'); vol('mVolAmb', 'amb'); vol('mVolFx', 'street');
  $('mMuteMusic').onclick = () => { MW.setMute('music', !MW.AU.mute.music); ui(); savePrefs(); };
  $('mMuteAmb').onclick = () => { MW.setMute('amb', !MW.AU.mute.amb); ui(); savePrefs(); };
  $('mMuteFx').onclick = () => { MW.AU.streetOn = !MW.AU.streetOn; MW.setVol(); ui(); savePrefs(); };
  $('mYtGo').onclick = async () => { startSound(); await MW.ytLoad($('mYt').value); ui(); };
  $('mYt').addEventListener('keydown', e => { if (e.key === 'Enter') $('mYtGo').click(); e.stopPropagation(); });
  $('mYtOff').onclick = () => { MW.ytOff(); ui(); };
  try { $('mYt').value = localStorage.getItem('saigonlofi-yt') || ''; } catch (e) { }
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName || '')) return; if (e.key === 'm' || e.key === 'M') $('bMusic').click(); });
  setInterval(() => { if (!$('music').classList.contains('hidden')) ui(); }, 700);
  (function vloop() { requestAnimationFrame(vloop); if (!$('music').classList.contains('hidden')) viz(); })();
}
// ---------------------------------------------------------------- the soundscape
let amb = null, last = { era: -1, rank: -1, n: -1, ver: -1, cue: 0 };
function startSound() { if (amb || !MW || !window.lwAmbient) return; if (!MW.AU.ctx) MW.audioInit(); amb = lwAmbient(MW); if (!amb.start()) amb = null; }
const clamp01 = v => Math.max(0, Math.min(1, v));
function humanScene(S, R) {
  const era = S.era | 0, night = (R && R.night) || 0, rain = (R && R.weather && R.weather.rain) || 0, living = S.civ && S.civ.status === 'living', popk = clamp01((S.pop || 0) / 400), day = night < 0.5, T = R && R.T;
  const trains = T && T.trains ? T.trains.length : 0, planes = T && T.planes ? T.planes.length : 0, cars = T && T.cars ? T.cars.length : 0;
  let beds = {}, spots = {}, rev = 0.08, drone = 55;
  if (!living) { beds = { wind: 0.5, air: 0.35 }; spots = { crow: 1.5, bird: 2 }; }
  else if (era === 0) { beds = { wind: 0.45, air: 0.35, fire: 0.25 + 0.4 * night }; spots = { footsteps: 1, wood: 0.5 }; }
  else if (era === 1) { beds = { wind: 0.25, air: 0.3, water: 0.25, murmur: 0.25 * popk }; spots = { wood: 1.5, saw: 0.5, cow: 0.8 }; if (day) spots.rooster = 0.6; }
  else if (era === 2) { beds = { wind: 0.2, air: 0.25, water: 0.15, murmur: 0.4 * popk }; spots = { hammer: 1.4, wood: 1, bell: 0.5, woodfish: 0.3, cow: 0.4 }; rev = 0.15; }
  else if (era === 3) { beds = { hum: 0.65, murmur: 0.45 * popk, wind: 0.15, roar: 0.35 }; spots = { steam: 2, clank: 2.2, thump: 1.4, hammer: 1.2 }; if (trains) spots.train = 1; }
  else if (era === 4) { beds = { hum: 0.6, murmur: 0.5 * popk, roar: 0.12 }; spots = { car: 2 + Math.min(3, cars / 10), horn: 1 }; if (trains) spots.train = 0.8; }
  else if (era === 5) { beds = { hum: 0.7, elec: 0.3, murmur: 0.5 * popk }; spots = { car: 2.5, horn: 0.5, train: trains ? 1 : 0.3 }; if (planes) spots.flyby = 0.4; }
  else { beds = { hum: 0.7, elec: 0.7, murmur: 0.4 * popk, drone: 0.18 }; spots = { flyby: 3 + Math.min(2, planes / 4), blip: 2.5, zap: 1.5 + 2 * night, car: 1 }; drone = 55; rev = 0.2; }
  if (living && era <= 2) { if (day) Object.assign(spots, { bird: era === 0 ? 7 : 5, songbird: 1.5 }); else Object.assign(spots, { owl: 0.8 }); beds.night = night * (era === 0 ? 0.7 : 0.5); if (!day && era >= 1) spots.frog = 2; }
  else if (living && day) spots.bird = (spots.bird || 0) + (era >= 5 ? 0.5 : 1.5);
  if (night > 0.5) { if (beds.murmur) beds.murmur *= 0.5; if (spots.car) spots.car *= 0.6; }
  if (rain > 0.05) { beds.rain = clamp01(rain * 1.1); for (const k of ['bird', 'songbird', 'rooster']) if (spots[k]) spots[k] *= 0.3; }
  return { beds, spots, rev, drone };
}
function avianScene(S, R) {
  const civ = S.civ, P = S.P, rank = ((P.plateaus || []).find(p => p.id === civ.plateau) || { rank: 0 }).rank, night = (R && R.night) || 0, rain = (R && R.rain) || 0, day = night < 0.5;
  const n = civ.structures.filter(s => !s.ruined).length, sizek = clamp01(n / 300);
  let beds, spots, rev = 0.2;
  // the Crested Teal are the only birds of this world: their calls, wings and flocks replace the generic birdsong of the Human valley
  if (rank <= 1) { beds = { wind: 0.35, air: 0.55, insects: day ? 0.3 : 0 }; spots = { teal: 7, wings: 3, flock: 1.2 }; }
  else if (rank <= 3) { beds = { wind: 0.3, air: 0.5, murmur: 0.15 }; spots = { teal: 7, wings: 5, flock: 1.5, weave: 2 }; }
  else if (rank === 4) { beds = { wind: 0.25, air: 0.45, murmur: 0.3 * sizek + 0.1 }; spots = { teal: 6, wings: 5, flock: 2, weave: 2.5, glider: 1.5, chimes: 0.6 }; }
  else if (rank <= 6) { beds = { wind: 0.25, air: 0.4, murmur: 0.3, shimmer: 0.35 }; spots = { teal: 5, wings: 4, flock: 1.5, weave: 1.5, glider: 2, chimes: 1, energy: 1.5 }; rev = 0.35; }
  else if (rank === 7) { beds = { air: 0.3, murmur: 0.35, elec: 0.35, hum: 0.25, shimmer: 0.3 }; spots = { pod: 2.5, glider: 2, energy: 2, teal: 4, wings: 3, chimes: 0.8 }; rev = 0.35; }
  else { beds = { air: 0.3, murmur: 0.35, elec: 0.45, hum: 0.3, shimmer: 0.55 }; spots = { pod: 3.5, energy: 2.5, aurora: 1.5 + 1.5 * night, teal: 3, wings: 2.5, glider: 1.5 }; rev = 0.45; }
  if (!day) { for (const k of ['teal', 'flock']) if (spots[k]) spots[k] *= 0.25; if (rank <= 3) { beds.night = 0.6; spots.owl = 0.6; } if (beds.murmur) beds.murmur *= 0.5; if (beds.shimmer) beds.shimmer = Math.min(1, beds.shimmer * 1.4); }
  if (rain > 0.05) { beds.rain = clamp01(rain * 1.1); for (const k of ['teal', 'flock', 'wings']) if (spots[k]) spots[k] *= 0.4; }
  return { beds, spots, rev, drone: 49, chant: 110 };
}
function cues(S, avian) {   // event cues on the Sounds layer, rate-limited: a new era or plateau, and construction
  const now = performance.now();
  if (avian) { const civ = S.civ, rank = ((S.P.plateaus || []).find(p => p.id === civ.plateau) || { rank: 0 }).rank, n = civ.structures.length;
    if (last.rank >= 0 && rank > last.rank) { amb.spot('chimes'); amb.spot('teal'); } else if (last.n >= 0 && n > last.n && now - last.cue > 2500) { amb.spot('weave'); last.cue = now; }
    last.rank = rank; last.n = n; }
  else { const era = S.era | 0, ver = S.world ? S.world.ver : 0;
    if (last.era >= 0 && era > last.era) amb.spot(era >= 6 ? 'energy' : 'bell'); else if (last.ver >= 0 && ver !== last.ver && now - last.cue > 2500) { amb.spot(era >= 3 ? 'clank' : 'hammer'); last.cue = now; }
    last.era = era; last.ver = ver; }
}
function update() {
  const CL = window.CL; if (!MW || !CL || !CL.S) return;
  if (!amb && MW.AU.ctx && MW.AU.playing) startSound(); if (!amb) return;
  const S = CL.S, R = CL.R, avian = CL.species === 'avian' || !!(S.civ && S.civ.plateau);
  try { amb.scene(avian ? avianScene(S, R) : humanScene(S, R)); cues(S, avian); } catch (e) { }
}
export const SOUND = { get amb() { return amb; }, MW: () => MW, remote, ui, silence: on => { if (amb) amb.silence(on); }, humanScene, avianScene, start: startSound };
export function initSound() {
  if (!MW) { const b = $('bMusic'); if (b) b.classList.add('hidden'); return; }   // served on its own (no Lofi Worlds radio next to it)
  loadPrefs(); wire(); ui(); setInterval(update, 500); window.CL_SOUND = SOUND;
  document.documentElement.lang = 'en';   // the shared i18n script sets the page language; Civilization Loop's interface is English
}
