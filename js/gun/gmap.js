// The Docks: one list of pieces. The same list gives the walls everybody bumps into and the picture everybody sees
// (tools/gunmap builds the picture and its light from it). Metres; x east, y up, z south; the sea and the ship are north.
export const CONT = [6.06, 2.6, 2.44], F2 = 3.4, ROOF = 6.8, DECK = 3.4, LOW = -3, CRANE = 7.65;

// What every map is made with
export function kit() {
  const boxes = [], ramps = [], conts = [], props = [], T = 0.3;
  const box = (x0, y0, z0, x1, y1, z1, m, o) => { boxes.push({ a: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], b: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)], m, ...o }); };
  // A floor with rectangular holes in it
  const slab = (x0, z0, x1, z1, y0, y1, m, holes = [], o) => {
    const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h[0], h[2]])])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b); // strips between the hole edges, joined where they can be
    for (let i = 0; i + 1 < xs.length; i++) { const l = xs[i], r = xs[i + 1], hs = holes.filter((h) => h[0] < r - 1e-6 && h[2] > l + 1e-6).sort((a, b) => a[1] - b[1]); let z = z0; for (const h of hs) { if (h[1] > z) box(l, y0, z, r, y1, h[1], m, o); z = Math.max(z, h[3]); } if (z < z1) box(l, y0, z, r, y1, z1, m, o); }
  };
  // A wall along x (z fixed) or along z (x fixed) with doors and windows: [from, to, bottom, top]
  const wall = (ax, at, s, e, y0, y1, m, holes = [], th = T, o) => {
    const put = (a, b, lo, hi) => { if (b - a > 1e-4 && hi - lo > 1e-4) { if (ax === 'x') box(a, lo, at - th / 2, b, hi, at + th / 2, m, o); else box(at - th / 2, lo, a, at + th / 2, hi, b, m, o); } };
    let p = s; for (const [a, b, lo, hi, f] of [...holes].sort((q, w) => q[0] - w[0])) { put(p, a, y0, y1); put(a, b, y0, lo); put(a, b, hi, y1); if (f !== 0) props.push({ k: 'frame', ax, at, s: a, e: b, y0: lo, y1: hi, th, door: lo <= y0 + 0.01 }); p = b; } put(p, e, y0, y1);
  };
  // Stairs or a gangway: from (x0,z0) low end to the high end along one axis, w wide
  const ramp = (ax, from, to, c0, c1, ya, yb, m, k = 'steps') => ramps.push({ ax, from, to, c0, c1, ya, yb, m, k });
  const rail = (ax, at, s, e, y, h = 1.05) => { const o = { k: 'rail', ax }; if (ax === 'x') box(s, y, at - 0.03, e, y + h, at + 0.03, 'rail', o); else box(at - 0.03, y, s, at + 0.03, y + h, e, 'rail', o); };
  const slope = (ax, at, s, e, ya, yb) => props.push({ k: 'srail', ax, at, s, e, ya, yb }); // handrail along stairs, solid too (see below)
  const cont = (x, z, l, c, o = {}) => conts.push({ x, z, y: l * CONT[1], c, yaw: 0, ...o });
  const prop = (k, x, z, o = {}) => props.push({ k, x, z, y: 0, yaw: 0, ...o });
  return { boxes, ramps, conts, props, box, slab, wall, ramp, rail, slope, cont, prop };
}
export function pieces() {
  const { boxes, ramps, conts, props, box, slab, wall, ramp, rail, slope, cont, prop } = kit();

  // ---- ground, with the three ways down to the tunnel
  const W = [-24.5, -1.1, -18.3, 1.1], E = [17.5, -1.1, 23.7, 1.1], H = [-0.5, 2.1, 5.7, 3.7];
  slab(-28, -20, 28, 19, -0.4, 0, 'asph', [W, E, H, [-8, -8.5, 8, 8.5], [-27, -7, -16, 12]]); slab(-8, -8.5, 8, 8.5, -0.4, 0, 'floor', [H]); slab(-27, -7, -16, 12, -0.4, 0, 'tile', [W]);
  box(-28, -6, -20.6, 28, 0.12, -20, 'conc'); // edge of the quay

  // ---- the tunnel
  box(-24.8, LOW - 0.4, -1.6, 24, LOW, 1.6, 'wet'); box(-1.9, LOW - 0.4, 1.6, -0.5, LOW, 4, 'wet'); box(-0.5, LOW - 0.4, 2.1, 5.9, LOW - 0.01, 3.9, 'wet');
  wall('x', -1.45, -24.8, 24, LOW, -0.4, 'cwall'); box(-24.8, -0.4, -1.6, -18.3, 0, -1.1, 'cwall'); wall('x', 1.45, -24.8, -1.9, LOW, -0.4, 'cwall'); wall('x', 1.45, -0.5, 24, LOW, -0.4, 'cwall'); box(-1.9, -0.75, 1.3, -0.5, -0.4, 1.6, 'cwall');
  wall('z', -2.05, 1.6, 4, LOW, -0.4, 'cwall'); wall('x', 3.85, -2.2, 5.9, LOW, -0.4, 'cwall'); box(-0.5, LOW, 1.6, 5.9, -0.4, 2.1, 'cwall'); wall('z', 5.85, 2.1, 3.7, LOW, -0.4, 'cwall', [], 0.3); wall('z', -24.65, -1.3, 1.3, LOW, -0.4, 'cwall'); wall('z', 23.85, -1.3, 1.3, LOW, -0.4, 'cwall');
  ramp('x', -18.3, -24.5, -1.3, 1.3, LOW, 0, 'conc'); ramp('x', 17.5, 23.7, -1.3, 1.3, LOW, 0, 'conc'); ramp('x', -0.5, 5.7, 2.1, 3.7, LOW, 0, 'conc');
  box(-12.2, LOW, -1.3, -11.8, -0.4, 0.05, 'cwall'); box(-8.2, LOW, -0.05, -7.8, -0.4, 1.3, 'cwall'); box(8.0, LOW, -1.3, 8.4, -0.4, 0.05, 'cwall'); box(12.2, LOW, -0.05, 12.6, -0.4, 1.3, 'cwall');
  for (const x of [-15, -10, -4, 3, 10, 15]) props.push({ k: 'lamp', x, y: -0.42, z: 0, c: x === -4 ? 'red' : 'amber' }); props.push({ k: 'pipes', x0: -18.3, x1: 17.5, z: -1.22, y: -0.75 });
  for (const [x0, z0, x1, z1] of [W, E]) { rail('x', z0 - 0.05, x0, x1, 0); rail('x', z1 + 0.05, x0, x1, 0); } rail('z', -18.25, -1.1, 1.1, 0); rail('z', 17.45, -1.1, 1.1, 0); rail('x', H[1] - 0.05, H[0], H[2], 0); rail('x', H[3] + 0.05, H[0], H[2], 0); rail('z', H[0] - 0.05, H[1], H[3], 0);

  // ---- warehouse
  const wh = (ax, at, s, e, lowHoles, highHoles) => { wall(ax, at, s, e, 0, 1.3, 'conc', lowHoles.map(([a, b, lo, hi]) => [a, b, lo, Math.min(1.3, hi), 0]).filter((h) => h[2] < 1.3), 0.34); wall(ax, at, s, e, 1.3, 7.4, 'corr', [...lowHoles.map(([a, b, lo, hi]) => [a, b, Math.max(1.3, lo), hi]), ...highHoles], 0.2); };
  wh('z', -8, -8.5, 8.5, [[-1.8, 2.2, 0, 3.2]], [[-5.6, -4, 3.4, 5.7], [4.6, 7.2, 4.3, 5.7]]); wh('z', 8, -8.5, 8.5, [[-4.6, -0.8, 0, 3.2]], [[-8.1, -6.9, 3.4, 5.7], [2, 5.6, 4.2, 5.8]]);
  wh('x', -8.5, -8, 8, [[-5.4, -3.8, 0, 2.4]], [[-1, 2.4, 4.4, 5.8], [4.4, 7, 4.4, 5.8]]); wh('x', 8.5, -8, 8, [[5.2, 6.8, 0, 2.4]], [[-6.6, -3.4, 4.4, 5.8], [1.2, 4.4, 4.4, 5.8]]);
  slab(-8, -8.5, -2.5, 8.5, F2 - 0.18, F2, 'grate'); slab(-2.5, -8.5, 8, -6.6, F2 - 0.18, F2, 'grate'); ramp('x', 4.2, -2.5, 7.0, 8.33, 0, F2, 'grate', 'metal'); slope('x', 6.97, 4.2, -2.5, 0, F2);
  rail('z', -2.53, -6.6, 6.95, F2); rail('x', -6.57, -2.5, 7.83, F2);
  for (const [x, z] of [[-2.6, -6.4], [-2.6, 0], [-2.6, 6.6], [2.8, -6.7]]) box(x - 0.11, 0, z - 0.11, x + 0.11, F2 - 0.18, z + 0.11, 'metal'); for (const [x, z] of [[2.8, -0.4], [2.8, 6.2]]) box(x - 0.13, 0, z - 0.13, x + 0.13, 7.2, z + 0.13, 'metal');
  slab(-8.3, -8.8, 8.3, 8.8, 7.4, 7.55, 'corr', [[-6, -3.6, -1.4, 1.2], [0.6, -5.2, 5.4, -1.6], [1.6, 2.2, 6.4, 5.4]]); props.push({ k: 'truss', x0: -8, x1: 8, z0: -8.5, z1: 8.5, y: 6.9 });

  // ---- office
  const ox0 = -27, ox1 = -16, oz0 = -7, oz1 = 12, S2 = [-26.75, 3.8, -25.3, 9.4];
  wall('z', ox1, oz0, oz1, 0, F2, 'plaster', [[-3.8, -2.2, 0, 2.3], [2.9, 4.9, 1.0, 2.4], [5.6, 6.9, 1.0, 2.4], [9.2, 10.6, 0, 2.3]]); wall('z', ox1, oz0, oz1, F2, ROOF, 'plaster', [[-5.6, -4, F2, 5.7], [-2.6, 0.6, 4.3, 5.8], [2.4, 5.4, 4.3, 5.8], [7.4, 10.4, 4.3, 5.8]]);
  wall('x', oz0, ox0, ox1, 0, F2, 'plaster', [[-22.8, -21.2, 0, 2.3]]); wall('x', oz0, ox0, ox1, F2, ROOF, 'plaster', [[-25, -22.4, 4.3, 5.8], [-20.4, -17.8, 4.3, 5.8]]); wall('x', oz1, ox0, ox1, 0, F2, 'plaster', [[-20.6, -19.2, 0, 2.3]]); wall('x', oz1, ox0, ox1, F2, ROOF, 'plaster', [[-23.5, -22.2, F2, 5.7], [-20.2, -17.6, 4.3, 5.8]]); wall('z', ox0, oz0, oz1, -0.4, ROOF, 'plaster');
  slab(ox0, oz0, ox1, oz1, F2 - 0.25, F2, 'tile', [S2]); slab(ox0 - 0.15, oz0 - 0.15, ox1 + 0.15, oz1 + 0.15, ROOF - 0.25, ROOF, 'roof'); ramp('z', 3.2, 9.4, -26.8, -25.3, 0, F2, 'conc'); rail('z', -25.27, 3.8, 9.4, F2); rail('x', 3.77, -26.8, -25.3, F2);
  wall('x', 2.5, -25.2, ox1, 0, F2 - 0.25, 'plaster', [[-19.2, -17.7, 0, 2.3]], 0.2); wall('z', -21.4, 2.6, 8.2, 0, F2 - 0.25, 'plaster', [[5.4, 6.9, 0, 2.3]], 0.2); wall('x', 8.2, -25.2, -19.4, 0, F2 - 0.25, 'plaster', [[-24.4, -23, 0, 2.3]], 0.2);
  wall('x', 1.5, ox0, -19.5, F2, ROOF - 0.25, 'plaster', [[-24.2, -22.8, F2, 5.7]], 0.2); wall('z', -21.6, 1.6, 7, F2, ROOF - 0.25, 'plaster', [[3.4, 5, F2, 5.7]], 0.2);
  for (const [ax, at, s, e] of [['z', ox0, oz0, oz1], ['z', ox1, oz0, oz1], ['x', oz0, ox0, ox1], ['x', oz1, ox0, -17]]) wall(ax, at, s - 0.15, e + 0.15, ROOF, ROOF + 0.95, 'plaster', [], 0.26);
  prop('ac', -23.5, -3.4, { y: ROOF }); prop('ac', -20.2, 6.5, { y: ROOF, yaw: Math.PI / 2 }); box(-25.8, ROOF, 1.2, -22.6, ROOF + 2.1, 3.8, 'plaster'); prop('dish', -18.2, -5, { y: ROOF });
  // stairs up the outside to the roof
  ramp('x', -16, -22.2, 12.3, 13.5, 0, F2, 'grate', 'metal'); slab(-23.5, 12.15, -22.2, 14.9, F2 - 0.12, F2, 'grate'); ramp('x', -22.2, -17, 13.65, 14.9, F2, ROOF, 'grate', 'metal'); slab(-17, 12.15, -15.7, 14.9, ROOF - 0.12, ROOF, 'grate');
  rail('z', -23.47, 12.15, 14.9, F2); rail('x', 14.87, -23.5, -22.2, F2); slope('x', 14.87, -22.2, -17, F2, ROOF); rail('x', 14.87, -17, -15.7, ROOF); rail('z', -15.73, 12.15, 14.9, ROOF); slope('x', 13.55, -16, -22.2, 0, F2); for (const [x, z] of [[-23.4, 14.8], [-15.8, 14.8]]) box(x - 0.07, 0, z - 0.07, x + 0.07, x < -20 ? F2 : ROOF, z + 0.07, 'metal');

  // ---- bridges between the buildings, second floor
  slab(-16, -5.6, -8, -4, F2 - 0.15, F2, 'grate'); rail('x', -5.57, -15.85, -8.1, F2); rail('x', -4.03, -15.85, -8.1, F2); ramp('x', 11.52, 8, -8.1, -6.9, 2.6, F2, 'grate', 'plank');

  // ---- crane over the quay
  for (const x of [-13.1, -4.2]) for (const z of [-18.8, -13.2]) box(x - 0.35, 0, z - 0.35, x + 0.35, CRANE - 0.2, z + 0.35, 'crane'); slab(-13.4, -14.2, -2.6, -12.2, CRANE - 0.2, CRANE, 'grate'); rail('x', -14.17, -13.4, -4, CRANE); rail('x', -12.23, -13.4, -2.6, CRANE); rail('z', -13.37, -14.2, -12.2, CRANE); box(-13.2, CRANE, -14.1, -11.4, CRANE + 1.15, -13.6, 'metal');
  props.push({ k: 'crane', x0: -13.1, x1: -4.2, z0: -18.8, z1: -13.2, y: CRANE });
  const c1 = 2.55, c2 = 5.1; ramp('x', 3.2, -2.6, -14.2, -13.05, 0, c1, 'grate', 'metal'); slab(-3.9, -14.2, -2.6, -11.75, c1 - 0.12, c1, 'grate'); ramp('x', -2.6, 3.2, -12.9, -11.75, c1, c2, 'grate', 'metal'); slab(3.2, -14.2, 4.5, -11.75, c2 - 0.12, c2, 'grate'); ramp('x', 3.2, -2.6, -14.2, -13.05, c2, CRANE, 'grate', 'metal');
  rail('z', -3.87, -14.2, -11.75, c1); rail('z', 4.47, -14.2, -11.75, c2); slope('x', -11.78, -2.6, 3.2, c1, c2); slope('x', -14.17, 3.2, -2.6, c2, CRANE); slope('x', -14.17, 3.2, -2.6, 0, c1); slope('x', -12.95, 3.2, -2.6, c2, CRANE); rail('x', -14.17, -3.9, -2.6, c1); rail('x', -11.78, -3.9, -2.6, c1); rail('x', -14.17, 3.2, 4.5, c2); rail('x', -11.78, 3.2, 4.5, c2); rail('x', -14.17, -4, -2.6, CRANE);
  for (const [x, z] of [[4.4, -14.1], [4.4, -11.85], [-3.8, -11.85]]) box(x - 0.08, 0, z - 0.08, x + 0.08, x > 0 ? c2 : CRANE, z + 0.08, 'metal');

  // ---- the ship
  slab(-24, -30, 24, -21.6, DECK - 0.3, DECK, 'deck'); props.push({ k: 'hull', x0: -24, x1: 24, z0: -30, z1: -21.6, y: DECK }); wall('x', -21.66, -24, 24, DECK, DECK + 1.0, 'hull', [[-20.8, -19.2, DECK, DECK + 1, 0], [8.2, 9.8, DECK, DECK + 1, 0]], 0.12); wall('x', -29.94, -24, 24, DECK, DECK + 1.0, 'hull', [], 0.12); wall('z', -23.94, -30, -21.6, DECK, DECK + 1.0, 'hull', [], 0.12);
  ramp('z', -14.6, -21.6, -20.8, -19.2, 0, DECK, 'grate', 'plank'); ramp('z', -14.6, -21.6, 8.2, 9.8, 0, DECK, 'grate', 'plank'); for (const x of [-20.8, -19.2, 8.2, 9.8]) slope('z', x, -14.6, -21.6, 0, DECK);
  box(17.4, DECK, -29.6, 24, DECK + 6, -23, 'white', { tower: 1 }); box(18.6, DECK + 6, -28.6, 23.4, DECK + 8.6, -23.8, 'white', { tower: 2 });
  box(-16, DECK, -28.4, -8.4, DECK + 1.05, -24, 'hatch'); box(-5.4, DECK, -28.4, 2.2, DECK + 1.05, -24, 'hatch'); cont(-12.3, -26.2, 0, 1, { y: DECK + 1.05 }); cont(12.8, -27.6, 0, 3, { y: DECK }); cont(12.8, -27.6, 1, 0, { y: DECK + CONT[1] }); cont(-20.6, -28.4, 0, 2, { y: DECK });
  prop('crate', -6.9, -22.9, { y: DECK, s: 1.1 }); prop('crate', 4.2, -26.8, { y: DECK, s: 1.1, yaw: 0.3 }); prop('crate', 4.1, -28.2, { y: DECK, s: 1.1 }); prop('drums', 6.4, -23.2, { y: DECK }); prop('coil', -18, -23.4, { y: DECK });

  // ---- containers
  const X = 0, Z = Math.PI / 2;
  cont(14.55, -7.5, 0, 0); cont(21.2, -7.5, 0, 1); cont(21.2, -7.5, 1, 4); cont(26.4, -12.6, 0, 2, { yaw: Z }); cont(26.4, -12.6, 1, 2, { yaw: Z }); cont(19.6, -12.4, 0, 3, { open: 3 }); cont(13.2, -13.6, 0, 5, { yaw: Z }); cont(20.2, -17.6, 0, 4); cont(20.2, -17.6, 1, 0); cont(13.4, -18.3, 0, 1, { yaw: 0.06 });
  cont(14.3, 4.3, 0, 2); cont(14.3, 4.3, 1, 5); cont(21.4, 4.5, 0, 0, { open: 3 }); cont(26.5, -2.6, 0, 4, { yaw: Z }); cont(26.5, -2.6, 1, 1, { yaw: Z }); cont(26.5, 5.2, 0, 3, { yaw: Z }); cont(17.4, 9.2, 0, 5); cont(24.0, 11.4, 0, 1); cont(24.0, 11.4, 1, 2, { yaw: 0.04 }); cont(12.5, 13.0, 0, 4, { yaw: Z + 0.1 }); cont(19.4, 15.6, 0, 0, { yaw: 0.16, open: 3 }); cont(25.6, 16.9, 0, 5);
  prop('crate', 20.98, 8.9, { s: 0.95 }); prop('crate', 21.0, 9.85, { s: 0.95 }); prop('crate', 21.0, 9.85, { s: 0.8, y: 0.95, yaw: 0.1 }); prop('crate', 11.0, -5.4, { s: 1.2 }); prop('crate', 12.3, -5.5, { s: 0.95, yaw: 0.2 }); prop('crate', 24.3, -8.4, { s: 1.2, yaw: 0.1 }); prop('drums', 23.4, -14.9); prop('drums', 16.9, -15); prop('pallets', 17.6, 1.9 + 0.6, { h: 0.9 }); prop('barrier', 11, 1.3, { yaw: Z }); prop('barrier', 11, 7.6, { yaw: Z + 0.1 }); prop('drums', 27, 9.3);

  // ---- things in the yard
  prop('truck', -0.6, 14.4, { yaw: 0.05 }); prop('hut', -7.4, 14.6); prop('sand', 6.6, 12.2, { yaw: 0.4 }); prop('sand', -12.2, 15.4, { yaw: -0.5 }); prop('sand', -10.6, -9.8, { yaw: 0 }); prop('barrier', -11.4, 2.4, { yaw: Z }); prop('barrier', -12.2, 6.2, { yaw: Z - 0.15 }); prop('barrier', -13.6, -2.2, { yaw: 0.3 }); prop('car', -12.2, 10.3, { yaw: 0.9 }); prop('car', 8.4, -17.2 + 0.4, { yaw: 1.3, dark: 1 });
  prop('barrier', 2.6, -17.6, {}); prop('barrier', -8.6, -16.4, { yaw: 0.1 }); prop('crate', -16.6, -10.6, { s: 1.2 }); prop('crate', -17.9, -10.5, { s: 1.2, yaw: 0.2 }); prop('crate', -17.2, -10.5, { s: 0.95, y: 1.2, yaw: 0.4 }); prop('drums', -24.6, -9.2); prop('pallets', -25.2, -13.6, { h: 1.1 }); prop('spool', -22.4, -17.6); prop('spool', 6.0, 17.6); prop('pallets', 3.9, 10.2, { h: 0.6 }); prop('drums', -4.2, 10.0); prop('dump', -14, 17.6, {}); prop('dump', 10, 17.4, { yaw: 0.1 }); prop('barrier', 0, -10.1, { yaw: 0 });
  // ---- things in the warehouse and the office
  prop('crate', -5.6, 6.3, { s: 1.25 }); prop('crate', -4.3, 6.4, { s: 1.25, yaw: 0.1 }); prop('crate', -5, 6.35, { s: 1.0, y: 1.25, yaw: 0.3 }); prop('rack', 0.4, -5.2, {}); prop('rack', 5.2, -5.2, {}); prop('forklift', 5.9, 0.4, { yaw: 2.2 }); prop('crate', -6.6, -6.9, { s: 1.2, yaw: 0.05 }); prop('pallets', -5.5, -3.4, { h: 0.95 }); prop('crate', 1.0, 0.2, { s: 1.2, yaw: 0.5 }); prop('drums', 7.1, 5.6); prop('crate', -6.8, 0.6, { s: 1.0, y: F2 }); prop('crate', -4.3, 3.9, { s: 1.0, y: F2, yaw: 0.2 }); prop('drums', -7.1, 7.6, { y: F2 });
  prop('desk', -23.4, 5.3, { yaw: Z }); prop('desk', -18.6, 5.4, { yaw: Z }); prop('shelf', -16.45, 7.9, { yaw: Z }); prop('desk', -22.6, 10.4, {}); prop('sofa', -17.2, 0.6, { yaw: Z }); prop('shelf', -26.5, -5.2, { yaw: Z }); prop('desk', -23.6, -4.6, { yaw: 0.2 });
  for (const [x, z, y] of [[-24.4, -2.6, 0], [-20.6, -2.4, 0.3], [-24.2, 3.9, Z], [-18.4, 3.6, Z], [-18.4, 7.4, Z], [-23.2, 9.6, 0]]) prop('desk', x, z, { y: F2, yaw: y }); prop('shelf', -26.55, -3, { y: F2, yaw: Z }); prop('shelf', -21.9, 6.2, { y: F2, yaw: Z }); prop('sofa', -19, -6.2, { y: F2 });
  // ---- ceiling lights
  for (const [x, y, z, e] of [[-21.5, 3.13, -2.4, 4.5], [-24, 3.13, 5.4, 3.6], [-18.7, 3.13, 5.2, 3.8], [-20.6, 3.13, 10.2, 3.6], [-24, 6.53, -3, 4], [-19, 6.53, -3, 4], [-24.4, 6.53, 4.2, 3.4], [-18.8, 6.53, 4.4, 3.8], [-21.5, 6.53, 9.6, 4], [-5.4, 3.2, -4.6, 3.6], [-5.4, 3.2, 3.8, 3.6], [19.6, 2.46, -12.4, 1.8], [21.4, 2.46, 4.5, 1.8], [19.4, 2.46, 15.6, 1.8]]) props.push({ k: 'lamp', x, y, z, c: 'white', e });
  // ---- the edge of the world
  wall('z', 28.15, -20, 19.3, 0, 5.2, 'cwall'); wall('x', 19.15, -28, 28.3, 0, 5.2, 'cwall'); wall('z', -28.15, -20, 19.3, 0, 5.2, 'cwall'); box(-28, 0, -7, -27.15, 5.2, 12, 'cwall'); wall('x', -20.3, -28, 28, 0.12, 1.1, 'rail2', [[-20.9, -19.1, 0.12, 1.1, 0], [8.1, 9.9, 0.12, 1.1, 0]], 0.08, { k: 'rail', ax: 'x' });
  return { boxes, ramps, conts, props };
}

// How big the solid part of each thing is: half length, height, half depth, and where its middle sits
const SOLID = {
  crate: (p) => [[0, 0, p.s / 2, p.s, p.s / 2]], drums: () => [[0, 0, 0.62, 0.9, 0.62]], pallets: (p) => [[0, 0, 0.6, p.h, 0.5]], barrier: () => [[0, 0, 1.5, 0.95, 0.24]], sand: () => [[0, 0, 1.5, 1.05, 0.34]], spool: () => [[0, 0, 0.7, 1.2, 0.7]], coil: () => [[0, 0, 0.6, 0.5, 0.6]],
  truck: () => [[-1.3, 1.0, 2.9, 2.5, 1.2], [-1.3, 0, 2.8, 1.0, 0.95], [2.75, 0, 1.0, 2.35, 1.12]], car: () => [[0, 0, 2.15, 0.88, 0.88], [-0.2, 0.88, 1.1, 0.56, 0.76]], dump: () => [[0, 0, 1.6, 1.45, 0.85]], ac: () => [[0, 0, 1.1, 1.15, 0.75]], dish: () => [[0, 0, 0.35, 1.2, 0.35]],
  rack: () => [[0, 0, 1.9, 3.0, 0.45]], forklift: () => [[0, 0, 1.15, 2.1, 0.6], [1.6, 0, 0.55, 0.25, 0.45]], desk: () => [[0, 0, 0.8, 0.76, 0.4]], shelf: () => [[0, 0, 0.6, 1.9, 0.2]], sofa: () => [[0, 0, 0.95, 0.8, 0.42]],
  pump: () => [[0, 0, 0.36, 1.72, 0.26], [0, 1.72, 0.24, 0.26, 0.1]], brush: () => [[0, 0, 0.42, 2.5, 0.42]], stool: () => [[0, 0, 0.17, 0.72, 0.17]], bench: () => [[0, 0, 0.56, 0.45, 0.27], [0, 0.45, 0.56, 0.7, 0.07, -0.2]], table: () => [[0, 0.7, 0.56, 0.06, 0.36], [0, 0, 0.08, 0.7, 0.08]], fridge: () => [[0, 0, 0.5, 1.95, 0.42]], stove: () => [[0, 0, 0.75, 0.95, 0.38], [0, 2.2, 0.8, 0.25, 0.46, 0.04]], tires: (p) => [[0, 0, 0.36, 0.22 * p.n, 0.36]], tank: (p) => [[0, 0.12, p.l / 2, 1.7, 0.55], [0, 0.42, p.l / 2, 1.1, 0.82]], picnic: () => [[0, 0.7, 0.9, 0.06, 0.4], [0, 0, 0.7, 0.7, 0.1], [0, 0.4, 0.9, 0.06, 0.14, -0.68], [0, 0.4, 0.9, 0.06, 0.14, 0.68]], ice: () => [[0, 0, 0.75, 1.2, 0.4]], phone: () => [[0, 0, 0.42, 2.25, 0.42]],
  tanker: () => [[-1.3, 0, 2.9, 1.0, 0.95], [-1.3, 1.0, 2.9, 2.4, 0.72], [-1.3, 1.3, 2.9, 1.75, 1.18], [2.75, 0, 1.0, 2.35, 1.12]],
  hut: () => [[-1.85, 0, 0.1, 2.6, 1.95], [1.85, 0, 0.1, 1.0, 1.95], [1.85, 2.1, 0.1, 0.5, 1.95], [1.85, 1, 0.1, 1.1, 0.25, -1.7], [1.85, 1, 0.1, 1.1, 0.25, 1.7], [0, 0, 1.95, 1.0, 0.1, -1.85], [0, 2.1, 1.95, 0.5, 0.1, -1.85], [-1.4, 1, 0.55, 1.1, 0.1, -1.85], [1.4, 1, 0.55, 1.1, 0.1, -1.85], [-1.25, 0, 0.7, 2.6, 0.1, 1.85], [1.25, 0, 0.7, 2.6, 0.1, 1.85], [0, 2.2, 0.6, 0.4, 0.1, 1.85], [0, 2.6, 2.1, 0.15, 2.1]],
};
// Everything solid: boxes that may be turned, and slopes. x,z middle; hx,hz half sizes; c,s turn; y0,y1 heights; r: slope
export function solids(P = pieces()) {
  const out = [], add = (x, z, hx, hz, yaw, y0, y1, o) => { const c = Math.cos(yaw), s = Math.sin(yaw); out.push({ x, z, hx, hz, c, s, y0, y1, ex: Math.abs(c) * hx + Math.abs(s) * hz, ez: Math.abs(s) * hx + Math.abs(c) * hz, ...o }); };
  for (const b of P.boxes) add((b.a[0] + b.b[0]) / 2, (b.a[2] + b.b[2]) / 2, (b.b[0] - b.a[0]) / 2, (b.b[2] - b.a[2]) / 2, 0, b.a[1], b.b[1], { m: b.m, thin: b.k === 'rail' ? 1 : 0, ...(b.m === 'air' ? { ghost: 1 } : {}) });
  // slopes: height goes from ya at local x = -hx to yb at +hx
  const slope = (ax, from, to, c0, c1, ya, yb, thick, o) => { const l = Math.abs(to - from) / 2, m = (from + to) / 2, w = (c1 - c0) / 2, q = (c0 + c1) / 2, up = to > from; const [a, b] = up ? [ya, yb] : [yb, ya]; if (ax === 'x') add(m, q, l, w, 0, Math.min(ya, yb) - thick, Math.max(ya, yb), { ra: a, rb: b, th: thick, ...o }); else add(q, m, l, w, -Math.PI / 2, Math.min(ya, yb) - thick, Math.max(ya, yb), { ra: a, rb: b, th: thick, ...o }); };
  for (const r of P.ramps) slope(r.ax, r.from, r.to, r.c0, r.c1, r.ya, r.yb, r.k === 'steps' ? 0.5 : 0.16, { m: r.m });
  for (const c of P.conts) {
    const [L, H, D] = CONT; if (!c.open) { add(c.x, c.z, L / 2, D / 2, c.yaw, c.y, c.y + H, { m: 'cont' }); continue; }
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), at = (u, v) => [c.x + u * cs + v * sn, c.z - u * sn + v * cs];
    for (const [u, v, hx, hz, a, b] of [[0, -D / 2 + 0.05, L / 2, 0.05, 0, H], [0, D / 2 - 0.05, L / 2, 0.05, 0, H], [0, 0, L / 2, D / 2, H - 0.12, H], [0, 0, L / 2, D / 2, 0, 0.14]]) add(...at(u, v), hx, hz, c.yaw, c.y + a, c.y + b, { m: 'cont' });
  }
  for (const p of P.props) {
    if (p.k === 'srail') { const n = 6; for (let i = 0; i < n; i++) { const a = p.s + ((p.e - p.s) * i) / n, b = p.s + ((p.e - p.s) * (i + 1)) / n, y = p.ya + ((p.yb - p.ya) * i) / n, y2 = p.ya + ((p.yb - p.ya) * (i + 1)) / n, m = (a + b) / 2, l = Math.abs(b - a) / 2; if (p.ax === 'x') add(m, p.at, l, 0.03, 0, Math.min(y, y2) - 0.1, Math.max(y, y2) + 0.85, { m: 'rail', thin: 1 }); else add(p.at, m, 0.03, l, 0, Math.min(y, y2) - 0.1, Math.max(y, y2) + 0.85, { m: 'rail', thin: 1 }); } continue; }
    const f = SOLID[p.k]; if (!f) continue; const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw); for (const [u, y, hx, h, hz, v = 0] of f(p)) add(p.x + u * cs + v * sn, p.z - u * sn + v * cs, hx, hz, p.yaw, p.y + y, p.y + y + h, { m: p.k });
  }
  return out;
}
// Where people come back in: x, y, z, which way they look
export const SPAWNS = [[-26, 0, -18, -0.9], [-14.5, 0, -17.6, -1.8], [26.6, 0, -18.4, 0.9], [16.2, 0, -10.2, 1.5], [11, 0, -11, 1.4], [26.6, 0, 1.6, 1.4], [10, 0, 10.4, 1.5], [22, 0, 13.6, 1.4], [3.4, 0, 17.6, -0.6], [-10.8, 0, 17.8, -1.5], [-17.4, 0, 16.6, -0.8], [-17.6, 0, 11, 0.3], [-25, 0, -5.8, -2.4], [-18, F2, 9.8, -1.3], [-25.6, ROOF, 9.6, -0.9], [6.6, 0, 7.4, 0.7], [-6.9, 0, -2.6, -2.4], [-22.4, DECK, -25.2, -2.3], [15.6, DECK, -24.6, 1.8], [5.2, DECK, -25.4, -1.9], [-14, LOW, 0, 1.6], [14.6, LOW, 0, -1.6], [-13.9, 0, 5, -0.2], [23.6, 0, -4.4, 1.7]];
