// Solid scenery: ground styles per world, boxes, tobacco bales, cigar tubes, and the goal.
import { T, TILE, ROWS, isGroundish } from './const.js';
import { INK, ell, rr, line, poly, lg, rg, glow, leaf, star, hash } from './art.js';

const G = TILE;
export const THEMES = {
  fields:  { hard: ['#e0b070', '#b5793a', '#6d4117'], tube: ['#6f8f3a', '#d8ec9a', '#4f6d22'], tubeBand: '#e8392f' },
  barn:    { hard: ['#d8a463', '#a86a30', '#5f3512'], tube: ['#a3702e', '#ffdf96', '#7a4c14'], tubeBand: '#2f7de8' },
  factory: { hard: ['#f0dcb4', '#cda66a', '#8a6430'], tube: ['#6d8b9b', '#eaf6fb', '#4a6472'], tubeBand: '#e8392f' },
  humidor: { hard: ['#c9763e', '#93471d', '#4a1f0a'], tube: ['#b8861b', '#fff0a8', '#7d560a'], tubeBand: '#7a1f3a' },
  havana:  { hard: ['#f2c7a0', '#d0855a', '#8a4a34'], tube: ['#2f9a9a', '#b8f4ec', '#1a6470'], tubeBand: '#ff6fa8' },
  ash:     { hard: ['#8d8380', '#5d5452', '#2c2524'], tube: ['#5e5a66', '#c9c6d4', '#36323e'], tubeBand: '#ff7a2a' },
};
const PASTEL = ['#f6a58b', '#7fc8c0', '#f7cf6e', '#9db7e8', '#f08fa8', '#a8d08a'];

export function drawTile(c, L, x, y, theme) {
  const t = L.get(x, y); if (!t) return;
  const px = x * G, py = y * G, th = THEMES[theme], h = hash(x, y);
  c.save(); c.translate(px, py);
  switch (t) {
    case T.GROUND: ground(c, L, x, y, theme, h); break;
    case T.CONV_L: case T.CONV_R: belt(c, L, x, y); break;
    case T.HARD: hard(c, th.hard, theme); break;
    case T.BRICK: case T.BRICK_MULTI: bale(c, h); break;
    case T.BOX_COIN: case T.BOX_POWER: case T.BOX_BAND: case T.BOX_LEAF: case T.BOX_SMOKE: case T.BOX_TORCH: case T.BOX_MEGA: box(c); break;
    case T.USED: used(c); break;
    case T.TUBE_TL: tubeTop(c, th); break;
    case T.TUBE_BL: tubeBody(c, th, L.get(x, y - 1) === T.TUBE_TL, h); break;
    case T.PLANK: if (L.get(x - 1, y) !== T.PLANK) { let n = 1; while (L.get(x + n, y) === T.PLANK) n++; cigarDeck(c, n * G); } break;
    case T.EMBER: case T.EMBER_DEEP: c.fillStyle = lg(c, 0, 0, 0, 16, t === T.EMBER ? '#ffb020' : '#e03a08', t === T.EMBER ? '#ff5a10' : '#8a1504'); c.fillRect(0, t === T.EMBER ? 5 : 0, 16.3, 16); break;
    case T.GATE: gate(c); break;
  }
  c.restore();
}

function ground(c, L, x, y, theme, h) {
  const up = !isGroundish(L.get(x, y - 1)), lf = !isGroundish(L.get(x - 1, y)) && x > 0, rt = !isGroundish(L.get(x + 1, y)) && x < L.w - 1, d = depth(L, x, y);
  const W = 16.35;
  if (theme === 'fields') {
    c.fillStyle = d === 0 ? '#a8481f' : d === 1 ? '#94391a' : '#7c2c15'; c.fillRect(0, 0, W, W);
    c.strokeStyle = 'rgba(60,14,4,.35)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(0, 6 + h * 4); c.quadraticCurveTo(8, 9 + h * 4, 16, 6 + hash(x + 1, y) * 4); c.stroke();
    if (h > 0.45) { ell(c, 3 + h * 9, 11, 1.6, 1.1, '#d98a5a'); ell(c, 3 + h * 9, 10.7, 1, 0.5, '#f3b98c'); } if (h < 0.28) ell(c, 10, 5 + h * 20, 1.1, 0.8, '#5d1c0c');
    if (up) { c.fillStyle = '#2f7d22'; c.beginPath(); c.moveTo(-0.2, 0); c.lineTo(W, 0); c.lineTo(W, 5); for (let i = 4; i >= 0; i--) c.quadraticCurveTo(i * 4 + 2, 9 + hash(x * 5 + i, 3) * 3, i * 4 - 0.3, 5); c.fill(); c.fillStyle = '#74c93b'; c.fillRect(0, 0, W, 3.4); c.fillStyle = '#b6ee6c'; c.fillRect(0, 0, W, 1.2); }
  } else if (theme === 'barn') {
    c.fillStyle = d % 2 ? '#7d4a22' : '#8c5528'; c.fillRect(0, 0, W, W); c.fillStyle = 'rgba(40,16,2,.5)'; c.fillRect(0, 15.2, W, 1); if ((x + y) % 3 === 0) c.fillRect(0, 0, 1, 16);
    line(c, [[1, 5 + h * 4], [15, 5 + h * 3]], 'rgba(40,16,2,.28)', 0.7); line(c, [[2, 10 + h * 3], [13, 11 + h * 2]], 'rgba(255,220,160,.13)', 0.7); if (h > 0.7) ell(c, 8, 8, 2, 1.2, null, 'rgba(40,16,2,.4)', 0.7);
    if (up) { c.fillStyle = '#d9a45c'; c.fillRect(0, 0, W, 4.6); c.fillStyle = '#ffdc9c'; c.fillRect(0, 0, W, 1.3); c.fillStyle = 'rgba(40,16,2,.55)'; c.fillRect(0, 4.6, W, 1.1); ell(c, 3, 2.9, 0.6, 0.6, '#5b3a1c'); for (let i = 0; i < 3; i++) if (hash(x * 3 + i, 9) > 0.5) line(c, [[i * 5 + 2, 0.4], [i * 5 + 4 + h * 3, -2]], '#e8c260', 0.8); }
  } else if (theme === 'factory') {
    c.fillStyle = d === 0 ? '#c8b28a' : '#b39a6e'; c.fillRect(0, 0, W, W); c.strokeStyle = 'rgba(80,56,20,.35)'; c.lineWidth = 0.8; c.strokeRect(0, 0, 16, 16); if (h > 0.6) line(c, [[4, 4], [7, 8], [6, 12]], 'rgba(80,56,20,.3)', 0.6);
    if (up) { // Cuban cement floor tile
      c.fillStyle = '#f7ecd2'; c.fillRect(0, 0, W, 8); const a = x % 2 ? '#1f8a8a' : '#d9482f'; for (const cx of [0, 8]) { poly(c, [[cx + 4, 0.8], [cx + 7.4, 4], [cx + 4, 7.2], [cx + 0.6, 4]], cx ? a : '#e8a63a'); ell(c, cx + 4, 4, 1.1, 1.1, '#f7ecd2'); } c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(0, 0, W, 0.9); c.fillStyle = 'rgba(60,40,10,.55)'; c.fillRect(0, 8, W, 1); }
  } else if (theme === 'humidor') {
    c.fillStyle = d % 2 ? '#6b2c12' : '#7c3617'; c.fillRect(0, 0, W, W); for (let i = 0; i < 4; i++) line(c, [[0, 2 + i * 4 + h * 2], [16, 2.6 + i * 4 + hash(x + 1, y + i) * 2]], i % 2 ? 'rgba(30,8,0,.35)' : 'rgba(255,170,110,.13)', 0.8); if (x % 4 === 0) { c.fillStyle = 'rgba(20,6,0,.6)'; c.fillRect(0, 0, 1, 16); }
    if (up) { c.fillStyle = lg(c, 0, 0, 0, 4, '#fff0a8', '#d99a22', '#8a5a0a'); c.fillRect(0, 0, W, 3.8); c.fillStyle = 'rgba(20,6,0,.6)'; c.fillRect(0, 3.8, W, 1.1); if (x % 2) ell(c, 8, 1.9, 0.8, 0.8, '#7d560a'); }
  } else if (theme === 'havana') {
    const b = PASTEL[Math.floor(hash(blockStart(L, x, y), 77) * PASTEL.length)]; c.fillStyle = b; c.fillRect(0, 0, W, W); c.fillStyle = 'rgba(40,10,60,.2)'; c.fillRect(0, 0, W, W); if (h > 0.6) ell(c, 5 + h * 5, 10, 3, 1.4, 'rgba(255,255,255,.12)'); if (rt) { c.fillStyle = 'rgba(30,6,50,.28)'; c.fillRect(12, 0, 4.3, 16); }
    if (up) { c.save(); c.beginPath(); c.rect(0, 0, W, 16); c.clip(); for (let i = -1; i < 4; i++) { const X = i * 5.45; c.beginPath(); c.moveTo(X, 0); c.lineTo(X + 5.45, 0); c.lineTo(X + 5.45, 4.4); c.arc(X + 2.72, 4.4, 2.72, 0, Math.PI); c.closePath(); c.fillStyle = i % 2 ? '#d5583a' : '#c24a30'; c.fill(); c.strokeStyle = 'rgba(70,14,20,.6)'; c.lineWidth = 0.7; c.stroke(); } c.fillStyle = '#ffab86'; c.fillRect(0, 0, W, 1.4); c.restore(); }
    else if (d >= 2 && x % 3 === 1 && !lf && !rt) { rr(c, 3, 2, 10, 13, [5, 5, 0, 0], hash(x, 5) > 0.45 ? '#ffd98a' : '#3b2a5c', '#fff3dc', 1.1); line(c, [[8, 2], [8, 15]], '#fff3dc', 0.8); line(c, [[3, 8], [13, 8]], '#fff3dc', 0.8); }
  } else if (theme === 'ash') {
    c.fillStyle = d === 0 ? '#4b4341' : d === 1 ? '#3a3332' : '#2c2625'; c.fillRect(0, 0, W, W); if (h > 0.5) { line(c, [[2, 14], [6, 9 + h * 3], [9, 11], [14, 5]], '#ff4d12', 1.1); line(c, [[2, 14], [6, 9 + h * 3], [9, 11], [14, 5]], '#ffc04a', 0.4); } else ell(c, 5 + h * 12, 9, 2.4, 1.6, 'rgba(255,255,255,.07)');
    if (up) { c.fillStyle = '#cfc8c0'; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, 4.4); for (let i = 3; i >= 0; i--) c.quadraticCurveTo(i * 5.4 + 2.7, 7 + hash(x * 4 + i, 1) * 2, i * 5.4, 4.4); c.fill(); c.fillStyle = '#f7f2ea'; c.fillRect(0, 0, W, 1.6); for (let i = 0; i < 3; i++) ell(c, hash(x, i) * 15, 2.4 + hash(i, x) * 2, 0.6, 0.5, '#8d8680'); }
  }
  c.fillStyle = 'rgba(30,8,2,.55)'; if (lf) c.fillRect(-0.1, 0, 1.2, W); if (rt) c.fillRect(15.1, 0, 1.2, W);
  if (up) { c.fillStyle = INK; c.fillRect(-0.1, -0.9, W, 1); }
}
function depth(L, x, y) { let d = 0; while (y - d - 1 >= 0 && isGroundish(L.get(x, y - d - 1)) && d < 4) d++; return d; }
function blockStart(L, x, y) { let k = x; while (k > 0 && x - k < 14 && isGroundish(L.get(k - 1, y))) k--; return x - k >= 14 ? Math.floor(x / 7) * 7 : k; }

function hard(c, [hi, mid, lo], theme) {
  rr(c, 0.4, 0.4, 15.4, 15.4, 1.6, INK); rr(c, 1.2, 1.2, 13.7, 13.7, 1, lg(c, 0, 1, 0, 15, hi, mid)); c.fillStyle = lo; c.fillRect(1.6, 12.8, 13, 2);
  if (theme === 'ash') { line(c, [[3, 4], [7, 7], [6, 12]], 'rgba(0,0,0,.35)', 0.8); line(c, [[10, 2.6], [12, 6]], 'rgba(255,255,255,.2)', 0.8); return; }
  line(c, [[3, 5], [13, 4.6]], lo + '88', 0.7); line(c, [[3, 8.6], [13, 9]], lo + '88', 0.7); for (const [x, y] of [[1.2, 1.2], [11.6, 1.2], [1.2, 11.6], [11.6, 11.6]]) { rr(c, x, y, 3.3, 3.3, 0.7, '#ffd25a', '#7d560a', 0.5); ell(c, x + 1.65, y + 1.65, 0.6, 0.6, '#7d560a'); }
}
function bale(c, h) { // a bale of tobacco tied with twine
  rr(c, 0.5, 0.5, 15.2, 15.2, 2.4, INK); rr(c, 1.3, 1.3, 13.6, 13.6, 1.8, lg(c, 0, 1, 0, 15, '#d8a04e', '#a86a24', '#7a4612'));
  c.save(); c.beginPath(); c.roundRect(1.3, 1.3, 13.6, 13.6, 1.8); c.clip(); leaf(c, -1, 5, 11, 3.4, 0.35 + h * 0.2, '#b97a30', '#7a4612'); leaf(c, 5, 13, 12, 3.6, -0.5 - h * 0.2, '#c98d3e', '#7a4612'); leaf(c, 7, 2, 10, 3, 0.7, '#9b5f20', '#6a3a0c'); c.restore();
  for (const p of [[[5.2, 1], [5.2, 15.2]], [[11, 1], [11, 15.2]], [[1, 8], [15.2, 8]]]) { line(c, p, INK, 1.7, 'butt'); line(c, p, '#ffe3a0', 1, 'butt'); }
}
export function box(c) {
  rr(c, 0.2, 0.2, 15.8, 15.8, 2, INK); rr(c, 1, 1, 14.2, 14.2, 1.4, lg(c, 0, 1, 0, 15, '#ffe58a', '#f7b21c', '#c47a08')); rr(c, 2.5, 2.5, 11.2, 11.2, 1, lg(c, 2, 2, 13, 14, '#ff5b48', '#c01f1f'), '#7d2a06', 0.6);
  ell(c, 8.1, 8.1, 4.4, 4.4, '#ffe28a', '#8a4a06', 0.8); star(c, 8.1, 8.2, 3.6, 1.6, '#c01f1f'); for (const [x, y] of [[2, 2], [14.2, 2], [2, 14.2], [14.2, 14.2]]) ell(c, x, y, 0.65, 0.65, '#8a4a06');
}
function used(c) { rr(c, 0.4, 0.4, 15.4, 15.4, 2, INK); rr(c, 1.2, 1.2, 13.8, 13.8, 1.4, '#8a5a30'); rr(c, 3, 3, 10.2, 10.2, 0.8, '#5d3717'); line(c, [[3.6, 5.6], [12.8, 5.6]], '#7a4c22', 0.9); line(c, [[3.6, 9], [12.8, 9]], '#7a4c22', 0.9); }
function tubeTop(c, th) {
  const [a, b, d] = th.tube; rr(c, -0.8, -0.2, 33.6, 13, 3, INK); rr(c, 0.2, 0.8, 31.6, 11, 2.2, lg(c, 0, 0, 32, 0, d, a, [0.3, b], [0.5, a], [1, d])); c.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 3; i < 30; i += 3) c.fillRect(i, 2, 0.9, 8.6); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(1.6, 1.3, 28.6, 1.1);
  c.fillStyle = INK; c.fillRect(2, 12, 28, 4.4); c.fillStyle = lg(c, 3, 0, 29, 0, d, a, [0.3, b], [0.5, a], [1, d]); c.fillRect(3, 12.8, 26, 4);
}
function tubeBody(c, th, first, h) {
  const [a, b, d] = th.tube; c.fillStyle = INK; c.fillRect(2, 0, 28, 16.3); c.fillStyle = lg(c, 3, 0, 29, 0, d, a, [0.3, b], [0.5, a], [1, d]); c.fillRect(3, 0, 26, 16.3);
  if (first) { c.fillStyle = '#ffd968'; c.fillRect(3, 2, 26, 12); c.fillStyle = th.tubeBand; c.fillRect(3, 3.2, 26, 9.6); ell(c, 16, 8, 5.4, 4.2, '#ffe28a', '#7d560a', 0.8); leaf(c, 13, 10.2, 8, 2.4, -0.6, '#3f8f22', '#1d4a10'); c.fillStyle = lg(c, 3, 0, 29, 0, 'rgba(0,0,0,.45)', 'rgba(0,0,0,0)', [0.3, 'rgba(255,255,255,.4)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']); c.fillRect(3, 2, 26, 12); }
}
export function cigarDeck(c, w) {
  rr(c, 0.2, -0.6, w - 0.6, 9.4, 4.4, INK); rr(c, 1.2, 0.3, w - 2.6, 7.6, 3.7, lg(c, 0, 0, 0, 8, '#dba766', '#a86a34', '#6a3a17')); c.save(); c.beginPath(); c.roundRect(1.2, 0.3, w - 2.6, 7.6, 3.7); c.clip();
  for (let x = -4; x < w; x += 6) line(c, [[x, 8], [x + 5, 0]], 'rgba(60,24,4,.4)', 0.7); c.fillStyle = '#d9d5cf'; c.fillRect(w - 7.4, 0, 8, 9); c.fillStyle = '#ff5a1f'; c.fillRect(w - 7.8, 0, 1.4, 9); c.fillStyle = 'rgba(255,240,210,.4)'; c.fillRect(3, 1.1, w - 12, 1); const m = w * 0.34; c.fillStyle = '#ffd968'; c.fillRect(m - 1.2, 0, 10.4, 9); c.fillStyle = '#c8323c'; c.fillRect(m, 0, 8, 9); ell(c, m + 4, 4, 2.3, 2.3, '#ffe28a', '#7d560a', 0.5); c.restore();
}
export function board(c, w) { // a cigar roller's cutting board, used for moving platforms
  rr(c, 0, -0.6, w, 9.2, 2.6, INK); rr(c, 1, 0.3, w - 2, 7.4, 2, lg(c, 0, 0, 0, 8, '#ffe0a6', '#d99a4a', '#8f5a20')); for (let x = 7; x < w - 5; x += 9) line(c, [[x, 2.6], [x + 5, 2.4]], 'rgba(90,46,8,.4)', 0.8); for (const x of [1, w - 6]) { rr(c, x, 0.3, 5, 7.4, 1.4, '#ffd25a', '#7d560a', 0.6); ell(c, x + 2.5, 4, 1, 1, '#7d560a'); } c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(6.5, 0.8, w - 13, 0.9);
}
function gate(c) { c.fillStyle = '#241c1b'; c.fillRect(0, 0, 16.3, 16.3); for (const x of [2, 8.4]) { rr(c, x, -0.5, 5, 17.4, 0, lg(c, x, 0, x + 5, 0, '#5a504e', '#b9aeab', '#4a4240')); } rr(c, 0, 5.4, 16.3, 4.4, 0, '#8a7f7c', '#1b1312', 0.8); for (const x of [4.5, 11]) ell(c, x, 7.6, 1.1, 1.1, '#ff7a2a'); }
function belt(c, L, x, y) {
  c.fillStyle = '#b39a6e'; c.fillRect(0, 9, 16.3, 7.4); c.fillStyle = INK; c.fillRect(-0.1, -0.8, 16.5, 11.4); c.fillStyle = '#4b4e57'; c.fillRect(0, 0.4, 16.4, 9); c.fillStyle = '#2c2e35'; c.fillRect(0, 3, 16.4, 4.4); ell(c, 4, 5.2, 1.9, 1.9, '#9aa3ad', INK, 0.6); ell(c, 12, 5.2, 1.9, 1.9, '#9aa3ad', INK, 0.6);
}
export function beltArrows(c, x, y, dir, t) { const o = ((t * 0.9 * dir) % 8 + 8) % 8; c.save(); c.beginPath(); c.rect(x, y - 0.2, 16.3, 3.4); c.clip(); for (let i = -1; i < 3; i++) { const X = x + i * 8 + o; poly(c, dir > 0 ? [[X, y], [X + 3, y], [X + 5, y + 1.6], [X + 3, y + 3.2], [X, y + 3.2], [X + 2, y + 1.6]] : [[X + 5, y], [X + 2, y], [X, y + 1.6], [X + 2, y + 3.2], [X + 5, y + 3.2], [X + 3, y + 1.6]], '#ffc93d'); } c.restore(); }

export function springTile(c, x, y, k) {
  const sq = k > 0 ? Math.sin((k / 14) * Math.PI) * 6 : 0, top = y + 1 + (k > 7 ? sq : -sq * 0.5);
  for (let i = 0; i < 4; i++) { const yy = top + 5 + ((y + 15 - top - 5) * i) / 3.4; ell(c, x + 8, yy, 5.6, 1.7, null, INK, 2.8); ell(c, x + 8, yy, 5.6, 1.7, null, '#e8edf2', 1.4); }
  rr(c, x + 0.6, top - 0.6, 15, 6, 2.8, lg(c, 0, top, 0, top + 6, '#ff8a6a', '#e8392f', '#9c1d1a'), INK, 1.1); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x + 3, top + 0.8, 9, 1); rr(c, x + 0.6, y + 13.4, 15, 2.7, 0.8, '#8a5a30', INK, 0.8);
}

// Guillotine cutter
export function cutter(c, k, st, t) {
  const x = k.x + (st.phase === 'warn' ? Math.sin(t * 1.4) * 1.3 : 0), y = k.y + st.off;
  c.fillStyle = '#3a4049'; c.fillRect(k.x - 9.5, k.y - 40, 2.4, 40 + st.off + 4); c.fillRect(k.x + 7.1, k.y - 40, 2.4, 40 + st.off + 4); c.fillStyle = '#aab4bf'; c.fillRect(k.x - 9, k.y - 40, 0.9, 40 + st.off); c.fillRect(k.x + 7.6, k.y - 40, 0.9, 40 + st.off);
  c.save(); c.translate(x, y);
  rr(c, -14, 0, 28, 18, 3.4, lg(c, -14, 0, 14, 18, '#f4f9fc', '#9fb0bd', '#5f707d'), INK, 1.3);
  poly(c, [[-13, 17], [-13, 21], [-8.7, 24], [-4.3, 21], [0, 24], [4.3, 21], [8.7, 24], [13, 21], [13, 17]], lg(c, 0, 17, 0, 24, '#dfe9ef', '#ffffff'), INK, 1.1);
  const hot = st.phase === 'warn' || st.phase === 'slam'; for (const d of [-5.4, 5.4]) { ell(c, d, 8.4, 3.6, 4, hot ? '#ffd05a' : '#fff', INK, 1); ell(c, d, 9.6, 1.5, 2, '#1b0d06'); } line(c, [[-10.4, 3.4], [-2, 6]], INK, 1.9); line(c, [[10.4, 3.4], [2, 6]], INK, 1.9); for (const d of [-11.4, 11.4]) ell(c, d, 14.4, 1.2, 1.2, '#4a5866');
  c.restore();
}

export function checkpoint(c, cp, lit, t, pop) {
  const x = cp.x, y = cp.y; line(c, [[x, y], [x, y - 32]], INK, 6, 'butt'); line(c, [[x, y], [x, y - 32]], '#f3d49a', 4, 'butt'); line(c, [[x + 1, y], [x + 1, y - 32]], '#cf9f57', 1.2, 'butt');
  ell(c, x, y - 36, 5.4, 6.6, lit ? '#4a2a1c' : lg(c, 0, y - 42, 0, y - 30, '#ff8a6a', '#c01f1f'), INK, 1.1); ell(c, x, y - 0.5, 9, 2.6, '#6d4117', INK, 0.9);
  if (lit) flame(c, x, y - 36, 9 + Math.sin(t * 0.3) * 1.4 + pop * 0.3, t); else ell(c, x - 1.8, y - 38.6, 1.6, 1.1, 'rgba(255,255,255,.6)');
}
export function flame(c, x, y, h, t) {
  glow(c, x, y - h * 0.4, h * 2.6, '#ff8a1f', 0.55); const w = h * 0.52, s = Math.sin(t * 0.35) * w * 0.25;
  for (const [k, col] of [[1, '#ff5a1f'], [0.72, '#ffa51f'], [0.42, '#fff0a8']]) { c.beginPath(); c.moveTo(x - w * k, y + 1); c.bezierCurveTo(x - w * k * 1.3, y - h * 0.5 * k, x + s, y - h * 0.6 * k, x + s, y - h * 1.35 * k); c.bezierCurveTo(x + w * k * 0.4 + s, y - h * 0.7 * k, x + w * k * 1.3, y - h * 0.5 * k, x + w * k, y + 1); c.quadraticCurveTo(x, y + h * 0.3 * k, x - w * k, y + 1); c.fillStyle = col; c.fill(); }
}

// The goal: a towering lit cigar to grab, and the lounge behind it
export function goalPole(c, g, t, flagY) {
  const x = g.x, y = g.y, top = y - 156;
  rr(c, x - 5.6, top, 11.2, 156, 3, INK); rr(c, x - 4.4, top + 1, 8.8, 155, 2, lg(c, x - 4.4, 0, x + 4.4, 0, '#5f3414', '#9a5f2c', '#d29a58', '#8a5023', '#54290d')); c.save(); c.beginPath(); c.rect(x - 4.4, top, 8.8, 156); c.clip(); for (let i = -6; i < 160; i += 9) line(c, [[x - 6, top + i + 6], [x + 6, top + i]], 'rgba(60,24,4,.45)', 0.7); c.fillStyle = lg(c, x - 5, 0, x + 5, 0, '#8b8783', '#ece8e2', '#8b8783'); c.fillRect(x - 5, top, 10, 11); c.fillStyle = '#ff5a1f'; c.fillRect(x - 5, top + 10, 10, 2.4); c.restore();
  glow(c, x, top + 4, 26, '#ff8a1f', 0.6 + Math.sin(t * 0.12) * 0.15); ell(c, x, top + 1, 4.6, 1.9, '#ff7a2a', INK, 0.8); ell(c, x, top + 0.8, 2.6, 0.9, '#ffe07a');
  for (const [yy, h, col] of [[y - 26, 17, '#c8323c']]) { rr(c, x - 7, yy - 1.6, 14, h + 3.2, 1, '#ffd968', INK, 1); c.fillStyle = col; c.fillRect(x - 6.4, yy, 12.8, h); star(c, x, yy + h / 2, 4.6, 2, '#ffe28a', '#7d560a', 0.6); }
  rr(c, x - 13, y - 5, 26, 5.4, 1.6, '#8a5a30', INK, 1);
  // Pennant
  const fy = flagY ?? top + 20, w = Math.sin(t * 0.1) * 2; c.beginPath(); c.moveTo(x - 5, fy); c.quadraticCurveTo(x - 16, fy - 2 + w, x - 28, fy + 3 + w); c.lineTo(x - 22, fy + 8 + w); c.lineTo(x - 28, fy + 14 + w); c.quadraticCurveTo(x - 16, fy + 12 + w, x - 5, fy + 16); c.closePath(); c.fillStyle = lg(c, x - 28, 0, x - 5, 0, '#e8392f', '#ff6a55'); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); star(c, x - 14, fy + 7.4 + w * 0.6, 4, 1.7, '#ffe28a');
}
export function lounge(c, x, y, t, F) {
  c.save(); c.translate(x, y);
  rr(c, 0, -74, 92, 74, 2, INK); rr(c, 1.4, -72.6, 89.2, 72.6, 1, lg(c, 0, -74, 0, 0, '#2f8f8a', '#1c5f63')); c.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 8; i < 90; i += 8) c.fillRect(i, -72, 0.8, 72);
  poly(c, [[-6, -72], [46, -98], [98, -72]], lg(c, 0, -98, 0, -72, '#e0603f', '#a8351f'), INK, 1.6); line(c, [[2, -73.6], [90, -73.6]], '#ffb48f', 1.2);
  rr(c, 11, -71, 70, 17, 3, '#2b0f1f', INK, 1); c.font = `400 13px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const on = Math.sin(t * 0.09) > -0.9; c.fillStyle = on ? '#ffd968' : '#8a6a3a'; if (on) { c.shadowColor = '#ff7a2a'; c.shadowBlur = 14; } c.fillText('Lounge', 46, -61.6); c.shadowBlur = 0;
  rr(c, 34, -42, 24, 42, [12, 12, 0, 0], '#4a1f0a', INK, 1.5); c.fillStyle = lg(c, 0, -42, 0, 0, '#ffd98a', '#ff9a3c'); c.beginPath(); c.roundRect(36.5, -39.4, 19, 39.4, [9.5, 9.5, 0, 0]); c.fill(); glow(c, 46, -18, 40, '#ffb04a', 0.45); rr(c, 38, -15, 6.4, 15, 0, 'rgba(90,30,10,.35)');
  for (const wx of [6.5, 67]) { rr(c, wx, -44, 19, 22, 2, '#ffe0a0', INK, 1.3); line(c, [[wx + 9.5, -44], [wx + 9.5, -22]], INK, 1); line(c, [[wx, -33], [wx + 19, -33]], INK, 1); poly(c, [[wx - 2.6, -44], [wx + 21.6, -44], [wx + 24, -37.4], [wx - 5, -37.4]], '#ff6a55', INK, 1); for (let i = 0; i < 4; i++) poly(c, [[wx - 1 + i * 6.6, -43.6], [wx + 2.2 + i * 6.6, -43.6], [wx + 1.6 + i * 7, -37.8], [wx - 2.6 + i * 7, -37.8]], '#fff3dc'); }
  c.restore();
}
