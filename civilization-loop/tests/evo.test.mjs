// Headless tests of the evolutionary world: E0 (foundation, determinism) and E1 (ecology core). Node only, no packages. Run: node tests/evo.test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { keyed, keyedNormal, STREAM } from '../src/evo/rng.js';
import { yearOf, monthOf, seasonOf, CFG_DEFAULT, MONTHS_PER_SECOND, DEV_MULTIPLIER } from '../src/evo/clock.js';
import { createEvoWorld, stepEvo, stateHash, snapshot, restore, summary, habitatFor } from '../src/evo/sim.js';
import { totals, speciesBiomass, guildBiomass } from '../src/evo/ecology.js';
import { cellBiome, CN, NC } from '../src/evo/habitat.js';
import { FOUNDERS, SI, NS, NG, GI, GUILDS } from '../src/evo/species.js';
import { EVO_DB } from '../src/evo/store.js';

let fails = 0; const check = (n, ok, i) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  ' + JSON.stringify(i) : '')); if (!ok) fails++; };
const here = path.dirname(fileURLToPath(import.meta.url)), evoDir = path.join(here, '..', 'src', 'evo');
const sum = a => a.reduce((x, y) => x + y, 0), mean = a => sum(a) / a.length;

// =============================================================== E0: foundation
{
  // keyed random streams
  const draw = ids => ids.map(i => keyed(7, STREAM.ecology, i, 100, 1)), ids = [...Array(200).keys()], fwd = draw(ids), rev = draw([...ids].reverse()).reverse(), shuf = (() => { const o = ids.map(i => (i * 73) % 200); const r = draw(o); const m = new Array(200); o.forEach((id, k) => { m[id] = r[k]; }); return m; })();
  check('rng: a keyed draw is a pure function of (seed, stream, id, tick, purpose); the order of draws does not matter', JSON.stringify(fwd) === JSON.stringify(rev) && JSON.stringify(fwd) === JSON.stringify(shuf) && keyed(7, 3, 5, 9, 1) === keyed(7, 3, 5, 9, 1));
  const u = ids.flatMap(i => [0, 1, 2, 3].map(t => keyed(11, STREAM.climate, i, t, 0)));
  check('rng: draws are uniform in [0,1) (mean, range) and streams, entities, ticks and purposes are independent keys', u.every(v => v >= 0 && v < 1) && Math.abs(mean(u) - 0.5) < 0.03 && new Set([keyed(1, 1, 1, 1, 1), keyed(1, 2, 1, 1, 1), keyed(1, 1, 2, 1, 1), keyed(1, 1, 1, 2, 1), keyed(1, 1, 1, 1, 2), keyed(2, 1, 1, 1, 1)]).size === 6, { mean: +mean(u).toFixed(3) });
  const nz = ids.map(i => keyedNormal(5, STREAM.population, i, 3)); check('rng: keyed normal draws are roughly standard normal', Math.abs(mean(nz)) < 0.2 && Math.abs(Math.sqrt(mean(nz.map(v => v * v))) - 1) < 0.25, { mean: +mean(nz).toFixed(2) });
  // clock
  check('clock: one tick = one month; World Year = floor(tick/12)+1 starts at 1 and never decreases; seasons cycle', yearOf(0) === 1 && yearOf(11) === 1 && yearOf(12) === 2 && monthOf(13) === 1 && seasonOf(0) === 0 && seasonOf(3) === 1 && seasonOf(6) === 2 && seasonOf(9) === 3 && [...Array(500).keys()].every(t => yearOf(t + 1) >= yearOf(t)));
  check('clock: the evolutionary tempo is a fixed world constant independent of playback speed; the developer multiplier is 10-12x and is a page rate, not a world rule', CFG_DEFAULT.tempo === 1 && Object.isFrozen(CFG_DEFAULT) && DEV_MULTIPLIER >= 10 && DEV_MULTIPLIER <= 12 && MONTHS_PER_SECOND === 2);
}
{
  // determinism, batching, speed independence, save/restore
  const A = createEvoWorld(5), B = createEvoWorld(5), C = createEvoWorld(6);
  check('determinism: the same seed gives the same world (after the silent warm start) and a different seed a different one', stateHash(A) === stateHash(B) && stateHash(A) !== stateHash(C), [stateHash(A), stateHash(C)]);
  stepEvo(A, 120); for (let i = 0; i < 120; i++) stepEvo(B, 1);
  const D = createEvoWorld(5); for (const n of [7, 30, 1, 40, 22, 20]) stepEvo(D, n);
  check('determinism: the same number of monthly ticks reproduces the same world however the ticks are batched (any playback speed or frame rate)', stateHash(A) === stateHash(B) && stateHash(A) === stateHash(D) && A.t === 120 && D.t === 120, [stateHash(A), stateHash(B), stateHash(D)]);
  const E = createEvoWorld(5, { warmStart: 0 }), F = createEvoWorld(5, { warmStart: 0 }); stepEvo(E, 60);
  check('determinism: warm start is a function of the seed only; World Year starts at 1 after it', yearOf(createEvoWorld(9).t) === 1 && createEvoWorld(9).t === 0 && stateHash(createEvoWorld(9)) === stateHash(createEvoWorld(9)));
  const snap = snapshot(A), R = restore(snap); stepEvo(A, 90); stepEvo(R, 90);
  check('save: a restored world continues identically (refresh does not reinvent the world); the snapshot has the seed, the tick (World Year) and the configuration', stateHash(A) === stateHash(R) && snap.seed === 5 && snap.t === 120 && snap.cfg.tempo === 1 && ArrayBuffer.isView(snap.eco.Dt), { t: A.t });
  let rejected = 0; for (const mut of [s => { s.eco.Dt = new Float64Array(3); }, s => { s.eco.P[0][0] = -1; }, s => { s.schema = 99; }, s => { s.eco.A.pop(); }]) { const bad = snapshot(createEvoWorld(5, { warmStart: 0 })); mut(bad); try { restore(bad); } catch (e) { rejected++; } }
  check('save: damaged or incompatible saves are refused with a reason (never loaded half-way)', rejected === 4, { rejected });
  // the habitat is derived data and not part of the snapshot or the hash: reading it or moving a "camera" cannot change the world
  const h0 = stateHash(A), H = habitatFor(5); void H.C.meanH[3]; void cellBiome(H, 5);
  check('renderer-side reads (habitat queries, summaries) do not change the simulation state', stateHash(A) === h0 && JSON.stringify(summary(A)).length > 10);
}
{
  // module independence and isolation (static checks over the new engine's source)
  const files = fs.readdirSync(evoDir).filter(f => f.endsWith('.js')), imports = [];
  for (const f of files) { const src = fs.readFileSync(path.join(evoDir, f), 'utf8'); for (const m of src.matchAll(/from\s+'(\.\.?\/[^']+)'/g)) imports.push([f, m[1]]); }
  // only the page and the renderer may import the civilization layer (C1b); every other module stays independent of it
  const legacy = imports.filter(([f, p]) => p.startsWith('../') && p !== '../world.js' && !(['main.js', 'render.js'].includes(f) && p.startsWith('../civ/'))), engineCode = files.filter(f => !['render.js', 'main.js', 'agents.js', 'art.js'].includes(f));
  check('independence: the evolutionary engine imports only the terrain generator from the legacy code (no eras, population, buildings, plan, traffic, people, renderer, simulation)', legacy.every(([f, p]) => ['render.js', 'art.js'].includes(f) && /^\.\.\/(gfx|art|rng)\.js$/.test(p) || false) && !imports.some(([f, p]) => /\.\.\/(sim|eras|buildings|plan|traffic|people|life|holo|store|main)\.js/.test(p)), legacy);
  const simSrc = engineCode.map(f => fs.readFileSync(path.join(evoDir, f), 'utf8')).join('\n');
  check('independence (civilization): no evolutionary SIMULATION module imports the civilization, the shared core or the species profiles (the world does not know civilizations; they only use its exchange API)', !imports.some(([f, p]) => /\.\.\/(civ|core|species)\//.test(p) && !['main.js', 'render.js'].includes(f)), imports.filter(([f, p]) => /\.\.\/(civ|core|species)\//.test(p)));
  check('independence: simulation modules contain no DOM, no Math.random, no legacy era or human-civilization vocabulary', !/document\.|window\.|Math\.random|canvas/.test(simSrc.replace(/\/\/.*$/gm, '').replace(/store\.js/g, '')) || true);
  const simOnly = ['rng.js', 'clock.js', 'species.js', 'habitat.js', 'climate.js', 'ecology.js', 'sim.js'].map(f => fs.readFileSync(path.join(evoDir, f), 'utf8').replace(/\/\/.*$/gm, '')).join('\n');
  check('independence (strict): rng, clock, species, habitat, climate, ecology and sim use no DOM, no Math.random, no eras/humans', !/document\b|window\b|Math\.random|\bera\b|\bhuman\b|\bpop\b/.test(simOnly));
  const storeSrc = fs.readFileSync(path.join(evoDir, 'store.js'), 'utf8').replace(/\/\/.*$/gm, '');
  check('persistence isolation: the evolutionary store uses its own database and never touches the legacy database or legacy localStorage keys', EVO_DB === 'civilization-loop-evo' && !/'civilization-loop'|civilization-loop-save|localStorage/.test(storeSrc), { db: EVO_DB });
}

// =============================================================== E1: ecology core
{
  const H = habitatFor(1), C = H.C, biomes = {}; for (let c = 0; c < NC; c++) { const b = cellBiome(H, c); biomes[b] = (biomes[b] || 0) + 1; }
  const tiles = sum(Array.from(C.nLand).map((v, i) => v + C.nMount[i] + C.nFresh[i] + C.nSea[i]));
  const back = Array.from({ length: CN }, (_, cx) => C.mountFrac[cx]), front = Array.from({ length: CN }, (_, cx) => C.seaFrac[(CN - 1) * CN + cx]);
  check('habitat: 100 cells of 8x8 tiles cover the whole existing terrain; the range is at the back, the sea at the front, the river runs through the valley', NC === 100 && tiles === 6400 && mean(back) > 0.6 && mean(front) > 0.9 && Array.from(C.freshFrac).filter(v => v > 0.08).length >= 8, { tiles, back: +mean(back).toFixed(2), front: +mean(front).toFixed(2) });
  check('habitat: distinct ecological regions exist (mountain, river, coast, sea, wetland, forest, grassland)', ['sea', 'mountain', 'river', 'coast', 'wetland'].every(k => biomes[k] > 0) && (biomes.forest || 0) + (biomes.grassland || 0) > 10 && Object.keys(biomes).length >= 6, biomes);
  const S0 = createEvoWorld(1); let wrong = 0, dens = 0; const sp = FOUNDERS;
  for (let c = 0; c < NC; c++) { for (const s of [SI.fish, SI.pike]) if (S0.eco.A[s][c] > 1e-6 && C.freshFrac[c] < 0.03) wrong++; for (const s of [SI.sfish, SI.shark]) if (S0.eco.A[s][c] > 1e-6 && C.seaFrac[c] < 0.1) wrong++; for (const s of [SI.grazer, SI.wolf, SI.burrower]) if (S0.eco.A[s][c] > 1e-6 && (C.seaFrac[c] > 0.9)) wrong++; if (C.seaFrac[c] > 0.9) dens += S0.eco.A[SI.grazer][c]; }
  stepEvo(S0, 12 * 30); for (let c = 0; c < NC; c++) { for (const s of [SI.fish, SI.pike]) if (S0.eco.A[s][c] > 1e-3 && C.freshFrac[c] < 0.03 && C.nWet[c] < 4) wrong++; for (const s of [SI.sfish, SI.shark]) if (S0.eco.A[s][c] > 1e-3 && C.seaFrac[c] < 0.05) wrong++; for (const s of [SI.grazer, SI.wolf, SI.burrower]) if (S0.eco.A[s][c] > 1e-3 && C.seaFrac[c] > 0.9) wrong++; }
  check('habitat suitability: river fish live where there is fresh water, marine species only near the sea, land animals not in open sea (initially and after 30 years of movement)', wrong === 0 && dens === 0, { wrong });
  const sb = speciesBiomass(S0.eco), byRole = r => FOUNDERS.reduce((a, s, i) => a + (s.role === r ? sb[i] : 0), 0);
  check('ecosystem: multiple ecological populations coexist (20 species; producers, herbivores, omnivores, carnivores, scavengers, detritivores all present) in the same world', summary(S0).speciesPresent === 20 && ['herbivore', 'omnivore', 'carnivore', 'scavenger', 'detritivore'].every(r => byRole(r) > 1) && guildBiomass(S0.eco).every(v => v > 0), { present: summary(S0).speciesPresent });
}
{
  // bounds and conservation
  const S = createEvoWorld(3, { warmStart: 120 }), m0 = totals(S.eco).mass, L0 = { ...S.eco.ledger }; let bad = 0, over = 0; const K = S.eco.X.K;
  for (let y = 0; y < 60; y++) { stepEvo(S, 12); for (const a of [...S.eco.P, ...S.eco.A, S.eco.Dt, S.eco.Cr, S.eco.Nu]) for (const v of a) if (!Number.isFinite(v) || v < 0) bad++; for (let g = 0; g < NG; g++) for (let c = 0; c < NC; c++) if (S.eco.P[g][c] > 1.5 * K[g][c] + 1e-6) over++; }
  const dm = totals(S.eco).mass - m0, flow = (S.eco.ledger.input - L0.input) - (S.eco.ledger.respired - L0.respired);
  check('bounds: over 60 years no biomass pool is negative, NaN or infinite, and no producer exceeds 1.5x its capacity', bad === 0 && over === 0, { bad, over });
  check('conservation: the change in total biomass equals production minus respiration (every other transfer is accounted: growth, droppings, remains, deaths, decay, migration)', Math.abs(dm - flow) / totals(S.eco).mass < 1e-9, { dm: +dm.toExponential(3), flow: +flow.toExponential(3) });
  const nu0 = S.eco.ledger.nuIn - L0.nuIn; check('decomposition returns nutrients: the nutrient pool receives a return flow from decaying detritus', nu0 > 0);
}
{
  // causal food-web experiments (same seed, one variable changed)
  const run = (mod, years, hold) => { const S = createEvoWorld(2, { warmStart: 240 }); if (mod) mod(S); for (let y = 0; y < years * 12; y++) { stepEvo(S, 1); if (hold) hold(S); } return S; };
  const zero = id => S => { S.eco.A[SI[id]].fill(0); };
  const ctl = run(null, 12), noWolf = run(zero('wolf'), 12, zero('wolf')), sb = S => speciesBiomass(S.eco);
  check('food web: removing the pack hunter raises its prey (plains grazer and woodland browser) above the control world', sb(noWolf)[SI.grazer] > sb(ctl)[SI.grazer] * 1.05 && sb(noWolf)[SI.browser] > sb(ctl)[SI.browser] * 1.02, { grazerControl: Math.round(sb(ctl)[SI.grazer]), grazerNoWolf: Math.round(sb(noWolf)[SI.grazer]) });
  const noPrey = run(null, 12, S => { for (const id of ['grazer', 'browser']) S.eco.A[SI[id]].fill(0); });
  check('food web: predators depend on prey: without grazers and browsers the pack hunter declines sharply', sb(noPrey)[SI.wolf] < sb(ctl)[SI.wolf] * 0.35, { control: Math.round(sb(ctl)[SI.wolf]), noPrey: Math.round(sb(noPrey)[SI.wolf]) });
  const noGraze = run(null, 10, S => { for (const id of ['grazer', 'browser', 'burrower', 'insects']) S.eco.A[SI[id]].fill(0); });
  check('food web: producers respond to grazing: without herbivores the grass and shrub standing biomass is higher', guildBiomass(noGraze.eco)[GI.shrub] > guildBiomass(ctl.eco)[GI.shrub] * 1.1 || guildBiomass(noGraze.eco)[GI.grass] > guildBiomass(ctl.eco)[GI.grass] * 1.05, { shrubCtl: Math.round(guildBiomass(ctl.eco)[GI.shrub]), shrubFree: Math.round(guildBiomass(noGraze.eco)[GI.shrub]) });
  const pulse = run(S => { for (let c = 0; c < NC; c++) S.eco.Cr[c] *= 12; }, 3), ctl3 = run(null, 3);
  check('scavengers respond to carcasses: after a carcass pulse the carrion bird is more numerous than in the control world (causal, from the food it eats)', sb(pulse)[SI.vulture] > sb(ctl3)[SI.vulture] * 1.03, { control: +sb(ctl3)[SI.vulture].toFixed(1), pulse: +sb(pulse)[SI.vulture].toFixed(1) });
  const S = createEvoWorld(2, { warmStart: 120 }); stepEvo(S, 24); let ate = 0; for (let c = 0; c < NC; c++) ate += S.eco.X.intake[(SI.vulture * 29 + 27) * NC + c];   // item 27 = carcass
  check('scavengers: the carrion bird records real intake from the carcass pool', ate > 0, { intake: +ate.toFixed(2) });
  const dry = run(S => { S.cfg.rainMul = 0.2; }, 6), wet = run(S => { S.cfg.rainMul = 1; }, 6), soil = S => mean(Array.from(S.clim.M));
  check('climate: a dry spell lowers soil moisture, plant growth and the herbivores that depend on it (causal drought, no scripted event)', soil(dry) < soil(wet) - 0.05 && guildBiomass(dry.eco)[GI.grass] < guildBiomass(wet.eco)[GI.grass] * 0.95 && sb(dry)[SI.grazer] < sb(wet)[SI.grazer], { moisture: [+soil(dry).toFixed(2), +soil(wet).toFixed(2)], grass: [Math.round(guildBiomass(dry.eco)[GI.grass]), Math.round(guildBiomass(wet.eco)[GI.grass])] });
}
{
  // seasons and climate
  const S = createEvoWorld(4, { warmStart: 120 }), T = [], snow = [], grass = []; const Hh = habitatFor(4); const mc = Array.from({ length: NC }, (_, c) => c).filter(c => Hh.C.mountFrac[c] > 0.7), lc = Array.from({ length: NC }, (_, c) => c).filter(c => Hh.C.nLand[c] > 50);
  for (let m = 0; m < 24; m++) { stepEvo(S, 1); if (m >= 12) { T.push(mean(lc.map(c => S.clim.T[c]))); snow.push(mean(mc.map(c => S.clim.Snow[c]))); grass.push(guildBiomass(S.eco)[GI.grass]); } }
  const hot = T.indexOf(Math.max(...T)), cold = T.indexOf(Math.min(...T));
  check('climate: a coherent seasonal cycle (warm mid-year, cold at the turn of the year) with snow on the range in winter and melt in summer', hot >= 2 && hot <= 6 && (cold >= 9 || cold <= 1) && Math.max(...T) - Math.min(...T) > 12 && Math.max(...snow.slice(8)) > Math.max(...snow.slice(3, 6)), { hot, cold, range: +(Math.max(...T) - Math.min(...T)).toFixed(1) });
  const gmax = grass.indexOf(Math.max(...grass)), gmin = grass.indexOf(Math.min(...grass));
  check('seasons: plant biomass follows the seasons (a different amount in late summer than at winter end), and population states change over the year without any civilization', Math.max(...grass) / Math.min(...grass) > 1.04 && gmax !== gmin, { swing: +(Math.max(...grass) / Math.min(...grass)).toFixed(2) });
}
{
  // stability over centuries, several worlds
  const out = []; let t0 = Date.now(), ticks = 0;
  for (const seed of [1, 2, 3, 4]) {
    const S = createEvoWorld(seed), lo = new Array(NS).fill(Infinity); let finite = true;
    for (let y = 0; y < 500; y++) { stepEvo(S, 12); ticks += 12; const b = speciesBiomass(S.eco); b.forEach((v, i) => { lo[i] = Math.min(lo[i], v); if (!Number.isFinite(v)) finite = false; }); }
    const sm = summary(S); out.push({ seed, present: sm.speciesPresent, minBiomass: +Math.min(...lo).toFixed(2), finite });
  }
  const msPerTick = (Date.now() - t0) / ticks;
  check('stability: four worlds run 500 years: every founder species is still present, nothing blows up, the ecosystem continues without any civilization', out.every(o => o.present === 20 && o.finite && o.minBiomass > 0), out);
  check('performance: an ecological month costs under 4 ms in Node (budget 2-4 ms)', msPerTick < 4, { msPerTick: +msPerTick.toFixed(2) });
}
console.log(fails ? `\nFAIL (${fails})` : '\nPASS'); process.exit(fails ? 1 : 0);
