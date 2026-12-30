'use strict';
// ===== Sài Gòn Lofi — generative lofi music + ambience (WebAudio, no samples) =====
const AU = { ctx: null, playing: false, track: 0, cat: 'all', list: 'lofi', lofiPos: null, sched: {}, mute: { music: false, amb: false }, vol: { music: 0.7, amb: 0.5, vinyl: 0.35, street: 0.4 }, streetOn: true, next: 0, bar: 0, timer: null, level: 0 };
// three layers with their own volume and mute: music (the band or YouTube, plus the vinyl), ambience (AU.amb: the world's nature beds) and events (AU.str: the
// world's street/settlement sounds, switched by streetOn). Playlists: 'lofi' (TRACKS, shared by every world) and 'chip' (the 8-bit Tây Du Ký suite, js/chip.js, offered only in Tây Du Ký).
const curTracks = () => (AU.list === 'chip' && typeof CHIP !== 'undefined' ? CHIP.tracks : TRACKS);
const musicLevel = () => (AU.mute.music ? 0 : AU.vol.music);
const QUAL = { M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], m9: [0, 3, 7, 10, 14], M9: [0, 4, 7, 11, 14], 6: [0, 4, 7, 9] };
const LIVE_TRACKS = [
  { name: 'Cà phê sữa đá', bpm: 72, key: 53, min: 0, prog: [[53, 'M7'], [52, 'm7'], [50, 'm7'], [48, 'M7']] },
  { name: 'Mưa Sài Gòn', bpm: 66, key: 57, min: 1, prog: [[57, 'm9'], [53, 'M7'], [48, 'M7'], [55, '7']] },
  { name: 'Xích lô chiều', bpm: 78, key: 48, min: 0, prog: [[50, 'm7'], [55, '7'], [48, 'M7'], [57, 'm7']] },
  { name: 'Hẻm nhỏ', bpm: 70, key: 51, min: 0, prog: [[51, 'M7'], [48, 'm7'], [56, 'M7'], [58, '7']] },
  { name: 'Đèn đường khuya', bpm: 62, key: 49, min: 0, prog: [[49, 'M9'], [58, 'm7'], [54, 'M7'], [56, '7']] },
  { name: 'Sáng chợ Bến Thành', bpm: 84, key: 55, min: 0, prog: [[55, 'M7'], [52, 'm7'], [48, 'M9'], [50, '7']] }
];
// The shared playlist: the recorded library (js/library.js, audio files) and, after it, the six live-synthesized pieces above. Once there is a recorded library the
// live pieces are only a safety net (fb): they play when no recording can be loaded, are never counted with the songs and give way as soon as one loads again.
const LIB = typeof LIBRARY !== 'undefined' ? LIBRARY : [];
const TRACKS = LIB.concat(LIVE_TRACKS.map((k, i) => ({ id: 'live-' + i, title: k.name, nameKey: 'track.' + i, artist: 'Lofi Worlds', lang: null, vocal: false, genre: ['lofi'], mood: i === 1 ? ['rain'] : i === 4 ? ['night'] : [], live: true, fb: LIB.length > 0, ...k })));
const DECK = { d: [], live: null, recue: false, fails: 0, downTill: 0 };
const RETRY_BAD = 600e3, RETRY_DOWN = 60e3, FADE = 3, REF_LUFS = -20;   // ms before a broken file / a lost connection is tried again; crossfade (s); loudness every recording is played at
// the queue: indices of the playable tracks of the chosen category (files that failed to load are left out, so they never count as tracks)
function trackQueue(cat) {
  const now = Date.now(), c = TRACK_CATS.find(x => x.id === (cat || AU.cat)) || TRACK_CATS[0], q = [];
  if (now >= DECK.downTill) TRACKS.forEach((k, i) => { if (!k.fb && !(k.bad > now) && c.test(k)) q.push(i); });
  if (!q.length && !cat) TRACKS.forEach((k, i) => { if (k.live && (!k.bad)) q.push(i); });
  return q;
}
const trackCats = () => TRACK_CATS.filter(c => TRACKS.some(k => !k.fb && c.test(k)));   // only categories that have tracks
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function noiseBuf(sec, fn) { const c = AU.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn ? fn(i, d) : Math.random() * 2 - 1; return b; }
function audioInit() {
  if (AU.ctx) return; const c = AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
  AU.master = c.createGain(); AU.master.gain.value = 0.9; AU.master.connect(c.destination);
  AU.mus = c.createGain(); AU.amb = c.createGain(); AU.vin = c.createGain(); AU.str = c.createGain();
  // tape path: gentle low-pass + slow wow
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.Q.value = 0.4;
  const dl = c.createDelay(0.05); dl.delayTime.value = 0.012; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.33; lg.gain.value = 0.0016; lfo.connect(lg); lg.connect(dl.delayTime); lfo.start();
  AU.bus = c.createGain(); AU.bus.connect(lp); lp.connect(dl); dl.connect(AU.mus); AU.mus.connect(AU.master); AU.amb.connect(AU.master); AU.vin.connect(AU.master); AU.str.connect(AU.master);
  AU.rec = c.createGain(); AU.rec.connect(AU.mus);   // recorded songs skip the band's tape filter
  AU.an = c.createAnalyser(); AU.an.fftSize = 64; AU.mus.connect(AU.an);
  AU.white = noiseBuf(2);
  // vinyl crackle
  const cr = noiseBuf(4, () => Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.9 : (Math.random() * 2 - 1) * 0.018), s = c.createBufferSource(); s.buffer = cr; s.loop = true; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; s.connect(hp); hp.connect(AU.vin); s.start();
  // ambience beds: rain, wind, city hum, cicadas
  const bed = (type, f, q, dest) => { const n = c.createBufferSource(); n.buffer = AU.white; n.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.5; const g = c.createGain(); g.gain.value = 0; n.connect(fl); fl.connect(g); g.connect(dest || AU.amb); n.start(); return { g, fl }; };
  AU.rainBed = bed('bandpass', 2600, 0.35); AU.windBed = bed('lowpass', 420, 0.9); AU.humBed = bed('lowpass', 150, 0.6, AU.str); AU.murBed = bed('bandpass', 720, 1.1, AU.str); AU.cicBed = bed('bandpass', 5200, 9);
  const tr = c.createOscillator(), tg = c.createGain(); tr.type = 'square'; tr.frequency.value = 19; tg.gain.value = 0; tr.connect(tg); tr.start(); AU.cicTrem = tg;
  setVol(); AU.ambT = 1;
}
function setVol() { if (typeof YTS !== 'undefined' && YTS.on && typeof ytVolume === 'function') ytVolume(musicLevel()); if (!AU.ctx) return; const t = AU.ctx.currentTime; AU.mus.gain.setTargetAtTime(musicLevel() * 0.85, t, 0.05); AU.amb.gain.setTargetAtTime(AU.mute.amb ? 0 : AU.vol.amb * 0.9, t, 0.05); AU.vin.gain.setTargetAtTime(AU.playing && !AU.mute.music ? AU.vol.vinyl * 0.5 : 0, t, 0.1); AU.str.gain.setTargetAtTime(AU.streetOn ? AU.vol.street * 1.1 : 0, t, 0.15); }
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(type, f, t, a, peak, d, dest, det, bend) { const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(bend ? f * bend : f, t); if (bend) o.frequency.exponentialRampToValueAtTime(f, t + 0.09); if (det) o.detune.value = det; env(g, t, a, peak, d); o.connect(g); g.connect(dest || AU.bus); o.start(t); o.stop(t + a + d + 0.05); return o; }
function nz(t, d, peak, type, f, dest) { const c = AU.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.white; fl.type = type; fl.frequency.value = f; env(g, t, 0.002, peak, d); s.connect(fl); fl.connect(g); g.connect(dest || AU.bus); s.start(t, Math.random()); s.stop(t + d + 0.05); }
const vKeys = (m, t, d, v) => { const f = mtof(m); tone('sine', f, t, 0.012, 0.11 * v, d); tone('triangle', f, t, 0.012, 0.045 * v, d * 0.6, null, 6); tone('sine', f * 2, t, 0.005, 0.02 * v, 0.25); };
const vBass = (m, t, d) => { tone('sine', mtof(m), t, 0.015, 0.26, d); tone('triangle', mtof(m), t, 0.01, 0.07, d * 0.5); };
const vPluck = (m, t, v) => { tone('triangle', mtof(m), t, 0.004, 0.11 * v, 0.7, null, 0, chance(0.35) ? 0.94 : 0); tone('sine', mtof(m) * 2, t, 0.003, 0.03 * v, 0.3); };
const vKick = t => { const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13); env(g, t, 0.004, 0.5, 0.26); o.connect(g); g.connect(AU.bus); o.start(t); o.stop(t + 0.4); };
const vSnare = t => { nz(t, 0.16, 0.16, 'bandpass', 1900); tone('triangle', 190, t, 0.002, 0.07, 0.1); };
const vHat = (t, v) => nz(t, 0.045, 0.05 * v, 'highpass', 7000);
function scheduleBar(t0) {
  const tr = TRACKS[AU.track], seed = LIVE_TRACKS.findIndex(k => k.name === tr.name), beat = 60 / tr.bpm, bar = AU.bar, ch = tr.prog[bar % tr.prog.length], notes = QUAL[ch[1]].map(i => ch[0] + i), R = mulberry32(seed * 977 + (bar % 8) * 31 + ((bar / 8) | 0) * 7), sw = beat * 0.16;
  const fill = (bar % 8) === 7, intro = bar < 2;
  notes.forEach((n, i) => vKeys(n + 12 - (n + 12 > 72 ? 12 : 0), t0 + i * 0.022, beat * 3.4, 1));
  if (R() < 0.6) notes.slice(1).forEach((n, i) => vKeys(n + 12, t0 + beat * 2.5 + i * 0.02, beat * 1.3, 0.6));
  vBass(ch[0] - 12, t0, beat * 1.8); if (R() < 0.8) vBass(ch[0] - 12 + (R() < 0.3 ? 7 : 0), t0 + beat * 2.5, beat * 1.2);
  if (!intro) { vKick(t0); vKick(t0 + beat * 2.5); if (R() < 0.3) vKick(t0 + beat * 1.5 + sw); vSnare(t0 + beat); vSnare(t0 + beat * 3); if (fill) vSnare(t0 + beat * 3.5 + sw); for (let i = 0; i < 8; i++) if (R() < 0.86) vHat(t0 + i * beat / 2 + (i % 2 ? sw : 0), i % 2 ? 0.6 : 1); }
  // pentatonic lead, đàn tranh-ish pluck
  const pent = (tr.min ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]).map(i => tr.key + 12 + i), mel = (bar % 4) < 2 || R() < 0.35;
  if (mel && bar >= 2) { let deg = Math.floor(R() * 5), t = t0 + (R() < 0.5 ? 0 : beat * 0.5); while (t < t0 + beat * 3.8) { deg = clamp(deg + Math.floor(R() * 5) - 2, 0, 9); const n = pent[deg % 5] + (deg >= 5 ? 12 : 0); vPluck(n, t + (R() < 0.5 ? sw : 0), 0.7 + R() * 0.5); t += beat * sp(R, [0.5, 0.5, 1, 1, 1.5, 2]); } }
  AU.bar++; return beat * 4;
}
function schedule() { if (!AU.playing) return; const c = AU.ctx; if (typeof YTS !== 'undefined' && YTS.on) { deckHold(); AU.next = c.currentTime + 0.15; return; }
  if (AU.list === 'lofi') { const k = TRACKS[AU.track]; if (k.src) { deckTick(); AU.next = c.currentTime + 0.15; return; } if (k.fb && Date.now() >= DECK.downTill && trackQueue().some(i => TRACKS[i].src)) { nextTrack(1); return; } }
  deckHold(); const bar = AU.list === 'chip' && typeof chipBar === 'function' ? chipBar : scheduleBar; while (AU.next < c.currentTime + 0.35) { const L = AU.list; AU.next += bar(Math.max(AU.next, c.currentTime + 0.03)); AU.played = (AU.played || 0) + 1; AU.sched[L] = (AU.sched[L] || 0) + 1; } }   // played / sched: bars scheduled since the page loaded, in total and per playlist (never reset)
// ---- recorded songs: two <audio> decks on the one AudioContext, so songs crossfade; same player, same music layer (volume, mute, meter) as the live band
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
const LW_ROOT = (() => { try { return new URL('../', document.currentScript.src).href; } catch (e) { return ''; } })();   // files are named from the repository root, whichever world page loaded this script
function deckInit() {
  while (DECK.d.length < 2) {
    const el = new Audio(), g = AU.ctx.createGain(), d = { el, g, i: -1, on: false, since: 0, stop: 0 }; el.preload = 'auto'; g.gain.value = 0; AU.ctx.createMediaElementSource(el).connect(g); g.connect(AU.rec);
    el.addEventListener('error', () => { if (d.i >= 0) deckFail(d); }); el.addEventListener('ended', () => { if (d === DECK.live && d.on && d.i >= 0) nextTrack(1); });
    el.addEventListener('playing', () => { if (d.i < 0) return; if (d !== DECK.live || !d.on) { if (!d.stop) el.pause(); return; } DECK.fails = 0; TRACKS[d.i].bad = 0; deckFade(d, deckGain(d.i), d.cueFade); });
    DECK.d.push(d); el.src = SILENT; const p = el.play(); if (p) p.then(() => { if (d.i < 0) el.pause(); }).catch(() => { });   // the first Play is a user gesture: phones then allow this deck to start the next song by itself
  }
}
const deckGain = i => Math.min(1.6, Math.pow(10, (REF_LUFS - (TRACKS[i].lufs === undefined ? REF_LUFS : TRACKS[i].lufs)) / 20));
function deckFade(d, to, sec) { const t = AU.ctx.currentTime, p = d.g.gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + sec); }
function deckOut(d, sec) { if (!d.on) return; d.on = false; deckFade(d, 0, sec); clearTimeout(d.stop); d.stop = setTimeout(() => { d.stop = 0; if (!d.on) d.el.pause(); }, sec * 1000 + 60); }
function deckLoad(d, i) { clearTimeout(d.stop); d.stop = 0; d.on = false; d.el.pause(); d.g.gain.cancelScheduledValues(0); d.g.gain.value = 0; d.i = i; d.el.src = LW_ROOT + TRACKS[i].src; }
function deckOn(d, sec) { d.on = true; clearTimeout(d.stop); d.stop = 0; d.cueFade = sec; d.since = Date.now(); if (!d.el.paused) deckFade(d, deckGain(d.i), sec); const p = d.el.play(); if (p) p.catch(e => { if (e.name === 'NotAllowedError' && d === DECK.live) audioPause(); }); }   // refused by the browser: show it as paused, not as playing
function deckHold() { if (DECK.live) deckOut(DECK.live, 0.4); }   // pause, YouTube or the 8-bit suite: the song keeps its place
function deckTick() {
  deckInit(); const old = DECK.live, i = AU.track, now = Date.now();
  if (!old || old.i !== i || DECK.recue) {
    const d = DECK.d.find(x => x !== old), left = old && old.on ? old.el.duration - old.el.currentTime : 0, sec = left > 0 && left <= FADE + 0.5 ? Math.max(0.3, left - 0.1) : 0.7; DECK.recue = false;
    if (d.i !== i || d.el.error || d.el.currentTime > 0.05) deckLoad(d, i);
    if (old) deckOut(old, sec); DECK.live = d; deckOn(d, old ? sec : 0.4); return;
  }
  if (!old.on) { deckOn(old, 0.4); return; }
  if (old.el.readyState >= 3) old.since = now; else if (now - old.since > 15000) { deckFail(old); return; }   // stalled for 15 s
  const left = old.el.duration - old.el.currentTime; if (!(left < 25)) return;
  if (left <= FADE) { nextTrack(1); return; }
  const q = trackQueue(), n = q[(q.indexOf(i) + 1) % q.length], sp = DECK.d.find(x => x !== old); if (n !== undefined && TRACKS[n].src && sp.i !== n && !sp.on && !sp.stop) deckLoad(sp, n);   // the next song is ready before this one ends
}
function deckFail(d) {   // a file that cannot be loaded or played leaves the queue; three in a row mean the connection is gone: the live band covers for a minute
  const k = TRACKS[d.i], live = d === DECK.live; if (k.bad > Date.now()) return; k.bad = Date.now() + RETRY_BAD; console.warn('Lofi radio: could not play ' + k.src); d.el.pause(); d.on = false; d.i = -1; if (!live) return;
  DECK.live = null; if (++DECK.fails >= 3) { DECK.fails = 0; DECK.downTill = Date.now() + RETRY_DOWN; TRACKS.forEach(x => { x.bad = 0; }); } nextTrack(1);
}
// choose a category: the song playing goes on if it belongs to it, otherwise the next one that does takes over
function setCategory(id) {
  if (!TRACK_CATS.some(c => c.id === id)) return; AU.cat = id; if (typeof YTS !== 'undefined' && YTS.on) ytOff(); leaveExclusive();
  if (!trackQueue().includes(AU.track)) nextTrack(1);
}
function radioRestore(st) {   // the saved song (by id, so it survives changes of the library) and category
  if (st.cat && trackCats().some(c => c.id === st.cat)) AU.cat = st.cat; const i = st.tid ? TRACKS.findIndex(k => k.id === st.tid) : -1; if (i >= 0) AU.track = i; else if (st.track !== undefined) AU.track = Math.max(0, st.track | 0) % TRACKS.length;
  const q = trackQueue(); if (!q.includes(AU.track)) AU.track = q.find(i => i > AU.track) ?? q[0];
}
const radioPrefs = () => ({ track: lofiTrack(), tid: TRACKS[lofiTrack()].id, cat: AU.cat });
function audioPlay() { audioInit(); const c = AU.ctx; if (c.state === 'suspended') c.resume(); AU.playing = true; AU.next = c.currentTime + 0.08; AU.bar = 0; clearInterval(AU.timer); AU.timer = setInterval(schedule, 90); schedule(); setVol(); }
function audioPause() { AU.playing = false; clearInterval(AU.timer); if (AU.ctx) deckHold(); setVol(); }
function nextTrack(d) {
  if (AU.list === 'chip') { const n = curTracks().length; AU.track = (AU.track + d + n) % n; }
  else { const q = trackQueue(), at = q.indexOf(AU.track), n = q.length; AU.track = at >= 0 ? q[(at + d + n) % n] : d > 0 ? q.find(i => i > AU.track) ?? q[0] : q.filter(i => i < AU.track).pop() ?? q[n - 1]; DECK.recue = !!TRACKS[AU.track].src; }
  AU.bar = 0; if (typeof CHIP !== 'undefined') { CHIP.st = null; CHIP.want = null; } if (AU.ctx) AU.next = AU.ctx.currentTime + 0.25;
}
// switch playlist ('lofi' | 'chip'); the new list starts at its first track on the next bar (the music keeps playing, it is never paused by this)
// The shared playlist is 'lofi' (every world). 'chip', the 8-bit Tây Du Ký suite, is Tây Du Ký's exclusive playlist: it temporarily replaces Lofi in the same
// player (one stream: the new playlist starts when the bar already scheduled ends) and is never saved. Switching to it remembers Lofi's track and bar;
// leaveExclusive() (called by the gallery whenever Tây Du Ký is left) returns to Lofi at that place.
function setPlaylist(name, track) {
  if (name !== 'lofi' && name !== 'chip') return; if (name === 'chip' && typeof CHIP === 'undefined') return; if (name === AU.list && track === undefined) return;
  if (AU.list === 'lofi' && name === 'chip') AU.lofiPos = { track: AU.track, bar: AU.bar };
  AU.list = name;
  if (name === 'lofi' && track === undefined && AU.lofiPos) { AU.track = AU.lofiPos.track % TRACKS.length; AU.bar = AU.lofiPos.bar; AU.lofiPos = null; }
  else { AU.track = (track | 0) % curTracks().length; AU.bar = 0; }
  if (typeof CHIP !== 'undefined') { CHIP.st = null; CHIP.want = null; } if (AU.ctx) AU.next = Math.max(AU.next, AU.ctx.currentTime + 0.12);
}
function leaveExclusive() { if (AU.list === 'chip') setPlaylist('lofi'); }
const lofiTrack = () => (AU.list === 'chip' && AU.lofiPos ? AU.lofiPos.track : AU.track);   // what is saved: always the shared playlist's track
function setMute(layer, on) { if (layer in AU.mute) AU.mute[layer] = !!on; setVol(); }
// ambience follows the scene; called every frame
function ambTick(dt) {
  if (!AU.ctx || AU.ctx.state !== 'running') return; const c = AU.ctx, t = c.currentTime, day = G.hour > 5.5 && G.hour < 18.5, on = AU.playing ? 1 : 0;
  AU.rainBed.g.gain.setTargetAtTime(on * (G.season === 'winter' ? 0 : G.rain) * 0.3, t, 0.4);
  AU.windBed.g.gain.setTargetAtTime(on * (0.03 + G.gust * 0.3 + (G.windy ? 0.07 : 0)), t, 0.3); AU.windBed.fl.frequency.setTargetAtTime(320 + G.gust * 700, t, 0.3);
  AU.humBed.g.gain.setTargetAtTime(on * (G.era === 3 ? 0.07 : 0.11) * (day ? 1 : 0.5), t, 1);
  AU.murBed.g.gain.setTargetAtTime(on * Math.min(1, SIM.peds.length / 55) * 0.05 * (day ? 1 : 0.4) * (1 - Math.min(1, G.rain)), t, 1);
  AU.strT = (AU.strT === undefined ? 3 : AU.strT) - dt; if (AU.strT <= 0) { AU.strT = rr(4, 11); if (on && AU.streetOn) streetEvent(); }
  AU.cicBed.g.gain.setTargetAtTime(on * (G.season === 'summer' && day && G.rain < 0.1 ? 0.016 + (G.hot ? 0.012 : 0) : 0), t, 1);
  AU.ambT -= dt; if (AU.ambT > 0 || !on) return; AU.ambT = rr(1.2, 5);
  if (day && G.rain < 0.2 && G.season !== 'winter') { const n = ri(2, 5), f0 = rr(2600, 4200); for (let i = 0; i < n; i++) { const o = c.createOscillator(), g = c.createGain(), tt = t + i * rr(0.07, 0.13); o.frequency.setValueAtTime(f0 * rr(0.9, 1.2), tt); o.frequency.exponentialRampToValueAtTime(f0 * rr(1.2, 1.6), tt + 0.05); env(g, tt, 0.006, 0.02, 0.07); o.connect(g); g.connect(AU.amb); o.start(tt); o.stop(tt + 0.15); } }
  else if (!day && G.rain < 0.2 && G.season !== 'winter') { for (let i = 0; i < 4; i++) { const o = c.createOscillator(), g = c.createGain(), tt = t + i * 0.085; o.frequency.value = 4300; env(g, tt, 0.004, 0.012, 0.04); o.connect(g); g.connect(AU.amb); o.start(tt); o.stop(tt + 0.1); } }
}
// every street sound comes from somewhere: its own distance (level and dullness) and side, through a soft low-pass that takes the edge off the raw waves
function streetOut(k) { const c = AU.ctx, far = Math.random(), f = c.createBiquadFilter(), g = c.createGain(), bright = k === 'bell' || k === 'cup' || k === 'kenh'; f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = (bright ? 7000 : 2400) * (1 - 0.6 * far); g.gain.value = 1 - 0.5 * far; f.connect(g);
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = (Math.random() * 2 - 1) * 0.7; g.connect(p); p.connect(AU.str); } else g.connect(AU.str); return f; }
function sfx(k) {
  if (!AU.ctx || !AU.playing || AU.ctx.state !== 'running') return; const c = AU.ctx, t = c.currentTime + 0.01, d = (k === 'thunder' || k === 'gust' || k === 'plane') ? AU.amb : streetOut(k), v = 0.94 + Math.random() * 0.12;   // v: no two horns, bells or doors are quite the same
  if (k === 'beep') { tone('triangle', 620 * v, t, 0.012, 0.018, 0.09, d); tone('sine', 1240 * v, t, 0.012, 0.005, 0.07, d); if (Math.random() < 0.6) tone('triangle', 620 * v, t + 0.15, 0.012, 0.015, 0.1, d); }
  else if (k === 'horn') { const h = 0.16 + Math.random() * 0.16; tone('sawtooth', 392 * v, t, 0.03, 0.012, h, d); tone('sawtooth', 494 * v, t, 0.03, 0.010, h, d, 5); }
  else if (k === 'bell') { tone('sine', 2350 * v, t, 0.002, 0.026, 0.6, d); tone('sine', 2350 * 2.76 * v, t, 0.002, 0.006, 0.22, d); tone('sine', 2350 * v, t + 0.14 + Math.random() * 0.06, 0.002, 0.02, 0.6, d); }
  else if (k === 'vend') { nz(t, 0.09, 0.2, 'lowpass', 500, d); nz(t + 0.16, 0.12, 0.22, 'lowpass', 320, d); }
  else if (k === 'door') { nz(t, 0.08, 0.14, 'lowpass', 380, d); }
  else if (k === 'moto') { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(62 * v, t); o.frequency.linearRampToValueAtTime((105 + Math.random() * 35) * v, t + 0.9); f.type = 'lowpass'; f.frequency.value = 380 + Math.random() * 220; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.15); g.gain.linearRampToValueAtTime(0.0001, t + 1.2); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + 1.3); }
  else if (k === 'kenh') { for (let i = 0; i < 3; i++) { tone('triangle', 1568, t + i * 0.19, 0.003, 0.03, 0.12, d); tone('triangle', 2093, t + i * 0.19 + 0.07, 0.003, 0.02, 0.1, d); } }
  else if (k === 'ev') { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(320, t); o.frequency.linearRampToValueAtTime(520, t + 1.1); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.016, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 1.4); o.connect(g); g.connect(d); o.start(t); o.stop(t + 1.5); }
  else if (k === 'cup') { for (let i = 0; i < 2; i++) { const f = 2900 + Math.random() * 900; tone('sine', f, t + i * 0.11, 0.001, 0.014, 0.18, d); tone('sine', f * 2.4, t + i * 0.11, 0.001, 0.004, 0.08, d); } }   // a cup set down on a café table
  else if (k === 'thunder') { nz(t, 1.6, 0.3, 'lowpass', 140, d); nz(t + 0.25, 1.1, 0.16, 'lowpass', 90, d); }
  else if (k === 'gust') { nz(t, 1.3, 0.05, 'bandpass', 500, d); }
  else if (k === 'plane') { nz(t, 3.5, 0.03, 'lowpass', 260, d); }
}
function vizLevel() { if (!AU.an || !AU.playing) return null; const a = new Uint8Array(AU.an.frequencyBinCount); AU.an.getByteFrequencyData(a); return a; }

// era-flavoured street ambience: vendor bells and cyclo bells in the 90s, engines in the 2000s, near-silent EVs today
function streetEvent() { const e = G.era, r = Math.random(); if (Math.random() < 0.14 && G.hour > 6 && G.hour < 22 && G.rain < 0.3) { sfx('cup'); return; } if (e <= 1 && r < 0.35) sfx('kenh'); else if (e === 0 && r < 0.55) sfx('bell'); else if (e === 3) sfx(r < 0.55 ? 'ev' : r < 0.8 ? 'door' : 'beep'); else sfx(r < 0.6 ? 'moto' : r < 0.85 ? 'beep' : 'door'); }
