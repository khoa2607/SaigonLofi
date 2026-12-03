// Ski Resort M3.9: resort life and interaction (headless Chrome, software GL, loop frozen, fixed 0.1 s steps).
// Place card (click a lift station or a building: name, kind, running / open status), character card (click, follow, return to the free camera),
// meaningful destinations, activity choices that follow the clock, and determinism.   Usage: node tests/skiresort-m39-life.mjs
import { withChrome, until } from './cdp.mjs';
const fails = []; const check = (k, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + k + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!ok) fails.push(k); };
const boot = async (send, ev, base, season) => { await send('Page.addScriptToEvaluateOnNewDocument', { source: 'const __r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.SR ? 0 : __r(cb);' });
  await send('Page.navigate', { url: `${base}skiresort/index.html?season=${season}&time=noon&wx=clear` });
  if (!await until(ev, 'typeof SR !== "undefined" && SR.NP && SR.NP.agents.length > 0 && !!SR.AT', 240, 500)) { console.log('boot failed'); process.exit(1); } await ev('SR.G.asleep = true; 0'); };
const SET = (season, hour, wx) => `(() => { const E = SR.E; if (E.season !== '${season}') E.setSeason('${season}', true); E.setWeather('${wx || 'clear'}'); E.hourTarget = null; E.hour = ${hour}; for (let i = 0; i < 40; i++) E.update(0.5, SR.G.t += 0.5, SR.cam.position); return 0; })()`;
const RUN = n => `(() => { for (let i = 0; i < ${n}; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); } return 0; })()`;
// screen position of a world point under the current camera, then the page's own click handler (what the camera control calls on a click)
const CLICK = (x, y, z) => `(() => { const c = SR.cam, v = new SR.THREE.Vector3(${x}, ${y}, ${z}); c.updateMatrixWorld(); v.project(c); const r = document.getElementById('c').getBoundingClientRect(); SR.OC.onClick((v.x * 0.5 + 0.5) * r.width + r.left, (-v.y * 0.5 + 0.5) * r.height + r.top); const k = id => document.getElementById(id); return { hidden: k('npcCard').hidden, name: k('npcName').textContent, role: k('npcRole').textContent, act: k('npcAct').textContent, dst: k('npcDst').textContent, watch: !k('npcWatch').hidden }; })()`;
const LOOK = (x, y, z, ax, ay, az) => `(() => { const c = SR.cam; c.position.set(${x}, ${y}, ${z}); c.lookAt(${ax}, ${ay}, ${az}); c.updateMatrixWorld(); return 0; })()`;
await withChrome(1000, 600, async ({ base, send, ev }) => {
  await boot(send, ev, base, 'winter'); await ev(SET('winter', 12, 'clear')); await ev(RUN(300));
  // ---- place card
  const gA = await ev('(() => { const b = SR.B.terms["gA:bottom"].rec; return { x: b.x, z: b.z, y: SR.T.Hs(b.x, b.z) }; })()', true);
  await ev(LOOK(gA.x + 18, gA.y + 14, gA.z + 22, gA.x, gA.y + 2, gA.z));
  const lift = await ev(CLICK(gA.x, gA.y + 2, gA.z), true);
  check('click on a lift station: the card names the lift, which station it is and that it is running', !lift.hidden && /Gondola|Cáp/.test(lift.name) && /station|Ga/i.test(lift.role) && /Running|Đang chạy/.test(lift.act) && !lift.watch, lift);
  check('the lift card shows the waiting and aboard counts', /\d+/.test(lift.dst) && /Waiting|xếp hàng/.test(lift.dst), lift);
  const gB = await ev('(() => { const b = SR.B.terms["gB:bottom"].rec; return { x: b.x, z: b.z, y: SR.T.Hs(b.x, b.z) }; })()', true);
  await ev(LOOK(gB.x + 18, gB.y + 14, gB.z + 22, gB.x, gB.y + 2, gB.z)); await ev('SR.NP.windClosed = true; SR.LI.lifts.gB.closed = true; 0');
  const shut = await ev(CLICK(gB.x, gB.y + 2, gB.z), true);
  check('a lift stopped by wind says so', /wind|gió/i.test(shut.act), shut);
  await ev('SR.NP.windClosed = false; SR.LI.lifts.gB.closed = false; 0');
  const shop = await ev('(() => { const b = SR.B.list.find(b => b.name === "Bakery"); return { x: b.x, z: b.z, y: SR.T.Hs(b.x, b.z) + 2 }; })()', true);
  await ev(LOOK(shop.x + 10, shop.y + 10, shop.z + 14, shop.x, shop.y, shop.z));
  const day = await ev(CLICK(shop.x, shop.y, shop.z), true);
  check('click on a shop at midday: name, kind and Open', day.name === 'Bakery' && /Shop|Cửa hàng/.test(day.role) && /Open|Đang mở/.test(day.act), day);
  await ev(SET('winter', 23.5, 'clear')); const night = await ev(CLICK(shop.x, shop.y, shop.z), true);
  check('the same shop at night says Closed', /Closed|Đã đóng/.test(night.act), night);
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 0`);
  const esc = await ev(`({ hidden: document.getElementById('npcCard').hidden, ring: SR.scene.children.some(o => o.isMesh && o.material && o.material.color && o.material.color.getHex() === 0x9be3ff && o.visible && o.geometry.type === 'RingGeometry') })`);
  check('Esc closes the place card and removes its ring (back to the free observer camera)', esc.hidden && !esc.ring, esc);
  // ---- character card: click, follow, return
  await ev(SET('winter', 12, 'clear')); await ev(RUN(600));
  const ag = await ev(`(() => { const a = SR.NP.agents.find(a => !a.hid && a.mode === 'walk' && !a.parent && a.role !== 'operator'); return { id: a.id, x: a.x, y: a.y, z: a.z }; })()`, true);
  await ev(LOOK(ag.x + 6, ag.y + 5, ag.z + 8, ag.x, ag.y + 1, ag.z));
  const ch = await ev(CLICK(ag.x, ag.y + 1, ag.z), true);
  check('click on a visitor: the card shows who they are, what they do and where they head', !ch.hidden && ch.name.length > 0 && ch.role.length > 0 && ch.act.length > 0 && ch.watch, ch);
  await ev(`document.getElementById('npcWatch').click(); 0`); const fol = await ev('({ on: !!SR.G.followOn, follow: !!SR.OC.follow })');
  check('Follow keeps the camera on the selected visitor', fol.on && fol.follow, fol);
  await ev(`document.getElementById('npcClose').click(); 0`); const back = await ev('({ on: !!SR.G.followOn, follow: !!SR.OC.follow, hidden: document.getElementById("npcCard").hidden, sel: !!SR.G.sel })');
  check('closing the card returns to the free camera (no follow, no selection)', !back.on && !back.follow && back.hidden && !back.sel, back);
  // ---- destinations over a winter day
  await ev(SET('winter', 9, 'clear')); const seen = {};
  for (let m = 0; m < 12; m++) { await ev(RUN(600)); const names = await ev('SR.NP.agents.filter(a => !a.hid || a.mode === "inside").map(a => a.dst).filter(Boolean)'); for (const n of names) seen[n] = (seen[n] || 0) + 1; }
  const keys = Object.keys(seen), has = re => keys.some(k => re.test(k));
  check('visitors go to cafés and restaurants', has(/Café|Bergstube|Gipfel/), keys.length);
  check('visitors go to shops', has(/Rental|Gifts|Bakery|Outdoor|Ice Cream|Tourist/), keys.length);
  check('visitors go to the hotels', has(/Hotel/), keys.length);
  check('visitors ride the lifts', has(/Gondola|Chair/), keys.length);
  check('visitors go to viewpoints, the lake and the ice rink', has(/Viewpoint|Terrace/) && has(/Lake|rink|Plaza|Forest/), keys.length);
  check('a rich set of destinations is used (at least 14 different ones in 12 minutes)', keys.length >= 14, { n: keys.length, keys: keys.slice(0, 30) });
  // ---- activities follow the clock
  await ev(SET('winter', 23, 'clear')); await ev(RUN(1200)); const nightShop = await ev('SR.NP.agents.filter(a => a.mode === "inside" && a.step && a.step.act === "shop").length');
  check('nobody goes shopping at 23:00 (shops are closed)', nightShop === 0, nightShop);
  await ev(SET('winter', 12, 'clear')); let shopping = 0; for (let m = 0; m < 6; m++) { await ev(RUN(600)); shopping += await ev('SR.NP.agents.filter(a => (a.mode === "inside" || a.mode === "walk") && a.step && a.step.act === "shop").length'); }
  check('people go shopping at midday', shopping > 0, shopping);
});
// ---- determinism: two fresh pages, the same steps, the same positions
const run = async () => { let h = 0; await withChrome(800, 500, async ({ base, send, ev }) => { await boot(send, ev, base, 'summer'); await ev(SET('summer', 14, 'clear')); h = await ev(`(() => { for (let i = 0; i < 1800; i++) { SR.LI.update(0.1, SR.G.t += 0.1); SR.NP.update(0.1, SR.getCtx()); } let hs = 2166136261; for (const a of SR.NP.agents) { hs = Math.imul(hs ^ Math.round(a.x * 10), 16777619) >>> 0; hs = Math.imul(hs ^ Math.round(a.z * 10), 16777619) >>> 0; } return hs; })()`, true); }, { gl: true }); return h; };
const h1 = await run(), h2 = await run(); check('deterministic: two fresh runs end with identical positions', h1 === h2 && h1 !== 0, { h1, h2 });
console.log(fails.length ? fails.length + ' FAILED' : 'ALL CHECKS PASSED'); process.exit(fails.length ? 1 : 0);
