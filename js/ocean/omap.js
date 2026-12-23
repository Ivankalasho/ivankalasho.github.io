// The Big Blue: one enormous ocean, twelve zones long. Rock is a floor line and a roof line sampled every 16 units, plus loose
// solids (rounded slabs and boxes). Everything is laid out by hand with a fixed random seed, so all phones get the same sea.
import { rng } from '../const.js';

export const SEA = 240, DEPTH = 1040, STEP = 16, BUCKET = 256, NOROOF = -400;
export const E = { JELLY: 10, PUFF: 11, SHARK: 12, ANGLER: 13, EEL: 14, CRAB: 15, SWORD: 16, MINE: 17, CLAM: 18, DRONE: 19, MEGA: 20, KRAKEN: 21, TENT: 22, SPIT: 23, PIRA: 24 };
// Power-ups. `ride` ones carry you, the rest arm or protect you.
export const P = { TURBO: 0, SKI: 1, FLY: 2, CAR: 3, ORCA: 4, STORM: 5, TORP: 6, FROST: 7, SHIELD: 8, HEART: 9 };
export const PNAMES = [
  ['Turbo Fins', 'Swim much faster'], ['Jet Ski', 'Rip across the waves. Pull down to dive, let go to leap'], ['Hydro Board', 'Fly over the water, then dive-bomb what\'s below'], ['Sub Car', 'A supercar that drives, dives and rams'], ['Orca Rush', 'Ride an orca. Nothing can hurt you'],
  ['Storm Trident', 'Lightning that jumps from target to target'], ['Shark Torpedoes', 'They chase whatever you aim near'], ['Frost Cannon', 'Three icy shots that freeze things solid'], ['Pearl Shield', 'Soaks up three hits'], ['Heart Shell', 'One more bubble'],
];

// ---------------------------------------------------------------- smooth noise
const h1 = (i, s) => { let h = Math.imul(i, 374761393) + Math.imul(s, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h1(i, s) * (1 - u) + h1(i + 1, s) * u) * 2 - 1; };
const mixAt = (pts, x) => { if (x <= pts[0][0]) return pts[0].slice(1); for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const a = pts[i - 1], b = pts[i], f = (x - a[0]) / (b[0] - a[0]), u = f * f * (3 - 2 * f); return a.slice(1).map((v, k) => v + (b[k + 1] - v) * u); } return pts[pts.length - 1].slice(1); };

// ---------------------------------------------------------------- builder
class Sea {
  constructor() {
    this.R = rng(90210); this.x = 0;
    this.d = { name: 'The Big Blue', ocean: true, theme: 'sea', blurb: 'A huge ocean with jet skis, sub cars and a kraken. About 10 minutes.', zones: [], floor: [], ceil: [], path: [], solids: [], enemies: [], pods: [], coins: [], pearls: [], gates: [], gold: [], cps: [], rings: [], ramps: [], pads: [], vents: [], beams: [], drops: [], streams: [], bouncers: [], cannons: [], acid: [], spouts: [], bolts: [], deco: [], movers: [], spinners: [], cutters: [], boss: null, chase: null, goal: null, cp: null };
  }
  // pts: [distance into the zone, middle of the passage, half its height]. A passage that reaches the surface has no roof.
  zone(name, len, pal, pts, { rough = 1, amp = 5, sub = '', open = null } = {}) {
    const z = this.z = { i: this.d.zones.length, name, sub, x0: this.x, x1: this.x + len, pal, amp }; this.d.zones.push(z); const s = 11 + z.i * 7;
    for (let q = 0; q < len; q += STEP) {
      const [m, w] = mixAt(pts, q), n = (k, f) => noise((this.x + q) / f, s + k), x = this.x + q; let f = m + w + (n(1, 190) * 26 + n(2, 62) * 11 + n(3, 26) * 4) * rough, c = m - w + (n(4, 170) * 24 + n(5, 58) * 11 + n(6, 24) * 4) * rough;
      if (open && q >= open[0] && q < open[1]) c = NOROOF; else if (c < SEA + 30) c = SEA + 30 + Math.abs(n(6, 24)) * 8; f = Math.min(f, DEPTH - 30); this.d.floor.push(f); this.d.ceil.push(c); if (q % 64 === 0) this.d.path.push([x, Math.max(m, c > 0 ? c + 30 : SEA + 40)]);
    }
    this.x += len; return this;
  }
  X(q) { return this.z.x0 + q; }
  fl(q) { return this.d.floor[Math.floor(this.X(q) / STEP)]; } ce(q) { const c = this.d.ceil[Math.floor(this.X(q) / STEP)]; return c < 0 ? SEA : c; }
  // A spot in the passage: f = 0 at the roof (or the surface), 1 on the floor, below 0 up in the air
  at(q, f) { const a = this.ce(q) + 24, b = this.fl(q) - 24; return [this.X(q), f < 0 ? SEA + f * 200 : a + (b - a) * f]; }
  add(k, o) { this.d[k].push(o); return this; }
  e(type, ...l) { for (const [q, f, o] of l) { const [x, y] = this.at(q, f); this.d.enemies.push({ type, x, y, ...o }); } return this; }
  crab(...qs) { for (const q of qs) this.d.enemies.push({ type: 'CRAB', x: this.X(q), y: this.fl(q) - 8 }); return this; }
  pod(q, f, ...kinds) { const [x, y] = this.at(q, f); return this.add('pods', { x, y, kinds }); }
  pearl(q, f, g) { const [x, y] = this.at(q, f); return this.add('pearls', { x, y, g }); }
  crown(q, f) { const [x, y] = this.at(q, f); return this.add('gold', { x, y }); }
  cp(q, f = 0.5) { const [x, y] = this.at(q, f); return this.add('cps', { x, y, z: this.z.i }); }
  pad(kind, q, y) { return this.add('pads', { kind, x: this.X(q), y: y ?? SEA }); }
  ring(q, f, a = 0) { const [x, y] = this.at(q, f); return this.add('rings', { x, y, a }); }
  coins(q, f, n, dx = 20, wave = 0) { for (let i = 0; i < n; i++) { const [x, y] = this.at(q + i * dx, f); this.d.coins.push([x, y + Math.sin(i * 0.7) * wave]); } return this; }
  arc(q, h, n, dx = 24, base = SEA - 14) { for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; this.d.coins.push([this.X(q + i * dx), base - h * (1 - u * u)]); } return this; }
  loop(q, f, r, n = 14) { const [x, y] = this.at(q, f); for (let i = 0; i < n; i++) this.d.coins.push([x + Math.cos((i / n) * 6.283) * r, y + Math.sin((i / n) * 6.283) * r]); return this; }
  // Solids. cap: a thick rounded bar between two points. box: a rectangle.
  cap(x0, y0, x1, y1, r, kind = 'rock') { return this.add('solids', { t: 0, x0, y0, x1, y1, r, kind }); }
  slab(q, f, len, r, kind, tilt = 0) { const [x, y] = this.at(q, f); return this.cap(x - len / 2, y - tilt, x + len / 2, y + tilt, r, kind); }
  pillar(q, f0, f1, r, kind) { const [x, a] = this.at(q, f0), [, b] = this.at(q, f1); return this.cap(x, a - (f0 <= 0 ? 60 : 0), x + (this.R() - 0.5) * 20, b + (f1 >= 1 ? 60 : 0), r, kind); }
  box(x, y, w, h, kind = 'wood', extra) { return this.add('solids', { t: 1, x, y, w, h, kind, ...extra }); }
  gate(q, need) { const g = this.d.gates.length, x = this.X(q), a = this.ce(q) - 60, b = this.fl(q) + 60; this.d.gates.push({ x, y0: a, y1: b, need, z: this.z.i }); return this.box(x - 14, a, 28, b - a, 'gate', { gate: g }); }
  vent(q, h, period = 200, ph = 0) { return this.add('vents', { x: this.X(q), y: this.fl(q), h, period, ph }); }
  stream(q0, q1, f0, f1, vx, vy = 0) { const [x0, y0] = this.at(q0, f0), [x1, y1] = this.at(q1, f1); return this.add('streams', { x: x0, y: Math.min(y0, y1), w: x1 - x0, h: Math.abs(y1 - y0), vx, vy }); }
  // Scatter plants, rocks and props along the floor and roof
  dress(floor, roof, gap = 34, skip = []) {
    const R = this.R, pick = (l) => l[Math.floor(R() * l.length)];
    for (const [list, up] of [[floor, 0], [roof, 1]]) if (list.length) for (let q = 20 + R() * gap; q < this.z.x1 - this.z.x0 - 10; q += gap * (0.35 + R() * 1.3)) {
      if (skip.some(([a, b]) => q > a && q < b)) continue; const i = Math.floor(this.X(q) / STEP), y = up ? this.d.ceil[i] : this.d.floor[i]; if (y < 0 || (!up && y < SEA + 40)) continue; const l = up ? this.d.ceil : this.d.floor, sl = Math.atan2((l[i + 1] ?? y) - (l[i - 1] ?? y), STEP * 2); if (Math.abs(sl) > 1) continue;
      this.d.deco.push({ x: this.X(q), y: y + (up ? -3 : 3), k: pick(list), s: 0.75 + R() * 0.65, r: sl * 0.7, up, n: Math.floor(R() * 1000), f: R() < 0.5 ? -1 : 1, b: R() < 0.45 });
    } return this;
  }
  prop(k, q, o = {}) { return this.add('deco', { x: this.X(q), y: (o.y ?? this.fl(q)) + 3, k, s: 1, r: 0, up: 0, n: 0, f: 1, b: true, big: 1, ...o }); }
  // A wreck: hull boxes with a hole to swim through and a room inside
  ship(q, f, len, h) {
    const [x, y] = this.at(q, f); this.box(x, y, len, 14, 'deck'); this.box(x + 26, y + h, len - 70, 16, 'hull'); this.box(x + 12, y + 14, 14, h * 0.36, 'hull'); this.box(x + len - 40, y + 14, 14, h * 0.36, 'hull'); this.box(x + len * 0.52, y + 14, 12, h * 0.42, 'hull'); this.add('deco', { x: x + len / 2, y, k: 'wreck', s: 1, r: 0, n: q, f: 1, b: true, len, h, big: 1 }); return this;
  }
}

function build() {
  const S = new Sea(), D = S.d, A = (q) => S.X(q);

  // 1 ------------------------------------------------ Sunrise Bay: jet skis from the first second
  S.zone('Sunrise Bay', 8600, 'bay', [[0, 150, 66], [330, 150, 66], [700, 300, 90], [1200, 330, 150], [3000, 350, 170], [3300, 300, 120], [5200, 350, 190], [6400, 330, 150], [8000, 380, 190], [8599, 420, 190]], { rough: 0.55, amp: 5, open: [0, 8600], sub: 'Grab a jet ski and go!' });
  D.spawn = { x: 120, y: 190 }; S.add('cps', { x: 120, y: 190, z: 0 }); S.box(A(330), 224, 220, 10, 'dock'); S.pad(P.SKI, 600); S.pad(P.SKI, 760);
  S.coins(860, -0.1, 10, 26); for (const [q, h] of [[1300, 46], [2300, 52], [3700, 60], [5000, 54], [6500, 66], [7500, 60]]) { S.add('ramps', { x: A(q), w: 90, h }); S.arc(q + 100, h * 1.75, 12, 27); S.ring(q + 210, -(h * 1.75 + 10) / 200, -0.1); }
  S.pod(1900, -0.12, P.STORM, P.TORP, P.FROST).pod(3000, -0.12, P.SHIELD).pod(4400, -0.12, P.FLY).pod(5700, -0.12, P.TORP, P.STORM).pod(7100, -0.12, P.FROST, P.SHIELD).pod(8200, -0.12, P.TURBO);
  S.e('SWORD', [1750, 0.2], [2700, 0.25], [4050, 0.2], [5400, 0.2], [6100, 0.25], [6900, 0.2], [7900, 0.2]).e('MINE', [2050, 0.02], [2960, 0.02], [4300, 0.02], [4700, 0.02], [5850, 0.02], [6250, 0.02], [7300, 0.02], [7950, 0.02]).e('JELLY', [1500, 0.5], [2500, 0.6], [3500, 0.6], [4600, 0.5], [5600, 0.6], [6600, 0.55], [7600, 0.6]).e('PIRA', [3300, 0.3], [6400, 0.3]);
  for (const q of [2550, 4180, 6000, 7050]) S.coins(q, 0.35, 9, 22, 14); S.crown(4850, 0.93).coins(4600, 0.8, 10, 24, 10); S.ring(1620, 0.05).ring(3200, 0.05).ring(5550, 0.05).ring(8000, 0.05);
  S.dress(['stag', 'fan', 'brain', 'grass', 'grass', 'rock', 'shell', 'star', 'anem'], [], 42).prop('sandcastle', 210, { b: true }).prop('palm', 60).prop('palm', 262).prop('umbrella', 160).prop('yacht', 2380, { y: SEA + 2 }).prop('yacht', 6300, { y: SEA + 2, f: -1 });

  // 2 ------------------------------------------------ Coral Kingdom: find 3 pearls
  S.zone('Coral Kingdom', 6400, 'coral', [[0, 420, 190], [700, 440, 200], [1500, 480, 150], [2100, 540, 120], [2700, 470, 210], [3500, 500, 230], [4300, 560, 150], [5000, 480, 190], [5700, 560, 120], [6399, 580, 78]], { sub: 'Find 3 pearls to open the gate' });
  S.cp(120); S.slab(900, 0.55, 260, 26, 'coral', 10).slab(1350, 0.3, 160, 22, 'coral', -12).slab(2450, 0.62, 300, 24, 'coral').slab(3050, 0.35, 220, 28, 'coral', 14).slab(3400, 0.72, 260, 24, 'coral').slab(3950, 0.45, 300, 26, 'coral', -10).slab(4900, 0.55, 280, 28, 'coral', 12).pillar(2000, 0.7, 1, 26, 'coral').pillar(4400, 0, 0.35, 30, 'coral').pillar(5300, 0.62, 1, 26, 'coral');
  S.pearl(1500, 0.96, 0).pearl(3420, 0.94, 0).pearl(4950, 0.1, 0).gate(6250, 3);
  S.pod(420, 0.5, P.TURBO).pod(1150, 0.4, P.STORM, P.FROST).pod(2300, 0.35, P.SHIELD).pod(3200, 0.55, P.TORP).pod(4200, 0.3, P.ORCA).pod(5150, 0.75, P.STORM, P.TORP).pod(5900, 0.5, P.HEART);
  S.e('JELLY', [700, 0.4], [1250, 0.7], [1900, 0.4], [2600, 0.3], [2750, 0.45], [3650, 0.3], [3750, 0.55], [4600, 0.4], [5550, 0.5]).e('PUFF', [1050, 0.25], [2150, 0.5], [3300, 0.5], [4150, 0.7], [5100, 0.35], [5800, 0.45]).e('PIRA', [1650, 0.5], [3600, 0.8], [5400, 0.35]).e('SHARK', [3900, 0.75]).e('CLAM', [2850, 1], [4700, 1]).crab(1100, 1750, 2400, 3150, 4050, 5250);
  S.coins(560, 0.6, 10, 22, 16).coins(1750, 0.25, 8, 22, 10).loop(2700, 0.15, 44).coins(3100, 0.85, 10, 22, 8).coins(4300, 0.75, 9, 22, 14).loop(5600, 0.45, 36).coins(5900, 0.35, 8, 22, 8); S.add('bouncers', { x: A(3560), y: 640, r: 26 }).add('bouncers', { x: A(5000), y: 610, r: 26 });
  S.dress(['stag', 'stag', 'fan', 'fan', 'brain', 'tube', 'tube', 'anem', 'anem', 'grass', 'star', 'shell'], ['fan', 'tube', 'rock', 'stag'], 24);

  // 3 ------------------------------------------------ Kelp Cathedral: rivers of current
  S.zone('Kelp Cathedral', 6800, 'kelp', [[0, 580, 90], [500, 560, 160], [1200, 500, 250], [2400, 520, 270], [3300, 560, 230], [3900, 640, 120], [4400, 560, 210], [5400, 520, 260], [6200, 580, 180], [6799, 620, 110]], { sub: 'Ride the currents' });
  S.cp(140); S.stream(700, 1900, 0.28, 0.48, 3.2).stream(2100, 3300, 0.62, 0.82, 3.2).stream(4300, 5700, 0.2, 0.4, 3.4).stream(3320, 3420, 0.1, 0.95, 0.4, -2.4);
  S.slab(1500, 0.62, 260, 24, 'moss', 8).slab(2300, 0.36, 300, 26, 'moss', -8).slab(2900, 0.5, 200, 22, 'moss').slab(3700, 0.4, 180, 26, 'moss').slab(4800, 0.58, 320, 26, 'moss', 10).slab(5600, 0.55, 220, 24, 'moss', -12).pillar(1950, 0.72, 1, 24, 'moss').pillar(4100, 0, 0.38, 26, 'moss').pillar(5250, 0.7, 1, 26, 'moss');
  S.pod(600, 0.5, P.TORP, P.STORM).pod(1400, 0.4, P.TURBO).pod(2500, 0.7, P.SHIELD).pod(3400, 0.2, P.FROST).pod(4000, 0.7, P.CAR).pod(5000, 0.3, P.STORM).pod(5900, 0.5, P.TURBO, P.TORP);
  S.e('EEL', [1500, 0.74], [2300, 0.48], [2950, 0.6], [4800, 0.7], [5600, 0.67]).e('PUFF', [900, 0.4], [1800, 0.4], [2700, 0.72], [3200, 0.35], [4600, 0.3], [5400, 0.3], [6300, 0.5]).e('PIRA', [1150, 0.7], [2150, 0.2], [3600, 0.75], [5100, 0.8], [6000, 0.35]).e('SHARK', [2000, 0.55], [4450, 0.75], [5800, 0.75]).e('JELLY', [1650, 0.2], [3050, 0.2], [5300, 0.55]).crab(1300, 2200, 3000, 4700, 5500, 6100);
  S.coins(760, 0.38, 24, 44).coins(2160, 0.72, 24, 44).coins(4360, 0.3, 28, 44).loop(3800, 0.75, 34).crown(3900, 0.1).coins(6200, 0.5, 9, 22, 12); S.ring(1000, 0.38).ring(1500, 0.38).ring(2400, 0.72).ring(2900, 0.72).ring(4600, 0.3).ring(5100, 0.3);
  S.dress(['kelp', 'kelp', 'kelp', 'kelp', 'grass', 'grass', 'rock', 'fan', 'anem'], ['grass', 'rock'], 26);

  // 4 ------------------------------------------------ Ghost Fleet: wrecks, mines and 3 pearls
  S.zone('Ghost Fleet', 7000, 'wreck', [[0, 620, 120], [500, 600, 220], [1600, 600, 270], [3000, 610, 290], [4400, 600, 280], [5700, 620, 250], [6400, 680, 130], [6999, 700, 78]], { sub: 'The pearls are in the wrecks' });
  S.cp(140); S.ship(700, 0.52, 620, 150).ship(1900, 0.2, 520, 130).ship(2700, 0.6, 660, 150).ship(3900, 0.3, 560, 140).ship(4800, 0.58, 640, 150);
  S.pearl(880, 0.76, 1).pearl(4080, 0.55, 1).pearl(5260, 0.8, 1).gate(6850, 3);
  S.pod(400, 0.4, P.STORM).pod(1500, 0.4, P.TORP).pod(2150, 0.36, P.FROST, P.SHIELD).pod(3000, 0.84, P.ORCA).pod(3600, 0.3, P.TURBO).pod(4300, 0.2, P.STORM, P.TORP).pod(5700, 0.35, P.SHIELD).pod(6300, 0.5, P.HEART);
  S.e('MINE', [560, 0.7], [1420, 0.6], [1600, 0.3], [1750, 0.75], [2550, 0.35], [2620, 0.6], [3450, 0.45], [3560, 0.7], [3750, 0.2], [4620, 0.4], [4700, 0.7], [5600, 0.6], [5800, 0.75], [6050, 0.4]).e('DRONE', [1300, 0.25], [1700, 0.5], [2500, 0.7], [3300, 0.25], [3650, 0.55], [4500, 0.75], [5200, 0.25], [5900, 0.55]).e('EEL', [1050, 0.95], [3050, 0.98], [5000, 0.98]).e('SHARK', [2350, 0.7], [4300, 0.8]).e('CLAM', [1550, 1], [3500, 1], [5650, 1]).e('PIRA', [950, 0.35], [2900, 0.4], [5350, 0.4]).crab(1650, 2500, 3700, 4600, 5900);
  S.coins(760, 0.44, 14, 28).coins(1960, 0.38, 10, 24, 6).coins(2800, 0.52, 14, 28).coins(4000, 0.22, 12, 28).coins(4900, 0.5, 14, 28).loop(3560, 0.5, 40).coins(6000, 0.55, 10, 22, 14).crown(2960, 0.72);
  S.dress(['crate', 'barrel', 'anchor', 'cannon', 'grass', 'grass', 'rock', 'chest', 'anem', 'fan'], ['rock', 'grass'], 40);

  // 5 ------------------------------------------------ Neon Speedway: cars for everyone
  S.zone('Neon Speedway', 14000, 'neon', [[0, 700, 90], [500, 690, 120], [1500, 640, 140], [2600, 560, 150], [3600, 640, 170], [4700, 760, 150], [5600, 700, 190], [6800, 560, 170], [7900, 620, 200], [9200, 760, 170], [10300, 660, 160], [11500, 560, 190], [12700, 660, 160], [13999, 720, 100]], { rough: 0.22, sub: 'Jump in a car and floor it!' });
  S.cp(120); S.pad(P.CAR, 340, 700).pad(P.CAR, 7000, 560); for (let q = 700; q < 13600; q += 620) S.ring(q, 0.5 + noise(q / 900, 5) * 0.34); for (let q = 900; q < 13500; q += 930) S.coins(q, 0.5 + noise(q / 700, 8) * 0.36, 14, 27, 16);
  for (const [q, f, l, t] of [[1900, 0.5, 340, 0], [3200, 0.5, 420, 12], [4500, 0.46, 360, -12], [5900, 0.36, 380, 0], [6300, 0.72, 320, 0], [7700, 0.5, 520, 0], [8700, 0.4, 340, 14], [9700, 0.55, 420, -10], [10900, 0.5, 480, 0], [12100, 0.36, 360, 10], [12500, 0.7, 340, -8]]) S.slab(q, f, l, 18, 'neon', t);
  S.e('DRONE', [1400, 0.4], [2300, 0.3], [2800, 0.6], [3700, 0.5], [5200, 0.4], [6600, 0.5], [7300, 0.3], [8200, 0.6], [9100, 0.4], [10100, 0.5], [11400, 0.3], [11800, 0.7], [12900, 0.5]).e('MINE', [1650, 0.7], [2500, 0.45], [3900, 0.3], [4200, 0.7], [5400, 0.65], [6900, 0.75], [7450, 0.7], [8400, 0.35], [9400, 0.7], [10500, 0.35], [11200, 0.7], [12300, 0.52], [13100, 0.35]).e('PIRA', [2100, 0.75], [3500, 0.75], [4900, 0.6], [6100, 0.5], [8000, 0.75], [8950, 0.7], [10700, 0.75], [11600, 0.5], [13300, 0.6]);
  S.pod(1200, 0.6, P.TORP).pod(2400, 0.75, P.SHIELD).pod(3900, 0.75, P.CAR).pod(5000, 0.35, P.STORM).pod(6500, 0.35, P.TORP, P.FROST).pod(8100, 0.3, P.SHIELD).pod(9300, 0.35, P.CAR).pod(10400, 0.6, P.STORM, P.TORP).pod(11700, 0.55, P.HEART).pod(12800, 0.4, P.CAR);
  S.dress(['neonpalm', 'neonsign', 'neonpost', 'neonpost', 'neoncube'], ['neonlamp', 'neonlamp', 'neoncube'], 86);

  // 6 ------------------------------------------------ Midnight Trench: lights out
  S.zone('Midnight Trench', 6400, 'trench', [[0, 740, 95], [600, 780, 130], [1500, 860, 125], [2300, 820, 170], [3100, 880, 115], [3900, 800, 180], [4800, 860, 130], [5600, 780, 160], [6399, 700, 110]], { sub: 'Stay near the lights' });
  S.cp(140); S.slab(900, 0.5, 200, 22, 'dark').slab(1900, 0.45, 260, 24, 'dark', 10).slab(2500, 0.68, 220, 22, 'dark').slab(3700, 0.36, 240, 24, 'dark', -10).slab(4150, 0.66, 260, 24, 'dark').slab(5200, 0.5, 240, 24, 'dark', 8).pillar(1300, 0, 0.4, 24, 'dark').pillar(2900, 0.62, 1, 24, 'dark').pillar(4600, 0, 0.42, 24, 'dark').pillar(5700, 0.6, 1, 24, 'dark');
  for (const [q, y] of [[700, 0.95], [2200, 0.96], [3950, 0.96], [5450, 0.96]]) { const [x, yy] = S.at(q, y); S.add('bouncers', { x, y: yy, r: 26 }); }
  S.pod(420, 0.5, P.SHIELD).pod(1600, 0.5, P.STORM).pod(2350, 0.25, P.FROST, P.TORP).pod(3300, 0.5, P.TURBO).pod(4000, 0.5, P.ORCA).pod(5000, 0.7, P.STORM, P.TORP).pod(5900, 0.4, P.HEART);
  S.e('ANGLER', [1150, 0.6], [2100, 0.7], [2750, 0.4], [3500, 0.5], [4400, 0.5], [5400, 0.35], [6000, 0.5]).e('JELLY', [800, 0.25], [1500, 0.75], [2400, 0.5], [3150, 0.3], [3850, 0.75], [4700, 0.7], [4900, 0.3], [5800, 0.3]).e('EEL', [1900, 0.58], [3700, 0.5], [5200, 0.62]).e('PIRA', [1750, 0.25], [3000, 0.35], [4250, 0.35], [5600, 0.6]).crab(1000, 2600, 3400, 5000);
  S.coins(500, 0.3, 10, 22, 12).coins(1350, 0.7, 10, 22, 8).loop(2300, 0.4, 40).coins(3200, 0.65, 10, 22, 12).loop(3950, 0.4, 44).coins(5000, 0.35, 10, 22, 12).crown(3080, 0.95).coins(6050, 0.6, 9, 22, 10);
  S.dress(['glowshroom', 'glowshroom', 'glowgrass', 'glowgrass', 'crystal', 'rock', 'tube'], ['crystal', 'glowvine', 'glowvine', 'rock'], 34);

  // 7 ------------------------------------------------ Shark Alley: outrun the big one
  S.zone('Shark Alley', 7800, 'canyon', [[0, 690, 110], [600, 660, 170], [1600, 600, 150], [2500, 700, 160], [3400, 620, 140], [4300, 540, 170], [5200, 660, 150], [6200, 720, 170], [7100, 660, 180], [7799, 680, 150]], { sub: 'Something huge is behind you. SWIM!' });
  S.cp(120); S.pad(P.TURBO, 330, 672).pad(P.TURBO, 4000, 560); D.chase = { x0: A(700), x1: A(7500) };
  S.pillar(1500, 0, 0.45, 26, 'rock').pillar(2000, 0.52, 1, 26, 'rock').slab(2700, 0.5, 200, 24, 'rock').pillar(3150, 0, 0.42, 26, 'rock').pillar(3600, 0.56, 1, 26, 'rock').slab(4500, 0.42, 220, 24, 'rock', 12).pillar(5000, 0.55, 1, 26, 'rock').pillar(5500, 0, 0.4, 26, 'rock').slab(6100, 0.5, 220, 26, 'rock', -10).pillar(6700, 0.56, 1, 26, 'rock');
  for (let q = 900; q < 7200; q += 560) S.ring(q, 0.5 + noise(q / 500, 21) * 0.25); for (let q = 1100; q < 7300; q += 620) S.coins(q, 0.5 + noise(q / 500, 25) * 0.3, 10, 24, 14);
  S.pod(1200, 0.5, P.SHIELD).pod(2350, 0.4, P.TURBO).pod(3400, 0.5, P.ORCA).pod(4700, 0.7, P.SHIELD).pod(5800, 0.4, P.TURBO).pod(6500, 0.35, P.CAR); S.e('MINE', [1800, 0.3], [2450, 0.7], [3400, 0.3], [4250, 0.8], [5250, 0.4], [6350, 0.75]).e('PIRA', [2200, 0.3], [3900, 0.4], [5700, 0.7]).e('PUFF', [2900, 0.75], [4850, 0.3], [6900, 0.4]);
  S.dress(['rock', 'rock', 'bone', 'skull', 'grass', 'fan'], ['rock', 'rock', 'grass'], 48).prop('whalemouth', 7700, { y: S.fl(7700), b: true });

  // 8 ------------------------------------------------ Belly of the Whale: out through the blowhole
  S.zone('Belly of the Whale', 5400, 'whale', [[0, 690, 130], [500, 720, 170], [1400, 740, 190], [2300, 720, 160], [3000, 760, 200], [4000, 720, 180], [4800, 700, 150], [5050, 700, 170], [5399, 700, 170]], { rough: 0.6, sub: 'You got swallowed! Find the blowhole' });
  S.cp(200); for (let q = Math.ceil(A(5136) / STEP); q < A(5400) / STEP; q++) D.ceil[q] = NOROOF; S.cap(A(5304), SEA + 34, A(5310), S.fl(5310) + 60, 40, 'flesh'); // the only way out is up
  for (const q of [1000, 1900, 2700, 3700]) S.add('acid', { x: A(q), w: 300, y: S.fl(q + 150) - 30 }); S.slab(1150, 0.55, 160, 20, 'flesh').slab(2050, 0.5, 170, 20, 'flesh').slab(2850, 0.55, 150, 20, 'flesh').slab(3850, 0.5, 170, 20, 'flesh').pillar(1600, 0, 0.36, 22, 'flesh').pillar(3300, 0.6, 1, 22, 'flesh').pillar(4400, 0, 0.4, 22, 'flesh');
  S.stream(300, 900, 0.25, 0.75, 2).stream(4500, 5050, 0.2, 0.8, 2.2); S.add('cannons', { x: A(5200), y: S.fl(5200) - 40, vx: 3.2, vy: -15, r: 46 });
  S.pod(450, 0.4, P.FROST).pod(1500, 0.6, P.SHIELD).pod(2450, 0.4, P.TORP, P.STORM).pod(3500, 0.35, P.ORCA).pod(4300, 0.65, P.HEART).pod(4800, 0.4, P.STORM);
  S.e('PIRA', [800, 0.4], [1300, 0.3], [2200, 0.3], [3000, 0.35], [3600, 0.55], [4600, 0.5]).e('JELLY', [1050, 0.3], [1800, 0.6], [2600, 0.7], [3400, 0.3], [4150, 0.7]).e('PUFF', [1450, 0.35], [2400, 0.65], [3750, 0.3]).e('EEL', [1150, 0.68], [2850, 0.68]).crab(600, 1650, 2450, 3450, 4250, 4700);
  S.coins(550, 0.5, 9, 22, 12).loop(1700, 0.4, 38).coins(2150, 0.32, 9, 22, 8).coins(3050, 0.6, 9, 22, 14).loop(4100, 0.3, 36).crown(3300, 0.12); for (let i = 0; i < 12; i++) D.coins.push([A(5200), S.fl(5200) - 110 - i * 34]);
  S.dress(['polyp', 'polyp', 'bone', 'barrel', 'crate', 'glowshroom'], ['polyp', 'uvula', 'polyp'], 46); for (let q = 260; q < 5000; q += 330) S.prop('rib', q, { y: S.fl(q), h: S.fl(q) - S.ce(q), n: q });

  // 9 ------------------------------------------------ Thunder Strait: fly over a wild sea
  S.zone('Thunder Strait', 10400, 'storm', [[0, 470, 260], [900, 440, 230], [2600, 460, 260], [4200, 430, 220], [6000, 470, 270], [7800, 440, 230], [9300, 460, 210], [9800, 480, 190], [10100, 520, 150], [10399, 540, 100]], { rough: 0.8, amp: 15, open: [0, 9720], sub: 'Fly high, dive hard' });
  S.cp(240, -0.05); S.pad(P.FLY, 480).pad(P.FLY, 3500).pad(P.SKI, 5600).pad(P.FLY, 7600); for (let q = 900; q < 9300; q += 540) S.ring(q, -0.32 + noise(q / 420, 31) * 0.24, noise(q / 420, 33) * 0.4); for (let q = 700; q < 9300; q += 760) S.arc(q, 60 + noise(q / 300, 35) * 40, 12, 27);
  for (const q of [1700, 3100, 4700, 6400, 8300]) S.add('spouts', { x: A(q), w: 70, sway: 130, period: 420, ph: q / 777 }); for (let i = 0; i < 16; i++) S.add('bolts', { x: A(1200 + i * 520), period: 330, ph: (i * 0.37) % 1 }); for (const q of [6100, 6900, 9000]) { S.add('ramps', { x: A(q), w: 90, h: 62 }); }
  S.pod(1300, -0.3, P.STORM).pod(2300, -0.2, P.SHIELD).pod(3300, 0.2, P.TORP).pod(4300, -0.35, P.TORP, P.STORM).pod(5200, -0.12, P.FROST).pod(6600, -0.4, P.SHIELD).pod(7300, -0.12, P.HEART).pod(8600, -0.3, P.FLY).pod(9500, 0.3, P.TURBO);
  S.e('SWORD', [1000, 0.2], [2000, 0.2], [2900, 0.2], [3900, 0.2], [4500, 0.2], [5900, 0.2], [6800, 0.2], [7900, 0.2], [8800, 0.2]).e('DRONE', [1500, -0.35], [2100, -0.5], [2700, -0.3], [3700, -0.45], [4100, -0.3], [5000, -0.5], [5400, -0.3], [6500, -0.35], [7100, -0.5], [8000, -0.35], [8500, -0.5], [9100, -0.3]).e('SHARK', [1900, 0.4], [3500, 0.4], [5100, 0.4], [6700, 0.4], [8200, 0.4]).e('MINE', [2400, 0.02], [4000, 0.02], [5700, 0.02], [7200, 0.02], [8700, 0.02]).e('JELLY', [2600, 0.5], [4600, 0.6], [6300, 0.5], [7700, 0.6]);
  S.crown(4900, 0.95).coins(4700, 0.7, 12, 24, 14); S.dress(['rock', 'grass', 'anchor', 'crate', 'fan', 'stag'], [], 52);

  // 10 ----------------------------------------------- Frozen Deep: icicles and 3 pearls
  S.zone('Frozen Deep', 6800, 'ice', [[0, 560, 100], [600, 600, 170], [1500, 560, 210], [2300, 660, 150], [3100, 580, 230], [4100, 640, 170], [4900, 560, 210], [5800, 640, 170], [6400, 680, 100], [6799, 690, 78]], { sub: 'Mind the icicles. 3 more pearls' });
  S.cp(140); S.slab(1000, 0.5, 240, 24, 'ice', 12).slab(1700, 0.66, 260, 24, 'ice').slab(2700, 0.42, 220, 24, 'ice', -12).slab(3300, 0.6, 300, 26, 'ice', 8).slab(3700, 0.28, 200, 22, 'ice').slab(4700, 0.52, 260, 26, 'ice', -10).slab(5300, 0.7, 240, 24, 'ice').pillar(2050, 0, 0.45, 26, 'ice').pillar(4350, 0.55, 1, 26, 'ice').pillar(5650, 0, 0.38, 26, 'ice');
  for (let q = 700; q < 6200; q += 190) if (Math.abs(q % 1000 - 500) > 90) S.add('drops', { x: A(q), y: S.ce(q) - 4, y1: S.fl(q), period: 260, ph: ((q * 7) % 260) / 260 });
  S.pearl(1720, 0.95, 2).pearl(3700, 0.06, 2).pearl(5330, 0.95, 2).gate(6650, 3);
  S.pod(420, 0.5, P.FROST).pod(1300, 0.35, P.SHIELD).pod(2400, 0.6, P.TORP).pod(3100, 0.3, P.TURBO).pod(3900, 0.6, P.ORCA).pod(4900, 0.3, P.STORM, P.TORP).pod(5900, 0.5, P.HEART);
  S.e('PUFF', [900, 0.75], [1900, 0.4], [2900, 0.7], [3600, 0.5], [4500, 0.35], [5500, 0.4]).e('SHARK', [1500, 0.4], [3200, 0.35], [5000, 0.7]).e('JELLY', [1200, 0.65], [2300, 0.35], [2600, 0.7], [4100, 0.4], [4950, 0.5], [6100, 0.5]).e('DRONE', [2000, 0.7], [4000, 0.75], [5700, 0.6]).e('CLAM', [2500, 1], [4600, 1]).e('PIRA', [1650, 0.4], [3450, 0.8], [5200, 0.4]).crab(1100, 2150, 3000, 4200, 5900);
  S.coins(600, 0.35, 10, 22, 12).loop(1450, 0.65, 40).coins(2500, 0.25, 9, 22, 8).coins(3150, 0.78, 12, 22, 6).loop(4450, 0.3, 36).coins(5100, 0.4, 10, 22, 12); S.dress(['icebush', 'icebush', 'crystal', 'iceshard', 'iceshard', 'rock'], ['icicle', 'icicle', 'iceshard'], 32).prop('penguin', 1180, { b: false }).prop('penguin', 3040, { b: false, f: -1 }).prop('penguin', 5000, { b: false });

  // 11 ----------------------------------------------- Lost City of Gold: beams, statues, 4 pearls
  S.zone('Lost City of Gold', 7800, 'gold', [[0, 700, 95], [500, 660, 180], [1600, 620, 240], [2600, 640, 250], [3500, 660, 200], [4500, 620, 250], [5600, 640, 250], [6700, 660, 200], [7300, 700, 120], [7799, 710, 80]], { rough: 0.3, sub: 'Dodge the beams. 4 pearls this time' });
  S.cp(140); for (const [q, f, w] of [[800, 0.62, 260], [1500, 0.4, 220], [2100, 0.7, 320], [2900, 0.42, 300], [3700, 0.64, 260], [4300, 0.36, 260], [4900, 0.68, 340], [5600, 0.4, 260], [6300, 0.62, 300]]) { const [x, y] = S.at(q, f); S.box(x, y, w, 20, 'marble'); }
  for (const q of [1250, 2550, 3450, 4650, 5350, 6150]) { const [x] = S.at(q, 0); S.box(x, S.fl(q) - 130, 26, 190, 'column'); } for (const q of [1900, 3200, 4100, 5900]) S.box(A(q), S.ce(q) - 60, 26, 170, 'column');
  for (const [q, p] of [[1150, 0], [1750, 0.5], [2450, 0.25], [3080, 0.6], [3950, 0.1], [4560, 0.7], [5200, 0.4], [6050, 0.15], [6600, 0.6]]) S.add('beams', { x: A(q), y0: S.ce(q), y1: S.fl(q), period: 230, ph: p });
  S.pearl(960, 0.94, 3).pearl(3000, 0.12, 3).pearl(5040, 0.95, 3).pearl(5720, 0.1, 3).gate(7650, 4);
  S.pod(400, 0.5, P.STORM).pod(1350, 0.2, P.SHIELD).pod(2250, 0.55, P.TORP).pod(2750, 0.7, P.CAR).pod(3600, 0.35, P.FROST, P.STORM).pod(4450, 0.7, P.ORCA).pod(5450, 0.25, P.SHIELD).pod(6200, 0.35, P.TORP).pod(6900, 0.5, P.HEART);
  S.e('CLAM', [1000, 0.58], [2200, 0.655], [3820, 0.59], [5000, 0.635], [6400, 0.57]).e('SHARK', [1400, 0.7], [2700, 0.25], [4200, 0.7], [5500, 0.7], [6500, 0.3]).e('ANGLER', [2000, 0.3], [3350, 0.75], [4700, 0.3], [6800, 0.6]).e('DRONE', [900, 0.3], [1800, 0.65], [2900, 0.7], [4000, 0.3], [5300, 0.5], [6100, 0.75]).e('PIRA', [1650, 0.2], [3100, 0.65], [4900, 0.4], [6000, 0.25]).e('JELLY', [1150, 0.75], [2500, 0.4], [3700, 0.3], [5800, 0.7]).crab(1600, 2400, 3300, 4550, 5800, 6600);
  S.coins(560, 0.35, 12, 24, 10).coins(820, 0.54, 9, 26).coins(2120, 0.62, 11, 27).coins(2920, 0.34, 10, 27).loop(3550, 0.7, 40).coins(4920, 0.6, 11, 27).coins(6320, 0.54, 10, 27).loop(6900, 0.25, 36); S.dress(['urn', 'goldpile', 'brokencol', 'brokencol', 'statue', 'grass', 'anem', 'goldpile'], ['grass', 'rock', 'grass'], 62);

  // 12 ----------------------------------------------- The Kraken's Throne, then the party
  S.zone('The Kraken\'s Throne', 4000, 'throne', [[0, 710, 95], [350, 660, 190], [700, 640, 240], [1700, 640, 240], [1950, 660, 180], [2150, 700, 100], [2400, 640, 110], [2700, 470, 230], [3100, 330, 130], [3400, 300, 90], [3999, 290, 80]], { rough: 0.5, open: [2650, 4000], sub: 'It has been waiting' });
  S.cp(130); S.pod(260, 0.35, P.SHIELD).pod(260, 0.68, P.TORP).pod(620, 0.12, P.STORM).pod(1100, 0.1, P.HEART).pod(1100, 0.55, P.ORCA).pod(1560, 0.12, P.TORP); D.boss = { x: A(1160), y: S.fl(1160), x0: A(420), x1: A(1960), top: S.ce(1160) }; S.box(A(2130), S.ce(2130) - 60, 30, S.fl(2130) - S.ce(2130) + 120, 'bossgate', { gate: 99 });
  S.dress(['bone', 'skull', 'rock', 'glowshroom', 'crystal', 'glowgrass'], ['crystal', 'rock', 'glowvine'], 44, [[2700, 4000]]).coins(2300, 0.5, 16, 24, 20); for (let i = 0; i < 9; i++) S.arc(2800 + i * 60, 50 + (i % 3) * 26, 5, 20); S;
  D.goal = { x: A(3450), y: SEA };

  D.w = Math.ceil(S.x / 16); D.W = S.x; D.path.push([D.goal.x + 60, SEA + 30]); D.coins = D.coins.map(([x, y]) => [Math.round(x), Math.round(y)]); return index(D);
}
// Buckets so each phone only looks at what is nearby
function index(D) {
  const n = Math.ceil(D.W / BUCKET) + 2, mk = () => Array.from({ length: n }, () => []), put = (B, i, a, b) => { for (let k = Math.max(0, Math.floor(a / BUCKET)); k <= Math.min(n - 1, Math.floor(b / BUCKET)); k++) B[k].push(i); };
  D.bs = mk(); D.solids.forEach((s, i) => (s.t ? put(D.bs, i, s.x - 24, s.x + s.w + 24) : put(D.bs, i, Math.min(s.x0, s.x1) - s.r - 24, Math.max(s.x0, s.x1) + s.r + 24)));
  D.bc = mk(); D.coins.forEach(([x], i) => put(D.bc, i, x, x)); D.bd = mk(); D.deco.sort((a, b) => a.x - b.x); D.deco.forEach((o, i) => { const w = o.k === 'wreck' ? o.len : o.big ? 160 : 0; put(D.bd, i, o.x - w, o.x + w); });
  // Take out coins and pods that ended up inside rock
  const S = new SeaLevel(D); D.coins = D.coins.map(([x, y]) => (S.blocked(x, y, 7) ? [x, -999] : [x, y])); for (const p of [...D.pods, ...D.rings]) for (let i = 0; i < 24 && S.blocked(p.x, p.y, 15); i++) p.y += p.y > S.midAt(p.x) ? -9 : 9; return D;
}

// ---------------------------------------------------------------- the sea as the players feel it
export class SeaLevel {
  constructor(def) { this.def = def; this.w = def.w; this.pxw = def.W; this.open = new Set(); this.coins = new Uint8Array(def.coins.length); this.pearls = new Uint8Array(def.pearls.length); this.pods = def.pods.map(() => 0); this.dirty = new Set(); }
  get() { return 0; } set() {} // tile questions from shared code: nothing here is made of tiles
  zoneAt(x) { const Z = this.def.zones; let a = 0, b = Z.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (Z[m].x0 <= x) a = m; else b = m - 1; } return Z[a]; }
  line(l, x) { const i = Math.max(0, Math.min(l.length - 2, Math.floor(x / STEP))), f = Math.max(0, Math.min(1, x / STEP - i)); return l[i] + (l[i + 1] - l[i]) * f; }
  floorAt(x) { return this.line(this.def.floor, x); }
  ceilAt(x) { const l = this.def.ceil, i = Math.max(0, Math.min(l.length - 2, Math.floor(x / STEP))); if (l[i] < 0 || l[i + 1] < 0) return NOROOF; return this.line(l, x); }
  midAt(x) { const c = this.ceilAt(x); return ((c < 0 ? SEA : c) + this.floorAt(x)) / 2; }
  sky(x) { return this.ceilAt(x) < 0; }
  // Wave height: calm in the bay, wild in the strait, nothing moves under a roof
  amp(x) { const Z = this.def.zones, z = this.zoneAt(x), k = Math.min(1, (x - z.x0) / 500), p = Z[z.i - 1]; return p ? p.amp + (z.amp - p.amp) * k : z.amp; }
  surf(x, t) { const a = this.amp(x); return SEA + Math.sin(x / 61 + t / 26) * a * 0.62 + Math.sin(x / 27 - t / 19) * a * 0.26 + Math.sin(x / 140 + t / 47) * a * 0.5; }
  wet(x, y, t) { return !this.sky(x) || y > this.surf(x, t); }
  near(x) { return this.def.bs[Math.max(0, Math.min(this.def.bs.length - 1, Math.floor(x / BUCKET)))]; }
  live(s) { return s.gate === undefined || !this.open.has(s.gate); }
  // Push a ball out of the rock. Returns the direction of the last push, or null.
  push(o, r) {
    let hit = null; const D = this.def, out = (nx, ny, d) => { o.x += nx * d; o.y += ny * d; hit = [nx, ny]; };
    for (let pass = 0; pass < 2; pass++) {
      for (const i of this.near(o.x)) { const s = D.solids[i]; if (!this.live(s)) continue;
        if (s.t) { const cx = Math.max(s.x, Math.min(o.x, s.x + s.w)), cy = Math.max(s.y, Math.min(o.y, s.y + s.h)), dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy); if (d >= r) continue; if (d > 0.001) out(dx / d, dy / d, r - d); else { const l = o.x - s.x, q = s.x + s.w - o.x, u = o.y - s.y, b = s.y + s.h - o.y, m = Math.min(l, q, u, b); if (m === l) out(-1, 0, l + r); else if (m === q) out(1, 0, q + r); else if (m === u) out(0, -1, u + r); else out(0, 1, b + r); } }
        else { const vx = s.x1 - s.x0, vy = s.y1 - s.y0, k = Math.max(0, Math.min(1, ((o.x - s.x0) * vx + (o.y - s.y0) * vy) / (vx * vx + vy * vy || 1))), dx = o.x - s.x0 - vx * k, dy = o.y - s.y0 - vy * k, d = Math.hypot(dx, dy) || 0.001; if (d < r + s.r) out(dx / d, dy / d, r + s.r - d); } }
      hit = this.rock(o, r, D.floor, 1) || hit; hit = this.rock(o, r, D.ceil, -1) || hit;
    }
    return hit;
  }
  // The floor (dir 1: rock below the line) or roof (dir -1: rock above it)
  rock(o, r, l, dir) {
    const i0 = Math.max(0, Math.floor((o.x - r - STEP) / STEP)), i1 = Math.min(l.length - 2, Math.floor((o.x + r + STEP) / STEP)); let bd = 1e9, bx = 0, by = 0, sx = 0, sy = 0;
    for (let i = i0; i <= i1; i++) { const x0 = i * STEP, y0 = l[i], vx = STEP, vy = l[i + 1] - y0; const k = Math.max(0, Math.min(1, ((o.x - x0) * vx + (o.y - y0) * vy) / (vx * vx + vy * vy))), px = x0 + vx * k, py = y0 + vy * k, d = Math.hypot(o.x - px, o.y - py); if (d < bd) { bd = d; bx = px; by = py; sx = vx; sy = vy; } }
    const i = Math.max(0, Math.min(l.length - 2, Math.floor(o.x / STEP))), f = Math.max(0, Math.min(1, o.x / STEP - i)), y = l[i] + (l[i + 1] - l[i]) * f, inside = (o.y - y) * dir > 0; if (!inside && bd >= r) return null;
    let nx, ny; if (bd > 0.01) { nx = (o.x - bx) / bd; ny = (o.y - by) / bd; if (inside) { nx = -nx; ny = -ny; } } else { const n = Math.hypot(sx, sy) || 1; nx = (sy / n) * dir; ny = (-sx / n) * dir; } const d = inside ? r + bd : r - bd; o.x += nx * d; o.y += ny * d; return [nx, ny];
  }
  blocked(x, y, r) { const o = { x, y }; return !!this.push(o, r); }
}

// ---------------------------------------------------------------- hazards that depend only on the clock, so every phone agrees
const cyc = (o, t) => (((t / o.period + o.ph) % 1) + 1) % 1;
export const ventState = (v, t) => { const p = cyc(v, t); return p < 0.5 ? 0 : p < 0.62 ? 0.12 : p < 0.94 ? Math.min(1, (p - 0.62) / 0.05) : (1 - p) / 0.06; };
export const beamState = (b, t) => { const p = cyc(b, t); return p < 0.5 ? 'off' : p < 0.66 ? 'warn' : 'on'; };
export const dropState = (d, t) => { const p = cyc(d, t); if (p < 0.42) return { y: d.y, shake: 0, on: p > 0.12 }; if (p < 0.55) return { y: d.y, shake: 1, on: true }; const f = (p - 0.55) * d.period, y = d.y + 0.11 * f * f; return { y, shake: 0, on: y < d.y1 - 10, fall: true }; };
export const spoutX = (s, t) => s.x + Math.sin((t / s.period + s.ph) * 6.283) * s.sway;
export const boltState = (b, t) => { const p = cyc(b, t), n = Math.floor(t / b.period + b.ph), x = b.x + (h1(n, 77 + Math.round(b.x)) - 0.5) * 300; return { x, on: p > 0.94, warn: p > 0.72 && p <= 0.94 }; };
// The riptide that keeps an elimination match moving
export const tideX = (t) => -700 + Math.max(0, t - 900) * (1.7 + Math.min(1.1, t / 36000));

let made = null;
export const seaDef = () => (made ||= build());
