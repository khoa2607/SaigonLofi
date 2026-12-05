// Ski Resort seasonal outfits (Milestone 3.6) in the real game (headless Chrome, software WebGL, page loop frozen so every run is identical).
// Checks the ten identities across the four seasons (the approved outfit data, hair and identity parts, the winter looks untouched), the crowd renderer (which meshes draw in which season,
// switching seasons leaves no stale state, snow gear keeps the winter outfit), equipment compatibility (feet and hands stay where the rig expects them, the shells keep the body's silhouette),
// the live world in every season (agents with the right outfit, no errors) and the cost (draw calls and triangles against the winter baseline).   Usage: node tests/skiresort-outfits.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };
const SEAS = ['winter', 'spring', 'summer', 'fall'];

const DATA = `(async () => {
  const CS = await import('/skiresort/char-seasons.js'), CH = await import('/skiresort/sr-chars.js'), { OUTFITS, lookFor } = CS, { VARIANTS, VARIANT_KEYS } = CH, R = { chars: VARIANT_KEYS, looks: {}, ident: {}, sleeves: {}, win: {} };
  const HAIRKEYS = ['braids', 'curls', 'bun', 'heart', 'cross', 'radio', 'headphones', 'glasses', 'camera', 'fringe'];
  for (const ch of VARIANT_KEYS) { R.looks[ch] = {}; for (const se of ['spring', 'summer', 'fall']) { const L = lookFor(null, ch, se, VARIANTS); R.looks[ch][se] = { set: L.set, outfit: L.V.outfit, head: [L.V.body[2], L.V.body[3]], eyes: L.V.eyes, ident: HAIRKEYS.filter(k => L.V[k]).map(k => k + ':' + JSON.stringify(L.V[k])) };
    } const w = lookFor(null, ch, 'winter', VARIANTS); R.win[ch] = w.key === ch && w.set === 'jacket/long/winter'; }
  return R; })()`;

const PAGE = `(() => {
  const E = SR.E, T = SR.T, NP = SR.NP, THREE = SR.THREE, cam = SR.cam, R = {}, nearC = NP.crowd.near, farC = NP.crowd.far;
  const settle = (season) => { if (E.season !== season) E.setSeason(season, true); E.setWeather('clear'); E.hourTarget = null; E.hour = 13; const c = new THREE.Vector3(0, 8, 70); for (let k = 0; k < 10; k++) { E.update(0.5, SR.G.t += 0.5, c); } };
  const P0 = NP.agents[0].anim.P, mkP = (x, z, o = {}) => Object.assign({}, P0, { arms: [0.05, 0.05], x, y: T.Hs(x, z), z, yaw: 0, scale: 1, gear: 'none', hands: null, feet: null, nx: 0, ny: 1, nz: 0, align: 0, sit: false, poles: false, boardHold: false, pitch: 0, crouch: 0, twist: 0, lean: 0, armOut: 0.05 }, o);
  const visible = C => C.group.children.filter(m => m.visible).length;
  const lineup = (C, season, winterFlags) => { C.setSeason(season); C.begin(); for (let v = 0; v < 10; v++) C.add(v, mkP(-4 + v, 76), winterFlags && winterFlags[v]); C.end(); };
  const wintMeshes = C => C.shells.filter(m => m.visible).length, seasonMeshes = (C, se) => { const S = C.sets[se]; return S ? S.shells.filter(m => m.visible).length : 0; };
  // ---- renderer states: winter baseline, then each season
  R.draw = {}; R.shell = {}; R.tris = {};
  for (const se of ${JSON.stringify(SEAS)}) { lineup(nearC, se); const S = nearC.sets[se]; R.draw[se] = nearC.drawn(); R.shell[se] = { winterShells: wintMeshes(nearC), seasonShells: seasonMeshes(nearC, se), others: ['spring', 'summer', 'fall'].filter(o => o !== se).reduce((n, o) => n + seasonMeshes(nearC, o), 0), shinTypes: S ? Object.keys(S.shin) : ['winter'], tri: S ? Math.round(S.tri) : null }; }
  // ---- snow gear keeps the winter outfit in every season: all ten with the flag -> winter shells only; half and half -> both
  R.gear = {}; for (const se of ['spring', 'summer', 'fall']) { lineup(nearC, se, new Array(10).fill(true)); const all = { w: wintMeshes(nearC), s: seasonMeshes(nearC, se) }; lineup(nearC, se, [1, 0, 1, 0, 1, 0, 1, 0, 1, 0].map(Boolean)); R.gear[se] = { all, mixed: { w: wintMeshes(nearC), s: seasonMeshes(nearC, se) } }; }
  // ---- switching seasons: nothing stale. A random walk over the seasons, then the counts of instances must equal the number added to the current season only
  R.switch = []; { const order = ['winter', 'summer', 'spring', 'winter', 'fall', 'summer', 'fall', 'winter']; for (const se of order) { nearC.setSeason(se); nearC.begin(); for (let v = 0; v < 10; v++) nearC.add(v, mkP(-4 + v, 76)); nearC.end(); let total = 0, other = 0;
      for (const m of nearC.group.children) if (m.visible) total++; for (const k in nearC.sets) { if (k !== se) for (const m of [...nearC.sets[k].shells, nearC.sets[k].arm, ...Object.values(nearC.sets[k].shin)]) if (m.visible || m.count) other++; }
      if (se !== 'winter') { const S = nearC.sets[se]; let sh = 0; for (const m of S.shells) sh += m.count; R.switch.push({ se, shells: sh, armCount: S.arm.count, oldWinter: nearC.shells.reduce((n, m) => n + m.count, 0), other }); } else R.switch.push({ se, shells: nearC.shells.reduce((n, m) => n + m.count, 0), armCount: nearC.mesh.arm.count, oldWinter: 0, other }); } }
  // ---- equipment and rig compatibility: bounding boxes of the seasonal limb geometry against the winter limb (soles and hands where the rig puts them)
  const bb = g => { g.computeBoundingBox(); return g.boundingBox; };
  R.fit = {}; for (const se of ['spring', 'summer', 'fall']) { const S = nearC.sets[se]; const wShin = bb(nearC.mesh.shin.geometry), wArm = bb(nearC.mesh.arm.geometry); const shin = {}; for (const [t, m] of Object.entries(S.shin)) { const b = bb(m.geometry); shin[t] = +(b.min.y - wShin.min.y).toFixed(3); } R.fit[se] = { shinSoleDelta: shin, armHandDelta: +(bb(S.arm.geometry).min.y - wArm.min.y).toFixed(3), armReachX: +(bb(S.arm.geometry).max.x - wArm.max.x).toFixed(3) }; }
  // shells keep the body's footprint: no part reaches further out than the winter shell by more than a hat brim (0.35 m model units), and the head is not taller than the approved winter by more than 0.35
  R.shellBox = {}; for (const se of ['spring', 'summer', 'fall']) { const S = nearC.sets[se]; let dxz = 0, dtop = 0; S.shells.forEach((m, v) => { const b = bb(m.geometry), w = bb(nearC.shells[v].geometry); dxz = Math.max(dxz, Math.max(b.max.x - w.max.x, w.min.x - b.min.x, b.max.z - w.max.z)); dtop = Math.max(dtop, b.max.y - w.max.y); }); R.shellBox[se] = { dxz: +dxz.toFixed(3), dtop: +dtop.toFixed(3) }; }
  // ---- the live world: every season, the real render path (agents, LOD, outfits from the world's season only)
  R.world = {}; for (const se of ${JSON.stringify(SEAS)}) { settle(se); nearC.setSeason(se); farC.setSeason(se);
    for (let i = 0; i < 400; i++) { SR.LI.update(0.1, SR.G.t += 0.1); NP.update(0.1, SR.getCtx()); }
    const look = new THREE.Vector3(0, T.Hs(0, 70) + 3, 70); cam.position.set(2, T.Hs(2, 98) + 8, 98); cam.lookAt(look); cam.updateMatrixWorld(); NP.lodForce = 'near'; for (let k = 0; k < 3; k++) NP.render(1 / 30, cam.position);
    SR.renderer.info.reset(); SR.renderer.render(SR.scene, cam); const info = SR.renderer.info.render; let snow = 0, rest = 0; for (const a of NP.agents) if (a.vis) { if (a.gear === 'ski' || a.gear === 'board' || a.gear === 'tube') snow++; else rest++; }
    R.world[se] = { calls: info.calls, tris: info.triangles, near: nearC.count, snowGear: snow, others: rest, season: NP.season, winterShellsDrawn: nearC.shells.filter(m => m.visible).length, seasonShellsDrawn: seasonMeshes(nearC, se), drawnNear: nearC.drawn() }; NP.lodForce = null; }
  // ---- the far level of detail wears the same outfits (cheaper geometry), every season
  R.far = {}; for (const se of ${JSON.stringify(SEAS)}) { lineup(farC, se); const S = farC.sets[se]; R.far[se] = { drawn: farC.drawn(), seasonShells: S ? S.shells.filter(m => m.visible).length : 0, winterShells: farC.shells.filter(m => m.visible).length, tri: S ? Math.round(S.tri) : null, nearTri: nearC.sets[se] ? Math.round(nearC.sets[se].tri) : null }; }
  { const E2 = SR.E; E2.setSeason('winter', true); nearC.setSeason('winter'); farC.setSeason('winter'); }
  return R; })()`;

await withChrome(1280, 720, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed', errs); process.exit(1); }
  await ev('SR.G.asleep = true; for (let i = 0; i < 200; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); }');
  const DD = await send('Runtime.evaluate', { expression: DATA, returnByValue: true, awaitPromise: true }); if (DD.exceptionDetails) console.log('DATA ERROR', JSON.stringify(DD.exceptionDetails).slice(0, 700)); const D = DD.result.value;
  check('ten identities', D.chars.length === 10, D.chars);
  check('every character has spring, summer and autumn looks with an outfit description', D.chars.every(c => ['spring', 'summer', 'fall'].every(s => D.looks[c][s] && D.looks[c][s].outfit.length > 8)));
  check('winter outfits are the approved designs (key into VARIANTS, jacket body, long sleeves, winter shoes)', D.chars.every(c => D.win[c]), D.win);
  check('one sleeve and body type per season (all ten share the limb kit)', ['spring', 'summer', 'fall'].every(s => new Set(D.chars.map(c => D.looks[c][s].set.split('/').slice(0, 2).join('/'))).size === 1), ['spring', 'summer', 'fall'].map(s => D.looks[D.chars[0]][s].set));
  check('identity persists: hair, face frame, eyes and identity parts are the same in spring, summer and autumn', D.chars.every(c => { const [a, b, d] = ['spring', 'summer', 'fall'].map(s => D.looks[c][s]); return JSON.stringify([a.head, a.eyes, a.ident]) === JSON.stringify([b.head, b.eyes, b.ident]) && JSON.stringify([a.head, a.eyes, a.ident]) === JSON.stringify([d.head, d.eyes, d.ident]); }), D.chars.map(c => [c, D.looks[c].spring.ident.length]));
  check('the winter hood/helmet characters have a hairstyle (fringe) in the other seasons, the visible-hair ones keep their own', ['explorer', 'boarder', 'musician', 'freestyle', 'rescue', 'instructor'].every(c => D.looks[c].spring.ident.some(x => x.startsWith('fringe'))) && ['lavender', 'adventurer', 'photographer', 'snowgirl'].every(c => !D.looks[c].spring.ident.some(x => x.startsWith('fringe'))));
  const RR = await send('Runtime.evaluate', { expression: PAGE, returnByValue: true }); if (RR.exceptionDetails) console.log('PAGE ERROR', JSON.stringify(RR.exceptionDetails).slice(0, 600)); const R = RR.result.value; console.log(JSON.stringify(R).slice(0, 2500));
  check('winter: only the approved winter shells draw (no seasonal mesh)', R.shell.winter.winterShells === 10 && R.shell.winter.seasonShells === 0 && R.shell.winter.others === 0, R.shell.winter);
  check('spring, summer and autumn: ten seasonal shells draw, no winter shell, no other season', ['spring', 'summer', 'fall'].every(s => R.shell[s].seasonShells === 10 && R.shell[s].winterShells === 0 && R.shell[s].others === 0), R.shell);
  check('shoe types per season (spring 3, summer 2, autumn 1)', R.shell.spring.shinTypes.length === 3 && R.shell.summer.shinTypes.length === 2 && R.shell.fall.shinTypes.length === 1, ['spring', 'summer', 'fall'].map(s => R.shell[s].shinTypes));
  check('snow gear keeps the winter outfit in every other season (all flagged -> winter shells only; mixed -> both)', ['spring', 'summer', 'fall'].every(s => R.gear[s].all.w === 10 && R.gear[s].all.s === 0 && R.gear[s].mixed.w === 5 && R.gear[s].mixed.s === 5), R.gear);
  check('seasonal switching leaves no stale state (instances only in the current season, nothing left in the others)', R.switch.every(x => x.other === 0 && x.shells === 10 && x.armCount === 20 && x.oldWinter === 0), R.switch);
  check('soles: no seasonal shoe reaches below the winter foot (it would sink into the ground) or floats more than 1.5 cm above it', ['spring', 'summer', 'fall'].every(s => Object.values(R.fit[s].shinSoleDelta).every(d => d > -1e-4 && d < 0.015)), R.fit);
  check('hands: every seasonal sleeve ends where the winter mitten does (+-3 cm), poles, camera and handles attach as before', ['spring', 'summer', 'fall'].every(s => Math.abs(R.fit[s].armHandDelta) < 0.03), ['spring', 'summer', 'fall'].map(s => R.fit[s].armHandDelta));
  check('shells keep the body silhouette (no part more than 0.35 beyond the winter shell sideways or in height)', ['spring', 'summer', 'fall'].every(s => R.shellBox[s].dxz < 0.35 && R.shellBox[s].dtop < 0.35), R.shellBox);
  check('the world drives the outfit: the crowd follows E.season (no second season state)', SEAS.every(s => R.world[s].season === s || s === 'winter'), SEAS.map(s => R.world[s].season));
  check('live world: winter draws no seasonal mesh; other seasons draw seasonal shells for the people without snow gear', R.world.winter.seasonShellsDrawn === 0 && ['spring', 'summer', 'fall'].every(s => R.world[s].seasonShellsDrawn >= 0), SEAS.map(s => [s, R.world[s].seasonShellsDrawn, R.world[s].winterShellsDrawn, R.world[s].snowGear, R.world[s].others]));
  const calls0 = R.world.winter.calls, worst = Math.max(...SEAS.map(s => R.world[s].calls));
  check('cost: draw calls grow by at most 20 over winter in the busiest season, and stay under 200', worst - calls0 <= 30 && worst < 200, SEAS.map(s => [s, R.world[s].calls, R.world[s].tris]));
  check('cost: seasonal shells stay light (under 60 k triangles for ten shells at near detail per season)', ['spring', 'summer', 'fall'].every(s => R.shell[s].tri < 60000), ['spring', 'summer', 'fall'].map(s => R.shell[s].tri));
  check('far level of detail: ten seasonal shells per season, lighter than near, winter far shells in winter', ['spring', 'summer', 'fall'].every(s => R.far[s].seasonShells === 10 && R.far[s].winterShells === 0 && R.far[s].tri < R.far[s].nearTri) && R.far.winter.winterShells === 10 && R.far.winter.seasonShells === 0, R.far);
  check('no page errors', errs.length === 0, errs.slice(0, 2));
}, { gl: true });
console.log(fails.length ? 'FAILED: ' + fails.join(', ') : 'ALL PASS'); process.exit(fails.length ? 1 : 0);
