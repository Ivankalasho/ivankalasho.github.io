// Walks every path of a map a few times the way a computer player does, throws out the ones that fail, and packs the rest for the phone
// node links.mjs map nav.json out.js NAME
import { newBody, move } from '../../js/gun/gmove.js';
import { world } from '../../js/gun/maps.js';
import { readFileSync, writeFileSync } from 'node:fs';
const [, , map, from, to, name] = process.argv, W = world(+map), J = JSON.parse(readFileSync(from)), back = new Set(J.back), G = 1.25, ids = J.nodes.map((_, i) => i).filter((i) => back.has(i)), no = new Map(ids.map((i, k) => [i, k])), N = ids.map((i) => J.nodes[i]);
let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1; let bad = 0, all = 0; const E = [];
for (const a of N) {
  const l = []; for (const [n, jump] of a.e) {
    if (!no.has(n)) continue; const b = J.nodes[n]; all++; let ok = 0; for (let k = 0; k < 6; k++) {
      const an = rnd() * 3.14, r = k ? 0.36 : 0, p = newBody(a.x + Math.cos(an) * r, a.y + 0.02, a.z + Math.sin(an) * r, 0), sp = k % 2; W.push(p, 1.78, 0.46); const f = W.floor(p.x, p.z, p.y + 0.3); if (Math.abs(f - a.y) > 0.5) { p.x = a.x; p.z = a.z; } else p.y = f; p.vx = rnd() * 2; p.vz = rnd() * 2;
      for (let t = 0; t < 110; t++) { const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz); if (d < 0.42 && Math.abs(b.y - p.y) < 1.2 && p.ground) { ok++; break; } p.yaw = Math.atan2(-dx, -dz); move(W, p, { mx: 0, mz: 1, jump: !!jump && p.ground && d < 1.35, crouch: false, sprint: !!sp && !jump }); if (p.y < a.y - 2.5 && p.y < b.y - 1) break; }
    } if (ok >= 5) l.push([no.get(n), jump]); else bad++;
  } E.push(l);
}
// can everybody still get everywhere?
const reach = (L) => { const u = new Set([0]), S = [0]; while (S.length) for (const n of L[S.pop()]) if (!u.has(n)) { u.add(n); S.push(n); } return u.size; }, fw = E.map((l) => l.map((e) => e[0])), rv = E.map(() => []); fw.forEach((l, i) => l.forEach((n) => rv[n].push(i)));
const n = N.length, links = E.reduce((q, l) => q + l.length, 0), pad = (2 + n * 5) % 2, B = Buffer.alloc(2 + n * 5 + pad + links * 2); B.writeUInt16LE(n, 0); let o = 2; for (const a of N) { B.writeInt8(Math.round(a.x / G), o); B.writeInt8(Math.round(a.z / G), o + 1); B.writeInt16LE(Math.round(a.y * 100), o + 2); o += 4; } for (const l of E) B.writeUInt8(l.length, o++); o += pad; for (const l of E) for (const [k, j] of l) { B.writeUInt16LE(k + (j ? 32768 : 0), o); o += 2; }
writeFileSync(to, `// Every spot on ${name} a computer player can walk to, and from where. Found by really walking it (tools/gun-art/walk.mjs and links.mjs).\nexport const NAV = '${B.toString('base64')}';\n`); console.log('spots', n, 'paths', links, 'thrown out', bad, 'of', all, '| reached from the first', reach(fw), 'can get back to it', reach(rv));
