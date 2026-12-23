// Bugs that were found once and must never come back. Each check recreates the situation on a real Host with pretend phones.
import { Host } from '../js/host.js';
import { VERSION } from '../js/version.js';
import { unpackPlayer } from '../js/wire.js';
import { Kart, clampA } from '../js/kart/kart.js';
import { ARENAS } from '../js/kart/arenas.js';
globalThis.localStorage = { getItem: () => null, setItem() {} };
let bad = 0; const ok = (what, pass, more = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${what}${pass ? '' : ' ' + more}`); };
const phone = (host, uid, extra = {}) => { const got = [], l = { got, send: (m) => got.push(m), sendFast() {}, close() { l.closed = true; l.onclose(); } }; host.connect(l); l.onmsg({ k: 'hello', name: uid, uid, v: VERSION, ...extra }); return l; };
const room = (n) => { const h = new Host('TEST'); return [h, Array.from({ length: n }, (_, i) => phone(h, 'u' + i))]; };
const run = (h, s) => { for (let i = 0; i < s * 60; i++) h.tick(); };

{ const [h] = room(2); h.openMap(); h.play(); run(h, 1); h.world.S?.onGoal?.(0, 5); if (h.last < 0) h.session().onGoal(0, 5); run(h, 23); ok('a level ends when the last-call countdown runs out', h.phase === 'results' && h.progress.unlocked === 2, `phase ${h.phase} last ${h.last}`); }
{ const [h] = room(2); h.openMap(); h.play(); h.slots.get(1).stats.score = 700; const l = phone(h, 'u1'); ok('rejoining a level keeps your place and score', h.slots.size === 2 && h.slots.get(1).link === l && h.slots.get(1).stats.score === 700); }
{ const [h, ls] = room(2); h.openMap(); h.play(); h.slots.get(1).stats.score = 700; ls[1].close(); phone(h, 'u1'); ok('so does coming back after being dropped', h.slots.size === 2 && [...h.slots.values()][1].stats.score === 700); }
{ const [h] = room(2); h.openArenas(); h.playKart(0); run(h, 5); h.km.ks.get(1).bal = 1; phone(h, 'u1'); run(h, 2); ok('rejoining a battle does not end it or refill balloons', h.phase === 'kart' && !h.km.over && h.km.ks.get(1).bal === 1); }
{ const [h, ls] = room(3); h.openArenas(); h.playKart(0); run(h, 5); Object.assign(h.km.ks.get(2), { bal: 0, ghost: true }); ls[2].close(); phone(h, 'u2'); const q = [...h.km.ks.values()].find((k) => k.name === 'u2'); ok('a player who is out stays out after rejoining', q && q.ghost && q.bal === 0); }
{ const [h] = room(1); for (let i = 0; i < 5; i++) h.addBot(); h.openArenas(); h.playKart(0); for (const q of [...h.km.ks.values()].slice(1, 5)) Object.assign(q, { ghost: true, bal: 0 }); const last = [...h.slots.values()].filter((s) => s.bot); h.km.ks.get(last[0].pid).ghost = false; for (const s of last.slice(1)) Object.assign(h.km.ks.get(s.pid), { ghost: true, bal: 0 }); phone(h, 'new'); ok('a friend taking a computer\'s seat does not end the battle', h.phase === 'kart' && !h.km.over && h.slots.size === 6); }
{ const [h] = room(1); h.openMap(); h.play(); h.lives = 0; h.quit(); ok('quitting after game over gives fresh lives', h.lives === 5); }
{ const [h] = room(1); const l = phone(h, 'x', { v: 'other' }); ok('a phone with a different version is told, not let in', h.slots.size === 1 && l.got[0]?.k === 'old'); }
{ const k = new Kart(1, 1); k.reset(40, 40, 0); k.touch({ A: ARENAS[0], boxes: [], shots: [], others: [{ pid: 2, x: 41, y: k.y, z: 40, star: 10, ram: 0 }], emit: () => { k.inv = 165; }, sfx() {}, fx() {} }); ok('computer karts keep their full protection after a hit', k.inv === 165, String(k.inv)); }
ok('silly angles cannot freeze the game', Math.abs(clampA(1e17)) <= Math.PI && Math.abs(clampA(-7) - (-7 + 2 * Math.PI)) < 1e-9);
ok('broken messages are ignored', unpackPlayer([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, null]) === null);
process.exit(bad ? 1 : 0);
