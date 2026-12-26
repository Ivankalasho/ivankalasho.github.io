// The Gun Game on each phone: my own running, aiming and shooting, a smooth view of everybody else, and what the host says happened.
import { newBody, move, eye, tall, dir, hitBody, turn, DT, SLIDE } from './gmove.js';
import { packMan, unpackMan, LEAD } from './gworld.js';
import { world } from './maps.js';
import { GUNS, G, KNIFE, hurt, STAB, FLY } from './guns.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const NEAR = { shotgun: 13, uzi: 26, smg: 40, pistol: 34, revolver: 40 }; // Easy: how far it shoots by itself

export class GunGame {
  constructor(io) { this.io = io; this.pid = -1; this.players = []; this.active = false; this.isHost = false; this.time = 0; this.easy = true; this.one = true; this.sens = { look: 1, aim: 1, scope: 1 }; this.lookK = 1; this.fxr = []; this.t = 0; this.run = 0; }
  info(pid) { return this.players.find((p) => p.pid === pid) || { pid, name: '?', char: 0 }; }
  name(pid) { return pid === this.pid ? 'You' : this.info(pid).name; }
  sfx(n, o) { this.io.gsfx?.(n, o); }

  msg(m) {
    switch (m.k) {
      case 'welcome': this.pid = m.pid; break;
      case 'lobby': this.players = m.ps; break;
      case 'Wgo': this.start(m); break;
      case 'Ws': this.snap(m); break;
      case 'Wf': if (this.active && m.run === this.run) { this.ht = m.t; for (const f of m.f) this.fx(f); } break;
      case 'Wend': if (m.run === this.run || !this.active) { this.ended = m; this.active = false; this.io.phase('gend', m); } break;
    }
  }
  start(m) {
    this.run = m.run; this.W = this.land(m); this.o = m.o; this.L = m.L; this.t = this.ht = m.t; this.drift = 0; this.snaps = []; this.others = []; this.seen = new Map(); this.tab = new Map(); this.mines = new Map(); this.rockets = new Map(); this.fxr = [{ k: 'reset' }]; this.feed = []; this.toasts = []; this.ended = null; this.over = false; this.winner = -1; this.evq = []; this.seq = 0; this.wait = [];
    this.lvl = 0; this.lvlT = -1e9; this.hpT = -1e9; this.readTable(m.st, m.t); for (const q of m.m) this.mine(q); this.left = m.l; this.count = 9; this.hitM = null; this.arcs = []; this.streak = 0; this.killT = -999; this.myKills = 0; this.first = false; this.lastBy = -1; this.odd = 0; this.oddM = 0; this.shots = 0; this.stabs = 0;
    this.place(m.sp, m.life); this.active = true; this.io.phase('gplay', m); this.hello(m);
  }
  // Infected (igame.js) does these its own way
  land(m) { return world(m.o?.map); }
  hello(m) { if (m.late) this.toast('You\'re in!', 'Get a kill with every gun'); }
  pal() { return false; }
  legs(i) { return i; }
  tail() { return {}; }
  get gun() { return this.L[Math.min(this.lvl, this.L.length - 1)]; }
  readTable(st, t) {
    for (const [pid, lvl, kills, hp, alive, life] of st) {
      const q = this.tab.get(pid) || this.tab.set(pid, { lvl: 0, kills: 0, hp: 100, alive: true, t: -1e9 }).get(pid); if (t >= q.t) { q.lvl = lvl; q.kills = kills; } q.hp = hp; q.alive = !!alive; q.life = life;
      if (pid === this.pid) { if (t > this.lvlT && lvl !== this.lvl) { this.lvl = lvl; if (this.me) this.arm(); } if (t > this.hpT) this.hp = hp; }
    }
    for (const pid of [...this.tab.keys()]) if (!st.some((r) => r[0] === pid)) this.tab.delete(pid);
  }
  place(sp, life) { const [x, y, z, yaw] = sp; this.me = newBody(x, y, z, yaw); this.life = life; this.alive = true; this.hp = 100; this.hurtT = 0; this.kp = this.ky = this.kv = 0; this.aim = 0; this.unaim(); this.low = false; this.dead = null; this.lastStep = 0; this.on = 0; this.snapT = 0; this.arm(); this.fresh = 24; }
  arm() { const g = GUNS[this.gun]; this.ammo = g.mag; this.load = 0; this.fireT = 0; this.swap = 26; this.stabT = 0; this.pump = 0; this.kick = 0; this.burst = 0; this.auto = 0; }
  toast(a, b = '', kind = '') { this.toasts.push({ a, b, kind, id: (this.tid = (this.tid || 0) + 1), life: kind === 'gun' ? 110 : 150 }); if (this.toasts.length > 2) this.toasts.shift(); }

  // ------------------------------------------------------------ everybody else, a tenth of a second ago so it runs smoothly
  snap(m) {
    if (!this.active || m.run !== this.run) return; const S = this.snaps, last = S[S.length - 1]; if (last && m.t <= last.t && !m.w?.length) return;
    const s = { t: m.t, p: new Map() }; for (const a of m.p) { const u = unpackMan(a); if (u && u.pid !== this.pid) { s.p.set(u.pid, u); this.heard(u); } } if (last && m.t <= last.t) S.pop(); S.push(s); if (S.length > 14) S.shift(); this.readTable(m.q, m.t); if (m.l !== this.left && m.l <= 10 && m.l > 0) this.sfx('tick'); this.left = m.l; this.wait = m.w || [];
    const target = m.t + (this.isHost ? 0 : 3), d = target - this.t; if (Math.abs(d) > 40 || S.length === 1 || this.wait.length) { this.t = target; this.drift = 0; } else this.drift = d;
    // something got lost while the room moved to another phone: ask again
    const me = this.tab.get(this.pid); if (me && !this.over && (me.alive !== this.alive || (me.alive && me.life !== this.life))) { if (++this.odd > 16) { this.odd = 0; if (me.alive) this.evq.push(['where']); else this.die(-1, -1, 'gun', 0, 0, 0); } } else this.odd = 0;
    if (m.n) { const have = new Set(m.n); let miss = m.n.some((i) => !this.mines.has(i)); for (const [i, q] of this.mines) if (!have.has(i) && m.t - q.at > 30) this.mines.delete(i); if (miss) { if (++this.oddM > 12) { this.oddM = 0; this.evq.push(['mines']); } } else this.oddM = 0; }
  }
  heard(u) { const q = this.seen.get(u.pid); if (q && q.life === u.life) { const n = (u.shots - q.shots) & 255; if (n && n < 24) this.fxr.push({ k: 'oshot', pid: u.pid, gun: u.gun, n: Math.min(n, 4), u }); if (((u.stabs - q.stabs) & 15) > 0) this.fxr.push({ k: 'ostab', pid: u.pid, u }); } this.seen.set(u.pid, { life: u.life, shots: u.shots, stabs: u.stabs }); }
  blend() {
    const S = this.snaps; if (!S.length) return; const rt = this.t - (this.isHost ? 3 : 7); let a = S[0], b = S[S.length - 1]; for (let i = S.length - 1; i > 0; i--) if (S[i - 1].t <= rt) { a = S[i - 1]; b = S[i]; break; }
    const k = b.t === a.t ? 1 : clamp((rt - a.t) / (b.t - a.t), 0, 1.3), was = new Map(this.others.map((o) => [o.pid, o])), latest = S[S.length - 1].p; this.others = [];
    for (const [pid, q] of b.p) {
      if (!latest.has(pid)) continue; const p0 = a.p.get(pid), p = p0 && p0.life === q.life ? p0 : q, w = was.get(pid), o = w && w.life === q.life ? w : { pid, life: q.life, low: q.low, loadT: 0, vis: false, fresh: 20, cen: 0 }; if (this.gonePid?.get(pid) === q.life) continue;
      const far = Math.hypot(q.x - p.x, q.z - p.z) > 4, mix = (n) => (far ? q[n] : p[n] + (q[n] - p[n]) * k), ox = o.x, oz = o.z, oy = o.y; Object.assign(o, { x: mix('x'), y: mix('y'), z: mix('z'), yaw: q.yaw + turn(p.yaw - q.yaw) * (1 - k), pitch: mix('pitch'), vx: mix('vx'), vz: mix('vz'), crouch: q.crouch, ground: q.ground, sprint: q.sprint, aim: q.aim, empty: q.empty, gun: q.gun, reload: q.load }); if (ox !== undefined) { o.mx = o.x - ox; o.my = o.y - oy; o.mz = o.z - oz; } else o.mx = o.my = o.mz = 0;
      o.low = clamp(o.low + (q.crouch ? 1 : -1) * DT * 6.5, 0, 1); o.loadT = q.load ? o.loadT + 1 : 0; if (o.fresh > 0) o.fresh--; this.others.push(o);
    }
  }

  // ------------------------------------------------------------ one sixtieth of a second
  step(inp, menu) {
    this.time++; if (!this.active) return; const d = this.drift; this.drift = d * 0.9; if (!this.wait.length) this.t += Math.abs(d) < 0.6 ? 1 : 1 + clamp(d * 0.06, -0.4, 0.4); if (this.isHost) this.t = Math.round(this.t); this.blend();
    const c = this.t < 0 && !this.wait.length ? Math.ceil(-this.t / 60) : 0; if (c !== this.count) { if (c > 0 && c <= 3) this.sfx('count'); if (c === 0 && this.count < 9 && !this.wait.length) this.sfx('go'); this.count = c; }
    for (const r of this.rockets.values()) r.d = Math.min(r.end, r.d + FLY * DT); for (const a of this.arcs) a.life--; this.arcs = this.arcs.filter((a) => a.life > 0); for (const t of this.toasts) t.life--; this.toasts = this.toasts.filter((t) => t.life > 0); for (const f of this.feed) f.life--; this.feed = this.feed.filter((f) => f.life > 0); if (this.hitM && --this.hitM.life <= 0) this.hitM = null;
    if (this.hurtT > 0) this.hurtT--; if (this.fresh > 0) this.fresh--; if (this.dead) this.dead.t++;
    const live = this.t >= 0 && !this.over; if (this.alive) { const x = this.me.x, z = this.me.z; this.play(inp, live, menu); this.gx = this.me.x - x; this.gz = this.me.z - z; if (Math.hypot(this.gx, this.gz) > 0.3) this.gx = this.gz = 0; }
    this.seq++; if (this.evq.length) { this.io.send({ k: 'We', run: this.run, e: this.evq }); this.evq = []; }
    if (this.alive && this.seq % 2 === 0) { const g = GUNS[this.gun]; this.io.sendFast({ k: 'Wp', run: this.run, q: this.seq, s: packMan(this.pid, { ...this.me, yaw: turn(this.me.yaw + this.ky), pitch: clamp(this.me.pitch + this.kp, -1.5, 1.5) }, { aim: this.aim > 0.5, load: this.load > 0, empty: (g.rocket || g.mine) && this.ammo <= 0, shots: this.shots, stabs: this.stabs, life: this.life, gun: this.gun }), ...this.tail() }); }
  }
  play(i, live, menu) {
    const me = this.me, W = this.W, g = GUNS[this.gun]; if (this.fireT > 0) this.fireT--; if (this.swap > 0) this.swap--; if (this.stabT > 0) this.stabT--; if (this.kick > 0) this.kick = Math.max(0, this.kick - 0.13); if (this.pump > 0) this.pump = Math.max(0, this.pump - (g.id === 'sniper' ? 0.024 : 0.034)); if (this.snapT > 0) this.snapT--;
    // aiming: a tap switches it, holding it works too
    if (i.aimTap) { this.aimTog = !this.aimTog; if (this.aimTog) this.snapT = 10; } if (i.aimUp) this.aimTog = false; const can = !g.knife && !g.mine, one = this.one && can && g.id !== 'shotgun' && !menu, bolt = g.id === 'sniper'; if (!can || menu) this.aimTog = false;
    // One press aims down the sights and shoots, let go and both stop. The sniper looks through the scope while you hold, and shoots when you let go.
    if (one && i.tf && !this.wasTf) { this.press = this.shots + 1; this.due = bolt && !this.aimTog ? 0 : 45; if (!this.aimTog) this.snapT = 10; } else if (!i.tf && this.wasTf && this.press) { if (one && bolt && !this.aimTog && this.shots + 1 === this.press) this.due = 45; this.press = 0; } this.wasTf = !!i.tf; if (this.due > 0 && (--this.due <= 0 || !one || this.load > 0 || this.ammo <= 0)) this.due = 0; if (this.linger > 0) this.linger--;
    this.aimOn = this.aimTog || (one && (!!i.tf || this.due > 0 || this.linger > 0)); const trig = (i.fire || i.tf || i.hip || this.due > 0) && !menu, want = this.aimOn && this.load <= 0 && this.stabT <= 0 && this.swap <= 4; this.aim += ((want ? 1 : 0) - this.aim) * (g.id === 'sniper' ? 0.17 : 0.24); if (this.aim < 0.004) this.aim = 0; if (this.aim > 0.996) this.aim = 1;
    // who is in front of me
    const ey = eye(me), vy = me.yaw + this.ky, vp = me.pitch + this.kp; let best = null, bs = 1e9; for (const [n, o] of this.others.entries()) { if ((this.time + n) % 3 === 0 || o.vis === undefined) o.vis = W.sees(me.x, ey, me.z, o.x, o.y + tall(o) - 0.16, o.z) || W.sees(me.x, ey, me.z, o.x, o.y + 0.85, o.z); const dx = o.x - me.x, dz = o.z - me.z, l = Math.hypot(dx, dz), y = o.y + tall(o) * 0.72; o.dist = Math.hypot(l, y - ey); o.ay = turn(Math.atan2(-dx, -dz) - vy); o.ap = Math.atan2(y - ey, l) - vp; o.off = Math.hypot(o.ay, o.ap * 0.8); if (o.vis && !o.fresh && o.off < bs && !this.pal(o)) { bs = o.off; best = o; } } this.target = best;
    let lx = i.lx, ly = i.ly; const zoom = 1 + (g.zoom - 1) * this.aim, S = this.sens, slow = (lerp(S.look, bolt ? S.scope : S.aim, this.aim)) / Math.pow(zoom, 0.85); lx *= slow; ly *= slow; this.lookK = slow;
    if (best && live && i.help) {
      const rad = Math.atan(0.34 / Math.max(1, best.dist)), wide = (this.easy ? 0.17 : 0.10) / Math.sqrt(zoom), big = Math.hypot(lx, ly) > 0.09; if (best.off < rad * 1.5 + 0.02 && !big) { const q = this.easy ? 0.62 : 0.7; lx *= q; ly *= q; this.lookK *= q; }
      if (best.off < wide && !big) { // follow them a little, the way console shooters do
        const l = Math.hypot(best.x - me.x, best.z - me.z) || 1, cs = Math.cos(vy), sn = Math.sin(vy), side = (best.mx - me.vx * DT) * cs - (best.mz - me.vz * DT) * sn, follow = clamp((-side / l) * (this.easy ? 0.6 : 0.42), -0.05, 0.05), shot = trig || this.auto > 0 || this.aim > 0.3, act = shot || i.touch; if (act) me.yaw += follow; // the view never turns by itself: only with a thumb on the glass, or while aiming or shooting
        const k = this.snapT > 0 ? 0.2 : act ? (this.easy ? 0.07 : 0.026) * (shot ? 1 : 0.4) : 0, out = Math.max(0, best.off - rad * 0.3) / (best.off || 1), cap = this.snapT > 0 ? 0.05 : this.easy ? 0.026 : 0.01; me.yaw += clamp(best.ay * k * out, -cap, cap); me.pitch += clamp(best.ap * k * out, -cap, cap);
      }
    }
    me.yaw = turn(me.yaw + lx); me.pitch = clamp(me.pitch + ly, -1.48, 1.48); this.look = { x: lx / DT, y: ly / DT }; const ek = Math.exp(-DT * (this.fireT > 0 ? 5 : 9)); this.kp *= ek; this.ky *= ek;
    // moving
    if (i.crouchTap) { if (me.sprint && me.ground && !(me.slide > 0) && this.time - (this.slidT || -99) > 50) { const l = Math.hypot(me.vx, me.vz) || 1; me.slide = SLIDE; me.sx = me.vx / l; me.sz = me.vz / l; this.slidT = this.time; this.low = true; this.sfx('slide'); } else this.low = !this.low; } if (i.jump && this.low) { this.low = false; if (me.slide > 0) me.slide = 0; else { i.jump = false; this.wasJump = true; } } if (i.sprint && i.mz > 0.4 && !(me.slide > 0)) { this.low = false; }
    const aimed = !one || this.aimTog ? !!i.tf : (i.tf && !bolt || this.due > 0) && this.aim >= (bolt ? 0.9 : 0.5), fire = (i.fire || i.hip || aimed) && !menu, jump = i.jump && !this.wasJump; this.wasJump = i.jump; const pg = me.ground, sprint = i.sprint && !trig && this.auto < 3 && this.fireT <= 0 && !this.aimOn && this.stabT <= 0;
    if (this.lunge > 0) { this.lunge--; const o = best, l = o ? Math.hypot(o.x - me.x, o.z - me.z) : 0; if (l > 1.1) { me.vx = ((o.x - me.x) / l) * 8.5; me.vz = ((o.z - me.z) / l) * 8.5; } } // a knife stab jumps at them
    move(W, me, live ? this.legs({ mx: i.mx, mz: i.mz, jump, crouch: this.low, sprint, aim: this.aimOn && this.aim > 0.3, slow: g.w }) : { mx: 0, mz: 0 }); if (this.isHost || true) { const o = this.others.find((q) => Math.abs(q.y - me.y) < 1.2 && Math.hypot(q.x - me.x, q.z - me.z) < 0.55); if (o) { const l = Math.hypot(me.x - o.x, me.z - o.z) || 0.01; me.x += ((me.x - o.x) / l) * 0.03; me.z += ((me.z - o.z) / l) * 0.03; W.push(me, tall(me), 0.4); } }
    if (!pg && me.ground) { this.sfx('land', { v: 0.3 + me.land * 0.7, m: W.on?.m }); if (me.fell > 9) this.fxr.push({ k: 'shake', a: 0.25 }); } if (me.jumped) { me.jumped = false; this.sfx('jump'); } if (me.ground && me.step - this.lastStep > (me.sprint ? 2.35 : me.crouch ? 1.35 : 1.9)) { this.lastStep = me.step; this.sfx('step', { v: me.crouch ? 0.12 : me.sprint ? 0.55 : 0.34, m: W.on?.m }); }
    if (me.y < -4 && live && !this.sunk) { this.sunk = true; this.evq.push(['fell']); setTimeout(() => { this.sunk = false; }, 700); } if (!live) { this.auto = 0; return; }
    // knife
    if ((i.stab || (g.knife && fire)) && this.stabT <= 0 && this.swap <= 0) this.slash(); if (this.stabT === 37 && this.stabbing) this.reach();
    // Easy: shoots by itself as soon as somebody is in the middle of the picture
    let auto = false; if (this.easy && best && !menu && !this.hold && this.swap <= 0) { const d = best.dist; if (g.knife) { if (d < 3.1 && Math.abs(best.ay) < 0.6 && this.stabT <= 0) this.slash(); } else if (!g.mine && d < (NEAR[g.id] || 90) && !(g.id === 'sniper' && this.aim < 0.9 && d > 6) && !(g.rocket && d < 4)) { const [dx, dy, dz] = dir(me.yaw + this.ky, me.pitch + this.kp); auto = !!hitBody(best, me.x, ey, me.z, dx, dy, dz, d + 2, (g.rocket ? 0.4 : 0.05) + d * 0.004); } } this.auto = auto ? this.auto + 1 : 0;
    // reloading
    if (this.load > 0) { this.load--; if (this.load === Math.round(g.load * 60 * 0.42)) this.sfx('magin', { g }); if (this.load === 0) { this.ammo = g.mag; this.sfx('bolt', { g }); } } else if (g.mag && this.swap <= 0 && this.stabT <= 0 && ((i.reload && this.ammo < g.mag) || (this.ammo <= 0 && this.fireT <= 0))) { this.load = Math.round(g.load * 60); this.sfx('magout', { g }); }
    if (g.knife) return; const go = fire || this.auto > 4, ready = this.fireT <= 0 && this.load <= 0 && this.swap <= 0 && this.stabT <= 0 && this.ammo > 0; if (!go) { this.burst = 0; this.held = false; } if (!go || !ready) return; const gap = 3600 / g.rate;
    if (g.mine) { if (this.held && !i.fireTap) return; this.held = true; if (!this.put()) return; this.fireT = gap; this.ammo--; this.shots = (this.shots + 1) & 255; return; }
    this.fireT += gap * (!g.auto && this.held ? 1.3 : 1); this.held = true; this.shoot(g);
  }
  shoot(g) {
    const me = this.me, W = this.W, ey = eye(me), yaw = me.yaw + this.ky, pitch = me.pitch + this.kp; this.linger = this.due > 0 && !this.wasTf ? 12 : 0; this.due = 0; this.ammo--; this.shots = (this.shots + 1) & 255; this.burst++; this.kick = 1; const v = Math.hypot(me.vx, me.vz), cone = this.cone(g, v), hits = new Map(), ends = [];
    if (g.rocket) { const [dx, dy, dz] = dir(yaw, pitch); this.evq.push(['rk', me.x + dx * 0.5 + Math.cos(yaw) * 0.12, ey + dy * 0.5 - 0.08, me.z + dz * 0.5 - Math.sin(yaw) * 0.12, dx, dy, dz]); }
    else for (let i = 0; i < (g.n || 1); i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * cone, [dx, dy, dz] = dir(yaw + Math.cos(a) * r, pitch + Math.sin(a) * r), wall = W.ray(me.x, ey, me.z, dx, dy, dz, 140, false), s = W.hitS, n = [W.nx, W.ny, W.nz]; let t = wall, who = null, head = false;
      for (const o of this.others) if (!o.fresh && !this.pal(o)) { const h = hitBody(o, me.x, ey, me.z, dx, dy, dz, t); if (h && h.t < t) { t = h.t; who = o; head = h.head; } }
      let mine = 0; for (const [id, m] of this.mines) { const px = m.x - me.x, py = m.y + 0.13 - ey, pz = m.z - me.z, b = px * dx + py * dy + pz * dz; if (b > 0 && b < t && Math.hypot(px - dx * b, py - dy * b, pz - dz * b) < 0.19) { t = b; who = null; mine = id; } } if (mine) this.evq.push(['mshot', mine]);
      if (who) { const e = hits.get(who.pid) || hits.set(who.pid, { n: 0, h: 0, t }).get(who.pid); e.n++; if (head) e.h++; } ends.push({ x: me.x + dx * t, y: ey + dy * t, z: me.z + dz * t, dx, dy, dz, n, m: who ? 'flesh' : mine || t >= 139 ? null : s?.m || 'conc', t, loose: !!s?.t });
    }
    for (const [pid, e] of hits) { const head = e.h * 2 > e.n, o = this.others.find((q) => q.pid === pid); this.evq.push(['hit', pid, this.gun, head ? 1 : 0, e.n]); void o; this.mark(head ? 'head' : 'hit'); }
    this.fxr.push({ k: 'shot', gun: this.gun, ends }); const k = g.kick, up = k[0] * 0.0092 * (1 - this.aim * 0.25) * (me.crouch ? 0.8 : 1) * (this.easy ? 0.75 : 1); this.kp = Math.min(0.24, this.kp + up); this.ky = clamp(this.ky + (Math.random() - 0.5) * k[1] * 0.013, -0.08, 0.08); this.io.buzz(g.auto ? 8 : 16); if (g.id === 'shotgun' || g.id === 'sniper') { this.pump = 1; this.sfx('pump', { g }); }
  }
  // Between two steps: where the thumb already is, so turning is never late, not even on a 120 picture a second phone
  ahead(lx, ly, a) { this.ax = lx * this.lookK; this.ay = ly * this.lookK; this.am = a; }
  unaim() { this.aimOn = this.aimTog = false; this.due = this.linger = this.press = 0; }
  // How far bullets can stray right now
  cone(g = GUNS[this.gun], v = Math.hypot(this.me.vx, this.me.vz)) { const m = this.me; return ((lerp(g.cone[0], g.cone[1], this.aim) * (1 + (v / 4.7) * (0.3 - this.aim * 0.15) + (m.ground ? 0 : 0.8) + Math.min(this.burst || 0, 10) * 0.03) * (m.crouch ? 0.78 : 1) * (this.easy ? 0.5 : 0.72)) * Math.PI) / 180; }
  slash() { const o = this.target; this.lunge = o && o.vis && o.dist < 3.6 && o.dist > 1.2 && Math.abs(o.ay) < 0.6 && Math.abs(o.y - this.me.y) < 0.9 ? 9 : 0; this.stabT = 45; this.stabs = (this.stabs + 1) & 15; this.stabbing = true; this.load = 0; this.sfx('swish'); }
  reach() { this.stabbing = false; const me = this.me; let b = null, bd = STAB.reach + 0.35; for (const o of this.others) { const l = Math.hypot(o.x - me.x, o.z - me.z); if (l < bd && Math.abs(o.y - me.y) < 1.5 && Math.abs(turn(Math.atan2(-(o.x - me.x), -(o.z - me.z)) - me.yaw)) < 0.85 && this.W.sees(me.x, me.y + 1.1, me.z, o.x, o.y + 1, o.z)) { bd = l; b = o; } } if (b) { this.evq.push(['stab', b.pid]); this.sfx('stab'); this.mark('hit'); this.io.buzz(30); this.fxr.push({ k: 'puff', x: b.x, y: b.y + 1.2, z: b.z }); } }
  put() { const me = this.me, x = me.x - Math.sin(me.yaw) * 0.7, z = me.z - Math.cos(me.yaw) * 0.7, y = this.W.floor(x, z, me.y, 0.5); if (!me.ground || y < me.y - 1 || !this.W.sees(me.x, me.y + 0.45, me.z, x, y + 0.2, z)) { if (this.time - (this.noT || -99) > 50) { this.noT = this.time; this.sfx('dry'); this.toast('No room here', 'Put it on open ground'); } return false; } this.evq.push(['mine', x, y, z, me.yaw]); this.sfx('plant'); this.io.buzz(20); return true; }
  mark(k) { if (this.hitM?.kind === 'kill' && this.hitM.life > 12) return; this.hitM = { kind: k, life: k === 'kill' ? 34 : 16, id: (this.hid = (this.hid || 0) + 1) }; this.sfx(k === 'head' ? 'hithead' : k === 'kill' ? 'kill' : 'hit'); }
  mine([id, by, x, y, z, yaw]) { this.mines.set(id, { id, by, x, y, z, yaw, born: this.t ?? 0, at: this.ht ?? 0, trip: 0 }); }
  die(by, gun, how, dx, dz, up) { if (!this.alive) return; const m = this.me; this.alive = false; this.hp = 0; this.streak = 0; this.lastBy = by; this.dead = { t: 0, by, gun, how, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch }; this.fxr.push({ k: 'die', pid: this.pid, dx, dz, up, how, me: 1 }); this.sfx('dead'); this.io.buzz([50, 40, 120]); this.unaim(); this.aim = 0; }

  fx(f) {
    const [k, a, b, c, d, e] = f, me = this.pid;
    switch (k) {
      case 'h': { // [who, by, how much, left, head, x, z]
        const q = this.tab.get(a); if (q) q.hp = d; if (a === me) { this.hp = d; this.hpT = this.ht; this.hurtT = 26; this.sfx('ouch', { v: Math.min(1, 0.4 + c / 90) }); this.io.buzz(35); if (b >= 0 && b !== me) { this.arcs.push({ x: f[6], z: f[7], life: 70 }); if (this.arcs.length > 4) this.arcs.shift(); } this.fxr.push({ k: 'shake', a: Math.min(0.5, c / 130) }); } else { if (b === me && c && !this.hitM) this.mark('hit'); if (b !== me) this.fxr.push({ k: 'puffat', pid: a }); } break;
      }
      case 'k': { // [who, by, gun, how, their level, the other's level, dx, dz, up, step]
        const [, v, w, g, how, vl, wl, dx, dz, up, step] = f, qv = this.tab.get(v), qw = this.tab.get(w); if (qv) { qv.lvl = vl; qv.alive = false; qv.t = this.ht; } if (qw) { qw.lvl = wl; qw.kills++; qw.t = this.ht; } this.feed.push({ v, w, g, how, life: 330, id: (this.fid = (this.fid || 0) + 1) }); if (this.feed.length > 4) this.feed.shift(); const N = (g >= 0 && GUNS[g].name) || '';
        if (v === me) { this.die(w, g, how, dx, dz, up); if (vl !== this.lvl) { this.lvl = vl; this.lvlT = this.ht; } if (step === -1) this.toast('Knifed!', `You drop back to the ${GUNS[this.gun].name}`, 'bad'); } else { (this.gonePid ||= new Map()).set(v, this.seen.get(v)?.life ?? -1); this.others = this.others.filter((o) => o.pid !== v); this.fxr.push({ k: 'die', pid: v, dx, dz, up, how }); }
        if (w === me && v !== me) {
          this.mark('kill'); this.io.buzz([20, 30, 50]); this.streak++; const quick = this.time - this.killT < 240; this.quick = quick ? (this.quick || 1) + 1 : 1; this.killT = this.time; const o = this.info(v).name; const bonus = this.quick === 2 ? 'Double kill' : this.quick === 3 ? 'Triple kill' : this.quick > 3 ? 'Unstoppable' : how === 'head' ? 'Headshot' : v === this.lastBy ? 'Payback' : this.streak === 5 ? '5 in a row' : ''; if (v === this.lastBy) this.lastBy = -1;
          if (step === 1 && wl < this.L.length) { this.lvl = wl; this.lvlT = this.ht; if (this.alive) this.arm(); this.sfx('level'); const n = GUNS[this.gun]; this.toast(n.name, bonus || (wl === this.L.length - 1 ? 'Last one! Get a knife kill to win' : n.mine ? 'Tap Fire to put it down in their way' : n.id === 'sniper' ? 'Tap Aim to look through the scope' : `Gun ${wl + 1} of ${this.L.length}`), 'gun'); }
          else if (step === 1) { this.lvl = wl; this.lvlT = this.ht; } else if (step === -1) this.toast(`${o} drops back a gun`, bonus || 'Nice knife!', 'gun'); else this.toast(bonus || `You got ${o}`, `Now get one with the ${GUNS[this.gun].name}`);
        } else if (step === 1 && w !== me && wl === this.L.length - 1) this.toast(`${this.info(w).name} has the knife!`, 'One more and they win', 'bad'); void N; break;
      }
      case 'r': { const sp = f.slice(2, 6); if (a === me) { this.place(sp, f[6]); this.fxr.push({ k: 'back' }); this.sfx('spawn'); } else { const q = this.tab.get(a); if (q) { q.alive = true; q.hp = 100; } this.gonePid?.delete(a); } break; }
      case 'rk': { const [, id, by, x, y, z, dx, dy, dz, end] = f; this.rockets.set(id, { id, by, x, y, z, dx, dy, dz, end, d: 0 }); this.fxr.push({ k: 'rocket', id, by, x, y, z }); break; }
      case 'rx': this.rockets.delete(a); break;
      case 'm': this.mine(f.slice(1)); if (b !== me) this.fxr.push({ k: 'planted', x: c, y: d, z: e }); break;
      case 'mx': this.mines.delete(a); break;
      case 'mt': { const m = this.mines.get(a); if (m) { m.trip = 1; this.sfx('beep', { x: m.x, y: m.y, z: m.z }); } break; }
      case 'bm': { const id = f[6]; if (id) this.mines.delete(id); this.fxr.push({ k: 'boom', x: a, y: b, z: c, mine: e }); break; }
      case 'end': this.over = true; this.winner = a; this.unaim(); this.sfx(a === me ? 'won' : 'lost'); break;
    }
  }
  rank() { return [...this.tab].map(([pid, q]) => ({ pid, ...q })).sort((a, b) => b.lvl - a.lvl || b.kills - a.kills || a.pid - b.pid); }
}
export { GUNS, G, KNIFE, LEAD, hurt };
