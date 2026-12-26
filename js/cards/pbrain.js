// The computer players in Pusoy: how each level sets its 13 cards. None of them ever looks at anybody else's cards.
// 0 Easy: the best five go on the bottom, the next best in the middle, and the top gets what's left. That's how most people start out.
// 1 Normal: weighs all three lines against each other (arrange, in poker.js).
// 2 Hard: also counts how many are playing, what each line pays, and the sweep pot, and picks what should win the most money.
import { worth, arrange, isStraightFlush } from './poker.js';

const picks = (n, k) => { const out = []; for (let m = 0; m < 1 << n; m++) { let c = 0; for (let q = m; q; q &= q - 1) c++; if (c === k) out.push(m); } return out; }, FIVE = picks(13, 5), THREE = picks(13, 3), REST = picks(8, 5), ALL = 8191;
// What well-set hands look like on the top, the middle and the bottom: 160 steps from the worst to the best, counted over 28,000 hands (the numbers come from worth, in base 36)
const SEEN = [
  '6tb9 91v9 a7pi b860 bft0 bja0 cbei cgm0 cjqi cmc9 corr dbii degr djbr dlxi dmmi dovr dpkr drnr ds6i du39 dum0 dv4r eer0 ehcr ejyi eme0 emwr ep60 epor errr esai esn0 eujr ev2i ewt0 ex5i exo9 ey0r ezer ezr9 f0a0 f0mi f0z0 fhn0 fk8r fmui fn70 fpmi fpz0 fs20 fskr fsx9 fuu0 fvcr fvj0 fxfr fxs9 fy4r fyh9 g01i g0e0 g0qi g0wr g199 g2n9 g2zr g3c9 g3or g3v0 g52r g5f9 g5li g5y0 g6ai g6gr g6t9 joc0 ku00 lmn9 mcor n04i nd59 nkyi o0l0 o8e9 og7i oit9 oo0r ot89 p3n9 p8ur pe29 plvi poh9 ptor pwai q6pi q9b9 qeir qjq9 qmc0 qrji qu59 qwr0 qzcr r9rr rez9 rhl0 rmsi rpe9 rx7i rzt9 s2f0 s50r sffr si1i sn90 spur ssgi sv29 t2vi t2vi t5h9 tfw9 tii0 tnpi tqb9 tsx0 tvir ty4i u0q9 u3c0 u8ji ub59 uiyi ulk9 uo60 uqrr utdi uvz9 uyl0 v16r v3si v6e9 v900 ve7i vm0r vomi vr89 vtu0 vwfr w1n9 w490 w6ur w6ur w9gi wc29 weo0 1jc6r',
  'escn fvqz g3rs k4oc lap9 mjb3 nloc ojcu osf3 pn5c pvj0 qmvl qveo r0f3 rkx0 rswx s0cu s3bi s719 sqx3 sw5f sz9i t4i9 t740 ta79 tr7c twfo tzd3 u1zo u4lf u9gf uah3 ucm6 udio uwiu uzhx v29i v4p0 v5ef v7n9 v883 vag3 vexc vftf vgbr vwzc vzxl w2pl w4z9 w5nu w7xi w8h3 wak3 wb3o wd50 wdp0 wf7l wg9i wgti 100j0 113l9 115o9 126ni 12930 12bii 139ji 13c59 13ekr 13h6i 14cfi 14g2r 14ioi 14la9 14n70 15gvr 15ju0 15n4r 15q99 15t19 16jy0 16n2i 16qw0 16uj9 16yp9 17n6i 17qb0 17uh0 17z5r 18nai 18q2i 18tpr 18xpi 1944r 19qcr 19th9 19ws0 1a1gr 1a9g9 1au40 1aymi 1b4j0 1bxir 1favi 1fori 1g19i 1gr4r 1h2f0 1hupr 1ik29 1j2t9 1jv40 1k8tr 1l5n0 1lya9 1mgii 1nct0 1oc80 1pali 1qavr 1rb60 1sjyi 1yj29 1yj29 1yj29 1yj29 1zm4i 1zm4i 1zm4i 20p6r 20p6r 20p6r 21s90 21s90 21s90 21s90 22vb9 22vb9 23ydi 23ydi 23ydi 251fr 251fr 264i0 264i0 277k9 277k9 277k9 28ami 28ami 2jrdb 2lrqb 2m2i9 2n0j8 2n64w 2o32b 2obf7 2oej8 2pc9j 2pk1g 2wo89',
  'w4z9 115i0 12c19 13f3i 14eor 15ea0 15l80 16j2r 16ssr 17np9 180di 18uxi 19vk9 1aua9 1pil0 1yj29 1yj29 1zm4i 1zm4i 1zm4i 1zm4i 20p6r 20p6r 20p6r 21s90 21s90 21s90 22vb9 22vb9 22vb9 23ydi 23ydi 23ydi 23ydi 251fr 251fr 251fr 264i0 264i0 264i0 264i0 277k9 277k9 277k9 277k9 277k9 28ami 28ami 28ami 28ami 2ifxt 2joe8 2jrdb 2ku1t 2kwun 2kx7n 2lx4i 2lzww 2m0ab 2m2pc 2m31t 2mxqt 2n0jn 2n35e 2n57k 2n5xe 2n64j 2n8db 2n8oz 2n8vn 2nxut 2o3et 2o5ub 2o6dh 2o8mr 2o903 2o96t 2obeq 2obm8 2obsx 2obz7 2oe0h 2oe80 2oeer 2oelc 2oer7 2p3it 2p6h2 2p8x0 2p9ad 2pbiq 2pc1h 2pc8m 2pear 2peo2 2peuq 2pf0l 2pgpt 2ph3n 2phfo 2phlw 2phrr 2phtu 2pjip 2pjvn 2pk2a 2pk8k 2pkdy 2pkg0 2pkl3 2pkmn 2s460 2s9di 2sjsi 2t789 2tcfr 2ts29 2u7or 2ufi0 2usir 2var0 2vik9 2vsz9 2wdt9 2wj0r 2wtfr 2xe9r 2xm30 2xwi0 2yhc0 2ymji 2yucr 2zke9 2zn00 2zs7i 3000r 30ngi 30so0 310h9 31ipi 31t4i 31yc0 32659 32tl0 32ysi 33400 33bt9 33wn9 341ur 34729 34hh9 34zpi 354x0 35a4i 35kji 3a77i 3dqt9 3hku0 3kwmi 3vz29'].map((t) => t.split(' ').map((v) => parseInt(v, 36)));
// The chance that this beats one other player on line k
export function beat(k, v) { const l = SEEN[k]; let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m] < v) a = m + 1; else b = m; } let e = a; while (e < l.length && l[e] === v) e++; return (a + (e - a) / 2 + 0.25) / (l.length + 0.5); }

const at = (h, m) => h.filter((_, i) => m & (1 << i));
export function arrangeEasy(h) {
  const best = (l, k) => { let top = -1, w = 0; for (const m of picks5(l.length)) { const v = worth(at(l, m)); if (v > top) { top = v; w = m; } } return [at(l, w), l.filter((_, i) => !(w & (1 << i)))][k]; }, b = best(h, 0), left = h.filter((c) => !b.includes(c)), m = best(left, 0); return [left.filter((c) => !m.includes(c)), m, b];
}
const picks5 = (n) => (n === 13 ? FIVE : REST);

// g: { n: how many are playing, vals: what each line pays, pot: what's in the sweep pot }
export function arrangeHard(h, g = {}) {
  const n = Math.max(2, g.n || 4), vals = g.vals || [1, 1, 1], all = vals[0] + vals[1] + vals[2], pot = g.pot || 0, V = new Float64Array(8192), P1 = new Float64Array(8192), P2 = new Float64Array(8192), P0 = new Float64Array(8192), E1 = new Float64Array(8192), E2 = new Float64Array(8192), E0 = new Float64Array(8192), pay = (k, p, sf) => vals[k] * (n * p - 1) + (sf ? (pot / 2) * p : 0);
  for (const m of FIVE) { const c = at(h, m), v = worth(c), sf = pot > 0 && isStraightFlush(c); V[m] = v; P1[m] = beat(1, v) ** (n - 1); P2[m] = beat(2, v) ** (n - 1); E1[m] = pay(1, P1[m], sf); E2[m] = pay(2, P2[m], sf); } for (const m of THREE) { V[m] = worth(at(h, m)); P0[m] = beat(0, V[m]) ** (n - 1); E0[m] = pay(0, P0[m], false); }
  // Winning all three pays double and takes the pot. Good cards come together, so that happens a bit more often than the three chances multiplied.
  const extra = (all * (n - 1) + pot) * 1.15; let top = -1e18, w = null; for (const b of FIVE) { const left = ALL & ~b, pos = []; for (let i = 0; i < 13; i++) if (left & (1 << i)) pos.push(1 << i); for (const q of REST) { let m = 0; for (let i = 0; i < 8; i++) if (q & (1 << i)) m |= pos[i]; if (V[m] > V[b]) continue; const t = left & ~m; if (V[t] > V[m]) continue; const e = E0[t] + E1[m] + E2[b] + extra * P0[t] * P1[m] * P2[b] + V[b] * 1e-9 + V[m] * 1e-9 + V[t] * 1e-9; if (e > top) { top = e; w = [t, m, b]; } } }
  return w.map((m) => at(h, m));
}
// Doubling. What a set hand should win on an average hand, counted in lines: 1 is what one line pays.
export function hope(l, g = {}) { const n = Math.max(2, g.n || 4), v = g.vals || [1, 1, 1], all = v[0] + v[1] + v[2] || 1, p = l.map((c, k) => beat(k, worth(c)) ** (n - 1)); return (3 / all) * p.reduce((a, q, k) => a + v[k] * (n * q - 1), 0) + 3 * (n - 1) * 1.15 * p[0] * p[1] * p[2]; }
// How good a hand has to be to double, or to stay in when somebody else did. Easy hardly ever doubles and stays in with too much. Hard bluffs
// now and then, and notices who doubles all the time: often is how many of that player's hands they doubled, 0 to 1. Everybody can see that.
export const wantDouble = (level, h, rnd = Math.random) => (level <= 0 ? h > 3.4 || rnd() < 0.02 : level === 1 ? h > 2.3 : h > 1.9 || (h < 0 && rnd() < 0.05));
export const wantTake = (level, h, often = 0.2) => (level <= 0 ? h > -0.6 : level === 1 ? h > 0.6 : h > 1.5 - 2 * Math.max(0, Math.min(1, (often - 0.15) / 0.7)));
export const setHand = (level, h, g) => (level <= 0 ? arrangeEasy(h) : level === 1 ? arrange(h) : arrangeHard(h, g));
