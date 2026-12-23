// Kart handling. As in Adventure, each phone drives its own kart so steering is instant.
import { CELL, N, SIZE } from './arenas.js';
import { K } from './items.js';
const DT = 1 / 60, R = 1.15;
export const clampA = (a) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

export class Kart {
  constructor(pid, char) { this.pid = pid; this.char = char; this.reset(40, 40, 0); }
  reset(x, z, a) { Object.assign(this, { x, z, y: 0, a, vx: 0, vz: 0, vy: 0, sp: 0, steer: 0, ground: true, drift: 0, charge: 0, boost: 0, star: 0, spin: 0, spinA: 0, inv: 0, ghost: false, prevA: false, prevB: false, ram: 0, pad: 0, burn: 0, hopT: 0, item: null, roll: 0, back: 0, lean: 0, side: 0, lv: 0, bonk: 0 }); }

  // env: { A (arena), others, go (race started), emit(...), sfx(n,arg), fx(n,...) }
  step(inp, env) {
    const A = env.A, pressA = inp.a && !this.prevA, pressB = inp.b && !this.prevB; this.prevA = inp.a; this.prevB = inp.b;
    if (this.inv > 0) this.inv--; if (this.boost > 0) this.boost--; if (this.star > 0) this.star--; if (this.ram > 0) this.ram--; if (this.pad > 0) this.pad--; if (this.hopT > 0) this.hopT--;
    if (this.roll > 0) { this.roll--; if (this.roll % 5 === 0) env.sfx('roulette', this.roll); if (this.roll === 0) env.sfx('gotitem'); }
    const spinning = this.spin > 0, go = env.go && !inp.idle, want = this.help && go && !inp.down && !spinning && !this.drift ? this.assist(inp.steer, A) : inp.steer; this.steer += (want - this.steer) * 0.26; const st = this.steer, hard = Math.abs(st);
    // Pull down while turning for a tight U-turn; pull straight down to brake and back up
    const pivot = inp.down && Math.abs(inp.steer) > 0.35 && this.sp > -1, max = (this.pace || 1) * (this.boost > 0 ? 34 : this.star > 0 ? 28 : this.ghost ? 25 : 22.5) * (this.drift || this.boost > 0 ? 1 : 1 - 0.13 * st * st); let gas = go ? (pivot ? 1 : inp.down ? -1 : 1) : 0;
    if (spinning) { this.spin--; if (inp.shake) { this.spin = Math.max(0, this.spin - 13); env.sfx('wobble'); } this.spinA += 0.32; gas = 0; if (this.spin === 0) this.spinA = 0; }
    // Speed along the nose
    const target = gas > 0 ? (pivot ? 7 : max) : gas < 0 ? -10 : 0, acc = spinning ? 26 : gas > 0 ? (this.boost ? 80 : this.sp < 0 ? 50 : this.sp < 11 ? 30 : 17) : gas < 0 ? (this.sp > 0 ? 44 : 16) : 16;
    if (this.sp < target) this.sp = Math.min(target, this.sp + acc * DT); else if (this.sp > target) this.sp = Math.max(target, this.sp - (pivot ? 46 : gas > 0 ? 18 : acc) * DT);
    // Hop, drift, mini boost
    if (pressA && this.ground && !spinning && env.go) { this.vy = 5.4; this.ground = false; this.hopT = 16; env.sfx('hop'); }
    if (inp.a && this.ground && !this.drift && Math.abs(inp.steer) > 0.25 && this.sp > 11 && !spinning) { this.drift = Math.sign(inp.steer); this.charge = 0; }
    if (this.drift) { this.charge += 0.9 + Math.max(0, st * this.drift) * 0.6; if ((this.charge | 0) % 9 === 0) env.sfx('drift'); const lv = this.level(); if (lv !== this.lv) { this.lv = lv; if (lv) env.sfx('spark'); } if (!inp.a || this.sp < 8 || spinning) { if (!inp.a && lv && !spinning) { this.boost = Math.max(this.boost, lv === 2 ? 66 : 38); env.sfx('boost'); env.fx('boost'); } this.drift = 0; this.charge = 0; this.lv = 0; } }
    const sp = Math.abs(this.sp), turn = pivot ? st * 3.5 : this.drift ? this.drift * (1.62 + st * this.drift * 1.12) : st * (2.55 - 0.5 * Math.min(1, sp / 22) - (sp > 24 ? 0.25 : 0)) * Math.min(1, sp / 5) * (this.sp < 0 ? -1 : 1);
    if (!spinning) this.a = clampA(this.a - turn * DT * (this.ground ? 1 : 0.75));
    const fx = Math.sin(this.a), fz = Math.cos(this.a), grip = !this.ground ? 0.04 : this.drift ? 0.075 : 0.24; this.vx += (fx * this.sp - this.vx) * grip; this.vz += (fz * this.sp - this.vz) * grip;
    this.move(this.vx * DT, this.vz * DT, env);
    // Height
    const h = A.h(this.x, this.z), was = this.ground;
    if (this.ground && h >= this.y - 0.45) { this.y = h; this.vy = 0; } else { this.ground = false; this.vy -= 27 * DT; this.y += this.vy * DT; if (this.y <= h && this.vy <= 0) { this.y = h; if (this.vy < -7) { env.sfx('crash'); env.fx('land'); } this.vy = 0; this.ground = true; if (!was && inp.a && Math.abs(inp.steer) > 0.25 && this.sp > 11 && !spinning) { this.drift = Math.sign(inp.steer); this.charge = 0; } } }
    if (this.ground && !this.ghostFloat) { const c = A.at(this.x, this.z); if (c === 'b' && this.pad === 0) { this.pad = 40; this.boost = Math.max(this.boost, 54); env.sfx('boost'); env.fx('boost'); } if (c === 'j') { this.vy = 14.5; this.ground = false; env.sfx('spring'); this.boost = Math.max(this.boost, 14); } if (c === '~') { this.fellIn(env); return; } }
    this.touch(env);
    if (pressB && this.item && this.roll === 0 && !spinning && env.go) this.use(env, inp);
  }
  // How far can I drive that way before a wall or the embers? Ramps and drops are fine.
  look(a, D, A) { const s = Math.sin(a), c = Math.cos(a); let p = Math.max(this.y, A.h(this.x, this.z)); for (let d = 1; d < D; d++) { const h = A.h(this.x + s * d, this.z + c * d); if (h - p > 0.75 || (h < -1 && this.y < 2)) return d; p = h; } return D; }
  // Steering help: leans away from a wall you are about to hit, unless you are clearly steering at it on purpose.
  assist(s, A) {
    const D = 7 + Math.max(0, this.sp) * 0.42, f = Math.min(this.look(this.a, D, A), this.look(this.a - 0.13, D, A), this.look(this.a + 0.13, D, A)); if (f >= D) { this.lean = 0; return s; }
    if (!this.lean || Math.abs(s) > 0.3) { const r = this.look(this.a - 0.55, 22, A) + this.look(this.a - 1.05, 22, A), l = this.look(this.a + 0.55, 22, A) + this.look(this.a + 1.05, 22, A); this.lean = Math.abs(s) > 0.3 ? Math.sign(s) : r > l ? 1 : -1; }
    const k = Math.min(1, (1 - f / D) * 1.5); return Math.max(-1, Math.min(1, s + this.lean * k * (1 - Math.abs(s) * 0.4)));
  }
  level() { return this.charge > 92 ? 2 : this.charge > 42 ? 1 : 0; }
  fellIn(env) { env.sfx('burn'); env.fx('burn'); if (!this.ghost && this.star <= 0 && this.inv <= 0) env.emit('hit', -1, 'ember', -1); let best = env.A.spawns[0], bd = -1; for (const s of env.A.spawns) { const d = Math.min(99, ...env.others.map((o) => Math.hypot(o.x - s[0], o.z - s[1]))) - Math.hypot(this.x - s[0], this.z - s[1]) * 0.2; if (d > bd) { bd = d; best = s; } } const keep = { item: this.item, roll: this.roll, ghost: this.ghost, star: this.star }; this.reset(best[0], best[1], best[2]); Object.assign(this, keep); this.y = 7; this.ground = false; this.inv = 150; env.fx('spawn'); }

  // Every cell near the kart that is too tall to roll onto pushes it straight out, so walls are smooth to slide along.
  contact(A, fn) {
    const lim = this.y + 0.72, x0 = Math.floor((this.x - R) / CELL), x1 = Math.floor((this.x + R) / CELL), z0 = Math.floor((this.z - R) / CELL), z1 = Math.floor((this.z + R) / CELL);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      const X = cx * CELL, Z = cz * CELL, px = Math.max(X + 0.01, Math.min(X + CELL - 0.01, this.x)), pz = Math.max(Z + 0.01, Math.min(Z + CELL - 0.01, this.z)); if (A.h(px, pz) <= lim) continue; const dx = this.x - px, dz = this.z - pz, d = Math.hypot(dx, dz); if (d >= R) continue;
      if (d > 0.02) { fn(dx / d, dz / d, R - d); continue; }
      let best = 1e9, n = null; for (const [a, b, e] of [[-1, 0, this.x - X], [1, 0, X + CELL - this.x], [0, -1, this.z - Z], [0, 1, Z + CELL - this.z]]) if (e < best && A.h(px + a * (e + 0.1), pz + b * (e + 0.1)) <= lim) { best = e; n = [a, b]; } if (n) fn(n[0], n[1], best + R); else this.y += 0.4;
    }
  }
  blocked(x, z, A) { const a = this.x, b = this.z, y = this.y; let hit = false; this.x = x; this.z = z; this.contact(A, () => { hit = true; }); this.x = a; this.z = b; this.y = y; return hit; }
  move(dx, dz, env) {
    const A = env.A; this.x += dx; this.z += dz; let nx = 0, nz = 0, hit = 0; if (this.bonk > 0) this.bonk--;
    for (let i = 0; i < 3; i++) { let any = false; this.contact(A, (a, b, p) => { any = true; this.x += a * p; this.z += b * p; const v = this.vx * a + this.vz * b; if (v < 0) { hit = Math.max(hit, -v); this.vx -= a * v * 1.1; this.vz -= b * v * 1.1; } nx += a; nz += b; }); if (!any) break; }
    this.x = Math.max(R, Math.min(SIZE - R, this.x)); this.z = Math.max(R, Math.min(SIZE - R, this.z)); const n = Math.hypot(nx, nz); if (n < 0.1) { this.side = 0; return; } nx /= n; nz /= n;
    const fx = Math.sin(this.a), fz = Math.cos(this.a), into = -(fx * nx + fz * nz); if (this.sp <= 0 || this.spin > 0) { if (this.sp < 0) this.sp *= 0.9; return; }
    // Swing the nose along the wall and keep rolling, so nobody ever gets stuck
    if (into > 0) { const t = [Math.atan2(nz, -nx), Math.atan2(-nz, nx)].map((a) => clampA(a - this.a)); if (!this.side) { const e = Math.abs(t[0]) - Math.abs(t[1]); this.side = Math.abs(e) < 0.5 && Math.abs(this.steer) > 0.25 ? (Math.sign(t[0]) === -Math.sign(this.steer) ? 1 : 2) : e < 0 ? 1 : 2; } const w = t[this.side - 1]; this.a = clampA(this.a + Math.max(-0.1, Math.min(0.1, w * 0.3))); this.sp = Math.max(Math.min(this.sp, 7), this.sp * (1 - 0.075 * into * into)); }
    if (hit > 13 && !this.bonk) { env.sfx('crash'); env.fx('bonk'); this.bonk = 30; this.drift = 0; this.charge = 0; }
  }

  touch(env) {
    const solid = !this.ghost;
    env.boxes.forEach((b, i) => { if (b.on && !(b.lock > 0) && Math.hypot(b.x - this.x, b.z - this.z) < 2.9 && Math.abs(b.y - this.y) < 2.4) { b.lock = 40; env.emit('box', i); env.sfx('break'); env.fx('box', b.x, b.y + 1.4, b.z); } });
    if (!solid) return;
    for (const o of env.others) {
      if (o.ghost) continue; const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz); if (d > 2.5 || Math.abs(o.y - this.y) > 1.9) continue; const n = d || 1;
      if ((o.star > 0 || o.ram > 0) && this.star <= 0 && this.inv <= 0 && this.spin <= 0) { env.emit('hit', o.pid, o.star > 0 ? 'band' : 'ram', -1); this.inv = Math.max(this.inv, 20); }
      const push = (2.5 - d) * 0.5, X = this.x + (dx / n) * push, Z = this.z + (dz / n) * push; if (!this.blocked(X, Z, env.A)) { this.x = X; this.z = Z; } if (!this.bonk) { this.vx += (dx / n) * 5; this.vz += (dz / n) * 5; this.bonk = 14; env.sfx('crash'); env.fx('bonk'); }
    }
    if (this.star > 0 || this.inv > 0) return;
    for (const p of env.shots) { if (p.dead || (p.by === this.pid && p.age < 26) || p.kind === K.BOMB) continue; const r = p.kind === K.TRAP ? 1.9 : 2.4; if (Math.hypot(p.x - this.x, p.z - this.z) < r && Math.abs(p.y - this.y - 0.5) < 1.8) { env.emit('hit', p.by, p.kind, p.id); this.inv = Math.max(this.inv, 20); p.dead = true; return; } }
  }
  // Who would this power-up hit? Gives the rival and the angle that leads them properly.
  aim(kind, back, env) {
    if (![K.RING, K.TRIPLE, K.BOMB, K.TORCH].includes(kind)) return null; if (kind === K.TORCH) back = false; const a0 = this.a + (back ? Math.PI : 0), far = kind === K.BOMB ? 30 : kind === K.TORCH ? 26 : 46, v = kind === K.BOMB ? 13 + Math.max(0, this.sp) * 0.7 : kind === K.TORCH ? 34 : Math.max(46, Math.abs(this.sp) + 24); let best = null, bs = 1e9;
    for (const o of env.others) { if (o.ghost || Math.abs(o.y - this.y) > 2.2) continue; const d = Math.hypot(o.x - this.x, o.z - this.z); if (d > far || d < 1) continue; let t = d / v, X = o.x, Z = o.z; const bend = Math.max(-1.6, Math.min(1.6, -(o.steer || 0) * 2)); for (let i = 0; i < 4; i++) { const h = o.a + bend * t * 0.5; X = o.x + Math.sin(h) * o.sp * t; Z = o.z + Math.cos(h) * o.sp * t; t = Math.max(0, Math.hypot(X - this.x, Z - this.z) - 2.4) / v; } const a = Math.atan2(X - this.x, Z - this.z), w = Math.abs(clampA(a - a0)), k = w * 30 + d; if (w < (d < 14 ? 0.5 : 0.34) && k < bs && this.look(a, d - 1, env.A) >= d - 1.01) { bs = k; best = { pid: o.pid, a: back ? clampA(a + Math.PI) : a }; } }
    return best;
  }
  use(env, inp) {
    const tg = this.help ? this.aim(this.item.kind, inp.down, env) : null, dir = tg ? tg.a : this.a; if (tg && this.item.kind === K.TORCH) this.a = clampA(this.a + clampA(tg.a - this.a) * 0.9);
    const it = this.item, k = it.kind; if (--it.n <= 0) this.item = null;
    if (k === K.TORCH) { this.boost = 78; this.ram = 80; env.sfx('boost'); env.fx('boost'); } else if (k === K.BAND) { this.star = 460; env.sfx('power'); } else if (k === K.CLOUD) env.sfx('cloud'); else env.sfx(k === K.TRAP ? 'bump' : k === K.BOMB ? 'jump' : 'ring');
    env.emit('use', k, r1(this.x), r1(this.y), r1(this.z), Math.round(dir * 1000) / 1000, r1(this.sp), inp.down ? 1 : 0);
  }
  knock(how) { this.spin = how === K.BOMB ? 88 : 68; this.spinA = 0; this.inv = 200; this.boost = 0; this.drift = 0; this.charge = 0; this.vy = how === K.BOMB ? 10 : 5.6; this.ground = false; this.ram = 0; }
}
const r1 = (n) => Math.round(n * 100) / 100;

export function packKart(k) { const f = (k.boost > 0 ? 1 : 0) | (k.star > 0 ? 2 : 0) | (k.spin > 0 ? 4 : 0) | (k.ghost ? 8 : 0) | (k.ram > 0 ? 16 : 0) | (k.drift ? 32 : 0) | (k.drift > 0 ? 64 : 0) | (k.level() << 7) | (k.inv > 0 ? 512 : 0) | (k.ground ? 1024 : 0) | (k.star > 0 && k.star < 90 ? 2048 : 0); return [k.pid, r1(k.x), r1(k.y), r1(k.z), Math.round(k.a * 1000) / 1000, r1(k.sp), Math.round(k.steer * 100) / 100, f, Math.round(k.spinA * 100) / 100]; }
export function unpackKart(a) { if (!Array.isArray(a) || a.length < 9 || a.some((v) => !Number.isFinite(v))) return null; const f = a[7]; return { pid: a[0], x: a[1], y: a[2], z: a[3], a: a[4], sp: a[5], steer: a[6], boost: f & 1, star: f & 2 ? (f & 2048 ? 40 : 200) : 0, spin: f & 4 ? 1 : 0, ghost: !!(f & 8), ram: f & 16 ? 1 : 0, drift: f & 32 ? (f & 64 ? 1 : -1) : 0, lv: (f >> 7) & 3, inv: f & 512 ? 1 : 0, ground: !!(f & 1024), spinA: a[8] }; }
export { CELL, N };
