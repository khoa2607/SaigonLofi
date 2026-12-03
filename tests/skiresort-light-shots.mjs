// Ski Resort lighting (Milestone 3.4): review screenshots of the real game (headless Chrome, software WebGL, page loop frozen). Sets the world clock, lets the environment settle (sky, fog, light
// schedule, weather) and renders from fixed cameras. Usage: node tests/skiresort-light-shots.mjs [outDir]    (default docs/skiresort/screenshots/m3.4)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.4');
fs.mkdirSync(out, { recursive: true });
// cameras: [position (x, height above ground, z), look-at (x, height above ground, z)]
const VIEWS = { village: [[2, 46, 120], [0, 5, 72]], wide: [[60, 70, 160], [-10, 0, 20]], mountain: [[0, 14, 104], [0, 60, -90]], meadow: [[-98, 14, 70], [-82, 6, 20]], park: [[54, 15, 4], [28, 3, -28]], bowl: [[84, 26, -36], [62, 2, -92]], cafe: [[-4, 3.2, 74], [-11, 3, 92]], base: [[-34, 22, 84], [-40, 4, 40]], sunW: [[0, 12, 100], [-87, 26, 150]], sunE: [[0, 12, 100], [87, 26, 150]] };
// [file, season, hour, weather, view]; winter sunset 16.9, summer sunset 20.7
const SCENES = [
  ['winter-01-noon-village', 'winter', 13, 'clear', 'village'], ['winter-02-golden-hour', 'winter', 16.2, 'clear', 'sunW'], ['winter-03-sunset', 'winter', 16.95, 'clear', 'sunW'], ['winter-04-blue-hour-sky', 'winter', 17.4, 'clear', 'sunW'],
  ['winter-05-blue-hour-village', 'winter', 17.45, 'clear', 'village'], ['winter-06-blue-hour-wide', 'winter', 17.45, 'clear', 'wide'], ['winter-07-night-village', 'winter', 20, 'clear', 'village'], ['winter-08-night-cafe', 'winter', 19.5, 'clear', 'cafe'],
  ['winter-09-night-skiing-meadow', 'winter', 20, 'clear', 'meadow'], ['winter-10-night-skiing-snow-park', 'winter', 20, 'clear', 'park'], ['winter-11-night-skiing-east-bowl', 'winter', 20, 'clear', 'bowl'], ['winter-12-lift-station-night', 'winter', 20, 'clear', 'base'],
  ['winter-13-midnight-village', 'winter', 0.5, 'clear', 'village'], ['winter-14-midnight-mountain', 'winter', 23.5, 'clear', 'mountain'], ['winter-15-pre-dawn-sky', 'winter', 7.2, 'clear', 'sunE'], ['winter-16-sunrise', 'winter', 7.6, 'clear', 'sunE'],
  ['winter-17-night-snowfall', 'winter', 21, 'snow', 'village'], ['winter-18-dusk-wide-snowfall', 'winter', 17.4, 'snow', 'wide'],
  ['summer-01-noon-village', 'summer', 13, 'clear', 'village'], ['summer-02-sunset', 'summer', 20.7, 'clear', 'sunW'], ['summer-03-blue-hour-village', 'summer', 21.2, 'clear', 'village'], ['summer-04-night-village', 'summer', 22.8, 'clear', 'village'] ];
await withChrome(1280, 720, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed', errs); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); for (const id of ["hud","dock","lang","eras","info","status","ticker","hint","npcCard","xpBar"]) { const e = document.getElementById(id); if (e) e.style.visibility = "hidden"; } SR.G.asleep = true; for (let i = 0; i < 400; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); }');
  await wait(900);
  for (const [name, season, hour, wx, view] of SCENES) {
    const v = VIEWS[view];
    const info = await ev(`(() => { const E = SR.E, T = SR.T, cam = SR.cam, NP = SR.NP; if (E.season !== '${season}') E.setSeason('${season}', true); E.setWeather('${wx}'); E.hourTarget = null; E.hour = ${hour}; const look = new SR.THREE.Vector3(${v[1][0]}, 0, ${v[1][2]}); look.y = T.Hs(look.x, look.z) + ${v[1][1]};
      for (let k = 0; k < ${wx === 'clear' ? 14 : 80}; k++) { E.update(0.5, SR.G.t += 0.5, look); SR.LT.update(0.5, SR.G.t); SR.W.update(0.5, SR.G.t); SR.PR.update(0.5, SR.G.t, E.warm, E.season); SR.EV.update(0.5, SR.G.t); }
      for (let i = 0; i < 40; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); }
      const cx = ${v[0][0]}, cz = ${v[0][2]}; cam.position.set(cx, T.Hs(cx, cz) + ${v[0][1]}, cz); cam.lookAt(look); cam.updateMatrixWorld(); NP.lodForce = null; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam);
      return { sunElevation: +E.sunE.toFixed(3), night: +E.night.toFixed(2), street: +SR.LT.lv[6].toFixed(2), flood: +SR.LT.lv[7].toFixed(2) }; })()`);
    await wait(250); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); console.log(name, JSON.stringify(info));
  }
  if (errs.length) console.log('ERRORS', errs.slice(0, 3));
}, { gl: true });
