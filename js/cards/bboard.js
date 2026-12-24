// Where every bone lies on the table. A square half of a bone is 1 wide. The line runs left and right from the first bone, bends when it gets to
// the edge, and bones that are down never move unless the table has to get bigger. Every new bone goes where all the open ends keep the most room.
import { tile, isDouble, read } from './bones.js';

const DIR = [[-1, 0], [1, 0], [0, -1], [0, 1]], GAP = 0.24, DEEP = 5, TURN = { '1,0': -90, '-1,0': 90, '0,1': 0, '0,-1': 180 };
const box = (x0, y0, x1, y1) => ({ l: Math.min(x0, x1), r: Math.max(x0, x1), t: Math.min(y0, y1), b: Math.max(y0, y1) });

export class Board {
  constructor(spin, w = 28, h = 8.6) { this.spin = spin; this.w0 = w; this.h0 = Math.max(8.6, h); this.reset(1); }
  reset(k) { this.k = k; this.w = this.w0 * k; this.h = this.h0 * k; this.line = []; this.at = []; this.tips = [null, null, null, null]; }
  // Lays out this line. If it only grew, everything that was there stays.
  sync(line) {
    if (line.length < this.line.length || this.line.some((q, i) => q[0] !== line[i][0] || q[1] !== line[i][1])) this.reset(1);
    for (let i = this.line.length; i < line.length; i++) if (!this.put(line[i])) { this.reset(this.k * 1.12); i = -1; }
    return this;
  }
  free(b, skip) { if (b.l < -this.w / 2 || b.r > this.w / 2 || b.t < -this.h / 2 || b.b > this.h / 2) return false; for (let i = this.at.length - 1; i >= 0; i--) { const q = this.at[i].b; if (i !== skip && b.l < q.r + GAP && b.r > q.l - GAP && b.t < q.b + GAP && b.b > q.t - GAP) return false; } return true; }
  // The ways a bone can go on at a tip: across it if it's a double, straight on, or round the corner to either side
  ways(t, dbl) {
    const [x, y] = t.d, px = -y, py = x, out = [], add = (b, nx, ny, d, a, turn) => { if (this.free(b, t.i)) out.push({ b, t: { x: nx, y: ny, d, i: this.at.length }, a, turn }); };
    if (dbl) { add(box(t.x - px, t.y - py, t.x + x + px, t.y + y + py), t.x + x, t.y + y, t.d, [px, py], 0); if (out.length) return out; }
    add(box(t.x - px / 2, t.y - py / 2, t.x + 2 * x + px / 2, t.y + 2 * y + py / 2), t.x + 2 * x, t.y + 2 * y, t.d, t.d, 0);
    for (const s of [1, -1]) { const e = [px * s, py * s]; add(box(t.x - e[0] / 2, t.y - e[1] / 2, t.x + x + e[0] * 1.5, t.y + y + e[1] * 1.5), t.x + x / 2 + e[0] * 1.5, t.y + y / 2 + e[1] * 1.5, e, e, 1); }
    return out;
  }
  // How many more bones fit on at this tip, up to `deep`
  room(t, deep) { if (!deep) return 0; let top = 0; for (const w of this.ways(t, false)) { this.at.push(w); const n = 1 + this.room(w.t, deep - 1); this.at.pop(); if (n > top) top = n; if (top === deep) break; } return top; }
  put([id, arm]) {
    const [a, b] = tile(id), dbl = a === b; if (!this.line.length) { this.at.push({ b: dbl ? box(-0.5, -1, 0.5, 1) : box(-1, -0.5, 1, 0.5), a: dbl ? [0, 1] : [1, 0], id, first: a }); const e = dbl ? 0.5 : 1; this.tips = [{ x: -e, y: 0, d: DIR[0], i: 0 }, { x: e, y: 0, d: DIR[1], i: 0 }, null, null]; this.line.push([id, arm]); this.hub(); return true; }
    const R = read(this.line, this.spin), v = R.ends[arm].v; let best = null;
    for (const w of this.ways(this.tips[arm], dbl)) {
      this.at.push(w); let s = -w.turn * 2.5; const far = w.t; for (let k = 0; k < 4; k++) { const t = k === arm ? far : this.tips[k]; if (t) { const n = this.room(t, DEEP); s += n * (k === arm ? 2 : 1.5) - (n < 2 ? 8 : 0); } } this.at.pop(); if (w.turn) s -= Math.abs(w.b.t + w.b.b) * 0.04; if (!best || s > best.s) best = { ...w, s };
    }
    if (!best) return false; this.at.push({ b: best.b, a: best.a, id, first: v }); this.tips[arm] = best.t; this.line.push([id, arm]); this.hub(); return true;
  }
  // Once the spinner is covered on both sides its top and bottom open up
  hub() {
    const R = read(this.line, this.spin); if (R.hub < 0 || !R.ends[2] || this.tips[2]) return; const q = this.at[R.hub], cx = (q.b.l + q.b.r) / 2, cy = (q.b.t + q.b.b) / 2, [x, y] = q.a, len = 1, up = y ? [0, -1] : [-1, 0], dn = y ? [0, 1] : [1, 0]; this.tips[2] = { x: cx + up[0] * len, y: cy + up[1] * len, d: up, i: R.hub }; this.tips[3] = { x: cx + dn[0] * len, y: cy + dn[1] * len, d: dn, i: R.hub };
  }
  // Each bone as { id, x, y: its middle, rot }. The picture stands upright with the small number on top.
  get bones() { return this.at.map((q) => { const [a] = tile(q.id), r = TURN[q.a.map((v) => Math.sign(v) || 0).join()]; return { id: q.id, x: (q.b.l + q.b.r) / 2, y: (q.b.t + q.b.b) / 2, rot: isDouble(q.id) ? (q.a[1] ? 0 : 90) : q.first === a ? r : r + 180 }; }); }
  // Where a bone would land on each end that takes it, for the glowing spots
  ghost(id, arm) { const w = this.line.length ? this.pick(id, arm) : { b: isDouble(id) ? box(-0.5, -1, 0.5, 1) : box(-1, -0.5, 1, 0.5) }; return w && w.b; }
  pick(id, arm) { const save = [this.line.length, this.at.length, [...this.tips]], ok = this.put([id, arm]), q = ok ? this.at[this.at.length - 1] : null; this.line.length = save[0]; this.at.length = save[1]; this.tips = save[2]; if (q) return q; const t = this.tips[arm], [x, y] = t.d; return { b: box(t.x - Math.abs(y) / 2, t.y - Math.abs(x) / 2, t.x + x * 1.4 + Math.abs(y) / 2, t.y + y * 1.4 + Math.abs(x) / 2) }; }
  // Everything on the table plus the room the next bone needs at each open end
  reach() { const B = { ...this.bounds }; for (const t of this.tips) if (t) { const w = this.ways(t, false)[0]?.b; if (w) { B.l = Math.min(B.l, w.l); B.r = Math.max(B.r, w.r); B.t = Math.min(B.t, w.t); B.b = Math.max(B.b, w.b); } } return B; }
  get bounds() { const l = this.at.map((q) => q.b); return l.length ? { l: Math.min(...l.map((q) => q.l)), r: Math.max(...l.map((q) => q.r)), t: Math.min(...l.map((q) => q.t)), b: Math.max(...l.map((q) => q.b)) } : { l: -1, r: 1, t: -1, b: 1 }; }
}
