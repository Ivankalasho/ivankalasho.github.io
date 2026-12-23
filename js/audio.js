// All sound is synthesised on the phone: a small Latin band and a drawer of sound effects.
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

export class Sound {
  constructor() { this.on = true; this.musicOn = true; this.want = null; this.last = {}; try { this.on = localStorage.getItem('stogie-sfx') !== '0'; this.musicOn = localStorage.getItem('stogie-music') !== '0'; } catch { /* defaults */ } }
  // Must be called from a tap: phones keep audio locked until then.
  unlock() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const a = this.ac = new AC();
      this.out = a.createDynamicsCompressor(); this.out.threshold.value = -16; this.out.ratio.value = 5; this.out.connect(a.destination);
      this.sfxBus = a.createGain(); this.sfxBus.gain.value = 0.5; this.sfxBus.connect(this.out); this.musBus = a.createGain(); this.musBus.gain.value = 0.26; this.musBus.connect(this.out);
      const n = a.sampleRate, b = this.noise = a.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
    if (this.want && !this.timer) this.music(this.want, true);
  }
  setSfx(v) { this.on = v; try { localStorage.setItem('stogie-sfx', v ? '1' : '0'); } catch { /* fine */ } }
  setMusic(v) { this.musicOn = v; try { localStorage.setItem('stogie-music', v ? '1' : '0'); } catch { /* fine */ } if (!v) this.stop(); else if (this.want) this.music(this.want, true); }

  tone(f0, f1, dur, type = 'square', vol = 0.3, at = 0, bus = this.sfxBus, vib = 0) { const a = this.ac, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); if (vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = vib; lg.gain.value = f0 * 0.12; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.03); }
  hiss(dur, f0, f1, vol = 0.3, at = 0, type = 'bandpass', q = 1, bus = this.sfxBus) { const a = this.ac, t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }

  play(n, vol = 1, arg = 0) {
    if (!this.on || !this.ac || this.ac.state !== 'running') return; const now = this.ac.currentTime; if (now - (this.last[n] || -1) < 0.035) return; this.last[n] = now;
    const T = (f0, f1, d, ty, v = 0.3, at = 0, vib = 0) => this.tone(f0, f1, d, ty, v * vol, at, this.sfxBus, vib), N = (d, f0, f1, v = 0.3, at = 0, ty, q) => this.hiss(d, f0, f1, v * vol, at, ty, q), arp = (ns, step, ty = 'square', v = 0.2, d = 0.1) => ns.forEach((m, i) => T(NOTE(m), NOTE(m), d, ty, v, i * step));
    switch (n) {
      case 'jump': T(260, 620, 0.16, 'square', 0.16); break; case 'walljump': T(300, 760, 0.14, 'square', 0.16); N(0.08, 900, 400, 0.2); break; case 'twist': T(420, 980, 0.12, 'triangle', 0.3); T(520, 1180, 0.12, 'triangle', 0.2, 0.05); break;
      case 'coin': T(NOTE(83), NOTE(83), 0.07, 'square', 0.14); T(NOTE(88), NOTE(88), 0.26, 'square', 0.14, 0.065); break; case 'gold': arp([76, 80, 83, 88, 92, 95], 0.07, 'triangle', 0.32, 0.3); break;
      case 'stomp': { const k = Math.min(7, arg || 1); T(180 + k * 50, 70, 0.14, 'square', 0.26); N(0.1, 1200, 300, 0.36); T(NOTE(66 + k * 2), NOTE(66 + k * 2), 0.09, 'triangle', 0.22, 0.03); break; } case 'kick': T(320, 90, 0.1, 'square', 0.26); N(0.06, 2200, 700, 0.3); break;
      case 'bump': T(150, 80, 0.1, 'square', 0.24); break; case 'break': N(0.24, 2400, 300, 0.5); T(220, 60, 0.12, 'sawtooth', 0.16); break; case 'item': arp([64, 68, 71, 76, 80], 0.045, 'triangle', 0.28, 0.12); break;
      case 'power': arp([60, 64, 67, 72, 67, 72, 76, 79], 0.05, 'square', 0.15, 0.1); break; case 'mega': arp([48, 55, 60, 64, 67, 72], 0.08, 'sawtooth', 0.16, 0.22); T(60, 180, 0.6, 'square', 0.2); break; case 'leaf': arp([76, 79, 88, 84, 86, 91], 0.085, 'square', 0.15, 0.14); break; case 'shrink': case 'hurt': arp([72, 67, 63, 58], 0.055, 'square', 0.18, 0.1); break;
      case 'ring': N(0.26, 500, 1400, 0.5, 0, 'bandpass', 2.4); T(170, 330, 0.24, 'sine', 0.42); break; case 'ringhit': N(0.16, 1600, 300, 0.4); T(500, 160, 0.14, 'triangle', 0.36); break; case 'puff': N(0.16, 900, 260, 0.26); break; case 'jet': N(0.12, 700, 1300, 0.2, 0, 'bandpass', 1.4); break; case 'burn': N(0.42, 3000, 500, 0.44, 0, 'highpass'); T(300, 90, 0.3, 'sawtooth', 0.16); break;
      case 'bubble': for (let i = 0; i < 5; i++) T(300 + i * 90, 520 + i * 110, 0.09, 'sine', 0.34, i * 0.06); break; case 'wobble': T(420 + Math.random() * 160, 700, 0.11, 'sine', 0.36); break; case 'pop': T(900, 1900, 0.05, 'sine', 0.5); N(0.08, 3000, 1500, 0.4); arp([72, 76, 79], 0.05, 'triangle', 0.22, 0.12); break;
      case 'spring': case 'boing': T(170, 700, 0.24, 'triangle', 0.44, 0, 22); break; case 'spin': T(340, 720, 0.16, 'triangle', 0.26); break; case 'slam': N(0.24, 420, 70, 0.8, 0, 'lowpass'); T(110, 38, 0.24, 'sine', 0.7); break;
      case 'checkpoint': N(0.3, 2600, 800, 0.3, 0, 'highpass'); arp([67, 71, 74, 79], 0.07, 'triangle', 0.28, 0.2); break; case 'goal': arp([67, 72, 76, 79, 84, 79, 84, 88], 0.09, 'square', 0.15, 0.2); break; case 'goalfar': arp([72, 76, 79], 0.08, 'triangle', 0.22, 0.16); break; case 'tick': T(1000, 1000, 0.05, 'square', 0.18); break; case 'lose': arp([67, 66, 65, 64, 60, 55], 0.15, 'triangle', 0.34, 0.26); break; case 'win': arp([60, 64, 67, 72, 76, 79, 84, 84, 84], 0.1, 'square', 0.15, 0.24); break;
      case 'bosshit': N(0.36, 900, 90, 0.8, 0, 'lowpass'); T(420, 60, 0.36, 'sawtooth', 0.3); break; case 'roar': T(92, 48, 0.9, 'sawtooth', 0.4, 0, 17); N(0.9, 380, 110, 0.5, 0, 'lowpass'); break; case 'bossdead': for (let i = 0; i < 7; i++) N(0.3, 1400 - i * 150, 90, 0.6, i * 0.12, 'lowpass'); arp([48, 55, 60, 67, 72, 79, 84], 0.12, 'square', 0.16, 0.34); break; case 'tap': T(560, 720, 0.05, 'triangle', 0.26); break; case 'join': arp([67, 74], 0.08, 'triangle', 0.32, 0.14); break;
      // Karts
      case 'count': T(NOTE(64), NOTE(64), 0.26, 'square', 0.2); break; case 'go': T(NOTE(76), NOTE(76), 0.62, 'square', 0.22); break; case 'boost': N(0.5, 500, 2600, 0.5, 0, 'bandpass', 1.2); T(140, 460, 0.42, 'sawtooth', 0.2); break; case 'drift': N(0.12, 2100, 1500, 0.12, 0, 'bandpass', 5); break; case 'spark': T(900, 1400, 0.07, 'square', 0.1); break; case 'roulette': T(NOTE(72 + ((arg * 5) % 12)), NOTE(72 + ((arg * 5) % 12)), 0.05, 'square', 0.1); break; case 'gotitem': arp([76, 81, 84], 0.05, 'square', 0.14, 0.12); break; case 'spinout': T(700, 170, 0.62, 'triangle', 0.34, 0, 11); N(0.5, 1700, 600, 0.3, 0, 'bandpass', 3); break; case 'crash': N(0.16, 700, 120, 0.6, 0, 'lowpass'); break; case 'lap': arp([72, 76, 79, 84], 0.07, 'square', 0.15, 0.16); break; case 'hop': T(240, 420, 0.08, 'square', 0.14); break; case 'cloud': N(0.9, 300, 900, 0.6, 0, 'bandpass', 0.8); break;
    }
  }

  // ------------------------------------------------------------ music
  stop() { clearInterval(this.timer); this.timer = null; this.playing = null; if (this.voice) { const g = this.voice; g.gain.setTargetAtTime(0, this.ac.currentTime, 0.08); setTimeout(() => g.disconnect(), 500); this.voice = null; } }
  music(name, force) {
    this.want = name; if (!this.ac || !this.musicOn) return; if (!name) return this.stop(); if (this.playing === name && !force) return; this.stop(); const S = SONGS[name] || SONGS.fields; this.playing = name;
    const a = this.ac, bus = this.voice = a.createGain(); bus.gain.value = 1; bus.connect(this.musBus); const step = 60 / S.bpm / 4, bars = S.chords.length, tune = compose(S); let i = 0, next = a.currentTime + 0.06;
    const tick = () => { if (a.state !== 'running') { next = a.currentTime + 0.06; return; } if (next < a.currentTime - 0.3) next = a.currentTime + 0.05; while (next < a.currentTime + 0.2) { this.beat(S, tune, i, next - a.currentTime, step, bus); i = (i + 1) % (bars * 16 * 2); next += step; } }; tick(); this.timer = setInterval(tick, 60);
  }
  beat(S, tune, i, at, step, bus) {
    const st = i % 16, bar = Math.floor(i / 16) % S.chords.length, second = i >= S.chords.length * 16, [root, minor] = S.chords[bar], third = minor ? 3 : 4; at = Math.max(0, at);
    if (S.bass[st] !== '.') { const n = root + { r: 0, f: 7, o: 12, t: third, l: -5 }[S.bass[st]]; this.tone(NOTE(n - 12), NOTE(n - 12), step * 2.6, 'triangle', 0.62, at, bus); }
    if (S.comp[st] === 'x') for (const k of [12, 12 + third, 19]) this.tone(NOTE(root + k), NOTE(root + k), step * 1.3, S.compType || 'square', 0.055, at, bus);
    const m = tune[i % tune.length]; if (m && (!second || S.full)) { this.tone(NOTE(m[0]), NOTE(m[0]), step * m[1] * 0.95, S.lead, S.leadVol || 0.13, at, bus); } if (m && second && !S.full) { this.tone(NOTE(m[0] + 12), NOTE(m[0] + 12), step * m[1] * 0.8, 'triangle', 0.24, at, bus); this.tone(NOTE(m[0] + (minor ? 3 : 4)), NOTE(m[0] + (minor ? 3 : 4)), step * m[1] * 0.8, 'square', 0.05, at, bus); }
    if (S.kick[st] === 'x') this.tone(120, 44, 0.12, 'sine', 0.8, at, bus); if (S.clave[st] === 'x') this.tone(2100, 2000, 0.035, 'triangle', 0.24, at, bus); if (S.shaker[st] !== '.') this.hiss(0.035, 7000, 6000, S.shaker[st] === 'X' ? 0.15 : 0.07, at, 'highpass', 1, bus); if (S.conga[st] !== '.') this.tone(S.conga[st] === 'h' ? 330 : 210, S.conga[st] === 'h' ? 250 : 150, 0.1, 'sine', 0.42, at, bus); if (S.snare && S.snare[st] === 'x') this.hiss(0.09, 1900, 1200, 0.24, at, 'bandpass', 0.8, bus);
  }
}

// Melody grows out of the chords on a fixed rhythm, so each world has its own tune that never drifts.
function compose(S) {
  const out = [], sc = S.scale; let s = S.seed; const R = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; let prev = S.top;
  const motif = [0, 1].map(() => S.rhythm.map(() => Math.floor(R() * 5) - 2));
  S.chords.forEach(([root, minor], bar) => { const row = Array(16).fill(null), third = minor ? 3 : 4, tones = [0, third, 7]; let p = 0; S.rhythm.forEach((len, k) => { if (p >= 16) return; const strong = p % 8 === 0; let n; if (strong) { n = [12, 24].flatMap((o) => tones.map((q) => root + o + q)).sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev))[k ? 0 : bar % 2]; } else { n = prev + motif[bar % 2][k] * 2; const pc = (x) => (((x - S.key) % 12) + 12) % 12; while (!sc.includes(pc(n))) n++; } if (n > S.top + 9) n -= 12; if (n < S.top - 9) n += 12; if (!(bar % 4 === 3 && p > 9)) row[p] = [n, len]; prev = n; p += len; }); out.push(...row); });
  return out;
}
const MIN = [0, 2, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11], MAJ = [0, 2, 4, 5, 7, 9, 11];
const LATIN = { bass: 'r..f..o.r..f..o.', comp: '..x..x..x..x..x.', kick: 'x.......x.......', clave: 'x..x..x...x.x...', shaker: 'X.x.X.x.X.x.X.x.', conga: '....h.ll....h.ll' };
const SONGS = {
  title: { ...LATIN, bpm: 104, key: 57, scale: HARM, seed: 11, top: 76, lead: 'square', rhythm: [3, 3, 2, 2, 4, 2], chords: [[57, 1], [57, 1], [50, 1], [52, 0], [57, 1], [53, 0], [52, 0], [57, 1]] },
  map: { ...LATIN, bpm: 88, key: 48, scale: MAJ, seed: 5, top: 74, lead: 'triangle', leadVol: 0.3, rhythm: [4, 2, 2, 3, 3, 2], chords: [[48, 0], [45, 1], [50, 1], [43, 0], [48, 0], [53, 0], [43, 0], [48, 0]] },
  fields: { ...LATIN, bpm: 124, key: 48, scale: MAJ, seed: 29, top: 76, lead: 'square', rhythm: [3, 3, 2, 3, 3, 2], chords: [[48, 0], [48, 0], [53, 0], [55, 0], [48, 0], [45, 1], [50, 1], [55, 0]] },
  barn: { ...LATIN, bpm: 112, key: 50, scale: MIN, seed: 41, top: 74, lead: 'square', rhythm: [2, 2, 4, 2, 2, 4], chords: [[50, 1], [50, 1], [55, 1], [50, 1], [46, 0], [48, 0], [45, 0], [50, 1]] },
  factory: { ...LATIN, bpm: 132, key: 53, scale: MAJ, seed: 73, top: 77, lead: 'square', rhythm: [2, 1, 1, 2, 2, 3, 3, 2], kick: 'x...x...x...x...', chords: [[53, 0], [50, 1], [55, 1], [48, 0], [53, 0], [58, 0], [48, 0], [53, 0]] },
  humidor: { ...LATIN, bpm: 100, key: 52, scale: HARM, seed: 17, top: 71, lead: 'triangle', leadVol: 0.3, rhythm: [3, 3, 4, 3, 3], bass: 'r.....f.r...t...', chords: [[52, 1], [52, 1], [57, 1], [52, 1], [48, 0], [57, 1], [47, 0], [52, 1]] },
  havana: { ...LATIN, bpm: 118, key: 57, scale: HARM, seed: 97, top: 76, lead: 'square', rhythm: [3, 3, 2, 2, 2, 4], chords: [[57, 1], [55, 0], [53, 0], [52, 0], [57, 1], [50, 1], [52, 0], [57, 1]] },
  ash: { ...LATIN, bpm: 126, key: 50, scale: HARM, seed: 63, top: 72, lead: 'sawtooth', leadVol: 0.09, rhythm: [2, 2, 2, 2, 3, 3, 2], kick: 'x..x..x.x..x..x.', chords: [[50, 1], [50, 1], [51, 0], [50, 1], [55, 1], [46, 0], [45, 0], [50, 1]] },
  boss: { ...LATIN, bpm: 156, key: 48, scale: HARM, seed: 131, top: 74, lead: 'sawtooth', leadVol: 0.1, full: true, rhythm: [1, 1, 2, 1, 1, 2, 2, 2, 4], bass: 'r.r.r.f.r.r.o.f.', kick: 'x...x...x...x...', snare: '....x.......x...', chords: [[48, 1], [48, 1], [49, 0], [48, 1], [53, 1], [51, 0], [43, 0], [48, 1]] },
  band: { ...LATIN, bpm: 176, key: 48, scale: MAJ, seed: 211, top: 79, lead: 'square', full: true, rhythm: [2, 2, 1, 1, 2, 2, 2, 1, 1, 2], kick: 'x...x...x...x...', snare: '....x.......x...', chords: [[48, 0], [53, 0], [48, 0], [55, 0]] },
  kart1: { ...LATIN, bpm: 148, key: 50, scale: MAJ, seed: 307, top: 76, lead: 'square', rhythm: [3, 3, 2, 2, 2, 2, 2], kick: 'x...x...x...x...', snare: '....x.......x...', chords: [[50, 0], [50, 0], [55, 0], [57, 0], [47, 1], [55, 0], [52, 1], [57, 0]] },
  kart2: { ...LATIN, bpm: 142, key: 52, scale: HARM, seed: 401, top: 76, lead: 'square', rhythm: [2, 2, 2, 3, 3, 4], kick: 'x...x...x...x...', snare: '....x.......x...', chords: [[52, 1], [50, 0], [48, 0], [47, 0], [52, 1], [57, 1], [47, 0], [52, 1]] },
  kart3: { ...LATIN, bpm: 158, key: 48, scale: HARM, seed: 503, top: 75, lead: 'sawtooth', leadVol: 0.09, rhythm: [1, 1, 2, 3, 1, 2, 3, 3], kick: 'x...x...x...x...', snare: '....x.......x.x.', chords: [[48, 1], [44, 0], [46, 0], [43, 0], [48, 1], [53, 1], [43, 0], [48, 1]] },
};
