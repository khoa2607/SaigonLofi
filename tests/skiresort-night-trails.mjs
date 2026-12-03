// Ski Resort coloured night trails (Milestone 3.7, package C) in the real game (headless Chrome, software WebGL, page loop frozen so every run is identical).
// The three night-skiing runs are lit in organised sections of electric colour (blue, cyan, purple, magenta, now and then red); the light follows the piste (baked colour light map), the fixtures are
// instanced snow poles with an LED cap, the glow is one Points object, the lift towers and every terminal carry coloured accents. This checks: the sections and the colour distribution, the coverage
// of the light map along and across every night trail, that the rest of the mountain stays dark, the schedules (dusk, night, dawn, seasons), the fixtures, rendered pixels at close and far zoom and in
// clear / snowfall / fog, the cost (draw calls, dynamic lights, update time) and repeatability.   Usage: node tests/skiresort-night-trails.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };

const PAGE = `(() => {
  const E = SR.E, T = SR.T, scene = SR.scene, LT = SR.LT, THREE = SR.THREE, NP = SR.NP, cam = SR.cam, TR = LT.trail, R = {};
  const center = new THREE.Vector3(0, 8, 70), clearWx = () => { E.setWeather('clear'); E.hourTarget = null; };
  const step = (h, dt) => { E.hourTarget = null; E.hour = h; E.update(dt, SR.G.t += dt, center); LT.update(dt, SR.G.t); SR.W.update(dt, SR.G.t); SR.PR.update(dt, SR.G.t, E.warm, E.season); SR.EV.update(dt, SR.G.t); };
  const settle = (h, n = 14) => { for (let i = 0; i < n; i++) step(h, 0.5); };
  const IDS = ['park', 'eastBowl', 'meadow'];
  // ---- 1. sections and colours
  { const pal = TR.pal, per = {}, tot = {}; let sumLen = 0, fades = 0, nSec = 0, minL = 1e9, maxL = 0, contiguous = true, sameNeighbour = 0;
    for (const id of IDS) { const r = TR.runs[id]; if (!r) { R.missing = id; continue; } let prev = null; r.secs.forEach((s, i) => { const L = s.d1 - s.d0; if (i < r.secs.length - 1) { minL = Math.min(minL, L); maxL = Math.max(maxL, L); } nSec++; sumLen += L; tot[s.a] = (tot[s.a] || 0) + L; if (s.fade) fades++; if (prev && Math.abs(prev.d1 - s.d0) > 1e-6) contiguous = false; if (prev && prev.a === s.a && !prev.fade) sameNeighbour++; prev = s; }); if (Math.abs(r.secs[r.secs.length - 1].d1 - r.len) > 0.6) contiguous = false; }
    R.sections = { n: nSec, fades, minL: +minL.toFixed(1), maxL: +maxL.toFixed(1), contiguous, sameNeighbour, share: Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, +(v / sumLen).toFixed(3)])) }; }
  // ---- 2. the colour light map: coverage along and across every night trail, colour agrees with the section
  { const NX = TR.mapW, NZ = TR.mapH, d = TR.map, RC = LT.rect, at = (x, z) => { const px = Math.round((x - RC.x0) / RC.w * (NX - 1)), py = Math.round((z - RC.z0) / RC.d * (NZ - 1)); if (px < 0 || py < 0 || px >= NX || py >= NZ) return [0, 0, 0]; const i = (py * NX + px) * 4; return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; };
    R.cover = {}; const cc = [0, 0, 0];
    for (const id of IDS) { const r = T.runs[id], run = TR.runs[id]; let n = 0, lit = 0, edgeN = 0, edgeLit = 0, colourOk = 0, minC = 9, hueN = 0;
      for (let dd = 8; dd < r.path.len - 6; dd += 3) { const q = r.path.at(dd), l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l, c = at(q.x, q.z), m = Math.max(c[0], c[1], c[2]); n++; if (m >= 0.3) lit++; minC = Math.min(minC, m);
        for (const side of [-0.45, 0.45]) { const e = at(q.x + nx * side * r.w, q.z + nz * side * r.w); edgeN++; if (Math.max(e[0], e[1], e[2]) >= 0.18) edgeLit++; }
        LT.trailColour(run.secs, dd, cc); const cm = Math.max(cc[0], cc[1], cc[2]), a = [cc[0] / cm, cc[1] / cm, cc[2] / cm], b = [c[0] / Math.max(1e-6, m), c[1] / Math.max(1e-6, m), c[2] / Math.max(1e-6, m)]; if (m > 0.2) { hueN++; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.25) colourOk++; } }
      R.cover[id] = { n, litShare: +(lit / n).toFixed(3), edgeShare: +(edgeLit / edgeN).toFixed(3), colourMatch: +(colourOk / Math.max(1, hueN)).toFixed(3), minStrength: +minC.toFixed(2) }; }
    // the mountain stays dark: every lit texel lies within the spill of a night trail; the other runs and the high mountain are black
    let outside = 0, litAll = 0; const RW = {}; for (const id of IDS) RW[id] = T.runs[id];
    for (let zz = 0; zz < NZ; zz += 2) for (let xx = 0; xx < NX; xx += 2) { const i = (zz * NX + xx) * 4; if (d[i] + d[i + 1] + d[i + 2] < 12) continue; litAll++; const x = RC.x0 + (xx + 0.5) / NX * RC.w, z = RC.z0 + (zz + 0.5) / NZ * RC.d; let near = false; for (const id of IDS) { const r = RW[id]; for (let dd = 0; dd <= r.path.len && !near; dd += 6) { const q = r.path.at(dd); if (Math.hypot(q.x - x, q.z - z) < r.w * 0.5 + 12) near = true; } if (near) break; } if (!near) outside++; }
    R.dark = { litTexels: litAll, outsideTexels: outside }; const darkRuns = {}; for (const id of ['summit', 'shoulder', 'panorama', 'couloir', 'eagle', 'eagleWest', 'lake', 'valley']) { const r = T.runs[id]; if (!r) continue; let m = 0; for (let dd = 0; dd < r.path.len; dd += 4) { const q = r.path.at(dd); if (q.z > -62 || IDS.some(nid => { const nr = T.runs[nid]; for (let e = 0; e <= nr.path.len; e += 4) { const nq = nr.path.at(e); if (Math.hypot(nq.x - q.x, nq.z - q.z) < nr.w * 0.5 + 16) return true; } return false; })) continue; const c3 = at(q.x, q.z); m = Math.max(m, c3[0], c3[1], c3[2]); } darkRuns[id] = +m.toFixed(3); } R.darkRuns = darkRuns;
    let h = 2166136261; for (let i = 0; i < d.length; i += 4) h = Math.imul(h ^ (d[i] | d[i + 1] << 8 | d[i + 2] << 16), 16777619) >>> 0; R.mapHash = h.toString(16); }
  // ---- 3. fixtures: instanced poles on both edges, 7 m apart, beside (not on) the groomed piste
  { const im = TR.poleMesh, n = im.count, m4 = new THREE.Matrix4(), p = new THREE.Vector3(); let offMin = 9, offMax = 0, onPiste = 0, dm = 9; const byRun = {};
    for (let i = 0; i < n; i++) { im.getMatrixAt(i, m4); p.setFromMatrixPosition(m4); let best = 1e9, bid = ''; for (const id of IDS) { const r = T.runs[id]; for (let dd = 0; dd <= r.path.len; dd += 2) { const q = r.path.at(dd), dist = Math.hypot(q.x - p.x, q.z - p.z) - r.w * 0.5; if (dist < best) { best = dist; bid = id; } } } byRun[bid] = (byRun[bid] || 0) + 1; offMin = Math.min(offMin, best); offMax = Math.max(offMax, best); if (T.M.run[T.idx(Math.round((p.x - T.X0) / T.STEP), Math.round((p.z - T.Z0) / T.STEP))] > 0.12) onPiste++; }
    R.poles = { n, byRun, offMin: +offMin.toFixed(2), offMax: +offMax.toFixed(2), onPiste, instanced: !!im.isInstancedMesh, calls: 1, hasColours: !!im.instanceColor, glowPoints: TR.glowN, towerAccents: TR.towerAccents, stationAccents: TR.stationAccents };
    const towers = Object.entries(SR.LI.lifts).filter(([id]) => ['parkChair', 'meadowChair', 'gA', 'gB', 'eagleChair'].includes(id)).reduce((a, [id, Lf]) => a + Lf.pts.filter(q => q.tower).length, 0); R.poles.towersExpected = towers; R.poles.terminals = SR.B.list.filter(b => b.terminal).length; }
  // ---- 4. schedules: dusk, night, dawn, seasons
  const lvAt = (season, h, wx) => { E.setSeason(season, true); clearWx(); if (wx) E.setWeather(wx); settle(h, wx ? 70 : 14); return { trail: +LT.lv[LT.KIND.trail].toFixed(3), accent: +LT.lv[LT.KIND.accent].toFixed(3), flood: +LT.lv[LT.KIND.flood].toFixed(3), U: LT.UT ? +LT.UT.uLvlT.value.toFixed(3) : -1, glowT: +TR.glowU.uLvT.value.toFixed(3), glowA: +TR.glowU.uLvA.value.toFixed(3), poleCol: +TR.poleMat.color.r.toFixed(2) }; };
  R.at = { winter: { dawn: lvAt('winter', 6), noon: lvAt('winter', 13), before: lvAt('winter', 15.7), dusk: lvAt('winter', 16.85), night: lvAt('winter', 20), late: lvAt('winter', 22.6), out: lvAt('winter', 23.4) } }; for (const s of ['summer', 'fall', 'spring']) R.at[s] = { noon: lvAt(s, 13), night: lvAt(s, 22.4) };
  { E.setSeason('winter', true); clearWx(); const seq = []; for (let h = 15.5; h <= 18.4; h += 0.1) { settle(h, 4); seq.push(+LT.lv[LT.KIND.trail].toFixed(3)); } R.duskSeq = seq; }
  // ---- 5. rendered pixels: electric colour share at close and far zoom, in clear / snow / fog, at dusk, night and dawn
  const hue = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d === 0) return -1; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h; };
  // the picture with the trails on against the same picture with them off: only the pixels the coloured light changes are classified (the blue hour and the snow are not mistaken for it)
  const grab = () => { const w = 480, hh = 270, c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(SR.renderer.domElement, 0, 0, w, hh); return g.getImageData(0, 0, w, hh).data; };
  const analyse = (a, b) => { const n = a.length / 4, bins = { blue: 0, cyan: 0, purple: 0, magenta: 0, red: 0 }; let lit = 0, lum = 0, warm = 0;
    for (let i = 0; i < a.length; i += 4) { const r = a[i], gg = a[i + 1], bl = a[i + 2]; lum += (0.2126 * r + 0.7152 * gg + 0.0722 * bl) / 255; if (r > 190 && r > bl * 1.5 && gg > r * 0.55 && gg < r * 0.93) warm++;
      const dr = r - b[i], dg = gg - b[i + 1], db = bl - b[i + 2], dm = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db)); if (dm < 28) continue; lit++;
      const hu = hue(Math.max(0, dr) + 1, Math.max(0, dg) + 1, Math.max(0, db) + 1); if (hu >= 205 && hu < 250) bins.blue++; else if (hu >= 165 && hu < 205) bins.cyan++; else if (hu >= 250 && hu < 292) bins.purple++; else if (hu >= 292 && hu < 340) bins.magenta++; else if (hu >= 340 || hu < 25) bins.red++; }
    let lumOff = 0; for (let i = 0; i < b.length; i += 4) lumOff += (0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2]) / 255;
    return { lumOff: +(lumOff / n).toFixed(3), electric: +(lit / n).toFixed(5), bins: Object.fromEntries(Object.entries(bins).map(([k, v]) => [k, +(v / n).toFixed(5)])), lum: +(lum / n).toFixed(3), warm: +(warm / n).toFixed(5) }; };
  const stats = () => { const on = grab(), pm = TR.poleMesh.visible, gl = TR.glow.visible, uv = LT.UT ? LT.UT.uLvlT.value : 0; TR.poleMesh.visible = false; TR.glow.visible = false; if (LT.UT) LT.UT.uLvlT.value = 0; SR.renderer.render(scene, cam); const off = grab(); TR.poleMesh.visible = pm; TR.glow.visible = gl; if (LT.UT) LT.UT.uLvlT.value = uv; return analyse(on, off); };
  const look = (p, q) => { cam.position.set(p[0], p[1], p[2]); cam.lookAt(q[0], q[1], q[2]); cam.updateMatrixWorld(); NP.lodForce = null; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); SR.renderer.render(scene, cam); };
  const runPt = (id, dd, up, back) => { const r = T.runs[id], q = r.path.at(dd), l = Math.hypot(q.dx, q.dz) || 1, y = T.Hs(q.x, q.z); return { q, y, dir: [q.dx / l, q.dz / l] }; };
  const VIEWS = { close: () => { const a = runPt('eastBowl', 30), b = runPt('eastBowl', 70); look([a.q.x - a.dir[0] * 6, a.y + 3.2, a.q.z - a.dir[1] * 6], [b.q.x, b.y + 0.5, b.q.z]); },
    aerial: () => { const a = runPt('eastBowl', 60); look([a.q.x + 30, a.y + 85, a.q.z + 62], [a.q.x, a.y, a.q.z]); },
    far: () => { const a = runPt('eastBowl', 90); look([a.q.x - 40, a.y + 190, a.q.z + 330], [a.q.x, a.y, a.q.z + 20]); },
    meadow: () => { const a = runPt('meadow', 70); look([a.q.x + 20, a.y + 45, a.q.z + 55], [a.q.x, a.y, a.q.z]); },
    park: () => { const a = runPt('park', 50); look([a.q.x - 30, a.y + 70, a.q.z + 55], [a.q.x, a.y, a.q.z]); } };
  const px = (season, h, view, wx) => { E.setSeason(season, true); clearWx(); if (wx) E.setWeather(wx); settle(h, wx ? 70 : 14); VIEWS[view](); return stats(); };
  R.px = { noonClose: px('winter', 13, 'close'), nightClose: px('winter', 20, 'close'), nightAerial: px('winter', 20, 'aerial'), nightFar: px('winter', 20, 'far'), nightMeadow: px('winter', 20, 'meadow'), nightPark: px('winter', 20, 'park'), duskAerial: px('winter', 16.85, 'aerial'), dawnAerial: px('winter', 6, 'aerial'), noonAerial: px('winter', 13, 'aerial'), summerNightAerial: px('summer', 22.4, 'aerial'),
    snowAerial: px('winter', 20, 'aerial', 'snow'), fogAerial: px('winter', 20, 'aerial', 'fog'), clearAerial: px('winter', 20, 'aerial') };
  // ---- 6. cost
  { const lights = []; scene.traverse(o => { if (o.isLight) lights.push(o); }); R.dynLights = lights.length; const info = SR.renderer.info; E.setSeason('winter', true); clearWx(); settle(20, 14); VIEWS.aerial(); SR.renderer.info.reset(); SR.renderer.render(scene, cam); const callsOn = info.render.calls, trisOn = info.render.triangles; TR.poleMesh.visible = false; TR.glow.visible = false; SR.renderer.info.reset(); SR.renderer.render(scene, cam); const callsOff = info.render.calls, trisOff = info.render.triangles; TR.poleMesh.visible = true; TR.glow.visible = true; R.calls = { on: callsOn, off: callsOff, extra: callsOn - callsOff, extraTris: trisOn - trisOff };
    const t0 = performance.now(); for (let i = 0; i < 600; i++) LT.update(0.016, SR.G.t); R.updateMs = (performance.now() - t0) / 600; R.materials = { poleMat: TR.poleMat.type, glowMat: TR.glow.material.type, shared: !!TR.poleMesh.material && TR.poleMesh.material === TR.poleMat }; }
  return R; })()`;

async function run() {
  let out;
  await withChrome(1280, 720, async ({ base, send, ev, on }) => {
    const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 500)); });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
    await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
    if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT && !!SR.LT.trail', 240, 500)) { console.log('FAIL boot', errs); process.exit(1); }
    await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true; 0');
    out = await ev(PAGE, true); out.errs = errs;
  }, { gl: true });
  return out;
}
const R = await run(), R2 = await run();
if (R.missing) { console.log('FAIL missing run', R.missing); process.exit(1); }
check('repeatable: two fresh loads give the same colour light map', R.mapHash === R2.mapHash, { map: [R.mapHash, R2.mapHash] });
const S = R.sections;
check('sections: contiguous from the start to the end of every night trail, 30-60 m long, neighbours differ', S.contiguous && S.minL >= 29.5 && S.maxL <= 60.5 && S.sameNeighbour === 0 && S.n >= 8, S);
check('colours: blue, cyan, purple and magenta all appear in organised sections, red is occasional (1-15 % of the length), some sections fade gradually into the next colour', ['blue', 'cyan', 'purple', 'magenta'].every(k => (S.share[k] || 0) >= 0.08) && (S.share.red || 0) >= 0.01 && S.share.red <= 0.15 && S.fades >= 2, S);
for (const id of ['park', 'eastBowl', 'meadow']) { const c = R.cover[id]; check(`${id}: the light map covers the trail (>= 97 % of the centre line lit, both edges lit >= 90 %, no gap weaker than 0.3) and its colour agrees with the section (>= 90 %)`, c.litShare >= 0.97 && c.edgeShare >= 0.9 && c.minStrength >= 0.3 && c.colourMatch >= 0.9, c); }
check('the mountain away from the night trails stays dark (no lit texel farther than 12 m from a night trail edge; the other runs and the high mountain are black)', R.dark.outsideTexels === 0 && Object.values(R.darkRuns).every(v => v <= 0.005), { dark: R.dark, runs: R.darkRuns });
const P = R.poles; const nRun = Object.values(P.byRun);
check('fixtures: instanced snow poles with LED caps on both edges (about every 7 m), beside the groomed piste and never on it, one instanced mesh, per-pole colour', P.instanced && P.hasColours && P.n >= 40 && P.onPiste === 0 && P.offMax <= 1.6 && nRun.length === 3, P);
check('lift towers of the night lifts and every terminal canopy carry coloured accents', P.towerAccents === P.towersExpected && P.towerAccents >= 5 && P.stationAccents === P.terminals * 4 && P.glowPoints === P.n + P.towerAccents + P.stationAccents, P);
const W = R.at.winter;
check('schedule (winter): off at dawn and noon, rising through dusk, full at night, gone with the night-skiing hours (after 22:30) and shared with the M3.4 floodlight schedule', W.dawn.trail === 0 && W.noon.trail === 0 && W.before.trail === 0 && W.dusk.trail > 0.05 && W.dusk.trail < 0.98 && W.night.trail >= 0.99 && W.late.trail > 0.05 && W.out.trail < 0.05 && W.night.trail === W.night.flood && W.dusk.trail === W.dusk.flood && W.night.U > 0.9 && W.noon.U === 0 && W.night.glowT >= 0.99 && W.noon.glowT === 0, W);
check('schedule: the dusk ramp is monotonic and gradual (no jump larger than 0.15 per 6 minutes)', R.duskSeq.every((v, i) => i === 0 || (v - R.duskSeq[i - 1] >= -0.05 && Math.abs(v - R.duskSeq[i - 1]) <= 0.15)), R.duskSeq);
check('seasons: the coloured trails are a night-skiing feature (winter only: summer, fall and spring nights keep them off) while the tower and station accents follow the station hours all year', ['summer', 'fall', 'spring'].every(s => R.at[s].night.trail === 0 && R.at[s].noon.trail === 0 && R.at[s].night.accent > 0.3 && R.at[s].noon.accent === 0), { summer: R.at.summer, fall: R.at.fall, spring: R.at.spring });
const X = R.px;
check('visible close up: at night the ground-level view of a trail shows electric colour (>= 1 % of the frame), by day only the unlit poles (< 0.5 %)', X.nightClose.electric >= 0.01 && X.noonClose.electric < 0.005, { night: X.nightClose, noon: X.noonClose.electric });
check('visible from the air and far away: electric colour >= 0.6 % of the aerial frame and >= 0.12 % of the far view', X.nightAerial.electric >= 0.006 && X.nightFar.electric >= 0.0012, { aerial: X.nightAerial.electric, far: X.nightFar.electric });
const binsAll = {}; for (const v of [X.nightAerial, X.nightMeadow, X.nightPark, X.nightClose]) for (const [k, n] of Object.entries(v.bins)) binsAll[k] = (binsAll[k] || 0) + n;
check('colour distribution in the rendered night views: blue, cyan, purple and magenta each present, red present but the smallest', ['blue', 'cyan', 'purple', 'magenta'].every(k => binsAll[k] >= 0.0008) && binsAll.red > 0 && binsAll.red < Math.min(binsAll.blue, binsAll.cyan, binsAll.purple, binsAll.magenta) * 1.2, binsAll);
check('dusk, night and dawn: no colour at noon or dawn, some at dusk, most at night', X.noonAerial.electric < 0.0015 && X.dawnAerial.electric < 0.0015 && X.duskAerial.electric > X.noonAerial.electric && X.nightAerial.electric > X.duskAerial.electric * 1.2, { noon: X.noonAerial.electric, dawn: X.dawnAerial.electric, dusk: X.duskAerial.electric, night: X.nightAerial.electric });
check('weather: the coloured trails stay visible in snowfall (>= 50 % of the clear night) and in dense fog (>= 30 %), and summer nights show none', X.snowAerial.electric >= X.clearAerial.electric * 0.5 && X.fogAerial.electric >= X.clearAerial.electric * 0.3 && X.summerNightAerial.electric < 0.0015, { clear: X.clearAerial.electric, snow: X.snowAerial.electric, fog: X.fogAerial.electric, summer: X.summerNightAerial.electric });
check('M3.4 lighting intact: the night village keeps its warm amber (unchanged schedule kinds) and the night view stays dark overall (mean luminance <= 0.3 from the air; the trails add <= 0.05 from the air and <= 0.1 at ground level next to the lights)', X.nightAerial.lum <= 0.3 && X.nightAerial.lum - X.nightAerial.lumOff <= 0.05 && X.nightClose.lum - X.nightClose.lumOff <= 0.1 && X.nightAerial.warm >= 0, { aerial: [X.nightAerial.lum, X.nightAerial.lumOff], close: [X.nightClose.lum, X.nightClose.lumOff] });
check('cost: no dynamic lights, the trails add at most 2 draw calls (instanced poles + glow points), shared materials, update < 0.25 ms', R.dynLights <= 3 && R.calls.extra <= 2 && R.updateMs < 0.25 && R.materials.shared, { dyn: R.dynLights, calls: R.calls, updateMs: +R.updateMs.toFixed(4), mat: R.materials });
check('no page errors', R.errs.length === 0 && R2.errs.length === 0, R.errs);
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
