// A night of Bones, run on the host phone. Up to four play with the small set (28 bones), five or six with the big one (55).
import { shuffle } from './rules.js';
import { PartyMatch, whole } from './party.js';
import { HAND, tiles, tile, dots, isDouble, near5, read, spots, moves, opener, choose } from './bones.js';

const byNumber = (a, b) => tile(a)[1] - tile(b)[1] || tile(a)[0] - tile(b)[0];

export class BonesMatch extends PartyMatch {
  get L() { return 'D'; }
  // o: { fives: score whenever the ends add up to 5, 10, 15…, teams, draw: take from the pile when you can't play, target, bet: cents, seats: [pid, …] in playing order }
  setup(o) { this.o = { fives: o.fives !== false, teams: !!o.teams, draw: o.draw !== false, target: whole(o.target, 10, 5000, o.fives === false ? 100 : 150), bet: whole(o.bet, 0, 1e8, 0) }; this.sit(o.seats); }
  first() { this.lead = -1; } // a new game: the biggest double starts
  deal() {
    this.hand++; this.top = this.seats.length > 4 ? 9 : 6; const d = shuffle([...Array(tiles(this.top)).keys()]); for (const s of this.seats) { s.hand = d.splice(-HAND).sort(byNumber); s.out = []; } for (const s of this.sides) s.got = 0;
    const o = this.lead < 0 ? opener(this.seats.map((s) => s.hand)) : null; Object.assign(this, { phase: 'play', line: [], pile: d, turn: o ? o[0] : this.lead, must: o ? o[1] : -1, rec: null, ev: ['deal'] }); this.pause(130); this.push();
  }
  can(i) { const m = moves(this.seats[i].hand, this.line, this.o.fives); return this.must < 0 ? m : m.filter((q) => q[0] === this.must); }
  get dry() { return !this.o.draw || !this.pile.length; }
  act(i, m) { return m.a === 'play' ? this.play(i, m.t, m.e) : m.a === 'draw' ? this.draw(i) : null; }
  may(i) { return this.phase !== 'play' ? 'Hang on' : this.turn !== i ? `It's ${this.seats[this.turn].name}'s turn` : null; }
  play(i, id, e) {
    const s = this.seats[i], no = this.may(i); if (no) return no; if (!s.hand.includes(id)) return 'You don\'t have that one'; if (this.must >= 0 && id !== this.must) return `Start with ${isDouble(this.must) ? 'your biggest double' : 'your biggest bone'}`; if (!spots(id, this.line, this.o.fives).includes(e)) return 'It doesn\'t fit there';
    s.hand = s.hand.filter((q) => q !== id); this.must = -1; const q = [id, e, i, 0]; this.line.push(q); const { sum } = read(this.line, this.o.fives), k = this.side(i), t = this.sides[k]; if (this.o.fives && sum % 5 === 0) { q[3] = sum; t.score += sum; t.got += sum; } this.ev = ['play', i, id, q[3]];
    if (t.score >= this.o.target) this.tally(i, 'five'); else if (!s.hand.length) this.tally(i, 'out'); else this.pass(48); return null;
  }
  draw(i) { const no = this.may(i); if (no) return no; if (!this.o.draw) return 'You play without the pile'; if (!this.pile.length) return 'The pile is empty'; if (this.can(i).length) return 'You have one that fits'; this.seats[i].hand.push(this.pile.pop()); this.ev = ['draw', i]; this.pause(26, 14); this.push(); return null; }
  // On to the next one, unless nobody can do anything any more
  pass(n) { this.turn = (this.turn + 1) % this.seats.length; if (this.dry && !this.seats.some((_, i) => this.can(i).length)) { this.tally(-1, 'block'); return; } this.pause(n); this.push(); }
  knock(i) { const s = this.seats[i]; for (const e of read(this.line, this.o.fives).ends) if (e && !s.out.includes(e.v)) s.out.push(e.v); this.ev = ['pass', i]; this.pass(56); }
  // how: 'out' somebody played their last one, 'block' nobody can play, 'five' somebody reached the score
  tally(w, how) {
    const left = this.seats.map((s) => s.hand.reduce((a, id) => a + dots(id), 0)), by = this.sides.map((_, k) => this.members(k).reduce((a, i) => a + left[i], 0)); let k = w < 0 ? -1 : this.side(w), pts = 0; if (how === 'block') { const low = Math.min(...by); if (by.filter((v) => v === low).length === 1) { k = by.indexOf(low); w = this.members(k).sort((a, b) => left[a] - left[b])[0]; pts = -low; } }
    if (k >= 0 && how !== 'five') { pts += by.reduce((a, v, q) => a + (q === k ? 0 : v), 0); if (this.o.fives) pts = near5(pts); this.sides[k].score += pts; } else pts = 0; this.lead = w < 0 ? this.turn : w; const best = Math.max(...this.sides.map((s) => s.score)), win = best >= this.o.target ? this.sides.findIndex((s) => s.score === best) : -1;
    this.close({ g: this.game, n: this.hand, how, w, k, pts, left, hands: this.seats.map((s) => s.hand), r: this.sides.map((s, q) => [s.got, q === k ? pts : 0, s.score]), win });
  }
  view(i) { return { ...super.view(i), top: this.top, line: this.line, pile: this.pile.length, must: this.turn === i ? this.must : -1 }; }

  // 60 times a second
  tick() {
    this.clock++; if (this.wait > 0) this.wait--; if (this.wait || this.phase !== 'play') return; const i = this.turn, none = !this.can(i).length; if (none && this.dry) { this.knock(i); return; } if (!this.auto(i)) return; if (none) { this.draw(i); return; }
    const n = (i + 1) % this.seats.length, s = this.seats[i], q = this.must >= 0 ? this.can(i)[0] : choose({ hand: s.hand, line: this.line, spin: this.o.fives, fives: this.o.fives, top: this.top, next: this.seats[n].hand.length, foe: this.side(n) !== this.side(i), void: new Set(this.seats[n].out) }); this.play(i, ...q);
  }
}
