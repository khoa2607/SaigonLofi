// Loads the Saigon city world's DOM-free scripts into a Node VM and gives tests its geography, its tiles and a PNG writer.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export function load(extra = []) {
  const files = ['sg-data', 'sg-water', 'sg-zoo', 'sg-tile', 'sg-ground', 'sg-build', 'sg-sprites', 'sg-landmarks', 'sg-scene', ...extra], ctx = vm.createContext({ console, performance });
  vm.runInContext(files.map(f => fs.readFileSync(path.join(ROOT, 'saigon', f + '.js'), 'utf8')).join('\n;\n') + `\n;globalThis.X = { SG, SGR, SGG, SGB, SGSP, SGL, SGT${extra.includes('sg-sim') ? ', SGS' : ''}${extra.includes('sg-view') ? ', SGV' : ''} };`, ctx, { filename: 'saigon' });
  const gz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'saigon/geo', f)))), X = ctx.X, V = X.SGT.decodeOverview(gz('overview.gz')), cache = new Map();
  const chunk = (cx, cy) => { const k = cx + '_' + cy; if (!cache.has(k)) cache.set(k, V.idx[cx + ',' + cy] === undefined ? null : X.SG.decode(gz('c/' + k + '.gz'), cx, cy)); return cache.get(k); };
  const tile = (z, tx, ty, opt = {}) => z <= 3 ? X.SGT.overview(z, tx, ty, V, opt) : X.SGT.render(z, tx, ty, X.SG.tileChunks(z, tx, ty, V.idx, 24).map(c => chunk(...c)).filter(Boolean), opt);
  return { ...X, V, chunk, tile };
}
export function png(file, w, h, px) {                                   // px: Uint32Array in ImageData order
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; }, chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const raw = Buffer.alloc((w * 4 + 1) * h), src = Buffer.from(px.buffer, px.byteOffset, px.byteLength); for (let y = 0; y < h; y++) src.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}
// stitched picture around a place (metres), for looking at the art without a browser
export function picture(W, file, x, y, z, cols, rows, opt = {}) { const T = 256, p = W.SG.ppm(z), tx = Math.round((x - y) * p / T - cols / 2), ty = Math.round((x + y) * p / 2 / T - rows / 2), o = new Uint32Array(cols * rows * T * T); let ms = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const t0 = performance.now(), t = W.tile(z, tx + i, ty + j, opt); ms.push(performance.now() - t0); for (let b = 0; b < T; b++) o.set(t.C.subarray(b * T, b * T + T), (j * T + b) * cols * T + i * T); } png(file, cols * T, rows * T, o); ms.sort((a, b) => a - b); return { median: +ms[ms.length >> 1].toFixed(1), max: +ms.at(-1).toFixed(1), n: ms.length }; }
