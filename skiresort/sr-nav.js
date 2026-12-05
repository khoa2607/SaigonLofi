// Ski Resort: the walking network. Nodes are sampled along the authored paths and joined where paths meet; points of interest hook into the nearest node.
// route(a, b) returns a list of [x, z] waypoints (A* over a few hundred nodes; called only when a plan is made).
import { LAYOUT } from './sr-terrain.js';
import { Path, clamp } from './sr-util.js';

export function buildNav(T, paths, B, LI) {
  const N = { nodes: [], adj: [], poi: {} }, add = (x, z) => { N.nodes.push([x, z]); N.adj.push([]); return N.nodes.length - 1; }, link = (a, b) => { if (a === b) return; const d = Math.hypot(N.nodes[a][0] - N.nodes[b][0], N.nodes[a][1] - N.nodes[b][1]); if (!N.adj[a].some(e => e[0] === b)) { N.adj[a].push([b, d]); N.adj[b].push([a, d]); } };
  const names = ['main', 'gondolaWalk', 'east', 'west', 'lakeTrail', 'bridge', 'hike', 'viewW', 'forest', 'summitWalk', 'ridgeWalk', 'meadowWalk', 'parkWalk'];
  for (const k of names) { const p = paths[k]; let prev = -1; for (let d = 0; d <= p.len + 0.01; d += 9) { const q = p.at(Math.min(d, p.len)), i = add(q.x, q.z); if (prev >= 0) link(prev, i); prev = i; } const q = p.at(p.len), i = add(q.x, q.z); if (prev >= 0) link(prev, i); }
  for (let i = 0; i < N.nodes.length; i++) for (let j = i + 1; j < N.nodes.length; j++) if (Math.hypot(N.nodes[i][0] - N.nodes[j][0], N.nodes[i][1] - N.nodes[j][1]) < 8.5) link(i, j);
  const nearest = (x, z, ex) => { let b = -1, bd = 1e9; for (let i = 0; i < N.nodes.length; i++) { const d = Math.hypot(N.nodes[i][0] - x, N.nodes[i][1] - z); if (d < bd) { bd = d; b = i; } } return b; };
  const poi = (id, x, z, maxD = 60) => { const n = add(x, z), m = nearest(x, z); if (m >= 0 && n !== m) link(n, m); // also join to a second node when far from the first
    N.poi[id] = { x, z, node: n }; return n; };
  const Lo = LAYOUT; poi('plaza', Lo.plaza.x, Lo.plaza.z); poi('camp', Lo.camp.x, Lo.camp.z); Lo.picnic.forEach((p, i) => poi('picnic' + i, p.x, p.z)); Lo.viewpoints.forEach((v, i) => poi('view' + i, v.x, v.z));
  for (const b of B.list) if (b.door) { const n = poi('b:' + b.name + b.x, b.door.x, b.door.z); b.doorNode = n; }
  // mid station area, chair bottoms and the run ends hang off the nearest nodes too (straight links)
  const g = Lo.gondola; poi('gMid', g.mid[0], g.mid[1]); poi('gBottom', g.bottom[0], g.bottom[1]); poi('gTop', g.top[0], g.top[1]);
  link(N.poi.gMid.node, nearest(g.mid[0] + 20, g.mid[1] + 20)); // the bike trail starts at the mid station
  const bp = paths.bike; let prev = N.poi.gMid.node; for (let d = 9; d <= bp.len; d += 9) { const q = bp.at(d), i = add(q.x, q.z); link(prev, i); prev = i; } link(prev, nearest(14, 70));
  N.heap = null;
  N.route = (a, b) => {
    const s = nearest(a.x, a.z), e = nearest(b.x, b.z); if (s === e) return [[b.x, b.z]];
    const n = N.nodes.length, dist = new Float32Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n); dist[s] = 0; const open = [s];
    while (open.length) { let bi = 0; for (let i = 1; i < open.length; i++) if (dist[open[i]] + h(open[i]) < dist[open[bi]] + h(open[bi])) bi = i; const u = open.splice(bi, 1)[0]; if (u === e) break; if (done[u]) continue; done[u] = 1; for (const [v, w] of N.adj[u]) { const nd = dist[u] + w; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; if (!done[v]) open.push(v); } } }
    function h(i) { return Math.hypot(N.nodes[i][0] - N.nodes[e][0], N.nodes[i][1] - N.nodes[e][1]); }
    if (prev[e] < 0 && s !== e) return [[b.x, b.z]];
    const out = [[b.x, b.z]]; for (let c = e; c !== -1 && c !== s; c = prev[c]) out.push([N.nodes[c][0], N.nodes[c][1]]); out.reverse();
    // trim a first node that would make the walker double back
    if (out.length > 1) { const f = out[0], g2 = out[1]; if ((f[0] - a.x) * (g2[0] - f[0]) + (f[1] - a.z) * (g2[1] - f[1]) < 0 && Math.hypot(f[0] - a.x, f[1] - a.z) < 12) out.shift(); } return out;
  };
  return N;
}
