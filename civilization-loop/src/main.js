// Page: owns the clock, the controls, the HUD and the world's persistence. The simulation advances on a fixed step independent of the
// frame rate, only while the page is open (Living World, DECISIONS.md D-020): closing the page pauses the world; opening it again
// resumes from exactly the saved state. Nothing is simulated for the time the page was closed.
import { createSim, step, summary, serialize, deserialize, describeTile, runYears, developTo, stateHash } from './sim.js';
import { createRenderer } from './render.js';
import { N } from './world.js';
import { ERAS, ROMAN } from './eras.js';
import { openStore, legacySaves, download, validate } from './store.js';
import { bucketOf, BUCKET_NAMES } from './life.js';
import { crowdStats } from './people.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
const SPEEDS = { 0: 0, 1: 2, 2: 8, 3: 30 };                         // simulated months per real second
export const SHOWCASE_SEED = 10;                                    // a world whose first civilization reaches the cyberpunk era (tests/sim.test.mjs)
const AUTOSAVE_MS = 15000;
let S = null, speed = 1, acc = 0, last = performance.now(), dirty = false, hud = '', lastEra = -1, lastLog = 0;
let mode = 'living';            // 'living' (the saved world) | 'preview' (from URL parameters, never saved) | 'showcase' (developer stage view, never saved)
let store = null, lastSave = 0, saveState = { kind: 'idle', at: 0, msg: '' };
const canvas = $('world'), R = createRenderer(canvas);
function toast(t, title, ms) { const e = $('toast'); e.innerHTML = (title ? `<b>${title}</b>` : '') + t; e.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('show'), ms || (title ? 5200 : 2600)); }

// framing per stage: zoom and how far to lift the camera so the skyline is not cut off
const FRAME = [[3, 10], [3, 16], [3, 34], [2, 44], [2, 54], [2, 125], [2, 185]];
function frame(e = S.era) {
  const [s, lift] = FRAME[Math.max(0, e)]; R.setScaleNow(q.get('scale') ? +q.get('scale') : (innerWidth < 900 ? Math.max(1, s - 1) : s));
  let c = { x: S.world.cave.x + 1, y: S.world.cave.y + 4 };
  if (e >= 1) { let sx = 0, sy = 0, n = 0; for (const b of S.buildings) if (b.done && !b.ruined && b.type !== 'farm') { const w = b.w * b.d; sx += (b.x + b.w / 2) * w; sy += (b.y + b.d / 2) * w; n += w; } if (n) c = { x: sx / n, y: sy / n }; }
  R.centerOn(c.x, c.y, lift);
}
function overview() { R.setScaleNow(innerWidth >= 1800 ? 1 : 0.5); R.centerOn(N / 2, N / 2 + 4, 30); }
const viewState = () => ({ cam: { x: R.cam.x, y: R.cam.y }, scale: R.scale, speed, dayT: R.dayT, played: R.played ? [...R.played].slice(-60) : [] });
function applyView(v) {
  if (!v) { frame(); return; }
  if (v.scale) R.setScaleNow(v.scale); if (v.cam) { R.cam.x = v.cam.x; R.cam.y = v.cam.y; }
  if (typeof v.dayT === 'number') R.setDayT(v.dayT);
  if (Array.isArray(v.played)) R.played = new Set(v.played);
  if (typeof v.speed === 'number') speed = v.speed;   // a paused world stays paused
}

// ---- persistence (IndexedDB; see store.js)
function setSaveState(kind, msg) { saveState = { kind, at: Date.now(), msg: msg || '' }; renderSaveState(); }
function renderSaveState() {
  const el = $('saveSt'); if (!el) return;
  const t = new Date(saveState.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const txt = mode === 'showcase' ? 'Developer view · not saved' : mode === 'preview' ? 'Preview world · not saved' : !store ? 'Saving unavailable' :
    saveState.kind === 'saving' ? 'Saving…' : saveState.kind === 'saved' ? `Saved ${t}` : saveState.kind === 'error' ? 'Save failed' : 'Not yet saved';
  el.textContent = txt; el.className = saveState.kind === 'error' || (!store && mode === 'living') ? 'bad' : mode !== 'living' ? 'dim' : '';
  el.title = saveState.msg || (mode === 'living' ? 'The world is saved in this browser (IndexedDB) and continues from here when you return.' : 'This world is not saved; your saved world is untouched.');
}
async function save(reason) {
  if (mode !== 'living' || !store || !S) return false;
  setSaveState('saving');
  try { await store.queue(() => S, viewState); lastSave = performance.now(); dirty = false; setSaveState('saved', `Last saved: ${reason || 'autosave'}`); return true; }
  catch (e) { setSaveState('error', `Could not save: ${e && e.message}`); console.error('save failed', e); return false; }
}
function startLiving(newS, view) { S = newS; mode = 'living'; $('seed').value = S.seed; lastEra = S.era; lastLog = S.log.length; R.bakeKey = ''; R.played = new Set(); applyView(view); setSpeed(speed); hud = ''; renderSaveState(); }

// ---- the modal (New World confirmation, recovery, notices)
function modal(html, buttons) {
  return new Promise(res => {
    const m = $('modal'); m.querySelector('.body').innerHTML = html; const row = m.querySelector('.btns'); row.innerHTML = '';
    for (const [label, val, cls] of buttons) { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = () => { m.classList.add('hidden'); res(val); }; row.appendChild(b); }
    m.classList.remove('hidden'); row.lastChild?.focus();
  });
}
async function newWorld() {
  const s = summary(S), seedIn = parseInt($('seed').value, 10), seed = Number.isFinite(seedIn) ? seedIn : (Math.random() * 1e6) | 0;
  const cur = mode === 'living' ? `<p>Your current world — the ${s.civName} (civilization ${ROMAN[s.civ] || s.civ}), ${S.civ.status === 'gap' ? 'an abandoned valley' : `${ERAS[s.era].name}, ${s.civAge.toLocaleString('en-US')} years old`} — will be replaced. The last save stays in the browser as a backup until the next autosave.</p>` : '<p>Your saved world is not open right now; starting a new world will replace it.</p>';
  const ok = await modal(`<h3>Start a new world?</h3>${cur}<p class="dim">New world seed: <b>${seed}</b></p>`, [['Cancel', false], ['Start a new world', true, 'warn']]);
  if (!ok) return;
  if (window.CL_APP && window.CL_APP.speciesFor(seed).id !== 'human') { await window.CL_APP.switchTo(seed); return; }   // the seed selects another civilization species: that experience starts in a fresh page load
  speed = 1; startLiving(createSim(seed), null); if (window.CL_APP) { window.CL_APP.species = 'human'; window.CL_APP.seed = seed; window.CL_APP.record('human', seed); } R.sel = null; $('inspect').classList.add('hidden');
  await save('new world'); toast(`The ${S.civ.name} shelter in a cave above the river.`, 'A new world begins');
}

// ---- boot: a requested stage, a URL preview, or the saved world (or a new one when there is none)
const reqSeed = q.get('seed') !== null ? +q.get('seed') : null, reqEra = q.get('era') !== null ? clampI(+q.get('era') - 1, 0, 6) : null;
function clampI(v, a, b) { return Math.max(a, Math.min(b, v | 0)); }
let showGen = Math.max(1, Math.min(60, +(q.get('gen') || 1) | 0));   // developer view: which civilization generation's city to build (same land, its own plan)
function showcase(era) { S = createSim(SHOWCASE_SEED); developTo(S, era, { gen: showGen }); mode = 'showcase'; $('seed').value = SHOWCASE_SEED; lastEra = S.era; lastLog = S.log.length; R.bakeKey = ''; frame(era); hud = ''; renderSaveState(); toast(ERAS[era].sub, `Stage ${era + 1}: ${ERAS[era].name}`); }
async function backToSaved() {
  if (!store) return; const r = await store.load();
  if (r.S) { startLiving(r.S, r.view); toast('Back to your saved world'); } else toast('No saved world yet');
}
async function boot() {
  try { store = await openStore(); } catch (e) { store = null; setSaveState('error', `IndexedDB unavailable: ${e.message}`); }
  if (window.CL_APP && window.CL_APP.fresh && reqEra === null && reqSeed === null && !q.has('new') && !q.has('warp')) {   // the shell started a NEW world and its seed selected the Human civilization
    startLiving(createSim(window.CL_APP.seed ?? SHOWCASE_SEED), null); await save('new world'); await window.CL_APP.clearFresh(); toast(`The ${S.civ.name} shelter in a cave above the river.`, 'A new world begins');
  }
  else if (reqEra !== null) { showcase(reqEra); speed = 0; }
  else if (q.has('new') || reqSeed !== null || q.has('warp')) {
    mode = 'preview'; S = createSim(reqSeed ?? 7); $('seed').value = S.seed; const warp = +(q.get('warp') || 0); if (warp) runYears(S, warp); lastEra = S.era; lastLog = S.log.length; frame();
  } else {
    let r = { S: null, problems: [] }; if (store) { try { r = await store.load(); } catch (e) { r = { S: null, problems: [e.message] }; } }
    if (r.S) {
      startLiving(r.S, r.view);
      if (r.from === 'backup') toast(`The latest save could not be read (${r.problems.join('; ')}). It has been kept aside, and the previous save has been restored.`, 'Save recovered', 9000);
      else toast(`Civilization age ${summary(S).civAge.toLocaleString('en-US')} years · ${S.civ.status === 'gap' ? 'an abandoned valley' : ERAS[S.era].name}`, `Welcome back to the ${S.civ.name}`);
    } else if (r.problems.length) {
      startLiving(createSim(7), null); mode = 'preview'; speed = 0; renderSaveState();
      const choice = await modal(`<h3>Your saved world could not be read</h3><p>${r.problems.map(esc).join('<br>')}</p><p>The damaged save has been kept aside in this browser (nothing was deleted). You can export it for inspection, or start a new world.</p>`, [['Export the damaged save', 'export'], ['Start a new world', 'new', 'warn']]);
      if (choice === 'export') { await exportQuarantine(); }
      speed = 1; startLiving(createSim((Math.random() * 1e6) | 0), null); await save('new world after recovery');
    } else {
      startLiving(createSim(window.CL_APP && window.CL_APP.seed != null ? window.CL_APP.seed : SHOWCASE_SEED), null); await save('first world');   // the first world: a valley whose first people thrive
      const legacy = legacySaves(); let noticed = false; try { noticed = localStorage.getItem('civilization-loop-legacy-noticed') === '1'; } catch (e) { }
      if (legacy.length && !noticed) {
        const c = await modal(`<h3>A world from the earlier prototype was found</h3><p>It was saved on the old 64×64 valley and cannot continue on the new coastal map. It has been kept exactly as it was in this browser; you can export it as a file.</p>`, [['Export it', 'export'], ['OK', 'ok']]);
        if (c === 'export') for (const l of legacy) download(`${l.key}.json`, l.text);
        try { localStorage.setItem('civilization-loop-legacy-noticed', '1'); } catch (e) { }
      }
    }
  }
  if (q.get('speed') !== null) speed = +q.get('speed');
  if (q.get('time') !== null) R.setDayT(+q.get('time'));
  setSpeed(speed); renderSaveState(); updateHud(true);
  requestAnimationFrame(loop);
}
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
async function exportQuarantine() { if (!store) return; const keys = await store.listQuarantine(); for (const k of keys.slice(-3)) { const r = await store.getQuarantine(k); try { download(`${k}.json`, JSON.stringify(r, (key, v) => ArrayBuffer.isView(v) ? Array.from(v) : v)); } catch (e) { } } }

const frozen = q.has('freeze');   // tests and screenshots: a fixed time of day
if (q.has('dev')) $('dev').classList.remove('hidden');
if (q.has('diag')) $('diag').classList.remove('hidden');

// ---- controls
const setSpeed = s => { const was = speed; speed = s; for (const [id, v] of [['bPause', 0], ['b1', 1], ['b2', 2], ['b3', 3]]) $(id).classList.toggle('on', v === s); if (s === 0 && was !== 0) save('paused'); };
$('bPause').onclick = () => setSpeed(0); $('b1').onclick = () => setSpeed(1); $('b2').onclick = () => setSpeed(2); $('b3').onclick = () => setSpeed(3);
$('zIn').onclick = () => R.setScale(R.scale + 1); $('zOut').onclick = () => R.setScale(R.scale - 1); $('bHome').onclick = () => frame();
const toggle = (id, btn) => { const el = $(id); el.classList.toggle('hidden'); $(btn).classList.toggle('on', !el.classList.contains('hidden')); document.body.classList.toggle('log', !$('log').classList.contains('hidden')); hud = ''; };
$('bLog').onclick = () => toggle('log', 'bLog'); $('bTl').onclick = () => toggle('timeline', 'bTl'); $('bMenu').onclick = () => toggle('menu', 'bMenu');
$('bFs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
$('bNew').onclick = () => newWorld();
$('bSave').onclick = async () => { if (mode !== 'living') { toast('This view is not saved; your saved world is untouched'); return; } if (await save('saved by hand')) toast('World saved'); else toast('Could not save'); };
$('bExport').onclick = () => { download(`civilization-loop-${S.civ.name}-age${summary(S).civAge}.json`, serialize(S)); };
$('bImport').onclick = () => $('fileIn').click();
$('fileIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let nS; try { nS = deserialize(await f.text()); } catch (err) { await modal(`<h3>This file cannot be loaded</h3><p>${esc(err.message)}</p>`, [['OK', 0]]); return; }
  const ok = await modal(`<h3>Replace your world with the imported one?</h3><p>The imported world: the ${esc(nS.civ.name || '')} (civilization ${nS.civ.n}), ${ERAS[nS.era].name}, world age ${nS.year - 1} years. Your current world stays in the browser as a backup until the next autosave.</p>`, [['Cancel', false], ['Replace', true, 'warn']]);
  if (ok) { startLiving(nS, null); await save('imported'); toast('World imported'); }
};
$('bBack').onclick = () => backToSaved();
ERAS.forEach((e, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.title = e.name; b.dataset.e = i; b.onclick = () => showcase(i); $('dev').insertBefore(b, $('bBack')); });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || !$('modal').classList.contains('hidden')) return; const k = e.key;
  if (e.shiftKey && e.code === 'KeyG') { showGen = showGen % 10 + 1; showcase(S.era); toast(`Developer view: generation ${showGen} on the same land`); return; }
  if (e.shiftKey && /^Digit[1-7]$/.test(e.code)) { showcase(+e.code.slice(5) - 1); return; }
  if (k === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); } else if (k === '1') setSpeed(1); else if (k === '2') setSpeed(2); else if (k === '3') setSpeed(3); else if (k === '0') setSpeed(0);
  else if (k === '+' || k === '=') R.setScale(R.scale + 1); else if (k === '-') R.setScale(R.scale - 1);
  else if (k.toLowerCase() === 'l') $('bLog').click(); else if (k.toLowerCase() === 't') $('bTl').click(); else if (k.toLowerCase() === 'f') $('bFs').click(); else if (k.toLowerCase() === 'h') frame(); else if (k.toLowerCase() === 'o') overview();
  else if (k === 'D' && e.shiftKey) $('diag').classList.toggle('hidden');
  else if (k === '`') $('dev').classList.toggle('hidden'); else if (k === 'Escape') { R.sel = null; $('inspect').classList.add('hidden'); }
});
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
canvas.addEventListener('pointermove', e => { if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); R.pan(dx, dy); drag.x = e.clientX; drag.y = e.clientY; } else R.hover = R.toTile(e.clientX, e.clientY); });
canvas.addEventListener('pointerup', e => { if (drag && drag.moved < 5) inspect(R.toTile(e.clientX, e.clientY)); drag = null; canvas.classList.remove('drag'); });
canvas.addEventListener('wheel', e => { e.preventDefault(); R.setScale(R.scale + (e.deltaY < 0 ? 1 : -1), e.clientX, e.clientY); }, { passive: false });
addEventListener('resize', () => R.resize());
// save when the page is hidden or closed (best effort: the world has already been saved periodically)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save('page hidden'); else last = performance.now(); });
addEventListener('pagehide', () => save('page closed'));
function inspect(t) {
  const el = $('inspect'); R.sel = t; if (!t) { el.classList.add('hidden'); return; }
  const L = describeTile(S, t.x, t.y); el.innerHTML = '<h4>What this land remembers</h4>' + L.map((l, i) => `<p${i === 0 ? ' style="color:var(--accent)"' : ''}>${l}</p>`).join(''); el.classList.remove('hidden');
}

// ---- HUD (compact: the world is the attraction). Civilization age and era are separate things: the age counts the years this
// people has lived in the valley; the era is its technology and architecture. Neither is a calendar year.
const fmt = n => n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'k' : String(n);
function updateHud(force) {
  const s = summary(S), key = JSON.stringify([s.year, s.season, s.pop, s.status, s.res, s.knowledge, s.stability.toFixed(2), S.log.length, s.civ, s.era, mode, $('log').classList.contains('hidden'), $('timeline').classList.contains('hidden')]);
  if (key === hud && !force) return; hud = key;
  const gap = S.civ.status === 'gap';
  $('wy').textContent = `World Year ${s.worldYear.toLocaleString('en-US')}`;   // one continuous calendar: it never resets with a new civilization
  $('civ').textContent = gap ? `Generation ${ROMAN[s.civ] || s.civ} has ended · the land recovers` : `Generation ${ROMAN[s.civ] || s.civ} · The ${s.civName}`;
  $('era').textContent = gap ? 'Wilderness' : ERAS[s.era].name;
  $('age').textContent = gap ? `Abandoned ${s.sinceEnd.toLocaleString('en-US')} ${s.sinceEnd === 1 ? 'year' : 'years'} ago` : `This people: ${s.civAge.toLocaleString('en-US')} ${s.civAge === 1 ? 'year' : 'years'} · ${s.morph}`;
  $('sub').textContent = s.season;
  $('pop').textContent = s.pop.toLocaleString('en-US'); $('stage').textContent = s.status;
  $('rFood').textContent = fmt(s.res.food); $('rMat').textContent = fmt(s.res.stone + s.res.wood); $('rK').textContent = fmt(s.knowledge);
  const sb = $('stab'); sb.style.width = Math.round(s.stability * 100) + '%'; sb.style.background = s.stability > 0.6 ? 'var(--ok)' : s.stability > 0.35 ? 'var(--accent)' : 'var(--bad)';
  [...$('eraTrack').children].forEach((el, i) => { el.className = gap ? '' : i < s.era ? 'on' : i === s.era ? 'now' : ''; el.title = ERAS[i].name; });
  for (const b of $('dev').querySelectorAll('button[data-e]')) b.classList.toggle('on', mode === 'showcase' && +b.dataset.e === s.era);
  if (!$('log').classList.contains('hidden')) {
    $('ruins').textContent = s.ruins ? `${s.ruins} ruins` : '';
    const ul = $('events'); ul.innerHTML = ''; for (const e of S.log.slice(-60).reverse()) { const li = document.createElement('li'); li.className = ['flood', 'fire', 'drought', 'plague', 'ruin'].includes(e.kind) ? 'bad' : e.kind; li.innerHTML = `<b title="World age in years">yr ${e.year}</b>${e.text}`; ul.appendChild(li); }
  }
  if (!$('timeline').classList.contains('hidden')) timeline();
  renderSaveState();
}
const ERA_COL = ['#a07a4a', '#c8a04c', '#b4523a', '#7a5a5a', '#6a9ac8', '#4ab0e0', '#e040c0'];
function timeline() {
  const c = $('tl'), g = c.getContext('2d'), h = S.hist, w = c.width, ht = c.height; g.clearRect(0, 0, w, ht); if (h.length < 2) return;
  const x = i => i / (h.length - 1) * (w - 2) + 1;
  for (let i = 1; i < h.length; i++) { g.fillStyle = h[i].era >= 0 && h[i].pop > 0 ? ERA_COL[h[i].era] : '#2a3a2a'; g.globalAlpha = 0.55; g.fillRect(x(i - 1), ht - 10, x(i) - x(i - 1) + 1, 8); }
  g.globalAlpha = 1; const max = Math.max(20, ...h.map(p => p.pop)), y = v => ht - 14 - Math.sqrt(v / max) * (ht - 18);
  g.strokeStyle = '#f0c46a'; g.lineWidth = 1.5; g.beginPath(); h.forEach((p, i) => i ? g.lineTo(x(i), y(p.pop)) : g.moveTo(x(i), y(p.pop))); g.stroke();
  g.strokeStyle = 'rgba(205,182,240,.6)'; g.setLineDash([2, 2]); h.forEach((p, i) => { if (i && p.civ !== h[i - 1].civ) { g.beginPath(); g.moveTo(x(i), 0); g.lineTo(x(i), ht); g.stroke(); } }); g.setLineDash([]);
  g.fillStyle = '#b8ad96'; g.font = '10px monospace'; g.fillText(`world age ${h[0].year - 1} yrs`, 2, 10); const t = `${h[h.length - 1].year - 1} yrs`; g.fillText(t, w - g.measureText(t).width - 2, 10);
}
function announce() {
  if (S.era !== lastEra && S.civ.status === 'living') { if (lastEra >= 0 && mode !== 'showcase') { if (S.era > lastEra) toast(ERAS[S.era].sub, `A new era: ${ERAS[S.era].name}`); save('new era'); } lastEra = S.era; }   // a people starting over is announced by the chronicle, not as a new era
  if (S.log.length !== lastLog) { for (let i = Math.max(lastLog, S.log.length - 4); i < S.log.length; i++) { const L = S.log[i]; if (!L || mode === 'showcase') continue; if (L.kind === 'end' || L.kind === 'newcomers' || L.kind === 'milestone') { toast(L.text); save(L.kind); } } lastLog = S.log.length; }
}

// ---- main loop: the simulation steps at a fixed rate; the picture is redrawn every frame
// ---- developer diagnostics (hidden: Shift+D or ?diag): what the world is doing, to tell an empty world from an invisible one
let diagAt = 0;
function diag() {
  const C = R.T.crowd, cs = crowdStats(C), led = S.ledger || [], recent = led.filter(e => e.t > S.t - 120), last = S.lastEvent;
  const mil = (S.milestones || []).filter(m => !R.played.has(`${m.t}.${m.id}.${m.kind}`)).length;
  return { worldYear: S.year, generation: S.civ.n, status: S.civ.status, era: S.era, simPop: Math.round(S.pop), visibleAgents: cs.visible, drawn: R.stats.people, crowdWanted: cs.want, activities: cs.by, schedule: BUCKET_NAMES[bucketOf(R.T.hour)], hour: +R.T.hour.toFixed(1), lastEvent: last ? `${last.kind} (${S.t - last.t} months ago)` : 'none', eventsLast10y: recent.length, pendingCelebrations: mil, speed, monthsPerSecond: SPEEDS[speed], plan: S.P.morph, deer: R.T.deer.length };
}
function updateDiag(now) { if (now - diagAt < 400 || $('diag').classList.contains('hidden')) return; diagAt = now; const d = diag(); $('diag').textContent = `DEVELOPER DIAGNOSTICS (Shift+D)
world year ${d.worldYear} · generation ${d.generation} · ${d.status} · era ${d.era} · plan: ${d.plan}
simulated population ${d.simPop} · agents out ${d.visibleAgents} (want ${d.crowdWanted}) · drawn in view ${d.drawn}
activities: ${Object.entries(d.activities).map(([k, v]) => k + ' ' + v).join(', ') || 'none'}
schedule: ${d.schedule} (hour ${d.hour})
last event: ${d.lastEvent} · events in last 10 years: ${d.eventsLast10y}
pending celebrations ${d.pendingCelebrations} · speed ${d.speed} (${d.monthsPerSecond} months/s)`; }
function loop(now) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  const rate = SPEEDS[speed] || 0; acc += dt * rate; let steps = 0;
  while (acc >= 1 && steps < 40) { step(S); acc -= 1; steps++; dirty = true; } if (steps === 40) acc = 0;
  if (steps) announce();
  R.update(S, dt, rate / 2);
  R.draw(S, frozen ? 0 : now / 1000, rate); updateHud(); updateDiag(now);
  if (mode === 'living' && now - lastSave > AUTOSAVE_MS && (dirty || now - lastSave > AUTOSAVE_MS * 4)) { lastSave = now; save('autosave'); }
  requestAnimationFrame(loop);
}
window.CL = { get S() { return S; }, R, step, summary, setSpeed, get speed() { return speed; }, runYears: y => runYears(S, y), serialize, deserialize, validate, showcase, N, frame, overview,
  get mode() { return mode; }, save, diag, hash: () => stateHash(S), get saveState() { return saveState; }, get store() { return store; }, newWorldConfirm: newWorld, backToSaved, celebrate: k => R.celebrate(S, k) };
boot();
