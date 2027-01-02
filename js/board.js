// The list of open games. We have no server of our own, so a phone that runs a room also answers to one of a few fixed names
// ("open-0", "open-1", ...), always the lowest one that's free. A phone that wants the list calls those names from the bottom up until
// nobody answers, and stays connected to the ones that do, so the list is always right. Nothing is stored anywhere: when the last phone
// leaves a room, nobody answers for it anymore.
import { answerTo, lookout, CODE_LETTERS, CODE_LEN } from './net.js';

const SPOTS = 12, EARS = 16, rand = () => Math.random().toString(36).slice(2, 12);
// The passcode itself never goes over the line, only this
const seal = async (pass, salt) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pass}`)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const text = (v, n) => (typeof v === 'string' ? [...v].slice(0, n).join('') : ''), whole = (v, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : a);
const codeOf = (v) => { const c = text(v, CODE_LEN); return c.length === CODE_LEN && [...c].every((q) => CODE_LETTERS.includes(q)) ? c : ''; };

// The host's side. io: { info() -> what everybody may see, code(), pass() }
export class Listing {
  constructor(io) { this.io = io; this.on = false; this.door = null; this.spot = -1; this.run = 0; this.salt = rand(); this.wrong = []; this.ears = new Map(); }
  set(on) {
    if (on === this.on) return; this.on = on; const run = ++this.run; clearTimeout(this.t); clearInterval(this.beat); if (on) { this.beat = setInterval(() => this.tell(), 1000); this.claim(run, 0); return; }
    this.door?.close(); this.door = null; this.spot = -1; for (const l of [...this.ears.keys()]) l.close(); this.ears.clear();
  }
  // Takes the lowest name that's free. down: we have one already and are only looking whether a lower one has become free
  claim(run, k, down = false) {
    const later = (ms, n, d) => { clearTimeout(this.t); this.t = setTimeout(() => { if (run === this.run) this.claim(run, n, d); }, ms); }, sink = () => { if (this.spot > 0) later(5000 + Math.random() * 4000, 0, true); };
    answerTo('open-' + k, (l) => this.hear(run, l), (s) => { if (s !== 'taken' || run !== this.run || this.spot !== k) return; this.door?.close(); this.door = null; this.spot = -1; later(500, 0); }).then((d) => {
      if (run !== this.run) { d.close(); return; } const old = this.door; this.door = d; this.spot = k; if (old) setTimeout(() => old.close(), 2500); sink();
    }, (e) => { if (run !== this.run) return; if (down) { if (e.type === 'unavailable-id' && k + 1 < this.spot) this.claim(run, k + 1, true); else sink(); } else if (e.type !== 'unavailable-id') later(5000, 0); else if (k + 1 < SPOTS) this.claim(run, k + 1); else later(20000, 0); }); // no name left: the room code still works
  }
  hear(run, l) { const s = JSON.stringify(this.card()); l.send(JSON.parse(s)); if (run !== this.run || this.ears.size >= EARS) { setTimeout(() => l.close(), 1500); return; } this.ears.set(l, { s, t: Date.now() }); l.onmsg = (m) => this.got(l, m); l.onclose = () => this.ears.delete(l); }
  card() { return { a: 'room', x: this.salt, ...this.io.info() }; }
  // Whoever is looking hears about every change, and every three seconds that we're still here
  tell() { if (!this.ears.size) return; const c = this.card(), s = JSON.stringify(c), t = Date.now(); for (const [l, e] of this.ears) if (e.s !== s || t - e.t > 2900) { e.s = s; e.t = t; l.send(c); } }
  async got(l, m) { if (m?.q === 'pass') l.send(await this.check(l.id.split(':')[0], m.h)); }
  // Five wrong ones from one phone, or twenty from everybody, and it's a minute's wait
  async check(from, h) { const t = Date.now(); this.wrong = this.wrong.filter((w) => t - w[1] < 60000); if (this.wrong.length >= 20 || this.wrong.filter((w) => w[0] === from).length >= 5) return { a: 'wait' }; if (h === await seal(this.io.pass(), this.salt)) return { a: 'in', code: this.io.code() }; this.wrong.push([from, t]); return { a: 'no' }; }
  refresh() { this.door?.refresh?.(); }
}

// The side of whoever is looking. on() is called when there's something new to show. state: 'looking' | 'ok' | 'offline'
export class Finder {
  constructor(on) { this.on = on; this.rows = new Map(); this.links = new Map(); this.calls = new Set(); this.tried = new Map(); this.run = 0; this.live = this.up = false; this.eye = null; this.state = 'looking'; this.asked = null; this.asking = -1; }
  start(every) {
    clearInterval(this.tick); this.tick = setInterval(() => this.scan(), every); if (this.live) { this.scan(); return; } this.live = true; this.state = 'looking'; this.downAt = Date.now(); const run = ++this.run; this.sweep = setInterval(() => this.prune(), 1000);
    const open = () => lookout((s) => { if (run !== this.run) return; if (s === 'up') { this.up = true; this.scan(); } else if (this.up) { this.up = false; this.downAt = Date.now(); } }).then((e) => { if (run !== this.run) e.close(); else { this.eye = e; this.scan(); } }, () => { setTimeout(() => { if (run === this.run) open(); }, 4000); }); open();
  }
  stop() { if (!this.live) return; this.run++; this.live = this.up = false; clearInterval(this.tick); clearInterval(this.sweep); for (const l of [...this.links.values()]) l.close(); this.links.clear(); this.calls.clear(); this.tried.clear(); this.rows.clear(); this.eye?.close(); this.eye = null; this.state = 'looking'; this.asked?.({ a: 'gone' }); }
  scan() { if (!this.eye || !this.up || this.calls.size || document.hidden) return; this.tried.clear(); this.step(); }
  // Two names in a row that nobody has, and that's all of them
  step() {
    let gone = 0; for (let k = 0; k < SPOTS && gone < 2; k++) { if (this.links.has(k)) gone = 0; else if (this.tried.has(k)) { if (this.tried.get(k)) gone++; } else if (!this.calls.has(k)) { if (this.calls.size > 1) break; this.call(k); } }
    if (!this.calls.size && this.up && this.state !== 'ok') { this.state = 'ok'; this.on(); }
  }
  call(k) {
    const run = this.run; this.calls.add(k); this.eye.call('open-' + k).then((l) => {
      if (run !== this.run) { l.close(); return; } this.calls.delete(k); this.links.set(k, l); l.onmsg = (m) => this.got(k, m);
      l.onclose = () => { if (this.links.get(k) !== l) return; this.links.delete(k); const r = this.rows.get(k); if (r) r.at = Math.min(r.at, Date.now() - 5000); if (this.asking === k) this.asked?.({ a: 'gone' }); setTimeout(() => { if (run === this.run) this.scan(); }, 1200); }; this.step();
    }, (e) => { if (run !== this.run) return; this.calls.delete(k); this.tried.set(k, e.type === 'peer-unavailable'); this.step(); });
  }
  // A room that has been silent for a while is gone. One that only just went silent may be moving to another phone.
  prune() { const t = Date.now(); let n = 0; for (const [k, r] of this.rows) if (t - r.at > 9000) { this.rows.delete(k); n++; const l = this.links.get(k); this.links.delete(k); l?.close(); } if (!this.up && t - this.downAt > 6500 && this.state !== 'offline') { this.state = 'offline'; n++; } if (n) this.on(); }
  got(k, m) {
    if (!m || typeof m !== 'object') return; if (m.a !== 'room') { if (k === this.asking) this.asked?.(m); return; }
    const was = this.rows.get(k), r = { from: k, at: Date.now(), v: text(m.v, 20), id: text(m.r, 20) || 'spot' + k, t: whole(m.t, 0, 1e9), name: text(m.h, 12), char: whole(m.c, 0, 30), game: text(m.g, 10), n: whole(m.n, 0, 6), bots: whole(m.b, 0, 6), full: !!m.f, lock: !!m.l, salt: text(m.x, 20), code: m.l ? '' : codeOf(m.code) };
    if (!r.lock && !r.code) return; this.rows.set(k, r); const key = ({ at, ...q }) => JSON.stringify(q); if (!was || key(was) !== key(r)) this.on();
  }
  // One line for each room, even while it is moving from one phone to another
  get list() { const by = new Map(); for (const r of this.rows.values()) { const o = by.get(r.id); if (!o || r.t > o.t) by.set(r.id, r); } return [...by.values()].sort((a, b) => a.full - b.full || b.n - a.n || (a.id < b.id ? -1 : 1)); }
  // Asks the host for the room's code. Gives { a: 'in', code } or why not: 'no' (wrong), 'wait' (too many tries), 'gone' (nobody answers)
  async knock(r, pass) {
    const h = await seal(pass, r.salt), l = this.links.get(r.from); if (!l) return { a: 'gone' };
    return new Promise((ok) => { const done = (m) => { clearTimeout(t); this.asked = null; this.asking = -1; const code = codeOf(m.code); ok(m.a === 'in' ? (code ? { a: 'in', code } : { a: 'gone' }) : { a: m.a === 'no' || m.a === 'wait' ? m.a : 'gone' }); }, t = setTimeout(() => done({ a: 'gone' }), 6000); this.asking = r.from; this.asked = done; l.send({ q: 'pass', h }); });
  }
  refresh() { if (this.live) this.eye?.refresh(); }
}
