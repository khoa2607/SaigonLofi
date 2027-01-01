'use strict';
// ===== Saigon city world — tile worker: fetches the map chunks it needs and paints map tiles off the main thread =====
importScripts('sg-data.js', 'sg-tile.js', 'sg-ground.js', 'sg-build.js', 'sg-sprites.js', 'sg-landmarks.js', 'sg-scene.js');
let V = null; const chunks = new Map(), MAX = 36;
function chunk(cx, cy) {
  const k = cx + '_' + cy; let p = chunks.get(k); if (p) { chunks.delete(k); chunks.set(k, p); return p; }
  p = SG.fetchGz('geo/c/' + k + '.gz').then(r => SG.decode(r, cx, cy)); p.catch(() => chunks.delete(k)); chunks.set(k, p); if (chunks.size > MAX) chunks.delete(chunks.keys().next().value); return p;
}
const ready = SG.fetchGz('geo/overview.gz').then(o => { V = SGT.decodeOverview(o); postMessage({ ready: 1 }); }, e => postMessage({ fail: String(e) }));
onmessage = async e => {
  const d = e.data; try {
    await ready; let t, t0; if (d.z <= 3) { t0 = performance.now(); t = SGT.overview(d.z, d.tx, d.ty, V, d); } else { const Cs = await Promise.all(SG.tileChunks(d.z, d.tx, d.ty, V.idx, 24).map(c => chunk(c[0], c[1]))); t0 = performance.now(); t = SGT.render(d.z, d.tx, d.ty, Cs, d); }
    postMessage({ id: d.id, t, ms: performance.now() - t0 }, [t.C.buffer, t.H.buffer, t.E.buffer]);
  } catch (err) { postMessage({ id: d.id, err: String(err && err.stack || err).slice(0, 400) }); }
};
