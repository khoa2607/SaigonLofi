// Drawing of a civilization inside the evolutionary world's isometric renderer (C1b). READ-ONLY: it draws the civilization record and the visible people; nothing here changes
// the simulation. The renderer (src/evo/render.js) calls collect() to put structures and people into its depth-ordered tile buckets, draw() for each entry, and drawLinks()
// once for the cables, bridges and flight lanes above everything else.
import { structureSprite, folkSprite, drawLink, dnaFor, STRUCT_BASE, LEVEL_STEP } from './civ-art.js';
import { createCivAgents, updateAgents } from './civ-agents.js';

const HANG = { lattice: 40, aerie: 22, platform: 4, nest: 2, larder: 2, roost: 2, loom: 14 };   // height above the attach point at which cables are fastened
export function createCivLayer(S, ctx) {
  const { vg, wpos, SX, SY, flipped } = ctx, A = createCivAgents(S); let dna = dnaFor(S.civ, S.P), dnaAt = -1, drawnStructs = 0, drawnFolk = 0;
  const attach = s => { const [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP + (HANG[s.kind] || 0)); return [SX(wx), SY(wy)]; };
  return {
    agents: A,
    update(dt, hour) { updateAgents(A, S, Math.min(dt, 0.1), hour); if (dnaAt !== S.t) { dna = dnaFor(S.civ, S.P); dnaAt = S.t; } },
    // structures and people live IN the crowns: they are sorted one tile later so that the foliage in front of them does not hide them (their screen position is unchanged)
    collect(put) { for (const s of S.civ.structures) put({ s }, s.x + 1, s.y + 1); for (const a of A.list) put({ f: a }, a.x + (a.z > 6 ? 1 : 0), a.y + (a.z > 6 ? 1 : 0)); },
    draw(e, now) {
      if (e.s) {
        const s = e.s, ruined = s.ruined, spr = structureSprite(s.kind, dna, s.v, ruined ? 0.5 : s.done ? 1 : Math.max(0.06, s.prog)), [wx, wy] = wpos(s.x, s.y, (STRUCT_BASE[s.kind] || 12) + s.level * LEVEL_STEP);
        if (ruined) vg.globalAlpha = 0.55; else if (s.done && s.cond < 0.4) vg.globalAlpha = 0.85; vg.drawImage(spr.c, SX(wx) - spr.ax, SY(wy) - spr.ay); vg.globalAlpha = 1; drawnStructs++;
      } else {
        const a = e.f, sp = S.P.species, [gx, gy] = wpos(a.x, a.y, 0), [wx, wy] = wpos(a.x, a.y, a.z);
        const pose = a.st === 'fly' ? (a.carry ? 'carry' : 'fly') : a.weaving ? 'weave' : a.task === 'sleep' ? 'sleep' : 'perch';
        const frame = pose === 'fly' || pose === 'carry' ? Math.floor(a.ph * 9) & 3 : Math.floor(a.ph * 0.8) & 1, spr = folkSprite(sp, pose, frame, a.carry, a.v);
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
    stats() { const s = A.stats; return { folk: A.list.length, structuresDrawn: drawnStructs, folkDrawn: drawnFolk, gathered: s.gathered, hauled: s.hauled, woven: s.woven, flights: s.flights }; },
    resetCounters() { drawnStructs = 0; drawnFolk = 0; },
  };
}
