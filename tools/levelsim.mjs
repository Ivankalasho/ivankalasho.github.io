// The computers' levels in Pusoy and Spades: Hard beats Normal, Normal beats Easy, nobody peeks, and the choice survives the host leaving.
// node tools/levelsim.mjs [how much: 1 is quick] [only: pusoy, spades or rest]
import { Host } from '../js/host.js';
import { SpadesMatch } from '../js/cards/sworld.js';
import { settle, wrongOrder } from '../js/cards/poker.js';
import { setHand } from '../js/cards/pbrain.js';
import { choose, legal } from '../js/cards/spades.js';
import { suit } from '../js/cards/rules.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const N = +(process.argv[2] || 1), only = process.argv[3], R = Math.random, seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, mix = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }; let bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'ok   ' : 'WRONG', t, x ?? ''); }, join = (h, uid) => { const l = { got: [], send(m) { this.got.push(m); }, sendFast() {}, close() { l.onclose(); }, local: uid === 'u0' }; h.connect(l); l.onmsg({ k: 'hello', name: uid, uid }); return l; };

// Pusoy: the same deals set by one level and then by another, against the same three hands
if (!only || only === 'pusoy') for (const [a, b, n] of [[1, 0, 250], [2, 1, 1300]]) {
  let sum = 0, sq = 0, no = 0; const M = n * N; for (let k = 0; k < M; k++) { const d = mix(Array(52).keys()), h = [0, 1, 2, 3].map((i) => d.slice(i * 13, i * 13 + 13)), g = { n: 4, vals: [2500, 2500, 2500], pot: 0 }, x = setHand(a, h[0], g), y = setHand(b, h[0], g); for (const q of [x, y]) if (wrongOrder(q) || new Set(q.flat()).size !== 13 || !q.flat().every((c) => h[0].includes(c)) || q.map((l) => l.length).join() !== '3,5,5') no++; if (x.flat().join() === y.flat().join()) continue; const o = h.slice(1).map((q) => setHand(1, q, g)), v = (settle([x, ...o], g.vals).net[0] - settle([y, ...o], g.vals).net[0]) / 100; sum += v; sq += v * v; }
  const e = sum / M, er = Math.sqrt(sq / M / M); ok(`Pusoy: ${['Easy', 'Normal', 'Hard'][a]} beats ${['Easy', 'Normal', 'Hard'][b]}`, e > 2 * er && !no, `$${e.toFixed(1)} more a hand, give or take ${er.toFixed(1)}, ${no} wrong hands`);
}
// Spades: two computers on one level against two on another
if (!only || only === 'spades') for (const [a, b, n] of [[1, 0, 160], [2, 1, 110]]) {
  const h = new Host('TEST'); while (h.slots.size < 4) h.addBot(); h.playSpades({ bet: 0 }); const M = h.cm, L = [a, b, a, b]; M.level = (i) => L[i]; let hands = 0, sum = 0, sq = 0, f = 0; while (hands < n * N && f++ < 5e6) { M.wait = Math.min(M.wait, 1); h.tick(); if (M.phase === 'hand' || M.phase === 'over') { hands++; const v = M.rec.r[0].pts - M.rec.r[1].pts; sum += v; sq += v * v; M.phase === 'over' ? M.again() : M.next(); } }
  const e = sum / hands, er = Math.sqrt(sq / hands / hands); ok(`Spades: ${['Easy', 'Normal', 'Hard'][a]} beats ${['Easy', 'Normal', 'Hard'][b]}`, e > 1.5 * er, `${e.toFixed(0)} points more a hand, give or take ${er.toFixed(0)}`);
}
if (!only || only === 'rest') {
  // Nobody peeks: deal the hidden cards to the other three some other way, and a Hard computer still thinks exactly the same
  let same = 0, n = 0, void1 = 0; for (let k = 0; k < 60 * N; k++) {
    const h = new Host('TEST'); while (h.slots.size < 4) h.addBot(); h.playSpades({ skill: 2, teams: k % 3 !== 2 }); const M = h.cm, stop = k % 5 === 0 ? 0 : 1 + Math.floor(R() * 44); M.level = () => 1; let f = 0; while (M.phase !== 'hand' && M.seen.size < stop && f++ < 9000) { M.wait = 0; h.tick(); } while (M.phase === 'took') h.tick(); if (stop === 0) for (let q = Math.floor(R() * 4); q > 0; q--) { M.wait = 0; h.tick(); } if (!['call', 'play'].includes(M.phase)) continue; delete M.level;
    M.seats.forEach((s, i) => { for (let q = 0; q < 4; q++) if (M.none[i] >> q & 1 && s.hand.some((c) => suit(c) === q)) void1++; }); const i = M.turn, twin = (deal) => Object.assign(Object.create(SpadesMatch.prototype), M, { seats: M.seats.map((s, q) => ({ ...s, hand: deal[q] })) }), A = twin(M.seats.map((s) => s.hand)), rest = mix(M.seats.flatMap((s, q) => (q === i ? [] : s.hand))), B = twin(M.seats.map((s, q) => (q === i ? s.hand : rest.splice(0, s.hand.length)))), say = (X) => { Math.random = seeded(k + 7); const T = X.ponder(i); while (!T.ready) T.step(500); const r = X.phase === 'play' ? T.best : [T.own, T.count, T.goNil].join(); Math.random = R; return r; }, x = say(A), y = say(B); n++; if (x === y) same++; if (M.phase === 'play' && !legal(M.seats[i].hand, M.trick, M.broken).includes(x)) bad++;
  }
  ok('Spades: a Hard computer never looks at hidden cards', n > 30 && same === n, `${same} of ${n} the same`); ok('and only remembers what everybody saw', !void1);
  // Whoever takes the room over keeps the level, and the host can change it in the middle of a hand
  for (const g of ['pusoy', 'spades']) { const h = new Host('TEST'); join(h, 'u0'); join(h, 'u1'); while (h.slots.size < 4) h.addBot(); g === 'pusoy' ? h.playPusoy({ skill: 2 }) : h.playSpades({ skill: 2 }); for (let k = 0; k < 900; k++) h.tick(); const t = Host.thaw(h.freeze(), { uid: 'u1' }); ok(`${g}: still on Hard after the host leaves`, (t.host || t).cm.o.skill === 2, (t.host || t).cm?.o.skill); h.cm.skill(0); ok(`${g}: changed to Easy, and every phone is told`, h.cm.o.skill === 0 && [...h.slots.values()].filter((s) => !s.bot).every((s) => { const m = s.link.got.at(-1); return (g === 'pusoy' ? m.sk : m.o.skill) === 0; })); for (const v of [undefined, 7, 'x', null, 1.5]) { h.cm.skill(v); if (h.cm.o.skill !== 1) bad++; } }
  { const h = new Host('TEST'); join(h, 'u0'); h.playSpades({ skill: 0 }); const M = h.cm, me = M.seats.findIndex((s) => !s.bot); ok('Spades: on Easy, a person\'s partner plays Normal and the others play Easy', M.level((me + 2) % 4) === 1 && M.level((me + 1) % 4) === 0 && M.level(me) === 1); }
}
void choose; console.log(bad ? bad + ' WRONG' : 'levels: nothing wrong'); process.exit(bad ? 1 : 0);
