// The friends: heroes drawn to look like real people, with natural faces instead of the crew's cartoon noses.
import { INK, ell, line, lg, rg } from './art.js';
const TAU = Math.PI * 2;
const shape = (c, d, fill, lw = 1, stroke = INK) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(p); } return p; };
const curve = (c, d, col, lw) => shape(c, d, null, lw, col);
const inside = (c, d, f) => { c.save(); c.clip(new Path2D(d)); f(); c.restore(); };

export const F_LOOK = [
  { skin: '#eeb68c', shade: '#c98459', hair: '#1a1311', sleeve: '#454c4f', cuff: '#33393b', pants: '#2c3a5c', dark: '#1c2640', shoe: '#e9ecef', iris: '#3a2112', hand: 1, h: 1.08 },
  { skin: '#f4caa9', shade: '#d99a77', hair: '#4b3324', streak: '#c79a63', sleeve: '#d8dcda', cuff: '#c2c8c6', pants: '#7f9cc0', dark: '#5a779b', shoe: '#ffffff', iris: '#4a2c17', hand: 1, nail: '#d11f2f', h: 1 },
  { skin: '#efbb96', shade: '#cf8d69', hair: '#3b2a21', streak: '#b98e5e', sleeve: '#232328', cuff: '#17171b', pants: '#3e4c69', dark: '#2a3650', shoe: '#f2a3b8', iris: '#4a2c17', hand: 1, nail: '#c4122a', h: 1 },
  { skin: '#dfa67c', shade: '#b0744d', hair: '#2a1e18', sleeve: '#938d81', cuff: '#7b766b', pants: '#33343a', dark: '#222329', shoe: '#d8d4cb', iris: '#2f1b0f', hand: 1, h: 1.08 },
];

// ---------------------------------------------------------------- faces (looking right, centre 0,0)
const FACE = 'M-5.2-.6C-5.6-5.4-2.8-7.2.6-7.2C4.2-7.2 6.2-5 6.1-1.6C6.3-.4 6.3 1.4 5.9 2.9C5.3 5.4 3.8 7.1 1.7 7.1C-1 7.1-3.4 5.8-4.3 3.2C-4.8 2-5.1.6-5.2-.6Z';
const BALD = 'M-5.7 1.2C-7-.8-7.1-4.2-6-6.3C-4.7-8.8-2.4-9.9.5-9.9C4.2-9.9 6.4-7 6.2-2.8C6.4-.8 6.3 1.4 5.9 2.9C5.3 5.4 3.8 7.1 1.7 7.1C-1 7.1-3.4 5.8-4.3 3.2C-4.8 2.6-5.3 2-5.7 1.2Z';
function face(c, L, blush = 0.3, d = FACE) {
  shape(c, d, L.skin, 1.15);
  inside(c, d, () => { c.fillStyle = lg(c, -6, 0, 3, 0, [0, L.shade], [0.5, 'rgba(255,255,255,0)']); c.globalAlpha = 0.55; c.fillRect(-7, -8, 14, 16); c.globalAlpha = blush; ell(c, -0.7, 2, 1.7, 1.1, '#ff6d5a'); ell(c, 5.3, 1.8, 1.2, 1, '#ff6d5a'); c.globalAlpha = 0.35; ell(c, 2.4, -5, 2.6, 1.1, '#fff'); c.globalAlpha = 1; });
}
function ear(c, L, stud) { shape(c, 'M-3.7-1C-5.3-1.9-6.3-.6-5.9 1C-5.6 2.5-4.6 3-3.7 2.3Z', L.skin, 0.95); curve(c, 'M-4.2-.1C-5-.4-5.3.4-4.9 1.2', L.shade, 0.6); if (stud) { ell(c, -4.7, 2.7, 0.85, 0.85, '#fff', '#8fa6b5', 0.35); ell(c, -4.95, 2.45, 0.3, 0.3, '#dff6ff'); } }
function nose(c, L, w = 1) { curve(c, 'M3.1-1C3.4-.2 4.2.6 4.5 1.2', L.shade, 0.5); c.save(); c.translate(3.5, 1.6); c.scale(w, w); ell(c, 0, 0, 1.5, 0.95, L.skin); c.globalAlpha = 0.35; ell(c, -0.1, 0.35, 1.35, 0.6, L.shade); c.globalAlpha = 1; curve(c, 'M-1.35-.2C-1.55.5-.9.8-.5.6C-.1 1 .7 1 1 .55C1.5.7 1.7.2 1.5-.2', L.shade, 0.55); ell(c, 0.25, -0.3, 0.6, 0.38, 'rgba(255,255,255,.6)'); c.restore(); }
// happy: cheeks push the eyes into smiling slits, as in the photos
function eyes(c, L, o, { lash, happy } = {}) {
  for (const [x, w] of [[0.55, 1.35], [4.3, 1.1]]) {
    if (o.blink || (happy && o.open)) { curve(c, `M${x - w} -.7C${x - w * 0.4} -1.75 ${x + w * 0.4} -1.75 ${x + w} -.7`, INK, 0.85); if (lash) { line(c, [[x - w, -0.7], [x - w - 0.6, -1.1]], INK, 0.55); } continue; }
    const top = happy ? -1.95 : -2.05, d = `M${x - w} -.85C${x - w * 0.5} ${top} ${x + w * 0.5} ${top} ${x + w} -.95C${x + w * 0.5} ${happy ? -0.15 : 0} ${x - w * 0.5} ${happy ? -0.15 : 0} ${x - w} -.85Z`;
    shape(c, d, '#fff', 0.35); inside(c, d, () => { ell(c, x + 0.25, -0.95, 0.72, 0.82, L.iris); ell(c, x + 0.3, -0.95, 0.38, 0.45, '#0d0705'); ell(c, x + 0.05, -1.3, 0.24, 0.24, '#fff'); });
    curve(c, `M${x - w} -.85C${x - w * 0.5} ${top} ${x + w * 0.5} ${top} ${x + w} -.95`, INK, lash ? 0.8 : 0.65); if (lash) { line(c, [[x - w, -0.85], [x - w - 0.75, -1.5]], INK, 0.55); line(c, [[x - w * 0.55, -1.55], [x - w - 0.1, -2.15]], INK, 0.45); }
    if (happy) curve(c, `M${x - w * 0.8} .25C${x - w * 0.3} .6 ${x + w * 0.4} .6 ${x + w * 0.8} .15`, L.shade, 0.4);
  }
}
const brows = (c, col, w, y = 0) => { c.save(); c.translate(0, y); shape(c, `M-1.2-2.75C-.3-3.9 1-4 2-3.3C1.9-2.9 1.8-2.8 1.6-2.7C.7-3.1-.2-3.1-1.2-2.75Z`, col, w, col); shape(c, `M3.2-3.4C4-4 5-3.9 5.7-2.9C4.9-3.2 4.1-3.1 3.4-2.8Z`, col, w, col); c.restore(); };
function grin(c, o, lip, y = 0, k = 1) {
  c.save(); c.translate(2.4, 3.7 + y); c.scale(k * 0.94, k); const d = o.open ? 'M-2.4-.6C-1 .1 1.4.1 2.7-.9C2.8 1.5 1.5 2.7.2 2.7C-1.2 2.7-2.3 1.4-2.4-.6Z' : 'M-2.5-.6C-1 .2 1.5.1 2.8-.9C2.6.9 1.5 1.7.3 1.7C-1.1 1.7-2.2.9-2.5-.6Z';
  shape(c, d, '#7a1b20', 0.95, lip); inside(c, d, () => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-3, -1.2); c.lineTo(3.2, -1.4); c.lineTo(3, 0.35); c.quadraticCurveTo(0.2, 1.35, -2.6, 0.45); c.fill(); for (const x of [-1.6, -0.8, 0, 0.8, 1.6]) line(c, [[x, -0.6], [x, 0.9]], 'rgba(120,110,110,.35)', 0.18); if (o.open) ell(c, 0.2, 2.3, 1.2, 0.7, '#e8656a'); }); shape(c, d, null, 0.35, INK);
  for (const [x, a] of [[-2.9, -0.8], [3.1, -1.1]]) curve(c, `M${x} ${a - 0.4}Q${x + (x < 0 ? -0.4 : 0.4)} ${a} ${x} ${a + 0.5}`, 'rgba(90,40,20,.55)', 0.45); c.restore();
}
const strands = (c, list, col, lw = 0.45) => list.forEach((d) => curve(c, d, col, lw));

export const F_HEADS = [
  // Swept-back black hair, strong brows, full beard, huge grin
  (c, L, o) => {
    face(c, L, 0.22); ear(c, L);
    const beard = 'M-4.5.4L-3.1.2C-3 2-2.7 3-1.7 3.2C-.6 3.1 0 2.4 1 2.45C2 2.4 2.8 2.8 3.5 2.7C4.3 2.7 4.8 2.5 5.4 2.7L6.2 1.6C6.6 4.4 5.6 8.6 1.9 8.6C-2.2 8.6-5 5.2-4.5.4Z'; shape(c, beard, L.hair, 0.95); inside(c, beard, () => { for (let i = 0; i < 22; i++) { const x = -4 + (i % 11) * 0.95, y = 3 + (i % 4) * 1.4; line(c, [[x, y], [x + 0.35, y + 1]], i % 2 ? '#46362e' : '#2d221d', 0.35); } });
    eyes(c, L, o, { happy: true }); brows(c, L.hair, 0.75); nose(c, L, 1.05); grin(c, o, '#b9705f', 0.5, 0.98); curve(c, 'M1.7 6.9Q2.5 7.3 3.3 6.9', L.skin, 0.5);
    if (o.hat) return;
    const hair = 'M-4.6.6C-5.6.2-6.2-2.4-6-4.4C-5.8-8-3.4-10.4.4-10.7C3.8-11.2 7-9.8 7.1-7C7.2-5.6 6.7-4.4 6-3.6C5.9-5 5.4-6 4.2-6.4C2.2-6.9-.4-6.6-1.8-5.6C-3.2-4.4-3.3-2-3.4-.2Z'; shape(c, hair, L.hair, 1.1);
    inside(c, hair, () => strands(c, ['M5.4-6.4C5-8.8 1.6-9.6-2.6-7.8', 'M3.6-6.8C2.6-8.4-.6-8.4-3.6-6.2', 'M1.4-6.8C-.4-7.6-2.8-6.8-4.6-4', 'M6.6-7.2C6-9.4 3-10.2-.4-9.8', 'M-.6-6.4C-2.6-6.4-4.2-4.6-4.9-1.6'], '#54443c', 0.5)); curve(c, 'M5.9-8.4C4.6-9.8 2.6-10.1.8-9.9', 'rgba(255,255,255,.35)', 0.6);
  },
  // Cream cap, long wavy hair with golden streaks, closed-eye smile
  (c, L, o) => {
    face(c, L, 0.4);
    eyes(c, L, o, { lash: true, happy: true }); brows(c, '#4a3020', 0.25, 0.15); nose(c, L, 0.88); grin(c, o, '#d9606a', 0.15, 1);
    // Hair falls in front of the shoulder on this side and peeks out behind the far cheek
    const far = 'M5.6-2.8C6.9-1.4 6.2.6 6.9 2.4C7.8 4 6.6 5.6 7.6 7.4C8.3 9 7.2 10.2 7.6 11.6C6.2 11.2 5.2 9.8 5.7 8C6.2 6.4 5.2 5.2 5.6 3.4C6.1 1.4 5.9-.6 5.6-2.8Z', near = 'M-2.5-4.6C-3.6-2.8-2.5-1-3.2.9C-4 2.8-2.1 4.4-2.6 6.4C-3 8.2-1 9.2-1.5 11.2C-1.7 12.6-.6 13.4-1 14.8C-2.4 14.6-3 15.4-4.4 14.6C-5.6 15.2-7.4 14.4-7.2 12.6C-8.8 11.4-7.4 9.8-8.4 8.2C-9.4 6.4-7.4 5-8.2 3C-9 .6-7.6-3-5.4-4.8Z';
    shape(c, far, L.hair, 0.95); shape(c, near, L.hair, 1.05);
    inside(c, near, () => { strands(c, ['M-5.8-3.2C-7.6-1-5.2 1-6.6 3.2C-7.8 5.2-5.4 6.6-6.6 9C-7.4 11-5.2 12-6 14.2', 'M-4.1-3.2C-5.4-.6-3.4 1.2-4.6 3.4C-5.6 5.4-3.2 6.8-4.2 9C-4.9 11-2.8 12-3.4 14.4'], L.streak, 0.95); strands(c, ['M-6.9-1.4C-8 .4-6.4 1.8-7.3 3.6C-8 5.6-6.4 6.6-7.3 8.6', 'M-4.9-3.4C-6.6-.8-4.3 1.2-5.6 3.4C-6.6 5.4-4.2 6.8-5.3 9.2C-6 11.2-4 12.2-4.7 14.4', 'M-3.2-1.6C-4.3.6-2.6 2.2-3.5 4.2C-4.2 6.2-2 7.4-2.8 9.6C-3.4 11.6-1.6 12.6-2 14.2'], '#7a583c', 0.5); strands(c, ['M-4.6 5C-5.2 6.8-3.4 7.8-4.1 10C-4.5 11.6-3.2 12.6-3.6 14', 'M-6.2 6C-7 7.6-5.6 8.8-6.4 10.8'], '#ecca97', 0.55); });
    inside(c, far, () => strands(c, ['M6.3-.8C6.6 1 6 2.4 6.7 4.2C7.2 6 6.2 7 6.9 9'], L.streak, 0.7));
    if (o.hat) return;
    const cap = 'M-6-2.6C-7.2-8.4-3.2-11.2 1-11C5-10.8 7-7.8 6.7-3.6C4.6-5-1.8-4.8-6-2.6Z'; shape(c, cap, '#eee8db', 1.15); inside(c, cap, () => { c.fillStyle = lg(c, -6, 0, 6, 0, 'rgba(120,100,80,.38)', 'rgba(255,255,255,0)', 'rgba(255,255,255,.25)'); c.fillRect(-8, -12, 16, 12); for (let i = 0; i < 46; i++) ell(c, -6 + ((i * 37) % 125) / 10, -10.6 + ((i * 53) % 78) / 10, 0.13, 0.13, i % 3 ? '#a89c86' : '#7d705c'); curve(c, 'M1.6-11C2.6-9 2.9-7 2.8-4.6', '#c9bfa9', 0.45); curve(c, 'M-2.4-10.4C-3.4-8.4-3.4-6-3-3.8', '#c9bfa9', 0.4); }); ell(c, 1.2, -11, 0.7, 0.45, '#eee8db', INK, 0.6);
    shape(c, 'M-1-4.4C2-5.6 6.2-5.4 8.6-3.4C9.9-2.2 9.6-1.2 8.8-1.3C6.4-3 2.6-3.3-.6-2.7C-1.6-2.8-1.7-3.9-1-4.4Z', '#f6f1e6', 1); curve(c, 'M-.4-3.4C2.8-4.2 6-3.8 8.4-2.4', '#cfc5af', 0.4);
  },
  // Hair pulled back into a streaky ponytail (the tail itself moves), defined brows, sparkling studs
  (c, L, o) => {
    face(c, L, 0.45); eyes(c, L, o, { lash: true, happy: true }); brows(c, '#2b1c15', 0.45); nose(c, L, 0.95); ell(c, 2.55, 1.55, 0.3, 0.3, '#fff', '#9ab', 0.15); grin(c, o, '#d1596a', 0.1, 1.04);
    if (o.hat) { ear(c, L, true); return; }
    const hair = 'M-3.8 1.6C-5.4 1.8-6.8-.4-6.7-3C-6.6-7.4-3-9.4 1-9.2C4.4-9 6.8-7 6.6-3.8C6.6-3 6.4-2.4 6-2C6-4 5.2-5.6 3.4-6.2C1.4-6.4-.8-5.4-2-3.6C-2.8-2.2-3 0-3.8 1.6Z'; shape(c, hair, L.hair, 1.1);
    inside(c, hair, () => { strands(c, ['M3.4-6.4C.6-8.2-3.6-6.8-6-2.4', 'M1.6-6.2C-1-7-4-5-5.9-1', 'M5.4-6C3.4-8.6-1.4-8.8-5-5.6'], L.streak, 0.85); strands(c, ['M2.6-6.5C-.4-7.6-4-5.8-6-1.6', 'M4.6-6.2C1.8-8.4-2.6-7.8-5.6-4.2', 'M0-5.6C-2.4-5.4-4.2-3.4-5-.6'], '#6b4c36', 0.45); strands(c, ['M4.4-7.4C2-8.8-1-8.6-3.4-7.4'], '#dcb987', 0.5); });
    curve(c, 'M5.6-3.8C6.6-2.4 6.6-.6 6.3 1', L.streak, 0.5); curve(c, 'M-2.4-3.2C-2.8-1.4-3-.2-2.8 1.8', '#8a6446', 0.45); ear(c, L, true); ell(c, -6.3, -0.6, 1.1, 1.3, '#17171b', INK, 0.6, 0.3);
  },
  // Short textured crop, thick brows, a big dense dark beard, easy half-smile
  (c, L, o) => {
    face(c, L, 0.16); ear(c, L);
    const beard = 'M-4.6-.2L-3.3-.2C-3.3 1.8-3 3.2-2 3.7C-1 3.6-.5 2.7.7 2.5C1.8 2.3 2.8 2.8 3.5 2.6C4.2 2.4 4.9 2.6 5.4 3L6.3.6C7.2 4.4 6.4 10 2 10.2C-2.8 10.4-5.8 6-4.6-.2Z'; shape(c, beard, '#1d1411', 0.95); inside(c, beard, () => { for (let i = 0; i < 40; i++) { const x = -4.6 + (i % 13) * 0.9, y = 3 + (i % 5) * 1.35; line(c, [[x, y], [x + 0.3, y + 1.1]], i % 3 ? '#33251f' : '#4a382f', 0.36); } });
    eyes(c, L, o); brows(c, '#1d1411', 0.85, 0.2); nose(c, L, 1.1); ell(c, 4.9, 0.7, 0.18, 0.18, '#6b3f28');
    if (o.open) grin(c, o, '#b56a5a', 0.9, 0.86); else { shape(c, 'M.7 4.7C1.8 4.3 2.4 4.6 2.8 4.5C3.4 4.6 4 4.2 4.9 4.4C4.3 5.5 3.4 5.8 2.7 5.7C1.8 5.8 1.1 5.4.7 4.7Z', '#c98272', 0.4); curve(c, 'M.6 4.7C1.8 5 3.6 5.1 5 4.4', '#5b2a22', 0.5); }
    if (o.hat) return;
    const hair = 'M-4.7.2C-5.7-1-6-3.4-5.5-5.4C-4.6-8.4-2-9.8.8-9.7C4-9.6 6.4-8 6.5-5.2C6.5-4.2 6.4-3.2 6.1-2.5C5.9-4.2 5.3-5.3 4-5.6C2-6-.6-5.8-2-5C-3.2-4-3.4-2-3.5-.2Z'; shape(c, hair, L.hair, 1.1);
    inside(c, hair, () => { for (let i = 0; i < 26; i++) { const x = -5 + (i % 13) * 0.9, y = -9 + (i % 4) * 1.15; line(c, [[x, y + 0.8], [x + 0.9, y]], i % 2 ? '#5a463a' : '#46362c', 0.45); } c.fillStyle = 'rgba(223,166,124,.3)'; c.fillRect(-6, -2.6, 3.2, 3); });
  },
];
// Ponytail and long hair swing with the body: [behind the body?, start, colour...]
export function tail(c, ch, L, wind, lift, wob, col) {
  const bez = (a, w, k) => { c.strokeStyle = k; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(...a[0]); c.bezierCurveTo(...a[1], ...a[2], ...a[3]); c.stroke(); };
  if (ch === 8) { const a = [[-6, -0.4], [-9.4 - wind * 2, 0.6 - lift * 0.6 + wob * 0.3], [-9.2 - wind * 4.4, 5.4 - wind * 4 - lift + wob], [-7.4 - wind * 7, 11.4 - wind * 8.4 - lift * 1.7 + wob * 1.7]], s = (d) => a.map(([x, y], i) => [x + d * (i ? 1 : 0.4), y + d * 0.5]); bez(a, 5.2, INK); bez(a, 3.9, col(L.hair)); bez(s(-0.9), 0.95, col(L.streak)); bez(s(0.5), 0.8, col('#8a6446')); bez(s(1.2), 0.7, col('#dcb987')); }
  if (ch === 7) for (const [o, w] of [[0, 6.4], [2.6, 4.6]]) { const a = [[-3.6 + o * 0.4, -1], [-7.6 - wind * 2.4 + o, 3 - lift * 0.5], [-6.4 - wind * 4.6 + o, 7.6 - wind * 3 - lift + wob], [-7 - wind * 6.4 + o, 13 - wind * 6.4 - lift * 1.6 + wob * 1.6]]; bez(a, w, INK); bez(a, w - 1.3, col(L.hair)); bez(a.map(([x, y]) => [x - 1, y]), 1, col(L.streak)); bez(a.map(([x, y]) => [x + 0.8, y]), 0.7, col('#8a6446')); }
}

// ---------------------------------------------------------------- clothes (hip at 0,0; shoulders near y -6)
const BODY = 'M-3.7 1.4C-5.4-.6-5.4-3.6-4.2-5.4C-3.2-7-1.4-7.2.2-7.2C2-7.2 3.8-6.8 4.6-5.2C5.8-3.2 5.6-.4 3.9 1.4C1.6 2.4-1.6 2.4-3.7 1.4Z';
const top = (c, L, draw) => { shape(c, BODY, L.sleeve, 1.3); inside(c, BODY, () => { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-7, -7.5, 3.1, 11); draw(); c.fillStyle = L.pants; c.fillRect(-7, 0.5, 14, 3); c.fillStyle = L.cuff; c.fillRect(-7, -0.6, 14, 1.3); line(c, [[-6, 0.7], [6, 0.7]], INK, 0.5); }); shape(c, BODY, null, 1.1); };
export const F_JACKETS = [
  (c, C, L) => { top(c, L, () => { shape(c, 'M.2-7.4L3.6-7.4L2.7-.2L1.4-.2Z', '#1d2a52', 0.5); c.save(); c.translate(1.9, -3.2); shape(c, 'M-.7-1.2L.6-1.2C1.3-1 1.3.3.6.5L0 .5L0 1.4L-.7 1.4Z', '#c8202f', 0.45, '#fff'); c.restore(); line(c, [[0.1, -7], [1.3, 1]], '#cdd3d6', 0.45); line(c, [[3.7, -7], [2.8, 1]], '#cdd3d6', 0.45); for (const [x, w] of [[-3, 2.5], [3.5, 1.9]]) { shape(c, `M${x} -3.6h${w}v1h-${w}Z`, '#525a5d', 0.45); line(c, [[x + 0.1, -2.5], [x + 0.1, -0.8]], 'rgba(0,0,0,.35)', 0.35); } }); shape(c, 'M-3.2-7.1C-1.6-7.8-.4-7.6.4-6.8L-.6-4.4L-3-5.4Z', '#50585b', 0.8); shape(c, 'M4.7-6.4C4.4-7.4 3.8-7.4 3.4-6.8L3.7-4.7L5-5.4Z', '#50585b', 0.8); },
  (c, C, L) => { top(c, L, () => { for (let i = 0; i < 30; i++) ell(c, -4 + ((i * 29) % 90) / 10, -6.6 + ((i * 47) % 60) / 10, 0.28, 0.12, 'rgba(120,130,130,.35)'); curve(c, 'M-2.4-3.2C-1.8-2-2.2-1.2-1.8-.8', 'rgba(90,100,100,.5)', 0.4); }); curve(c, 'M-1.6-6.9C-.2-5.6 2.4-5.6 3.6-6.7', '#b9bfbd', 1.1); curve(c, 'M-.8-6.8C0-4.6.9-3.6 1.6-3.3C2.4-3.8 2.9-5 3.2-6.6', '#e8b52c', 0.5); ell(c, 1.6, -2.9, 0.75, 0.6, '#ffd34d', '#a8740c', 0.35); },
  (c, C, L) => { top(c, L, () => { for (const [x, r] of [[1.5, 0], [2.4, 1], [3.3, 0], [4.1, 1]]) line(c, [[x, -4.6], [x + (r ? 0.3 : 0), -3.9]], '#ff4f74', 0.5); shape(c, 'M-4.6-3.9C-3.6-5.2-2-4.6-2-3.3C-1.4-2-2.8-1-3.8-1.5C-5-1.4-5.4-3-4.6-3.9Z', '#ff5c86', 0.4, '#7a1836'); curve(c, 'M-4.3-3.2C-3.6-4-2.6-3.6-2.8-2.8C-3-2.2-3.9-2.3-3.7-3', '#a51f48', 0.4); shape(c, 'M-3.2-1.4C-2.2-1.6-1.6-.9-1.3-.3C-2.2-.2-3-.6-3.2-1.4Z', '#2f7d4a', 0.3); }); curve(c, 'M-1.8-6.9C-.2-5.7 2.4-5.7 3.8-6.7', '#3a3a42', 1.2); },
  (c, C, L) => { top(c, L, () => { for (let y = -7; y < 0; y += 0.9) for (let x = -5; x < 6; x += 0.9) ell(c, x + ((y * 10) | 0) % 2 * 0.2, y, 0.2, 0.15, 'rgba(50,46,40,.35)'); shape(c, 'M1.4-5.8C.6-3-1.4-1.8-2.2.4L3.2.4C3-2 2-4 2.6-5.8Z', '#a49e92', 0.35, 'rgba(60,55,48,.6)'); }); shape(c, 'M-4.6-5.4C-4-7.6-1-7.8.6-7.4C2.8-7.8 5-7 5-5.2C4-4 2.6-3.8 1.4-4.6C-.4-3.6-3-4-4.6-5.4Z', '#a19b8f', 0.9); curve(c, 'M-3.4-5.6C-1.4-4.6.4-5 1.4-4.7C2.6-5 3.6-5 4.4-5.6', '#6c675d', 0.45); },
];

// Shmoo. Bald, with a navy velvet yarmulke trimmed in silver, a little stubble and a warm smile. Navy bomber jacket with lime piping over a white tee.
export const SHMOO = {
  look: { skin: '#f0c09a', shade: '#cc8f68', hair: '#3a281e', sleeve: '#27386b', cuff: '#1a2750', pants: '#cdb88f', dark: '#a28d62', shoe: '#ffffff', iris: '#4b3218', hand: 1, h: 1.05 },
  head: (c, L, o) => {
    const head = o.hat ? FACE : BALD; face(c, L, 0.26, head);
    inside(c, head, () => { c.fillStyle = 'rgba(72,52,44,.2)'; c.fill(new Path2D('M-4.4.6C-3.4 1.6-2.6 2.8-1.2 2.9C.2 2.6 1 2.2 2.2 2.4C3.6 2.2 4.6 2.5 6.4 1.4L6 8H-4.6Z')); if (!o.hat) { c.globalAlpha = 0.5; ell(c, 3.2, -7.5, 1.7, 0.85, '#fff', null, 0, 0.35); c.globalAlpha = 0.18; ell(c, 2.4, -6.4, 3.4, 1.9, '#fff'); c.globalAlpha = 1; } }); ear(c, L);
    eyes(c, L, o, { happy: o.open }); brows(c, L.hair, 0.6, 0.05); nose(c, L, 1); grin(c, o, '#b9685a', 0.25, 0.98);
    if (o.hat) return;
    const cap = 'M-6.7-4.7C-7.1-8.2-4.3-11.3-.6-11.3C1.5-11.2 2.8-10.5 3.1-9.3C.2-9.4-4.4-8-6.7-4.7Z'; shape(c, cap, '#22346f', 1.1);
    inside(c, cap, () => { c.fillStyle = lg(c, -6, 0, 3, 0, 'rgba(6,10,40,.5)', 'rgba(255,255,255,0)', 'rgba(150,180,255,.28)'); c.fillRect(-8, -12, 12, 9); curve(c, 'M-1.7-11.4C-3-10-3.7-8.4-3.9-6.8', '#14224f', 0.4); curve(c, 'M-.6-11.4C.1-10.7.5-10-.1-8.7', '#14224f', 0.4); curve(c, 'M-6.6-5.5C-4.3-8.7.2-10.1 3.1-10', '#dfe7f2', 0.8); for (const [x, y] of [[-5.1, -7.2], [-3.3, -8.6], [-1.2, -9.5], [1, -9.95]]) ell(c, x, y, 0.22, 0.22, '#6d83c4'); });
    curve(c, 'M-4.6-9C-3.6-10.2-2.2-10.8-1-10.9', 'rgba(255,255,255,.35)', 0.45);
  },
  jacket: (c, C, L) => { top(c, L, () => { shape(c, 'M-.2-7.4L3.9-7.4L3-.2L1-.2Z', '#f6f7f4', 0.5); curve(c, 'M.4-6.9C1.2-5.9 2.6-5.9 3.4-6.9', '#cfd4d0', 0.5); line(c, [[-0.2, -7], [1, 1]], C.color, 0.7); line(c, [[3.9, -7], [3, 1]], C.color, 0.7); shape(c, 'M-3.6-3.4h2.2v.9h-2.2Z', '#1a2750', 0.4); line(c, [[-4.6, -5], [-4.1, -0.6]], C.color, 0.55); }); shape(c, 'M-3.4-7C-1.8-7.8-.8-7.6 0-6.9L-.5-5.3L-3.1-5.8Z', '#1a2750', 0.8); shape(c, 'M4.9-6.3C4.6-7.4 4.1-7.4 3.7-6.9L3.8-5.4L5-5.6Z', '#1a2750', 0.8); },
};
