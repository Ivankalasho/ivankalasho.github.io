// Puts a frame together: backdrop, tiles, creatures, players, sparks and the heads-up display.
import { T, TILE, ROWS, VH, CHARS, ENEMY, isBox, clamp } from './const.js';
import { moverPos, cutterState, spinnerPoints } from './level.js';
import { INK, Cache, ell, rr, line, poly, lg, rg, glow, star, leaf, drawBubble, drawRing, drawEnemy, drawItem, drawCoin, drawGoldCigar } from './art.js';
import { drawHero, drawHead } from './hero.js';
import { drawTile, board, beltArrows, springTile, cutter, checkpoint, goalPole, lounge } from './tiles.js';
import { Backdrop } from './bg.js';

export const F_DISP = '"Shrikhand", "Georgia", serif', F_UI = '"Barlow Condensed", "Arial Narrow", sans-serif';
const CHUNK = 16;

export class Renderer {
  constructor(canvas) { this.cv = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.t = 0; this.safe = { l: 0, r: 0 }; this.resize(); }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), dpr = Math.min(devicePixelRatio || 1, 3);
    const H = Math.min(Math.round(h * dpr), this.cap || 1000), k = H / h; this.cv.width = Math.round(w * k); this.cv.height = H;
    const S = H / VH; if (Math.abs(S - (this.S || 0)) > 0.01) { this.S = S; this.A = new Cache(S); this.chunks = null; this.back = null; }
    this.vw = clamp(this.cv.width / S, 200, 760);
    const probe = getComputedStyle(document.documentElement); const px = (n) => parseFloat(probe.getPropertyValue(n)) || 0; this.safe = { l: (px('--sal') * k) / S, r: (px('--sar') * k) / S };
  }
  base() { const c = this.ctx; c.setTransform(this.S, 0, 0, this.S, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.imageSmoothingEnabled = true; this.A.time = ++this.t; return c; }
  backdrop(theme) { if (!this.back || this.back.theme !== theme) this.back = new Backdrop(theme, this.S); return this.back; }

  txt(s, x, y, size, { font = F_UI, weight = 800, fill = '#fff', stroke = INK, lw = size * 0.22, align = 'center', base = 'middle', max } = {}) {
    const c = this.ctx; c.font = `${font === F_DISP ? 400 : weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = base; c.lineJoin = 'round';
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.strokeText(s, x, y, max); } c.fillStyle = fill; c.fillText(s, x, y, max);
  }

  // ------------------------------------------------------------ static tiles, cached in wide chunks
  chunk(L, i) {
    if (!this.chunks || this.chunks.L !== L) this.chunks = { L, m: new Map() };
    const M = this.chunks.m;
    for (const tx of L.dirty) { for (const k of [Math.floor((tx - 3) / CHUNK), Math.floor(tx / CHUNK), Math.floor((tx + 3) / CHUNK)]) { const e = M.get(k); if (e) e.old = true; } } L.dirty.clear();
    let e = M.get(i);
    if (!e || e.old) {
      if (!e) { let cv; if (M.size >= 6) { const far = [...M.keys()].sort((a, b) => Math.abs(b - i) - Math.abs(a - i))[0]; cv = M.get(far).cv; M.delete(far); } else { cv = document.createElement('canvas'); cv.width = Math.ceil((CHUNK * TILE + 2) * this.S); cv.height = Math.ceil((VH + 2) * this.S); } e = { cv }; M.set(i, e); }
      const c = e.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.cv.width, e.cv.height); c.setTransform(this.S, 0, 0, this.S, (1 - i * CHUNK * TILE) * this.S, this.S); c.beginPath(); c.rect(i * CHUNK * TILE - 1, -1, CHUNK * TILE + 2, VH + 2); c.save(); c.clip();
      for (let y = ROWS - 1; y >= 0; y--) for (let x = i * CHUNK - 12; x < (i + 1) * CHUNK + 1; x++) if (x >= 0 && x < L.w) { const t = L.get(x, y); if (x < i * CHUNK - 1 && t !== T.PLANK) continue; drawTile(c, L, x, y, L.def.theme); }
      c.restore(); e.old = false;
    }
    return e.cv;
  }

  draw(g) {
    const c = this.base(), L = g.L, D = g.def, t = g.t, A = this.A, vw = this.vw; g.vw = vw;
    const cam = g.camX, sx = g.shake > 0.3 ? (Math.random() - 0.5) * g.shake : 0, sy = g.shake > 0.3 ? (Math.random() - 0.5) * g.shake : 0;
    this.backdrop(D.theme).draw(c, cam, vw);
    c.save(); c.translate(-cam + sx, sy);
    const x0 = Math.floor(cam / TILE) - 1, x1 = Math.ceil((cam + vw) / TILE) + 1, vis = (x, m = 60) => x > cam - m && x < cam + vw + m;
    if (vis(D.goal.x + 46, 130)) { lounge(c, D.goal.x + 34, D.goal.y, this.t, F_DISP); const slider = [g.me, ...g.others].filter((p) => p.state === 'goal' && p.y < D.goal.y); goalPole(c, D.goal, this.t, slider.length ? Math.min(D.goal.y - 60, slider[0].y - 18) : undefined); }
    if (D.cp && vis(D.cp.x)) checkpoint(c, D.cp, g.cp, this.t, g.cpT);
    for (const e of g.enemies) if (e.type === ENEMY.WORM && vis(e.x)) { c.save(); c.beginPath(); c.rect(e.x - 30, 0, 60, VH); c.clip(); drawEnemy(c, A, e); c.restore(); }
    // Pits fade into the dark so nobody mistakes them for ground
    for (let x = Math.max(0, x0); x <= Math.min(L.w - 1, x1); x++) if (!L.get(x, ROWS - 1) && !L.get(x, ROWS - 2)) { const g2 = lg(c, 0, VH - 46, 0, VH, 'rgba(22,6,10,0)', 'rgba(22,6,10,.55)', 'rgba(22,6,10,.92)'); c.fillStyle = g2; c.fillRect(x * TILE - 0.2, VH - 46, TILE + 0.4, 46); }
    for (let i = Math.floor(cam / (CHUNK * TILE)); i <= Math.floor((cam + vw) / (CHUNK * TILE)); i++) c.drawImage(this.chunk(L, i), i * CHUNK * TILE - 1, -1, CHUNK * TILE + 2, VH + 2);
    // Living tiles
    for (let x = Math.max(0, x0); x <= Math.min(L.w - 1, x1); x++) for (let y = 0; y < ROWS; y++) {
      const tt = L.get(x, y); if (tt < 4) continue;
      if (tt === T.COIN) drawCoin(c, A, x * TILE + 8, y * TILE + 8, this.t + x * 4);
      else if (tt === T.SPRING) springTile(c, x * TILE, y * TILE, g.springs.get(y * 1000 + x) || 0);
      else if (tt === T.CONV_L || tt === T.CONV_R) beltArrows(c, x * TILE, y * TILE + 0.2, tt === T.CONV_R ? 1 : -1, t);
      else if (tt === T.EMBER) this.ember(c, x, y);
      else if (isBox(tt)) { const p = ((this.t * 0.7 + x * 5) % 90) / 26; if (p < 1) { c.save(); c.beginPath(); c.rect(x * TILE + 1, y * TILE + 1, 14, 14); c.clip(); c.fillStyle = 'rgba(255,255,240,.55)'; const X = x * TILE - 8 + p * 30; c.beginPath(); c.moveTo(X, y * TILE); c.lineTo(X + 4, y * TILE); c.lineTo(X - 4, y * TILE + 16); c.lineTo(X - 8, y * TILE + 16); c.fill(); c.restore(); } }
    }
    for (const [k, v] of g.bumps) { const x = k % 1000, y = Math.floor(k / 1000), h = Math.sin((v / 10) * Math.PI) * 6; c.save(); c.translate(x * TILE + 8, y * TILE + 8 - h); c.scale(1.12, 1.12); c.translate(-x * TILE - 8, -y * TILE - 8); if (![T.GROUND, T.EMPTY, T.COIN].includes(L.get(x, y))) drawTile(c, { get: (a, b) => (a === x && b === y ? L.get(x, y) : 0), w: L.w }, x, y, D.theme); c.restore(); }
    for (const m of D.movers) { const [mx, my] = moverPos(m, t); if (!vis(mx, 90)) continue; line(c, [[m.x + m.w / 2, m.y + 4], [m.x + m.ax + m.w / 2, m.y + m.ay + 4]], 'rgba(255,240,200,.28)', 1.4); c.save(); c.translate(mx, my); board(c, m.w); c.restore(); }
    for (const s of D.spinners) if (vis(s.x, 90)) { const p = spinnerPoints(s, t); line(c, [p[0], p[p.length - 1]], INK, 3.4); line(c, [p[0], p[p.length - 1]], '#d9b06a', 1.8); for (let i = 1; i < p.length; i++) { glow(c, p[i][0], p[i][1], 11, '#ff7a1f', 0.6); ell(c, p[i][0], p[i][1], 4, 4, '#ff5a1f'); ell(c, p[i][0], p[i][1], 2.5, 2.5, '#ffd05a'); ell(c, p[i][0], p[i][1], 1.2, 1.2, '#fff'); } }
    for (const k of D.cutters) if (vis(k.x)) cutter(c, k, cutterState(k, t), this.t);
    D.gold.forEach((q, i) => { if (!g.gold[i] && vis(q.x)) drawGoldCigar(c, A, q.x, q.y, this.t + i * 20); });
    for (const it of g.items) if (vis(it.x)) drawItem(c, A, it.kind, it.x, it.y, this.t);
    for (const e of g.enemies) if (e.type !== ENEMY.WORM && vis(e.x)) drawEnemy(c, A, e);
    // Players
    const all = [...g.others, g.me];
    for (const p of all) if (vis(p.x, 80) && p.state !== 'out') this.player(c, g, p, p === g.me);
    for (const p of all) for (const r of p.rings) if (vis(r.x)) drawRing(c, r.x, r.y, r.r, r.life === undefined ? 1 : Math.min(1, r.life / 14));
    this.particles(c, g);
    c.restore();
    if (D.theme === 'humidor') this.darkness(c, g, cam, all);
    if (D.theme === 'ash') { for (let i = 0; i < 22; i++) { const x = ((i * 97 + this.t * (0.3 + (i % 4) * 0.12) - cam * 0.4) % (vw + 20) + vw + 20) % (vw + 20) - 10, y = VH - ((i * 53 + this.t * (0.4 + (i % 3) * 0.22)) % (VH + 20)); ell(c, x, y, 0.9 + (i % 3) * 0.4, 0.9 + (i % 3) * 0.4, i % 3 ? 'rgba(255,140,50,.85)' : 'rgba(230,220,214,.5)'); } }
    if (D.theme === 'fields') for (let i = 0; i < 7; i++) { const x = ((i * 131 - this.t * 0.5 - cam * 0.8) % (vw + 40) + vw + 40) % (vw + 40) - 20, y = (i * 61 + this.t * 0.24) % 200; leaf(c, x, y, 7, 2.2, this.t * 0.02 + i, i % 2 ? '#8fd44a' : '#d9b04a'); }
    if (g.flash > 0) { c.fillStyle = `rgba(255,240,210,${g.flash / 26})`; c.fillRect(0, 0, vw, VH); }
    c.fillStyle = rg(c, vw / 2, VH / 2, vw * 0.62, [0, 'rgba(0,0,0,0)'], [0.74, 'rgba(0,0,0,0)'], [1, 'rgba(24,6,2,.34)']); c.fillRect(0, 0, vw, VH);
    this.hud(c, g);
  }

  ember(c, x, y) {
    const X = x * TILE, Y = y * TILE + 5; c.beginPath(); c.moveTo(X, Y + 5); for (let i = 0; i <= 4; i++) c.lineTo(X + i * 4.1, Y + Math.sin(this.t * 0.07 + (x * 4 + i) * 0.7) * 1.4 - 1); c.lineTo(X + 16.4, Y + 5); c.closePath(); c.fillStyle = '#ffd34d'; c.fill(); c.beginPath(); c.moveTo(X, Y + 3); for (let i = 0; i <= 4; i++) c.lineTo(X + i * 4.1, Y + 1.6 + Math.sin(this.t * 0.07 + (x * 4 + i) * 0.7) * 1.2); c.lineTo(X + 16.4, Y + 6); c.lineTo(X, Y + 6); c.fillStyle = '#ff7a1a'; c.fill();
    if ((this.t + x * 37) % 120 < 40) { const k = (this.t + x * 37) % 120; ell(c, X + 8, Y - k * 0.7, 1.3, 1.3, `rgba(255,200,90,${1 - k / 40})`); } if (x % 3 === 0) glow(c, X + 8, Y + 2, 34, '#ff5a10', 0.28);
  }

  player(c, g, p, mine) {
    const char = p.char ?? g.info(p.pid).char, C = CHARS[char], h = p.mega ? 50 : p.power === 'small' ? 15 : 26;
    if (p.state === 'bubble') {
      const by = p.y - 8; c.save(); c.translate(p.x, by + 5); c.scale(0.86, 0.86); drawHero(c, this.A, { ...pick(p), x: 0, y: 0, char, anim: 'bubble' }); c.restore(); drawBubble(c, p.x, by, this.t + p.pid * 40, p.wobbleT, C.color);
    } else {
      if (p.star) glow(c, p.x, p.y - h / 2, 34, '#ffb81f', 0.65);
      if (!(p.inv > 0 && (this.t >> 2) % 2)) drawHero(c, this.A, { ...pick(p), char });
      if (p.growT > 0) { p.growT--; c.globalAlpha = p.growT / 24; c.strokeStyle = '#fff1c9'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y - h / 2, 30 - p.growT, 0, 7); c.stroke(); c.globalAlpha = 1; }
    }
    if (g.players.length > 1) { const y = (p.state === 'bubble' ? p.y - 30 : p.y - h - (p.power === 'smoke' || p.power === 'torch' ? 16 : 9) - EXTRA_TAG[char]); this.txt(mine ? 'YOU' : g.info(p.pid).name, p.x, y, 7.4, { fill: mine ? '#fff' : C.color === '#e8392f' ? '#ff8a7a' : C.color, lw: 2.1 }); if (mine) poly(c, [[p.x - 2.6, y + 4.6], [p.x + 2.6, y + 4.6], [p.x, y + 7.4]], C.color, INK, 0.7); }
  }

  particles(c, g) {
    for (const p of g.parts) {
      const k = p.life / p.max;
      if (p.type === 'smoke') { c.globalAlpha = k * 0.75; ell(c, p.x, p.y, p.r * (1.9 - k), p.r * (1.9 - k), '#f4efe6'); }
      else if (p.type === 'star') { c.globalAlpha = Math.min(1, k * 1.6); star(c, p.x, p.y, p.r * 1.7 * (0.4 + k * 0.6), p.r * 0.6, p.c || '#fff', null, 0, p.life * 0.1); }
      else if (p.type === 'flame') { c.globalAlpha = k; ell(c, p.x, p.y, p.r * k, p.r * k * 1.3, p.blue ? '#4fb4ff' : '#ff7a1f'); ell(c, p.x, p.y, p.r * k * 0.5, p.r * k * 0.7, p.blue ? '#e4f7ff' : '#ffe07a'); }
      else if (p.type === 'drop') { c.globalAlpha = k; ell(c, p.x, p.y, 1.6, 1.6, '#d8f4ff', '#fff', 0.5); }
      else if (p.type === 'chip') { c.globalAlpha = Math.min(1, k * 3); c.save(); c.translate(p.x, p.y); c.rotate(p.rot + p.life * 0.2); leaf(c, -4, 0, 9, 3, 0, p.life % 2 ? '#c98d3e' : '#b97a30', '#6a3a0c'); c.restore(); }
      else if (p.type === 'coin') { c.globalAlpha = 1; drawCoin(c, this.A, p.x, p.y, p.life * 5); }
      else if (p.type === 'ringout') { c.globalAlpha = k; c.strokeStyle = p.c || '#fff'; c.lineWidth = 2.4 * k; c.beginPath(); c.arc(p.x, p.y, p.r * (1.7 - k), 0, 7); c.stroke(); }
      else if (p.type === 'score') { c.globalAlpha = Math.min(1, k * 2.4); this.txt(p.txt, p.x, p.y, 8, { fill: '#fff6d0', lw: 2.2 }); }
      c.globalAlpha = 1;
    }
  }

  darkness(c, g, cam, all) {
    const s = 0.5, w = Math.ceil(this.vw * s), h = VH * s; if (!this.dk || this.dk.width !== w) { this.dk = document.createElement('canvas'); this.dk.width = w; this.dk.height = h; }
    const d = this.dk.getContext('2d'); d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, w, h); d.fillStyle = 'rgba(18,4,10,.72)'; d.fillRect(0, 0, w, h); d.globalCompositeOperation = 'destination-out'; d.scale(s, s); d.translate(-cam, 0);
    const hole = (x, y, r) => { d.fillStyle = rg(d, x, y, r, [0, 'rgba(0,0,0,1)'], [0.45, 'rgba(0,0,0,.85)'], [1, 'rgba(0,0,0,0)']); d.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const p of all) hole(p.x, p.y - 14, (p.star ? 170 : p.power === 'small' ? 92 : 132) + Math.sin(this.t * 0.13 + p.pid) * 3);
    for (const it of g.items) hole(it.x, it.y - 8, 46); g.def.gold.forEach((q, i) => { if (!g.gold[i]) hole(q.x, q.y, 44); }); for (const r of g.me.rings) hole(r.x, r.y, 40); if (g.cp && g.def.cp) hole(g.def.cp.x, g.def.cp.y - 36, 90); hole(g.def.goal.x + 40, g.def.goal.y - 60, 190); for (const sp of g.def.spinners) for (const p of spinnerPoints(sp, g.t)) hole(p[0], p[1], 34);
    for (let x = Math.floor(cam / 16); x < (cam + this.vw) / 16; x++) if (g.L.get(x, 13) === T.EMBER) hole(x * 16 + 8, 208, 54);
    c.drawImage(this.dk, 0, 0, this.vw, VH);
  }

  // ------------------------------------------------------------ heads-up display
  hud(c, g) {
    const vw = this.vw, H = g.hud, l = 12 + this.safe.l, r = vw - 12 - this.safe.r;
    drawHead(c, this.A, g.info(g.pid).char, l + 5, 19, 1.05); if (g.elim) this.bubbles(c, l + 21, 18, g.me); else {
    this.txt(`×${Math.max(0, H.lives)}`, l + 15, 18, 13, { align: 'left' }); drawCoin(c, this.A, l + 48, 17, 0); this.txt(`×${H.coins}`, l + 56, 18, 13, { align: 'left' }); }
    if (!g.elim) for (let i = 0; i < g.def.gold.length; i++) { const x = r - 40 - (g.def.gold.length - 1 - i) * 21; c.save(); c.translate(x, 16); c.scale(0.62, 0.62); drawGoldCigar(c, this.A, 0, 0, g.gold[i] ? 20 : 30, !g.gold[i]); c.restore(); }
    // Scoreboard chips
    if (g.players.length > 1 && !g.wipe) { const who = (p) => (p.pid === g.pid ? g.me : g.others.find((o) => o.pid === p.pid)), val = (p) => (g.elim ? (who(p)?.state === 'out' ? -1 : who(p)?.left ?? 0) : H.scores[p.pid] || 0), list = [...g.players].sort((a, b) => val(b) - val(a)), w = 33, x0 = vw / 2 - (list.length * w) / 2 + 6; list.forEach((p, i) => { const x = x0 + i * w, C = CHARS[p.char], sc = val(p); if (sc < 0) c.globalAlpha = 0.45; rr(c, x - 4, 8, w - 3, 13, 6.5, 'rgba(34,12,6,.62)', p.pid === g.pid ? '#fff' : null, 0.8); this.txt(p.name, x + 11, 26, 6.6, { lw: 1.8, fill: p.pid === g.pid ? '#ffe28a' : '#fff', max: w - 2 }); ell(c, x + 2.4, 14.5, 4, 4, C.color, INK, 0.8); if (i === 0 && sc > 0 && !g.elim) poly(c, [[x - 1.6, 10.4], [x - 2.2, 5.2], [x + 0.6, 7.6], [x + 2.4, 4], [x + 4.2, 7.6], [x + 7, 5.2], [x + 6.4, 10.4]], '#ffd34d', INK, 0.7); this.txt(sc < 0 ? 'out' : sc >= 10000 ? `${(sc / 1000).toFixed(1)}k` : String(sc), x + 8.4, 15, 8.4, { align: 'left', stroke: null }); if (g.elim && sc >= 0) ell(c, x + 18, 14.4, 3.4, 3.4, 'rgba(170,235,255,.5)', '#fff', 1); c.globalAlpha = 1; }); }
    if (g.boss && g.boss.awake && g.boss.hp > 0) { const w = 150, x = vw / 2 - w / 2, y = VH - 17; rr(c, x - 3, y - 3, w + 6, 12, 6, INK); rr(c, x, y, w, 6, 3, '#4a1f18'); rr(c, x, y, Math.max(6, (w * g.boss.hp) / g.boss.max), 6, 3, lg(c, x, 0, x + w, 0, '#ff5a1f', '#ffd05a')); this.txt('El Cenizo', vw / 2, y - 9, 12, { font: F_DISP, fill: '#ffd968' }); }
    if (H.last > 0 && g.me.state !== 'done') { const k = 1 + (H.last <= 5 ? Math.abs(Math.sin(this.t * 0.15)) * 0.2 : 0); this.txt(`Last call! ${H.last}`, vw / 2, 36, 17 * k, { font: F_DISP, fill: H.last <= 5 ? '#ff7a5a' : '#ffd968' }); }
    // Where is everyone?
    if (g.me.state !== 'done' && g.me.state !== 'out') for (const o of g.others) { const sx = o.x - g.camX; if ((sx > -8 && sx < vw + 8) || o.state === 'done' || o.state === 'out') continue; const left = sx < 0, x = left ? l + 4 : r - 4, y = clamp(o.y - 10, 44, VH - 70), C = CHARS[o.char], bub = o.state === 'bubble', q = bub ? 1 + Math.sin(this.t * 0.2) * 0.14 : 1; c.save(); c.translate(x, y); c.scale(q, q); poly(c, left ? [[-13, 0], [-6, -6], [-6, 6]] : [[13, 0], [6, -6], [6, 6]], C.color, INK, 1); ell(c, 0, 0, 8, 8, bub ? '#d8f4ff' : C.color, INK, 1.2); drawHead(c, this.A, o.char, -0.4, 1.2, 0.86); c.restore(); this.txt(bub && !g.elim ? 'Pop me!' : `${Math.round(Math.abs(o.x - g.me.x) / 16)}m`, x, y + 13.4, 7.2, { fill: bub ? '#d8f4ff' : '#fff', lw: 2 }); }
    g.toasts.forEach((q, i) => { const a = Math.min(1, q.life / 18, (150 - q.life) / 8); c.globalAlpha = a; const y = 54 + i * 17; c.font = `800 10.5px ${F_UI}`; const w = c.measureText(q.txt).width + 18; rr(c, vw / 2 - w / 2, y - 7.6, w, 15.2, 7.6, 'rgba(34,12,6,.8)', q.char !== undefined ? CHARS[q.char].color : '#ffd968', 1.2); this.txt(q.txt, vw / 2, y + 0.4, 10.5, { stroke: null, fill: '#fff6dc' }); c.globalAlpha = 1; });
    if (g.elim) this.elimNote(c, g); else if (g.me.state === 'bubble' && !g.wipe) this.shakeHint(c, g);
    if (g.intro > 0) this.introCard(c, g);
    if (g.wipe) this.wipeCard(c, g);
    if (!g.isHost && performance.now() - g.lastSnap > 4000 && !g.ended) this.txt('Waiting for the host\'s phone…', vw / 2, VH / 2, 15, { fill: '#ffd968' });
    if (g.me.power === 'torch' && g.me.state === 'play' && g.me.fuel < 70) { const x = g.me.x - g.camX, y = g.me.y + 5; rr(c, x - 10, y, 20, 3.4, 1.7, INK); rr(c, x - 9.2, y + 0.7, 18.4 * (g.me.fuel / 70), 2, 1, '#4fb4ff'); }
    for (const [k, n, col] of [[g.me.star, 600, '#ffd34d'], [g.me.mega, 480, '#ff7a2a']]) if (k > 0) { rr(c, vw / 2 - 50, 26, 100, 6, 3, INK); rr(c, vw / 2 - 49, 27, 98 * (k / n), 4, 2, col); }
  }
  // Elimination: the bubbles you have left, and what just happened to you
  bubbles(c, x, y, me) { const n = Math.max(0, me.left); for (let i = 0; i < Math.min(6, n); i++) { ell(c, x + i * 12, y, 5, 5, 'rgba(170,235,255,.55)', INK, 2.2); ell(c, x + i * 12, y, 5, 5, null, '#fff', 1.2); ell(c, x - 1.6 + i * 12, y - 1.6, 1.3, 1, '#fff'); } if (n > 6) this.txt(`×${n}`, x + 74, y, 12, { align: 'left' }); if (!n) this.txt('OUT', x - 5, y, 12, { align: 'left', fill: '#ff8a9a' }); }
  elimNote(c, g) {
    const vw = this.vw, me = g.me; if (me.state === 'bubble') this.txt(me.left > 0 ? `${me.left} ${me.left === 1 ? 'bubble' : 'bubbles'} left. ${g.motionOk ? 'Shake' : 'Tap'} to pop out faster!` : 'That was your last bubble!', vw / 2, VH - 52, 14, { fill: me.left > 0 ? '#d8f4ff' : '#ff9aa8' });
    if (me.state === 'out') { const w = g.others.find((o) => o.pid === me.eye); this.txt('You\'re out!', vw / 2, VH - 58, 20, { font: F_DISP, fill: '#ff9aa8' }); if (w) this.txt(`Watching ${g.info(w.pid).name}. Tap a button to switch`, vw / 2, VH - 40, 10); }
  }
  shakeHint(c, g) {
    const vw = this.vw, any = g.others.some((o) => o.state === 'play'), y = g.me.y > 125 ? 106 : VH - 56, w = Math.sin(this.t * 0.55) * 0.3; if (!any) { this.txt('Everyone is in a bubble!', vw / 2, y, 16, { font: F_DISP, fill: '#d8f4ff' }); return; }
    c.save(); c.translate(vw / 2 - 74, y); c.rotate(w); rr(c, -7, -12, 14, 24, 3, INK); rr(c, -5.4, -9.6, 10.8, 18, 1.2, '#8fe0ff'); ell(c, 0, 0, 3, 3, 'rgba(255,255,255,.9)'); c.restore(); for (const d of [-1, 1]) line(c, [[vw / 2 - 74 + d * 13, y - 6], [vw / 2 - 74 + d * 16, y], [vw / 2 - 74 + d * 13, y + 6]], '#fff', 1.6);
    const k = 1 + Math.abs(Math.sin(this.t * 0.1)) * 0.06; this.txt(g.motionOk ? 'Shake your phone!' : 'Tap Jump fast!', vw / 2 + 12, y - 3, 17 * k, { font: F_DISP, fill: '#fff' }); this.txt(g.motionOk ? 'Float to a friend so they can pop you' : 'Every tap floats you closer to a friend', vw / 2 + 12, y + 12, 9, { fill: '#d8f4ff', lw: 2.4 });
    rr(c, vw / 2 - 40, y + 20, 104, 5, 2.5, INK); rr(c, vw / 2 - 39, y + 21, 102 * clamp(g.me.boost / 4.2, 0.02, 1), 3, 1.5, '#8fe0ff');
  }
  introCard(c, g) {
    const k = g.intro > 125 ? (150 - g.intro) / 25 : g.intro < 25 ? g.intro / 25 : 1, vw = this.vw; c.save(); c.globalAlpha = k; c.translate(vw / 2, 100 + (1 - k) * -30); c.fillStyle = 'rgba(34,12,6,.78)'; c.fillRect(-vw, -34, vw * 2, 66); c.fillStyle = '#ffd968'; c.fillRect(-vw, -34, vw * 2, 1.6); c.fillRect(-vw, 30.4, vw * 2, 1.6);
    this.txt(g.def.name, 0, -8, 30, { font: F_DISP, fill: '#ffd968' }); this.txt(g.elim ? 'Elimination! Last one floating wins.' : g.def.blurb, 0, 18, 11.5, { weight: 600, stroke: null, fill: '#ffeccb' }); c.restore();
  }
  wipeCard(c, g) {
    const q = g.wipe, vw = this.vw, x = clamp(g.me.x - g.camX, 0, vw), y = g.me.y - 10, R = Math.max(0, 1 - q.t / 45) * vw * 1.1 + (q.t < 46 ? 0 : 0); c.save(); c.beginPath(); c.rect(0, 0, vw, VH); c.arc(x, y, R, 0, 7, true); c.fillStyle = '#1b0a06'; c.fill(); c.restore();
    if (q.t > 44) { const a = Math.min(1, (q.t - 44) / 14); c.globalAlpha = a; for (let i = 0; i < 5; i++) drawRing(c, vw / 2 + (i - 2) * 56, 70 - ((q.t * 0.6 + i * 14) % 60) * 0.5, 12 + i * 2, 0.28, 0.95); this.txt(q.lives > 0 ? 'Up in smoke!' : 'The last ember is out', vw / 2, 108, 27, { font: F_DISP, fill: '#ffd968' }); this.txt(q.lives > 0 ? `Lives left: ${q.lives}` : 'Back to the map with fresh lives', vw / 2, 138, 15); c.globalAlpha = 1; }
  }

  gang(c, y, t, chars) {
    const vw = this.vw, n = chars.length; chars.forEach((ch, i) => { const x = vw * 0.5 + (i - (n - 1) / 2) * Math.min(50, vw / 8.6), k = (t * 0.017 + i * 0.37) % 3, hop = k < 0.72 ? Math.sin((k / 0.72) * Math.PI) * 34 : 0; ell(c, x, y + 0.5, 9 - hop * 0.12, 1.8, 'rgba(20,4,30,.35)'); drawHero(c, this.A, { x, y: y - hop, face: 1, char: ch, anim: hop > 3 ? (k < 0.36 ? 'jump' : 'fall') : 'run', animT: t + i * 5, power: ['big', 'smoke', 'torch', 'big', 'smoke', 'big'][i % 6] }); });
  }
}
const EXTRA_TAG = [3, 3.5, 4, 1.5, 4, 1.5, 4.5, 3.5, 2.5, 3];
const pick = (p) => ({ x: p.x, y: p.y, face: p.face, anim: p.anim, animT: p.animT, power: p.power, star: p.star, mega: p.mega, squash: p.squash });

// The title ground scrolls by redrawing a repeating strip, which keeps the start-up cost tiny.
Renderer.prototype.title = function title(chars) {
  const c = this.base(), t = this.t, vw = this.vw, cam = t * 1.7; this.backdrop('havana').draw(c, cam, vw);
  if (!this.strip) { const n = 28, cv = document.createElement('canvas'); cv.width = n * TILE * this.S; cv.height = 50 * this.S; const g = cv.getContext('2d'); g.scale(this.S, this.S); g.translate(0, -12 * TILE + 2); const L = { get: (x, y) => (y >= 12 ? T.GROUND : 0), w: 1e6 }; for (let x = 0; x < n; x++) for (let y = 12; y < 15; y++) drawTile(g, L, x, y, 'havana'); this.strip = { cv, w: n * TILE }; }
  for (let x = -(cam % this.strip.w); x < vw; x += this.strip.w) c.drawImage(this.strip.cv, x, 12 * TILE - 2, this.strip.w + 0.3, 50);
  for (let i = 0; i < 6; i++) { const q = (t * 0.9 + i * 118) % (vw + 160), x = vw + 60 - q, y = 118 + Math.sin(i * 2.1) * 34 + Math.sin(t * 0.03 + i) * 5; drawRing(c, x, y, 7 + (i % 3) * 4 + q * 0.016, 0.75, 0.5); }
  this.gang(c, 12 * TILE, t, chars);
};
