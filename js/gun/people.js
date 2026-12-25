// Soldiers and guns: loading, drawing with the shared light, and the bodies' movement (walking, aiming, holding a gun with both hands, falling)
import * as T from '../../vendor/three.bundle.min.js';
import { surf } from './light.js';
import { unzip } from './world.js';
import { GUNS, KNIFE } from './guns.js';

export const KINDS = ['green', 'tan', 'grey', 'black', 'blue', 'olive'];
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const pic = (u, srgb) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new T.Texture(i); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; ok(t); }; i.onerror = () => no(new Error(u)); i.src = u; });
const bin = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return unzip(await r.arrayBuffer()); };
export const TBN = /* glsl */ `vec3 bump(vec3 n, vec3 v, vec3 wp, vec2 uv, vec2 m) { vec3 a = dFdx(wp), b = dFdy(wp); vec2 ua = dFdx(uv), ub = dFdy(uv); vec3 p1 = cross(b, n), p2 = cross(n, a), t = p1 * ua.x + p2 * ub.x, q = p1 * ua.y + p2 * ub.y; float s = inversesqrt(max(max(dot(t, t), dot(q, q)), 1e-20)); vec3 g = normalize(t * s * m.x + q * s * m.y * FLIP + n * sqrt(max(.05, 1. - dot(m, m)))); return dot(g, v) < 0. ? normalize(g - v * dot(g, v) * 1.02) : g; }
uniform vec3 amb[6]; vec3 around(vec3 n) { vec3 s = n * n; return amb[n.x > 0. ? 0 : 1] * s.x + amb[n.y > 0. ? 2 : 3] * s.y + amb[n.z > 0. ? 4 : 5] * s.z; }\n`;

// ---------- soldiers
const SV = /* glsl */ `attribute vec4 pos4, bi, bw; uniform mat4 bones[21]; uniform vec3 lo, hi; varying vec3 wp, nn, rp; varying vec2 tu; varying float sh; flat varying float mt;
void main() { vec3 p = mix(lo, hi, pos4.xyz); mat4 m = bones[int(bi.x)] * bw.x + bones[int(bi.y)] * bw.y + bones[int(bi.z)] * bw.z + bones[int(bi.w)] * bw.w; wp = (modelMatrix * (m * vec4(p, 1.))).xyz; nn = mat3(modelMatrix) * (mat3(m) * normal.xyz); rp = p; tu = uv; sh = pos4.w; mt = floor(kind + .5); gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`.replace('uniform mat4', 'attribute float kind; uniform mat4');
const SF = '#define FLIP 1.\n' + TBN + /* glsl */ `uniform sampler2D tC, tN, tR; uniform float near1, hurt, zom; varying vec3 wp, nn, rp; varying vec2 tu; varying float sh; flat varying float mt;
float hh(vec3 p) { p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); } float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1, 0, 0)), f.x), mix(hh(i + vec3(0, 1, 0)), hh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hh(i + vec3(0, 0, 1)), hh(i + vec3(1, 0, 1)), f.x), mix(hh(i + vec3(0, 1, 1)), hh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() { vec3 n = normalize(nn), v = normalize(eyeP - wp), c = texture2D(tC, tu).rgb, r = texture2D(tR, tu).rgb; vec2 m = texture2D(tN, tu).xy * 2. - 1.; float ro = r.g, wv = 1.;
  if (near1 > .5) { vec3 q = rp * 620.; float a = sin(q.x * 1.1 + q.y) * sin(q.y * 1.3 - q.z + q.x * .3), f = vn(rp * 95.), g = vn(rp * 340.); wv = .82 + .10 * a + .22 * f + .14 * g; m += vec2(vn(rp * 340. + 9.) - .5, g - .5) * .5; ro = clamp(ro + (f - .5) * .15, .2, 1.); }
  vec3 g = bump(n, v, wp, tu, m); float sun = dot(n, sunD) > 0. ? sunAt(wp, n) : 0.; vec3 L = lift(around(g)) * mix(.35, 1., r.r) + fill * (.35 + .65 * pow(1. - max(dot(g, v), 0.), 1.5)) * step(near1, .5); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .80) * .66;
  if (zom > .5) { float y = dot(c, vec3(.3, .59, .11)), a = vn(rp * 9.), b2 = vn(rp * 27. + 3.), e = vn(rp * 80.); c = mix(c, y * vec3(.90, 1.02, .78) + vec3(.004, .008, .003), .80) * .62; c = mix(c, c * vec3(.34, .29, .23), smoothstep(.44, .66, vn(rp * 5. + 9.) * .7 + e * .3)); float bl = smoothstep(.625, .70, a * .58 + b2 * .34 + e * .12 + (rp.y > 1.0 && rp.y < 1.62 ? .035 : 0.)); c = mix(c, vec3(.040, .0045, .0035) * (.5 + .9 * e), bl * .92); ro = mix(ro, .30, bl * .8); } vec3 o = shade(c * sh * wv, g, v, clamp(ro, .15, 1.), r.b, L, sun, clamp(dot(L, vec3(.33)) * 1.6, 0., 1.) * r.r, wp);
  o += vec3(1., .16, .06) * hurt * .35; gl_FragColor = vec4(film(near1 > .5 ? o : haze(o, wp)), 1.); }`;
const DV = SV.replace('gl_Position =', 'wp += 0.; gl_Position ='), DF = 'void main() { gl_FragColor = vec4(1.); }';

export async function loadSoldier(base, name) {
  const [b, tC, tN, tR] = await Promise.all([bin(base + name + '.bin'), pic(base + name + '.webp', true), pic(base + name + '_n.webp'), pic(base + name + '_r.webp')]), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; const v = H.v, g = new T.BufferGeometry();
  g.setAttribute('pos4', new T.BufferAttribute(new Uint16Array(b, o, v * 4), 4, true)); o += v * 8; g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b, o, v * 2), 2, true)); o += v * 4; const N = new Int8Array(b, o, v * 4), nb = new T.InterleavedBuffer(N, 4); g.setAttribute('normal', new T.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('kind', new T.InterleavedBufferAttribute(nb, 1, 3, false)); o += v * 4;
  const B = new Uint8Array(b, o, v * 4); g.setAttribute('bi', new T.BufferAttribute(B, 4, false)); o += v * 4; g.setAttribute('bw', new T.BufferAttribute(new Uint8Array(b, o, v * 4), 4, true)); o += v * 4; const I = new Uint16Array(b, o, H.t * 3); g.setIndex(new T.BufferAttribute(I, 1)); g.setAttribute('position', g.attributes.pos4); g.boundingSphere = new T.Sphere(V(0, 0.9, 0), 2);
  // only the arms, for looking down at your own hands
  const at = Object.fromEntries(H.bones.map((x, i) => [x, i])), arm = new Set(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map((x) => at[x])), J = []; for (let i = 0; i < I.length; i += 3) if (arm.has(B[I[i] * 4]) && arm.has(B[I[i + 1] * 4]) && arm.has(B[I[i + 2] * 4])) J.push(I[i], I[i + 1], I[i + 2]);
  const a = new T.BufferGeometry(); for (const k of Object.keys(g.attributes)) a.setAttribute(k, g.attributes[k]); a.setIndex(new T.BufferAttribute(new Uint16Array(J), 1)); a.boundingSphere = g.boundingSphere;
  return { name, H, geo: g, arms: a, at, rest: H.rest.map((r) => V(...r)), tex: { tC, tN, tR }, dispose() { g.dispose(); a.dispose(); tC.dispose(); tN.dispose(); tR.dispose(); } };
}

// ---------- guns
const GV = /* glsl */ `attribute vec4 info; varying vec3 wp, nn; varying vec2 tu; varying vec2 aw; flat varying float la; void main() { wp = (modelMatrix * vec4(position, 1.)).xyz; nn = mat3(modelMatrix) * normal; tu = uv; aw = info.xy; la = floor(info.z * 255. + .5); gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`;
const GF = '#define FLIP 1.\n' + TBN + /* glsl */ `uniform highp sampler2DArray gC, gN; uniform float near1; varying vec3 wp, nn; varying vec2 tu; varying vec2 aw; flat varying float la;
void main() { vec3 n = normalize(nn), v = normalize(eyeP - wp), c = texture(gC, vec3(tu, la)).rgb, r = texture(gN, vec3(tu, la)).rgb; bool st = la < .5, br = abs(la - 3.) < .5, wo = abs(la - 2.) < .5; float me = st || br ? .9 : .06;
  c = mix(c, c * 1.7 + (st ? vec3(.12) : br ? vec3(.14) : wo ? vec3(.03, .015, .005) : vec3(.02)), aw.y * .8) * mix(.25, 1., aw.x); if (st) c = c * 1.5 + .015; float ro = clamp(r.b - aw.y * .1, .14, 1.);
  vec3 g = bump(n, v, wp, tu, r.xy * 2. - 1.); float sun = dot(n, sunD) > 0. ? sunAt(wp, n) : 0.; vec3 L = lift(around(g)) * mix(.4, 1., aw.x); vec3 o = shade(c, g, v, ro, me, L, sun, clamp(dot(L, vec3(.33)) * 2., .12, 1.) * aw.x, wp); gl_FragColor = vec4(film(near1 > .5 ? o : haze(o, wp)), 1.); }`;
async function pile(u, srgb) { const i = await new Promise((ok, no) => { const q = new Image(); q.onload = () => ok(q); q.onerror = () => no(new Error(u)); q.src = u; }), n = i.height / 512, c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(1048576 * n); for (let k = 0; k < n; k++) { g.drawImage(i, 0, -512 * k); d.set(g.getImageData(0, 0, 512, 512).data, k * 1048576); } const t = new T.DataArrayTexture(d, 512, 512, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; }
export async function loadGuns(base) {
  const [b, gC, gN] = await Promise.all([bin(base + 'guns.bin'), pile(base + 'guns.webp', true), pile(base + 'guns_n.webp')]), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n, out = {}, gl = H.mats.indexOf('glass');
  for (const [name, h] of Object.entries(H.guns)) {
    let o = at + h.o; const F = new T.InterleavedBuffer(new Float32Array(b, o, h.v * 5), 5); o += h.v * 20; const N = new T.BufferAttribute(new Int8Array(b, o, h.v * 4), 4, true); o += h.v * 4; const C = new T.BufferAttribute(new Uint8Array(b, o, h.v * 4), 4, true); o += h.v * 4; const I = new T.BufferAttribute(new Uint16Array(b, o, h.t * 3), 1), parts = [];
    for (const [s, c, m, p] of h.g) { const l = parts.at(-1); if (l && l.p === p && l.glass === (m === gl) && l.s + l.c === s) l.c += c; else parts.push({ s, c, p, glass: m === gl }); }
    for (const p of parts) { const g = (p.geo = new T.BufferGeometry()); g.setAttribute('position', new T.InterleavedBufferAttribute(F, 3, 0)); g.setAttribute('uv', new T.InterleavedBufferAttribute(F, 2, 3)); g.setAttribute('normal', N); g.setAttribute('info', C); g.setIndex(I); g.setDrawRange(p.s, p.c); g.boundingSphere = new T.Sphere(V(0, 0, -0.1), 1.2); }
    out[name] = { ...h, parts };
  }
  return { guns: out, gC, gN, dispose() { gC.dispose(); gN.dispose(); for (const g of Object.values(out)) for (const p of g.parts) p.geo.dispose(); } };
}
const GLASS = new T.MeshBasicMaterial({ color: 0x9fc4d8, transparent: true, opacity: 0.13, depthWrite: false });
// One set of guns for one person (only the one in hand is shown). amb: the light where that person stands
export class GunRack {
  constructor(G, amb, near1) { this.G = G; this.root = new T.Group(); this.root.matrixAutoUpdate = false; this.mat = surf(GV, GF, { gC: { value: G.gC }, gN: { value: G.gN }, amb: { value: amb }, near1: { value: near1 ? 1 : 0 } }); this.set = {}; this.id = null; }
  show(id) { if (!this.G.guns[id]) id = null; if (this.id === id) return; if (this.id) this.set[this.id].visible = false; this.id = id; if (!id) return; if (!this.set[id]) { const g = new T.Group(), P = {}; for (const p of this.G.guns[id].parts) { const m = new T.Mesh(p.geo, p.glass ? GLASS : this.mat); m.frustumCulled = false; if (p.glass) m.renderOrder = 5; (P[p.p] ||= g.add(new T.Group()).children.at(-1)).add(m); } g.userData.P = P; this.set[id] = g; this.root.add(g); } this.set[id].visible = true; }
  part(i) { return this.id ? this.set[this.id].userData.P[i] : null; }
  dispose() { this.mat.dispose(); }
}

// ---------- the body
const M1 = new T.Matrix4(), M2 = new T.Matrix4(), t1 = V(), t2 = V(), t3 = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
// The turn that takes direction d0 with side r0 to direction d1 with side r1
function aim(out, d0, r0, d1, r1) { const b = (m, d, r) => { t1.copy(d).normalize(); t2.copy(r).addScaledVector(t1, -r.dot(t1)); if (t2.lengthSq() < 1e-8) t2.set(t1.y, t1.z, t1.x).addScaledVector(t1, -(t1.y * t1.x + t1.z * t1.y + t1.x * t1.z)); t2.normalize(); t3.crossVectors(t1, t2); m.makeBasis(t1, t2, t3); }; b(M1, d0, r0); M1.transpose(); b(M2, d1, r1); M2.multiply(M1); return out.setFromRotationMatrix(M2); }
const kd = V(), kp = V();
function bend(a, c, l1, l2, pole, mid) { kd.subVectors(c, a); let d = kd.length(); kd.divideScalar(d || 1); const m = (l1 + l2) * 0.9985; if (d > m) { d = m; c.copy(a).addScaledVector(kd, d); } if (d < Math.abs(l1 - l2) + 0.02) { d = Math.abs(l1 - l2) + 0.02; c.copy(a).addScaledVector(kd, d); } const k = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); kp.copy(pole).addScaledVector(kd, -pole.dot(kd)).normalize(); return mid.copy(a).addScaledVector(kd, k * l1).addScaledVector(kp, Math.sqrt(1 - k * k) * l1); }
const eul = new T.Euler(0, 0, 0, 'YXZ'), ypr = (q, y, p, r = 0) => q.setFromEuler(eul.set(p, y, r, 'YXZ'));
// How each gun is held: long guns sit in the shoulder, short ones out in front, the rocket on top of the shoulder
const HOLD = { claw: 'claw', pistol: 'short', revolver: 'short', knife: 'knife', claymore: 'mine', rocket: 'top' };
export const holdOf = (id) => HOLD[id] || 'long';
const SHOULDER = { uzi: 0.262, shotgun: 0.352, smg: 0.262, ak: 0.342, m4: 0.264, lmg: 0.344, sniper: 0.356 };

export class Soldier {
  constructor(S, G, { arms = false } = {}) {
    this.S = S; this.amb = Array.from({ length: 6 }, () => V(0.2, 0.2, 0.2)); this.B = new Float32Array(21 * 16); const u = { bones: { value: this.B }, lo: { value: V(...S.H.lo) }, hi: { value: V(...S.H.hi) } };
    this.mat = surf(SV, SF, { ...u, tC: { value: S.tex.tC }, tN: { value: S.tex.tN }, tR: { value: S.tex.tR }, amb: { value: this.amb }, near1: { value: arms ? 1 : 0 }, hurt: { value: 0 }, zom: { value: 0 } }); this.mesh = new T.Mesh(arms ? S.arms : S.geo, this.mat); this.mesh.frustumCulled = false; this.arms = arms; this.dark = arms ? null : new T.ShaderMaterial({ uniforms: u, vertexShader: DV, fragmentShader: DF, colorWrite: false, side: T.DoubleSide });
    this.rack = new GunRack(G, this.amb, arms); this.root = new T.Group(); this.root.matrixAutoUpdate = false; this.root.add(this.mesh, this.rack.root); this.R = S.rest.map(() => Q()); this.P = S.rest.map((r) => r.clone()); this.ph = 0; this.gunQ = Q(); this.gunP = V(); this.s = { low: 0, run: 0, aim: 0, air: 0, vx: 0, vz: 0, hy: 0, pitch: 0 }; this.len = (a, b) => S.rest[S.at[a]].distanceTo(S.rest[S.at[b]]); this.L = { arm: this.len('armR', 'foreR'), fore: this.len('foreR', 'handR'), th: this.len('thighR', 'shinR'), sh: this.len('shinR', 'footR') };
  }
  i(n) { return this.S.at[n]; }
  // position of a joint that hangs on another one
  hang(n, p) { const i = this.i(n), k = this.i(p); return this.P[i].copy(this.S.rest[i]).sub(this.S.rest[k]).applyQuaternion(this.R[k]).add(this.P[k]); }
  // put a hand on something: point g (middle of the closed fingers), a: which way from pointing finger to little finger, n: where the palm looks, el: where the elbow goes
  hand(s, g, a, n, el) {
    const G = this.S.H.grip[s], h = this.i('hand' + s), f = this.i('fore' + s), u = this.i('arm' + s), w = V(), q = this.R[h]; aim(q, V(...G.a), V(...G.n), a, n); w.set(...G.c).sub(this.S.rest[h]).applyQuaternion(q); const tgt = this.P[h].copy(g).sub(w), mid = bend(this.P[u], tgt, this.L.arm, this.L.fore, el, this.P[f]);
    const R = this.S.rest, d1 = V().subVectors(R[f], R[u]), d2 = V().subVectors(R[h], R[f]), side = V().crossVectors(d1, d2), s1 = V().subVectors(mid, this.P[u]), s2 = V().subVectors(tgt, mid), sd = V().crossVectors(s1, s2); aim(this.R[u], d1, side, s1, sd); aim(this.R[f], d2, side, s2, sd);
    // half of the hand's twist belongs to the lower arm
    const tw = Q().copy(this.R[f]).invert().multiply(q), ax = d2.normalize(), k = tw.x * ax.x + tw.y * ax.y + tw.z * ax.z, tq = Q().set(ax.x * k, ax.y * k, ax.z * k, tw.w).normalize(); if (tq.w < 0) tq.set(-tq.x, -tq.y, -tq.z, -tq.w); const half = Q().slerp(tq, 0.5); this.R[f].multiply(half);
  }
  write() { const R = this.S.rest, B = this.B; for (let i = 0; i < R.length; i++) { const q = this.R[i], p = this.P[i], r = R[i], o = i * 16, x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z, a = 1 - (y * y2 + z * z2), b = x * y2 + w * z2, c = x * z2 - w * y2, d = x * y2 - w * z2, e = 1 - (x * x2 + z * z2), f = y * z2 + w * x2, g = x * z2 + w * y2, h = y * z2 - w * x2, k = 1 - (x * x2 + y * y2); B[o] = a; B[o + 1] = b; B[o + 2] = c; B[o + 4] = d; B[o + 5] = e; B[o + 6] = f; B[o + 8] = g; B[o + 9] = h; B[o + 10] = k; B[o + 12] = p.x - (a * r.x + d * r.y + g * r.z); B[o + 13] = p.y - (b * r.x + e * r.y + h * r.z); B[o + 14] = p.z - (c * r.x + f * r.y + k * r.z); B[o + 15] = 1; } }
  // p: { x,y,z,yaw,pitch, vx,vz (world), low, ground, sprint, aim 0..1, gun, load 0..1 or 0, kick 0..1, stab 0..1, fuse } ; everything is worked out facing +z and turned at the end
  pose(p, dt) {
    const s = this.s, S = this.S, R = this.R, P = this.P, k = (r) => 1 - Math.exp(-dt * r), cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), fw = -(p.vx * sn + p.vz * cs), rt = p.vx * cs - p.vz * sn; s.vz += (fw - s.vz) * k(10); s.vx += (rt - s.vx) * k(10); s.low += (p.low - s.low) * k(14); s.run += ((p.sprint ? 1 : 0) - s.run) * k(9); s.aim += ((p.aim ? 1 : 0) - s.aim) * k(12); s.air += ((p.ground ? 0 : 1) - s.air) * k(p.ground ? 14 : 10); s.pitch += (p.pitch - s.pitch) * k(18);
    const v = Math.hypot(s.vx, s.vz), go = clamp(v / 1.2, 0, 1), id = GUNS[p.gun].id, hold = p.carry ? 'carry' : holdOf(id), g = this.rack.G.guns[id], low = s.low, zo = hold === 'claw', run = s.run * go * (zo ? 0.45 : 1), pi = clamp(s.pitch, -1.2, 1.2); this.mat.uniforms.zom.value = zo ? 1 : 0; this.tw = (this.tw || Math.random() * 9) + dt;
    // which way the hips look: into the run, but never twisted further than a person can
    let to = v > 0.4 ? Math.atan2(-s.vx, s.vz) : 0, back = 1; if (Math.abs(to) > 1.9) { to = to > 0 ? to - Math.PI : to + Math.PI; back = -1; } to = clamp(to, -1, 1); const base = hold === 'long' || hold === 'top' ? -0.3 * (1 - run) : 0; s.hy += (to * 0.75 * go + base * (1 - go * 0.6) - s.hy) * k(9);
    const cyc = 1.25 + 0.42 * v, duty = clamp(0.66 - v * 0.062, 0.32, 0.66); this.ph = (this.ph + (v * dt) / cyc) % 1; const ph = this.ph, bob = Math.cos(ph * 4 * Math.PI) * (0.012 + 0.02 * clamp(v / 6, 0, 1)) * go, I = (n) => this.i(n);
    const hips = I('hips'); P[hips].copy(S.rest[hips]); P[hips].y += -0.035 - 0.40 * low - bob - 0.03 * go * clamp(v / 5, 0, 1) + s.air * 0.02; P[hips].z += -0.05 * low + 0.02 * run; P[hips].x += Math.sin(ph * 2 * Math.PI) * 0.014 * go; ypr(R[hips], s.hy + Math.sin(ph * 2 * Math.PI) * 0.07 * go, 0.05 + 0.10 * low + 0.16 * run);
    const twist = (hold === 'long' ? -0.62 : hold === 'top' ? -0.35 : hold === 'short' ? -0.08 : -0.2) * (1 - run * 0.75), lean = 0.07 + 0.10 * low + 0.20 * run + 0.05 * s.aim - pi * 0.42 + (p.kick || 0) * -0.05 + (zo ? 0.24 : 0), ch = I('chest'), sp = I('spine'); ypr(R[ch], twist - Math.sin(ph * 2 * Math.PI) * 0.09 * go, lean); R[sp].copy(R[hips]).slerp(R[ch], 0.55); this.hang('spine', 'hips'); this.hang('chest', 'spine'); this.hang('neck', 'chest');
    const hd = I('head'), nk = I('neck'), cheek = hold === 'long' ? 0.24 * (1 - run) * (0.5 + 0.5 * s.aim) : 0; ypr(R[hd], zo ? Math.sin(this.tw * 1.3) * 0.12 : 0, -pi * 0.85 + 0.04 + 0.1 * cheek + (zo ? -0.10 + Math.sin(this.tw * 2.1) * 0.05 : 0), zo ? 0.30 + Math.sin(this.tw * 0.9) * 0.16 : cheek); R[nk].copy(R[ch]).slerp(R[hd], 0.5); this.hang('head', 'neck');
    for (const q of 'LR') { R[I('clav' + q)].copy(R[ch]); this.hang('clav' + q, 'chest'); this.hang('arm' + q, 'clav' + q); }
    // ---- the gun
    const Rg = this.gunQ, pg = this.gunP, sh = P[I('armR')], sway = Math.sin(ph * 4 * Math.PI) * 0.012 * go, kick = p.kick || 0, tq = Q(), ld = p.load > 0 && p.load < 1 ? p.load : 0, tip = ld ? Math.min(1, ld * 6, (1 - ld) * 6) : 0, stab = p.stab > 0 && p.stab < 1 ? Math.sin(Math.min(1, p.stab * 1.25) * Math.PI) : 0;
    ypr(Rg, 0, -pi + kick * -0.10); Rg.multiply(ypr(tq, Math.PI, 0));
    const f = V(0, Math.sin(pi), Math.cos(pi)), up = V(0, Math.cos(pi), -Math.sin(pi));
    if (hold === 'long') { const st = SHOULDER[id] ?? 0.3, up2 = 0.01 + 0.055 * s.aim; pg.copy(sh).add(t1.set(0.062, -0.03 + up2, 0)).addScaledVector(f, 0.075 + st - kick * 0.045).addScaledVector(up, 0.0); }
    else if (hold === 'top') pg.copy(sh).add(t1.set(0.02, 0.10, 0)).addScaledVector(f, 0.16 - kick * 0.06);
    else if (hold === 'short') pg.copy(P[I('neck')]).add(t1.set(-0.035, -0.10 + 0.09 * s.aim, 0)).addScaledVector(f, 0.47 - kick * 0.05).addScaledVector(up, -0.02);
    else if (hold === 'mine') { pg.copy(P[ch]).add(t1.set(0, -0.02, 0.36)); }
    else if (zo) this.reachOut = stab;
    else pg.copy(P[I('neck')]).add(t1.set(-0.13, -0.33, 0)).addScaledVector(f, 0.30 + 0.34 * stab).addScaledVector(up, 0.16 * stab);
    if (hold === 'knife') { Rg.multiply(ypr(tq, 0.35 - 0.5 * stab, -0.9 - 0.55 * stab)); } else if (stab) { pg.addScaledVector(f, 0.22 * stab); }
    if (run > 0.02 && hold !== 'mine' && hold !== 'knife' && !zo) { const w = ease(run), q2 = Q(), p2 = V().copy(P[ch]); ypr(q2, hold === 'short' ? 0.5 : 0.95, hold === 'short' ? 0.5 : -0.45, hold === 'short' ? 0 : -0.25).multiply(ypr(tq, Math.PI, 0)); p2.add(t1.set(-0.10 + Math.sin(ph * 2 * Math.PI) * 0.05, hold === 'short' ? 0.02 : 0.04, 0.29).applyQuaternion(R[ch])); if (hold === 'top') { p2.copy(pg); q2.copy(Rg); } Rg.slerp(q2, w); pg.lerp(p2, w); }
    if (tip) { Rg.multiply(ypr(tq, 0.35 * tip, 0.42 * tip, 0.45 * tip)); pg.y -= 0.03 * tip; } pg.y += sway; pg.x += Math.sin(ph * 2 * Math.PI) * 0.010 * go;
    this.hands(p, id, hold, g, V(-0.55, -1, -0.35), V(0.5, -1, 0.15), V(0.17, -0.02, 0.13).applyQuaternion(R[hips]).add(P[hips]), V(0.17, -0.18, 0.30).add(P[I('neck')]));
    const pt = this.rack.part(1); if (pt) { if (id === 'shotgun') pt.position.z = 0.085 * Math.sin((p.pump || 0) * Math.PI); if (id === 'rocket') pt.visible = !p.empty; } const cl = hold === 'mine' && p.empty; this.rack.root.visible = !cl && hold !== 'carry';
    this.legs(p, v, go, duty, cyc, back, to, low); this.turn(p, p.yaw);
  }
  // both hands on the gun, or on their way to a new magazine. belt: where magazines are kept, free: where an empty hand waits
  hands(p, id, hold, g, eR, eL, belt, free) {
    const Rg = this.gunQ, pg = this.gunP, ld = p.load > 0 && p.load < 1 ? p.load : 0, W = (x, y, z) => V(x, y, z).applyQuaternion(Rg), at = (x, y, z) => W(x, y, z).add(pg);
    if (hold === 'carry') { const n = this.P[this.i('neck')]; this.hand('R', V(-0.24, -0.26, 0.40).add(n), V(0.35, -0.9, 0.1), V(0.1, -0.1, 1), V(-0.9, -0.6, -0.2)); this.hand('L', V(0.24, -0.26, 0.40).add(n), V(-0.35, -0.9, 0.1), V(-0.1, -0.1, 1), V(0.9, -0.6, -0.2)); }
    else if (hold === 'claw') { // arms out in front, one swings across
      const n = this.P[this.i('neck')], w = this.tw || 0, s = this.reachOut || 0, a = Math.sin(w * 2.2) * 0.03, b = Math.sin(w * 1.7 + 2) * 0.03; this.hand('R', V(-0.16 + 0.28 * s, 0.00 + a - 0.20 * s, 0.50 + 0.10 * s).add(n), V(-1, 0.1 - 0.5 * s, 0.15), V(-0.05, -0.8, 0.55), V(-0.55, -1, -0.1)); this.hand('L', V(0.21 - 0.05 * s, -0.12 + b, 0.47 - 0.12 * s).add(n), V(1, 0.1, 0.15), V(0.05, -0.8, 0.55), V(0.55, -1, -0.1)); }
    else if (hold === 'mine') { this.hand('R', at(-0.105, 0.07, 0.01), W(0, -1, 0), W(1, 0, -0.2), eR); this.hand('L', at(0.105, 0.07, 0.01), W(0, -1, 0), W(-1, 0, -0.2), eL); }
    else if (hold === 'knife') { this.hand('R', at(0, -0.012, 0), W(0, -1, 0), W(-1, 0, -0.35), eR); this.hand('L', free, V(-0.2, -0.75, -0.3), V(-0.9, 0.1, 0.2), eL); }
    else {
      this.hand('R', at(0.004, -0.034, 0.010), W(0, -1, 0.28), W(-1, 0, -0.12), eR); let c, a, n; const F = g.fore;
      if (!F) { c = at(-0.030, -0.052, -0.012); a = W(0.1, -1, 0.1); n = W(0.95, 0, 0.25); } else if (g.foregrip) { c = at(0, F[1] - 0.045, -F[0]); a = W(0, -1, 0.12); n = W(1, 0, 0.1); } else { c = at(-0.004, F[1] - 0.006, -F[0]); a = W(0.12, 0, 1); n = W(0.45, 1, 0); }
      const pump = p.pump || 0; if (pump && F) c.add(W(0, 0, 0.085 * Math.sin(pump * Math.PI)));
      if (ld) { const m = g.mag || [0.02, -0.06], mg = at(0, m[1] - 0.05, -m[0]), w1 = ease(clamp(ld / 0.16, 0, 1)), w2 = ease(clamp((ld - 0.26) / 0.18, 0, 1)), w3 = ease(clamp((ld - 0.5) / 0.18, 0, 1)), w4 = ease(clamp((ld - 0.84) / 0.16, 0, 1)); c.lerp(mg, w1).lerp(belt, w2 * (1 - w3)).lerp(mg, w3 * 0).lerp(F ? at(-0.004, F[1] - 0.006, -F[0]) : at(-0.030, -0.052, -0.012), w4); const na = W(0, 0.2, 1), nn = W(0.7, 0.7, 0), wx = w1 * (1 - w4); a.lerp(na, wx); n.lerp(nn, wx); }
      this.hand('L', c, a, n, eL);
    }
  }
  legs(p, v, go, duty, cyc, back, to, low) {
    const s = this.s, S = this.S, R = this.R, P = this.P, dx = v > 0.05 ? -s.vx / v : 0, dz = v > 0.05 ? s.vz / v : 1, reach = Math.min(cyc * duty, 1.02) * 0.5, air = s.air;
    for (const q of 'LR') {
      const x = q === 'L' ? 1 : -1, th = this.i('thigh' + q), sh = this.i('shin' + q), ft = this.i('foot' + q), te = this.i('toe' + q); this.hang('thigh' + q, 'hips'); const f = (this.ph + (q === 'L' ? 0 : 0.5)) % 1; let u, h = 0, tilt = 0;
      if (f < duty) { const t = f / duty; u = 1 - 2 * t; tilt = t < 0.15 ? -0.28 * (1 - t / 0.15) : t > 0.6 ? 0.75 * ((t - 0.6) / 0.4) ** 1.5 : 0; if (t > 0.6) h = 0.07 * ((t - 0.6) / 0.4) ** 1.5; } else { const t = (f - duty) / (1 - duty), run = clamp((v - 2) / 4, 0, 1); u = -1 + 2 * ease(t); h = Math.sin(Math.PI * Math.pow(t, 0.75)) * mix(0.09, 0.30, run) + 0.07 * (1 - t) ** 3; tilt = mix(0.75, -0.28, ease(clamp(t * 1.15, 0, 1))) + Math.sin(t * Math.PI) * 0.35 * run; }
      if (back < 0) tilt = -tilt * 0.4; const st = 0.10 + 0.05 * (1 - go) + 0.05 * low, fr = (q === 'L' ? 0.13 : -0.13) * (1 - go) * (1 + 0.6 * low), tgt = P[ft]; tgt.set(P[this.i('hips')].x * 0.3 + x * st + dx * u * reach * go, S.rest[ft].y + h * go, fr + dz * u * reach * go);
      if (air > 0.01) { tgt.x = mix(tgt.x, x * 0.13, air); tgt.y = mix(tgt.y, S.rest[ft].y + (q === 'L' ? 0.30 : 0.14), air); tgt.z = mix(tgt.z, q === 'L' ? 0.16 : -0.24, air); tilt = mix(tilt, q === 'L' ? 0.25 : 0.7, air); }
      const hy = s.hy + x * (0.10 + 0.22 * low) * (1 - go * 0.6), pole = V(Math.sin(hy), 0.05, Math.cos(hy)), mid = bend(P[th], tgt, this.L.th, this.L.sh, pole, P[sh]), r0 = V(0, 0, 1); aim(R[th], V().subVectors(S.rest[sh], S.rest[th]), r0, V().subVectors(mid, P[th]), pole); aim(R[sh], V().subVectors(S.rest[ft], S.rest[sh]), r0, V().subVectors(tgt, mid), pole);
      ypr(R[ft], hy, tilt); this.hang('toe' + q, 'foot' + q); ypr(R[te], hy, tilt > 0 && f < duty ? tilt * 0.35 : tilt);
    }
  }
  turn(p, yaw) { this.write(); this.root.matrix.makeRotationY(yaw + Math.PI); this.root.matrix.setPosition(p.x, p.y, p.z); this.root.matrixWorldNeedsUpdate = true; this.rack.root.matrix.compose(this.gunP, this.gunQ, t1.set(1, 1, 1)); this.rack.root.matrixWorldNeedsUpdate = true; }
  light(L) { for (let i = 0; i < 6; i++) this.amb[i].set(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]); }
  dispose() { this.mat.dispose(); this.dark?.dispose(); this.rack.dispose(); }
}
