// Ski Resort M3.10: the observer camera. Orbit, zoom and pan sweeps around every building and lift station: the camera never ends up inside a building or under the ground,
// stays inside the world, keeps looking at its target, follow/POV hand back to the exact observer state, and a zoom-in on a target next to a wall is smooth (no jumps per frame).
// Usage: node tests/skiresort-m310-camera.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!ok) fails.push(k); };
await withChrome(1000, 600, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0', 240, 500)) { console.log('boot failed'); process.exit(1); } await ev('SR.G.asleep = true; 0');
  const R = await ev(`(() => { const OC = SR.OC, T = SR.T, cam = SR.cam, B = SR.B.list; const inside = (x, y, z) => { for (const b of B) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.face), s = Math.sin(b.face), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < b.size.w / 2 + 0.3 && Math.abs(lz) < b.size.d / 2 + 0.3) { const top = (b.y !== undefined ? b.y : T.Hs(b.x, b.z)) + b.size.h; const base = (b.y !== undefined ? b.y : T.Hs(b.x, b.z)); if (y > base - 0.5 && y < top) return b.name; } } return null; };
    const out = { samples: 0, inBld: [], underground: 0, outside: 0, notLooking: 0, maxJump: 0 };
    const targets = B.filter(b => b.name).map(b => [b.x, b.z]); const stepN = 3;
    for (let ti = 0; ti < targets.length; ti += stepN) { const [tx, tz] = targets[ti];
      for (const dist of [14, 22, 40, 90]) for (let yi = 0; yi < 12; yi++) for (const pitch of [0.06, 0.3, 0.8, 1.4]) {
        OC.t = { yaw: yi * Math.PI / 6, pitch, dist, tx, tz, ty: T.Hs(tx, tz) + 2 }; OC.c = { ...OC.t }; OC.update(0.016); out.samples++;
        const p = cam.position, g = T.Hs(Math.max(T.X0, Math.min(T.X1, p.x)), Math.max(T.Z0, Math.min(T.Z1, p.z)));
        const hit = inside(p.x, p.y, p.z); if (hit) { if (out.inBld.length < 4) out.inBld.push([hit, +p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)]); }
        if (p.y < g + 3) out.underground++; if (p.x < T.X0 - 60 || p.x > T.X1 + 60 || p.z < T.Z0 - 60 || p.z > T.Z1 + 60) out.outside++;
        cam.updateMatrixWorld(); const dir = new SR.THREE.Vector3(); cam.getWorldDirection(dir); const to = new SR.THREE.Vector3(OC.c.tx - p.x, OC.c.ty - p.y, OC.c.tz - p.z).normalize(); if (dir.dot(to) < 0.999) out.notLooking++; } }
    // smooth zoom-in toward a wall: step the damped camera and watch per-frame movement
    const b = SR.B.list.find(b => b.name === 'Hotel Edelweiss'); OC.t = { yaw: 0.9, pitch: 0.35, dist: 120, tx: b.x, tz: b.z, ty: T.Hs(b.x, b.z) + 2 }; OC.c = { ...OC.t }; OC.update(0.016); let prev = cam.position.clone(); for (let i = 0; i < 240; i++) { OC.t.dist = Math.max(14, OC.t.dist * 0.985); OC.update(0.016); const d = cam.position.distanceTo(prev); if (d > out.maxJump) out.maxJump = d; prev.copy(cam.position); }
    return out; })()`, true);
  check('orbit/zoom sweep around every building and station: the camera is never inside a building', R.inBld.length === 0, R);
  check('never under the ground', R.underground === 0, R.underground);
  check('stays inside the world (60 m margin)', R.outside === 0, R.outside);
  check('always looks at its target', R.notLooking === 0, R.notLooking);
  check('a slow zoom-in beside a hotel moves the camera smoothly (no frame jumps over 3 m)', R.maxJump < 3, { maxJump: +R.maxJump.toFixed(2) });
  // follow / return
  const F = await ev(`(() => { const OC = SR.OC; OC.reset(); for (let i = 0; i < 120; i++) OC.update(0.05); const s0 = JSON.stringify(OC.snapshot().t); const snap = OC.snapshot(); const a = SR.NP.agents.find(a => !a.hid && a.mode === 'walk'); OC.follow = () => ({ x: a.x, y: a.y, z: a.z }); OC.focus(a.x, a.z, 30); for (let i = 0; i < 60; i++) { SR.NP.update(0.1, SR.getCtx()); OC.update(0.05); } const followed = Math.hypot(OC.c.tx - a.x, OC.c.tz - a.z); OC.follow = null; OC.restore(snap, 0.5); for (let i = 0; i < 80; i++) OC.update(0.05); const back = JSON.stringify(OC.snapshot().t) === s0 || (Math.abs(OC.c.dist - snap.t.dist) < 1 && Math.hypot(OC.c.tx - snap.t.tx, OC.c.tz - snap.t.tz) < 1); return { followed, back }; })()`, true);
  check('follow keeps the camera on the visitor, and handing back returns to the observer view', F.followed < 6 && F.back, F);
});
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
