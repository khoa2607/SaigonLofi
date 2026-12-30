// Adds audio files to the radio's library (js/library.js). Needs ffmpeg and ffprobe on the PATH.
//   node tools/music-import.mjs <folder>     import every audio file in <folder> that has a <same name>.json beside it
//   node tools/music-import.mjs --check      verify the library: files exist, decode, are distinct, and match the recorded hash, length and loudness
// The .json holds what cannot be measured: { "id", "title", "titleEn", "artist", "ai", "lang", "vocal", "genre": [], "mood": [], "bpm" (optional), "set" (optional release name), "source", "license" }.
// Each file is loudness-normalised (EBU R128, two passes, linear gain), trimmed of leading/trailing silence, encoded to music/<id>.mp3, and measured.
// A record without rights information, or a file that is silent or a duplicate, is refused. Importing an existing id replaces it.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import vm from 'vm'; import { spawnSync } from 'child_process'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), LIBF = path.join(root, 'js/library.js'), OUT = path.join(root, 'music');
const run = (cmd, a) => { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(cmd + ' failed: ' + (r.error || r.stderr.slice(-400))); return r; };
export const readLibrary = () => vm.runInNewContext(fs.readFileSync(LIBF, 'utf8').replace("'use strict';", '') + ';JSON.stringify(LIBRARY)');
const load = () => JSON.parse(readLibrary());
const measure = (f, pre) => { const e = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', (pre ? pre + ',' : '') + 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']).stderr; return JSON.parse(e.slice(e.lastIndexOf('{'), e.lastIndexOf('}') + 1)); };
const dur = f => +run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout;
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 16);
const pcm = f => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '4000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); if (r.status !== 0 || r.stderr.length) throw new Error('does not decode cleanly: ' + f + ' ' + r.stderr); return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~3))); };
// loudness contour (0.5 s steps): two encodes of one recording correlate near 1
const contour = f => { const x = pcm(f), o = []; for (let i = 0; i + 2000 <= x.length; i += 2000) { let s = 0; for (let j = i; j < i + 2000; j++) s += x[j] * x[j]; o.push(Math.log(1e-6 + s / 2000)); } return o; };
const corr = (a, b) => { const n = Math.min(a.length, b.length); let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i] / n; mb += b[i] / n; } let ab = 0, aa = 0, bb = 0; for (let i = 0; i < n; i++) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2; } return ab / Math.sqrt(aa * bb || 1); };
function valid(m, name) {
  const need = ['id', 'title', 'artist', 'source', 'license']; for (const k of need) if (!m[k]) throw new Error(`${name}: "${k}" is missing`);
  if (!/^[a-z0-9-]+$/.test(m.id)) throw new Error(`${name}: id must be lower-case letters, digits and dashes`); if (typeof m.vocal !== 'boolean') throw new Error(`${name}: "vocal" must be true or false`);
  if (m.vocal !== !!m.lang) throw new Error(`${name}: a vocal track needs "lang" (e.g. "vi"), an instrumental must not have one`); if (!Array.isArray(m.genre) || !Array.isArray(m.mood)) throw new Error(`${name}: "genre" and "mood" must be lists`);
}
function write(lib) {
  const s = fs.readFileSync(LIBF, 'utf8'), a = s.indexOf('/* library:begin */'), b = s.indexOf('/* library:end */');
  fs.writeFileSync(LIBF, s.slice(0, a) + '/* library:begin */\n' + lib.map(k => '  ' + JSON.stringify(k)).join(',\n') + (lib.length ? '\n' : '') + s.slice(b));
}
const arg = process.argv[2];
if (arg === '--check') {
  const lib = load(), bad = [], cs = []; const ids = new Set(), shas = new Set();
  for (const k of lib) { const f = path.join(root, k.src); try { valid(k, k.id); if (ids.has(k.id)) throw new Error('duplicate id'); ids.add(k.id); const h = sha(f); if (h !== k.sha) throw new Error('file changed since import'); if (shas.has(h)) throw new Error('duplicate file'); shas.add(h); if (Math.abs(dur(f) - k.dur) > 0.5) throw new Error('duration differs');
    const L = +measure(f).input_i; if (Math.abs(L - k.lufs) > 0.5) throw new Error('loudness differs'); const c = contour(f); for (const o of cs) if (corr(c, o.c) > 0.97) throw new Error('same recording as ' + o.id); cs.push({ id: k.id, c }); } catch (e) { bad.push(k.id + ': ' + e.message); } }
  const n = f => lib.filter(f).length; console.log(JSON.stringify({ tracks: lib.length, vietnameseVocal: n(k => k.lang === 'vi'), internationalVocal: n(k => k.vocal && k.lang !== 'vi'), instrumental: n(k => !k.vocal), minutes: Math.round(lib.reduce((a, k) => a + k.dur, 0) / 60), lufs: lib.length ? [Math.min(...lib.map(k => k.lufs)), Math.max(...lib.map(k => k.lufs))] : [] }));
  for (const b of bad) console.log('FAIL ' + b); console.log(bad.length ? 'FAIL' : 'PASS'); process.exit(bad.length ? 1 : 0);
} else if (arg) {
  fs.mkdirSync(OUT, { recursive: true }); const lib = load(); let n = 0;
  for (const f of fs.readdirSync(arg).filter(f => /\.(wav|flac|mp3|m4a|ogg|opus|aiff?)$/i.test(f)).sort()) {
    const src = path.join(arg, f), side = src.replace(/\.\w+$/, '.json'); if (!fs.existsSync(side)) { console.log(`skip ${f}: no ${path.basename(side)}`); continue; }
    const m = JSON.parse(fs.readFileSync(side, 'utf8')); valid(m, f); const trim = 'silenceremove=start_periods=1:start_threshold=-55dB,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse';
    const a = measure(src, trim); if (!(+a.input_i > -50)) throw new Error(f + ': silent'); const out = path.join(OUT, m.id + '.mp3');
    // plain gain up to a true peak of -1.5 dB, never dynamic compression; what is left of the difference is evened out by the player (lufs)
    const gain = Math.min(-16 - a.input_i, -1.5 - a.input_tp); run('ffmpeg', ['-y', '-v', 'error', '-i', src, '-map', '0:a:0', '-map_metadata', '-1', '-af', `${trim},volume=${gain.toFixed(2)}dB`, '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '4', '-metadata', 'title=' + m.title, '-metadata', 'artist=' + m.artist, '-metadata', 'copyright=' + m.license, out]);
    const rec = { id: m.id, title: m.title, titleEn: m.titleEn, artist: m.artist, ai: !!m.ai, lang: m.lang || null, vocal: m.vocal, genre: m.genre, mood: m.mood, bpm: m.bpm, set: m.set, src: 'music/' + m.id + '.mp3', dur: +dur(out).toFixed(1), lufs: +(+measure(out).input_i).toFixed(1), source: m.source, license: m.license, sha: sha(out) };
    const at = lib.findIndex(k => k.id === m.id); if (lib.some((k, i) => i !== at && k.sha === rec.sha)) throw new Error(f + ': already in the library'); if (at >= 0) lib[at] = rec; else lib.push(rec); n++; console.log(`${rec.id}  ${rec.dur}s  ${rec.lufs} LUFS`);
  }
  write(lib); console.log(`${n} imported, ${lib.length} in the library`);
} else console.log('usage: node tools/music-import.mjs <folder> | --check');
