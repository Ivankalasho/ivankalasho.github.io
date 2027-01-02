// A night of Spades, run on the host phone: calling, playing, scoring, and who owes who. Each phone is only told what that player may see.
// With partners, one of the two says what they have ("3 and a maybe") and the other, the caller, makes the final count for the team.
// They trade jobs every hand, because the calls go around the table from the dealer's left.
import { shuffle, suit } from './rules.js';
import { squareUp } from './poker.js';
import { levelOf } from './levels.js';
import { takeChair } from './seats.js';
import { Thinker, chooseEasy, tellEasy, countEasy } from './sbrain.js';
import { legal, whyNot, winning, isSpade, byHand, scoreSide, estimate, nilRisk, tell, count, choose, NIL, BLIND, BEHIND, BAG_LIMIT, BAG_COST } from './spades.js';

export const CHAIRS = 4;
const MINDS = new WeakMap(); // what the Hard computer players are thinking about right now. It never leaves this phone, and a phone that takes the room over just starts again.
const whole = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d);

export class SpadesMatch {
  // o: { teams, target, nil, blind, bags, bagAt: how many bags cost points (10), bagCost: how many points (100), bet: what each loser pays in cents (0 for no money), skill: the computers, 0 easy, 1 normal, 2 hard, seats: [pid, …] around the table (partners sit across), out: [pid, …] who only watches }
  constructor(host, o = {}) {
    this.host = host; this.run = ++host.run; this.v = 0; this.clock = 0; this.sent = 0; this.log = []; this.folk = []; this.game = 0; this.seats = []; this.dealer = Math.floor(Math.random() * CHAIRS); this.setup(o); this.start();
  }
  setup(o) { this.o = { teams: o.teams !== false, target: whole(o.target, 50, 2000, 500), nil: o.nil !== false, blind: !!o.blind && o.nil !== false, bags: o.bags !== false, bagAt: whole(o.bagAt, 1, 99, BAG_LIMIT), bagCost: whole(o.bagCost, 1, 1000, BAG_COST), bet: whole(o.bet, 0, 1e8, 0), skill: levelOf(o.skill ?? 1) }; this.bench = new Set((o.out || []).map((p) => this.key(this.host.slots.get(p))).filter(Boolean)); this.sit(o.seats); }
  key(s) { return s ? (s.bot ? 'b' + s.pid : s.uid || 'p' + s.pid) : ''; }
  // Fills the four chairs: whoever the host put there, then people waiting, then computer players
  sit(order) {
    const slots = [...this.host.slots.values()], used = new Set(), want = Array.isArray(order) ? order.map((p) => this.host.slots.get(p)) : this.seats.map((s) => (s.gone ? null : this.host.slots.get(s.pid))), chairs = Array(CHAIRS).fill(null); want.slice(0, CHAIRS).forEach((s, i) => { if (s && !used.has(s.pid)) { chairs[i] = s; used.add(s.pid); } });
    const free = slots.filter((s) => !used.has(s.pid) && !this.bench.has(this.key(s))), people = free.filter((s) => !s.bot), bots = free.filter((s) => s.bot); const put = (l, ok) => { for (let i = 0; i < CHAIRS && l.length; i++) if (ok(chairs[i])) { const s = l.shift(); chairs[i] = s; used.add(s.pid); } }; put(people, (c) => !c); put(people, (c) => c?.bot); put(bots, (c) => !c);
    const old = this.seats; this.seats = chairs.map((s, i) => { if (!s) { const g = old[i]; return g?.gone ? { ...g } : null; } let f = this.folk.findIndex((q) => q.key === this.key(s)); if (f < 0) f = this.folk.push({ key: this.key(s), net: 0, won: 0, n: 0 }) - 1; Object.assign(this.folk[f], { name: s.name, char: s.char }); return { pid: s.pid, uid: s.uid || '', name: s.name, char: s.char, bot: !!s.bot, gone: false, away: 0, f }; }).filter(Boolean);
  }
  at(pid) { return this.seats.findIndex((s) => s.pid === pid && !s.gone); }
  mate(i) { return this.o.teams ? (i + 2) % CHAIRS : -1; }
  side(i) { return this.o.teams ? i % 2 : i; }
  members(k) { return this.o.teams ? [k, k + 2] : [k]; }

  // ------------------------------------------------------------ games and hands
  start() { this.game++; this.hand = 0; this.sides = Array.from({ length: this.o.teams ? 2 : CHAIRS }, () => ({ score: 0, bags: 0, call: null })); this.rec = null; this.deal(); }
  deal() {
    this.hand++; this.dealer = (this.dealer + 1) % CHAIRS; const deck = shuffle([...Array(52).keys()]), best = Math.max(...this.sides.map((s) => s.score));
    this.seats.forEach((s, i) => { Object.assign(s, { hand: deck.splice(-13).sort(byHand), say: null, nil: 0, won: 0, ask: this.o.blind && !s.bot && best - this.sides[this.side(i)].score >= BEHIND }); }); for (const s of this.sides) s.call = null;
    Object.assign(this, { phase: 'call', turn: (this.dealer + 1) % CHAIRS, trick: [], last: null, taker: -1, broken: false, seen: new Set(), none: [0, 0, 0, 0], rec: null }); this.pause(110); this.push();
  }
  pause(n) { this.wait = n + Math.floor(Math.random() * 40); }
  caller(i) { return !this.o.teams || (i - this.dealer + CHAIRS) % CHAIRS === 0 || (i - this.dealer + CHAIRS) % CHAIRS === 3; } // the second one of each team to speak
  look(i, blind) { const s = this.seats[i]; if (this.phase !== 'call' || !s.ask) return 'You already looked'; s.ask = false; if (blind) s.nil = BLIND; this.pause(50); this.push(); return null; }
  // A partner says what they have
  tell(i, n, m, nil) {
    const s = this.seats[i], no = this.may(i); if (no) return no; if (this.caller(i)) return 'You make the final count'; if (s.nil !== BLIND) { if (nil) { if (!this.o.nil) return 'Nil is off'; s.nil = NIL; } else if (!Number.isInteger(n) || n < 0 || n > 13 || ![0, 1, 2].includes(m)) return 'Pick a number'; } s.say = s.nil ? [0, 0] : [n, m]; this.around(); return null;
  }
  // The final count: for the team, or for yourself when everybody plays alone
  count(i, n, nil) {
    const s = this.seats[i], p = this.mate(i), no = this.may(i); if (no) return no; if (!this.caller(i)) return 'Your partner makes the final count'; const mine = s.nil || (nil ? NIL : 0); if (nil && !this.o.nil) return 'Nil is off'; const none = mine && (p < 0 || this.seats[p].nil);
    if (!none && (!Number.isInteger(n) || n < 1 || n > 13)) return 'Pick a number'; s.nil = mine; s.say = [none ? 0 : n, 0]; this.sides[this.side(i)].call = none ? 0 : n; this.around(); return null;
  }
  may(i) { return this.phase !== 'call' ? 'The calls are in' : this.turn !== i ? `Wait for ${this.seats[this.turn].name}` : this.seats[i].ask ? 'Look at your cards first' : null; }
  around() { if (this.turn === this.dealer) { this.phase = 'play'; this.turn = (this.dealer + 1) % CHAIRS; this.pause(130); } else { this.turn = (this.turn + 1) % CHAIRS; this.pause(75); } this.push(); }
  play(i, c) {
    const s = this.seats[i]; if (this.phase !== 'play') return 'Hang on'; if (this.turn !== i) return `It's ${this.seats[this.turn].name}'s turn`; const no = whyNot(c, s.hand, this.trick, this.broken); if (no) return no; const led = this.trick.length ? suit(this.trick[0][1]) : -1; if (led >= 0 && suit(c) !== led) this.none[i] |= 1 << led; // everybody at the table saw that
    s.hand = s.hand.filter((q) => q !== c); this.trick.push([i, c]); this.seen.add(c); if (isSpade(c)) this.broken = true; if (this.trick.length < CHAIRS) { this.turn = (this.turn + 1) % CHAIRS; this.pause(32); } else { this.phase = 'took'; this.taker = winning(this.trick)[0]; this.wait = 84; } this.push(); return null;
  }
  gather() { const w = this.taker; this.seats[w].won++; this.last = this.trick; this.lastBy = w; this.trick = []; this.taker = -1; this.turn = w; if (this.seats[w].hand.length) { this.phase = 'play'; this.pause(38); this.push(); } else this.tally(); }
  tally() {
    const r = this.sides.map((q, k) => { const who = this.members(k).map((i) => ({ won: this.seats[i].won, nil: this.seats[i].nil })), t = scoreSide({ call: q.call, who, bags: q.bags }, this.o); q.score += t.pts; q.bags = t.bags; return { call: q.call, won: who.reduce((a, s) => a + s.won, 0), lines: t.lines, pts: t.pts, score: q.score, bags: q.bags }; });
    const top = Math.max(...r.map((q) => q.score)), first = r.filter((q) => q.score === top), win = top >= this.o.target && first.length === 1 ? r.findIndex((q) => q.score === top) : -1; this.rec = { g: this.game, n: this.hand, r, win }; this.log.push(this.rec); this.phase = win < 0 ? 'hand' : 'over'; if (win >= 0) this.pay(win); this.push();
  }
  // Every loser pays the bet. With partners that is one winner each.
  pay(win) { const up = this.members(win), d = this.seats.map((_, i) => (up.includes(i) ? (this.o.bet * (CHAIRS - up.length)) / up.length : -this.o.bet)); this.seats.forEach((s, i) => { const f = this.folk[s.f]; f.net += d[i]; f.n++; if (up.includes(i)) f.won++; }); this.log.push({ end: this.game, win: up.map((i) => this.seats[i].f), d: this.seats.map((s, i) => [s.f, d[i]]), at: this.sides.map((s) => s.score), who: this.sides.map((_, k) => this.members(k).map((i) => this.seats[i].f)) }); }
  next() { if (this.phase !== 'hand') return 'This hand isn\'t finished'; this.deal(); return null; }
  again(o) { if (this.phase !== 'over') return 'This game isn\'t finished'; if (o) this.setup(o); else this.sit(); this.start(); return null; }
  // The end of the night. A game nobody finished doesn't count.
  finish() {
    const l = this.folk.map((f, i) => ({ i, name: f.name, char: f.char, net: f.net, won: f.won, n: f.n })).filter((f) => f.n), H = this.host, games = this.log.filter((q) => q.end).length; if (!games) { H.openLobby(); return; } this.sendLog(); const net = this.folk.map((f) => f.net);
    H.all({ k: 'Send', run: this.run, games, money: net.some((v) => v), pay: squareUp(net), res: l, names: this.folk.map((f) => f.name) }); H.phase = 'cresults'; H.cm = null;
  }

  // ------------------------------------------------------------ people and messages
  client(slot, m) { if (m.k !== 'Sa' || m.run !== this.run) return; const i = this.at(slot.pid); if (i < 0) return; const no = m.a === 'look' ? this.look(i, false) : m.a === 'blind' ? this.look(i, true) : m.a === 'tell' ? this.tell(i, m.n, m.m, !!m.nil) : m.a === 'count' ? this.count(i, m.n, !!m.nil) : m.a === 'play' ? this.play(i, m.c) : null; if (no) slot.link.send({ k: 'Sx', run: this.run, why: no }); }
  enter(slot) { const i = this.seats.findIndex((s) => s.gone && s.uid && s.uid === slot.uid); if (i >= 0) { const s = this.seats[i]; Object.assign(s, { gone: false, pid: slot.pid, name: slot.name, char: slot.char }); Object.assign(this.folk[s.f], { name: slot.name, char: slot.char }); this.sendLog(slot); this.push(); } else { this.sendLog(slot); slot.link.send(this.view(this.at(slot.pid))); } }
  sitIn(slot) { this.bench.delete(this.key(slot)); return takeChair(this, slot); }
  drop(pid) { const i = this.at(pid); if (i < 0) return; const s = this.seats[i]; s.gone = true; s.pid = -1 - i; s.away = this.clock; this.push(); }
  view(i) {
    const me = this.seats[i], done = this.phase === 'hand' || this.phase === 'over';
    return { k: 'Ss', run: this.run, v: this.v, g: this.game, n: this.hand, i, ph: this.phase, d: this.dealer, turn: this.phase === 'call' || this.phase === 'play' ? this.turn : -1, o: this.o, s: this.seats.map((s) => ({ p: s.pid, n: s.name, c: s.char, b: s.bot, g: s.gone, f: s.f, say: s.say, nil: s.say || this.phase !== 'call' ? s.nil : 0, w: s.won, k: s.hand.length })), t: this.sides.map((s) => ({ s: s.score, b: s.bags, call: s.call })), h: me && !me.ask ? me.hand : [], ask: !!me?.ask, bl: me?.nil === BLIND, trick: this.trick, tk: this.taker, br: this.broken, last: this.last, lb: this.lastBy, folk: this.folk.map((f) => [f.name, f.char, f.net, f.won]), ...(done ? { rec: this.rec } : {}) };
  }
  sendLog(slot) { const send = (from, to) => { for (let a = from; a < this.log.length; a += 12) for (const l of to) l.send({ k: 'Sl', run: this.run, a, l: this.log.slice(a, a + 12) }); }; if (slot) { send(0, [slot.link]); return; } send(this.sent, [...this.host.slots.values()].map((s) => s.link).filter(Boolean)); this.sent = this.log.length; }
  push() { this.v++; this.sendLog(); for (const slot of this.host.slots.values()) if (slot.link) slot.link.send(this.view(this.at(slot.pid))); }

  // 60 times a second. A computer plays for anybody whose phone dropped out, after giving them 6 seconds to come back.
  tick() {
    this.clock++; if (this.wait > 0) this.wait--; if (this.phase === 'took') { if (!this.wait) this.gather(); return; } if (this.phase !== 'call' && this.phase !== 'play') return;
    const i = this.turn, s = this.seats[i], T = s.bot && !s.gone && this.level(i) === 2 ? this.ponder(i) : null; if (T) T.step(6, 4); if (this.wait || (T && !T.ready) || (!s.bot && !s.gone && !(this.phase === 'call' && s.nil === BLIND && this.set(i))) || (s.gone && this.clock - s.away < 360)) return; this.phase === 'call' ? this.speak(i) : this.play(i, T ? T.best : this.level(i) ? choose(this.mind(i)) : chooseEasy(this.mind(i)));
  }
  skill(v) { this.o = { ...this.o, skill: levelOf(v) }; this.push(); } // the host can change how good the computers are at any time
  // How well a computer plays. On a team with a person it never plays worse than Normal, so Easy really is easier for people. It also plays Normal for somebody whose phone dropped out.
  level(i) { const s = this.seats[i], p = this.mate(i); return !s.bot ? 1 : p >= 0 && !this.seats[p].bot ? Math.max(1, this.o.skill) : this.o.skill; }
  ponder(i) {
    const s = this.seats[i], key = [this.game, this.hand, this.phase, i, s.hand.length].join(), was = MINDS.get(this); if (was?.key === key) return was.T; const p = this.mate(i), trick = this.phase === 'play' ? this.trick : [], own = this.seats.map((q, k) => { if (!q.say || q.nil) return -1; const m = this.mate(k), t = m >= 0 && this.caller(k) && this.seats[m].say && !this.seats[m].nil ? this.seats[m].say : [0, 0]; return Math.max(0, q.say[0] + q.say[1] * 0.5 - t[0] - t[1] * 0.5); });
    const w = { hand: [...s.hand], me: i, mate: p, seen: new Set(this.seen), trick, left: this.seats.map((q) => q.hand.length), none: [...this.none], own, nil: this.seats.map((q) => (q.say ? q.nil : 0)), won: this.seats.map((q) => q.won), broken: this.broken, lead: (this.dealer + 1) % CHAIRS, calls: this.sides.map((q) => q.call || 0), o: { bags: this.o.bags, bagAt: this.o.bagAt, bagCost: this.o.bagCost } };
    const T = new Thinker(w, this.phase === 'play' ? 'play' : { nil: this.o.nil && !(p >= 0 && this.seats[p].nil) && !(p >= 0 && this.caller(i) && !this.seats[p].say[0]) }); MINDS.set(this, { key, T }); return T;
  }
  set(i) { const p = this.mate(i); return !this.caller(i) || p < 0 || !!this.seats[p].nil; } // blind nil and nothing left to decide: it's said for them
  speak(i) {
    const s = this.seats[i], p = this.mate(i); if (s.ask) this.look(i, false); if (s.nil === BLIND && this.set(i)) { this.caller(i) ? this.count(i, 0, false) : this.tell(i, 0, 0, false); return; }
    if (s.bot && !s.nil && this.level(i) !== 1) { const T = this.level(i) ? this.ponder(i) : null; while (T && !T.ready) T.step(); const told = p >= 0 && this.caller(i) && !this.seats[p].nil ? this.seats[p].say : null; if (!this.caller(i)) this.tell(i, ...(T ? [Math.min(10, Math.floor(T.own + 0.1)), T.own - Math.floor(T.own + 0.1) > 0.38 ? 1 : 0] : tellEasy(s.hand)), !!T?.goNil); else this.count(i, T ? (T.goNil ? count(null, told) : T.count) : countEasy(s.hand, told), !!T?.goNil); return; }
    const low = this.o.nil && !s.nil && estimate(s.hand) < 1.9 && nilRisk(s.hand) < (p < 0 ? 0.1 : 0.4) && !(p >= 0 && this.seats[p].nil);
    if (!this.caller(i)) { this.tell(i, ...tell(s.hand), low); return; } const told = p >= 0 && !this.seats[p].nil ? this.seats[p].say : null, nil = s.nil || (low && (p < 0 || told[0] > 0)); this.count(i, count(nil ? null : s.hand, told), !!nil && !s.nil);
  }
  mind(i) { const won = this.seats.map((s) => s.won), nil = this.seats.map((s) => s.nil), need = this.sides.map((q, k) => Math.max(0, (q.call || 0) - this.members(k).reduce((a, m) => a + (nil[m] ? 0 : won[m]), 0))), k = this.side(i); return { hand: this.seats[i].hand, trick: this.trick, me: i, mate: this.mate(i), broken: this.broken, seen: this.seen, nil, won, need: need[k], theirs: Math.max(...need.filter((_, q) => q !== k)), bags: this.o.bags }; }
}
