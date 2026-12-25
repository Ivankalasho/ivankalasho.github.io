// The computer players in Spades by level. None of them ever looks at anybody else's cards.
// 0 Easy: guesses its tricks loosely and plays like somebody who just learned. It never goes nil.
// 1 Normal: the players in spades.js.
// 2 Hard: deals out the cards it can't see in many ways that fit what everybody called and played, plays each one to the end, and picks what works best on average.
import { suit } from './rules.js';
import { legal, winning, beats, isSpade, hi, choose, estimate, nilRisk, scoreSide, NIL } from './spades.js';

const rnd = () => Math.random(), least = (a, f) => a.reduce((x, c) => (f(c) < f(x) ? c : x)), most = (a, f) => a.reduce((x, c) => (f(c) > f(x) ? c : x)), weight = (c) => hi(c) + (isSpade(c) ? 13 : 0);

// ---------------------------------------------------------------- easy
export function chooseEasy(g) {
  const l = legal(g.hand, g.trick, g.broken); if (l.length === 1) return l[0]; if (rnd() < 0.22) return l[Math.floor(rnd() * l.length)]; const plain = l.filter((c) => !isSpade(c));
  if (!g.trick.length) return plain.length ? most(plain, hi) : most(l, hi); const best = winning(g.trick), win = l.filter((c) => beats(c, best[1])); // leads its biggest, and grabs a trick whenever it can, even its partner's
  return win.length ? (rnd() < 0.5 ? most(win, weight) : least(win, weight)) : least(l, weight);
}
const loose = (hand) => Math.max(0, estimate(hand) + (rnd() - 0.5) * 2.4);
export const tellEasy = (hand) => [Math.min(10, Math.round(loose(hand))), rnd() < 0.3 ? 1 : 0];
export const countEasy = (hand, told) => Math.max(1, Math.min(13, Math.round((hand ? loose(hand) : 0) + (told ? told[0] + told[1] * 0.5 : 0))));

// ---------------------------------------------------------------- hard
// One way the hidden cards could be dealt. w: what a player may know: { hand, me, mate, seen, trick, left: cards each has, none: suits each has run out of, own: tricks each said on their own (-1 for not yet), nil, won }
function guess(w) {
  const hid = []; for (let c = 0; c < 52; c++) if (!w.seen.has(c) && !w.hand.includes(c)) hid.push(c);
  const can = (i, c) => !(w.none[i] >> suit(c) & 1), others = [0, 1, 2, 3].filter((i) => i !== w.me), one = () => {
    for (let t = 0; t < 12; t++) {
      for (let i = hid.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [hid[i], hid[j]] = [hid[j], hid[i]]; } const h = [[], [], [], []], free = (c) => others.filter((i) => can(i, c)).length; h[w.me] = [...w.hand]; let ok = true;
      for (const c of w.tight ? [...hid].sort((a, b) => free(a) - free(b)) : hid) { let sum = 0; const p = others.map((i) => { const room = w.left[i] - h[i].length; if (room <= 0 || !can(i, c)) return 0; const v = room * (w.nil[i] && !w.won[i] && isSpade(c) && hi(c) >= 11 ? 0.12 : 1); sum += v; return v; }); if (!sum) { ok = false; break; } let r = rnd() * sum, k = 0; while (k < 2 && (r -= p[k]) >= 0) k++; while (!p[k]) k = (k + 1) % 3; h[others[k]].push(c); }
      if (ok) return h;
    }
    const h = [[], [], [], []]; h[w.me] = [...w.hand]; let k = 0; for (const c of hid) { while (h[others[k]].length >= w.left[others[k]]) k++; h[others[k]].push(c); } return h; // never stuck
  };
  if (!others.some((i) => w.own[i] >= 0 && !w.nil[i]) || w.hand.length < 5) return one(); let best = null, off = 1e9; for (let k = 0; k < 3; k++) { const h = one(); let d = 0; for (const i of others) if (w.own[i] >= 0 && !w.nil[i]) d += Math.abs(estimate(h[i]) + w.won[i] - w.own[i]); if (d < off) { off = d; best = h; } } return best;
}
// Everybody plays the rest of the hand. calls: what each side needs. first: the card I try now. Gives the tricks everybody ends up with.
function finish(w, h0, calls, first, greedy = -1) {
  const h = h0.map((q) => [...q]), won = [...w.won], seen = new Set(w.seen), nil = w.nil, side = (i) => (w.mate >= 0 ? i & 1 : i), S = calls.length; let trick = w.trick.map((q) => [...q]), broken = w.broken, turn = w.me, go = first;
  for (;;) {
    let c = go; if (c < 0) { const need = calls.map((q) => q || 0); for (let i = 0; i < 4; i++) if (!nil[i]) need[side(i)] -= won[i]; const k = side(turn); let theirs = 0; for (let q = 0; q < S; q++) { if (need[q] < 0) need[q] = 0; if (q !== k && need[q] > theirs) theirs = need[q]; } c = choose({ hand: h[turn], trick, me: turn, mate: w.mate < 0 ? -1 : turn ^ 2, broken, seen, nil, won, need: k === greedy ? 99 : need[k], theirs, bags: w.o.bags }); } go = -1;
    h[turn].splice(h[turn].indexOf(c), 1); trick.push([turn, c]); seen.add(c); if (isSpade(c)) broken = true; if (trick.length < 4) { turn = (turn + 1) & 3; continue; } turn = winning(trick)[0]; won[turn]++; trick = []; if (!h[turn].length) return won;
  }
}
// What a finished hand is worth to my side, against the others. A bag costs its share of the penalty, not the whole thing on the last one.
function value(w, won) {
  const n = w.calls.length, pts = w.calls.map((call, k) => { const who = (n === 2 ? [k, k + 2] : [k]).map((i) => ({ won: won[i], nil: w.nil[i] })), r = scoreSide({ call, who }, { ...w.o, bags: false }); return r.pts - (w.o.bags ? r.over * (w.o.bagCost / w.o.bagAt) * 0.9 : 0); }), k = n === 2 ? w.me & 1 : w.me; return pts[k] - (pts.reduce((a, v) => a + v, 0) - pts[k]) / (n - 1);
}
// Cards next to each other do the same job, so only one of them has to be tried
const same = (l, w) => { const out = []; for (const c of [...l].sort((a, b) => suit(a) - suit(b) || hi(a) - hi(b))) { const p = out[out.length - 1]; if (p !== undefined && suit(p[0]) === suit(c)) { let gap = false; for (let r = hi(p[p.length - 1]) + 1; r < hi(c); r++) { const k = suit(c) * 13 + r - 1; if (!w.seen.has(k) || w.trick.some((q) => q[1] === k)) gap = true; } if (!gap) { p.push(c); continue; } } out.push([c]); } return out.map((g) => g[0]); };

// Thinking happens a little at a time, so the phone that runs the game never stutters. step() does some, and ready says it knows enough.
export class Thinker {
  constructor(w, kind) {
    this.w = w; this.kind = kind; this.n = 0; w.tight = w.none.some(Boolean); if (kind === 'play') { this.c = same(legal(w.hand, w.trick, w.broken), w); this.sum = this.c.map(() => 0); this.row = []; this.deal = null; this.goal = this.c.length < 2 ? 0 : 40; this.max = 150; } else { this.hits = Array(14).fill(0); this.mine = 0; this.nil = 0; this.tryNil = kind.nil && nilRisk(w.hand) < 1.3 && estimate(w.hand) < 3.2; this.goal = 80; this.max = 160; }
  }
  get ready() { return this.n >= this.goal; }
  step(k = 3, ms = 1e9) { const t = performance.now(); for (; k > 0 && this.n < this.max && this.goal && performance.now() - t < ms; k--) this.kind === 'play' ? this.card() : this.call(); }
  card() { const R = this.row; if (!R.length) this.deal = guess(this.w); R.push(value(this.w, finish(this.w, this.deal, this.w.calls, this.c[R.length]))); if (R.length === this.c.length) { R.forEach((v, i) => { this.sum[i] += v; }); this.row = []; this.n++; } }
  get best() { return this.c[this.sum.indexOf(Math.max(...this.sum))]; }
  // Before the hand: how many tricks my side can take if it really wants them, and how often a nil would hold
  call() {
    const w = this.w, h = guess(w), k = w.mate >= 0 ? w.me & 1 : w.me, calls = w.mate >= 0 ? [0, 0] : [0, 0, 0, 0]; for (let i = 0; i < 4; i++) if (!w.nil[i]) calls[w.mate >= 0 ? i & 1 : i] += w.own[i] >= 0 ? w.own[i] : Math.round(estimate(h[i]) + 0.2);
    const g = { ...w, trick: [], me: w.lead }, won = finish({ ...g, mate: w.mate < 0 ? -1 : w.lead ^ 2 }, h, calls, -1, k); let t = 0; for (let i = 0; i < 4; i++) if ((w.mate >= 0 ? i & 1 : i) === k && !w.nil[i]) t += won[i]; this.hits[t]++; this.mine += won[w.me];
    if (this.tryNil) { const nil = [...w.nil]; nil[w.me] = NIL; if (w.mate >= 0) calls[k] = Math.max(1, calls[k] - Math.round(estimate(h[w.me]))); else calls[k] = 0; if (!finish({ ...g, nil, mate: w.mate < 0 ? -1 : w.lead ^ 2 }, h, calls, -1)[w.me]) this.nil++; } this.n++;
  }
  get own() { return this.mine / this.n; }
  get goNil() { return this.tryNil && 100 * ((2 * this.nil) / this.n - 1) > 10 * this.own + 15; }
  // The call that should score the most
  get count() { let best = 1, top = -1e9, over = 0; const w = this.w, bag = w.o.bags ? (w.o.bagCost / w.o.bagAt) * 0.45 - 1 : -1; for (let c = 1; c < 14; c++) { let made = 0; over = 0; for (let t = c; t < 14; t++) { made += this.hits[t]; over += this.hits[t] * (t - c); } const v = (made * 10 * c - (this.n - made) * 10 * c - over * bag) / this.n; if (v > top) { top = v; best = c; } } return best; }
}
