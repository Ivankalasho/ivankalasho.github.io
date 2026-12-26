// Pusoy on each phone: set your three lines, then watch them turn over one at a time while the chips move.
import { suit, rank } from './rules.js';
import { LINES, SIZE, handName, wrongOrder, money, cents, rankWord } from './poker.js';
import { deckSheets, place, drawFelt } from './cart.js';
import { mk, clamp, AR, and, putCard } from './cdom.js';
import { chip, stack, coins } from './chips.js';
import { GRADES } from './levels.js';
import { CHARS } from '../const.js';

const hi = (c) => (rank(c) === 1 ? 14 : rank(c)), SUITS4 = [0, 1, 2, 3];
const byNumber = (a, b) => hi(b) - hi(a) || suit(a) - suit(b), bySuit = (a, b) => SUITS4.indexOf(suit(a)) - SUITS4.indexOf(suit(b)) || hi(b) - hi(a), tidy = (l) => { const n = {}; for (const c of l) n[hi(c)] = (n[hi(c)] || 0) + 1; return [...l].sort((a, b) => n[hi(b)] - n[hi(a)] || byNumber(a, b)); };
const colText = (c) => (c.red ? '♥♦' : '♠♣').replace(/./gu, (s) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[c.r] || c.r) + s + '\uFE0E ').trim();
export const colName = (c) => `${c.red ? 'red' : 'black'} ${rankWord(c.r, true)}`, colCards = (c) => (c.red ? [1, 3] : [0, 2]).map((s) => s * 13 + c.r - 1);
// The showdown: 1 to 3 turn over a line each, then the sweep pot, then the color cards, and at END everything is settled
const SWEEP = 4, COLOR = 5, END = 6;
// When one person has won the first two lines, the last one turns over slowly: when each card goes, counted from when the table goes dark, and when it's over
const BEATS = [1500, 2300, 3100, 4000, 5250], SLOWEND = 7150;
// [which pot, who, how much] still to be handed over at this point of the showdown
const owed = (r, st) => [...(st < SWEEP ? [...(r.win.sweep ? [r.win.sweep] : []), ...r.half].map(([i, a]) => ['sweep', i, a]) : []), ...(st < COLOR && r.win.color ? [['color', ...r.win.color]] : [])];
const inPots = (m) => Object.values(m.pots).reduce((a, v) => a + v, 0), inFor = (s) => s.st + s.bu;

export class PusoyTable {
  // io: { send, sfx, buzz, note, bust(canvas, char), host(), open(), menu(), sheet(build), close(), end(msg), get(k), set(k, v) }
  constructor(root, io) {
    this.io = io; this.root = root; this.active = false; this.m = null; this.els = new Map(); this.log = []; this.l = [[], [], []]; this.slot = new Map(); this.line = 2; this.drag = null; this.timers = []; this.low = new Set(); this.stage = END; this.slow = null; this.by = io.get('psort') === 'suit' ? 'suit' : 'number';
    const q = (s) => root.querySelector(s); this.felt = q('#p-felt'); this.board = q('#p-board'); this.cols = q('#p-cols'); this.box = q('#p-cards'); this.fx = q('#p-fx'); this.strip = q('#p-seats'); this.title = q('#p-title'); this.pot = q('#p-pot'); this.hint = q('#p-hint'); this.side = q('#p-side'); this.over = q('#p-over'); this.probe = q('#p-safe');
    q('#p-menu').onclick = () => { io.sfx('tap'); io.menu(); }; q('#p-book').onclick = this.pot.onclick = () => { io.sfx('tap'); this.book(); };
    // A tap on a card is only ever that: without this the phone also clicks whatever button shows up under the finger
    root.addEventListener('touchend', (e) => { if (e.target.closest('.cd') && e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('pointerdown', (e) => this.down(e)); root.addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, (e) => this.up(e, n === 'pointercancel')); addEventListener('resize', () => { if (this.active) this.resize(); });
  }

  // ------------------------------------------------------------ messages from the host
  msg(m) {
    if (m.k === 'Pl') { if (m.run !== this.logRun) { this.logRun = m.run; this.log = []; } m.l.forEach((q, i) => { const k = m.a + i, news = this.m && this.active && !this.log[k]; this.log[k] = q; const s = q.buy && this.m?.s[q.buy[0]]; if (news && s) { const me = q.buy[0] === this.m.i, now = `${me ? 'You\'re in' : 'In'} for ${money(q.in)} now.`; this.io.sfx('chips'); if (!this.io.covered()) this.io.note(q.buy[1] > 0 ? `${me ? 'You' : s.n} bought in for ${money(q.buy[1])}. ${now}` : `The host took back ${money(-q.buy[1])}${me ? '' : ' from ' + s.n}. ${now}`); } }); if (!this.over.hidden && this.over.dataset.w === 'book') this.book(); return; }
    if (m.k === 'Px') { if (this.m && m.run === this.m.run) { this.busy = false; this.io.sfx('bump'); this.io.note(m.why); this.draw(); } return; }
    if (m.k === 'Pend') { if (this.active) { this.io.close(); this.io.end(m); } return; }
    if (m.k !== 'Ps' || (this.m && this.m.run === m.run && m.v < this.m.v)) return;
    const was = this.m?.run === m.run ? this.m : null; this.m = m; if (m.l || m.ph !== 'set') this.busy = false; /* the host has it, so Change my hand can open it up again */ if (m.run !== this.logRun) { this.logRun = m.run; this.log = []; } if (!was || !this.active) { this.active = true; this.low.clear(); this.over.hidden = true; this.n = -1; this.io.open(); this.resize(true); deckSheets().then((s) => { for (const k of ['big', 'mini']) this.root.style.setProperty('--' + k, `url(${s[k]})`); }); }
    if (was && was.sk !== m.sk && m.s.some((s) => s.b && !s.g) && !this.io.covered?.()) this.io.note(`The computers are on ${GRADES[m.sk]} now.`); const redo = was && m.mu > was.mu; if (m.n !== this.n || !was || redo) this.fresh(m, !!was || m.n === 1);
    if (redo) { this.over.hidden = true; this.io.note(''); this.io.sfx('sweep'); this.io.buzz([60, 40, 60]); this.banner('Mucked hand!', 'Everybody voted to muck. No money moved. New deal!'); }
    if (m.ph === 'show' && this.shown !== m.n && m.rec) { this.shown = m.n; if (m.l) this.l = m.l.map(tidy); if (was && was.ph === 'set' && was.n === m.n && !document.hidden) this.reveal(); else this.settle(); return; }
    if (was && was.pick >= 0 && m.pick < 0) { this.io.sfx('item'); this.io.note(`Next color cards: ${colName(m.col)}.`); if (this.over.dataset.w === 'pick') this.over.hidden = true; } this.draw(); this.below();
  }
  fresh(m, deal) { // a new hand of cards
    this.stop(); this.slow = null; this.n = m.n; this.stage = END; this.l = [[], [], []]; this.line = 2; this.drag = null; this.busy = false; for (const e of this.els.values()) e.remove(); this.els.clear(); this.fx.textContent = ''; this.slot.clear(); this.order(m.h); if (['pick', 'owe'].includes(this.over.dataset.w)) this.over.hidden = true; this.deal = deal && m.ph === 'set'; if (this.deal) this.io.sfx('deal');
  }
  order(cards) { this.slot.clear(); [...cards].sort(this.by === 'suit' ? bySuit : byNumber).forEach((c, i) => this.slot.set(c, i)); }
  get hand() { const out = new Set(this.l.flat()); return (this.m?.h || []).filter((c) => !out.has(c)); }
  get busyShow() { return this.m?.ph === 'show' && this.stage < END; } // the lines are still turning over
  who(i) { return i === this.m.i ? 'You' : this.m.s[i]?.n || '?'; }
  stop() { this.timers.forEach(clearTimeout); this.timers = []; }
  recast() { if (!this.m) return; for (const e of [this.strip, this.cols, this.side]) e.dataset.k = ''; this.draw(); if (!this.over.hidden && this.over.dataset.w === 'book') this.book(); } // somebody else is the host now
  close() { this.active = false; this.m = null; this.stop(); this.slow = null; this.root.classList.remove('tense'); this.over.hidden = true; for (const e of this.els.values()) e.remove(); this.els.clear(); this.fx.textContent = ''; }

  // ------------------------------------------------------------ where everything goes
  resize(first) { const w = innerWidth, h = innerHeight; drawFelt(this.felt, w, h, devicePixelRatio || 1); this.pos = this.measure(); if (!first) this.draw(true); if (!this.over.hidden && this.over.dataset.w === 'book') this.book(); }
  measure() {
    const s = getComputedStyle(this.probe), px = (k) => parseFloat(s[k]) || 0, W = innerWidth, H = innerHeight, l = Math.max(12, px('paddingLeft') + 4), r = W - Math.max(12, px('paddingRight') + 4), t = Math.max(H < 345 ? 9 : 13, px('paddingTop') + 4), b = H - Math.max(10, px('paddingBottom') - 5), bar = clamp(H * 0.125, 36, 60), y0 = t + bar + 7, g = 6;
    const lab = clamp((r - l) * 0.135, 74, 150); let ch = (b - y0 - g * 2) / 3, cw = Math.min(ch / AR, (r - l - lab - 66) / 8.1, 132); ch = cw * AR; const rowGap = Math.min(16, (b - y0 - ch * 3) / 2), bw = cw * 5 + 4 * 4, gap = 46, all = lab + bw + gap + cw * 3.8, l0 = Math.max(l, (l + r - all) / 2), rx = l0 + lab, hx = rx + bw + gap, hw = Math.min(r, l0 + all) - hx, btn = clamp(H * 0.115, 36, 50);
    this.root.style.setProperty('--bar', bar + 'px'); this.root.style.setProperty('--l', l + 'px'); this.root.style.setProperty('--r', W - r + 'px'); this.root.style.setProperty('--t', t + 'px'); return { W, H, l, r, t, b, bar, gap, y0, g, lab, cw, ch, l0, rx, bw, hx, hw, btn, rows: [0, 1, 2].map((k) => ({ y: y0 + k * (ch + rowGap), w: SIZE[k] * (cw + 4) - 4 })), hy1: b - btn - 8 };
  }
  handSpot(i) { const P = this.pos, row = i < 5 ? 0 : i < 9 ? 1 : 2, k = i < 5 ? i : i < 9 ? i - 5 : i - 9, step = Math.min(P.cw + 4, (P.hw - P.cw) / 4), dy = Math.min(P.ch + 5, (P.hy1 - P.y0 - P.ch) / 2); return { x: P.hx + k * step, y: P.y0 + row * dy, z: 100 + row * 10 + k }; }

  put(...a) { return putCard(this, ...a); }
  draw(jump) {
    const m = this.m; if (!this.active || !m) return; if (m.ph === 'set' && !m.l && this.hand.length) this.openAt = performance.now(); const P = this.pos = this.measure(), show = m.ph === 'show' || !m.h.length; this.kept = new Set(); this.root.classList.toggle('jump', !!jump); this.root.classList.toggle('show', show); this.root.classList.toggle('tense', show && !!this.slow); this.drawPot(); if (show) this.drawShow(P, m); else this.drawSet(P, m);
    for (const [k, e] of this.els) if (!this.kept.has(k)) { e.remove(); this.els.delete(k); } this.deal = false; if (jump) requestAnimationFrame(() => this.root.classList.remove('jump'));
  }
  // The pots at the top: what is in each, and which cards win the color one. With both on they share the box, one under the other.
  drawPot() {
    const m = this.m, p = this.pot, live = m.ph === 'show' && m.rec, on = Object.keys(m.pots), left = { ...m.pots }; p.hidden = !on.length; if (p.hidden) return; if (live) for (const [k, , a] of owed(m.rec, this.stage)) left[k] += a;
    const col = live && m.rec.col && this.stage < END ? m.rec.col : m.col, key = [on.map((k) => k + left[k]).join(), col.r, col.red].join(); if (p.dataset.k === key) return; p.dataset.k = key; p.textContent = ''; p.classList.toggle('both', on.length > 1); p.setAttribute('aria-label', on.map((k) => (k === 'sweep' ? `Sweep pot ${money(left[k])}` : `${colName(col)} win ${money(left[k])}`)).join(', '));
    const pics = (cls) => { const r = mk('span', cls); for (const c of colCards(col)) { const i = mk('i', 'mc'); i.style.backgroundPosition = place(c); r.append(i); } return r; };
    if (on.length > 1) for (const k of on) { const r = mk('span', 'pr'); r.dataset.p = k; if (k === 'sweep') r.append(mk('small', '', 'Sweep')); else { const t = mk('small', 'cc' + (col.red ? ' red' : '')); t.textContent = colText(col); r.append(t); } r.append(mk('b', '', money(left[k]))); p.append(r); }
    else { const k = on[0], t = mk('span'); t.append(mk('small', '', k === 'sweep' ? 'Sweep pot' : 'Color cards'), mk('b', '', money(left[k]))); if (k === 'color') p.append(pics('two')); else if (left[k]) p.append(stack(left[k], 'stack', 6)); p.append(t); }
  }

  // ------------------------------------------------------------ setting your hand
  drawSeats() {
    const m = this.m, key = m.s.map((s) => [s.n, s.c, s.g, s.in, s.p]).join() + m.i; if (this.strip.dataset.k !== key) { this.strip.dataset.k = key; this.strip.textContent = ''; m.s.forEach((s, i) => { if (s.g && !s.in) return; const d = mk('div', 'ps'), cv = mk('canvas'), t = mk('span'); this.io.bust(cv, s.c); d.dataset.i = i; d.dataset.who = s.p; if (i !== m.i) cv.dataset.hit = s.p; d.style.setProperty('--c', CHARS[s.c].color); t.append(mk('b', '', s.n), mk('small')); d.append(cv, t, mk('i')); this.tapSeat(d, i); this.strip.append(d); }); }
    for (const d of this.strip.children) { const s = m.s[+d.dataset.i], q = d.querySelector('small'); q.textContent = money(s.m); q.classList.toggle('neg', s.m < 0); d.classList.toggle('me', +d.dataset.i === m.i); d.classList.toggle('ok', s.ok); d.classList.toggle('off', s.g); d.classList.toggle('low', s.m < 0); d.querySelector('i').textContent = s.ok ? '✓' : ''; }
  }
  tapSeat(d, i) { const host = !!this.io.host(); if (host) d.append(mk('u', '', '+')); d.onclick = () => { if (this.m.ph === 'show' && this.stage < END) return; this.io.sfx('tap'); if (host) this.bank(i); else this.book(); }; }
  drawSet(P, m) {
    this.drawSeats(); this.title.textContent = ''; this.cols.textContent = ''; const locked = !!m.l || this.busy, bad = this.l.every((q, k) => q.length === SIZE[k]) ? wrongOrder(this.l) : null, all = !this.hand.length, go = this.target();
    if (!this.rowEls) { this.board.textContent = ''; this.rowEls = LINES.map((n, k) => { const d = mk('div', 'ln'), lab = mk('div', 'lab'), slots = mk('div', 'slots'); lab.append(mk('div', 'lc'), mk('b', '', n), mk('small')); for (let i = 0; i < SIZE[k]; i++) slots.append(mk('i')); d.append(lab, slots); d.dataset.k = k; this.board.append(d); return d; }); }
    this.rowEls.forEach((d, k) => {
      const R = P.rows[k], full = this.l[k].length === SIZE[k], lc = d.querySelector('.lc'), sm = d.querySelector('small'); d.style.cssText = `left:${P.l0}px;top:${R.y}px;width:${P.lab + R.w}px;height:${P.ch}px;--cw:${P.cw}px;--lab:${P.lab}px;--chip:${Math.min(P.lab * 0.47, P.ch * 0.42)}px`; if (lc.dataset.v !== String(m.vals[k])) { lc.dataset.v = m.vals[k]; lc.textContent = ''; lc.append(chip(m.vals[k])); }
      d.classList.toggle('on', !locked && !all && go === k); d.classList.toggle('full', full); d.classList.toggle('bad', !!bad && (k === bad[0] || k === bad[0] + 1)); sm.textContent = full ? handName(this.l[k], P.ch < 84) : this.l[k].length ? `${SIZE[k] - this.l[k].length} more` : `${SIZE[k]} cards`; (full ? tidy(this.l[k]) : this.l[k]).forEach((c, i) => this.put(c, c, P.rx + i * (P.cw + 4), R.y, P.cw, 40 + i, { cls: locked ? 'lock' : '' }));
    });
    const deck = { x: P.W / 2, y: -60 }; for (const c of this.hand) { const s = this.handSpot(this.slot.get(c)); this.put(c, c, s.x, s.y, P.cw, s.z, { cls: 'h', src: this.deal ? deck : null, delay: this.deal ? this.slot.get(c) * 45 : 0 }); }
    // Swaps the middle line with the bottom one. It lights up when those two are the wrong way round.
    if (!this.swap) { const e = this.swap = mk('button', 'swp'); e.id = 'p-swap'; e.setAttribute('aria-label', 'Swap the middle and the bottom'); e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 21V4M3 8.500 7.500 4 12 8.500M16.500 3v17M12 15.500l4.500 4.500 4.500-4.500" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/></svg><b>Swap</b>'; e.onclick = () => this.flip(); } if (this.swap.parentNode !== this.board) this.board.append(this.swap);
    const sh = clamp(P.ch * 0.95, 58, 84); this.swap.style.cssText = `left:${P.rx + P.bw + 5}px;top:${(P.rows[1].y + P.rows[2].y + P.ch - sh) / 2}px;width:${P.gap - 10}px;height:${sh}px`; this.swap.hidden = locked; this.swap.disabled = !this.l[1].length && !this.l[2].length; this.swap.classList.toggle('now', !!bad && bad[0] === 1);
    // What to do next, written in the gap beside the top line
    const h = this.hint; h.style.cssText = `left:${P.rx + 3 * (P.cw + 4) + 4}px;top:${P.rows[0].y}px;width:${2 * (P.cw + 4) - 8}px;height:${P.ch}px`; const left = m.s.filter((s) => s.in && !s.ok); h.className = bad ? 'bad' : all && !locked ? 'good' : ''; h.textContent = m.l ? 'Your hand is in' : bad ? bad[1] : all ? 'Looks good. Tap Done!' : !this.l.flat().length ? 'Tap a card to drop it on the glowing line' : '';
    this.drawSide(P, m, all, bad, left);
  }
  drawSide(P, m, all, bad, left) {
    const key = [m.mv, m.l ? 1 : 0, all, !!bad, this.by, this.busy, left.map((s) => s.n).join(), bad?.[0], P.hx, P.hy1, P.hw, P.b, this.l.flat().length > 0].join('|'); if (this.side.dataset.k === key) return; this.side.dataset.k = key; const S = this.side, b = (t, cls, fn) => { const e = mk('button', cls, t); e.onclick = () => { this.io.sfx('tap'); fn(); }; return e; }; S.textContent = '';
    // The vote to throw the hand in. Only this phone shows that it was tapped.
    const mu = b(m.mv ? 'Muck ✓' : 'Muck', 'cb mu' + (m.mv ? ' on' : ''), () => { this.io.send({ k: 'Pa', run: m.run, a: 'muck', on: !m.mv }); if (!m.mv && m.s.filter((s) => s.in && !s.b).length > 1) this.io.note('Only you can see this. If everybody taps Muck, it\'s a new deal and no money moves.'); }); mu.id = 'p-muck'; mu.setAttribute('aria-label', m.mv ? 'Take back your vote to muck' : 'Vote to muck this hand');
    if (m.l) { const d = mk('div', 'pwait'); d.append(mk('b', '', 'You\'re in!'), mk('p', '', `Waiting for ${and(left.slice(0, 3).map((s) => s.n))}…`), b('Change my hand', 'cb', () => this.io.send({ k: 'Pa', run: m.run, a: 'undo' })), mu); d.style.cssText = `left:${P.hx}px;width:${P.hw}px;top:${P.y0}px;height:${P.b - P.y0}px`; S.append(d); return; }
    if (all) { const d = mk('div', 'pwait'), go = b('Done!', 'btn big' + (bad ? ' ghost' : ' gold'), () => this.done()); go.id = 'p-done'; go.disabled = !!this.busy; d.append(go, mk('p', '', bad ? (bad[0] === 1 ? 'Tap Swap to trade the middle and bottom, or drag one card onto another.' : 'Tap a card to take it back, or drag one onto another to trade them.') : 'You can still tap or drag cards to change it.')); d.style.cssText = `left:${P.hx}px;width:${P.hw}px;top:${P.y0}px;height:${P.hy1 - P.y0}px`; S.append(d); }
    const r = mk('div', 'ptools'); r.style.cssText = `left:${P.hx}px;width:${P.hw}px;top:${P.b - P.btn}px;height:${P.btn}px`; const so = b((P.hw < 250 ? 'By ' : 'Sort by ') + (this.by === 'suit' ? 'number' : 'suit'), 'cb', () => { this.by = this.by === 'suit' ? 'number' : 'suit'; this.io.set('psort', this.by); this.io.sfx('card'); this.order(this.hand); this.draw(); }), cl = b(P.hw < 200 ? 'Clear' : 'Start over', 'cb', () => { this.l = [[], [], []]; this.line = 2; this.order(m.h); this.io.sfx('card'); this.draw(); }); so.id = 'p-sort'; cl.id = 'p-clear'; so.hidden = all; cl.disabled = !this.l.flat().length; r.append(so, cl, mu); S.append(r);
  }
  // The whole middle line and the whole bottom line trade places
  flip() { if (this.m?.ph !== 'set' || this.m.l || this.busy || (!this.l[1].length && !this.l[2].length)) return; const was = this.l; this.l = [was[0], was[2], was[1]]; if (this.line > 0) this.line = 3 - this.line; this.io.sfx('slap'); this.io.buzz(12); this.draw(); if (!this.hand.length && !wrongOrder(this.l)) this.io.sfx('checkpoint'); }
  // The glowing line: the one you tapped, or the next one with room, from the bottom up
  target() { const open = (k) => this.l[k].length < SIZE[k]; return open(this.line) ? this.line : [2, 1, 0].find(open) ?? -1; }
  spotOf(c) { return this.l.findIndex((q) => q.includes(c)); }
  back(c) { const k = this.spotOf(c); if (k < 0) return; this.l[k] = this.l[k].filter((q) => q !== c); const used = new Set(this.hand.filter((q) => q !== c).map((q) => this.slot.get(q))); if (!this.slot.has(c) || used.has(this.slot.get(c))) this.slot.set(c, [...Array(13).keys()].find((i) => !used.has(i))); this.line = k; }
  tap(c) {
    if (this.m.l || this.busy) { this.io.sfx('bump'); this.io.note('Your hand is in. Tap Change my hand first.'); return; } if (this.spotOf(c) >= 0) { this.io.sfx('card'); this.back(c); this.draw(); return; } const k = this.target(); if (k < 0) return; this.line = k; this.l[k].push(c); this.landed(k);
  }
  drop(c, k, j) { // dragged onto a line: takes a free place, or trades places with the card it lands on
    const from = this.spotOf(c); if (from === k) return this.draw(); const row = this.l[k].length === SIZE[k] ? tidy(this.l[k]) : this.l[k], other = row.length === SIZE[k] ? row[clamp(j, 0, SIZE[k] - 1)] : null, at = this.slot.get(c); if (from >= 0) this.l[from] = this.l[from].filter((q) => q !== c); if (other !== null) { this.l[k] = row.filter((q) => q !== other); if (from >= 0) this.l[from].push(other); else this.slot.set(other, at); } this.l[k].push(c); if (from < 0) this.line = k; this.landed(k);
  }
  landed(k) { // the last cards have only one place they can go, so they go there on their own
    this.io.sfx('card'); this.io.buzz(8); const open = [2, 1, 0].filter((q) => this.l[q].length < SIZE[q]), rest = this.hand; if (open.length === 1 && rest.length) { this.l[open[0]].push(...rest); setTimeout(() => this.io.sfx('slap'), 120); } else if (this.l[k].length === SIZE[k]) this.io.sfx('slap'); this.draw(); if (!this.hand.length && !wrongOrder(this.l)) this.io.sfx('checkpoint');
  }
  done() { if (performance.now() - (this.openAt || 0) < 300) return; const bad = wrongOrder(this.l); if (bad) { this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.io.note(bad[1]); return; } this.busy = true; this.io.sfx('item'); this.io.send({ k: 'Pa', run: this.m.run, a: 'done', l: this.l }); if (!this.m?.l) this.draw(); }

  // ------------------------------------------------------------ fingers
  down(e) {
    if (!this.active || !this.over.hidden || e.target.closest('button')) return; const m = this.m; if (m.ph === 'show' && this.stage < END) { this.skip(); return; } if (m.ph !== 'set' || !m.h.length || this.drag) return; const el = e.target.closest('.cd'), c = el?.dataset.c !== undefined ? +el.dataset.c : NaN; if (el && m.h.includes(c)) { this.drag = { id: e.pointerId, c, el, x: e.clientX, y: e.clientY, on: false }; try { this.root.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ } return; }
    const k = this.rowAt(e.clientX, e.clientY); if (k >= 0 && !m.l && this.l[k].length < SIZE[k] && k !== this.target()) { this.line = k; this.io.sfx('tap'); this.draw(); }
  }
  move(e) { const d = this.drag; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.on) { if (Math.hypot(dx, dy) < 12 || this.m.l || this.busy) return; d.on = true; const r = d.el.getBoundingClientRect(); d.ox = r.left - dx; d.oy = r.top - dy; d.el.classList.add('drag'); d.el.style.zIndex = 900; this.io.sfx('card'); } d.el.style.transform = `translate3d(${d.ox + dx}px,${d.oy + dy - 14}px,0) scale(1.08)`; const k = this.rowAt(e.clientX, e.clientY - 14); if (k !== d.k) { d.k = k; this.rowEls?.forEach((r, i) => r.classList.toggle('aim', i === k)); } }
  up(e, gone) {
    const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null; d.el.classList.remove('drag'); this.rowEls?.forEach((r) => r.classList.remove('aim')); if (!this.active || this.m.ph !== 'set') return; if (gone) { this.draw(); return; } if (!d.on) { this.tap(d.c); return; }
    const P = this.pos, k = this.rowAt(e.clientX, e.clientY - 14); if (k >= 0) this.drop(d.c, k, Math.floor((e.clientX - P.rx) / (P.cw + 4))); else { if (this.spotOf(d.c) >= 0) { this.back(d.c); this.io.sfx('card'); } this.draw(); }
  }
  rowAt(x, y) { const P = this.pos; if (x < P.l0 - 10 || x > P.rx + P.bw + 9) return -1; let k = -1, best = 1e9; P.rows.forEach((r, i) => { const d = Math.abs(y - (r.y + P.ch / 2)); if (d < best) { best = d; k = i; } }); return best < P.ch * 0.75 ? k : -1; }

  // ------------------------------------------------------------ the showdown
  // Who has won the first two lines on their own, or -1. It looks the same whether or not they get the third.
  chaser() { const l = this.m?.rec?.lines, a = l?.[0].w, b = l?.[1].w; return a?.length === 1 && b.length === 1 && a[0] === b[0] ? a[0] : -1; }
  // The last line, one card at a time. A tap skips it, like everything else in the showdown.
  tense(w) {
    const r = this.m.rec, pot = (this.m.pots.sweep || 0) + owed(r, 2).filter((q) => q[0] === 'sweep').reduce((a, q) => a + q[2], 0), at = (ms, f) => this.timers.push(setTimeout(() => { if (this.active && this.slow) f(); }, ms)), beat = () => { this.io.sfx('heart'); if (w === this.m.i || this.m.s[this.m.i]?.in) this.io.buzz(18); };
    this.slow = { w, n: 0 }; this.draw(); beat(); this.banner(w === this.m.i ? 'You\'re going for the sweep!' : `${this.who(w)} is going for the sweep!`, `Win the last line and everybody pays double${pot > 0 ? `, plus the ${money(pot)} pot` : ''}`, 'high'); at(BEATS[0] - 120, () => this.fx.querySelectorAll('.ban').forEach((e) => e.remove()));
    for (const ms of [760, 1980, 2740, 3560, 4480, 4960]) at(ms, beat); BEATS.forEach((ms, j) => at(ms, () => { this.slow.n = j + 1; this.io.sfx(j < 4 ? 'card' : 'drum'); this.draw(); if (j === 4) at(1190, () => { this.io.sfx('slap'); this.io.buzz(30); }); })); this.timers.push(setTimeout(() => this.step(), SLOWEND));
  }
  // The answer: they got it, or somebody stopped them
  answer(w) {
    const l = this.m.rec.lines[2].w, me = this.m.i, by = l.filter((i) => i !== w); if (!by.length) return; const whose = w === me ? 'your' : `${this.who(w)}'s`; this.io.sfx('stamp'); if (l.includes(w)) this.banner('So close!', `${and(by.map((i) => this.who(i)))} tied ${w === me ? 'you' : this.who(w)} on the last line`, 'high'); else this.banner('Stopped!', `${and(by.map((i) => this.who(i)))} stopped ${whose} sweep`, 'high'); if (by.includes(me)) this.io.buzz([50, 40, 90]);
  }
  reveal() { this.stage = 0; this.slow = null; this.stop(); this.over.hidden = true; this.io.close(); this.draw(); this.io.sfx('turn'); this.plan(); }
  plan(was) { const r = this.m.rec, w = this.stage === 2 ? this.chaser() : -1; if (w >= 0) { this.timers.push(setTimeout(() => this.tense(w), 1650)); return; } const big = r.sw >= 0 || r.half.length || r.col, wait = [950, 1750, 1750, was && r.sw < 0 ? 2500 : big ? 1800 : 1500, 2100, r.win.color ? 2000 : 1500][this.stage]; this.timers.push(setTimeout(() => this.step(), wait)); }
  skip() { this.stop(); if (this.slow) for (const e of this.els.values()) if (e.till > performance.now()) { e.till = 0; e.getAnimations?.().forEach((a) => a.finish()); } this.step(); }
  step() {
    const r = this.m?.rec; if (!r || this.stage >= END) return; let s = this.stage + 1; if (s === SWEEP && r.sw < 0 && !r.half.length) s++; if (s === COLOR && !r.col) s++; const was = this.slow; this.slow = null; this.stage = s; if (s === END) { this.settle(); return; } this.fx.querySelectorAll('.ban').forEach((e) => e.remove()); this.draw(); const me = this.m.i;
    if (s < SWEEP) { this.io.sfx('card'); this.timers.push(setTimeout(() => this.payLine(s - 1), 520)); if (was) this.answer(was.w); }
    if (s === SWEEP) {
      this.io.sfx('sweep'); const w = r.win.sweep; if (r.sw >= 0) { this.banner('Sweep!', `${this.who(r.sw)} won all three lines. Everybody pays double${w ? `, plus the ${money(w[1])} sweep pot` : ''}!`); this.payLine(0); setTimeout(() => this.payLine(1), 160); setTimeout(() => this.payLine(2), 320); if (r.sw === me) this.io.buzz([60, 40, 60, 40, 160]); if (w) setTimeout(() => this.potTo('sweep', w[0], w[1]), 350); }
      else { const l = [...new Set(r.half.map((q) => q[0]))], a = r.half.reduce((t, q) => t + q[1], 0); this.banner('Straight flush!', `${and(l.map((i) => this.who(i)))} ${l.length > 1 ? 'split' : l[0] === me ? 'win' : 'wins'} ${new Set(r.half.map((q) => q[2])).size > 1 ? 'the whole sweep pot' : 'half the sweep pot'}, ${money(a)}`); if (l.includes(me)) this.io.buzz([60, 40, 160]); setTimeout(() => r.half.forEach(([i, v]) => this.potTo('sweep', i, v)), 350); }
    }
    if (s === COLOR && r.win.color) { const [i, a] = r.win.color; this.io.sfx('sweep'); this.banner(`${this.who(i)} had the ${colName(r.col)}!`, `That wins the ${money(a)} color pot`); if (i === me) this.io.buzz([60, 40, 160]); setTimeout(() => this.potTo('color', i, a), 350); }
    this.plan(was);
  }
  settle() { this.stop(); this.slow = null; this.stage = END; this.fx.querySelectorAll('.ban').forEach((e) => e.remove()); this.draw(); const r = this.m.rec, me = r?.net[this.m.i]; if (me > 0) this.io.sfx('goal'); if (!this.over.hidden && this.over.dataset.w === 'book') this.book(); else this.after(); }
  // What a line is worth to somebody right now. A sweep is only doubled once all three lines are open, so nothing gives it away early.
  now(k, i) { const r = this.m.rec, d = r.lines[k].d[i] || 0; return r.sw >= 0 && this.stage < SWEEP ? d / 2 : d; }
  // Everybody's chips slide across to whoever won the line
  payLine(k) { const r = this.m?.rec; if (!r) return; const q = r.lines[k], half = r.sw >= 0 ? 2 : 1, take = q.w, any = q.d.some((x) => x < 0); if (!any) return; this.io.sfx('chips'); q.d.forEach((x, i) => { if (!(x < 0)) return; const a = this.mid(i, k); take.forEach((w, n) => { const b = this.mid(w, k); coins(Math.round(-x / half / take.length)).forEach((v, c) => this.fly(a, b, v, c * 75 + n * 40)); }); }); if (q.w.includes(this.m.i)) setTimeout(() => this.io.sfx('coin'), 480); }
  potTo(k, i, a) { const p = (this.pot.querySelector(`[data-p="${k}"]`) || this.pot).getBoundingClientRect(), to = this.head(i); if (!to) return; this.io.sfx('chips'); [...coins(a), ...coins(a)].slice(0, 10).forEach((v, c) => this.fly({ x: p.left + p.width / 2, y: p.top + p.height / 2 }, to, v, c * 70)); setTimeout(() => this.io.sfx('chips'), 420); }
  fly(a, b, v, wait) { if (!a || !b) return; const e = chip(v, 'flych'); this.fx.append(e); const jx = (Math.random() - 0.5) * 24, jy = (Math.random() - 0.5) * 18, lift = Math.min(70, Math.hypot(b.x - a.x, b.y - a.y) * 0.22); e.style.transform = `translate(${a.x}px,${a.y}px)`; e.style.opacity = 0; const T = (x, y, s, r) => `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`; try { const q = e.animate([{ transform: T(a.x, a.y, 0.6, 0), opacity: 0 }, { transform: T(a.x + jx, a.y + jy, 1, 60), opacity: 1, offset: 0.2 }, { transform: T((a.x + b.x) / 2 + jx, (a.y + b.y) / 2 - lift, 1.15, 200), opacity: 1, offset: 0.6 }, { transform: T(b.x + jx, b.y + jy * 0.5, 0.9, 360), opacity: 1, offset: 0.93 }, { transform: T(b.x, b.y, 0.5, 380), opacity: 0 }], { duration: 720, delay: wait, easing: 'cubic-bezier(.4,.1,.4,1)' }); q.onfinish = () => e.remove(); } catch { e.remove(); } setTimeout(() => e.remove(), 1600 + wait); }
  mid(i, k) { const e = this.cols.querySelector(`.cell[data-i="${i}"][data-k="${k}"]`)?.getBoundingClientRect(); return e && { x: e.left + e.width / 2, y: e.top + e.height / 2 }; }
  head(i) { const e = (this.m?.ph === 'show' || !this.m?.h.length ? this.cols.querySelector(`.ch2[data-i="${i}"]`) : this.strip.querySelector(`[data-i="${i}"]`))?.getBoundingClientRect(); return e && { x: e.left + e.width / 2, y: e.top + e.height / 2, b: e.bottom, l: e.left }; }
  banner(t, sub, cls = '') { const d = mk('div', 'ban ' + cls), b = mk('b', '', t); d.append(b, mk('span', '', sub)); this.fx.append(d); if (cls && b.scrollWidth > b.clientWidth) b.style.fontSize = Math.floor((parseFloat(getComputedStyle(b).fontSize) * b.clientWidth) / b.scrollWidth * 0.97) + 'px'; /* a long name still fits */ setTimeout(() => d.remove(), 2600); }
  // Where a chat bubble should come from
  seat(pid) { const i = this.m ? this.m.s.findIndex((s) => s.p === pid) : -1; return i < 0 ? null : this.head(i); }

  drawShow(P, m) {
    this.strip.textContent = ''; this.strip.dataset.k = ''; this.side.textContent = ''; this.side.dataset.k = ''; this.hint.textContent = ''; this.hint.className = ''; this.board.textContent = ''; this.rowEls = null; const r = m.ph === 'show' ? m.rec : null, st = r ? this.stage : 0, n0 = m.s.length, seats = []; for (let k = 0; k < n0; k++) { const i = ((m.i < 0 ? 0 : m.i) + k) % n0; if (m.s[i].in) seats.push(i); }
    const slow = r && st === 2 ? this.slow : null, n = Math.max(1, seats.length), gut = clamp((P.r - P.l) * 0.07, 50, 84), cw0 = Math.min(330, (P.r - P.l - gut) / n), L = P.l + (P.r - P.l - gut - cw0 * n) / 2, HH = clamp(P.H * 0.115, 36, 58), y0 = P.y0 + HH + 4, rh = (P.b - y0) / 3, nm = clamp(P.H * 0.047, 14, 22); let ch = rh - nm - 9, w = Math.min(ch / AR, 112); const inn = cw0 - 16, step = Math.min(w + 3, (inn - w) / 4); if (step < w * 0.5) w = inn / 3; ch = w * AR; const st2 = Math.min(w + 3, (inn - w) / 4);
    const key = JSON.stringify([m.n, m.ph, st, slow?.w, seats, P.W, P.H, m.s.map((s) => [s.n, s.m, s.ok, s.g]), m.pick]); if (this.cols.dataset.k !== key || !this.cols.firstChild) {
      this.cols.dataset.k = key; this.cols.textContent = ''; this.cols.style.setProperty('--nm', nm + 'px'); if (slow) { const d = mk('div', 'spot'); d.style.cssText = `left:${L - 3}px;top:${y0 + 2 * rh - 4}px;width:${gut + cw0 * n + 6}px;height:${rh + 4}px`; this.cols.append(d); } LINES.forEach((t, k) => { const d = mk('div', 'gut' + (st === k + 1 && !slow || slow && k === 2 ? ' on' : slow ? ' off' : '')); d.style.cssText = `left:${L}px;top:${y0 + k * rh}px;width:${gut - 6}px;height:${rh - 6}px`; d.append(chip(r?.sw >= 0 && st >= SWEEP ? r.lines[k].pay : m.vals[k]), mk('b', '', t)); this.cols.append(d); });
      seats.forEach((i, c) => {
        const s = m.s[i], x = L + gut + c * cw0, h = mk('div', 'ch2'), cv = mk('canvas'), t = mk('span'); this.io.bust(cv, s.c); h.dataset.who = s.p; if (i !== m.i) cv.dataset.hit = s.p; let bal = s.m; if (r) { r.lines.forEach((q, k) => { bal -= (q.d[i] || 0) - (st < k + 1 ? 0 : this.now(k, i)); }); for (const [, w, v] of owed(r, st)) if (w === i) bal -= v; } const b = mk('small', bal < 0 ? 'neg' : '', money(bal)); t.append(mk('b', '', s.n), b); h.style.setProperty('--c', CHARS[s.c].color); h.dataset.i = i; h.style.cssText += `left:${x + 3}px;top:${P.y0}px;width:${cw0 - 6}px;height:${HH}px`; h.append(cv, t); this.tapSeat(h, i); if (bal < 0) h.classList.add('low'); if (r && st >= END) { const v = r.net[i]; h.append(mk('strong', v > 0 ? 'up' : v < 0 ? 'dn' : '', money(v, true))); if (v > 0 && v === Math.max(...r.net.filter((q) => q !== null))) h.classList.add('best'); } else if (!r) h.append(mk('strong', s.ok ? 'up' : '', s.ok ? '✓' : '…')); if (i === m.i) h.classList.add('me'); if (slow) h.classList.add(i === slow.w ? 'hunt' : 'dim'); this.cols.append(h);
        for (let k = 0; k < 3; k++) { const q = r?.lines[k], open = r && st > k, d = mk('div', 'cell'); d.dataset.i = i; d.dataset.k = k; d.style.cssText = `left:${x + 3}px;top:${y0 + k * rh}px;width:${cw0 - 6}px;height:${rh - 5}px`; if (open) { d.append(mk('p', '', handName(m.H[i][k], cw0 < 230))); d.classList.add(q.w.includes(i) ? 'won' : 'lost'); const v = this.now(k, i); if (v) { const g = mk('em', v > 0 ? 'up' : 'dn', money(v, true)); if (st === k + 1 || (st === SWEEP && r.sw >= 0)) g.classList.add('pop'); d.append(g); } else if (q.w.length > 1 && q.w.includes(i)) d.append(mk('em', '', 'Tie')); } this.cols.append(d); }
      });
    }
    seats.forEach((i, c) => { const x = L + gut + c * cw0 + 8, mine = i === m.i, col = r?.win.color?.[0] === i && st >= COLOR ? colCards(r.col) : []; for (let k = 0; k < 3; k++) { const open = r && st > k, line = open || (mine && this.l[k].length === SIZE[k]) ? tidy(mine && !r ? this.l[k] : m.H?.[i]?.[k] || this.l[k]) : Array(SIZE[k]).fill(null); if (slow && k === 2 && m.H?.[i]) tidy(m.H[i][2]).slice(0, slow.n).forEach((card, j) => { line[j] = card; }); line.forEach((card, j) => { const e = this.put(mine && card !== null ? card : `s${i}l${k}c${j}`, card, x + j * st2, y0 + k * rh + 5, w, 40 + j, { slow: slow && k === 2 && j === slow.n - 1 ? (j === 4 ? 'peel' : 'turn') : '', cls: slow ? (k < 2 ? 'dim' : i === slow.w ? 'hot' : '') : col.includes(card) ? 'fit' : open && !r.lines[k].w.includes(i) ? 'lose' : '', src: this.deal ? { x: P.W / 2, y: -40 } : null, delay: this.deal ? c * 90 + (k * 5 + j) * 25 : 0 }); if (!e.dataset.c && card === null) e.dataset.f = 'null'; }); } });
    // What's going on, and the button that deals the next hand
    const T = this.title, host = this.io.host(), pick = m.pick >= 0 && !m.s[m.pick].b && st >= END, end = st >= END, mine = r?.net[m.i]; T.textContent = ''; const line = slow ? (P.W > 640 ? 'One more for the sweep…' : 'One more…') : r ? (st === 0 ? 'Here we go…' : st < SWEEP ? `${LINES[st - 1]}: ${and(r.lines[st - 1].w.map((i) => this.who(i)))} ${r.lines[st - 1].w.length > 1 ? 'tie' : r.lines[st - 1].w[0] === m.i ? 'win' : 'wins'}` : st === COLOR && !r.win.color ? `Nobody had both ${colName(r.col)}` : !end ? '' : mine === null || mine === undefined || m.i < 0 ? `Hand ${m.n}` : mine > 0 ? `You're up ${money(mine)}${P.W > 640 ? ' this hand' : ''}` : mine < 0 ? `You're down ${money(-mine)}${P.W > 640 ? ' this hand' : ''}` : 'You broke even') : m.i < 0 ? (m.s.filter((s) => !s.g).length < 4 ? 'You\'re in on the next hand' : 'The table is full, so you\'re watching') : 'You\'re in on the next hand'; T.append(mk('b', mine > 0 && end ? 'up' : mine < 0 && end ? 'dn' : '', line));
    if (r && end) { if (pick) { if (this.canPick()) { const b = mk('button', 'btn small gold', 'Pick cards'); b.onclick = () => { this.io.sfx('tap'); this.picker(); }; T.append(b); } else T.append(mk('span', '', `${this.who(m.pick)} ${m.pick === m.i ? 'are' : 'is'} picking the next cards…`)); } else if (host) { const b = mk('button', 'btn small gold', 'Next hand'); b.id = 'p-next'; b.onclick = () => { this.io.sfx('item'); const no = host.cm?.next?.(); if (no) this.io.note(no); }; T.append(b); } else T.append(mk('span', '', 'The host deals the next hand')); } else if (r && !end) T.append(mk('span', 'skip', 'Tap to speed up'));
  }

  // ------------------------------------------------------------ below zero
  after() { if (!this.below() && this.m?.ph === 'show') this.picker(); }
  // Somebody just went negative. Their own phone says so, big, once each time it happens; the host hears about the others.
  below() {
    const m = this.m; if (!m || !this.over.hidden || (m.ph === 'show' && this.stage < END)) return false; let mine = false; const host = !!this.io.host(), others = [];
    m.s.forEach((s, i) => { if (s.m >= 0) { this.low.delete(i); return; } if (this.low.has(i)) return; this.low.add(i); if (i === m.i) mine = true; else if (!s.b && !s.g) others.push(s.n); });
    const also = host && others.length ? `${and(others)} ${others.length > 1 ? 'are' : 'is'} negative${mine ? ' too' : '. Tap a name to buy them in'}.` : ''; if (!mine) { if (also) this.io.note(also); return false; } this.io.note('');
    const O = this.over, s = m.s[m.i], card = mk('div', 'card sc owe'), r = mk('div', 'row'), b = (t, cls, fn) => { const e = mk('button', 'btn ' + cls, t); e.onclick = () => { this.io.sfx('tap'); O.hidden = true; fn(); }; r.append(e); return e; }; O.dataset.w = 'owe'; O.textContent = '';
    card.append(mk('h2', '', 'You\'re negative'), mk('strong', '', money(s.m)), mk('p', '', `You're in for ${money(inFor(s))} and you owe ${money(-s.m)} on top of that. You can keep playing${host ? '' : ', or ask the host to buy you in'}.${also ? ' ' + also : ''}`)); if (host) b('Buy in', 'gold', () => this.bank(m.i)); b('Keep playing', host ? 'ghost' : 'gold', () => this.after()).id = 'p-owe'; card.append(r); O.append(card); O.hidden = false; this.io.sfx('bump'); this.io.buzz([80, 60, 80]); return true;
  }

  // ------------------------------------------------------------ color cards: the winner picks the next ones
  canPick() { const m = this.m; return m.pick >= 0 && (m.pick === m.i || (m.s[m.pick].g && !!this.io.host())); }
  picker() {
    const m = this.m; if (!m || m.pick < 0 || !this.canPick() || this.stage < END) return; const O = this.over, c = { r: m.col.r, red: m.col.red }, card = mk('div', 'card sc pk'); O.dataset.w = 'pick'; O.textContent = ''; card.append(mk('h2', '', m.pick === m.i ? `You won ${money(m.rec?.win.color?.[1] || 0)}! Pick the next color cards` : `Pick the next color cards for ${m.s[m.pick].n}`)); card.append(cardPicker(c, this.io.sfx, this.root)); const g = mk('div', 'gobar'), t = mk('p', 'cwait'), b = mk('button', 'btn gold'); b.id = 'p-pick'; const lab = () => { t.textContent = 'Whoever gets both cards next time wins the color pot.'; b.textContent = `Pick ${colName(c)}`; }; card.addEventListener('click', lab); lab(); b.onclick = () => { this.io.sfx('item'); O.hidden = true; this.io.send({ k: 'Pa', run: m.run, a: 'col', r: c.r, red: c.red }); }; g.append(t, b); card.append(g); O.append(card); O.hidden = false;
  }

  // ------------------------------------------------------------ the ledger
  book() {
    const m = this.m; if (!m) return; const O = this.over, host = this.io.host(), n = m.s.length, hidden = O.hidden, was = O.querySelector('.tw')?.scrollTop, card = mk('div', 'card sc bk'), x = mk('button', 'x', '×'), hide = m.ph === 'show' && this.stage < END ? m.n : -1; O.dataset.w = 'book'; O.textContent = ''; x.setAttribute('aria-label', 'Close'); x.onclick = () => { this.io.sfx('tap'); O.hidden = true; this.after(); }; card.append(x, mk('h2', '', 'The ledger'));
    const wrap = mk('div', 'tw'), T = mk('table'), th = mk('tr'), row = (name, vals, cls = '') => { const r = mk('tr', cls); r.append(mk('td', '', name)); for (const v of vals) { const d = mk('td', v > 0 ? 'win' : v < 0 ? 'dn' : ''); d.textContent = v === null || v === undefined ? '' : typeof v === 'string' ? v : money(v, true); r.append(d); } return r; }; th.append(mk('th')); m.s.forEach((s) => { const h = mk('th'), cv = mk('canvas'); this.io.bust(cv, s.c); h.style.setProperty('--c', CHARS[s.c].color); h.append(cv, mk('b', '', s.n)); th.append(h); }); const thead = mk('thead'), body = mk('tbody'), foot = mk('tfoot'); thead.append(th); body.append(row('Started with', m.s.map((s) => money(s.st)), 'plain'));
    const bal = Array(n).fill(0); this.log.forEach((q, k) => {
      if (q.sit) { bal[q.sit[0]] = q.sit[1]; return; } if (q.buy) { bal[q.buy[0]] += q.buy[1]; body.append(row(q.buy[1] > 0 ? 'Bought in' : 'Taken back', m.s.map((_, i) => (i === q.buy[0] ? q.buy[1] : null)), 'plain')); return; } if (Array.isArray(q.col)) return; if (q.muck) { body.append(row(`Hand ${q.muck} mucked`, m.s.map(() => '–'), 'plain')); return; } if (!q.lines || q.n === hide) return; q.net.forEach((v, i) => { bal[i] += v || 0; });
      const r = row(`${q.sw >= 0 ? '★ ' : ''}Hand ${q.n}`, m.s.map((_, i) => q.net[i] ?? null), 'tapme'); r.onclick = () => { this.io.sfx('tap'); this.page(k); }; body.append(r); 
    });
    const now = m.s.map((s, i) => (hide >= 0 ? bal[i] : s.m)), fr = mk('tr'), inn = mk('tr', 'inr'); inn.append(mk('td', '', 'In for')); m.s.forEach((s) => inn.append(mk('td', '', money(inFor(s))))); fr.append(mk('td', '', 'Has now')); now.forEach((v) => fr.append(mk('td', v < 0 ? 'dn' : '', money(v)))); const ov = mk('tr', 'ovr'); ov.append(mk('td', '', 'Up or down')); now.forEach((v, i) => { const d = v - inFor(m.s[i]); ov.append(mk('td', d > 0 ? 'win' : d < 0 ? 'dn' : '', money(d, true))); }); foot.append(inn, fr, ov); T.append(thead, body, foot); wrap.append(T); card.append(wrap);
    const brought = m.s.reduce((a, s) => a + inFor(s), 0), pots = inPots(m), have = m.s.reduce((a, s) => a + s.m, 0), g = mk('div', 'gobar'), note = mk('p', 'cwait', `${this.log.some((q) => q.lines && q.n !== hide) ? 'Tap a hand to see who paid who. ' : ''}${Object.keys(m.pots).length ? `Players ${money(have)} + ${Object.keys(m.pots).length > 1 ? 'pots' : 'pot'} ${money(pots)} = ` : 'All the money: '}${money(brought)}${have + pots === brought ? ' ✓' : ''}`); g.append(note); const b = (t, cls, fn) => { const e = mk('button', 'btn small ' + cls, t); e.onclick = () => { this.io.sfx('tap'); fn(); }; g.append(e); return e; };
    if (host) { b('Buy in', 'gold', () => this.bank()).id = 'p-buy'; b('End the night', '', () => this.stopNight()).id = 'p-end'; } card.append(g); O.append(card); O.hidden = false; const w = O.querySelector('.tw'); w.scrollTop = hidden ? 1e5 : was ?? 0;
  }
  // One hand on its own page: who paid who, and what it came to
  page(k) {
    const q = this.log[k], O = this.over, m = this.m, card = mk('div', 'card sc bk'), x = mk('button', 'x', '×'), l = mk('div', 'tw sy'), g = mk('div', 'gobar'), b = mk('button', 'btn small', 'Back to the ledger'), tot = mk('div', 'tot'); O.dataset.w = 'page'; O.textContent = ''; x.setAttribute('aria-label', 'Close'); x.onclick = () => { this.io.sfx('tap'); O.hidden = true; this.after(); }; b.onclick = () => { this.io.sfx('tap'); this.book(); }; for (const [h, t] of this.story(q)) { const p = mk('p'); p.append(mk('b', '', h), mk('span', '', t)); l.append(p); }
    q.net.forEach((v, i) => { if (v === null) return; const s = mk('span'); s.append(mk('b', '', m.s[i].n), mk('strong', v > 0 ? 'win' : v < 0 ? 'dn' : '', money(v, true))); tot.append(s); }); g.append(tot, b); card.append(x, mk('h2', '', `Hand ${q.n}`), l, g); O.append(card);
  }
  // One hand, in words: [what, who paid who]
  story(q) {
    const N = (i) => this.m.s[i]?.n || '?', out = [], put = [q.put.sweep && `${money(q.put.sweep)} in the sweep pot`, q.put.color && `${money(q.put.color)} in the color pot`].filter(Boolean); if (put.length) out.push([put.length > 1 ? 'Pots' : 'Pot', `Everybody put ${and(put)}.`]); if (q.sw >= 0) out.push(['Sweep', `${N(q.sw)} won all three lines, so every line paid double.`]);
    q.lines.forEach((l, k) => { const lose = l.d.map((v, i) => [v, i]).filter(([v]) => v < 0).map(([, i]) => N(i)); out.push([LINES[k], !lose.length ? 'A tie, so nobody paid.' : l.w.length > 1 ? `${and(l.w.map(N))} tied and split ${money(l.pay * lose.length)} from ${and(lose)}.` : `${and(lose)} ${lose.length > 1 ? 'each ' : ''}paid ${N(l.w[0])} ${money(l.pay)}.`]); });
    if (q.win.sweep) out.push(['Sweep pot', `${N(q.win.sweep[0])} won all ${money(q.win.sweep[1])}.`]); for (const [i, v, k] of q.half) out.push(['Sweep pot', `${N(i)} won the ${LINES[k].toLowerCase()} with a straight flush and took ${money(v)}, ${q.half.filter((h) => h[2] === k).length > 1 ? 'a share of ' : ''}half the pot.`]);
    if (q.col) out.push(['Color cards', q.win.color ? `${N(q.win.color[0])} had the ${colName(q.col)} and won ${money(q.win.color[1])}.` : `Nobody had both ${colName(q.col)}, so the ${money(q.pots.color)} stays.`]); return out;
  }
  // The host buys somebody in again. The amount is already filled in with what everybody started with, so it's one tap.
  bank(first) {
    this.io.sheet((b) => {
      b.append(mk('h2', '', 'Buy in'), mk('p', '', 'Tap Add, or type a different amount first.')); const rows = []; this.m.s.forEach((s, i) => {
        if (s.g) return; const r = mk('div', 'numrow bank'), n = mk('input', 'num wide'), cv = mk('canvas'), nm = mk('span'), cur = mk('small'), usual = this.m.start || 50000, show = () => { const q = this.m?.s[i]; if (!q) return; cur.textContent = ''; cur.append('In for ', mk('strong', '', money(inFor(q))), ', has ', mk('strong', q.m < 0 ? 'neg' : '', money(q.m))); }, reset = () => { n.value = money(usual); };
        this.io.bust(cv, s.c); cv.style.setProperty('--c', CHARS[s.c].color); nm.append(mk('b', '', s.n), cur); n.type = 'text'; n.inputMode = 'decimal'; n.maxLength = 10; n.enterKeyHint = 'done'; n.autocomplete = 'off'; n.setAttribute('aria-label', `How much ${s.n} buys in for`); n.onfocus = () => { n.value = ''; }; n.onblur = () => { if (!cents(n.value)) reset(); }; n.oninput = () => { n.value = n.value.replace(/[^\d.,$]/g, ''); }; n.onkeydown = (e) => { if (e.key === 'Enter') n.blur(); };
        const act = (sg) => { const v = cents(n.value); if (!v) { this.io.sfx('bump'); reset(); return; } const no = this.io.host()?.cm?.buy(i, sg * v); if (no) { this.io.sfx('bump'); this.io.note(no); return; } n.blur(); reset(); show(); r.classList.remove('did'); void r.offsetWidth; r.classList.add('did'); };
        const add = mk('button', 'btn small gold', 'Add'), take = mk('button', 'btn small ghost', 'Take back'); add.onclick = () => act(1); take.onclick = () => act(-1); reset(); show(); r.append(cv, nm, n, add, take); if (i === first) r.classList.add('sel'); rows.push([i === first, r]);
      }); rows.sort((x, y) => y[0] - x[0]).forEach(([, r]) => b.append(r));
    });
  }
  stopNight() { this.io.sheet((b, btn) => { b.append(mk('h2', '', 'End the night?'), mk('p', '', `Everybody sees what they won or lost and who owes who. ${this.m.ph === 'set' ? 'The hand you\'re in now won\'t count. ' : ''}${inPots(this.m) > 0 ? `The ${money(inPots(this.m))} still in the ${Object.keys(this.m.pots).length > 1 ? 'pots' : 'pot'} goes back to the people who put it in.` : ''}`)); const r = mk('div', 'row'); r.append(btn('End it', '', () => { this.io.close(); this.io.host()?.cm?.finish?.(); }), btn('Keep playing', 'ghost', () => this.io.close())); b.append(r); }); }
}

// Thirteen numbers and two colors, with the two cards you get. Changes c as you tap.
export function cardPicker(c, sfx, root) {
  const d = mk('div', 'cpk'), nums = mk('div', 'nums'), two = mk('div', 'two'), cols = mk('div', 'cols2'), draw = () => { [...nums.children].forEach((b) => b.classList.toggle('on', +b.dataset.r === c.r)); [...cols.children].forEach((b) => b.classList.toggle('on', (b.dataset.red === '1') === c.red)); two.textContent = ''; for (const k of colCards(c)) { const i = mk('i', 'mc'); i.style.backgroundPosition = place(k); two.append(i); } };
  for (const r of [1, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) { const b = mk('button', '', { 1: 'A', 13: 'K', 12: 'Q', 11: 'J' }[r] || String(r)); b.dataset.r = r; b.setAttribute('aria-label', rankWord(r)); b.onclick = () => { sfx('tap'); c.r = r; draw(); }; nums.append(b); } for (const red of [true, false]) { const b = mk('button', red ? 'rd' : 'bl', red ? 'Red' : 'Black'); b.dataset.red = red ? 1 : 0; b.onclick = () => { sfx('tap'); c.red = red; draw(); }; cols.append(b); } if (!root) deckSheets().then((s) => d.style.setProperty('--big', `url(${s.big})`)); draw(); const rt = mk('div', 'rt'); rt.append(nums, cols); d.append(two, rt); return d;
}
