// Ski Resort M3.7 review screenshots (headless Chrome, software WebGL, page loop frozen): lift terminals (bottom approach, queue lanes, loading point, summit unloading, aerials),
// buildings on uneven ground, and the coloured night trails. Usage: node tests/skiresort-m37-shots.mjs [outDir] [filter]   (default docs/skiresort/screenshots/m3.7)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.7'), only = process.argv[3] || '';
fs.mkdirSync(out, { recursive: true });
// terminal views: [terminal key, camera (lx, height, t), look (lx, height, t)] in the terminal's frame (x lateral, queue lanes at x < 0, t along the line); abs views: [[x,h,z],[x,h,z]]
const SHOTS = [
  ['t01-gondola-base-approach', 'winter', 12.5, 'clear', { T: 'gA:bottom', c: [-9, 3.2, -24], l: [-3.5, 1.5, 2] }],
  ['t02-gondola-base-lanes-top', 'winter', 12.5, 'clear', { T: 'gA:bottom', c: [-3, 17, -14], l: [-3.5, 0, -6] }],
  ['t03-gondola-base-loading', 'winter', 12.5, 'clear', { T: 'gA:bottom', c: [-8, 2.6, -3], l: [-1.7, 1.4, 3] }],
  ['t04-gondola-base-aerial', 'winter', 12.5, 'clear', { T: 'gA:bottom', c: [14, 20, -16], l: [-1, 1, 3] }],
  ['t05-gondola-base-side', 'winter', 12.5, 'clear', { T: 'gA:bottom', c: [13, 3.5, 4], l: [0, 2.5, 3] }],
  ['t06-summit-unloading', 'winter', 12.5, 'clear', { T: 'gB:top', c: [10, 6, 12], l: [1.5, 1.5, 0] }],
  ['t07-summit-aerial', 'winter', 12.5, 'clear', { T: 'gB:top', c: [14, 22, -14], l: [0, 2, 3] }],
  ['t08-chair-park-bottom-aerial', 'winter', 12.5, 'clear', { T: 'parkChair:bottom', c: [13, 18, -14], l: [-2, 1, 4] }],
  ['t09-chair-park-top-aerial', 'winter', 12.5, 'clear', { T: 'parkChair:top', c: [13, 16, -14], l: [-1, 1, 3] }],
  ['t10-mid-station-aerial', 'winter', 12.5, 'clear', { T: 'gA:top', c: [14, 22, 10], l: [0, 2, -2] }],
  ['t11-chair-meadow-bottom-queue', 'winter', 12.5, 'clear', { T: 'meadowChair:bottom', c: [-9, 4, -22], l: [-3.5, 1.5, 0] }],
  ['t12-gondola-base-summer', 'summer', 12.5, 'clear', { T: 'gA:bottom', c: [14, 20, -16], l: [-1, 1, 3] }],
  // architecture on uneven ground (absolute views: [x, height above ground, z])
  ['a01-village-overview', 'winter', 12.5, 'clear', { c: [-10, 50, 175], l: [0, 2, 85] }],
  ['a02-hotel-alpenglow-foundation', 'winter', 12.5, 'clear', { c: [18, 5, 85], l: [36, 2, 62] }],
  ['a03-hotel-edelweiss-foundation', 'winter', 12.5, 'clear', { c: [-60, 5, 88], l: [-44, 3, 66] }],
  ['a04-chalet-on-slope', 'winter', 12.5, 'clear', { c: [-14, 4, 10], l: [-2, 3, 27] }],
  ['a05-building-to-ground-closeup', 'winter', 12.5, 'clear', { c: [28, 2.2, 80], l: [36, 0.8, 64] }],
  // night trails
  ['n01-night-trail-ground-level', 'winter', 21.5, 'clear', { c: [8, 2.2, 5], l: [19, 1, -15] }],
  ['n02-night-trails-aerial', 'winter', 21.5, 'clear', { c: [0, 230, 120], l: [10, 20, -60] }],
  ['n03-dusk-transition', 'winter', 16.95, 'clear', { c: [-10, 30, 60], l: [10, 10, -10] }],
  ['n04-village-and-lift-station-night', 'winter', 21.5, 'clear', { c: [-25, 6, 70], l: [-40, 3, 38] }],
  ['n05-distant-observer-night', 'winter', 21.5, 'clear', { c: [0, 160, 260], l: [0, 40, -30] }],
  ['n06-night-trails-fall-no-night-skiing', 'fall', 21.5, 'clear', { c: [0, 230, 120], l: [10, 20, -60] }],
  ['n07-night-snowfall', 'winter', 21.5, 'snow', { c: [8, 2.2, 5], l: [19, 1, -15] }],
  // views that exist unchanged in the M3.6 baseline (before/after evidence): run with the same names against a checkout of the older commit
  ['x01-gondola-base-aerial', 'winter', 12.5, 'clear', { c: [-26, 22, 22], l: [-40, 2, 38] }],
  ['x02-night-trails-aerial', 'winter', 21.5, 'clear', { c: [0, 230, 120], l: [10, 20, -60] }],
  ['x03-night-trail-ground', 'winter', 21.5, 'clear', { c: [8, 2.2, 5], l: [19, 1, -15] }],
  ['x04-hotel-alpenglow', 'winter', 12.5, 'clear', { c: [18, 5, 85], l: [36, 2, 62] }],
  ['x05-chalet-on-slope', 'winter', 12.5, 'clear', { c: [-14, 4, 10], l: [-2, 3, 27] }],
];
await withChrome(1280, 720, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed', errs); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); for (const id of ["hud","dock","lang","eras","info","status","ticker","hint","npcCard","xpBar"]) { const e = document.getElementById(id); if (e) e.style.visibility = "hidden"; } SR.G.asleep = true; 0');
  await wait(600);
  await ev('(() => { for (let i = 0; i < 2400; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); } return 0; })()', true);
  for (const [name, season, hour, wx, v] of SHOTS) {
    if (only && !name.includes(only)) continue;
    const info = await ev(`(() => { const E = SR.E, T = SR.T, cam = SR.cam, NP = SR.NP, v = ${JSON.stringify(v)}; if (E.season !== '${season}') E.setSeason('${season}', true); E.setWeather('${wx}'); E.hourTarget = null; E.hour = ${hour};
      let C, L; if (v.T) { const t = SR.B.terms[v.T], pc = t.W(v.c[0], v.c[2]), pl = t.W(v.l[0], v.l[2]); C = { x: pc.x, z: pc.z, y: Math.max(T.Hs(pc.x, pc.z), t.deckY) + v.c[1] }; L = { x: pl.x, z: pl.z, y: Math.max(T.Hs(pl.x, pl.z), t.deckY) + v.l[1] }; } else { C = { x: v.c[0], z: v.c[2], y: T.Hs(v.c[0], v.c[2]) + v.c[1] }; L = { x: v.l[0], z: v.l[2], y: T.Hs(v.l[0], v.l[2]) + v.l[1] }; }
      const look = new SR.THREE.Vector3(L.x, L.y, L.z);
      for (let k = 0; k < 14; k++) { E.update(0.5, SR.G.t += 0.5, look); SR.LT.update(0.5, SR.G.t); SR.W.update(0.5, SR.G.t); SR.PR.update(0.5, SR.G.t, E.warm, E.season); SR.EV.update(0.5, SR.G.t); }
      for (let i = 0; i < 20; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); }
      cam.position.set(C.x, C.y, C.z); cam.lookAt(look); cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam);
      return { night: +E.night.toFixed(2) }; })()`);
    await wait(250); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); console.log(name, JSON.stringify(info));
  }
  if (errs.length) console.log('page errors', errs);
}, { gl: true });
