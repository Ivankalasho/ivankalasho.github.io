// Shared constants. World units are "tile pixels": one tile is 16 units, the screen is always 240 units tall.
export const TILE = 16;
export const ROWS = 15;
export const VH = ROWS * TILE;
export const MAX_PLAYERS = 6;

// Tile ids
export const T = {
  EMPTY: 0, GROUND: 1, HARD: 2, BRICK: 3,
  BOX_COIN: 4, BOX_POWER: 5, BOX_BAND: 6, BOX_LEAF: 7, BRICK_MULTI: 8, USED: 9,
  COIN: 10, TUBE_TL: 11, TUBE_TR: 12, TUBE_BL: 13, TUBE_BR: 14,
  PLANK: 15, EMBER: 16, EMBER_DEEP: 17, HIDDEN: 18, BOX_SMOKE: 19, BOX_TORCH: 20,
  SPRING: 21, CONV_R: 22, CONV_L: 23, BOX_MEGA: 24, GATE: 25,
};

const solidSet = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 19, 20, 21, 22, 23, 24, 25]);
const boxSet = new Set([4, 5, 6, 7, 19, 20, 24]);
const smashSet = new Set([2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 19, 20, 24]);
export const isSolid = (t) => solidSet.has(t);
export const isBox = (t) => boxSet.has(t);
export const isSmashable = (t) => smashSet.has(t);
export const isGroundish = (t) => t === T.GROUND || t === T.CONV_L || t === T.CONV_R;

// The crew. Same moves for everyone, plus one small perk each.
export const CHARS = [
  { id: 0, name: 'Rico',   color: '#e8392f', dark: '#9c1d1a', perk: 'Bounces higher off enemies' },
  { id: 1, name: 'Ace',    color: '#2f7de8', dark: '#174a96', perk: 'Jumps the highest' },
  { id: 2, name: 'Goldie', color: '#ffb81f', dark: '#b87408', perk: 'Runs the fastest' },
  { id: 3, name: 'Jade',   color: '#2fb35a', dark: '#14703a', perk: 'Stays safe longer after a hit' },
  { id: 4, name: 'Zeke',   color: '#a34fe0', dark: '#65259a', perk: 'Hold jump to float down' },
  { id: 5, name: 'Roxy',   color: '#ff6fa8', dark: '#b53469', perk: 'Extra twist jump in the air' },
  { id: 6, name: 'Duke',   color: '#1fb6cf', dark: '#0b5c72', perk: 'Smoke and shots fly farther' },
  { id: 7, name: 'Sunny',  color: '#f3ead2', dark: '#a08a5e', perk: 'Coins float over to you' },
  { id: 8, name: 'Rosie',  color: '#f0305e', dark: '#8a1236', perk: 'Starts every level powered up' },
  { id: 9, name: 'Max',    color: '#ff8a2a', dark: '#a84c0a', perk: 'Zooms out of bubbles faster' },
];
// Type one of these as your name and you get that character. Lower case, for example { alex: 6 }.
export const NAMED = {};

export const ENEMY = { ASH: 0, BEETLE: 1, MOTH: 2, WORM: 3, BOSS: 4 };
export const ITEM = { MATCH: 0, SMOKE: 1, TORCH: 2, BAND: 3, LEAF: 4, MEGA: 5 };
export const ITEM_NAMES = ['Match: you\'re lit!', 'Smoke Rings!', 'Torch Jet!', 'Gold Band: untouchable!', 'Extra life!', 'Double Corona: GIANT!'];

// Enemy states
export const ES = { WALK: 0, SHELL: 1, SLIDE: 2, SQUASH: 3, DEAD: 4, HURT: 5 };

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = Math.sign;

// Small deterministic random generator, so art and levels look identical on every phone.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
