// Ski Resort seasons and weather (Milestone 3.5): review screenshots of the real game (headless Chrome, software WebGL, page loop frozen). Sets the world clock, lets the environment settle (sky, fog, light
// schedule, weather) and renders from fixed cameras. Usage: node tests/skiresort-light-shots.mjs [outDir]    (default docs/skiresort/screenshots/m3.5)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.5');
fs.mkdirSync(out, { recursive: true });
// cameras: [position (x, height above ground, z), look-at (x, height above ground, z)]
const VIEWS = { village: [[2, 46, 120], [0, 5, 72]], wide: [[60, 70, 160], [-10, 0, 20]], mountain: [[0, 14, 104], [0, 60, -90]], meadow: [[-98, 14, 70], [-82, 6, 20]], park: [[54, 15, 4], [28, 3, -28]], bowl: [[84, 26, -36], [62, 2, -92]], cafe: [[-4, 3.2, 74], [-11, 3, 92]], base: [[-34, 22, 84], [-40, 4, 40]], sunW: [[0, 12, 100], [-87, 26, 150]], sunE: [[0, 12, 100], [87, 26, 150]], valley: [[-20, 30, 20], [-60, 10, -40]], pines: [[-20, 8, 130], [-70, 12, 100]], lake: [[70, 18, 150], [120, 0, 112]] };
// [file, season, hour, weather, view]; winter sunset 16.9, summer sunset 20.7
const SCENES = [];
for (const [season, hr] of [['spring', 13], ['summer', 13], ['fall', 13], ['winter', 13]]) { SCENES.push([season + '-1-wide', season, hr, 'clear', 'wide'], [season + '-2-mountain', season, hr, 'clear', 'mountain'], [season + '-3-village', season, hr, 'clear', 'village'], [season + '-4-valley', season, hr, 'clear', 'valley']); }
for (const season of ['spring', 'summer', 'fall', 'winter']) for (const wx of ['cloud', 'rain', 'snow', 'fog', 'wind']) { if (wx === 'snow' && season !== 'winter') continue; SCENES.push([season + '-wx-' + wx, season, 12, wx, wx === 'wind' ? 'pines' : wx === 'fog' ? 'wide' : 'village']); }
for (const season of ['spring', 'summer', 'fall', 'winter']) SCENES.push([season + '-night', season, season === 'summer' ? 23 : 21, 'clear', 'village']);
SCENES.push(['fall-morning-mist', 'fall', 7.8, 'clear', 'lake'], ['winter-night-snowfall', 'winter', 21, 'snow', 'village']);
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
