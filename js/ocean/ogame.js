// What each phone runs in the sea: its own diver, a smoothed view of everyone else, the camera, and all the visual feedback.
import { ENEMY, CHARS, clamp, lerp } from '../const.js';
import { LEVELS } from '../levels.js';
import { Game } from '../game.js';
import { packPlayer, unpackPlayer } from '../wire.js';
import { SeaLevel, seaDef, SEA, E, P, PNAMES, tideX } from './omap.js';
import { SeaWorld } from './oworld.js';
import { Diver, unpack2, SIZE } from './diver.js';

export const OVH = 268; // how much sea fits on screen, top to bottom
const rnd = (n) => (Math.random() * 2 - 1) * n, CROWNS = 'a Golden Crown';

export class SeaGame extends Game {
  start(m) {
    this.sea = !!LEVELS[m.lvl].ocean; if (!this.sea) return super.start(m);
    this.run = m.run; this.lvl = m.lvl; this.def = seaDef(); this.L = new SeaLevel(this.def); this.elim = !!m.elim; this.outs = new Set(); SeaWorld.unpack(this.L, m.d || {});
    const me = this.me = new Diver(this.pid, this.info(this.pid).char); me.reset(m.x, m.y); me.left = m.left | 0;
    this.t = m.t; this.snaps = []; this.enemies = []; this.items = []; this.others = []; this.gold = [...m.gold]; this.cp = m.cp; this.cpT = 0; this.hud = { lives: m.lives, coins: m.coins, last: -1, scores: {} };
    this.parts = []; this.toasts = []; this.shake = 0; this.wipe = null; this.ended = null; this.boss = null; this.mega = null; this.flash = 0; this.bumps = new Map(); this.springs = new Map(); this.zaps = []; this.card = null; this.zoneI = -1; this.gateFx = new Map();
    this.evq = []; this.seq = 0; this.lastSnap = performance.now(); this.intro = 0; this.spectate = 0; this.zoom = 1; this.camX = m.x - this.vw * 0.4; this.camY = m.y - OVH / 2; this.active = true; this.env = this.mkEnv();
    if (m.late && !this.elim) { me.toBubble({ ...this.env, sfx() {}, emit() {}, buzz: null }, 'late'); me.bubbleT = 20; } else if (this.elim) { if (me.left <= 0) me.state = 'out'; else me.inv = 200; }
    this.io.phase('play', m); this.musicNow = this.theme(); this.io.music(this.musicNow);
  }
  mkEnv() { const g = this, e = super.mkEnv(); return Object.defineProperties(e, { cp: { get: () => g.cp }, elim: { get: () => g.elim }, boss: { get: () => g.boss }, lead: { get: () => (g.elim || !g.sea ? 0 : g.others.reduce((a, o) => (o.state === 'play' ? Math.max(a, o.x) : a), 0)) }, toast: { value: (k) => g.toast(`${PNAMES[k][0]}! ${PNAMES[k][1]}`, g.me.char) } }); }
  theme() { const z = this.L.zoneAt(this.me.x).i; return this.boss && this.boss.awake && this.boss.hp > 0 ? 'kraken' : this.mega && this.mega.st !== 4 ? 'chase' : ['bay', 'reef', 'reef', 'deep', 'neon', 'deep', 'chase0', 'deep', 'bay', 'reef', 'reef', 'deep'][z]; }

  snap(m) {
    if (!this.sea) return super.snap(m); if (!this.active || m.run !== this.run) return; super.snap({ ...m, p: [] }); const s = this.snaps[this.snaps.length - 1]; if (!s || s.t !== m.t) return;
    for (const a of m.p) { const u = unpackPlayer(a, unpack2); if (u && u.pid !== this.pid && u.shots) s.p.set(u.pid, u); }
  }
  interpolate() {
    if (!this.sea) return super.interpolate(); const S = this.snaps; if (!S.length) return; const rt = this.t - (this.isHost ? 3 : 7); let a = S[0], b = S[S.length - 1]; for (let i = S.length - 1; i > 0; i--) if (S[i - 1].t <= rt) { a = S[i - 1]; b = S[i]; break; }
    const k = b.t === a.t ? 1 : clamp((rt - a.t) / (b.t - a.t), 0, 1.35), mix = (p, q) => (Math.abs(q - p) > 160 ? q : p + (q - p) * k), out = [];
    for (const [pid, q] of b.p) {
      const p = a.p.get(pid) || q, prev = this.others.find((o) => o.pid === pid), o = { ...q, x: mix(p.x, q.x), y: mix(p.y, q.y), ang: p.ang + (q.ang - p.ang) * Math.min(1, k), char: this.info(pid).char, animT: prev && prev.anim === q.anim ? prev.animT + 1 : 0, growT: prev ? prev.growT : 0 };
      o.shots = q.shots.map((s) => { const r = p.shots.find((w) => w.id === s.id); return r ? { ...s, x: mix(r.x, s.x), y: mix(r.y, s.y) } : s; }); if (prev && q.shots.some((s) => !prev.shots.some((w) => w.id === s.id))) this.sfxAt('shoot', o.x); out.push(o);
    }
    this.others = out; const en = []; this.mega = null;
    for (const [id, q] of b.e) { const p = a.e.get(id) || q, e = { id, type: q[1], x: mix(p[2], q[2]), y: mix(p[3], q[3]), vx: b.t > a.t ? (q[2] - p[2]) / (b.t - a.t) : 0, vy: b.t > a.t ? (q[3] - p[3]) / (b.t - a.t) : 0, st: q[4], dir: q[5], fz: q[6] }; if (e.type === E.KRAKEN) { e.hp = q[7]; e.max = q[8]; e.awake = q[9]; this.boss = e; } if (e.type === E.MEGA) this.mega = e; en.push(e); }
    this.enemies = en;
  }

  step(inp) {
    if (!this.sea) return super.step(inp); this.time++; if (!this.active) return; const d = this.drift || 0; this.drift = d * 0.9; this.t += Math.abs(d) < 0.6 ? 1 : 1 + clamp(d * 0.06, -0.4, 0.4); if (this.isHost) this.t = Math.round(this.t); this.interpolate(); const me = this.me;
    if (!this.wipe) me.step(inp, this.env); else this.wipe.t++; if (inp.bubble && !this.elim && this.players.length > 1 && me.state === 'play') me.toBubble(this.env); this.eye(inp);
    this.seq++; if (this.evq.length) { this.io.send({ k: 'e', run: this.run, e: this.evq }); this.evq = []; } if (this.seq % 2 === 0) this.io.sendFast({ k: 'p', run: this.run, q: this.seq, s: packPlayer(me) });
    const want = this.wipe || this.ended ? null : me.ride === P.ORCA ? 'band' : this.theme(); if (want !== this.musicNow) { this.musicNow = want; this.io.music(want); }
    const z = this.L.zoneAt(me.x); if (z.i !== this.zoneI && me.state !== 'bubble') { this.zoneI = z.i; this.card = { z, t: 0 }; } if (this.card && ++this.card.t > 210) this.card = null;
    this.camera(); this.updateParts();
  }

  camera() {
    if (!this.sea) return super.camera(); const m = this.me, sp = Math.hypot(m.vx, m.vy); let fx = m.x + clamp(m.vx * 17, -90, 120) + m.face * 14, fy = m.y + clamp(m.vy * 8, -46, 60), z = 1 + clamp((sp - 3) * 0.05, 0, 0.2); if (m.state === 'bubble' || m.state === 'out') { fx = m.x; fy = m.y; z = 1; }
    if (m.state === 'done') { const o = this.others.filter((p) => p.state === 'play').sort((a, b) => b.x - a.x)[0]; if (o) { fx = o.x; fy = o.y; } }
    if (m.ride === P.FLY && m.state === 'play') { fy += 34; z = 1.12; } if (this.mega && this.mega.st !== 4 && m.x - this.mega.x < 520 && m.x > this.mega.x) { fx -= 36; z = 1.14; }
    if (this.boss && this.boss.awake && this.boss.hp > 0 && m.x > this.def.boss.x0) { fx = lerp(fx, this.boss.x, 0.42); fy = lerp(fy, this.boss.y - 20, 0.42); z = 1.36; }
    this.zoom += (z - this.zoom) * 0.03; const vh = OVH * this.zoom, vw = this.vw * (vh / OVH); this.vv = [vw, vh]; let tx = fx - vw * 0.46, ty = fy - vh * 0.5; tx = clamp(tx, 0, this.L.pxw - vw); ty = clamp(ty, -10, 1080 - vh); const far = Math.abs(tx - this.camX) > 700; this.camX = far ? tx : this.camX + (tx - this.camX) * 0.12; this.camY = far ? ty : this.camY + (ty - this.camY) * 0.1; if (this.shake > 0) this.shake *= 0.9;
  }
  sfxAt(n, x, arg) { if (!this.sea) return super.sfxAt(n, x, arg); const d = Math.abs(x - this.me.x); if (d < 420) this.io.sfx(n, clamp(1.05 - d / 420, 0.12, 0.8), arg); }

  // ------------------------------------------------------------ bubbles, spray and sparks
  updateParts() {
    if (!this.sea) return super.updateParts();
    for (const p of this.parts) { p.life--; p.x += p.vx; p.y += p.vy; p.vy += p.g; if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; } if (p.type === 'bub' && this.L.sky(p.x) && p.y < this.L.surf(p.x, this.t)) p.life = 0; if (p.type === 'splash' && p.vy > 0 && p.y > this.L.surf(p.x, this.t) + 3) p.life = 0; } this.parts = this.parts.filter((p) => p.life > 0);
    for (const z of this.zaps) z.life--; this.zaps = this.zaps.filter((z) => z.life > 0); for (const t of this.toasts) t.life--; this.toasts = this.toasts.filter((t) => t.life > 0); if (this.flash > 0) this.flash--; if (this.cpT > 0) this.cpT--; for (const [k, v] of this.gateFx) if (v > 90) this.gateFx.delete(k); else this.gateFx.set(k, v + 1);
    if (this.time % 2) return; const [vw] = this.vv || [500];
    for (const p of [this.me, ...this.others]) { if (p.state !== 'play' || Math.abs(p.x - this.camX - vw / 2) > vw * 0.7) continue; const surf = this.L.sky(p.x) ? this.L.surf(p.x, this.t) : -999, wet = p.y > surf, sp = Math.hypot(p.vx, p.vy), bx = p.x - p.face * 14;
      if (wet && (p.boostT || p.dash || p.dashT || p.turbo || p.ride)) { if (sp > 1.4) this.part({ type: 'bub', x: bx + rnd(4), y: p.y + rnd(6), vx: -p.vx * 0.12 + rnd(0.4), vy: -0.4 + rnd(0.4), life: 26 + Math.random() * 20, r: 1.2 + Math.random() * 2.6, drag: 0.97 }); } else if (wet && this.time % 26 === 0) this.part({ type: 'bub', x: p.x + p.face * 5, y: p.y - 6, vx: rnd(0.2), vy: -0.7, life: 70, r: 1 + Math.random() * 1.6 });
      if (p.ride === P.FLY && !wet) for (let i = 0; i < 3; i++) this.part({ type: 'jetw', x: p.x + rnd(5), y: p.y + 16, vx: rnd(0.5) - p.vx * 0.1, vy: 4 + Math.random() * 2, g: 0.1, life: 18, r: 1.8 + Math.random() * 1.6 }); if (p.ride === P.SKI && Math.abs(p.y - surf + 7) < 7 && Math.abs(p.vx) > 1.2) for (let i = 0; i < 3; i++) this.part({ type: 'splash', x: p.x - p.face * (12 + Math.random() * 6), y: surf - 2, vx: -p.vx * (0.1 + Math.random() * 0.25), vy: -1.2 - Math.random() * 2.2, g: 0.13, life: 32, r: 1.2 + Math.random() * 1.6 });
      if (p.ride === P.CAR) this.part({ type: 'neon', x: p.x - p.face * 17, y: p.y + 2, vx: 0, vy: 0, life: 14, r: 4, c: CHARS[p.char].color }); }
    for (const v of this.def.vents) if (Math.abs(v.x - this.me.x) < 420 && Math.random() < 0.3) this.part({ type: 'bub', x: v.x + rnd(5), y: v.y - 6, vx: rnd(0.2), vy: -1, life: 60, r: 1 + Math.random() * 2 });
  }
  localFx(n, x, y, a, b) {
    if (!this.sea) return super.localFx(n, x, y); const bubs = (k, s, r = 2.4) => this.burst('bub', x, y, k, s, { life: 34, r });
    switch (n) {
      case 'splash': { const k = clamp(a || 3, 1, 8); for (let i = 0; i < 7 + k * 3; i++) this.part({ type: 'splash', x: x + rnd(8), y: y - 1, vx: rnd(0.5 + k * 0.24), vy: -(1 + Math.random() * (1.6 + k * 0.62)), g: 0.14, life: 46, r: 1 + Math.random() * 2 }); this.part({ type: 'ringw', x, y, life: 26, r: 12 + k * 3 }); break; }
      case 'spray': break; case 'dash': bubs(9, 1.4); this.part({ type: 'ringout', x, y, life: 14, r: 13, c: '#d6f7ff' }); break;
      case 'spark': this.burst('star', x, y, 5, 1.4, { c: '#ffe48a', r: 1.6, life: 18 }); break; case 'puff': bubs(9, 1.5, 3); this.burst('star', x, y, 4, 1.8, { c: '#fff', r: 1.6, life: 14 }); break;
      case 'pop2': this.burst('star', x, y, 5, 1.7, { c: ['#9ff0ff', '#c9a8ff', '#ffc46a', '#dffaff', '#ffc46a'][a] || '#fff', r: 1.8, life: 16 }); bubs(4, 1); break; case 'ring': this.part({ type: 'ringout', x, y, life: 20, r: 30, c: '#8ff7ff' }); this.shake = Math.max(this.shake, 1.5); break;
      case 'hurt': this.shake = 7; this.flash = 8; this.burst('star', x, y, 10, 2.2, { c: '#ff7a6a' }); bubs(12, 2, 3); break; case 'boing': case 'blow': bubs(18, 2.6, 4); if (n === 'blow') this.shake = 10; break; case 'wreck': bubs(18, 2.4, 4); this.burst('bit', x, y, 10, 2.6, { g: 0.06, life: 50, r: 2.4, c: CHARS[this.me.char].color }); this.shake = 6; break;
      case 'boom': this.shake = Math.max(this.shake, clamp(12 - Math.abs(x - this.me.x) / 40, 0, 11)); this.part({ type: 'flashb', x, y, life: 12, r: 50 }); this.part({ type: 'ringout', x, y, life: 22, r: 48, c: '#fff2b0' }); this.burst('fire', x, y, 14, 3.4, { life: 26, r: 6 }); bubs(22, 3.4, 5); break;
      default: super.localFx(n, x, y);
    }
  }
  fxIn(f) {
    if (!this.sea) return super.fxIn(f); const [k, a, b, c, d] = f, me = this.pid, D = this.def, L = this.L;
    switch (k) {
      case 'oc': if (b !== me && D.coins[a]) { L.coins[a] = 1; this.localFx('spark', D.coins[a][0], D.coins[a][1]); this.sfxAt('coin', D.coins[a][0]); } break;
      case 'op': { L.pearls[a] = 1; const p = D.pearls[a], g = p.g, tot = D.pearls.filter((q) => q.g === g).length, n = D.pearls.filter((q, i) => q.g === g && L.pearls[i]).length; this.localFx('goldget', p.x, p.y); if (b !== me) this.sfx('gold'); this.toast(n < tot ? `${this.info(b).name} found a pearl! ${tot - n} to go` : `${this.info(b).name} found the last pearl!`, this.info(b).char); break; }
      case 'ogate': L.open.add(a); this.gateFx.set(a, 0); this.sfx('gate'); this.shake = 6; if (a < 90) this.toast('The gate is open!'); break;
      case 'g': { const who = this.info(a); if (d) L.pods[c] = d; if (a === me) { this.me.grant(b, this.env); this.toast(`${PNAMES[b][0]}! ${PNAMES[b][1]}`, who.char); this.part({ type: 'ringout', x: this.me.x, y: this.me.y, life: 22, r: 24, c: '#fff' }); this.io.buzz(25); } else { const o = this.others.find((p) => p.pid === a); if (o) { o.growT = 20; this.sfxAt('power', o.x); } } break; }
      case 'cp': this.cp = a; this.cpT = 60; this.sfx('checkpoint'); this.toast('Checkpoint!'); this.localFx('goldget', D.cps[a].x, D.cps[a].y); break;
      case 'gold': { const g = D.gold[a]; if (b !== me) { this.gold[a] = 1; this.localFx('goldget', g.x, g.y); this.sfx('gold'); } this.toast(`${this.info(b).name} found ${CROWNS}!`, this.info(b).char); break; }
      case 'osnd': this.sfxAt(a, b); break; case 'okill': this.burst('bub', a, b, 14, 2, { life: 40, r: 3.4 }); this.burst('star', a, b, 6, 2, { c: '#fff2b0' }); this.sfxAt(c === E.KRAKEN ? 'bossdead' : 'kick', a); break; case 'k': this.burst('bub', a, b, 5, 1.2, { life: 24 }); break;
      case 'ohurt': this.burst('star', a + rnd(8), b + rnd(8), 4, 1.8, { c: c ? '#ffe07a' : '#fff', life: 14 }); if (c) this.sfxAt('bosshit', a); break; case 'oboom': this.localFx('boom', a, b); this.sfxAt('boom', a); if (Math.hypot(a - this.me.x, b - this.me.y) < 48 + this.me.rad && this.me.state === 'play') this.me.hurt(this.env, 'boom'); break;
      case 'ozap': this.zaps.push({ x0: a, y0: b, x1: c, y1: d, life: 16 }); this.sfxAt('zap', a); break; case 'otent': this.shake = Math.max(this.shake, 4); this.sfxAt('slam', a); this.burst('bub', a, b, 14, 2.4, { life: 34, r: 4 }); break;
      case 'omega': this.card = { txt: 'SWIM!', sub: 'Do not look back', t: 0 }; this.sfx('roar'); this.shake = 14; this.io.buzz([80, 60, 160]); break; case 'omegaend': this.toast('It got stuck! You are safe'); this.sfx('goalfar'); this.shake = 12; break;
      case 'oboss': this.card = { txt: 'The Kraken', sub: 'Shoot its eye when it opens!', t: 0 }; this.sfx('roar'); this.shake = 14; break; case 'okraken': this.shake = 18; this.flash = 14; this.sfx('bossdead'); this.burst('bub', a, b, 40, 4, { life: 70, r: 6 }); this.burst('star', a, b, 24, 4, { c: '#ffe07a', life: 50 }); this.toast('The Kraken is beaten! Swim for the surface!'); break;
      case 'bb': { if (this.elim) { this.popped(a, c); break; } const o = this.others.find((p) => p.pid === a); if (a !== me && b !== 'late') this.toast(`${this.info(a).name} is in a bubble. Go pop it!`, this.info(a).char); if (a !== me && o) this.sfx('bubble'); break; }
      case 'goal': this.toast(a === me ? 'You made it to the beach party!' : `${this.info(a).name} reached the beach!`, this.info(a).char); if (a !== me) this.sfx('goalfar'); this.burst('star', D.goal.x + 60, SEA - 60, 24, 3, { c: CHARS[this.info(a).char].color, life: 50 }); break;
      default: super.fxIn(f);
    }
  }
}
export { SIZE, tideX };
