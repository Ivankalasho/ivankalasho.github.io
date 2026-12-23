// Touch, keyboard, gamepad and motion, boiled down to one simple state object per frame.
export class Input {
  constructor(root) {
    this.keys = new Set(); this.root = root; this.stick = { id: null, x0: 0, y0: 0, dx: 0, dy: 0 }; this.btn = { a: false, b: false }; this.shakeN = 0; this.motionOk = false; this.tilt = 0; this.tiltOn = false; this.bubbleTap = false; this.deadUntil = 0;
    const st = this.st = root.querySelector('#stick'), knob = root.querySelector('#knob'), zone = root.querySelector('#stickzone');
    const rel = () => { this.stick.id = null; this.stick.dx = this.stick.dy = 0; st.classList.remove('on'); st.style.transform = ''; knob.style.transform = ''; };
    zone.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.stick.id !== null) return; try { zone.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ } this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 }; const r = st.getBoundingClientRect(), z = zone.getBoundingClientRect(); st.classList.add('on'); const bx = r.left + r.width / 2, by = r.top + r.height / 2; st.style.transform = `translate(${Math.max(z.left + 60, Math.min(z.right - 40, e.clientX)) - bx}px,${Math.min(z.bottom - 56, Math.max(z.top + 56, e.clientY)) - by}px)`; });
    zone.addEventListener('pointermove', (e) => { const s = this.stick; if (e.pointerId !== s.id) return; let dx = e.clientX - s.x0, dy = e.clientY - s.y0; const R = this.kart ? 66 : 46; if (Math.abs(dx) > R + 8) s.x0 = e.clientX - Math.sign(dx) * (R + 8); dx = e.clientX - s.x0; if (this.free && Math.abs(dy) > R + 8) { s.y0 = e.clientY - Math.sign(dy) * (R + 8); dy = e.clientY - s.y0; } const n = Math.hypot(dx, dy), k = n > 46 ? 46 / n : 1; s.dx = dx / R; s.dy = dy / R; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(ev, (e) => { if (e.pointerId === this.stick.id) rel(); });
    for (const k of ['a', 'b']) { const el = root.querySelector('#btn-' + k), ids = new Set(); const set = () => { this.btn[k] = ids.size > 0; el.classList.toggle('down', ids.size > 0); }; el.addEventListener('pointerdown', (e) => { e.preventDefault(); ids.add(e.pointerId); try { el.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ } set(); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, (e) => { ids.delete(e.pointerId); set(); }); }
    addEventListener('keydown', (e) => { if (e.repeat) return; this.keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && !root.hidden) e.preventDefault(); if (e.code === 'KeyQ') this.shakeN++; }); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); rel(); });
  }
  // Ask for motion access from a tap (iPhones insist on that).
  async askMotion() {
    if (this.motionOk || this.asked) return this.motionOk; const D = window.DeviceMotionEvent; if (!D) return false;
    try { if (D.requestPermission && (await D.requestPermission()) !== 'granted') return false; if (window.DeviceOrientationEvent?.requestPermission) DeviceOrientationEvent.requestPermission().catch(() => {}); } catch { return false; }
    this.asked = true; let px = null, hot = 0;
    addEventListener('devicemotion', (e) => {
      const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; this.motionOk = true;
      // Tilt: which way the phone leans, whichever side it is held on
      const ang = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 90, ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? -1 : 1; const lean = (ang === 90 ? a.y : ang === 270 || ang === -90 ? -a.y : -a.x) * ios; this.tilt = this.tilt * 0.75 + Math.max(-1, Math.min(1, lean / 4.2)) * 0.25;
      const now = performance.now(); if (px) { const j = Math.abs(a.x - px.x) + Math.abs(a.y - px.y) + Math.abs(a.z - px.z), dt = Math.max(8, now - px.t); hot = hot * 0.6 + (j / dt) * 16; if (hot > 15 && now > this.deadUntil) { this.deadUntil = now + 130; this.shakeN = Math.min(3, this.shakeN + 1); this.shakePow = Math.min(2, hot / 26); hot = 0; } } px = { x: a.x, y: a.y, z: a.z, t: now };
    }); return true;
  }
  read() {
    const k = this.keys, s = this.stick, has = (...c) => c.some((x) => k.has(x)); const dead = 0.24; let ax = s.id !== null ? s.dx : 0, ay = s.id !== null ? s.dy : 0, a = this.btn.a, b = this.btn.b;
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (gp) { if (Math.abs(gp.axes[0]) > 0.3) ax = gp.axes[0] * 1.1; if (Math.abs(gp.axes[1]) > 0.5) ay = gp.axes[1]; if (gp.buttons[14]?.pressed) ax = -1; if (gp.buttons[15]?.pressed) ax = 1; if (gp.buttons[13]?.pressed) ay = 1; a ||= gp.buttons[0]?.pressed; b ||= gp.buttons[2]?.pressed || gp.buttons[1]?.pressed; }
    const left = ax < -dead || has('ArrowLeft', 'KeyA'), right = ax > dead || has('ArrowRight', 'KeyD'); const r = { left: left && !right, right: right && !left, down: (ay > 0.75 && Math.abs(ax) < 0.75) || has('ArrowDown', 'KeyS'), a: a || has('Space', 'KeyZ', 'ArrowUp', 'KeyW'), b: b || has('KeyX', 'ShiftLeft', 'ShiftRight', 'KeyE'), run: Math.abs(ax) > 0.82, shake: 0, bubble: this.bubbleTap, steer: 0, ax: 0, ay: 0 };
    if (this.free) { // the sea: move any way you like, and Up means up instead of jump
      if (gp && !ay && Math.abs(gp.axes[1]) > 0.25) ay = gp.axes[1]; if (gp?.buttons[12]?.pressed) ay = -1; let x = has('ArrowLeft', 'KeyA') ? -1 : has('ArrowRight', 'KeyD') ? 1 : ax, y = has('ArrowUp', 'KeyW') ? -1 : has('ArrowDown', 'KeyS') ? 1 : ay; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } r.ax = x; r.ay = y; r.a = a || has('Space', 'KeyZ'); }
    r.steer = has('ArrowLeft', 'KeyA') ? -1 : has('ArrowRight', 'KeyD') ? 1 : s.id !== null || gp ? Math.max(-1, Math.min(1, Math.abs(ax) < 0.1 ? 0 : ax)) : this.tiltOn && this.motionOk ? (Math.abs(this.tilt) < 0.07 ? 0 : this.tilt) : 0;
    if (this.kart) { const v = Math.abs(r.steer); if (v < 1) r.steer = Math.sign(r.steer) * Math.max(0, (v - 0.07) / 0.93) ** 1.25; r.down = ay > 0.62 || has('ArrowDown', 'KeyS'); } // gentle near the middle, full lock at the edge
    this.bubbleTap = false; if (this.shakeN > 0) { this.shakeN--; r.shake = this.shakePow || 1; } return r;
  }
}
