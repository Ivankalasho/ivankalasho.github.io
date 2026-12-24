// Last Card: match the color or the number and get rid of everything. 108 cards: four colors of 25, four wild cards and four wild +4s.
// Types: 0 to 9, then skip, reverse, +2, wild, wild +4. Colors: 0 to 3, and -1 for the wild ones.
export const DEAL = 7, SKIP = 10, TURN = 11, TWO = 12, WILD = 13, FOUR = 14, COLORS = ['red', 'blue', 'green', 'yellow'];
const TYPES = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, SKIP, SKIP, TURN, TURN, TWO, TWO];
export const type = (id) => (id >= 104 ? FOUR : id >= 100 ? WILD : TYPES[id % 25]), color = (id) => (id >= 100 ? -1 : Math.floor(id / 25)), isWild = (id) => id >= 100;
export const points = (id) => { const t = type(id); return t < 10 ? t : t < WILD ? 20 : 50; }, worth = (hand) => hand.reduce((a, id) => a + points(id), 0);
export const byColor = (a, b) => (color(a) + 5) % 5 - (color(b) + 5) % 5 || type(a) - type(b) || a - b;
const NAMES = { [SKIP]: 'skip', [TURN]: 'reverse', [TWO]: '+2' }; export const called = (t) => NAMES[t] ?? String(t);
// top: the card on the pile, col: the color to match, pend: how many cards the next one has to take, unless they pass it on
export function whyNot(id, top, col, pend) {
  const t = type(id), u = type(top); if (pend) return t === FOUR || (t === TWO && u === TWO) ? null : u === FOUR ? 'Only another +4 gets you out of this' : 'Only another +2 or a +4 gets you out of this';
  return isWild(id) || color(id) === col || t === u ? null : `Play a ${COLORS[col]} one${isWild(top) ? '' : ` or a ${called(u)}`}`;
}
export const fits = (id, top, col, pend = 0) => whyNot(id, top, col, pend) === null;
export function bestColor(hand) { const n = [0, 0, 0, 0]; for (const id of hand) if (!isWild(id)) n[color(id)] += 1 + points(id) / 40; const m = Math.max(...n); return m ? n.indexOf(m) : Math.floor(Math.random() * 4); }
// Computer players. g: { hand, top, col, pend, next: how many cards the next one has, only: the one card allowed, or -1 }. Returns the card, or null to take one.
export function choose(g) {
  let best = null; const near = g.next <= 2; for (const id of g.only >= 0 ? [g.only] : g.hand) {
    if (!fits(id, g.top, g.col, g.pend)) continue; const t = type(id), rest = g.hand.filter((q) => q !== id); let s = t < 10 ? 10 + t * 0.4 : t === WILD ? 2 : t === FOUR ? (near ? 22 : 0) : t === TWO ? (near ? 20 : 11) : near ? 18 : 10; if (!rest.length) s += 100;
    if (!isWild(id)) s += rest.filter((q) => color(q) === color(id)).length * 0.9; if (rest.length < 3 && isWild(id)) s += 6; s += Math.random() * 1.5; if (!best || s > best[1]) best = [id, s];
  }
  return best ? best[0] : null;
}
