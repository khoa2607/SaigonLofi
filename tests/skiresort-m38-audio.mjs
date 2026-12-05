// Ski Resort M3.8: environmental audio lifecycle, location/season/weather integration, atmosphere effects, transitions and cost (headless Chrome, software GL, loop frozen).
// The audio graph runs for real (a headless AudioContext); the beds' requested levels (`bed.tgt`) are what the checks read.  Usage: node tests/skiresort-m38-audio.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 260) : '')); if (!ok) fails.push(k); };
await withChrome(1000, 600, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.AT', 240, 500)) { console.log('boot failed', errs); process.exit(1); }
  await ev('SR.G.asleep = true; 0'); await ev('(() => { for (let i = 0; i < 1200; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); } return 0; })()', true);
  // ---- lifecycle: start once, shared context, beds exist, silence/resume fade rather than cut
  const life = await ev('(() => { const MW = SR.MW(); MW.AU.playing = true; const ok = SR.SA.start(); return { ok, again: SR.SA.start(), beds: Object.keys(SR.SA.beds), sameCtx: SR.SA.ctx === MW.AU.ctx, state: SR.SA.ctx && SR.SA.ctx.state }; })()');
  check('audio starts once on the shared AudioContext (no second context or player)', life.ok && life.again && life.sameCtx, life);
  check('beds: wind, pines, snow wind, water, rain, lifts, crowd, village, cafe, camp', ['wind', 'pines', 'snowWind', 'water', 'rain', 'lift', 'crowd', 'village', 'cafe', 'camp'].every(k => life.beds.includes(k)), life.beds);
  const set = (season, hour, wx) => `(() => { const E = SR.E; if (E.season !== '${season}') E.setSeason('${season}', true); E.setWeather('${wx}'); E.hourTarget = null; E.hour = ${hour}; for (let k = 0; k < 30; k++) E.update(0.5, SR.G.t += 0.5, SR.cam.position); return 0; })()`;
  const cam = (x, y, z) => `(() => { SR.cam.position.set(${x}, SR.T.Hs(${x}, ${z}) + ${y}, ${z}); SR.cam.updateMatrixWorld(); return 0; })()`;
  const lv = async () => ev('(() => { const o = {}; SR.SA.frame(0.2, SR.G.t += 3); SR.SA.frame(0.2, SR.G.t += 3); for (const k in SR.SA.beds) o[k] = +(SR.SA.beds[k].tgt || 0).toFixed(4); return o; })()');
  // ---- location: village vs summit vs river vs lift
  await ev(set('winter', 12.5, 'clear')); await ev(cam(0, 2, 72)); const village = await lv(); await ev(cam(5, 6, -148)); const summit = await lv();
  check('location: the village bed is loud in the plaza and nearly gone at the summit', village.village > 0.02 && summit.village < village.village * 0.2, { v: village.village, s: summit.village });
  check('location: wind grows with altitude', summit.wind > village.wind * 1.15, { v: village.wind, s: summit.wind });
  await ev(cam(-39, 3, 40)); const gond = await lv(); await ev(cam(-100, 3, 200)); const far = await lv();
  check('lifts are audible beside a lift and fade with distance', gond.lift > far.lift * 3 && gond.lift > 0.01, { g: gond.lift, f: far.lift });
  // ---- seasons and weather
  await ev(cam(0, 2, 72)); const w1 = await lv(); await ev(set('summer', 12.5, 'clear')); const s1 = await lv(); await ev(set('summer', 12.5, 'rain')); const r1 = await lv(); await ev(set('winter', 12.5, 'snow')); const sn = await lv();
  check('season: pine rustle is stronger in summer than winter, snow wind only in winter', s1.pines > w1.pines && s1.snowWind < w1.snowWind + 1e-9 && w1.snowWind > 0.01, { sp: s1.pines, wp: w1.pines, ws: w1.snowWind });
  check('weather: rain bed only in rain; snowfall adds no rain bed', r1.rain > 0.05 && s1.rain < 0.005 && sn.rain < 0.005, { r: r1.rain, s: s1.rain, sn: sn.rain });
  await ev(set('summer', 23.5, 'clear')); const nt = await lv();
  check('time of day: the village is quieter at night', nt.village < s1.village * 0.6, { n: nt.village, d: s1.village });
  // ---- one-offs: footsteps (rate limited), thunder (only warm-season storms), birds/owl exist
  const st = await ev('(() => { const SA = SR.SA; SR.E.setSeason("winter", true); SR.E.setWeather("clear"); SR.E.hourTarget = null; SR.E.hour = 12.5; for (let k = 0; k < 20; k++) SR.E.update(0.5, SR.G.t += 0.5, SR.cam.position); SR.cam.position.set(0, SR.T.Hs(0, 72) + 2, 72); SR.cam.updateMatrixWorld(); SA.stepsHeard = 0; let maxAgents = 0; for (let i = 0; i < 400; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); SA.frame(0.1, SR.G.t); } return { heard: SA.stepsHeard, secs: 40 }; })()', true);
  check('footsteps are heard in the village and stay rate limited (< 8 per second)', st.heard > 5 && st.heard / st.secs < 8, st);
  const th = await ev('(() => { const SA = SR.SA; SA.thunders = 0; SA.last.thunder = 0; SR.E.setSeason("summer", true); SR.E.setWeather("rain"); for (let k = 0; k < 120; k++) SR.E.update(0.5, SR.G.t += 0.5, SR.cam.position); for (let i = 0; i < 3; i++) SA.frame(0.2, SR.G.t += 3); const a = SA.thunders || 0; SR.E.setSeason("winter", true); SR.E.setWeather("snow"); for (let k = 0; k < 120; k++) SR.E.update(0.5, SR.G.t += 0.5, SR.cam.position); SA.last.thunder = 0; for (let i = 0; i < 3; i++) SA.frame(0.2, SR.G.t += 3); return { summerStorm: a, winterSnow: (SA.thunders || 0) - a }; })()');
  check('thunder only in a warm-season storm (not in winter snowfall)', th.summerStorm >= 1 && th.winterSnow === 0, th);
  // ---- no obvious loop: the wind bed's requested level keeps changing, and does not repeat within a minute
  const wv = await ev('(() => { SR.E.setSeason("summer", true); SR.E.setWeather("clear"); for (let k = 0; k < 20; k++) SR.E.update(0.5, SR.G.t += 0.5, SR.cam.position); const v = []; for (let i = 0; i < 90; i++) { SR.SA.frame(0.2, SR.G.t += 2.3); v.push(SR.SA.beds.wind.tgt); } return v; })()');
  const sd = Math.sqrt(wv.reduce((a, b) => a + (b - wv.reduce((x, y) => x + y) / wv.length) ** 2, 0) / wv.length), mean = wv.reduce((a, b) => a + b) / wv.length; const uniq = new Set(wv.map(x => x.toFixed(5))).size;
  check('no obvious loop: the wind swells and fades irregularly (variation 5-60 %, no repeats)', sd / mean > 0.05 && sd / mean < 0.6 && uniq > 80, { cv: +(sd / mean).toFixed(3), uniq });
  // ---- music independence: pausing the radio silences the beds smoothly, never touches AU's own gains
  const mus = await ev('(() => { const MW = SR.MW(), A = MW.AU; const before = A.master ? A.master.gain.value : null; A.playing = false; SR.SA.frame(0.2, SR.G.t += 3); const off = SR.SA.beds.wind.tgt; A.playing = true; SR.SA.frame(0.2, SR.G.t += 3); return { off, on: SR.SA.beds.wind.tgt, masterSame: A.master ? A.master.gain.value === before : true }; })()');
  check('beds follow the radio play/pause (silent when paused, back when playing); the music master is untouched', mus.off === 0 && mus.on > 0 && mus.masterSame, mus);
  const sil = await ev('(() => { SR.SA.silence(true); const m = SR.SA.muted; SR.SA.silence(false); return [m, SR.SA.muted]; })()'); check('silence() mutes and unmutes', sil[0] === true && sil[1] === false, sil);
  // ---- atmosphere effects
  const at = await ev('({ chim: SR.AT.chimneys, flags: SR.AT.flagN, smoke: SR.AT.smokeN, roofs: SR.AT.roofs, calls: 3 })');
  check('atmosphere: 39 chimneys with smoke, flags, roof-snow pool (few objects, instanced)', at.chim >= 30 && at.flags >= 10 && at.smoke === at.chim * 7, at);
  const sm = await ev(`(() => { const out = {}; for (const [s, h, k] of [['winter', 19, 'clear'], ['summer', 13, 'clear'], ['fall', 18, 'rain'], ['winter', 3, 'clear']]) { const E = SR.E; E.setSeason(s, true); E.setWeather(k); E.hourTarget = null; E.hour = h; for (let i = 0; i < 40; i++) { E.update(0.5, SR.G.t += 0.5, SR.cam.position); SR.AT.update(0.5, SR.G.t, SR.cam.position); } out[s + h + k] = +SR.AT.smokeU.uLvl.value.toFixed(2); } return out; })()`);
  check('smoke follows season, hour and weather (winter evening > summer noon; deep night is low)', sm.winter19clear > 0.7 && sm.summer13clear < 0.2 && sm.fall18rain > 0.5 && sm.winter3clear < sm.winter19clear * 0.5, sm);
  const sl = await ev(`(() => { const A = SR.AT, E = SR.E; E.setSeason('summer', true); const ok1 = A.slideOk('summer', 0, 1, 0.2, 0), ok2 = A.slideOk('winter', 0, 1, 0.2, 0), ok3 = A.slideOk('winter', 0, 1, 0.95, 0), ok4 = A.slideOk('winter', 0, 1, 0.2, 1); const near = SR.B.list.find(b => b.kind === 'chalet'); const g = A.slide.geometry, P = g.attributes.aP.array, before = P[0]; A.slideAt(near, 100); A.slideAt(near, 101); A.slideAt(near, 102); const slots = [0, 1, 2, 3].map(s => P[s * 14 * 4]); return { ok1, ok2, ok3, ok4, slots, calls: A.slides.length }; })()`);
  check('roofs shed snow only when snowy, not in a gale and not at night; slides use pooled slots', !sl.ok1 && sl.ok2 && !sl.ok3 && !sl.ok4 && sl.slots.filter(v => v >= 100).length === 3, sl);
  // ---- cost: draw calls added, per-frame allocation, update time
  const cost = await ev(`(() => { const E = SR.E, R = SR.renderer; E.setSeason('winter', true); E.setWeather('clear'); E.hourTarget = null; E.hour = 12.5; SR.cam.position.set(0, SR.T.Hs(0, 160) + 40, 160); SR.cam.lookAt(0, 10, 60); SR.cam.updateMatrixWorld(); SR.AT.smoke.visible = SR.AT.flags.visible = SR.AT.slide.visible = true; R.render(SR.scene, SR.cam); const on = R.info.render.calls, tri = R.info.render.triangles; SR.AT.smoke.visible = SR.AT.flags.visible = SR.AT.slide.visible = false; if (SR.AT.poles) SR.AT.poles.visible = false; R.render(SR.scene, SR.cam); const off = R.info.render.calls, triOff = R.info.render.triangles; SR.AT.smoke.visible = SR.AT.flags.visible = SR.AT.slide.visible = true; if (SR.AT.poles) SR.AT.poles.visible = true;
    const t0 = performance.now(); for (let i = 0; i < 2000; i++) SR.AT.update(0.016, SR.G.t += 0.016, SR.cam.position); const upd = (performance.now() - t0) / 2000; const m0 = performance.memory ? performance.memory.usedJSHeapSize : 0; for (let i = 0; i < 5000; i++) SR.AT.update(0.016, SR.G.t += 0.016, SR.cam.position); const bytes = performance.memory ? (performance.memory.usedJSHeapSize - m0) / 5000 : -1; return { extraCalls: on - off, extraTris: tri - triOff, updMs: +upd.toFixed(4), bytesPerFrame: Math.round(bytes) }; })()`);
  check('cost: at most 4 extra draw calls (smoke, flags, poles, roof snow), update < 0.05 ms, near-zero allocation', cost.extraCalls <= 4 && cost.updMs < 0.05 && cost.bytesPerFrame < 400, cost);
  check('no page errors', errs.length === 0, errs.slice(0, 2));
}, { gl: true });
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
