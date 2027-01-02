// Loads the Saigon city's street-art painter into Node: the map, tiles in every light, pictures.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import zlib from 'node:zlib'; import { ROOT, png } from './saigon-load.mjs'; export { ROOT, png };
export const FILES = ['sg-data', 'sg-water', 'sg-zoo', 'sg-edu', 'sg-tile', 'sg-ground', 'sg-build', 'sg-sprites', 'sg-landmarks', 'sg-scene', 'street/st-kernel', 'street/st-kit', 'street/st-people', 'street/st-sprites', 'street/st-river', 'sx-water', 'sx-kerb', 'sx-ground', 'sx-kit', 'sx-land', 'sx-city', 'sx-edu', 'sx-zoo', 'sx-scene', 'sx-fleet'];
export function loadX(extra = []) {
  const ctx = vm.createContext({ console, performance }), fs_ = [...FILES, ...extra].filter(f => fs.existsSync(path.join(ROOT, 'saigon', f + '.js')));
  for (const f of fs_) vm.runInContext(fs.readFileSync(path.join(ROOT, 'saigon', f + '.js'), 'utf8').replace(/^const (\w+) = /gm, 'var $1 = '), ctx, { filename: f + '.js' });
  const gz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'saigon/geo', f)))), V = ctx.SGT.decodeOverview(gz('overview.gz')), cache = new Map(); ctx.SXT.setCity(V);
  const chunk = (cx, cy) => { const k = cx + '_' + cy; if (!cache.has(k)) cache.set(k, V.idx[cx + ',' + cy] === undefined ? null : ctx.SG.decode(gz('c/' + k + '.gz'), cx, cy)); return cache.get(k); };
  const tile = (z, tx, ty, opt = {}) => z <= 3 ? ctx.SXT.far(z, tx, ty, opt) : ctx.SXT.tile(z, tx, ty, ctx.SG.sunward(z, tx, ty, V.idx).map(c => chunk(...c)).filter(Boolean), opt);
  return { X: ctx, V, chunk, tile };
}
// a picture round a place given in map metres (x east, y south)
export function shot(W, file, gx, gy, z, w, h, o = {}) { const { X, tile } = W, { SG, STK: K } = X, N = SG.TILE, p = SG.ppm(z), [x, y] = SG.rot(gx, gy), x0 = Math.round((x - y) * p - w / 2), y0 = Math.round((x + y) * p / 2 - h / 2), B = new Uint32Array(w * h), G = K.overcast(K.LIGHT[o.light || 'day'], o.rain || 0), wet = o.wet || 0, ms = []; G.wet = wet;
  for (let ty = Math.floor(y0 / N); ty * N < y0 + h; ty++) for (let tx = Math.floor(x0 / N); tx * N < x0 + w; tx++) { const t0 = performance.now(), t = tile(z, tx, ty, o); ms.push(performance.now() - t0); const L = { C: t.C, S: t.S, S2: t.S2, L: t.L, E: t.E, F: t.F, M: t.M, T: new Int16Array(N * N), B: new Uint32Array(N * N), p, w: N }; K.paint(L, 0, 0, N, N, t.R, G, wet); for (let b = 0; b < N; b++) { const Y = ty * N + b - y0; if (Y < 0 || Y >= h) continue; for (let a = 0; a < N; a++) { const q = tx * N + a - x0; if (q >= 0 && q < w) B[Y * w + q] = L.B[b * N + a]; } } }
  png(file, w, h, B); ms.sort((a, b) => a - b); return { median: ms[ms.length >> 1] | 0, max: ms.at(-1) | 0, n: ms.length, ...X.SXT.stats() }; }
