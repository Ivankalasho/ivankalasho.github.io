// A night of Pusoy, run on the host phone. It deals, checks every hand, moves the money and writes the ledger.
// All money is whole cents. At any moment what everybody has plus what's in the pots equals what everybody brought.
// There can be two jackpots, each with its own pot, and a night can have one, both or neither: a sweep pot and color cards.
import { shuffle, isRed, rank } from './rules.js';
import { SIZE, wrongOrder, settle, squareUp, arrange, isStraightFlush, money } from './poker.js';
import { setHand, hope, wantDouble, wantTake } from './pbrain.js';
import { levelOf } from './levels.js';

export const SEATS = 4, POTS = ['sweep', 'color'];
const whole = (n, d, max = 1e8) => (Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : d), NEED = 2;

export class PusoyMatch {
  // o: { vals: [top, middle, bottom], sweep and color: { ante (each adds every hand), seed (extra from each to start a pot) } or nothing, col: { r, red }, dbl: doubling is on, start, skill: the computers, 0 easy, 1 normal, 2 hard, seats: [{ pid, start }], out: [pid] (watching) }
  constructor(host, o = {}) {
    this.host = host; this.run = ++host.run; this.clock = 0; this.v = 0; this.n = 0; const v = Array.isArray(o.vals) ? o.vals : [], start = whole(o.start, 50000);
    this.o = { vals: [0, 1, 2].map((k) => whole(v[k], 2500)), start, skill: levelOf(o.skill ?? 1), dbl: !!o.dbl }; this.pots = {}; for (const k of POTS) if (o[k]) this.pots[k] = { ante: whole(o[k].ante, 1000), seed: whole(o[k].seed, 1000), v: 0, put: [], fresh: true }; this.col = { r: Math.max(1, Math.min(13, o.col?.r | 0 || 1)), red: o.col?.red !== false };
    this.seats = []; this.log = []; this.sent = 0; this.phase = 'show'; this.pick = -1; this.rec = null; this.bench = new Set(); this.muck = new Set(); this.mucks = 0; this.cube = 1; this.by = -1; this.falls = [];
    for (const pid of o.out || []) { const s = host.slots.get(pid); if (s) this.bench.add(s.uid || s.pid); }
    const own = new Map((o.seats || []).map((q) => [q.pid, whole(q.start, start)])), order = [...host.slots.values()].filter((s) => !this.bench.has(s.uid || s.pid)).sort((a, b) => own.has(b.pid) - own.has(a.pid)); for (const s of order.slice(0, SEATS)) this.sit(s, own.get(s.pid) ?? start); this.deal();
  }
  sit(s, start) { this.seats.push({ pid: s.pid, uid: s.uid || '', name: s.name, char: s.char, bot: !!s.bot, gone: false, away: 0, start, buy: 0, bal: start, hand: [], lines: null, ok: false, in: false, out: false, at: 1, hn: 0, dn: 0, think: 0 }); this.log.push({ sit: [this.seats.length - 1, start] }); }
  at(pid) { return this.seats.findIndex((s) => s.pid === pid && !s.gone); }
  get pot() { return POTS.reduce((a, k) => a + (this.pots[k]?.v || 0), 0); }
  get playing() { return this.seats.map((s, i) => i).filter((i) => this.seats[i].in); }

  // ------------------------------------------------------------ a hand
  deal() {
    // Somebody new sits down, with the same money everybody else was given. If every chair is taken, a computer player gets up for a person.
    const free = () => this.seats.filter((q) => !q.gone).length < SEATS; for (const s of [...this.host.slots.values()].filter((q) => this.at(q.pid) < 0 && !this.bench.has(q.uid || q.pid)).sort((a, b) => !!a.bot - !!b.bot)) { if (!free() && !s.bot) { const i = this.seats.findIndex((q) => q.bot && !q.gone), q = this.seats[i], pid = q?.pid; if (q) { Object.assign(q, { gone: true, pid: -1 - i, away: this.clock }); this.host.drop(pid, true); } } if (free() && this.host.slots.get(s.pid) === s) this.sit(s, this.o.start); }
    if (this.seats.filter((s) => !s.gone).length < NEED) return 'You need at least two players.'; const deck = shuffle([...Array(52).keys()]), rec = { n: ++this.n, put: {}, lines: [], sw: -1, win: {}, half: [], net: [] }; this.muck.clear(); this.was = {}; this.cube = 1; this.by = -1; this.falls = [];
    this.seats.forEach((s, i) => { Object.assign(s, { in: !s.gone, hand: s.gone ? [] : deck.splice(-13).sort((a, b) => a - b), lines: null, ok: false, out: false, at: 1, think: 150 + Math.floor(Math.random() * 260) }); });
    for (const k of POTS) { const P = this.pots[k]; if (!P) continue; const a = rec.put[k] = P.ante + (P.fresh ? P.seed : 0); this.was[k] = P.fresh; P.fresh = false; for (const i of this.playing) { this.seats[i].bal -= a; P.put[i] = (P.put[i] || 0) + a; P.v += a; } } this.rec = rec; this.phase = 'set'; this.pick = -1; this.push(); return null;
  }
  // Voting to muck a hand. It's secret: nobody else's phone is told anything until every person who was dealt in has voted. Then
  // everything that went into the pots comes back and the cards are dealt again. Computer players go along with the people.
  get voters() { return this.playing.filter((i) => !this.seats[i].bot); }
  vote(i, on) {
    if (this.phase !== 'set' || !this.seats[i].in) return 'This hand is over'; if (on === this.muck.has(i)) return null; if (on) this.muck.add(i); else this.muck.delete(i);
    if (this.voters.every((q) => this.muck.has(q)) && this.seats.filter((s) => !s.gone).length >= NEED) this.redeal(); else { const s = this.host.slots.get(this.seats[i].pid); if (s?.link) s.link.send(this.view(i)); } return null;
  }
  redeal() { for (const k of POTS) { const P = this.pots[k], a = this.rec.put[k]; if (!P) continue; for (const i of this.playing) { this.seats[i].bal += a; P.put[i] -= a; P.v -= a; } P.fresh = this.was[k]; } this.log.push({ muck: this.n-- }); this.mucks++; this.deal(); }
  // say: 'dbl' or 'take' does that too, in the same tap
  set(i, l, say) {
    const s = this.seats[i]; if (this.phase !== 'set' || !s.in) return 'This hand is over'; if (s.out) return 'You dropped out of this hand.'; if (!Array.isArray(l) || l.length !== 3 || !l.every((q, k) => Array.isArray(q) && q.length === SIZE[k])) return 'Put 3 on top, 5 in the middle and 5 on the bottom.';
    const all = l.flat(); if (new Set(all).size !== 13 || !all.every((c) => s.hand.includes(c))) return 'Those aren\'t your cards.'; const bad = wrongOrder(l); if (bad) return bad[1]; s.lines = l.map((q) => [...q]); s.ok = true; if (say === 'dbl') { const no = this.raise(i); if (no) this.go(); return no; } if (say === 'take' && this.owes(i)) s.at = this.cube; this.go(); return null;
  }
  // Doubling, like the cube in backgammon. Once a hand, somebody whose cards are in can double what every line pays. Everybody else takes it and
  // plays for double, or drops out and pays whoever doubled the normal price of one line. That money moves when the cards turn over.
  get price() { const v = this.o.vals, a = (v[0] + v[1] + v[2]) / 3; return v.every((q) => q % 100 === 0) ? Math.ceil(a / 100) * 100 : Math.ceil(a); } // the average, when lines pay different amounts
  get left() { return this.playing.filter((i) => !this.seats[i].out); }
  owes(i) { const s = this.seats[i]; return !!s?.in && !s.out && this.by >= 0 && s.at !== this.cube; } // still has to say
  ready(i) { const s = this.seats[i]; return s.out || (s.ok && !this.owes(i)); }
  go() { if (this.left.length < 2 || this.playing.every((i) => this.ready(i))) this.show(); else this.push(); }
  raise(i) {
    const s = this.seats[i]; if (this.phase !== 'set' || !s.in || s.out) return 'This hand is over'; if (!this.o.dbl) return 'Doubling is off.'; if (this.by >= 0) return this.by === i ? 'You already doubled.' : `${this.seats[this.by].name} doubled first.`; if (!s.ok) return 'Set your hand first.';
    this.cube = 2; this.by = i; s.at = 2; s.dn++; for (const q of this.seats) if (q.bot) q.think = Math.max(q.ok ? 0 : q.think, 175 + Math.floor(Math.random() * 160)); // once everybody has read it
    this.go(); return null;
  }
  take(i) { if (this.phase !== 'set' || !this.owes(i)) return 'There\'s nothing to take'; this.seats[i].at = this.cube; this.go(); return null; }
  fold(i) { if (this.phase !== 'set' || !this.owes(i)) return 'Nobody doubled'; Object.assign(this.seats[i], { out: true, ok: false, lines: null }); this.falls.push([i, this.by, this.price]); this.go(); return null; }
  show() {
    const who = this.left, alone = who.length < 2, r = alone ? { lines: [], sweep: -1, net: [0] } : settle(who.map((i) => this.seats[i].lines), this.o.vals.map((v) => v * this.cube)), rec = this.rec, { sweep: S, color: C } = this.pots, change = this.seats.map((s) => (s.in ? -(rec.put.sweep || 0) - (rec.put.color || 0) : 0)), take = (P, i, a) => { P.v -= a; this.seats[i].bal += a; change[i] += a; }, all = (P, i) => { const a = P.v; take(P, i, a); P.put = []; P.fresh = true; return [i, a]; };
    rec.lines = r.lines.map((q) => ({ w: q.w.map((k) => who[k]), pay: q.pay, d: this.seats.map((_, i) => (who.includes(i) ? q.d[who.indexOf(i)] : null)) })); rec.sw = r.sweep < 0 ? -1 : who[r.sweep]; who.forEach((i, k) => { this.seats[i].bal += r.net[k]; change[i] += r.net[k]; });
    if (this.by >= 0) { Object.assign(rec, { x: this.cube, by: this.by, falls: this.falls }); for (const [i, to, a] of this.falls) { this.seats[i].bal -= a; change[i] -= a; this.seats[to].bal += a; change[to] += a; } } for (const i of this.playing) this.seats[i].hn++;
    // The sweep pot. Win a line with a straight flush and half of it is yours, and a tie shares that half.
    if (S && rec.sw >= 0) rec.win.sweep = all(S, rec.sw);
    else if (S?.v > 0) {
      const was = S.v, half = Math.floor(was / 2); rec.lines.forEach((q, k) => { if (!q.w.every((i) => isStraightFlush(this.seats[i].lines[k]))) return; q.w.forEach((i, n) => { const a = Math.floor(half / q.w.length) + (n < half % q.w.length ? 1 : 0); if (!a) return; rec.half.push([i, a, k]); take(S, i, a); }); });
      if (S.v !== was) { let left = S.v; S.put = this.seats.map((_, i) => { const a = Math.floor(((S.put[i] || 0) * S.v) / was); left -= a; return a; }); for (let i = 0; left > 0; i = (i + 1) % S.put.length) { S.put[i]++; left--; } if (!S.v) S.fresh = true; } // what's left still belongs to everybody in the same shares
    }
    // The color cards have a pot of their own. Whoever was dealt both takes it and picks the next ones.
    if (C) { rec.col = { ...this.col }; const i = this.playing.find((q) => this.seats[q].hand.filter((c) => rank(c) === this.col.r && isRed(c) === this.col.red).length === 2) ?? -1; if (i >= 0) { rec.win.color = all(C, i); this.pick = i; this.seats[i].think = 1500; } }
    rec.net = this.seats.map((s, i) => (s.in ? change[i] : null)); rec.bal = this.seats.map((s) => s.bal); rec.pots = this.jars(); this.log.push(rec); this.phase = 'show'; this.push();
  }
  jars() { return Object.fromEntries(POTS.filter((k) => this.pots[k]).map((k) => [k, this.pots[k].v])); }
  next() { if (this.phase !== 'show') return 'This hand isn\'t finished.'; if (this.pick >= 0 && this.seats[this.pick].bot) this.any(); if (this.pick >= 0) return `${this.seats[this.pick].name} has to pick the next color card first.`; return this.deal(); }
  color(r, red) { if (this.pick < 0) return 'It\'s already picked'; if (!Number.isInteger(r) || r < 1 || r > 13) return 'Pick a card'; this.log.push({ col: [this.pick, r, !!red] }); this.col = { r, red: !!red }; this.pick = -1; this.push(); return null; }
  any() { this.color(1 + Math.floor(Math.random() * 13), Math.random() < 0.5); } // a computer player picks
  skill(v) { this.o.skill = levelOf(v); this.push(); } // the host can change how good the computers are at any time
  // Somebody buys back in, or a buy-in gets taken back (the host does this). What they are in for is what they started with plus this.
  buy(i, a) { const s = this.seats[i]; if (!s || !Number.isInteger(a) || !a || Math.abs(a) > 1e8) return 'Type an amount'; if (s.start + s.buy + a < 0) return `${s.name} is only in for ${money(s.start + s.buy)}.`; s.buy += a; s.bal += a; this.log.push({ buy: [i, a], in: s.start + s.buy }); this.push(); return null; }

  // The end of the night: a hand nobody finished doesn't count, and whatever is in the pots goes back to the people who put it in.
  finish() {
    const back = this.seats.map((s, i) => [i, POTS.reduce((a, k) => a + (this.pots[k]?.put[i] || 0), 0)]).filter(([, a]) => a > 0); for (const [i, a] of back) this.seats[i].bal += a; for (const k of POTS) if (this.pots[k]) Object.assign(this.pots[k], { v: 0, put: [] }); if (back.length) this.log.push({ back });
    const net = this.seats.map((s) => s.bal - s.start - s.buy), pay = squareUp(net), H = this.host; this.sendLog(); H.all({ k: 'Pend', run: this.run, hands: this.log.filter((q) => q.lines).length, pay, res: this.seats.map((s, i) => ({ i, pid: s.pid, name: s.name, char: s.char, bot: s.bot, start: s.start, buy: s.buy, bal: s.bal, net: net[i] })) }); H.phase = 'cresults'; H.cm = null;
  }

  // ------------------------------------------------------------ people and messages
  client(slot, m) { if (m.k !== 'Pa' || m.run !== this.run) return; const i = this.at(slot.pid); let no = null; if (m.a === 'col') { const p = this.seats[this.pick]; no = i >= 0 && i === this.pick ? this.color(m.r, m.red) : p?.gone && slot.link?.local ? this.color(m.r, m.red) : 'The winner picks the card'; } else if (i < 0) return; else if (m.a === 'muck') no = this.vote(i, !!m.on); else if (m.a === 'done') no = this.set(i, m.l, m.say); else if (m.a === 'dbl') no = this.raise(i); else if (m.a === 'take') no = this.take(i); else if (m.a === 'fold') no = this.fold(i); else if (m.a === 'undo' && this.phase === 'set' && this.seats[i].ok) { this.seats[i].ok = false; this.push(); } if (no) slot.link.send({ k: 'Px', run: this.run, why: no }); }
  enter(slot) { const i = this.seats.findIndex((s) => s.gone && s.uid && s.uid === slot.uid), k = this.at(slot.pid); if (i >= 0) { Object.assign(this.seats[i], { gone: false, pid: slot.pid, name: slot.name, char: slot.char }); this.sendLog(slot); this.push(); } else { this.sendLog(slot); slot.link.send(this.view(k)); } }
  drop(pid) { const i = this.at(pid); if (i < 0) return; const s = this.seats[i]; s.gone = true; s.pid = -1 - i; s.away = this.clock; this.push(); }
  view(i) {
    const show = this.phase === 'show' && this.rec?.net.length, me = this.seats[i], open = show && this.rec.lines.length;
    return { k: 'Ps', run: this.run, v: this.v, n: this.n, i, ph: this.phase, vals: this.o.vals, start: this.o.start, sk: this.o.skill, db: this.o.dbl ? { v: this.cube, by: this.by, p: this.price } : null, ask: this.phase === 'set' && this.owes(i), pots: this.jars(), col: this.col, pick: this.pick, s: this.seats.map((s, q) => ({ p: s.pid, n: s.name, c: s.char, b: s.bot, g: s.gone, in: s.in, ok: this.phase === 'set' && s.in ? this.ready(q) : s.ok, o: s.out, t: this.by >= 0 && q !== this.by && s.at === this.cube, m: s.bal, st: s.start, bu: s.buy })), h: me?.in ? me.hand : [], l: me?.ok ? me.lines : null, mu: this.mucks, mv: this.phase === 'set' && this.muck.has(i), ...(show ? { H: this.seats.map((s) => (open && s.in && !s.out ? s.lines : null)), rec: this.rec } : {}) };
  }
  // The ledger only ever grows, so each phone is sent just the new lines, and all of them when it joins.
  sendLog(slot) { const send = (from, to) => { for (let a = from; a < this.log.length; a += 12) for (const l of to) l.send({ k: 'Pl', run: this.run, a, l: this.log.slice(a, a + 12) }); }; if (slot) { send(0, [slot.link]); return; } const all = [...this.host.slots.values()].map((s) => s.link).filter(Boolean); send(this.sent, all); this.sent = this.log.length; }
  push() { this.v++; this.sendLog(); for (const slot of this.host.slots.values()) if (slot.link) slot.link.send(this.view(this.at(slot.pid))); }

  // Plays for a computer, or for somebody who's gone: sets the hand, and answers a double. It only ever knows its own cards.
  auto(i) {
    const s = this.seats[i], level = s.gone ? 1 : this.o.skill, g = { n: this.left.length, vals: this.o.vals, pot: (this.pots.sweep?.v || 0) / this.cube }, l = s.ok ? s.lines : s.gone ? arrange(s.hand) : setHand(level, s.hand, g), h = this.o.dbl ? hope(l, g) : 0, by = this.seats[this.by];
    if (this.owes(i)) { if (!wantTake(level, h, (by.dn + 1) / (by.hn + 6))) this.fold(i); else if (s.ok) this.take(i); else this.set(i, l, 'take'); } else this.set(i, l, !s.gone && this.o.dbl && this.by < 0 && wantDouble(level, h) ? 'dbl' : '');
  }

  // 60 times a second: computer players take a moment, and somebody whose phone dropped out gets 20 seconds before their hand is set for them.
  tick() {
    this.clock++; if (this.phase === 'set') { for (let i = 0; i < this.seats.length; i++) { const s = this.seats[i]; if (!s.in || this.ready(i)) continue; if (s.gone ? this.clock - s.away > 1200 : s.bot && --s.think <= 0) { this.auto(i); return; } } }
    else if (this.pick >= 0 && this.seats[this.pick].bot && --this.seats[this.pick].think <= 0) this.any();
  }
}
