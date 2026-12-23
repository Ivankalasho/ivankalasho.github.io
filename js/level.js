// Level container plus the hazards and platforms whose position depends only on the level clock.
// Because they are pure functions of time, every phone sees them in exactly the same place without any network traffic.
import { T, TILE, ROWS, isSolid } from './const.js';

export class Level {
  constructor(def) {
    this.def = def;
    this.w = def.w;
    this.tiles = Uint8Array.from(def.tiles);
    this.pxw = def.w * TILE;
    this.version = 0;
    this.dirty = new Set();
  }
  get(tx, ty) {
    if (tx < 0 || tx >= this.w) return T.HARD;
    if (ty < 0 || ty >= ROWS) return T.EMPTY;
    return this.tiles[ty * this.w + tx];
  }
  set(tx, ty, v) {
    if (tx < 0 || tx >= this.w || ty < 0 || ty >= ROWS) return;
    const i = ty * this.w + tx;
    if (this.tiles[i] === v) return;
    this.tiles[i] = v;
    this.version++;
    this.dirty.add(tx);
  }
  solid(tx, ty) { return isSolid(this.get(tx, ty)); }
  solidAt(x, y) { return this.solid(Math.floor(x / TILE), Math.floor(y / TILE)); }
  rectSolid(l, t, r, b) {
    for (let ty = Math.floor(t / TILE); ty <= Math.floor((b - 0.01) / TILE); ty++)
      for (let tx = Math.floor(l / TILE); tx <= Math.floor((r - 0.01) / TILE); tx++)
        if (this.solid(tx, ty)) return true;
    return false;
  }
}

export function moverPos(m, t) {
  const s = (1 - Math.cos(2 * Math.PI * (t / m.period + (m.ph || 0)))) / 2;
  return [m.x + m.ax * s, m.y + m.ay * s];
}

// Guillotine cutter: waits at the top, rattles, slams, rests, rises.
export function cutterState(c, t) {
  const p = (((t / c.period + (c.ph || 0)) % 1) + 1) % 1;
  if (p < 0.45) return { off: 0, phase: 'up' };
  if (p < 0.58) return { off: 0, phase: 'warn' };
  if (p < 0.62) return { off: ((p - 0.58) / 0.04) * c.len, phase: 'slam' };
  if (p < 0.76) return { off: c.len, phase: 'down' };
  return { off: c.len * (1 - (p - 0.76) / 0.24), phase: 'rise' };
}

export function spinnerPoints(s, t) {
  const a = t * s.spd + (s.ph || 0);
  const out = [];
  for (let i = 0; i < s.len; i++) out.push([s.x + Math.cos(a) * i * 9, s.y + Math.sin(a) * i * 9]);
  return out;
}

// ---------------------------------------------------------------- builder
const CH = {
  B: T.BRICK, C: T.BOX_COIN, P: T.BOX_POWER, S: T.BOX_SMOKE, J: T.BOX_TORCH, G: T.BOX_BAND,
  L: T.BOX_LEAF, M: T.BRICK_MULTI, H: T.HARD, h: T.HIDDEN, o: T.COIN, '=': T.PLANK, X: T.BOX_MEGA, '#': T.GROUND,
};

export class Builder {
  constructor(name, theme, w, blurb) {
    this.d = {
      name, theme, w, blurb, tiles: new Uint8Array(w * ROWS), enemies: [], movers: [], cutters: [], spinners: [], gold: [],
      cp: null, goal: null, boss: null, spawn: 3 * TILE,
    };
    this.g(0, w - 1);
  }
  put(x, y, v) { if (x >= 0 && x < this.d.w && y >= 0 && y < ROWS) this.d.tiles[y * this.d.w + x] = v; return this; }
  g(x0, x1, top = 13) { for (let x = x0; x <= x1; x++) for (let y = top; y < ROWS; y++) this.put(x, y, T.GROUND); return this; }
  gap(x, n) { for (let i = 0; i < n; i++) for (let y = 0; y < ROWS; y++) if (y >= 10) this.put(x + i, y, T.EMPTY); return this; }
  row(x, y, s) { [...s].forEach((c, i) => { if (c !== '.' && c !== ' ') this.put(x + i, y, CH[c]); }); return this; }
  fill(x0, y0, x1, y1, v) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) this.put(x, y, v); return this; }
  tube(x, h, worm = false, base = 13) {
    const top = base - h;
    this.put(x, top, T.TUBE_TL).put(x + 1, top, T.TUBE_TR);
    for (let y = top + 1; y < base; y++) this.put(x, y, T.TUBE_BL).put(x + 1, y, T.TUBE_BR);
    if (worm) this.d.enemies.push({ type: 'WORM', x: (x + 1) * TILE, y: top * TILE });
    return this;
  }
  stairs(x, n, dir = 1, base = 12) {
    for (let i = 0; i < n; i++) { const h = dir > 0 ? i + 1 : n - i; for (let k = 0; k < h; k++) this.put(x + i, base - k, T.HARD); }
    return this;
  }
  coins(x, y, n) { for (let i = 0; i < n; i++) this.put(x + i, y, T.COIN); return this; }
  arc(x, y, n) { for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; this.put(x + i, Math.round(y - 2 * (1 - u * u)), T.COIN); } return this; }
  e(type, ...xs) { for (const p of xs) { const [x, y] = Array.isArray(p) ? p : [p, 12]; this.d.enemies.push({ type, x: x * TILE + 8, y: (y + 1) * TILE }); } return this; }
  mover(x, y, w, dx, dy, period = 240, ph = 0) { this.d.movers.push({ x: x * TILE, y: y * TILE, w: w * TILE, ax: dx * TILE, ay: dy * TILE, period, ph }); return this; }
  cutter(x, top, drop, period = 190, ph = 0) { this.d.cutters.push({ x: x * TILE, y: top * TILE, len: drop * TILE, period, ph }); return this; }
  spin(x, y, len, spd = 0.035, ph = 0) { this.d.spinners.push({ x: x * TILE + 8, y: y * TILE + 8, len, spd, ph }); this.put(x, y, T.HARD); return this; }
  gold(x, y) { this.d.gold.push({ x: x * TILE + 8, y: y * TILE + 8 }); return this; }
  spring(x, y = 12) { return this.put(x, y, T.SPRING); }
  conv(x0, x1, dir) { for (let x = x0; x <= x1; x++) this.put(x, 13, dir > 0 ? T.CONV_R : T.CONV_L); return this; }
  ember(x, n) { for (let i = 0; i < n; i++) { for (let y = 10; y < 13; y++) this.put(x + i, y, T.EMPTY); this.put(x + i, 13, T.EMBER).put(x + i, 14, T.EMBER_DEEP); } return this; }
  cp(x, y = 13) { this.d.cp = { x: x * TILE + 8, y: y * TILE }; return this; }
  goal(x) { this.d.goal = { x: x * TILE + 8, y: 13 * TILE }; return this; }
  done() { return this.d; }
}
