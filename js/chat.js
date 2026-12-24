// Chat you type yourself. The box sits at the top of the screen so the phone's keyboard can never cover it.
import { CHARS } from './const.js';

const $ = (id) => document.getElementById(id), mk = (tag, cls = '', txt = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== '') e.textContent = txt; return e; };
export class Chat {
  // io: { send(m) -> false when there is no connection, sfx, note(text), me() -> my number, seat(pid) -> where to put a bubble, or null }
  constructor(io) {
    this.io = io; this.root = $('chat'); this.list = $('ch-list'); this.inp = $('ch-in'); this.air = $('talk'); this.unread = 0; this.last = 0; this.wait = []; const vv = window.visualViewport, touch = matchMedia('(pointer: coarse)').matches; this.touch = touch;
    for (const b of document.querySelectorAll('.chatb')) b.onclick = () => { io.sfx('tap'); this.open(); };
    $('ch-form').onsubmit = (e) => { e.preventDefault(); this.send(); }; $('ch-x').onclick = () => { io.sfx('tap'); this.close(); }; this.root.addEventListener('click', (e) => { if (e.target === this.root) this.close(); });
    // Tapping Send must not put the keyboard away
    $('ch-send').addEventListener('pointerdown', (e) => e.preventDefault()); $('ch-send').addEventListener('mousedown', (e) => e.preventDefault());
    for (const n of ['keydown', 'keyup']) this.inp.addEventListener(n, (e) => { e.stopPropagation(); if (n === 'keydown' && e.key === 'Escape') this.close(); });
    this.inp.addEventListener('focus', () => this.fit()); this.inp.addEventListener('blur', () => { scrollTo(0, 0); setTimeout(() => this.fit(), 60); }); if (vv) for (const n of ['resize', 'scroll']) vv.addEventListener(n, () => this.fit()); addEventListener('resize', () => this.fit());
  }
  get on() { return !this.root.hidden; }
  // Fit into whatever the keyboard leaves
  fit() { if (!this.on) return; const vv = window.visualViewport, typing = document.activeElement === this.inp, H = innerHeight, kb = vv && H - vv.height > 80; let top = 0, h = H; if (typing && kb) { top = vv.offsetTop; h = vv.height; } else if (typing && this.touch) h = H * (H > innerWidth ? 0.5 : 0.42); this.root.style.setProperty('--ct', top + 'px'); this.root.style.setProperty('--chh', Math.round(h) + 'px'); this.root.classList.toggle('typing', typing && this.touch); this.end(); }
  end() { this.list.scrollTop = this.list.scrollHeight; }
  open() { this.root.hidden = false; this.unread = 0; this.badge(); this.air.textContent = ''; this.inp.focus({ preventScroll: true }); this.fit(); }
  close() { this.inp.blur(); this.root.hidden = true; }
  clear() { this.close(); this.list.textContent = ''; this.air.textContent = ''; this.unread = 0; this.last = 0; this.wait.forEach(clearTimeout); this.wait = []; this.inp.value = ''; this.badge(); }
  badge() { for (const b of document.querySelectorAll('.chatb')) { b.dataset.n = this.unread > 9 ? '9+' : this.unread; b.classList.toggle('new', this.unread > 0); } }
  send() {
    const t = this.inp.value.replace(/\s+/g, ' ').trim(); this.inp.focus({ preventScroll: true }); if (!t) return; let w; const back = () => { clearTimeout(w); this.wait = this.wait.filter((q) => q !== w); if (!this.inp.value) this.inp.value = t; this.io.sfx('bump'); this.io.note('That didn\'t send. Tap Send to try again.'); };
    w = setTimeout(back, 4000); this.wait.push(w); this.inp.value = ''; if (this.io.send({ k: 'say', t }) === false) back(); // cleared when the host sends it round
  }
  msg(m) { if (m.k === 'chats') { for (const q of m.l) this.add(q, true); this.end(); return; } this.add(m); }
  add(m, old) {
    if (!(m.id > this.last)) return; this.last = m.id; const mine = m.p === this.io.me() && !old, C = CHARS[m.c] || CHARS[0]; if (mine && this.wait.length) clearTimeout(this.wait.shift());
    const d = mk('p', 'cm' + (mine ? ' mine' : '')), b = mk('b', '', m.n); b.style.setProperty('--c', C.color); d.append(b, mk('span', '', m.t)); this.list.append(d); while (this.list.children.length > 80) this.list.firstChild.remove(); if (this.on) this.end(); if (old) return; if (!mine) this.io.sfx('chat'); if (this.on) return; if (!mine) { this.unread++; this.badge(); } this.bubble(m, C);
  }
  // Said while the box is closed: next to whoever said it, or in a corner if they aren't on screen
  bubble(m, C) {
    const at = this.io.seat(m.p), ms = Math.min(9000, 3200 + m.t.length * 55); for (const o of [...this.air.children]) if (o.dataset.p === String(m.p)) o.remove(); const d = mk('div', at ? 'tb' : 'tb free'), b = mk('b', '', m.n); b.style.setProperty('--c', C.dark || C.color); d.dataset.p = m.p; d.append(b, mk('span', '', m.t)); this.air.append(d);
    if (at) { const w = d.offsetWidth, h = d.offsetHeight, x = Math.max(8, Math.min(innerWidth - w - 8, at.x - 34)), low = at.y > innerHeight * 0.6; d.style.left = x + 'px'; d.style.top = (low ? at.y - h - 26 : Math.min(innerHeight - h - 8, (at.b ?? at.y + 18) + 9)) + 'px'; d.style.setProperty('--tx', Math.max(12, Math.min(w - 26, at.x - x - 7)) + 'px'); d.classList.toggle('low', low); } else { const free = [...this.air.querySelectorAll('.free')]; while (free.length > 3) free.shift().remove(); let y = 0; for (const f of free) { f.style.top = `calc(8px + var(--sat) + ${y}px)`; y += f.offsetHeight + 5; } } setTimeout(() => d.remove(), ms);
  }
}
