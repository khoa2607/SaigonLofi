// Ski Resort M3.8 review screenshots (headless Chrome, software WebGL, page loop frozen): lift terminals (bottom approach, queue lanes, loading point, summit unloading, aerials),
// buildings on uneven ground, and the coloured night trails. Usage: node tests/skiresort-m37-shots.mjs [outDir] [filter]   (default docs/skiresort/screenshots/m3.8)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.8'), only = process.argv[3] || '';
fs.mkdirSync(out, { recursive: true });
// terminal views: [terminal key, camera (lx, height, t), look (lx, height, t)] in the terminal's frame (x lateral, queue lanes at x < 0, t along the line); abs views: [[x,h,z],[x,h,z]]
const SHOTS = [
  ['e00-smoke-closeup', 'winter', 12.5, 'clear', { c: [-8, 8, 14], l: [-1, 10, 27] }],
  ['e01-chimney-smoke-hotel-winter', 'winter', 17.5, 'clear', { c: [14, 12, 92], l: [36, 22, 62] }],
  ['e02-chalet-smoke-dusk', 'winter', 16.9, 'clear', { c: [-14, 6, 8], l: [-2, 9, 27] }],
  ['e03-hotel-flag-wind', 'winter', 12.5, 'wind', { c: [20, 18, 90], l: [36, 22, 62] }],
  ['e04-park-flags', 'winter', 12.5, 'clear', { c: [4, 6, 6], l: [19, 3, -15] }],
  ['e05-village-overview-smoke', 'winter', 18.0, 'clear', { c: [-10, 50, 175], l: [0, 6, 85] }],
  ['e06-summer-village-no-smoke', 'summer', 12.5, 'clear', { c: [-10, 50, 175], l: [0, 6, 85] }],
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
      for (let k = 0; k < 14; k++) { E.update(0.5, SR.G.t += 0.5, look); SR.LT.update(0.5, SR.G.t); SR.AT.update(0.5, SR.G.t, cam.position); SR.W.update(0.5, SR.G.t); SR.PR.update(0.5, SR.G.t, E.warm, E.season); SR.EV.update(0.5, SR.G.t); }
      for (let i = 0; i < 20; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); }
      cam.position.set(C.x, C.y, C.z); cam.lookAt(look); cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam);
      return { night: +E.night.toFixed(2) }; })()`);
    await wait(250); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); console.log(name, JSON.stringify(info));
  }
  if (errs.length) console.log('page errors', errs);
}, { gl: true });
