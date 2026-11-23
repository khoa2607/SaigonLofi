// Monumental holograms of the cyberpunk city (render-only, original designs). Each design is drawn with Canvas 2D paths at its native
// pixel size, then reduced to crisp pixel art: alpha posterised to a few levels, a bright rim, scanlines, a palette of two neon colours.
// They are emissive: the renderer draws them into the light layer at their place in the depth order (so towers in front hide them)
// and, in daylight, faintly onto the picture. Designs: a face in profile, a dancer (3 poses), a kneeling figure offering a glowing orb,
// a giant hand holding a drink, a visor mask with glyph columns, a koi.
import { canvas as mkCanvas } from './gfx.js';

export const PALETTES = [
  [[255, 70, 200], [80, 230, 255]],    // magenta / cyan
  [[80, 230, 255], [180, 120, 255]],   // cyan / violet
  [[255, 150, 70], [255, 70, 160]],    // amber / pink
  [[150, 110, 255], [255, 90, 210]],   // violet / magenta
];
// --------------------------------------------------------------- the pixel pass
function pixelate(c, pal, opt = {}) {
  const g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data;
  const [A, B] = pal, solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] > 60 ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = i * 4; if (!solid[i]) { d[k + 3] = 0; continue; }
    const rim = !solid[i - 1] || !solid[i + 1] || (y > 0 && !solid[i - w]) || (y < h - 1 && !solid[i + w]);
    const mark = d[k] < 60 && d[k + 1] < 60 && d[k + 2] < 60;                  // features drawn in black are see-through lines
    const t = y / h * 0.8 + (d[k + 1] > 128 ? 0.2 : 0);                          // the green channel of the drawing picks the second colour
    const col = d[k + 1] > 128 ? B : A, mixT = Math.min(1, t);
    const r = col[0] * (1 - mixT * 0.25) + B[0] * mixT * 0.25, gg = col[1] * (1 - mixT * 0.25) + B[1] * mixT * 0.25, b = col[2] * (1 - mixT * 0.25) + B[2] * mixT * 0.25;
    let a = rim ? 255 : mark ? 30 : (d[k + 2] > 200 ? 228 : 190);
    if (y % 3 === 0) a *= 0.72;                                                    // scanlines
    if (!rim && ((x * 7 + y * 3) % 11 === 0)) a = Math.min(255, a + 50);           // sparkle grain
    if (mark && !rim) { d[k] = 40; d[k + 1] = 14; d[k + 2] = 70; d[k + 3] = 235; continue; }   // features (eyes, lips, glyphs) read as dark lines
    d[k] = rim ? Math.min(255, r + 60) : r; d[k + 1] = rim ? Math.min(255, gg + 60) : gg; d[k + 2] = rim ? Math.min(255, b + 60) : b; d[k + 3] = a;
  }
  g.putImageData(id, 0, 0); return c;
}
const ctx = (w, h) => { const c = mkCanvas(w, h), g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; return [c, g]; };
// colours used while drawing: RED = first neon colour, GREEN = second, BLUE high = brighter fill, black = see-through line
const C1 = 'rgb(220,0,0)', C2 = 'rgb(0,220,0)', C1B = 'rgb(220,0,240)', C2B = 'rgb(0,220,240)', LINE = 'rgb(0,0,0)';

// --------------------------------------------------------------- designs (each returns frames: canvases)
function face(f) {   // a face in profile with a bob of hair, shoulders; blinks on frame 1
  const W = 150, H = 190, [c, g] = ctx(W, H), s = (x, y) => [x * W / 100, y * H / 126];
  const P = pts => { g.beginPath(); pts.forEach(([x, y], i) => { const [X, Y] = s(x, y); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
  g.fillStyle = C1B; P([[8, 126], [14, 112], [30, 104], [40, 100], [40, 92], [36, 80], [30, 58], [32, 34], [46, 20], [62, 22], [70, 36], [71, 44], [81, 57], [73, 61], [75, 66], [73, 70], [74, 74], [70, 82], [60, 90], [60, 100], [72, 106], [88, 112], [94, 126]]); g.fill();
  g.fillStyle = C2; P([[28, 30], [40, 14], [58, 12], [72, 24], [74, 36], [52, 36], [46, 42], [44, 60], [42, 84], [30, 88], [18, 86], [16, 60], [20, 40]]); g.fill();   // hair: a bob with a straight fringe
  g.strokeStyle = LINE; g.lineWidth = 2;
  const [ex, ey] = s(64, 45); if (f === 1) { g.beginPath(); g.moveTo(ex - 5, ey); g.lineTo(ex + 3, ey); g.stroke(); } else { g.beginPath(); g.ellipse(ex, ey, 4, 2.2, 0, 0, 6.3); g.stroke(); g.beginPath(); g.moveTo(ex - 5, ey - 3); g.lineTo(ex + 4, ey - 4); g.stroke(); }
  const [lx, ly] = s(72, 70); g.beginPath(); g.moveTo(lx - 6, ly); g.lineTo(lx + 1, ly); g.stroke();
  const [nx, ny] = s(60, 100); g.lineWidth = 1.5; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + 10, ny + 12); g.stroke();
  g.fillStyle = 'rgb(255,255,255)'; const [rx, ry] = s(40, 88); g.fillRect(rx, ry, 3, 6);   // an earring
  return c;
}
function dancer(f) {   // a full-length dancer in three poses
  const W = 120, H = 260, [c, g] = ctx(W, H);
  const poses = [
    { arms: [[60, 70, 40, 30, 32, 8], [60, 70, 80, 30, 88, 8]], legs: [[60, 140, 54, 200, 52, 250], [60, 140, 66, 200, 68, 250]], hip: 0 },
    { arms: [[60, 70, 36, 60, 20, 40], [60, 70, 84, 46, 92, 14]], legs: [[60, 140, 50, 196, 40, 248], [60, 140, 70, 196, 74, 250]], hip: 6 },
    { arms: [[60, 70, 30, 78, 8, 70], [60, 70, 90, 78, 112, 70]], legs: [[60, 140, 56, 200, 56, 250], [60, 140, 80, 180, 104, 210]], hip: -4 },
  ][f % 3];
  g.strokeStyle = C1B; g.lineWidth = 12; for (const [x0, y0, x1, y1, x2, y2] of poses.legs) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); }
  g.fillStyle = C2; g.beginPath(); g.moveTo(44 + poses.hip, 120); g.lineTo(76 + poses.hip, 120); g.lineTo(92 + poses.hip, 168); g.lineTo(28 + poses.hip, 168); g.closePath(); g.fill();   // a flared skirt
  g.fillStyle = C1B; g.beginPath(); g.moveTo(46, 62); g.lineTo(74, 62); g.lineTo(70 + poses.hip, 124); g.lineTo(50 + poses.hip, 124); g.closePath(); g.fill();                           // torso
  g.strokeStyle = C1B; g.lineWidth = 8; for (const [x0, y0, x1, y1, x2, y2] of poses.arms) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); }
  g.fillStyle = C1B; g.beginPath(); g.ellipse(60, 40, 13, 16, 0, 0, 6.3); g.fill(); g.fillStyle = C2; g.beginPath(); g.ellipse(58, 34, 15, 12, -0.3, 3.1, 6.6); g.fill(); g.fillRect(44, 34, 8, 26);   // head and hair
  g.strokeStyle = LINE; g.lineWidth = 1.5; g.beginPath(); g.moveTo(52, 100); g.lineTo(68, 100); g.stroke();
  return c;
}
function offer(f) {   // a kneeling figure offering a glowing orb on an open palm (faces right); the orb pulses
  const W = 240, H = 190, [c, g] = ctx(W, H);
  g.fillStyle = C1B; g.strokeStyle = C1B;
  g.lineWidth = 20; g.beginPath(); g.moveTo(70, 120); g.lineTo(40, 150); g.lineTo(96, 178); g.stroke();   // kneeling legs
  g.beginPath(); g.moveTo(64, 120); g.lineTo(82, 64); g.stroke();                                             // torso, leaning forward
  g.lineWidth = 10; g.beginPath(); g.moveTo(86, 72); g.quadraticCurveTo(130, 92, 182, 96); g.stroke();          // the outstretched arm
  g.beginPath(); g.ellipse(190, 94, 13, 6, 0, 0, 6.3); g.fill();                                              // the open palm
  g.beginPath(); g.ellipse(92, 44, 15, 18, 0.2, 0, 6.3); g.fill();                                            // head
  g.fillStyle = C2; g.beginPath(); g.ellipse(86, 36, 17, 14, 0.3, 3.0, 6.5); g.fill(); g.lineWidth = 7; g.strokeStyle = C2; g.beginPath(); g.moveTo(76, 34); g.quadraticCurveTo(52, 50, 58, 100); g.stroke();   // a long ponytail
  g.fillStyle = C2B; g.fillRect(95, 38, 14, 5);                                                              // a visor
  const r = 12 + (f % 2) * 3; g.fillStyle = 'rgb(255,255,255)'; g.beginPath(); g.arc(192, 76, r, 0, 6.3); g.fill();   // the orb
  g.strokeStyle = LINE; g.lineWidth = 2; g.beginPath(); g.arc(192, 76, r * 0.55, 0, 6.3); g.stroke();
  return c;
}
function hand(f) {   // a giant hand holding a can of drink, a brand glyph on the can (an invented brand)
  const W = 130, H = 170, [c, g] = ctx(W, H);
  g.fillStyle = C2B; g.beginPath(); g.roundRect ? g.roundRect(44, 10, 46, 92, 10) : g.rect(44, 10, 46, 92); g.fill();   // the can
  g.fillStyle = LINE; for (let k = 0; k < 3; k++) g.fillRect(56, 34 + k * 14 + (f ? 2 : 0), 22, 4);                  // glyph bars (animated)
  g.fillStyle = C1B; g.beginPath(); g.moveTo(18, 168); g.lineTo(30, 92); g.quadraticCurveTo(36, 70, 48, 72); g.lineTo(98, 66); g.quadraticCurveTo(112, 70, 104, 82); g.lineTo(80, 86); g.lineTo(108, 92); g.quadraticCurveTo(118, 98, 106, 106); g.lineTo(82, 108); g.lineTo(104, 116); g.quadraticCurveTo(112, 124, 100, 128); g.lineTo(76, 128); g.lineTo(70, 168); g.closePath(); g.fill();
  g.strokeStyle = LINE; g.lineWidth = 1.5; for (const y of [86, 106, 126]) { g.beginPath(); g.moveTo(60, y); g.lineTo(84, y - 2); g.stroke(); }
  return c;
}
function mask(f) {   // a visor mask seen from the front, with columns of glyphs scrolling beside it
  const W = 160, H = 200, [c, g] = ctx(W, H);
  g.fillStyle = C1B; g.beginPath(); g.ellipse(80, 96, 44, 58, 0, 0, 6.3); g.fill();
  g.fillStyle = C2B; g.fillRect(40, 78, 80, 18);                                                     // the visor
  g.fillStyle = LINE; g.fillRect(50 + (f % 3) * 18, 83, 12, 8);                                      // a scanning light in the visor
  g.strokeStyle = LINE; g.lineWidth = 2; g.beginPath(); g.moveTo(66, 130); g.quadraticCurveTo(80, 138, 94, 130); g.stroke();
  g.fillStyle = C2; for (const x of [6, 18, 136, 148]) for (let k = 0; k < 9; k++) if (((k + f + x) % 4) !== 0) g.fillRect(x, 10 + k * 20, 8, 12);   // glyph columns
  return c;
}
function koi(f) {   // a koi with a flowing tail (three frames of the tail)
  const W = 170, H = 80, [c, g] = ctx(W, H), sw = [0, 8, -8][f % 3];
  g.fillStyle = C1B; g.beginPath(); g.moveTo(10, 40); g.quadraticCurveTo(50, 6, 110, 26); g.quadraticCurveTo(130, 34, 136, 40); g.quadraticCurveTo(130, 48, 110, 54); g.quadraticCurveTo(50, 74, 10, 40); g.fill();
  g.fillStyle = C2; g.beginPath(); g.moveTo(130, 40); g.lineTo(166, 16 + sw); g.lineTo(156, 40); g.lineTo(166, 64 + sw); g.closePath(); g.fill();
  g.fillStyle = C2; for (const [x, y] of [[44, 30], [64, 44], [84, 28]]) { g.beginPath(); g.ellipse(x, y, 9, 6, 0, 0, 6.3); g.fill(); }
  g.fillStyle = LINE; g.fillRect(22, 34, 3, 3);
  return c;
}
export const DESIGNS = { face: [face, 2], dancer: [dancer, 3], offer: [offer, 2], hand: [hand, 2], mask: [mask, 3], koi: [koi, 3] };
const cache = new Map();
export function holoFrames(design, palette) {
  const key = design + '.' + palette; let fr = cache.get(key); if (fr) return fr;
  const [fn, n] = DESIGNS[design]; fr = [];
  for (let f = 0; f < n; f++) fr.push(pixelate(fn(f), PALETTES[palette % PALETTES.length]));
  cache.set(key, fr); return fr;
}
// Drawing one hologram: (sx, sy) is the bottom centre on the low-resolution view; it flickers, glitches in slices and breathes.
// `mirror` faces it the other way; `light` is the emissive context, `pic` the picture (for the daytime pass, at a lower alpha).
export function drawHolo(light, pic, design, palette, sx, sy, now, opt = {}) {
  const fr = holoFrames(design, palette), n = fr.length, sp = design === 'dancer' ? 1.6 : design === 'koi' ? 4 : 0.7;
  let f = Math.floor(now * sp + (opt.seed || 0)) % n; if (design === 'face') f = (Math.floor(now * 0.9 + (opt.seed || 0)) % 7 === 0) ? 1 : 0;
  const c = fr[f], w = c.width * (opt.scale || 1), h = c.height * (opt.scale || 1);
  const flick = 0.82 + 0.18 * Math.sin(now * 13 + (opt.seed || 0)) * Math.sin(now * 3.1), glitch = Math.sin(now * 0.7 + (opt.seed || 0) * 3) > 0.94;
  const x0 = Math.round(sx - w / 2), y0 = Math.round(sy - h);
  // on the picture: a multiply pass first (it carves the figure's colour out of whatever is behind it, so the silhouette reads even
  // over lit towers), then a screen pass (the light itself); on the light layer: additive glow for the bloom
  const passes = [[light, 'lighter', (opt.alpha ?? 0.9) * flick], [pic, 'multiply', (opt.dayAlpha || 0) * 0.55], [pic, 'screen', (opt.dayAlpha || 0) * flick]];
  for (const [g, op, a] of passes) {
    if (!g || a <= 0.01) continue;
    g.save(); g.globalCompositeOperation = op; g.globalAlpha = Math.min(1, a); g.imageSmoothingEnabled = false;
    if (opt.mirror) { g.translate(x0 + w, y0); g.scale(-1, 1); } else g.translate(x0, y0);
    if (glitch) { const bands = 6; for (let k = 0; k < bands; k++) { const yy = Math.floor(c.height * k / bands), hh = Math.ceil(c.height / bands), off = ((k * 37 + Math.floor(now * 20)) % 9) - 4; g.drawImage(c, 0, yy, c.width, hh, off, yy * h / c.height, w, hh * h / c.height); } }
    else g.drawImage(c, 0, 0, w, h);
    g.restore();
  }
  // the projector's beam from below (a faint cone)
  if (opt.beam && light) { const gr = light.createLinearGradient(0, sy + 30, 0, y0 + h * 0.3); gr.addColorStop(0, 'rgba(160,200,255,0.25)'); gr.addColorStop(1, 'rgba(160,200,255,0)'); light.save(); light.globalCompositeOperation = 'lighter'; light.fillStyle = gr; light.beginPath(); light.moveTo(sx - 3, sy + 30); light.lineTo(x0 + w * 0.15, y0 + h * 0.4); light.lineTo(x0 + w * 0.85, y0 + h * 0.4); light.lineTo(sx + 3, sy + 30); light.closePath(); light.fill(); light.restore(); }
}
