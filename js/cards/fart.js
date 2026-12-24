// The police line-up room for Find the Faker, drawn from code, and the little pictures that go with it.
import { INK, rr, line, lg, rg, ell } from '../art.js';
import { drawHead } from '../hero.js';

// w, h: the whole screen. y0: where the wall starts to show, y1: where the floor meets the wall, l, r: the safe sides
export function drawRoom(cv, w, h, dpr, { y0, y1, l, r }) {
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const c = cv.getContext('2d'); c.scale(dpr, dpr); c.fillStyle = lg(c, 0, 0, 0, y1, '#24405e', '#3c6283', '#31526f'); c.fillRect(0, 0, w, h);
  // Painted bricks, just enough to see
  const bh = Math.max(13, (y1 - y0) / 11), bw = bh * 2.3; c.lineWidth = 1; for (let y = y0 - bh * 3, k = 0; y < y1; y += bh, k++) { c.strokeStyle = 'rgba(10,24,42,.2)'; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); for (let x = (k % 2) * bw * 0.5; x < w; x += bw) { c.moveTo(x, y); c.lineTo(x, y + bh); } c.stroke(); c.strokeStyle = 'rgba(190,220,250,.055)'; c.beginPath(); c.moveTo(0, y + 1.2); c.lineTo(w, y + 1.2); c.stroke(); }
  // The height chart
  const n = 5, gap = (y1 - y0) / (n + 0.35), fs = Math.max(12, Math.min(19, gap * 0.52)); c.textBaseline = 'middle'; for (let i = 0; i <= n; i++) { const y = y0 + gap * (i + 0.28); if (y > y1 - 6) break; c.fillStyle = 'rgba(236,246,255,.38)'; c.fillRect(0, y - 1.5, w, 3); c.fillStyle = 'rgba(236,246,255,.15)'; c.fillRect(0, y + gap / 2 - 0.75, w, 1.5); for (const [x, a] of [[l + 3, 'left'], [r - 3, 'right']]) { const t = `${7 - i} ft`; c.font = `800 ${fs}px "Barlow Condensed", sans-serif`; c.textAlign = a; const m = c.measureText(t).width; rr(c, a === 'left' ? x - 4 : x - m - 4, y - fs * 0.62, m + 8, fs * 1.24, 4, '#ecf6ff'); c.fillStyle = '#24405e'; c.fillText(t, x, y + 0.5); } }
  // Floor
  c.fillStyle = lg(c, 0, y1, 0, h, '#6b5a5a', '#2c2227'); c.fillRect(0, y1, w, h - y1); c.fillStyle = '#1b2638'; c.fillRect(0, y1 - 6, w, 7); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(0, y1 - 6, w, 1.5);
  // Dark corners, and a warm glow from the ceiling
  c.fillStyle = rg(c, w / 2, y0 + (y1 - y0) * 0.45, Math.max(w, h) * 0.68, [0, 'rgba(255,240,190,.13)'], [0.5, 'rgba(12,20,38,.05)'], [1, 'rgba(6,10,24,.72)']); c.fillRect(0, 0, w, h); c.fillStyle = lg(c, 0, 0, 0, y0 + 14, 'rgba(6,10,24,.75)', 'rgba(6,10,24,0)'); c.fillRect(0, 0, w, y0 + 14);
}
// On the shelf: three of them in a row, one with a question mark
export function drawShelf(c, A) {
  rr(c, 8, 8, 102, 62, 9, lg(c, 0, 8, 0, 70, '#5480a4', '#2c4b68'), INK, 1.8); c.save(); c.beginPath(); c.roundRect(9, 9, 100, 60, 8); c.clip(); for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(236,246,255,.42)'; c.fillRect(8, 18 + i * 14, 102, 1.6); } c.fillStyle = 'rgba(255,236,150,.34)'; c.beginPath(); c.moveTo(51, 8); c.lineTo(67, 8); c.lineTo(80, 70); c.lineTo(38, 70); c.closePath(); c.fill(); c.restore();
  [[0, 27, 38], [5, 91, 38], [4, 59, 36]].forEach(([ch, x, y], i) => { drawHead(c, A, ch, x, y, i === 2 ? 2.15 : 1.8); const w = i === 2 ? 31 : 26, h = i === 2 ? 17 : 14, t = i === 2 ? '?' : ''; rr(c, x - w / 2, y + 14, w, h, 3, '#fff8e4', INK, 1.5); if (t) { c.fillStyle = '#d6281e'; c.font = '800 17px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y + 14 + h / 2 + 1); } else for (const k of [0, 1]) line(c, [[x - 8, y + 19 + k * 4.4], [x + (k ? 4 : 8), y + 19 + k * 4.4]], 'rgba(42,18,8,.55)', 1.5); });
}
// Said out loud: a little megaphone
export function horn(s = 40) { const cv = document.createElement('canvas'); cv.width = cv.height = s; const c = cv.getContext('2d'); c.scale(s / 24, s / 24); c.fillStyle = INK; c.beginPath(); c.moveTo(4, 9.5); c.lineTo(9, 9.5); c.lineTo(17, 4.5); c.lineTo(17, 19.5); c.lineTo(9, 14.5); c.lineTo(4, 14.5); c.closePath(); c.fill(); rr(c, 5.6, 14, 3.6, 6, 1.2, INK); c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(17, 12, 4.4, -0.8, 0.8); c.stroke(); return cv; }
export const eye = (open) => { const s = 44, cv = document.createElement('canvas'); cv.width = cv.height = s; const c = cv.getContext('2d'); c.scale(s / 24, s / 24); c.strokeStyle = 'currentColor'; c.strokeStyle = '#f4e3c4'; c.lineWidth = 2.1; c.lineCap = 'round'; c.beginPath(); c.moveTo(2.5, 12); c.quadraticCurveTo(12, 2.5, 21.5, 12); c.quadraticCurveTo(12, 21.5, 2.5, 12); c.stroke(); ell(c, 12, 12, 3.2, 3.2, '#f4e3c4'); if (!open) line(c, [[4, 20.5], [20, 3.5]], '#f4e3c4', 2.3); return cv; };
