// Flood the map by really walking it: finds every spot people can reach, and how, and checks nobody can get stuck or fall out
// node walk.mjs [map number] [where to write]
import { newBody, move, TALL, SEA } from '../../js/gun/gmove.js';
import { world } from '../../js/gun/maps.js';
import { writeFileSync } from 'node:fs';
const MAP = +(process.argv[2] || 0), W = world(MAP), SPAWNS = W.spawns, G = 1.25, key = (i, j, y) => i + ',' + j + ',' + Math.round(y / 0.7), nodes = [], at = new Map(), t0 = Date.now();
const stand = (x, z, y) => { const g = W.floor(x, z, y); return g > y - 0.6 && W.roof(x, z, g + 0.9) > g + TALL ? g : null; };
const free = (x, y, z) => { const p = { x, y, z }; W.push(p, TALL, 0.46); return Math.hypot(p.x - x, p.z - z) < 0.03; };
const node = (i, j, y) => { for (const d of [0, 1, -1]) { const n = at.get(i + ',' + j + ',' + (Math.round(y / 0.7) + d)); if (n !== undefined && Math.abs(nodes[n].y - y) < 0.6) return n; } const n = nodes.length; nodes.push({ i, j, x: i * G, z: j * G, y, e: [] }); at.set(key(i, j, y), n); return n; };
const bad = []; for (const [k, [x, y, z]] of SPAWNS.entries()) { const g = W.floor(x, z, y + 0.1); if (Math.abs(g - y) > 0.05 || !free(x, y, z) || W.roof(x, z, y + 0.9) < y + TALL) bad.push(`spawn ${k} ${x},${y},${z} floor ${g.toFixed(2)} free ${free(x, y, z)} roof ${W.roof(x, z, y + 0.9).toFixed(1)}`); }
const Q = []; const [sx, sy, sz] = SPAWNS[4]; const s0 = node(Math.round(sx / G), Math.round(sz / G), sy); Q.push(s0); let wet = 0;
const D = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
while (Q.length) {
  const a = nodes[Q.shift()];
  for (const [k, [di, dj]] of D.entries()) for (const jump of [0, 1]) {
    const tx = (a.i + di) * G, tz = (a.j + dj) * G, p = newBody(a.x, a.y, a.z, Math.atan2(-(tx - a.x), -(tz - a.z))); let ok = false, low = false; 
    for (let t = 0; t < 70; t++) { const d = Math.hypot(tx - p.x, tz - p.z); if (d < 0.16) { p.vx *= 0.3; p.vz *= 0.3; if (p.ground) { ok = true; break; } } p.yaw = Math.atan2(-(tx - p.x), -(tz - p.z)); move(W, p, { mx: 0, mz: d < 0.16 ? 0 : 1, jump: jump && t === 2, crouch: false }); if (!MAP && p.y < SEA - 1 && Math.abs(p.z + 20.8) < 0.9) { wet++; break; } if (p.y < -9) { bad.push(`fell out near ${p.x.toFixed(1)},${p.z.toFixed(1)}`); break; } }
    if (!ok) continue; if (!free(p.x, p.y, p.z)) continue; const m = nodes.length, n = node(a.i + di, a.j + dj, p.y); if (n >= m) { nodes[n].y = p.y; Q.push(n); } if (!a.e.some((e) => e[0] === n)) a.e.push([n, jump]); break;
  }
}
// strongly connected to the start: everybody can come back
const rev = nodes.map(() => []); nodes.forEach((a, i) => a.e.forEach(([n]) => rev[n].push(i))); const back = new Set([s0]), S = [s0]; while (S.length) for (const n of rev[S.pop()]) if (!back.has(n)) { back.add(n); S.push(n); }
const stuck = nodes.filter((_, i) => !back.has(i)); const lv = {}; nodes.forEach((n) => { const k = n.y < -2 ? 'tunnel' : n.y < 0.6 ? 'ground' : n.z < -21.6 ? 'ship' : n.y > 7 ? 'crane' : n.y > 6 ? 'roof' : n.y > 5 ? 'high containers' : n.y > 3 ? 'second floor' : 'low tops'; lv[k] = (lv[k] || 0) + 1; });
for (const [k, [x, y, z]] of SPAWNS.entries()) { const b = nodes.reduce((m, n, i) => { const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 3; return d < m[0] ? [d, i] : m; }, [99, -1]); if (b[0] > 1.6 || !back.has(b[1])) bad.push(`spawn ${k} is cut off (${b[0].toFixed(1)})`); }
console.log('spots', nodes.length, 'links', nodes.reduce((a, n) => a + n.e.length, 0), JSON.stringify(lv), 'into the sea', wet, 'ms', Date.now() - t0); console.log('no way back from', stuck.length, stuck.slice(0, 12).map((n) => `${n.x},${n.y.toFixed(1)},${n.z}`).join(' | ')); console.log('BAD', bad.length, bad.slice(0, 20).join('\n   '));
writeFileSync(process.argv[3] || 'nav.json', JSON.stringify({ nodes, back: [...back] }));
