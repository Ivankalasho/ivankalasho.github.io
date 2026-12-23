// The host's authoritative world: enemies, items, boxes, score. Runs only on the host phone.
import { T, TILE, ROWS, VH, ENEMY, ITEM, ES, isBox, isSolid, clamp } from './const.js';
import { Level, moverPos } from './level.js';

const ACTIVE = 370;

export class World {
  // session: { nPlayers(), addCoin(pid), stat(pid,key,n), score(pid,n,x,y), life(n), onGoal(pid,h), fx(arr) }
  constructor(def, session, { cp = false, gold = null } = {}) {
    this.def = def; this.S = session;
    this.L = new Level(def);
    this.t = 0; this.nextId = 1;
    this.diffs = new Map(); this.multi = new Map();
    this.gold = gold ? [...gold] : def.gold.map(() => 0);
    this.cp = cp;
    this.items = [];
    this.enemies = def.enemies.map((e) => this.mk(ENEMY[e.type], e.x, e.y));
    if (def.boss) {
      const n = session.nPlayers();
      this.boss = this.mk(ENEMY.BOSS, def.boss.x, def.boss.y);
      this.boss.hp = this.boss.max = clamp(2 + n, 3, 7); this.boss.awake = false; this.boss.act = 60; this.boss.hops = 0; this.boss.ring = 0;
      this.enemies.push(this.boss);
    }
  }
  mk(type, x, y) {
    return { id: this.nextId++, type, x, y, ox: x, oy: y, vx: type === ENEMY.MOTH ? -0.6 : -0.45, vy: 0, st: ES.WALK, t: Math.floor((x * 7) % 200), dir: -1, live: false, hid: type === ENEMY.WORM };
  }

  spawnPoint(i) {
    const base = this.cp && this.def.cp ? this.def.cp : { x: this.def.spawn, y: 208 };
    return [base.x + i * 13 - 10, base.y];
  }

  set(tx, ty, v) { this.L.set(tx, ty, v); this.diffs.set(ty * this.L.w + tx, v); this.S.fx(['t', tx, ty, v]); }

  step(players) {
    this.t++;
    const alive = players.filter((p) => p.state === 'play');
    const near = (e) => players.some((p) => Math.abs(p.x - e.x) < ACTIVE);
    for (const e of this.enemies) { e.live = near(e); if (e.live) this.stepEnemy(e, alive); }
    this.enemyPairs();
    this.enemies = this.enemies.filter((e) => !e.gone && e.y < VH + 60);
    for (const it of this.items) this.stepItem(it);
    this.items = this.items.filter((it) => !it.gone && it.y < VH + 40 && it.t < 1500);
  }

  // ------------------------------------------------------------ enemies
  physics(e, w, h, turn = true) {
    const L = this.L;
    e.vy = Math.min(6, e.vy + 0.35);
    e.x += e.vx;
    if (e.vx) {
      const d = Math.sign(e.vx), tx = Math.floor((e.x + d * w / 2) / TILE);
      let hit = false;
      for (let ty = Math.floor((e.y - h + 1) / TILE); ty <= Math.floor((e.y - 1) / TILE); ty++) if (L.solid(tx, ty)) hit = true;
      if (hit) {
        e.x = d > 0 ? tx * TILE - w / 2 : (tx + 1) * TILE + w / 2;
        if (turn) { e.vx = -e.vx; e.dir = -d; } else e.vx = 0;
        e.hitWall = true;
      }
    }
    const py = e.y;
    e.y += e.vy; e.ground = false;
    if (e.vy >= 0) {
      const ty = Math.floor(e.y / TILE);
      for (let tx = Math.floor((e.x - w / 2 + 1) / TILE); tx <= Math.floor((e.x + w / 2 - 1) / TILE); tx++) {
        const t = L.get(tx, ty);
        if (isSolid(t) || (t === T.PLANK && py <= ty * TILE + 0.5)) { e.y = ty * TILE; e.vy = 0; e.ground = true; if (t === T.CONV_R) e.x += 0.5; if (t === T.CONV_L) e.x -= 0.5; break; }
        if (t === T.EMBER && e.y % TILE > 8 && e.type !== ENEMY.BOSS) { this.die(e, 0); break; }
      }
    } else if (L.solidAt(e.x, e.y - h)) e.vy = 0;
  }

  stepEnemy(e, alive) {
    e.t++;
    if (e.st === ES.DEAD) { e.vy += 0.3; e.y += e.vy; e.x += e.vx; if (e.t > 80) e.gone = true; return; }
    if (e.st === ES.SQUASH) { if (e.t > 26) e.gone = true; return; }
    if (e.type === ENEMY.ASH) this.physics(e, 13, 13);
    else if (e.type === ENEMY.BEETLE) {
      e.hitWall = false;
      if (e.st === ES.WALK) {
        this.physics(e, 13, 13);
        // Beetles are careful: they turn round at ledges
        if (e.ground && !this.L.solidAt(e.x + e.dir * 8, e.y + 4) && this.L.get(Math.floor((e.x + e.dir * 8) / TILE), Math.floor((e.y + 4) / TILE)) !== T.PLANK) { e.vx = -e.vx; e.dir = -e.dir; }
      } else if (e.st === ES.SHELL) {
        e.vx *= 0.9; this.physics(e, 13, 11);
        if (e.t > 420) { e.st = ES.WALK; e.vx = 0.45 * e.dir; }
      } else if (e.st === ES.SLIDE) {
        this.physics(e, 13, 11);
        if (e.hitWall) {
          this.S.fx(['k', Math.round(e.x), Math.round(e.y)]);
          const tx = Math.floor((e.x - e.dir * 10) / TILE), ty = Math.floor((e.y - 6) / TILE);
          if (this.L.get(tx, ty) === T.BRICK) this.breakBrick(tx, ty);
        }
        for (const o of this.enemies) {
          if (o === e || o.st === ES.DEAD || o.st === ES.SQUASH || !o.live || o.type === ENEMY.BOSS || (o.type === ENEMY.WORM && o.hid)) continue;
          if (Math.abs(o.x - e.x) < 14 && Math.abs(o.y - e.y) < 14) { this.die(o, e.dir); this.award(e.by, 200, o.x, o.y - 14); this.S.stat(e.by, 'kills', 1); }
        }
      }
    } else if (e.type === ENEMY.MOTH) {
      e.x += e.vx; if (Math.abs(e.x - e.ox) > 56) { e.vx = -Math.sign(e.x - e.ox) * 0.6; } e.dir = Math.sign(e.vx);
      e.y = e.oy + Math.sin(e.t / 26) * 22;
    } else if (e.type === ENEMY.WORM) {
      const c = e.t % 260;
      if (c === 99 && alive.some((p) => Math.abs(p.x - e.x) < 25)) { e.t--; }
      const off = c < 100 ? 0 : c < 125 ? (c - 100) : c < 220 ? 25 : c < 250 ? (250 - c) * 25 / 30 : 0;
      e.y = e.oy + 24 - off; e.hid = off < 9; e.st = e.hid ? ES.SHELL : ES.WALK;
      const n = nearest(alive, e.x); if (n) e.dir = n.x > e.x ? 1 : -1;
    } else if (e.type === ENEMY.BOSS) this.stepBoss(e, alive);
  }

  stepBoss(b, alive) {
    const D = this.def.boss;
    if (!b.awake) { if (alive.some((p) => p.x > D.x0 + 40)) { b.awake = true; b.act = 70; this.S.fx(['boss']); } else return; }
    const rage = 1 - b.hp / b.max;
    if (b.st === ES.HURT) { b.vx *= 0.94; if (b.t > 60) { b.st = ES.WALK; b.act = 10; } }
    const wasGround = b.ground;
    this.physics(b, 38, 38, false);
    b.x = clamp(b.x, D.x0 + 20, D.x1 - 20);
    if (b.ground) {
      if (!wasGround && b.air) {
        b.air = false; b.vx = 0; b.act = Math.round(55 - rage * 30); b.hops++;
        this.S.fx(['q', Math.round(b.x), Math.round(b.y)]);
        if (b.hops % 2 === 0 && this.enemies.filter((e) => e.type === ENEMY.ASH && e.minion && !e.gone).length < 4) {
          for (const d of [-1, 1]) { const m = this.mk(ENEMY.ASH, clamp(b.x + d * 26, D.x0 + 12, D.x1 - 12), b.y - 26); m.vx = d * 0.55; m.dir = d; m.vy = -4.5; m.minion = true; this.enemies.push(m); }
        }
      }
      if (b.st !== ES.HURT && --b.act <= 0) {
        const n = nearest(alive, b.x), d = n ? Math.sign(n.x - b.x) || 1 : -b.dir;
        b.dir = d; b.vx = d * (1.1 + rage * 1.3); b.vy = -(5.6 + (b.hops % 3 === 2 ? 1.6 : 0)); b.air = true; b.ground = false;
      }
    }
  }

  enemyPairs() {
    const a = this.enemies.filter((e) => e.live && e.st === ES.WALK && (e.type === ENEMY.ASH || e.type === ENEMY.BEETLE));
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const p = a[i], q = a[j];
      if (Math.abs(p.x - q.x) < 13 && Math.abs(p.y - q.y) < 10) {
        const d = p.x < q.x ? 1 : -1;
        if (p.vx * d > 0 || q.vx * d < 0) { p.vx = -d * Math.abs(p.vx); q.vx = d * Math.abs(q.vx); p.dir = -d; q.dir = d; }
      }
    }
  }

  die(e, dir) { e.st = ES.DEAD; e.t = 0; e.vy = -4.2; e.vx = dir * 1.2; }
  squash(e) { e.st = ES.SQUASH; e.t = 0; e.vx = 0; }

  award(pid, n, x, y) { this.S.score(pid, n); this.S.fx(['s', Math.round(x), Math.round(y), n, pid]); }

  hitBoss(b, pid, dmg) {
    b.hp -= dmg; b.st = ES.HURT; b.t = 0; b.vx = 0; b.vy = 0;
    this.award(pid, 1000, b.x, b.y - 46);
    if (b.hp <= 0) {
      this.die(b, 0); b.vy = -6;
      this.S.fx(['bossdead', Math.round(b.x), Math.round(b.y)]);
      const [g0, g1] = this.def.boss.gate;
      for (let x = g0; x <= g1; x++) for (let y = 0; y < ROWS; y++) if (this.L.get(x, y) === T.GATE) this.set(x, y, T.EMPTY);
      for (let i = 0; i < 14; i++) this.set(Math.floor(this.def.boss.x0 / TILE) + 5 + i, 8 - (i % 2), this.L.get(Math.floor(this.def.boss.x0 / TILE) + 5 + i, 8 - (i % 2)) || T.COIN);
      for (const e of this.enemies) if (e.minion && e.st === ES.WALK) this.die(e, 0);
    }
  }

  // ------------------------------------------------------------ items
  spawnItems(kind, tx, ty, n, by) {
    for (let i = 0; i < n; i++) {
      const spread = n === 1 ? (kind === ITEM.MATCH || kind === ITEM.LEAF ? 0.9 : 0) : ((i - (n - 1) / 2) / Math.max(1, (n - 1) / 2)) * 1.5;
      this.items.push({ id: this.nextId++, kind, x: tx * TILE + 8, y: ty * TILE + 2, vx: spread || (n > 1 ? 0.3 : 0), vy: n > 1 ? -4 - (i % 2) : kind === ITEM.BAND ? -4 : -3.2, t: 0, st: 0, roll: kind === ITEM.MATCH || kind === ITEM.LEAF, bounce: kind === ITEM.BAND });
    }
    this.S.fx(['i', tx, ty, kind]);
  }
  stepItem(it) {
    it.t++;
    if (it.st === 0 && it.t > 16) it.st = 1;
    const L = this.L;
    it.vy = Math.min(5, it.vy + (it.vy < 0 ? 0.25 : 0.3));
    it.x += it.vx;
    const d = Math.sign(it.vx);
    if (d && it.t > 10 && L.solidAt(it.x + d * 7, it.y - 6)) { it.vx = -it.vx; it.x += it.vx * 2; }
    const py = it.y; it.y += it.vy;
    if (it.vy >= 0) {
      const ty = Math.floor(it.y / TILE);
      for (const ox of [-5, 5]) {
        const t = L.get(Math.floor((it.x + ox) / TILE), ty);
        if (isSolid(t) || (t === T.PLANK && py <= ty * TILE + 0.5)) {
          it.y = ty * TILE; it.vy = it.bounce ? -4.4 : 0;
          if (it.roll) it.vx = (it.vx < 0 ? -1 : 1) * 0.9; else if (!it.bounce) { it.vx *= 0.8; if (Math.abs(it.vx) < 0.05) it.vx = 0; } else it.vx = (it.vx < 0 ? -1 : 1) * 1.1;
          break;
        }
        if (t === T.EMBER && it.y % TILE > 6) { it.vy = -5; it.vx = it.vx || 0.8; break; }
      }
    }
  }

  // ------------------------------------------------------------ boxes
  bumpTile(tx, ty, big, pid, below = true) {
    const L = this.L, t = L.get(tx, ty), n = this.S.nPlayers();
    const small = this.S.power(pid) === 'small';
    if (below) this.bumpAbove(tx, ty, pid);
    this.S.fx(['b', tx, ty, pid]);
    if (t === T.BOX_COIN) { this.set(tx, ty, T.USED); this.coinPop(tx, ty, pid); }
    else if (t === T.BOX_POWER) { this.set(tx, ty, T.USED); const alt = (tx + ty) % 2 ? ITEM.SMOKE : ITEM.TORCH; if (small || n > 1) this.spawnItems(ITEM.MATCH, tx, ty, small ? Math.max(1, n - (n > 2 ? 1 : 0)) : 1, pid); if (!small || n > 2) this.spawnItems(alt, tx, ty, 1, pid); }
    else if (t === T.BOX_SMOKE) { this.set(tx, ty, T.USED); this.spawnItems(ITEM.SMOKE, tx, ty, n, pid); }
    else if (t === T.BOX_TORCH) { this.set(tx, ty, T.USED); this.spawnItems(ITEM.TORCH, tx, ty, n, pid); }
    else if (t === T.BOX_BAND) { this.set(tx, ty, T.USED); this.spawnItems(ITEM.BAND, tx, ty, Math.ceil(n / 2), pid); }
    else if (t === T.BOX_MEGA) { this.set(tx, ty, T.USED); this.spawnItems(ITEM.MEGA, tx, ty, n > 3 ? 2 : 1, pid); }
    else if (t === T.BOX_LEAF || t === T.HIDDEN) { this.set(tx, ty, T.USED); this.spawnItems(ITEM.LEAF, tx, ty, 1, pid); }
    else if (t === T.BRICK_MULTI) {
      const k = ty * L.w + tx, c = (this.multi.get(k) || 0) + 1; this.multi.set(k, c);
      this.coinPop(tx, ty, pid); if (c >= 10) this.set(tx, ty, T.USED);
    } else if (t === T.BRICK && big) { this.breakBrick(tx, ty); this.S.score(pid, 50); }
  }
  breakBrick(tx, ty) { this.set(tx, ty, T.EMPTY); this.S.fx(['x', tx, ty]); }
  coinPop(tx, ty, pid) { this.S.addCoin(pid); this.S.fx(['c', tx, ty, pid]); }
  bumpAbove(tx, ty, pid) {
    const x = tx * TILE + 8, y = ty * TILE;
    for (const e of this.enemies) if (e.st < ES.SQUASH && e.type !== ENEMY.BOSS && e.type !== ENEMY.WORM && Math.abs(e.y - y) < 4 && Math.abs(e.x - x) < 14) { this.die(e, e.x < x ? -1 : 1); this.award(pid, 200, e.x, e.y - 14); this.S.stat(pid, 'kills', 1); }
    if (this.L.get(tx, ty - 1) === T.COIN) { this.set(tx, ty - 1, T.EMPTY); this.coinPop(tx, ty - 1, pid); }
    for (const it of this.items) if (it.st && Math.abs(it.y - y) < 4 && Math.abs(it.x - x) < 14) { it.vy = -4; it.vx = -it.vx || (it.x < x ? -1 : 1); }
  }

  // ------------------------------------------------------------ events from players
  event(pid, ev) {
    const [k, a, b, c] = ev, S = this.S;
    const E = () => this.enemies.find((e) => e.id === a && !e.gone && e.st !== ES.DEAD && e.st !== ES.SQUASH);
    switch (k) {
      case 'coin': if (this.L.get(a, b) === T.COIN) { this.set(a, b, T.EMPTY); S.addCoin(pid); } break;
      case 'bump': this.bumpTile(a, b, !!c, pid); break;
      case 'pound': {
        const t = this.L.get(a, b);
        if (isBox(t) || t === T.BRICK || t === T.BRICK_MULTI) this.bumpTile(a, b, !!c, pid, false); break;
      }
      case 'smash': {
        const t = this.L.get(a, b);
        if (!isSolid(t) || t === T.GROUND || t === T.GATE) break;
        if (t === T.BOX_COIN || t === T.BRICK_MULTI) this.coinPop(a, b, pid);
        const kind = { [T.BOX_POWER]: ITEM.MATCH, [T.BOX_SMOKE]: ITEM.SMOKE, [T.BOX_TORCH]: ITEM.TORCH, [T.BOX_BAND]: ITEM.BAND, [T.BOX_LEAF]: ITEM.LEAF, [T.BOX_MEGA]: ITEM.LEAF }[t];
        this.breakBrick(a, b); S.score(pid, 50);
        if (kind !== undefined) this.spawnItems(kind, a, b, 1, pid);
        break;
      }
      case 'stomp': {
        const e = E(); if (!e) break;
        if (e.type === ENEMY.BOSS) { if (e.st !== ES.HURT) this.hitBoss(e, pid, c ? 1.5 : 1); break; }
        const pts = Math.min(1600, 100 * 2 ** clamp(b, 1, 5));
        if (e.type === ENEMY.BEETLE) {
          if (e.st === ES.SLIDE || e.st === ES.WALK) { e.st = ES.SHELL; e.vx = 0; e.t = 0; } else break;
        } else { this.squash(e); S.stat(pid, 'kills', 1); }
        this.award(pid, pts, e.x, e.y - 16); this.S.fx(['p', Math.round(e.x), Math.round(e.y)]);
        break;
      }
      case 'kill': {
        const e = E(); if (!e || e.type === ENEMY.BOSS) break;
        const p = S.pos(pid); this.die(e, p && p.x > e.x ? -1 : 1);
        this.award(pid, 200, e.x, e.y - 16); S.stat(pid, 'kills', 1); break;
      }
      case 'kick': { const e = E(); if (!e || e.type !== ENEMY.BEETLE || e.st !== ES.SHELL) break; e.st = ES.SLIDE; e.dir = b < 0 ? -1 : 1; e.vx = 4.1 * e.dir; e.t = 0; e.by = pid; this.award(pid, 100, e.x, e.y - 14); break; }
      case 'ringboss': { const e = E(); if (!e || e.st === ES.HURT || !e.awake) break; e.ring++; this.S.fx(['k', Math.round(e.x), Math.round(e.y - 20)]); if (e.ring >= 5) { e.ring = 0; this.hitBoss(e, pid, 1); } break; }
      case 'item': {
        const it = this.items.find((i) => i.id === a && i.st && !i.gone); if (!it) break;
        it.gone = true;
        if (it.kind === ITEM.LEAF) { S.life(1); }
        this.award(pid, 500, it.x, it.y - 18); S.fx(['g', pid, it.kind]); break;
      }
      case 'cp': if (!this.cp) { this.cp = true; S.fx(['cp']); } break;
      case 'gold': if (this.gold[a] === 0) { this.gold[a] = 1; S.fx(['gold', a, pid]); this.award(pid, 2000, this.def.gold[a].x, this.def.gold[a].y - 12); } break;
      case 'goal': S.onGoal(pid, clamp(a | 0, 0, 12)); break;
      case 'bubble': S.stat(pid, 'bubbles', 1); S.fx(['bb', pid, a, b]); break;
      case 'freed': if (a !== pid) { S.stat(a, 'rescues', 1); S.score(a, 1000); S.fx(['fr', pid, a]); } break;
      case 'quake': S.fx(['q', a, b, pid]); for (const e of this.enemies) if (e.st === ES.WALK && e.live && e.ground && (e.type === ENEMY.ASH || e.type === ENEMY.BEETLE) && Math.abs(e.x - a) < 34 && Math.abs(e.y - b) < 6) { if (e.type === ENEMY.ASH) { this.die(e, Math.sign(e.x - a) || 1); this.award(pid, 200, e.x, e.y - 14); S.stat(pid, 'kills', 1); } else { e.st = ES.SHELL; e.t = 0; e.vx = 0; } } break;
      case 'boing': S.fx(['bo', a, pid]); break;
    }
  }

  snapEnemies() {
    return this.enemies.filter((e) => e.live && !e.gone).map((e) => {
      const r = [e.id, e.type, Math.round(e.x * 4) / 4, Math.round(e.y * 4) / 4, e.st, e.dir];
      if (e.type === ENEMY.BOSS) r.push(Math.max(0, e.hp), e.max, e.awake ? 1 : 0);
      return r;
    });
  }
  snapItems() { return this.items.map((i) => [i.id, i.kind, Math.round(i.x * 4) / 4, Math.round(i.y * 4) / 4, i.st]); }
}

function nearest(list, x) { let b = null, d = 1e9; for (const p of list) if (Math.abs(p.x - x) < d) { d = Math.abs(p.x - x); b = p; } return b; }
