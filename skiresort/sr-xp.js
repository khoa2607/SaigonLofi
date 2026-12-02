// Ski Resort: the experience framework. An experience takes over the camera (and, for the active ones, the NPC's body) and hands everything back on exit:
// the observer camera returns to exactly where it was, the NPC resumes its own plan, and the simulation never paused.
//   pov      passive first person through an NPC's eyes, whatever they are doing
//   ski/board/tube   active: terrain-aware physics (gravity along the slope, edge grip, braking, tucking, trees/rocks/buildings, water, snow check, edge of the map)
//   walk     active first-person walking on the terrain (collision with trees/rocks/buildings, water, slopes)
//   gondola  a real cabin ride along the actual cable (base -> mid -> summit and back), look around freely
//   cafe     sit at a window table inside a cafe, mountain view through the glass, cafe ambience
import * as THREE from 'three';
import { clamp, lerp, smooth, TAU, angDiff } from './sr-util.js';
import { LAYOUT, WATER_Y } from './sr-terrain.js';

export function buildXP(C) {
  const { OC, cam, T, NP, LI, E, W, B, scene, ui } = C, Hs = T.Hs, L = LAYOUT;
  const X = { cur: null, snap: null, saved: null, toast: null, input: {}, shake: 0 };
  // ---- collision grid: trees, rocks, buildings, lift towers
  const CELL = 12, grid = new Map(), key = (i, j) => i * 4096 + j;
  const addB = (x, z, r) => { const i = Math.floor((x - T.X0) / CELL), j = Math.floor((z - T.Z0) / CELL), k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push([x, z, r]); };
  for (const b of W.blockers) addB(b.x, b.z, b.r); for (const b of B.list) { const r = Math.max(b.size.w, b.size.d) * 0.5; if (b.seats || b.role === 'station') continue; addB(b.x, b.z, r * 0.8); if (r > 7) { const c = Math.cos(b.face), s = Math.sin(b.face); for (const k of [-0.4, 0.4]) addB(b.x + c * b.size.w * k, b.z - s * b.size.w * k, r * 0.55); } }
  for (const Lf of Object.values(LI.lifts)) for (const p of Lf.pts) if (p.tower) addB(Lf.A[0] + Lf.ux * p.s, Lf.A[1] + Lf.uz * p.s, 1.2);
  X.collide = (x, z, rad, out) => { const i = Math.floor((x - T.X0) / CELL), j = Math.floor((z - T.Z0) / CELL); let hit = false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const arr = grid.get(key(i + a, j + b)); if (!arr) continue; for (const o of arr) { const dx = x - o[0], dz = z - o[1], r = o[2] + rad, d2 = dx * dx + dz * dz; if (d2 < r * r) { const d = Math.sqrt(d2) || 0.01; out.x = o[0] + dx / d * r; out.z = o[1] + dz / d * r; out.nx = dx / d; out.nz = dz / d; hit = true; } } } return hit; };
  const snowHere = (x, z) => E.season === 'winter' || Hs(x, z) > snowLineNow();
  const snowLineNow = () => E.snowLine !== undefined ? E.snowLine : (C.getCtx().snowLine);
  const eyeH = ag => ag.scale * (ag.pose === 'sit' ? 1.12 : ag.pose === 'tube' ? 0.95 : ag.pose === 'ski' ? 1.36 : ag.pose === 'board' ? 1.38 : ag.pose === 'bike' ? 1.35 : 1.62);
  // ---- the camera takes the pose given by experience state
  const e1 = new THREE.Euler(0, 0, 0, 'YXZ'), v1 = new THREE.Vector3();
  const setCam = (x, y, z, yaw, pitch, roll) => { cam.position.set(x, y, z); e1.set(pitch, yaw + Math.PI, roll || 0, 'YXZ'); cam.quaternion.setFromEuler(e1); };
  // ---- viewmodel (own skis / board / pole tips seen at the bottom of the view)
  const vm = new THREE.Group(); const vmMat = new THREE.MeshLambertMaterial({ color: 0x2f3a46, flatShading: true }), vmAcc = new THREE.MeshLambertMaterial({ color: 0xd2483a, flatShading: true });
  const ski = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 1.7), vmMat); m.position.set(x, -0.9, -0.9); m.rotation.x = 0.06; vm.add(m); const t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.3), vmAcc); t.position.set(x, -0.9 + 0.05, -1.65); t.rotation.x = 0.35; vm.add(t); };
  ski(-0.2); ski(0.2); const board = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 1.6), vmMat); board.position.set(0, -0.92, -0.85); vm.add(board); const bt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.22), vmAcc); bt.position.set(0, -0.9, -1.62); bt.rotation.x = 0.3; vm.add(bt);
  const tubeVm = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.26, 6, 12).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe8b23a, flatShading: true })); tubeVm.position.set(0, -0.95, -0.35); vm.add(tubeVm);
  const poles = []; for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 4), vmMat); p.position.set(s * 0.42, -0.45, -0.7); p.rotation.x = 0.7; vm.add(p); poles.push(p); }
  vm.visible = false; scene.add(cam); cam.add(vm);
  const showVM = k => { vm.visible = !!k; vm.children.forEach(c => c.visible = false); const on = k === 'ski' ? [0, 1, 2, 3] : k === 'board' ? [4, 5] : k === 'tube' ? [6] : []; on.forEach(i => vm.children[i].visible = true); if (k === 'ski' || k === 'board') poles.forEach(p => p.visible = true); };
  // ---- toast / hud helpers
  const toast = (txt, ms = 1800) => { if (ui.toast) ui.toast(txt, ms); };
  const hud = (title, stats, help) => ui.xpHud && ui.xpHud(title, stats, help);
  // ---- enter / leave
  X.begin = (ag, mode, o = {}) => {
    if (X.cur) X.end(true); const M = MODES[mode]; if (!M) return false;
    X.snap = OC.snapshot(); X.agent = ag; X.look = { yaw: 0, pitch: 0 }; X.fov0 = cam.fov; X.near0 = cam.near;
    const r = M.enter(ag, o); if (r === false) { X.snap = null; return false; }
    X.cur = M; X.id = mode; cam.near = 0.25; cam.updateProjectionMatrix(); OC.override = { update: (dt) => X.update(dt), look: (dx, dy) => { if (X.cur.look) X.cur.look(dx, dy); else { X.look.yaw -= dx * 0.0042; X.look.pitch = clamp(X.look.pitch + dy * 0.0036, -1.2, 1.2); X.lastLook = performance.now(); } }, wheel: () => { } };
    document.body.classList.add('xp'); ui.xpShow && ui.xpShow(true); return true;
  };
  X.end = (silent) => {
    if (!X.cur) return; const M = X.cur, ag = X.agent; X.cur = null; try { M.exit(ag); } catch (e) { }
    OC.override = null; cam.fov = X.fov0; cam.near = X.near0 || 1.5; cam.updateProjectionMatrix(); cam.rotation.set(0, 0, 0); showVM(null); if (ag) { ag.povHide = false; if (M.ctrl) { NP.replanFrom(ag); } ag.ctrl = false; }
    if (X.snap && !silent) OC.restore(X.snap, 1.2); X.snap = null; X.id = null; document.body.classList.remove('xp'); ui.xpShow && ui.xpShow(false); if (ui.xpEnd) ui.xpEnd(ag);
  };
  X.update = (dt) => { if (!X.cur) return; X.cur.update(X.agent, dt); if (X.shake > 0) { X.shake = Math.max(0, X.shake - dt * 2.5); cam.position.x += (Math.random() - 0.5) * X.shake * 0.35; cam.position.y += (Math.random() - 0.5) * X.shake * 0.35; } E.viewDist = 40; E.center.copy(cam.position); };
  // ---- availability for the NPC card
  X.available = (ag) => {
    const out = [], c = C.getCtx(); out.push({ id: 'pov', key: 'sr.xp.pov' });
    const gear = ag.gear; if (gear === 'ski') out.push({ id: 'ski', key: 'sr.xp.ski' }); else if (gear === 'board') out.push({ id: 'board', key: 'sr.xp.board' }); else if (gear === 'tube') out.push({ id: 'tube', key: 'sr.xp.tube' });
    out.push({ id: 'walk', key: 'sr.xp.walk' }); out.push({ id: 'gondola', key: 'sr.xp.gondola' }); if (ag.mode === 'sit' && ag.seatB || ag.label === 'guest') out.push({ id: 'cafe', key: 'sr.xp.cafe' }); else out.push({ id: 'cafe', key: 'sr.xp.cafe' });
    return out;
  };
  // ---- shared physics for ski / board / tube
  function runOf(ag) { const st = ag.step; if (st && st.run) return T.runs[st.run]; for (const s of ag.steps) if (s.run) return T.runs[s.run]; const names = ag.gear === 'tube' ? ['tube'] : (E.season === 'winter' ? ['meadow', 'pine', 'park'] : ['shoulder']); return T.runs[names[ag.id % names.length]]; }
  const SL = { x: 0, z: 0, vx: 0, vz: 0, h: 0, y: 0, vy: 0, air: false, dist: 0, run: null, falls: 0, safe: { x: 0, z: 0, h: 0 }, st: 0 };
  const hit = { x: 0, z: 0, nx: 0, nz: 0 };
  function slideStart(ag, kind) {
    const wasRun = (ag.mode === 'ski' || ag.mode === 'fall' || ag.mode === 'tube') && ag.step && ag.step.run; const r = runOf(ag); SL.run = r;
    NP.releaseFromLift(ag); ag.ctrl = true; ag.hid = false; ag.steps = []; ag.step = null; ag.gear = kind; ag.mode = 'ctrl'; ag.vel = 0;
    const near = r.path.nearest(ag.x, ag.z); let s = wasRun && near.d < r.w ? near.s : 14; /* a fresh start begins below the station pad, on the slope */ const q = r.path.at(clamp(s, 2, r.path.len - 20)), l = Math.hypot(q.dx, q.dz) || 1;
    SL.x = q.x; SL.z = q.z; SL.h = Math.atan2(q.dx / l, q.dz / l); SL.vx = Math.sin(SL.h) * 3; SL.vz = Math.cos(SL.h) * 3; SL.y = Hs(SL.x, SL.z); SL.vy = 0; SL.air = false; SL.dist = 0; SL.falls = 0; SL.safe = { x: SL.x, z: SL.z, h: SL.h }; SL.kind = kind; SL.t = 0; SL.max = 0; SL.st = 0; SL.lastGV = 0;
    ag.x = SL.x; ag.z = SL.z; ag.y = SL.y; ag.yaw = SL.h; ag.pose = kind === 'ski' ? 'ski' : kind === 'board' ? 'board' : 'tube'; ag.povHide = true; ag.spd = 0; ag.sdir = 1; showVM(kind);
    X.look.yaw = 0; X.look.pitch = -0.08; cam.fov = 64;
  }
  const K = code => !!OC.keys[code];
  function slideUpdate(ag, dt) {
    const kind = SL.kind, tube = kind === 'tube'; dt = Math.min(dt, 0.05); SL.t += dt;
    const steer = (K('KeyA') || K('ArrowLeft') ? 1 : 0) - (K('KeyD') || K('ArrowRight') ? 1 : 0), brake = K('KeyS') || K('ArrowDown'), tuck = K('KeyW') || K('ArrowUp');
    const sp = Math.hypot(SL.vx, SL.vz), snow = snowHere(SL.x, SL.z), g = 9.81;
    // gravity along the horizontal gradient
    const e = 1.2, gx = (Hs(SL.x + e, SL.z) - Hs(SL.x - e, SL.z)) / (2 * e), gz = (Hs(SL.x, SL.z + e) - Hs(SL.x, SL.z - e)) / (2 * e), gl = Math.hypot(gx, gz), cosT = 1 / Math.sqrt(1 + gl * gl);
    if (!SL.air) { SL.vx -= g * gx * cosT * dt; SL.vz -= g * gz * cosT * dt; }
    // steering rotates the heading; the edges grip the sideways motion
    const hx = Math.sin(SL.h), hz = Math.cos(SL.h);
    if (!SL.air) { const rate = (tube ? 0.9 : 1.55) / (1 + sp * 0.045); SL.h += steer * rate * dt * (sp > 0.5 ? 1 : sp * 2); const fx = Math.sin(SL.h), fz = Math.cos(SL.h); const fwd = SL.vx * fx + SL.vz * fz, lat = SL.vx * -fz + SL.vz * fx; const grip = tube ? 0.7 : brake ? 1.8 : 5.0 + Math.abs(steer) * 1.0; const lat2 = lat * Math.exp(-grip * dt); let f2 = fwd;
      const mu = (snow ? (tube ? 0.028 : 0.045) : 0.5) + (brake ? (tube ? 0.15 : 0.22) : 0) + Math.abs(steer) * 0.012; f2 -= Math.sign(f2) * Math.min(Math.abs(f2), g * mu * dt); f2 -= f2 * Math.abs(f2) * (tuck ? 0.0013 : 0.0028) * dt; if (tube) { f2 += steer * 0; } SL.vx = fx * f2 + -fz * lat2; SL.vz = fz * f2 + fx * lat2; if (tube && steer) { SL.vx += -fz * -steer * 2.2 * dt; SL.vz += fx * -steer * 2.2 * dt; } }
    const cap = tube ? 16 : 36; const sp2 = Math.hypot(SL.vx, SL.vz); if (sp2 > cap) { SL.vx *= cap / sp2; SL.vz *= cap / sp2; }
    let nx = SL.x + SL.vx * dt, nz = SL.z + SL.vz * dt;
    // world limits, obstacles
    nx = clamp(nx, T.X0 + 8, T.X1 - 8); nz = clamp(nz, T.Z0 + 8, T.Z1 - 8);
    if (X.collide(nx, nz, 0.6, hit)) { const vn = SL.vx * hit.nx + SL.vz * hit.nz, spd = Math.hypot(SL.vx, SL.vz); nx = hit.x; nz = hit.z; if (spd > 4) { SL.falls++; X.shake = Math.min(1, spd / 12); toast(LANG.cur === 'en' ? 'Crash!' : 'Va chạm!'); } SL.vx = (SL.vx - 1.6 * vn * hit.nx) * 0.25; SL.vz = (SL.vz - 1.6 * vn * hit.nz) * 0.25; }
    const gy = T.park ? T.park.groundY(nx, nz) : Hs(nx, nz);          // snow, or the top of a park feature (kicker, roller, box, rail)
    if (gy < WATER_Y + 0.25 && !W.frozen) { toast(LANG.cur === 'en' ? 'Splash! Back to dry land.' : 'Ùm! Quay lại bờ.'); nx = SL.safe.x; nz = SL.safe.z; SL.h = SL.safe.h; SL.vx = SL.vz = 0; X.shake = 0.6; }
    SL.dist += Math.hypot(nx - SL.x, nz - SL.z); SL.x = nx; SL.z = nz;
    // vertical: follow the ground, take off when it falls away fast, hop on Space
    const groundV = (gy - SL.y) / Math.max(dt, 1e-3);
    if (SL.air) { SL.vy -= g * dt; SL.y += SL.vy * dt; if (SL.y <= gy) { if (SL.vy < -6) { X.shake = Math.min(1, -SL.vy / 14); } SL.y = gy; SL.air = false; SL.vy = 0; } }
    else { if (K('Space') && sp2 > 2.5 && !tube) { SL.air = true; SL.vy = 4.8; SL.y += 0.05; } else if (SL.y - gy > 0.5 - 1e-3 && SL.lastGV - groundV > 7) { SL.air = true; SL.vy = SL.lastGV * 0.8; SL.y += SL.vy * dt; } else SL.y = gy; }
    SL.lastGV = groundV; if (sp2 > SL.max) SL.max = sp2; if (!SL.air && snow && gl < 0.7 && SL.t - SL.st > 1) { SL.safe = { x: SL.x, z: SL.z, h: SL.h }; SL.st = SL.t; }
    ag.x = SL.x; ag.z = SL.z; ag.y = SL.y; ag.yaw = SL.h; ag.spd = sp2; ag.roll = -steer * 0.22 * clamp(sp2 / 10, 0, 1); ag.phase += sp2 * dt * 0.6; ag.vel = sp2; ag.latPh = 0; ag.spin = tube ? (ag.spin || 0) + steer * dt * 2 + sp2 * dt * 0.02 : 0;
    // camera: head height, free look on top of the heading, speed fov, bank into turns
    const lookDecay = performance.now() - (X.lastLook || 0) > 1500 ? 1 - Math.exp(-dt * 1.5) : 0; X.look.yaw -= X.look.yaw * lookDecay; X.look.pitch += (-0.08 - X.look.pitch) * lookDecay * 0.5;
    const eye = tube ? 0.95 : kind === 'board' ? 1.36 : 1.36, yawc = SL.h + X.look.yaw, bob = Math.sin(SL.t * 11) * 0.012 * clamp(sp2 / 8, 0, 1) * (SL.air ? 0 : 1);
    setCam(SL.x, SL.y + eye + bob, SL.z, yawc, X.look.pitch - (gl > 0.02 ? Math.atan(gl) * 0.25 : 0), ag.roll * 0.8); cam.fov += ((62 + clamp(sp2, 0, 36) * 0.85) - cam.fov) * (1 - Math.exp(-dt * 3)); cam.updateProjectionMatrix();
    const alt = Math.round(SL.y), kmh = Math.round(sp2 * 3.6);
    hud(`${SL.run.name}`, `${kmh} km/h · ${LANG.cur === 'en' ? 'alt' : 'cao độ'} ${alt} m · ${Math.round(SL.dist)} m${SL.falls ? ' · ' + (LANG.cur === 'en' ? 'crashes' : 'va chạm') + ' ' + SL.falls : ''}${snow ? '' : ' · ' + (LANG.cur === 'en' ? 'no snow here' : 'không có tuyết')}`, tube ? t('sr.help.tube') : t('sr.help.ski'));
  }
  // ---- walk
  const WK = { x: 0, z: 0, y: 0, yaw: 0, vy: 0, t: 0 };
  function walkEnter(ag) { NP.releaseFromLift(ag); ag.ctrl = true; ag.hid = false; ag.steps = []; ag.step = null; ag.mode = 'ctrl'; ag.povHide = true; if (ag.pose === 'sit' || ag.pose === 'ski' || ag.pose === 'board' || ag.pose === 'tube' || ag.pose === 'bike' || ag.mode === 'ride') ag.pose = 'walk'; ag.gear = ag.gear === 'bike' ? 'none' : ag.gear; if (ag.seatB) { ag.seatB.used[ag.seat] = null; ag.seatB = null; ag.x = (ag.x + 0); }
    if (E.season !== 'winter' || true) { if (ag.gear === 'ski' || ag.gear === 'board' || ag.gear === 'tube') { /* carried */ } } WK.x = ag.x; WK.z = ag.z; WK.y = Hs(WK.x, WK.z); WK.yaw = ag.yaw; WK.vy = 0; WK.t = 0; X.look.yaw = 0; X.look.pitch = 0; cam.fov = 66; }
  function walkUpdate(ag, dt) {
    dt = Math.min(dt, 0.05); WK.t += dt; const fwd = (K('KeyW') || K('ArrowUp') ? 1 : 0) - (K('KeyS') || K('ArrowDown') ? 1 : 0), str = (K('KeyD') || K('ArrowRight') ? 1 : 0) - (K('KeyA') || K('ArrowLeft') ? 1 : 0), run = K('ShiftLeft') || K('ShiftRight');
    if (K('KeyQ')) X.look.yaw += 1.6 * dt; if (K('KeyE')) X.look.yaw -= 1.6 * dt; const yaw = WK.yaw + X.look.yaw; let mx = 0, mz = 0; const sy = Math.sin(yaw), cy = Math.cos(yaw); mx = sy * fwd + cy * str * -1 * -1; mz = cy * fwd - sy * str * -1 * -1; mx = sy * fwd + cy * str; mz = cy * fwd - sy * str; const l = Math.hypot(mx, mz); const spd = (run ? 4.0 : 1.9) * (l > 0 ? 1 : 0);
    let nx = WK.x, nz = WK.z; if (l > 0) { const n = T.normalAt(WK.x, WK.z), slope = n.y; const k = spd * (0.6 + 0.4 * slope) * dt / l; nx += mx * k; nz += mz * k; }
    nx = clamp(nx, T.X0 + 10, T.X1 - 10); nz = clamp(nz, T.Z0 + 10, T.Z1 - 10); if (X.collide(nx, nz, 0.5, hit)) { nx = hit.x; nz = hit.z; }
    const ny = Hs(nx, nz), n2 = T.normalAt(nx, nz); if ((ny < WATER_Y + 0.15 && !W.frozen) || n2.y < 0.52) { if (ny < WATER_Y + 0.15) toast(LANG.cur === 'en' ? 'The water is too cold!' : 'Nước lạnh quá!'); else if (WK.t % 3 < dt) toast(LANG.cur === 'en' ? 'Too steep to climb' : 'Dốc quá, không leo được'); nx = WK.x; nz = WK.z; }
    WK.x = nx; WK.z = nz; const gy = Hs(nx, nz); WK.y += (gy - WK.y) * (1 - Math.exp(-dt * 14)); ag.x = WK.x; ag.z = WK.z; ag.y = gy; ag.spd = spd; ag.phase += spd * dt * 2.4; ag.yaw = yaw; ag.pose = 'walk';
    const bob = Math.sin(WK.t * (run ? 11 : 7.5)) * 0.035 * (spd > 0 ? 1 : 0);
    setCam(WK.x, WK.y + 1.62 + bob, WK.z, yaw, X.look.pitch); cam.fov += (66 + (run ? 4 : 0) - cam.fov) * (1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix(); WK.yaw += 0;
    const inSnow = snowHere(WK.x, WK.z); hud(LANG.cur === 'en' ? 'Walking' : 'Đi bộ', `${LANG.cur === 'en' ? 'alt' : 'cao độ'} ${Math.round(WK.y)} m${inSnow ? '' : ''}`, t('sr.help.walk'));
  }
  // ---- passive POV
  const PV = { yaw: 0, pitch: 0 };
  function povUpdate(ag, dt) {
    dt = Math.min(dt, 0.05); if (ag.hid && ag.mode !== 'ride') { hud(t('sr.xp.pov'), actTxt(ag), t('sr.help.pov')); return; }
    const lookDecay = performance.now() - (X.lastLook || 0) > 2000 ? 1 - Math.exp(-dt * 1.2) : 0; X.look.yaw -= X.look.yaw * lookDecay; X.look.pitch -= X.look.pitch * lookDecay;
    PV.yaw += angDiff(PV.yaw, ag.yaw) * (1 - Math.exp(-dt * (ag.mode === 'ski' || ag.mode === 'bike' ? 5 : 3.5))); const eh = ag.mode === 'ride' && ag.ride ? (ag.ride.lift.type === 'gondola' ? 1.7 : 1.15) : eyeH(ag); const sink = ag.mode === 'ride' && ag.ride && ag.ride.lift.type === 'gondola' ? 0.5 : 0;
    const bob = (ag.mode === 'walk' ? Math.sin(ag.phase * 2) * 0.035 : 0);
    setCam(ag.x, ag.y + eh + sink + bob, ag.z, PV.yaw + X.look.yaw, X.look.pitch - 0.04, (ag.roll || 0) * 0.7); cam.fov += ((60 + clamp(ag.spd || 0, 0, 20) * 1.1) - cam.fov) * (1 - Math.exp(-dt * 3)); cam.updateProjectionMatrix();
    hud(`${t('sr.xp.pov')} · ${ag.name}`, actTxt(ag) + (ag.dst ? ' → ' + ag.dst : ''), t('sr.help.pov'));
  }
  const actTxt = ag => C.actText(ag.actKey);
  // ---- gondola
  const GR = { lift: null, c: null, ag: null, phase: 'up', arrived: false, wait: 0, y: 0, x: 0, z: 0 };
  const fake = () => ({ id: -1, fake: true, hid: true, pose: 'stand', step: null, kid: null, mode: 'ride', ride: null, x: 0, y: 0, z: 0, actKey: 'gondola', scale: 1, povHide: true, ctrl: true, steps: [] });
  function gondolaEnter(ag, o) {
    const gA = LI.lifts.gA; GR.fake = fake(); GR.lift = gA; GR.dir = 'up'; GR.stage = 'wait'; GR.t = 0; GR.arrived = false; X.look.yaw = 0; X.look.pitch = 0; cam.fov = 70;
    { const an = NP.helpers.stations.gA.bottomQ; GR.pos = { x: an.x, y: Hs(an.x, an.z) + 1.7, z: an.z }; } GR.yaw = Math.atan2(gA.ux, gA.uz); ui.toast && ui.toast(t('sr.gond.wait'), 2500);
    return true;
  }
  function gondolaUpdate(ag, dt) {
    dt = Math.min(dt, 0.05); const f = GR.fake, Lf = GR.lift; GR.t += dt;
    const lookDecay = performance.now() - (X.lastLook || 0) > 4000 ? 1 - Math.exp(-dt * 0.6) : 0; X.look.yaw -= X.look.yaw * lookDecay * 0.5; X.look.pitch -= X.look.pitch * lookDecay;
    if (GR.stage === 'wait') { // join the front of the real queue; the lift manager boards us on the next free seat
      const down = GR.dir === 'down', q = NP.queues[Lf.id][down ? 'top' : 'bottom'], an = NP.helpers.stations[Lf.id][down ? 'topQ' : 'bottomQ'];
      if (!f.ride) { f.x = an.x; f.z = an.z; f.y = Hs(an.x, an.z); if (q[0] !== f) { const i = q.indexOf(f); if (i >= 0) q.splice(i, 1); q.unshift(f); } } else { GR.c = f.ride.c; GR.stage = 'ride'; GR.t = 0; }
      GR.pos.x += (an.x - GR.pos.x) * dt * 1.2; GR.pos.z += (an.z - GR.pos.z) * dt * 1.2; GR.pos.y += (Hs(GR.pos.x, GR.pos.z) + 1.7 - GR.pos.y) * dt * 3; GR.yaw += angDiff(GR.yaw, Math.atan2((down ? Lf.B[0] : Lf.A[0]) - GR.pos.x, (down ? Lf.B[1] : Lf.A[1]) - GR.pos.z)) * (1 - Math.exp(-dt * 1.5));
      setCam(GR.pos.x, GR.pos.y, GR.pos.z, GR.yaw + X.look.yaw, X.look.pitch); hud(t('sr.xp.gondola'), `${Lf.name}`, t('sr.help.gond')); return; }
    if (GR.stage === 'ride') { const c = GR.c; if (!f.ride) { // arrived: the lift manager released us
        GR.c = null; if (GR.dir === 'up' && Lf === LI.lifts.gA) { GR.lift = LI.lifts.gB; GR.stage = 'wait'; GR.t = 0; { const an = NP.helpers.stations.gB.bottomQ; GR.pos = { x: an.x, y: Hs(an.x, an.z) + 1.7, z: an.z }; } toast(t('sr.gond.mid')); return; } if (GR.dir === 'down' && Lf === LI.lifts.gB) { GR.lift = LI.lifts.gA; GR.stage = 'wait'; GR.t = 0; { const an = NP.helpers.stations.gA.topQ; GR.pos = { x: an.x, y: Hs(an.x, an.z) + 1.7, z: an.z }; } toast(t('sr.gond.mid')); return; }
        GR.stage = 'end'; GR.t = 0; { const stn = NP.helpers.stations[Lf.id], an = GR.dir === 'up' ? stn.exit : stn.bottomExit; GR.pos = { x: an.x, y: Hs(an.x, an.z) + 1.7, z: an.z }; GR.yaw = Math.atan2((GR.dir === 'up' ? Lf.B[0] : Lf.A[0]) - an.x, (GR.dir === 'up' ? Lf.B[1] : Lf.A[1]) - an.z) + Math.PI * (GR.dir === 'up' ? 1 : 0); } toast(GR.dir === 'up' ? t('sr.gond.top') : t('sr.gond.base'), 3500); return; }
      const sw = Math.sin(GR.t * 0.9) * 0.012; f.x = c.x; f.y = c.y; f.z = c.z; setCam(c.x, c.y + 1.0, c.z, Math.atan2(c.hx, c.hz) * 0 + GR.yaw + X.look.yaw + (GR.dir === 'down' ? Math.PI : 0) * 0, X.look.pitch - 0.06, sw);
      GR.yaw += angDiff(GR.yaw, Math.atan2(GR.dir === 'up' ? Lf.ux : -Lf.ux, GR.dir === 'up' ? Lf.uz : -Lf.uz)) * (1 - Math.exp(-dt * 0.8));
      const prog = clamp(c.u > Lf.len ? (2 * Lf.len - c.u) / Lf.len : c.u / Lf.len, 0, 1); hud(`${t('sr.xp.gondola')} · ${Lf.name}`, `${LANG.cur === 'en' ? 'alt' : 'cao độ'} ${Math.round(c.y)} m · ${Math.round(prog * 100)}%`, t('sr.help.gond')); return; }
    if (GR.stage === 'end') { if (K('Enter') && GR.t > 0.5) { GR.dir = GR.dir === 'up' ? 'down' : 'up'; GR.lift = GR.dir === 'down' ? LI.lifts.gB : LI.lifts.gA; if (GR.dir === 'up') GR.lift = LI.lifts.gA; GR.stage = 'wait'; GR.t = 0; } setCam(GR.pos.x, GR.pos.y, GR.pos.z, GR.yaw + X.look.yaw, X.look.pitch); hud(t('sr.xp.gondola'), GR.dir === 'up' ? t('sr.gond.top') : t('sr.gond.base'), t('sr.help.gondend')); }
  }
  // ---- cafe
  const CF = { b: null, seat: null, light: null, yaw: 0 };
  function cafeEnter(ag) {
    let b = ag.seatB || null, si = ag.seat; if (!b) { const cs = B.list.filter(x => x.seats); b = cs.reduce((best, x) => !best || Math.hypot(x.x - ag.x, x.z - ag.z) < Math.hypot(best.x - ag.x, best.z - ag.z) ? x : best, null); const used = b.used || (b.used = {}); const free = b.seats.map((s, i) => i).filter(i => !used[i]); if (!free.length) return false; si = free.reduce((a, i) => b.seats[i].z > b.seats[a].z ? i : a, free[0]); }
    NP.releaseFromLift(ag); ag.ctrl = true; ag.steps = []; ag.step = null; ag.mode = 'ctrl'; const s = b.seats[si]; (b.used || (b.used = {}))[si] = ag.id; ag.seatB = b; ag.seat = si; CF.b = b; CF.si = si; ag.x = s.x; ag.z = s.z; ag.y = s.y - 0.15; ag.pose = 'sit'; ag.hid = false; ag.povHide = true; ag.yaw = s.face; CF.yaw = s.face; CF.x = s.x; CF.z = s.z; CF.y = s.y;
    // face the glazed front, toward the view
    const c = Math.cos(b.face), sn = Math.sin(b.face); CF.yaw = b.face; X.look.yaw = 0; X.look.pitch = -0.02; cam.fov = 66; if (!CF.light) { CF.light = new THREE.PointLight(0xffc27a, 0, 26, 1.4); scene.add(CF.light); } CF.light.position.set(b.x - sn * 0, b.y + b.interior.H - 0.7, b.z); CF.light.intensity = 36; CF.light.visible = true; C.onCafe && C.onCafe(true); return true; }
  function cafeUpdate(ag, dt) { const b = CF.b, s = b.seats[CF.si]; dt = Math.min(dt, 0.05); const lookDecay = performance.now() - (X.lastLook || 0) > 6000 ? 1 - Math.exp(-dt * 0.5) : 0; X.look.yaw -= X.look.yaw * lookDecay; X.look.yaw = clamp(X.look.yaw, -2.2, 2.2);
    if (K('KeyQ')) X.look.yaw += 1.2 * dt; if (K('KeyE')) X.look.yaw -= 1.2 * dt; if (K('KeyA') || K('ArrowLeft')) { if (!CF.keyd) { CF.keyd = true; cafeSwap(ag, -1); } } else if (K('KeyD') || K('ArrowRight')) { if (!CF.keyd) { CF.keyd = true; cafeSwap(ag, 1); } } else CF.keyd = false;
    const sn = b.seats[CF.si], bob = Math.sin(performance.now() * 0.0015) * 0.006; CF.light.intensity = 32 + Math.sin(performance.now() * 0.004) * 1.2; setCam(sn.x, sn.y + 0.62 + bob, sn.z, b.face + X.look.yaw, X.look.pitch); cam.fov = 66; cam.updateProjectionMatrix(); ag.x = sn.x; ag.z = sn.z; ag.pose = 'sit'; ag.yaw = sn.face; hud(`${t('sr.xp.cafe')} · ${b.name}`, `${LANG.cur === 'en' ? 'alt' : 'cao độ'} ${Math.round(b.y)} m · ${E.season === 'winter' ? '' : ''}${C.statusText ? C.statusText() : ''}`, t('sr.help.cafe')); }
  function cafeSwap(ag, d) { const b = CF.b; const used = b.used; const n = b.seats.length; for (let k = 1; k <= n; k++) { const i = (CF.si + d * k + n * 4) % n; if (!used[i]) { used[CF.si] = null; used[i] = ag.id; CF.si = i; ag.seat = i; return; } } }
  const MODES = {
    pov: { enter: ag => { PV.yaw = ag.yaw; ag.povHide = true; X.look.pitch = 0; cam.fov = 60; return true; }, update: povUpdate, exit: ag => { ag.povHide = false; } },
    ski: { ctrl: true, enter: ag => slideStart(ag, 'ski'), update: slideUpdate, exit: ag => { showVM(null); ag.povHide = false; } },
    board: { ctrl: true, enter: ag => slideStart(ag, 'board'), update: slideUpdate, exit: ag => { showVM(null); ag.povHide = false; } },
    tube: { ctrl: true, enter: ag => slideStart(ag, 'tube'), update: slideUpdate, exit: ag => { showVM(null); ag.povHide = false; } },
    walk: { ctrl: true, enter: walkEnter, update: walkUpdate, exit: ag => { ag.povHide = false; ag.pose = 'walk'; } },
    gondola: { ctrl: false, enter: gondolaEnter, update: gondolaUpdate, exit: ag => { const f = GR.fake; if (f) NP.releaseFromLift(f); GR.c = null; ag.povHide = false; } },
    cafe: { ctrl: true, enter: cafeEnter, update: cafeUpdate, exit: ag => { if (CF.light) CF.light.visible = false, CF.light.intensity = 0; if (CF.b && CF.b.used) CF.b.used[CF.si] = null; ag.seatB = null; ag.pose = 'stand'; if (CF.b) { ag.x = CF.b.door.x; ag.z = CF.b.door.z; ag.y = Hs(ag.x, ag.z); } C.onCafe && C.onCafe(false); } },
  };
  X.MODES = MODES; X.GR = GR; X.SL = SL; X.hasLight = () => !!(CF.light && CF.light.visible);
  X.exitNow = () => X.end();
  return X;
}
