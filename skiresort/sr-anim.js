// Ski Resort: the animation driver. Turns an agent's simulation state (mode, pose, gear, position, heading) into pose parameters for the plush
// rig (sr-chars.js computePose). Render-only: it reads the simulation and never changes it. DOM-free (Node tests load it), allocation-free per frame
// (each agent gets one preallocated state + parameter object on first use).
//
// Walking: the feet are placed by leg IK, not swung by angle. The gait phase advances with the distance the agent actually moved, one cycle per
// two steps, and a stance foot moves backwards relative to the hip at exactly the walking speed, so it stays planted on the ground.
import { CHAR_SCALE } from './sr-chars.js';
import { newSki, skiPose } from './sr-skianim.js';
import { newBike, bikePose, newPaddle, supPose, newKayak, kayakPose, newFish, fishPose } from './sr-actanim.js';

// gait constants (model units; world = model * CHAR_SCALE * agent scale). Leg reach (hip to sole) is 0.398.
export const GAIT = {
  STEP: 0.37,        // one step: the stance foot travels from +STEP/2 to -STEP/2 under the hip (≈ 0.40 m in the world at scale 1)
  HIP: 0.335,        // hip height while walking (legs slightly bent so the extreme foot positions stay within reach)
  STAND_HIP: 0.395,  // standing hip height
  BOB: 0.012,        // hip bob, twice per cycle: highest at mid-stance, lowest at double support
  LIFT: 0.07,        // swing foot clearance
  ARM: 0.35,         // arm counter-swing (rad)
  WADDLE: 0.05,      // body roll over the stance leg (rad)
  BLEND: 8,          // 1/s: how fast the walk blends in and out
};
export const stepLength = scale => GAIT.STEP * CHAR_SCALE * scale;     // metres per step

export function newAnim() {
  return { px: NaN, pz: NaN, ph: 0, w: 0, feet: new Float32Array(4), pl: new Float32Array(2), sk: newSki(), bk: newBike(), pd: newPaddle(), kp: newKayak(), fh: newFish(), hands: new Float32Array(6), tsp: 0, ttw: 0, nx: 0, ny: 1, nz: 0, seen: false, sy: 0, qp: 0,
    P: { x: 0, y: 0, z: 0, yaw: 0, lean: 0, pitch: 0, twist: 0, crouch: 0, arms: [0, 0], armOut: 0, legSpread: undefined, skiYaw: 0, wedge: 0, edge: 0,
      sit: false, sitSki: false, gear: 'none', poles: false, boardHold: false, scale: 1, hip: 0.4, feet: null, hands: null, poleLift: null, groundH: null, nx: 0, ny: 1, nz: 0, align: 0 } };
}

// advance the gait by the distance moved (metres) and write feet, hip, arms and waddle into P. moving: the agent is walking this frame.
export function gait(A, dist, dt, scale, moving) {
  const P = A.P, s = GAIT.STEP, half = s / 2;
  A.ph = (A.ph + dist / (2 * stepLength(scale))) % 1;
  A.w += ((moving ? 1 : 0) - A.w) * (1 - Math.exp(-dt * GAIT.BLEND)); if (A.w < 1e-3) A.w = 0;
  const w = A.w, ph = A.ph;
  for (let side = 0; side < 2; side++) {
    const q = (ph + side * 0.5) % 1; let z, y;
    if (q < 0.5) { z = half - (q / 0.5) * s; y = 0; }                                  // stance: planted, slides back under the hip at walking speed
    else { const f = (q - 0.5) / 0.5, e = f * f * (3 - 2 * f); z = -half + e * s; y = GAIT.LIFT * Math.sin(Math.PI * f); }   // swing
    A.feet[side * 2] = z * w; A.feet[side * 2 + 1] = y * w;
    P.arms[side] = GAIT.ARM * (z / half) * w;                                       // the arm opposite the forward foot swings forward
  }
  P.feet = A.feet; P.hip = GAIT.STAND_HIP + (GAIT.HIP - GAIT.BOB * Math.cos(4 * Math.PI * ph) - GAIT.STAND_HIP) * w;
  P.lean += GAIT.WADDLE * Math.sin(2 * Math.PI * ph) * w; P.pitch += 0.04 * w;
}

const UPRIGHT = { walk: 1, stand: 1, look: 1, work: 1, photo: 1, skate: 1, talk: 1, wave: 1, pose: 1, demo: 1, lesson: 1 };
const sm01 = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
// how far the body leans with the slope (0 upright .. 1 square to it). The soles, skis and board follow the ground exactly whatever this is.
const ALIGN = { walk: 0.35, stand: 0.3, look: 0.3, work: 0.3, photo: 0.3, skate: 0, talk: 0.3, wave: 0.3, pose: 0.3, demo: 0.3, lesson: 0.3, ski: 0.7, board: 0.7, fall: 0.8, snowman: 0.3, snowball: 0.3 };
const angle = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
// fill ag.anim.P from the agent. nrm: the terrain normal under the agent ({x, y, z}), or null to keep the last one; groundH(x, z): the terrain height (skiers only: skis and poles
// follow the real surface under their length). Returns P.
export function poseFromAgent(ag, dt, nrm, groundH) {
  const A = ag.anim, P = A.P, sc = ag.scale || 1;
  const mx = ag.x - A.px, mz = ag.z - A.pz; let d = Math.hypot(mx, mz); const fresh = !(d < 3); if (fresh) d = 0;   // first frame, or a jump (lift exit, building door): no stride
  A.px = ag.x; A.pz = ag.z;
  if (nrm) { if (fresh || !A.seen) { A.nx = nrm.x; A.ny = nrm.y; A.nz = nrm.z; A.seen = true; } else { const k = 1 - Math.exp(-dt * 10); A.nx += (nrm.x - A.nx) * k; A.ny += (nrm.y - A.ny) * k; A.nz += (nrm.z - A.nz) * k; const n = Math.hypot(A.nx, A.ny, A.nz) || 1; A.nx /= n; A.ny /= n; A.nz /= n; } }
  P.x = ag.x; P.y = ag.y; P.z = ag.z; P.yaw = ag.yaw; P.lean = ag.roll || 0; P.pitch = 0; P.crouch = 0; P.arms[0] = P.arms[1] = 0; P.armOut = 0;
  P.legSpread = undefined; P.skiYaw = 0; P.wedge = 0; P.edge = 0; P.sit = false; P.sitSki = false; P.gear = 'none'; P.poles = false; P.boardHold = false;
  P.scale = sc; P.feet = null; P.hip = 0.4; P.twist = 0; P.hands = null; P.poleLift = null; P.groundH = null; P.nx = A.nx; P.ny = A.ny; P.nz = A.nz; P.align = ALIGN[ag.pose] || 0;
  const mode = ag.mode, pose = ag.pose, gear = ag.gear, onSnowGear = mode === 'ski' || mode === 'fall' || mode === 'ride' || (mode === 'queue' && ag.qset !== false) || ag.onSkis === true, ph = ag.phase || 0;
  if (UPRIGHT[pose]) {
    const queued = mode === 'queue' && gear === 'ski' && ag.qset !== false, moving = d > 0.15 * dt;
    gait(A, d, dt, sc, !queued && (pose === 'walk' || pose === 'skate') ? moving : false);
    if (onSnowGear && gear === 'ski') P.gear = 'ski'; else if (onSnowGear && gear === 'board') { P.boardHold = true; P.arms[1] = -0.25; }
    if (queued) {                                   // a lift queue on skis: the skis glide in the direction of travel (no steps), the poles push, nothing drags sideways
      const tgt = moving ? Math.max(-0.2, Math.min(0.2, angle(Math.atan2(mx, mz) - ag.yaw))) : 0; A.sy += (tgt - A.sy) * (1 - Math.exp(-dt * 6)); P.skiYaw = A.sy;
      P.poles = true; A.qp += d * 5; P.arms[0] = -0.3 + Math.sin(A.qp) * 0.18 * (moving ? 1 : 0); P.arms[1] = -0.3 - Math.sin(A.qp) * 0.18 * (moving ? 1 : 0);
    }
    if (pose === 'look') P.twist = Math.sin(ph * 0.9) * 0.5;                      // looking around turns the upper body, not the feet (or the skis)
    else if (pose === 'work') { P.arms[0] += Math.sin(ph * 0.7) * 0.15; P.arms[1] -= Math.sin(ph * 0.7) * 0.15; }
    else if (pose === 'photo') {                    // a photographer: raise the camera, shoot, lower it to check the picture, look at the view again (a 6.5 s cycle, offset per person)
      const u = (ph + ag.id * 0.37) % 6.5, up = u < 0.7 ? sm01(u / 0.7) : u < 2.0 ? 1 : u < 2.7 ? 1 - 0.45 * sm01((u - 2.0) / 0.7) : u < 3.9 ? 0.55 : u < 4.6 ? 0.55 * (1 - sm01((u - 3.9) / 0.7)) : 0, chk = sm01((u - 2.4) / 0.6) * (1 - sm01((u - 3.7) / 0.6));      // chk: looking down at the picture (eased in and out)
      P.arms[0] = P.arms[1] = -0.2 - 1.4 * up; P.armOut = -0.2 * up; P.pitch += 0.14 * chk * up + 0.03 * Math.sin(ph * 1.7 + ag.id); P.twist = (1 - chk) * Math.sin(ph * 0.45 + ag.id) * 0.18; }
    else if (pose === 'talk') {                     // a conversation: the speaker gestures, the listeners turn towards the speaker and nod
      A.tsp += ((ag.speaking ? 1 : 0) - A.tsp) * (1 - Math.exp(-dt * 4)); A.ttw += ((ag.at || 0) - A.ttw) * (1 - Math.exp(-dt * 2)); const sp = A.tsp, g1 = Math.sin(ph * 2.6 + ag.id), g2 = Math.sin(ph * 1.9 + ag.id * 1.7);
      P.arms[0] = -0.12 - sp * (0.55 + 0.4 * g1); P.arms[1] = -0.12 - sp * (0.45 + 0.4 * g2); P.armOut = 0.1 + sp * 0.2; P.twist = A.ttw; P.pitch += 0.03 + 0.04 * (1 - sp) * Math.sin(ph * 1.3 + ag.id); P.lean += sp * 0.03 * g1; }
    else if (pose === 'wave') { P.arms[0] = -2.55 + Math.sin(ph * 6 + ag.id) * 0.28; P.arms[1] = -0.1; P.armOut = 0.45; P.lean += 0.03 * Math.sin(ph * 6 + ag.id); }
    else if (pose === 'pose') {                     // posing for a group photo: one arm up (a wave) or both arms up (a cheer), leaning a little towards the others
      if (ag.id & 1) { P.arms[0] = -2.3 + Math.sin(ph * 5.5 + ag.id) * 0.15; P.arms[1] = -0.15; P.armOut = 0.35; } else { P.arms[0] = P.arms[1] = -2.2 + Math.sin(ph * 4 + ag.id) * 0.12; P.armOut = 0.5; } P.lean += 0.04 * ((ag.id & 2) ? 1 : -1); P.pitch += 0.02; }
    else if (pose === 'lesson' || pose === 'demo') {   // on skis, standing: a student listens (and sometimes tries a snowplough), the instructor talks and shows the snowplough
      P.poles = true; A.ttw += ((ag.at || 0) - A.ttw) * (1 - Math.exp(-dt * 2));
      if (pose === 'lesson') { const t = Math.max(0, Math.sin(ph * 0.4 + ag.id * 2.1) - 0.55) * 2.2; P.arms[0] = P.arms[1] = -0.3; P.twist = A.ttw; P.wedge = 0.2 * Math.min(1, t); P.crouch = 0.1 * Math.min(1, t); P.pitch += 0.04 * Math.min(1, t); }
      else { const cyc = (ph + ag.id) % 12, show = sm01((cyc - 4) / 0.8) * (1 - sm01((cyc - 8) / 0.8)); P.wedge = 0.22 * show; P.crouch = 0.18 * show; P.pitch += 0.05 * show; P.arms[0] = -0.5 - 0.45 * Math.sin(ph * 2.2 + ag.id) * (1 - show); P.arms[1] = -0.4 - 0.4 * Math.sin(ph * 1.7) * (1 - show) - 0.9 * sm01((cyc - 9.5) / 0.6) * (1 - sm01((cyc - 11) / 0.6)); P.armOut = 0.2; P.twist = Math.sin(ph * 0.5 + ag.id) * 0.3; } }
    return P;
  }
  A.w = 0; A.ph = 0;
  switch (pose) {
    case 'ski': if (onSnowGear && gear === 'ski') { A.sk.dt = dt; skiPose(A, P, ag); if (groundH) P.groundH = groundH; } else { P.crouch = 0.35; P.pitch = 0.25; P.arms[0] = P.arms[1] = -0.35; } break;
    case 'board': P.yaw += Math.PI / 2 * (ag.sdir || 1); if (onSnowGear) P.gear = 'board'; P.crouch = 0.35; P.pitch = 0.1; P.arms[0] = -0.5; P.arms[1] = 0.4; P.armOut = 0.25; break;
    case 'bike': A.bk.dt = dt; A.bk.dist = d; bikePose(A, P, ag); break;
    case 'sup': supPose(A, P, ag); break;
    case 'kayak': kayakPose(A, P, ag); break;
    case 'fish': fishPose(A, P, ag); break;
    case 'sit': case 'tube': {
      // the old rig's seated hip was 0.5 * scale above ag.y: rest the round bottom of the bean (0.27 * scale above the root) just below it
      P.sit = true; P.arms[0] = P.arms[1] = -0.3;
      if (pose === 'tube') { P.y = ag.y + 0.02; P.yaw += ag.spin || 0; P.arms[0] = P.arms[1] = -0.6; P.armOut = 0.35; }
      else { P.y = ag.y + 0.23 * sc - 0.06; if (mode === 'ride' && gear === 'ski') { P.gear = 'ski'; P.sitSki = true; }
        if (mode === 'rest') { A.tsp += ((ag.speaking ? 1 : 0) - A.tsp) * (1 - Math.exp(-dt * 4)); A.ttw += ((ag.at || 0) - A.ttw) * (1 - Math.exp(-dt * 2)); P.twist = A.ttw; P.arms[0] = -0.2 - A.tsp * (0.35 + 0.3 * Math.sin(ph * 2.4 + ag.id)); P.arms[1] = -0.2 - A.tsp * 0.25; P.pitch += 0.03 * Math.sin(ph * 0.8 + ag.id); } }
      break; }
    case 'fall': P.y = ag.y + 0.2; P.pitch = -1.35; P.arms[0] = P.arms[1] = -1.4; if (gear === 'ski') P.gear = 'ski'; break;
    case 'snowman': P.crouch = 0.5; P.pitch = 0.45; P.arms[0] = P.arms[1] = -0.9 + Math.sin(ph * 4) * 0.35; break;
    case 'snowball': P.arms[0] = -1.2 - Math.abs(Math.sin(ph * 3)) * 1.2; P.arms[1] = -0.3; P.pitch = Math.sin(ph * 3) * 0.3; break;
    default: break;
  }
  return P;
}
