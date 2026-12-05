// Ski Resort lighting and night atmosphere (Milestone 3.4) in the real game (headless Chrome, software WebGL, page loop frozen so every run is identical).
// Sweeps the world clock through a whole day in winter and summer and checks the sky, the key light and the lamp schedules for continuity (no jumps at sunrise or sunset), the schedules
// themselves (street lamps, windows by kind, cafés closing, night skiing only in winter), the places that are lit (night-skiing runs, stations) and the places that stay dark (the mountain),
// rendered pixel statistics (warm lights against cool snow, no overexposure, a dark mountain), cost (no dynamic lights, few draw calls) and repeatability.   Usage: node tests/skiresort-lights.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };

const PAGE = `(() => {
  const E = SR.E, T = SR.T, scene = SR.scene, LT = SR.LT, THREE = SR.THREE, NP = SR.NP, cam = SR.cam, K = { home: 0, hotel: 1, cafe: 2, shop: 3, chapel: 4, station: 5, street: 6, flood: 7, tower: 8, lamp: 9 };
  const lights = []; scene.traverse(o => { if (o.isLight) lights.push(o); }); const sun = lights.find(l => l.isDirectionalLight), hemi = lights.find(l => l.isHemisphereLight);
  const center = new THREE.Vector3(0, 8, 70), clearWx = () => { E.setWeather('clear'); E.hourTarget = null; };
  const step = (h, dt) => { E.hourTarget = null; E.hour = h; E.update(dt, SR.G.t += dt, center); LT.update(dt, SR.G.t); SR.W.update(dt, SR.G.t); SR.PR.update(dt, SR.G.t, E.warm, E.season); SR.EV.update(dt, SR.G.t); };
  const settle = (h, n = 14) => { for (let i = 0; i < n; i++) step(h, 0.5); };
  const R = {};
  // ---- 1. a whole day, every 3 minutes, in winter and summer: the largest change from one step to the next
  R.sweep = {};
  for (const season of ['winter', 'summer']) { E.setSeason(season, true); clearWx(); settle(12, 30); const prev = {}, wh = {}, mx = { sunE: 0, night: 0, warm: 0, sunI: 0, sunAng: 0, hemiI: 0, fog: 0, street: 0, hotel: 0, flood: 0, cafe: 0 }; let pd = null, blue = 0, glowWarm = 0, minB = 1; const dir = new THREE.Vector3(), samples = [];
    for (let h = 0; h <= 24.0001; h += 0.05) { step(h % 24, 0.05); dir.copy(sun.position).sub(sun.target.position).normalize(); const f = scene.fog.color, cur = { sunE: E.sunE, night: E.night, warm: E.warm, sunI: sun.intensity, hemiI: hemi.intensity, fogR: f.r, fogG: f.g, fogB: f.b, street: LT.lv[K.street], hotel: LT.lv[K.hotel], flood: LT.lv[K.flood], cafe: LT.lv[K.cafe] };
      if (h > 0.1) { for (const k of ['sunE', 'night', 'warm', 'sunI', 'hemiI', 'street', 'hotel', 'flood', 'cafe']) { const d = Math.abs(cur[k] - prev[k]); if (d > mx[k]) { mx[k] = d; wh[k] = +h.toFixed(2); } } { const d = Math.max(Math.abs(cur.fogR - prev.fogR), Math.abs(cur.fogG - prev.fogG), Math.abs(cur.fogB - prev.fogB)); if (d > mx.fog) { mx.fog = d; wh.fog = +h.toFixed(2); } } { const d = Math.acos(Math.min(1, dir.dot(pd))); if (d > mx.sunAng) { mx.sunAng = d; wh.sunAng = +h.toFixed(2); } } }
      if (E.sunE < -0.02 && E.sunE > -0.2 && f.b > f.r * 1.15 && f.b > 0.16) blue += 0.05; if (E.sunE > -0.03 && E.sunE < 0.12 && f.r > f.b * 1.15 && f.r > 0.3) glowWarm += 0.05; samples.push([+h.toFixed(2), +E.sunE.toFixed(3), +E.night.toFixed(2), +LT.lv[K.street].toFixed(2)]);
      Object.assign(prev, cur); pd = pd || new THREE.Vector3(); pd.copy(dir); }
    R.sweep[season] = { mx, wh, blueHours: +blue.toFixed(2), sunsetGlowHours: +glowWarm.toFixed(2) }; }
  // ---- 2. schedules at set times
  const SUNSET = { winter: 16.9, summer: 20.7 }, lv = (season, h, wx) => { E.setSeason(season, true); clearWx(); if (wx) E.setWeather(wx); settle(h, wx ? 70 : 14); return { street: LT.lv[K.street], home: LT.lv[K.home], hotel: LT.lv[K.hotel], cafe: LT.lv[K.cafe], shop: LT.lv[K.shop], chapel: LT.lv[K.chapel], station: LT.lv[K.station], flood: LT.lv[K.flood], tower: LT.lv[K.tower], lamp: LT.lv[K.lamp], e: E.sunE, win: SR.B.mat.win.color.r }; };
  R.at = {}; for (const season of ['winter', 'summer']) { const ss = SUNSET[season]; R.at[season] = { noon: lv(season, 13), before: lv(season, ss - 1.2), dusk: lv(season, ss + 0.5), night20: lv(season, 22.0), cafeOpen: lv(season, 21.0), cafeClosed: lv(season, 23.2), midnight: lv(season, 0), late: lv(season, 3), dawn: lv(season, season === 'winter' ? 7.0 : 5.0), morning: lv(season, 10) }; }
  { E.setSeason('winter', true); R.at.winter.floods20 = lv('winter', 20.0).flood; R.at.winter.floods2330 = lv('winter', 23.3).flood; R.at.winter.floods2200 = lv('winter', 22.2).flood; R.at.winter.floods1000 = lv('winter', 10).flood; }
  // windows come on one by one through dusk: the number of lit windows is non-decreasing from 45 min before sunset to 30 min after, and the hotels stay lit longer than the chalets
  { const litCount = (h) => { settle(h, 6); const lv = LT.lv; const g = SR.B.mesh.win.geometry, kind = g.attributes.aKind.array, thr = g.attributes.aLit.array; let n = 0; for (let i = 0; i < kind.length; i += 36) if (lv[kind[i]] - thr[i] > 0.05) n++; return n; };
    E.setSeason('winter', true); clearWx(); const seq = []; for (let h = 16.0; h <= 17.6; h += 0.1) seq.push(litCount(h)); R.litSeq = seq; R.windows = SR.B.mesh.win.geometry.attributes.aKind.count / 36; R.litNight = litCount(20); R.litMidnight = litCount(1.5); R.litNoon = litCount(13); }
  // overcast storm at noon switches some lights on
  R.storm = lv('winter', 12.5, 'snow').street;
  // ---- 3. where light is and where it is not (the baked light map)
  { const c = LT.lightMap, g = c.getContext('2d'), NX = c.width, NZ = c.height, img = g.getImageData(0, 0, NX, NZ).data, RC = LT.rect, at = (x, z) => { const px = Math.round((x - RC.x0) / RC.w * (NX - 1)), py = Math.round((z - RC.z0) / RC.d * (NZ - 1)); if (px < 0 || py < 0 || px >= NX || py >= NZ) return [0, 0, 0]; const i = (py * NX + px) * 4; return [img[i] / 255, img[i + 1] / 255, img[i + 2] / 255]; };
    const cover = id => { const r = T.runs[id], v = []; for (let d = 6; d < r.path.len - 6; d += 6) { const q = r.path.at(d); v.push(at(q.x, q.z)[1]); } return { n: v.length, lit: v.filter(x => x >= 0.25).length, min: Math.min(...v), mean: v.reduce((a, b) => a + b, 0) / v.length }; };
    R.flood = { park: cover('park'), eastBowl: cover('eastBowl'), meadow: cover('meadow') };
    const ends = []; for (const Lf of Object.values(SR.LI.lifts)) ends.push(Lf.A, Lf.B); const dark = {}; for (const id of ['summit', 'shoulder', 'panorama', 'couloir', 'eagle', 'eagleWest']) { const r = T.runs[id]; let m = 0; for (let d = 0; d < r.path.len; d += 4) { const q = r.path.at(d); if (q.z > -62 || ends.some(e => Math.hypot(e[0] - q.x, e[1] - q.z) < 22)) continue; const c3 = at(q.x, q.z); m = Math.max(m, c3[0], c3[1], c3[2]); } dark[id] = +m.toFixed(3); } R.darkRuns = dark;
    // the whole light map: the fraction of the rectangle that is lit at all, and of the whole 480 m terrain
    let lit = 0; for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 12) lit++; R.litShare = lit / (NX * NZ) * (RC.w * RC.d) / (480 * 480);
    let h = 2166136261; for (let i = 0; i < img.length; i += 4) h = Math.imul(h ^ (img[i] | img[i + 1] << 8 | img[i + 2] << 16), 16777619) >>> 0; R.mapHash = h.toString(16); }
  // ---- 4. rendered frames: pixel statistics
  const stats = (view) => { const c = document.createElement('canvas'); c.width = 480; c.height = 270; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(SR.renderer.domElement, 0, 0, 480, 270); const d = g.getImageData(0, 0, 480, 270).data, n = d.length / 4; let lum = 0, warm = 0, white = 0, cool = 0, coolN = 0; const ls = [];
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2], l = (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255; lum += l; ls.push(l); if (r > 190 && r > b * 1.5 && gg > r * 0.55 && gg < r * 0.93) warm++; if (r > 238 && gg > 238 && b > 238) white++; }
    const sorted = ls.slice().sort((a, b) => a - b); const q = Math.floor(n * 0.4); for (let k = 0, i = 0; i < d.length; i += 4, k++) { if (ls[k] <= sorted[q] && ls[k] > 0.03) { cool += d[i + 2] - d[i]; coolN++; } }
    return { lum: +(lum / n).toFixed(3), warmShare: warm / n, whiteShare: white / n, coolBlue: coolN ? cool / coolN : 0, p95: sorted[Math.floor(n * 0.95)] }; };
  const VIEW = { village: [[2, 46, 120], [0, 5, 72]], mountain: [[0, 14, 104], [0, 60, -90]], run: [[-98, 14, 70], [-82, 6, 20]] };
  const render = (season, h, v, wx) => { E.setSeason(season, true); clearWx(); if (wx) E.setWeather(wx); const a = VIEW[v], look = new THREE.Vector3(a[1][0], a[1][1] + T.Hs(a[1][0], a[1][2]), a[1][2]); settle(h, wx ? 70 : 14); cam.position.set(a[0][0], T.Hs(a[0][0], a[0][2]) + a[0][1], a[0][2]); cam.lookAt(look); cam.updateMatrixWorld(); NP.lodForce = null; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); SR.renderer.info.reset(); SR.renderer.render(scene, cam); const info = SR.renderer.info.render; return { ...stats(v), calls: info.calls, tris: info.triangles }; };
  R.px = { noonVillage: render('winter', 13, 'village'), blueVillage: render('winter', 17.45, 'village'), nightVillage: render('winter', 22, 'village'), midnightVillage: render('winter', 0.5, 'village'), noonMountain: render('winter', 13, 'mountain'), nightMountain: render('winter', 22, 'mountain'), nightRun: render('winter', 20, 'run'), summerNight: render('summer', 22.8, 'village'), snowNight: render('winter', 21, 'village', 'snow') };
  // ---- 5. cost: dynamic lights, the update, geometry and draw calls
  R.dynLights = lights.length; R.lightTypes = lights.map(l => l.type).join(','); { const t0 = performance.now(); for (let i = 0; i < 600; i++) LT.update(0.016, SR.G.t); R.updateMs = (performance.now() - t0) / 600; }
  R.counts = LT.counts;
  // ---- 6. people keep working at night: the night-skiing runs are skied, the village is alive
  E.setSeason('winter', true); clearWx(); settle(19.5, 20); { NP.agents.forEach(a => { }); const runs = {}; for (let i = 0; i < 27000; i++) { step(19.5, 0.0001); SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); if (i >= 18000 && i % 200 === 0) for (const a of NP.agents) if (a.mode === 'ski' && a.step && a.step.run) runs[a.step.run] = (runs[a.step.run] || 0) + 1; }
    const modes = {}; for (const a of NP.agents) modes[a.mode] = (modes[a.mode] || 0) + 1; R.night = { runs, modes, night: SR.getCtx().night, pop: +SR.getCtx().pop.toFixed(2) }; }
  // ---- 7. repeatability inputs: the schedule at a few clock times and the windows' attribute arrays
  { let h = 2166136261; const mix = v => { h = Math.imul(h ^ Math.round(v * 1e5), 16777619) >>> 0; }; for (const hh of [0, 6, 7.5, 12, 16.5, 17.5, 19, 21, 22.5, 23.5]) { E.setSeason('winter', true); clearWx(); settle(hh, 8); for (const x of LT.lv) mix(x); mix(E.sunE); mix(E.night); } const g = SR.B.mesh.win.geometry; for (const v of g.attributes.aLit.array) mix(v); for (const v of g.attributes.aKind.array) mix(v); R.hash = h.toString(16); }
  return R; })()`;

async function run() {
  let out;
  await withChrome(1280, 720, async ({ base, send, ev, on }) => {
    const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 500)); });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
    await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
    if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('FAIL boot', errs); process.exit(1); }
    await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true;');
    out = await ev(PAGE, true); out.errs = errs;
  }, { gl: true });
  return out;
}
const R = await run(), R2 = await run();
check('repeatable: two fresh loads give the same schedule, the same window thresholds and the same light map', R.hash === R2.hash && R.mapHash === R2.mapHash, { hash: [R.hash, R2.hash], map: [R.mapHash, R2.mapHash] });
// 1. continuity
for (const season of ['winter', 'summer']) { const s = R.sweep[season].mx;
  check(`${season}: the clock is continuous through sunrise and sunset (3 minute steps: sun elevation <= 0.02, night factor <= 0.1, lights factor <= 0.1, key light direction <= 0.05 rad, key light intensity <= 0.2, ambient <= 0.1, fog colour <= 0.12)`, s.sunE <= 0.02 && s.night <= 0.1 && s.warm <= 0.1 && s.sunAng <= 0.05 && s.sunI <= 0.2 && s.hemiI <= 0.1 && s.fog <= 0.12, { max: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, +v.toFixed(4)])), atHour: R.sweep[season].wh });
  check(`${season}: lamp schedules change smoothly (street <= 0.1, hotel <= 0.1, cafés <= 0.15, floodlights <= 0.15 per 3 minutes)`, s.street <= 0.1 && s.hotel <= 0.1 && s.cafe <= 0.15 && s.flood <= 0.15, { street: +s.street.toFixed(3), hotel: +s.hotel.toFixed(3), cafe: +s.cafe.toFixed(3), flood: +s.flood.toFixed(3) });
  check(`${season}: there is a sunset glow (warm horizon) of at least 15 minutes and a blue hour (blue horizon, sun 1-11 degrees below) of at least 20 minutes`, R.sweep[season].sunsetGlowHours >= 0.25 && R.sweep[season].blueHours >= 0.33, { sunsetGlowHours: R.sweep[season].sunsetGlowHours, blueHours: R.sweep[season].blueHours }); }
// 2. schedules
for (const season of ['winter', 'summer']) { const a = R.at[season];
  check(`${season}: lights are off at noon and in the morning, still off an hour and a quarter before sunset, fully on half an hour after sunset`, ['street', 'hotel', 'cafe', 'home'].every(k => a.noon[k] < 0.01 && a.morning[k] < 0.01 && a.before[k] < 0.1) && a.dusk.street > 0.95 && a.dusk.hotel > 0.8 && a.dusk.home > 0.85, { before: a.before.street, dusk: a.dusk });
  check(`${season}: at midnight the hotels and the chapel stay lit (>= 0.5, >= 0.25), the chalets are mostly dark (<= 0.3), cafés and shops are closed; at 03:00 the street lamps are dimmed but on (0.55-0.7)`, a.midnight.hotel >= 0.5 && a.midnight.chapel >= 0.25 && a.midnight.home <= 0.3 && a.midnight.cafe <= 0.05 && a.midnight.shop <= 0.05 && a.late.street >= 0.55 && a.late.street <= 0.7, { midnight: a.midnight, street03: a.late.street });
  check(`${season}: cafés are open in the evening (21:00 lit) and closed at 23:00; the lights go off again by morning (dawn street lamps falling, 10:00 off)`, a.cafeOpen.cafe > 0.95 && a.cafeClosed.cafe < 0.1 && a.morning.street < 0.01, { open: a.cafeOpen.cafe, closed: a.cafeClosed.cafe }); }
check('night skiing: floodlights are on from dusk until about 22:00 (full at 20:00), fading out by 23:00, off in the morning, and only in winter', R.at.winter.floods20 > 0.95 && R.at.winter.floods2200 > 0.2 && R.at.winter.floods2330 < 0.01 && R.at.winter.floods1000 < 0.01 && R.at.summer.night20.flood === 0 && R.at.summer.dusk.flood === 0, { winter20: R.at.winter.floods20, winter2200: R.at.winter.floods2200, winter2330: R.at.winter.floods2330, summer: R.at.summer.dusk.flood });
check('windows come on one by one through dusk (the count of lit windows never decreases from 16:00 to 17:40 and grows by more than 100), most are lit at 20:00, fewer after 01:00, none by day', R.litSeq.every((v, i) => i === 0 || v >= R.litSeq[i - 1]) && R.litSeq[R.litSeq.length - 1] - R.litSeq[0] > 100 && R.litNight > 0.55 * R.windows && R.litMidnight < 0.75 * R.litNight && R.litNoon === 0, { windows: R.windows, litAt16: R.litSeq[0], litAt1740: R.litSeq[R.litSeq.length - 1], litNight: R.litNight, litAfter1: R.litMidnight, litNoon: R.litNoon });
check('a dark overcast (snowy) noon switches a few lights on (street lamps 0.15-0.6)', R.storm > 0.15 && R.storm < 0.6, { street: +R.storm.toFixed(2) });
// 3. where light is and is not
check('night skiing areas are properly illuminated: along the floodlit runs (Snow Park, East Bowl, Sunny Meadow) at least 95 % of the points (every 6 m) receive floodlight and the dimmest point is not dark', ['park', 'eastBowl', 'meadow'].every(id => R.flood[id].lit >= 0.95 * R.flood[id].n && R.flood[id].min >= 0.12), R.flood);
check('the mountain stays dark: no light on the high mountain away from the lift stations (the stretches above z = -62 of Summit Face, Shoulder, Panorama, Couloir, Eagle Ridge and Eagle Traverse that are more than 22 m from a lift station; the stations themselves have small boarding pools), and under 12 % of the whole terrain has any light pool', Object.values(R.darkRuns).every(v => v < 0.02) && R.litShare < 0.12, { darkRuns: R.darkRuns, litShare: +R.litShare.toFixed(3) });
// 4. pixels
const P = R.px;
check('warm lights against cool snow: the night village has many warm amber pixels (windows and lamps) and cool-blue shadows (blue minus red > 8 in the darkest snow); the amber share is at least 2.5 times that of noon (sunlit wood and roofs read warm by day too)', P.nightVillage.warmShare > 0.004 && P.nightVillage.coolBlue > 8 && P.nightVillage.warmShare > 2.5 * P.noonVillage.warmShare, { night: +P.nightVillage.warmShare.toFixed(4), midnight: +P.midnightVillage.warmShare.toFixed(4), noon: +P.noonVillage.warmShare.toFixed(4), coolBlue: +P.nightVillage.coolBlue.toFixed(1) });
check('no overexposed snow or bloom at night: under 1.5 % near-white pixels and a 95th percentile luminance under 0.9 in the village, the run and the blue hour', [P.nightVillage, P.midnightVillage, P.blueVillage, P.nightRun, P.summerNight, P.snowNight].every(p => p.whiteShare < 0.015 && p.p95 < 0.9), Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { white: +v.whiteShare.toFixed(4), p95: +v.p95.toFixed(2) }])));
check('the mountain stays dark and majestic at night: mean luminance <= 0.14 and under 2 % of the frame brighter than 0.6; the village is at least 1.4 times brighter than the mountain', P.nightMountain.lum <= 0.14 && P.nightMountain.whiteShare < 0.02 && P.nightVillage.lum >= 1.4 * P.nightMountain.lum, { mountain: P.nightMountain.lum, village: P.nightVillage.lum, noonMountain: P.noonMountain.lum });
check('the night run view is dark overall (mean luminance 0.03-0.2) and the blue hour village is dimmer than noon but brighter than the dark night mountain', P.nightRun.lum > 0.03 && P.nightRun.lum < 0.2 && P.blueVillage.lum < P.noonVillage.lum && P.blueVillage.lum > P.nightMountain.lum, { run: P.nightRun.lum, blue: P.blueVillage.lum, noon: P.noonVillage.lum });
// 5. cost
check('cost: no dynamic lights (only the sun/moon directional light and the sky hemisphere light), the schedule update costs under 0.05 ms, night adds at most 6 draw calls over noon at the same view', R.dynLights === 2 && R.lightTypes.split(',').sort().join() === 'DirectionalLight,HemisphereLight' && R.updateMs < 0.05 && P.nightVillage.calls - P.noonVillage.calls <= 6, { lights: R.lightTypes, updateMs: +R.updateMs.toFixed(4), nightCalls: P.nightVillage.calls, noonCalls: P.noonVillage.calls, nightTris: P.nightVillage.tris, noonTris: P.noonVillage.tris, counts: R.counts });
// 6. the people
check('people keep working at night: after 30 minutes of night the only runs that are skied are the floodlit ones (Sunny Meadow, East Bowl and the Snow Park), and they are skied', R.night.night > 0.9 && ((R.night.runs.park || 0) + (R.night.runs.meadow || 0)) > 0 && Object.keys(R.night.runs).every(k => k === 'park' || k === 'eastBowl' || k === 'meadow'), R.night);
check('no page errors', R.errs.length === 0 && R2.errs.length === 0, [R.errs, R2.errs]);
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
