// Computer buddies in the sea. They search a coarse grid for a way through, so they never get stuck behind a rock.
import { Diver, podKind } from './diver.js';
import { E, P, tideX, beamState, dropState } from './omap.js';
const G = 20, HI = 53, WIN = 70;

// Which grid cells a swimmer fits in, worked out once per cell and shared by all buddies
class Grid {
  constructor(L) { this.L = L; this.W = Math.ceil(L.def.W / G); this.c = new Uint8Array(this.W * HI); }
  free(i, j) { if (i < 0 || j < 1 || i >= this.W || j >= HI) return false; const k = j * this.W + i; if (!this.c[k]) this.c[k] = this.L.blocked(i * G + 10, j * G + 10, 12) ? 2 : 1; return this.c[k] === 1; }
  // Next step from a toward b
  way(ax, ay, bx, by) {
    const cx = Math.floor(ax / G), i0 = cx - WIN, n = WIN * 2 + 1, seen = new Int16Array(n * HI).fill(-1), snap = (x, y) => { const i = Math.max(i0 + 1, Math.min(i0 + n - 2, Math.floor(x / G))), j = Math.max(1, Math.min(HI - 1, Math.floor(y / G))); for (let r = 0; r < 9; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r && this.free(i + a, j + b)) return [i + a, j + b]; return [i, j]; };
    const [ti, tj] = snap(bx, by), [si, sj] = snap(ax, ay), q = [[ti, tj]], D = [[1, 0], [0, 1], [-1, 0], [0, -1]]; seen[tj * n + ti - i0] = 4; let h = 0, ok = ti === si && tj === sj;
    while (h < q.length && !ok) { const [i, j] = q[h++]; for (let d = 0; d < 4; d++) { const a = i + D[d][0], b = j + D[d][1]; if (a < i0 || a >= i0 + n || b < 1 || b >= HI || seen[b * n + a - i0] >= 0 || !this.free(a, b)) continue; seen[b * n + a - i0] = d; if (a === si && b === sj) { ok = true; break; } q.push([a, b]); } }
    if (!ok) return null; let i = si, j = sj; const out = []; for (let k = 0; k < 7; k++) { const d = seen[j * n + i - i0]; if (d === 4 || d < 0) break; i -= D[d][0]; j -= D[d][1]; out.push([i * G + 10, j * G + 10]); } return out;
  }
}
const grids = new WeakMap(), gridOf = (L) => { let g = grids.get(L); if (!g || g.n !== L.open.size) { g = new Grid(L); g.n = L.open.size; grids.set(L, g); } return g; };

export class SeaBot {
  constructor(pid, char, { solo = false } = {}) { this.p = new Diver(pid, char); this.solo = solo; this.pid = pid; this.way = null; this.wait = 0; this.shakeT = 50 + pid * 13; this.still = 0; this.seed = pid * 31; }
  reset(x, y) { this.p.reset(x, y); this.way = null; this.wait = 0; }
  goal(env, humans) {
    const p = this.p, L = env.L, D = L.def, ahead = { x: p.x + 520, y: 0 };
    if (env.elim) { const pod = D.pods.find((q, i) => L.pods[i] <= env.t && q.x > p.x - 40 && q.x < p.x + 260); if (pod && !p.ride && !p.weapon) return pod; const foe = env.others.filter((o) => o.state === 'play' && Math.abs(o.x - p.x) < 420).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (foe && p.x > tideX(env.t) + 700 && (env.t + this.seed) % 900 < 520) return { x: foe.x - Math.sign(foe.x - p.x) * 120, y: foe.y + Math.sin(env.t / 40 + this.seed) * 60 }; }
    else {
      const bub = env.others.filter((o) => o.state === 'bubble' && Math.abs(o.x - p.x) < 700).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; if (bub && !env.enemies.some((e) => e.type === E.MEGA && e.st !== 4)) return bub;
      if (env.boss && env.boss.awake && env.boss.hp > 0 && p.x > D.boss.x0) { const b = env.boss, tent = env.enemies.find((e) => e.type === E.TENT && Math.abs(e.x - p.x) < 46); if (tent) return { x: p.x + (p.x > tent.x ? 120 : -120), y: p.y }; return { x: b.x + ((this.pid % 2 ? 1 : -1) * (170 + (this.pid % 3) * 34)), y: b.y - 10 + Math.sin(env.t / 50 + this.pid) * 80 }; }
      const lead = !this.solo && humans.filter((h) => h.state === 'play').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; if (lead) return { x: lead.x - lead.face * (40 + this.pid * 12), y: lead.y + ((this.pid % 3) - 1) * 34, stay: 50 };
      // On its own: gather this gate's pearls first
      const g = D.gates.findIndex((q, i) => !L.open.has(i) && q.x > p.x - 60 && q.x < p.x + 7500); if (g >= 0) { const l = D.pearls.filter((q, i) => q.g === g && !L.pearls[i]).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x)); if (l.length && l[0].x < p.x + 700) return l[0]; }
    }
    if (p.x + 520 > D.goal.x - 200) return { x: D.goal.x + 60, y: D.goal.y + 20 }; ahead.y = D.path[Math.min(D.path.length - 1, Math.floor(ahead.x / 64))][1]; const open = L.sky(p.x) && L.sky(p.x + 230); if (open && L.sky(ahead.x)) ahead.y = p.ride === P.SKI ? L.surf(p.x, env.t) : p.ride === P.FLY ? 150 : 300; return ahead;
  }
  input(env, humans = []) {
    const p = this.p, L = env.L, inp = { ax: 0, ay: 0, a: false, b: false, shake: 0 }; if (p.state === 'bubble') { if (--this.shakeT <= 0) { this.shakeT = 36; inp.shake = 1; } return inp; } if (p.state !== 'play') return inp;
    const g = this.goal(env, humans), D = L.def; if (g.stay && Math.hypot(g.x - p.x, g.y - p.y) < g.stay) { this.way = null; } else {
      if (--this.wait <= 0 || !this.way || !this.way.length) { this.wait = 16 + (this.pid % 5); this.way = gridOf(L).way(p.x, p.y, g.x, g.y); }
      let q = g; if (this.way && this.way.length) { while (this.way.length > 1 && Math.hypot(this.way[0][0] - p.x, this.way[0][1] - p.y) < 26) this.way.shift(); const w = this.way[Math.min(1, this.way.length - 1)]; q = { x: w[0], y: w[1] }; } const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; inp.ax = dx / d; inp.ay = dy / d;
      if (Math.hypot(g.x - p.x, g.y - p.y) > 200 && !p.dashCd && (env.t + this.seed) % 50 < 2) inp.a = true;
    }
    // Keep clear of anything dangerous
    for (const e of env.enemies) { if (e.st === 4 || e.st === 3 || e.type === E.MEGA) continue; const x = p.x - e.x, y = p.y - e.y, d = Math.hypot(x, y) || 1, r = e.type === E.KRAKEN ? 150 : 58; if (d < r) { inp.ax += (x / d) * 1.1; inp.ay += (y / d) * 1.3; } }
    for (const b of D.beams) if (b.x > p.x - 6 && b.x - p.x < 60 && beamState(b, env.t + 22) !== 'off') inp.ax = -0.4; for (const d of D.drops) if (Math.abs(d.x - p.x) < 34 && dropState(d, env.t).shake) inp.ax += p.x > d.x ? 1 : -1;
    for (const v of D.acid) if (p.x > v.x - 30 && p.x < v.x + v.w + 30 && p.y > v.y - 40) inp.ay = -1;
    const wide = L.sky(p.x) && L.sky(p.x + 230) && L.sky(p.x + 520); if (p.ride === P.FLY && wide) { inp.a = false; if (inp.ay > -0.5 && inp.ay < 0.5) inp.ay = 0; } if (p.ride === P.SKI && wide) { inp.ay = 0; inp.a = env.enemies.some((e) => e.type === E.MINE && e.x > p.x && e.x - p.x < 70 && Math.abs(e.y - p.y) < 30); }
    const m = Math.hypot(inp.ax, inp.ay); if (m > 1) { inp.ax /= m; inp.ay /= m; } const foe = env.enemies.some((e) => e.st !== 4 && e.st !== 3 && e.type !== E.MEGA && e.type !== E.SPIT && (e.x - p.x) * p.face > -20 && Math.hypot(e.x - p.x, e.y - p.y) < 270) || (env.elim && env.others.some((o) => o.state === 'play' && Math.hypot(o.x - p.x, o.y - p.y) < 280)); if (foe && (env.t + this.seed) % 70 < (env.elim ? 34 : 52)) inp.b = true;
    if (!g.stay && Math.hypot(p.x - (this.lx ?? 0), p.y - (this.ly ?? 0)) < 0.35) { if (++this.still > 90) { inp.ax = Math.cos(env.t / 9); inp.ay = Math.sin(env.t / 7); if (this.still > 130) this.still = 0; } } else this.still = 0; this.lx = p.x; this.ly = p.y; return inp;
  }
}
export { podKind };
