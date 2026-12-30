// Ski Resort: page controller. Builds the world in stages (with a loading card), wires the shared Lofi Worlds dock/UI, the observer camera,
// NPC hover/click, the experiences, the audio and the gallery frame protocol. The world itself lives in the sr-*.js modules.
import * as THREE from 'three';
import { buildTerrain, snowLineFor, WATER_Y, terrainMaterial } from './sr-terrain.js';
import { buildWorld, buildPaths } from './sr-world.js';
import { buildBuildings } from './sr-buildings.js';
import { buildLifts } from './sr-lifts.js';
import { buildProps } from './sr-props.js';
import { buildEnv, SEASONS } from './sr-env.js';
import { buildNav } from './sr-nav.js';
import { buildNPC, actText, lblText } from './sr-npc.js';
import { OrbitCam } from './sr-camera.js';
import { buildXP } from './sr-xp.js';
import { buildAudio } from './sr-audio.js';
import { buildAtmos } from './sr-atmos.js';
import { buildEvents } from './sr-events.js';
import { buildLights } from './sr-lights.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), EMBED = Q.get('embed') === '1';
Object.assign(UI, {
  'title': ['Ski Resort — Thung lũng tuyết', 'Ski Resort — Alpine Lofi'], 'menu.back': ['Lofi Worlds', 'Lofi Worlds'], 'menu.back.t': ['Về sảnh chọn thế giới (Esc)', 'Back to the world gallery (Esc)'],
  'sr.cap': ['Ski Resort — Thung lũng tuyết', 'Ski Resort — Alpine Lofi'], 'sr.sub': ['Cáp treo, dốc tuyết và những ngôi nhà gỗ', 'Gondolas, snowy slopes and timber chalets'],
  'sr.wx.cloud': ['Mây', 'Cloudy'], 'sr.wx.rain': ['Mưa', 'Rain'], 'sr.wx.snow': ['Tuyết', 'Snow'], 'sr.wx.fog': ['Sương mù', 'Fog'], 'sr.world.lab': ['Âm núi', 'Mountain'], 'sr.world.t': ['Gió thông, cáp treo, tiếng trượt tuyết… tách riêng khỏi nhạc', 'Pine wind, lifts, skis on snow… separate from the music'], 'sr.world.vol': ['Tiếng núi rừng', 'Mountain sounds'],
  'sr.reset': ['Toàn cảnh (R)', 'Overview (R)'], 'sr.watch': ['Đi theo', 'Follow'], 'sr.do': ['Trải nghiệm', 'Experience'], 'sr.exit': ['Thoát (Esc)', 'Exit (Esc)'], 'sr.close': ['Đóng', 'Close'],
  'sr.xp.pov': ['Nhìn qua mắt', 'View through their eyes'], 'sr.xp.ski': ['Trượt tuyết', 'Ski'], 'sr.xp.board': ['Trượt ván', 'Snowboard'], 'sr.xp.tube': ['Trượt phao', 'Snow tube'], 'sr.xp.walk': ['Đi bộ', 'Walk'], 'sr.xp.gondola': ['Cáp treo', 'Gondola'], 'sr.xp.cafe': ['Quán cà phê', 'Cafe'],
  'sr.help.ski': ['A/D hoặc ←/→ rẽ · W tụt sâu (nhanh) · S phanh · Space nhảy · kéo chuột nhìn quanh · Esc thoát', 'A/D or ←/→ steer · W tuck (faster) · S brake · Space hop · drag to look · Esc exit'],
  'sr.help.tube': ['A/D hoặc ←/→ nghiêng người · S phanh · kéo chuột nhìn quanh · Esc thoát', 'A/D or ←/→ lean · S drag brake · drag to look · Esc exit'],
  'sr.help.walk': ['W A S D di chuyển · Shift chạy · kéo chuột nhìn quanh · Esc thoát', 'W A S D move · Shift run · drag to look · Esc exit'], 'sr.help.pov': ['Kéo chuột để nhìn quanh · Esc quay lại', 'Drag to look around · Esc to return'],
  'sr.help.gond': ['Kéo chuột nhìn quanh · Esc thoát', 'Drag to look around · Esc exit'], 'sr.help.gondend': ['Enter: đi cáp treo xuống · Esc thoát', 'Enter: ride back down · Esc exit'], 'sr.help.cafe': ['Kéo chuột/Q E nhìn quanh · A/D đổi chỗ ngồi · Esc thoát', 'Drag or Q/E to look · A/D change seat · Esc exit'],
  'sr.gond.wait': ['Đang chờ cabin tiếp theo…', 'Waiting for the next cabin…'], 'sr.gond.mid': ['Trạm giữa núi — chờ cabin lên đỉnh…', 'Mid station — waiting for the summit cabin…'], 'sr.gond.top': ['Đã lên tới đỉnh!', 'Welcome to the summit!'], 'sr.gond.base': ['Đã về làng.', 'Back at the village.'],
  'sr.card.dest': ['Điểm đến', 'Heading to'], 'sr.act': ['Hoạt động', 'Doing'], 'sr.busy': ['Đang đi cáp treo hoặc xếp hàng', ''],
  'sr.loading': ['Đang dựng thung lũng…', 'Raising the valley…'], 'sr.l.terrain': ['Địa hình và các dốc trượt…', 'Terrain and ski runs…'], 'sr.l.world': ['Rừng thông, đá và sông hồ…', 'Pines, rocks, river and lake…'], 'sr.l.village': ['Làng, nhà gỗ, cáp treo…', 'Village, chalets, lifts…'], 'sr.l.people': ['Du khách và nhân viên…', 'Guests and staff…'], 'sr.l.done': ['Sẵn sàng', 'Ready'],
  'sr.fail': ['Trình duyệt này không hỗ trợ WebGL, nên không thể dựng thế giới 3D.', 'This browser could not start WebGL, so the 3D world cannot be shown.'],
  'sr.st.fog': ['sương mù', 'foggy'], 'sr.st.wind': ['gió mạnh', 'windy'], 'sr.st.cloud': ['nhiều mây', 'cloudy'], 'sr.st.clear': ['trời quang', 'clear'], 'sr.st.rain': ['mưa', 'rain'], 'sr.st.snow': ['tuyết rơi', 'snowing'], 'sr.hide.msg': ['Bấm H hoặc chạm 2 lần để hiện lại bảng', 'Press H or tap twice to show the panel again'],
});
const SEG = { time: 'data-time', wx: 'data-wx', season: 'data-season' };
const G = { asleep: false, last: performance.now(), autoSeason: false, seasonT: 0, tickT: -99, tickFn: null, sel: null, hov: null, follow: null, t: 0, frames: 0, errs: [] };
addEventListener('error', e => G.errs.push(String(e.message).slice(0, 200))); addEventListener('unhandledrejection', e => G.errs.push(String(e.reason).slice(0, 200)));
const globalOf = n => { try { return (0, eval)(n); } catch (e) { return undefined; } };
const LOCAL_LW = {}; for (const n of ['AU', 'YTS', 'TRACKS', 'CHIP', 'curTracks', 'trackQueue', 'trackCats', 'setCategory', 'radioRestore', 'radioPrefs', 'musicLevel', 'setPlaylist', 'setMute', 'audioInit', 'audioPlay', 'audioPause', 'nextTrack', 'setVol', 'ytLoad', 'ytOff', 'ytToggle', 'ytNext', 'ytVolume', 'setLang']) LOCAL_LW[n] = globalOf(n);
let MW = LOCAL_LW; try { if (EMBED && window.parent !== window && window.parent.LW && window.parent.LW.AU) MW = window.parent.LW; } catch (e) { MW = LOCAL_LW; }
const pref = (k, d) => { try { const o = JSON.parse(localStorage.getItem('skiresort') || '{}'); return o[k] === undefined ? d : o[k]; } catch (e) { return d; } };
function save() { try { localStorage.setItem('skiresort', JSON.stringify({ season: E.season, time: E.timeMode, wx: E.wxMode, auto: G.autoSeason })); } catch (e) { } }

// ------------------------------------------------------------------ loading card, boot in stages
const setLoad = (k, p) => { $('loadT').textContent = t(k); $('loadB').style.width = Math.round(p * 100) + '%'; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
let renderer, scene, cam, T, paths, W, B, LI, PR, E, nav, NP, OC, XP, SA, EV, LT, AT; const sizeCfg = () => { const m = innerWidth < 700 || matchMedia('(pointer:coarse)').matches; return { mobile: m, npc: m ? 170 : 250, dpr: Math.min(devicePixelRatio || 1, m ? 1.5 : 2), shadow: m ? 0.6 : 1 }; };
function getCtx() { const h = E.hour, storm = Math.max(E.precip * 0.9, E.wind > 0.8 ? E.wind * 0.7 : 0), sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, day = sm(6.8, 9.2, h) * (1 - sm(17.5, 20.5, h)); let pop = 0.1 + 0.9 * day;
  if (E.season === 'winter') pop = Math.max(pop, 0.1 + 0.42 * sm(16, 18, h) * (1 - sm(21.5, 22.8, h))); if (E.season === 'winter' || E.season === 'fall') pop = Math.max(pop, 0.1 + 0.2 * sm(17, 19, h) * (1 - sm(21, 22.5, h))); pop *= 1 - 0.4 * storm;
  return { fog: E.fog, wet: E.wet, season: E.season, hour: h, night: E.night, storm, rain: E.kind === 'rain' ? E.precip : 0, snowLine: snowLineFor(E.season, E.snowAdd * 40), pop, wind: E.wind, precip: E.precip, kind: E.kind }; }
async function boot() {
  const cfg = sizeCfg(); setLoad('sr.l.terrain', 0.05); await nextFrame();
  try { const cv = $('c'); renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !cfg.mobile, powerPreference: 'high-performance' }); } catch (e) { fail(); return; }
  renderer.setPixelRatio(cfg.dpr); renderer.outputColorSpace = THREE.SRGBColorSpace; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(45, 1, 1.5, 2600); PL.init();
  T = buildTerrain(); const terr = new THREE.Mesh(T.geo, terrainMaterial()); T.mat = terr.material; terr.receiveShadow = true; terr.castShadow = true; scene.add(terr); setLoad('sr.l.world', 0.22); await nextFrame();
  paths = buildPaths(T); W = buildWorld(T, paths, scene); setLoad('sr.l.village', 0.5); await nextFrame();
  B = buildBuildings(T, scene); LI = buildLifts(T, scene); PR = buildProps(T, paths, scene, B); E = buildEnv(T, scene, renderer, W, B, { quality: cfg.shadow }); E.lampMat = PR.lampMat; E.onSeason = s => PR.applySeason(s); setLoad('sr.l.people', 0.75); await nextFrame();
  nav = buildNav(T, paths, B, LI); NP = buildNPC(T, paths, B, LI, nav, scene, getCtx, { count: cfg.npc, cam, season: () => E.season });
  if (Q.get('proto') === 'char') window.__proto = (await import('./sr-chars.js')).placePrototypes(scene, T, 'all', NP);   // dev only: plush character prototype beside the NPCs
  OC = new OrbitCam(cam, $('c'), T); OC.obstacles = B.list;
  // initial preferences / URL
  const season = SEASONS.includes(Q.get('season')) ? Q.get('season') : pref('season', 'winter'); E.setSeason(season); { const tm = Q.get('time') || pref('time', 'auto'); E.setTime(tm); if (E.hourTarget !== null) { E.hour = E.hourTarget; E.hourTarget = null; } else if (tm === 'auto') E.hour = Q.get('hour') ? +Q.get('hour') : 10.5; const wx = Q.get('wx') || pref('wx', 'auto'); E.setWeather(wx); if (wx !== 'auto') { const w = E.tgt; E.cloud = w.cloud; E.precip = w.precip; E.fog = w.fog; E.wind = w.wind; } }
  G.autoSeason = Q.get('season') === 'auto' || (!Q.get('season') && !!pref('auto', false)); NP.init(); catchUp(season === 'winter' ? 160 : 1800); if (window.__proto) window.__proto.pin();                   // warm start: the resort is already busy on the first frame
  XP = buildXP({ OC, cam, T, NP, LI, E, W, B, scene, getCtx, actText, ui: { toast: (txt, ms) => tick(txt, true), xpHud, xpShow: showXpBar, xpEnd }, onCafe: on => SA && SA.cafe(on), statusText: () => statusText() });
  SA = buildAudio(() => MW, { E, XP, NP, LI, W, OC, cam, B, T, getCtx }); EV = buildEvents({ scene, E, PR, B, T, NP, tick, SA, getCtx, OC });
  LT = buildLights({ scene, T, B, LI, PR, E, W }); AT = buildAtmos({ scene, T, B, E, W, PR, renderer });
  NP.gears.warm(renderer, scene, cam);
  window.SR = { THREE, renderer, scene, cam, T, W, B, LI, PR, E, NP, OC, XP, SA, EV, LT, AT, nav, getCtx, G, MW: () => MW };
  initUI(); resize(); setLoad('sr.l.done', 1); await nextFrame(); $('load').classList.add('done'); G.last = performance.now(); renderer.setAnimationLoop(frame);
}
function fail() { const d = document.createElement('div'); d.id = 'fail'; d.textContent = t('sr.fail'); document.body.appendChild(d); $('load').classList.add('done'); }

// ------------------------------------------------------------------ loop
let accT = 0;
function frame(now) {
  if (G.asleep) return; let dt = Math.min(0.1, (now - G.last) / 1000); G.last = now; if (!(dt > 0)) dt = 0.016; G.t += dt; G.frames++;
  if (G.autoSeason) { G.seasonT += dt; if (G.seasonT > 150) { G.seasonT = 0; E.setSeason(SEASONS[(SEASONS.indexOf(E.season) + 1) % 4]); if (E.season !== 'winter') catchUp(1200); save(); uiRefresh(); } }
  LI.update(dt, G.t); NP.update(dt, getCtx()); EV.update(dt, G.t);
  if (G.follow) { const a = G.follow; if (a.hid) { } }
  OC.update(dt); const c = XP.cur ? cam.position : null; if (!XP.cur) { E.viewDist = OC.c.dist; E.update(dt, G.t, v3.set(OC.c.tx, OC.c.ty, OC.c.tz)); } else E.update(dt, G.t, cam.position);
  W.update(dt, G.t); LT.update(dt, G.t); AT.update(dt, G.t, cam.position); PR.update(dt, G.t, E.warm, E.season); NP.render(dt, cam.position); NP.mark(G.hov, G.sel, G.t); SA.frame(dt, G.t);
  accT += dt; if (accT > 0.25) { accT = 0; uiStatus(); updateCard(); }
  renderer.render(scene, cam);
}
const v3 = new THREE.Vector3();
function resize() { if (!renderer) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize);

// ------------------------------------------------------------------ UI
function tick(text, force) { const now = performance.now() / 1000; if (!force && now - G.tickT < 5.5) return; G.tickT = now; const el = $('ticker'); G.tickFn = typeof text === 'function' ? text : () => text; el.textContent = G.tickFn(); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
function statusText() { const sm = { clear: 'clear', cloud: 'cloud', rain: 'rain', snow: 'snow', fog: 'fog', wind: 'wind' }; let k = E.precip > 0.3 ? (E.limitY < 10 ? 'snow' : 'rain') : E.fog > 0.5 ? 'fog' : E.wind > 0.7 ? 'wind' : E.cloud > 0.55 ? 'cloud' : 'clear'; return t('sr.st.' + sm[k]); }
function uiStatus() { const h = E.hour, hh = String(Math.floor(h)).padStart(2, '0'), mm = String(Math.floor((h % 1) * 60)).padStart(2, '0'), s = `${t('season.' + E.season)} · ${hh}:${mm} · ${statusText()}`; if (G.statusHtml !== s) { G.statusHtml = s; $('status').textContent = s; } }
function uiRefresh() { for (const [k, attr] of Object.entries(SEG)) { const cur = k === 'time' ? E.timeMode : k === 'wx' ? E.wxMode : E.season; document.querySelectorAll(`[${attr}]`).forEach(b => b.setAttribute('aria-pressed', b.getAttribute(attr) === cur)); } $('autoSeason').setAttribute('aria-pressed', G.autoSeason); dockUpdate(); uiStatus(); }
// fast-forward the resort with the screen still: outside winter a season takes a few minutes to fill the bike runs and the lake (people have to reach the lifts and the shore), so the first frame and a season change show it already busy
function catchUp(n) { for (let i = 0; i < n; i++) { LI.update(0.1, G.t += 0.1); NP.update(0.1, getCtx()); } }
function setKind(kind, v) { if (kind === 'season') { G.seasonT = 0; E.setSeason(v); if (v !== 'winter') catchUp(1200); } else if (kind === 'time') E.setTime(v); else if (kind === 'wx') E.setWeather(v); save(); uiRefresh(); }
function hideUI() { document.body.classList.add('clean'); tick(t('sr.hide.msg'), true); }
function xpShow(on) { $('xpBar').hidden = !on; if (!on) { $('xpTitle').textContent = $('xpStats').textContent = $('xpHelp').textContent = ''; } }
function showXpBar(on) { xpShow(on); if (on) closeCard(); const pad = $('xpPad'); if (pad) pad.hidden = !on || !XP || !['ski', 'board', 'tube', 'walk'].includes(XP.id); }
function xpHud(title, stats, help) { $('xpTitle').textContent = title; $('xpStats').textContent = stats; $('xpHelp').textContent = help; }
function xpEnd(ag) { G.follow = null; if (ag) { G.sel = ag; openCard(ag); } }
function openCard(ag) { G.sel = ag; G.place = null; PL.ring.visible = false; $('npcWatch').hidden = false; $('npcCard').hidden = false; buildCardButtons(ag); updateCard(); }
function closeCard() { G.sel = null; G.place = null; PL.ring.visible = false; $('npcCard').hidden = true; OC.follow = null; G.followOn = false; }
function buildCardButtons(ag) {
  const row = $('npcXp'); row.textContent = ''; const list = XP.available(ag); for (const m of list) { const b = document.createElement('button'); b.textContent = t(m.key); b.dataset.xp = m.id; if (m.id === 'pov') b.className = 'pov'; b.onclick = () => startXp(ag, m.id); row.appendChild(b); }
  $('npcWatch').setAttribute('aria-pressed', !!G.followOn);
}
function updateCard() { if (G.place) { updatePlaceCard(); return; } const a = G.sel; if (!a || $('npcCard').hidden) return; $('npcName').textContent = a.name; $('npcRole').textContent = lblText(a.label); $('npcAct').textContent = (t('sr.act')) + ': ' + (a.ctrl ? t('sr.controlled') : actText(a.actKey)); $('npcDst').textContent = a.dst ? t('sr.card.dest') + ': ' + a.dst : ''; }

// ------------------------------------------------------------------ place card: click a lift station or a building for what it is and whether it is running
const PL = { ring: { visible: false, scale: { setScalar() { } }, position: { set() { } } }, init() { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9be3ff, transparent: true, opacity: 0.9, depthTest: false })); m.renderOrder = 20; m.visible = false; scene.add(m); PL.ring = m; } };
const PL_ROLE = { hotel: ['Khách sạn', 'Hotel'], cafe: ['Quán cà phê', 'Café'], restaurant: ['Nhà hàng', 'Restaurant'], shop: ['Cửa hàng', 'Shop'], chapel: ['Nhà nguyện', 'Chapel'], home: ['Nhà gỗ', 'Chalet'] };
const lg = (vi, en) => LANG.cur === 'en' ? en : vi;
// opening rule shared with the staff planner (sr-npc.js planStaff): shops and cafés are staffed 7:24-19:12, café terraces until 21:00 in winter
function placeOpen(rec, c) { if (rec.role === 'shop') return c.hour > 7.4 && c.hour < 19.2; if (rec.role === 'cafe' || rec.role === 'restaurant') return c.hour > 7.4 && c.hour < 19.2 || (c.season === 'winter' && c.hour < 21); return true; }
function pickPlace(px, py, W, H) {
  const f = cam.projectionMatrix.elements[5] * 0.5 * H; let best = null, bd = 1e9;
  for (const b of B.list) { if (!b.name) continue; const w = b.terminal ? 7 : Math.max(b.size.w, b.size.d), h = b.size.h || 4; v3.set(b.x, (b.y || T.Hs(b.x, b.z)) + h * 0.5, b.z).project(cam); if (v3.z > 1 || v3.z < -1) continue; const dist = cam.position.distanceTo(new THREE.Vector3(b.x, (b.y || 0) + h * 0.5, b.z)), rad = Math.max(16, f * w * 0.5 / dist), d = Math.hypot((v3.x * 0.5 + 0.5) * W - px, (-v3.y * 0.5 + 0.5) * H - py); if (d < rad && d / rad < bd) { bd = d / rad; best = b; } }
  return best;
}
function openPlace(b) { G.sel = null; G.place = b; $('npcCard').hidden = false; $('npcWatch').hidden = true; $('npcXp').textContent = ''; const r = (b.terminal ? 7 : Math.max(b.size.w, b.size.d)) * 0.55 + 0.6; PL.ring.scale.setScalar(r); PL.ring.position.set(b.x, T.Hs(b.x, b.z) + 0.1, b.z); PL.ring.visible = true; updatePlaceCard(); }
function updatePlaceCard() {
  const b = G.place; if (!b) return; const c = getCtx(), nm = $('npcName'), rl = $('npcRole'), ac = $('npcAct'), ds = $('npcDst');
  if (b.terminal) { const id = b.term.id, L = LI.lifts[id], q = NP.queues[id], wait = (q.bottom.length + q.top.length), aboard = L.carriers.reduce((n, k) => n + (k.occ ? k.occ.length : 0), 0), why = NP.windClosed && id === 'gB' ? lg('đóng vì gió mạnh', 'closed: strong wind') : lg('tạm đóng', 'closed');
    nm.textContent = L.name; rl.textContent = (b.term.end === 'bottom' ? lg('Ga dưới', 'Bottom station') : lg('Ga trên', 'Top station')); ac.textContent = L.closed ? why : lg('Đang chạy', 'Running'); ds.textContent = lg('Đang xếp hàng', 'Waiting') + ': ' + wait + ' · ' + lg('đang trên tuyến', 'aboard') + ': ' + aboard; }
  else { const rr = PL_ROLE[b.role] || [b.kind, b.kind], open = placeOpen(b, c); nm.textContent = b.name; rl.textContent = lg(rr[0], rr[1]); ac.textContent = b.role === 'shop' || b.role === 'cafe' || b.role === 'restaurant' ? (open ? lg('Đang mở cửa', 'Open') : lg('Đã đóng cửa', 'Closed')) : ''; const n = NP.agents.filter(a => a.inBld === b && a.hid).length + NP.agents.filter(a => !a.hid && a.mode === 'sit' && a.step && a.step.cafe === b).length; ds.textContent = b.role === 'home' || b.role === 'chapel' || b.role === 'hotel' || b.role === 'shop' || b.role === 'cafe' || b.role === 'restaurant' ? lg('Khách bên trong', 'Guests inside') + ': ' + n : ''; }
}
UI['sr.controlled'] = ['Bạn đang điều khiển', 'You are in control'];
function startXp(ag, id) { if (!XP.begin(ag, id)) { tick(LANG.cur === 'en' ? 'No free seat or cabin right now.' : 'Hiện chưa có chỗ trống.', true); return; } if (SA) SA.xp(id); }
function onClickCanvas(x, y) { if (XP.cur) return; const r = $('c').getBoundingClientRect(), a = NP.pick(x - r.left, y - r.top, cam, r.width, r.height); if (a) { openCard(a); } else { const p = pickPlace(x - r.left, y - r.top, r.width, r.height); if (p) openPlace(p); else closeCard(); } }
function onHover(x, y) { if (XP.cur) { G.hov = null; return; } const r = $('c').getBoundingClientRect(), a = NP.pick(x - r.left, y - r.top, cam, r.width, r.height); G.hov = a; $('c').classList.toggle('hover', !!a); }
function exitWorld() { save(); if (EMBED) { try { window.parent.postMessage({ lw: 'exit', world: 'skiresort', lang: LANG.cur }, '*'); return; } catch (e) { } } location.href = '../index.html'; }
function escape() { if (XP && XP.cur) { XP.end(); return; } if (G.sel || G.place) { closeCard(); return; } exitWorld(); }
function touchPad() { if (!matchMedia('(pointer:coarse)').matches) return; const pad = document.createElement('div'); pad.id = 'xpPad'; pad.hidden = true; const mk = (txt, code, cls) => { const b = document.createElement('button'); b.textContent = txt; b.className = cls || ''; const on = e => { e.preventDefault(); OC.keys[code] = true; }, off = e => { e.preventDefault(); OC.keys[code] = false; }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off); pad.appendChild(b); }; mk('◀', 'KeyA'); mk('▲', 'KeyW'); mk('▼', 'KeyS'); mk('▶', 'KeyD'); mk('⤒', 'Space', 'hop'); document.body.appendChild(pad); }
function initUI() {
  dockInit(MW, { remoteDoc: MW !== LOCAL_LW ? (() => { try { return window.parent.document; } catch (e) { return null; } })() : null, onPlay: () => SA.start(), onChange: () => uiRefresh() });
  document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { setLang(b.dataset.lang); try { if (MW !== LOCAL_LW && MW.setLang) MW.setLang(b.dataset.lang); } catch (e) { } });
  for (const [k, attr] of Object.entries(SEG)) document.querySelectorAll(`[${attr}]`).forEach(b => b.onclick = () => setKind(k, b.getAttribute(attr)));
  $('autoSeason').onclick = () => { G.autoSeason = !G.autoSeason; G.seasonT = 0; save(); uiRefresh(); };
  $('toMenu').onclick = exitWorld; $('viewReset').onclick = () => { if (!XP.cur) { OC.reset(); closeCard(); } };
  $('zin').onclick = () => { OC.t.dist = Math.max(OC.minD, OC.t.dist * 0.75); }; $('zout').onclick = () => { OC.t.dist = Math.min(OC.maxD, OC.t.dist * 1.33); };
  $('full').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); };
  $('hide').onclick = hideUI; $('npcClose').onclick = closeCard; $('xpExit').onclick = () => XP.end();
  $('npcWatch').onclick = () => { const a = G.sel; if (!a) return; G.followOn = !G.followOn; if (G.followOn) { OC.follow = () => (a.hid && a.ride ? { x: a.ride.c.x, y: a.ride.c.y, z: a.ride.c.z } : { x: a.x, y: a.y + 1.5, z: a.z }); OC.t.dist = Math.min(OC.t.dist, 70); OC.flyFrom(0.8); } else OC.follow = null; $('npcWatch').setAttribute('aria-pressed', !!G.followOn); };
  OC.onClick = onClickCanvas; OC.onHover = onHover; touchPad();
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName)) { if (e.key === 'Escape') document.activeElement.blur(); return; } const k = e.key;
    if (k === 'Escape') { e.preventDefault(); escape(); } else if (k === 'h' || k === 'H') { document.body.classList.toggle('clean'); if (document.body.classList.contains('clean')) hideUI(); } else if (k === ' ' && !XP.cur) { e.preventDefault(); $('play').click(); }
    else if (k >= '1' && k <= '4' && !XP.cur) setKind('season', SEASONS[+k - 1]); else if ((k === 'n' || k === 'N') && !XP.cur) setKind('time', E.night > 0.5 ? 'noon' : 'night'); });
  let lastTap = 0; $('c').addEventListener('pointerup', e => { if (e.pointerType === 'touch' && document.body.classList.contains('clean')) { if (performance.now() - lastTap < 350) document.body.classList.remove('clean'); lastTap = performance.now(); } });
  applyStatic(); uiRefresh();
}
window.refreshDynamicText = () => { if (!E) return; uiRefresh(); updateCard(); const tk = $('ticker'); if (tk && G.tickFn) tk.textContent = G.tickFn(); G.statusHtml = ''; uiStatus(); if (typeof ytRender === 'function') ytRender(); if (G.sel) buildCardButtons(G.sel); };
// the gallery keeps this frame alive while you browse and tells it when it is hidden/visible again
addEventListener('message', e => { const d = e.data; if (!d || !(d.lw || d.hf)) return; const k = d.lw || d.hf;
  if (k === 'sleep') { G.asleep = true; SA && SA.silence(true); save(); } else if (k === 'wake') { G.asleep = false; G.last = performance.now(); if (d.lang && d.lang !== LANG.cur) setLang(d.lang); resize(); SA && SA.silence(false); if (SA && MW.AU.playing) SA.start(); dockSyncSliders(); uiRefresh(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) G.last = performance.now(); });
boot().catch(err => { console.error(err); G.errs.push(String(err && err.stack || err).slice(0, 500)); const l = $('loadT'); if (l) l.textContent = String(err).slice(0, 160); });
