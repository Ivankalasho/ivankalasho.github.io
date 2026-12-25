// Infected on each phone: hiding, grabbing and carrying things, being human, being a zombie. Everything else is the Gun Game.
import { GunGame } from './ggame.js';
import { CLAW } from './guns.js';
import { turn } from './gmove.js';
import { Things, KIT, START } from './things.js';
import { PICK, CLAWS, REEL, knock, TURN1, TURN2, PTS } from './iworld.js';
const Z = Math.PI / 2, KIND = START.map((s) => s[0]);
const from = ([id, x, y, z, yaw, hp, by]) => ({ x: x / 100, y: y / 100, z: z / 100, yaw: yaw / 500, hp, by, id });

export class InfGame extends GunGame {
  get gun() { return this.inf ? (this.lvl ? CLAW : this.mygun) : super.gun; }
  get zom() { return !!this.inf && this.lvl === 1; }
  start(m) {
    this.inf = !!m.inf; this.hold = null; this.near = null; this.turnT = 0; this.reel = 0; this.mute = false; this.freed = null; this.banner = null; this.lastMan = -1; this.told = this.told || 0; this.T = null;
    if (this.inf) { const w = Number(this.io.get?.('inf-gun', PICK[2])); this.mygun = PICK.includes(w) ? w : PICK[2]; this.ph = m.ph; this.pe = m.pe; this.rd = m.rd; this.one = m.one; } super.start(m); if (this.inf) { this.evq.push(['gun', this.mygun]); this.hp = this.tab.get(this.pid)?.hp ?? 100; }
  }
  land(m) { if (!this.inf) return super.land(m); this.lay(m.h); return this.W; }
  lay(h) { this.T = new Things(h.map((a) => { const q = from(a); return { ...q, k: KIND[q.id], vx: 0, vz: 0, vy: 0, up: 0, tx: q.x, ty: q.y, tz: q.z, ta: q.yaw }; })); this.W = this.T.W; this.fxr?.push({ k: 'things' }); }
  hello(m) { if (!this.inf) { super.hello(m); return; } this.greet = m.late && this.ph === 'hunt' ? 2 : 1; this.shown = false; }
  begin() { this.shown = true; } // the loading screen is gone
  say() { this.toast('Find a room and hide!', this.told++ < 3 ? 'Walk up to something, tap Grab, and block the door with it' : 'Block the doors before somebody turns'); }
  pal(o) { return !!this.inf && (o.gun === CLAW) === this.zom; }
  readTable(st, t) { super.readTable(st, t); if (this.inf) for (const r of st) { const q = this.tab.get(r[0]); if (q) { q.max = r[6] || 100; q.hold = r[7] ?? -1; } } }
  get max() { return this.tab.get(this.pid)?.max || 100; }
  pick(g) { if (!PICK.includes(g) || g === this.mygun) return; this.mygun = g; this.io.set?.('inf-gun', g); this.evq.push(['gun', g]); if (!this.zom && this.alive) this.arm(); }

  // ------------------------------------------------------------ things around me
  snap(m) { if (this.inf && this.active && m.run === this.run) { if (m.ph) { this.ph = m.ph; this.pe = m.pe; this.rd = m.rd; } if (m.h) this.told2(m.h); } super.snap(m); }
  told2(h) {
    for (const a of h) { const n = from(a), t = this.T.get(n.id); if (!t) continue; if (n.hp <= 0) { if (t.hp > 0) this.gone(t); continue; } t.hp = n.hp; if (this.hold?.id === n.id) { if (n.by !== this.pid && this.hold.age > 45) this.lose(); continue; } if (this.freed?.id === n.id && this.time < this.freed.until && (n.by < 0 || n.by === this.pid)) continue; t.by = n.by; t.tx = n.x; t.ty = n.y; t.tz = n.z; t.ta = n.yaw; }
  }
  gone(t) { if (this.hold?.id === t.id) this.lose(); t.hp = 0; this.T.sync(t); this.fxr.push({ k: 'broke', x: t.x, y: t.y, z: t.z, id: t.id }); }
  glide() {
    const F = this.freed; if (F) { const t = this.T.get(F.id); if (this.time >= F.until || !t || t.hp <= 0) this.freed = null; else { t.up = 60; this.T.step(t, []); t.tx = t.x; t.ty = t.y; t.tz = t.z; t.ta = t.yaw; } }
    for (const t of this.T.list) { if (t.hp <= 0 || this.hold?.id === t.id || (this.freed && this.freed.id === t.id)) continue; const dx = t.tx - t.x, dy = t.ty - t.y, dz = t.tz - t.z, da = turn(t.ta - t.yaw), d = Math.abs(dx) + Math.abs(dy) + Math.abs(dz) + Math.abs(da); if (d < 0.0005) continue; const k = d < 0.004 || d > 4 ? 1 : 0.34; t.x += dx * k; t.y += dy * k; t.z += dz * k; t.yaw += da * k; t.moved = this.time; this.T.sync(t); }
  }
  step(inp, menu) {
    if (this.inf && this.active) this.glide(); super.step(inp, menu); if (!this.inf || !this.active) return; if (this.banner && --this.banner.life <= 0) this.banner = null;
    if (this.greet && this.shown && this.t > 45) { if (this.greet === 2 && this.zom) this.big('You come in as a zombie', 'One hit turns a human. Go get them!', 'z'); else if (this.ph === 'hide') this.say(); this.greet = 0; }
    // the closer they are, the faster your heart
    let near = 99; for (const o of this.others) { if (o.gun === CLAW) { if (Math.random() < 1 / 420 && this.ph !== 'hide') this.sfx('growl', { x: o.x, y: o.y + 1.5, z: o.z }); if (!this.zom) near = Math.min(near, Math.hypot(o.x - this.me.x, o.z - this.me.z) + Math.abs(o.y - this.me.y)); } } if (near < 15 && this.alive && this.ph === 'hunt') { if ((this.beat = (this.beat || 0) - 1) <= 0) { this.beat = 26 + near * 3; this.sfx('beat', { v: 1.1 - near / 18 }); } } else this.beat = 0;
  }
  // Seconds until this part of the round is over
  get secs() { return Math.max(0, Math.ceil((this.pe - Math.max(0, this.t)) / 60)); }
  get men() { let n = 0; for (const q of this.tab.values()) if (!q.lvl) n++; return n; }
  grab() {
    const t = this.near || this.T.front(this.me, 1.4); if (!t || t.by >= 0 || !this.me.ground) { this.sfx('dry'); return; } this.hold = { ...this.T.grip(t, this.me), id: t.id, age: 0 }; t.by = this.pid; this.freed = null; this.low = false; this.unaim(); this.evq.push(['grab', t.id]); this.sfx('grab', { m: KIT[t.k].m }); this.io.buzz(18);
  }
  // Put it down right here
  letGo() { const H = this.hold; if (!H) return; const t = this.T.get(H.id); this.hold = null; t.by = -1; t.vx = t.vz = t.vy = 0; this.freed = { id: t.id, until: this.time + 26 }; this.evq.push(['drop', t.id, Math.round(t.x * 100), Math.round(t.y * 100), Math.round(t.z * 100), Math.round(t.yaw * 500)]); this.sfx('drop', { m: KIT[t.k].m }); this.io.buzz(12); this.swap = Math.max(this.swap, 14); }
  lose() { const H = this.hold; if (!H) return; const t = this.T.get(H.id); this.hold = null; if (t.by === this.pid) t.by = -1; this.swap = Math.max(this.swap, 14); }
  tail() { const H = this.hold; if (!this.inf || !H) return {}; const t = this.T.get(H.id); return { h: [t.id, Math.round(t.x * 100), Math.round(t.y * 100), Math.round(t.z * 100), Math.round(t.yaw * 500)] }; }

  // ------------------------------------------------------------ one sixtieth of a second for me
  play(i, live, menu) {
    if (!this.inf) { super.play(i, live, menu); return; } const me = this.me, z = this.zom, free = live && !menu; if (this.reel > 0) this.reel--; if (this.turnT > 0) this.turnT--;
    const stuck = this.turnT > 0 || this.ph === 'end'; if (this.turnT > 0) { i.mx = i.mz = 0; i.jump = false; } if (stuck) { i.fire = i.tf = i.hip = i.fireTap = i.stab = false; } i.grab = !z && i.stab; if (!z) i.stab = false; // humans have Grab where the knife was
    if (this.hold && (z || !free && !menu || this.ph === 'end')) this.letGo();
    if (this.hold) { if (i.fireTap || i.aimTap) { this.letGo(); this.mute = true; i.grab = false; } else if (i.turn || i.reload) { const o = this.hold.off; this.hold.off = turn(o + Z); this.sfx('grab', { v: 0.5 }); } i.aimTap = i.crouchTap = i.reload = false; }
    if (this.mute) { if (!(i.fire || i.tf || i.hip)) this.mute = false; i.fire = i.tf = i.hip = i.fireTap = i.aimTap = i.stab = i.crouchTap = false; }
    if (i.grab && free && !z) { if (this.hold) this.letGo(); else this.grab(); }
    super.play(i, live, menu); const H = this.hold; if (H) { const t = this.T.get(H.id), ox = t.x, oz = t.z, oa = t.yaw; H.age++; if (!this.T.carry(t, me, H, this.others)) { this.letGo(); this.toast('It got stuck', 'Walk up to it and grab it again'); } else { t.moved = this.time; this.drag = (this.drag || 0) + Math.hypot(t.x - ox, t.z - oz) + Math.abs(turn(t.yaw - oa)) * 0.3; if (this.drag > 0.55) { this.drag = 0; this.sfx('scrape', { m: KIT[t.k].m }); } } }
    if ((this.time & 3) === 0) { const t = !z && !this.hold && this.ph !== 'end' && this.alive ? this.T.front(me, 1.4) : null; this.near = t && t.by < 0 ? t : null; }
  }
  legs(i) { if (!this.inf) return i; if (this.zom) { i.hop = 1.5; if (this.reel > 0) i.sprint = false; } const H = this.hold; if (H) { i.slow *= this.T.slow(this.T.get(H.id)); i.sprint = i.jump = i.aim = i.crouch = false; } return i; }
  slash() { super.slash(); if (this.zom && this.lunge && this.target.dist > 3) this.lunge = 0; }
  // A claw: somebody in front of me, or else whatever stands in the way
  reach() {
    if (!this.zom) { super.reach(); return; } this.stabbing = false; const me = this.me, wide = this.easy ? 1.05 : 0.85; let b = null, bd = CLAWS.reach + 0.35; for (const o of this.others) { if (this.pal(o)) continue; const l = Math.hypot(o.x - me.x, o.z - me.z); if (l < bd && Math.abs(o.y - me.y) < 1.7 && Math.abs(turn(Math.atan2(-(o.x - me.x), -(o.z - me.z)) - me.yaw)) < wide && this.free(me, o)) { bd = l; b = o; } }
    if (b) { this.evq.push(['claw', b.pid]); this.sfx('stab'); this.mark('hit'); this.io.buzz(30); this.fxr.push({ k: 'puff', x: b.x, y: b.y + 1.2, z: b.z }); return; }
    const t = this.T.front(me, 1.3, me.yaw, 1.15); if (t) { this.evq.push(['bash', t.id]); this.io.buzz(22); this.fxr.push({ k: 'shake', a: 0.12 }); }
  }
  free(a, b) { const W = this.W; for (const h of [1.15, 0.6]) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 0.01; if (W.ray(a.x, a.y + h, a.z, dx / d, dy / d, dz / d, d) >= d - 0.02) return true; } return false; }

  // ------------------------------------------------------------ what the host says happened
  fx(f) {
    if (!this.inf) { super.fx(f); return; } const [k, a, b, c, d] = f, me = this.pid, q = this.tab.get(a);
    switch (k) {
      case 'h': super.fx(f); if (a === me && this.zom && this.alive) { knock(this.me, this.me.x - f[6], this.me.z - f[7], c, Math.hypot(this.me.x - f[6], this.me.z - f[7])); this.reel = REEL; this.sfx('growl', { v: 0.5 }); } else if (a !== me && Math.random() < 0.4) { const o = this.others.find((p) => p.pid === a); if (o) this.sfx('growl', { x: o.x, y: o.y + 1.5, z: o.z }); } break;
      case 'k': { const [, v, w, g, how, vl, , dx, dz, up] = f, qw = this.tab.get(w); if (q) { q.alive = false; q.t = this.ht; q.lvl = vl; } if (qw) { qw.kills++; qw.t = this.ht; } this.note({ v, w, g, how }); if (v === me) { const was = this.zom; if (this.hold) this.lose(); this.die(w, g, how, dx, dz, up); this.dead.wait = was ? 420 : 180; if (vl && !this.lvl) { this.lvl = 1; this.lvlT = this.ht; } } else { (this.gonePid ||= new Map()).set(v, this.seen.get(v)?.life ?? -1); this.others = this.others.filter((o) => o.pid !== v); this.fxr.push({ k: 'die', pid: v, dx, dz, up, how }); if (w === me) { this.mark('kill'); this.io.buzz([20, 30, 50]); this.toast('Zombie down!', `+${PTS.kill} point`); } } break; }
      case 'inf': {
        const o = a === me ? this.me : this.others.find((p) => p.pid === a); if (q) { q.lvl = 1; q.hp = q.max = c; q.alive = true; q.t = this.ht; } const by = this.tab.get(b); if (by) { by.kills += PTS.got; by.t = this.ht; } if (b < 0) { this.one = a; this.ph = 'hunt'; } if (b >= 0) this.note({ v: a, w: b, g: CLAW, how: 'claw' }); if (o) this.fxr.push({ k: 'turned', pid: a, x: o.x, y: o.y, z: o.z, me: a === me });
        if (a === me) { this.lose(); this.near = null; this.lvl = 1; this.lvlT = this.ht; this.hp = c; this.hpT = this.ht; this.unaim(); this.aim = 0; this.arm(); this.turnT = b < 0 ? Math.round(TURN1 * 0.72) : Math.round(TURN2 * 0.72); this.hurtT = 26; this.io.buzz([80, 40, 160]); if (b < 0) this.big('You\'re the first zombie!', 'One hit turns a human. Tear down what is in your way', 'z'); else this.big('You\'re infected!', `${this.info(b).name} got you. Now go get the others`, 'z'); }
        else if (b === me) { this.mark('kill'); this.io.buzz([20, 30, 60]); this.toast(`You got ${this.info(a).name}!`, `+${PTS.got} point`, 'gun'); }
        else if (b < 0) this.big(`${this.info(a).name} turned!`, this.zom ? '' : 'Shoot! Every bullet pushes a zombie back', 'z'); else this.toast(`${this.info(a).name} is a zombie now`, '', 'bad');
        this.sfx('scream', o && a !== me ? { x: o.x, y: o.y + 1.5, z: o.z, far: 4 } : {}); break;
      }
      case 'last': this.lastMan = a; { const p = this.tab.get(a); if (p) p.kills += PTS.last; } if (a === me) this.big('You\'re the last one!', `+${PTS.last} points. Hold on until the clock runs out`, ''); else this.toast(`${this.info(a).name} is the last human`, this.zom ? 'Get them!' : '', 'bad'); break;
      case 'over': { const l = c || []; this.ph = 'end'; if (this.hold) this.letGo(); for (const p of l) { const t = this.tab.get(p); if (t) { t.kills += PTS.live; t.t = this.ht; } } const mine = l.includes(me), n = l.length; this.big(a ? 'Humans win!' : 'Zombies win!', a ? (mine ? `You made it! +${PTS.live} points` : n === 1 ? `${this.info(l[0]).name} made it` : `${n} people made it`) : 'Nobody got away', a ? 'h' : 'z', 300); this.sfx(a ? (mine ? 'won' : 'lost') : this.zom && b ? 'won' : 'lost'); break; }
      case 'round': { this.hold = null; this.freed = null; this.near = null; this.ph = 'hide'; this.rd = a; this.pe = b; this.lastMan = this.one = -1; this.lvl = 0; this.lvlT = this.ht; this.turnT = this.reel = 0; this.lay(c); for (const p of this.tab.values()) { p.lvl = 0; p.hp = p.max = 100; p.t = this.ht; } this.fxr.push({ k: 'clean' }); this.banner = null; this.say(); break; }
      case 'r': super.fx(f); if (a === me) { this.hp = this.max; this.hpT = this.ht; if (this.zom) this.turnT = 0; } else if (q) q.hp = q.max || 100; break;
      case 'bh': { const t = this.T.get(a); if (!t) break; const by = c === me; this.fxr.push({ k: 'bashed', id: a, x: t.x, y: t.y, z: t.z, by: c }); this.sfx('bash', { ...(by ? {} : { x: t.x, y: t.y + 0.6, z: t.z }), m: KIT[t.k].m }); if (this.hold?.id === a) { this.lose(); this.toast('Knocked out of your hands!', '', 'bad'); } t.by = -1; t.shake = 1; if (b <= 0) { t.hp = 0.5; this.gone(t); this.sfx('smash', { x: t.x, y: t.y + 0.6, z: t.z, m: KIT[t.k].m }); } else t.hp = b; break; }
      case 'no': if (a === me && this.hold?.id === b) { this.lose(); const t = this.T.get(b); if (t.by >= 0) this.toast('Somebody else has it'); this.sfx('dry'); } break;
      default: super.fx(f); void d;
    }
  }
  note(o) { this.feed.push({ ...o, life: 330, id: (this.fid = (this.fid || 0) + 1) }); if (this.feed.length > 4) this.feed.shift(); }
  // The big words in the middle
  big(a, b, kind, life = 190) { this.banner = { a, b, kind, life, id: (this.bid = (this.bid || 0) + 1) }; this.toasts = []; }
  rank() { if (!this.inf) return super.rank(); return [...this.tab].map(([pid, q]) => ({ pid, ...q })).sort((a, b) => b.kills - a.kills || a.pid - b.pid); }
}
