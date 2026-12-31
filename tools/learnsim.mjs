// Checks the Learn Spades guide: every situation is a legal one with one right card, every claim is true, and in whole practice hands the coach's reasons hold up. node tools/learnsim.mjs [hands]
import { LESSONS, card, cards, quizOf, reason, winners, callTip, named } from '../js/cards/slessons.js';
import { legal, winning, beats, isSpade, hi, choose, tell, count, estimate, nilRisk } from '../js/cards/spades.js';
import { SpadesMatch } from '../js/cards/sworld.js';
import { suit } from '../js/cards/rules.js';
let bad = 0; const no = (...a) => { bad++; if (bad < 30) console.log('WRONG', ...a); }, N = { L: 'Lee', P: 'Pat', R: 'Rae' }, long = (t, max, w) => { if (t.length > max) no('too long', t.length, w, t); };
for (const L of LESSONS) L.steps.forEach((q, i) => {
  const w = `${L.id} ${i + 1}`, h = cards(q.hand), d = cards(q.down), th = cards(q.then), all = [...h, ...d, ...th]; if (new Set(all).size !== all.length || all.some((c) => !(c >= 0 && c < 52))) no(w, 'a card twice or not a card'); long(q.title(N), 24, w); long((q.say || q.ask)(N), 190, w); if (q.yes) long(q.yes(N, 0), 125, w); for (const f of Object.values(q.no || {})) long(f(N), 125, w);
  if (['look', 'tell', 'count', 'blind'].includes(q.kind) && h.length !== 13) no(w, 'not 13 cards', h.length);
  if (q.kind === 'play') {
    const t = d.map((c, k) => [(q.lead + k) % 4, c]), g = card(q.good), l = legal(h, t, !!q.br); if (t.length && (t[t.length - 1][0] + 1) % 4) no(w, 'it is not your turn'); if (!t.length && q.lead) no(w, 'lead'); if (!l.includes(g)) no(w, 'the right card is not allowed'); if (l.length < 2 || h.length < 2) no(w, 'nothing to pick');
    for (const c of h) if (c !== g && l.includes(c) && !Object.entries(q.no).some(([u]) => u === '*' || card(u) === c)) no(w, 'no words for', named(c)); for (const u of Object.keys(q.no)) if (u !== '*' && !h.includes(card(u))) no(w, 'words for a card you do not have', u);
    const end = [...t, [0, g], ...th.map((c, k) => [k + 1, c])]; if (end.length !== 4) no(w, 'not four cards'); if (winning(end)[0] !== q.takes) no(w, 'won by', winning(end)[0]);
    const m = { hand: h, trick: t, me: 0, mate: 2, broken: !!q.br, seen: new Set(d), nil: q.nil || [0, 0, 0, 0], won: q.won || [0, 0, 0, 0], need: q.call ? Math.max(0, q.call[0] - (q.won[0] + q.won[2])) : 4, theirs: q.call ? Math.max(0, q.call[1] - q.won[1] - q.won[3]) : 3, bags: true }, c = choose(m); if (c !== g) console.log('  note:', w, 'the computer would play', named(c), 'instead of', named(g));
    if (q.won) { const s = q.won.reduce((a, v) => a + v, 0); if (s + h.length !== 13) no(w, `${s} won and ${h.length} cards left`); }
  }
  if (q.kind === 'tell' || q.kind === 'count') { if (q.bad({ m: 0, ...q.best })) no(w, 'the best answer is called wrong'); for (const n of q.also || []) if (q.bad({ n, m: 0 })) no(w, 'also right, but called wrong'); let good = 0; for (let n = q.kind === 'tell' ? 0 : 1; n < 14; n++) for (let m = 0; m < 3; m++) { const b = q.bad({ n, m }); if (!b) good++; else long(b, 140, w); } if (!q.best.nil && !good) no(w, 'no right number'); for (const u of Object.keys(q.tags || {})) if (!h.includes(card(u))) no(w, 'tag'); const told = q.before?.find((b) => b[0] === 2)?.[1]; console.log('  note:', w, q.kind === 'tell' ? 'computer says ' + tell(h) + ', nil risk ' + nilRisk(h).toFixed(2) : 'computer calls ' + count(h, told), JSON.stringify(q.best)); }
  if (q.kind === 'quiz') { const r = quizOf(q); if (!q.pick.includes(r.pts)) no(w, 'the right answer is not there', r.pts); for (const v of q.pick) if (v !== r.pts && !q.no[v]) no(w, 'no words for', v); }
});
// Whole hands with the coach, checking what each reason says
const hands = +(process.argv[2] || 400), seen = {}; let text = 0;
for (let k = 0; k < hands; k++) {
  const slots = new Map([0, 1, 2, 3].map((i) => [i, { pid: i, name: 'n' + i, char: i, bot: true }])), M = new SpadesMatch({ run: k, slots, all() {}, openLobby() {} }, { seats: [0, 1, 2, 3], skill: 1, blind: false }); let spin = 0;
  while (M.phase !== 'hand' && M.phase !== 'over' && spin++ < 9999) {
    if (M.phase === 'call' && M.turn === 0) { const h = M.seats[0].hand, p = M.seats[2], cal = M.caller(0), t = callTip(h, cal ? p.say : null, cal && !!p.nil, cal, N); long(t.text, 190, 'call'); const lit = winners(h); for (const c of Object.keys(lit)) if (!h.includes(+c)) no('lit a card you do not have'); const e = cal ? M.count(0, t.n || 1, !!t.nil) : M.tell(0, t.n || 0, t.m || 0, !!t.nil); if (e) no('call tip not allowed', e, JSON.stringify(t)); continue; }
    if (M.phase === 'play' && M.turn === 0) {
      const g = M.mind(0), c = choose(g), [id, words] = reason(g, c, N), l = legal(g.hand, g.trick, g.broken), best = g.trick.length ? winning(g.trick) : null, wins = best && beats(c, best[1]), win = best ? l.filter((q) => beats(q, best[1])) : [], ours = best?.[0] === 2, same = g.hand.filter((q) => suit(q) === suit(c)), left = [...Array(52).keys()].filter((q) => !g.seen.has(q) && !g.hand.includes(q)), up = left.some((q) => suit(q) === suit(c) && hi(q) > hi(c)), led = best ? suit(g.trick[0][1]) : -1, must = same.length === g.hand.length || led === suit(c);
      seen[id] = (seen[id] || 0) + 1; text = Math.max(text, words.length); const T = { last: g.hand.length === 1, only: l.length === 1 && same.length === 1 && led === suit(c), only1: l.length === 1 && !best, 'nil-lead': g.nil[0] && !best, 'nil-stuck': g.nil[0] && wins, 'nil-duck': g.nil[0] && best && !wins, 'cover-lead': g.nil[2] && !best && hi(c) >= 11, boss: !best && !up && !isSpade(c), 'boss-spade': !best && !up && isSpade(c), 'done-lead': !best && g.need <= 0, 'prey-lead': !best && [1, 3].some((i) => g.nil[i] && !g.won[i]), lone: same.length === 1 && !best && !isSpade(c) && g.hand.some(isSpade), 'low-lead': !best && up, 'over-me': ours && win.length === l.length, save: g.nil[2] && !g.won[2] && ours && wins, 'over-cut': wins && isSpade(c) && isSpade(best[1]) && led !== 0, cut: wins && isSpade(c) && !g.hand.some((q) => suit(q) === led), 'last-win': wins && g.trick.length === 3 && (!/just enough/.test(words) || win.every((q) => hi(q) >= hi(c))), top: wins && !up, ahead: wins && g.trick.length < 3, prey: best && g.nil[best[0]] && best[0] % 2 === 1 && !g.won[best[0]] && !wins, mine: ours && !wins, cant: !win.length && best && !ours, done: g.need <= 0 && !wins, leave: ours && !wins, early: g.trick.length === 1 && !wins && !ours, wait: best && !wins && win.length > 0 }; void must;
      if (!T[id]) no(id, words, '|', g.hand.map(named).join(', '), '| on the table:', g.trick.map(([i, q]) => i + ' ' + named(q)).join(', '), '| plays', named(c), JSON.stringify({ need: g.need, nil: g.nil, won: g.won })); long(words, 120, id); M.play(0, c); continue;
    }
    M.wait = 0; M.tick();
  }
  if (spin > 9990) no('stuck');
}
console.log(Object.entries(seen).sort((a, b) => b[1] - a[1]).map((q) => q.join(' ')).join(', '), '| longest', text); console.log(bad ? bad + ' WRONG' : 'nothing wrong'); process.exit(bad ? 1 : 0);
