// Pusoy, on its own: what a line of cards is worth, who owes who, and how a computer player sets its hand.
// Money is counted in whole cents everywhere, so nothing is ever lost to rounding.
import { suit, rank } from './rules.js';

const hi = (c) => (rank(c) === 1 ? 14 : rank(c)), pack = (cat, l) => { let v = cat; for (let i = 0; i < 5; i++) v = v * 15 + (l[i] || 0); return v; };
export const LINES = ['Top', 'Middle', 'Bottom'], SIZE = [3, 5, 5];
const HIGH = 0, PAIR = 1, TWO = 2, TRIPS = 3, STRAIGHT = 4, FLUSH = 5, FULL = 6, QUADS = 7, SFLUSH = 8;

// How good three or five cards are. A bigger number wins; the same number is a tie. Three cards can't be a straight or a flush.
export function worth(cards) {
  const n = {}; for (const c of cards) n[hi(c)] = (n[hi(c)] || 0) + 1; const g = Object.keys(n).map(Number).sort((a, b) => n[b] - n[a] || b - a), top = n[g[0]], next = n[g[1]] || 0;
  if (cards.length === 5 && g.length === 5) { const fl = cards.every((c) => suit(c) === suit(cards[0])), wheel = g[0] === 14 && g[1] === 5, st = g[0] - g[4] === 4 || wheel; if (fl || st) return st ? pack(fl ? SFLUSH : STRAIGHT, [wheel ? 5 : g[0]]) : pack(FLUSH, g); }
  return pack(top === 4 ? QUADS : top === 3 ? (next === 2 ? FULL : TRIPS) : top === 2 ? (next === 2 ? TWO : PAIR) : HIGH, g);
}
const ONE = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Ace'], many = (r) => ONE[r] + 's';
export const rankWord = (r, plural) => { const q = r === 1 ? 14 : r; return plural ? many(q) : ONE[q]; };
// What people call it at the table
export function handName(cards, brief) { // brief leaves out the part you can see on the cards anyway
  let v = worth(cards); const l = []; for (let i = 0; i < 5; i++) { l.unshift(v % 15); v = Math.floor(v / 15); }
  switch (v) { case SFLUSH: return l[0] === 14 ? 'Royal flush' : brief ? 'Straight flush' : `Straight flush to the ${ONE[l[0]]}`; case QUADS: return `Four ${many(l[0])}`; case FULL: return brief ? `Full house, ${many(l[0])}` : `Full house, ${many(l[0])} and ${many(l[1])}`; case FLUSH: return `Flush, ${ONE[l[0]]} high`; case STRAIGHT: return `Straight to the ${ONE[l[0]]}`; case TRIPS: return `Three ${many(l[0])}`; case TWO: return brief ? `${many(l[0])} and ${many(l[1])}` : `Two pair, ${many(l[0])} and ${many(l[1])}`; case PAIR: return `Pair of ${many(l[0])}`; default: return `${ONE[l[0]]} high`; }
}
// Royal flushes count too. Three cards never can be one.
export const isStraightFlush = (cards) => Math.floor(worth(cards) / 759375) === SFLUSH;
// Each line has to be at least as good as the one above it. Says what's wrong, or nothing.
export function wrongOrder([t, m, b]) { const [x, y, z] = [t, m, b].map(worth); return x > y ? [0, 'The middle has to beat the top.'] : y > z ? [1, 'The bottom has to beat the middle.'] : null; }

// Who pays who. hands: one [top, middle, bottom] for each player; vals: what each line is worth, in cents.
// The best hand on a line is paid by everybody else in the game. Win all three on your own and it's a sweep: every line pays double.
export function settle(hands, vals) {
  const best = [0, 1, 2].map((k) => { const v = hands.map((h) => worth(h[k])), top = Math.max(...v); return v.flatMap((q, i) => (q === top ? [i] : [])); });
  const sweep = best.every((w) => w.length === 1 && w[0] === best[0][0]) ? best[0][0] : -1, net = hands.map(() => 0);
  const lines = best.map((w, k) => { const pay = vals[k] * (sweep >= 0 ? 2 : 1), d = hands.map((_, i) => (w.includes(i) ? 0 : -pay)), pot = pay * (hands.length - w.length); w.forEach((i, q) => { d[i] = Math.floor(pot / w.length) + (q < pot % w.length ? 1 : 0); }); d.forEach((x, i) => { net[i] += x; }); return { w, pay, d }; }); // a tie splits what the others pay
  return { lines, sweep, net };
}
// The fewest payments that square everybody up: [from, to, cents]
export function squareUp(nets) { const l = nets.map((n, i) => [n, i]), out = []; for (;;) { l.sort((a, b) => a[0] - b[0]); const lo = l[0], top = l[l.length - 1]; if (!lo || lo[0] >= 0 || top[0] <= 0) return out; const a = Math.min(-lo[0], top[0]); out.push([lo[1], top[1], a]); lo[0] += a; top[0] -= a; } }
export const money = (c, sign) => { const a = Math.abs(c), s = '$' + Math.floor(a / 100).toLocaleString('en-US') + (a % 100 ? '.' + String(a % 100).padStart(2, '0') : ''); return (c < 0 ? '−' : sign && c > 0 ? '+' : '') + s; };
// What somebody typed, in cents. Nothing sensible gives null.
export const cents = (t, max = 1e8) => { const s = String(t).replace(/[$,\s]/g, ''); if (!/^\d*\.?\d*$/.test(s) || !/\d/.test(s)) return null; return Math.min(max, Math.round(parseFloat(s) * 100)); };

// For computer players, and for somebody whose phone dropped out in the middle of a hand: the best way to set 13 cards.
const lerp = (T, cat, r) => { const [a, b] = T[cat]; return a + (b - a) * ((r - 2) / 12); };
const ODDS = [[[0, 0.42], [0.45, 0.95], 0, [0.96, 1]], [[0, 0.12], [0.14, 0.46], [0.47, 0.68], [0.7, 0.78], [0.79, 0.86], [0.87, 0.93], [0.94, 0.97], [0.98, 0.99], [1, 1]], [[0, 0.01], [0.01, 0.07], [0.08, 0.22], [0.23, 0.33], [0.35, 0.54], [0.56, 0.76], [0.78, 0.94], [0.95, 0.99], [1, 1]]];
const COMBO = (n, k) => { const out = []; for (let m = 0; m < 1 << n; m++) { let c = 0; for (let q = m; q; q &= q - 1) c++; if (c === k) out.push(m); } return out; }, C13 = COMBO(13, 5), C8 = COMBO(8, 5);
export function arrange(h) {
  const val = new Map(), odds = (k, v) => { const cat = Math.floor(v / 759375); return lerp(ODDS[k], cat, Math.floor(v / 50625) % 15); }, at = (m) => h.filter((_, i) => m & (1 << i)), of = (m) => { let v = val.get(m); if (v === undefined) val.set(m, (v = worth(at(m)))); return v; };
  let best = null, score = -1; for (const b of C13) { const vb = of(b), left = 8191 & ~b, pos = []; for (let i = 0; i < 13; i++) if (left & (1 << i)) pos.push(1 << i); const ob = odds(2, vb); if (ob + 2 <= score) continue; for (const q of C8) { let m = 0; for (let i = 0; i < 8; i++) if (q & (1 << i)) m |= pos[i]; const vm = of(m); if (vm > vb) continue; const t = left & ~m, vt = of(t); if (vt > vm) continue; const s = ob + odds(1, vm) + odds(0, vt); if (s > score) { score = s; best = [t, m, b]; } } }
  return best.map(at);
}
