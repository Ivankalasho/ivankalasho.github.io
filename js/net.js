// Phone-to-phone networking. One phone hosts; the others connect straight to it over WebRTC (PeerJS finds the phones for each other).
// `?net=local` swaps in a same-browser channel, used for testing with several tabs.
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

function peerOptions() {
  if (q.get('ph')) return { host: q.get('ph'), port: +(q.get('pp') || 9000), path: '/', secure: false, debug: 1, config: { iceServers: [] } };
  return { debug: 1 };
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
    try { return await hostOnce(code, onLink, onStatus); } catch (e) { if (e.type !== 'unavailable-id') throw e; }
  }
  throw new Error('busy');
}

function hostOnce(code, onLink, onStatus) {
  return new Promise((ok, no) => {
    const peer = new window.Peer(PREFIX + code, peerOptions());
    const links = new Map();
    let ready = false, closing = false;
    const timer = setTimeout(() => { if (!ready) { peer.destroy(); no(new Error('timeout')); } }, 15000);
    peer.on('open', () => { if (ready) { onStatus('online'); return; } ready = true; clearTimeout(timer); ok({ code, close: () => { closing = true; peer.destroy(); } }); });
    peer.on('error', (e) => { if (!ready) { clearTimeout(timer); peer.destroy(); no(e); } });
    // Losing the matchmaking server doesn't drop friends who are already connected; keep trying so new ones can still join.
    peer.on('disconnected', () => { if (!ready || closing || peer.destroyed) return; onStatus('offline'); setTimeout(() => { if (!peer.destroyed) try { peer.reconnect(); } catch { /* retry on next event */ } }, 2500); });
    peer.on('connection', (c) => {
      const key = c.peer;
      let l = links.get(key);
      if (!l || l.closed) { l = new Link(key); links.set(key, l); }
      const kind = c.label === 'u' ? 'u' : 'r';
      l.attach(c, kind);
      if (kind === 'r') c.on('open', () => { l.open = true; onLink(l); });
    });
  });
}

export async function joinRoom(code) {
  if (LOCAL) return localJoin(code);
  await loadPeer();
  return new Promise((ok, no) => {
    const peer = new window.Peer(peerOptions());
    let done = false;
    const fail = (e) => { if (done) return; done = true; clearTimeout(timer); peer.destroy(); no(e); };
    const timer = setTimeout(() => fail(Object.assign(new Error('timeout'), { type: 'timeout' })), 18000);
    peer.on('error', fail);
    peer.on('open', () => {
      const link = new Link(PREFIX + code);
      const r = peer.connect(PREFIX + code, { label: 'r', reliable: true, serialization: 'json' });
      const u = peer.connect(PREFIX + code, { label: 'u', reliable: false, serialization: 'json' });
      link.attach(r, 'r'); link.attach(u, 'u');
      const end = link.end.bind(link);
      link.end = () => { end(); setTimeout(() => peer.destroy(), 200); };
      r.on('open', () => { if (done) return; done = true; clearTimeout(timer); link.open = true; ok(link); });
    });
  });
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
