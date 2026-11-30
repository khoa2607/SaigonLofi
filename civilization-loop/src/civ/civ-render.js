// Drawing of a civilization inside the isometric renderer (C1b, A1). READ-ONLY: it draws the civilization record and the visible people; nothing here changes the simulation. The
// renderer (src/app/avian-render.js) calls collect() to put structures and people into its depth-ordered tile buckets, draw() for each entry, drawLinks() once for the cables, bridges
// and flight lanes, and drawGlows() after the day/night grade so that the settlement's own lights are not darkened by it.
import { structureSprite, structureGlows, structureNeon, folkSprite, drawLink, dnaFor, litDna, districtDna, STRUCT_BASE, LEVEL_STEP, SPRITE_HEIGHT } from './civ-art.js';
import { createCivAgents, updateAgents } from './civ-agents.js';
import { createTransit } from './civ-transit.js';
import { makeDiscs } from './civ-glow.js';

const HANG = { lattice: 40, aerie: 22, platform: 4, nest: 2, larder: 2, roost: 2, loom: 14, plaza: 6, exchange: 10, harp: 30, observatory: 38, weavery: 8, membrane: 34, cell: 18, beacon: 52, canopy: 40, spire: 100, arcology: 130, skyport: 14, array: 30, orchard: 14, 'aurora-ring': 70, spaceyard: 20, launchpad: 14, starship: 90 };   // height above the attach point at which cables are fastened
// District identity (A2): each kind of nucleus has its own colour on the ground and on a small pennant above every building, so that the city reads without labels.
const DISTRICT = { core: { col: [120, 226, 204], r: 6.2, rings: 3 }, home: { col: [236, 200, 120], r: 3.4, rings: 1 }, craft: { col: [226, 132, 84], r: 3.6, rings: 2 }, store: { col: [112, 142, 168], r: 3.2, rings: 0 } };
const districtOfHub = (S, s) => (S.civ.hubs.find(h => h.id === (s.hub || 0)) || { district: 'core' }).district;
export function createCivLayer(S, ctx) {
  const { vg, wpos, SX, SY, flipped } = ctx, A = createCivAgents(S), D = makeDiscs(vg), TR = createTransit(S, { ...ctx, disc: D.disc }); let dna = dnaFor(S.civ, S.P), dnaAt = -1, drawnStructs = 0, drawnFolk = 0;
  const attach = s0 => { const s = padFor(s0); const [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP + (HANG[s.kind] || 0)); return [SX(wx), SY(wy)]; };
  const housing = s => !!(S.P.structures[s.kind].provides || {}).units;
  // A3: the luminous material palette is used by the sunweave structures and by everything built after the sunweave advance; older buildings keep the natural palette (history stays visible)
  const A3 = new Set(['membrane', 'cell', 'beacon', 'canopy', 'spire', 'arcology', 'skyport', 'array', 'orchard', 'aurora-ring', 'spaceyard', 'launchpad', 'starship']);
  const metropolis = () => S.civ.plateauLog.some(p => p.id === 'crown-metropolis');   // district colours come with the metropolis; before it the natural palette stands
  const charge = () => { const st = S.P.structures.cell, cap = S.P.resources.lumen.cap + S.civ.structures.filter(t => t.kind === 'cell' && t.done && !t.ruined).length * st.provides.storage.lumen; return Math.max(0, Math.min(1, (S.civ.stock.lumen || 0) / cap)); };
  const cellPals = new Map();
  const paletteOf = s => {
    const sw = S.civ.adv.sunweave, lit = sw && sw.done && s.at >= sw.at;
    if (s.kind === 'cell') { const l = litDna(dna), q = Math.round(charge() * 4) / 4, k = l.id + 'q' + q; let d = cellPals.get(k); if (!d) cellPals.set(k, d = { ...l, id: k, charge: q }); return d; }
    if (A3.has(s.kind)) return litDna(dna);
    const base = lit ? litDna(dna) : dna; return metropolis() ? districtDna(base, s.kind) : base;
  };
  // A sky-ark stands on a launchpad (the first ship on the first pad, and so on); with the city's light above a threshold each one launches now and then (about every 64 seconds, staggered): it climbs on a
  // plasma flame and is gone, the cradle stays empty for a while, then the next ark is lowered into it. All of it is drawn from state: no light, no launch.
  const padFor = s => { if (s.kind !== 'starship') return s; const ships = S.civ.structures.filter(t => t.kind === 'starship' && !t.ruined).sort((a, b) => a.id - b.id), pads = S.civ.structures.filter(t => t.kind === 'launchpad' && t.done && !t.ruined).sort((a, b) => a.id - b.id); return pads.length ? pads[ships.indexOf(s) % pads.length] : s; };
  const shipState = (s, now) => { if (!s.done || s.ruined || energy() < 0.5 || charge() < 0.25) return { dy: 0, alpha: 1, flame: 0, hide: false }; const ph = (now + s.id * 17) % 64;
    if (ph < 9) return { dy: -(ph * ph * 3.2), alpha: ph < 6 ? 1 : Math.max(0, 1 - (ph - 6) / 3), flame: ph < 7.5 ? 1 : 0.4, hide: false, ph };
    if (ph < 20) return { dy: 0, alpha: 0, flame: 0, hide: true, ph };
    if (ph < 27) { const k = (27 - ph) / 7; return { dy: -(k * k * 150), alpha: Math.min(1, (ph - 20) / 2), flame: k > 0.15 ? 0.5 : 0, hide: false, ph }; }
    return { dy: 0, alpha: 1, flame: 0, hide: false, ph }; };
  const energy = () => Math.max(0.2, Math.min(1, (S.civ.stock.lumen || 0) / 60));   // the light the city holds: dim when it runs low
  // lit parts (lenses, sails, glass bands, rims), luminous spans and the optical beams between beacons: added light on top of the grade, dimly by day, fully at night
  function drawNeon(night, now) {
    const civ = S.civ, en = energy(), k = 0.3 + 0.7 * Math.min(1, night / 0.6), k0 = 0.45 + 0.55 * Math.min(1, night / 0.5), nodes = [];
    const TINT = [[60, 255, 235, 120, 255, 240, 225, 255, 250], [150, 110, 255, 185, 150, 255, 238, 225, 255], [255, 150, 50, 255, 176, 72, 255, 232, 170], [255, 205, 80, 255, 222, 110, 255, 244, 190]];   // cyan, violet, amber, gold: halo, glow, core
    const VW = vg.canvas.width, VH = vg.canvas.height;
    const glow = (x, y, r, a, t) => { if (x < -30 || x > VW + 30 || y < -30 || y > VH + 30) return; const c = TINT[t]; if (r >= 6) D.disc(x, y, r + 5, c, 0.10 * a); D.disc(x, y, r + 1.5, [c[3], c[4], c[5]], 0.22 * a); vg.fillStyle = `rgba(${c[6]},${c[7]},${c[8]},${Math.min(1, a).toFixed(3)})`; vg.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); };
    const q = charge();
    vg.globalCompositeOperation = 'lighter';
    for (const s of civ.structures) {
      if (!s.done || s.ruined) continue; const pts = structureNeon(s.kind); if (!pts.length) continue;
      const q0 = padFor(s), sh0 = s.kind === 'starship' ? shipState(s, now) : null; if (sh0 && sh0.hide) continue; const [wx, wy] = wpos(q0.x, q0.y, (STRUCT_BASE[q0.kind] || 12) + q0.level * LEVEL_STEP), ox = SX(wx), oy = SY(wy) + (sh0 ? Math.round(sh0.dy) : 0), a = k * en * (sh0 ? sh0.alpha : 1) * (0.86 + 0.14 * Math.sin(now * 2.2 + s.id * 1.3)) * (s.cond < 0.3 ? 0.5 : 1);
      if (s.kind === 'arcology' || s.kind === 'skyport' || s.kind === 'aurora-ring') { if (ox > -60 && ox < VW + 60 && oy > -60 && oy < VH + 120) { const pc = TINT[s.id % 2 ? 1 : 0], pr = s.kind === 'arcology' ? 26 : 40, pa = (0.05 + 0.13 * night) * en; D.oval(ox, oy, pr, pr * 0.42, pc, pa); D.oval(ox, oy, pr * 0.55, pr * 0.24, [pc[3], pc[4], pc[5]], pa * 0.8); } }   // a pool of coloured light on the ground under the great structures
      if (s.kind === 'arcology') for (let k = 0; k < 2; k++) { const ey = -10 - ((now * 22 + s.id * 37 + k * 95) % 190), ec = TINT[(s.id + k) % 2 ? 1 : 0]; vg.fillStyle = `rgba(${ec[6]},${ec[7]},${ec[8]},${(0.55 * en).toFixed(3)})`; vg.fillRect(Math.round(ox + (k ? 3 : -4)), Math.round(oy + ey), 2, 3); }   // elevators rising and falling in the towers
      for (const [dx, dy, r, t] of pts) {
        let tint = t, aa = a;
        if (t === 4) tint = s.id % 2 ? 1 : 0;   // beacons alternate cyan and violet
        if (t === 5) { tint = q < 0.25 ? 2 : q < 0.75 ? 3 : 0; aa = a * (0.4 + 0.6 * q); }
        if (s.kind === 'cell' && t === 0) aa = a * q;   // the window glows with the stored charge
        if (tint >= 2 && t !== 5) aa = a * Math.max(0, (night - 0.15) / 0.6) / Math.max(0.3, k) * 0.9;   // warm lights only come on at dusk
        if (aa > 0.02) glow(ox + dx, oy + dy, r, aa, tint);
      }
      if (s.kind === 'beacon' || s.kind === 'spire') nodes.push({ x: ox + pts[0][0], y: oy + pts[0][1], id: s.id });
    }
    const seen = new Set(); vg.lineWidth = 1; vg.setLineDash([2, 4]); vg.lineDashOffset = -now * 14;   // optical beams: each beacon answers the nearest other one
    for (const n of nodes) { let best = null, bd = 1e9; for (const m of nodes) if (m !== n) { const d = Math.hypot(m.x - n.x, m.y - n.y); if (d < bd) { bd = d; best = m; } } if (!best) continue; const key = Math.min(n.id, best.id) * 100000 + Math.max(n.id, best.id); if (seen.has(key)) continue; seen.add(key); vg.strokeStyle = `rgba(150,255,242,${(0.16 + 0.34 * night).toFixed(3)})`; vg.beginPath(); vg.moveTo(n.x, n.y); vg.lineTo(best.x, best.y); vg.stroke(); }
    vg.setLineDash([]);
    if (night > 0.12) { const byId = new Map(civ.structures.map(s => [s.id, s])); for (const l of civ.links) { if (l.kind !== 'light-span' || !l.done || l.ruined) continue; const a = byId.get(l.a), b = byId.get(l.b); if (!a || !b) continue; const [ax, ay] = attach(a), [bx, by] = attach(b), len = Math.hypot(bx - ax, by - ay), mm = (ay + by) / 2 + len * 0.07 + 2, n = Math.max(3, Math.round(len / 12)); for (let i = 1; i < n; i++) { const t = i / n, x = (1 - t) * (1 - t) * ax + 2 * t * (1 - t) * (ax + bx) / 2 + t * t * bx, y = (1 - t) * (1 - t) * ay + 2 * t * (1 - t) * mm + t * t * by; vg.fillStyle = `rgba(110,255,236,${(0.07 * night * en).toFixed(3)})`; vg.beginPath(); vg.arc(x, y - 3, 5, 0, 6.3); vg.fill(); } } }
    vg.globalCompositeOperation = 'source-over';
  }
  return {
    agents: A,
    update(dt, hour) { updateAgents(A, S, Math.min(dt, 0.1), hour); if (dnaAt !== S.t) { dna = dnaFor(S.civ, S.P); dnaAt = S.t; } },
    // Structures and people live IN the crowns: they are sorted one tile later so that the foliage in front of them does not hide them (their screen position is unchanged).
    // Inside a tile the order is: people perched beside the architecture, the architecture, then people in flight (always in front).
    collect(put) {
      const off = k => (k === 'lattice' || k === 'aerie' || k === 'harp' || k === 'observatory' || k === 'beacon' || k === 'spire' || k === 'membrane' || k === 'arcology' || k === 'aurora-ring' || k === 'array' || k === 'starship' ? 1 : 2);   // low structures hang in the crowns: they sort two tiles later so the nearest foliage does not hide the building site; tall ones need one
      for (const a of A.list) if (a.st !== 'fly' && !a.hidden) put({ f: a }, a.x + (a.z > 6 ? 2 : 0), a.y + (a.z > 6 ? 2 : 0));
      for (const s of S.civ.structures) { const o = !s.done && !s.ruined ? 3 : off(s.kind), q = padFor(s); put({ s }, q.x + o, q.y + o); }   // a building site is drawn last, over its neighbours and the foliage, so that the work in progress can be seen
      for (const a of A.list) if (a.st === 'fly') put({ f: a }, a.x + (a.z > 6 ? 2 : 0), a.y + (a.z > 6 ? 2 : 0));
    },
    // the zone of each nucleus, a soft wash laid over the crowns: a diamond of its district colour with rings (the core has three, the craft nucleus two, residential one, storage none)
    drawGround(now) {
      for (const h of S.civ.hubs) {
        if (!S.civ.structures.some(t => (t.hub || 0) === h.id && !t.ruined)) continue; const D = DISTRICT[h.district] || DISTRICT.home, c = D.col.join(',');
        const pt = (dx, dy) => { const [wx, wy] = wpos(h.x + dx, h.y + dy, 0); return [SX(wx), SY(wy)]; };
        for (let k = 0; k <= D.rings; k++) { const r = D.r * (1 - k * 0.24); const q = [pt(-r, -r), pt(r, -r), pt(r, r), pt(-r, r)]; vg.beginPath(); vg.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) vg.lineTo(q[i][0], q[i][1]); vg.closePath(); if (k === 0) { vg.fillStyle = `rgba(${c},0.07)`; vg.fill(); } vg.strokeStyle = `rgba(${c},${k === 0 ? 0.8 : 0.55})`; vg.lineWidth = 1; vg.stroke(); }
      }
    },
    // the area (world pixels: x0, y0, x1, y1) an entry covers when draw() paints it, conservatively: used by the renderer to redraw the crowns that stand in front of it (A9)
    rectOf(e, now) {
      if (e.s) {
        const s = e.s, full = structureSprite(s.kind, paletteOf(s), s.v, 1), q = padFor(s), [wx, wy] = wpos(q.x, q.y, (STRUCT_BASE[q.kind] || 12) + q.level * LEVEL_STEP), x0 = wx - full.ax, y0 = wy - full.ay;
        let top = y0 - 6, bot = y0 + full.c.height; if (s.kind === 'starship') { const sh = shipState(s, now); if (sh.dy) top += Math.round(sh.dy); bot += 2; }
        return [x0 - 2, top, x0 + full.c.width + 2, bot];
      }
      const a = e.f, [, gy] = wpos(a.x, a.y, 0), [wx, wy] = wpos(a.x, a.y, a.z); return [wx - 12, wy - 16, wx + 12, Math.max(wy + 4, gy + 2)];
    },
    draw(e, now) {
      if (e.s) {
        const s = e.s, ruined = s.ruined, pal = paletteOf(s), full = structureSprite(s.kind, pal, s.v, 1), q = padFor(s), [wx, wy] = wpos(q.x, q.y, (STRUCT_BASE[q.kind] || 12) + q.level * LEVEL_STEP), sx = SX(wx) - full.ax, sy = SY(wy) - full.ay;
        if (!s.done && !ruined) {   // construction: the finished form shows faintly as the plan, the part built so far is solid, and a small bar above shows the progress
          vg.globalAlpha = 0.17; vg.drawImage(full.c, sx, sy); vg.globalAlpha = 1;
          const part = structureSprite(s.kind, pal, s.v, Math.max(0.06, s.prog)); vg.drawImage(part.c, SX(wx) - part.ax, SY(wy) - part.ay);
          const bw = 14, bx = SX(wx) - bw / 2, by = sy - 4; vg.fillStyle = 'rgba(20,30,34,0.75)'; vg.fillRect(bx - 1, by - 1, bw + 2, 4); vg.fillStyle = '#' + dna.accent.toString(16).padStart(6, '0'); vg.fillRect(bx, by, Math.max(1, Math.round(bw * s.prog)), 2);
        } else {
          const spr = ruined ? structureSprite(s.kind, pal, s.v, 0.5) : full, sh = s.kind === 'starship' && !ruined ? shipState(s, now) : null; if (ruined) vg.globalAlpha = 0.55; else if (s.cond < 0.4) vg.globalAlpha = 0.85;
          if (sh && sh.flame > 0) { const fx = SX(wx), fy = SY(wy) + Math.round(sh.dy), L = Math.min(110, 16 + (-sh.dy) * 0.6) * sh.flame; vg.globalCompositeOperation = 'lighter'; for (let i = 0; i < L; i += 2) { const k = i / Math.max(1, L), w = Math.max(1, Math.round(6 * (1 - k))); vg.fillStyle = `rgba(${Math.round(150 + 100 * (1 - k))},${Math.round(120 + 135 * (1 - k))},255,${(0.55 * (1 - k)).toFixed(3)})`; vg.fillRect(fx - w, fy + i, w * 2, 2); } vg.fillStyle = 'rgba(255,255,255,0.9)'; vg.fillRect(fx - 1, fy - 1, 2, 5); if (sh.ph < 3) { vg.strokeStyle = `rgba(160,255,240,${(0.7 - sh.ph * 0.22).toFixed(3)})`; vg.beginPath(); vg.ellipse(SX(wx), SY(wy), 10 + sh.ph * 26, 4 + sh.ph * 10, 0, 0, 6.3); vg.stroke(); } vg.globalCompositeOperation = 'source-over'; }   // the plasma flame and the shock ring on the pad
          if (!(sh && sh.hide)) { if (sh) vg.globalAlpha = sh.alpha; vg.drawImage(spr.c, SX(wx) - spr.ax, SY(wy) - spr.ay + (sh ? Math.round(sh.dy) : 0)); } vg.globalAlpha = 1;
        }
        drawnStructs++;
      } else {
        const a = e.f, sp = S.P.species, [gx, gy] = wpos(a.x, a.y, 0), [wx, wy] = wpos(a.x, a.y, a.z);
        const pose = a.st === 'fly' ? (a.carry ? 'carry' : 'fly') : a.weaving ? 'weave' : a.task === 'sleep' ? 'sleep' : 'perch';
        const frame = pose === 'fly' || pose === 'carry' ? Math.floor(a.ph * 9) & 3 : pose === 'weave' ? Math.floor(a.ph * 3) & 1 : Math.floor(a.ph * 0.8) & 1, spr = folkSprite(sp, pose, frame, a.carry, a.v);
        if (a.z > 3) { vg.fillStyle = 'rgba(0,0,0,0.16)'; vg.fillRect(SX(gx) - 2, SY(gy) - 1, 4, 1); }
        const flip = a.face < 0; vg.drawImage(flip ? flipped(spr.c) : spr.c, SX(wx) - (flip ? spr.w - spr.ax : spr.ax), SY(wy) - spr.ay); drawnFolk++;
      }
    },
    drawLinks(now) {
      const byId = new Map(S.civ.structures.map(s => [s.id, s]));
      for (const l of S.civ.links) {
        if (l.ruined) continue; const a = byId.get(l.a), b = byId.get(l.b); if (!a || !b) continue; const [ax, ay] = attach(a); let [bx, by] = attach(b);
        if (!l.done) { bx = ax + (bx - ax) * Math.max(0.1, l.prog); by = ay + (by - ay) * Math.max(0.1, l.prog); }
        if ((ax < -40 && bx < -40) || (ax > vg.canvas.width + 40 && bx > vg.canvas.width + 40) || (ay < -60 && by < -60) || (ay > vg.canvas.height + 60 && by > vg.canvas.height + 60)) continue; drawLink(vg, l.kind, ax, ay, bx, by, dna, now, l.cond < 0.4 ? 1.8 : 1);
      }
    },
    // The settlement's own lights, after the night grade: doorways of occupied nests, lanterns on platform posts, the aerie door, the tower huts and decks. Real fixtures, lit only at night.
    drawGlows(night, now) {
      drawNeon(night, now); TR.draw(night, now);   // the city's traffic (A8)
      if (night < 0.12) return; const k = Math.min(1, (night - 0.12) / 0.5);
      for (const s of S.civ.structures) {
        if (!s.done || s.ruined || s.cond < 0.3 || !housing(s)) continue; const [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP), ox = SX(wx), oy = SY(wy), fl = 0.88 + 0.12 * Math.sin(now * 3 + s.id * 1.7);
        for (const [dx, dy, r] of structureGlows(s.kind, dna, s.v)) {
          const x = ox + dx, y = oy + dy, a = k * fl;
          D.disc(x, y, r + 4, [255, 176, 72], 0.10 * a);
          D.disc(x, y, r + 1.5, [255, 190, 90], 0.22 * a);
          vg.fillStyle = `rgba(255,234,170,${(0.95 * a).toFixed(3)})`; vg.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
        }
      }
    },
    // the picture-space box (world pixels, before the camera) of everything built or being built: used to frame the settlement
    bounds() {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
      for (const s of S.civ.structures) { if (s.ruined) continue; const [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP), h = SPRITE_HEIGHT[s.kind] || 24; x0 = Math.min(x0, wx - 24); x1 = Math.max(x1, wx + 24); y0 = Math.min(y0, wy - h); y1 = Math.max(y1, wy + 14); n++; }
      return n ? { x0, y0, x1, y1, n } : null;
    },
    // how much of the architecture the people cover: the share of perched/working individuals standing inside a structure's picture (a readability measure, not simulation)
    overlapStats() {
      const boxes = []; for (const s of S.civ.structures) { if (!s.done || s.ruined) continue; const spr = structureSprite(s.kind, paletteOf(s), s.v, 1), [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP); boxes.push([SX(wx) - spr.ax, SY(wy) - spr.ay, spr.w, spr.h]); }
      let perched = 0, covering = 0; for (const a of A.list) { if (a.st === 'fly' || a.hidden) continue; perched++; const [wx, wy] = wpos(a.x, a.y, a.z), x = SX(wx), y = SY(wy); if (boxes.some(b => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3])) covering++; }
      return { perched, covering, share: perched ? covering / perched : 0, total: A.list.length };
    },
    stats() { const s = A.stats; return { transit: TR.stats(), folk: A.list.length, structuresDrawn: drawnStructs, folkDrawn: drawnFolk, hidden: A.list.filter(a => a.hidden).length, gathered: s.gathered, hauled: s.hauled, woven: s.woven, flights: s.flights }; },
    resetCounters() { drawnStructs = 0; drawnFolk = 0; },
  };
}
