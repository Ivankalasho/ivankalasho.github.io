// Draws the harbor: the baked map with its surfaces, painted signs, sky, sea and the sun's shadow of everything that stands still
import * as T from '../../vendor/three.bundle.min.js';
import { U, SUN, surf, GLSL } from './light.js';

const img = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = u; });
export async function unzip(buf) { if (typeof DecompressionStream === 'function') return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); throw new Error('old phone'); }
const flat = async (u, o = {}) => { const t = new T.Texture(await img(u)); Object.assign(t, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, needsUpdate: true, ...o }); return t; };
// One tall picture with a square for every surface, turned into a stack the graphics chip can repeat without seams
async function stack(u, srgb, aniso) {
  const i = await img(u), n = i.height / 512, c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(512 * 512 * 4 * n);
  for (let k = 0; k < n; k++) { g.drawImage(i, 0, -512 * k); d.set(g.getImageData(0, 0, 512, 512).data, k * 512 * 512 * 4); if (k % 4 === 3) await new Promise((r) => setTimeout(r)); } c.width = c.height = 0;
  const t = new T.DataArrayTexture(d, 512, 512, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t;
}
const VS = /* glsl */ `attribute vec2 lg; attribute vec4 tint; attribute vec2 lm; varying vec3 wp, nn, tn; varying vec2 tu, lu; flat varying float la; varying float gl; uniform float unit;
void main() { wp = position * 32767. * unit; nn = normal; tn = tint.rgb * tint.rgb; tu = uv; lu = lm; la = floor(lg.x * 255. + .5); gl = lg.y * 12.75; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`;
const FS = /* glsl */ `uniform highp sampler2DArray tC, tN; uniform sampler2D tL; varying vec3 wp, nn, tn; varying vec2 tu, lu; flat varying float la; varying float gl;
float h1(vec3 p) { p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h1(i), h1(i + vec3(1, 0, 0)), f.x), mix(h1(i + vec3(0, 1, 0)), h1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h1(i + vec3(0, 0, 1)), h1(i + vec3(1, 0, 1)), f.x), mix(h1(i + vec3(0, 1, 1)), h1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  vec3 n = normalize(nn), v = normalize(eyeP - wp), a = dFdx(wp), b = dFdy(wp); vec2 ua = dFdx(tu), ub = dFdy(tu); vec4 c = texture(tC, vec3(tu, la)); vec3 nr = texture(tN, vec3(tu, la)).rgb; vec2 m = nr.xy * 2. - 1.;
  vec3 p1 = cross(b, n), p2 = cross(n, a), t = p1 * ua.x + p2 * ub.x, q = p1 * ua.y + p2 * ub.y; float s = inversesqrt(max(max(dot(t, t), dot(q, q)), 1e-20)); vec3 g = normalize(t * s * m.x - q * s * m.y + n * sqrt(max(.05, 1. - dot(m, m)))); if (dot(g, v) < 0.) g = normalize(g - v * dot(g, v) * 1.02);
  vec3 L = texture2D(tL, lu).rgb; L = lift(L * L * 4.); float lum = dot(L, vec3(.3, .6, .1)), me = la == 6. ? .35 : 0.; float gr = vn(wp * .55) * .6 + vn(wp * 1.9 + 7.) * .4; vec3 al = c.rgb * tn * mix(vec3(.74, .71, .67), vec3(1.10, 1.09, 1.08), gr); nr.b += (.5 - gr) * .16; if (la > 3.5 && la < 5.5) { float f = vn(wp * 8.), e = vn(wp * 31.), k = gr * .66 + f * .2 + e * .14, r = smoothstep(.625, .66, k), d = smoothstep(.55, .68, gr) * smoothstep(.4, .85, vn(vec3(wp.x * 11., wp.y * .8, wp.z * 11.))) * .5; e = e * .6 + vn(wp * 90.) * .4; al = mix(al, vec3(.13, .066, .034), d * (1. - r) * (.6 + .5 * e)); al = mix(al, mix(vec3(.028, .017, .012), vec3(.155, .072, .033), smoothstep(.2, .8, f * .45 + e * .55)), r); nr.b = mix(nr.b, .92, max(r, d)); g = normalize(g + (e - .5) * r * vec3(.5, .35, -.4)); } float sun = dot(n, sunD) > 0. ? sunAt(wp, n) : 0.; L *= 1. + .55 * (g.y - n.y) + .0;
  vec3 o = shade(al, g, v, clamp(nr.b, .12, 1.), me, L, sun, clamp(lum * 2.4, 0., 1.), wp) + tn * gl * .55; gl_FragColor = vec4(film(haze(o, wp)), 1.);
}`;
const DVS = /* glsl */ `attribute vec2 lm; varying vec3 wp, nn; varying vec2 tu, lu; void main() { wp = position + normal * .004; nn = normal; tu = uv; lu = lm; vec4 p = viewMatrix * vec4(wp, 1.); gl_Position = projectionMatrix * p; gl_Position.z -= .00012 * gl_Position.w; }`;
const DFS = /* glsl */ `uniform sampler2D tD, tL; varying vec3 wp, nn; varying vec2 tu, lu; void main() { vec4 c = texture2D(tD, tu); if (c.a < .02) discard; vec3 n = normalize(nn), L = texture2D(tL, lu).rgb; L = lift(L * L * 4.); float sun = dot(n, sunD) > 0. ? sunAt(wp, n) : 0.; gl_FragColor = vec4(film(haze(shade(c.rgb * c.rgb * .8, n, normalize(eyeP - wp), .7, 0., L, sun, .5, wp), wp)), c.a); }`;
const SEA = /* glsl */ `uniform highp sampler2DArray tN; varying vec3 wp; 
vec2 wv(vec2 p, float s) { return texture(tN, vec3(p, 3.)).xy * 2. - 1.; }
void main() { vec3 d = wp - eyeP; float l = length(d); d /= l; float t = time; vec2 s = vec2(0.); float f = 1. / (1. + l * .02);
  for (int i = 0; i < 5; i++) { float k = float(i), a = 2.2 + k * 1.7, w = .55 * pow(1.75, k); vec2 q = vec2(cos(a), sin(a)); s += q * cos(dot(wp.xz, q) * w + t * (1.1 + k * .55) + k * 2. + sin(dot(wp.xz, q.yx) * w * .43 + t * .4) * 1.4) * (.085 / (1. + k * .35)); }
  s += (wv(wp.xz * .11 + t * vec2(.012, .02), 0.) + wv(wp.zx * .17 - t * vec2(.021, .011), 0.)) * .22; vec3 n = normalize(vec3(-s.x * f, 1., -s.y * f)), v = -d; float F = .02 + .98 * pow(1. - max(dot(n, v), 0.), 5.); vec3 r = reflect(d, n); r.y = abs(r.y) + .01; r = normalize(r);
  vec3 c = mix(vec3(.012, .045, .055), vec3(.03, .10, .10), max(n.x * .5 + .5, 0.) * .6) + skyAt(r, 1.) * F; c += sunC * sunAt(wp, vec3(0., 1., 0.)) * pow(max(dot(r, sunD), 0.), 220.) * 7.; gl_FragColor = vec4(film(haze(c, wp)), 1.); }`;
const DEPTH = new T.ShaderMaterial({ uniforms: { unit: { value: 1 / 400 } }, vertexShader: 'uniform float unit; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position * 32767. * unit, 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', side: T.DoubleSide, colorWrite: false });
export const shadowTarget = (s) => { const r = new T.WebGLRenderTarget(s, s, { depthBuffer: true, generateMipmaps: false }), d = new T.DepthTexture(s, s, T.UnsignedShortType); d.format = T.DepthFormat; d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; r.depthTexture = d; return r; };
// A camera that looks along the sunlight at a round area
export function sunCam(c, r, far = 90) { const k = new T.OrthographicCamera(-r[0], r[0], r[1], -r[1], 0, far * 2); k.position.copy(SUN).multiplyScalar(far).add(c); k.lookAt(c); k.updateMatrixWorld(); return k; }

export async function loadWorld(gl, base, tick = () => {}) {
  let done = 0; const step = (p) => p.then((v) => (tick(++done / 7), v)), an = Math.min(4, gl.capabilities.getMaxAnisotropy());
  const [buf, light, sky, tC, tN, tD] = await Promise.all([step(fetch(base + 'map.bin').then((r) => { if (!r.ok) throw new Error('map'); return r.arrayBuffer(); }).then(unzip)), step(flat(base + 'light.webp', { flipY: false })), step(flat(base + 'sky.webp', { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping })), step(stack(base + 'world.webp', true, an)), step(stack(base + 'world_n.webp', false, 1)), step(flat(base + 'decal.webp', { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: an }))]);
  U.sky.value = sky; const root = new T.Group(), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), v0 = 4 + n, i0 = v0 + H.verts * 24;
  const mat = (unit) => surf(VS, FS, { tC: { value: tC }, tN: { value: tN }, tL: { value: light }, unit: { value: unit } }), near = mat(1 / 400), far = mat(1 / 100), stat = new T.Group();
  for (const c of H.chunks) {
    const g = new T.BufferGeometry(), o = v0 + c.v * 24, s = new T.InterleavedBuffer(new Int16Array(buf, o, c.n * 12), 12), b8 = new T.InterleavedBuffer(new Uint8Array(buf, o, c.n * 24), 24), i8 = new T.InterleavedBuffer(new Int8Array(buf, o, c.n * 24), 24), u16 = new T.InterleavedBuffer(new Uint16Array(buf, o, c.n * 12), 12);
    g.setAttribute('position', new T.InterleavedBufferAttribute(s, 3, 0, true)); g.setAttribute('lg', new T.InterleavedBufferAttribute(b8, 2, 6, true)); g.setAttribute('normal', new T.InterleavedBufferAttribute(i8, 3, 8, true)); g.setAttribute('tint', new T.InterleavedBufferAttribute(b8, 4, 12, true));
    const h = new T.InterleavedBuffer(half(new Uint16Array(buf, o, c.n * 12), c.n), 2); g.setAttribute('uv', new T.InterleavedBufferAttribute(h, 2, 0)); g.setAttribute('lm', new T.InterleavedBufferAttribute(u16, 2, 10, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(buf, i0 + c.i * 2, c.c), 1));
    const lo = new T.Vector3(...c.lo), hi = new T.Vector3(...c.hi); g.boundingSphere = new T.Sphere(lo.clone().add(hi).multiplyScalar(0.5), lo.distanceTo(hi) / 2); const m = new T.Mesh(g, c.s === 1 / 400 ? near : far); m.matrixAutoUpdate = false; (c.s === 1 / 400 ? stat : root).add(m);
  }
  root.add(stat);
  // painted signs
  const q0 = i0 + (H.index + (H.index & 1)) * 2, nd = H.dec.length, F = new Float32Array(buf.slice(q0, q0 + nd * 60)), P = [], N = [], UV = [], LM = [], I = [];
  H.dec.forEach((k, i) => { const f = F.subarray(i * 15, i * 15 + 15), a = new T.Vector3(f[3], f[4], f[5]).cross(new T.Vector3(f[6], f[7], f[8])).normalize(), x = (k % 2) / 2, y = Math.floor(k / 2) / 8, w = k === 10 || k === 11 ? 0.25 : 0.5; for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(f[0] + f[3] * s + f[6] * t, f[1] + f[4] * s + f[7] * t, f[2] + f[5] * s + f[8] * t); N.push(a.x, a.y, a.z); UV.push(x + w * s, 1 - (y + (1 - t) / 8)); LM.push(f[9] + f[11] * s + f[13] * t, f[10] + f[12] * s + f[14] * t); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); dg.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); dg.setAttribute('uv', new T.BufferAttribute(new Float32Array(UV), 2)); dg.setAttribute('lm', new T.BufferAttribute(new Float32Array(LM), 2)); dg.setIndex(I);
  const dm = new T.Mesh(dg, surf(DVS, DFS, { tD: { value: tD }, tL: { value: light } }, { transparent: true, depthWrite: false })); dm.frustumCulled = false; dm.renderOrder = 2; root.add(dm);
  // sky and sea
  const sk = new T.Mesh(new T.SphereGeometry(1, 48, 24), new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }', fragmentShader: GLSL + 'varying vec3 d; void main() { vec3 q = normalize(d); vec3 c = skyAt(q, 0.); float m = max(dot(q, sunD), 0.); c += sunC * (smoothstep(.99985, .99995, m) * 9. + pow(m, 900.) * .9 + pow(m, 60.) * .12); gl_FragColor = vec4(film(c), 1.); }' })); sk.frustumCulled = false; sk.renderOrder = 1; root.add(sk);
  const sg = new T.PlaneGeometry(700, 420, 1, 1); sg.rotateX(-Math.PI / 2); sg.translate(0, -1.62, -230); const sea = new T.Mesh(sg, surf('varying vec3 wp; void main() { wp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', SEA, { tN: { value: tN } })); root.add(sea);
  // the still shadow is drawn once
  const rt = shadowTarget(3072), sc = new T.Scene(), c0 = new T.Vector3(0, 0, -5), cam = sunCam(c0, [37, 31]); sc.add(stat); sc.overrideMaterial = DEPTH; gl.setRenderTarget(rt); gl.clear(); gl.render(sc, cam); gl.setRenderTarget(null); root.add(stat); U.shS.value = rt.depthTexture; U.shSM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  // light in the air, for people and guns
  const p0 = q0 + nd * 60, pr = H.probe, A = new Uint8Array(buf, p0, pr.nx * pr.nz * pr.ys.length * 18), Y = pr.ys;
  const airAt = (x, y, z, out) => {
    const fx = Math.min(pr.nx - 1.001, Math.max(0, (x - pr.x0) / pr.step)), fz = Math.min(pr.nz - 1.001, Math.max(0, (z - pr.z0) / pr.step)); let k = 0; while (k < Y.length - 2 && y > Y[k + 1]) k++; const fy = Math.min(1, Math.max(0, (y - Y[k]) / (Y[k + 1] - Y[k]))), ix = fx | 0, iz = fz | 0; out.fill(0);
    for (let c = 0; c < 8; c++) { const w = (c & 1 ? fx - ix : 1 - fx + ix) * (c & 2 ? fz - iz : 1 - fz + iz) * (c & 4 ? fy : 1 - fy); if (w < 1e-4) continue; const o = ((k + (c >> 2)) * pr.nz * pr.nx + (iz + ((c >> 1) & 1)) * pr.nx + ix + (c & 1)) * 18; for (let j = 0; j < 18; j++) { const a = A[o + j] / 255; out[j] += a * a * 4 * w; } } return out;
  };
  tick(1); return { root, airAt, near, tex: { tC: { value: tC }, tN: { value: tN } }, dispose() { root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); for (const t of [light, sky, tC, tN, tD]) t.dispose(); rt.depthTexture.dispose(); rt.dispose(); } };
}
// texture spots are stored as small numbers; widen them for every phone
const half = (u, n) => { const o = new Float32Array(n * 2), f = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return e === 0 ? s * m * 5.9604644775390625e-8 : s * (1 + m / 1024) * 2 ** (e - 15); }; for (let i = 0; i < n; i++) { o[i * 2] = f(u[i * 12 + 8]); o[i * 2 + 1] = f(u[i * 12 + 9]); } return o; };
