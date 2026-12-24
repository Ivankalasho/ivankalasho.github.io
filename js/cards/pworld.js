// A night of Pusoy, run on the host phone. It deals, checks every hand, moves the money and writes the ledger.
// All money is whole cents. At any moment what everybody has plus what's in the pot equals what everybody brought.
import { shuffle, isRed, rank } from './rules.js';
import { SIZE, wrongOrder, settle, squareUp, arrange, isStraightFlush } from './poker.js';

export const SEATS = 4, MODES = ['none', 'sweep', 'color'];
const whole = (n, d, max = 1e8) => (Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : d), NEED = 2;

export class PusoyMatch {
  // o: { vals: [top, middle, bottom], mode, seed (each puts in to start a pot), ante (each adds every hand), col: { r, red }, start, seats: [{ pid, start }], out: [pid] (watching) }
  constructor(host, o = {}) {
    this.host = host; this.run = ++host.run; this.clock = 0; this.v = 0; this.n = 0; const v = Array.isArray(o.vals) ? o.vals : [], start = whole(o.start, 50000);
    this.o = { vals: [0, 1, 2].map((k) => whole(v[k], 2500)), mode: MODES.includes(o.mode) ? o.mode : 'none', seed: whole(o.seed, 1000), ante: whole(o.ante, 1000), start }; this.col = { r: Math.max(1, Math.min(13, o.col?.r | 0 || 1)), red: o.col?.red !== false };
    this.seats = []; this.log = []; this.sent = 0; this.pot = 0; this.fresh = true; this.phase = 'show'; this.pick = -1; this.rec = null; this.bench = new Set();
    for (const pid of o.out || []) { const s = host.slots.get(pid); if (s) this.bench.add(s.uid || s.pid); }
    const own = new Map((o.seats || []).map((q) => [q.pid, whole(q.start, start)])), order = [...host.slots.values()].filter((s) => !this.bench.has(s.uid || s.pid)).sort((a, b) => own.has(b.pid) - own.has(a.pid)); for (const s of order.slice(0, SEATS)) this.sit(s, own.get(s.pid) ?? start); this.deal();
  }
  sit(s, start) { this.seats.push({ pid: s.pid, uid: s.uid || '', name: s.name, char: s.char, bot: !!s.bot, gone: false, away: 0, start, buy: 0, bal: start, put: 0, hand: [], lines: null, ok: false, in: false, think: 0 }); this.log.push({ sit: [this.seats.length - 1, start] }); }
  at(pid) { return this.seats.findIndex((s) => s.pid === pid && !s.gone); }
  get playing() { return this.seats.map((s, i) => i).filter((i) => this.seats[i].in); }

  // ------------------------------------------------------------ a hand
  deal() {
    // Somebody new sits down if there's a chair, with the same money everybody else was given
    for (const s of this.host.slots.values()) if (this.at(s.pid) < 0 && !this.bench.has(s.uid || s.pid) && this.seats.filter((q) => !q.gone).length < SEATS) this.sit(s, this.o.start);
    if (this.seats.filter((s) => !s.gone).length < NEED) return 'You need at least two players.'; const deck = shuffle([...Array(52).keys()]), pot = this.o.mode !== 'none', rec = { n: ++this.n, put: [], lines: [], sw: -1, jk: null, half: [], net: [] };
    this.seats.forEach((s, i) => { Object.assign(s, { in: !s.gone, hand: s.gone ? [] : deck.splice(-13).sort((a, b) => a - b), lines: null, ok: false, think: 150 + Math.floor(Math.random() * 260) }); if (!s.in || !pot) return; const a = this.o.ante + (this.fresh ? this.o.seed : 0); if (a) { s.bal -= a; s.put += a; this.pot += a; rec.put.push([i, a]); } });
    if (pot) this.fresh = false; this.rec = rec; this.phase = 'set'; this.pick = -1; this.push(); return null;
  }
  set(i, l) {
    const s = this.seats[i]; if (this.phase !== 'set' || !s.in) return 'This hand is over'; if (!Array.isArray(l) || l.length !== 3 || !l.every((q, k) => Array.isArray(q) && q.length === SIZE[k])) return 'Put 3 on top, 5 in the middle and 5 on the bottom.';
    const all = l.flat(); if (new Set(all).size !== 13 || !all.every((c) => s.hand.includes(c))) return 'Those aren\'t your cards.'; const bad = wrongOrder(l); if (bad) return bad[1]; s.lines = l.map((q) => [...q]); s.ok = true; if (this.playing.every((q) => this.seats[q].ok)) this.show(); else this.push(); return null;
  }
  show() {
    const who = this.playing, r = settle(who.map((i) => this.seats[i].lines), this.o.vals), rec = this.rec, change = this.seats.map(() => 0); for (const [i, a] of rec.put) change[i] -= a;
    rec.lines = r.lines.map((q) => ({ w: q.w.map((k) => who[k]), pay: q.pay, d: this.seats.map((_, i) => (who.includes(i) ? q.d[who.indexOf(i)] : null)) })); rec.sw = r.sweep < 0 ? -1 : who[r.sweep]; who.forEach((i, k) => { this.seats[i].bal += r.net[k]; change[i] += r.net[k]; });
    let win = -1; if (this.o.mode === 'sweep') win = rec.sw; if (this.o.mode === 'color') { rec.col = { ...this.col }; win = who.find((i) => this.seats[i].hand.filter((c) => rank(c) === this.col.r && isRed(c) === this.col.red).length === 2) ?? -1; }
    if (win >= 0) { rec.jk = [win, this.pot]; this.seats[win].bal += this.pot; change[win] += this.pot; this.pot = 0; this.fresh = true; for (const s of this.seats) s.put = 0; if (this.o.mode === 'color') { this.pick = win; this.seats[win].think = 720; } }
    // Win a line with a straight flush and half the sweep pot is yours. A tie shares it.
    else if (this.o.mode === 'sweep' && this.pot > 0) {
      const half = Math.floor(this.pot / 2), was = this.pot; rec.lines.forEach((q, k) => { if (!q.w.every((i) => isStraightFlush(this.seats[i].lines[k]))) return; q.w.forEach((i, n) => { const a = Math.floor(half / q.w.length) + (n < half % q.w.length ? 1 : 0); if (!a) return; rec.half.push([i, a, k]); this.seats[i].bal += a; change[i] += a; this.pot -= a; }); });
      if (this.pot !== was) { let left = this.pot; for (const s of this.seats) { s.put = Math.floor((s.put * this.pot) / was); left -= s.put; } for (const s of this.seats) if (left > 0 && s.put + 1 <= this.pot) { s.put++; left--; } if (!this.pot) this.fresh = true; } // what's left still belongs to everybody in the same shares
    }
    rec.net = this.seats.map((s, i) => (s.in ? change[i] : null)); rec.bal = this.seats.map((s) => s.bal); rec.pot = this.pot; this.log.push(rec); this.phase = 'show'; this.push();
  }
  next() { if (this.phase !== 'show') return 'This hand isn\'t finished.'; if (this.pick >= 0) return `${this.seats[this.pick].name} has to pick the next color card first.`; return this.deal(); }
  color(r, red) { if (this.pick < 0) return 'It\'s already picked'; if (!Number.isInteger(r) || r < 1 || r > 13) return 'Pick a card'; this.log.push({ col: [this.pick, r, !!red] }); this.col = { r, red: !!red }; this.pick = -1; this.push(); return null; }
  // Somebody puts more money in, or takes some off the table (the host does this)
  buy(i, a) { const s = this.seats[i]; if (!s || !Number.isInteger(a) || !a || Math.abs(a) > 1e8) return 'Type an amount'; s.buy += a; s.bal += a; this.log.push({ buy: [i, a], bal: s.bal }); this.push(); return null; }

  // The end of the night: a hand nobody finished doesn't count, and whatever is in the pot goes back to the people who put it in.
  finish() {
    const back = this.seats.map((s, i) => [i, s.put]).filter(([, a]) => a > 0); for (const [i, a] of back) { this.seats[i].bal += a; this.seats[i].put = 0; this.pot -= a; } if (back.length) this.log.push({ back });
    const net = this.seats.map((s) => s.bal - s.start - s.buy), pay = squareUp(net), H = this.host; this.sendLog(); H.all({ k: 'Pend', run: this.run, hands: this.log.filter((q) => q.lines).length, pay, res: this.seats.map((s, i) => ({ i, pid: s.pid, name: s.name, char: s.char, bot: s.bot, start: s.start, buy: s.buy, bal: s.bal, net: net[i] })) }); H.phase = 'cresults'; H.cm = null;
  }

  // ------------------------------------------------------------ people and messages
  client(slot, m) { if (m.k !== 'Pa' || m.run !== this.run) return; const i = this.at(slot.pid); let no = null; if (m.a === 'col') { const p = this.seats[this.pick]; no = i >= 0 && i === this.pick ? this.color(m.r, m.red) : p?.gone && slot.link?.local ? this.color(m.r, m.red) : 'The winner picks the card'; } else if (i < 0) return; else if (m.a === 'done') no = this.set(i, m.l); else if (m.a === 'undo' && this.phase === 'set' && this.seats[i].ok) { this.seats[i].ok = false; this.push(); } if (no) slot.link.send({ k: 'Px', run: this.run, why: no }); }
  enter(slot) { const i = this.seats.findIndex((s) => s.gone && s.uid && s.uid === slot.uid), k = this.at(slot.pid); if (i >= 0) { Object.assign(this.seats[i], { gone: false, pid: slot.pid, name: slot.name, char: slot.char }); this.sendLog(slot); this.push(); } else { this.sendLog(slot); slot.link.send(this.view(k)); } }
  drop(pid) { const i = this.at(pid); if (i < 0) return; const s = this.seats[i]; s.gone = true; s.pid = -1 - i; s.away = this.clock; this.push(); }
  view(i) {
    const show = this.phase === 'show' && this.rec?.net.length, me = this.seats[i];
    return { k: 'Ps', run: this.run, v: this.v, n: this.n, i, ph: this.phase, vals: this.o.vals, mode: this.o.mode, seed: this.o.seed, ante: this.o.ante, pot: this.pot, col: this.col, pick: this.pick, s: this.seats.map((s) => ({ p: s.pid, n: s.name, c: s.char, b: s.bot, g: s.gone, in: s.in, ok: s.ok, m: s.bal, st: s.start, bu: s.buy })), h: me?.in ? me.hand : [], l: me?.ok ? me.lines : null, ...(show ? { H: this.seats.map((s) => (s.in ? s.lines : null)), rec: this.rec } : {}) };
  }
  // The ledger only ever grows, so each phone is sent just the new lines, and all of them when it joins.
  sendLog(slot) { const send = (from, to) => { for (let a = from; a < this.log.length; a += 12) for (const l of to) l.send({ k: 'Pl', run: this.run, a, l: this.log.slice(a, a + 12) }); }; if (slot) { send(0, [slot.link]); return; } const all = [...this.host.slots.values()].map((s) => s.link).filter(Boolean); send(this.sent, all); this.sent = this.log.length; }
  push() { this.v++; this.sendLog(); for (const slot of this.host.slots.values()) if (slot.link) slot.link.send(this.view(this.at(slot.pid))); }

  // 60 times a second: computer players take a moment, and somebody whose phone dropped out gets 20 seconds before their hand is set for them.
  tick() {
    this.clock++; if (this.phase === 'set') { for (let i = 0; i < this.seats.length; i++) { const s = this.seats[i]; if (!s.in || s.ok) continue; if (s.gone ? this.clock - s.away > 1200 : s.bot && --s.think <= 0) { this.set(i, arrange(s.hand)); return; } } }
    else if (this.pick >= 0 && this.seats[this.pick].bot && --this.seats[this.pick].think <= 0) this.color(1 + Math.floor(Math.random() * 13), Math.random() < 0.5);
  }
}
