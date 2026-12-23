// Computer drivers for Balloon Battle: fetch a power-up, hunt somebody down, get out of corners.
import { CELL, N } from './arenas.js';
import { Kart, clampA } from './kart.js';
import { K } from './items.js';

export class KartBot {
  constructor(pid, char) { this.k = new Kart(pid, char); this.k.pace = 0.86 + (pid % 3) * 0.04; this.n = pid * 7; this.goal = null; this.back = 0; this.slow = 0; this.wait = 0; this.fog = 0; this.wob = 0; this.fails = 0; this.bored = 0; }

  // Can we drive there in a straight line without clipping a wall, a ledge or the ember pit?
  clear(A, tx, tz) { const k = this.k, d = Math.hypot(tx - k.x, tz - k.z), ux = (tx - k.x) / d, uz = (tz - k.z) / d; for (const o of [0, 1.25, -1.25]) { let p = A.h(k.x - uz * o, k.z + ux * o); for (let s = 0.7; s < d; s += 0.7) { const x = k.x + ux * s - uz * o, z = k.z + uz * s + ux * o, h = A.h(x, z); if (h - p > 0.95 || h < -0.5) return false; p = h; } } return true; }

  // env: the same view of the arena every player gets
  input(env) {
    const k = this.k, A = env.A, inp = { steer: 0, down: false, a: false, b: false, shake: 0, idle: false }; this.n++; if (this.fog > 0) this.fog--;
    const foes = env.others.filter((o) => !o.ghost && !(o.inv > 0)), // leave people alone while they recover
      near = foes.reduce((a, o) => { const d = Math.hypot(o.x - k.x, o.z - k.z); return !a || d < a.d ? { o, d } : a; }, null);
    if (this.bored > 0) this.bored--; if ((this.n % 24 === 0 && !this.bored) || !this.field) {
      let g = null;
      if (k.item && near) g = near.d < 40 || !this.prey ? near.o : foes.find((o) => o.pid === this.prey) || near.o; else { let bd = 1e9; for (const b of env.boxes) if (b.on) { const d = Math.hypot(b.x - k.x, b.z - k.z) + ((b.x * 7 + b.z * 3 + k.pid * 31) % 17); if (d < bd) { bd = d; g = b; } } if (!g && near) g = near.o; }
      if (g) { this.goal = { x: g.x, z: g.z }; this.field = A.field(g.x, g.z); }
      this.wob = Math.random() * 2 - 1;
    }
    if (!this.goal) return inp;
    // Look a few cells down the path and aim there
    let cx = Math.floor(k.x / CELL), cz = Math.floor(k.z / CELL), tx = this.goal.x, tz = this.goal.z; const F = this.field, L = A.links();
    if (F[cz * N + cx] > 2) { for (let s = 0; s < 5; s++) { const from = cz * N + cx; let best = F[from], nx = cx, nz = cz; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = cx + dx, Z = cz + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; if (F[Z * N + X] < best && L[Z * N + X].includes(from)) { best = F[Z * N + X]; nx = X; nz = Z; } } if (nx === cx && nz === cz) break; const X = (nx + 0.5) * CELL, Z = (nz + 0.5) * CELL; if (s && !this.clear(A, X, Z)) break; cx = nx; cz = nz; tx = X; tz = Z; } }
    if (k.item && near && near.d < 20 && Math.abs(near.o.y - k.y) < 2 && F[Math.floor(k.z / CELL) * N + Math.floor(k.x / CELL)] <= 6) { const l = near.d / 40; tx = near.o.x + Math.sin(near.o.a) * near.o.sp * l; tz = near.o.z + Math.cos(near.o.a) * near.o.sp * l; }
    // Dodge ashtrays and rings
    for (const s of env.shots) if (s.kind === K.TRAP && Math.hypot(s.x - k.x, s.z - k.z) < 9) { const dx = s.x - k.x, dz = s.z - k.z, f = dx * Math.sin(k.a) + dz * Math.cos(k.a), side = dx * -Math.cos(k.a) + dz * Math.sin(k.a); if (f > 0 && Math.abs(side) < 2) { tx += Math.cos(k.a) * (side > 0 ? 6 : -6); tz -= Math.sin(k.a) * (side > 0 ? 6 : -6); } }
    const diff = clampA(Math.atan2(tx - k.x, tz - k.z) - k.a) + (this.fog > 0 ? this.wob * 1.2 : this.wob * 0.06); inp.steer = Math.max(-1, Math.min(1, -diff * 1.9));
    const gd = Math.hypot(tx - k.x, tz - k.z), ad = Math.abs(diff); if (this.back <= 0 && k.ground && ((ad > 1.7 && k.sp > 9) || (ad > 0.5 && k.sp > 6 && gd < (k.sp / 3) * 2 * Math.sin(Math.min(ad, 1.57)) + 1))) inp.down = true;
    const moved = Math.hypot(k.x - (this.px || 0), k.z - (this.pz || 0)); this.px = k.x; this.pz = k.z; if (env.go && moved < 0.07 && k.spin <= 0 && this.back <= 0) { if (++this.slow > 26) { this.back = 38; this.slow = 0; if (++this.fails > 1) { this.fails = 0; const b = env.boxes[Math.floor(Math.random() * env.boxes.length)]; this.goal = { x: b.x, z: b.z }; this.field = A.field(b.x, b.z); this.bored = 150; } } } else this.slow = Math.max(0, this.slow - 1);
    if (this.back > 0) { this.back--; inp.down = true; inp.steer = -inp.steer || 1; }
    if (k.spin > 0 && this.n % 20 === 0) inp.shake = 1;
    // Use what we have
    if (k.item && k.roll === 0 && ++this.wait > 90 + (k.pid * 37) % 80) {
      let go = false; const kind = k.item.kind, e = near && near.o, d = near ? near.d : 99, ld = e ? d / 48 : 0, aim = e ? clampA(Math.atan2(e.x + Math.sin(e.a) * e.sp * ld - k.x, e.z + Math.cos(e.a) * e.sp * ld - k.z) - k.a) : 9, level = e && Math.abs(e.y - k.y) < 2;
      if (kind === K.RING || kind === K.TRIPLE) go = level && d < 32 && Math.abs(aim) < Math.max(0.1, Math.min(0.3, 1.9 / d)); else if (kind === K.MOTH) go = d < 34 && this.wait > 200; else if (kind === K.TRAP) go = (d < 13 && Math.abs(aim) > 2.2) || this.wait > 240; else if (kind === K.BOMB) go = d > 7 && d < 22 && Math.abs(aim) < 0.3; else if (kind === K.TORCH) go = (level && d < 17 && Math.abs(aim) < 0.26) || this.wait > 420; else if (kind === K.BAND) go = d < 24; else go = true;
      if (go || this.wait > 560) { inp.b = this.n % 2 === 0; if (inp.b) this.wait = kind === K.TRIPLE ? 20 : 0; }
    }
    return inp;
  }
}
