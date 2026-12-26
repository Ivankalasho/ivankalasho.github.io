// The room moves to another phone again and again, in the middle of every kind of game. Nothing may change on the way and the game has to go on to its end.
import { Host } from '../js/host.js';
import { arrange } from '../js/cards/poker.js';
import { choose } from '../js/cards/spades.js';
import { whyNot } from '../js/cards/last.js';
import { LEVELS, OCEAN } from '../js/levels.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
let bad = 0; const fail = (t) => { if (++bad < 8) console.log('WRONG', t); }, ROUNDS = +(process.argv[2] || 3), S = { moves: 0, most: 0 };
const mk = (uid, local) => { const l = { got: [], local, send: (m) => l.got.push(m), sendFast() {}, close() { l.onclose?.(); }, onmsg() {}, onclose() {} }; return l; };
const flat = (t) => { const o = JSON.parse(t); if (o.cm) o.cm.v = 0; for (const s of o.slots) { delete s.raw; delete s.ps; } return JSON.stringify(o); };
let clock = 0; Object.defineProperty(globalThis, 'performance', { value: { now: () => clock } });
const step = (h, n) => { for (let i = 0; i < n; i++) { clock += 1000 / 60; for (const s of h.slots.values()) s.seen = h.clock || 0; h.tick(); } };
// The host's phone goes away and the next one carries on
function move(h, lead) {
  const text = h.freeze(); S.moves++; S.most = Math.max(S.most, text.length); const n = Host.thaw(text); if (flat(n.freeze()) !== flat(text)) { const a = flat(text), b = flat(n.freeze()); let i = 0; while (a[i] === b[i]) i++; fail(`${h.phase} changed on the way: ${a.slice(Math.max(0, i - 60), i + 60)} became ${b.slice(Math.max(0, i - 60), i + 60)}`); }
  const me = mk(lead, true); n.connect(me); me.onmsg({ k: 'hello', uid: lead, re: 1, pid: [...n.slots.values()].find((s) => s.uid === lead).pid, run: n.run, at: 'x' }); for (const s of [...n.slots.values()]) if (!s.bot && s.uid !== lead) { const l = mk(s.uid); if (!n.adopt(s.uid, l)) fail('nobody took ' + s.uid); l.onmsg({ k: 'hello', uid: s.uid, re: 1, pid: s.pid, run: n.run, at: 'x' }); if (!l.got.some((m) => m.k === 'welcome' && m.re)) fail('no welcome'); }
  if (n.slots.size !== h.slots.size || n.phase !== h.phase) fail(`${h.phase}: ${h.slots.size} people became ${n.slots.size}`); return n;
}
const room = () => { const h = new Host('TEST'); for (const [i, u] of ['a', 'b', 'c'].entries()) { const l = mk(u, !i); h.connect(l); l.onmsg({ k: 'hello', uid: u, name: u, char: i }); } h.addBot(); return h; };
const linkOf = (h, i) => h.slots.get(h.cm.seats[i].pid)?.link;
const GAMES = {
  concon: { go: (h) => h.playCards({ rounds: 2 }), act: (h) => { const M = h.cm; if (M.phase === 'score') M.next(); else { const s = M.seats[M.turn]; if (!s.bot) { if (M.phase === 'draw') M.act(M.turn, { a: 'draw' }); M.act(M.turn, { a: 'disc', c: s.hand[0] }); } } } },
  pusoy: { go: (h) => h.playPusoy({ dbl: true, vals: [500, 1000, 1500], sweep: { ante: 300, seed: 100 }, color: { ante: 200, seed: 0 } }), act: (h, k) => { const M = h.cm; if (M.phase === 'show') { if (M.pick >= 0) M.any(); if (M.n > 6) M.finish(); else M.next(); } else M.seats.forEach((s, i) => { if (!s.bot && !M.ready(i) && M.phase === 'set') { if (k % 7 === 3) M.vote(i, true); else if (M.owes(i)) (k + i) % 3 ? M.set(i, arrange(s.hand), 'take') : M.fold(i); else M.set(i, arrange(s.hand), (k + i) % 4 ? '' : 'dbl'); } }); if (h.cm) { const brought = M.seats.reduce((a, s) => a + s.start + s.buy, 0), have = M.seats.reduce((a, s) => a + s.bal, 0) + M.pot; if (brought !== have) fail(`Pusoy money: ${brought} became ${have}`); } } },
  spades: { go: (h) => h.playSpades({ teams: true, target: 120, bet: 500, bagAt: 4 }), act: (h) => { const M = h.cm; if (M.phase === 'hand') M.next(); else if (M.phase === 'over') M.finish(); else { const s = M.seats[M.turn]; if (!s.bot && M.wait <= 0) { if (M.phase === 'call') M.speak(M.turn); else if (M.phase === 'play') M.play(M.turn, choose(M.mind(M.turn))); } } } },
  gammon: { go: (h) => h.playGammon({ target: 1, bet: 300, cube: true }), act: (h) => { const M = h.cm; if (M.phase === 'over') { M.end(); return; } if (M.phase === 'game') { M.next(); return; } const s = M.seats[M.w]; if (s && !s.bot) { s.gone = true; s.away = -1e9; const w = M.w; for (let i = 0; i < 60 && M.w === w && ['roll', 'move', 'offer'].includes(M.phase); i++) { M.wait = 0; M.tick(); } s.gone = false; } } },
  bones: { go: (h) => h.playBones({ target: 60, bet: 500, teams: true }), act: (h) => { const M = h.cm; if (M.phase === 'hand') M.next(); else if (M.phase === 'over') M.finish(); else if (!M.seats[M.turn].bot && M.wait <= 0) { const l = M.can(M.turn); if (l.length) M.play(M.turn, l[0][0], l[0][1]); else if (!M.dry) M.draw(M.turn); } } },
  last: { go: (h) => h.playLast({ target: 60, bet: 500, swap: true }), act: (h) => { const M = h.cm; if (M.phase === 'hand') M.next(); else if (M.phase === 'over') M.finish(); else if (['play', 'drew'].includes(M.phase) && !M.seats[M.turn].bot && M.wait <= 0) { const i = M.turn, id = M.seats[i].hand.find((c) => (M.phase === 'drew' ? c === M.drew : !whyNot(c, M.top, M.col, M.pend))); if (id !== undefined) M.play(i, id, 1, (i + 1) % 4); else M.draw(i); } } },
  faker: { go: (h) => h.playFaker({ target: 6, bet: 500 }), act: (h, k) => { const M = h.cm; if (M.phase === 'hand') M.next(); else if (M.phase === 'over') M.finish(); else M.seats.forEach((s, i) => { if (s.bot || M.wait > 0) return; if (M.phase === 'clue' && M.turn === i) M.clue(i, M.think(i)); else if (M.phase === 'vote' && M.votes[i] < 0) M.vote(i, M.suspect(i)); else if (M.phase === 'guess' && M.faker === i) M.name(i, (M.alt + 1 + (k % 11)) % 12); }); } },
  kart: { go: (h) => { h.openArenas(); h.playKart(0); }, act: () => {}, n: 260, end: 'kresults' },
  island: { go: (h) => { h.openMap(); h.sel = 0; h.play({ elim: false }); }, act: () => {}, n: 40 },
  knockout: { go: (h) => { h.openMap(); h.sel = 1; h.play({ elim: true, left: 2 }); }, act: () => {}, n: 40 },
  ocean: { go: (h) => { h.openMap(); h.sel = OCEAN; h.play({ elim: false }); }, act: () => {}, n: 30 },
};
for (const [name, G] of Object.entries(GAMES)) {
  if (process.argv[3] && !process.argv[3].split(',').includes(name)) continue;
  let ended = 0, most = 0; for (let r = 0; r < ROUNDS; r++) {
    let h = room(); G.go(h); const N = G.n || 7000, who = 'abc'; let k = 0; for (; k < N && h.live() | !!h.cm; k++) { step(h, G.n ? 45 : 14); if (!h.cm && !h.live()) break; G.act(h, k); if (k % (G.n ? 3 : 11) === 0) { h = move(h, who[(k + r) % 3]); most = Math.max(most, h.freeze().length); } }
    if (!G.n && h.cm) fail(`${name} never ended`); if (G.end && h.phase !== G.end) fail(`${name} never ended: ${h.phase}`); if (/results/.test(h.phase)) { ended++; if (!h.fin) fail(`${name}: nobody can be told how it ended`); }
  } console.log(`${name}: ${ended} of ${ROUNDS} finished, up to ${Math.round(most / 1024)} KB to pass on`);
}
console.log(`${S.moves} moves, ${bad ? bad + ' WRONG' : 'nothing lost on the way'}`); process.exit(bad ? 1 : 0);
