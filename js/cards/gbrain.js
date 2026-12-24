// The computer's backgammon. A small network that learned by playing itself (tools/gammontrain.mjs) says how good a position is; the rest just compares.
import { NET } from './gnet.js';
import { turns, winKind, MEN } from './gammon.js';

const HID = NET.hidden, IN = 196, sig = (x) => 1 / (1 + Math.exp(-x)); let W = null, V = null, B = null;
function load() { // one signed byte for each number, with a scale for each hidden unit
  const raw = atob(NET.data), n = (i) => { const c = raw.charCodeAt(i); return c > 127 ? c - 256 : c; }; W = new Float32Array(IN * HID); B = new Float32Array(HID); V = new Float32Array(3 * (HID + 1)); let p = 0; for (let i = 0; i < IN; i++) for (let j = 0; j < HID; j++) W[i * HID + j] = n(p++) * NET.w[j]; for (let j = 0; j < HID; j++) B[j] = NET.b[j]; for (let i = 0; i < V.length; i++) V[i] = NET.v[i];
}
// For whoever just moved, with the other side about to roll: [chance to win, to win a gammon, to lose a gammon]
export function rate(me, op) {
  if (me[0] === MEN) return [1, op[0] ? 0 : 1, 0]; if (!W) load(); const h = Float32Array.from(B), add = (i, v) => { const o = i * HID; for (let j = 0; j < HID; j++) h[j] += v * W[o + j]; };
  [me, op].forEach((q, s) => { const o = s * 98; for (let p = 1; p < 25; p++) { const n = q[p], i = o + (p - 1) * 4; if (n === 1) add(i, 1); else if (n) { add(i + 1, 1); if (n > 2) add(i + 2, 1); if (n > 3) add(i + 3, (n - 3) / 2); } } if (q[25]) add(o + 96, q[25] / 2); if (q[0]) add(o + 97, q[0] / 15); }); for (let j = 0; j < HID; j++) h[j] = sig(h[j]);
  const r = [0, 1, 2].map((k) => { const o = k * (HID + 1); let x = V[o + HID]; for (let j = 0; j < HID; j++) x += V[o + j] * h[j]; return sig(x); }); if (op[0]) r[1] = 0; if (me[0]) r[2] = 0; return r;
}
const worth = (r, gam) => 2 * r[0] - 1 + (gam ? r[1] - r[2] : 0), value = (me, op, gam) => (me[0] === MEN ? (gam ? winKind(op) : 1) : worth(rate(me, op), gam));
const ROLLS = []; for (let a = 1; a < 7; a++) for (let b = a; b < 7; b++) ROLLS.push([a === b ? [a, a, a, a] : [b, a], a === b ? 1 : 2]);
// What's left after the other side answers every roll as well as it can
const ahead = (me, op, gam) => { let s = 0; for (const [d, n] of ROLLS) { const l = turns(op, me, d); let best = -9; for (const q of l) best = Math.max(best, value(q.me, q.op, gam)); if (!l.length) best = value(op, me, gam); s -= n * best; } return s / 36; };

// The whole turn: [[from, die], …]. Level 0 is easy to beat, 1 plays well, 2 also looks at what you could roll next.
export function pick(me, op, dice, level = 1, gam = true) {
  const l = turns(me, op, dice); if (l.length < 2) return l[0]?.path || []; const fuzz = [0.3, 0.05, 0][level], s = l.map((q) => [value(q.me, q.op, gam) + (fuzz ? (Math.random() + Math.random() - 1) * fuzz : 0), q]).sort((a, b) => b[0] - a[0]);
  if (level < 2 || s[0][1].me[0] === MEN) return s[0][1].path; const top = s.filter((q, i) => i < 4 && q[0] > s[0][0] - 0.12); return (top.length < 2 ? s[0] : top.map((q) => [ahead(q[1].me, q[1].op, gam), q[1]]).sort((a, b) => b[0] - a[0])[0])[1].path;
}
// About to roll: how good is it for me? The other side just moved.
export const chance = (me, op) => { const [w, g, l] = rate(op, me); return [1 - w, l, g]; };
export const wantDouble = (me, op, gam) => { const r = chance(me, op); return r[0] > 0.68 && !(gam && r[1] > 0.45); };
export const wantTake = (me, op, gam) => worth(rate(me, op), gam) > -0.54; // the cube is theirs next, which is worth a little
