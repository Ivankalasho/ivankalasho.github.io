// Balloon Battle power-ups.
import { INK, ell, rr, line, poly, lg, star, glow, drawRing, drawBubble } from '../art.js';

export const K = { RING: 0, TRIPLE: 1, MOTH: 2, TRAP: 3, BOMB: 4, TORCH: 5, BAND: 6, CLOUD: 7 };
export const KITEMS = [
  { name: 'Smoke Ring', text: 'Fires straight and bounces off walls', w: 26 },
  { name: 'Triple Rings', text: 'Three smoke rings to fire', w: 13 },
  { name: 'Homing Moth', text: 'Chases down the nearest kart', w: 13 },
  { name: 'Ashtray', text: 'Drop it behind you. Someone will hit it', w: 17 },
  { name: 'Ember Bomb', text: 'Lob it ahead for a big blast', w: 12 },
  { name: 'Torch Boost', text: 'Rocket forward. Ram a kart to steal a balloon', w: 13 },
  { name: 'Gold Band', text: 'Untouchable, and you pop whoever you touch', w: 5 },
  { name: 'Smoke Screen', text: 'Fogs up everyone else\'s view', w: 7 },
];
export function rollItem(behind, rnd = Math.random) { const w = KITEMS.map((k, i) => k.w * (behind && (i === K.BAND || i === K.MOTH || i === K.TRIPLE) ? 2.2 : 1)); let r = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; } return 0; }

export function drawKartItem(c, k, x, y, s = 1, t = 0) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (k === K.RING) drawRing(c, 0, 0, 8.4, 1, 0.95, '255,252,245');
  else if (k === K.TRIPLE) for (const [a, b] of [[-5, 3.4], [5, 3.4], [0, -4.6]]) drawRing(c, a, b, 4.8, 1, 0.95);
  else if (k === K.MOTH) { for (const d of [-1, 1]) { c.save(); c.scale(d, 1); c.beginPath(); c.moveTo(1, 0); c.bezierCurveTo(3, -10, 12, -10, 11, -4); c.bezierCurveTo(11, 0, 8, 1, 6, 1.4); c.bezierCurveTo(9, 5, 4, 7.4, 1, 2); c.closePath(); c.fillStyle = lg(c, 0, 0, 11, -6, '#a5602a', '#f6dfb2'); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); ell(c, 7.4, -4.2, 2, 1.8, '#c8323c', INK, 0.7); c.restore(); } ell(c, 0, 0.6, 2.4, 5.6, '#8b5a34', INK, 1); ell(c, 0, -5, 2.8, 2.5, '#c99a62', INK, 0.9); for (const d of [-1.1, 1.1]) ell(c, d, -5, 0.7, 1, INK); }
  else if (k === K.TRAP) { ell(c, 0, 3.6, 9.4, 4.4, '#5fb8c8', INK, 1.2); ell(c, 0, 1.4, 9.4, 4.4, '#bdf0f4', INK, 1.2); ell(c, 0, 1.8, 6.4, 2.6, '#6d6966', INK, 0.8); c.save(); c.translate(3, -0.6); c.rotate(-0.5); rr(c, -3, -2, 11, 4, 1.8, '#8a5023', INK, 1); rr(c, -3.6, -2, 3, 4, 1, '#ff7a2a', INK, 0.7); c.restore(); }
  else if (k === K.BOMB) { ell(c, 0, 1.6, 7.4, 7.4, lg(c, -5, -5, 5, 8, '#8d8380', '#3a3230', '#1d1615'), INK, 1.2); line(c, [[-6, 2], [-2, 0], [0, 4], [4, 2], [6, 5]], '#ff5a1f', 1.6); line(c, [[2, -5], [5, -9]], '#f3d49a', 1.8); ell(c, 5.6, -9.8, 2.5, 2.7, '#ff7a1f'); ell(c, 5.6, -9.5, 1.2, 1.4, '#ffe07a'); for (const d of [-2.2, 2.2]) { ell(c, d, -0.4, 1.5, 2, '#fff', INK, 0.5); ell(c, d, -0.1, 0.7, 1.1, INK); } }
  else if (k === K.TORCH) { c.rotate(0.5); poly(c, [[-3, -1.4], [-2, -8], [0, -11.4], [2, -8], [3, -1.4]], '#2f8dff'); poly(c, [[-1.5, -1.4], [0, -8], [1.5, -1.4]], '#e4f7ff'); rr(c, -4.6, 0, 9.2, 9.6, 1.8, lg(c, -4.6, 0, 4.6, 0, '#8a9aa8', '#f4f9fc', '#6b7985'), INK, 1.1); rr(c, -3.6, -2.4, 7.2, 3, 0.8, '#5d6b77', INK, 0.8); rr(c, -2.6, 2.4, 5.2, 4.6, 1, '#2f7de8', INK, 0.6); }
  else if (k === K.BAND) { glow(c, 0, 0, 16, '#ffb81f', 0.6); c.lineWidth = 6.4; c.strokeStyle = INK; c.beginPath(); c.ellipse(0, 0, 7, 6.4, 0, 0, 7); c.stroke(); c.lineWidth = 4.4; c.strokeStyle = lg(c, -8, -8, 8, 8, '#fff6c4', '#ffc93d', '#c98a1c', '#ffe58a'); c.stroke(); star(c, 0, 0, 7.4, 3.3, '#ff4d4d', INK, 1); }
  else if (k === K.CLOUD) { for (const [a, b, r] of [[-5, 2, 5], [5, 2, 5.4], [0, -2.6, 6], [0, 3.4, 5]]) ell(c, a, b, r + 1, r + 1, INK); for (const [a, b, r] of [[-5, 2, 5], [5, 2, 5.4], [0, -2.6, 6], [0, 3.4, 5]]) ell(c, a, b, r, r, '#e9e4ee'); ell(c, -2, -4, 2.6, 2, '#fff'); for (const d of [-2, 2]) ell(c, d, 0, 0.9, 1.4, INK); }
  c.restore();
}
