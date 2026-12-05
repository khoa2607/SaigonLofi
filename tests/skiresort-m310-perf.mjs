// Ski Resort M3.10: performance in crowded scenes (headless Chrome, SOFTWARE WebGL: the GPU numbers are far lower; draw calls and triangles are hardware independent).
// Measures draw calls, triangles, geometries/textures held, simulation cost (NP.update, NP.render, whole sim step) and the CPU time of renderer.render for four views x three conditions.
// Usage: node tests/skiresort-m310-perf.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); if (!ok) fails.push(k); };
const BASE = [{ season: 'winter', hour: 12, wx: 'clear' }, { season: 'winter', hour: 22, wx: 'snow' }, { season: 'summer', hour: 14, wx: 'rain' }, { season: 'autumn', hour: 18, wx: 'fog' }]; const CONDS = BASE.concat(BASE); // second lap: seasons' lazily built props exist by then, so any growth is a leak
const rows = [];
await withChrome(1280, 720, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed'); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true; 0');
  for (const c of CONDS) {
    const r = await ev(`(() => { const E = SR.E, NP = SR.NP, T = SR.T, THREE = SR.THREE, R = SR.renderer, out = {}; if (E.season !== ${JSON.stringify(c.season)}) E.setSeason(${JSON.stringify(c.season)}, true); E.setWeather(${JSON.stringify(c.wx)}); E.hourTarget = null; E.hour = ${c.hour};
      const sim = () => { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); }; for (let i = 0; i < 1800; i++) sim();
      const gb = SR.B.terms['gA:bottom'].rec, views = { plaza: [[-10, 14, 118], [0, 4, 86]], liftBase: [[gb.x + 16, T.Hs(gb.x, gb.z) + 12, gb.z + 20], [gb.x, T.Hs(gb.x, gb.z) + 2, gb.z]], aerial: [[0, 260, 260], [0, 40, 60]], slope: [[60, T.Hs(60, -60) + 40, -20], [60, T.Hs(60, -60), -60]] };
      for (const [name, [cp, l]] of Object.entries(views)) { SR.cam.position.set(...cp); SR.cam.lookAt(...l); SR.cam.updateMatrixWorld(); for (let k = 0; k < 6; k++) E.update(0.5, SR.G.t += 0.5, SR.cam.position);
        const tU = [], tN = [], tR = []; let calls = 0, tris = 0; for (let i = 0; i < 7; i++) { let t0 = performance.now(); sim(); tU.push(performance.now() - t0); t0 = performance.now(); SR.W.update(0.1, SR.G.t); SR.LT.update(0.1, SR.G.t); SR.AT.update(0.1, SR.G.t, SR.cam.position); SR.PR.update(0.1, SR.G.t, E.warm, E.season); NP.render(0.1, SR.cam.position); tN.push(performance.now() - t0); t0 = performance.now(); R.info.reset(); R.render(SR.scene, SR.cam); R.getContext().finish(); tR.push(performance.now() - t0); calls = R.info.render.calls; tris = R.info.render.triangles; }
        const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1]; out[name] = { calls, tris, simMs: +med(tU).toFixed(2), updMs: +med(tN).toFixed(2), renderMs: +med(tR).toFixed(1), geos: R.info.memory.geometries, tex: R.info.memory.textures, agents: NP.agents.filter(a => !a.hid).length }; }
      return out; })()`, true);
    rows.push({ c, r }); console.log(JSON.stringify(c), JSON.stringify(r));
  }
}, { gl: true });
const all = rows.flatMap(x => Object.entries(x.r).map(([v, m]) => ({ v, ...m, c: x.c })));
check('draw calls stay under 700 in every view and condition', Math.max(...all.map(m => m.calls)) < 700, { max: Math.max(...all.map(m => m.calls)) });
check('triangles stay under 1.2M (measured 0.65-1.03M; trees and terrain dominate) in every view and condition', Math.max(...all.map(m => m.tris)) < 1200000, { max: Math.max(...all.map(m => m.tris)) });
check('simulation step (lifts + visitors) median under 3 ms', Math.max(...all.map(m => m.simMs)) < 3, { max: Math.max(...all.map(m => m.simMs)) });
check('per-frame updates (world, lights, atmosphere, props, NPC render) median under 6 ms', Math.max(...all.map(m => m.updMs)) < 6, { max: Math.max(...all.map(m => m.updMs)) });
const lap = i => all.filter((m, j) => (j >> 2) >= i * 4 && (j >> 2) < i * 4 + 4), last = a => a[a.length - 1];
check('GPU resources do not leak: on the second lap through the 4 seasons the geometry and texture counts are the same as on the first', last(lap(1)).geos === last(lap(0)).geos && last(lap(1)).tex === last(lap(0)).tex, { first: [last(lap(0)).geos, last(lap(0)).tex], second: [last(lap(1)).geos, last(lap(1)).tex] });
console.log('(renderer.render + finish() wall time under software WebGL (unreliable, async readback noise): ' + Math.min(...all.map(m => m.renderMs)) + '-' + Math.max(...all.map(m => m.renderMs)) + ' ms; not representative of a real GPU)');
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
