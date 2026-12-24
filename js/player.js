// Player movement. Each phone runs this for its own player, so controls never wait on the network.
// Position is (centre x, feet y).
import { T, TILE, ROWS, VH, isSolid, isSmashable, ENEMY, ES, clamp } from './const.js';
import { moverPos, cutterState, spinnerPoints } from './level.js';

export const EMPTY_INPUT = { left: false, right: false, down: false, a: false, b: false, run: false, shake: 0 };

export class Player {
  constructor(pid, char) {
    this.pid = pid;
    this.char = char;
    this.reset(48, 208);
  }

  reset(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.face = 1; this.state = 'play'; this.power = this.power || 'small';
    this.anim = 'idle'; this.animT = 0; this.t = 0;
    this.ground = false; this.coyote = 0; this.buffer = 0; this.jumpHeld = false; this.wall = 0; this.wallLock = 0;
    this.inv = 0; this.star = 0; this.mega = 0; this.fuel = 60; this.jet = false; this.twist = true; this.twistT = 0;
    this.pound = 0; this.boost = 0; this.bubbleT = 0; this.fireCd = 0; this.rings = []; this.ridden = null;
    this.goalT = 0; this.prevA = false; this.prevB = false; this.ignore = new Map(); this.squash = 0; this.idleT = 0;
    this.combo = 0;
  }

  get w() { return this.mega > 0 ? 24 : this.power === 'small' ? 11 : 12; }
  get h() { return this.mega > 0 ? 50 : this.power === 'small' ? 15 : 26; }
  get l() { return this.x - this.w / 2; }
  get r() { return this.x + this.w / 2; }
  get top() { return this.y - this.h; }

  overlaps(x, y, w, h) { return this.r > x - w / 2 && this.l < x + w / 2 && this.y > y - h && this.top < y; }

  // env: { L, t, enemies, items, others, emit(...), sfx(name), fx(...) }
  step(inp, env) {
    this.t++; this.animT++;
    for (const [k, v] of this.ignore) if (v <= 1) this.ignore.delete(k); else this.ignore.set(k, v - 1);
    this.stepRings(env);
    if (this.squash > 0) this.squash--;
    if (this.state === 'bubble') this.stepBubble(inp, env);
    else if (this.state === 'goal' || this.state === 'done') this.stepGoal(env);
    else if (this.state === 'play') this.stepPlay(inp, env);
    else if (this.state === 'out') this.watch(env);
    this.prevA = inp.a; this.prevB = inp.b;
  }

  stepPlay(inp, env) {
    const L = env.L;
    if (this.inv > 0) this.inv--;
    if (this.star > 0) this.star--;
    if (this.fireCd > 0) this.fireCd--;
    if (this.mega > 0 && --this.mega === 0) { this.inv = 90; env.sfx('shrink'); this.unstick(L); }

    const pressA = inp.a && !this.prevA, pressB = inp.b && !this.prevB;
    const fast = inp.b || inp.run;
    const max = (this.star || this.mega ? 3.0 : fast ? 2.6 : 1.6) * (this.char === 2 ? 1.1 : 1);
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const acc = this.ground ? (fast ? 0.13 : 0.11) : 0.12;

    if (this.wallLock > 0) this.wallLock--;
    if (dir && this.pound === 0 && !(this.wallLock > 0)) {
      if (this.ground && this.vx * dir < -0.4) { this.vx += dir * 0.26; this.skid = true; } else { this.vx += dir * acc; this.skid = false; }
      if (this.ground || Math.abs(this.vx) < 0.5) this.face = dir;
      if (Math.abs(this.vx) > max) this.vx += -Math.sign(this.vx) * Math.min(0.12, Math.abs(this.vx) - max);
    } else {
      this.skid = false;
      const f = this.ground ? 0.14 : 0.03;
      this.vx = Math.abs(this.vx) <= f ? 0 : this.vx - Math.sign(this.vx) * f;
    }

    // Moving platform carry
    if (this.ridden) {
      const m = this.ridden, a = moverPos(m, env.t - 1), b = moverPos(m, env.t);
      this.moveX(b[0] - a[0], env, true);
      this.y = b[1]; // stay glued to the deck
    }

    if (pressA) this.buffer = 7; else if (this.buffer > 0) this.buffer--;
    if (this.ground) { this.coyote = 6; this.fuel = 70; this.twist = true; this.combo = 0; } else if (this.coyote > 0) this.coyote--;

    const wallSlide = !this.ground && this.wall !== 0 && dir === this.wall && this.vy > 0 && !this.mega && this.pound === 0;
    if (this.buffer > 0 && this.coyote > 0) {
      this.vy = -(5.75 + Math.min(0.45, Math.abs(this.vx) * 0.17)) * (this.char === 1 ? 1.06 : 1);
      this.buffer = 0; this.coyote = 0; this.ground = false; this.ridden = null; this.jumpHeld = true;
      env.sfx('jump'); env.fx('dust', this.x, this.y);
    } else if (this.buffer > 0 && wallSlide) {
      this.vx = -this.wall * 2.5; this.vy = -5.4; this.face = -this.wall; this.wallLock = 10; this.buffer = 0; this.jumpHeld = true; this.wall = 0;
      env.sfx('walljump'); env.fx('dust', this.x, this.y - 8);
    } else if (this.buffer === 7 && !this.ground && this.char === 5 && this.twist && this.power !== 'torch' && this.pound === 0) {
      this.vy = Math.min(this.vy, -3.7); this.twist = false; this.twistT = 24; this.buffer = 0; this.jumpHeld = true; env.sfx('twist');
    }
    if (this.twistT > 0) this.twistT--;

    // Ground pound: pull down in the air
    if (inp.down && !this.ground && this.pound === 0 && this.coyote === 0) { this.pound = 1; this.vx = 0; env.sfx('spin'); }
    // Torch jet: hold jump in the air
    this.jet = false;
    if (this.pound > 0) {
      this.pound++;
      if (this.pound < 14) this.vy = -0.4; else this.vy = 7;
    } else {
      if (this.power === 'torch' && inp.a && !this.ground && this.fuel > 0 && (this.vy > -2.2)) {
        this.jet = true; this.fuel--; this.vy = Math.max(this.vy - 0.62, -2.4);
        if (this.t % 5 === 0) env.sfx('jet');
      }
      if (!inp.a) this.jumpHeld = false;
      const grav = this.vy < 0 && this.jumpHeld ? 0.22 : 0.38;
      this.vy += grav;
      const cap = wallSlide ? 1.4 : this.char === 4 && inp.a && this.vy > 0 ? 1.7 : 6;
      if (this.vy > cap) this.vy = wallSlide || this.char === 4 ? Math.max(cap, this.vy - 0.8) : cap;
      if (wallSlide && this.t % 6 === 0) env.fx('dust', this.x + this.wall * 6, this.y - 6);
    }

    // Belts
    if (this.ground && !this.ridden) {
      const tt = L.get(Math.floor(this.x / TILE), Math.floor((this.y + 1) / TILE));
      if (tt === T.CONV_R) this.moveX(0.9, env, true); else if (tt === T.CONV_L) this.moveX(-0.9, env, true);
    }

    if (this.mega > 0) this.smash(env);
    this.wall = 0;
    this.moveX(this.vx, env);
    this.moveY(this.vy, env);
    this.x = clamp(this.x, 8, L.pxw - 8);

    // Fire
    if (pressB && this.fireCd === 0 && this.power === 'smoke' && this.rings.length < 3 && !this.mega) {
      this.fireCd = 14;
      this.rings.push({ x: this.x + this.face * 9, y: this.y - this.h * 0.55, vx: this.face * 3.1, r: 4, life: this.char === 6 ? 108 : 74, id: this.t % 1000 });
      this.puffT = 14;
      env.sfx('ring');
    }
    if (this.puffT > 0) this.puffT--;

    this.touchTiles(env);
    this.touchHazards(env);
    if (this.state !== 'play') return;
    this.touchEnemies(env);
    if (this.state !== 'play') return;
    this.touchItems(env);
    this.bouncePlayers(env);
    if (env.elim) { if (this.ground && !this.ridden && env.t % 8 === 0) this.safe = [this.x, this.y]; this.rivals(env); if (this.state !== 'play') return; }

    const D = L.def;
    if (D.cp && Math.abs(this.x - D.cp.x) < 12 && this.y > D.cp.y - 60) env.emit('cp');
    if (D.goal && this.x > D.goal.x - 5) this.grabGoal(env);
    if (this.y > VH + 30) this.toBubble(env, 'pit');

    // Animation
    let a = 'idle';
    if (this.pound > 0) a = 'pound';
    else if (this.jet) a = 'jet';
    else if (wallSlide) a = 'wall';
    else if (this.twistT > 0) a = 'twist';
    else if (!this.ground) a = this.vy < 0 ? 'jump' : 'fall';
    else if (this.skid) a = 'skid';
    else if (Math.abs(this.vx) > 0.2) a = Math.abs(this.vx) > 2.1 ? 'run' : 'walk';
    if (a !== this.anim) { this.anim = a; this.animT = 0; }
  }

  moveX(dx, env, carried = false) {
    if (!dx) return;
    const L = env.L;
    this.x += dx;
    const dir = Math.sign(dx);
    const edge = dir > 0 ? this.r : this.l;
    const tx = Math.floor((dir > 0 ? edge - 0.001 : edge) / TILE);
    for (let ty = Math.floor((this.top + 1) / TILE); ty <= Math.floor((this.y - 0.5) / TILE); ty++) {
      if (!isSolid(L.get(tx, ty))) continue;
      this.x = dir > 0 ? tx * TILE - this.w / 2 : (tx + 1) * TILE + this.w / 2;
      if (!carried) { this.vx = 0; this.wall = dir; }
      break;
    }
  }

  moveY(dy, env) {
    const L = env.L, oldY = this.y;
    this.y += dy;
    this.ground = false; const wasRiding = this.ridden; this.ridden = null;
    const x0 = Math.floor((this.l + 0.5) / TILE), x1 = Math.floor((this.r - 0.5) / TILE);
    if (dy >= 0) {
      const ty = Math.floor(this.y / TILE);
      for (let tx = x0; tx <= x1; tx++) {
        const t = L.get(tx, ty);
        const plank = t === T.PLANK && oldY <= ty * TILE + 0.6;
        if (!isSolid(t) && !plank) continue;
        // Prefer the spring only when most of the player is over it
        if (t === T.SPRING && Math.floor(this.x / TILE) === tx) {
          this.y = ty * TILE; this.vy = -8.4; this.pound = 0; this.jumpHeld = this.prevA; this.squash = 10; this.twist = true; this.fuel = 70;
          env.sfx('spring'); env.fx('spring', tx, ty); return;
        }
        this.land(ty * TILE, env, tx, ty);
        return;
      }
      for (const m of L.def.movers) {
        const [mx, my] = moverPos(m, env.t), [, py] = moverPos(m, env.t - 1);
        if (this.r > mx + 1 && this.l < mx + m.w - 1 && oldY <= Math.max(my, py) + 3 && this.y >= my - (wasRiding === m ? 2 : 0)) {
          this.land(my, env); this.ridden = m; return;
        }
      }
    } else {
      const ty = Math.floor(this.top / TILE);
      let hit = null;
      for (let tx = x0; tx <= x1; tx++) {
        const t = L.get(tx, ty);
        if (isSolid(t) || t === T.HIDDEN) if (hit === null || Math.abs(tx * TILE + 8 - this.x) < Math.abs(hit * TILE + 8 - this.x)) hit = tx;
      }
      if (hit !== null) {
        // Corner correction: slip past if only a sliver of the head touches
        const ov = hit * TILE + 8 > this.x ? this.r - hit * TILE : (hit + 1) * TILE - this.l;
        const slide = hit * TILE + 8 > this.x ? -ov : ov;
        if (ov <= 4 && !L.rectSolid(this.l + slide, this.top, this.r + slide, this.y - 1)) { this.x += slide; return; }
        this.y = (ty + 1) * TILE + this.h;
        this.vy = 0.5; this.jumpHeld = false;
        env.emit('bump', hit, ty, this.power !== 'small' ? 1 : 0);
        env.fx('bump', hit, ty); env.sfx('bump');
      }
    }
  }

  land(y, env, tx, ty) {
    if (this.pound > 13) {
      env.sfx('slam'); env.fx('slam', this.x, y); this.squash = 12;
      if (tx !== undefined) {
        for (const x of new Set([Math.floor((this.l + 1) / TILE), Math.floor((this.r - 1) / TILE)])) env.emit('pound', x, ty, this.power !== 'small' ? 1 : 0);
      }
      env.emit('quake', Math.round(this.x), Math.round(y));
    } else if (this.vy > 3.5) { env.fx('dust', this.x, y); this.squash = 7; }
    this.y = y; this.vy = 0; this.ground = true; this.pound = 0;
  }

  unstick(L) {
    for (let i = 0; i < 30 && L.rectSolid(this.l + 1, this.top + 1, this.r - 1, this.y - 1); i++) this.y -= 4;
  }

  smash(env) {
    const L = env.L, pad = 3;
    let any = false;
    for (let ty = Math.floor((this.top - pad + Math.min(0, this.vy)) / TILE); ty <= Math.floor((this.y - 1) / TILE); ty++)
      for (let tx = Math.floor((this.l - pad + Math.min(0, this.vx)) / TILE); tx <= Math.floor((this.r + pad + Math.max(0, this.vx)) / TILE); tx++)
        if (isSmashable(L.get(tx, ty)) && ty >= 0 && tx >= 0 && tx < L.w) { env.emit('smash', tx, ty); L.set(tx, ty, T.EMPTY); any = true; }
    if (any) env.sfx('break');
  }

  touchTiles(env) {
    const L = env.L, m = this.char === 7 ? 20 : 0; // Sunny pulls coins in
    for (let ty = Math.max(0, Math.floor((this.top - m) / TILE)); ty <= Math.min(ROWS - 1, Math.floor((this.y - 1 + m) / TILE)); ty++)
      for (let tx = Math.floor((this.l - m) / TILE); tx <= Math.floor((this.r + m) / TILE); tx++)
        if (L.get(tx, ty) === T.COIN) this.takeCoin(tx, ty, env);
    const f = L.get(Math.floor(this.x / TILE), Math.floor((this.y - 1) / TILE));
    if ((f === T.EMBER && this.y % TILE > 5) || f === T.EMBER_DEEP) {
      if (this.star || this.mega) { this.vy = -7; env.sfx('burn'); } else if (this.inv > 0) { this.vy = -7; this.pound = 0; } else {
        env.sfx('burn'); this.hurt(env, 'ember');
        if (this.state === 'play') { this.vy = -7; this.pound = 0; }
      }
    }
  }

  takeCoin(tx, ty, env) {
    env.emit('coin', tx, ty); env.L.set(tx, ty, T.EMPTY); env.sfx('coin'); env.fx('spark', tx * TILE + 8, ty * TILE + 8);
  }

  touchHazards(env) {
    const D = env.L.def;
    for (const s of D.spinners) {
      if (Math.abs(s.x - this.x) > 80) continue;
      for (const [px, py] of spinnerPoints(s, env.t)) if (px > this.l - 3 && px < this.r + 3 && py > this.top - 3 && py < this.y + 3) { this.hurt(env, 'flame'); if (this.state !== 'play') return; }
    }
    for (const c of D.cutters) {
      if (Math.abs(c.x - this.x) > 40) continue;
      const st = cutterState(c, env.t), bottom = c.y + 24 + st.off;
      if (this.r > c.x - 13 && this.l < c.x + 13 && this.top < bottom - 1 && this.y > c.y) { this.hurt(env, 'cutter'); if (this.state !== 'play') return; this.x += this.x < c.x ? -2 : 2; }
    }
    D.gold.forEach((g, i) => { if (!env.goldTaken[i] && this.overlaps(g.x, g.y + 13, 22, 26)) { env.emit('gold', i); env.goldTaken[i] = 1; env.sfx('gold'); env.fx('goldget', g.x, g.y); } });
  }

  touchEnemies(env) {
    for (const e of env.enemies) {
      if (e.st === ES.SQUASH || e.st === ES.DEAD || this.ignore.has(e.id)) continue;
      const w = e.type === ENEMY.BOSS ? 38 : e.type === ENEMY.WORM ? 14 : 13, h = e.type === ENEMY.BOSS ? 38 : e.type === ENEMY.WORM ? 22 : 13;
      if (this.jet && Math.abs(e.x - this.x) < 13 && e.y - h < this.y + 26 && e.y > this.y && e.type !== ENEMY.BOSS) { env.emit('kill', e.id, 'torch'); this.ignore.set(e.id, 30); continue; }
      if (!this.overlaps(e.x, e.y, w, h)) continue;
      if (e.type === ENEMY.WORM && e.hid) continue;
      if ((this.star || this.mega) && e.type !== ENEMY.BOSS) { env.emit('kill', e.id, 'star'); env.sfx('kick'); this.ignore.set(e.id, 40); continue; }
      const above = this.vy > 0 && this.y - this.vy <= e.y - h * 0.45;
      if (e.type === ENEMY.BEETLE && e.st === ES.SHELL) {
        const d = this.x < e.x ? 1 : -1;
        env.emit('kick', e.id, d); env.sfx('kick'); this.ignore.set(e.id, 18);
        if (above) this.vy = -4;
        continue;
      }
      if (e.type === ENEMY.BOSS && e.st === ES.HURT) continue;
      if (e.type !== ENEMY.WORM && (above || this.pound > 13)) {
        this.combo++;
        env.emit('stomp', e.id, this.combo, this.pound > 13 ? 1 : 0); env.sfx(e.type === ENEMY.BOSS ? 'bosshit' : 'stomp', this.combo);
        this.vy = (this.jumpHeld || this.prevA ? -6 : -4.3) * (this.char === 0 ? 1.18 : 1) * (e.type === ENEMY.BOSS ? 1.15 : 1);
        this.jumpHeld = this.prevA; this.pound = 0; this.twist = true; this.fuel = 70;
        this.ignore.set(e.id, e.type === ENEMY.BOSS ? 50 : 16);
        continue;
      }
      this.hurt(env, 'enemy');
      if (this.state !== 'play') return;
    }
  }

  touchItems(env) {
    for (const it of env.items) {
      if (it.st === 0 || this.ignore.has('i' + it.id)) continue;
      if (this.overlaps(it.x, it.y, 14, 15)) { env.emit('item', it.id); this.ignore.set('i' + it.id, 40); }
    }
  }

  bouncePlayers(env) {
    if (this.vy <= 0.5) return;
    for (const o of env.others) {
      if (o.state !== 'play') continue;
      const oh = o.mega ? 50 : o.power === 'small' ? 15 : 26;
      if (Math.abs(o.x - this.x) < 11 && this.y > o.y - oh - 1 && this.y - this.vy <= o.y - oh + 5) {
        if (this.mega) return;
        this.y = o.y - oh; this.vy = this.prevA ? -6.4 : -4; this.jumpHeld = this.prevA; this.pound = 0; this.twist = true;
        env.sfx('boing'); env.emit('boing', o.pid); return;
      }
    }
  }

  grant(item, env) {
    // item ids: 0 match, 1 smoke, 2 torch, 3 band, 5 mega
    const was = this.power;
    if (item === 0 && this.power === 'small') this.power = 'big';
    if (item === 1) this.power = 'smoke';
    if (item === 2) { this.power = 'torch'; this.fuel = 70; }
    const more = this.char === 3 ? 1.4 : 1; if (item === 3) this.star = 600 * more;
    if (item === 5) { this.mega = Math.round(480 * more); if (this.power === 'small') this.power = 'big'; }
    if (was === 'small' && this.power !== 'small') this.headroom(env.L);
    this.growT = 24;
    env.sfx(item === 4 ? 'leaf' : item === 5 ? 'mega' : 'power');
  }

  // Growing under a low ceiling: slide sideways until the taller body fits.
  headroom(L) {
    if (this.mega || !L.rectSolid(this.l, this.top, this.r, this.y - 1)) return;
    for (let d = 2; d < 40; d += 2) for (const s of [d, -d]) if (!L.rectSolid(this.l + s, this.top, this.r + s, this.y - 1)) { this.x += s; return; }
  }

  // Elimination: other players' rings and gold bands count against you. (Stomps arrive as a message from whoever did the stomping.)
  rivals(env) {
    for (const o of env.others) {
      if (o.state !== 'play' || this.ignore.has('m' + o.pid)) continue; const oh = o.mega ? 50 : o.power === 'small' ? 15 : 26;
      const ring = (o.rings || []).some((r) => Math.abs(r.x - this.x) < r.r + this.w / 2 && r.y > this.top - r.r && r.y < this.y + r.r), ram = (o.star || o.mega) && this.overlaps(o.x, o.y, o.mega ? 26 : 14, oh);
      if (ring || ram) { this.ignore.set('m' + o.pid, 40); this.vx += Math.sign(this.x - o.x || 1) * 2; this.hurt(env, ring ? 'ring' : 'ram', o.pid); if (this.state !== 'play') return; }
    }
  }
  // Knocked out: ride along with whoever is still in it
  watch(env) { const l = env.others.filter((o) => o.state === 'play' || o.state === 'bubble'); let w = l.find((o) => o.pid === this.eye); if (!w) { w = l.sort((a, b) => b.x - a.x)[0]; this.eye = w ? w.pid : -1; } if (w) { this.x = w.x; this.y = w.y; } this.vx = this.vy = 0; }

  hurt(env, why, by) {
    if (this.inv > 0 || this.star > 0 || this.mega > 0 || this.state !== 'play') return;
    if (this.power === 'small') return this.toBubble(env, why, by);
    this.power = this.power === 'big' ? 'small' : 'big';
    this.inv = 120;
    env.sfx('hurt'); env.fx('hurt', this.x, this.y - 10); env.buzz && env.buzz(60);
  }

  toBubble(env, why = 'self', by) {
    if (this.state !== 'play') return; if (env.elim) this.left--;
    this.state = 'bubble'; this.power = 'small'; this.star = 0; this.mega = 0; this.boost = 0; this.bubbleT = 0; this.pound = 0; this.jet = false;
    this.ridden = null; this.wall = 0;
    this.vx = 0; this.vy = -1.5;
    if (this.y > VH - 20) this.y = VH - 20;
    this.anim = 'bubble';
    env.sfx('bubble'); env.emit('bubble', why, by ?? -1); env.buzz && env.buzz([80, 40, 80]);
  }

  stepBubble(inp, env) {
    this.bubbleT++;
    let best = null, bd = 1e9;
    for (const o of env.others) if (o.state === 'play') { const d = Math.hypot(o.x - this.x, (o.y - 10) - this.y); if (d < bd) { bd = d; best = o; } }
    this.boost *= 0.965;
    if (inp.shake) { this.boost = Math.min(4.2, this.boost + 0.9 + inp.shake * 0.5); this.wobbleT = 14; env.sfx('wobble'); }
    if ((inp.a && !this.prevA) || (inp.b && !this.prevB)) { this.boost = Math.min(3, this.boost + 0.55); this.wobbleT = 10; env.sfx('wobble'); }
    if (this.wobbleT > 0) this.wobbleT--;
    // Elimination: nobody comes to help. Float back to safe ground and pop there, unless that was your last bubble.
    if (env.elim) { const [sx, sy] = this.safe || [this.x, 80]; this.x += clamp((sx - this.x) * 0.06, -6, 6); this.y += clamp((sy - 16 - this.y) * 0.05, -3, 3); this.pop = (this.bubbleT === 1 ? 0 : this.pop || 0) + 1 + this.boost * 0.7; if (this.left <= 0) { if (this.bubbleT > 70) { this.state = 'out'; env.sfx('pop'); env.fx('pop', this.x, this.y - 8); } } else if (this.pop > 110 && Math.abs(sx - this.x) < 8) { this.x = sx; this.release(env, this.pid); this.power = 'big'; this.headroom(env.L); this.inv = 170; } return; }
    let gx = 0, gy = 0;
    if (best) {
      const sp = (0.4 + Math.min(2.2, bd / 320) + this.boost) * (this.char === 9 ? 1.6 : 1);
      const n = Math.max(bd, 1);
      gx = ((best.x - this.x) / n) * sp; gy = ((best.y - 10 - this.y) / n) * sp;
      if (Math.abs(best.x - this.x) > 4) this.face = best.x > this.x ? 1 : -1;
    }
    this.vx += (gx - this.vx) * 0.09;
    this.vy += (gy + Math.sin(this.bubbleT / 22) * 0.35 - this.vy) * 0.09;
    this.x = clamp(this.x + this.vx, 12, env.L.pxw - 12);
    this.y = clamp(this.y + this.vy, 34, VH - 22);
    if (this.bubbleT < 50) return;
    let saviour = null;
    for (const o of env.others) {
      if (o.state !== 'play') continue;
      const oh = o.mega ? 50 : o.power === 'small' ? 15 : 26;
      if (Math.hypot(o.x - this.x, (o.y - oh / 2) - (this.y - 8)) < (o.mega ? 40 : 21)) { saviour = o; break; }
      for (const r of o.rings || []) if (Math.hypot(r.x - this.x, r.y - (this.y - 8)) < r.r + 14) { saviour = o; break; }
      if (saviour) break;
    }
    if (!saviour) return;
    // Never pop inside a wall or over nothing: come out beside the rescuer instead.
    if (env.L.rectSolid(this.x - 6, this.y - 15, this.x + 6, this.y - 1)) { this.x = saviour.x; this.y = saviour.y - 2; }
    this.release(env, saviour.pid);
  }

  release(env, by) {
    this.state = 'play'; this.power = 'small'; this.inv = 140; this.vy = -3.4; this.vx = 0; this.ground = false; this.anim = 'jump'; this.twist = true;
    env.sfx('pop'); env.fx('pop', this.x, this.y - 8); env.emit('freed', by); env.buzz && env.buzz(30);
  }

  grabGoal(env) {
    const G = env.L.def.goal;
    const hgt = clamp(Math.round((G.y - this.y) / 12), 0, 12);
    this.state = 'goal'; this.goalT = 0; this.x = G.x - 5; this.vx = 0; this.vy = 0; this.star = 0; this.mega = 0; this.jet = false; this.pound = 0; this.anim = 'wall'; this.face = 1; this.inv = 0;
    this.y = Math.min(this.y, G.y);
    env.emit('goal', hgt); env.sfx('goal');
  }

  stepGoal(env) {
    this.goalT++;
    const G = env.L.def.goal;
    if (this.state === 'goal') {
      if (this.y < G.y) { this.y = Math.min(G.y, this.y + 2.2); this.anim = 'wall'; return; }
      const tx = G.x + 40 + this.pid * 13;
      this.anim = 'walk'; this.x += 1.5;
      if (this.x >= tx) { this.x = tx; this.state = 'done'; this.anim = 'cheer'; this.animT = 0; this.face = -1; }
    } else { this.anim = 'cheer'; }
  }

  stepRings(env) {
    if (!this.rings.length) return;
    const L = env.L;
    for (const r of this.rings) {
      r.life--; r.x += r.vx; r.vx *= 0.992; r.r = Math.min(11, r.r + 0.16); r.y -= 0.05;
      const tx = Math.floor(r.x / TILE);
      for (let ty = Math.floor((r.y - r.r * 0.7) / TILE); ty <= Math.floor((r.y + r.r * 0.7) / TILE); ty++) if (L.get(tx, ty) === T.COIN) this.takeCoin(tx, ty, env);
      const f = L.get(Math.floor((r.x + Math.sign(r.vx) * 3) / TILE), Math.floor(r.y / TILE));
      if (isSolid(f)) {
        r.life = 0; env.fx('puff', r.x, r.y); env.sfx('puff');
        if (f === T.BRICK) env.emit('bump', Math.floor((r.x + Math.sign(r.vx) * 3) / TILE), Math.floor(r.y / TILE), 1);
        continue;
      }
      for (const e of env.enemies) {
        if (e.st === ES.SQUASH || e.st === ES.DEAD || (e.type === ENEMY.WORM && e.hid)) continue;
        const boss = e.type === ENEMY.BOSS, h = boss ? 38 : e.type === ENEMY.WORM ? 22 : 13, w = boss ? 38 : 13;
        if (Math.abs(e.x - r.x) < w / 2 + r.r * 0.6 && r.y > e.y - h - r.r * 0.6 && r.y < e.y + r.r * 0.6) {
          if (boss) { if (e.st !== ES.HURT) env.emit('ringboss', e.id); } else { if (this.ignore.has(e.id)) continue; env.emit('kill', e.id, 'ring'); this.ignore.set(e.id, 30); }
          r.life = 0; env.fx('puff', r.x, r.y); env.sfx('ringhit'); break;
        }
      }
    }
    this.rings = this.rings.filter((r) => { if (r.life > 0) return true; return false; });
  }
}
