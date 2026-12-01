// Ski Resort review screenshots: fixed camera views x seasons, plus build timing and render statistics.
// Used to compare milestones from identical angles. Headless Chrome + software WebGL (colours and shapes are faithful; frame rate is not).
// Usage: node tests/skiresort-shots.mjs --out=DIR [--seasons=winter,summer] [--views=overview,peaks] [--time=noon] [--size=1366x800]
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait } from './cdp.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(a => a.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const out = path.resolve(opt('out', 'tmp-skiresort-shots')); fs.mkdirSync(out, { recursive: true });
const seasons = opt('seasons', 'winter,spring,summer,fall').split(','), time = opt('time', 'noon'), [W, H] = opt('size', '1366x800').split('x').map(Number);

// yaw/pitch/dist around a target (tx, tz); ty follows the terrain. Names describe what the view is for.
const VIEWS = {
  overview: { yaw: 0.52, pitch: 0.44, dist: 470, tx: -6, tz: 6 },          // the default aerial overview
  high: { yaw: 0.2, pitch: 0.95, dist: 560, tx: 0, tz: -20 },             // steep top-down-ish aerial
  peaks: { yaw: 0.1, pitch: 0.2, dist: 230, tx: 0, tz: -120 },             // summit massif, low angle: silhouettes and ridges
  ridgeW: { yaw: -0.75, pitch: 0.28, dist: 170, tx: -110, tz: -120 },      // west ridge, rock bands
  ridgeE: { yaw: 1.1, pitch: 0.3, dist: 170, tx: 110, tz: -110 },          // east ridge, couloirs
  snow: { yaw: 0.35, pitch: 0.32, dist: 70, tx: -40, tz: -70 },            // close-up of snow on open slopes
  edge: { yaw: 2.4, pitch: 0.3, dist: 420, tx: 0, tz: 0 },                 // looking back across the world towards a former edge wall
  side: { yaw: -1.57, pitch: 0.22, dist: 520, tx: 0, tz: -40 },            // side elevation: profile of the massif and the boundary
};
const views = opt('views', Object.keys(VIEWS).join(',')).split(',');

await withChrome(W, H, async ({ base, send, ev, on }) => {
  const errs = []; on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 600)); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push(d.params.args.map(a => a.value || a.description).join(' ').slice(0, 600)); }); await send('Runtime.enable');
  for (const season of seasons) {
    await send('Page.navigate', { url: `${base}skiresort/index.html?season=${season}&time=${time}&wx=clear` });
    const ok = await until(ev, 'typeof SR !== "undefined" && document.getElementById("load").classList.contains("done")', 240, 500);
    if (!ok) { console.log('FAIL boot', season, errs.splice(0)); continue; }
    await ev('SR.G.asleep = true; for (const id of ["hud","dock","lang","eras","info","status","ticker","hint"]) { const e = document.getElementById(id); if (e) e.style.visibility = "hidden"; }');
    const info = await ev('({ build: SR.buildMs || null, nx: SR.T.NX, tris: (SR.T.geo.attributes.position.count / 3) })');
    for (const v of views) {
      const V = VIEWS[v]; if (!V) continue;
      await ev(`(() => { const o = SR.OC, V = ${JSON.stringify(V)}; V.ty = SR.T.Hs(V.tx, V.tz) + 2; o.t = { ...V }; o.c = { ...V }; o.fly = null; o.follow = null; for (let i = 0; i < 3; i++) { o.update(0.016); SR.E.update(0.016, SR.G.t, new SR.THREE.Vector3(o.c.tx, o.c.ty, o.c.tz)); } SR.renderer.render(SR.scene, SR.cam); })()`);
      await wait(150);
      const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, `${season}-${v}.png`), Buffer.from(r.data, 'base64'));
    }
    const st = await ev('(() => { SR.renderer.render(SR.scene, SR.cam); const i = SR.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries }; })()');
    console.log(season, JSON.stringify({ ...info, last: st }));
  }
  if (errs.length) console.log('errors', errs);
}, { gl: true });
console.log('shots in', out);
