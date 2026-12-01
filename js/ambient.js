'use strict';
// ===== Lofi Worlds — ambient soundscape engine (WebAudio synthesis, no samples) =====
// One instance per world, created on the Lofi Worlds radio's AudioContext (the gallery's when the world is framed). A world describes what is
// around the camera as a scene: bed levels (0..1), a drone pitch, reverb, and how often each spot sound may occur (per minute). The engine
// crossfades the beds (time constant ~2.5 s, so walking from a forest into a temple is a slow dissolve, never a cut), schedules spot sounds
// from a 200 ms timer with random timing, pan and pitch (never from a render loop), caps concurrent voices, and follows the radio like the other
// worlds: silent while the radio is paused or the world is hidden. Nature goes to the radio's Ambience layer (AU.amb), event cues to its
// Sounds layer (AU.str, the street/world switch). All nodes are created once, except short spot voices which stop themselves.
function lwAmbient(MW) {
  const S = { on: false, ctx: null, A: null, beds: {}, spots: {}, rate: {}, voices: 0, muted: false, scene: null, timer: null, sendAmt: 0.2, nature: true, stats: { spots: 0, capped: 0 } };
  // full-scale level of each bed: balanced by measurement against the lofi music at the default mix (ambience about 12-20 dB under the music; see docs/AUDIO.md)
  const BED_MAX = { wind: 0.2, air: 0.06, water: 0.09, roar: 0.12, rain: 0.05, insects: 0.018, night: 0.01, hum: 0.14, elec: 0.01, murmur: 0.08, fire: 0.12, drone: 0.035, shimmer: 0.014, chant: 0.02 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start() {
    if (S.on) return true;
    try {
      const A = S.A = MW.AU; if (!A.ctx) MW.audioInit(); const c = S.ctx = A.ctx; if (c.state === 'suspended') c.resume();
      S.out = c.createGain(); S.out.gain.value = 1; S.out.connect(A.amb); S.fx = c.createGain(); S.fx.gain.value = 1; S.fx.connect(A.str);
      // reverb: one convolver with a generated stereo tail (2.8 s), fed by sends; its return goes to the ambience layer
      const sr = c.sampleRate, len = Math.floor(sr * 2.8), ir = c.createBuffer(2, len, sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      S.rev = c.createConvolver(); S.rev.buffer = ir; S.revIn = c.createGain(); S.revIn.gain.value = 0.2; S.revIn.connect(S.rev); const rr = c.createGain(); rr.gain.value = 0.55; S.rev.connect(rr); rr.connect(S.out);
      const white = A.white, noise = (type, f, q) => { const n = c.createBufferSource(); n.buffer = white; n.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; n.connect(fl); n.start(0, Math.random() * 1.5); return { src: n, fl }; };
      const bed = (k, node, send) => { const g = c.createGain(); g.gain.value = 0; node.connect(g); g.connect(S.out); if (send) { const s = c.createGain(); s.gain.value = send; g.connect(s); s.connect(S.revIn); } S.beds[k] = { g, node }; return g; };
      // wind with slow gusts (an LFO on the filter)
      const w = noise('lowpass', 420, 0.9), wl = c.createOscillator(), wg = c.createGain(); wl.frequency.value = 0.07; wg.gain.value = 180; wl.connect(wg); wg.connect(w.fl.frequency); wl.start(); bed('wind', w.fl); S.beds.wind.fl = w.fl;
      bed('air', noise('bandpass', 3600, 0.6).fl); bed('water', noise('bandpass', 1150, 1.3).fl); bed('roar', noise('lowpass', 560, 0.6).fl); bed('rain', noise('bandpass', 2600, 0.4).fl);
      bed('hum', noise('lowpass', 140, 0.6).fl); bed('murmur', noise('bandpass', 680, 1.2).fl);
      // insects: a band of noise chopped by a fast square; crickets at night: a 4.3 kHz tone gated in chirps
      const ins = noise('bandpass', 5200, 9), it = c.createOscillator(), ig = c.createGain(); it.type = 'square'; it.frequency.value = 19; ig.gain.value = 0.5; const ia = c.createGain(); ia.gain.value = 0.5; it.connect(ig); ig.connect(ia.gain); ins.fl.connect(ia); it.start(); bed('insects', ia);
      const cr = c.createOscillator(), ca = c.createGain(), cg1 = c.createOscillator(), cg1g = c.createGain(), cg2 = c.createOscillator(), cg2g = c.createGain(); cr.frequency.value = 4300; ca.gain.value = 0; cg1.type = 'square'; cg1.frequency.value = 27; cg1g.gain.value = 0.5; cg2.type = 'square'; cg2.frequency.value = 1.3; cg2g.gain.value = 0.5; const cm = c.createGain(); cm.gain.value = 0.5;
      cg1.connect(cg1g); cg1g.connect(ca.gain); cr.connect(ca); ca.connect(cm); cg2.connect(cg2g); cg2g.connect(cm.gain); cr.start(); cg1.start(); cg2.start(); ca.gain.value = 0.5; bed('night', cm);
      // electric hum (mains and harmonics) for modern cities
      const em = c.createGain(); for (const [f, a] of [[60, 1], [120, 0.6], [180, 0.35], [240, 0.2]]) { const o = c.createOscillator(); o.frequency.value = f; const g = c.createGain(); g.gain.value = a; o.connect(g); g.connect(em); o.start(); } bed('elec', em);
      // fire: crackle impulses over a soft rumble (a 3 s loop of generated noise)
      const fl = Math.floor(sr * 3), fb = c.createBuffer(1, fl, sr), fd = fb.getChannelData(0); let k = 0; for (let i = 0; i < fl; i++) { if (Math.random() < 0.0016) k = 1; k *= 0.93; fd[i] = (Math.random() * 2 - 1) * (0.06 + 0.9 * k); }
      const fs = c.createBufferSource(); fs.buffer = fb; fs.loop = true; const ff = c.createBiquadFilter(); ff.type = 'highpass'; ff.frequency.value = 260; fs.connect(ff); fs.start(); bed('fire', ff);
      // drone: two detuned saws through a low-pass (a dark presence; its pitch follows the scene)
      const dm = c.createGain(), dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 320; dl.Q.value = 2; S.drOsc = []; for (const det of [-7, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55; o.detune.value = det; o.connect(dl); o.start(); S.drOsc.push(o); }
      const dlf = c.createOscillator(), dlg = c.createGain(); dlf.frequency.value = 0.05; dlg.gain.value = 120; dlf.connect(dlg); dlg.connect(dl.frequency); dlf.start(); dl.connect(dm); bed('drone', dm, 0.4);
      // shimmer: high partials with slow independent tremolos (celestial air), sent to the reverb
      const sm = c.createGain(); for (const f of [1318.5, 1975.5, 2637, 3520]) { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.frequency.value = f; g.gain.value = 0.5; l.frequency.value = rnd(0.05, 0.17); lg.gain.value = 0.5; l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(sm); o.start(); l.start(); } bed('shimmer', sm, 1.2);
      // chant: a low voice-like drone (saw through two formants) that swells slowly, sent to the reverb
      const ch = c.createGain(), co = c.createOscillator(); co.type = 'sawtooth'; co.frequency.value = 110; for (const [f, q, a] of [[560, 6, 1], [940, 7, 0.6]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = a; co.connect(b); b.connect(g); g.connect(ch); }
      const cl = c.createOscillator(), clg = c.createGain(); cl.frequency.value = 0.08; clg.gain.value = 0.45; const cc = c.createGain(); cc.gain.value = 0.55; cl.connect(clg); clg.connect(cc.gain); ch.connect(cc); co.start(); cl.start(); S.chOsc = co; bed('chant', cc, 1.4);
      S.on = true; S.timer = setInterval(tick, 200); return true;
    } catch (e) { console.warn('ambient start failed', e); return false; }
  }
  const audible = () => S.on && !S.muted && S.A.playing && S.ctx.state === 'running' && !document.hidden;
  // scene: { beds: {name: 0..1}, drone: Hz, chant: Hz, rev: 0..1, spots: {name: per minute}, tc: seconds }
  function scene(sc) {
    S.scene = sc; if (!S.on) return; const t = S.ctx.currentTime, tc = sc.tc || 2.5, on = audible() ? 1 : 0;
    for (const k in S.beds) S.beds[k].g.gain.setTargetAtTime(on * (sc.beds[k] || 0) * BED_MAX[k], t, tc);
    if (sc.drone) for (const o of S.drOsc) o.frequency.setTargetAtTime(sc.drone, t, 4);
    if (sc.chant) S.chOsc.frequency.setTargetAtTime(sc.chant, t, 4);
    S.revIn.gain.setTargetAtTime(0.06 + (sc.rev || 0) * 0.5, t, 2); S.sendAmt = sc.rev || 0; S.rate = sc.spots || {};
    if (sc.wind !== undefined && S.beds.wind.fl) S.beds.wind.fl.frequency.setTargetAtTime(sc.wind, t, 2);
  }
  function silence(on) { S.muted = !!on; if (!S.on) return; const t = S.ctx.currentTime; for (const k in S.beds) { S.beds[k].g.gain.cancelScheduledValues(t); S.beds[k].g.gain.setTargetAtTime(0, t, on ? 0.05 : 0.6); } if (!on && S.scene) scene(S.scene); }
  // the timer: re-applies the scene when the radio starts or stops, and rolls the dice for spot sounds (Poisson, per minute rates)
  let lastOn = false;
  function tick() {
    if (!S.on) return; const on = audible(); if (on !== lastOn) { lastOn = on; if (S.scene) scene(S.scene); } if (!on) return;
    for (const k in S.rate) { const r = S.rate[k]; if (r > 0 && Math.random() < r * 0.2 / 60) spot(k); }
  }
  // ---------------------------------------------------------------- spot sounds
  function out(pan, fx, send) {   // a voice's gain node, panned, to the ambience (or the Sounds layer for event cues), with an optional reverb send
    const c = S.ctx, g = c.createGain(); let n = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); n = p; }
    n.connect(fx ? S.fx : S.out); const s = send === undefined ? S.sendAmt : send; if (s > 0.02) { const sg = c.createGain(); sg.gain.value = s; n.connect(sg); sg.connect(S.revIn); } return g;
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(type, f0, f1, t, a, peak, d, pan, fx, send) { const c = S.ctx, o = c.createOscillator(), g = out(pan, fx, send); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, peak, d); o.connect(g); o.start(t); o.stop(t + a + d + 0.05); return o; }
  function nz(t, d, peak, type, f, pan, q, fx, send, a) { const c = S.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = out(pan, fx, send); s.buffer = S.A.white; fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7; env(g, t, a || 0.003, peak, d); s.connect(fl); fl.connect(g); s.start(t, Math.random()); s.stop(t + (a || 0.003) + d + 0.1); return fl; }
  const P = () => rnd(-0.85, 0.85);
  const LIB = {
    bird: t => { const f = rnd(2300, 4200), n = 2 + (Math.random() * 4 | 0), p = P(); for (let i = 0; i < n; i++) tone('sine', f * rnd(0.95, 1.15), f * rnd(1.2, 1.45), t + i * rnd(0.08, 0.13), 0.008, 0.016, 0.07, p); },
    songbird: t => { let f = rnd(1800, 2600); const p = P(); for (let i = 0; i < 6; i++) { const f2 = f * (Math.random() < 0.5 ? 1.12 : 0.89); tone('sine', f, f2, t + i * 0.16, 0.02, 0.012, 0.12, p); f = f2; } },
    owl: t => { const p = P(); tone('sine', 410, 370, t, 0.06, 0.02, 0.38, p); tone('sine', 400, 350, t + 0.6, 0.06, 0.018, 0.55, p); },
    crow: t => { const p = P(); for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) { const fl = nz(t + i * 0.42, 0.22, 0.03, 'bandpass', 950, p, 4, false, undefined, 0.02); fl.frequency.setValueAtTime(1100, t + i * 0.42); fl.frequency.linearRampToValueAtTime(760, t + i * 0.42 + 0.22); } },
    eagle: t => { tone('triangle', 2400, 1500, t, 0.05, 0.012, 0.9, P(), false, 0.4); },
    monkey: t => { const p = P(); for (let i = 0; i < 3 + (Math.random() * 4 | 0); i++) { const f = rnd(800, 1500); tone('triangle', f, f * rnd(1.3, 1.7), t + i * rnd(0.09, 0.15), 0.006, 0.02, 0.07, p); } },
    frog: t => { const p = P(), f = rnd(180, 260); for (let i = 0; i < 2; i++) { tone('square', f, f * 0.9, t + i * 0.18, 0.005, 0.008, 0.06, p); } },
    bell: t => { const f = rnd(180, 230), p = P() * 0.5; for (const [r, a, d] of [[1, 0.05, 4.5], [2.76, 0.018, 2.4], [5.4, 0.008, 1.2], [0.5, 0.025, 5]]) tone('sine', f * r, f * r * 0.998, t, 0.004, a, d, p, false, 0.8); },
    chimes: t => { const p = P(), base = [1318.5, 1568, 1760, 2093, 2349]; for (let i = 0; i < 3 + (Math.random() * 3 | 0); i++) { const f = base[Math.random() * base.length | 0]; tone('sine', f, f, t + i * rnd(0.12, 0.3), 0.003, 0.008, 1.4, p, false, 0.9); } },
    woodfish: t => { const p = P() * 0.4, n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) { nz(t + i * 0.42, 0.06, 0.05, 'bandpass', 820, p, 6, false, 0.6); tone('sine', 520, 480, t + i * 0.42, 0.002, 0.03, 0.08, p, false, 0.6); } },
    gong: t => { for (const [f, a, d] of [[98, 0.06, 4], [147.5, 0.03, 3], [233, 0.016, 2]]) tone('sine', f * 1.01, f, t, 0.03, a, d, 0, true, 0.8); },
    drip: t => { const f = rnd(1400, 2800), p = P(); tone('sine', f, f * 0.45, t, 0.002, 0.03, 0.09, p, false, 1); },
    whisper: t => { const p = P(), d = rnd(1.2, 2.4), fl = nz(t, d, 0.016, 'bandpass', 1800, p, 5, false, 0.9, 0.5); fl.frequency.setValueAtTime(rnd(900, 1400), t); fl.frequency.linearRampToValueAtTime(rnd(2200, 3200), t + d); },
    growl: t => { const c = S.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = out(P(), false, 0.5), f = rnd(55, 80); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.8, t + 1.3); fl.type = 'lowpass'; fl.frequency.value = 380; fl.Q.value = 3; env(g, t, 0.2, 0.03, 1.2); o.connect(fl); fl.connect(g); o.start(t); o.stop(t + 1.6); },
    roar: t => { const c = S.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = out(P() * 0.6, false, 0.6), f = rnd(70, 95); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.3, t + 0.5); o.frequency.linearRampToValueAtTime(f * 0.6, t + 2); fl.type = 'lowpass'; fl.frequency.value = 500; env(g, t, 0.25, 0.035, 1.9); o.connect(fl); fl.connect(g); o.start(t); o.stop(t + 2.4); nz(t, 2, 0.02, 'lowpass', 300, 0, 1, false, 0.5, 0.3); },
    howl: t => { const fl = nz(t, 3, 0.05, 'bandpass', 500, P(), 8, false, 0.4, 0.8); fl.frequency.setValueAtTime(400, t); fl.frequency.linearRampToValueAtTime(rnd(700, 950), t + 1.4); fl.frequency.linearRampToValueAtTime(380, t + 3.6); },
    firepop: t => { const p = P() * 0.5; for (let i = 0; i < 1 + (Math.random() * 3 | 0); i++) nz(t + i * rnd(0.03, 0.12), 0.03, 0.06, 'highpass', 1600, p, 0.7, false, 0); },
    splash: t => { const p = P(); nz(t, 0.35, 0.05, 'bandpass', 1500, p, 0.8, false, 0.2, 0.01); nz(t + 0.05, 0.6, 0.02, 'lowpass', 600, p, 0.7, false, 0.2); },
    rooster: t => { const c = S.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = out(P(), false, 0.2); o.type = 'sawtooth'; for (const [dt, f] of [[0, 600], [0.12, 900], [0.3, 1050], [0.7, 980], [1.0, 600]]) o.frequency.linearRampToValueAtTime(f, t + dt); fl.type = 'bandpass'; fl.frequency.value = 1500; fl.Q.value = 2; env(g, t, 0.05, 0.012, 1.0); o.connect(fl); fl.connect(g); o.start(t); o.stop(t + 1.2); },
    cow: t => { const c = S.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = out(P(), false, 0.2); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(115, t + 1.1); fl.type = 'bandpass'; fl.frequency.value = 600; fl.Q.value = 2; env(g, t, 0.15, 0.025, 1.0); o.connect(fl); fl.connect(g); o.start(t); o.stop(t + 1.4); },
    pig: t => { const p = P(); for (let i = 0; i < 2 + (Math.random() * 2 | 0); i++) { nz(t + i * 0.2, 0.12, 0.03, 'bandpass', 380, p, 4); tone('sawtooth', 120, 90, t + i * 0.2, 0.01, 0.01, 0.1, p); } },
    footsteps: t => { const p = P(); for (let i = 0; i < 4; i++) nz(t + i * 0.42, 0.05, 0.02, 'lowpass', 500, p, 0.7, false, 0); },
    hammer: t => { const p = P(), f = rnd(650, 900); for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) { tone('square', f, f * 0.85, t + i * 0.5, 0.001, 0.012, 0.05, p, true, 0.1); nz(t + i * 0.5, 0.04, 0.03, 'bandpass', 2200, p, 2, true, 0.1); } },
    wood: t => { const p = P(); for (let i = 0; i < 3; i++) nz(t + i * 0.33, 0.07, 0.04, 'bandpass', 600, p, 3, true, 0.1); },
    saw: t => { const p = P(); for (let i = 0; i < 4; i++) { const fl = nz(t + i * 0.5, 0.35, 0.018, 'bandpass', 2400, p, 3, true, 0.05, 0.12); fl.frequency.setValueAtTime(1900, t + i * 0.5); fl.frequency.linearRampToValueAtTime(2800, t + i * 0.5 + 0.35); } },
    clank: t => { const p = P(), f = rnd(380, 520); for (const r of [1, 2.4, 3.9]) tone('square', f * r, f * r, t, 0.001, 0.008 / r, 0.4, p, true, 0.3); },
    steam: t => { nz(t, rnd(0.8, 1.6), 0.03, 'highpass', 3000, P(), 0.7, true, 0.15, 0.08); },
    thump: t => { const p = P() * 0.5; for (let i = 0; i < 4; i++) tone('sine', 70, 48, t + i * 0.55, 0.004, 0.05, 0.25, p, true, 0.1); },
    train: t => { nz(t, 5, 0.05, 'lowpass', 300, P() * 0.4, 0.7, true, 0.1, 1.5); for (let i = 0; i < 8; i++) nz(t + 1.2 + i * 0.36, 0.05, 0.02, 'bandpass', 900, 0, 2, true, 0.05); },
    car: t => { const c = S.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain(), p0 = Math.random() < 0.5 ? -0.9 : 0.9; let n = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(p0, t); p.pan.linearRampToValueAtTime(-p0, t + 2.4); g.connect(p); n = p; } n.connect(S.fx); o.type = 'sawtooth'; o.frequency.setValueAtTime(rnd(70, 95), t); o.frequency.linearRampToValueAtTime(rnd(55, 70), t + 2.4); fl.type = 'lowpass'; fl.frequency.value = 520; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + 1.1); g.gain.linearRampToValueAtTime(0.0001, t + 2.4); o.connect(fl); fl.connect(g); o.start(t); o.stop(t + 2.5); },
    horn: t => { const p = P(); tone('sawtooth', 392, 392, t, 0.01, 0.006, 0.18, p, true, 0.1); tone('sawtooth', 494, 494, t, 0.01, 0.005, 0.18, p, true, 0.1); },
    flyby: t => { const c = S.ctx, o = c.createOscillator(), g = c.createGain(), p0 = Math.random() < 0.5 ? -0.9 : 0.9, f = rnd(300, 520); let n = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(p0, t); p.pan.linearRampToValueAtTime(-p0, t + 2); g.connect(p); n = p; } n.connect(S.fx); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.08, t); o.frequency.exponentialRampToValueAtTime(f * 0.9, t + 2); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.012, t + 0.9); g.gain.linearRampToValueAtTime(0.0001, t + 2); o.connect(g); o.start(t); o.stop(t + 2.1); nz(t + 0.4, 1.2, 0.012, 'bandpass', 1800, p0 * 0.3, 1, true, 0.2, 0.5); },
    blip: t => { const p = P(), f = [880, 1175, 1318, 1760][Math.random() * 4 | 0]; for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) tone('square', f * (i % 2 ? 1.5 : 1), 0, t + i * 0.09, 0.002, 0.004, 0.05, p, true, 0.3); },
    zap: t => { const p = P(); tone('sawtooth', 120, 118, t, 0.005, 0.006, 0.35, p, true, 0.1); nz(t, 0.3, 0.008, 'highpass', 5000, p, 0.7, true, 0.1); },
    wings: t => { const p = P(), n = 6 + (Math.random() * 6 | 0); for (let i = 0; i < n; i++) nz(t + i * 0.07, 0.05, 0.022 * (1 - i / n), 'bandpass', 900, p, 1.2, false, 0.1); },
    flock: t => { const p0 = P(); for (let i = 0; i < 6 + (Math.random() * 6 | 0); i++) { const f = rnd(2000, 3600); tone('sine', f, f * rnd(1.15, 1.35), t + rnd(0, 1.4), 0.006, 0.009, 0.06, p0 + rnd(-0.3, 0.3)); } },
    pod: t => { const c = S.ctx, o = c.createOscillator(), g = c.createGain(), p0 = Math.random() < 0.5 ? -0.8 : 0.8, f = rnd(900, 1300); let n = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(p0, t); p.pan.linearRampToValueAtTime(-p0, t + 1.6); g.connect(p); n = p; } n.connect(S.fx); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.25); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 1.6); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.006, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + 1.6); o.connect(g); o.start(t); o.stop(t + 1.7); nz(t + 0.2, 1.1, 0.01, 'bandpass', 1300, p0 * 0.3, 1.4, true, 0.15, 0.4); },   // an Avian sky-pod: a rising two-tone whistle over a wing-whoosh
    teal: t => { const p = P(), f = rnd(1400, 1900); tone('triangle', f, f * 1.25, t, 0.01, 0.018, 0.12, p); tone('triangle', f * 1.25, f, t + 0.16, 0.01, 0.014, 0.16, p); },   // the Crested Teal's two-note call
    weave: t => { const p = P(); for (let i = 0; i < 5; i++) nz(t + i * 0.22, 0.04, 0.016, 'bandpass', 1300 + (i % 2) * 400, p, 4, true, 0.1); },
    glider: t => { const fl = nz(t, 2.2, 0.03, 'bandpass', 700, P(), 1.4, true, 0.2, 0.9); fl.frequency.setValueAtTime(500, t); fl.frequency.linearRampToValueAtTime(1400, t + 1.1); fl.frequency.linearRampToValueAtTime(600, t + 2.3); },
    energy: t => { const f = [523.3, 659.3, 784, 1046.5][Math.random() * 4 | 0], p = P(); tone('sine', f, f, t, 0.4, 0.008, 2.2, p, false, 0.9); tone('sine', f * 1.5, f * 1.5, t + 0.2, 0.4, 0.004, 1.8, p, false, 0.9); },
    aurora: t => { const p = P(); for (const f of [880, 1108.7, 1318.5]) tone('sine', f, f * 1.003, t + rnd(0, 0.4), 0.8, 0.004, 3.2, p, false, 1.2); }
  };
  function spot(k, force) {
    const fn = LIB[k]; if (!fn || (!force && !audible())) return false;
    if (S.voices >= 6) { S.stats.capped++; return false; } S.voices++; setTimeout(() => S.voices--, 1800);
    try { fn(S.ctx.currentTime + 0.02 + Math.random() * 0.15); S.stats.spots++; } catch (e) { } return true;
  }
  function stop() { if (!S.on) return; clearInterval(S.timer); try { for (const k in S.beds) S.beds[k].g.disconnect(); S.out.disconnect(); S.fx.disconnect(); } catch (e) { } S.on = false; S.beds = {}; }
  return { start, scene, silence, spot, stop, state: S, lib: Object.keys(LIB) };
}
