// The civilization registry (owner decision 2026-11-30, see docs/DECISIONS.md SC-17a): every civilization the application knows, in one place.
// A civilization is listed here with a stable id, its display texts, a pixel-art preview painter, its status and, when it is playable, the experience that runs it.
//   status 'available'   : playable; offered on the New World screen and in the first-visit pool
//   status 'locked'      : exists but cannot be chosen yet (shown greyed with its unlock hint)
//   status 'coming-soon' : announced, not implemented (shown greyed); it has no experience and can never start
// The New World screen (src/app/newworld.js) and the application shell (src/app/shell.js) read this list; nothing else hard-codes the species.
// Adding a civilization: implement its experience (a module that boots the page and exposes window.CL.createWorld(seed)), then add an entry here.
import { paintHumanPreview, paintAvianPreview } from './previews.js';

const REG = [];
export function registerCivilization(entry) {
  if (!entry || !/^[a-z][a-z0-9-]*$/.test(entry.id || '')) throw new Error('a civilization needs a stable lower-case id');
  if (REG.some(e => e.id === entry.id)) throw new Error(`civilization "${entry.id}" is already registered`);
  const status = entry.status || 'coming-soon';
  if (!['available', 'locked', 'coming-soon'].includes(status)) throw new Error(`unknown status "${status}"`);
  if (status === 'available' && typeof entry.load !== 'function') throw new Error(`an available civilization needs an experience to load ("${entry.id}")`);
  const e = Object.freeze({ title: entry.name, blurb: '', stages: [], hint: '', ...entry, status });
  REG.push(e); return e;
}
export const civilizations = () => REG.slice();
export const civilizationById = id => REG.find(e => e.id === id) || null;
export const availableCivilizations = () => REG.filter(e => e.status === 'available');
export const isAvailable = id => { const e = civilizationById(id); return !!e && e.status === 'available'; };

registerCivilization({
  id: 'human', name: 'Human', title: 'Human', status: 'available', engine: 'legacy',
  blurb: 'From primitive settlements through villages, kingdoms, industrial civilization, modern cities and Cyberpunk.',
  stages: ['Cave Age', 'Settlement', 'Kingdoms', 'Industrial', 'Modern city', 'Cyberpunk'],
  preview: paintHumanPreview, accent: '#c9845a',
  load: () => import('../main.js')                     // the legacy Human engine (M1-M4) behind the shell
});
registerCivilization({
  id: 'avian', name: 'Crested Teal', title: 'Avian', status: 'available', engine: 'core', profile: 'arboreal',
  blurb: 'From early canopy settlements through arboreal cities, aerial civilizations, Neon Grid and Aurora Metropolis.',
  stages: ['Roost-flock', 'Aerie town', 'Crown metropolis', 'Celestial canopy', 'Neon Grid', 'Aurora Metropolis'],
  preview: paintAvianPreview, accent: '#2f9f9a',
  load: () => import('../app/avian-app.js')            // the Crested Teal on the shared core
});
