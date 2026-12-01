// Lofi Worlds chrome around the Civilization Loop (both experiences, Human and Crested Teal): the loading card until the world has drawn, an error card if it cannot
// start, and the way back to the Lofi Worlds gallery (the "Lofi Worlds" button or Escape when no panel is open). The world is saved before leaving (save() itself
// refuses previews and developer views, so those are never written). Nothing here touches the simulation or the renderers.
import { initSound, SOUND } from './sound.js';
const $ = id => document.getElementById(id);
const EMBED = new URLSearchParams(location.search).get('embed') === '1';
const load = $('load'), msg = $('loadMsg');
let ready = false, leaving = false;

function hideLoad() {
  if (!load || load.classList.contains('gone')) return;
  load.classList.add('gone'); setTimeout(() => load.classList.add('hidden'), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500);
}
function showError(text) {
  if (ready || !load) return; load.classList.add('err'); load.querySelector('b').textContent = 'This world could not open';
  msg.textContent = String(text || 'Unknown error').slice(0, 180);
  if (!load.querySelector('button')) { const b = document.createElement('button'); b.textContent = 'Back to Lofi Worlds'; b.onclick = leave; load.querySelector('.card').appendChild(b); }
}
// ready = the experience exposes its world and two frames have passed (the first draw is on screen)
(function wait() {
  if (window.CL && window.CL.S) { requestAnimationFrame(() => requestAnimationFrame(() => { ready = true; hideLoad(); })); return; }
  setTimeout(wait, 60);
})();
addEventListener('error', e => showError(e.message));
addEventListener('unhandledrejection', e => showError(e.reason && (e.reason.message || e.reason)));
if (new URLSearchParams(location.search).has('warp')) msg.textContent = 'Running the years forward…';

async function leave() {
  if (leaving) return; leaving = true;
  try { if (window.CL && window.CL.save) await Promise.race([window.CL.save('left for Lofi Worlds'), new Promise(r => setTimeout(r, 1200))]); } catch (e) { /* leaving anyway */ }
  if (EMBED && window.parent !== window) { leaving = false; try { window.parent.postMessage({ lw: 'exit', world: 'civloop' }, '*'); return; } catch (e) { } }   // framed in the gallery: it hides this frame and keeps it alive
  location.href = '../index.html';
}
$('toMenu').onclick = leave;
const open = id => { const e = $(id); return e && !e.classList.contains('hidden'); };
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.target.tagName === 'INPUT') return;
  if (open('music')) { $('music').classList.add('hidden'); SOUND.ui(); return; }
  if (open('modal') || open('menu') || open('inspect') || open('log') || open('timeline')) return;   // Escape first closes what is open (handled by the experience)
  leave();
});
// the gallery hides this frame while you browse and shows it again (a hidden frame gets no animation frames, so the world rests): save, and silence the soundscape
addEventListener('message', e => { const d = e.data; if (!d || d.world !== 'civloop') return;
  if (d.lw === 'sleep') { SOUND.silence(true); try { if (window.CL && window.CL.save) window.CL.save('gallery'); } catch (x) { } }
  else if (d.lw === 'wake') { SOUND.silence(false); SOUND.ui(); } });
initSound();
