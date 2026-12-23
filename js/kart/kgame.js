// Balloon Battle on each phone: my kart, a smooth view of everybody else, and the feedback.
import { ARENAS } from './arenas.js';
import { Kart, packKart, unpackKart, clampA } from './kart.js';
import { K, KITEMS } from './items.js';
import { CHARS } from '../const.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (n) => (Math.random() * 2 - 1) * n;
export const BLAST = 6.4;

export class KartGame {
  constructor(io) { this.io = io; this.pid = -1; this.players = []; this.active = false; this.isHost = false; this.time = 0; }
  info(pid) { return this.players.find((p) => p.pid === pid) || { pid, name: '?', char: 0 }; }
  sfx(n, a) { this.io.sfx(n, 1, a); }
  sfxAt(n, x, z, a) { const d = Math.hypot(x - this.me.x, z - this.me.z); if (d < 46) this.io.sfx(n, clamp(1 - d / 46, 0.12, 0.85), a); }

  msg(m) {
    switch (m.k) {
      case 'welcome': this.pid = m.pid; break;
      case 'lobby': this.players = m.ps; break;
      case 'Ka': this.active = false; this.io.phase('arena', m); break;
      case 'Kgo': this.start(m); break;
      case 'Ks': this.snap(m); break;
      case 'Kf': if (this.active && m.run === this.run) for (const f of m.f) this.fx(f); break;
      case 'Kend': if (m.run === this.run) { this.ended = m; this.io.phase('kend', m); } break;
    }
  }
  start(m) {
    this.run = m.run; this.idx = m.arena; this.A = ARENAS[m.arena]; this.me = new Kart(this.pid, this.info(this.pid).char); this.me.help = true; this.me.reset(m.x, m.z, m.a); if (m.late) { this.me.y = 8; this.me.ground = false; this.me.inv = 200; }
    this.t = m.t; this.drift = 0; this.snaps = []; this.others = []; this.shots = []; this.gone = new Set(); this.boxes = this.A.boxes.map(([x, y, z]) => ({ x, y, z, on: true, lock: 0, grow: 1 }));
    this.tab = new Map(); this.readTable(m.st); this.left = 180; this.parts = []; this.toasts = []; this.fog = 0; this.shake = 0; this.flash = 0; this.go = 0; this.ended = null; this.over = false; this.evq = []; this.seq = 0; this.early = 0; this.count = 9; this.warn = 0; this.lock = null; this.pops = []; this.fly = [];
    const g = this; this.env = { get A() { return g.A; }, get go() { return g.t >= 0 && !g.over; }, get others() { return g.others; }, get boxes() { return g.boxes; }, get shots() { return g.shots; }, emit: (...e) => { if (e[0] === 'hit' && e[3] > 0) g.gone.add(e[3]); g.evq.push(e); }, sfx: (n, a) => g.sfx(n, a), fx: (n, ...a) => g.local(n, ...a) };
    this.active = true; this.io.phase('kplay', m); this.io.music(this.A.song); this.mus = this.A.song;
  }
  readTable(t) { for (const [pid, bal, ghost, pops, item] of t) this.tab.set(pid, { bal, ghost: !!ghost, pops, item }); for (const pid of [...this.tab.keys()]) if (!t.some((r) => r[0] === pid)) this.tab.delete(pid); }
  bal(pid) { return this.tab.get(pid)?.bal ?? 0; }

  snap(m) {
    if (!this.active || m.run !== this.run) return; const last = this.snaps[this.snaps.length - 1]; if (last && m.t <= last.t) return;
    const s = { t: m.t, p: new Map(), s: new Map() }; for (const a of m.p) { const u = unpackKart(a); if (u && u.pid !== this.pid) s.p.set(u.pid, u); } for (const a of m.s) s.s.set(a[0], a); this.snaps.push(s); if (this.snaps.length > 14) this.snaps.shift();
    this.boxes.forEach((b, i) => { const on = !!(m.b & (1 << i)); if (on && !b.on) { b.grow = 0; b.lock = 0; } b.on = on; }); this.readTable(m.q); if (m.l !== this.left && m.l <= 10 && m.l > 0) this.sfx('tick'); this.left = m.l;
    const target = m.t + (this.isHost ? 0 : 3), d = target - this.t; if (Math.abs(d) > 40 || this.snaps.length === 1) this.t = target; else this.drift = d;
  }
  blend() {
    const S = this.snaps; if (!S.length) return; const rt = this.t - (this.isHost ? 3 : 7); let a = S[0], b = S[S.length - 1]; for (let i = S.length - 1; i > 0; i--) if (S[i - 1].t <= rt) { a = S[i - 1]; b = S[i]; break; }
    const k = b.t === a.t ? 1 : clamp((rt - a.t) / (b.t - a.t), 0, 1.35), mix = (p, q) => (Math.abs(q - p) > 9 ? q : p + (q - p) * k);
    this.others = [...b.p].map(([pid, q]) => { const p = a.p.get(pid) || q, t = this.tab.get(pid); return { ...q, x: mix(p.x, q.x), y: mix(p.y, q.y), z: mix(p.z, q.z), a: q.a + clampA(p.a - q.a) * (1 - k), spinA: mix(p.spinA, q.spinA), char: this.info(pid).char, ghost: !!t?.ghost }; });
    this.shots = [...b.s].filter(([id]) => !this.gone.has(id)).map(([id, q]) => { const p = a.s.get(id) || q; return { id, kind: q[1], x: mix(p[2], q[2]), y: mix(p[3], q[3]), z: mix(p[4], q[4]), dx: q[2] - p[2], dz: q[4] - p[4], by: q[5], age: this.t - q[6], dead: false }; });
  }

  step(inp, menu) {
    this.time++; if (!this.active) return; const d = this.drift; this.drift = d * 0.9; const was = this.t; this.t += Math.abs(d) < 0.6 ? 1 : 1 + clamp(d * 0.06, -0.4, 0.4); if (this.isHost) this.t = Math.round(this.t); this.blend();
    const c = this.t < 0 ? Math.ceil(-this.t / 60) : 0; if (c !== this.count) { if (c > 0 && c <= 3) this.sfx('count'); if (c === 0 && this.count < 9) { this.sfx('go'); this.go = 70; if (this.early > -26 && this.early < 0) { this.me.boost = 55; this.sfx('boost'); this.local('boost'); this.toast('Rocket start!'); } } this.count = c; } if (was < 0 && inp.a && !this.me.prevA) this.early = this.t;
    if (this.go > 0) this.go--; for (const b of this.boxes) { if (b.lock > 0) b.lock--; if (b.grow < 1) b.grow = Math.min(1, b.grow + 0.06); }
    inp.idle = menu || this.over; const me = this.me; me.ghost = !!this.tab.get(this.pid)?.ghost || me.ghost; me.step(inp, this.env); this.lock = me.item && me.roll === 0 && !me.ghost && this.t > 0 && !this.over ? me.aim(me.item.kind, inp.down, this.env)?.pid ?? null : null;
    this.seq++; if (this.evq.length) { this.io.send({ k: 'Ke', run: this.run, e: this.evq }); this.evq = []; } if (this.seq % 2 === 0) this.io.sendFast({ k: 'Kp', run: this.run, q: this.seq, s: packKart(me) });
    if (this.fog > 0) this.fog--; if (this.flash > 0) this.flash--; if (this.shake > 0.05) this.shake *= 0.9; else this.shake = 0;
    // Something chasing me?
    this.warn = 0; if (!me.ghost) for (const s of this.shots) { if (s.by === this.pid || s.kind === K.TRAP || s.kind === K.BOMB) continue; const dx = s.x - me.x, dz = s.z - me.z, e = Math.hypot(dx, dz), f = dx * Math.sin(me.a) + dz * Math.cos(me.a); if (e < 22 && f < 0 && s.dx * -dx + s.dz * -dz > 0) { this.warn = s.kind + 1; this.warnX = dx * -Math.cos(me.a) + dz * Math.sin(me.a); } } if (this.warn && this.time % 14 === 0) this.sfx('tick');
    const want = this.over ? null : me.star > 60 ? 'band' : this.A.song; if (want !== this.mus) { this.mus = want; this.io.music(want); }
    this.trails(); for (const p of this.parts) { p.life--; p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vy += p.g; if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; p.vz *= p.drag; } } this.parts = this.parts.filter((p) => p.life > 0); for (const t of this.toasts) t.life--; this.toasts = this.toasts.filter((t) => t.life > 0);
    for (const f of this.fly) { f.age++; f.x += Math.sin(f.age * 0.07 + f.s) * 0.03; f.y += 0.075; } this.fly = this.fly.filter((f) => f.age < 160);
  }

  // ------------------------------------------------------------ effects
  // kinds: 0 smoke, 1 spark, 2 flame, 3 star, 4 chip
  part(o) { if (this.parts.length < 420) this.parts.push({ vx: 0, vy: 0, vz: 0, g: 0, r: 0.5, c: '#ffffff', k: 0, ...o, max: o.life }); }
  burst(k, x, y, z, n, sp, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random() * 1.6 - 0.5, s = sp * (0.4 + Math.random() * 0.8); this.part({ k, x, y, z, vx: Math.cos(a) * s, vy: u * s, vz: Math.sin(a) * s, life: 22 + Math.random() * 18, drag: 0.93, ...o }); } }
  trails() {
    for (const k of [this.me, ...this.others]) {
      const fx = Math.sin(k.a), fz = Math.cos(k.a), rx = -fz, rz = fx, back = (o) => ({ x: k.x - fx * 1.35 + rx * o, y: k.y + 0.25, z: k.z - fz * 1.35 + rz * o }); const lv = k === this.me ? k.level() : k.lv;
      if (k.boost > 0) for (const o of [-0.4, 0.4]) this.part({ k: 2, ...back(o), y: k.y + 0.75, vx: -fx * 0.12 + rnd(0.02), vy: rnd(0.02), vz: -fz * 0.12 + rnd(0.02), life: 14, r: 0.75 });
      if (k.drift && k.ground) { for (const o of [-0.95, 0.95]) this.part({ k: 1, ...back(o), vx: rnd(0.07), vy: 0.05 + Math.random() * 0.08, vz: rnd(0.07), g: -0.006, life: 13, r: lv ? 0.42 : 0.26, c: lv === 2 ? '#ff8a1f' : lv === 1 ? '#5fc8ff' : '#e8dccb' }); }
      else if (this.time % 7 === 0 && Math.abs(k.sp) > 5 && k.ground) this.part({ k: 0, ...back(rnd(0.7)), vy: 0.03, life: 22, r: 0.5, c: this.A.theme === 'fields' ? '#e8d8a8' : '#d8cfd8', al: 0.5 });
      if (k.star > 0 && this.time % 3 === 0) this.part({ k: 3, x: k.x + rnd(1.3), y: k.y + Math.random() * 2.4, z: k.z + rnd(1.3), vy: 0.03, life: 24, r: 0.6, c: '#ffe07a' });
      if (k.ghost && this.time % 4 === 0) this.part({ k: 0, x: k.x + rnd(0.7), y: k.y + 0.6 + Math.random(), z: k.z + rnd(0.7), vy: 0.05, life: 34, r: 0.9, c: '#ffffff', al: 0.5 });
    }
    if (this.time % 4 === 0) for (const s of this.shots) if (s.kind === K.RING || s.kind === K.MOTH) this.part({ k: 0, x: s.x, y: s.y, z: s.z, vy: 0.02, life: 18, r: s.kind === K.RING ? 0.55 : 0.32, al: 0.5 }); else if (s.kind === K.BOMB) this.part({ k: 2, x: s.x, y: s.y + 0.9, z: s.z, vy: 0.06, life: 12, r: 0.4 });
  }
  local(n, x, y, z) {
    const m = this.me; if (n === 'boost') { this.shake = Math.max(this.shake, 0.35); this.io.buzz(20); } else if (n === 'land') this.burst(0, m.x, m.y + 0.2, m.z, 8, 0.13, { life: 18, r: 0.7 }); else if (n === 'bonk') { this.shake = Math.max(this.shake, 0.5); this.burst(3, m.x + Math.sin(m.a) * 1.3, m.y + 1, m.z + Math.cos(m.a) * 1.3, 5, 0.16, { life: 14, r: 0.6, c: '#ffffff' }); } else if (n === 'box') this.boxBurst(x, y, z); else if (n === 'burn') { this.burst(2, m.x, 0, m.z, 26, 0.28, { r: 1.3 }); this.shake = 0.8; }
  }
  boxBurst(x, y, z) { for (let i = 0; i < 12; i++) this.part({ k: 4, x: x + rnd(0.5), y: y + rnd(0.5), z: z + rnd(0.5), vx: rnd(0.17), vy: 0.08 + Math.random() * 0.18, vz: rnd(0.17), g: -0.012, life: 34, r: 0.42, c: i % 3 ? '#ffc93d' : '#d92d24' }); this.burst(3, x, y, z, 6, 0.16, { c: '#fff3b8', r: 0.5 }); }
  toast(txt, char) { this.toasts.push({ txt, char, life: 130 }); if (this.toasts.length > 3) this.toasts.shift(); }
  who(pid) { return pid === this.pid ? this.me : this.others.find((o) => o.pid === pid); }

  fx(f) {
    const [k, a, b, c, d] = f, me = this.pid, N = (p) => (p === me ? 'You' : this.info(p).name), o = this.who(a);
    switch (k) {
      case 'b': { const x = this.boxes[a]; if (x) { x.on = false; if (b !== me) { this.boxBurst(x.x, x.y + 1.4, x.z); this.sfxAt('break', x.x, x.z); } } break; }
      case 'i': if (a === me) { this.me.item = { kind: b, n: c }; this.me.roll = 58; } break;
      case 'u': if (a !== me && o) this.sfxAt(b === K.TRAP ? 'bump' : b === K.BOMB ? 'jump' : b === K.TORCH ? 'boost' : 'ring', o.x, o.z); break;
      case 'cloud': if (a !== me) { this.fog = 330; this.sfx('cloud'); this.toast(`${N(a)} let out a smoke screen!`, this.info(a).char); } break;
      case 'band': if (a !== me && o) { this.sfxAt('power', o.x, o.z); this.toast(`${N(a)} put on a Gold Band. Run!`, this.info(a).char); } break;
      case 'h': {
        if (o) { const h = o.y + 3.1; this.burst(4, o.x, h, o.z, 14, 0.2, { c: CHARS[this.info(a).char].color, g: -0.01, r: 0.4 }); this.burst(3, o.x, h - 1, o.z, 8, 0.2, { c: '#ffffff', r: 0.7 }); }
        if (a === me) { if (c !== 'ember') this.me.knock(c); this.shake = 1.2; this.flash = 10; this.sfx('pop'); this.sfx('spinout'); this.io.buzz([40, 40, 90]); this.toast(b >= 0 ? `${N(b)} popped your balloon!` : c === 'ember' ? 'You fell in the embers!' : 'Oops, hit by your own power-up!', b >= 0 ? this.info(b).char : null); } else { if (o) this.sfxAt('pop', o.x, o.z); if (b === me) { this.sfx('gotitem'); this.io.buzz(30); this.toast(`You popped ${N(a)}!`, this.info(a).char); this.pops.push(this.time); } }
        if (b === me || a === me || d === 0) break; break;
      }
      case 'st': if (a === me) this.toast(`Balloon stolen from ${N(b)}!`, this.info(b).char); break;
      case 'o': if (o) { this.burst(0, o.x, o.y + 1, o.z, 26, 0.24, { r: 1.5, life: 44 }); this.sfxAt('puff', o.x, o.z); } if (a === me) { this.me.ghost = true; this.me.item = null; this.me.star = 0; this.sfx('lose'); this.toast('Out of balloons! Haunt them as smoke.'); } else this.toast(`${N(a)} is out!`, this.info(a).char); break;
      case 'p': this.burst(0, a, b, c, 7, 0.12, { r: 0.7, life: 20 }); this.sfxAt('puff', a, c); break;
      case 'boom': { this.burst(2, a, b, c, 40, 0.42, { r: 1.9, life: 32 }); this.burst(0, a, b + 0.6, c, 26, 0.34, { r: 2, life: 50, c: '#6d6260' }); this.sfxAt('bosshit', a, c); const m = this.me, e = Math.hypot(m.x - a, m.z - c); if (e < 26) this.shake = Math.max(this.shake, 1.4 - e / 26); if (d !== me && !m.ghost && m.star <= 0 && m.inv <= 0 && e < BLAST && Math.abs(m.y - b) < 4) this.env.emit('hit', d, K.BOMB, -1); break; }
      case 'end': this.over = true; this.io.music(null); this.mus = null; this.sfx('go'); this.go = 100; break;
    }
  }
}
export { KITEMS };
