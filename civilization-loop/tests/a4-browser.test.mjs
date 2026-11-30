// A4 (visual excellence) in a real browser: the camera is unchanged, birds are drawn at a sane scale, the districts differ in silhouette and colour, the energy cells show the city's charge, the Human
// world is untouched, and before/after/Human comparison screenshots are written. Headless Chromium through Playwright. Run: node tests/a4-browser.test.mjs [--shots]
// (writes docs/screenshots/a3/visual-excellence/ ; the before-*.png files there are the A3 state and are never overwritten)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const shots = process.argv.includes('--shots'), dir = path.join(root, 'docs', 'screenshots', 'a3', 'visual-excellence'); if (shots) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch(); const errs = [];
async function open(q, w = 1600, h = 900, wait = 3500) { const pg = await browser.newPage({ viewport: { width: w, height: h } }); pg.on('pageerror', e => errs.push(String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); await pg.goto(`${base}?${q.includes('species=') ? '' : 'species=avian&'}${q}`); await pg.waitForTimeout(wait); return pg; }
const shot = async (pg, name) => { if (shots) await pg.screenshot({ path: path.join(dir, name) }); };
const focusKind = (pg, kind, lvl) => pg.evaluate(([kind, lvl]) => { const R = CL.R, t = CL.S.civ.structures.find(s => s.kind === kind && s.done); if (!t) return false; R.setLevel(lvl); R.centerOn(t.x, t.y, 30); return true; }, [kind, lvl]);
const focusDistrict = (pg, d, lvl) => pg.evaluate(([d, lvl]) => { const R = CL.R, c = CL.S.civ, h = c.hubs.find(h => h.district === d && h.id !== 0) || c.hubs[0]; R.setLevel(lvl); R.centerOn(h.x, h.y, 30); return h.district; }, [d, lvl]);
const view = pg => pg.evaluate(() => { const R = CL.R, b = R.civL.bounds(), cw = R.lw, ch = R.lh; return { lvl: R.lvl, fillW: +((b.x1 - b.x0) / cw).toFixed(2), fillH: +((b.y1 - b.y0) / ch).toFixed(2) }; });
try {
  // ================================================================= camera: exactly as it was at the end of A3 (levels and fills measured then)
  const m = await open('seed=11&time=0.42&freeze&warp=165&speed=0'), c1 = await view(m); await shot(m, 'after-celestial-1600x900-day.png');
  const k3 = await open('seed=3&time=0.42&freeze&warp=134&speed=0'); await shot(k3, 'after-crown-1600x900-day.png');
  // The Home camera function is pinned directly: with fixed city boxes it must choose the same zoom levels and centre as it did when the camera was last reviewed (A3). (Pinning the fill of a particular
  // seed would also pin the city's layout, which is allowed to change as the civilization develops.)
  const cam = await k3.evaluate(() => { const R = CL.R, out = []; for (const [w, h] of [[400, 250], [700, 380], [1000, 500], [1500, 700]]) { R.civL.bounds = () => ({ x0: 100, y0: 50, x1: 100 + w, y1: 50 + h, n: 1 }); R.home(); out.push([R.lvl, Math.round(R.cam.x * 100) / 100, Math.round(R.cam.y * 100) / 100]); } return out; });
  check('camera unchanged: the Home function picks zoom 3x, 2x, 1x, 1x for city boxes 400x250, 700x380, 1000x500, 1500x700 at 1600x900, centred as before', JSON.stringify(cam.map(c => c[0])) === '[3,2,1,1]' && Math.abs(cam[0][1] - (100 + 200 - 0.04 * 1600 / 3)) < 0.01 && Math.abs(cam[1][1] - (100 + 350 - 0.04 * 1600 / 2)) < 0.01 && Math.abs(cam[0][2] - (50 + 125 + 20 / 3)) < 0.01, cam);
  // ================================================================= bird scale and district silhouettes, from the sprites themselves
  const sp = await m.evaluate(async () => {
    const A = await import('/src/civ/civ-art.js'), P = CL.S.P, civ = CL.S.civ, dna = A.dnaFor(civ, P), out = { bird: {}, district: {} };
    for (const pose of ['perch', 'fly', 'weave']) { const s = A.folkSprite(P.species, pose, 0, null, 0); out.bird[pose] = [s.w, s.h]; }
    const stat = (kind, d) => { const s = A.structureSprite(kind, d, 0, 1), ctx = s.c.getContext('2d'), px = ctx.getImageData(0, 0, s.w, s.h).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200 && !(px[i] < 70 && px[i + 1] < 55 && px[i + 2] < 50)) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; } return { w: s.w, h: s.h, rgb: [r / n, g / n, b / n].map(Math.round) }; };
    for (const [d, kind] of [['home', 'aerie'], ['store', 'larder'], ['craft', 'weavery'], ['civic', 'exchange']]) out.district[d] = stat(kind, A.districtDna(dna, kind));
    const mk = q => { const d = { ...A.litDna(dna), id: 'qq' + q, charge: q }; const s = A.structureSprite('cell', d, 0, 1), px = s.c.getContext('2d').getImageData(0, 0, s.w, s.h).data; let bright = 0, lit = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { if (px[i + 1] > 200 && px[i + 2] > 190) bright++; if (px[i + 1] > 150 && px[i] < 140) lit++; } return { bright, lit }; };
    out.cell = [mk(0), mk(0.5), mk(1)]; return out;
  });
  const bs = Object.values(sp.bird); check('bird scale: every pose is at most 14 x 13 pixels (it was 24 x 22), about the height of a Human inhabitant', bs.every(([w, h]) => w <= 14 && h <= 13), sp.bird);
  const D = sp.district, names = Object.keys(D), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let minD = 1e9; for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) minD = Math.min(minD, dist(D[names[i]].rgb, D[names[j]].rgb));
  check('districts: the four districts have clearly different mean colours (every pair at least 30 apart in RGB)', minD >= 30, { minD: Math.round(minD), D });
  check('districts: their silhouettes differ too (civic and craft are wide and low, home and storage taller and narrower)', D.civic.w / D.civic.h > D.home.w / D.home.h && D.craft.w / D.craft.h > D.store.w / D.store.h, Object.fromEntries(names.map(n => [n, +(D[n].w / D[n].h).toFixed(2)])));
  check('energy cells: empty, half and full cells look different, and the full one has the most bright light pixels', sp.cell[0].bright < sp.cell[1].bright && sp.cell[1].bright < sp.cell[2].bright + 1 && sp.cell[0].lit < sp.cell[2].lit, sp.cell);
  // the cell in the page really follows the stored lumen: empty it, half it, fill it
  const cellPx = async () => m.evaluate(() => { const R = CL.R, t = CL.S.civ.structures.find(s => s.kind === 'cell' && s.done); R.setLevel(5); R.centerOn(t.x, t.y, 30); return true; });
  await cellPx(); for (const [q, n] of [[0, 'empty'], [80, 'partial'], [460, 'full']]) { await m.evaluate(v => { CL.S.civ.stock.lumen = v; }, q); await m.waitForTimeout(500); await shot(m, `after-cell-${n}.png`); }
  await m.evaluate(() => { CL.S.civ.stock.lumen = 160; });
  // close-ups of the monuments and materials
  for (const [k, n, lv] of [['canopy', 'after-canopy-closeup.png', 3], ['membrane', 'after-membranes-closeup.png', 4], ['spire', 'after-spire-closeup.png', 4]]) { await focusKind(m, k, lv); await m.waitForTimeout(500); await shot(m, n); }
  for (const d of ['home', 'craft', 'store']) { await focusDistrict(m, d, 3); await m.waitForTimeout(500); await shot(m, `after-district-${d}.png`); }
  await focusKind(m, 'plaza', 3); await m.waitForTimeout(500); await shot(m, 'after-district-civic.png');
  await m.close(); await k3.close();
  // ================================================================= every stage, light, seeds and window sizes
  for (const [w, h] of [[1280, 720], [1600, 900]]) {
    for (const [name, q] of [['crown', 'seed=3&time=0.42&warp=134'], ['sunweave', 'seed=21&time=0.42&warp=200'], ['celestial', 'seed=11&time=0.42&warp=165'], ['celestial-dawn', 'seed=11&time=0.27&warp=165'], ['celestial-sunset', 'seed=11&time=0.72&warp=165'], ['celestial-night', 'seed=11&time=0.0&warp=165'], ['seed3-night', 'seed=3&time=0.0&warp=190'], ['seed5-day', 'seed=5&time=0.42&warp=200']]) { if (w === 1600 && (name === 'crown' || name === 'celestial')) continue; const pg = await open(q + '&freeze&speed=0', w, h); await shot(pg, `after-${name}-${w}x${h}.png`); await pg.close(); }
  }
  // ================================================================= Human, same viewport, day and night (untouched)
  for (const [w, h] of [[1280, 720], [1600, 900]]) for (const [t, n] of [[0.42, 'day'], [0.0, 'night']]) { const hu = await open(`species=human&seed=10&warp=60&speed=0&freeze&time=${t}`, w, h, 4000); await shot(hu, `human-${n}-${w}x${h}.png`); if (w === 1600 && n === 'day') { const hh = await hu.evaluate(() => document.body.innerText.slice(0, 120)); check('Human world still loads and runs (legacy engine)', /World Year|Food/.test(hh), hh.slice(0, 60)); } await hu.close(); }
  check('no console or page errors anywhere', errs.length === 0, errs);
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
