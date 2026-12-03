// Ski Resort four seasons and dynamic weather (Milestone 3.5) in the real game (headless Chrome, software WebGL, page loop frozen).
// Checks: seasons differ and are not uniform (snow line by elevation, peaks keep snow year-round), weather states and smooth transitions, wetness and spring streams,
// fog shortens visibility, wind sway, particle/draw-call budget, NPC adaptation (no sightseeing in rain/fog/gale, the summit gondola closes in wind and reopens), M3.4 light schedules intact.
// Usage: node tests/skiresort-seasons.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const PAGE = `(() => {
  const E = SR.E, T = SR.T, W = SR.W, NP = SR.NP, scene = SR.scene, THREE = SR.THREE, center = new THREE.Vector3(0, 8, 70), R = {};
  const step = (dt) => { E.update(dt, SR.G.t += dt, center); SR.LT.update(dt, SR.G.t); W.update(dt, SR.G.t); SR.PR.update(dt, SR.G.t, E.warm, E.season); };
  const settle = (n, dt = 0.5) => { for (let i = 0; i < n; i++) step(dt); };
  const set = (season, wx, h) => { if (E.season !== season) E.setSeason(season, true); E.setWeather(wx); E.hourTarget = null; E.hour = h; };
  // terrain colour by elevation: fraction of white-ish vertices per altitude band
  const band = (lo, hi) => { const vc = T.vcol, vt = T.vt, n = T.NX * T.NZ; let w = 0, c = 0; for (let k = 0; k < n; k++) { const y = T.H[k]; if (y < lo || y >= hi) continue; c++; if (vc[k * 3] > 0.78 && vc[k * 3 + 1] > 0.8 && vc[k * 3 + 2] > 0.82) w++; } return c ? +(w / c).toFixed(3) : -1; };
  let ymax = -1e9; for (let k = 0; k < T.NX * T.NZ; k++) ymax = Math.max(ymax, T.H[k]); R.ymax = +ymax.toFixed(1);
  R.snow = {}; for (const s of ['winter', 'spring', 'summer', 'fall']) { set(s, 'clear', 13); settle(40); R.snow[s] = { low: band(-5, 25), mid: band(40, 70), high: band(ymax - 40, ymax + 1) }; }
  // average ground colour of the valley floor per season
  R.col = {}; for (const s of ['winter', 'spring', 'summer', 'fall']) { set(s, 'clear', 13); settle(10); const vc = T.vcol, vt = T.vt, n = T.NX * T.NZ; let r = 0, g = 0, b = 0, c = 0; for (let k = 0; k < n; k++) { const y = T.H[k]; if (y > 25 || y < -5) continue; r += vc[k * 3]; g += vc[k * 3 + 1]; b += vc[k * 3 + 2]; c++; } R.col[s] = [r / c, g / c, b / c].map(v => +v.toFixed(3)); }
  // weather states and transitions
  R.wx = {}; for (const wx of ['clear', 'cloud', 'rain', 'snow', 'fog', 'wind']) { set('winter', 'clear', 13); settle(30); set('winter', wx, 13); settle(80); R.wx[wx] = { cloud: +E.cloud.toFixed(2), precip: +E.precip.toFixed(2), fog: +E.fog.toFixed(2), wind: +E.wind.toFixed(2), fogFar: +scene.fog.far.toFixed(0) }; }
  { set('summer', 'clear', 13); settle(30); set('summer', 'rain', 13); const p0 = E.precip, f0 = scene.fog.far; let mx = 0, p = p0, f = f0; const seqP = [], seqF = []; for (let i = 0; i < 240; i++) { step(0.25); seqP.push(Math.abs(E.precip - p)); seqF.push(Math.abs(scene.fog.far - f)); p = E.precip; f = scene.fog.far; } const totP = Math.abs(p - p0) || 1, totF = Math.abs(f - f0) || 1; mx = Math.max(Math.max(...seqP) / totP, Math.max(...seqF) / totF); R.maxStep = +mx.toFixed(4); R.rainPrecip = +E.precip.toFixed(2); }
  // wetness: rises in rain, dries after; spring ground is damp; winter has no streams
  set('summer', 'clear', 13); settle(400); R.wetDry = +E.wet.toFixed(3); set('summer', 'rain', 13); settle(200); R.wetRain = +E.wet.toFixed(3); R.streamsRain = +W.streamVis.toFixed(2);
  set('summer', 'clear', 13); settle(400); R.wetAfter = +E.wet.toFixed(3);
  set('spring', 'clear', 13); settle(200); R.streamsSpring = +W.streamVis.toFixed(2); R.streamCount = W.streams.length; set('winter', 'clear', 13); settle(60); R.streamsWinter = +W.streamVis.toFixed(2); set('summer', 'clear', 13); settle(200); R.streamsSummer = +W.streamVis.toFixed(2);
  // fresh snow builds in winter snowfall and settles
  set('winter', 'clear', 13); settle(20); E.fresh = 0; set('winter', 'snow', 13); settle(300); R.fresh = +E.fresh.toFixed(3);
  // wind: the shared sway uniforms follow the wind
  set('summer', 'clear', 13); settle(60); R.swayCalm = +W.wind.uW.value.toFixed(3); set('summer', 'wind', 13); settle(100); R.swayWind = +W.wind.uW.value.toFixed(3); R.windNow = +E.windNow.toFixed(2);
  // cost
  R.calls = SR.renderer.info.render.calls; let nl = 0; scene.traverse(o => { if (o.isLight) nl++; }); R.lights = nl;
  return R; })()`;
await withChrome(1280, 720, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed', errs); process.exit(1); }
  await ev('SR.G.asleep = true; for (let i = 0; i < 200; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); }');
  const R = (await send('Runtime.evaluate', { expression: PAGE, returnByValue: true })).result.value; console.log(JSON.stringify(R));
  const S = R.snow;
  check('peaks keep snow in every season', ['winter', 'spring', 'summer', 'fall'].every(s => S[s].high > 0.3), S);
  check('winter covers the valley', S.winter.low > 0.7, S.winter);
  check('valley floor is snow-free in spring, summer and fall', ['spring', 'summer', 'fall'].every(s => S[s].low < 0.1), S);
  check('snow line is graded by elevation (valley < mid band) outside winter', ['spring', 'summer', 'fall'].every(s => S[s].low <= S[s].mid), S);
  check('spring melt is lower than summer melt line differs from fall (mid band)', S.spring.mid !== S.summer.mid && S.summer.mid < S.fall.mid + 0.01 && S.fall.mid <= S.spring.mid + 0.01, S);
  const d = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const seasons = ['spring', 'summer', 'fall', 'winter']; let minD = 9; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) minD = Math.min(minD, d(R.col[seasons[i]], R.col[seasons[j]]));
  check('the four valley palettes are distinct', minD > 0.06, { minD: +minD.toFixed(3), col: R.col });
  check('fall is warmer (red > blue) than spring', R.col.fall[0] > R.col.fall[2] * 1.2 && R.col.spring[1] > R.col.spring[0], R.col);
  const W6 = R.wx;
  check('rain: precipitation and cloud', W6.rain.precip > 0.6 && W6.rain.cloud > 0.6, W6.rain);
  check('snow: precipitation', W6.snow.precip > 0.5, W6.snow);
  check('fog: fog high and far plane shortened vs clear', W6.fog.fog > 0.6 && W6.fog.fogFar < W6.clear.fogFar * 0.6, [W6.fog, W6.clear.fogFar]);
  check('wind state is windy and dry', W6.wind.wind > 0.6 && W6.wind.precip < 0.1, W6.wind);
  check('clear is clear', W6.clear.cloud < 0.15 && W6.clear.precip < 0.05 && W6.clear.fog < 0.1, W6.clear);
  check('weather transitions are smooth', R.maxStep < 0.2, R.maxStep);
  check('ground gets wet in rain and dries afterwards', R.wetRain > 0.6 && R.wetDry < 0.1 && R.wetAfter < R.wetRain * 0.5, [R.wetDry, R.wetRain, R.wetAfter]);
  check('spring streams run, winter ones do not, summer ones dry out', R.streamCount >= 3 && R.streamsSpring > 0.8 && R.streamsWinter === 0 && R.streamsSummer < 0.1, [R.streamCount, R.streamsSpring, R.streamsWinter, R.streamsSummer]);
  check('rain makes temporary streams in summer', R.streamsRain > 0.2, R.streamsRain);
  check('snowfall accumulates fresh snow in winter', R.fresh > 0.15, R.fresh);
  check('wind drives tree sway', R.swayWind > R.swayCalm * 1.5, [R.swayCalm, R.swayWind, R.windNow]);
  check('no dynamic lights beyond sun and hemisphere; draw calls bounded', R.lights <= 3 && R.calls < 400, [R.lights, R.calls]);
  // NPC adaptation
  const N = (await send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const NP = SR.NP, E = SR.E, out = {};
    const ctx = o => Object.assign(SR.getCtx(), o);
    NP.update(0.1, ctx({ wind: 0.5 })); out.closedCalm = NP.windClosed; NP.update(0.1, ctx({ wind: 0.95 })); out.closedGale = NP.windClosed; out.gbFrozen = !!SR.lifts && true; NP.update(0.1, ctx({ wind: 0.8 })); out.holds = NP.windClosed; NP.update(0.1, ctx({ wind: 0.4 })); out.reopened = !NP.windClosed;
        // plan casual stays out of the weather: sample activity counts after many steps in rain, fog, gale vs clear
    const run = (o, secs) => { let n = 0; const last = new Map(), cat = {}; for (const a of NP.agents) last.set(a, a.step); for (let i = 0; i < secs * 10; i++) { NP.update(0.1, ctx(o)); SR.LI.update(0.1, SR.G.t += 0.1); for (const a of NP.agents) { const s = a.step; if (s && last.get(a) !== s) { last.set(a, s); if (s.pose === 'photo' || (s.t === 'meet' && s.kind === 'view') || s.act === 'picnic') { n++; const k = (s.t || '') + '/' + (s.pose || '') + '/' + (s.act || '') + '/' + (a.role || '') + '/' + (a.label || ''); cat[k] = (cat[k] || 0) + 1; } } else if (!s) last.delete(a); } } out.cat = out.cat || {}; out.cat[JSON.stringify(o).slice(0, 20)] = cat; return n; };
    const pick = a => a;
    out.clear = run({ storm: 0, rain: 0, fog: 0, wind: 0.1 }, 400); out.rain = run({ storm: 0.8, rain: 0.9, fog: 0, wind: 0.5 }, 400); out.fog = run({ fog: 0.9, storm: 0, rain: 0 }, 400); out.gale = run({ wind: 0.95, storm: 0, rain: 0 }, 400);
    out.sky = { clear: pick(out.clear), rain: pick(out.rain), fog: pick(out.fog), gale: pick(out.gale) };
    NP.update(0.1, ctx({ wind: 0.1 })); out.finalOpen = !NP.windClosed; return out; })()` })).result.value; console.log(JSON.stringify(N));
  check('summit gondola closes in a gale (hysteresis) and reopens', !N.closedCalm && N.closedGale && N.holds && N.reopened && N.finalOpen, [N.closedCalm, N.closedGale, N.holds, N.reopened]);
  check('outdoor sightseeing / photography is rarer in rain, fog and gale than in clear weather', N.sky.clear > 0 && N.sky.rain < N.sky.clear * 0.6 && N.sky.fog < N.sky.clear * 0.6 && N.sky.gale < N.sky.clear * 0.6, N.sky);
  // M3.4 lighting regression: the lights still follow the clock, dark mountain, lit streets at night
  const L = (await send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const E = SR.E; E.setSeason('summer', true); E.setWeather('clear'); E.hourTarget = null; const c = new SR.THREE.Vector3(0, 8, 70), o = {}; for (const [k, h] of [['noon', 13], ['night', 23]]) { E.hour = h; for (let i = 0; i < 20; i++) { E.update(0.5, SR.G.t += 0.5, c); SR.LT.update(0.5, SR.G.t); } o[k] = { street: SR.LT.lv[6], night: E.night }; } return o; })()` })).result.value;
  check('M3.4 street lamps still follow the clock', L.noon.street < 0.1 && L.night.street > 0.8, L);
  check('no page errors', errs.length === 0, errs.slice(0, 2));
}, { gl: true });
console.log(fails.length ? 'FAILED: ' + fails.join(', ') : 'ALL PASS'); process.exit(fails.length ? 1 : 0);
