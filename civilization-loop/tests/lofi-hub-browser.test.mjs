// Lofi Worlds gallery with Civilization Loop: the four live worlds (Saigon, Holdfast, Tây Du Ký, Civilization Loop) appear once each, share one card size, animate (each card in view), honour
// reduced motion, open their worlds (Civilization Loop still offers Human and Avian), and raise no errors at 1600x900, 1280x720 and 390x844.
// Run: node tests/lofi-hub-browser.test.mjs [--shots]   (serves the repository root; --shots writes docs/screenshots/lofi-hub/)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..'), out = process.argv.includes('--shots') ? path.join(here, '..', 'docs', 'screenshots', 'lofi-hub') : null, require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: the playwright package is not available'); process.exit(0); }
if (out) fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const base = `http://127.0.0.1:${srv.address().port}/`; const b = await chromium.launch(); let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const sig = c => c.evaluate(cv => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) | 0; return h; });
const diffPx = async (c, ms) => { const a = await c.evaluate(cv => Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data)); await new Promise(r => setTimeout(r, ms)); return c.evaluate((cv, a) => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - a[i]) + Math.abs(d[i + 1] - a[i + 1]) + Math.abs(d[i + 2] - a[i + 2]) > 30) n++; return n; }, a); };
for (const [w, h] of [[1600, 900], [1280, 720], [390, 844]]) {
  const pg = await b.newPage({ viewport: { width: w, height: h } }), errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 160))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await pg.goto(base); await pg.waitForTimeout(2500);
  const cards = await pg.$$eval('.mcard', els => els.map(e => ({ id: e.dataset.world, live: e.classList.contains('live'), title: e.querySelector('.mt') && e.querySelector('.mt').textContent, w: Math.round(e.getBoundingClientRect().width) })));
  const live = cards.filter(c => c.live).map(c => c.id);
  check(`${w}x${h}: the gallery shows the four live worlds (Saigon, Holdfast, Tây Du Ký, Civilization Loop), each once`, ['saigon', 'holdfast', 'tayduky', 'civloop'].every(id => live.filter(x => x === id).length === 1), cards.map(c => c.id + (c.live ? '*' : '') + ':' + c.w));
  if (w === 1600) {
    const ws = cards.filter(c => c.live && c.id !== 'saigon').map(c => c.w); check('cards share one size (Holdfast, Tây Du Ký, Civilization Loop)', new Set(ws).size === 1, ws);
    for (const id of ['saigon', 'holdfast', 'tayduky', 'civloop']) { const c = await pg.$(`.mcard[data-world="${id}"] canvas`); await c.scrollIntoViewIfNeeded(); await pg.waitForTimeout(400); const n = await diffPx(c, 1500); check(`the ${id} card animates (pixels change over 1.5 s)`, n > 3, n); if (out) { await (await pg.$(`.mcard[data-world="${id}"]`)).screenshot({ path: path.join(out, `card-${id}.png`) }); } }
    if (out) { const hf = await pg.$('.mcard[data-world="holdfast"] .mart'); for (let i = 0; i < 3; i++) { await hf.screenshot({ path: path.join(out, `holdfast-frame-${i}.png`) }); await pg.waitForTimeout(700); } }
    const civTitle = cards.find(c => c.id === 'civloop').title, civDesc = await pg.$eval('.mcard[data-world="civloop"] .md', e => e.textContent); check('the Civilization Loop card names Human and Avian worlds', /Civilization Loop|Vòng Lặp/.test(civTitle) && /(Human and Avian|Người và Chim)/.test(civDesc), { civTitle, civDesc });
  }
  if (out) await pg.screenshot({ path: path.join(out, `gallery-${w}x${h}.png`), fullPage: true });
  check(`${w}x${h}: no console or page errors on the gallery`, errs.length === 0, errs); await pg.close();
}
// navigation: Civilization Loop opens its application; Human and Avian both remain reachable
{ const pg = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await pg.goto(base); await pg.waitForTimeout(2000); await pg.click('.mcard[data-world="civloop"]'); await pg.waitForFunction(() => { const f = document.getElementById('clFrame'); return f && f.contentWindow.CL && f.contentWindow.CL_APP; }, null, { timeout: 30000 }).catch(() => { }); await pg.waitForTimeout(1500);
  // the application opens in a gallery frame, so the gallery's radio keeps playing (the gallery page stays)
  const sp = await pg.evaluate(() => { const f = document.getElementById('clFrame'), w = f && f.contentWindow; return w ? ((w.CL_APP && w.CL_APP.species) || (w.CL && w.CL.species) || '?') : '?'; }), src = await pg.evaluate(() => { const f = document.getElementById('clFrame'); return f ? f.src : ''; });
  check('clicking Civilization Loop opens its application (in the gallery frame)', /civilization-loop\/index\.html/.test(src) && sp !== '?' && !/civilization-loop/.test(pg.url()), { url: pg.url().replace(base, ''), species: sp });
  for (const s of ['human', 'avian']) { await pg.goto(base + `civilization-loop/index.html?species=${s}&seed=3&speed=0`); await pg.waitForTimeout(3500); const got = await pg.evaluate(() => (window.CL_APP && window.CL_APP.species) || (window.CL && window.CL.species)); check(`Civilization Loop still provides the ${s} civilization`, got === s, got); }
  // the Lofi Worlds chrome (same in both experiences): the loading card is gone once the world draws, the "Lofi Worlds" button and Escape lead back to the gallery
  for (const s of ['human', 'avian']) {
    await pg.goto(base + `civilization-loop/index.html?species=${s}&seed=3&speed=0`); await pg.waitForTimeout(3500);
    const ui = await pg.evaluate(() => { const b = document.getElementById('toMenu'), r = b.getBoundingClientRect(), l = document.getElementById('load'); return { button: !!b && r.width > 40 && r.top < 60 && r.left < 60, font: getComputedStyle(b).fontFamily, loadGone: l.classList.contains('hidden') }; });
    check(`${s}: the Lofi Worlds button is top left, in the shared type, and the loading card has gone`, ui.button && /Baloo 2/.test(ui.font) && ui.loadGone, ui);
    if (s === 'human') { await pg.click('#toMenu'); await pg.waitForURL(u => !/civilization-loop/.test(String(u)), { timeout: 8000 }).catch(() => { }); check('the Lofi Worlds button returns to the gallery', !/civilization-loop/.test(pg.url()) && await pg.$('.mcard[data-world="civloop"]') !== null, pg.url().replace(base, '')); }
    else { await pg.keyboard.press('Escape'); await pg.waitForURL(u => !/civilization-loop/.test(String(u)), { timeout: 8000 }).catch(() => { }); check('Escape (nothing open) returns to the gallery', !/civilization-loop/.test(pg.url()), pg.url().replace(base, '')); }
  }
  check('no page errors while opening Civilization Loop', errs.length === 0, errs); await pg.close(); }
for (const [id, re] of [['holdfast', /holdfast/], ['tayduky', /tayduky\/index\.html/]]) { const pg = await b.newPage({ viewport: { width: 1600, height: 900 } }); await pg.goto(base); await pg.waitForTimeout(2000); await pg.click(`.mcard[data-world="${id}"]`); await pg.waitForTimeout(2500);
  const src = await pg.evaluate(id => { const f = document.querySelector(`iframe[src*="${id}"]`); return f && getComputedStyle(f).display !== 'none' ? f.getAttribute('src') : ''; }, id); check(`the ${id} card opens its world (in a gallery frame)`, re.test(src) && !re.test(pg.url()), { src, page: pg.url().replace(base, '') }); await pg.close(); }
// reduced motion: every card keeps its still frame
{ const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, reducedMotion: 'reduce' }), pg = await ctx.newPage(); await pg.goto(base); await pg.waitForTimeout(2000); const r = {}; for (const id of ['saigon', 'holdfast', 'tayduky', 'civloop']) r[id] = await diffPx(await pg.$(`.mcard[data-world="${id}"] canvas`), 1200); check('reduced motion: no card animates', Object.values(r).every(n => n === 0), r); await ctx.close(); }
await b.close(); srv.close(); console.log(fails ? 'FAIL (' + fails + ')' : 'PASS'); process.exit(fails ? 1 : 0);
