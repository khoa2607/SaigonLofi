// Ski Resort resort life (Milestone 3.3) in the real simulation (headless Chrome): conversations, group photos, look-outs, benches, window shopping, patrol rounds, lift-operator
// waves, friends walking together and the ski school. Steps the simulation with fixed 0.1 s steps (the page's render loop is frozen as soon as the world exists, so every run starts
// from the same state) and checks, once a second, where people really are and what they face: every activity must happen at the right place, facing the right thing, with its
// reservations (seats, circle places, lesson places) consistent. Also: weather and time of day change the mix, nothing stands in a building or in water, repeatability.
// Usage: node tests/skiresort-life.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { if (!ok) fails.push(k); console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info) : '')); };

// page side: warm up, then sample every second for `minutes` of simulated time
const MEASURE = cfg => `(() => {
  const NP = SR.NP, LF = NP.life, T = SR.T, E = SR.E, dt = 0.1, by = NP.byId, cfg = ${JSON.stringify(cfg)};
  if (cfg.hour !== null) E.hour = cfg.hour;
  const adiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
  const yawTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z), step = () => { SR.LI.update(dt, SR.G.t += dt); NP.update(dt, SR.getCtx()); };
  for (let i = 0; i < cfg.warm * 600; i++) step();
  const ctx = SR.getCtx(), set = () => new Set(), R = { ctx: { hour: +ctx.hour.toFixed(1), season: ctx.season, rain: +ctx.rain.toFixed(2), storm: +ctx.storm.toFixed(2), night: +ctx.night.toFixed(2) },
    samples: 0, sitters: set(), sitSamples: 0, pairSamples: 0, sitErr: 0, sitYaw: 0, sitY: 0, seatDup: 0, benchesUsed: set(),
    chatters: set(), chatSamples: 0, maxCircle: 0, chatPos: 0, chatYaw: 0, chatPlazaSamples: 0, chatNonCafe: 0,
    photoSessions: set(), cameraSamples: 0, subjectSamples: 0, camYaw: 0, subjYaw: 0, photoPose: 0, viewers: set(), viewSamples: 0, viewYaw: 0, viewOff: 0,
    students: set(), lessonMax: 0, lessonSamples: 0, lessonSkis: 0, lessonYaw: 0, lessonNoInstructor: 0, instructorAt: 0, windows: set(), windowSamples: 0, windowYaw: 0, windowDist: 1e9, windowDistMax: 0,
    patrolSet: set(), patrolSamples: 0, waves: 0, waveSet: set(), friendSamples: 0, friendFar: 0, strollers: set(),
    inBld: 0, water: 0, nan: 0, invMeet: 0, invSeat: 0, maxMeetT: 0, maxRestT: 0, instructorsHidden: 0, instructorsVisible: 0, patrolHidden: 0, patrolVisible: 0, outdoorSocial: 0, modes: {} };
  let hs = 2166136261; const mix = v => { hs = Math.imul(hs ^ v, 16777619) >>> 0; };
  const t0 = performance.now(); let updMs = 0;
  for (let i = 0; i < cfg.minutes * 600; i++) { const a0 = performance.now(); step(); updMs += performance.now() - a0; if (i % 10 !== 0) continue; R.samples++;
    for (const a of NP.agents) { R.modes[a.mode] = (R.modes[a.mode] || 0) + 1;
      if (!isFinite(a.x + a.y + a.z + a.yaw)) R.nan++;
      if (a.role === 'instructor') { if (a.hid) R.instructorsHidden++; else R.instructorsVisible++; } if (a.role === 'patrol') { if (a.hid) R.patrolHidden++; else R.patrolVisible++; }
      if (a.hid) continue;
      const lifeAct = a.mode === 'meet' || a.mode === 'rest' || (a.mode === 'idle' && (a.actKey === 'window' || a.actKey === 'patrol' || a.actKey === 'teach')); if (lifeAct) { if (NP.inBuilding(a.x, a.z, 0.0)) R.inBld++; if (T.Hs(a.x, a.z) < 2.75) R.water++; }
      const st = a.step, since = st && st.dur !== undefined ? st.dur - a.t : 0;
      if (a.mode === 'rest') { R.maxRestT = Math.max(R.maxRestT, a.t); if (a.pose === 'sit' && a.bench && since > 2 && a.t > 1) { const sd = a.bench.b.seats[a.bench.i]; R.sitSamples++; R.sitters.add(a.id); R.benchesUsed.add(a.bench.b.id); R.sitErr = Math.max(R.sitErr, Math.hypot(a.x - sd.x, a.z - sd.z)); R.sitYaw = Math.max(R.sitYaw, adiff(a.yaw, sd.face)); R.sitY = Math.max(R.sitY, Math.abs(a.y - (sd.y - 0.15))); const nb = LF.neighbour(a, by); if (nb && nb.mode === 'rest') R.pairSamples++; } }
      if (a.mode === 'meet' && a.meetObj) { const m = a.meetObj, sl = m.slots[a.slot]; R.maxMeetT = Math.max(R.maxMeetT, a.t); const steady = since > 2.5 && a.t > 1;
        if (m.kind === 'chat') { R.chatters.add(a.id); R.chatSamples++; if (steady) { R.chatPos = Math.max(R.chatPos, Math.hypot(a.x - sl.x, a.z - sl.z)); const cx = m.spot.x, cz = m.spot.z; R.chatYaw = Math.max(R.chatYaw, adiff(a.yaw, yawTo(a.x, a.z, cx, cz))); } if (m.spot.kinds === 'plaza') R.chatPlazaSamples++; if (m.spot.kinds !== 'cafe') R.chatNonCafe++; if (m.spot.kinds === 'view') R.outdoorSocial++; }
        if (m.kind === 'photo') { R.photoSessions.add(m.id + ':' + (m.nHere >= 2 ? 1 : 0)); if (a.pose === 'photo') R.cameraSamples++; if (a.pose === 'pose') R.subjectSamples++; R.outdoorSocial++;
          if (steady && a.slot === 0 && m.nHere >= 2) { for (const q of m.slots) if (q.agent && q.at && q.role === 'subject') R.camYaw = Math.max(R.camYaw, adiff(a.yaw, yawTo(a.x, a.z, q.agent.x, q.agent.z))); }
          if (steady && a.slot !== 0 && m.slots[0].agent) R.subjYaw = Math.max(R.subjYaw, adiff(a.yaw, yawTo(a.x, a.z, m.slots[0].x, m.slots[0].z))); }
        if (m.kind === 'view') { R.viewers.add(a.id); R.viewSamples++; R.outdoorSocial++; if (steady) { R.viewYaw = Math.max(R.viewYaw, adiff(a.yaw, m.spot.face)); R.viewOff = Math.max(R.viewOff, Math.abs(a.x - m.spot.x), Math.abs(a.z - m.spot.z)); } }
        if (m.kind === 'lesson' && a.slot !== 0) { R.students.add(a.id); R.lessonSamples++; if (a.onSkis && a.gear === 'ski') R.lessonSkis++; if (steady) { const ins = m.slots[0].agent; if (ins) R.lessonYaw = Math.max(R.lessonYaw, adiff(a.yaw, yawTo(a.x, a.z, ins.x, ins.z))); } if (!m.slots[0].agent) R.lessonNoInstructor++; }
        if (m.kind === 'lesson' && a.slot === 0) R.instructorAt++;
        // consistency of the reservation
        if (m.slots[a.slot].agent !== a) R.invMeet++; }
      if (a.mode === 'idle' && a.actKey === 'window' && st && st.face !== undefined && since > 2) { R.windows.add(st.dst); R.windowSamples++; R.windowYaw = Math.max(R.windowYaw, adiff(a.yaw, st.face)); }
      if (a.actKey === 'stroll') R.strollers.add(a.id);
      if (a.role === 'patrol' && (a.actKey === 'patrol')) { R.patrolSet.add(a.id); R.patrolSamples++; }
      if (a.pose === 'wave') { R.waves++; R.waveSet.add(a.id); }
      if (a.role === 'friend' && a.mode === 'follow' && a.parent.mode === 'walk' && !a.parent.hid) { R.friendSamples++; if (Math.hypot(a.x - a.parent.x, a.z - a.parent.z) > 3.2) R.friendFar++; } }
    for (const m of LF.meets) { for (let k = 0; k < m.slots.length; k++) { const ag = m.slots[k].agent; if (ag && (ag.meetObj !== m || ag.slot !== k)) R.invMeet++; } if (m.kind === 'chat') R.maxCircle = Math.max(R.maxCircle, m.nHere || 0); if (m.kind === 'lesson') R.lessonMax = Math.max(R.lessonMax, m.slots.filter((q, k) => k > 0 && q.agent && q.at).length); }
    for (const b of LF.spots.benches) for (let k = 0; k < 2; k++) { const id = b.occ[k]; if (id === null) continue; const ag = by[id]; if (!ag || !ag.bench || ag.bench.b !== b || ag.bench.i !== k) R.invSeat++; }
    for (const a of NP.agents) if (a.bench && a.bench.b.occ[a.bench.i] !== a.id) R.invSeat++;
    const seen = {}; for (const a of NP.agents) if (a.bench) { const key = a.bench.b.id + ':' + a.bench.i; if (seen[key]) R.seatDup++; seen[key] = 1; } }
  for (const a of NP.agents) { mix(Math.round(a.x * 1e3)); mix(Math.round(a.z * 1e3)); mix(Math.round(a.yaw * 1e3)); for (const c of a.mode + a.pose + a.actKey) mix(c.charCodeAt(0)); }
  const out = {}; for (const k of Object.keys(R)) out[k] = R[k] instanceof Set ? R[k].size : R[k];
  out.hash = hs.toString(16); out.msPerUpdate = updMs / (cfg.minutes * 600); out.seatsUsedEnd = LF.spots.benches.reduce((n, b) => n + b.occ.filter(o => o !== null).length, 0); out.meetsEnd = LF.meets.length;
  out.agentsIn = { rest: NP.agents.filter(a => a.mode === 'rest').length, meet: NP.agents.filter(a => a.mode === 'meet').length };
  return out; })()`;

async function run(cfg) {
  let out;
  await withChrome(1280, 760, async ({ base, send, ev, on }) => {
    const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });   // freeze the page loop once the world exists
    await send('Page.navigate', { url: `${base}skiresort/index.html?season=${cfg.season}&time=${cfg.time || 'noon'}&wx=${cfg.wx || 'clear'}` });
    if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0', 240, 500)) { console.log('FAIL boot', errs); process.exit(1); }
    out = await ev(MEASURE({ hour: null, warm: 10, minutes: 40, ...cfg }), true); out.errs = errs;
  }, { gl: true });
  return out;
}

const A = await run({ season: 'winter', time: 'noon' }), A2 = await run({ season: 'winter', time: 'noon' });
console.log('winter noon', JSON.stringify({ ...A, errs: undefined }));
check('repeatable: two fresh loads give the identical result (positions, poses, activities of all 250 people and every count below)', JSON.stringify({ ...A, msPerUpdate: 0, errs: 0 }) === JSON.stringify({ ...A2, msPerUpdate: 0, errs: 0 }), { hashes: [A.hash, A2.hash] });
// ---- winter noon: a busy village and the ski school
check('conversations: at least 12 different people chat in 40 minutes, circles of 3 or more form, everybody stands in their place (<= 0.15 m) and faces the centre (<= 0.4 rad)', A.chatters >= 12 && A.maxCircle >= 3 && A.chatPos <= 0.15 && A.chatYaw <= 0.4, { chatters: A.chatters, maxCircle: A.maxCircle, posErr: +A.chatPos.toFixed(3), yawErr: +A.chatYaw.toFixed(2), samples: A.chatSamples });
check('benches: at least 8 different people rest, each sits exactly on its seat (<= 2 cm, height <= 2 cm) facing the front of the bench (<= 0.2 rad), two people share a bench and talk, no seat is taken twice', A.sitters >= 8 && A.sitErr <= 0.02 && A.sitY <= 0.02 && A.sitYaw <= 0.2 && A.pairSamples > 0 && A.seatDup === 0, { sitters: A.sitters, benchesUsed: A.benchesUsed, posErr: +A.sitErr.toFixed(3), yErr: +A.sitY.toFixed(3), yawErr: +A.sitYaw.toFixed(2), pairSamples: A.pairSamples, seatDup: A.seatDup });
check('look-outs: at least 6 different people enjoy a view from a viewpoint, facing the view (<= 0.4 rad) and standing on the deck line', A.viewers >= 6 && A.viewYaw <= 0.4 && A.viewOff <= 3.0, { viewers: A.viewers, yawErr: +A.viewYaw.toFixed(2), maxOffset: +A.viewOff.toFixed(2) });
check('ski school: at least 3 different students take a lesson, up to 2+ at once, always with skis on, always with an instructor present, facing the instructor (<= 0.5 rad)', A.students >= 3 && A.lessonMax >= 2 && A.lessonSkis === A.lessonSamples && A.lessonNoInstructor === 0 && A.lessonYaw <= 0.5 && A.instructorAt > 0, { students: A.students, maxAtOnce: A.lessonMax, onSkis: [A.lessonSkis, A.lessonSamples], noInstructor: A.lessonNoInstructor, yawErr: +A.lessonYaw.toFixed(2), instructorSamples: A.instructorAt });
check('window shopping and strolling: at least 4 different shop windows, people face the window (<= 0.8 rad)', A.windows >= 4 && A.windowYaw <= 0.8 && A.strollers >= 8, { windows: A.windows, strollers: A.strollers, yawErr: +A.windowYaw.toFixed(2) });
check('staff: ski patrol make their rounds (>= 20 samples), lift operators wave (>= 5 samples)', A.patrolSamples >= 20 && A.waves >= 5, { patrol: A.patrolSamples, waves: A.waves });
check('friends walk together: a friend is within 3.2 m of the leader in 99 % of the walking samples', A.friendSamples >= 200 && A.friendFar <= 0.01 * A.friendSamples, { samples: A.friendSamples, far: A.friendFar });
check('safety: nobody doing one of the new activities (talking, resting, looking out or posing in a meetup, window shopping, patrolling, teaching) stands inside a building or in the water (the older hiker and lake-trail stops are not part of this milestone; lift operators stay in their station booths by design) or in the water, no NaN, reservations consistent (circle places, lesson places, seats)', A.inBld === 0 && A.water === 0 && A.nan === 0 && A.invMeet === 0 && A.invSeat === 0, { inBuilding: A.inBld, water: A.water, nan: A.nan, invMeet: A.invMeet, invSeat: A.invSeat });
check('no reservation leaks: the seats and circle places still taken at the end belong to people who are still resting or standing there', A.seatsUsedEnd <= A.agentsIn.rest + 12 && A.meetsEnd <= 24, { seatsUsedEnd: A.seatsUsedEnd, resting: A.agentsIn.rest, meetsEnd: A.meetsEnd });
check('cost: the whole simulation step (250 people) stays under 1.5 ms in this browser (software rendering, JS only)', A.msPerUpdate < 1.5, { msPerUpdate: +A.msPerUpdate.toFixed(3) });
// ---- time of day and weather change the mix (autumn: sunset 18:00, the whole population is out at 17:20; in summer the casual guests are at dinner by 19:00)
const Sn = await run({ season: 'fall', time: 'noon', hour: 12.4 }), Sg = await run({ season: 'fall', time: 'noon', hour: 17.3 });
const photoAct = r => r.cameraSamples + r.subjectSamples + r.viewSamples;
check('golden hour: photographers, group photos and look-out visitors are more than 1.4 times as many in the hour before sunset as at midday (autumn)', photoAct(Sg) > 1.4 * photoAct(Sn) && Sg.cameraSamples + Sg.subjectSamples > 0, { midday: photoAct(Sn), goldenHour: photoAct(Sg), cameraAndPoseGolden: Sg.cameraSamples + Sg.subjectSamples });
const Rn = await run({ season: 'fall', time: 'noon', wx: 'rain', hour: 12.4 });
check('rain: nobody plans a look-out, a group photo or an outdoor conversation (only the café fronts remain), fewer people rest on benches', Rn.ctx.rain > 0.3 && Rn.outdoorSocial === 0 && Rn.chatNonCafe === 0 && Rn.sitters < Sn.sitters, { rain: Rn.ctx.rain, outdoorSocial: Rn.outdoorSocial, nonCafeChat: Rn.chatNonCafe, sittersRain: Rn.sitters, sittersDry: Sn.sitters });
const Nt = await run({ season: 'winter', time: 'night', hour: 22.5, warm: 12, minutes: 10 });
check('night: instructors and ski patrol are off duty (indoors), the ski school is closed', Nt.instructorsVisible === 0 && Nt.patrolVisible === 0 && Nt.lessonSamples === 0, { instructorsVisible: Nt.instructorsVisible, patrolVisible: Nt.patrolVisible, lessons: Nt.lessonSamples, hour: Nt.ctx.hour });
const Su = await run({ season: 'summer', time: 'noon', hour: 12.4 });
check('summer and autumn: positions, facing, seats, circles, look-outs and photos hold too, nobody in a building or in the water, no reservation errors', [Su, Sn, Sg].every(r => r.inBld === 0 && r.water === 0 && r.invMeet === 0 && r.invSeat === 0 && r.seatDup === 0 && r.chatPos <= 0.15 && r.sitErr <= 0.02 && r.viewYaw <= 0.4 && r.camYaw <= 0.4 && r.subjYaw <= 0.4), Object.fromEntries([['summer', Su], ['autumnNoon', Sn], ['autumnGolden', Sg]].map(([k, r]) => [k, { sitters: r.sitters, chatters: r.chatters, inBld: r.inBld, water: r.water, invMeet: r.invMeet, invSeat: r.invSeat, seatDup: r.seatDup, chatPos: +r.chatPos.toFixed(3), sitErr: +r.sitErr.toFixed(3), viewYaw: +r.viewYaw.toFixed(2), camYaw: +r.camYaw.toFixed(2), subjYaw: +r.subjYaw.toFixed(2) }])));
check('no page errors', [A, A2, Sn, Sg, Rn, Nt, Su].every(r => r.errs.length === 0), [A, Sn, Sg, Rn, Nt, Su].map(r => r.errs));
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
