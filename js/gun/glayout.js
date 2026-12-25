// Move the buttons: drag any of them to where your thumbs want it and make it bigger or smaller. Every phone keeps its own.
const PARTS = { stick: '.g-stick', left: '.g-fire.two', fire: '.g-fire.main', aim: '.g-aim', hip: '.g-hip', knife: '.g-stab', jump: '.g-jump', crouch: '.g-crouch', reload: '.g-reload' }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ok = (q) => Array.isArray(q) && (q[0] === 'l' || q[0] === 'r') && q.length === 4 && q.slice(1).every((v) => Number.isFinite(v));
export class GunLayout {
  constructor(root, io) {
    this.root = root; this.io = io; this.at = {}; try { const o = JSON.parse(io.get('gun-spots', '{}')); for (const k in PARTS) if (ok(o?.[k])) this.at[k] = o[k]; } catch { /* nothing saved */ }
    const b = (this.box = document.createElement('div')); b.className = 'g-edit'; b.hidden = true; b.innerHTML = '<div class="g-ebar"><p>Drag any button</p><button class="btn small ghost" data-k="less" aria-label="Smaller">−</button><button class="btn small ghost" data-k="more" aria-label="Bigger">+</button><button class="btn small ghost" data-k="reset">Reset</button><button class="btn small gold" data-k="done">Done</button></div>'; root.append(b);
    let id = null, ox = 0, oy = 0; b.addEventListener('pointerdown', (e) => { if (e.target.closest('.g-ebar') || id !== null) return; e.preventDefault(); let best = null, bd = 1e9; for (const k in PARTS) { const r = this.el(k).getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; if (r.width && d < bd) { bd = d; best = k; } } if (bd > 26) return; const r = this.el(best).getBoundingClientRect(); id = e.pointerId; ox = r.left + r.width / 2 - e.clientX; oy = r.top + r.height / 2 - e.clientY; this.pick(best); try { b.setPointerCapture(id); } catch { /* finger already lifted */ } });
    b.addEventListener('pointermove', (e) => { if (e.pointerId === id) this.put(this.sel, e.clientX + ox, e.clientY + oy); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, (e) => { if (e.pointerId === id) { id = null; this.save(); } });
    b.querySelector('.g-ebar').addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.k; if (!k) return; io.sfx('tap'); if (k === 'done') this.close(); else if (k === 'reset') { this.at = {}; this.save(); this.apply(); this.pick(null); } else if (this.sel && this.sel !== 'stick') { const r = this.el(this.sel).getBoundingClientRect(); this.put(this.sel, r.left + r.width / 2, r.top + r.height / 2, clamp(Math.round(r.width) + (k === 'more' ? 6 : -6), 40, 130)); this.save(); } }); this.apply();
  }
  get open() { return !this.box.hidden; }
  el(k) { return this.root.querySelector(PARTS[k]); }
  save() { this.io.set('gun-spots', JSON.stringify(this.at)); }
  put(k, cx, cy, w = Math.round(this.el(k).offsetWidth)) { const W = innerWidth, H = innerHeight, side = cx < W / 2 ? 'l' : 'r'; this.at[k] = [side, Math.round(side === 'l' ? cx : W - cx), Math.round(H - cy), w]; this.apply(); }
  apply() {
    const W = innerWidth, H = innerHeight; for (const k in PARTS) { const s = this.el(k).style, q = this.at[k]; if (!q) { for (const n of ['left', 'right', 'top', 'bottom', 'width', 'height']) s[n] = ''; continue; } const w = k === 'stick' ? this.el(k).offsetWidth || 118 : clamp(q[3], 40, 130), x = clamp(q[1], w / 2 + 2, W - w / 2 - 2), y = clamp(q[2], w / 2 + 2, H - w / 2 - 2); s.top = 'auto'; s.bottom = y - w / 2 + 'px'; s.left = q[0] === 'l' ? x - w / 2 + 'px' : 'auto'; s.right = q[0] === 'r' ? x - w / 2 + 'px' : 'auto'; if (k !== 'stick') s.width = s.height = w + 'px'; }
  }
  pick(k) { if (this.sel) this.el(this.sel).classList.remove('sel'); this.sel = k; if (k) this.el(k).classList.add('sel'); for (const n of ['less', 'more']) this.box.querySelector(`[data-k=${n}]`).disabled = !k || k === 'stick'; }
  start() { this.box.hidden = false; this.root.classList.add('edit'); this.pick(null); }
  close() { if (this.box.hidden) return; this.box.hidden = true; this.root.classList.remove('edit'); this.pick(null); }
}
