// New World: the user chooses the civilization explicitly (owner decision 2026-11-30, docs/DECISIONS.md SC-17a). One screen for both experiences, built from the
// civilization registry: a card per civilization (pixel-art preview, name, description, stages, status), a world seed (empty = a fresh random seed), Back and
// Create world. Create world stays disabled until a civilization is selected. Locked and coming-soon civilizations are shown but cannot be selected.
// Creating: the same civilization as the open experience starts in this page (the experience's own createWorld: same save, backup and history behaviour as
// before); another civilization is recorded and the page reloads into its experience (CL_APP.switchTo). The chosen species is passed through unchanged.
import { civilizations, civilizationById } from '../species/registry.js';
import { PREVIEW_SIZE } from '../species/previews.js';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const STATUS = { available: 'Available', locked: 'Locked', 'coming-soon': 'Coming soon' };
let open = false, chosen = null, keyH = null;

function card(c) {
  const off = c.status !== 'available';
  return `<button type="button" class="civcard${off ? ' off' : ''}" data-civ="${esc(c.id)}" aria-pressed="false"${off ? ' aria-disabled="true" disabled' : ''} style="--civ:${esc(c.accent || '#6c6656')}">
    <canvas class="civart" width="${PREVIEW_SIZE[0]}" height="${PREVIEW_SIZE[1]}" aria-hidden="true"></canvas>
    <span class="civhead"><b class="civtitle">${esc(c.title)}</b>${c.name !== c.title ? `<small>${esc(c.name)}</small>` : ''}<em class="civstatus s-${esc(c.status)}">${esc(STATUS[c.status])}${c.status === 'locked' && c.hint ? ` · ${esc(c.hint)}` : ''}</em></span>
    <span class="civblurb">${esc(c.blurb)}</span>
    ${c.stages && c.stages.length ? `<span class="civstages">${c.stages.map(s => `<i>${esc(s)}</i>`).join('')}</span>` : ''}
  </button>`;
}
function select(id) {
  const c = civilizationById(id); if (!c || c.status !== 'available') return; chosen = id;
  document.querySelectorAll('#modal .civcard').forEach(b => b.setAttribute('aria-pressed', b.dataset.civ === id));
  const go = $('nwCreate'); go.disabled = false; go.textContent = `Create ${c.title} world`;
}
function close(result) {
  open = false; if (keyH) removeEventListener('keydown', keyH, true); keyH = null; $('modal').onclick = null;
  $('modal').classList.add('hidden'); $('modal').querySelector('.box').classList.remove('nw'); if (close.res) { const r = close.res; close.res = null; r(result); }
}
// opens the screen; resolves { species, seed } when a world is created, or null (Back, Escape)
export function openNewWorld() {
  if (open) return Promise.resolve(null); open = true; chosen = null;
  const CL = window.CL || {}, app = window.CL_APP || {}, cur = CL.S && CL.S.seed, typed = parseInt(($('seed') || {}).value, 10);
  const seed0 = Number.isFinite(typed) && typed !== cur ? typed : '';   // a seed the user typed in the menu is kept; the open world's own seed is not reused
  const notice = typeof CL.worldNotice === 'function' ? CL.worldNotice() : '';
  const m = $('modal'), box = m.querySelector('.box'); box.classList.add('nw');
  box.querySelector('.body').innerHTML = `<h3>Start a new world?</h3><p class="dim">Choose the civilization that will live in the new world.</p>
    <div class="civgrid" role="group" aria-label="Civilization">${civilizations().map(card).join('')}</div>${notice}
    <label class="nwseed"><span>World seed</span><input id="nwSeed" inputmode="numeric" placeholder="random" value="${seed0}" aria-label="World seed (empty for a random world)"></label>`;
  box.querySelector('.btns').innerHTML = '<button type="button" id="nwBack">Back</button><button type="button" id="nwCreate" class="warn" disabled>Choose a civilization</button>';
  box.querySelectorAll('.civcard').forEach(b => { const c = civilizationById(b.dataset.civ), cv = b.querySelector('canvas'), g = cv.getContext('2d'); g.imageSmoothingEnabled = false; if (c.preview) c.preview(g); b.onclick = () => select(b.dataset.civ); });
  m.classList.remove('hidden'); const first = box.querySelector('.civcard:not([disabled])'); if (first) first.focus({ preventScroll: true });
  keyH = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(null); } }; addEventListener('keydown', keyH, true);
  return new Promise(res => {
    close.res = res;
    $('nwBack').onclick = () => close(null);
    m.onclick = e => { if (e.target === m) close(null); };
    $('nwCreate').onclick = () => { if (!chosen) return; const v = parseInt($('nwSeed').value, 10), seed = Number.isFinite(v) ? v : (Math.random() * 1e6) | 0; close({ species: chosen, seed }); };
  });
}
// New World: choose, then create the chosen civilization with the chosen seed
export async function newWorldFlow() {
  const pick = await openNewWorld(); if (!pick) return null;
  const CL = window.CL || {}, app = window.CL_APP || {}, here = app.species || CL.species;
  if (pick.species === here && typeof CL.createWorld === 'function') await CL.createWorld(pick.seed);
  else await app.switchTo(pick.seed, pick.species);
  return pick;
}
window.CL_NEW = { open: openNewWorld, flow: newWorldFlow, get isOpen() { return open; } };
