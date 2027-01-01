// Paints the whole city at zoom 4 with the real renderer and writes raw tiles for overview.py, which shrinks them into the pictures of zoom 0 to 3.
//   node tools/saigon-geo/overview.mjs <out dir> <shard> <shards>
import fs from 'node:fs'; import { loadX } from '../../tests/sx-load.mjs';
const [out, a, n] = [process.argv[2], +process.argv[3] || 0, +process.argv[4] || 1], W = loadX(), { SG } = W.X, V = W.V, N = SG.TILE, B = V.bounds, p = SG.ppm(4); fs.mkdirSync(out, { recursive: true });
let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const x of [B[0], B[2]]) for (const y of [B[1], B[3]]) { const q = SG.rot(x, y), u = q[0] - q[1], v = (q[0] + q[1]) / 2; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
const L = []; for (let ty = Math.floor(v0 * p / N); ty * N < v1 * p; ty++) for (let tx = Math.floor(u0 * p / N); tx * N < u1 * p; tx++) if (SG.sunward(4, tx, ty, V.idx).length) L.push([tx, ty]);
const part = L.slice(Math.floor(L.length * a / n), Math.floor(L.length * (a + 1) / n)), t0 = Date.now();      // neighbours together: they share chunks
for (const [tx, ty] of part) { const t = W.tile(4, tx, ty, { season: 'spring' }), o = new Uint8Array(N * N * 7); for (let i = 0; i < N * N; i++) { const c = t.C[i]; o[i * 7] = c & 255; o[i * 7 + 1] = c >> 8 & 255; o[i * 7 + 2] = c >> 16 & 255; o[i * 7 + 3] = t.S[i]; o[i * 7 + 4] = t.E[i]; o[i * 7 + 5] = t.L[i]; o[i * 7 + 6] = t.M[i] === 250 ? 255 : 0; } fs.writeFileSync(`${out}/${tx}_${ty}.raw`, o); }
console.log('shard', a, part.length, 'tiles', (Date.now() - t0) / 1000 | 0, 's');
