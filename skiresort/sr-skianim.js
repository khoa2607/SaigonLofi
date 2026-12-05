// Ski Resort: skiing animation (Milestone 3.2). Turns the signals the NPC simulation already produces while a skier follows its run into a pose for the
// plush rig. DOM-free, allocation-free per frame (all state is plain numbers on A.sk, preallocated by newAnim), render-only: it reads the agent and never
// changes it, and it adds no movement of its own.
//
// Signals (all derived from what the simulation exposes, none invented):
//   * heading rate  w = d(ag.yaw)/dt   -> turn direction and sharpness. Positive = turning left (yaw rotates the +z face towards the character's left, +x).
//     Low-passed (0.28 s), then normalised by 0.65 rad/s and smoothed again -> t in [-1, 1]; ds = its rate of change (a turn is about to start / end).
//   * speed         ag.vel          -> stance depth, forward inclination, pole position (slow glide .. tuck).
//   * acceleration  d(ag.vel)/dt    -> stopping (braking at the end of a run): snowplough wedge, upright stance.
//   * ground normal the M3.1 filtered terrain normal (A.nx..) -> slope steepness and the forward slope along the heading.
// Pose (see computePose): lean, ski edge, torso twist (counter-rotation), hip height (extension between turns, flexion in the turn), stagger of the
// skis (the inside ski a little ahead), ski spacing, alternating pole plants at the turn transitions, hands on the grips.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angle = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };

export const SKI = {
  W_TAU: 0.28,       // s: low-pass of the heading rate
  W_NORM: 0.65,      // rad/s of heading rate = a full turn
  T_RATE: 9,         // 1/s: smoothing of the normalised turn
  LEAN: 0.30,        // rad of body lean into a full turn at speed
  EDGE: 0.45,        // rad of ski edge angle in a full turn at speed
  TWIST: 0.28,       // rad of torso counter-rotation in a full turn
  HIP: 0.382,        // standing-on-skis hip height (model units) before flexion
  STAGGER: 0.03,     // inside ski ahead by this much in a full turn
  WEDGE_STOP: 0.30, WEDGE_GLIDE: 0.10,
};
export function newSki() { return { dt: 0.016, init: false, yaw: 0, pv: 0, w: 0, t: 0, ds: 0, acc: 0, sp: 0, stop: 0, pl0: 0, pl1: 0 }; }

// fill P (the pose parameters of A.P) for a skier. A: ag.anim (A.sk.dt set), ag: the agent.
export function skiPose(A, P, ag) {
  const S = A.sk, dt = clamp(S.dt, 1e-3, 0.1);                                    // S.dt: seconds since the last call (set by the caller; no argument, so no boxed number)
  const vel = ag.vel || 0;
  if (!S.init) { S.init = true; S.yaw = ag.yaw; S.pv = vel; S.sp = clamp((vel - 2) / 10, 0, 1); }
  const yr = clamp(angle(ag.yaw - S.yaw) / dt, -4, 4), ac = (vel - S.pv) / dt; S.yaw = ag.yaw; S.pv = vel;
  S.w += (yr - S.w) * (1 - Math.exp(-dt / SKI.W_TAU));
  const pt = S.t; S.t += (clamp(S.w / SKI.W_NORM, -1, 1) - S.t) * (1 - Math.exp(-dt * SKI.T_RATE));
  S.ds += ((S.t - pt) / dt - S.ds) * (1 - Math.exp(-dt * 6));
  S.acc += (clamp(ac, -6, 6) - S.acc) * (1 - Math.exp(-dt * 2.5));
  S.sp += (clamp((vel - 2) / 10, 0, 1) - S.sp) * (1 - Math.exp(-dt * 3));
  S.stop += (clamp((-S.acc - 0.3) / 0.7, 0, 1) * (1 - smooth(6, 10, vel)) - S.stop) * (1 - Math.exp(-dt * 4));
  const t = S.t, at = Math.abs(t), spd = S.sp, glide = 1 - smooth(2.5, 4.5, vel), stop = S.stop;
  // steepness of the ground along the heading (the filtered ground normal, already in P)
  const fwd = -(P.nx * Math.sin(ag.yaw) + P.nz * Math.cos(ag.yaw)) / (P.ny || 1), steep = clamp(fwd / 0.5, 0, 1);
  const act = 0.55 + 0.45 * spd;                                              // turns are broader and shallower when slow
  P.align = 0.7 + 0.3 * smooth(0.92, 0.75, P.ny || 1);                  // the body leans with the slope, completely on steep ground (both skis at the same height above the slope)
  P.hip = Math.max(0.3, SKI.HIP - 0.065 * spd - 0.03 * at - 0.025 * steep - 0.02 * stop + 0.02 * (1 - at) * (0.4 + 0.6 * spd));
  P.pitch = 0.06 + 0.2 * spd + 0.05 * steep - 0.05 * stop;
  P.lean = -SKI.LEAN * t * act;
  P.edge = -SKI.EDGE * t * act * (1 - stop);
  P.twist = -SKI.TWIST * t;
  P.wedge = SKI.WEDGE_GLIDE * glide * (1 - at) + SKI.WEDGE_STOP * stop;
  P.legSpread = 0.03 + 0.07 * at + 0.05 * glide + 0.04 * stop;
  P.skiYaw = 0; P.gear = 'ski'; P.poles = true; P.crouch = 0;
  // skis: the inside ski (left for a left turn) a little ahead of the outside ski
  const F = A.feet, inS = SKI.STAGGER * at; F[0] = t > 0 ? -0.66 * inS : inS; F[2] = t > 0 ? inS : -0.66 * inS; F[1] = F[3] = 0; P.feet = F;
  // poles: the pole on the inside of the turn about to start is planted at the transition; otherwise carried (lifted) with the hand beside the hip
  const k = 1 - Math.exp(-dt * 12), near = clamp(1.3 - at / 0.55, 0, 1) * (1 - 0.5 * glide), dn = S.ds / (0.12 * Math.max(vel, 2) + 0.15);   // dn: how fast the turn is changing, relative to the turn rhythm of this speed
  S.pl1 += (near * smooth(0.05, 0.35, dn) - S.pl1) * k; S.pl0 += (near * smooth(0.05, 0.35, -dn) - S.pl0) * k;
  const base = -0.3 + 0.25 * spd;
  P.arms[0] = base - 0.4 * S.pl0 - 0.2 * stop; P.arms[1] = base - 0.4 * S.pl1 - 0.2 * stop; P.armOut = 0.14 + 0.1 * Math.max(S.pl0, S.pl1);
  if (!P.poleLift) P.poleLift = A.pl;
  A.pl[0] = 0.85 * (1 - smooth(0.25, 0.85, S.pl0)) * (1 - 0.3 * stop); A.pl[1] = 0.85 * (1 - smooth(0.25, 0.85, S.pl1)) * (1 - 0.3 * stop);   // a pole touches the snow once its plant is 85 % in
  return P;
}
