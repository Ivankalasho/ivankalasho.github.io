// Boot, menus and the frame loop.
import { VERSION } from './version.js';
import { CHARS, MAX_PLAYERS, NAMED, clamp } from './const.js';
import { Host, cleanName } from './host.js';
import { SeaGame } from './ocean/ogame.js';
import { SeaRenderer } from './ocean/orender.js';
import { drawPowerIcon, drawCrown, pearl } from './ocean/oart.js';
import { P } from './ocean/omap.js';
import { joinRoom, CODE_LETTERS, CODE_LEN, LOCAL } from './net.js';
import { Crew } from './crew.js';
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
import { money } from './cards/poker.js';
import { deckSheets, drawCard } from './cards/cart.js';
import { PusoyTable } from './cards/ptable.js';
import { pusoySetup } from './cards/psetup.js';
import { levelRow, levelOf, GRADES } from './cards/levels.js';
import { SpadesTable } from './cards/stable.js';
import { spadesSetup } from './cards/ssetup.js';
import { SpadesSchool } from './cards/slearn.js';
import { GammonTable } from './cards/gtable.js';
import { gammonSetup } from './cards/gsetup.js';
import { drawShelf } from './cards/gart.js';
import { BonesTable } from './cards/btable.js';
import { LastTable } from './cards/ltable.js';
import { FakerTable } from './cards/ftable.js';
import { drawShelf as fakerShelf } from './cards/fart.js';
import { GunScreen, gunSetup, infSetup } from './gun/gscreen.js';
import { bonesSetup, lastSetup, fakerSetup } from './cards/partyset.js';
import { drawShelf as bonesShelf, boneSheets } from './cards/bart.js';
import { drawShelf as lastShelf, lastSheets } from './cards/lart.js';
import { drawChip } from './cards/chips.js';
import { Chat } from './chat.js';
import { Listing, Finder } from './board.js';
import { Toss } from './toss.js';

const $ = (id) => document.getElementById(id), show = (id, v = true) => { $(id).hidden = !v; };
const store = { get(k, d) { try { return localStorage.getItem('stogie-' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('stogie-' + k, v); } catch { /* private mode */ } } };
const touch = matchMedia('(pointer: coarse)').matches;

const sound = new Sound(), R = new Renderer($('view')), SR = new SeaRenderer(R), map = new MapView(R), input = new Input($('s-play'));
let host = null, crew = null, link = null, screen = 'title', code = null, solo = false, wake = null, KR = null, kloading = null;
// Room codes have no vowels, so four letters like that are somebody's room code, not their name
const codeish = (v) => v.length === CODE_LEN && [...v.toUpperCase()].every((c) => CODE_LETTERS.includes(c));
const me = { name: cleanName(store.get('name', CHARS[+store.get('char', 0)]?.name || 'Rico')), char: +store.get('char', 0) || 0, named: !!store.get('name', '') && !codeish(store.get('name', '')) };

const io = {
  send: (m) => link && link.send(m), sendFast: (m) => link && link.sendFast(m),
  sfx: (n, v, a) => sound.play(n, v, a), music: (n) => sound.music(n),
  buzz: (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch { /* unsupported */ } },
  phase: onPhase,
};
const game = new SeaGame(io), kart = new KartGame(io), cards = new CardTable($('s-cards'), { send: io.send, sfx: io.sfx, buzz: io.buzz, note: (t) => note(t), bust: (c, n) => bust(c, n), host: () => host, open: () => { game.active = kart.active = false; game.ended = kart.ended = null; gunS.leave(); busy(null); closeSheet(); go('cards'); }, menu: () => menu(), sheet: (f) => sheet((b) => f(b, btn)), close: () => closeSheet(), end: (m) => showCardEnd(m) });
const pusoy = new PusoyTable($('s-pusoy'), { send: io.send, sfx: io.sfx, buzz: io.buzz, note: (t) => note(t), covered: () => !$('sheet').hidden, bust: (c, n) => bust(c, n), host: () => host, open: () => { game.active = kart.active = false; game.ended = kart.ended = null; gunS.leave(); busy(null); closeSheet(); go('pusoy'); }, menu: () => menu(), sheet: (f) => sheet((b) => f(b, btn)), close: () => closeSheet(), end: (m) => showPusoyEnd(m), get: (k) => store.get(k, ''), set: (k, v) => store.set(k, v) });
const spades = new SpadesTable($('s-spades'), { send: io.send, sfx: io.sfx, buzz: io.buzz, note: (t) => note(t), covered: () => !$('sheet').hidden, bust: (c, n) => bust(c, n), host: () => host, open: () => { game.active = kart.active = false; game.ended = kart.ended = null; gunS.leave(); busy(null); closeSheet(); go('spades'); }, menu: () => menu(), sheet: (f) => sheet((b) => f(b, btn)), close: () => closeSheet(), end: (m) => showSpadesEnd(m), setup: () => pickSpades(), get: (k) => store.get(k, ''), set: (k, v) => store.set(k, v) });
const gammon = new GammonTable($('s-gammon'), { send: io.send, sfx: io.sfx, buzz: io.buzz, note: (t) => note(t), covered: () => !$('sheet').hidden, bust: (c, n) => bust(c, n), host: () => host, open: () => { game.active = kart.active = false; game.ended = kart.ended = null; gunS.leave(); busy(null); closeSheet(); go('gammon'); }, menu: () => menu(), sheet: (f) => sheet((b) => f(b, btn)), close: () => closeSheet(), end: (m) => showGammonEnd(m), setup: () => pickGammon(), get: (k) => store.get(k, ''), set: (k, v) => store.set(k, v) });
const party = (name, end, setup) => ({ send: io.send, sfx: io.sfx, buzz: io.buzz, note: (t) => note(t), bust: (c, n) => bust(c, n), host: () => host, open: () => { game.active = kart.active = false; game.ended = kart.ended = null; gunS.leave(); busy(null); closeSheet(); go(name); }, menu: () => menu(), close: () => closeSheet(), end, setup, toss: (p) => toss.open(p), get: (k, d) => store.get(k, d), set: (k, v) => store.set(k, v) });
const bones = new BonesTable($('s-bones'), party('bones', (m) => showBonesEnd(m), () => pickBones())), last1 = new LastTable($('s-last'), party('last', (m) => showLastEnd(m), () => pickLast())), faker = new FakerTable($('s-faker'), party('faker', (m) => showFakerEnd(m), () => pickFaker())), tables = { cards, pusoy, spades, gammon, bones, last: last1, faker };
const gunS = new GunScreen($('s-gun'), { send: io.send, sendFast: io.sendFast, buzz: io.buzz, sfx: io.sfx, note: (t) => note(t), sound, host: () => host, open: () => { game.active = kart.active = false; game.ended = kart.ended = null; busy(null); closeSheet(); sound.music(null); go('gun'); }, menu: () => menu(), setup: (inf) => (inf ? pickInf() : pickGun()), get: (k, d) => store.get(k, d), set: (k, v) => store.set(k, v) });
const chat = new Chat({ send: (m) => { if (!link) return false; link.send(m); return true; }, sfx: io.sfx, note: (t) => note(t), me: () => game.pid, seat: (p) => tables[screen]?.seat(p) || null });
const tossing = () => !!link && !school.on && (atTable(screen) || screen === 'lobby' || screen === 'end');
const toss = new Toss({ send: io.send, sfx: io.sfx, buzz: io.buzz, note: (t) => note(t), me: () => game.pid, folk: () => game.players, face: (cv, c, how) => (cv.pose ? cv.pose(how) : bust(cv, c, how)), on: tossing, shy: () => store.get('toss', '1') === '0', did: () => store.set('tossed', 1) });
$('ch-toss').append(toss.icon()); $('ch-toss').onclick = () => { chat.close(); toss.open(-1); };
let beat = 0;
const onMsg = (m) => { if (!m || typeof m !== 'object') return; if (m.k === 'hi') return; if (m.k === 'old') { outdated(); return; } if (m.k === 'why') { note(m.t); return; } if (m.k === 'welcome' && m.uid) setUid(m.uid); if (m.k === 'chat' || m.k === 'chats') chat.msg(m); else if (m.k === 'toss') toss.msg(m); else if (m.k[0] === 'K') kart.msg(m); else if (m.k[0] === 'W') gunS.msg(m); else if (m.k[0] === 'C') cards.msg(m); else if (m.k[0] === 'P') pusoy.msg(m); else if (m.k[0] === 'S') spades.msg(m); else if (m.k[0] === 'G') gammon.msg(m); else if (m.k[0] === 'D') bones.msg(m); else if (m.k[0] === 'U') last1.msg(m); else if (m.k[0] === 'F') faker.msg(m); else { game.msg(m); if (m.k === 'welcome' || m.k === 'lobby') { kart.msg(m); gunS.msg(m); } } };

// ---------------------------------------------------------------- screens
const SCREENS = ['title', 'rooms', 'keys', 'lobby', 'map', 'arena', 'play', 'cards', 'pusoy', 'spades', 'gammon', 'bones', 'last', 'faker', 'gun', 'end'], TABLES = Object.keys(tables), atTable = (s) => TABLES.includes(s);
let fresh = false; // a newer version has been downloaded
function go(s) {
  if (s === 'title' && fresh && !back) { location.reload(); return; }
  if (school.on && s !== screen && !['title', 'rooms', 'keys', 'lobby', 'end'].includes(s)) { school.close(); setTimeout(() => note('The game is starting! Finish the guide later, under How to play.'), 300); } screen = s; for (const n of SCREENS) show('s-' + n, n === s); document.body.classList.toggle('wide', ['map', 'play', 'arena', 'gun', 'end'].includes(s) || atTable(s)); document.body.classList.toggle('cards', atTable(s)); document.body.classList.toggle('alone', !code); show('b-chat', s === 'map' || s === 'arena');
  toss.clear(); show('ch-toss', tossing()); clearTimeout(go.tip); const tip = () => { if (s === 'pusoy' && pusoy.busyShow) { go.tip = setTimeout(tip, 3000); return; } if (school.on) { go.tip = setTimeout(tip, 5000); return; } if (screen === s && $('sheet').hidden && !chat.on) { store.set('tossed', 1); note('Tap somebody\'s picture to throw something at them.'); } }; if (atTable(s) && !store.get('tossed', '')) go.tip = setTimeout(tip, 9000);
  const kv = s === 'play' && kart.active; $('gl').hidden = $('over').hidden = !kv; $('view').hidden = kv || atTable(s) || s === 'gun'; if (s !== 'gun') { gunS.leave(); if (s !== 'lobby') gunS.free(); } else sound.music(null); for (const n of TABLES) if (s !== n) tables[n].close();
  if (s === 'lobby') setTimeout(async () => { try { await deckSheets(); await boneSheets().bbig; await lastSheets().big; } catch { /* the tables try again */ } }, 1500); // the cards are ready before anybody deals
  lookAround(s); if (s === 'title') { show('b-back', !back && !!trail()); sound.music('title'); } if (atTable(s)) sound.music('cards'); if (s === 'map' || s === 'lobby' || s === 'arena') sound.music('map');
}
function note(t) { const n = $('note'); if (!t) { n.classList.remove('on'); return; } n.textContent = t; n.classList.add('on'); clearTimeout(note.t); note.t = setTimeout(() => n.classList.remove('on'), 3200); }
const busy = (t) => { show('busy', !!t); show('b-stop', false); if (t) $('busy').querySelector('p').textContent = t; };

function onPhase(p, m) {
  if (p === 'welcome') { busy(null); if (!m.re && screen !== 'lobby') go('lobby'); renderLobby(); }
  else if (p === 'full') { busy(null); leave(); note('That game is full right now.'); }
  else if (p === 'lobby') { if (m.phase === 'lobby' && screen !== 'lobby' && screen !== 'keys') { game.active = kart.active = false; game.ended = kart.ended = null; gunS.leave(); go('lobby'); } if (screen === 'play' && game.active && !kart.active) show('b-bub', game.players.length > 1 && !game.elim); renderLobby(); renderArenas(); }
  else if (p === 'map') { if (m.phase === 'map') { if (screen !== 'map') { kart.active = false; game.ended = kart.ended = null; go('map'); } renderMapBar(); } }
  else if (p === 'play') { kart.active = false; input.kart = false; input.shakeN = 0; input.free = game.sea; closeSheet(); if (game.sea) labels('Fire', 'Dash'); else labels('Run', 'Jump'); labels.p = null; go('play'); show('b-bub', game.players.length > 1 && !game.elim); }
  else if (p === 'end') setTimeout(() => { if (game.ended === m) showEnd(m); }, 700);
  else if (p === 'arena') { game.active = kart.active = false; game.ended = kart.ended = null; gunS.leave(); go('arena'); renderArenas(); getKR().catch(() => {}); }
  else if (p === 'kplay') { game.active = false; input.free = false; input.kart = true; labels('Item', 'Drift'); show('b-bub', false); startKartView(); go('play'); }
  else if (p === 'kend') setTimeout(() => { if (kart.ended === m) showKartEnd(m); }, 2200);
}
function labels(b, a) { $('btn-b').firstChild.textContent = b; $('btn-a').firstChild.textContent = a; }

// ---------------------------------------------------------------- starting and leaving
const loopback = () => { const h = { id: 'me', local: true, onmsg() {}, onclose() {}, send: (m) => onMsg(m), sendFast: (m) => onMsg(m), close() { h.onclose(); } }; return { h, c: { send: (m) => h.onmsg(m), sendFast: (m) => h.onmsg(m), close: () => h.onclose() } }; };

// This phone runs the room from here on: a new one, or one it takes over with everything in it
function lead(h) { host = h; back = null; listing.set(!!code && h.lock.mode !== 'code'); game.isHost = kart.isHost = gunS.g.isHost = true; const lb = loopback(); link = lb.c; host.connect(lb.h); }
const greet = (re) => link.send({ k: 'hello', v: VERSION, uid, d: dev, name: me.name, char: me.char, ...(re ? { re: 1, pid: game.pid, run: gunS.active ? gunS.g.run : kart.active ? kart.run : game.active ? game.run : 0, at: screen } : {}) });
async function startHost(alone) {
  sound.unlock(); keepAwake(); solo = alone; $('netstate').textContent = ''; code = null;
  if (!alone) {
    busy('Rolling up a room…'); const c = crew = newCrew();
    try { code = await c.open((s) => { if (s !== 'taken') $('netstate').textContent = s === 'offline' ? 'Reconnecting so more friends can join…' : ''; }); } catch (e) { c.leave(); if (crew === c) crew = null; busy(null); note(navigator.onLine === false ? 'You\'re offline. Connect to the internet to start a room.' : 'Couldn\'t open a room. Check your connection and try again.'); console.warn(e); return; }
  }
  const h = new Host(code); h.lock = { ...who }; lead(h); greet(); setTimeout(remember, 0, true); if (alone) { host.addBot(); host.addBot(); } busy(null); go('lobby'); renderLobby(true);
}
// Everything the room needs from this phone when the host's phone comes and goes (see crew.js)
let lostT = 0;
const newCrew = () => new Crew({
  uid, people: () => host?.people() || [], freeze: () => host.freeze(), mark: () => host?.mark() || '', clock: () => host?.clock || 0, live: () => !!host?.live(),
  join: (l, u) => (u === undefined ? host.connect(l) : host.adopt(u, l)),
  lead: (text, by, gone) => { const from = by === '?' ? '' : by, h = Host.thaw(text, gunS.active ? Math.round(gunS.g.t) : kart.active ? kart.t : game.active ? game.t : undefined), was = [...h.slots.values()].find((s) => s.uid === from); lead(h); greet(true); keepAwake(); busy(null); if (gone && was) setTimeout(() => { if (host === h) h.drop(was.pid, false, true); }, 0); recast(from, gone); },
  down: () => { host = null; listing.set(false); game.isHost = kart.isHost = gunS.g.isHost = false; },
  follow: (l, by) => { const from = by === '?' ? '' : by; back = null; link = l; l.onmsg = onMsg; clearTimeout(lostT); busy(null); greet(true); recast(from); },
  lost: () => { clearTimeout(lostT); if (back) return; lostT = setTimeout(() => { if (crew?.back) { busy('Lost the room for a second. Getting you back in…'); stopper('Leave the room'); } }, 700); },
  looking: (t) => { if (crew?.back && !$('busy').hidden && t === 'offline') { busy('Waiting for the internet…'); stopper(back ? 'Not now' : 'Leave the room'); } },
  fail: () => { const b = back; leave(!b); note(b ? 'That game is over.' : 'Lost the connection. Tap "Back to your game" to hop back in.'); },
  ready: async () => { if (back && !back.live && await newer()) await update(); },
  door: (s) => { $('netstate').textContent = s === 'offline' ? 'Reconnecting so more friends can join…' : ''; },
});
// Who runs the room changed: buttons that only the host has come and go. If the host only looked away for a moment, nobody needs to hear about it.
const stopper = (t) => { $('b-stop').textContent = t; show('b-stop', true); };
let told = '', ended = null;
function recast(from, gone) {
  told ||= from;  tables[screen]?.recast(); renderLobby(); renderMapBar(); renderArenas(); if (screen === 'gun' && gunS.ended) gunS.finish(gunS.ended); if (screen === 'end' && ended) { const on = sound.on; sound.on = false; ended(); sound.on = on; }
  clearTimeout(recast.t); recast.t = setTimeout(() => { const now = crew?.lead || ''; if (!now) return; if (told && told !== now && link) note(host ? (now === crew.owner && !gone ? 'You\'re the host again.' : 'You\'re the host now.') : `${nameOf(now) || 'Somebody else'} is the host now.`); told = now; }, gone ? 400 : 3500);
}
const nameOf = (u) => game.players.find((p) => p.u === u)?.name;
const SEARCH = {
  looking: (c) => `Finding room ${c}…`, found: () => 'Found it! Connecting…', offline: () => 'Waiting for the internet…',
  missing: (c) => `No answer from ${c} yet. Check the letters, and ask the host to have the game open on their screen. Still trying…`,
  blocked: () => 'Found the room, but one of your networks is blocking the connection. Try switching your phone between Wi-Fi and cell service. Still trying…',
};
let search = null;
// from: whose game it is, when it was picked from the list
async function startJoin(c, from = '') {
  sound.unlock(); keepAwake(); solo = false; if (search) search.stop(); const s = search = joinRoom(c, (t) => { if (search === s || !search) { busy(from && t !== 'offline' && t !== 'blocked' ? `Joining ${from}'s game…` : SEARCH[t](c)); stopper(from ? 'Stop' : 'Change the code'); } }); s.from = from;
  try { const l = await s.done; if (search !== s) { l.close(); return; } search = null; code = c; game.isHost = kart.isHost = gunS.g.isHost = false; { const t = mine(c); if (t) setUid(t.uid); } crew = newCrew(); told = ''; link = crew.join(c, l); link.onmsg = onMsg; greet(); remember(); sound.play('join'); }
  catch (e) { if (search !== s) return; search = null; busy(null); console.warn(e); note(e.type === 'missing' || e.type === 'peer-unavailable' ? (from ? `${from}'s game isn't answering. They may have closed it.` : `No room called ${c}. Check the code with the host.`) : e.type === 'offline' ? 'No internet right now. Try again in a moment.' : 'Couldn\'t get through. Switch your phone between Wi-Fi and cell service, then try again.'); if (from) go('rooms'); else if (screen !== 'keys') go('title'); }
}
$('b-stop').onclick = () => { const s = search, b = back; search = null; if (s) s.stop(); busy(null); if (b) { back = null; if (crew) leave(true); else go('title'); return; } if (crew) leave(); if (s?.from) go('rooms'); else askCode(''); };
// Lets the host recognise this phone when it comes back, so nobody shows up twice.
let uid = (() => { const id = Math.random().toString(36).slice(2, 12); try { const old = sessionStorage.getItem('sq-uid'); if (old) return old; sessionStorage.setItem('sq-uid', id); } catch { /* private mode */ } return id; })();
const setUid = (u) => { if (u === uid) return; uid = u; if (crew) crew.rename(u); try { sessionStorage.setItem('sq-uid', u); } catch { /* private mode */ } }; // back in an old chair: the host tells which
// keep: this phone still remembers the game, so there's a button on the front page to go back
function leave(keep) { if (keep !== true) forget(); back = null; listing.set(false); const c = crew; crew = null; if (c) c.leave(); link = host = null; clearTimeout(recast.t); clearTimeout(lostT); told = ''; game.isHost = kart.isHost = gunS.g.isHost = false; game.active = kart.active = false; game.ended = kart.ended = null; gunS.leave(); game.pid = -1; game.players = []; closeSheet(); busy(null); chat.clear(); toss.clear(); if (KR) KR.clear(); go('title'); }
let hidTime = 0;
async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* not allowed right now */ } }
// Looking away: if this phone runs the room, another one takes over right now. Coming back: catch up, and the room comes back too.
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidTime = performance.now(); crew?.hide(); remember(true); return; } listing.refresh(); finder.refresh(); if (link) keepAwake(); remember(); sound.unlock(); last = 0; const away = performance.now() - hidTime; crew?.show(away); if (host && code && away > 1500 && screen === 'lobby' && game.players.filter((p) => !p.bot).length < 2) note('Your room is open. Stay on this screen while friends join.'); });
addEventListener('online', () => crew?.show(0));
// A hidden page stops drawing, so keep the line open from a timer while someone is off sending the link or answering a text. In a game that's
// for 10 seconds: after that they count as gone and a computer plays for them, until they are back.
let hidAt = 0; setInterval(() => { if (!document.hidden) { hidAt = 0; return; } if (!link || host) return; hidAt ||= performance.now(); if ((screen !== 'play' && screen !== 'gun' && !atTable(screen)) || performance.now() - hidAt < 10000) link.send({ k: 'hi' }); }, 1500);
addEventListener('pagehide', () => { if (host) crew?.hide(); remember(true, true); if (!host && crew) crew.quit(); });
function fullscreen() { if (!touch || matchMedia('(display-mode: standalone)').matches || navigator.standalone) return; const d = document.documentElement; try { d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen_lock()).catch(() => {}); } catch { /* iPhone Safari has no page fullscreen */ } }
const screen_lock = () => window.screen.orientation?.lock?.('landscape').catch(() => {});

// ---------------------------------------------------------------- coming back
// A phone that looks away for a while may close the game completely to save memory. So it writes down which room it is in and, when it runs the
// room or keeps a spare copy, the game itself. Opening it again goes straight back in: into the room if somebody is there, or on with the copy.
const TEST = new URLSearchParams(location.search), KEEPS = !LOCAL || TEST.has('resume'), nap = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
let back = null; // on the way back in
const trail = () => { if (!KEEPS) return null; try { const t = JSON.parse(store.get('room', '') || 'null'); return t && Date.now() - t.at < 12 * 3600000 && typeof t.uid === 'string' ? t : null; } catch { return null; } };
// Open in another window right now? Then that one is playing, and this one is somebody else.
const mine = (c) => { const t = trail(); return t && t.code === c && Date.now() - t.on > 4000 ? t : null; };
const forget = () => { if (!KEEPS) return; store.set('room', ''); store.set('game', ''); };
let bigAt = 0;
function remember(big, closing) {
  if (!KEEPS || !link || back || (code && !crew)) return; const now = Date.now(), live = game.active || kart.active || gunS.active; if (big !== true && now - bigAt > (live ? 30000 : 8000)) big = true;
  store.set('room', JSON.stringify({ v: VERSION, at: now, on: closing || document.hidden ? 0 : now, uid, code: code || '', live, net: code ? crew.trail : null })); if (big !== true) return; bigAt = now; const text = code ? crew.copy : host?.freeze() || ''; if (text) store.set('game', text);
}
setInterval(remember, 1500);
// Is there a newer version of the game out there? Then get it, and the page starts again with it.
async function newer() { if (fresh) return true; try { const r = await navigator.serviceWorker?.getRegistration(); if (!r) return false; await Promise.race([r.update(), nap(4000)]); return fresh || !!(r.installing || r.waiting); } catch { return false; } }
async function update() { busy('Getting the newest version…'); for (let i = 0; i < 60 && !fresh; i++) await nap(500); if (!fresh) return; location.reload(); await nap(20000); }
// The host has another version. If ours is the old one, get the new one and come right back.
async function outdated() { remember(); const t = trail(), c = crew; crew = null; c?.leave(); link = null; busy('Checking your version…'); if (t && await newer()) await update(); leave(); note('The host has an older version of the game. Ask them to leave the room, close the game and open it again.'); }
async function comeBack() {
  const t = trail(); if (!t) return; let text = store.get('game', ''); back = t; for (const e of ['click', 'touchend']) addEventListener(e, () => { sound.unlock(); if (link) fullscreen(); }, { once: true, capture: true }); // nobody has touched the screen yet, and phones only allow sound after a touch
  busy('Getting you back into your game…'); stopper('Not now'); setUid(t.uid); const alone = !t.code || !t.net?.ids.some(([u]) => u !== t.net.me);
  if (alone && !t.live && await newer()) await update(); if (back !== t) return;
  // Made by another version: cards carry on, but a game that was running is not worth the risk
  try { if (text) { const h = Host.thaw(text); if (t.v !== VERSION && (h.km || h.world)) { h.openLobby(); text = h.freeze(); } } } catch (e) { console.warn(e); text = ''; }
  told = ''; game.isHost = kart.isHost = gunS.g.isHost = false; if (!text && alone) { back = null; forget(); busy(null); go('title'); return; }
  if (!t.code) { solo = true; code = null; lead(Host.thaw(text)); greet(); busy(null); keepAwake(); return; } solo = false; code = t.code; crew = newCrew(); keepAwake(); crew.resume(t.net, text);
}
$('b-back').onclick = () => { sound.unlock(); sound.play('tap'); fullscreen(); comeBack(); };
// Opened on two screens at once, a phone would fight itself for its seat. This tells the host it's the same one.
const dev = store.get('dev', '') || (() => { const d = Math.random().toString(36).slice(2, 12); store.set('dev', d); return d; })();

// ---------------------------------------------------------------- open games
const LOCKS = { open: [() => 'Anyone can join', 'Anyone', 'They see your game in the list and tap it. That\'s all.'], pass: [(p) => `Passcode ${p}`, 'Passcode', 'They see your game in the list and type your 4 numbers.'], code: [() => 'Code only', 'Code only', 'Your game isn\'t in the list. They need your link or the room code.'] };
const who = { mode: LOCKS[store.get('lock', 'open')] ? store.get('lock', 'open') : 'open', pass: /^\d{4}$/.test(store.get('pass', '')) ? store.get('pass', '') : String(1000 + Math.floor(Math.random() * 9000)) };
const listing = new Listing({ code: () => code, pass: () => host?.lock.pass || '', info: () => { if (!host) return {}; const S = [...host.slots.values()], s = S.find((q) => q.uid && q.uid === crew?.owner) || S.find((q) => q.link?.local) || {}, C = host.crowd, lock = host.lock.mode !== 'open'; return { v: VERSION, r: host.rid, t: crew?.term || 0, h: s.name || 'Somebody', c: s.char || 0, g: host.playing, n: C.n, b: C.b, f: C.f ? 1 : 0, l: lock ? 1 : 0, ...(lock ? {} : { code }) }; } });
const finder = new Finder(() => renderRooms());
function lookAround(s) { if (s === 'rooms') { finder.start(5000); renderRooms(); } else if (s === 'title') finder.start(20000); else if (s !== 'keys') finder.stop(); }
const rows = new Map();
function renderRooms() {
  const l = finder.list, n = $('n-open'); n.hidden = !l.length; n.textContent = `${l.length} open`; if (screen !== 'rooms') return; const box = $('rm-list'), ids = new Set(l.map((r) => r.id)); for (const [id, e] of rows) if (!ids.has(id)) { e.remove(); rows.delete(id); }
  for (const r of l) {
    let e = rows.get(r.id); if (!e) { e = el('button', '', 'rm'); e.append(document.createElement('canvas'), el('span'), el('em')); e.onclick = () => pickRoom(e.r); rows.set(r.id, e); } const g = shelf.find((q) => q[0] === r.game), key = r.game + r.char; e.r = r;
    if (e.pic !== key) { e.pic = key; const cv = e.firstChild, [c1, c2] = g ? g[3] : ['#7a4bd0', '#2c1470']; e.style.setProperty('--c1', c1); e.style.setProperty('--c2', c2); if (g) { cv.width = 118 * 2; cv.height = 74 * 2; const c = cv.getContext('2d'); c.scale(2, 2); bcache.time = 40; g[4](c, bcache); } else bust(cv, clamp(r.char, 0, CHARS.length - 1)); }
    const [, t, pill] = e.children, old = r.v !== VERSION; t.textContent = ''; t.append(el('b', `${r.name}'s game`), el('small', `${g ? g[1] : 'In the lobby'} · ${r.n} of ${MAX_PLAYERS} in`)); pill.textContent = old ? 'Update' : r.full ? 'Full' : r.lock ? 'Passcode' : 'Join'; pill.className = r.full ? 'no' : r.lock ? 'lk' : ''; e.setAttribute('aria-label', `${r.name}'s game, ${g ? g[1] : 'in the lobby'}, ${r.n} in, ${pill.textContent}`); box.append(e);
  }
  box.hidden = !l.length; const none = $('rm-none'), wait = finder.state === 'looking'; none.hidden = !!l.length; none.classList.toggle('wait', wait); none.querySelector('p').textContent = wait ? 'Looking for open games…' : finder.state === 'offline' ? 'No internet right now. Still trying…' : 'Nobody has an open game right now.'; show('b-rmhost', finder.state === 'ok');
}
function pickRoom(r) {
  sound.unlock(); sound.play('tap'); const go2 = (c) => (me.named ? getIn(c, r.name) : askName({ title: 'Your name', sub: 'Type your own name and you\'re in.', ok: 'Join', room: c, done: () => getIn(c, r.name), back: () => go('rooms') }));
  if (r.v !== VERSION) { busy('Checking your version…'); newer().then(async (y) => { if (y) await update(); busy(null); note('That game runs on another version. Ask them to leave the room, close the game and open it again.'); }); return; }
  if (!r.lock) { go2(r.code); return; }
  ask({ title: 'Passcode', sub: `The 4 numbers for ${r.name}'s game`, max: 4, isCode: true, digits: true, ok: 'Join', back: () => go('rooms'), done: async (v) => { const k = kp; busy('Checking…'); const a = await finder.knock(finder.list.find((q) => q.id === r.id) || r, v); if (kp !== k || screen !== 'keys') return; busy(null); if (a.a === 'in') go2(a.code); else wrong(a.a === 'no' ? 'That\'s not it. Try again.' : a.a === 'wait' ? 'Too many tries. Wait a minute, then try again.' : 'Their phone isn\'t answering. Try again in a moment.'); } });
}
$('b-roomsback').onclick = () => { sound.play('tap'); go('title'); }; $('b-code').onclick = () => { sound.play('tap'); askCode('', 'rooms'); }; $('b-rmhost').onclick = () => $('b-host').onclick();
// Who can come in: the host picks, and the phone remembers it for next time
function lockSheet() {
  if (!host) return; let mode = host.lock.mode; const n = el('input', '', 'num'); n.type = 'text'; n.inputMode = 'numeric'; n.autocomplete = 'off'; n.maxLength = 4; n.enterKeyHint = 'done'; n.value = host.lock.pass || who.pass; n.setAttribute('aria-label', 'Passcode, 4 numbers'); let good = n.value;
  sheet((b) => {
    b.append(el('h2', 'Who can join?')); const row = el('div', '', 'pick3'), pr = el('div', '', 'passrow'), cards = Object.entries(LOCKS).map(([k, [, t, d]]) => { const c = el('button', '', 'opt'); c.dataset.m = k; c.append(el('b', t), el('span', d)); c.onclick = () => { sound.play('tap'); mode = k; save(); }; row.append(c); return [c, k]; });
    const save = () => { Object.assign(who, { mode, pass: good }); store.set('lock', mode); store.set('pass', good); if (host) { host.lock = { ...who }; listing.set(!!code && mode !== 'code'); } for (const [c, k] of cards) { c.classList.toggle('on', k === mode); c.setAttribute('aria-pressed', k === mode); } pr.classList.toggle('off', mode !== 'pass'); if (screen === 'lobby') renderLobby(); };
    n.onfocus = () => { n.value = ''; }; n.oninput = () => { n.value = n.value.replace(/\D/g, '').slice(0, 4); if (n.value.length === 4) { good = n.value; mode = 'pass'; save(); n.blur(); } }; n.onblur = () => { n.value = good; }; n.onkeydown = (e) => { if (e.key === 'Enter') n.blur(); }; n.onclick = () => { if (mode !== 'pass') { mode = 'pass'; save(); } };
    pr.append(el('span', 'Passcode'), n, el('small', 'Tap it to change it.')); const bar = el('div', '', 'gobar'); bar.append(el('p', 'Your link and the room code always work, without a passcode.', 'say'), btn('Done', '', closeSheet)); b.append(row, pr, bar); save();
  });
}
// Came in while a game is on? If a computer player sits there, take over its chair.
const chair = () => { const m = ['spades', 'gammon', 'bones', 'last', 'faker'].includes(screen) && link ? tables[screen].m : null; return m && m.i < 0 && !m.rec && m.s.find((s) => s.b && !s.g) || null; };
setInterval(() => { const s = $('sheet').hidden && !school.on && !chat.on ? chair() : null; show('b-seat', !!s); if (s) { $('b-seat').dataset.g = screen; const t = `Take ${s.n}'s seat and play`; if ($('b-seat').textContent !== t) $('b-seat').textContent = t; } }, 300);
$('b-seat').onclick = () => { sound.unlock(); sound.play('item'); show('b-seat', false); io.send({ k: 'seat' }); };

// ---------------------------------------------------------------- typing (the phone's own keyboard)
let kp = null; const kin = $('k-in');
const tidy = (v) => (kp.digits ? v.replace(/\D/g, '') : kp.code ? [...v.toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).join('') : v.replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/^\s+/, '')).slice(0, kp.max);
function ask({ title, sub, max, isCode = false, digits = false, value = '', ok, done, back, check = null, alt = null }) {
  kin.inputMode = digits ? 'numeric' : 'text'; kp = { max, code: isCode, digits, done, back, check }; $('k-sub').classList.remove('err'); show('k-cells', isCode); show('k-tag', !isCode); show('k-alt', !!alt); $('k-alt').onclick = () => { sound.play('tap'); alt(); }; $('k-title').textContent = title; $('k-sub').textContent = sub; $('k-ok').textContent = ok; kin.className = isCode ? 'code' : ''; kin.autocapitalize = isCode ? 'characters' : 'words'; kin.placeholder = isCode ? '' : 'Type your name'; kin.value = value; typed(); go('keys'); kin.focus();
}
function typed() { const v = tidy(kin.value); $('k-ok').disabled = kp.code ? v.length < kp.max : !v.trim(); if (kp.code) [...$('k-cells').children].forEach((e, i) => { e.textContent = v[i] || ''; e.classList.toggle('at', i === Math.min(v.length, kp.max - 1)); }); return v; }
function submitKeys() { const k = kp, v = typed().trim(); if (!k || $('k-ok').disabled) return; const no = k.check?.(v); if (no) { wrong(no); return; } k.done(v); if (kp === k && !k.digits) kin.blur(); } // going on to the next box keeps the keyboard up
function wrong(no) { const s = $('k-sub'); s.textContent = no; s.classList.add('err'); sound.play('bump'); kin.value = ''; typed(); kin.classList.remove('shk'); void kin.offsetWidth; kin.classList.add('shk'); kin.focus(); }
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
// Joining: the room code first, because that's what people have in their hand when they tap Join. Then their own name, if we don't know it yet.
const getIn = (c, from) => { fullscreen(); startJoin(c, from); };
const askCode = (v = '', from = 'title') => ask({ title: me.named ? 'Room code' : 'Step 1: Room code', sub: 'The 4 letters on your friend\'s phone', max: CODE_LEN, isCode: true, value: v, ok: me.named ? 'Join' : 'Next', done: (c) => (me.named ? getIn(c) : joinName(c, 'Step 2: Your name', () => askCode(c, from))), back: () => go(from) });
const joinName = (c, title, back) => askName({ title, sub: `Room ${c} is set. Now type your own name.`, ok: 'Join', room: c, done: () => getIn(c), back });

// ---------------------------------------------------------------- lobby
const pcache = new Cache(3);
function portrait(cv, char, o = {}) { const s = 3; cv.width = 40 * s; cv.height = 40 * s; const c = cv.getContext('2d'); c.scale(s, s); pcache.time = 40; drawHero(c, pcache, { x: 20, y: 38, face: 1, char, power: 'big', anim: 'idle', ...o }); }
function bust(cv, char, how) { const s = 4; cv.width = 40 * s; cv.height = 30 * s; const c = cv.getContext('2d'); c.scale(s, s); c.translate(18.5, 38); c.scale(1.34, 1.34); bcache.time = 40; drawHero(c, bcache, { x: 0, y: 0, face: 1, char, power: 'big', anim: 'idle', ...(how && POSES[how]) }); } const bcache = new Cache(6);
const POSES = { ouch: { blink: true, anim: 'bubble', animT: 9 }, cheer: { anim: 'cheer', animT: 9 } }; // hit by something
let builtChars = false;
function renderLobby(fresh) {
  if (!link) return; const bots = game.players.filter((p) => p.bot).length; show('room', !!code); show('soloside', !code); $('code').textContent = code || '';
  if (code && (fresh || $('qr').dataset.c !== code)) { $('qr').dataset.c = code; const q = window.qrcode(0, 'M'); q.addData(inviteUrl()); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  const box = $('chars'); if (!builtChars) { builtChars = true; for (const C of CHARS) { const b = document.createElement('button'); b.className = 'ch'; b.style.setProperty('--c1', C.color); b.style.setProperty('--c2', C.dark); const cv = document.createElement('canvas'), n = document.createElement('b'), e = document.createElement('em'); n.textContent = C.name; b.append(cv, e, n); bust(cv, C.id); b.onclick = () => { sound.unlock(); sound.play('tap'); io.send({ k: 'char', char: C.id }); me.char = C.id; store.set('char', C.id); }; box.append(b); } }
  [...box.children].forEach((b, i) => { const p = game.players.find((q) => q.char === i), e = b.querySelector('em'); b.classList.toggle('me', !!p && p.pid === game.pid); b.classList.toggle('taken', !!p); if (p) b.dataset.who = p.pid; else delete b.dataset.who; if (p && !p.bot && p.pid !== game.pid) b.dataset.hit = p.pid; else delete b.dataset.hit; e.hidden = !p; if (p) e.textContent = p.bot ? 'Computer' : p.name; });
  $('b-name').textContent = 'Name: ' + me.name; $('n-bots').textContent = bots; for (const id of ['buddies', 'b-games']) show(id, !!host); show('b-lock', !!host && !!code); if (host) $('b-lock').textContent = LOCKS[host.lock.mode][0](host.lock.pass); show('l-wait', !host); show('b-learn', !host); $('perk').textContent = CHARS[game.info(game.pid).char]?.perk || ''; $('count').textContent = `${game.players.length} of ${MAX_PLAYERS} in`; $('b-less').disabled = !bots; $('b-more').disabled = game.players.length >= MAX_PLAYERS;
}
const inviteUrl = () => { const u = new URL(location.href); const n = new URL(u.origin + u.pathname); n.searchParams.set('room', code); return n.href; };
$('b-share').onclick = async () => { const url = inviteUrl(); try { if (navigator.share) await navigator.share({ title: 'Stogie Squad', text: `Join my Stogie Squad room: ${code}`, url }); else { await navigator.clipboard.writeText(url); note('Link copied. Paste it to your friends.'); } } catch (e) { if (e.name !== 'AbortError') note(url); } };
let doubt = '';
const askName = ({ title = 'Your name', sub = 'Type your own name, so your friends know it\'s you.', ok, done, back, room = code, alt }) => ask({ title, sub, max: 10, value: me.named ? me.name : '', ok, back, alt, check: (v) => { const V = v.toUpperCase(); if (room && V === room) return 'That\'s the room code. Type your own name here.'; if (!codeish(v) || doubt === V) return ''; doubt = V; return alt ? `Is ${V} a room code? Then tap "I have a room code". If it's your name, type it again.` : `${V} looks like a room code. Type your own name here.`; }, done: (v) => { me.name = cleanName(v); me.named = true; const k = NAMED[me.name.trim().toLowerCase()]; if (k !== undefined) { me.char = k; store.set('char', k); io.send({ k: 'char', char: k }); } store.set('name', me.name); done(); } });
// Nobody plays as a mystery: the first time on a phone, ask for a name before going on.
const named = (next) => (me.named ? next() : askName({ ok: 'Next', done: next, back: () => go('title'), alt: () => askCode() }));
$('b-name').onclick = () => askName({ ok: 'Save', done: () => { io.send({ k: 'name', name: me.name }); go('lobby'); renderLobby(); }, back: () => go('lobby') });
$('b-more').onclick = () => { sound.play('tap'); host?.addBot(); }; $('b-less').onclick = () => { sound.play('tap'); host?.removeBot(); };
$('b-leave').onclick = () => { sound.play('tap'); leave(); }; $('b-lock').onclick = () => { sound.play('tap'); lockSheet(); };
// Every game on one shelf
const shelf = [
  ['m-gun', 'Gun Game', 'Every kill gives you a new gun', ['#7d8b94', '#1d2429'], gunShelf, () => pickGun()],
  ['m-inf', 'Infected', 'Block the doors, then somebody turns', ['#8e2a1c', '#160a0c'], infShelf, () => pickInf()],
  ['m-sea', 'The Big Blue', 'A giant ocean to cross', ['#4fd6f0', '#0a4a9a'], (c, A) => { for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(14 + i * 22, 14 + ((i * 17) % 30), 3 + (i % 3) * 2, 0, 7); c.fillStyle = 'rgba(255,255,255,.25)'; c.fill(); } for (const [k, x, y, z] of [[P.ORCA, 38, 44, 1.75], [P.SKI, 84, 36, 1.5]]) { c.save(); c.translate(x, y); c.scale(z, z); c.beginPath(); c.arc(0, 0, 13.6, 0, 7); c.clip(); drawPowerIcon(c, A, k); c.restore(); } }, () => { host.sel = OCEAN; host.openMap(); setup(); }],
  ['m-adv', 'Adventure', 'Run the island together', ['#ffb25a', '#c0301e'], (c, A) => { for (const [ch, x, k] of [[0, 34, 1.5], [3, 84, 1.5]]) { c.save(); c.translate(x, 68); c.scale(k, k); drawHero(c, A, { x: 0, y: 0, face: x > 60 ? -1 : 1, char: ch, power: 'big', anim: 'cheer', animT: 10 }); c.restore(); } c.save(); c.translate(59, 30); c.scale(1.5, 1.5); drawItem(c, A, 0, 0, 0, 10); c.restore(); }, () => { if (host.sel === OCEAN) host.sel = host.progress.unlocked - 1; host.openMap(); }],
  ['m-kart', 'Balloon Battle', 'Karts, balloons, power-ups', ['#ffe06a', '#d9700c'], (c) => { [['#e0342c', 34, 30], ['#2f7de8', 58, 22], ['#26a65b', 82, 31]].forEach(([k, x, y]) => { c.strokeStyle = 'rgba(60,20,0,.6)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y + 15); c.quadraticCurveTo(x + (58 - x) * 0.3, 60, 58, 74); c.stroke(); const g = c.createRadialGradient(x - 5, y - 6, 1, x, y, 17); g.addColorStop(0, '#fff'); g.addColorStop(0.3, k); g.addColorStop(1, k); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 13.5, 16, 0, 0, 7); c.fill(); }); }, () => host.openArenas()],
  ['m-card', 'Con Con', 'The Iraqi card game', ['#3fce93', '#0b4a34'], (c, A) => fan(c, A, [51, 0, 52]), () => cardSetup()],
  ['m-pus', 'Pusoy', '13 cards, three lines, chips', ['#8a5fe8', '#2c1470'], (c, A) => { fan(c, A, [12, 26, 36], -8); for (const [v, x, y, r] of [[10000, 22, 58, 13], [2500, 96, 60, 14], [500, 80, 65, 11]]) { c.save(); c.translate(x - r, y - r); drawChip(c, r, v); c.restore(); } }, () => pickPusoy()],
  ['m-spa', 'Spades', 'Call it, then make it', ['#4a5578', '#0f1428'], (c, A) => fan(c, A, [12, 0, 11]), () => pickSpades()],
  ['m-gam', 'Backgammon', 'Roll, race and hit', ['#c8567a', '#3a0f2c'], (c) => drawShelf(c), () => pickGammon()],
  ['m-bon', 'Bones', 'Dominoes, scored by fives', ['#e09a4a', '#5a2410'], (c) => bonesShelf(c), () => pickBones()],
  ['m-las', 'Last Card', 'Plays like Uno', ['#b06ae8', '#32105c'], (c) => lastShelf(c), () => pickLast()],
  ['m-fak', 'Find the Faker', 'One of you is bluffing', ['#f0c25a', '#8a3a10'], (c, A) => fakerShelf(c, A), () => pickFaker()],
];
const shelfPic = (src) => { const p = new Image(); p.src = src; return (c) => { const d = () => { c.imageSmoothingQuality = 'high'; c.drawImage(p, 0, 0, 118, 74); }; if (p.complete && p.naturalWidth) d(); else p.addEventListener('load', d, { once: true }); }; }; // a real picture out of the game
const gunArt = shelfPic('assets/gunshelf.webp'), infArt = shelfPic('assets/infshelf.webp');
function gunShelf(c) { gunArt(c); }
function infShelf(c) { infArt(c); }
const fan = (c, A, l, dy = 0) => l.forEach((id, i) => { c.save(); c.translate(59, 88 + dy); c.rotate((i - 1) * 0.3); c.translate(-21, -78); c.shadowColor = 'rgba(0,10,5,.5)'; c.shadowBlur = 5; drawCard(c, A, id, 42, 60); c.restore(); });
function games() {
  if (!host) return; sheet((b) => { b.append(el('h2', 'Pick a game')); const g = el('div', '', 'games'); for (const [id, name, sub, [c1, c2], art, start] of shelf) { const t = el('button', '', 'gm'), cv = document.createElement('canvas'); t.id = id; t.style.setProperty('--c1', c1); t.style.setProperty('--c2', c2); cv.width = 118 * 3; cv.height = 74 * 3; const c = cv.getContext('2d'); c.scale(3, 3); bcache.time = 40; art(c, bcache); t.append(cv, el('b', name), el('small', sub)); t.onclick = () => { sound.unlock(); sound.play('tap'); fullscreen(); closeSheet(); start(); }; g.append(t); } b.append(g); });
}
$('b-games').onclick = () => { sound.unlock(); sound.play('tap'); games(); };
const level = (g) => ({ level: host?.cm && screen === g ? host.cm.o.skill : levelOf(store.get(g + '-level', 1)), keep: (v) => store.set(g + '-level', v) }); // how good the computers are, remembered for each game
const pickPusoy = () => pusoySetup({ ...level('pusoy'), host: () => host, sheet, close: closeSheet, sfx: io.sfx, bust, get: (k) => store.get(k, ''), set: (k, v) => store.set(k, v), go: (o) => { sound.unlock(); sound.play('item'); fullscreen(); closeSheet(); if (screen === 'end') host?.openLobby(); host?.playPusoy(o); } }, el);

const pickSpades = () => { const M = screen === 'spades' ? host?.cm : null; spadesSetup({ ...level('spades'), learn: () => learn(), host: () => host, sheet, close: closeSheet, sfx: io.sfx, bust, get: (k) => store.get(k, ''), set: (k, v) => store.set(k, v), now: M?.seats.map((s) => s.pid) || null, go: (o) => { sound.unlock(); sound.play('item'); fullscreen(); closeSheet(); if (M && host?.cm?.run === M.run) { const no = host.cm.again(o); if (no) note(no); return; } if (screen === 'end') host?.openLobby(); host?.playSpades(o); } }, el); };

const pickGammon = () => { const M = screen === 'gammon' ? host?.cm : null; gammonSetup({ host: () => host, sheet, close: closeSheet, sfx: io.sfx, bust, get: (k) => store.get(k, ''), set: (k, v) => store.set(k, v), now: M ? { teams: M.o.teams, sides: [0, 1].map((k) => M.members(k).map((i) => M.seats[i].pid)) } : null, go: (o) => { sound.unlock(); sound.play('item'); fullscreen(); closeSheet(); if (M && host?.cm?.run === M.run) { const no = host.cm.again(o); if (no) note(no); return; } if (screen === 'end') host?.openLobby(); host?.playGammon(o); } }, el); };

// Bones, Last Card and Find the Faker. now: who sits where at the table already, when the host changes the setup between games
const pickParty = (name, setup, play) => { const M = screen === name ? host?.cm : null; setup({ host: () => host, sheet, sfx: io.sfx, bust, get: (k) => store.get(k, ''), set: (k, v) => store.set(k, v), now: M?.seats.filter((s) => !s.gone).map((s) => s.pid) || null, go: (o) => { sound.unlock(); sound.play('item'); fullscreen(); closeSheet(); if (M && host?.cm?.run === M.run) { const no = host.cm.again(o); if (no) note(no); return; } if (screen === 'end') host?.openLobby(); if (host) play(o); } }, el); };
const pickGun = () => gunSetup({ host: () => host, sheet, sfx: io.sfx, get: (k, d) => store.get(k, d), set: (k, v) => store.set(k, v) }, { easyRow: () => gunS.easyRow(), go: (o) => { sound.unlock(); sound.play('item'); fullscreen(); closeSheet(); host?.playGun(o); } });
const pickInf = () => infSetup({ host: () => host, sheet, sfx: io.sfx, get: (k, d) => store.get(k, d), set: (k, v) => store.set(k, v) }, { easyRow: () => gunS.easyRow(), go: (o) => { sound.unlock(); sound.play('item'); fullscreen(); closeSheet(); host?.playInfected(o); } });
const pickBones = () => pickParty('bones', bonesSetup, (o) => host.playBones(o)), pickLast = () => pickParty('last', lastSetup, (o) => host.playLast(o)), pickFaker = () => pickParty('faker', fakerSetup, (o) => host.playFaker(o));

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
    const go2 = el('div', '', 'gobar'), start = el('button', 'Start!', 'btn'); start.onclick = () => { sound.unlock(); sound.play('item'); fullscreen(); store.set('elim', match.elim ? 1 : 0); store.set('left', match.left); closeSheet(); host?.play({ elim: match.elim, left: match.left }); }; go2.append(say, start); draw(); b.append(two, row, go2);
  });
}
// Con Con setup: how many games, typed or tapped
const cset = { rounds: clamp(+store.get('crounds', 8) || 8, 1, 99) };
function cardSetup() {
  if (!host) return; sheet((b) => {
    const row = (t, ...k) => { const r = el('div', '', 'numrow'); r.append(el('span', t), ...k); b.append(r); return r; }, n = el('input', '', 'num'), less = el('button', '−', 'step'), more = el('button', '+', 'step'), set = (v) => { cset.rounds = clamp(Math.round(v) || 1, 1, 99); n.value = cset.rounds; };
    b.append(el('h2', 'Con Con')); n.type = 'text'; n.inputMode = 'numeric'; n.maxLength = 2; n.setAttribute('aria-label', 'How many games'); less.setAttribute('aria-label', 'Fewer games'); more.setAttribute('aria-label', 'More games'); set(cset.rounds); n.onfocus = () => n.select(); n.oninput = () => { n.value = n.value.replace(/\D/g, ''); }; n.onchange = () => set(+n.value); n.onkeydown = (e) => { if (e.key === 'Enter') n.blur(); }; less.onclick = () => { sound.play('tap'); set(cset.rounds - 1); }; more.onclick = () => { sound.play('tap'); set(cset.rounds + 1); }; row('How many games?', less, n, more);
    const g = el('div', '', 'gobar'), start = el('button', 'Deal!', 'btn'); start.onclick = () => { if (document.activeElement === n) set(+n.value); sound.unlock(); sound.play('item'); fullscreen(); store.set('crounds', cset.rounds); closeSheet(); if (screen === 'end') host?.openLobby(); host?.playCards({ ...cset }); }; g.append(el('p', 'You need 51 to go down. The winner gets X, which is −25. Never went down? 100. Everyone else counts their hand.', 'say'), start); b.append(g);
  });
}
function showCardEnd(m) { ended = () => showCardEnd(m); sound.play('win'); const w = m.res[0], p = (n) => `${String(n).replace('-', '−')} ${Math.abs(n) === 1 ? 'point' : 'points'}`; $('e-title').textContent = `${w.name} wins Con Con!`; $('e-sub').textContent = `The fewest points after ${m.rounds} ${m.rounds === 1 ? 'game' : 'games'}.`; podium(m.res, (r) => [p(r.sum), `${r.wins} ${r.wins === 1 ? 'game' : 'games'} won`]); show('b-emap', false); $('b-cont').textContent = 'Play again'; $('b-cont').onclick = () => { sound.play('tap'); cardSetup(); }; go('end'); sound.music(null); }
// The end of a night of Spades or backgammon: games won, and the money if there was any
const showSpadesEnd = (m) => showNight(m, `${m.games} ${m.games === 1 ? 'game' : 'games'} of Spades.`, pickSpades), showGammonEnd = (m) => showNight(m, `${m.games} ${m.games === 1 ? 'game' : 'games'} of backgammon.`, pickGammon), showBonesEnd = (m) => showNight(m, `${m.games} ${m.games === 1 ? 'game' : 'games'} of Bones.`, pickBones), showLastEnd = (m) => showNight(m, `${m.games} ${m.games === 1 ? 'game' : 'games'} of Last Card.`, pickLast), showFakerEnd = (m) => showNight(m, `${m.games} ${m.games === 1 ? 'game' : 'games'} of Find the Faker.`, pickFaker);
function showNight(m, what, again) { ended = () => showNight(m, what, again); note(''); sound.play('win'); const l = [...m.res].sort((a, b) => b.net - a.net || b.won - a.won), w = l[0], tie = l.filter((r) => r.net === w.net && r.won === w.won); $('e-title').textContent = m.money ? (tie.length > 1 ? `${tie.map((r) => r.name).join(' and ')} each won ${money(w.net)}!` : `${w.name} won ${money(w.net)}!`) : `${tie.map((r) => r.name).join(' and ')} won the night!`; $('e-sub').textContent = `${what}${m.pay.length ? ' To settle up:' : ''}`; podium(l, (r) => (m.money ? [money(r.net, true), `won ${r.won} of ${r.n}`] : [`${r.won} won`, `played ${r.n}`])); for (const [a, b, c] of m.pay) { const p = el('span'); p.append(el('b', m.names[a]), document.createTextNode(' pays '), el('b', m.names[b]), document.createTextNode(' '), el('strong', money(c))); $('e-pay').append(p); } show('e-pay', m.pay.length > 0); show('b-emap', false); $('b-cont').textContent = 'Play again'; $('b-cont').onclick = () => { sound.play('tap'); again(); }; go('end'); sound.music(null); }
// The end of a night of Pusoy: where everybody ended up, and the fewest payments that settle it
function showPusoyEnd(m) { ended = () => showPusoyEnd(m); note(''); sound.play('win'); const l = [...m.res].sort((a, b) => b.net - a.net), w = l[0]; $('e-title').textContent = w.net > 0 ? `${w.name} won ${money(w.net)}!` : 'Everybody broke even'; $('e-sub').textContent = `${m.hands} ${m.hands === 1 ? 'hand' : 'hands'} of Pusoy.${m.pay.length ? ' To settle up:' : ''}`; podium(l, (r) => [money(r.net, true), `in ${money(r.start + r.buy)}, has ${money(r.bal)}`]); for (const [a, b, c] of m.pay) { const p = el('span'); p.append(el('b', m.res[a].name), document.createTextNode(' pays '), el('b', m.res[b].name), document.createTextNode(' '), el('strong', money(c))); $('e-pay').append(p); } show('e-pay', m.pay.length > 0); show('b-emap', false); $('b-cont').textContent = 'Play again'; $('b-cont').onclick = () => { sound.play('tap'); pickPusoy(); }; go('end'); sound.music(null); }
$('b-mapback').onclick = $('b-arback').onclick = $('b-elobby').onclick = () => { sound.play('tap'); if (host) host.openLobby(); else leave(); };
$('view').addEventListener('pointerdown', (e) => { sound.unlock(); if (screen !== 'map' || !host) return; const k = R.vw / innerWidth, i = map.hit(e.clientX * k, e.clientY * k); if (i < 0) return; if (!canPlay(i, game.map.unlocked)) { sound.play('bump'); note('Clear the stop before it to unlock this one.'); } else if (i !== host.sel) { sound.play('tap'); host.select(i); } });
let builtAr = false;
function renderArenas() { if (screen !== 'arena') return; if (!builtAr) { builtAr = true; ARENAS.forEach((a, i) => { const b = document.createElement('button'); b.className = 'ar'; const cv = document.createElement('canvas'), n = document.createElement('b'), s = document.createElement('small'); n.textContent = a.name; s.textContent = a.blurb; b.append(cv, n, s); drawArenaPreview(cv, a); b.onclick = () => { if (!host) return; sound.unlock(); sound.play('item'); host.playKart(i); }; $('arenas').append(b); }); } show('ar-wait', !host); $('b-arback').setAttribute('aria-label', host ? 'Back to the lobby' : 'Leave the room'); }

// ---------------------------------------------------------------- karts (3D code loads only when somebody picks it)
const getKR = () => (kloading ||= import('./kart/krender.js').then(({ KartRenderer }) => (KR = new KartRenderer($('gl'), $('over')))));
function startKartView() { if (KR) { KR.load(kart); return; } busy('Warming up the karts…'); getKR().then(() => { KR.load(kart); busy(null); }).catch((e) => { kloading = null; console.error(e); busy(null); note('This phone couldn\'t start 3D graphics, so karts won\'t work here. Adventure will.'); }); }

// ---------------------------------------------------------------- results
function podium(rows, fmt) { const P = $('podium'); P.textContent = ''; $('e-pay').textContent = ''; show('e-pay', false); P.style.setProperty('--n', rows.length); rows.forEach((r, i) => { const C = CHARS[r.char], d = document.createElement('div'), cv = document.createElement('canvas'), n = document.createElement('b'), s = document.createElement('strong'), t = document.createElement('small'); d.className = 'pod'; d.style.setProperty('--c1', C.color); d.style.setProperty('--c2', C.dark); (cv.pose = (how) => portrait(cv, r.char, { anim: i ? 'idle' : 'cheer', animT: 10, power: ['smoke', 'big', 'small'][Math.min(i, 2)], ...(how && POSES[how]) }))(); if (r.pid >= 0 && game.players.some((q) => q.pid === r.pid && q.char === r.char)) { d.dataset.who = r.pid; if (r.pid !== game.pid) d.dataset.hit = r.pid; } n.textContent = `${i + 1}. ${r.name}`; [s.textContent, t.textContent] = fmt(r); d.append(cv, n, s, t); P.append(d); }); show('b-cont', !!host); $('b-elobby').textContent = host ? 'Lobby' : 'Leave'; show('e-wait', !host); }
function showEnd(m) { ended = () => showEnd(m);
  if (m.elim) { const w = m.res[0]; sound.music(null); sound.play('win'); $('e-title').textContent = `${w.name} wins!`; $('e-sub').textContent = w.done ? 'First to the finish.' : m.res.filter((r) => r.left).length > 1 ? 'Only computers were left floating.' : 'Last one floating.'; podium(m.res, (r) => [r.left ? `${r.left} ${r.left === 1 ? 'bubble' : 'bubbles'} left` : 'Popped', `${r.wins} ${r.wins === 1 ? 'win' : 'wins'} tonight`]); $('b-cont').textContent = 'Next round'; $('b-cont').onclick = () => { sound.play('tap'); host?.again(); }; show('b-emap', !!host); go('end'); return; }
  show('b-emap', false); const sea = !!LEVELS[m.lvl].ocean; sound.music(null); sound.play('win'); $('e-title').textContent = sea ? 'You crossed the whole ocean!' : m.won ? 'El Cenizo is beaten! The island is yours!' : `${LEVELS[m.lvl].name} cleared!`; const g = m.gold.filter(Boolean).length, top = (k) => m.res.reduce((a, b) => (b[k] > a[k] ? b : a)), hero = top('rescues'), pop = top('bubbles');
  $('e-sub').textContent = [sea ? `Golden Crowns: ${g} of ${m.gold.length}.` : `Golden Cigars: ${g} of ${m.gold.length}.`, sea && m.secs ? `Time: ${Math.floor(m.secs / 60)}:${String(m.secs % 60).padStart(2, '0')}.` : '', hero.rescues ? `${hero.name} popped the most bubbles (${hero.rescues}).` : '', pop.bubbles > 1 ? `${pop.name} spent the most time floating.` : ''].filter(Boolean).join(' '); podium(m.res, (r) => [r.score.toLocaleString(), `${r.coins} coins, ${r.kills} ${sea ? 'hits' : 'bugs'}, ${r.rescues} saves`]); $('b-cont').textContent = 'Back to the map'; $('b-cont').onclick = () => { sound.play('tap'); host?.openMap(); }; go('end');
}
$('b-emap').onclick = () => { sound.play('tap'); host?.openMap(); };
function showKartEnd(m) { ended = () => showKartEnd(m); show('b-emap', false); sound.music(null); sound.play('win'); $('e-title').textContent = `${m.res[0].name} wins the battle!`; $('e-sub').textContent = m.time ? 'Time ran out, so the most balloons wins.' : 'Last kart floating.'; podium(m.res, (r) => [`${r.pops} ${r.pops === 1 ? 'pop' : 'pops'}`, `${r.left} left, ${r.wins} ${r.wins === 1 ? 'win' : 'wins'} tonight`]); $('b-cont').textContent = 'Battle again'; $('b-cont').onclick = () => { sound.play('tap'); host?.openArenas(); }; go('end'); }

// ---------------------------------------------------------------- sheets
function sheet(build) { $('note').classList.remove('on'); const b = $('sh-body'); b.textContent = ''; b.className = ''; build(b); show('sheet'); b.scrollTop = 0; } function closeSheet() { show('sheet', false); } $('sh-x').onclick = () => { sound.play('tap'); closeSheet(); }; $('sheet').onclick = (e) => { if (e.target === $('sheet')) closeSheet(); };
const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; };
const btn = (txt, cls, fn) => { const b = el('button', txt, 'btn small ' + cls); b.onclick = () => { sound.unlock(); sound.play('tap'); fn(b); }; return b; };
let installEv = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; });
$('b-install').onclick = async () => { sound.unlock(); sound.play('tap'); if (installEv) { installEv.prompt(); const r = await installEv.userChoice; if (r.outcome === 'accepted') installEv = null; return; }
  sheet((b) => { b.append(el('h2', 'Put it on your phone')); if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) { b.append(el('p', 'You\'re already running the app. Nice.')); return; } const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); const list = (t, steps) => { b.append(el('h3', t)); const o = el('ol'); steps.forEach((s) => o.append(el('li', s))); b.append(o); }; const I = ['iPhone or iPad', ['Open this page in Safari.', 'Tap the Share button (the square with an arrow).', 'Scroll down and tap Add to Home Screen, then Add.', 'Open Stogie Squad from your home screen. It fills the whole screen.']], A = ['Android', ['Open this page in Chrome.', 'Tap the three dots, then Install app or Add to Home screen.', 'Open Stogie Squad from your home screen.']]; for (const s of ios ? [I, A] : [A, I]) list(...s); b.append(el('p', 'Everyone does this once on their own phone. After that, it opens like any other app.')); }); };
$('b-how').onclick = () => { sound.unlock(); sound.play('tap'); howTo(); };
// The card rules, in the order you need them at the table
function cardRules(b) {
  b.append(el('h3', 'Con Con')); const l = el('ul', '', 'rules'); for (const t of ['Everyone gets 14 cards. On your turn, take a card, then throw one away. Get rid of all your cards to win the game.', 'A pair is 3 or 4 of the same number in different suits, or 3 or more in a row in one suit. Get all four suits of a number and that pair goes in the throw pile.', 'A joker can be any card. With the 8 of spades and the 8 of clubs, you pick if it\'s the 8 of hearts or the 8 of diamonds.', 'To go down, your first pairs have to add up to 51. An Ace, 10, Jack, Queen and King are 10 each. Every other card is its number.', 'On your turn you can take the card somebody just threw away and keep it. You don\'t have to use it. You just can\'t throw that same card right back.', 'Once you\'re down, you can hit: add your cards to any pair on the table, even somebody else\'s. If a joker on the table is standing in for a card you have, put your card there and take the joker.', 'The winner gets an X, which is −25. If you never went down, you get 100. If you did, you count the cards left in your hand.', 'A joker left in your hand is 25. Call it out after you go down and it\'s only 2.', 'Going for Con Con: 10 in a row in one suit, plus one more pair, all at once. Make it and everybody else gets 100, even if they went down.', 'After the last game, the fewest points wins.']) l.append(el('li', t)); b.append(l, el('p', 'Tap cards to pick them, then tap the button that lights up. Or drag them: around your hand, onto a pair, or onto the pile. Find pairs does the looking for you.'));
}
function gammonRules(b) {
  b.append(el('h3', 'Backgammon')); const l = el('ul', '', 'rules'); for (const t of ['It\'s a race. Bring your 15 checkers around the board to your home, at the bottom right, then take them all off. First one done wins.', 'Roll two dice and move a checker for each one, or the same checker twice. Roll a double and you play it 4 times.', 'You can land on any spot unless the other side has 2 or more checkers there.', 'If they have only 1 there, land on it and you hit it. It goes to the bar in the middle and has to start all over. Nobody can move anything else until their checkers are in from the bar.', 'You have to use both dice if there\'s any way to do it.', 'Once all 15 are home, each die takes one off: a 4 takes one off your 4 spot. If a die is bigger than your farthest checker, it takes that one off.', 'Win before they take a single one off and it\'s a gammon, worth 2. If they still have one on the bar or in your home, it\'s a backgammon, worth 3.', 'With doubling on, you can ask to play for double before you roll. If they say no, you win right there. If they say yes, only they can double next.', 'In teams, teammates take turns rolling. One on one, the winner stays and the next person sits down.']) l.append(el('li', t)); b.append(l, el('p', 'Tap a checker, then tap a glowing spot, or slide it there. Tap the same checker twice to play the bigger die. Undo as much as you like, then tap Done.'));
}
function spadesRules(b) {
  b.append(el('h3', 'Spades'), learnRow()); const l = el('ul', '', 'rules'); for (const t of ['Four play, with 13 cards each. Play in teams of two, with your partner across from you, or everyone for themselves.', 'First, everybody says how many they can win. In teams, one partner says what they have, like 3 and a maybe. The other one is the caller and makes the final count for the team. You trade jobs every hand.', 'Everybody plays one card and the best one wins all four. That\'s a trick, and it counts as one. You have to play the same suit as the first card if you have it.', 'Spades beat every other suit. If you\'re out of the suit, you can cut with a spade. Nobody can lead a spade until somebody has cut with one.', 'Make your call and you get 10 points for each one you called. Miss it and you lose that many.', 'Extra ones are 1 point each. With bags on, each one is also a bag, and 10 bags cost you 100, or whatever the host set.', 'Nil: say you won\'t win any. Do it and get 100, but win even one and lose 100. If you\'re in a team, your partner still has to make the call.', 'Blind nil: when you\'re 100 or more behind, you can say nil before you look at your cards, for 200.', 'The first to 500 wins, or whatever score the host picked.', 'With money on, each loser pays the bet at the end of a game. Tap the score to see every hand and who is up or down.', 'The host picks how good the computers are: Easy, Normal or Hard. They never see anybody\'s cards but their own.']) l.append(el('li', t)); b.append(l, el('p', 'Tap a card to lift it and tap it again to play it, or slide it up onto the table. Know what you want already? Tap it before your turn and it plays by itself when it\'s your turn. Tap it again to take it back.'));
}
function pusoyRules(b) {
  b.append(el('h3', 'Pusoy')); const l = el('ul', '', 'rules'); for (const t of ['Up to four play. Everybody gets 13 cards and makes three lines: 3 cards on top, 5 in the middle and 5 on the bottom.', 'Each line has to be at least as good as the one above it. The bottom is your best hand.', 'The top is only high card, a pair or three of a kind. Straights and flushes don\'t count there.', 'The middle and bottom are poker hands. From low to high: high card, pair, two pair, three of a kind, straight, flush, full house, four of a kind, straight flush.', 'The best hand on each line wins it. Everybody else pays the winner what the line is worth.', 'Win all three lines on your own and it\'s a sweep. Everybody pays you double on every line.', 'If two people tie for the best hand on a line, they split what the others pay.', 'There are two jackpots. The host can turn on one, both or neither, and each has its own pot that everybody puts money in every hand.', 'Sweep pot: a sweep wins the whole pot. Win a line with a straight flush and you get half of it.', 'Color cards: say it\'s red Aces. Whoever is dealt both of them wins that pot, then picks the next cards.', 'Doubling is up to the host, and it works like the cube in backgammon. Once your hand is in, you can double what every line pays. Everybody else takes it and plays for double, or drops out and pays you the normal price of one line. There\'s one double a hand, and a sweep still pays double on top.', 'Want to throw the hand in? Tap Muck. Nobody else knows you did. If everybody taps it, it\'s a new deal and no money moves.', 'If you run low, the host taps your name to buy you in again. You can go negative and keep playing.', 'Tap $ for the ledger. It keeps every hand, who paid who and what everybody is in for. End the night and it shows who owes who.', 'The host picks how good the computers are: Easy, Normal or Hard. They never see anybody\'s cards but their own.']) l.append(el('li', t)); b.append(l, el('p', 'Tap a card to drop it on the glowing line. Tap it again to take it back. Tap a line to make it glow, or drag cards where you want them. Drag one card onto another to trade them. Swap trades the whole middle and bottom.'));
}
const ruleList = (b, title, l, tip) => { b.append(el('h3', title)); const u = el('ul', '', 'rules'); for (const t of l) u.append(el('li', t)); b.append(u, el('p', tip)); };
const bonesRules = (b) => ruleList(b, 'Bones', ['Everybody gets 7 bones. Up to four people play with the small set, up to double six. Five or six people play with the big one, up to double nine.', 'The biggest double starts. After that, whoever won the last hand starts with anything.', 'Go around the table. Put down a bone that matches one of the open ends.', 'Nothing fits? Take bones from the pile until one does. If the pile is empty, you knock and miss your turn.', 'Scoring by fives: after you play, all the open ends get added up. If it\'s 5, 10, 15 or more by fives, you get that many points right away. A double lies sideways and both halves count.', 'You can also play off the top and bottom of the first double, once it has a bone on both sides.', 'Play your last bone and you win the hand. You also get all the dots the others still have, rounded to the nearest 5.', 'If nobody can play, whoever has the fewest dots left wins. They get what the others have, minus their own.', 'First to 150 wins, or whatever score the host picked. Plain dominoes is the same without the fives, to 100.', 'In teams, you take turns with the other team and share the score.'], 'Tap a bone, then tap a glowing spot. The spot shows what you\'d score there. Not your turn yet? Tap the bone you want and it plays by itself when it\'s your turn.');
const gunRules = (b) => ruleList(b, 'Gun Game', ['Everybody starts with the same pistol. Every kill gives you the next gun. The first one to get a kill with every gun wins.', 'The host picks the map. Gas Stop is small and fast. The Harbor is big, with a ship.', 'Your left thumb runs. Push it all the way up to sprint. Slide your right thumb anywhere to look around.', 'With Shoots by itself on, you only have to aim. Pick I press Fire in the menu under Controls, and you shoot yourself.', 'Hold Fire to aim down the sights and shoot, all with one press. Let go and it stops. Hip shoots without aiming. The sniper is different: hold to look through the scope, let go to shoot.', 'Tap crouch while you sprint and you slide. Push the stick far up past the arrows and let go, and you keep running.', 'Too fast or too slow? Menu, then Controls. You can move the buttons there too.', 'The knife button works with every gun. Knife somebody and they drop back a gun. That kill doesn\'t move you up.', 'The claymore is one of the guns. Tap Fire to put it on the ground. It goes off when somebody walks in front of it, and you can shoot one to blow it up.', 'The last gun is the knife. Get one kill with it and you win.', 'Hurt? Stay out of sight for a few seconds and you heal.']);
const infRules = (b) => ruleList(b, 'Infected', ['Everybody starts as a human. You get a little time to run into a room and block the doors.', 'Walk up to a crate, a locker, a shelf or anything else you can move. When it lights up, tap Grab and carry it. Turn spins it. Let go puts it down. Small things stack on top of each other.', 'Some shelves and pallets have gaps. You can shoot through them.', 'Pick your gun at the top while everybody hides. You can\'t shoot while you carry something.', 'Then somebody turns into a zombie, by chance. Zombies have no gun, but they\'re tough, they jump higher, and one hit turns a human into a zombie too.', 'Bullets push zombies back and slow them down. A zombie that goes down comes back in 7 seconds.', 'Zombies can claw at whatever blocks the way. It slides back a little with every hit, and in the end it breaks. Heavy things and things stacked together hold longer.', 'Zombies can smell humans through walls: they see where everybody is and how far.', 'Anybody still human when the clock runs out survives. If the zombies get everybody, they win.', 'Points: 3 for surviving, 1 for every human you turn, 1 for every zombie you put down, 2 for being the last human. The most points after all the rounds wins.']);
const fakerRules = (b) => ruleList(b, 'Find the Faker', ['Three to six people. Everybody gets the same secret word, except one person: the faker. All of you can see the list of 12 words it came from.', 'Go around and give a one-word clue each. Show the others you know the word, but don\'t make it easy for the faker. You can\'t say a word that\'s on the list or a clue somebody already gave.', 'You can type your clue early. It goes out by itself when it\'s your turn.', 'Then talk it over and vote. If it\'s a tie you vote again between those people. Another tie and the faker gets away.', 'If the faker gets the most votes, they\'re caught, but they get one guess at the word.', 'Points: 1 for everybody who voted for the faker. 2 for a faker who gets away or guesses the word. The first one to 5 wins, or whatever the host picks.', 'Playing next to each other? Tap your word at the top to hide it.', 'Say it out loud: nobody types, you say your clues to each other. Mystery faker: the faker gets a different word and isn\'t told, so it could be you.'], 'Computers fill in when there are fewer than three of you.');
const lastRules = (b) => ruleList(b, 'Last Card', ['It plays just like Uno. Everybody gets 7 cards, and the first one with none left wins the hand.', 'Play a card that matches the color or the number on the pile. Nothing fits? Take a card. If that one fits, you can play it right away.', 'Skip: the next person misses their turn. Reverse: it goes around the other way. With two people, reverse is a skip.', '+2: the next person takes 2 cards and misses their turn. With stacking on, they can put a +2 or a +4 on top, and the next one takes them all.', 'Wild cards go on anything, and you pick the color. Wild +4 also makes the next person take 4.', 'When you go down to one card, tap Last card! If you forget, anybody can tap Catch and you take 2.', 'The winner of a hand gets points for everything the others are holding. Numbers are what they say, skip, reverse and +2 are 20, and wild cards are 50.', 'First to 500 wins, or whatever score the host picked.', '7s and 0s, if the host turns it on: play a 7 and trade hands with anybody. Play a 0 and every hand moves along by one.'], 'Tap a card, then tap it again to play it. Not your turn yet? Tap the card you want and it plays by itself when it\'s your turn.');
// Learn Spades lies on top of everything. The way in is in the rules, in the setup, in the lobby, and there's a link for it.
const school = new SpadesSchool({ sfx: io.sfx, buzz: io.buzz, bust: (c, n) => bust(c, n), get: (k, d) => store.get(k, d), set: (k, v) => store.set(k, v), me: () => ({ char: game.players.length && link ? game.info(game.pid).char : me.char }), turn: () => screen === 'spades' && !!spades.m && (spades.m.i >= 0 && spades.m.turn === spades.m.i), back: () => closeSheet(), opened: () => { $('note').classList.remove('on'); toss.close(); sound.music('cards'); }, closed: () => { note(''); if (screen === 'title') { if (fresh) { location.reload(); return; } sound.music('title'); } else if (screen === 'lobby') sound.music('map'); }, share: async () => { const url = location.origin + location.pathname + '?learn=spades'; try { if (navigator.share) await navigator.share({ title: 'Learn Spades', text: 'Learn how to play Spades, step by step:', url }); else { await navigator.clipboard.writeText(url); note('Link copied. Paste it to your friend.'); } } catch (e) { if (e.name !== 'AbortError') note(url); } } });
const learn = () => { sound.unlock(); fullscreen(); school.open(); }, learnRow = () => { if (['title', 'lobby'].includes(screen)) school.warm(); const d = el('div', '', 'ln-in'), t = el('span'), b = btn('Learn Spades', 'gold', learn); t.append(el('b', 'New to Spades? '), document.createTextNode('Play through it step by step.')); b.classList.add('ln-open'); d.append(t, b); return d; };
$('b-learn').onclick = () => { sound.play('tap'); learn(); };
function howTo(only) {
  if (only) { sheet((b) => { b.append(el('h2', 'How to play')); (only === 'inf' ? infRules : only === 'gun' ? gunRules : only === 'faker' ? fakerRules : only === 'bones' ? bonesRules : only === 'last' ? lastRules : only === 'gammon' ? gammonRules : only === 'spades' ? spadesRules : only === 'pusoy' ? pusoyRules : cardRules)(b); }); return; }
  sheet((b) => {
    const grid = (items) => { const g = el('div', '', 'pw'); for (const [draw, name, text] of items) { const d = el('div'), cv = document.createElement('canvas'); cv.width = cv.height = 132; const c = cv.getContext('2d'); c.scale(5, 5); c.translate(13.2, 21); draw(c); const t = el('span'); t.append(el('b', name), document.createTextNode(text)); d.append(cv, t); g.append(d); } return g; }; const A = new Cache(5), it = (k) => (c) => drawItem(c, A, k, 0, 0, 10);
    b.append(el('h2', 'How to play'), learnRow(), el('h3', 'Adventure'), el('p', 'Everyone runs through the island together. Slide your left thumb to move. Push further to run. Tap Jump, or hold it to go higher. Pull down in the air to slam the ground. Jump off walls, off enemies and off each other\'s heads.'), el('p', 'Get hit while small and you float off in a bubble. Tap Jump fast to float toward a friend, and they pop you free by touching you. If everybody is in a bubble at once, the squad loses a life.'));
    b.append(grid([[it(0), 'Match', 'Lights you up, so you can take a hit'], [it(1), 'Smoke Rings', 'Shoot rings that beat bugs, grab coins and pop friends\' bubbles'], [it(2), 'Torch Jet', 'Hold Jump in the air to fly'], [it(3), 'Gold Band', 'Nothing can hurt you for 10 seconds'], [it(5), 'Double Corona', 'Turn giant and smash through everything'], [it(4), 'Golden Leaf', 'One more life for the squad'], [(c) => { c.translate(0, -8); c.scale(0.7, 0.7); drawGoldCigar(c, A, 0, 0, 0); }, 'Golden Cigars', 'Three are hidden in every level'], [(c) => { drawHero(c, A, { x: 0, y: -2, face: 1, char: 1, anim: 'bubble', power: 'small' }); drawBubble(c, 0, -8, 0, 0, '#2f7de8'); }, 'Bubble', 'Tap Jump to float. The circle button puts you in one if you need a lift']]));
    b.append(el('h3', 'The Big Blue'), el('p', 'One giant ocean, 12 zones, about 10 minutes. Slide your left thumb to swim any way you like. Hold Fire to shoot. Tap Dash to burst forward. Pearls open the gates, so split up and find them. Watch out for the giant shark and the kraken at the end.'), el('p', 'On a jet ski, pull down to dive, then let go to rocket out of the water. On the hydro board, hold Rise to fly, then pull down to dive-bomb whatever is below you.'));
    const pw = (k) => (c) => { c.save(); c.scale(0.76, 0.76); drawPowerIcon(c, A, k); c.restore(); }; b.append(grid([[pw(P.SKI), 'Jet Ski', 'Fast on top of the water. Hit ramps to fly'], [pw(P.FLY), 'Hydro Board', 'Fly over the sea and dive-bomb'], [pw(P.CAR), 'Sub Car', 'A sports car that drives underwater and fires rockets'], [pw(P.ORCA), 'Orca Rush', 'Ride an orca. Nothing can hurt you'], [pw(P.TURBO), 'Turbo Fins', 'Swim a lot faster'], [pw(P.STORM), 'Storm Trident', 'Lightning that jumps between enemies'], [pw(P.TORP), 'Shark Torpedo', 'Chases its target, then blows up'], [pw(P.FROST), 'Frost Ray', 'Freezes whatever it hits'], [pw(P.SHIELD), 'Pearl Shield', 'Soaks up three hits'], [pw(P.HEART), 'Heart', 'One more life for the squad'], [(c) => { c.translate(0, -8); pearl(c, 0, 0, 8); }, 'Pearls', 'Find them all to open the gate'], [(c) => { c.translate(0, -7); c.scale(0.8, 0.8); drawCrown(c, A, 0, 0, 0); }, 'Golden Crowns', 'Six are hidden in the ocean']]));
    b.append(el('h3', 'Elimination'), el('p', 'The host picks this when starting any level, and chooses how many bubbles everyone gets. Each bubble is a life. Shoot, ram and stomp the others. When your last bubble pops you\'re out, and you can watch the rest. Last one floating wins, or the first to reach the finish.'));
    b.append(el('h3', 'Balloon Battle'), el('p', 'Every kart starts with 4 balloons. Your kart drives itself forward, and you steer with your left thumb. Pull down and to the side to spin round fast, or straight down to brake and back up. Tap Drift to hop. Hold it while turning to slide round corners, then let go for a boost. Drive through cigar boxes for power-ups and tap Item to use them. Lose all 4 balloons and you come back as a smoke ghost who can still cause trouble. Last one floating wins. '));
    b.append(grid(KITEMS.map((k, i) => [(c) => drawKartItem(c, i, 0, -9, 1), k.name, k.text]))); gunRules(b); infRules(b); cardRules(b); pusoyRules(b); spadesRules(b); gammonRules(b); bonesRules(b); lastRules(b); fakerRules(b);
  });
}
const soundRows = (b) => { const r = el('div', '', 'row'), lab = (n, v) => `${n}: ${v ? 'on' : 'off'}`; r.append(btn(lab('Sound effects', sound.on), 'ghost', (x) => { sound.setSfx(!sound.on); x.textContent = lab('Sound effects', sound.on); }), btn(lab('Music', sound.musicOn), 'ghost', (x) => { sound.setMusic(!sound.musicOn); x.textContent = lab('Music', sound.musicOn); }), btn(lab('See thrown stuff', store.get('toss', '1') !== '0'), 'ghost', (x) => { const v = store.get('toss', '1') === '0'; store.set('toss', v ? 1 : 0); toss.clear(); x.textContent = lab('See thrown stuff', v); })); b.append(r); };
$('b-snd').onclick = () => { sound.unlock(); sound.play('tap'); sheet((b) => { b.append(el('h2', 'Sound')); soundRows(b); }); };
$('b-pause').onclick = () => { sound.play('tap'); menu(); };
function menu() { if (screen === 'gun') { gunMenu(); return; } const pus = screen === 'pusoy', gam = screen === 'gammon', cd = atTable(screen), nt = cd && screen !== 'cards'; sheet((b) => { b.append(el('h2', 'Menu')); const r = el('div', '', 'row'); r.append(btn('Keep playing', '', closeSheet), btn('How to play', 'ghost', () => howTo(nt ? screen : cd))); if (gam && gammon.quits) r.append(btn('Give up this game', 'ghost', () => { closeSheet(); gammon.askQuit(); })); if (host && pus) r.append(btn('Buy in', 'ghost', () => pusoy.bank())); if (host) r.append(btn(nt ? 'End the night' : cd ? 'End this game' : kart.active ? 'Pick another arena' : 'Back to the map', 'ghost', () => { closeSheet(); if (nt) tables[screen].stopNight(); else if (cd) host.openLobby(); else if (kart.active) host.openArenas(); else host.quit(); })); if (host && code) r.append(btn('Who can join', 'ghost', lockSheet)); r.append(btn('Leave the room', 'ghost', leave)); b.append(r); if (pus || screen === 'spades') { const m = tables[screen].m, now = () => (pus ? m.sk : m.o.skill); if (m?.s.some((s) => s.b && !s.g)) { if (host) { let v = now(); b.append(levelRow(el, () => v, (q) => { io.sfx('tap'); v = q; level(screen).keep(q); host?.cm?.skill?.(q); })); } else b.append(el('p', `The computers are on ${GRADES[now()]}.`)); } } if (kart.active && input.motionOk) { const t = el('div', '', 'row'), lab = () => `Tilt to steer: ${input.tiltOn ? 'on' : 'off'}`; t.append(btn(lab(), 'ghost', (x) => { input.tiltOn = !input.tiltOn; store.set('tilt', input.tiltOn ? 1 : 0); x.textContent = lab(); })); b.append(t); } soundRows(b); if (!solo) b.append(el('p', cd ? 'The others wait for you on your turn.' : 'The game keeps going for everyone else while this is open.')); }); }
// The Gun Game's menu: how it shoots, how fast you turn, and the way out
function gunControls() { sheet((b) => gunS.controls(b, gunS.ended ? null : () => { closeSheet(); gunS.lay.start(); })); }
function gunMenu() { document.exitPointerLock?.(); sheet((b) => { b.append(el('h2', 'Menu')); const r = el('div', '', 'row'); r.append(btn('Keep playing', '', closeSheet), btn('Controls', 'ghost', gunControls), btn('How to play', 'ghost', () => howTo(gunS.inf ? 'inf' : 'gun'))); if (host) r.append(btn(gunS.ended ? 'Lobby' : 'End this game', 'ghost', () => { closeSheet(); host.openLobby(); })); if (host && code) r.append(btn('Who can join', 'ghost', lockSheet)); r.append(btn('Leave the room', 'ghost', leave)); b.append(r); soundRows(b); if (!solo) b.append(el('p', 'The game keeps going for everyone else while this is open.')); }); }
$('b-bub').addEventListener('pointerdown', (e) => { e.preventDefault(); input.bubbleTap = true; });
$('b-host').onclick = () => { sound.unlock(); fullscreen(); named(() => startHost(false)); }; $('b-solo').onclick = () => { sound.unlock(); fullscreen(); named(() => startHost(true)); }; $('b-join').onclick = () => { sound.unlock(); sound.play('tap'); go('rooms'); };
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
  if (link && !host && ++beat % 90 === 0) link.send({ k: 'hi' });
  if (host) host.tick(); const inp = input.read(), menu = !$('sheet').hidden || chat.on; if (menu) Object.assign(inp, { left: false, right: false, down: false, a: false, b: false, run: false, steer: 0, ax: 0, ay: 0 }); game.motionOk = input.motionOk; kart.motionOk = input.motionOk;
  if (game.active) { game.step(inp); if (game.sea) { if (game.time % 6 === 0) { const q = game.me.ride === P.FLY ? 'Rise' : game.me.ride === P.SKI && game.L.sky(game.me.x) ? 'Jump' : 'Dash'; if (labels.p !== q) { labels.p = q; $('btn-a').firstChild.textContent = q; } } } else if (game.time % 12 === 0) { const p = game.me.power; if (labels.p !== p) { labels.p = p; $('btn-b').firstChild.textContent = p === 'smoke' ? 'Puff' : 'Run'; } } } else labels.p = null;
  if (kart.active) kart.step(inp, menu); if (gunS.active) gunS.step(menu);
}
function draw() {
  if (atTable(screen)) return; if (screen === 'gun') { gunS.draw(undefined, acc / TICK); return; }
  if (kart.active && screen === 'play') { if (KR) KR.draw(kart); return; }
  if (screen === 'map' && game.map) map.draw(game.map, game.players, game.pid);
  else if (game.active && (screen === 'play' || screen === 'end')) (game.sea ? SR : R).draw(game);
  else R.title(game.players.length ? game.players.map((p) => p.char) : [0, 1, 2, 3, 4, 5]);
}
const resize = () => { R.resize(); if (KR) KR.resize(); }; addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('pointerdown', () => sound.unlock(), { passive: true });
// Stops the page from sliding around. A finger that wobbles on a button is left alone: cancelling it made iPhones drop the tap.
let t0 = null; document.addEventListener('touchstart', (e) => { const t = e.touches[0]; t0 = e.touches.length === 1 && e.target.closest('button, input, label') ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
document.addEventListener('touchmove', (e) => { if (e.target.closest('#sh-body, #rm-list, .end, .lobby, #s-arena, #c-score, #p-over, #ch-list, #ln-coach p, #ln-big')) return; const t = e.touches[0]; if (t0 && Math.hypot(t.clientX - t0.x, t.clientY - t0.y) < 28) return; if (e.cancelable) e.preventDefault(); }, { passive: false });
input.motion();
document.fonts?.ready.then(() => { R.chunks = null; });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) {
  const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; fresh = true; if (screen === 'title' && !school.on && !back && !search) location.reload(); }); navigator.serviceWorker.register('sw.js').catch(() => {});
}
requestAnimationFrame(frame); go('title'); try { sessionStorage.removeItem('retry'); } catch { /* private mode */ }
const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase(); if (invited.length === CODE_LEN && [...invited].every((c) => CODE_LETTERS.includes(c))) { history.replaceState(null, '', location.pathname + (new URLSearchParams(location.search).get('net') || new URLSearchParams(location.search).get('ph') ? location.search.replace(/room=[^&]*&?/, '') : '')); if (mine(invited)) comeBack(); else if (me.named) askCode(invited); else joinName(invited, 'Your name', () => go('title')); }
if (new URLSearchParams(location.search).get('learn') === 'spades') { history.replaceState(null, '', location.pathname + location.search.replace(/learn=spades&?/, '').replace(/[?&]$/, '')); school.open(); }
if (!back && !invited && !school.on) { const t = trail(); if (t && Date.now() - t.at < 15 * 60000 && Date.now() - t.on > 4000) comeBack(); }
window.__sq = { school, finder, listing, get back() { return back; }, get host() { return host; }, get crew() { return crew; }, get uid() { return uid; }, game, kart, cards, pusoy, spades, gammon, bones, last: last1, faker, gun: gunS, chat, toss, input, get KR() { return KR; }, R, get screen() { return screen; } };
