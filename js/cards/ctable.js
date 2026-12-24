// Con Con on each phone: your hand, the pairs on the table, everybody else, and every card that flies between them.
import { OPEN, RANKS, isJ, suit, rank, cardName, makeMeld, meldPts, ways, wayKey, hitMeld, hitWays, swapMeld, bestSplit, conCon } from './rules.js';
import { deckSheets, place, placeAs, drawFelt } from './cart.js';
import { CHARS } from '../const.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mk = (tag, cls = '', txt = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== '') e.textContent = txt; return e; };
const bySuit = (a, b) => isJ(a) - isJ(b) || [0, 1, 2, 3].indexOf(suit(a)) - suit(b) || rank(a) - rank(b), WORD = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' }, SUIT = ['spades', 'hearts', 'clubs', 'diamonds'], setId = (g) => [...g].sort((a, b) => a - b).join(), faceAt = (q, i) => q.u[i] * 13 + ((q.r[i] - 1) % 13), byRank = (a, b) => isJ(a) - isJ(b) || rank(a) - rank(b) || suit(a) - suit(b);

export class CardTable {
  // io: { send, sfx(name), buzz(pattern), note(text), bust(canvas, char), host() -> Host or null, open(), menu(), sheet(build), close(), end(msg) }
  constructor(root, io) {
    this.io = io; this.root = root; this.active = false; this.els = new Map(); this.order = []; this.sel = new Set(); this.sets = []; this.picks = new Map(); this.sort = 'suit'; this.pos = {}; this.drag = null; this.busy = 0; this.seen = 0;
    const q = (s) => root.querySelector(s); this.felt = q('#c-felt'); this.box = q('#c-cards'); this.strip = q('#c-seats'); this.hint = q('#c-hint'); this.chips = q('#c-chips'); this.main = q('#c-main'); this.tools = q('#c-tools'); this.deckN = q('#c-deckn'); this.marks = q('#c-marks'); this.score = q('#c-score');
    this.tools.append(this.tool('Sort', () => this.resort()), this.tool('Find pairs', () => this.find())); q('#c-menu').onclick = () => { io.sfx('tap'); io.menu(); }; q('#c-pts').onclick = () => { io.sfx('tap'); this.scores(); };
    // A tap on a card is only ever that: without this the phone also clicks whatever button shows up under the finger
    root.addEventListener('touchend', (e) => { if (e.target.closest('.cd') && e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('pointerdown', (e) => this.down(e)); root.addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, (e) => this.up(e, n === 'pointercancel')); addEventListener('resize', () => { if (this.active) this.resize(); });
  }
  tool(t, fn, cls = '') { const b = mk('button', 'cb ' + cls, t); b.onclick = () => fn(); return b; }

  msg(m) {
    if (m.k === 'Cx') { if (this.active) { this.io.sfx('bump'); this.io.note(m.why); this.draw(); } return; }
    if (m.k === 'Cend') { this.active = false; this.io.end(m); return; } if (m.k !== 'Cs') return;
    const old = this.m, fresh = !old || old.run !== m.run || old.r !== m.r; if (!fresh && m.v < old.v) return; this.m = m; this.me = m.s[m.i] || null;
    if (!this.active) { this.active = true; this.run = null; this.io.open(); deckSheets().then((s) => { this.root.style.setProperty('--big', `url(${s.big})`); this.root.style.setProperty('--mini', `url(${s.mini})`); document.body.style.setProperty('--mini', `url(${s.mini})`); for (const e of [this.root, document.body]) e.style.setProperty('--jk', `url(${s.jk})`); }); }
    if (fresh || this.run !== m.run) { this.run = m.run; this.clear(); this.order = [...m.h].sort(bySuit); this.sets = []; this.picks.clear(); this.sel.clear(); this.fresh = true; this.closed = false; this.sort = 'suit'; this.own = false; if (!this.score.hidden) this.score.hidden = true; this.built = null; }
    else { const have = new Set(m.h); this.order = this.order.filter((c) => have.has(c)); for (const c of m.h) if (!this.order.includes(c)) this.order.push(c); this.sets = this.sets.filter((s) => s.every((c) => have.has(c))); for (const c of this.sel) if (!have.has(c)) this.sel.delete(c); }
    this.from = {}; const mine = m.t === m.i && m.i >= 0 && m.ph !== 'score', was = old && old.run === m.run && old.t === old.i && old.ph !== 'score' && old.r === m.r; for (const e of m.e) this.event(e, m);
    if (was && !mine && !this.own) this.order.sort(this.sort === 'suit' ? bySuit : byRank); if (mine && !was) { this.io.buzz(40); if (!fresh) this.io.sfx('turn'); } if (m.tk !== null && mine && !this.me.d && !this.me.k) { const b = bestSplit(m.h, m.tk); if (b.pts >= OPEN) this.sets = b.melds.map((q) => q.c); } // you picked it up to go down: lay the pairs out ready
    if (!this.pos.W || fresh) this.resize(); else this.draw(); if (m.ph === 'score') { clearTimeout(this.st); this.st = setTimeout(() => { if (this.active && this.m.ph === 'score') this.scores(true); }, fresh ? 0 : 1700); } else if (this.auto) { this.auto = false; this.score.hidden = true; }
  }
  who(i) { return i === this.m.i ? 'You' : this.m.s[i]?.n || '?'; }
  event([k, i, a, b], m) {
    const io = this.io, me = i === m.i, say = (t, big) => this.bubble(i, t, big);
    switch (k) {
      case 'deal': io.sfx('deal'); break; case 'draw': io.sfx('card'); this.from.draw = i; break; case 'take': io.sfx('card'); this.from.take = [i, a]; if (!me) say(`Took the ${cardName(a)}`); break; case 'undo': io.sfx('card'); this.from.undo = i; break;
      case 'disc': io.sfx('slap'); this.from.disc = [i, a]; break; case 'down': io.sfx('item'); this.from.meld = i; if (!me) say(`Down with ${a}!`, true); break; case 'more': io.sfx('checkpoint'); this.from.meld = i; if (!me) say('More pairs!'); break; case 'hit': io.sfx('coin'); this.from.meld = i; if (!me) say('Hit!'); break;
      case 'swap': io.sfx('joker'); this.from.meld = i; if (!me) say('Got the joker!', true); break; case 'joker': io.sfx('joker'); if (!me) say(a > 1 ? `I have ${a} jokers!` : 'Joker!', true); break; case 'con': io.sfx('roar'); io.buzz([60, 60, 120]); say('Going for CON CON!', true); break;
      case 'kill': io.sfx('burn'); (this.from.kill ||= []).push([i, a]); io.note(`All four suits! The ${WORD[rank(a[0])] || RANKS[rank(a[0])]}s go in the throw pile.`); break;
      case 'shuf': io.sfx('deal'); io.note('Out of cards, so the pile was shuffled.'); break; case 'gone': io.note(`${this.who(i)} dropped out. The computer plays for them until they're back.`); break; case 'back': io.note(`${this.who(i)} is back!`); break;
      case 'win': io.sfx(i === m.i ? 'win' : 'goal'); if (i >= 0) { say(a ? 'CON CON!!!' : i === m.i ? 'You won it!' : 'I\'m out!', true); if (i === m.i) io.buzz([60, 40, 60, 40, 160]); } break;
    }
  }

  // ------------------------------------------------------------ where everything goes
  resize() {
    const W = innerWidth, H = innerHeight, p = getComputedStyle(document.documentElement), px = (n) => parseFloat(p.getPropertyValue(n)) || 0, sl = Math.max(px('--sal'), 0) + 14, sr = Math.max(px('--sar'), 0) + 14, sb = Math.min(px('--sab'), 16) + 10, st = px('--sat') + 10; drawFelt(this.felt, W, H, devicePixelRatio || 1);
    const top = st + clamp(H * 0.145, 44, 58), hh = clamp(H * 0.31, 78, 190), hw = hh * 0.7, col = clamp(W * 0.155, 104, 150), P = this.pos = { W, H, l: sl, r: W - sr, t: top, b: H - sb, hh, hw, hy: H - sb - hh, hr: W - sr - col - 10, col }; const ph = clamp(H * 0.235, 62, 100); Object.assign(P, { ph, pw: ph * 0.7, py: top + 10, hintY: P.hy - 45 }); P.mx = P.l + P.pw * 2 + 30; P.my = top + 8; P.mw = P.r - P.mx; P.mh = P.hintY - P.my - 2;
    const s = this.root.style; for (const [k, v] of Object.entries({ st, sl, sr, top: top - st, hint: P.hintY, col, hy: P.hy, hh, px: P.l, py: P.py, pw: P.pw, ph })) s.setProperty('--' + k, v + 'px'); this.draw(true);
  }
  // Where a chat bubble should come from
  seat(pid) { const i = this.m ? this.m.s.findIndex((s) => s.p === pid) : -1; return i < 0 ? null : this.seatAt(i); }
  seatAt(i) { if (i === this.m.i || i < 0) return { x: (this.pos.l + this.pos.hr) / 2, y: this.pos.hy + this.pos.hh * 0.6 }; const e = this.strip.querySelector(`[data-i="${i}"] canvas`); if (!e) return { x: this.pos.W / 2, y: 20 }; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  clear() { for (const e of this.els.values()) e.remove(); this.els.clear(); this.marks.textContent = ''; }

  // Put one card somewhere. New ones start from `src` and fly in.
  put(c, x, y, w, z, o = {}) {
    let e = this.els.get(c); const h = w / 0.7, at = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${o.rot || 0}deg)`, mini = !!o.mini; if (!e) { e = mk('div', 'cd'); e.dataset.c = c; const s = o.src || { x: x + w / 2, y: y + h / 2 }; e.style.width = w + 'px'; e.style.height = h + 'px'; e.style.transform = `translate3d(${s.x - w / 2}px,${s.y - h / 2}px,0) rotate(${o.src ? 40 : 0}deg) scale(${o.src ? 0.6 : 1})`; this.box.append(e); this.els.set(c, e); if (o.src) e.getBoundingClientRect(); }
    const as = o.as ?? -1; if (e.mini !== mini || e.as !== as) { e.mini = mini; e.as = as; e.classList.toggle('sm', mini); e.classList.toggle('jk', as >= 0); e.style.backgroundPosition = as >= 0 ? placeAs(as) : place(c); } e.style.transitionDelay = o.delay ? o.delay + 'ms' : ''; e.style.width = w + 'px'; e.style.height = h + 'px'; e.style.transform = at; e.style.zIndex = z; e.className = `cd${mini ? ' sm' : ''}${as >= 0 ? ' jk' : ''}${o.cls ? ' ' + o.cls : ''}${this.drag?.c === c && this.drag.on ? ' drag' : ''}`; this.kept.add(c); return e;
  }

  draw(jump) {
    const m = this.m, P = this.pos; if (!m || !P.W || !this.active) return; this.kept = new Set(); const F = this.from || {}, me = this.me, mine = m.t === m.i && m.ph !== 'score', playing = m.ph !== 'score', dealt = this.fresh; this.fresh = false; this.root.classList.toggle('jump', !!jump && !dealt); this.root.classList.toggle('mine', mine);
    this.seats(m); const deckAt = { x: P.l + P.pw / 2, y: P.py + P.ph / 2 }, discX = P.l + P.pw + 12, want = mine && m.ph === 'draw';
    // Piles
    this.root.classList.toggle('draw', want); this.deckN.textContent = m.dk; this.root.classList.toggle('nodeck', !m.dk); m.top.forEach((c, i, l) => { const lastOne = i === l.length - 1; this.put(c, discX, P.py, P.pw, 20 + i, { rot: lastOne ? ((c * 7) % 9) - 4 : ((c * 7) % 21) - 10, src: F.kill?.some(([, l]) => l.includes(c)) ? this.seatAt(F.kill.find(([, l]) => l.includes(c))[0]) : F.disc?.[1] === c ? this.seatAt(F.disc[0]) : F.undo !== undefined ? this.seatAt(F.undo) : null, cls: lastOne && want ? 'glow' : '' }); }); this.root.classList.toggle('nodisc', !m.top.length);
    // Pairs on the table, shrunk until they all fit
    const M = m.m, cards = [...this.sel], ready = mine && m.ph === 'play' && (me?.d || me?.k); let w = clamp(P.H * 0.165, 38, 78), rows; const gap = 12; for (; w > 17; w -= 1.5) { const st = w * 0.56, h = w / 0.7 + 9; rows = [[]]; let x = 0; for (const q of M) { const mw = w + st * (q.c.length - 1); if (x && x + mw > P.mw) { rows.push([]); x = 0; } rows[rows.length - 1].push([q, x, mw]); x += mw + gap; } if (rows.length * h <= P.mh + 4) break; }
    this.hits = []; this.marks.textContent = ''; const st = w * 0.56, mh = w / 0.7; rows.forEach((row, ri) => row.forEach(([q, x, mw]) => { const X = P.mx + x, Y = P.my + ri * (mh + 9), fits = ready && cards.length && (cards.length === 1 && swapMeld(q, cards[0]) ? 'swap' : (!me.k || !m.hit) && hitWays(q, cards).length ? 'hit' : ''); q.c.forEach((c, i) => this.put(c, X + i * st, Y, w, 40 + i, { mini: true, as: isJ(c) ? faceAt(q, i) : -1, cls: fits ? 'fit' : '', src: F.meld !== undefined ? this.seatAt(F.meld) : null })); this.hits.push({ id: q.id, x: X, y: Y, w: mw, h: mh, fits }); const b = mk('i', 'own'); b.style.cssText = `left:${X}px;top:${Y + mh + 2}px;width:${mw}px;background:${CHARS[m.s[q.by]?.ch]?.color || '#fff'}`; this.marks.append(b); }));
    // My hand: pairs you have set aside first, then the rest
    if (me) {
      const flat = this.sets.flat(), rest = this.order.filter((c) => !flat.includes(c)), groups = [...this.sets, rest].filter((g) => g.length), n = this.order.length, gp = groups.length > 1 ? 13 : 0, room = P.hr - P.l - P.hw - gp * (groups.length - 1), step = Math.min(P.hw * 0.86, n > 1 ? room / (n - 1) : 0), total = P.hw + step * (n - 1) + gp * (groups.length - 1); let x = P.l + Math.max(0, (P.hr - P.l - total) / 2), k = 0; this.spots = []; const canHit = ready && !cards.length ? new Set(this.order.filter((c) => c !== undefined && (M.some((q) => swapMeld(q, c)) || ((!me.k || !m.hit) && M.some((q) => hitMeld(q, c)))))) : new Set();
      for (const g of groups) { const set = g !== rest, x0 = x, w = set ? this.asMeld(g) : null, sure = set && this.settled(g); for (const c of w ? w.c : g) { const up = this.sel.has(c), dg = this.drag?.on && this.drag.c === c; this.spots.push([c, x]); if (!dg) this.put(c, x, P.hy - (up ? 16 : set ? 6 : 0), P.hw, 100 + k, { as: sure && isJ(c) ? faceAt(w, w.c.indexOf(c)) : -1, cls: `h${up ? ' up' : ''}${set ? ' set' : ''}${m.dw === c && mine && m.ph === 'play' && !up ? ' new' : ''}${canHit.has(c) ? ' can' : ''}`, src: dealt || F.draw === m.i ? deckAt : F.meld === m.i ? { x: P.mx + 60, y: P.my + 30 } : null, delay: dealt ? k * 55 : 0 }); else this.kept.add(c); k++; x += step; } if (set) { const t = mk('b', 'ctag', w ? meldPts(w) : '?'); t.style.cssText = `left:${x0 + (step * (g.length - 1) + (g !== groups[groups.length - 1] ? step : P.hw)) / 2}px;top:${P.hy + P.hh - 24}px`; this.marks.append(t); } x += gp; }
    }
    // Whatever left the table flies to whoever took it
    for (const [c, e] of this.els) if (!this.kept.has(c)) { this.els.delete(c); if (F.take?.[1] === c && F.take[0] !== m.i) { const s = this.seatAt(F.take[0]); e.style.zIndex = 600; e.style.transform = `translate3d(${s.x - P.pw / 2}px,${s.y - P.ph / 2}px,0) scale(.35) rotate(30deg)`; e.style.opacity = 0; setTimeout(() => e.remove(), 380); } else e.remove(); }
    if (F.draw !== undefined && F.draw !== m.i) this.fly(deckAt, this.seatAt(F.draw)); if (dealt) m.s.forEach((s, i) => { if (i !== m.i) for (let k = 0; k < 4; k++) this.fly(deckAt, this.seatAt(i), k * 130 + i * 40); }); this.from = {}; this.buttons(m, mine, playing);
  }
  fly(a, b, wait = 0) { const P = this.pos, e = mk('div', 'cd fly'); e.style.cssText = `width:${P.pw}px;height:${P.ph}px;z-index:500;transform:translate3d(${a.x - P.pw / 2}px,${a.y - P.ph / 2}px,0)`; e.style.backgroundPosition = place(null); this.box.append(e); setTimeout(() => { e.style.transform = `translate3d(${b.x - P.pw / 2}px,${b.y - P.ph / 2}px,0) scale(.35) rotate(-25deg)`; e.style.opacity = 0.2; }, wait + 20); setTimeout(() => e.remove(), wait + 420); }

  seats(m) {
    const key = m.s.map((s) => s.p + s.n + s.ch).join() + m.i; if (this.built !== key) { this.built = key; this.strip.textContent = ''; const n = m.s.length, from = Math.max(0, m.i), l = []; for (let k = 1; k <= n; k++) { const i = (from + k) % n; if (i !== m.i) l.unshift(i); } for (const i of l) { const s = m.s[i], d = mk('button', 'st'), cv = mk('canvas'), t = mk('span'); d.dataset.i = i; d.dataset.who = d.dataset.hit = s.p; this.io.bust(cv, s.ch); d.style.setProperty('--c', CHARS[s.ch].color); t.append(mk('b', '', s.n), mk('small')); d.append(cv, t, mk('i'), mk('em')); d.onclick = () => this.scores(); this.strip.append(d); } this.strip.classList.toggle('roomy', l.length < 4); }
    // Tight tiles show the score, and turn green for down
    const slim = this.strip.firstChild?.offsetWidth < 108; for (const d of this.strip.children) { const i = +d.dataset.i, s = m.s[i]; d.classList.toggle('on', m.t === i && m.ph !== 'score'); d.classList.toggle('dn', !!s.d); d.classList.toggle('gone', s.g); d.classList.toggle('con', s.k); d.querySelector('small').textContent = s.k ? 'Con Con!' : slim ? `${String(s.x).replace('-', '−')} pts` : s.d ? `Down ${s.d}` : 'Not down'; d.querySelector('em').textContent = s.c; d.querySelector('i').textContent = String(s.x).replace('-', '−'); }
    this.root.querySelector('#c-pts').textContent = this.me ? `${String(this.me.x).replace('-', '−')} pts` : 'Scores'; this.root.querySelector('#c-round').textContent = `Game ${m.r} of ${m.R}`;
  }
  bubble(i, t, big) { const s = this.seatAt(i), me = i === this.m.i, b = mk('div', 'csay' + (big ? ' big' : '') + (me ? ' me' : ''), t); b.style.top = (me ? this.pos.hintY - 8 : s.y) + 'px'; for (const o of [...this.root.querySelectorAll('.csay')]) if (o.dataset.i === String(i)) o.remove(); b.dataset.i = i; this.root.append(b); const bw = b.offsetWidth; b.style.left = clamp(me ? s.x : s.x + 24, me ? bw / 2 + 10 : 10, innerWidth - (me ? bw / 2 : bw) - 10) + 'px'; setTimeout(() => b.remove(), big ? 2300 : 1500); }

  // ------------------------------------------------------------ what you can do right now
  buttons(m, mine, playing) {
    const me = this.me, sel = [...this.sel], need = OPEN, sum = this.total(), B = [], C = []; let h = ''; const add = (t, cls, fn) => B.push(this.tool(t, fn, cls)), chip = (t, cls, fn) => C.push(this.tool(t, fn, cls)), act = (a, o = {}) => this.act(a, o);
    if (!me) h = 'You\'re in from the next game. Watch this one!'; else if (!playing) h = m.res?.w >= 0 ? `${this.who(m.res.w)} won this one` : 'Nobody won this one'; else if (!mine) { const s = m.s[m.t]; h = (sum && !me.d ? `Your pairs make ${sum} of ${need}. ` : '') + (m.ph === 'draw' ? `${s.n}'s turn` : `${s.n} is thinking…`); }
    else if (m.ph === 'draw') h = m.top.length ? 'Your turn. Tap the pile to draw, or take the top card.' : 'Your turn. Tap the pile to draw.';
    else {
      const g = sel.length > 2 ? makeMeld(sel) : null; if (me.k) { h = conCon(m.h) ? 'You did it! Lay down your Con Con!' : `Con Con: 10 in a row, plus a pair.${m.hit ? '' : ' One hit allowed.'} Throw a card away.`; if (conCon(m.h)) add('CON CON!', 'gold', () => act('win')); }
      else if (!me.d) { h = m.tk !== null ? 'Go down with the card you took, or put it back.' : sum ? (sum >= need ? `${sum} points. You can go down!` : `${sum} of ${need} points to go down`) : `You need ${need} points in pairs to go down. Or throw a card away.`; if (g) add(`Make a pair (${meldPts(g)})`, 'blue', () => this.setAside(sel)); if (this.sets.length && sum >= need) add(`Go down (${sum})`, 'gold', () => this.goDown()); }
      else { h = m.tk !== null ? 'Use the card you took, or put it back.' : 'Lay down more pairs, tap a glowing pair to hit it, or throw a card away.'; if (g && sel.length < m.h.length) add(`Lay down (${meldPts(g)})`, 'gold', () => this.pick(ways(sel), (k) => this.act('down', { m: [sel], w: [k] }))); else if (this.sets.length) add(`Lay down (${sum})`, 'gold', () => this.goDown()); }
      const jq = (me.d || me.k) && sel.length === 1 && m.m.find((q) => swapMeld(q, sel[0])); if (jq) add('Take joker', 'gold', () => act('swap', { m: jq.id, c: sel[0] }));
      if (sel.length === 1 && (m.tk === null || (me.k && m.tk !== sel[0]))) add(m.h.length === 1 ? 'Throw it. You win!' : 'Throw away', m.h.length === 1 ? 'gold' : 'red', () => this.toss(sel[0])); if (m.tk !== null && !me.k) chip('Put it back', '', () => act('back'));
      const jk = m.h.filter((c) => isJ(c) && !m.told.includes(c)).length; if (me.d && jk) chip(jk > 1 ? 'Call your jokers' : 'Call your joker', 'gold', () => act('joker'));
    }
    if (me && playing && mine && !me.d && !me.k && this.longRun(m.h) >= 7) chip('Go for Con Con', '', () => this.askCon()); this.hint.textContent = h; this.hint.classList.toggle('on', mine); this.main.replaceChildren(...B.slice(0, 2)); this.chips.replaceChildren(...C); this.tools.hidden = !me || !playing; this.tools.style.visibility = B.length > 1 ? 'hidden' : ''; // two big buttons need the room
  }
  longRun(h) { const j = h.filter(isJ).length; let best = 0; for (let s = 0; s < 4; s++) { const R = new Set(h.filter((c) => !isJ(c) && suit(c) === s).map(rank)); if (R.has(1)) R.add(14); for (let a = 1; a <= 14; a++) { let left = j, n = 0; for (let k = a; k <= 14; k++) { if (R.has(k)) n++; else if (left > 0) { left--; n++; } else break; } best = Math.max(best, n); } } return best; }
  act(a, o) { if (!this.m) return; this.io.send({ k: 'Ca', run: this.m.run, a, ...o }); this.sel.clear(); }
  goDown() { const s = this.sets.map((g) => [...g]); if (s.flat().length >= this.m.h.length) { const u = s.findIndex((g) => g.length > 3); this.io.sfx('bump'); this.io.note(u < 0 ? 'Keep one card to throw away. Split one pair up first.' : 'Keep one card to throw away. Take one out of your biggest pair.'); return; } const open = s.find((g) => !this.settled(g)); if (open) { this.pick(ways(open), (k) => { this.picks.set(setId(open), k); this.goDown(); }); return; }
    const sum = this.total(); if (!this.me.d && sum < OPEN) { this.picks.clear(); this.io.sfx('bump'); this.io.note(`With the joker there you only have ${sum}. You need ${OPEN}.`); this.draw(); return; } this.act('down', { m: s, w: s.map((g) => wayKey(this.asMeld(g))) }); this.sets = []; this.picks.clear();
  }
  // A joker that could be more than one card: these remember what the player said it is
  asMeld(g) { const l = ways(g), k = this.picks.get(setId(g)); return l.find((q) => wayKey(q) === k) || l[0]; }
  settled(g) { return ways(g).length < 2 || this.picks.has(setId(g)); }
  total() { return this.sets.reduce((a, g) => a + meldPts(this.asMeld(g) || { r: [] }), 0); }
  // Ask what the joker is. With only one way there is nothing to ask.
  pick(list, then) {
    if (list.length < 2) { then(list[0] && wayKey(list[0])); return; } const same = list.every((q) => meldPts(q) === meldPts(list[0])), name = (q) => q.c.map((c, i) => (isJ(c) ? `${WORD[q.r[i]] || q.r[i]} of ${SUIT[q.u[i]]}` : '')).filter(Boolean).join(' and ');
    this.io.sheet((b) => { b.append(mk('h2', '', list[0].c.filter(isJ).length > 1 ? 'What are your jokers?' : 'What\'s your joker?'), mk('p', '', 'Pick the card you want it to be. Anybody who\'s down and has that card can take the joker.')); const r = mk('div', 'ways'); for (const q of list) { const o = mk('button', 'way'), row = mk('span', 'mini-row'); q.c.forEach((c, i) => { const e = mk('i', isJ(c) ? 'mc jk' : 'mc'); e.style.backgroundPosition = isJ(c) ? placeAs(faceAt(q, i)) : place(c); row.append(e); }); o.append(row, mk('b', '', name(q))); if (!same) o.append(mk('small', '', `${meldPts(q)} points`)); o.onclick = () => { this.io.sfx('joker'); this.io.close(); then(wayKey(q)); }; r.append(o); } b.append(r); });
  }
  toss(c) { this.act('disc', { c }); }
  setAside(l) { if (!this.settled(l)) { this.pick(ways(l), (k) => { this.picks.set(setId(l), k); this.setAside(l); }); return; } this.io.sfx('checkpoint'); this.sets = this.sets.map((g) => g.filter((c) => !l.includes(c))).filter((g) => makeMeld(g)); this.sets.push([...l]); this.sel.clear(); this.draw(); }
  resort() { this.own = false; this.io.sfx('card'); this.sort = this.sort === 'suit' ? 'rank' : 'suit'; this.order.sort(this.sort === 'suit' ? bySuit : byRank); this.sets = []; this.picks.clear(); this.sel.clear(); this.draw(); }
  find() {
    const m = this.m, me = this.me; if (!me) return; const b = bestSplit(m.h, m.t === m.i && m.tk !== null && !me.k ? m.tk : null); this.sel.clear(); if (!b.melds.length) { this.sets = []; const c = me.d ? m.h.find((q) => m.m.some((p) => hitMeld(p, q) || swapMeld(p, q))) : undefined; this.io.sfx('bump'); this.io.note(c !== undefined ? 'No pairs, but the cards with a dot fit on the table.' : 'No pairs in your hand yet.'); this.draw(); return; }
    this.io.sfx('checkpoint'); this.picks.clear(); this.sets = b.melds.map((q) => q.c); this.order.sort(this.sort === 'suit' ? bySuit : byRank); this.draw();
  }
  askCon() { this.io.sheet((b, btn) => { b.append(mk('h2', '', 'Go for Con Con?')); b.append(mk('p', '', 'You need 10 cards in a row in one suit, plus one more pair, plus a card to throw away. Until you have it, you can\'t put any pairs down. You can take any card the last player throws, and hit the table once.'), mk('p', '', 'Make it and you get your X, and everybody else gets 100, even if they went down. Miss it and you get 100. You can\'t change your mind.')); const r = mk('div', 'row'); r.append(btn('Go for it!', '', () => { this.io.close(); this.act('con'); }), btn('Not now', 'ghost', () => this.io.close())); b.append(r); }); }

  // ------------------------------------------------------------ fingers
  tapPile(where) {
    const m = this.m; if (m.t !== m.i || m.ph === 'score') return false; if (m.ph === 'draw') { if (where === 'deck') { this.act('draw'); return true; } const top = m.top[m.top.length - 1], me = this.me; if (top === undefined) return false;
      if (!me.d && !me.k) { const b = bestSplit([...m.h, top], top); if (!b.melds.length || b.pts < OPEN) { this.io.sfx('bump'); this.io.note(b.melds.length ? `You need ${OPEN} to take that card and go down. With it you'd have ${b.pts}.` : `You can only take that card to go down with ${OPEN}. It doesn't make a pair yet.`); return true; } } else if (me.d) { const fit = m.m.some((q) => hitMeld(q, top) || swapMeld(q, top)) || (m.h.length > 2 && bestSplit([...m.h, top], top).melds.some((q) => q.c.includes(top))); if (!fit) { this.io.sfx('bump'); this.io.note('You can only take that card if you can use it now.'); return true; } } this.act('take'); return true; }
    if (where === 'disc' && this.sel.size === 1) { const c = [...this.sel][0]; if (m.tk !== null && !this.me.k) { this.io.sfx('bump'); this.io.note('Use the card you picked up, or put it back.'); return true; } this.toss(c); return true; } return false;
  }
  tapMeld(q, cards) { if (!cards.length) return; if (cards.length === 1 && swapMeld(this.m.m.find((o) => o.id === q.id), cards[0])) this.act('swap', { m: q.id, c: cards[0] }); else { const M = this.m.m.find((o) => o.id === q.id); this.pick(M ? hitWays(M, cards) : [], (k) => this.act('hit', { m: q.id, c: cards, w: k })); } }
  zone(x, y) { const P = this.pos, dx = P.l + P.pw + 12; if (y > P.py - 14 && y < P.py + P.ph + 18) { if (x > P.l - 14 && x < P.l + P.pw + 5) return ['deck']; if (x >= P.l + P.pw + 5 && x < dx + P.pw + 14) return ['disc']; } const q = (this.hits || []).filter((o) => x > o.x - 8 && x < o.x + o.w + 8 && y > o.y - 7 && y < o.y + o.h + 9); return q.length ? ['meld', q.find((o) => o.fits) || q[0]] : null; }
  down(e) {
    if (!this.active || !this.score.hidden || e.target.closest('button')) return; const el = e.target.closest('.cd'), c = el ? +el.dataset.c : NaN; if (el && this.me && this.order.includes(c) && !this.drag) { this.drag = { id: e.pointerId, c, x: e.clientX, y: e.clientY, on: false, el }; try { this.root.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ } return; }
    const z = this.zone(e.clientX, e.clientY); if (!z) { if (this.sel.size) { this.sel.clear(); this.draw(); } return; } if (z[0] === 'meld') { if (this.sel.size) this.tapMeld(z[1], [...this.sel]); } else this.tapPile(z[0]);
  }
  move(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return; const P = this.pos; if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 11) return; d.on = true; d.keep = new Set(this.sel); this.sel = new Set([d.c]); this.draw(); this.sel = d.keep; d.el.classList.add('drag'); }
    d.lx = e.clientX; d.ly = e.clientY; d.el.style.zIndex = 900; d.el.style.transform = `translate3d(${e.clientX - P.hw / 2}px,${e.clientY - P.hh * 0.62}px,0) rotate(-3deg)`;
  }
  up(e, gone) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return; this.drag = null; d.el.classList.remove('drag'); const c = d.c; if (gone) { this.draw(); return; } const m = this.m, mine = m.t === m.i && m.ph === 'play';
    if (!d.on) { const g = this.sets.find((s) => s.includes(c)); this.io.sfx('tick'); if (g && !(this.me.d && this.sel.size)) { this.sets = this.sets.filter((s) => s !== g); this.picks.delete(setId(g)); } else if (this.sel.has(c)) this.sel.delete(c); else this.sel.add(c); this.draw(); return; } // tapping a pair you made splits it up again
    const z = this.zone(e.clientX, e.clientY - 12) || this.zone(e.clientX, e.clientY); if (z && mine && z[0] === 'disc') { if (m.tk !== null && !(this.me.k && m.tk !== c)) { this.io.sfx('bump'); this.io.note('Use the card you picked up, or put it back.'); } else { this.sel.clear(); this.toss(c); return; } } else if (z && mine && z[0] === 'meld') { this.sel.clear(); this.tapMeld(z[1], [c]); this.draw(); return; }
    // Dropped back in the hand: move it to where the finger is
    if (e.clientY > this.pos.hy - 40) { const o = this.spots.filter(([q]) => q !== c && !this.sets.flat().includes(q)), k = o.findIndex(([, x]) => e.clientX < x + this.pos.hw * 0.35), rest = o.map(([q]) => q); this.sets = this.sets.filter((s) => !s.includes(c)); const list = this.order.filter((q) => q !== c && !rest.includes(q)); rest.splice(k < 0 ? rest.length : k, 0, c); this.order = [...list, ...rest]; this.own = true; this.io.sfx('card'); } this.draw();
  }

  // ------------------------------------------------------------ the score sheet
  scores(auto) {
    const m = this.m, S = this.score; if (!m) return; this.auto = !!auto || (this.auto && m.ph === 'score'); const end = m.ph === 'score', host = this.io.host(), low = Math.min(...m.s.map((s) => s.x)), card = mk('div', 'card sc'), x = mk('button', 'x', '×'); x.setAttribute('aria-label', 'Close'); x.onclick = () => { this.io.sfx('tap'); S.hidden = true; }; card.append(x); S.textContent = '';
    card.append(mk('h2', '', end ? m.res.w < 0 ? 'Nobody won that one' : m.res.con ? `${this.who(m.res.w)} made a CON CON!` : m.res.w === m.i ? 'You won that one!' : `${m.s[m.res.w].n} won that one!` : 'Scores'), mk('p', 'sub', `Game ${m.r} of ${m.R}. The fewest points wins.`));
    const wrap = mk('div', 'tw'), t = mk('table'), hd = mk('tr'); hd.append(mk('th', '', 'Game')); for (const [i, s] of m.s.entries()) { const h = mk('th', i === m.i ? 'me' : ''), cv = mk('canvas'); this.io.bust(cv, s.ch); h.append(cv, mk('b', '', s.n)); h.style.setProperty('--c', CHARS[s.ch].color); hd.append(h); } const th = mk('thead'); th.append(hd); t.append(th); const tb = mk('tbody'), rows = Math.max(...m.s.map((s) => s.sc.length), 1);
    for (let r = 0; r < rows; r++) { const tr = mk('tr', end && r === rows - 1 ? 'now' : ''); tr.append(mk('td', '', r + 1)); for (const s of m.s) { const v = s.sc[r], d = mk('td', v === -25 ? 'win' : ''); if (v === -25) { d.append(mk('i', '', 'X'), document.createTextNode(' −25')); } else d.textContent = v === undefined ? '' : v === null ? '–' : v; tr.append(d); } tb.append(tr); } t.append(tb);
    const tf = mk('tfoot'), tr = mk('tr'); tr.append(mk('td', '', 'Total')); for (const s of m.s) tr.append(mk('td', s.x === low ? 'low' : '', String(s.x).replace('-', '−'))); tf.append(tr); t.append(tf); wrap.append(t); card.append(wrap);
    if (end) { const list = mk('div', 'left'); m.s.forEach((s, i) => { if (i === m.res.w || !s.h) return; const d = mk('div'), c = mk('span', 'mini-row'); d.append(mk('b', '', `${i === m.i ? 'You' : s.n}: ${m.res.con ? '100' : s.d ? `${m.res.row[i]} in the hand` : 'never went down, 100'}`)); for (const q of [...s.h].sort(bySuit)) { const e = mk('i', 'mc'); e.style.backgroundPosition = place(q); c.append(e); } d.append(c); list.append(d); }); card.append(list); }
    const go = mk('div', 'gobar'); if (end) { if (host) { const b = mk('button', 'btn', m.res.all ? 'See who won' : 'Next game'); b.onclick = () => { this.io.sfx('item'); S.hidden = true; host.cm?.next(); }; go.append(mk('p', 'cwait', m.res.all ? 'That was the last game.' : `${m.R - m.r} to go`), b); } else go.append(mk('p', 'cwait', 'Waiting for the host to deal…')); } else { const b = mk('button', 'btn small', 'Back to the table'); b.onclick = x.onclick; go.append(b); } card.append(go); S.append(card); S.hidden = false; wrap.scrollTop = 1e5;
  }
  recast() { if (!this.m) return; if (!this.score.hidden) this.scores(this.auto); this.draw(); } // somebody else is the host now
  close() { this.active = false; this.m = null; this.run = null; this.auto = false; clearTimeout(this.st); this.clear(); this.score.hidden = true; for (const o of this.root.querySelectorAll('.csay')) o.remove(); }
}
