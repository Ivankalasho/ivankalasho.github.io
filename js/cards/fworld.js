// A night of Find the Faker, run on the host phone. Everybody gets the same secret word except one person. Three to six play.
import { PartyMatch, whole } from './party.js';
import { TOPICS, VAGUE, onList, same, near, tidy } from './words.js';

const pick = (l) => l[Math.floor(Math.random() * l.length)], some = (n) => Math.floor(Math.random() * n), mix = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = some(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const LEAST = 3, GOT = 1, FREE = 2; // points: for voting for the faker, and for a faker who gets away with it

export class FakerMatch extends PartyMatch {
  get L() { return 'F'; }
  // o: { target: points, each: clues each, loud: say them out loud instead of typing, blind: the faker gets another word and isn't told, bet: cents, seats }
  setup(o) { this.o = { target: whole(o.target, 1, 50, 5), each: whole(o.each, 1, 3, 2), loud: !!o.loud, blind: !!o.blind, bet: whole(o.bet, 0, 1e8, 0) }; this.sit(o.seats); }
  // Never fewer than three: computers fill in when people have left
  sit(order) { const H = this.host; super.sit(order); while (this.seats.length < LEAST) { const n = H.slots.size; H.addBot(); if (H.slots.size === n) break; super.sit(order); } }
  first() { this.lead = some(this.seats.length); this.used ||= []; this.been = this.seats.map(() => 0); this.last = -1; }
  // Somebody who came in during the game joins at the next round with nothing on the board. When there's money on it they wait for the next game.
  late() {
    if (this.o.bet) return; for (const s of this.host.slots.values()) {
      if (this.at(s.pid) >= 0) continue; let i = this.seats.length; if (i >= 6) i = this.seats.findIndex((q) => q.gone && !q.uid); if (i < 0) return;
      let f = this.folk.findIndex((q) => q.key === this.key(s)); if (f < 0) f = this.folk.push({ key: this.key(s), net: 0, won: 0, n: 0 }) - 1; Object.assign(this.folk[f], { name: s.name, char: s.char }); this.seats[i] = { pid: s.pid, uid: s.uid || '', name: s.name, char: s.char, bot: !!s.bot, gone: false, away: 0, f, hand: [] }; this.sides[i] = { score: 0, got: 0 }; this.been[i] = 0;
    }
  }
  deal() {
    this.late(); this.hand++; const n = this.seats.length;
    // A topic that hasn't come up for the longest time, and a word nobody has had tonight
    const fresh = TOPICS.map((_, i) => i).filter((i) => !this.used.slice(-24).some((u) => u[0] === i)); const t = pick(fresh.length ? fresh : TOPICS.map((_, i) => i)), T = TOPICS[t], seen = this.used.filter((u) => u[0] === t).map((u) => u[1]), left = T.words.map((_, i) => i).filter((i) => !seen.includes(i)), w = pick(left.length ? left : T.words.map((_, i) => i)); this.used.push([t, w]); if (this.used.length > 200) this.used.shift();
    // Anybody can be the faker any round. Somebody who hasn't been for a while is a bit more likely.
    const odds = this.been.map((b, i) => (i === this.last ? 0.6 : 1) / (1 + b * 0.5)); let r = Math.random() * odds.reduce((a, b) => a + b, 0), f = 0; while (f < n - 1 && (r -= odds[f]) > 0) f++; this.been[f]++; this.last = f;
    const l = mix(T.words.map((_, i) => i)); Object.assign(this, { phase: 'clue', topic: t, list: l, word: l.indexOf(w), alt: this.o.blind ? pick(l.map((_, i) => i).filter((i) => l[i] !== w)) : -1, faker: f, turn: this.lead % n, clues: this.seats.map(() => []), votes: this.seats.map(() => -1), due: [], cand: null, twice: false, seen: null, pick: -1, guess: -1, rec: null, ev: ['deal'] }); this.lead = (this.turn + 1) % n; this.pause(330, 60); this.push();
  }
  get words() { return this.list.map((i) => TOPICS[this.topic].words[i].w); }
  // The word somebody was given: the faker's own one, or -1 for a faker who knows it
  given(i) { return i === this.faker ? this.alt : this.word; }

  // ------------------------------------------------------------ what people do
  act(i, m) { return m.a === 'clue' ? this.clue(i, m.t) : m.a === 'vote' ? this.vote(i, m.w) : m.a === 'guess' ? this.name(i, m.c) : null; }
  clue(i, t) {
    if (this.phase !== 'clue') return 'Hang on'; if (this.turn !== i) return `It's ${this.seats[this.turn].name}'s turn`; const typed = !this.o.loud || this.auto(i), c = typed ? tidy(t) : '';
    if (typed) { if (!c) return 'Type a clue first'; const on = onList(c, this.words); if (on) return `"${on}" is on the list. Try another word.`; if (this.clues.some((l) => l.some((q) => same(q, c)))) return 'Somebody already said that. Try another word.'; }
    this.clues[i].push(c); this.ev = ['clue', i, this.clues[i].length - 1]; this.turn = (i + 1) % this.seats.length; if (this.clues.every((l) => l.length >= this.o.each)) { this.phase = 'vote'; this.ask(); } else this.pause(200, 130); this.push(); return null;
  }
  // Everybody votes. Computers take a moment, so people can talk it over first.
  ask() { this.votes = this.seats.map(() => -1); this.due = this.seats.map(() => this.clock + 260 + some(420)); this.pause(60); }
  may(i) { return this.seats.map((_, k) => k).filter((k) => k !== i && (!this.cand || this.cand.includes(k))); }
  vote(i, w) { if (this.phase !== 'vote') return 'Hang on'; if (w === i) return 'You can\'t vote for yourself'; if (!this.may(i).includes(w)) return `It's between ${this.cand?.map((k) => this.seats[k].name).join(' and ') || 'the others'}`; if (this.votes[i] === w) return null; const was = this.votes[i]; this.votes[i] = w; this.ev = ['vote', i, was >= 0 ? 1 : 0]; if (this.votes.every((v) => v >= 0)) this.count(); else this.push(); return null; }
  count() {
    const n = this.seats.map((_, k) => this.votes.filter((v) => v === k).length), top = Math.max(...n), l = n.map((v, k) => (v === top ? k : -1)).filter((k) => k >= 0); this.seen = [...this.votes];
    if (l.length > 1 && !this.twice) { this.twice = true; this.cand = l; this.ev = ['tie', l]; this.ask(); this.due = this.due.map((d) => d + 260); this.push(); return; }
    this.pick = l.length === 1 ? l[0] : -1; if (this.pick === this.faker) { this.phase = 'guess'; this.turn = this.faker; this.ev = ['caught', this.faker]; this.pause(620, 160); this.push(); return; } this.tally();
  }
  name(i, c) { if (this.phase !== 'guess' || i !== this.faker) return 'Hang on'; if (!Number.isInteger(c) || c < 0 || c >= this.list.length || c === this.alt) return 'Pick a word from the list'; this.guess = c; this.tally(); return null; }
  // One point for everybody who voted for the faker. Two for the faker for getting away with it, or for naming the word.
  tally() {
    const f = this.faker, free = this.pick !== f || this.guess === this.word, r = this.seats.map((_, i) => (i === f ? (free ? FREE : 0) : this.seen[i] === f ? GOT : 0)); r.forEach((v, i) => { this.sides[i].score += v; }); const all = this.sides.map((s) => s.score), top = Math.max(...all), lead = all.filter((v) => v === top).length === 1 && top >= this.o.target ? all.indexOf(top) : -1; this.ev = ['done'];
    this.close({ g: this.game, n: this.hand, f, who: this.seats[f].f, how: this.pick < 0 ? 'tie' : this.pick !== f ? 'wrong' : free ? 'named' : 'caught', pick: this.pick, topic: TOPICS[this.topic].name, word: this.words[this.word], w: this.word, alt: this.alt, guess: this.guess, votes: this.seen, k: lead >= 0 ? lead : free ? f : -1, r: r.map((v, i) => [v, 0, all[i]]), hands: this.seats.map(() => []), win: lead });
  }

  // ------------------------------------------------------------ what each phone is told
  // Nobody but the faker is told who the faker is until the vote is in, and the faker never gets the word until it's over. A blind faker isn't told either.
  view(i) {
    const v = super.view(i), open = ['guess', 'hand', 'over'].includes(this.phase), over = open && this.phase !== 'guess', T = TOPICS[this.topic]; v.turn = this.phase === 'clue' || this.phase === 'guess' ? this.turn : -1; v.s.forEach((s, k) => { s.k = this.clues[k].length; s.v = this.votes[k] >= 0; });
    return { ...v, topic: T.name, list: this.words, me: i < 0 ? -1 : this.given(i), fk: i >= 0 && i === this.faker && (!this.o.blind || open), clues: this.clues.map((l) => [...l]), cand: this.cand, mine: i < 0 ? -1 : this.votes[i], seen: this.seen, twice: this.twice, ...(open ? { faker: this.faker, pick: this.pick } : {}), ...(over ? { word: this.word, guess: this.guess } : {}) };
  }

  // ------------------------------------------------------------ computers
  // What the clues so far say about each word on the list
  read(but) { const T = TOPICS[this.topic]; return this.list.map((w) => this.clues.reduce((a, l, k) => a + (k === but ? 0 : l.filter((c) => c && T.words[w].clues.some((q) => near(q, c))).length), 0)); }
  think(i) {
    const T = TOPICS[this.topic], g = this.given(i), words = this.words, ok = (c) => !onList(c, words) && !this.clues.some((l) => l.some((q) => same(q, c))), from = (l) => { const q = l.filter(ok); return q.length ? pick(q) : ''; }, cap = (t) => t[0].toUpperCase() + t.slice(1);
    let c = ''; if (g >= 0) c = Math.random() < 0.2 ? from(T.soft) : from(T.words[this.list[g]].clues);
    else { const s = this.read(i), top = Math.max(...s), l = s.map((v, k) => (v === top ? k : -1)).filter((k) => k >= 0); if (top > 0 && Math.random() < 0.8) c = from(T.words[this.list[pick(l)]].clues); if (!c) c = from(T.soft); }
    return cap(c || from(T.soft) || from(VAGUE) || from(T.words.flatMap((w) => w.clues)) || `Clue ${this.clues.flat().length + 1}`);
  }
  // How little somebody's clues fit the word this computer was given
  doubt(i, k) { const T = TOPICS[this.topic], g = this.given(i), hit = (w, c) => T.words[w].clues.some((q) => near(q, c)); let s = Math.random() * 1.5; for (const c of this.clues[k]) { if (!c) continue; if (g >= 0 && hit(this.list[g], c)) s -= 1.3; else if (g >= 0 && this.list.some((w) => hit(w, c))) s += 1.9; else if (T.soft.some((q) => near(q, c)) || VAGUE.some((q) => same(q, c))) s += 0.9; else s += 0.35; } return s; }
  suspect(i) { return this.may(i).map((k) => [k, this.doubt(i, k)]).sort((a, b) => b[1] - a[1])[0][0]; }

  // 60 times a second
  tick() {
    this.clock++; if (this.wait > 0) this.wait--; if (['hand', 'over'].includes(this.phase) || this.wait) return;
    if (this.phase === 'clue') { if (this.auto(this.turn)) this.clue(this.turn, this.think(this.turn)); return; }
    if (this.phase === 'guess') { if (!this.auto(this.faker)) return; const s = this.read(this.faker).map((v, k) => (k === this.alt ? -9 : v * (0.3 + Math.random()) + Math.random() * 2.2)); this.name(this.faker, s.indexOf(Math.max(...s))); return; }
    // Once every person has voted, the computers don't dawdle
    const men = this.seats.every((s, i) => this.auto(i) || this.votes[i] >= 0); for (let i = 0; i < this.seats.length; i++) { if (this.votes[i] >= 0 || !this.auto(i)) continue; if (men && this.due[i] > this.clock + 60) this.due[i] = this.clock + 20 + some(40); if (this.clock >= this.due[i]) { this.vote(i, this.suspect(i)); return; } }
  }
}
