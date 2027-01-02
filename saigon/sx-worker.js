'use strict';
// ===== Saigon city world — painter thread: map tiles in the street art, and the moving pictures =====
importScripts('sg-data.js', 'sg-water.js', 'sg-zoo.js', 'sg-tile.js', 'sg-ground.js', 'sg-build.js', 'sg-sprites.js', 'sg-landmarks.js', 'sg-scene.js', 'sg-view.js', 'street/st-kernel.js', 'street/st-kit.js', 'street/st-people.js', 'street/st-sprites.js', 'street/st-river.js', 'sx-water.js', 'sx-kerb.js', 'sx-ground.js', 'sx-kit.js', 'sx-land.js', 'sx-city.js', 'sx-edu.js', 'sx-zoo.js', 'sx-scene.js', 'sx-fleet.js', 'sx-view.js');
let V = null; const chunks = new Map(), MAX = 30, KEYS = ['C', 'S', 'S2', 'L', 'E', 'F', 'M', 'H'];
function chunk(cx, cy) {
  const k = cx + '_' + cy; let p = chunks.get(k); if (p) { chunks.delete(k); chunks.set(k, p); return p; }
  p = SG.fetchGz('geo/c/' + k + '.gz').then(r => SG.decode(r, cx, cy)); p.catch(() => chunks.delete(k)); chunks.set(k, p); if (chunks.size > MAX) chunks.delete(chunks.keys().next().value); return p;
}
const ready = SG.fetchGz('geo/overview.gz').then(o => { V = SGT.decodeOverview(o); SXT.setCity(V); postMessage({ ready: 1 }); }, e => postMessage({ fail: String(e) }));
// the far views are the painted city itself, shrunk beforehand (tools/saigon-geo/overview.*): colours above, sun, windows, lamplight and water below
let cv = null; async function farPic(d) { if (typeof OffscreenCanvas === 'undefined' || !SG.sunward(d.z, d.tx, d.ty, V.idx).length) return null; try { const N = SG.TILE, r = await fetch('geo/o/' + d.z + '_' + d.tx + '_' + d.ty + '.webp'); if (!r.ok) return null; const im = await createImageBitmap(await r.blob()); if (!cv) cv = new OffscreenCanvas(N, N * 2).getContext('2d', { willReadFrequently: true }); cv.drawImage(im, 0, 0); return SXT.fromPic(d, cv.getImageData(0, 0, N, N * 2).data); } catch (e) { return null; } }
onmessage = async e => {
  const d = e.data; try {
    if (d.k === 'init') { SXT.LIMIT = d.limit; return; }
    if (d.k === 'pic') { const t0 = performance.now(), r = SXF.pack(SXF.pic(d.e, d.p)); r.p = d.p; postMessage({ k: 'pic', key: d.key, r, ms: performance.now() - t0 }, [r.C.buffer, r.T.buffer]); return; }
    await ready; let t, t0; if (d.z <= 3) { t0 = performance.now(); t = await farPic(d) || SXT.far(d.z, d.tx, d.ty, d); } else { const Cs = await Promise.all(SG.sunward(d.z, d.tx, d.ty, V.idx).map(c => chunk(c[0], c[1]))); t0 = performance.now(); t = SXT.tile(d.z, d.tx, d.ty, Cs, d); }
    SXV.skyCodes(t); const b = KEYS.map(k => t[k].buffer); b.push(t.sp.buffer, t.sw.buffer); if (t.W) b.push(t.W.buffer); for (const k of ['C', 'S', 'S2', 'L', 'E', 'K']) b.push(t.R[k].buffer); postMessage({ k: 'tile', id: d.id, t, ms: performance.now() - t0 }, b);
  } catch (err) { postMessage({ id: d.id, k: d.k, key: d.key, err: String(err && err.stack || err).slice(0, 400) }); }
};
