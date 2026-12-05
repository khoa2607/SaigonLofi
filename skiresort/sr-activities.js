// Ski Resort M3.12: which outdoor activity a place supports right now. DOM-free (the tests load it in Node), no randomness.
//
// Two inputs decide it: the SEASON (what is on offer at all: the matrix below) and the SNOW LINE of the world (sr-terrain.js snowLineFor: the terrain
// is snow-covered above it and bare below it). The trail's own snow overrides the season for skiing and biking: in spring the upper mountain is skied
// while the melted lower mountain is biked, at the same time.
//
// A circuit (a named descent: the lifts that lead to it and the run segments it follows, see CIRC in sr-npc.js) is
//   'ski'  - a snow-covered run: skiers and snowboarders (spring and winter only),
//   'bike' - a snow-free run: mountain bikers (spring, summer and fall; never in winter),
//   null   - mixed or closed ground: nobody (a run that is half snow and half mud serves neither).
// Stable transitions: a state is entered at one threshold and left at a looser one (hysteresis), and a state is held for at least HOLD seconds, so a snow
// line that wobbles around a threshold (snow falling, melting) never makes a run flicker between skiing and biking. A season change takes effect at once.

export const SEASONS = ['spring', 'summer', 'fall', 'winter'];
// the seasonal activity matrix. Skiing and boarding are possible wherever there is snow (the upper snowfields keep theirs in summer and fall), biking wherever there is none: the snow line
// of the world decides which, circuit by circuit (createTrailSnow). The lake activities depend on the season only.
export const MATRIX = {
  spring: { ski: true, board: true, bike: true, sup: true, kayak: true, fish: true, hike: true },
  summer: { ski: true, board: true, bike: true, sup: true, kayak: true, fish: true, hike: true },
  fall: { ski: true, board: true, bike: true, sup: false, kayak: false, fish: true, hike: true },
  winter: { ski: true, board: true, bike: false, sup: false, kayak: false, fish: false, hike: true } };
export const seasonAllows = (season, act) => !!(MATRIX[season] && MATRIX[season][act]);

export const TH = {
  SKI_ENTER: 6,        // m: the lowest point of a ski circuit must lie this far above the snow line to open it ...
  SKI_LEAVE: 0,        // ... and it stays open until that point reaches the snow line itself
  BIKE_ENTER: 0.45,    // a circuit is bikeable when at most this share of its length is snow-covered ...
  BIKE_LEAVE: 0.55,    // ... and stays bikeable until more than this share is
  HOLD: 20 };          // s: a state is held at least this long (after a season change it is decided at once)

// share of a run's length (samples of the height along it) that lies above the snow line
export function snowCover(heights, snowLine) { let c = 0; for (let i = 0; i < heights.length; i++) if (heights[i] > snowLine) c++; return heights.length ? c / heights.length : 0; }

// circuits: [{ name, alt, heights: number[] }]. alt: the lowest altitude that must be snowy for the circuit to be skied outside winter.
export function createTrailSnow(circuits) {
  const S = { t: 0, season: null, snowLine: NaN, st: {}, list: circuits };
  for (const C of circuits) S.st[C.name] = { mode: null, since: -1e9, cover: 0, low: C.alt };
  // c: { season, snowLine }, dt: seconds since the last call
  S.update = (c, dt) => {
    S.t += dt; const fresh = c.season !== S.season; S.season = c.season; S.snowLine = c.snowLine;
    for (const C of circuits) { const s = S.st[C.name]; s.cover = snowCover(C.heights, c.snowLine);
      const skiOK = seasonAllows(c.season, 'ski'), bikeOK = seasonAllows(c.season, 'bike'); let want = s.mode;
      if (c.season === 'winter') want = C.bikeOnly ? null : 'ski';                                   // the winter resort is unchanged: every run is a ski run
      else {
        const wasSki = s.mode === 'ski', wasBike = s.mode === 'bike';
        const ski = skiOK && !C.bikeOnly && (wasSki ? C.alt > c.snowLine + TH.SKI_LEAVE : C.alt > c.snowLine + TH.SKI_ENTER);
        const bike = bikeOK && (wasBike ? s.cover <= TH.BIKE_LEAVE : s.cover <= TH.BIKE_ENTER);
        want = ski ? 'ski' : bike ? 'bike' : null; }
      if (want !== s.mode && (fresh || S.t - s.since >= TH.HOLD)) { s.mode = want; s.since = S.t; } }
    return S; };
  S.mode = name => (S.st[name] ? S.st[name].mode : null);
  S.names = mode => circuits.filter(C => S.st[C.name].mode === mode).map(C => C.name);
  // a lift serves skiers when a ski circuit uses it, bikers when a bike circuit does (a gondola shared by both serves both)
  S.liftModes = id => { const o = { ski: false, bike: false }; for (const C of circuits) { const m = S.st[C.name].mode; if (m && C.lifts.includes(id)) o[m] = true; } return o; };
  return S;
}

// ---- the lake: shoreline of a lake that is roughly star-shaped around its centre (polar samples), fishing spots and paddling lanes
// Hs(x, z): terrain height, waterY: the water level. Returns { cx, cz, shoreR(a), shorePt(a, off), spots[], lanes }.
export function buildLakeSites(Hs, waterY, centre, blocked) {
  const NA = 72, R = new Float32Array(NA);
  for (let i = 0; i < NA; i++) { const a = i / NA * Math.PI * 2; let r = 4; while (r < 90 && Hs(centre.x + Math.cos(a) * r, centre.z + Math.sin(a) * r) < waterY) r += 0.5; R[i] = r; }
  const L = { cx: centre.x, cz: centre.z, R, NA, waterY };
  L.shoreR = a => { let u = (((a / (Math.PI * 2)) % 1) + 1) % 1 * NA; const i = Math.floor(u), f = u - i; return R[i % NA] * (1 - f) + R[(i + 1) % NA] * f; };
  L.pt = (a, k, out) => { const r = L.shoreR(a) * k; out.x = L.cx + Math.cos(a) * r; out.z = L.cz + Math.sin(a) * r; return out; };
  // fishing spots: flat, free ground just above the waterline; one every ~45 degrees, never closer than 7 m to another
  L.spots = [];
  for (let k = 0; k < 8; k++) { let best = null;
    for (let j = 0; j < 9; j++) { const a = k * Math.PI / 4 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.05, r = L.shoreR(a) + 1.1; const x = L.cx + Math.cos(a) * r, z = L.cz + Math.sin(a) * r, h = Hs(x, z); if (h < waterY + 0.15 || h > waterY + 1.6) continue; if (blocked && blocked(x, z)) continue;
      // the bobber lands 5-8 m out on open water
      const fx = -Math.cos(a), fz = -Math.sin(a); let d = 7; while (d > 3 && Hs(x + fx * d, z + fz * d) > waterY - 0.2) d -= 0.5; if (d <= 3) continue; best = { x, z, a, face: Math.atan2(fx, fz), cast: d, y: h, user: null, id: L.spots.length }; break; }
    if (best && L.spots.every(s => Math.hypot(s.x - best.x, s.z - best.z) > 7)) L.spots.push(best); }
  return L;
}
