// Headless Balloon Battle: four simulated phones and two computer drivers, through the real message path.
import { Host } from '../js/host.js';
import { KartGame } from '../js/kart/kgame.js';
import { KartBot } from '../js/kart/kbot.js';
import { ARENAS } from '../js/kart/arenas.js';
import { KITEMS } from '../js/kart/items.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
let bad = 0; const J = (m) => JSON.parse(JSON.stringify(m));
for (let i = 0; i < ARENAS.length; i++) for (let rep = 0; rep < 4; rep++) {
  const host = new Host('TEST'), gs = [];
  for (let n = 0; n < 4; n++) { const q = []; let link; const g = new KartGame({ send: (m) => q.push([4, J(m)]), sendFast: (m) => q.push([4, J(m)]), sfx() {}, music() {}, buzz() {}, phase() {} }); link = { send: (m) => g.in.push([4, J(m)]), sendFast: (m) => g.in.push([4, J(m)]), close() {} }; g.in = []; g.out = q; g.link = link; host.connect(link); link.onmsg({ k: 'hello', name: 'P' + n, char: n }); g.isHost = false; gs.push(g); }
  host.addBot(); host.addBot(); for (const g of gs) { for (const [, m] of g.in) g.msg(m); g.in = []; } host.openArenas(); host.playKart(i);
  const why = {}, used = {}; let max = 0, f = 0, stuck = 0, lava = 0; const all = host.all.bind(host), fast = host.allFast.bind(host); host.all = (m) => { if (m.k === 'Kf') for (const e of m.f) { if (e[0] === 'h') { const w = typeof e[3] === 'number' ? KITEMS[e[3]].name : e[3]; why[w] = (why[w] || 0) + 1; if (e[3] === 'ember') lava++; } if (e[0] === 'i') used[e[2]] = (used[e[2]] || 0) + 1; } all(m); }; host.allFast = (m) => { max = Math.max(max, JSON.stringify(m).length); fast(m); };
  for (; f < 60 * 200 && !gs.every((g) => g.ended); f++) {
    host.tick(); for (const g of gs) { const run = (q, fn) => { for (const e of q) e[0]--; while (q.length && q[0][0] <= 0) fn(q.shift()[1]); }; run(g.in, (m) => g.msg(m)); run(g.out, (m) => g.link.onmsg(m)); if (!g.active) continue; g.brain ||= new KartBot(g.pid, 0); g.brain.k = g.me; g.step(g.brain.input(g.env), false); if (!Number.isFinite(g.me.x + g.me.y + g.me.z)) throw new Error('NaN'); if (g.t > 0 && !g.over && Math.hypot(g.me.x - g.ox, g.me.z - g.oz) < 0.05 && g.me.spin <= 0) stuck++; g.still = Math.hypot(g.me.x - g.ox, g.me.z - g.oz) < 0.05 && g.me.spin <= 0 && g.t > 0 && !g.over ? (g.still || 0) + 1 : 0; if (g.still === 90 && process.env.DBG) console.log('stuck', g.A.name, 'v', g.me.vx.toFixed(2), g.me.vz.toFixed(2), 'blk', g.me.blocked(g.me.x, g.me.z, g.A), g.me.blocked(g.me.x + g.me.vx / 60, g.me.z, g.A), g.me.blocked(g.me.x, g.me.z + g.me.vz / 60, g.A), 'st', g.me.steer.toFixed(2), 'gr', g.me.ground, 'bonk', g.me.bonk, g.me.x.toFixed(3), g.me.y.toFixed(2), g.me.z.toFixed(1), 'a', g.me.a.toFixed(2), 'sp', g.me.sp.toFixed(1), g.A.at(g.me.x, g.me.z), 'back', g.brain.back, 'goal', g.brain.goal, 'F', g.brain.field[Math.floor(g.me.z / 4) * 22 + Math.floor(g.me.x / 4)], 'ghost', g.me.ghost, 'others', g.others.map((o) => Math.hypot(o.x - g.me.x, o.z - g.me.z).toFixed(1)).join(' ')); g.ox = g.me.x; g.oz = g.me.z; if (g.me.y > 14) throw new Error('flew away'); }
  }
  const e = gs[0].ended; if (!e) bad++; console.log(`${ARENAS[i].name}: ${e ? 'finished' : 'NOT FINISHED'} in ${(f / 60).toFixed(0)}s${e?.time ? ' (time)' : ''}, packet ${max}B, still ${(stuck / f / 4 * 100).toFixed(1)}%, hits ${JSON.stringify(why)}, items ${JSON.stringify(used)}, winner ${e?.res[0].name} ${e?.res.map((r) => r.left + '/' + r.pops).join(' ')}`);
}
process.exit(bad ? 1 : 0);
