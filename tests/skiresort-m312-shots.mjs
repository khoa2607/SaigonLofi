import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = path.join(root, 'tmp', 'm312-shots'); fs.mkdirSync(out, { recursive: true });
const season = process.argv[2] || 'summer', kinds = (process.argv[3] || 'bike,sup,kayak,fish').split(',');
await withChrome(1000, 640, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=${season}&time=noon&wx=clear` });
  await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500);
  await ev('document.getElementById("load").classList.add("done"); for (const id of ["hud","dock","lang","eras","info","status","ticker","hint","npcCard","xpBar"]) { const e = document.getElementById(id); if (e) e.style.visibility = "hidden"; } SR.G.asleep = true; 0');
  await ev(`(() => { const E = SR.E; E.setSeason('${season}', true); E.setWeather('clear'); E.hourTarget = null; E.hour = 13; for (let i = 0; i < 40; i++) E.update(0.5, SR.G.t += 0.5, SR.cam.position); })()`);
  const shot = async name => { await wait(200); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); };
  for (const kind of kinds) {
    const mode = kind === 'bike' ? 'bike' : kind === 'fish' ? 'fish' : 'water', pose = kind;
    const found = await ev(`(() => { const NP = SR.NP; for (let i = 0; i < 9000; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); const a = NP.agents.find(a => a.mode === '${mode}' && a.pose === '${pose}' && (${kind === 'bike' ? 'a.vel > 5 && a.sd > 40 && a.sd < 90' : kind === 'fish' ? 'a.t > 20' : 'a.lk && Math.abs(a.lk.k - a.lk.k0) < 0.02 && a.t > 20'})); if (a) { window.__a = a.id; return { id: a.id, t: i, x: a.x, z: a.z }; } } return null; })()`);
    console.log(kind, JSON.stringify(found)); if (!found) continue;
    for (const [k, [ang, dist, h]] of Object.entries({ side: [Math.PI / 2, 4.2, 0.9], front34: [0.7, 4.2, 1.2], back: [Math.PI + 0.4, 4.2, 1.1] })) {
      await ev(`(() => { const NP = SR.NP, T = SR.T, cam = SR.cam, a = NP.byId[window.__a]; for (let i = 0; i < 3; i++) { SR.LI.update(0.02, SR.G.t += 0.02); NP.update(0.02, SR.getCtx()); } const yy = a.yaw + ${ang}; cam.position.set(a.x + Math.sin(yy) * ${dist}, Math.max(a.y, 2.6) + ${h}, a.z + Math.cos(yy) * ${dist}); cam.lookAt(a.x, Math.max(a.y, 2.6) + 0.7, a.z); cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let k = 0; k < 2; k++) NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam); NP.lodForce = null; })()`);
      await shot(`${season}-${kind}-${k}`);
    }
    const d = await ev(`(() => { const a = SR.NP.byId[window.__a], A = a.anim; return { mode: a.mode, hands: Array.from(A.hands).map(v=>+v.toFixed(2)), bk: A.bk.cw, calls: SR.renderer.info.render.calls }; })()`); console.log(JSON.stringify(d));
  }
  if (errs.length) console.log('ERRORS', errs.slice(0, 3));
}, { gl: true });
