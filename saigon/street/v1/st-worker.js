'use strict';
// Paints parts of the street and its moving pictures off the main thread.
importScripts('st-kernel.js', 'st-people.js', 'st-sprites.js', 'st-kit.js', 'st-scene.js');
let scene = null;
onmessage = e => { const m = e.data; if (m.k === 'tile') { scene = scene || STC.prepare(); const r = STC.tile(scene, m.p, m.x, m.y, m.w, m.h); postMessage({ k: 'tile', id: m.id, r }, [r.C.buffer, r.S.buffer, r.L.buffer, r.E.buffer, r.T.buffer]); } else { const e = m.e, p = m.p, r = e.k === 'moto' ? STS.motoPic(e.sk, e.a, p, e.f) : e.k === 'car' ? STS.carPic(e.sk, e.a, p) : e.k === 'bus' ? STS.busPic(e.sk, e.a, p) : e.k === 'cyclo' ? STS.cycloPic(e.sk, e.a, p, e.f) : STS.walkPic(e.sk, e.a, p, e.f, e.act, e.over); const q = { W: r.W, H: r.H, ax: r.ax, ay: r.ay, C: r.C, S: r.S, E: r.E, T: r.T, I: Int8Array.from(r.idx, v => v < 0 ? 0 : 1), sh: r.sh }; postMessage({ k: 'pic', key: m.key, r: q }); } };
