// Bugs that were found once and must never come back. Each check recreates the situation on a real Host with pretend phones.
import { Host } from '../js/host.js';
import { VERSION } from '../js/version.js';
import { unpackPlayer, packPlayer } from '../js/wire.js';
import { unpack2, Diver } from '../js/ocean/diver.js';
import { OCEAN } from '../js/levels.js';
import { Kart, clampA } from '../js/kart/kart.js';
import { ARENAS, CELL, N } from '../js/kart/arenas.js';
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
{ const D = { '>': [1, 0], '<': [-1, 0], v: [0, 1], '^': [0, -1] }, env = (A) => ({ A, go: true, others: [], boxes: [], shots: [], emit() {}, sfx() {}, fx() {} }); let n = 0, up = 0, worst = 0;
  for (const A of ARENAS) {
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const d = D[A.cell(x, z)]; if (!d || '<>^v#1Oj~'.includes(A.cell(x - d[0], z - d[1]))) continue; const k = new Kart(1, 0); k.reset((x + 0.5 - d[0] * 1.2) * CELL, (z + 0.5 - d[1] * 1.2) * CELL, Math.atan2(d[0], d[1])); k.sp = 18; let top = 0; for (let i = 0; i < 90; i++) { k.step({ steer: 0 }, env(A)); top = Math.max(top, k.y); } n++; if (top > 2.4 && top < 4) up++; }
    for (let i = 0; i < 30; i++) { const k = new Kart(1, 0), s = A.spawns[i % 6]; k.help = true; k.reset(s[0], s[1], i * 0.7); for (let f = 0, run = 0; f < 600; f++) { k.step({ steer: 0 }, env(A)); if (f > 60) { run = Math.hypot(k.vx, k.vz) < 5 ? run + 1 : 0; worst = Math.max(worst, run); } } }
  }
  ok('karts can drive up every ramp', n > 40 && up === n, `${up} of ${n}`); ok('a kart left alone never gets stuck on a wall', worst < 60, `${worst} frames`); }
{ const k = new Kart(1, 1); k.reset(40, 40, 0); k.touch({ A: ARENAS[0], boxes: [], shots: [], others: [{ pid: 2, x: 41, y: k.y, z: 40, star: 10, ram: 0 }], emit: () => { k.inv = 165; }, sfx() {}, fx() {} }); ok('computer karts keep their full protection after a hit', k.inv === 165, String(k.inv)); }
ok('silly angles cannot freeze the game', Math.abs(clampA(1e17)) <= Math.PI && Math.abs(clampA(-7) - (-7 + 2 * Math.PI)) < 1e-9);
ok('broken messages are ignored', unpackPlayer([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, null]) === null);
// Elimination: bubbles are lives, and the last one floating wins
const out = (h, pid) => { h.slots.get(pid).ps.state = 'out'; }, elim = (n, left, lvl = 0) => { const [h, ls] = room(n); h.openMap(); h.select(lvl); h.play({ elim: true, left }); return [h, ls]; };
for (const lvl of [0, OCEAN]) {
  const w = lvl ? 'ocean' : 'island'; { const [h, ls] = elim(3, 4, lvl); const st = ls[1].got.filter((m) => m.k === 'start').pop(); ok(`${w} elimination gives everyone the bubbles the host picked`, st.elim === true && st.left === 4 && h.slots.get(2).left === 4); out(h, 0); run(h, 1); const live = h.phase === 'play'; out(h, 2); run(h, 4); const e = ls[1].got.find((m) => m.k === 'end'); ok(`${w} elimination ends with the last one floating as the winner`, live && e?.elim && e.res.map((r) => r.pid).join() === '1,2,0' && e.res[0].wins === 1, JSON.stringify(e?.res?.map((r) => r.pid))); h.again(); ok(`${w} elimination can go straight to another round`, h.phase === 'play' && [...h.slots.values()].every((s) => s.left === 4 && s.ps.state === 'play')); }
  { const [h, ls] = elim(3, 3, lvl); h.slots.get(1).left = 1; ls[1].close(); let l = phone(h, 'u1'), st = l.got.filter((m) => m.k === 'start').pop(); const kept = st?.left === 1; out(h, 1); run(h, 0.2); h.slots.get(1).left = 0; l.close(); l = phone(h, 'u1'); st = l.got.filter((m) => m.k === 'start').pop(); ok(`${w} elimination: leaving and rejoining does not refill bubbles`, kept && st?.left === 0, JSON.stringify([kept, st?.left])); const n = phone(h, 'newbie'); ok(`${w} elimination: someone who joins late watches until the next round`, n.got.filter((m) => m.k === 'start').pop()?.left === 0); }
}
{ const [h] = room(1); h.openMap(); h.select(OCEAN); ok('the ocean is open from the start', h.sel === OCEAN); h.select(3); ok('locked island stops stay locked', h.sel === OCEAN); h.play({ elim: false }); run(h, 1); h.session().onGoal(0, 0); run(h, 4); ok('finishing the ocean does not unlock island stops', h.phase === 'results' && h.progress.unlocked === 1, h.phase + h.progress.unlocked); }
{ const [h, ls] = room(2); h.openMap(); h.select(OCEAN); h.play({ elim: false }); h.world.L.pearls[0] = 1; h.world.L.open.add(0); h.world.cp = 3; ls[1].close(); const l = phone(h, 'u1'), st = l.got.filter((m) => m.k === 'start').pop(); const { SeaWorld } = await import('../js/ocean/oworld.js'), { SeaLevel, seaDef } = await import('../js/ocean/omap.js'), L = new SeaLevel(seaDef()); SeaWorld.unpack(L, st.d); ok('rejoining the ocean keeps opened gates, pearls and the checkpoint', L.pearls[0] === 1 && L.open.has(0) && st.cp === 3); }
{ const d = new Diver(1, 6); d.reset(100, 300); d.grant(3, { sfx() {}, fx() {}, L: null, toast() {} }); d.shots = [{ id: 1, k: 4, x: 120, y: 300, vx: 5, vy: 0 }]; const u = unpackPlayer(JSON.parse(JSON.stringify(packPlayer(d))), unpack2); ok('cars and shots survive the trip between phones', u && u.ride === 3 && u.shots.length === 1 && u.shots[0].k === 4); const j = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, null, 0, 'junk']; let safe = true; try { unpackPlayer(j, unpack2); unpackPlayer([1, 5, 5, 0, 0, 0, 0, 0, 0, 0, [], 0, [null, {}, 'x', [[1]]]], unpack2); } catch { safe = false; } ok('broken ocean messages are ignored', safe); }
process.exit(bad ? 1 : 0);
