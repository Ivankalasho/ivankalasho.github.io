// What Bones and Last Card have in common on the host phone: everybody in the room plays, people come and go, and the night's money and scores.
// The game itself (setup, deal, moves, view) is in BonesMatch and LastMatch. L is the letter their messages start with.
import { squareUp } from './poker.js';
import { takeChair } from './seats.js';

export const whole = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d);

export class PartyMatch {
  constructor(host, o = {}) { this.host = host; this.run = ++host.run; this.v = 0; this.clock = 0; this.sent = 0; this.wait = 0; this.log = []; this.folk = []; this.game = 0; this.seats = []; this.setup(o); this.start(); }
  key(s) { return s.bot ? 'b' + s.pid : s.uid || 'p' + s.pid; }
  // Everybody in the room gets a seat: the host's order first, then whoever came in since. Seats of people who left go, unless nobody else is there.
  sit(order) {
    const H = this.host, old = this.seats, want = (Array.isArray(order) ? order : old.filter((s) => !s.gone).map((s) => s.pid)).map((p) => H.slots.get(p)).filter(Boolean), l = [...new Set([...want, ...H.slots.values()])].slice(0, 6);
    this.seats = l.map((s) => { let f = this.folk.findIndex((q) => q.key === this.key(s)); if (f < 0) f = this.folk.push({ key: this.key(s), net: 0, won: 0, n: 0 }) - 1; Object.assign(this.folk[f], { name: s.name, char: s.char }); return { pid: s.pid, uid: s.uid || '', name: s.name, char: s.char, bot: !!s.bot, gone: false, away: 0, f, hand: [] }; });
    const g = old.find((s) => s.gone); if (this.seats.length < 2 && g) this.seats.push({ ...g, pid: -2, hand: [] }); this.pairs = !!this.o.teams && [4, 6].includes(this.seats.length);
  }
  at(pid) { return this.seats.findIndex((s) => s.pid === pid && !s.gone); }
  side(i) { return this.pairs ? i % 2 : i; }
  members(k) { return this.seats.map((_, i) => i).filter((i) => this.side(i) === k); }
  pause(n, r = 40) { this.wait = n + Math.floor(Math.random() * r); }
  auto(i) { const s = this.seats[i]; return s.bot || (s.gone && this.clock - s.away >= 360); } // the computer plays for them

  start() { this.game++; this.hand = 0; this.sides = Array.from({ length: this.pairs ? 2 : this.seats.length }, () => ({ score: 0, got: 0 })); this.rec = null; this.first(); this.deal(); }
  next() { if (this.phase !== 'hand') return 'This hand isn\'t finished'; this.deal(); return null; }
  again(o) { if (this.phase !== 'over') return 'This game isn\'t finished'; if (o) this.setup(o); else this.sit(); this.start(); return null; }
  // A hand is over. rec: { g, n, w: who, win: the side that won the whole game or -1, … }
  close(rec) { this.rec = rec; const { hands, ...keep } = rec; this.log.push(keep); this.phase = rec.win < 0 ? 'hand' : 'over'; this.wait = 0; if (rec.win >= 0) this.pay(rec.win); this.push(); }
  // Every loser pays the bet and the winner takes it. In teams the winners share it.
  pay(win) { const up = this.members(win), d = this.seats.map((_, i) => (up.includes(i) ? (this.o.bet * (this.seats.length - up.length)) / up.length : -this.o.bet)); this.seats.forEach((s, i) => { const f = this.folk[s.f]; f.net += d[i]; f.n++; if (up.includes(i)) f.won++; }); this.log.push({ end: this.game, win: up.map((i) => this.seats[i].f), d: this.seats.map((s, i) => [s.f, d[i]]) }); }
  // The end of the night. A game nobody finished doesn't count.
  finish() {
    const H = this.host, l = this.folk.map((f, i) => ({ i, name: f.name, char: f.char, net: f.net, won: f.won, n: f.n })).filter((f) => f.n), games = this.log.filter((q) => q.end).length; if (!games) { H.openLobby(); return; } this.sendLog(); const net = this.folk.map((f) => f.net);
    H.all({ k: this.L + 'end', run: this.run, games, money: net.some((v) => v), pay: squareUp(net), res: l, names: this.folk.map((f) => f.name) }); H.phase = 'cresults'; H.cm = null;
  }

  // ------------------------------------------------------------ people and messages
  client(slot, m) { if (m.k !== this.L + 'a' || m.run !== this.run) return; const i = this.at(slot.pid); if (i < 0) return; const no = this.act(i, m); if (no) slot.link.send({ k: this.L + 'x', run: this.run, why: no }); }
  enter(slot) { const i = this.seats.findIndex((s) => s.gone && s.uid && s.uid === slot.uid); if (i >= 0) { const s = this.seats[i]; Object.assign(s, { gone: false, pid: slot.pid, name: slot.name, char: slot.char }); Object.assign(this.folk[s.f], { name: slot.name, char: slot.char }); this.sendLog(slot); this.push(); } else { this.sendLog(slot); slot.link.send(this.view(this.at(slot.pid))); } }
  sitIn(slot) { return takeChair(this, slot); }
  drop(pid) { const i = this.at(pid); if (i < 0) return; const s = this.seats[i]; s.gone = true; s.pid = -1 - i; s.away = this.clock; this.push(); }
  // The part of what a phone is told that is the same in both games. Only your own hand is ever sent to you, until the hand is over.
  view(i) { return { k: this.L + 's', run: this.run, v: this.v, g: this.game, n: this.hand, i, ph: this.phase, turn: this.phase === 'hand' || this.phase === 'over' ? -1 : this.turn, o: { ...this.o, teams: this.pairs }, s: this.seats.map((s) => ({ p: s.pid, n: s.name, c: s.char, b: s.bot, g: s.gone, f: s.f, k: s.hand.length })), t: this.sides.map((s) => s.score), h: this.seats[i]?.hand || [], ev: this.ev, folk: this.folk.map((f) => [f.name, f.char, f.net, f.won]), ...(this.rec ? { rec: this.rec } : {}) }; }
  sendLog(slot) { const send = (from, to) => { for (let a = from; a < this.log.length; a += 12) for (const l of to) l.send({ k: this.L + 'l', run: this.run, a, l: this.log.slice(a, a + 12) }); }; if (slot) { send(0, [slot.link]); return; } send(this.sent, [...this.host.slots.values()].map((s) => s.link).filter(Boolean)); this.sent = this.log.length; }
  push() { this.v++; this.sendLog(); for (const slot of this.host.slots.values()) if (slot.link) slot.link.send(this.view(this.at(slot.pid))); }
}
