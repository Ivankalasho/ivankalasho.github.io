// A soldier who goes down: the joints fall as loose points held together by the bones, and the body follows them
import * as T from '../../vendor/three.bundle.min.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), a1 = V(), a2 = V(), a3 = V(), M = new T.Matrix4(), M2 = new T.Matrix4(), q1 = Q();
const PT = ['hips', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'], R = { hips: 0.13, chest: 0.13, neck: 0.10, head: 0.11, thighL: 0.11, thighR: 0.11, shinL: 0.075, shinR: 0.075, footL: 0.075, footR: 0.075, armL: 0.09, armR: 0.09 };
// Pairs that keep their distance. The trunk is braced so that it stays a trunk.
const ST = [['hips', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['hips', 'neck', 0.6], ['chest', 'head', 0.5], ['neck', 'armL'], ['neck', 'armR'], ['armL', 'armR'], ['chest', 'armL'], ['chest', 'armR'], ['armL', 'foreL'], ['foreL', 'handL'], ['armR', 'foreR'], ['foreR', 'handR'], ['hips', 'thighL'], ['hips', 'thighR'], ['thighL', 'thighR'], ['thighL', 'armL', 0.35], ['thighR', 'armR', 0.35], ['thighL', 'armR', 0.35], ['thighR', 'armL', 0.35], ['thighL', 'shinL'], ['shinL', 'footL'], ['thighR', 'shinR'], ['shinR', 'footR']];
// Pairs that must not come closer than this part of their length: knees and elbows do not fold flat, legs do not swap
const MIN = [['thighL', 'footL', 0.42], ['thighR', 'footR', 0.42], ['armL', 'handL', 0.35], ['armR', 'handR', 0.35], ['shinL', 'shinR', 0.8], ['footL', 'footR', 0.8], ['head', 'hips', 0.8], ['shinL', 'chest', 0.62], ['shinR', 'chest', 0.62], ['foreL', 'hips', 0.4], ['foreR', 'hips', 0.4]];
const NEXT = { armL: 'foreL', foreL: 'handL', armR: 'foreR', foreR: 'handR', thighL: 'shinL', shinL: 'footL', thighR: 'shinR', shinR: 'footR', neck: 'head' };
// Keeps a point out of floors and walls
export function keepOut(W, p, o, r) {
  const f = W.floor(p.x, p.z, Math.max(p.y, o.y) + 0.12, 0.12, 0.02) + r; let on = false; if (p.y < f) { p.y = f; on = true; }
  for (const s of W.at(p.x, p.z)) { const dx = p.x - s.x, dz = p.z - s.z, u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c, ax = Math.abs(u) - s.hx - r, az = Math.abs(v) - s.hz - r; if (ax >= 0 || az >= 0) continue; if (W.top(s, u) <= p.y - r * 0.5 || W.bot(s, u) >= p.y + r) continue; let ou = 0, ov = 0; if (ax > az) ou = Math.sign(u || 1) * -ax; else ov = Math.sign(v || 1) * -az; if (Math.max(ou, ov, -ou, -ov) > 0.4) continue; p.x += ou * s.c + ov * s.s; p.z += -ou * s.s + ov * s.c; } return on;
}
export class Doll {
  // S: a posed Soldier (already at its place in the world), v: how fast it was moving, d: { dx, dz, up, how }
  constructor(S, v, d, dt = 1 / 60) {
    this.S = S; this.t = 0; this.still = 0; const m = S.root.matrix, rq = Q().setFromRotationMatrix(m); this.p = {}; this.o = {}; this.r = {}; for (const n of PT) { const w = S.P[S.i(n)].clone().applyMatrix4(m); this.p[n] = w; } for (let i = 0; i < S.R.length; i++) S.R[i].premultiply(rq);
    const L = (a, b) => S.S.rest[S.i(a)].distanceTo(S.S.rest[S.i(b)]); this.len = ST.map(([a, b]) => L(a, b)); this.min = MIN.map(([a, b, k]) => L(a, b) * k); this.dirs = {}; for (const [a, b] of Object.entries(NEXT)) this.dirs[a] = this.p[b].clone().sub(this.p[a]).normalize(); this.box0 = this.trunk('hips'); this.box1 = this.trunk('chest'); this.r0 = S.R[S.i('hips')].clone(); this.r1 = S.R[S.i('chest')].clone(); this.headR = S.R[S.i('head')].clone(); this.feet = {}; for (const q of 'LR') this.feet[q] = q1.copy(S.R[S.i('shin' + q)]).invert().multiply(S.R[S.i('foot' + q)]).clone();
    const blast = d.how === 'blast', hit = blast ? 5.5 : d.how === 'stab' ? 1.6 : 2.6, spin = (Math.random() - 0.5) * (blast ? 5 : 1.6); for (const n of PT) { const up = /chest|neck|head|arm|fore|hand/.test(n) ? 1 : /hips|thigh/.test(n) ? 0.55 : 0.12, sx = this.p[n].x - m.elements[12], sz = this.p[n].z - m.elements[14]; let vx = v.x * 0.9 + d.dx * hit * (blast ? 0.8 : up), vz = v.z * 0.9 + d.dz * hit * (blast ? 0.8 : up), vy = blast ? 3.6 + Math.random() * 1.4 : 0.15 * up; if (d.how === 'head' && /head|neck/.test(n)) { vx *= 1.6; vz *= 1.6; } vx += sz * spin; vz -= sx * spin; if (/foot|shin/.test(n)) { vx -= d.dx * 0.5; vz -= d.dz * 0.5; } this.o[n] = this.p[n].clone().sub(a1.set(vx, vy, vz).multiplyScalar(dt)); }
    this.dt = dt; this.acc = 0; S.root.matrix.identity(); S.root.matrixWorldNeedsUpdate = true;
  }
  trunk(k) { const p = this.p, low = k === 'hips'; a1.copy(low ? p.chest : p.neck).sub(low ? p.hips : p.chest).normalize(); a2.copy(low ? p.thighL : p.armL).sub(low ? p.thighR : p.armR); a2.addScaledVector(a1, -a2.dot(a1)).normalize(); a3.crossVectors(a2, a1); return new T.Matrix4().makeBasis(a2, a1, a3); }
  step(dt, W) {
    this.t += dt; this.acc = Math.min(0.1, this.acc + dt); while (this.acc >= this.dt) { this.acc -= this.dt; if (this.still < 40) this.sim(W); } this.write();
  }
  sim(W) {
    const { p, o, dt } = this; let mv = 0; for (const n of PT) { const a = p[n], b = o[n], x = a.x, y = a.y, z = a.z, dx = Math.max(-0.25, Math.min(0.25, (a.x - b.x) * 0.992)), dy = Math.max(-0.25, Math.min(0.25, (a.y - b.y) * 0.992)), dz = Math.max(-0.25, Math.min(0.25, (a.z - b.z) * 0.992)); a.x += dx; a.y += dy - 13 * dt * dt; a.z += dz; b.set(x, y, z); mv += Math.abs(dx) + Math.abs(dy) + Math.abs(dz); }
    for (let k = 0; k < 7; k++) {
      for (let i = 0; i < ST.length; i++) { const [a, b, w = 1] = ST[i], u = p[a], v = p[b]; a1.subVectors(v, u); const l = a1.length() || 1e-4, f = ((l - this.len[i]) / l) * 0.5 * w; u.addScaledVector(a1, f); v.addScaledVector(a1, -f); }
      for (let i = 0; i < MIN.length; i++) { const u = p[MIN[i][0]], v = p[MIN[i][1]]; a1.subVectors(v, u); const l = a1.length() || 1e-4; if (l < this.min[i]) { const f = ((l - this.min[i]) / l) * 0.5; u.addScaledVector(a1, f); v.addScaledVector(a1, -f); } }
      // knees bend forward, elbows bend back
      if (k === 2 || k === 5) { a3.set(...this.front()); for (const q of 'LR') { const h = p['thigh' + q], kn = p['shin' + q], f = p['foot' + q]; a1.copy(h).add(f).multiplyScalar(0.5); a2.copy(kn).sub(a1); const s = a2.dot(a3); if (s < 0.02) { kn.addScaledVector(a3, (0.02 - s) * 0.5); h.addScaledVector(a3, -(0.02 - s) * 0.25); f.addScaledVector(a3, -(0.02 - s) * 0.25); } } }
      for (const n of PT) if (k > 3 || k === 0) { const a = p[n], b = o[n]; if (keepOut(W, a, b, R[n] || 0.055)) { b.x += (a.x - b.x) * 0.38; b.z += (a.z - b.z) * 0.38; b.y = a.y; } }
    }
    if (mv < 0.03 && this.t > 0.6) this.still++; else this.still = 0;
  }
  front() { const e = this.trunk('hips').elements; return [e[8], e[9], e[10]]; }
  write() {
    const S = this.S, p = this.p, I = (n) => S.i(n), bas = (now, was, r) => q1.setFromRotationMatrix(M.copy(now).multiply(M2.copy(was).transpose())).multiply(r); S.R[I('hips')].copy(bas(this.trunk('hips'), this.box0, this.r0)); S.R[I('chest')].copy(bas(this.trunk('chest'), this.box1, this.r1)); for (const n of PT) S.P[I(n)].copy(p[n]); S.R[I('spine')].copy(S.R[I('hips')]).slerp(S.R[I('chest')], 0.55); S.hang('spine', 'hips');
    for (const [a, b] of Object.entries(NEXT)) { a1.subVectors(p[b], p[a]).normalize(); const r = S.R[I(a)]; if (a !== 'neck') r.premultiply(q1.setFromUnitVectors(this.dirs[a], a1)); else S.R[I('head')].premultiply(q1.setFromUnitVectors(this.dirs[a], a1)); this.dirs[a].copy(a1); r.normalize(); } S.R[I('neck')].copy(S.R[I('chest')]).slerp(S.R[I('head')], 0.5); S.R[I('head')].normalize();
    for (const q of 'LR') { S.R[I('clav' + q)].copy(S.R[I('chest')]); S.hang('clav' + q, 'chest'); S.R[I('hand' + q)].copy(S.R[I('fore' + q)]); S.R[I('foot' + q)].copy(S.R[I('shin' + q)]).multiply(this.feet[q]); S.R[I('toe' + q)].copy(S.R[I('foot' + q)]); S.hang('toe' + q, 'foot' + q); } S.write();
  }
}
