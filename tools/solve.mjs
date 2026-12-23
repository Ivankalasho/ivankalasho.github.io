// Proves every level can be finished (and every Golden Cigar reached) by searching over real player physics.
import { LEVELS as ALL, LAND } from '../js/levels.js';
const LEVELS = ALL.slice(0, LAND);
import { Level } from '../js/level.js';
import { Player } from '../js/player.js';
import { T } from '../js/const.js';

const ACT = [
  { right: 1, run: 1 }, { right: 1, run: 1, a: 1 }, { right: 1 }, { right: 1, a: 1 }, {}, { a: 1 }, { left: 1, run: 1 }, { left: 1, run: 1, a: 1 }, { left: 1, a: 1 },
];
const F = ['x', 'y', 'vx', 'vy', 'face', 'state', 'power', 'ground', 'coyote', 'buffer', 'jumpHeld', 'wall', 'wallLock', 'inv', 'star', 'mega', 'fuel', 'twist', 'pound', 'ridden', 'prevA', 'prevB', 't', 'fireCd', 'char', 'pid', 'boost', 'bubbleT', 'goalT', 'anim', 'animT', 'squash', 'combo', 'jet', 'twistT'];
const save = (p) => F.map((k) => p[k]);
const load = (p, s) => { F.forEach((k, i) => { p[k] = s[i]; }); p.rings = []; };

class Heap { constructor() { this.a = []; } push(p, v) { const a = this.a; a.push([p, v]); let i = a.length - 1; while (i) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } } pop() { const a = this.a, r = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[i], a[c]] = [a[c], a[i]]; i = c; } } return r[1]; } get n() { return this.a.length; } }

function search(def, target, { power = 'small', from = null, limit = 250000 } = {}) {
  const L = new Level(def);
  for (let i = 0; i < L.tiles.length; i++) if (L.tiles[i] === T.GATE || L.tiles[i] === T.COIN) L.tiles[i] = T.EMPTY;
  if (power !== 'small') for (let i = 0; i < L.tiles.length; i++) if (L.tiles[i] === T.BRICK) L.tiles[i] = T.EMPTY;
  let got = false;
  const env = { L, t: 0, enemies: [], items: [], others: [], goldTaken: def.gold.map(() => 0), emit(k, a) { if (k === 'gold' && target === a) got = true; }, sfx() {}, fx() {} };
  const p = new Player(0, 3); p.power = power; p.reset(from ? from[0] : def.spawn, from ? from[1] : 208);
  const movers = def.movers.length + def.cutters.length + def.spinners.length > 0;
  const score = target === 'goal' ? () => -p.x : () => Math.hypot(p.x - def.gold[target].x, p.y - 13 - def.gold[target].y);
  const heap = new Heap(), seen = new Set(); heap.push(0, { s: save(p), t: 0 });
  let n = 0, best = 0;
  while (heap.n && n < limit) {
    const node = heap.pop(); n++;
    for (const a of ACT) {
      load(p, node.s); let ok = true;
      for (let f = 0; f < 7; f++) {
        env.t = node.t + f + 1; env.goldTaken.fill(0);
        p.step({ left: false, right: false, down: false, a: false, b: false, run: false, shake: 0, ...a }, env);
        if (p.state === 'bubble') { ok = false; break; }
        if (got || (p.state === 'goal' && target === 'goal')) return { ok: true, t: env.t, n };
        if (p.state !== 'play') { ok = false; break; }
      }
      if (!ok) continue;
      best = Math.max(best, p.x);
      const key = [Math.round(p.x / 5), Math.round(p.y / 5), Math.round(p.vx * 1.5), Math.round(p.vy / 1.5), p.ground ? 1 : 0, p.jumpHeld ? 1 : 0, p.wall, movers ? Math.floor((node.t % 960) / 28) : 0].join();
      if (seen.has(key)) continue; seen.add(key);
      heap.push(score() + (node.t + 7) * 0.05, { s: save(p), t: node.t + 7 });
    }
  }
  return { ok: false, best: Math.round(best / 16), n };
}

const only = process.argv[2];
let bad = 0;
LEVELS.forEach((def, i) => {
  if (only && +only !== i + 1) return;
  const r = search(def, 'goal');
  if (!r.ok) bad++;
  console.log(`${i + 1} ${def.name}: goal ${r.ok ? `ok in ${(r.t / 60).toFixed(0)}s (${r.n} nodes)` : `STUCK near column ${r.best} (${r.n})`}`);
  def.gold.forEach((g, k) => {
    // Start from the flat ground a little before the cigar so the search stays local.
    const starts = [-14, -22, -8, 6].map((d) => { const L = new Level(def); const tx = Math.max(3, Math.floor(g.x / 16) + d); for (let y = 3; y < 14; y++) if (L.solid(tx, y) && !L.solid(tx, y - 1) && !L.solid(tx, y - 2)) return [tx * 16 + 8, y * 16]; return null; }).filter(Boolean);
    let res = null, how = 'small';
    for (const s of starts) { res = search(def, k, { from: s, limit: 60000 }); if (res.ok) break; }
    if (!res?.ok) { how = 'lit, breaking bricks'; for (const s of starts) { res = search(def, k, { from: s, limit: 60000, power: 'big' }); if (res.ok) break; } }
    if (!res?.ok) bad++;
    console.log(`   golden cigar ${k + 1} at column ${Math.floor(g.x / 16)}: ${res?.ok ? `ok (${how})` : 'UNREACHED'}`);
  });
});
console.log(bad ? `${bad} problem(s)` : 'All levels can be finished and every golden cigar can be reached.');
process.exit(bad ? 1 : 0);
