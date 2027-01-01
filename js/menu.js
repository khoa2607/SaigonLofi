'use strict';
// ===== Lofi Worlds — main menu ("windows at dusk"): world gallery shown before any world boots =====
// The menu lives in the same page as the Saigon world so the lofi radio keeps playing between them.
// A URL with any query (e.g. ?era=2&time=night, used by tests and shared links) or #saigon skips the menu and boots Saigon directly.
const MENU = { open: false, entered: false, T: 2, cvs: [] };
Object.assign(UI, {
  'menu.title': ['Lofi Worlds', 'Lofi Worlds'],
  'menu.h1': ['Hôm nay bạn muốn ở đâu?', 'Where do you want to be today?'],
  'menu.sub': ['Chọn một thế giới nhỏ. Ngồi lại, nghe nhạc, để thời gian trôi chậm.', 'Pick a little world. Sit back, listen, let time slow down.'],
  'menu.cont': ['Tiếp tục', 'Continue'], 'menu.saigon': ['Sài Gòn', 'Saigon'], 'menu.cont.go': ['Vào lại', 'Jump back in'],
  'menu.live': ['Đang mở', 'Open'], 'menu.soon': ['Sắp ra mắt', 'Coming soon'], 'menu.enter': ['Vào thế giới →', 'Enter world →'],
  'menu.soon.tip': ['Đang được vẽ từng pixel. Hẹn bạn sớm thôi.', 'Still being drawn, pixel by pixel. See you soon.'],
  'menu.foot': ['Những thế giới mới sẽ được thắp sáng dần.', 'More worlds light up over time.'],
  'menu.play': ['Bật / tắt nhạc lofi', 'Play / pause the lofi radio'], 'menu.radio': ['lofi radio', 'lofi radio'], 'menu.paused': ['nhạc đang tắt', 'music paused'],
  'menu.back': ['Lofi Worlds', 'Lofi Worlds'], 'menu.back.t': ['Về sảnh chọn thế giới (Esc)', 'Back to the world gallery (Esc)'],
  'w.saigon': ['Sài Gòn qua năm tháng', 'Saigon Through Time'], 'w.saigon.d': ['Bốn thập kỷ, một góc phố: mưa chiều, cà phê và tiếng xe.', 'Four decades, one street corner: rain, coffee and motorbikes.'],
  'w.snow': ['Núi Tuyết', 'Snow Mountain'], 'w.snow.d': ['Cáp treo, nhà gỗ ấm và tuyết rơi chậm.', 'Chairlifts, a warm chalet and slow snow.'],
  'w.wild': ['Thế Giới Hoang Dã', 'Wildlife World'], 'w.wild.d': ['Những khu sinh thái nhỏ, ai cũng có nhà.', 'Tiny habitats where everyone has a home.'],
  'w.clean': ['Thành Phố Xanh Lại', 'Clean-Up World'], 'w.clean.d': ['Robot nhỏ dọn dẹp, cây xanh mọc lại.', 'Little robots tidy up; the green grows back.'],
  'w.ocean': ['Đại Dương', 'Ocean Life'], 'w.ocean.d': ['Ánh sáng xuyên nước, sứa phát quang.', 'Sunbeams through water, glowing jellyfish.'],
  'w.holdfast': ['Holdfast — Bên bờ sinh tồn', 'Holdfast — Edge of Survival'], 'w.holdfast.d': ['Một khu định cư có tường bao, sống sót giữa đại dịch xác sống.', 'A walled settlement holding out through the zombie years.'],
  'w.tayduky': ['Tây Du Ký — Huyền Thoại Sống', 'Journey to the West — Living Legend'], 'w.tayduky.d': ['Bốn thầy trò, vạn dặm thỉnh kinh. Một thế giới thần thoại đang sống.', 'Four pilgrims, ten thousand miles. A mythic world, alive.'],
  'w.civloop': ['Vòng Lặp Văn Minh', 'Civilization Loop'], 'w.civloop.d': ['Ngắm các nền văn minh hình thành, phát triển và biến đổi. Khám phá thế giới Người và Chim.', 'Watch civilizations emerge, evolve, and transform. Explore Human and Avian worlds.'],
  'w.saigoncity': ['Sài Gòn — Thành phố sống', 'Saigon — A Living City'], 'w.saigoncity.d': ['Cả thành phố trên bản đồ thật: từ Bến Thành, Chợ Lớn đến Phú Mỹ Hưng, xe cộ và sông nước chuyển động không ngừng.', 'The whole city on its real map: from Bến Thành and Chợ Lớn to Phú Mỹ Hưng, with traffic and river life that never stop.'],
  'w.skiresort': ['Ski Resort', 'Ski Resort'], 'w.skiresort.d': ['Một khu nghỉ dưỡng trên núi tuyết: cáp treo, dốc trượt và bốn mùa. Xoay quanh thung lũng, nhập vai từng du khách.', 'A living alpine resort in 3D: gondolas, ski runs and four seasons. Orbit the valley and step into any guest\'s skis.'],
  'w.fall': ['Sau Cơn Sụp Đổ', 'After The Fall'], 'w.fall.d': ['Một vùng an toàn, đống lửa và dây đèn.', 'A safe zone, a campfire and string lights.']
});
// active worlds first, then the coming-soon cards (Snow Mountain was replaced by the Ski Resort world)
const WORLDS = [{ id: 'saigoncity', live: true }, { id: 'saigon', live: true }, { id: 'holdfast', live: true }, { id: 'tayduky', live: true }, { id: 'civloop', live: true }, { id: 'skiresort', live: true }, { id: 'wild' }, { id: 'clean' }, { id: 'ocean' }];

// ---------------------------------------------------------------- pixel-art thumbnails: 96x96 postcards, shared palette, light from the left
const MS = 96, MINK = '#2b1a16', BAY4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const mh = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const P = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, 1, 1); }, Rc = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
const Sky = (g, y0, y1, st) => { for (let y = y0; y < y1; y++) for (let x = 0; x < MS; x++) { const t = (y - y0) / (y1 - y0) * (st.length - 1), i = Math.min(st.length - 2, Math.floor(t)), f = t - i; P(g, x, y, f * 16 > BAY4[(y & 3) * 4 + (x & 3)] ? st[i + 1] : st[i]); } };
const El = (g, cx, cy, rx, ry, c) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) P(g, cx + x, cy + y, c); };
const Tri = (g, x0, yb, w, h, c) => { for (let y = 0; y < h; y++) { const hw = (y + 1) / h * w / 2; Rc(g, x0 - hw, yb - h + y, hw * 2, 1, c); } };
const Stars = (g, y1, n, s) => { for (let i = 0; i < n; i++) P(g, mh(i, s) * MS, mh(s, i) * y1, i % 4 ? '#fff2dc' : '#f9b574'); };
const Win = (g, x, y, w, h, lit, s) => { for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 3) if (mh(x + i + s, y + j) < lit) Rc(g, x + i, y + j, 1, 2, mh(i, j + s) < 0.3 ? '#fbead0' : '#f2c94c'); };
const SCENES = {
  saigon(g, t) {
    Sky(g, 0, 56, ['#3a2a4a', '#7a4a6a', '#d8806a', '#f9b574']); Stars(g, 20, 10, 3); El(g, 70, 44, 7, 7, '#ffd9a0');
    Rc(g, 14, 18, 5, 40, '#5a3a4e'); Tri(g, 16.5, 18, 6, 9, '#5a3a4e'); Rc(g, 15, 22, 3, 30, '#4a2e40'); P(g, 16, 7, '#f2c94c');
    Rc(g, 28, 30, 22, 28, '#a85a42'); Tri(g, 31, 30, 6, 12, '#8e4636'); Tri(g, 47, 30, 6, 12, '#8e4636'); Rc(g, 29, 30, 4, 28, '#95523e'); Rc(g, 45, 30, 4, 28, '#95523e'); El(g, 39, 38, 2, 2, '#f2c94c'); Rc(g, 37, 48, 4, 10, '#3a221c'); for (let y = 34; y < 54; y += 5) { P(g, 31, y, '#f2c94c'); P(g, 47, y, '#f2c94c'); }
    const shop = (x, w, h, c, roof) => { Rc(g, x, 58 - h, w, h, c); Rc(g, x - 1, 58 - h - 2, w + 2, 2, roof); Win(g, x + 1, 58 - h + 2, w - 2, h - 8, 0.55, x); Rc(g, x, 54, w, 4, '#3a2a30'); };
    shop(52, 12, 22, '#e8c88a', '#c8734f'); shop(64, 10, 16, '#c9d8b8', '#95523e'); shop(74, 13, 26, '#f2c0b0', '#c8734f'); shop(87, 9, 18, '#e0d0a0', '#95523e');
    for (let x = 53; x < 96; x += 7) { P(g, x, 56, '#e8402e'); P(g, x, 57, '#ff7a4a'); }
    Rc(g, 0, 58, MS, 8, '#5a4c50'); for (let x = 0; x < MS; x += 6) Rc(g, x, 61, 3, 1, '#e8cc84');
    const mx = (t * 18) % 130 - 20; Rc(g, mx, 61, 7, 3, '#c9384c'); Rc(g, mx + 2, 57, 3, 4, '#3a2a30'); P(g, mx + 3, 56, '#f9b574'); for (let i = 1; i < 8; i++) P(g, mx + 7 + i, 62, i < 4 ? '#fff2c0' : '#e8cc84');
    Rc(g, 0, 66, MS, 3, '#d8ccb6'); Sky(g, 69, 96, ['#4f8e8a', '#3e7a7a', '#2c5a62']);
    for (let i = 0; i < 14; i++) Rc(g, (mh(i, 9) * MS + t * 4 * (i % 3 + 1)) % MS, 72 + (mh(9, i) * 22 | 0), 3, 1, '#7ab8b0');
    for (let x = 52; x < 96; x += 3) if (mh(x, 1) < 0.7) Rc(g, x, 70, 1, 3 + (mh(x, 2) * 3 | 0), 'rgba(242,201,76,.55)');
    const bx = 18 + Math.sin(t * 0.6) * 3; Rc(g, bx, 82, 18, 3, '#6e4c3c'); Rc(g, bx + 2, 85, 14, 2, '#4a3028'); Rc(g, bx + 6, 77, 7, 5, '#f4e6cc'); P(g, bx + 8, 79, '#f2c94c');
  },
  snow(g, t) {
    Sky(g, 0, 60, ['#1a2240', '#2a3a64', '#4a5a8a', '#7a7aa8']); Stars(g, 40, 24, 7); El(g, 20, 16, 6, 6, '#eef0f4'); El(g, 22, 15, 5, 5, '#2a3a64');
    for (let x = 0; x < MS; x++) { const h1 = 34 + Math.abs(((x * 1.3) % 40) - 20) * 0.9, h2 = 44 + Math.abs(((x * 1.7 + 13) % 34) - 17) * 0.7; for (let y = h1 | 0; y < 96; y++) P(g, x, y, y < h1 + 4 ? '#eef0f4' : '#8a9ac0'); for (let y = h2 | 0; y < 96; y++) P(g, x, y, y < h2 + 3 ? '#f6f6fa' : '#b8c8e0'); }
    for (let x = 0; x < MS; x++) { const h = 64 + x * 0.22; for (let y = h | 0; y < 96; y++) P(g, x, y, (x + y) % 9 === 0 ? '#dfe6f2' : '#eef0f4'); }
    for (let i = 0; i < 96; i++) P(g, 96 - i, 18 + i * 0.5, '#2a2a3a');
    for (let k = 0; k < 4; k++) { const p = ((t * 6 + k * 26) % 104) - 4, x = 96 - p, y = 18 + p * 0.5; Rc(g, x, y, 1, 4, '#2a2a3a'); Rc(g, x - 2, y + 4, 5, 2, '#c9384c'); }
    Rc(g, 14, 66, 22, 14, '#6e4c3c'); Tri(g, 25, 66, 28, 10, '#f6f6fa'); Rc(g, 19, 70, 4, 4, '#ffd27a'); Rc(g, 28, 70, 4, 4, '#ffd27a'); Rc(g, 23, 74, 4, 6, '#3a2420'); Rc(g, 31, 54, 2, 6, '#5a4a48');
    for (const [x, y, h] of [[6, 84, 14], [44, 82, 12], [52, 88, 16], [80, 90, 13], [90, 86, 10]]) { Tri(g, x, y, 9, h, '#2f5a44'); for (let j = 3; j < h; j += 4) Rc(g, x - (j / h) * 4, y - h + j, (j / h) * 8, 1, '#eef0f4'); }
    for (let i = 0; i < 40; i++) P(g, (mh(i, 3) * MS + Math.sin(t + i) * 2) % MS, (mh(3, i) * MS + t * 8 * (1 + i % 3)) % MS, '#ffffff');
  },
  wild(g, t) {
    Sky(g, 0, 58, ['#f2a070', '#f9c48a', '#fbe0a8']); El(g, 48, 52, 12, 12, '#fff0c0');
    for (let x = 0; x < MS; x++) { const h = 50 + Math.sin(x / 9) * 3; for (let y = h | 0; y < 62; y++) P(g, x, y, '#c08a6a'); }
    Rc(g, 0, 60, MS, 36, '#c4a454'); for (let i = 0; i < 160; i++) Rc(g, mh(i, 5) * MS, 60 + (mh(5, i) * 36 | 0), 1, 2, i % 3 ? '#a8883e' : '#dcc070');
    El(g, 62, 80, 18, 6, '#4f8e8a'); El(g, 62, 79, 15, 4, '#6fb3a8');
    for (const [x, y] of [[56, 74], [64, 73]]) { Rc(g, x, y - 6, 1, 6, '#e87a8a'); Rc(g, x - 1, y - 9, 4, 3, '#f2a0b0'); P(g, x + 3, y - 10, MINK); }
    Rc(g, 18, 34, 3, 26, '#5a3a2a'); El(g, 20, 32, 16, 4, '#3a5a2e'); El(g, 14, 29, 8, 3, '#4a6a34');
    const ex = 22 + Math.sin(t * 0.4); El(g, ex, 66, 9, 6, '#7a7078'); Rc(g, ex - 7, 69, 3, 6, '#6a6068'); Rc(g, ex + 4, 69, 3, 6, '#6a6068'); El(g, ex + 9, 63, 4, 4, '#7a7078'); Rc(g, ex + 12, 64, 2, 9, '#6a6068'); P(g, ex + 10, 62, MINK);
    El(g, ex - 13, 71, 4, 3, '#8a8088'); Rc(g, ex - 16, 73, 2, 3, '#7a7078'); Rc(g, ex - 11, 73, 2, 3, '#7a7078');
    const gx = 84; Rc(g, gx, 56, 6, 5, '#e0a050'); Rc(g, gx + 4, 40, 2, 16, '#e0a050'); Rc(g, gx + 3, 38, 4, 3, '#e0a050'); Rc(g, gx, 61, 1, 9, '#c08040'); Rc(g, gx + 5, 61, 1, 9, '#c08040');
    for (let i = 0; i < 4; i++) { const x = (t * 10 + i * 9) % 110 - 10, y = 18 + i * 3 + Math.sin(t * 3 + i) * 1.5; P(g, x, y, MINK); P(g, x - 1, y - 1, MINK); P(g, x + 1, y - 1, MINK); }
  },
  clean(g, t) {
    Sky(g, 0, 60, ['#8a9aa8', '#c8b8a8', '#f9d0a0']); for (let i = 0; i < 3; i++) for (let y = 0; y < 40; y++) P(g, 70 + i * 6 - y * 0.6, y, 'rgba(255,240,200,.35)');
    Rc(g, 4, 26, 18, 36, '#8a8288'); Rc(g, 22, 34, 12, 28, '#9a9298'); Win(g, 6, 30, 14, 26, 0.15, 2); for (let y = 30; y < 60; y += 4) Rc(g, 23, y, 10, 1, '#7a7278');
    Rc(g, 58, 30, 16, 32, '#e8d0a8'); Rc(g, 74, 22, 18, 40, '#c8e0c0'); Win(g, 60, 34, 12, 24, 0.6, 5); Win(g, 76, 26, 14, 32, 0.6, 9); for (let x = 74; x < 92; x += 3) El(g, x, 22, 2, 2, '#5c9044');
    Rc(g, 0, 62, MS, 34, '#7a7078'); for (let x = 48; x < MS; x++) for (let y = 62; y < 96; y++) if (mh(x, y) < 0.85 - (60 - x) * 0.02) P(g, x, y, mh(y, x) < 0.2 ? '#7ab25a' : '#5c9044');
    for (let i = 0; i < 18; i++) Rc(g, mh(i, 8) * 44, 66 + (mh(8, i) * 26 | 0), 2 + (i % 3), 2, i % 2 ? '#5a5258' : '#a89a8a');
    for (const [x, y] of [[54, 74], [70, 84], [86, 70]]) { Rc(g, x, y - 4, 1, 4, '#5c9044'); P(g, x - 1, y - 5, '#8ac86a'); P(g, x + 1, y - 5, '#8ac86a'); }
    const robot = (x, y, c, k) => { const b = Math.sin(t * 4 + k) > 0 ? 0 : -1; Rc(g, x, y + b, 7, 6, c); Rc(g, x + 1, y + 1 + b, 5, 2, '#24303a'); P(g, x + 2, y + 2 + b, '#7aff9a'); P(g, x + 4, y + 2 + b, '#7aff9a'); Rc(g, x + 3, y - 2 + b, 1, 2, '#5a5a62'); P(g, x + 3, y - 3 + b, '#ffd27a'); Rc(g, x + 1, y + 6, 2, 2, '#3a3a42'); Rc(g, x + 4, y + 6, 2, 2, '#3a3a42'); };
    robot(26, 72, '#f2c94c', 0); robot(44, 80, '#6fb3a8', 1); Rc(g, 52, 82, 5, 4, '#95523e'); robot(12, 84, '#e8a0a0', 2);
  },
  ocean(g, t) {
    Sky(g, 0, 96, ['#4fa8b8', '#2f7a92', '#1e4e6e', '#142a48']);
    for (let i = 0; i < 4; i++) for (let y = 0; y < 70; y++) { const x = 12 + i * 22 + y * 0.35 + Math.sin(t * 0.5 + i) * 2; if (y % 2 || i % 2) P(g, x, y, 'rgba(220,250,255,.18)'); }
    for (let x = 0; x < MS; x++) { const h = 84 + Math.sin(x / 7) * 3; for (let y = h | 0; y < 96; y++) P(g, x, y, (x + y) % 7 ? '#c8a878' : '#a88a5a'); }
    for (const [x, c, h] of [[10, '#e86a7a', 14], [22, '#f2a03a', 10], [70, '#c87ad8', 16], [84, '#e86a7a', 11], [46, '#f2c94c', 8]]) { for (let k = -2; k <= 2; k++) Rc(g, x + k * 2, 86 - h + Math.abs(k) * 3, 1, h - Math.abs(k) * 3, c); El(g, x, 86 - h, 2, 2, c); }
    for (let k = 0; k < 3; k++) { const x = 30 + k * 22, y = 26 + k * 9 + Math.sin(t * 1.4 + k) * 3, c = k === 1 ? '#f7b8e8' : '#b8f0ff'; El(g, x, y, 5, 4, c); for (let i = -3; i <= 3; i += 2) for (let j = 0; j < 7; j++) P(g, x + i + Math.sin(t * 2 + j + i) * 0.6, y + 3 + j, c); El(g, x - 1, y - 1, 2, 1, '#ffffff'); }
    for (let i = 0; i < 12; i++) { const x = (t * 12 + i * 7 + (i % 3) * 3) % 120 - 12, y = 58 + Math.sin(i * 1.7) * 5 + Math.sin(t * 2 + i); Rc(g, x, y, 3, 1, '#f2c94c'); P(g, x - 1, y, '#e08a2c'); }
    const tx = 60 + Math.sin(t * 0.4) * 6, ty = 46; El(g, tx, ty, 8, 5, '#5a8a4a'); El(g, tx, ty - 1, 6, 3, '#7aa85a'); El(g, tx + 9, ty, 3, 2, '#8ab86a'); Rc(g, tx - 6, ty + 4, 4, 2, '#7aa85a'); Rc(g, tx + 3, ty + 4, 4, 2, '#7aa85a'); P(g, tx + 10, ty - 1, MINK);
  },
  tayduky(g, t) {
    // Four pilgrims walking right along a mountain ridge at sunset. Left to right: Sa Tăng, Bát Giới, Đường Tăng on the white horse, Tôn Ngộ Không (leading).
    const INK = '#2b1a16', ln = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) P(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); };
    Sky(g, 0, 60, ['#2e2a5e', '#6a3a7a', '#c85a6a', '#f08a5a', '#fbc070']); Stars(g, 16, 7, 5);
    El(g, 60, 41, 11, 11, '#f8a860'); El(g, 60, 41, 8, 8, '#ffd58a'); El(g, 60, 41, 5, 5, '#fff0b8');
    for (let x = 0; x < MS; x++) { const h = 40 + Math.sin(x / 11 + 1) * 6 + Math.sin(x / 5) * 2; for (let y = h | 0; y < 64; y++) P(g, x, y, y < h + 2 ? '#d0a8d0' : '#a884bc'); }
    for (let x = 0; x < MS; x++) { const h = 47 + Math.sin(x / 9 + 3) * 6 - 18 * Math.exp(-(((x - 84) / 8) ** 2)); for (let y = h | 0; y < 64; y++) P(g, x, y, y < h + 2 ? '#a07cb4' : '#7e5a9c'); }
    // pagoda on the far right peak
    Rc(g, 80, 32, 9, 2, '#4a3068'); Rc(g, 82, 28, 5, 4, '#d8604a'); Rc(g, 83, 29, 1, 2, '#2e1c48'); Rc(g, 81, 27, 7, 1, '#3a2858'); Rc(g, 83, 24, 3, 3, '#d8604a'); Rc(g, 82, 23, 5, 1, '#3a2858'); P(g, 84, 21, '#f2c94c'); P(g, 84, 22, '#3a2858');
    for (let y = 48; y < 62; y++) if (((y + (t * 5 | 0)) & 3) !== 0) P(g, 66, y, '#eaf4ff');                 // small waterfall
    for (const [x0, w, h] of [[0, 18, 14], [76, 20, 12]]) for (let x = 0; x < w; x++) { const hh = h * (1 - Math.abs(x / w - 0.5) * 1.6); for (let y = 0; y < hh; y++) P(g, x0 + x, 66 - y, '#4e3a76'); }
    // cloud sea (drifts slowly)
    for (let y = 52; y < 72; y++) Rc(g, 0, y, MS, 1, y < 56 ? '#f4b8b8' : y < 62 ? '#e8a0b8' : y < 68 ? '#c898c0' : '#a080b8');
    for (let i = 0; i < 9; i++) { const x = (mh(i, 4) * 120 + t * 1.3 * (1 + i % 3 * 0.5)) % 120 - 12, y = 50 + (mh(4, i) * 16 | 0), w = 8 + i % 4 * 3; El(g, x, y, w, 2, i % 2 ? '#fbd0c8' : '#f4c0cc'); El(g, x + 3, y - 1, w * 0.6, 2, '#fde0d8'); }
    Rc(g, 0, 72, MS, 12, '#5e4684'); for (let x = 0; x < MS; x++) { const h = 72 + Math.sin(x / 6 + 2) * 1.5; Rc(g, x, h | 0, 1, 1, '#7a5e9c'); }   // near haze hills under the path
    // ridge path (rises to the right) and foreground hill
    const pathY = x => Math.round(78 - x * 0.035);
    for (let x = 0; x < MS; x++) { const py = pathY(x); Rc(g, x, py + 1, 1, 3, '#8a5c74'); P(g, x, py + 1, '#c08ea0'); for (let y = py + 4; y < 96; y++) P(g, x, y, y > 86 ? '#1c1228' : '#2e2040'); P(g, x, py, '#3a2a4a'); }
    for (let i = 0; i < 30; i++) { const x = i * 3.3 + 1, py = pathY(x) + 5 + (i * 7 % 9), sw = Math.sin(t * 1.5 + i) > 0 ? 1 : 0; ln(x, py, x + sw, py - 3, '#3e3a52'); }
    // pine tree (left foreground)
    Rc(g, 3, 40, 3, 40, '#1c1424'); for (const [cx, cy, rx] of [[7, 36, 9], [3, 41, 8], [9, 31, 7], [2, 28, 6], [8, 45, 6]]) { El(g, cx, cy, rx, 3, '#1e2c34'); El(g, cx - 1, cy - 1, rx - 3, 2, '#2c4044'); }
    // characters: a dark outline pass in four directions, then the colour pass
    const lift = (s, a) => (((s + a) & 3) === 0 ? 1 : 0), step = k => ((t * 3.5 + k) | 0) & 3;
    const CH = {
      sha(fx, fy, s, R) { const b = s & 1 ? -1 : 0;
        R(fx - 2, fy - 5 - lift(s, 0), 2, 5, '#2e4a58'); R(fx + 1, fy - 5 - lift(s, 2), 2, 5, '#2e4a58'); R(fx - 3, fy - 14 + b, 7, 9, '#3e6a7a'); R(fx - 3, fy - 8 + b, 7, 1, '#d8a040'); R(fx - 2, fy - 14 + b, 5, 1, '#f4eee4');
        R(fx - 2, fy - 19 + b, 5, 5, '#8aa0b0'); R(fx - 2, fy - 16 + b, 5, 2, '#2a2a3a'); R(fx + 2, fy - 18 + b, 1, 1, '#fff2dc'); R(fx - 3, fy - 19 + b, 1, 3, '#c9384c');
        R(fx - 7, fy - 13 + b, 4, 6, '#a8783c'); R(fx - 6, fy - 14 + b, 2, 1, '#6e4c2c'); R(fx - 7, fy - 10 + b, 4, 1, '#6e4c2c');
        R(fx + 4, fy - 20 + b, 1, 21, '#8a6a4a'); R(fx + 3, fy - 11 + b, 3, 1, '#4a3a2a');
        R(fx + 2, fy - 25 + b, 3, 1, '#d8e0e8'); R(fx + 5, fy - 24 + b, 1, 4, '#d8e0e8'); R(fx + 2, fy - 20 + b, 3, 1, '#d8e0e8'); },
      baj(fx, fy, s, R) { const b = s & 1 ? -1 : 0;
        R(fx - 3, fy - 3 - lift(s, 0), 2, 3, '#5a6a4a'); R(fx + 1, fy - 3 - lift(s, 2), 2, 3, '#5a6a4a'); R(fx - 5, fy - 11 + b, 11, 8, '#8a9a6a'); R(fx - 4, fy - 12 + b, 9, 1, '#8a9a6a'); R(fx - 2, fy - 9 + b, 6, 5, '#e8a0a0'); R(fx - 5, fy - 6 + b, 11, 1, '#5a6a4a');
        R(fx - 3, fy - 17 + b, 8, 6, '#e8a0a0'); R(fx + 4, fy - 14 + b, 3, 3, '#f2b0b0'); R(fx + 6, fy - 13 + b, 1, 1, '#a85a62'); R(fx + 2, fy - 16 + b, 1, 1, INK); R(fx - 4, fy - 16 + b, 2, 4, '#d88890'); R(fx + 1, fy - 19 + b, 2, 3, '#d88890');
        for (let i = 0; i <= 19; i++) R(fx - 4 + i * 0.47, fy + b - 1 - i, 1, 1, '#8a6a4a');
        R(fx + 3, fy - 22 + b, 6, 1, '#c8d0d8'); R(fx + 3, fy - 21 + b, 1, 2, '#c8d0d8'); R(fx + 5, fy - 21 + b, 1, 2, '#c8d0d8'); R(fx + 8, fy - 21 + b, 1, 2, '#c8d0d8'); },
      tang(fx, fy, s, R) { const b = s & 1 ? -1 : 0, lg = (dx, a) => { const l = lift(s, a) * 2; R(fx + dx, fy - 6 + l, 2, 6 - l, '#e0d8cc'); R(fx + dx, fy - 1 - l, 2, 1, '#8a7a6a'); };
        lg(-7, 0); lg(-4, 2); lg(3, 2); lg(6, 0); R(fx - 7, fy - 12 + b, 15, 7, '#f6f0e6'); R(fx - 7, fy - 6 + b, 15, 1, '#d8d0c4'); R(fx + 5, fy - 17 + b, 4, 7, '#f6f0e6'); R(fx + 7, fy - 18 + b, 5, 4, '#f6f0e6'); R(fx + 11, fy - 15 + b, 1, 2, '#e8b8b0'); R(fx + 9, fy - 17 + b, 1, 1, INK); R(fx + 7, fy - 20 + b, 1, 2, '#f6f0e6'); R(fx + 4, fy - 18 + b, 1, 7, '#e0c890');
        R(fx - 10, fy - 11 + b + (s & 1), 3, 5, '#e8e0d4'); R(fx - 4, fy - 13 + b, 7, 2, '#c9384c'); R(fx - 4, fy - 13 + b, 7, 1, '#f2c94c');
        R(fx - 2, fy - 19 + b, 5, 7, '#d84a3a'); R(fx - 2, fy - 16 + b, 5, 1, '#f2c94c'); R(fx - 3, fy - 18 + b, 1, 4, '#f2c94c'); R(fx - 2, fy - 23 + b, 5, 4, '#f4cfa0'); R(fx + 2, fy - 22 + b, 1, 1, INK); R(fx - 3, fy - 25 + b, 7, 2, '#f2c94c'); R(fx - 1, fy - 27 + b, 3, 2, '#f2c94c'); },
      wuk(fx, fy, s, R) { const b = s & 1 ? -1 : 0;
        R(fx - 2, fy - 3 - lift(s, 0), 2, 3, '#d89030'); R(fx + 1, fy - 3 - lift(s, 2), 2, 3, '#d89030'); R(fx - 2, fy - 1 - lift(s, 0), 2, 1, INK); R(fx + 1, fy - 1 - lift(s, 2), 2, 1, INK);
        R(fx - 3, fy - 6 + b, 6, 3, '#e87a2a'); R(fx - 1, fy - 5 + b, 1, 1, INK); R(fx - 2, fy - 9 + b, 5, 3, '#f2c030'); R(fx - 2, fy - 7 + b, 5, 1, '#c9384c');
        R(fx - 2, fy - 14 + b, 5, 5, '#d89030'); R(fx - 1, fy - 12 + b, 4, 3, '#f4cfa0'); R(fx + 2, fy - 12 + b, 1, 1, INK); R(fx - 3, fy - 12 + b, 1, 2, '#f4cfa0'); R(fx - 2, fy - 14 + b, 5, 1, '#f2c94c');
        R(fx, fy - 17 + b, 1, 3, '#e83a4a'); R(fx + 1, fy - 16 + b, 1, 2, '#e83a4a'); R(fx - 4, fy - 6 + b, 1, 1, '#d89030'); R(fx - 5, fy - 7 + b, 1, 2, '#d89030'); R(fx - 5, fy - 9 + b, 2, 1, '#d89030');
        R(fx + 2, fy - 8 + b, 3, 1, '#d89030'); R(fx + 4, fy - 22 + b, 1, 22, '#f2c94c'); R(fx + 4, fy - 22 + b, 1, 2, '#c9384c'); R(fx + 4, fy - 2 + b, 1, 2, '#c9384c'); }
    };
    const WALK = [['sha', 16, 0], ['baj', 34, 1], ['tang', 56, 2], ['wuk', 80, 3]];       // left -> right; Wukong leads on the far right
    for (const [id, fx, k] of WALK) {
      const fy = pathY(fx), s = step(k * 0.6);
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) CH[id](fx, fy, s, (x, y, w, h) => Rc(g, x + ox, y + oy, w, h, INK));
      CH[id](fx, fy, s, (x, y, w, h, c) => Rc(g, x, y, w, h, c));
    }
    for (let i = 0; i < 14; i++) P(g, (mh(i, 6) * MS + t * 3 * (1 + i % 3)) % MS, 68 + (mh(6, i) * 10 | 0), 'rgba(255,226,236,.55)');          // drifting mist wisps
  },
  fall(g, t) {
    Sky(g, 0, 60, ['#2a2236', '#5a3a4e', '#a85a5a', '#d8865a']); Stars(g, 24, 8, 11);
    for (const [x, w, h, b] of [[2, 12, 30, 1], [16, 10, 40, 0], [28, 14, 24, 1], [70, 12, 34, 1], [84, 12, 28, 0]]) { Rc(g, x, 58 - h, w, h, '#3a2a3a'); if (b) for (let k = 0; k < 4; k++) Rc(g, x + k * 3, 58 - h - (k % 2) * 2, 2, 2, '#3a2a3a'); Win(g, x + 1, 60 - h, w - 2, h - 6, 0.06, x); }
    Rc(g, 0, 58, MS, 38, '#4a3a3a'); for (let i = 0; i < 60; i++) P(g, mh(i, 2) * MS, 60 + mh(2, i) * 36, '#5a4848');
    Rc(g, 4, 66, 26, 10, '#6a4e3a'); for (let x = 4; x < 30; x += 5) Rc(g, x, 66, 1, 10, '#4a3428'); Rc(g, 8, 60, 14, 6, '#7a5a42');
    Rc(g, 66, 64, 26, 9, '#5a6a7a'); Rc(g, 71, 59, 14, 5, '#4a5a6a'); Rc(g, 72, 60, 5, 3, '#2a3440'); El(g, 70, 73, 3, 3, '#2a2a30'); El(g, 87, 73, 3, 3, '#2a2a30');
    Tri(g, 50, 74, 18, 12, '#6f8a5a'); Rc(g, 48, 68, 3, 6, '#2a2a20');
    for (let i = 0; i < 40; i++) { const x = 6 + i * 2.2, y = 50 + Math.sin(i / 40 * Math.PI) * 6; P(g, x, y, '#3a2a2a'); if (i % 4 === 0) P(g, x, y + 1, '#ffd27a'); }
    El(g, 38, 84, 5, 2, '#3a2a28'); Tri(g, 38, 84, 7, 7, '#f08a2c'); Tri(g, 38, 84, 4, 5, '#ffd27a');
    Rc(g, 22, 82, 7, 4, '#a87a5a'); Rc(g, 27, 80, 3, 3, '#a87a5a'); Rc(g, 22, 86, 1, 2, '#8a6044'); Rc(g, 27, 86, 1, 2, '#8a6044');
    for (const [x, c] of [[44, '#3a5a8a'], [33, '#8a3a3a']]) { Rc(g, x, 82, 4, 6, c); El(g, x + 2, 79, 2, 2, '#e8b48a'); Rc(g, x, 77, 4, 1, '#2a2020'); }
  }
};


// Holdfast: the same postcard as before (walled camp at dusk, string lights, a campfire), now alive in a few places only: the fire flickers and throws embers and a thread of smoke,
// stars twinkle and drift a hair, windows in the ruined skyline and the bulbs on the string light come and go independently. Everything else stays exactly where it was.
SCENES.holdfast = (g, t) => {
  Sky(g, 0, 60, ['#2a2236', '#5a3a4e', '#a85a5a', '#d8865a']);
  for (let i = 0; i < 8; i++) { const tw = mh(i, Math.floor(t * 1.6 + i * 3)) < 0.22, x = mh(i, 11) * MS + Math.sin(t * 0.07 + i) * 0.6, y = mh(11, i) * 24; P(g, x, y, tw ? '#8a6a7a' : i % 4 ? '#fff2dc' : '#f9b574'); }
  for (const [x, w, h, b] of [[2, 12, 30, 1], [16, 10, 40, 0], [28, 14, 24, 1], [70, 12, 34, 1], [84, 12, 28, 0]]) {
    Rc(g, x, 58 - h, w, h, '#3a2a3a'); if (b) for (let k = 0; k < 4; k++) Rc(g, x + k * 3, 58 - h - (k % 2) * 2, 2, 2, '#3a2a3a');
    for (let j = 0; j < h - 6; j += 4) for (let i = 0; i < w - 2; i += 3) { const wx = x + 1 + i, wy = 60 - h + j, r = mh(wx + x, wy); if (r > 0.13) continue; const v = 0.5 + 0.5 * Math.sin(t * (0.25 + r * 3) + r * 40); if (v < 0.3) continue; Rc(g, wx, wy, 1, 2, v > 0.75 ? '#fbead0' : v > 0.5 ? '#f2c94c' : '#a8823a'); }
  }
  Rc(g, 0, 58, MS, 38, '#4a3a3a'); for (let i = 0; i < 60; i++) P(g, mh(i, 2) * MS, 60 + mh(2, i) * 36, '#5a4848');
  Rc(g, 4, 66, 26, 10, '#6a4e3a'); for (let x = 4; x < 30; x += 5) Rc(g, x, 66, 1, 10, '#4a3428'); Rc(g, 8, 60, 14, 6, '#7a5a42');
  Rc(g, 66, 64, 26, 9, '#5a6a7a'); Rc(g, 71, 59, 14, 5, '#4a5a6a'); Rc(g, 72, 60, 5, 3, '#2a3440'); El(g, 70, 73, 3, 3, '#2a2a30'); El(g, 87, 73, 3, 3, '#2a2a30');
  Tri(g, 50, 74, 18, 12, '#6f8a5a'); Rc(g, 48, 68, 3, 6, '#2a2a20');
  for (let i = 0; i < 40; i++) { const x = 6 + i * 2.2, y = 50 + Math.sin(i / 40 * Math.PI) * 6; P(g, x, y, '#3a2a2a'); if (i % 4 === 0) { const v = 0.5 + 0.5 * Math.sin(t * (0.6 + mh(i, 5)) + i * 1.7); P(g, x, y + 1, v > 0.25 ? (v > 0.7 ? '#ffe9a8' : '#ffd27a') : '#9a7438'); } }
  // the fire: a warm pool on the ground, a base, an outer and an inner flame whose size and lean change every frame, a lick of flame on top, a thread of smoke and a few embers
  const fl = Math.sin(t * 7.3) * 0.6 + Math.sin(t * 11.1) * 0.4, lean = Math.round(Math.sin(t * 3.1) * 0.7);
  g.fillStyle = `rgba(255,150,60,${(0.10 + 0.04 * fl).toFixed(3)})`; g.fillRect(28, 82, 21, 6);
  El(g, 38, 84, 5, 2, '#3a2a28'); Tri(g, 38 + lean * 0.5, 84, 7 + (fl > 0.4 ? 1 : 0), 7 + Math.round(fl * 1.4), '#f08a2c'); Tri(g, 38 + lean, 84, 4, 5 + Math.round(fl), '#ffd27a');
  if (mh(Math.floor(t * 9), 3) < 0.5) P(g, 38 + lean, 76 - Math.round(fl), '#ffd27a');
  for (let k = 0; k < 4; k++) { const a = ((t * 0.35 + k * 0.25) % 1), y = 74 - a * 20, x = 38 + lean + a * 5 + Math.sin(t * 1.3 + k * 2) * 1.5; g.fillStyle = `rgba(150,130,130,${(0.35 * (1 - a)).toFixed(3)})`; g.fillRect(x | 0, y | 0, 2, 1); }
  for (let k = 0; k < 3; k++) { const a = ((t * 0.55 + k * 0.37 + mh(k, 7)) % 1), y = 80 - a * 18, x = 37 + Math.sin(t * 2.2 + k * 3) * 2 + (k - 1) * 2; if (a < 0.85) P(g, x, y, a < 0.4 ? '#ffd27a' : a < 0.7 ? '#f08a2c' : '#a85a3a'); }
  Rc(g, 22, 82, 7, 4, '#a87a5a'); Rc(g, 27, 80, 3, 3, '#a87a5a'); Rc(g, 22, 86, 1, 2, '#8a6044'); Rc(g, 27, 86, 1, 2, '#8a6044');
  for (const [x, c] of [[44, '#3a5a8a'], [33, '#8a3a3a']]) { Rc(g, x, 82, 4, 6, c); El(g, x + 2, 79, 2, 2, '#e8b48a'); Rc(g, x, 77, 4, 1, '#2a2020'); }
};
// Civilization Loop: one world, two civilizations. Left, a warm Human city (brick, a pagoda roof, a neon-trimmed tower); right, the Crested Teal's aerial towers with cyan edges, a solar
// sail and an aurora ring. A sky-train glides along a guideway, a flock circles, windows change, a flying car crosses the Human sky and now and then a sky-ark climbs on its plasma flame.
SCENES.civloop = (g, t) => {
  Sky(g, 0, 64, ['#1a1838', '#2c2a5a', '#3a5a7a', '#5aa8a0']); Stars(g, 26, 12, 17); El(g, 74, 12, 4, 4, '#e8f4ee'); El(g, 76, 11, 3, 3, '#2c2a5a');
  // aurora ring over the Avian side
  for (let a = 0; a < 6.28; a += 0.06) { const ph = (a / 6.28 + t * 0.03) % 1, c = ph < 0.33 ? '#7ffff0' : ph < 0.66 ? '#b48cff' : '#ffb84a'; P(g, 72 + Math.cos(a) * 13, 26 + Math.sin(a) * 9, c); }
  // Human side: brick blocks, a pagoda roof, a neon tower
  for (const [x, w, h, c] of [[0, 10, 22, '#6a3a3a'], [9, 9, 30, '#5a3440'], [17, 11, 18, '#7a4a3a'], [27, 8, 26, '#4a2e3a']]) { Rc(g, x, 64 - h, w, h, c); for (let j = 0; j < h - 4; j += 4) for (let i = 1; i < w - 1; i += 3) { const r = mh(x + i, j + 64 - h); if (r < 0.45) { const v = 0.5 + 0.5 * Math.sin(t * (0.3 + r) + r * 30); Rc(g, x + i, 64 - h + 2 + j, 1, 2, v > 0.4 ? (r < 0.15 ? '#fbead0' : '#f2c94c') : '#5a3a30'); } } }
  Rc(g, 36, 20, 6, 44, '#3a2a44'); for (let y = 20; y < 64; y += 3) { P(g, 36, y, '#ff5fd2'); P(g, 41, y, (y + Math.floor(t * 4)) % 9 < 5 ? '#ff5fd2' : '#7ffff0'); } Rc(g, 38, 14, 2, 6, '#3a2a44'); P(g, 38, 13, (Math.floor(t * 2) & 1) ? '#ff5fd2' : '#ffffff');
  Tri(g, 13, 34, 16, 5, '#a8402e'); Tri(g, 13, 29, 11, 4, '#a8402e'); Rc(g, 12, 25, 2, 4, '#a8402e');
  const cx = ((t * 9) % 70) - 10; Rc(g, 44 - cx, 28, 5, 2, '#c9384c'); P(g, 43 - cx, 28, '#ffe9a8'); P(g, 49 - cx, 29, '#ff5fd2');   // a flying car crossing the Human sky
  // Avian side: tapered towers with neon edges and window dots, a solar sail
  for (const [x, h, e] of [[52, 40, '#7ffff0'], [60, 50, '#b48cff'], [70, 36, '#ffb84a'], [80, 46, '#7ffff0'], [89, 32, '#ff5fd2']]) { for (let y = 0; y < h; y++) { const hw = Math.max(1, 3 - Math.floor(y * 2 / h)); Rc(g, x - hw, 64 - y, hw * 2 + 1, 1, y % 9 === 8 ? '#4f9a8a' : '#2d5c66'); P(g, x - hw, 64 - y, e); P(g, x + hw, 64 - y, e); if (y % 4 === 1 && mh(x, y + Math.floor(t * 0.7)) < 0.5) P(g, x, 64 - y, ['#ffd27a', '#7ffff0', '#c8a0ff'][(x + y) % 3]); } El(g, x, 64 - h - 1, 2, 1, e); }
  for (let y = 0; y < 8; y++) for (let x = -y; x <= y; x++) P(g, 66 + x, 52 + y, (x + y) & 1 ? '#3cc9c0' : '#1d4a8c');   // solar sail
  // the guideway and a sky-train gliding along it (it slows at the two stations)
  for (let x = 46; x < 96; x += 2) P(g, x, 46, 'rgba(127,255,240,.5)');
  const u = (t * 0.06) % 1, ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, tx = 46 + ease * 44; for (let c = 0; c < 4; c++) { Rc(g, tx - c * 4, 44, 3, 2, c === 0 ? '#e8f4ee' : '#cfe8e2'); P(g, tx - c * 4 + 1, 44, '#3aa8a8'); } P(g, tx + 3, 44, '#ffe9a8');
  // a flock circling
  for (let k = 0; k < 5; k++) { const a = t * 0.8 + k * 0.5, bx = 58 + Math.cos(a) * 14 + k, by = 16 + Math.sin(a * 1.3) * 4; P(g, bx, by, '#3cc9c0'); P(g, bx - 1, by - ((Math.floor(t * 6) + k) & 1), '#2f7f86'); P(g, bx + 1, by - ((Math.floor(t * 6) + k + 1) & 1), '#2f7f86'); }
  // now and then a sky-ark launch: a white hull on a violet flame
  const lp = (t * 0.09) % 1; if (lp < 0.35) { const ly = 60 - lp * 150; for (let i = 0; i < 10; i++) P(g, 94, ly + 4 + i, i < 4 ? '#ffffff' : i < 7 ? '#c8a0ff' : '#6a4fb0'); Rc(g, 93, ly - 1, 3, 5, '#e8e0c8'); P(g, 93, ly - 2, '#ffb84a'); }
  // the land: Human streets warm, Avian canopy green, a river between
  Rc(g, 0, 64, MS, 32, '#24402e'); for (let i = 0; i < 70; i++) { const x = mh(i, 31) * MS, y = 66 + mh(31, i) * 28; El(g, x, y, 2, 1, x < 46 ? '#5a3a30' : (i & 1) ? '#2f6a44' : '#3f8a54'); }
  Rc(g, 0, 64, 46, 3, '#8a6a5a'); for (let x = 0; x < 46; x += 4) P(g, x + ((Math.floor(t * 3) + x) % 4), 65, '#ffd27a');
  Sky(g, 84, 96, ['#2c5a62', '#3e7a7a', '#4f8e8a']); for (let i = 0; i < 10; i++) Rc(g, (mh(i, 41) * MS + t * 3 * (i % 3 + 1)) % MS, 86 + (mh(41, i) * 9 | 0), 3, 1, '#7ab8b0');
};

// Ski Resort: a pixel-art postcard of the 3D world: snow peaks over a pine valley, a gondola on its cable, chalets with warm windows and falling snow.
SCENES.skiresort = (g, t) => {
  Sky(g, 0, 70, ['#2c4a7a', '#6a9ac8', '#cfe2ee', '#f3e6d2']); El(g, 78, 14, 5, 5, '#fff2d0');
  for (const [cx, h, w, c] of [[22, 46, 56, '#8aa0b8'], [60, 54, 62, '#7a90aa'], [90, 38, 44, '#93a8be']]) { Tri(g, cx, 66, w, h, c); Tri(g, cx, 66 - h + 14, w * 0.3, 14, '#f4f8fb'); }
  Tri(g, 38, 66, 40, 24, '#a8bccc'); Tri(g, 38, 52, 12, 8, '#ffffff');
  Rc(g, 0, 62, MS, 34, '#e6eef4'); for (let x = 0; x < MS; x += 2) P(g, x, 62 + ((x * 7) % 3), '#cfdde8');
  // the cable and two cabins
  for (let x = 6; x < 80; x++) P(g, x, 58 - ((x - 6) * 34) / 74 + Math.sin(x * 0.2) * 0.4, '#2b3440'); for (const [x0, c] of [[0, '#d2483a'], [0.5, '#2f7ec2']]) { const u = (t * 0.07 + x0) % 1, x = 6 + u * 74, y = 58 - u * 34 + 1; Rc(g, x - 2, y + 1, 5, 4, c); Rc(g, x - 1, y + 2, 3, 2, '#bfe0f0'); P(g, x, y, '#2b3440'); }
  P(g, 25, 30, '#2b3440'); for (let y = 31; y < 62; y++) P(g, 25, y, '#4a5866'); for (let y = 42; y < 62; y++) P(g, 56, y, '#4a5866');
  // pines
  for (const [x, y, h] of [[8, 80, 16], [16, 84, 12], [30, 86, 14], [70, 82, 16], [82, 86, 12], [90, 80, 14], [58, 88, 10]]) { Rc(g, x, y - 2, 1, 3, '#4a3a2a'); for (let i = 0; i < 3; i++) Tri(g, x + 0.5, y - 2 - i * h / 4, h / 2.3 + 3 - i * 1.5, h / 3, '#3a6a4a'); P(g, x, y - h + 2, '#f4f8fb'); }
  // chalets with warm windows
  for (const [x, y, w, c] of [[34, 76, 14, '#8a5a3a'], [52, 80, 12, '#9a6a44'], [14, 70, 10, '#7a4c32']]) { Rc(g, x, y, w, 8, c); Tri(g, x + w / 2, y, w + 4, 6, '#f4f8fb'); Rc(g, x + 2, y + 2, 3, 3, mh(x, 3) > 0.2 ? '#ffd27a' : '#c8a060'); Rc(g, x + w - 5, y + 2, 3, 3, '#ffd27a'); }
  // a skier on the slope and falling snow
  const u = (t * 0.1) % 1; P(g, 74 - u * 26, 70 + u * 14, '#d2483a'); P(g, 74 - u * 26, 69 + u * 14, '#f2d0a8'); for (let i = 0; i < 26; i++) P(g, (mh(i, 2) * MS + t * 3 + i) % MS, (mh(2, i) * MS + t * 9) % 90, '#ffffff');
};
// Saigon city: the river bend at dusk, the lotus tower, tube houses and a street of motorbikes
SCENES.saigoncity = (g, t) => {
  Sky(g, 0, 58, ['#3a3f6e', '#8a5f86', '#e08a6a', '#f7c98a']); El(g, 70, 44, 7, 7, '#ffe2a0');
  for (let i = 0; i < 16; i++) { const h = 8 + mh(i, 4) * 15 | 0, x = i * 6; Rc(g, x, 56 - h, 6, h, i % 3 ? '#6a4f74' : '#7a5a78'); for (let y = 58 - h; y < 54; y += 3) if (mh(i, y) > .5) P(g, x + 1 + (y & 1) * 2, y, '#ffd27a'); }
  for (let y = 0; y < 42; y++) { const w = y < 14 ? 1 + y * .26 : 5 - (y - 14) * .03; Rc(g, 30 - w, 14 + y, w * 2, 1, y % 3 ? '#8fb6c4' : '#5f8ba0'); } Rc(g, 31, 30, 7, 2, '#dfe8e2'); Rc(g, 30, 8, 1, 7, '#dfe8e2'); if (Math.sin(t * 3) > 0) P(g, 30, 7, '#ff6050');
  Rc(g, 0, 56, MS, 12, '#5f8a86'); for (let i = 0; i < 20; i++) P(g, (mh(i, 1) * MS + t * 2) % MS, 57 + mh(1, i) * 10, i % 2 ? '#f0b48a' : '#8fb5a8'); const bx = (t * 3) % (MS + 20) - 10; Rc(g, bx, 61, 9, 2, '#7a4a32'); Rc(g, bx + 2, 59, 4, 2, '#e8d2a4');
  const cs = ['#e9c987', '#7fb0a4', '#d98a7a', '#f0e0c0', '#a9b98a', '#e0a85a']; for (let i = 0; i < 9; i++) { const x = i * 11 - 2, h = 9 + mh(i, 9) * 8 | 0; Rc(g, x, 80 - h, 10, h, cs[i % 6]); Rc(g, x, 79 - h, 10, 2, i % 2 ? '#a8452c' : '#8a5a44'); for (let y = 83 - h; y < 76; y += 4) { Rc(g, x + 2, y, 2, 2, mh(i, y) > .3 ? '#ffd27a' : '#5a6a70'); Rc(g, x + 6, y, 2, 2, mh(y, i) > .4 ? '#ffd27a' : '#5a6a70'); } Rc(g, x + 1, 77, 8, 1, i % 2 ? '#c8503a' : '#3f7a5a'); }
  Rc(g, 0, 80, MS, 16, '#5e585c'); for (let x = -8; x < MS; x += 9) Rc(g, x + 2, 88, 5, 1, '#e9dcc0'); for (let i = 0; i < 9; i++) { const d = i % 2 ? -1 : 1, v = 9 + mh(i, 2) * 7, x = ((mh(i, 3) * 110 + d * t * v) % 110 + 110) % 110 - 7, y = d > 0 ? 91 + i % 3 : 82 + i % 4; Rc(g, x, y, 5, 1, ['#c8402e', '#2f5f9a', '#e8e2d4'][i % 3]); P(g, x, y + 1, MINK); P(g, x + 4, y + 1, MINK); Rc(g, x + 1, y - 2, 2, 2, cs[(i * 5) % 6]); P(g, x + 1, y - 3, '#f4efe4'); P(g, x + (d > 0 ? 5 : -1), y, '#fff0b0'); }
};
// ---------------------------------------------------------------- DOM
const $m = id => document.getElementById(id);
function menuBuild() {
  const root = $m('menu'), gal = $m('mgal');
  WORLDS.forEach(w => {
    const el = document.createElement(w.live ? 'button' : 'div'); el.className = 'mcard ' + (w.live ? 'live' : 'soon'); el.dataset.world = w.id;
    if (!w.live) { el.setAttribute('tabindex', '0'); el.setAttribute('aria-disabled', 'true'); el.setAttribute('role', 'button'); }
    const c = document.createElement('canvas'); c.width = MS; c.height = MS; SCENES[w.id](c.getContext('2d'), 2); MENU.cvs.push([c, w.id, !!w.live]);
    const art = document.createElement('span'); art.className = 'mart'; art.appendChild(c);
    art.insertAdjacentHTML('beforeend', w.live ? '<span class="mbadge live" data-i18n="menu.live"></span><span class="menter" data-i18n="menu.enter"></span>' : '<span class="mbadge soon"><b>☾</b> <span data-i18n="menu.soon"></span></span><span class="mtip" data-i18n="menu.soon.tip"></span>');
    el.appendChild(art); el.insertAdjacentHTML('beforeend', `<span class="mt" data-i18n="w.${w.id}"></span><span class="md" data-i18n="w.${w.id}.d"></span>`);
    if (w.live) el.onclick = () => menuEnter(el); else el.onclick = el.onkeydown = e => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); el.classList.add('peek'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('peek'), 2200); };
    gal.appendChild(el);
  });
  // drifting dust
  const d = $m('mdust'), g = d.getContext('2d'); d.width = 320; d.height = 200; MENU.dust = Array.from({ length: 46 }, (_, i) => ({ x: mh(i, 1) * 320, y: mh(1, i) * 200, s: 0.6 + mh(i, 7) * 1.4, c: i % 5 ? 'rgba(251,234,208,.32)' : 'rgba(249,181,116,.7)' }));
  // controls
  $m('mplay').onclick = () => { if (typeof YTS !== 'undefined' && YTS.on) ytToggle(); else if (AU.playing) audioPause(); else audioPlay(); menuMusic(); if (MENU.entered && typeof updateUI === 'function') updateUI(); };
  document.querySelectorAll('#menu [data-mlang]').forEach(b => b.onclick = () => { setLang(b.dataset.mlang); menuText(); });
  $m('mcont').onclick = () => menuEnter(document.querySelector('.mcard[data-world="saigon"]'));
  menuText(); menuCont(); menuMusic();
}
function menuText() {
  applyStatic(); if (MENU.open) document.title = 'Lofi Worlds';
  document.querySelectorAll('#menu [data-mlang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mlang === LANG.cur));
  menuCont(); menuMusic();
}
// "Continue" chip: only for returning visitors (Saigon saves its own state)
function menuCont() {
  let st = null; try { st = JSON.parse(localStorage.getItem('saigonlofi') || 'null'); } catch (e) { }
  const chip = $m('mcont'); if (!st || st.era === undefined) { chip.hidden = true; return; }
  const era = ['199x', '200x', '201x', '202x'][st.era | 0], ss = st.season ? t('season.' + st.season) : '';
  chip.hidden = false; $m('mcontT').textContent = t('menu.saigon') + ' · ' + era + (ss ? ' · ' + ss : '');
}
function menuPrefs() { try { const st = JSON.parse(localStorage.getItem('saigonlofi') || '{}') || {}; localStorage.setItem('saigonlofi', JSON.stringify(Object.assign(st, radioPrefs()))); } catch (e) { } }
function menuMusic() {
  const yt = typeof YTS !== 'undefined' && YTS.on, on = yt ? YTS.playing : AU.playing;
  $m('mplay').classList.toggle('playing', !!on); $m('mbars').classList.toggle('on', !!on);
  $m('mtrack').textContent = yt ? (YTS.title || 'YouTube') : lwTitle(TRACKS[AU.track]); $m('mstate').textContent = on ? t('menu.radio') : t('menu.paused');
  const s = $m('mcat'), cats = trackCats(), L = LANG.cur === 'en' ? 1 : 0, key = L + cats.map(c => c.id).join(); if (s.dataset.key !== key) { s.dataset.key = key; s.replaceChildren(...cats.map(c => new Option(c.names[L], c.id))); s.onchange = () => { setCategory(s.value); menuMusic(); menuPrefs(); }; } s.value = AU.cat;
}
function menuShow(byKey) {
  leaveExclusive();
  if (!MENU.built) { MENU.built = true; menuBuild(); requestAnimationFrame(menuFrame); }
  MENU.open = true; G.menu = true; document.body.classList.add('menu'); $m('menu').hidden = false; $m('menu').classList.remove('leaving'); document.title = 'Lofi Worlds';
  menuCont(); menuMusic(); const b = document.querySelector('.mcard.live'); if (b && byKey) setTimeout(() => b.focus({ preventScroll: true }), 50);
}
function menuEnter(card) {
  if (!MENU.open) return; MENU.open = false;
  const art = card.querySelector('.mart'), r = art.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, sc = Math.max(vw / r.width, vh / r.height) * 1.08;
  art.style.transform = `translate(${vw / 2 - (r.left + r.width / 2)}px, ${vh / 2 - (r.top + r.height / 2)}px) scale(${sc})`; card.classList.add('zoom');
  if (!AU.playing && !(typeof YTS !== 'undefined' && YTS.on)) { try { audioPlay(); } catch (e) { } }              // entering is a user gesture: start the radio if it was silent
  setTimeout(() => {
    if (FRAMED[card.dataset.world]) { $m('menu').classList.add('leaving'); wfOpen(card.dataset.world); setTimeout(() => { $m('menu').hidden = true; art.style.transform = ''; card.classList.remove('zoom'); }, 520); return; }
    $m('menu').classList.add('leaving'); document.body.classList.remove('menu'); G.menu = false; document.title = t('title');
    for (const [id, k] of [['vMusic', 'music'], ['vAmb', 'amb'], ['vVinyl', 'vinyl'], ['vStreet', 'street']]) { const e = $m(id); if (e) e.value = AU.vol[k] * 100; }
    if (!MENU.entered) { MENU.entered = true; boot().then(() => { if (typeof updateUI === 'function') updateUI(); }); } else if (typeof updateUI === 'function') updateUI();
    setTimeout(() => { $m('menu').hidden = true; art.style.transform = ''; card.classList.remove('zoom'); }, 520);
  }, 560);
}
// animation: only playable worlds move; dust drifts; nothing runs while the world is open
let _mt = 0;
MENU.still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);   // the Tây Du Ký card keeps its still frame under reduced motion
function menuFrame(ts) {
  requestAnimationFrame(menuFrame); if (!MENU.open || document.hidden || ts - _mt < 80) return; _mt = ts; MENU.T += 0.08;
  for (const [c, id, live] of MENU.cvs) if (live && !MENU.still ) {   // reduced motion keeps every card on its still frame (animation already stops while the gallery is closed or the tab hidden)
    const g = c.getContext('2d'); g.clearRect(0, 0, MS, MS); SCENES[id](g, MENU.T); }
  const d = $m('mdust'), g = d.getContext('2d'); g.clearRect(0, 0, d.width, d.height); for (const p of MENU.dust) { p.y -= 0.05 * p.s; p.x += Math.sin(MENU.T * 0.3 + p.s * 9) * 0.04; if (p.y < 0) p.y = d.height; g.fillStyle = p.c; g.fillRect(p.x | 0, p.y | 0, 1, 1); }
  if ((MENU.T * 10 | 0) % 5 === 0) menuMusic();
}
// entry: menu first, unless the URL asks for Saigon directly
function menuStart() {
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && MENU.entered && !MENU.open && e.target.tagName !== 'INPUT') menuShow(true); });
  const direct = location.search.length > 1 || location.hash === '#saigon';
  $m('toMenu').onclick = () => menuShow();
  if (direct) { MENU.entered = true; $m('menu').hidden = true; boot(); return; }
  menuShow();
  $m('fade').classList.remove('on');
}

// ---------------------------------------------------------------- Holdfast: a separate world in its own frame, sharing this page's radio
// Only one world simulates at a time: Saigon sleeps (G.menu stays true) while Holdfast is open; closing the frame disposes Holdfast.
// the gallery owns the radio: its preferences (volumes, mutes, playlist, track, world sounds) are restored as soon as the page loads, before any world
(function lwRadioPrefs() { let st = {}; try { st = JSON.parse(localStorage.getItem('saigonlofi') || '{}') || {}; } catch (e) { }
  if (st.vol) Object.assign(AU.vol, st.vol); if (st.mute) Object.assign(AU.mute, st.mute); if (st.streetOn === false) AU.streetOn = false;
  radioRestore(st); })();   // only the shared Lofi playlist is ever restored
window.LW = { AU, YTS, TRACKS, CHIP: typeof CHIP !== 'undefined' ? CHIP : null, curTracks, trackQueue, trackCats, setCategory, radioRestore, radioPrefs, musicLevel, setPlaylist, leaveExclusive, lofiTrack, setMute, audioInit, audioPlay, audioPause, nextTrack, setVol, ytLoad, ytOff, ytToggle, ytNext, ytVolume, setLang };
function hfBedsOff() { try { for (const b of [AU.rainBed, AU.windBed, AU.humBed, AU.murBed, AU.cicBed]) if (b) b.g.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.3); } catch (e) { } }   // Saigon's city beds would otherwise keep droning under Holdfast
// Framed worlds: one iframe per world, kept alive (hidden) between visits. To add a world: an entry here, a WORLDS card, and in the world's page
// post {lw:'exit', world:id, lang} to leave and handle {lw:'sleep'|'wake', world:id, lang} (Holdfast still uses the older {hf:...} keys, sent too).
// Every world but Saigon is framed, so the one radio of this page (music, YouTube, ambience) plays on across all of them: a world page that replaced
// this one would take the AudioContext and the YouTube player with it (that is what interrupted the music when Tay Du Ky was a separate page).
const FRAMED = {
  holdfast: { src: 'holdfast/index.html?embed=1', frame: 'hfFrame', cls: 'hfopen', title: 'w.holdfast' },
  tayduky: { src: 'tayduky/index.html?embed=1', frame: 'tdFrame', cls: 'tdopen', title: 'w.tayduky' },
  civloop: { src: 'civilization-loop/index.html?embed=1', frame: 'clFrame', cls: 'clopen', title: 'w.civloop' },
  saigoncity: { src: 'saigon/index.html?embed=1', frame: 'sgFrame', cls: 'sgopen', title: 'w.saigoncity' },
  skiresort: { src: 'skiresort/index.html?embed=1', frame: 'skFrame', cls: 'skopen', title: 'w.skiresort' }
};
let WF_CUR = null;
function wfMsg(f, id, k) { try { f.contentWindow.postMessage({ hf: k, lw: k, world: id, lang: LANG.cur }, '*'); } catch (e) { } }
function wfOpen(id) {
  if (id !== 'tayduky') leaveExclusive();   // Tây Du Ký's 8-bit suite never follows into another world
  const W = FRAMED[id]; let f = $m(W.frame); hfBedsOff(); WF_CUR = id;
  if (!f) { f = document.createElement('iframe'); f.id = W.frame; f.className = 'wframe'; f.title = t(W.title); f.allow = 'autoplay; fullscreen'; f.src = W.src; document.body.appendChild(f); }
  else { f.style.display = ''; wfMsg(f, id, 'wake'); }      // the world was kept alive in memory: it resumes where it was
  G.menu = true; document.body.classList.remove('menu'); document.body.classList.add('wfopen', W.cls); document.title = t(W.title); setTimeout(() => { try { f.focus(); } catch (e) { } }, 600);
}
function wfClose(id, lang) {
  leaveExclusive();   // back in the gallery: the shared Lofi playlist, where it was
  const W = FRAMED[id || WF_CUR]; if (!W) return; const f = $m(W.frame);
  if (f) { wfMsg(f, id || WF_CUR, 'sleep'); f.style.display = 'none'; }   // hidden, not destroyed: no restart on re-entry; a hidden frame does not tick
  document.body.classList.remove('wfopen', W.cls); WF_CUR = null;
  if (lang && lang !== LANG.cur) setLang(lang);
  menuShow(true);
}
window.addEventListener('message', e => { const d = e.data; if (d && (d.lw === 'exit' || d.hf === 'exit')) wfClose(d.world || 'holdfast', d.lang); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && WF_CUR) wfClose(); });
