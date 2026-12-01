// Ski Resort: the people. ~250 autonomous agents (skiers, snowboarders, tubers, tourists, families, hikers, bikers, staff) living on a small plan/step state machine:
// they queue and ride the real gondola/chair carriers, ski the carved runs, walk the path network, sit in the cafes and go to bed in the hotels.
// Rendering is 12 instanced meshes. Hover/pick is done in screen space (no raycast against 3000 meshes).
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { LAYOUT } from './sr-terrain.js';
import { mulberry32, clamp, lerp, smooth, hash2, TAU, angDiff } from './sr-util.js';

const col = h => new THREE.Color(h), ni = g => (g.index ? g.toNonIndexed() : g);
function paint(g, c) { const q = ni(g); q.deleteAttribute('uv'); const a = new Float32Array(q.attributes.position.count * 3), cc = col(c); for (let i = 0; i < a.length; i += 3) { a[i] = cc.r; a[i + 1] = cc.g; a[i + 2] = cc.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; }
const NAMES = ['Mai', 'Lukas', 'Sofia', 'Haruto', 'Minh', 'Elena', 'Omar', 'Zoe', 'Tomás', 'Anika', 'Linh', 'Mateo', 'Hana', 'Noah', 'Priya', 'Jonas', 'Amelie', 'Kenji', 'Lea', 'Diego', 'Nora', 'Felix', 'Yuki', 'Ivan', 'Camille', 'Arjun', 'Greta', 'Théo', 'Bao', 'Ines', 'Oskar', 'Mina', 'Rafael', 'Sana', 'Emil', 'Thu', 'Hugo', 'Aiko', 'Lena', 'Marco', 'Kai', 'Alma', 'Viktor', 'Chloé', 'Dat', 'Ella', 'Samir', 'Ruth', 'Leo', 'Yara'];
const SKIN = [0xf0c8a0, 0xe0a878, 0xc98e63, 0xa8704a, 0x7a4e32, 0xf5d5b8], JACK = [0xd2483a, 0x2f7ec2, 0xe8b23a, 0x3a9a6a, 0xe0603a, 0x8a4ec2, 0x2cb3b0, 0xe8668c, 0xf2f2f2, 0x2c3e75, 0xa6d13a, 0xff7a1c], PANTS = [0x2c3e50, 0x3a3f4a, 0x4a3b32, 0x1f2b3a, 0x55606c, 0x6b3b3b], HAT = [0xd2483a, 0xf2f2f2, 0x2f7ec2, 0xe8b23a, 0x2a2a30, 0x3a9a6a, 0xe8668c, 0xff7a1c];
const LBL = {
  skier: ['Người trượt tuyết', 'Skier'], board: ['Người trượt ván', 'Snowboarder'], tuber: ['Trượt phao tuyết', 'Snow tuber'], tourist: ['Du khách', 'Tourist'], child: ['Bé', 'Child'], hiker: ['Người đi bộ đường dài', 'Hiker'], biker: ['Người đạp xe leo núi', 'Mountain biker'],
  operator: ['Nhân viên cáp treo', 'Lift operator'], barista: ['Nhân viên quán', 'Cafe staff'], patrol: ['Cứu hộ tuyết', 'Ski patrol'], shop: ['Chủ cửa hàng', 'Shopkeeper'], skater: ['Trượt băng', 'Ice skater'], camper: ['Người cắm trại', 'Camper'], photog: ['Nhiếp ảnh gia', 'Photographer'], guest: ['Khách quán cà phê', 'Cafe guest'], parent: ['Phụ huynh', 'Parent'] };
const ACT = {
  walk: ['Đang đi bộ', 'Walking'], toLift: ['Đang ra khu cáp treo', 'Heading to the lift'], queue: ['Đang xếp hàng', 'Waiting in the queue'], gondola: ['Đang đi cáp treo', 'Riding the gondola'], chair: ['Đang đi ghế nâng', 'Riding the chairlift'], ski: ['Đang trượt tuyết', 'Skiing'], board: ['Đang trượt ván tuyết', 'Snowboarding'], tube: ['Đang trượt phao', 'Tubing downhill'], carpet: ['Đang lên dốc bằng băng chuyền', 'Riding the carpet lift'],
  bike: ['Đang đạp xe xuống dốc', 'Mountain biking downhill'], hike: ['Đang đi bộ leo núi', 'Hiking'], cafe: ['Đang uống cà phê nóng', 'Having a hot drink'], shop: ['Đang mua sắm', 'Shopping'], photo: ['Đang chụp ảnh phong cảnh', 'Taking photos'], view: ['Đang ngắm cảnh', 'Enjoying the view'], picnic: ['Đang picnic', 'Having a picnic'], camp: ['Đang ngồi bên lửa trại', 'Sitting by the campfire'],
  skate: ['Đang trượt băng', 'Ice skating'], snowman: ['Đang đắp người tuyết', 'Building a snowman'], snowball: ['Đang ném bóng tuyết', 'Having a snowball fight'], work: ['Đang làm việc', 'On duty'], inside: ['Đang nghỉ ngơi trong nhà', 'Resting indoors'], fall: ['Vừa bị ngã!', 'Just fell over!'], plaza: ['Đang dạo quảng trường', 'Strolling the plaza'], market: ['Đang dạo chợ', 'Browsing the market'], church: ['Đang thăm nhà nguyện', 'Visiting the chapel'], lake: ['Đang dạo bên hồ', 'Walking by the lake'], controlled: ['Bạn đang điều khiển', 'You are in control'], pray: ['Đang cầu nguyện', 'Saying a prayer'] };
export const actText = (k) => { const e = ACT[k] || ACT.walk; return e[LANG.cur === 'en' ? 1 : 0]; };
export const lblText = (k) => { const e = LBL[k] || LBL.tourist; return e[LANG.cur === 'en' ? 1 : 0]; };

// ski circuits: the lifts to ride, then a named descent from the piste graph (T.pistes.routes[route].segs); alt = the lowest altitude that must
// be snowy for the circuit to run outside winter
const CIRC = {
  meadow: { grade: 'green', lifts: ['meadowChair'], route: 'meadow', alt: 18, pick: 'beg' },
  forest: { grade: 'green', lifts: ['gA'], route: 'forest', alt: 12, pick: 'beg' },
  pine: { grade: 'blue', lifts: ['gA'], route: 'pine', alt: 30, pick: 'mid' },
  eagleWest: { grade: 'blue', lifts: ['gA', 'eagleChair'], route: 'eagleWest', alt: 12, pick: 'mid' },
  park: { grade: 'park', lifts: ['parkChair'], route: 'park', alt: 30, pick: 'park' },
  eagle: { grade: 'red', lifts: ['gA', 'eagleChair'], route: 'eagle', alt: 70, pick: 'adv' },
  panorama: { grade: 'red', lifts: ['gA', 'gB'], route: 'panorama', alt: 15, pick: 'mid' },
  couloir: { grade: 'black', lifts: ['gA', 'gB'], route: 'couloir', alt: 32, pick: 'adv' },
  summit: { grade: 'black', lifts: ['gA', 'gB'], route: 'summit', alt: 105, pick: 'adv' } };
const RUN_SPEED = { green: 4.8, blue: 7.6, red: 9.6, black: 12, park: 6.8, tube: 6.2 };

export function buildNPC(T, paths, B, LI, nav, scene, getCtx, opts = {}) {
  const NP = { agents: [], byId: {}, hover: null, selected: null, rnd: mulberry32(424242), counts: {} }, L = LAYOUT, lifts = LI.lifts, rnd = NP.rnd, Hs = T.Hs, N = opts.count || 250;
  const group = new THREE.Group(); scene.add(group); NP.group = group;
  // ------------------------------------------------------------------- geometry
  const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const GEO = {
    torso: box(0.56, 0.62, 0.36, 0, 1.2, 0, 0xffffff), head: paint(new THREE.IcosahedronGeometry(0.2, 1).translate(0, 1.74, 0), 0xffffff), hat: mergeGeometries([paint(new THREE.SphereGeometry(0.235, 7, 4, 0, TAU, 0, Math.PI * 0.55).translate(0, 1.76, 0), 0xffffff), paint(new THREE.BoxGeometry(0.1, 0.1, 0.1).translate(0, 2.02, 0), 0xffffff)]),
    leg: box(0.22, 0.9, 0.26, 0, -0.45, 0, 0xffffff), arm: box(0.16, 0.6, 0.18, 0, -0.3, 0, 0xffffff),
    ski: mergeGeometries([box(0.1, 0.05, 1.6, -0.17, 0.03, 0.2, 0x2f3a46), box(0.1, 0.05, 1.6, 0.17, 0.03, 0.2, 0x2f3a46)]), board: box(0.3, 0.06, 1.5, 0, 0.04, 0, 0x2f3a46),
    tube: paint(new THREE.TorusGeometry(0.62, 0.26, 5, 10).rotateX(Math.PI / 2).translate(0, 0.28, 0), 0xffffff), pack: box(0.4, 0.5, 0.22, 0, 1.25, -0.28, 0xffffff),
    bike: mergeGeometries([paint(new THREE.TorusGeometry(0.34, 0.05, 4, 8).translate(0, 0.34, 0.55), 0x1f2428), paint(new THREE.TorusGeometry(0.34, 0.05, 4, 8).translate(0, 0.34, -0.55), 0x1f2428), box(0.06, 0.06, 1.0, 0, 0.62, 0, 0xd2483a), box(0.46, 0.05, 0.05, 0, 1.0, 0.5, 0x1f2428), box(0.05, 0.4, 0.05, 0, 0.8, 0.5, 0x1f2428)]) };
  const Mmat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const M = {}; for (const k of Object.keys(GEO)) { M[k] = new THREE.InstancedMesh(GEO[k], Mmat, N); M[k].frustumCulled = false; M[k].count = N; M[k].castShadow = ['torso', 'leg', 'ski', 'board', 'bike', 'tube'].includes(k); M[k].instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3); group.add(M[k]); }
  // two legs and two arms share one geometry each: separate instance ranges would double the draw calls, so use 2N instances with index i*2+side
  for (const k of ['leg', 'arm']) { group.remove(M[k]); M[k] = new THREE.InstancedMesh(GEO[k], Mmat, N * 2); M[k].frustumCulled = false; M[k].castShadow = k === 'leg'; M[k].instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 6).fill(1), 3); group.add(M[k]); }
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  // ------------------------------------------------------------------- roles and appearance
  const mk = (role, o = {}) => { const i = NP.agents.length, g = { id: i, role, gear: o.gear || 'none', name: NAMES[(i * 7 + (o.nm || 0)) % NAMES.length] + ' ' + String.fromCharCode(65 + ((i * 11) % 26)) + '.', x: 0, y: 0, z: 0, yaw: rnd() * TAU, scale: (o.child ? 0.72 : 0.94 + rnd() * 0.12), child: !!o.child, parent: o.parent || null, mode: 'inside', pose: 'stand', phase: rnd() * 10, spd: 0, steps: [], step: null, ring: 0, vis: false, hid: true, wsp: o.child ? 1.0 : 1.15 + rnd() * 0.35, th: i / N, skill: rnd(), c: { jack: JACK[(rnd() * JACK.length) | 0], pants: PANTS[(rnd() * PANTS.length) | 0], hat: HAT[(rnd() * HAT.length) | 0], skin: SKIN[(rnd() * SKIN.length) | 0] }, seat: 0, label: 'tourist', actKey: 'inside', dst: '', ride: null, lean: 0, roll: 0, fall: 0, t: 0, route: null, rp: 0, hasPack: rnd() < 0.35, inBld: null, ctrl: false, post: o.post || null, noct: !!o.noct, gearOn: {} };
    Object.assign(g, o); NP.agents.push(g); NP.byId[i] = g; return g; };
  const hotels = B.list.filter(b => b.role === 'hotel'), cafes = B.list.filter(b => b.seats), shops = B.list.filter(b => b.role === 'shop'), homes = B.list.filter(b => b.role === 'home'), chapel = B.list.find(b => b.role === 'chapel');
  const stations = {}; for (const [id, Lf] of Object.entries(lifts)) { const ux = Lf.ux, uz = Lf.uz; stations[id] = { bottomQ: { x: Lf.A[0] - ux * 11, z: Lf.A[1] - uz * 11 }, exit: { x: Lf.B[0] + ux * 11 - Lf.nx * 5, z: Lf.B[1] + uz * 11 - Lf.nz * 5 }, topQ: { x: Lf.B[0] + ux * 11 + Lf.nx * 5, z: Lf.B[1] + uz * 11 + Lf.nz * 5 }, bottomExit: { x: Lf.A[0] - ux * 11 + Lf.nx * 5, z: Lf.A[1] - uz * 11 + Lf.nz * 5 }, back: { x: -ux, z: -uz } }; }
  const Q = {}; for (const id of Object.keys(lifts)) Q[id] = { bottom: [], top: [] }; NP.queues = Q;
  // staff
  const post = (role, x, z, face, o = {}) => { const g = mk(role, { post: { x, z, face }, ...o }); g.label = role; g.c.jack = role === 'operator' ? 0xd2483a : role === 'barista' ? 0xf2f2f2 : role === 'patrol' ? 0xd2483a : 0x3a9a6a; g.c.hat = role === 'operator' ? 0xff7a1c : role === 'patrol' ? 0xf2f2f2 : 0x2a2a30; g.x = x; g.z = z; g.y = Hs(x, z); g.yaw = face; return g; };
  for (const [id, s] of Object.entries(stations)) post('operator', s.bottomQ.x + 5 * s.back.z * 0 + 1.5, s.bottomQ.z + 3, Math.atan2(-s.back.x, -s.back.z), { lift: id });
  for (const c of cafes) for (let k = 0; k < (c.size.w > 14 ? 2 : 1); k++) { const cc = Math.cos(c.face), ss = Math.sin(c.face), lx = -c.size.w / 2 + 3.2 + k * 1.6, lz = -c.size.d / 2 + 2.0; post('barista', c.x + lx * cc + lz * ss, c.z - lx * ss + lz * cc, c.face, { cafe: c, inBld: c, noct: true }); }
  for (const s of shops.slice(0, 4)) post('shop', s.door.x, s.door.z, s.face + Math.PI, { noct: true });
  post('patrol', stations.gB.exit.x, stations.gB.exit.z, 0); post('patrol', -50, 36, 2);
  const nStaff = NP.agents.length;
  // visitors
  const nFam = 26, nCasual = 48, nSport = N - nStaff - nFam * 2 - nCasual;
  for (let i = 0; i < nSport; i++) { const g = mk('sporty', { pref: rnd() }); g.hat = 1; }
  for (let i = 0; i < nCasual; i++) mk('casual', {});
  for (let i = 0; i < nFam; i++) { const p = mk('parent', {}); const c = mk('child', { child: true, parent: p }); p.kid = c; }
  while (NP.agents.length < N) mk('casual', {});
  // ------------------------------------------------------------------- helpers
  const ctx = () => getCtx();
  const hotelFor = ag => hotels[ag.id % hotels.length] || hotels[0];
  const rr = (a, b) => a + rnd() * (b - a);
  const place = ag => { ag.y = Hs(ag.x, ag.z); };
  function snowAt(x, z, c) { return c.season === 'winter' || Hs(x, z) > c.snowLine; }
  const walkTo = (to, o = {}) => ({ t: 'walk', to, ...o });
  const doorOf = b => b.door;
  const labelStep = (ag, st) => { ag.actKey = st.act || ag.actKey; ag.dst = st.dst || ''; };
  const plazaPt = () => { const a = rnd() * TAU, r = 4 + rnd() * 12; return { x: L.plaza.x + Math.cos(a) * r * 1.2, z: L.plaza.z + Math.sin(a) * r * 0.8 }; };
  const dstOfPoi = (n) => n;
  // ------------------------------------------------------------------- plan generation
  function circuitAvail(c, name) { const C = CIRC[name]; return c.season === 'winter' ? true : C.alt > c.snowLine + 6; }
  function planSport(ag, c) {
    const S = [], hr = c.hour, night = c.night > 0.5;
    const winter = c.season === 'winter', gearSki = ag.pref < 0.5;
    const snowOK = Object.keys(CIRC).filter(n => circuitAvail(c, n) && (!night || (n === 'park' || n === 'meadow')));
    const wsAct = ag.pref;                                                          // a stable preference per person
    let kind;
    if (winter || (snowOK.length && wsAct < (c.season === 'spring' ? 0.45 : c.season === 'fall' ? 0.15 : 0.12) && !night)) kind = 'snow';
    else if (c.season === 'spring' && wsAct < 0.62 && !night) kind = 'tube';
    else if (c.season === 'summer' && wsAct < 0.55 && !night) kind = 'bike'; else if (!night) kind = c.season === 'fall' && wsAct > 0.75 ? 'photo' : 'hike'; else kind = 'night';
    if (kind === 'tube' && c.season === 'winter') kind = 'snow';
    if (kind === 'snow' && !snowOK.length) kind = 'hike';
    if (kind === 'snow') {
      ag.gear = gearSki ? 'ski' : 'board'; ag.label = gearSki ? 'skier' : 'board'; const names = snowOK; let w = names.map(n => { const C = CIRC[n]; const f = C.pick === 'beg' ? (1 - ag.skill) * 1.4 : C.pick === 'park' ? (ag.pref > 0.25 && ag.pref < 0.4 || !gearSki ? 1.2 : 0.3) : C.pick === 'adv' ? ag.skill * 1.2 : 0.7; return 0.1 + f; }); let r = rnd() * w.reduce((a, b) => a + b, 0), pick = names[0]; for (let i = 0; i < names.length; i++) { r -= w[i]; if (r <= 0) { pick = names[i]; break; } }
      const C = CIRC[pick]; const nearMid = Math.hypot(ag.x - L.gondola.mid[0], ag.z - L.gondola.mid[1]) < 48; const route = T.pistes.routes[C.route].segs, runsNow = winter ? route : (pick === 'summit' ? ['summit'] : route); for (let rep = 0; rep < 2; rep++) { for (const lid of C.lifts) { if (lid === 'gA' && nearMid) continue; S.push({ t: 'ride', lift: lid, act: lifts[lid].type === 'gondola' ? 'gondola' : 'chair', dst: lifts[lid].name }); } for (const rid of runsNow) { S.push({ t: 'ski', run: rid, act: gearSki ? 'ski' : 'board', dst: T.runs[rid].name }); } if (C.lifts.length > 1) break; }
      if (rnd() < 0.22) { const cf = cafes[(rnd() * 2) | 0]; S.push(walkTo(cf.door, { act: 'walk', dst: cf.name }), { t: 'cafe', cafe: cf, dur: rr(50, 120), act: 'cafe', dst: cf.name }); }
    } else if (kind === 'night') { ag.gear = 'none'; ag.label = 'tourist'; S.push(...planCasualNight(ag, c)); }
    else if (kind === 'tube') { ag.gear = 'tube'; ag.label = 'tuber'; for (let rep = 0; rep < 3; rep++) S.push({ t: 'carpet', act: 'carpet', dst: 'Tubing Lane' }, { t: 'tube', run: 'tube', act: 'tube', dst: 'Tubing Lane' }); }
    else if (kind === 'bike') { ag.gear = 'bike'; ag.label = 'biker'; S.push({ t: 'ride', lift: 'gA', act: 'gondola', dst: lifts.gA.name }, walkTo({ x: L.gondola.mid[0] + 2, z: L.gondola.mid[1] + 14 }, { act: 'walk', dst: 'Mid Station' }), { t: 'bike', path: 'bike', act: 'bike', dst: 'Base Village' }); if (rnd() < 0.4) S.push({ t: 'bike', path: 'bike2', act: 'bike', dst: 'Forest loop', rev: false }); S.push(walkTo({ x: L.gondola.bottom[0] + 6, z: L.gondola.bottom[1] + 12 }, { act: 'toLift', dst: 'Gondola Base' })); }
    else if (kind === 'photo') { ag.gear = 'none'; ag.label = 'photog'; const vp = L.viewpoints[(rnd() * 3) | 0]; S.push(walkTo({ x: vp.x + rr(-1.5, 1.5), z: vp.z + rr(-1.5, 1.5) }, { act: 'walk', dst: vp.name }), { t: 'idle', dur: rr(30, 70), pose: 'photo', act: 'photo', dst: vp.name, face: Math.atan2(-vp.x * 0.3, -vp.z - 80) + Math.PI }, walkTo(plazaPt(), { act: 'walk', dst: 'Plaza' })); }
    else { ag.gear = 'none'; ag.label = 'hiker'; const trails = ['hike', 'viewW', 'forest', 'lakeTrail', 'bridge']; const tn = trails[(rnd() * trails.length) | 0], P = paths[tn], far = P.at(P.len * (0.55 + rnd() * 0.4)); S.push(walkTo({ x: far.x, z: far.z }, { act: 'hike', dst: tn === 'viewW' ? 'West Viewpoint' : tn === 'forest' ? 'Forest trail' : tn === 'bridge' ? 'River Bridge' : tn === 'lakeTrail' ? 'Lake shore' : 'Valley trail' }), { t: 'idle', dur: rr(14, 36), pose: rnd() < 0.5 ? 'look' : 'photo', act: 'view', dst: '' }, walkTo(plazaPt(), { act: 'walk', dst: 'Plaza' })); }
    return S;
  }
  function planCasualNight(ag, c) { const S = []; const r = rnd(); if (r < 0.4) { const cf = cafes[(rnd() * cafes.length) | 0]; S.push(walkTo(cf.door, { act: 'walk', dst: cf.name }), { t: 'cafe', cafe: cf, dur: rr(70, 160), act: 'cafe', dst: cf.name }); } else if (c.season === 'winter' && r < 0.7) { S.push(walkTo({ x: L.rink.x + rr(-5, 5), z: L.rink.z + rr(-5, 5) }, { act: 'walk', dst: 'Ice rink' }), { t: 'skate', dur: rr(40, 90), act: 'skate', dst: 'Ice rink' }); } else { S.push(walkTo(plazaPt(), { act: c.season === 'winter' || c.season === 'fall' ? 'market' : 'plaza', dst: c.season === 'winter' ? 'Christmas market' : 'Plaza' }), { t: 'idle', dur: rr(10, 30), pose: 'look', act: c.season === 'winter' || c.season === 'fall' ? 'market' : 'plaza' }); } return S; }
  function planCasual(ag, c, fam) {
    const S = [], bad = c.storm > 0.55 || c.rain > 0.5; ag.gear = 'none'; ag.label = fam ? 'parent' : 'tourist'; const night = c.night > 0.5;
    if (night) return planCasualNight(ag, c);
    const w = { plaza: 2.4, shop: 1.6, cafe: 2.0, gondola: bad ? 0 : 2.6, view: bad ? 0 : 1.4, lake: bad || c.season === 'winter' ? 0 : 1.2, church: 0.5, skate: c.season === 'winter' ? 1.5 : 0, snow: (c.season === 'winter' || c.season === 'spring') && !bad ? 1.5 : 0, picnic: bad || c.season === 'winter' || c.season === 'fall' ? 0 : 1.2, camp: c.season === 'summer' || c.season === 'fall' ? 0.6 : 0, tube: (c.season === 'winter' || c.season === 'spring') && !bad ? (fam ? 2.2 : 0.9) : 0 };
    let tot = 0; for (const k in w) tot += w[k]; let r = rnd() * tot, kind = 'plaza'; for (const k in w) { r -= w[k]; if (r <= 0) { kind = k; break; } }
    if (kind === 'plaza') { const p = plazaPt(); S.push(walkTo(p, { act: c.season === 'winter' ? 'market' : 'plaza', dst: c.season === 'winter' ? 'Christmas market' : 'Plaza' }), { t: 'idle', dur: rr(8, 22), pose: 'look', act: c.season === 'winter' || c.season === 'fall' ? 'market' : 'plaza' }); const q = plazaPt(); S.push(walkTo(q, { act: 'plaza', dst: 'Plaza' })); }
    else if (kind === 'shop') { const s = shops[(rnd() * shops.length) | 0]; S.push(walkTo(s.door, { act: 'walk', dst: s.name }), { t: 'enter', bld: s, dur: rr(20, 55), act: 'shop', dst: s.name }); }
    else if (kind === 'cafe') { const cf = cafes[(rnd() * (bad ? 2 : 3)) % cafes.length | 0]; S.push(walkTo(cf.door, { act: 'walk', dst: cf.name }), { t: 'cafe', cafe: cf, dur: rr(60, 150), act: 'cafe', dst: cf.name }); }
    else if (kind === 'gondola') { S.push({ t: 'ride', lift: 'gA', act: 'gondola', dst: lifts.gA.name }, walkTo({ x: L.gondola.mid[0] - 6, z: L.gondola.mid[1] + 16 }, { act: 'view', dst: 'Mid Station' }), { t: 'idle', dur: rr(8, 16), pose: 'photo', act: 'photo' }); if (rnd() < 0.7) { S.push({ t: 'ride', lift: 'gB', act: 'gondola', dst: lifts.gB.name }, walkTo({ x: L.gondola.top[0] + 6, z: L.gondola.top[1] - 8 }, { act: 'view', dst: 'Summit Terrace' }), { t: 'idle', dur: rr(14, 30), pose: 'photo', act: 'photo', dst: 'Summit Terrace' }); if (rnd() < 0.5) { const sr = B.extras.summit; S.push(walkTo(sr.door, { act: 'walk', dst: sr.name }), { t: 'cafe', cafe: sr, dur: rr(70, 140), act: 'cafe', dst: sr.name }); } S.push({ t: 'ride', lift: 'gB', dir: 'down', act: 'gondola', dst: lifts.gB.name }); } S.push({ t: 'ride', lift: 'gA', dir: 'down', act: 'gondola', dst: lifts.gA.name }); }
    else if (kind === 'view') { const vp = L.viewpoints[1 + ((rnd() * 2) | 0) % 2]; S.push(walkTo({ x: vp.x + rr(-2, 2), z: vp.z + rr(-2, 2) }, { act: 'walk', dst: vp.name }), { t: 'idle', dur: rr(16, 40), pose: 'photo', act: 'photo', dst: vp.name }); }
    else if (kind === 'lake') { const q = paths.lakeTrail.at(paths.lakeTrail.len * rr(0.5, 1)); S.push(walkTo({ x: q.x, z: q.z }, { act: 'lake', dst: 'Lake shore' }), { t: 'idle', dur: rr(14, 30), pose: 'look', act: 'view', dst: 'Lake' }); }
    else if (kind === 'church') { S.push(walkTo(chapel.door, { act: 'walk', dst: chapel.name }), { t: 'enter', bld: chapel, dur: rr(20, 50), act: 'church', dst: chapel.name }); }
    else if (kind === 'skate') { S.push(walkTo({ x: L.rink.x + rr(-6, 6), z: L.rink.z + rr(-6, 6) }, { act: 'walk', dst: 'Ice rink' }), { t: 'skate', dur: rr(50, 110), act: 'skate', dst: 'Ice rink' }); }
    else if (kind === 'snow') { const sm = [[-14, 62], [16, 66], [28, 70]][(rnd() * 3) | 0]; if (rnd() < 0.5) S.push(walkTo({ x: sm[0] + 2, z: sm[1] + 2 }, { act: 'walk', dst: 'Snowman spot' }), { t: 'idle', dur: rr(25, 60), pose: 'snowman', act: 'snowman' }); else S.push(walkTo({ x: sm[0] + 2, z: sm[1] + 2 }, { act: 'walk', dst: 'Snow field' }), { t: 'idle', dur: rr(25, 50), pose: 'snowball', act: 'snowball' }); }
    else if (kind === 'picnic') { const i = (rnd() * 3) | 0, p = L.picnic[i]; S.push(walkTo({ x: p.x + 2, z: p.z + 2 }, { act: 'walk', dst: 'Picnic area' }), { t: 'idle', dur: rr(40, 100), pose: 'sit', act: 'picnic', dst: 'Picnic area' }); }
    else if (kind === 'camp') { const cp = L.camp, a = rnd() * TAU; S.push(walkTo({ x: cp.x + Math.cos(a) * 2.8, z: cp.z + Math.sin(a) * 2.8 }, { act: 'walk', dst: 'Campsite' }), { t: 'idle', dur: rr(40, 100), pose: 'sit', act: 'camp', dst: 'Campsite', face: a + Math.PI }); }
    else if (kind === 'tube') { ag.gear = 'tube'; ag.label = fam ? 'parent' : 'tuber'; for (let rep = 0; rep < 2; rep++) S.push({ t: 'carpet', act: 'carpet', dst: 'Tubing Lane' }, { t: 'tube', run: 'tube', act: 'tube', dst: 'Tubing Lane' }); }
    return S;
  }
  function planStaff(ag, c) { const open = c.hour > 7.4 && c.hour < 19.2 || (c.season === 'winter' && c.hour < 21 && ag.cafe); if (ag.noct ? c.hour > 7.4 && c.hour < 22 : open && ag.role !== 'patrol' || (ag.role === 'patrol' && c.hour > 7.4 && c.hour < 17.4)) return [{ t: 'work', dur: rr(30, 70), act: 'work', dst: '' }]; return [{ t: 'hold', dur: 8, act: 'inside' }]; }
  function planHome(ag, c) { const h = hotelFor(ag); return [walkTo(h.door, { act: 'walk', dst: h.name }), { t: 'enter', bld: h, dur: 30 + rnd() * 20, hold: true, act: 'inside', dst: h.name }]; }
  function plan(ag) {
    const c = ctx(); let S;
    if (ag.role === 'operator' || ag.role === 'barista' || ag.role === 'shop' || ag.role === 'patrol') S = planStaff(ag, c);
    else if (ag.role === 'child') S = [];                                         // follows its parent
    else { const pop = c.pop; if (ag.th >= pop) S = ag.mode === 'inside' ? [{ t: 'hold', dur: 6, act: 'inside' }] : planHome(ag, c); else if (ag.mode === 'inside' && ag.holdHome) S = [{ t: 'out', bld: hotelFor(ag) }]; else S = ag.role === 'sporty' ? planSport(ag, c) : planCasual(ag, c, ag.role === 'parent'); }
    ag.steps = S;
  }
  // ------------------------------------------------------------------- step execution
  const wp = (ag, pts) => { ag.route = pts; ag.rp = 0; ag.mode = 'walk'; };
  function walkRoute(ag, to) { const d = Math.hypot(to.x - ag.x, to.z - ag.z); wp(ag, d < 24 ? [[to.x, to.z]] : nav.route(ag, to)); }
  function begin(ag, st) {
    ag.step = st; labelStep(ag, st); ag.t = 0; ag.hid = false;
    switch (st.t) {
      case 'walk': ag.pose = 'walk'; walkRoute(ag, st.to); break;
      case 'idle': ag.mode = 'idle'; ag.pose = st.pose || 'stand'; ag.t = st.dur; if (st.face !== undefined) ag.faceTo = st.face; else ag.faceTo = ag.yaw + rr(-0.8, 0.8); break;
      case 'work': ag.mode = 'idle'; ag.pose = 'work'; ag.t = st.dur; ag.faceTo = ag.post ? ag.post.face : ag.yaw; break;
      case 'hold': ag.mode = 'inside'; ag.t = st.dur; ag.hid = true; ag.pose = 'stand'; ag.actKey = 'inside'; break;
      case 'enter': ag.mode = 'inside'; ag.t = st.dur; ag.hid = true; ag.inBld = st.bld; ag.holdHome = !!st.hold; break;
      case 'out': ag.hid = false; ag.x = st.bld.door.x; ag.z = st.bld.door.z; place(ag); ag.holdHome = false; ag.mode = 'idle'; ag.t = 0.1; ag.pose = 'stand'; break;
      case 'cafe': { const b = st.cafe, free = b.seats.map((s, i) => i).filter(i => !(b.used || (b.used = {}))[i]); if (!free.length) { ag.mode = 'inside'; ag.hid = true; ag.t = st.dur * 0.4; ag.inBld = b; break; } const si = free[(rnd() * free.length) | 0]; b.used[si] = ag.id; ag.seat = si; ag.seatB = b; const s = b.seats[si]; ag.mode = 'sit'; ag.x = s.x; ag.z = s.z; ag.y = s.y - 0.15; ag.yaw = s.face; ag.pose = 'sit'; ag.t = st.dur; ag.hid = false; ag.sitY = s.y; break; }
      case 'ride': { const Lf = lifts[st.lift]; ag.stage = 0; const dir = st.dir || 'up'; ag.rdir = dir; const anchor = dir === 'up' ? stations[st.lift].bottomQ : stations[st.lift].topQ; ag.anchor = anchor; ag.pose = 'walk'; walkRoute(ag, anchor); break; }
      case 'ski': { const r = T.runs[st.run]; ag.stage = 0; ag.pose = 'walk'; const p0 = r.path.at(2); walkRoute(ag, { x: p0.x, z: p0.z }); ag.sd = 0; ag.vel = 1.2; ag.lat = 0; ag.latPh = rnd() * 6; break; }
      case 'tube': { const r = T.runs[st.run]; ag.stage = 0; ag.pose = 'walk'; const p0 = r.path.at(2); walkRoute(ag, { x: p0.x, z: p0.z }); ag.sd = 0; ag.vel = 0.8; ag.lat = 0; ag.latPh = rnd() * 6; break; }
      case 'bike': { const P = paths[st.path]; ag.stage = 0; ag.pose = 'walk'; const q = P.at(1); walkRoute(ag, { x: q.x, z: q.z }); ag.sd = 0; ag.vel = 2; ag.lat = 0; break; }
      case 'carpet': { const cp = LI.carpet; ag.stage = 0; ag.pose = 'walk'; const q = { x: cp.A[0] - cp.ux * 6, z: cp.A[1] - cp.uz * 6 }; ag.anchor = q; walkRoute(ag, q); break; }
      case 'skate': ag.mode = 'skate'; ag.pose = 'skate'; ag.t = st.dur; ag.sa = rnd() * TAU; ag.sdir = rnd() < 0.5 ? 1 : -1; ag.sr = rr(3, L.rink.r - 2); break;
      default: ag.mode = 'idle'; ag.t = 1;
    }
  }
  function finish(ag) { ag.step = null; const n = ag.steps.shift(); if (n) begin(ag, n); else { plan(ag); const m = ag.steps.shift(); if (m) begin(ag, m); else { ag.mode = 'idle'; ag.t = 2; ag.pose = 'stand'; } } }
  const heading = (ag, dx, dz, dt, rate = 8) => { if (dx * dx + dz * dz < 1e-6) return; const a = Math.atan2(dx, dz); ag.yaw += angDiff(ag.yaw, a) * (1 - Math.exp(-dt * rate)); };
  function updateWalk(ag, dt, c) {
    const r = ag.route; if (!r || ag.rp >= r.length) { ag.spd = 0; stepArrive(ag); return; }
    const tx = r[ag.rp][0], tz = r[ag.rp][1]; let dx = tx - ag.x, dz = tz - ag.z; const d = Math.hypot(dx, dz), slope = T.normalAt(ag.x, ag.z).y;
    let sp = ag.wsp * (ag.step && ag.step.run ? 1.4 : 1) * (c.storm > 0.6 ? 1.15 : 1) * (0.7 + 0.3 * slope) * (snowAt(ag.x, ag.z, c) && c.season !== 'winter' ? 0.85 : 1); if (ag.hurry) sp *= 1.3;
    const mv = Math.min(d, sp * dt); if (d > 1e-4) { ag.x += dx / d * mv; ag.z += dz / d * mv; } heading(ag, dx, dz, dt); ag.spd = sp; ag.phase += sp * dt * 2.3; place(ag); if (d < 0.35 || (ag.rp < r.length - 1 && d < 1.4)) ag.rp++;
    if (ag.rp >= r.length) { ag.spd = 0; stepArrive(ag); }
  }
  function stepArrive(ag) {
    const st = ag.step; if (!st) { finish(ag); return; }
    if (st.t === 'walk') { finish(ag); return; }
    if (st.t === 'ride' && ag.stage === 0) { ag.stage = 1; ag.mode = 'queue'; ag.pose = 'stand'; const q = Q[st.lift][ag.rdir === 'down' ? 'top' : 'bottom']; q.push(ag); ag.actKey = 'queue'; return; }
    if (st.t === 'ride' && ag.stage === 3) { finish(ag); return; }
    if (st.t === 'ski' || st.t === 'tube') { if (ag.stage === 0) { ag.stage = 1; ag.mode = st.t === 'ski' ? 'ski' : 'tube'; ag.pose = st.t === 'ski' ? (ag.gear === 'board' ? 'board' : 'ski') : 'tube'; ag.sd = 0; ag.actKey = st.act; } else finish(ag); return; }
    if (st.t === 'bike') { if (ag.stage === 0) { ag.stage = 1; ag.mode = 'bike'; ag.pose = 'bike'; ag.sd = 0; } else finish(ag); return; }
    if (st.t === 'carpet') { if (ag.stage === 0) { ag.stage = 1; ag.mode = 'queue'; ag.pose = 'stand'; (NP.carpetQ = NP.carpetQ || []).push(ag); ag.actKey = 'queue'; } else if (ag.stage === 3) finish(ag); return; }
    finish(ag);
  }
  // ---- follow a run centre line downhill
  function updateRun(ag, dt, c, tube) {
    const st = ag.step, r = T.runs[st.run], len = r.path.len, g = RUN_SPEED[r.grade] * (tube ? 0.9 : 1), near = ag.sd / len;
    const target = g * (0.6 + 0.5 * ag.skill) * (ag.child ? 0.7 : 1) * (c.storm > 0.7 ? 0.8 : 1) * (1 - smooth(0.92, 1, near) * 0.9) * (snowAt(ag.x, ag.z, c) ? 1 : 0.35);
    ag.vel += (target - ag.vel) * (1 - Math.exp(-dt * 0.7)); ag.sd += ag.vel * dt; if (!tube && c.season !== 'winter' && ag.sd > 14 && !snowAt(ag.x, ag.z, c)) { ag.mode = 'walk'; ag.stage = 2; ag.pose = 'walk'; ag.spd = 0; ag.steps.unshift(walkTo({ x: L.gondola.mid[0] - 6, z: L.gondola.mid[1] + 14 }, { act: 'walk', dst: 'Mid Station' })); finish(ag); return; } if (ag.sd >= len - 3) { ag.mode = 'walk'; ag.stage = 2; ag.pose = 'walk'; ag.spd = 0; finish(ag); return; }
    const q = r.path.at(ag.sd), l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l; const wob = tube ? 0.18 : (ag.gear === 'board' ? 0.34 : 0.27); ag.latPh += dt * ag.vel * (tube ? 0.12 : 0.17);
    const inPark = !tube && r.grade === 'park' && T.park && T.park.active, tl = inPark ? T.park.lanes[ag.id % 2 ? 'jump' : 'jib'] + Math.sin(ag.latPh) * 0.25 : Math.sin(ag.latPh) * r.w * wob + (ag.id % 5 - 2) * r.w * 0.05; const px = ag.x, pz = ag.z; ag.lat += (tl - ag.lat) * (1 - Math.exp(-dt * 2.4));
    ag.x = q.x + nx * ag.lat; ag.z = q.z + nz * ag.lat; place(ag); if (inPark) ag.y = T.park.groundY(ag.x, ag.z); heading(ag, ag.x - px + 1e-6 * q.dx, ag.z - pz + 1e-6 * q.dz, dt, 6); const turn = Math.cos(ag.latPh) * 0.17 * ag.vel * 0.1; ag.roll += (turn * 2.2 - ag.roll) * (1 - Math.exp(-dt * 5)); ag.spd = ag.vel;
    if (!tube && ag.vel > 8 && rnd() < dt * 0.0016 * (1.4 - ag.skill)) { ag.mode = 'fall'; ag.fall = 2.6; ag.pose = 'fall'; ag.actKey = 'fall'; }
    if (tube) ag.spin = (ag.spin || 0) + dt * 0.5 * Math.sin(ag.latPh * 0.7);
  }
  function updateBike(ag, dt, c) {
    const st = ag.step, P = paths[st.path], len = P.len, slope = clamp((Hs(P.at(ag.sd).x, P.at(ag.sd).z) - Hs(P.at(Math.min(len, ag.sd + 6)).x, P.at(Math.min(len, ag.sd + 6)).z)) / 6, -0.2, 0.5);
    const target = 3.5 + slope * 16 + ag.skill * 2; ag.vel += (target - ag.vel) * (1 - Math.exp(-dt * 0.8)); ag.sd += ag.vel * dt; if (ag.sd >= len - 2) { ag.mode = 'walk'; ag.stage = 2; finish(ag); return; }
    const q = P.at(ag.sd), px = ag.x, pz = ag.z, l = Math.hypot(q.dx, q.dz) || 1; ag.x = q.x + (-q.dz / l) * Math.sin(ag.sd * 0.08) * 0.5; ag.z = q.z + (q.dx / l) * Math.sin(ag.sd * 0.08) * 0.5; place(ag); heading(ag, ag.x - px, ag.z - pz, dt, 6); ag.spd = ag.vel; ag.phase += ag.vel * dt * 1.4; ag.roll += (Math.sin(ag.sd * 0.08) * 0.12 - ag.roll) * (1 - Math.exp(-dt * 4));
  }
  // ---- lifts
  const seatPos = (Lf, c, ag, out) => { const n = c.occ.indexOf(ag); out.x = c.x; out.z = c.z; out.y = c.y; if (Lf.type === 'chair') { const k = n - (Lf.cap - 1) / 2, rx = c.hz, rz = -c.hx; out.x += rx * k * 0.95; out.z += rz * k * 0.95; } return out; };
  const tp = {};
  function updateLifts(dt) {
    for (const [id, Lf] of Object.entries(lifts)) { const q = Q[id], st = stations[id];
      for (const c of Lf.carriers) {
        const prev = c.prev === undefined ? c.u : c.prev;
        // arrivals
        if (c.occ.length) for (let i = c.occ.length - 1; i >= 0; i--) { const ag = c.occ[i], r = ag.ride; if (!r) { c.occ.splice(i, 1); continue; } const upEnd = r.dir === 'up' && c.u >= Lf.len - 3 && c.u < Lf.len + 2, downEnd = r.dir === 'down' && (c.u < prev || c.u >= 2 * Lf.len - 2); if (upEnd || downEnd) { c.occ.splice(i, 1); ag.ride = null; ag.mode = 'walk'; ag.pose = 'walk'; ag.hid = false; ag.stage = 3; const ex = upEnd ? st.exit : st.bottomExit; ag.x = (upEnd ? Lf.B[0] : Lf.A[0]) + (ex.x - (upEnd ? Lf.B[0] : Lf.A[0])) * 0.55; ag.z = (upEnd ? Lf.B[1] : Lf.A[1]) + (ex.z - (upEnd ? Lf.B[1] : Lf.A[1])) * 0.55; place(ag); wp(ag, [[ex.x, ex.z]]); ag.actKey = ag.step ? ag.step.act : 'walk'; if (ag.kid) releaseKid(ag); } }
        c.prev = c.u;
        // boarding
        if (q.bottom.length && Lf.boardable(c)) while (c.occ.length < Lf.cap && q.bottom.length) { const ag = q.bottom[0]; if (Math.hypot(ag.x - st.bottomQ.x, ag.z - st.bottomQ.z) > 4.2) break; q.bottom.shift(); board(Lf, c, ag, 'up'); }
        if (q.top.length && c.u > Lf.len + 2 && c.u < Lf.len + Lf.boardLen + 3 && c.occ.length < Lf.cap) while (c.occ.length < Lf.cap && q.top.length) { const ag = q.top[0]; if (Math.hypot(ag.x - st.topQ.x, ag.z - st.topQ.z) > 4.2) break; q.top.shift(); board(Lf, c, ag, 'down'); }
      } }
  }
  function board(Lf, c, ag, dir) { ag.ride = { lift: Lf, c, dir }; ag.mode = 'ride'; c.occ.push(ag); ag.pose = Lf.type === 'chair' ? 'sit' : 'stand'; ag.hid = Lf.type === 'gondola'; ag.actKey = Lf.type === 'gondola' ? 'gondola' : 'chair'; if (ag.kid && c.occ.length < Lf.cap) { const k = ag.kid; k.ride = { lift: Lf, c, dir }; k.mode = 'ride'; c.occ.push(k); k.pose = ag.pose; k.hid = ag.hid; } }
  function releaseKid(p) { const k = p.kid; if (!k || !k.ride) return; const c = k.ride.c, i = c.occ.indexOf(k); if (i >= 0) c.occ.splice(i, 1); k.ride = null; k.mode = 'follow'; k.hid = false; k.x = p.x; k.z = p.z; place(k); }
  function updateQueue(ag, dt) {
    const st = ag.step; let list, anc;
    if (st.t === 'carpet') { list = NP.carpetQ; anc = ag.anchor; } else { const id = st.lift; list = Q[id][ag.rdir === 'down' ? 'top' : 'bottom']; anc = ag.anchor; const s = stations[id]; ag.qback = s.back; }
    const i = list.indexOf(ag), back = ag.qback || { x: 0, z: 1 }, sx = ag.rdir === 'down' ? -back.x : back.x, sz = ag.rdir === 'down' ? -back.z : back.z;
    if (i < 0) return; const tx = anc.x + sx * i * 0.95 + (-sz) * ((i % 2) * 0.7 - 0.35), tz = anc.z + sz * i * 0.95 + sx * ((i % 2) * 0.7 - 0.35), dx = tx - ag.x, dz = tz - ag.z, d = Math.hypot(dx, dz);
    if (d > 0.05) { const mv = Math.min(d, 1.1 * dt); ag.x += dx / d * mv; ag.z += dz / d * mv; ag.pose = 'walk'; ag.phase += dt * 3; place(ag); } else ag.pose = ag.fidget ? 'look' : 'stand'; heading(ag, -sx, -sz, dt, 3);
    if (st.t === 'carpet' && i === 0 && d < 0.4) { list.shift(); ag.mode = 'carpet'; ag.cs = 0; ag.pose = 'stand'; ag.actKey = 'carpet'; }
  }
  function updateCarpet(ag, dt) { const cp = LI.carpet; ag.cs += cp.speed * dt; const q = cp.at(clamp(ag.cs, 0, cp.len)); ag.x = q.x + 0.3 * ((ag.id % 3) - 1); ag.z = q.z; ag.y = q.y; heading(ag, cp.ux, cp.uz, dt, 4); ag.pose = 'stand'; ag.spd = 0; if (ag.cs >= cp.len) { ag.mode = 'walk'; ag.stage = 3; ag.x = cp.B[0] + cp.ux * 3; ag.z = cp.B[1] + cp.uz * 3; wp(ag, [[ag.x + cp.ux * 4, ag.z + cp.uz * 4]]); } }
  // ------------------------------------------------------------------- per-frame update
  const sp = { x: 0, y: 0, z: 0 };
  function updateAgent(ag, dt, c) {
    ag.fidget = (ag.phase * 0.3 | 0) % 5 === 0;
    if (ag.ctrl) return;
    if (ag.role === 'child' && ag.parent) { updateKid(ag, dt, c); return; }
    switch (ag.mode) {
      case 'walk': updateWalk(ag, dt, c); break;
      case 'idle': ag.t -= dt; ag.spd = 0; if (ag.faceTo !== undefined) ag.yaw += angDiff(ag.yaw, ag.faceTo) * (1 - Math.exp(-dt * 3)); ag.phase += dt; if (ag.t <= 0) finish(ag); break;
      case 'inside': ag.t -= dt; if (ag.t <= 0) { if (ag.holdHome && ag.th >= c.pop) { ag.t = 8; break; } if (ag.step && ag.step.t === 'enter' && ag.inBld) { ag.x = ag.inBld.door.x; ag.z = ag.inBld.door.z; place(ag); } ag.hid = false; finish(ag); } break;
      case 'sit': ag.t -= dt; ag.phase += dt; ag.yaw = ag.seatB.seats[ag.seat].face; if (ag.t <= 0) { ag.seatB.used[ag.seat] = null; ag.x = ag.seatB.door.x; ag.z = ag.seatB.door.z; place(ag); finish(ag); } break;
      case 'queue': updateQueue(ag, dt); break;
      case 'ride': { const r = ag.ride; if (!r) { ag.mode = 'idle'; break; } seatPos(r.lift, r.c, ag, sp); ag.x = sp.x; ag.z = sp.z; ag.y = sp.y - 0.35; ag.yaw = Math.atan2(r.c.hx, r.c.hz); ag.spd = 0; ag.phase += dt; break; }
      case 'ski': updateRun(ag, dt, c, false); break;
      case 'tube': updateRun(ag, dt, c, true); break;
      case 'bike': updateBike(ag, dt, c); break;
      case 'carpet': updateCarpet(ag, dt); break;
      case 'fall': ag.fall -= dt; ag.vel *= 0.94; if (ag.fall <= 0) { ag.mode = 'ski'; ag.pose = ag.gear === 'board' ? 'board' : 'ski'; ag.actKey = ag.step.act; } break;
      case 'skate': { ag.t -= dt; ag.sa += ag.sdir * dt * (0.45 + 0.08 * (ag.id % 4)) / (ag.sr * 0.18 + 0.7); const px = ag.x, pz = ag.z; ag.x = L.rink.x + Math.cos(ag.sa) * ag.sr; ag.z = L.rink.z + Math.sin(ag.sa) * ag.sr; ag.y = Hs(L.rink.x, L.rink.z) + 0.35; heading(ag, ag.x - px, ag.z - pz, dt, 6); ag.phase += dt * 3; ag.spd = 0; ag.roll = -ag.sdir * 0.15; if (ag.t <= 0) { ag.roll = 0; finish(ag); } break; }
      default: break;
    }
  }
  function updateKid(k, dt, c) {
    const p = k.parent; k.actKey = p.actKey; k.dst = p.dst; if (p.ride) { if (!k.ride) { k.hid = p.hid; k.pose = p.pose; k.mode = 'follow'; k.x = p.x; k.z = p.z; k.y = p.y; } return; } if (k.ride) return;
    k.hid = p.hid || p.mode === 'inside'; k.gear = p.gear === 'tube' ? 'tube' : 'none'; k.label = 'child';
    if (k.mode === 'sit' || p.mode === 'sit') { /* sits beside the parent */ }
    const bx = -Math.sin(p.yaw) * 1.1 + Math.cos(p.yaw) * 0.9, bz = -Math.cos(p.yaw) * 1.1 - Math.sin(p.yaw) * 0.9; const tx = p.x + bx, tz = p.z + bz, dx = tx - k.x, dz = tz - k.z, d = Math.hypot(dx, dz);
    if (p.mode === 'ski' || p.mode === 'tube' || p.mode === 'bike' || p.mode === 'skate' || p.mode === 'carpet') { k.x = tx; k.z = tz; place(k); k.yaw = p.yaw; k.pose = p.pose; k.spd = p.spd; k.phase = p.phase; k.roll = p.roll; return; }
    if (d > 8) { k.x = tx; k.z = tz; } else if (d > 0.4) { const mv = Math.min(d, Math.max(1.3, p.spd * 1.15) * dt); k.x += dx / d * mv; k.z += dz / d * mv; } place(k);
    k.pose = d > 0.5 || p.pose === 'walk' ? 'walk' : (p.pose === 'sit' ? 'sit' : p.pose === 'snowball' ? 'snowball' : 'stand'); k.spd = d > 0.5 ? 1.3 : 0; k.phase += dt * 3.2; if (d > 0.3) heading(k, dx, dz, dt, 8); else k.yaw += angDiff(k.yaw, p.yaw) * (1 - Math.exp(-dt * 4));
    if (p.mode === 'inside') k.hid = true;
  }
  // ------------------------------------------------------------------- initial placement (warm start)
  NP.init = () => { const c = ctx(); for (const ag of NP.agents) { if (ag.role === 'child') continue; if (ag.post) { ag.hid = false; ag.mode = 'idle'; ag.x = ag.post.x; ag.z = ag.post.z; place(ag); ag.t = 1; plan(ag); const s = ag.steps.shift(); if (s) begin(ag, s); continue; }
      // spread visitors around the resort at random points of the walking network, then give them a plan
      const nd = nav.nodes[(rnd() * nav.nodes.length) | 0]; ag.x = nd[0] + rr(-2, 2); ag.z = nd[1] + rr(-2, 2); place(ag); ag.hid = false; ag.mode = 'idle'; ag.t = rnd() * 6; plan(ag); const s = ag.steps.shift(); if (s) begin(ag, s); }
    for (const k of NP.agents) if (k.role === 'child') { k.x = k.parent.x; k.z = k.parent.z; place(k); k.hid = false; k.mode = 'follow'; } for (const p of NP.agents) if (p.kid) { } };
  for (const ag of NP.agents) if (ag.role === 'parent') ag.kid = ag.kid;
  // ------------------------------------------------------------------- render
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), lm = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), col1 = new THREE.Color();
  const bodyBase = new THREE.Matrix4(), tHip = new THREE.Matrix4().makeTranslation(0, -0.9, 0), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
  const lim = (ag, name, mat, idx) => { M[name].setMatrixAt(idx === undefined ? ag.id : idx, mat); };
  const setCol = (ag) => { for (const [k, c] of [['torso', ag.c.jack], ['head', ag.c.skin], ['hat', ag.c.hat], ['pack', ag.c.pants], ['tube', ag.c.jack]]) { col1.set(c); M[k].setColorAt(ag.id, col1); } col1.set(ag.c.pants); M.leg.setColorAt(ag.id * 2, col1); M.leg.setColorAt(ag.id * 2 + 1, col1); col1.set(ag.c.jack); M.arm.setColorAt(ag.id * 2, col1); M.arm.setColorAt(ag.id * 2 + 1, col1); col1.set(ag.gear === 'board' ? ag.c.hat : 0x2f3a46); M.board.setColorAt(ag.id, col1); col1.set(ag.c.hat); M.bike.setColorAt(ag.id, col1); };
  function partM(out, pos, rx, ry, rz, sx, sy, sz) { e1.set(rx || 0, ry || 0, rz || 0); q1.setFromEuler(e1); v1.set(pos[0], pos[1], pos[2]); v2.set(sx || 1, sy || 1, sz || 1); lm.compose(v1, q1, v2); return out.multiplyMatrices(base, lm); }
  let colored = false;
  NP.render = (dt, camPos) => {
    if (!colored) { for (const ag of NP.agents) setCol(ag); for (const k of Object.keys(M)) if (M[k].instanceColor) M[k].instanceColor.needsUpdate = true; colored = true; }
    for (const ag of NP.agents) {
      const i = ag.id;
      if (ag.hid || ag.povHide) { if (!ag.zeroed) { for (const k of Object.keys(M)) { if (k === 'leg' || k === 'arm') { lim(ag, k, ZERO, i * 2); lim(ag, k, ZERO, i * 2 + 1); } else lim(ag, k, ZERO); } ag.zeroed = true; ag.dirty = true; } if (ag.hid) continue; }
      ag.zeroed = false; const pose = ag.pose, spd = ag.spd || 0, sc = ag.scale; let yaw = ag.yaw, pitch = 0, roll = ag.roll || 0, lift = 0, legA = 0, armA = 0, torsoP = 0, legBend = 0, sit = false;
      const gear = ag.gear, rider = ag.mode === 'ski' || ag.mode === 'tube' || ag.mode === 'bike' || ag.mode === 'fall' && (gear === 'ski' || gear === 'board'), sw = Math.sin(ag.phase);
      let hipY = 0.9, armPose = 0, armSpread = 0;
      switch (pose) {
        case 'walk': { const a = clamp(spd / 1.3, 0, 1.4); legA = sw * 0.6 * a; armA = -sw * 0.55 * a; break; }
        case 'ski': legA = 0.12; armA = 0.4; torsoP = 0.42; legBend = 0.2; hipY = 0.84; break;
        case 'board': yaw += Math.PI / 2 * (ag.sdir || 1); legA = 0.08; armA = 0.2; armSpread = 0.45; torsoP = 0.12; hipY = 0.86; break;
        case 'sit': sit = true; legA = -1.45; armA = -0.3; hipY = 0.5; break;
        case 'tube': sit = true; legA = -0.9; armA = -0.6; hipY = 0.46; yaw += ag.spin || 0; break;
        case 'bike': sit = true; legA = sw * 0.9 - 0.7; armA = -0.95; torsoP = 0.55; hipY = 0.74; break;
        case 'skate': legA = sw * 0.35; armA = -sw * 0.3; torsoP = 0.2; armSpread = 0.3; break;
        case 'photo': armA = -1.75; armSpread = -0.1; break;
        case 'look': armA = 0; yaw += Math.sin(ag.phase * 0.9) * 0.5; break;
        case 'work': armA = Math.sin(ag.phase * 0.7) * 0.15; break;
        case 'snowman': torsoP = 0.55; armA = -0.9 + Math.sin(ag.phase * 4) * 0.35; hipY = 0.86; break;
        case 'snowball': armA = -1.2 - Math.abs(Math.sin(ag.phase * 3)) * 1.2; torsoP = Math.sin(ag.phase * 3) * 0.3; break;
        case 'fall': pitch = -1.35; lift = 0.2; armA = -1.4; legA = 0.4; break;
        default: break;
      }
      if (ag.mode === 'ride' && ag.ride && ag.ride.lift.type === 'chair') { sit = true; legA = -1.35 + Math.sin(ag.phase * 1.2) * 0.1; }
      v1.set(ag.x, ag.y + lift, ag.z); e1.set(pitch, yaw, roll, 'YXZ'); q2.setFromEuler(e1); v3.set(sc, sc, sc); base.compose(v1, q2, v3);
      // body parts: bodyBase pivots the upper body about the hip; legs pivot at the hip; arms at the shoulders
      const bob = (pose === 'walk' ? Math.abs(sw) * 0.04 : 0), hide = ag.povHide;
      lm.compose(v1.set(0, hipY + bob, 0), q1.setFromEuler(e1.set(torsoP, 0, 0)), v2.set(1, 1, 1)); bodyBase.multiplyMatrices(base, lm); bodyBase.multiply(tHip);
      if (hide) { lim(ag, 'torso', ZERO); lim(ag, 'head', ZERO); lim(ag, 'hat', ZERO); lim(ag, 'pack', ZERO); lim(ag, 'arm', ZERO, i * 2); lim(ag, 'arm', ZERO, i * 2 + 1); }
      else { lim(ag, 'torso', bodyBase); lim(ag, 'head', bodyBase); lim(ag, 'hat', bodyBase); lim(ag, 'pack', ag.hasPack && gear === 'none' && !sit ? bodyBase : ZERO);
        for (const s of [-1, 1]) { const a = (pose === 'photo' || pose === 'snowball' || pose === 'snowman' || pose === 'bike' || pose === 'fall') ? armA : s * armA; lm.compose(v1.set(s * 0.36, 1.5, 0), q1.setFromEuler(e1.set(a, 0, s * armSpread)), v2.set(1, 1, 1)); m4.multiplyMatrices(bodyBase, lm); lim(ag, 'arm', m4, i * 2 + (s > 0 ? 1 : 0)); } }
      for (const s of [-1, 1]) { lm.compose(v1.set(s * 0.13, hipY + bob, 0), q1.setFromEuler(e1.set(s * legA + (legBend && s > 0 ? legBend : 0), 0, 0)), v2.set(1, 1, 1)); m4.multiplyMatrices(base, lm); lim(ag, 'leg', m4, i * 2 + (s > 0 ? 1 : 0)); }
      const mode = ag.mode, onSnowGear = mode === 'ski' || mode === 'fall' || mode === 'ride' || mode === 'queue';
      lim(ag, 'ski', gear === 'ski' && onSnowGear ? base : ZERO);
      if (gear === 'board' && onSnowGear) { lm.compose(v1.set(0, 0, 0), q1.setFromEuler(e1.set(0, pose === 'board' ? -Math.PI / 2 * (ag.sdir || 1) : 0, 0)), v2.set(1, 1, 1)); m4.multiplyMatrices(base, lm); lim(ag, 'board', m4); } else lim(ag, 'board', ZERO);
      lim(ag, 'tube', gear === 'tube' && (mode === 'tube' || mode === 'carpet' || mode === 'queue' || (mode === 'walk' && ag.step && (ag.step.t === 'carpet' || ag.step.t === 'tube'))) ? base : ZERO);
      lim(ag, 'bike', gear === 'bike' && mode === 'bike' ? base : ZERO);
    }
    for (const k of Object.keys(M)) M[k].instanceMatrix.needsUpdate = true;
  };
  NP.update = (dt, c) => { for (const ag of NP.agents) updateAgent(ag, Math.min(dt, 0.1), c); updateLifts(dt); };
  // ------------------------------------------------------------------- pick / highlight
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, depthTest: false })); ring.renderOrder = 20; ring.visible = false; scene.add(ring);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffe08a, depthTest: false })); arrow.renderOrder = 21; arrow.visible = false; scene.add(arrow);
  NP.pick = (px, py, cam, W, H) => { let best = null, bd = 1e9; const f = cam.projectionMatrix.elements[5] * 0.5 * H; for (const ag of NP.agents) { if (ag.hid || ag.povHide) continue; v1.set(ag.x, ag.y + 1.0 * ag.scale, ag.z).project(cam); if (v1.z > 1 || v1.z < -1) continue; const sx = (v1.x * 0.5 + 0.5) * W, sy = (-v1.y * 0.5 + 0.5) * H; v2.set(ag.x, ag.y + 1.0, ag.z).sub(cam.position); const dist = v2.length(), rad = Math.max(13, f * 0.9 / dist * ag.scale * 1.5), d = Math.hypot(sx - px, sy - py); if (d < rad && d / rad < bd) { bd = d / rad; best = ag; } } return best; };
  NP.mark = (hover, sel, time) => { const a = sel || hover; if (!a || a.hid) { ring.visible = arrow.visible = false; return; } ring.visible = arrow.visible = true; ring.position.set(a.x, a.y + 0.08, a.z); ring.scale.setScalar((a.child ? 0.8 : 1) * (1 + 0.06 * Math.sin(time * 6))); ring.material.color.set(sel === a ? 0x9be3ff : 0xffe08a); arrow.material.color.copy(ring.material.color); arrow.position.set(a.x, a.y + 2.5 * a.scale + Math.sin(time * 5) * 0.12, a.z); };
  NP.stats = () => { const s = { total: NP.agents.length, active: 0, hidden: 0, byMode: {} }; for (const a of NP.agents) { if (a.hid) s.hidden++; else s.active++; s.byMode[a.mode] = (s.byMode[a.mode] || 0) + 1; } return s; };
  NP.releaseFromLift = (ag) => { if (ag.ride) { const i = ag.ride.c.occ.indexOf(ag); if (i >= 0) ag.ride.c.occ.splice(i, 1); ag.ride = null; } for (const id of Object.keys(Q)) for (const k of ['bottom', 'top']) { const i = Q[id][k].indexOf(ag); if (i >= 0) Q[id][k].splice(i, 1); } if (NP.carpetQ) { const i = NP.carpetQ.indexOf(ag); if (i >= 0) NP.carpetQ.splice(i, 1); } };
  NP.replanFrom = (ag) => { NP.releaseFromLift(ag); ag.ctrl = false; ag.hid = false; ag.steps = []; ag.gearBad = false; ag.mode = 'idle'; ag.t = 0.2; ag.step = null; ag.roll = 0; ag.pose = 'stand'; ag.spin = 0; finish(ag); };
  NP.helpers = { plan, begin, finish, stations, labelStep, snowAt, CIRC, RUN_SPEED };
  return NP;
}
