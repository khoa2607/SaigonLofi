// Ski Resort: alpine ambience (WebAudio synthesis, no samples). Like Holdfast, it runs on the Lofi Worlds radio's AudioContext (the gallery's, when framed):
// the beds go through the radio's Ambient volume, event sounds through its "world" channel. There is no second music player; everything follows the radio's play/pause.
import { clamp, smooth, lerp } from './sr-util.js';

export function buildAudio(getMW, C) {
  const { E, XP, NP, LI, W, OC, cam, B, T } = C, SA = { on: false, muted: false, cafeOn: false, mode: null, t10: 0, beds: {}, last: {}, ctx: null }; let A, c, white, out, evt;
  const near = (list, x, y, z, r) => { let n = 0; for (const a of list) { const d = Math.hypot(a.x - x, a.z - z); if (d < r && !a.hid) n++; } return n; };
  SA.start = () => {
    if (SA.on) return true; const MW = getMW();
    try {
      A = MW.AU; if (!A.ctx) MW.audioInit(); c = SA.ctx = A.ctx; if (c.state === 'suspended') c.resume(); white = A.white; out = c.createGain(); out.gain.value = 1; out.connect(A.amb); evt = c.createGain(); evt.gain.value = 1; evt.connect(A.str);
      const bed = (type, f, q, dest) => { const n = c.createBufferSource(); n.buffer = white; n.loop = true; n.playbackRate.value = 0.8 + Math.random() * 0.4; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; n.connect(fl); fl.connect(g); g.connect(dest || out); n.start(Math.random() * 2); return { n, fl, g }; };
      SA.beds.wind = bed('lowpass', 360, 0.8); SA.beds.pines = bed('bandpass', 1500, 0.7); SA.beds.snowWind = bed('bandpass', 850, 0.5); SA.beds.water = bed('bandpass', 1150, 1.5); SA.beds.village = bed('bandpass', 520, 0.5); SA.beds.rain = bed('bandpass', 2600, 0.4); SA.beds.ski = bed('bandpass', 2900, 0.9, evt); SA.beds.lift = bed('lowpass', 170, 0.6, evt); SA.beds.cafe = bed('bandpass', 640, 1.3, evt); SA.beds.crowd = bed('bandpass', 480, 0.8, evt); SA.beds.camp = bed('highpass', 2500, 0.5, evt); SA.beds.fall = bed('bandpass', 3000, 0.8);
      // gondola/lift motor: a low saw through a lowpass
      const o = c.createOscillator(), og = c.createGain(), of = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 62; of.type = 'lowpass'; of.frequency.value = 240; og.gain.value = 0; o.connect(of); of.connect(og); og.connect(evt); o.start(); SA.motor = { o, g: og };
      // crickets
      const cr = c.createOscillator(), cg = c.createGain(), cf = c.createBiquadFilter(); cr.type = 'square'; cr.frequency.value = 17; cf.type = 'bandpass'; cf.frequency.value = 4300; cf.Q.value = 6; cg.gain.value = 0; cr.connect(cg); SA.crick = { g: cg }; const cn = c.createBufferSource(); cn.buffer = white; cn.loop = true; const ca = c.createGain(); ca.gain.value = 0; cn.connect(cf); cf.connect(ca); ca.connect(out); cn.start(); cg.connect(ca.gain); cr.start(); SA.crick.a = ca;
      SA.on = true; return true;
    } catch (e) { return false; }
  };
  SA.silence = (on) => { SA.muted = !!on; if (!SA.on) return; try { for (const k in SA.beds) { SA.beds[k].g.gain.cancelScheduledValues(c.currentTime); SA.beds[k].g.gain.setTargetAtTime(0, c.currentTime, on ? 0.05 : 0.6); } SA.motor.g.gain.setTargetAtTime(0, c.currentTime, 0.1); SA.crick.a.gain.setTargetAtTime(0, c.currentTime, 0.1); } catch (e) { } };
  SA.cafe = on => { SA.cafeOn = !!on; };
  SA.xp = id => { SA.mode = id; };
  const set = (b, v, tc) => { if (b) { b.tgt = v; b.g.gain.setTargetAtTime(v, c.currentTime, tc || 0.6); } };      // b.tgt: the level asked for (read by the tests)
  const wob = (t, k) => 1 + 0.2 * Math.sin(t * 0.11 + k) + 0.12 * Math.sin(t * 0.263 + 2.1 * k) + 0.07 * Math.sin(t * 0.61 + 3.7 * k);   // slow, incommensurate swells: the beds never loop audibly
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const node = (pan, nature) => { const g = c.createGain(); let o = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); g.connect(p); p.connect(nature ? out : evt); } else g.connect(nature ? out : evt); return g; };
  const noise = (t, d, peak, type, f, pan, q, nature) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = node(pan, nature); s.buffer = white; fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7; env(g, t, 0.004, peak, d); s.connect(fl); fl.connect(g); s.start(t, Math.random() * 2); s.stop(t + d + 0.1); };
  const tone = (type, f0, f1, t, a, peak, d, pan, nature) => { const o = c.createOscillator(), g = node(pan, nature); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, peak, d); o.connect(g); o.start(t); o.stop(t + a + d + 0.1); };
  const bird = () => { const t = c.currentTime, f = 2300 + Math.random() * 1900, n = 2 + (Math.random() * 4 | 0), pan = Math.random() * 1.6 - 0.8; for (let i = 0; i < n; i++) tone('sine', f * (1 + Math.random() * 0.2), f * 1.3, t + i * 0.11, 0.01, 0.016, 0.07, pan, true); };
  const owl = () => { const t = c.currentTime; tone('sine', 420, 380, t, 0.05, 0.026, 0.35, -0.4, true); tone('sine', 410, 360, t + 0.55, 0.05, 0.022, 0.5, -0.4, true); };
  const bell = (n) => { const t0 = c.currentTime; for (let i = 0; i < n; i++) { const t = t0 + i * 1.6; tone('sine', 392, 388, t, 0.01, 0.07, 1.4, 0.3); tone('sine', 784, 776, t, 0.01, 0.025, 0.8, 0.3); tone('sine', 1180, 1170, t, 0.01, 0.012, 0.5, 0.3); } };
  const gust = (v) => { const t = c.currentTime; noise(t, 2.2, 0.09 * v, 'bandpass', 500 + Math.random() * 400, (Math.random() - 0.5) * 1.2, 0.5, true); };
  const clank = (pan) => { const t = c.currentTime; noise(t, 0.12, 0.05, 'bandpass', 900, pan, 4); tone('square', 210, 150, t, 0.002, 0.012, 0.07, pan); };
  SA.event = (k, x, y, z, v) => {
    if (!SA.on || SA.muted || document.hidden || !getMW().AU.playing) return; const t = c.currentTime, dx = x - cam.position.x, dz = z - cam.position.z, d = Math.hypot(dx, dz, y - cam.position.y), att = 1 / (1 + d / 160), pan = clamp(dx * Math.cos(OC.c.yaw) - dz * Math.sin(OC.c.yaw), -1, 1) / (Math.abs(dx) + Math.abs(dz) + 40) * 40 * 0.04;
    if (k === 'launch') noise(t, 0.9, 0.05 * att, 'bandpass', 2200, pan, 0.8); else if (k === 'bang') { noise(t, 0.5, 0.2 * att, 'lowpass', 900, pan); tone('sine', 120, 40, t, 0.003, 0.14 * att, 0.45, pan); noise(t + 0.15, 0.8, 0.05 * att, 'highpass', 4500, pan, 0.5); } else if (k === 'crackle') for (let i = 0; i < 5; i++) noise(t + i * 0.07 + Math.random() * 0.05, 0.03, 0.03 * att, 'highpass', 3500, pan); else if (k === 'bell') bell(v | 0);
  };
  // footsteps: the nearest few walkers heard on snow (crunch) or grass/paving (soft); rate-limited, at most 3 at once, panned and attenuated from the camera
  const fwd = { x: 0, z: 0 }; SA.stepsHeard = 0; SA.stepSeed = 0; let stepAt = 0; const slotEnd = new Float64Array(3);
  SA.steps = (on, dull, time) => {
    if (!on || time < stepAt) return; stepAt = time + 0.28; const cp = cam.position; if (cp.y > 60) return; const me = cam.matrixWorld.elements, rx = me[0], rz = me[2];
    let n = 0; for (const a of NP.agents) { if (a.mode !== 'walk' || a.hid || a.spd < 0.5 || a.mnt) continue; const dx = a.x - cp.x, dz = a.z - cp.z, d = Math.hypot(dx, dz); if (d > 38) continue;
      if (((a.phase * 0.3183) | 0) === a._stepN) continue; a._stepN = (a.phase * 0.3183) | 0; let slot = -1; for (let q = 0; q < 3; q++) if (slotEnd[q] <= time) { slot = q; break; } if (slot < 0 || n >= 2) continue;   // one footfall per half stride
      const snow = E.season === 'winter' || T.Hs(a.x, a.z) > E.limitY - 22 || E.snowAdd > 0.3, att = dull / (1 + d / 9), t = c.currentTime, pan = clamp((dx * rx + dz * rz) / (d + 4), -1, 1); n++; slotEnd[slot] = time + 0.14; SA.stepsHeard++;
      noise(t, snow ? 0.11 : 0.07, (snow ? 0.045 : 0.03) * att * (a.child ? 0.7 : 1), snow ? 'lowpass' : 'bandpass', snow ? 1500 + Math.random() * 500 : 700 + Math.random() * 300, pan, 0.8, false); }
  };
  // thunder in warm-season storms: a low rumble that arrives after the flash (distance), at most one every 25-70 s
  SA.thunder = (time) => { if (!SA.on || SA.muted || !getMW().AU.playing) return false; const t = c.currentTime + 0.4 + Math.random() * 2.5; noise(t, 3.5 + Math.random() * 2, 0.16, 'lowpass', 160 + Math.random() * 80, (Math.random() - 0.5) * 0.8, 0.7, true); noise(t + 0.6, 2.5, 0.08, 'lowpass', 90, 0, 0.5, true); SA.thunders = (SA.thunders || 0) + 1; return true; };
  SA.frame = (dt, time) => {
    if (!SA.on || SA.muted) return; const A = getMW().AU, on = A.playing ? 1 : 0, cp = cam.position, ctx = C.getCtx(), day = 1 - E.night, alt = clamp((cp.y - 8) / 120, 0, 1), inCafe = SA.cafeOn;
    SA.t10 -= dt; if (SA.t10 > 0 && on) { if (SA.mode === 'ski' || SA.mode === 'board' || SA.mode === 'tube') { const sp = XP.SL ? Math.hypot(XP.SL.vx, XP.SL.vz) : 0; set(SA.beds.ski, on * clamp(sp / 16, 0, 1) * (XP.SL && XP.SL.air ? 0.1 : 1) * 0.5, 0.15); SA.beds.ski.fl.frequency.setTargetAtTime(1800 + sp * 90, c.currentTime, 0.1); } return; } SA.t10 = 0.12;
    // wind: stronger up high, in storms and (muffled) behind glass
    const dull = inCafe ? 0.22 : 1, w = E.wind; set(SA.beds.wind, on * dull * (0.05 + 0.14 * w + 0.1 * alt) * (E.season === 'winter' ? 1.2 : 1) * wob(time, 1)); SA.beds.wind.fl.frequency.setTargetAtTime(340 + w * 400 + alt * 120, c.currentTime, 1);
    set(SA.beds.pines, on * dull * (E.season === 'winter' ? 0.012 : 0.026) * (0.4 + w) * (1 - alt * 0.7) * wob(time, 2)); const snowy = E.season === 'winter' || E.snowAdd > 0.2 || alt > 0.6; set(SA.beds.snowWind, on * dull * (snowy ? 0.02 + 0.05 * w : 0) * (0.5 + alt));
    set(SA.beds.rain, on * (E.kind === 'rain' ? 0.17 * E.precip : 0) * (inCafe ? 0.35 : 1)); set(SA.beds.fall, on * dull * (E.season === 'fall' && w > 0.3 ? 0.012 * w : 0));
    // water: distance to the river line / lake
    const rq = T.riverPath.nearest(cp.x, cp.z), lk = Math.hypot(cp.x - 120, cp.z - 112) - 42; const wd = Math.min(rq.d, Math.max(0, lk)); set(SA.beds.water, on * dull * (W.frozen ? 0.003 : (1 / (1 + wd / 22)) * (E.season === 'spring' ? 0.11 : 0.06)) * (cp.y < 70 ? 1 : 0.3));
    // lifts: nearest carrier of any lift
    let dl = 1e9, dg = 1e9; for (const L of Object.values(LI.lifts)) for (const k of L.carriers) { const d = Math.hypot(k.x - cp.x, k.z - cp.z, k.y - cp.y); if (d < dl) dl = d; if (L.type === 'gondola' && d < dg) dg = d; }
    const lf = 1 / (1 + dl / 28); set(SA.beds.lift, on * lf * 0.06 * dull); SA.motor.g.gain.setTargetAtTime(on * lf * 0.018 * (SA.mode === 'gondola' ? 2.5 : 1), c.currentTime, 0.3); SA.motor.o.frequency.setTargetAtTime(58 + 14 / (1 + dg / 40), c.currentTime, 0.4);
    if (on && lf > 0.2 && time > (SA.last.clank || 0)) { SA.last.clank = time + 3.5 + Math.random() * 5; clank((Math.random() - 0.5) * 0.8); }
    // people: skis on snow, a crowd, cafe chatter
    let sk = 0; for (const a of NP.agents) if (a.mode === 'ski' && !a.hid) { const d = Math.hypot(a.x - cp.x, a.z - cp.z); if (d < 90) sk += clamp(a.spd / 9, 0, 1.4) / (1 + d / 25); }
    if (SA.mode === 'ski' || SA.mode === 'board' || SA.mode === 'tube') { const sp = XP.SL ? Math.hypot(XP.SL.vx, XP.SL.vz) : 0; set(SA.beds.ski, on * clamp(sp / 16, 0, 1) * 0.5, 0.15); } else set(SA.beds.ski, on * clamp(sk * 0.035, 0, 0.07) * dull, 0.3);
    const ppl = near(NP.agents, cp.x, cp.y, cp.z, 80); set(SA.beds.crowd, on * clamp(ppl / 60, 0, 1) * (day > 0.4 ? 0.04 : 0.018) * dull); let cd = 1e9; for (const b of B.list) if (b.seats) cd = Math.min(cd, Math.hypot(b.x - cp.x, b.z - cp.z)); set(SA.beds.cafe, on * (inCafe ? 0.12 : (1 / (1 + cd / 18)) * 0.04 * (ctx.hour > 7 && ctx.hour < 23 ? 1 : 0.3) * (cp.y < 30 ? 1 : 0.2)));
    { const pd = Math.hypot(cp.x - 0, cp.z - 72); set(SA.beds.village, on * dull * (1 / (1 + pd / 55)) * 0.03 * (day > 0.3 ? 1 : 0.4) * (cp.y < 60 ? 1 : 0.15) * (E.kind === 'rain' ? 0.6 : 1) * wob(time, 4)); }
    SA.steps(on, dull, time);
    const camp = Math.hypot(cp.x - 78, cp.z - 122); set(SA.beds.camp, on * ((E.night > 0.3 || E.season === 'fall') && E.season !== 'spring' ? (1 / (1 + camp / 14)) * 0.035 : 0));
    SA.crick.a.gain.setTargetAtTime(on * (E.night > 0.4 && E.season === 'summer' && E.kind === 'none' && cp.y < 50 ? 0.03 : 0), c.currentTime, 2);
    if (!on) return;
    // one-offs: birds by day in the warm seasons, an owl at night, gusts, the chapel bell on the hour
    if (day > 0.5 && E.season !== 'winter' && E.kind === 'none' && cp.y < 80 && !inCafe && time > (SA.last.bird || 0)) { SA.last.bird = time + 2 + Math.random() * (E.season === 'summer' ? 5 : 11); bird(); }
    if (E.night > 0.6 && E.kind === 'none' && cp.y < 70 && time > (SA.last.owl || 0)) { SA.last.owl = time + 25 + Math.random() * 40; owl(); }
    if (E.kind === 'rain' && E.precip > 0.8 && E.season !== 'winter' && E.hour > 0 && time > (SA.last.thunder || 0)) { SA.last.thunder = time + 25 + Math.random() * 45; SA.thunder(time); }
    if (E.wind > 0.6 && time > (SA.last.gust || 0)) { SA.last.gust = time + 6 + Math.random() * 10; gust(E.wind); }
    const hr = Math.floor(E.hour); if (SA.hr !== hr) { if (SA.hr !== undefined && hr >= 8 && hr <= 22 && Math.hypot(cp.x - 54, cp.z - 98) < 260 && time > (SA.last.bell || 0)) { SA.last.bell = time + 30; bell(hr % 12 || 12); } SA.hr = hr; }
  };
  return SA;
}
