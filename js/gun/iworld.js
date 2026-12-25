// Infected, run on the host phone. Everybody hides and blocks the doors, then somebody turns. One claw hit and you are a zombie too.
import { GunMatch, LEAD } from './gworld.js';
import { SPAWNS } from './gmap.js';
import { GUNS, G, CLAW, ladder } from './guns.js';
import { InfBot } from './ibot.js';
import { nav } from './gbot.js';
import { Things, fresh, packThing, KIT, START } from './things.js';

export const PREI = { rounds: 5, hide: 25, len: 120, skill: 1, out: 0 }, MODEI = { rounds: [1, 3, 5, 7], hide: [15, 25, 40], len: [90, 120, 180], skill: [0, 1, 2], out: [0, 1] };
export const PICK = ['shotgun', 'smg', 'ak', 'm4', 'lmg', 'sniper'].map((k) => G[k]), REST = 330, BACKZ = (n) => 540 + 90 * Math.max(0, 5 - n), TURN1 = 130, TURN2 = 75, CLAWS = { reach: 1.75, wait: 26 }, PTS = { live: 3, got: 1, kill: 1, last: 2 };
export const tidyI = (o = {}) => { const r = {}; for (const k of Object.keys(PREI)) r[k] = MODEI[k].includes(o[k]) ? o[k] : PREI[k]; return r; };
// How strong a zombie is. The first one has everybody else against it
// How much a zombie takes, with n other people in the game: the first one, and the ones after
export const FIRST = (n) => 150 + 100 * n, LATER = (n) => 80 + 16 * n, REEL = 26; // REEL: how long a hit keeps a zombie from sprinting
// Bullets shove a zombie back. x, z: which way
export function knock(p, x, z, n, far = 0) { const l = Math.hypot(x, z) || 1, k = Math.min(9, n * 0.1) * (far > 16 ? 0.6 : 1); p.vx += (x / l) * k; p.vz += (z / l) * k; const v = Math.hypot(p.vx, p.vz); if (v > 9) { p.vx *= 9 / v; p.vz *= 9 / v; } if (n >= 60 && p.ground) { p.vy = 2.3; p.ground = false; p.air = 0.01; } }
const r2 = (n) => Math.round(n * 100) / 100, OPEN = SPAWNS.map((s, i) => i).filter((i) => ![11, 12, 13, 14, 15, 16].includes(i));

export class InfMatch extends GunMatch {
  setup(o) { this.o = tidyI(o); this.L = ladder(12); this.rd = 1; this.ph = 'hide'; this.pe = this.o.hide * 60; this.left = this.pe; this.th = fresh(); this.one = -1; this.lastMan = -1; this.sent = 0; }
  get T() { return (this.th_ ||= new Things(this.th)); }
  get W() { return this.T.W; }
  wake(h) { super.wake(h); this.th_ = null; this.tl = null; }
  get kept() { return ['lvl', 'kills', 'deaths', 'downs', 'life', 'pts', 'bites', 'lives', 'gun', 'firsts']; }
  mind(pid) { return new InfBot(pid, this.o.skill); }
  // lvl 0 is a human, lvl 1 a zombie. Whoever comes in during the hunt comes in as a zombie
  join(q, late, was) { if (!was) Object.assign(q, { pts: 0, bites: 0, lives: 0, gun: PICK[Math.floor(Math.random() * PICK.length)], firsts: 0 }); q.lvl = late && this.ph === 'hunt' ? 1 : 0; q.hold = -1; q.max = this.full(q); if (late && q.lvl) q.late = true; }
  full(q) { const n = this.many(); return q.lvl ? Math.round((q.pid === this.one ? FIRST(n) : LATER(n)) * (q.brain && !this.o.skill ? 0.7 : 1)) : 100; }
  many() { return Math.max(1, this.ks.size - 1); }
  pals(a, b) { return a.lvl === b.lvl; }
  gunOf(q) { return q.lvl ? CLAW : q.gun; }
  table() { return [...this.ks.values()].map((q) => [q.pid, q.lvl, q.pts, Math.ceil(q.hp), q.alive ? 1 : 0, q.life, q.max, q.hold]); }
  men() { return [...this.ks.values()].filter((q) => !q.lvl); }
  more() { return { inf: 1, rd: this.rd, ph: this.ph, pe: this.pe, one: this.one, h: this.th.map(packThing) }; }
  extra() { const h = [], s = ++this.sent % 20; for (const t of this.th) if (t.mv > this.t || t.id % 20 === s) h.push(packThing(t)); return { ph: this.ph, pe: this.pe, rd: this.rd, h }; }
  // Zombies come in out in the open, away from the humans. Humans start anywhere
  spot(q) {
    const O = [...this.ks.values()].filter((o) => o !== q && o.alive), L = q.lvl ? OPEN : SPAWNS.map((s, i) => i); let best = L[0], bs = -1e9; for (const i of L) { const s = SPAWNS[i]; let d = q.lvl ? 24 : 30, seen = 0; for (const o of O) { if (q.lvl && o.lvl) continue; const l = Math.hypot(o.ps.x - s[0], o.ps.z - s[2]) + Math.abs(o.ps.y - s[1]); d = Math.min(d, l); if (q.lvl && l < 40 && this.W.sees(o.ps.x, o.ps.y + 1.6, o.ps.z, s[0], s[1] + 1.3, s[2])) seen++; }
      const at = { x: s[0], y: s[1], z: s[2], low: 0 }; if (this.th.some((t) => t.hp > 0 && this.T.onto(t, t.x, t.y, t.z, t.yaw, at, 0.4))) d -= 60; const v = d - seen * 12 - (this.used.includes(i) ? 14 : 0) + Math.random() * 7; if (v > bs) { bs = v; best = i; } }
    this.used.push(best); if (this.used.length > 6) this.used.shift(); return SPAWNS[best];
  }

  // ------------------------------------------------------------ rounds
  clock() {
    this.T; for (const t of this.th) if (t.hp > 0 && t.by < 0 && t.up > 0 && this.T.step(t, this.bodies())) t.mv = this.t + 20; for (const q of this.ks.values()) if (q.hold >= 0 && (!q.alive || q.lvl || this.T.get(q.hold)?.by !== q.pid)) this.letGo(q);
    if (this.over) return; if (this.t < 0) { this.left = this.pe; return; } this.left = Math.max(0, this.pe - this.t);
    if (this.ph === 'hide') { if (this.t >= this.pe) this.turn(); }
    else if (this.ph === 'hunt') { const all = [...this.ks.values()], men = this.men(); if (!men.length) this.finishRound(false); else if (this.t >= this.pe) this.finishRound(true); else if (men.length === all.length) this.turn(); else if (men.length === 1 && this.lastMan < 0 && all.length > 2) { this.lastMan = men[0].pid; men[0].pts += PTS.last; this.fxq.push(['last', men[0].pid]); } }
    else if (this.t >= this.pe) { if (this.rd >= this.o.rounds) { this.over = 1; this.fxq.push(['end', this.rank()[0].pid]); } else this.next(); }
  }
  // Somebody turns: whoever has not been first yet, by chance
  turn() {
    const l = this.men().filter((q) => q.alive && !q.loading), all = l.length ? l : this.men(); if (!all.length) return; const lo = Math.min(...all.map((q) => q.firsts)), c = all.filter((q) => q.firsts === lo), q = c[Math.floor(Math.random() * c.length)], again = this.ph === 'hunt'; q.firsts++; this.one = q.pid; this.letGo(q); q.lvl = 1; q.max = q.hp = this.full(q); q.by = -1; q.hurtT = -999;
    if (this.o.out && !again) { const sp = this.spot(q); this.place(q, sp); if (q.brain) { q.brain.reset(...sp); q.raw = this.botRaw(q); } this.fxq.push(['r', q.pid, ...sp.map(r2), q.life]); } q.safe = this.t + TURN1; q.stabT = this.t + TURN1 - CLAWS.wait; if (!again) { this.ph = 'hunt'; this.pe = this.t + this.o.len * 60; this.left = this.pe - this.t; this.lastMan = -1; } this.fxq.push(['inf', q.pid, -1, q.max]);
  }
  finishRound(won) { const men = this.men(); this.ph = 'end'; this.pe = this.t + REST; for (const q of men) { q.pts += PTS.live; q.lives++; } this.fxq.push(['over', won ? 1 : 0, this.rd, men.map((q) => q.pid)]); }
  next() {
    this.rd++; this.ph = 'hide'; this.pe = this.t + this.o.hide * 60; this.left = this.pe - this.t; this.one = this.lastMan = -1; this.th = fresh(); this.th_ = null; this.tl = null; this.used = []; for (const q of this.ks.values()) { q.lvl = 0; q.hold = -1; q.alive = false; } this.fxq.push(['round', this.rd, this.pe, this.th.map(packThing)]);
    for (const q of this.ks.values()) { const sp = this.spot(q); this.place(q, sp); if (q.loading) q.safe = 1e9; if (q.brain) { q.brain.reset(...sp); q.raw = this.botRaw(q); } this.fxq.push(['r', q.pid, ...sp.map(r2), q.life]); }
  }
  bodies() { const l = []; for (const q of this.ks.values()) if (q.alive) l.push(q.ps); return l; }

  // ------------------------------------------------------------ hurting, killing, turning
  hurt(v, w, n, gun, how, dx = 0, dz = 0, up = 0) {
    if (this.ph !== 'hunt' || !w || w === v || w.lvl === v.lvl || !v.lvl) return false; if (!super.hurt(v, w, n, gun, how, dx, dz, up)) return false; if (v.alive && v.brain) knock(v.brain.p, dx, dz, n, Math.hypot(dx, dz)); return true;
  }
  kill(v, w, gun, how, dx, dz, up) {
    if (v.lvl && w && w !== v) { w.kills++; w.pts += PTS.kill; } this.letGo(v); v.alive = false; v.hp = 0; v.deaths++; v.diedT = this.t; v.backT = this.t + (v.lvl ? BACKZ(this.many()) : 180); if (this.ph === 'hunt') v.lvl = 1; v.max = this.full(v); this.fxq.push(['k', v.pid, w ? w.pid : -1, gun, how, v.lvl, w ? w.lvl : 0, r2(dx), r2(dz), r2(up), 0]);
  }
  infect(v, q) { this.letGo(v); v.lvl = 1; v.downs++; v.max = v.hp = this.full(v); v.by = -1; v.hurtT = -999; v.safe = this.t + TURN2; v.stabT = this.t + TURN2 - CLAWS.wait; q.bites++; q.pts += PTS.got; q.hp = Math.min(q.max, q.hp + 100); if (v.brain) v.brain.turned(); this.fxq.push(['inf', v.pid, q.pid, v.max]); }
  // Nothing solid between a claw and what it goes for, not even a rack
  clear(a, b) { const W = this.W; for (const h of [1.15, 0.6]) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 0.01; if (W.ray(a.x, a.y + h, a.z, dx / d, dy / d, dz / d, d) >= d - 0.02) return true; } return false; }
  claw(q, v) {
    if (this.ph !== 'hunt' || !q.lvl || !q.alive || v.lvl || !v.alive || this.t < v.safe || this.t - (q.stabT || -99) < CLAWS.wait) return; const more = q.brain ? 0.1 : 0.95; if (![[v.ps.x, v.ps.y, v.ps.z], ...v.hist.slice(-5)].some((h) => Math.hypot(h[0] - q.ps.x, h[2] - q.ps.z) < CLAWS.reach + more && Math.abs(h[1] - q.ps.y) < 1.75) || !this.clear(q.ps, v.ps)) return; q.stabT = this.t; this.infect(v, q);
  }
  // Claws on a thing: it slides away and wears down
  bash(q, t) {
    if (this.ph !== 'hunt' || !q.lvl || !q.alive || !t || t.hp <= 0 || this.t - (q.stabT || -99) < CLAWS.wait || this.T.gap(t, q.ps) > 1.3 + (q.brain ? 0 : 0.9) || Math.abs(t.y - q.ps.y) > 2.6) return; q.stabT = this.t; const a = Math.atan2(-(t.x - q.ps.x), -(t.z - q.ps.z)), d = Math.atan2(Math.sin(q.ps.yaw - a), Math.cos(q.ps.yaw - a)), y = Math.abs(d) < 1.2 ? a + d * 0.6 : a, v = 2.05 / Math.pow(this.T.weight(t, -Math.sin(y), -Math.cos(y)), 0.75); if (t.by >= 0) { const h = this.ks.get(t.by); if (h) this.letGo(h); t.by = -1; } t.hp--; t.vx = -Math.sin(y) * v; t.vz = -Math.cos(y) * v; t.up = 90; t.mv = this.t + 30; this.T.wake(t); if (t.hp <= 0) this.T.sync(t); this.tl = null; this.fxq.push(['bh', t.id, t.hp, q.pid]);
  }
  fell(q) { if (!q.alive || this.over || this.t < 0) return; if (this.ph !== 'hunt') { const sp = this.spot(q); this.letGo(q); this.place(q, sp); if (q.brain) { q.brain.reset(...sp); q.raw = this.botRaw(q); } this.fxq.push(['r', q.pid, ...sp.map(r2), q.life]); return; } this.kill(q, null, -1, 'sea', 0, 0, 0); }
  stab(q, v) { if (!q.lvl) super.stab(q, v); }

  // ------------------------------------------------------------ carrying
  grab(q, t) { if (!t || q.lvl || !q.alive || t.hp <= 0 || (t.by >= 0 && t.by !== q.pid) || this.ph === 'end' || this.T.gap(t, q.ps) > 2.2 || Math.abs(t.y - q.ps.y) > 2.4) return false; if (q.hold >= 0 && q.hold !== t.id) this.letGo(q); t.by = q.pid; t.vx = t.vz = t.vy = 0; t.mv = this.t + 20; q.hold = t.id; this.T.wake(t); this.tl = null; return true; }
  letGo(q) { if (q.hold < 0) return; const t = this.T.get(q.hold); q.hold = -1; if (q.brain) q.brain.hold = null; if (t && t.by === q.pid) { t.by = -1; t.mv = this.t + 30; this.T.wake(t); this.tl = null; } }
  carried(q, h) {
    const t = this.T.get(h[0]); if (!t || t.by !== q.pid || h.length < 5 || h.some((v) => !Number.isFinite(v))) return; const x = h[1] / 100, y = h[2] / 100, z = h[3] / 100, yaw = h[4] / 500, was = { x: t.x, y: t.y, z: t.z, yaw: t.yaw }; if (Math.hypot(x - q.ps.x, z - q.ps.z) > 2.6 || Math.abs(y - q.ps.y) > 2.2) return; const s = this.T.seat(t, x, y, z, yaw, 0.12, 0.05); if (s.hit) return;
    t.x = x; t.y = y; t.z = z; t.yaw = yaw; if (Math.abs(was.x - x) + Math.abs(was.y - y) + Math.abs(was.z - z) + Math.abs(was.yaw - yaw) > 0.004) { t.mv = this.t + 20; if (this.t - (t.wk || -99) > 15) { t.wk = this.t; this.T.wake(t); } } this.T.sync(t);
  }
  client(s, m) { super.client(s, m); const q = this.ks.get(s.pid); if (q && !q.brain && m.k === 'Wp' && m.run === this.run && Array.isArray(m.h) && q.hold === m.h[0] && q.alive && !q.lvl) this.carried(q, m.h); }
  event(q, e) {
    const [n, a] = e; if (n === 'claw') { const v = this.ks.get(a); if (v && v !== q) this.claw(q, v); } else if (n === 'bash') this.bash(q, this.T.get(a)); else if (n === 'grab') { if (!this.grab(q, this.T.get(a))) this.fxq.push(['no', q.pid, a]); } else if (n === 'drop') { if (q.hold === a) { if (e.length > 5) this.carried(q, e.slice(1)); this.letGo(q); } } else if (n === 'gun') { if (PICK.includes(a) && q.gun !== a) { q.wasGun = q.gun; q.wasT = this.t; q.gun = a; q.tok = 3; } } else super.event(q, e);
  }
  // Spots people can not simply walk through, because something stands there. What it costs: humans have to go round, zombies can break it
  toll(zom) {
    if (!this.tl || this.t - this.tl.t > 40) { const a = new Map(), b = new Map(), N = nav(); for (const t of this.th) { if (t.hp <= 0) continue; const K = KIT[t.k], cx = Math.round(t.x / 1.25), cz = Math.round(t.z / 1.25); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of N.at.get(cx + i + ',' + (cz + j)) || []) if (this.T.onto(t, t.x, t.y, t.z, t.yaw, { x: N.X[k], y: N.Y[k], z: N.Z[k], low: 0 }, 0.34)) { a.set(k, (a.get(k) || 0) + 16); b.set(k, (b.get(k) || 0) + 1.5 + t.hp * (K.h < 1.2 ? 0.7 : 1.1)); } } this.tl = { t: this.t, a, b }; }
    return zom ? this.tl.b : this.tl.a;
  }
  rank() { return [...this.ks.values()].sort((a, b) => b.pts - a.pts || b.lives - a.lives || b.bites - a.bites || b.kills - a.kills || a.pid - b.pid); }
  finish() {
    const H = this.host, R = this.rank(), w = !this.alone && R[0] && H.slots.get(R[0].pid); if (w) w.gwins = (w.gwins || 0) + 1;
    this.flush(); H.phase = 'wresults'; H.km = null; H.all({ k: 'Wend', inf: 1, run: this.run, alone: !!this.alone, o: this.o, res: R.map((q) => ({ pid: q.pid, name: H.slots.get(q.pid)?.name || q.name, char: q.char, bot: q.bot, pts: q.pts, lives: q.lives, bites: q.bites, kills: q.kills, wins: H.slots.get(q.pid)?.gwins || 0 })) });
  }
}
export { LEAD, GUNS, START };
