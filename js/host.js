// The session owner. Keeps the room, the map progress and the running world, and tells everyone what happened.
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
import { CardMatch } from './cards/cworld.js';
import { PusoyMatch } from './cards/pworld.js';
import { SpadesMatch, CHAIRS } from './cards/sworld.js';
import { GammonMatch } from './cards/gworld.js';

const SAVE = 'stogie-squad-progress';
const newStats = () => ({ score: 0, coins: 0, kills: 0, rescues: 0, bubbles: 0, order: 0, height: -1 });

export class Host {
  constructor(code = null) { this.past = new Map(); this.talk = []; this.said = 0;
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

  connect(link) {
    let slot = null;
    link.onmsg = (m) => {
      if (!m || typeof m !== 'object') return;
      if (m.k === 'hello' && !slot) {
        if (m.v && m.v !== VERSION) { link.send({ k: 'old' }); setTimeout(() => link.close(), 400); return; }
        const uid = typeof m.uid === 'string' ? m.uid.slice(0, 20) : '', old = uid && [...this.slots.values()].find((s) => s.uid === uid && s.link && !s.link.local);
        let pid;
        if (old) { // same phone, new connection: step back into the same place, score and balloons included
          const dead = old.link; dead.onmsg = dead.onclose = () => {}; dead.close(); slot = old; pid = old.pid; old.link = link; old.name = this.freeName(m.name, old); old.seen = this.clock || 0;
        } else {
          pid = this.freePid();
          if (pid < 0) { const b = [...this.slots.values()].find((s) => s.bot); if (b) { this.drop(b.pid, true); pid = this.freePid(); } }
          if (pid < 0) { link.send({ k: 'full' }); setTimeout(() => link.close(), 400); return; }
          slot = this.addSlot({ pid, name: this.freeName(m.name), char: this.freeChar(m.char | 0), link, uid });
          const was = uid && this.phase === 'play' && this.past.get(uid); if (was) { slot.stats = was.stats; slot.left = was.left; slot.wins = was.wins; }
        }
        link.send({ k: 'welcome', pid, code: this.code });
        this.sendLobby(); this.sendMap(link); if (this.talk.length) link.send({ k: 'chats', l: this.talk });
        if (this.phase === 'play') this.sendStart(slot, true);
        else if (this.phase === 'arena') link.send({ k: 'Ka' });
        else if (this.phase === 'kart') { this.km.enter(slot, slot.pid, true); this.km.check(); }
        else if (this.phase === 'cards') this.cm.enter(slot);
        return;
      }
      if (slot) this.onClient(slot, m);
    };
    link.onclose = () => { if (slot && this.slots.get(slot.pid) === slot) this.drop(slot.pid); };
  }
  addSlot(o) { const s = { bot: null, stats: newStats(), done: false, left: 0, wins: 0, ps: null, seen: this.clock || 0, ...o }; this.slots.set(s.pid, s); return s; }
  drop(pid, quiet) { const s = this.slots.get(pid); if (s?.uid) this.past.set(s.uid, { stats: s.stats, left: s.left, wins: s.wins }); this.slots.delete(pid); if (this.km) this.km.drop(pid, s?.uid, quiet); if (this.cm) this.cm.drop(pid); this.sendLobby(); }
  get busy() { return this.phase === 'play' || this.phase === 'kart' || this.phase === 'cards'; }

  addBot() {
    const pid = this.freePid(); if (pid < 0 || this.busy) return;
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
  onClient(s, m) {
    s.seen = this.clock || 0;
    if (m.k === 'say') { this.chat(s, m.t); return; }
    if (m.k === 'Ca' || m.k === 'Pa' || m.k === 'Sa' || m.k === 'Ga') { if (this.cm) this.cm.client(s, m); return; }
    if (m.k === 'Kp' || m.k === 'Ke') { if (this.km) this.km.client(s, m); return; }
    if (m.k === 'p' && m.run === this.run && this.phase === 'play') { const u = unpackPlayer(m.s, this.sea && unpack2); if (u) { u.pid = s.pid; m.s[0] = s.pid; if (!(m.q < s.q)) { s.q = m.q; s.ps = u; s.raw = m.s; if (this.rules.elim) s.left = u.left; } } }
    else if (m.k === 'e' && m.run === this.run && this.phase === 'play' && Array.isArray(m.e)) { for (const ev of m.e.slice(0, 40)) if (Array.isArray(ev)) this.world.event(s.pid, ev); }
    else if (m.k === 'char' && !this.busy) { const c = m.char | 0; if (![...this.slots.values()].some((o) => o !== s && o.char === c && !o.bot) && c >= 0 && c < CHARS.length) { const b = [...this.slots.values()].find((o) => o.bot && o.char === c); const old = s.char; s.char = c; if (b) { b.char = old; b.name = CHARS[old].name; b.bot.p.char = old; } this.sendLobby(); } }
    else if (m.k === 'name') { s.name = this.freeName(m.name, s); this.sendLobby(); }
  }

  bye() { for (const s of this.slots.values()) if (s.link && !s.link.local) s.link.send({ k: 'bye' }); }
  all(m) { for (const s of this.slots.values()) if (s.link) s.link.send(m); }
  allFast(m) { for (const s of this.slots.values()) if (s.link) s.link.sendFast(m); }
  // Two friends called Ali: the second one shows as Ali 2, so scores and money are never mixed up
  freeName(n, me) { const c = cleanName(n), taken = (t) => [...this.slots.values()].some((s) => s !== me && !s.bot && s.name.toLowerCase() === t.toLowerCase()); let t = c; for (let i = 2; taken(t); i++) t = `${c.slice(0, 8).trim()} ${i}`; return t; }
  sendLobby() { this.all({ k: 'lobby', phase: this.phase, code: this.code, ps: [...this.slots.values()].map((s) => ({ pid: s.pid, name: s.name, char: s.char, bot: !!s.bot })) }); }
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
  openArenas() { this.world = null; this.km = null; this.cm = null; this.phase = 'arena'; this.sendLobby(); this.all({ k: 'Ka' }); }
  playKart(i) { if (this.phase !== 'arena' || !ARENAS[i]) return; while (this.slots.size < 2) this.addBot(); this.phase = 'kart'; this.km = new KartMatch(this, i); }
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
    if (s.bot) { if (this.sea !== s.bot instanceof SeaBot) s.bot = this.sea ? new SeaBot(s.pid, s.char) : new Bot(s.pid, s.char); s.bot.p.char = s.char; s.bot.reset(sx, sy); s.bot.p.left = s.left; if (elim) s.bot.p.power = 'big'; if (out) s.bot.p.state = 'out'; return; }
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
  pulse() { this.all({ k: 'hi' }); for (const s of [...this.slots.values()]) if (s.link && !s.link.local && this.clock - s.seen > 10000) s.link.close(); }

  // Called 60 times a second on the host phone.
  tick() {
    this.frame++;
    const now = performance.now(); this.clock = (this.clock || 0) + Math.min(1000, now - (this.lastNow || now)); this.lastNow = now;
    if (this.frame % 90 === 0) this.pulse();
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
