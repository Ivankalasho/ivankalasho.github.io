// What Bones, Last Card and Find the Faker have in common on each phone: everybody along the top in playing order, the big moments, the result of a hand, the score sheet and the money.
import { money } from './poker.js';
import { mk, clamp, and, talk } from './cdom.js';
import { chip, coins } from './chips.js';
import { CHARS } from '../const.js';

export const pts = (n) => (n < 0 ? '−' : '') + Math.abs(n), plus = (n) => (n > 0 ? '+' : '') + pts(n), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const svg = (d, w) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true">${d}</svg>`, BOOK = svg('<path d="M5 3h14v18H5zM8.5 8h7M8.5 12h7M8.5 16h4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>', 24), TALK = svg('<path fill="currentColor" d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6L4.6 21l4.7-2.3c.9.2 1.8.3 2.7.3 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/>', 22);

export class PartyTable {
  // L: the letter this game's messages start with. io: the same as SpadesTable.
  constructor(root, io, L) {
    this.io = io; this.root = root; this.L = L; this.unit = 'hand'; this.active = false; this.m = null; this.els = new Map(); this.log = []; this.drag = null; this.sel = null; this.next = null; this.timers = []; this.busy = false; root.classList.add('ptab');
    root.innerHTML = `<div class="pt-safe"></div><canvas class="pt-felt"></canvas><div class="pt-mid"></div><div class="pt-box"></div><div class="pt-side"></div><div class="pt-hint" role="status"></div><div class="pt-fx"></div><div class="pt-bar"><div class="pt-folk"></div><button class="ico pt-book" aria-label="Score sheet">${BOOK}</button><button class="ico chatb" aria-label="Chat">${TALK}</button><button class="ico pt-menu" aria-label="Menu">II</button></div><div class="pt-pick" hidden></div><div class="pt-over" hidden></div>`;
    for (const n of ['felt', 'mid', 'box', 'hint', 'fx', 'folk', 'pick', 'over']) this[n] = root.querySelector('.pt-' + n); this.probe = root.querySelector('.pt-safe'); root.querySelector('.pt-menu').onclick = () => { io.sfx('tap'); io.menu(); }; root.querySelector('.pt-book').onclick = () => { io.sfx('tap'); this.book(); };
    root.addEventListener('touchend', (e) => { if (e.target.closest('.pt-box > *') && e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('pointerdown', (e) => { if (this.active && this.over.hidden && this.pick.hidden && !this.drag && !e.target.closest('button')) this.down(e); }); root.addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, (e) => this.up(e, n === 'pointercancel')); addEventListener('resize', () => { if (this.active) this.resize(); });
  }
  down() {} move() {} up() {} news() {} clean() {}

  // ------------------------------------------------------------ who is who
  name(i) { return this.m.s[i]?.n || '?'; }
  who(i) { return i === this.m.i ? 'You' : this.name(i); }
  side(i) { return this.m.o.teams ? i % 2 : i; }
  members(k) { const l = this.m.s.map((_, i) => i).filter((i) => this.side(i) === k); return l.includes(this.m.i) ? [this.m.i, ...l.filter((i) => i !== this.m.i)] : l; }
  team(k) { return and(this.members(k).map((i) => this.who(i))); }
  verb(k) { return k === this.mine || this.members(k).length > 1 ? 'win' : 'wins'; }
  get mine() { return this.m.i < 0 ? -1 : this.side(this.m.i); }
  get myTurn() { return this.m.i >= 0 && this.m.turn === this.m.i; }
  get round() { const n = this.m.s.length, a = Math.max(0, this.m.i); return Array.from({ length: n }, (_, q) => (a + q) % n); } // everybody in playing order, you first
  send(o) { this.busy = true; this.io.send({ k: this.L + 'a', run: this.m.run, ...o }); }

  // ------------------------------------------------------------ messages from the host
  msg(m) {
    const L = this.L; if (m.k === L + 'l') { if (m.run !== this.logRun) { this.logRun = m.run; this.log = []; } m.l.forEach((q, i) => { this.log[m.a + i] = q; }); if (!this.over.hidden && this.over.dataset.w === 'book') this.book(); return; }
    if (m.k === L + 'x') { if (this.m && m.run === this.m.run) { this.busy = false; this.next = null; this.io.sfx('bump'); this.io.note(m.why); this.draw(); } return; }
    if (m.k === L + 'end') { if (this.active) { this.io.close(); this.io.end(m); } return; }
    if (m.k !== L + 's' || (this.m && this.m.run === m.run && m.v < this.m.v)) return; const was = this.active && this.m?.run === m.run ? this.m : null; this.m = m; this.busy = false; if (m.run !== this.logRun) { this.logRun = m.run; this.log = []; } if (!was) { this.active = true; this.over.hidden = true; this.io.open(); this.resize(true); this.art(); }
    const fresh = !was || was.g !== m.g || was.n !== m.n; if (fresh) this.fresh(m.ev[0] === 'deal'); const lined = this.next !== null; this.prep(was, m); if (this.myTurn && lined) this.checkNext(); this.draw(); if (!fresh && was.v !== m.v) this.news(was, m, JSON.stringify(was.ev) !== JSON.stringify(m.ev));
    const ended = !!m.rec; if (ended && (fresh || !was.rec)) { clearTimeout(this.wrap); if (was && !fresh && !document.hidden) this.wrap = setTimeout(() => this.result(), this.hold()); else this.result(); }
    if (this.myTurn && (!was || fresh || was.turn !== m.turn) && this.next === null) { this.io.sfx('turn'); this.io.buzz(25); }
  }
  prep() {}
  hold() { return 1500; } // how long to look at the table before the result comes up
  async pictures(s, mini, big) { const st = this.root.style, a = `url(${await s[mini]})`; st.setProperty('--' + mini, a); if (!st.getPropertyValue('--' + big)) st.setProperty('--' + big, a); st.setProperty('--' + big, `url(${await s[big]})`); }
  later(fn, ms) { this.timers.push(setTimeout(() => { if (this.active && this.m) fn(); }, ms)); }
  stop() { this.timers.forEach(clearTimeout); this.timers = []; clearTimeout(this.wrap); }
  wipe() { this.stop(); this.sel = null; this.next = null; this.drag = null; this.auto = false; this.pick.hidden = true; for (const e of this.els.values()) e.remove(); this.els.clear(); this.fx.textContent = ''; this.clean(); }
  fresh(deal) { this.wipe(); if (this.over.dataset.w !== 'book') this.over.hidden = true; this.deal = deal; if (deal) this.io.sfx('deal'); }
  recast() { if (!this.m) return; const w = !this.over.hidden && this.over.dataset.w; if (w === 'result') this.result(true); else if (w === 'book') this.book(); this.draw(); } // somebody else is the host now
  close() { this.active = false; this.m = null; this.over.hidden = true; this.wipe(); }
  resize(first) { this.cover(innerWidth, innerHeight, devicePixelRatio || 1); if (!first) { this.draw(true); if (!this.over.hidden) ({ book: () => this.book(), result: () => this.result(true) })[this.over.dataset.w]?.(); } }
  // The safe part of the screen, and the bar at the top
  frame() { const s = getComputedStyle(this.probe), px = (k) => parseFloat(s[k]) || 0, W = innerWidth, H = innerHeight, l = Math.max(10, px('paddingLeft') + 4), r = W - Math.max(10, px('paddingRight') + 4), t = Math.max(H < 345 ? 7 : 11, px('paddingTop') + 4), b = H - Math.max(8, px('paddingBottom') - 7), bar = clamp(H * 0.14, 42, 60); for (const [k, v] of Object.entries({ bar, l, r: W - r, t })) this.root.style.setProperty('--' + k, v + 'px'); return { W, H, l, r, t, b, bar }; }

  // ------------------------------------------------------------ everybody along the top
  drawFolk() {
    const m = this.m, l = this.round, key = l.map((i) => [i, m.s[i].n, m.s[i].c, m.s[i].p]).join() + m.i; if (this.folk.dataset.k !== key) { this.folk.dataset.k = key; this.folk.textContent = ''; for (const i of l) { const d = mk('div', 'pf'), cv = mk('canvas'), q = mk('span', 'pfn'); d.dataset.i = i; d.classList.toggle('me', i === m.i); cv.dataset.who = m.s[i].p; if (i !== m.i) cv.dataset.hit = m.s[i].p; d.style.setProperty('--c', CHARS[m.s[i].c].color); this.io.bust(cv, m.s[i].c); q.append(mk('i'), mk('b')); d.append(cv, mk('b', '', this.who(i)), q, mk('strong')); this.folk.append(d); } this.folk.classList.toggle('six', l.length > 4); } this.folk.style.setProperty('--n', l.length);
    for (const d of this.folk.children) { const i = +d.dataset.i, s = m.s[i], q = d.querySelector('.pfn b'), n = String(s.k); d.classList.toggle('on', m.turn === i); d.classList.toggle('off', s.g); d.classList.toggle('few', s.k === 1 && !m.rec); d.dataset.side = m.o.teams ? this.side(i) : ''; if (q.textContent !== n) q.textContent = n; const v = d.querySelector('strong'), t = m.o.target ? pts(m.t[this.side(i)]) : ''; if (v.textContent !== t) v.textContent = t; d.setAttribute('aria-label', `${this.who(i)}: ${s.k} left${m.o.target ? `, ${t} points` : ''}`); }
  }
  chipOf(i) { return this.folk.querySelector(`[data-i="${i}"]`); }
  spot(i) { const r = this.chipOf(i)?.querySelector('canvas').getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: 0 }; }
  seat(pid) { const i = this.m ? this.m.s.findIndex((s) => s.p === pid) : -1, e = i < 0 ? null : this.chipOf(i)?.getBoundingClientRect(); return e ? { x: e.left + e.width / 2, y: e.top + e.height / 2, b: e.bottom, l: e.left } : null; }
  hop(i) { const e = this.chipOf(i); if (!e) return; e.classList.remove('hop'); void e.offsetWidth; e.classList.add('hop'); }

  // ------------------------------------------------------------ big moments
  banner(t, sub, ms = 1900) { this.fx.querySelectorAll('.ban').forEach((e) => e.remove()); const d = mk('div', 'ban'); d.append(mk('b', '', t), mk('span', '', sub)); this.fx.append(d); setTimeout(() => d.remove(), ms); }
  // A word under somebody's picture
  bubble(i, t, ms = 1700, cls = '') { const e = this.chipOf(i)?.getBoundingClientRect(); if (!e) return; this.fx.querySelectorAll(`.pt-bub[data-i="${i}"]`).forEach((q) => q.remove()); const d = mk('div', 'pt-bub ' + cls, t); d.dataset.i = i; this.fx.append(d); const w = d.offsetWidth; d.style.left = clamp(e.left + e.width / 2 - w / 2, this.pos.l, this.pos.r - w) + 'px'; d.style.top = e.bottom + 7 + 'px'; d.style.setProperty('--a', e.left + e.width / 2 - clamp(e.left + e.width / 2 - w / 2, this.pos.l, this.pos.r - w) + 'px'); setTimeout(() => d.remove(), ms); }
  pop(x, y, t, cls = '') { const d = mk('div', 'pt-pop ' + cls, t); d.style.left = x + 'px'; d.style.top = y + 'px'; this.fx.append(d); setTimeout(() => d.remove(), 1500); }
  // Little face-down pieces going from one place to another
  fly(cls, from, to, n = 1, w = 34, pose = '') { for (let i = 0; i < Math.min(n, 8); i++) { const e = mk('div', cls); if (pose) e.style.backgroundPosition = pose; e.style.width = w + 'px'; this.fx.append(e); try { e.animate([{ transform: `translate(${from.x}px,${from.y}px) translate(-50%,-50%)`, opacity: 1 }, { transform: `translate(${to.x}px,${to.y}px) translate(-50%,-50%) scale(.6) rotate(${i % 2 ? 40 : -40}deg)`, opacity: 0.2 }], { duration: 420, delay: i * 90, easing: 'cubic-bezier(.3,.1,.4,1)', fill: 'both' }); } catch { /* older phones skip the flight */ } setTimeout(() => e.remove(), 460 + i * 90); } }

  // ------------------------------------------------------------ after a hand
  sheetBase(w, title) { const O = this.over, card = mk('div', 'card sc'), x = mk('button', 'x', '×'); O.dataset.w = w; O.textContent = ''; x.setAttribute('aria-label', 'Close'); x.onclick = () => { this.io.sfx('tap'); O.hidden = true; if (w === 'book' && this.m.rec) this.result(true); }; if (w === 'book') card.append(x); else if (w === 'result') card.append(talk()); card.append(mk('h2', '', title)); O.append(card); O.hidden = false; return card; }
  button(t, cls, fn) { const e = mk('button', 'btn small ' + cls, t); e.onclick = () => { this.io.sfx('tap'); fn(); }; return e; }
  result(quiet) {
    const m = this.m, rec = m?.rec; if (!rec) return; if (this.over.dataset.w === 'book' && !this.over.hidden) return; const me = this.mine, over = rec.win >= 0, won = rec.k === me && me >= 0, host = !!this.io.host(), order = rec.r.map((_, k) => k).sort((a, b) => (b === rec.k) - (a === rec.k) || rec.r[b][2] - rec.r[a][2]), [title, sub] = this.story(rec, over), card = this.sheetBase('result', title); card.classList.add('pt-res'); card.classList.toggle('win', won); if (sub) card.append(mk('p', 'pt-say', sub));
    if (!quiet) { this.io.sfx(over ? (won || me < 0 ? 'win' : 'lose') : won ? 'goal' : 'item'); if (over && won) this.io.buzz([60, 40, 60, 40, 160]); }
    const g = mk('div', 'pt-cols'); g.style.setProperty('--n', order.length); for (const k of order) { const [got, end, score] = rec.r[k], d = mk('div', 'pt-col' + (k === me ? ' me' : '') + (k === rec.k ? ' top' : '')), hd = mk('div', 'pt-hd'); for (const i of this.members(k)) { const cv = mk('canvas'); this.io.bust(cv, m.s[i].c); cv.style.setProperty('--c', CHARS[m.s[i].c].color); hd.append(cv); } hd.append(mk('b', '', this.team(k))); d.append(hd); for (const [t, v, w] of this.lines(got, end, k, rec)) { const p = mk('p'), s = mk('span', '', t); if (w >= 0) { const cv = mk('canvas'); this.io.bust(cv, m.s[w].c); cv.style.setProperty('--c', CHARS[m.s[w].c].color); cv.setAttribute('aria-label', this.name(w)); cv.setAttribute('role', 'img'); s.append(cv); } p.append(s, mk('em', '', v)); d.append(p); } const left = this.members(k).filter((i) => rec.hands[i].length); if (left.length) { const h = mk('div', 'pt-left'); left.forEach((i, n) => { if (n) h.append(mk('i', 'pt-gap')); for (const id of rec.hands[i]) h.append(this.tiny(id)); }); d.append(h); } if (m.o.target) { const f = mk('div', 'pt-ft'), bar = mk('div', 'pt-bar2'), i = mk('i'); f.append(mk('strong', '', pts(score)), over ? (m.o.bet ? this.paid(k) : '') : mk('small', '', `of ${m.o.target}`)); i.style.width = clamp((score / m.o.target) * 100, 0, 100) + '%'; bar.append(i); d.append(f, bar); } else if (over && m.o.bet) { const f = mk('div', 'pt-ft'); f.append(this.paid(k)); d.append(f); } g.append(d); } card.append(g);
    if (over && m.o.bet && !quiet) this.later(() => this.chips(), 350);
    const f = mk('div', 'gobar'); f.append(mk('span', 'cwait', host ? '' : over ? 'Waiting for the host…' : this.unit === 'hand' ? 'Waiting for the host to deal…' : 'Waiting for the host…'), this.button(host && over ? 'Scores' : 'Score sheet', 'ghost', () => this.book())); if (host && over) f.append(this.button('End the night', 'ghost', () => this.stopNight()), this.button('Change setup', 'ghost', () => this.io.setup())); if (host) { const n = this.button(over ? 'Next game' : `Next ${this.unit}`, 'gold', () => { const cm = this.io.host()?.cm, no = over ? cm?.again() : cm?.next(); if (no) this.io.note(no); }); n.classList.add('pt-next'); f.append(n); } card.append(f);
  }
  // What the game cost or paid each person on this side
  paid(k) { const m = this.m, q = this.log.filter((x) => x?.end === m.g).pop(), l = this.members(k), v = q?.d.find((x) => x[0] === m.s[l[0]].f)?.[1] || 0; return mk('b', 'pt-paid ' + (v < 0 ? 'dn' : 'up'), money(v, true) + (l.length > 1 ? ' each' : '')); }
  chips() { const p = this.over.querySelector('.pt-col.top')?.getBoundingClientRect(); if (!p) return; this.io.sfx('chips'); coins(this.m.o.bet * 2).concat(coins(this.m.o.bet)).slice(0, 9).forEach((v, i) => { const e = chip(v, 'flych'); this.over.append(e); const x = p.left + p.width * Math.random(), y = p.top + p.height / 2; try { e.animate([{ transform: `translate(${x}px,${this.pos.H + 40}px) rotate(0)`, opacity: 1 }, { transform: `translate(${x}px,${y - 40}px) rotate(300deg)`, opacity: 1, offset: 0.7 }, { transform: `translate(${x}px,${y}px) rotate(360deg)`, opacity: 0 }], { duration: 850, delay: i * 60, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'backwards' }).onfinish = () => e.remove(); } catch { e.remove(); } setTimeout(() => e.remove(), 2200); }); }
  // Every hand of this game, then every game of the night and the money
  book() {
    const m = this.m, card = this.sheetBase('book', 'Score sheet'), wrap = mk('div', 'tw'), n = m.t.length, first = Math.max(0, this.mine), order = Array.from({ length: n }, (_, q) => (first + q) % n), row = (T, h, l, cls = '') => { const tr = mk('tr', cls); tr.append(mk('td', '', h)); for (const c of l) { const td = mk('td'); td.append(...(Array.isArray(c) ? c : [c])); tr.append(td); } T.append(tr); };
    const head = (T, l) => { const th = mk('thead'), tr = mk('tr'); tr.append(mk('th')); for (const [names, chars, me] of l) { const c = mk('th', me ? 'me' : ''), w = mk('span', 'fs'); for (const q of chars) { const cv = mk('canvas'); this.io.bust(cv, q); cv.style.setProperty('--c', CHARS[q].color); w.append(cv); } c.append(w, mk('b', '', names)); tr.append(c); } th.append(tr); T.append(th); }, num = (v, f = plus) => mk('b', v < 0 ? 'dn' : v > 0 ? 'up' : '', f(v));
    const T = mk('table'), B = mk('tbody'), F = mk('tfoot'); head(T, order.map((k) => [this.team(k), this.members(k).map((i) => m.s[i].c), k === this.mine])); const hands = this.log.filter((q) => q?.r && q.g === m.g); for (const q of hands) row(B, `${this.unit === 'hand' ? 'Hand' : 'Round'} ${q.n}`, order.map((k) => { const v = q.r[k][0] + q.r[k][1]; return v ? num(v) : '0'; })); if (!hands.length) { const tr = mk('tr'), td = mk('td', 'none', `The first ${this.unit} isn't finished yet.`); td.colSpan = n + 1; tr.append(td); B.append(tr); } row(F, 'Score', order.map((k) => mk('b', '', pts(m.t[k]))), 'big'); T.append(B, F); wrap.append(T);
    const games = this.log.filter((q) => q?.end); if (m.o.bet || games.length) { const L = mk('table', 'night'), b2 = mk('tbody'), f2 = mk('tfoot'), cash = m.o.bet > 0 || m.folk.some((f) => f[2]), mine = m.s[m.i]?.f, ids = [...new Set([...m.s.map((s) => s.f), ...games.flatMap((q) => q.d.map((x) => x[0]))])]; head(L, ids.map((f) => [f === mine ? 'You' : m.folk[f][0], [m.folk[f][1]], f === mine])); for (const q of games) row(b2, `Game ${q.end}`, ids.map((f) => { const d = q.d.find((x) => x[0] === f); return !d ? '' : cash ? num(d[1], (v) => money(v, true)) : q.win.includes(f) ? 'Won' : ''; })); row(f2, cash ? 'Up or down' : 'Games won', ids.map((f) => (cash ? num(m.folk[f][2], (v) => money(v, true)) : String(m.folk[f][3]))), 'big'); L.append(b2, f2); wrap.append(mk('h3', '', cash ? `Tonight's money, ${money(m.o.bet)} a game` : 'Tonight'), L); }
    card.append(wrap, mk('p', 'pt-foot', this.rule()));
  }
  stopNight() { const m = this.m, any = this.log.some((q) => q?.end), card = this.sheetBase('stop', 'End the night?'); card.classList.add('owe'); card.append(mk('p', '', `${m.ph !== 'over' ? 'This game isn\'t finished, so it won\'t count. ' : ''}${any ? 'Everybody sees how the night went.' : 'You all go back to the lobby.'}`)); const r = mk('div', 'row'); r.append(this.button('Keep playing', 'ghost', () => { this.over.hidden = true; if (this.m.rec) this.result(true); }), this.button('End the night', '', () => { this.over.hidden = true; this.io.host()?.cm?.finish(); })); card.append(r); }
}
