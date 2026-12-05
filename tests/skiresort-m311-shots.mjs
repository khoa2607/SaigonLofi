// Ski Resort M3.11 review material: aerial dusk / night, close-ups along different runs, and frame sequences of complete descents (one skier followed from the top push-off to the bottom and on to its next activity).
// Usage: node tests/skiresort-m311-shots.mjs [outDir]   (default docs/skiresort/screenshots/m3.11).  Frames of each descent are written as seq-<name>/fNN.jpg (ffmpeg/PIL can turn them into a clip).
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.11'); fs.mkdirSync(out, { recursive: true });
await withChrome(1280, 720, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed'); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true; ["hud","dock","card","npcCard"].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = "none"; }); 0'); await wait(400);
  const save = async (name, q = 84) => { await wait(200); const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: q }); fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true }); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(r.data, 'base64')); console.log(name); };
  const sky = (h, wx) => ev(`(() => { const E = SR.E, c0 = new SR.THREE.Vector3(0, 8, 70); E.setWeather('${wx}'); E.hourTarget = null; for (let i = 0; i < 160; i++) { E.hour = ${h}; E.update(0.5, SR.G.t += 0.5, c0); SR.LT.update(0.5, SR.G.t); SR.W.update(0.5, SR.G.t); SR.PR.update(0.5, SR.G.t, E.warm, E.season); } return 0; })()`, true);
  const look = (c, l) => ev(`(() => { const T = SR.T; SR.cam.position.set(${c[0]}, ${c[1]}, ${c[2]}); SR.cam.lookAt(${l[0]}, ${l[1]} + T.Hs(${l[0]}, ${l[2]}), ${l[2]}); SR.cam.updateMatrixWorld(); SR.NP.lodForce = 'near'; for (let k = 0; k < 3; k++) SR.NP.render(1 / 30, SR.cam.position); SR.NP.mark(null, null, SR.G.t); SR.renderer.render(SR.scene, SR.cam); return 0; })()`);
  // aerial views, dusk (blue hour) and night, plus a cloudy 23:18
  for (const [name, h, wx] of [['a1-aerial-dusk-17.2', 17.2, 'clear'], ['a2-aerial-night-22.0', 22, 'clear'], ['a3-aerial-night-23.3-cloud', 23.3, 'cloud'], ['a4-aerial-sunset-16.5', 16.5, 'clear']]) { await sky(h, wx); await look([0, 250, 260], [0, 0, -30]); await save(name); }
  // close-ups along different runs (night)
  await sky(21, 'clear');
  for (const [name, id, d0, d1, up] of [['c1-close-eagleWest', 'eagleWest', 40, 70, 3.2], ['c2-close-forest', 'forest', 70, 100, 3.2], ['c3-close-panorama', 'panorama', 6, 36, 3.2], ['c4-close-pine', 'pine', 30, 60, 3.2], ['c5-close-valley', 'valley', 20, 50, 3.2], ['c6-close-shoulder', 'shoulder', 50, 80, 3.2]]) {
    const p = await ev(`(() => { const r = SR.T.runs['${id}'], a = r.path.at(${d0}), b = r.path.at(${d1}), l = Math.hypot(a.dx, a.dz) || 1; return [[a.x - a.dx / l * 9 + (-a.dz / l) * 4, SR.T.Hs(a.x, a.z) + ${up} + 3, a.z - a.dz / l * 9 + (a.dx / l) * 4], [b.x, 0.5, b.z]]; })()`, true); await look(p[0], p[1]); await save(name); }
  if (process.env.NO_SEQ) return;
  // a complete descent, followed: frames from the top push-off to the bottom and beyond
  await sky(11.5, 'clear');
  const follow = async (name, route, extra) => {
    await ev(`(() => { const NP = SR.NP; window.__f = null; for (let i = 0; i < 30000 && !window.__f; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); for (const a of NP.agents) if (a.mode === 'ski' && a.stage === 1 && a.step && a.step.desc === '${route}' && a.step.run === NP.firstRun('${route}') && a.sd < 40) { window.__f = a; break; } } return !!window.__f; })()`, true);
    const info = await ev('(() => { const a = window.__f; return a ? { id: a.id, x: a.x, z: a.z } : null; })()', true); if (!info) { console.log('no skier found for', route); return; }
    const frames = []; let after = 0, n = 0;
    for (let k = 0; k < 140 && after < 40; k++) {
      const st = await ev(`(() => { const a = window.__f, NP = SR.NP; for (let i = 0; i < 20; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); } const y = Math.sin(a.yaw), z = Math.cos(a.yaw); SR.cam.position.set(a.x - y * 16 + z * 6, a.y + 8, a.z - z * 16 - y * 6); SR.cam.lookAt(a.x + y * 5, a.y + 0.5, a.z + z * 5); SR.cam.updateMatrixWorld(); SR.NP.lodForce = 'near'; for (let q = 0; q < 3; q++) SR.NP.render(1 / 30, SR.cam.position); SR.renderer.render(SR.scene, SR.cam); return [a.mode, a.pose, a.step && a.step.t, a.step && a.step.run, +a.x.toFixed(1), +a.z.toFixed(1)]; })()`, true);
      frames.push(st); await save(`seq-${name}/f${String(n++).padStart(2, '0')}`, 80); if (st[0] !== 'ski' && st[0] !== 'fall') after++;
    }
    fs.writeFileSync(path.join(out, `seq-${name}`, 'states.json'), JSON.stringify(frames)); if (extra) console.log(JSON.stringify(frames.map(f => f[0] + ':' + f[3]).join(' ')).slice(0, 400));
  };
  await ev('SR.NP.firstRun = r => SR.T.pistes.routes[r].segs[0]; 0');
  await follow('eagleWest', 'eagleWest'); await follow('panorama', 'panorama'); await follow('eagle', 'eagle');
}, { gl: true });
