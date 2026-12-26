// Whole games of Con Con with nobody at the screen: every move goes through the real rules, and the cards are counted after each one.
import { Host } from '../js/host.js';
import { newDeck, ways, wayKey, isKilled, cardName } from '../js/cards/rules.js';
import { think } from '../js/cards/cbot.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
let bad = 0; const N = +(process.argv[2] || 30), S = { rounds: 0, turns: 0, dead: 0, never: 0, open: 0, opened: 0, killed: 0, bytes: 0, long: 0, takes: 0, kept: 0, draws: 0 };
for (let g = 0; g < N; g++) {
  const n = 2 + (g % 5), h = new Host('TEST'); h.strict = true; const got = []; let link; link = { send: (m) => { if (m.k[0] === 'C') { got.push(m); S.bytes = Math.max(S.bytes, JSON.stringify(m).length); } }, sendFast() {}, close() {} }; h.connect(link); link.onmsg({ k: 'hello', name: 'P0', char: 0, uid: 'u0' }); while (h.slots.size < n) h.addBot();
  h.playCards({ rounds: 4 }); const M = h.cm, size = newDeck(n).length;
  const check = () => { const all = [...M.deck, ...M.disc, ...M.melds.flatMap((m) => m.c), ...M.seats.flatMap((s) => s.hand)]; if (all.length !== size || new Set(all).size !== size) throw new Error(`cards went missing: ${all.length} of ${size}`); for (const m of M.melds) { const q = ways(m.c).find((o) => wayKey(o) === wayKey(m)); if (!q || q.t !== m.t) throw new Error('bad pair on the table ' + m.c.map(cardName)); if (isKilled(m)) throw new Error('a finished pair was left on the table'); } S.killed += M.fx.length ? 0 : got.at(-1)?.e?.filter((e) => e[0] === 'kill').length || 0; };
  let f = 0; while (h.cm && f++ < 60 * 60 * 40) {
    if (M.phase === 'score') { const r = M.res; S.rounds++; S.turns += M.turns; S.long = Math.max(S.long, M.turns); if (r.w < 0) S.dead++; for (const s of M.seats) { S.opened += s.down ? 1 : 0; S.never += s.down ? 0 : 1; } if (r.w >= 0 && r.row[r.w] !== -25) throw new Error('winner score'); M.next(); continue; }
    const v = M.v, was = [M.turn, M.took, M.phase]; if (M.turn === 0 && M.phase !== 'score') { const no = M.act(0, think(M, 0)); if (no) throw new Error('player move refused: ' + no); } else { M.wait = 0; h.tick(); } if (M.v !== v) check(); if (was[2] === 'draw' && M.phase === 'play') M.took === null ? S.draws++ : S.takes++; if (was[1] !== null && was[2] === 'play' && (M.turn !== was[0] || M.phase === 'score') && M.seats[was[0]]?.hand.includes(was[1])) S.kept++;
  }
  if (h.cm) { bad++; console.log(`game ${g} (${n} players) never ended`, M.turns); } const end = got.find((m) => m.k === 'Cend'); if (!end || end.res.some((r, i) => i && r.sum < end.res[i - 1].sum)) { bad++; console.log('wrong order at the end'); }
  for (const m of got) if (m.k === 'Cs' && m.ph !== 'score' && m.s.some((s) => s.h)) { bad++; console.log('a phone was sent somebody else\'s hand'); break; }
}
console.log(`${N} games, ${S.rounds} rounds, ${(S.turns / S.rounds).toFixed(0)} turns a round (longest ${S.long}), ${S.dead} rounds with no winner, ${S.killed} pairs killed, went down ${(S.opened / (S.opened + S.never) * 100).toFixed(0)}% of the time, biggest message ${S.bytes} B, took the thrown card ${(S.takes / (S.takes + S.draws) * 100).toFixed(0)}% of the time and kept it ${(S.kept / S.takes * 100).toFixed(0)}% of those`); process.exit(bad ? 1 : 0);
