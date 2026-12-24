// The host's setup for Spades. Everything is filled in the normal way, so it's one tap to deal: teams, 500 points, everything on.
import { money, cents } from './poker.js';
import { CHAIRS } from './sworld.js';
import { CHARS } from '../const.js';

let S = null;
const load = (get) => { S = { teams: true, target: 500, nil: true, blind: true, bags: true, money: true, bet: 2000 }; try { const q = JSON.parse(get('spades')); for (const k of ['teams', 'nil', 'blind', 'bags', 'money']) if (typeof q[k] === 'boolean') S[k] = q[k]; if (Number.isInteger(q.target) && q.target >= 50 && q.target <= 2000) S.target = q.target; if (Number.isInteger(q.bet) && q.bet > 0) S.bet = q.bet; } catch { /* first time */ } };

// io: { host(), sheet(build), close(), sfx, bust, get, set, go(options), now: the four sitting at the table already, or null }
export function spadesSetup(io, el) {
  const H = io.host(); if (!H) return; if (!S) load(io.get); while (H.slots.size < CHAIRS) H.addBot(); const all = [...H.slots.values()], sat = (io.now || []).filter((p) => H.slots.has(p)), rest = [...all.filter((s) => !s.bot), ...all.filter((s) => s.bot)].map((s) => s.pid).filter((p) => !sat.includes(p)), seats = [...sat, ...rest]; let held = -1; // the first four play, partners sit across: 1 with 3, 2 with 4
  io.sheet((b) => {
    b.classList.add('pset', 'sset'); const tapped = (fn) => () => { io.sfx('tap'); fn(); draw(); };
    const seg = (list, get, set, label) => { const d = el('div', '', 'seg sg'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', label); for (const [v, t] of list) { const e = el('button', t); e.onclick = tapped(() => set(v)); e.v = v; d.append(e); } d.show = () => { for (const e of d.children) if ('v' in e) { e.classList.toggle('on', e.v === get()); e.setAttribute('aria-pressed', e.v === get()); } }; return d; };
    const box = (get, set, label, show, read) => { const n = el('input', '', 'num wide'); n.type = 'text'; n.inputMode = 'numeric'; n.autocomplete = 'off'; n.maxLength = 9; n.enterKeyHint = 'done'; n.setAttribute('aria-label', label); n.show = () => { if (document.activeElement !== n) n.value = show(get()); }; n.onfocus = () => { n.value = ''; }; n.keep = () => { const v = read(n.value); if (v !== null) set(v); n.value = show(get()); draw(); }; n.onblur = n.keep; n.onkeydown = (e) => { if (e.key === 'Enter') n.blur(); }; return n; };
    const how = seg([[true, 'Teams of 2'], [false, 'Everyone solo']], () => S.teams, (v) => { S.teams = v; held = -1; }, 'Teams or solo'), score = seg([[200, '200'], [300, '300'], [500, '500']], () => S.target, (v) => { S.target = v; }, 'Play to'), target = box(() => S.target, (v) => { S.target = v; }, 'The score to play to', String, (t) => { const v = parseInt(t, 10); return v >= 50 && v <= 2000 ? v : null; }); target.id = 'ss-target'; target.classList.add('sc3'); score.append(target);
    const top = el('div', '', 'stop2'), c2 = el('div', '', 'pto'); c2.append(el('b', 'Play to'), score); top.append(how, c2);
    // Who sits where: tap two people to trade their places
    const sit = el('div', '', 'sits'), face = (i) => { const s = H.slots.get(seats[i]), d = el('button', '', 'fc' + (held === i ? ' on' : '') + (i >= CHAIRS ? ' out' : '')), cv = document.createElement('canvas'); io.bust(cv, s.char); d.style.setProperty('--c', CHARS[s.char].color); d.append(cv, el('b', s.name)); d.dataset.i = i; d.setAttribute('aria-pressed', held === i); d.onclick = tapped(() => { if (held < 0) held = i; else { [seats[held], seats[i]] = [seats[i], seats[held]]; held = -1; } }); return d; }, tip = el('p', '', 'say tp');
    // Four switches in one row, with what they mean underneath
    const jars = el('div', '', 'sws'), sw = (k, title) => { const d = el('div', '', 'jar'), t = el('button', '', 'tog'); t.dataset.j = k; t.setAttribute('role', 'switch'); t.setAttribute('aria-label', title); t.append(el('b', title), el('i')); t.onclick = tapped(() => { S[k] = !S[k]; if (k === 'nil' && !S.nil) S.blind = false; if (k === 'blind' && S.blind) S.nil = true; }); d.append(t); jars.append(d); return { k, d, t }; };
    const J = [sw('nil', 'Nil'), sw('blind', 'Blind nil'), sw('bags', 'Bags'), sw('money', 'Money')], bet = box(() => S.bet, (v) => { S.bet = v; }, 'What each loser pays', money, (t) => { const v = cents(t); return v > 0 ? v : null; }); bet.id = 'ss-bet'; J[3].d.prepend(bet);
    const help = el('div', '', 'shelp'); for (const [t, d] of [['Nil', 'Say you\'ll win none. +100 if you do it, −100 if you don\'t.'], ['Blind nil', 'When you\'re 100 or more behind, say it before you look, for 200.'], ['Bags', 'Each extra one you win is a bag. 10 bags costs 100.'], ['Money', 'Each loser pays the bet when a game ends. The score sheet keeps track.']]) { const p = el('p'); p.append(el('b', t), document.createTextNode(' ' + d)); help.append(p); }
    const g = el('div', '', 'gobar stick'), say = el('p', '', 'say'), go = el('button', 'Deal!', 'btn'); go.id = 'ss-go'; g.append(say, go);
    const draw = () => {
      how.show(); score.show(); target.show(); bet.show(); sit.textContent = ''; if (S.teams) for (const k of [0, 1]) { const t = el('div', '', 'tm t' + k); t.append(face(k), el('i', '+'), face(k + 2)); sit.append(t); if (!k) sit.append(el('em', 'vs')); } else for (let i = 0; i < CHAIRS; i++) sit.append(face(i)); if (seats.length > CHAIRS) { const o = el('div', '', 'tm wt'); o.append(el('small', 'Watching')); for (let i = CHAIRS; i < seats.length; i++) o.append(face(i)); sit.append(o); }
      sit.classList.toggle('solo', !S.teams); tip.classList.toggle('now', held >= 0); tip.textContent = held >= 0 ? `Now tap who trades places with ${H.slots.get(seats[held]).name}.` : S.teams ? 'Tap two people to trade their places.' : seats.length > CHAIRS ? 'Tap two people to trade who plays.' : ''; for (const q of J) { const on = S[q.k]; q.d.classList.toggle('on', on); q.t.setAttribute('aria-checked', on); } bet.hidden = !S.money;
      say.textContent = `${S.teams ? 'First team' : 'First'} to ${S.target}.${S.money ? ` Each loser pays ${money(S.bet)}.` : ''}`;
    };
    go.onclick = () => { const a = document.activeElement; if (a?.keep) a.keep(); io.set('spades', JSON.stringify(S)); b.classList.remove('pset', 'sset'); io.go({ teams: S.teams, target: S.target, nil: S.nil, blind: S.blind, bags: S.bags, bet: S.money ? S.bet : 0, seats: seats.slice(0, CHAIRS), out: seats.slice(CHAIRS) }); };
    draw(); b.append(el('h2', 'Spades'), top, sit, tip, jars, help, g);
  });
}
