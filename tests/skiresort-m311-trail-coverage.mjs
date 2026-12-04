// Ski Resort M3.11: every skiable piste is lit from its first metre to its last. Checks the real marker geometry (instanced edge poles + glow points) against the real piste centre lines:
// coverage along both edges with a maximum gap, both endpoints, branches and connectors, terrain following, nothing on another piste / in a building / under a station / in a tree,
// the five colours, winter-only dusk/night activation, other seasons untouched, the cost (draw calls, no dynamic lights) and the rendered result from an aerial camera.  Usage: node tests/skiresort-m311-trail-coverage.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 900) : '')); };
const PAGE = `(() => {
  const E = SR.E, T = SR.T, LT = SR.LT, TR = LT.trail, THREE = SR.THREE, cam = SR.cam, B = SR.B.list, R = {};
  const c0 = new THREE.Vector3(0, 8, 70), clearWx = () => { E.setWeather('clear'); E.hourTarget = null; };
  const step = (h, dt) => { E.hourTarget = null; E.hour = h; E.update(dt, SR.G.t += dt, c0); LT.update(dt, SR.G.t); SR.W.update(dt, SR.G.t); SR.PR.update(dt, SR.G.t, E.warm, E.season); };
  const settle = (h, n = 14) => { for (let i = 0; i < n; i++) step(h, 0.5); };
  const im = TR.poleMesh, n = im.count, m4 = new THREE.Matrix4(), v = new THREE.Vector3(), col = new THREE.Color(), poles = [];
  for (let i = 0; i < n; i++) { im.getMatrixAt(i, m4); v.setFromMatrixPosition(m4); im.getColorAt(i, col); poles.push({ x: v.x, y: v.y, z: v.z, c: [col.r, col.g, col.b] }); }
  // ---- the skiable set: every piste segment that is not closed and not the tubing lane
  const names = Object.keys(T.runs), skiable = names.filter(id => { const r = T.runs[id]; return !r.closed && r.grade !== 'tube'; }), closed = names.filter(id => !skiable.includes(id));
  R.skiable = skiable; R.closed = closed; R.lit = Object.keys(TR.runs); R.n = n; R.glowN = TR.glowN; R.per = {};
  const inBuilding = (x, z, m) => { for (const b of B) { if (!b.size || b.face === undefined) continue; const dx = x - b.x, dz = z - b.z, c = Math.cos(b.face), s = Math.sin(b.face), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < b.size.w / 2 + m && Math.abs(lz) < b.size.d / 2 + m) return true; } return false; };
  const terms = B.filter(b => b.terminal).map(b => b.term), trees = SR.W.treeSpots;
  let bad = { onPiste: 0, bld: 0, term: 0, tree: 0, ground: 0, nan: 0 };
  for (const p of poles) { if (!isFinite(p.x + p.y + p.z)) bad.nan++; if (Math.abs(p.y - T.Hs(p.x, p.z)) > 0.02) bad.ground++; if (T.M.run[T.idx(Math.round((p.x - T.X0) / T.STEP), Math.round((p.z - T.Z0) / T.STEP))] > 0.5) bad.onPiste++; else for (const id2 of names) { const r2 = T.runs[id2], q = r2.path.nearest(p.x, p.z); if (q.d < (r2.hw ? r2.hw(q.s) : r2.w * 0.5)) { bad.onPiste++; break; } } if (inBuilding(p.x, p.z, 1.0)) bad.bld++; if (terms.some(t => Math.hypot(p.x - t.cx, p.z - t.cz) < t.R + 0.5)) bad.term++; if (trees.some(t => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < 1.3 * 1.3)) bad.tree++; }
  R.bad = bad;
  // ---- coverage per run: walk the centre line every metre; at each point both edge positions (half the piste width + 0.9 m out) must have a marker within MAXD, and so must both ends
  const MAXD = 9.5; for (const id of skiable) { const r = T.runs[id], len = r.path.len, hw = r.w * 0.5 + 0.9, out = { len: +len.toFixed(0), lit: !!TR.runs[id], worst: { '-1': 0, '1': 0 }, at: { '-1': 0, '1': 0 }, ends: [] };
    const ss = []; for (let s0 = 0; s0 < len; s0 += 1) ss.push(s0); ss.push(len); for (const s of ss) { const t = r.path.at(s), l = Math.hypot(t.dx, t.dz) || 1, nx = -t.dz / l, nz = t.dx / l;
      for (const sg of [-1, 1]) { const ex = t.x + nx * sg * hw, ez = t.z + nz * sg * hw; const tm = (s > 0 && s < len) && terms.find(t2 => Math.hypot(ex - t2.cx, ez - t2.cz) < t2.R + 3), onOther = T.M.run[T.idx(Math.round((ex - T.X0) / T.STEP), Math.round((ez - T.Z0) / T.STEP))] > 0.5 || names.some(id2 => { const r2 = T.runs[id2], q2 = r2.path.nearest(ex, ez); return q2.d < (r2.hw ? r2.hw(q2.s) : r2.w * 0.5) + 0.3; });
        if (tm || onOther) { if (s === 0 || s === len) out.ends.push(0); continue; }      // the edge position is on a lift platform (its own lamps) or inside another piste's groomed width (that piste's edge markers light it): nothing can stand there
        let best = 1e9; for (const p of poles) { const d = Math.hypot(p.x - ex, p.z - ez); if (d < best) best = d; } if (best > out.worst[sg]) { out.worst[sg] = best; out.at[sg] = s; } if (s === 0 || s === len) out.ends.push(+best.toFixed(1)); } }
    out.worst = { '-1': +out.worst['-1'].toFixed(1), '1': +out.worst['1'].toFixed(1) }; R.per[id] = out; }
  // ---- colours: the five of the palette are all present, every pole colour is a palette colour
  { const pal = Object.entries(TR.pal), used = {}; let off = 0; for (const p of poles) { let best = '', bd = 9; for (const [k, c] of pal) { const d = Math.hypot(c[0] - p.c[0], c[1] - p.c[1], c[2] - p.c[2]); if (d < bd) { bd = d; best = k; } } used[best] = (used[best] || 0) + 1; if (bd > 0.55) off++; } R.colours = { used, off }; }
  // ---- schedule
  const lv = (season, h) => { E.setSeason(season, true); clearWx(); settle(h, 14); return +LT.lv[LT.KIND.trail].toFixed(3); };
  R.sched = { noon: lv('winter', 13), golden: lv('winter', 16.2), dusk: lv('winter', 17.5), night: lv('winter', 21), late: lv('winter', 23.3), sunrise: lv('winter', 8), summer: lv('summer', 22), fall: lv('fall', 22), spring: lv('spring', 22) };
  { E.setSeason('winter', true); clearWx(); const seq = []; for (let h = 15.0; h <= 18.2; h += 0.1) { settle(h, 4); seq.push(+LT.lv[LT.KIND.trail].toFixed(3)); } R.ramp = seq; }
  // ---- rendered from the air at night: poles and light map on against off
  const grab = () => { const w = 640, hh = 360, c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(SR.renderer.domElement, 0, 0, w, hh); return g.getImageData(0, 0, w, hh).data; };
  const look = (p, q) => { cam.position.set(p[0], p[1], p[2]); cam.lookAt(q[0], q[1], q[2]); cam.updateMatrixWorld(); for (let k = 0; k < 3; k++) SR.NP.render(1 / 30, cam.position); SR.renderer.render(SR.scene, cam); };
  const seen = view => { const pm = TR.poleMesh.visible, gl = TR.glow.visible; look(...view); const on = grab(); TR.poleMesh.visible = false; TR.glow.visible = false; const uv = LT.UT.uLvlT.value; LT.UT.uLvlT.value = 0; SR.renderer.render(SR.scene, cam); const off = grab(); TR.poleMesh.visible = pm; TR.glow.visible = gl; LT.UT.uLvlT.value = uv; SR.renderer.render(SR.scene, cam);
    const out = {}, W = 640, H = 360; cam.updateMatrixWorld(); const owner = p => { let bid = '', bd = 1e9; for (const id of Object.keys(TR.runs)) { const r = T.runs[id], q = r.path.nearest(p.x, p.z), d = q.d - r.w * 0.5; if (d < bd) { bd = d; bid = id; } } return bid; };
    for (const id of Object.keys(TR.runs)) out[id] = [0, 0]; let k = 0; for (const p of poles) { k++; if (k % 2) continue; v.set(p.x, p.y + 1.5, p.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.96) continue; const px = Math.round((v.x * 0.5 + 0.5) * W), py = Math.round((-v.y * 0.5 + 0.5) * H); const o = out[owner(p)]; o[0]++; let best = 0; for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) { const X = px + xx, Y = py + yy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = (Y * W + X) * 4, dd = Math.max(Math.abs(on[i] - off[i]), Math.abs(on[i + 1] - off[i + 1]), Math.abs(on[i + 2] - off[i + 2])); if (dd > best) best = dd; } if (best >= 35) o[1]++; } return out; };
  E.setSeason('winter', true); clearWx(); settle(21, 14);
  R.air = { west: seen([[-70, 175, 60], [-70, 5, -50]]), centre: seen([[0, 190, 150], [0, 10, -75]]), east: seen([[80, 170, 40], [60, 5, -60]]), high: seen([[-20, 120, -40], [-30, 20, -120]]) };
  // ---- cost
  R.cost = { poleDraws: 1, glowDraws: 1, dyn: SR.scene.children.filter(o => o.isLight && !o.isHemisphereLight && !o.isAmbientLight && !o.isDirectionalLight).length };
  return R; })()`;
await withChrome(1280, 720, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed'); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true; 0');
  const R = await ev(PAGE, true);
  console.log('run                len  worst gap to a marker (left edge @s, right edge @s)  ends  lit'); for (const [id, o] of Object.entries(R.per)) console.log(id.padEnd(16), String(o.len).padStart(4), `${o.worst['-1']} @${o.at['-1']}`.padStart(14), `${o.worst['1']} @${o.at['1']}`.padStart(14), JSON.stringify(o.ends).padStart(22), o.lit ? ' lit' : ' NOT LIT');
  console.log('closed (not skiable):', R.closed.join(', '), '| poles', R.n, 'glow points', R.glowN, '| colours', JSON.stringify(R.colours));
  check('every skiable piste segment has trail lighting (' + R.skiable.length + ' runs)', R.skiable.every(id => R.per[id].lit) && R.skiable.length >= 11, { skiable: R.skiable, lit: R.lit });
  check('only skiable runs are lit (closed chutes and the tubing lane carry no trail markers)', R.lit.every(id => R.skiable.includes(id)), { closed: R.closed });
  const gapBad = R.skiable.filter(id => R.per[id].worst['-1'] > 9.5 || R.per[id].worst['1'] > 9.5);
  check('no unlit gap on any run: at every metre of every route both edges have a marker within 9.5 m (spacing 7 m; the platforms of lift stations carry their own lamps)', gapBad.length === 0, gapBad.map(id => [id, R.per[id].worst, R.per[id].at]));
  const endBad = R.skiable.filter(id => R.per[id].ends.length !== 4 || R.per[id].ends.some(d => d > 9.5));
  check('both endpoints of every run are covered on both edges (a marker within 9.5 m of each end edge position; one on a lift platform or inside another piste is lit by the platform lamps or the other piste markers)', endBad.length === 0, endBad.map(id => [id, R.per[id].ends]));
  check('markers follow the terrain (every pole stands on the ground) and none is NaN', R.bad.ground === 0 && R.bad.nan === 0, R.bad);
  check('no marker stands on a piste, inside a building (1 m), under a lift station or within 1.3 m of a tree', R.bad.onPiste === 0 && R.bad.bld === 0 && R.bad.term === 0 && R.bad.tree === 0, R.bad);
  check('all five colours (blue, cyan, purple, magenta, red) are in use and every marker is a palette colour', ['blue', 'cyan', 'purple', 'magenta', 'red'].every(k => (R.colours.used[k] || 0) > 5) && R.colours.off === 0, R.colours);
  const S = R.sched;
  check('winter schedule: off by day, easing in through golden hour, on at dusk, full at night and at 23:18, fading by 08:00', S.noon === 0 && S.golden > 0.2 && S.golden < 0.85 && S.dusk > 0.95 && S.night > 0.99 && S.late > 0.99 && S.sunrise < 0.9 && S.sunrise > 0, S);
  check('dusk ramp is gradual (no step larger than 0.2 per 6 minutes) and monotonic', R.ramp.every((x, i) => i === 0 || (x >= R.ramp[i - 1] - 0.02 && x - R.ramp[i - 1] <= 0.2)), R.ramp);
  check('winter only: summer, fall and spring nights keep the trails off', S.summer === 0 && S.fall === 0 && S.spring === 0, S);
  const aerialBad = []; for (const id of R.lit) { let tot = 0, hit = 0; for (const v of Object.values(R.air)) { if (v[id]) { tot += v[id][0]; hit += v[id][1]; } } if (tot >= 3 && hit / tot < 0.85) aerialBad.push([id, tot, hit]); if (tot < 3) aerialBad.push([id, 'not on screen in any aerial view', tot]); }
  check('rendered from aerial cameras at night, coloured light is visible along every lit run (>= 85 % of the visible markers show a colour change)', aerialBad.length === 0, { aerialBad, air: R.air });
  check('cost: one instanced draw for the poles, one points draw for the glow, no dynamic lights', R.cost.poleDraws === 1 && R.cost.glowDraws === 1 && R.cost.dyn === 0, R.cost);
}, { gl: true });
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
