// A7 (Avian spaceflight) in a real browser: the spaceyard, launchpad and sky-ark are drawn, built panel by panel, stand on their pads, and launch when the city holds light; the camera is unchanged
// and nothing errors. Headless Chromium through Playwright. Run: node tests/a7-browser.test.mjs [--shots]   (writes docs/screenshots/avian-advanced/spaceflight-*.png)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/index.html`;
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const shots = process.argv.includes('--shots'), dir = path.join(root, 'docs', 'screenshots', 'avian-advanced'); if (shots) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch(); const errs = [];
try {
  const pg = await browser.newPage({ viewport: { width: 1600, height: 900 } }); pg.on('pageerror', e => errs.push(String(e).slice(0, 200))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await pg.goto(`${base}?species=avian&seed=11&time=0.0&speed=0&warp=300`); await pg.waitForTimeout(3500);
  const st = await pg.evaluate(() => { const c = CL.S.civ, k = {}; for (const s of c.structures) if (s.done && !s.ruined) k[s.kind] = (k[s.kind] || 0) + 1; return { plateau: c.plateau, yard: k.spaceyard || 0, pad: k.launchpad || 0, ship: k.starship || 0, lvl: CL.R.lvl }; });
  check('the aurora metropolis has a spaceyard, a launchpad and at least one sky-ark (seed 11, year 300)', st.plateau === 'aurora-metropolis' && st.yard >= 1 && st.pad >= 1 && st.ship >= 1, st);
  const cam = await pg.evaluate(() => { const R = CL.R, out = []; const keep = R.civL.bounds; for (const [w, h] of [[400, 250], [700, 380], [1000, 500]]) { R.civL.bounds = () => ({ x0: 100, y0: 50, x1: 100 + w, y1: 50 + h, n: 1 }); R.home(); out.push(R.lvl); } R.civL.bounds = keep; return out; });
  check('camera unchanged: the Home function still picks 3x, 2x, 1x for city boxes 400x250, 700x380, 1000x500', JSON.stringify(cam) === '[3,2,1]', cam);
  // the ship is built panel by panel: its sprite grows with progress, and its finished form has the crest and wings (many more pixels)
  const sp = await pg.evaluate(async () => { const A = await import('/src/civ/civ-art.js'), dna = A.litDna(A.dnaFor(CL.S.civ, CL.S.P)), px = p => { const s = A.structureSprite('starship', dna, 0, p), d = s.c.getContext('2d').getImageData(0, 0, s.w, s.h).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return { n, h: s.h }; }; return { a: px(0.3), b: px(0.7), c: px(1), yard: px(1) && A.structureSprite('spaceyard', dna, 0, 1).w, pad: A.structureSprite('launchpad', dna, 0, 1).w, h: A.SPRITE_HEIGHT.starship }; });
  check('the sky-ark is built progressively (more pixels at 30 %, 70 %, 100 %) and is tall (184 px); the yard and pad are wide (over 100 px)', sp.a.n < sp.b.n && sp.b.n < sp.c.n && sp.h >= 180 && sp.yard >= 100 && sp.pad >= 100, sp);
  // watch for 75 seconds: the ships must launch (a frame where the pad's ship is climbing or its flame is lit), and at other times stand on the pad
  const seen = { flame: 0, empty: 0, standing: 0 };
  await pg.evaluate(() => { const R = CL.R, p = CL.S.civ.structures.find(s => s.kind === 'launchpad' && s.done); R.setLevel(3); R.centerOn(p.x, p.y, 40); });
  for (let i = 0; i < 18; i++) {
    const f = await pg.evaluate(() => { const c = document.querySelector('canvas'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let bright = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 235 && d[i + 1] > 200 && d[i] > 150 && d[i] < 235) bright++; return bright; });
    seen.flame = Math.max(seen.flame, f); if (shots && i % 3 === 0) await pg.screenshot({ path: path.join(dir, `spaceflight-launchpad-t${i}.png`) }); await pg.waitForTimeout(4200);
  }
  check('over 75 seconds the launch pad scene shows plasma-flame light at least once (a ship climbs on its flame)', seen.flame > 150, seen);
  await pg.evaluate(() => { CL.S.civ.stock.lumen = 0; });
  const dark = []; for (let i = 0; i < 4; i++) { dark.push(await pg.evaluate(() => { const c = document.querySelector('canvas'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let bright = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 235 && d[i + 1] > 200 && d[i] > 150 && d[i] < 235) bright++; return bright; })); await pg.waitForTimeout(1500); }
  check('with the light stores emptied the ships stay on their pads (no launch without energy): no flame light', Math.max(...dark) < seen.flame * 0.5 + 60, { dark, withLight: seen.flame });
  await pg.evaluate(() => { CL.S.civ.stock.lumen = 800; });
  for (const [k, n, lv] of [['spaceyard', 'spaceflight-spaceyard.png', 3], ['starship', 'spaceflight-starship-site.png', 3]]) { await pg.evaluate(([k, lv]) => { const R = CL.R, t = CL.S.civ.structures.find(s => s.kind === k && s.done); R.setLevel(lv); R.centerOn(t.x, t.y, 40); }, [k, lv]); await pg.waitForTimeout(700); if (shots) await pg.screenshot({ path: path.join(dir, n) }); }
  check('no console or page errors', errs.length === 0, errs);
  await pg.close();
} finally { await browser.close(); srv.close(); }
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
