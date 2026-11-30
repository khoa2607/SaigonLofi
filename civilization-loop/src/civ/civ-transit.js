// The traffic of an advanced Avian city (A8). READ-ONLY with respect to the simulation: everything here is derived from the civilization record (which advances are known, which stations,
// pads and yards stand, how many live there, how much light is stored) and animated by the clock. Nothing is spawned into the simulation and nothing here changes it.
// Avian, not Human: the vehicles are flyers. *Sky-trains* are strings of beaked carriages that glide along elevated guideways strung between tower stations, easing in and out of stops;
// *wing-pods* carry passengers between districts on high arcs; *cargo gliders* (broad amber wings with a slung pod) shuttle between yards, larders and arrays; *shuttles* (small crested
// craft with a plasma glow) ply between the spaceport and the skyports. Holographic glyph boards (Avian runes) flicker on skyports and towers; tower windows change at night.
// Determinism: routes, speeds and schedules come from the world seed and structure ids (keyed visual stream); positions are a pure function of the clock.
import { STRUCT_BASE, LEVEL_STEP } from './civ-art.js';
import { keyed, STREAM } from '../evo/rng.js';

const ALT = { arcology: 104, skyport: 34, launchpad: 30, spaceyard: 44, 'aurora-ring': 74, canopy: 62, spire: 96, exchange: 42, plaza: 30, larder: 22, array: 44, orchard: 26 };
const STATION = new Set(['arcology', 'skyport', 'aurora-ring', 'canopy', 'spire', 'exchange', 'plaza']), FREIGHT = new Set(['spaceyard', 'larder', 'array', 'orchard', 'skyport']);
const LIGHT = [[110, 255, 236], [190, 150, 255], [255, 196, 96], [120, 200, 255], [110, 255, 170]];   // cyan, violet, amber, blue, emerald
const sstep = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

export function createTransit(S, ctx) {
  const { vg, wpos, SX, SY } = ctx; let netAt = -1, net = null; const counts = { trains: 0, carriages: 0, pods: 0, cargo: 0, shuttles: 0, signs: 0, lines: 0 };
  const r01 = (a, b, c) => keyed(S.seed, STREAM.visual, 900 + a, b, c);
  const node = s => ({ id: s.id, x: s.x, y: s.y, z: (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP + (ALT[s.kind] || 30), kind: s.kind });
  function build() {
    const c = S.civ, has = k => c.adv[k] && c.adv[k].done, done = c.structures.filter(s => s.done && !s.ruined), out = { lines: [], pods: [], cargo: [], shuttles: [], signs: [], stations: [], freight: [] };
    if (!has('gridcraft')) return out;
    let st = done.filter(s => STATION.has(s.kind)).sort((a, b) => a.id - b.id).map(node); const step = Math.ceil(st.length / 18); st = st.filter((n, i) => i % step === 0); out.stations = st;
    if (st.length >= 3) {
      const cx = st.reduce((a, n) => a + n.x, 0) / st.length, cy = st.reduce((a, n) => a + n.y, 0) / st.length;
      if (has('skyways') && st.length >= 4) { const ring = st.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)); out.lines.push({ nodes: ring, loop: true, light: 0, trains: Math.min(3, 1 + Math.floor(ring.length / 6)), speed: 44, cars: 5 }); }
      const cross = st.filter((n, i) => i % 2 === 1).sort((a, b) => (a.x - a.y) - (b.x - b.y)); if (has('skyways') && cross.length >= 3) out.lines.push({ nodes: [...cross, ...cross.slice(1, -1).reverse()], loop: true, light: 1, trains: 1, speed: 36, cars: 4 });
      const nP = Math.min(28, Math.round((c.pop.adult + c.pop.juv) / 26)); for (let i = 0; i < nP; i++) out.pods.push({ i, dur: 8 + 9 * r01(1, i, 1), alt: 26 + 60 * r01(1, i, 2), ph: r01(1, i, 3) * 60, light: [0, 1, 3, 4][Math.floor(r01(1, i, 4) * 4)] });
    }
    out.freight = done.filter(s => FREIGHT.has(s.kind)).map(node); const nC = out.freight.length >= 2 ? Math.min(9, Math.floor(out.freight.length / 3)) : 0; for (let i = 0; i < nC; i++) out.cargo.push({ i, dur: 16 + 12 * r01(2, i, 1), alt: 16 + 20 * r01(2, i, 2), ph: r01(2, i, 3) * 80 });
    const pads = done.filter(s => s.kind === 'launchpad').map(node), ports = done.filter(s => s.kind === 'skyport' || s.kind === 'spaceyard').map(node);
    if (pads.length && ports.length) for (let i = 0; i < pads.length * 2 + 1; i++) out.shuttles.push({ pad: pads[i % pads.length], port: ports[i % ports.length], dur: 14 + 8 * r01(3, i, 1), ph: r01(3, i, 2) * 40 });
    out.signs = done.filter(s => s.kind === 'skyport' || s.kind === 'spaceyard' || (s.kind === 'arcology' && s.id % 3 === 0)).slice(0, 14).map(s => ({ s, base: (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP }));
    out.towers = done.filter(s => s.kind === 'arcology').map(s => ({ s, base: (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP }));
    return out;
  }
  const P = (n, dz = 0) => { const [wx, wy] = wpos(n.x, n.y, n.z + dz); return [SX(wx), SY(wy)]; };
  const bez = (a, b, m, t) => [(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * m[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * m[1] + t * t * b[1]];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

  // a polyline route in screen space, with lengths, so that a train can be placed by distance along it
  function route(nodes, loop) { const pts = nodes.map(n => P(n)); if (loop) pts.push(pts[0]); const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, len: cum[cum.length - 1] }; }
  const at = (R, d) => { d = ((d % R.len) + R.len) % R.len; let i = 1; while (i < R.cum.length - 1 && R.cum[i] < d) i++; const a = R.pts[i - 1], b = R.pts[i], f = (d - R.cum[i - 1]) / Math.max(1e-6, R.cum[i] - R.cum[i - 1]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[0] - a[0]]; };
  // a train's distance along its route at time t: it eases out of each station, cruises, eases into the next and dwells there
  function trainDist(R, speed, t) { const dwell = 2.4, seg = []; let T = 0; for (let i = 1; i < R.pts.length; i++) { const L = R.cum[i] - R.cum[i - 1], tt = L / speed * 1.35 + dwell; seg.push([T, tt, L]); T += tt; } t = ((t % T) + T) % T; for (let i = 0; i < seg.length; i++) { const [s0, tt, L] = seg[i]; if (t < s0 + tt) { const u = t - s0; return R.cum[i] + (u < dwell ? 0 : L * sstep((u - dwell) / (tt - dwell))); } } return 0; }

  const box = (x, y, dx, dy, w, h, col) => { vg.fillStyle = col; vg.fillRect(x + dx * 2, y + dy * 2, w * 2, h * 2); };   // vehicles are drawn with 2x2 pixels: at the 1x camera a vehicle must read beside 236 px towers
  function draw(night, now) {
    if (netAt !== S.t) { net = build(); netAt = S.t; }
    for (const k in counts) counts[k] = 0; if (!net.stations.length && !net.shuttles.length && !net.cargo.length) return;
    const lumen = S.civ.stock.lumen || 0, en = Math.max(0.25, Math.min(1, lumen / 220)), k = 0.35 + 0.65 * Math.min(1, night / 0.6), W = vg.canvas.width, H = vg.canvas.height, onScreen = (x, y) => x > -40 && x < W + 40 && y > -60 && y < H + 60;
    // ---- guideways: the elevated lines are drawn as thin rails with running lights, so the trains read as a system
    const routes = net.lines.map(l => route(l.nodes, l.loop)); counts.lines = routes.length;
    vg.lineWidth = 1;
    for (const [li, R] of routes.entries()) { const L = LIGHT[net.lines[li].light]; vg.strokeStyle = rgba(L, 0.28 - 0.08 * night); vg.beginPath(); vg.moveTo(R.pts[0][0], R.pts[0][1] + 2); for (const p of R.pts) vg.lineTo(p[0], p[1] + 2); vg.stroke();
      vg.globalCompositeOperation = 'lighter'; vg.strokeStyle = rgba(L, (0.10 + 0.32 * night) * en); vg.beginPath(); vg.moveTo(R.pts[0][0], R.pts[0][1] + 1); for (const p of R.pts) vg.lineTo(p[0], p[1] + 1); vg.stroke();
      const n = Math.floor(R.len / 26); vg.fillStyle = rgba(L, (0.25 + 0.6 * night) * en); for (let i = 0; i < n; i++) { const q = at(R, i * 26 + (now * 30) % 26); vg.fillRect(Math.round(q[0]), Math.round(q[1]) + 1, 1, 1); } vg.globalCompositeOperation = 'source-over';
      for (const p of R.pts) { vg.fillStyle = rgba([20, 40, 48], 0.8); vg.fillRect(Math.round(p[0]) - 4, Math.round(p[1]) + 2, 9, 2); vg.fillStyle = rgba(L, 0.5 + 0.5 * k); vg.fillRect(Math.round(p[0]) - 4, Math.round(p[1]) + 2, 9, 1); }   // station platforms
    }
    // ---- sky-trains: beaked lead car, carriages with window strips, head lamp and tail light, a light trail at night
    for (const [li, R] of routes.entries()) { const line = net.lines[li], L = LIGHT[line.light];
      for (let tr = 0; tr < line.trains; tr++) { const T0 = now + tr * 37.3 + li * 11.1, d = trainDist(R, line.speed, T0); counts.trains++;
        const head = at(R, d), dir = head[2] >= 0 ? 1 : -1;
        if (night > 0.1) { vg.globalCompositeOperation = 'lighter'; for (let j = 1; j <= 10; j++) { const q = at(R, d - (line.cars * 13) - j * 5); vg.fillStyle = rgba(L, 0.32 * night * (1 - j / 11)); vg.fillRect(Math.round(q[0]) - 1, Math.round(q[1]) - 5, 3, 2); } vg.globalCompositeOperation = 'source-over'; }
        for (let c = line.cars - 1; c >= 0; c--) { const q = at(R, d - c * 13), x = Math.round(q[0]), y = Math.round(q[1]) - 5; if (!onScreen(x, y)) continue; counts.carriages++;
          box(x, y, -3, -1, 7, 3, '#2a1d1a'); box(x, y, -3, 0, 6, 1, c === 0 ? '#e8f4ee' : '#cfe8e2'); box(x, y, -2, -1, 4, 1, night > 0.2 ? rgba([255, 226, 150], 0.65 + 0.35 * k) : '#3aa8a8'); box(x, y, -3, 1, 6, 0.5, rgba(L, 0.9));
          if (c === 0) { box(x, y, dir > 0 ? 3 : -4, -1, 1, 1, '#f0b030'); box(x, y, dir > 0 ? 4 : -5, 0, 1, 0.5, '#f0b030'); vg.globalCompositeOperation = 'lighter'; vg.fillStyle = rgba(L, 0.12 + 0.3 * night); vg.beginPath(); vg.arc(x + dir * 12, y, 5 + 3 * night, 0, 6.3); vg.fill(); vg.fillStyle = rgba([255, 255, 230], 0.6 + 0.4 * k); vg.fillRect(x + dir * 10, y - 1, 2, 2); vg.globalCompositeOperation = 'source-over'; }
          if (c === line.cars - 1) box(x, y, dir > 0 ? -4 : 3, -1, 1, 1, rgba([255, 90, 120], 0.6 + 0.4 * k)); } } }
    // ---- wing-pods: high arcs between stations, a pause at each, banking into the turn, nav lights and a trail
    const st = net.stations; if (st.length >= 2) for (const p of net.pods) { const t = (now + p.ph) / p.dur, n = Math.floor(t), u = t - n, a = st[Math.floor(r01(4, p.i, n) * st.length)], b = st[Math.floor(r01(4, p.i, n + 1) * st.length)]; if (a === b) continue; counts.pods++;
      const A = P(a), B = P(b), M = [(A[0] + B[0]) / 2, Math.min(A[1], B[1]) - p.alt], f = sstep(Math.min(1, Math.max(0, (u - 0.12) / 0.88))), q = bez(A, B, M, f), q2 = bez(A, B, M, Math.min(1, f + 0.02)), dir = q2[0] >= q[0] ? 1 : -1, bank = q2[1] < q[1] ? -1 : 0, x = Math.round(q[0]), y = Math.round(q[1]); if (!onScreen(x, y)) continue; const L = LIGHT[p.light];
      if (night > 0.1 && f > 0 && f < 1) { vg.globalCompositeOperation = 'lighter'; for (let j = 1; j <= 9; j++) { const r = bez(A, B, M, Math.max(0, f - j * 0.016)); vg.fillStyle = rgba(L, 0.4 * night * (1 - j / 10)); vg.fillRect(Math.round(r[0]) - 1, Math.round(r[1]), 2, 1); } vg.globalCompositeOperation = 'source-over'; }
      box(x, y, -2, -1, 4, 2, '#2a1d1a'); box(x, y, -1, 0, 3, 0.5, '#e8f4ee'); box(x, y, dir > 0 ? -3 : 1, -1 + bank * 0.5, 2, 0.5, rgba(L, 1)); box(x, y, dir > 0 ? 0 : -2, -1.5 - bank * 0.5, 2, 0.5, rgba(L, 1)); box(x, y, dir > 0 ? 2 : -3, 0, 1, 0.5, '#f0b030');   // body, swept wings in the pod's light colour, a beak
      vg.globalCompositeOperation = 'lighter'; vg.fillStyle = rgba(L, 0.1 + 0.25 * night); vg.beginPath(); vg.arc(x, y, 5 + 2 * night, 0, 6.3); vg.fill(); vg.fillStyle = rgba([255, 255, 255], 0.5 + 0.5 * k); vg.fillRect(x + dir * 6, y, 2, 1); vg.globalCompositeOperation = 'source-over'; }
    // ---- cargo gliders: slow, low, broad amber wings with a slung pod; they rest at the yards and larders
    const fr = net.freight; if (fr.length >= 2) for (const c of net.cargo) { const t = (now + c.ph) / c.dur, n = Math.floor(t), u = t - n, a = fr[Math.floor(r01(5, c.i, n) * fr.length)], b = fr[Math.floor(r01(5, c.i, n + 1) * fr.length)]; if (a === b) continue; counts.cargo++;
      const A = P(a), B = P(b), M = [(A[0] + B[0]) / 2, Math.min(A[1], B[1]) - c.alt], f = sstep(Math.min(1, Math.max(0, (u - 0.2) / 0.8))), q = bez(A, B, M, f), x = Math.round(q[0]), y = Math.round(q[1]); if (!onScreen(x, y)) continue;
      box(x, y, -5, -1, 11, 1.5, '#2a1d1a'); box(x, y, -4, -1, 9, 1, '#e8a040'); box(x, y, -1, 0.5, 3, 2, '#6a4a30'); box(x, y, 0, 1, 1, 1, '#ffd27a'); vg.globalCompositeOperation = 'lighter'; vg.fillStyle = rgba([255, 196, 96], 0.6 + 0.4 * k); vg.fillRect(x - 10, y - 2, 2, 2); vg.fillRect(x + 9, y - 2, 2, 2); vg.fillStyle = rgba([255, 170, 70], 0.08 + 0.2 * night); vg.beginPath(); vg.arc(x, y, 7, 0, 6.3); vg.fill(); vg.globalCompositeOperation = 'source-over'; }
    // ---- shuttles: from the spaceport up and over to a skyport and back, with a violet plasma glow
    for (const s of net.shuttles) { const t = (now + s.ph) / s.dur, n = Math.floor(t), u = t - n, go = n % 2 === 0, A = P(go ? s.pad : s.port), B = P(go ? s.port : s.pad), M = [(A[0] + B[0]) / 2, Math.min(A[1], B[1]) - 120], f = sstep(Math.min(1, Math.max(0, (u - 0.25) / 0.75))); if (f <= 0 || f >= 1) continue; counts.shuttles++;
      const q = bez(A, B, M, f), x = Math.round(q[0]), y = Math.round(q[1]); if (!onScreen(x, y)) continue;
      vg.globalCompositeOperation = 'lighter'; for (let j = 1; j <= 7; j++) { const r = bez(A, B, M, Math.max(0, f - j * 0.014)); vg.fillStyle = rgba([180, 140, 255], (0.4 + 0.35 * night) * (1 - j / 8)); vg.fillRect(Math.round(r[0]) - 1, Math.round(r[1]) + 4, 3, 2); } vg.fillStyle = rgba([200, 170, 255], 0.3 + 0.35 * night); vg.beginPath(); vg.arc(x, y + 7, 5, 0, 6.3); vg.fill(); vg.globalCompositeOperation = 'source-over';
      box(x, y, -1, -3, 3, 6, '#2a1d1a'); box(x, y, 0, -2, 1, 4, '#e8e0c8'); box(x, y, -1, -4, 1, 2, '#ffb84a'); box(x, y, 1, -1, 1, 2, rgba([120, 200, 255], 0.9)); }
    // ---- tower windows at night: some floors switch on and off
    if (night > 0.2 && net.towers) { vg.globalCompositeOperation = 'lighter'; const tick = Math.floor(now / 2.2); for (const { s, base } of net.towers) { const [wx, wy] = wpos(s.x, s.y, base), ox = SX(wx), oy = SY(wy); if (!onScreen(ox, oy - 100)) continue; for (let i = 0; i < 10; i++) { const r = r01(6, s.id * 31 + i, tick); if (r < 0.45) continue; const fy = oy - 14 - Math.floor(r01(6, s.id, i) * 170), fx = ox + Math.round((r01(7, s.id, i) - 0.5) * 30); vg.fillStyle = rgba(LIGHT[(s.id + i) % 3 === 0 ? 2 : (s.id + i) % 3], 0.5 * night); vg.fillRect(fx, fy, 3, 1); } } vg.globalCompositeOperation = 'source-over'; }
    // ---- holographic glyph boards: Avian runes scroll and change colour; bright at night, faint by day
    for (const g of net.signs) { const [wx, wy] = wpos(g.s.x, g.s.y, g.base), ox = SX(wx), oy = SY(wy); const hy = g.s.kind === 'arcology' ? 150 : g.s.kind === 'skyport' ? 52 : 60, x0 = Math.round(ox + 10), y0 = Math.round(oy - hy); if (!onScreen(x0, y0)) continue; counts.signs++;
      const L = LIGHT[(Math.floor(now / 3) + g.s.id) % 5], fl = 0.75 + 0.25 * Math.sin(now * 9 + g.s.id), a = (0.18 + 0.72 * Math.min(1, night / 0.5)) * fl * en, sc = Math.floor(now * 5 + g.s.id);
      vg.fillStyle = rgba([10, 24, 30], 0.35 * a + 0.1); vg.fillRect(x0 - 2, y0 - 2, 26, 14); vg.globalCompositeOperation = 'lighter'; vg.fillStyle = rgba(L, a);
      for (let cx = 0; cx < 11; cx++) { const col = cx + sc; for (let ry = 0; ry < 5; ry++) if (r01(8, g.s.id * 7 + Math.floor(col / 4), (col % 4) * 5 + ry) < (col % 4 === 3 ? 0 : 0.5)) vg.fillRect(x0 + cx * 2, y0 + ry * 2, 2, 2); }
      vg.strokeStyle = rgba(L, a * 0.7); vg.strokeRect(x0 - 2.5, y0 - 2.5, 27, 15); vg.globalCompositeOperation = 'source-over'; }
  }
  return { draw, stats: () => ({ ...counts }) };
}
