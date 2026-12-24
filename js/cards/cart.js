// The Con Con deck, drawn once into two picture sheets: big faces for your hand, bold small ones for the table.
// The backs and the felt borrow the blue and gold glazed brick and the eight-pointed star of the Ishtar Gate.
import { Cache } from '../art.js';
import { drawHero } from '../hero.js';
import { isJ, suit, rank, RANKS } from './rules.js';

const RED = '#d3202a', BLACK = '#1c1430', GOLD = '#ffc93d', GILT = '#b5790f', LAPIS = '#143c8c', DEEP = '#0b2458', CREAM = '#fffaf0';
export const COLS = 11, ROWS = 5, BACK = 54;
export const cell = (c) => (c === null ? BACK : isJ(c) ? 52 + ((c - 200) % 2) : c % 52);
export const place = (c) => { const i = cell(c); return `${((i % COLS) / (COLS - 1)) * 100}% ${(Math.floor(i / COLS) / (ROWS - 1)) * 100}%`; };

// Suits are drawn as shapes: phones like to turn the typed ones into emoji.
export function pip(c, s, x, y, r, col = s % 2 ? RED : BLACK) {
  c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = col; c.beginPath();
  if (s === 1) { c.moveTo(0, 0.95); c.bezierCurveTo(-1.35, -0.05, -0.95, -1, -0.45, -0.95); c.bezierCurveTo(-0.15, -0.93, 0, -0.68, 0, -0.5); c.bezierCurveTo(0, -0.68, 0.15, -0.93, 0.45, -0.95); c.bezierCurveTo(0.95, -1, 1.35, -0.05, 0, 0.95); }
  else if (s === 3) { c.moveTo(0, -1); c.quadraticCurveTo(0.3, -0.4, 0.74, 0); c.quadraticCurveTo(0.3, 0.4, 0, 1); c.quadraticCurveTo(-0.3, 0.4, -0.74, 0); c.quadraticCurveTo(-0.3, -0.4, 0, -1); }
  else if (s === 0) { c.moveTo(0, -1); c.bezierCurveTo(1.3, -0.02, 1.02, 0.66, 0.5, 0.6); c.bezierCurveTo(0.26, 0.57, 0.12, 0.44, 0.07, 0.32); c.quadraticCurveTo(0.1, 0.76, 0.34, 0.95); c.lineTo(-0.34, 0.95); c.quadraticCurveTo(-0.1, 0.76, -0.07, 0.32); c.bezierCurveTo(-0.12, 0.44, -0.26, 0.57, -0.5, 0.6); c.bezierCurveTo(-1.02, 0.66, -1.3, -0.02, 0, -1); }
  else { for (const [a, b] of [[0, -0.5], [-0.5, 0.16], [0.5, 0.16]]) { c.moveTo(a + 0.45, b); c.arc(a, b, 0.45, 0, 7); } c.moveTo(-0.3, -0.3); c.lineTo(0.3, -0.3); c.lineTo(0.3, 0.3); c.lineTo(-0.3, 0.3); c.fill(); c.beginPath(); c.moveTo(-0.22, 0.05); c.lineTo(0.22, 0.05); c.quadraticCurveTo(0.08, 0.72, 0.34, 0.95); c.lineTo(-0.34, 0.95); c.quadraticCurveTo(-0.08, 0.72, -0.22, 0.05); }
  c.fill(); c.restore();
}
export function star8(c, x, y, r, col, k = 0.56) { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = i % 2 ? r * k : r; c[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * q, y - Math.cos(a) * q); } c.closePath(); c.fillStyle = col; c.fill(); }
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

function back(c, w, h) {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1d55b8'); g.addColorStop(0.5, LAPIS); g.addColorStop(1, DEEP); box(c, 1, 1, w - 2, h - 2, w * 0.1); c.fillStyle = CREAM; c.fill(); c.save(); box(c, w * 0.05, w * 0.05, w * 0.9, h - w * 0.1, w * 0.07); c.clip(); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const s = w / 5; for (let y = -1; y < 8; y++) for (let x = -1; x < 6; x++) { const X = (x + (y % 2 ? 0.5 : 0)) * s + s * 0.5, Y = y * s * 0.86 + s * 0.4; star8(c, X, Y, s * 0.36, 'rgba(255,201,61,.36)'); star8(c, X, Y, s * 0.2, DEEP); c.beginPath(); c.arc(X, Y, s * 0.07, 0, 7); c.fillStyle = GOLD; c.fill(); } c.restore();
  c.strokeStyle = GOLD; c.lineWidth = w * 0.022; box(c, w * 0.085, w * 0.085, w * 0.83, h - w * 0.17, w * 0.05); c.stroke();
  c.beginPath(); c.arc(w / 2, h / 2, w * 0.27, 0, 7); c.fillStyle = DEEP; c.fill(); c.lineWidth = w * 0.02; c.stroke(); star8(c, w / 2, h / 2, w * 0.235, GOLD, 0.5); star8(c, w / 2, h / 2, w * 0.15, '#fff3c9', 0.6); c.beginPath(); c.arc(w / 2, h / 2, w * 0.055, 0, 7); c.fillStyle = RED; c.fill();
}
const paper = (c, w, h) => { box(c, 1, 1, w - 2, h - 2, w * 0.1); const g = c.createLinearGradient(0, 0, w * 0.4, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#fffdf7'); g.addColorStop(1, '#f6ecd9'); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(120,90,50,.022)'; for (let i = 0; i < h; i += 4) c.fillRect(0, i, w, 1.6); for (let i = 0; i < w; i += 4) c.fillRect(i, 0, 1.6, h); c.restore(); c.strokeStyle = 'rgba(60,30,10,.5)'; c.lineWidth = Math.max(1.5, w * 0.01); c.stroke(); };
const word = (c, t, x, y, px, col, font = '"Barlow Condensed"', wt = 800) => { c.font = `${wt} ${px}px ${font}, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); };
const corner = (c, w, r, s, col) => { const t = RANKS[r]; c.save(); if (t === '10') { c.translate(w * 0.225, 0); c.scale(0.78, 1); c.translate(-w * 0.225, 0); } word(c, t, w * 0.22, w * 0.265, w * 0.52, col); c.restore(); pip(c, s, w * 0.215, w * 0.655, w * 0.148); };
// A big glossy suit: light from above, a soft shadow under it
function gem(c, s, x, y, r) { const [a, b] = s % 2 ? ['#ff4d4a', '#b0101c'] : ['#4a3f78', '#120b22'], g = c.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, a); g.addColorStop(0.55, s % 2 ? RED : BLACK); g.addColorStop(1, b); pip(c, s, x + r * 0.05, y + r * 0.09, r, 'rgba(60,30,20,.2)'); pip(c, s, x, y, r, g); c.save(); c.globalAlpha = 0.3; pip(c, s, x - r * 0.06, y - r * 0.09, r * 0.74, (() => { const q = c.createLinearGradient(0, -1, 0, 0.35); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); return q; })()); c.restore(); }

// Who is on the picture cards: King, Queen, Jack for spades, hearts, clubs, diamonds
const COURT = { 13: [4, 0, 3, 2], 12: [5, 5, 5, 5], 11: [1, 3, 0, 1] }, CROWN = [0.445, 0.45, 0.45, 0.425, 0.435, 0.465], PANEL = [['#7a5fe0', '#2c1a78'], ['#ff8a6a', '#a01a2a'], ['#3fc08a', '#0c5a48'], ['#ffd25a', '#c0620c']];

function hero(c, art, ch, x, y, k, anim = 'idle') { c.save(); c.translate(x, y); c.scale(k, k); art.time = 40; drawHero(c, art, { x: 0, y: 0, face: 1, char: ch, power: 'big', anim, animT: 10 }); c.restore(); }
function crown(c, x, y, w, kind) {
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.strokeStyle = '#5a2c06'; c.lineWidth = w * 0.07; const g = c.createLinearGradient(0, -w * 0.5, 0, 0); g.addColorStop(0, '#fff0a8'); g.addColorStop(1, '#eba313'); c.fillStyle = g; c.beginPath();
  if (kind === 13) { c.moveTo(-w / 2, 0); c.lineTo(-w * 0.56, -w * 0.5); c.lineTo(-w * 0.26, -w * 0.24); c.lineTo(0, -w * 0.62); c.lineTo(w * 0.26, -w * 0.24); c.lineTo(w * 0.56, -w * 0.5); c.lineTo(w / 2, 0); } else if (kind === 12) { c.moveTo(-w * 0.48, 0); c.quadraticCurveTo(-w * 0.44, -w * 0.3, -w * 0.2, -w * 0.24); c.quadraticCurveTo(0, -w * 0.72, w * 0.2, -w * 0.24); c.quadraticCurveTo(w * 0.44, -w * 0.3, w * 0.48, 0); } else { c.moveTo(w * 0.2, -w * 0.2); c.quadraticCurveTo(w * 0.2, -w * 0.75, w * 0.62, -w * 0.7); c.quadraticCurveTo(w * 0.56, -w * 0.34, w * 0.34, -w * 0.18); c.moveTo(-w * 0.46, 0); c.lineTo(-w * 0.46, -w * 0.2); c.lineTo(w * 0.46, -w * 0.2); c.lineTo(w * 0.46, 0); }
  c.closePath(); c.stroke(); c.fill(); for (const [a, b, r, col] of kind === 13 ? [[-0.24, -0.1, 0.065, '#2f7de8'], [0, -0.13, 0.085, RED], [0.24, -0.1, 0.065, '#2f7de8']] : kind === 12 ? [[0, -0.28, 0.1, '#ff5aa0'], [-0.26, -0.1, 0.055, '#fff'], [0.26, -0.1, 0.055, '#fff']] : [[0, -0.1, 0.075, '#26a65b']]) { c.beginPath(); c.arc(a * w, b * w, r * w, 0, 7); c.fillStyle = col; c.fill(); } c.restore();
}
function face(c, art, id, w, h) {
  paper(c, w, h); if (id >= 52) { // jokers
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ff5f8f'); g.addColorStop(0.5, '#a34fe0'); g.addColorStop(1, '#1f8fe0'); c.save(); box(c, w * 0.06, w * 0.06, w * 0.88, h - w * 0.12, w * 0.07); c.clip(); c.fillStyle = id === 52 ? g : (() => { const q = c.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#ffd25a'); q.addColorStop(0.5, '#ff7a2a'); q.addColorStop(1, '#d3202a'); return q; })(); c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(w * 0.6, h * 0.56); c.arc(w * 0.6, h * 0.56, h, (i * Math.PI) / 6, (i * Math.PI) / 6 + 0.26); c.fillStyle = 'rgba(255,255,255,.15)'; c.fill(); } star8(c, w * 0.6, h * 0.56, w * 0.36, 'rgba(255,255,255,.92)', 0.62);
    hero(c, art, id === 52 ? 5 : 2, w * 0.6, h * 0.86, w / 62, 'cheer'); c.restore(); c.save(); c.translate(w * 0.17, h * 0.4); c.rotate(-Math.PI / 2); c.lineWidth = w * 0.05; c.strokeStyle = BLACK; c.lineJoin = 'round'; c.font = `800 ${w * 0.25}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText('JOKER', 0, 0); c.fillStyle = '#fff'; c.fillText('JOKER', 0, 0); c.restore(); star8(c, w * 0.17, h * 0.83, w * 0.09, '#fff'); return;
  }
  const s = suit(id), r = rank(id), col = s % 2 ? RED : BLACK; corner(c, w, r, s, col);
  if (r === 1) { const x = w * 0.655, y = h * 0.735; c.strokeStyle = GILT; for (const [q, l] of [[0.29, 0.011], [0.264, 0.005]]) { c.lineWidth = w * l; c.beginPath(); c.arc(x, y, w * q, 0, 7); c.stroke(); } for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; star8(c, x + Math.sin(a) * w * 0.29, y - Math.cos(a) * w * 0.29, w * (i % 2 ? 0.018 : 0.032), i % 2 ? GILT : GOLD); } star8(c, x, y, w * 0.25, s % 2 ? '#ffe3dc' : '#e4e3f6', 0.72); gem(c, s, x, y, w * 0.2); return; }
  if (r < 11) { gem(c, s, w * 0.645, h * 0.7, w * 0.285); return; }
  const x = w * 0.37, y = h * 0.045, W = w * 0.585, HH = h * 0.91, [a, b] = PANEL[s], arch = (i = 0) => { c.beginPath(); c.moveTo(x + i, y + HH - i); c.lineTo(x + i, y + W * 0.5); c.arc(x + W / 2, y + W * 0.5, W / 2 - i, Math.PI, 0); c.lineTo(x + W - i, y + HH - i); c.closePath(); }; c.save(); arch(); c.clip(); const g = c.createLinearGradient(0, y, 0, y + HH); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x, y, W, HH);
  for (let i = 0; i < 18; i++) { c.beginPath(); c.moveTo(x + W / 2, y + HH * 0.5); c.arc(x + W / 2, y + HH * 0.5, HH, (i * Math.PI) / 9, (i * Math.PI) / 9 + 0.17); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); } const gl = c.createRadialGradient(x + W / 2, y + HH * 0.48, 0, x + W / 2, y + HH * 0.48, W * 0.7); gl.addColorStop(0, 'rgba(255,255,255,.4)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gl; c.fillRect(x, y, W, HH);
  const ch = COURT[r][s]; hero(c, art, ch, x + W * 0.455, y + HH * 1.13, W / 16.4); c.fillStyle = b; c.fillRect(x, y + HH * 0.865, W, HH * 0.135); c.fillStyle = GOLD; c.fillRect(x, y + HH * 0.862, W, HH * 0.012); for (let i = 0; i < 4; i++) star8(c, x + W * (0.14 + i * 0.24), y + HH * 0.93, W * 0.075, GOLD); c.restore(); crown(c, x + W * 0.47, y + HH * CROWN[ch], W * 0.62, r); arch(); c.strokeStyle = GILT; c.lineWidth = w * 0.026; c.stroke(); arch(w * 0.004); c.strokeStyle = GOLD; c.lineWidth = w * 0.01; c.stroke();
}
function small(c, id, w, h) { // on the table: just the rank and the suit, as big as they go
  paper(c, w, h); if (id >= 52) { box(c, w * 0.07, w * 0.07, w * 0.86, h - w * 0.14, w * 0.07); const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ff5f8f'); g.addColorStop(0.5, '#a34fe0'); g.addColorStop(1, '#1f8fe0'); c.fillStyle = g; c.fill(); star8(c, w * 0.27, h * 0.24, w * 0.19, '#fff', 0.5); word(c, 'J', w * 0.27, h * 0.5, w * 0.36, '#fff'); star8(c, w * 0.66, h * 0.7, w * 0.24, 'rgba(255,255,255,.85)', 0.5); return; }
  const s = suit(id), col = s % 2 ? RED : BLACK, t = RANKS[rank(id)]; c.save(); c.translate(w * 0.27, h * 0.22); if (t === '10') c.scale(0.8, 1); word(c, t, 0, 0, w * 0.6, col); c.restore(); pip(c, s, w * 0.27, h * 0.56, w * 0.19); pip(c, s, w * 0.67, h * 0.76, w * 0.25);
}

// A joker that is standing in for a card: joker colours, with that card's number and suit on a white label
function standIn(c, id, w, h) {
  box(c, 1, 1, w - 2, h - 2, w * 0.1); const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ff5f8f'); g.addColorStop(0.5, '#a34fe0'); g.addColorStop(1, '#1f8fe0'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(60,30,10,.55)'; c.lineWidth = 2; c.stroke(); const s = suit(id), t = RANKS[rank(id)]; box(c, w * 0.045, w * 0.045, w * 0.47, h * 0.7, w * 0.07); c.fillStyle = '#fff'; c.fill();
  c.save(); c.translate(w * 0.28, h * 0.215); if (t === '10') c.scale(0.76, 1); word(c, t, 0, 0, w * 0.56, s % 2 ? RED : BLACK); c.restore(); pip(c, s, w * 0.28, h * 0.54, w * 0.185); star8(c, w * 0.28, h * 0.865, w * 0.125, '#fff', 0.5); c.save(); c.translate(w * 0.77, h * 0.5); c.rotate(-Math.PI / 2); c.font = `800 ${w * 0.4}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = w * 0.06; c.strokeStyle = BLACK; c.strokeText('JOKER', 0, 0); c.fillStyle = '#fff'; c.fillText('JOKER', 0, 0); c.restore();
}
export const placeAs = (f) => `${((f % 13) / 12) * 100}% ${(Math.floor(f / 13) / 3) * 100}%`;

let made = null;
// Draws n little pictures side by side into one image, a few at a time so the phone never freezes, and hands back its address
export async function sheet(w, h, draw, cols = COLS, rows = ROWS, n = BACK + 1) { const cv = document.createElement('canvas'); cv.width = w * cols; cv.height = h * rows; const c = cv.getContext('2d'); for (let i = 0; i < n; i++) { c.save(); c.translate((i % cols) * w, Math.floor(i / cols) * h); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(c, i, w, h); c.restore(); if (i % 16 === 15) await new Promise((r) => setTimeout(r)); } const url = await new Promise((r) => cv.toBlob((b) => r(b ? URL.createObjectURL(b) : cv.toDataURL()), 'image/png')); cv.width = cv.height = 0; return url; }
// Draws the sheets once and hands back their addresses.
export function deckSheets() {
  return (made ||= (async () => {
    try { await Promise.all(['800 40px "Barlow Condensed"', '400 40px "Shrikhand"'].map((f) => document.fonts.load(f, 'AKQJ10'))); } catch { /* the plain font will do */ }
    const art = new Cache(4);
    const big = await sheet(240, 344, (c, i, w, h) => (i === BACK ? back(c, w, h) : face(c, art, i, w, h))), mini = await sheet(132, 186, (c, i, w, h) => (i === BACK ? back(c, w, h) : small(c, i, w, h))), jk = await sheet(156, 222, standIn, 13, 4, 52); return { big, mini, jk };
  })());
}
// One card on its own, for pictures of the game
export function drawCard(c, art, id, w, h) { c.save(); c.scale(w / 240, h / 344); face(c, art, id, 240, 344); c.restore(); }
// The table: deep green felt in a wooden rim with a gold star border
export function drawFelt(cv, w, h, dpr = 1, tone = ['#1f8a62', '#136245', '#0a3d2d']) {
  const k = Math.min(dpr, 2); cv.width = Math.round(w * k); cv.height = Math.round(h * k); const c = cv.getContext('2d'); c.scale(k, k); const wood = c.createLinearGradient(0, 0, 0, h); wood.addColorStop(0, '#7a3a16'); wood.addColorStop(1, '#3a1608'); c.fillStyle = wood; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = i % 2 ? 'rgba(255,190,110,.05)' : 'rgba(20,4,0,.08)'; c.fillRect(0, (i * 53) % h, w, 1 + (i % 3)); }
  const m = 7, g = c.createRadialGradient(w * 0.55, h * 0.42, 20, w * 0.5, h * 0.5, w * 0.62); g.addColorStop(0, tone[0]); g.addColorStop(0.6, tone[1]); g.addColorStop(1, tone[2]); c.save(); box(c, m, m, w - m * 2, h - m * 2, 26); c.clip(); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const s = 46; for (let y = 0; y * s < h + s; y++) for (let x = 0; x * s < w + s; x++) { const X = x * s + (y % 2 ? s / 2 : 0), Y = y * s; star8(c, X, Y, 15, 'rgba(255,255,255,.028)', 0.6); star8(c, X, Y, 7, 'rgba(0,20,10,.07)', 0.6); } for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.04)'; c.fillRect((i * 97.3) % w, (i * 57.7) % h, 1.4, 1.4); } c.restore();
  c.lineWidth = 2.5; c.strokeStyle = GOLD; box(c, m, m, w - m * 2, h - m * 2, 26); c.stroke(); c.lineWidth = 1; c.strokeStyle = 'rgba(255,201,61,.45)'; box(c, m + 5, m + 5, w - m * 2 - 10, h - m * 2 - 10, 22); c.stroke();
}
