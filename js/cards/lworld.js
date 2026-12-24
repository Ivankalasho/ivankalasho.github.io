// A night of Last Card, run on the host phone. Two to six play.
import { shuffle } from './rules.js';
import { PartyMatch, whole } from './party.js';
import { DEAL, SKIP, TURN, TWO, FOUR, type, color, isWild, worth, whyNot, fits, bestColor, choose } from './last.js';

const GRACE = 55, OPEN = 150; // how long you have to say it before anybody can catch you, and how long they get at least

export class LastMatch extends PartyMatch {
  get L() { return 'U'; }
  // o: { target: points, or 0 for one hand, stack: pass a +2 or +4 on, till: draw until you can play, swap: 7 trades hands and 0 moves them all along, bet: cents, seats }
  setup(o) { this.o = { target: o.target === 0 ? 0 : whole(o.target, 50, 5000, 500), stack: o.stack !== false, till: !!o.till, swap: !!o.swap, bet: whole(o.bet, 0, 1e8, 0) }; this.sit(o.seats); }
  first() { this.lead = Math.floor(Math.random() * this.seats.length); }
  deal() {
    this.hand++; const d = shuffle([...Array(108).keys()]); for (const s of this.seats) { s.hand = d.splice(-DEAL); s.call = false; } let k = d.length - 1; while (type(d[k]) > 9) k--; const [up] = d.splice(k, 1);
    Object.assign(this, { phase: 'play', deck: d, heap: [up], col: color(up), dir: 1, turn: this.lead % this.seats.length, pend: 0, drew: -1, risk: null, stuck: 0, rec: null, ev: ['deal'] }); this.lead = (this.turn + 1) % this.seats.length; this.pause(150); this.push();
  }
  get top() { return this.heap[this.heap.length - 1]; }
  step(n = 1) { const l = this.seats.length; return (((this.turn + this.dir * n) % l) + l) % l; }
  act(i, m) { return m.a === 'play' ? this.play(i, m.c, m.w, m.to) : m.a === 'draw' ? this.draw(i) : m.a === 'keep' ? this.keep(i) : m.a === 'call' ? this.call(i) : m.a === 'catch' ? this.grab(i, m.w) : null; }
  may(i) { return !['play', 'drew'].includes(this.phase) ? 'Hang on' : this.turn !== i ? `It's ${this.seats[this.turn].name}'s turn` : null; }
  pull() { if (!this.deck.length && this.heap.length > 1) { const up = this.heap.pop(); this.deck = shuffle(this.heap); this.heap = [up]; } return this.deck.pop(); }
  give(i, n) { const s = this.seats[i]; let k = 0; for (; k < n; k++) { const c = this.pull(); if (c === undefined) break; s.hand.push(c); } if (k) s.call = false; return k; }

  play(i, id, col, to) {
    const s = this.seats[i], no = this.may(i); if (no) return no; if (!s.hand.includes(id)) return 'You don\'t have that card'; if (this.phase === 'drew' && id !== this.drew) return 'Play the card you just took, or keep it'; const bad = whyNot(id, this.top, this.col, this.pend); if (bad) return bad; const t = type(id), trade = this.o.swap && s.hand.length > 1;
    if (isWild(id) && ![0, 1, 2, 3].includes(col)) return 'Pick a color'; if (trade && t === 7 && (!Number.isInteger(to) || to === i || !this.seats[to])) return 'Pick who to trade with';
    this.moved(i); s.hand = s.hand.filter((q) => q !== id); this.heap.push(id); this.col = isWild(id) ? col : color(id); this.drew = -1; this.stuck = 0; this.ev = ['play', i, id]; let n = 1;
    if (t === SKIP) { this.ev.push('skip', this.step()); n = 2; } else if (t === TURN) { this.dir *= -1; if (this.seats.length === 2) { n = 2; this.ev.push('skip', 1 - i); } else this.ev.push('turn'); } else if (t === TWO || t === FOUR) this.pend += t === TWO ? 2 : 4;
    if (!s.hand.length) { if (this.pend) { const w = this.step(), k = this.give(w, this.pend); this.pend = 0; this.ev.push('take', w, k); } this.tally(i); return null; }
    if (trade && t === 7) { [s.hand, this.seats[to].hand] = [this.seats[to].hand, s.hand]; s.call = this.seats[to].call = false; this.ev.push('swap', to); } else if (trade && t === 0) { const l = this.seats.map((q) => q.hand), m = l.length; this.seats.forEach((q, k) => { q.hand = l[(k - this.dir + m) % m]; q.call = false; }); this.ev.push('round'); }
    else if (s.hand.length === 1 && !s.call) this.risk = { i, t: this.clock + GRACE, open: false, by: -1, at: 0, done: false }; else if (s.hand.length === 1) this.ev.push('last'); if (s.hand.length > 2) s.call = false; this.go(n); return null;
  }
  draw(i) {
    const no = this.may(i); if (no) return no; if (this.phase === 'drew') return 'Play it or keep it'; this.moved(i); if (this.pend) { this.take(i); return null; } let n = 0, c; do { c = this.pull(); if (c === undefined) break; this.seats[i].hand.push(c); n++; } while (this.o.till && !fits(c, this.top, this.col)); if (n) this.seats[i].call = false; this.ev = n ? ['draw', i, n] : ['pass', i];
    if (c !== undefined && fits(c, this.top, this.col)) { this.phase = 'drew'; this.drew = c; this.stuck = 0; this.pause(40, 20); this.push(); return null; } if (n) this.stuck = 0; else if (++this.stuck >= this.seats.length) { this.tally(this.lightest()); return null; } this.go(1); return null;
  }
  keep(i) { const no = this.may(i); if (no) return no; if (this.phase !== 'drew') return 'Take a card first'; this.moved(i); this.drew = -1; this.ev = ['keep', i]; this.go(1); return null; }
  take(i) { const k = this.give(i, this.pend); this.pend = 0; this.ev = ['take', i, k]; this.go(1); }
  // The next one's turn. Somebody who has to take cards and can't pass them on just gets them.
  go(n) { this.turn = this.step(n); this.phase = this.pend && !(this.o.stack && this.seats[this.turn].hand.some((id) => fits(id, this.top, this.col, this.pend))) ? 'take' : 'play'; this.pause(this.phase === 'take' ? 52 : 58, this.phase === 'take' ? 1 : 40); this.push(); }
  lightest() { const l = this.seats.map((s) => worth(s.hand)); return l.indexOf(Math.min(...l)); }

  // ------------------------------------------------------------ saying "Last card!"
  moved(i) { const r = this.risk; if (!r) return; if (r.i === i) this.risk = null; else r.done = true; }
  call(i) { const s = this.seats[i]; if (this.risk?.i === i) this.risk = null; else if (s.call || !(this.turn === i && s.hand.length === 2 && ['play', 'drew'].includes(this.phase))) return s.call ? null : 'Say it when you\'re going down to one card'; s.call = true; this.ev = ['call', i]; this.push(); return null; }
  grab(i, w) { const r = this.risk; if (!r || r.i !== w || w === i) return 'Too late!'; if (!r.open) return null; this.risk = null; this.give(w, 2); this.ev = ['caught', w, i]; this.wait = Math.max(this.wait, 60); this.push(); return null; }
  tally(w) {
    const left = this.seats.map((s) => worth(s.hand)), pts = left.reduce((a, v, i) => a + (i === w ? 0 : v), 0) - (this.seats[w].hand.length ? left[w] : 0); this.sides[w].score += pts; this.risk = null; this.pend = 0; const win = this.sides[w].score >= this.o.target ? w : -1;
    this.close({ g: this.game, n: this.hand, how: this.seats[w].hand.length ? 'block' : 'out', w, k: w, pts, left, hands: this.seats.map((s) => s.hand), r: this.sides.map((s, q) => [0, q === w ? pts : 0, s.score]), win });
  }
  view(i) { const me = this.turn === i, r = this.risk, v = super.view(i); v.s.forEach((s, q) => { s.call = this.seats[q].call; }); return { ...v, up: this.top, col: this.col, dir: this.dir, pend: this.pend, deck: this.deck.length, drew: me ? this.drew : -1, risk: r ? { i: r.i, open: r.open } : null }; }

  // 60 times a second
  tick() {
    this.clock++; if (this.wait > 0) this.wait--; if (['hand', 'over'].includes(this.phase)) return; const r = this.risk;
    if (r) { // computers forget to catch you about half the time, and when they forget to say it everybody gets a moment to catch them
      if (!r.open && this.clock >= r.t) { r.open = true; const l = this.seats.map((_, i) => i).filter((i) => i !== r.i && this.seats[i].bot); if (l.length && Math.random() < 0.5) { r.by = l[Math.floor(Math.random() * l.length)]; r.at = this.clock + 75 + Math.floor(Math.random() * 90); } this.push(); } else if (r.open && r.by >= 0 && this.clock >= r.at) { this.grab(r.by, r.i); return; } else if (r.open && r.done && this.clock >= r.t + OPEN) { this.risk = null; this.push(); }
    }
    if (this.wait) return; const i = this.turn, s = this.seats[i]; if (this.phase === 'take') { this.moved(i); this.take(i); return; } if (!this.auto(i) || (r && this.seats[r.i].bot && this.clock < r.t + OPEN)) return;
    const id = choose({ hand: s.hand, top: this.top, col: this.col, pend: this.pend, next: this.seats[this.step()].hand.length, only: this.phase === 'drew' ? this.drew : -1 }); if (id === null) { this.phase === 'drew' ? this.keep(i) : this.draw(i); return; }
    if (s.hand.length === 2 && !s.call && Math.random() < 0.8) s.call = true; const others = this.seats.map((_, q) => q).filter((q) => q !== i).sort((a, b) => this.seats[a].hand.length - this.seats[b].hand.length); this.play(i, id, bestColor(s.hand.filter((q) => q !== id)), others[0]);
  }
}
