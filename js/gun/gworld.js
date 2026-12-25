// One Gun Game, run on the host phone: who has which gun, who hit whom, claymores, rockets, coming back in, and who wins.
import { World, DT, eye, tall, dir, hitBody, turn, newBody, SEA } from './gmove.js';
import { SPAWNS } from './gmap.js';
import { GUNS, G, KNIFE, ladder, hurt, STAB, HEAL, BLAST, FLY, TRIP } from './guns.js';
import { GunBot } from './gbot.js';

export const LEAD = 240, BACK = 135, SAFE = 80, PRE = { guns: 12, mins: 10, skill: 1, back: 1 }, MODES = { guns: [6, 9, 12], mins: [5, 10, 15, 0], skill: [0, 1, 2], back: [0, 1] };
let WORLD = null; export const world = () => (WORLD ||= new World());
const r2 = (n) => Math.round(n * 100) / 100, r3 = (n) => Math.round(n * 1000) / 1000, num = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0);
export const F = { low: 1, ground: 2, sprint: 4, aim: 8, empty: 16, load: 32 };
// Where somebody is and what they are doing, as short as it gets
export const packMan = (pid, p, x) => [pid, Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.z * 100), Math.round(p.yaw * 1000), Math.round(p.pitch * 1000), Math.round(p.vx * 10), Math.round(p.vz * 10), (p.crouch ? F.low : 0) | (p.ground ? F.ground : 0) | (p.sprint ? F.sprint : 0) | (x.aim ? F.aim : 0) | (x.empty ? F.empty : 0) | (x.load ? F.load : 0), x.shots & 255, x.stabs & 15, x.life & 255, x.gun];
export function unpackMan(a) { if (!Array.isArray(a) || a.length < 13 || a.some((v) => !Number.isFinite(v))) return null; const f = a[8]; return { pid: a[0], x: num(a[1] / 100, -40, 40), y: num(a[2] / 100, -12, 20), z: num(a[3] / 100, -40, 30), yaw: turn(a[4] / 1000), pitch: num(a[5] / 1000, -1.55, 1.55), vx: num(a[6] / 10, -12, 12), vz: num(a[7] / 10, -12, 12), low: f & F.low ? 1 : 0, crouch: !!(f & F.low), ground: !!(f & F.ground), sprint: !!(f & F.sprint), aim: !!(f & F.aim), empty: !!(f & F.empty), load: !!(f & F.load), shots: a[9], stabs: a[10], life: a[11], gun: a[12] }; }
export function tidy(o = {}) { const r = {}; for (const k of Object.keys(PRE)) r[k] = MODES[k].includes(o[k]) ? o[k] : PRE[k]; return r; }

export class GunMatch {
  constructor(host, o) {
    this.host = host; this.run = ++host.run; this.t = -LEAD; this.over = 0; this.fxq = []; this.shots = []; this.mines = []; this.nid = 1; this.held = 0; this.ks = new Map(); this.past = new Map(); this.used = []; this.setup(o); for (const s of host.slots.values()) this.enter(s, 0, false);
  }
  // Infected (iworld.js) plays by other rules on the same map; these are the places where it does something else
  setup(o) { this.o = tidy(o); this.L = ladder(this.o.guns); this.left = this.o.mins * 3600; }
  get kept() { return ['lvl', 'kills', 'deaths', 'downs', 'life']; }
  mind(pid) { return new GunBot(pid, this.o.skill); }
  full() { return 100; }
  join() {}
  pals() { return false; }
  more() { return {}; }
  extra() { return {}; }
  clock() { if (this.t >= 0 && !this.over && this.left > 0 && --this.left === 0) { this.over = 1; this.time = true; this.fxq.push(['end', this.rank()[0].pid]); } }
  get W() { return world(); }
  wake(h) { this.host = h; for (const q of this.ks.values()) q.hist = []; }
  gunOf(q) { return this.L[Math.min(q.lvl, this.L.length - 1)]; }
  enter(s, i, late) {
    const was = late && (this.ks.get(s.pid) || (s.uid && this.past.get(s.uid))), q = { pid: s.pid, uid: s.uid || '', name: s.name, char: s.char, bot: !!s.bot, lvl: late && this.ks.size ? Math.min(...[...this.ks.values()].map((k) => k.lvl)) : 0, kills: 0, deaths: 0, downs: 0, ready: !!s.bot, hp: 100, hurtT: -999, by: -1, alive: true, backT: 0, safe: 0, life: 0, loud: -999, q: -1, tok: 4, hist: [] };
    if (was) { for (const k of this.kept) q[k] = was[k]; this.past.delete(s.uid); } this.join(q, late, was); this.ks.delete(s.pid); const sp = this.spot(q); this.ks.set(s.pid, q); this.place(q, sp);
    if (s.bot) { q.brain = this.mind(s.pid); q.brain.reset(...sp); q.raw = this.botRaw(q); } else { q.ready ||= late; s.link?.send({ k: 'Wgo', run: this.run, t: this.t, o: this.o, L: this.L, sp: sp.map(r2), life: q.life, late: late ? 1 : 0, st: this.table(), m: this.mines.map((m) => this.mineMsg(m)), l: Math.ceil(this.left / 60), ...this.more() }); }
    if (late) { if (!s.bot) { q.loading = this.t + 2400; q.safe = 1e9; } this.fxq.push(['r', q.pid, ...sp.map(r2), q.life]); } return q; // nobody can hurt you while your phone is still loading
  }
  place(q, sp) { q.life = (q.life + 1) & 255; q.ps = { ...newBody(...sp), pid: q.pid }; q.hist = []; q.raw = packMan(q.pid, q.ps, { life: q.life, gun: this.gunOf(q), shots: 0, stabs: 0 }); q.hp = q.max = this.full(q); q.alive = true; q.safe = Math.max(0, this.t) + SAFE; q.by = -1; q.hurtT = -999; }
  // A place to come back in: far from everybody else and out of their sight
  spot(q) {
    const O = [...this.ks.values()].filter((o) => o !== q && o.alive); let best = null, bs = -1e9; for (const [i, s] of SPAWNS.entries()) { let d = 34, seen = 0; for (const o of O) { d = Math.min(d, Math.hypot(o.ps.x - s[0], o.ps.z - s[2]) + Math.abs(o.ps.y - s[1])); if (this.W.sees(o.ps.x, eye(o.ps), o.ps.z, s[0], s[1] + 1.3, s[2])) seen++; } if (this.mines.some((m) => Math.hypot(m.x - s[0], m.z - s[2]) < 5)) d -= 20; const v = d - seen * 16 - (this.used.includes(i) ? 14 : 0) + Math.random() * 7; if (v > bs) { bs = v; best = i; } }
    this.used.push(best); if (this.used.length > 5) this.used.shift(); return SPAWNS[best];
  }
  table() { return [...this.ks.values()].map((q) => [q.pid, q.lvl, q.kills, Math.ceil(q.hp), q.alive ? 1 : 0, q.life]); }
  drop(pid, uid, quiet) { const q = this.ks.get(pid); if (!q) return; if (uid) this.past.set(uid, Object.fromEntries(this.kept.map((k) => [k, q[k]]))); this.ks.delete(pid); this.clearMines(pid); if (!quiet) this.check(); }
  check() { if (!this.over && this.ks.size < 2) { this.over = 1; this.alone = true; this.fxq.push(['end', -1]); } }

  // ------------------------------------------------------------ what phones tell us
  client(s, m) {
    const q = this.ks.get(s.pid); if (!q || q.brain || m.run !== this.run) return;
    if (m.k === 'Wp') { const u = unpackMan(m.s); if (!u || m.q < q.q || !q.alive || u.life !== q.life) return; q.q = m.q; u.pid = q.pid; m.s[0] = q.pid; if (u.shots !== q.ps.shots) { q.loud = this.t; if (this.t > 0 && !q.loading) q.safe = Math.min(q.safe, this.t); } q.ps = u; q.raw = m.s; }
    else if (m.k === 'We' && Array.isArray(m.e)) for (const e of m.e.slice(0, 40)) if (Array.isArray(e)) this.event(q, e);
  }
  event(q, e) {
    const [n, a, b, c, d] = e, v = this.ks.get(a); if (n === 'ready') { q.ready = true; if (q.loading) { q.loading = 0; q.safe = Math.max(0, this.t) + SAFE; } return; } if (n === 'where') { if (q.alive && this.t - (q.whereT || -99) > 40) { q.whereT = this.t; const p = q.ps; q.life = (q.life + 1) & 255; q.raw = packMan(q.pid, p, { life: q.life, gun: this.gunOf(q), shots: 0, stabs: 0 }); this.fxq.push(['r', q.pid, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), q.life]); } return; } if (n === 'mines') { for (const m of this.mines) this.fxq.push(['m', ...this.mineMsg(m)]); return; }
    if (this.over || this.t < 0) return;
    if (n === 'fell') { this.fell(q); return; } if (!q.alive && !(this.t - q.diedT < 14)) return;
    if (n === 'hit') { const g = GUNS[b]; if (!v || v === q || !v.alive || !g || g.rocket || g.mine || g.knife || !this.may(q, b) || q.tok < 1 || !this.saw(q, v)) return; q.tok--; const k = Math.max(1, Math.min(g.n || 1, d | 0)), l = Math.hypot(v.ps.x - q.ps.x, v.ps.y - q.ps.y, v.ps.z - q.ps.z); this.hurt(v, q, hurt(g, l, !!c) * k, b, c ? 'head' : 'gun', v.ps.x - q.ps.x, v.ps.z - q.ps.z); }
    else if (n === 'stab') { if (v && v !== q && this.t - (q.stabT || -99) > 30) this.stab(q, v); }
    else if (n === 'rk') { if (e.length < 7 || e.slice(1).some((x) => !Number.isFinite(x)) || !this.may(q, G.rocket) || q.tok < 1) return; q.tok--; this.rocket(q, ...e.slice(1, 7)); }
    else if (n === 'mine') { if (e.length < 5 || e.slice(1).some((x) => !Number.isFinite(x)) || !this.may(q, G.claymore) || q.tok < 1 || Math.hypot(a - q.ps.x, c - q.ps.z) > 3) return; q.tok--; this.lay(q, a, b, c, d); }
    else if (n === 'mshot') { const m = this.mines.find((x) => x.id === a); if (m && !m.trip && this.t - m.born > 12) { m.trip = this.t + 2; m.shot = 1; } }
  }
  // Is that the gun they have, or had a moment ago?
  may(q, g) { return this.gunOf(q) === g || (q.wasGun === g && this.t - q.wasT < 25); }
  // Could they see each other at any time in the last half second?
  saw(q, v) { const W = this.W, p = q.ps, P = [[v.ps.x, v.ps.y, v.ps.z, v.ps.low], ...v.hist], O = [[p.x, p.y, p.z, p.low], ...q.hist.slice(-3)]; for (const o of O) { const ey = o[1] + 1.63 - 0.57 * o[3]; for (const h of P) { const t = h[1] + 1.78 - 0.56 * h[3]; if (W.sees(o[0], ey, o[2], h[0], t - 0.15, h[2]) || W.sees(o[0], ey, o[2], h[0], h[1] + 0.8, h[2])) return true; } } const v2 = v.ps, a = Math.atan2(-(v2.x - p.x), -(v2.z - p.z)), rx = Math.cos(a) * 0.32, rz = -Math.sin(a) * 0.32; for (const k of [-1, 1]) if (W.sees(p.x, eye(p), p.z, v2.x + rx * k, v2.y + 1.1, v2.z + rz * k)) return true; return false; }

  // ------------------------------------------------------------ hurting and dying
  hurt(v, w, n, gun, how, dx = 0, dz = 0, up = 0) {
    if (!v.alive || this.over || this.t < 0 || (this.t < v.safe && w !== v)) return false; v.hp -= n; v.hurtT = this.t; if (w && w !== v) v.by = w.pid; const l = Math.hypot(dx, dz) || 1;
    this.fxq.push(['h', v.pid, w ? w.pid : -1, Math.round(n), Math.max(0, Math.ceil(v.hp)), how === 'head' ? 1 : 0, r2(w ? w.ps.x : v.ps.x), r2(w ? w.ps.z : v.ps.z)]); if (v.hp <= 0) this.kill(v, w, gun, how, dx / l, dz / l, up); return true;
  }
  kill(v, w, gun, how, dx, dz, up) {
    v.alive = false; v.hp = 0; v.deaths++; v.diedT = this.t; v.backT = this.t + BACK; let step = 0; if (w && w !== v) {
      w.kills++; const last = this.gunOf(w); if (how === 'stab' && gun !== last) { w.downs++; if (this.o.back && v.lvl > 0) { this.setLvl(v, v.lvl - 1); step = -1; } } else if (gun === last) { this.setLvl(w, w.lvl + 1); step = 1; }
    }
    this.fxq.push(['k', v.pid, w ? w.pid : -1, gun, how, v.lvl, w ? w.lvl : 0, r2(dx), r2(dz), r2(up), step]); if (w && w.lvl >= this.L.length) { this.over = 1; this.win = w.pid; this.fxq.push(['end', w.pid]); }
  }
  setLvl(q, n) { q.wasGun = this.gunOf(q); q.wasT = this.t; q.lvl = n; q.tok = 3; if (q.wasGun === G.claymore) this.clearMines(q.pid); }
  clearMines(pid) { for (const m of this.mines) if (m.by === pid && !m.trip) { m.dead = true; this.fxq.push(['mx', m.id]); } this.mines = this.mines.filter((m) => !m.dead); }
  fell(q) { if (!q.alive || this.over || this.t < 0) return; const by = q.by >= 0 && this.t - q.hurtT < 240 ? this.ks.get(q.by) : null; this.kill(q, null, -1, 'sea', 0, 0, 0); void by; }
  stab(q, v) {
    q.stabT = this.t; if (!q.alive || !v.alive || this.t < v.safe) return; const near = [[v.ps.x, v.ps.y, v.ps.z], ...v.hist].some((h) => Math.hypot(h[0] - q.ps.x, h[2] - q.ps.z) < STAB.reach + (q.brain ? 0.1 : 1) && Math.abs(h[1] - q.ps.y) < 1.7); if (!near || !this.W.sees(q.ps.x, q.ps.y + 1.1, q.ps.z, v.ps.x, v.ps.y + 1.0, v.ps.z)) return; this.hurt(v, q, STAB.dmg, this.gunOf(q) === KNIFE ? KNIFE : KNIFE, 'stab', v.ps.x - q.ps.x, v.ps.z - q.ps.z);
  }

  // ------------------------------------------------------------ rockets and claymores
  rocket(q, x, y, z, dx, dy, dz) { const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; if (Math.hypot(x - q.ps.x, z - q.ps.z) > 3) { x = q.ps.x; y = eye(q.ps); z = q.ps.z; } const s = { id: this.nid++, by: q.pid, x, y, z, dx, dy, dz, d: 0, end: this.W.ray(x, y, z, dx, dy, dz, 130, false) }; this.shots.push(s); q.loud = this.t; this.fxq.push(['rk', s.id, q.pid, r2(x), r2(y), r2(z), r3(dx), r3(dy), r3(dz), r2(s.end)]); }
  lay(q, x, y, z, yaw) { const g = this.W.floor(x, z, y + 0.3, 0.6); if (g < -50 || Math.abs(g - y) > 1.2) return; const mine = this.mines.filter((m) => m.by === q.pid && !m.trip); if (mine.length >= TRIP.keep) { mine[0].dead = true; this.fxq.push(['mx', mine[0].id]); this.mines = this.mines.filter((m) => !m.dead); } const m = { id: this.nid++, by: q.pid, x: r2(x), y: r2(g), z: r2(z), yaw: r3(turn(yaw)), born: this.t, trip: 0 }; this.mines.push(m); this.fxq.push(['m', ...this.mineMsg(m)]); }
  mineMsg(m) { return [m.id, m.by, m.x, m.y, m.z, m.yaw]; }
  boom(x, y, z, w, gun, m) {
    const R = m ? BLAST.claymore : BLAST.rocket; this.fxq.push(['bm', r2(x), r2(y), r2(z), w ? w.pid : -1, m ? 1 : 0, m ? m.id : 0]); if (w) w.loud = this.t; const W = this.W, hits = [];
    for (const v of this.ks.values()) if (v.alive) { const p = v.ps, h = tall(p), dx = p.x - x, dz = p.z - z, dy = p.y + h * 0.55 - y, d = Math.max(0, Math.hypot(dx, dy, dz) - 0.35); if (d > R) continue; if (![0.25, 0.9, h - 0.2].some((k) => W.sees(x, y + 0.05, z, p.x, p.y + k, p.z))) continue; let n = (m ? 185 : 175) * (1 - d / R) + 12; if (m) { const f = (dx * -Math.sin(m.yaw) + dz * -Math.cos(m.yaw)) / (Math.hypot(dx, dz) || 1); if (f < 0.1) n *= 0.3; if (v === w) n *= 0.4; } else if (v === w) n *= 0.45; hits.push([v, n, dx, dz]); }
    for (const [v, n, dx, dz] of hits) this.hurt(v, w, n, gun, 'blast', dx, dz, 1); for (const o of this.mines) if (o !== m && !o.trip && Math.hypot(o.x - x, o.y - y, o.z - z) < R * 0.7) o.trip = this.t + 7;
  }
  // ------------------------------------------------------------ computers shooting
  botRaw(q) { const b = q.brain; return packMan(q.pid, b.p, { aim: b.aiming, load: b.load > 0, shots: b.shots, stabs: b.stabs, life: q.life, gun: this.gunOf(q), empty: (GUNS[this.gunOf(q)].rocket || GUNS[this.gunOf(q)].mine) && b.load > 0 }); }
  botFire(q, g) {
    const p = q.brain.p, b = q.brain, oy = eye(p); q.loud = this.t; q.safe = Math.min(q.safe, this.t); if (g.rocket) { const d = dir(p.yaw, p.pitch); this.rocket(q, p.x + d[0] * 0.6, oy + d[1] * 0.6 - 0.06, p.z + d[2] * 0.6, ...d); return; } const sp = (((b.aiming ? g.cone[1] + 0.35 : g.cone[0] * 0.8) * Math.PI) / 180), got = new Map();
    for (let i = 0; i < (g.n || 1); i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp, d = dir(p.yaw + Math.cos(a) * r, p.pitch + Math.sin(a) * r), wall = this.W.ray(p.x, oy, p.z, ...d, 120, false); let best = null, v = null; for (const o of this.ks.values()) { if (o === q || !o.alive || this.pals(o, q)) continue; const h = hitBody(o.ps, p.x, oy, p.z, ...d, best ? best.t : wall); if (h && h.t < (best ? best.t : wall)) { best = h; v = o; } } if (v) { const e = got.get(v) || got.set(v, { n: 0, t: best.t, head: false }).get(v); e.n += hurt(g, best.t, best.head); e.head ||= best.head; } }
    for (const [v, e] of got) this.hurt(v, q, e.n, this.gunOf(q), e.head ? 'head' : 'gun', v.ps.x - p.x, v.ps.z - p.z);
  }

  tick() {
    const all = [...this.ks.values()], wait = this.t <= -LEAD && this.held < 2400 ? all.filter((q) => !q.ready && !q.brain).map((q) => q.pid) : []; if (wait.length) { if (this.held++ % 6 === 0) this.host.allFast({ k: 'Ws', run: this.run, t: this.t, p: all.map((q) => q.raw), q: this.table(), n: [], w: wait, l: Math.ceil(this.left / 60), ...this.extra() }); this.flush(); return; } this.t++;
    for (const q of all) {
      if (q.loading && this.t > q.loading) { q.loading = 0; q.safe = Math.min(q.safe, this.t); }
      if (q.brain) { if (q.alive) { q.brain.think(this, q); q.raw = this.botRaw(q); if (q.alive) q.ps = { ...unpackMan(q.raw), low: q.brain.p.low }; } }
      const g = GUNS[this.gunOf(q)]; q.tok = Math.min(8, q.tok + (g.rate / 3600) * 1.3); if (q.alive) { if (this.t % 3 === 0) { q.hist.push([q.ps.x, q.ps.y, q.ps.z, q.ps.low]); if (q.hist.length > 11) q.hist.shift(); } if (q.hp < q.max && this.t - q.hurtT > HEAL.wait * 60) q.hp = Math.min(q.max, q.hp + HEAL.rate / 60); }
      else if (this.t >= q.backT && !this.over) { const sp = this.spot(q); this.place(q, sp); if (q.brain) { q.brain.reset(...sp); q.raw = this.botRaw(q); } this.fxq.push(['r', q.pid, ...sp.map(r2), q.life]); }
    }
    for (const s of this.shots) { const d0 = s.d; s.d += FLY * DT; let at = s.d >= s.end ? Math.max(0, s.end - 0.12) : -1; for (const v of all) if (v.alive && v.pid !== s.by && this.t >= v.safe) { const h = hitBody(v.ps, s.x + s.dx * d0, s.y + s.dy * d0, s.z + s.dz * d0, s.dx, s.dy, s.dz, Math.min(s.d, s.end) - d0 + 0.01, 0.12); if (h) { at = d0 + h.t; break; } } if (at >= 0) { s.dead = true; if (!this.over) this.boom(s.x + s.dx * at, s.y + s.dy * at, s.z + s.dz * at, this.ks.get(s.by), G.rocket, null); this.fxq.push(['rx', s.id]); } } this.shots = this.shots.filter((s) => !s.dead);
    if (!this.over) for (const m of [...this.mines]) {
      if (m.dead) continue; if (m.trip) { if (this.t >= m.trip) { m.dead = true; this.boom(m.x, m.y + 0.18, m.z, this.ks.get(m.by), G.claymore, m); } continue; } if (this.t - m.born < TRIP.arm * 60) continue;
      for (const v of all) if (v.alive && v.pid !== m.by && this.t >= v.safe) { const dx = v.ps.x - m.x, dz = v.ps.z - m.z, d = Math.hypot(dx, dz), y = v.ps.y - m.y; if (d > TRIP.reach || y < -1.2 || y > 1.4 || (d > 0.4 && (dx * -Math.sin(m.yaw) + dz * -Math.cos(m.yaw)) / d < TRIP.cone) || !this.W.sees(m.x, m.y + 0.25, m.z, v.ps.x, v.ps.y + 0.7, v.ps.z)) continue; m.trip = this.t + Math.round(TRIP.fuse * 60); this.fxq.push(['mt', m.id]); break; }
    } this.mines = this.mines.filter((m) => !m.dead);
    this.clock();
    this.flush(); if (this.t % 3 === 0) this.host.allFast({ k: 'Ws', run: this.run, t: this.t, p: all.filter((q) => q.alive).map((q) => q.raw), q: this.table(), n: this.mines.map((m) => m.id), l: Math.ceil(this.left / 60), ...this.extra() }); if (this.over && ++this.over > 240) this.finish();
  }
  flush() { if (this.fxq.length) { this.host.all({ k: 'Wf', run: this.run, t: this.t, f: this.fxq }); this.fxq = []; } }
  rank() { return [...this.ks.values()].sort((a, b) => (b.pid === this.win) - (a.pid === this.win) || b.lvl - a.lvl || b.kills - a.kills || a.deaths - b.deaths); }
  finish() {
    const H = this.host, R = this.rank(), w = !this.alone && R[0] && H.slots.get(R[0].pid); if (w) w.gwins = (w.gwins || 0) + 1;
    this.flush(); H.phase = 'wresults'; H.km = null; H.all({ k: 'Wend', run: this.run, time: !!this.time, alone: !!this.alone, n: this.L.length, o: this.o, res: R.map((q) => ({ pid: q.pid, name: H.slots.get(q.pid)?.name || q.name, char: q.char, bot: q.bot, lvl: q.lvl, kills: q.kills, deaths: q.deaths, downs: q.downs, wins: H.slots.get(q.pid)?.gwins || 0 })) });
  }
}
