// The session owner. Keeps the room, the map progress and the running world, and tells everyone what happened.
import { THINGS, mayToss } from './toss.js';
import { VERSION } from './version.js';
import { MAX_PLAYERS, CHARS, clamp } from './const.js';
import { LEVELS, LAND, OCEAN, canPlay } from './levels.js';
import { SeaWorld } from './ocean/oworld.js';
import { SeaBot } from './ocean/obot.js';
import { unpack2 } from './ocean/diver.js';
import { World } from './world.js';
import { Bot } from './bot.js';
import { packPlayer, unpackPlayer } from './wire.js';
import { KartMatch } from './kart/kworld.js';
import { ARENAS } from './kart/arenas.js';
import { GunMatch } from './gun/gworld.js';
import { InfMatch } from './gun/iworld.js';
import { InfBot } from './gun/ibot.js';
import { GunBot } from './gun/gbot.js';
import { CardMatch } from './cards/cworld.js';
import { PusoyMatch } from './cards/pworld.js';
import { SpadesMatch, CHAIRS } from './cards/sworld.js';
import { GammonMatch } from './cards/gworld.js';
import { BonesMatch } from './cards/bworld.js';
import { LastMatch } from './cards/lworld.js';
import { FakerMatch } from './cards/fworld.js';
import { pack, unpack } from './pack.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { SeaLevel, seaDef } from './ocean/omap.js';
import { Diver } from './ocean/diver.js';
import { Kart } from './kart/kart.js';
import { KartBot } from './kart/kbot.js';

// Everything a game is made of, and what each part leaves out because the next phone can make it again
const KINDS = { World: [World, 'def', 'S', 'L'], SeaWorld: [SeaWorld, 'def', 'S', 'L', 'alive'], Bot: [Bot], SeaBot: [SeaBot], Player: [Player], Diver: [Diver], KartMatch: [KartMatch, 'host', 'A'], KartBot: [KartBot, 'field'], Kart: [Kart], CardMatch: [CardMatch, 'host'], PusoyMatch: [PusoyMatch, 'host'], SpadesMatch: [SpadesMatch, 'host'], GammonMatch: [GammonMatch, 'host'], BonesMatch: [BonesMatch, 'host'], LastMatch: [LastMatch, 'host'], FakerMatch: [FakerMatch, 'host'], GunMatch: [GunMatch, 'host'], GunBot: [GunBot], InfMatch: [InfMatch, 'host', 'th_', 'tl'], InfBot: [InfBot] };
const KEEP = ['phase', 'sel', 'run', 'frame', 'clock', 'lives', 'coins', 'rules', 'progress', 'talk', 'said', 'start', 'order', 'last', 'endIn', 'wipeT', 'restartIn', 'past', 'away', 'lock', 'rid', 'fin', 'world', 'km', 'cm'], WHO = ['pid', 'uid', 'dev', 'name', 'char', 'bot', 'stats', 'done', 'left', 'wins', 'kwins', 'gwins', 'ps', 'raw', 'outAt'];

const SAVE = 'stogie-squad-progress';
const rand = () => Math.random().toString(36).slice(2, 12), HELD = 5 * 60000, KNOWN = 3 * 3600000; // how long a place in a full room is kept for somebody who dropped out, and how long we still know them by name
const newStats = () => ({ score: 0, coins: 0, kills: 0, rescues: 0, bubbles: 0, order: 0, height: -1 });

export class Host {
  constructor(code = null) { this.past = new Map(); this.away = new Map(); this.lock = { mode: 'open', pass: '' }; this.rid = rand(); this.talk = []; this.said = 0;
    this.code = code;
    this.slots = new Map();
    this.phase = 'lobby'; this.sel = 0; this.run = 0; this.frame = 0; this.fxq = [];
    this.lives = 5; this.coins = 0; this.rules = { elim: false, left: 1 };
    this.progress = { unlocked: 1, gold: {}, best: {} };
    try { Object.assign(this.progress, JSON.parse(localStorage.getItem(SAVE)) || {}); } catch { /* fresh start */ }
    this.progress.unlocked = clamp(this.progress.unlocked | 0, 1, LAND); this.sel = this.progress.unlocked - 1;
  }
  persist() { try { localStorage.setItem(SAVE, JSON.stringify(this.progress)); } catch { /* private mode */ } }

  // ------------------------------------------------------------ people
  freePid() { for (let i = 0; i < MAX_PLAYERS; i++) if (!this.slots.has(i)) return i; return -1; }
  freeChar(want) { const used = new Set([...this.slots.values()].map((s) => s.char)); if (want >= 0 && want < CHARS.length && !used.has(want)) return want; return CHARS.findIndex((c) => !used.has(c.id)); }

  connect(link, slot = null) {
    link.onmsg = (m) => {
      if (!m || typeof m !== 'object') return;
      if (m.k === 'hello' && slot) { if (this.slots.get(slot.pid) === slot) this.welcome(slot, link, m); return; }
      if (m.k === 'hello') {
        if (m.v && m.v !== VERSION) { link.send({ k: 'old' }); setTimeout(() => link.close(), 400); return; }
        const S = [...this.slots.values()].filter((s) => !s.bot), dev = typeof m.d === 'string' ? m.d.slice(0, 20) : '', name = cleanName(m.name).toLowerCase(), t = this.clock || 0, quiet = (s) => !s.link || (!s.link.local && t - s.seen > 3000), called = (s) => s.name.toLowerCase() === name;
        let uid = typeof m.uid === 'string' ? m.uid.slice(0, 20) : '', old = uid && S.find((s) => s.uid === uid && !s.link?.local);
        // Somebody else sits there by now, on another phone that is still here: this is a new person
        if (old && dev && old.dev && old.dev !== dev && !quiet(old)) { old = null; uid = rand(); } else if (!old && S.some((s) => s.uid === uid)) uid = rand();
        // A phone we don't know with a name we do: somebody who dropped out and came back some other way. They get their own place back.
        if (!old && !this.away.has(uid)) { const a = [...this.away].reverse().find(([u, q]) => t - q.at < KNOWN && q.name.toLowerCase() === name && !S.some((s) => s.uid === u)); if (a) uid = a[0]; else { old = S.find((s) => called(s) && s.char === (m.char | 0) && quiet(s) && s.link); if (old) uid = old.uid; } }
        let pid;
        if (old) { // same phone, new connection: step back into the same place, score and balloons included
          const dead = old.link; if (dead) { dead.onmsg = dead.onclose = () => {}; dead.close(); } slot = old; pid = old.pid; old.link = link; old.name = this.freeName(m.name, old); old.seen = this.clock || 0; old.dev = dev;
        } else {
          // Places in a full room are kept for a few minutes for whoever lost the connection
          const kept = [...this.away].filter(([u, q]) => u !== uid && !q.left && t - q.at < HELD && !S.some((s) => s.uid === u)).length; pid = S.length + kept >= MAX_PLAYERS ? -2 : this.freePid();
          if (pid === -1) { const b = [...this.slots.values()].find((s) => s.bot); if (b) { this.drop(b.pid, true); pid = this.freePid(); } }
          if (pid < 0) { link.send({ k: 'full' }); setTimeout(() => link.close(), 400); return; }
          slot = this.addSlot({ pid, name: this.freeName(m.name), char: this.freeChar(m.char | 0), link, uid, dev }); this.away.delete(uid);
          const was = uid && this.phase === 'play' && this.past.get(uid); if (was) { slot.stats = was.stats; slot.left = was.left; slot.wins = was.wins; }
        }
        this.welcome(slot, link, m); return;
      }
      if (slot) this.onClient(slot, m);
    };
    link.onclose = () => { if (slot && this.slots.get(slot.pid) === slot) this.drop(slot.pid, false, !!link.left); };
  }
  // Everything a phone needs to be where everybody else is. m.re: it never left, only the host changed, so what it is already showing stays.
  welcome(slot, link, m) {
    const re = !!m.re && m.pid === slot.pid; link.send({ k: 'welcome', pid: slot.pid, code: this.code, uid: slot.uid, re }); this.sendLobby(); this.sendMap(link); for (let i = 0; i < this.talk.length; i += 12) link.send({ k: 'chats', l: this.talk.slice(i, i + 12) });
    if (this.phase === 'play') { if (!re || m.run !== this.run || !slot.ps) this.sendStart(slot, true); }
    else if (this.phase === 'arena') { if (!re || m.at !== 'arena') link.send({ k: 'Ka' }); }
    else if (this.phase === 'kart' || this.phase === 'gun') { if (!re || m.run !== this.run || !this.km.ks.has(slot.pid)) { this.km.enter(slot, slot.pid, true); this.km.check(); } }
    else if (this.phase === 'cards') this.cm.enter(slot);
    else if (re && this.fin && m.at !== 'end' && /results$/.test(this.phase)) link.send(this.fin);
  }
  // ------------------------------------------------------------ the list of open games
  // What the room is busy with, by the name it has on the shelf of games. Nothing while everybody is in the lobby.
  get playing() { const C = this.cm, K = this.km; if (C) this.last1 = C instanceof PusoyMatch ? 'm-pus' : C instanceof SpadesMatch ? 'm-spa' : C instanceof GammonMatch ? 'm-gam' : C instanceof BonesMatch ? 'm-bon' : C instanceof LastMatch ? 'm-las' : C instanceof FakerMatch ? 'm-fak' : 'm-card'; else if (K) this.last1 = K instanceof InfMatch ? 'm-inf' : K instanceof GunMatch ? 'm-gun' : 'm-kart'; return this.phase === 'lobby' ? '' : this.phase === 'arena' ? 'm-kart' : C || K || /^.results$/.test(this.phase) ? this.last1 || '' : this.sea ? 'm-sea' : 'm-adv'; }
  // How many people are in, and whether one more fits
  get crowd() { const t = this.clock || 0, S = [...this.slots.values()], n = S.filter((s) => !s.bot).length, kept = [...this.away].filter(([u, q]) => !q.left && t - q.at < HELD && !S.some((s) => s.uid === u)).length; return { n, b: S.length - n, f: n + kept >= MAX_PLAYERS }; }
  // ------------------------------------------------------------ moving to another phone
  people() { return [...this.slots.values()].filter((s) => !s.bot && s.uid).map((s) => s.uid); }
  // Changes whenever there is something new worth passing on
  mark() { return JSON.stringify([this.phase, this.run, this.cm ? this.cm.v : this.world || this.km ? this.frame : 0, this.said, this.sel, this.lives, this.coins, this.progress.unlocked, [...this.slots.values()].map((s) => [s.pid, s.uid, s.name, s.char, !!s.bot])]); }
  live() { return this.phase === 'play' || this.phase === 'kart' || this.phase === 'gun'; }
  freeze() { const o = { code: this.code, slots: [...this.slots.values()].map((s) => Object.fromEntries(WHO.map((k) => [k, s[k]]))) }; for (const k of KEEP) o[k] = this[k]; if (this.world?.pack) o.sea = this.world.pack(); return JSON.stringify(pack(o, KINDS)); }
  // t: how far the game had got on this phone, which may be a moment later than the last word from the old host
  static thaw(text, t = -1e9) {
    const o = unpack(JSON.parse(text), KINDS), h = new Host(o.code), mine = h.progress; for (const k of KEEP) if (k in o) h[k] = o[k];
    // This phone's own cigars and levels are kept too
    const P = h.progress; P.unlocked = Math.max(P.unlocked | 0, mine.unlocked); for (const [k, l] of Object.entries(mine.gold || {})) P.gold[k] = Array.from({ length: Math.max(l.length, P.gold[k]?.length || 0) }, (_, i) => l[i] || P.gold[k]?.[i] || 0); P.best = { ...mine.best, ...P.best };
    for (const s of o.slots) h.slots.set(s.pid, { bot: null, done: false, left: 0, wins: 0, ps: null, ...s, link: null, q: -1, seen: h.clock || 0 });
    const W = h.world; if (W) { W.S = h.session(); W.def = h.sea ? seaDef() : LEVELS[h.sel]; if (h.sea) { W.L = new SeaLevel(W.def); W.alive = []; SeaWorld.unpack(W.L, o.sea || {}); } else { W.L = new Level(W.def); for (const [k, v] of W.diffs) W.L.set(k % W.L.w, Math.floor(k / W.L.w), v); } if (t > W.t && t < W.t + 1200) W.t = t; }
    if (h.km) { h.km.host = h; if (h.km.wake) h.km.wake(h); else h.km.A = ARENAS[h.km.idx]; if (t > h.km.t && t < h.km.t + 1200) h.km.t = t; } if (h.cm) { h.cm.host = h; h.cm.v += 1000; } return h;
  }
  // Somebody who was already in, on the line they already have to this phone
  adopt(uid, link) { const s = [...this.slots.values()].find((q) => q.uid === uid && !q.bot && !q.link); if (!s) return false; s.link = link; s.seen = this.clock || 0; this.connect(link, s); return true; }

  addSlot(o) { const s = { bot: null, stats: newStats(), done: false, left: 0, wins: 0, ps: null, seen: this.clock || 0, ...o }; this.slots.set(s.pid, s); return s; }
  // left: they said goodbye, so nobody has to keep a place for them
  drop(pid, quiet, left = false) { const s = this.slots.get(pid); if (s?.uid && !s.bot) { this.away.delete(s.uid); this.away.set(s.uid, { name: s.name, at: this.clock || 0, left }); if (this.away.size > 24) this.away.delete(this.away.keys().next().value); } if (s?.uid) this.past.set(s.uid, { stats: s.stats, left: s.left, wins: s.wins }); this.slots.delete(pid); if (this.km) this.km.drop(pid, s?.uid, quiet); if (this.cm) this.cm.drop(pid); this.sendLobby(); }
  get busy() { return this.phase === 'play' || this.phase === 'kart' || this.phase === 'gun' || this.phase === 'cards'; }

  addBot() { // also between games at a table, when somebody left and the host sets up the next one
    const pid = this.freePid(); if (pid < 0 || (this.busy && !this.cm)) return;
    const char = this.freeChar(-1);
    this.addSlot({ pid, name: CHARS[char].name, char, link: null, bot: new Bot(pid, char) });
    this.sendLobby();
  }
  removeBot() { const b = [...this.slots.values()].reverse().find((s) => s.bot); if (b && !this.busy) this.drop(b.pid); }

  // Somebody typed something: everybody gets it, and people who join later can read back
  chat(s, t) {
    if (typeof t !== 'string') return; const now = Date.now(), text = [...t.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, 200).join(''); if (!text) return;
    s.talk = (s.talk || []).filter((q) => now - q < 8000); if (s.talk.length >= 10) return; s.talk.push(now); const m = { id: ++this.said, p: s.pid, n: s.name, c: s.char, t: text }; this.talk.push(m); if (this.talk.length > 60) this.talk.shift(); this.all({ k: 'chat', ...m });
  }
  // Somebody threw something at somebody. Everybody sees it, and computer players like to throw something back.
  toss(s, p, i) {
    const at = this.slots.get(p); if (!at || at === s || !THINGS[i] || !Number.isInteger(i) || this.phase === 'play' || this.phase === 'kart' || this.phase === 'gun' || !mayToss(s, Date.now())) return; this.all({ k: 'toss', f: s.pid, p, i });
    if (at.bot && !s.bot && !at.back && Math.random() < 0.75) { const l = THINGS.map((_, k) => k).filter((k) => !THINGS[k].nice === !THINGS[i].nice); at.back = { t: this.frame + 55 + Math.random() * 70, p: s.pid, i: l[Math.floor(Math.random() * l.length)] }; }
  }
  onClient(s, m) {
    s.seen = this.clock || 0;
    if (m.k === 'toss') { this.toss(s, m.p, m.i); return; } if (m.k === 'seat') { const no = this.cm?.sitIn?.(s); if (no) s.link?.send({ k: 'why', t: no }); return; }
    if (m.k === 'say') { this.chat(s, m.t); return; }
    if (/^[CPSGDUF]a$/.test(m.k)) { if (this.cm) this.cm.client(s, m); return; }
    if (m.k === 'Kp' || m.k === 'Ke' || m.k === 'Wp' || m.k === 'We') { if (this.km) this.km.client(s, m); return; }
    if (m.k === 'p' && m.run === this.run && this.phase === 'play') { const u = unpackPlayer(m.s, this.sea && unpack2); if (u) { u.pid = s.pid; m.s[0] = s.pid; if (!(m.q < s.q)) { s.q = m.q; s.ps = u; s.raw = m.s; if (this.rules.elim) s.left = u.left; } } }
    else if (m.k === 'e' && m.run === this.run && this.phase === 'play' && Array.isArray(m.e)) { for (const ev of m.e.slice(0, 40)) if (Array.isArray(ev)) this.world.event(s.pid, ev); }
    else if (m.k === 'char' && !this.busy) { const c = m.char | 0; if (![...this.slots.values()].some((o) => o !== s && o.char === c && !o.bot) && c >= 0 && c < CHARS.length) { const b = [...this.slots.values()].find((o) => o.bot && o.char === c); const old = s.char; s.char = c; if (b) { b.char = old; b.name = CHARS[old].name; b.bot.p.char = old; } this.sendLobby(); } }
    else if (m.k === 'name') { s.name = this.freeName(m.name, s); this.sendLobby(); }
  }

  bye() { for (const s of this.slots.values()) if (s.link && !s.link.local) s.link.send({ k: 'bye' }); }
  all(m) { if (/end$/.test(m.k)) this.fin = m; for (const s of this.slots.values()) if (s.link) s.link.send(m); }
  allFast(m) { for (const s of this.slots.values()) if (s.link) s.link.sendFast(m); }
  // Two friends called Ali: the second one shows as Ali 2, so scores and money are never mixed up
  freeName(n, me) { const c = cleanName(n), taken = (t) => [...this.slots.values()].some((s) => s !== me && !s.bot && s.name.toLowerCase() === t.toLowerCase()); let t = c; for (let i = 2; taken(t); i++) t = `${c.slice(0, 8).trim()} ${i}`; return t; }
  sendLobby() { this.all({ k: 'lobby', phase: this.phase, code: this.code, ps: [...this.slots.values()].map((s) => ({ pid: s.pid, name: s.name, char: s.char, bot: !!s.bot, u: s.uid || '' })) }); }
  mapMsg() { return { k: 'map', phase: this.phase, sel: this.sel, unlocked: this.progress.unlocked, gold: this.progress.gold, lives: this.lives, coins: this.coins }; }
  sendMap(link) { if (link) link.send(this.mapMsg()); else this.all(this.mapMsg()); }

  // ------------------------------------------------------------ flow
  // o: { rounds }. Con Con needs at least two at the table.
  playCards(o) { if (this.busy) return; if (this.slots.size < 2) while (this.slots.size < 4) this.addBot(); this.world = this.km = null; this.phase = 'cards'; this.sendLobby(); this.cm = new CardMatch(this, o); }
  // Pusoy: up to four play, for whatever the host set. See PusoyMatch for the options.
  playPusoy(o) { if (this.busy) return; while (this.slots.size < 2) this.addBot(); this.world = this.km = null; this.phase = 'cards'; this.sendLobby(); this.cm = new PusoyMatch(this, o); }
  // Spades: always four chairs, filled up with computer players. See SpadesMatch for the options.
  playSpades(o) { if (this.busy) return; while (this.slots.size < CHAIRS) this.addBot(); this.world = this.km = null; this.phase = 'cards'; this.sendLobby(); this.cm = new SpadesMatch(this, o); }
  // Backgammon: one against one or two teams, and everybody else waits for a turn. See GammonMatch for the options.
  playGammon(o) { if (this.busy) return; while (this.slots.size < 2) this.addBot(); this.world = this.km = null; this.phase = 'cards'; this.sendLobby(); this.cm = new GammonMatch(this, o); }
  // Bones, Last Card and Find the Faker: everybody in the room plays. See BonesMatch, LastMatch and FakerMatch for the options.
  playBones(o) { this.table(BonesMatch, o, o?.teams ? 4 : 2); }
  playLast(o) { this.table(LastMatch, o, 2); }
  playFaker(o) { this.table(FakerMatch, o, this.slots.size < 3 ? 4 : 3); } // with one or two people it needs a few computers to be any fun
  table(Match, o, least) { if (this.busy) return; while (this.slots.size < least || (least === 4 && this.slots.size === 5)) this.addBot(); this.world = this.km = null; this.phase = 'cards'; this.sendLobby(); this.cm = new Match(this, o); }
  openArenas() { this.world = null; this.km = null; this.cm = null; this.phase = 'arena'; this.sendLobby(); this.all({ k: 'Ka' }); }
  playKart(i) { if (this.phase !== 'arena' || !ARENAS[i]) return; while (this.slots.size < 2) this.addBot(); this.phase = 'kart'; this.km = new KartMatch(this, i); }
  // Gun Game: everybody in the room runs around the docks. See GunMatch for the options.
  playGun(o) { if (this.busy) return; while (this.slots.size < 2) this.addBot(); this.world = this.cm = null; this.phase = 'gun'; this.sendLobby(); this.km = new GunMatch(this, o); }
  // Infected: same docks at night. Block the doors, somebody turns, one hit and you are a zombie too. See InfMatch.
  playInfected(o) { if (this.busy) return; while (this.slots.size < 2) this.addBot(); this.world = this.cm = null; this.phase = 'gun'; this.sendLobby(); this.km = new InfMatch(this, o); }
  openMap() { this.world = null; this.km = null; this.cm = null; this.phase = 'map'; this.sendLobby(); this.sendMap(); }
  openLobby() { this.world = null; this.km = null; this.cm = null; this.phase = 'lobby'; this.sendLobby(); this.sendMap(); }
  select(i) { if (this.phase !== 'map') return; const n = i; if (n !== this.sel && canPlay(n, this.progress.unlocked)) { this.sel = n; this.sendMap(); } }
  get sea() { return this.sel === OCEAN; }
  // rules: { elim, left }. In elimination everybody has their own bubbles and the last one floating wins.
  play(rules) {
    if (rules) this.rules = { elim: !!rules.elim, left: clamp(rules.left | 0, 1, 20) }; if (this.rules.elim) while (this.slots.size < 2) this.addBot();
    this.phase = 'play'; this.past.clear(); for (const s of this.slots.values()) { s.stats = newStats(); s.left = this.rules.elim ? this.rules.left : 0; s.outAt = 0; }
    this.start = this.frame; this.begin(false, null);
  }
  begin(cp, gold, keep) {
    this.run++; this.order = 0; this.last = -1; this.endIn = -1; this.wipeT = 0; this.restartIn = -1; this.fxq = [];
    const elim = this.rules.elim; this.world = this.sea ? new SeaWorld(null, this.session(), { cp, gold, keep, elim }) : new World(LEVELS[this.sel], this.session(), { cp, gold });
    for (const s of this.slots.values()) { s.done = false; this.sendStart(s, false); }
  }
  sendStart(s, late) {
    const W = this.world, [x, y] = W.spawnPoint(s.pid);
    let sx = x, sy = y;
    if (late) { const o = [...this.slots.values()].find((q) => q !== s && q.ps && q.ps.state === 'play'); if (o) { sx = o.ps.x - 40; sy = this.sea ? o.ps.y : 60; } }
    s.ps = { pid: s.pid, x: sx, y: sy, vx: 0, vy: 0, face: 1, state: 'play', power: 'small', anim: 'idle', star: 0, mega: 0, inv: 0, rings: [], shots: [], left: s.left }; s.raw = null; s.q = -1; const elim = this.rules.elim, out = elim && s.left <= 0; if (out) { s.ps.state = 'out'; s.outAt ||= 1; }
    if (s.bot) { if (this.sea !== s.bot instanceof SeaBot) s.bot = this.sea ? new SeaBot(s.pid, s.char) : new Bot(s.pid, s.char); s.bot.p.char = s.char; s.bot.reset(sx, sy); s.bot.p.left = s.left; if (elim) s.bot.p.power = 'big'; if (out) s.bot.p.state = 'out'; return; } if (!s.link) return;
    s.link.send({ k: 'start', run: this.run, lvl: this.sel, x: sx, y: sy, late, cp: W.cp, gold: [...W.gold], t: W.t, elim, left: s.left, d: W.pack ? W.pack() : [...W.diffs], lives: this.lives, coins: this.coins });
  }
  quit() { if (this.phase === 'play') { if (this.lives <= 0) { this.lives = 5; this.coins = 0; } this.phase = 'map'; this.world = null; this.sendLobby(); this.sendMap(); } }

  session() {
    const st = (pid) => this.slots.get(pid)?.stats;
    return {
      nPlayers: () => this.slots.size,
      power: (pid) => this.slots.get(pid)?.ps?.power || 'small',
      pos: (pid) => this.slots.get(pid)?.ps,
      addCoin: (pid) => { const s = st(pid); if (s) { s.coins++; s.score += 100; } if (++this.coins >= 100) { this.coins -= 100; this.lives++; this.fxq.push(['1up']); } },
      stat: (pid, k, n) => { const s = st(pid); if (s) s[k] += n; },
      score: (pid, n) => { const s = st(pid); if (s) s.score += n; },
      heart: (pid) => { if (!this.rules.elim) { this.lives++; this.fxq.push(['1up']); } },
      life: (n) => { this.lives += n; this.fxq.push(['1up']); },
      fx: (f) => { this.fxq.push(f); if (f[0] === 'g') { const s = this.slots.get(f[1]); if (s?.bot) s.bot.p.grant(f[2], { L: this.world.L, elim: this.rules.elim, sfx() {} }); } else if (f[0] === 'bo' && this.rules.elim) { const s = this.slots.get(f[1]); if (s?.bot && !this.sea) s.bot.p.hurt({ L: this.world.L, elim: true, sfx() {}, fx() {}, emit: (...ev) => this.world.event(s.pid, ev) }, 'stomp', f[2]); } },
      onGoal: (pid, h) => {
        const s = this.slots.get(pid); if (!s || s.done) return;
        s.done = true; s.stats.order = ++this.order; s.stats.height = h;
        s.stats.score += h * 200 + Math.max(0, 6 - this.order) * 300;
        this.fxq.push(['goal', pid, h]);
        if (this.rules.elim) { if (this.endIn < 0) this.endIn = 170; } else if (this.last < 0) this.last = (this.sea ? 60 : 20) * 60;
      },
    };
  }

  // Keep every line warm, and let go of phones that have gone quiet (locked, closed, out of range). They can hop back in with the code.
  pulse() { this.all({ k: 'hi' }); for (const s of [...this.slots.values()]) if (!s.bot && !s.link?.local && this.clock - s.seen > 10000) { if (s.link) s.link.close(); else this.drop(s.pid); } }

  // Called 60 times a second on the host phone.
  tick() {
    this.frame++;
    const now = performance.now(); this.clock = (this.clock || 0) + Math.min(1000, now - (this.lastNow || now)); this.lastNow = now;
    if (this.frame % 90 === 0) this.pulse();
    for (const s of this.slots.values()) if (s.back && this.frame >= s.back.t) { const b = s.back; s.back = null; this.toss(s, b.p, b.i); }
    if (this.km) { this.km.tick(); return; } if (this.cm) { this.cm.tick(); return; }
    if (this.phase !== 'play' || !this.world) return;
    const W = this.world, slots = [...this.slots.values()];
    if (this.restartIn >= 0) {
      if (--this.restartIn < 0) { if (this.lives <= 0) { this.lives = 5; this.coins = 0; this.phase = 'map'; this.world = null; this.sendLobby(); this.sendMap(); } else this.begin(W.cp, W.gold, W); }
      return;
    }
    const states = slots.map((s) => s.ps).filter(Boolean);
    W.step(states);
    const elim = this.rules.elim, humans = elim ? [] : slots.filter((s) => !s.bot && s.ps).map((s) => s.ps), lead = this.sea && !elim ? states.reduce((a, p) => (p.state === 'play' ? Math.max(a, p.x) : a), 0) : 0;
    for (const s of slots) if (s.bot) {
      const p = s.bot.p;
      const env = { L: W.L, t: W.t, enemies: W.enemies, items: W.items.map((i) => ({ ...i, st: i.st })), others: states.filter((o) => o.pid !== s.pid), goldTaken: W.gold, emit: (...ev) => W.event(s.pid, ev), sfx() {}, fx() {}, shared: true, elim, lead, cp: W.cp, boss: W.boss };
      p.step(s.bot.input(env, humans), env);
      s.raw = packPlayer(p); s.ps = unpackPlayer(s.raw, this.sea && unpack2); s.ps.rings = p.rings; if (elim) s.left = p.left;
    }
    // Level over?
    if (elim) { if (this.knockout(slots)) return; }
    else if (this.last >= 0) {
      if (this.last > 0) this.last--;
      const left = slots.filter((s) => !s.done);
      if ((!left.length || left.every((s) => s.ps?.state === 'bubble' || s.bot)) && this.endIn < 0) this.endIn = left.length ? 170 : 130;
      if (this.last === 0 && this.endIn < 0) this.endIn = 30;
      if (this.endIn > 0 && --this.endIn === 0) return this.finish();
    } else if (slots.length && slots.every((s) => s.ps?.state === 'bubble')) {
      if (++this.wipeT > 45) { this.lives--; this.flush(); this.all({ k: 'wipe', run: this.run, lives: this.lives }); this.restartIn = this.lives <= 0 ? 260 : 150; return; }
    } else this.wipeT = 0;
    this.flush();
    if (this.frame % 3 === 0) {
      const m = { k: 's', run: this.run, t: W.t, p: slots.map((s) => s.raw).filter(Boolean), e: this.sea ? [] : W.snapEnemies(), i: W.snapItems(), h: [this.lives, this.coins, this.last > 0 ? Math.ceil(this.last / 60) : -1], sc: slots.map((s) => [s.pid, s.stats.score]) };
      if (this.sea) for (const s of slots) { if (s.link) s.link.sendFast({ ...m, e: W.snapEnemies(s.ps?.x) }); } else this.allFast(m);
    }
  }
  // Elimination: who is still in it? Ends when one is left, when someone reaches the finish, or when no real player is left to watch for.
  knockout(slots) {
    for (const s of slots) if (!s.outAt && s.ps?.state === 'out') { s.outAt = this.frame; this.fxq.push(['out', s.pid]); }
    const inn = slots.filter((s) => !s.outAt); if (this.endIn < 0 && (inn.length < 2 || !inn.some((s) => !s.bot))) this.endIn = 150;
    if (this.endIn > 0 && --this.endIn === 0) { this.finish(); return true; } return false;
  }
  flush() { if (this.fxq.length) { this.all({ k: 'fx', run: this.run, f: this.fxq }); this.fxq = []; } }

  finish() {
    const W = this.world, i = this.sel, P = this.progress, elim = this.rules.elim; if (elim) return this.crown(i);
    const g = P.gold[i] || [0, 0, 0]; P.gold[i] = W.gold.map((v, k) => v || g[k] || 0);
    const first = !this.sea && P.unlocked === i + 1;
    if (!this.sea) P.unlocked = Math.min(LAND, Math.max(P.unlocked, i + 2));
    const won = i === LAND - 1;
    this.persist();
    const res = [...this.slots.values()].map((s) => ({ pid: s.pid, name: s.name, char: s.char, bot: !!s.bot, done: s.done, ...s.stats })).sort((a, b) => b.score - a.score);
    this.flush();
    this.all({ k: 'end', lvl: i, res, gold: W.gold, won, first, secs: Math.round((this.frame - this.start) / 60) });
    this.phase = 'results'; this.world = null;
    if (first && !won) this.sel = i + 1;
  }
  // Elimination results: finishers first, then whoever lasted longest
  crown(i) {
    const rank = (s) => (s.done ? 1e12 - s.stats.order : s.outAt ? s.outAt : 1e10 + (s.left || 0) * 1e8 + (s.ps?.x || 0)), l = [...this.slots.values()].sort((a, b) => rank(b) - rank(a)); if (l[0]) l[0].wins++;
    this.flush(); this.all({ k: 'end', lvl: i, elim: true, left: this.rules.left, gold: [], res: l.map((s) => ({ pid: s.pid, name: s.name, char: s.char, bot: !!s.bot, done: s.done, left: s.outAt ? 0 : s.left, wins: s.wins, ...s.stats })) }); this.phase = 'results'; this.world = null;
  }
  again() { if (this.phase === 'results') this.play(); }
}

export function cleanName(n) { return String(n ?? '').replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 10) || 'Player'; }
