// Vehicles, one family per era, built from iso volumes oriented along the axis they travel (so no sprite is ever mirrored):
// ox carts, horse carriages, steam trains, 1980s cars, buses, trucks and motorbikes, modern cars and metro trains, 2088 hover cars,
// maglevs, flying cars, drones, airliners, a launch shuttle, and boats on the river.
import { Sprite, finish, mix, mul, pick, H, HW, HH } from './gfx.js';

const CARC = [0xd83a3a, 0x2a6ad8, 0xf0f0ec, 0xf0c030, 0x3a3a3a, 0x30a060, 0xe86a20, 0x8ab0c8];
// L: length along travel, W: width, at (cx,cy) in a sprite of size n x n tiles. axis 'x' | 'y', dir +1 | -1.
function vbox(B, axis, cx, cy, s0, s1, w, z0, h, color, paint) {   // s0..s1 along the axis (relative to the centre), w across
  if (axis === 'x') B.box(cx + s0, cy - w / 2, z0, s1 - s0, w, h, color, paint); else B.box(cx - w / 2, cy + s0, z0, w, s1 - s0, h, color, paint);
}
const along = (p, axis, cx, cy) => (axis === 'x' ? p.u - cx : p.v - cy);
export function vehicleSprite(kind, axis, dir, variant = 0) {
  const big = { plane: 4, shuttle: 2, loco3: 2, coach3: 2, metro: 2, maglev: 2, steamboat: 2, ferry: 2, junk: 2, freighter: 3, cargo: 4, cruise: 4, hoverferry: 2, skybus: 2, hauler: 5 }[kind] || 1, n = big, cx = n / 2, cy = n / 2;
  const B = Sprite(n, n, kind === 'shuttle' ? 60 : kind === 'plane' ? 26 : kind === 'hauler' ? 40 : kind === 'junk' || kind === 'cargo' || kind === 'cruise' ? 30 : 22, { pad: 2 }), col = pick(CARC, (variant % 8) / 8);
  const F = (s) => s * dir;   // front is +dir along the axis
  const lights = (p, len, front = 0xfff4d0, back = 0xff3030) => { const a = along(p, axis, cx, cy) * dir; if (p.face === 0) return undefined; if (a > len / 2 - 0.06) return [0xf8f0d0, front]; if (a < -len / 2 + 0.06) return [0xa82020, back]; return undefined; };
  const win = (base, glass, lit, zLo, zHi) => p => { if (p.face === 0) return undefined; if (p.zr >= zLo && p.zr < zHi && Math.floor(along(p, axis, cx, cy) * 12) % 3 !== 0) return lit ? [glass, lit] : glass; return undefined; };
  switch (kind) {
    case 'cart': { vbox(B, axis, cx, cy, F(-0.25), F(0.05), 0.28, 1.5, 3, 0x9a7446); vbox(B, axis, cx, cy, F(-0.22), F(0.02), 0.06, 0, 2, 0x5a3a24); vbox(B, axis, cx, cy, F(0.1), F(0.36), 0.16, 1.5, 4, 0x4a4a50); vbox(B, axis, cx, cy, F(0.32), F(0.42), 0.12, 3.5, 2.2, 0x4a4a50); B.box(cx - 0.03, cy - 0.03, 4.5, 0.06, 0.06, 2, 0xd8b878); break; }
    case 'carriage': { vbox(B, axis, cx, cy, F(-0.32), F(0.02), 0.26, 2, 6, 0x3a2a24, win(0x3a2a24, 0x6a5a40, 0xffd890, 3, 5)); vbox(B, axis, cx, cy, F(-0.34), F(0.04), 0.3, 8, 0.8, 0x2a1e18); vbox(B, axis, cx, cy, F(0.1), F(0.4), 0.12, 1.5, 4, 0x7a4a2a); vbox(B, axis, cx, cy, F(0.36), F(0.46), 0.1, 4.5, 2.2, 0x7a4a2a); break; }
    case 'loco3': { vbox(B, axis, cx, cy, -0.6, 0.6, 0.3, 1, 7, 0x24262a, p => lights(p, 1.2, 0xfff0b0, 0x24262a)); vbox(B, axis, cx, cy, F(-0.6), F(-0.25), 0.34, 8, 6, 0x2a2c30, win(0x2a2c30, 0x5a4a30, 0xffc870, 2, 5)); vbox(B, axis, cx, cy, F(0.4), F(0.5), 0.1, 8, 6, 0x1a1a1a); vbox(B, axis, cx, cy, F(-0.6), F(0.6), 0.36, 0, 1, 0x8a2a20); break; }
    case 'coach3': { vbox(B, axis, cx, cy, -0.62, 0.62, 0.3, 1, 9, 0x6a2a24, win(0x6a2a24, 0x4a3a28, 0xffd080, 3, 7)); vbox(B, axis, cx, cy, -0.64, 0.64, 0.32, 10, 1.2, 0x3a3a3a); break; }
    case 'car': { vbox(B, axis, cx, cy, -0.24, 0.24, 0.26, 0.5, 3.5, col, p => lights(p, 0.48)); vbox(B, axis, cx, cy, F(-0.16), F(0.1), 0.22, 4, 2.6, mix(col, 0x3a4a5a, 0.6), p => (p.face ? [0x5a7a9a, 0] : mul(col, 0.9))); break; }
    case 'taxi': { vbox(B, axis, cx, cy, -0.24, 0.24, 0.26, 0.5, 3.5, 0xf0c830, p => lights(p, 0.48)); vbox(B, axis, cx, cy, F(-0.16), F(0.1), 0.22, 4, 2.6, 0x5a7a9a); break; }
    case 'moto': { vbox(B, axis, cx, cy, -0.14, 0.14, 0.06, 1, 2.5, col, p => lights(p, 0.28)); B.box(cx - 0.05, cy - 0.05, 3.5, 0.1, 0.1, 4, pick([0x3a4a7a, 0xe84a4a, 0xf0f0f0], (variant % 3) / 3)); B.box(cx - 0.05, cy - 0.05, 7.5, 0.1, 0.1, 2, pick([0xe84a4a, 0xf0f0f0, 0x2a5ac8], ((variant >> 2) % 3) / 3)); break; }
    case 'bus': { const c = variant % 2 ? 0x2a7ad8 : 0x3aa860; vbox(B, axis, cx, cy, -0.48, 0.48, 0.3, 0.5, 10, 0xf0f0ea, p => lights(p, 0.96) || (p.face && p.zr > 5 && p.zr < 8.5 ? [0x4a6a8a, 0xffe8b0] : p.face && p.zr < 3 ? c : undefined)); break; }
    case 'truck': { vbox(B, axis, cx, cy, F(0.18), F(0.42), 0.28, 0.5, 6, col, p => lights(p, 0.84)); vbox(B, axis, cx, cy, F(-0.42), F(0.14), 0.3, 0.5, 9, 0xe8e4d8); break; }
    case 'car5': { vbox(B, axis, cx, cy, -0.26, 0.26, 0.26, 0.5, 3, mix(col, 0xffffff, 0.15), p => lights(p, 0.52, 0xe8f4ff)); vbox(B, axis, cx, cy, F(-0.18), F(0.12), 0.22, 3.5, 2.3, 0x2a3a4a); break; }
    case 'bus5': { vbox(B, axis, cx, cy, -0.5, 0.5, 0.3, 0.5, 10, 0xe8eaee, p => lights(p, 1.0, 0xe8f4ff) || (p.face && p.zr > 3 && p.zr < 9 ? [0x2a3a4a, 0xe8f0ff] : undefined)); break; }
    case 'metro': { vbox(B, axis, cx, cy, -0.68, 0.68, 0.32, 0.5, 9, 0xd8dce4, p => lights(p, 1.36, 0xe8f4ff) || (p.face && p.zr > 4 && p.zr < 7.5 ? [0x2a3a4a, 0xe8f0ff] : p.face && p.zr < 3 ? 0x2a6ad8 : undefined)); break; }
    case 'car6': { vbox(B, axis, cx, cy, -0.26, 0.26, 0.26, 1.5, 3, 0x2a2838, p => lights(p, 0.52, 0x9af0ff, 0xff3cc8) || (p.face && p.zr < 0.8 ? [0x2a2838, variant % 2 ? 0xff3cc8 : 0x3cf0ff] : undefined)); vbox(B, axis, cx, cy, F(-0.16), F(0.12), 0.2, 4.5, 2, 0x1e1c2a, () => [0x2a3a5a, 0]); break; }
    case 'maglev': { vbox(B, axis, cx, cy, -0.72, 0.72, 0.32, 1.5, 8, 0xe8ecf4, p => lights(p, 1.44, 0x9af0ff, 0xff3cc8) || (p.face && p.zr > 4 && p.zr < 6.5 ? [0x1e2a3a, 0x9af0ff] : p.face && p.zr < 1.2 ? [0xe8ecf4, 0xff3cc8] : undefined)); break; }
    case 'flycar': {   // a hover car: a long low body with side fins, a glass canopy, a glowing underside strip, head and tail lights
      const body = pick([0x2a2838, 0xd8dce4, 0x5a2a6a, 0xf0c830, 0xe8505a, 0x2a6ad8], (variant % 6) / 6), trim = pick([0xff3cc8, 0x3cf0ff, 0xffd060], (variant % 3) / 3);
      vbox(B, axis, cx, cy, -0.45, 0.45, 0.36, 1, 3.5, body, p => lights(p, 0.9, 0xe8fcff, 0xff2a6a) || (p.face && p.zr < 1 ? [mul(body, 0.7), trim] : undefined));
      vbox(B, axis, cx, cy, F(-0.4), F(-0.18), 0.56, 1.8, 1.3, mul(body, 0.8), p => (p.face && p.zr < 0.7 ? [mul(body, 0.7), trim] : undefined));
      vbox(B, axis, cx, cy, F(-0.2), F(0.2), 0.28, 4.5, 2.5, 0x1e2a3a, p => (p.face ? [0x2a4a6a, 0x6aaacc] : 0x3a6a8a));
      vbox(B, axis, cx, cy, -0.36, 0.36, 0.14, 0, 1, 0x1a1a22, () => [0x1a1a22, trim]); break; }
    case 'skybus': {   // a passenger shuttle of the air corridors
      vbox(B, axis, cx, cy, -0.75, 0.75, 0.34, 1, 6, 0xe8ecf4, p => lights(p, 1.5, 0xe8fcff, 0xff2a6a) || (p.face && p.zr > 3 && p.zr < 5 && Math.floor(along(p, axis, cx, cy) * 10) % 2 ? [0x2a3a5a, 0xfff0c0] : p.face && p.zr < 1.6 ? [0xe8ecf4, 0x3cf0ff] : undefined));
      vbox(B, axis, cx, cy, F(-0.75), F(-0.45), 0.7, 2, 1.2, 0xc8ccd8); vbox(B, axis, cx, cy, F(-0.7), F(-0.5), 0.06, 7, 5, 0xc8ccd8, () => [0xc8ccd8, 0xff3cc8]); break; }
    case 'hauler': {   // a heavy transport vessel crossing high above the city
      vbox(B, axis, cx, cy, -2.0, 2.0, 0.9, 6, 9, 0x3a3e4a, p => (p.face && Math.floor(along(p, axis, cx, cy) * 3) % 2 && p.zr > 3 && p.zr < 6 ? [0x2a2e3a, 0xffd060] : p.face && p.zr < 1 ? [0x2a2e3a, 0x3cf0ff] : undefined));
      vbox(B, axis, cx, cy, F(-1.2), F(1.4), 1.3, 9, 3, 0x4a4e5a); vbox(B, axis, cx, cy, F(1.4), F(2.1), 0.6, 8, 6, 0x5a5e6a, p => (p.face && p.zr > 2 ? [0x2a3a5a, 0x9af0ff] : undefined));
      for (const o of [-0.35, 0.35]) { if (axis === 'x') B.box(cx + F(-2.3) - 0.15, cy + o - 0.15, 4, 0.3, 0.3, 4, 0x2a2a34, () => [0x2a2a34, 0xff9a3a]); else B.box(cx + o - 0.15, cy + F(-2.3) - 0.15, 4, 0.3, 0.3, 4, 0x2a2a34, () => [0x2a2a34, 0xff9a3a]); }
      break; }
    case 'droneP': { B.box(cx - 0.07, cy - 0.07, 2, 0.14, 0.14, 1.5, 0x3a3a4a); for (const [dx, dy] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) B.box(cx + dx - 0.04, cy + dy - 0.04, 3.5, 0.08, 0.08, 0.5, 0x8a8a9a, () => [0x8a8a9a, variant % 2 ? 0xff3030 : 0x3cf0ff]); B.box(cx - 0.06, cy - 0.06, 0, 0.12, 0.12, 2, 0xc8964a); break; }
    case 'drone': { B.box(cx - 0.06, cy - 0.06, 0, 0.12, 0.12, 1.5, 0x3a3a4a); for (const [dx, dy] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) B.box(cx + dx - 0.04, cy + dy - 0.04, 1.5, 0.08, 0.08, 0.5, 0x8a8a9a, () => [0x8a8a9a, variant % 2 ? 0xff3030 : 0x3cf0ff]); break; }
    case 'plane': {   // airliner: fuselage, wings, tail, livery stripe
      vbox(B, axis, cx, cy, -1.6, 1.6, 0.32, 2, 7, 0xf4f4f4, p => (p.face && p.zr > 3.5 && p.zr < 4.5 && Math.floor(along(p, axis, cx, cy) * 12) % 2 ? [0x3a5a8a, 0xfff0c0] : p.face && p.zr < 3 ? 0x2a5ab0 : undefined));
      if (axis === 'x') { B.box(cx + F(-0.4) - 0.3, cy - 1.6, 3, 0.6, 3.2, 1, 0xe0e4e8); B.box(cx + F(-1.4) - 0.15, cy - 0.6, 4, 0.3, 1.2, 0.8, 0xe0e4e8); B.box(cx + F(-1.45) - 0.1, cy - 0.04, 9, 0.25, 0.08, 9, 0x2a5ab0); }
      else { B.box(cx - 1.6, cy + F(-0.4) - 0.3, 3, 3.2, 0.6, 1, 0xe0e4e8); B.box(cx - 0.6, cy + F(-1.4) - 0.15, 4, 1.2, 0.3, 0.8, 0xe0e4e8); B.box(cx - 0.04, cy + F(-1.45) - 0.1, 9, 0.08, 0.25, 9, 0x2a5ab0); }
      break;
    }
    case 'shuttle': { B.cyl(cx, cy, 6, 0.22, 34, 0xe8ecf0, p => (p.top ? 0xd8dce0 : (p.zr > 30 ? 0x2a2a3a : p.zr < 3 ? [0x3a3a4a, 0xffb040] : 0xe8ecf0))); B.cyl(cx + 0.28, cy, 6, 0.1, 22, 0xd8dce0); B.cyl(cx - 0.28, cy, 6, 0.1, 22, 0xd8dce0); B.box(cx - 0.1, cy - 0.1, 0, 0.2, 0.2, 6, 0x3a3a4a, () => [0x3a3a4a, 0xffd060]); break; }
    case 'canoe': { vbox(B, axis, cx, cy, -0.26, 0.26, 0.12, 0, 2, 0x7a5434); B.box(cx - 0.04, cy - 0.04, 2, 0.08, 0.08, 5, 0x6a4a30); break; }
    case 'sampan': { vbox(B, axis, cx, cy, -0.32, 0.32, 0.18, 0, 2.5, 0x8a5a36); vbox(B, axis, cx, cy, F(-0.16), F(0.12), 0.18, 2.5, 4, 0xc8a050, p => (p.face === 0 ? 0xd8b060 : undefined)); break; }
    case 'steamboat': { vbox(B, axis, cx, cy, -0.6, 0.6, 0.3, 0, 4, 0x2a2a2e); vbox(B, axis, cx, cy, -0.4, 0.3, 0.26, 4, 5, 0xe8e0d0, win(0xe8e0d0, 0x4a4a3a, 0xffd080, 1, 4)); B.cyl(cx, cy, 9, 0.07, 9, 0x1a1a1a); break; }
    case 'ferry': { vbox(B, axis, cx, cy, -0.6, 0.6, 0.32, 0, 4, 0xf0f0ec, p => (p.face && p.zr < 1.5 ? 0x2a6ad8 : undefined)); vbox(B, axis, cx, cy, -0.4, 0.4, 0.28, 4, 5, 0xf4f4f0, win(0xf4f4f0, 0x3a5a7a, 0xffe8b0, 1, 4)); break; }
    case 'fishing': { vbox(B, axis, cx, cy, -0.34, 0.34, 0.16, 0, 2.5, variant % 2 ? 0x3a6a9a : 0x8a5a36, p => (p.face && p.zr > 1.6 ? 0xe8e0d0 : undefined)); vbox(B, axis, cx, cy, F(-0.3), F(-0.1), 0.14, 2.5, 3, 0xe8e0d0); B.box(cx - 0.02, cy - 0.02, 2.5, 0.04, 0.04, 9, 0x5a4a3a); break; }
    case 'junk': {   // a sailing junk with ribbed sails
      vbox(B, axis, cx, cy, -0.7, 0.7, 0.32, 0, 3.5, 0x7a4a2a, p => (p.face && p.zr > 2.5 ? 0x9a6a3a : undefined)); vbox(B, axis, cx, cy, F(-0.7), F(-0.4), 0.3, 3.5, 2.5, 0x8a5a32);
      for (const [a, h] of [[0.25, 20], [-0.2, 16]]) vbox(B, axis, cx, cy, F(a) - 0.22, F(a) + 0.22, 0.03, 5, h, 0xc85a32, p => (Math.floor(p.zr) % 3 === 0 ? 0x8a3a22 : 0xd8703a));
      break; }
    case 'freighter': {   // an industrial cargo steamer: black hull, white bridge, two funnels
      vbox(B, axis, cx, cy, -1.3, 1.3, 0.5, 0, 5, 0x2a2a2e, p => (p.face && p.zr < 1.2 ? 0x8a2a20 : undefined)); vbox(B, axis, cx, cy, F(-1.1), F(-0.5), 0.44, 5, 5, 0xe8e0d0, win(0xe8e0d0, 0x4a4a3a, 0xffd080, 1.5, 3.5));
      for (const a of [-0.2, 0.25]) vbox(B, axis, cx, cy, F(a) - 0.1, F(a) + 0.1, 0.16, 5, 9, 0x3a3a3a, p => (p.zr > 6.5 ? 0xd83a2a : undefined));
      vbox(B, axis, cx, cy, F(0.5), F(1.2), 0.4, 5, 3, 0x6a4a30); break; }
    case 'cargo': {   // a container ship: stacks of coloured boxes, the bridge at the stern
      vbox(B, axis, cx, cy, -1.85, 1.85, 0.62, 0, 5, 0x2a3a5a, p => (p.face && p.zr < 1.5 ? 0x9a2a22 : undefined));
      for (let k = 0; k < 6; k++) { const a0 = -1.2 + k * 0.48, c = [0xd8483a, 0x3a7ad8, 0xe8a030, 0x3aa860, 0xe8e4d8, 0x8a3a8a][(k + variant) % 6]; vbox(B, axis, cx, cy, F(a0), F(a0 + 0.42), 0.54, 5, 3 + ((k + variant) % 3) * 1.5, c, p => (p.face && Math.floor(p.zr) % 2 ? mul(c, 0.85) : undefined)); }
      vbox(B, axis, cx, cy, F(-1.8), F(-1.4), 0.5, 5, 8, 0xf0f0ec, win(0xf0f0ec, 0x2a3a4a, 0xfff0c0, 3, 7)); break; }
    case 'cruise': {   // a white ferry liner with rows of lit cabins
      vbox(B, axis, cx, cy, -1.8, 1.8, 0.6, 0, 5, 0xf4f4f0, p => (p.face && p.zr < 1.4 ? 0x2a4a8a : undefined));
      vbox(B, axis, cx, cy, -1.4, 1.2, 0.5, 5, 7, 0xf8f8f4, p => (p.face && Math.floor(p.zr) % 2 && Math.floor(along(p, axis, cx, cy) * 14) % 2 ? [0x3a5a7a, 0xffe8b0] : undefined)); vbox(B, axis, cx, cy, F(0.2), F(0.5), 0.2, 12, 4, 0x2a6ad8); break; }
    case 'hoverferry': { vbox(B, axis, cx, cy, -0.8, 0.8, 0.4, 1, 4, 0x2a2838, p => lights(p, 1.6, 0x9af0ff, 0xff3cc8) || (p.face && p.zr > 2 ? [0x1e2a3a, 0x9af0ff] : p.face ? [0x2a2838, 0xff3cc8] : undefined)); vbox(B, axis, cx, cy, -0.5, 0.4, 0.3, 5, 2.5, 0x3a3848, p => (p.face ? [0x2a3a5a, 0xe8f0ff] : undefined)); break; }
    case 'hover': { vbox(B, axis, cx, cy, -0.34, 0.34, 0.24, 1, 3, 0x2a2838, p => lights(p, 0.68, 0x9af0ff, 0xff3cc8) || (p.face && p.zr < 0.8 ? [0x2a2838, 0x3cf0ff] : undefined)); break; }
    default: vbox(B, axis, cx, cy, -0.2, 0.2, 0.2, 0, 3, col);
  }
  const r = finish(B, { edges: false });
  r.ax = r.ox + (cx - cy) * HW; r.ay = r.oy + (cx + cy) * HH; return r;
}
// which vehicles each era uses
export const ROAD_KINDS = [[], ['cart'], ['cart', 'carriage', 'cart'], ['carriage', 'cart', 'carriage', 'truck'], ['car', 'car', 'moto', 'moto', 'moto', 'bus', 'truck', 'taxi', 'car'], ['car5', 'car5', 'car5', 'bus5', 'taxi', 'truck', 'moto'], ['car6', 'car6', 'car6', 'bus5', 'car6']];
export const TRAIN = [null, null, null, { loco: 'loco3', car: 'coach3', n: 4 }, { loco: 'loco3', car: 'coach3', n: 5 }, { loco: 'metro', car: 'metro', n: 4 }, { loco: 'maglev', car: 'maglev', n: 4 }];
export const BOATS = [['canoe'], ['canoe', 'sampan'], ['sampan', 'sampan'], ['steamboat', 'sampan'], ['ferry', 'sampan'], ['ferry'], ['hover', 'hover']];
// ships on the sea, by era: fishing boats, junks, steam freighters, container ships, ferries and liners, hover ferries
export const SHIPS = [[], ['fishing', 'fishing'], ['junk', 'fishing', 'fishing'], ['freighter', 'fishing', 'junk'], ['cargo', 'ferry', 'fishing', 'freighter'], ['cargo', 'cruise', 'ferry', 'cargo'], ['cargo', 'hoverferry', 'hoverferry', 'cruise']];
