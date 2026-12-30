// Lofi Worlds audio, end to end in headless Chrome (writes no files). One shared Lofi player across the gallery, Saigon, Holdfast and Civilization Loop;
// Tây Du Ký alone offers its exclusive 8-bit soundtrack, which replaces Lofi in the same player while you are there and gives Lofi back (where it was)
// when you leave. Checked on the actual audio: signal level measured on the Lofi bus and the 8-bit bus (analysers), bars actually scheduled per playlist,
// AudioContexts created in all frames, playback clock and position; plus the soundscapes (independent of the music) and preferences after a reload.
// Usage: node tests/lofi-audio-browser.mjs
import { withChrome, until, wait } from './cdp.mjs';
const fails = [], errors = []; let n = 0;
const check = (k, ok, info) => { n++; console.log((ok ? 'PASS ' : 'FAIL ') + k + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 320) : '')); if (!ok) fails.push(k); };
const TD = 'document.getElementById("tdFrame").contentWindow', CLF = 'document.getElementById("clFrame").contentWindow', HF = 'document.getElementById("hfFrame").contentWindow';
await withChrome(1366, 768, async ({ base, send, ev, on }) => {
  on(d => { if (d.method === 'Runtime.exceptionThrown') errors.push(String(d.params.exceptionDetails.exception && d.params.exceptionDetails.exception.description || d.params.exceptionDetails.text).slice(0, 200)); });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const C = window.AudioContext; if (!C) return; window.AudioContext = function (...a) { try { window.top.__acN = (window.top.__acN || 0) + 1; } catch (e) { } return new C(...a); }; window.AudioContext.prototype = C.prototype; })();` });
  await send('Page.navigate', { url: base + 'index.html' });
  check('gallery shows', await until(ev, '!!(typeof MENU !== "undefined" && MENU.built && !document.getElementById("menu").hidden)', 60, 500));
  await ev('document.getElementById("mplay").click(); 0'); await until(ev, 'AU.playing && AU.ctx && AU.ctx.state === "running"', 30, 300);
  // analysers on the two music buses (the Lofi band's bus and the 8-bit suite's bus) and on the ambience layer; the measurement: mean RMS over a window
  await ev(`(() => { chipEnsure(); const tap = n => { const a = AU.ctx.createAnalyser(); a.fftSize = 2048; n.connect(a); return a; }; window.__an = { lofi: tap(AU.bus), chip: tap(CHIP.bus), amb: tap(AU.amb) };
    AU.rec.connect(__an.lofi);   // the live band's bus and the recorded songs together: 'Lofi'
    setInterval(() => { const d = DECK.live; if (d && d.on && d.el.currentTime > 70) d.el.currentTime = 5; }, 1000);   // this test outlasts a song: stay on it
    const songT = () => (DECK.live && DECK.live.on ? DECK.live.el.currentTime : -1);
    window.__rms = async ms => { const out = { lofi: 0, chip: 0, amb: 0 }, buf = new Float32Array(2048); let k = 0; const t0 = performance.now(); while (performance.now() - t0 < ms) { for (const key in out) { __an[key].getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; out[key] += Math.sqrt(s / buf.length); } k++; await new Promise(r => setTimeout(r, 60)); } for (const key in out) out[key] = +(out[key] / k).toFixed(5); return out; };
    window.__win = async ms => { const s0 = { lofi: AU.sched.lofi || 0, chip: AU.sched.chip || 0, song: songT() }, c0 = AU.ctx.currentTime, r = await __rms(ms); return { rms: r, lofiBars: (AU.sched.lofi || 0) - s0.lofi + (songT() >= 0 && songT() !== s0.song ? 1 : 0), chipBars: (AU.sched.chip || 0) - s0.chip, clock: +(AU.ctx.currentTime - c0).toFixed(2), list: AU.list, yt: !!(YTS && YTS.on), playing: AU.playing, ac: window.__acN }; }; })(); 0`);
  const win = async ms => JSON.parse(await ev(`(async () => JSON.stringify(await __win(${ms})))()`, true));
  const LOUD = 0.002, QUIET = 0.0004;   // RMS on a bus: music clearly present / nothing left playing
  const oneLofi = w => w.list === 'lofi' && w.playing && !w.yt && w.rms.lofi > LOUD && w.rms.chip < QUIET && w.lofiBars > 0 && w.chipBars === 0 && w.ac === 1 && w.clock > 1;
  await ev('nextTrack(1); nextTrack(1); 0'); await wait(1500);
  const g0 = await win(4000); check('gallery: the shared Lofi player plays (track 3), one stream, one AudioContext', oneLofi(g0) && (await ev('AU.track')) === 2, g0);
  // ---------------------------------------------------------------- 1. gallery -> Saigon
  await ev('document.querySelector(\'.mcard[data-world="saigon"]\').click(); 0'); await until(ev, 'document.getElementById("menu").hidden', 40, 300);
  await until(ev, 'document.getElementById("tnum").textContent !== "bản 1/6"', 60, 500);
  const s1 = await win(4000); check('1. gallery -> Saigon: the same Lofi stream continues (only Lofi bars scheduled, 8-bit bus silent, no restart)', oneLofi(s1) && (await ev('AU.track')) === 2, s1);
  // ---------------------------------------------------------------- 2. Saigon -> Holdfast (through the gallery)
  await ev('document.getElementById("toMenu").click(); 0'); await until(ev, '!document.getElementById("menu").hidden', 20, 300);
  await ev('document.querySelector(\'.mcard[data-world="holdfast"]\').click(); 0');
  check('Holdfast opens in its frame and drives the shared player', await until(ev, `!!(document.getElementById("hfFrame") && ${HF}.HFAPI && ${HF}.HFAPI.MW === window.LW)`, 240, 500));
  const s2 = await win(4000); check('2. Saigon -> Holdfast: one Lofi stream, same track', oneLofi(s2) && (await ev('AU.track')) === 2, s2);
  // ---------------------------------------------------------------- 3. Holdfast -> Civilization Loop
  await ev(`${HF}.HFAPI.exit(); 0`); await until(ev, '!document.getElementById("menu").hidden', 20, 300);
  await ev('document.querySelector(\'.mcard[data-world="civloop"]\').click(); 0');
  check('Civilization Loop opens in its frame and drives the shared player', await until(ev, `!!(document.getElementById("clFrame") && ${CLF}.CL && ${CLF}.CL.S && ${CLF}.CL_SOUND && ${CLF}.CL_SOUND.MW() === window.LW)`, 240, 500));
  const s3 = await win(4000); check('3. Holdfast -> Civilization Loop: one Lofi stream, same track', oneLofi(s3) && (await ev('AU.track')) === 2, s3);
  // Civilization Loop's panel: shared Lofi only, and its controls act on the shared player
  await ev(`${CLF}.document.getElementById('bMusic').click(); 0`); await wait(300);
  const p1 = JSON.parse(await ev(`JSON.stringify((() => { const d = ${CLF}.document; return { open: !d.getElementById('music').classList.contains('hidden'), name: d.getElementById('mName').textContent, num: d.getElementById('mNum').textContent, playing: d.getElementById('mPlay').classList.contains('playing') }; })())`));
  check('Civilization Loop panel shows the shared Lofi track and play state', p1.open && p1.playing && /Lofi radio · 3\//.test(p1.num), p1);
  await ev(`${CLF}.document.getElementById('mNext').click(); 0`); await ev(`${CLF}.document.getElementById('mPrev').click(); 0`); await ev(`${CLF}.document.getElementById('mMuteMusic').click(); 0`); await wait(700);
  const pm = JSON.parse(await ev('JSON.stringify({ track: AU.track, mute: AU.mute.music, gain: AU.mus.gain.value, ambGain: AU.amb.gain.value })'));
  check('panel: next/previous and the music mute act on the shared player (music gain 0, ambience gain kept)', pm.track === 2 && pm.mute && pm.gain < 0.02 && pm.ambGain > 0.1, pm);
  // 10 (part). ambience is independent of the music: with the music muted, the soundscape still sounds
  check('Civilization Loop soundscape runs on the shared context', await until(ev, `!!(${CLF}.CL_SOUND.amb && ${CLF}.CL_SOUND.amb.state.on && ${CLF}.CL_SOUND.amb.state.ctx === AU.ctx)`, 20, 500));
  await wait(3500); const am = await win(2500);
  check('10. ambience plays on with the music muted (ambience signal present; still no 8-bit, no second stream)', am.rms.amb > 0.0003 && am.rms.chip < QUIET && am.chipBars === 0 && am.ac === 1, am);
  await ev(`${CLF}.document.getElementById('mMuteMusic').click(); 0`);
  await ev(`(() => { const i = ${CLF}.document.getElementById('mVolAmb'); i.value = 30; i.dispatchEvent(new Event('input')); })(); 0`); await wait(300);
  check('panel: the ambience slider sets its own layer only', JSON.parse(await ev('JSON.stringify(AU.vol.amb === 0.3 && !AU.mute.music && AU.vol.music > 0.5)')));
  const prog = JSON.parse(await ev(`JSON.stringify((() => { const s = ${CLF}.CL_SOUND, hs = (era, night, rain) => s.humanScene({ era, pop: 300, civ: { status: 'living' }, world: { ver: 1 } }, { night, weather: { rain }, T: { trains: [1], planes: [1, 2], cars: [] } }), P = { plateaus: ['roost-flock','nest-colony','aerie-town','lattice-city','crown-metropolis','sunweave-civilization','celestial-canopy','neon-grid','aurora-metropolis'].map((id, rank) => ({ id, rank })) }, as = (id, night) => s.avianScene({ civ: { plateau: id, structures: [] }, P }, { night, rain: 0 });
    return { h0: hs(0, 0, 0), h3: hs(3, 0, 0), h6: hs(6, 0.8, 0), hr: hs(1, 0, 0.8), a0: as('roost-flock', 0), a4: as('crown-metropolis', 0), a8: as('aurora-metropolis', 0.8) }; })())`));
  const keys = o => Object.keys(o.spots).filter(k => o.spots[k] > 0);
  check('Human progression: cave fire and birds -> factories (steam, clank, trains) -> cyberpunk (flybys, blips, electric hum)', prog.h0.beds.fire > 0 && prog.h0.spots.bird > 0 && prog.h3.spots.steam > 0 && prog.h3.spots.clank > 0 && prog.h3.spots.train > 0 && prog.h6.spots.flyby > 0 && prog.h6.spots.blip > 0 && prog.h6.beds.elec > 0.5, { h0: keys(prog.h0), h3: keys(prog.h3), h6: keys(prog.h6) });
  check('Avian progression: canopy (teal calls, wings) -> crown city (weaving, gliders, chimes) -> aurora (energy, aurora tones, sky-pods, shimmer)', prog.a0.spots.teal > 0 && prog.a0.spots.wings > 0 && prog.a4.spots.weave > 0 && prog.a4.spots.glider > 0 && prog.a8.spots.aurora > 0 && prog.a8.spots.pod > 0 && prog.a8.beds.shimmer > 0.5, { a0: keys(prog.a0), a4: keys(prog.a4), a8: keys(prog.a8) });
  const shared = ['h0', 'h3', 'h6'].flatMap(h => ['a0', 'a4', 'a8'].map(a => keys(prog[h]).filter(k => keys(prog[a]).includes(k)).length / Math.max(1, keys(prog[a]).length)));
  check('Human and Avian sound different (little overlap in their spot sounds at every stage)', Math.max(...shared) <= 0.34, shared.map(x => +x.toFixed(2)));
  check('rain brings the rain bed and quiets the birds', prog.hr.beds.rain > 0.5 && (prog.hr.spots.bird || 0) < prog.h0.spots.bird, prog.hr.beds);
  // ---------------------------------------------------------------- 4. Civilization Loop -> Tây Du Ký: Lofi continues by default
  await ev(`${CLF}.document.getElementById('toMenu').click(); 0`); await until(ev, '!document.getElementById("menu").hidden && document.getElementById("clFrame").style.display === "none"', 20, 300);
  await ev('document.querySelector(\'.mcard[data-world="tayduky"]\').click(); 0');
  check('Tây Du Ký opens in its frame and drives the shared player', await until(ev, `!!(document.getElementById("tdFrame") && ${TD}.TWNAV && ${TD}.TWNAV.biomeHere && ${TD}.TD_MW === window.LW)`, 240, 500));
  await wait(1500); const s4 = await win(4000);
  check('4. Civilization Loop -> Tây Du Ký: the shared Lofi stream continues by default (no 8-bit, one stream)', oneLofi(s4) && (await ev('AU.track')) === 2, s4);
  const tdUi = JSON.parse(await ev(`JSON.stringify((() => { const d = ${TD}.document; return { lofi: d.querySelector('[data-pl="lofi"]').getAttribute('aria-pressed'), chip: d.querySelector('[data-pl="chip"]').textContent, note: d.getElementById('plNote').textContent }; })())`));
  check('Tây Du Ký panel offers shared Lofi (active) and its exclusive 8-bit soundtrack, with the note that it replaces Lofi only here', tdUi.lofi === 'true' && /riêng|exclusive/.test(tdUi.chip) && /Tây Du Ký/.test(tdUi.note), tdUi);
  // the soundscape (place, phase, day/night, crossfades)
  check('Tây Du Ký soundscape runs on the shared context', await until(ev, `!!(${TD}.TDA.amb && ${TD}.TDA.amb.state.on && ${TD}.TDA.amb.state.ctx === AU.ctx)`, 20, 500));
  const scen = async id => { await ev(`${TD}.TWNAV.go('${id}', true); 0`); await wait(1300); return JSON.parse(await ev(`JSON.stringify((() => { const S = ${TD}.TDA.amb.state; return { here: ${TD}.TWNAV.biomeHere(), beds: S.scene.beds, spots: S.scene.spots, rev: S.scene.rev }; })())`)); };
  const lat = await scen('lat'), bcl = await scen('bcl'), tc = await scen('tc'), hqs = await scen('hqs');
  check('temple (Lôi Âm Tự): chant, bells and wooden fish, spacious', lat.here === 'lat' && lat.beds.chant > 0 && lat.spots.bell > 0 && lat.spots.woodfish > 0 && lat.rev >= 0.5, lat);
  check('demon ridge (Bạch Cốt Lĩnh): low drone and whispers, no temple bells', bcl.here === 'bcl' && bcl.beds.drone > 0 && bcl.spots.whisper > 0 && !bcl.spots.bell, bcl);
  check('heavenly palace (Thiên Cung): shimmer and chimes', tc.here === 'tc' && tc.beds.shimmer > 0.5 && tc.spots.chimes > 0, tc);
  check('Flower-Fruit Mountain: waterfall and (by day) monkeys', hqs.here === 'hqs' && hqs.beds.water > 0.5, hqs);
  const ph = JSON.parse(await ev(`JSON.stringify((() => { const f = ${TD}.TDA.sceneFor; return { peace: f('clt', 'peace', 10), sig: f('clt', 'sig', 10), night: f('clt', 'peace', 23), lat: f('lat', 'sig', 10) }; })())`));
  check('story phase: a climax darkens an ordinary place and swells a sacred one', (ph.sig.beds.drone || 0) > (ph.peace.beds.drone || 0) && !ph.sig.spots.bird && ph.peace.spots.bird > 0 && ph.lat.spots.bell > 2 && ph.lat.beds.chant > 0.5);
  check('day and night: rooster by day, frogs and crickets at night', ph.peace.spots.rooster > 0 && !ph.night.spots.rooster && ph.night.spots.frog > 0 && ph.night.beds.night > 0);
  const xf = JSON.parse(await ev(`(async () => { const w = ${TD}; w.TWNAV.go('bcl', true); await new Promise(r => setTimeout(r, 1300)); const g = w.TDA.amb.state.beds.chant.g.gain; w.TWNAV.go('lat', true); await new Promise(r => setTimeout(r, 700)); const a = g.value; await new Promise(r => setTimeout(r, 4500)); return JSON.stringify({ a, b: g.value }); })()`, true));
  check('transitions are crossfades (the temple chant fades in over seconds)', xf.b > 0 && xf.a < xf.b * 0.8, xf);
  // ---------------------------------------------------------------- 5. select 8-bit in Tây Du Ký: it replaces Lofi in the same player
  const before8 = JSON.parse(await ev('JSON.stringify({ track: AU.track, bar: AU.bar })'));
  await ev(`${TD}.document.querySelector('[data-pl="chip"]').click(); 0`);
  await wait(6000);   // the Lofi bar already scheduled ends, its notes release; the 8-bit suite takes over
  const s5 = await win(3000), saved = JSON.parse(await ev('JSON.stringify(AU.lofiPos)'));
  check('5. selecting 8-bit replaces Lofi: only 8-bit bars scheduled, 8-bit bus sounding, Lofi bus silent, one AudioContext', s5.list === 'chip' && s5.chipBars > 0 && s5.lofiBars === 0 && s5.rms.chip > LOUD && s5.rms.lofi < QUIET && s5.ac === 1 && s5.playing, s5);
  check('the Lofi place is remembered (track and bar)', saved && saved.track === before8.track && saved.bar >= before8.bar, { before8, saved });
  const tn = JSON.parse(await ev(`JSON.stringify({ name: ${TD}.document.getElementById('tname').textContent, num: ${TD}.document.getElementById('tnum').textContent, chip: ${TD}.document.querySelector('[data-pl="chip"]').getAttribute('aria-pressed') })`));
  check('Tây Du Ký panel shows the active 8-bit playlist and track', tn.chip === 'true' && /8-bit/.test(tn.num) && /Cân Đẩu Vân|Chuông|Động|Thiên Cung|Somersault|Bells|Demon|Heavenly/.test(tn.name), tn);
  // ---------------------------------------------------------------- 6. phases and places in Tây Du Ký: arrangements change inside the same player
  const arr = []; for (const id of ['lat', 'bcl', 'tc']) { await ev(`${TD}.TWNAV.go('${id}', true); 0`); await wait(1200); arr.push(await ev('CHIP.want')); }
  await ev(`(() => { const B = ${TD}.TWS.biomes.hqs; if (B) B.phase = 'sig'; ${TD}.TWNAV.go('hqs', true); })(); 0`); await wait(1200); arr.push(await ev('CHIP.want'));
  const s6 = await win(4000);
  check('6. places and story phases ask for other arrangements (temple, demon, heaven, climax) of the same suite', arr[0] === 1 && arr[1] === 2 && arr[2] === 3 && arr[3] === 2, arr);
  check('6. ... with still one stream: only 8-bit bars, Lofi bus silent, one AudioContext', s6.list === 'chip' && s6.chipBars > 0 && s6.lofiBars === 0 && s6.rms.lofi < QUIET && s6.ac === 1, s6);
  // ---------------------------------------------------------------- 7. leave Tây Du Ký: 8-bit stops, Lofi resumes where it was
  await ev(`${TD}.document.getElementById('toMenu').click(); 0`);
  await until(ev, '!document.getElementById("menu").hidden && document.getElementById("tdFrame").style.display === "none"', 20, 300);
  const back = JSON.parse(await ev('JSON.stringify({ list: AU.list, track: AU.track, bar: AU.bar, lofiPos: AU.lofiPos, want: CHIP.want })'));
  check('7. leaving Tây Du Ký returns the player to Lofi at its remembered track and bar', back.list === 'lofi' && back.track === saved.track && back.bar === saved.bar && back.lofiPos === null && back.want === null, { back, saved });
  await wait(4500); const s7 = await win(4000);
  check('7. ... the 8-bit suite has stopped (its bus silent, no 8-bit bars) and Lofi plays (one stream)', oneLofi(s7), s7);
  // ---------------------------------------------------------------- 8. the gallery shows the shared playlist again
  const g8 = JSON.parse(await ev('JSON.stringify({ track: document.getElementById("mtrack").textContent, expect: lwTitle(TRACKS[AU.track]), playing: document.getElementById("mplay").classList.contains("playing") })'));
  check('8. back in the gallery: the shared Lofi track is shown and playing', g8.track === g8.expect && g8.playing, g8);
  // ---------------------------------------------------------------- 9. the 8-bit option exists nowhere else
  const absent = JSON.parse(await ev(`JSON.stringify((() => { const has = d => !!d.querySelector('[data-pl="chip"]') || /8-bit/i.test(d.body.textContent || ''); return { gallery: has(document), holdfast: has(${HF}.document), civloop: has(${CLF}.document), tayduky: !!${TD}.document.querySelector('[data-pl="chip"]') }; })())`));
  check('9. the 8-bit option is absent from the gallery/Saigon page, Holdfast and Civilization Loop (present only in Tây Du Ký)', !absent.gallery && !absent.holdfast && !absent.civloop && absent.tayduky, absent);
  check('9. ... and never saved in the shared preferences', JSON.parse(await ev('JSON.stringify(!/chip/.test(localStorage.getItem("saigonlofi") || ""))')));
  // Tây Du Ký (8-bit) -> gallery -> Holdfast: the gallery hands back Lofi before any other world opens
  await ev('document.querySelector(\'.mcard[data-world="tayduky"]\').click(); 0'); await until(ev, `document.getElementById("tdFrame").style.display !== "none"`, 40, 300); await wait(1500);
  await ev(`${TD}.document.querySelector('[data-pl="chip"]').click(); 0`); await wait(800);
  await ev(`${TD}.document.getElementById('toMenu').click(); 0`); await until(ev, '!document.getElementById("menu").hidden', 20, 300);
  await ev('document.querySelector(\'.mcard[data-world="holdfast"]\').click(); 0'); await until(ev, `document.getElementById("hfFrame").style.display !== "none"`, 40, 300);
  await wait(4500); const s9 = await win(4000);
  check('Tây Du Ký (8-bit) -> gallery -> Holdfast: Holdfast hears the shared Lofi only', oneLofi(s9), s9);
  await ev(`${HF}.HFAPI.exit(); 0`); await until(ev, '!document.getElementById("menu").hidden', 20, 300);
  // ---------------------------------------------------------------- 10. ambience independent of the music (Saigon): muting the ambience leaves the music untouched
  await ev('document.querySelector(\'.mcard[data-world="saigon"]\').click(); 0'); await until(ev, 'document.getElementById("menu").hidden', 40, 300); await wait(1200);
  const a0 = await win(2000); await ev('document.getElementById("muteAmb").click(); 0'); await wait(1500); const a1 = await win(4000);
  const sv = JSON.parse(await ev('JSON.stringify({ mute: AU.mute.amb, ambGain: AU.amb.gain.value, saved: JSON.parse(localStorage.getItem("saigonlofi")) })'));
  check('10. muting the ambience silences only the ambience layer: the music keeps its signal, one stream', sv.mute && sv.ambGain < 0.02 && oneLofi(a1), { a0: a0.rms, a1: a1.rms, ambGain: sv.ambGain });
  check('preferences saved (mute, volumes, shared track; no playlist field)', sv.saved.mute && sv.saved.mute.amb === true && sv.saved.list === undefined && sv.saved.track === 2, { mute: sv.saved.mute, track: sv.saved.track, list: sv.saved.list });
  // ---------------------------------------------------------------- reload: preferences come back, always on the shared Lofi playlist
  await send('Page.reload', {}); await until(ev, 'typeof AU !== "undefined" && typeof MENU !== "undefined" && MENU.built', 60, 500); await wait(800);
  const rl = JSON.parse(await ev('JSON.stringify({ list: AU.list, track: AU.track, mute: AU.mute, vamb: AU.vol.amb })'));
  check('after a reload: Lofi, its track, mutes and volumes restored', rl.list === 'lofi' && rl.track === 2 && rl.mute.amb === true && rl.vamb === 0.3, rl);
  check('no page errors in any frame', errors.length === 0, errors.slice(0, 4));
});
console.log(fails.length ? `FAIL (${fails.length} of ${n})` : `PASS (${n} checks)`); process.exit(fails.length ? 1 : 0);
