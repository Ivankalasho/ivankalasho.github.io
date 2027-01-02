// Phone-to-phone networking. One phone hosts; the others connect straight to it over WebRTC (PeerJS finds the phones for each other).
// `?net=local` swaps in a same-browser channel, used for testing with several tabs.
import { OWN } from './relay.js';

const PREFIX = 'stogiesquad-v1-';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE_LETTERS = LETTERS;
export const CODE_LEN = 4;

const q = new URLSearchParams(location.search);
export const LOCAL = q.get('net') === 'local';

export function makeCode() {
  let s = '';
  const r = crypto.getRandomValues(new Uint8Array(CODE_LEN));
  for (const v of r) s += LETTERS[v % LETTERS.length];
  return s;
}

// Phones reach each other directly whenever they can, on any mix of Wi-Fi and mobile data. When a network won't allow that, a relay passes
// the traffic along; it stays encrypted between the phones. OWN is this game's own relay account (see relay.js), the others are free public ones.
const relay = q.get('relay'); // tests: ?relay=user:password@host:port uses that relay and nothing else
async function peerOptions() {
  const ice = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...OWN, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }];
  // Open Relay used to publish this shared key for everyone. It did not answer when last tested, so it is only a last chance.
  try {
    const username = `${Math.floor(Date.now() / 1000) + 86400}:squad`, enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode('openrelayprojectsecret'), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const credential = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(username))))), at = 'staticauth.openrelay.metered.ca';
    ice.push({ urls: [`turn:${at}:80`, `turns:${at}:443?transport=tcp`], username, credential });
  } catch { /* carry on without it */ }
  if (relay) { const [who, at] = relay.split('@'), [username, credential] = who.split(':'); ice.splice(0, ice.length, { urls: [`turn:${at}`], username, credential }); }
  const config = { iceServers: ice, sdpSemantics: 'unified-plan', ...(relay && { iceTransportPolicy: 'relay' }) };
  if (q.get('ph')) return { host: q.get('ph'), port: +(q.get('pp') || 9000), path: '/', secure: false, debug: 1, config: relay ? config : { iceServers: [] } };
  return { debug: 1, config };
}

let lib = null;
function loadPeer() {
  if (window.Peer) return Promise.resolve();
  if (!lib) {
    lib = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error('lib')); };
      document.head.append(s);
    });
  }
  return lib;
}

// Wraps an ordered channel (events) and an unordered one (positions) as one connection.
class Link {
  constructor(id) { this.id = id; this.onmsg = () => {}; this.onclose = () => {}; this.r = null; this.u = null; this.open = false; this.closed = false; }
  attach(c, kind) {
    this[kind] = c;
    c.on('data', (d) => { if (!this.closed) this.onmsg(d); });
    const end = () => this.end();
    if (kind === 'r') { c.on('close', end); c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') end(); }); }
    c.on('error', () => { if (kind === 'r') end(); });
  }
  send(m) { try { if (this.r && this.r.open) this.r.send(m); } catch { /* closing */ } }
  sendFast(m) {
    const c = this.u && this.u.open ? this.u : this.r;
    try { if (c && c.open && !(c.dataChannel && c.dataChannel.bufferedAmount > 60000)) c.send(m); } catch { /* closing */ }
  }
  end() { if (this.closed) return; this.closed = true; try { this.r && this.r.close(); this.u && this.u.close(); } catch { /* already gone */ } this.onclose(); }
  close() { this.end(); }
}

// Everybody who calls this phone: two channels from the same try become one Link.
function answer(peer, onLink) {
  const links = new Map(); peer.on('connection', (c) => {
    const key = c.peer + ':' + (c.metadata?.n || 0); // one entry per try, so a failed try can't close a later one
    let l = links.get(key); if (!l || l.closed) { l = new Link(key); links.set(key, l); }
    const kind = c.label === 'u' ? 'u' : 'r'; l.attach(c, kind); if (kind === 'r') c.on('open', () => { l.open = true; onLink(l); });
  });
}
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

export async function openRoom(onLink, onStatus = () => {}) {
  if (!LOCAL) await loadPeer();
  for (let tries = 0; tries < 5; tries++) { const code = makeCode(); try { return await door(code, onLink, onStatus); } catch (e) { if (e.type !== 'unavailable-id') throw e; } }
  throw new Error('busy');
}

// The room's code is the name the host's phone answers to. { code, close: hang up on everybody, release: stop answering but keep talking, refresh }
async function door(code, onLink, onStatus = () => {}) {
  if (LOCAL) { const d = localDoor(PREFIX + code, onLink); return { code, ...d }; } const options = await peerOptions();
  return new Promise((ok, no) => {
    const peer = new window.Peer(PREFIX + code, options); let ready = false, closing = false, again = 0, pause = 2500;
    const timer = setTimeout(() => { if (!ready) { peer.destroy(); no(new Error('timeout')); } }, 15000);
    peer.on('open', () => { if (ready) { onStatus('online'); return; } ready = true; clearTimeout(timer); ok({ code, close: () => { closing = true; peer.destroy(); }, release: () => { closing = true; clearTimeout(again); if (!peer.destroyed) peer.disconnect(); },
      // After the phone was asleep the line to the matchmaker is dead even if it doesn't look it. Open a new one under the same code; friends already in stay connected.
      refresh: () => { if (closing || peer.destroyed) return; pause = 50; if (peer.disconnected) back(); else peer.disconnect(); } }); });
    const back = () => { clearTimeout(again); again = setTimeout(() => { if (closing || peer.destroyed || !peer.disconnected) return; try { peer.reconnect(); } catch { /* retry on next event */ } }, pause); pause = 2500; };
    peer.on('error', (e) => { if (!ready) { clearTimeout(timer); peer.destroy(); no(e); } else if (e.type === 'unavailable-id') onStatus('taken'); });
    // Losing the matchmaking server doesn't drop friends who are already connected; keep trying so new ones can still join.
    peer.on('disconnected', () => { if (!ready || closing || peer.destroyed) return; onStatus('offline'); back(); }); answer(peer, onLink);
  });
}

// For a phone that takes over a room: answers to its code as soon as the last host's phone has let go of it, and to a second name until then.
const SIDE = '-b';
export function holdDoor(code, onLink, onStatus = () => {}) {
  const got = []; let over = false; const each = (f) => got.forEach((d) => d[f]?.());
  for (const name of [code, code + SIDE]) (async () => { while (!over) { try { const d = await door(name, onLink, name === code ? onStatus : undefined); if (over) d.release(); got.push(d); return; } catch { await wait(3000); } } })();
  return { code, close: () => { over = true; each('close'); }, release: () => { over = true; each('release'); }, refresh: () => each('refresh') };
}

// This phone's own name on the network. Other phones in the room can call it, and it can call them, so nothing depends on the host's phone.
// onId tells the name, and again if the network ever gives it a new one.
export async function station(onLink, onId) {
  if (LOCAL) { const id = 'p' + Math.random().toString(36).slice(2), d = localDoor(PREFIX + id, onLink); onId(id); return { call: (to) => localCall(PREFIX + to), refresh() {}, close: d.close }; }
  await loadPeer(); let peer = null, over = false, n = 0; const old = [];
  const make = async () => {
    const options = await peerOptions(); if (over) return; const p = peer = new window.Peer(options); let ready = false, bad = 0; old.push(p); answer(p, onLink); p.on('open', (id) => { ready = true; bad = 0; if (p === peer) onId(id); });
    p.on('error', (e) => { if (over || p !== peer) return; if (!ready || e.type === 'unavailable-id') { peer = null; if (ready) p.disconnect(); else p.destroy(); setTimeout(make, 3000); } });
    p.on('disconnected', () => { if (over || p !== peer || p.destroyed) return; setTimeout(() => { if (over || p !== peer || p.destroyed || !p.disconnected) return; try { p.reconnect(); } catch { /* the next event tries again */ } }, bad++ ? 3000 : 50); });
  };
  await make();
  return {
    call: (id) => new Promise((ok, no) => {
      if (!peer?.open) { no(new Error('offline')); return; } const l = new Link(id), o = { serialization: 'json', metadata: { n: 'c' + ++n } }, r = peer.connect(id, { ...o, label: 'r', reliable: true }), u = peer.connect(id, { ...o, label: 'u', reliable: false }); if (!r || !u) { no(new Error('offline')); return; }
      const t = setTimeout(() => { l.end(); no(new Error('no answer')); }, 9000); l.attach(r, 'r'); l.attach(u, 'u'); r.on('open', () => { clearTimeout(t); l.open = true; ok(l); }); l.onclose = () => { clearTimeout(t); no(new Error('closed')); };
    }),
    refresh: () => { if (peer && !peer.destroyed && !peer.disconnected) peer.disconnect(); }, close: () => { over = true; for (const p of old) p.destroy(); },
  };
}

// Keeps trying until it works, `stop()` is called, or two minutes pass: the host has often just switched apps to send the code.
// onStatus: 'looking' | 'missing' (nobody answers to that code yet) | 'found' (talking, now connecting) | 'blocked' (found, but the networks won't connect) | 'offline'
// keep: this phone was in that room a moment ago, so it's worth waiting even if nobody answers
export function joinRoom(code, onStatus = () => {}, keep = false) {
  if (LOCAL) { let off = false; const go = (n) => localJoin(code).catch((e) => { if (off || !n) throw e; return go(n - 1); }); return { done: go(keep ? 15 : 0), stop() { off = true; } }; }
  let quit = () => {}, stopped = false;
  const done = (async () => {
    await loadPeer(); const options = await peerOptions();
    return new Promise((ok, no) => {
      let peer = null, cur = null, alt = null, n = 0, over = false, blocked = 0, tick = 0, seen = 'timeout'; const start = Date.now();
      const say = (t) => { seen = t; onStatus(t); };
      const finish = (e, link) => { if (over) return; over = true; clearInterval(tick); for (const c of [cur, alt]) if (c && c.link !== link) c.link.end(); if (link) { ok(link); return; } if (peer) peer.destroy(); no(Object.assign(new Error(e), { type: e })); };
      quit = () => finish('stopped'); if (stopped) { quit(); return; }
      const attempt = () => {
        if (over || !peer.open) return; if (cur) cur.link.end(); cur = dial(PREFIX + code, () => cur);
      };
      // A phone that has just taken the room over answers to a second name until the first one is free
      const dial = (to, mine) => {
        const link = new Link(to), c = { link, at: Date.now(), found: false }, opts = { serialization: 'json', metadata: { n: ++n } };
        const r = peer.connect(to, { ...opts, label: 'r', reliable: true }), u = peer.connect(to, { ...opts, label: 'u', reliable: false }); if (!r || !u) return null;
        c.r = r; link.attach(r, 'r'); link.attach(u, 'u');
        r.on('open', () => { if (over || mine() !== c) return; const end = link.end.bind(link), p = peer; link.end = () => { end(); setTimeout(() => p.destroy(), 200); }; link.open = true; setTimeout(() => { if (!p.destroyed) p.disconnect(); }, 6000); finish(null, link); }); return c;
      };
      const connect = () => {
        if (peer) peer.destroy(); cur = alt = null; const p = peer = new window.Peer(options); p.madeAt = Date.now();
        p.on('open', () => { if (p === peer) attempt(); });
        p.on('error', (e) => {
          if (over || p !== peer) return;
          if (e.type === 'browser-incompatible') finish(e.type);
          else if (e.type === 'peer-unavailable') { if (String(e.message).includes(SIDE)) { alt?.link.end(); alt = null; } else if (cur && !cur.found && Date.now() - cur.at > 2500) { say('missing'); cur.link.end(); cur = null; } }
          else if (!cur?.found) say('offline');
        });
      };
      onStatus('looking'); connect();
      tick = setInterval(() => {
        if (over) return; const now = Date.now(); if (now - start > 120000) { finish(seen); return; }
        if (!peer.open) { if (now - peer.madeAt > 8000 || (peer.disconnected && now - peer.madeAt > 2500)) { say('offline'); connect(); } return; }
        if (!cur) { attempt(); return; }
        const age = now - cur.at; if (!alt && !cur.found && age > 2500) alt = dial(PREFIX + code + SIDE, () => alt); else if (alt && (alt.link.closed || now - alt.at > 14000)) { alt.link.end(); alt = null; } if (!cur.found && cur.r.peerConnection?.remoteDescription) { cur.found = true; cur.at = now; if (!blocked) say('found'); return; }
        if (cur.found ? age > 20000 || cur.link.closed : age > 9000 || cur.link.closed) { if (cur.found) { blocked++; say('blocked'); } else say('missing'); attempt(); }
      }, 500);
    });
  })();
  return { done, stop: () => { stopped = true; quit(); } };
}

// One name at the matchmaker, for short notes between phones that aren't connected: that's how the list of open games works (see board.js).
// on(from, note) gets what arrives. state: 'up', 'down' (it keeps trying) or 'taken' (somebody else has that name)
export class Post {
  static full(name) { return PREFIX + name; }
  constructor(name, on, state) { this.name = PREFIX + name; this.on = on; this.state = state; this.token = Math.random().toString(36).slice(2); this.up = this.over = false; this.pause = 1000; this.beat = setInterval(() => this.raw({ type: 'HEARTBEAT' }), 5000); this.open(); }
  open() {
    clearTimeout(this.again); if (this.over) return; if (LOCAL) { this.local(); return; } const at = q.get('ph'), base = at ? `ws://${at}:${+(q.get('pp') || 9000)}/` : 'wss://0.peerjs.com/'; let s; try { s = this.ws = new WebSocket(`${base}peerjs?key=peerjs&id=${this.name}&token=${this.token}&version=1.5.5`); } catch { this.again = setTimeout(() => this.open(), 5000); return; }
    s.onmessage = (e) => { if (s !== this.ws || this.over) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { this.up = true; this.pause = 1000; this.state('up'); } else if (m.type === 'ID-TAKEN') this.state('taken'); else if (m.type === 'OFFER' && m.payload && typeof m.src === 'string') this.on(m.src, m.payload); };
    s.onclose = () => { if (s !== this.ws || this.over) return; this.up = false; this.again = setTimeout(() => this.open(), this.pause); this.pause = Math.min(this.pause * 2, 15000); this.state('down'); };
  }
  raw(m) { if (this.ws?.readyState === 1) try { this.ws.send(JSON.stringify(m)); } catch { /* closing */ } }
  send(to, m) { if (LOCAL) this.ch?.postMessage({ to, from: this.name, m }); else if (this.up) this.raw({ type: 'OFFER', dst: to, payload: m }); }
  // The phone was asleep: the line may be dead without looking it
  refresh() { if (this.over || LOCAL) return; const s = this.ws; this.ws = null; this.up = false; try { s?.close(); } catch { /* already gone */ } this.open(); }
  close() { if (this.over) return; this.over = true; this.up = false; clearInterval(this.beat); clearTimeout(this.again); try { this.ws?.close(); } catch { /* already gone */ } this.ch?.close(); this.ch = null; }
  local() { const ch = this.ch = new BroadcastChannel(PREFIX + 'post'); let free = true; ch.onmessage = ({ data: d }) => { if (this.over) return; if (d.claim === this.name && d.by !== this.token) ch.postMessage({ held: this.name, by: d.by }); else if (d.held === this.name && d.by === this.token && !this.up) free = false; else if (d.to === this.name && this.up) this.on(d.from, d.m); }; ch.postMessage({ claim: this.name, by: this.token }); setTimeout(() => { if (this.over) return; if (free) { this.up = true; this.state('up'); } else this.state('taken'); }, 60); }
}

// ---------------------------------------------------------------- same-browser channel
function localDoor(name, onLink) {
  const ch = new BroadcastChannel(name), links = new Map();
  ch.onmessage = ({ data }) => {
    if (data.to !== 'host') return; let l = links.get(data.from);
    if (data.k === 'hi') {
      if (shut) return; l = new Link(data.from); l.open = true; l.send = l.sendFast = (m) => { if (!l.closed) ch.postMessage({ to: data.from, m }); };
      l.end = () => { if (l.closed) return; l.closed = true; ch.postMessage({ to: data.from, k: 'bye' }); l.onclose(); };
      links.set(data.from, l); ch.postMessage({ to: data.from, k: 'ok' }); onLink(l);
    } else if (l && data.k === 'bye') l.end(); else if (l && !l.closed) l.onmsg(data.m);
  }; let shut = false;
  return { close: () => { for (const l of links.values()) l.end(); ch.close(); }, release: () => { shut = true; } };
}
const localJoin = (code) => localCall(PREFIX + code).catch(() => localCall(PREFIX + code + SIDE));
function localCall(name) {
  return new Promise((ok, no) => {
    const me = Math.random().toString(36).slice(2), ch = new BroadcastChannel(name), l = new Link('host');
    const timer = setTimeout(() => { ch.close(); no(Object.assign(new Error('none'), { type: 'peer-unavailable' })); }, 1500);
    l.send = l.sendFast = (m) => { if (!l.closed) ch.postMessage({ to: 'host', from: me, m }); };
    l.end = () => { if (l.closed) return; l.closed = true; ch.postMessage({ to: 'host', from: me, k: 'bye' }); l.onclose(); };
    ch.onmessage = ({ data }) => { if (data.to !== me) return; if (data.k === 'ok') { clearTimeout(timer); l.open = true; ok(l); } else if (data.k === 'bye') { if (l.closed) return; l.closed = true; l.onclose(); } else if (!l.closed) l.onmsg(data.m); };
    ch.postMessage({ to: 'host', from: me, k: 'hi' });
  });
}
