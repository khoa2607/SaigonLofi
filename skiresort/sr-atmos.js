// Ski Resort M3.8: small living details that read the existing clock, season and weather (no second clock or weather state): chimney smoke (one Points object, shader-animated),
// flags that stream downwind and ripple with the gusts (one instanced cloth mesh + one instanced pole mesh), and occasional snow sliding off roofs (one small Points pool, ballistic in the shader).
// Everything is a handful of draw calls and no per-frame allocation: the CPU writes a few uniforms and, once in a while, one slide's start time.
import * as THREE from 'three';
import { clamp, smooth, mulberry32 } from './sr-util.js';

export const SMOKE_PUFS = 7, SLIDES = 4, SLIDE_P = 14;

// how strongly chimneys smoke: a pure function of season, hour and weather, so it can be tested without a renderer
export function smokeLevel(season, hour, kind, night) {
  const cold = season === 'winter' ? 1 : season === 'fall' ? 0.78 : season === 'spring' ? 0.5 : 0.12;
  const hr = hour % 24, living = hr >= 5.5 && hr <= 23.5 ? 1 : 0.35, evening = 0.75 + 0.25 * smooth(15, 19, hr) * (1 - smooth(22, 24, hr));
  return clamp(cold * living * evening * (kind === 'rain' || kind === 'snow' ? 1.1 : 1) + (night > 0.5 ? 0.05 : 0), 0, 1);
}

const SMOKE_VS = `attribute vec4 aP; attribute float aAct; uniform float uT, uWind, uLvl, uScale; varying float vA; varying float vS;
void main(){ float age = fract(uT * 0.085 + aP.x); float h = age * 12.0; vec3 p = position; p.y += h; p.x += uWind * age * age * 14.0 + sin(uT * 0.7 + aP.y * 6.28) * 0.35 * age; p.z += uWind * age * 4.0 * 0.0 + cos(uT * 0.6 + aP.y * 6.28) * 0.3 * age;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float sz = (1.8 + 7.0 * age) * (0.8 + 0.4 * aP.z); gl_PointSize = clamp(sz * uScale / max(1.0, -mv.z), 1.0, 90.0);
  vA = smoothstep(0.0, 0.08, age) * pow(1.0 - age, 1.6) * uLvl * aAct * 0.95; vS = age; }`;
const SMOKE_FS = `uniform vec3 uCol; varying float vA; varying float vS; void main(){ vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; if (r > 1.0 || vA < 0.004) discard; gl_FragColor = vec4(uCol * (1.0 - 0.18 * vS), vA * (1.0 - r) ); }`;

const SLIDE_VS = `attribute vec4 aP; attribute vec3 aDir; uniform float uT, uScale, uWind; varying float vA;
void main(){ float age = uT - aP.x; vec3 p = position; float on = step(0.0, age) * step(age, 2.4); float a = max(age, 0.0); p += aDir * a * 1.6; p.y -= 4.9 * a * a * 0.5; p.x += uWind * a * a * 0.6; if (p.y < aP.y) { p.y = aP.y; on *= 1.0 - smoothstep(0.0, 0.5, a - aP.z); }
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((0.42 + 0.3 * aP.w) * uScale / max(1.0, -mv.z), 1.0, 40.0); vA = on * (1.0 - smoothstep(1.7, 2.4, a)); }`;
const SLIDE_FS = `varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; if (r > 1.0 || vA < 0.01) discard; gl_FragColor = vec4(vec3(0.96, 0.98, 1.0), vA * 0.85); }`;

export function buildAtmos({ scene, T, B, E, W, PR, renderer }) {
  const AT = { smokeN: 0, flagN: 0, level: 0, slides: [], nextSlide: 6, drawCalls: 3 }, rnd = mulberry32(8131), root = new THREE.Group(); root.name = 'atmos'; scene.add(root);
  const px = new THREE.Vector2(); const scaleOf = () => { renderer.getDrawingBufferSize(px); return px.y * 0.5; };

  // ---- chimney smoke
  const chim = B.list.filter(b => b.chimney); AT.chimneys = chim.length;
  { const n = chim.length * SMOKE_PUFS, pos = new Float32Array(n * 3), P = new Float32Array(n * 4), act = new Float32Array(n); let i = 0;
    chim.forEach((b, ci) => { const a = 0.45 + 0.55 * rnd(), on = ((ci * 2654435761) >>> 0) % 100 < 72 ? 1 : 0.0; b.chimney.act = on; for (let k = 0; k < SMOKE_PUFS; k++, i++) { pos.set([b.chimney.x, b.chimney.y, b.chimney.z], i * 3); P.set([(k + rnd() * 0.5) / SMOKE_PUFS, rnd(), rnd(), a], i * 4); act[i] = on ? 0.7 + 0.3 * a : 0; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.BufferAttribute(P, 4)); g.setAttribute('aAct', new THREE.BufferAttribute(act, 1));
    const U = { uT: { value: 0 }, uWind: { value: 0.25 }, uLvl: { value: 0 }, uScale: { value: 400 }, uCol: { value: new THREE.Color(0xd6dade) } };
    const m = new THREE.ShaderMaterial({ vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS, uniforms: U, transparent: true, depthWrite: false }); const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; pts.name = 'chimneySmoke'; root.add(pts); AT.smoke = pts; AT.smokeU = U; AT.smokeN = n; }

  // ---- flags: the park flags (poles are baked in sr-props.js) plus a pole on each hotel and the big restaurants
  const spots = (PR.flagSpots || []).map(f => ({ ...f, col: 0xe8742a, len: 1 }));
  const poles = []; for (const b of B.list) if (b.kind === 'hotel' || b.role === 'restaurant') { const c = Math.cos(b.face), s = Math.sin(b.face), lx = b.size.w * 0.42, lz = -b.size.d * 0.25, x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c, y = b.y + b.size.h - 1.2; poles.push({ x, y, z }); spots.push({ x, y: y + 3.6, z, yaw: 0, col: b.kind === 'hotel' ? 0xc8382c : 0xf2efe6, len: 2.2 }); }
  AT.flagN = spots.length;
  { const geo = new THREE.BoxGeometry(0.62, 0.38, 0.03, 8, 1, 1).translate(0.31, 0, 0), mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    mat.onBeforeCompile = sh => { sh.uniforms.uT = W.wind.uT; sh.uniforms.uW = W.wind.uW; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform float uW;').replace('#include <begin_vertex>', `#include <begin_vertex>
  { float ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23; float t = clamp(transformed.x / 0.62, 0.0, 1.0); float amp = (0.04 + 0.34 * uW) * t;     // the free edge flutters, the hoist edge stays on the pole
    transformed.z += sin(uT * (3.0 + 5.0 * uW) - transformed.x * 7.0 + ph) * amp; transformed.y += sin(uT * (2.2 + 3.0 * uW) - transformed.x * 5.0 + ph * 1.7) * amp * 0.35 - uW * 0.1 * t * t; }`); }; mat.customProgramCacheKey = () => 'sr-flag';
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, spots.length) * 3), 3);
    spots.forEach((f, i) => { Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, f.yaw + (rnd() - 0.5) * 0.3); V.set(f.x, f.y, f.z); S.set(f.len, f.len, 1); M.compose(V, Q, S); im.setMatrixAt(i, M); im.setColorAt(i, C.setHex(f.col)); });
    im.count = spots.length; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.castShadow = false; im.name = 'flags'; root.add(im); AT.flags = im;
    if (poles.length) { const pg = new THREE.BoxGeometry(0.08, 4.4, 0.08).translate(0, 2.2, 0), pm = new THREE.MeshLambertMaterial({ color: 0x4a3a30 }), pi = new THREE.InstancedMesh(pg, pm, poles.length); poles.forEach((p, i) => { M.makeTranslation(p.x, p.y, p.z); pi.setMatrixAt(i, M); }); pi.frustumCulled = false; pi.name = 'flagPoles'; root.add(pi); AT.poles = pi; } }

  // ---- snow sliding off roofs
  const roofs = B.list.filter(b => b.kind === 'chalet' || b.kind === 'hotel'); AT.roofs = roofs.length;
  { const n = SLIDES * SLIDE_P, pos = new Float32Array(n * 3), P = new Float32Array(n * 4), dir = new Float32Array(n * 3); for (let i = 0; i < n; i++) P[i * 4] = -1e9;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.BufferAttribute(P, 4)); g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    const U = { uT: { value: 0 }, uScale: { value: 400 }, uWind: { value: 0.25 } };
    const m = new THREE.ShaderMaterial({ vertexShader: SLIDE_VS, fragmentShader: SLIDE_FS, uniforms: U, transparent: true, depthWrite: false }); const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; pts.name = 'roofSnow'; root.add(pts); AT.slide = pts; AT.slideU = U; AT.slideN = n; }
  // one slide: a row of flakes leaves the eave of a snowy roof, falls and lands (on the ground at that point); it reuses the slot with the oldest start
  AT.slideAt = (b, time) => {
    const g = AT.slide.geometry, pos = g.attributes.position.array, P = g.attributes.aP.array, dir = g.attributes.aDir.array; let slot = 0, old = 1e18; for (let s = 0; s < SLIDES; s++) { const t0 = P[s * SLIDE_P * 4]; if (t0 < old) { old = t0; slot = s; } }
    const c = Math.cos(b.face), s = Math.sin(b.face), side = rnd() < 0.5 ? 1 : -1, hw = b.size.w * 0.5, eaveY = b.y + (b.kind === 'hotel' ? 13 : b.size.h - 3.6), lz = side * (b.size.d * 0.5 + 0.7), gy = Math.max(T.Hs(b.x, b.z) - 0.2, b.y - 1);
    const lx0 = (rnd() - 0.5) * hw * 1.2, len = Math.min(5, hw * 0.7);
    for (let k = 0; k < SLIDE_P; k++) { const i = slot * SLIDE_P + k, lx = lx0 + (k / (SLIDE_P - 1) - 0.5) * len, wx = b.x + lx * c + lz * s, wz = b.z - lx * s + lz * c; pos[i * 3] = wx; pos[i * 3 + 1] = eaveY + rnd() * 0.2; pos[i * 3 + 2] = wz; P[i * 4] = time + rnd() * 0.5; P[i * 4 + 1] = T.Hs(wx, wz); P[i * 4 + 2] = 0.3 + rnd() * 0.4; P[i * 4 + 3] = rnd(); dir[i * 3] = s * side * 0.5 + (rnd() - 0.5) * 0.6; dir[i * 3 + 1] = 0.1; dir[i * 3 + 2] = c * side * 0.5 + (rnd() - 0.5) * 0.6; }
    g.attributes.position.needsUpdate = g.attributes.aP.needsUpdate = g.attributes.aDir.needsUpdate = true; AT.slides.push(b.name || b.kind); if (AT.slides.length > 24) AT.slides.shift(); return slot; };
  // when roofs shed snow: only with snow on them (winter, or fresh snow), in daylight, when it is not freezing hard and not in a gale; one slide every 14-40 s, near the observer
  AT.slideOk = (season, snowAdd, sunE, wind, night) => (season === 'winter' || snowAdd > 0.25) && sunE > -0.05 && wind < 0.85 && night < 0.9;
  const near = []; let ctr = 0;
  AT.update = (dt, time, cam) => {
    const sc = scaleOf(), U = AT.smokeU; U.uT.value = time; U.uScale.value = sc; U.uWind.value = E.windNow; AT.slideU.uT.value = time; AT.slideU.uScale.value = sc; AT.slideU.uWind.value = E.windNow;
    AT.level = smokeLevel(E.season, E.hour, E.kind, E.night); U.uLvl.value += (AT.level * (1 - 0.35 * E.fog) - U.uLvl.value) * Math.min(1, dt * 0.5); const nc = 0.62 + 0.33 * (1 - E.night) * (1 - E.cloud * 0.4); U.uCol.value.setScalar(nc);
    if (time >= AT.nextSlide) { AT.nextSlide = time + 14 + rnd() * 26; if (AT.slideOk(E.season, E.snowAdd, E.sunE, E.wind, E.night)) { near.length = 0; for (const b of roofs) if (Math.hypot(b.x - cam.x, b.z - cam.z) < 160) near.push(b); if (near.length) AT.slideAt(near[(rnd() * near.length) | 0], time); } }
  };
  return AT;
}
