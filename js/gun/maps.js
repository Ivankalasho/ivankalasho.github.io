// The maps you can play the Gun Game on. dir: where its picture is, sun: middle and size of the part that throws shadows, end: where the best three stand (x, y, z, and the way they look)
import * as harbor from './gmap.js';
import * as gas from './gas.js';
import { World } from './gmove.js';
export const MAPS = [{ id: 0, name: 'Harbor', say: 'Big, with a ship', pic: 'assets/mapharbor.webp', dir: 'assets/gun/', sea: 1, sun: [[0, 0, -5], [37, 31]], end: [19.1, 0, -2.9, 0.8], make: harbor.pieces, spawns: harbor.SPAWNS }, { id: 1, name: 'Gas Stop', say: 'Small and fast', pic: 'assets/mapgas.webp', dir: 'assets/gas/', more: 1, fresh: 0.08, sun: [[0, 0, 0], [25, 19]], end: [0.5, 0, -5.1, 0.05], make: gas.pieces, spawns: gas.SPAWNS }];
// Its own files; everything else in assets/gun/ is for every map
export const mapFiles = (i) => ['map.bin', 'light.webp', 'decal.webp', ...(MAPS[i].more ? ['more.webp', 'more_n.webp'] : [])].map((f) => MAPS[i].dir + f);
const MADE = []; // built once, when somebody first plays there
export const world = (i) => (i = MAPS[i] ? i : 0, (MADE[i] ||= Object.assign(new World(harbor.solids(MAPS[i].make())), { map: i, spawns: MAPS[i].spawns })));
