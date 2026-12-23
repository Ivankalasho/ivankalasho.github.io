// The host's authoritative sea: creatures, power-up shells, pearls, gates, the giant shark and the kraken.
import { clamp } from '../const.js';
import { SeaLevel, seaDef, SEA, E, P, noise } from './omap.js';

const HP = { [E.JELLY]: 1, [E.PUFF]: 2, [E.SHARK]: 4, [E.ANGLER]: 4, [E.EEL]: 2, [E.CRAB]: 2, [E.SWORD]: 2, [E.MINE]: 1, [E.CLAM]: 3, [E.DRONE]: 3, [E.SPIT]: 1, [E.PIRA]: 2, [E.TENT]: 6 };
const LIVE = 640, near = (l, x, y) => { let b = null, d = 1e9; for (const p of l) { const q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; b = p; } } return b && { p: b, d }; };
const hush = new Set([3, 4]);

export class SeaWorld {
  constructor(def, session, { cp = -1, gold = null, keep = null, elim = false } = {}) {
    this.def = def = seaDef(); this.S = session; this.L = new SeaLevel(def); this.t = keep ? keep.t : 0; this.nextId = 1; this.items = []; this.elim = elim; this.cp = typeof cp === 'number' ? cp : -1; this.gold = gold && gold.length === def.gold.length ? [...gold] : def.gold.map(() => 0); this.diffs = new Map(); this.kills = 0;
    // Pearls and open gates survive a restart from a checkpoint
    if (keep) { keep.L.pearls.forEach((v, i) => { if (v) { this.L.pearls[i] = 1; this.diffs.set('p' + i, 1); } }); keep.L.coins.forEach((v, i) => { if (v) { this.L.coins[i] = 1; this.diffs.set('c' + i, 1); } }); }
    const x0 = this.cp >= 0 ? def.cps[this.cp].x : 0; def.pearls.forEach((p, i) => { if (p.x < x0) { this.L.pearls[i] = 1; this.diffs.set('p' + i, 1); } });
    def.gates.forEach((g, i) => { if (elim || def.pearls.every((p, k) => p.g !== i || this.L.pearls[k])) this.open(i, true); }); if (elim) this.open(99, true);
    this.enemies = def.enemies.map((e) => this.mk(E[e.type], e.x, e.y)); this.mega = null; this.megaDone = elim || x0 > def.chase.x0; this.boss = null; if (!elim) { const n = session.nPlayers(), b = this.boss = this.mk(E.KRAKEN, def.boss.x, def.boss.y - 120); b.hp = b.max = 60 + 34 * n; b.awake = 0; b.act = 120; b.n = 0; this.enemies.push(b); }
  }
  mk(type, x, y, o) { return { id: this.nextId++, type, x, y, ox: x, oy: y, vx: 0, vy: 0, st: 0, t: Math.floor((x * 7) % 200), dir: -1, hp: HP[type] || 1, cd: 0, fz: 0, ...o }; }
  open(g, quiet) { if (this.L.open.has(g)) return; this.L.open.add(g); this.diffs.set('g' + g, 1); if (!quiet) this.S.fx(['ogate', g]); }
  spawnPoint(i) { const b = this.cp >= 0 ? this.def.cps[this.cp] : this.def.spawn; if (this.elim) return [b.x + i * 26 - 40, b.y]; return [b.x + i * 20 - 40, b.y + ((i % 3) - 1) * (this.cp > 0 ? 18 : 0)]; }

  step(players) {
    this.t++; const alive = players.filter((p) => p.state === 'play'); this.alive = alive;
    for (const e of this.enemies) { e.live = e.type === E.MEGA || e.type === E.TENT || (e.type === E.KRAKEN && e.awake) || players.some((p) => Math.abs(p.x - e.x) < LIVE); if (e.live) this.think(e); }
    this.enemies = this.enemies.filter((e) => !e.gone); this.chase(alive);
  }
  think(e) {
    const L = this.L, A = this.alive; e.t++;
    if (e.st === 4) { e.vy += e.type === E.MEGA || e.type === E.KRAKEN ? 0.03 : 0.06; e.x += e.vx; e.y += e.vy; if (e.t > 70 + (e.max ? 120 : 0)) e.gone = true; return; }
    if (e.fz > 0) { e.fz--; e.y += 0.25; const f = L.floorAt(e.x) - 12; if (e.y > f) e.y = f; e.oy = e.type === E.CRAB || e.type === E.EEL || e.type === E.CLAM ? e.oy : e.y; return; }
    if (e.cd > 0) e.cd--; const n = near(A, e.x, e.y), face = (d) => { if (d) e.dir = d > 0 ? 1 : -1; };
    switch (e.type) {
      case E.JELLY: e.y = e.oy + Math.sin(e.t / 38) * 34; e.x = e.ox + Math.sin(e.t / 90) * 16; break;
      case E.MINE: e.y = e.oy + Math.sin(e.t / 50) * 5; if (e.oy < SEA + 40 && L.sky(e.x)) e.y = L.surf(e.x, this.t) + 2; break;
      case E.PUFF: { if (n && n.d < 240) { e.vx += Math.sign(n.p.x - e.x) * 0.02; e.vy += Math.sign(n.p.y - e.y) * 0.02; face(n.p.x - e.x); } else { e.vx += (e.ox - e.x) * 0.0004; e.vy += (e.oy - e.y) * 0.0004; } const m = e.st === 1 ? 0.35 : 0.8; e.vx = clamp(e.vx, -m, m); e.vy = clamp(e.vy, -m, m); if (e.st === 0 && n && n.d < 78 && !e.cd) { e.st = 1; e.k = 130; this.S.fx(['osnd', 'puffup', Math.round(e.x)]); } else if (e.st === 1 && --e.k <= 0) { e.st = 0; e.cd = 70; } this.glide(e, 14); break; }
      case E.SHARK: case E.SWORD: case E.ANGLER: this.hunter(e, n, face); break;
      case E.EEL: { const c = e.t % 230; if (c === 109 && !(n && n.d < 260)) e.t--; const off = c < 110 ? 0 : c < 128 ? (c - 110) / 18 : c < 200 ? 1 : c < 220 ? (220 - c) / 20 : 0; e.y = e.oy + 20 - off * 48; e.st = off < 0.35 ? 1 : 0; if (n) face(n.p.x - e.x); break; }
      case E.CRAB: { e.vx ||= -0.55; e.x += e.vx; const y = L.floorAt(e.x) - 8; if (Math.abs(e.x - e.ox) > 80 || Math.abs(y - e.y) > 3.5) { e.vx = -e.vx; e.x += e.vx * 2; } e.y = L.floorAt(e.x) - 8; face(e.vx); break; }
      case E.CLAM: { const c = e.t % 220; e.st = c < 120 ? 1 : 0; if (n) face(n.p.x - e.x); if (e.st === 0 && (c === 145 || c === 160 || c === 175) && n && n.d < 420) this.spit(e.x, e.y - 8, n.p, 2.7, (c - 160) * 0.012); break; }
      case E.DRONE: { if (n && n.d < 380) { face(n.p.x - e.x); const tx = n.p.x - e.dir * 150, ty = n.p.y + Math.sin(e.t / 40) * 50; e.vx += clamp((tx - e.x) * 0.0006, -0.05, 0.05); e.vy += clamp((ty - e.y) * 0.0006, -0.05, 0.05); if (e.t % 130 === 0 && n.d < 330) this.spit(e.x + e.dir * 10, e.y, n.p, 3); } else { e.vx += (e.ox - e.x) * 0.0003; e.vy += (e.oy - e.y) * 0.0005; } e.vx = clamp(e.vx * 0.985, -2, 2); e.vy = clamp(e.vy * 0.985, -1.5, 1.5); this.glide(e, 14, e.oy < SEA); break; }
      case E.PIRA: { const go = n && n.d < 270 && Math.abs(e.x - e.ox) < 420; const tx = go ? n.p.x : e.ox, ty = go ? n.p.y : e.oy, d = Math.hypot(tx - e.x, ty - e.y) || 1, s = go ? 1.75 : 1; if (d > 6) { e.vx += ((tx - e.x) / d * s - e.vx) * 0.045; e.vy += ((ty - e.y) / d * s + Math.sin(e.t / 9) * 0.6 - e.vy) * 0.045; } face(e.vx); this.glide(e, 12); break; }
      case E.SPIT: e.x += e.vx; e.y += e.vy; if (e.t > 170 || L.blocked(e.x, e.y, 3)) e.gone = true; break;
      case E.TENT: { if (e.st === 1 && e.t > e.warn) { e.st = 2; e.t = 0; this.S.fx(['otent', Math.round(e.x), Math.round(e.y), e.dir]); } else if (e.st === 2 && e.t > 52) { e.st = 5; e.t = 0; } else if (e.st === 5 && e.t > 24) e.gone = true; break; }
      case E.MEGA: break;
      case E.KRAKEN: this.kraken(e, A, n); break;
    }
  }
  glide(e, r, air) { e.x += e.vx; e.y += e.vy; const L = this.L, c = L.ceilAt(e.x), f = L.floorAt(e.x) - r, top = c < 0 ? (air ? 30 : SEA + 26) : c + r; if (e.y > f) { e.y = f; e.vy = Math.min(0, e.vy); } if (e.y < top) { e.y = top; e.vy = Math.max(0, e.vy); } }
  // Sharks charge, swordfish leap, anglers lunge out of the dark
  hunter(e, n, face) {
    const sw = e.type === E.SWORD, an = e.type === E.ANGLER, sight = an ? 150 : sw ? 330 : 250, L = this.L;
    if (e.st === 0) { const s = an ? 0.45 : sw ? 1.3 : 1.05; if (!e.vx) e.vx = -s; if (Math.abs(e.x - e.ox) > (an ? 70 : 170)) e.vx = Math.sign(e.ox - e.x) * s; else e.vx = Math.sign(e.vx) * s; e.vy = (e.oy + Math.sin(e.t / 40) * 14 - e.y) * 0.03; face(e.vx); if (n && n.d < sight && !e.cd) { e.st = 1; e.k = an ? 22 : 30; face(n.p.x - e.x); this.S.fx(['osnd', 'warn', Math.round(e.x)]); } }
    else if (e.st === 1) { e.vx *= 0.85; e.vy *= 0.85; if (n) face(n.p.x - e.x); if (--e.k <= 0) { e.st = 2; e.k = an ? 26 : sw ? 62 : 44; const q = n ? n.p : { x: e.x + e.dir * 100, y: e.y }, d = Math.hypot(q.x - e.x, q.y - e.y) || 1, s = an ? 4.4 : sw ? 5.2 : 4.3; e.vx = ((q.x - e.x) / d) * s; e.vy = ((q.y - e.y) / d) * s; if (sw && L.sky(e.x)) { e.vx = e.dir * 4.4; e.vy = -5.4; } face(e.vx); } }
    else { if (sw && L.sky(e.x)) e.vy += e.y < SEA ? 0.2 : 0.02; if (--e.k <= 0) { e.st = 0; e.cd = 110; e.ox = clamp(e.x, e.ox - 200, e.ox + 200); } }
    this.glide(e, an ? 15 : 13, true);
  }
  spit(x, y, q, s, off = 0) { const a = Math.atan2(q.y - y, q.x - x) + off; this.enemies.push(this.mk(E.SPIT, x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, dir: 1 })); this.S.fx(['osnd', 'spit', Math.round(x)]); }

  // The giant shark: always just behind, never quite fair
  chase(alive) {
    if (this.megaDone) return; const C = this.def.chase, inn = alive.filter((p) => p.x > C.x0 + 200 && p.x < C.x1 + 300); let m = this.mega;
    if (!m) { if (inn.length) { m = this.mega = this.mk(E.MEGA, Math.max(C.x0 - 260, inn.reduce((a, p) => Math.min(a, p.x), 1e9) - 640), this.L.midAt(C.x0), { dir: 1, st: 0, t: 0 }); this.enemies.push(m); this.S.fx(['omega']); } return; }
    if (m.st === 4) { if (m.gone) this.megaDone = true; return; }
    const ahead = inn.filter((p) => p.x > m.x - 60), last = ahead.length ? ahead.reduce((a, p) => (p.x < a.x ? p : a)) : null, gap = last ? last.x - m.x : 200, v = last ? clamp(1.5 + (gap - 120) / 95, 1.7, 4.6) : inn.length || alive.length ? 1.6 : 0.4;
    m.vx += (v - m.vx) * 0.05; m.x += m.vx; const ty = last ? last.y : this.L.midAt(m.x), y0 = this.L.ceilAt(m.x) + 50, y1 = this.L.floorAt(m.x) - 50; m.y += clamp((ty - m.y) * 0.022, -1.7, 1.7); m.y = clamp(m.y, Math.min(y0, y1), Math.max(y0, y1)); m.st = gap < 210 && last ? 2 : 0; if (m.st === 2 && m.t % 46 === 0) this.S.fx(['osnd', 'chomp', Math.round(m.x)]);
    if (m.x > C.x1) { m.st = 4; m.t = 0; m.vx = 0.6; m.vy = 0.4; this.S.fx(['omegaend', Math.round(m.x), Math.round(m.y)]); }
  }

  kraken(b, A, n) {
    const D = this.def.boss, cx = (D.x0 + D.x1) / 2, L = this.L;
    if (!b.awake) { if (A.some((p) => p.x > D.x0 + 60)) { b.awake = 1; b.t = 0; b.act = 110; this.S.fx(['oboss']); } else return; }
    const rage = 1 - b.hp / b.max; b.x += (cx + Math.sin(b.t / 170) * 330 - b.x) * 0.02; b.y = D.y - 120 + Math.sin(b.t / 60) * 22 - (b.st === 2 ? 0 : 30); if (n) b.dir = n.p.x > b.x ? 1 : -1;
    if (b.st === 2) { if (--b.open <= 0) { b.st = 0; b.act = 50; } return; } if (--b.act > 0 || !A.length) return; b.n++; const pick = () => A[Math.floor((noise(this.t * 0.37 + b.n, 3) * 0.5 + 0.5) * A.length) % A.length];
    if (b.n % 4 === 0) { b.st = 2; b.open = 210 - rage * 50; this.S.fx(['osnd', 'eye', Math.round(b.x)]); return; }
    const tent = (x, up, w) => { x = clamp(x, D.x0 + 30, D.x1 - 30); this.enemies.push(this.mk(E.TENT, x, up ? L.floorAt(x) + 6 : L.ceilAt(x) - 6, { st: 1, warn: w, dir: up ? 1 : -1, t: 0 })); };
    if (b.n % 4 === 1) { const q = pick(); tent(q.x, true, 52 - rage * 12); if (rage > 0.25) tent(q.x + (b.n % 8 < 4 ? 120 : -120), true, 66); if (rage > 0.6) tent(q.x + (b.n % 8 < 4 ? -130 : 130), false, 78); b.act = 105 - rage * 35; }
    else if (b.n % 4 === 2) { const k = 7 + Math.round(rage * 5), q = pick(), a0 = Math.atan2(q.y - b.y, q.x - b.x); for (let i = 0; i < k; i++) { const a = a0 + (i - (k - 1) / 2) * 0.3; this.enemies.push(this.mk(E.SPIT, b.x + Math.cos(a) * 46, b.y + Math.sin(a) * 46, { vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, t: 0, dir: 1 })); } this.S.fx(['osnd', 'ink', Math.round(b.x)]); b.act = 80 - rage * 25; }
    else { for (let i = 0; i < 3 + Math.round(rage * 2); i++) tent(D.x0 + 140 + ((b.n * 97 + i * 330) % (D.x1 - D.x0 - 200)), (i + b.n) % 2 === 0, 60 + i * 9); if (this.enemies.filter((e) => e.type === E.PIRA && e.minion && e.st !== 4).length < 2 && rage > 0.3) for (const d of [-1, 1]) this.enemies.push(this.mk(E.PIRA, cx + d * 620, D.y - 200, { minion: true })); b.act = 130 - rage * 40; }
  }

  // ------------------------------------------------------------ hits
  award(pid, n, x, y) { this.S.score(pid, n); this.S.fx(['s', Math.round(x), Math.round(y), n, pid]); }
  die(e, pid, pts) { e.st = 4; e.t = 0; e.vx = 0; e.vy = -0.8; e.fz = 0; this.S.fx(['okill', Math.round(e.x), Math.round(e.y), e.type]); if (pid >= 0) { this.award(pid, pts, e.x, e.y - 16); this.S.stat(pid, 'kills', 1); } }
  damage(e, dmg, pid, k) {
    if (hush.has(e.st) || (e.type === E.EEL && e.st === 1) || e.type === E.MEGA) return;
    if (e.type === E.SPIT) { e.gone = true; this.S.fx(['k', Math.round(e.x), Math.round(e.y)]); return; } if (e.type === E.MINE) { this.boom(e, pid); return; } if (e.type === E.CLAM && e.st === 1 && dmg < 5) { this.S.fx(['osnd', 'clank', Math.round(e.x)]); return; }
    if (e.type === E.KRAKEN) { if (!e.awake) return; e.hp -= dmg * (e.st === 2 ? 2.5 : 0.8); this.S.score(pid, 20); this.S.fx(['ohurt', Math.round(e.x), Math.round(e.y), e.st === 2 ? 1 : 0]); if (e.hp <= 0) { this.die(e, pid, 5000); this.S.fx(['okraken', Math.round(e.x), Math.round(e.y)]); this.open(99); for (const o of this.enemies) if ((o.type === E.TENT || o.type === E.SPIT || o.minion) && o.st !== 4) o.gone = true; } return; }
    if (e.fz > 0) dmg *= 2; e.hp -= dmg; if (k === 3) e.fz = 170; if (e.hp <= 0) this.die(e, pid, e.type === E.SHARK || e.type === E.ANGLER ? 500 : e.type === E.TENT ? 300 : 200); else this.S.fx(['ohurt', Math.round(e.x), Math.round(e.y), 0]);
  }
  boom(e, pid) { e.gone = true; this.S.fx(['oboom', Math.round(e.x), Math.round(e.y)]); for (const o of this.enemies) if (o !== e && !o.gone && Math.hypot(o.x - e.x, o.y - e.y) < 70) this.damage(o, 4, pid, 9); }

  event(pid, ev) {
    const [k, a, b, c, x, y] = ev, S = this.S, D = this.def, L = this.L;
    switch (k) {
      case 'oc': if (D.coins[a] && !L.coins[a]) { L.coins[a] = 1; this.diffs.set('c' + a, 1); S.fx(['oc', a, pid]); S.addCoin(pid); } break;
      case 'pearl': if (D.pearls[a] && !L.pearls[a]) { L.pearls[a] = 1; this.diffs.set('p' + a, 1); const g = D.pearls[a].g; S.fx(['op', a, pid]); this.award(pid, 1000, D.pearls[a].x, D.pearls[a].y - 14); if (D.pearls.every((p, i) => p.g !== g || L.pearls[i])) this.open(g); } break;
      case 'pod': { const p = D.pods[a]; if (!p || L.pods[a] > this.t + 4) break; const kind = p.kinds.includes(b) ? b : p.kinds[0], wait = this.elim ? 420 : S.nPlayers() > 1 ? 260 : 900; L.pods[a] = this.t + wait; this.diffs.set('o' + a, this.t + wait); if (kind === P.HEART) S.heart(pid); S.score(pid, 200); S.fx(['g', pid, kind, a, this.t + wait]); break; }
      case 'gold': if (this.gold[a] === 0) { this.gold[a] = 1; S.fx(['gold', a, pid]); this.award(pid, 2000, D.gold[a].x, D.gold[a].y - 12); } break;
      case 'cp': if (!this.elim && a > this.cp && D.cps[a]) { this.cp = a; S.fx(['cp', a]); } break;
      case 'hit': { const e = this.enemies.find((q) => q.id === a); if (!e || e.gone) break; const dmg = clamp(+b || 0, 0, 9); this.damage(e, dmg, pid, c); if (c === 1) { let from = e, n = 0; const hit = new Set([e]); for (let j = 0; j < 2; j++) { const o = this.enemies.filter((q) => !hit.has(q) && q.live && !hush.has(q.st) && q.type !== E.SPIT && q.type !== E.MEGA && Math.hypot(q.x - from.x, q.y - from.y) < 130)[0]; if (!o) break; S.fx(['ozap', Math.round(from.x), Math.round(from.y), Math.round(o.x), Math.round(o.y)]); this.damage(o, 1, pid, 1); hit.add(o); from = o; n++; } } if (c === 2 || c === 4) for (const o of this.enemies) if (o !== e && !o.gone && o.live && Math.hypot(o.x - x, o.y - y) < 46) this.damage(o, 1, pid, 9); break; }
      case 'goal': S.onGoal(pid, 0); break;
      case 'bubble': S.stat(pid, 'bubbles', 1); S.fx(['bb', pid, a, b]); break;
      case 'freed': if (a !== pid) { S.stat(a, 'rescues', 1); S.score(a, 1000); S.fx(['fr', pid, a]); } break;
    }
  }

  // Everything that changed since the start, squeezed small for a phone that joins late
  pack() { const hex = (a) => { let s = ''; for (let i = 0; i < a.length; i += 4) s += (a[i] | ((a[i + 1] | 0) << 1) | ((a[i + 2] | 0) << 2) | ((a[i + 3] | 0) << 3)).toString(16); return s; }; return { c: hex(this.L.coins), p: hex(this.L.pearls), g: [...this.L.open], o: this.L.pods.map((v, i) => [i, v]).filter((q) => q[1] > this.t) }; }
  static unpack(L, d) { const un = (s, a) => { for (let i = 0; i < a.length; i++) if (parseInt(s[i >> 2] || '0', 16) & (1 << (i & 3))) a[i] = 1; }; un(String(d.c || ''), L.coins); un(String(d.p || ''), L.pearls); for (const g of d.g || []) L.open.add(g); for (const [i, v] of d.o || []) L.pods[i] = v; }
  // Each phone only hears about creatures near its own player
  snapEnemies(x) { const r = []; for (const e of this.enemies) { if (e.gone || (!e.live && e.type !== E.MINE) || (x !== undefined && Math.abs(e.x - x) > 700)) continue; const q = [e.id, e.type, Math.round(e.x * 2) / 2, Math.round(e.y * 2) / 2, e.st, e.dir, e.fz ? 1 : 0]; if (e.type === E.KRAKEN) q.push(Math.max(0, Math.round(e.hp)), e.max, e.awake); r.push(q); } return r; }
  snapItems() { return []; }
}
