// First-person walking inside one apartment and its balcony.
// Collision is a 0.22 m circle against the plan's own wall and furniture boxes.
import * as THREE from 'three';

const EYE = 1.62, R = 220, CELL = 100, SPEED = 2.0;
const clamp = THREE.MathUtils.clamp;

export class Walk {
  constructor(stage, canvas) {
    this.stage = stage; this.canvas = canvas; this.active = false; this.keys = new Set(); this.yaw = 0; this.pitch = 0; this.vel = new THREE.Vector2(); this.stick = null; this.p = new THREE.Vector2();
    addEventListener('keydown', (e) => { if (!this.active || e.target.closest?.('input,select,textarea,dialog')) return; const k = e.code; if (/^(Key[WASDQE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(k)) { if (e.target.closest?.('[role=slider],[role=tablist]')) return; this.keys.add(k); this.path = null; this.pan = false; if (k.startsWith('Arrow')) e.preventDefault(); this.stage.dirty = true; } });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (e) => this.#down(e)); canvas.addEventListener('pointermove', (e) => this.#move(e)); for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => this.#up(e));
    addEventListener('keydown', (e) => { if (this.active && !e.target.closest?.('input,select,textarea') && (e.key === 'z' || e.key === 'x')) this.onZoom?.(e.key === 'z' ? -1 : 1); });
    canvas.addEventListener('wheel', (e) => { if (!this.active) return; e.preventDefault(); if (performance.now() - (this.wt || 0) > 380 && Math.abs(e.deltaY) > 8) { this.wt = performance.now(); this.onZoom?.(e.deltaY > 0 ? -1 : 1); } }, { passive: false });
    document.addEventListener('mousemove', (e) => { if (this.active && document.pointerLockElement === canvas) this.#look(e.movementX, e.movementY, .0021); });
    document.addEventListener('pointerlockchange', () => this.onLock?.(document.pointerLockElement === canvas));
    stage.ticks.add((dt) => this.#tick(dt)); this.ptr = new Map();
  }
  lock() { try { const p = this.canvas.requestPointerLock?.(); p?.catch?.(() => this.onLock?.(false)); } catch { this.onLock?.(false); } }

  enter(apt, floorY, start, yaw) {
    this.apt = apt; this.floorY = floorY; this.boxes = apt.block; this.#grid(); this.p.set(start[0], start[1]); this.yaw = yaw; this.pitch = 0; this.path = null; this.pan = false; this.vel.set(0, 0); this.active = true; this.keys.clear(); this.#apply(); this.room = null; this.#where();
  }
  aim(yaw, pitch = 0) { this.pan = false; this.yaw = yaw; this.pitch = clamp(pitch, -1.25, 1.25); this.#apply(); this.stage.dirty = true; }
  leave() { this.active = false; this.keys.clear(); this.stick = null; this.ptr.clear(); if (document.pointerLockElement) document.exitPointerLock(); }

  // walkable = rooms + balcony + balcony door openings, minus everything solid
  #grid() {
    const a = this.apt, areas = [...a.rooms.flatMap((r) => r.rects), ...a.balcony]; for (const g of a.glazing) for (const [s, t] of g.doors) areas.push(g.axis === 'h' ? [s + 40, g.c - 260, t - 40, g.c + 260] : [g.c - 260, s + 40, g.c + 260, t - 40]);
    for (const r of a.rooms) for (const [x0, y0, x1, y1] of r.rects) areas.push([x0 - 130, y0 + 60, x1 + 130, y1 - 60], [x0 + 60, y0 - 130, x1 - 60, y1 + 130]);     // door thresholds; walls still block
    for (const [x0, y0, x1, y1] of a.doors) areas.push(x1 - x0 > y1 - y0 ? [x0 + 30, y0 - 260, x1 - 30, y1 + 260] : [x0 - 260, y0 + 30, x1 + 260, y1 - 30]);
    const xs = areas.flatMap((q) => [q[0], q[2]]), ys = areas.flatMap((q) => [q[1], q[3]]); const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.ceil((Math.max(...xs) - x0) / CELL), H = Math.ceil((Math.max(...ys) - y0) / CELL); const G = this.G = { x0, y0, W, H, ok: new Uint8Array(W * H) };
    this.areas = areas; this.glass = a.glazing.flatMap((g) => { const out = []; let s = g.a - 60; for (const [p, q] of [...g.doors].sort((m, n) => m[0] - n[0])) { out.push([s, p + 25]); s = q - 25; } out.push([s, g.b + 60]); return out.filter(([p, q]) => q > p).map(([p, q]) => g.axis === 'h' ? [p, g.c - 50, q, g.c + 50] : [g.c - 50, p, g.c + 50, q]); });
    this.all = [...this.boxes, ...this.glass]; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) G.ok[j * W + i] = this.free(x0 + (i + .5) * CELL, y0 + (j + .5) * CELL, R + 10) ? 1 : 0;
  }
  free(x, y, r = R) { if (!this.areas.some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3])) return false; for (const b of this.apt.balcony) if (x > b[0] && x < b[2] && y > b[1] && y < b[3] && !this.apt.rooms.some((k) => k.rects.some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3]))) { if (!this.#edgeOk(b, x, y, r)) return false; } for (const q of this.all) { const dx = x - clamp(x, q[0], q[2]), dy = y - clamp(y, q[1], q[3]); if (dx * dx + dy * dy < r * r) return false; } return true; }
  #edgeOk(b, x, y, r) { // stay off the balustrade, but let door openings and joined balconies through
    for (const [px, py] of [[x - r, y], [x + r, y], [x, y - r], [x, y + r]]) if (!this.areas.some((q) => px > q[0] && px < q[2] && py > q[1] && py < q[3])) return false; return true; }
  #cell(x, y) { const G = this.G; return [clamp(Math.floor((x - G.x0) / CELL), 0, G.W - 1), clamp(Math.floor((y - G.y0) / CELL), 0, G.H - 1)]; }
  #nearest(x, y) { const G = this.G, [ci, cj] = this.#cell(x, y); let best = null, bd = 1e9; for (let j = 0; j < G.H; j++) for (let i = 0; i < G.W; i++) if (G.ok[j * G.W + i]) { const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = [i, j]; } } return best; }

  // A* over a 10 cm grid, then pull the string tight so the walk looks natural
  route(x, y) {
    const G = this.G, a = this.#nearest(this.p.x, this.p.y), b = this.#nearest(x, y); if (!a || !b) return null; const N = G.W * G.H, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), S = a[1] * G.W + a[0], E = b[1] * G.W + b[0]; const open = [[0, S]]; g[S] = 0; const done = new Uint8Array(N);
    while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i; const [, c] = open.splice(k, 1)[0]; if (c === E) break; if (done[c]) continue; done[c] = 1; const ci = c % G.W, cj = (c / G.W) | 0;
      for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { const i = ci + di, j = cj + dj; if ((!di && !dj) || i < 0 || j < 0 || i >= G.W || j >= G.H) continue; const n = j * G.W + i; if (!G.ok[n] || done[n] || (di && dj && (!G.ok[cj * G.W + i] || !G.ok[j * G.W + ci]))) continue; const v = g[c] + Math.hypot(di, dj); if (v < g[n]) { g[n] = v; from[n] = c; open.push([v + Math.hypot(i - b[0], j - b[1]), n]); } } }
    if (S !== E && from[E] < 0) return null; const P = []; for (let c = E; c >= 0; c = from[c]) P.push([G.x0 + (c % G.W + .5) * CELL, G.y0 + (((c / G.W) | 0) + .5) * CELL]); P.reverse(); const out = [P[0]]; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !this.#clear(P[i], P[j])) j--; out.push(P[j]); i = j; } return out;
  }
  #clear(a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 60); for (let i = 1; i < n; i++) { const [x, y] = this.#cell(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); if (!this.G.ok[y * this.G.W + x]) return false; } return true; }
  go(x, y, face) { const r = this.route(x, y); this.pan = false; if (!r) return Promise.resolve(false); if (this.stage.reduced) { const e = r.at(-1); this.p.set(...e); if (face != null) this.yaw = face; this.#apply(); this.#where(); return Promise.resolve(true); } r.shift(); return new Promise((res) => { this.path?.res?.(false); this.path = { pts: r, face, res }; if (!r.length && face == null) { this.path = null; res(true); } this.stage.dirty = true; }); }

  #down(e) { if (!this.active) return; this.canvas.setPointerCapture?.(e.pointerId); const t = e.pointerType === 'touch'; const rect = this.canvas.getBoundingClientRect(); const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), move: t && e.clientX - rect.left < rect.width * .42 && e.clientY - rect.top > rect.height * .45 && !this.stick }; if (p.move) { this.stick = { id: e.pointerId, x: 0, y: 0 }; this.onStick?.(e.clientX, e.clientY, 0, 0); this.path = null; } this.ptr.set(e.pointerId, p); }
  #move(e) { const p = this.ptr.get(e.pointerId); if (!this.active || !p) return; if (this.ptr.size === 2 && !this.stick) { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...this.ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); this.pd ||= d; if (d / this.pd > 1.3) { this.onZoom?.(1); this.pd = d; } else if (d / this.pd < .77) { this.onZoom?.(-1); this.pd = d; } return; } if (p.move) { const dx = clamp((e.clientX - p.x0) / 52, -1, 1), dy = clamp((e.clientY - p.y0) / 52, -1, 1); Object.assign(this.stick, { x: dx, y: dy }); this.onStick?.(p.x0, p.y0, dx, dy); this.stage.dirty = true; return; } if (document.pointerLockElement !== this.canvas) this.#look(p.x - e.clientX, p.y - e.clientY, e.pointerType === 'touch' ? .0052 : .0034); p.x = e.clientX; p.y = e.clientY; }
  #up(e) { const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); this.pd = 0; if (p.move) { this.stick = null; this.onStick?.(null); } if (this.active && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 7 && performance.now() - p.t < 350 && document.pointerLockElement !== this.canvas) this.#tap(e); }
  #tap(e) { const r = this.canvas.getBoundingClientRect(), n = [(e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1], v = new THREE.Vector3(...(this.lens?.(...n) || n), .5).unproject(this.stage.camera).sub(this.stage.camera.position).normalize(); if (this.onTap?.(this.stage.camera.position, v)) return; if (v.y > -.06) return; const t = -EYE / v.y; if (t < 14) this.go(this.p.x + v.x * t * 1000, this.p.y + v.z * t * 1000); }
  #look(dx, dy, k) { this.pan = false; this.yaw += dx * k * (document.pointerLockElement ? -1 : 1); this.pitch = clamp(this.pitch + dy * k * (document.pointerLockElement ? -1 : 1), -1.25, 1.25); if (this.path) this.path.free = true; this.#apply(); this.stage.dirty = true; }

  #tick(dt) {
    if (!this.active) return false; if (this.stage.hurry && this.path) { const q = this.path; this.path = null; q.res(false); } const K = this.keys, s = this.stick; let f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0), r = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), turn = (K.has('ArrowLeft') || K.has('KeyQ') ? 1 : 0) - (K.has('ArrowRight') || K.has('KeyE') ? 1 : 0); if (s) { f -= s.y; r += s.x; }
    let busy = false; if (turn) { this.yaw += turn * dt * 1.7; busy = true; } if (this.pan) { this.yaw -= dt * .24; busy = true; }
    if (this.path) { busy = true; this.#follow(dt); } else {
      const l = Math.hypot(f, r) || 1, k = Math.min(1, l) * SPEED * (K.has('ShiftLeft') || K.has('ShiftRight') ? 1.8 : 1) * 1000 / l; const sx = -Math.sin(this.yaw), sz = -Math.cos(this.yaw), tx = (sx * f - sz * r) * k, tz = (sz * f + sx * r) * k, e = 1 - Math.exp(-dt * 11); this.vel.x += (tx - this.vel.x) * e; this.vel.y += (tz - this.vel.y) * e;
      if (this.vel.length() > 8) { busy = true; const nx = this.p.x + this.vel.x * dt, ny = this.p.y + this.vel.y * dt; if (this.free(nx, this.p.y)) this.p.x = nx; else this.vel.x = 0; if (this.free(this.p.x, ny)) this.p.y = ny; else this.vel.y = 0; } else this.vel.set(0, 0);
    }
    if (busy) { this.#apply(); this.#where(); } return busy;
  }
  #follow(dt) {
    const P = this.path, t = P.pts[0]; const turnTo = (a, w) => { let d = (a - this.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; this.yaw += d * (1 - Math.exp(-dt * w)); return Math.abs(d); };
    if (!t) { this.pitch *= Math.exp(-dt * 4); if (P.face == null || P.free || turnTo(P.face, 3.6) < .02) { this.path = null; this.vel.set(0, 0); P.res(true); } return; }
    const dx = t[0] - this.p.x, dy = t[1] - this.p.y, d = Math.hypot(dx, dy); P.v = Math.min(1700, (P.v || 0) + 2600 * dt); const rest = d + P.pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - P.pts[i][0], q[1] - P.pts[i][1]), 0), v = Math.min(P.v, Math.max(260, rest * 2.4)); if (!P.free && d > 60) { turnTo(Math.atan2(-dx, -dy), 3.2); this.pitch *= Math.exp(-dt * 2); } if (d < v * dt + 4) { this.p.set(t[0], t[1]); P.pts.shift(); } else { this.p.x += dx / d * v * dt; this.p.y += dy / d * v * dt; }
  }
  #apply() { const c = this.stage.camera; c.position.set(this.p.x / 1000, this.floorY + EYE, this.p.y / 1000); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); this.stage.target.copy(c.position).add(new THREE.Vector3(0, 0, -2).applyEuler(c.rotation)); }
  #where() { const { x, y } = this.p, a = this.apt; let i = a.rooms.findIndex((r) => r.rects.some((q) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3])); if (i < 0) i = a.balcony.some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3]) ? 'balcony' : this.room; if (i !== this.room) { this.room = i; this.onRoom?.(i); } this.onMove?.(x, y, this.yaw); }
  state() { return { x: Math.round(this.p.x), y: Math.round(this.p.y), yaw: +this.yaw.toFixed(2), room: this.room }; }
}
