// A night of backgammon, run on the host phone: the dice, whose turn it is, the score and who owes who.
// One against one, where the winner stays and the next person waiting sits down, or two teams who take turns rolling.
import { squareUp } from './poker.js';
import { takeChair } from './seats.js';
import { fresh, legal, shift, land, without, winKind, MEN } from './gammon.js';
import { pick, wantDouble, wantTake } from './gbrain.js';

const whole = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d), die = () => 1 + Math.floor(Math.random() * 6), TOP = 64;

export class GammonMatch {
  // o: { teams, target, gam: gammons count double, cube, bet: cents (0 for no money), each: pay for every point instead of once a match, level: 0 easy, 1 good, 2 tough, sides: [[pid, …], [pid, …]], out: [pid, …] who waits, in that order }
  constructor(host, o = {}) { this.host = host; this.run = ++host.run; this.v = 0; this.clock = 0; this.sent = 0; this.log = []; this.folk = []; this.match = 0; this.game = 0; this.seats = []; this.setup(o); this.open(); }
  setup(o) {
    this.o = { teams: !!o.teams, target: whole(o.target, 1, 99, 5), gam: o.gam !== false, cube: !!o.cube, bet: whole(o.bet, 0, 1e8, 0), each: !!o.each, level: whole(o.level, 0, 2, 1) }; const key = (p) => this.key(this.host.slots.get(p)); this.keys = [0, 1].map((k) => (o.sides?.[k] || []).map(key).filter(Boolean)); if (!this.o.teams) this.keys = this.keys.map((l) => l.slice(0, 1)); this.line = (o.out || []).map(key).filter((q) => q && !this.keys.flat().includes(q)); this.rest = new Set(this.o.teams ? this.line : []); this.sit();
  }
  key(s) { return s ? (s.bot ? 'b' + s.pid : s.uid || 'p' + s.pid) : ''; }
  // Who plays: the people picked, then whoever is waiting. People go before computer players, and an empty side always gets somebody.
  sit() {
    const find = () => new Map([...this.host.slots.values()].map((s) => [this.key(s), s])); let here = find(); this.keys = this.keys.map((l) => l.filter((q) => here.has(q))); const on = () => new Set(this.keys.flat()), late = [...here.keys()].filter((q) => !on().has(q) && !this.line.includes(q)); this.line = [...this.line.filter((q) => here.has(q) && !on().has(q)), ...late]; const person = (q) => !here.get(q).bot, take = (ok) => { const i = this.line.findIndex(ok); return i < 0 ? null : this.line.splice(i, 1)[0]; };
    for (const k of [0, 1]) if (!this.keys[k].length) { let q = take(person) || take(() => true); if (!q) { this.host.addBot(); here = find(); q = [...here.keys()].find((x) => !on().has(x)); } if (q) this.keys[k].push(q); }
    if (this.o.teams) for (let q; (q = take((x) => person(x) && !this.rest.has(x)));) this.keys[this.keys[1].length < this.keys[0].length ? 1 : 0].push(q);
    this.seats = this.keys.flatMap((l, k) => l.map((q) => { const s = here.get(q); return { pid: s.pid, uid: s.uid || '', name: s.name, char: s.char, bot: !!s.bot, gone: false, away: 0, k, f: this.known(s), hits: 0, twins: 0 }; })); for (const q of this.line) this.known(here.get(q));
  }
  known(s) { const key = this.key(s); let f = this.folk.findIndex((q) => q.key === key); if (f < 0) f = this.folk.push({ key, net: 0, won: 0, n: 0 }) - 1; Object.assign(this.folk[f], { name: s.name, char: s.char }); return f; }
  at(pid) { return this.seats.findIndex((s) => s.pid === pid && !s.gone); }
  members(k) { return this.seats.map((_, i) => i).filter((i) => this.seats[i].k === k); }
  up(k) { const l = this.members(k); return l[this.ptr[k] % l.length]; } // whose turn it is on that side

  // ------------------------------------------------------------ matches, games and turns
  open() { this.match++; this.game = 0; this.score = [0, 0]; this.craw = false; this.crawed = false; this.ptr = [0, 0]; for (const s of this.seats) s.hits = s.twins = 0; this.start(); }
  start() {
    this.game++; this.board = fresh(); this.cube = 1; this.own = -1; this.rec = null; this.last = null; this.craw = this.o.cube && !this.crawed && this.o.target > 1 && this.score.some((s) => s === this.o.target - 1); if (this.craw) this.crawed = true;
    let a, b; do { a = die(); b = die(); } while (a === b); this.first = [a, b]; this.side = a > b ? 0 : 1; this.w = this.up(this.side); this.dice = []; this.begin(); this.phase = 'first'; this.pause(200); this.push();
  }
  begin() { this.base = this.board.map((s) => s.slice()); this.moves = []; this.left = []; this.q = 0; this.plan = null; }
  pause(n) { this.wait = n + Math.floor(Math.random() * 16); }
  get me() { return this.board[this.side]; }
  get op() { return this.board[1 - this.side]; }
  canDouble() { return this.o.cube && !this.craw && this.cube < TOP && (this.own < 0 || this.own === this.side) && this.score[this.side] + this.cube < this.o.target; }
  throw(a, b) { this.dice = [a, b]; this.left = a === b ? [a, a, a, a] : [a, b]; if (a === b) this.seats[this.w].twins++; this.phase = 'move'; this.pause(76); if (!legal(this.me, this.op, this.left).length) { this.phase = 'stuck'; this.wait = 190; } this.push(); }
  roll(i) { const no = this.may(i, 'roll'); if (no) return no; this.throw(die(), die()); return null; }
  double(i) { const no = this.may(i, 'roll'); if (no) return no; if (!this.canDouble()) return this.craw ? 'No doubling this game' : 'You can\'t double now'; this.phase = 'offer'; this.w = this.up(1 - this.side); this.pause(100); this.push(); return null; }
  answer(i, yes) { const no = this.may(i, 'offer'); if (no) return no; if (!yes) { this.finish(this.side, 1, 'drop'); return null; } this.cube *= 2; this.own = 1 - this.side; this.w = this.up(this.side); this.phase = 'roll'; this.pause(60); this.push(); return null; }
  // One checker moved by one or more dice
  move(i, f, path) {
    const no = this.may(i, 'move'); if (no) return no; if (!Array.isArray(path) || !path.length || path.length > 4) return 'Try that again';
    const keep = [this.board, this.left, this.moves.length], me = this.me.slice(), op = this.op.slice(); this.board = this.side ? [op, me] : [me, op]; let p = f; for (const d of path) { if (!legal(me, op, this.left).some((m) => m.f === p && m.d === d)) { [this.board, this.left] = keep; this.moves.length = keep[2]; return 'That one can\'t go there'; } const t = land(me, op, p, d), hit = shift(me, op, p, d); this.left = without(this.left, d); this.moves.push([p, d, hit ? 1 : 0]); p = t; }
    if (me[0] === MEN) { this.finish(this.side, this.o.gam ? winKind(op) : 1, 'off'); return null; } this.pause(34); this.push(); return null;
  }
  undo(i) { const no = this.may(i, 'move'); if (no) return no; if (!this.moves.length) return null; this.replay(this.moves.slice(0, -1)); this.push(); return null; }
  replay(l) { this.board = this.base.map((s) => s.slice()); this.left = this.dice[0] === this.dice[1] ? Array(4).fill(this.dice[0]) : [...this.dice]; this.moves = l; for (const [f, d] of l) { shift(this.me, this.op, f, d); this.left = without(this.left, d); } }
  done(i) { const no = this.may(i, 'move'); if (no) return no; if (legal(this.me, this.op, this.left).length) return 'You still have a move'; this.pass(); return null; }
  pass() { this.last = { k: this.side, d: this.dice, m: this.moves }; this.seats[this.w].hits += this.moves.filter((m) => m[2]).length; this.ptr[this.side]++; this.side = 1 - this.side; this.w = this.up(this.side); this.dice = []; this.begin(); this.phase = 'roll'; this.pause(46); this.push(); }
  quit(i) { const s = this.seats[i]; if (!['roll', 'move'].includes(this.phase)) return 'Not right now'; if (i !== this.w) return 'Wait for your turn'; const l = this.phase === 'move' ? this.base[s.k] : this.board[s.k]; this.finish(1 - s.k, this.o.gam && !l[0] ? 2 : 1, 'quit'); return null; }
  may(i, ph) { return this.w !== i && ['roll', 'move', 'offer'].includes(this.phase) ? `It's ${this.seats[this.w].name}'s turn` : this.phase !== ph ? 'Not right now' : null; }

  // ------------------------------------------------------------ the end of a game
  finish(win, kind, how) {
    if (how === 'off') this.seats[this.w].hits += this.moves.filter((m) => m[2]).length; const pts = kind * this.cube; this.score[win] += pts; const over = this.score[win] >= this.o.target, d = this.o.bet && (this.o.each || over) ? this.pay(win, this.o.each ? pts : 1) : []; if (over) for (const s of this.seats) { const f = this.folk[s.f]; f.n++; if (s.k === win) f.won++; }
    this.rec = { m: this.match, g: this.game, win, kind, cube: this.cube, pts, how, score: [...this.score], over, d, who: [0, 1].map((k) => this.members(k).map((i) => this.seats[i].f)), fun: this.seats.map((s) => [s.hits, s.twins]) }; this.log.push(this.rec); this.phase = over ? 'over' : 'game'; this.dice = how === 'off' ? this.dice : []; this.push();
  }
  // Both sides put up the same: the bet for each person on the bigger side. One against one it's simply the bet.
  pay(win, units) { const W = this.members(win), L = this.members(1 - win), sum = this.o.bet * units * Math.max(W.length, L.length), split = (n) => Array.from({ length: n }, (_, i) => Math.floor(sum / n) + (i < sum % n ? 1 : 0)), a = split(W.length), b = split(L.length), out = []; W.forEach((i, q) => out.push([this.seats[i].f, a[q]])); L.forEach((i, q) => out.push([this.seats[i].f, -b[q]])); for (const [f, v] of out) this.folk[f].net += v; return out; }
  next() { if (this.phase !== 'game') return 'This game isn\'t finished'; this.start(); return null; }
  // The next match. One against one, whoever lost gives up the chair if a person is waiting.
  again(o) {
    if (this.phase !== 'over') return 'This match isn\'t finished'; if (o) { this.setup(o); this.open(); return null; } const lost = 1 - this.rec.win, person = (q) => [...this.host.slots.values()].some((s) => !s.bot && this.key(s) === q); if (!this.o.teams && this.waiting().length) { const q = this.line.find(person) || this.waiting()[0]; this.line = this.line.filter((x) => x !== q); this.line.push(...this.keys[lost]); this.keys[lost] = [q]; } this.sit(); this.open(); return null;
  }
  waiting() { const on = new Set(this.keys.flat()), rest = [...this.host.slots.values()].filter((s) => !s.bot && !on.has(this.key(s))).map((s) => this.key(s)); return [...this.line.filter((q) => rest.includes(q)), ...rest.filter((q) => !this.line.includes(q))]; }
  // The end of the night. A match nobody finished doesn't count, but points already paid for do.
  end() {
    const games = this.log.length, H = this.host; if (!this.log.some((q) => q.over || q.d.length)) { H.openLobby(); return; } this.sendLog(); const net = this.folk.map((f) => f.net), seen = new Set(this.log.flatMap((q) => q.who.flat()));
    H.all({ k: 'Gend', run: this.run, games, matches: this.log.filter((q) => q.over).length, money: net.some((v) => v), pay: squareUp(net), res: this.folk.map((f, i) => ({ i, name: f.name, char: f.char, net: f.net, won: f.won, n: f.n })).filter((f) => seen.has(f.i)), names: this.folk.map((f) => f.name) }); H.phase = 'cresults'; H.cm = null;
  }

  // ------------------------------------------------------------ people and messages
  client(slot, m) {
    if (m.k !== 'Ga' || m.run !== this.run) return; const i = this.at(slot.pid); if (i < 0) return; const step = m.a === 'move' || m.a === 'undo'; if (step && i === this.w && this.phase === 'move' && Number.isInteger(m.q)) this.q = m.q;
    const no = m.a === 'roll' ? this.roll(i) : m.a === 'double' ? this.double(i) : m.a === 'take' ? this.answer(i, true) : m.a === 'drop' ? this.answer(i, false) : m.a === 'move' ? this.move(i, m.f, m.p) : m.a === 'undo' ? this.undo(i) : m.a === 'done' ? this.done(i) : m.a === 'quit' ? this.quit(i) : null; if (no) { slot.link.send({ k: 'Gx', run: this.run, why: no }); if (step) this.push(); }
  }
  enter(slot) { const i = this.seats.findIndex((s) => s.gone && s.uid && s.uid === slot.uid); if (i >= 0) { const s = this.seats[i]; Object.assign(s, { gone: false, pid: slot.pid, name: slot.name, char: slot.char }); } this.known(slot); this.sendLog(slot); if (i >= 0) this.push(); else slot.link.send(this.view(this.at(slot.pid))); }
  sitIn(slot) { return takeChair(this, slot); }
  rekey(was, now) { this.rest?.delete(now); this.keys = this.keys.map((l) => l.map((q) => (q === was ? now : q))); this.line = this.line.filter((q) => q !== now && q !== was); }
  drop(pid) { const i = this.at(pid); if (i < 0) return; const s = this.seats[i]; s.gone = true; s.pid = -1 - i; s.away = this.clock; this.push(); }
  view(i) {
    const wait = this.o.teams ? [] : this.waiting(), done = this.phase === 'game' || this.phase === 'over';
    return { k: 'Gs', run: this.run, v: this.v, m: this.match, g: this.game, i, ph: this.phase, t: this.side, w: ['roll', 'move', 'offer', 'stuck'].includes(this.phase) ? this.w : -1, d: this.dice, b: this.base, mv: this.moves, q: this.q, o: this.o, s: this.seats.map((s) => ({ p: s.pid, n: s.name, c: s.char, b: s.bot, g: s.gone, f: s.f, k: s.k })), sc: this.score, cu: this.cube, own: this.own, can: this.phase === 'roll' && this.canDouble(), cr: this.craw, last: this.last, line: wait.map((q) => this.folk.findIndex((f) => f.key === q)).filter((f) => f >= 0), folk: this.folk.map((f) => [f.name, f.char, f.net, f.won]), ...(this.phase === 'first' ? { fi: this.first } : {}), ...(done ? { rec: this.rec } : {}) };
  }
  sendLog(slot) { const send = (from, to) => { for (let a = from; a < this.log.length; a += 12) for (const l of to) l.send({ k: 'Gl', run: this.run, a, l: this.log.slice(a, a + 12) }); }; if (slot) { send(0, [slot.link]); return; } send(this.sent, [...this.host.slots.values()].map((s) => s.link).filter(Boolean)); this.sent = this.log.length; }
  push() { this.v++; this.sendLog(); for (const slot of this.host.slots.values()) if (slot.link) slot.link.send(this.view(this.at(slot.pid))); }

  // 60 times a second. A computer plays for anybody whose phone dropped out, after giving them 6 seconds to come back.
  tick() {
    this.clock++; if (this.wait > 0) { this.wait--; if (this.wait) return; } if (this.phase === 'first') { this.throw(...(this.side ? [this.first[1], this.first[0]] : this.first)); return; } if (this.phase === 'stuck') { this.pass(); return; } if (!['roll', 'move', 'offer'].includes(this.phase)) return;
    const i = this.w, s = this.seats[i]; if ((!s.bot && !s.gone) || (s.gone && this.clock - s.away < 360)) return; const lv = s.bot ? this.o.level : 1, g = this.o.gam;
    if (this.phase === 'offer') { this.answer(i, wantTake(this.board[s.k], this.board[1 - s.k], g)); return; } if (this.phase === 'roll') { if (s.bot && this.canDouble() && wantDouble(this.me, this.op, g)) this.double(i); else this.roll(i); return; }
    if (!legal(this.me, this.op, this.left).length) { this.done(i); return; } if (!this.plan) this.plan = pick(this.me, this.op, this.left, lv, g); const st = this.plan.shift(); if (!st || this.move(i, st[0], [st[1]])) { this.plan = null; const m = legal(this.me, this.op, this.left)[0]; this.move(i, m.f, [m.d]); }
  }
}
