// Ski Resort: the environment. Sky dome, sun/moon, shadows, fog, clouds, valley mist, rain/snow/leaf particles, the season and the weather state.
// Nothing here rebuilds geometry: time and weather only move lights/uniforms; a season change recolours the terrain triangles and instances.
import * as THREE from 'three';
import { clamp, lerp, smooth, mulberry32, TAU } from './sr-util.js';
import { recolor, snowLineFor } from './sr-terrain.js';

export const SEASONS = ['spring', 'summer', 'fall', 'winter'];
export const SUN = { spring: [6.2, 19.5], summer: [5.3, 20.7], fall: [6.8, 18.4], winter: [7.6, 16.9] };      // sunrise, sunset (hours) per season
const PRESET = { morning: 8.2, noon: 13, dusk: null, night: 23.3 };            // dusk resolves to the season's sunset - 0.7 h
const WX = { clear: { cloud: 0.12, precip: 0, fog: 0, wind: 0.25 }, cloud: { cloud: 0.88, precip: 0, fog: 0.08, wind: 0.35 }, rain: { cloud: 1, precip: 1, fog: 0.3, wind: 0.45 }, snow: { cloud: 1, precip: 1, fog: 0.35, wind: 0.5 }, fog: { cloud: 0.62, precip: 0, fog: 1, wind: 0.08 }, wind: { cloud: 0.4, precip: 0, fog: 0, wind: 1 } };
const SNOWLIMIT = { spring: 48, summer: 98, fall: 66, winter: -80 };
const C = h => new THREE.Color(h);
const KEY = { night: { top: C(0x040a1c), hor: C(0x142040), sun: C(0x0) }, blue: { top: C(0x172a60), hor: C(0x5876ae) }, tw: { top: C(0x2c3b72), hor: C(0xf2a275) }, day: { top: C(0x3e8ad8), hor: C(0xbfe1f4) } };
const GRAY = { top: C(0x8795a5), hor: C(0xb8c2ca) };
// M3.5: the atmosphere of each season, applied on top of the clock-driven sky and lights (eased when the season changes): sun colour, ambient colour, a sky tint (rgb, weight by day),
// visibility (fog distance factor) and how much morning mist forms. Spring: fresh and soft; summer: warm, deep blue, clear; autumn: golden low sun, cooler hazier air, more mist; winter: cold and crisp.
const GRADE = { spring: { sun: [1.0, 1.0, 0.97], hemi: [0.97, 1.03, 1.0], sky: [0.36, 0.62, 0.9], skyW: 0.14, fog: 1.0, mist: 1.0 }, summer: { sun: [1.04, 1.0, 0.92], hemi: [1.02, 1.0, 0.97], sky: [0.18, 0.47, 0.84], skyW: 0.2, fog: 1.15, mist: 0.7 },
  fall: { sun: [1.06, 0.98, 0.87], hemi: [1.0, 0.97, 0.98], sky: [0.44, 0.56, 0.74], skyW: 0.26, fog: 0.78, mist: 1.6 }, winter: { sun: [0.96, 1.0, 1.06], hemi: [0.95, 1.0, 1.08], sky: [0.33, 0.56, 0.84], skyW: 0.1, fog: 1.0, mist: 1.0 } };

const skyVS = `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const skyFS = `varying vec3 vD; uniform vec3 top, hor, bot, sunDir, sunCol, moonDir; uniform float night, time, gray;
float h31(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = mix(hor, top, pow(clamp(y,0.,1.), 0.55)); c = mix(c, bot, smoothstep(0.0,-0.35,y));
  float sd = max(dot(d, sunDir), 0.0); c += sunCol * (pow(sd, 90.0) * 1.6 + pow(sd, 6.0) * 0.28) * (1.0 - gray*0.75);
  float md = dot(d, moonDir); c += vec3(0.85,0.9,1.0) * smoothstep(0.9987, 0.9992, md) * night * (1.0 - gray);
  vec3 g = d*140.0; float s = step(0.9965, h31(floor(g))); c += s * night * smoothstep(0.02, 0.3, y) * (1.0 - gray) * (0.6 + 0.4*sin(time*2.0 + h31(floor(g))*40.0));
  gl_FragColor = vec4(c, 1.0); }`;

const precipVS = `attribute vec3 seed; attribute float end; uniform vec3 center; uniform float time, intensity, limitY, wind, kind, size, scale; uniform vec3 vol; varying float vA;
float h(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){ float fall = kind > 0.5 ? 1.6 : 24.0; float yy = mod(seed.y*vol.y - time*fall*(0.8+0.4*h(seed.x*91.0)), vol.y); vec3 p = vec3((seed.x-.5)*vol.x, yy - vol.y*0.5, (seed.z-.5)*vol.z);
  float fl = kind > 0.5 ? sin(time*1.2 + seed.x*40.0)*0.7 + wind*time*0.0 : 0.0; p.x += fl + wind*(yy - vol.y*0.5)*(kind>0.5?-0.18:-0.35); p.z += kind>0.5 ? cos(time*0.9+seed.z*30.0)*0.6 : 0.0;
  vec3 w = center + p; w.x = center.x + mod(p.x + wind*time*(kind>0.5?3.0:1.0) + vol.x*0.5, vol.x) - vol.x*0.5; if(kind < 0.5) w += end * vec3(wind*0.35, 1.0, 0.0) * 1.3;
  float rr = length(p.xz) / (vol.x*0.5); float vis = step(h(seed.x*13.0+seed.z*7.0), intensity) * (kind > 0.5 ? step(limitY, w.y) : step(w.y, limitY)) * step(rr, 1.0);
  vA = 1.0 - smoothstep(0.65, 1.0, rr); vec4 mv = viewMatrix * vec4(w,1.0); gl_Position = projectionMatrix * mv; if(vis < .5) gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = size * scale / max(1.0,-mv.z); }`;
const precipFS = `uniform vec3 color; uniform float kind, alpha; varying float vA; void main(){ if(kind > 0.5){ vec2 q = gl_PointCoord - .5; float d = dot(q,q); if(d > 0.25) discard; gl_FragColor = vec4(color, alpha*(1.0 - d*2.0)*vA); } else gl_FragColor = vec4(color, alpha*vA); }`;
const leafVS = `attribute vec3 seed; attribute vec3 tint; uniform vec3 center; uniform float time, intensity, wind, size, scale; uniform vec3 vol; varying vec3 vC; float h(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){ float yy = mod(seed.y*vol.y - time*(0.7+0.5*h(seed.x*53.0)), vol.y); vec3 p = vec3((seed.x-.5)*vol.x, yy - 2.0, (seed.z-.5)*vol.z); p.x += sin(time*0.8+seed.x*50.0)*2.2 + wind*time*2.0; p.z += cos(time*0.7+seed.z*40.0)*2.2;
  p.x = mod(p.x + vol.x*0.5, vol.x) - vol.x*0.5; vec3 w = center + vec3(p.x, p.y - 12.0, p.z); float vis = step(h(seed.x*17.0+seed.y*5.0), intensity); vC = tint; vec4 mv = viewMatrix * vec4(w,1.0); gl_Position = projectionMatrix * mv; if(vis<.5) gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = size * scale / max(1.0,-mv.z); }`;
const leafFS = `varying vec3 vC; uniform float lit; void main(){ gl_FragColor = vec4(vC * lit, 0.95); }`;

export function buildEnv(T, scene, renderer, W, B, opts = {}) {
  const E = { season: 'summer', timeMode: 'auto', wxMode: 'auto', hour: 13, hourTarget: null, cloud: 0.15, precip: 0, fog: 0, wind: 0.25, mist: 0, snowAdd: 0, night: 0, sunE: 1, limitY: 98, kind: 'rain', tgt: { ...WX.clear, mist: 0 }, autoT: 40, auto: 'clear', center: new THREE.Vector3(0, 30, 0), time: 0, seasonT: 0, quality: opts.quality || 1 };
  E.wet = 0; E.fresh = 0; E.gust = 0.5; E.windNow = 0.25; E.grade = { sun: [1, 1, 1], hemi: [1, 1, 1], sky: [0.3, 0.55, 0.85], skyW: 0, fog: 1, mist: 1 };       // wet ground 0..1, fresh snow 0..1 (winter snowfall), gust 0..1, the wind with gusts
  const rnd = mulberry32(99), root = new THREE.Group(); scene.add(root);
  // ---- lights
  const hemi = new THREE.HemisphereLight(0xdcecff, 0x7d8a70, 1.0), sun = new THREE.DirectionalLight(0xfff0d8, 2.2); root.add(hemi, sun, sun.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; sun.castShadow = true; const sm = E.quality > 0.7 ? 2048 : 1024; sun.shadow.mapSize.set(sm, sm); const sc = sun.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 10; sc.far = 700; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  E.sun = sun; E.hemi = hemi;
  // ---- sky dome
  const U = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color(0xdfeaf2) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, .8, .5) }, moonDir: { value: new THREE.Vector3(0, -1, 0) }, night: { value: 0 }, time: { value: 0 }, gray: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 12), new THREE.ShaderMaterial({ vertexShader: skyVS, fragmentShader: skyFS, uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false })); sky.frustumCulled = false; sky.renderOrder = -10; root.add(sky);
  scene.fog = new THREE.Fog(0xbcd8e8, 300, 1400); scene.background = null;
  // ---- clouds: low-poly puffs drifting with the wind
  const puff = () => { const gs = [], P = [[0, 0, 0, 1], [1.1, -0.1, 0.3, 0.8], [-1.0, -0.15, -0.2, 0.85], [0.3, 0.45, 0.2, 0.75], [2.0, -0.25, 0, 0.55], [-1.9, -0.3, 0.2, 0.55]]; for (const [x, y, z, s] of P) { const g = new THREE.IcosahedronGeometry(s * 14, 0); g.scale(1.25, 0.62, 1); g.translate(x * 14, y * 14, z * 14); gs.push(g.index ? g.toNonIndexed() : g); } const m = gs.map(g => { const q = g.clone(); q.deleteAttribute('uv'); return q; }); let n = 0; m.forEach(g => n += g.attributes.position.count); const pos = new Float32Array(n * 3); let o = 0; m.forEach(g => { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals(); return geo; };
  const NC = 40, cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, emissive: 0x303a48, transparent: true, opacity: 0.96, fog: false }); const clouds = new THREE.InstancedMesh(puff(), cloudMat, NC); clouds.frustumCulled = false; clouds.castShadow = false; root.add(clouds);
  const CL = []; for (let i = 0; i < NC; i++) { const a = rnd() * TAU, r = 120 + rnd() * 520; CL.push({ x: Math.cos(a) * r, z: Math.sin(a) * r * 0.8 - 40, y: (i % 5 === 0 ? 100 + rnd() * 40 : 190 + rnd() * 120), s: 0.9 + rnd() * 1.4, rot: rnd() * TAU, sc: 0, k: (i + 0.5) / NC }); }
  // ---- valley mist: a few big soft discs hugging the lowlands
  const mc = document.createElement('canvas'); mc.width = mc.height = 64; { const g = mc.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const mistTex = new THREE.CanvasTexture(mc), mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0, depthWrite: false, color: 0xe6eef4, fog: false }); const mists = [];
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mistMat); const x = -100 + (i % 3) * 120 + rnd() * 30, z = 10 + Math.floor(i / 3) * 70 + rnd() * 30; m.scale.set(230 + rnd() * 80, 1, 180 + rnd() * 60); m.position.set(x, 11 + rnd() * 5, z); m.renderOrder = 3; root.add(m); mists.push(m); }
  E.mistMat = mistMat;
  // ---- precipitation
  const geoSeeds = (n, lines) => { const g = new THREE.BufferGeometry(), seeds = new Float32Array(n * (lines ? 6 : 3)), end = new Float32Array(n * (lines ? 2 : 1)), pos = new Float32Array(n * (lines ? 6 : 3)); for (let i = 0; i < n; i++) { const a = rnd(), b = rnd(), c = rnd(); for (let k = 0; k < (lines ? 2 : 1); k++) { const j = lines ? i * 2 + k : i; seeds.set([a, b, c], j * 3); end[j] = k; } } g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seeds, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); return g; };
  const VOL = E.vol = new THREE.Vector3(150, 80, 150), pu = (kind, size, color, alpha) => ({ center: { value: E.center }, time: { value: 0 }, intensity: { value: 0 }, limitY: { value: 0 }, wind: { value: 0 }, kind: { value: kind }, size: { value: size }, scale: { value: 600 }, vol: { value: VOL }, color: { value: new THREE.Color(color) }, alpha: { value: alpha } });
  const rainU = pu(0, 1, 0xb8d4ea, 0.55), snowU = pu(1, 1.15, 0xffffff, 0.9);
  const rainM = new THREE.LineSegments(geoSeeds(5200, true), new THREE.ShaderMaterial({ vertexShader: precipVS, fragmentShader: precipFS, uniforms: rainU, transparent: true, depthWrite: false })); rainM.frustumCulled = false; root.add(rainM);
  const snowM = new THREE.Points(geoSeeds(5200, false), new THREE.ShaderMaterial({ vertexShader: precipVS, fragmentShader: precipFS, uniforms: snowU, transparent: true, depthWrite: false })); snowM.frustumCulled = false; root.add(snowM);
  const lg = geoSeeds(500, false), tint = new Float32Array(500 * 3); lg.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const leafU = { center: { value: E.center }, time: { value: 0 }, intensity: { value: 0 }, wind: { value: 0 }, size: { value: 1.6 }, scale: { value: 600 }, lit: { value: 1 }, vol: { value: new THREE.Vector3(120, 40, 120) } };
  const leafM = new THREE.Points(lg, new THREE.ShaderMaterial({ vertexShader: leafVS, fragmentShader: leafFS, uniforms: leafU, transparent: true, depthWrite: false })); leafM.frustumCulled = false; root.add(leafM);
  const FLUTTER = { fall: [0xe28a2a, 0xd9a93a, 0xb94b26, 0xc9702e], spring: [0xf4c9dd, 0xffffff, 0xf8e3ef] };
  const setFlutter = s => { const pal = FLUTTER[s]; if (!pal) return; const a = lg.attributes.tint, tc = new THREE.Color(); for (let i = 0; i < a.count; i++) { tc.set(pal[(i * 7) % pal.length]); a.setXYZ(i, tc.r, tc.g, tc.b); } a.needsUpdate = true; };

  // ---- season, time, weather API
  E.hourFor = (mode, season) => mode === 'dusk' ? SUN[season][1] - 1.0 : PRESET[mode];
  E.setSeason = (s, immediate) => { if (!SEASONS.includes(s)) return; E.season = s; E.seasonT = 0; E.snowAdd = s === 'winter' ? 0 : Math.min(E.snowAdd, 0.1); E.limitY = SNOWLIMIT[s]; E.applySeason(); setFlutter(s); if (E.timeMode !== 'auto') E.setTime(E.timeMode); };
  E.applySeason = () => { const s = E.season; E.pisteBase = s === 'winter' ? 1 : s === 'spring' ? 0.6 : 0; if (T.mat) T.mat.userData.U.uPiste.value = E.pisteBase;   // groomed look only while the pistes are groomed
    E.recolorNow(); W.applySeason(s, s === 'winter' ? 1 : clamp(E.snowAdd, 0.12, 1)); const wm = B.mesh.snow; if (wm) wm.visible = s === 'winter'; if (E.onSeason) E.onSeason(s); };
  E.recolorNow = () => { recolor(T, E.season, E.snowAdd * 40, T.geo.attributes.color.array); T.geo.attributes.color.needsUpdate = true; if (W.recolorBackdrop) W.recolorBackdrop(E.season, E.snowAdd * 40); E._rcSnow = E.snowAdd; };
  E.setTime = (mode) => { E.timeMode = mode; if (mode === 'auto') { E.hourTarget = null; return; } let h = E.hourFor(mode, E.season), d = ((h - E.hour + 36) % 24) - 12; E.hourTarget = h; E.hourStep = d; };
  E.setWeather = (mode) => { E.wxMode = mode; if (mode === 'auto') { E.autoT = 0; return; } const w = WX[mode]; if (w) { E.tgt = { ...w, mist: 0 }; E.auto = mode; } };
  const autoPick = () => { const s = E.season, hr = E.hour; const wts = { clear: 4, cloud: 3, rain: s === 'winter' ? 0.6 : s === 'summer' ? 1.2 : s === 'spring' ? 2.4 : 2.0, snow: s === 'winter' ? 2.4 : s === 'fall' ? 0.5 : s === 'spring' ? 0.5 : 0.15, fog: (hr < 10 && hr > 4 ? 2.2 : 0.7) * (s === 'summer' ? 0.5 : 1), wind: 1 }; let tot = 0; for (const k in wts) tot += wts[k]; let r = rnd() * tot; for (const k in wts) { r -= wts[k]; if (r <= 0) return k; } return 'clear'; };
  E.sunVec = new THREE.Vector3(); E.moonVec = new THREE.Vector3();
  const tmpDir = new THREE.Vector3(), tmpA = new THREE.Color(), tmpB = new THREE.Color(), horC = new THREE.Color(), topC = new THREE.Color(), sc2 = new THREE.Color(), dummy = new THREE.Object3D();
  E.update = (dt, time, center) => {
    E.time = time; if (center) E.center.copy(center); { const v = clamp((E.viewDist || 150) * 0.8, 110, 360); VOL.set(v, v * 0.55, v); snowU.size.value = 1.15 * Math.sqrt(v / 150); rainU.size.value = 1; }
    // time of day
    if (E.hourTarget !== null) { const step = Math.sign(E.hourStep) * Math.max(0.25, Math.abs(E.hourStep)) * dt * 1.4; let rem = ((E.hourTarget - E.hour + 36) % 24) - 12; if (Math.abs(rem) < Math.abs(step) + 0.02) { E.hour = E.hourTarget; E.hourTarget = null; } else E.hour = (E.hour + Math.sign(rem) * Math.abs(step) + 24) % 24; }
    else if (E.timeMode === 'auto') E.hour = (E.hour + dt * 0.05) % 24;
    // weather
    if (E.wxMode === 'auto') { E.autoT -= dt; if (E.autoT <= 0) { E.auto = autoPick(); E.tgt = { ...WX[E.auto], mist: 0 }; E.autoT = 110 + rnd() * 140; } }
    const hr = E.hour, [sr, ss] = SUN[E.season], f = (hr - sr) / (ss - sr), day = f > 0 && f < 1;
    const morning = smooth(3.5, 6.5, hr) * (1 - smooth(8.5, 11, hr)); const wantMist = E.wxMode === 'auto' ? (E.season === 'winter' ? 0.3 : 1) * morning * 0.75 + (E.auto === 'fog' ? 0.8 : 0) + (E.auto === 'rain' ? 0.25 : 0) : (E.auto === 'fog' ? 0.9 : E.auto === 'rain' ? 0.25 : 0); const tg = E.tgt;
    // M3.8: weather changes over about half a minute, in a natural order: the sky thickens first, then fog and wind follow, and rain or snow arrive last (and stop first)
    const kc = 1 - Math.exp(-dt * (tg.cloud < E.cloud ? 0.07 : 0.1)), kf = 1 - Math.exp(-dt * 0.09), kp = 1 - Math.exp(-dt * (tg.precip > E.precip ? 0.12 : 0.1)), tgP = tg.cloud > 0.9 ? tg.precip * smooth(0.45, 0.85, E.cloud) : tg.precip; E.cloud += (tg.cloud - E.cloud) * kc; E.precip += (tgP - E.precip) * kp; E.fog += (tg.fog - E.fog) * kf; E.wind += (tg.wind - E.wind) * kf; E.mist += (clamp(wantMist * E.grade.mist, 0, 1) - E.mist) * kf;
    const snowing = E.auto === 'snow', raining = E.auto === 'rain', limit = snowing ? (E.season === 'winter' ? -80 : 4) : (E.season === 'winter' ? -80 : SNOWLIMIT[E.season]); E.limitY += (limit - E.limitY) * (1 - Math.exp(-dt * 0.6)); E.kind = E.precip > 0.05 ? (E.limitY < 10 ? 'snow' : 'rain') : 'none';
    // snow cover on warm-season ground: accumulates in snowfall, melts otherwise
    if (E.season !== 'winter') { const sn = snowing ? E.precip : 0; E.snowAdd = clamp(E.snowAdd + (sn * 0.012 - (1 - sn) * 0.0035) * dt * (E.season === 'summer' ? 1.8 : 1), 0, 1); if (Math.abs(E.snowAdd - E._rcSnow) > 0.06 || (E.snowAdd < 0.01 && E._rcSnow > 0.01)) { E.recolorNow(); W.applySeason(E.season, clamp(E.snowAdd, 0.12, 1)); } }
    // M3.5 state that follows the weather: the season's grade (eased), wet ground (rain wets it in about half a minute, it dries over minutes; spring melt keeps it damp), fresh snow
    // (a winter snowfall piles up over a few minutes and settles slowly), and wind gusts (a fixed sum of slow waves, so it is deterministic)
    { const gt = GRADE[E.season], gk = 1 - Math.exp(-dt * 0.7), g = E.grade; for (let i = 0; i < 3; i++) { g.sun[i] += (gt.sun[i] - g.sun[i]) * gk; g.hemi[i] += (gt.hemi[i] - g.hemi[i]) * gk; g.sky[i] += (gt.sky[i] - g.sky[i]) * gk; } g.skyW += (gt.skyW - g.skyW) * gk; g.fog += (gt.fog - g.fog) * gk; g.mist += (gt.mist - g.mist) * gk;
      const wetT = Math.max(E.kind === 'rain' ? E.precip : 0, E.season === 'spring' ? 0.3 : E.season === 'fall' ? 0.12 : 0); E.wet += (wetT - E.wet) * (1 - Math.exp(-dt * (wetT > E.wet ? 0.08 : 0.012)));
      const sf = E.season === 'winter' && E.kind === 'snow' ? E.precip : 0; E.fresh = clamp(E.fresh + (sf * 0.012 - (1 - sf) * 0.0012) * dt, 0, 1);
      if (W.setStreams) W.setStreams(E.season === 'winter' ? 0 : Math.max(E.season === 'spring' ? 1 : E.season === 'fall' ? 0.12 : 0, clamp((E.wet - 0.35) * 1.8, 0, 1)));
      E.gust = 0.5 + 0.5 * (Math.sin(time * 0.37) * 0.5 + Math.sin(time * 0.91 + 1.3) * 0.3 + Math.sin(time * 2.3 + 0.4) * 0.2); E.windNow = E.wind * (0.55 + 0.9 * E.gust); if (W.wind) { W.wind.uT.value = time; W.wind.uW.value = E.windNow; } }
    // sun & moon
    // a continuous sun path (M3.4: so that dusk, the blue hour and dawn exist): by day the sun climbs and falls on a sine of the day length; by night it carries on below the horizon on a sine of the
    // night length with the same slope at the horizon, and its bearing carries on from west through north to east. Nothing jumps at sunrise or sunset.
    const maxE = { spring: 0.95, summer: 1.1, fall: 0.8, winter: 0.58 }[E.season], dayLen = ss - sr, nightLen = 24 - dayLen; let sx, sy, sz;
    if (f >= 0 && f <= 1) { const a = f * Math.PI; sx = Math.cos(a) * 0.95; sy = Math.sin(a) * maxE; sz = 0.55 + 0.3 * Math.sin(a); }
    else { const a = ((((hr - ss) % 24) + 24) % 24) / nightLen * Math.PI; sx = -Math.cos(a) * 0.95; sy = -Math.sin(a) * maxE * nightLen / dayLen; sz = 0.55 - 1.1 * Math.sin(a); }
    E.sunVec.set(sx, sy, sz).normalize(); E.moonVec.set(E.sunVec.x, clamp(-E.sunVec.y, 0.25, 0.8), E.sunVec.z).normalize();      // the moon rides the continuation of the sun's night path (west at dusk, north at midnight, east at dawn, high in the sky): the key light only changes elevation when it hands over
    const e = E.sunVec.y; E.sunE = e; E.night = 1 - smooth(-0.14, 0.04, e); const dayT = smooth(0.02, 0.4, e), twT = (1 - dayT) * smooth(-0.2, 0.0, e), gray = clamp(E.cloud * 0.75 + E.fog * 0.3 + E.precip * 0.3, 0, 1);
    // sky colours
    const bl1 = smooth(-0.24, -0.11, e), bl2 = smooth(-0.11, 0.0, e), blueT = bl1 * (1 - bl2);           // blueT: the blue hour (sun 6-13 deg below the horizon), peaks near e = -0.11
    topC.copy(KEY.night.top).lerp(KEY.blue.top, bl1).lerp(KEY.tw.top, bl2).lerp(KEY.day.top, dayT); horC.copy(KEY.night.hor).lerp(KEY.blue.hor, bl1).lerp(KEY.tw.hor, bl2 * (1 - dayT * 0.9)).lerp(KEY.day.hor, dayT);
    tmpA.copy(GRAY.top).multiplyScalar(0.1 + 0.9 * (0.3 + 0.7 * dayT + twT * 0.6)); tmpB.copy(GRAY.hor).multiplyScalar(0.1 + 0.9 * (0.3 + 0.7 * dayT + twT * 0.5)); topC.lerp(tmpA, gray * 0.85); horC.lerp(tmpB, gray * 0.85);
    topC.lerp(tmpA.setRGB(E.grade.sky[0], E.grade.sky[1], E.grade.sky[2]), E.grade.skyW * dayT * (1 - gray * 0.7));        // the season's sky tint (by day, less under cloud)
    U.top.value.copy(topC); U.hor.value.copy(horC); U.bot.value.copy(horC).multiplyScalar(0.9); U.sunDir.value.copy(E.sunVec); U.moonDir.value.copy(E.moonVec); U.night.value = E.night; U.time.value = time; U.gray.value = gray; U.sunCol.value.setRGB(1, 0.78 + 0.2 * dayT, 0.5 + 0.45 * dayT).multiplyScalar(1 - E.night);
    // fog
    if (W.sea) W.sea.material.color.copy(horC).lerp(tmpA.set(0xffffff), 0.12).multiplyScalar(0.96);
    const fogK = clamp(E.fog * 0.9 + E.precip * 0.35 + E.mist * 0.25, 0, 1); scene.fog.color.copy(horC).lerp(tmpB.set(0xdde4ea).multiplyScalar(0.15 + 0.85 * (dayT + twT * 0.5)), fogK * 0.6); scene.fog.near = lerp(260, 28, Math.pow(fogK, 0.8)); scene.fog.far = lerp(1300, 240, Math.pow(fogK, 0.75)); scene.fog.near *= E.grade.fog; scene.fog.far *= E.grade.fog;
    // lights
    // the key light cross-fades from the sun to the moon through the blue hour (direction, colour and intensity), so nothing flips at dusk or dawn
    const mw = 1 - smooth(-0.12, 0.0, e), sunI = 2.3 * smooth(0.0, 0.3, e) + 0.25 * smooth(-0.1, 0.05, e), moonI = 0.5 * E.night;
    sc2.copy(C(0xfff1da)).lerp(C(0xff9a58), twT * 0.9).lerp(C(0x7f9ad6), mw); sc2.r *= E.grade.sun[0]; sc2.g *= E.grade.sun[1]; sc2.b *= E.grade.sun[2]; sun.color.copy(sc2);
    const elS = Math.asin(clamp(E.sunVec.y, -1, 1)), elM = Math.asin(clamp(E.moonVec.y, -1, 1)), azS = Math.atan2(E.sunVec.x, E.sunVec.z), azM = Math.atan2(E.moonVec.x, E.moonVec.z), daz = ((azM - azS) % TAU + TAU) % TAU, el = elS + (elM - elS) * mw, az = azS + daz * mw;      // the moon is opposite the sun: blend elevation and bearing (a straight blend of the two vectors passes through zero and flips)
    const dir = tmpDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)); sun.intensity = (sunI * (1 - mw) + moonI * mw) * (1 - 0.7 * gray) + 0.02;
    sun.position.copy(E.center).addScaledVector(dir, 380); sun.target.position.copy(E.center); sun.target.updateMatrixWorld(); sun.castShadow = E.quality > 0 && sun.intensity > 0.06 && E.precip < 0.9; sun.shadow.intensity = clamp(sun.intensity / 0.45, 0, 1);   // shadows fade with the light instead of popping at a threshold
    hemi.color.copy(topC).lerp(C(0xffffff), 0.45 * dayT).multiplyScalar(0.5 + 0.7 * dayT + 0.45 * twT); hemi.groundColor.copy(horC).multiplyScalar(0.4).lerp(C(0x5d6a55), dayT * 0.5); hemi.color.lerp(C(0x86a2e0), 0.5 * blueT); hemi.color.r *= E.grade.hemi[0]; hemi.color.g *= E.grade.hemi[1]; hemi.color.b *= E.grade.hemi[2]; hemi.intensity = (0.36 + 0.95 * dayT + 0.75 * twT + 0.22 * blueT) * (1 - 0.18 * gray) + 0.2 * E.night;
    // snow shading: blue-tinted ambient in shade (neutral at night and under heavy cloud), sparkle only in direct sun
    if (T.mat) { const TU = T.mat.userData.U, cool = clamp((dayT + twT * 0.5 + blueT * 0.7) * (1 - 0.6 * gray), 0, 1); TU.uCool.value.setRGB(lerp(0.95, 0.8, cool), lerp(0.98, 0.9, cool), lerp(1.04, 1.14, cool)); TU.uSpark.value = dayT * (1 - gray) * (1 - E.precip); TU.uWet.value = E.wet; TU.uPiste.value = (E.pisteBase === undefined ? TU.uPiste.value : E.pisteBase * (1 - 0.4 * E.fresh)); }
    // clouds
    cloudMat.color.copy(C(0xffffff)).lerp(C(0xffc2a0), twT * 0.8).lerp(C(0x2a3550), E.night * 0.85).lerp(C(0x77818e), clamp(E.precip * 0.8 + gray * 0.25, 0, 1)); cloudMat.emissive.copy(cloudMat.color).multiplyScalar(0.22 * (0.2 + dayT));
    const want = clamp(E.cloud, 0, 1) * 1.0; for (let i = 0; i < NC; i++) { const c = CL[i]; c.x += (0.7 + E.wind * 5) * dt * 1.2; if (c.x > 640) c.x = -640; const tgtS = c.k < want + 0.02 ? c.s * (0.5 + 0.5 * want) : 0; c.sc += (tgtS - c.sc) * (1 - Math.exp(-dt * 0.8)); dummy.position.set(c.x + E.center.x * 0.3, c.y - E.fog * 25, c.z + E.center.z * 0.3); dummy.rotation.set(0, c.rot, 0); dummy.scale.setScalar(Math.max(0.0001, c.sc)); dummy.updateMatrix(); clouds.setMatrixAt(i, dummy.matrix); } clouds.instanceMatrix.needsUpdate = true;
    // mist
    mistMat.opacity = E.mist * 0.55 * (0.3 + 0.7 * dayT + 0.3 * twT); mistMat.color.copy(horC).lerp(C(0xffffff), 0.5).multiplyScalar(0.55 + 0.45 * dayT); mists.forEach((m, i) => { m.visible = E.mist > 0.03; m.position.x += Math.sin(time * 0.05 + i) * 0.01; });
    // particles
    rainU.time.value = snowU.time.value = leafU.time.value = time; const drift = E.season === 'winter' ? clamp((E.wind - 0.55) * 1.1, 0, 0.5) : 0; for (const u of [rainU, snowU]) { u.limitY.value = E.limitY; u.wind.value = E.wind; u.intensity.value = u === snowU ? Math.max(E.precip, drift) : E.precip; u.scale.value = renderer.domElement.height * 0.55; } rainU.color.value.copy(C(0xb8d4ea)).multiplyScalar(0.4 + 0.6 * (dayT + twT * 0.5));
    rainM.visible = E.precip > 0.02; snowM.visible = E.precip > 0.02 || drift > 0.02; leafU.lit.value = 0.2 + 0.8 * dayT; leafU.wind.value = E.wind; leafU.scale.value = renderer.domElement.height * 0.55; leafU.intensity.value = (E.season === 'fall' ? 0.75 : E.season === 'spring' ? 0.25 : 0) * (0.35 + E.wind * 0.65) * (1 - E.precip * 0.6); leafM.visible = leafU.intensity.value > 0.01;
    // lit surfaces after dark: windows and lamps
    const warm = Math.max(smooth(0.12, -0.06, e), 0.4 * clamp((gray - 0.3) / 0.7, 0, 1) * (1 - smooth(0.4, 0.9, e))); /* dusk-to-dawn lights factor (45 min before sunset to 30 min after; the schedule of sr-lights.js starts from the same curve) */  if (B && B.mat) B.mat.win.color.copy(C(0x8fb2c8)).multiplyScalar(0.55 + 0.4 * dayT).lerp(C(0xffc470), warm); if (E.lampMat) E.lampMat.color.copy(C(0xcfd8de)).lerp(C(0xffd08a), warm); E.warm = warm;
  };
  E.setSeason('summer'); return E;
}
