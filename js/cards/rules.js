// The rules of Con Con, on their own so the host, the phones and the computer players all judge a hand the same way.
// Cards are numbers: 0-51 is one deck, the next 52 the second deck, and so on. 200 and up are jokers. Ranks: 1 Ace, 11 Jack, 12 Queen, 13 King, 14 Ace on top of a King.
export const SUITS = ['♠', '♥', '♣', '♦'], RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const HAND = 14, WIN = -25, OUT = 100; // the winner's X, and what it costs never to have gone down
export const isJ = (c) => c >= 200, suit = (c) => Math.floor((c % 52) / 13), rank = (c) => (c % 13) + 1, isRed = (c) => suit(c) % 2 === 1;
export const pts = (r) => (r === 1 || r >= 10 ? 10 : r); // an Ace is always 10, high or low
export const cardName = (c) => (isJ(c) ? 'Joker' : RANKS[rank(c)] + SUITS[suit(c)]);

// Two decks and two jokers, or three and three when five or six people play.
export function newDeck(players, rnd = Math.random) {
  const n = players > 4 ? 3 : 2, d = []; for (let i = 0; i < 52 * n; i++) d.push(i); for (let i = 0; i < n; i++) d.push(200 + i); return shuffle(d, rnd);
}
export function shuffle(d, rnd = Math.random) { for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; }

export const meldPts = (m) => m.r.reduce((a, r) => a + pts(r), 0);
const fair = (cards) => { const j = cards.filter(isJ).length; return cards.length - j > j; }; // more real cards than jokers

// Turns loose cards into a pair: a set (one rank, different suits) or a run (one suit, in a row). Returns null when they don't make one.
// { t: 's' | 'r', c: cards in order, r: the rank each one stands for, s: suit of a run }
export function makeMeld(cards) {
  if (cards.length < 3 || cards.length > 13 || new Set(cards).size !== cards.length || !fair(cards)) return null;
  const nat = cards.filter((c) => !isJ(c)), jk = cards.filter(isJ), out = [];
  if (cards.length <= 4 && nat.every((c) => rank(c) === rank(nat[0])) && new Set(nat.map(suit)).size === nat.length) { const c = [...nat].sort((a, b) => suit(a) - suit(b)).concat(jk); out.push({ t: 's', c, r: c.map(() => rank(nat[0])) }); }
  if (nat.every((c) => suit(c) === suit(nat[0]))) for (const top of nat.some((c) => rank(c) === 1) ? [true, false] : [false]) {
    const at = new Map(nat.map((c) => [rank(c) === 1 && top ? 14 : rank(c), c])); if (at.size !== nat.length) continue; let lo = Math.min(...at.keys()), hi = Math.max(...at.keys()); let spare = jk.length - (hi - lo + 1 - nat.length); if (spare < 0) continue;
    while (spare > 0 && hi < 14) { hi++; spare--; } while (spare > 0 && lo > 1) { lo--; spare--; } if (spare || (lo === 1 && hi === 14)) continue;
    const c = [], r = [], j = [...jk]; for (let k = lo; k <= hi; k++) { c.push(at.get(k) ?? j.shift()); r.push(k); } out.push({ t: 'r', c, r, s: suit(nat[0]) });
  }
  return out.sort((a, b) => meldPts(b) - meldPts(a))[0] || null;
}

// Add one card to a pair that is already on the table ("hit" it). Returns the bigger pair, or null.
export function hitMeld(m, c) {
  if (m.c.includes(c) || !fair([...m.c, c])) return null;
  if (m.t === 's') { if (m.c.length > 3 || (!isJ(c) && (rank(c) !== m.r[0] || m.c.some((o) => !isJ(o) && suit(o) === suit(c))))) return null; return { ...m, c: [...m.c, c], r: [...m.r, m.r[0]] }; }
  const lo = m.r[0], hi = m.r[m.r.length - 1]; if (m.c.length > 12) return null; const up = () => ({ ...m, c: [...m.c, c], r: [...m.r, hi + 1] }), down = () => ({ ...m, c: [c, ...m.c], r: [lo - 1, ...m.r] });
  if (isJ(c)) return hi < 14 ? up() : lo > 1 ? down() : null; if (suit(c) !== m.s) return null; const k = rank(c);
  if (hi < 14 && (k === hi + 1 || (k === 1 && hi === 13))) return up(); if (lo > 1 && k === lo - 1) return down(); return null;
}
// Put the real card where a joker is standing, and pick the joker up. Returns { m, j } or null.
export function swapMeld(m, c) {
  if (isJ(c)) return null; const i = m.c.findIndex((o, k) => isJ(o) && (m.t === 's' ? rank(c) === m.r[0] && !m.c.some((q) => !isJ(q) && suit(q) === suit(c)) : suit(c) === m.s && (rank(c) === m.r[k] || (rank(c) === 1 && m.r[k] === 14)))); if (i < 0) return null;
  const k = [...m.c], j = k[i]; k[i] = c; return { m: { ...m, c: k }, j };
}
// Add several cards in whatever order works.
export function hitMany(m, cards) { let left = [...cards], g = m; while (left.length) { const i = left.findIndex((c) => hitMeld(g, c)); if (i < 0) return null; g = hitMeld(g, left[i]); left.splice(i, 1); } return g; }

// Every pair you could make out of these cards, as { mask, m }.
function candidates(h, min = 3) {
  const out = [], jk = h.map((c, i) => [c, i]).filter(([c]) => isJ(c)), by = {}; h.forEach((c, i) => { if (!isJ(c)) ((by[suit(c)] ||= {})[rank(c)] ||= []).push(i); });
  const pickJ = (n) => { const r = []; const f = (i, s) => { if (s.length === n) { r.push(s); return; } for (let k = i; k < jk.length; k++) f(k + 1, [...s, jk[k][1]]); }; f(0, []); return r; }, J = [0, 1, 2, 3].map((n) => (n <= jk.length ? pickJ(n) : []));
  const push = (idx) => { const m = makeMeld(idx.map((i) => h[i])); if (m) out.push({ mask: idx.reduce((a, i) => a | (1 << i), 0), p: meldPts(m), m }); };
  if (min <= 4) for (let r = 1; r <= 13; r++) { const f = (s, a) => { if (s === 4) { if (a.length < 2) return; for (let j = 0; j < a.length && a.length + j <= 4; j++) if (a.length + j >= 3) for (const q of J[j] || []) push([...a, ...q]); return; } f(s + 1, a); for (const i of by[s]?.[r] || []) f(s + 1, [...a, i]); }; f(0, []); }
  for (let s = 0; s < 4; s++) { const B = by[s]; if (!B) continue; const at = (r) => B[r === 14 ? 1 : r] || []; for (let lo = 1; lo <= 12; lo++) { const f = (r, a, j) => { const n = a.length + j; if (n >= min && a.length > j) for (const q of J[j] || []) push([...a, ...q]); if (r > 14 || n >= 13 || (r === 14 && lo === 1)) return; for (const i of at(r)) f(r + 1, [...a, i], j); if (j < jk.length && !at(r).length) f(r + 1, a, j + 1); }; if (at(lo).length) f(lo, [], 0); else if (jk.length) f(lo + 1, [], 1); } }
  const seen = new Map(); for (const q of out) { const o = seen.get(q.mask); if (!o || o.p < q.p) seen.set(q.mask, q); } return [...seen.values()];
}
// The best way to split a hand into pairs: most points on the table, keeping at least one card to throw away. `must` is a card that has to be used.
export function bestSplit(h, must = null) {
  const C = candidates(h), full = (1 << h.length) - 1, low = Array.from({ length: h.length }, () => []); for (const q of C) low[31 - Math.clz32(q.mask & -q.mask)].push(q);
  const run = (start, need) => { const memo = new Map(); const f = (mask) => { if (!mask) return { v: 0, l: null }; const o = memo.get(mask); if (o) return o; const b = 31 - Math.clz32(mask & -mask), bit = 1 << b; let best = { ...f(mask & ~bit) }; if (bit === need) best = { v: -1e4, l: null }; for (const q of low[b]) if ((q.mask & mask) === q.mask) { const r = f(mask & ~q.mask), v = r.v + q.p + q.m.c.length * 0.01; if (v > best.v) best = { v, l: [q, r.l] }; } memo.set(mask, best); return best; }; return f(start); };
  const need = must === null ? 0 : 1 << h.indexOf(must); let r = run(full, need); const used = (x) => { let m = 0; for (let l = x.l; l; l = l[1]) m |= l[0].mask; return m; };
  if (used(r) === full) { let b = null; for (let i = 0; i < h.length; i++) if (1 << i !== need) { const q = run(full & ~(1 << i), need); if (!b || q.v > b.v) b = q; } r = b; }
  const melds = []; let m = 0; for (let l = r.l; l; l = l[1]) { melds.push(l[0].m); m |= l[0].mask; } if (r.v < 0) return { melds: [], pts: 0, left: [...h] };
  return { melds, pts: melds.reduce((a, q) => a + meldPts(q), 0), left: h.filter((c, i) => !(m & (1 << i))) };
}

// A Con Con: ten or more in a row in one suit, a pair with everything else, and one card to throw away.
export function conCon(h) {
  if (h.length < 14) return null; for (const q of candidates(h, 10)) { if (q.m.t !== 'r' || q.m.c.length < 10) continue; const rest = h.filter((c) => !q.m.c.includes(c)); for (const d of rest) { const p = makeMeld(rest.filter((c) => c !== d)); if (p) return { melds: [q.m, p], out: d }; } } return null;
}
// What the cards left in your hand cost. Jokers are 25, or 2 when you told the table (or took it off the table).
export const handCost = (h, told = new Set()) => h.reduce((a, c) => a + (isJ(c) ? (told.has(c) ? 2 : 25) : pts(rank(c))), 0);
