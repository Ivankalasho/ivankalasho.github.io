// Spades on each phone: say what you have, make the count, play your cards, and watch the score.
import { suit } from './rules.js';
import { money } from './poker.js';
import { legal, whyNot, winning, isSpade, sayIt, NIL, BLIND, NIL_PTS, SUIT_NAMES } from './spades.js';
import { deckSheets, place, drawFelt } from './cart.js';
import { mk, clamp, AR, and, putCard, talk } from './cdom.js';
import { chip, coins } from './chips.js';
import { GRADES } from './levels.js';
import { CHARS } from '../const.js';

const SYM = ['♠', '♥', '♣', '♦'].map((s) => s + '\uFE0E'), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, pts = (n) => (n < 0 ? '−' : '') + Math.abs(n), plus = (n) => (n > 0 ? '+' : '') + pts(n);

export class SpadesTable {
  // io: the same as PusoyTable, plus setup(): the host picks teams and score for the next game
  constructor(root, io) {
    this.io = io; this.root = root; this.active = false; this.m = null; this.els = new Map(); this.log = []; this.drag = null; this.sel = null; this.next = null; this.quiet = 0; this.timers = []; this.pk = { n: null, m: 0, nil: false };
    const q = (s) => root.querySelector(s); for (const n of ['felt', 'cards', 'fx', 'sides', 'pods', 'call', 'hint', 'over', 'last', 'peek']) this[n] = q('#sp-' + n); this.box = this.cards; this.probe = q('#sp-safe');
    q('#sp-menu').onclick = () => { io.sfx('tap'); io.menu(); }; q('#sp-book').onclick = this.sides.onclick = () => { io.sfx('tap'); this.book(); }; this.last.onclick = () => { io.sfx('tap'); this.showLast(); };
    root.addEventListener('touchend', (e) => { if (e.target.closest('.cd') && e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('pointerdown', (e) => this.down(e)); root.addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, (e) => this.up(e, n === 'pointercancel')); addEventListener('resize', () => { if (this.active) this.resize(); });
  }

  // ------------------------------------------------------------ who is who
  name(i) { return this.m.s[i]?.n || '?'; }
  who(i) { return i === this.m.i ? 'You' : this.name(i); }
  mate(i) { return this.m.o.teams ? (i + 2) % 4 : -1; }
  side(i) { return this.m.o.teams ? i % 2 : i; }
  members(k) { const l = this.m.o.teams ? [k, k + 2] : [k]; return l.includes(this.m.i) ? [this.m.i, ...l.filter((i) => i !== this.m.i)] : l; }
  team(k) { return and(this.members(k).map((i) => this.who(i))); }
  get mine() { return this.m.i < 0 ? -1 : this.side(this.m.i); }
  caller(i) { const k = (i - this.m.d + 4) % 4; return !this.m.o.teams || k === 0 || k === 3; }
  got(k) { return this.members(k).reduce((a, i) => a + (this.m.s[i].nil ? 0 : this.m.s[i].w), 0); }
  get myTurn() { return this.m.i >= 0 && this.m.turn === this.m.i; }

  // ------------------------------------------------------------ messages from the host
  msg(m) {
    if (m.k === 'Sl') { if (m.run !== this.logRun) { this.logRun = m.run; this.log = []; } m.l.forEach((q, i) => { this.log[m.a + i] = q; }); if (!this.over.hidden && this.over.dataset.w === 'book') this.book(); return; }
    if (m.k === 'Sx') { if (this.m && m.run === this.m.run) { this.busy = false; this.next = null; this.io.sfx('bump'); this.io.note(m.why); this.draw(); } return; }
    if (m.k === 'Send') { if (this.active) { this.io.close(); this.io.end(m); } return; }
    if (m.k !== 'Ss' || (this.m && this.m.run === m.run && m.v < this.m.v)) return;
    const was = this.active && this.m?.run === m.run ? this.m : null; this.m = m; this.busy = false; if (m.run !== this.logRun) { this.logRun = m.run; this.log = []; } if (!was) { this.active = true; this.over.hidden = true; this.io.open(); this.resize(true); deckSheets().then((s) => { for (const k of ['big', 'mini']) this.root.style.setProperty('--' + k, `url(${s[k]})`); }); }
    const fresh = !was || was.g !== m.g || was.n !== m.n; if (fresh) this.fresh(!!was || (m.n === 1 && !m.trick.length)); const lined = this.next !== null; this.checkNext(); this.draw(); if (was && was.o.skill !== m.o.skill && m.s.some((s) => s.b && !s.g) && !this.io.covered?.()) this.io.note(`The computers are on ${GRADES[m.o.skill]} now.`); if (!fresh) this.news(was, m); const ended = m.ph === 'hand' || m.ph === 'over';
    if (ended && (fresh || was.ph !== m.ph)) { clearTimeout(this.wrap); if (was && !fresh && !document.hidden) this.wrap = setTimeout(() => this.result(), 950); else this.result(); }
    if (this.myTurn && !(was && was.turn === m.turn && was.ph === m.ph && was.ask === m.ask && !fresh)) { if (!lined || this.next === null) { this.io.sfx('turn'); this.io.buzz(25); } if (m.ph === 'play' && m.h.length === 1) this.later(() => { if (this.myTurn && this.m.h.length === 1) this.play(this.m.h[0]); }, 650); } // the last card plays itself
  }
  later(fn, ms) { this.timers.push(setTimeout(() => { if (this.active && this.m) fn(); }, ms)); }
  fresh(deal) { this.stop(); this.sel = null; this.next = null; this.auto = false; this.drag = null; this.pk = { n: null, m: 0, nil: false }; for (const e of this.els.values()) e.remove(); this.els.clear(); this.fx.textContent = ''; this.peek.hidden = true; if (this.over.dataset.w !== 'book') this.over.hidden = true; this.deal = deal && this.m.ph === 'call'; if (this.deal) this.io.sfx('deal'); }
  stop() { this.timers.forEach(clearTimeout); this.timers = []; clearTimeout(this.wrap); }
  recast() { if (!this.m) return; const w = !this.over.hidden && this.over.dataset.w; if (w === 'result') this.result(true); else if (w === 'book') this.book(); this.draw(); } // somebody else is the host now
  close() { this.active = false; this.m = null; this.stop(); this.next = null; this.auto = false; this.over.hidden = true; for (const e of this.els.values()) e.remove(); this.els.clear(); this.fx.textContent = ''; }
  // What changed since the last message, for the sounds and the big moments
  news(was, m) {
    m.s.forEach((s, i) => { if (was.s[i].say || !s.say) return; if (s.nil) { this.io.sfx('power'); this.banner(s.nil === BLIND ? 'Blind nil!' : 'Nil!', `${this.who(i)} ${i === m.i ? 'say you' : 'says they'} won't win a single one`); } else this.io.sfx('item'); });
    m.t.forEach((t, k) => { if (was.t[k].call === null && t.call) this.later(() => this.stamp(k, t.call), m.s.some((s, i) => s.nil && !was.s[i].say && s.say) ? 1500 : 0); });
    if (m.trick.length > was.trick.length) { const [, c] = m.trick[m.trick.length - 1], cut = isSpade(c) && !isSpade(m.trick[0][1]); this.io.sfx(cut ? 'slam' : 'slap'); if (cut) { this.io.buzz([20, 20, 40]); this.later(() => this.burst(), 180); } if (!was.br && m.br) this.later(() => this.banner('Spades are open!', 'From now on anybody can lead one', 1400), 260); if (this.sel === c) this.sel = null; }
    m.s.forEach((s, i) => { if (s.w <= was.s[i].w) return; const k = this.side(i), t = m.t[k]; this.io.sfx(k === this.mine ? 'coin' : 'card'); if (s.nil && s.w === 1) { this.io.sfx('bosshit'); this.banner('Nil is busted!', `${this.who(i)} won one`); } else if (!s.nil && t.call && this.got(k) === t.call) { this.io.sfx('checkpoint'); this.pop(k); if (k === this.mine) this.io.buzz([30, 30, 60]); } });
  }

  // ------------------------------------------------------------ where everything goes
  resize(first) { const w = innerWidth, h = innerHeight; drawFelt(this.felt, w, h, devicePixelRatio || 1); if (!first) { this.draw(true); if (!this.over.hidden) ({ book: () => this.book(), result: () => this.result(true) })[this.over.dataset.w]?.(); } }
  measure() {
    const s = getComputedStyle(this.probe), px = (k) => parseFloat(s[k]) || 0, W = innerWidth, H = innerHeight, l = Math.max(10, px('paddingLeft') + 4), r = W - Math.max(10, px('paddingRight') + 4), t = Math.max(H < 345 ? 8 : 12, px('paddingTop') + 4), b = H - Math.max(6, px('paddingBottom') - 7), bar = clamp(H * 0.135, 40, 64);
    const y0 = t + bar + 6, cw = clamp(Math.min(H * 0.215, (r - l) * 0.128), 54, 128), ch = cw * AR, hy = b - ch * (H < 345 ? 0.86 : 0.92), step = Math.min(cw * 0.74, (r - l - cw) / 12), y1 = hy - 12, rh = y1 - y0, tw = Math.min((rh * 0.64) / AR, 118), dx = tw * 1.06, dy = Math.max(4, (rh - tw * AR) / 2 - 2), cx = (l + r) / 2, cy = y0 + rh / 2;
    for (const [k, v] of Object.entries({ bar, l, r: W - r, t, y0, rh, hy: H - hy, tw, dx })) this.root.style.setProperty('--' + k, v + 'px'); return { W, H, l, r, t, b, bar, y0, y1, rh, cw, ch, hy, step, tw, dx, dy, cx, cy };
  }
  rel(i) { return (i - Math.max(0, this.m.i) + 4) % 4; } // 0 is you, then around to the left
  seatAt(i) { const P = this.pos, k = this.rel(i); return [{ x: P.cx, y: P.H + 20 }, { x: P.l + 30, y: P.cy }, { x: P.cx, y: P.y0 - 20 }, { x: P.r - 30, y: P.cy }][k]; }
  trickSpot(i) { const P = this.pos, k = this.rel(i), h = P.tw * AR; return { x: P.cx - P.tw / 2 + [0, -P.dx, 0, P.dx][k], y: P.cy - h / 2 + [P.dy, 0, -P.dy, 0][k], rot: [1.5, -4, -2, 4][k] }; }
  draw(jump) {
    const m = this.m; if (!this.active || !m) return; const P = this.pos = this.measure(); this.kept = new Set(); this.root.classList.toggle('jump', !!jump); this.root.classList.toggle('mine', this.myTurn && m.ph === 'play'); this.drawSides(); this.drawPods(); this.drawHand(P, m); this.drawTrick(P, m); this.drawCall(P, m); this.drawHint(P, m);
    for (const [k, e] of this.els) if (!this.kept.has(k)) { this.els.delete(k); if (!jump && m.last?.some((q) => q[1] === k)) { const to = this.seatAt(m.lb); e.classList.add('fly'); e.style.zIndex = 60; e.style.transform = `translate3d(${to.x - P.tw / 2}px,${to.y - (P.tw * AR) / 2}px,0) scale(.35)`; e.style.opacity = 0; setTimeout(() => e.remove(), 420); } else e.remove(); }
    this.deal = false; if (jump) requestAnimationFrame(() => this.root.classList.remove('jump'));
  }
  put(...a) { return putCard(this, ...a); }

  // The score boxes at the top: what each side called and how many they have so far
  drawSides() {
    const m = this.m, first = Math.max(0, this.mine), n = m.t.length, order = Array.from({ length: n }, (_, q) => (first + q) % n), left = m.h.length || Math.max(...m.s.map((s) => s.k)); if (this.sides.children.length !== n) { this.sides.textContent = ''; for (let q = 0; q < n; q++) { const d = mk('button', 'sd'); d.append(mk('b'), mk('strong'), mk('span', 'pips'), mk('small')); this.sides.append(d); } } this.sides.classList.toggle('solo', n > 2);
    order.forEach((k, q) => {
      const d = this.sides.children[q], t = m.t[k], got = this.got(k), key = JSON.stringify([this.team(k), t, got, m.ph, left, this.members(k).map((i) => m.s[i].nil)]); d.dataset.side = k; d.classList.toggle('us', k === this.mine); if (d.dataset.k === key) return; d.dataset.k = key; const [b, st, pi, sm] = d.children; b.textContent = this.team(k); st.textContent = pts(t.s); d.classList.toggle('low', t.s < 0);
      const called = t.call !== null, made = called && t.call > 0 && got >= t.call, sunk = called && !made && t.call > got + left; d.classList.toggle('made', made); d.classList.toggle('sunk', sunk); pi.textContent = ''; if (called) { for (let i = 0; i < t.call; i++) pi.append(mk('i', i < got ? 'on' : '')); for (let i = t.call; i < got; i++) pi.append(mk('i', 'x')); }
      sm.textContent = !called ? '' : t.call ? `${got} of ${t.call}` : 'Nil'; if (m.o.bags && t.b) sm.append(mk('em', t.b >= m.o.bagAt - 2 ? 'hot' : '', `${t.b}/${m.o.bagAt} bags`)); d.setAttribute('aria-label', `${this.team(k)}: ${t.s} points${called ? `, called ${t.call}, won ${got}` : ''}`);
    });
  }
  // Everybody else around the table
  drawPods() {
    const m = this.m, list = m.s.map((_, i) => i).filter((i) => i !== m.i && (m.i >= 0 || this.rel(i) || true)), key = list.map((i) => [m.s[i].n, m.s[i].c, m.s[i].p]).join() + m.i; if (this.pods.dataset.k !== key) { this.pods.dataset.k = key; this.pods.textContent = ''; for (const i of list) { const d = mk('div', 'pd p' + this.rel(i)), cv = mk('canvas'); d.dataset.i = i; cv.dataset.who = d.dataset.hit = m.s[i].p; d.style.setProperty('--c', CHARS[m.s[i].c].color); this.io.bust(cv, m.s[i].c); d.append(cv, mk('b', '', m.s[i].n), mk('em'), mk('div', 'bub')); this.pods.append(d); } }
    for (const d of this.pods.children) { const i = +d.dataset.i, s = m.s[i], em = d.querySelector('em'), bub = d.querySelector('.bub'); d.classList.toggle('on', m.turn === i); d.classList.toggle('off', s.g); d.classList.toggle('pal', i === this.mate(m.i) && m.i >= 0); em.className = s.nil ? (s.w ? 'bust' : 'nil') : ''; em.textContent = m.ph === 'call' ? '' : s.nil ? (s.w ? `Nil ✗ ${s.w}` : 'Nil') : m.o.teams ? `Won ${s.w}` : `${s.w} of ${m.t[i].call}`; const say = m.ph === 'call' && s.say ? this.said(i) : ''; if (bub.textContent !== say) { bub.textContent = say; bub.classList.remove('in'); void bub.offsetWidth; if (say) bub.classList.add('in'); } }
  }
  said(i) { const m = this.m, s = m.s[i], nil = s.nil === BLIND ? 'Blind nil' : 'Nil'; if (!this.caller(i) || !m.o.teams) return s.nil ? nil + '!' : this.caller(i) ? `${s.say[0]}` : sayIt(...s.say); return s.nil ? (s.say[0] ? `${nil}, and we call ${s.say[0]}` : nil + '!') : `We call ${s.say[0]}`; }
  drawHand(P, m) {
    if (m.ask) { for (let i = 0; i < 13; i++) this.put('b' + i, null, P.cx - (P.cw + P.step * 12) / 2 + i * P.step, P.hy, P.cw, 100 + i, { cls: 'h', src: this.deal ? { x: P.W / 2, y: -60 } : null, delay: this.deal ? i * 40 : 0 }); return; }
    const n = m.h.length, w = P.cw + P.step * (n - 1), x0 = P.cx - w / 2, ok = this.myTurn && m.ph === 'play' ? legal(m.h, m.trick, m.br) : null; if (!m.h.includes(this.sel)) this.sel = null;
    m.h.forEach((c, i) => { const nx = this.next === c, up = this.sel === c || nx, lift = up ? Math.min(26, P.ch * 0.2) : ok && ok.includes(c) && ok.length < n ? 7 : 0; this.put(c, c, x0 + i * P.step, P.hy - lift, P.cw, 100 + i, { cls: `h${up ? ' up' : ''}${nx ? ' next' : ''}${ok && !ok.includes(c) ? ' no' : ''}`, src: this.deal ? { x: P.W / 2, y: -60 } : null, delay: this.deal ? i * 40 : 0 }); });
  }
  drawTrick(P, m) { const w = m.trick.length ? winning(m.trick)[0] : -1; m.trick.forEach(([i, c]) => { const s = this.trickSpot(i); this.put(c, c, s.x, s.y, P.tw, 20 + [3, 1, 0, 2][this.rel(i)], { src: this.seatAt(i), rot: s.rot, cls: m.tk >= 0 ? (i === m.tk ? 'fit' : 'dim') : i === w && m.trick.length > 1 ? 'lead' : '' }); }); }

  // ------------------------------------------------------------ saying what you have
  drawCall(P, m) {
    const s = m.s[m.i], C = this.call, forced = m.bl && (!this.caller(m.i) || this.mate(m.i) < 0 || m.s[this.mate(m.i)].nil), open = m.ph === 'call' && m.i >= 0 && (m.ask || (this.myTurn && !s.say && !forced)); C.hidden = !open; if (!open) { C.dataset.k = ''; return; } this.fx.querySelectorAll('.ban, .stamp').forEach((e) => e.remove());
    const pal = this.mate(m.i), told = pal >= 0 ? m.s[pal] : null, cal = this.caller(m.i), k = this.pk, key = JSON.stringify([m.ask, m.turn, k, told?.say, told?.nil, m.t.map((t) => t.call), this.busy, P.W, P.H]); if (C.dataset.k === key) return; C.dataset.k = key; C.textContent = ''; const b = (t, cls, fn) => { const e = mk('button', cls, t); e.onclick = () => { this.io.sfx('tap'); fn(); }; return e; }, send = (o) => { this.busy = true; this.io.send({ k: 'Sa', run: m.run, ...o }); this.draw(); };
    const head = mk('div', 'chd'), row = mk('div', 'cnums'), foot = mk('div', 'cft'); C.append(head);
    if (m.ask) { const d = Math.max(...m.t.map((t) => t.s)) - m.t[this.mine].s; head.append(mk('h3', '', 'Go blind nil?'), mk('p', '', `You're ${d} behind. Say you won't win any, before you look: +200 if you do it, −200 if you don't.`)); const y = b('Blind nil', 'btn small ghost', () => send({ a: 'blind' })), n = b('Look at my cards', 'btn small gold', () => send({ a: 'look' })); n.id = 'sp-look'; y.id = 'sp-blind'; y.disabled = n.disabled = !!this.busy; foot.append(y, n); C.append(foot); return; }
    const nil = k.nil || m.bl, both = nil && (!cal || pal < 0 || told?.nil), forMate = cal && nil && pal >= 0, others = m.t.map((t, q) => [t, q]).filter(([t, q]) => q !== this.mine && t.call !== null).map(([t, q]) => `${this.team(q)}: ${[t.call || '', ...this.members(q).filter((i) => m.s[i].say && m.s[i].nil).map((i) => (pal < 0 ? 'nil' : `${this.name(i)} nil`))].filter(Boolean).join(', ')}`).join(' · ');
    head.append(mk('h3', '', both ? 'You\'re going nil' : !cal ? `Tell ${told.n} what you have` : pal < 0 ? 'How many will you win?' : forMate ? `How many will ${told.n} win?` : 'Make the final count')); const p = mk('p'); if (cal && told) p.append(mk('strong', '', `${told.n} ${told.nil ? 'is going nil' : `has: ${sayIt(...told.say).toLowerCase()}`}`), document.createTextNode(told.nil ? '. Count only your own.' : nil ? '. You\'re nil, so count only theirs.' : '. Add yours and call it for the team.')); else p.textContent = !cal ? `How many can you win? ${told.n} makes the final count.` : 'Every one you call is 10 points.'; if (others) p.append(mk('span', 'oth', others)); head.append(p);
    for (let n = cal ? 1 : 0; n <= (cal ? 13 : 10); n++) { const e = b(String(n), k.n === n && !both ? 'on' : '', () => { k.n = n; if (!cal) k.nil = false; this.draw(); }); e.dataset.n = n; e.disabled = both && cal; row.append(e); } C.append(row);
    if (!cal) for (const q of [1, 2]) { const e = b(q === 1 ? '+ a maybe' : '+ 2 maybes', 'cb mb' + (k.m === q && !k.nil ? ' on' : ''), () => { k.m = k.m === q ? 0 : q; k.nil = false; if (k.n === null) k.n = 0; this.draw(); }); e.dataset.m = q; foot.append(e); }
    if (m.o.nil && !m.bl) { const e = b(cal && pal >= 0 ? 'I\'m going nil' : 'Nil', 'cb mb' + (k.nil ? ' on' : ''), () => { k.nil = !k.nil; if (!cal && k.nil) { k.n = null; k.m = 0; } this.draw(); }); e.id = 'sp-nil'; foot.append(e); }
    const ready = both || k.n !== null, go = b(!ready ? 'Pick a number' : both ? 'Say nil!' : !cal ? `Say “${sayIt(k.n, k.m).toLowerCase()}”` : `Call ${k.n}!`, 'btn small gold', () => send(cal ? { a: 'count', n: both ? 0 : k.n, nil: k.nil } : { a: 'tell', n: k.n || 0, m: k.m, nil: k.nil })); go.id = 'sp-say'; go.disabled = !ready || !!this.busy; foot.append(go); C.append(foot);
  }
  drawHint(P, m) {
    let t = '', big = ''; const f = m.trick.length ? suit(m.trick[0][1]) : -1; this.last.hidden = !m.last || !['play', 'took'].includes(m.ph);
    if (m.ph === 'call') { if (this.call.hidden) { const i = m.turn, p = this.mate(i), w = this.name(i); big = m.i < 0 || i !== m.i ? (this.caller(i) ? (p < 0 ? `${w} is counting…` : `${w} is making the final count…`) : `${w} is telling ${p === m.i ? 'you' : this.name(p)}…`) : ''; } }
    else if (m.ph === 'play') { if (!this.myTurn) t = `${this.name(m.turn)}'s turn${m.i < 0 || !m.h.length ? '' : this.next !== null ? '. Yours is ready!' : this.knows ? '' : '. Tap a card to get it ready.'}`; else if (this.busy || this.next !== null) t = ''; else if (this.sel !== null) t = 'Tap it again to play it'; else if (f < 0) t = m.br ? 'Your turn. You lead!' : 'Your turn. You lead! No spades yet.'; else if (m.h.some((c) => suit(c) === f)) t = `Your turn. Play a ${SUIT_NAMES[f].slice(0, -1)}.`; else t = `Your turn. No ${SUIT_NAMES[f]}, so play anything${m.h.some(isSpade) && f ? ', or cut with a spade' : ''}.`; }
    this.hint.textContent = big || t; this.hint.className = big ? 'big' : this.myTurn ? 'me' : '';
  }

  // ------------------------------------------------------------ fingers
  down(e) { if (!this.active || !this.over.hidden || e.target.closest('button') || this.drag) return; const m = this.m, el = e.target.closest('.cd.h'), c = el?.dataset.c !== undefined ? +el.dataset.c : NaN; if (!m.h.includes(c)) { if (!el && this.sel !== null && this.myTurn && m.ph === 'play' && e.clientY < this.pos.y1) this.play(this.sel); return; } this.drag = { id: e.pointerId, c, el, x: e.clientX, y: e.clientY, on: false }; try { this.root.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ } }
  move(e) { const d = this.drag; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.on) { if (Math.hypot(dx, dy) < 12) return; d.on = true; const r = d.el.getBoundingClientRect(); d.ox = r.left - dx; d.oy = r.top - dy; d.el.classList.add('drag'); d.el.style.zIndex = 900; this.io.sfx('card'); } d.el.style.transform = `translate3d(${d.ox + dx}px,${d.oy + dy}px,0) scale(1.06)`; }
  up(e, gone) { const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null; d.el.classList.remove('drag'); if (!this.active || !this.m.h.includes(d.c)) return; if (gone) { this.draw(); return; } if (d.on) { if (d.y - e.clientY > Math.min(60, this.pos.ch * 0.4)) { if (this.waiting) { if (this.next !== d.c) this.lineUp(d.c); } else this.play(d.c); } this.draw(); return; } this.tap(d.c); }
  tap(c) {
    const m = this.m; if (performance.now() < this.quiet) return; if (m.ph === 'call') { this.io.sfx('card'); this.sel = null; return; } if (this.waiting) { this.lineUp(c); return; } if (this.myTurn && m.ph === 'play') { const was = this.next; this.next = null; if (was === c) { this.sel = c; this.io.sfx('tap'); this.draw(); return; } const no = whyNot(c, m.h, m.trick, m.br); if (no) { this.io.sfx('bump'); this.io.note(no); this.sel = null; this.draw(); return; } if (this.sel === c || legal(m.h, m.trick, m.br).length === 1) { this.play(c); return; } }
    this.sel = this.sel === c ? null : c; this.io.sfx('card'); this.draw();
  }
  // Not your turn yet: the card you tap waits, and plays by itself when it's your turn. Tap it again to take it back.
  get waiting() { const m = this.m; return m.i >= 0 && !this.busy && (m.ph === 'took' || (m.ph === 'play' && !this.myTurn)); }
  get mustFollow() { const m = this.m; return m.ph === 'play' && (this.myTurn || (m.trick.length > 0 && !m.trick.some((q) => q[0] === m.i))); }
  lineUp(c) {
    const m = this.m; this.sel = null; if (this.next === c) { this.next = null; this.io.sfx('tap'); this.draw(); return; } const no = this.mustFollow && whyNot(c, m.h, m.trick, m.br); if (no) { this.io.sfx('bump'); this.io.note(no); this.draw(); return; } this.next = c; this.knows = true; this.io.sfx('card'); this.io.buzz(10); this.draw();
  }
  // After every message: is the waiting card still allowed, and is it time?
  checkNext() {
    const m = this.m, c = this.next; if (c === null) return; if (!['play', 'took'].includes(m.ph) || !m.h.includes(c)) { this.next = null; return; } if (!this.mustFollow) return; const no = whyNot(c, m.h, m.trick, m.br); if (no) { this.next = null; this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.io.note(no); return; }
    if (this.myTurn && !this.auto) { this.auto = true; this.later(() => { this.auto = false; if (this.next === null || !this.myTurn || this.m.ph !== 'play' || this.busy) return; const c = this.next; this.next = null; this.quiet = performance.now() + 250; this.play(c); this.draw(); }, 240); }
  }
  play(c) {
    const m = this.m; if (this.busy) return; if (m.ph === 'took') return; if (!this.myTurn || m.ph !== 'play') { this.io.sfx('bump'); if (m.turn >= 0) this.io.note(m.ph === 'call' ? 'Everybody calls first.' : `It's ${this.name(m.turn)}'s turn.`); return; } const no = whyNot(c, m.h, m.trick, m.br); if (no) { this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.io.note(no); return; } this.busy = true; this.sel = c; this.io.send({ k: 'Sa', run: m.run, a: 'play', c }); this.io.buzz(12);
  }

  // ------------------------------------------------------------ big moments
  get calling() { return !this.call.hidden; }
  banner(t, sub, ms = 1900) { if (this.calling) return; this.fx.querySelectorAll('.ban').forEach((e) => e.remove()); const d = mk('div', 'ban'); d.append(mk('b', '', t), mk('span', '', sub)); this.fx.append(d); setTimeout(() => d.remove(), ms); }
  stamp(k, n) { if (this.calling) return; const us = k === this.mine, d = mk('div', 'stamp' + (us ? ' us' : '')); d.append(mk('span', '', `${this.team(k)} call${us || this.members(k).length > 1 ? '' : 's'}`), mk('b', '', n)); this.fx.querySelectorAll('.stamp').forEach((e) => e.remove()); this.fx.append(d); this.io.sfx('slam'); setTimeout(() => d.remove(), 1500); }
  burst() { const P = this.pos, d = mk('div', 'cut'); d.style.left = P.cx + 'px'; d.style.top = P.cy + 'px'; for (let i = 0; i < 12; i++) { const s = mk('i', '', SYM[0]); s.style.setProperty('--a', i * 30 + 'deg'); s.style.setProperty('--d', P.tw * (1.1 + (i % 3) * 0.3) + 'px'); d.append(s); } this.fx.append(d); setTimeout(() => d.remove(), 800); }
  pop(k) { const e = this.sides.querySelector(`[data-side="${k}"]`); if (!e) return; e.classList.remove('hop'); void e.offsetWidth; e.classList.add('hop'); }
  seat(pid) { const i = this.m ? this.m.s.findIndex((s) => s.p === pid) : -1; if (i < 0) return null; const e = (i === this.m.i ? this.sides.firstElementChild : this.pods.querySelector(`[data-i="${i}"]`))?.getBoundingClientRect(); return e ? { x: e.left + e.width / 2, y: e.top + e.height / 2, b: e.bottom, l: e.left } : null; }
  showLast() { const m = this.m; if (!m.last) return; const p = this.peek; clearTimeout(this.pt); if (!p.hidden) { p.hidden = true; return; } p.textContent = ''; for (const [i, c] of m.last) { const d = mk('div', i === m.lb ? 'w' : ''), q = mk('i', 'mc'); q.style.backgroundPosition = place(c); d.append(q, mk('span', '', this.who(i))); p.append(d); } p.hidden = false; this.pt = setTimeout(() => { p.hidden = true; }, 3500); }

  // ------------------------------------------------------------ after a hand
  sheetBase(w, title) { const O = this.over, card = mk('div', 'card sc'), x = mk('button', 'x', '×'); O.dataset.w = w; O.textContent = ''; x.setAttribute('aria-label', 'Close'); x.onclick = () => { this.io.sfx('tap'); const back = w === 'book' && ['hand', 'over'].includes(this.m.ph); O.hidden = true; if (back) this.result(true); }; if (w === 'book') card.append(x); else if (w === 'result') card.append(talk()); card.append(mk('h2', '', title)); O.append(card); O.hidden = false; return card; }
  button(t, cls, fn) { const e = mk('button', 'btn small ' + cls, t); e.onclick = () => { this.io.sfx('tap'); fn(); }; return e; }
  line(q, k, r) { // one line of the score, in words
    const [w, v, who] = q, n = who === undefined ? '' : this.who((this.m.o.teams ? [k, k + 2] : [k])[who]), own = n === 'You' ? 'Your' : n + '\'s'; return [w === 'call' ? `Called ${r.call} and made it` : w === 'set' ? `Called ${r.call} and got set` : w === 'over' ? `${v} extra${this.m.o.bags ? (v === 1 ? ', a bag' : ', in bags') : ''}` : w === 'bags' ? pl(q[2] || this.m.o.bagAt, 'bag') : w === 'nil' ? `${own} ${q[3] === BLIND ? 'blind ' : ''}nil` : `${own} ${q[3] === BLIND ? 'blind ' : ''}nil busted`, v];
  }
  result(quiet) {
    const m = this.m, rec = m?.rec; if (!rec) return; if (this.over.dataset.w === 'book' && !this.over.hidden) return; const me = this.mine, my = me >= 0 ? rec.r[me] : null, over = m.ph === 'over', won = over && rec.win === me, host = !!this.io.host(), sorted = rec.r.map((_, k) => k).sort((a, b) => (over ? rec.r[b].score - rec.r[a].score : (b === me) - (a === me)));
    const set = my?.lines.some((q) => q[0] === 'set' || q[0] === 'bust'), card = this.sheetBase('result', over ? `${this.team(rec.win)} win${won || this.members(rec.win).length > 1 ? '' : 's'}!` : !my ? `Hand ${m.n}` : set ? (my.lines.some((q) => q[0] === 'set') ? 'You got set!' : 'Nil got busted!') : 'You made it!'); card.classList.add('sres'); card.classList.toggle('win', over ? won : !!my && !set);
    if (!quiet) { this.io.sfx(over ? (won || me < 0 ? 'win' : 'lose') : set ? 'lose' : 'goal'); if (over && won) this.io.buzz([60, 40, 60, 40, 160]); }
    if (my && my.score < 0) card.append(mk('p', 'neg owes', `${m.o.teams ? 'Your team is' : 'You\'re'} negative: ${pts(my.score)} points.`));
    const g = mk('div', 'rs'); g.style.setProperty('--n', rec.r.length); for (const k of sorted) { const r = rec.r[k], d = mk('div', 'rk' + (k === me ? ' me' : '') + (over && k === rec.win ? ' top' : '')), hd = mk('div', 'rh'), bar = mk('div', 'rb'), i = mk('i'); for (const q of this.members(k)) { const cv = mk('canvas'); this.io.bust(cv, m.s[q].c); cv.style.setProperty('--c', CHARS[m.s[q].c].color); hd.append(cv); } hd.append(mk('b', '', this.team(k))); d.append(hd); for (const q of r.lines) { const [t, v] = this.line(q, k, r), p = mk('p'); p.append(mk('span', '', t), mk('em', v < 0 ? 'dn' : 'up', plus(v))); d.append(p); } i.style.width = clamp((r.score / m.o.target) * 100, 0, 100) + '%'; bar.append(i); const f = mk('div', 'rf'); f.append(mk('strong', r.score < 0 ? 'neg' : '', pts(r.score)), mk('small', '', m.o.bags ? pl(r.bags, 'bag') : `of ${m.o.target}`)); d.append(f, bar); g.append(d); } card.append(g);
    if (over && m.o.bet) { const p = mk('div', 'paid'); m.s.forEach((s, i) => { const q = this.log.filter((x) => x?.end === m.g).pop(), v = q?.d.find((x) => x[0] === s.f)?.[1] || 0, n = mk('span'); n.append(document.createTextNode(this.who(i) + ' '), mk('b', v < 0 ? 'dn' : 'up', money(v, true))); p.append(n); }); card.append(p); if (!quiet) this.later(() => this.chips(), 350); }
    const f = mk('div', 'gobar'); f.append(mk('span', 'cwait', host ? (over ? '' : `Playing to ${m.o.target}`) : over ? 'Waiting for the host…' : 'Waiting for the host to deal…'), this.button(host && over ? 'Scores' : 'Score sheet', 'ghost', () => this.book())); if (host && over) f.append(this.button('End the night', 'ghost', () => this.stopNight()), this.button(this.m.o.teams ? 'Change teams' : 'Change setup', 'ghost', () => this.io.setup())); if (host) { const n = this.button(over ? 'Next game' : 'Next hand', 'gold', () => { const cm = this.io.host()?.cm, no = over ? cm?.again() : cm?.next(); if (no) this.io.note(no); }); n.id = 'sp-next'; f.append(n); } card.append(f);
  }
  chips() { const p = this.over.querySelector('.paid')?.getBoundingClientRect(); if (!p) return; this.io.sfx('chips'); coins(this.m.o.bet * 2).concat(coins(this.m.o.bet)).slice(0, 9).forEach((v, i) => { const e = chip(v, 'flych'); this.over.append(e); const x = p.left + p.width * Math.random(), y = p.top + p.height / 2; try { e.animate([{ transform: `translate(${x}px,${this.pos.H + 40}px) rotate(0)`, opacity: 1 }, { transform: `translate(${x}px,${y - 40}px) rotate(300deg)`, opacity: 1, offset: 0.7 }, { transform: `translate(${x}px,${y}px) rotate(360deg)`, opacity: 0 }], { duration: 850, delay: i * 60, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'backwards' }).onfinish = () => e.remove(); } catch { e.remove(); } setTimeout(() => e.remove(), 2200); }); }
  // Every hand of this game, then every game of the night and the money
  book() {
    const m = this.m, card = this.sheetBase('book', 'Score sheet'), wrap = mk('div', 'tw'), first = Math.max(0, this.mine), n = m.t.length, order = Array.from({ length: n }, (_, q) => (first + q) % n), row = (T, h, l, cls = '') => { const tr = mk('tr', cls); tr.append(mk('td', '', h)); for (const c of l) { const td = mk('td'); td.append(...(Array.isArray(c) ? c : [c])); tr.append(td); } T.append(tr); return tr; };
    const head = (T, l) => { const th = mk('thead'), tr = mk('tr'); tr.append(mk('th')); for (const [names, chars, me] of l) { const c = mk('th', me ? 'me' : ''), w = mk('span', 'fs'); for (const q of chars) { const cv = mk('canvas'); this.io.bust(cv, q); cv.style.setProperty('--c', CHARS[q].color); w.append(cv); } c.append(w, mk('b', '', names)); tr.append(c); } th.append(tr); T.append(th); }, num = (v, f = plus) => mk('b', v < 0 ? 'dn' : v > 0 ? 'up' : '', f(v));
    const T = mk('table'), B = mk('tbody'), F = mk('tfoot'); head(T, order.map((k) => [this.team(k), this.members(k).map((i) => m.s[i].c), k === this.mine])); const hands = this.log.filter((q) => q?.r && q.g === m.g); for (const q of hands) row(B, `Hand ${q.n}`, order.map((k) => [mk('small', '', q.r[k].call ? `called ${q.r[k].call}, won ${q.r[k].won}` : 'nil'), num(q.r[k].pts)])); if (!hands.length) { const tr = mk('tr'), td = mk('td', 'none', 'The first hand isn\'t finished yet.'); td.colSpan = n + 1; tr.append(td); B.append(tr); }
    row(F, 'Score', order.map((k) => mk('b', m.t[k].s < 0 ? 'dn' : '', pts(m.t[k].s))), 'big'); if (m.o.bags) row(F, 'Bags', order.map((k) => String(m.t[k].b))); T.append(B, F); wrap.append(T);
    const games = this.log.filter((q) => q?.end); if (m.o.bet || games.length) { const L = mk('table', 'night'), b2 = mk('tbody'), f2 = mk('tfoot'), cash = m.o.bet > 0 || m.folk.some((f) => f[2]), ids = [...new Set([...m.s.map((s) => s.f), ...games.flatMap((q) => q.d.map((x) => x[0]))])]; head(L, ids.map((f) => [f === m.s[m.i]?.f ? 'You' : m.folk[f][0], [m.folk[f][1]], f === m.s[m.i]?.f])); for (const q of games) row(b2, `Game ${q.end}`, ids.map((f) => { const d = q.d.find((x) => x[0] === f); return !d ? '' : cash ? num(d[1], (v) => money(v, true)) : q.win.includes(f) ? 'Won' : ''; })); row(f2, cash ? 'Up or down' : 'Games won', ids.map((f) => (cash ? num(m.folk[f][2], (v) => money(v, true)) : String(m.folk[f][3]))), 'big'); L.append(b2, f2); wrap.append(mk('h3', '', cash ? `Tonight's money, ${money(m.o.bet)} a game` : 'Tonight'), L); }
    card.append(wrap, mk('p', 'say2', `Playing to ${m.o.target}. Each one you call is 10 points.${m.o.bags ? ` Every ${pl(m.o.bagAt, 'bag')} costs ${m.o.bagCost}.` : ''}`));
  }
  stopNight() { const m = this.m, open = m.ph !== 'over', any = this.log.some((q) => q?.end), card = this.sheetBase('stop', 'End the night?'); card.classList.add('owe'); card.append(mk('p', '', `${open ? 'This game isn\'t finished, so it won\'t count. ' : ''}${any ? 'Everybody sees how the night went.' : 'You all go back to the lobby.'}`)); const r = mk('div', 'row'); r.append(this.button('Keep playing', 'ghost', () => { this.over.hidden = true; if (['hand', 'over'].includes(this.m.ph)) this.result(true); }), this.button('End the night', '', () => { this.over.hidden = true; this.io.host()?.cm?.finish(); })); card.append(r); }
}
