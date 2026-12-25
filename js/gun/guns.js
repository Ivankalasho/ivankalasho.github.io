// The ladder. dmg: a body hit up close, far: the same past `r1` metres (it slides from r0), head: times for a head hit,
// rate: shots a minute, mag, load: seconds to reload, cone: spread in degrees from the hip and while aiming, kick: how much it climbs,
// auto: keeps firing, n: pellets, zoom: how much aiming brings things closer, w: how fast you run with it
export const GUNS = [
  { id: 'pistol', name: 'Pistol', dmg: 34, far: 22, r0: 14, r1: 34, head: 2, rate: 420, mag: 15, load: 1.4, cone: [1.5, 0.35], kick: [0.9, 0.3], zoom: 1.2, w: 1 },
  { id: 'revolver', name: 'Magnum', dmg: 62, far: 48, r0: 18, r1: 40, head: 2, rate: 150, mag: 6, load: 2.2, cone: [1.8, 0.2], kick: [3.4, 0.8], zoom: 1.25, w: 1 },
  { id: 'uzi', name: 'Uzi', dmg: 21, far: 13, r0: 9, r1: 24, head: 1.5, rate: 950, mag: 32, load: 1.7, cone: [2.7, 1.1], kick: [0.62, 0.6], auto: 1, zoom: 1.15, w: 1 },
  { id: 'shotgun', name: 'Shotgun', dmg: 17, far: 5, r0: 6, r1: 17, head: 1.25, rate: 72, mag: 7, load: 2.6, cone: [3.4, 2.5], kick: [4.2, 1], n: 8, zoom: 1.15, w: 0.97 },
  { id: 'smg', name: 'SMG', dmg: 26, far: 17, r0: 14, r1: 32, head: 1.5, rate: 800, mag: 30, load: 1.9, cone: [2.1, 0.55], kick: [0.55, 0.42], auto: 1, zoom: 1.25, w: 1 },
  { id: 'ak', name: 'AK', dmg: 37, far: 29, r0: 24, r1: 50, head: 1.7, rate: 600, mag: 30, load: 2.2, cone: [2.4, 0.4], kick: [0.95, 0.6], auto: 1, zoom: 1.35, w: 0.95 },
  { id: 'm4', name: 'M4', dmg: 31, far: 25, r0: 26, r1: 52, head: 1.6, rate: 780, mag: 30, load: 2, cone: [2.1, 0.28], kick: [0.62, 0.36], auto: 1, zoom: 1.45, w: 0.96 },
  { id: 'lmg', name: 'Machine Gun', dmg: 35, far: 29, r0: 30, r1: 60, head: 1.5, rate: 700, mag: 75, load: 4, cone: [3.1, 0.5], kick: [0.7, 0.55], auto: 1, zoom: 1.35, w: 0.84 },
  { id: 'sniper', name: 'Sniper', dmg: 105, far: 105, r0: 90, r1: 99, head: 2, rate: 48, mag: 5, load: 2.8, cone: [5, 0.02], kick: [5, 0.8], zoom: 4.2, w: 0.92 },
  { id: 'claymore', name: 'Claymore', dmg: 130, far: 0, rate: 75, mag: 3, load: 3.5, cone: [0, 0], kick: [0, 0], zoom: 1, w: 1, mine: 1 },
  { id: 'rocket', name: 'Rocket Launcher', dmg: 135, far: 0, rate: 60, mag: 1, load: 2.3, cone: [1.6, 0.15], kick: [4, 1], zoom: 1.4, w: 0.88, rocket: 1 },
  { id: 'knife', name: 'Knife', dmg: 150, far: 150, rate: 95, mag: 0, load: 0, cone: [0, 0], kick: [0, 0], zoom: 1, w: 1.1, knife: 1 },
  { id: 'claw', name: 'Claws', dmg: 100, far: 0, rate: 80, mag: 0, load: 0, cone: [0, 0], kick: [0, 0], zoom: 1, w: 1.02, knife: 1 }, // Infected only: what a zombie has
];
export const G = Object.fromEntries(GUNS.map((g, i) => [g.id, i])), KNIFE = G.knife, CLAW = G.claw;
// Shorter games drop guns from the middle, but always start with the pistol, keep the claymore and end with the knife
export const LADDERS = { 6: ['pistol', 'shotgun', 'ak', 'sniper', 'claymore', 'knife'], 9: ['pistol', 'revolver', 'shotgun', 'smg', 'ak', 'm4', 'sniper', 'claymore', 'knife'], 12: GUNS.map((g) => g.id).filter((k) => k !== 'claw') };
export const ladder = (n) => (LADDERS[n] || LADDERS[12]).map((id) => G[id]);
export const hurt = (g, d, head) => { const k = d <= g.r0 ? 0 : d >= g.r1 ? 1 : (d - g.r0) / (g.r1 - g.r0); return (g.dmg + (g.far - g.dmg) * k) * (head ? g.head : 1); };
export const STAB = { reach: 2.15, dmg: 150, wait: 0.75 }, HEAL = { wait: 4.5, rate: 45 }, BLAST = { rocket: 5.2, claymore: 4.6 }, FLY = 34;
// A claymore goes off when somebody else is this close in front of it
export const TRIP = { reach: 2.9, cone: 0.42, arm: 0.7, fuse: 0.22, keep: 4 };
