'use strict';
// ===== Lofi Worlds — "8-bit Tây Du Ký": an original chiptune suite (WebAudio synthesis, no samples, no recordings) =====
// An original composition in homage to the spirit of the 1986 Journey to the West television music (the famous opening, 云宫迅音 by Xu Jingqing):
// a driving sixteenth-note synthesizer ostinato, a bold pentatonic lead that soars and scoops like an erhu, parallel fourths, woodblock and gong.
// No melody, harmony or recording of the original is used; this is not an official soundtrack. One theme, four arrangements (journey, temple,
// demon, celestial) so Tây Du Ký can follow the place being watched. Played by the shared Lofi Worlds radio (js/audio.js) on its own bus, so the
// lofi tape filter does not dull it. Voices: two pulse channels (12.5/25/50 % duty), a triangle bass, noise drums, woodblock, gong and an echo.
const CHIP = { tracks: [], st: null, want: null, bus: null, echo: null, fb: null, wet: null, waves: null, metal: null };
// ---------------------------------------------------------------- the theme (E minor pentatonic: E G A B D). Tokens: NOTE:len (sixteenths), -:len rest, ~ scoop up into the note
const MEL = {
  I: ['-:16', '-:16', '-:16', 'E5:1 G5:1 A5:1 B5:1 D6:1 E6:1 G6:2 -:8'],
  A: ['E5:2 E5:1 G5:1 A5:4 B5:2 A5:2 G5:2 E5:2', 'D5:2 E5:2 G5:4 -:2 E5:2 D5:2 B4:2', 'E5:2 E5:1 G5:1 A5:4 B5:2 D6:2 E6:2 D6:2', 'B5:6 A5:2 ~B5:8',
      'E6:2 D6:2 B5:2 D6:2 E6:4 G6:4', 'E6:2 D6:2 B5:2 A5:2 B5:4 -:4', 'A5:2 B5:2 D6:2 B5:2 A5:2 G5:2 E5:2 D5:2', 'E5:12 -:4'],
  B: ['B4:4 ~E5:8 D5:4', 'E5:4 G5:4 A5:8', '~B5:8 A5:4 G5:4', 'E5:12 -:4', 'D5:4 E5:4 G5:4 B5:4', '~A5:8 G5:4 E5:4', 'D5:4 E5:2 D5:2 B4:8', 'E5:16'],
  C: ['E6:1 D6:1 B5:1 A5:1 B5:2 E5:2 E6:1 D6:1 B5:1 A5:1 B5:2 E5:2', 'G5:1 A5:1 B5:1 D6:1 E6:2 D6:2 B5:4 -:4', 'D6:1 B5:1 A5:1 G5:1 A5:2 D5:2 D6:1 B5:1 A5:1 G5:1 A5:2 D5:2', 'E5:1 G5:1 A5:1 B5:1 D6:2 B5:2 A5:4 -:4',
      'E6:1 D6:1 B5:1 A5:1 B5:2 E5:2 E6:1 D6:1 B5:1 A5:1 B5:2 E5:2', 'G5:1 A5:1 B5:1 D6:1 E6:2 G6:2 E6:4 -:4', 'D6:1 B5:1 A5:1 G5:1 A5:2 D5:2 E5:1 G5:1 A5:1 B5:1 D6:2 E6:2', 'B5:4 A5:4 G5:4 D5:4']
};
const CHORD = { I: ['Em', 'Em', 'Em', 'Em'], A: ['Em', 'D', 'Em', 'B', 'C', 'D', 'Am', 'Em'], B: ['C', 'Em', 'G', 'Em', 'D', 'Am', 'G', 'Em'], C: ['Em', 'Em', 'D', 'D', 'C', 'C', 'B7', 'B7'] };
const CHORDS = { Em: [40, 43, 47], D: [38, 42, 45], C: [36, 40, 43], G: [43, 47, 50], Am: [45, 48, 52], B: [35, 39, 42], B7: [35, 39, 42, 45], Bb: [34, 38, 41] };   // bass-octave roots
const DRUM = {   // k kick, s snare, h hat, w woodblock (16 steps)
  I0: { h: 'x...x...x...x...', w: '......x.......x.' }, I1: { h: 'x.x.x.x.x.x.x.x.', w: '......x.......x.' },
  I2: { k: 'x...x...x...x...', h: 'x.x.x.x.x.x.x.x.', w: '......x.......x.' }, I3: { k: 'x...x...x...x...', s: '....x.x.xxxxxxxx', h: 'x.x.x.x.x.x.x.x.' },
  A: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', w: '.......x......x.' }, A7: { k: 'x.......x.x.....', s: '....x.......x.xx', h: 'x.x.x.x.x.x.x.x.' },
  B: { k: 'x...........x...', s: '........x.......', h: 'x...x...x...x...', w: 'x.......x.......' }, C: { k: 'x..x..x.x..x..x.', s: '....x..x....x.xx', h: 'xxxxxxxxxxxxxxxx' },
  T: { w: 'x...x...x...x...' }, D: { k: 'x.......x.......', h: '..x.......x.....', w: '.........x......' }, L: { k: 'x.......', h: '..x...x...x...x.' }
};
// arrangements: section order, tempo, voices; `dark` maps pitch classes for the demon arrangement (B -> Bb, D -> C: the same contour, a darker mode)
const ARR = [
  { name: ['Cân Đẩu Vân', 'Somersault Cloud'], bpm: 144, order: ['I', 'A', 'A2', 'B', 'C', 'A3', 'B2'], loopFrom: 1, lead: 'p25', oct: 0, arp: 'p12', bassMode: 'drive', echo: 0.12 },
  { name: ['Chuông Lôi Âm', 'Bells of Thunderclap'], bpm: 92, order: ['B', 'A', 'B2'], loopFrom: 0, lead: 'tri', oct: 12, arp: 'p50', bassMode: 'drone', echo: 0.3, bells: true, drums: 'T' },
  { name: ['Động Yêu Tinh', 'Demon Grotto'], bpm: 112, order: ['C', 'B', 'A'], loopFrom: 0, lead: 'p12', oct: -12, arp: 'p12', bassMode: 'pedal', echo: 0.22, dark: true, drums: 'D' },
  { name: ['Thiên Cung Rực Rỡ', 'Radiant Heavenly Palace'], bpm: 128, order: ['A2', 'B', 'C', 'A'], loopFrom: 0, lead: 'p25', oct: 0, arp: 'p12', bassMode: 'soft', echo: 0.34, sparkle: true, drums: 'L' }
];
CHIP.tracks = ARR.map(a => ({ name: a.name[0], names: a.name, bpm: a.bpm }));
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function chipParse(s) {   // -> [{ st, len, m, scoop }]
  const out = []; let st = 0;
  for (const tok of s.trim().split(/\s+/)) { const [n, l] = tok.split(':'), len = +l; if (n !== '-') { const sc = n[0] === '~', nn = sc ? n.slice(1) : n, m = 12 * (+nn.slice(-1) + 1) + NOTE[nn[0]] + (nn[1] === '#' ? 1 : nn[1] === 'b' ? -1 : 0); out.push({ st, len, m, scoop: sc }); } st += len; }
  return out;
}
const PARSED = {}; for (const k in MEL) PARSED[k] = MEL[k].map(chipParse);
const DARK = { 11: 10, 2: 0, 6: 5 };   // pitch class -> darker neighbour (B->Bb, D->C, F#->F)
const darken = m => { const pc = ((m % 12) + 12) % 12; return DARK[pc] !== undefined ? m - pc + DARK[pc] : m; };
function chipEnsure() {
  if (CHIP.bus || !AU.ctx) return; const c = AU.ctx;
  CHIP.bus = c.createGain(); CHIP.bus.gain.value = 0.45;   // matched by measurement to the loudness of the lofi tracks (about -32 dB RMS)
  CHIP.bus.connect(AU.mus); if (AU.an) CHIP.bus.connect(AU.an);
  CHIP.echo = c.createDelay(1.5); CHIP.fb = c.createGain(); CHIP.fb.gain.value = 0.3; CHIP.wet = c.createGain(); CHIP.wet.gain.value = 0;
  const elp = c.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 2600;
  CHIP.send = c.createGain(); CHIP.send.connect(CHIP.echo); CHIP.echo.connect(elp); elp.connect(CHIP.fb); CHIP.fb.connect(CHIP.echo); elp.connect(CHIP.wet); CHIP.wet.connect(CHIP.bus);
  const pulse = d => { const n = 40, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) { re[k] = Math.sin(2 * Math.PI * k * d) / (k * Math.PI); im[k] = (1 - Math.cos(2 * Math.PI * k * d)) / (k * Math.PI); } return c.createPeriodicWave(re, im); };
  CHIP.waves = { p12: pulse(0.125), p25: pulse(0.25), p50: pulse(0.5) };
  const L = 2048, b = c.createBuffer(1, L, c.sampleRate), d = b.getChannelData(0); let r = 1; for (let i = 0; i < L; i++) { if (i % 2 === 0) r = (r >> 1) | (((r ^ (r >> 6)) & 1) << 14); d[i] = (r & 1) ? 0.8 : -0.8; } CHIP.metal = b;   // short-mode LFSR noise clocked at half the sample rate: the metallic hat without the harsh top
}
// one voice: click-free envelope (5 ms attack, exponential release), optional scoop (erhu-like slide up a tone) and delayed vibrato on long notes
function chipNote(wave, m, t, dur, vol, o) {
  o = o || {}; const c = AU.ctx, osc = c.createOscillator(), g = c.createGain(), f = mtof(m);
  if (wave === 'tri') osc.type = 'triangle'; else if (wave === 'sine') osc.type = 'sine'; else osc.setPeriodicWave(CHIP.waves[wave]);
  if (o.scoop) { osc.frequency.setValueAtTime(f * 0.8909, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.075); } else osc.frequency.setValueAtTime(f, t);
  if (dur > 0.45 && o.vib !== false) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(0, t + 0.22); lg.gain.linearRampToValueAtTime(f * 0.011, t + Math.min(dur, 0.6)); l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.12); }
  const rel = o.rel || 0.03, sus = o.sus === undefined ? 0.72 : o.sus;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); if (sus < 1) g.gain.setTargetAtTime(vol * sus, t + 0.02, 0.09); g.gain.setTargetAtTime(0, t + Math.max(0.02, dur - 0.01), rel);
  osc.connect(g); g.connect(CHIP.bus); if (o.send) { const s = c.createGain(); s.gain.value = o.send; g.connect(s); s.connect(CHIP.send); }
  osc.start(t); osc.stop(t + dur + rel * 6 + 0.05);
}
function chipNoise(t, dur, vol, type, f, metal, q) {
  const c = AU.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = metal ? CHIP.metal : AU.white; s.loop = !!metal;
  fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.setTargetAtTime(0, t + 0.004, dur / 3);
  s.connect(fl); fl.connect(g); g.connect(CHIP.bus); s.start(t, metal ? 0 : Math.random()); s.stop(t + dur * 1.6 + 0.05);
}
const chipKick = (t, v) => { const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.09); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.42 * v, t + 0.003); g.gain.setTargetAtTime(0, t + 0.01, 0.05); o.connect(g); g.connect(CHIP.bus); o.start(t); o.stop(t + 0.35); };
const chipSnare = (t, v) => { chipNoise(t, 0.12, 0.16 * v, 'bandpass', 2200); chipNote('tri', 55, t, 0.05, 0.08 * v, { sus: 1, rel: 0.02 }); };
const chipHat = (t, v) => chipNoise(t, 0.04, 0.04 * v, 'bandpass', 7800, true, 0.9);
const chipWood = (t, v) => chipNote('p50', 83, t, 0.03, 0.04 * v, { sus: 1, rel: 0.012, vib: false });   // the woodblock (mõ) tick
function chipGong(t, v) { const c = AU.ctx; for (const [f, a, d] of [[98, 0.07, 2.6], [147.5, 0.035, 2.0], [233, 0.02, 1.4], [371, 0.012, 1.0]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * v, t + 0.02); g.gain.setTargetAtTime(0, t + 0.05, d / 3); o.connect(g); g.connect(CHIP.bus); const s = c.createGain(); s.gain.value = 0.4; g.connect(s); s.connect(CHIP.send); o.start(t); o.stop(t + d * 2); } chipNoise(t, 0.9, 0.03 * v, 'lowpass', 900); }
function chipBell(m, t, v) { for (const [r, a, d] of [[1, 0.03, 1.6], [2.76, 0.012, 0.9], [5.4, 0.006, 0.5]]) { const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = mtof(m) * r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * v, t + 0.004); g.gain.setTargetAtTime(0, t + 0.01, d / 3); o.connect(g); g.connect(CHIP.bus); const s = c.createGain(); s.gain.value = 0.5; g.connect(s); s.connect(CHIP.send); o.start(t); o.stop(t + d * 2); } }
// ---------------------------------------------------------------- the sequencer: one bar per call, returns the bar length in seconds
function chipState() { if (!CHIP.st || CHIP.st.track !== AU.track) CHIP.st = { track: AU.track, sec: 0, bar: 0, first: true }; return CHIP.st; }
function chipBar(t0) {
  chipEnsure(); const st = chipState(), A = ARR[AU.track] || ARR[0], step = 60 / A.bpm / 4, secName = A.order[st.sec], key = secName.replace(/\d$/, ''), vari = +(secName.slice(-1)) || 1, bi = st.bar;
  const c = AU.ctx, T = i => t0 + i * step;
  CHIP.fb.gain.setTargetAtTime(A.echo > 0.25 ? 0.38 : 0.26, t0, 0.2); CHIP.wet.gain.setTargetAtTime(A.echo, t0, 0.2); CHIP.echo.delayTime.setTargetAtTime(step * 3, t0, 0.05);
  const P = m => A.dark ? darken(m) : m, lead = PARSED[key][bi], chordName = A.dark && CHORD[key][bi] === 'B' || A.dark && CHORD[key][bi] === 'B7' ? 'Bb' : (A.dark && CHORD[key][bi] === 'D' ? 'C' : CHORD[key][bi]), ch = CHORDS[chordName];
  const energy = key === 'I' ? 0.8 : vari === 3 ? 1.12 : vari === 2 && key === 'B' ? 0.85 : 1;
  // lead (+ parallel fourths below from the second time through the A section, and in the celestial arrangement)
  const harm = (key === 'A' && vari >= 2) || A.sparkle || (key === 'C' && bi >= 4);
  for (const n of lead) {
    const m = P(n.m) + A.oct, d = n.len * step, v = (A.lead === 'tri' ? 0.16 : 0.055) * energy;
    chipNote(A.lead, m, T(n.st), d * 0.94, v, { scoop: n.scoop, send: 0.5, sus: A.lead === 'tri' ? 0.85 : 0.7 });
    if (harm) chipNote(A.lead === 'tri' ? 'p50' : 'p50', P(m - 5), T(n.st), d * 0.92, (A.lead === 'tri' ? 0.022 : 0.026) * energy, { scoop: n.scoop, send: 0.3, vib: false });
    if (A.bells && n.len >= 4) chipBell(m + 12, T(n.st), 0.9);
  }
  // the ostinato: rolling chord tones in sixteenths (the arrangement's driving engine), quieter in the lyrical B section
  const tones = ch.map(x => x + 24), roll = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3], pick = k => k < tones.length ? tones[k] : tones[k - tones.length] + 12;
  const arpV = (key === 'B' ? 0.012 : 0.018) * (A.bassMode === 'drone' ? 0.8 : 1), every = A.bassMode === 'drone' ? 2 : 1;
  if (!(key === 'I' && bi < 1)) for (let i = 0; i < 16; i += every) chipNote(A.arp, P(pick(roll[i])) + (A.sparkle ? 12 : 0), T(i), step * every * 0.8, arpV, { sus: 0.6, rel: 0.02, vib: false, send: A.sparkle ? 0.6 : 0.15 });
  // bass (triangle)
  const r = ch[0] + 12, fifth = ch[2] + 12;
  if (A.bassMode === 'drive' && key !== 'B') { const pat = [r, r, r + 12, r, fifth, r, r + 12, fifth]; if (!(key === 'I' && bi < 2)) pat.forEach((m, i) => chipNote('tri', P(m), T(i * 2), step * 1.8, 0.22, { sus: 0.8, rel: 0.02, vib: false })); }
  else if (A.bassMode === 'drive' || A.bassMode === 'soft') { chipNote('tri', P(r), T(0), step * 7.5, 0.2, { sus: 0.85, vib: false }); chipNote('tri', P(key === 'B' ? fifth : r + 12), T(8), step * 7.5, 0.18, { sus: 0.85, vib: false }); }
  else if (A.bassMode === 'drone') chipNote('tri', P(r), T(0), step * 15.5, 0.2, { sus: 0.9, vib: false });
  else { for (let i = 0; i < 4; i++) chipNote('tri', P(r) - 12 + (i === 3 ? 1 : 0), T(i * 4), step * 3.6, 0.24, { sus: 0.8, vib: false }); }   // demon: a pedal that leans a semitone up
  // drums
  const dk = A.drums ? A.drums : key === 'I' ? 'I' + bi : key === 'A' && bi === 7 ? 'A7' : key;
  const D = DRUM[dk] || DRUM.A, at = (p, i) => p && p[i % p.length] === 'x';
  for (let i = 0; i < 16; i++) { if (at(D.k, i)) chipKick(T(i), energy); if (at(D.s, i)) chipSnare(T(i), energy); if (at(D.h, i)) chipHat(T(i), i % 4 ? 0.6 : 1); if (at(D.w, i)) chipWood(T(i), 1); }
  if (bi === 0 && (key === 'A' && vari !== 2 || A.drums === 'T' || A.dark && key === 'C')) chipGong(T(0), A.dark ? 1.2 : 1);
  if (A.drums === 'T' && bi % 4 === 2) chipGong(T(8), 0.6);
  // advance: sections of 4 (intro) or 8 bars; the intro plays once, then the arrangement loops from loopFrom
  st.bar++; if (st.bar >= PARSED[key].length) { st.bar = 0; st.sec++; if (st.sec >= A.order.length) { st.sec = A.loopFrom; st.first = false; }
    if (CHIP.want !== null && CHIP.want !== AU.track) { AU.track = CHIP.want; CHIP.st = null; } }   // following the journey: change arrangement only between sections
  return step * 16;
}
// the length of one full pass of an arrangement (for tests and the status line): seconds
function chipLength(i) { const A = ARR[i]; let bars = 0; A.order.forEach((s, k) => { if (k >= A.loopFrom) bars += PARSED[s.replace(/\d$/, '')].length; }); return bars * 60 / A.bpm * 4; }
