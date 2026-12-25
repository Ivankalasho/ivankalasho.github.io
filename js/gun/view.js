// What you see of yourself: both arms and the gun, with recoil, sway, aiming down the sights, reloading, sprinting and the knife
import * as T from '../../vendor/three.bundle.min.js';
import { Soldier, holdOf } from './people.js';
import { GUNS, G } from './guns.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), E = new T.Euler(), rot = (y, p, r = 0) => Q().setFromEuler(E.set(p, y, r, 'YXZ'));
// Where the gun sits when you are not aiming: right, down, forward; and how it is turned
const HIP = { long: [0.105, -0.135, -0.27, 0.03, 0.02], short: [0.085, -0.135, -0.40, 0.03, 0.02], top: [0.15, -0.165, -0.16, 0.03, 0.02], knife: [0.17, -0.18, -0.36, 0.5, 0.35], mine: [0.0, -0.195, -0.44, 0, 0.12], claw: [0, 0, 0, 0, 0] };
const FLIP = Q().setFromAxisAngle(V(0, 1, 0), Math.PI);
export class View {
  constructor(S, guns) {
    this.arm = new Soldier(S, guns, { arms: true }); this.scene = new T.Scene(); this.scene.add(this.arm.root); this.cam = new T.PerspectiveCamera(48, 2, 0.012, 6); this.gun = 0; this.want = 0; this.swap = 1; this.aim = 0; this.run = 0; this.k = { z: 0, vz: 0, p: 0, vp: 0, r: 0, vr: 0, y: 0, vy: 0 }; this.lag = { x: 0, y: 0 }; this.ph = 0; this.t = 0; this.fall = 0; this.muz = V(); this.show(0);
    this.knife = new (this.arm.rack.constructor)(guns, this.arm.amb, true); this.knife.show('knife'); this.knife.root.visible = false; this.arm.root.add(this.knife.root);
  }
  show(g) { this.gun = g; this.arm.rack.show(GUNS[g].id); }
  kick(g) { const [a, b] = g.kick, n = Math.min(1.9, 0.55 + a * 0.3); this.k.vz += 1.15 * n; this.k.vp += 2.6 * n; this.k.vr += (Math.random() - 0.5) * 5 * n; this.k.vy += (Math.random() - 0.5) * 1.6 * n * (0.5 + b); }
  // p: what you are doing. look: how fast you are turning. cam: the camera of the world
  update(p, look, cam, dt) {
    const A = this.arm, k = this.k, r = (q) => 1 - Math.exp(-dt * q), S = A.S; this.t += dt; if (p.carry) this.swap = 0; if (this.want !== p.gun) { this.want = p.gun; } if (this.gun !== this.want) { this.swap -= dt * 6; if (this.swap <= 0) { this.swap = 0; this.show(this.want); } } else this.swap = Math.min(1, this.swap + dt * 3.2);
    const gd = GUNS[this.gun], id = gd.id, hold = holdOf(id), g = A.rack.G.guns[id], v = Math.hypot(p.vx, p.vz), go = p.ground ? clamp(v / 4.7, 0, 1.3) : 0; this.aim += ((p.aim && this.gun === this.want && !p.load ? 1 : 0) - this.aim) * r(gd.id === 'sniper' ? 13 : 17); this.run += ((p.sprint && !p.load && !p.stab ? 1 : 0) - this.run) * r(10); this.ph += dt * (4.4 + v * 1.12) * (go > 0.05 ? 1 : 0.25);
    for (const [a, b, s, d] of [['z', 'vz', 260, 21], ['p', 'vp', 230, 20], ['r', 'vr', 230, 17], ['y', 'vy', 220, 19]]) { const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) { k[b] += (-k[a] * s - k[b] * d) * (dt / n); k[a] += k[b] * (dt / n); } }
    this.lag.x += (clamp(look.x * 0.012, -0.05, 0.05) - this.lag.x) * r(9); this.lag.y += (clamp(look.y * 0.012, -0.05, 0.05) - this.lag.y) * r(9); this.fall += (clamp((p.vy || 0) * -0.006, -0.05, 0.05) - this.fall) * r(12);
    const a = ease(this.aim), w = ease(clamp(this.run, 0, 1)) * (1 - a), h = HIP[hold], pg = V(h[0], h[1], h[2]), q = rot(h[3], h[4]), bob = go * (1 - a * 0.86), low = p.low || 0;
    if (hold === 'long' || hold === 'short' || hold === 'top') { const e = V(0, -g.sight, -(g.eye + (hold === 'long' ? 0.0 : 0.06))); pg.lerp(e, a); q.slerp(Q(), a); }
    // walking, breathing, turning
    pg.x += Math.sin(this.ph) * 0.0085 * bob + Math.sin(this.t * 0.9) * 0.0016 * (1 - a * 0.7) - this.lag.x * (0.55 - a * 0.42); pg.y += -Math.abs(Math.cos(this.ph)) * 0.0095 * bob + Math.sin(this.t * 1.5) * 0.0018 * (1 - a * 0.75) + this.lag.y * (0.45 - a * 0.36) + this.fall * (1 - a * 0.6) - (p.land || 0) * 0.035 * (1 - a * 0.5) + low * 0.006 * (1 - a); q.multiply(rot(this.lag.x * (1.3 - a), -this.lag.y * (1.1 - a * 0.9), Math.sin(this.ph) * 0.014 * bob + this.lag.x * 1.6 * (1 - a * 0.7) - low * 0.07 * (1 - a)));
    if (w > 0.01) { const s2 = hold === 'long' || hold === 'top' ? [0.07, -0.17, -0.30, 0.75, -0.28, 0.32] : [0.10, -0.20, -0.36, 0.25, -0.35, 0.1]; pg.lerp(V(s2[0] + Math.sin(this.ph) * 0.028, s2[1] - Math.abs(Math.cos(this.ph)) * 0.022, s2[2]), w); q.slerp(rot(s2[3] + Math.sin(this.ph) * 0.06, s2[4], s2[5]), w); }
    const ld = p.load > 0 && p.load < 1 ? p.load : 0, tip = ld ? ease(Math.min(1, ld * 5, (1 - ld) * 5)) : 0; if (tip) { pg.add(V(-0.015, 0.018, 0.02).multiplyScalar(tip)); q.multiply(rot(0.22 * tip, 0.30 * tip, -0.42 * tip)); if (ld > 0.55 && ld < 0.72) { const j = Math.sin(((ld - 0.55) / 0.17) * Math.PI); pg.y += 0.012 * j; } }
    // kick
    const ks = hold === 'top' ? 1.5 : 1; pg.z += k.z * 0.045 * ks; pg.y += k.p * 0.004 * (1 - a); q.multiply(rot(k.y * 0.03 * (1 - a * 0.7), k.p * 0.028 * (1 - a * 0.72) * ks, k.r * 0.02 * (1 - a * 0.5)));
    // putting away and taking out
    const d = 1 - ease(this.swap); pg.y -= d * 0.26; pg.z += d * 0.05; q.multiply(rot(0, -0.7 * d, 0.3 * d));
    const st = p.stab > 0 && p.stab < 1 ? p.stab : 0, sw = st ? Math.sin(Math.pow(st, 0.62) * Math.PI) : 0; let cut = 0; if (st && hold === 'knife') { pg.add(V(-0.20 * sw + 0.05, 0.10 * sw, -0.30 * sw)); q.multiply(rot(0.8 * sw, 0.35 * sw, 1.1 * sw)); } else if (st) { cut = sw; pg.y -= 0.16 * Math.min(1, st * 6, (1 - st) * 4); pg.x += 0.05 * Math.min(1, st * 6); }
    // into the soldier's own space: his front is the other way round, and his eyes are where the camera is
    const eye = V(0, 1.655, 0.10), P = A.P, R = A.R, I = (n) => A.i(n); A.gunQ.copy(FLIP).multiply(q); A.gunP.copy(pg).applyQuaternion(FLIP).add(eye);
    for (const s of 'LR') { const x = s === 'L' ? 1 : -1; P[I('arm' + s)].copy(eye).add(V(x * 0.185, -0.235, hold === 'short' ? 0.03 : -0.01 + (s === 'L' ? 0.10 : 0))); }
    A.mat.uniforms.zom.value = hold === 'claw' ? 1 : 0; const pp = { ...p, load: ld, kick: 0 }; if (p.carry) this.push(bob, eye); else if (hold !== 'claw') A.hands(pp, id, hold, g, V(-0.75, -0.8, -0.2), V(0.8, -0.75, -0.1), eye.clone().add(V(0.16, -0.52, 0.16)), eye.clone().add(V(0.16, -0.40, 0.30)));
    this.knife.root.visible = cut > 0 && hold !== 'claw'; if (hold === 'claw') this.claws(p, st, bob, w, d, eye); else if (cut) { const kq = FLIP.clone().multiply(rot(-1.0 + 1.5 * cut, 0.15, 1.35)), kc = eye.clone().add(V(0.30 - 0.36 * cut, -0.16 + 0.06 * cut, 0.30 + 0.24 * cut)); this.knife.root.matrix.compose(kc, kq, V(1, 1, 1)); this.knife.root.matrixWorldNeedsUpdate = true; const W = (x, y, z) => V(x, y, z).applyQuaternion(kq); A.hand('L', kc.clone().add(W(0, -0.012, 0)), W(0, -1, 0), W(1, 0, -0.35), V(0.9, -0.6, 0)); }
    const pt = A.rack.part(1); if (pt) { if (id === 'shotgun') pt.position.z = 0.085 * Math.sin((p.pump || 0) * Math.PI); if (id === 'sniper') { pt.position.z = 0.07 * Math.sin((p.pump || 0) * Math.PI); pt.rotation.z = 0; } if (id === 'rocket') pt.visible = !p.empty; }
    A.rack.root.visible = !(hold === 'mine' && p.empty) && !p.carry; A.write(); A.rack.root.matrix.compose(A.gunP, A.gunQ, V(1, 1, 1)); A.rack.root.matrixWorldNeedsUpdate = true;
    const m = A.root.matrix.makeRotationY(Math.PI), e2 = eye.clone().applyMatrix4(m); m.premultiply(new T.Matrix4().makeTranslation(-e2.x, -e2.y, -e2.z)).premultiply(cam.matrixWorld); A.root.matrixWorldNeedsUpdate = true;
    this.cam.position.copy(cam.position); this.cam.quaternion.copy(cam.quaternion); this.cam.aspect = cam.aspect; this.cam.fov = 48 - 4 * a; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    // the end of the barrel, moved to where it appears in the picture of the world
    const mz = V(0, g?.muz[1] || 0, -(g?.muz[0] || 0.4)).applyQuaternion(A.gunQ).add(A.gunP); this.muzL = mz.clone(); mz.applyMatrix4(A.root.matrix); const c = mz.clone().project(this.cam), dist = mz.distanceTo(cam.position); this.muz.set(c.x, c.y, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(dist).add(cam.position); this.scoped = !!g?.scope && a > 0.93; A.root.visible = !this.scoped && !p.dead; return a;
  }
  // Both palms against the thing you are carrying
  push(bob, eye) { for (const s of 'RL') { const x = s === 'L' ? 1 : -1, ph = Math.sin(this.ph + (x > 0 ? 0 : 0.6)); this.arm.hand(s, V(x * 0.215 - this.lag.x * 0.4, -0.15 + ph * 0.012 * bob + this.lag.y * 0.4 + this.fall, 0.5 + ph * 0.012 * bob).add(eye), V(-x * 0.35, -0.9, 0.14), V(-x * 0.1, -0.1, 1), V(x * 0.9, -0.7, -0.2)); } }
  // Both hands up in front of you; every swipe uses the other one
  claws(p, st, bob, run, down, eye) {
    const A = this.arm; if (st && !(this.was > 0)) this.left = !this.left; this.was = st; const u = Math.min(1, st * 1.7), up = st ? Math.sin(Math.min(1, u / 0.36) * Math.PI) * (u < 0.36 ? 1 : 0) : 0, sw = st && u > 0.2 ? Math.sin(((u - 0.2) / 0.8) * Math.PI) : 0, t = this.t, wob = (k) => Math.sin(t * 1.7 + k) * 0.008, S = A.S.rest, I = (n) => A.i(n);
    for (const s of 'LR') { const x = s === 'L' ? 1 : -1; A.P[I('arm' + s)].copy(eye).add(V(x * 0.20, -0.26, 0.02)); } void S;
    for (const s of 'RL') { const x = s === 'L' ? 1 : -1, on = (s === 'L') === !!this.left, q = on ? sw : 0, b = on ? up : 0, r = on ? 0 : Math.max(sw, up) * 0.05, ph = Math.sin(this.ph + (x > 0 ? 0 : Math.PI)); const g = V(x * (0.215 - 0.36 * q + 0.10 * b) - this.lag.x * 0.5, -0.155 - down * 0.3 + wob(x * 2) + ph * (0.012 * bob + 0.04 * run) + this.lag.y * 0.4 + this.fall - (p.land || 0) * 0.04 + 0.17 * b - 0.02 * q - r, 0.42 + ph * 0.05 * run + 0.14 * q - 0.08 * b - r).add(eye); A.hand(s, g, V(x * (1 - 0.7 * q), 0.12 - 1.1 * q + 0.5 * b, 0.1), V(-x * (0.1 + 0.7 * q), -0.62 + 0.3 * b, 0.75), V(x * 0.8, -1, -0.3)); }
  }
  dispose() { this.arm.dispose(); this.knife.dispose(); }
}
