// Battle arenas, described as a grid of 4-unit cells. Every cell has a height, so karts climb ramps, drop off roofs and get blocked by walls.
import { ell, rr, line, lg, poly, star } from '../art.js';
export const CELL = 4, N = 22, SIZE = N * CELL, DECK = 2.6, WALL = 5.2;

const BALES = ['......................', '.s........oo........s.', '...1111........1111...', '...1OO1...##...1OO1...', '...1111<..##..>1111...', '...1111<......>1111...', '....^^..........^^....', '..........bb..........', '...##....j..j....##...', '.s..................s.', '..o....b..##..b....o..', '..o....b..##..b....o..', '......................', '...##....j..j....##...', '..........bb..........', '....vv..........vv....', '...1111<......>1111...', '...1111<..##..>1111...', '...1OO1...##...1OO1...', '...1111........1111...', '.s........oo........s.', '......................'];
const PLAZA = ['......................', '.s....o........o....s.', '..###....####....###..', '..###....####....###..', '..#................#..', '....j....b..b....j....', '..........vv..........', '..##...11111111...##..', '.......1O1111O1.......', '......>111##111<......', '.s.o..>11####11<..o.s.', '...o..>11####11<..o...', '......>111##111<......', '.......1O1111O1.......', '..##...11111111...##..', '..........^^..........', '....j....b..b....j....', '..#................#..', '..###....####....###..', '..###....####....###..', '.s....o........o....s.', '......................'];
function tray() {
  const g = []; for (let z = 0; z < N; z++) { let r = ''; for (let x = 0; x < N; x++) { const dx = x - 10.5, dz = z - 10.5, d = Math.hypot(dx, dz), cx = Math.abs(dx) < 1, cz = Math.abs(dz) < 1; r += d > 10.8 ? '#' : d < 2.2 ? (d < 1 ? 'O' : '1') : d < 4.9 ? (cx ? (d < 3.2 ? (dz < 0 ? 'v' : '^') : '.') : cz ? (d < 3.2 ? (dx < 0 ? '>' : '<') : '.') : '~') : '.'; } g.push(r); }
  const put = (x, z, c) => { g[z] = g[z].slice(0, x) + c + g[z].slice(x + 1); };
  for (const [x, z] of [[4, 4], [17, 4], [4, 17], [17, 17], [10, 2], [11, 2], [10, 19], [11, 19], [2, 10], [2, 11], [19, 10], [19, 11]]) put(x, z, 'o');
  for (const [x, z] of [[7, 3], [14, 3], [7, 18], [14, 18], [3, 7], [3, 14], [18, 7], [18, 14]]) put(x, z, '#');
  for (const [x, z] of [[6, 6], [15, 6], [6, 15], [15, 15]]) put(x, z, 'j'); for (const [x, z] of [[10, 5], [11, 5], [10, 16], [11, 16], [5, 10], [5, 11], [16, 10], [16, 11]]) put(x, z, 'b');
  for (const [x, z] of [[5, 2], [16, 2], [1, 9], [20, 12], [5, 19], [16, 19]]) put(x, z, 's'); return g;
}

export class Arena {
  constructor(name, theme, grid, blurb, song) {
    this.name = name; this.theme = theme; this.g = grid; this.blurb = blurb; this.song = song; this.boxes = []; this.spawns = [];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const c = grid[z][x], p = [(x + 0.5) * CELL, (z + 0.5) * CELL]; if (c === 'o' || c === 'O') this.boxes.push([p[0], c === 'O' ? DECK : 0, p[1]]); if (c === 's') this.spawns.push([p[0], p[1], Math.atan2(SIZE / 2 - p[0], SIZE / 2 - p[1])]); }
  }
  cell(cx, cz) { return cx < 0 || cz < 0 || cx >= N || cz >= N ? '#' : this.g[cz][cx]; }
  at(x, z) { return this.cell(Math.floor(x / CELL), Math.floor(z / CELL)); }
  h(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), c = this.cell(cx, cz), u = x / CELL - cx, v = z / CELL - cz;
    switch (c) { case '#': return WALL; case '1': case 'O': return DECK; case '>': return DECK * u; case '<': return DECK * (1 - u); case 'v': return DECK * v; case '^': return DECK * (1 - v); case '~': return -1.4; default: return 0; }
  }
  // Which neighbouring cells can a kart drive (or drop) into?
  links() {
    if (this._l) return this._l; const L = this._l = Array.from({ length: N * N }, () => []);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Z = z + dz, c = this.cell(X, Z); if (c === '#' || c === '~' || this.cell(x, z) === '#' || this.cell(x, z) === '~') continue; const e = 0.02, ex = (x + 0.5 + dx * (0.5 - e)) * CELL, ez = (z + 0.5 + dz * (0.5 - e)) * CELL, fx = (x + 0.5 + dx * (0.5 + e)) * CELL, fz = (z + 0.5 + dz * (0.5 + e)) * CELL; if (this.h(fx, fz) - this.h(ex, ez) < 0.7) L[Z * N + X].push(z * N + x); } // reversed: who can reach me
    return L;
  }
  // Distance-to-target field for the computer drivers
  field(tx, tz) { const L = this.links(), d = new Int16Array(N * N).fill(9999), s = Math.floor(tz / CELL) * N + Math.floor(tx / CELL); if (!(s >= 0 && s < N * N)) return d; d[s] = 0; let q = [s]; while (q.length) { const n = []; for (const c of q) for (const p of L[c]) if (d[p] === 9999) { d[p] = d[c] + 1; n.push(p); } q = n; } return d; }
}

export const ARENAS = [
  new Arena('The Bale Yard', 'fields', BALES, 'Four tobacco forts with ramps and rooftops to defend.', 'kart1'),
  new Arena('Plaza Vieja', 'havana', PLAZA, 'Narrow night streets around a raised fountain square.', 'kart2'),
  new Arena('The Big Ashtray', 'ash', tray(), 'Round and round the ember pit. Don\'t fall in.', 'kart3'),
];

export const PAL = {
  fields: { floor: ['#8fcf52', '#7fc145'], deck: '#e8b86a', deckLine: '#a86a24', side: '#b5793a', wall: '#c98d3e', ramp: '#f0cf8c' },
  havana: { floor: ['#5d4a86', '#544079'], deck: '#e8a08a', deckLine: '#a84a5a', side: '#b8607a', wall: '#f6a58b', ramp: '#ffd0a8' },
  ash: { floor: ['#7f7672', '#746b67'], deck: '#d8d0c8', deckLine: '#6d6460', side: '#57504d', wall: '#8a5023', ramp: '#b9aeab' },
};

// Top-down painting of an arena: used as the 3D floor texture, the preview card and the minimap.
export function paintArena(c, a, S) {
  const P = PAL[a.theme], k = S / N; c.save(); c.scale(k / 16, k / 16); const U = 16;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const t = a.cell(x, z), X = x * U, Z = z * U, deck = '1O'.includes(t), ramp = '<>^v'.includes(t); c.fillStyle = deck ? P.deck : ramp ? P.ramp : t === '~' ? '#ff5a10' : t === '#' ? P.side : P.floor[(x + z) % 2]; c.fillRect(X, Z, U + 0.4, U + 0.4);
    if (a.theme === 'fields' && !deck && !ramp && t !== '#') for (let i = 0; i < 5; i++) { const q = (x * 37 + z * 71 + i * 53) % 97; line(c, [[X + (q % 15), Z + ((q * 7) % 15)], [X + (q % 15) + 0.8, Z + ((q * 7) % 15) - 2.4]], q % 2 ? '#a8e068' : '#66a838', 0.9); }
    if (a.theme === 'havana' && !deck && !ramp && t !== '#') { c.strokeStyle = 'rgba(255,220,255,.13)'; c.lineWidth = 0.7; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(X + 8, Z + 16 - i * 4 + 4, 8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } }
    if (a.theme === 'ash' && !deck && !ramp && t !== '#' && t !== '~') { for (let i = 0; i < 6; i++) { const q = (x * 41 + z * 67 + i * 59) % 101; ell(c, X + (q % 16), Z + ((q * 3) % 16), 0.6 + (q % 3) * 0.3, 0.5, q % 2 ? 'rgba(255,255,255,.3)' : 'rgba(30,20,18,.28)'); } if ((x * 7 + z * 11) % 13 === 0) line(c, [[X + 2, Z + 4], [X + 7, Z + 8], [X + 12, Z + 6], [X + 14, Z + 13]], '#ff6a1f', 1); }
    if (deck) { c.fillStyle = P.deckLine; for (let i = 0; i < 4; i++) c.fillRect(X, Z + i * 4, U + 0.4, 0.6); c.fillRect(X + ((z * 5 + x * 3) % 16), Z, 0.6, 4); }
    if (ramp) { const v = t === '^' || t === 'v'; for (let i = 0; i < 3; i++) { const o = i * 5.3 + 2.6; c.save(); c.translate(X + 8, Z + 8); c.rotate({ '^': 0, '>': Math.PI / 2, v: Math.PI, '<': -Math.PI / 2 }[t]); poly(c, [[-6, 8 - o + 2.4], [0, 8 - o - 1.6], [6, 8 - o + 2.4], [6, 8 - o + 4.4], [0, 8 - o + 0.6], [-6, 8 - o + 4.4]], v ? '#d92d24' : '#d92d24'); c.restore(); } }
    if (t === '~') { for (let i = 0; i < 4; i++) ell(c, X + ((x * 31 + i * 23) % 16), Z + ((z * 29 + i * 37) % 16), 3.4, 2.4, i % 2 ? '#ffb020' : '#e03a08'); }
    if (t === 'b') { rr(c, X + 1.4, Z + 1.4, 13.2, 13.2, 3, '#1c5fd8', '#fff', 1); for (const o of [3.4, 7.8]) poly(c, [[X + 3.4, Z + o + 4.6], [X + 8, Z + o], [X + 12.6, Z + o + 4.6], [X + 12.6, Z + o + 7], [X + 8, Z + o + 2.6], [X + 3.4, Z + o + 7]], '#8fe0ff'); }
    if (t === 'j') { ell(c, X + 8, Z + 8, 7, 7, '#d92d24', '#fff', 1.2); ell(c, X + 8, Z + 8, 4.4, 4.4, '#ffc93d', '#8a1512', 0.8); star(c, X + 8, Z + 8, 3.6, 1.5, '#fff'); }
  }
  // Soft shadow where walls and decks meet the floor
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const lo = !'#1O<>^v'.includes(a.cell(x, z)); if (!lo) continue; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ('#1O'.includes(a.cell(x + dx, z + dz))) { const X = x * U, Z = z * U, g = dx ? c.createLinearGradient(dx > 0 ? X + 16 : X, 0, dx > 0 ? X + 9 : X + 7, 0) : c.createLinearGradient(0, dz > 0 ? Z + 16 : Z, 0, dz > 0 ? Z + 9 : Z + 7); g.addColorStop(0, 'rgba(20,6,30,.42)'); g.addColorStop(1, 'rgba(20,6,30,0)'); c.fillStyle = g; c.fillRect(X, Z, U, U); } }
  c.restore();
}
export function drawArenaPreview(cv, a) {
  cv.width = 480; cv.height = 300; const c = cv.getContext('2d'); c.fillStyle = { fields: '#7ed3f2', havana: '#2b1657', ash: '#4a1410' }[a.theme]; c.fillRect(0, 0, 480, 300); const t = document.createElement('canvas'); t.width = t.height = 352; const p = t.getContext('2d'); paintArena(p, a, 352);
  // Oblique view with raised blocks
  c.save(); c.translate(240, 26); c.transform(0.72, 0.36, -0.72, 0.36, 0, 0); c.drawImage(t, 0, 0, 330, 330); c.restore(); const s = 330 / N, iso = (x, z, h) => [240 + (x - z) * s * 0.72, 26 + (x + z) * s * 0.36 - h * 7], P = PAL[a.theme], bl = ['#f6a58b', '#7fc8c0', '#f7cf6e', '#9db7e8', '#f08fa8'];
  for (let q = 0; q < N * 2; q++) for (let x = 0; x < N; x++) { const z = q - x; if (z < 0 || z >= N) continue; const ch = a.cell(x, z); if (!'#1O'.includes(ch)) continue; if (a.theme === 'ash' && ch === '#' && Math.hypot(x - 10.5, z - 10.5) > 10.8) continue; const h = ch === '#' ? 3.4 : 1.8, top = ch === '#' ? (a.theme === 'havana' ? bl[(x >> 2) + (z >> 2) & 3] : P.wall) : P.deck; poly(c, [iso(x, z + 1, h), iso(x + 1, z + 1, h), iso(x + 1, z + 1, 0), iso(x, z + 1, 0)], P.side); poly(c, [iso(x + 1, z, h), iso(x + 1, z + 1, h), iso(x + 1, z + 1, 0), iso(x + 1, z, 0)], P.deckLine); poly(c, [iso(x, z, h), iso(x + 1, z, h), iso(x + 1, z + 1, h), iso(x, z + 1, h)], top); }
  for (const [x, , z] of a.boxes) { const [X, Y] = iso(x / 4, z / 4, a.at(x, z) === 'O' ? 3 : 1.2); rr(c, X - 5, Y - 6, 10, 10, 2, '#ffc93d', '#2a1208', 1.6); }
  [['#e8392f', 5, 9], ['#2f7de8', 15, 7], ['#2fb35a', 9, 15]].forEach(([col, x, z]) => { const [X, Y] = iso(x, z, 0); for (const d of [-7, 0, 7]) { line(c, [[X, Y - 6], [X + d, Y - 22]], '#fff', 1); ell(c, X + d, Y - 27, 5, 6, col, '#2a1208', 1.4); } rr(c, X - 8, Y - 8, 16, 8, 3, '#8a5023', '#2a1208', 1.6); });
}
