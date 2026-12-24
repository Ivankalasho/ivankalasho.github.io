// The rules of backgammon. A side is a list of 26 counts seen from that player's own chair: [0] is off the board, 1 to 24 are the points
// (home is 1 to 6) and [25] is the bar. The other side's point p is the same place on the board as my 25 - p.
export const BAR = 25, MEN = 15;
export const fresh = () => { const s = Array(26).fill(0); s[6] = 5; s[8] = 3; s[13] = 5; s[24] = 2; return [s, s.slice()]; };
export const pips = (s) => s.reduce((a, n, p) => a + n * p, 0);
export const without = (dice, d) => { const i = dice.indexOf(d); return dice.filter((_, k) => k !== i); };
const highest = (s) => { for (let p = 25; p > 0; p--) if (s[p]) return p; return 0; };

// Where a checker on f lands with die d, or -1 if it can't go
export function land(me, op, f, d) { if (!me[f] || (me[25] && f !== 25)) return -1; const t = f - d; if (t > 0) return op[25 - t] < 2 ? t : -1; const top = highest(me); return top > 6 || (t < 0 && top > f) ? -1 : 0; }
// Moves it and says if somebody got hit
export function shift(me, op, f, d) { const t = Math.max(0, f - d); me[f]--; me[t]++; if (t && op[25 - t] === 1) { op[25 - t] = 0; op[25]++; return true; } return false; }

// The most dice that can still be played
export function longest(me, op, dice) {
  if (!dice.length) return 0; let best = 0; for (let k = 0; k < dice.length; k++) { const d = dice[k]; if (k && dice[k - 1] === d) continue; const rest = without(dice, d); for (let f = 25; f > 0; f--) { if (!me[f]) continue; if (land(me, op, f, d) >= 0) { const a = me.slice(), b = op.slice(); shift(a, b, f, d); best = Math.max(best, 1 + longest(a, b, rest)); if (best === dice.length) return best; } if (f === 25) break; } } return best;
}
// Every single move allowed right now. Both dice have to be played if there's any way to do it, and the bigger one if only one can be.
export function legal(me, op, dice) {
  const best = longest(me, op, dice), out = []; if (!best) return out;
  for (const d of new Set(dice)) { const rest = without(dice, d); for (let f = 25; f > 0; f--) { const t = land(me, op, f, d); if (t < 0) continue; const a = me.slice(), b = op.slice(), hit = shift(a, b, f, d); if (1 + longest(a, b, rest) === best) out.push({ f, d, t, hit }); } }
  if (best === 1 && dice.length === 2 && dice[0] !== dice[1]) { const hi = Math.max(...dice); if (out.some((m) => m.d === hi)) return out.filter((m) => m.d === hi); } return out;
}
// Everywhere one checker can go, with more than one die too: place -> { path: [dice], hits }
export function routes(me, op, dice, f) {
  const out = new Map(), go = (a, b, ds, p, path, hits) => { for (const m of legal(a, b, ds).sort((x, y) => x.d - y.d)) { if (m.f !== p) continue; const A = a.slice(), B = b.slice(), h = hits + shift(A, B, m.f, m.d), np = [...path, m.d], old = out.get(m.t); if (!old || np.length < old.path.length || (np.length === old.path.length && h > old.hits)) out.set(m.t, { path: np, hits: h }); if (m.t) go(A, B, without(ds, m.d), m.t, np, h); } }; go(me, op, dice, f, [], 0); return out;
}
export function whyNot(me, op, dice, f) {
  if (me[25] && f !== 25) return 'Bring your checker in from the bar first.'; if (!me[f]) return 'You have nothing there.'; if (legal(me, op, dice).some((m) => m.f === f)) return null; if ([...new Set(dice)].some((d) => land(me, op, f, d) >= 0)) return new Set(dice).size > 1 ? 'You have to use both dice if you can. Try another one.' : 'You have to use as many dice as you can. Try another one.';
  return f <= 6 && highest(me) > 6 && dice.some((d) => d >= f) ? 'Everybody has to be home before you can take any off.' : 'That one is blocked.';
}
// Every way a whole turn can end: [{ me, op, path: [[from, die], …] }]
export function turns(me, op, dice) {
  dice = [...dice].sort((a, b) => b - a); // the bigger die first, so when two ways end the same, the one that's allowed is kept
  const seen = new Map(), twin = dice.length > 1 && dice[0] === dice[1]; let best = 0; const go = (a, b, ds, path, from) => { let moved = false; for (let k = 0; k < ds.length; k++) { const d = ds[k]; if (k && twin) break; const rest = without(ds, d); for (let f = a[25] ? 25 : from; f > 0; f--) { if (land(a, b, f, d) < 0) continue; moved = true; const A = a.slice(), B = b.slice(); shift(A, B, f, d); go(A, B, rest, [...path, [f, d]], twin ? f : 24); } } if (moved || path.length < best) return; if (path.length > best) { best = path.length; seen.clear(); } const key = a.join() + '|' + b.join(); if (!seen.has(key)) seen.set(key, { me: a, op: b, path }); };
  go(me, op, dice, [], 24); const l = [...seen.values()]; if (!best) return []; if (best === 1 && dice.length === 2 && !twin) { const hi = Math.max(...dice), big = l.filter((q) => q.path[0][1] === hi); if (big.length) return big; } return l;
}
// 1 for a win, 2 if the loser never took one off (a gammon), 3 if they also have one on the bar or in the winner's home (a backgammon)
export const winKind = (loser) => (loser[0] ? 1 : loser.some((n, p) => n && p > 18) ? 3 : 2);
export const KINDS = ['', 'A win', 'A gammon', 'A backgammon'];
