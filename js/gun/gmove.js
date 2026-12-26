// Walking, jumping, crouching, climbing stairs and stopping bullets. The same code runs on every phone and for the computers.
import { solids } from './gmap.js';
export const DT = 1 / 60, RAD = 0.32, TALL = 1.78, LOWH = 1.22, EYE = 1.63, EYEC = 1.06, STEP = 0.46, GRAV = 17.5, JUMP = 6.0, SEA = -1.6;
export const SLIDE = 34; // how long a slide lasts
export const SPEED = { run: 4.7, sprint: 6.6, crouch: 2.5, aim: 2.7 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), CELL = 2, X0 = -32, Z0 = -34, NX = 32, NZ = 28;

export class World {
  constructor(S = solids()) {
    this.S = S; this.grid = Array.from({ length: NX * NZ }, () => []); this.mark = new Uint32Array(S.length); this.tick = 0; this.near = [];
    S.forEach((s, i) => { s.i = i; for (let a = this.cx(s.x - s.ex - 0.4); a <= this.cx(s.x + s.ex + 0.4); a++) for (let b = this.cz(s.z - s.ez - 0.4); b <= this.cz(s.z + s.ez + 0.4); b++) this.grid[b * NX + a].push(s); });
  }
  cx(x) { return clamp(Math.floor((x - X0) / CELL), 0, NX - 1); }
  cz(z) { return clamp(Math.floor((z - Z0) / CELL), 0, NZ - 1); }
  // Everything solid that could touch somebody standing here. One square is enough: pieces are filed with room to spare.
  at(x, z) { return this.grid[this.cz(z) * NX + this.cx(x)]; }
  // Height of the top of a piece, at the spot closest to local u
  top(s, u) { return s.th === undefined ? s.y1 : s.ra + ((s.rb - s.ra) * (clamp(u, -s.hx, s.hx) + s.hx)) / (2 * s.hx); }
  bot(s, u) { return s.th === undefined ? s.y0 : this.top(s, u) - s.th; }
  floor(x, z, y, up = STEP, r = 0.24) { // highest thing to stand on that is no more than a step up
    let g = -99, on = null; for (const s of this.at(x, z)) { if (s.off) continue; const dx = x - s.x, dz = z - s.z, u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c, ax = Math.abs(u) - s.hx, az = Math.abs(v) - s.hz; if (ax > r || az > r || (ax > 0 && az > 0 && ax * ax + az * az > r * r)) continue; const t = this.top(s, u); if (t <= y + up && t > g) { g = t; on = s; } }
    this.on = on; return g;
  }
  roof(x, z, y, r = 0.26) { let g = 99; for (const s of this.at(x, z)) { if (s.off) continue; const dx = x - s.x, dz = z - s.z, u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c; if (Math.abs(u) > s.hx + r || Math.abs(v) > s.hz + r) continue; const b = this.bot(s, u); if (b >= y && b < g) g = b; } return g; }
  // Push a standing person out of walls. p: {x,y,z}, h: height, up: how high a ledge the feet can take
  push(p, h, up) {
    let hit = false;
    for (let k = 0; k < 3; k++) {
      let any = false;
      for (const s of this.at(p.x, p.z)) {
        if (s.off) continue; const dx = p.x - s.x, dz = p.z - s.z; if (Math.abs(dx) > s.ex + RAD || Math.abs(dz) > s.ez + RAD) continue; const u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c, ax = Math.abs(u) - s.hx, az = Math.abs(v) - s.hz; if (ax >= RAD || az >= RAD) continue;
        const t = this.top(s, u), b = this.bot(s, u); if (t <= p.y + up || b >= p.y + h) continue; let ou = 0, ov = 0;
        if (s.th !== undefined && b > p.y + 0.3 && ax < 0 && az < 0) { const sl = (s.rb - s.ra) / (2 * s.hx), need = p.y + h - b; ou = clamp(need / sl, -0.2, 0.2); } // under some stairs: back to where there is headroom
        else if (ax > 0 && az > 0) { const d = Math.hypot(ax, az); if (d >= RAD) continue; const m = (RAD - d) / d; ou = Math.sign(u) * ax * m; ov = Math.sign(v) * az * m; }
        else if (ax > az) ou = Math.sign(u || 1) * (RAD - ax); else ov = Math.sign(v || 1) * (RAD - az);
        p.x += ou * s.c + ov * s.s; p.z += -ou * s.s + ov * s.c; any = hit = true;
      }
      if (!any) break;
    }
    return hit;
  }
  // First thing a line runs into: returns distance (or max), and leaves the surface direction in this.nx,ny,nz and the piece in this.hitS
  ray(ox, oy, oz, dx, dy, dz, max = 200, thin = true) {
    let best = max; this.hitS = null; const ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9), iy = 1 / (dy || 1e-9);
    for (const s of this.S) {
      if (s.off || s.ghost || (!thin && s.thin)) continue; let a = (s.x - s.ex - ox) * ix, b = (s.x + s.ex - ox) * ix, lo = Math.min(a, b), hi = Math.max(a, b); a = (s.z - s.ez - oz) * iz; b = (s.z + s.ez - oz) * iz; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); a = (s.y0 - oy) * iy; b = (s.y1 - oy) * iy; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); if (hi < Math.max(lo, 0) || lo > best) continue;
      const px = ox - s.x, pz = oz - s.z, u = px * s.c - pz * s.s, v = px * s.s + pz * s.c, du = dx * s.c - dz * s.s, dv = dx * s.s + dz * s.c; let t0 = 0, t1 = best, nu = 0, ny = 0, nv = 0; const cut = (d, n, a1, a2, a3) => { if (Math.abs(n) < 1e-12) return d <= 0; const t = -d / n; if (n < 0) { if (t > t0) { t0 = t; nu = a1; ny = a2; nv = a3; } } else if (t < t1) t1 = t; return t0 <= t1; };
      if (!cut(u - s.hx, du, 1, 0, 0) || !cut(-u - s.hx, -du, -1, 0, 0) || !cut(v - s.hz, dv, 0, 0, 1) || !cut(-v - s.hz, -dv, 0, 0, -1)) continue;
      if (s.th === undefined) { if (!cut(oy - s.y1, dy, 0, 1, 0) || !cut(s.y0 - oy, -dy, 0, -1, 0)) continue; }
      else { const k = (s.rb - s.ra) / (2 * s.hx), y = s.ra + k * (u + s.hx), l = Math.hypot(k, 1); if (!cut(oy - y, dy - k * du, -k / l, 1 / l, 0) || !cut(y - s.th - oy, k * du - dy, k / l, -1 / l, 0)) continue; }
      if (t0 > 1e-5 && t0 < best) { best = t0; this.hitS = s; this.nx = nu * s.c + nv * s.s; this.ny = ny; this.nz = -nu * s.s + nv * s.c; } else if (t0 <= 1e-5 && t1 > 1e-4) { best = 0; this.hitS = s; this.nx = -dx; this.ny = -dy; this.nz = -dz; return 0; }
    }
    return best;
  }
  sees(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz); return d < 0.01 || this.ray(ax, ay, az, dx / d, dy / d, dz / d, d, false) >= d - 0.02; }
}

export const newBody = (x = 0, y = 0, z = 0, yaw = 0) => ({ x, y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, ground: true, low: 0, crouch: false, sprint: false, air: 0, land: 0, step: 0 });
export const eye = (p) => p.y + EYE + (EYEC - EYE) * p.low;
export const tall = (p) => TALL + (LOWH - TALL) * p.low;
// One sixtieth of a second. i: { mx, mz: stick (right, forward), jump, crouch, sprint, aim, slow: gun weight 0.8..1 }
export function move(W, p, i, dt = DT) {
  const wantLow = !!i.crouch || (p.low > 0.05 && W.roof(p.x, p.z, p.y + 0.9) < p.y + TALL + 0.02); p.low = clamp(p.low + (wantLow ? dt : -dt) * 6.5, 0, 1); p.crouch = p.low > 0.5;
  const m = Math.min(1, Math.hypot(i.mx, i.mz)), sprint = !!i.sprint && i.mz > 0.35 && !i.aim && !p.crouch; p.sprint = sprint && p.ground && m > 0.5; const v = (sprint ? SPEED.sprint : p.crouch ? SPEED.crouch : i.aim ? SPEED.aim : SPEED.run) * (i.slow || 1) * m, l = Math.hypot(i.mx, i.mz) || 1, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
  // forward is -z when yaw is 0; turning left makes yaw grow
  const fx = -sn, fz = -cs, rx = cs, rz = -sn; let tx = ((rx * i.mx + fx * i.mz) / l) * v, tz = ((rz * i.mx + fz * i.mz) / l) * v, k = 1 - Math.exp(-dt * (p.ground ? (m > 0.05 ? 13 : 11) : 2.6)); if (p.slide > 0) { p.slide--; if (p.ground) { const u = 2.4 + 6.2 * (p.slide / SLIDE); tx = p.sx * u; tz = p.sz * u; k = 0.4; } } p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
  if (i.jump && p.ground && !(p.crouch && W.roof(p.x, p.z, p.y + 0.9) < p.y + TALL + 0.3)) { p.vy = JUMP * (i.hop || 1); p.ground = false; p.air = 0.01; p.jumped = true; }
  const ox = p.x, oz = p.z, n = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vz) * dt) / 0.16)), h = tall(p), up = p.ground ? STEP : 0.3;
  for (let q = 0; q < n; q++) { const ax = p.x, az = p.z; p.x += (p.vx * dt) / n; p.z += (p.vz * dt) / n; if (W.push(p, h, up)) { W.push(p, h, up); } if (p.ground) { const g = W.floor(p.x, p.z, p.y); if (g > p.y + 0.001) { if (W.roof(p.x, p.z, p.y + 0.8) < g + h) { p.x = ax; p.z = az; } else p.y = g; } } }
  const rx2 = (p.x - ox) / dt, rz2 = (p.z - oz) / dt; if (Math.hypot(rx2, rz2) < Math.hypot(p.vx, p.vz) - 0.3) { p.vx = rx2; p.vz = rz2; }
  if (p.ground) {
    const g = W.floor(p.x, p.z, p.y); if (g >= p.y - STEP) { p.y = g; p.vy = 0; } else { p.ground = false; p.vy = 0; p.air = 0.01; }
  } else {
    p.air += dt; p.vy -= GRAV * dt; let ny = p.y + p.vy * dt; if (p.vy > 0) { const r = W.roof(p.x, p.z, p.y + h - 0.1); if (ny + h > r) { ny = Math.max(p.y, r - h); p.vy = 0; } }
    const g = W.floor(p.x, p.z, p.y, p.vy <= 0.5 ? 0.3 : 0.02); if (p.vy <= 0.5 && ny <= g) { p.y = g; p.land = Math.min(1, -p.vy / 11); p.fell = -p.vy; p.vy = 0; p.ground = true; p.air = 0; } else p.y = ny;
  }
  if (p.land > 0) p.land = Math.max(0, p.land - dt * 4); if (p.ground) p.step += Math.hypot(p.x - ox, p.z - oz); return p;
}

// A person as a target: two round shapes. Returns the distance along the line, and whether it was the head.
export function hitBody(p, ox, oy, oz, dx, dy, dz, max, grow = 0) {
  const far = max, h = tall(p), hy = p.y + h - 0.13, fx = -Math.sin(p.yaw) * (0.05 + 0.12 * p.low), fz = -Math.cos(p.yaw) * (0.05 + 0.12 * p.low); let t = ball(ox - p.x - fx, oy - hy, oz - p.z - fz, dx, dy, dz, 0.15 + grow), head = false; if (t < max) { max = t; head = true; }
  const lo = p.y + 0.24, hi = p.y + h - 0.44, n = 5; for (let i = 0; i <= n; i++) { t = ball(ox - p.x, oy - (lo + ((hi - lo) * i) / n), oz - p.z, dx, dy, dz, (i > 1 ? 0.3 : 0.24) + grow); if (t < max - 0.02) { max = t; head = false; } }
  return max < far ? { t: max, head } : null;
}
function ball(x, y, z, dx, dy, dz, r) { const b = x * dx + y * dy + z * dz, c = x * x + y * y + z * z - r * r; if (c <= 0) return 0; const q = b * b - c; if (q < 0 || b > 0) return 1e9; return -b - Math.sqrt(q); }
export const dir = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
export const turn = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
