// All artwork is drawn in code, so it stays razor sharp on any phone and downloads instantly.
import { T, TILE, CHARS, ENEMY, ES, ITEM, rng } from './const.js';

export const INK = '#2a1208';
const TAU = Math.PI * 2;
export const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- helpers
export function ell(c, x, y, rx, ry, fill, stroke, lw = 1, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
export function rr(c, x, y, w, h, r, fill, stroke, lw = 1) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
export function line(c, pts, stroke, lw = 1, cap = 'round') { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = stroke; c.lineWidth = lw; c.lineCap = cap; c.lineJoin = 'round'; c.stroke(); }
export function poly(c, pts, fill, stroke, lw = 1) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } }
export function lg(c, x0, y0, x1, y1, ...stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s))); return g; }
export function rg(c, x, y, r, ...stops) { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s))); return g; }
export function glow(c, x, y, r, col, a = 1) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= a; c.fillStyle = rg(c, x, y, r, col, 'rgba(0,0,0,0)'); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }

export function leaf(c, x, y, len, wid, rot, fill, vein) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.25, -wid, len * 0.75, -wid * 0.9, len, 0); c.bezierCurveTo(len * 0.75, wid * 0.9, len * 0.25, wid, 0, 0);
  c.fillStyle = fill; c.fill();
  if (vein) { c.strokeStyle = vein; c.lineWidth = Math.max(0.4, wid * 0.1); c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.95, 0); for (let i = 1; i < 5; i++) { const u = i / 5; c.moveTo(len * u, 0); c.lineTo(len * (u + 0.14), -wid * 0.6 * Math.sin(u * 3)); c.moveTo(len * u, 0); c.lineTo(len * (u + 0.14), wid * 0.6 * Math.sin(u * 3)); } c.stroke(); }
  c.restore();
}

// Off-screen sprite cache
export class Cache {
  constructor(scale) { this.s = scale; this.m = new Map(); }
  get(key, w, h, draw, k = 1) {
    let e = this.m.get(key);
    if (!e) {
      const cv = document.createElement('canvas'), s = this.s * k; cv.width = Math.ceil(w * s); cv.height = Math.ceil(h * s);
      const c = cv.getContext('2d'); c.scale(s, s); draw(c, w, h); e = { cv, w, h }; this.m.set(key, e);
    }
    return e;
  }
  put(ctx, e, x, y) { ctx.drawImage(e.cv, x, y, e.w, e.h); }
}

// ---------------------------------------------------------------- bubbles and smoke
export function drawBubble(c, x, y, t, wob, col) {
  const s = 1 + (wob > 0 ? Math.sin(t * 1.1) * 0.14 : Math.sin(t * 0.09) * 0.03), r = 14.5;
  c.save(); c.translate(x, y); c.scale(s, 2 - s);
  c.fillStyle = rg(c, 0, 0, r, [0, 'rgba(255,255,255,.05)'], [0.72, 'rgba(210,240,255,.16)'], [0.93, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,.15)']); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.strokeStyle = col; c.globalAlpha = 0.9; c.lineWidth = 1.3; c.stroke(); c.globalAlpha = 1;
  c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r - 3, 3.6, 4.5); c.stroke(); c.beginPath(); c.arc(0, 0, r - 3, 4.8, 4.95); c.stroke();
  c.strokeStyle = 'rgba(255,190,240,.7)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r - 2.4, 0.4, 1.5); c.stroke();
  c.restore();
}

export function drawRing(c, x, y, r, a = 1, tilt = 0.42, col = '255,252,245') {
  c.save(); c.globalAlpha *= a; c.translate(x, y);
  c.lineWidth = Math.max(1.8, r * 0.42); c.strokeStyle = `rgba(${col},.32)`; c.beginPath(); c.ellipse(0, 0, r * tilt + 1, r, 0, 0, TAU); c.stroke();
  c.lineWidth = Math.max(1.2, r * 0.26); c.strokeStyle = `rgba(${col},.95)`; c.beginPath(); c.ellipse(0, 0, r * tilt, r, 0, 0, TAU); c.stroke();
  c.lineWidth = 0.7; c.strokeStyle = 'rgba(120,110,140,.5)'; c.beginPath(); c.ellipse(0.4, 0, r * tilt + r * 0.13, r + r * 0.1, 0, -1.2, 1.4); c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- enemies
export function drawEnemy(c, A, e) {
  const t = A.time + e.id * 13;
  c.save(); c.translate(e.x, e.y);
  if (e.st === ES.DEAD) { c.translate(0, e.type === ENEMY.BOSS ? -19 : -7); c.scale(1, -1); c.translate(0, e.type === ENEMY.BOSS ? -19 : -7); }
  if (e.type === ENEMY.ASH) ash(c, A, t, e.dir, e.st === ES.SQUASH);
  else if (e.type === ENEMY.BEETLE) beetle(c, A, t, e.dir, e.st);
  else if (e.type === ENEMY.MOTH) moth(c, A, t, e.dir);
  else if (e.type === ENEMY.WORM) worm(c, t, e.dir);
  else if (e.type === ENEMY.BOSS) boss(c, A, t, e);
  c.restore();
}
function ash(c, A, t, dir, flat) {
  if (flat) { ell(c, 0, -2, 9, 2.6, '#77726e', INK, 1); ell(c, -3, -2.6, 1.6, 0.8, '#fff'); ell(c, 3, -2.6, 1.6, 0.8, '#fff'); return; }
  const w = Math.sin(t * 0.16), f = Math.sin(t * 0.16) * 2.2;
  ell(c, -3 + f * 0.6, -1.3, 3, 1.7, '#3a3230', INK, 0.8); ell(c, 3 - f * 0.6, -1.3, 3, 1.7, '#3a3230', INK, 0.8);
  c.save(); c.scale(dir * (1 + w * 0.03), 1 - w * 0.03);
  const s = A.get('ash', 22, 20, (g) => {
    g.translate(11, 18); g.beginPath(); g.moveTo(-7.6, -2); g.bezierCurveTo(-9.4, -7, -7, -9, -5.6, -11.4); g.bezierCurveTo(-4.6, -14.6, -1.6, -13.4, 0.2, -15.2); g.bezierCurveTo(2.4, -15, 3.6, -12.6, 5.4, -11.6); g.bezierCurveTo(8.6, -9, 9, -5, 7.6, -2); g.quadraticCurveTo(0, 0.4, -7.6, -2); g.closePath();
    g.strokeStyle = INK; g.lineWidth = 1.9; g.stroke(); g.fillStyle = lg(g, -6, -14, 5, 0, '#dcd7cf', '#9f9993', '#655e5a'); g.fill(); g.save(); g.clip();
    const r = rng(7); for (let i = 0; i < 26; i++) ell(g, r() * 18 - 9, -r() * 15, 0.4 + r() * 0.7, 0.4 + r() * 0.5, r() > 0.5 ? 'rgba(255,255,255,.4)' : 'rgba(50,40,36,.32)');
    line(g, [[-8, -4.4], [-5.2, -3], [-3.6, -4], [-1, -2.2]], '#ff7a2a', 0.9); line(g, [[4, -12], [5, -9.6], [7.4, -8.6]], '#ff7a2a', 0.9); g.restore();
  });
  A.put(c, s, -11, -18);
  for (const d of [-0.6, 4.2]) { ell(c, d, -7.8, 1.9, 2.4, '#fff', INK, 0.6); ell(c, d + 0.6, -7.2, 0.9, 1.3, '#1b0d06'); }
  line(c, [[-3, -11.4], [0.8, -9.9]], INK, 1.3); line(c, [[6.4, -11.2], [3.2, -9.9]], INK, 1.3);
  line(c, [[-0.6, -3.7], [0.8, -4.4], [2.2, -3.7], [3.6, -4.4]], INK, 0.8);
  c.restore();
}
function beetle(c, A, t, dir, st) {
  const shell = st === ES.SHELL || st === ES.SLIDE;
  c.save();
  if (st === ES.SLIDE) c.scale(Math.cos(t * 0.6) > 0 ? 1 : -1, 1); else c.scale(dir, 1);
  if (!shell) {
    for (const [x, p] of [[-4, 0], [0, 2], [4, 4]]) { const k = Math.sin(t * 0.32 + p) * 1.6; line(c, [[x, -4], [x + k, -0.6]], INK, 1.5); }
    ell(c, 7.4, -5.4, 3.4, 3.2, '#4a1a10', INK, 0.9); ell(c, 8.4, -6.4, 1.3, 1.6, '#fff', INK, 0.5); ell(c, 8.9, -6.1, 0.65, 0.95, '#1b0d06');
    line(c, [[8, -8.2], [10, -11.4], [12, -11.2]], INK, 0.8); line(c, [[6.6, -8.2], [7.8, -11.8], [9.6, -12.6]], INK, 0.8); line(c, [[6.8, -9.4], [9.6, -8.2]], INK, 1);
  }
  const s = A.get('shell', 22, 18, (g) => {
    g.translate(11, 15); g.beginPath(); g.moveTo(-8.4, -2.6); g.bezierCurveTo(-8.6, -11, -4, -13.2, 0, -13.2); g.bezierCurveTo(4.6, -13.2, 8.4, -10, 8.2, -2.6); g.closePath(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); g.fillStyle = lg(g, -4, -13, 4, -2, '#e8683a', '#b02f1c', '#6e160f'); g.fill();
    g.save(); g.clip(); line(g, [[-1, -14], [-2, -2]], '#4a0e08', 1); for (const [x, y, r] of [[-5, -7, 1.6], [2.8, -9, 1.9], [4.6, -4.4, 1.5], [-3.8, -11, 1]]) ell(g, x, y, r, r, '#4a0e08'); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-3.6, -10.4, 2.4, 1, -0.6, 0, TAU); g.fill(); g.restore();
    rr(g, -9, -3.6, 18, 3.4, 1.7, '#f4d9a0', INK, 0.9);
  });
  A.put(c, s, -11, -15);
  if (shell && st === ES.SHELL && t % 60 < 30) { ell(c, 2, -1.9, 0.8, 0.6, INK); ell(c, 5, -1.9, 0.8, 0.6, INK); }
  c.restore();
}
function moth(c, A, t, dir) {
  const f = Math.sin(t * 0.5), w = A.get('wing', 18, 18, (g) => { g.translate(1, 12); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(2, -12, 14, -13, 15.5, -7); g.bezierCurveTo(16.4, -2, 12, 0, 9.4, 0.6); g.bezierCurveTo(12, 3.6, 6, 6, 0, 1); g.closePath(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); g.fillStyle = lg(g, 0, 0, 15, -8, '#8b5a34', '#d9a86a', '#f6dfb2'); g.fill(); ell(g, 10, -6, 2.6, 2.3, '#fff0c8', '#7a3f16', 1); ell(g, 10, -6, 1.1, 1, '#c8323c'); line(g, [[2, -1], [6, -9]], 'rgba(80,40,10,.5)', 0.6); line(g, [[2, 0], [9, -1]], 'rgba(80,40,10,.5)', 0.6); });
  for (const d of [-1, 1]) { c.save(); c.translate(d * 1.6, -8); c.scale(d, 0.45 + 0.55 * (f + 1) / 2 + 0.15); c.rotate(f * 0.35 - 0.1); c.drawImage(w.cv, -1, -12, 18, 18); c.restore(); }
  ell(c, 0, -6.5, 3.1, 5.4, lg(c, -3, 0, 3, 0, '#6b4021', '#c08a52', '#6b4021'), INK, 0.9);
  for (const y of [-4.8, -3]) line(c, [[-2.6, y], [2.6, y]], 'rgba(60,24,4,.6)', 0.7);
  ell(c, dir, -10.6, 3.2, 2.9, '#c99a62', INK, 0.8); for (const d of [-1.2, 1.5]) { ell(c, d + dir, -10.8, 1.2, 1.5, '#fff', INK, 0.45); ell(c, d + dir * 1.4, -10.6, 0.6, 0.9, '#1b0d06'); }
  line(c, [[-0.6 + dir, -13], [-3.4 + dir, -16.4]], INK, 0.8); line(c, [[0.8 + dir, -13], [3.8 + dir, -16.4]], INK, 0.8);
}
function worm(c, t, dir) {
  c.save(); c.scale(dir, 1);
  for (let i = 4; i >= 0; i--) { const y = -3 - i * 4.4, x = Math.sin(t * 0.08 + i * 0.8) * 1.5; ell(c, x, y, 5.6, 3.7, lg(c, -5, 0, 5, 0, '#3f8f22', '#9ae04a', '#3a7d20'), INK, 0.9); line(c, [[x - 4, y + 1.6], [x - 1.6, y - 2]], '#f2ffd8', 0.9); ell(c, x + 3.6, y + 0.8, 0.6, 0.6, '#1d3a10'); }
  const hx = Math.sin(t * 0.08 + 4) * 1.5, hy = -23.4, bite = Math.max(0, Math.sin(t * 0.12)) * 2.2;
  ell(c, hx, hy, 6.4, 5.4, lg(c, 0, hy - 5, 0, hy + 5, '#b9f068', '#5fae2c'), INK, 1);
  poly(c, [[hx - 1, hy - 4.6], [hx - 4.4, hy - 10.4], [hx + 2, hy - 5.2]], '#e23b3b', INK, 0.8);
  poly(c, [[hx + 4, hy + 0.6 - bite], [hx + 9, hy - bite], [hx + 5, hy + 2.4]], '#fff3dc', INK, 0.7); poly(c, [[hx + 4, hy + 3 + bite * 0.6], [hx + 9, hy + 3.6 + bite], [hx + 4, hy + 5]], '#fff3dc', INK, 0.7);
  ell(c, hx + 1.2, hy - 1.6, 1.8, 2.2, '#fff', INK, 0.6); ell(c, hx + 1.9, hy - 1.3, 0.85, 1.2, '#1b0d06'); line(c, [[hx - 0.9, hy - 4.2], [hx + 3, hy - 3]], INK, 1);
  c.restore();
}
function boss(c, A, t, e) {
  const hurt = e.st === ES.HURT, w = Math.sin(t * 0.08) * 0.03;
  c.save(); c.scale((e.dir || 1) * (1 + w), 1 - w);
  glow(c, 0, -18, 44, '#ff5a1f', 0.35 + Math.sin(t * 0.1) * 0.08);
  for (const d of [-10, 11]) ell(c, d, -3, 8, 4.4, '#2c2321', INK, 1.4);
  const s = A.get('boss', 64, 60, (g) => {
    g.translate(32, 54); g.beginPath(); g.moveTo(-22, -3); g.bezierCurveTo(-29, -16, -22, -23, -18, -28); g.bezierCurveTo(-16, -40, -5, -36, -1, -42); g.bezierCurveTo(6, -41, 9, -35, 15, -31); g.bezierCurveTo(26, -25, 28, -12, 22, -3); g.quadraticCurveTo(0, 3, -22, -3); g.closePath(); g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke(); g.fillStyle = lg(g, -16, -40, 14, 0, '#e4dfd6', '#8f8883', '#403835'); g.fill(); g.save(); g.clip();
    const r = rng(21); for (let i = 0; i < 90; i++) ell(g, r() * 56 - 28, -r() * 44, 0.5 + r() * 1.5, 0.5 + r(), r() > 0.55 ? 'rgba(255,255,255,.3)' : 'rgba(30,20,18,.3)');
    for (const p of [[[-26, -14], [-19, -10], [-16, -14], [-10, -7], [-6, -9]], [[8, -40], [11, -33], [17, -30], [16, -24]], [[24, -10], [17, -8], [13, -3]], [[-16, -30], [-12, -26], [-14, -22]]]) { line(g, p, '#ff4d12', 2.4); line(g, p, '#ffd05a', 0.9); } g.restore();
  });
  A.put(c, s, -32, -54);
  // Crown: a stolen gold cigar band
  c.save(); c.translate(1, -38); c.rotate(-0.08);
  poly(c, [[-13, 2], [-14, -8], [-8, -3.4], [-5, -11], [0, -4.4], [5, -11], [8, -3.4], [14, -8], [13, 2]], lg(c, -13, 0, 13, 0, '#c98a1c', '#fff0a8', '#ffc93d', '#a86a08'), INK, 1.5); rr(c, -13.6, 0, 27, 5, 1.4, '#c8323c', INK, 1.3); for (const x of [-8, 0, 8]) ell(c, x, 2.5, 1.7, 1.7, '#ffe28a', INK, 0.6); c.restore();
  for (const [x, d] of [[-5, 1], [9, -1]]) { ell(c, x, -21, 5, hurt ? 1.4 : 6, hurt ? INK : '#fff6d8', INK, 1.2); if (!hurt) { ell(c, x + 1.6, -20, 2.4, 3.4, '#ff4d12'); ell(c, x + 1.8, -20, 1.1, 2, '#1b0d06'); } line(c, [[x - d * 6, -30], [x + d * 5, -25.6]], INK, 2.6); }
  c.beginPath(); c.moveTo(-9, -11); c.quadraticCurveTo(3, hurt ? -14 : -3, 15, -11.5); c.quadraticCurveTo(3, -9, -9, -11); c.fillStyle = '#ff7a2a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
  poly(c, [[-4, -10], [-1.6, -6.6], [0.4, -9.8]], '#fff3dc', INK, 0.7); poly(c, [[7, -9.8], [9, -6.8], [11, -10.4]], '#fff3dc', INK, 0.7);
  c.restore();
}

// ---------------------------------------------------------------- power-ups
export function drawItem(c, A, kind, x, y, t) {
  c.save(); c.translate(x, y);
  const b = Math.sin(t * 0.1) * 0.8;
  if (kind === ITEM.MATCH) {
    line(c, [[0, -1], [0, -8]], INK, 5.6, 'butt'); line(c, [[0, -1.6], [0, -8]], '#f3d49a', 3.8, 'butt'); line(c, [[0.9, -1.6], [0.9, -8]], '#d9b06a', 1.2, 'butt');
    ell(c, 0, -10.6, 6.2, 5.4, lg(c, -4, -15, 4, -6, '#ff8a6a', '#e8392f', '#9c1d1a'), INK, 1); ell(c, -2, -13, 1.8, 1, 'rgba(255,255,255,.65)', null, 0, -0.4);
    for (const d of [-1.7, 1.9]) { ell(c, d, -9.8, 1.3, 1.8, '#fff', INK, 0.5); ell(c, d + 0.3, -9.6, 0.65, 1, '#1b0d06'); }
  } else if (kind === ITEM.SMOKE) {
    c.translate(0, b); drawRing(c, 0, -8.5, 7.6, 0.9, 0.95);
    c.save(); c.translate(0, -8.5); c.rotate(-0.6); rr(c, -7.6, -2.5, 14, 5, 2.4, lg(c, 0, -2.5, 0, 2.5, '#d29a58', '#8a5023', '#54290d'), INK, 1); rr(c, 4.4, -2.5, 3.2, 5, 1, '#d9d5cf', INK, 0.8); ell(c, 7.6, 0, 1.3, 2.2, '#ff7a2a'); c.fillStyle = '#7e57d8'; c.fillRect(-3, -2.1, 3.4, 4.2); c.fillStyle = '#ffe28a'; c.fillRect(-3.5, -2.1, 0.7, 4.2); c.fillRect(0.2, -2.1, 0.7, 4.2); c.restore();
  } else if (kind === ITEM.TORCH) {
    c.translate(0, b); const f = 5.4 + Math.sin(t * 0.6); poly(c, [[-2.4, -11.4], [-1.2, -11.4 - f * 0.7], [0, -11.4 - f], [1.2, -11.4 - f * 0.7], [2.4, -11.4]], '#2f8dff'); poly(c, [[-1.2, -11.4], [0, -11.4 - f * 0.55], [1.2, -11.4]], '#e4f7ff');
    rr(c, -4.6, -9, 9.2, 9, 1.8, lg(c, -4.6, 0, 4.6, 0, '#8a9aa8', '#f4f9fc', '#a9b8c4', '#6b7985'), INK, 1); rr(c, -3.6, -11.6, 7.2, 3, 0.8, '#5d6b77', INK, 0.8); rr(c, -2.8, -6.6, 5.6, 4.4, 1, '#2f7de8', INK, 0.6); poly(c, [[-0.2, -6], [1.6, -6], [0.4, -4.6], [1.6, -4.6], [-0.8, -2.6], [-0.2, -4.2], [-1.4, -4.2]], '#ffe28a');
  } else if (kind === ITEM.BAND) {
    const s = 0.9 + Math.sin(t * 0.2) * 0.1; glow(c, 0, -8, 18, '#ffb81f', 0.6);
    c.lineWidth = 6.4; c.strokeStyle = INK; c.beginPath(); c.ellipse(0, -7.6, 6 * s, 5.4, 0, 0, TAU); c.stroke(); c.lineWidth = 4.4; c.strokeStyle = lg(c, -8, -14, 8, 0, '#fff6c4', '#ffc93d', '#c98a1c', '#ffe58a'); c.stroke();
    star(c, 0, -7.8, 6.6, 3, '#ff4d4d', INK, 0.9); for (const d of [-1.3, 1.3]) ell(c, d, -8, 0.7, 1.3, '#1b0d06');
  } else if (kind === ITEM.LEAF) {
    leaf(c, 0, -1, 15, 6.2, -Math.PI / 2, INK); leaf(c, 0, -2, 13, 5, -Math.PI / 2, lg(c, 0, -5, 13, 5, '#ffe58a', '#8fd44a', '#3f9b2a'), '#2c6b1c'); for (const d of [-1.7, 1.7]) { ell(c, d, -7.6, 1.25, 1.8, '#fff', INK, 0.5); ell(c, d + 0.2, -7.4, 0.6, 1, '#1b0d06'); }
  } else if (kind === ITEM.MEGA) {
    c.translate(0, b); glow(c, 0, -8, 20, '#ff7a2a', 0.5);
    rr(c, -5, -17, 10, 17, 4, lg(c, -5, 0, 5, 0, '#54290d', '#c98d4e', '#8a5023', '#54290d'), INK, 1.1); rr(c, -5, -9, 10, 5, 0.6, '#c8323c', INK, 0.6); c.fillStyle = '#ffd968'; c.fillRect(-4.6, -9.6, 9.2, 0.9); c.fillRect(-4.6, -4.6, 9.2, 0.9); star(c, 0, -6.6, 2.3, 1, '#ffe28a'); ell(c, 0, -16.6, 4.2, 1.6, '#ff7a2a', INK, 0.7); for (const d of [-1.7, 1.7]) { ell(c, d, -12.4, 1.3, 1.8, '#fff', INK, 0.5); ell(c, d + 0.2, -12.2, 0.65, 1, '#1b0d06'); }
  }
  c.restore();
}
export function star(c, x, y, R, r, fill, stroke, lw, rot = 0) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + rot + (i * Math.PI) / 5, q = i % 2 ? r : R; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } }

export function drawCoin(c, A, x, y, t) {
  const k = Math.cos(t * 0.09), w = Math.abs(k);
  const s = A.get('coin', 14, 16, (g) => { g.translate(7, 8); ell(g, 0, 0, 5.2, 6.2, lg(g, -4, -6, 4, 6, '#fff3a8', '#ffc62e', '#d98a0c'), INK, 1.2); ell(g, 0, 0, 3.6, 4.6, null, '#b87408', 0.7); leaf(g, 0, 3.4, 7, 2.3, -Math.PI / 2, '#c47a08'); });
  c.drawImage(s.cv, x - 7 * Math.max(0.16, w), y - 8, 14 * Math.max(0.16, w), 16);
}
export function drawGoldCigar(c, A, x, y, t, ghost) {
  c.save(); c.translate(x, y + Math.sin(t * 0.06) * 2);
  if (ghost) c.globalAlpha = 0.3; else glow(c, 0, 0, 24, '#ffb81f', 0.5 + Math.sin(t * 0.1) * 0.12);
  c.rotate(-0.5 + Math.sin(t * 0.04) * 0.12);
  const s = A.get('gcig', 34, 18, (g) => { g.translate(17, 9); rr(g, -14, -5, 27, 10, 4.6, lg(g, 0, -5, 0, 5, '#fff9cf', '#ffd23f', '#d98a0c', '#a35f00'), INK, 1.5); rr(g, -5, -5, 7.5, 10, 0.5, '#c8323c', INK, 0.7); g.fillStyle = '#fff0a8'; g.fillRect(-5.7, -4.4, 1.2, 8.8); g.fillRect(2, -4.4, 1.2, 8.8); star(g, -1.2, 0, 3, 1.3, '#ffe28a'); ell(g, 13, 0, 1.9, 4, '#fff', INK, 0.8); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-9, -2.6, 3, 0.9, 0, 0, TAU); g.fill(); });
  A.put(c, s, -17, -9); c.restore();
  if (!ghost && t % 50 < 14) star(c, x + 9, y - 8, 3.4 * Math.sin(((t % 50) / 14) * Math.PI), 0.8, '#fff');
}
