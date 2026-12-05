// Ski Resort M3.12 completion review material (headless Chrome, page loop frozen). Ten views: spring mixed (aerial), spring lake, summer aerial (many bikers), summer bike close-up, summer lake,
// fall bikes + fishing, fall lake (no boards), winter regression, a biker's continuous descent (frame sequence), a skier's continuous descent in mixed spring conditions.
// Usage: node tests/skiresort-m312-final-shots.mjs [outDir] [--base=<url>]   (default docs/skiresort/screenshots/m312-final)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(root, 'docs', 'skiresort', 'screenshots', 'm312-final'); fs.mkdirSync(out, { recursive: true });
const SEQ = !process.env.NO_SEQ;
for (const season of ['spring', 'summer', 'fall', 'winter']) await withChrome(1280, 720, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=${season}&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed'); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true; ["hud","dock","card","npcCard","lang","eras"].forEach(i => { const e = document.getElementById(i); if (e) e.style.display = "none"; }); 0'); await wait(300);
  const save = async (name, q = 86) => { await wait(200); const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: q }); fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true }); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(r.data, 'base64')); };
  await ev(`(() => { const E = SR.E, c0 = new SR.THREE.Vector3(0, 8, 70); E.setSeason('${season}', true); E.setWeather('clear'); E.hourTarget = null; for (let i = 0; i < 160; i++) { E.hour = 13; E.update(0.5, SR.G.t += 0.5, c0); SR.LT.update(0.5, SR.G.t); SR.W.update(0.5, SR.G.t); SR.PR.update(0.5, SR.G.t, E.warm, E.season); } for (let i = 0; i < 3600; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); } return 0; })()`, true);
  const look = (c, l, lod = 'near') => ev(`(() => { const T = SR.T; SR.cam.position.set(${c[0]}, ${c[1]}, ${c[2]}); SR.cam.lookAt(${l[0]}, ${l[1]} + T.Hs(${l[0]}, ${l[2]}), ${l[2]}); SR.cam.updateMatrixWorld(); SR.NP.lodForce = '${lod}'; for (let k = 0; k < 3; k++) SR.NP.render(1 / 30, SR.cam.position); SR.NP.mark(null, null, SR.G.t); SR.renderer.render(SR.scene, SR.cam); return 0; })()`);
  const lake = await ev('(() => ({ x: SR.NP.lake.cx, z: SR.NP.lake.cz }))()', true);
  const counts = () => ev('(() => { const o = {}; for (const a of SR.NP.agents) { if (a.hid) continue; const k = a.mode === "water" && a.lk ? a.lk.kind : a.mode; o[k] = (o[k] || 0) + 1; } return { ski: o.ski || 0, bike: o.bike || 0, sup: o.sup || 0, kayak: o.kayak || 0, fish: o.fish || 0, calls: SR.renderer.info.render.calls, tris: SR.renderer.info.render.triangles }; })()', true);
  // wide aerial of the mountain and a high view of the lake
  await look([0, 240, 250], [0, 0, -30], 'far'); const c1 = await counts(); await save(`${season}-aerial-mountain`); console.log(season, 'aerial', JSON.stringify(c1));
  await look([lake.x - 8, 60, lake.z + 62], [lake.x, 0, lake.z]); const c2 = await counts(); await save(`${season}-lake`); console.log(season, 'lake', JSON.stringify(c2));
  if (season === 'fall' || season === 'summer') { await look([lake.x + 40, 26, lake.z + 40], [lake.x, 0, lake.z]); await save(`${season}-lake-low`); }
  // views centred on the densest group of riders (bikers, and skiers in spring/winter): the camera hangs 30 m above and 40 m back from it; the number of riders inside the frame is printed
  for (const [kind, label] of season === 'fall' || season === 'summer' ? [['bike', 'riders']] : season === 'spring' ? [['bike', 'bikers'], ['ski', 'skiers']] : [['ski', 'skiers']]) {
    const info = await ev(`(() => { const NP = SR.NP, T = SR.T, cam = SR.cam, pts = NP.agents.filter(a => !a.hid && a.mode === '${kind}'); if (!pts.length) return null; let best = pts[0], bn = -1; for (const p of pts) { const n = pts.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 45).length; if (n > bn) { bn = n; best = p; } }
      const cx = pts.filter(q => Math.hypot(q.x - best.x, q.z - best.z) < 45).reduce((s, q) => [s[0] + q.x, s[1] + q.z], [0, 0]).map(v => v / bn); const gy = T.Hs(cx[0], cx[1]); cam.position.set(cx[0] + 12, gy + 30, cx[1] + 40); cam.lookAt(cx[0], gy, cx[1]); cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position); NP.mark(null, null, SR.G.t); SR.renderer.render(SR.scene, cam);
      const V = new SR.THREE.Vector3(); let inFrame = 0; for (const a of pts) { V.set(a.x, a.y + 1, a.z).project(cam); if (Math.abs(V.x) < 1 && Math.abs(V.y) < 1 && V.z < 1) inFrame++; } return { total: pts.length, inFrame, cluster: bn }; })()`, true);
    if (info) { await save(`${season}-${label}-view`); console.log(season, label, JSON.stringify(info)); }
  }
  // mid-height views of the runs on the slopes above the village (people drawn at full detail)
  await look([-30, 120, 80], [0, 0, -25]); await save(`${season}-slopes-a`); await look([60, 110, 60], [-10, 0, -45]); await save(`${season}-slopes-b`);
  if (season === 'summer') {   // bike close-up
    const f = await ev(`(() => { const NP = SR.NP; for (let i = 0; i < 9000; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); const a = NP.agents.find(a => a.mode === 'bike' && a.vel > 5 && a.sd > 40 && a.sd < 90); if (a) { window.__a = a.id; return a.id; } } return null; })()`, true);
    if (f !== null) for (const [k, [ang, dist, h]] of Object.entries({ side: [Math.PI / 2, 4.2, 0.9], front34: [0.7, 4.2, 1.2] })) {
      await ev(`(() => { const NP = SR.NP, cam = SR.cam, a = NP.byId[window.__a]; for (let i = 0; i < 3; i++) { SR.LI.update(0.02, SR.G.t += 0.02); NP.update(0.02, SR.getCtx()); } const yy = a.yaw + ${ang}; cam.position.set(a.x + Math.sin(yy) * ${dist}, a.y + ${h}, a.z + Math.cos(yy) * ${dist}); cam.lookAt(a.x, a.y + 0.7, a.z); cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let q = 0; q < 2; q++) NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam); NP.lodForce = null; return 0; })()`, true);
      await save(`summer-bike-close-${k}`); }
  }
  if (!SEQ || (season !== 'summer' && season !== 'spring')) return;
  // a complete descent, followed from the push-off at the top to the bottom and on to the next activity
  const bike = season === 'summer', want = bike ? `a.mode === 'bike' && a.step && a.step.bike && a.sd < 12 && a.step.run === NP.firstRun(a.step.desc)` : `a.mode === 'ski' && a.step && a.step.t === 'ski' && a.sd < 12 && a.skill > 0.75 && a.step.run === NP.firstRun(a.step.desc) && a.step.desc === 'upper'`;
  await ev('SR.NP.firstRun = d => { const R = SR.T.pistes.routes[d]; if (R) return R.segs[0]; const C = SR.NP.CIRC[d]; return (C.segs || SR.T.pistes.routes[C.route].segs)[0]; }; 0');
  const ok = await ev(`(() => { const NP = SR.NP; window.__f = null; for (let i = 0; i < 40000 && !window.__f; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); for (const a of NP.agents) if (${want}) { window.__f = a; break; } } return window.__f ? { id: window.__f.id, route: window.__f.step.desc } : null; })()`, true);
  console.log(season, 'follow', JSON.stringify(ok)); if (!ok) return;
  const frames = []; let after = 0, n = 0; const dir = `seq-${bike ? 'bike-summer' : 'ski-spring-mixed'}`;
  for (let k = 0; k < 240 && after < 25; k++) {
    const st = await ev(`(() => { const a = window.__f, NP = SR.NP; for (let i = 0; i < 12; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); } const y = Math.sin(a.yaw), z = Math.cos(a.yaw); SR.cam.position.set(a.x - y * 15 + z * 6, a.y + 7, a.z - z * 15 - y * 6); SR.cam.lookAt(a.x + y * 5, a.y + 0.5, a.z + z * 5); SR.cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let q = 0; q < 3; q++) NP.render(1 / 30, SR.cam.position); SR.renderer.render(SR.scene, SR.cam); return [a.mode, a.pose, a.step && a.step.t, a.step && a.step.run, +a.x.toFixed(1), +a.z.toFixed(1)]; })()`, true);
    frames.push(st); await save(`${dir}/f${String(n++).padStart(3, '0')}`, 78); if (st[0] !== 'bike' && st[0] !== 'ski' && st[0] !== 'fall') after++;
  }
  fs.writeFileSync(path.join(out, dir, 'states.json'), JSON.stringify(frames)); console.log(season, 'frames', frames.length, 'modes', JSON.stringify([...new Set(frames.map(f => f[0]))]));
}, { gl: true });
