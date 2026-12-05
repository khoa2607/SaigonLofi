// Ski Resort seasonal outfits (Milestone 3.6): review screenshots of the LIVE crowd (headless Chrome, software WebGL, page loop frozen).
// 1. line-ups: all ten characters x four seasons (two rows of five per season, the real near-detail crowd renderer, the world's season switch), both a front and a three-quarter view;
// 2. activities: real agents in the world in each season (village, a ski run, the lift base, the lake path).
// Usage: node tests/skiresort-outfit-shots.mjs [outDir]    (default docs/skiresort/screenshots/m3.6)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.6');
fs.mkdirSync(out, { recursive: true });
const SEAS = ['winter', 'spring', 'summer', 'fall'];
await withChrome(1280, 720, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed', errs); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); for (const id of ["hud","dock","lang","eras","info","status","ticker","hint","npcCard","xpBar"]) { const e = document.getElementById(id); if (e) e.style.visibility = "hidden"; } SR.G.asleep = true; for (let i = 0; i < 400; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); }');
  await wait(600);
  const shot = async name => { await wait(250); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); };
  // ---- line-ups on the village plaza: the crowd renderer is driven directly, the other people are not drawn
  for (const season of SEAS) for (const [half, yaw, tag] of [[0, 0, 'front'], [1, 0, 'front'], [0, -0.7, 'three-quarter'], [1, -0.7, 'three-quarter']]) {
    const info = await ev(`(() => { const E = SR.E, T = SR.T, NP = SR.NP, C = NP.crowd.near, cam = SR.cam, THREE = SR.THREE; if (E.season !== '${season}') E.setSeason('${season}', true); E.setWeather('clear'); E.hourTarget = null; E.hour = 13;
      const c = new THREE.Vector3(0, 8, 70); for (let k = 0; k < 20; k++) { E.update(0.5, SR.G.t += 0.5, c); SR.LT.update(0.5, SR.G.t); }
      const P0 = NP.agents[0].anim.P; C.setSeason('${season}'); C.begin(); const x0 = -4.6, gz = 76, names = [];
      NP.crowd.far.begin(); NP.crowd.far.end();
      for (let i = 0; i < 5; i++) { const v = ${half} * 5 + i, x = x0 + i * 2.3, y = T.Hs(x, gz); const P = Object.assign({}, P0, { arms: [0.05, 0.05], x, y, z: gz, yaw: ${yaw}, scale: 1, gear: 'none', hands: null, feet: null, nx: 0, ny: 1, nz: 0, align: 0, sit: false, poles: false, boardHold: false, pitch: 0, crouch: 0, twist: 0, lean: 0, armOut: 0.05 }); C.add(v, P); names.push(v); }
      C.end(); for (const k of Object.keys(NP.crowd.far.mesh)) NP.crowd.far.mesh[k].visible = false; for (const m of NP.crowd.far.group.children) m.visible = false;
      const gh = T.Hs(0, gz); cam.position.set(0.5, gh + 2.4, gz + 10.5); cam.lookAt(0, gh + 1.0, gz); cam.updateMatrixWorld(); SR.renderer.render(SR.scene, cam); return { calls: SR.renderer.info.render.calls, names }; })()`);
    await shot(`lineup-${season}-${half ? 'B' : 'A'}-${tag}`); console.log(`lineup-${season}-${half ? 'B' : 'A'}-${tag}`, JSON.stringify(info));
  }
  // ---- activities in the live world
  const VIEWS = { village: [[2, 6, 96], [0, 2, 78]], lift: [[-26, 5, 56], [-44, 2, 38]], run: [[-98, 14, 70], [-82, 6, 20]], lake: [[70, 8, 150], [100, 0, 118]] };
  for (const season of SEAS) for (const [view, v] of Object.entries(VIEWS)) {
    await ev(`(() => { const E = SR.E, T = SR.T, cam = SR.cam, NP = SR.NP; if (E.season !== '${season}') E.setSeason('${season}', true); E.setWeather('clear'); E.hourTarget = null; E.hour = 13; const look = new SR.THREE.Vector3(${v[1][0]}, 0, ${v[1][2]}); look.y = T.Hs(look.x, look.z) + ${v[1][1]};
      for (let k = 0; k < 16; k++) { E.update(0.5, SR.G.t += 0.5, look); SR.LT.update(0.5, SR.G.t); SR.W.update(0.5, SR.G.t); SR.PR.update(0.5, SR.G.t, E.warm, E.season); }
      for (let i = 0; i < 600; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); }
      const cx = ${v[0][0]}, cz = ${v[0][2]}; cam.position.set(cx, T.Hs(cx, cz) + ${v[0][1]}, cz); cam.lookAt(look); cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam); NP.lodForce = null; })()`);
    await shot(`world-${season}-${view}`); console.log(`world-${season}-${view}`);
  }
  if (errs.length) console.log('ERRORS', errs.slice(0, 3));
}, { gl: true });
