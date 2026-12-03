// Ski Resort: seasonal and night-time events: window and lamp glow, campfire embers, the New Year fireworks over the village (winter nights around midnight),
// and short notices when something starts. Everything here is render/atmosphere; the people react through their own plans.
import * as THREE from 'three';
import { clamp, lerp, smooth, mulberry32, TAU } from './sr-util.js';

const glowVS = `uniform float scale, size; varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; vD = -mv.z; gl_PointSize = clamp(size * scale / max(1.0, -mv.z), 1.0, 64.0); }`;
const glowFS = `uniform vec3 color; uniform float opacity; varying float vD; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); if(d > .5) discard; float a = pow(1.0 - d*2.0, 1.6) * opacity * (1.0 - smoothstep(180.0, 520.0, vD)); gl_FragColor = vec4(color, a); }`;
export function buildEvents(C) {
  const { scene, E, PR, B, T, tick, SA, getCtx } = C, EV = { fw: [], emb: null, state: {}, rnd: mulberry32(2026) }, rnd = EV.rnd, grp = new THREE.Group(); scene.add(grp);
  // (the glow sprites at windows, lamps, floodlights and stations are in sr-lights.js since M3.4)
  // ---- campfire embers
  const NE = 60, ep = new Float32Array(NE * 3), es = []; for (let i = 0; i < NE; i++) es.push({ t: rnd() * 2, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const eu = { scale: { value: 700 }, size: { value: 1.2 }, color: { value: new THREE.Color(0xff9a3a) }, opacity: { value: 0 } }; const embers = new THREE.Points(eg, new THREE.ShaderMaterial({ vertexShader: glowVS, fragmentShader: glowFS, uniforms: eu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); embers.frustumCulled = false; grp.add(embers);
  // ---- fireworks: a pool of bursts of additive sparks
  const NB = 6, NS = 90, FW = [];
  for (let b = 0; b < NB; b++) { const pos = new Float32Array(NS * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); const u = { scale: { value: 700 }, size: { value: 2.6 }, color: { value: new THREE.Color(0xffffff) }, opacity: { value: 0 } }; const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: glowVS, fragmentShader: glowFS, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.visible = false; grp.add(m);
    FW.push({ m, u, pos, g, t: -1, life: 0, sp: Array.from({ length: NS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })), state: 'idle', rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, tz: 0, delay: 0 }); }
  const COLS = [0xff5a4a, 0xffd25a, 0x6ad2ff, 0x9bff7a, 0xff7ad0, 0xffffff, 0xb08aff];
  const launch = () => { const f = FW.find(x => x.state === 'idle'); if (!f) return; const a = rnd() * TAU, r = rnd() * 26; f.tx = Math.cos(a) * r - 4; f.tz = 70 + Math.sin(a) * r * 0.6; f.ry = T.Hs(f.tx, f.tz) + 2; f.ty = f.ry + 62 + rnd() * 48; f.rx = f.tx + (rnd() - 0.5) * 4; f.rz = f.tz; f.state = 'rise'; f.t = 0; f.m.visible = true; f.u.color.value.set(0xffe9b0); f.u.opacity.value = 0.9; f.u.size.value = 1.6; for (const s of f.sp) { s.x = f.rx; s.y = f.ry; s.z = f.rz; } for (let i = 0; i < NS; i++) f.pos.set([f.rx, f.ry, f.rz], i * 3); f.g.attributes.position.needsUpdate = true; f.col = COLS[(rnd() * COLS.length) | 0]; f.col2 = COLS[(rnd() * COLS.length) | 0]; SA && SA.event('launch', f.rx, f.ry, f.rz, 1); };
  const burst = f => { f.state = 'burst'; f.t = 0; f.life = 2.6 + rnd(); f.u.size.value = 2.8; f.u.color.value.set(f.col); const mode = (rnd() * 3) | 0; for (let i = 0; i < NS; i++) { const s = f.sp[i]; s.x = f.rx; s.y = f.ty; s.z = f.rz; let th = rnd() * TAU, ph = Math.acos(2 * rnd() - 1), sp = 17 + rnd() * 8; if (mode === 1) sp = 22 + (i % 2) * 5; if (mode === 2) { th = (i / NS) * TAU * 3; ph = Math.PI / 2 + (i / NS) * 1.2 - 0.6; } s.vx = Math.sin(ph) * Math.cos(th) * sp; s.vy = Math.cos(ph) * sp; s.vz = Math.sin(ph) * Math.sin(th) * sp; } SA && SA.event('bang', f.rx, f.ty, f.rz, 1); SA && setTimeout(() => SA.event('crackle', f.rx, f.ty, f.rz, 1), 500); };
  EV.fireworks = () => { for (let i = 0; i < 4; i++) setTimeout(launch, i * 450 + Math.random() * 300); };
  EV.launch = launch;
  EV.update = (dt, time) => {
    const warm = E.warm || 0; eu.scale.value = 700; for (const f of FW) f.u.scale.value = 700;
    // campfire embers (summer/autumn/winter evenings at the camp)
    const camp = PR.campfire, on = camp && (E.season !== 'spring') && (warm > 0.2 || E.season === 'fall'); eu.opacity.value += ((on ? 0.9 : 0) - eu.opacity.value) * Math.min(1, dt * 2); if (camp && eu.opacity.value > 0.02) { for (let i = 0; i < NE; i++) { const s = es[i]; s.t -= dt; if (s.t <= 0) { s.t = 1 + rnd() * 1.6; s.x = camp.x + (rnd() - 0.5) * 0.8; s.y = camp.y + 0.6; s.z = camp.z + (rnd() - 0.5) * 0.8; s.vx = (rnd() - 0.5) * 0.7 + E.wind * 0.9; s.vy = 1.6 + rnd() * 1.4; s.vz = (rnd() - 0.5) * 0.7; } s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; ep[i * 3] = s.x; ep[i * 3 + 1] = s.y; ep[i * 3 + 2] = s.z; } eg.attributes.position.needsUpdate = true; }
    // the summit gondola closes in a gale and reopens when the wind drops (decided by the simulation, NP.windClosed)
    if (C.NP && C.NP.windClosed !== EV.state.gbClosed) { if (EV.state.gbClosed !== undefined) tick(C.NP.windClosed ? (LANG.cur === 'en' ? 'High wind: the summit gondola has stopped.' : 'Gió mạnh: cáp treo lên đỉnh tạm ngừng chạy.') : (LANG.cur === 'en' ? 'The wind has dropped: the summit gondola is running again.' : 'Gió đã dịu: cáp treo lên đỉnh chạy lại.'), true); EV.state.gbClosed = C.NP.windClosed; }
    // fireworks: New Year's Eve over the village, winter nights around midnight
    const h = E.hour, nye = E.season === 'winter' && (h >= 23.55 || h < 0.35) && E.precip < 0.8; if (nye && !EV.state.nye) { EV.state.nye = true; EV.state.next = 0; tick(LANG.cur === 'en' ? 'Midnight! New Year fireworks over the village.' : 'Nửa đêm! Pháo hoa năm mới trên quảng trường.', true); } if (!nye) EV.state.nye = false;
    if (EV.state.nye || EV.manual) { EV.state.next -= dt; if (EV.state.next <= 0) { EV.state.next = 0.55 + rnd() * 1.1; launch(); } }
    for (const f of FW) { if (f.state === 'idle') continue; f.t += dt; if (f.state === 'rise') { const k = f.t / 1.1; f.ry = lerp(f.ry, f.ty, 0.06 + dt * 2.2); const y = f.ry; for (let i = 0; i < 4; i++) f.pos.set([f.rx + (rnd() - 0.5) * 0.3, y - i * 1.4, f.rz], i * 3); for (let i = 4; i < NS; i++) f.pos.set([f.rx, -999, f.rz], i * 3); f.g.attributes.position.needsUpdate = true; if (f.ty - f.ry < 3 || f.t > 1.8) burst(f); }
      else if (f.state === 'burst') { const k = f.t / f.life; for (let i = 0; i < NS; i++) { const s = f.sp[i]; s.vy -= 6 * dt; const dr = Math.exp(-dt * 1.7); s.vx *= dr; s.vy *= dr; s.vz *= dr; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; f.pos[i * 3] = s.x; f.pos[i * 3 + 1] = s.y; f.pos[i * 3 + 2] = s.z; } f.g.attributes.position.needsUpdate = true; f.u.opacity.value = Math.max(0, 1 - k * k); f.u.color.value.set(f.col).lerp(new THREE.Color(f.col2), smooth(0.35, 0.8, k)); if (f.t > f.life) { f.state = 'idle'; f.m.visible = false; } } }
  };
  return EV;
}
