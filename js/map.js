// The world map: a cigar-shaped island painted inside the lid of a cigar box.
import { CHARS, VH } from './const.js';
import { INK, ell, rr, line, poly, lg, rg, glow, leaf, star, drawRing, drawGoldCigar } from './art.js';
import { drawHero } from './hero.js';
import { LEVELS, canPlay } from './levels.js';
import { drawSki, drawOrca } from './ocean/oart.js';
import { F_DISP } from './render.js';

export const NODES = [[88, 152], [148, 116], [212, 146], [272, 108], [334, 138], [398, 104], [176, 66]];
const OCEAN = 6;
const MW = 480;

function island(c, grow, col) { c.beginPath(); c.moveTo(38 - grow, 146); c.bezierCurveTo(44, 104 - grow, 98, 92 - grow, 150, 88 - grow); c.bezierCurveTo(214, 84 - grow, 268, 76 - grow, 330, 70 - grow); c.bezierCurveTo(396, 62 - grow, 440 + grow, 72 - grow, 443 + grow, 100); c.bezierCurveTo(446 + grow, 132 + grow, 396, 150 + grow, 336, 164 + grow); c.bezierCurveTo(270, 178 + grow, 196, 180 + grow, 132, 186 + grow); c.bezierCurveTo(78, 190 + grow, 34 - grow, 180, 38 - grow, 146); c.closePath(); c.fillStyle = col; c.fill(); }

function paint(c, w) {
  const o = (w - MW) / 2;
  c.fillStyle = lg(c, 0, 0, 0, VH, '#8f4a22', '#6d3213', '#542308'); c.fillRect(0, 0, w, VH); for (let i = 0; i < 46; i++) line(c, [[0, i * 5.4], [w * 0.4, i * 5.4 + (i % 5) - 2], [w, i * 5.4 + (i % 3)]], i % 2 ? 'rgba(40,12,0,.2)' : 'rgba(255,190,120,.09)', 1);
  rr(c, 10, 30, w - 20, VH - 42, 8, INK); rr(c, 12, 32, w - 24, VH - 46, 7, lg(c, 0, 30, w, VH, '#fff0a8', '#d99a22', '#ffe58a', '#a86a08')); rr(c, 17, 37, w - 34, VH - 56, 4, '#7d2a06'); rr(c, 19, 39, w - 38, VH - 60, 3, lg(c, 0, 40, 0, VH, '#37c0cf', '#1c93b5', '#126d96'));
  c.save(); c.beginPath(); c.roundRect(19, 39, w - 38, VH - 60, 3); c.clip(); for (let i = 0; i < 70; i++) { const x = (i * 83) % w, y = 46 + ((i * 47) % 170); c.strokeStyle = 'rgba(255,255,255,.24)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 4, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  c.translate(o, 0); island(c, 9, 'rgba(255,255,255,.2)'); island(c, 5, 'rgba(255,255,255,.35)'); c.save(); c.translate(0, 5); island(c, 0, '#8a4a1c'); c.restore(); island(c, 0, '#f3d798'); c.save(); c.translate(0, -1.4); c.beginPath(); island(c, -5, lg(c, 40, 0, 440, 0, [0, '#7cc94a'], [0.3, '#a9c653'], [0.52, '#d9b45c'], [0.7, '#b98a5a'], [0.84, '#8d7a86'], [1, '#6d5a58'])); c.restore();
  // Tobacco rows
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const x = 56 + i * 9 + r * 3, y = 128 + r * 7; if (Math.hypot(x - 88, y - 152) < 13) continue; leaf(c, x, y, 5.4, 2, -0.7, '#2f8a2c'); leaf(c, x, y, 5.4, 2, -2.4, '#46a838'); }
  // Curing barn
  c.save(); c.translate(150, 100); poly(c, [[-15, 0], [-15, -9], [0, -20], [15, -9], [15, 0]], '#a5602a', INK, 1.2); poly(c, [[-18, -8], [0, -22], [18, -8], [15, -6], [0, -17], [-15, -6]], '#d99a4a', INK, 1); rr(c, -4, -8, 8, 8, 0.6, '#4a2410'); c.restore();
  // Factory
  c.save(); c.translate(214, 130); rr(c, -17, -17, 34, 17, 1, '#f0b56a', INK, 1.2); poly(c, [[-17, -17], [-17, -24], [-6, -17], [-6, -24], [5, -17], [5, -24], [17, -17]], '#d9482f', INK, 1.1); for (const x of [-12, -4, 4, 11]) rr(c, x - 1.6, -12, 4.4, 6, 0.6, '#79cdea', INK, 0.6); rr(c, 9, -34, 5, 15, 0.6, '#b85a34', INK, 1); c.restore();
  // Humidor chest
  c.save(); c.translate(272, 92); rr(c, -14, -14, 28, 14, 1.4, '#93471d', INK, 1.2); rr(c, -14, -20, 28, 7, 2, '#c9763e', INK, 1.2); rr(c, -3, -16, 6, 6, 1, '#ffd25a', INK, 0.7); for (const x of [-12, 10]) { c.fillStyle = '#ffd25a'; c.fillRect(x, -20, 2, 20); } c.restore();
  // Havana
  c.save(); c.translate(336, 121); for (const [x, w2, h, col] of [[-20, 10, 16, '#f6a58b'], [-10, 9, 23, '#7fc8c0'], [-1, 11, 18, '#f7cf6e'], [10, 9, 14, '#f08fa8']]) { rr(c, x, -h, w2, h, 0.8, col, INK, 1); for (let y = -h + 4; y < -3; y += 6) for (let k = 2; k < w2 - 2; k += 4) rr(c, x + k, y, 2, 3, 0.4, '#5b2a86'); } ell(c, 4, -19, 4.6, 4.4, '#fff3dc', INK, 1); c.restore();
  // The great ashtray volcano
  c.save(); c.translate(404, 91); poly(c, [[-24, 0], [-13, -23], [13, -23], [24, 0]], lg(c, 0, -23, 0, 0, '#b9aeab', '#5d5452'), INK, 1.3); ell(c, 0, -23, 13, 3.6, '#3a2422', INK, 1.2); ell(c, 0, -22.6, 9.6, 2.3, '#ff7a1f'); for (const x of [-8, 6]) line(c, [[x, -21], [x - 2, -12], [x + 2, -5]], '#ff5a1f', 1.6); c.save(); c.translate(-9, -25); c.rotate(-0.4); rr(c, -14, -2.6, 20, 5.2, 2.2, '#8a5023', INK, 1); rr(c, 3, -2.6, 4, 5.2, 1, '#d9d5cf'); c.restore(); c.restore();
  for (const [x, y] of [[60, 118], [118, 172], [182, 100], [244, 164], [304, 92], [302, 160], [370, 146]]) { line(c, [[x, y], [x + 2, y - 11]], '#8a5a30', 1.7); for (const a of [-2.8, -2, -1.1, -0.3, 0.2]) leaf(c, x + 2, y - 11, 8, 1.6, a, '#2f8a56'); }
  // The Big Blue: deep water with a reef, kelp and something large
  c.save(); c.translate(176, 62); for (const [r, k] of [[1.18, 'rgba(180,245,255,.3)'], [1, '#0f6fb0'], [0.76, '#0a4f8e'], [0.48, '#083a70']]) ell(c, 0, 2, 66 * r, 19 * r, k); for (let i = 0; i < 3; i++) { c.strokeStyle = 'rgba(200,250,255,.55)'; c.lineWidth = 1.3; c.beginPath(); c.arc(0, 0, 1, 0, 0); c.ellipse(0, 2, 58 - i * 15, 16 - i * 4.4, 0, 0.4 + i, 2.6 + i); c.stroke(); } for (const [x, y, k] of [[-58, 10, '#ff8a5c'], [-50, 14, '#ff6fae'], [54, 11, '#ffd05a'], [47, 15, '#b07aff']]) for (let i = -2; i < 3; i++) line(c, [[x, y + 4], [x + i * 2.4, y - 5 + Math.abs(i)]], k, 1.8);
    for (const [x, y, r] of [[-37, -5, 0], [-32, -2, 0.3]]) { c.strokeStyle = '#8a2f86'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + 6); c.quadraticCurveTo(x - 5, y - 8, x + 3 + r * 8, y - 13); c.stroke(); } c.restore();
  // Compass and sailing boat
  c.save(); c.translate(56, 72); ell(c, 0, 0, 12, 12, 'rgba(255,240,200,.85)', INK, 1); star(c, 0, 0, 10, 2.6, '#c8323c', INK, 0.6); c.restore();
  c.save(); c.translate(250, 206); poly(c, [[-13, -3], [13, -3], [9, 3], [-9, 3]], '#8a4a1c', INK, 1); poly(c, [[-1, -4], [-1, -20], [11, -5]], '#fff6dc', INK, 0.9); poly(c, [[-3, -5], [-3, -17], [-11, -5]], '#ff6a55', INK, 0.9); c.restore();
  c.restore();
}

export class MapView {
  constructor(R) { this.R = R; this.pos = null; this.walk = 0; }
  draw(m, players, pid) {
    const R = this.R, c = R.base(), vw = R.vw, t = R.t, o = (vw - MW) / 2;
    if (!this.img || this.w !== vw || this.S !== R.S) { this.w = vw; this.S = R.S; const cv = document.createElement('canvas'); cv.width = Math.round(vw * R.S); cv.height = Math.round(VH * R.S); const g = cv.getContext('2d'); g.scale(R.S, R.S); paint(g, vw); this.img = cv; }
    c.drawImage(this.img, 0, 0, vw, VH); c.save(); c.translate(o, 0);
    for (let i = 0; i < 4; i++) { const q = (t * 0.35 + i * 26) % 104; drawRing(c, 404 + Math.sin(q * 0.05) * 8, 62 - q * 0.34, 4 + q * 0.07, 0.7 * (1 - q / 104), 1.9); }
    // Path
    for (let i = 0; i < OCEAN - 1; i++) { const [a, b] = [NODES[i], NODES[i + 1]], open = i + 1 < m.unlocked, mx = (a[0] + b[0]) / 2, my = Math.max(a[1], b[1]) + 6; for (let k = 1; k < 11; k++) { const u = k / 11, x = (1 - u) ** 2 * a[0] + 2 * u * (1 - u) * mx + u * u * b[0], y = (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * my + u * u * b[1]; ell(c, x, y, 2.2, 1.7, open ? '#fff6dc' : 'rgba(80,40,16,.55)', INK, open ? 0.7 : 0.3); } }
    { const q = (t % 210) / 60; if (q < 1) { c.save(); c.beginPath(); c.rect(110, 30, 140, 37); c.clip(); c.translate(214 + q * 18, 68 - Math.sin(q * Math.PI) * 22); c.rotate(-0.9 + q * 1.8); c.scale(0.4, 0.4); drawOrca(c, R.A, t); c.restore(); } c.save(); const x = 140 + Math.sin(t * 0.012) * 18; c.translate(x, 72 + Math.sin(t * 0.1)); c.scale(Math.cos(t * 0.012) > 0 ? 0.42 : -0.42, 0.42); drawSki(c, R.A, 0); c.restore(); }
    NODES.forEach(([x, y], i) => {
      const sea = i === OCEAN, open = canPlay(i, m.unlocked), on = i === m.sel, gold = m.gold[i] || Array(sea ? 6 : 3).fill(0), done = sea ? gold.some(Boolean) : i < m.unlocked - 1 || gold.some(Boolean);
      if (on) glow(c, x, y, 26 + Math.sin(t * 0.1) * 3, '#fff0a8', 0.75);
      ell(c, x, y + 2.4, 10.4, 7.4, INK); ell(c, x, y, 10, 7, open ? (sea ? '#5fe6f5' : done ? '#ffd34d' : '#ff5b48') : '#8b8783', INK, 1.1); ell(c, x, y, 7, 4.7, open ? (sea ? '#0b7fc4' : done ? '#e8a01c' : '#c01f1f') : '#6d6966'); if (sea) for (const d of [-1.6, 1.6]) { c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.beginPath(); for (let k = -4; k <= 4; k++) c.lineTo(x + k * 1.1, y + d + Math.sin(k * 1.4 + t * 0.08) * 1); c.stroke(); } R.txt(open && !sea ? String(i + 1) : '', x, y + 0.4, 9, { lw: 1.8 });
      if (!open) { rr(c, x - 2.7, y - 1.6, 5.4, 4.6, 1, '#ffe28a', INK, 0.8); c.strokeStyle = '#ffe28a'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y - 1.8, 1.8, Math.PI, 0); c.stroke(); }
      if (done) gold.forEach((v, k) => star(c, x - (gold.length - 1) * 3 + k * 6, y + 11, 3, 1.3, v ? '#ffe28a' : 'rgba(60,24,6,.5)', INK, 0.6));
    });
    // The squad walks between stops
    const [tx, ty] = NODES[m.sel]; if (!this.pos) this.pos = [tx, ty]; const dx = tx - this.pos[0], dy = ty - this.pos[1], d = Math.hypot(dx, dy), mv = d > 1.4; if (mv) { this.pos[0] += (dx / d) * 1.4; this.pos[1] += (dy / d) * 1.4; this.face = dx < 0 ? -1 : 1; } else this.pos = [tx, ty];
    players.forEach((p, i) => drawHero(c, R.A, { x: this.pos[0] + (i - (players.length - 1) / 2) * 11, y: this.pos[1] + 1 + (i % 2) * 2.4, face: this.face || 1, char: p.char, anim: mv ? 'walk' : 'idle', animT: t + i * 7, power: 'small' }));
    c.restore();
    const name = LEVELS[m.sel].name; R.txt(m.sel === OCEAN ? name : `${m.sel + 1}. ${name}`, vw / 2, 19, 22, { font: F_DISP, fill: '#ffd968' });
  }
  hit(x, y) { const o = (this.R.vw - MW) / 2; let b = -1, d = 22; NODES.forEach(([nx, ny], i) => { const q = Math.hypot(nx + o - x, ny - y); if (q < d) { d = q; b = i; } }); return b; }
}
