// One Balloon Battle match, run on the host phone: balloons, boxes, everything that flies, and who won.
import { ARENAS, WALL, SIZE } from './arenas.js';
import { K, rollItem } from './items.js';
import { Kart, packKart, unpackKart, clampA } from './kart.js';
import { KartBot } from './kbot.js';

export const BALLOONS = 4, MATCH = 180 * 60, LEAD = 220, BLAST = 6.4;

export class KartMatch {
  constructor(host, idx) {
    this.host = host; this.idx = idx; this.A = ARENAS[idx]; this.run = ++host.run; this.t = -LEAD; this.fxq = []; this.shots = []; this.nid = 1; this.outN = 0; this.over = 0; this.left = MATCH; this.ks = new Map(); this.past = new Map();
    this.boxes = this.A.boxes.map(([x, y, z]) => ({ x, y, z, on: true, wait: 0, lock: 0 }));
    let i = Math.floor(Math.random() * 6); for (const s of host.slots.values()) this.enter(s, i++, false);
  }
  enter(s, i, late) {
    const was = late && (this.ks.get(s.pid) || (s.uid && this.past.get(s.uid))); // back after a dropout
    const sp = this.A.spawns[i % this.A.spawns.length], q = { pid: s.pid, bal: late ? 2 : BALLOONS, pops: 0, ghost: false, item: null, hitT: -999, out: 0, name: s.name, char: s.char, bot: !!s.bot, q: -1 };
    if (was) { for (const k of ['bal', 'pops', 'ghost', 'hitT', 'out']) q[k] = was[k]; this.past.delete(s.uid); }
    q.ps = { pid: s.pid, x: sp[0], y: 0, z: sp[1], a: sp[2], sp: 0, star: 0, ram: 0, ghost: q.ghost }; this.ks.set(s.pid, q);
    if (s.bot) { q.brain = new KartBot(s.pid, s.char); q.brain.k.reset(...sp); q.raw = packKart(q.brain.k); } else { const k = new Kart(s.pid, s.char); k.reset(...sp); q.raw = packKart(k); s.link?.send({ k: 'Kgo', run: this.run, arena: this.idx, t: this.t, x: sp[0], z: sp[1], a: sp[2], late, st: this.table() }); }
    return q;
  }
  table() { return [...this.ks.values()].map((q) => [q.pid, q.bal, q.ghost ? 1 : 0, q.pops, q.item ? q.item.kind : -1]); }
  drop(pid, uid, quiet) { if (uid && this.ks.has(pid)) this.past.set(uid, this.ks.get(pid)); this.ks.delete(pid); if (!quiet) this.check(); }

  client(s, m) {
    const q = this.ks.get(s.pid); if (!q || m.run !== this.run) return;
    if (m.k === 'Kp') { const u = unpackKart(m.s); if (u && !(m.q < q.q)) { q.q = m.q; u.pid = s.pid; u.ghost = q.ghost; m.s[0] = s.pid; q.ps = u; q.raw = m.s; } } else if (m.k === 'Ke' && Array.isArray(m.e)) for (const e of m.e.slice(0, 20)) if (Array.isArray(e)) this.event(q, e);
  }
  event(q, e) {
    if (this.over) return; const [n, a, b, c] = e;
    if (n === 'box') { const o = this.boxes[a]; if (!o || !o.on) return; o.on = false; o.wait = 240; this.fxq.push(['b', a, q.pid]); if (!q.item) { const lead = Math.max(...[...this.ks.values()].map((k) => k.bal)); const kind = q.ghost ? (Math.random() < 0.6 ? K.RING : K.TRAP) : rollItem(q.bal < lead - 1); q.item = { kind, n: kind === K.TRIPLE ? 3 : 1 }; this.fxq.push(['i', q.pid, kind, q.item.n]); if (q.brain) { q.brain.k.item = { ...q.item }; q.brain.k.roll = 55; q.brain.wait = 0; } } }
    else if (n === 'use') { if (!q.item || q.item.kind !== a || e.length < 8 || e.slice(1).some((v) => !Number.isFinite(v))) return; if (--q.item.n <= 0) q.item = null; this.use(q, a, e[2], e[3], e[4], e[5], e[6], e[7]); }
    else if (n === 'hit') this.hit(q, a, b, c);
  }
  use(q, k, x, y, z, a, sp, back) {
    const f = back ? -1 : 1, fx = Math.sin(a) * f, fz = Math.cos(a) * f, add = (o) => { this.shots.push({ id: this.nid++, by: q.pid, born: this.t, age: 0, dead: false, vy: 0, ...o }); }, clear = (d) => { for (; d > 0; d -= 0.4) if (this.A.h(x + fx * d, z + fz * d) < y + 1.4) break; return d; };
    if (k === K.RING || k === K.TRIPLE) { const d = clear(2.4), v = Math.max(46, Math.abs(sp) + 24); add({ kind: K.RING, x: x + fx * d, y: y + 0.9, z: z + fz * d, vx: fx * v, vz: fz * v, life: 330, n: 6 }); }
    else if (k === K.MOTH) { const d = clear(2.4); add({ kind: K.MOTH, x: x + fx * d, y: y + 1.6, z: z + fz * d, a: a + (back ? Math.PI : 0), life: 600 }); }
    else if (k === K.TRAP) { const mine = this.shots.filter((s) => s.kind === K.TRAP && s.by === q.pid); if (mine.length >= 3) mine[0].dead = true; let d = 2.8; for (; d > 0; d -= 0.4) if (this.A.h(x - Math.sin(a) * d, z - Math.cos(a) * d) < y + 1) break; add({ kind: K.TRAP, x: x - Math.sin(a) * d, y, z: z - Math.cos(a) * d, vx: 0, vz: 0, life: 60 * 50 }); }
    else if (k === K.BOMB) { const d = clear(1.6), v = 13 + Math.max(0, sp) * 0.7; add({ kind: K.BOMB, x: x + fx * d, y: y + 1.8, z: z + fz * d, vx: fx * v, vz: fz * v, vy: 8.5, life: 130 }); }
    else this.fxq.push([k === K.CLOUD ? 'cloud' : k === K.BAND ? 'band' : 'torch', q.pid]);
    if (k === K.CLOUD) for (const o of this.ks.values()) if (o.brain && o !== q) o.brain.fog = 260;
    this.fxq.push(['u', q.pid, k]);
  }
  hit(v, by, how, id) {
    if (v.ghost || this.t < 0 || this.t - v.hitT < 95) return; if (id > 0) { const s = this.shots.find((o) => o.id === id && !o.dead); if (!s) return; s.dead = true; by = s.by; how = s.kind; }
    const w = this.ks.get(by); v.hitT = this.t; v.bal--; if (w && w !== v) { w.pops++; if (how === 'ram' && !w.ghost && w.bal < BALLOONS) { w.bal++; this.fxq.push(['st', by, v.pid]); } }
    this.fxq.push(['h', v.pid, w && w !== v ? by : -1, how, v.bal]); if (v.brain && how !== 'ember') v.brain.k.knock(how);
    if (v.bal <= 0) { v.ghost = true; v.item = null; v.out = ++this.outN; v.ps.ghost = true; if (v.brain) { v.brain.k.ghost = true; v.brain.k.item = null; v.brain.k.star = 0; } this.fxq.push(['o', v.pid]); if (![...this.ks.values()].some((k) => !k.ghost && !k.bot)) this.left = Math.min(this.left, 20 * 60); this.check(); }
  }
  check() { if (!this.over && [...this.ks.values()].filter((k) => !k.ghost).length <= 1) { this.over = 1; this.fxq.push(['end']); } }

  tick() {
    this.t++; const A = this.A, all = [...this.ks.values()];
    for (const b of this.boxes) if (!b.on && --b.wait <= 0) { b.on = true; b.lock = 0; }
    const states = all.map((q) => q.ps);
    for (const q of all) if (q.brain) { const k = q.brain.k, env = { A, go: this.t >= 0 && !this.over, others: states.filter((o) => o.pid !== q.pid), boxes: this.boxes, shots: this.shots, emit: (...e) => this.event(q, e), sfx() {}, fx() {} }; k.step(q.brain.input(env), env); q.raw = packKart(k); q.ps = unpackKart(q.raw); q.ps.ghost = q.ghost; }
    this.fly(all); if (this.t >= 0 && !this.over && --this.left <= 0) { this.over = 1; this.time = true; this.fxq.push(['end']); }
    this.flush(); if (this.t % 3 === 0) this.host.allFast({ k: 'Ks', run: this.run, t: this.t, p: all.map((q) => q.raw), s: this.shots.map((s) => [s.id, s.kind, r2(s.x), r2(s.y), r2(s.z), s.by, s.born]), b: this.boxes.reduce((n, b, i) => n | (b.on ? 1 << i : 0), 0), q: this.table(), l: Math.ceil(this.left / 60) });
    if (this.over && ++this.over > 60) this.finish();
  }
  flush() { if (this.fxq.length) { this.host.all({ k: 'Kf', run: this.run, f: this.fxq }); this.fxq = []; } }

  fly(all) {
    const A = this.A, dt = 1 / 60;
    for (const s of this.shots) {
      s.age++; if (--s.life <= 0) { if (s.kind === K.BOMB) this.boom(s); else if (s.kind !== K.TRAP) this.fxq.push(['p', r2(s.x), r2(s.y), r2(s.z)]); s.dead = true; continue; }
      if (s.kind === K.RING) {
        const nx = s.x + s.vx * dt, nz = s.z + s.vz * dt, wall = (x, z) => A.h(x, z) > s.y + 0.5 || x < 0.6 || z < 0.6 || x > SIZE - 0.6 || z > SIZE - 0.6; let bounce = false; if (wall(nx, s.z)) { s.vx = -s.vx; bounce = true; } else s.x = nx; if (wall(s.x, nz)) { s.vz = -s.vz; bounce = true; } else s.z = nz;
        if (bounce) { this.fxq.push(['p', r2(s.x), r2(s.y), r2(s.z)]); if (--s.n <= 0) s.dead = true; } const h = A.h(s.x, s.z) + 0.9; if (s.y > h) { s.vy -= 26 * dt; s.y = Math.max(h, s.y + s.vy * dt); } else { s.y = Math.max(h, 0.9); s.vy = 0; }
        for (const o of this.shots) if (o.kind === K.TRAP && !o.dead && !s.dead && Math.hypot(o.x - s.x, o.z - s.z) < 1.6 && Math.abs(o.y - s.y) < 2) { o.dead = s.dead = true; this.fxq.push(['p', r2(o.x), r2(o.y + 0.6), r2(o.z)]); }
      } else if (s.kind === K.MOTH) {
        let t = null, d = 1e9; for (const q of all) if (q.pid !== s.by && !q.ghost) { const e = Math.hypot(q.ps.x - s.x, q.ps.z - s.z) + (s.prey === q.pid ? -6 : 0); if (e < d) { d = e; t = q; } }
        if (t) { s.prey = t.pid; const w = clampA(Math.atan2(t.ps.x - s.x, t.ps.z - s.z) - s.a), m = (d < 14 ? 5.2 : 3.6) * dt; s.a += Math.max(-m, Math.min(m, w)); } const v = 25.5; s.x = Math.max(0.5, Math.min(SIZE - 0.5, s.x + Math.sin(s.a) * v * dt)); s.z = Math.max(0.5, Math.min(SIZE - 0.5, s.z + Math.cos(s.a) * v * dt)); const want = Math.max(A.h(s.x, s.z), A.h(s.x + Math.sin(s.a) * 2.5, s.z + Math.cos(s.a) * 2.5) - 0.2, 0) + (d < 7 && t ? Math.max(0.6, t.ps.y - A.h(s.x, s.z) + 0.6) : 1.6); s.y += (want - s.y) * 0.16;
      } else if (s.kind === K.BOMB) {
        const nx = s.x + s.vx * dt, nz = s.z + s.vz * dt; if (A.h(nx, s.z) > s.y + 0.4 || nx < 1 || nx > SIZE - 1) s.vx *= -0.4; else s.x = nx; if (A.h(s.x, nz) > s.y + 0.4 || nz < 1 || nz > SIZE - 1) s.vz *= -0.4; else s.z = nz; s.vy -= 24 * dt; s.y += s.vy * dt; const h = A.h(s.x, s.z) + 0.7; if (s.y < h) { s.y = h; s.vy = s.vy < -4 ? -s.vy * 0.35 : 0; s.vx *= 0.9; s.vz *= 0.9; s.landed = true; }
        if (s.age > 14 && all.some((q) => q.pid !== s.by && !q.ghost && Math.hypot(q.ps.x - s.x, q.ps.z - s.z) < 2.6 && Math.abs(q.ps.y - s.y) < 2.6)) { this.boom(s); s.dead = true; }
      }
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }
  boom(s) { this.fxq.push(['boom', r2(s.x), r2(s.y), r2(s.z), s.by]); for (const o of this.shots) if (o.kind === K.TRAP && Math.hypot(o.x - s.x, o.z - s.z) < BLAST) o.dead = true; for (const q of [...this.ks.values()]) if (q.brain && q.pid !== s.by && q.brain.k.star <= 0 && q.brain.k.inv <= 0 && Math.hypot(q.ps.x - s.x, q.ps.z - s.z) < BLAST && Math.abs(q.ps.y - s.y) < 4) this.hit(q, s.by, K.BOMB, -1); }

  finish() {
    const H = this.host, rank = [...this.ks.values()].sort((a, b) => a.ghost - b.ghost || b.bal - a.bal || (a.ghost ? b.out - a.out : 0) || b.pops - a.pops), w = rank[0] && H.slots.get(rank[0].pid); if (w) w.kwins = (w.kwins || 0) + 1;
    this.flush(); H.all({ k: 'Kend', run: this.run, time: !!this.time, res: rank.map((q) => ({ pid: q.pid, name: H.slots.get(q.pid)?.name || q.name, char: q.char, bot: q.bot, pops: q.pops, left: q.bal, wins: H.slots.get(q.pid)?.kwins || 0 })) }); H.phase = 'kresults'; H.km = null;
  }
}
const r2 = (n) => Math.round(n * 100) / 100;
export { WALL };
