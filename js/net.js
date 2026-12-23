// Phone-to-phone networking. One phone hosts; the others connect straight to it over WebRTC (PeerJS finds the phones for each other).
// `?net=local` swaps in a same-browser channel, used for testing with several tabs.
import { OWN } from './relay.js';

const PREFIX = 'stogiesquad-v1-';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE_LETTERS = LETTERS;
export const CODE_LEN = 4;

const q = new URLSearchParams(location.search);
const LOCAL = q.get('net') === 'local';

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

export async function openRoom(onLink, onStatus = () => {}) {
  if (LOCAL) return localHost(onLink);
  await loadPeer();
  for (let tries = 0; tries < 5; tries++) {
    const code = makeCode();
    try { return await hostOnce(code, onLink, onStatus, await peerOptions()); } catch (e) { if (e.type !== 'unavailable-id') throw e; }
  }
  throw new Error('busy');
}

function hostOnce(code, onLink, onStatus, options) {
  return new Promise((ok, no) => {
    const peer = new window.Peer(PREFIX + code, options);
    const links = new Map();
    let ready = false, closing = false, wait = 2500, again = 0;
    const timer = setTimeout(() => { if (!ready) { peer.destroy(); no(new Error('timeout')); } }, 15000);
    peer.on('open', () => { if (ready) { onStatus('online'); return; } ready = true; clearTimeout(timer); ok({ code, close: () => { closing = true; peer.destroy(); },
      // After the phone was asleep the line to the matchmaker is dead even if it doesn't look it. Open a new one under the same code; friends already in stay connected.
      refresh: () => { if (closing || peer.destroyed) return; wait = 50; if (peer.disconnected) back(); else peer.disconnect(); } }); });
    const back = () => { clearTimeout(again); again = setTimeout(() => { if (closing || peer.destroyed || !peer.disconnected) return; try { peer.reconnect(); } catch { /* retry on next event */ } }, wait); wait = 2500; };
    peer.on('error', (e) => { if (!ready) { clearTimeout(timer); peer.destroy(); no(e); } });
    // Losing the matchmaking server doesn't drop friends who are already connected; keep trying so new ones can still join.
    peer.on('disconnected', () => { if (!ready || closing || peer.destroyed) return; onStatus('offline'); back(); });
    peer.on('connection', (c) => {
      const key = c.peer + ':' + (c.metadata?.n || 0); // one entry per try, so a failed try can't close a later one
      let l = links.get(key);
      if (!l || l.closed) { l = new Link(key); links.set(key, l); }
      const kind = c.label === 'u' ? 'u' : 'r';
      l.attach(c, kind);
      if (kind === 'r') c.on('open', () => { l.open = true; onLink(l); });
    });
  });
}

// Keeps trying until it works, `stop()` is called, or two minutes pass: the host has often just switched apps to send the code.
// onStatus: 'looking' | 'missing' (nobody answers to that code yet) | 'found' (talking, now connecting) | 'blocked' (found, but the networks won't connect) | 'offline'
export function joinRoom(code, onStatus = () => {}) {
  if (LOCAL) return { done: localJoin(code), stop() {} };
  let quit = () => {}, stopped = false;
  const done = (async () => {
    await loadPeer(); const options = await peerOptions();
    return new Promise((ok, no) => {
      let peer = null, cur = null, n = 0, over = false, blocked = 0, tick = 0, seen = 'timeout'; const start = Date.now();
      const say = (t) => { seen = t; onStatus(t); };
      const finish = (e, link) => { if (over) return; over = true; clearInterval(tick); if (link) { ok(link); return; } if (cur) cur.link.end(); if (peer) peer.destroy(); no(Object.assign(new Error(e), { type: e })); };
      quit = () => finish('stopped'); if (stopped) { quit(); return; }
      const attempt = () => {
        if (over || !peer.open) return; if (cur) cur.link.end();
        const link = new Link(PREFIX + code), c = cur = { link, at: Date.now(), found: false }, opts = { serialization: 'json', metadata: { n: ++n } };
        const r = peer.connect(PREFIX + code, { ...opts, label: 'r', reliable: true }), u = peer.connect(PREFIX + code, { ...opts, label: 'u', reliable: false }); if (!r || !u) { cur = null; return; }
        c.r = r; link.attach(r, 'r'); link.attach(u, 'u');
        r.on('open', () => { if (over || cur !== c) return; const end = link.end.bind(link), p = peer; link.end = () => { end(); setTimeout(() => p.destroy(), 200); }; link.open = true; finish(null, link); });
      };
      const connect = () => {
        if (peer) peer.destroy(); cur = null; const p = peer = new window.Peer(options); p.madeAt = Date.now();
        p.on('open', () => { if (p === peer) attempt(); });
        p.on('error', (e) => {
          if (over || p !== peer) return;
          if (e.type === 'browser-incompatible') finish(e.type);
          else if (e.type === 'peer-unavailable') { if (cur && !cur.found && Date.now() - cur.at > 2500) { say('missing'); cur.link.end(); cur = null; } }
          else if (!cur?.found) say('offline');
        });
      };
      onStatus('looking'); connect();
      tick = setInterval(() => {
        if (over) return; const now = Date.now(); if (now - start > 120000) { finish(seen); return; }
        if (!peer.open) { if (now - peer.madeAt > 8000 || (peer.disconnected && now - peer.madeAt > 2500)) { say('offline'); connect(); } return; }
        if (!cur) { attempt(); return; }
        const age = now - cur.at; if (!cur.found && cur.r.peerConnection?.remoteDescription) { cur.found = true; cur.at = now; if (!blocked) say('found'); return; }
        if (cur.found ? age > 20000 || cur.link.closed : age > 9000 || cur.link.closed) { if (cur.found) { blocked++; say('blocked'); } else say('missing'); attempt(); }
      }, 500);
    });
  })();
  return { done, stop: () => { stopped = true; quit(); } };
}

// ---------------------------------------------------------------- same-browser channel
function localHost(onLink) {
  const code = makeCode();
  const ch = new BroadcastChannel(PREFIX + code), links = new Map();
  ch.onmessage = ({ data }) => {
    if (data.to !== 'host') return;
    let l = links.get(data.from);
    if (data.k === 'hi') {
      l = new Link(data.from); l.open = true;
      l.send = l.sendFast = (m) => ch.postMessage({ to: data.from, m });
      l.end = () => { if (l.closed) return; l.closed = true; ch.postMessage({ to: data.from, k: 'bye' }); l.onclose(); };
      links.set(data.from, l); ch.postMessage({ to: data.from, k: 'ok' }); onLink(l);
    } else if (l && data.k === 'bye') l.end(); else if (l && !l.closed) l.onmsg(data.m);
  };
  return { code, close: () => { for (const l of links.values()) l.end(); ch.close(); } };
}
function localJoin(code) {
  return new Promise((ok, no) => {
    const me = Math.random().toString(36).slice(2), ch = new BroadcastChannel(PREFIX + code), l = new Link('host');
    const timer = setTimeout(() => no(Object.assign(new Error('none'), { type: 'peer-unavailable' })), 1500);
    l.send = l.sendFast = (m) => ch.postMessage({ to: 'host', from: me, m });
    l.end = () => { if (l.closed) return; l.closed = true; ch.postMessage({ to: 'host', from: me, k: 'bye' }); l.onclose(); };
    ch.onmessage = ({ data }) => { if (data.to !== me) return; if (data.k === 'ok') { clearTimeout(timer); l.open = true; ok(l); } else if (data.k === 'bye') { l.closed = true; l.onclose(); } else l.onmsg(data.m); };
    ch.postMessage({ to: 'host', from: me, k: 'hi' });
    addEventListener('pagehide', () => l.end());
  });
}
