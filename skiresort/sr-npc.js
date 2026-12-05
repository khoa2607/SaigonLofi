// Ski Resort: the people. ~250 autonomous agents (skiers, snowboarders, tubers, tourists, families, hikers, bikers, staff) living on a small plan/step state machine:
// they queue and ride the real gondola/chair carriers, ski the carved runs, walk the path network, sit in the cafes and go to bed in the hotels.
// They are drawn as the plush characters of sr-chars.js (near/far detail, instanced) and animated by sr-anim.js. Hover/pick is done in screen space.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { LAYOUT, WATER_Y } from './sr-terrain.js';
import { mulberry32, clamp, lerp, smooth, hash2, TAU, angDiff } from './sr-util.js';
import { buildCrowd, plushMaterial, VARIANTS, VARIANT_KEYS } from './sr-chars.js';
import { seasonalKit, lookFor } from './char-seasons.js';
import { newAnim, poseFromAgent } from './sr-anim.js';
import { buildLife, golden, lunch, lessonHours } from './sr-life.js';
import { createTrailSnow, seasonAllows, buildLakeSites } from './sr-activities.js';
import { buildActGear } from './sr-actgear.js';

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
Object.assign(LBL, { instructor: ['Huấn luyện viên trượt tuyết', 'Ski instructor'], paddler: ['Người chèo ván đứng', 'Paddle boarder'], kayaker: ['Người chèo kayak', 'Kayaker'], angler: ['Người câu cá', 'Angler'] });
Object.assign(ACT, { sup: ['Đang chèo ván đứng trên hồ', 'Paddle boarding on the lake'], kayak: ['Đang chèo kayak trên hồ', 'Kayaking on the lake'], fish: ['Đang câu cá', 'Fishing'], chat: ['Đang trò chuyện với mọi người', 'Chatting with other guests'], rest: ['Đang ngồi nghỉ trên ghế dài', 'Resting on a bench'], stroll: ['Đang dạo quanh làng', 'Strolling through the village'], window: ['Đang ngắm cửa hàng', 'Window shopping'],
  lesson: ['Đang học trượt tuyết', 'In a ski lesson'], teach: ['Đang dạy trượt tuyết', 'Teaching a ski lesson'], patrol: ['Đang tuần tra', 'On patrol'], wave: ['Đang vẫy tay chào khách', 'Waving to guests'], groupphoto: ['Đang tạo dáng chụp ảnh nhóm', 'Posing for a group photo'] });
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
  summit: { grade: 'black', lifts: ['gA', 'gB'], route: 'summit', alt: 105, pick: 'adv' },
  // the snowfields below the summit station, the only snow outside winter: down to the Park Chair top, then back down by the chair (offseason: not offered in winter, where 'panorama' covers it)
  upper: { grade: 'red', lifts: ['gA', 'gB'], segs: ['shoulder', 'panorama'], alt: 105, pick: 'mid', offseason: true, after: 'parkChair' },
  // M3.12: the east bowl and the valley run (only reachable through 'panorama' in winter) as a descent of their own from the Park Chair top: ridden by bikers when the snow is gone
  bowl: { grade: 'red', lifts: ['parkChair'], route: 'eastBowl', alt: 1e9, pick: 'mid', bikeOnly: true } };   // segs: a descent that ends at a lift TOP (the chair takes the skier down), so it is not a named route (named routes end at lift bottoms)
// skiers keep inside the groomed surface: their lateral offset never exceeds this fraction of the local groomed half width (the carved surface narrows and widens along a run)
const SKI_EDGE = 0.78, SKI_PUSH = 12;   // a skier pushes off straight: the lateral weave builds up over the first SKI_PUSH metres of a run
const RUN_SPEED = { green: 4.8, blue: 7.6, red: 9.6, black: 12, park: 6.8, tube: 6.2 };

export function buildNPC(T, paths, B, LI, nav, scene, getCtx, opts = {}) {
  const NP = { agents: [], byId: {}, hover: null, selected: null, rnd: mulberry32(424242), counts: {}, windClosed: false }, L = LAYOUT, lifts = LI.lifts, rnd = NP.rnd, Hs = T.Hs, N = opts.count || 250;
  const group = new THREE.Group(); scene.add(group); NP.group = group;
  // ------------------------------------------------------------------- geometry
  // the people are plush characters (sr-chars.js): a near set (full detail, the closest characters) and a far set (light detail), each one rigid
  // shell per design plus articulated limbs and gear. Interim prop (until its own milestone): the snow tube. M3.12: the bicycle, paddle board, kayak, paddles and fishing rod are drawn by sr-actgear.js.
  const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const GEO = {
    tube: paint(new THREE.TorusGeometry(0.62, 0.26, 5, 10).rotateX(Math.PI / 2).translate(0, 0.28, 0), 0xffffff) };
  const Mmat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const M = {}; for (const k of Object.keys(GEO)) { M[k] = new THREE.InstancedMesh(GEO[k], Mmat, N); M[k].frustumCulled = false; M[k].count = 0; M[k].castShadow = true; M[k].instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3); group.add(M[k]); }
  const plush = plushMaterial(), NEAR_CAP = Math.min(48, N), OUTFITS = { kit: seasonalKit, look: lookFor }, CROWD = { near: buildCrowd(NEAR_CAP, { lod: 'near', mat: plush, outfits: OUTFITS }), far: buildCrowd(N, { lod: 'far', mat: plush, outfits: OUTFITS }) };
  group.add(CROWD.near.group, CROWD.far.group); NP.crowd = CROWD;
  const GEARS = buildActGear(group, N); NP.gears = GEARS;
  // ------------------------------------------------------------------- roles and appearance
  const mk = (role, o = {}) => { const i = NP.agents.length, g = { id: i, role, gear: o.gear || 'none', name: NAMES[(i * 7 + (o.nm || 0)) % NAMES.length] + ' ' + String.fromCharCode(65 + ((i * 11) % 26)) + '.', x: 0, y: 0, z: 0, yaw: rnd() * TAU, scale: (o.child ? 0.72 : 0.94 + rnd() * 0.12), child: !!o.child, parent: o.parent || null, mode: 'inside', pose: 'stand', phase: rnd() * 10, spd: 0, steps: [], step: null, ring: 0, vis: false, hid: true, wsp: o.child ? 1.0 : 1.15 + rnd() * 0.35, th: i / N, skill: rnd(), c: { jack: JACK[(rnd() * JACK.length) | 0], pants: PANTS[(rnd() * PANTS.length) | 0], hat: HAT[(rnd() * HAT.length) | 0], skin: SKIN[(rnd() * SKIN.length) | 0] }, seat: 0, label: 'tourist', actKey: 'inside', dst: '', ride: null, lean: 0, roll: 0, fall: 0, t: 0, route: null, rp: 0, hasPack: rnd() < 0.35, inBld: null, ctrl: false, post: o.post || null, noct: !!o.noct, gearOn: {} };
    Object.assign(g, o); NP.agents.push(g); NP.byId[i] = g; return g; };
  const hotels = B.list.filter(b => b.role === 'hotel'), cafes = B.list.filter(b => b.seats), shops = B.list.filter(b => b.role === 'shop'), homes = B.list.filter(b => b.role === 'home'), chapel = B.list.find(b => b.role === 'chapel');
  // lift stations (M3.7): the anchors come from the open-air terminals (sr-buildings.js): the queue head and the loading point beside the up line, the unloading path round the machinery and the exit
  const stations = {}; for (const [id, Lf] of Object.entries(lifts)) { const ux = Lf.ux, uz = Lf.uz, tb = B.terms[id + ':bottom'], tt = B.terms[id + ':top'];
    stations[id] = { bottomQ: { x: tb.head.x, z: tb.head.z }, topQ: { x: tt.head.x, z: tt.head.z }, exit: { x: tt.exitPt.x, z: tt.exitPt.z }, bottomExit: { x: tb.exitPt.x, z: tb.exitPt.z }, back: { x: -ux, z: -uz },
      loadUp: tb.load, loadDown: tt.load, unloadUp: tt.unload, unloadDown: tb.unload, operator: tb.operator }; }
  // lift queues form a straight line that starts at the queue head ("anchor") and runs away from the lift. A busy lift has a line 30-45 places long, so the
  // anchor and direction are chosen once at start-up (deterministic, no random numbers) so that the whole line (and its two lanes) is clear of every
  // building footprint (plus a 2.2 m margin for walls and plinths) and of steep ground. The authored anchor is kept when it already satisfies that.
  let QSKIP = null, QOWN = null;      // while a queue is being laid out its own terminal is not an obstacle (the queue starts at its loading point)
  const inBld = (x, z, m) => { for (const b of B.list) { if (QSKIP && QSKIP.includes(b)) continue; const dx = x - b.x, dz = z - b.z, cc = Math.cos(b.face), ss = Math.sin(b.face), lx = dx * cc - dz * ss, lz = dx * ss + dz * cc; const mm = b.terminal ? (m > 1.5 ? 0.8 : Math.min(m, 0.9)) : m; if (Math.abs(lx) < b.size.w / 2 + mm && Math.abs(lz) < b.size.d / 2 + mm) return true;
      if (b.terminal && m > 1.5 && QOWN && QOWN.length && !QOWN.includes(b) && Math.hypot(b.x - QOWN[0].x, b.z - QOWN[0].z) < 8) { const t = b.term, ex = x - t.cx, ez = z - t.cz, tl = ex * t.d.z - ez * t.d.x, tt = ex * t.d.x + ez * t.d.z; if (Math.abs(tl) < t.HW + 0.4 && tt > t.T0 - 0.4 && tt < t.T1 + 0.4) return true; } } return false; };      // at the gondola mid station (two terminals end to end) the platform of the other terminal is never part of a queue line
  let QNY = 0.9;      // flattest-ground requirement of the line being picked: queues at the bottom want 0.9 (about 25 deg), the rare top queue of a mountain station 0.8 (37 deg)
  const QPITCH = 0.9, QNEED = 45, QNEED_TOP = 15;     // three lanes: a place every 0.9 m along the line (two places in the same lane are at least 1.8 m apart, skis are 1.55 m long); 48 bottom places = 43.2 m of clear line; 16 top places = 14.4 m
  const clearLen = (a, dx, dz) => { const sk = QSKIP; try { for (let d = 0; d < 60; d += 1) { QSKIP = d < 0.5 ? sk : null; const x = a.x + dx * d, z = a.z + dz * d; if (inBld(x, z, 2.2) || inBld(x - dz * 1.2, z + dx * 1.2, 2.0) || inBld(x + dz * 1.2, z - dx * 1.2, 2.0) || T.normalAt(x, z).y < QNY) return d; } return 60; } finally { QSKIP = sk; } };
  NP.queueClearLen = clearLen; NP.inBuilding = inBld;
  const pickQueue = (center, anchor, pref, need = QNEED, ny = 0.9) => { QNY = ny;      // the head of a lift queue is fixed by the terminal (next to the loading point); only the direction of the line may change
    if (clearLen(anchor, pref.x, pref.z) >= need) return { anchor, dir: pref };
    let best = null, bs = -1e9, bl = -1, bd = pref;      // directions within 65 degrees of the straight line out of the terminal only (the rails run straight)
    for (let j = 0; j < 72; j++) { const t = j * TAU / 72, dx = Math.sin(t), dz = Math.cos(t), dot = dx * pref.x + dz * pref.z; if (dot < 0.42) continue; const cl = clearLen(anchor, dx, dz); if (cl > bl + 0.01 && cl < need) { bl = cl; bd = { x: dx, z: dz }; } if (cl < need) continue; if (dot > bs) { bs = dot; best = { anchor, dir: { x: dx, z: dz } }; } }
    return best || { anchor, dir: bd };       // nothing is clear for the whole line (a steep mountain station): take the longest clear run
  };
  for (const id of Object.keys(stations)) { const s = stations[id], Lf = lifts[id]; s.back0 = s.back;
    QSKIP = QOWN = B.list.filter(b => b.terminal && Math.hypot(b.x - Lf.A[0], b.z - Lf.A[1]) < 9);
    const pb = pickQueue({ x: Lf.A[0], z: Lf.A[1] }, s.bottomQ, s.back0); s.bottomQ = pb.anchor; s.back = pb.dir;
    QSKIP = QOWN = B.list.filter(b => b.terminal && Math.hypot(b.x - Lf.B[0], b.z - Lf.B[1]) < 9);
    const pt = pickQueue({ x: Lf.B[0], z: Lf.B[1] }, s.topQ, { x: -s.back0.x, z: -s.back0.z }, QNEED_TOP, 0.55); s.topQ = pt.anchor; s.backDown = { x: -pt.dir.x, z: -pt.dir.z }; }
  QSKIP = QOWN = null;
  const QC = pickQueue({ x: LI.carpet.A[0], z: LI.carpet.A[1] }, { x: LI.carpet.A[0] - LI.carpet.ux * 6, z: LI.carpet.A[1] - LI.carpet.uz * 6 }, { x: 0, z: 1 }), QBACK = QC.dir, QANCHOR = QC.anchor;
  const Q = {}; for (const id of Object.keys(lifts)) Q[id] = { bottom: [], top: [] }; NP.queues = Q;
  const LF = buildLife(T, B, L, paths, stations); NP.life = LF;                    // resort life (M3.3): benches, look-outs, chat and photo spots, shop windows, the ski school
  // staff
  const post = (role, x, z, face, o = {}) => { const g = mk(role, { post: { x, z, face }, ...o }); g.label = role; g.c.jack = role === 'operator' ? 0xd2483a : role === 'barista' ? 0xf2f2f2 : role === 'patrol' ? 0xd2483a : 0x3a9a6a; g.c.hat = role === 'operator' ? 0xff7a1c : role === 'patrol' ? 0xf2f2f2 : 0x2a2a30; g.x = x; g.z = z; g.y = Hs(x, z); g.yaw = face; return g; };
  for (const [id, s] of Object.entries(stations)) post('operator', s.operator.x, s.operator.z, Math.atan2(s.loadUp.x - s.operator.x, s.loadUp.z - s.operator.z), { lift: id });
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
  // resort life (M3.3): ski instructors and friends are made from existing casual guests (no new agents, no random numbers drawn): the last three casual guests become
  // ski instructors posted at the ski school; the first sixteen of the others pair up as friends (the second follows the first, as a child follows a parent).
  { const cas = NP.agents.filter(a => a.role === 'casual'), sc = LF.spots.school;
    cas.slice(-3).forEach((g, k) => { g.role = 'instructor'; g.label = 'instructor'; g.gear = 'ski'; g.noct = false; g.post = { x: sc.x + (k - 1) * 2.2, z: sc.z - 5, face: 0 }; g.x = g.post.x; g.z = g.post.z; g.y = Hs(g.x, g.z); g.yaw = 0; g.c.jack = 0xff7a1c; });
    const rest = cas.slice(0, -3); for (let i = 0; i + 1 < Math.min(rest.length, 16); i += 2) { const a = rest[i], b = rest[i + 1]; b.role = 'friend'; b.parent = a; a.kid = b; } }
  // ------------------------------------------------------------------- helpers
  const ctx = () => getCtx();
  const hotelFor = ag => hotels[ag.id % hotels.length] || hotels[0];
  const rr = (a, b) => a + rnd() * (b - a);
  const place = ag => { ag.y = B.groundAt ? B.groundAt(ag.x, ag.z) : Hs(ag.x, ag.z); };
  // lift queues: place i of a line that runs away from the lift (back), in one of two lanes 0.7 m apart (a character keeps its lane, so the line
  // advances in straight lines and skis never cross); newcomers walk to the tail, not through the line to the front
  const qFun = i => 0.95 + 0.15 * smooth(0, 6, i), QLANES = 3;      // three lanes 0.95 m apart that narrow to 0.95 m at the head and merge into the single boarding line
  const qSlot = (anc, back, down, i, lane, out, pitch = QPITCH) => { const sx = down ? -back.x : back.x, sz = down ? -back.z : back.z, o = (lane - 1) * qFun(i); out.x = anc.x + sx * i * pitch - sz * o; out.z = anc.z + sz * i * pitch + sx * o; return out; };
  const qTail = { x: 0, z: 0 };
  const qFree = list => { const a = list.length ? list[list.length - 1].qlane : -1, b = list.length > 1 ? list[list.length - 2].qlane : -1; return [1, 0, 2].find(l => l !== a && l !== b); };      // a new place takes the lane that neither of the two places ahead uses: the same lane is never less than 3 places apart
  const qLane = (list, ag) => { ag.qlane = list.length ? ((list[list.length - 1].qlane + 1) % QLANES) : 1; };
  NP.queueSlot = (anc, back, down, i, lane) => qSlot(anc, back, down, i, lane, { x: 0, z: 0 }); NP.QPITCH = QPITCH;
  function snowAt(x, z, c) { return c.season === 'winter' || Hs(x, z) > c.snowLine; }
  const walkTo = (to, o = {}) => ({ t: 'walk', to, ...o });
  const doorOf = b => b.door;
  const labelStep = (ag, st) => { ag.actKey = st.act || ag.actKey; ag.dst = st.dst || ''; };
  const plazaPt = () => { const a = rnd() * TAU, r = 4 + rnd() * 12; return { x: L.plaza.x + Math.cos(a) * r * 1.2, z: L.plaza.z + Math.sin(a) * r * 0.8 }; };
  const dstOfPoi = (n) => n;
  // ------------------------------------------------------------------- plan generation
  const circuitSegs = C => C.segs || T.pistes.routes[C.route].segs;
  // M3.12: a circuit is a ski circuit (snow-covered), a bike circuit (snow-free) or neither, decided by the snow on it (sr-activities.js; hysteresis, never by the global season alone)
  const circuitHeights = C => { const h = []; for (const id of circuitSegs(C)) { const p = T.runs[id].path; for (let s = 0; s <= p.len; s += 3) { const q = p.at(s); h.push(Hs(q.x, q.z)); } } return h; };
  NP.CIRC = CIRC;
  NP.act = createTrailSnow(Object.keys(CIRC).map(n => ({ name: n, alt: CIRC[n].alt, lifts: CIRC[n].lifts, bikeOnly: !!CIRC[n].bikeOnly, heights: circuitHeights(CIRC[n]) })));
  function circuitAvail(c, name, mode = 'ski') { const C = CIRC[name]; if (circuitSegs(C).some(id => T.runs[id].closed)) return false; if (NP.windClosed && C.lifts.includes('gB')) return false; if (C.offseason && c.season === 'winter') return false; return NP.act.mode(name) === mode; }   // a route over a closed piste (no skiable ground) is never planned
  // ---- M3.3 resort life: activities at real places (sr-life.js); a conversation, a group photo, a lesson or a look-out slot is reserved at planning time and released when the step ends
  const bad0 = c => c.storm > 0.55 || c.rain > 0.5 || c.fog > 0.6 || c.wind > 0.85;      // rain, a storm, dense fog (nothing to see) or a gale: no sightseeing, photography or outdoor chat
  const pickW = (items, wts) => { let tot = 0; for (const w of wts) tot += w; if (!(tot > 0)) return null; let r = rnd() * tot; for (let i = 0; i < items.length; i++) { r -= wts[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
  const distTo = (ag, s) => Math.hypot(ag.x - s.x, ag.z - s.z);
  function planChat(ag, c, S) {
    const bad = bad0(c), spots = LF.spots.chat.filter(s => !(bad && s.kinds !== 'cafe') && !(s.kinds === 'view' && (bad || c.night > 0.5)));
    const open = s => LF.meets.some(m => m.kind === 'chat' && m.spot === s && m.slots.some(q => q.agent) && m.slots.some(q => !q.agent));
    const s = pickW(spots, spots.map(q => (q.kinds === 'plaza' ? 3 : q.kinds === 'cafe' ? (lunch(c) ? 2.4 : 1.2) : 0.7) * (open(q) ? 3 : 1) / (1 + distTo(ag, q) / 60))); if (!s) return false;
    const r = LF.joinChat(s, ag, rnd); if (!r) return false; const st = { t: 'meet', kind: 'chat', meet: r.meet, slot: r.slot, dur: rr(24, 75), act: 'chat', dst: s.name };
    if (ag.kid && !ag.kid.meetObj) LF.joinChat(s, ag.kid, rnd);                       // a child or friend joins the same conversation
    S.push(walkTo({ x: r.x, z: r.z }, { act: 'walk', dst: s.name }), st); return true; }
  function planRest(ag, c, S) {
    const kid = ag.kid && !ag.kid.hid ? ag.kid : null, r = LF.freeSeat(rnd, ag, null, kid) || (kid ? LF.freeSeat(rnd, ag) : null); if (!r) return false;
    const b = r.bench, sd = b.seats[r.seat], fx = sd.x + Math.sin(sd.face) * 0.85, fz = sd.z + Math.cos(sd.face) * 0.85, nm = { fountain: 'Plaza fountain', tree: 'Plaza', rink: 'Ice rink', plaza: 'Plaza', viewpoint: 'Viewpoint', lake: 'Lake shore', mid: 'Mid Station' }[b.area] || 'Bench';
    S.push(walkTo({ x: fx, z: fz }, { act: 'walk', dst: nm }), { t: 'rest', bench: b, seat: r.seat, fx, fz, dur: rr(35, 120), act: 'rest', dst: nm }); return true; }
  function planView(ag, c, S) {
    if (bad0(c)) return false; const vs = LF.spots.vistas.filter(v => v.name !== 'Summit Terrace');
    const v = pickW(vs, vs.map(q => (q.kind === 'lake' && c.season === 'winter' ? 0.4 : 1) / (1 + distTo(ag, q) / 90))); if (!v) return false; const r = LF.joinView(v, ag); if (!r) return false;
    S.push(walkTo({ x: r.x, z: r.z }, { act: 'walk', dst: v.name }), { t: 'meet', kind: 'view', meet: r.meet, slot: r.slot, pose: rnd() < 0.3 ? 'photo' : 'look', dur: rr(16, 44), act: 'view', dst: v.name }); return true; }
  function planPhoto(ag, c, S) {
    if (bad0(c) || c.night > 0.5) return false; const ps = LF.spots.photo.filter(q => q.name !== 'Summit Terrace');
    const openP = q => LF.meets.some(m => m.kind === 'photo' && m.spot === q && m.slots[0].agent && (!m.slots[1].agent || !m.slots[2].agent));
    const p = pickW(ps, ps.map(q => (openP(q) ? 3 : 1) / (1 + distTo(ag, q.cam) / 70))); if (!p) return false; const r = LF.joinPhoto(p, ag); if (!r) return false;
    S.push(walkTo({ x: r.x, z: r.z }, { act: 'walk', dst: p.name }), { t: 'meet', kind: 'photo', role: r.role, meet: r.meet, slot: r.slot, dur: rr(26, 58), act: r.role === 'camera' ? 'photo' : 'groupphoto', dst: p.name }); return true; }
  function planStroll(ag, c, S) {
    const ws = LF.spots.windows; if (!ws.length) return false; const n = 2 + ((rnd() * 3) | 0), used = new Set(); let cx = ag.x, cz = ag.z;
    for (let k = 0; k < n; k++) { let best = null, bs = 1e9; for (const w of ws) { if (used.has(w)) continue; const d = Math.hypot(w.x - cx, w.z - cz) + rnd() * 25; if (d < bs) { bs = d; best = w; } } if (!best) break; used.add(best);
      S.push(walkTo({ x: best.x, z: best.z }, { act: 'stroll', dst: 'Village stroll' }), { t: 'idle', dur: rr(5, 14), pose: 'look', act: 'window', dst: best.name, face: best.face }); cx = best.x; cz = best.z; }
    S.push(walkTo(plazaPt(), { act: 'plaza', dst: 'Plaza' })); return true; }
  // ---- M3.12 seasonal outdoor activities. A visitor out for sport picks one of what is actually on offer: skiing or snowboarding on a snow-covered circuit, mountain biking on a snow-free one
  // (NP.act, sr-activities.js), tubing, paddle boarding, kayaking, fishing, hiking or photography; the lake activities by season (the matrix in sr-activities.js) and weather. Weights per season,
  // a stable personal affinity per activity (from the id, no random number drawn for it) and a cooldown on the activity just done keep the crowd varied. Winter is decided by the caller.
  const KW = { spring: { snow: 3.2, bike: 2.6, tube: 1.1, sup: 1.4, kayak: 1.2, fish: 1.5, hike: 1.5, photo: 0.8 }, summer: { snow: 0.7, bike: 3.6, sup: 1.9, kayak: 1.7, fish: 1.9, hike: 1.5, photo: 0.7 }, fall: { snow: 0.7, bike: 3.2, fish: 2.2, hike: 2.2, photo: 1.7 } };
  const KIX = ['snow', 'bike', 'tube', 'sup', 'kayak', 'fish', 'hike', 'photo'], affinity = (ag, k) => 0.55 + 0.9 * hash2(ag.id, KIX.indexOf(k) + 11, 4177);
  const lakeWx = c => !bad0(c) && c.wind < 0.6;
  // Concurrency targets (M3.12 completion). Weights alone only set how often a visitor CHOOSES an activity; how many are doing it at one moment also depends on how long it takes and how many
  // visitors are free to choose, so the planner steers by what is actually happening: an activity that is below its target of simultaneous participants is boosted (up to x6), one at or above
  // its target is damped. Targets follow the season and the time of day (the visitor population scales them), never exceed what the circuits and the lake can hold, and are the numbers
  // tests/skiresort-m312-density.mjs measures.
  const TARGET = { spring: { snow: 14, bike: 26, sup: 7, kayak: 2, fish: 4 }, summer: { snow: 2, bike: 44, sup: 7, kayak: 3, fish: 4 }, fall: { snow: 2, bike: 40, fish: 4 } };      // snow/bike: skiers or riders on a circuit, in a queue or on a lift; sup/kayak/fish: on the water or at a spot
  function activeNow() { const o = { snow: 0, bike: 0, sup: 0, kayak: 0, fish: 0 }; for (const a of NP.agents) { if (a.hid) continue; const m = a.mode;
      if (m === 'ski' || ((m === 'queue' || m === 'ride') && (a.gear === 'ski' || a.gear === 'board'))) o.snow++; else if (m === 'bike' || ((m === 'queue' || m === 'ride') && a.gear === 'bike')) o.bike++; else if (m === 'water' && a.lk) o[a.lk.kind]++; else if (m === 'fish') o.fish++; } return o; }
  function boostFor(k, c, act) { const tg = TARGET[c.season] || TARGET.summer, sc = Math.max(0.35, Math.min(1, c.pop / 0.7)), t = tg[k] === undefined ? 0 : tg[k] * sc; if (!t) return 1; const u = act[k] / t; return u >= 1 ? 0.3 : 1 + 4 * (1 - u) * (1 - u); }
  function pickKind(ag, c, snowOK, bikeOK) {
    const tab = KW[c.season] || KW.summer, ks = Object.keys(tab), LK = NP.lake, ok = lakeWx(c), nSl = LK.slots.filter(x => x === null).length, act = activeNow(), tg = TARGET[c.season] || TARGET.summer, sc = Math.max(0.35, Math.min(1, c.pop / 0.7));
    const kayaks = act.kayak, av = { snow: snowOK.length > 0, bike: bikeOK.length > 0, tube: c.season === 'spring' && !bad0(c), sup: ok && nSl > 0 && LK.slots.filter(id => id !== null && NP.byId[id] && NP.byId[id].lk && NP.byId[id].lk.kind === 'sup').length < 10 && seasonAllows(c.season, 'sup'), kayak: ok && nSl > 0 && kayaks < 4 && seasonAllows(c.season, 'kayak'), fish: ok && seasonAllows(c.season, 'fish') && LK.spots.some(x => x.user === null), hike: true, photo: true };
    const boost = k => boostFor(k, c, act);
    // a lake activity below its target is chosen first, with a probability that grows with the gap (the circuits cannot crowd the lake out: both draw on the same visitors)
    for (const k of ['sup', 'kayak', 'fish', 'snow', 'bike']) if (av[k] && tg[k] && act[k] < tg[k] * sc && rnd() < (k === 'sup' ? 1.7 : k === 'snow' ? 0.45 : k === 'bike' ? 0.8 : 0.3) * (1 - act[k] / (tg[k] * sc))) return k;
    return pickW(ks, ks.map(k => av[k] ? tab[k] * affinity(ag, k) * (k === ag.lastKind ? 0.35 : 1) * boost(k) : 0)) || 'hike'; }
  // a lake visit is one step ('water': launch from the shore, paddle a lane, come back; 'fish': a shoreline spot), reserved when it begins and released when it ends
  function planLake(ag, c, S, kind) {
    const LK = NP.lake; if (ag.kid || ag.parent || !lakeWx(c) || !seasonAllows(c.season, kind)) return false;
    if (kind === 'fish') { if (!LK.spots.some(x => x.user === null)) return false; ag.gear = 'rod'; ag.label = 'angler'; S.push({ t: 'fish', dur: rr(90, 200), act: 'fish', dst: 'Lake shore' }); }
    else { if (!LK.slots.some(x => x === null)) return false; ag.gear = kind; ag.label = kind === 'sup' ? 'paddler' : 'kayaker'; S.push({ t: 'water', kind, dur: kind === 'sup' ? rr(160, 280) : rr(90, 190), act: kind, dst: 'Lake' }); }
    if (rnd() < 0.25) { const cf = cafes[(rnd() * cafes.length) | 0]; S.push(walkTo(cf.door, { act: 'walk', dst: cf.name }), { t: 'cafe', cafe: cf, dur: rr(40, 100), act: 'cafe', dst: cf.name }); }      // otherwise the next plan starts from the shore: no long walk back to the plaza between two outings
    return true; }
  function releaseLake(ag) { const LK = NP.lake; if (ag.lk) { if (LK.slots[ag.lk.slot] === ag.id) LK.slots[ag.lk.slot] = null; ag.lk = null; } if (ag.spot) { if (ag.spot.user === ag.id) ag.spot.user = null; ag.spot = null; } }
  NP.releaseLake = releaseLake;
  function planSport(ag, c) {
    const S = [], hr = c.hour, night = c.night > 0.5;
    const winter = c.season === 'winter', gearSki = ag.pref < 0.5;
    const shortQ = n => winter || CIRC[n].lifts.every(l => Q[l].bottom.length < 9);          // outside winter nobody joins a circuit whose lift queue is already long (the other circuits and the lake are on offer)
    const snowOK = Object.keys(CIRC).filter(n => circuitAvail(c, n, 'ski') && shortQ(n) && (!night || (n === 'park' || n === 'meadow')));
    const bikeOK = night || winter ? [] : Object.keys(CIRC).filter(n => circuitAvail(c, n, 'bike') && shortQ(n));
    let kind;
    if (winter) kind = 'snow';
    else if (night) kind = 'night';
    else kind = pickKind(ag, c, snowOK, bikeOK);
    if (kind === 'tube' && c.season === 'winter') kind = 'snow';
    if (kind === 'snow' && !snowOK.length) kind = 'hike';
    ag.lastKind = kind;
    if ((kind === 'hike' || kind === 'photo' || kind === 'bike') && bad0(c)) { ag.gear = 'none'; ag.label = 'tourist'; const cf = cafes[(rnd() * cafes.length) | 0]; S.push(walkTo(cf.door, { act: 'walk', dst: cf.name }), { t: 'cafe', cafe: cf, dur: rr(50, 120), act: 'cafe', dst: cf.name }); return S; }      // no hiking, trail photography or mountain biking in rain, dense fog or a gale
    if ((kind === 'sup' || kind === 'kayak' || kind === 'fish') && !planLake(ag, c, S, kind)) { kind = 'hike'; ag.lastKind = kind; }
    if (kind === 'sup' || kind === 'kayak' || kind === 'fish') return S;
    if (kind === 'snow' || kind === 'bike') {
      const bk = kind === 'bike'; ag.gear = bk ? 'bike' : gearSki ? 'ski' : 'board'; ag.label = bk ? 'biker' : gearSki ? 'skier' : 'board'; const names = bk ? bikeOK : snowOK;
      if (!bk && gearSki && ag.skill < 0.4 && lessonHours(c) && rnd() < 0.55) { const r = LF.joinLesson(ag); if (r) S.push(walkTo({ x: r.x, z: r.z }, { act: 'walk', dst: 'Ski school' }), { t: 'meet', kind: 'lesson', role: 'student', meet: r.meet, slot: r.slot, dur: rr(70, 140), act: 'lesson', dst: 'Ski school' }); } let w = names.map(n => { const C = CIRC[n]; const f = C.pick === 'beg' ? (1 - ag.skill) * 1.4 : C.pick === 'park' ? (bk ? 0.8 : ag.pref > 0.25 && ag.pref < 0.4 || !gearSki ? 1.2 : 0.3) : C.pick === 'adv' ? ag.skill * 1.2 : 0.7; return 0.1 + f; }); let r = rnd() * w.reduce((a, b) => a + b, 0), pick = names[0]; for (let i = 0; i < names.length; i++) { r -= w[i]; if (r <= 0) { pick = names[i]; break; } }
      const C = CIRC[pick]; const nearMid = Math.hypot(ag.x - L.gondola.mid[0], ag.z - L.gondola.mid[1]) < 48; const route = circuitSegs(C), runsNow = route; for (let rep = 0; rep < (bk || c.season === 'spring' ? 3 : 2); rep++) { for (const lid of C.lifts) { if (lid === 'gA' && nearMid && rep === 0) continue; S.push({ t: 'ride', lift: lid, act: lifts[lid].type === 'gondola' ? 'gondola' : 'chair', dst: lifts[lid].name }); } for (const rid of runsNow) { S.push({ t: 'ski', run: rid, act: bk ? 'bike' : gearSki ? 'ski' : 'board', dst: T.runs[rid].name, desc: pick, bike: bk }); } if (C.lifts.length > 1 && !bk && c.season !== 'spring') break; if (rep === 1 && (bk || c.season === 'spring') && rnd() < 0.5) break; }
      if (C.after) S.push({ t: 'ride', lift: C.after, dir: 'down', act: 'chair', dst: lifts[C.after].name });
      if (rnd() < 0.22) { const cf = cafes[(rnd() * 2) | 0]; S.push(walkTo(cf.door, { act: 'walk', dst: cf.name }), { t: 'cafe', cafe: cf, dur: rr(50, 120), act: 'cafe', dst: cf.name }); }
      else if (rnd() < 0.3) S.push({ t: 'life', what: rnd() < 0.5 ? 'rest' : 'chat', act: 'walk', dst: '' });          // after skiing: a rest on a bench or a chat, planned when the skier gets there
    } else if (kind === 'night') { ag.gear = 'none'; ag.label = 'tourist'; S.push(...planCasualNight(ag, c)); }
    else if (kind === 'tube') { ag.gear = 'tube'; ag.label = 'tuber'; for (let rep = 0; rep < 3; rep++) S.push({ t: 'carpet', act: 'carpet', dst: 'Tubing Lane' }, { t: 'tube', run: 'tube', act: 'tube', dst: 'Tubing Lane' }); }
    else if (kind === 'photo') { ag.gear = 'none'; ag.label = 'photog'; const vp = L.viewpoints[(rnd() * 3) | 0]; S.push(walkTo({ x: vp.x + rr(-1.5, 1.5), z: vp.z + rr(-1.5, 1.5) }, { act: 'walk', dst: vp.name }), { t: 'idle', dur: rr(30, 70), pose: 'photo', act: 'photo', dst: vp.name, face: Math.atan2(-vp.x * 0.3, -vp.z - 80) + Math.PI }, walkTo(plazaPt(), { act: 'walk', dst: 'Plaza' })); }
    else { ag.gear = 'none'; ag.label = 'hiker'; const trails = ['hike', 'viewW', 'forest', 'lakeTrail', 'bridge']; const tn = trails[(rnd() * trails.length) | 0], P = paths[tn], far = P.at(P.len * (0.55 + rnd() * 0.4)); S.push(walkTo({ x: far.x, z: far.z }, { act: 'hike', dst: tn === 'viewW' ? 'West Viewpoint' : tn === 'forest' ? 'Forest trail' : tn === 'bridge' ? 'River Bridge' : tn === 'lakeTrail' ? 'Lake shore' : 'Valley trail' }), { t: 'idle', dur: rr(14, 36), pose: rnd() < 0.5 ? 'look' : 'photo', act: 'view', dst: '' }, walkTo(plazaPt(), { act: 'walk', dst: 'Plaza' })); }
    return S;
  }
  function planCasualNight(ag, c) { const S = []; const r = rnd(); if (r < 0.4) { const cf = cafes[(rnd() * cafes.length) | 0]; S.push(walkTo(cf.door, { act: 'walk', dst: cf.name }), { t: 'cafe', cafe: cf, dur: rr(70, 160), act: 'cafe', dst: cf.name }); } else if (c.season === 'winter' && r < 0.7) { S.push(walkTo({ x: L.rink.x + rr(-5, 5), z: L.rink.z + rr(-5, 5) }, { act: 'walk', dst: 'Ice rink' }), { t: 'skate', dur: rr(40, 90), act: 'skate', dst: 'Ice rink' }); } else { S.push(walkTo(plazaPt(), { act: c.season === 'winter' || c.season === 'fall' ? 'market' : 'plaza', dst: c.season === 'winter' ? 'Christmas market' : 'Plaza' }), { t: 'idle', dur: rr(10, 30), pose: 'look', act: c.season === 'winter' || c.season === 'fall' ? 'market' : 'plaza' }); } return S; }
  function planCasual(ag, c, fam) {
    const S = [], bad = bad0(c); ag.gear = 'none'; ag.label = fam ? 'parent' : 'tourist'; const night = c.night > 0.5;
    if (night) return planCasualNight(ag, c);
    const gold = golden(c), lun = lunch(c) ? 1.8 : 1, w = { chat: bad ? 0.8 : 2.8, rest: bad ? 0.2 : 1.8, stroll: bad ? 0.6 : 2.6, photo: bad ? 0 : 0.7 + (gold ? 3 : 0) + (ag.look === PHOTOG ? 2.5 : 0), plaza: 1.2, shop: 1.4, cafe: 2.0 * lun, gondola: bad ? 0 : 2.2, view: bad ? 0 : 1.0 + (gold ? 1.5 : 0), lake: bad || c.season === 'winter' ? 0 : 1.2, church: 0.5, skate: c.season === 'winter' ? 1.5 : 0, snow: (c.season === 'winter' || c.season === 'spring') && !bad ? 1.5 : 0, picnic: bad || c.season === 'winter' || c.season === 'fall' ? 0 : 1.2, camp: c.season === 'summer' || c.season === 'fall' ? 0.6 : 0, tube: (c.season === 'winter' || c.season === 'spring') && !bad ? (fam ? 2.2 : 0.9) : 0, fish: !bad && !ag.kid && seasonAllows(c.season, 'fish') ? 0.9 : 0, sup: !bad && !ag.kid && seasonAllows(c.season, 'sup') ? 0.45 : 0, kayak: !bad && !ag.kid && seasonAllows(c.season, 'kayak') ? 0.4 : 0 };
    { const act = activeNow(); for (const k of ['fish', 'sup', 'kayak']) if (w[k]) w[k] *= boostFor(k, c, act) * (k === 'sup' ? 6 : 1.5); }
    let tot = 0; for (const k in w) tot += w[k]; let r = rnd() * tot, kind = 'plaza'; for (const k in w) { r -= w[k]; if (r <= 0) { kind = k; break; } }
    if (kind === 'chat' && !planChat(ag, c, S)) kind = 'plaza'; else if (kind === 'rest' && !planRest(ag, c, S)) kind = 'plaza'; else if (kind === 'stroll' && !planStroll(ag, c, S)) kind = 'plaza'; else if (kind === 'photo' && !planPhoto(ag, c, S)) kind = 'view'; else if ((kind === 'fish' || kind === 'sup' || kind === 'kayak') && !planLake(ag, c, S, kind)) kind = 'plaza'; if (kind === 'view' && !planView(ag, c, S)) kind = 'plaza';
    if (kind === 'chat' || kind === 'rest' || kind === 'stroll' || kind === 'photo' || kind === 'view') { }
    else if (kind === 'plaza') { const p = plazaPt(); S.push(walkTo(p, { act: c.season === 'winter' ? 'market' : 'plaza', dst: c.season === 'winter' ? 'Christmas market' : 'Plaza' }), { t: 'idle', dur: rr(8, 22), pose: 'look', act: c.season === 'winter' || c.season === 'fall' ? 'market' : 'plaza' }); const q = plazaPt(); S.push(walkTo(q, { act: 'plaza', dst: 'Plaza' })); }
    else if (kind === 'shop') { const s = shops[(rnd() * shops.length) | 0]; S.push(walkTo(s.door, { act: 'walk', dst: s.name }), { t: 'enter', bld: s, dur: rr(20, 55), act: 'shop', dst: s.name }); }
    else if (kind === 'cafe') { const cf = cafes[(rnd() * (bad ? 2 : 3)) % cafes.length | 0]; S.push(walkTo(cf.door, { act: 'walk', dst: cf.name }), { t: 'cafe', cafe: cf, dur: rr(60, 150), act: 'cafe', dst: cf.name }); }
    else if (kind === 'gondola') { S.push({ t: 'ride', lift: 'gA', act: 'gondola', dst: lifts.gA.name }, walkTo({ x: L.gondola.mid[0] - 6, z: L.gondola.mid[1] + 16 }, { act: 'view', dst: 'Mid Station' }), { t: 'idle', dur: rr(8, 16), pose: 'photo', act: 'photo' }); if (rnd() < 0.7 && !NP.windClosed) { S.push({ t: 'ride', lift: 'gB', act: 'gondola', dst: lifts.gB.name }, walkTo({ x: L.gondola.top[0] + 6, z: L.gondola.top[1] - 8 }, { act: 'view', dst: 'Summit Terrace' }), { t: 'idle', dur: rr(14, 30), pose: 'photo', act: 'photo', dst: 'Summit Terrace' }); if (rnd() < 0.5) { const sr = B.extras.summit; S.push(walkTo(sr.door, { act: 'walk', dst: sr.name }), { t: 'cafe', cafe: sr, dur: rr(70, 140), act: 'cafe', dst: sr.name }); } S.push({ t: 'ride', lift: 'gB', dir: 'down', act: 'gondola', dst: lifts.gB.name }); } S.push({ t: 'ride', lift: 'gA', dir: 'down', act: 'gondola', dst: lifts.gA.name }); }
    else if (kind === 'lake') { const q = paths.lakeTrail.at(paths.lakeTrail.len * rr(0.5, 1)); S.push(walkTo({ x: q.x, z: q.z }, { act: 'lake', dst: 'Lake shore' }), { t: 'idle', dur: rr(14, 30), pose: 'look', act: 'view', dst: 'Lake' }); }
    else if (kind === 'church') { S.push(walkTo(chapel.door, { act: 'walk', dst: chapel.name }), { t: 'enter', bld: chapel, dur: rr(20, 50), act: 'church', dst: chapel.name }); }
    else if (kind === 'skate') { S.push(walkTo({ x: L.rink.x + rr(-6, 6), z: L.rink.z + rr(-6, 6) }, { act: 'walk', dst: 'Ice rink' }), { t: 'skate', dur: rr(50, 110), act: 'skate', dst: 'Ice rink' }); }
    else if (kind === 'snow') { const sm = [[-14, 62], [16, 66], [28, 70]][(rnd() * 3) | 0]; if (rnd() < 0.5) S.push(walkTo({ x: sm[0] + 2, z: sm[1] + 2 }, { act: 'walk', dst: 'Snowman spot' }), { t: 'idle', dur: rr(25, 60), pose: 'snowman', act: 'snowman' }); else S.push(walkTo({ x: sm[0] + 2, z: sm[1] + 2 }, { act: 'walk', dst: 'Snow field' }), { t: 'idle', dur: rr(25, 50), pose: 'snowball', act: 'snowball' }); }
    else if (kind === 'picnic') { const i = (rnd() * 3) | 0, p = L.picnic[i]; S.push(walkTo({ x: p.x + 2, z: p.z + 2 }, { act: 'walk', dst: 'Picnic area' }), { t: 'idle', dur: rr(40, 100), pose: 'sit', act: 'picnic', dst: 'Picnic area' }); }
    else if (kind === 'camp') { const cp = L.camp, a = rnd() * TAU; S.push(walkTo({ x: cp.x + Math.cos(a) * 2.8, z: cp.z + Math.sin(a) * 2.8 }, { act: 'walk', dst: 'Campsite' }), { t: 'idle', dur: rr(40, 100), pose: 'sit', act: 'camp', dst: 'Campsite', face: a + Math.PI }); }
    else if (kind === 'tube') { ag.gear = 'tube'; ag.label = fam ? 'parent' : 'tuber'; for (let rep = 0; rep < 2; rep++) S.push({ t: 'carpet', act: 'carpet', dst: 'Tubing Lane' }, { t: 'tube', run: 'tube', act: 'tube', dst: 'Tubing Lane' }); }
    return S;
  }
  function planStaff(ag, c) {
    const open = c.hour > 7.4 && c.hour < 19.2 || (c.season === 'winter' && c.hour < 21 && ag.cafe), day = c.hour > 7.4 && c.hour < 17.4;
    if (ag.role === 'instructor') {                                               // the ski school: one instructor teaches the group, the others watch and help
      if (!lessonHours(c)) return [{ t: 'hold', dur: 8, act: 'inside' }];
      const h = LF.lessonHost(ag), sc = LF.spots.school; if (h) return [walkTo({ x: h.x, z: h.z }, { act: 'walk', dst: 'Ski school' }), { t: 'meet', kind: 'lesson', role: 'instructor', dur: rr(70, 130), act: 'teach', dst: 'Ski school' }];
      return [walkTo({ x: sc.x + (ag.id % 3 - 1) * 3, z: sc.z - 5 }, { act: 'walk', dst: 'Ski school' }), { t: 'idle', dur: rr(20, 40), pose: 'look', act: 'teach', dst: 'Ski school', face: sc.face + Math.PI + rr(-0.5, 0.5) }]; }
    if (ag.role === 'patrol') {                                                  // rounds on foot: look-out stops along a loop (summit terrace, or the village and lift base), then back to the post
      if (!day) return [{ t: 'hold', dur: 8, act: 'inside' }];
      const R = LF.spots.patrol[ag.post && ag.post.z < 0 ? 'summit' : 'base'], S = []; ag.round = ag.round || 0;
      for (let k = 0; k < 3 && R.length; k++) { const p = R[ag.round++ % R.length]; S.push(walkTo({ x: p.x, z: p.z }, { act: 'patrol', dst: 'Patrol round' }), { t: 'idle', dur: rr(6, 15), pose: 'look', act: 'patrol', dst: 'Patrol round' }); }
      S.push(walkTo({ x: ag.post.x, z: ag.post.z }, { act: 'walk', dst: 'Post' }), { t: 'work', dur: rr(20, 40), act: 'work', dst: '' }); return S; }
    if (ag.noct ? c.hour > 7.4 && c.hour < 22 : open) {
      if (ag.role === 'operator') return [{ t: 'work', dur: rr(18, 40), act: 'work', dst: '' }, { t: 'idle', dur: rr(3.5, 6), pose: 'wave', act: 'wave', dst: '', face: ag.post.face + Math.PI + rr(-0.4, 0.4) }];
      return [{ t: 'work', dur: rr(30, 70), act: 'work', dst: '' }]; }
    return [{ t: 'hold', dur: 8, act: 'inside' }]; }
  function planHome(ag, c) { const h = hotelFor(ag); return [walkTo(h.door, { act: 'walk', dst: h.name }), { t: 'enter', bld: h, dur: 30 + rnd() * 20, hold: true, act: 'inside', dst: h.name }]; }
  function plan(ag) {
    const c = ctx(); let S;
    if (ag.role === 'operator' || ag.role === 'barista' || ag.role === 'shop' || ag.role === 'patrol' || ag.role === 'instructor') S = planStaff(ag, c);
    else if (ag.role === 'child' || ag.role === 'friend') S = [];                                         // follows its parent
    else { const pop = c.pop; if (ag.th >= pop) S = ag.mode === 'inside' ? [{ t: 'hold', dur: 6, act: 'inside' }] : planHome(ag, c); else if (ag.mode === 'inside' && ag.holdHome) S = [{ t: 'out', bld: hotelFor(ag) }]; else S = ag.role === 'sporty' ? planSport(ag, c) : planCasual(ag, c, ag.role === 'parent'); }
    ag.steps = S;
  }
  // ------------------------------------------------------------------- step execution
  // walkers never cross the circle under a bullwheel (the seats sweep round it): a leg that would is bent round the circle by one waypoint (M3.7)
  const WHEELS = B.list.filter(b => b.terminal).map(b => ({ x: b.x, z: b.z, r: b.term.R + 1.0 }));
  const detour = (ag, pts) => { const out = [];      // every leg is checked against every obstacle; a leg that cuts one is split at a waypoint beside it and both halves are checked again
    const leg = (ax, az, bx, bz, depth, side) => { if (depth < 6) { let bw = null, bt = 2, bsg = 1; for (const w of WHEELS) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; if (L2 < 1e-6) continue; const t = ((w.x - ax) * dx + (w.z - az) * dz) / L2; if (t <= 0.02 || t >= 0.98) continue; const px = ax + dx * t - w.x, pz = az + dz * t - w.z; if (Math.hypot(px, pz) < w.r && t < bt) { bt = t; bw = w; bsg = side || ((dx * (w.z - az) - dz * (w.x - ax)) > 0 ? -1 : 1); } }
        if (bw) { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), wx = bw.x - dz / L * bsg * (bw.r + 0.7), wz = bw.z + dx / L * bsg * (bw.r + 0.7); leg(ax, az, wx, wz, depth + 1, bsg); leg(wx, wz, bx, bz, depth + 1, bsg); return; } }
      out.push([bx, bz]); };
    let cx = ag.x, cz = ag.z; for (const p of pts) { leg(cx, cz, p[0], p[1], 0, 0); cx = p[0]; cz = p[1]; } return out; };
  // local avoidance (M3.7): walkers are kept out of the columns and the booth of a terminal (0.5 m margin) and, on their way to a queue, out of the circle under the bullwheel
  const TERMS = B.list.filter(b => b.terminal).map(b => b.term);
  // a run that ends on the circle under a bullwheel: the skier stops at the circle's rim (one short step), not under the swinging seats
  const rimOut = ag => { for (const t of TERMS) { const dx = ag.x - t.cx, dz = ag.z - t.cz, r = Math.hypot(dx, dz), R = t.R + 0.5; if (r < R) { const k = r > 1e-3 ? R / r : 0, qx = k ? dx * k : R, qz = k ? dz * k : 0, a = (ag.id % 9 - 4) * 0.2, ca = Math.cos(a), sa = Math.sin(a); ag.x = t.cx + qx * ca - qz * sa; ag.z = t.cz + qx * sa + qz * ca; } } place(ag); };      // people finishing the same run are spread a little along the rim
  const pushOut = ag => { for (const t of TERMS) { const dx = ag.x - t.cx, dz = ag.z - t.cz; if (dx * dx + dz * dz > 400) continue; let lx = dx * t.d.z - dz * t.d.x, tt = dx * t.d.x + dz * t.d.z, ch = false, hard = false, core = false;
      for (const sd of t.solids) { if (sd.n !== 'column' && sd.n !== 'booth') continue; const m = 0.5; if (lx > sd.x0 - m && lx < sd.x1 + m && tt > sd.t0 - m && tt < sd.t1 + m) { if (lx > sd.x0 - 0.25 && lx < sd.x1 + 0.25 && tt > sd.t0 - 0.25 && tt < sd.t1 + 0.25) core = true; const a = lx - (sd.x0 - m), b = sd.x1 + m - lx, c = tt - (sd.t0 - m), d = sd.t1 + m - tt; let tx = 0, tz = 0; { const r = ag.route && ag.route[ag.rp]; if (r) { tx = r[0] - ag.x; tz = r[1] - ag.z; } } const wl = tx * t.d.z - tz * t.d.x, wt = tx * t.d.x + tz * t.d.z, tl = Math.hypot(wl, wt) + 1e-6, es = [[a, -1, 0], [b, 1, 0], [c, 0, -1], [d, 0, 1]];      // the walker leaves by the nearest edge that does not lead away from its target
        let e = null; for (const q of es) if ((q[1] * wl + q[2] * wt) / tl > -0.2 && (!e || q[0] < e[0])) e = q; if (!e) for (const q of es) if (!e || q[0] < e[0]) e = q;
        if (e[1] < 0) lx = sd.x0 - m; else if (e[1] > 0) lx = sd.x1 + m; else if (e[2] < 0) tt = sd.t0 - m; else tt = sd.t1 + m; ch = true; hard = true; } }
      if (ag.stage !== 3 && !ag.mnt) { const r = Math.hypot(lx, tt), R = t.R + 0.4; if (r < R && r > 1e-4) { lx *= R / r; tt *= R / r; ch = true; if (r < t.R + 0.25) hard = true; } }
      if (ch) { const nx = t.cx + lx * t.d.z + tt * t.d.x, nz = t.cz - lx * t.d.x + tt * t.d.z, mx = nx - ag.x, mz = nz - ag.z, ml = Math.hypot(mx, mz), cap = core ? 0.25 : hard ? 0.2 : 0.09, k = ml > cap ? cap / ml : 1; if (!blockedAt(ag.x + mx * k, ag.z + mz * k, 0) || blockedAt(ag.x, ag.z, 0)) { if (hard) { const rm = 0.25 - (ag.adjH || 0); if (rm > 0) { const kk = Math.min(1, rm / Math.max(1e-9, Math.hypot(mx * k, mz * k))); ag.x += mx * k * kk; ag.z += mz * k * kk; ag.adjH = (ag.adjH || 0) + Math.hypot(mx * k, mz * k) * kk; } } else nudge(ag, mx * k, mz * k); } } } };      // never pushed from a column into a wall      // eased: a walker that starts inside a column margin or the wheel circle (a run ends at the terminal) is led out at up to 1.5 m/s per call, not snapped
  // a run that starts at a lift's top terminal begins beyond the bullwheel circle (skiers never start under the swinging seats)
  const runOff = r => { const q = r.path.at(0); let off = 2; for (const t of TERMS) if (Math.hypot(q.x - t.cx, q.z - t.cz) < t.R + 5) off = 2 + Math.round(t.R + 4);
    for (let k = 0; k < 8 && inColumn(r.path.at(off)); k++) off += 1.5;      // the start point never lies within reach of a column or booth (walkers there would be pushed back from it)
    return off; };
  const inColumn = q => { for (const t of TERMS) { const dx = q.x - t.cx, dz = q.z - t.cz; if (dx * dx + dz * dz > 400) continue; const lx = dx * t.d.z - dz * t.d.x, tt = dx * t.d.x + dz * t.d.z; for (const sd of t.solids) if ((sd.n === 'column' || sd.n === 'booth') && lx > sd.x0 - 0.8 && lx < sd.x1 + 0.8 && tt > sd.t0 - 0.8 && tt < sd.t1 + 0.8) return true; } return false; };
  // a navigation node that sits under a bullwheel (the mid station's walking-graph node) can never be reached once walkers are pushed out of the wheel: such interior waypoints are dropped
  const inSolid = (x, z) => { for (const t of TERMS) { const dx = x - t.cx, dz = z - t.cz; if (dx * dx + dz * dz > 400) continue; const lx = dx * t.d.z - dz * t.d.x, tt = dx * t.d.x + dz * t.d.z; for (const sd of t.solids) { if (sd.n !== 'column' && sd.n !== 'booth') continue; if (lx > sd.x0 - 0.4 && lx < sd.x1 + 0.4 && tt > sd.t0 - 0.4 && tt < sd.t1 + 0.4) return true; } } return false; };      // inside a terminal column or booth margin (pushOut keeps walkers out of it)
  const inWheel = (x, z) => { for (const t of TERMS) if (Math.hypot(x - t.cx, z - t.cz) < t.R + 0.45) return true; return false; };
  // ---- M3.9: pedestrian routing around buildings. Straight legs that cross a building footprint (plus 0.9 m of wall and plinth) are replaced by a path over a 1 m grid (A*, 8-neighbours,
  // deterministic, only for blocked legs), smoothed by line of sight; a walker that still ends up inside a footprint (a crowd shove) is eased out towards the nearest edge, never teleported.
  const rects = []; for (const b of B.list) { if (b.terminal || b.kind === 'station' || b.role === 'station') continue; const c = Math.cos(b.face), s = Math.sin(b.face);
    if (b.kind === 'hotel') { const w = b.size.w, d = b.size.d - 6, add = (lx, lz, hw, hd) => rects.push({ cx: b.x + lx * c + lz * s, cz: b.z - lx * s + lz * c, c, s, hw, hd }); add(0, 0, w / 2, d / 2); for (const sx of [-1, 1]) add(sx * (w / 2 - 4), d / 2 + 3, 4, 3); }      // the hotel is a block with two front wings around a courtyard
    else rects.push({ cx: b.x, cz: b.z, c, s, hw: b.size.w / 2, hd: b.size.d / 2 }); }
  for (const r of rects) r.R2 = (r.hw + r.hd + 1.2) * (r.hw + r.hd + 1.2);
  // terminal columns and booths: planning treats them as small walls too (only with a margin of at least 0.5 m, so footprint tests at 0 are unchanged)
  const srects = []; for (const t of TERMS) for (const sd of t.solids) { if (sd.n !== 'column' && sd.n !== 'booth') continue; const q = t.W((sd.x0 + sd.x1) / 2, (sd.t0 + sd.t1) / 2); srects.push({ cx: q.x, cz: q.z, c: t.d.z, s: t.d.x, hw: (sd.x1 - sd.x0) / 2, hd: (sd.t1 - sd.t0) / 2 }); }
  // obstacles are bucketed in 12 m cells (each registered in every cell its reach touches), so a point test looks at a handful of them
  const CELL = 12, bk = new Map(), reg = (o, rad) => { for (let ix = Math.floor((o.cx - rad) / CELL); ix <= Math.floor((o.cx + rad) / CELL); ix++) for (let iz = Math.floor((o.cz - rad) / CELL); iz <= Math.floor((o.cz + rad) / CELL); iz++) { const k = ix * 4096 + iz; let a = bk.get(k); if (!a) bk.set(k, a = []); a.push(o); } };
  for (const r of rects) reg(r, Math.hypot(r.hw, r.hd) + 3); for (const r of srects) { r.col = true; reg(r, Math.hypot(r.hw, r.hd) + 3); } for (const t of TERMS) { const o = { cx: t.cx, cz: t.cz, wheel: t.R }; reg(o, t.R + 3); }
  const NONE = [];
  const blockedAt = (x, z, m) => { const l = bk.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || NONE;
    for (let i = 0; i < l.length; i++) { const r = l[i], dx = x - r.cx, dz = z - r.cz;
      if (r.wheel !== undefined) { if (m >= 0.9 && dx * dx + dz * dz < (r.wheel + m) * (r.wheel + m)) return true; continue; }
      if (r.col && m < 0.5) continue; const lx = dx * r.c - dz * r.s, lz = dx * r.s + dz * r.c; if (Math.abs(lx) < r.hw + m && Math.abs(lz) < r.hd + m) return true; } return false; };
  const solidAt = (x, z, m) => { const l = bk.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || NONE; for (let i = 0; i < l.length; i++) { const r = l[i], dx = x - r.cx, dz = z - r.cz; if (r.wheel !== undefined) { if (m >= 0.9 && dx * dx + dz * dz < (r.wheel + m) * (r.wheel + m)) return true; continue; } if (!r.col) continue; const lx = dx * r.c - dz * r.s, lz = dx * r.s + dz * r.c; if (Math.abs(lx) < r.hw + m && Math.abs(lz) < r.hd + m) return true; } return false; };
  const legClear = (ax, az, bx, bz, m) => { const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.6)); for (let i = 1; i < n; i++) { const t = i / n; if (blockedAt(ax + (bx - ax) * t, az + (bz - az) * t, m)) return false; } return true; };
  const GM = 1.0, NB = { routes: 0, searched: 0, failed: 0 }; NP.navStats = NB;
  function routeAround(ax, az, bx, bz) {
    if (legClear(ax, az, bx, bz, 0.9)) return [[bx, bz]];
    if (Math.hypot(bx - ax, bz - az) < 3 && !blockedAt(bx, bz, 0.2) && legClear(ax, az, bx, bz, 0.2)) return [[bx, bz]];      // a short step along a wall: no search
    if (blockedAt(ax, az, 0.2)) { const nf = nearestFree(ax, az); if (nf) return [nf].concat(routeAround(nf[0], nf[1], bx, bz)); }      // standing inside a footprint: first out to the nearest free ground, then round
    { const L = Math.hypot(bx - ax, bz - az); if (L > 110) { let mx = ax + (bx - ax) * 90 / L, mz = az + (bz - az) * 90 / L; const nf = nearestFree(mx, mz); if (nf) { mx = nf[0]; mz = nf[1]; } return routeAround(ax, az, mx, mz).concat(routeAround(mx, mz, bx, bz)); } }      // a long leg is searched in stretches of about 90 m (the search window is limited)
    NB.searched++;
    for (const [pad, mg] of [[8, 1.1], [22, 1.1], [45, 1.1], [45, 0.7]]) { const r = searchAround(ax, az, bx, bz, pad, mg); if (r) return r; } NB.failed++; (NB.log = NB.log || []).length < 6 && NB.log.push([ax, az, bx, bz, blockedAt(ax, az, 0), blockedAt(bx, bz, 0.2)].map(v => typeof v === 'number' ? +v.toFixed(1) : v)); return [[bx, bz]]; }
  const SB = { g: new Float32Array(220 * 220), from: new Int32Array(220 * 220), closed: new Uint8Array(220 * 220), fr: new Uint8Array(220 * 220), f: new Float32Array(220 * 220) };      // search buffers, reused
  function searchAround(ax, az, bx, bz, GPAD, MG) {
    const x0 = Math.min(ax, bx) - GPAD, z0 = Math.min(az, bz) - GPAD, W = Math.min(220, Math.ceil((Math.abs(bx - ax) + GPAD * 2) / GM)), H = Math.min(220, Math.ceil((Math.abs(bz - az) + GPAD * 2) / GM)), N = W * H;
    const cell = (x, z) => Math.max(0, Math.min(W - 1, Math.floor((x - x0) / GM))) + Math.max(0, Math.min(H - 1, Math.floor((z - z0) / GM))) * W, cx = i => x0 + ((i % W) + 0.5) * GM, cz = i => z0 + (((i / W) | 0) + 0.5) * GM;
    const g = SB.g.subarray(0, N).fill(1e9), from = SB.from.subarray(0, N).fill(-1), closed = SB.closed.subarray(0, N).fill(0), s0 = cell(ax, az), e0 = cell(bx, bz), heap = [s0], f = SB.f.subarray(0, N); g[s0] = 0; f[s0] = Math.hypot(bx - ax, bz - az);
    const fr = SB.fr.subarray(0, N).fill(0), free0 = i => { const x = cx(i), z = cz(i); return !blockedAt(x, z, MG) || ((Math.hypot(x - ax, z - az) < 3.6 || Math.hypot(x - bx, z - bz) < 3.6) && !blockedAt(x, z, 0.2) && !solidAt(x, z, 0.5)); }; const free = i => { let v = fr[i]; if (!v) fr[i] = v = free0(i) ? 1 : 2; return v === 1; };      // next to the start and goal the wall margin shrinks, so a walker standing at a wall can find its way along it
    const push = i => { heap.push(i); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[heap[k]]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } }, pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let l = k * 2 + 1, r = l + 1, m = k; if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l; if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r; if (m === k) break; const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m; } } return top; };
    let found = false; while (heap.length) { const u = pop(); if (closed[u]) continue; closed[u] = 1; if (u === e0) { found = true; break; } const ux = u % W, uz = (u / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const vx = ux + dx, vz = uz + dz; if (vx < 0 || vz < 0 || vx >= W || vz >= H) continue; const v = vx + vz * W; if (closed[v] || !free(v)) continue; const ng = g[u] + (dx && dz ? 1.4142 : 1) * GM; if (ng < g[v]) { g[v] = ng; from[v] = u; f[v] = ng + Math.hypot(bx - cx(v), bz - cz(v)); push(v); } } }
    if (!found) return null;
    const pts = [[bx, bz]]; for (let i = from[e0]; i !== -1 && i !== s0; i = from[i]) pts.push([cx(i), cz(i)]); pts.reverse();      // cell centres from the start to the goal
    const out = []; let px = ax, pz = az, j = 0; while (j < pts.length) { let k = pts.length - 1; while (k > j && !legClear(px, pz, pts[k][0], pts[k][1], 0.9)) k--; out.push(pts[k]); px = pts[k][0]; pz = pts[k][1]; j = k + 1; } out[out.length - 1] = [bx, bz]; return out;
  }
  const nearestFree = (x, z) => { if (!blockedAt(x, z, 1.0)) return null; for (let r = 1; r <= 16; r += 0.75) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!blockedAt(px, pz, 1.0)) return [px, pz]; } return null; };      // a destination inside a footprint (a prop placed on a building) becomes the nearest free spot
  const routeBuildings = (ag, pts) => { const out = []; let cx = ag.x, cz = ag.z; for (let i = 0; i < pts.length; i++) { let q = pts[i], qx = Array.isArray(q) ? q[0] : q.x, qz = Array.isArray(q) ? q[1] : q.z; if (i === pts.length - 1) { const f = nearestFree(qx, qz); if (f) { qx = f[0]; qz = f[1]; } for (const t of TERMS) { const wx = qx - t.cx, wz = qz - t.cz, wr = Math.hypot(wx, wz), R = t.R + 0.8; if (wr < R) { const k = wr > 1e-3 ? R / wr : 0; qx = t.cx + (k ? wx * k : R); qz = t.cz + (k ? wz * k : 0); } } }      /* a destination under a bullwheel moves to its rim */ if (i < pts.length - 1 && blockedAt(qx, qz, 0.9)) continue; for (const w of routeAround(cx, cz, qx, qz)) out.push(w); cx = qx; cz = qz; } NB.routes++; return out; };
  // sideways corrections (leaving a wall, keeping apart, leaving a wheel circle) share one budget of 0.1 m per step per person, so a walker is never shoved faster than 1 m/s on top of its own walk
  const nudge = (ag, dx, dz) => { const l = Math.hypot(dx, dz), room = 0.16 - (ag.adj || 0); if (l < 1e-9 || room <= 0) return; const k = l > room ? room / l : 1; ag.x += dx * k; ag.z += dz * k; ag.adj = (ag.adj || 0) + l * k; };
  const nudgeS = (ag, dx, dz) => { const l = Math.hypot(dx, dz), room = 0.34 - (ag.adjS || 0); if (l < 1e-9 || room <= 0) return; const k = l > room ? room / l : 1; ag.x += dx * k; ag.z += dz * k; ag.adjS = (ag.adjS || 0) + l * k; };      // the same for separation from other people
  const easeOutOfBuildings = (ag, dt) => { if ((ag.mode !== 'walk' && ag.mode !== 'follow') || ag.hid || ag.stage === 3) return; for (let i = 0; i < rects.length; i++) { const r = rects[i], dx = ag.x - r.cx, dz = ag.z - r.cz; if (dx * dx + dz * dz > r.R2) continue; const lx = dx * r.c - dz * r.s, lz = dx * r.s + dz * r.c, ex = r.hw + 0.15 - Math.abs(lx), ez = r.hd + 0.15 - Math.abs(lz); if (ex > 0 && ez > 0) { const mv = Math.min(Math.min(ex, ez), 3 * dt), ox = ex < ez ? (lx < 0 ? -1 : 1) * mv : 0, oz = ex < ez ? 0 : (lz < 0 ? -1 : 1) * mv; ag.x += ox * r.c + oz * r.s; ag.z += -ox * r.s + oz * r.c; place(ag); return; } } };
  NP.easeOut = easeOutOfBuildings; NP.navTools = { blockedAt, legClear, routeAround };
  // M3.12: the lake (shoreline radii, fishing spots, six paddling lanes) from the real heightfield; the spots keep clear of buildings
  NP.lake = buildLakeSites(Hs, WATER_Y, L.lake, (x, z) => blockedAt(x, z, 1.5)); NP.lake.slots = new Array(12).fill(null);
  const wp = (ag, pts) => { if (ag.stage === 0 && ag.step && ag.step.t === 'ski') rimOut(ag); if (pts.length > 1) pts = pts.filter((q, i) => i === pts.length - 1 || !inWheel(Array.isArray(q) ? q[0] : q.x, Array.isArray(q) ? q[1] : q.z)); ag.route = detour(ag, routeBuildings(ag, pts)); ag.rp = 0; ag.mode = 'walk'; place(ag); };
  function walkRoute(ag, to) { const d = Math.hypot(to.x - ag.x, to.z - ag.z); wp(ag, d < 24 ? [[to.x, to.z]] : nav.route(ag, to)); }
  function begin(ag, st) {
    if (ag.hid && blockedAt(ag.x, ag.z, 0.05)) { const f = nearestFree(ag.x, ag.z); if (f) { ag.x = f[0]; ag.z = f[1]; place(ag); } }      // coming out of a building (nobody sees it): appear on the ground in front of the wall
    ag.step = st; labelStep(ag, st); ag.t = 0; ag.hid = false;
    switch (st.t) {
      case 'walk': ag.pose = 'walk'; walkRoute(ag, st.to); break;
      case 'idle': ag.mode = 'idle'; ag.pose = st.pose || 'stand'; ag.t = st.dur; if (st.face !== undefined) ag.faceTo = st.face; else ag.faceTo = ag.yaw + rr(-0.8, 0.8); break;
      case 'work': ag.mode = 'idle'; ag.pose = 'work'; ag.t = st.dur; ag.faceTo = ag.post ? ag.post.face : ag.yaw; break;
      case 'meet': { ag.mode = 'meet'; ag.t = st.dur; ag.pose = st.kind === 'photo' ? (st.role === 'camera' ? 'photo' : 'pose') : st.kind === 'lesson' ? (st.role === 'instructor' ? 'demo' : 'lesson') : st.kind === 'view' ? st.pose : 'talk'; ag.onSkis = st.kind === 'lesson'; ag.speaking = false; ag.at = 0; if (ag.meetObj) LF.arrive(ag); break; }
      case 'life': { const S2 = []; if (st.what === 'rest') planRest(ag, ctx(), S2); else planChat(ag, ctx(), S2); ag.steps.unshift(...S2); ag.mode = 'idle'; ag.pose = 'stand'; ag.t = 0.01; ag.faceTo = undefined; break; }
      case 'rest': ag.mode = 'rest'; ag.t = st.dur; ag.blend = 0; ag.pose = 'stand'; ag.at = 0; ag.speaking = false; break;
      case 'hold': ag.mode = 'inside'; ag.t = st.dur; ag.hid = true; ag.pose = 'stand'; ag.actKey = 'inside'; break;
      case 'enter': ag.mode = 'inside'; ag.t = st.dur; ag.hid = true; ag.inBld = st.bld; ag.holdHome = !!st.hold; break;
      case 'out': ag.hid = false; ag.x = st.bld.door.x; ag.z = st.bld.door.z; place(ag); ag.holdHome = false; ag.mode = 'idle'; ag.t = 0.1; ag.pose = 'stand'; break;
      case 'cafe': { const b = st.cafe, free = b.seats.map((s, i) => i).filter(i => !(b.used || (b.used = {}))[i]); if (!free.length) { ag.mode = 'inside'; ag.hid = true; ag.t = st.dur * 0.4; ag.inBld = b; break; } const si = free[(rnd() * free.length) | 0]; b.used[si] = ag.id; ag.seat = si; ag.seatB = b; const s = b.seats[si]; ag.mode = 'sit'; ag.x = s.x; ag.z = s.z; ag.y = s.y - 0.15; ag.yaw = s.face; ag.pose = 'sit'; ag.t = st.dur; ag.hid = false; ag.sitY = s.y; break; }
      case 'ride': { const Lf = lifts[st.lift]; ag.stage = 0; const dir = st.dir || 'up'; ag.rdir = dir; const anchor = dir === 'up' ? stations[st.lift].bottomQ : stations[st.lift].topQ; ag.anchor = anchor; ag.pose = 'walk'; { const list = Q[st.lift][dir === 'down' ? 'top' : 'bottom']; qLane(list, ag);   /* walk to a point beside the tail, not through the line */  const bk = dir === 'down' ? stations[st.lift].backDown : stations[st.lift].back, sd = ag.id % 2 ? 12.4 : -3.6, A1 = qSlot(anchor, bk, dir === 'down', 0, sd, { x: 0, z: 0 }), A2 = qSlot(anchor, bk, dir === 'down', Math.max(list.length + 2, 7), sd, { x: 0, z: 0 }), A3 = qSlot(anchor, bk, dir === 'down', Math.max(list.length + 2, 7), 1, { x: 0, z: 0 }); walkRoute(ag, A1); { const e = ag.route.length ? ag.route[ag.route.length - 1] : [ag.x, ag.z]; ag.route = detour(ag, ag.route.concat(routeBuildings({ x: e[0], z: e[1] }, [[A2.x, A2.z], [A3.x, A3.z]]))); } } break; }      /* newcomers walk round the outside of the rails to the tail */
      case 'ski': { const r = T.runs[st.run]; ag.stage = 0; ag.pose = 'walk'; const off = runOff(r), p0 = r.path.at(off); walkRoute(ag, { x: p0.x, z: p0.z }); ag.sd = off; ag.vel = 1.2; ag.lat = 0; ag.jx = ag.jz = 0; ag.latPh = rnd() * 6; break; }
      case 'tube': { const r = T.runs[st.run]; ag.stage = 0; ag.pose = 'walk'; const off = runOff(r), p0 = r.path.at(off); walkRoute(ag, { x: p0.x, z: p0.z }); ag.sd = off; ag.vel = 0.8; ag.lat = 0; ag.latPh = rnd() * 6; break; }
      case 'water': { const LK = NP.lake, sl = LK.slots.indexOf(null); if (sl < 0) { ag.mode = 'idle'; ag.t = 0.05; ag.pose = 'stand'; break; }
        const th = Math.atan2(ag.z - LK.cz, ag.x - LK.cx); let best = th, bs = -1; for (let j = 0; j < 12; j++) { const a = th + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.35; let md = 9; for (const id of LK.slots) { const o = id !== null && NP.byId[id]; if (o && o.lk) md = Math.min(md, Math.abs(angDiff(a, o.lk.th))); } if (md > 0.9) { best = a; break; } if (md > bs) { bs = md; best = a; } }
        LK.slots[sl] = ag.id; ag.lk = { kind: st.kind, slot: sl, th: best, k: 1.02, k0: 0.27 + 0.62 * LANE_RANK[sl] / 11, dir: sl % 2 ? -1 : 1, v: st.kind === 'kayak' ? 1.5 : 1.0 }; ag.stage = 0; ag.pose = 'walk'; walkRoute(ag, LK.pt(best, 1.02, { x: 0, z: 0 })); break; }
      case 'fish': { const LK = NP.lake; let sp = null, bd = 1e9; for (const q of LK.spots) { if (q.user !== null) continue; const d = Math.hypot(q.x - ag.x, q.z - ag.z) + rnd() * 40; if (d < bd) { bd = d; sp = q; } } if (!sp) { ag.mode = 'idle'; ag.t = 0.05; ag.pose = 'stand'; break; }
        sp.user = ag.id; ag.spot = sp; ag.stage = 0; ag.pose = 'walk'; ag.fishT = 0; walkRoute(ag, { x: sp.x, z: sp.z }); break; }
      case 'carpet': { const cp = LI.carpet; ag.stage = 0; ag.pose = 'walk'; const q = QANCHOR; ag.anchor = q; { const list = NP.carpetQ || []; qLane(list, ag); walkRoute(ag, qSlot(q, QBACK, false, list.length, ag.id % 2 ? 4 : -3, { x: 0, z: 0 }, 1.05)); } break; }
      case 'skate': ag.mode = 'skate'; ag.pose = 'skate'; ag.t = st.dur; ag.sa = rnd() * TAU; ag.sdir = rnd() < 0.5 ? 1 : -1; ag.sr = rr(3, L.rink.r - 2); break;
      default: ag.mode = 'idle'; ag.t = 1;
    }
  }
  function finish(ag) { ag.step = null; const n = ag.steps.shift(); if (n) begin(ag, n); else { plan(ag); const m = ag.steps.shift(); if (m) begin(ag, m); else { ag.mode = 'idle'; ag.t = 2; ag.pose = 'stand'; } } }
  const heading = (ag, dx, dz, dt, rate = 8) => { if (dx * dx + dz * dz < 1e-6) return; const a = Math.atan2(dx, dz); ag.yaw += angDiff(ag.yaw, a) * (1 - Math.exp(-dt * rate)); };
  // after a waypoint was skipped or passed early the straight leg to the next one may cut a wall: plan the way round it from where the walker stands
  const fixLeg = ag => { const r = ag.route; if (!r || ((ag.stage === 1 || ag.stage === 3) && ag.step && ag.step.t === 'ride') || ag.rp >= r.length || r.length > 300 || blockedAt(ag.x, ag.z, 0.5)) return; const q = r[ag.rp]; if (legClear(ag.x, ag.z, q[0], q[1], 0.9)) return; const sub = routeAround(ag.x, ag.z, q[0], q[1]); ag.route = r.slice(0, ag.rp).concat(sub, r.slice(ag.rp + 1)); };
  function updateWalk(ag, dt, c) {
    let r = ag.route; if (!r || ag.rp >= r.length) { ag.spd = 0; stepArrive(ag); return; }
    { const rp0 = ag.rp; while (ag.rp < r.length - 1 && (inWheel(r[ag.rp][0], r[ag.rp][1]) || inSolid(r[ag.rp][0], r[ag.rp][1]))) ag.rp++; if (ag.rp !== rp0) { fixLeg(ag); r = ag.route; } }      // a waypoint under a bullwheel cannot be reached (the wheel pushes everyone out): skip it
    const tx = r[ag.rp][0], tz = r[ag.rp][1]; let dx = tx - ag.x, dz = tz - ag.z; const d = Math.hypot(dx, dz), slope = T.normalAt(ag.x, ag.z).y;
    let sp = ag.wsp * (ag.step && ag.step.run ? 1.4 : 1) * (c.storm > 0.6 ? 1.15 : 1) * (0.7 + 0.3 * slope) * (snowAt(ag.x, ag.z, c) && c.season !== 'winter' ? 0.85 : 1); if (ag.hurry) sp *= 1.3; sp = Math.min(sp, 3.2);      // a hurrying runner on a slope never exceeds a brisk jog
    const mv = Math.min(d, sp * dt); if (d > 1e-4) { ag.x += dx / d * mv; ag.z += dz / d * mv; } heading(ag, dx, dz, dt); ag.spd = sp; ag.phase += sp * dt * 2.3; pushOut(ag); easeOutOfBuildings(ag, dt); place(ag);
    // watchdog: a walker that made less than 0.25 m in 3 s (wedged between two overlapping bullwheel circles, a crowd at a door) gives up on that waypoint and takes the next; at the last one it simply arrives where it stands (no teleport)
    ag.wdT = (ag.wdT || 0) + dt; if (ag.wdT >= 1.5) { if (ag.wdD !== undefined && ag.wdR === ag.rp && d > ag.wdD - 0.25 && d > 0.35) { const w0 = r[ag.rp]; ag.rp++; while (ag.rp < r.length - 1 && Math.hypot(r[ag.rp][0] - w0[0], r[ag.rp][1] - w0[1]) < 2) ag.rp++; if (ag.rp >= r.length - 1) { const fz = r[r.length - 1]; if (Math.hypot(fz[0] - ag.x, fz[1] - ag.z) > 3) { ag.rp = r.length - 1; ag.wdN = (ag.wdN || 0) + 1; if (ag.wdN >= 3) { ag.wdN = 0; NB.wdGive = (NB.wdGive || 0) + 1; if (ag.step && ag.step.act === 'stroll') ag.rp = r.length; else { NB.wdSide = (NB.wdSide || 0) + 1; const hx = Math.sin(ag.yaw), hz = Math.cos(ag.yaw), sd = ag.id % 2 ? 1 : -1; ag.x += -hz * sd * 0.9; ag.z += hx * sd * 0.9; pushOut(ag); place(ag); } } } } NB.skipped = (NB.skipped || 0) + 1; fixLeg(ag); } else ag.wdN = 0;      /* the last waypoint is only given up within 3 m of it; progress clears the stall count */ ag.wdT = 0; ag.wdD = d; ag.wdR = ag.rp; }
    if (d < 0.35 || (ag.rp < r.length - 1 && d < 1.4)) { ag.rp++; fixLeg(ag); }
    if (ag.rp >= r.length) { ag.spd = 0; stepArrive(ag); }
  }
  function stepArrive(ag) {
    const st = ag.step; if (!st) { finish(ag); return; }
    if (st.t === 'walk') { finish(ag); return; }
    if (st.t === 'ride' && ag.stage === 0) { ag.stage = 1; ag.mode = 'queue'; ag.pose = 'stand'; const q = Q[st.lift][ag.rdir === 'down' ? 'top' : 'bottom']; ag.qlane = qFree(q); q.push(ag); ag.qset = false; ag.qu = undefined; ag.actKey = 'queue'; return; }
    if (st.t === 'ride' && ag.stage === 3) { finish(ag); return; }
    if (st.t === 'water') { if (ag.stage === 0 && ag.lk) { ag.stage = 1; ag.mode = 'water'; ag.pose = ag.lk.kind; ag.t = st.dur; ag.phase = 0; ag.vel = 0; ag.actKey = st.act; NP.lake.pt(ag.lk.th, ag.lk.k, qTail); ag.x = qTail.x; ag.z = qTail.z; } else finish(ag); return; }
    if (st.t === 'fish') { if (ag.stage === 0 && ag.spot) { ag.stage = 1; ag.mode = 'fish'; ag.pose = 'fish'; ag.t = st.dur; ag.fishT = 0; ag.sitF = ag.id % 3 === 0; ag.actKey = st.act; } else finish(ag); return; }
    if (st.t === 'ski' || st.t === 'tube') { if (ag.stage === 0) { ag.stage = 1; { const q0 = T.runs[st.run].path.at(runOff(T.runs[st.run])); ag.yaw = Math.atan2(q0.dx, q0.dz); }   /* push off down the line */ ag.mode = st.t === 'ski' ? (st.bike ? 'bike' : 'ski') : 'tube'; ag.pose = st.t === 'ski' ? (st.bike ? 'bike' : ag.gear === 'board' ? 'board' : 'ski') : 'tube'; { const r0 = T.runs[st.run], o0 = runOff(r0); ag.vel = 1.2; joinRun(ag, r0, Math.max(0, o0 - 6), o0 + 8); } ag.y = Hs(ag.x, ag.z); ag.actKey = st.act; } else finish(ag); return; }
    if (st.t === 'carpet') { if (ag.stage === 0) { ag.stage = 1; ag.mode = 'queue'; ag.pose = 'stand'; NP.carpetQ = NP.carpetQ || []; ag.qlane = qFree(NP.carpetQ); NP.carpetQ.push(ag); ag.qset = false; ag.qu = undefined; ag.actKey = 'queue'; } else if (ag.stage === 3) finish(ag); return; }
    finish(ag);
  }
  // ---- follow a run centre line downhill
  // M3.11: put a skier onto the next piste segment (or onto its first one at push-off) without a visible snap: nearest point of the new centre line within a window, the sideways offset that keeps the
  // skier where it is, and a small residual (decaying over about a second) that carries the corner between two segments that meet at an angle
  function joinRun(ag, r2, s0, s1) {
    let best = s0, bd = 1e9; for (let s2 = s0; s2 <= Math.min(s1, r2.path.len); s2 += 0.5) { const p2 = r2.path.at(s2), d2 = Math.hypot(p2.x - ag.x, p2.z - ag.z); if (d2 < bd) { bd = d2; best = s2; } }
    const p2 = r2.path.at(best), l2 = Math.hypot(p2.dx, p2.dz) || 1; ag.sd = best; ag.lat = clamp((ag.x - p2.x) * (-p2.dz / l2) + (ag.z - p2.z) * (p2.dx / l2), -r2.w * 0.5, r2.w * 0.5);
    const v = Math.max(ag.vel || 0, 1) * 0.1, sN = Math.min(r2.path.len, best + v), pN = r2.path.at(sN), lN = Math.hypot(pN.dx, pN.dz) || 1; ag.jx = ag.x + Math.sin(ag.yaw) * v - (pN.x + (-pN.dz / lN) * ag.lat); ag.jz = ag.z + Math.cos(ag.yaw) * v - (pN.z + (pN.dx / lN) * ag.lat);
  }
  function updateRun(ag, dt, c, tube, bike) {
    const st = ag.step, r = T.runs[st.run], len = r.path.len, g = RUN_SPEED[r.grade] * (tube ? 0.9 : bike ? 0.92 : 1), near = ag.sd / len;
    const nxs = !tube && st.desc && ag.steps[0] && ag.steps[0].t === 'ski' && ag.steps[0].desc === st.desc && Math.hypot(T.runs[ag.steps[0].run].path.at(0).x - ag.x, T.runs[ag.steps[0].run].path.at(0).z - ag.z) < 12 ? ag.steps[0] : null, cont = !!nxs;      // M3.11: the next piste segment of the same descent: ski straight on (no walking between segments, no slowing at stations or junctions)
    const target = g * (0.6 + 0.5 * ag.skill) * (ag.child ? 0.7 : 1) * (c.storm > 0.7 ? 0.8 : 1) * (1 - 0.12 * (c.fog || 0)) * (cont ? 1 : 1 - smooth(0.92, 1, near) * 0.9) * (bike || snowAt(ag.x, ag.z, c) ? 1 : 0.35);
    ag.vel += (target - ag.vel) * (1 - Math.exp(-dt * 0.7)); ag.sd += ag.vel * dt; if (!tube && !bike && c.season !== 'winter' && ag.sd > 14 && !snowAt(ag.x, ag.z, c)) { ag.mode = 'walk'; ag.stage = 2; ag.pose = 'walk'; ag.spd = 0; ag.steps.unshift(walkTo({ x: L.gondola.mid[0] - 6, z: L.gondola.mid[1] + 14 }, { act: 'walk', dst: 'Mid Station' })); finish(ag); return; } if (ag.sd >= len - 3 && nxs) { ag.steps.shift(); ag.step = nxs; labelStep(ag, nxs); joinRun(ag, T.runs[nxs.run], 0, 25); ag.actKey = nxs.act; NB.joined = (NB.joined || 0) + 1; return; } if (ag.sd >= len - 3) { ag.mode = 'walk'; ag.stage = 2; ag.pose = 'walk'; ag.spd = 0; finish(ag); return; }
    const q = r.path.at(ag.sd), qa = r.path.at(Math.max(0, ag.sd - 4)), qb = r.path.at(Math.min(len, ag.sd + 4)), l = Math.hypot(qb.x - qa.x, qb.z - qa.z) || 1, nx = -(qb.z - qa.z) / l, nz = (qb.x - qa.x) / l; const wob = tube ? 0.18 : bike ? 0.2 : (ag.gear === 'board' ? 0.34 : 0.27); ag.latPh += dt * ag.vel * (tube ? 0.12 : 0.17);
    const inPark = !tube && !bike && r.grade === 'park' && T.park && T.park.active, tl = inPark ? T.park.lanes[ag.id % 2 ? 'jump' : 'jib'] + Math.sin(ag.latPh) * 0.25 : (Math.sin(ag.latPh) * r.w * wob + (ag.id % 5 - 2) * r.w * 0.05) * (r.hw ? Math.min(1, (r.edge || SKI_EDGE) * r.hw(ag.sd) / (r.w * (wob + 0.1))) : 1) * Math.min(1, ag.sd / SKI_PUSH); const px = ag.x, pz = ag.z; ag.lat += (tl - ag.lat) * (1 - Math.exp(-dt * 2.4));
    ag.x = q.x + nx * ag.lat; ag.z = q.z + nz * ag.lat; if (ag.jx || ag.jz) { ag.x += ag.jx; ag.z += ag.jz; const k = Math.exp(-dt * 2.2); ag.jx *= k; ag.jz *= k; if (Math.abs(ag.jx) + Math.abs(ag.jz) < 0.01) ag.jx = ag.jz = 0; } ag.y = Hs(ag.x, ag.z); if (inPark) ag.y = T.park.groundY(ag.x, ag.z); heading(ag, ag.x - px + 1e-6 * q.dx, ag.z - pz + 1e-6 * q.dz, dt, 6); const turn = Math.cos(ag.latPh) * 0.17 * ag.vel * 0.1; ag.roll += (turn * 2.2 - ag.roll) * (1 - Math.exp(-dt * 5)); ag.spd = ag.vel;
    if (!tube && !bike && ag.vel > 8 && rnd() < dt * 0.0016 * (1.4 - ag.skill) * (1 + 0.8 * c.storm)) { ag.mode = 'fall'; ag.fall = 2.6; ag.pose = 'fall'; ag.actKey = 'fall'; }
    if (tube) ag.spin = (ag.spin || 0) + dt * 0.5 * Math.sin(ag.latPh * 0.7);
  }
  // ---- M3.12 the lake. A craft follows a polar lane round the lake (radius = a share k of the local shoreline radius, so it never leaves the water); it leaves the shore inwards,
  // paddles its lane and comes back to the shore when its time is up, the season stops allowing the activity, or the weather turns (rain, storm, a gale)
  const tpt = { x: 0, z: 0 }, LANE_RANK = [0, 6, 3, 9, 1, 7, 4, 10, 2, 8, 5, 11];      // twelve concentric lanes (a share of the shoreline radius, 0.27-0.89); consecutive reservations take lanes far apart

  function updateWater(ag, dt, c) {
    const LK = NP.lake, w = ag.lk; if (!w) { ag.mode = 'idle'; ag.t = 0.1; return; }
    ag.t -= dt; ag.phase += dt; const out = ag.t <= 0 || !seasonAllows(c.season, w.kind) || bad0(c) || c.wind >= 0.75;
    const tk = out ? 1.04 : w.k0, R = LK.shoreR(w.th), dk = 0.85 * dt / Math.max(R, 20); w.k += clamp(tk - w.k, -dk, dk);
    w.th += w.dir * w.v * dt / Math.max(10, R * w.k) * (Math.abs(w.k - tk) > 0.02 ? 0.5 : 1);
    // water-space separation: lanes are concentric so craft on their own lanes never meet; craft crossing the lanes (launching, coming back) can. A craft keeps 2.8 m from every lower-numbered craft by sidestepping smoothly
    // (an offset that follows the push and relaxes to zero, never onto land), so two craft never overlap and nobody freezes in the water
    let px = 0, pz = 0; LK.pt(w.th, w.k, tpt);
    for (const id of LK.slots) { if (id === null || id >= ag.id) continue; const o = NP.byId[id]; if (!o || o === ag || !o.lk || o.mode !== 'water') continue; const ex = tpt.x + (w.ox || 0) - o.x, ez = tpt.z + (w.oz || 0) - o.z, nd = Math.hypot(ex, ez); if (nd < 2.8) { const u = nd > 0.05 ? 1 / nd : 0, f = 2.8 - nd; px += (nd > 0.05 ? ex * u : Math.cos(w.th + 1.57)) * f; pz += (nd > 0.05 ? ez * u : Math.sin(w.th + 1.57)) * f; } }
    { const pl = Math.hypot(px, pz); if (pl > 3) { px *= 3 / pl; pz *= 3 / pl; } const kk = 1 - Math.exp(-dt * 4); w.ox = (w.ox || 0) + (px - (w.ox || 0)) * kk; w.oz = (w.oz || 0) + (pz - (w.oz || 0)) * kk; if (Hs(tpt.x + w.ox, tpt.z + w.oz) > WATER_Y - 0.25) { w.ox *= 0.5; w.oz *= 0.5; } }
    const x0 = ag.x, z0 = ag.z; ag.x = tpt.x + (w.ox || 0); ag.z = tpt.z + (w.oz || 0); ag.y = WATER_Y + 0.04 + Math.sin(ag.phase * 1.3 + ag.id) * 0.025 + Math.sin(ag.phase * 2.1 + ag.id * 2) * 0.012;
    const dx = ag.x - x0, dz = ag.z - z0; if (dx * dx + dz * dz > 1e-9) heading(ag, dx, dz, dt, 3); ag.spd = ag.vel = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    if (out && w.k >= 1.03) { releaseLake(ag); ag.mode = 'walk'; ag.stage = 2; ag.pose = 'walk'; ag.spd = 0; place(ag); finish(ag); } }
  function updateFish(ag, dt, c) {
    const sp = ag.spot; if (!sp) { ag.mode = 'idle'; ag.t = 0.1; return; }
    ag.t -= dt; ag.phase += dt; ag.fishT += dt; ag.spd = 0; const k = 1 - Math.exp(-dt * 3); ag.x += (sp.x - ag.x) * k; ag.z += (sp.z - ag.z) * k; place(ag); ag.yaw += angDiff(ag.yaw, sp.face) * (1 - Math.exp(-dt * 4));
    if (ag.t <= 0 || !seasonAllows(c.season, 'fish') || bad0(c)) { releaseLake(ag); ag.mode = 'walk'; ag.stage = 2; ag.pose = 'walk'; finish(ag); } }
  // ---- lifts
  const seatPos = (Lf, c, ag, out) => { const n = c.occ.indexOf(ag); out.x = c.x; out.z = c.z; out.y = c.y; if (Lf.type === 'chair') { const k = n - (Lf.cap - 1) / 2, rx = c.hz, rz = -c.hx; out.x += rx * k * 0.95; out.z += rz * k * 0.95; } return out; };
  const tp = {};
  const unSp = { x: 0, y: 0, z: 0 };
  function updateLifts(dt) {
    for (const [id, Lf] of Object.entries(lifts)) { const q = Q[id], st = stations[id];
      for (const c of Lf.carriers) {
        const prev = c.prev === undefined ? c.u : c.prev;
        // arrivals
        if (c.occ.length) for (let n0 = c.occ.length, i = n0 - 1; i >= 0; i--) { const ag = c.occ[i], r = ag.ride; if (!r) { c.occ.splice(i, 1); continue; } const upEnd = r.dir === 'up' && c.u >= Lf.len - Lf.uT(3.2) && c.u < Lf.len + 2, downEnd = r.dir === 'down' && (c.u < prev || c.u >= 2 * Lf.len - Lf.uT(3.2)); if (upEnd || downEnd) { c.occ.splice(i, 1); ag.ride = null; ag.mnt = null; ag.mode = 'walk'; ag.pose = 'walk'; ag.hid = false; ag.stage = 3; const ex = upEnd ? st.exit : st.bottomExit, un = upEnd ? st.unloadUp : st.unloadDown; seatPos(Lf, c, ag, unSp); const k = i - (n0 - 1) / 2, ddx = un[1].x - unSp.x, ddz = un[1].z - unSp.z, dl = Math.hypot(ddx, ddz) || 1, ox = -ddz / dl * k * 0.8, oz = ddx / dl * k * 0.8;      // everyone leaving one cabin walks on a lane of their own (0.8 m apart)
          ag.x = unSp.x + (Lf.type === 'gondola' ? ox : 0); ag.z = unSp.z + (Lf.type === 'gondola' ? oz : 0); place(ag); wp(ag, [[un[1].x + ox, un[1].z + oz], [un[2].x + ox, un[2].z + oz], [ex.x + ox * 0.6, ex.z + oz * 0.6]]); ag.actKey = ag.step ? ag.step.act : 'walk'; if (ag.kid) releaseKid(ag); } }
        c.prev = c.u;
        // boarding
        if (q.bottom.length && Lf.boardable(c) && c.u > Lf.uT(1.7) && c.u < Lf.uT(3.9)) while (c.occ.length < Lf.cap && q.bottom.length) { const ag = q.bottom[0]; if (Math.hypot(ag.x - st.bottomQ.x, ag.z - st.bottomQ.z) > 4.2) break; q.bottom.shift(); board(Lf, c, ag, 'up'); }
        if (q.top.length && c.u > Lf.len + Lf.uT(1.7) && c.u < Lf.len + Lf.uT(3.9) && c.occ.length < Lf.cap) while (c.occ.length < Lf.cap && q.top.length) { const ag = q.top[0]; if (Math.hypot(ag.x - st.topQ.x, ag.z - st.topQ.z) > 4.2) break; q.top.shift(); board(Lf, c, ag, 'down'); }
      } }
  }
  function board(Lf, c, ag, dir) { ag.ride = { lift: Lf, c, dir }; ag.mode = 'ride'; ag.mnt = ag.parent ? null : { x: ag.x, z: ag.z, y: ag.y, t: 0, dur: clamp(Math.hypot(ag.x - c.x, ag.z - c.z) / 1.8, 1.7, 4.6) }; c.occ.push(ag); ag.pose = Lf.type === 'chair' ? 'sit' : 'stand'; ag.hid = false; ag.actKey = Lf.type === 'gondola' ? 'gondola' : 'chair'; if (ag.kid && c.occ.length < Lf.cap) { const k = ag.kid; k.ride = { lift: Lf, c, dir }; k.mode = 'ride'; k.mnt = { x: k.x, z: k.z, y: k.y, t: 0, dur: clamp(Math.hypot(k.x - c.x, k.z - c.z) / 1.8, 1.7, 4.6) }; c.occ.push(k); k.pose = ag.pose; k.hid = ag.hid; } }
  function releaseKid(p) { const k = p.kid; if (!k || !k.ride) return; const c = k.ride.c, i = c.occ.indexOf(k); if (i >= 0) c.occ.splice(i, 1); k.ride = null; k.mnt = null; k.mode = 'follow'; k.hid = false; k.x = p.x; k.z = p.z; place(k); }
  function updateQueue(ag, dt) {
    const st = ag.step; let list, anc;
    if (st.t === 'carpet') { list = NP.carpetQ; anc = ag.anchor; } else { const id = st.lift; list = Q[id][ag.rdir === 'down' ? 'top' : 'bottom']; anc = ag.anchor; const s = stations[id]; ag.qback = ag.rdir === 'down' ? s.backDown : s.back; }
    const i = list.indexOf(ag), back = ag.qback || QBACK, pitch = st.t === 'carpet' ? 1.05 : QPITCH;
    if (i < 0) return; const t = qSlot(anc, back, ag.rdir === 'down', i, ag.qlane, qTail, pitch), sx = ag.rdir === 'down' ? -back.x : back.x, sz = ag.rdir === 'down' ? -back.z : back.z, tx0 = t.x, tz0 = t.z;
    // never close up on the skier ahead (whose place may still be moving up the line): keep one pitch behind it along the line
    let tx = tx0, tz = tz0; if (i > 0) { const pr = list[i - 1]; { const up = pr.qset || pr.qu === undefined ? (pr.x - anc.x) * sx + (pr.z - anc.z) * sz : pr.qu, ub = up + pitch, ut = (tx0 - anc.x) * sx + (tz0 - anc.z) * sz; if (ub > ut) { tx += (ub - ut) * sx; tz += (ub - ut) * sz; } } }
    ag.qu = (tx - anc.x) * sx + (tz - anc.z) * sz;                           // where this skier is heading along the line (a skier still walking in is not yet where it is going)
    const dx = tx - ag.x, dz = tz - ag.z, d = Math.hypot(dx, dz);
    if (!ag.qset && d < 0.12) ag.qset = true;                                   // render hint: skis go on once the skier has reached its place in line (they stay on as the line advances)
    if (d > 0.05) { const mv = Math.min(d, 1.1 * dt); ag.x += dx / d * mv; ag.z += dz / d * mv; ag.pose = 'walk'; ag.phase += dt * 3; if (!ag.qset) pushOut(ag); place(ag); } else ag.pose = ag.fidget ? 'look' : 'stand'; heading(ag, -sx, -sz, dt, 3);
    if (st.t === 'carpet' && i === 0 && d < 0.4) { list.shift(); ag.mode = 'carpet'; ag.cs = 0; ag.pose = 'stand'; ag.actKey = 'carpet'; }
  }
  function updateCarpet(ag, dt) { const cp = LI.carpet; ag.cs += cp.speed * dt; const q = cp.at(clamp(ag.cs, 0, cp.len)); ag.x = q.x + 0.3 * ((ag.id % 3) - 1); ag.z = q.z; ag.y = q.y; heading(ag, cp.ux, cp.uz, dt, 4); ag.pose = 'stand'; ag.spd = 0; if (ag.cs >= cp.len) { ag.mode = 'walk'; ag.stage = 3; ag.x = cp.B[0] + cp.ux * 3; ag.z = cp.B[1] + cp.uz * 3; wp(ag, [[ag.x + cp.ux * 4, ag.z + cp.uz * 4]]); } }
  // ------------------------------------------------------------------- per-frame update
  const sp = { x: 0, y: 0, z: 0 };
  function updateAgent(ag, dt, c) {
    ag.fidget = (ag.phase * 0.3 | 0) % 5 === 0;
    if (ag.ctrl) return;
    if ((ag.role === 'child' || ag.role === 'friend') && ag.parent) { updateKid(ag, dt, c); return; }
    switch (ag.mode) {
      case 'walk': updateWalk(ag, dt, c); break;
      case 'idle': ag.t -= dt; ag.spd = 0; if (ag.faceTo !== undefined) ag.yaw += angDiff(ag.yaw, ag.faceTo) * (1 - Math.exp(-dt * 3)); ag.phase += dt; if (ag.t <= 0) finish(ag); break;
      case 'inside': ag.t -= dt; if (ag.t <= 0) { if (ag.holdHome && ag.th >= c.pop) { ag.t = 8; break; } if (ag.step && ag.step.t === 'enter' && ag.inBld) { ag.x = ag.inBld.door.x; ag.z = ag.inBld.door.z; place(ag); } ag.hid = false; finish(ag); } break;
      case 'sit': ag.t -= dt; ag.phase += dt; ag.yaw = ag.seatB.seats[ag.seat].face; if (ag.t <= 0) { ag.seatB.used[ag.seat] = null; ag.x = ag.seatB.door.x; ag.z = ag.seatB.door.z; place(ag); finish(ag); } break;
      case 'meet': updateMeet(ag, dt); break;
      case 'rest': updateRest(ag, dt); break;
      case 'queue': updateQueue(ag, dt); break;
      case 'ride': { const r = ag.ride; if (!r) { ag.mode = 'idle'; break; } seatPos(r.lift, r.c, ag, sp); ag.x = sp.x; ag.z = sp.z; ag.y = sp.y - 0.35; ag.yaw = Math.atan2(r.c.hx, r.c.hz); ag.spd = 0; ag.phase += dt; if (ag.mnt) { const m = ag.mnt; m.t += dt; const f = Math.min(1, m.t / m.dur), e = f * f * (3 - 2 * f); ag.x = m.x + (sp.x - m.x) * e; ag.z = m.z + (sp.z - m.z) * e; ag.y = m.y + (sp.y - 0.35 - m.y) * e; if (f < 1) { ag.pose = 'walk'; ag.spd = 1.3; ag.phase += dt * 3; } else { ag.mnt = null; ag.pose = r.lift.type === 'chair' ? 'sit' : 'stand'; ag.hid = r.lift.type === 'gondola'; } } break; }
      case 'ski': updateRun(ag, dt, c, false); break;
      case 'tube': updateRun(ag, dt, c, true); break;
      case 'bike': updateRun(ag, dt, c, false, true); break;
      case 'water': updateWater(ag, dt, c); break;
      case 'fish': updateFish(ag, dt, c); break;
      case 'carpet': updateCarpet(ag, dt); break;
      case 'fall': ag.fall -= dt; ag.vel *= 0.94; if (ag.fall <= 0) { ag.mode = 'ski'; ag.pose = ag.gear === 'board' ? 'board' : 'ski'; ag.actKey = ag.step.act; } break;
      case 'skate': { ag.t -= dt; ag.sa += ag.sdir * dt * (0.45 + 0.08 * (ag.id % 4)) / (ag.sr * 0.18 + 0.7); const px = ag.x, pz = ag.z; ag.x = L.rink.x + Math.cos(ag.sa) * ag.sr; ag.z = L.rink.z + Math.sin(ag.sa) * ag.sr; ag.y = Hs(L.rink.x, L.rink.z) + 0.35; heading(ag, ag.x - px, ag.z - pz, dt, 6); ag.phase += dt * 3; ag.spd = 0; ag.roll = -ag.sdir * 0.15; if (ag.t <= 0) { ag.roll = 0; finish(ag); } break; }
      default: break;
    }
  }
  // ---- M3.3: standing together (a conversation, a group photo, a look-out, a ski lesson) and resting on a bench
  function updateMeet(ag, dt) {
    const m = ag.meetObj; if (!m) { ag.onSkis = false; finish(ag); return; }
    const sl = m.slots[ag.slot], st = ag.step, kx = 1 - Math.exp(-dt * 4); ag.t -= dt; ag.phase += dt; ag.spd = 0; ag.x += (sl.x - ag.x) * kx; ag.z += (sl.z - ag.z) * kx; place(ag);
    ag.yaw += angDiff(ag.yaw, sl.yaw) * (1 - Math.exp(-dt * 3));
    const sp = m.spAgent; ag.speaking = m.kind === 'chat' && sp === ag; ag.at = m.kind === 'chat' && sp && sp !== ag ? clamp(LF.angTo(ag, sp), -0.85, 0.85) : 0;
    if (m.kind === 'lesson') { const ins = m.slots[0].agent; ag.speaking = ag.slot === 0; ag.at = ag.slot !== 0 && ins ? clamp(LF.angTo(ag, ins), -0.85, 0.85) : 0; }
    if (m.kind === 'photo' && st.role === 'subject' && !m.slots[0].agent) ag.t = Math.min(ag.t, 0);        // the photographer has gone: the group disperses
    if (ag.t <= 0) { LF.leave(ag); finish(ag); }
  }
  function updateRest(ag, dt) {
    const st = ag.step, bn = ag.bench; if (!bn) { finish(ag); return; } const b = bn.b, sd = b.seats[bn.i]; ag.t -= dt; ag.phase += dt; ag.spd = 0;
    ag.blend = Math.min(1, ag.blend + dt * 2.2); const kk = ag.t < 0.5 ? Math.max(0, ag.t / 0.5) : ag.blend, e = kk * kk * (3 - 2 * kk), gy = Hs(st.fx, st.fz);
    ag.x = st.fx + (sd.x - st.fx) * e; ag.z = st.fz + (sd.z - st.fz) * e; ag.y = gy + (sd.y - 0.15 - gy) * e; ag.yaw += angDiff(ag.yaw, sd.face) * (1 - Math.exp(-dt * 6)); ag.pose = e > 0.5 ? 'sit' : 'stand';
    const nb = LF.neighbour(ag, NP.byId); if (nb && nb.mode === 'rest' && e > 0.9) { ag.at = clamp(LF.angTo(ag, nb), -0.8, 0.8); ag.speaking = ((Math.floor(LF.t / 5) + bn.i) & 1) === 0; } else { ag.at = 0; ag.speaking = false; }
    if (ag.t <= 0) { ag.x = st.fx; ag.z = st.fz; place(ag); LF.releaseSeat(ag); ag.at = 0; ag.speaking = false; finish(ag); }
  }
  function updateKid(k, dt, c) {
    const p = k.parent; k.actKey = p.actKey; k.dst = p.dst;
    if (k.role === 'friend') k.gear = 'none';
    // beside the leader on a bench: take the reserved seat next to it
    if (p.mode === 'rest' && k.bench && !p.hid) { const bn = k.bench, sd = bn.b.seats[bn.i], pe = p.pose === 'sit' ? 1 : 0; k.hid = false; k.mode = 'rest'; k.label = k.role === 'friend' ? 'tourist' : 'child'; k.x += (sd.x - k.x) * Math.min(1, dt * 5); k.z += (sd.z - k.z) * Math.min(1, dt * 5); k.y = Hs(sd.x, sd.z) + (sd.y - 0.15 - Hs(sd.x, sd.z)) * pe; k.yaw += angDiff(k.yaw, sd.face) * (1 - Math.exp(-dt * 5)); k.pose = pe ? 'sit' : 'stand'; k.phase += dt; k.spd = 0; k.at = p.at ? -p.at : 0; k.speaking = !p.speaking && p.at !== 0; return; }
    if (k.bench && p.mode !== 'rest') { LF.releaseSeat(k); k.mode = 'follow'; }
    // in the same conversation as the leader: stand in its own place of the circle
    if (k.meetObj && p.mode === 'meet') { const m = k.meetObj, sl = m.slots[k.slot]; if (!sl.at) { LF.arrive(k); } k.hid = false; k.mode = 'meet'; k.x += (sl.x - k.x) * (1 - Math.exp(-dt * 4)); k.z += (sl.z - k.z) * (1 - Math.exp(-dt * 4)); place(k); k.yaw += angDiff(k.yaw, sl.yaw) * (1 - Math.exp(-dt * 3)); k.pose = 'talk'; k.phase += dt; k.spd = 0; const sp = m.spAgent; k.speaking = sp === k; k.at = sp && sp !== k ? clamp(LF.angTo(k, sp), -0.85, 0.85) : 0; k.metHere = true; return; }
    if (k.meetObj && k.metHere && p.mode !== 'meet') { LF.leave(k); k.metHere = false; k.mode = 'follow'; k.at = 0; k.speaking = false; }
    if (k.mode === 'meet' && !k.meetObj) k.mode = 'follow';
    if (p.ride) { if (!k.ride) { k.hid = p.hid; k.pose = p.pose; k.mode = 'follow'; k.x = p.x; k.z = p.z; k.y = p.y; } return; } if (k.ride) return;
    { const was = k.hid; k.hid = p.hid || p.mode === 'inside' || (p.mode === 'sit' && p.step && p.step.t === 'cafe' && !k.bench && blockedAt(p.x, p.z, 0.3)); if (was && !k.hid && !k.ride) { k.x = p.x; k.z = p.z; place(k); } }      // comes out of the building / off the ride together with the leader
    k.gear = p.gear === 'tube' ? 'tube' : 'none'; k.label = k.role === 'friend' ? 'tourist' : 'child';
    if (k.mode === 'sit' || p.mode === 'sit') { /* sits beside the parent */ }
    const fb = k.role === 'friend' ? 0.25 : 1.1, fs = k.role === 'friend' ? 1.05 : 0.9, bx = -Math.sin(p.yaw) * fb + Math.cos(p.yaw) * fs, bz = -Math.cos(p.yaw) * fb - Math.sin(p.yaw) * fs; let tx = p.x + bx, tz = p.z + bz; if (blockedAt(tx, tz, 0.3)) { tx = p.x; tz = p.z; if (blockedAt(tx, tz, 0.3)) { const nf = nearestFree(tx, tz); if (nf) { tx = nf[0]; tz = nf[1]; } } }      /* the place beside the parent may be inside a building: stay on the parent's spot */
    // a wall between the follower and its place: walk round it (a route to the place, refreshed about every 1.5 s) instead of straight at it
    let wx = tx, wz = tz;
    if (p.mode !== 'ski' && p.mode !== 'tube' && p.mode !== 'bike' && p.mode !== 'skate' && p.mode !== 'carpet' && !legClear(k.x, k.z, tx, tz, 0.9)) {
      k.krT = (k.krT || 0) - dt; if (!k.kr || k.krT <= 0 || k.kr.length === 0) { k.kr = routeAround(k.x, k.z, tx, tz); k.krT = 1.5; }
      while (k.kr.length > 1 && Math.hypot(k.kr[0][0] - k.x, k.kr[0][1] - k.z) < 0.7) k.kr.shift(); wx = k.kr[0][0]; wz = k.kr[0][1];
    } else k.kr = null;
    const dx = wx - k.x, dz = wz - k.z, d = Math.hypot(dx, dz), dT = Math.hypot(tx - k.x, tz - k.z);
    if (p.mode === 'ski' || p.mode === 'tube' || p.mode === 'bike' || p.mode === 'skate' || p.mode === 'carpet') { k.x = tx; k.z = tz; place(k); k.yaw = p.yaw; k.pose = p.pose; k.spd = p.spd; k.phase = p.phase; k.roll = p.roll; return; }
    if ((dT > 8 && !k.kr) || (dT > 9 && blockedAt(k.x, k.z, 0)) || dT > 16) { k.x = tx; k.z = tz; k.kr = null; }      /* far with no wall in the way, or left behind inside a building: rejoin the leader */ else if (d > 0.4) { const mv = Math.min(d, Math.max(1.3, p.spd * 1.35) * (1 + Math.min(1.8, Math.max(0, dT - 3) / 4)) * dt); k.x += dx / d * mv; k.z += dz / d * mv; } easeOutOfBuildings(k, dt); place(k);
    k.pose = d > 0.5 || p.pose === 'walk' ? 'walk' : (p.pose === 'sit' ? 'sit' : p.pose === 'snowball' ? 'snowball' : 'stand'); k.spd = d > 0.5 ? 1.3 : 0; k.phase += dt * 3.2; if (d > 0.3) heading(k, dx, dz, dt, 8); else k.yaw += angDiff(k.yaw, p.yaw) * (1 - Math.exp(-dt * 4));
    if (p.mode === 'inside') k.hid = true;
  }
  // ------------------------------------------------------------------- initial placement (warm start)
  NP.init = () => { const c = ctx(); NP.act.update(c, 0); for (const ag of NP.agents) { if (ag.role === 'child' || ag.role === 'friend') continue; if (ag.post) { ag.hid = false; ag.mode = 'idle'; ag.x = ag.post.x; ag.z = ag.post.z; place(ag); ag.t = 1; plan(ag); const s = ag.steps.shift(); if (s) begin(ag, s); continue; }
      // spread visitors around the resort at random points of the walking network, then give them a plan
      const nd = nav.nodes[(rnd() * nav.nodes.length) | 0]; ag.x = nd[0] + rr(-2, 2); ag.z = nd[1] + rr(-2, 2); place(ag); ag.hid = false; ag.mode = 'idle'; ag.t = rnd() * 6; plan(ag); const s = ag.steps.shift(); if (s) begin(ag, s); }
    for (const k of NP.agents) if (k.role === 'child' || k.role === 'friend') { k.x = k.parent.x; k.z = k.parent.z; place(k); k.hid = false; k.mode = 'follow'; } for (const p of NP.agents) if (p.kid) { } };
  for (const ag of NP.agents) if (ag.role === 'parent') ag.kid = ag.kid;
  // ------------------------------------------------------------------- identity: one plush design per agent for life (from its id, so no simulation
  // random number is drawn). Ski patrol wear the Red Mountain Rescue design; everyone else any of the other nine.
  const RESCUE = VARIANT_KEYS.indexOf('rescue'), INSTR = VARIANT_KEYS.indexOf('instructor'), PHOTOG = VARIANT_KEYS.indexOf('photographer'), VISITOR = VARIANT_KEYS.map((k, i) => i).filter(i => i !== RESCUE);
  for (const ag of NP.agents) { ag.look = ag.role === 'patrol' ? RESCUE : ag.role === 'instructor' ? INSTR : VISITOR[(hash2(ag.id, 7, 1301) * VISITOR.length) | 0]; ag.anim = newAnim(); }
  NP.lookName = ag => VARIANT_KEYS[ag.look];
  // ------------------------------------------------------------------- render
  // LOD: the closest visible characters (up to NEAR_CAP) within NEAR_IN m are drawn at full detail; one already near stays near until NEAR_OUT m.
  // Characters outside the view (with a margin for their shadows) are not drawn at all.
  const NEAR_IN = 41, NEAR_OUT = 49, keys = new Float64Array(N), frus = new THREE.Frustum(), pv = new THREE.Matrix4(), sph = new THREE.Sphere(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), col1 = new THREE.Color(), tM = new THREE.Matrix4(), tQ = new THREE.Quaternion(), tS = new THREE.Vector3(), e1 = new THREE.Euler();
  const nrm = { x: 0, y: 1, z: 0 }; let frame = 0;                           // terrain normal under a character (sampled every frame near, every third far)
  NP.lodForce = null;                                                       // dev/review only: 'near' or 'far' draws everything it can at one level
  NP.render = (dt, camPos) => {
    const cam = opts.cam; if (cam) { cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frus.setFromProjectionMatrix(pv); }
    let nc = 0;
    for (const ag of NP.agents) {
      ag.vis = !ag.hid && !ag.povHide && (!cam || frus.intersectsSphere(sph.set(v1.set(ag.x, ag.y + 1, ag.z), 5)));
      const wasNear = ag.near; ag.near = false; if (!ag.vis) continue;
      const dx = ag.x - camPos.x, dy = ag.y - camPos.y, dz = ag.z - camPos.z, d2 = dx * dx + dy * dy + dz * dz, lim = NP.lodForce === 'far' ? 0 : NP.lodForce === 'near' ? 1e4 : wasNear ? NEAR_OUT : NEAR_IN;
      if (d2 < lim * lim) keys[nc++] = Math.floor(d2 * 16) * 1024 + ag.id;
    }
    if (nc > NEAR_CAP) { keys.fill(Infinity, nc); keys.sort(); nc = NEAR_CAP; }
    for (let i = 0; i < nc; i++) NP.agents[keys[i] % 1024].near = true;
    const season = opts.season ? opts.season() : NP.season || 'winter'; CROWD.near.setSeason(season); CROWD.far.setSeason(season); CROWD.near.begin(); CROWD.far.begin(); GEARS.begin(); let nt = 0; frame++;
    for (const ag of NP.agents) {
      if (!ag.vis) { ag.anim.px = NaN; continue; }
      const P = poseFromAgent(ag, dt, ag.near || !ag.anim.seen || (ag.id + frame) % 3 === 0 ? T.normalAt(ag.x, ag.z, nrm) : null, Hs); (ag.near ? CROWD.near : CROWD.far).add(ag.look, P, ag.gear === 'ski' || ag.gear === 'board' || ag.gear === 'tube');      // snow gear = the winter outfit in every season
      // interim props: the tube under a tuber (on the run, the carpet and in its queue), the bike under a rider
      const mode = ag.mode, tube = ag.gear === 'tube' && (mode === 'tube' || mode === 'carpet' || mode === 'queue' || (mode === 'walk' && ag.step && (ag.step.t === 'carpet' || ag.step.t === 'tube')));
      GEARS.add(ag, P);      // bicycle, paddle board, kayak, paddles and fishing rod (M3.12)
      if (tube) { const sc = ag.scale; e1.set(0, ag.yaw + (ag.pose === 'tube' ? ag.spin || 0 : 0), ag.roll || 0, 'YXZ'); tQ.setFromEuler(e1); tM.compose(v1.set(ag.x, ag.y, ag.z), tQ, tS.set(1.45 * sc, 1.1 * sc, 1.45 * sc));
        const k = nt++; M.tube.setMatrixAt(k, tM); col1.set(VARIANTS[VARIANT_KEYS[ag.look]].body[0]); M.tube.setColorAt(k, col1); }
    }
    CROWD.near.end(); CROWD.far.end(); GEARS.end(); M.tube.count = nt;
    for (const k of Object.keys(M)) { M[k].instanceMatrix.needsUpdate = true; M[k].instanceColor.needsUpdate = true; }
  };
  // walkers close to a terminal never stand on one another (M3.7): people within 0.7 m are eased apart (family and friends who walk together are left alone)

  const sepList = [];
  // M3.9: nobody walks through anybody. Every visible walker (and anybody standing: a talker, a photographer) keeps 0.5 m from the others; the push is gradual (at most 0.08 m per step, so it reads as
  // stepping aside), family and friends are exempt, and a walker never pushes somebody who stands: it steps round. Sorted sweep over x (O(n log n), no allocation beyond the reused list).
  const byX = (a, b) => a.x - b.x || a.id - b.id, fixedMode = m => m === 'fish' || m === 'idle' || m === 'meet' || m === 'rest' || m === 'sit' || m === 'inside';
  const separate = () => { sepList.length = 0; for (const ag of NP.agents) { if (ag.hid || ag.mnt || ag.mode === 'ski' || ag.mode === 'tube' || ag.mode === 'bike' || ag.mode === 'water' || ag.mode === 'skate' || ag.mode === 'carpet' || ag.mode === 'queue' || ag.mode === 'ride' || ag.stage === 3 && ag.mode !== 'walk') continue; if (ag.mode === 'walk' || ag.mode === 'follow') { for (const t of TERMS) { const dx = ag.x - t.cx, dz = ag.z - t.cz; if (dx * dx + dz * dz < 400) { pushOut(ag); place(ag); break; } } sepList.push(ag); } else if (fixedMode(ag.mode)) sepList.push(ag); }
    sepList.sort(byX);
    for (let i = 0; i < sepList.length; i++) { const a = sepList[i], af = fixedMode(a.mode); for (let j = i + 1; j < sepList.length; j++) { const b = sepList[j]; if (b.x - a.x >= 0.56) break; const bf = fixedMode(b.mode); if (af && bf) continue; if (a.kid === b || b.kid === a || a.parent === b || b.parent === a || a.role === 'friend' || b.role === 'friend' || (a.parent && a.parent === b.parent)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= 0.56) continue; const nx = d > 1e-4 ? dx / d : (a.id % 2 ? 1 : -1), nz = d > 1e-4 ? dz / d : (a.id % 3 ? 0.4 : -0.4), pu = Math.min(0.2, (0.56 - d) * 0.8);
      let fa = bf ? 1 : (b.role === 'child' ? 2 : a.role === 'child' ? 0 : 1), fb = af ? 1 : (a.role === 'child' ? 2 : b.role === 'child' ? 0 : 1); if (af) fa = 0; if (bf) fb = 0; if (af) fb = 2; if (bf) fa = 2;
      nudgeS(a, -nx * pu * fa, -nz * pu * fa); nudgeS(b, nx * pu * fb, nz * pu * fb); if (af !== bf) { const w = af ? b : a, o = af ? a : b; if (w.mode === 'walk') { const hx = Math.sin(w.yaw), hz = Math.cos(w.yaw), rx = o.x - w.x, rz = o.z - w.z, side = (rx * -hz + rz * hx) > 0 ? -1 : 1; nudgeS(w, -hz * side * 0.07, hx * side * 0.07); } }      // a walker meeting someone standing still slides round them instead of pushing against them
 if (d < 0.1) { const l = Math.hypot(nx, nz) || 1; if (fa) { a.x -= nx / l * 0.1 * fa; a.z -= nz / l * 0.1 * fa; } if (fb) { b.x += nx / l * 0.1 * fb; b.z += nz / l * 0.1 * fb; } } if (fa) { pushOut(a); easeOutOfBuildings(a, 0.1); place(a); } if (fb) { pushOut(b); easeOutOfBuildings(b, 0.1); place(b); } } } };
  NP.update = (dt, c) => { NP.season = c.season; NP.act.update(c, Math.min(dt, 0.1)); NP.windClosed = NP.windClosed ? c.wind > 0.7 : c.wind > 0.88; if (lifts.gB) lifts.gB.closed = NP.windClosed; LF.tick(Math.min(dt, 0.1)); for (const ag of NP.agents) { ag.adj = 0; ag.adjS = 0; ag.adjH = 0; updateAgent(ag, Math.min(dt, 0.1), c); } updateLifts(dt); separate(); };
  // ------------------------------------------------------------------- pick / highlight
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, depthTest: false })); ring.renderOrder = 20; ring.visible = false; scene.add(ring);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffe08a, depthTest: false })); arrow.renderOrder = 21; arrow.visible = false; scene.add(arrow);
  NP.pick = (px, py, cam, W, H) => { let best = null, bd = 1e9; const f = cam.projectionMatrix.elements[5] * 0.5 * H; for (const ag of NP.agents) { if (ag.hid || ag.povHide) continue; v1.set(ag.x, ag.y + 1.0 * ag.scale, ag.z).project(cam); if (v1.z > 1 || v1.z < -1) continue; const sx = (v1.x * 0.5 + 0.5) * W, sy = (-v1.y * 0.5 + 0.5) * H; v2.set(ag.x, ag.y + 1.0, ag.z).sub(cam.position); const dist = v2.length(), rad = Math.max(13, f * 0.9 / dist * ag.scale * 1.5), d = Math.hypot(sx - px, sy - py); if (d < rad && d / rad < bd) { bd = d / rad; best = ag; } } return best; };
  NP.mark = (hover, sel, time) => { const a = sel || hover; if (!a || a.hid) { ring.visible = arrow.visible = false; return; } ring.visible = arrow.visible = true; ring.position.set(a.x, a.y + 0.08, a.z); ring.scale.setScalar((a.child ? 0.8 : 1) * (1 + 0.06 * Math.sin(time * 6))); ring.material.color.set(sel === a ? 0x9be3ff : 0xffe08a); arrow.material.color.copy(ring.material.color); arrow.position.set(a.x, a.y + 2.5 * a.scale + Math.sin(time * 5) * 0.12, a.z); };
  NP.stats = () => { const s = { total: NP.agents.length, active: 0, hidden: 0, byMode: {} }; for (const a of NP.agents) { if (a.hid) s.hidden++; else s.active++; s.byMode[a.mode] = (s.byMode[a.mode] || 0) + 1; } return s; };
  NP.releaseFromLift = (ag) => { releaseLake(ag); if (ag.ride) { const i = ag.ride.c.occ.indexOf(ag); if (i >= 0) ag.ride.c.occ.splice(i, 1); ag.ride = null; } for (const id of Object.keys(Q)) for (const k of ['bottom', 'top']) { const i = Q[id][k].indexOf(ag); if (i >= 0) Q[id][k].splice(i, 1); } if (NP.carpetQ) { const i = NP.carpetQ.indexOf(ag); if (i >= 0) NP.carpetQ.splice(i, 1); } };
  NP.replanFrom = (ag) => { NP.releaseFromLift(ag); LF.leave(ag); LF.releaseSeat(ag); if (ag.kid) { LF.leave(ag.kid); LF.releaseSeat(ag.kid); } ag.ctrl = false; ag.hid = false; ag.steps = []; ag.gearBad = false; ag.mode = 'idle'; ag.t = 0.2; ag.step = null; ag.roll = 0; ag.pose = 'stand'; ag.spin = 0; finish(ag); };
  NP.helpers = { plan, begin, finish, stations, labelStep, snowAt, CIRC, RUN_SPEED, LF };
  return NP;
}
