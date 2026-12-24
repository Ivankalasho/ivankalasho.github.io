// Find the Faker on each phone: the line-up, everybody's clues, the vote and the big reveal.
import { drawRoom, horn, eye } from './fart.js';
import { onList, same, tidy, LONGEST } from './words.js';
import { PartyTable, pl } from './partable.js';
import { mk, clamp, and } from './cdom.js';
import { CHARS } from '../const.js';
import { drawHero } from '../hero.js';
import { Cache } from '../art.js';

const TALL = 30, HANDS = 8.7, pen = document.createElement('canvas').getContext('2d'); // how tall somebody is, and where they hold the sign
const fits = (t, w, max, min) => { pen.font = '800 100px "Barlow Condensed", sans-serif'; return clamp((w / (pen.measureText(t).width || 1)) * 100, min, max); };
const TOM = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="13.500" r="8.500" fill="#e8352a" stroke="#2a1208" stroke-width="1.800"/><path d="M12 7l-4-2.600 3 .2L12 2l1 2.600 3-.2z" fill="#4aa83c" stroke="#2a1208" stroke-width="1.200" stroke-linejoin="round"/><ellipse cx="9" cy="11" rx="2" ry="1.300" fill="#fff" opacity=".7"/></svg>';

export class FakerTable extends PartyTable {
  constructor(root, io) {
    super(root, io, 'F'); root.classList.add('fk'); this.unit = 'round'; this.men = []; this.scene = null; this.hidden = io.get('fkhide', '') === '1'; this.raf = 0; this.look = this.look.bind(this);
    this.dark = mk('div', 'fk-dark'); this.row = mk('div', 'fk-row'); this.file = mk('div', 'fk-file'); root.insertBefore(this.dark, this.mid); root.insertBefore(this.row, this.fx); root.insertBefore(this.file, this.fx);
    // Along the top: my word, and what to do now
    this.mine_ = mk('button', 'fk-card'); this.mine_.append(mk('small'), mk('b'), mk('i')); this.mine_.onclick = () => { io.sfx('tap'); this.hidden = !this.hidden; io.set('fkhide', this.hidden ? '1' : ''); this.draw(); };
    this.say = mk('div', 'fk-say'); this.go = mk('button', 'btn small gold fk-go'); this.go.onclick = () => this.act_(); this.tom = mk('button', 'ico fk-tom'); this.tom.innerHTML = TOM; this.tom.setAttribute('aria-label', 'Throw something'); this.tom.onclick = () => { if (this.sel !== null) io.toss(this.m.s[this.sel].p); }; this.say.append(this.hint, this.go, this.tom); this.folk.append(this.mine_, this.say);
    // Typing a clue: at the very top, so the phone's keyboard can't cover it
    this.ask = mk('div', 'fk-ask'); this.ask.hidden = true; this.ask.innerHTML = '<form class="fk-box" autocomplete="off"><p></p><div><input type="text" enterkeyhint="send" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="Your clue"><button class="btn small gold" type="submit">Send</button><button class="x" type="button" aria-label="Close">×</button></div><p class="fk-was"></p></form>'; root.append(this.ask);
    const F = this.ask.firstChild, I = this.inp = F.querySelector('input'), ok = F.querySelector('.btn'); I.maxLength = LONGEST; this.top = F.firstChild; this.was_ = F.lastChild; this.ok = ok; F.onsubmit = (e) => { e.preventDefault(); this.sendClue(); }; F.querySelector('.x').onclick = () => { io.sfx('tap'); this.shut(); }; this.ask.addEventListener('pointerdown', (e) => { if (e.target === this.ask) this.shut(); }); for (const n of ['pointerdown', 'mousedown']) ok.addEventListener(n, (e) => e.preventDefault());
    for (const n of ['keydown', 'keyup']) I.addEventListener(n, (e) => { e.stopPropagation(); if (n === 'keydown' && e.key === 'Escape') this.shut(); }); I.oninput = () => { if (this.bad) { this.bad = ''; this.told(); } }; I.addEventListener('blur', () => { scrollTo(0, 0); setTimeout(() => this.fit(), 60); }); I.addEventListener('focus', () => this.fit()); const vv = window.visualViewport; if (vv) for (const n of ['resize', 'scroll']) vv.addEventListener(n, () => this.fit());
  }
  art() { this.cache = null; if (!this.raf) this.raf = requestAnimationFrame(this.look); }
  cover(w, h, d) { this.cache = null; const P = this.measure(); drawRoom(this.felt, w, h, Math.min(d, 2.5), P); }
  clean() { this.scene = null; this.shut(true); this.men.forEach((q) => { q.how = null; }); this.root.classList.remove('siren'); }
  close() { super.close(); cancelAnimationFrame(this.raf); this.raf = 0; this.row.textContent = ''; this.men = []; }
  get myTurn() { return super.myTurn && !this.scene?.busy; }
  get voting() { return this.m.ph === 'vote' && this.m.i >= 0 && !this.scene?.busy; }
  can(i) { const m = this.m; return this.voting && i !== m.i && (!m.cand || m.cand.includes(i)); }

  // ------------------------------------------------------------ where everything goes
  measure() {
    const P = this.frame(), { H, l, r, t, b, bar } = P, n = this.m.s.length, small = H < 345, big = this.m.ph === 'guess' && this.m.turn === this.m.i && !this.scene?.busy, rh = big ? clamp(H * 0.125, 35, 50) : clamp(H * 0.082, 23, 40), file = rh * 2 + (small ? 9 : 13), tab = clamp((r - l) * 0.125, 66, 112), y0 = t + bar + (small ? 3 : 7), y1 = b - file - (small ? 4 : 7), A = y1 - y0, cw = Math.min((r - l) / n, 200), each = this.m.o.each, ln = clamp((A * (each > 2 ? 0.095 : 0.11)), each > 2 ? 14.5 : 16, 30), nh = clamp(A * 0.1, 16.5, 24), bh = ln * each + nh + 7, band = clamp(A * 0.11, 17, 40), u = Math.min((A - band - bh) / (TALL - HANDS), cw / 17.5), bw = Math.min(cw - (small ? 5 : 10), 180);
    Object.assign(P, { n, rh, file, tab, y0, y1: y1 - 3, A, cw, x0: (l + r) / 2 - (cw * n) / 2, ln, nh, bh, band, u, bw, head: A - bh - u * (TALL - HANDS) }); for (const [k, v] of Object.entries({ rh, file, tab, y0, A, cw, ln, nh, bh, bw, u, head: P.head, by: H - b })) this.root.style.setProperty('--' + k, v + 'px'); return P;
  }
  draw(jump) { const m = this.m; if (!this.active || !m) return; const P = this.pos = this.measure(); this.root.classList.toggle('jump', !!jump); this.people(P, m); this.list(P, m); this.card(P, m); this.tell(P, m); this.stage(m); this.peek(); if (!this.ask.hidden) this.told(); if (jump) requestAnimationFrame(() => this.root.classList.remove('jump')); }

  // ------------------------------------------------------------ the line-up
  person(i) {
    const e = mk('div', 'fk-p'), cv = mk('canvas', 'fk-man'), face = mk('canvas', 'fk-face'), b = mk('div', 'fk-b'), nm = mk('div', 'fk-n'), votes = mk('div', 'fk-votes'), stamp = mk('div', 'fk-stamp'), bars = mk('div', 'fk-bars'), q = { i, e, cv, face, b, votes, stamp, bars, lines: [], how: null, at: performance.now(), t: Math.random() * 200 }; e.dataset.i = i; face.width = face.height = 2; nm.append(mk('b'), mk('i')); b.append(nm); bars.append(...Array.from({ length: 4 }, () => mk('i'))); e.append(mk('i', 'fk-beam'), cv, b, bars, votes, stamp, face); e.onclick = () => this.tap(i);
    face.pose = (how) => { clearTimeout(q.ht); q.hit = how || null; }; return q;
  }
  people(P, m) {
    const key = m.s.map((s, i) => [i, s.c, s.p]).join('|') + '/' + m.i; if (this.row.dataset.k !== key || this.men.length !== m.s.length) { const came = this.men.length && this.men.length < m.s.length ? this.men.length : -1, old = this.men; this.row.dataset.k = key; this.row.textContent = ''; this.men = m.s.map((_, i) => this.person(i)); this.men.forEach((q, i) => { q.b.style.setProperty('--c', CHARS[m.s[i].c].color); q.face.dataset.who = m.s[i].p; if (old[i]) q.how = old[i].how; this.row.append(q.e); }); if (!old.length && m.ev[0] === 'deal' && m.n === 1) this.men.forEach((q) => this.enter(q)); else if (came >= 0) this.enter(this.men[came]); }
    if (!this.scene?.busy || this.shown?.length !== m.t.length) this.shown = [...m.t]; // the new points would give it away, so they wait for the reveal
    m.s.forEach((s, i) => {
      const q = this.men[i], e = q.e, [nm, sc] = q.b.firstChild.children, n = this.who(i), score = String(this.shown[i]); e.style.left = P.x0 + i * P.cw + 'px'; if (nm.textContent !== n) nm.textContent = n; nm.style.fontSize = fits(n, P.bw - 34, P.nh * 0.92, 11) + 'px'; if (sc.textContent !== score) sc.textContent = score; e.classList.toggle('me', i === m.i); e.classList.toggle('on', m.turn === i && m.ph === 'clue' && !this.scene?.busy); e.classList.toggle('off', s.g); e.classList.toggle('can', this.can(i)); e.classList.toggle('sel', this.voting && (this.sel ?? m.mine) === i); e.classList.toggle('done', m.ph === 'vote' && s.v && !this.scene?.busy); e.classList.toggle('no', this.voting && !!m.cand && !m.cand.includes(i));
      if (i === m.i || this.voting) delete q.face.dataset.hit; else q.face.dataset.hit = s.p; if (this.can(i)) { e.setAttribute('role', 'button'); e.setAttribute('aria-pressed', this.sel === i); } else e.removeAttribute('role'); e.setAttribute('aria-label', `${n}, ${pl(this.shown[i], 'point')}. ${m.clues[i].length ? 'Clues: ' + m.clues[i].map((c) => c || 'said out loud').join(', ') : 'No clue yet'}`);
      while (q.lines.length > m.o.each) q.lines.pop().remove(); while (q.lines.length < m.o.each) { const d = mk('div', 'fk-c'); q.lines.push(d); q.b.append(d); }
      q.lines.forEach((d, k) => { const c = m.clues[i][k], has = c !== undefined, dots = !has && m.ph === 'clue' && m.turn === i && k === m.clues[i].length, v = has ? 'c' + c : dots ? '…' : ''; if (d.dataset.v !== v) { const pop = has && d.dataset.v !== undefined && !q.fresh; d.dataset.v = v; d.textContent = ''; d.className = 'fk-c' + (has ? '' : ' none') + (dots ? ' dots' : '') + (pop ? ' new' : ''); if (dots) d.append(mk('i'), mk('i'), mk('i')); else if (has) { if (c) d.textContent = c; else { d.append(horn()); d.append(mk('em', '', 'Said it')); } } } if (has && c) d.style.fontSize = fits(c, P.bw - 14, P.ln * 0.98, 10.5) + 'px'; });
    });
  }
  enter(q) { q.walk = performance.now() + 1150; q.e.classList.add('come'); q.e.style.animationDelay = q.i * 0.07 + 's'; setTimeout(() => q.e.classList.remove('come'), 1700); }
  chipOf(i) { return this.men[i]?.e || null; }
  spot(i) { const r = this.men[i]?.face.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: 0 }; }
  // A chat bubble hangs below their sign, so it never covers what to do now at the top
  seat(pid) { const i = this.m ? this.m.s.findIndex((s) => s.p === pid) : -1, q = this.men[i], r = q?.face.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top, b: q.b.getBoundingClientRect().bottom - 8, l: r.left } : null; }
  // They breathe, blink, look at whoever is talking, and react
  look(now) {
    this.raf = this.active ? requestAnimationFrame(this.look) : 0; if (!this.active || !this.m || document.hidden || now - (this.lt || 0) < 30 || !this.over.hidden) return; this.lt = now; const P = this.pos, d = Math.min(devicePixelRatio || 1, 2.5), k = P.u * d; if (!this.cache || this.cache.s !== k) { this.cache = new Cache(k); } const A = this.cache; A.time = now / 16.7; const w = Math.ceil(P.u * 28), h = Math.ceil(P.u * 37), eyes = this.scene?.lit ?? (this.m.ph === 'clue' ? this.m.turn : this.voting && this.sel !== null ? this.sel : -1);
    for (const q of this.men) { const s = this.m.s[q.i]; if (!s) continue; if (q.cv.width !== Math.round(w * d) || q.cv.height !== Math.round(h * d)) { q.cv.width = Math.round(w * d); q.cv.height = Math.round(h * d); q.cv.style.width = w + 'px'; q.cv.style.height = h + 'px'; q.cv.style.left = (P.cw - w) / 2 + 'px'; q.cv.style.bottom = P.bh - P.u * HANDS - P.u * 2 + 'px'; } const c = q.cv.getContext('2d'), walk = q.walk > now, mid = (this.men.length - 1) / 2, to = eyes < 0 || eyes === q.i ? mid - 0.01 : eyes, face = walk ? 1 : q.i <= to ? 1 : -1, how = q.hit || q.how; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, q.cv.width, q.cv.height); c.setTransform(k, 0, 0, k, q.cv.width / 2, (h - P.u * 2) * d); drawHero(c, A, { x: 0, y: 0, face, char: s.c, power: 'big', anim: walk ? 'walk' : how === 'cheer' ? 'cheer' : how === 'ouch' || how === 'caught' ? 'bubble' : 'hold', animT: A.time, blink: q.hit === 'ouch' }); }
  }

  // ------------------------------------------------------------ the list of words, my card, and what to do
  list(P, m) {
    const F = this.file, key = m.topic + '|' + m.list.join('|'); if (F.dataset.k !== key) { F.dataset.k = key; F.textContent = ''; F.append(mk('b', 'fk-tab', m.topic)); m.list.forEach((w, i) => { const e = mk('button', 'fk-w', w); e.onclick = () => this.word(i); F.append(e); }); }
    const w = (P.r - P.l - 13 - P.tab - 6 * 5) / 6 + 2, T = F.firstChild, long = m.topic.split(' ').sort((a, b) => b.length - a.length)[0], me = m.me, S = this.scene, on = m.ph === 'guess' && m.turn === m.i && !S?.busy, show = m.rec && !S?.busy ? true : S?.word; F.classList.toggle('live', on); T.style.fontSize = Math.min(fits(long, P.tab - 14, P.rh * 0.72, 11), (P.rh * 2) / Math.min(3, m.topic.split(' ').length) / 1.1) + 'px'; [...F.querySelectorAll('.fk-w')].forEach((e, i) => { e.style.fontSize = fits(m.list[i], w - 8, P.rh * 0.72, 11) + 'px'; e.disabled = !on || i === me; e.classList.toggle('mine', i === me && !this.hidden && !(m.fk && !m.o.blind)); e.classList.toggle('sel', on && this.sel === i); e.classList.toggle('real', !!show && m.word === i); e.classList.toggle('miss', !!(show || S?.guess) && m.guess === i && m.guess !== m.word && !!show); e.classList.toggle('said', !!S?.guess && m.guess === i && !show); });
  }
  card(P, m) {
    const [a, b, i] = this.mine_.children, watch = m.i < 0, fake = m.fk && m.me < 0, t = watch ? 'Watching' : this.hidden ? '• • •' : fake ? 'the faker!' : m.list[m.me]; this.mine_.classList.toggle('shut', this.hidden && !watch); this.mine_.disabled = watch; a.textContent = watch ? 'You\'re' : this.hidden ? 'Tap to look' : fake ? 'You\'re' : 'Your word'; b.textContent = t; b.style.fontSize = fits(t, clamp(P.W * 0.2, 104, 200) - 44, P.bar * 0.46, 13) + 'px'; if (i.dataset.v !== String(this.hidden)) { i.dataset.v = this.hidden; i.textContent = ''; i.append(eye(!this.hidden)); } i.hidden = watch; this.mine_.setAttribute('aria-label', watch ? 'You\'re watching' : this.hidden ? 'Show my word' : `${fake ? 'You\'re the faker' : 'Your word is ' + t}. Tap to hide it.`);
  }
  tell(P, m) {
    let t = '', go = '', tom = false, ready = false; const who = (i) => this.name(i), S = this.scene, wait = m.s.map((s, i) => (i !== m.i && !s.v ? i : -1)).filter((i) => i >= 0), left = wait.length > 2 ? `${wait.length} more people` : and(wait.map(who));
    if (S?.busy) t = S.text || ''; else if (m.rec) t = ''; else if (m.i < 0) t = m.o.bet ? 'You\'re watching. You play in the next game.' : 'You\'re watching. You\'re in from the next round.';
    else if (m.ph === 'clue') { const more = m.clues[m.i].length < m.o.each; if (this.myTurn) { go = m.o.loud ? 'Say your clue out loud, then tap here' : this.busy ? 'Sending…' : 'Your turn! Give a clue'; } else { t = m.o.loud ? `${who(m.turn)} says a clue out loud` : `${who(m.turn)} is thinking of a clue…`; if (more && !m.o.loud) { go = this.next ? `Ready: ${this.next.t}` : 'Get yours ready'; ready = true; } } }
    else if (m.ph === 'vote') { if (this.sel !== null && this.sel !== m.mine) { go = `Vote for ${who(this.sel)}`; tom = true; } else if (m.mine >= 0) { t = `You voted for ${who(m.mine)}. Waiting for ${left}.`; tom = this.sel !== null; } else t = m.cand ? `Vote again: ${m.cand.map((i) => this.who(i)).join(' or ')}?` : 'Who\'s faking? Talk it over, then tap somebody.'; }
    else if (m.ph === 'guess') { if (m.turn === m.i) { if (this.sel !== null) go = `It's ${m.list[this.sel]}!`; else t = 'They got you! Tap the word you think it is.'; } else t = `${who(m.faker)} gets one guess at the word…`; }
    this.hint.textContent = t; this.hint.classList.toggle('me', m.ph !== 'clue' || this.myTurn); this.go.hidden = !go; if (this.go.textContent !== go) this.go.textContent = go; this.go.classList.toggle('soft', ready); this.go.classList.toggle('set', ready && !!this.next); this.go.classList.toggle('now', !!go && !ready); this.go.disabled = this.busy; this.tom.hidden = !tom; this.go.style.fontSize = ''; this.say.classList.toggle('both', !!go && !!t);
  }

  // ------------------------------------------------------------ fingers
  act_() { const m = this.m; if (this.busy) return; if (m.ph === 'clue') { if (m.o.loud) { if (this.myTurn) { this.io.sfx('tap'); this.send({ a: 'clue' }); this.draw(); } return; } this.io.sfx('tap'); this.write(); } else if (m.ph === 'vote' && this.sel !== null && this.can(this.sel) && this.sel !== m.mine) { this.io.sfx('chips'); this.io.buzz(25); this.send({ a: 'vote', w: this.sel }); this.draw(); } else if (m.ph === 'guess' && this.myTurn && this.sel !== null) { this.io.sfx('tap'); this.send({ a: 'guess', c: this.sel }); this.draw(); } }
  tap(i) { if (!this.can(i) || this.busy) return; this.sel = this.sel === i ? (this.m.mine >= 0 ? this.m.mine : null) : i; this.io.sfx('tap'); this.io.buzz(8); this.draw(); }
  word(i) { if (!(this.m.ph === 'guess' && this.myTurn) || this.busy) return; this.sel = this.sel === i ? null : i; this.io.sfx('tap'); this.draw(); }

  // ------------------------------------------------------------ typing a clue
  why(t) { const m = this.m, on = onList(t, m.list); return on ? `"${on}" is on the list. Try another word.` : m.clues.some((l) => l.some((c) => c && same(c, t))) ? 'Somebody already said that. Try another word.' : ''; }
  write() { this.bad = ''; this.ask.hidden = false; this.inp.value = this.next?.t || ''; this.told(); this.inp.focus({ preventScroll: true }); this.fit(); }
  shut(quiet) { if (this.ask.hidden) return; this.ask.hidden = true; this.inp.blur(); if (!quiet) this.draw(); }
  told() { const m = this.m, fake = m.fk && m.me < 0, said = m.clues.flat().filter(Boolean), t = this.bad || (this.hidden ? 'One word. Don\'t give it away!' : fake ? 'You\'re the faker. Blend in!' : `Your word is ${m.list[m.me]}. Don't give it away!`); this.top.textContent = t; this.top.classList.toggle('bad', !!this.bad); this.was_.textContent = said.length ? `Said so far: ${said.join(', ')}` : 'You go first. Nobody has said anything yet.'; if (!said.length && !this.myTurn) this.was_.textContent = 'Nobody has said anything yet.'; this.inp.placeholder = 'One word'; this.ok.textContent = this.myTurn ? 'Send' : 'Ready'; }
  fit() { if (this.ask.hidden) return; const vv = window.visualViewport, kb = vv && innerHeight - vv.height > 80; this.root.style.setProperty('--at', (kb ? vv.offsetTop : 0) + 'px'); }
  sendClue() {
    const t = tidy(this.inp.value), m = this.m; if (m.ph !== 'clue') { this.shut(); return; } if (this.busy) return; this.bad = t ? this.why(t) : 'Type a word first.'; if (this.bad) { this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.told(); this.inp.focus({ preventScroll: true }); return; }
    this.io.sfx('item'); if (this.myTurn) { this.next = null; this.send({ a: 'clue', t }); } else this.next = { t }; this.shut();
  }
  // A clue typed before your turn goes out by itself when your turn comes
  checkNext() { const q = this.next, m = this.m; if (!q || m.ph !== 'clue') return; const no = this.why(q.t); if (no) { this.drop_(no); return; } if (this.auto) return; this.auto = true; this.later(() => { this.auto = false; const n = this.next; if (n && !this.ask.hidden) { this.next = null; this.draw(); return; } if (!n || !this.myTurn || this.busy || this.why(n.t)) return; this.next = null; this.io.sfx('item'); this.send({ a: 'clue', t: n.t }); this.shut(true); this.draw(); }, 420); }
  drop_(no) { this.next = null; this.io.sfx('bump'); this.io.buzz([30, 40, 30]); this.io.note(no); this.draw(); }

  // ------------------------------------------------------------ the start of a round: a card only you can see
  fresh(deal) { super.fresh(deal); this.men.forEach((q) => { q.fresh = true; }); this.dealt = this.m.i >= 0 && this.m.ph === 'clue' && this.m.clues[this.m.i].length === 0; if (this.dealt) this.deal_(); requestAnimationFrame(() => this.men.forEach((q) => { q.fresh = false; })); }
  deal_() {
    const m = this.m, O = this.pick, fake = m.fk && m.me < 0, d = mk('button', 'fk-deal'), k = mk('div', 'fk-flip'), back = mk('div', 'fk-side back'), front = mk('div', 'fk-side front'), w = fake ? 'the faker!' : m.list[m.me]; O.textContent = ''; back.append(mk('b', '', '?'), mk('span', '', `Round ${m.n}`)); front.append(mk('small', '', fake ? 'You\'re' : 'Your secret word'), mk('b', '', w), mk('p', '', fake ? 'The word is one of the 12 on the list. Listen, blend in, and work out which.' : m.o.blind ? 'Somebody got a different word and doesn\'t know it. It might be you!' : 'Somebody here is faking. Give clues, but don\'t make it too easy.')); front.children[1].style.fontSize = fits(w, 236, 46, 20) + 'px'; k.append(back, front); d.append(k, mk('em', '', 'Tap to look')); d.setAttribute('aria-label', 'Tap to look at your card'); let open = false;
    O.onclick = () => { if (!open) { open = true; d.classList.add('open'); d.lastChild.textContent = 'Got it'; d.setAttribute('aria-label', `${front.children[0].textContent} ${w}. Tap to go on.`); this.io.sfx('card'); this.io.buzz(12); } else { this.io.sfx('tap'); O.hidden = true; this.dealt = false; this.draw(); } }; O.append(d); O.hidden = false;
  }
  peek() { if (this.dealt && this.m.ph !== 'clue') { this.pick.hidden = true; this.dealt = false; } }

  // ------------------------------------------------------------ the big moments
  // S: { busy: nothing can be tapped, text: what it says at the top, votes: who voted for whom so far, lit: who is in the light, stamp: { i: 'yes' or 'no' }, bars: who is behind bars, guess, word: show it on the list }
  stage(m) {
    const S = this.scene || (m.ph === 'guess' || (m.rec && m.pick === m.faker) ? { lit: m.faker, stamp: { [m.faker]: 'yes' }, bars: m.faker } : m.rec ? { lit: m.faker, stamp: { [m.faker]: 'yes' } } : m.ph === 'vote' && m.cand ? {} : null), on = S && (S.busy || S.lit >= 0); this.root.classList.toggle('hush', !!on);
    this.men.forEach((q, i) => { const st = S?.stamp?.[i] || '', v = S?.votes; q.e.classList.toggle('lit', !!S && S.lit === i); q.e.classList.toggle('jail', S?.bars === i); if (q.stamp.dataset.v !== st) { q.stamp.dataset.v = st; q.stamp.textContent = st === 'yes' ? 'Faker!' : st === 'no' ? 'Not faking' : ''; } if (!this.scene || !this.scene.busy) q.how = !S ? null : S.bars === i ? 'caught' : m.rec && S.lit === i ? 'cheer' : null; const l = v ? v.map((w, k) => (w === i ? k : -1)).filter((k) => k >= 0) : [], key = l.join(); if (q.votes.dataset.k !== key) { q.votes.dataset.k = key; q.votes.textContent = ''; for (const k of l) { const cv = mk('canvas'); this.io.bust(cv, m.s[k].c); cv.style.setProperty('--c', CHARS[m.s[k].c].color); q.votes.append(cv); } } });
  }
  news(was, m) {
    const e = m.ev[0]; if (e === 'clue' && m.clues[m.ev[1]].length > was.clues[m.ev[1]].length) { this.io.sfx(m.ev[1] === m.i ? 'tap' : 'chat'); this.hop(m.ev[1]); const no = this.next && !this.myTurn && this.why(this.next.t); if (no) this.drop_(`${this.name(m.ev[1])} just said that. Get another one ready.`); }
    if (was.ph === 'clue' && m.ph === 'vote') { this.next = null; this.shut(true); this.sel = null; this.later(() => { this.banner('Who\'s faking?', 'Talk it over, then vote', 2000); this.io.sfx('go'); this.io.buzz(40); }, 700); } if (e === 'vote' && m.ev[1] !== m.i && !m.ev[2]) this.io.sfx('clack');
    if (was.ph === 'vote' && m.seen && JSON.stringify(m.seen) !== JSON.stringify(was.seen)) this.reveal(was, m); else if (was.ph === 'vote' && m.ph !== 'vote') this.reveal(was, m); else if (was.ph === 'guess' && m.rec) this.guessed(was, m); this.draw();
  }
  hop(i) { const e = this.men[i]?.b; if (!e) return; e.classList.remove('hop'); void e.offsetWidth; e.classList.add('hop'); }
  // The votes go up one by one, then whoever was picked, then who it really was
  reveal(was, m) {
    this.stop(); this.sel = null; this.pick.hidden = true; this.shown = [...was.t]; this.fx.textContent = ''; const v = m.seen, S = this.scene = { busy: true, text: 'The votes are in…', votes: m.s.map(() => -1), lit: -1, stamp: {} }, io = this.io, n = v.length, say = (t) => { S.text = t; }, step = Math.min(420, 1900 / n); let at = 650; const go = (ms, fn) => { at += ms; this.later(() => { fn(); this.draw(); }, at); }, tie = m.ph === 'vote'; if (document.hidden) { this.scene = null; return; } io.sfx('gate');
    v.forEach((w, k) => go(k ? step : 0, () => { S.votes[k] = w; io.sfx('clack'); this.hop(w); })); this.ends = 0;
    if (tie) { go(800, () => { this.banner('It\'s a tie!', `Vote again: ${m.cand.map((i) => this.who(i)).join(' or ')}`, 2300); io.sfx('warn'); say('It\'s a tie!'); }); go(2200, () => { this.scene = null; }); return; }
    const yes = m.pick === m.faker, f = m.faker, caught = () => { S.lit = f; S.stamp[f] = 'yes'; this.men[f].how = 'caught'; io.sfx('stamp'); io.buzz([50, 40, 90]); }, me = f === m.i;
    if (m.pick < 0) go(850, () => { this.banner('Still a tie!', 'So nobody gets picked', 1700); io.sfx('warn'); say('Still a tie, so nobody gets picked.'); }); else { go(850, () => { S.lit = m.pick; say(m.pick === m.i ? 'They picked you…' : `You picked ${this.name(m.pick)}…`); io.sfx('drum'); }); }
    if (yes) { go(1500, () => { caught(); say(me ? 'You\'re caught!' : `${this.name(f)} was faking!`); this.root.classList.add('siren'); io.sfx('siren'); }); go(750, () => { S.bars = f; io.sfx('clank'); io.sfx('slam'); }); go(1500, () => { this.root.classList.remove('siren'); this.scene = m.rec ? this.scene : null; if (this.scene) this.scene.busy = false; if (me) { io.sfx('turn'); io.buzz(25); } }); this.ends = performance.now() + at + 200; return; }
    if (m.pick >= 0) go(1500, () => { S.stamp[m.pick] = 'no'; io.sfx('bump'); io.sfx('stamp'); say(m.pick === m.i ? 'You weren\'t faking!' : `${this.name(m.pick)} wasn't faking!`); });
    go(1700, () => { S.lit = f; S.stamp = { ...S.stamp, [f]: 'yes' }; this.men[f].how = 'cheer'; io.sfx('stamp'); io.sfx('sweep'); this.banner(me ? 'You got away with it!' : `It was ${this.name(f)}!`, me ? '+2 points' : 'And they got away with it', 2100); say(''); }); go(2300, () => { S.busy = false; }); this.ends = performance.now() + at + 60;
  }
  // The caught faker's guess
  guessed(was, m) {
    this.stop(); this.sel = null; this.shown = [...was.t]; const S = this.scene = { busy: true, text: '', lit: m.faker, stamp: { [m.faker]: 'yes' }, bars: m.faker, guess: true }, right = m.guess === m.word, me = m.faker === m.i, n = me ? 'You' : this.name(m.faker), io = this.io; if (document.hidden) { this.scene = null; return; } this.men[m.faker].how = 'caught'; this.banner(`"${m.list[m.guess]}?"`, me ? 'That\'s your guess' : `That's ${n}'s guess`, 1500); io.sfx('drum');
    this.later(() => { S.word = true; if (right) { S.bars = -1; this.men[m.faker].how = 'cheer'; io.sfx('sweep'); this.banner('That\'s the word!', me ? 'You talk your way out: +2' : `${n} talks their way out`, 1900); } else { io.sfx(me ? 'lose' : 'goal'); this.banner('Wrong!', `It was ${m.list[m.word]}`, 1900); } this.draw(); }, 1700); this.later(() => { S.busy = false; this.draw(); }, 3700); this.ends = performance.now() + 3750;
  }
  book() { if (!this.scene?.busy) super.book(); }
  hold() { return Math.max(300, (this.ends || 0) - performance.now()); }

  // ------------------------------------------------------------ after a round
  story(rec, over) {
    const me = this.m.i, f = rec.f, F = f === me ? 'You' : this.name(f), was = f === me ? 'were' : 'was', end = `The word was ${rec.word}.`; if (over) return [`${this.who(rec.win)} ${rec.win === me ? 'win' : 'wins'}!`, `${end} ${F} ${was} the faker.`];
    const blind = rec.alt >= 0 ? ` ${f === me ? 'Yours' : F + '\'s'} was ${this.m.list[rec.alt]}.` : ''; return rec.how === 'caught' ? [f === me ? 'You got caught!' : `${F} got caught!`, `${end}${blind} ${F} guessed ${this.m.list[rec.guess]}.`] : rec.how === 'named' ? [`${F} guessed the word!`, `${end}${blind} ${f === me ? 'Caught, but you' : `${F} got caught, but`} talked ${f === me ? 'your' : 'their'} way out.`] : [`${F} got away with it!`, `${end}${blind} ${rec.how === 'tie' ? 'The vote was a tie.' : `Most of you picked ${rec.pick === me ? 'you' : this.name(rec.pick)}.`}`];
  }
  lines(got, end, k, rec) { const v = rec.votes[k]; return [k === rec.f ? ['The faker', got ? '+' + got : '0'] : [v < 0 ? 'No vote' : 'Voted', got ? '+' + got : '0', v]]; }
  rule() { const o = this.m.o; return `Vote for the faker: 1 point. A faker who gets away, or guesses the word: 2 points. First to ${o.target}.`; }
}
