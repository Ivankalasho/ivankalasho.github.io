// What each phone runs: its own player, a smoothed view of everyone else, and all the visual feedback.
import { T, TILE, VH, ENEMY, ES, ITEM_NAMES, CHARS, clamp, lerp } from './const.js';
import { LEVELS } from './levels.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { packPlayer, unpackPlayer } from './wire.js';

export class Game {
  // io: { send(m), sendFast(m), sfx(name,vol,arg), music(name), buzz(p), phase(name,data) }
  constructor(io) {
    this.io = io; this.pid = -1; this.players = []; this.map = null; this.isHost = false;
    this.active = false; this.vw = 480; this.time = 0;
  }
  info(pid) { return this.players.find((p) => p.pid === pid) || { pid, name: '?', char: 0 }; }

  msg(m) {
    switch (m.k) {
      case 'welcome': this.pid = m.pid; this.code = m.code; this.io.phase('welcome', m); break;
      case 'full': this.io.phase('full'); break;
      case 'lobby': this.players = m.ps; if (this.me) this.me.char = this.info(this.pid).char; this.io.phase('lobby', m); break;
      case 'map': this.map = m; if (m.phase === 'map') { this.active = false; } this.io.phase('map', m); break;
      case 'start': this.start(m); break;
      case 's': this.snap(m); break;
      case 'fx': if (this.active && m.run === this.run) for (const f of m.f) this.fxIn(f); break;
      case 'wipe': if (this.active) { this.wipe = { t: 0, lives: m.lives }; this.io.music(null); this.sfx('lose'); } break;
      case 'end': this.ended = m; this.io.phase('end', m); break;
    }
  }

  start(m) {
    this.run = m.run; this.lvl = m.lvl; this.def = LEVELS[m.lvl]; this.L = new Level(this.def);
    for (const [k, v] of m.d) this.L.set(k % this.L.w, Math.floor(k / this.L.w), v);
    this.me = new Player(this.pid, this.info(this.pid).char);
    this.me.power = 'small'; this.me.reset(m.x, m.y);
    this.t = m.t; this.snaps = []; this.enemies = []; this.items = []; this.others = [];
    this.gold = [...m.gold]; this.cp = m.cp; this.cpT = 0; this.hud = { lives: m.lives, coins: m.coins, last: -1, scores: {} };
    this.parts = []; this.bumps = new Map(); this.toasts = []; this.springs = new Map(); this.shake = 0; this.wipe = null; this.ended = null; this.boss = null; this.flash = 0;
    this.evq = []; this.seq = 0; this.lastSnap = performance.now(); this.intro = m.cp || m.late ? 0 : 150; this.spectate = 0;
    this.camX = clamp(m.x - this.vw * 0.4, 0, Math.max(0, this.L.pxw - this.vw));
    this.active = true; this.env = this.mkEnv(); this.elim = !!m.elim; this.outs = new Set(); this.me.left = m.left | 0; if (this.me.char === 8) this.me.power = 'big';
    if (this.elim) { if (this.me.left <= 0) this.me.state = 'out'; else { this.me.power = 'big'; this.me.inv = 150; } } else if (m.late) { this.me.toBubble({ ...this.env, sfx() {}, emit() {}, buzz: null }, 'late'); this.me.bubbleT = 20; }
    this.io.phase('play', m);
    this.io.music(this.def.theme);
    this.musicNow = this.def.theme;
  }

  mkEnv() {
    const g = this;
    return {
      get L() { return g.L; }, get t() { return g.t; }, get enemies() { return g.enemies; }, get items() { return g.items; }, get others() { return g.others; }, get goldTaken() { return g.gold; }, get elim() { return g.elim; },
      emit: (...ev) => g.evq.push(ev),
      sfx: (n, a) => g.sfx(n, a),
      buzz: (p) => g.io.buzz(p),
      fx: (n, ...a) => g.localFx(n, ...a),
    };
  }
  sfx(n, arg) { this.io.sfx(n, 1, arg); }
  sfxAt(n, x, arg) { const d = Math.abs(x - (this.camX + this.vw / 2)); if (d < this.vw * 0.75) this.io.sfx(n, clamp(1.1 - d / (this.vw * 0.75), 0.15, 0.8), arg); }

  snap(m) {
    if (!this.active || m.run !== this.run) return;
    const last = this.snaps[this.snaps.length - 1];
    if (last && m.t <= last.t) return;
    const s = { t: m.t, p: new Map(), e: new Map(), i: m.i };
    for (const a of m.p) { const u = unpackPlayer(a); if (u && u.pid !== this.pid) s.p.set(u.pid, u); }
    for (const e of m.e) s.e.set(e[0], e);
    this.snaps.push(s); if (this.snaps.length > 14) this.snaps.shift();
    this.hud.lives = m.h[0]; this.hud.coins = m.h[1];
    if (m.h[2] > 0 && m.h[2] <= 5 && m.h[2] !== this.hud.last) this.sfx('tick');
    this.hud.last = m.h[2];
    for (const [pid, sc] of m.sc) this.hud.scores[pid] = sc;
    this.lastSnap = performance.now();
    const target = m.t + (this.isHost ? 0 : 3), d = target - this.t;
    if (Math.abs(d) > 40 || this.snaps.length === 1) this.t = target; else this.drift = d;
  }

  // Blend the two snapshots around "now minus a little" so everything glides.
  interpolate() {
    const S = this.snaps; if (!S.length) return;
    const rt = this.t - (this.isHost ? 3 : 7);
    let a = S[0], b = S[S.length - 1];
    for (let i = S.length - 1; i > 0; i--) if (S[i - 1].t <= rt) { a = S[i - 1]; b = S[i]; break; }
    const k = b.t === a.t ? 1 : clamp((rt - a.t) / (b.t - a.t), 0, 1.35);
    const mix = (p, q) => (Math.abs(q - p) > 90 ? q : p + (q - p) * k);
    const out = [];
    for (const [pid, q] of b.p) {
      const p = a.p.get(pid) || q, prev = this.others.find((o) => o.pid === pid);
      const o = { ...q, x: mix(p.x, q.x), y: mix(p.y, q.y), char: this.info(pid).char, animT: prev && prev.anim === q.anim ? prev.animT + 1 : 0, growT: prev ? prev.growT : 0 };
      o.rings = q.rings.map((r, i) => (p.rings[i] && Math.abs(p.rings[i].x - r.x) < 40 ? { x: mix(p.rings[i].x, r.x), y: mix(p.rings[i].y, r.y), r: r.r } : r));
      out.push(o);
    }
    this.others = out;
    const en = [];
    for (const [id, q] of b.e) {
      const p = a.e.get(id) || q;
      const e = { id, type: q[1], x: mix(p[2], q[2]), y: mix(p[3], q[3]), st: q[4], dir: q[5] };
      e.hid = e.type === ENEMY.WORM && e.st === ES.SHELL;
      if (e.type === ENEMY.BOSS) { e.hp = q[6]; e.max = q[7]; e.awake = q[8]; this.boss = e; }
      en.push(e);
    }
    this.enemies = en;
    const pi = new Map(a.i.map((i) => [i[0], i]));
    this.items = b.i.map((q) => { const p = pi.get(q[0]) || q; return { id: q[0], kind: q[1], x: mix(p[2], q[2]), y: mix(p[3], q[3]), st: q[4] }; });
  }

  step(inp) {
    this.time++;
    if (!this.active) return;
    const d = this.drift || 0; this.drift = d * 0.9;
    this.t += Math.abs(d) < 0.6 ? 1 : 1 + clamp(d * 0.06, -0.4, 0.4);
    if (this.isHost) this.t = Math.round(this.t);
    this.interpolate();
    if (this.intro > 0) this.intro--;
    if (!this.wipe) this.me.step(inp, this.env); else this.wipe.t++;
    if (inp.bubble && !this.elim && this.players.length > 1 && this.me.state === 'play' && this.me.ground) this.me.toBubble(this.env); this.eye(inp);

    // Tell the host
    this.seq++;
    if (this.evq.length) { this.io.send({ k: 'e', run: this.run, e: this.evq }); this.evq = []; }
    if (this.seq % 2 === 0) this.io.sendFast({ k: 'p', run: this.run, q: this.seq, s: packPlayer(this.me) });

    // Music follows the mood
    const want = this.wipe || this.ended ? null : this.me.star > 60 || this.me.mega > 60 ? 'band' : this.boss && this.boss.awake && this.boss.hp > 0 ? 'boss' : this.def.theme;
    if (want !== this.musicNow) { this.musicNow = want; this.io.music(want); }

    this.camera();
    this.updateParts();
  }

  // Knocked out: the buttons flick between whoever is still in it
  eye(inp) { if (this.me.state === 'out' && ((inp.a && !this.pa) || (inp.b && !this.pb))) { const l = this.others.filter((o) => o.state === 'play' || o.state === 'bubble').sort((a, b) => a.pid - b.pid); if (l.length) this.me.eye = (l.find((o) => o.pid > this.me.eye) || l[0]).pid; } this.pa = inp.a; this.pb = inp.b; }

  camera() {
    const m = this.me; let fx = m.x, look = m.face * 26 + m.vx * 12;
    if (m.state === 'done') { const o = this.others.filter((p) => p.state === 'play').sort((a, b) => b.x - a.x)[0]; this.spectate = o ? Math.min(1, this.spectate + 0.02) : Math.max(0, this.spectate - 0.02); if (o) fx = lerp(fx, o.x, this.spectate); look = -40 * (1 - this.spectate); }
    if (m.state === 'bubble') look = 0;
    this.look = lerp(this.look || 0, look, 0.045);
    let tx = fx + this.look - this.vw * 0.45;
    if (this.boss && this.boss.awake && this.boss.hp > 0) { const B = this.def.boss, cx = (B.x0 + B.x1) / 2 - this.vw / 2; if (m.x > B.x0 - 20) tx = lerp(tx, cx, 0.75); }
    tx = clamp(tx, 0, Math.max(0, this.L.pxw - this.vw));
    this.camX += (tx - this.camX) * 0.13;
    if (Math.abs(tx - this.camX) > 400) this.camX = tx;
    if (this.shake > 0) this.shake *= 0.88;
  }

  // ------------------------------------------------------------ effects
  part(o) { if (this.parts.length < 260) this.parts.push({ vx: 0, vy: 0, g: 0, life: 30, max: o.life || 30, ...o }); }
  updateParts() {
    for (const p of this.parts) { p.life--; p.x += p.vx; p.y += p.vy; p.vy += p.g; if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; } }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const [k, v] of this.bumps) if (v <= 1) this.bumps.delete(k); else this.bumps.set(k, v - 1);
    for (const [k, v] of this.springs) if (v <= 1) this.springs.delete(k); else this.springs.set(k, v - 1);
    for (const t of this.toasts) t.life--; this.toasts = this.toasts.filter((t) => t.life > 0);
    if (this.flash > 0) this.flash--; if (this.cpT > 0) this.cpT--;
    const m = this.me;
    if (this.time % 3 === 0) {
      for (const p of [m, ...this.others]) {
        if (p.state !== 'play' || Math.abs(p.x - this.camX - this.vw / 2) > this.vw) continue;
        const h = p.mega ? 50 : p.power === 'small' ? 15 : 26;
        if (p.jet) for (let i = 0; i < 2; i++) this.part({ type: 'flame', x: p.x + rnd(3), y: p.y + 1, vx: rnd(0.5), vy: 2.2 + Math.random(), life: 14, r: 3 + Math.random() * 2, blue: 1 });
        if (p.star) this.part({ type: 'star', x: p.x + rnd(9), y: p.y - Math.random() * h, vy: -0.4, life: 22, r: 2 + Math.random() * 2, c: '#ffe07a' });
        else if (p.power !== 'small' && this.time % 9 === 0 && p.power !== 'torch') this.part({ type: 'smoke', x: p.x - p.face, y: p.y - h - 3, vx: rnd(0.15) - p.vx * 0.05, vy: -0.45, life: 34, r: 1.6 });
      }
    }
  }
  burst(type, x, y, n, sp, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = sp * (0.4 + Math.random() * 0.8); this.part({ type, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 18 + Math.random() * 16, r: 1.5 + Math.random() * 2.5, drag: 0.94, ...o }); } }

  localFx(n, x, y) {
    if (n === 'dust') this.burst('smoke', x, y - 1, 4, 0.7, { r: 2, life: 16 });
    else if (n === 'spark') this.burst('star', x, y, 6, 1.4, { c: '#ffd34d', r: 1.6, life: 18 });
    else if (n === 'puff') this.burst('smoke', x, y, 9, 1.2, { r: 3 });
    else if (n === 'bump') this.bumps.set(y * 1000 + x, 10);
    else if (n === 'spring') this.springs.set(y * 1000 + x, 14);
    else if (n === 'slam') { this.shake = 5; for (const d of [-1, 1]) for (let i = 0; i < 5; i++) this.part({ type: 'smoke', x: x + d * 4, y: y - 2, vx: d * (0.8 + i * 0.45), vy: -0.2 - Math.random() * 0.4, life: 20 + i * 2, r: 3, drag: 0.93 }); }
    else if (n === 'hurt') { this.shake = 6; this.flash = 8; this.burst('star', x, y, 10, 2, { c: '#ff6a4d' }); }
    else if (n === 'pop') { this.part({ type: 'ringout', x, y, life: 16, r: 14 }); this.burst('drop', x, y, 14, 2.2, { g: 0.08 }); }
    else if (n === 'goldget') { this.part({ type: 'ringout', x, y, life: 24, r: 20, c: '#ffd34d' }); this.burst('star', x, y, 18, 2.4, { c: '#ffd34d', life: 34 }); }
  }
  toast(txt, char) { this.toasts.push({ txt, life: 150, char }); if (this.toasts.length > 3) this.toasts.shift(); }

  fxIn(f) {
    const [k, a, b, c, d] = f, me = this.pid;
    switch (k) {
      case 't': this.L.set(a, b, c); break;
      case 'b': if (c !== me) { this.bumps.set(b * 1000 + a, 10); this.sfxAt('bump', a * 16); } break;
      case 'x': for (let i = 0; i < 6; i++) this.part({ type: 'chip', x: a * 16 + 4 + (i % 2) * 8, y: b * 16 + 4 + (i >> 1) * 4, vx: (i % 2 ? 1 : -1) * (0.6 + Math.random()), vy: -3 + (i >> 1) * 0.8, g: 0.28, life: 50, r: 3.4, rot: Math.random() * 6 }); this.sfxAt('break', a * 16); break;
      case 'c': this.part({ type: 'coin', x: a * 16 + 8, y: b * 16 - 4, vy: -4.2, g: 0.28, life: 28 }); this.sfxAt('coin', a * 16); break;
      case 's': this.part({ type: 'score', x: a, y: b, vy: -0.6, life: 46, txt: String(c), char: this.info(d).char }); break;
      case 'i': this.sfxAt('item', a * 16); break;
      case 'g': {
        const who = this.info(a);
        if (a === me) { this.me.grant(b, this.env); if (b !== 4) this.toast(ITEM_NAMES[b], who.char); this.part({ type: 'ringout', x: this.me.x, y: this.me.y - 12, life: 20, r: 18, c: '#fff1c9' }); this.io.buzz(25); } else { const o = this.others.find((p) => p.pid === a); if (o) { o.growT = 20; this.sfxAt('power', o.x); } }
        break;
      }
      case 'cp': this.cp = true; this.cpT = 40; this.sfx('checkpoint'); this.toast('Checkpoint lit!'); if (this.def.cp) this.burst('flame', this.def.cp.x, this.def.cp.y - 38, 14, 1.6); break;
      case 'gold': { const g = this.def.gold[a]; if (b !== me) { this.gold[a] = 1; this.localFx('goldget', g.x, g.y); this.sfxAt('gold', g.x); } this.toast(`${this.info(b).name} found a Golden Cigar!`, this.info(b).char); break; }
      case 'bb': if (this.elim) { this.popped(a, c); break; } if (a !== me) { this.sfx('bubble'); if (b !== 'late') this.toast(`${this.info(a).name} is in a bubble. Go pop it!`, this.info(a).char); } break;
      case 'fr': this.toast(b === me ? `You saved ${this.info(a).name}! +1000` : a === me ? `${this.info(b).name} saved you!` : `${this.info(b).name} saved ${this.info(a).name}!`, this.info(b).char); if (a !== me) { const o = this.others.find((p) => p.pid === a); if (o) { this.localFx('pop', o.x, o.y - 8); this.sfxAt('pop', o.x); } } break;
      case 'q': if (c !== me) { const near = Math.abs(a - this.me.x) < 260; if (near) { this.shake = Math.max(this.shake, c === undefined ? 7 : 3); } this.sfxAt('slam', a); this.localFxAt('slam', a, b, near); } break;
      case 'bo': if (a === me) { this.me.squash = 12; this.sfx('boing'); if (this.elim) this.me.hurt(this.env, 'stomp', b); } break;
      case 'out': { this.outs.add(a); const n = this.players.length - this.outs.size; this.sfx(a === me ? 'lose' : 'shrink'); this.toast(a === me ? 'You\'re out!' : `${this.info(a).name} is out!`, this.info(a).char); if (n === 2) this.toast('Final two!'); break; }
      case 'k': this.burst('star', a, b - 6, 5, 1.4, { c: '#fff' }); this.sfxAt('kick', a); break;
      case 'p': this.burst('smoke', a, b - 4, 6, 1, { r: 2.4 }); break;
      case 'boss': this.toast('El Cenizo wakes up!'); this.sfx('roar'); this.shake = 9; break;
      case 'bossdead': this.shake = 14; this.flash = 12; this.sfx('bossdead'); this.burst('flame', a, b - 20, 30, 3.4, { life: 50 }); this.burst('smoke', a, b - 20, 26, 2.6, { r: 6, life: 60 }); this.toast('El Cenizo is ash! The way is open.'); break;
      case '1up': this.sfx('leaf'); this.toast('Extra life for the squad!'); break;
      case 'goal': this.toast(a === me ? 'You made it to the lounge!' : `${this.info(a).name} reached the lounge!`, this.info(a).char); if (a !== me) this.sfx('goalfar'); this.burst('star', this.def.goal.x, this.def.goal.y - 40 - b * 9, 20, 2.6, { c: CHARS[this.info(a).char].color, life: 44 }); break;
    }
  }
  popped(a, by) { const v = this.info(a), k = by >= 0 && by !== a ? this.info(by) : null; this.toast(k ? `${k.name} popped ${v.name}!` : `${v.name} lost a bubble!`, (k || v).char); if (a !== this.pid) this.sfx('bubble'); else this.io.buzz(80); }
  localFxAt(n, x, y, near) { const s = this.shake; this.localFx(n, x, y); this.shake = near ? Math.max(s, 3) : s; }
}
const rnd = (n) => (Math.random() * 2 - 1) * n;
