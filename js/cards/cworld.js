// One game of Con Con, run on the host phone. It holds every hand, checks every move, and tells each phone only what that player may see.
import { HAND, OPEN, WIN, OUT, isJ, newDeck, shuffle, meldPts, ways, wayKey, isKilled, hitWays, swapMeld, conCon, handCost, cardName } from './rules.js';
import { think } from './cbot.js';

export const PHRASES = ['Yalla!', 'Shaku maku?', 'Habibi!', 'Khosh!', 'Wallah?!', 'Hahaha!'];
const ids = (a, n = 15) => Array.isArray(a) && a.length <= n && a.every((c) => Number.isInteger(c)) && new Set(a).size === a.length;

export class CardMatch {
  constructor(host, o = {}) {
    this.host = host; this.o = { rounds: Math.max(1, Math.min(99, o.rounds | 0 || 8)) }; this.run = ++host.run; this.round = 0; this.fx = []; this.wait = 0; this.v = 0;
    this.seats = [...host.slots.values()].map((s) => this.seat(s)); this.deal();
  }
  seat(s) { return { pid: s.pid, uid: s.uid || '', name: s.name, char: s.char, bot: !!s.bot, gone: false, hand: [], down: 0, con: false, conHit: false, told: new Set(), said: 0, sc: [], sum: 0, wins: 0, base: 0 }; }
  get n() { return this.seats.length; }
  get last() { return this.round >= this.o.rounds; }
  at(pid) { return this.seats.findIndex((s) => s.pid === pid && !s.gone); }

  deal() {
    // People who joined during the last round sit down now, level with whoever has the most points
    this.seats = this.seats.filter((s) => !s.gone || (s.uid && this.host.slots.size + this.seats.filter((o) => o.gone && o.uid).length <= 6));
    for (const s of this.host.slots.values()) if (this.at(s.pid) < 0 && this.n < 6) { const q = this.seat(s); q.base = q.sum = Math.max(0, ...this.seats.map((o) => o.sum)); q.sc = Array(this.round).fill(null); this.seats.push(q); }
    this.round++; this.deck = newDeck(this.n); this.disc = []; this.melds = []; this.mid = 1; this.phase = 'play'; this.took = null; this.res = null; this.turns = 0;
    this.turn = (this.round - 1) % this.n; for (const s of this.seats) Object.assign(s, { hand: this.deck.splice(-HAND), down: 0, con: false, conHit: false, told: new Set(), said: 0 }); this.seats[this.turn].hand.push(this.deck.pop()); // whoever starts gets one more and throws one away
    this.fx.push(['deal']); this.wait = 170; this.push();
  }
  // Everybody sees these pairs. A finished one (all four suits, no joker) is killed: straight into the throw pile.
  kill(i) { for (const q of this.melds.filter(isKilled)) { this.melds = this.melds.filter((o) => o !== q); this.disc.push(...q.c); this.fx.push(['kill', i, q.c]); } }
  // Which way the player wants their jokers to count: the one they picked, or the best one if they didn't have to
  way(list, w) { return w === undefined || w === null ? list[0] : list.find((q) => wayKey(q) === w); }

  // ------------------------------------------------------------ people coming and going
  enter(slot) { const i = this.seats.findIndex((s) => s.gone && s.uid && s.uid === slot.uid); if (i >= 0) { Object.assign(this.seats[i], { gone: false, pid: slot.pid, name: slot.name, char: slot.char }); this.fx.push(['back', i]); this.push(); } else { const k = this.at(slot.pid); if (k >= 0) this.send(k); else this.send(-1, slot); } }
  drop(pid) { const i = this.at(pid); if (i < 0) return; const s = this.seats[i]; s.gone = true; s.pid = -1 - i; if (this.phase !== 'score') { this.fx.push(['gone', i]); this.wait = Math.max(this.wait, 80); } this.push(); }

  // ------------------------------------------------------------ moves
  client(slot, m) { if (m.k !== 'Ca' || m.run !== this.run) return; const i = this.at(slot.pid); if (i < 0) return; const no = this.act(i, m); if (no) slot.link.send({ k: 'Cx', run: this.run, why: no }); }
  // Does the move, or returns why not.
  act(i, m) {
    const s = this.seats[i], a = m.a; if (!s) return 'Not at the table';
    if (a === 'say') { const n = m.n | 0; if (!PHRASES[n]) return 'No'; const t = this.clock || 0; if (t - (s.saidAt ?? -99) < 45) return null; s.saidAt = t; this.fx.push(['say', i, n]); this.push(); return null; }
    if (this.phase === 'score') return 'The round is over'; if (this.turn !== i) return 'Wait for your turn';
    const has = (c) => s.hand.includes(c), take = (l) => { s.hand = s.hand.filter((c) => !l.includes(c)); if (l.includes(this.took)) this.took = null; }, find = () => this.melds.find((q) => q.id === m.m);
    switch (a) {
      case 'draw': { if (this.phase !== 'draw') return 'You already have a card'; if (!this.deck.length) this.refill(); if (!this.deck.length) { this.finish(-1); return null; } const c = this.deck.pop(); s.hand.push(c); s.drew = c; this.phase = 'play'; this.fx.push(['draw', i]); break; }
      case 'take': { if (this.phase !== 'draw') return 'You already have a card'; const c = this.disc.pop(); if (c === undefined) return 'Nothing there to take'; s.hand.push(c); s.drew = c; this.took = c; this.phase = 'play'; this.fx.push(['take', i, c]); break; }
      case 'back': { if (this.phase !== 'play' || this.took === null) return 'Nothing to put back'; const c = this.took; take([c]); this.disc.push(c); this.phase = 'draw'; this.fx.push(['undo', i, c]); break; }
      case 'down': {
        if (this.phase !== 'play') return 'Draw a card first'; if (s.con) return 'You are going for Con Con'; if (!Array.isArray(m.m) || !m.m.length || m.m.length > 5 || !m.m.every((q) => ids(q, 13))) return 'Pick your pairs first'; const all = m.m.flat(); if (!ids(all) || !all.every(has)) return 'Those cards are not in your hand';
        const g = m.m.map((q, k) => this.way(ways(q), Array.isArray(m.w) ? m.w[k] : null)); if (g.some((q) => !q)) return 'One of those is not a pair'; if (all.length >= s.hand.length) return 'Keep one card to throw away'; const p = g.reduce((t, q) => t + meldPts(q), 0);
        if (!s.down) { if (p < OPEN) return `You need ${OPEN} to go down. That is ${p}.`; if (this.took !== null && !all.includes(this.took)) return 'Use the card you picked up, or put it back'; s.down = p; this.fx.push(['down', i, p]); } else this.fx.push(['more', i]);
        take(all); for (const q of g) this.melds.push({ id: this.mid++, by: i, ...q }); this.kill(i); break;
      }
      case 'hit': {
        const q = find(); if (this.phase !== 'play') return 'Draw a card first'; if (!q || !ids(m.c) || !m.c.length || !m.c.every(has)) return 'That card is not in your hand'; if (!s.down && !s.con) return 'Go down first'; if (s.con && (s.conHit || m.c.length > 1)) return 'Going for Con Con, you only get one hit';
        if (m.c.length >= s.hand.length) return 'Keep one card to throw away'; const g = this.way(hitWays(q, m.c), m.w); if (!g) return 'That doesn\'t fit there'; Object.assign(q, g); take(m.c); if (s.con) s.conHit = true; this.fx.push(['hit', i, q.id]); this.kill(i); break;
      }
      case 'swap': { const q = find(); if (this.phase !== 'play') return 'Draw a card first'; if (!q || !has(m.c)) return 'That card is not in your hand'; if (!s.down && !s.con) return 'Go down first'; const g = swapMeld(q, m.c); if (!g) return 'That card is not the joker\'s place'; Object.assign(q, g.m); take([m.c]); s.hand.push(g.j); s.told.add(g.j); this.fx.push(['swap', i, q.id, g.j]); this.kill(i); break; }
      case 'joker': { if (this.phase !== 'play' || !s.down) return 'Go down first'; const j = s.hand.filter((c) => isJ(c) && !s.told.has(c)); if (!j.length) return 'You have no joker to call'; j.forEach((c) => s.told.add(c)); s.said += j.length; this.fx.push(['joker', i, j.length]); break; }
      case 'con': { if (s.down) return 'You already went down'; if (s.con) return 'You already called it'; s.con = true; this.fx.push(['con', i]); break; }
      case 'win': { if (this.phase !== 'play' || !s.con) return 'Call Con Con first'; const g = conCon(s.hand); if (!g) return 'Not a Con Con yet'; take([...g.melds[0].c, ...g.melds[1].c, g.out]); this.disc.push(g.out); for (const q of g.melds) this.melds.push({ id: this.mid++, by: i, ...q }); this.finish(i, true); return null; }
      case 'disc': {
        if (this.phase !== 'play') return 'Draw a card first'; if (!has(m.c)) return 'That card is not in your hand'; if (this.took !== null && (!s.con || this.took === m.c)) return s.con ? 'You can\'t throw back the card you just took' : 'Use the card you picked up, or put it back';
        take([m.c]); this.took = null; this.disc.push(m.c); this.fx.push(['disc', i, m.c]); if (!s.hand.length) { this.finish(i); return null; } this.turn = (i + 1) % this.n; this.phase = 'draw'; this.turns++; this.wait = 50; break;
      }
      default: return 'No such move';
    }
    this.push(); return null;
  }
  refill() { const top = this.disc.pop(); this.deck = shuffle(this.disc); this.disc = top === undefined ? [] : [top]; if (this.deck.length) this.fx.push(['shuf']); }

  // ------------------------------------------------------------ scoring
  finish(w, con = false) {
    this.phase = 'score'; this.took = null; const row = this.seats.map((s, i) => (i === w ? WIN : con || !s.down ? OUT : handCost(s.hand, s.told))); // never went down, or somebody made a Con Con: a flat 100
    this.seats.forEach((s, i) => { s.sc.push(row[i]); s.sum += row[i]; if (i === w) s.wins++; }); this.res = { w, con, row, all: this.last }; this.fx.push(['win', w, con ? 1 : 0]); this.push();
  }
  next() { if (this.phase !== 'score') return; if (!this.last) { this.deal(); return; } const H = this.host, rank = this.seats.map((s) => ({ s })).filter(({ s }) => !s.gone || s.uid).sort((a, b) => a.s.sum - b.s.sum || b.s.wins - a.s.wins); H.all({ k: 'Cend', run: this.run, res: rank.map(({ s }) => ({ pid: s.pid, name: s.name, char: s.char, bot: s.bot, sum: s.sum, wins: s.wins })), rounds: this.round }); H.phase = 'cresults'; H.cm = null; }

  // ------------------------------------------------------------ what each phone gets
  view(i) {
    const me = this.seats[i], end = this.phase === 'score';
    return { k: 'Cs', run: this.run, v: this.v, r: this.round, R: this.o.rounds, i, t: this.turn, ph: this.phase, dk: this.deck.length, dn: this.disc.length, top: this.disc.slice(-3), m: this.melds,
      s: this.seats.map((s) => ({ p: s.pid, n: s.name, ch: s.char, b: s.bot, g: s.gone, c: s.hand.length, d: s.down, j: s.said, k: s.con, sc: s.sc, x: s.sum, z: s.base, ...(end ? { h: s.hand } : {}) })),
      h: me ? me.hand : [], tk: me && this.turn === i ? this.took : null, dw: me && this.turn === i ? me.drew : null, told: me ? [...me.told] : [], hit: me ? me.conHit : false, res: this.res, e: this.fx };
  }
  send(i, slot = this.host.slots.get(this.seats[i]?.pid)) { if (slot?.link) slot.link.send({ ...this.view(i), e: [] }); }
  push() { this.v++; for (const slot of this.host.slots.values()) if (slot.link) slot.link.send(this.view(this.at(slot.pid))); this.fx = []; }

  // Called 60 times a second. Only computers (and seats whose phone has dropped out) need it.
  tick() {
    this.clock = (this.clock || 0) + 1; if (this.phase === 'score') return; const s = this.seats[this.turn]; if (this.wait > 0) { this.wait--; if (s.bot || s.gone) return; } if (!s.bot && !s.gone) return;
    if (!this.seats.some((q) => !q.bot && !q.gone)) return; const m = think(this, this.turn), no = this.act(this.turn, m); if (no) { const d = this.phase === 'draw' ? { a: 'draw' } : this.took !== null ? { a: 'back' } : { a: 'disc', c: s.hand[0] }; if (this.host.strict) throw new Error(`bot move refused: ${no} ${JSON.stringify(m)} ${s.hand.map(cardName)}`); this.act(this.turn, d); }
    if (this.phase !== 'score' && this.seats[this.turn] === s) this.wait = 45 + Math.floor(Math.random() * 35);
  }
}
