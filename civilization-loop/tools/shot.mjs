// Development helper: serve this folder and capture a screenshot of a page (used to review art and scenes).
// Usage: node tools/shot.mjs "<page?query>" <out.png> [width] [height] [waitMs] [js-to-evaluate-before-shot]
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r));
const [page, out, w = 1600, h = 900, wait = 1500, js] = process.argv.slice(2);
const browser = await chromium.launch(); const pg = await browser.newPage({ viewport: { width: +w, height: +h } });
const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('[dbg]')) errs.push(m.type() + ': ' + m.text()); });
await pg.goto(`http://127.0.0.1:${srv.address().port}/${page}`); await pg.waitForTimeout(+wait);
if (js) console.log('eval:', JSON.stringify(await pg.evaluate(js)));
await pg.screenshot({ path: out }); console.log(errs.length ? errs.join('\n') : 'no errors');
await browser.close(); srv.close();
