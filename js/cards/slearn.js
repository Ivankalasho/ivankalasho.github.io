// Learn Spades: a new player taps through real situations on the real table while their partner explains, then plays a whole hand with help on every card.
// It lies on top of whatever is on the screen, so a game underneath just goes on. The situations and the words are in slessons.js.
import { SpadesTable } from './stable.js';
import { SpadesMatch } from './sworld.js';
import { LESSONS, RULES, card, cards, quizOf, lineOf, named, winners, callTip, reason } from './slessons.js';
import { choose, estimate, winning, byHand, BLIND } from './spades.js';
import { deckSheets } from './cart.js';
import { mk, clamp, AR } from './cdom.js';
import { CHARS } from '../const.js';

const STOP = Symbol('stop'), CAST = [3, 0, 2, 4, 6], signed = (n) => (n < 0 ? '−' : '+') + Math.abs(n), YES = ['Nice!', 'Exactly!', 'You got it!', 'Perfect!'];

// The real table with room for the partner's words, and cards that can light up
class LessonTable extends SpadesTable {
  measure() {
    const P = super.measure(), set = (k, v) => this.root.style.setProperty('--' + k, v + 'px'); P.mid = P.cx; set('cl', P.l); set('cr', P.W - P.r); if (this.root.dataset.l === 'top') { const d = P.H < 345 ? 10 : 15; P.y0 += d; P.rh -= d; P.cy = P.y0 + P.rh / 2; set('y0', P.y0); set('rh', P.rh); } if (this.root.dataset.l !== 'side') return P;
    const w = clamp((P.r - P.l) * 0.37, 196, 320), l = P.l + w + 10, room = P.r - l; P.tw = Math.min(P.tw, (P.rh * 0.6) / AR, (room - (P.W > 760 ? 160 : 132)) / 3.1); P.dx = P.tw * 1.05; P.dy = Math.max(4, (P.rh - P.tw * AR) / 2 - 2); P.cx = (l + P.r) / 2; P.cy += Math.min(8, P.rh * 0.04); P.l = l; for (const [k, v] of Object.entries({ cw: w, l, tw: P.tw, dx: P.dx })) set(k, v); return P;
  }
  drawHand(P, m) { super.drawHand({ ...P, cx: P.mid }, m); for (const c of m.h) { const e = this.els.get(c), t = this.tags?.[c]; if (!e) continue; e.classList.toggle('glow', !!this.glow?.has(c)); if (t) e.dataset.tag = t; else delete e.dataset.tag; } }
  drawPods() { super.drawPods(); for (const d of this.pods.children) { delete d.querySelector('canvas').dataset.who; delete d.dataset.hit; d.classList.toggle('see', this.see === +d.dataset.i); } } // nothing to throw at in here
  drawCall(P, m) { super.drawCall(P, m); const t = this.tip; for (const e of this.call.querySelectorAll('button')) e.classList.toggle('glow', !!t && (e.id === 'sp-nil' ? !!t.nil && !this.pk.nil : e.dataset.n !== undefined ? +e.dataset.n === t.n && this.pk.n !== t.n : e.dataset.m !== undefined ? +e.dataset.m === t.m && this.pk.m !== t.m && !t.nil : false)); }
  tap(c) { this.tapped = c; super.tap(c); }
  play(c) { this.tapped = c; super.play(c); }
  drawHint() { this.last.hidden = true; }
  result() {} book() {}
}

export class SpadesSchool {
  // io: { sfx, buzz, bust, get, set, me() -> { char }, turn() -> is a real game waiting for you, opened(), closed(), back() -> clear the way to the real table, share() }
  constructor(io) { this.io = io; this.on = false; this.tok = 0; this.v = 0; this.n = 0; this.root = document.getElementById('learn'); this.done = new Set(); try { for (const k of JSON.parse(io.get('learn', '[]'))) this.done.add(k); } catch { /* first time */ } }
  build() {
    const R = this.root, src = document.getElementById('s-spades'), b = (id, cls, t, fn) => { const e = mk('button', cls, t); e.id = id; e.onclick = () => { this.io.sfx('tap'); fn(); }; return e; }; for (const e of src.children) R.append(e.cloneNode(true)); R.querySelectorAll('#sp-bar .chatb').forEach((e) => e.remove());
    this.coach = mk('div', '', ''); this.coach.id = 'ln-coach'; this.face = mk('canvas'); this.head = mk('b'); this.words = mk('p'); this.words.setAttribute('role', 'status'); this.dots = mk('span', 'ln-dots'); this.nextB = b('ln-next', 'btn small gold', 'Next', () => this.next?.()); const h = mk('div', 'ln-h'), f = mk('div', 'ln-f'); h.append(this.face, this.head); f.append(this.dots, this.nextB); this.coach.append(h, this.words, f);
    this.big = mk('div'); this.big.id = 'ln-big'; const x = b('ln-x', 'x', '×', () => (this.at ? this.home() : this.close())); x.setAttribute('aria-label', 'Close'); this.turn = b('ln-turn', 'btn small gold', 'It\'s your turn! Back to the table', () => { this.close(); this.io.back(); }); this.turn.hidden = true; R.append(this.coach, this.big, x, this.turn); for (const e of [this.coach, this.big, x, this.turn]) e.addEventListener('pointerdown', (q) => q.stopPropagation());
    this.table = new LessonTable(R, { send: (m) => this.got(m), sfx: this.io.sfx, buzz: this.io.buzz, bust: this.io.bust, note: (t) => this.wrong(t), host: () => null, open() {}, close() {}, menu() {}, end() {}, setup() {}, covered: () => true });
  }
  open() {
    if (this.on) return; if (!this.table) this.build(); this.on = true; const me = this.io.me().char, [P, L, R] = CAST.filter((c) => c !== me); this.cast = [me, L, P, R]; this.names = { L: CHARS[L].name, P: CHARS[P].name, R: CHARS[R].name }; this.io.bust(this.face, P); this.face.style.setProperty('--c', CHARS[P].color);
    this.root.hidden = false; document.body.classList.add('learning'); this.warm(); this.table.resize(true); this.io.opened(); this.home(); clearInterval(this.watch); this.watch = setInterval(() => { this.turn.hidden = !this.io.turn(); }, 400);
  }
  close() { if (!this.on) return; this.on = false; this.stop(); clearInterval(this.watch); this.root.hidden = true; document.body.classList.remove('learning'); this.io.closed(); }
  stop() { this.tok++; this.root.querySelector('.ln-fall')?.remove(); clearInterval(this.beat); this.beat = 0; this.M = null; this.next = null; this.ask = null; this.table.close(); Object.assign(this.table, { glow: null, tags: null, tip: null, see: -1 }); }
  // Waits a moment. If the lesson was left in the meantime, everything after it just doesn't happen.
  wait(ms) { const t = this.tok; return new Promise((ok, no) => setTimeout(() => (t === this.tok && this.on ? ok() : no(STOP)), ms)); }
  tapNext(label = 'Next') { const t = this.tok; this.nextB.textContent = label; this.nextB.hidden = false; return new Promise((ok, no) => { this.next = () => { this.next = null; this.nextB.hidden = true; t === this.tok ? ok() : no(STOP); }; }); }
  layout(l) { const was = this.root.dataset.l; this.root.dataset.l = l; this.big.hidden = l !== 'card'; this.coach.hidden = l === 'card'; if (was !== l && this.table.m) this.table.draw(true); }
  say(title, text, mood = '') { this.head.textContent = title; this.words.textContent = text; this.coach.className = mood; if (mood) { void this.coach.offsetWidth; this.coach.classList.add('pop'); } this.nextB.hidden = !this.next; }

  // ------------------------------------------------------------ the list of lessons
  home() {
    this.stop(); this.at = null; this.layout('card'); const B = this.big; B.textContent = ''; B.className = 'ln-home'; const all = [...LESSONS, { id: 'hand', name: 'Play a whole hand', sub: 'With help on every card' }], first = all.find((L) => !this.done.has(L.id)), h = mk('div', 'ln-top'), cv = this.pic(), w = mk('div'), g = mk('div', 'ln-list');
    w.append(mk('h2', '', 'Learn Spades'), mk('p', '', first === all[0] ? `Never played? ${this.names.P} will show you. Start with number 1.` : first ? 'Keep going! The gold one is next.' : 'You know it all. Play any of them again.')); h.append(cv, w); if (this.io.share) { const s = mk('button', 'btn small ghost', 'Send to a friend'); s.id = 'ln-send'; s.onclick = () => { this.io.sfx('tap'); this.io.share(); }; h.append(s); }
    all.forEach((L, i) => { const e = mk('button', 'ln-les' + (L === first ? ' now' : '') + (this.done.has(L.id) ? ' done' : '')), t = mk('span'); t.append(mk('b', '', L.name), mk('small', '', L.sub)); e.append(mk('i', '', this.done.has(L.id) ? '✓' : String(i + 1)), t); e.dataset.id = L.id; e.onclick = () => { this.io.sfx('item'); L.steps ? this.lesson(L) : this.practice(); }; g.append(e); }); B.append(h, g);
  }
  pic(c = this.cast[2]) { const cv = mk('canvas'); this.io.bust(cv, c); cv.style.setProperty('--c', CHARS[c].color); return cv; }
  warm() { deckSheets().catch(() => {}); }
  // The pictures of the cards are painted once, the first time. Nothing starts before they're there.
  async paint() { const t = this.tok, slow = setTimeout(() => { if (t === this.tok) { this.layout('wait'); this.say('One second', 'I\'m getting the cards.'); } }, 250); try { const s = await deckSheets(); for (const k of ['big', 'mini']) this.root.style.setProperty('--' + k, `url(${s[k]})`); } catch { /* the table tries again */ } clearTimeout(slow); if (t !== this.tok || !this.on) throw STOP; }
  tick(id) { this.done.add(id); this.io.set('learn', JSON.stringify([...this.done])); }
  async lesson(L) {
    this.stop(); this.at = L.id; try { await this.paint(); for (let i = 0; i < L.steps.length; i++) { const q = L.steps[i]; this.dots.textContent = ''; L.steps.forEach((_, k) => this.dots.append(mk('i', k < i ? 'was' : k === i ? 'on' : ''))); this.tries = 0; Object.assign(this.table, { glow: null, tags: null, tip: null, see: -1 }); await this[q.kind](q, i === L.steps.length - 1); } this.tick(L.id); this.end(L); } catch (e) { if (e !== STOP) throw e; }
  }
  end(L) {
    const k = LESSONS.indexOf(L) + 1, up = LESSONS[k]; this.stop(); this.at = L.id; this.layout('card'); const B = this.big; B.textContent = ''; B.className = 'ln-end'; B.append(this.pic(), mk('h2', '', 'You\'ve got it!'), mk('p', '', up ? `That was ${L.name.toLowerCase()}. Next up: ${up.name.toLowerCase()}.` : 'That\'s everything. Now play a whole hand with me, and I\'ll help you with every card.')); this.io.sfx('goal'); this.party();
    const r = mk('div', 'row'), a = mk('button', 'btn small ghost', 'All lessons'), b = mk('button', 'btn gold', up ? 'Next lesson' : 'Play a hand'); a.onclick = () => { this.io.sfx('tap'); this.home(); }; b.id = 'ln-go'; b.onclick = () => { this.io.sfx('item'); up ? this.lesson(up) : this.practice(); }; r.append(a, b); B.append(r);
  }
  party() { const d = mk('div', 'ln-fall'); for (let i = 0; i < 26; i++) { const e = mk('i', '', '♠♥♣♦'[i % 4] + '\uFE0E'); e.style.cssText = `left:${(i * 37) % 100}%;animation-delay:${(i * 83) % 900}ms;color:${i % 2 ? '#ff6a5a' : '#ffe48a'}`; d.append(e); } this.root.append(d); setTimeout(() => d.remove(), 3200); }

  // ------------------------------------------------------------ putting a situation on the table
  setup(q, ph) { this.n++; this.s = { ph, d: q.d ?? 3, turn: -1, h: cards(q.hand).sort(byHand), trick: [], tk: -1, br: !!q.br, last: null, lb: -1, won: [...(q.won || [0, 0, 0, 0])], nil: [...(q.nil || [0, 0, 0, 0])], say: ph === 'play' ? [[1, 0], [1, 0], [1, 0], [1, 0]] : [null, null, null, null], call: ph === 'play' && q.call ? [...q.call] : [null, null], score: q.score || [0, 0], bags: q.bags || 0, ask: false }; }
  push() {
    const s = this.s, who = ['You', this.names.L, this.names.P, this.names.R]; this.table.msg({ k: 'Ss', run: 'learn', v: ++this.v, g: 1, n: this.n, i: 0, ph: s.ph, d: s.d, turn: s.turn, o: RULES, s: who.map((n, i) => ({ p: -10 - i, n, c: this.cast[i], b: i > 0, g: false, f: i, say: s.say[i], nil: s.nil[i], w: s.won[i], k: s.h.length })), t: [0, 1].map((k) => ({ s: s.score[k], b: k ? 0 : s.bags, call: s.call[k] })), h: s.ask ? [] : [...s.h], ask: s.ask, bl: false, trick: s.trick.map((t) => [...t]), tk: s.tk, br: s.br, last: s.last, lb: s.lb, folk: who.map((n, i) => [n, this.cast[i], 0, 0]) });
  }
  // What the table sends: a card you played or what you said. ask is whoever is waiting for it.
  got(m) { if (this.M) { this.M.client(this.M.host.slots.get(0), { ...m, run: this.M.run }); return; } this.table.busy = false; this.ask?.(m); }
  wrong(t) { if (this.M) { this.say('Not that one', t, 'no'); return; } if (!this.ask) return; const c = this.table.tapped; this.no(this.special?.(c) || t); }
  no(t) { this.tries++; this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.table.sel = null; if (this.tries > 1) this.hintOn?.(); this.say('Not quite', t, 'no'); this.table.draw(); }
  yes(t) { this.io.sfx('checkpoint'); this.say(YES[(this.n + this.v) % YES.length], t, 'yes'); }

  async look(q, end) { this.layout('side'); this.setup(q, 'play'); this.table.see = q.show ?? -1; this.say(q.title(this.names), q.say(this.names)); this.push(); await this.tapNext(end ? 'Done' : 'Next'); }
  async play(q, end) {
    const N = this.names, T = this.table, good = card(q.good); this.layout('side'); this.setup(q, 'play'); const s = this.s; this.say(q.title(N), q.say(N)); this.push(); await this.wait(q.down ? 700 : 300); let at = q.lead; const lay = async (c, ms) => { s.trick.push([at, c]); at = (at + 1) % 4; s.turn = s.trick.length < 4 ? at : -1; this.push(); await this.wait(ms); };
    for (const c of cards(q.down)) { s.turn = at; await lay(c, 520); } s.turn = 0; this.special = (c) => Object.entries(q.no).find(([u]) => u !== '*' && card(u) === c)?.[1](N); this.hintOn = () => { T.glow = new Set([good]); }; this.push();
    await new Promise((ok, no) => { const t = this.tok; this.quit = no; this.ask = (m) => { if (t !== this.tok || m.a !== 'play') return; if (m.c !== good) { this.no(this.special(m.c) || q.no['*']?.(N) || 'Try another one.'); return; } this.ask = this.hintOn = null; ok(); }; }); T.glow = null;
    s.h = s.h.filter((c) => c !== good); if (q.good[1] === 'S') s.br = true; at = 0; await lay(good, 620); for (const c of cards(q.then)) await lay(c, 620); s.ph = 'took'; s.tk = winning(s.trick)[0]; this.push(); await this.wait(850); this.yes(q.yes(N)); const w = s.tk; s.won[w]++; Object.assign(s, { ph: 'play', last: s.trick, lb: w, trick: [], tk: -1, turn: -1 }); const n = this.tapNext(end ? 'Done' : 'Next'); await Promise.race([n, this.wait(1100)]); this.push(); await n;
  }
  async tell(q, end) {
    const N = this.names, T = this.table; this.layout('top'); this.setup(q, 'call'); const s = this.s, side = (i) => i % 2, speak = async ([i, v], ms) => { s.turn = i; this.push(); await this.wait(ms); s.say[i] = v; if (q.calls[side(i)] && v[0] === q.calls[side(i)] && ((i - s.d + 4) % 4 === 0 || (i - s.d + 4) % 4 === 3)) s.call[side(i)] = v[0]; s.turn = -1; this.push(); };
    this.say(q.title(N), q.say(N)); this.push(); await this.wait(q.before ? 500 : 900); for (const b of q.before || []) { await speak(b, 700); await this.wait(500); } s.turn = 0; const tags = Object.fromEntries(Object.entries(q.tags || {}).map(([u, t]) => [card(u), t])); this.hintOn = () => { T.tags = tags; T.tip = { m: 0, ...q.best }; }; this.push();
    const v = await new Promise((ok) => { const t = this.tok; this.ask = (m) => { if (t !== this.tok || !['tell', 'count'].includes(m.a)) return; const a = { n: m.n, m: m.m || 0, nil: !!m.nil }, b = q.bad(a); if (b) { T.tags = tags; this.no(b); return; } this.ask = this.hintOn = null; ok(a); }; }); T.tip = null; T.tags = tags;
    const cal = q.kind === 'count'; s.nil[0] = v.nil ? 1 : 0; s.say[0] = v.nil ? [0, 0] : [v.n, v.m]; if (cal) s.call[0] = v.n; s.turn = -1; this.push(); await this.wait(v.nil ? 1700 : cal ? 1500 : 900); for (const a of q.after) { await speak(a, 700); await this.wait(a[0] === 2 ? 1300 : 350); } this.yes(q.yes(N, v.n)); await this.tapNext(end ? 'Done' : 'Next');
  }
  count(q, end) { return this.tell(q, end); }
  async blind(q, end) { const N = this.names; this.layout('top'); this.setup(q, 'call'); const s = this.s; s.ask = true; s.turn = 0; this.say(q.title(N), q.say(N)); this.push(); const v = await new Promise((ok) => { this.ask = (m) => { if (m.a === 'look' || m.a === 'blind') { this.ask = null; ok(m.a === 'blind'); } }; }); s.ask = false; s.turn = -1; this.push(); if (v) { await this.wait(300); s.nil[0] = BLIND; s.say[0] = [0, 0]; this.push(); await this.wait(1500); } this.yes(q.yes(N, v)); await this.tapNext(end ? 'Done' : 'Next'); }
  async quiz(q, end) {
    const N = this.names, r = quizOf(q), B = this.big; this.table.close(); this.layout('card'); B.textContent = ''; B.className = 'ln-quiz'; const h = mk('div', 'ln-h'), row = mk('div', 'ln-pick'), sum = mk('div', 'ln-sum'), t = mk('p', '', q.ask(N)), hd = mk('b', '', q.title(N)), f = mk('div', 'ln-f'), nx = mk('button', 'btn small gold', end ? 'Done' : 'Next'); h.append(this.pic(), hd); f.append(this.dots.cloneNode(true), nx); nx.id = 'ln-qnext'; nx.hidden = true; B.append(h, t, row, sum, f);
    await new Promise((ok) => { for (const v of q.pick) { const e = mk('button', 'ln-num', v < 0 ? '−' + -v : String(v)); e.dataset.v = v; e.onclick = () => { if (e.disabled) return; if (v !== r.pts) { e.disabled = true; this.io.sfx('bump'); this.io.buzz([30, 40, 30]); hd.textContent = 'Not quite'; t.textContent = q.no[v](N); return; } for (const x of row.children) x.disabled = true; e.classList.add('ok'); this.io.sfx('checkpoint'); hd.textContent = YES[v & 3]; t.textContent = q.yes(N); for (const l of r.lines) { const p = mk('span'); p.append(document.createTextNode(lineOf(l, q) + ' '), mk('b', l[1] < 0 ? 'dn' : 'up', signed(l[1]))); sum.append(p); } ok(); }; row.append(e); } });
    const tk = this.tok; nx.hidden = false; await new Promise((ok, no) => { nx.onclick = () => { this.io.sfx('tap'); tk === this.tok ? ok() : no(STOP); }; });
  }

  // ------------------------------------------------------------ a whole hand
  async practice() {
    this.stop(); this.at = 'hand'; this.dots.textContent = ''; try { await this.paint(); } catch { return; } this.layout('top'); const who = ['You', this.names.L, this.names.P, this.names.R], slots = new Map(who.map((name, pid) => [pid, { pid, name, char: this.cast[pid], bot: pid > 0, uid: pid ? '' : 'me' }])), M = new SpadesMatch({ run: 7e5 + ++this.n * 10, slots, all() {}, openLobby() {} }, { ...RULES, seats: [0, 1, 2, 3] }); this.M = M; this.dealer = 0; this.fresh(); slots.get(0).link = { send: (m) => this.hear(m) }; M.push(); let t = performance.now(), owed = 0; this.beat = setInterval(() => { const n = performance.now(); owed = Math.min(12, owed + (n - t) * 0.06 * (M.phase === 'took' ? 0.5 : 0.85)); t = n; for (; owed >= 1 && this.M === M; owed--) M.tick(); }, 50);
  }
  // Deals until it's a hand worth practicing with: something to win, and a partner who doesn't go nil the first time
  fresh() { const M = this.M; for (let k = 0; k < 60; k++) { M.dealer = this.dealer; if (k) M.hand--; M.deal(); const e = estimate(M.seats[0].hand); if (e > 2.4 && e < 5.2 && estimate(M.seats[2].hand) >= 2) break; } }
  hear(m) {
    if (!this.M) return; if (m.k === 'Sx') { this.table.msg(m); return; } if (m.k !== 'Ss') return; const M = this.M, T = this.table, N = this.names, s = m.s, was = this.seen || {}, turn = m.turn === 0; T.glow = T.tags = T.tip = null; this.layout(m.ph === 'call' ? 'top' : 'side');
    if (m.ph === 'call') { if (turn && !s[0].say) { const cal = M.caller(0), t = callTip(m.h, cal ? s[2].say : null, cal && !!s[2].nil, cal, N); T.tags = winners(m.h); T.tip = t; this.say(t.title, t.text); } else if (!s[0].say) this.say('A whole hand', 'First everybody says what they have. Then I light up what I\'d play and tell you why. You can always do something else.'); else this.say('Good', 'Now we wait for the others.'); }
    else if (m.ph === 'play' && turn) { const g = M.mind(0), c = choose(g), [, why] = reason(g, c, N); if (m.h.length > 1) T.glow = new Set([c]); this.say(m.h.length > 1 ? `Try the ${named(c)}` : 'Last one', why); }
    else if (m.ph === 'took') { const [i, c] = m.trick.find((q) => q[0] === m.tk), us = i % 2 === 0, t = m.t[us ? 0 : 1], got = [us ? 0 : 1, us ? 2 : 3].reduce((a, k) => a + (s[k].nil ? 0 : s[k].w), 0) + (s[i].nil ? 0 : 1); this.say(us ? 'That\'s ours!' : 'They got it', `${['You', N.L, 'I', N.R][i]} won it with the ${named(c)}. That makes ${got}${t.call ? ` of ${t.call}` : ''}${us ? ' for us' : ' for them'}.`, us ? 'yes' : ''); }
    else if (m.ph === 'play' && !m.trick.length && was.ph === 'call') this.say('Here we go', `We need ${m.t[0].call || 0}. They need ${m.t[1].call || 0}. ${['You', N.L, 'I', N.R][m.turn]} start${m.turn % 2 ? 's' : ''}.`);
    this.seen = { ph: m.ph }; T.msg(m); if (m.ph === 'hand' || m.ph === 'over') { const k = this.tok; setTimeout(() => { if (k === this.tok && this.on) this.total(m); }, 900); }
  }
  total(m) {
    const r = m.rec.r[0], M = this.M, over = m.ph === 'over', B = this.big, bad = r.lines.some((q) => q[0] === 'set' || q[0] === 'bust'), N = this.names; this.tick('hand'); this.layout('card'); B.textContent = ''; B.className = 'ln-end ln-tot'; this.io.sfx(bad ? 'lose' : 'goal'); if (!bad) this.party();
    const sum = mk('div', 'ln-sum'); for (const l of r.lines) { const p = mk('span'), pre = l[0] === 'nil' || l[0] === 'bust' ? (l[2] ? N.P + ': ' : 'You: ') : ''; p.append(document.createTextNode(pre + lineOf(l, r) + ' '), mk('b', l[1] < 0 ? 'dn' : 'up', signed(l[1]))); sum.append(p); }
    B.append(this.pic(), mk('h2', '', bad ? 'So close!' : 'We made it!'), sum, mk('p', '', `${bad ? 'That happens to everybody. ' : ''}We have ${r.score} points and they have ${m.rec.r[1].score}. ${over ? 'And the game is over!' : 'A real game goes to 500. You\'re ready to play one!'}`)); const row = mk('div', 'row'), a = mk('button', 'btn small ghost', 'I\'m done'), b = mk('button', 'btn gold', 'Another hand'); a.id = 'ln-out'; b.id = 'ln-more'; a.onclick = () => { this.io.sfx('tap'); this.close(); }; b.onclick = () => { this.io.sfx('item'); if (over) { this.practice(); return; } this.dealer = (this.dealer + 1) % 4; const l = M.host.slots.get(0), k = l.link; l.link = null; this.fresh(); l.link = k; M.push(); }; row.append(a, b); B.append(row);
  }
}
