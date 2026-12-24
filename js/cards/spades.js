// The rules of Spades, on their own so the host, the phones and the computer players all judge a play the same way.
// One regular deck: cards are 0-51, suit 0 is spades, and the Ace of spades beats everything.
import { suit, rank, SUITS } from './rules.js';

export const hi = (c) => (rank(c) === 1 ? 14 : rank(c)), isSpade = (c) => suit(c) === 0, SUIT_NAMES = ['spades', 'hearts', 'clubs', 'diamonds'];
export const NIL = 1, BLIND = 2, NIL_PTS = [0, 100, 200], BAG_LIMIT = 10, BAG_COST = 100, BEHIND = 100; // you can only go blind when you're this far behind
// Does this card beat the one that is winning so far?
export const beats = (c, best) => (suit(c) === suit(best) ? hi(c) > hi(best) : isSpade(c));
// t: [[who, card], …] in the order they were played. Gives back who is winning.
export const winning = (t) => t.reduce((a, q) => (beats(q[1], a[1]) ? q : a));
// The cards you're allowed to play: follow the suit if you can, and nobody leads a spade until somebody has cut with one.
export function legal(hand, trick, broken) {
  if (trick.length) { const f = hand.filter((c) => suit(c) === suit(trick[0][1])); return f.length ? f : hand; }
  const side = hand.filter((c) => !isSpade(c)); return broken || !side.length ? hand : side;
}
export function whyNot(c, hand, trick, broken) { if (!hand.includes(c)) return 'That\'s not your card'; if (legal(hand, trick, broken).includes(c)) return null; return trick.length ? `You have ${SUIT_NAMES[suit(trick[0][1])]}, so you have to play one.` : 'You can\'t lead a spade until somebody cuts with one.'; }
// What a partner says out loud: "3 and a maybe"
export const sayIt = (n, m = 0) => (!n ? ['Nothing', 'Just a maybe', '2 maybes'][m] : n + ['', ' and a maybe', ' and 2 maybes'][m]);
export const byHand = (a, b) => { const o = [3, 0, 1, 2]; return o[suit(a)] - o[suit(b)] || hi(a) - hi(b); }; // hearts, clubs, diamonds, then spades on the right, low to high

// Scores one side for one hand. call: what they said. who: [{ won, nil }] for one or two people. bags: what they had before.
// Tricks a busted nil took don't help their partner, but they still count as bags.
export function scoreSide({ call, who, bags = 0 }, o) {
  const won = who.reduce((a, s) => a + (s.nil ? 0 : s.won), 0), spill = who.reduce((a, s) => a + (s.nil ? s.won : 0), 0), lines = [], made = won >= call; let over = spill;
  if (call) { lines.push([made ? 'call' : 'set', made ? call * 10 : -call * 10]); if (made) over += won - call; }
  who.forEach((s, k) => { if (s.nil) lines.push([s.won ? 'bust' : 'nil', s.won ? -NIL_PTS[s.nil] : NIL_PTS[s.nil], k, s.nil]); });
  if (over) lines.push(['over', over]); let b = bags; if (o.bags) { b += over; const at = o.bagAt || BAG_LIMIT, full = Math.floor(b / at); b -= full * at; if (full) lines.push(['bags', -full * (o.bagCost || BAG_COST), full * at]); }
  return { won, made, over, bags: b, lines, pts: lines.reduce((a, q) => a + q[1], 0) };
}

// ---------------------------------------------------------------- the computer players
const split = (h) => [0, 1, 2, 3].map((s) => h.filter((c) => suit(c) === s).sort((a, b) => hi(b) - hi(a)));
// About how many tricks a hand should win
export function estimate(hand) {
  const [sp, ...side] = split(hand), n = sp.length; let e = 0, spare = n;
  sp.forEach((c, k) => { const above = 14 - hi(c) - k; let p = above <= 0 ? 1 : above === 1 ? (n - k > 1 || k ? 0.8 : 0.45) : above === 2 ? (n - k > 2 || k > 1 ? 0.6 : 0.25) : 0.1; if (k >= 3) p = Math.max(p, k >= 5 ? 0.95 : k === 4 ? 0.85 : 0.6); e += p; if (above <= 1) spare--; });
  for (const l of side) {
    const L = l.length, has = (r) => l.some((c) => hi(c) === r); if (has(14)) e += L <= 4 ? 0.94 : L === 5 ? 0.82 : 0.55; if (has(13)) e += L === 1 ? 0.2 : L <= 4 ? (has(14) ? 0.85 : 0.6) : 0.35; if (has(12) && L >= 3) e += L <= 4 ? (has(14) || has(13) ? 0.4 : 0.2) : 0.12;
    if (L < 3 && spare > 0) { const r = Math.min(spare, L ? 1 : 2) * (L === 0 ? 0.62 : L === 1 ? 0.5 : 0.18); e += r; spare -= L === 2 ? 0.3 : 1; }
  }
  return e;
}
// How likely a nil is to go wrong. Around 0.5 and under is worth trying.
export function nilRisk(hand) {
  const [sp, ...side] = split(hand); let r = 0; for (const c of sp) r += hi(c) === 14 ? 3 : hi(c) === 13 ? 1.6 : hi(c) === 12 ? 0.7 : hi(c) === 11 ? 0.35 : hi(c) >= 9 ? 0.12 : 0; r += Math.max(0, sp.length - 2) * 0.22;
  for (const l of side) { const up = [...l].reverse(); up.slice(0, 3).forEach((c, k) => { r += Math.max(0, hi(c) - (5 + 2.6 * k)) * 0.055; }); if (up.length > 4) r -= 0.03; } return r;
}
export const tell = (hand) => { const e = estimate(hand), n = Math.floor(e + 0.1), f = e - n; return [Math.min(10, n), f > 0.38 ? 1 : 0]; };
// The caller's final count, from their own cards and what their partner said
export const count = (hand, told) => Math.max(1, Math.min(13, Math.round((hand ? estimate(hand) : 0) + (told ? told[0] + told[1] * 0.5 : 0) + (told && hand ? 0.12 : 0.08))));

// Picks a card. g: { hand, trick, me, mate (-1 when playing solo), broken, seen: Set of played cards, nil: [], won: [], need, theirs: what the others still need, bags: is it bad to win extra }
export function choose(g) {
  const { hand, trick, me, mate, nil, won } = g, l = legal(hand, trick, g.broken); if (l.length === 1) return l[0];
  const low = (a) => a.reduce((x, c) => (hi(c) < hi(x) ? c : x)), top = (a) => a.reduce((x, c) => (hi(c) > hi(x) ? c : x)), weight = (c) => hi(c) + (isSpade(c) ? 13 : 0), cheap = (a) => a.reduce((x, c) => (weight(c) < weight(x) ? c : x)), dear = (a) => a.reduce((x, c) => (weight(c) > weight(x) ? c : x));
  const boss = (c) => { for (let r = hi(c) + 1; r <= 14; r++) { const k = suit(c) * 13 + (r === 14 ? 0 : r - 1); if (!g.seen.has(k) && !hand.includes(k)) return false; } return true; }, len = (c) => hand.filter((q) => suit(q) === suit(c)).length, plain = l.filter((c) => !isSpade(c));
  const best = trick.length ? winning(trick) : null, win = best ? l.filter((c) => beats(c, best[1])) : [], lose = best ? l.filter((c) => !beats(c, best[1])) : [], last = trick.length === 3;
  if (nil[me] && !won[me]) { if (!best) return cheap(l); if (lose.length) return dear(lose); return last ? dear(win) : cheap(win); } // going nil: get rid of the big ones, never win
  const cover = mate >= 0 && nil[mate] && !won[mate], prey = nil.findIndex((q, i) => q && !won[i] && i !== me && i !== mate), left = hand.length, hungry = g.need > 0 || !g.bags || (g.theirs > 0 && g.theirs >= left - 1);
  if (!best) {
    if (cover) return plain.length ? top(plain) : dear(l); if (prey >= 0 && g.need < left - 2) return cheap(l); if (!hungry) return cheap(l);
    const sure = plain.filter(boss); if (sure.length) return sure.reduce((x, c) => (len(c) < len(x) ? c : x)); const spades = l.filter(isSpade), bs = spades.filter(boss); if (bs.length && (bs.length >= 2 || spades.length >= 4)) return top(bs);
    const single = plain.filter((c) => len(c) === 1 && hi(c) < 13); if (single.length && hand.some(isSpade)) return low(single); if (!plain.length) return low(l); const long = Math.max(...plain.map(len)); return low(plain.filter((c) => len(c) === long));
  }
  const mine = best[0] === mate, played = trick.some((q) => q[0] === mate);
  if (cover) { if (mine && win.length) return cheap(win); if (!played && !last && win.length) return plain.length && win.some((c) => !isSpade(c)) ? top(win.filter((c) => !isSpade(c))) : cheap(win); if (played && !mine) return g.need > 0 && win.length ? cheap(win) : lose.length ? dear(lose) : cheap(win); }
  if (prey >= 0 && best[0] === prey && lose.length) return dear(lose);
  const toss = (a) => { const p = a.filter((c) => !isSpade(c)); if (!p.length) return low(a); const weak = p.filter((c) => !boss(c)); return (weak.length ? weak : p).reduce((x, c) => (hi(c) < hi(x) || (hi(c) === hi(x) && len(c) < len(x)) ? c : x)); };
  if (!hungry) { if (lose.length) return dear(lose.filter((c) => !isSpade(c)).length ? lose.filter((c) => !isSpade(c)) : lose); return last ? dear(win) : cheap(win); }
  if (!win.length) return toss(l); if (mine && (last || boss(best[1]) || (isSpade(best[1]) && !isSpade(trick[0][1])))) return lose.length ? toss(lose) : cheap(win); if (last) return cheap(win);
  const follow = suit(l[0]) === suit(trick[0][1]) && l.every((c) => suit(c) === suit(l[0])); if (!follow) return mine && hi(best[1]) >= 11 ? toss(lose.length ? lose : l) : cheap(win); const t = top(win); if (boss(t)) return t; if (trick.length === 2 && !mine) return hi(t) >= 11 || !lose.length ? t : cheap(win); return low(l);
}
export const cardText = (c) => (({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[rank(c)] || rank(c)) + SUITS[suit(c)] + '\uFE0E';
