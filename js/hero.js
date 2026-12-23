// The crew: six chunky cartoon heroes, drawn from code. Heads and bodies are painted once and cached; arms, legs and Jade's plait move live.
import { CHARS } from './const.js';
import { INK, ell, rr, line, poly, lg, glow, star, leaf } from './art.js';
import { F_LOOK, F_HEADS, F_JACKETS, tail as swing } from './friends.js';
const TAU = Math.PI * 2;

export const LOOK = [
  { skin: '#f6bd8d', shade: '#d98f5c', hair: '#33201a', sleeve: '#fff2d2', cuff: '#ffffff', pants: '#e8392f', dark: '#a81f1b', shoe: '#7a4420', iris: '#3b82d6', h: 1 },
  { skin: '#e9a873', shade: '#c47f4c', hair: '#5a3218', sleeve: '#2f7de8', cuff: '#ffffff', pants: '#2f7de8', dark: '#1c52a3', shoe: '#5b3420', iris: '#4a8a3a', h: 1.12 },
  { skin: '#a96b42', shade: '#834c2a', hair: '#2c1810', sleeve: '#17a398', cuff: '#ffffff', pants: '#ffb81f', dark: '#c67f08', shoe: '#c8323c', iris: '#5b3216', h: 0.98 },
  { skin: '#f3c79d', shade: '#d59b6a', hair: '#c2511c', sleeve: '#ffe08a', cuff: '#ffffff', pants: '#2fb35a', dark: '#187a3a', shoe: '#8a4a22', iris: '#2f9a58', h: 1 },
  { skin: '#7d4e30', shade: '#5b3620', hair: '#1e1511', sleeve: '#f4ecff', cuff: '#ffffff', pants: '#a34fe0', dark: '#6b2ca0', shoe: '#33222a', iris: '#5b3216', h: 1.06 },
  { skin: '#fbd3b2', shade: '#e2a27c', hair: '#6a3a1c', sleeve: '#ffffff', cuff: '#ffffff', pants: '#ff6fa8', dark: '#cf3f7c', shoe: '#ffffff', iris: '#3b82d6', h: 0.98 },
  ...F_LOOK,
];
const shape = (c, d, fill, lw = 1.1, stroke = INK) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(p); } return p; };
const TINT = ['#ffd21f', '#ff6ad5', '#5fe0ff', '#8dff6a'];

// ---------------------------------------------------------------- heads (centre 0,0, about 6 units in radius, looking right)
const badge = (c, x, y, r) => { ell(c, x, y, r, r, '#fff6dc', INK, 0.7); leaf(c, x - r * 0.62, y + r * 0.5, r * 1.6, r * 0.62, -0.7, '#3f9a3a', '#1f5d22'); };
function skull(c, L) { ell(c, 0.3, 0.6, 5.9, 5.8, L.skin, INK, 1.2); c.save(); c.beginPath(); c.ellipse(0.3, 0.6, 5.3, 5.2, 0, 0, TAU); c.clip(); c.globalAlpha = 0.4; ell(c, -4.4, 3.4, 4.2, 5.4, L.shade); c.globalAlpha = 0.5; ell(c, 2.4, 3.2, 1.7, 1.1, '#ff8a6a'); c.restore(); }
function ear(c, L) { ell(c, -3.2, 1.2, 1.7, 2.1, L.skin, INK, 0.9); c.strokeStyle = L.shade; c.lineWidth = 0.7; c.beginPath(); c.arc(-3.1, 1.3, 0.85, 0.6, 4.4); c.stroke(); }
function eyes(c, L, o, lash) { for (const [x, w] of [[1.1, 1.2], [3.6, 1.05]]) { if (o.blink) { c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.arc(x, -1.4, w, 0.2, Math.PI - 0.2); c.stroke(); continue; } ell(c, x, -1.5, w, 2.15, '#fff', INK, 0.65); ell(c, x + 0.32, -1.2, 0.72, 1.4, L.iris); ell(c, x + 0.38, -1.05, 0.44, 0.95, '#150b06'); ell(c, x + 0.14, -1.75, 0.3, 0.4, '#fff'); if (lash) line(c, [[x - w * 0.8, -2.8], [x - w * 1.35, -3.5]], INK, 0.7); } }
const brows = (c, k, w = 1.25) => { line(c, [[0, -4.3], [1.9, -4.6]], k, w); line(c, [[3, -4.6], [4.6, -4.1]], k, w); };
function nose(c, L) { ell(c, 5, 1.2, 2.3, 1.95, L.skin, INK, 0.95); ell(c, 5.3, 0.4, 0.95, 0.55, 'rgba(255,255,255,.6)'); }
function mouth(c, o, y = 4) { if (o.open) { shape(c, `M1 ${y}C2.4 ${y + 0.5} 4 ${y + 0.3} 4.8 ${y - 0.4}C4.8 ${y + 2} 3.4 ${y + 2.6} 2.6 ${y + 2.3}C1.6 ${y + 2} 1.1 ${y + 1.2} 1 ${y}Z`, '#8a1f22', 0.7); ell(c, 2.9, y + 1.8, 1, 0.5, '#ff7a7a'); } else { c.strokeStyle = INK; c.lineWidth = 0.85; c.beginPath(); c.moveTo(1, y + 0.1); c.quadraticCurveTo(3, y + 1.5, 4.8, y - 0.5); c.stroke(); } }

const HEADS = [
  // Rico: straw hat with a red band, a proud curled moustache, neckerchief
  (c, L, o) => { skull(c, L); shape(c, 'M-4.9-2.4L-1.4-2.6L-1.6.2L-2.6-.4L-4.6 2.4C-5.6 1-5.5-1-4.9-2.4Z', L.hair, 0.9); ear(c, L); eyes(c, L, o); brows(c, L.hair); mouth(c, o, 4.3); shape(c, 'M4.6 2.6C3 2.2 1.6 2.8.6 3.8C-.4 4.7-1.6 4.4-2 3.4C-2.6 5.6-.6 6.6 1.2 6.1C2.6 5.8 3.6 5.2 4.6 4.9C5.6 5.2 6.4 5.4 7.4 5C8.8 4.5 9 3 8.5 2.2C8 3.2 7.2 3.4 6.6 3Z', L.hair, 0.8); nose(c, L); if (o.hat) return; shape(c, 'M-8.6-2.6C-7.8-4.6 9.4-5 10-2.9C10-1.6 5-2.7.4-2.7C-4-2.7-8.6-1-8.6-2.6Z', '#f2cf7a', 1.1); shape(c, 'M-5-3.6C-5.2-8.6-2.6-9.6.4-9.5C3.6-9.6 5.9-8.4 5.8-3.8C2.6-3.1-2-3-5-3.6Z', '#ffe09a', 1.1); shape(c, 'M-5.05-3.6L-5-5.6C-2-5 2.8-5.1 5.8-5.8L5.8-3.8C2.6-3.1-2-3-5.05-3.6Z', '#e8392f', 0.8); for (const [x, y] of [[-3, -8], [0, -8.6], [3, -8.1], [-1.4, -6.9], [1.8, -7]]) line(c, [[x - 0.8, y], [x + 0.8, y + 0.4]], '#cf9f45', 0.55); badge(c, 2.6, -5.6, 1.9); },
  // Ace: leather flying cap, goggles up top, thin moustache
  (c, L, o) => { skull(c, L); eyes(c, L, o); brows(c, L.hair, 1); mouth(c, o, 4.2); shape(c, 'M4.8 3.1C3.4 2.7 1.8 3 .4 4.4C1.8 4.6 3.4 4.4 4.8 3.9C5.8 4.3 7 4.3 8 3.7C7.2 2.9 6 2.8 4.8 3.1Z', L.hair, 0.7); nose(c, L); if (o.hat) { ear(c, L); return; } shape(c, 'M-1.4 5.4C-3.8 5.8-5.8 4.6-6.2 1.6C-7.2-5.4-3.6-9 1-8.8C5.4-8.6 7.2-5.8 6.6-3.6C4-4.9 1-5 -.9-4C-1.4-1.4-1.6 2.6-1.4 5.4Z', '#2566c4', 1.2); shape(c, 'M-4.4.4C-5 3-4.2 5.6-2.6 5.7C-1.2 5.7-.8 3-1.2.6Z', '#1c4f9c', 0.9); ell(c, -2.8, 4.6, 0.6, 0.6, '#ffd457', INK, 0.5); line(c, [[-6, -3.6], [6.4, -5]], '#5b3420', 2); for (const x of [1, 4.7]) { ell(c, x, -5.7, 2, 1.8, '#9fe6ff', '#c98a1c', 1.1); ell(c, x - 0.6, -6.2, 0.7, 0.5, '#fff'); } },
  // Goldie: yellow cap on a cloud of curls, long lashes, freckles
  (c, L, o) => { const puffs = [[-5.2, 4.2, 3], [-7, 1, 3.1], [-6.2, -2.8, 3]]; for (const [x, y, r] of puffs) ell(c, x, y, r + 0.9, r + 0.9, INK); for (const [x, y, r] of puffs) { ell(c, x, y, r, r, L.hair); c.strokeStyle = '#6b4230'; c.lineWidth = 0.7; c.beginPath(); c.arc(x, y, r * 0.5, 3.3, 5.4); c.stroke(); } skull(c, L); ear(c, L); ell(c, -3, 3.9, 0.8, 0.8, '#ffd457', INK, 0.5); eyes(c, L, o, true); brows(c, L.hair, 0.85); mouth(c, o, 3.9); nose(c, L); if (o.hat) return; shape(c, 'M-5.8-1.8C-6.4-7.2-2.8-9.8 1.2-9.4C5-9 6.6-6.4 6.4-3.8C2.6-4.8-2-4-5.8-1.8Z', '#ffc93d', 1.2); shape(c, 'M1.6-4.6C4.6-5.4 9-4.8 9.9-3C10.2-1.8 6.6-2.4 2-2.9Z', '#e89c10', 1); badge(c, 3, -6.6, 1.95); },
  // Jade: green headscarf, ginger plait (drawn live), freckles
  (c, L, o) => { skull(c, L); shape(c, 'M-4.6-3L-.4-4.2C-.8-2-1.6-.4-2.4.6L-4.8 2.6C-5.6.6-5.4-1.4-4.6-3Z', L.hair, 0.9); ear(c, L); eyes(c, L, o, true); brows(c, L.hair, 0.95); for (const [x, y] of [[0.6, 2], [1.6, 2.6], [2, 1.7]]) ell(c, x, y, 0.28, 0.28, '#c9743f'); mouth(c, o, 3.9); nose(c, L); if (o.hat) return; shape(c, 'M0-4.2C1.4-5.6 4-5.8 5.6-4.4C4-3.8 2-3.6 0-4.2Z', L.hair, 0.8); shape(c, 'M-6-.8C-7-6.6-3-9.2 1-8.9C4.6-8.6 6.6-6.6 6.4-4.6C2.6-6-2.2-4.8-6-.8Z', '#2fb35a', 1.2); for (const [x, y] of [[-3.6, -5.2], [-0.8, -7], [2.4, -7.2]]) ell(c, x, y, 0.75, 0.75, '#eafff0'); shape(c, 'M-5.6-1.6L-9-2.6L-8.2.2L-9.4 2.2L-6 .4Z', '#249648', 0.9); },
  // Zeke: purple beret, round glasses, a mighty beard
  (c, L, o) => { skull(c, L); shape(c, 'M-4.6-2.6L-1.6-3L-1.8 1.6L-4.6 3C-5.6 1.4-5.6-1-4.6-2.6Z', L.hair, 0.9); shape(c, 'M-3.4 2.2C-1.6 3.4 1 2.4 2.6 3C3.6 2.4 5.8 2.6 7 3.4C7.4 7.6 4.6 10 1.8 9.8C-1.6 9.6-4 6.4-3.4 2.2Z', L.hair, 1.1); for (const x of [0.2, 2.4, 4.6]) { c.strokeStyle = '#4a3428'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, 5.6); c.quadraticCurveTo(x + 0.6, 7, x, 8.2); c.stroke(); } ear(c, L); eyes(c, L, o); for (const [x, w] of [[1, 1.75], [4.2, 1.35]]) { c.strokeStyle = '#ffd457'; c.lineWidth = 0.5; c.beginPath(); c.ellipse(x, -1.3, w + 0.15, 2.75, 0, 0, TAU); c.stroke(); } brows(c, L.hair, 1.2); ell(c, 3.2, 4.6, 1.7, o.open ? 1.2 : 0.6, o.open ? '#8a1f22' : '#fff', INK, 0.7); nose(c, L); if (o.hat) return; shape(c, 'M-6.6-2.8C-9.4-6.8-4-10.4 1.2-9.8C6.4-9.4 8.6-6.6 6.6-4.4C3-5.2-3-4.6-6.6-2.8Z', '#a34fe0', 1.2); line(c, [[-6, -3.2], [6.2, -4.9]], '#6b2ca0', 1.5); line(c, [[0.4, -9.8], [0.9, -11.4]], INK, 1.5); badge(c, 3.4, -6.7, 1.7); },
  // Roxy: backwards pink cap, side ponytail, big grin
  (c, L, o) => { shape(c, 'M-4.6-1C-8.6-1.6-10.4 2-8.6 6.6C-7.4 5.4-6.6 5.8-5.6 6.4C-4.8 4.4-4 2-3.6.2Z', L.hair, 1.1); skull(c, L); shape(c, 'M-4.8-2.6L-.2-3.8C-.8-1.4-1.8-.2-2.6.6L-4.8 2.4C-5.6.6-5.6-1.2-4.8-2.6Z', L.hair, 0.9); ear(c, L); eyes(c, L, o, true); brows(c, L.hair, 0.9); mouth(c, { open: true }, 3.8); if (!o.open) shape(c, 'M1.3 4.2C2.6 4.7 4 4.5 4.7 3.8L4.4 5.1C3.4 5.6 2.2 5.6 1.5 5.2Z', '#fff', 0.5); nose(c, L); if (o.hat) return; shape(c, 'M.2-4C1.6-5.4 4.6-5.4 6-3.8C4.4-3.2 2-3.2.2-4Z', L.hair, 0.8); shape(c, 'M-6-1.4C-6.8-7-3-9.6 1-9.2C4.8-8.8 6.6-6.6 6.4-4.4C2.4-5.6-2.2-4.6-6-1.4Z', '#ff6fa8', 1.2); shape(c, 'M-5.4-2C-7-3-10-2.4-10.6-.8C-10.4.4-7.4.6-5.2-.2Z', '#cf3f7c', 1); star(c, 0.4, -6.9, 2.2, 1, '#fff', INK, 0.6); },
  ...F_HEADS,
];
function hat(c, col) { ell(c, 0.5, -3.6, 9.4, 2.1, '#fff7e2', INK, 1.1, 0.03); shape(c, 'M-5.4-3.7C-5.4-10-2.6-11.4.3-10C3.2-11.4 6.2-9.8 6.4-3.7C3.4-2.5-2.6-2.5-5.4-3.7Z', '#fffaec', 1.1); shape(c, 'M-5.45-3.7C-5.45-4.7-5.4-5.5-5.3-6.1C-2-5.1 3.6-5.1 6.3-6.1C6.4-5.3 6.4-4.5 6.4-3.7C3.4-2.5-2.6-2.5-5.45-3.7Z', col, 0.8); }
function goggles(c) { line(c, [[-5.6, -4], [6, -4.6]], '#3b2413', 2); for (const x of [1.2, 4.8]) { ell(c, x, -4.8, 2, 1.8, '#7fd4ff', '#c98a1c', 1); ell(c, x - 0.6, -5.3, 0.6, 0.5, '#fff'); } }

// ---------------------------------------------------------------- round bellies and overalls (hip at 0,0; shoulders near y -6)
const BODY = 'M-3.7 1.4C-5.4-.6-5.4-3.6-4.2-5.4C-3.2-7-1.4-7.2.2-7.2C2-7.2 3.8-6.8 4.6-5.2C5.8-3.2 5.6-.4 3.9 1.4C1.6 2.4-1.6 2.4-3.7 1.4Z';
const overalls = (c, L, extra) => { shape(c, BODY, L.sleeve, 1.3); c.save(); c.clip(new Path2D(BODY)); if (extra === 'stripes') for (let y = -7; y < 0; y += 2.1) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-7, y, 14, 0.95); } if (extra === 'purple') for (let y = -7; y < 0; y += 2.1) { c.fillStyle = '#b9a2dc'; c.fillRect(-7, y, 14, 0.95); }
  shape(c, 'M-7-1.8C-4-1.4-2.2-1.6-1.4-2.2L-1-4.4L3.8-4.4L4-2C4.6-1.6 6-1.8 7-2L7 4L-7 4Z', L.pants, 0.9); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(-7, -7.5, 3.2, 11); line(c, [[-0.7, -4.2], [-2.4, -7.4]], L.pants, 1.7); line(c, [[3.5, -4.2], [3.4, -7.4]], L.pants, 1.6); shape(c, 'M.2-2.4L2.8-2.4L2.6-.6L.6-.6Z', L.dark, 0.5); c.restore(); for (const x of [-0.7, 3.5]) ell(c, x, -4.1, 0.95, 0.95, '#ffd93d', INK, 0.55); };
const JACKETS = [
  (c, C, L) => { overalls(c, L); shape(c, 'M-3-6.8C-1-5.6 2.4-5.6 4.2-6.6L3.4-5.2L1.6-3.6L.4-5.2C-1.2-5.2-2.6-5.6-3-6.8Z', '#ffc93d', 0.8); },
  (c, C, L) => { shape(c, BODY, L.pants, 1.3); c.save(); c.clip(new Path2D(BODY)); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(-7, -7.5, 3.2, 11); line(c, [[1.6, -7], [1.6, 2]], '#dfe8f5', 0.8); c.fillStyle = '#5b3420'; c.fillRect(-7, -0.6, 14, 1.6); rr(c, 0.6, -0.8, 2.2, 2, 0.4, '#ffd457', INK, 0.5); c.restore(); badge(c, -1.6, -3.4, 1.3); shape(c, 'M-3.4-6.6C-1-5 2.6-5 4.6-6.4C4.4-4.6 2.6-3.8.4-3.9C-1.6-4-3.2-5-3.4-6.6Z', '#ff8a2a', 0.8); },
  (c, C, L) => overalls(c, L, 'stripes'), (c, C, L) => overalls(c, L), (c, C, L) => overalls(c, L, 'purple'),
  (c, C, L) => { overalls(c, L); },
  ...F_JACKETS,
];

// ---------------------------------------------------------------- posing
const ik = (ax, ay, bx, by, l, dir) => { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.01; if (d > l * 1.98) { const k = (l * 1.98) / d; dx *= k; dy *= k; d = l * 1.98; } const h = Math.sqrt(Math.max(0, l * l - (d / 2) ** 2)), mx = ax + dx / 2, my = ay + dy / 2; return [[ax, ay], [mx + (dy / d) * h * dir, my - (dx / d) * h * dir], [ax + dx, ay + dy]]; };
const limb = (c, pts, w, col, hi) => { line(c, pts, INK, w + 1.7); line(c, pts, col, w); if (hi) line(c, pts.map(([x, y]) => [x + w * 0.18, y - 0.1]), hi, w * 0.24); };

function pose(o, t, T) {
  const P = { lean: 0, bob: 0, ff: [2.4, -1.1], bf: [-2.2, -1.1], fh: [3.5, -9.2], bh: [-3.9, -9], fr: 0, br: 0, rot: 0 }, s = Math.sin, k = Math.cos;
  switch (o.anim) {
    case 'walk': { const p = t * 0.24; P.ff = [k(p) * 3.9, -1.1 - Math.max(0, s(p)) * 2.4]; P.bf = [-k(p) * 3.9, -1.1 - Math.max(0, -s(p)) * 2.4]; P.fr = s(p) * -0.35; P.br = s(p) * 0.35; P.fh = [0.8 - k(p) * 3.8, -9.4]; P.bh = [-0.4 + k(p) * 3.8, -9.4]; P.lean = 0.05; P.bob = Math.abs(s(p)) * 0.6; break; }
    case 'run': { const p = t * 0.42; P.ff = [k(p) * 6.6 - 0.6, -1.1 - Math.max(0, s(p)) * 5]; P.bf = [-k(p) * 6.6 - 0.6, -1.1 - Math.max(0, -s(p)) * 5]; P.fr = s(p) * -0.8 + 0.1; P.br = s(p) * 0.8 + 0.1; P.fh = [1.4 - k(p) * 5.6, -11.8 + k(p) * 1.8]; P.bh = [0.4 + k(p) * 5.6, -11.8 - k(p) * 1.8]; P.lean = 0.24; P.bob = Math.abs(s(p)) * 1.5; break; }
    case 'skid': P.ff = [5.4, -1.1]; P.bf = [1.6, -1.1]; P.fr = -0.25; P.lean = -0.3; P.fh = [5.6, -14.6]; P.bh = [-6, -14]; break;
    case 'jump': P.ff = [3.7, -5.4]; P.bf = [-3.7, -2.2]; P.fr = -0.25; P.br = 0.75; P.fh = [7.6, -17]; P.bh = [-6.4, -12.4]; P.lean = 0.08; break;
    case 'fall': P.ff = [3.7, -2.4]; P.bf = [-3, -0.9]; P.fr = -0.35; P.br = 0.4; P.fh = [8, -18.2 + s(T * 0.4) * 0.9]; P.bh = [-7.4, -18 - s(T * 0.4) * 0.9]; break;
    case 'wall': P.ff = [3.6, -4.8]; P.bf = [2.8, -1.4]; P.fr = -0.9; P.br = -0.7; P.fh = [5.2, -18.6]; P.bh = [4.4, -12.6]; P.lean = -0.1; break;
    case 'pound': if (t < 13) { P.ff = [3, -6.6]; P.bf = [0.6, -5.8]; P.fh = [4, -9.6]; P.bh = [2.4, -9]; P.rot = (t / 13) * TAU; } else { P.ff = [1.4, -0.6]; P.bf = [-2.4, -5.4]; P.br = 0.6; P.fh = [4.6, -19.4]; P.bh = [-5, -19]; } break;
    case 'twist': P.ff = [1.6, -2.4]; P.bf = [-1.6, -1.6]; P.fr = 0.5; P.br = 0.5; P.fh = [7.4, -15.6]; P.bh = [-7.4, -15.6]; break;
    case 'bubble': P.ff = [3.2, -3.6 + s(T * 0.1)]; P.bf = [-2.6, -2 - s(T * 0.1)]; P.fr = -0.4; P.br = 0.5; P.fh = [6, -17.4 + s(T * 0.17) * 1.8]; P.bh = [-6, -17 - s(T * 0.17) * 1.8]; break;
    case 'cheer': { const q = s(t * 0.16 + (o.char || 0)); P.bob = Math.abs(q) * 8; P.fh = [7, -21.4 - q]; P.bh = [-6.4, -21 + q]; if (Math.abs(q) > 0.35) { P.ff = [3, -2.8]; P.bf = [-3, -2]; P.br = 0.5; } break; }
    case 'swim': { const p = t * 0.2, q = s(p); P.ff = [1.6 + k(p * 1.5) * 1.6, -0.9 + s(p * 1.5) * 1.5]; P.bf = [-1.4 - k(p * 1.5) * 1.6, -0.9 - s(p * 1.5) * 1.5]; P.fh = [6.6 + q * 1.6, -17 - q * 5]; P.bh = [-6.2 - q * 1.2, -15 - q * 5]; break; }
    case 'dash': P.ff = [0.9, 0.2 + s(T * 0.9) * 1.2]; P.bf = [-1.1, 0.2 - s(T * 0.9) * 1.2]; P.fh = [3.6, -27]; P.bh = [-1.4, -26.4]; break;
    case 'sit': P.ff = [6.4, -4.6]; P.bf = [5.2, -3.8]; P.fh = [9.6, -14.6]; P.bh = [8.4, -14]; P.lean = 0.2; P.bob = -2.4; break;
    case 'surf': P.ff = [5.4, -1.1]; P.bf = [-5.6, -1.1]; P.fh = [9.4, -15.4 + s(T * 0.1) * 1.4]; P.bh = [-9, -15.8 - s(T * 0.1) * 1.4]; P.lean = 0.12; P.bob = -1.2; break;
    default: P.bob = s(T * 0.07 + o.char) * 0.16; P.fh = [3.1, -9.4]; P.bh = o.char % 2 ? [-2, -9.4] : [-4.2, -9.2]; P.rest = 1; // relaxed, one hand by the pocket
  }
  return P;
}

// Poses are written for long limbs; shrink them to these short, stout ones
const squat = (P, real) => { for (const k of ['ff', 'bf']) P[k] = [P[k][0] * 0.86, -1 + (P[k][1] + 1.1) * 0.66]; for (const k of ['fh', 'bh']) P[k] = [P[k][0] * 0.98 + (P[k][0] > 0 ? 0.9 : -0.9), -10.9 + (P[k][1] + 16.2) * 0.82]; if (real) { if (P.rest) { P.fh = [5.7, -7.6]; P.bh = [-5.6, -7.6]; } for (const k of ['fh', 'bh']) P[k][1] -= 2.2; for (const k of ['ff', 'bf']) P[k][1] *= 1.12; } return P; };

export function drawHero(ctx, A, o) {
  const ch = o.char, big = o.power !== 'small' || o.mega, mega = o.mega ? 1.95 : 1, C = CHARS[ch], L = LOOK[ch], t = o.animT || 0, T = A.time, real = !!L.hand, bs = (big ? 1 : 0.62) * (big ? L.h : 1), hs = (big ? 1.02 : 0.76) * (real ? 0.84 : 1);
  const tint = o.star > 0 && (o.star > 110 || (o.star >> 3) % 2) ? TINT[(T >> 2) % 4] : null, P = squat(pose(o, t, T), real), col = (v) => (tint ? mix(v, tint) : v), K = mega > 1 ? 'M' : '', gear = big && o.power === 'smoke' ? 'hat' : big && o.power === 'torch' ? 'gog' : '';
  const over = (c) => { if (tint) { c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.42; c.fillStyle = tint; c.fillRect(-40, -40, 80, 80); } };
  const blink = (o.blink || (T + ch * 37) % 190 < 6), open = ['jump', 'cheer', 'fall', 'bubble', 'twist'].includes(o.anim);
  const head = A.get(`h${ch}${gear}${blink ? 1 : 0}${open ? 1 : 0}${tint || ''}${big ? 1 : 0}${K}`, 30, 30, (c) => { c.translate(15, 16); if (gear === 'hat') { HEADS[ch](c, L, { blink, open, hat: true }); hat(c, C.color); } else { HEADS[ch](c, L, { blink, open }); if (gear) goggles(c); } over(c); }, mega * hs);
  const body = A.get(`b${ch}${tint || ''}${big ? 1 : 0}${K}`, 14, 14, (c) => { c.translate(7, 11); JACKETS[ch](c, C, L); over(c); }, mega * bs);
  if (tint) glow(ctx, o.x, o.y - (big ? 14 : 8) * mega, (big ? 21 : 13) * mega, tint, 0.55);
  ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.face * mega, mega);
  let sx = 1, sy = 1; if (o.squash > 0) { const q = Math.sin((o.squash / 12) * Math.PI) * 0.2; sx += q; sy -= q; } if (o.anim === 'jump') { sy += 0.04; sx -= 0.03; } if (o.anim === 'twist') { sx = Math.cos(t * 0.8); if (Math.abs(sx) < 0.25) sx = 0.25; } ctx.scale(sx, sy);
  if (P.rot) { const m = big ? -11 : -7; ctx.translate(0, m); ctx.rotate(P.rot); ctx.translate(0, -m); }
  ctx.save(); ctx.scale(bs, bs); ctx.translate(0, -P.bob); const hipY = real ? -7 : -5.6, shY = real ? -13.4 : -10.9, LL = real ? 3 : 2.35, AL = real ? 3.2 : 2.95, ca = Math.cos(P.lean), sa = Math.sin(P.lean), up = (x, y) => [x * ca - (y - hipY) * sa, hipY + x * sa + (y - hipY) * ca];
  const leg = (hip, f, r, back) => { const p = ik(hip, hipY, f[0], f[1] - 1, LL, -1); limb(ctx, p, real ? 3.3 : 3.7, col(back ? darker(L.pants) : L.pants)); ctx.save(); ctx.translate(p[2][0], p[2][1] + 1); ctx.rotate(r); if (o.swim) { shape(ctx, 'M-1.9-1.6L1.9-1.6L3.8 6.2C1.4 7.2-1.4 7.2-3.8 6.2Z', back ? darker(C.color) : C.color, 1); line(ctx, [[-0.6, 0], [-1.5, 5.4]], 'rgba(0,0,0,.3)', 0.6); line(ctx, [[0.6, 0], [1.5, 5.4]], 'rgba(0,0,0,.3)', 0.6); ctx.restore(); return; } shape(ctx, 'M-2.6 1.1C-3.4-.6-2.8-2.4-1-2.5C.2-2.6 1-2.2 1.8-1.9C3.8-2 5-.8 4.8 1.1Z', col(back ? darker(L.shoe) : L.shoe), 1); line(ctx, [[-2.4, 1], [4.5, 1]], col('#2b1a12'), 0.8); ell(ctx, 2.9, -0.8, 0.9, 0.45, 'rgba(255,255,255,.4)'); ctx.restore(); };
  const arm = (sh, h, back) => { const a = up(sh, shY + 1.7), b = up(h[0], h[1] + 0.5), p = ik(a[0], a[1], b[0], b[1], AL, -1); limb(ctx, p, real ? 2.7 : 3, col(back ? darker(L.sleeve) : L.sleeve)); const [e, w] = [p[1], p[2]], d = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, ux = (w[0] - e[0]) / d, uy = (w[1] - e[1]) / d; line(ctx, [[w[0] - uy * 1.3, w[1] + ux * 1.3], [w[0] + uy * 1.3, w[1] - ux * 1.3]], INK, 2.4); line(ctx, [[w[0] - uy * 1.3, w[1] + ux * 1.3], [w[0] + uy * 1.3, w[1] - ux * 1.3]], col(L.hand ? L.cuff : '#ffffff'), 1.2); const hr = L.hand ? 1.75 : 2.2; ell(ctx, w[0] + ux * 1.7, w[1] + uy * 1.7, hr, hr * 0.95, col(L.hand ? (back ? L.shade : L.skin) : back ? '#dcd8d4' : '#ffffff'), INK, 0.9); if (L.nail) for (const k of [-0.75, 0, 0.75]) ell(ctx, w[0] + ux * 3 - uy * k, w[1] + uy * 3 + ux * k, 0.42, 0.42, L.nail); };
  const wind = Math.min(1, (o.anim === 'run' ? 0.9 : o.anim === 'walk' ? 0.4 : o.anim === 'fall' ? 0.8 : o.anim === 'jump' ? 0.45 : 0.12)), wob = Math.sin(T * 0.22 + ch) * (0.4 + wind), lift = o.anim === 'fall' || o.anim === 'bubble' ? 5 : 0;
  if (ch === 7) { const n = up(0.7, shY - 0.2), k = hs / bs; ctx.save(); ctx.translate(n[0], n[1] - 5.4 * k); ctx.scale(k, k); swing(ctx, ch, L, wind, lift, wob, col); ctx.restore(); }
  arm(-3.1, P.bh, true);
  if (gear === 'gog') { const [jx, jy] = up(-6.4, -12.4); ctx.save(); ctx.translate(jx, jy); ctx.rotate(P.lean); for (const x of [-1.5, 1]) { rr(ctx, x - 1.3, 0, 2.6, 7, 1.2, lg(ctx, x - 1.3, 0, x + 1.3, 0, '#8a9aa8', '#f4f9fc', '#6b7985'), INK, 0.9); rr(ctx, x - 1, 7, 2, 1.4, 0.3, '#4a5661', INK, 0.6); const f = 2.4 + Math.sin(T * 0.8 + x) * 0.8; poly(ctx, [[x - 0.8, 8.4], [x, 8.4 + f], [x + 0.8, 8.4]], '#4fb4ff'); } ctx.restore(); }
  leg(-1.9, P.bf, P.br, true);
  leg(1.9, P.ff, P.fr, false);
  ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.lean); if (real) ctx.scale(0.94, 1.22); A.put(ctx, body, -7, -11); ctx.restore();
  // Neck and head
  const nk = up(0.7, shY - 0.2); ctx.restore();
  const hx = nk[0] * bs, hy = (nk[1] - P.bob) * bs - 5.4 * hs; ctx.save(); ctx.translate(hx, hy); ctx.rotate(P.lean * 0.4 - (o.swim || 0) * 0.74 + (o.anim === 'idle' ? Math.sin(T * 0.05 + ch) * 0.025 : 0)); ctx.scale(hs, hs); 
  if (ch === 8) swing(ctx, ch, L, wind, lift, wob, col);
  if (ch === 3) { const tail = [[-5, 1.6], [-8 - wind * 2.4, 1.6 - lift * 0.5 + wob * 0.3], [-8.6 - wind * 5, 5 - wind * 4 - lift + wob], [-7 - wind * 7.4, 10 - wind * 8 - lift * 1.6 + wob * 1.6]]; const q = (w, k) => { ctx.strokeStyle = k; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(...tail[0]); ctx.bezierCurveTo(...tail[1], ...tail[2], ...tail[3]); ctx.stroke(); }; q(4.4, INK); q(3, col(L.hair)); ctx.setLineDash([0.9, 1.5]); q(2.6, col('#e07a3a')); ctx.setLineDash([]); ell(ctx, ...tail[3], 1.5, 1.4, col('#2fb35a'), INK, 0.8); }
  A.put(ctx, head, -15, -16); ctx.restore();
  ctx.save(); ctx.scale(bs, bs); ctx.translate(0, -P.bob); arm(3.2, P.fh, false); ctx.restore();
  ctx.restore();
}
const mx = new Map(); function mix(a, b) { const key = a + b; let v = mx.get(key); if (!v) { const p = (h) => (h.length === 4 ? '#' + [...h.slice(1)].map((q) => q + q).join('') : h), x = parseInt(p(a).slice(1), 16), y = parseInt(b.slice(1), 16); v = '#' + [16, 8, 0].map((s) => Math.round(((x >> s) & 255) * 0.58 + ((y >> s) & 255) * 0.42).toString(16).padStart(2, '0')).join(''); mx.set(key, v); } return v; }
const dk = new Map(); function darker(h) { let v = dk.get(h); if (!v) { const n = parseInt(h.slice(1), 16), f = (s) => Math.round(((n >> s) & 255) * 0.68); v = '#' + [16, 8, 0].map((s) => f(s).toString(16).padStart(2, '0')).join(''); dk.set(h, v); } return v; }
// Just the face, for name tags and arrows
export function drawHead(ctx, A, ch, x, y, s) { const e = A.get('face' + ch, 30, 30, (c) => { c.translate(15, 16); HEADS[ch](c, LOOK[ch], {}); }, 1); ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.84, s * 0.84); A.put(ctx, e, -15, -16); ctx.restore(); }
