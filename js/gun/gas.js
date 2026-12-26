// Gas Stop: a tiny gas station in the desert, made for fast games. 'air' stops people but not bullets, 'seen' is drawn by one of the things in the list. The pumps with their roof are in the middle, the diner is west,
// the garage east, the car wash north, the road south, and an old tunnel past the fuel tanks runs underneath. Same rules as gmap.js.
import { kit } from './gmap.js';
const LOW = -3, DR = 3.65, WR = 3.3, UP = 3.3, TOP = 4.6; // tunnel, diner roof, car wash roof, garage loft, roof over the pumps

export function pieces() {
  const { boxes, ramps, conts, props, box, slab, wall, ramp, rail, slope, prop } = kit(), Z = Math.PI / 2;

  // ---- ground, with the three ways down
  const H1 = [6.3, -6.2, 7.7, 0], H2 = [10.4, 3.3, 16.4, 4.6], H3 = [-17.7, -2.9, -16.4, 3.3], DIN = [-18, -6.5, -9.5, 5.5], GAR = [9.5, -7, 18.5, 5.5], WASH = [-8, -13.4, 8, -9.2];
  slab(-19, -9.2, 19, 7.4, -0.4, 0, 'asph', [H1, DIN, GAR, [-19, -9.2, -18, 7.4], [18.5, -9.2, 19, 7.4], [-5.6, -3.7, 5.6, 3.7]]); slab(-5.6, -3.7, 5.6, 3.7, -0.4, 0, 'pad'); slab(...DIN, -0.4, 0, 'check', [H3]); slab(...GAR, -0.4, 0, 'floor', [H2]); slab(...WASH, -0.4, 0, 'floor');
  slab(-19, -14, 19, -9.2, -0.4, 0, 'sand', [WASH]); slab(-19, -9.2, -18, 7.4, -0.4, 0, 'sand'); slab(18.5, -9.2, 19, 7.4, -0.4, 0, 'sand'); slab(-19, 7.4, 19, 8.2, -0.4, 0, 'sand'); slab(-19, 8.2, 19, 13, -0.4, 0, 'asph'); slab(-19, 13, 19, 14, -0.4, 0, 'sand');

  // ---- under the ground: down from the diner's kitchen, past the tanks, up in the garage or next to the pumps
  box(-18, LOW - 0.4, 3.1, 10.6, LOW, 5.6, 'wet'); box(-5.2, LOW - 0.4, -0.2, 7.9, LOW, 3.1, 'wet');
  const w = (ax, at, s, e, holes) => wall(ax, at, s, e, LOW, -0.4, 'cwall', holes);
  w('z', -17.85, -2.9, 5.4); w('z', -16.25, -2.9, 3.2); w('x', 3.05, -16.4, -5); w('x', 5.55, -18, 10.7); w('z', -5.15, -0.3, 3.2); w('x', -0.15, -5.3, 6.3); w('z', 7.85, -6.2, 3.2); w('z', 6.15, -6.2, -0.3); w('x', 3.05, 7.7, 10.4); w('x', 3.15, 10.4, 16.4); w('x', 4.75, 10.4, 16.4); box(10.4, LOW, 4.6, 10.7, -0.4, 5.4, 'cwall');
  ramp('z', 3.2, -2.9, -17.7, -16.4, LOW, 0, 'conc'); ramp('z', 0, -6.2, 6.3, 7.7, LOW, 0, 'conc'); ramp('x', 10.4, 16.4, 3.3, 4.6, LOW, 0, 'conc');
  prop('tank', -0.9, 1.2, { y: LOW, l: 5 }); prop('tank', 3, 4.2, { y: LOW, l: 4.8, c: 1 }); box(-11.6, LOW, 4.35, -11.2, -0.4, 5.4, 'cwall'); box(-8.4, LOW, 3.2, -8, -0.4, 4.25, 'cwall'); prop('drums', -4.2, 0.75, { y: LOW });
  for (const [x, z, c] of [[-14.5, 4.3, 'amber'], [-6.6, 4.3, 'amber'], [0.6, 2.7, 'red'], [6.8, 2.4, 'amber'], [9.4, 4, 'amber']]) props.push({ k: 'lamp', x, y: -0.42, z, c }); props.push({ k: 'pipes', x0: -16, x1: 10.2, z: 5.28, y: -0.8 });
  for (const x of [H1[0] - 0.05, H1[2] + 0.05]) rail('z', x, H1[1], H1[3], 0); rail('x', H1[3] + 0.05, H1[0], H1[2], 0); // open in the north, where the steps come up
  rail('x', H2[1] - 0.05, H2[0], H2[2], 0); rail('x', H2[3] + 0.05, H2[0], H2[2], 0); rail('z', H2[0] - 0.05, H2[1], H2[3], 0); rail('z', H3[2] + 0.05, H3[1], H3[3], 0); rail('x', H3[3] + 0.05, H3[0], H3[2], 0);

  // ---- the pumps, and the roof over them
  for (const x of [-2.6, 2.6]) { box(x - 0.55, 0, -2.6, x + 0.55, 0.16, 2.6, 'curb'); for (const z of [-1.1, 1.1]) prop('pump', x, z, { y: 0.16, yaw: Z }); for (const z of [-2.25, 2.25]) box(x - 0.17, 0.16, z - 0.17, x + 0.17, 4.1, z + 0.17, 'cream'); }
  box(-5.5, 4.1, -3.6, 5.5, TOP, 3.6, 'canopy'); for (const [a, b, c, d] of [[-5.62, -3.72, -4.5, -3.6], [-3.1, -3.72, 5.62, -3.6], [-5.62, 3.6, 5.62, 3.72], [-5.62, -3.6, -5.5, 3.6]]) box(a, 3.95, b, c, TOP + 0.3, d, 'teal'); box(5.5, 3.95, -3.6, 5.62, TOP + 0.3, -3.3, 'teal'); box(5.5, 3.95, -1.9, 5.62, TOP + 0.3, 3.6, 'teal'); box(5.5, 3.95, -3.3, 5.62, TOP, -1.9, 'teal');
  box(-4.5, 3.95, -3.72, -3.1, TOP, -3.6, 'teal'); ramp('z', -9.05, -3.7, -4.5, -3.1, WR, TOP, 'grate', 'plank'); for (const x of [-4.48, -3.12]) slope('z', x, -9.05, -3.7, WR, TOP);
  box(-2.4, TOP, -0.16, 2.4, TOP + 1.42, 0.16, 'sign'); props.push({ k: 'roofsign', x: 0, y: TOP, z: 0 }); prop('ac', 3.9, 1.9, { y: TOP, yaw: Z }); for (const [x, z] of [[-3.9, 0], [0, -2], [0, 2], [3.9, 0]]) props.push({ k: 'lamp', x, y: 4.08, z, c: 'white', e: 2.2 });
  prop('car', 0.1, -0.5, { yaw: Z, c: 0xa8391f }); prop('tanker', -0.8, 5.45, {}); prop('crate', 3.7, 5.5, { s: 1.2 });

  // ---- diner
  const [dx0, dz0, dx1, dz1] = DIN;
  wall('z', dx1, dz0, dz1, 0, DR - 0.25, 'cream', [[-5.7, -2, 0.95, 2.5], [-1.1, 0.7, 0, 2.4], [1.5, 4.9, 0.95, 2.5]]); wall('x', dz0, dx0, dx1, 0, DR - 0.25, 'cream', [[-16.6, -15, 0, 2.3], [-13.2, -11, 1, 2.4]]); wall('x', dz1, dx0, dx1, 0, DR - 0.25, 'cream', [[-14, -11.6, 1.2, 2.4]]); wall('z', dx0, dz0, dz1, 0, DR - 0.25, 'cream');
  slab(dx0 - 0.15, dz0 - 0.15, dx1 + 0.15, dz1 + 0.15, DR - 0.25, DR, 'top'); wall('z', -14.6, dz0, dz1, 0, DR - 0.25, 'cream', [[-3.2, 0.4, 1.05, 2.2], [2.2, 3.7, 0, 2.3], [-5.9, -4.5, 0, 2.3]], 0.2);
  box(-13.15, 0, -4.1, -12.55, 1.02, 1.3, 'counter'); for (const z of [-3.6, -2.3, -1, 0.3]) prop('stool', -12.2, z); for (const z of [-5.75, -3.55]) prop('bench', -10.35, z, { yaw: z < -5 ? 0 : Math.PI }); prop('table', -10.35, -4.65); for (const z of [2.05, 4.3]) prop('bench', -10.35, z, { yaw: z < 3 ? 0 : Math.PI }); prop('table', -10.35, 3.18);
  prop('fridge', -15.25, 4.95, { yaw: Math.PI }); prop('stove', -15.05, -1.2, { yaw: -Z }); prop('fridge', -17.4, -5.9); prop('shelf', -13.6, 5.2, { yaw: Math.PI });
  for (const [x, z, e] of [[-11.8, -4.2, 3.2], [-11.8, 2.6, 3.2], [-16, -4.4, 2.6], [-15.6, 3, 2.4]]) props.push({ k: 'lamp', x, y: DR - 0.28, z, c: 'white', e });
  // stairs up the outside, and the diner's roof
  ramp('x', -9.2, -16, 5.75, 6.95, 0, DR, 'grate', 'metal'); slope('x', 6.98, -9.2, -16, 0, DR); slab(-17.5, 5.65, -16, 7, DR - 0.12, DR, 'grate'); rail('x', 6.97, -17.5, -16, DR); rail('z', -17.47, 5.65, 7, DR); box(-17.4, 0, 6.82, -17.26, DR - 0.12, 6.96, 'metal');
  const par = (ax, at, s, e) => wall(ax, at, s, e, DR, DR + 0.85, 'cream', [], 0.22); par('z', dx1 + 0.02, dz0 - 0.1, dz1 + 0.1); par('z', dx0, dz0 - 0.1, dz1 + 0.1); par('x', dz1, -16, dx1); par('x', dz0, dx0, -11); par('x', dz0, -9.7, dx1);
  props.push({ k: 'dinersign', x: dx1 + 0.14, y: DR + 0.05, z: -0.4 }); box(-9.78, DR + 0.85, -3.5, -9.42, DR + 2.05, 2.7, 'sign'); prop('ac', -13.8, -2.6, { y: DR }); prop('ac', -12.4, 2.6, { y: DR, yaw: Z }); prop('dish', -16.6, -4.6, { y: DR });
  ramp('z', -9.2, -6.6, -11, -9.7, WR, DR, 'grate', 'plank');

  // ---- car wash, open at both ends, and its roof
  const [wx0, wz0, wx1, wz1] = WASH; wall('x', wz1, wx0, wx1, 0, WR - 0.25, 'brick', [[-6.6, -3.4, 1, 2.3], [-1.3, 1.3, 0, 2.5], [3.2, 6.4, 1, 2.3]]); wall('x', wz0, wx0, wx1, 0, WR - 0.25, 'brick'); for (const x of [wx0, wx1]) wall('z', x, wz0, wz1, 0, WR - 0.25, 'brick', [[-12.95, -9.7, 0, 2.75, 0]]);
  slab(wx0 - 0.2, wz0 - 0.2, wx1 + 0.2, wz1 + 0.2, WR - 0.25, WR, 'top'); for (const [x, z, c] of [[-5.2, -12.4, 0], [-2.9, -10.3, 1], [2.9, -12.4, 0], [5.2, -10.3, 1]]) prop('brush', x, z, { c }); for (const x of [-4, 0, 4]) props.push({ k: 'lamp', x, y: WR - 0.28, z: -11.3, c: 'white', e: 2.6 }); for (const x of [-6.7, -1.1, 6.7]) props.push({ k: 'strips', x, z0: -12.9, z1: -9.75, y: 2.75 });
  const pw = (ax, at, s, e) => wall(ax, at, s, e, WR, WR + 0.8, 'brick', [], 0.24); pw('x', wz1 + 0.05, -8, -4.6); pw('x', wz1 + 0.05, -2.6, 2.6); pw('x', wz1 + 0.05, 4.6, 8); prop('ac', -3.6, -12.2, { y: WR }); prop('crate', 3.2, -11.8, { y: WR, s: 1.1, yaw: 0.2 }); props.push({ k: 'washsign', x: 0, y: 2.62, z: wz1 + 0.18 }); box(-2.3, 3.35, wz1 + 0.06, 2.3, 4.4, wz1 + 0.2, 'seen');
  slab(-11.2, -10.8, -8.2, -9.2, WR - 0.15, WR, 'grate'); rail('x', -10.77, -11.2, -8.2, WR); rail('z', -11.17, -10.8, -9.2, WR); rail('x', -9.23, -9.7, -8.2, WR); for (const [x, z] of [[-11.1, -10.7], [-11.1, -9.3]]) box(x - 0.07, 0, z - 0.07, x + 0.07, WR - 0.15, z + 0.07, 'metal');
  slab(8.2, -10.8, 9.7, -7.3, WR - 0.15, WR, 'grate'); slab(9.7, -8.7, 16.6, -7.15, WR - 0.15, WR, 'grate'); rail('x', -10.77, 8.2, 9.7, WR); rail('z', 9.67, -10.8, -8.7, WR); rail('x', -8.67, 9.7, 16.6, WR); rail('z', 16.57, -8.7, -7.15, WR); rail('z', 8.23, -9, -7.3, WR); rail('x', -7.33, 8.2, 9.4, WR); for (const [x, z] of [[9.6, -10.7], [16.5, -8.6], [12.6, -8.6]]) box(x - 0.07, 0, z - 0.07, x + 0.07, WR - 0.15, z + 0.07, 'metal');

  // ---- garage: two bays, a car up on the lift, and a loft with a plank to the roof over the pumps
  const [gx0, gz0, gx1, gz1] = GAR; wall('z', gx0, gz0, gz1, 0, UP, 'brick', [[-5.9, -2.4, 0, 3], [-0.6, 2.9, 0, 3]]); wall('z', gx0, gz0, gz1, UP, 6.4, 'teal2', [[-3.3, -1.9, UP, 5.6], [0.4, 3.8, 4.2, 5.5]]); wall('x', gz0, gx0, gx1, 0, UP, 'brick', [[14, 15.4, 0, 2.3]]); wall('x', gz0, gx0, gx1, UP, 6.4, 'teal2', [[14.7, 16.2, UP, 5.5], [10.6, 13, 4.3, 5.5]]); wall('x', gz1, gx0, gx1, 0, UP, 'brick', [[17, 18.2, 0, 2.3], [11.4, 14.4, 1.1, 2.4]]); wall('x', gz1, gx0, gx1, UP, 6.4, 'teal2', [[11, 13.6, 4.2, 5.5], [14.8, 17.4, 4.2, 5.5]]); wall('z', gx1, gz0, gz1, 0, 6.4, 'brick');
  slab(gx0 - 0.2, gz0 - 0.2, gx1 + 0.2, gz1 + 0.2, 6.4, 6.58, 'corr', [[11.2, -3.6, 13.6, -0.6]]);
  slab(13.8, -7, 17, 1.4, UP - 0.18, UP, 'grate'); slab(17, -7, 18.5, -3.4, UP - 0.18, UP, 'grate'); slab(9.5, -7, 13.8, -5.4, UP - 0.18, UP, 'grate'); slab(9.5, -5.4, 11.1, -1.6, UP - 0.18, UP, 'grate'); ramp('z', 2.6, -3.4, 17.05, 18.3, 0, UP, 'grate', 'metal'); slope('z', 17.03, 2.6, -3.4, 0, UP);
  rail('z', 13.83, -5.4, 1.4, UP); rail('x', 1.37, 13.8, 17, UP); rail('z', 17, -3.4, 1.4, UP); rail('x', -5.43, 11.1, 13.8, UP); rail('z', 11.07, -5.4, -1.6, UP); rail('x', -1.63, 9.65, 11.1, UP); for (const [x, z] of [[13.9, 1.3], [13.9, -5.3], [11, -1.7]]) box(x - 0.08, 0, z - 0.08, x + 0.08, UP - 0.18, z + 0.08, 'metal');
  ramp('x', 9.35, 5.62, -3.3, -1.9, UP, TOP, 'grate', 'plank'); slope('x', -3.28, 9.35, 5.62, UP, TOP); slope('x', -1.92, 9.35, 5.62, UP, TOP);
  prop('car', 12.45, -2.1, { yaw: Z, y: 1.95, c: 0x2f5d7c }); for (const x of [11.3, 13.6]) box(x - 0.13, 0, -2.25, x + 0.13, 3.0, -1.95, 'liftp'); props.push({ k: 'arms', x: 12.45, y: 1.95, z: -2.1 });
  prop('rack', 16.5, -6.2, { yaw: 0, y: 0 }); prop('tires', 10.2, -6.4, { n: 4 }); prop('tires', 10.95, -6.45, { n: 3 }); prop('desk', 15.4, 2.35, { yaw: Math.PI }); prop('crate', 16.2, -2.6, { s: 1.1 }); prop('crate', 15.3, -5.9, { s: 0.95, y: UP, yaw: 0.3 }); prop('crate', 14.7, -1.4, { s: 1.1, y: UP }); prop('tires', 16.4, 0.7, { n: 4, y: UP }); prop('drums', 10.5, 5, {}); prop('shelf', 14.4, 1.05, { y: UP, yaw: Z });
  for (const [x, y, z, e] of [[16, UP - 0.2, -2.4, 3], [13, 6.36, 3.2, 4], [15.4, 6.36, -4, 3.6], [10.4, UP - 0.2, -4, 2.4]]) props.push({ k: 'lamp', x, y, z, c: 'white', e }); props.push({ k: 'garagesign', x: gx0 - 0.17, y: 3.2, z: -0.7 });

  // ---- the road: a camper you can walk into, cars, tyres, a billboard
  const cx0 = 6.4, cx1 = 12.6, cz0 = 10, cz1 = 12.4, cy = 0.35; box(cx0, 0.1, cz0, cx1, cy, cz1, 'camperb'); wall('x', cz0 + 0.06, cx0, cx1, cy, 2.75, 'camper', [[7.2, 8.4, cy, 2.5], [9.3, 11.6, 1.25, 2.1]], 0.12); wall('x', cz1 - 0.06, cx0, cx1, cy, 2.75, 'camper', [[8.6, 11, 1.25, 2.1]], 0.12); wall('z', cx1 - 0.06, cz0 + 0.12, cz1 - 0.12, cy, 2.75, 'camper', [[10.6, 11.8, cy, 2.5]], 0.12); wall('z', cx0 + 0.06, cz0 + 0.12, cz1 - 0.12, cy, 2.75, 'camper', [[10.7, 11.7, 1.25, 2.1]], 0.12); box(cx0 - 0.1, 2.75, cz0 - 0.1, cx1 + 0.1, 2.9, cz1 + 0.1, 'camperb'); props.push({ k: 'campbits', x0: cx0, x1: cx1, z0: cz0, z1: cz1 }); props.push({ k: 'lamp', x: 9.5, y: 2.72, z: 11.2, c: 'white', e: 1.8 }); prop('bench', 9.2, 12, { y: cy, yaw: Math.PI });
  box(12.6, 0, 10.6, 13, 0.18, 11.8, 'camperb'); box(7.2, 0, 9.6, 8.4, 0.18, 10, 'camperb');
  prop('car', -7.2, 9.7, { yaw: 0.3, c: 0xc79a3a }); prop('car', 15.9, 8.2, { yaw: 1.15, dark: 1 }); prop('car', -7.4, -5.4, { yaw: 1.35, c: 0x5c7d5a }); prop('tires', -3.2, 11.7, { n: 4 }); prop('tires', -2.4, 11.9, { n: 3 }); prop('tires', -2.9, 12.45, { n: 5 }); prop('barrier', 5.1, 9.4, { yaw: 0.25 }); prop('barrier', -13.4, 9.4, { yaw: Z + 0.2 }); prop('drums', -17.2, 12.6); prop('dump', -16.8, 8.9, { yaw: Z }); prop('picnic', -11.6, -7.9, {}); prop('ice', -8.95, 4.3, { yaw: Z }); prop('phone', 8.75, 6.4, { yaw: Z }); prop('tires', 8.9, -0.95 - 0.6, { n: 4 }); prop('drums', 11.6, -12.2); prop('crate', 15, -11.7, { s: 1.2, yaw: 0.2 }); prop('crate', 16.2, -11.9, { s: 1.2 }); prop('crate', 15.6, -11.8, { s: 0.95, y: 1.2, yaw: 0.5 }); prop('barrier', -14, -10.6, { yaw: 0.5 }); prop('pallets', -16.8, -12.8, { h: 0.95 }); prop('spool', 13.9, 7.7); prop('barrier', 4.4, -7.4, { yaw: 0.05 }); prop('barrier', -3.6, -6.9, { yaw: -0.1 }); prop('tires', 17.8, 12.9, { n: 4 }); prop('sand', 4.1, 12.4, { yaw: 1.4 });
  props.push({ k: 'billboard', x: -12.6, z: 13.2 }); box(-16.2, 2.9, 13.15, -9, 5.6, 13.32, 'seen'); for (const x of [-15.4, -9.8]) box(x - 0.13, 0, 13.1, x + 0.13, 5.6, 13.36, 'metal');

  // ---- the fence, and nothing you can walk through above it
  wall('x', -13.95, -19, 19, 0, 2.6, 'fence', [], 0.1); wall('x', 13.95, -19, 19, 0, 2.6, 'fence', [], 0.1); wall('z', -18.95, -14, 14, 0, 2.6, 'fence', [], 0.1); wall('z', 18.95, -14, 14, 0, 2.6, 'fence', [], 0.1);
  box(-20, 2.6, -14.2, 20, 14, -13.9, 'air'); box(-20, 2.6, 13.9, 20, 14, 14.2, 'air'); box(-19.2, 2.6, -14, -18.9, 14, 14, 'air'); box(18.9, 2.6, -14, 19.2, 14, 14, 'air');
  return { boxes, ramps, conts, props };
}
// Where people come back in: x, y, z, which way they look
export const SPAWNS = [[-17.6, 0, -11.2, -2.8], [-13.4, 0, -12.6, -2.1], [-9.4, 0, -11.6, 3.1], [10.4, 0, -9.9, 2.5], [17.4, 0, -10, 1.7], [-17.4, 0, 10.8, -1.9], [-12, 0, 11.6, -1], [-5, 0, 12.9, 0.2], [0.4, 0, 11.4, 1.1], [14.8, 0, 12.6, 0.2], [17.6, 0, 10.4, 1.8], [8.6, 0, 8, 1.3], [-7.6, 0, 7.4, -0.2], [-11.6, 0, 4.9, 0.1], [-15.6, 0, -3.4, 0], [-16.9, DR, 0.6, -2.8], [6.6, WR, -12.4, 3.1], [16.2, UP, -4.4, 1.9], [12.6, 0, 2.4, 1.4], [16.8, 0, -4.4, 1.7], [-12.6, LOW, 3.9, -1.57], [6.6, LOW, 1.2, 1.8], [-6.4, 0, -11.2, 1.6], [4.4, 0, -8.6, 1.9]];
