// Drawing of a civilization inside the isometric renderer (C1b, A1). READ-ONLY: it draws the civilization record and the visible people; nothing here changes the simulation. The
// renderer (src/app/avian-render.js) calls collect() to put structures and people into its depth-ordered tile buckets, draw() for each entry, drawLinks() once for the cables, bridges
// and flight lanes, and drawGlows() after the day/night grade so that the settlement's own lights are not darkened by it.
import { structureSprite, structureGlows, folkSprite, drawLink, dnaFor, STRUCT_BASE, LEVEL_STEP, SPRITE_HEIGHT } from './civ-art.js';
import { createCivAgents, updateAgents } from './civ-agents.js';

const HANG = { lattice: 40, aerie: 22, platform: 4, nest: 2, larder: 2, roost: 2, loom: 14 };   // height above the attach point at which cables are fastened
export function createCivLayer(S, ctx) {
  const { vg, wpos, SX, SY, flipped } = ctx, A = createCivAgents(S); let dna = dnaFor(S.civ, S.P), dnaAt = -1, drawnStructs = 0, drawnFolk = 0;
  const attach = s => { const [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP + (HANG[s.kind] || 0)); return [SX(wx), SY(wy)]; };
  const housing = s => !!(S.P.structures[s.kind].provides || {}).units;
  return {
    agents: A,
    update(dt, hour) { updateAgents(A, S, Math.min(dt, 0.1), hour); if (dnaAt !== S.t) { dna = dnaFor(S.civ, S.P); dnaAt = S.t; } },
    // Structures and people live IN the crowns: they are sorted one tile later so that the foliage in front of them does not hide them (their screen position is unchanged).
    // Inside a tile the order is: people perched beside the architecture, the architecture, then people in flight (always in front).
    collect(put) {
      const off = k => (k === 'lattice' || k === 'aerie' ? 1 : 2);   // low structures hang in the crowns: they sort two tiles later so the nearest foliage does not hide the building site; tall ones need one
      for (const a of A.list) if (a.st !== 'fly' && !a.hidden) put({ f: a }, a.x + (a.z > 6 ? 2 : 0), a.y + (a.z > 6 ? 2 : 0));
      for (const s of S.civ.structures) { const o = !s.done && !s.ruined ? 3 : off(s.kind); put({ s }, s.x + o, s.y + o); }   // a building site is drawn last, over its neighbours and the foliage, so that the work in progress can be seen
      for (const a of A.list) if (a.st === 'fly') put({ f: a }, a.x + (a.z > 6 ? 2 : 0), a.y + (a.z > 6 ? 2 : 0));
    },
    draw(e, now) {
      if (e.s) {
        const s = e.s, ruined = s.ruined, full = structureSprite(s.kind, dna, s.v, 1), [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP), sx = SX(wx) - full.ax, sy = SY(wy) - full.ay;
        if (!s.done && !ruined) {   // construction: the finished form shows faintly as the plan, the part built so far is solid, and a small bar above shows the progress
          vg.globalAlpha = 0.17; vg.drawImage(full.c, sx, sy); vg.globalAlpha = 1;
          const part = structureSprite(s.kind, dna, s.v, Math.max(0.06, s.prog)); vg.drawImage(part.c, SX(wx) - part.ax, SY(wy) - part.ay);
          const bw = 14, bx = SX(wx) - bw / 2, by = sy - 4; vg.fillStyle = 'rgba(20,30,34,0.75)'; vg.fillRect(bx - 1, by - 1, bw + 2, 4); vg.fillStyle = '#' + dna.accent.toString(16).padStart(6, '0'); vg.fillRect(bx, by, Math.max(1, Math.round(bw * s.prog)), 2);
        } else {
          const spr = ruined ? structureSprite(s.kind, dna, s.v, 0.5) : full; if (ruined) vg.globalAlpha = 0.55; else if (s.cond < 0.4) vg.globalAlpha = 0.85; vg.drawImage(spr.c, SX(wx) - spr.ax, SY(wy) - spr.ay); vg.globalAlpha = 1;
        }
        drawnStructs++;
      } else {
        const a = e.f, sp = S.P.species, [gx, gy] = wpos(a.x, a.y, 0), [wx, wy] = wpos(a.x, a.y, a.z);
        const pose = a.st === 'fly' ? (a.carry ? 'carry' : 'fly') : a.weaving ? 'weave' : a.task === 'sleep' ? 'sleep' : 'perch';
        const frame = pose === 'fly' || pose === 'carry' ? Math.floor(a.ph * 9) & 3 : pose === 'weave' ? Math.floor(a.ph * 3) & 1 : Math.floor(a.ph * 0.8) & 1, spr = folkSprite(sp, pose, frame, a.carry, a.v);
        if (a.z > 3) { vg.fillStyle = 'rgba(0,0,0,0.16)'; vg.fillRect(SX(gx) - 3, SY(gy) - 1, 6, 2); }
        const flip = a.face < 0; vg.drawImage(flip ? flipped(spr.c) : spr.c, SX(wx) - (flip ? spr.w - spr.ax : spr.ax), SY(wy) - spr.ay); drawnFolk++;
      }
    },
    drawLinks(now) {
      const byId = new Map(S.civ.structures.map(s => [s.id, s]));
      for (const l of S.civ.links) {
        if (l.ruined) continue; const a = byId.get(l.a), b = byId.get(l.b); if (!a || !b) continue; const [ax, ay] = attach(a); let [bx, by] = attach(b);
        if (!l.done) { bx = ax + (bx - ax) * Math.max(0.1, l.prog); by = ay + (by - ay) * Math.max(0.1, l.prog); }
        drawLink(vg, l.kind, ax, ay, bx, by, dna, now, l.cond < 0.4 ? 1.8 : 1);
      }
    },
    // The settlement's own lights, after the night grade: doorways of occupied nests, lanterns on platform posts, the aerie door, the tower huts and decks. Real fixtures, lit only at night.
    drawGlows(night, now) {
      if (night < 0.12) return; const k = Math.min(1, (night - 0.12) / 0.5);
      for (const s of S.civ.structures) {
        if (!s.done || s.ruined || s.cond < 0.3 || !housing(s)) continue; const [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP), ox = SX(wx), oy = SY(wy), fl = 0.88 + 0.12 * Math.sin(now * 3 + s.id * 1.7);
        for (const [dx, dy, r] of structureGlows(s.kind, dna, s.v)) {
          const x = ox + dx, y = oy + dy, a = k * fl;
          vg.fillStyle = `rgba(255,176,72,${(0.10 * a).toFixed(3)})`; vg.beginPath(); vg.arc(x, y, r + 4, 0, 6.3); vg.fill();
          vg.fillStyle = `rgba(255,190,90,${(0.22 * a).toFixed(3)})`; vg.beginPath(); vg.arc(x, y, r + 1.5, 0, 6.3); vg.fill();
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
      const boxes = []; for (const s of S.civ.structures) { if (!s.done || s.ruined) continue; const spr = structureSprite(s.kind, dna, s.v, 1), [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP); boxes.push([SX(wx) - spr.ax, SY(wy) - spr.ay, spr.w, spr.h]); }
      let perched = 0, covering = 0; for (const a of A.list) { if (a.st === 'fly' || a.hidden) continue; perched++; const [wx, wy] = wpos(a.x, a.y, a.z), x = SX(wx), y = SY(wy); if (boxes.some(b => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3])) covering++; }
      return { perched, covering, share: perched ? covering / perched : 0, total: A.list.length };
    },
    stats() { const s = A.stats; return { folk: A.list.length, structuresDrawn: drawnStructs, folkDrawn: drawnFolk, hidden: A.list.filter(a => a.hidden).length, gathered: s.gathered, hauled: s.hauled, woven: s.woven, flights: s.flights }; },
    resetCounters() { drawnStructs = 0; drawnFolk = 0; },
  };
}
