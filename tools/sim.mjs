// Headless playthrough: a host with six computer players runs each island level for real, enemies and all. ELIM=3 plays elimination with 3 bubbles each. (The ocean has tools/seasim.mjs.)
import { Host } from '../js/host.js';
import { SeaGame as Game } from '../js/ocean/ogame.js';
import { LEVELS, LAND } from '../js/levels.js';
import { Bot } from '../js/bot.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const only = process.argv[2] ? [+process.argv[2] - 1] : LEVELS.slice(0, LAND).map((_, i) => i), ELIM = +process.env.ELIM || 0;
let bad = 0;
for (const lvl of only) {
  const host = new Host('TEST'); host.progress.unlocked = 6;
  const games = [];
  for (let n = 0; n < 4; n++) { // four "phones", each driven by the bot brain through the real message path
    const g = new Game({ send: (m) => link.onmsg(JSON.parse(JSON.stringify(m))), sendFast: (m) => link.onmsg(JSON.parse(JSON.stringify(m))), sfx() {}, music() {}, buzz() {}, phase() {} });
    const link = { send: (m) => g.msg(JSON.parse(JSON.stringify(m))), sendFast: (m) => g.msg(JSON.parse(JSON.stringify(m))), close() {} };
    host.connect(link); link.onmsg({ k: 'hello', name: 'P' + n, char: n }); g.isHost = n === 0; games.push(g);
    g.brain = new Bot(n, n, { solo: true });
  }
  host.addBot(); host.addBot();
  host.openMap(); host.select(lvl); host.play({ elim: ELIM > 0, left: ELIM || 1 });
  let maxBytes = 0, wipes = 0, f = 0, runs = host.run;
  const orig = host.allFast.bind(host); host.allFast = (m) => { maxBytes = Math.max(maxBytes, JSON.stringify(m).length); orig(m); };
  for (; f < 60 * 240 && host.phase === 'play'; f++) {
    host.tick(); if (host.run !== runs) { wipes++; runs = host.run; host.lives = Math.max(host.lives, 3); }
    for (const g of games) if (g.active) { const env = { L: g.L, t: g.t, enemies: g.enemies, items: g.items, others: g.others, elim: g.elim }; g.brain.p = g.me; g.step(g.brain.input(env, [])); if (!Number.isFinite(g.me.x + g.me.y)) throw new Error('NaN position'); }
  }
  const e = games[0].ended;
  if (!e) bad++;
  console.log(`${lvl + 1} ${LEVELS[lvl].name}: ${e ? 'finished' : 'NOT finished'} in ${(f / 60).toFixed(0)}s, wipes ${wipes}, biggest packet ${maxBytes}B, furthest ${Math.max(...games.map((g) => Math.round((g.me?.x || 0) / 16)))}` + (e ? ' | ' + e.res.map((r) => `${r.name}:${r.score}/${r.coins}c/${r.kills}k/${r.rescues}r/${r.bubbles}b${ELIM ? '/left' + r.left : ''}`).join(' ') : ''));
}
process.exit(bad ? 1 : 0);
