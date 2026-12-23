// Boot, menus and the frame loop.
import { VERSION } from './version.js';
import { CHARS, MAX_PLAYERS, NAMED, clamp } from './const.js';
import { Host, cleanName } from './host.js';
import { SeaGame } from './ocean/ogame.js';
import { SeaRenderer } from './ocean/orender.js';
import { drawPowerIcon, drawCrown, pearl } from './ocean/oart.js';
import { P } from './ocean/omap.js';
import { openRoom, joinRoom, CODE_LETTERS, CODE_LEN } from './net.js';
import { Renderer } from './render.js';
import { MapView } from './map.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { LEVELS, OCEAN, canPlay } from './levels.js';
import { Cache, drawItem, drawRing, drawBubble, drawGoldCigar } from './art.js';
import { drawHero } from './hero.js';
import { ARENAS, drawArenaPreview } from './kart/arenas.js';
import { KartGame } from './kart/kgame.js';
import { drawKartItem, KITEMS } from './kart/items.js';
import { CardTable } from './cards/ctable.js';
import { deckSheets } from './cards/cart.js';

const $ = (id) => document.getElementById(id), show = (id, v = true) => { $(id).hidden = !v; };
const store = { get(k, d) { try { return localStorage.getItem('stogie-' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('stogie-' + k, v); } catch { /* private mode */ } } };
const touch = matchMedia('(pointer: coarse)').matches;

const sound = new Sound(), R = new Renderer($('view')), SR = new SeaRenderer(R), map = new MapView(R), input = new Input($('s-play'));
let host = null, room = null, link = null, screen = 'title', code = null, solo = false, wake = null, KR = null, kloading = null;
const me = { name: cleanName(store.get('name', CHARS[+store.get('char', 0)]?.name || 'Rico')), char: +store.get('char', 0) || 0, named: !!store.get('name', '') };

const io = {
  send: (m) => link && link.send(m), sendFast: (m) => link && link.sendFast(m),
  sfx: (n, v, a) => sound.play(n, v, a), music: (n) => sound.music(n),
  buzz: (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch { /* unsupported */ } },
  phase: onPhase,
};
const game = new SeaGame(io), kart = new KartGame(io), cards = new CardTable($('s-cards'), { send: io.send, sfx: io.sfx, buzz: io.buzz, note: (t) => note(t), bust: (c, n) => bust(c, n), host: () => host, open: () => { game.active = kart.active = false; game.ended = kart.ended = null; busy(null); closeSheet(); go('cards'); }, menu: () => menu(), sheet: (f) => sheet((b) => f(b, btn)), close: () => closeSheet(), end: (m) => showCardEnd(m) });
let heard = 0, beat = 0;
const onMsg = (m) => { if (!m || typeof m !== 'object') return; heard = performance.now(); if (m.k === 'hi') { if (m.away && (screen === 'play' || screen === 'cards')) note('The host stepped away. Hang on…'); return; } if (m.k === 'old') { leave(); note('Your games are different versions. Close it on both phones, then open it again.'); return; } if (m.k === 'bye') { if (host) return; leave(); note('The host closed the room.'); return; } if (m.k[0] === 'K') kart.msg(m); else if (m.k[0] === 'C') cards.msg(m); else { game.msg(m); if (m.k === 'welcome' || m.k === 'lobby') kart.msg(m); } };

// ---------------------------------------------------------------- screens
const SCREENS = ['title', 'keys', 'lobby', 'map', 'arena', 'play', 'cards', 'end'];
let fresh = false; // a newer version has been downloaded
function go(s) {
  if (s === 'title' && fresh) { location.reload(); return; }
  screen = s; for (const n of SCREENS) show('s-' + n, n === s); document.body.classList.toggle('wide', ['map', 'play', 'arena', 'end', 'cards'].includes(s)); document.body.classList.toggle('cards', s === 'cards');
  const kv = s === 'play' && kart.active; $('gl').hidden = $('over').hidden = !kv; $('view').hidden = kv || s === 'cards'; if (s !== 'cards') cards.close();
  if (s === 'lobby') setTimeout(() => deckSheets().catch(() => {}), 1500); // the cards are ready before anybody deals
  if (s === 'title') sound.music('title'); if (s === 'cards') sound.music('cards'); if (s === 'map' || s === 'lobby' || s === 'arena') sound.music('map');
}
function note(t) { const n = $('note'); n.textContent = t; n.classList.add('on'); clearTimeout(note.t); note.t = setTimeout(() => n.classList.remove('on'), 3200); }
const busy = (t) => { show('busy', !!t); show('b-stop', false); if (t) $('busy').querySelector('p').textContent = t; };

function onPhase(p, m) {
  if (p === 'welcome') { busy(null); if (screen !== 'lobby') go('lobby'); renderLobby(); }
  else if (p === 'full') { busy(null); leave(); note('That room already has 6 players.'); }
  else if (p === 'lobby') { if (m.phase === 'lobby' && screen !== 'lobby' && screen !== 'keys') { game.active = kart.active = false; game.ended = kart.ended = null; go('lobby'); } if (screen === 'play' && game.active && !kart.active) show('b-bub', game.players.length > 1 && !game.elim); renderLobby(); renderArenas(); }
  else if (p === 'map') { if (m.phase === 'map') { if (screen !== 'map') { kart.active = false; game.ended = kart.ended = null; go('map'); } renderMapBar(); } }
  else if (p === 'play') { kart.active = false; input.kart = false; input.shakeN = 0; input.free = game.sea; closeSheet(); if (game.sea) labels('Fire', 'Dash'); else labels('Run', 'Jump'); labels.p = null; go('play'); show('b-bub', game.players.length > 1 && !game.elim); }
  else if (p === 'end') setTimeout(() => { if (game.ended === m) showEnd(m); }, 700);
  else if (p === 'arena') { game.active = kart.active = false; game.ended = kart.ended = null; go('arena'); renderArenas(); getKR().catch(() => {}); }
  else if (p === 'kplay') { game.active = false; input.free = false; input.kart = true; labels('Item', 'Drift'); show('b-bub', false); startKartView(); go('play'); }
  else if (p === 'kend') setTimeout(() => { if (kart.ended === m) showKartEnd(m); }, 2200);
}
function labels(b, a) { $('btn-b').firstChild.textContent = b; $('btn-a').firstChild.textContent = a; }

// ---------------------------------------------------------------- starting and leaving
const loopback = () => { const h = { id: 'me', local: true, onmsg() {}, onclose() {}, send: (m) => onMsg(m), sendFast: (m) => onMsg(m), close() { h.onclose(); } }; return { h, c: { send: (m) => h.onmsg(m), sendFast: (m) => h.onmsg(m), close: () => h.onclose() } }; };

async function startHost(alone) {
  sound.unlock(); input.askMotion(); keepAwake(); solo = alone; $('netstate').textContent = ''; let r = null;
  const links = [];
  if (!alone) {
    busy('Rolling up a room…');
    try { r = await openRoom((l) => (host ? host.connect(l) : links.push(l)), (s) => { $('netstate').textContent = s === 'offline' ? 'Reconnecting so more friends can join…' : ''; }); } catch (e) { busy(null); note(navigator.onLine === false ? 'You\'re offline. Connect to the internet to start a room.' : 'Couldn\'t open a room. Check your connection and try again.'); console.warn(e); return; }
  }
  room = r; code = r?.code || null; host = new Host(code); game.isHost = kart.isHost = true; const lb = loopback(); link = lb.c; host.connect(lb.h); link.send({ k: 'hello', v: VERSION, uid, name: me.name, char: me.char }); for (const l of links) host.connect(l);
  if (alone) { host.addBot(); host.addBot(); } busy(null); go('lobby'); renderLobby(true);
}
const SEARCH = {
  looking: (c) => `Finding room ${c}…`, found: () => 'Found it! Connecting…', offline: () => 'Waiting for the internet…',
  missing: (c) => `No answer from ${c} yet. Check the letters, and ask the host to have the game open on their screen. Still trying…`,
  blocked: () => 'Found the room, but one of your networks is blocking the connection. Try switching your phone between Wi-Fi and cell service. Still trying…',
};
let search = null;
async function startJoin(c) {
  sound.unlock(); input.askMotion(); keepAwake(); solo = false; if (search) search.stop(); const s = search = joinRoom(c, (t) => { if (search === s || !search) { busy(SEARCH[t](c)); show('b-stop', true); } });
  try { const l = await s.done; if (search !== s) { l.close(); return; } search = null; link = l; code = c; game.isHost = kart.isHost = false; l.onmsg = onMsg; l.onclose = () => { if (link === l) { link = null; busy(null); leave(); askCode(c); note('Lost the connection. Tap Join to hop back in.'); } }; heard = performance.now(); l.send({ k: 'hello', v: VERSION, uid, name: me.name, char: me.char }); sound.play('join'); }
  catch (e) { if (search !== s) return; search = null; busy(null); console.warn(e); note(e.type === 'missing' || e.type === 'peer-unavailable' ? `No room called ${c}. Check the code with the host.` : e.type === 'offline' ? 'No internet right now. Try again in a moment.' : 'Couldn\'t get through. Switch your phone between Wi-Fi and cell service, then try again.'); if (screen !== 'keys') go('title'); }
}
$('b-stop').onclick = () => { const s = search; search = null; if (s) s.stop(); busy(null); askCode(''); };
// Lets the host recognise this phone when it comes back, so nobody shows up twice.
const uid = (() => { const id = Math.random().toString(36).slice(2, 12); try { const old = sessionStorage.getItem('sq-uid'); if (old) return old; sessionStorage.setItem('sq-uid', id); } catch { /* private mode */ } return id; })();
function leave() { const l = link, r = room, H = host; link = host = null; if (H) H.bye(); if (l) l.close(); if (r) setTimeout(() => r.close(), 250); room = host = null; game.active = kart.active = false; game.ended = kart.ended = null; game.pid = -1; game.players = []; closeSheet(); if (KR) KR.clear(); go('title'); }
let hidTime = 0;
async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* not allowed right now */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (link) keepAwake(); sound.unlock(); last = 0; heard = performance.now(); if (room?.refresh && performance.now() - hidTime > 1500) { room.refresh(); if (screen === 'lobby') note('Your room is open. Stay on this screen while friends join.'); } } else hidTime = performance.now(); });
addEventListener('online', () => room?.refresh?.());
// A hidden page stops drawing, so keep the line open from a timer while someone is off sending the link or answering a text.
let hidAt = 0; setInterval(() => { if (!document.hidden) { hidAt = 0; return; } if (!link) return; hidAt ||= performance.now(); if (host) host.all({ k: 'hi', away: 1 }); else if (screen !== 'play' || performance.now() - hidAt < 30000) link.send({ k: 'hi' }); }, 1500);
addEventListener('pagehide', () => { if (host) host.bye(); else if (link) link.close(); });
function fullscreen() { if (!touch || matchMedia('(display-mode: standalone)').matches || navigator.standalone) return; const d = document.documentElement; try { d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen_lock()).catch(() => {}); } catch { /* iPhone Safari has no page fullscreen */ } }
const screen_lock = () => window.screen.orientation?.lock?.('landscape').catch(() => {});

// ---------------------------------------------------------------- typing (the phone's own keyboard)
let kp = null; const kin = $('k-in');
const tidy = (v) => (kp.code ? [...v.toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).join('') : v.replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/^\s+/, '')).slice(0, kp.max);
function ask({ title, sub, max, isCode = false, value = '', ok, done, back }) {
  kp = { max, code: isCode, done, back }; $('k-title').textContent = title; $('k-sub').textContent = sub; $('k-ok').textContent = ok; kin.className = isCode ? 'code' : ''; kin.autocapitalize = isCode ? 'characters' : 'words'; kin.placeholder = isCode ? 'ABCD'.replace(/./g, '•') : 'Tap to type'; kin.value = value; typed(); go('keys'); kin.focus();
}
function typed() { const v = tidy(kin.value); $('k-ok').disabled = kp.code ? v.length < kp.max : !v.trim(); return v; }
function submitKeys() { const k = kp, v = typed().trim(); if (!k || $('k-ok').disabled) return; kin.blur(); k.done(v); }
// Letters are put in by hand rather than by the browser, so an iPhone has nothing to offer "Undo Typing" for when you shake it later.
kin.addEventListener('beforeinput', (e) => {
  if (!kp || !e.cancelable || e.isComposing || e.inputType === 'insertLineBreak') return; let a = kin.selectionStart, z = kin.selectionEnd, add = ''; const v = kin.value;
  if (e.inputType.startsWith('delete')) { if (a === z) a = /Word|Line/.test(e.inputType) ? 0 : Math.max(0, a - 1); } else if (e.inputType.startsWith('insert')) add = e.data ?? e.dataTransfer?.getData('text/plain') ?? ''; else { e.preventDefault(); return; }
  e.preventDefault(); if (kp.code && add && a === z && v.length >= kp.max) { a = 0; z = v.length; } // a full code: start over
  const left = tidy(v.slice(0, a) + add); kin.value = tidy(left + v.slice(z)); kin.setSelectionRange(left.length, left.length); changed(!!add);
});
kin.addEventListener('input', () => changed(true)); // keyboards that insist on doing it themselves (Android)
function changed(added) { sound.play('tap'); const v = typed(), k = kp; if (added && k.code && v.length === k.max) setTimeout(() => { if (kp === k && screen === 'keys' && typed().length === k.max && $('busy').hidden) submitKeys(); }, 200); }
kin.addEventListener('blur', () => { scrollTo(0, 0); });
$('k-form').onsubmit = (e) => { e.preventDefault(); sound.unlock(); submitKeys(); }; $('k-cancel').onclick = () => { kin.blur(); if (kp) kp.back(); };
const askCode = (v = '') => ask({ title: 'Join a room', sub: 'Type the 4 letters on the host\'s phone', max: CODE_LEN, isCode: true, value: v, ok: 'Join', done: (c) => { fullscreen(); startJoin(c); }, back: () => go('title') });

// ---------------------------------------------------------------- lobby
const pcache = new Cache(3);
function portrait(cv, char, o = {}) { const s = 3; cv.width = 40 * s; cv.height = 40 * s; const c = cv.getContext('2d'); c.scale(s, s); pcache.time = 40; drawHero(c, pcache, { x: 20, y: 38, face: 1, char, power: 'big', anim: 'idle', ...o }); }
function bust(cv, char) { const s = 4; cv.width = 40 * s; cv.height = 30 * s; const c = cv.getContext('2d'); c.scale(s, s); c.translate(18.5, 38); c.scale(1.34, 1.34); bcache.time = 40; drawHero(c, bcache, { x: 0, y: 0, face: 1, char, power: 'big', anim: 'idle' }); } const bcache = new Cache(6);
let builtChars = false;
function renderLobby(fresh) {
  if (!link) return; const bots = game.players.filter((p) => p.bot).length; show('room', !!code); show('soloside', !code); $('code').textContent = code || '';
  if (code && (fresh || $('qr').dataset.c !== code)) { $('qr').dataset.c = code; const q = window.qrcode(0, 'M'); q.addData(inviteUrl()); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  const box = $('chars'); if (!builtChars) { builtChars = true; for (const C of CHARS) { const b = document.createElement('button'); b.className = 'ch'; b.style.setProperty('--c1', C.color); b.style.setProperty('--c2', C.dark); const cv = document.createElement('canvas'), n = document.createElement('b'), e = document.createElement('em'); n.textContent = C.name; b.append(cv, e, n); bust(cv, C.id); b.onclick = () => { sound.unlock(); sound.play('tap'); io.send({ k: 'char', char: C.id }); me.char = C.id; store.set('char', C.id); }; box.append(b); } }
  [...box.children].forEach((b, i) => { const p = game.players.find((q) => q.char === i), e = b.querySelector('em'); b.classList.toggle('me', !!p && p.pid === game.pid); b.classList.toggle('taken', !!p); e.hidden = !p; if (p) e.textContent = p.bot ? 'Computer' : p.name; });
  $('b-name').textContent = 'Name: ' + me.name; $('n-bots').textContent = bots; for (const id of ['buddies', 'modes']) show(id, !!host); show('l-wait', !host); $('perk').textContent = CHARS[game.info(game.pid).char]?.perk || ''; $('count').textContent = `${game.players.length} of ${MAX_PLAYERS} in`; $('b-less').disabled = !bots; $('b-more').disabled = game.players.length >= MAX_PLAYERS;
}
const inviteUrl = () => { const u = new URL(location.href); const n = new URL(u.origin + u.pathname); n.searchParams.set('room', code); return n.href; };
$('b-share').onclick = async () => { const url = inviteUrl(); try { if (navigator.share) await navigator.share({ title: 'Stogie Squad', text: `Join my Stogie Squad room: ${code}`, url }); else { await navigator.clipboard.writeText(url); note('Link copied. Paste it to your friends.'); } } catch (e) { if (e.name !== 'AbortError') note(url); } };
const askName = (ok, done, back) => ask({ title: 'What\'s your name?', sub: 'Everyone sees it above your player', max: 10, value: me.named ? me.name : '', ok, done: (v) => { me.name = cleanName(v); me.named = true; const k = NAMED[me.name.trim().toLowerCase()]; if (k !== undefined) { me.char = k; store.set('char', k); io.send({ k: 'char', char: k }); } store.set('name', me.name); done(); }, back });
// Nobody plays as a mystery: the first time on a phone, ask for a name before going on.
const named = (next) => (me.named ? next() : askName('Next', next, () => go('title')));
$('b-name').onclick = () => askName('Save', () => { io.send({ k: 'name', name: me.name }); go('lobby'); renderLobby(); }, () => go('lobby'));
$('b-more').onclick = () => { sound.play('tap'); host?.addBot(); }; $('b-less').onclick = () => { sound.play('tap'); host?.removeBot(); };
$('b-leave').onclick = () => { sound.play('tap'); leave(); };
$('m-adv').onclick = () => { sound.unlock(); sound.play('tap'); fullscreen(); if (host) { if (host.sel === OCEAN) host.sel = host.progress.unlocked - 1; host.openMap(); } };
$('m-sea').onclick = () => { sound.unlock(); sound.play('tap'); fullscreen(); if (host) { host.sel = OCEAN; host.openMap(); setup(); } }; $('m-kart').onclick = () => { sound.unlock(); sound.play('tap'); fullscreen(); host?.openArenas(); }; $('m-card').onclick = () => { sound.unlock(); sound.play('tap'); fullscreen(); cardSetup(); };

// ---------------------------------------------------------------- map and arenas
function renderMapBar() { const m = game.map; if (!m) return; $('map-blurb').textContent = host ? LEVELS[m.sel].blurb : `${LEVELS[m.sel].blurb} The host starts the level.`; for (const id of ['b-go', 'b-prev', 'b-next']) show(id, !!host); $('b-mapback').setAttribute('aria-label', host ? 'Back to the lobby' : 'Leave the room'); $('b-prev').disabled = stop(-1) < 0; $('b-next').disabled = stop(1) < 0; for (const id of ['b-prev', 'b-next']) $(id).style.opacity = $(id).disabled ? 0.35 : 1; }
// The next stop you are allowed to go to, skipping locked ones
const stop = (d) => { for (let i = game.map.sel + d; i >= 0 && i < LEVELS.length; i += d) if (canPlay(i, game.map.unlocked)) return i; return -1; };
$('b-prev').onclick = () => { sound.play('tap'); host?.select(stop(-1)); }; $('b-next').onclick = () => { sound.play('tap'); host?.select(stop(1)); }; $('b-go').onclick = () => { sound.unlock(); sound.play('tap'); fullscreen(); setup(); };
// Match setup: play together, or knock each other out with as many bubbles as the host likes
const match = { elim: store.get('elim', '0') === '1', left: clamp(+store.get('left', 3) || 3, 1, 20) };
function setup() {
  if (!host || !game.map) return; sheet((b) => {
    const lv = LEVELS[host.sel]; b.append(el('h2', lv.name)); const two = el('div', '', 'pick2'), row = el('div', '', 'bubrow'), n = el('b', ''), say = el('p', '', 'say'), cards = [];
    for (const [on, t, d] of [[false, 'Team up', lv.ocean ? 'Everyone finishes the ocean together. If you get hit, a friend pops your bubble.' : 'Everyone clears the level together. If you get hit, a friend pops your bubble.'], [true, 'Elimination', 'Everyone for themselves. Run out of bubbles and you\'re out. Last one floating wins, or the first to the finish.']]) { const c = el('button', '', 'opt'); c.append(el('b', t), el('span', d)); c.onclick = () => { sound.play('tap'); match.elim = on; draw(); }; cards.push([c, on]); two.append(c); }
    const less = el('button', '−', 'step'), more = el('button', '+', 'step'), dots = el('div', '', 'dots'); less.setAttribute('aria-label', 'Fewer bubbles'); more.setAttribute('aria-label', 'More bubbles'); less.onclick = () => { sound.play('tap'); match.left = clamp(match.left - 1, 1, 20); draw(); }; more.onclick = () => { sound.play('bubble'); match.left = clamp(match.left + 1, 1, 20); draw(); }; row.append(el('span', 'Bubbles each'), less, n, more, dots);
    const draw = () => { for (const [c, on] of cards) { c.classList.toggle('on', match.elim === on); c.setAttribute('aria-pressed', match.elim === on); } row.hidden = !match.elim; n.textContent = match.left; less.disabled = match.left <= 1; more.disabled = match.left >= 20; dots.textContent = ''; for (let i = 0; i < Math.min(match.left, 10); i++) dots.append(el('i')); say.textContent = match.elim ? match.left === 1 ? 'One bubble only. Lose it and you\'re out!' : `Each bubble is a life. Lose all ${match.left} and you\'re out.` : lv.ocean ? 'It takes about 10 minutes. There are checkpoints on the way.' : ''; };
    const go2 = el('div', '', 'gobar'), start = el('button', 'Start!', 'btn'); start.onclick = () => { sound.unlock(); sound.play('item'); fullscreen(); store.set('elim', match.elim ? 1 : 0); store.set('left', match.left); closeSheet(); host.play({ elim: match.elim, left: match.left }); }; go2.append(say, start); draw(); b.append(two, row, go2);
  });
}
// Con Con setup: how many games (typed or tapped), and what it takes to go down
const cset = { rounds: clamp(+store.get('crounds', 8) || 8, 1, 99), open: +store.get('copen', 51) || 51, beat: store.get('cbeat', '0') === '1' };
function cardSetup() {
  if (!host) return; sheet((b) => {
    const row = (t, ...k) => { const r = el('div', '', 'numrow'); r.append(el('span', t), ...k); b.append(r); return r; }, n = el('input', '', 'num'), less = el('button', '−', 'step'), more = el('button', '+', 'step'), set = (v) => { cset.rounds = clamp(Math.round(v) || 1, 1, 99); n.value = cset.rounds; };
    b.append(el('h2', 'Con Con')); n.type = 'text'; n.inputMode = 'numeric'; n.maxLength = 2; n.setAttribute('aria-label', 'How many games'); less.setAttribute('aria-label', 'Fewer games'); more.setAttribute('aria-label', 'More games'); set(cset.rounds); n.onfocus = () => n.select(); n.oninput = () => { n.value = n.value.replace(/\D/g, ''); }; n.onchange = () => set(+n.value); n.onkeydown = (e) => { if (e.key === 'Enter') n.blur(); }; less.onclick = () => { sound.play('tap'); set(cset.rounds - 1); }; more.onclick = () => { sound.play('tap'); set(cset.rounds + 1); }; row('How many games?', less, n, more);
    const seg = (opts, get, put) => { const s = el('div', '', 'seg'), draw = () => [...s.children].forEach((q, i) => { q.classList.toggle('on', get() === opts[i][0]); q.setAttribute('aria-pressed', get() === opts[i][0]); }); for (const [v, t] of opts) { const q = el('button', t); q.onclick = () => { sound.play('tap'); put(v); draw(); }; s.append(q); } draw(); return s; };
    row('Points to go down', seg([[51, '51'], [61, '61'], [71, '71'], [81, '81']], () => cset.open, (v) => { cset.open = v; })); row('Beat the last one?', seg([[false, 'No'], [true, 'Yes']], () => cset.beat, (v) => { cset.beat = v; }));
    const g = el('div', '', 'gobar'), start = el('button', 'Deal!', 'btn'); start.onclick = () => { if (document.activeElement === n) set(+n.value); sound.unlock(); sound.play('item'); fullscreen(); store.set('crounds', cset.rounds); store.set('copen', cset.open); store.set('cbeat', cset.beat ? 1 : 0); closeSheet(); if (screen === 'end') host.openLobby(); host?.playCards({ ...cset }); }; g.append(el('p', 'Winner gets X, which is −25. Never went down? 100. Everyone else counts their hand.', 'say'), start); b.append(g);
  });
}
function showCardEnd(m) { sound.play('win'); const w = m.res[0], p = (n) => `${String(n).replace('-', '−')} ${Math.abs(n) === 1 ? 'point' : 'points'}`; $('e-title').textContent = `${w.name} wins Con Con!`; $('e-sub').textContent = `The fewest points after ${m.rounds} ${m.rounds === 1 ? 'game' : 'games'}.`; podium(m.res, (r) => [p(r.sum), `${r.wins} ${r.wins === 1 ? 'game' : 'games'} won`]); show('b-emap', false); $('b-cont').textContent = 'Play again'; $('b-cont').onclick = () => { sound.play('tap'); cardSetup(); }; go('end'); sound.music(null); }
$('b-mapback').onclick = $('b-arback').onclick = $('b-elobby').onclick = () => { sound.play('tap'); if (host) host.openLobby(); else leave(); };
$('view').addEventListener('pointerdown', (e) => { sound.unlock(); if (screen !== 'map' || !host) return; const k = R.vw / innerWidth, i = map.hit(e.clientX * k, e.clientY * k); if (i < 0) return; if (!canPlay(i, game.map.unlocked)) { sound.play('bump'); note('Clear the stop before it to unlock this one.'); } else if (i !== host.sel) { sound.play('tap'); host.select(i); } });
let builtAr = false;
function renderArenas() { if (screen !== 'arena') return; if (!builtAr) { builtAr = true; ARENAS.forEach((a, i) => { const b = document.createElement('button'); b.className = 'ar'; const cv = document.createElement('canvas'), n = document.createElement('b'), s = document.createElement('small'); n.textContent = a.name; s.textContent = a.blurb; b.append(cv, n, s); drawArenaPreview(cv, a); b.onclick = () => { if (!host) return; sound.unlock(); sound.play('item'); host.playKart(i); }; $('arenas').append(b); }); } show('ar-wait', !host); $('b-arback').setAttribute('aria-label', host ? 'Back to the lobby' : 'Leave the room'); }

// ---------------------------------------------------------------- karts (3D code loads only when somebody picks it)
const getKR = () => (kloading ||= import('./kart/krender.js').then(({ KartRenderer }) => (KR = new KartRenderer($('gl'), $('over')))));
function startKartView() { if (KR) { KR.load(kart); return; } busy('Warming up the karts…'); getKR().then(() => { KR.load(kart); busy(null); }).catch((e) => { kloading = null; console.error(e); busy(null); note('This phone couldn\'t start 3D graphics, so karts won\'t work here. Adventure will.'); }); }

// ---------------------------------------------------------------- results
function podium(rows, fmt) { const P = $('podium'); P.textContent = ''; P.style.setProperty('--n', rows.length); rows.forEach((r, i) => { const C = CHARS[r.char], d = document.createElement('div'), cv = document.createElement('canvas'), n = document.createElement('b'), s = document.createElement('strong'), t = document.createElement('small'); d.className = 'pod'; d.style.setProperty('--c1', C.color); d.style.setProperty('--c2', C.dark); portrait(cv, r.char, { anim: i ? 'idle' : 'cheer', animT: 10, power: ['smoke', 'big', 'small'][Math.min(i, 2)] }); n.textContent = `${i + 1}. ${r.name}`; [s.textContent, t.textContent] = fmt(r); d.append(cv, n, s, t); P.append(d); }); show('b-cont', !!host); $('b-elobby').textContent = host ? 'Lobby' : 'Leave'; show('e-wait', !host); }
function showEnd(m) {
  if (m.elim) { const w = m.res[0]; sound.music(null); sound.play('win'); $('e-title').textContent = `${w.name} wins!`; $('e-sub').textContent = w.done ? 'First to the finish.' : m.res.filter((r) => r.left).length > 1 ? 'Only computers were left floating.' : 'Last one floating.'; podium(m.res, (r) => [r.left ? `${r.left} ${r.left === 1 ? 'bubble' : 'bubbles'} left` : 'Popped', `${r.wins} ${r.wins === 1 ? 'win' : 'wins'} tonight`]); $('b-cont').textContent = 'Next round'; $('b-cont').onclick = () => { sound.play('tap'); host?.again(); }; show('b-emap', !!host); go('end'); return; }
  show('b-emap', false); const sea = !!LEVELS[m.lvl].ocean; sound.music(null); sound.play('win'); $('e-title').textContent = sea ? 'You crossed the whole ocean!' : m.won ? 'El Cenizo is beaten! The island is yours!' : `${LEVELS[m.lvl].name} cleared!`; const g = m.gold.filter(Boolean).length, top = (k) => m.res.reduce((a, b) => (b[k] > a[k] ? b : a)), hero = top('rescues'), pop = top('bubbles');
  $('e-sub').textContent = [sea ? `Golden Crowns: ${g} of ${m.gold.length}.` : `Golden Cigars: ${g} of ${m.gold.length}.`, sea && m.secs ? `Time: ${Math.floor(m.secs / 60)}:${String(m.secs % 60).padStart(2, '0')}.` : '', hero.rescues ? `${hero.name} popped the most bubbles (${hero.rescues}).` : '', pop.bubbles > 1 ? `${pop.name} spent the most time floating.` : ''].filter(Boolean).join(' '); podium(m.res, (r) => [r.score.toLocaleString(), `${r.coins} coins, ${r.kills} ${sea ? 'hits' : 'bugs'}, ${r.rescues} saves`]); $('b-cont').textContent = 'Back to the map'; $('b-cont').onclick = () => { sound.play('tap'); host?.openMap(); }; go('end');
}
$('b-emap').onclick = () => { sound.play('tap'); host?.openMap(); };
function showKartEnd(m) { show('b-emap', false); sound.music(null); sound.play('win'); $('e-title').textContent = `${m.res[0].name} wins the battle!`; $('e-sub').textContent = m.time ? 'Time ran out, so the most balloons wins.' : 'Last kart floating.'; podium(m.res, (r) => [`${r.pops} ${r.pops === 1 ? 'pop' : 'pops'}`, `${r.left} left, ${r.wins} ${r.wins === 1 ? 'win' : 'wins'} tonight`]); $('b-cont').textContent = 'Battle again'; $('b-cont').onclick = () => { sound.play('tap'); host?.openArenas(); }; go('end'); }

// ---------------------------------------------------------------- sheets
function sheet(build) { const b = $('sh-body'); b.textContent = ''; build(b); show('sheet'); b.scrollTop = 0; } function closeSheet() { show('sheet', false); } $('sh-x').onclick = () => { sound.play('tap'); closeSheet(); }; $('sheet').onclick = (e) => { if (e.target === $('sheet')) closeSheet(); };
const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; };
const btn = (txt, cls, fn) => { const b = el('button', txt, 'btn small ' + cls); b.onclick = () => { sound.unlock(); sound.play('tap'); fn(b); }; return b; };
let installEv = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; });
$('b-install').onclick = async () => { sound.unlock(); sound.play('tap'); if (installEv) { installEv.prompt(); const r = await installEv.userChoice; if (r.outcome === 'accepted') installEv = null; return; }
  sheet((b) => { b.append(el('h2', 'Put it on your phone')); if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) { b.append(el('p', 'You\'re already running the app. Nice.')); return; } const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); const list = (t, steps) => { b.append(el('h3', t)); const o = el('ol'); steps.forEach((s) => o.append(el('li', s))); b.append(o); }; const I = ['iPhone or iPad', ['Open this page in Safari.', 'Tap the Share button (the square with an arrow).', 'Scroll down and tap Add to Home Screen, then Add.', 'Open Stogie Squad from your home screen. It fills the whole screen.']], A = ['Android', ['Open this page in Chrome.', 'Tap the three dots, then Install app or Add to Home screen.', 'Open Stogie Squad from your home screen.']]; for (const s of ios ? [I, A] : [A, I]) list(...s); b.append(el('p', 'Everyone does this once on their own phone. After that, it opens like any other app.')); }); };
$('b-how').onclick = () => { sound.unlock(); sound.play('tap'); howTo(); };
// The card rules, in the order you need them at the table
function cardRules(b) {
  b.append(el('h3', 'Con Con')); const l = el('ul', '', 'rules'); for (const t of ['Everyone gets 14 cards. On your turn, take a card, then throw one away. Get rid of all your cards to win the game.', 'A pair is 3 or 4 of the same number in different suits, or 3 or more in a row in one suit. Jokers can be any card.', 'To go down, your first pairs have to add up to 51. An Ace, 10, Jack, Queen and King are 10 each. Every other card is its number.', 'You can take the card somebody just threw away only if you use it right then.', 'Once you\'re down, you can hit: add your cards to any pair on the table, even somebody else\'s. If you have the card a joker is standing in for, swap it and keep the joker.', 'The winner gets an X, which is −25. If you never went down, you get 100. If you did, you count the cards left in your hand.', 'A joker left in your hand is 25. Call it out after you go down and it\'s only 2.', 'Going for Con Con: 10 in a row in one suit, plus one more pair, all at once. Make it and everybody else gets 100, even if they went down.', 'After the last game, the fewest points wins.']) l.append(el('li', t)); b.append(l, el('p', 'Tap cards to pick them, then tap the button that lights up. Or drag them: around your hand, onto a pair, or onto the pile. Find pairs does the looking for you.'));
}
function howTo(only) {
  if (only) { sheet((b) => { b.append(el('h2', 'How to play')); cardRules(b); }); return; }
  sheet((b) => {
    const grid = (items) => { const g = el('div', '', 'pw'); for (const [draw, name, text] of items) { const d = el('div'), cv = document.createElement('canvas'); cv.width = cv.height = 132; const c = cv.getContext('2d'); c.scale(5, 5); c.translate(13.2, 21); draw(c); const t = el('span'); t.append(el('b', name), document.createTextNode(text)); d.append(cv, t); g.append(d); } return g; }; const A = new Cache(5), it = (k) => (c) => drawItem(c, A, k, 0, 0, 10);
    b.append(el('h2', 'How to play'), el('h3', 'Adventure'), el('p', 'Everyone runs through the island together. Slide your left thumb to move. Push further to run. Tap Jump, or hold it to go higher. Pull down in the air to slam the ground. Jump off walls, off enemies and off each other\'s heads.'), el('p', 'Get hit while small and you float off in a bubble. Shake your phone to float toward a friend, and they pop you free by touching you. If everybody is in a bubble at once, the squad loses a life.'));
    b.append(grid([[it(0), 'Match', 'Lights you up, so you can take a hit'], [it(1), 'Smoke Rings', 'Shoot rings that beat bugs, grab coins and pop friends\' bubbles'], [it(2), 'Torch Jet', 'Hold Jump in the air to fly'], [it(3), 'Gold Band', 'Nothing can hurt you for 10 seconds'], [it(5), 'Double Corona', 'Turn giant and smash through everything'], [it(4), 'Golden Leaf', 'One more life for the squad'], [(c) => { c.translate(0, -8); c.scale(0.7, 0.7); drawGoldCigar(c, A, 0, 0, 0); }, 'Golden Cigars', 'Three are hidden in every level'], [(c) => { drawHero(c, A, { x: 0, y: -2, face: 1, char: 1, anim: 'bubble', power: 'small' }); drawBubble(c, 0, -8, 0, 0, '#2f7de8'); }, 'Bubble', 'Shake to move. The circle button puts you in one if you need a lift']]));
    b.append(el('h3', 'The Big Blue'), el('p', 'One giant ocean, 12 zones, about 10 minutes. Slide your left thumb to swim any way you like. Hold Fire to shoot. Tap Dash to burst forward. Pearls open the gates, so split up and find them. Watch out for the giant shark and the kraken at the end.'), el('p', 'On a jet ski, pull down to dive, then let go to rocket out of the water. On the hydro board, hold Rise to fly, then pull down to dive-bomb whatever is below you.'));
    const pw = (k) => (c) => { c.save(); c.scale(0.76, 0.76); drawPowerIcon(c, A, k); c.restore(); }; b.append(grid([[pw(P.SKI), 'Jet Ski', 'Fast on top of the water. Hit ramps to fly'], [pw(P.FLY), 'Hydro Board', 'Fly over the sea and dive-bomb'], [pw(P.CAR), 'Sub Car', 'A sports car that drives underwater and fires rockets'], [pw(P.ORCA), 'Orca Rush', 'Ride an orca. Nothing can hurt you'], [pw(P.TURBO), 'Turbo Fins', 'Swim a lot faster'], [pw(P.STORM), 'Storm Trident', 'Lightning that jumps between enemies'], [pw(P.TORP), 'Shark Torpedo', 'Chases its target, then blows up'], [pw(P.FROST), 'Frost Ray', 'Freezes whatever it hits'], [pw(P.SHIELD), 'Pearl Shield', 'Soaks up three hits'], [pw(P.HEART), 'Heart', 'One more life for the squad'], [(c) => { c.translate(0, -8); pearl(c, 0, 0, 8); }, 'Pearls', 'Find them all to open the gate'], [(c) => { c.translate(0, -7); c.scale(0.8, 0.8); drawCrown(c, A, 0, 0, 0); }, 'Golden Crowns', 'Six are hidden in the ocean']]));
    b.append(el('h3', 'Elimination'), el('p', 'The host picks this when starting any level, and chooses how many bubbles everyone gets. Each bubble is a life. Shoot, ram and stomp the others. When your last bubble pops you\'re out, and you can watch the rest. Last one floating wins, or the first to reach the finish.'));
    b.append(el('h3', 'Balloon Battle'), el('p', 'Every kart starts with 4 balloons. Your kart drives itself forward, and you steer with your left thumb. Pull down and to the side to spin round fast, or straight down to brake and back up. Tap Drift to hop. Hold it while turning to slide round corners, then let go for a boost. Drive through cigar boxes for power-ups and tap Item to use them. Lose all 4 balloons and you come back as a smoke ghost who can still cause trouble. Last one floating wins. Shake your phone to recover faster when you spin out.'));
    b.append(grid(KITEMS.map((k, i) => [(c) => drawKartItem(c, i, 0, -9, 1), k.name, k.text]))); cardRules(b);
  });
}
const soundRows = (b) => { const r = el('div', '', 'row'), lab = (n, v) => `${n}: ${v ? 'on' : 'off'}`; r.append(btn(lab('Sound effects', sound.on), 'ghost', (x) => { sound.setSfx(!sound.on); x.textContent = lab('Sound effects', sound.on); }), btn(lab('Music', sound.musicOn), 'ghost', (x) => { sound.setMusic(!sound.musicOn); x.textContent = lab('Music', sound.musicOn); })); b.append(r); };
$('b-snd').onclick = () => { sound.unlock(); sound.play('tap'); sheet((b) => { b.append(el('h2', 'Sound')); soundRows(b); }); };
$('b-pause').onclick = () => { sound.play('tap'); menu(); };
function menu() { const cd = screen === 'cards'; sheet((b) => { b.append(el('h2', 'Menu')); const r = el('div', '', 'row'); r.append(btn('Keep playing', '', closeSheet), btn('How to play', 'ghost', () => howTo(cd))); if (host) r.append(btn(cd ? 'End this game' : kart.active ? 'Pick another arena' : 'Back to the map', 'ghost', () => { closeSheet(); if (cd) host.openLobby(); else if (kart.active) host.openArenas(); else host.quit(); })); r.append(btn('Leave the room', 'ghost', leave)); b.append(r); if (kart.active && input.motionOk) { const t = el('div', '', 'row'), lab = () => `Tilt to steer: ${input.tiltOn ? 'on' : 'off'}`; t.append(btn(lab(), 'ghost', (x) => { input.tiltOn = !input.tiltOn; store.set('tilt', input.tiltOn ? 1 : 0); x.textContent = lab(); })); b.append(t); } soundRows(b); if (!solo) b.append(el('p', cd ? 'The others wait for you on your turn.' : 'The game keeps going for everyone else while this is open.')); }); }
$('b-bub').addEventListener('pointerdown', (e) => { e.preventDefault(); input.bubbleTap = true; });
$('b-host').onclick = () => { sound.unlock(); fullscreen(); named(() => startHost(false)); }; $('b-solo').onclick = () => { sound.unlock(); fullscreen(); named(() => startHost(true)); }; $('b-join').onclick = () => { sound.unlock(); sound.play('tap'); input.askMotion(); named(() => askCode()); };
input.tiltOn = store.get('tilt', '0') === '1';

// ---------------------------------------------------------------- frame loop
const TICK = 1000 / 60; let last = 0, acc = 0;
// Older phones: if the picture is not smooth, draw it a little less sharp. If that does not help (battery saver holds phones at 30), put it back.
const pace = { n: -40, sum: 0, was: 0, back: 1000, off: false };
function smooth(dt) {
  if (pace.off || screen !== 'play' || !game.active) { pace.n = -40; pace.sum = 0; return; } if (dt > 250) return; if (++pace.n > 0) pace.sum += dt; if (pace.n < 120) return;
  const a = pace.sum / pace.n, set = (v) => { R.cap = v; resize(); }; pace.n = -40; pace.sum = 0;
  if (pace.was && a > pace.was * 0.92) { set(pace.back); pace.off = true; return; } pace.was = 0;
  if (a > 21 && R.cv.height > 560) { pace.was = a; pace.back = R.cap || 1000; set(Math.round(R.cv.height * 0.76)); }
}
function frame(now) {
  requestAnimationFrame(frame); if (last) smooth(now - last); if (!last) last = now; let el = clamp(now - last, 0, 120); const whole = Math.round(el / TICK) * TICK; if (whole && Math.abs(el - whole) < 4) el = whole; acc += el; last = now; /* a steady screen gets steady steps, so nothing judders */ let n = 0;
  while (acc >= TICK - 0.01 && n++ < 6) { acc -= TICK; tick(); } if (n >= 6) acc = 0;
  try { draw(); } catch (e) { if (!frame.err) { frame.err = 1; console.error(e); } }
}
function tick() {
  if (link && !host && ++beat % 90 === 0) { link.send({ k: 'hi' }); const q = performance.now() - heard; if (q > 15000) { link.close(); return; } if (q > 3500) note('Waiting for the host\'s phone…'); }
  if (host) host.tick(); const inp = input.read(), menu = !$('sheet').hidden; if (menu) Object.assign(inp, { left: false, right: false, down: false, a: false, b: false, run: false, steer: 0, ax: 0, ay: 0 }); game.motionOk = input.motionOk; kart.motionOk = input.motionOk;
  if (game.active) { game.step(inp); if (game.sea) { if (game.time % 6 === 0) { const q = game.me.ride === P.FLY ? 'Rise' : game.me.ride === P.SKI && game.L.sky(game.me.x) ? 'Jump' : 'Dash'; if (labels.p !== q) { labels.p = q; $('btn-a').firstChild.textContent = q; } } } else if (game.time % 12 === 0) { const p = game.me.power; if (labels.p !== p) { labels.p = p; $('btn-b').firstChild.textContent = p === 'smoke' ? 'Puff' : 'Run'; } } } else labels.p = null;
  if (kart.active) kart.step(inp, menu);
}
function draw() {
  if (screen === 'cards') return;
  if (kart.active && screen === 'play') { if (KR) KR.draw(kart); return; }
  if (screen === 'map' && game.map) map.draw(game.map, game.players, game.pid);
  else if (game.active && (screen === 'play' || screen === 'end')) (game.sea ? SR : R).draw(game);
  else R.title(game.players.length ? game.players.map((p) => p.char) : [0, 1, 2, 3, 4, 5]);
}
const resize = () => { R.resize(); if (KR) KR.resize(); }; addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('pointerdown', () => sound.unlock(), { passive: true });
document.addEventListener('touchmove', (e) => { if (!e.target.closest('#sh-body, .end, .lobby, #s-arena, #c-score')) e.preventDefault(); }, { passive: false });
document.fonts?.ready.then(() => { R.chunks = null; });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) {
  const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; fresh = true; if (screen === 'title') location.reload(); }); navigator.serviceWorker.register('sw.js').catch(() => {});
}
requestAnimationFrame(frame); go('title'); try { sessionStorage.removeItem('retry'); } catch { /* private mode */ }
const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase(); if (invited.length === CODE_LEN && [...invited].every((c) => CODE_LETTERS.includes(c))) { history.replaceState(null, '', location.pathname + (new URLSearchParams(location.search).get('net') || new URLSearchParams(location.search).get('ph') ? location.search.replace(/room=[^&]*&?/, '') : '')); named(() => askCode(invited)); }
window.__sq = { get host() { return host; }, game, kart, cards, input, get KR() { return KR; }, R, get screen() { return screen; } };
