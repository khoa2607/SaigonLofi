// Ski Resort resort life (Milestone 3.3): review screenshots of the real game (headless Chrome, software WebGL). Steps the simulation (page loop frozen, fixed 0.1 s steps) until each
// activity is happening, then puts the camera next to it. Usage: node tests/skiresort-life-shots.mjs [outDir] [season] [time]    (default docs/skiresort/screenshots/m3.3, winter, noon)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.3'), season = process.argv[3] || 'winter', time = process.argv[4] || 'noon', hour = process.argv[5] ? +process.argv[5] : null;
fs.mkdirSync(out, { recursive: true });
await withChrome(1280, 760, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=${season}&time=${time}&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0', 240, 500)) { console.log('boot failed'); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); for (const id of ["hud","dock","lang","eras","info","status","ticker","hint","npcCard","xpBar"]) { const e = document.getElementById(id); if (e) e.style.visibility = "hidden"; } SR.G.asleep = true; ' + (hour !== null ? 'SR.E.hour = ' + hour + ';' : '') + ' for (let i = 0; i < 600; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); }');
  // each scenario: a page-side finder (steps the simulation until it returns a target) and a camera (distance, height, bearing around the target, look-at height)
  const SC = [
    ['chat-plaza', `(a) => { for (const m of a.NP.life.meets) if (m.kind === 'chat' && m.nHere >= 3) { const s = m.spot; return { x: s.x, z: s.z, y: 0.9 }; } }`, 6.8, 4.4, 0.5],
    ['bench-rest', `(a) => { for (const g of a.NP.agents) if (g.mode === 'rest' && g.pose === 'sit' && g.bench && a.NP.life.neighbour(g, a.NP.byId) && a.NP.life.neighbour(g, a.NP.byId).mode === 'rest') return { x: g.bench.b.x, z: g.bench.b.z, y: 0.8, face: g.bench.b.face }; }`, 4.6, 1.5, 0.9],
    ['bench-rest-single', `(a) => { for (const g of a.NP.agents) if (g.mode === 'rest' && g.pose === 'sit' && g.bench && g.bench.b.area !== 'fountain') return { x: g.bench.b.x, z: g.bench.b.z, y: 0.8, face: g.bench.b.face }; }`, 5, 1.6, 2.1],
    ['group-photo', `(a) => { for (const m of a.NP.life.meets) if (m.kind === 'photo' && m.nHere >= 3 && m.slots[0].at) { const s = m.spot; return { x: (m.slots[0].x + s.subj[0].x) / 2, z: (m.slots[0].z + s.subj[0].z) / 2, y: 1.0, face: s.view }; } }`, 6.5, 1.9, 1.5],
    ['look-out', `(a) => { for (const m of a.NP.life.meets) if (m.kind === 'view' && m.nHere >= 2) { const s = m.spot; return { x: s.x + s.ux * 1.7, z: s.z + s.uz * 1.7, y: 1.1, face: s.face }; } }`, 6, 1.8, 2.4],
    ['ski-lesson', `(a) => { for (const m of a.NP.life.meets) if (m.kind === 'lesson' && m.nHere >= 4 && m.slots[0].at) { const s = m.spot; return { x: s.x - Math.sin(s.face) * 1.5, z: s.z - Math.cos(s.face) * 1.5, y: 1.0, face: s.face }; } }`, 8, 2.4, 0.7],
    ['window-shopping', `(a) => { for (const g of a.NP.agents) if (g.mode === 'idle' && g.actKey === 'window' && !g.hid) return { x: g.x, z: g.z, y: 1.0, face: g.yaw }; }`, 5, 1.7, 0.7],
    ['ski-patrol', `(a) => { for (const g of a.NP.agents) if (g.role === 'patrol' && g.mode === 'idle' && g.actKey === 'patrol' && !g.hid) return { x: g.x, z: g.z, y: 1.0, face: g.yaw }; }`, 5, 1.7, 0.6],
    ['lift-operator-wave', `(a) => { for (const g of a.NP.agents) if (g.role === 'operator' && g.pose === 'wave' && !g.hid) return { x: g.x, z: g.z, y: 1.2, face: g.yaw }; }`, 5, 1.8, 0.6],
    ['friends-walking', `(a) => { for (const g of a.NP.agents) if (g.role === 'friend' && g.mode === 'follow' && g.pose === 'walk' && !g.hid && g.parent.mode === 'walk' && Math.hypot(g.x - g.parent.x, g.z - g.parent.z) < 1.6 && Math.hypot(g.parent.x, g.parent.z - 72) < 40) return { x: g.x, z: g.z, y: 1.0, face: g.parent.yaw }; }`, 6, 1.9, 1.2],
  ];
  for (const [name, finder, dist, h, bearing] of SC) {
    const t = await ev(`(() => { const A = { NP: SR.NP }, find = ${finder}; for (let i = 0; i < 24000; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); if (i % 5 === 0) { const r = find(A); if (r) return r; } } return null; })()`, true);
    if (!t) { console.log('no scene for', name); continue; }
    await ev(`(() => { const t = ${JSON.stringify(t)}, cam = SR.cam, T = SR.T, NP = SR.NP, ty = T.Hs(t.x, t.z);
      // the camera tries bearings around the preferred one and takes the first with a clear line of sight (no building between it and the scene)
      const clear = (cx, cz) => { if (NP.inBuilding(cx, cz, 0.6)) return false; for (let k = 0; k <= 12; k++) { const u = k / 12; if (NP.inBuilding(cx + (t.x - cx) * u, cz + (t.z - cz) * u, 0.3)) return false; } return true; };
      let cx = 0, cz = 0, ok = false; for (const d of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4, 3.1]) { const yaw = (t.face === undefined ? 0 : t.face) + ${bearing} + d; cx = t.x + Math.sin(yaw) * ${dist}; cz = t.z + Math.cos(yaw) * ${dist}; if (clear(cx, cz)) { ok = true; break; } }
      cam.position.set(cx, Math.max(T.Hs(cx, cz), ty) + ${h}, cz); cam.lookAt(t.x, ty + t.y, t.z); cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam); return ok; })()`);
    await wait(250); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, `${season}${hour !== null ? '-' + hour : ''}-${name}.png`), Buffer.from(r.data, 'base64')); console.log('shot', name, JSON.stringify({ x: +t.x.toFixed(1), z: +t.z.toFixed(1) }));
  }
  // an overview of the village with its people, from above the plaza
  await ev(`(() => { const cam = SR.cam, T = SR.T, NP = SR.NP; cam.position.set(2, T.Hs(2, 72) + 46, 118); cam.lookAt(0, T.Hs(0, 72), 72); cam.updateMatrixWorld(); NP.lodForce = null; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam); })()`);
  await wait(250); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, `${season}${hour !== null ? '-' + hour : ''}-village-overview.png`), Buffer.from(r.data, 'base64')); console.log('shot village-overview');
}, { gl: true });
