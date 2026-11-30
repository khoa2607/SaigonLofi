// Cached light discs (A9 performance). The glows, light pools and halos were filled as canvas arcs every frame (hundreds per frame in a large city at night, the second
// largest frame cost after the full-screen passes). Each disc is now drawn once per colour and radius (half-pixel steps) into a small sprite and stamped with drawImage and
// globalAlpha, which composites the same colour at the same alpha (the 'lighter' or source-over mode of the caller applies unchanged). Positions are rounded to whole pixels.
export function makeDiscs(vg) {
  const cache = new Map();
  const spr = (c, rx, ry) => {
    const k = c[0] + ',' + c[1] + ',' + c[2] + ':' + rx + ':' + ry; let s = cache.get(k);
    if (!s) { const w = Math.ceil(rx) * 2 + 2, h = Math.ceil(ry) * 2 + 2; s = document.createElement('canvas'); s.width = w; s.height = h; const q = s.getContext('2d'); q.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; q.beginPath(); q.ellipse(w / 2, h / 2, rx, ry, 0, 0, 6.3); q.fill(); cache.set(k, s); }
    return s;
  };
  const oval = (x, y, rx, ry, c, a) => { if (!(a > 0)) return; const s = spr(c, Math.round(rx * 2) / 2, Math.round(ry * 2) / 2); vg.globalAlpha = Math.min(1, a); vg.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2)); vg.globalAlpha = 1; };
  return { disc: (x, y, r, c, a) => oval(x, y, r, r, c, a), oval };
}
