// Ski Resort M3.9 review screenshots: the place card (lift station, shop open / closed) and the character card, the plaza crowd and a busy lift base.
// Usage: node tests/skiresort-m39-shots.mjs [outDir]   (default docs/skiresort/screenshots/m3.9)
import fs from 'fs'; import path from 'path';
import { withChrome, until, wait, root } from './cdp.mjs';
const out = process.argv[2] || path.join(root, 'docs', 'skiresort', 'screenshots', 'm3.9'); fs.mkdirSync(out, { recursive: true });
await withChrome(1280, 720, async ({ base, send, ev }) => {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=winter&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.LT', 240, 500)) { console.log('boot failed'); process.exit(1); }
  await ev('document.getElementById("load").classList.add("done"); SR.G.asleep = true; 0'); await wait(600);
  await ev('(() => { for (let i = 0; i < 2400; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); } return 0; })()', true);
  const frame = async name => { await ev('(() => { SR.NP.lodForce = "near"; for (let k = 0; k < 3; k++) SR.NP.render(1 / 30, SR.cam.position); SR.NP.mark(SR.G.hov, SR.G.sel, SR.G.t); SR.renderer.render(SR.scene, SR.cam); return 0; })()'); await wait(300); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.data, 'base64')); console.log(name); };
  const view = (c, l) => `(() => { const E = SR.E, T = SR.T; E.hourTarget = null; for (let k = 0; k < 6; k++) E.update(0.5, SR.G.t += 0.5, new SR.THREE.Vector3(${l[0]}, ${l[1]}, ${l[2]})); SR.cam.position.set(${c[0]}, ${c[1]}, ${c[2]}); SR.cam.lookAt(${l[0]}, ${l[1]}, ${l[2]}); SR.cam.updateMatrixWorld(); return 0; })()`;
  const click = (x, y, z) => `(() => { const v = new SR.THREE.Vector3(${x}, ${y}, ${z}).project(SR.cam), r = document.getElementById('c').getBoundingClientRect(); SR.OC.onClick((v.x * 0.5 + 0.5) * r.width + r.left, (-v.y * 0.5 + 0.5) * r.height + r.top); SR.G.statusHtml = ''; return 0; })()`;
  const g = await ev('(() => { const b = SR.B.terms["gA:bottom"].rec; return [b.x, SR.T.Hs(b.x, b.z), b.z]; })()', true);
  await ev(view([g[0] + 16, g[1] + 12, g[2] + 20], [g[0], g[1] + 2, g[2]])); await ev(click(g[0], g[1] + 2, g[2])); await ev('SR.NP.update(0.1, SR.getCtx()); 0'); await frame('p01-lift-station-card');
  const sh = await ev('(() => { const b = SR.B.list.find(b => b.name === "Bakery"); return [b.x, SR.T.Hs(b.x, b.z) + 2, b.z]; })()', true);
  await ev('SR.E.setWeather("clear"); SR.E.hour = 12; 0'); await ev(view([sh[0] + 9, sh[1] + 8, sh[2] - 13], sh)); await ev(click(...sh)); await frame('p02-shop-open-card');
  await ev('SR.E.hour = 23.5; 0'); await ev(view([sh[0] + 9, sh[1] + 8, sh[2] - 13], sh)); await ev(click(...sh)); await frame('p03-shop-closed-night-card');
  await ev('SR.E.hour = 12; 0'); await ev(view([-10, 14, 118], [0, 4, 86])); await ev('document.getElementById("npcCard").hidden = true; SR.G.place = null; 0'); await frame('p04-plaza-crowd');
  const a = await ev('(() => { const a = SR.NP.agents.find(a => !a.hid && a.mode === "walk" && !a.parent && Math.hypot(a.x, a.z - 86) < 20) || SR.NP.agents.find(a => !a.hid && a.mode === "walk"); return [a.x, a.y, a.z]; })()', true);
  await ev(view([a[0] + 5, a[1] + 4, a[2] + 7], [a[0], a[1] + 1, a[2]])); await ev(click(a[0], a[1] + 1, a[2])); await frame('p05-character-card');
}, { gl: true });
