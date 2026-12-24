// Computer soldiers: they find their way over the whole map, see, react, aim with a human wobble, reload, and know what to do with each gun
import { NAV } from './nav.js';
import { newBody, move, eye, turn, tall } from './gmove.js';
import { GUNS, G, STAB } from './guns.js';

const CELL = 1.25; let N = null;
export function nav() {
  if (N) return N; const s = atob(NAV), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const v = new DataView(b.buffer), n = v.getUint16(0, true), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), at = new Map(), E = []; let o = 2;
  for (let i = 0; i < n; i++, o += 4) { const a = v.getInt8(o), c = v.getInt8(o + 1); X[i] = a * CELL; Z[i] = c * CELL; Y[i] = v.getInt16(o + 2, true) / 100; const k = a + ',' + c; (at.get(k) || at.set(k, []).get(k)).push(i); } const cnt = b.subarray(o, o + n); o += n; if (o % 2) o++;
  for (let i = 0; i < n; i++) { const l = []; for (let k = 0; k < cnt[i]; k++, o += 2) l.push(v.getUint16(o, true)); E.push(l); } return (N = { n, X, Y, Z, at, E, g: new Float32Array(n), from: new Int32Array(n), seen: new Uint32Array(n), run: 0 });
}
// The closest spot, on this side of the wall
export function near(x, y, z, W) { const M = nav(), a = Math.round(x / CELL), c = Math.round(z / CELL); let best = -1, d = 1e9; for (let r = 0; r < 4 && (best < 0 || (W && d > 5 && r < 3)); r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for (const k of M.at.get(a + i + ',' + (c + j)) || []) { const e = Math.hypot(M.X[k] - x, M.Z[k] - z) + Math.abs(M.Y[k] - y) * 2.5 + (W && !W.sees(x, y + 0.6, z, M.X[k], M.Y[k] + 0.6, M.Z[k]) ? 6 : 0); if (e < d) { d = e; best = k; } } } return best; }
// Shortest way from one spot to another; the result is a list of spots, with the jump ones marked
export function route(a, b, wild = 0) {
  const M = nav(); if (a < 0 || b < 0) return []; const run = ++M.run, H = [[0, a]]; M.g[a] = 0; M.from[a] = -1; M.seen[a] = run; const h = (i) => Math.hypot(M.X[i] - M.X[b], M.Z[i] - M.Z[b], M.Y[i] - M.Y[b]); let left = 3000;
  while (H.length && left-- > 0) {
    const [f, i] = H[0], l = H.pop(); if (H.length) { let k = 0; H[0] = l; for (;;) { let c = 2 * k + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= H[k][0]) break; [H[c], H[k]] = [H[k], H[c]]; k = c; } }
    if (i === b) { const p = []; for (let k = b; k >= 0; k = M.from[k]) p.push(k); return p.reverse(); } if (f - h(i) > M.g[i] + 0.01) continue;
    for (const e of M.E[i]) { const k = e & 32767, w = Math.hypot(M.X[k] - M.X[i], M.Z[k] - M.Z[i]) * (1 + wild * ((k * 7919) % 97) / 97) + (e > 32767 ? 1.6 : 0) + Math.abs(M.Y[k] - M.Y[i]) * 0.4, g = M.g[i] + w; if (M.seen[k] !== run || g < M.g[k] - 1e-4) { M.seen[k] = run; M.g[k] = g; M.from[k] = i; let q = H.push([g + h(k), k]) - 1; while (q > 0) { const u = (q - 1) >> 1; if (H[u][0] <= H[q][0]) break; [H[u], H[q]] = [H[q], H[u]]; q = u; } } }
  }
  return [];
}
// How good they are: turning, wobble, how long until they react, how fast they pull the trigger
const SKILL = [{ turn: 2.3, err: 0.15, wait: 64, trig: 0.32, see: 26 }, { turn: 3.3, err: 0.108, wait: 48, trig: 0.45, see: 36 }, { turn: 6.5, err: 0.05, wait: 22, trig: 0.75, see: 60 }];
const LIKE = { shotgun: 6, uzi: 8, knife: 0, sniper: 32, claymore: 14, rocket: 14, lmg: 18, m4: 16, ak: 15, smg: 10 };

export class GunBot {
  constructor(pid, skill = 1) { this.pid = pid; this.skill = skill; this.p = newBody(); this.reset(0, 0, 0, 0); }
  reset(x, y, z, yaw) { this.p = newBody(x, y, z, yaw); this.way = []; this.at = 0; this.goal = -1; this.foe = -1; this.sight = 0; this.lost = 999; this.ex = this.ey = 0; this.ea = Math.random() * 6; this.ammo = 0; this.gun = -1; this.load = 0; this.wait = 0; this.burst = 0; this.side = 1; this.sideT = 0; this.stuck = 0; this.lx = x; this.lz = z; this.stabT = 0; this.shots = 0; this.stabs = 0; this.re = 0; this.lay = 60; this.duck = 0; this.lk = null; this.aiming = false; }
  go(to, wild, W) { const p = this.p; this.way = route(near(p.x, p.y, p.z, W), to, wild); this.at = this.way.length > 1 ? 1 : 0; this.goal = to; this.stuck = 0; }
  // One sixtieth of a second. M: the match, q: this player there
  think(M, q) {
    const p = this.p, K = SKILL[this.skill] || SKILL[1], W = M.W, g = GUNS[M.gunOf(q)], live = M.t >= 0 && !M.over, foes = [...M.ks.values()].filter((o) => o !== q && o.alive && !o.loading); // Easy and Normal computers calm down when they get far ahead of the people, so it stays close
    let top = -1; for (const o of M.ks.values()) if (!o.brain && o.lvl > top) top = o.lvl; const ease = this.skill < 2 && top >= 0 ? 1 + (this.skill ? 0.4 : 0.6) * Math.max(0, Math.min(5, q.lvl - top + (this.skill ? 0 : 1))) : 1;
    if (this.gun !== M.gunOf(q)) { this.gun = M.gunOf(q); this.ammo = g.mag; this.load = 0; this.wait = 26; this.lay = 40; }
    if (this.wait > 0) this.wait--; if (this.stabT > 0) this.stabT--; if (this.sideT-- <= 0) { this.side = Math.random() < 0.5 ? -1 : 1; this.sideT = 25 + Math.random() * 60; } if (this.lay > 0) this.lay--; if (this.duck > 0) this.duck--;
    if (this.load > 0 && --this.load === 0) this.ammo = g.mag; if (this.load === 0 && g.mag && this.ammo <= 0) this.load = Math.round(g.load * 60 * (1.25 - this.skill * 0.12));
    // ---- looking around
    if ((M.t + this.pid * 3) % 8 === 0) {
      let best = null, bs = 1e9; const ey = eye(p); for (const o of foes) { const s = o.ps, dx = s.x - p.x, dz = s.z - p.z, dy = s.y - p.y, d = Math.hypot(dx, dy, dz); if (d > K.see + (o.loud > M.t - 60 ? 30 : 0)) continue; const a = Math.abs(turn(Math.atan2(-dx, -dz) - p.yaw)); if (a > 1.15 && d > 4.5 && !(o.loud > M.t - 50 && d < 26) && !(q.by === o.pid && M.t - q.hurtT < 70)) continue; if (!W.sees(p.x, ey, p.z, s.x, s.y + tall(s) - 0.2, s.z) && !W.sees(p.x, ey, p.z, s.x, s.y + 0.9, s.z)) continue; const w = d + (o.pid === this.foe ? -7 : 0) + a * 3; if (w < bs) { bs = w; best = o; } }
      if (best) { if (best.pid !== this.foe) { this.sight = 0; this.ex = (Math.random() - 0.5) * 3; this.ey = (Math.random() - 0.5) * 2; } this.foe = best.pid; this.lost = 0; } else if (this.lost < 900) this.lost += 8; if (this.lost > 110) { this.foe = -1; this.sight = 0; }
    }
    const foe = this.foe >= 0 ? foes.find((o) => o.pid === this.foe) : null; if (!foe) this.foe = -1; const seen = foe && this.lost < 12; if (seen) this.sight++;
    const s = foe?.ps, dx = s ? s.x - p.x : 0, dz = s ? s.z - p.z : 0, dist = s ? Math.hypot(dx, s.y - p.y, dz) : 99, like = LIKE[g.id] ?? 12;
    // ---- where to go
    let closest = null, cd = 1e9; for (const o of foes) { const d = Math.hypot(o.ps.x - p.x, o.ps.z - p.z) + Math.abs(o.ps.y - p.y) * 2; if (d < cd) { cd = d; closest = o; } }
    if (--this.re <= 0 || this.at >= this.way.length) {
      this.re = 70 + Math.random() * 80; const T = nav(); let to = -1; if (g.mine && this.lay > 150 && closest) { let far = -1; for (let i = 0; i < 14; i++) { const k = Math.floor(Math.random() * T.n), d = Math.hypot(T.X[k] - closest.ps.x, T.Z[k] - closest.ps.z), m = Math.hypot(T.X[k] - p.x, T.Z[k] - p.z); if (m < 16 && d - m * 0.4 > far) { far = d - m * 0.4; to = k; } } }
      else if (seen && like > 8 && dist < like * 0.6) { let b = 1e9; for (let i = 0; i < 12; i++) { const k = Math.floor(Math.random() * T.n), m = Math.hypot(T.X[k] - p.x, T.Z[k] - p.z), d = Math.abs(Math.hypot(T.X[k] - s.x, T.Z[k] - s.z) - like); if (m < 12 && d < b) { b = d; to = k; } } }
      else if (closest) { const o = closest.ps, k = near(o.x, o.y, o.z); if (g.id === 'sniper' && cd < 30 && Math.random() < 0.6) { let hi = -9; for (let i = 0; i < 20; i++) { const c = Math.floor(Math.random() * T.n), m = Math.hypot(T.X[c] - p.x, T.Z[c] - p.z); if (m < 26 && T.Y[c] - m * 0.05 > hi) { hi = T.Y[c] - m * 0.05; to = c; } } } else to = k; }
      if (to < 0) to = Math.floor(Math.random() * T.n); this.go(to, seen ? 0 : 0.9, W);
    }
    const T = nav(); let wx = 0, wz = 0, jump = false, sprint = false; while (this.at < this.way.length) { const k = this.way[this.at], ax = T.X[k] - p.x, az = T.Z[k] - p.z, d = Math.hypot(ax, az); if (d < 0.42 && Math.abs(T.Y[k] - p.y) < 1.2) { this.at++; continue; } wx = ax / d; wz = az / d; const pk = this.way[this.at - 1], e = pk >= 0 ? T.E[pk].find((v) => (v & 32767) === k) : 0; if (e > 32767 && p.ground && d < 1.35) jump = true; break; }
    // fighting: keep moving sideways, come closer or back off as the gun likes
    let hold = false; if (seen && g.id !== 'knife') { const near2 = dist < like * 1.25; if (near2 && dist > 2.4) { const l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l, k = g.mine ? -1 : dist < like * 0.5 ? -0.5 : dist > like ? 0.5 : 0; const sx = -fz * this.side + fx * k, sz = fx * this.side + fz * k, m = Math.hypot(sx, sz), tx = p.x + (sx / m) * 0.9, tz = p.z + (sz / m) * 0.9, f = W.floor(tx, tz, p.y); if (f > p.y - 0.6 && f < p.y + 0.5 && W.sees(p.x, p.y + 0.7, p.z, tx, p.y + 0.7, tz)) { wx = sx / m; wz = sz / m; jump = false; } else { this.sideT = 0; wx = wz = 0; } hold = true; this.at = this.way.length; this.re = Math.min(this.re, 40); } if (g.id === 'sniper' && dist > 12) { wx *= 0.35; wz *= 0.35; hold = true; } }
    if (seen && g.id === 'knife' && dist < 14) { const l = Math.hypot(dx, dz) || 1; if (Math.abs(s.y - p.y) < 1 && W.sees(p.x, p.y + 0.5, p.z, s.x, s.y + 0.5, s.z)) { wx = dx / l; wz = dz / l; jump = false; sprint = dist > (this.skill === 2 ? 3 : 6); this.at = this.way.length; this.re = Math.min(this.re, 20); } }
    // ---- aiming
    const err = K.err * ease * (0.45 + 1.5 * Math.exp(-this.sight / 45)) * (1 + (s ? Math.hypot(s.vx || 0, s.vz || 0) * 0.07 : 0)); this.ea += 0.045; if (s) { const r = 1 / Math.max(1.2, dist * 0.25 + 0.6); this.ex += (Math.sin(this.ea * 1.3 + this.pid) - this.ex) * 0.05; this.ey += (Math.sin(this.ea * 0.9 + 2) - this.ey) * 0.05; void r; }
    let yaw = p.yaw, pit = 0; if (seen || (foe && this.lost < 60)) { const ty = g.rocket && s.ground !== false ? s.y + 0.35 : s.y + tall(s) - (this.skill === 2 ? 0.3 : 0.5), lead = g.rocket ? dist / 34 : 0.02; const ax = s.x + (s.vx || 0) * lead - p.x, az = s.z + (s.vz || 0) * lead - p.z; yaw = Math.atan2(-ax, -az) + this.ex * err; pit = Math.atan2(ty - eye(p), Math.hypot(ax, az)) + this.ey * err * 0.8; } else if (wx || wz) { yaw = Math.atan2(-wx, -wz); if (q.by >= 0 && M.t - q.hurtT < 50) { const o = M.ks.get(q.by); if (o?.alive) yaw = Math.atan2(-(o.ps.x - p.x), -(o.ps.z - p.z)); } }
    const dy = turn(yaw - p.yaw), lim = (K.turn * (seen ? 1 : 1.2)) / 60; p.yaw = turn(p.yaw + Math.max(-lim, Math.min(lim, dy * 0.3))); p.pitch += Math.max(-lim, Math.min(lim, (pit - p.pitch) * 0.3)); if (!seen && !hold && Math.abs(dy) < 0.5 && this.way.length - this.at > 3 && !jump && !this.load) { const k = this.way[this.at + 1]; sprint = Math.abs(T.Y[k] - p.y) < 0.8 && Math.hypot(T.X[k] - p.x, T.Z[k] - p.z) > 1.4; }
    this.aiming = !!seen && dist > 7 && !g.knife && !g.mine; const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), low = this.duck > 0; if (!live) { wx = wz = 0; jump = false; }
    move(W, p, { mx: wx * cs - wz * sn, mz: -wx * sn - wz * cs, jump, crouch: low, sprint, aim: this.aiming, slow: g.w });
    // stuck on something: hop, then try another way
    if (live && (wx || wz)) { if (Math.hypot(p.x - this.lx, p.z - this.lz) > 0.35) { this.lx = p.x; this.lz = p.z; this.stuck = 0; } else if (++this.stuck > 40) { if (p.ground) { p.vy = 6; p.ground = false; p.air = 0.01; } if (this.stuck > 75) { this.stuck = 0; this.way = []; this.re = 0; this.go(Math.floor(Math.random() * T.n), 1, W); } } }
    if (p.y < -5) { M.fell(q); return; } if (!live) return;
    // ---- pulling the trigger
    const close = foe && dist < STAB.reach - 0.1; this.close = close ? (this.close || 0) + 1 : 0; if (close && this.close > [30, 17, 5][this.skill] * ease && this.stabT <= 0 && Math.abs(turn(Math.atan2(-dx, -dz) - p.yaw)) < 0.7 && (g.knife || Math.random() < 0.05 + this.skill * 0.03)) { this.stabT = 60; this.stabs++; this.wait = 24; M.stab(q, foe); return; } if (g.knife) return;
    if (g.mine) { if (this.ammo > 0 && !this.load && this.lay <= 0 && this.wait <= 0 && p.ground && cd < 24) { const to = seen ? Math.atan2(-dx, -dz) : closest ? Math.atan2(-(closest.ps.x - p.x), -(closest.ps.z - p.z)) : p.yaw, x = p.x - Math.sin(to) * 0.7, z = p.z - Math.cos(to) * 0.7, y = W.floor(x, z, p.y); if (y > p.y - 0.6 && W.sees(p.x, p.y + 0.4, p.z, x, y + 0.2, z)) { this.ammo--; this.lay = 200 + Math.random() * 130; this.re = 0; M.lay(q, x, y, z, to); } else this.lay = 30; } return; }
    if (!seen || this.wait > 0 || this.load > 0 || this.sight < K.wait * ease) return; const off = Math.hypot(turn(yaw - p.yaw), pit - p.pitch); if (off > 0.05 + 0.4 / Math.max(3, dist)) return; if (g.rocket && dist < 3.5) return;
    if (this.burst <= 0) this.burst = g.auto ? 3 + Math.floor(Math.random() * (dist < 10 ? 9 : 5)) : 1; this.burst--; this.ammo--; this.shots++; const gap = 3600 / g.rate; this.wait = Math.round(g.auto ? (this.burst > 0 ? gap : 16 + Math.random() * (dist < 9 ? 14 : 30)) : gap / K.trig + Math.random() * 8); if (this.skill && Math.random() < 0.03) this.duck = 50; if (g.auto && this.wait < 1) this.wait = 1; M.botFire(q, g);
  }
}
