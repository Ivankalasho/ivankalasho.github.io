// The Last Card deck: red fire, blue water, green leaves and yellow stars. Every card says what it does in plain words.
import { sheet, star8 } from './cart.js';
import { type, color, isWild, WILD } from './last.js';

const TAU = Math.PI * 2, INK = '#1b0d18', CREAM = '#fff8e6', GOLD = '#ffc93d'; export const TONES = [['#ff5a46', '#c2141f', '#8d0b1c'], ['#3fa8ff', '#1259c9', '#0b3a92'], ['#3fcf6e', '#0f8a3c', '#07602a'], ['#ffd63a', '#f2a100', '#b86c00']], NAMES = ['Red', 'Blue', 'Green', 'Yellow'];
export const pic = (id) => (id === null ? null : isWild(id) ? 200 + (type(id) === WILD ? 0 : 1) : color(id) * 13 + type(id)); // which picture on the sheet, the way place() in cart.js counts them
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

// One shape for each color, so you can tell them apart without seeing the color
export function shape(c, k, x, y, r, col) {
  c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = col; c.beginPath();
  if (k === 0) { c.moveTo(0.08, -1.05); c.bezierCurveTo(0.2, -0.45, 0.85, -0.25, 0.78, 0.4); c.bezierCurveTo(0.7, 1.15, -0.7, 1.15, -0.78, 0.4); c.bezierCurveTo(-0.82, 0, -0.55, -0.2, -0.45, -0.55); c.bezierCurveTo(-0.3, -0.35, -0.2, -0.3, -0.16, -0.15); c.bezierCurveTo(-0.1, -0.5, -0.12, -0.8, 0.08, -1.05); }
  else if (k === 1) { c.moveTo(0, -1.05); c.bezierCurveTo(0.35, -0.45, 0.78, -0.05, 0.78, 0.35); c.bezierCurveTo(0.78, 1.18, -0.78, 1.18, -0.78, 0.35); c.bezierCurveTo(-0.78, -0.05, -0.35, -0.45, 0, -1.05); }
  else if (k === 2) { c.moveTo(0, -1.05); c.bezierCurveTo(0.95, -0.5, 0.95, 0.45, 0.09, 0.82); c.lineTo(0.09, 1.08); c.lineTo(-0.09, 1.08); c.lineTo(-0.09, 0.82); c.bezierCurveTo(-0.95, 0.45, -0.95, -0.5, 0, -1.05); }
  else for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, q = i % 2 ? 0.46 : 1.08; c[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, 0.06 - Math.cos(a) * q); }
  c.closePath(); c.fill(); c.restore();
}
function arrow(c, x0, y0, cx, cy, x1, y1, t, col) { const a = Math.atan2(y1 - cy, x1 - cx), hx = x1 - Math.cos(a) * t * 1.5, hy = y1 - Math.sin(a) * t * 1.5; c.strokeStyle = c.fillStyle = col; c.lineWidth = t; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, hx, hy); c.stroke(); c.beginPath(); c.moveTo(x1 + Math.cos(a) * t * 0.5, y1 + Math.sin(a) * t * 0.5); c.lineTo(hx - Math.sin(a) * t * 1.55, hy + Math.cos(a) * t * 1.55); c.lineTo(hx + Math.sin(a) * t * 1.55, hy - Math.cos(a) * t * 1.55); c.closePath(); c.fill(); }
// The sign for skip, reverse, +2, or a number
function sign(c, t, x, y, r, col, disp) {
  if (t === 10) { arrow(c, x - r * 0.8, y + r * 0.28, x, y - r * 1.25, x + r * 0.8, y + r * 0.28, r * 0.25, col); c.beginPath(); c.arc(x, y + r * 0.42, r * 0.27, 0, TAU); c.fillStyle = col; c.fill(); }
  else if (t === 11) { arrow(c, x - r * 0.78, y - r * 0.3, x, y - r * 0.36, x + r * 0.82, y - r * 0.3, r * 0.27, col); arrow(c, x + r * 0.78, y + r * 0.42, x, y + r * 0.48, x - r * 0.82, y + r * 0.42, r * 0.27, col); }
  else { const s = t === 12 ? '+2' : t === 14 ? '+4' : String(t); c.save(); c.translate(x, y); c.font = disp ? `400 ${r * (s.length > 1 ? 1.5 : 1.95)}px "Shrikhand", serif` : `800 ${r * 2.25}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const m = c.measureText(s), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent; c.fillStyle = col; c.fillText(s, disp ? -r * 0.05 : 0, (up - dn) / 2); if (!disp && (t === 6 || t === 9)) c.fillRect(-r * 0.42, up / 2 + r * 0.1, r * 0.84, r * 0.14); c.restore(); }
}
const quad = (c, x, y, w, h) => [[0, 0, 0], [1, 1, 0], [3, 0, 1], [2, 1, 1]].forEach(([k, a, b]) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, TONES[k][0]); g.addColorStop(1, TONES[k][1]); c.fillStyle = g; c.fillRect(x + (a * w) / 2, y + (b * h) / 2, w / 2 + 1, h / 2 + 1); });
const paper = (c, w, h) => { box(c, 1, 1, w - 2, h - 2, w * 0.1); c.fillStyle = INK; c.fill(); box(c, w * 0.016, w * 0.016, w * 0.968, h - w * 0.032, w * 0.09); c.strokeStyle = GOLD; c.lineWidth = w * 0.014; c.stroke(); };

// i: 0 to 51 are color * 13 + type, 52 the wild one, 53 the wild +4, 54 the back
function face(c, i, w, h) {
  paper(c, w, h); const m = w * 0.05, wild = i >= 52, k = wild ? -1 : Math.floor(i / 13), t = wild ? i - 39 : i % 13; c.save(); box(c, m, m, w - 2 * m, h - 2 * m, w * 0.065); c.clip(); if (i === 54) { back(c, w, h); c.restore(); return; }
  if (wild) quad(c, 0, 0, w, h); else { const g = c.createLinearGradient(0, 0, w * 0.35, h); g.addColorStop(0, TONES[k][0]); g.addColorStop(0.55, TONES[k][1]); g.addColorStop(1, TONES[k][2]); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) shape(c, k, (x + (y % 2 ? 0.5 : 0)) * w * 0.25, y * h * 0.165, w * 0.045, 'rgba(255,255,255,.13)'); }
  const x = w * 0.61, y = h * 0.6, r = w * 0.32, col = wild ? INK : TONES[k][1], dark = wild ? INK : TONES[k][2]; c.beginPath(); c.arc(x, y + r * 0.07, r * 1.03, 0, TAU); c.fillStyle = 'rgba(20,4,10,.35)'; c.fill(); star8(c, x, y, r * 1.2, GOLD, 0.86); const g = c.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f8e8c4'); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = w * 0.012; c.strokeStyle = dark; c.beginPath(); c.arc(x, y, r * 0.9, 0, TAU); c.stroke();
  if (t === 13) { c.save(); c.beginPath(); c.arc(x, y, r * 0.74, 0, TAU); c.clip(); quad(c, x - r, y - r, r * 2, r * 2); c.restore(); star8(c, x, y, r * 0.42, CREAM, 0.5); } else { sign(c, t, x + r * 0.03, y + r * 0.05, r * (t < 10 ? 0.8 : t === 11 || t === 10 ? 0.74 : 0.74), dark, true); sign(c, t, x, y, r * (t < 10 ? 0.8 : 0.74), col, true); }
  const word = { 10: 'SKIP', 11: 'REVERSE', 12: 'TAKE 2', 13: 'ANY COLOR', 14: 'TAKE 4' }[t]; if (word) { c.fillStyle = INK; box(c, w * 0.2, h * 0.865, w * 0.82, h * 0.105, h * 0.02); c.fill(); c.font = `800 ${w * 0.135}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(word, w * 0.585, h * 0.921); }
  corner(c, i, t, k, w * 0.235, w * 0.27, w * 0.2, w * 0.6, w * 0.115); c.restore();
}
function corner(c, i, t, k, x, y, r, y2, q) { const ink = k === 3 ? '#4a2200' : '#fff'; if (k < 0) { c.beginPath(); c.arc(x, y, r * 1.02, 0, TAU); c.fillStyle = INK; c.fill(); if (t === 14) sign(c, 14, x, y, r * 0.72, '#fff'); else star8(c, x, y, r * 0.75, GOLD, 0.5); return; } if (k !== 3) { c.save(); c.translate(r * 0.07, r * 0.09); sign(c, t, x + (t > 9 ? r * 0.08 : 0), y, t === 10 || t === 11 ? r * 0.8 : t === 12 ? r * 0.72 : r, 'rgba(20,4,10,.35)'); c.restore(); } sign(c, t, x + (t > 9 ? r * 0.08 : 0), y, t === 10 || t === 11 ? r * 0.8 : t === 12 ? r * 0.72 : r, ink); shape(c, k, x, y2, q, ink); }
function small(c, i, w, h) { // small on the screen: just the sign, as big as it goes
  if (i === 54) { paper(c, w, h); c.save(); box(c, w * 0.05, w * 0.05, w * 0.9, h - w * 0.1, w * 0.065); c.clip(); back(c, w, h); c.restore(); return; } paper(c, w, h); const wild = i >= 52, k = wild ? -1 : Math.floor(i / 13), t = wild ? i - 39 : i % 13; c.save(); box(c, w * 0.05, w * 0.05, w * 0.9, h - w * 0.1, w * 0.065); c.clip(); if (wild) quad(c, 0, 0, w, h); else { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, TONES[k][0]); g.addColorStop(1, TONES[k][1]); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  corner(c, i, t, k, w * 0.3, h * 0.24, w * 0.24, h * 0.58, w * 0.15); if (!wild) shape(c, k, w * 0.68, h * 0.77, w * 0.2, 'rgba(255,255,255,.4)'); c.restore();
}
function back(c, w, h) { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#6a2a86'); g.addColorStop(0.5, '#3c1156'); g.addColorStop(1, '#22083a'); c.fillStyle = g; c.fillRect(0, 0, w, h); const s = w / 4.4; for (let y = -1; y < 9; y++) for (let x = -1; x < 6; x++) shape(c, (x + y + 8) % 4, (x + (y % 2 ? 0.5 : 0)) * s + s * 0.4, y * s * 0.84 + s * 0.5, s * 0.17, 'rgba(255,201,61,.32)'); c.beginPath(); c.arc(w / 2, h / 2, w * 0.33, 0, TAU); c.fillStyle = INK; c.fill(); c.strokeStyle = GOLD; c.lineWidth = w * 0.022; c.stroke(); for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + Math.PI / 4; shape(c, k, w / 2 + Math.cos(a) * w * 0.17, h / 2 + Math.sin(a) * w * 0.17, w * 0.1, TONES[k][0]); } }

// The small ones are ready first and stand in for the big ones until those are done: { mini, big }, two promises
let made = null; export const lastSheets = () => (made ||= (() => { const mini = (async () => { try { await Promise.all(['800 40px "Barlow Condensed"', '400 40px "Shrikhand"'].map((f) => document.fonts.load(f, '0123456789+'))); } catch { /* the plain font will do */ } return sheet(132, 189, small); })(); return { mini, big: mini.then(() => sheet(240, 344, face)) }; })());
// The picture on the game shelf
export function drawShelf(c) { [[11, 34, -0.36], [13 + 7, 50, -0.12], [26 + 10, 67, 0.12], [39 + 12, 84, 0.36]].forEach(([i, x, a]) => { c.save(); c.translate(x, 40 + Math.abs(a) * 14); c.rotate(a); c.scale(37 / 240, 37 / 240); c.translate(-120, -172); c.shadowColor = 'rgba(10,0,20,.6)'; c.shadowBlur = 5; face(c, i, 240, 344); c.restore(); }); }
