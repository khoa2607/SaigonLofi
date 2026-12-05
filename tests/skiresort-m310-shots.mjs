// Ski Resort M3.10 review matrix: 4 seasons x sunrise/midday/sunset/night (clear), plus each season's weather at the plaza. Same camera for every shot so conditions compare directly.
// Usage: node tests/skiresort-m310-shots.mjs [outDir]   (default docs/skiresort/screenshots/m3.10)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.10'); fs.mkdirSync(out, { recursive: true });
const SEASONS = ['winter', 'spring', 'summer', 'autumn'], TIMES = [['sunrise', 0], ['midday', 12], ['sunset', 0], ['night', 22.5]]; const SUN = { winter: [7.3, 16.9], spring: [6.2, 18.6], summer: [5.4, 19.9], autumn: [6.7, 17.8] }; // day length differs per season
const WX = [['winter', 'snow', 12], ['spring', 'rain', 15], ['summer', 'rain', 16], ['autumn', 'fog', 9], ['winter', 'fog', 13], ['summer', 'clear', 12]];
await withChrome(1280, 720, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed'); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true; 0'); await wait(500);
  const shot = async (name, season, wx, hour) => {
    await ev(`(() => { const E = SR.E, T = SR.T; if (E.season !== '${season}') E.setSeason('${season}', true); E.setWeather('${wx}'); E.hourTarget = null; E.hour = ${hour}; const l = new SR.THREE.Vector3(0, 6, 90);
      for (let k = 0; k < 600; k++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); }
      SR.cam.position.set(-34, 26, 138); SR.cam.lookAt(l); SR.cam.updateMatrixWorld();
      for (let k = 0; k < 60; k++) { const dt = 0.25; SR.G.t += dt; E.update(dt, SR.G.t, SR.cam.position); SR.W.update(dt, SR.G.t); SR.LT.update(dt, SR.G.t); SR.AT.update(dt, SR.G.t, SR.cam.position); SR.PR.update(dt, SR.G.t, E.warm, E.season); }
      SR.NP.lodForce = 'near'; for (let k = 0; k < 3; k++) SR.NP.render(1 / 30, SR.cam.position); SR.NP.mark(null, null, SR.G.t); SR.renderer.render(SR.scene, SR.cam); return 0; })()`, true);
    await wait(250); const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(r.data, 'base64')); console.log(name);
  };
  for (const s of SEASONS) for (const [tn, h] of TIMES) await shot(`${s}-${tn}-clear`, s, 'clear', tn === 'sunrise' ? SUN[s][0] + 0.2 : tn === 'sunset' ? SUN[s][1] - 0.3 : h);
  for (const [s, w, h] of WX) await shot(`${s}-${w}-h${h}`, s, w, h);
}, { gl: true });
