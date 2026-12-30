'use strict';
// ===== Lofi Worlds — shared music dock controller =====
// The same behaviour as SaigonLofi's dock (js/main.js initUI/updateUI), for any world that carries the shared dock markup
// (css/lofi-ui.css). Needs these ids in the page: play hint tname tnum viz prev next more panel ytUrl ytGo ytOff ytMsg
// vMusic vAmb vVinyl vStreet streetOn. MW is the audio bridge: the gallery page's window.LW when the world is embedded
// (so one radio plays across Gallery, Saigon and the worlds), otherwise this page's own js/audio.js + js/yt.js.
const DOCK = { MW: null, onPlay: null, onChange: null, vizOk: true };
const dk = id => document.getElementById(id);
const DOCK_KEY = 'saigonlofi';                                      // the same preference record Saigon uses: music prefs follow the listener, not the world

function dockLoadPrefs(MW) {             // volumes, track and street-sound switch, shared with Saigon
  let st = {}; try { st = JSON.parse(localStorage.getItem(DOCK_KEY) || '{}') || {}; } catch (e) { }
  if (st.vol) Object.assign(MW.AU.vol, st.vol);
  if (!MW.AU.playing) MW.radioRestore(st);
  if (st.streetOn === false) MW.AU.streetOn = false;
  if (st.mute) Object.assign(MW.AU.mute, st.mute);
  return st;
}
function dockSavePrefs() {               // read-modify-write: never clobbers Saigon's own fields
  const A = DOCK.MW.AU; let st = {}; try { st = JSON.parse(localStorage.getItem(DOCK_KEY) || '{}') || {}; } catch (e) { }
  st.vol = A.vol; Object.assign(st, DOCK.MW.radioPrefs()); st.streetOn = A.streetOn; st.mute = A.mute; delete st.list;
  try { localStorage.setItem(DOCK_KEY, JSON.stringify(st)); } catch (e) { }
}
// track name / counter / play state / YouTube status line (the gallery owns the YouTube box when embedded; its status text is mirrored here)
function dockUpdate() {
  const M = DOCK.MW; if (!M) return; const yt = !!(M.YTS && M.YTS.on), A = M.AU;
  dk('tname').textContent = yt ? (M.YTS.title || 'YouTube') : lwTrackName(M);
  dk('tnum').textContent = yt ? t('ytTrack') : lwTrackNum(M);
  lwExtrasUpdate(M);
  dk('play').classList.toggle('playing', yt ? M.YTS.playing : A.playing);
  dk('streetOn').setAttribute('aria-pressed', A.streetOn); dk('streetOn').textContent = t(A.streetOn ? 'street.on' : 'street.off');
  if (DOCK.remoteDoc) { try { const r = DOCK.remoteDoc.getElementById('ytMsg'), l = dk('ytMsg'); if (r && l) { l.textContent = r.textContent; l.classList.toggle('bad', r.classList.contains('bad')); } } catch (e) { } }
}
// ---- shared by every dock (Saigon's main.js too): track names, the three layer mutes, and the playlist switch where a page offers one (only Tây Du Ký)
function lwChip(M) { return M.AU.list === 'chip' && M.CHIP ? M.CHIP : null; }
function lwTrackName(M) { const c = lwChip(M); return c ? c.tracks[M.AU.track % c.tracks.length].names[LANG.cur === 'en' ? 1 : 0] : lwTitle(M.TRACKS[M.AU.track]); }
const lwTitle = k => (k.nameKey ? t(k.nameKey) : k.title);
function lwTrackNum(M) {
  const c = lwChip(M); if (c) return t('tnum.chip', { n: M.AU.track + 1, total: c.tracks.length });
  const k = M.TRACKS[M.AU.track], q = M.trackQueue(); if (k.fb) return t('tnum.fb');
  const n = t('tnum', { n: q.indexOf(M.AU.track) + 1, total: q.length }); return k.live ? n : n + ' · ' + (k.vocal ? t('lang.' + k.lang) : t('kind.inst')) + (k.ai ? ' · AI' : '') + ' · ' + k.artist;
}
// category pills under the track title, in every dock: built from the categories the library's metadata fills (TRACK_CATS in js/library.js)
function lwCats(M) {
  const first = document.querySelector('#dock .row'); if (!first) return; let box = dk('cats'); const L = LANG.cur === 'en' ? 1 : 0, cats = M.trackCats(), key = L + cats.map(c => c.id).join();
  if (!box) { box = document.createElement('div'); box.id = 'cats'; box.setAttribute('role', 'group'); first.after(box); box.addEventListener('wheel', e => { if (!e.deltaX && box.scrollWidth > box.clientWidth) { box.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); }
  if (box.dataset.key !== key) { box.dataset.key = key; box.dataset.on = ''; box.setAttribute('aria-label', t('cat.group')); box.replaceChildren(...cats.map(c => { const b = document.createElement('button'); b.dataset.cat = c.id; b.textContent = c.names[L]; b.onclick = () => { M.setCategory(c.id); if (DOCK.catChanged) DOCK.catChanged(); }; return b; })); }
  const on = M.YTS && M.YTS.on || lwChip(M) ? '-' : M.AU.cat; if (box.dataset.on === on) return; box.dataset.on = on;
  for (const b of box.children) { const p = b.dataset.cat === on; b.setAttribute('aria-pressed', p); if (p) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2; }
}
function lwExtrasUpdate(M) {
  lwCats(M); const tn = dk('tname'), k = M.TRACKS[M.AU.track]; if (tn) tn.title = lwChip(M) || (M.YTS && M.YTS.on) || k.live ? '' : [k.title + (k.titleEn ? ' / ' + k.titleEn : ''), k.artist, k.source, k.license].filter(Boolean).join(' · ');
  const A = M.AU, hint = dk('hint'); if (hint && A.playing) hint.classList.add('gone'); document.querySelectorAll('[data-pl]').forEach(b => b.setAttribute('aria-pressed', !(M.YTS && M.YTS.on) && b.dataset.pl === A.list));
  const set = (id, on) => { const e = dk(id); if (e) e.setAttribute('aria-pressed', !!on); }; set('muteMusic', A.mute.music); set('muteAmb', A.mute.amb); set('muteFx', !A.streetOn);
}
function lwExtrasInit(M, changed) {   // changed(): refresh the page's dock and save the preferences
  DOCK.catChanged = changed; const sig = () => [M.AU.list, M.AU.track, M.AU.playing, M.AU.cat, M.trackQueue().length].join(); let was = sig(); setInterval(() => { const s = sig(); if (s !== was) { was = s; changed(); } }, 500);   // songs also change by themselves (end of a song, a failed file)
  document.querySelectorAll('[data-pl]').forEach(b => b.onclick = () => { if (M.YTS && M.YTS.on) M.ytOff(); if (M.setPlaylist && b.dataset.pl !== M.AU.list) M.setPlaylist(b.dataset.pl, b.dataset.pl === 'chip' ? 0 : undefined); if (!M.AU.playing) M.audioPlay(); const h = dk('hint'); if (h) h.classList.add('gone'); changed(); });
  const tog = (id, fn) => { const e = dk(id); if (e) e.onclick = () => { fn(); changed(); }; };
  tog('muteMusic', () => M.setMute('music', !M.AU.mute.music)); tog('muteAmb', () => M.setMute('amb', !M.AU.mute.amb)); tog('muteFx', () => { M.AU.streetOn = !M.AU.streetOn; M.setVol(); });
}
function dockViz() {                     // 10-bar level meter, identical to Saigon's drawViz
  const c = dk('viz'), g = c.getContext('2d'), A = DOCK.MW.AU; g.clearRect(0, 0, c.width, c.height); g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--tile').trim() || '#c4583a';
  let a = null; if (A.an && A.playing) { a = new Uint8Array(A.an.frequencyBinCount); A.an.getByteFrequencyData(a); }
  for (let i = 0; i < 10; i++) { const v = a ? a[i + 1] / 255 : 0.06, h = Math.max(1, Math.round(v * 13)); g.fillRect(i * 4, 14 - h, 3, h); }
}
function dockSyncSliders() { const A = DOCK.MW.AU; dk('vStreet').value = A.vol.street * 100; dk('vMusic').value = A.vol.music * 100; dk('vAmb').value = A.vol.amb * 100; dk('vVinyl').value = A.vol.vinyl * 100; }
function dockInit(MW, opts) {
  opts = opts || {}; DOCK.MW = MW; DOCK.onPlay = opts.onPlay || null; DOCK.onChange = opts.onChange || null; DOCK.remoteDoc = opts.remoteDoc || null;
  dockLoadPrefs(MW); dockSyncSliders();
  if (MW.AU.playing || (MW.YTS && MW.YTS.on)) dk('hint').classList.add('gone');                      // music already running (entered from the gallery): no "tap to play" bubble
  const A = MW.AU, ch = () => { dockUpdate(); if (DOCK.onChange) DOCK.onChange(); };
  dk('play').onclick = () => { dk('hint').classList.add('gone'); if (DOCK.onPlay) DOCK.onPlay(); if (MW.YTS.on) { MW.ytToggle(); return; } if (A.playing) MW.audioPause(); else MW.audioPlay(); ch(); };
  dk('prev').onclick = () => { if (MW.YTS.on) MW.ytNext(-1); else MW.nextTrack(-1); ch(); dockSavePrefs(); };
  dk('next').onclick = () => { if (MW.YTS.on) MW.ytNext(1); else MW.nextTrack(1); ch(); dockSavePrefs(); };
  dk('ytGo').onclick = async () => { dk('hint').classList.add('gone'); if (DOCK.onPlay) DOCK.onPlay(); await MW.ytLoad(dk('ytUrl').value); ch(); };
  dk('ytUrl').addEventListener('keydown', e => { if (e.key === 'Enter') dk('ytGo').click(); });
  dk('ytOff').onclick = () => { MW.ytOff(); ch(); };
  try { dk('ytUrl').value = localStorage.getItem('saigonlofi-yt') || ''; } catch (e) { }
  lwExtrasInit(MW, () => { ch(); dockSavePrefs(); });
  dk('more').onclick = () => { const p = dk('panel'); p.hidden = !p.hidden; dk('more').setAttribute('aria-expanded', !p.hidden); };
  dk('streetOn').onclick = () => { A.streetOn = !A.streetOn; if (MW.setVol) MW.setVol(); ch(); dockSavePrefs(); };
  dk('vStreet').oninput = e => { A.vol.street = e.target.value / 100; if (MW.setVol) MW.setVol(); dockSavePrefs(); };
  for (const [id, k] of [['vMusic', 'music'], ['vAmb', 'amb'], ['vVinyl', 'vinyl']]) dk(id).oninput = e => { A.vol[k] = e.target.value / 100; if (MW.setVol) MW.setVol(); if (k === 'music') MW.ytVolume(A.vol.music); if (DOCK.onPlay && e.target.value > 0) DOCK.onPlay(); dockSavePrefs(); };
  dockUpdate();
}
