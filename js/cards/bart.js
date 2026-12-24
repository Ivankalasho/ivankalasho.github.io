// The bones themselves, and the wooden table they get slammed on. A bone stands upright here, its small number on top.
import { tile, tiles } from './bones.js';
import { sheet, star8 } from './cart.js';

const TAU = Math.PI * 2, X = 0.27, INK = ['', '#1488c4', '#1b8a3e', '#d42a2a', '#7d4a1c', '#2340a8', '#dd7a00', '#c42f94', '#0b7d7a', '#6a34bd'];
const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [1, 1]], [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]], [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]];
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

function body(c, w) {
  const h = w * 2, r = w * 0.17, p = w * 0.02; box(c, p, p, w - 2 * p, h - 2 * p, r); c.fillStyle = '#a07a42'; c.fill(); let g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#fffdf6'); g.addColorStop(0.55, '#fbf1da'); g.addColorStop(1, '#ecd9b2'); box(c, p * 1.8, p * 1.8, w - 3.6 * p, h - 3.6 * p, r * 0.94); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.lineWidth = w * 0.05; c.strokeStyle = 'rgba(255,255,255,.85)'; box(c, w * 0.045, w * 0.045, w * 0.94, h * 0.97, r * 0.9); c.stroke(); c.strokeStyle = 'rgba(140,96,40,.22)'; box(c, -w * 0.01, -w * 0.01, w * 0.965, h * 0.98, r); c.stroke(); c.lineWidth = 1; for (let i = 0; i < 9; i++) { c.strokeStyle = `rgba(150,110,50,${0.03 + (i % 3) * 0.02})`; c.beginPath(); c.moveTo((i * w) / 8, 0); c.bezierCurveTo((i * w) / 8 + w * 0.06, h * 0.3, (i * w) / 8 - w * 0.06, h * 0.7, (i * w) / 8 + w * 0.03, h); c.stroke(); } c.restore();
}
function half(c, n, x, y, w) { // drilled dots, dark at the top where the light doesn't reach
  const r = w * (n > 6 ? 0.098 : 0.115), d = w * X; for (const [a, b] of PIPS[n]) { const px = x + a * d, py = y + b * d; c.beginPath(); c.arc(px, py + r * 0.16, r * 1.1, 0, TAU); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(); c.beginPath(); c.arc(px, py, r, 0, TAU); c.fillStyle = INK[n]; c.fill(); const g = c.createLinearGradient(0, py - r, 0, py + r); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(0.5, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(255,255,255,.22)'); c.fillStyle = g; c.fill(); }
}
export function drawBone(c, id, w) {
  body(c, w); const [a, b] = tile(id); c.strokeStyle = 'rgba(90,55,20,.75)'; c.lineWidth = w * 0.03; c.lineCap = 'round'; c.beginPath(); c.moveTo(w * 0.14, w); c.lineTo(w * 0.86, w); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = w * 0.014; c.beginPath(); c.moveTo(w * 0.14, w * 1.025); c.lineTo(w * 0.86, w * 1.025); c.stroke();
  const g = c.createRadialGradient(w * 0.47, w * 0.96, w * 0.01, w * 0.5, w, w * 0.07); g.addColorStop(0, '#fff3c0'); g.addColorStop(0.5, '#e0a52c'); g.addColorStop(1, '#8a5a0c'); c.fillStyle = g; c.beginPath(); c.arc(w * 0.5, w, w * 0.065, 0, TAU); c.fill(); half(c, a, w * 0.5, w * 0.515, w); half(c, b, w * 0.5, w * 1.485, w);
}
export function drawBack(c, w) { body(c, w); c.strokeStyle = '#c8922c'; c.lineWidth = w * 0.03; box(c, w * 0.13, w * 0.13, w * 0.74, w * 1.74, w * 0.1); c.stroke(); star8(c, w * 0.5, w, w * 0.31, '#b3221c'); star8(c, w * 0.5, w, w * 0.2, '#ffd76a'); c.beginPath(); c.arc(w * 0.5, w, w * 0.07, 0, TAU); c.fillStyle = '#b3221c'; c.fill(); for (const y of [0.36, 1.64]) star8(c, w * 0.5, w * y, w * 0.09, '#c8922c'); }

// All 55 and the back in one picture. BACKS is where the back is.
export const BACKS = tiles(9), bone = (id) => { const i = id === null ? BACKS : id; return `${((i % 11) / 10) * 100}% ${(Math.floor(i / 11) / 5) * 100}%`; };
// The small ones are ready first and stand in for the big ones until those are done: { bmini, bbig }, two promises
let made = null; export const boneSheets = () => (made ||= (() => { const one = (w) => sheet(w, w * 2, (c, i) => (i === BACKS ? drawBack(c, w) : drawBone(c, i, w)), 11, 6, BACKS + 1), bmini = one(76); return { bmini, bbig: bmini.then(() => one(140)) }; })());

// Planks of old dark wood in a brass rim
export function drawTable(cv, w, h, dpr = 1) {
  const k = Math.min(dpr, 2); cv.width = Math.round(w * k); cv.height = Math.round(h * k); const c = cv.getContext('2d'); c.scale(k, k); let s = 9; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, n = Math.max(4, Math.round(h / 62)), ph = h / n; c.fillStyle = '#2a1109'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const y = i * ph; for (let x = -R() * 260; x < w;) { const L = 230 + R() * 260, t = R(), g = c.createLinearGradient(0, y, 0, y + ph); g.addColorStop(0, `rgb(${112 + t * 26},${56 + t * 16},${26 + t * 8})`); g.addColorStop(1, `rgb(${82 + t * 20},${38 + t * 12},${17 + t * 6})`); c.save(); c.beginPath(); c.rect(x + 0.8, y + 0.8, L - 1.6, ph - 1.6); c.clip(); c.fillStyle = g; c.fillRect(x, y, L, ph); for (let q = 0; q < ph / 2.4; q++) { const yy = y + R() * ph; c.strokeStyle = R() < 0.6 ? `rgba(28,8,0,${0.08 + R() * 0.17})` : 'rgba(255,190,120,.06)'; c.lineWidth = 0.7 + R(); c.beginPath(); c.moveTo(x, yy); c.bezierCurveTo(x + L * 0.3, yy + (R() - 0.5) * 9, x + L * 0.6, yy + (R() - 0.5) * 9, x + L, yy + (R() - 0.5) * 4); c.stroke(); } if (R() < 0.35) { const kx = x + L * (0.2 + R() * 0.6), ky = y + ph * (0.3 + R() * 0.4); for (let q = 4; q > 0; q--) { c.strokeStyle = 'rgba(30,8,0,.3)'; c.lineWidth = 1; c.beginPath(); c.ellipse(kx, ky, q * 4.4, q * 2, 0, 0, TAU); c.stroke(); } } c.restore(); x += L; } }
  let g = c.createRadialGradient(w * 0.5, h * 0.4, h * 0.15, w * 0.5, h * 0.5, w * 0.62); g.addColorStop(0, 'rgba(255,196,110,.3)'); g.addColorStop(0.5, 'rgba(255,170,80,.04)'); g.addColorStop(1, 'rgba(16,3,0,.62)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#e0a52c'; c.lineWidth = 2.5; box(c, 5, 5, w - 10, h - 10, 20); c.stroke(); c.lineWidth = 1; c.strokeStyle = 'rgba(255,215,130,.4)'; box(c, 10, 10, w - 20, h - 20, 16); c.stroke();
}
// The picture on the game shelf
export function drawShelf(c) { for (const [id, x, y, a, w] of [[20, 36, 38, -0.34, 24], [27, 83, 40, 0.3, 24], [14, 59, 37, 0, 27]]) { c.save(); c.translate(x, y); c.rotate(a); c.translate(-w / 2, -w); c.shadowColor = 'rgba(20,4,0,.6)'; c.shadowBlur = 6; c.shadowOffsetY = 3; c.beginPath(); c.roundRect(1, 1, w - 2, w * 2 - 2, 4); c.fillStyle = '#fff'; c.fill(); c.shadowColor = 'transparent'; drawBone(c, id, w); c.restore(); } }
