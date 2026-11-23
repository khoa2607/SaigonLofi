// Page for the evolutionary world (evo.html, launched with index.html?world=evolutionary). Owns the wall clock, the controls, persistence and the hidden developer tools.
// The simulation advances in whole monthly ticks at a rate set by the page (2 months per real second; Shift+T multiplies it by ~11 for developers). The rate changes how
// many ticks run per second, never what a tick does. The renderer only reads the world.
import { createEvoWorld, stepEvo, stateHash, summary, worldYear, worldSeason } from './sim.js';
import { MONTHS_PER_SECOND, DEV_MULTIPLIER, SEASON_NAMES } from './clock.js';
import { openEvoStore } from './store.js';
import { createRenderer } from './render.js';
import { createCivWorld, stepCivWorld, snapshotCivWorld, restoreCivWorld, civHash } from '../civ/world.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
let S = null, store = null, paused = false, dev = false, acc = 0, last = performance.now(), dirty = false, lastSave = 0, hudKey = '', saveMsg = '', mode = 'living', R = null, diagAt = 0;
const canvas = $('world');
// ?civ[=profile] runs the evolutionary world WITH a civilization (default profile: the arboreal species). Its saves use their own record keys; the natural world is unchanged.
const civId = q.has('civ') ? (q.get('civ') || 'arboreal') : null;
const CIVCODEC = { slot: 'civ-', snapshot: snapshotCivWorld, restore: restoreCivWorld, hash: civHash };
const stepW = n => (civId ? stepCivWorld(S, n) : stepEvo(S, n)), hashW = () => (civId ? civHash(S) : stateHash(S));
let chronSeen = 0;
const toast = (t, ms = 3500) => { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('show'), ms); };
const rate = () => (paused ? 0 : MONTHS_PER_SECOND * (dev ? DEV_MULTIPLIER : 1));

function view() { return R ? R.getView() : null; }
async function save(why) {
  if (mode !== 'living' || !store || !S) return; try { await store.queue(() => S, view); dirty = false; lastSave = performance.now(); saveMsg = 'saved'; } catch (e) { saveMsg = 'save failed: ' + e.message; console.error(e); }
}

async function boot() {
  try { store = await openEvoStore(civId ? CIVCODEC : undefined); } catch (e) { store = null; console.warn('evolutionary store unavailable:', e.message); }
  const reqSeed = q.get('seed') !== null ? (+q.get('seed') | 0) : null;
  let loaded = null; if (store && !q.has('new') && q.get('preview') === null) { try { loaded = await store.load(); } catch (e) { loaded = null; } }
  if (loaded && loaded.S && (reqSeed === null || reqSeed === loaded.S.seed)) { S = loaded.S; if (loaded.from === 'backup') toast('The latest save could not be read; the previous save was restored.', 7000); }
  else {
    const seed = reqSeed !== null ? reqSeed : ((Math.random() * 1e9) | 0);
    // a requested seed that differs from a saved world is a PREVIEW: it never replaces the saved world
    mode = (loaded && loaded.S && reqSeed !== null) || q.has('preview') ? 'preview' : 'living';
    S = civId ? createCivWorld(seed, civId) : createEvoWorld(seed);
  }
  if (q.has('warp')) stepW(12 * (+q.get('warp') | 0));
  if (S.civ) chronSeen = S.civ.chronicle.length;
  R = createRenderer(canvas, S); window.EVO = api();
  if (loaded && loaded.view && mode === 'living') R.setView(loaded.view); else R.home();
  paused = q.get('paused') !== null || q.get('speed') === '0'; $('bPause').classList.toggle('on', paused); $('bPause').textContent = paused ? 'Resume' : 'Pause';
  if (q.has('time')) R.setDayT(+q.get('time'));
  $('loading').classList.add('hidden'); if (mode === 'living') save('first'); requestAnimationFrame(loop);
}
function loop(now) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  acc += dt * rate(); let steps = 0; while (acc >= 1 && steps < 60) { stepW(1); acc -= 1; steps++; dirty = true; } if (steps === 60) acc = 0;
  R.update(dt, steps); R.draw(now / 1000); civNotes();
  hud(); if (!$('diag').classList.contains('hidden')) diagnostics(now);
  if (mode === 'living' && dirty && now - lastSave > 20000) { lastSave = now; save('autosave'); }
  requestAnimationFrame(loop);
}
// a calm notice only when the civilization changes plateau, regresses or ends (never a stream of notifications)
function civNotes() { if (!S.civ) return; const c = S.civ.chronicle; for (; chronSeen < c.length; chronSeen++) { const e = c[chronSeen]; if (e.kind === 'plateau' || e.kind === 'regress' || e.kind === 'collapse') toast(e.text, 7000); } }
function plateauLabel() { const p = S.P.plateaus.find(x => x.id === S.civ.plateau); return p ? (p.label || p.id) : ''; }
function hud() {
  const key = worldYear(S) + '.' + worldSeason(S) + '.' + paused + (S.civ ? '.' + S.civ.plateau : ''); if (key === hudKey) return; hudKey = key;
  $('wy').textContent = `World Year ${worldYear(S).toLocaleString('en-US')}`; $('sub').textContent = SEASON_NAMES[worldSeason(S)] + (S.civ ? ` · ${S.civ.name} · ${plateauLabel()}` : '') + (mode === 'preview' ? ' · preview (not saved)' : '') + (paused ? ' · paused' : '');
}
// ---- developer diagnostics (hidden: Shift+D or ?diag): tells an empty world from an invisible one
function diagnostics(now) {
  if (now - diagAt < 400) return; diagAt = now; const sm = summary(S), d = R.stats();
  $('diag').textContent = `DEVELOPER DIAGNOSTICS (Shift+D)\nworld year ${sm.year} · month ${sm.month} · tick ${sm.tick} · seed ${S.seed}\nspeed ${rate()} ticks/s${dev ? ' (developer x' + DEV_MULTIPLIER + ')' : ''} · ${paused ? 'paused' : 'running'} · mode ${mode}\n`
    + (S.civ ? `civilization ${S.civ.name} (${S.P.id}) · plateau ${S.civ.plateau} · pop ${Math.round(S.civ.pop.adult + S.civ.pop.juv)} · K ${Math.round(S.civ.K)} · structures ${S.civ.structures.filter(x => x.done && !x.ruined).length} · links ${S.civ.links.filter(x => x.done && !x.ruined).length}
stock ${JSON.stringify(Object.fromEntries(Object.entries(S.civ.stock).map(([k, v]) => [k, Math.round(v)])))} · folk drawn ${d.civ ? d.civ.folkDrawn : 0} · flights ${d.civ ? d.civ.flights : 0}
` : '') + `species present ${sm.speciesPresent}/${sm.species.length} · animal biomass ${Math.round(sm.A)} · plant ${Math.round(sm.P)}\nvisible animals ${d.agents} (drawn ${d.drawn}) · interactions seen ${d.feeds} feeds, ${d.kills} kills\nrain ${d.rain.toFixed(2)} · day ${d.dayT.toFixed(2)} · tile ops ${d.ops}\nstate hash ${hashW()} · save: ${saveMsg || '-'}`;
}
// ---- controls
function setPaused(p) { paused = p; $('bPause').classList.toggle('on', paused); $('bPause').textContent = paused ? 'Resume' : 'Pause'; hudKey = ''; if (paused) save('paused'); }
$('bPause').onclick = () => setPaused(!paused); $('zIn').onclick = () => R.zoom(1); $('zOut').onclick = () => R.zoom(-1); $('bHome').onclick = () => R.home();
$('bFs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
addEventListener('keydown', e => {
  const k = e.key;
  if (k === ' ') { e.preventDefault(); setPaused(!paused); }
  else if (k === 'T' && e.shiftKey) { dev = !dev; toast(dev ? 'developer acceleration on' : 'developer acceleration off', 1500); }   // hidden developer-only acceleration
  else if (k === 'D' && e.shiftKey) $('diag').classList.toggle('hidden');
  else if (k === '+' || k === '=') R.zoom(1); else if (k === '-') R.zoom(-1); else if (k.toLowerCase() === 'h') R.home(); else if (k.toLowerCase() === 'f') $('bFs').click();
});
let drag = null, idleT = 0;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
canvas.addEventListener('pointermove', e => { if (drag) { R.pan(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; } });
canvas.addEventListener('pointerup', () => { drag = null; canvas.classList.remove('drag'); });
canvas.addEventListener('wheel', e => { e.preventDefault(); R.zoom(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY); }, { passive: false });
addEventListener('resize', () => R && R.resize());
addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add('idle'), 4000); });   // the bar fades when unused
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save('hidden'); });
addEventListener('pagehide', () => save('closed'));
if (q.has('diag')) $('diag').classList.remove('hidden');
const api = () => ({ get S() { return S; }, R, step: n => stepW(n), hash: () => hashW(), summary: () => summary(S), get paused() { return paused; }, setPaused, get dev() { return dev; }, get mode() { return mode; }, save, store: () => store, rate });
boot().catch(e => { $('loading').textContent = 'Could not start: ' + e.message; console.error(e); });
