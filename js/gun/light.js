// The light everything in the Gun Game shares: one low sun with real shadows, the sky as a mirror, haze, flashes and film colors
import * as T from '../../vendor/three.bundle.min.js';
export const SUN = new T.Vector3(-0.62, 0.5, -0.6).normalize();
export const U = {
  sunD: { value: SUN }, sunC: { value: new T.Color(2.45, 1.72, 1.06) }, sky: { value: null }, eyeP: { value: new T.Vector3() }, time: { value: 0 }, expo: { value: 1.15 },
  shS: { value: null }, shSM: { value: new T.Matrix4() }, shD: { value: null }, shDM: { value: new T.Matrix4() }, shOn: { value: 0 }, flP: { value: [new T.Vector4(), new T.Vector4()] }, flC: { value: [new T.Vector3(), new T.Vector3()] },
};
export const GLSL = /* glsl */ `
uniform vec3 sunD, sunC, eyeP, flC[2]; uniform vec4 flP[2]; uniform sampler2D sky; uniform float time, expo, shOn; uniform highp sampler2DShadow shS, shD; uniform mat4 shSM, shDM;
vec3 skyAt(vec3 d, float lod) { float e = degrees(asin(clamp(d.y, -1., 1.))); vec3 c = textureLod(sky, vec2(atan(d.x, -d.z) / 6.2831853 + .5, 1. - (90. - max(e, -7.)) / 98.), lod).rgb; return c * c * 4.; }
float sunAt(vec3 p, vec3 n) {
  vec4 q = shSM * vec4(p + n * .035, 1.); vec3 s = q.xyz * .5 + .5; float o = 0.; const float e = 1. / 3072.;
  if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1.) { s.z -= .0006; o = texture(shS, s + vec3(-.7 * e, -.3 * e, 0.)) + texture(shS, s + vec3(.3 * e, -.7 * e, 0.)) + texture(shS, s + vec3(.7 * e, .3 * e, 0.)) + texture(shS, s + vec3(-.3 * e, .7 * e, 0.)); o *= .25; } else o = 1.;
  if (shOn > .5 && o > 0.) { q = shDM * vec4(p + n * .02, 1.); s = q.xyz * .5 + .5; if (s.x > .01 && s.x < .99 && s.y > .01 && s.y < .99 && s.z < 1.) { s.z -= .0012; const float f = 1. / 1024.; o *= (texture(shD, s + vec3(-f, -f * .4, 0.)) + texture(shD, s + vec3(f, f * .4, 0.)) + texture(shD, s + vec3(-f * .4, f, 0.)) + texture(shD, s + vec3(f * .4, -f, 0.))) * .25; } }
  return o;
}
// eyes get used to dim rooms: raise the dark end
vec3 lift(vec3 L) { float l = dot(L, vec3(.3, .6, .1)) + .004; return L * (pow(l, .72) * .80 / l); }
float ggx(float nh, float r) { float a = r * r, a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d + 1e-5); }
// albedo, normal, to the eye, rough, metal, light from all around, how much of the sun arrives, how open the spot is
vec3 shade(vec3 al, vec3 n, vec3 v, float ro, float me, vec3 amb, float sun, float open, vec3 p) {
  vec3 f0 = mix(vec3(.04), al, me), df = al * (1. - me), h = normalize(sunD + v); float nv = max(dot(n, v), .02), nl = max(dot(n, sunD), 0.), nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.), k = (ro + 1.) * (ro + 1.) / 8.;
  vec3 F = f0 + (1. - f0) * pow(1. - vh, 5.); vec3 c = sunC * sun * nl * (df + F * min(ggx(nh, ro) / (4. * (nv * (1. - k) + k) * (nl * (1. - k) + k)), 14.) * 1.0);
  vec3 r = reflect(-v, n), Fr = f0 + (max(vec3(1. - ro), f0) - f0) * pow(1. - nv, 5.); vec3 env = skyAt(vec3(r.x, abs(r.y) * .96 + .04, r.z), 1.5 + ro * 6.) * (r.y < 0. ? .45 : 1.);
  c += df * amb + env * Fr * open * (1. - ro * .45);
  for (int i = 0; i < 2; i++) { vec3 l = flP[i].xyz - p; float d2 = dot(l, l), r2 = flP[i].w; if (r2 > 0. && d2 < r2 * r2) { l /= sqrt(d2 + 1e-4); float w = 1. - d2 / (r2 * r2); c += flC[i] * w * w / (d2 + .35) * (max(dot(n, l), 0.) * .85 + .15) * (df + f0 * ggx(max(dot(n, normalize(l + v)), 0.), max(ro, .25)) * .25); } }
  return c;
}
vec3 film(vec3 x) { x *= expo; x = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); x = mix(vec3(dot(x, vec3(.2126, .7152, .0722))), x, .90); return mix(x * 12.92, 1.055 * pow(max(x, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, x)); }
vec3 haze(vec3 c, vec3 p) { vec3 d = p - eyeP; float l = length(d); d /= l; float f = 1. - exp(-l * .0042 * mix(1., .45, clamp(d.y * 3., 0., 1.))); return mix(c, skyAt(vec3(d.x, max(d.y, .03), d.z), 6.) * .62, f); }
`;
// A see-through or solid surface with the shared light
export const surf = (vertexShader, fragmentShader, uniforms = {}, o = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader, fragmentShader: GLSL + fragmentShader, ...o });
