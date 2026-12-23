// Compact encoding for the player state that flies between phones 20 to 30 times a second.
export const STATES = ['play', 'bubble', 'goal', 'done', 'out'];
export const POWERS = ['small', 'big', 'smoke', 'torch'];
export const ANIMS = ['idle', 'walk', 'run', 'jump', 'fall', 'skid', 'wall', 'twist', 'pound', 'jet', 'bubble', 'cheer', 'swim', 'dash', 'ride'];
const r2 = (n) => Math.round(n * 4) / 4;

export function packPlayer(p) {
  const f = (p.star > 0 ? 1 : 0) | (p.mega > 0 ? 2 : 0) | (p.inv > 0 ? 4 : 0) | (p.jet ? 8 : 0) | (p.puffT > 0 ? 16 : 0) | (p.squash > 0 ? 32 : 0) | (p.wobbleT > 0 ? 64 : 0) | (p.star > 0 && p.star < 110 ? 128 : 0);
  const rings = [];
  for (const r of p.rings) rings.push(r2(r.x), r2(r.y), Math.round(r.r * 10) / 10);
  return [p.pid, r2(p.x), r2(p.y), Math.round(p.vx * 10) / 10, Math.round(p.vy * 10) / 10, p.face, STATES.indexOf(p.state), POWERS.indexOf(p.power), Math.max(0, ANIMS.indexOf(p.anim)), f, rings, p.left || 0, ...(p.pack2 ? [p.pack2()] : [])];
}

export function unpackPlayer(a, sea) {
  if (!Array.isArray(a) || a.length < 11 || !Array.isArray(a[10])) return null;
  const f = a[9] | 0, rings = [];
  for (let i = 0; i + 2 < a[10].length && i < 18; i += 3) rings.push({ x: +a[10][i], y: +a[10][i + 1], r: +a[10][i + 2] });
  const o = {
    pid: a[0], x: +a[1] || 0, y: +a[2] || 0, vx: +a[3] || 0, vy: +a[4] || 0, face: a[5] < 0 ? -1 : 1,
    state: STATES[a[6]] || 'play', power: POWERS[a[7]] || 'small', anim: ANIMS[a[8]] || 'idle',
    star: f & 1 ? (f & 128 ? 60 : 300) : 0, mega: f & 2 ? 1 : 0, inv: f & 4 ? 1 : 0, jet: !!(f & 8), puffT: f & 16 ? 5 : 0, squash: f & 32 ? 4 : 0, wobbleT: f & 64 ? 5 : 0, rings, left: Math.max(0, Math.min(99, a[11] | 0)),
  };
  return sea ? sea(o, a[12]) : o;
}
