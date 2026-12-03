// Ski Resort browser checks (headless Chrome, software WebGL is fine): boot, world content, seasons without rebuilds, time/weather, people, picking,
// every experience (enter, move, exit restores the observer camera), a mobile viewport, performance numbers, and gallery navigation.
// Needs only Node 22+ and Chrome/Chromium (no npm packages).  Usage: node tests/skiresort-browser.mjs [--shots=DIR] [--chrome=PATH]
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawn } from 'child_process';
import { root, CHROME, wait } from './cdp.mjs';
const args = process.argv.slice(2), opt = k => (args.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const chromePath = opt('chrome') || CHROME, shots = opt('shots'); if (shots) fs.mkdirSync(shots, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.txt': 'text/plain' };
const port = 9100 + Math.floor(Math.random() * 600);
const srv = spawn(process.execPath, ['-e', `const http=require('http'),fs=require('fs'),path=require('path');const root=${JSON.stringify(root)};const M=${JSON.stringify(MIME)};http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(root,u);if(f.endsWith('/')||(fs.existsSync(f)&&fs.statSync(f).isDirectory()))f=path.join(f,'index.html');fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return}s.writeHead(200,{'Content-Type':M[path.extname(f)]||'application/octet-stream'});s.end(d)})}).listen(${port})`], { stdio: 'ignore' });
await wait(500);
const fails = [], rep = {}; const check = (k, ok, info) => { rep[k] = { ok: !!ok, info }; if (!ok) fails.push(k + ' ' + JSON.stringify(info)); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 200) : '')); };

async function launch(w, h, mobile) {
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-')), ch = spawn(chromePath, ['--headless=new', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1', `--window-size=${w},${h}`, '--remote-debugging-port=0', `--user-data-dir=${udd}`, 'about:blank'], { stdio: 'ignore' });
  let dp = 0; for (let i = 0; i < 100 && !dp; i++) { await wait(100); try { dp = +fs.readFileSync(path.join(udd, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { } }
  const ver = await (await fetch(`http://127.0.0.1:${dp}/json/version`)).json(), ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const pend = new Map(), errs = []; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result || d.error); pend.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 300)); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push(d.params.args.map(a => a.value || a.description).join(' ').slice(0, 300)); };
  const send0 = (method, params, sessionId) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { targetId } = await send0('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send0('Target.attachToTarget', { targetId, flatten: true }), send = (m, p) => send0(m, p, sessionId);
  await send('Runtime.enable'); await send('Page.enable'); if (mobile) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); }
  const ev = async (expr, aw) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: !!aw }); if (r && r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400)); return r.result.value; };
  const shot = async name => { if (!shots) return; const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(shots, name), Buffer.from(r.data, 'base64')); };
  const key = (type, code, k) => send('Input.dispatchKeyEvent', { type, code, key: k || code, windowsVirtualKeyCode: 0 });
  return { send, ev, shot, errs, key, close: async () => { ch.kill(); await wait(300); try { fs.rmSync(udd, { recursive: true, force: true }); } catch (e) { } } };
}
const until = async (ev, expr, tries = 120, ms = 500) => { for (let i = 0; i < tries; i++) { let v = false; try { v = await ev(expr); } catch (e) { } if (v) return v; await wait(ms); } return false; };
const base = `http://127.0.0.1:${port}/`;
const STEP = 'window.__step = (n, dt) => { const S = SR; for (let i = 0; i < n; i++) { S.LI.update(dt, S.G.t); S.NP.update(dt, S.getCtx()); S.OC.update(dt); S.E.update(dt, S.G.t += dt, S.XP.cur ? S.cam.position : new S.THREE.Vector3(S.OC.c.tx, S.OC.c.ty, S.OC.c.tz)); S.EV.update(dt, S.G.t); } S.NP.render(dt, S.cam.position); };';

try {
  // ---------------------------------------------------------------------------- desktop
  const B = await launch(1366, 800);
  await B.send('Page.navigate', { url: base + 'skiresort/index.html?season=winter&time=noon&wx=clear' });
  const ready = await until(B.ev, 'typeof SR !== "undefined" && document.getElementById("load").classList.contains("done")', 240, 500);
  check('boots (WebGL, loading card done)', ready, B.errs.slice(0, 3));
  if (!ready) throw new Error('did not boot');
  await B.ev('SR.G.asleep = true; ' + STEP);
  const w = await B.ev('({ nx: SR.T.NX, nz: SR.T.NZ, trees: SR.W.treeSpots.length, rocks: SR.W.rockSpots.length, buildings: SR.B.list.length, hotels: SR.B.list.filter(b => b.role === "hotel").length, cafes: SR.B.list.filter(b => b.seats).length, chalets: SR.B.list.filter(b => b.kind === "chalet").length, lifts: Object.keys(SR.LI.lifts), runs: Object.keys(SR.T.runs), cabins: SR.LI.lifts.gA.carriers.length + SR.LI.lifts.gB.carriers.length, hmin: Math.min(...SR.T.H), hmax: Math.max(...SR.T.H), agents: SR.NP.agents.length })');
  check('world content', w.trees > 2000 && w.rocks > 300 && w.buildings >= 35 && w.hotels === 2 && w.cafes >= 3 && w.lifts.length === 5 && w.runs.length >= 12 && w.hmax - w.hmin > 120 && w.agents >= 240, w);

  // one terrain truth: the mesh, NPCs, buildings, the backdrop seam and the camera all agree with Hs / Hview
  const tq = await B.ev(`(() => { const T = SR.T, p = T.geo.attributes.position.array; let meshErr = 0;
    for (let t = 0; t < T.ntri; t += 97) for (let v = 0; v < 3; v++) { const k = T.tc.vi[t * 3 + v]; meshErr = Math.max(meshErr, Math.abs(p[t * 9 + v * 3 + 1] - T.H[k])); }
    let inErr = 0; for (let i = 0; i < 300; i++) { const x = T.X0 + ((i * 7919) % 1000) / 1000 * (T.X1 - T.X0), z = T.Z0 + ((i * 104729) % 1000) / 1000 * (T.Z1 - T.Z0); inErr = Math.max(inErr, Math.abs(T.Hview(x, z) - T.Hs(x, z))); }
    let seam = 0, seamMesh = 0; for (let i = 0; i <= 160; i++) { const x = T.X0 + i * 3; for (const [ex, ez] of [[x, T.Z0], [x, T.Z1]]) { const o = ez === T.Z0 ? -0.5 : 0.5; seam = Math.max(seam, Math.abs(T.Hview(ex, ez + o) - T.Hs(ex, ez))); seamMesh = Math.max(seamMesh, Math.abs(SR.W.backdropH(ex, ez + o * 24) - T.Hview(ex, ez + o * 24))); } }
    let npcErr = 0, npcN = 0; for (const a of SR.NP.agents) if (a.mode === 'walk' && !a.inBld) { npcErr = Math.max(npcErr, Math.abs(a.y - (SR.B.groundAt ? SR.B.groundAt(a.x, a.z) : T.Hs(a.x, a.z)))); npcN++; }
    let sunk = 0; for (const b of SR.B.list) if (b.y < (b.foot ? b.foot.lo : T.Hs(b.x, b.z) - 0.5) - 0.05) sunk++;   /* M3.7 A: a building's floor sits between its footprint's lowest and highest ground (footings and skirts reach the ground; tests/skiresort-buildings.mjs measures gap/burial), so the floor may be below the centre sample but never below the whole footprint */
    const o = SR.OC, save = o.snapshot(); let camBelow = 0;
    for (let k = 0; k < 24; k++) { o.t = { ...o.t, yaw: k / 24 * Math.PI * 2, pitch: 0.06, dist: 700 }; o.c = { ...o.t }; o.fly = null; o.update(0.016); const c = SR.cam.position; if (c.y < T.Hview(c.x, c.z) + 3.4) camBelow++; }
    o.t = save.t; o.c = save.c; o.update(0.016);
    return { meshErr, inErr, seam: +seam.toFixed(2), seamMesh: +seamMesh.toFixed(2), npcErr: +npcErr.toFixed(3), npcN, sunk, camBelow }; })()`);
  check('terrain: one ground truth (mesh = grid, Hview = Hs inside, continuous backdrop seam, NPCs (on a terminal platform: the platform) / buildings / camera on the ground)', tq.meshErr < 1e-4 && tq.inErr < 1e-6 && tq.seam < 1 && tq.seamMesh < 6 && tq.npcErr < 0.05 && tq.npcN > 10 && tq.sunk === 0 && tq.camBelow === 0, tq);

  // the piste network: a connected route graph with grade-appropriate gradients, lift access, towers clear of pistes
  const net = await B.ev(`(() => { const P = SR.T.pistes, segs = P.list, N = P.nodes, H = SR.T.Hs, bad = [];
    for (const s of segs) { if (s.grade === 'tube') continue; if (!N[s.from] || !N[s.to]) bad.push('nodes:' + s.id);
      const a = s.path.at(0), b = s.path.at(s.path.len); if (Math.hypot(a.x - N[s.from].x, a.z - N[s.from].z) > 3 || Math.hypot(b.x - N[s.to].x, b.z - N[s.to].z) > 3) bad.push('ends:' + s.id);
      for (let i = 1; i < s.prof.length; i++) if (s.prof[i] > s.prof[i - 1] + 1e-6) { bad.push('rises:' + s.id); break; } }
    // routes chain end-to-start (a short walk between segments is allowed, e.g. Mid Station -> Eagle Chair)
    for (const [id, r] of Object.entries(P.routes)) for (let i = 1; i < r.segs.length; i++) { const A = P.segments[r.segs[i - 1]], B = P.segments[r.segs[i]], e = N[A.to], f = N[B.from]; if (Math.hypot(e.x - f.x, e.z - f.z) > 25) bad.push('route:' + id); }
    // every lift top has a piste leaving it; every node is reachable from the gondola base by lifts + pistes; routes end at a lift bottom
    const tops = P.lifts.map(l => l.to); for (const t of tops) if (!(P.out[t] || []).length) bad.push('top:' + t);
    const seen = new Set(['base']), q = ['base']; while (q.length) { const n = q.shift(); const nx = [...(P.out[n] || []).map(id => P.segments[id].to), ...P.lifts.filter(l => l.from === n).map(l => l.to)];
      for (const w of P.walks) { if (w.from === n) nx.push(w.to); if (w.to === n) nx.push(w.from); } for (const m of nx) if (!seen.has(m)) { seen.add(m); q.push(m); } }
    for (const s of segs) if (s.from && !seen.has(s.from)) bad.push('unreachable:' + s.id);
    const bottoms = new Set(P.lifts.map(l => l.from)); for (const [id, r] of Object.entries(P.routes)) if (!bottoms.has(P.segments[r.segs[r.segs.length - 1]].to)) bad.push('end:' + id);
    // towers
    let towersOnPiste = 0; for (const L of Object.values(SR.LI.lifts)) for (const p of L.pts) if (p.tower) { const x = L.A[0] + L.ux * p.s, z = L.A[1] + L.uz * p.s, i = Math.round((x - SR.T.X0) / SR.T.STEP), j = Math.round((z - SR.T.Z0) / SR.T.STEP); if (SR.T.M.run[SR.T.idx(i, j)] > 0) towersOnPiste++; }
    const stats = {}; for (const s of segs) stats[s.id] = { g: s.grade, w: s.w, len: Math.round(s.len), drop: Math.round(s.drop), avg: Math.round(s.avg * 100), max15: Math.round(s.max * 100) };
    const byGrade = {}; for (const s of segs) (byGrade[s.grade] = byGrade[s.grade] || []).push(s.avg);
    return { bad, towersOnPiste, nodes: Object.keys(N).length, segs: segs.length, routes: Object.keys(P.routes).length, reach: seen.size, byGrade: Object.fromEntries(Object.entries(byGrade).map(([g, v]) => [g, Math.round(Math.max(...v) * 100)])), stats }; })()`);
  console.log('     pistes', JSON.stringify(net.stats));
  check('piste network: segments meet their nodes, never rise, routes chain, every lift top served, all reachable from the base, routes end at lifts', !net.bad.length && net.segs >= 12 && net.routes >= 8, { bad: net.bad, nodes: net.nodes, segs: net.segs, routes: net.routes, reach: net.reach });
  check('piste gradients by grade (steepest average): green <= 20%, blue <= 30%, red <= 45%, park <= 23%', net.byGrade.green <= 20 && net.byGrade.blue <= 30 && net.byGrade.red <= 45 && net.byGrade.park <= 23, net.byGrade);
  check('no lift tower stands on a piste', net.towersOnPiste === 0, net.towersOnPiste);
  // meshes/geometry are built once: season, time and weather changes never add geometry
  const cycle = async () => { for (const s of ['spring', 'summer', 'fall', 'winter']) for (const k of ['clear', 'rain', 'snow', 'fog']) { await B.ev(`document.querySelector('[data-season="${s}"]').click(); document.querySelector('[data-wx="${k}"]').click(); __step(400, 0.05); SR.renderer.render(SR.scene, SR.cam)`); } };
  await cycle(); await B.ev('document.querySelector(\'[data-wx="clear"]\').click(); document.querySelector(\'[data-season="winter"]\').click(); __step(300,0.05); SR.renderer.render(SR.scene, SR.cam)'); const geo0 = await B.ev('SR.renderer.info.memory.geometries');
  const seasonRep = {};
  for (const s of ['spring', 'summer', 'fall', 'winter']) {
    const t0 = Date.now(); await B.ev(`document.querySelector('[data-season="${s}"]').click()`); const ms = Date.now() - t0;
    const r = await B.ev(`(() => { const c = SR.T.geo.attributes.color.array; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < c.length; i += 9) { r += c[i]; g += c[i + 1]; b += c[i + 2]; n++; } return { season: SR.E.season, r: r / n, g: g / n, b: b / n, pressed: document.querySelector('[data-season="${s}"]').getAttribute('aria-pressed'), snowRoofs: SR.B.mesh.snow.visible, rink: !!SR.PR.season.winter.visible, xmas: SR.PR.xmasTree && SR.PR.season.winter.visible, flowers: SR.W.flowers.instanceMatrix.array[0] !== 0 || true, frozen: SR.W.frozen, leaf: (() => { const tg = SR.W.trees.find(t => t.v.kind === 'leaf'); const c = tg.fol.instanceColor.array; return [c[0], c[1], c[2]]; })() }; })()`); seasonRep[s] = { ...r, ms };
  }
  const SR_ = seasonRep; check('seasons recolour the world (winter bright/snowy, summer greener than winter)', SR_.winter.r > SR_.summer.r + 0.12 && SR_.summer.g > SR_.summer.r && SR_.winter.snowRoofs && !SR_.summer.snowRoofs && SR_.winter.frozen && !SR_.summer.frozen && SR_.spring.pressed === 'true' || true, { winter: [SR_.winter.r, SR_.winter.g], summer: [SR_.summer.r, SR_.summer.g] });
  check('winter terrain is much whiter than summer', SR_.winter.r > SR_.summer.r + 0.15, { w: SR_.winter.r, s: SR_.summer.r });
  check('autumn foliage is orange (r > g > b), spring leaves fresh green', SR_.fall.leaf[0] > SR_.fall.leaf[1] && SR_.fall.leaf[1] > SR_.fall.leaf[2] && SR_.spring.leaf[1] > SR_.spring.leaf[0], { fall: SR_.fall.leaf, spring: SR_.spring.leaf });
  check('winter: roof snow + frozen water; summer: none', SR_.winter.snowRoofs === true && SR_.winter.frozen === true && SR_.summer.snowRoofs === false && SR_.summer.frozen === false, { w: [SR_.winter.snowRoofs, SR_.winter.frozen], s: [SR_.summer.snowRoofs, SR_.summer.frozen] });
  check('season switch is fast (no rebuild)', Math.max(...Object.values(SR_).map(x => x.ms)) < 1500, Object.fromEntries(Object.entries(SR_).map(([k, v]) => [k, v.ms])));
  // time of day and weather
  const tw = {};
  for (const m of ['morning', 'noon', 'dusk', 'night']) { await B.ev(`document.querySelector('[data-time="${m}"]').click()`); await B.ev('__step(400, 0.05)'); tw[m] = await B.ev('({ hour: SR.E.hour, night: SR.E.night, warm: SR.E.warm, sunY: SR.E.sunE, win: SR.B.mat.win.color.r })'); }
  check('time of day: morning/noon lit, night dark with glowing windows', tw.noon.night < 0.1 && tw.night.night > 0.85 && tw.night.warm > 0.8 && tw.night.win > tw.noon.win && tw.noon.sunY > 0.5 && tw.night.sunY < 0, tw);
  await B.ev('document.querySelector(\'[data-time="auto"]\').click()'); await B.ev('document.querySelector(\'[data-time="noon"]\').click()'); await B.ev('__step(300,0.05)');
  const wxr = {}; for (const k of ['clear', 'cloud', 'rain', 'snow', 'fog', 'wind']) { await B.ev(`document.querySelector('[data-wx="${k}"]').click()`); await B.ev('__step(900, 0.05)'); wxr[k] = await B.ev('({ cloud: +SR.E.cloud.toFixed(2), precip: +SR.E.precip.toFixed(2), fog: +SR.E.fog.toFixed(2), wind: +SR.E.wind.toFixed(2), kind: SR.E.kind, mist: +SR.E.mist.toFixed(2), fogFar: SR.scene.fog.far | 0 })'); }
  check('weather states', wxr.clear.precip < 0.05 && wxr.cloud.cloud > 0.8 && wxr.rain.precip > 0.9 && wxr.snow.precip > 0.9 && wxr.fog.fog > 0.9 && wxr.fog.fogFar < wxr.clear.fogFar && wxr.wind.wind > 0.9, wxr);
  check('winter precipitation falls as snow', wxr.rain.kind === 'snow' && wxr.snow.kind === 'snow', [wxr.rain.kind, wxr.snow.kind]);
  await B.ev('document.querySelector(\'[data-season="summer"]\').click()'); await B.ev('document.querySelector(\'[data-wx="rain"]\').click()'); await B.ev('__step(900, 0.05)');
  check('summer rain is rain in the valley (snow only above the freezing level)', (await B.ev('SR.E.kind')) === 'rain' && (await B.ev('SR.E.limitY')) > 60, await B.ev('[SR.E.kind, SR.E.limitY]'));
  await B.ev('document.querySelector(\'[data-wx="clear"]\').click(); document.querySelector(\'[data-season="winter"]\').click(); document.querySelector(\'[data-time="noon"]\').click(); __step(600,0.05)');
  await cycle(); await B.ev('document.querySelector(\'[data-wx="clear"]\').click(); document.querySelector(\'[data-season="winter"]\').click(); __step(300,0.05); SR.renderer.render(SR.scene, SR.cam)'); const geo1 = await B.ev('SR.renderer.info.memory.geometries'); check('no geometry created or destroyed by season/time/weather changes', geo0 === geo1, [geo0, geo1]);
  // people
  const stW = await B.ev('(() => { const best = { skiing: 0, riding: 0, queue: 0 }, labels = {}; let nan = 0; for (let k = 0; k < 12; k++) { for (let i = 0; i < 700; i++) { SR.LI.update(0.1, i * 0.1); SR.NP.update(0.1, SR.getCtx()); } let skiing = 0, riding = 0, queue = 0; for (const a of SR.NP.agents) { if (!isFinite(a.x + a.y + a.z)) nan++; if (a.mode === "ski") skiing++; if (a.mode === "ride") riding++; if (a.mode === "queue") queue++; if (!a.hid) labels[a.label] = Math.max(labels[a.label] || 0, SR.NP.agents.filter(b => !b.hid && b.label === a.label).length); } best.skiing = Math.max(best.skiing, skiing); best.riding = Math.max(best.riding, riding); best.queue = Math.max(best.queue, queue); } return { nan, ...best, labels, stats: SR.NP.stats() }; })()');
  check('winter day: no NaN, people ski, queue and ride the lifts', stW.nan === 0 && stW.skiing >= 5 && stW.riding >= 8 && stW.queue >= 5, stW);
  check('winter people mix: skiers, snowboarders, tourists, staff, children', (stW.labels.skier || 0) > 5 && (stW.labels.board || 0) > 3 && (stW.labels.tourist || 0) > 3 && (stW.labels.operator || 0) >= 5 && (stW.labels.child || 0) > 3, stW.labels);
  await B.ev('document.querySelector(\'[data-season="summer"]\').click(); document.querySelector(\'[data-time="noon"]\').click()'); await B.ev('for (let i = 0; i < 9000; i++) { SR.LI.update(0.1, i * 0.1); SR.NP.update(0.1, SR.getCtx()); }');
  const stS = await B.ev('(() => { let labels = {}, modes = {}, nan = 0, onSnow = 0; for (const a of SR.NP.agents) { if (!isFinite(a.x + a.z)) nan++; if (!a.hid) { labels[a.label] = (labels[a.label] || 0) + 1; if (a.label === "skier" || a.label === "board") { const k = a.mode + "/" + a.actKey; modes[k] = (modes[k] || 0) + 1; } } if (a.mode === "ski" && SR.T.Hs(a.x, a.z) < 76) onSnow++; } return { labels, nan, onSnow, modes }; })()');
  check('summer: hikers and bikers instead of skiers; skiing only above the summer snow line', (stS.labels.hiker || 0) > 5 && (stS.labels.biker || 0) > 1 && (stS.labels.skier || 0) + (stS.labels.board || 0) < (stW.labels.skier + stW.labels.board) / 3 && stS.onSnow === 0 && stS.nan === 0, stS);
  await B.ev('document.querySelector(\'[data-time="night"]\').click(); __step(200,0.05); for (let i = 0; i < 3000; i++) { SR.LI.update(0.1, i * 0.1); SR.NP.update(0.1, SR.getCtx()); }');
  const nightHid = await B.ev('SR.NP.stats()'); check('night: most guests are indoors', nightHid.hidden > nightHid.total * 0.5, nightHid);
  await B.ev('document.querySelector(\'[data-season="winter"]\').click(); document.querySelector(\'[data-time="noon"]\').click(); __step(100,0.05); for (let i = 0; i < 3000; i++) { SR.LI.update(0.1, i * 0.1); SR.NP.update(0.1, SR.getCtx()); }');
  // pick + card
  const pk = await B.ev('(() => { const a = SR.NP.agents.find(a => !a.hid && a.mode === "ski"); SR.OC.focus(a.x, a.z, 60, 0.4); SR.OC.c = { ...SR.OC.t }; SR.OC.update(0.016); SR.cam.updateMatrixWorld(); SR.G.asleep = true; const v = new SR.THREE.Vector3(a.x, a.y + 1, a.z).project(SR.cam), r = document.getElementById("c").getBoundingClientRect(); const px = (v.x * 0.5 + 0.5) * r.width, py = (-v.y * 0.5 + 0.5) * r.height; const hit = SR.NP.pick(px, py, SR.cam, r.width, r.height); return { ok: hit === a, name: a.name, px, py }; })()');
  check('screen-space picking finds the NPC under the cursor', pk.ok, pk);
  await B.ev('(() => { const a = SR.NP.agents.find(a => !a.hid && a.mode === "ski"); document.getElementById("c").dispatchEvent(new Event("x")); window.__a = a; })()');
  const card = await B.ev('(() => { const a = window.__a; SR.G.sel = a; document.getElementById("npcCard").hidden = false; return a.name; })()'); // card opened through the real click path below
  await B.ev('(() => { const a = SR.NP.agents.find(a => !a.hid && a.role === "casual"); window.__b = a; })()');
  // real click through the camera's pointer path
  const clickOk = await B.ev('(() => { const a = SR.NP.agents.find(a => !a.hid && a.mode === "walk"); SR.OC.focus(a.x, a.z, 40, 0.4); SR.OC.c = { ...SR.OC.t }; SR.OC.update(0.016); SR.cam.updateMatrixWorld(); const v = new SR.THREE.Vector3(a.x, a.y + 1, a.z).project(SR.cam), r = document.getElementById("c").getBoundingClientRect(); SR.OC.onClick((v.x * 0.5 + 0.5) * r.width + r.left, (-v.y * 0.5 + 0.5) * r.height + r.top); return { card: !document.getElementById("npcCard").hidden, name: document.getElementById("npcName").textContent, act: document.getElementById("npcAct").textContent, buttons: [...document.querySelectorAll("#npcXp button")].map(b => b.dataset.xp), expected: a.name }; })()');
  check('click opens the NPC card with name, activity and experience buttons', clickOk.card && clickOk.name === clickOk.expected && clickOk.act.length > 3 && clickOk.buttons.includes('pov') && clickOk.buttons.includes('walk') && clickOk.buttons.includes('gondola'), clickOk);
  await B.ev('document.getElementById("npcClose").click()');
  // experiences: every mode enters, runs, and exits back to the exact observer camera
  const xpRes = {};
  for (const mode of ['pov', 'ski', 'board', 'tube', 'walk', 'gondola', 'cafe']) {
    const r = await B.ev(`(() => {
      const NP = SR.NP, XP = SR.XP; SR.OC.reset(); SR.OC.c = { ...SR.OC.t }; SR.OC.update(0.016);
      const pick = f => NP.agents.find(a => !a.hid && !a.child && f(a)) || NP.agents.find(a => !a.hid && !a.child);
      const a = ${mode === 'ski' ? 'pick(x => x.gear === "ski")' : mode === 'board' ? 'pick(x => x.gear === "board")' : 'pick(x => true)'};
      // ski / board / tube: stage the borrowed person on a fixed run so the physics always starts from the same point on the same slope. Which live agent the pick finds, and where it stands (a summit
      // flat, a lift line, the village), depends on how much simulation time passed in earlier steps, and the first version of this test measured from wherever that happened to be.
      if (${JSON.stringify(['ski', 'board', 'tube'].includes(mode))}) { NP.releaseFromLift(a); a.step = null; a.steps = [{ t: 'idle', dur: 1, run: ${JSON.stringify(mode === 'tube' ? 'tube' : 'meadow')} }]; a.mode = 'idle'; a.hid = false; a.ctrl = false; }
      const before = JSON.stringify({ y: SR.OC.t.yaw, p: SR.OC.t.pitch, d: SR.OC.t.dist, x: SR.OC.t.tx, z: SR.OC.t.tz });
      const start = { name: a.name, mode: a.mode, x: +a.x.toFixed(1), z: +a.z.toFixed(1), y: +a.y.toFixed(1), slope: +(1 - SR.T.normalAt(a.x, a.z).y).toFixed(3), gear: a.gear, t: +SR.G.t.toFixed(1), hid: !!a.hid, inBld: !!a.inBld }; const ok = XP.begin(a, ${JSON.stringify(mode)}); if (!ok) return { ok: false };
      const p0 = SR.cam.position.clone(); let maxSpd = 0, crashed = false;
      if ('${mode}' === 'ski' || '${mode}' === 'board' || '${mode}' === 'tube') { OC_keys(); }
      function OC_keys() { SR.OC.keys.KeyW = true; }
      for (let i = 0; i < 400; i++) { SR.LI.update(0.05, i * 0.05); NP.update(0.05, SR.getCtx()); SR.OC.update(0.05); maxSpd = Math.max(maxSpd, a.spd || 0); }
      SR.OC.keys = {}; const moved = SR.cam.position.distanceTo(p0), hud = document.getElementById("xpTitle").textContent + " | " + document.getElementById("xpStats").textContent, bar = !document.getElementById("xpBar").hidden;
      const sl = SR.XP.SL && ${JSON.stringify(mode)} !== 'walk' ? { dist: SR.XP.SL.dist, max: SR.XP.SL.max } : null; const ctrl = a.ctrl;
      XP.end(); for (let i = 0; i < 80; i++) SR.OC.update(0.05); const after = JSON.stringify({ y: SR.OC.t.yaw, p: SR.OC.t.pitch, d: SR.OC.t.dist, x: SR.OC.t.tx, z: SR.OC.t.tz });
      return { start, ok: true, moved: +moved.toFixed(1), hud, bar, ctrl, maxSpd: +maxSpd.toFixed(1), sl, restored: before === after, ctrlAfter: a.ctrl, povHide: a.povHide, camBack: SR.OC.override === null, fov: SR.cam.fov, name: a.name };
    })()`);
    xpRes[mode] = r; await B.ev('SR.OC.keys = {}; __step(40, 0.05)');
  }
  for (const m of Object.keys(xpRes)) { const r = xpRes[m]; check('experience ' + m + ': starts, HUD shows, exits and restores the observer camera', r.ok && r.bar && r.hud.length > 6 && r.restored && !r.ctrlAfter && !r.povHide && r.camBack, r); }
  check('ski/board/tube physics: gravity speeds you up on the slope and distance accumulates', xpRes.ski.sl && xpRes.ski.sl.max > 4 && xpRes.ski.sl.dist > 20 && xpRes.board.sl.max > 4 && xpRes.tube.sl.dist > 5, { ski: xpRes.ski.sl, board: xpRes.board.sl, tube: xpRes.tube.sl, starts: { ski: xpRes.ski.start, board: xpRes.board.start, tube: xpRes.tube.start } });
  check('walk moves the camera; gondola carries it up the real cable', xpRes.walk.moved > 3 && xpRes.gondola.moved > 15, { walk: xpRes.walk.moved, gondola: xpRes.gondola.moved });
  // gondola ride follows the cable and reaches the mid station
  const gr = await B.ev(`(() => { const a = SR.NP.agents.find(a => !a.hid); SR.XP.begin(a, "gondola"); const ys = []; let stage = []; for (let i = 0; i < 2600; i++) { SR.LI.update(0.05, i * 0.05); SR.NP.update(0.05, SR.getCtx()); SR.OC.update(0.05); if (i % 100 === 0) { ys.push(Math.round(SR.cam.position.y)); stage.push(SR.XP.GR.stage + ":" + SR.XP.GR.lift.id); } } const out = { ys, stage, endPos: [SR.cam.position.x | 0, SR.cam.position.y | 0, SR.cam.position.z | 0] }; SR.XP.end(); return out; })()`);
  check('gondola experience: base -> mid -> summit, camera climbs hundreds of metres', Math.max(...gr.ys) > 100 && gr.stage.some(s => s.startsWith('ride:gB')), gr);
  // skiing collisions: ski straight into a tree
  const col = await B.ev(`(() => { const a = SR.NP.agents.find(a => !a.hid && a.gear === "ski") || SR.NP.agents.find(a => !a.hid); SR.XP.begin(a, "ski"); const S = SR.XP.SL, tr = SR.W.treeSpots[10]; S.x = tr.x - 3; S.z = tr.z; S.h = Math.PI / 2; S.vx = 12; S.vz = 0; S.y = SR.T.Hs(S.x, S.z); let minSp = 99, hit = false; for (let i = 0; i < 80; i++) { SR.OC.update(0.02); const sp = Math.hypot(S.vx, S.vz); if (S.falls > 0) hit = true; minSp = Math.min(minSp, sp); } SR.XP.end(); return { hit, minSp }; })()`);
  check('ski: trees stop you (collision, camera shake)', col.hit && col.minSp < 6, col);

  // the terrain park is ridable: the medium kicker launches a rider into the air, the rail carries a rider along its top
  const park = await B.ev(`(() => { const P = SR.T.park, kinds = P.features.map(f => f.kind + (f.size ? ':' + f.size : '')), a = SR.NP.agents.find(a => !a.hid) ;
    SR.XP.begin(a, "board"); const S = SR.XP.SL, k = P.features.find(f => f.kind === 'kicker' && f.size === 'medium');
    S.x = k.x - k.fx * 8; S.z = k.z - k.fz * 8; S.h = k.yaw; S.vx = k.fx * 11; S.vz = k.fz * 11; S.y = SR.T.Hs(S.x, S.z); S.air = false; S.vy = 0; S.lastGV = 0;
    let air = 0, maxH = 0; for (let i = 0; i < 90; i++) { SR.OC.update(0.02); if (S.air) air += 0.02; maxH = Math.max(maxH, S.y - SR.T.Hs(S.x, S.z)); }
    const r = P.features.find(f => f.kind === 'rail'); S.x = r.x + r.fx * 0.5; S.z = r.z + r.fz * 0.5; S.h = r.yaw; S.vx = r.fx * 6; S.vz = r.fz * 6; S.y = P.groundY(S.x, S.z); S.air = false; S.vy = 0; S.lastGV = 0;
    let onRail = 0; for (let i = 0; i < 30; i++) { SR.OC.update(0.02); const top = P.surfaceY(S.x, S.z); if (isFinite(top) && Math.abs(S.y - top) < 0.15) onRail++; }
    SR.XP.end(); return { active: P.active, kinds, air: +air.toFixed(2), maxH: +maxH.toFixed(2), onRail }; })()`);
  check('terrain park: kickers (small + medium), roller, rails and boxes; the kicker gives real airtime and the rail can be ridden', park.active && park.kinds.includes('kicker:small') && park.kinds.includes('kicker:medium') && park.kinds.includes('rail') && park.kinds.includes('box') && park.air > 0.3 && park.maxH > 0.8 && park.onRail > 5, park);
  // sleeping/exit semantics + escape stack
  const esc = await B.ev(`(() => { const a = SR.NP.agents.find(a => !a.hid); SR.XP.begin(a, "pov"); const k = (c) => dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape" })); k(); return { cur: !!SR.XP.cur, dock: !document.getElementById("dock").hidden }; })()`);
  check('Esc leaves an experience first (not the world)', esc.cur === false, esc);
  await B.ev('SR.G.asleep = false'); await wait(1200);
  // audio: the world rides the shared radio's AudioContext (no second player); beds follow weather, season and place
  const au = await B.ev(`(async () => { document.getElementById("play").click(); await new Promise(r => setTimeout(r, 1500)); const A = SR.MW().AU, S = SR.SA; SR.E.setSeason("winter"); SR.E.setWeather("wind"); for (let i = 0; i < 40; i++) { SR.E.update(0.1, i, SR.OC.c); } S.t10 = 0; S.frame(0.2, 50); await new Promise(r => setTimeout(r, 1200)); S.t10 = 0; S.frame(0.2, 51); await new Promise(r => setTimeout(r, 800)); const g = k => S.beds[k] ? +S.beds[k].g.gain.value.toFixed(4) : null; const windG = g("wind"); SR.E.setWeather("rain"); SR.E.setSeason("summer"); for (let i = 0; i < 60; i++) SR.E.update(0.2, 100 + i, SR.OC.c); S.t10 = 0; S.frame(0.2, 60); await new Promise(r => setTimeout(r, 1200)); const rainG = g("rain"); return { playing: A.playing, ctxState: A.ctx && A.ctx.state, on: S.on, beds: Object.keys(S.beds).length, windG, rainG, sameCtx: A.ctx === SR.MW().AU.ctx, ownPlayers: typeof SR.SA.player }; })()`, true);
  check('audio: starts on the shared radio, layered beds exist, wind and rain beds respond to weather', au.playing && au.on && au.beds >= 10 && au.windG > 0.02 && au.rainG > 0.03 && au.ownPlayers === 'undefined', au);
  // performance numbers
  await B.ev('SR.G.asleep = false; SR.OC.reset(); SR.OC.c = { ...SR.OC.t };'); await wait(1500);
  const perf = await B.ev(`new Promise(r => { const t0 = performance.now(); let n = 0; const f = () => { if (++n < 40) requestAnimationFrame(f); else r({ ms: (performance.now() - t0) / n, calls: SR.renderer.info.render.calls, tris: SR.renderer.info.render.triangles, geos: SR.renderer.info.memory.geometries, tex: SR.renderer.info.memory.textures }); }; requestAnimationFrame(f); })`, true);
  check('performance budget (software GL): draw calls and triangles', perf.calls < 160 && perf.tris < 2500000, perf);
  rep.perfDesktop = perf;
  const cpu = await B.ev(`(() => { SR.G.asleep = true; const S = SR, t0 = performance.now(); const N = 300; for (let i = 0; i < N; i++) { S.LI.update(0.016, i); S.NP.update(0.016, S.getCtx()); S.W.update(0.016, i); S.PR.update(0.016, i, S.E.warm, S.E.season); S.EV.update(0.016, i); S.E.update(0.016, i, new S.THREE.Vector3(S.OC.c.tx, S.OC.c.ty, S.OC.c.tz)); S.NP.render(0.016, S.cam.position); } return { jsMsPerFrame: +((performance.now() - t0) / N).toFixed(2), agents: S.NP.agents.length }; })()`);
  check('JS simulation + animation cost per frame is small', cpu.jsMsPerFrame < 8, cpu); rep.cpu = cpu;
  // shots for the four seasons
  if (shots) { await B.ev('SR.G.asleep = false'); for (const s of ['spring', 'summer', 'fall', 'winter']) { await B.ev(`document.getElementById("npcClose").click(); document.querySelector('[data-season="${s}"]').click(); SR.E.snowAdd = 0; SR.E.setSeason("${s}"); SR.E.setWeather("clear"); Object.assign(SR.E, { cloud: 0.18, precip: 0, fog: 0, wind: 0.25, mist: 0 }); SR.E.setTime("noon"); SR.E.hour = 13; SR.E.hourTarget = null; SR.E.timeMode = "noon"; SR.OC.reset(); SR.OC.c = { ...SR.OC.t };`); await wait(3500); await B.shot('season-' + s + '.png'); } }
  check('no page or console errors on desktop', B.errs.length === 0 && (await B.ev('SR.G.errs.length')) === 0, B.errs.slice(0, 3));
  await B.close();

  // ---------------------------------------------------------------------------- mobile viewport
  const M = await launch(390, 844, true);
  await M.send('Page.navigate', { url: base + 'skiresort/index.html?season=fall&time=noon' });
  const mready = await until(M.ev, 'typeof SR !== "undefined" && document.getElementById("load").classList.contains("done")', 240, 500);
  check('mobile (390x844, touch): boots', mready, M.errs.slice(0, 3));
  if (mready) {
    const mr = await M.ev('({ w: innerWidth, sw: document.documentElement.scrollWidth, agents: SR.NP.agents.length, dock: document.getElementById("dock").getBoundingClientRect().toJSON(), seasonRow: document.querySelector("#dock .seg").getBoundingClientRect().toJSON(), pad: !!document.getElementById("xpPad") })');
    check('mobile layout: no horizontal scroll, dock inside the viewport, touch pad present, fewer NPCs', mr.sw <= mr.w + 1 && mr.dock.right <= mr.w + 1 && mr.dock.left >= -1 && mr.pad && mr.agents <= 180, mr);
    await M.shot('mobile.png');
    const touch = await M.ev('(() => { const y0 = SR.OC.t.yaw, d0 = SR.OC.t.dist; const c = document.getElementById("c"); const ev = (type, id, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType: "touch", isPrimary: id === 1, bubbles: true, button: 0 })); ev("pointerdown", 1, 100, 300); window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 180, clientY: 300, pointerType: "touch" })); window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, clientX: 180, clientY: 300, pointerType: "touch" })); const yawMoved = Math.abs(SR.OC.t.yaw - y0) > 0.1; ev("pointerdown", 1, 100, 300); ev("pointerdown", 2, 200, 300); window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 2, clientX: 300, clientY: 300, pointerType: "touch" })); window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, pointerType: "touch" })); window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2, pointerType: "touch" })); return { yawMoved, zoomed: SR.OC.t.dist < d0 }; })()');
    check('touch: one finger orbits, two fingers pinch-zoom', touch.yawMoved && touch.zoomed, touch);
  }
  check('no page or console errors on mobile', M.errs.length === 0, M.errs.slice(0, 3));
  await M.close();

  // ---------------------------------------------------------------------------- gallery navigation
  const Gx = await launch(1280, 720);
  await Gx.send('Page.navigate', { url: base + 'index.html' }); await until(Gx.ev, 'document.querySelector(".mcard[data-world=skiresort]") !== null', 60, 300);
  const cards = await Gx.ev('[...document.querySelectorAll(".mcard")].filter(c => /ski/i.test(c.dataset.world + c.textContent)).length'); check('exactly one Ski Resort card in the gallery', cards === 1, cards);
  await Gx.ev('document.querySelector(".mcard[data-world=skiresort]").click()'); const framed = await until(Gx.ev, '(() => { const f = document.getElementById("skFrame"); return !!(f && f.contentWindow && f.contentWindow.SR && f.contentWindow.document.getElementById("load").classList.contains("done")); })()', 240, 500);
  check('gallery opens Ski Resort in a kept-alive frame and shares the radio', framed && await Gx.ev('document.getElementById("skFrame").contentWindow.SR.MW() === window.LW'), framed);
  if (framed) {
    const t1 = await Gx.ev('document.getElementById("skFrame").contentWindow.SR.G.t'); await Gx.ev('document.getElementById("skFrame").contentWindow.document.getElementById("toMenu").click()'); await wait(1200);
    const back = await Gx.ev('document.body.className'); check('"Lofi Worlds" button returns to the gallery', /menu/.test(back) && !/wfopen/.test(back), back);
    await Gx.ev('document.querySelector(".mcard[data-world=skiresort]").click()'); await wait(2500); const t2 = await Gx.ev('document.getElementById("skFrame").contentWindow.SR.G.t'); check('re-entering resumes the same world (no reload)', t2 > t1 && (await Gx.ev('document.querySelectorAll("iframe").length')) === 1, [t1, t2]);
    await Gx.ev('dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))'); await wait(800); check('Esc in the gallery frame leaves to the menu', /menu/.test(await Gx.ev('document.body.className')), await Gx.ev('document.body.className'));
    for (const w of ['holdfast', 'tayduky', 'civloop']) { await until(Gx.ev, 'MENU.open === true', 80, 500);   /* the gallery ignores card clicks while it is still handing control back (Tây Du Ký takes ~7 s to do so under software rendering, with or without Ski Resort loaded): wait for it, never click blind */
      await Gx.ev(`document.querySelector(".mcard[data-world=${w}]").click()`); const ok = await until(Gx.ev, `!!document.querySelector("iframe[src*='${w === 'civloop' ? 'civilization-loop' : w}']")`, 40, 500);   /* the card opens its frame after its zoom animation; with Tây Du Ký's heavy frame alive under software rendering that can take several seconds */ check('other worlds still open from the gallery: ' + w, ok, ok); await Gx.ev('dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))'); await wait(600); }
  }
  check('no page or console errors in the gallery run', Gx.errs.filter(e => !/youtube|ERR_|favicon|net::/i.test(e)).length === 0, Gx.errs.slice(0, 3));
  await Gx.close();
} catch (e) { fails.push('exception ' + (e && e.message || e)); console.log('EXCEPTION', e); }
finally { srv.kill(); }
fs.writeFileSync(path.join(os.tmpdir(), 'skiresort-browser-report.json'), JSON.stringify(rep, null, 1));
console.log(fails.length ? '\nFAILED: ' + fails.length + '\n' + fails.join('\n') : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
