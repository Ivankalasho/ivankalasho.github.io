// Computer buddies: they run with you, jump what needs jumping, and come to pop your bubble.
import { Player } from './player.js';
import { T, TILE, ENEMY, ES, isSolid } from './const.js';
import { cutterState, moverPos } from './level.js';

export class Bot {
  constructor(pid, char, { solo = false } = {}) { this.p = new Player(pid, char); this.hold = 0; this.solo = solo; this.think = 0; this.stuck = 0; this.lastX = 0; this.shakeT = 60 + pid * 17; this.lag = 26 + pid * 11; }
  reset(x, y) { this.p.power = this.p.char === 8 ? 'big' : 'small'; this.p.reset(x, y); this.hold = 0; this.stuck = 0; }

  input(env, humans) {
    const p = this.p, L = env.L, inp = { left: false, right: false, down: false, a: false, b: false, run: false, shake: 0 };
    if (p.state === 'bubble') { if (--this.shakeT <= 0) { this.shakeT = 40; inp.shake = 1; } return inp; }
    if (p.state !== 'play') return inp;
    let tx = p.x + 200;
    if (!this.solo && humans.length) {
      const bub = humans.find((h) => h.state === 'bubble' && Math.abs(h.x - p.x) < 260);
      const lead = bub || humans.reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a));
      tx = lead.state === 'done' || lead.state === 'goal' ? p.x + 200 : lead.x - (bub ? 0 : lead.face * this.lag);
      if (bub && Math.abs(tx - p.x) < 14 && p.ground && bub.y < p.y - 30) this.hold = 16;
    }
    let dir = tx > p.x + 12 ? 1 : tx < p.x - 12 ? -1 : 0;
    if (dir) {
      const far = Math.abs(tx - p.x) > 60; inp.run = far;
      const look = 10 + Math.abs(p.vx) * 9, foot = Math.floor((p.y - 4) / TILE), ax = p.x + dir * look;
      const tile = (x, y) => L.get(Math.floor(x / TILE), y);
      const wallAhead = isSolid(tile(p.x + dir * (p.w / 2 + 8 + Math.abs(p.vx) * 4), foot)) || isSolid(tile(p.x + dir * (p.w / 2 + 5), foot - 1));
      const floorAt = (x) => { for (let y = foot + 1; y < 15; y++) { const t = tile(x, y); if (isSolid(t) || t === T.PLANK) return y; if (t === T.EMBER) return 99; } for (const m of L.def.movers) { const [mx, my] = moverPos(m, env.t + 12); if (x > mx && x < mx + m.w && my > p.y - 20) return my / 16; } return 99; };
      const gap = p.ground && floorAt(ax) === 99;
      const foe = env.enemies.some((e) => e.st !== ES.DEAD && e.st !== ES.SQUASH && !e.hid && e.type !== ENEMY.MOTH && (e.x - p.x) * dir > 0 && (e.x - p.x) * dir < 34 + Math.abs(p.vx) * 8 && Math.abs(e.y - p.y) < 26);
      const cut = L.def.cutters.find((c) => (c.x - p.x) * dir > 8 && (c.x - p.x) * dir < 42);
      if (cut) { const s = cutterState(cut, env.t + 14).phase; if (s === 'warn' || s === 'slam' || s === 'down') dir = 0; }
      if (dir > 0) inp.right = true; else if (dir < 0) inp.left = true;
      if (p.ground && dir && (wallAhead || gap || foe)) this.hold = gap || wallAhead ? 26 : 13;
      // Jump again from a ledge we failed to clear
      if (p.ground && Math.abs(p.x - this.lastX) < 0.3) { if (++this.stuck > 40) { this.hold = 28; this.stuck = 0; } } else this.stuck = 0;
      if (p.wall === dir && !p.ground && p.vy > 0.5 && this.hold <= 0 && env.t % 9 === 0) this.hold = 14;
      if (p.power === 'smoke' && foe && env.t % 24 < 2) inp.b = true;
      if (p.power === 'torch' && !p.ground && p.vy > 0 && floorAt(p.x + dir * 10) === 99) inp.a = true;
    }
    if (this.hold > 0) { this.hold--; if (!(p.ground && p.prevA)) inp.a = true; }
    this.lastX = p.x;
    return inp;
  }
}
