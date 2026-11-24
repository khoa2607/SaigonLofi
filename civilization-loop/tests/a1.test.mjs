// A1 (Avian visual excellence), headless: the teal identity, grounded light fixtures, and proof that the visual work changed NO simulation. Browser checks (readability, light, framing,
// performance, screenshots) are in tests/a1-browser.test.mjs. Run: node tests/a1.test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { TEALS, structureGlows } from '../src/civ/civ-art.js';
import { ARBOREAL } from '../src/species/arboreal.js';
import { createCivWorld, stepCivWorld, civHash } from '../src/civ/world.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const hue = c => { const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return (h + 360) % 360; };
const sat = c => { const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx ? (mx - mn) / mx : 0; };

// ------------------------------------------------------------------ identity
check('A1: the signature dyes are one teal family (hue 160-185 degrees, saturated): teal, bright teal, deep teal, mint', TEALS.length === 4 && TEALS.every(c => hue(c) >= 160 && hue(c) <= 185 && sat(c) >= 0.4), TEALS.map(c => Math.round(hue(c))));
const art = fs.readFileSync(path.join(root, 'src/civ/civ-art.js'), 'utf8');
check('A1: the old red, blue, gold and purple accents are gone: every accent of every culture is teal', !/0xd8503a|0x3a8ad8|0xe0b030|0x8a4ad0/.test(art) && /accent = TEALS\[dye\]/.test(art));
check('A1: early structures stay natural: the base materials are straw, olive, tan and brown (no teal in the fibre or twig palette), so the dye reads as craft and not as technology', ['0xcaa45a', '0xb9b06a', '0xc89560', '0x9fae78', '0x7a5638'].every(c => art.includes(c)) && [0xcaa45a, 0xb9b06a, 0xc89560, 0x9fae78].every(c => hue(c) >= 25 && hue(c) <= 90));
// ------------------------------------------------------------------ light only from real fixtures
const dna = { scale: 1, accent: TEALS[0] };
check('A1: light comes only from real fixtures of occupied structures: nests (the doorway), platforms (post lanterns), aeries (door and balcony lantern) and towers (hut window and deck lanterns); roosts, larders and looms have none', ['nest', 'platform', 'aerie', 'lattice'].every(k => structureGlows(k, dna, 0).length >= 1) && ['roost', 'larder', 'loom'].every(k => structureGlows(k, dna, 0).length === 0) && structureGlows('lattice', dna, 0).length > structureGlows('nest', dna, 0).length);
const housing = k => !!(ARBOREAL.structures[k].provides || {}).units;
check('A1: every kind that can glow is a dwelling in the species profile (nothing glows without a function)', ['nest', 'platform', 'aerie', 'lattice'].every(housing));
// ------------------------------------------------------------------ the simulation is unchanged
{
  const S = createCivWorld(3, 'arboreal'); stepCivWorld(S, 12 * 100); const log = S.civ.plateauLog.map(p => `${p.id}@${p.t}`).join(',');
  check('A1: the visual work changed no simulation: seed 3 reaches the same plateaus in the same months as before A1 (nest-colony 138, aerie town 839, lattice city 1080)', log === 'roost-flock@0,nest-colony@138,aerie-town@839,lattice-city@1080', log);
  const T = createCivWorld(3, 'arboreal'); stepCivWorld(T, 12 * 100); check('A1: determinism is intact (identical hash for an identical run)', civHash(S) === civHash(T));
  const files = ['src/core/model.js', 'src/species/arboreal.js', 'src/world/static.js', 'src/civ/world.js', 'src/civ/static-env.js'];
  check('A1: no simulation, species-profile or world file imports or uses the art, the agents or the renderer', files.every(f => !/civ-art|civ-agents|civ-render|avian-render/.test(fs.readFileSync(path.join(root, f), 'utf8'))));
}
// ------------------------------------------------------------------ no hidden Avian assumption leaked into the shared core
{
  const core = fs.readFileSync(path.join(root, 'src/core/model.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  check('A1: the shared core still contains no species, teal, glow, nest or tower vocabulary', !/\b(teal|glow|nest|lattice|aerie|dye|lantern|bird|roost)\b/i.test(core));
}
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
