// Poker chips, drawn once each and reused: face-up ones with a number on them, and stacks seen from the side of the table.
import { star8 } from './cart.js';

// value in cents, body, dark edge, stripe, number colour
export const KINDS = [[500000, '#ff8a1f', '#a84a00', '#fff3d6', '#5a2400'], [100000, '#ffd23f', '#a87208', '#7a1410', '#5a2400'], [50000, '#8a4fe0', '#421a86', '#fff3d6', '#fff'], [10000, '#33303d', '#0c0a12', '#ffd76a', '#ffe28a'], [2500, '#1fa564', '#0a5532', '#fff8e4', '#fff'], [500, '#e0342c', '#820f12', '#fff8e4', '#fff'], [100, '#fffdf6', '#cfc6b2', '#2f6fd0', '#1c3f86'], [25, '#5fc8f0', '#1a6f9a', '#fff8e4', '#fff'], [5, '#ff9ac0', '#a83a6a', '#fff8e4', '#fff'], [1, '#c98a4a', '#6a3c12', '#fff3d6', '#fff']];
const kindOf = (v) => KINDS.find((k) => v >= k[0]) || KINDS[KINDS.length - 1];
export const short = (v) => { const d = v / 100; return d >= 1e6 ? +(d / 1e6).toFixed(1) + 'M' : d >= 10000 ? +(d / 1000).toFixed(1) + 'K' : d >= 1 ? '' + +(d % 1 ? d.toFixed(2) : d) : (v || 0) + '¢'; };

// One chip facing you
function face(c, r, k, label) {
  const [, a, b, s, n] = k; c.save(); c.translate(r, r); c.beginPath(); c.arc(0, r * 0.05, r * 0.95, 0, 7); c.fillStyle = 'rgba(0,15,8,.35)'; c.fill(); const g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, a); g.addColorStop(1, b); c.beginPath(); c.arc(0, 0, r * 0.93, 0, 7); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.fillStyle = s; for (let i = 0; i < 8; i++) { c.save(); c.rotate((i * Math.PI) / 4 + Math.PI / 8); c.fillRect(-r * 0.13, -r, r * 0.26, r * 0.27); c.restore(); } c.restore();
  c.lineWidth = r * 0.035; c.strokeStyle = 'rgba(20,6,0,.6)'; c.beginPath(); c.arc(0, 0, r * 0.93, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = r * 0.03; c.beginPath(); c.arc(0, 0, r * 0.88, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.67, 0, 7); const m = c.createRadialGradient(0, -r * 0.3, 0, 0, 0, r * 0.7); m.addColorStop(0, a); m.addColorStop(1, b); c.fillStyle = m; c.fill(); c.lineWidth = r * 0.04; c.strokeStyle = s; c.setLineDash([r * 0.09, r * 0.07]); c.stroke(); c.setLineDash([]); if (!label) star8(c, 0, 0, r * 0.4, s, 0.5);
  else { let px = r * 0.86; const f = () => { c.font = `800 ${px}px "Barlow Condensed", sans-serif`; }; f(); const w = c.measureText(label).width; if (w > r * 1.16) { px *= (r * 1.16) / w; f(); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (n === '#fff' || n === '#ffe28a') { c.lineWidth = r * 0.12; c.strokeStyle = b; c.strokeText(label, 0, r * 0.05); } c.fillStyle = n; c.fillText(label, 0, r * 0.05); } c.restore();
}
export const drawChip = (c, r, v) => face(c, r, kindOf(v), short(v));
// A stack from the side: every chip has its own edge, the top one shows its face
function pile(c, w, h, list) {
  const rx = w * 0.46, ry = rx * 0.42, t = rx * 0.27, x = w / 2; let y = h - ry - t - 2; c.fillStyle = 'rgba(0,15,8,.35)'; c.beginPath(); c.ellipse(x + 2, y + t + 2, rx, ry, 0, 0, 7); c.fill(); list.forEach(([, a, b, s], i) => {
    const jx = x + (((i * 7) % 5) - 2) * rx * 0.022; c.beginPath(); c.ellipse(jx, y + t, rx, ry, 0, 0, Math.PI); c.lineTo(jx - rx, y); c.ellipse(jx, y, rx, ry, 0, Math.PI, 0, true); c.closePath(); const g = c.createLinearGradient(jx - rx, 0, jx + rx, 0); g.addColorStop(0, b); g.addColorStop(0.35, a); g.addColorStop(0.65, a); g.addColorStop(1, b); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.fillStyle = s; for (let q = 0; q < 5; q++) { const an = Math.PI * (0.1 + q * 0.2) + (i % 3) * 0.12, px = jx + Math.cos(an) * rx, wd = rx * 0.2 * Math.abs(Math.sin(an)) + 1; c.fillRect(px - wd / 2, y, wd, ry + t + 2); } c.restore(); c.lineWidth = Math.max(1, rx * 0.03); c.strokeStyle = 'rgba(10,4,0,.55)'; c.stroke();
    c.beginPath(); c.ellipse(jx, y, rx, ry, 0, 0, 7); const f = c.createLinearGradient(0, y - ry, 0, y + ry); f.addColorStop(0, a); f.addColorStop(1, b); c.fillStyle = f; c.fill(); c.stroke(); if (i === list.length - 1) { c.save(); c.translate(jx, y); c.scale(1, 0.42); c.fillStyle = s; for (let q = 0; q < 8; q++) { c.save(); c.rotate((q * Math.PI) / 4 + 0.39); c.fillRect(-rx * 0.12, -rx * 0.97, rx * 0.24, rx * 0.24); c.restore(); } c.beginPath(); c.arc(0, 0, rx * 0.66, 0, 7); c.fillStyle = a; c.fill(); c.lineWidth = rx * 0.05; c.strokeStyle = s; c.stroke(); star8(c, 0, 0, rx * 0.42, s, 0.5); c.beginPath(); c.arc(0, 0, rx * 0.95, Math.PI * 1.1, Math.PI * 1.7); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = rx * 0.05; c.stroke(); c.restore(); } y -= t;
  });
}
// The chips an amount is made of, biggest at the bottom, and never a tower taller than the screen
export function change(v, max = 9) { const out = []; for (const k of KINDS) while (v >= k[0] && out.length < max) { v -= k[0]; out.push(k); } return out; }
// The chips somebody slides across: real ones that add up to it, three to six of them when it can
export function coins(v) { const out = change(v, 6).map((k) => k[0]); for (let n = 0; n < 3 && out.length && out.length < 3; n++) { const i = KINDS.findIndex((k) => k[0] === out[0]), k = KINDS.slice(i + 1).find((q) => out[0] % q[0] === 0 && out[0] / q[0] + out.length <= 7); if (!k) break; out.splice(0, 1, ...Array(out[0] / k[0]).fill(k[0])); } return out.length ? out : [Math.max(1, v)]; }
const made = new Map(), keep = (key, w, h, draw) => { let u = made.get(key); if (!u) { const cv = document.createElement('canvas'), k = 3; cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d'); c.scale(k, k); draw(c); u = cv; if (made.size > 160) made.delete(made.keys().next().value); made.set(key, u); } return u; };
const copy = (src, cls) => { const e = document.createElement('canvas'); e.width = src.width; e.height = src.height; e.className = cls; e.getContext('2d').drawImage(src, 0, 0); return e; };
// A chip worth v with the amount printed on it
export const chip = (v, cls = 'chip') => copy(keep('f' + v, 48, 50, (c) => face(c, 24, kindOf(v), short(v))), cls);
export const stack = (v, cls = 'stack', max = 7) => { const l = change(v, max); return copy(keep(`s${max}|` + l.map((k) => k[0]).join(), 44, 32 + max * 6, (c) => pile(c, 44, 32 + max * 6, l)), cls); };
