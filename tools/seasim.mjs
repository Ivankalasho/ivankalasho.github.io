// Headless ocean run: computer players swim the whole sea through the real host and message path, so we know it can be finished and how long it takes.
//   node tools/seasim.mjs [players] [elim bubbles] [first zone - 1] [last zone]
import { Host } from '../js/host.js';
import { SeaGame } from '../js/ocean/ogame.js';
import { SeaBot } from '../js/ocean/obot.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const N = +process.argv[2] || 4, left = +process.argv[3] || 0, from = +process.argv[4] || 0, to = +process.argv[5] || 99, // start at zone from+1, stop after zone to
   host = new Host('TEST'), games = [], clone = (m) => JSON.parse(JSON.stringify(m)); let maxB = 0, maxR = 0;
for (let n = 0; n < N; n++) {
  const g = new SeaGame({ send: (m) => link.onmsg(clone(m)), sendFast: (m) => link.onmsg(clone(m)), sfx() {}, music() {}, buzz() {}, phase() {} });
  const link = { send: (m) => { maxR = Math.max(maxR, JSON.stringify(m).length); g.msg(clone(m)); }, sendFast: (m) => { maxB = Math.max(maxB, JSON.stringify(m).length); g.msg(clone(m)); }, close() {} };
  host.connect(link); link.onmsg({ k: 'hello', name: 'P' + n, char: n }); g.isHost = n === 0; games.push(g); g.brain = new SeaBot(n, n, { solo: true });
}
if (N === 1) host.addBot();
host.openMap(); host.select(6); host.play({ elim: left > 0, left: left || 1 }); if (from) { host.begin(from, null); }
let f = 0, runs = host.run, wipes = 0, zone = -1, zt = 0; const log = [], max = 60 * 60 * +(process.env.MIN || 25); const t0 = Date.now(), stuck = { x: 0, t: 0 };
for (; f < max && host.phase === 'play' && Date.now() - t0 < 55000 && zone < to; f++) {
  host.tick(); if (host.run !== runs) { wipes++; runs = host.run; host.lives = Math.max(host.lives, 3); }
  for (const g of games) if (g.active) { g.brain.p = g.me; g.step(g.brain.input(g.env, [])); if (!Number.isFinite(g.me.x + g.me.y + g.me.vx)) throw new Error('NaN position'); if (g.L.blocked(g.me.x, g.me.y, 2) && g.me.state === 'play') (g.inRock = (g.inRock || 0) + 1); }
  const lead = games.reduce((a, g) => Math.max(a, g.me?.x || 0), 0), z = games[0].L ? games[0].L.zoneAt(lead).i : 0; if (z > zone) { if (zone >= 0) log.push(`${zone + 1}:${((f - zt) / 60).toFixed(0)}s`); zone = z; zt = f; }
  if (lead > stuck.x + 60) { stuck.x = lead; stuck.t = f; } else if (f - stuck.t === 60 * 60) { log.push(`STUCK 60s at ${zone + 1}+${(lead - games[0].def.zones[zone].x0) | 0} ${games.map((g) => `${g.me.state}@${g.me.x | 0},${g.me.y | 0} b${g.me.bubbleT}`)} bots ${[...host.slots.values()].filter((s) => s.bot).map((s) => `${s.ps.state}@${s.ps.x | 0},${s.ps.y | 0}`)}`); }
}
log.push(`${zone + 1}:${((f - zt) / 60).toFixed(0)}s`); const e = games[0].ended || (zone >= to && { res: [] }); console.log(`${N} players${left ? ', elimination ' + left : ''}: ${e ? 'finished' : 'NOT finished'} at ${(f / 3600).toFixed(1)} min, wipes ${wipes}, fast packet ${maxB}B, biggest message ${maxR}B, frames in rock ${games.map((g) => g.inRock || 0)}\n  zones ${log.join(' ')}`); if (e) console.log('  ' + e.res.map((r) => `${r.name}:${r.score}/${r.coins}c/${r.kills}k/${r.rescues}r/${r.bubbles}b${e.elim ? '/left' + r.left : ''}`).join(' ')); process.exit(e ? 0 : 1);
