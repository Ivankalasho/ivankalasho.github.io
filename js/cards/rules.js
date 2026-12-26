// The rules of Con Con, on their own so the host, the phones and the computer players all judge a hand the same way.
// Cards are numbers: 0-51 is one deck, the next 52 the second deck, and so on. 200 and up are jokers. Ranks: 1 Ace, 11 Jack, 12 Queen, 13 King, 14 Ace on top of a King.
export const SUITS = ['♠', '♥', '♣', '♦'], RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const HAND = 14, OPEN = 51, WIN = -25, OUT = 100; // cards each, points to go down, the winner's X, and what it costs never to have gone down
export const NOBACK = 'You just took that one. Throw a different card, or put it back.'; // the card you take is yours to keep, but it can't go straight back on the pile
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

// Every way to read loose cards as a pair: a set (one rank, different suits) or a run (one suit, in a row). There is more than one
// when a joker could be different cards, and then the player picks. The one worth most comes first; no way at all gives an empty list.
// { t: 's' | 'r', c: cards in order, r: the rank each one stands for, u: the suit each one stands for }
export function ways(cards) {
  if (cards.length < 3 || cards.length > 13 || new Set(cards).size !== cards.length || !fair(cards)) return [];
  const nat = cards.filter((c) => !isJ(c)), jk = cards.filter(isJ), out = [];
  if (cards.length <= 4 && nat.every((c) => rank(c) === rank(nat[0])) && new Set(nat.map(suit)).size === nat.length) {
    const free = [0, 1, 2, 3].filter((s) => !nat.some((c) => suit(c) === s)), add = (k, l) => { if (l.length === jk.length) { const p = [...nat.map((c) => [suit(c), c]), ...l.map((s, q) => [s, jk[q]])].sort((a, b) => a[0] - b[0]); out.push({ t: 's', c: p.map((q) => q[1]), r: p.map(() => rank(nat[0])), u: p.map((q) => q[0]) }); return; } for (let q = k; q < free.length; q++) add(q + 1, [...l, free[q]]); }; add(0, []);
  } else if (nat.every((c) => suit(c) === suit(nat[0]))) for (const top of nat.some((c) => rank(c) === 1) ? [true, false] : [false]) {
    const at = new Map(nat.map((c) => [rank(c) === 1 && top ? 14 : rank(c), c])); if (at.size !== nat.length) continue; const lo = Math.min(...at.keys()), hi = Math.max(...at.keys()), n = cards.length;
    for (let a = Math.max(1, hi - n + 1); a <= lo && a + n - 1 <= 14; a++) { const j = [...jk], c = [], r = []; for (let k = a; k < a + n; k++) { c.push(at.get(k) ?? j.shift()); r.push(k); } out.push({ t: 'r', c, r, u: c.map(() => suit(nat[0])) }); }
  }
  return out.sort((a, b) => meldPts(b) - meldPts(a) || b.r[0] - a.r[0]);
}
export const makeMeld = (cards) => ways(cards)[0] || null;
// A short name for one of those ways, so a phone can tell the host which one was picked.
export const wayKey = (m) => (m.t === 'r' ? 'r' + m.r[0] : 's' + m.u.filter((_, i) => isJ(m.c[i])).join(''));
// Four real cards, one of every suit: that pair is finished and goes to the throw pile.
export const isKilled = (m) => m.t === 's' && m.c.length === 4 && !m.c.some(isJ);

// Every way to add one card to a pair that is on the table ("hit" it).
function hits(m, c) {
  if (m.c.includes(c) || !fair([...m.c, c])) return [];
  if (m.t === 's') { if (m.c.length > 3) return []; const s = isJ(c) ? [0, 1, 2, 3].find((q) => !m.u.includes(q)) : suit(c); return !isJ(c) && (rank(c) !== m.r[0] || m.u.includes(s)) ? [] : [{ ...m, c: [...m.c, c], r: [...m.r, m.r[0]], u: [...m.u, s] }]; }
  const lo = m.r[0], hi = m.r[m.r.length - 1], s = m.u[0], j = isJ(c), k = rank(c), out = []; if (m.c.length > 12 || (!j && suit(c) !== s)) return [];
  if (hi < 14 && (j || k === hi + 1 || (k === 1 && hi === 13))) out.push({ ...m, c: [...m.c, c], r: [...m.r, hi + 1], u: [...m.u, s] }); if (lo > 1 && (j || k === lo - 1)) out.push({ ...m, c: [c, ...m.c], r: [lo - 1, ...m.r], u: [s, ...m.u] }); return out;
}
export const hitMeld = (m, c) => hits(m, c)[0] || null;
// Add several cards in any order that works. Again every way, because a joker can go on either end.
export function hitWays(m, cards) { let now = [[m, cards]]; for (let n = cards.length; n > 0; n--) { const next = new Map(); for (const [g, left] of now) for (const c of left) for (const q of hits(g, c)) next.set(q.c.join(), [q, left.filter((o) => o !== c)]); now = [...next.values()]; } const seen = new Map(); for (const [g] of now) if (!seen.has(wayKey(g))) seen.set(wayKey(g), g); return [...seen.values()].sort((a, b) => meldPts(b) - meldPts(a)); }
// Put the real card where a joker is standing, and pick the joker up. It has to be the very card the joker stands for. Returns { m, j } or null.
export function swapMeld(m, c) {
  if (isJ(c)) return null; const i = m.c.findIndex((o, k) => isJ(o) && m.u[k] === suit(c) && rank(c) === (m.r[k] === 14 ? 1 : m.r[k])); if (i < 0) return null;
  const k = [...m.c], j = k[i]; k[i] = c; return { m: { ...m, c: k }, j };
}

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
