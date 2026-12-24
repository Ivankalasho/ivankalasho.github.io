// Bones, which is dominoes the way it's played for points. Tiles are numbered 0-0, 0-1, 1-1, 0-2, … so the big set (up to 9-9) starts with the small one (up to 6-6).
// The line is a list of [tile, arm, who, points]. The first tile has arm -1. After that 0 is the left end, 1 the right, and 2 and 3 go off
// the top and bottom of the first double, the spinner, once it has a tile on both sides.
export const HAND = 7, tiles = (top) => ((top + 1) * (top + 2)) / 2;
export const tile = (id) => { const b = Math.floor((Math.sqrt(8 * id + 1) - 1) / 2); return [id - (b * (b + 1)) / 2, b]; }, idOf = (a, b) => (a > b ? idOf(b, a) : (b * (b + 1)) / 2 + a);
export const dots = (id) => { const [a, b] = tile(id); return a + b; }, isDouble = (id) => { const [a, b] = tile(id); return a === b; }, near5 = (n) => Math.round(n / 5) * 5;
const other = (id, v) => { const [a, b] = tile(id); return a === v ? b : a; };

// What is open: four ends, or null for one that isn't there. dbl: a double lies across that end and counts twice.
export function read(line, spin) {
  if (!line.length) return { ends: [null, null, null, null], hub: -1, sum: 0 };
  const [a, b] = tile(line[0][0]), ends = [{ v: a, dbl: a === b, n: 0 }, { v: b, dbl: a === b, n: 0 }, null, null]; let hub = spin && a === b ? 0 : -1, arm = -1;
  for (let i = 1; i < line.length; i++) {
    const [id, k] = line[i], e = ends[k], v = other(id, e.v), dbl = isDouble(id); ends[k] = { v, dbl, n: e.n + 1 };
    if (hub >= 0 && !ends[2] && (arm < 0 ? ends[0].n && ends[1].n : k === arm)) { const h = tile(line[hub][0])[0]; ends[2] = { v: h, dbl: false, n: 0 }; ends[3] = { v: h, dbl: false, n: 0 }; }
    if (spin && hub < 0 && dbl) { hub = i; arm = k; }
  }
  let sum = 0; if (line.length === 1) sum = a + b; else ends.forEach((e, k) => { if (e && (k < 2 || e.n)) sum += e.dbl ? e.v * 2 : e.v; }); return { ends, hub, sum };
}
// Every way to put one tile down. A lone double looks the same from both sides, so that's one way and not two.
export function spots(id, line, spin, R = read(line, spin)) { if (!line.length) return [-1]; const [a, b] = tile(id), l = []; R.ends.forEach((e, k) => { if (e && (e.v === a || e.v === b) && !(k === 0 && line.length === 1 && isDouble(line[0][0]))) l.push(k); }); return l; }
export function moves(hand, line, spin) { const R = read(line, spin); return hand.flatMap((id) => spots(id, line, spin, R).map((k) => [id, k])); }
export const points = (line, spin) => { const { sum } = read(line, spin); return sum % 5 ? 0 : sum; };
// The tile that starts a game: the biggest double anybody has, or the heaviest tile if nobody has one. Returns [who, tile].
export function opener(hands) { let best = null; hands.forEach((h, i) => h.forEach((id) => { const s = (isDouble(id) ? 1000 : 0) + dots(id) * 10 + tile(id)[1]; if (!best || s > best[2]) best = [i, id, s]; })); return best.slice(0, 2); }

// Computer players. g: { hand, line, spin, fives, top, next: how many tiles the next one has, foe: the next one is not on my team, void: numbers they are out of }
export function choose(g) {
  const seen = new Set([...g.hand, ...g.line.map((q) => q[0])]), hidden = Array.from({ length: tiles(g.top) }, (_, i) => i).filter((i) => !seen.has(i) && !tile(i).some((v) => g.void?.has(v))); let best = null;
  for (const [id, k] of moves(g.hand, g.line, g.spin)) {
    const line = [...g.line, [id, k]], R = read(line, g.spin), rest = g.hand.filter((q) => q !== id), got = g.fives && R.sum % 5 === 0 ? R.sum : 0; let s = got + dots(id) * 0.14 + (isDouble(id) ? 1.2 : 0); if (!rest.length) s += 60;
    s += rest.filter((q) => spots(q, line, g.spin, R).length).length * 0.7 + new Set(rest.flatMap(tile)).size * 0.25;
    if (g.fives && hidden.length) { let sum = 0; for (const h of hidden) { let top = 0; for (const e of spots(h, line, g.spin, R)) top = Math.max(top, points([...line, [h, e]], g.spin)); sum += top; } s -= (g.foe ? 1 : -0.4) * (sum / hidden.length) * Math.min(3, g.next * 0.5); }
    if (g.void && R.ends.filter(Boolean).every((e) => g.void.has(e.v))) s += g.foe ? 5 : -4; s += Math.random() * 0.6; if (!best || s > best[2]) best = [id, k, s];
  }
  return best && best.slice(0, 2);
}
