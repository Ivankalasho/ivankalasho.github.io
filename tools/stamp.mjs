// Run after changing any file: lists the game's files in sw.js under a fresh version, so phones pick up the update.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = new URL('..', import.meta.url).pathname, skip = new Set(['tools', 'package.json', 'README.md', 'sw.js', 'node_modules', 'three.LICENSE.txt']);
const walk = (d) => readdirSync(d).filter((f) => !skip.has(f) && !f.startsWith('.')).sort().flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const ver = join(root, 'js/version.js'); writeFileSync(ver, '');
const files = walk(root), h = createHash('sha256'); for (const f of files) if (f !== ver) h.update(relative(root, f)).update(readFileSync(f));
const big = files.filter((f) => /^assets\/(gun|gas)\//.test(relative(root, f))), hb = createHash('sha256'); for (const f of big) hb.update(relative(root, f)).update(readFileSync(f)); const B = hb.digest('hex').slice(0, 10);
const list = ['./', ...files.filter((f) => !big.includes(f)).map((f) => './' + relative(root, f))], sw = join(root, 'sw.js');
const V = h.digest('hex').slice(0, 10); writeFileSync(ver, `// Written by npm run stamp\nexport const VERSION = '${V}';\n`);
writeFileSync(sw, readFileSync(sw, 'utf8').replace(/const VERSION = .*;/, `const VERSION = '${V}';`).replace(/const BIG = .*;/, `const BIG = 'stogie-squad-big-${B}';`).replace(/const FILES = .*;/, `const FILES = ${JSON.stringify(list)};`)); console.log(files.length + ' files stamped');
