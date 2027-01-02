// The list of open games. We have no server of our own, so a phone that runs a room also answers to one of a few fixed names
// ("open-0" to "open-15") at the matchmaker every phone already uses. A phone that wants the list asks all of those names at once and
// shows whoever answers. Nothing is stored anywhere: when the last phone leaves a room, nobody answers for it anymore.
import { Post, CODE_LETTERS, CODE_LEN } from './net.js';

const SPOTS = 16, rand = () => Math.random().toString(36).slice(2, 12);
// The passcode itself never goes over the line, only this
const seal = async (pass, salt) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pass}`)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const text = (v, n) => (typeof v === 'string' ? [...v].slice(0, n).join('') : ''), whole = (v, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : a);

// The host's side. io: { info() -> what everybody may see, code(), pass() }
export class Listing {
  constructor(io) { this.io = io; this.on = false; this.post = null; this.salt = rand(); this.wrong = []; this.tries = 0; this.spot = Math.floor(Math.random() * SPOTS); }
  set(on) { if (on === this.on) return; this.on = on; clearTimeout(this.t); if (on) { this.tries = 0; this.claim(); } else { this.post?.close(); this.post = null; } }
  claim() {
    const p = this.post = new Post('open-' + this.spot, (from, m) => { if (p === this.post) this.got(from, m); }, (s) => {
      if (p !== this.post || s !== 'taken') return; this.post = null; p.close(); this.spot = (this.spot + 1) % SPOTS; this.t = setTimeout(() => { if (this.on && !this.post) this.claim(); }, ++this.tries % SPOTS ? 120 : 20000); // every spot is taken: the room code still works
    });
  }
  async got(from, m) { const a = m?.q === 'who' ? { a: 'room', x: this.salt, ...this.io.info() } : m?.q === 'pass' ? await this.check(from, m.h) : null; if (a && this.on) this.post?.send(from, a); }
  // Five wrong ones from one phone, or twenty from everybody, and it's a minute's wait
  async check(from, h) { const t = Date.now(); this.wrong = this.wrong.filter((w) => t - w[1] < 60000); if (this.wrong.length >= 20 || this.wrong.filter((w) => w[0] === from).length >= 5) return { a: 'wait' }; if (h === await seal(this.io.pass(), this.salt)) return { a: 'in', code: this.io.code() }; this.wrong.push([from, t]); return { a: 'no' }; }
  refresh() { this.post?.refresh(); }
}

// The side of whoever is looking. on() is called when there's something new to show. state: 'looking' | 'ok' | 'offline'
export class Finder {
  constructor(on) { this.on = on; this.rows = new Map(); this.post = null; this.n = 0; this.state = 'looking'; this.asked = null; }
  start(every) {
    clearInterval(this.tick); this.tick = setInterval(() => this.scan(), every); if (this.post) { this.scan(); return; } this.state = 'looking'; const at = Date.now();
    const p = this.post = new Post('see-' + rand(), (from, m) => { if (p === this.post) this.got(from, m); }, (s) => { if (p !== this.post) return; if (s === 'up') this.scan(); else if (Date.now() - at > 4000 || navigator.onLine === false) { this.state = 'offline'; this.rows.clear(); this.on(); } });
    clearTimeout(this.slow); this.slow = setTimeout(() => { if (p === this.post && !p.up) { this.state = 'offline'; this.on(); } }, 7000);
  }
  stop() { clearInterval(this.tick); clearTimeout(this.slow); clearTimeout(this.end); this.post?.close(); this.post = null; this.rows.clear(); this.state = 'looking'; this.asked?.({ a: 'gone' }); }
  scan() { if (!this.post?.up || document.hidden) return; const n = ++this.n; for (let i = 0; i < SPOTS; i++) this.post.send(Post.full('open-' + i), { q: 'who' }); clearTimeout(this.end); this.end = setTimeout(() => { for (const [k, r] of this.rows) if (n - r.seen >= 2) this.rows.delete(k); this.state = 'ok'; this.on(); }, 2200); }
  got(from, m) {
    if (!m || typeof m !== 'object') return; if (m.a !== 'room') { if (from === this.asking) this.asked?.(m); return; } if (!/open-\d+$/.test(from)) return; const was = this.rows.get(from), code = text(m.code, CODE_LEN), r = { from, seen: this.n, v: text(m.v, 20), id: text(m.r, 20) || from, t: whole(m.t, 0, 1e9), name: text(m.h, 12), char: whole(m.c, 0, 30), game: text(m.g, 10), n: whole(m.n, 0, 6), bots: whole(m.b, 0, 6), full: !!m.f, lock: !!m.l, salt: text(m.x, 20), code: code.length === CODE_LEN && [...code].every((c) => CODE_LETTERS.includes(c)) ? code : '' };
    if (!r.lock && !r.code) return; this.rows.set(from, r); const key = ({ seen, ...q }) => JSON.stringify(q); if (!was || key(was) !== key(r)) this.on();
  }
  // One line for each room, even while it is moving from one phone to another
  get list() { const by = new Map(); for (const r of this.rows.values()) { const o = by.get(r.id); if (!o || r.t > o.t) by.set(r.id, r); } return [...by.values()].sort((a, b) => a.full - b.full || b.n - a.n || (a.id < b.id ? -1 : 1)); }
  // Asks the host for the room's code. Gives { a: 'in', code } or why not: 'no' (wrong), 'wait' (too many tries), 'gone' (nobody answers)
  async knock(r, pass) { if (!this.post) return { a: 'gone' }; const h = await seal(pass, r.salt); return new Promise((ok) => { const done = (m) => { clearTimeout(t); this.asked = null; this.asking = ''; const c = text(m.code, CODE_LEN); ok(m.a === 'in' && !(c.length === CODE_LEN && [...c].every((q) => CODE_LETTERS.includes(q))) ? { a: 'gone' } : { a: m.a, code: c }); }, t = setTimeout(() => done({ a: 'gone' }), 6000); this.asking = r.from; this.asked = done; this.post?.send(r.from, { q: 'pass', h }); }); }
  refresh() { this.post?.refresh(); }
}
