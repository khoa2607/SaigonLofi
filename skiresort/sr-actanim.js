// Ski Resort M3.12: the poses of the new outdoor activities (mountain biking, paddle boarding, kayaking, fishing). Render-only and DOM-free, like sr-skianim.js: they read
// the agent (position, heading, speed, phase) and write pose parameters for the plush rig (sr-chars.js computePose) plus the numbers the gear needs (A.bk, A.pd, A.kp, A.fh).
// All lengths are model units of the rig's root frame (the gear is drawn in that frame by sr-actgear.js, so the rider and the gear can never drift apart).
// The rig has no elbows and short arms (a hand reaches 0.39 from the shoulder; the arm may swing only 0.13 rad inwards, so a hand never reaches inside its own shoulder, which sits
// 0.44 off the centre line): every hand target below is chosen within that reach, which is why the bars and the paddle are held wide.
import { CHAR_SCALE, RIG, GEAR } from './sr-chars.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angle = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
const TAU = Math.PI * 2;

// The rig's arm is one rigid bone of length GEAR.ARM_REACH with no elbow: a hand always lands ON the sphere of that radius round its shoulder (towards its target), so a grip
// is only held exactly when it lies on that sphere. reachPitch finds the forward lean of the body that puts the shoulders exactly one arm length from the grips.
const SH_Y = RIG.SHOULDER[1] - RIG.HIP_Y, SH_X = RIG.SHOULDER[0], SH_Z = RIG.SHOULDER[2];
export function reachPitch(hip, by, bz, bx) {
  const dx = SH_X - Math.abs(bx); let lo = 0, hi = 1.05;
  for (let i = 0; i < 16; i++) { const p = (lo + hi) / 2, sy = hip + SH_Y * Math.cos(p) - SH_Z * Math.sin(p), sz = SH_Y * Math.sin(p) + SH_Z * Math.cos(p), d = Math.hypot(dx, sy - by, sz - bz); if (d > GEAR.ARM_REACH) lo = p; else hi = p; }
  return (lo + hi) / 2;
}

// ---- the bicycle (root frame: origin on the ground under the saddle, +z forward)
export const BIKE = { RW: 0.34, TUBE: 0.045, AXY: 0.34, RAX: -0.5, FAX: 0.78, BBY: 0.2, BBZ: 0.1, CR: 0.07, SEAT: [0.4, -0.03], HEAD: [0.62, 0.62], BAR: [0.68, 0.48], GRIP_X: 0.46, PEDAL_X: 0.17, RATIO: 3.0 };
export const newBike = () => ({ ph: 0, wr: 0, cw: 0, yaw: NaN, w: 0, lean: 0, dt: 0.016, dist: 0, pedal: new Float32Array(4) });
// pedal positions (z, y) of the right and left pedal for crank angle ph (0 = right pedal forward and level, PI/2 = right pedal at the bottom)
export function pedals(K, out) { const c = BIKE; out[0] = c.BBZ + c.CR * Math.cos(K.ph); out[1] = c.BBY - c.CR * Math.sin(K.ph); out[2] = c.BBZ - c.CR * Math.cos(K.ph); out[3] = c.BBY + c.CR * Math.sin(K.ph); return out; }

// A.bk.dt / A.bk.dist (seconds, metres moved this frame) are set by the caller
export function bikePose(A, P, ag) {
  const K = A.bk, dt = clamp(K.dt, 1e-3, 0.1), sc = (ag.scale || 1) * CHAR_SCALE, v = ag.vel || 0, c = BIKE;
  if (K.yaw !== K.yaw) K.yaw = ag.yaw;
  const yr = clamp(angle(ag.yaw - K.yaw) / dt, -3, 3); K.yaw = ag.yaw; K.w += (yr - K.w) * (1 - Math.exp(-dt / 0.25));
  K.lean += (clamp(K.w * Math.min(v, 10) * 0.05, -0.38, 0.38) - K.lean) * (1 - Math.exp(-dt * 6));            // into the turn: the bike and the rider lean together (the plane of the pose tilts)
  const fwd = (A.nx * Math.sin(ag.yaw) + A.nz * Math.cos(ag.yaw)) / (A.ny || 1);                               // slope along the heading, positive downhill (the ground normal leans the way the ground falls)
  K.cw += ((fwd > 0.1 && v > 4 ? 1 : 0) - K.cw) * (1 - Math.exp(-dt * 2.5));                                  // steep and fast: coast with level pedals
  K.wr += K.dist / (c.RW * sc);
  K.ph += v / (c.RW * sc) / c.RATIO * (1 - K.cw) * dt;
  if (K.cw > 0.01) K.ph += (Math.round(K.ph / Math.PI) * Math.PI - K.ph) * (1 - Math.exp(-dt * 5 * K.cw));
  K.ph %= TAU; if (K.ph < 0) K.ph += TAU;
  // the plane of the pose: the ground normal tilted sideways by the lean (the wheels' contact line runs through the root, so the bike leans about it)
  const t = Math.tan(K.lean) * (A.ny || 1), nx = A.nx + Math.cos(ag.yaw) * t, nz = A.nz - Math.sin(ag.yaw) * t, ny = A.ny, l = Math.hypot(nx, ny, nz) || 1;
  P.nx = nx / l; P.ny = ny / l; P.nz = nz / l; P.align = 1; P.sit = false;
  P.hip = 0.505 + 0.045 * K.cw; P.pitch = reachPitch(P.hip, c.BAR[0], c.BAR[1], c.GRIP_X); P.twist = 0.035 * Math.sin(K.ph) * (1 - K.cw); P.lean = 0.02 * Math.sin(K.ph) * (1 - K.cw); P.legSpread = 0;
  pedals(K, K.pedal); const f = A.feet; f[0] = K.pedal[0]; f[1] = K.pedal[1] + 0.025; f[2] = K.pedal[2]; f[3] = K.pedal[3] + 0.025; P.feet = f;
  const h = A.hands; h[0] = -c.GRIP_X; h[1] = c.BAR[0]; h[2] = c.BAR[1]; h[3] = c.GRIP_X; h[4] = c.BAR[0]; h[5] = c.BAR[1]; P.hands = h;
  return P;
}

// ---- paddle boarding: stand on the board, a single-bladed paddle on alternating sides (four strokes per side). The arms cannot cross the body and always end exactly one arm length from
// the shoulder, towards the point they are asked for: the paddle is held wide (far hand high, near hand low), asked for points far out on its line, and the gear is drawn through the
// hands as they actually land (sr-actgear.js), so the paddle is always in both hands. The blade end is where that line, SUP.LEN from the top end, reaches the water.
export const SUP = { LEN: 2.2, TOP: 0.1, STROKE: 1.7 };
export const newPaddle = () => ({ side: 1, u: 0, wet: 0 });
export function supPose(A, P, ag) {
  const D = A.pd, T = SUP.STROKE, ph = (ag.phase || 0) / T + ag.id * 0.13, n = Math.floor(ph), u = ph - n, side = ((n >> 2) & 1) ? 1 : -1;
  D.side = side; D.u = u; D.wet = u > 0.04 && u < 0.58 ? 1 : 0;
  const pull = smooth(0.1, 0.5, u) * (1 - smooth(0.5, 0.62, u)), lift = smooth(0.55, 0.68, u) * (1 - smooth(0.9, 1, u));          // blade out of the water on the recovery
  const sweep = u < 0.55 ? smooth(0.08, 0.55, u) : 1 - smooth(0.62, 1, u);                                                         // the pull: the blade goes from ahead to astern (0 -> 1), then back
  const h = A.hands, top = side > 0 ? 0 : 3, low = side > 0 ? 3 : 0;                                                               // side +1: the blade is on the character's left
  h[top] = -side * 0.46; h[top + 1] = 1.5; h[top + 2] = 0.3;                                                                   // the far hand reaches up (the arm swings forward and up)
  h[low] = side * 0.5; h[low + 1] = 0.7 * lift; h[low + 2] = 0.25 - 0.35 * sweep; P.hands = h;                                    // the near hand hangs low on the shaft; the blade comes ahead (catch), astern (end of the pull)
  const f = A.feet; f[0] = 0.07; f[1] = 0; f[2] = -0.07; f[3] = 0; P.feet = f; P.hip = 0.372; P.legSpread = 0.1;
  P.pitch = 0.1 + 0.09 * pull; P.twist = side * (0.2 * pull - 0.08); P.lean = side * 0.03 * (pull - 0.5); P.y = ag.y + SUP.TOP; P.align = 0; P.sit = false;
  return P;
}

// ---- kayaking: seated on the hull, legs forward on the foot pegs, a double-bladed paddle with alternating strokes (1.8 s per pair)
export const KAYAK = { LEN: 2.4, T: 1.8, SEAT: 0.22, CX: 0, CY: 0.46, CZ: 0.3 };
export const newKayak = () => ({ rho: 0, sig: 0, u: 0, c: new Float32Array(3), a: new Float32Array(3) });   // c, a: the shaft centre and axis (root frame)
export function kayakPose(A, P, ag) {
  const D = A.kp, u = ((ag.phase || 0) / KAYAK.T + ag.id * 0.17) % 1, th = u * TAU, q = Math.sin(th), cz = Math.cos(th); D.u = u; D.rho = 0.62 * q; D.sig = -0.2 * cz;
  // the blade on the left dips while q > 0 (the left hand low, the right hand reaching up) and is pulled from ahead to astern (cos from 1 to -1); then the right one does the same
  const h = A.hands; h[0] = -0.5; h[1] = 0.75 + 0.75 * q; h[2] = 0.3 - 0.2 * cz; h[3] = 0.5; h[4] = 0.75 - 0.75 * q; h[5] = 0.3 + 0.2 * cz; P.hands = h;
  const f = A.feet; f[0] = 0.37; f[1] = 0.06; f[2] = 0.37; f[3] = 0.06; P.legSpread = 0.06; P.feet = f; P.hip = 0.2;
  P.pitch = 0.04 + 0.03 * Math.cos(th * 2); P.twist = -0.2 * cz * q * 0 - 0.12 * cz; P.lean = 0.03 * q; P.y = ag.y + KAYAK.SEAT; P.align = 0; P.sit = false;
  return P;
}

// ---- fishing: a cycle of 26 s per person - wait, backswing and cast, wait, bite or twitch, reel in, hold the catch up. One hand holds the rod (the arms are too short to
// bring both to the middle), the other works the line. A.fh: rod pitch, line distance, bobber dip, ripple progress, catch.
export const FISH = { T: 26, LEN: 1.55, BUTT: 0.34, HOLD: [-0.8, 0.7, 0.45] };
export const newFish = () => ({ alpha: 0.9, dist: 0, dip: 0, rip: -1, fish: 0, cyc: 0, hold: 0, reel: 0, cast: 0 });
export function fishPose(A, P, ag) {
  const F = A.fh, sp = ag.spot, cd = sp ? sp.cast : 6, T = FISH.T, tt = (ag.fishT || 0) + (ag.id % 7) * 3.1, n = Math.floor(tt / T), t = tt - n * T, hasFish = ((n + ag.id) & 1) === 0 ? 1 : 0;
  let alpha = 0.95 + 0.02 * Math.sin(tt * 2.3), dist = cd, dip = 0, rip = -1, fish = 0, reel = 0, hold = 0, lean = 0;
  if (n === 0 && (ag.fishT || 0) < 6) { dist = 0; }                                                          // just arrived: the first cast comes before the first wait
  if (t < 7) { dist = cd; if (t > 6.5) rip = (t - 6.5) / 6; }                                                // waiting
  if (t >= 7 && t < 7.9) { const k = smooth(0, 1, (t - 7) / 0.9); alpha = 0.95 + 0.95 * k; dist = cd; lean = -0.04 * k; }              // backswing
  else if (t >= 7.9 && t < 8.6) { const k = (t - 7.9) / 0.7; alpha = 1.9 - 1.35 * smooth(0, 0.55, k) + 0.15 * smooth(0.55, 1, k); dist = cd * k; lean = 0.08 * k; }   // the forward cast: the float flies out
  else if (t >= 8.6 && t < 9.6) { alpha = 0.7 + 0.25 * smooth(0, 1, t - 8.6); dist = cd; rip = t - 8.6; }                              // lands (a ripple spreads)
  else if (t >= 9.6 && t < 15) { dist = cd; alpha = 0.95 + 0.03 * Math.sin(tt * 1.7); }
  else if (t >= 15 && t < 16.6) { const k = (t - 15) / 1.6; dip = hasFish ? 0.07 * Math.sin(k * Math.PI * 3) * (1 - k * 0.3) : 0.025 * Math.sin(k * Math.PI * 2); alpha = 0.95 + (hasFish ? 0.35 : 0.1) * smooth(0.3, 0.7, k); lean = hasFish ? 0.05 : 0.02; rip = hasFish ? k * 1.2 : -1; dist = cd; }   // a bite (or a twitch)
  else if (t >= 16.6 && t < 21) { const k = (t - 16.6) / 4.4; reel = 1; dist = cd * (1 - smooth(0, 1, k)); alpha = 1.2 - 0.15 * k; fish = hasFish && k > 0.55 ? 1 : 0; }   // reeling in
  else if (t >= 21 && t < 24) { dist = 0; alpha = 1.0 + 0.08 * Math.sin(tt * 1.3); fish = hasFish; hold = hasFish ? smooth(21, 21.6, t) * (1 - smooth(23.4, 24, t)) : 0; }   // the catch (if there is one) is held up, then let go
  else if (t >= 24) { dist = 0; alpha = 0.95; }
  F.alpha = alpha; F.dist = dist; F.dip = dip; F.rip = rip; F.fish = fish; F.cyc = n; F.reel = reel; F.hold = hold; F.cast = t >= 7.9 && t < 8.6 ? 1 : 0;
  const sit = !!ag.sitF; P.sit = sit; P.align = 0; P.legSpread = sit ? 0.08 : 0.12; P.pitch = 0.05 + lean + 0.04 * hold; P.twist = 0.1;
  const h = A.hands, g = FISH.HOLD, gy = sit ? g[1] - 0.04 : g[1];
  h[0] = g[0]; h[1] = gy; h[2] = g[2];                                                                    // the rod hand
  if (reel) { const a = tt * 9; h[3] = 0.22 + 0.03 * Math.cos(a); h[4] = gy - 0.09 + 0.03 * Math.sin(a); h[5] = g[2] + 0.02; } else if (hold > 0.1) { h[3] = 0.2; h[4] = gy + 0.18 * hold; h[5] = g[2] + 0.12; } else { h[3] = NaN; h[4] = NaN; h[5] = NaN; P.arms[1] = -0.35; P.armOut = 0.1; }
  P.hands = h;
  if (sit) P.y = ag.y + 0.23 * (ag.scale || 1) - 0.06;
  return P;
}
