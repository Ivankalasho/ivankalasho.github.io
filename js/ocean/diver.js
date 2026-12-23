// A player in the sea: swimming, jet skis, the hydro board, sub cars, the orca, and everything that shoots.
// Position is the middle of the body. Each phone runs this for its own player.
import { clamp } from '../const.js';
import { Player } from '../player.js';
import { SEA, E, P, ventState, beamState, dropState, spoutX, boltState, tideX } from './omap.js';

export const RIDE = { NONE: 0, SKI: P.SKI, FLY: P.FLY, CAR: P.CAR, ORCA: P.ORCA };
export const SHOT = { POP: 0, STORM: 1, TORP: 2, FROST: 3, ROCKET: 4 };
const GUN = [{ cd: 17, sp: 6.6, life: 52, dmg: 1, r: 5 }, { cd: 26, sp: 9.5, life: 40, dmg: 2, r: 8 }, { cd: 34, sp: 4.6, life: 90, dmg: 3, r: 6 }, { cd: 24, sp: 6.2, life: 46, dmg: 1, r: 6 }, { cd: 22, sp: 8.5, life: 48, dmg: 2, r: 7 }];
const LASTS = { [P.FLY]: 32 * 60, [P.CAR]: 42 * 60, [P.ORCA]: 11 * 60 }, ARMOR = { [P.SKI]: 2, [P.FLY]: 2, [P.CAR]: 3, [P.ORCA]: 99 };
// How wide each creature is, for touching and for being shot
export const SIZE = { [E.JELLY]: 13, [E.PUFF]: 11, [E.SHARK]: 19, [E.ANGLER]: 17, [E.EEL]: 12, [E.CRAB]: 10, [E.SWORD]: 14, [E.MINE]: 12, [E.CLAM]: 15, [E.DRONE]: 13, [E.MEGA]: 58, [E.KRAKEN]: 84, [E.TENT]: 15, [E.SPIT]: 5, [E.PIRA]: 14 };
const SOFT = new Set([E.CRAB, E.PIRA, E.PUFF, E.EEL, E.DRONE, E.SWORD, E.CLAM]);
export const harmless = (e) => e.st === 3 || e.st === 4 || e.fz || (e.type === E.EEL && e.st === 1) || (e.type === E.TENT && e.st !== 2);

export class Diver extends Player {
  reset(x, y) {
    super.reset(x, y); this.power = 'big'; this.ride = 0; this.rideT = 0; this.armor = 0; this.weapon = 0; this.ammo = 0; this.shield = this.char === 8 ? 2 : 0; this.turbo = 0; this.ang = 0; this.shots = []; this.dashT = 0; this.dashCd = 0; this.frozen = 0; this.boostT = 0; this.fly = 0; this.wasWet = true; this.left = this.left ?? 0; this.sid = 0; this.diving = false; this.rumble = 0;
  }
  get rad() { return this.ride === P.CAR ? 15 : this.ride === P.ORCA ? 18 : this.ride === P.SKI ? 12 : this.ride === P.FLY ? 11 : this.power === 'small' ? 7 : 10; }

  step(inp, env) {
    this.t++; this.animT++; for (const [k, v] of this.ignore) if (v <= 1) this.ignore.delete(k); else this.ignore.set(k, v - 1);
    if (this.squash > 0) this.squash--; this.stepShots(env);
    if (this.state === 'bubble') this.stepBubble(inp, env); else if (this.state === 'play') this.swim(inp, env); else if (this.state === 'goal' || this.state === 'done') this.stepGoal(env); else if (this.state === 'out') this.watch(env);
    this.prevA = inp.a; this.prevB = inp.b;
  }

  swim(inp, env) {
    const L = env.L, t = env.t; for (const k of ['inv', 'fireCd', 'dashT', 'dashCd', 'turbo', 'boostT', 'fly', 'frozen']) if (this[k] > 0) this[k]--;
    if (this.rideT > 0 && --this.rideT === 0) { this.dismount(env); env.sfx('shrink'); }
    let ax = this.frozen ? 0 : inp.ax || 0, ay = this.frozen ? 0 : inp.ay || 0; const mag = Math.min(1, Math.hypot(ax, ay)); if (mag < 0.18) ax = ay = 0;
    const pressA = inp.a && !this.prevA && !this.frozen, sky = L.sky(this.x), surf = sky ? L.surf(this.x, t) : -1e4, wet = this.y > surf, R = this.ride;
    // Friends who fall far behind get a helping current
    const gap = (env.lead || 0) - this.x, k = (gap > 1400 ? 1.4 : gap > 500 ? 1.22 : 1) * (this.char === 2 ? 1.08 : 1) * (this.boostT ? 1.5 : 1);
    if (ax) this.face = ax > 0 ? 1 : -1; this.diving = false;
    const open = sky && L.sky(this.x + 230); // near a cave mouth every ride dives freely
    if (R === P.SKI && open) this.ski(ax, ay, inp, pressA, surf, k, env); else if (R === P.FLY && open) this.hover(ax, ay, inp, surf, k, env);
    else if (wet) {
      const top = (R === P.CAR ? 5.1 : R === P.ORCA ? 5.4 : R ? 4 : this.turbo ? 3.7 : 2.7) * k, g = R === P.CAR ? 0.065 : R ? 0.08 : 0.09;
      if (pressA && !this.dashCd) { const d = mag > 0.18 ? [ax / mag, ay / mag] : [this.face, 0], f = R === P.CAR ? 8.4 : R ? 7.6 : 6.6; this.vx = d[0] * f; this.vy = d[1] * f; this.dashT = R ? 26 : 15; this.dashCd = R === P.CAR ? 62 : 36; env.sfx(R === P.CAR ? 'boost' : 'dash'); env.fx('dash', this.x, this.y, this.vx, this.vy); }
      if (this.dashT) { this.vx *= 0.968; this.vy *= 0.968; } else if (!this.fly) { this.vx += (ax * top - this.vx) * (ax ? g : 0.04); this.vy += (ay * top - this.vy) * (ay ? g : 0.05); }
      // Cars settle onto the road when you are not steering up or down
      if (R === P.CAR && !ay && !this.dashT && L.floorAt(this.x) - this.y < 150) this.vy += 0.13; else if (!R && !mag) this.vy += Math.sin(this.t / 24) * 0.012;
      if (this.wasDry) { env.fx('splash', this.x, surf, Math.abs(this.vy)); env.sfx('splash'); this.vy *= 0.62; }
    } else {
      // Out of the water: a leap, or a stroll on the beach
      if (!this.wasDry && this.vy < -1) { this.vy = Math.min(this.vy * 1.32, R ? -5 : -4.2); env.fx('splash', this.x, surf, 3); env.sfx('splash'); }
      if (this.ground) { this.vx += (ax * (R ? 4 : 2.4) * k - this.vx) * 0.16; if (pressA) { this.vy = -5.6; this.ground = false; env.sfx('jump'); } else this.vy += 0.25; } else { this.vy += this.fly ? 0.17 : 0.21; this.vx += ax * 0.08; if (!this.fly) this.vx = clamp(this.vx, -5.5 * k, 5.5 * k); }
    }
    this.wasDry = !wet;
    this.world(env, sky, surf);
    if (this.state !== 'play') return;
    this.vx = clamp(this.vx, -13, 13); this.vy = clamp(this.vy, -16, 12); this.x += this.vx; this.y += this.vy; this.ground = false;
    const n = L.push(this, this.rad); if (n) { const v = this.vx * n[0] + this.vy * n[1]; if (v < 0) { const b = this.ride && v < -3 ? 1.35 : 1; this.vx -= v * n[0] * b; this.vy -= v * n[1] * b; if (v < -4.5) { env.sfx('bump'); env.fx('puff', this.x - n[0] * this.rad, this.y - n[1] * this.rad); } } this.ground = n[1] < -0.6; }
    this.x = clamp(this.x, 12, env.L.pxw - 20); if (this.y < 14) { this.y = 14; this.vy = Math.max(0, this.vy); } if (this.y > 1040) this.y = L.midAt(this.x);
    // Which way the body points
    const want = this.ride === P.FLY && sky ? clamp(this.vx * 0.07, -0.5, 0.5) * this.face + (this.vy > 4 ? 0.9 : 0) : this.ride === P.SKI && sky && Math.abs(this.y - surf) < 14 ? Math.atan2(L.surf(this.x + 14 * this.face, t) - L.surf(this.x - 14 * this.face, t), 28) - Math.min(0.3, Math.abs(this.vx) * 0.04) : Math.hypot(this.vx, this.vy) > 0.7 ? clamp(Math.atan2(this.vy, Math.abs(this.vx) + 0.3), -1.45, 1.45) : 0;
    this.ang += (want - this.ang) * 0.16;
    this.fire(inp, env, ax, ay, mag, sky, surf); this.touch(env, sky, surf);
    if (this.state === 'play') { const a = this.ride ? 'ride' : !wet && this.ground ? (Math.abs(this.vx) > 0.4 ? (Math.abs(this.vx) > 2 ? 'run' : 'walk') : 'idle') : !wet ? (this.vy < 0 ? 'jump' : 'fall') : this.dashT ? 'dash' : 'swim'; if (a !== this.anim) { this.anim = a; this.animT = 0; } }
  }

  ski(ax, ay, inp, pressA, surf, k, env) {
    const s = surf - 7, down = ay > 0.4; this.vx += (ax * 4.8 * k - this.vx) * (ax ? 0.05 : 0.014);
    if (this.y > s + 3) { // under the surface: hold down to go deeper, let go to rocket out
      this.diving = true; if (down && this.y < s + 210) this.vy = Math.min(5.2, this.vy + 0.34); else this.vy = Math.max(-9, this.vy - 0.46); this.vy *= 0.985; if (this.wasDry) { env.fx('splash', this.x, surf, 5); env.sfx('splash'); } this.up = this.vy < -2.4;
      if (this.y + this.vy <= s + 3 && this.up) { this.vy *= 1.02; env.fx('splash', this.x, surf, 6); env.sfx('splash'); }
    } else if (this.y >= s - 3 && this.vy >= -0.5) { this.y = s; this.vy = 0; if (pressA) { this.vy = -6; env.sfx('jump'); env.fx('splash', this.x, surf, 3); } else if (down) { this.vy = 3; this.y = s + 5; } else if (Math.abs(this.vx) > 1.5) env.fx('spray', this.x - this.face * 14, surf, this.vx); }
    else { this.vy += down ? 0.5 : inp.a && this.vy < 0 ? 0.15 : 0.23; this.air = true; }
    // Ramps throw you into the sky
    for (const r of env.L.def.ramps) { const u = (this.x - r.x) / r.w; if (u < 0 || u > 1.12 || this.y > surf + 8 || this.y < surf - r.h - 14 || this.vx < 1) continue; const ry = surf - 7 - r.h * Math.min(1, u); if (this.y >= ry - 4 && this.vy > -5) { this.y = ry; this.vy = 0; if (u > 0.9) { this.vy = -7.6 - Math.min(1.6, this.vx * 0.2); this.y -= 3; env.sfx('boost'); env.fx('splash', this.x, ry, 4); env.buzz && env.buzz(20); } } }
  }
  hover(ax, ay, inp, surf, k, env) {
    const up = inp.a || ay < -0.35, down = ay > 0.4 && !inp.a; this.vx += (ax * 4.6 * k - this.vx) * (ax ? 0.055 : 0.03);
    if (this.y > surf) { this.diving = true; this.vy = down && this.y < surf + 230 ? Math.min(6.4, this.vy + 0.3) : Math.max(-10, this.vy - 0.6); if (this.wasDry) { env.fx('splash', this.x, surf, 7); env.sfx('splash'); } }
    else { if (!this.wasDry && this.vy < -3) { env.fx('splash', this.x, surf, 7); env.sfx('splash'); }
      if (down) this.vy = Math.min(9, this.vy + 0.55); else if (up) this.vy = Math.max(-5.2 * clamp((this.y - 48) / 50, 0, 1), this.vy - 0.36); else { const ty = surf - 84 + Math.sin(this.t / 17) * 26; this.vy += (ty - this.y) * 0.008; this.vy *= 0.93; }
      if (this.vy < 1 && this.t % 6 === 0) env.sfx('jet'); }
    this.diving = this.vy > 4.5;
  }

  // Currents, rings, pads, cannons, steam and the rest of the furniture
  world(env, sky, surf) {
    const D = env.L.def, t = env.t, x = this.x, y = this.y, near = (o, r) => Math.abs(o.x - x) < r;
    for (const s of D.streams) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) { this.vx += (s.vx * 1.5 - this.vx) * 0.05; if (s.vy) this.vy += (s.vy * 1.6 - this.vy) * 0.07; }
    D.rings.forEach((r, i) => { if (near(r, 24) && Math.abs(r.y - y) < 40 && !this.ignore.has('r' + i)) { this.ignore.set('r' + i, 90); const s = Math.max(5.6, Math.hypot(this.vx, this.vy) + 1.6), d = this.vx < -0.5 ? -1 : 1; this.vx = d * s; this.boostT = 55; env.sfx('zoom'); env.fx('ring', r.x, r.y); env.buzz && env.buzz(12); } });
    for (const p of D.pads) if (near(p, 34) && Math.abs(p.y - y) < 46 && !this.ignore.has('pad') && (p.kind === P.TURBO ? this.turbo < 120 : this.ride !== p.kind && this.ride !== P.ORCA)) { this.ignore.set('pad', 120); this.grant(p.kind, env); env.toast && env.toast(p.kind); }
    for (const c of D.cannons) if (Math.hypot(c.x - x, c.y - y) < c.r && !this.fly) { this.vx = 0; this.vy = c.vy; this.fly = 110; this.flyX = c.x; this.x += (c.x - x) * 0.6; env.sfx('blow'); env.fx('blow', c.x, c.y); env.buzz && env.buzz([40, 30, 80]); }
    if (this.fly) { if (y > surf) { this.vx = (this.flyX - x) * 0.12; this.vy = Math.min(this.vy, -7); } else this.vx = 6.2; if (y > surf && this.fly < 60) this.fly = 0; }
    for (const b of D.bouncers) if (near(b, 34) && y > b.y - 26 && y < b.y + 8 && this.vy > -1) { this.vy = -8.4; this.dashT = 12; this.squash = 12; env.sfx('boing'); env.fx('boing', b.x, b.y); }
    for (const s of D.spouts) if (sky && Math.abs(spoutX(s, t) - x) < 34 && y > 40) { this.vy = Math.max(-7.5, this.vy - 1.1); if (y > surf) env.sfx('jet'); }
    for (const v of D.vents) if (near(v, 15) && y > v.y - v.h && ventState(v, t) > 0.5) { this.hurt(env, 'steam'); this.vy -= 1; }
    for (const b of D.beams) if (near(b, 13) && beamState(b, t) === 'on') this.hurt(env, 'beam');
    for (const d of D.drops) if (near(d, 14)) { const q = dropState(d, t); if (q.fall && q.on && Math.abs(q.y + 16 - y) < 24) this.hurt(env, 'ice'); }
    for (const b of D.bolts) if (sky && y < surf + 24 && Math.abs(b.x - x) < 200) { const q = boltState(b, t); if (q.on && Math.abs(q.x - x) < 17) this.hurt(env, 'bolt'); }
    for (const a of D.acid) if (x > a.x && x < a.x + a.w && y > a.y) { this.hurt(env, 'acid'); this.vy = Math.min(this.vy, -3.4); }
    if (env.elim && x < tideX(t)) { this.inv = 0; this.shield = 0; this.toBubble(env, 'tide'); }
  }

  touch(env, sky, surf) {
    const L = env.L, D = L.def, t = env.t, r = this.rad, pull = this.char === 7 ? 46 : 13;
    for (const b of [Math.floor((this.x - 40) / 256), Math.floor((this.x + 40) / 256)]) for (const i of D.bc[b] || []) { const c = D.coins[i]; if (!L.coins[i] && Math.abs(c[0] - this.x) < r + pull && Math.abs(c[1] - this.y) < r + pull) { env.emit('oc', i); L.coins[i] = 1; env.sfx('coin'); env.fx('spark', c[0], c[1]); } }
    D.pearls.forEach((p, i) => { if (!L.pearls[i] && Math.hypot(p.x - this.x, p.y - this.y) < r + 18) { env.emit('pearl', i); L.pearls[i] = 1; env.sfx('gold'); } });
    D.gold.forEach((g, i) => { if (!env.goldTaken[i] && Math.hypot(g.x - this.x, g.y - this.y) < r + 18) { env.emit('gold', i); env.goldTaken[i] = 1; env.sfx('gold'); env.fx('goldget', g.x, g.y); } });
    D.pods.forEach((p, i) => { if (Math.abs(p.x - this.x) < r + 17 && Math.abs(p.y - this.y) < r + 17 && L.pods[i] <= t && !this.ignore.has('p' + i)) { this.ignore.set('p' + i, 60); env.emit('pod', i, podKind(p, t)); } });
    D.cps.forEach((c, i) => { if (i > env.cp && this.x > c.x && this.x < c.x + 400) env.emit('cp', i); });
    for (const e of env.enemies) {
      if (harmless(e) || this.ignore.has(e.id)) continue; const tent = e.type === E.TENT, big = SIZE[e.type] + (e.type === E.PUFF && e.st === 1 ? 7 : 0), dy = tent ? 0 : e.y - this.y; if (Math.abs(e.x - this.x) > big + r) continue;
      if (tent ? (e.dir > 0 ? this.y < e.y - 235 : this.y > e.y + 235) : Math.hypot(e.x - this.x, dy) > big + r * 0.8) continue;
      const boss = e.type === E.KRAKEN || e.type === E.MEGA || tent, ram = this.ride === P.ORCA || (this.ride === P.FLY && this.vy > 4) || (this.ride === P.CAR && (this.dashT || Math.hypot(this.vx, this.vy) > 4.4)) || (this.dashT > 0 && SOFT.has(e.type) && !(e.type === E.PUFF && e.st === 1));
      if (ram && e.type !== E.MEGA) { env.emit('hit', e.id, boss ? 4 : 5, 9, Math.round(this.x), Math.round(this.y)); this.ignore.set(e.id, boss ? 40 : 24); env.sfx('kick'); env.fx('puff', e.x, e.y); if (this.ride === P.FLY) this.vy = -8; if (boss) this.vx *= -0.8; if (e.type !== E.MINE || this.ride === P.ORCA) continue; }
      if (e.type === E.MINE) { env.emit('hit', e.id, 9, 9, Math.round(this.x), Math.round(this.y)); this.ignore.set(e.id, 60); continue; } if (e.type === E.SPIT) env.emit('hit', e.id, 9, 9, 0, 0);
      if (e.type === E.MEGA && !this.inv && !this.shield && this.ride !== P.ORCA) { this.ride = 0; this.power = 'small'; } const d = Math.hypot(this.x - e.x, this.y - e.y) || 1; if (!this.inv) { this.vx += ((this.x - e.x) / d) * 3; this.vy += ((this.y - e.y) / d) * 3; }
      this.hurt(env, 'enemy'); if (this.state !== 'play') return;
    }
    if (env.elim) this.rivals(env);
    if (D.goal && this.x > D.goal.x && this.y < SEA + 120) { this.state = 'goal'; this.goalT = 0; this.ride = 0; this.inv = 0; this.shots = []; env.emit('goal', 0); env.sfx('goal'); }
  }
  // Elimination: other players' shots, rams and dive-bombs count against you
  rivals(env) {
    for (const o of env.others) { if (o.state !== 'play') continue;
      for (const s of o.shots || []) if (Math.hypot(s.x - this.x, s.y - this.y) < this.rad + 6 + (s.k === SHOT.STORM ? 5 : 0) && !this.ignore.has('s' + o.pid + s.id)) { this.ignore.set('s' + o.pid + s.id, 90); if (s.k === SHOT.FROST && !this.inv && !this.shield && this.ride !== P.ORCA) { this.frozen = 60; env.sfx('freeze'); } env.fx('puff', s.x, s.y); this.hurt(env, 'shot', o.pid); if (this.state !== 'play') return; }
      const rr = o.ride === P.ORCA ? 34 : o.ride === P.CAR ? 28 : 24; if ((o.ride === P.ORCA || (o.ride === P.FLY && o.diving) || (o.ride === P.CAR && o.dash)) && this.ride !== P.ORCA && Math.hypot(o.x - this.x, o.y - this.y) < rr && !this.ignore.has('m' + o.pid)) { this.ignore.set('m' + o.pid, 50); this.hurt(env, 'ram', o.pid); this.vx += o.vx; if (this.state !== 'play') return; } }
  }

  // ------------------------------------------------------------ shooting
  targets(env) { const l = env.enemies.filter((e) => !(e.st === 3 || e.st === 4 || (e.type === E.EEL && e.st === 1) || (e.type === E.CLAM && e.st === 1) || e.type === E.SPIT || e.type === E.MEGA)).map((e) => (e.type === E.TENT ? { ...e, y: e.y - 60 * e.dir } : e)); if (env.elim) for (const o of env.others) if (o.state === 'play') l.push(o); return l; }
  fire(inp, env, ax, ay, mag, sky, surf) {
    if (!inp.b || this.fireCd || this.frozen || this.shots.length > 6) return; const k = this.weapon || (this.ride === P.CAR ? SHOT.ROCKET : SHOT.POP), G = GUN[k], hov = this.ride === P.FLY && sky && this.y < surf;
    const a0 = mag > 0.3 ? Math.atan2(ay, ax) : hov ? (this.face > 0 ? 0.75 : Math.PI - 0.75) : this.face > 0 ? this.ang * 0.6 : Math.PI - this.ang * 0.6, cone = hov ? 1.25 : 0.62; let a = a0, bd = 1e9;
    for (const o of this.targets(env)) { const dx = o.x - this.x, dy = o.y - this.y, d = Math.hypot(dx, dy); if (d > 330 || d < 8) continue; const q = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - a0), Math.cos(Math.atan2(dy, dx) - a0))); if (q < cone && d * (1 + q) < bd) { bd = d * (1 + q); a = Math.atan2(dy + (o.vy || 0) * (d / G.sp) * 0.7, dx + (o.vx || 0) * (d / G.sp) * 0.7); } }
    const add = (b) => this.shots.push({ id: (this.sid = (this.sid + 1) % 1000), k, x: this.x + Math.cos(b) * (this.rad + 6), y: this.y + Math.sin(b) * (this.rad * 0.6), vx: Math.cos(b) * G.sp + this.vx * 0.25, vy: Math.sin(b) * G.sp, life: Math.round(G.life * (this.char === 6 ? 1.4 : 1)) });
    if (k === SHOT.FROST) for (const d of [-0.2, 0, 0.2]) add(a + d); else add(a);
    this.fireCd = G.cd; this.puffT = 10; env.sfx(['shoot', 'zap', 'torp', 'frost', 'torp'][k]); if (this.weapon && --this.ammo <= 0) { this.weapon = 0; env.sfx('shrink'); }
  }
  stepShots(env) {
    if (!this.shots.length) return; const L = env.L, T = this.targets(env);
    for (const s of this.shots) { const G = GUN[s.k]; s.life--;
      if (s.k === SHOT.TORP) { let b = null, bd = 340; for (const o of T) { const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < bd) { bd = d; b = o; } } if (b) { const a = Math.atan2(b.y - s.y, b.x - s.x); s.vx += (Math.cos(a) * 5.4 - s.vx) * 0.12; s.vy += (Math.sin(a) * 5.4 - s.vy) * 0.12; } }
      s.x += s.vx; s.y += s.vy; if (L.blocked(s.x, s.y, 3)) { s.life = 0; env.fx('pop2', s.x, s.y, s.k); continue; }
      for (const e of env.enemies) { if (e.st === 3 || e.st === 4 || (e.type === E.EEL && e.st === 1)) continue; const big = SIZE[e.type] + G.r + (e.type === E.PUFF && e.st === 1 ? 7 : 0); if (Math.abs(e.x - s.x) > big) continue; if (e.type === E.TENT ? e.st !== 2 || (e.dir > 0 ? s.y < e.y - 235 : s.y > e.y + 235) : Math.hypot(e.x - s.x, e.y - s.y) > big) continue; env.emit('hit', e.id, G.dmg, s.k, Math.round(s.x), Math.round(s.y)); s.life = 0; env.fx('pop2', s.x, s.y, s.k); env.sfx('hit2'); break; }
      if (s.life > 0 && env.elim) for (const o of env.others) if (o.state === 'play' && Math.hypot(o.x - s.x, o.y - s.y) < 16) { s.life = Math.min(s.life, 5); break; } }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  // ------------------------------------------------------------ power-ups and getting hit
  grant(k, env) {
    this.power = 'big'; this.growT = 24;
    if (k === P.TURBO) this.turbo = 1500; else if (k <= P.ORCA) { this.ride = k; this.rideT = LASTS[k] || 0; this.armor = ARMOR[k]; if (k === P.ORCA) env.sfx('orca'); }
    else if (k === P.STORM) { this.weapon = SHOT.STORM; this.ammo = 30; } else if (k === P.TORP) { this.weapon = SHOT.TORP; this.ammo = 18; } else if (k === P.FROST) { this.weapon = SHOT.FROST; this.ammo = 26; } else if (k === P.SHIELD) this.shield = 3; else if (k === P.HEART && env.elim) this.left++;
    env.sfx(k === P.HEART ? 'leaf' : k <= P.ORCA && k ? 'mega' : 'power');
  }
  dismount(env) { if (this.ride) { env.fx('wreck', this.x, this.y); this.ride = 0; this.rideT = 0; this.armor = 0; } }
  hurt(env, why, by) {
    if (this.inv > 0 || this.ride === P.ORCA || this.state !== 'play' || this.fly) return; const safe = this.char === 3 ? 1.6 : 1; env.buzz && env.buzz(50); env.fx('hurt', this.x, this.y); env.sfx('hurt');
    if (this.shield > 0) { this.shield--; this.inv = Math.round(60 * safe); return; } if (this.ride) { this.inv = Math.round(75 * safe); if (--this.armor <= 0) { this.dismount(env); env.sfx('break'); } return; }
    if (this.power === 'big') { this.power = 'small'; this.weapon = 0; this.inv = Math.round(110 * safe); return; } this.toBubble(env, why, by);
  }
  toBubble(env, why = 'self', by) {
    if (this.state !== 'play') return; Object.assign(this, { state: 'bubble', power: 'small', ride: 0, rideT: 0, weapon: 0, shield: 0, turbo: 0, boost: 0, bubbleT: 0, dashT: 0, frozen: 0, fly: 0, vx: 0, vy: -1.2, anim: 'bubble', shots: [], boostT: 0 }); if (env.elim) this.left--;
    env.sfx('bubble'); env.emit('bubble', why, by ?? -1); env.buzz && env.buzz([80, 40, 80]);
  }
  stepBubble(inp, env) {
    this.bubbleT++; this.boost *= 0.965; if (this.wobbleT > 0) this.wobbleT--; const tap = (inp.a && !this.prevA) || (inp.b && !this.prevB), z = this.char === 9 ? 1.7 : 1;
    if (inp.shake || tap) { this.boost = Math.min(inp.shake ? 5 : 3.4, this.boost + (inp.shake ? 1 + inp.shake * 0.5 : 0.6)); this.wobbleT = 14; env.sfx('wobble'); }
    if (env.elim) { // no rescue here: shake to pop sooner, unless that was your last bubble
      this.vx *= 0.96; this.vy = this.vy * 0.95 - 0.02; this.x += this.vx; this.y = Math.max(40, this.y + this.vy); env.L.push(this, 12); this.pop = (this.pop || 0) + 1 + this.boost * 0.7; if (this.bubbleT === 1) this.pop = 0;
      if (this.left <= 0) { if (this.bubbleT > 70) { this.state = 'out'; env.sfx('pop'); env.fx('pop', this.x, this.y); } return; } if (this.pop > 130) { const td = tideX(env.t); if (this.x < td + 260) { this.x = td + 620; this.y = env.L.midAt(this.x); } this.release(env, this.pid); this.inv = 170; } return;
    }
    let best = null, bd = 1e9; for (const o of env.others) if (o.state === 'play') { const d = Math.hypot(o.x - this.x, o.y - this.y); if (d < bd) { bd = d; best = o; } }
    let gx = 0, gy = 0; if (best) { const sp = (0.5 + Math.min(11, bd / 110) + this.boost) * z, n = Math.max(bd, 1); gx = ((best.x - this.x) / n) * sp; gy = ((best.y - this.y) / n) * sp; if (Math.abs(best.x - this.x) > 4) this.face = best.x > this.x ? 1 : -1; }
    this.vx += (gx - this.vx) * 0.09; this.vy += (gy + Math.sin(this.bubbleT / 22) * 0.35 - this.vy) * 0.09; this.x = clamp(this.x + this.vx, 14, env.L.pxw - 14); this.y = clamp(this.y + this.vy, 30, 1020); if (this.bubbleT < 50) return;
    for (const o of env.others) { if (o.state !== 'play') continue; if (Math.hypot(o.x - this.x, o.y - this.y) < 28 || (o.shots || []).some((s) => Math.hypot(s.x - this.x, s.y - this.y) < 20)) { if (env.L.blocked(this.x, this.y, 9)) { this.x = o.x; this.y = o.y; } this.release(env, o.pid); return; } }
  }
  release(env, by) { this.state = 'play'; this.power = env.elim ? 'big' : 'small'; this.inv = this.char === 3 ? 200 : 150; this.vx = 0; this.vy = -1; this.anim = 'swim'; this.wasDry = false; env.sfx('pop'); env.fx('pop', this.x, this.y); env.emit('freed', by); env.buzz && env.buzz(30); }
  stepGoal(env) { this.goalT++; const G = env.L.def.goal, tx = G.x + 84 + this.pid * 22, y = env.L.surf(this.x, env.t) - 12; this.face = 1; this.ang *= 0.8; if (this.state === 'goal') { this.x += (tx - this.x) * 0.04 + 0.3; this.y += (y - this.y) * 0.08; this.anim = 'swim'; if (this.x >= tx - 1) { this.x = tx; this.state = 'done'; this.anim = 'cheer'; this.animT = 0; } } else { this.y += (y - this.y) * 0.2; this.anim = 'cheer'; } }
  // Knocked out: ride along with whoever is still in it
  watch(env) { const l = env.others.filter((o) => o.state === 'play' || o.state === 'bubble'); let w = l.find((o) => o.pid === this.eye); if (!w) { w = l.sort((a, b) => b.x - a.x)[0]; this.eye = w ? w.pid : -1; } if (w) { this.x = w.x; this.y = w.y; } this.vx = this.vy = 0; }

  pack2() { const q = []; for (const s of this.shots.slice(0, 9)) q.push(s.id, s.k, Math.round(s.x), Math.round(s.y), Math.round(Math.atan2(s.vy, s.vx) * 50)); return [this.ride, Math.round(this.ang * 50), this.weapon, this.shield, (this.turbo ? 1 : 0) | (this.dashT ? 2 : 0) | (this.frozen ? 4 : 0) | (this.boostT ? 8 : 0) | (this.diving ? 16 : 0) | (this.rideT && this.rideT < 180 ? 32 : 0), q]; }
}
export function unpack2(o, a) { if (!Array.isArray(a) || !Array.isArray(a[5])) return o; const n = (v) => +v || 0, f = n(a[4]); o.ride = clamp(n(a[0]), 0, 4); o.ang = n(a[1]) / 50; o.weapon = clamp(n(a[2]), 0, 3); o.shield = clamp(n(a[3]), 0, 3); o.turbo = f & 1; o.dash = f & 2; o.frozen = f & 4; o.boostT = f & 8; o.diving = f & 16; o.ending = f & 32; o.shots = []; for (let i = 0; i + 4 < a[5].length && i < 45; i += 5) o.shots.push({ id: n(a[5][i]), k: clamp(n(a[5][i + 1]), 0, 4), x: n(a[5][i + 2]), y: n(a[5][i + 3]), a: n(a[5][i + 4]) / 50 }); return o; }
export const podKind = (p, t) => p.kinds[Math.floor(t / 100) % p.kinds.length];
