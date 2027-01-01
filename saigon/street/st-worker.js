'use strict';
// Paints parts of the street and its moving pictures off the main thread.
importScripts('st-kernel.js', 'st-people.js', 'st-sprites.js', 'st-kit.js', 'st-river.js', 'st-scene.js');
let scene = null;
onmessage = e => { const m = e.data; if (m.k === 'free') { scene = null; return; } if (m.k === 'tile') { scene = scene || STC.prepare(m.q); const r = STC.tile(scene, m.p, m.x, m.y, m.w, m.h), b = []; STK.pigment(r.C, r.C.length, r.M); if (r.R && r.R.C) STK.pigment(r.R.C, r.R.C.length); for (const k in r) if (k !== 'R') b.push(r[k].buffer); for (const k in r.R) b.push(r.R[k].buffer); postMessage({ k: 'tile', id: m.id, r }, b); return; }
  const o = m.e, p = m.p, r = o.k === 'moto' ? STS.motoPic(o.sk, o.a, p, o.f, o.wet) : o.k === 'boat' ? STS.boatPic(o.sk, o.a, p, o.f) : o.k === 'car' ? STS.carPic(o.sk, o.a, p) : o.k === 'bus' ? STS.busPic(o.sk, o.a, p) : o.k === 'cyclo' ? STS.cycloPic(o.sk, o.a, p, o.f) : STS.walkPic(o.sk, o.a, p, o.f, o.act, o.over), n = r.C.length, C = new Uint32Array(n), T = new Int16Array(n); for (let i = 0; i < n; i++) if (r.idx[i] >= 0) { C[i] = r.C[i]; T[i] = Math.round(r.T[i] * 256); } STK.pigment(C, n);
  postMessage({ k: 'pic', key: m.key, r: { W: r.W, H: r.H, ax: r.ax, ay: r.ay, C, S: r.S, E: r.E, T, sh: r.sh, sh2: r.sh2, ct: r.ct } }, [C.buffer, T.buffer]); };
