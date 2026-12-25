// Draws the Gun Game: the harbor, everybody in it with real shadows, your own gun, and everything that flies
import * as T from '../../vendor/three.bundle.min.js';
import { U } from './light.js';
import { loadWorld, shadowTarget, sunCam } from './world.js';
import { KINDS, loadSoldier, loadGuns, GunRack, Soldier } from './people.js';
import { View } from './view.js';
import { Effects } from './geffects.js';
import { Doll } from './gdoll.js';
import { GUNS, G } from './guns.js';
import { world, unpackMan } from './gworld.js';
import { eye, tall, dir } from './gmove.js';
const BASE = 'assets/gun/', FOV = 58, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (n) => (Math.random() * 2 - 1) * n, UP = V(0, 1, 0);
const BIG = { pistol: 0.8, revolver: 1.25, uzi: 0.75, shotgun: 1.5, smg: 0.8, ak: 1.1, m4: 0.95, lmg: 1.15, sniper: 1.45, rocket: 1.8 };

export class GunRenderer {
  constructor(canvas, sound) {
    this.cv = canvas; this.snd = sound; const gl = (this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false })); gl.autoClear = false; gl.outputColorSpace = 'srgb-linear'; gl.sortObjects = true; gl.info.autoReset = false; this.scene = new T.Scene(); this.shade = new T.Scene(); this.cam = new T.PerspectiveCamera(FOV, 2, 0.05, 700); this.men = new Map(); this.kinds = {}; this.dolls = []; this.L = new Float32Array(18); this.cut = 1; this.lights = [{ t: 0 }, { t: 0 }]; this.last = -1; this.sh = 0; this.stepY = 0; this.mineSet = new Map(); this.rockSet = new Map(); this.pace = { n: -30, sum: 0, at: 0, good: 0 }; this.look = { x: 0, y: 0 }; this.end = null; this.resize();
  }
  // Which soldier somebody is: one for every seat in the room
  static kind(pid) { return KINDS[((pid % 6) + 6) % 6]; }
  async load(pids, tick = () => {}) {
    const parts = [0, 0, 0], say = (i, v) => { parts[i] = v; tick(parts[0] * 0.6 + parts[1] * 0.15 + parts[2] * 0.25); }; let n = 0; const ks = [...new Set(pids.map((p) => GunRenderer.kind(p)))];
    const [w, guns] = await Promise.all([loadWorld(this.gl, BASE, (v) => say(0, v)), loadGuns(BASE).then((g) => (say(1, 1), g)), ...ks.map((k) => this.kindOf(k).then(() => say(2, ++n / ks.length)))]); if (this.gone) { w.dispose(); throw new Error('left'); } this.world = w; this.guns = guns; this.scene.add(w.root); this.fx = new Effects(); this.scene.add(this.fx.root); this.rt = shadowTarget(1024); U.shD.value = this.rt.depthTexture; this.W = world();
    this.gunDark = new T.ShaderMaterial({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', colorWrite: false, side: T.DoubleSide }); this.view = new View(this.kinds[ks[0]], guns); this.viewKind = ks[0]; const q = this.snd?.make(); if (q) while (!q.next().done) await new Promise((r) => setTimeout(r)); await this.warm();
  }
  kindOf(k) { return (this.kinds[k] instanceof Promise ? this.kinds[k] : (this.kinds[k] ||= loadSoldier(BASE, k).then((s) => (this.kinds[k] = s)))) && Promise.resolve(this.kinds[k]); }
  // Everything is drawn once behind the loading screen, so nothing stutters the first time it shows up
  async warm() {
    const gl = this.gl, at = V(11, 1.6, -11); this.cam.position.copy(at); this.cam.updateMatrixWorld(); U.eyeP.value.copy(at); const s = new Soldier(this.kinds[this.viewKind], this.guns), sm = this.darkOf(s); this.scene.add(s.root); s.pose({ x: 11, y: 0, z: -14, yaw: 0, pitch: 0, vx: 0, vz: 0, low: 0, ground: true, gun: 0 }, 1 / 60); this.fx.boom(11, 0, -14, false, 1, { y: 0 }); this.fx.step(0.03, null);
    for (const [i, g] of GUNS.entries()) { s.rack.show(g.id); sm.rack.show(g.id); this.view.show(i); this.view.update({ gun: i, vx: 0, vz: 0, ground: true }, { x: 0, y: 0 }, this.cam, 0.016); this.shadow([{ x: 11, y: 0, z: -14 }], this.cam); this.fx.write(this.cam.position); gl.clear(); gl.render(this.scene, this.cam); gl.clearDepth(); gl.render(this.view.scene, this.view.cam); await new Promise((r) => setTimeout(r)); } this.scene.remove(s.root); this.shade.remove(sm.mesh, sm.rack.root); s.dispose(); this.fx.clear(); this.view.show(0); this.view.gun = this.view.want = 0;
  }
  resize() { const w = innerWidth, h = innerHeight, want = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.55e6 / (w * h))); this.dpr = want; this.gl.setPixelRatio(want * this.cut); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.w = w; this.h = h; }
  // Not smooth? Draw it a little less sharp
  smooth(now) { const p = this.pace, d = now - p.at; p.at = now; if (d > 200 || d <= 0) { p.n = -20; p.sum = 0; return; } if (++p.n > 0) p.sum += d; if (p.n < 50) return; const a = p.sum / p.n; p.n = 0; p.sum = 0; if (a > 20.5 && this.cut > 0.5 && !p.off) { if (p.was && a > p.was * 0.95) { if (++p.bad >= 2) { p.off = true; this.cut = p.keep; this.resize(); return; } } else { p.bad = 0; p.keep = this.cut; } p.was = a; this.cut = Math.max(0.5, this.cut * 0.86); this.resize(); } else if (a < 17.6) p.was = 0; }

  // ------------------------------------------------------------ people
  darkOf(S) { const mesh = new T.Mesh(S.S.geo, S.dark); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; const rack = new GunRack(this.guns, S.amb); rack.mat = this.gunDark; this.shade.add(mesh, rack.root); return { mesh, rack, on(v) { mesh.visible = rack.root.visible = v; } }; }
  man(pid) {
    let m = this.men.get(pid); if (m) return m; const k = GunRenderer.kind(pid), S = this.kinds[k]; if (!S || S instanceof Promise) { this.kindOf(k); return null; } m = { pid, two: [0, 1].map(() => { const s = new Soldier(S, this.guns), d = this.darkOf(s); s.root.visible = false; d.on(false); this.scene.add(s.root); return { s, d }; }), i: 0, kick: 0, pump: 0, stab: 0, flash: 0, sound: 0, was: null }; this.men.set(pid, m); return m;
  }
  drop(m) { for (const { s, d } of m.two) { this.scene.remove(s.root); this.shade.remove(d.mesh, d.rack.root); s.dispose(); } this.dolls = this.dolls.filter((q) => q.m !== m); }
  pose(m, p, dt, hidden) {
    const { s, d } = m.two[m.i], g = GUNS[p.gun]; m.kick = Math.max(0, m.kick - dt * 9); m.pump = Math.max(0, m.pump - dt * (g.id === 'sniper' ? 1.4 : 2)); if (m.stab > 0) { m.stab += dt / 0.6; if (m.stab >= 1) m.stab = 0; } s.rack.show(g.id); d.rack.show(g.id); m.shown = 1; const load = p.reload ? clamp(p.loadT / (g.load * 60), 0.01, 0.99) : 0;
    s.pose({ ...p, load, kick: m.kick, pump: m.pump, stab: m.stab }, dt); s.light(this.world.airAt(p.x, p.y + 1.1, p.z, this.L)); s.root.visible = !hidden; d.on(true); d.mesh.matrix.copy(s.root.matrix); d.mesh.matrixWorldNeedsUpdate = true; d.rack.root.visible = s.rack.root.visible; d.rack.root.matrix.multiplyMatrices(s.root.matrix, s.rack.root.matrix); d.rack.root.matrixWorldNeedsUpdate = true; m.was = p;
  }
  muzzle(m, out = V()) { const s = m.two[m.i].s, g = this.guns.guns[s.rack.id]; return out.set(0, g.muz[1], -g.muz[0]).applyMatrix4(s.rack.root.matrix).applyMatrix4(s.root.matrix); }
  fall(pid, f) {
    const m = this.men.get(pid); if (!m || !m.was || !m.shown) return; const { s, d } = m.two[m.i], w = m.was, o = this.dolls.find((q) => q.b === m.two[1 - m.i]); if (o) { o.b.s.root.visible = false; o.b.d.on(false); this.dolls = this.dolls.filter((q) => q !== o); } s.root.visible = true; d.on(true); const gm = new T.Matrix4().multiplyMatrices(s.root.matrix, s.rack.root.matrix), gun = { p: V(), q: new T.Quaternion(), v: V(w.vx * 0.6 + f.dx * 1.2 + rnd(0.6), 1.4 + (f.how === 'blast' ? 3 : 0), w.vz * 0.6 + f.dz * 1.2 + rnd(0.6)), w: V(rnd(5), rnd(3), rnd(5)), on: false }; gm.decompose(gun.p, gun.q, V());
    this.dolls.push({ m, b: m.two[m.i], doll: new Doll(s, { x: w.vx, z: w.vz }, f), gun, t: 0, pid }); m.i = 1 - m.i; m.shown = 0; m.stab = m.kick = 0;
  }
  corpses(dt) {
    for (const c of this.dolls) {
      c.t += dt; const { s, d } = c.b; c.doll.step(dt, this.W); const p = c.doll.p.chest; if (((c.n = (c.n || 0) + 1) & 7) === 1) s.light(this.world.airAt(p.x, p.y + 0.3, p.z, this.L)); const sink = c.t > 7 ? (c.t - 7) * 0.35 : 0; s.root.matrix.makeTranslation(0, -sink, 0); s.root.matrixWorldNeedsUpdate = true; d.mesh.matrix.copy(s.root.matrix); d.mesh.matrixWorldNeedsUpdate = true;
      const g = c.gun; if (!g.on) { g.v.y -= 9.8 * dt; const ox = g.p.x, oz = g.p.z, oy = g.p.y; g.p.addScaledVector(g.v, dt); const r = this.W.floor(g.p.x, g.p.z, oy + 0.1, 0.1, 0.02) + 0.05; if (!this.W.sees(ox, oy + 0.05, oz, g.p.x, Math.max(g.p.y, r) + 0.05, g.p.z)) { g.p.x = ox; g.p.z = oz; g.v.x *= -0.3; g.v.z *= -0.3; } g.q.premultiply(new T.Quaternion().setFromAxisAngle(V().copy(g.w).normalize(), g.w.length() * dt)); if (g.p.y < r) { g.p.y = r; if (g.v.y < -1.6) { g.v.y *= -0.3; g.v.x *= 0.5; g.v.z *= 0.5; g.w.multiplyScalar(0.4); this.snd?.play('magin', { x: g.p.x, y: g.p.y, z: g.p.z, v: 0.5, rate: 0.7 }); } else { g.on = true; const f = V(0, 0, -1).applyQuaternion(g.q); g.to = new T.Quaternion().setFromAxisAngle(UP, Math.atan2(-f.x, -f.z)).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2 * (g.w.z < 0 ? -1 : 1))); } } } else if (g.to) g.q.slerp(g.to, 1 - Math.exp(-dt * 14));
      s.rack.root.matrix.compose(g.p, g.q, V(1, 1, 1)); s.rack.root.matrixWorldNeedsUpdate = true; d.rack.root.matrix.multiplyMatrices(s.root.matrix, s.rack.root.matrix); d.rack.root.matrixWorldNeedsUpdate = true; if (c.t > 9) { s.root.visible = false; d.on(false); }
    } this.dolls = this.dolls.filter((c) => c.t <= 9);
  }
  // Shadows of everybody around, from the sun
  shadow(list, cam) {
    if (!list.length) { U.shOn.value = 0; return; } const f = V(0, 0, -1).applyQuaternion(cam.quaternion), c = V(cam.position.x + f.x * 7, cam.position.y - 0.8, cam.position.z + f.z * 7), t = 2 * 11 / 1024; const sc = sunCam(c, [11, 11], 45); /* move in whole dots so edges do not shimmer */ const q = c.clone().applyMatrix4(sc.matrixWorldInverse), k = V((Math.round(q.x / t) * t) - q.x, (Math.round(q.y / t) * t) - q.y, 0).applyQuaternion(sc.quaternion); void k;
    const gl = this.gl; gl.setRenderTarget(this.rt); gl.clear(); gl.render(this.shade, sc); gl.setRenderTarget(null); U.shDM.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse); U.shOn.value = 1;
  }

  // ------------------------------------------------------------ things that happen
  bright(x, y, z) { const L = this.world.airAt(x, y, z, this.L); return clamp((L[6] + L[7] + L[8]) * 0.5 + (L[0] + L[3] + L[12] + L[15]) * 0.12, 0.08, 1); }
  spark(i, x, y, z, r, c, t) { this.lights[i] = { x, y, z, r, c, t, T: t }; }
  hid(x, y, z) { const e = this.cam.position; return !this.W.sees(e.x, e.y, e.z, x, y, z); }
  events(game) {
    for (const f of game.fxr) {
      if (f.k === 'reset') { for (const m of this.men.values()) this.drop(m); this.men.clear(); this.dolls = []; this.fx.clear(); this.sh = 0; this.end = null; this.stepY = 0; continue; }
      if (f.k === 'shake') this.sh = Math.max(this.sh, f.a);
      else if (f.k === 'shot') this.pend = { f, m: this.men.get(game.pid) };
      else if (f.k === 'oshot') this.other(game, f);
      else if (f.k === 'ostab') { const m = this.men.get(f.pid); if (m) { m.stab = 0.01; this.snd?.play('swish', { x: f.u.x, y: f.u.y + 1, z: f.u.z, v: 0.5 }); } }
      else if (f.k === 'puff') this.fx.puff(f.x, f.y, f.z, this.bright(f.x, f.y, f.z)); else if (f.k === 'puffat') { const o = game.others.find((q) => q.pid === f.pid); if (o) this.fx.puff(o.x, o.y + 1.15, o.z, this.bright(o.x, o.y + 1, o.z)); }
      else if (f.k === 'die') this.fall(f.pid, f);
      else if (f.k === 'rocket') { const o = this.men.get(f.by); if (f.by !== game.pid && o?.shown) { this.fx.flash(this.muzzle(o), dir(o.was.yaw, o.was.pitch), 1.6, 0.7); } }
      else if (f.k === 'planted') this.snd?.play('plant', { x: f.x, y: f.y, z: f.z, v: 0.7 });
      else if (f.k === 'boom') { const w = this.W.floor(f.x, f.z, f.y + 0.4, 0.2, 0.05), b = this.bright(f.x, f.y + 0.4, f.z); this.fx.boom(f.x, Math.max(f.y, w + 0.05), f.z, f.mine, b, w > f.y - 1.2 ? { y: w } : null); this.spark(1, f.x, f.y + 0.9, f.z, 15, [26, 14, 5.5], 0.34); const d = this.cam.position.distanceTo(V(f.x, f.y, f.z)); this.sh = Math.max(this.sh, clamp(1.3 - d / 17, 0, 1.1)); this.snd?.play('boom', { x: f.x, y: f.y, z: f.z, v: 1.25, far: 4, hid: this.hid(f.x, f.y + 0.4, f.z), rate: f.mine ? 1.12 : 0.95 }); if (d < 30) this.io?.buzz?.(d < 10 ? [60, 30, 90] : 30); }
      else if (f.k === 'back') this.sh = 0;
    } game.fxr.length = 0;
  }
  other(game, f) {
    const m = this.men.get(f.pid), g = GUNS[f.gun]; if (!m || !m.shown || g.mine || g.knife) return; m.kick = 1; if (g.id === 'shotgun' || g.id === 'sniper') m.pump = 1; const mz = this.muzzle(m), d0 = dir(f.u.yaw, f.u.pitch), hid = this.hid(mz.x, mz.y, mz.z), b = this.bright(mz.x, mz.y, mz.z); this.snd?.shot(g.id, { x: mz.x, y: mz.y, z: mz.z, hid }); this.fx.flash(mz, d0, BIG[g.id] || 1, b); this.spark(0, mz.x + d0[0] * 0.3, mz.y + 0.1, mz.z + d0[2] * 0.3, 6, [3, 1.8, 0.75], 0.06); if (g.rocket) return;
    const me = game.me, ex = f.u.x, ey = eye(f.u), ez = f.u.z, sp = (((f.u.aim ? g.cone[1] + 0.3 : g.cone[0] * 0.8) * Math.PI) / 180); let n = Math.min(6, (g.n || 1) * f.n); while (n-- > 0) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * sp, d = dir(f.u.yaw + Math.cos(a) * r, f.u.pitch + Math.sin(a) * r), t = this.W.ray(ex, ey, ez, ...d, 120, false), nn = [this.W.nx, this.W.ny, this.W.nz], s = this.W.hitS, P = V(ex + d[0] * t, ey + d[1] * t, ez + d[2] * t); if (t < 119 && s) this.fx.impact(P.x, P.y, P.z, nn, d, s.m || 'conc', this.bright(P.x + nn[0] * 0.2, P.y + nn[1] * 0.2, P.z + nn[2] * 0.2), P.distanceTo(this.cam.position) > 14); this.fx.tracer(mz, P);
      if (game.alive) { const px = me.x - ex, py = eye(me) - ey, pz = me.z - ez, q = px * d[0] + py * d[1] + pz * d[2]; if (q > 2 && q < t + 0.5) { const l = Math.hypot(px - d[0] * q, py - d[1] * q, pz - d[2] * q); if (l < 1.4) this.snd?.play('whiz', { v: 0.8 * (1 - l / 2), rate: 0.9 + Math.random() * 0.4 }); } } if (Math.random() < 0.2 && P.distanceTo(this.cam.position) < 12) this.snd?.play('ric', { x: P.x, y: P.y, z: P.z, v: 0.35, rate: 0.8 + Math.random() * 0.5 });
    }
  }
  mine1(game, f) { // my own shot: from the barrel I see
    const g = GUNS[f.gun], v = this.view, mz = v.muz, me = game.me, d = dir(me.yaw + game.ky, me.pitch + game.kp), b = this.bright(me.x, eye(me), me.z); v.kick(g); this.snd?.shot(g.id); if (!v.scoped) this.fx.flash(mz, d, BIG[g.id] || 1, b, true); this.spark(0, mz.x + d[0] * 0.25, mz.y + 0.05, mz.z + d[2] * 0.25, 6, [2.1, 1.25, 0.55], 0.055); this.sh = Math.max(this.sh, 0.05 + g.kick[0] * 0.025); const m = this.men.get(game.pid); if (m) m.kick = 1;
    if (g.n || !g.rocket) { const q = V(0.035, -0.03, -0.32).applyQuaternion(this.cam.quaternion).add(this.cam.position), r = V(1, 0, 0).applyQuaternion(this.cam.quaternion); if (g.id !== 'revolver' && !v.scoped) this.fx.shell(q, [r.x * (1.5 + Math.random()) + me.vx, 1.3 + Math.random(), r.z * (1.5 + Math.random()) + me.vz], g.id === 'shotgun' ? 1.6 : g.dmg > 28 ? 1.25 : 1, (p) => this.snd?.play('shell', { x: p.x, y: p.y, z: p.z, v: 0.28, rate: 0.9 + Math.random() * 0.3 })); }
    for (const [i, e] of f.ends.entries()) { if (i < 3 && !v.scoped) this.fx.tracer(mz, e, 0.8); if (e.m === 'flesh') this.fx.puff(e.x, e.y, e.z, this.bright(e.x, e.y, e.z), e.dx, e.dz); else if (e.m) { this.fx.impact(e.x, e.y, e.z, e.n, [e.dx, e.dy, e.dz], e.m, this.bright(e.x + e.n[0] * 0.2, e.y + e.n[1] * 0.2, e.z + e.n[2] * 0.2), e.t > 14); if (Math.random() < 0.12) this.snd?.play('ric', { x: e.x, y: e.y, z: e.z, v: 0.3, rate: 0.8 + Math.random() * 0.5 }); } }
  }
  mines(game, dt) {
    for (const [id, q] of game.mines) { let r = this.mineSet.get(id); if (!r) { const amb = Array.from({ length: 6 }, () => V()); r = new GunRack(this.guns, amb); r.show('claymore'); const d = new GunRack(this.guns, amb); d.mat = this.gunDark; d.show('claymore'); r.root.matrix.makeRotationY(q.yaw); r.root.matrix.setPosition(q.x, q.y, q.z); r.root.matrixWorldNeedsUpdate = true; d.root.matrix.copy(r.root.matrix); d.root.matrixWorldNeedsUpdate = true; const L = this.world.airAt(q.x, q.y + 0.4, q.z, this.L); for (let i = 0; i < 6; i++) amb[i].set(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]); this.scene.add(r.root); this.shade.add(d.root); r.dark = d; r.t = 0; this.mineSet.set(id, r); }
      r.t += dt; const near = Math.hypot(q.x - this.cam.position.x, q.z - this.cam.position.z); if (near < 18 && r.t > 0.5) { const on = q.trip ? 1 : 0.55, own = q.by === game.pid, c = own ? [0.12 * on, 0.9 * on, 0.25 * on] : [1.0 * on, 0.06 * on, 0.04 * on]; for (const a of [-0.38, 0.38]) { const d = dir(q.yaw + a, 0.05), t = Math.min(2.2, this.W.ray(q.x, q.y + 0.17, q.z, ...d, 3, false)); this.fx.line({ x: q.x + d[0] * 0.05, y: q.y + 0.17, z: q.z + d[2] * 0.05 }, { x: q.x + d[0] * t, y: q.y + 0.17 + d[1] * t, z: q.z + d[2] * t }, 0.005, c.map((v) => v * 0.6)); } this.fx.dot({ x: q.x, y: q.y + 0.2, z: q.z }, 0.05, c.map((v) => v * (0.7 + 0.5 * Math.sin(r.t * 9)))); } }
    for (const [id, r] of this.mineSet) if (!game.mines.has(id)) { this.scene.remove(r.root); this.shade.remove(r.dark.root); r.dispose(); this.mineSet.delete(id); }
  }
  rockets(game, dt) {
    for (const [id, q] of game.rockets) { let r = this.rockSet.get(id); if (!r) { const amb = Array.from({ length: 6 }, () => V(0.5, 0.5, 0.5)); r = new GunRack(this.guns, amb); r.show('rocket'); for (const [k, p] of Object.entries(r.set.rocket.userData.P)) if (k !== '1') p.visible = false; this.scene.add(r.root); this.rockSet.set(id, r); r.d = 0; } const x = q.x + q.dx * q.d, y = q.y + q.dy * q.d, z = q.z + q.dz * q.d, at = V(x - q.dx * 0.62, y - q.dy * 0.62 - 0.075, z - q.dz * 0.62); r.root.matrix.lookAt(V(), V(q.dx, q.dy, q.dz), UP); r.root.matrix.setPosition(at.x, at.y, at.z); r.root.matrixWorldNeedsUpdate = true; const b = this.bright(x, y, z);
      while (r.d < q.d) { r.d += 0.35; const e = r.d - 0.4; if (e > 0.5) this.fx.add({ x: q.x + q.dx * e + rnd(0.03), y: q.y + q.dy * e + rnd(0.03), z: q.z + q.dz * e + rnd(0.03), vx: rnd(0.3), vy: 0.15 + rnd(0.2), vz: rnd(0.3), r: 0.07, gr: 0.6, slow: 3, k: 1 + ((r.d * 7) & 1), c: [0.62 * b, 0.6 * b, 0.58 * b], a: 0.55, life: 1.1 + Math.random() * 0.6, spin: rnd(1), drag: 2 }); } this.fx.dot({ x: x - q.dx * 0.5, y: y - q.dy * 0.5, z: z - q.dz * 0.5 }, 0.35, [1.6, 0.85, 0.3]); this.spark(1, x - q.dx * 0.6, y, z - q.dz * 0.6, 8, [5, 2.8, 1.1], 0.05); }
    for (const [id, r] of this.rockSet) if (!game.rockets.has(id)) { this.scene.remove(r.root); r.dispose(); this.rockSet.delete(id); }
  }

  // ------------------------------------------------------------ one picture
  draw(game, now = performance.now()) {
    if (!this.world) return; this.smooth(now); if (this.end) { this.podium(now); return; } if (!game.me) return; const n = this.last < 0 ? 1 : game.time - this.last, dt = clamp(n / 60, 0, 0.1); this.last = game.time; U.time.value += dt; const me = game.me, cam = this.cam, gun = GUNS[game.gun]; const mk = GunRenderer.kind(game.pid); if (mk !== this.viewKind && this.kinds[mk] && !(this.kinds[mk] instanceof Promise)) { this.view.dispose(); this.view = new View(this.kinds[mk], this.guns); this.viewKind = mk; } else if (mk !== this.viewKind) this.kindOf(mk);
    // my own eyes
    if (this.wy !== undefined && me.ground && Math.abs(me.y - this.wy) < 0.5 && Math.abs(me.y - this.wy) > 0.02) this.stepY += this.wy - me.y; this.wy = me.y; this.stepY *= Math.exp(-dt * 13); this.sh *= Math.exp(-dt * 6.5); const sk = this.sh, z = 1 + (gun.zoom - 1) * game.aim;
    if (game.alive) { const am = game.am || 0; this.lean = (this.lean || 0) + ((me.slide > 0 ? 0.075 : 0) - (this.lean || 0)) * (1 - Math.exp(-dt * 11)); cam.position.set(me.x + (game.gx || 0) * am, eye(me) + clamp(this.stepY, -0.5, 0.5) - me.land * 0.07, me.z + (game.gz || 0) * am); cam.rotation.set(clamp(me.pitch + (game.ay || 0) + game.kp + rnd(sk * 0.022), -1.53, 1.53), me.yaw + (game.ax || 0) + game.ky + rnd(sk * 0.022), this.lean + rnd(sk * 0.018), 'YXZ'); this.dc = null; }
    else this.deathCam(game, dt); const f = (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) / (game.alive ? z : 1)) * 180) / Math.PI; if (cam.fov !== f || cam.aspect !== this.asp) { cam.fov = f; this.asp = cam.aspect; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); U.eyeP.value.copy(cam.position); if (this.snd) Object.assign(this.snd.ear, { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: cam.rotation.y });
    // everybody
    const seen = new Set(), list = []; for (const o of game.others) { const m = this.man(o.pid); if (!m) continue; seen.add(o.pid); this.pose(m, o, dt); list.push(o); const st = Math.hypot(o.mx, o.mz) * 1; if (o.ground && st > 0.02) { m.sound += st * Math.max(1, n); if (m.sound > (o.sprint ? 2.35 : 1.9)) { m.sound = 0; if (!o.crouch) { this.W.floor(o.x, o.z, o.y); this.snd?.fx('step', { x: o.x, y: o.y, z: o.z, v: o.sprint ? 1 : 0.7, m: this.W.on?.m }); } } } }
    const mine = this.man(game.pid); if (mine) { if (game.alive) { this.pose(mine, { ...me, pid: game.pid, gun: game.gun, aim: game.aimOn, reload: game.load > 0, loadT: gun.load * 60 - game.load, empty: (gun.rocket || gun.mine) && game.ammo <= 0, pitch: me.pitch }, dt, true); list.push(me); if (game.stabT === 44) mine.stab = 0.01; seen.add(game.pid); } }
    this.events(game); for (const [pid, m] of this.men) if (!seen.has(pid)) { const { s, d } = m.two[m.i]; s.root.visible = false; d.on(false); m.shown = 0; if (!game.tab.has(pid)) { this.drop(m); this.men.delete(pid); } }
    this.corpses(dt); this.mines(game, dt); this.rockets(game, dt);
    // my hands and gun
    const L = this.world.airAt(cam.position.x, cam.position.y - 0.2, cam.position.z, this.L); for (let i = 0; i < 18; i++) L[i] = L[i] * 1.25 + 0.03; this.view.arm.light(L); const st = game.stabT > 0 ? 1 - game.stabT / 45 : 0; if (n > 0) { this.look.x += ((game.look?.x || 0) - this.look.x) * 0.4; this.look.y += ((game.look?.y || 0) - this.look.y) * 0.4; } this.view.update({ gun: game.gun, vx: me.vx, vz: me.vz, vy: me.vy, ground: me.ground, sprint: me.sprint, low: me.low, land: me.land, aim: game.aimOn && game.aim > 0.02, load: game.load > 0 ? clamp(1 - game.load / (gun.load * 60), 0.001, 0.999) : 0, stab: st, pump: game.pump, empty: game.ammo <= 0 || (gun.mine && game.fireT > 24), dead: !game.alive }, this.look, cam, Math.max(dt, 1e-4)); if (this.pend) { this.mine1(game, this.pend.f); this.pend = null; }
    this.fx.step(dt, this.W); this.fx.write(cam.position); this.glow(dt); this.shadow(list.length || this.dolls.length ? [1] : [], cam); const gl = this.gl; gl.info.reset(); gl.clear(); gl.render(this.scene, cam); if (this.view.arm.root.visible) { gl.clearDepth(); gl.render(this.view.scene, this.view.cam); }
  }
  glow(dt) { for (const [i, l] of this.lights.entries()) { const p = U.flP.value[i], c = U.flC.value[i]; if (l.t > 0) { const k = l.t / l.T; p.set(l.x, l.y, l.z, l.r); c.set(l.c[0] * k, l.c[1] * k, l.c[2] * k); l.t -= dt; } else { p.w = 0; c.set(0, 0, 0); } } }
  // You went down: step back from the body and turn to whoever did it
  deathCam(game, dt) {
    const d = game.dead, doll = this.dolls.find((q) => q.pid === game.pid); if (!d) return; const c = doll ? doll.doll.p.chest : V(d.x, d.y + 0.6, d.z); const by = game.others.find((o) => o.pid === d.by); if (!this.dc) this.dc = { yaw: by ? Math.atan2(-(by.x - d.x), -(by.z - d.z)) : d.yaw, p: V(d.x, d.y + 1.62, d.z), a: V(c.x, c.y, c.z) }; const q = this.dc; if (by) { const t = Math.atan2(-(by.x - c.x), -(by.z - c.z)); q.yaw += Math.atan2(Math.sin(t - q.yaw), Math.cos(t - q.yaw)) * (1 - Math.exp(-dt * 2)); } q.a.lerp(V(c.x, c.y + 0.35, c.z), 1 - Math.exp(-dt * 9));
    const bx = Math.sin(q.yaw), bz = Math.cos(q.yaw), dx = bx * 0.86, dy = 0.5, dz = bz * 0.86, l = Math.hypot(dx, dy, dz), r = Math.max(0.7, this.W.ray(q.a.x, q.a.y + 0.25, q.a.z, dx / l, dy / l, dz / l, 3.1, false) - 0.25), to = V(q.a.x + (dx / l) * r, q.a.y + 0.25 + (dy / l) * r, q.a.z + (dz / l) * r); q.p.lerp(to, 1 - Math.exp(-dt * 5)); this.cam.position.copy(q.p); this.cam.up.copy(UP); this.cam.lookAt(q.a.x - bx * 0.6, q.a.y + 0.2, q.a.z - bz * 0.6);
  }
  // The end: the best three stand on the quay with the ship behind them
  finish(res) { this.end = { res: res.slice(0, 3), t: 0, at: 0 }; for (const m of this.men.values()) this.drop(m); this.men.clear(); this.dolls = []; this.fx.clear(); for (const r of this.mineSet.values()) { this.scene.remove(r.root); this.shade.remove(r.dark.root); } this.mineSet.clear(); for (const r of this.rockSet.values()) this.scene.remove(r.root); this.rockSet.clear(); this.lights = [{ t: 0 }, { t: 0 }]; this.snd?.ambient(true); }
  podium(now) {
    const e = this.end, dt = e.at ? clamp((now - e.at) / 1000, 0, 0.1) : 0.016; e.at = now; e.t += dt; U.time.value += dt; const P = GunRenderer.STAGE, sp = [[0, 0], [-0.92, 0.5], [0.92, 0.55]], cs = Math.cos(P.yaw), sn = Math.sin(P.yaw), show = [G.ak, G.shotgun, G.m4]; let list = 0; e.res.forEach((r, i) => { const m = this.man(r.pid); if (!m) return; const [a, b] = sp[i]; this.pose(m, { pid: r.pid, x: P.x + a * cs + b * sn, y: P.y, z: P.z - a * sn + b * cs, yaw: P.yaw + Math.sin(e.t * 0.5 + i) * 0.05 + [0.1, -0.25, 0.25][i], pitch: -0.12 + Math.sin(e.t * 0.8 + i * 2) * 0.02, vx: 0, vz: 0, low: 0, ground: true, aim: false, gun: show[i], sprint: false }, dt); list++; });
    const a = P.yaw + Math.sin(e.t * 0.16) * 0.28, d = 4.5 - Math.min(1, e.t / 5) * 0.5, wide = clamp((this.w / this.h - 1) * 1.45, 0, 1.55), c = this.cam, rx = Math.cos(a), rz = -Math.sin(a); c.position.set(P.x + rx * wide * 0.35 - Math.sin(a) * d, P.y + 1.28, P.z + rz * wide * 0.35 - Math.cos(a) * d); c.up.copy(UP); c.lookAt(P.x + rx * wide, P.y + 0.98, P.z + rz * wide); c.fov = 42; c.updateProjectionMatrix(); this.asp = 0; c.updateMatrixWorld(); U.eyeP.value.copy(c.position); this.glow(dt); this.fx.write(c.position); this.shadow(list ? [1] : [], c); const gl = this.gl; gl.info.reset(); gl.clear(); gl.render(this.scene, c);
  }
  project(x, y, z, out) { const v = V(x, y, z).project(this.cam); out.x = (v.x * 0.5 + 0.5) * this.w; out.y = (0.5 - v.y * 0.5) * this.h; out.on = v.z < 1 && v.z > -1; return out; }
  dispose() { this.gone = true; this.snd?.ambient(false); for (const m of this.men.values()) this.drop(m); this.world?.dispose(); this.guns?.dispose(); this.fx?.dispose(); this.view?.dispose(); for (const k of Object.values(this.kinds)) if (k && !(k instanceof Promise)) k.dispose(); this.rt?.dispose(); this.gl.dispose(); this.gl.forceContextLoss?.(); }
}
GunRenderer.STAGE = { x: 19.1, y: 0, z: -2.9, yaw: 0.8 };
void unpackMan; void tall;
