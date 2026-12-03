// Ski Resort: resort life (Milestone 3.3). DOM-free and render-free: the places where people do things (benches, viewpoints, chat spots, photo spots, shop windows,
// the ski school, patrol rounds) and the small "meetup" system that lets several agents share one activity (a conversation in a circle, a group photo, a ski lesson).
// Everything is derived from the world layout and the terrain, nothing is random: the only random numbers are drawn by the caller, from the simulation's own seeded
// generator. The NPC simulation (sr-npc.js) plans with these spots, the animation (sr-anim.js) shows the result, sr-props.js builds the benches from `benchSpots`.
import { TAU, angDiff } from './sr-util.js';

// Sunset hour per season (the dusk preset of sr-env.js is around these values): the hour before it is the "golden hour" photographers wait for.
export const SUNSET = { winter: 16.6, spring: 19.2, summer: 20.4, fall: 18.0 };
export const golden = c => c.hour > SUNSET[c.season] - 1.5 && c.hour < SUNSET[c.season] + 0.4;
export const lunch = c => c.hour > 11.6 && c.hour < 14.2;
// ski school hours (winter only: the apron is groomed snow)
export const lessonHours = c => c.season === 'winter' && c.hour > 9.2 && c.hour < 16.2 && c.night < 0.5;

const yawTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);          // heading convention of the simulation: (sin yaw, cos yaw) is the direction faced
export const BENCH = { len: 1.8, seatH: 0.45, seatDX: 0.45 };         // bench length, seat height above the ground, seat offset from the bench centre

// footprint test used by every spot: the simulation's building boxes (centre, size, rotation `face`) with a margin
export const inFootprint = (B, x, z, m) => { for (const b of B.list) { const dx = x - b.x, dz = z - b.z, cc = Math.cos(b.face), ss = Math.sin(b.face), lx = dx * cc - dz * ss, lz = dx * ss + dz * cc; if (Math.abs(lx) < b.size.w / 2 + m && Math.abs(lz) < b.size.d / 2 + m) return true; } return false; };

// ---- benches: authored around the places where people stop (plaza fountain and tree, rink, viewpoint decks, lake trail, gondola mid station). Each one is kept only
// when it stands on flat ground clear of every building. Returned in a fixed order; the same list builds the props and the seats.
export function benchSpots(T, B, L, paths) {
  const Hs = T.Hs, out = [], F = { x: -11, z: 70 }, tree = { x: 12, z: 69 }, pz = L.plaza;
  const add = (x, z, tx, tz, area) => { if (inFootprint(B, x, z, 1.5) || T.normalAt(x, z).y < 0.9) return; const face = yawTo(x, z, tx, tz), y = Hs(x, z), cx = Math.cos(face), sx = Math.sin(face);
    out.push({ id: out.length, x, z, y, face, area, seats: [-1, 1].map(k => ({ x: x + cx * BENCH.seatDX * k, z: z - sx * BENCH.seatDX * k, y: y + BENCH.seatH, face })) }); };
  for (const a of [0.35, 1.75, 3.15, 4.7]) add(F.x + Math.sin(a) * 7.4, F.z + Math.cos(a) * 7.4, F.x, F.z, 'fountain');            // around the fountain, facing it
  for (const a of [0.6, 2.4, 4.2]) add(tree.x + Math.sin(a) * 6.8, tree.z + Math.cos(a) * 6.8, tree.x, tree.z, 'tree');             // around the tree spot
  for (const a of [-0.5, 0.0, 0.5, 1.0]) add(L.rink.x - Math.cos(a) * (L.rink.r + 3.6), L.rink.z + Math.sin(a) * (L.rink.r + 3.6), L.rink.x, L.rink.z, 'rink');   // rink rail, facing the ice
  add(pz.x - 5, pz.z + 14, pz.x - 5, pz.z + 24, 'plaza'); add(pz.x + 6, pz.z + 14, pz.x + 6, pz.z + 24, 'plaza');
  const vista = { x: 6, z: -150 };                                                                                                  // the summit horn
  for (const v of L.viewpoints) { const tx = v.name === 'Summit Terrace' ? 0 : vista.x, tz = v.name === 'Summit Terrace' ? 120 : vista.z, d = Math.hypot(tx - v.x, tz - v.z), ux = (tx - v.x) / d, uz = (tz - v.z) / d;
    add(v.x - uz * 1.9 - ux * 1.2, v.z + ux * 1.9 - uz * 1.2, tx, tz, 'viewpoint'); }
  const lt = paths.lakeTrail; for (const f of [0.34, 0.6, 0.86]) { const q = lt.at(lt.len * f), l = Math.hypot(q.dx, q.dz) || 1; add(q.x + (-q.dz / l) * 2.8, q.z + (q.dx / l) * 2.8, L.lake.x, L.lake.z, 'lake'); }
  const m = L.gondola.mid; add(m[0] - 7, m[1] + 15, m[0] - 7, m[1] + 60, 'mid'); add(m[0] - 2, m[1] + 15, m[0] - 2, m[1] + 60, 'mid');
  return out;
}

// ---- the other spots
export function buildLife(T, B, L, paths, stations) {
  const Hs = T.Hs, LF = { t: 0, meets: [], spots: {}, nextId: 1 };
  const flat = (x, z) => T.normalAt(x, z).y >= 0.93;
  const S = LF.spots; S.benches = benchSpots(T, B, L, paths);
  const bySpot = { }; for (const b of S.benches) b.occ = [null, null];                         // seat occupancy (an agent id or null)
  // vistas: a look-out line on each viewpoint deck (and the lake trail and the plaza), the yaw of the view, the lateral line for viewers
  const peak = { x: 6, z: -150 };
  const vistaAt = (name, x, z, tx, tz, w, kind) => { const d = Math.hypot(tx - x, tz - z), ux = (tx - x) / d, uz = (tz - z) / d, face = yawTo(x, z, tx, tz); return { name, x, z, y: Hs(x, z), face, kind, ux, uz, w, slots: [-1, 0, 1].map(k => ({ x: x + ux * 1.7 - uz * 1.4 * k, z: z + uz * 1.7 + ux * 1.4 * k })) }; };
  S.vistas = L.viewpoints.map(v => v.name === 'Summit Terrace' ? vistaAt(v.name, v.x, v.z, 0, 120, 6, 'valley') : vistaAt(v.name, v.x, v.z, peak.x, peak.z, 6, 'peak'));
  const lakeQ = (() => { const lt = paths.lakeTrail; return lt.at(lt.len * 0.62); })();
  { const q = lakeQ; S.vistas.push(vistaAt('Lake shore', q.x, q.z, L.lake.x, L.lake.z, 6, 'lake')); S.vistas.push(vistaAt('Plaza', L.plaza.x + 2, L.plaza.z + 9, peak.x, peak.z, 6, 'peak')); }
  S.vistas.forEach((v, i) => { v.id = i; });
  // photo spots: subjects stand at the look-out line with the view behind them, the photographer faces them from the other side
  S.photo = S.vistas.map((v, i) => ({ id: i, vista: i, name: v.name, cam: { x: v.x - v.ux * 1.9, z: v.z - v.uz * 1.9 }, subj: [-1, 1].map(k => ({ x: v.x + v.ux * 1.0 - v.uz * 0.55 * k, z: v.z + v.uz * 1.0 + v.ux * 0.55 * k })), view: v.face }));
  // chat spots: small circles on open ground (plaza, café fronts, viewpoint decks, the lake)
  const frontOf = (b, d) => ({ x: b.door.x + Math.sin(b.face) * d, z: b.door.z + Math.cos(b.face) * d });
  S.chat = []; const chat = (name, x, z, kinds) => { if (!inFootprint(B, x, z, 1.4) && flat(x, z)) S.chat.push({ id: S.chat.length, name, x, z, kinds }); };
  for (const [x, z] of [[0, 72], [-5, 63], [6, 81], [-14, 78], [8, 63]]) chat('Plaza', x, z, 'plaza');
  for (const cf of B.list.filter(b => b.seats && b.role === 'cafe' || b.role === 'restaurant' && b.seats)) { const p = frontOf(cf, 3.2); chat(cf.name, p.x, p.z, 'cafe'); }
  S.vistas.forEach(v => chat(v.name, v.x, v.z, 'view'));
  // window shopping: in front of every shop and the chapel, looking at the window
  S.windows = B.list.filter(b => b.role === 'shop' || b.role === 'chapel').map(b => { const p = frontOf(b, 2.6); return { name: b.name, x: p.x, z: p.z, face: b.face + Math.PI, bld: b }; }).filter(w => !inFootprint(B, w.x, w.z, 0.5));
  // ski school: the groomed apron between the plaza and the lifts; the instructor stands on the downhill side and the students form a half circle around
  S.school = { id: 0, x: -6, z: 47, face: Math.PI };                                                          // the instructor faces the mountain (-z)
  // patrol rounds (on foot): the summit station terrace and the village / lift base
  const gB = stations.gB.exit;
  S.patrol = { summit: [{ x: gB.x, z: gB.z }, { x: 14, z: -158 }, { x: 28, z: -142 }, { x: gB.x + 4, z: gB.z + 5 }], base: [{ x: -34, z: 48 }, { x: S.school.x + 6, z: S.school.z + 4 }, { x: 0, z: 66 }, { x: -22, z: 76 }, { x: 24, z: 66 }, { x: -50, z: 36 }] };
  S.patrol.summit = S.patrol.summit.filter(p => !inFootprint(B, p.x, p.z, 1.5));
  S.patrol.base = S.patrol.base.filter(p => !inFootprint(B, p.x, p.z, 1.5));

  // ---- seats
  LF.freeSeat = (rnd, ag, area, mate) => { let best = null, bs = -1e9; for (const b of S.benches) { if (area && b.area !== area) continue; if (mate && (b.occ[0] !== null || b.occ[1] !== null)) continue; for (let i = 0; i < 2; i++) if (b.occ[i] === null) { const d = Math.hypot(b.x - ag.x, b.z - ag.z), nb = b.occ[1 - i] !== null ? 6 : 0, sc = -d * 0.05 + nb + rnd() * 4; if (sc > bs) { bs = sc; best = [b, i]; } } }
    if (!best) return null; const [b, i] = best; b.occ[i] = ag.id; ag.bench = { b, i }; if (mate) { b.occ[1 - i] = mate.id; mate.bench = { b, i: 1 - i }; } return { bench: b, seat: i }; };
  LF.releaseSeat = ag => { if (ag.bench) { if (ag.bench.b.occ[ag.bench.i] === ag.id) ag.bench.b.occ[ag.bench.i] = null; ag.bench = null; } };
  LF.neighbour = (ag, byId) => { if (!ag.bench) return null; const o = ag.bench.b.occ[1 - ag.bench.i]; return o === null ? null : byId[o]; };

  // ---- meetups. A meet = a place with fixed slots. kind: 'chat' (circle of up to 4, facing the centre), 'photo' (slot 0 photographer, slots 1-2 subjects), 'lesson' (slot 0 instructor, 1-5 students in a half circle).
  const CHAT_R = 1.15, CHAT_ORDER = [0, 2, 1, 3];
  function makeMeet(kind, spot, a0) {
    const m = { id: LF.nextId++, kind, spot, slots: [], seed: (spot.id * 7 + LF.nextId * 3) % 11, per: 4.2 + (spot.id % 3) * 0.9, age: 0, spAgent: null };
    if (kind === 'chat') for (let k = 0; k < 4; k++) { const a = a0 + CHAT_ORDER[k] * TAU / 4; m.slots.push({ x: spot.x + Math.sin(a) * CHAT_R, z: spot.z + Math.cos(a) * CHAT_R, yaw: a + Math.PI, agent: null, at: false }); }
    else if (kind === 'photo') { m.slots.push({ x: spot.cam.x, z: spot.cam.z, yaw: spot.view, agent: null, at: false, role: 'camera' }); for (const s of spot.subj) m.slots.push({ x: s.x, z: s.z, yaw: yawTo(s.x, s.z, spot.cam.x, spot.cam.z), agent: null, at: false, role: 'subject' }); }
    else if (kind === 'view') for (const q of spot.slots) m.slots.push({ x: q.x, z: q.z, yaw: spot.face, agent: null, at: false });
    else if (kind === 'lesson') { m.slots.push({ x: spot.x, z: spot.z, yaw: spot.face + Math.PI, agent: null, at: false, role: 'instructor' }); for (let k = 0; k < 5; k++) { const a = spot.face + (k - 2) * 0.55; const x = spot.x - Math.sin(a) * 3.1, z = spot.z - Math.cos(a) * 3.1; m.slots.push({ x, z, yaw: yawTo(x, z, spot.x, spot.z), agent: null, at: false, role: 'student' }); } }
    LF.meets.push(m); return m;
  }
  const free = m => m.slots.reduce((n, s) => n + (s.agent ? 0 : 1), 0);
  const take = (m, i, ag) => { m.slots[i].agent = ag; m.slots[i].at = false; ag.meetObj = m; ag.slot = i; return { meet: m, slot: i, x: m.slots[i].x, z: m.slots[i].z, yaw: m.slots[i].yaw }; };
  // join (or start) a conversation at chat spot `spot`; returns the reserved slot or null
  LF.joinChat = (spot, ag, rnd) => { let m = LF.meets.find(q => q.kind === 'chat' && q.spot === spot && free(q) > 0 && q.slots.some(s => s.agent)); if (!m) { m = LF.meets.find(q => q.kind === 'chat' && q.spot === spot && free(q) === 4); if (!m) m = makeMeet('chat', spot, rnd() * TAU); }
    const i = m.slots.findIndex(s => !s.agent); return i < 0 ? null : take(m, i, ag); };
  // a group photo at photo spot `ps`: a newcomer is the photographer when there is none, else a subject (null when the spot is full)
  LF.joinPhoto = (ps, ag) => { let m = LF.meets.find(q => q.kind === 'photo' && q.spot === ps); if (!m) { m = makeMeet('photo', ps, 0); return Object.assign(take(m, 0, ag), { role: 'camera' }); }
    if (!m.slots[0].agent) return Object.assign(take(m, 0, ag), { role: 'camera' }); const i = [1, 2].find(k => !m.slots[k].agent); return i === undefined ? null : Object.assign(take(m, i, ag), { role: 'subject' }); };
  // the ski school: students only (the instructor is posted there by the simulation)
  LF.lessonHost = (ag) => { let m = LF.meets.find(q => q.kind === 'lesson'); if (!m) m = makeMeet('lesson', S.school, 0); if (m.slots[0].agent && m.slots[0].agent !== ag) return null; return take(m, 0, ag); };
  LF.joinLesson = (ag) => { const m = LF.meets.find(q => q.kind === 'lesson' && q.slots[0].agent); if (!m) return null; const i = [1, 2, 3, 4, 5].find(k => !m.slots[k].agent); return i === undefined ? null : take(m, i, ag); };
  LF.joinView = (v, ag) => { const m = LF.meets.find(q => q.kind === 'view' && q.spot === v) || makeMeet('view', v, 0); const i = m.slots.findIndex(q => !q.agent); return i < 0 ? null : take(m, i, ag); };
  LF.arrive = ag => { if (ag.meetObj) ag.meetObj.slots[ag.slot].at = true; };
  LF.leave = ag => { const m = ag.meetObj; if (!m) return; const s = m.slots[ag.slot]; if (s && s.agent === ag) { s.agent = null; s.at = false; } ag.meetObj = null; ag.slot = -1; ag.speaking = false; ag.onSkis = false; if (m.slots.every(q => !q.agent)) { const i = LF.meets.indexOf(m); if (i >= 0) LF.meets.splice(i, 1); } };
  // the speaker of a conversation changes every few seconds (a fixed rotation from the clock: deterministic)
  LF.tick = dt => { LF.t += dt; for (const m of LF.meets) { m.age += dt; const here = []; for (const s of m.slots) if (s.agent && s.at) here.push(s.agent); m.spAgent = here.length ? here[Math.floor(LF.t / m.per + m.seed) % here.length] : null; m.nHere = here.length; } };
  LF.angTo = (ag, o) => angDiff(ag.yaw, Math.atan2(o.x - ag.x, o.z - ag.z));       // how far the upper body must turn (relative to the hips) to face agent o
  return LF;
}
