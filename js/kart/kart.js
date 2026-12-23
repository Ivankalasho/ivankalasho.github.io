// Kart handling. As in Adventure, each phone drives its own kart so steering is instant.
import { CELL, N, SIZE } from './arenas.js';
import { K } from './items.js';
const DT = 1 / 60, R = 1.15;
export const clampA = (a) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

export class Kart {
  constructor(pid, char) { this.pid = pid; this.char = char; this.reset(40, 40, 0); }
  reset(x, z, a) { Object.assign(this, { x, z, y: 0, a, vx: 0, vz: 0, vy: 0, sp: 0, steer: 0, ground: true, drift: 0, charge: 0, boost: 0, star: 0, spin: 0, spinA: 0, inv: 0, ghost: false, prevA: false, prevB: false, ram: 0, pad: 0, burn: 0, hopT: 0, item: null, roll: 0, back: 0, stuckIn: 0 }); }

  // env: { A (arena), others, go (race started), emit(...), sfx(n,arg), fx(n,...) }
  step(inp, env) {
    const A = env.A, pressA = inp.a && !this.prevA, pressB = inp.b && !this.prevB; this.prevA = inp.a; this.prevB = inp.b;
    if (this.inv > 0) this.inv--; if (this.boost > 0) this.boost--; if (this.star > 0) this.star--; if (this.ram > 0) this.ram--; if (this.pad > 0) this.pad--; if (this.hopT > 0) this.hopT--;
    if (this.roll > 0) { this.roll--; if (this.roll % 5 === 0) env.sfx('roulette', this.roll); if (this.roll === 0) env.sfx('gotitem'); }
    this.steer += (inp.steer - this.steer) * 0.22;
    const spinning = this.spin > 0, max = (this.pace || 1) * (this.boost > 0 ? 32 : this.star > 0 ? 26 : this.ghost ? 22 : 20.5); let gas = env.go ? (inp.down ? -1 : inp.idle ? 0 : 1) : 0;
    if (spinning) { this.spin--; if (inp.shake) { this.spin = Math.max(0, this.spin - 13); env.sfx('wobble'); } this.spinA += 0.32; gas = 0; if (this.spin === 0) this.spinA = 0; }
    // Speed along the nose
    const target = gas > 0 ? max : gas < 0 ? -8 : 0, acc = spinning ? 26 : gas > 0 ? (this.boost ? 70 : this.sp < 0 ? 46 : 17) : gas < 0 ? (this.sp > 0 ? 44 : 14) : 16;
    if (this.sp < target) this.sp = Math.min(target, this.sp + acc * DT); else if (this.sp > target) this.sp = Math.max(target, this.sp - (gas > 0 ? 20 : acc) * DT);
    // Hop, drift, mini boost
    if (pressA && this.ground && !spinning && env.go) { this.vy = 5.4; this.ground = false; this.hopT = 16; env.sfx('hop'); }
    if (inp.a && this.ground && !this.drift && Math.abs(this.steer) > 0.35 && this.sp > 11 && !spinning) { this.drift = Math.sign(this.steer); this.charge = 0; }
    if (this.drift) { this.charge += 0.7 + Math.max(0, this.steer * this.drift) * 0.6; if ((this.charge | 0) % 9 === 0) env.sfx('drift'); const lv = this.level(); if (lv !== this.lv) { this.lv = lv; if (lv) env.sfx('spark'); } if (!inp.a || this.sp < 8 || spinning) { if (!inp.a && lv && !spinning) { this.boost = Math.max(this.boost, lv === 2 ? 62 : 34); env.sfx('boost'); env.fx('boost'); } this.drift = 0; this.charge = 0; this.lv = 0; } }
    const turn = this.drift ? this.drift * (1.95 + this.steer * this.drift * 1.5) : this.steer * 3.05 * Math.min(1, Math.abs(this.sp) / 7) * (this.sp < 0 ? -1 : 1) * (this.sp > 24 ? 0.8 : 1);
    if (!spinning) this.a = clampA(this.a - turn * DT * (this.ground ? 1 : 0.7));
    const fx = Math.sin(this.a), fz = Math.cos(this.a), grip = !this.ground ? 0.03 : this.drift ? 0.055 : 0.2; this.vx += (fx * this.sp - this.vx) * grip; this.vz += (fz * this.sp - this.vz) * grip;
    this.move(this.vx * DT, this.vz * DT, env);
    // Height
    const h = A.h(this.x, this.z), was = this.ground;
    if (this.ground && h >= this.y - 0.4) { this.y = h; this.vy = 0; } else { this.ground = false; this.vy -= 27 * DT; this.y += this.vy * DT; if (this.y <= h && this.vy <= 0) { this.y = h; if (this.vy < -7) { env.sfx('crash'); env.fx('land'); } this.vy = 0; this.ground = true; if (!was && inp.a && Math.abs(inp.steer) > 0.35 && this.sp > 11 && !spinning) { this.drift = Math.sign(inp.steer); this.charge = 0; } } }
    if (this.ground && !this.ghostFloat) { const c = A.at(this.x, this.z); if (c === 'b' && this.pad === 0) { this.pad = 30; this.boost = Math.max(this.boost, 48); env.sfx('boost'); env.fx('boost'); } if (c === 'j') { this.vy = 14.5; this.ground = false; env.sfx('spring'); this.boost = Math.max(this.boost, 14); } if (c === '~') { this.fellIn(env); return; } }
    this.touch(env);
    if (pressB && this.item && this.roll === 0 && !spinning && env.go) this.use(env, inp);
  }
  level() { return this.charge > 92 ? 2 : this.charge > 42 ? 1 : 0; }
  fellIn(env) { env.sfx('burn'); env.fx('burn'); if (!this.ghost && this.star <= 0 && this.inv <= 0) env.emit('hit', -1, 'ember', -1); let best = env.A.spawns[0], bd = -1; for (const s of env.A.spawns) { const d = Math.min(99, ...env.others.map((o) => Math.hypot(o.x - s[0], o.z - s[1]))) - Math.hypot(this.x - s[0], this.z - s[1]) * 0.2; if (d > bd) { bd = d; best = s; } } const keep = { item: this.item, roll: this.roll, ghost: this.ghost, star: this.star }; this.reset(best[0], best[1], best[2]); Object.assign(this, keep); this.y = 7; this.ground = false; this.inv = 150; env.fx('spawn'); }

  blocked(x, z, A) { const lim = this.y + 0.75; for (const [dx, dz] of [[R, 0], [-R, 0], [0, R], [0, -R], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) if (A.h(x + dx, z + dz) > lim) return true; return false; }
  move(dx, dz, env) {
    const A = env.A; let hit = 0; if (this.blocked(this.x, this.z, A)) { this.nudge(A); }
    let bx = false, bz = false; if (!this.blocked(this.x + dx, this.z, A)) this.x += dx; else { bx = true; hit = Math.abs(this.vx); this.vx *= -0.25; } if (!this.blocked(this.x, this.z + dz, A)) this.z += dz; else { bz = true; hit = Math.max(hit, Math.abs(this.vz)); this.vz *= -0.25; }
    // Slide: swing the nose along the wall so nobody gets glued to it
    if (bx !== bz && this.sp > 0 && this.spin <= 0) { const fx = Math.sin(this.a), fz = Math.cos(this.a), to = bx ? Math.atan2(0, fz || 1) : Math.atan2(fx || 1, 0), w = clampA(to - this.a); this.a = clampA(this.a + Math.max(-0.085, Math.min(0.085, w))); }
    if (hit > 0) { const along = this.vx * Math.sin(this.a) + this.vz * Math.cos(this.a); this.sp = Math.max(-6, Math.min(this.sp, Math.max(along + 2.5, this.sp * 0.95))); if (hit > 11 && !this.bonk) { env.sfx('crash'); env.fx('bonk'); this.bonk = 18; } } if (this.bonk > 0) this.bonk--;
    this.x = Math.max(R, Math.min(SIZE - R, this.x)); this.z = Math.max(R, Math.min(SIZE - R, this.z));
  }
  nudge(A) { for (let r = 0.3; r < 6; r += 0.3) for (let i = 0; i < 12; i++) { const x = this.x + Math.cos(i * 0.524) * r, z = this.z + Math.sin(i * 0.524) * r; if (!this.blocked(x, z, A)) { this.x = x; this.z = z; return; } } this.y += 0.6; }

  touch(env) {
    const solid = !this.ghost;
    env.boxes.forEach((b, i) => { if (b.on && !(b.lock > 0) && Math.hypot(b.x - this.x, b.z - this.z) < 2.1 && Math.abs(b.y - this.y) < 2.4) { b.lock = 40; env.emit('box', i); env.sfx('break'); env.fx('box', b.x, b.y + 1.4, b.z); } });
    if (!solid) return;
    for (const o of env.others) {
      if (o.ghost) continue; const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz); if (d > 2.5 || Math.abs(o.y - this.y) > 1.9) continue; const n = d || 1;
      if ((o.star > 0 || o.ram > 0) && this.star <= 0 && this.inv <= 0 && this.spin <= 0) { env.emit('hit', o.pid, o.star > 0 ? 'band' : 'ram', -1); this.inv = Math.max(this.inv, 20); }
      const push = (2.5 - d) * 0.5, X = this.x + (dx / n) * push, Z = this.z + (dz / n) * push; if (!this.blocked(X, Z, env.A)) { this.x = X; this.z = Z; } if (!this.bonk) { this.vx += (dx / n) * 5; this.vz += (dz / n) * 5; this.bonk = 14; env.sfx('crash'); env.fx('bonk'); }
    }
    if (this.star > 0 || this.inv > 0) return;
    for (const p of env.shots) { if (p.dead || (p.by === this.pid && p.age < 26) || p.kind === K.BOMB) continue; const r = p.kind === K.TRAP ? 1.9 : 2.25; if (Math.hypot(p.x - this.x, p.z - this.z) < r && Math.abs(p.y - this.y - 0.5) < 1.8) { env.emit('hit', p.by, p.kind, p.id); this.inv = Math.max(this.inv, 20); p.dead = true; return; } }
  }
  use(env, inp) {
    const it = this.item, k = it.kind; if (--it.n <= 0) this.item = null;
    if (k === K.TORCH) { this.boost = 78; this.ram = 80; env.sfx('boost'); env.fx('boost'); } else if (k === K.BAND) { this.star = 460; env.sfx('power'); } else if (k === K.CLOUD) env.sfx('cloud'); else env.sfx(k === K.TRAP ? 'bump' : k === K.BOMB ? 'jump' : 'ring');
    env.emit('use', k, r1(this.x), r1(this.y), r1(this.z), Math.round(this.a * 1000) / 1000, r1(this.sp), inp.down ? 1 : 0);
  }
  knock(how) { this.spin = how === K.BOMB ? 88 : 68; this.spinA = 0; this.inv = 165; this.boost = 0; this.drift = 0; this.charge = 0; this.vy = how === K.BOMB ? 10 : 5.6; this.ground = false; this.ram = 0; }
}
const r1 = (n) => Math.round(n * 100) / 100;

export function packKart(k) { const f = (k.boost > 0 ? 1 : 0) | (k.star > 0 ? 2 : 0) | (k.spin > 0 ? 4 : 0) | (k.ghost ? 8 : 0) | (k.ram > 0 ? 16 : 0) | (k.drift ? 32 : 0) | (k.drift > 0 ? 64 : 0) | (k.level() << 7) | (k.inv > 0 ? 512 : 0) | (k.ground ? 1024 : 0) | (k.star > 0 && k.star < 90 ? 2048 : 0); return [k.pid, r1(k.x), r1(k.y), r1(k.z), Math.round(k.a * 1000) / 1000, r1(k.sp), Math.round(k.steer * 100) / 100, f, Math.round(k.spinA * 100) / 100]; }
export function unpackKart(a) { if (!Array.isArray(a) || a.length < 9 || a.some((v) => !Number.isFinite(v))) return null; const f = a[7]; return { pid: a[0], x: a[1], y: a[2], z: a[3], a: a[4], sp: a[5], steer: a[6], boost: f & 1, star: f & 2 ? (f & 2048 ? 40 : 200) : 0, spin: f & 4 ? 1 : 0, ghost: !!(f & 8), ram: f & 16 ? 1 : 0, drift: f & 32 ? (f & 64 ? 1 : -1) : 0, lv: (f >> 7) & 3, inv: f & 512 ? 1 : 0, ground: !!(f & 1024), spinA: a[8] }; }
export { CELL, N };
