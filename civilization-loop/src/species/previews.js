// Pixel-art previews for the New World screen (drawn by code, like all art in Civilization Loop). Each painter draws one 120 x 72 logical-pixel scene
// into a 2D context; the page scales it by an integer factor with smoothing off. The scene reads left to right as the civilization's arc.
// Human: a river valley from a cave fire and thatched huts through a pagoda, brick factory chimneys and a glass tower to a neon cyberpunk spire.
// Avian (Crested Teal): a canopy from woven nests and a lattice aerie through a crown-city platform and a solar sail to a neon tower and an aurora ring.
const W = 120, H = 72;
function px(g) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  return { r, p: (x, y, c) => r(x, y, 1, 1, c) };
}
function sky(g, top, mid, bot) { const { r } = px(g); for (let y = 0; y < H; y++) { const k = y / H, c = k < 0.5 ? mixc(top, mid, k * 2) : mixc(mid, bot, (k - 0.5) * 2); r(0, y, W, 1, c); } }
function mixc(a, b, t) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), m = s => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t); return `rgb(${m(16)},${m(8)},${m(0)})`; }
// a seeded hash so the stars and leaves are the same on every draw
const hh = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function paintHumanPreview(g) {
  const { r, p } = px(g);
  // sky: dawn on the left, neon night on the right
  for (let x = 0; x < W; x++) { const k = x / W; for (let y = 0; y < 46; y++) { const t = y / 46; r(x, y, 1, 1, mixc(k < 0.55 ? '#f6c98a' : '#3a2f6a', k < 0.55 ? '#9fd0e0' : '#141a34', k < 0.55 ? t * 0.9 : Math.min(1, t + (k - 0.55) * 1.4))); } }
  for (let i = 0; i < 26; i++) { const x = 70 + hh(i, 1, 3) * 50, y = hh(i, 2, 3) * 26; p(x, y, hh(i, 3, 3) > 0.5 ? '#ffffff' : '#bfc8ff'); }
  // far hills, the river valley floor, the river
  for (let x = 0; x < W; x++) { const hgt = 8 + Math.round(5 * Math.sin(x * 0.09) + 3 * Math.sin(x * 0.23)); r(x, 46 - hgt, 1, hgt, x < 66 ? '#6f9a6a' : '#2c3560'); }
  r(0, 46, W, 26, '#7cae4e'); r(66, 46, 54, 26, '#3d4f4a');
  for (let x = 0; x < W; x++) { const y = 60 + Math.round(2 * Math.sin(x * 0.12)); r(x, y, 1, 4, x < 66 ? '#4f9fd0' : '#3a5f9a'); if ((x + y) % 7 === 0) p(x, y, x < 66 ? '#bfe6ff' : '#ff6fd8'); }
  // 1. cave mouth and a fire
  r(2, 34, 14, 12, '#6e5a4a'); r(4, 38, 9, 8, '#2a1f1a'); r(7, 43, 3, 2, '#f0a030'); p(8, 42, '#ffe08a'); p(7, 41, '#f06030');
  // 2. thatched huts
  for (const [x, c] of [[19, '#d9a84e'], [27, '#c99a40']]) { r(x, 40, 7, 6, '#a8784a'); for (let i = 0; i < 4; i++) r(x - 1 + i, 39 - i, 9 - i * 2, 1, c); p(x + 3, 43, '#3a2a1a'); }
  // 3. a pagoda (the kingdom)
  { const x = 38; r(x + 2, 30, 8, 16, '#e4d6b8'); for (const [y, w] of [[29, 14], [34, 12], [39, 10]]) { r(x + 6 - w / 2, y, w, 2, '#b8402e'); p(x + 6 - w / 2, y - 1, '#b8402e'); p(x + 5 + w / 2, y - 1, '#b8402e'); } r(x + 5, 24, 2, 5, '#b8402e'); p(x + 6, 23, '#f0c46a'); r(x + 5, 42, 2, 4, '#5a3a2a'); }
  // 4. brick factory with chimneys and smoke
  { const x = 53; r(x, 37, 13, 9, '#a85a3e'); for (let i = 0; i < 3; i++) { r(x + 1 + i * 4, 35, 3, 2, '#8a4a34'); } r(x + 2, 24, 2, 13, '#8a4030'); r(x + 8, 27, 2, 10, '#8a4030'); for (let i = 0; i < 6; i++) { p(x + 2 + i, 22 - i, '#c8c0b8'); p(x + 9 + i, 25 - i, '#b8b0a8'); } for (let i = 0; i < 3; i++) r(x + 2 + i * 4, 40, 2, 2, '#ffd27a'); }
  // 5. a glass tower
  { const x = 70; r(x, 18, 9, 28, '#6a8aa8'); for (let y = 20; y < 44; y += 3) for (let i = 0; i < 3; i++) r(x + 1 + i * 3, y, 2, 2, hh(i, y, 5) > 0.35 ? '#ffe7a0' : '#3a4a6a'); r(x + 4, 14, 1, 4, '#9ab0c8'); }
  // 6. a neon cyberpunk spire, a holo sign and a flying car
  { const x = 84; r(x, 10, 12, 36, '#1e2240'); for (let y = 12; y < 44; y += 2) { r(x + 1, y, 10, 1, y % 4 ? '#2b3366' : '#36e0e0'); } r(x + 5, 3, 2, 7, '#e05ad8'); p(x + 5, 2, '#ffd6ff'); r(x - 3, 20, 3, 7, '#ff4fb8'); p(x - 2, 21, '#ffd6f0'); p(x - 2, 24, '#ffd6f0');
    r(100, 22, 12, 24, '#262a50'); for (let y = 24; y < 44; y += 3) for (let i = 0; i < 3; i++) r(101 + i * 4, y, 2, 1, hh(i, y, 9) > 0.45 ? '#ff6fd8' : '#4ae0f0'); r(104, 12, 7, 5, '#3ae0ff'); r(105, 13, 5, 3, '#0e2a40'); p(107, 14, '#ffffff');
    r(76, 8, 6, 2, '#c8d0ff'); r(77, 7, 3, 1, '#8890c0'); p(75, 9, '#ff4f6a'); for (let i = 1; i < 6; i++) p(76 - i * 2, 9, `rgba(80,240,255,${0.6 - i * 0.1})`); }
  // people: small figures on the valley floor
  for (const [x, c] of [[14, '#6a4a3a'], [33, '#3a5a8a'], [49, '#8a3a3a'], [64, '#2a2a2a'], [97, '#e05ad8']]) { r(x, 47, 1, 3, c); p(x, 46, '#e8c0a0'); }
}

export function paintAvianPreview(g) {
  const { r, p } = px(g);
  // sky: a clear morning on the left, the aurora night on the right
  for (let x = 0; x < W; x++) { const k = x / W; for (let y = 0; y < H; y++) { const t = y / H; r(x, y, 1, 1, mixc(k < 0.55 ? '#bfe8e0' : '#1a2a4a', k < 0.55 ? '#7cc4b8' : '#0c1426', Math.min(1, t + (k < 0.55 ? 0 : (k - 0.55) * 1.6)))); } }
  for (let x = 66; x < W; x++) { const y = 10 + Math.round(4 * Math.sin(x * 0.11)); for (let i = 0; i < 6; i++) p(x, y + i, `rgba(${80 + i * 20},${240 - i * 18},${200 - i * 10},${0.32 - i * 0.05})`); }
  for (let i = 0; i < 20; i++) p(70 + hh(i, 4, 7) * 48, hh(i, 5, 7) * 30, '#e6f0ff');
  // the forest floor and a sea of crowns
  r(0, 62, W, 10, '#2e5a3a');
  const crown = (cx, cy, rr, c1, c2) => { for (let y = -rr; y <= rr; y++) for (let x = -rr - 2; x <= rr + 2; x++) { if (x * x / ((rr + 2) * (rr + 2)) + y * y / (rr * rr) > 1) continue; r(cx + x, cy + y, 1, 1, hh(cx + x, cy + y, 11) > 0.72 ? c2 : c1); } };
  for (let i = 0; i < 12; i++) { const x = 4 + i * 10 + (i % 2) * 3, night = x > 66; crown(x, 58 - (i % 3) * 2, 6, night ? '#24503a' : '#4c9a48', night ? '#2f6a4a' : '#7cc45a'); }
  // 1. woven nests on the branches and the teal flying
  { r(12, 36, 2, 22, '#6a4a2e'); crown(13, 32, 7, '#4c9a48', '#86cc5c'); for (const [x, y] of [[7, 38], [17, 34]]) { r(x, y, 6, 3, '#b8864e'); r(x + 1, y + 1, 4, 1, '#7a5430'); } }
  const teal = (x, y, f) => { r(x, y, 4, 2, '#2f9f9a'); p(x + 4, y, '#f0c46a'); p(x + 3, y - 1, '#1d6a68'); p(x + 1, y + (f ? -1 : 2), '#86e0d8'); p(x + 2, y + (f ? -1 : 2), '#86e0d8'); };
  teal(22, 20, 1); teal(30, 26, 0); teal(5, 22, 0);
  // 2. a lattice aerie
  { const x = 34; for (let y = 26; y < 60; y += 1) { p(x + ((y >> 1) % 2 ? 0 : 6), y, '#8a6a42'); if (y % 4 === 0) r(x, y, 7, 1, '#a88456'); } r(x - 2, 24, 11, 3, '#c89a58'); r(x, 21, 7, 3, '#b8864e'); p(x + 3, 20, '#f0c46a'); }
  // 3. a crown-city platform with pennants and a bridge
  { const x = 46; r(x + 4, 30, 3, 30, '#6a4a2e'); r(x, 28, 14, 3, '#d9b06a'); r(x + 2, 22, 4, 6, '#e4cc94'); r(x + 8, 20, 4, 8, '#e4cc94'); p(x + 3, 24, '#3a2a1a'); p(x + 9, 23, '#3a2a1a'); r(x + 10, 16, 1, 4, '#5a3a2a'); r(x + 11, 16, 3, 2, '#e05a3a'); for (let i = 0; i < 14; i++) p(x - 12 + i, 26 + Math.round(Math.abs(i - 7) / 3), '#c8a070'); }
  // 4. a tensioned solar sail
  { const x = 62; r(x + 3, 30, 2, 30, '#5a5048'); for (let y = 0; y < 10; y++) r(x + y / 2, 20 + y, 10 - y, 1, y % 2 ? '#e8c860' : '#f6e08a'); p(x + 4, 19, '#ffffff'); }
  // 5. a neon tower with banded windows and elevator lights
  { const x = 78; r(x, 12, 11, 50, '#1c2c48'); for (let y = 14; y < 60; y += 2) r(x + 1, y, 9, 1, (y >> 1) % 3 ? '#24406a' : '#36e0c8'); r(x + 4, 4, 3, 8, '#2f6a8a'); p(x + 5, 3, '#9af0ff'); r(x + 2, 30, 1, 2, '#ffffff'); r(x + 8, 44, 1, 2, '#ffffff'); for (let i = 0; i < 12; i++) p(x - 6 + i, 63, `rgba(60,255,235,${0.25})`); }
  // 6. the aurora ring and a sky-pod
  { const cx = 104, cy = 30; for (let a = 0; a < 6.28; a += 0.05) { const x = cx + Math.cos(a) * 11, y = cy + Math.sin(a) * 5; p(x, y, a < 3.14 ? '#7af0ff' : '#b49cff'); } r(cx - 1, cy + 5, 2, 27, '#28385a'); p(cx, cy, '#ffffff'); r(94, 16, 5, 2, '#9af0e0'); p(99, 16, '#ffffff'); for (let i = 1; i < 5; i++) p(94 - i * 2, 17, `rgba(150,120,255,${0.5 - i * 0.1})`); }
  teal(108, 50, 1); teal(70, 40, 0);
}
export const PREVIEW_SIZE = [W, H];
