// Infected: things you can grab, carry, stack and jam into a doorway. The host owns them; every phone moves its own copy to match.
import { World, RAD, tall } from './gmove.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), PI = Math.PI, Z = PI / 2, wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
// w, d, h: wide, deep, high in metres. hp: how many claw hits it takes. kg: how hard it is to shove and carry. stack: light enough to lift onto something. thin: you can see and shoot through the gaps
export const KIT = {
  crate: { name: 'Crate', w: 0.95, d: 0.95, h: 0.95, hp: 11, kg: 1, stack: 1, m: 'crate' }, box: { name: 'Box', w: 0.7, d: 0.7, h: 0.7, hp: 7, kg: 0.6, stack: 1, m: 'crate' },
  drum: { name: 'Barrel', w: 0.6, d: 0.6, h: 0.9, hp: 13, kg: 0.9, stack: 1, m: 'metal' }, pallet: { name: 'Pallet', w: 1.25, d: 0.18, h: 1.5, hp: 8, kg: 0.7, thin: 1, m: 'pallet' },
  shelf: { name: 'Shelf', w: 1.25, d: 0.42, h: 1.9, hp: 12, kg: 1.3, thin: 1, m: 'metal' }, locker: { name: 'Locker', w: 1.1, d: 0.5, h: 1.85, hp: 18, kg: 1.8, m: 'metal' },
  desk: { name: 'Desk', w: 1.3, d: 0.7, h: 0.76, hp: 12, kg: 1.4, m: 'crate' }, chair: { name: 'Armchair', w: 1.0, d: 0.85, h: 0.86, hp: 11, kg: 1.2, m: 'bag' }, vend: { name: 'Snack machine', w: 1.05, d: 0.78, h: 1.85, hp: 26, kg: 2.6, m: 'metal' }, bin: { name: 'Trash bin', w: 0.85, d: 0.8, h: 1.15, hp: 13, kg: 0.8, m: 'plain' },
};
// Where they start: [kind, x, z, turned, height of the floor]
export const START = [
  ['locker', -8.87, 13.9, Z, 0], ['crate', -8.55, 15.6, 0.1, 0], ['shelf', -6.32, 13.12, 0, 0], ['pallet', -10.2, 13.6, Z, 0], ['bin', -10.4, 16.6, 0.2, 0], // the hut and around it
  ['vend', -16.65, -5.6, Z, 0], ['chair', -26.3, -2.6, Z, 0], ['locker', -20.2, 2.1, 0, 0], ['desk', -17.6, 11.4, 0, 0], ['shelf', -24.6, 11.6, 0, 0], ['crate', -22.2, 4.0, 0.2, 0], // office, downstairs
  ['locker', -26.6, 0.4, Z, 3.4], ['shelf', -23.6, -6.62, 0, 3.4], ['vend', -16.6, 0.4, Z, 3.4], ['chair', -25.6, -5.9, 0.4, 3.4], ['desk', -20.4, 0.9, 0, 3.4], ['crate', -17.0, 11.0, 0.1, 3.4], ['box', -18.4, 11.2, 0.3, 3.4], ['bin', -24.6, 11.2, 0, 3.4], // office, upstairs
  ['crate', -18.4, 8.6, 0.2, 6.8], ['drum', -19.6, 9.6, 0, 6.8], ['pallet', -25.6, 8.4, 0.1, 6.8], // roof
  ['locker', -7.5, -1.8, Z, 3.4], ['crate', -7.1, -7.6, 0.1, 3.4], ['drum', -3.2, -3.4, 0, 3.4], ['shelf', -7.55, 2.4, Z, 3.4], ['box', -3.3, 5.6, 0.2, 3.4], // warehouse balcony
  ['drum', -7.1, 3.2, 0, 0], ['crate', 1.0, 4.9, 0.3, 0], ['pallet', 7.6, -3.1, Z, 0], ['bin', -0.6, -7.6, 0, 0], ['crate', 4.3, -7.6, 0.1, 0], ['vend', 7.4, 2.9, Z, 0], // warehouse floor
  ['drum', -21.9, -22.7, 0, 3.4], ['crate', -16.7, -22.5, 0.2, 3.4], ['locker', 6.6, -25.2, 0, 3.4], ['drum', 11.2, -22.7, 0, 3.4], ['pallet', 3.6, -22.2, 0, 3.4], ['crate', 12.4, -24.4, 0.4, 3.4], // ship
  ['crate', 18.4, -12.9, 0.1, 0.14], ['crate', 20.9, -12.9, 0, 0.14], ['pallet', 18.2, -11.5, 0, 0.14], ['shelf', 20.6, -11.65, 0, 0.14], ['drum', 24.0, -11.2, 0, 0], ['crate', 20.2, 3.98, 0, 0.14], ['crate', 22.7, 3.98, 0.1, 0.14], ['pallet', 20.0, 5.42, 0, 0.14], ['locker', 22.6, 5.3, 0, 0.14], ['bin', 16.4, 7.0, 0.3, 0], // open containers
  ['drum', -11.8, -12.7, 0, 7.65], ['box', -9.6, -13.6, 0.2, 7.65], ['drum', -6.4, -0.6, 0, -3], ['pallet', 5.0, 0.85, 0, -3], // crane, tunnel
];
export const fresh = () => START.map(([k, x, z, yaw, y], id) => ({ id, k, x, y, z, yaw, vx: 0, vz: 0, vy: 0, hp: KIT[k].hp, by: -1, up: 30 }));

export class Things {
  constructor(list) { this.W = new World(); this.list = list; this.s = new Map(); this.run = 0; for (const t of list) this.sync(t); }
  get(id) { return this.list.find((t) => t.id === id); }
  sync(t) {
    const K = KIT[t.k]; let s = this.s.get(t.id); if (t.hp <= 0) { if (s) this.cut(t.id, s); return; } if (!s) { s = { t, m: K.m, thin: K.thin ? 1 : 0, hx: K.w / 2, hz: K.d / 2, off: false, r: '', in: [] }; this.s.set(t.id, s); this.W.S.push(s); } s.t = t;
    const c = Math.cos(t.yaw), n = Math.sin(t.yaw), W = this.W; Object.assign(s, { x: t.x, z: t.z, c, s: n, y0: t.y, y1: t.y + K.h, ex: Math.abs(c) * s.hx + Math.abs(n) * s.hz, ez: Math.abs(n) * s.hx + Math.abs(c) * s.hz }); const a0 = W.cx(s.x - s.ex - 0.4), a1 = W.cx(s.x + s.ex + 0.4), b0 = W.cz(s.z - s.ez - 0.4), b1 = W.cz(s.z + s.ez + 0.4), r = `${a0},${a1},${b0},${b1}`; if (r === s.r) return;
    for (const l of s.in) l.splice(l.indexOf(s), 1); s.in = []; s.r = r; for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const l = W.grid[b * 32 + a]; l.push(s); s.in.push(l); }
  }
  cut(id, s) { for (const l of s.in) l.splice(l.indexOf(s), 1); this.W.S.splice(this.W.S.indexOf(s), 1); this.s.delete(id); }
  // Where it would rest here, and the piece it cuts into. up: how high it can be lifted over something
  seat(t, x, y, z, yaw, up = 0.08, slim = 0) {
    const K = KIT[t.k], W = this.W, c = Math.cos(yaw), n = Math.sin(yaw), hx = K.w / 2 - slim, hz = K.d / 2 - slim, ex = Math.abs(c) * hx + Math.abs(n) * hz, ez = Math.abs(n) * hx + Math.abs(c) * hz, run = ++this.run, L = []; let g = -99;
    for (let a = W.cx(x - ex), a1 = W.cx(x + ex); a <= a1; a++) for (let b = W.cz(z - ez), b1 = W.cz(z + ez); b <= b1; b++) for (const q of W.grid[b * 32 + a]) {
      if (q.off || q.t === t || (q.t && q.t.id === t.id) || q.seen === run) continue; q.seen = run; const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > ex + q.ex || Math.abs(dz) > ez + q.ez) continue;
      const C = Math.abs(c * q.c + n * q.s), S = Math.abs(n * q.c - c * q.s), u = dx * q.c - dz * q.s, v = dx * q.s + dz * q.c, eu = C * hx + S * hz, ev = S * hx + C * hz; if (Math.abs(u) >= q.hx + eu - 1e-3 || Math.abs(v) >= q.hz + ev - 1e-3 || Math.abs(dx * c - dz * n) >= hx + C * q.hx + S * q.hz - 1e-3 || Math.abs(dx * n + dz * c) >= hz + S * q.hx + C * q.hz - 1e-3) continue;
      const top = q.th === undefined ? q.y1 : Math.max(W.top(q, u - eu), W.top(q, u + eu)), bot = q.th === undefined ? q.y0 : Math.min(W.bot(q, u - eu), W.bot(q, u + eu)); if (top <= y + up) { if (top > g) g = top; } else L.push([bot, q]);
    }
    const Y = Math.max(g, y); let hit = null; for (const [bot, q] of L) if (bot < Y + K.h - 0.01 && (!hit || (hit.t && !q.t))) hit = q; return { y: g, hit };
  }
  // Is somebody standing in the way?
  onto(t, x, y, z, yaw, p, r = 0.3) { const K = KIT[t.k]; if (p.y > y + K.h - 0.1 || p.y + tall(p) < y + 0.05) return false; const c = Math.cos(yaw), n = Math.sin(yaw), dx = p.x - x, dz = p.z - z, u = Math.max(0, Math.abs(dx * c - dz * n) - K.w / 2), v = Math.max(0, Math.abs(dx * n + dz * c) - K.d / 2); return u * u + v * v < r * r; }
  // How far it is from somebody, side to side
  gap(t, p) { const K = KIT[t.k], c = Math.cos(t.yaw), n = Math.sin(t.yaw), dx = p.x - t.x, dz = p.z - t.z; return Math.hypot(Math.max(0, Math.abs(dx * c - dz * n) - K.w / 2), Math.max(0, Math.abs(dx * n + dz * c) - K.d / 2)); }
  // The thing in front of somebody that their hands (or claws) can get to. yaw: where they look or walk
  front(p, reach = 1.25, yaw = p.yaw, wide = 1.05) {
    let best = null, bs = 1e9; for (const t of this.list) { if (t.hp <= 0) continue; const K = KIT[t.k], d = this.gap(t, p); if (d > reach || t.y > p.y + 1.75 || t.y + K.h < p.y - 0.25) continue; const dx = t.x - p.x, dz = t.z - p.z, a = Math.abs(wrap(Math.atan2(-dx, -dz) - yaw)), lim = wide + (d < 0.45 ? 0.35 : 0); if (a > lim) continue; const s = d + a * 0.9 + Math.abs(t.y - p.y) * 0.2 - (t.y > p.y + 0.4 ? 0.25 : 0); if (s >= bs) continue;
      const l = Math.hypot(dx, dz) || 1, ey = p.y + 1.1, ty = clamp(ey, t.y + 0.1, t.y + K.h - 0.05), D = Math.hypot(l, ty - ey), r = this.W.ray(p.x, ey, p.z, dx / D, (ty - ey) / D, dz / D, D); if (r < D - 0.05 && this.W.hitS?.t?.id !== t.id && !this.W.hitS?.t) continue; bs = s; best = t; } return best;
  }
  // Picking it up: the wide side turns to face you
  grip(t, p) { const K = KIT[t.k], d = wrap(t.yaw - p.yaw), n = K.w > K.d * 1.15 ? PI : Z; return { off: wrap(Math.round(d / n) * n), far: 0 }; }
  slow(t) { return clamp(1.02 - KIT[t.k].kg * 0.17, 0.55, 0.92); }
  // One sixtieth of a second in somebody's hands. h: from grip(). others: people it must not go through
  carry(t, p, h, others) {
    const K = KIT[t.k], side = Math.abs(Math.sin(h.off)) > 0.7, far = RAD + (side ? K.w : K.d) / 2 + 0.13, up = K.stack ? 1.34 : 0.5, wx = p.x - Math.sin(p.yaw) * far, wz = p.z - Math.cos(p.yaw) * far; let a = clamp(wrap(p.yaw + h.off - t.yaw), -0.16, 0.16); const dx = wx - t.x, dz = wz - t.z, l = Math.hypot(dx, dz), m = Math.min(l, 0.3), n = Math.max(1, Math.ceil(Math.max(m / 0.07, Math.abs(a) / 0.08))), fy = p.y + 0.03; let Y = null, lift = -99;
    const go = (x, z, yaw) => { const r = this.seat(t, x, fy, z, yaw, up, 0.012); if (r.hit) return false; const y = Math.max(r.y, fy); if (r.y > t.y + 0.17) { lift = Math.max(lift, r.y); return false; } for (const o of others || []) if (this.onto(t, x, y, z, yaw, o) && !this.onto(t, t.x, y, t.z, t.yaw, o)) return false; t.x = x; t.z = z; t.yaw = wrap(yaw); Y = y; return true; };
    const sx = l > 1e-4 ? (dx / l) * (m / n) : 0, sz = l > 1e-4 ? (dz / l) * (m / n) : 0; a /= n; for (let i = 0; i < n; i++) if (!go(t.x + sx, t.z + sz, t.yaw + a)) { go(t.x, t.z, t.yaw + a); go(t.x + sx, t.z, t.yaw); go(t.x, t.z + sz, t.yaw); }
    if (Y === null) { const r = this.seat(t, t.x, fy, t.z, t.yaw, up, 0.02); Y = Math.max(r.y, r.hit ? t.y : fy); } t.y += clamp(Math.max(Y, lift) - t.y, -0.12, 0.16); t.vx = t.vz = t.vy = 0; h.far = Math.hypot(wx - t.x, wz - t.z) > 0.75 ? h.far + 1 : 0; this.sync(t); return h.far < 26;
  }
  // The host: sliding after a hit, falling, and coming to rest. people: whoever could be hit by it
  step(t, people) {
    if (t.hp <= 0 || t.by >= 0) return false; if (t.up <= 0) return false; t.up--; const v = Math.hypot(t.vx, t.vz), ox = t.x, oy = t.y, oz = t.z; if (v > 0.06) {
      const go = (x, z) => { const r = this.seat(t, x, t.y, z, t.yaw, 0.3, 0.012); if (r.hit) return r.hit; for (const p of people) if (this.onto(t, x, t.y, z, t.yaw, p) && !this.onto(t, t.x, t.y, t.z, t.yaw, p)) return p; t.x = x; t.z = z; if (r.y > t.y) t.y = r.y; return null; }, sx = t.vx / 60, sz = t.vz / 60, hit = go(t.x + sx, t.z + sz);
      if (hit) { if (hit.t) { const o = hit.t, k = 0.75 * (KIT[t.k].kg / KIT[o.k].kg); if (o.by < 0) { o.vx += clamp(t.vx * k, -3, 3); o.vz += clamp(t.vz * k, -3, 3); o.up = 60; } } if (go(t.x + sx, t.z)) t.vx *= 0.2; if (go(t.x, t.z + sz)) t.vz *= 0.2; }
      const f = Math.max(0, 1 - 7.5 / 60 / v); t.vx *= f; t.vz *= f; t.up = Math.max(t.up, 20);
    } else t.vx = t.vz = 0;
    const r = this.seat(t, t.x, t.y, t.z, t.yaw, 0.08, 0.02); if (r.y < -50) { t.hp = 0; this.sync(t); return true; } if (t.y > r.y + 0.004) { t.vy -= 14 / 60; t.y = Math.max(r.y, t.y + t.vy / 60); t.up = Math.max(t.up, 20); if (t.y === r.y) t.vy = 0; } else { if (r.y > t.y) t.y = Math.min(r.y, t.y + 0.05); t.vy = 0; }
    const mv = Math.abs(t.x - ox) + Math.abs(t.y - oy) + Math.abs(t.z - oz) > 1e-5; if (mv) this.sync(t); return mv;
  }
  // How heavy it is to shove this way: itself, whatever stands on it, and what is wedged behind it
  weight(t, dx, dz) {
    let kg = 0; const seen = new Set(), go = (a, n) => { if (seen.has(a) || n > 4) return; seen.add(a); const K = KIT[a.k]; kg += K.kg; for (const o of this.list) { if (o.hp <= 0 || seen.has(o) || Math.abs(o.x - a.x) > 1.8 || Math.abs(o.z - a.z) > 1.8) continue; const O = KIT[o.k]; if (o.y > a.y + K.h - 0.12 && o.y < a.y + K.h + 0.2) { if (this.touch(a, o, 0, 0)) go(o, n + 1); } else if (o.y < a.y + K.h - 0.05 && o.y + O.h > a.y + 0.05 && dx * (o.x - a.x) + dz * (o.z - a.z) > 0 && this.touch(a, o, dx * 0.16, dz * 0.16)) go(o, n + 1); } }; go(t, 0); return kg;
  }
  touch(a, o, mx, mz) { const A = KIT[a.k], O = KIT[o.k], ca = Math.cos(a.yaw), sa = Math.sin(a.yaw), co = Math.cos(o.yaw), so = Math.sin(o.yaw), dx = a.x + mx - o.x, dz = a.z + mz - o.z, C = Math.abs(ca * co + sa * so), S = Math.abs(sa * co - ca * so), ax = A.w / 2, az = A.d / 2, ox = O.w / 2, oz = O.d / 2; return Math.abs(dx * co - dz * so) < ox + C * ax + S * az && Math.abs(dx * so + dz * co) < oz + S * ax + C * az && Math.abs(dx * ca - dz * sa) < ax + C * ox + S * oz && Math.abs(dx * sa + dz * ca) < az + S * ox + C * oz; }
  // Whatever stood on it or leaned on it has to look for a new place
  wake(t) { for (const o of this.list) if (o !== t && o.hp > 0 && Math.abs(o.x - t.x) < 1.8 && Math.abs(o.z - t.z) < 1.8) o.up = Math.max(o.up, 45); t.up = Math.max(t.up, 45); }
}
export const packThing = (t) => [t.id, Math.round(t.x * 100), Math.round(t.y * 100), Math.round(t.z * 100), Math.round(t.yaw * 500), t.hp, t.by];
