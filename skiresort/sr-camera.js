// Ski Resort: the observer camera. A damped orbit camera around a target that glides over the terrain.
// Left drag / one finger orbits, right drag / two fingers pan + pinch zoom, wheel zooms, Q/E rotate, WASD/arrows pan, +/- zoom, R resets.
// An "override" (an NPC's point of view or an experience) can take the camera and later hand it back to exactly the observer state.
import * as THREE from 'three';
import { clamp, lerp, smooth, TAU } from './sr-util.js';

export const OVERVIEW = { yaw: 0.52, pitch: 0.44, dist: 470, tx: -6, tz: 6 };
export class OrbitCam {
  constructor(cam, dom, T) {
    this.cam = cam; this.dom = dom; this.T = T; this.minD = 14; this.maxD = 780; this.minP = 0.06; this.maxP = 1.42;
    this.t = { ...OVERVIEW }; this.c = { ...OVERVIEW }; this.c.ty = this.t.ty = T.Hs(this.t.tx, this.t.tz) + 6; this.keys = {}; this.drag = null; this.pts = new Map(); this.override = null; this.fly = null; this.follow = null; this.moved = 0; this.shake = 0;
    this.onClick = null; this.onHover = null; this.enabled = true; this._pinch = 0;
    const d = dom; d.style.touchAction = 'none';
    d.addEventListener('contextmenu', e => e.preventDefault());
    d.addEventListener('pointerdown', e => this.down(e)); addEventListener('pointermove', e => this.move(e)); addEventListener('pointerup', e => this.up(e)); addEventListener('pointercancel', e => this.up(e));
    d.addEventListener('wheel', e => { e.preventDefault(); if (this.override && this.override.wheel) { this.override.wheel(e.deltaY); return; } if (!this.enabled) return; this.t.dist = clamp(this.t.dist * Math.exp(e.deltaY * 0.0011), this.minD, this.maxD); }, { passive: false });
    addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName)) return; this.keys[e.code] = true; if (e.code === 'KeyR' && !this.override) this.reset(); }); addEventListener('keyup', e => { this.keys[e.code] = false; }); addEventListener('blur', () => { this.keys = {}; });
  }
  snapshot() { return { t: { ...this.t }, c: { ...this.c } }; }
  restore(s, dur = 1.1) { this.t = { ...s.t }; this.flyFrom(dur); }
  flyFrom(dur) { this.fly = { t: 0, dur, from: { ...this.c } }; }
  reset() { const T = this.T; this.t = { ...OVERVIEW, ty: T.Hs(OVERVIEW.tx, OVERVIEW.tz) + 6 }; this.follow = null; this.flyFrom(1.0); }
  focus(x, z, dist, yaw) { this.t.tx = x; this.t.tz = z; this.t.ty = this.T.Hs(x, z) + 2; if (dist) this.t.dist = clamp(dist, this.minD, this.maxD); if (yaw !== undefined) this.t.yaw = yaw; this.flyFrom(0.9); }
  down(e) { this.dom.focus && this.dom.focus(); if (this.pts.size === 0) { this.moved = 0; } this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, btn: e.button, tp: e.pointerType }); try { this.dom.setPointerCapture(e.pointerId); } catch (_) { } this.dom.classList.add('drag'); if (this.pts.size === 2) { const [a, b] = [...this.pts.values()]; this._pinch = Math.hypot(a.x - b.x, a.y - b.y); } }
  move(e) {
    const p = this.pts.get(e.pointerId); if (!p) { if (this.onHover && e.target === this.dom) this.onHover(e.clientX, e.clientY, e); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; this.moved += Math.abs(dx) + Math.abs(dy);
    if (this.override && this.override.look) { this.override.look(dx, dy); return; } if (!this.enabled) return;
    if (this.pts.size === 1) { if (p.btn === 2 || p.btn === 1 || e.shiftKey) this.pan(dx, dy); else { this.t.yaw -= dx * 0.0052; this.t.pitch = clamp(this.t.pitch + dy * 0.0046, this.minP, this.maxP); } }
    else if (this.pts.size === 2) { const [a, b] = [...this.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this._pinch) this.t.dist = clamp(this.t.dist * this._pinch / d, this.minD, this.maxD); this._pinch = d; this.pan(dx * 0.5, dy * 0.5); }
  }
  up(e) { const p = this.pts.get(e.pointerId); if (!p) return; this.pts.delete(e.pointerId); if (this.pts.size === 0) { this.dom.classList.remove('drag'); if (this.moved < 6 && p.btn === 0 && this.onClick) this.onClick(e.clientX, e.clientY, e); } this._pinch = 0; }
  pan(dx, dy) { const k = this.c.dist * 0.0016, s = Math.sin(this.t.yaw), co = Math.cos(this.t.yaw); this.t.tx += (-co * dx - s * dy) * k; this.t.tz += (s * dx - co * dy) * k; this.follow = null; this.clampT(); }
  clampT() { const T = this.T; this.t.tx = clamp(this.t.tx, T.X0 + 20, T.X1 - 20); this.t.tz = clamp(this.t.tz, T.Z0 + 20, T.Z1 - 20); }
  update(dt) {
    const t = this.t, c = this.c, T = this.T;
    if (this.override) { this.override.update(dt, this.cam); return; }
    if (this.enabled) {
      const k = this.keys, sp = c.dist * 0.9 * dt, sy = Math.sin(t.yaw), cy = Math.cos(t.yaw); let fx = 0, fz = 0;
      if (k.KeyW || k.ArrowUp) { fx -= sy; fz -= cy; } if (k.KeyS || k.ArrowDown) { fx += sy; fz += cy; } if (k.KeyA || k.ArrowLeft) { fx -= cy; fz += sy; } if (k.KeyD || k.ArrowRight) { fx += cy; fz -= sy; }
      if (fx || fz) { t.tx += fx * sp; t.tz += fz * sp; this.follow = null; this.clampT(); }
      if (k.KeyQ) t.yaw += 1.4 * dt; if (k.KeyE) t.yaw -= 1.4 * dt; if (k.Equal || k.NumpadAdd) t.dist = clamp(t.dist * (1 - 1.2 * dt), this.minD, this.maxD); if (k.Minus || k.NumpadSubtract) t.dist = clamp(t.dist * (1 + 1.2 * dt), this.minD, this.maxD);
    }
    if (this.follow) { const f = this.follow(); if (f) { const kf = 1 - Math.exp(-dt * 5); t.tx += (f.x - t.tx) * kf; t.tz += (f.z - t.tz) * kf; if (f.y !== undefined) t.ty += (f.y - t.ty) * kf; } }
    else t.ty += (T.Hs(t.tx, t.tz) + 2 + Math.min(18, t.dist * 0.03) - t.ty) * (1 - Math.exp(-dt * 3));
    if (this.fly) { this.fly.t += dt; const u = smooth(0, 1, this.fly.t / this.fly.dur), f = this.fly.from; if (this.fly.t >= this.fly.dur) this.fly = null; else { const e = u; for (const key of ['tx', 'ty', 'tz', 'dist', 'pitch']) c[key] = lerp(f[key], t[key], e); let dy = ((t.yaw - f.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; c.yaw = f.yaw + dy * e; this.place(); return; } }
    const kk = 1 - Math.exp(-dt * 9); for (const key of ['tx', 'ty', 'tz', 'dist', 'pitch']) c[key] += (t[key] - c[key]) * kk; c.yaw += (t.yaw - c.yaw) * kk;
    this.place();
  }
  place() { const c = this.c, T = this.T, cp = Math.cos(c.pitch); let x = c.tx + Math.sin(c.yaw) * cp * c.dist, z = c.tz + Math.cos(c.yaw) * cp * c.dist, y = c.ty + Math.sin(c.pitch) * c.dist;
    const gy = (T.Hview ? T.Hview(x, z) : T.Hs(clamp(x, T.X0, T.X1), clamp(z, T.Z0, T.Z1))) + 3.5; if (y < gy) y = gy;
    // never inside a building or a station: the camera rides up over the roof (smoothed by the damped orbit that feeds it)
    if (this.obstacles) for (const b of this.obstacles) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > 1600) continue; const cc = Math.cos(b.face), ss = Math.sin(b.face), lx = dx * cc - dz * ss, lz = dx * ss + dz * cc; { const e = Math.max(Math.abs(lx) - b.size.w / 2, Math.abs(lz) - b.size.d / 2) - 1.4, k = e <= 0 ? 1 : e >= 6 ? 0 : 1 - e / 6, base = b.y !== undefined ? b.y : T.Hs(b.x, b.z), need = base + (b.size.h + 1.4) * (k * k * (3 - 2 * k)); if (y < need) y = need; } }
    this.cam.position.set(x, y, z); this.cam.lookAt(c.tx, c.ty, c.tz); }
}
