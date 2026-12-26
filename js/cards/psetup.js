// The host sets up a night of Pusoy: what a line pays, what everybody starts with, and the jackpot.
import { LINES, money, cents } from './poker.js';
import { SEATS, POTS } from './pworld.js';
import { cardPicker, colName } from './ptable.js';
import { chip } from './chips.js';
import { levelRow } from './levels.js';
import { CHARS } from '../const.js';

const STEPS = [25, 50, 100, 200, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 200000, 500000, 1000000];
let S = null;
const pot = (q) => ({ on: !!q?.on, ante: 1000, seed: 1000, ...(Number.isInteger(q?.ante) && q.ante >= 0 ? { ante: q.ante } : {}), ...(Number.isInteger(q?.seed) && q.seed >= 0 ? { seed: q.seed } : {}) });
const load = (get) => {
  S = { dbl: false, vals: [2500, 2500, 2500], split: false, start: 50000, sweep: pot(), color: pot(), col: { r: 1, red: true } };
  try { const q = JSON.parse(get('pusoy')); if (q && Array.isArray(q.vals) && q.vals.length === 3 && [...q.vals, q.start].every((v) => Number.isInteger(v) && v >= 0)) { S = { dbl: !!q.dbl, vals: q.vals, split: !!q.split, start: q.start, col: q.col?.r >= 1 && q.col.r <= 13 ? { r: q.col.r | 0, red: q.col.red !== false } : S.col, sweep: pot(q.sweep), color: pot(q.color) }; if (POTS.includes(q.mode)) S[q.mode] = pot({ on: true, ante: q.ante, seed: q.seed }); } } catch { /* first time */ }
};

// io: { host(), sheet(build), close(), sfx, bust, get, set, level: how good the computers are, keep(level), go(options) }
export function pusoySetup(io, el) {
  const H = io.host(); if (!H) return; if (!S) load(io.get); if (H.slots.size < 2) while (H.slots.size < SEATS) H.addBot(); const all = [...H.slots.values()], own = new Map(), out = new Set(all.slice(SEATS).map((s) => s.pid));
  io.sheet((b) => {
    b.classList.add('pset'); const tapped = (fn) => () => { io.sfx('tap'); fn(); };
    // A box you type money into. It always shows a dollar sign and never keeps nonsense.
    const cash = (get, set, label, min = 0) => { const n = el('input', '', 'num wide'); n.type = 'text'; n.inputMode = 'decimal'; n.autocomplete = 'off'; n.maxLength = 10; n.enterKeyHint = 'done'; n.setAttribute('aria-label', label); n.show = () => { n.value = money(get()); }; n.onfocus = () => { n.value = get() ? String(get() / 100) : ''; n.select(); }; n.oninput = () => { n.value = n.value.replace(/[^\d.,$]/g, ''); }; n.keep = () => { const v = cents(n.value); if (v !== null && v >= min) set(v); n.show(); draw(); }; n.onblur = n.keep; n.onkeydown = (e) => { if (e.key === 'Enter') n.blur(); }; n.show(); return n; };
    const box = (t, sub, ...k) => { const r = el('div', '', 'numrow'), s = el('span', t); if (sub) s.append(el('small', sub)); r.append(s, ...k); return r; }, step = (sign, get, set, label) => { const q = el('button', sign > 0 ? '+' : '−', 'step'); q.setAttribute('aria-label', label); q.onclick = tapped(() => { const v = get(), l = sign > 0 ? STEPS.find((x) => x > v) : [...STEPS].reverse().find((x) => x < v); if (l) set(l); draw(); }); return q; };
    // Lines
    const one = cash(() => S.vals[0], (v) => { S.vals = [v, v, v]; }, 'What each line pays', 1), setAll = (v) => { S.vals = [v, v, v]; }, pic = el('span', '', 'pic'), r1 = box('Each line pays', '', step(-1, () => S.vals[0], setAll, 'Less'), one, step(1, () => S.vals[0], setAll, 'More'), pic), three = el('div', '', 'three'), each = LINES.map((t, k) => { const n = cash(() => S.vals[k], (v) => { S.vals[k] = v; }, `What the ${t.toLowerCase()} line pays`), d = el('label', '', ''); d.append(el('span', t), n); three.append(d); return n; }), sw = el('button', '', 'link lite'); sw.onclick = tapped(() => { S.split = !S.split; if (!S.split) setAll(S.vals[2]); draw(); b.scrollTop = 0; });
    // People
    const st = cash(() => S.start, (v) => { S.start = v; own.clear(); }, 'What everybody starts with'), r2 = box('Everyone starts with', '', st), ppl = el('div', '', 'ppl'), cards = all.map((s) => { const d = el('div', '', 'pp'), cv = document.createElement('canvas'), n = cash(() => own.get(s.pid) ?? S.start, (v) => { if (v === S.start) own.delete(s.pid); else own.set(s.pid, v); }, `What ${s.name} starts with`), hd = el(all.length > SEATS ? 'button' : 'div', '', 'hd'); io.bust(cv, s.char); d.style.setProperty('--c', CHARS[s.char].color); hd.append(cv, el('b', s.name)); if (all.length > SEATS) hd.onclick = tapped(() => { if (out.has(s.pid)) { if (all.length - out.size < SEATS) out.delete(s.pid); } else if (all.length - out.size > 2) out.add(s.pid); draw(); }); d.append(hd, n, el('em', 'Watching')); ppl.append(d); return [d, n, s.pid]; });
    let solo = false; const each1 = el('button', '', 'link lite'); each1.onclick = tapped(() => { solo = !solo; if (!solo) own.clear(); draw(); b.scrollTop = 0; });
    // Jackpots: two switches, so a night can have one, both or neither. Each has its own pot.
    const jars = el('div', '', 'jars'), colr = cardPicker(S.col, io.sfx), change = el('button', '', 'link lite'), jar = (k, title) => {
      const P = S[k], d = el('div', '', 'jar'), sw = el('button', '', 'tog'), say = el('p', '', 'say'), more = el('div', '', 'more'), ante = cash(() => P.ante, (v) => { P.ante = v; }, `${title}: what each person puts in every hand`), seed = cash(() => P.seed, (v) => { P.seed = v; }, `${title}: extra from each person to start it`), line = (t, n) => { const q = el('label'); q.append(el('span', t), n); more.append(q); };
      sw.dataset.j = k; sw.setAttribute('role', 'switch'); sw.append(el('b', title), el('i')); sw.onclick = tapped(() => { P.on = !P.on; draw(); }); line('Each person, every hand', ante); line('Extra to start the pot', seed); d.append(sw, more, say); jars.append(d); return { k, d, sw, say, more, ante, seed };
    }, J = [jar('sweep', 'Sweep pot'), jar('color', 'Color cards')]; J[1].more.prepend(change);
    // Doubling, like the cube in backgammon
    const dd = el('div', '', 'jar'), dt = el('button', '', 'tog'), ds = el('p', '', 'say'); dt.dataset.j = 'dbl'; dt.setAttribute('role', 'switch'); dt.append(el('b', 'Doubling'), el('i')); dt.onclick = tapped(() => { S.dbl = !S.dbl; draw(); }); dd.append(dt, ds); jars.append(dd); let picking = false; change.onclick = tapped(() => { picking = !picking; draw(); });
    const g = el('div', '', 'gobar stick'), say = el('p', '', 'say'), go = el('button', 'Deal!', 'btn'); go.id = 'ps-go'; let skill = io.level; const lv = levelRow(el, () => skill, (v) => { io.sfx('tap'); skill = v; io.keep(v); }), side = el('div', '', 'gside'); side.append(say, lv); g.append(side, go);
    const draw = () => {
      one.show(); each.forEach((n) => n.show()); st.show(); r1.hidden = S.split; three.hidden = !S.split; sw.textContent = S.split ? 'Same for every line' : 'Different for each line'; if (pic.dataset.v !== String(S.vals[0])) { pic.dataset.v = S.vals[0]; pic.textContent = ''; pic.append(chip(S.vals[0])); } for (const [d, n, pid] of cards) { const o = out.has(pid); d.classList.toggle('out', o); n.hidden = o; n.show(); }
      ppl.hidden = !solo && all.length <= SEATS; each1.textContent = solo ? 'Same for everybody' : 'Different for each person'; if (!solo) for (const [, q] of cards) q.hidden = true;
      for (const q of J) { const on = S[q.k].on; q.d.classList.toggle('on', on); q.sw.setAttribute('aria-checked', on); q.more.hidden = !on; q.ante.show(); q.seed.show(); q.say.textContent = q.k === 'sweep' ? `Win all three lines, take the pot.${on ? ' Win a line with a straight flush, take half.' : ''}` : `Get dealt both ${colName(S.col)}, take the pot.${on ? ' Then you pick the next cards.' : ''}`; }
      dd.classList.toggle('on', S.dbl); dt.setAttribute('aria-checked', S.dbl); const avg = (S.vals[0] + S.vals[1] + S.vals[2]) / 3, price = S.vals.every((v) => v % 100 === 0) ? Math.ceil(avg / 100) * 100 : Math.ceil(avg); ds.textContent = S.dbl ? `The others take it, or drop and pay you ${money(price)}.` : 'Double the lines. The others take it or drop.';
      change.textContent = picking ? 'Done picking' : `${colName(S.col).replace(/^./, (c) => c.toUpperCase())}. Change`; colr.hidden = !S.color.on || !picking;
      lv.hidden = !all.some((s) => s.bot && !out.has(s.pid)); const n = all.length - out.size, on = POTS.filter((k) => S[k].on), first = (k) => money((S[k].ante + S[k].seed) * n); say.textContent = `${n} players. ${S.split ? 'Lose a line, pay whoever won it.' : `Lose a line, pay ${money(S.vals[0])}.`} ${on.length ? `First ${on.length > 1 ? 'pots' : 'pot'}: ${on.map((k) => `${k === 'sweep' ? 'sweep' : 'color'} ${first(k)}`).join(', ')}.` : 'No jackpots.'}`;
    };
    colr.addEventListener('click', draw); go.onclick = () => { const a = document.activeElement; if (a?.keep) a.keep(); io.set('pusoy', JSON.stringify(S)); b.classList.remove('pset'); const jp = (k) => (S[k].on ? { ante: S[k].ante, seed: S[k].seed } : null); io.go({ skill, dbl: S.dbl, vals: S.vals, sweep: jp('sweep'), color: jp('color'), col: { ...S.col }, start: S.start, out: [...out], seats: all.filter((s) => !out.has(s.pid)).map((s) => ({ pid: s.pid, start: own.get(s.pid) ?? S.start })) }); };
    const duo = el('div', '', 'duo'), left = el('div'), rare = el('div', '', 'rare'), head = el('h3', 'Extras'); left.append(r1, three); rare.append(sw, each1); duo.append(left, r2); head.append(el('small', 'Turn on any you want')); draw(); b.append(el('h2', 'Pusoy'), duo, ppl); if (all.length > SEATS) b.append(el('p', 'Four can play at once. Tap a face to swap who sits out.', 'say')); b.append(head, jars, colr, rare, g);
  });
}
