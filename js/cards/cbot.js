// How the computer players think. They only look at what their own seat can see: their hand, the table and the top card.
import { OPEN, isJ, suit, rank, pts, bestSplit, ways, wayKey, hitMeld, swapMeld, conCon } from './rules.js';

export function think(M, i) {
  const s = M.seats[i], h = s.hand, top = M.disc[M.disc.length - 1];
  if (s.con) { if (M.phase === 'draw') return { a: 'draw' }; if (conCon(h)) return { a: 'win' }; const c = worst(M, s); return { a: 'disc', c: c === M.took ? h.find((o) => o !== c) : c }; } // sitting in for somebody who called Con Con and dropped out
  if (M.phase === 'draw') { if (top !== undefined && useful(M, s, top)) return { a: 'take' }; return { a: 'draw' }; }
  const used = (c) => M.took === null || M.took !== c;
  if (!s.down) { const b = bestSplit(h, M.took); if (b.pts >= OPEN && b.melds.length) return lay(M, s, b); if (M.took !== null) return { a: 'back' }; return { a: 'disc', c: worst(M, s) }; }
  // Already down: call a joker, take one off the table, then get rid of everything that fits
  if (h.some((c) => isJ(c) && !s.told.has(c))) return { a: 'joker' };
  for (const c of h) for (const m of M.melds) if (swapMeld(m, c)) return { a: 'swap', m: m.id, c };
  const b = h.length > 3 ? bestSplit(h) : { melds: [] }; if (b.melds.length) return lay(M, s, b);
  if (h.length > 1) for (const c of [...h].sort((x, y) => used(x) - used(y) || cost(y) - cost(x))) for (const m of M.melds) if (hitMeld(m, c)) return { a: 'hit', m: m.id, c: [c] };
  if (M.took !== null) return { a: 'back' }; return { a: 'disc', c: worst(M, s) };
}
// Puts pairs down. In a set, the joker becomes the card the others are least likely to be holding.
function lay(M, s, b) { const seen = [...s.hand, ...M.disc, ...M.melds.flatMap((m) => m.c)].filter((c) => !isJ(c)).map((c) => c % 52), gone = (m) => m.c.reduce((a, c, i) => a + (isJ(c) ? seen.filter((q) => q === m.u[i] * 13 + m.r[i] - 1).length : 0), 0); return { a: 'down', m: b.melds.map((m) => m.c), w: b.melds.map((m) => { const l = ways(m.c); return wayKey(m.t === 's' ? l.reduce((x, y) => (gone(y) > gone(x) ? y : x)) : l[0]); }) }; }
const cost = (c) => (isJ(c) ? 0 : pts(rank(c)));
function useful(M, s, c) {
  if (!s.down) { const b = bestSplit([...s.hand, c], c); return b.melds.length > 0 && b.pts >= OPEN; }
  if (s.hand.length < 1) return false; if (M.melds.some((m) => hitMeld(m, c) || swapMeld(m, c))) return true; if (s.hand.length < 3) return false; return bestSplit([...s.hand, c], c).melds.some((m) => m.c.includes(c));
}
// The card to throw away: not in a pair, few friends in the hand, heavy, and not a present for somebody who is already down.
export function worst(M, s) {
  const h = s.hand, keep = new Set(bestSplit(h).melds.flatMap((m) => m.c)), seen = [...M.disc, ...M.melds.flatMap((m) => m.c)], late = M.seats.some((o) => o !== s && o.down && o.hand.length < 6);
  let best = h[0], bs = -1e9; for (const c of h) {
    if (isJ(c) && h.length > 1) continue; let v = cost(c) * (s.down || late ? 0.9 : 0.12); if (keep.has(c)) v -= 40;
    for (const o of h) { if (o === c || isJ(o)) continue; const d = Math.min(Math.abs(rank(o) - rank(c)), rank(c) === 1 ? 14 - rank(o) : 99, rank(o) === 1 ? 14 - rank(c) : 99); if (rank(o) === rank(c) && suit(o) !== suit(c)) v -= 5; if (suit(o) === suit(c) && d > 0 && d < 3) v -= d === 1 ? 5 : 3; if (o % 52 === c % 52) v += 4; }
    if (!isJ(c)) v += seen.filter((o) => !isJ(o) && (rank(o) === rank(c) || (suit(o) === suit(c) && Math.abs(rank(o) - rank(c)) < 3))).length * 0.5; if (M.melds.some((m) => hitMeld(m, c) || swapMeld(m, c))) v -= M.seats.some((o) => o !== s && o.down) ? 7 : 2;
    if (v > bs) { bs = v; best = c; } } return best;
}
