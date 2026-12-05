// Ski Resort winter trail lighting review: identical cameras across the day. Usage: node tests/skiresort-trail-shots.mjs <outDir> [mobile]
// winter: 6 times x clear/cloud x aerial/close (desktop); 23:18 cloudy aerial/close at phone size; summer control at 22:00.
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait } from './cdp.mjs';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const TIMES = [['1-day-13.00', 13], ['2-sunset-16.90', 16.9], ['3-dusk-17.50', 17.5], ['4-evening-21.00', 21], ['5-night-23.30', 23.3], ['6-sunrise-07.30', 7.3]];
const mobile = process.argv[3] === 'mobile';
await withChrome(mobile ? 390 : 1280, mobile ? 780 : 720, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed'); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true; ["hud","dock","card","npcCard"].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = "none"; }); 0'); await wait(400);
  const shot = async (name, season, h, wx, view) => {
    await ev(`(() => { const E = SR.E, LT = SR.LT, cam = SR.cam, T = SR.T, c = new SR.THREE.Vector3(0, 8, 70); if (E.season !== '${season}') E.setSeason('${season}', true); E.setWeather('${wx}'); E.hourTarget = null;
      for (let i = 0; i < 160; i++) { E.hour = ${h}; const dt = 0.5; E.update(dt, SR.G.t += dt, c); LT.update(dt, SR.G.t); SR.W.update(dt, SR.G.t); SR.PR.update(dt, SR.G.t, E.warm, E.season); }
      const r = T.runs.eastBowl, pt = d => { const q = r.path.at(d), l = Math.hypot(q.dx, q.dz) || 1; return { q, y: T.Hs(q.x, q.z), dir: [q.dx / l, q.dz / l] }; };
      if ('${view}' === 'aerial') { const a = pt(60); cam.position.set(a.q.x + 30, a.y + 85, a.q.z + 62); cam.lookAt(a.q.x, a.y, a.q.z); }
      else if ('${view}' === 'wide') { const a = pt(90); cam.position.set(a.q.x - 40, a.y + 190, a.q.z + 330); cam.lookAt(a.q.x, a.y, a.q.z + 20); }
      else { const a = pt(30), b = pt(70); cam.position.set(a.q.x - a.dir[0] * 6, a.y + 3.2, a.q.z - a.dir[1] * 6); cam.lookAt(b.q.x, b.y + 0.5, b.q.z); }
      cam.updateMatrixWorld(); SR.NP.lodForce = null; for (let k = 0; k < 3; k++) SR.NP.render(1 / 30, cam.position); SR.NP.mark(null, null, SR.G.t); SR.renderer.render(SR.scene, cam); return LT.lv[LT.KIND.trail]; })()`, true);
    await wait(200); const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 84 }); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(r.data, 'base64')); console.log(name);
  };
  if (mobile) { for (const wx of ['cloud', 'clear']) for (const v of ['aerial', 'close']) await shot(`m-winter-23.30-${wx}-${v}`, 'winter', 23.3, wx, v); await shot('m-winter-21.00-cloud-wide', 'winter', 21, 'cloud', 'wide'); return; }
  for (const [tn, h] of TIMES) for (const wx of ['clear', 'cloud']) for (const v of ['aerial', 'close']) await shot(`${tn}-${wx}-${v}`, 'winter', h, wx, v);
  await shot('winter-23.30-cloud-wide', 'winter', 23.3, 'cloud', 'wide'); await shot('winter-21.00-cloud-wide', 'winter', 21, 'cloud', 'wide');
  for (const s of ['summer', 'autumn']) await shot(`${s}-22.00-clear-aerial`, s, 22, 'clear', 'aerial');
}, { gl: true });
