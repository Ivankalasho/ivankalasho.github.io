// Plays whole nights of Bones with every option and checks each bone, each point and each cent with a second, separate referee.
import { Host } from '../js/host.js';
import { tiles, tile, dots } from '../js/cards/bones.js';
import { Board } from '../js/cards/bboard.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
let bad = 0; const fail = (t) => { if (++bad < 10) console.log('WRONG', t); }, N = +(process.argv[2] || 60), S = { games: 0, hands: 0, out: 0, block: 0, five: 0, tie: 0, plays: 0, pts: 0, drew: 0, knock: 0, long: 0 };
const mk = () => { const l = { got: [], local: true, send: (m) => l.got.push(m), sendFast() {}, close() { l.onclose?.(); }, onmsg() {}, onclose() {} }; return l; };
// The second referee: two arms from the first bone, and two more from the first double
class Ref {
  constructor(spin) { this.spin = spin; this.n = 0; this.arm = [[], [], [], []]; this.hub = null; }
  add(id, k) {
    const [a, b] = tile(id); this.n++; if (this.n === 1) { this.start = [a, b]; if (this.spin && a === b) this.hub = { v: a, k: -1 }; return null; } if (this.n > 1 && !(k in this.arm)) return 'no such end'; if (k > 1 && !this.open) return 'top and bottom are not open yet'; const v = this.val(k); if (v !== a && v !== b) return `${a}-${b} does not go on a ${v}`;
    this.arm[k].push([v, v === a ? b : a]); if (this.spin && !this.hub && a === b) this.hub = { v: a, k, at: this.arm[k].length }; return null;
  }
  get open() { const h = this.hub; return !!h && (h.k < 0 ? this.arm[0].length > 0 && this.arm[1].length > 0 : this.arm[h.k].length > h.at); }
  val(k) { const l = this.arm[k]; return l.length ? l[l.length - 1][1] : k < 2 ? this.start[k] : this.hub.v; }
  get sum() { if (this.n === 1) return this.start[0] + this.start[1]; let s = 0; for (let k = 0; k < 4; k++) { const l = this.arm[k]; if (l.length) { const [a, b] = l[l.length - 1]; s += a === b ? a * 2 : b; } else if (k < 2) s += this.start[0] === this.start[1] ? this.start[0] * 2 : this.start[k]; } return s; }
}
for (let g = 0; g < N; g++) {
  const people = 1 + (g % 6), h = new Host('TEST'), ls = []; for (let i = 0; i < people; i++) { const l = mk(); h.connect(l); l.onmsg({ k: 'hello', uid: 'u' + i, name: 'p' + i, char: i }); ls.push(l); } const o = { fives: g % 3 !== 2, teams: g % 4 === 1, draw: g % 5 !== 3, target: [10, 100, 150, 250][g % 4], bet: g % 2 ? 1234 : 0 }; h.playBones(o); const M = h.cm; for (const s of M.seats) if (Math.random() < 0.5) s.bot = true; if (o.teams && ![4, 6].includes(M.seats.length)) fail('teams of ' + M.seats.length);
  let hand = '', ref, have, score, B; const money = M.seats.map(() => 0); let lastLine = 0, over = 0, tick = 0;
  for (; tick < 4e6 && over < 2; tick++) {
    if (M.wait > 2) M.wait = 1; const before = M.hand + '.' + M.game; h.tick(); const now = M.hand + '.' + M.game;
    if (M.phase === 'play' && !M.wait && !M.auto(M.turn)) { // a person: mostly fine moves, and sometimes nonsense that has to be refused
      const i = M.turn, s = M.seats[i], can = M.can(i), snap = JSON.stringify(M.view(0)); if (Math.random() < 0.2) { const no = M.play(i, Math.floor(Math.random() * 60) - 2, Math.floor(Math.random() * 6) - 1), fine = no === null; if (!fine && snap !== JSON.stringify(M.view(0))) fail('a refused move changed something'); if (!M.play((i + 1) % M.seats.length, s.hand[0], 0)) fail('played out of turn'); } else if (can.length) { if (M.draw(i) === null) fail('drew with one that fits'); const [id, e] = can[Math.floor(Math.random() * can.length)]; if (M.play(i, id, e)) fail('a fine move was refused'); } else if (!M.dry && M.draw(i)) fail('could not draw');
    }
    if (now !== hand) { hand = now; if (M.hand === 1) score = M.sides.map(() => 0); ref = new Ref(o.fives); lastLine = 0; B = new Board(o.fives, 28, 9); if (M.seats.some((s) => s.hand.length !== 7) && !M.line.length) fail('not 7 each'); S.hands++; if (M.must >= 0) { const all = M.seats.flatMap((s) => s.hand), dbl = all.filter((q) => tile(q)[0] === tile(q)[1]); if (dbl.length ? Math.max(...dbl) !== M.must : Math.max(...all.map(dots)) !== dots(M.must)) fail('the wrong one starts'); } }
    for (; lastLine < M.line.length; lastLine++) { const [id, e, i, got] = M.line[lastLine], no = ref.add(id, lastLine ? e : -1); if (no) fail(no); const due = o.fives && ref.sum % 5 === 0 ? ref.sum : 0; if (due !== got) fail(`ends of ${ref.sum} gave ${got}`); score[M.side(i)] += got; S.plays++; S.pts += got; B.sync(M.line.slice(0, lastLine + 1)); }
    S.long = Math.max(S.long, M.line.length);
    if (tick % 40 === 0 || M.rec) { have = [...M.seats.flatMap((s) => s.hand), ...M.pile, ...M.line.map((q) => q[0])]; if (have.length !== tiles(M.top) || new Set(have).size !== have.length) fail('a bone went missing'); M.seats.forEach((s, i) => { const v = M.view(i), t = JSON.stringify({ ...v, h: 0, rec: 0 }); if (v.h !== s.hand) fail('wrong hand sent'); if (!M.rec && (v.rec || /hand|"pile":\[/.test(t))) fail('somebody else\'s bones were sent'); if (v.must >= 0 && i !== M.turn) fail('told who has the double'); }); }
    if (!M.rec) continue; const r = M.rec, left = M.seats.map((s) => s.hand.reduce((a, q) => a + tile(q)[0] + tile(q)[1], 0)), side = M.sides.map((_, k) => M.members(k).reduce((a, i) => a + left[i], 0)); S[r.how]++; S.drew += M.seats.reduce((a, s) => a + s.hand.length, 0);
    let k = -1, pts = 0; if (r.how === 'out') { const w = M.seats.findIndex((s) => !s.hand.length); if (w !== r.w) fail('wrong one went out'); k = M.side(w); pts = side.reduce((a, v) => a + v, 0) - side[k]; } else if (r.how === 'block') { S.knock++; if (M.seats.some((s) => s.hand.some((q) => [0, 1, 2, 3].some((e) => (e < 2 || ref.open) && tile(q).includes(ref.val(e))))) || (o.draw && M.pile.length)) fail('it was not blocked'); const low = Math.min(...side); if (side.filter((v) => v === low).length === 1) { k = side.indexOf(low); pts = side.reduce((a, v) => a + v, 0) - 2 * low; } else S.tie++; } if (r.how !== 'five') { if (o.fives) pts = Math.round(pts / 5) * 5; if (k !== r.k || pts !== r.pts) fail(`${r.how}: ${pts} for ${k} but got ${r.pts} for ${r.k}`); if (k >= 0) score[k] += pts; }
    if (score.join() !== M.sides.map((s) => s.score).join()) fail(`score ${M.sides.map((s) => s.score)} should be ${score}`); const top = Math.max(...score); if (top >= o.target !== r.win >= 0 || (r.win >= 0 && score[r.win] !== top)) fail('wrong winner'); if (r.how === 'five' && (r.win < 0 || r.pts)) fail('stopped early');
    if (r.win < 0) { if (M.next()) fail('no next hand'); } else { over++; S.games++; const up = M.members(r.win); M.seats.forEach((_, i) => { money[i] += up.includes(i) ? (o.bet * (M.seats.length - up.length)) / up.length : -o.bet; }); if (M.folk.map((f) => f.net).join() !== money.join() || money.reduce((a, v) => a + v, 0)) fail(`money ${M.folk.map((f) => f.net)} should be ${money}`); if (over < 2 && M.again()) fail('no next game'); }
  }
  if (over < 2) fail(`game ${g} never ended`); M.finish(); const end = ls[0].got[ls[0].got.length - 1]; if (end.k !== 'Dend' && !ls[0].got.some((m) => m.k === 'Dend')) fail('no end of the night'); const big = Math.max(...ls[0].got.map((m) => JSON.stringify(m).length)); if (big > 15000) fail(`a message of ${big}`);
}
console.log(bad ? `${bad} WRONG` : 'bones ok', JSON.stringify(S)); process.exit(bad ? 1 : 0);
