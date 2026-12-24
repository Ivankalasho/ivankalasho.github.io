// Bones on each phone: tap a bone, the places it can go light up with what they score, tap one.
import { read, spots, moves, points, isDouble, tile } from './bones.js';
import { Board } from './bboard.js';
import { boneSheets, bone, drawTable } from './bart.js';
import { PartyTable } from './partable.js';
import { mk, clamp } from './cdom.js';

const U = 40; // the size of half a bone before the table is zoomed

export class BonesTable extends PartyTable {
  constructor(root, io) { super(root, io, 'D'); root.classList.add('bn'); this.lay = mk('div', 'bn-lay'); this.mid.append(this.lay); this.pile = mk('button', 'bn-pile'); this.pile.append(mk('i'), mk('i'), mk('i'), mk('b')); this.count = mk('div', 'bn-sum'); this.root.querySelector('.pt-side').append(this.pile, this.count); this.pile.onclick = () => this.take(); this.on = new Map(); this.quiet = 0; }
  art() { this.pictures(boneSheets(), 'bmini', 'bbig'); }
  cover(w, h, d) { drawTable(this.felt, w, h, d); }
  clean() { this.B = null; for (const e of this.on.values()) e.remove(); this.on.clear(); this.lay.querySelectorAll('.bn-go').forEach((e) => e.remove()); }
  get spin() { return this.m.o.fives; }
  can(id) { const m = this.m; return m.must >= 0 && id !== m.must ? [] : spots(id, m.line, this.spin); }
  get none() { const m = this.m; return this.myTurn && m.ph === 'play' && !m.h.some((id) => this.can(id).length); }
  get dry() { return !this.m.o.draw || !this.m.pile; }
  get waiting() { const m = this.m; return m.i >= 0 && m.ph === 'play' && !this.myTurn && !this.busy; }

  // ------------------------------------------------------------ where everything goes
  measure() {
    const P = this.frame(), { W, H, l, r, t, b, bar } = P, m = this.m, n = m.h.length, pile = m.o.draw && m.s.length !== 4, bw = clamp(H * 0.13, 34, 54), pw = pile ? bw * 1.5 + 22 : 0, base = clamp(H * 0.125, 33, 54), left = clamp((r - l) * 0.17, 92, 150), room = r - l - Math.max(pw, left) * 2; let w = Math.min(base, (room - 5 * (n - 1)) / Math.max(1, n)), rows = 1; if (w < base * 0.72 && w < 30) { rows = 2; w = Math.min(base * 0.7, (room - 5 * (Math.ceil(n / 2) - 1)) / Math.ceil(n / 2)); }
    const hh = rows * w * 2 + (rows - 1) * 5, hy = b - Math.max(hh, base * 2), y0 = t + bar + 8, y1 = hy - 10; Object.assign(P, { n, w, rows, hh, hy, y0, y1, cx: (l + r) / 2, bw: base, room, left, pile }); for (const [k, v] of Object.entries({ hy: H - hy, bw: base, lw: left })) this.root.style.setProperty('--' + k, v + 'px'); return P;
  }
  home(i) { const P = this.pos, per = Math.ceil(P.n / P.rows), row = Math.floor(i / per), cnt = row === P.rows - 1 ? P.n - per * row : per, g = P.w + 5; return { x: P.cx - (cnt * g - 5) / 2 + (i % per) * g, y: P.b - P.hh + row * (P.w * 2 + 5) }; }
  draw(jump) {
    const m = this.m; if (!this.active || !m) return; const P = this.pos = this.measure(); this.root.classList.toggle('jump', !!jump); this.root.classList.toggle('mine', this.myTurn); if (this.sel !== null && !m.h.includes(this.sel)) this.sel = null; this.drawFolk(); this.drawHand(P, m); this.drawLine(P, m, jump); this.drawGo(P, m); this.drawPile(P, m); this.drawHint(P, m); this.deal = false; if (jump) requestAnimationFrame(() => this.root.classList.remove('jump'));
  }
  drawHand(P, m) {
    const keep = new Set(), act = this.myTurn && m.ph === 'play'; m.h.forEach((id, i) => {
      const { x, y } = this.home(i), nx = this.next?.t === id, up = this.sel === id || nx, ok = act && this.can(id).length > 0; let e = this.els.get(id); keep.add(id); if (!e) { e = mk('div', 'bn-t bn-h'); e.dataset.t = id; e.style.backgroundPosition = bone(id); this.els.set(id, e); this.box.append(e); const s = this.deal ? { x: P.W / 2, y: -80 } : this.pileAt(); if (!jumpy(this)) { e.style.transition = 'none'; e.style.transform = `translate3d(${s.x - P.w / 2}px,${s.y - P.w}px,0) rotate(-25deg)`; void e.offsetWidth; e.style.transition = ''; e.style.transitionDelay = this.deal ? i * 55 + 'ms' : ''; setTimeout(() => { e.style.transitionDelay = ''; }, 700); } }
      e.className = `bn-t bn-h${up ? ' up' : ''}${nx ? ' next' : ''}${act ? (ok ? ' ok' : ' no') : ''}`; e.style.width = P.w + 'px'; e.style.height = P.w * 2 + 'px'; e.style.zIndex = up ? 60 : 10 + i; if (!(this.drag?.on && this.drag.t === id)) e.style.transform = `translate3d(${x}px,${y - (up ? Math.min(16, P.w * 0.32) : 0)}px,0)`;
    }); for (const [id, e] of this.els) if (!keep.has(id)) { this.gone = [id, e.getBoundingClientRect()]; e.remove(); this.els.delete(id); }
  }
  pileAt() { const r = this.pile.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth, y: innerHeight }; }
  // The bones on the table. The view moves in and out so the whole line is always on the screen, as big as it can be.
  drawLine(P, m, jump) {
    const w = P.r - P.l, h = P.y1 - P.y0, key = `${m.g}.${m.n}`; if (!this.B || this.B.key !== key) { this.B = new Board(this.spin, 8.6 * clamp(w / h, 2.4, 3.9), 8.6); this.B.key = key; this.B.wh = [w, h]; }
    this.B.sync(m.line); const B = this.B, l = B.bones, R = B.reach(), k = Math.min(clamp(P.H * 0.105, 27, 44), w / (R.r - R.l + 0.5), h / (R.b - R.t + 0.5)) / U, X = P.cx - ((R.l + R.r) / 2) * U * k, Y = (P.y0 + P.y1) / 2 - ((R.t + R.b) / 2) * U * k; this.eye = { X, Y, k }; this.lay.style.transform = `translate(${X}px,${Y}px) scale(${k})`; this.lay.classList.toggle('sm', U * k * (devicePixelRatio || 1) < 40); this.lay.style.setProperty('--k', k); const have = new Set();
    l.forEach((q, i) => {
      have.add(q.id); let e = this.on.get(q.id); const born = !e; if (born) { e = mk('div', 'bn-t bn-l'); e.style.backgroundPosition = bone(q.id); this.on.set(q.id, e); this.lay.append(e); } const to = `translate(${q.x * U - U / 2}px,${q.y * U - U}px) rotate(${q.rot}deg)`; e.style.transform = to; e.classList.toggle('last', i === l.length - 1 && l.length > 1);
      if (born && !jump && i === l.length - 1 && !document.hidden) { const who = m.line[i][2], g = this.gone?.[0] === q.id ? this.gone[1] : null, s = g ? { x: g.left + g.width / 2, y: g.top + g.height / 2, z: g.width / (U * k) } : { ...this.spot(who), z: 0.5 / k }, big = isDouble(q.id) || m.line[i][3] ? 1.5 : 1.22; try { e.animate([{ transform: `translate(${(s.x - X) / k - U / 2}px,${(s.y - Y) / k - U}px) rotate(${g ? 0 : -30}deg) scale(${s.z})` }, { transform: `${to} scale(${big})`, offset: 0.72 }, { transform: to }], { duration: 430, easing: 'cubic-bezier(.3,.1,.5,1)' }); } catch { /* older phones just put it down */ } }
    }); this.gone = null; for (const [id, e] of this.on) if (!have.has(id)) { e.remove(); this.on.delete(id); }
  }
  // Where the bone you picked can go, and what it scores there
  drawGo(P, m) {
    const id = this.sel ?? this.next?.t ?? null, l = id === null || m.ph !== 'play' || m.i < 0 ? [] : this.can(id), key = JSON.stringify([id, l, m.line.length, m.g, m.n, this.next?.e ?? null, this.sel === null, P.W, P.H]); if (this.lay.dataset.go === key && this.lay.querySelectorAll('.bn-go').length === l.length) return; this.lay.dataset.go = key; this.lay.querySelectorAll('.bn-go').forEach((e) => e.remove());
    for (const e of l) { const g = this.B.ghost(id, e), b = mk('button', 'bn-go' + (this.next && this.next.e === e ? ' on' : '')), got = m.o.fives ? points([...m.line, [id, e]], this.spin) : 0; b.dataset.e = e; b.style.left = g.l * U + 'px'; b.style.top = g.t * U + 'px'; b.style.width = (g.r - g.l) * U + 'px'; b.style.height = (g.b - g.t) * U + 'px'; if (got) b.append(mk('em', '', '+' + got)); b.setAttribute('aria-label', `Put it here${got ? ` for ${got} points` : ''}`); b.onclick = () => { this.io.sfx('tap'); this.waiting ? this.lineUp(id, e) : this.play(id, e); }; this.lay.append(b); }
  }
  drawPile(P, m) { const p = this.pile, need = this.none && !this.dry && !this.busy; p.hidden = !P.pile; p.classList.toggle('need', need); p.classList.toggle('dry', !m.pile); p.lastChild.textContent = m.pile ? `${m.pile} left` : 'Empty'; p.setAttribute('aria-label', m.pile ? `Take a bone. ${m.pile} left in the pile` : 'The pile is empty'); const s = m.line.length ? read(m.line, this.spin).sum : 0; this.count.hidden = !m.o.fives || !m.line.length; this.count.classList.toggle('hot', s > 0 && s % 5 === 0); if (this.count.dataset.s !== String(s)) { this.count.dataset.s = s; this.count.textContent = ''; this.count.append(mk('small', '', 'Ends'), mk('b', '', s)); } }
  drawHint(P, m) {
    let t = ''; if (m.i < 0) t = 'You\'re watching. You play in the next game.'; else if (m.ph === 'play') { if (this.busy) t = this.hint.textContent; else if (this.myTurn) t = this.none ? (this.dry ? 'Nothing fits. Knock knock!' : 'Nothing fits. Tap the pile.') : this.sel !== null ? 'Tap where it goes' : m.must >= 0 ? `You start. Play your ${isDouble(m.must) ? 'biggest double' : 'biggest bone'}.` : m.line.length ? 'Your turn' : 'Your turn. Start with any bone.'; else t = this.next ? 'Ready for your turn!' : `${this.name(m.turn)}'s turn${this.knows ? '' : '. Tap a bone to get it ready.'}`; } this.hint.textContent = t; this.hint.className = 'pt-hint' + (this.myTurn ? ' me' : ''); this.count.style.bottom = P.H - P.b + this.hint.offsetHeight + 8 + 'px';
  }

  // ------------------------------------------------------------ fingers
  down(e) { const el = e.target.closest('.bn-h'); if (!el) { if (this.sel !== null && !e.target.closest('.bn-lay')) { this.sel = null; this.draw(); } return; } const r = el.getBoundingClientRect(); this.drag = { id: e.pointerId, t: +el.dataset.t, el, x: e.clientX, y: e.clientY, ox: r.left, oy: r.top, on: false }; try { this.root.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ } }
  move(e) { const d = this.drag; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.on) { if (Math.hypot(dx, dy) < 12) return; d.on = true; d.el.classList.add('drag'); this.next = null; this.sel = d.t; this.io.sfx('card'); this.draw(); d.el.classList.add('drag'); d.el.style.zIndex = 900; } d.el.style.transform = `translate3d(${d.ox + dx}px,${d.oy + dy}px,0) scale(1.08)`; const near = this.near(e.clientX, e.clientY); this.lay.querySelectorAll('.bn-go').forEach((q) => q.classList.toggle('hot', q === near)); }
  near(x, y) { let best = null; for (const q of this.lay.querySelectorAll('.bn-go')) { const r = q.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < 74 && (!best || d < best[1])) best = [q, d]; } return best?.[0] || null; }
  up(e, gone) {
    const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null; d.el.classList.remove('drag'); if (!this.active || !this.m.h.includes(d.t)) return; if (gone || !d.on) { if (gone) this.draw(); else this.tap(d.t); return; }
    const q = this.near(e.clientX, e.clientY), l = this.can(d.t), high = e.clientY < this.pos.y1, to = q ? +q.dataset.e : high && l.length === 1 ? l[0] : null; if (high && !l.length) this.refuse(d.t); if (to === null) { this.sel = l.length && high ? d.t : null; this.draw(); return; } if (this.waiting) this.lineUp(d.t, to); else this.play(d.t, to);
  }
  refuse(id) { const m = this.m; this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.io.note(m.must >= 0 && m.must !== id ? `Start with your biggest ${isDouble(m.must) ? 'double' : 'bone'}, ${tile(m.must).join('-')}.` : 'That one doesn\'t fit anywhere right now.'); }
  tap(id) {
    const m = this.m; if (m.ph !== 'play' || performance.now() < this.quiet) return; const l = this.can(id); if (this.waiting) { if (this.next?.t === id) { this.next = null; this.io.sfx('tap'); this.draw(); } else this.lineUp(id, null); return; } if (!this.myTurn || this.busy) return;
    if (!l.length) { this.sel = null; this.refuse(id); this.draw(); return; } if (this.sel === id) { if (l.length === 1) { this.play(id, l[0]); return; } this.sel = null; this.io.sfx('tap'); this.draw(); return; } this.sel = id; this.io.sfx('card'); this.io.buzz(8); this.draw();
  }
  // Not your turn yet: the bone you tap waits, and goes down by itself when it's your turn. Tap a light to say where, or tap the bone again to take it back.
  lineUp(id, e) { const m = this.m; this.sel = null; this.next = { t: id, e, v: e === null || e < 0 || !m.line.length ? null : read(m.line, this.spin).ends[e].v }; this.knows = true; this.io.sfx('card'); this.io.buzz(10); this.draw(); }
  checkNext() {
    const m = this.m, q = this.next; if (!q || m.ph !== 'play') { this.next = null; return; } const l = this.can(q.t), R = read(m.line, this.spin), same = q.e !== null && l.includes(q.e) && (q.v === null || R.ends[q.e]?.v === q.v), e = same ? q.e : q.e === null && l.length === 1 ? l[0] : null; if (!l.length) { this.next = null; if (m.h.some((id) => this.can(id).length)) { this.io.sfx('bump'); this.io.note('The one you had ready doesn\'t fit now.'); } return; } if (e === null) { this.next = null; this.sel = q.t; return; }
    if (this.auto) return; this.auto = true; this.later(() => { this.auto = false; const n = this.next; if (!n || !this.myTurn || this.busy || this.m.ph !== 'play') return; this.next = null; this.quiet = performance.now() + 250; this.play(n.t, e); }, 300);
  }
  play(id, e) { if (this.busy || !this.myTurn || this.m.ph !== 'play') return; if (!this.can(id).includes(e)) { this.refuse(id); this.draw(); return; } this.sel = null; this.send({ a: 'play', t: id, e }); this.io.buzz(12); this.draw(); }
  take() { const m = this.m; if (this.busy || !m || m.ph !== 'play') return; if (!this.myTurn) { this.io.sfx('bump'); this.io.note(`It's ${this.name(m.turn)}'s turn.`); return; } if (!this.none) { this.io.sfx('bump'); this.io.note('You have one that fits. Play that first.'); return; } if (!m.pile) { this.io.note('The pile is empty.'); return; } this.send({ a: 'draw' }); this.io.buzz(12); }

  // ------------------------------------------------------------ what just happened
  news(was, m, ev) {
    if (!ev && m.line.length === was.line.length) return; const [e, i, id, got] = m.ev; if (e === 'play') {
      this.later(() => { this.io.sfx(isDouble(id) || got ? 'slam' : 'clack'); if (got || isDouble(id)) this.shake(); if (i === m.i) this.io.buzz(got ? [20, 20, 50] : 15); if (got) { const q = this.on.get(id)?.getBoundingClientRect(); this.io.sfx('coin'); this.hop(i); if (q) this.pop(clamp(q.left + q.width / 2, 60, this.pos.W - 60), clamp(q.top + q.height / 2, this.pos.y0 + 30, this.pos.y1 - 20), '+' + got, this.side(i) === this.mine ? 'us' : ''); this.bubble(i, `+${got}`, 1500, 'gold'); } }, 300);
      if (m.s[i].k === 1 && !m.rec) this.later(() => this.bubble(i, 'One left!', 1700, 'hot'), got ? 1500 : 500);
    } else if (e === 'draw') { this.io.sfx('card'); if (i !== m.i) this.fly('bn-t bn-f', this.pileAt(), this.spot(i), 1, this.pos.bw * 0.7, bone(null)); } else if (e === 'pass') { for (const t of [0, 170]) this.later(() => this.io.sfx('stomp'), t); this.bubble(i, 'Knock knock!', 1500); if (i === m.i) this.io.buzz([40, 90, 40]); }
  }
  shake() { try { this.lay.parentNode.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(4px)' }, { transform: 'translateY(-2px)' }, { transform: 'translateY(0)' }], { duration: 180 }); } catch { /* fine without */ } }

  // ------------------------------------------------------------ the words
  story(r, over) {
    const m = this.m, w = r.k, me = w >= 0 && w === this.mine, out = r.how === 'out' ? `${this.who(r.w)} played ${r.w === m.i ? 'your' : 'their'} last bone.` : r.how === 'block' ? (w < 0 ? 'Nobody can play, and it\'s a tie. No points.' : `Nobody can play. ${this.team(w)} had the least left.`) : ''; if (over) return [`${this.team(w)} ${this.verb(w)}!`, r.how === 'five' ? `${this.who(r.w)} made it to ${m.o.target}.` : out];
    return [w < 0 ? 'It\'s a tie!' : r.how === 'block' ? 'Blocked!' : me ? 'Your hand!' : `${this.team(w)} ${this.verb(w)} the hand`, out];
  }
  lines(got, end, k, r) { const l = []; if (this.m.o.fives) l.push(['Scored', '+' + got]); if (end) l.push(['Bonus', '+' + end]); else if (r.how !== 'five') l.push(['Dots left', this.members(k).reduce((a, i) => a + r.left[i], 0)]); return l; }
  tiny(id) { const e = mk('i', 'bn-t bn-q'); e.style.backgroundPosition = bone(id); return e; }
  rule() { const o = this.m.o; return `Playing to ${o.target}. ${o.fives ? 'When the ends add up to 5, 10, 15 or more by fives, you get that many. ' : ''}Whoever goes out gets the dots the others have left${o.fives ? ', rounded to the nearest 5' : ''}.`; }
}
const jumpy = (T) => T.root.classList.contains('jump');
