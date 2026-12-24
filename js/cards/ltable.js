// Last Card on each phone: match the color or the number, call your last card, and catch whoever forgets.
import { type, color, isWild, whyNot, byColor, SKIP, TURN, TWO, FOUR } from './last.js';
import { lastSheets, pic, shape, TONES, NAMES } from './lart.js';
import { drawFelt, place } from './cart.js';
import { PartyTable, pl } from './partable.js';
import { mk, clamp, AR, putCard } from './cdom.js';
import { CHARS } from '../const.js';

const badge = (k, s = 60) => { const cv = mk('canvas'); cv.width = cv.height = s; const c = cv.getContext('2d'); shape(c, k, s / 2, s / 2, s * 0.4, k === 3 ? '#4a2200' : '#fff'); return cv; };
const RING = '<svg viewBox="-100 -100 200 200" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"><path d="M-79 -38A88 88 0 0 1 62 -62"/><path d="M79 38A88 88 0 0 1 -62 62"/></g><path fill="currentColor" d="M84 -40L73 -76L46 -49ZM-84 40L-73 76L-46 49Z"/></svg>';

export class LastTable extends PartyTable {
  constructor(root, io) {
    super(root, io, 'U'); root.classList.add('lc'); this.ring = mk('div', 'lc-ring'); this.ring.innerHTML = RING; this.deck = mk('button', 'lc-deck'); this.deck.append(mk('i', 'cd'), mk('i', 'cd'), mk('i', 'cd'), mk('b')); this.now = mk('div', 'lc-now'); this.mid.append(this.ring, this.deck, this.now); const S = root.querySelector('.pt-side'), b = (cls, fn) => { const e = mk('button', cls); e.hidden = true; e.onclick = fn; S.append(e); return e; };
    this.deck.onclick = () => this.take(); this.shout = b('lc-call', () => this.call()); this.shout.append(mk('b', '', 'Last card!'), mk('span')); this.catch = b('lc-catch', () => this.grab()); this.keep = b('btn small gold lc-keep', () => { io.sfx('tap'); this.act({ a: 'keep' }); }); this.keep.textContent = 'Keep it'; this.quiet = 0; this.said = false;
  }
  art() { this.pictures(lastSheets(), 'mini', 'big'); }
  cover(w, h, d) { drawFelt(this.felt, w, h, d, ['#6d3f9e', '#43206e', '#200b3c']); }
  clean() { this.said = false; this.heap = []; }
  act(o) { if (this.busy) return; this.send(o); this.draw(); }
  why(id) { const m = this.m; return m.drew >= 0 && id !== m.drew ? 'Play the card you just took, or keep it.' : whyNot(id, m.up, m.col, m.pend); }
  get waiting() { const m = this.m; return m.i >= 0 && !this.busy && !m.rec && !(this.myTurn && (m.ph === 'play' || m.ph === 'drew')); }
  get any() { return this.m.h.some((id) => !this.why(id)); }
  prep(was, m) { m.h = [...m.h].sort(byColor); if (was && was.g === m.g && was.n === m.n) { const old = new Set(was.h), add = m.h.filter((id) => !old.has(id)); this.newest = add.length && add.length < m.h.length ? new Set(add) : new Set(); } else this.newest = new Set(); }

  // ------------------------------------------------------------ where everything goes
  measure() {
    const P = this.frame(), { W, H, l, r, t, b, bar } = P, n = this.m.h.length, w = r - l, y0 = t + bar + 6; let cw = clamp(Math.min(H * 0.235, w * 0.135), 54, 124), step = n > 1 ? Math.min(cw * 0.76, (w - cw) / (n - 1)) : 0, rows = 1; if (step < Math.min(27, cw * 0.44) && n > 10) { rows = 2; cw *= 0.88; step = Math.min(cw * 0.76, (w - cw) / (Math.ceil(n / 2) - 1)); }
    const ch = cw * AR, up = rows === 2 ? ch * 0.5 : 0, hy = b - ch * (H < 345 ? 0.92 : 0.97), y1 = hy - up - 16, rh = y1 - y0, tw = Math.min(rh / AR, 104), th = tw * AR, cx = (l + r) / 2, cy = y0 + rh / 2; Object.assign(P, { n, cw, ch, step, rows, up, hy, y0, y1, rh, tw, th, cx, cy, deck: { x: cx - tw * 0.62, y: cy }, top: { x: cx + tw * 0.62, y: cy } }); for (const [k, v] of Object.entries({ hy: H - hy + up, tw, th, y0, rh, cy })) this.root.style.setProperty('--' + k, v + 'px'); return P;
  }
  draw(jump) {
    const m = this.m; if (!this.active || !m) return; const P = this.pos = this.measure(); this.kept = new Set(); this.root.classList.toggle('jump', !!jump); this.root.classList.toggle('mine', this.myTurn && !m.rec && m.ph !== 'take'); this.root.style.setProperty('--col', TONES[m.col][1]); this.root.style.setProperty('--hi', TONES[m.col][0]); this.drawFolk(); this.folk.dataset.dir = m.s.length > 2 ? m.dir : 0; this.folk.querySelectorAll('.pf').forEach((d) => d.classList.toggle('said', m.s[+d.dataset.i].call && m.s[+d.dataset.i].k === 1));
    this.drawHand(P, m); this.drawPile(P, m); this.drawButtons(P, m); this.drawHint(P, m); for (const [k, e] of this.els) if (!this.kept.has(k)) { this.els.delete(k); e.remove(); } this.deal = false; if (jump) requestAnimationFrame(() => this.root.classList.remove('jump'));
  }
  put(...a) { return putCard(this, ...a); }
  drawHand(P, m) {
    if (!m.h.includes(this.sel)) this.sel = null; const act = this.myTurn && !m.rec && ['play', 'drew'].includes(m.ph), per = Math.ceil(P.n / P.rows); let fly = 0;
    m.h.forEach((id, i) => { const back = P.rows === 2 && i < P.n - per, cnt = P.rows === 2 ? (back ? P.n - per : per) : P.n, q = back ? i : P.rows === 2 ? i - (P.n - per) : i, x0 = P.cx - (P.cw + P.step * (cnt - 1)) / 2, nx = this.next?.c === id, up = this.sel === id || nx, ok = act && !this.why(id), fresh = this.newest?.has(id), lift = up ? Math.min(24, P.ch * 0.2) : ok ? 9 : 0, src = this.deal ? { x: P.W / 2, y: -60 } : fresh ? P.deck : null, e = this.put(id, pic(id), x0 + q * P.step, P.hy - (back ? P.up : 0) - lift, P.cw, (back ? 60 : 100) + i, { cls: `h${up ? ' up' : ''}${nx ? ' next' : ''}${act && !ok ? ' no' : ''}${fresh || id === m.drew ? ' new' : ''}`, src, delay: src ? fly++ * (this.deal ? 45 : 80) : 0 }); e.dataset.c = id; });
  }
  // The deck, the pile, the color to match and which way it goes
  drawPile(P, m) {
    const D = this.deck, must = this.myTurn && !m.rec && m.ph === 'play' && !this.busy, need = must && !this.any; D.style.left = P.deck.x - P.tw / 2 + 'px'; D.style.top = P.cy - P.th / 2 + 'px'; D.classList.toggle('need', need || (must && m.pend > 0)); D.lastChild.textContent = m.pend ? `Take ${m.pend}` : must ? 'Take one' : ''; if (must && !m.pend && m.o.till) D.lastChild.textContent = 'Draw'; D.setAttribute('aria-label', m.pend ? `Take ${m.pend} cards` : 'Take a card'); for (const e of D.querySelectorAll('.cd')) e.style.backgroundPosition = place(null);
    this.ring.style.left = P.cx + 'px'; this.ring.style.top = P.cy + 'px'; this.ring.classList.toggle('back', m.dir < 0); if (this.now.dataset.k !== String(m.col)) { this.now.dataset.k = m.col; this.now.textContent = ''; this.now.append(badge(m.col), mk('b', '', NAMES[m.col])); this.now.classList.remove('in'); void this.now.offsetWidth; this.now.classList.add('in'); } this.now.style.left = P.top.x + P.tw / 2 + 8 + 'px'; this.now.style.top = P.cy + 'px';
    if (this.heap[this.heap.length - 1] !== m.up) this.heap.push(m.up); if (this.heap.length > 4) this.heap.shift(); this.heap.forEach((id, i) => { const [e, who, c] = m.ev, last = i === this.heap.length - 1, src = last && e === 'play' && c === id && !this.els.has('t' + id) ? (who === m.i ? { x: P.cx, y: P.hy } : this.spot(who)) : null; this.put('t' + id, pic(id), P.top.x - P.tw / 2, P.cy - P.th / 2, P.tw, 20 + i, { src, rot: last ? ((id * 7) % 9) - 4 : ((id * 13) % 23) - 11, cls: last ? 'lc-top' : 'dim' }); });
  }
  drawButtons(P, m) {
    const two = m.h.length === 2 && !m.s[m.i]?.call, mine = m.risk?.i === m.i && m.i >= 0, soon = two && !m.rec && ((this.myTurn && ['play', 'drew'].includes(m.ph) && this.any) || (this.waiting && this.next !== null)); this.shout.hidden = !(mine || soon); this.shout.classList.toggle('now', mine); this.shout.classList.toggle('done', !mine && this.said); this.shout.lastChild.textContent = mine ? 'Say it, quick!' : this.said ? 'You\'ll say it' : 'Going down to one? Say it';
    const r = m.risk, c = r && r.open && r.i !== m.i && m.i >= 0; this.catch.hidden = !c; if (c) { this.catch.textContent = ''; this.catch.append(mk('b', '', `Catch ${this.name(r.i)}!`), mk('span', '', 'They forgot to say it')); } this.keep.hidden = !(this.myTurn && m.ph === 'drew') || this.busy;
  }
  drawHint(P, m) {
    let t = ''; const u = type(m.up), like = isWild(m.up) ? '' : ` or ${u < 10 ? 'any ' + u : u === SKIP ? 'a skip' : u === TURN ? 'a reverse' : 'a +2'}`; if (m.i < 0) t = 'You\'re watching. You play in the next game.'; else if (m.rec) t = ''; else if (this.busy) t = this.hint.textContent; else if (this.myTurn && m.ph === 'take') t = `You take ${m.pend}`; else if (this.myTurn && m.ph === 'drew') t = 'It fits! Tap it to play it, or keep it.'; else if (this.myTurn && m.pend) t = `Pass it on, or take ${m.pend}`; else if (this.myTurn) t = !this.any ? 'Nothing fits. Tap the deck.' : this.sel !== null ? 'Tap it again to play it' : `Your turn. ${NAMES[m.col]}${like}.`; else if (m.ph === 'take') t = `${this.name(m.turn)} takes ${m.pend}`; else t = this.next ? 'Ready for your turn!' : `${this.name(m.turn)}'s turn${this.knows ? '' : '. Tap a card to get it ready.'}`; this.hint.textContent = t; this.hint.className = 'pt-hint' + (this.myTurn ? ' me' : '');
  }

  // ------------------------------------------------------------ fingers
  down(e) { const el = e.target.closest('.cd.h'), c = el ? +el.dataset.c : NaN; if (!this.m.h.includes(c)) { if (this.sel !== null) { this.sel = null; this.draw(); } return; } this.drag = { id: e.pointerId, c, el, x: e.clientX, y: e.clientY, on: false }; try { this.root.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ } }
  move(e) { const d = this.drag; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.on) { if (Math.hypot(dx, dy) < 12) return; d.on = true; const r = d.el.getBoundingClientRect(); d.ox = r.left - dx; d.oy = r.top - dy; d.el.classList.add('drag'); d.el.style.zIndex = 900; this.io.sfx('card'); } d.el.style.transform = `translate3d(${d.ox + dx}px,${d.oy + dy}px,0) scale(1.06)`; }
  up(e, gone) { const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null; d.el.classList.remove('drag'); if (!this.active || !this.m.h.includes(d.c)) return; if (gone) { this.draw(); return; } if (d.on) { if (d.y - e.clientY > Math.min(60, this.pos.ch * 0.4)) { if (this.waiting) this.lineUp(d.c); else this.play(d.c); } this.draw(); return; } this.tap(d.c); }
  tap(c) {
    const m = this.m; if (performance.now() < this.quiet || m.rec) return; if (this.waiting) { if (this.next?.c === c) { this.next = null; this.said = false; this.io.sfx('tap'); this.draw(); } else this.lineUp(c); return; } if (this.busy) return; const no = this.why(c); if (no) { this.sel = null; this.io.sfx('bump'); this.io.note(no); this.draw(); return; }
    if (this.sel === c || c === m.drew) { this.play(c); return; } this.sel = c; this.io.sfx('card'); this.io.buzz(8); this.draw();
  }
  // What has to be picked before a card can go down: a color for the wild ones, and somebody to trade with
  ask(c, then) { const m = this.m, trade = m.o.swap && type(c) === 7 && m.h.length > 1; if (isWild(c)) this.pickColor(c, (w) => then({ w })); else if (trade && m.s.length === 2) then({ to: 1 - m.i }); else if (trade) this.pickWho((to) => then({ to })); else then({}); }
  // Not your turn yet: the card you tap waits, and plays by itself when it's your turn. Tap it again to take it back.
  lineUp(c) { this.sel = null; this.ask(c, (o) => { if (!this.m.h.includes(c)) return; if (!this.waiting) { this.play(c, o); return; } this.next = { c, ...o }; this.knows = true; this.io.sfx('card'); this.io.buzz(10); this.draw(); }); }
  checkNext() {
    const m = this.m, q = this.next; if (!q) return; if (!m.h.includes(q.c) || m.rec) { this.next = null; return; } if (!['play', 'drew'].includes(m.ph)) return; const no = this.why(q.c); if (no) { this.next = null; this.said = false; this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.io.note(no); return; }
    if (this.auto) return; this.auto = true; this.later(() => { this.auto = false; const n = this.next; if (!n || !this.myTurn || this.busy || this.why(n.c)) return; this.next = null; this.quiet = performance.now() + 250; if (this.said && this.m.h.length === 2) this.io.send({ k: 'Ua', run: this.m.run, a: 'call' }); this.said = false; this.play(n.c, n); }, 300);
  }
  play(c, o) {
    const m = this.m; if (this.busy || m.rec) return; if (!this.myTurn || !['play', 'drew'].includes(m.ph)) { this.io.sfx('bump'); if (m.turn >= 0) this.io.note(`It's ${this.name(m.turn)}'s turn.`); return; } const no = this.why(c); if (no) { this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.io.note(no); this.sel = null; this.draw(); return; }
    if (!o) { this.sel = c; this.draw(); this.ask(c, (q) => this.play(c, q)); return; } this.sel = null; this.said = false; this.send({ a: 'play', c, w: o.w, to: o.to }); this.io.buzz(12); this.draw();
  }
  take() { const m = this.m; if (this.busy || !m || m.rec || m.i < 0) return; if (!this.myTurn) { this.io.sfx('bump'); this.io.note(`It's ${this.name(m.turn)}'s turn.`); return; } if (m.ph === 'drew') { this.io.sfx('bump'); this.io.note('You already took one. Play it, or keep it.'); return; } if (m.ph !== 'play') return; this.sel = null; this.io.buzz(12); this.act({ a: 'draw' }); }
  call() { const m = this.m; if (m.risk?.i === m.i || (this.myTurn && m.h.length === 2)) { this.io.send({ k: 'Ua', run: m.run, a: 'call' }); this.io.buzz([20, 20, 40]); } else { this.said = !this.said; this.io.sfx('tap'); this.draw(); } }
  grab() { const r = this.m.risk; if (r) { this.io.send({ k: 'Ua', run: this.m.run, a: 'catch', w: r.i }); this.io.buzz(20); } }

  // ------------------------------------------------------------ picking a color or a person
  panel(title, cls) { const p = this.pick; p.textContent = ''; const c = mk('div', 'lc-panel ' + cls); c.append(mk('h3', '', title)); p.append(c); p.hidden = false; p.onclick = (e) => { if (e.target === p) { p.hidden = true; this.io.sfx('tap'); this.sel = null; this.draw(); } }; return c; }
  pickColor(c, then) { const box = this.panel(type(c) === FOUR ? 'Wild +4. Pick a color' : 'Pick a color', 'four'), left = this.m.h.filter((id) => id !== c); [0, 1, 2, 3].forEach((k) => { const b = mk('button', 'lc-pc'), n = left.filter((id) => color(id) === k).length; b.dataset.k = k; b.style.setProperty('--a', TONES[k][0]); b.style.setProperty('--b', TONES[k][1]); b.append(badge(k, 90), mk('b', '', NAMES[k]), mk('small', '', n ? `You have ${n}` : 'You have none')); b.onclick = () => { this.pick.hidden = true; this.io.sfx('tap'); then(k); }; box.append(b); }); }
  pickWho(then) { const m = this.m, box = this.panel('Trade hands with who?', 'ppl2'); for (const i of this.round) if (i !== m.i) { const b = mk('button', 'lc-pw'), cv = mk('canvas'); b.dataset.i = i; this.io.bust(cv, m.s[i].c); b.style.setProperty('--c', CHARS[m.s[i].c].color); b.append(cv, mk('b', '', this.name(i)), mk('small', '', pl(m.s[i].k, 'card'))); b.onclick = () => { this.pick.hidden = true; this.io.sfx('tap'); then(i); }; box.append(b); } }

  // ------------------------------------------------------------ what just happened
  news(was, m, ev) {
    if (m.rec) this.pick.hidden = true; const r = m.risk, q = was.risk; if (r && r.i === m.i && (!q || q.i !== r.i)) { this.io.sfx('tick'); this.io.buzz([40, 40, 40]); } if (r && r.open && !(q && q.open) && r.i !== m.i) this.io.sfx('tick'); if (!ev) return; const [e, i, c, ...x] = m.ev, at = (k) => x[x.indexOf(k) + 1], P = this.pos;
    if (e === 'play') {
      const t = type(c), big = t === TWO || t === FOUR; this.io.sfx(big ? 'slam' : 'slap'); if (big) this.io.buzz([20, 20, 40]); if (isWild(c)) this.later(() => { this.io.sfx('item'); this.pop(P.top.x, P.cy - P.th * 0.2, `${NAMES[m.col]}!`, 'c' + m.col); }, 260); else if (big && !m.rec) this.later(() => this.pop(P.top.x, P.cy - P.th * 0.2, m.pend > 2 ? `+${m.pend}!` : '+2'), 200);
      if (x.includes('skip')) this.later(() => { this.bubble(at('skip'), at('skip') === m.i ? 'You\'re skipped!' : 'Skipped!', 1600, 'hot'); this.io.sfx('boing'); }, 260); if (x.includes('turn')) { this.later(() => this.io.sfx('spin'), 160); this.pop(P.cx, P.cy - P.th * 0.2, 'Reverse!'); } if (x.includes('swap')) this.later(() => { this.io.sfx('power'); this.banner('Trading hands!', `${this.who(i)} and ${at('swap') === m.i ? 'you' : this.name(at('swap'))}`); }, 250); if (x.includes('round')) this.later(() => { this.io.sfx('power'); this.banner('Everybody pass!', 'All the hands move along by one'); }, 250);
      if (x.includes('last')) this.later(() => this.bubble(i, 'Last card!', 1900, 'gold'), 200); if (x.includes('take')) this.fly('cd sm', P.deck, this.spot(at('take')), x[x.indexOf('take') + 2], P.tw * 0.7, place(null));
    } else if (e === 'draw') { this.io.sfx('card'); if (i !== m.i) this.fly('cd sm', P.deck, this.spot(i), c, P.tw * 0.7, place(null)); if (c > 1) this.bubble(i, `Took ${c}`); } else if (e === 'take') { for (let k = 0; k < Math.min(c, 4); k++) this.later(() => this.io.sfx('card'), k * 90); if (i !== m.i) this.fly('cd sm', P.deck, this.spot(i), c, P.tw * 0.7, place(null)); else this.io.buzz([40, 60, 40]); this.bubble(i, `+${c}`, 1700, 'hot'); this.hop(i); }
    else if (e === 'keep') this.io.sfx('tap'); else if (e === 'pass') this.bubble(i, 'No cards left'); else if (e === 'call') { this.io.sfx('checkpoint'); this.bubble(i, 'Last card!', 1900, 'gold'); } else if (e === 'caught') { this.io.sfx('bosshit'); if (i === m.i) this.io.buzz([60, 50, 60]); else this.fly('cd sm', P.deck, this.spot(i), 2, P.tw * 0.7, place(null)); this.banner('Caught!', i === m.i ? `${this.name(c)} got you. Say "Last card!" next time. +2` : `${this.name(i)} forgot to say it. +2`); }
  }

  // ------------------------------------------------------------ the words
  story(r, over) { const m = this.m, w = r.w, me = w === m.i, out = r.how === 'block' ? `The deck ran out. ${this.who(w)} had the least left.` : `${me ? 'You' : this.name(w)} got rid of everything${m.o.target ? ` and ${me ? 'get' : 'gets'} ${pl(r.pts, 'point')}` : ''}.`; return [over ? `${this.who(w)} ${me ? 'win' : 'wins'}!` : me ? 'Your hand!' : `${this.name(w)} wins the hand`, out]; }
  lines(got, end, k, r) { return end ? [['Won', '+' + end]] : [['In hand', r.left[k]]]; }
  tiny(id) { const e = mk('i', 'cd sm lc-q'); e.style.backgroundPosition = place(pic(id)); return e; }
  rule() { const o = this.m.o; return `${o.target ? `Playing to ${o.target}. Win a hand and you get what everybody else is holding` : 'One hand wins the game. Points if you count them'}: numbers are worth what they say, skip, reverse and +2 are 20, and wild cards are 50.`; }
}
