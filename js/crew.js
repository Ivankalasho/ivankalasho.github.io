// Keeps a room going when the phone that runs it goes away.
// One phone leads: it runs the Host. It keeps a second phone, the next in line, up to date with the whole game, and every other phone
// keeps a spare line open to that one. When the leader's screen goes dark, its last act is to hand the game over, and nobody has to stop.
// If it vanishes without a word, the next in line notices and carries on by itself. Whoever opened the room gets it back when they return.
import { openRoom, joinRoom, holdDoor, station } from './net.js';

const BEAT = 500, QUIET = 4000, CUT = 1200, NAP = 2500, PART = 7000;
const now = () => performance.now();

// What the game talks through. It stays the same whether the line is somebody's way to the host or only a spare.
class Port { constructor(line) { this.line = line; this.left = false; this.onmsg = this.onclose = () => {}; } send(m) { this.line.link.send(m); } sendFast(m) { this.line.link.sendFast(m); } close() { this.line.link.close(); } }

export class Crew {
  // io: { uid, people() -> everybody in the room, freeze() -> the whole game as text, clock() -> how long the game has been running, mark() -> changes when the game does, live(), join(port, uid), lead(text, from, gone), down(), follow(port), lost(), looking(status), fail(error), door(status), ready() -> a promise, before this phone takes a room nobody answers for }
  constructor(io) {
    this.io = io; this.me = io.uid; this.code = ''; this.term = 0; this.lead = this.owner = this.next = ''; this.ids = new Map(); this.lines = new Map(); this.every = new Set(); this.main = null; this.saved = null; this.sent = ''; this.sentAt = 0; this.sn = 0; this.door = null; this.doors = []; this.st = null; this.back = null; this.over = false; this.heard = this.last = now(); this.n = 0; this.missing = new Map(); this.asking = false; this.since = 0; this.clk = 0; this.woke = -1e9;
    this.timer = setInterval(() => { try { this.beat(); } catch (e) { if (!this.bad) { this.bad = true; console.error(e); } } }, BEAT);
  }
  get leading() { return this.lead === this.me; }
  get clock() { return this.leading ? this.io.clock() : this.clk; }

  // ------------------------------------------------------------ opening and joining
  async open(status) { const d = await openRoom((l) => this.take(l), (s) => this.io.door(s)); if (this.over) { d.close(); throw new Error('stopped'); } this.door = d; this.doors.push(d); this.code = d.code; this.lead = this.owner = this.me; this.term = 1; this.tune(); return d.code; }
  join(code, link) { this.code = code; const L = this.take(link); this.tune(); return this.on(L, true); }
  // What this phone needs to find its way back in after it was closed completely, and how it gets back in with that
  get trail() { return { code: this.code, me: this.me, term: this.term, lead: this.lead, owner: this.owner, next: this.next, ids: [...this.ids] }; }
  get copy() { return this.leading ? this.io.freeze() : this.saved?.text || ''; }
  resume(s, text) {
    const led = s.lead === this.me; this.code = s.code; this.term = s.term; this.owner = s.owner; this.ids = new Map(s.ids.filter(([u]) => u !== this.me)); this.lead = led ? '?' : s.lead; this.next = led ? this.me : s.next; this.alone = !this.ids.size; if (text) this.saved = { n: -1, text, old: true }; this.tune();
    if (this.saved && this.alone) this.rise(false); else { this.rejoin(); if (led) this.tried = now() - 4000; } // nobody else was in the room, so nobody else can have it
  }
  tune() { station((l) => this.take(l), (id) => { this.ids.set(this.me, id); this.hail(); if (this.leading) this.post(); }).then((s) => { if (this.over) s.close(); else this.st = s; }).catch(() => { if (!this.over) setTimeout(() => this.tune(), 5000); }); }
  hello(L, again) { L.link.send({ k: 'Nhi', u: this.me, id: this.ids.get(this.me) || '', t: this.term, l: this.lead, lid: this.ids.get(this.lead) || '', c: this.clock, a: again ? 1 : 0 }); }
  hail() { for (const L of this.every) this.hello(L, true); }

  // ------------------------------------------------------------ lines
  take(link) { const L = { link, uid: '', at: now(), sees: true, since: now(), hears: 0, says: '', n: 0, dead: false, port: null }; this.every.add(L); link.onmsg = (m) => { L.at = now(); this.got(L, m); }; link.onclose = () => this.shut(L); this.hello(L); return L; }
  name(L, u) { if (!u || L.uid === u) return; const had = L.uid; L.uid = u; if (had && this.lines.get(had) === L) { const o = [...this.every].find((q) => q !== L && q.uid === had && !q.dead); if (o) this.lines.set(had, o); else this.lines.delete(had); } const was = this.lines.get(u); this.lines.set(u, L); this.missing.delete(u); if (was && was !== L && !was.port && was !== this.main) was.link.close(); if (!this.leading && u === this.lead && !this.over && (this.back || !this.main || this.main.dead || (this.main !== L && now() - this.heard > 1200))) this.on(L); }
  shut(L) {
    if (L.dead) return; L.dead = true; this.every.delete(L); if (this.lines.get(L.uid) === L) this.lines.delete(L.uid); const p = L.port; L.port = null; if (this.over) return;
    if (this.leading) { if (L.uid && this.ids.has(L.uid) && !L.left && !this.lines.has(L.uid)) this.missing.set(L.uid, now()); p?.onclose(); } else if (L === this.main) this.heard = Math.min(this.heard, now() - QUIET + CUT); // no need to wait and see
  }
  got(L, m) {
    if (!m || typeof m !== 'object' || typeof m.k !== 'string' || L.dead) return; if (L === this.main) this.heard = L.at; if (m.k[0] === 'N') { this.word(L, m); return; }
    if (m.k === 'hello') { if (typeof m.uid === 'string') this.name(L, m.uid.slice(0, 20)); if (!this.leading) { L.wait = m; this.point(L); return; } if (!L.port) { L.port = new Port(L); this.io.join(L.port); } }
    L.port?.onmsg(m);
  }
  point(L) { if (this.lead) L.link.send({ k: 'Nl', t: this.term, l: this.lead, id: this.ids.get(this.lead) || '', c: this.clock }); }
  word(L, m) {
    switch (m.k) {
      case 'Nhi': this.name(L, String(m.u || '').slice(0, 20)); if (m.id) { const had = this.ids.get(m.u); this.ids.set(m.u, m.id); if (had !== m.id && this.leading) this.post(); } if (!m.a) this.hello(L, true); this.judge(L, m.t, m.l, m.lid, m.c); break;
      case 'Nb': { if (!!m.v !== L.sees) { L.sees = !!m.v; L.since = now(); } L.hears = +m.h || 0; L.says = m.l; L.n = m.n | 0; this.judge(L, m.t, m.l, '', m.c); if (L.uid === this.lead && m.l === L.uid && m.c >= 0) this.clk = m.c; break; }
      case 'Nr': if (m.t < this.term || !Array.isArray(m.m)) { this.point(L); return; } this.judge(L, m.t, m.l, ''); if (m.l !== this.lead || this.leading) return; this.owner = m.o; this.next = m.x; { const mine = this.ids.get(this.me); this.ids = new Map(m.m); if (mine) this.ids.set(this.me, mine); } this.mesh(); break;
      case 'Ns': { if (L.uid !== this.lead || typeof m.d !== 'string') return; if (this.part?.n !== m.n) this.part = { n: m.n, l: [] }; this.part.l[m.i] = m.d; if (this.part.l.filter((q) => q !== undefined).length === m.c) { this.saved = { n: m.n, text: this.part.l.join(''), old: false }; this.part = null; } break; }
      case 'Nt': if (L.uid === this.lead && m.t === this.term && this.saved?.n === m.n) this.rise(!!m.gone, !!m.v); break;
      case 'Nl': this.judge(L, m.t, m.l, m.id, m.c); break;
      case 'Nx': L.left = true; if (L.port) L.port.left = true; this.ids.delete(L.uid); this.missing.delete(L.uid); L.link.close(); break;
    }
  }
  // Who runs the room, when two phones don't agree. After a handover it's the one it was handed to. If two phones both think they run it (one
  // slept while the other took over), it's the one whose game has got further, so nobody's game jumps back.
  judge(L, t, l, id, c) {
    if (!l || !Number.isInteger(t) || this.over) return; if (id) this.ids.set(l, id); if (l === this.lead && t === this.term) return; const newer = t > this.term || (t === this.term && l < this.lead), mine = this.clock;
    const tell = () => { if (this.lead && now() - (L.told ?? -1e9) > 900) { L.told = now(); this.point(L); } };
    if (this.leading && l !== this.me && c >= 0 && mine > c) { if (t >= this.term) { this.term = t + 1; this.post(); for (const o of this.every) this.point(o); } else tell(); return; }
    if (newer && l !== this.me && !this.leading && c >= 0 && c < mine - 3000 && now() - this.heard < 2000) { tell(); return; }
    if (newer) { this.term = t; this.follow(l); } else tell();
  }
  // Woke up still thinking it runs the room: ask around, because somebody else may have it by now
  seek() { const at = now(); setTimeout(() => { if (this.over || !this.leading || !this.st) return; for (const [u, id] of this.ids) { const L = this.lines.get(u); if (u === this.me || (L && !L.dead && L.at > at)) continue; this.st.call(id).then((link) => { const N = this.take(link); this.name(N, u); }, () => {}); } }, 1200); }

  // ------------------------------------------------------------ changing places
  follow(l) {
    if (l === this.lead && !this.leading && this.main && !this.main.dead && this.main.uid === l) return; const was = this.leading, from = this.lead;
    if (l === this.me) { const t = this.term; setTimeout(() => { if (!this.over && !this.leading && this.saved && this.term === t && this.lead !== this.me) { this.term--; this.rise(false); } }, 1200); return; } // word got around before the handover itself did
    this.lead = l; if (was) { this.release(); for (const L of this.every) L.port = null; this.io.down(); } const L = this.lines.get(l); if (L && L === this.main && !was) return; if (L && !L.dead) this.on(L, false, from); else this.dial(l, from);
  }
  // From here on, this line is the way to the host
  on(L, first, from = '') { if (this.back) { this.back.stop(); this.back = null; } this.main = L; this.heard = now(); if (!L.port) L.port = new Port(L); if (!first) this.io.follow(L.port, from); return L.port; }
  dial(l, from) { const id = this.ids.get(l), no = () => { if (!this.over && this.lead === l && !this.leading && (!this.main || this.main.dead || this.main.uid !== l)) this.rejoin(); }; this.main = null; this.heard = now(); if (!this.st || !id) { no(); return; } this.st.call(id).then((link) => { const L = this.take(link); this.name(L, l); if (this.over || this.lead !== l || this.leading) return; this.on(L, false, from); }, no); }
  // This phone takes the room over, with the game as it was last told
  rise(gone, sees = false) {
    const from = this.lead, text = this.saved.text; if (this.back) { this.back.stop(); this.back = null; } this.saved = null; this.term++; this.lead = this.me; if (gone && this.owner === from) this.owner = this.me; this.next = ''; this.main = null; this.sent = ''; this.since = now(); if (gone) this.ids.delete(from);
    this.io.lead(text, from, gone); for (const [u, L] of this.lines) if (!L.dead && !(gone && u === from)) { L.port = new Port(L); if (!this.io.join(L.port, u)) L.port = null; const m = L.wait; L.wait = null; if (m) this.got(L, m); if (u === from && L.sees !== sees) { L.sees = sees; L.since = now(); } } if (!gone && from !== this.me && !this.lines.has(from)) this.missing.set(from, now());
    for (const L of this.every) this.point(L); this.door = holdDoor(this.code, (l) => this.take(l), (s) => this.io.door(s)); this.doors.push(this.door); this.post(); if (document.hidden) setTimeout(() => this.hide(), 0);
  }
  // This phone gives the room to another one, on purpose
  hand(u, gone) {
    const L = this.lines.get(u), id = this.ids.get(u) || ''; const text = this.save(L, true); L.link.send({ k: 'Nt', t: this.term, n: this.sn, gone: gone ? 1 : 0, v: document.hidden ? 0 : 1 }); this.term++; this.lead = u; for (const o of this.every) { o.port = null; if (o !== L) o.link.send({ k: 'Nl', t: this.term, l: u, id }); }
    this.release(); this.next = this.me; this.saved = { n: -1, text, old: false }; if (gone) return; this.io.down(); this.on(L, false, this.me); // if that phone never picks it up, this one still has everything
  }
  release() { this.door?.release(); this.door = null; }
  // The screen went dark or another app is in front. A phone can fall asleep within a second of that, so this comes first.
  hide() { if (this.over) return; for (const L of this.every) this.pulse(L); if (!this.leading) return; const L = this.lines.get(this.next); if (L && !L.dead && L.sees && now() - L.at < 3000) { this.hand(this.next); return; } const all = [...this.lines.values()].filter((o) => !o.dead); if (all.length) this.save(all); }
  // Back on the screen
  show(slept) { if (this.over) return; this.st?.refresh(); this.door?.refresh?.(); this.woke = now(); if (this.saved && slept > NAP) this.saved.old = true; if (this.leading) { if (slept > NAP) this.seek(); return; } for (const L of this.every) this.pulse(L); if (this.back) return; if (!this.main || this.main.dead) this.rejoin(); else { this.heard = now() - QUIET + NAP; this.io.follow(this.main.port); } }
  // Closing the page without a goodbye: whoever has the room can stop waiting
  quit() { for (const L of [...this.every]) L.link.close(); }
  rename(u) { const id = this.ids.get(this.me); this.ids.delete(this.me); this.me = u; if (id) this.ids.set(u, id); this.hail(); }
  leave() { if (this.over) return; const L = this.lines.get(this.next); if (this.leading && L && !L.dead) this.hand(this.next, true); this.over = true; clearInterval(this.timer); this.back?.stop(); for (const o of this.every) o.link.send({ k: 'Nx' }); const end = () => { for (const o of [...this.every]) o.link.close(); for (const d of this.doors) d.close(); this.st?.close(); }; setTimeout(end, 400); }

  // Back in with the room's code, the same way everybody came in. Keeps trying for two minutes.
  rejoin() {
    if (this.back || this.over) return; if (this.main) this.main.port = null; this.main = null; this.io.lost(); this.tried = now(); const s = this.back = joinRoom(this.code, (t) => { if (this.back === s) this.io.looking(t); }, true);
    s.done.then((link) => { if (this.over || this.back !== s) { link.close(); return; } this.back = null; const L = this.take(link); this.on(L); }, (e) => { if (this.over || this.back !== s) return; this.back = null; this.io.fail(e); });
  }

  // ------------------------------------------------------------ twice a second
  pulse(L) { L.link.send({ k: 'Nb', t: this.term, l: this.lead, v: document.hidden ? 0 : 1, h: this.leading ? 0 : Math.round(now() - this.heard), n: this.lines.size, c: this.clock }); }
  beat() {
    if (this.over) return; const t = now(), gap = t - this.last; this.last = t; if (gap > NAP + BEAT) { if (!document.hidden) this.show(gap); else if (this.saved) this.saved.old = true; return; } // this phone was asleep
    if (++this.n % 2) for (const L of [...this.every]) { if (t - L.at > 12000 && !L.port) L.link.close(); else this.pulse(L); } if (this.leading) this.tend(t); else this.watch(t);
  }
  // Leading: choose who is next in line, keep them up to date, and give the room back to whoever opened it
  tend(t) {
    const P = this.io.people().filter((p) => p !== this.me), here = (u) => { const L = this.lines.get(u); return L && !L.dead && this.ids.get(u) ? L : null; }, rank = (u) => (here(u).sees && t - here(u).at < 3000 ? 0 : 4) + (u === this.owner ? 0 : 2) + (u === this.next ? 0 : 1), l = P.filter(here).sort((a, b) => rank(a) - rank(b)), x = l[0] || ''; const who = P.join() + x;
    if (x !== this.next) { this.next = x; this.sent = ''; } if (who !== this.who) { this.who = who; this.post(); } if (x) { const key = this.io.mark(); if (key !== this.sent ? t - this.sentAt > (this.io.live() ? 1500 : 400) : t - this.sentAt > 5000) { this.sent = key; this.sentAt = t; this.save(here(x)); } }
    const spare = P.filter((u) => u !== x && here(u)); if (spare.length && t - (this.allAt || 0) > (this.io.live() ? 8000 : 3000)) { const key = this.io.mark() + spare; if (key !== this.allSent) { this.allSent = key; this.allAt = t; this.save(spare.map(here)); } }
    const O = this.owner !== this.me && this.owner === x ? here(x) : null; if (O && O.sees && t - O.at < 1300 && t - this.since > 1500 && t - O.since > 1500 && (O.n >= P.length || t - O.since > 8000)) { this.hand(x); return; }
    if (this.n % 10 === 0 && this.st) for (const [u, at] of this.missing) { if (t - at > 120000 || !this.ids.has(u)) { this.missing.delete(u); continue; } this.st.call(this.ids.get(u)).then((link) => { const L = this.take(link); this.name(L, u); }, () => {}); }
  }
  post() { if (!this.leading) return; const m = { k: 'Nr', t: this.term, l: this.me, o: this.owner, x: this.next, m: [...this.ids] }; for (const L of this.every) L.link.send(m); }
  save(to) { const text = this.io.freeze(), c = Math.ceil(text.length / PART); this.sn = (this.sn % 1e6) + 1; for (const L of [].concat(to)) for (let i = 0; i < c; i++) L.link.send({ k: 'Ns', n: this.sn, i, c, d: text.slice(i * PART, (i + 1) * PART) }); return text; }
  // Following: keep a spare line to the next in line, and notice when the host's phone has gone
  mesh() { const u = this.next, L = this.lines.get(u); if (!u || u === this.me || u === this.lead || !this.st || (L && !L.dead) || this.calling === u) return; const id = this.ids.get(u); if (!id) return; this.calling = u; this.st.call(id).then((link) => { this.calling = ''; const N = this.take(link); this.name(N, u); }, () => { this.calling = ''; }); }
  watch(t) {
    if (document.hidden || !this.lead) return; if (this.n % 8 === 0) this.mesh(); const quiet = t - this.heard, mine = this.next === this.me && this.saved, U = [...this.ids.keys()].filter((u) => u !== this.me && u !== this.lead), up = (u) => { const L = this.lines.get(u); return L && !L.dead && t - L.at < 2500; };
    const alone = !!this.saved && U.every((u) => { const L = this.lines.get(u); return L && !L.sees && !up(u); }); // everybody else has looked away too, or it was only the two of us
    // Trying to get back in: if nobody answers, whoever has a copy of the game takes the room, one after the other so they don't all do it at once
    if (this.back) { if (this.saved && t - this.tried > (mine ? (!this.saved.old ? 5000 : alone ? 7000 : 12000) : 14000 + 2500 * U.filter((u) => u !== this.next && u < this.me).length)) this.ask(); return; }
    if (quiet < QUIET) return; if (alone && this.main && !this.main.dead && !this.main.sees) { this.ask(); return; }
    const others = [...this.lines.values()].filter((o) => o !== this.main && !o.dead && o.uid !== this.lead && t - o.at < 2500), fine = others.some((o) => o.hears < 2000 && o.says === this.lead); // is it only this phone that lost the host?
    if (mine && !fine && !this.saved.old) { if (others.length) this.rise(false); else this.ask(); } else if (fine || !this.main || this.main.dead ? quiet > QUIET + (this.next && this.next !== this.me && !fine ? 5000 : 0) : quiet > (t - this.woke < 12000 ? QUIET : 10000)) this.rejoin();
  }
  // Nobody else to compare with: make sure it isn't this phone that has no internet
  ask() { if (this.asking) return; this.asking = true; const lead = this.lead, heard = this.heard; online().then(async (ok) => { if (ok && this.io.ready) await this.io.ready(); this.asking = false; if (ok && !this.over && this.lead === lead && this.heard === heard && this.saved && !document.hidden) this.rise(false); }); }
}

async function online() { if (navigator.onLine === false) return false; const c = new AbortController(), t = setTimeout(() => c.abort(), 2500); try { return (await fetch('js/version.js?ping=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: c.signal })).ok; } catch { return false; } finally { clearTimeout(t); } }
