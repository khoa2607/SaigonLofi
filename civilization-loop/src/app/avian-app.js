// The Crested Teal experience inside the one Civilization Loop application (C1c). It runs on the SAME page, HUD, controls, camera and menu as the Human experience (index.html):
// the same plates, the same buttons and shortcuts, the same save indicator, chronicle, timeline and "new world" flow. Only the content differs: this civilization's population,
// its own resources (forage, fibre, twig, cable), its own progression plateaus (the track under the HUD has as many steps as the species has plateaus) and its own structures.
// The page owns the clock, the controls and persistence; the simulation advances at a fixed rate independent of the frame rate, only while the page is open.
import { createCivWorld, stepCivWorld, snapshotCivWorld, restoreCivWorld, civHash } from '../civ/world.js';
import { createAvianRenderer } from './avian-render.js';
import { openCivStore } from './app-store.js';
import { totalPop } from '../core/model.js';
const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), app = window.CL_APP;
const SPEEDS = { 0: 0, 1: 2, 2: 8, 3: 30 };   // simulated months per real second: the same speeds as the Human experience
const AUTOSAVE_MS = 15000, CODEC = { snapshot: snapshotCivWorld, restore: restoreCivWorld, hash: civHash };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
let S = null, speed = 1, acc = 0, last = performance.now(), dirty = false, hudKey = '', mode = 'living', store = null, lastSave = 0, saveState = { kind: 'idle', at: 0, msg: '' }, chronSeen = 0, R = null, diagAt = 0;
const canvas = $('world');
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function toast(t, title, ms) { const e = $('toast'); e.innerHTML = (title ? `<b>${esc(title)}</b>` : '') + esc(t); e.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('show'), ms || (title ? 5200 : 2600)); }
const worldYear = () => Math.floor(S.t / 12) + 1;
const plateauOf = () => S.P.plateaus.find(p => p.id === S.civ.plateau);

// ---- the shared shell: labels that belong to the species, everything else is the same markup as the Human experience
document.title = 'Civilization Loop';
$('world').setAttribute('aria-label', 'An isometric pixel-art valley: a civilization of the Crested Teal builds nests, platforms and towers in the tree crowns');
const eraLbl = document.querySelector('.erarow .lbl'); if (eraLbl) eraLbl.textContent = 'Stage';
$('rFood').parentElement.firstChild.nodeValue = 'Forage '; $('rMat').parentElement.firstChild.nodeValue = 'Materials '; $('rK').parentElement.firstChild.nodeValue = 'Knowledge ';
$('eraTrack').title = 'The stages of this civilization'; $('stab').parentElement.title = 'Nourishment';
for (const id of ['bExport', 'bImport', 'fileIn']) { const e = $(id); if (e) e.classList.add('hidden'); }   // Human-engine files: this civilization is saved in the browser like any world, not exported
$('bHome').title = 'Centre on the settlement (H)';

// ---- persistence
function setSaveState(kind, msg) { saveState = { kind, at: Date.now(), msg: msg || '' }; renderSaveState(); }
function renderSaveState() {
  const el = $('saveSt'); if (!el) return; const t = new Date(saveState.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const txt = mode === 'preview' ? 'Preview world · not saved' : !store ? 'Saving unavailable' : saveState.kind === 'saving' ? 'Saving…' : saveState.kind === 'saved' ? `Saved ${t}` : saveState.kind === 'error' ? 'Save failed' : 'Not yet saved';
  el.textContent = txt; el.className = saveState.kind === 'error' || (!store && mode === 'living') ? 'bad' : mode !== 'living' ? 'dim' : '';
  el.title = saveState.msg || (mode === 'living' ? 'The world is saved in this browser (IndexedDB) and continues from here when you return.' : 'This world is not saved; your saved world is untouched.');
}
const viewState = () => ({ ...R.getView(), speed });
async function save(reason) {
  if (mode !== 'living' || !store || !S) return false; setSaveState('saving');
  try { await store.queue(() => S, viewState); lastSave = performance.now(); dirty = false; setSaveState('saved', `Last saved: ${reason || 'autosave'}`); return true; }
  catch (e) { setSaveState('error', `Could not save: ${e && e.message}`); console.error('save failed', e); return false; }
}
function begin(newS, view) {
  S = newS; mode = 'living'; $('seed').value = S.seed; chronSeen = S.civ.chronicle.length; hudKey = ''; if (R) R = null; R = createAvianRenderer(canvas, S);
  if (view) { R.setView(view); if (typeof view.speed === 'number') speed = view.speed; } else R.home(); setSpeed(speed); renderSaveState(); window.CL.R = R;
}

// ---- the modal (New World confirmation), the same dialog as the Human experience
function modal(html, buttons) {
  return new Promise(res => { const m = $('modal'); m.querySelector('.body').innerHTML = html; const row = m.querySelector('.btns'); row.innerHTML = '';
    for (const [label, val, cls] of buttons) { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = () => { m.classList.add('hidden'); res(val); }; row.appendChild(b); }
    m.classList.remove('hidden'); row.lastChild?.focus(); });
}
async function newWorld() {
  const seedIn = parseInt($('seed').value, 10), seed = Number.isFinite(seedIn) ? seedIn : (Math.random() * 1e6) | 0, next = app.speciesFor(seed);
  const cur = mode === 'living' ? `<p>Your current world — the ${esc(S.civ.name)} (${esc(S.P.species.name)}), ${esc(plateauOf().label)}, ${Math.floor(S.civ.t / 12).toLocaleString('en-US')} years old — will be replaced. The last save stays in the browser as a backup until the next autosave.</p>` : '<p>Your saved world is not open right now; starting a new world will replace it.</p>';
  const ok = await modal(`<h3>Start a new world?</h3>${cur}<p class="dim">New world seed: <b>${seed}</b></p>`, [['Cancel', false], ['Start a new world', true, 'warn']]);
  if (!ok) return;
  if (next.id !== 'avian') { await app.switchTo(seed); return; }   // the seed selects another species: that experience starts in a fresh page load
  speed = 1; begin(createCivWorld(seed, 'arboreal'), null); app.seed = seed; app.species = 'avian'; await app.record('avian', seed); await save('new world'); toast(`A flock of ${S.P.species.name} settles in the woodland.`, 'A new world begins');
}

// ---- boot: a URL preview, a world requested by the shell, or the saved world
async function boot() {
  try { store = openCivStore(await app.db(), CODEC); } catch (e) { store = null; setSaveState('error', `IndexedDB unavailable: ${e.message}`); }
  window.CL = { species: 'avian', get S() { return S; }, R: null, step: n => stepCivWorld(S, n), setSpeed, get speed() { return speed; }, hash: () => civHash(S), get mode() { return mode; }, save, get saveState() { return saveState; }, get store() { return store; }, newWorldConfirm: newWorld, frame: () => R.home(), overview: () => R.overview(), rate: () => SPEEDS[speed] || 0 };
  const seedQ = q.has('seed') ? (+q.get('seed') | 0) : null;
  if (app.preview) { begin(createCivWorld(seedQ ?? 7, 'arboreal'), null); mode = 'preview'; const warp = +(q.get('warp') || 0); if (warp) stepCivWorld(S, 12 * warp); chronSeen = S.civ.chronicle.length; R.home(); }
  else if (app.fresh) { begin(createCivWorld(app.seed ?? ((Math.random() * 1e6) | 0), 'arboreal'), null); await app.clearFresh(); await save('new world'); toast(`A flock of ${S.P.species.name} settles in the woodland.`, 'A new world begins'); }
  else {
    let r = { S: null, problems: [] }; if (store) { try { r = await store.load(); } catch (e) { r = { S: null, problems: [e.message] }; } }
    if (r.S) { begin(r.S, r.view); app.seed = S.seed; if (r.from === 'backup') toast(`The latest save could not be read (${r.problems.join('; ')}). The previous save has been restored.`, 'Save recovered', 9000); else toast(`${Math.floor(S.civ.t / 12).toLocaleString('en-US')} years · ${plateauOf().label}`, `Welcome back to the ${S.civ.name}`); }
    else { const seed = app.seed ?? ((Math.random() * 1e6) | 0); begin(createCivWorld(seed, 'arboreal'), null); app.seed = seed; await app.record('avian', seed); await save('first world'); }
  }
  window.CL.R = R; if (q.get('speed') !== null) speed = +q.get('speed'); if (q.get('time') !== null) R.setDayT(+q.get('time'));
  setSpeed(speed); renderSaveState(); updateHud(true); requestAnimationFrame(loop);
}

// ---- controls: the same buttons, the same shortcuts
const setSpeed = s => { const was = speed; speed = s; for (const [id, v] of [['bPause', 0], ['b1', 1], ['b2', 2], ['b3', 3]]) $(id).classList.toggle('on', v === s); if (s === 0 && was !== 0) save('paused'); };
$('bPause').onclick = () => setSpeed(0); $('b1').onclick = () => setSpeed(1); $('b2').onclick = () => setSpeed(2); $('b3').onclick = () => setSpeed(3);
$('zIn').onclick = () => R.zoom(1); $('zOut').onclick = () => R.zoom(-1); $('bHome').onclick = () => R.home();
const toggle = (id, btn) => { const el = $(id); el.classList.toggle('hidden'); $(btn).classList.toggle('on', !el.classList.contains('hidden')); document.body.classList.toggle('log', !$('log').classList.contains('hidden')); hudKey = ''; };
$('bLog').onclick = () => toggle('log', 'bLog'); $('bTl').onclick = () => toggle('timeline', 'bTl'); $('bMenu').onclick = () => toggle('menu', 'bMenu');
$('bFs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
$('bNew').onclick = () => newWorld();
$('bSave').onclick = async () => { if (mode !== 'living') { toast('This view is not saved; your saved world is untouched'); return; } if (await save('saved by hand')) toast('World saved'); else toast('Could not save'); };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || !$('modal').classList.contains('hidden')) return; const k = e.key;
  if (k === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); } else if (k === '1') setSpeed(1); else if (k === '2') setSpeed(2); else if (k === '3') setSpeed(3); else if (k === '0') setSpeed(0);
  else if (k === '+' || k === '=') R.zoom(1); else if (k === '-') R.zoom(-1);
  else if (k.toLowerCase() === 'l') $('bLog').click(); else if (k.toLowerCase() === 't') $('bTl').click(); else if (k.toLowerCase() === 'f') $('bFs').click(); else if (k.toLowerCase() === 'h') R.home(); else if (k.toLowerCase() === 'o') R.overview();
  else if (k === 'D' && e.shiftKey) $('diag').classList.toggle('hidden'); else if (k === 'Escape') $('inspect').classList.add('hidden');
});
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
canvas.addEventListener('pointermove', e => { if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); R.pan(dx, dy); drag.x = e.clientX; drag.y = e.clientY; } });
canvas.addEventListener('pointerup', e => { if (drag && drag.moved < 5) inspect(R.toTile(e.clientX, e.clientY)); drag = null; canvas.classList.remove('drag'); });
canvas.addEventListener('wheel', e => { e.preventDefault(); R.zoom(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY); }, { passive: false });
addEventListener('resize', () => R && R.resize());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save('page hidden'); else last = performance.now(); });
addEventListener('pagehide', () => save('page closed'));
if (q.has('diag')) $('diag').classList.remove('hidden');
function inspect(t) {   // what stands on a tile: a structure of this civilization, or the land
  const el = $('inspect'); if (!t) { el.classList.add('hidden'); return; } const x = Math.floor(t[0]), y = Math.floor(t[1]), L = [];
  const st = S.civ.structures.filter(s => Math.floor(s.x) === x && Math.floor(s.y) === y && !s.ruined).sort((a, b) => a.level - b.level);
  if (st.length) for (const s of st) L.push(`${s.kind[0].toUpperCase() + s.kind.slice(1)} (level ${s.level + 1})${s.done ? '' : ` — under construction ${Math.round(s.prog * 100)}%`}${s.done && s.cond < 0.5 ? ' — weathered' : ''}`);
  else { const w = S.world, k = y * 80 + x, tree = w.crown[k]; L.push(w.cls[k] === 2 || w.cls[k] === 3 ? 'Water' : tree ? `Woodland: ${['', 'young trees', 'trees', 'old trees'][tree]}` : w.cls[k] === 1 ? 'Mountain slope' : 'Open ground'); }
  el.innerHTML = '<h4>What stands here</h4>' + L.map((l, i) => `<p${i === 0 ? ' style="color:var(--accent)"' : ''}>${esc(l)}</p>`).join(''); el.classList.remove('hidden');
}

// ---- HUD: the same plate as the Human experience, filled with this civilization's own content
const fmt = n => { n = Math.round(n); return n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'k' : String(n); };
function updateHud(force) {
  const c = S.civ, P = S.P, pl = plateauOf(), n = totalPop(c), done = c.structures.filter(s => s.done && !s.ruined).length;
  const key = JSON.stringify([worldYear(), Math.floor((S.t % 12) / 3), Math.round(n), c.plateau, Math.round(c.K), c.stock.forage | 0, c.stock.fibre | 0, c.chronicle.length, done, mode, $('log').classList.contains('hidden'), $('timeline').classList.contains('hidden')]);
  if (key === hudKey && !force) return; hudKey = key;
  $('wy').textContent = `World Year ${worldYear().toLocaleString('en-US')}`;
  $('civ').textContent = `Generation I · The ${c.name}`; $('civ').title = P.species.name;
  $('era').textContent = pl.label; const yrs = Math.floor(c.t / 12);
  $('age').textContent = `This flock: ${yrs.toLocaleString('en-US')} ${yrs === 1 ? 'year' : 'years'} · ${P.species.name}`;
  $('sub').textContent = SEASON_NAMES[Math.floor((S.t % 12) / 3)];
  $('pop').textContent = Math.round(n).toLocaleString('en-US'); $('stage').textContent = `${done} ${done === 1 ? 'structure' : 'structures'}`;
  $('rFood').textContent = fmt(c.stock.forage); $('rMat').textContent = fmt(c.stock.fibre + c.stock.twig + c.stock.cable) + (c.stock.lumen > 0.5 ? ' · Light ' + fmt(c.stock.lumen) : ''); $('rK').textContent = fmt(c.K);
  const sat = c.sat.forage === undefined ? 1 : c.sat.forage, sb = $('stab'); sb.style.width = Math.round(sat * 100) + '%'; sb.style.background = sat > 0.6 ? 'var(--ok)' : sat > 0.35 ? 'var(--accent)' : 'var(--bad)';
  const track = $('eraTrack'); while (track.children.length < P.plateaus.length) track.appendChild(document.createElement('span')); while (track.children.length > P.plateaus.length) track.lastChild.remove();
  const ci = P.plateaus.indexOf(pl), dead = c.status !== 'living'; [...track.children].forEach((el, i) => { el.className = dead ? '' : i < ci ? 'on' : i === ci ? 'now' : ''; el.title = P.plateaus[i].label; });
  if (!$('log').classList.contains('hidden')) {
    $('ruins').textContent = c.stats.ruined ? `${c.stats.ruined} ruins` : ''; const ul = $('events'); ul.innerHTML = '';
    for (const e of c.chronicle.slice(-60).reverse()) { const li = document.createElement('li'); li.className = e.kind === 'plateau' ? 'era' : e.kind === 'collapse' ? 'end' : e.kind === 'regress' || e.kind === 'ruin' ? 'bad' : e.kind; li.innerHTML = `<b title="World age in years">yr ${Math.floor(e.t / 12) + 1}</b>${esc(e.text)}`; ul.appendChild(li); }
  }
  if (!$('timeline').classList.contains('hidden')) timeline();
  renderSaveState();
}
const PL_COL = ['#a07a4a', '#c8a04c', '#6a9ac8', '#4ab0e0', '#e040c0'];
function timeline() {   // population over the years, coloured by plateau
  const cv = $('tl'), g = cv.getContext('2d'), h = S.civ.hist, w = cv.width, ht = cv.height; g.clearRect(0, 0, w, ht); if (h.length < 2) return;
  const x = i => i / (h.length - 1) * (w - 2) + 1; for (let i = 1; i < h.length; i++) { g.fillStyle = PL_COL[h[i][2]] || '#888'; g.globalAlpha = 0.55; g.fillRect(x(i - 1), ht - 10, x(i) - x(i - 1) + 1, 8); }
  g.globalAlpha = 1; const max = Math.max(20, ...h.map(p => p[1])), y = v => ht - 14 - Math.sqrt(v / max) * (ht - 18);
  g.strokeStyle = '#f0c46a'; g.lineWidth = 1.5; g.beginPath(); h.forEach((p, i) => i ? g.lineTo(x(i), y(p[1])) : g.moveTo(x(i), y(p[1]))); g.stroke();
  g.fillStyle = '#b8ad96'; g.font = '10px monospace'; g.fillText(`year ${Math.floor(h[0][0] / 12) + 1}`, 2, 10); const t = `year ${Math.floor(h[h.length - 1][0] / 12) + 1}`; g.fillText(t, w - g.measureText(t).width - 2, 10);
}
// a calm notice only when the civilization changes stage, regresses or ends: never a stream of notifications
function announce() { const c = S.civ.chronicle; for (; chronSeen < c.length; chronSeen++) { const e = c[chronSeen]; if (e.kind === 'plateau') { toast(e.text, `A new stage: ${plateauOf().label}`); save('new stage'); } else if (e.kind === 'regress' || e.kind === 'collapse') { toast(e.text); save(e.kind); } } }

// ---- main loop: fixed simulation steps independent of the frame rate; the picture is redrawn every frame
function loop(now) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now; const rate = SPEEDS[speed] || 0; acc += dt * rate; let steps = 0;
  while (acc >= 1 && steps < 40) { stepCivWorld(S, 1); acc -= 1; steps++; dirty = true; } if (steps === 40) acc = 0; if (steps) announce();
  R.update(dt); R.draw(q.has('freeze') ? 0 : now / 1000); updateHud(); updateDiag(now);
  if (mode === 'living' && now - lastSave > AUTOSAVE_MS && (dirty || now - lastSave > AUTOSAVE_MS * 4)) { lastSave = now; save('autosave'); }
  requestAnimationFrame(loop);
}
function updateDiag(now) {
  if (now - diagAt < 400 || $('diag').classList.contains('hidden')) return; diagAt = now; const c = S.civ, d = R.stats().civ;
  $('diag').textContent = `DEVELOPER DIAGNOSTICS (Shift+D)\nworld year ${worldYear()} · tick ${S.t} · seed ${S.seed} · species ${S.P.species.name} (${S.P.id})\ncivilization ${c.name} · ${c.plateau} · pop ${Math.round(totalPop(c))} · knowledge ${Math.round(c.K)}\nstructures ${c.structures.filter(x => x.done && !x.ruined).length} · links ${c.links.filter(x => x.done && !x.ruined).length}\nstock ${JSON.stringify(Object.fromEntries(Object.entries(c.stock).map(([k, v]) => [k, Math.round(v)])))}\nfolk drawn ${d.folkDrawn} · flights ${d.flights} · speed ${speed} (${SPEEDS[speed]} months/s)\nstate hash ${civHash(S)}`;
}
boot().catch(e => { console.error(e); toast('Could not start: ' + e.message); });
