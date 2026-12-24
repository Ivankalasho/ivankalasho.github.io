// Small pieces every card table on the phone shares
import { place } from './cart.js';
export const mk = (tag, cls = '', txt = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== '') e.textContent = txt; return e; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), AR = 344 / 240;
export const and = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);

// One card on table T: key says which picture it is on screen, c which card it shows (null is the back). T has els (key -> element), box, drag and kept.
export function putCard(T, key, c, x, y, w, z, { cls = '', src = null, delay = 0, rot = 0 } = {}) {
  let e = T.els.get(key); const mini = w < 58, born = !e; if (!e) { e = mk('div'); T.els.set(key, e); T.box.append(e); if (src) { e.style.transition = 'none'; e.style.width = w + 'px'; e.style.height = w * AR + 'px'; e.style.transform = `translate3d(${src.x - w / 2}px,${src.y - (w * AR) / 2}px,0) rotate(-20deg) scale(.6)`; e.style.opacity = 0; void e.offsetWidth; e.style.transition = ''; } }
  if (typeof key === 'number') e.dataset.c = key; const flip = !born && e.dataset.f !== undefined && e.dataset.f !== String(c); e.dataset.f = String(c); const paint = () => { e.className = `cd ${mini ? 'sm' : ''} ${cls}`; e.style.backgroundPosition = place(c); }; const from = flip ? getComputedStyle(e).transform : ''; if (flip) setTimeout(paint, 170); else paint();
  e.style.width = w + 'px'; e.style.height = w * AR + 'px'; e.style.zIndex = z; e.style.opacity = 1; e.style.transitionDelay = delay + 'ms'; if (delay) setTimeout(() => { e.style.transitionDelay = ''; }, delay + 40); if (!(T.drag?.on && T.drag.c === key)) e.style.transform = `translate3d(${x}px,${y}px,0)${rot ? ` rotate(${rot}deg)` : ''}`; if (flip) { const to = e.style.transform; try { e.animate([{ transform: from }, { transform: `${to} scale(.02, 1.04)` }, { transform: to }], { duration: 340, easing: 'ease-in-out' }); } catch { /* older phones just swap the picture */ } } T.kept.add(key); return e;
}
// A chat button for a sheet that covers the one on the table. It's a copy, so it also shows how many messages are new.
export function talk() { const o = document.querySelector('.ico.chatb'), b = o.cloneNode(true); b.removeAttribute('id'); b.hidden = false; b.classList.add('sc-talk'); b.onclick = () => o.onclick(); return b; }
