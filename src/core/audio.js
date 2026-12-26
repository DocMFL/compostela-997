// Sonido sintetizado en tiempo real: ambiente, efectos y música modal generativa.
import { clamp, damp } from './util.js';

const R = Math.random;
export class Audio {
  constructor() { this.ctx = null; this.vol = { master: 0.8, music: 0.55, fx: 0.9 }; this.mode = 'calma'; this.lis = { x: 0, y: 0, z: 0, yaw: 0 }; this.next = 0; this.beat = 0; this.voices = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; } const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()); this.master = c.createGain(); const cmp = c.createDynamicsCompressor(); this.master.connect(cmp).connect(c.destination);
    this.fx = c.createGain(); this.mus = c.createGain(); this.amb = c.createGain(); this.fx.connect(this.master); this.mus.connect(this.master); this.amb.connect(this.master); this.setVol(this.vol);
    // reverberación de piedra
    const ir = (s, k) => { const n = c.sampleRate * s, b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / n, k); } return b; };
    this.rev = c.createConvolver(); this.rev.buffer = ir(3.2, 2.6); this.revG = c.createGain(); this.revG.gain.value = 0.12; this.rev.connect(this.revG).connect(this.master); this.mrev = c.createGain(); this.mrev.gain.value = 0.35; this.mrev.connect(this.rev); this.mus.connect(this.mrev);
    const n = c.sampleRate * 2; this.noise = c.createBuffer(1, n, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1;
    this.loops = { viento: this.loop(380, 0.5, 'lowpass'), lluvia: this.loop(2600, 0.4, 'highpass'), fuego: this.loop(900, 0.7, 'bandpass'), rio: this.loop(700, 0.35, 'bandpass'), gente: this.loop(520, 1.6, 'bandpass') };
    this.next = c.currentTime + 0.5;
  }
  setVol(v) { Object.assign(this.vol, v); if (!this.ctx) return; this.master.gain.value = this.vol.master; this.fx.gain.value = this.vol.fx; this.amb.gain.value = this.vol.fx * 0.8; this.mus.gain.value = this.vol.music; }
  loop(f, q, type) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = this.ctx.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.amb); s.start(0, R() * 2); return { g: g.gain, b: b.frequency, k: 0 }; }
  /** Nodo de salida con posición: atenuación por distancia y panorama. */
  out(pos, vol = 1, reach = 18, rev = 0.25) {
    const c = this.ctx, g = c.createGain(); let v = vol, pan = 0; if (pos) { const dx = pos.x - this.lis.x, dz = pos.z - this.lis.z, d = Math.hypot(dx, dz, (pos.y ?? this.lis.y) - this.lis.y); if (d > reach * 5) return null; v *= 1 / (1 + (d / reach) * (d / reach) * 6); pan = clamp((dx * Math.cos(this.lis.yaw) - dz * Math.sin(this.lis.yaw)) / Math.max(d, 1), -1, 1) * 0.8; if (v < 0.003) return null; }
    g.gain.value = v; const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(this.fx); if (rev) { const r = c.createGain(); r.gain.value = rev; p.connect(r).connect(this.rev); } return g;
  }
  burst(o, t0, dur, f0, f1, q, vol, type = 'bandpass', at = 0.002) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t0); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); s.connect(b).connect(g).connect(o); s.start(t0, R() * 1.8, dur + 0.05); }
  tone(o, t0, dur, f, vol, type = 'sine', f1 = f, at = 0.003) { const c = this.ctx, s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, t0); if (f1 !== f) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); s.connect(g).connect(o); s.start(t0); s.stop(t0 + dur + 0.05); }
  play(id, pos, vol = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime + 0.001, r = 0.92 + R() * 0.16; let o;
    switch (id) {
      case 'paso_tierra': if ((o = this.out(pos, vol * 0.3, 7, 0.02))) { this.burst(o, t, 0.09, 420 * r, 160, 1.1, 0.8, 'lowpass'); this.burst(o, t + 0.03, 0.08, 2400 * r, 1300, 0.8, 0.12); } break;
      case 'paso_hierba': if ((o = this.out(pos, vol * 0.24, 6, 0))) { this.burst(o, t, 0.16, 3200 * r, 1500, 0.6, 0.28, 'bandpass', 0.03); this.burst(o, t, 0.08, 300, 140, 1, 0.5, 'lowpass'); } break;
      case 'paso_piedra': if ((o = this.out(pos, vol * 0.32, 9, 0.12))) { this.burst(o, t, 0.045, 1500 * r, 700, 1.8, 0.7); this.burst(o, t, 0.07, 260, 120, 1, 0.8, 'lowpass'); } break;
      case 'paso_madera': if ((o = this.out(pos, vol * 0.36, 8, 0.1))) { this.tone(o, t, 0.1, 130 * r, 0.5, 'sine', 80); this.burst(o, t, 0.05, 900, 500, 2, 0.4); } break;
      case 'malla': if ((o = this.out(pos, vol * 0.1, 6, 0))) for (let i = 0; i < 4; i++) this.burst(o, t + i * 0.02 * r, 0.03, 6500 * r, 5200, 4, 0.4); break;
      case 'tajo': if ((o = this.out(pos, vol * 0.4, 8, 0.05))) this.burst(o, t, 0.24, 700 * r, 2600, 1.4, 0.55, 'bandpass', 0.09); break;
      case 'choque': if ((o = this.out(pos, vol * 0.5, 22, 0.4))) { for (const [f, d, a] of [[1870, 0.5, 0.2], [2930, 0.34, 0.16], [4310, 0.22, 0.13], [5870, 0.16, 0.1], [920, 0.12, 0.2]]) this.tone(o, t, d * r, f * r * (0.97 + R() * 0.06), a, 'sine', f * r * 0.995); this.burst(o, t, 0.05, 5200, 2600, 0.8, 0.9); } break;
      case 'perfecto': if ((o = this.out(pos, vol * 0.6, 22, 0.6))) { for (const [f, d] of [[1240, 1.3], [2490, 0.9], [3720, 0.7], [5230, 0.4]]) this.tone(o, t, d, f, 0.16); this.burst(o, t, 0.06, 6000, 3000, 0.8, 0.8); } break;
      case 'madera': if ((o = this.out(pos, vol * 0.6, 14, 0.2))) { this.tone(o, t, 0.14, 190 * r, 0.7, 'triangle', 90); this.burst(o, t, 0.06, 1100, 500, 1.5, 0.8); } break;
      case 'carne': if ((o = this.out(pos, vol * 0.7, 12, 0.05))) { this.burst(o, t, 0.13, 900 * r, 180, 0.9, 0.9, 'lowpass'); this.burst(o, t + 0.02, 0.12, 2200, 800, 1.2, 0.25); this.tone(o, t, 0.12, 95, 0.6, 'sine', 55); } break;
      case 'quejido': if ((o = this.out(pos, vol * 0.3, 14, 0.1))) this.voice(o, t, 0.28 + R() * 0.15, 150 * r, 92, 'a'); break;
      case 'quejido_f': if ((o = this.out(pos, vol * 0.28, 14, 0.1))) this.voice(o, t, 0.28, 290 * r, 190, 'a'); break;
      case 'muerte': if ((o = this.out(pos, vol * 0.36, 18, 0.2))) this.voice(o, t, 0.9, 170 * r, 62, 'o'); break;
      case 'grito': if ((o = this.out(pos, vol * 0.45, 30, 0.35))) this.voice(o, t, 0.75, 210 * r, 165, 'e'); break;
      case 'murmullo': if ((o = this.out(pos, vol * 0.09, 6, 0.1))) for (let i = 0, k = t; i < 3 + R() * 4; i++) { const d = 0.09 + R() * 0.1; this.voice(o, k, d, (120 + R() * 40) * r, 105 + R() * 40, 'aeo'[Math.floor(R() * 3)]); k += d + 0.03; } break;
      case 'caida': if ((o = this.out(pos, vol * 0.7, 12, 0.1))) { this.burst(o, t, 0.2, 320, 90, 0.8, 1, 'lowpass'); this.burst(o, t + 0.12, 0.2, 240, 80, 0.8, 0.7, 'lowpass'); } break;
      case 'puerta': if ((o = this.out(pos, vol * 0.35, 12, 0.3))) { for (let i = 0; i < 9; i++) this.tone(o, t + i * 0.05 + R() * 0.02, 0.05, 260 + R() * 220 + i * 14, 0.09, 'sawtooth', 210); this.burst(o, t + 0.5, 0.12, 300, 120, 1, 0.9, 'lowpass'); } break;
      case 'cerrada': if ((o = this.out(pos, vol * 0.5, 10, 0.1))) for (const k of [0, 0.13]) { this.tone(o, t + k, 0.08, 140, 0.6, 'triangle', 90); this.burst(o, t + k, 0.04, 1800, 900, 2, 0.4); } break;
      case 'arca': if ((o = this.out(pos, vol * 0.4, 10, 0.1))) { this.burst(o, t, 0.25, 500, 900, 3, 0.5); this.burst(o, t + 0.25, 0.08, 260, 140, 1, 0.8, 'lowpass'); } break;
      case 'clic': if ((o = this.out(null, vol * 0.3, 1, 0))) this.burst(o, t, 0.02, 3200 * r, 2200, 4, 0.8); break;
      case 'romper': if ((o = this.out(null, vol * 0.5, 1, 0))) { this.tone(o, t, 0.12, 2300, 0.3, 'square', 900); this.burst(o, t, 0.05, 4200, 2000, 1, 0.8); } break;
      case 'abrir': if ((o = this.out(null, vol * 0.5, 1, 0.1))) { this.burst(o, t, 0.05, 1300, 700, 3, 0.9); this.tone(o, t + 0.07, 0.12, 620, 0.25, 'triangle', 400); } break;
      case 'moneda': if ((o = this.out(null, vol * 0.3, 1, 0.1))) for (let i = 0; i < 4; i++) this.tone(o, t + i * 0.06 + R() * 0.02, 0.18, 3400 + R() * 1500, 0.16); break;
      case 'coger': if ((o = this.out(null, vol * 0.3, 1, 0))) this.burst(o, t, 0.14, 1700, 700, 0.8, 0.7, 'bandpass', 0.03); break;
      case 'papel': if ((o = this.out(null, vol * 0.25, 1, 0))) for (let i = 0; i < 3; i++) this.burst(o, t + i * 0.05, 0.08, 4200 + R() * 1500, 2600, 0.8, 0.5, 'bandpass', 0.02); break;
      case 'beber': if ((o = this.out(null, vol * 0.4, 1, 0))) for (let i = 0; i < 3; i++) this.tone(o, t + i * 0.22, 0.12, 210, 0.4, 'sine', 420); break;
      case 'comer': if ((o = this.out(null, vol * 0.35, 1, 0))) for (let i = 0; i < 4; i++) this.burst(o, t + i * 0.18, 0.07, 1500 * r, 700, 1, 0.7); break;
      case 'arco_tensa': if ((o = this.out(null, vol * 0.25, 1, 0))) for (let i = 0; i < 6; i++) this.tone(o, t + i * 0.07, 0.04, 330 + i * 40, 0.12, 'sawtooth'); break;
      case 'arco_suelta': if ((o = this.out(pos, vol * 0.6, 16, 0.1))) { this.tone(o, t, 0.2, 170, 0.6, 'triangle', 120); this.burst(o, t, 0.18, 2600, 900, 1, 0.5); } break;
      case 'flecha': if ((o = this.out(pos, vol * 0.6, 16, 0.1))) { this.tone(o, t, 0.12, 240, 0.6, 'triangle', 170); this.burst(o, t, 0.04, 2300, 1100, 1.5, 0.9); } break;
      case 'yunque': if ((o = this.out(pos, vol * 0.4, 26, 0.35))) { for (const [f, d, a] of [[1460, 0.7, 0.22], [2780, 0.5, 0.18], [4650, 0.3, 0.12]]) this.tone(o, t, d, f * r, a); this.burst(o, t, 0.03, 4000, 2500, 1, 0.8); } break;
      case 'muela': if ((o = this.out(null, vol * 0.3, 1, 0.1))) this.burst(o, t, 0.25, 5200, 4600, 6, 0.7, 'bandpass', 0.05); break;
      case 'campana': if ((o = this.out(pos, vol * 0.9, 160, 0.5))) for (const [k, d, a] of [[0.5, 8, 0.3], [1, 5.5, 0.32], [1.19, 4, 0.2], [1.5, 3, 0.15], [2, 3.4, 0.2], [2.66, 1.6, 0.12], [4.1, 0.8, 0.08]]) { this.tone(o, t, d, 262 * k, a, 'sine', 262 * k * 0.9985, 0.004); } break;
      case 'ariete': if ((o = this.out(pos, vol, 60, 0.6))) { this.tone(o, t, 0.6, 72, 1, 'sine', 36); this.burst(o, t, 0.3, 400, 90, 0.8, 1, 'lowpass'); this.burst(o, t + 0.02, 0.12, 1500, 600, 1, 0.5); } break;
      case 'cuerno': if ((o = this.out(pos, vol * 0.5, 120, 0.7))) for (const [k, a] of [[1, 0.3], [2, 0.18], [3, 0.1]]) { this.tone(o, t, 2.4, 116 * k, a, 'sawtooth', 117 * k, 0.35); } break;
      case 'trueno': if ((o = this.out(null, vol * 0.8, 1, 0.6))) { this.burst(o, t, 2.8, 160, 40, 0.4, 1, 'lowpass', 0.12); this.burst(o, t + 0.4, 1.8, 90, 40, 0.5, 0.8, 'lowpass', 0.2); } break;
      case 'nivel': if ((o = this.out(null, vol * 0.4, 1, 0.5))) [392, 523, 659, 784].forEach((f, i) => this.pluck(o, t + i * 0.09, f, 0.5)); break;
      case 'mision': if ((o = this.out(null, vol * 0.5, 1, 0.7))) [220, 330, 392, 440].forEach((f, i) => this.pluck(o, t + i * 0.16, f, 0.6)); break;
      case 'dado': if ((o = this.out(null, vol * 0.5, 1, 0.05))) for (let i = 0; i < 9; i++) this.burst(o, t + i * 0.045 + R() * 0.03, 0.03, 2200 + R() * 900, 1200, 3, 0.7 * (1 - i / 11)); break;
      case 'burbuja': if ((o = this.out(null, vol * 0.3, 1, 0))) for (let i = 0; i < 5; i++) this.tone(o, t + R() * 0.7, 0.09, 240 + R() * 200, 0.25, 'sine', 620 + R() * 300); break;
      case 'corazon': if ((o = this.out(null, vol * 0.6, 1, 0))) for (const k of [0, 0.17]) this.tone(o, t + k, 0.14, 58, 0.8, 'sine', 38); break;
      case 'pajaro': if ((o = this.out(pos, vol * 0.1, 30, 0.2))) { const f = 2600 + R() * 1900; for (let i = 0; i < 2 + R() * 4; i++) this.tone(o, t + i * 0.11, 0.08, f * (0.9 + R() * 0.25), 0.4, 'sine', f * (0.8 + R() * 0.5)); } break;
      case 'grillo': if ((o = this.out(pos, vol * 0.035, 20, 0))) for (let i = 0; i < 4; i++) this.tone(o, t + i * 0.045, 0.03, 4300 * r, 0.6, 'triangle'); break;
      case 'curuxa': if ((o = this.out(pos, vol * 0.16, 50, 0.7))) { this.tone(o, t, 0.4, 420, 0.5, 'sine', 380, 0.08); this.tone(o, t + 0.6, 0.9, 410, 0.5, 'sine', 350, 0.1); } break;
      case 'latigazo': if ((o = this.out(null, vol * 0.5, 1, 0.3))) this.burst(o, t, 0.5, 300, 60, 0.7, 1, 'lowpass', 0.01); break;
    }
  }
  /** Voz por formantes para quejidos y murmullos. */
  voice(o, t, d, f0, f1, vow) { const c = this.ctx, s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + d); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d); for (const [f, a] of { a: [[760, 1], [1250, 0.5], [2600, 0.15]], e: [[520, 1], [1800, 0.4], [2500, 0.15]], o: [[460, 1], [860, 0.6], [2400, 0.08]] }[vow]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 7; const k = c.createGain(); k.gain.value = a * 2.2; s.connect(b).connect(k).connect(g); } g.connect(o); s.start(t); s.stop(t + d + 0.05); }
  /** Cuerda pulsada (Karplus-Strong precalculado). */
  pluck(o, t, f, vol) { const c = this.ctx, key = Math.round(f); this.pl ??= new Map(); let b = this.pl.get(key); if (!b) { const sr = c.sampleRate, n = Math.floor(sr * 2.2), N = Math.round(sr / f); b = c.createBuffer(1, n, sr); const d = b.getChannelData(0), q = new Float32Array(N); for (let i = 0; i < N; i++) q[i] = R() * 2 - 1; for (let i = 1; i < N; i++) q[i] = q[i] * 0.45 + q[i - 1] * 0.55; for (let i = 0, p = 0; i < n; i++) { const nx = (p + 1) % N; d[i] = q[p]; q[p] = (q[p] + q[nx]) * 0.4985; p = nx; } this.pl.set(key, b); } const s = c.createBufferSource(); s.buffer = b; const g = c.createGain(); g.gain.value = vol; s.connect(g).connect(o); s.start(t); }
  /** env: {wind, rain, fire, river, crowd, night, indoor, big, mode} */
  update(dt, lis, env) {
    if (!this.ctx) return; this.lis = lis; const L = this.loops, set = (l, v, f) => { l.k = damp(l.k, v, 1.5, dt); l.g.value = l.k; if (f) l.b.value = f; }, inn = env.indoor ? 0.25 : 1, T = this.ctx.currentTime;
    set(L.viento, (0.035 + env.wind * 0.05) * inn * (0.7 + 0.3 * Math.sin(T * 0.31) * Math.sin(T * 0.13)), 300 + 160 * Math.sin(T * 0.21)); set(L.lluvia, env.rain * 0.09 * (env.indoor ? 0.35 : 1), env.indoor ? 900 : 2600); set(L.fuego, env.fire * 0.05 * (0.7 + R() * 0.6)); set(L.rio, env.river * 0.07 * inn); set(L.gente, env.crowd * 0.028 * (0.7 + 0.3 * Math.sin(T * 1.7) * Math.sin(T * 0.6)));
    this.revG.gain.value = damp(this.revG.gain.value, env.big ? 0.8 : env.indoor ? 0.3 : 0.1, 2, dt);
    if (env.fire > 0.2 && R() < dt * 5) { const o = this.out(null, env.fire * 0.1, 1, 0); if (o) this.burst(o, T, 0.02, 1500 + R() * 2500, 900, 2, 0.8); }
    const far = () => ({ x: lis.x + (R() - 0.5) * 50, y: lis.y + 5, z: lis.z + (R() - 0.5) * 50 }); if (!env.indoor && env.rain < 0.2) { if (env.night < 0.4 && R() < dt * 0.35) this.play('pajaro', far()); if (env.night > 0.5 && R() < dt * 1.6) this.play('grillo', far()); if (env.night > 0.6 && R() < dt * 0.02) this.play('curuxa', far()); }
    if (T > this.next - 0.3) this.music(env);
  }
  /** Compás a compás: bordón, melodía dórica pulsada y tambor en combate. */
  music(env) {
    const o = this.mus, t = this.next, m = env.mode, root = 146.83, dor = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17], hz = (d, oc = 0) => root * Math.pow(2, dor[((d % 7) + 7) % 7] / 12 + Math.floor(d / 7) + oc); const bar = this.beat++;
    if (m === 'combate') {
      const b = 0.27; for (let i = 0; i < 8; i++) { const a = [1, 0, 0.5, 0.7, 0, 0.8, 0.5, 0.35][i]; if (a) { this.tone(o, t + i * b, 0.32, 78, a * 0.8, 'sine', 44); this.burst(o, t + i * b, 0.05, 900, 300, 1, a * 0.25); } if (i % 2) this.burst(o, t + i * b, 0.04, 5200, 4200, 2, 0.07); }
      const q = [0, 0, 1, -1][bar % 4]; for (const k of [0, 4]) this.drone(o, t, 2.2, hz(q + k, -1), 0.05); if (bar % 2) for (let i = 0; i < 4; i++) this.pluck(o, t + i * b * 2, hz([4, 3, 2, 0][i] + q), 0.28); this.next = t + b * 8; return;
    }
    if (m === 'iglesia') { const ch = [[0, 4, 7], [-1, 3, 6], [2, 4, 9], [0, 4, 7]][bar % 4]; for (const k of ch) this.choir(o, t, 5.6, hz(k, -1), 0.035); this.next = t + 5; return; }
    const night = env.night > 0.5, slow = night ? 0.62 : 0.46; if (bar % 4 === 0) { this.drone(o, t, slow * 32, root / 2, 0.035); this.drone(o, t, slow * 32, root * 0.749, 0.022); }
    if ((bar >> 2) % 3 !== 2) { this.deg ??= 4; for (let i = 0; i < 8; i++) if (R() < (i % 2 ? 0.3 : 0.66) * (night ? 0.6 : 1)) { this.deg = clamp(this.deg + Math.round((R() - 0.5) * 3.4), -1, 10); if (i === 0 && bar % 4 === 3) this.deg = 0; this.pluck(o, t + i * slow + R() * 0.012, hz(this.deg), 0.16 + R() * 0.1); if (i % 4 === 0) this.pluck(o, t + i * slow, hz([0, 4, 3, 4][bar % 4], -1), 0.16); } }
    this.next = t + slow * 8;
  }
  drone(o, t, d, f, v) { const c = this.ctx, g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f * 5; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(1.5, d * 0.3)); g.gain.setValueAtTime(v, t + d * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + d); for (const k of [0.998, 1, 1.0025]) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.value = f * k; s.connect(l); s.start(t); s.stop(t + d + 0.1); } l.connect(g).connect(o); }
  choir(o, t, d, f, v) { const c = this.ctx, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 1.6); g.gain.setValueAtTime(v, t + d - 1.8); g.gain.linearRampToValueAtTime(0.0001, t + d); for (const [ff, q, a] of [[430, 6, 1], [820, 7, 0.7], [2450, 9, 0.12]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; const k = c.createGain(); k.gain.value = a * 3; for (const w of [0.996, 1.004]) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.value = f * w; s.connect(b); s.start(t); s.stop(t + d + 0.1); } b.connect(k).connect(g); } g.connect(o); }
  say(text, female) { if (!this.voices || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/<[^>]+>|\*/g, '')), l = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('es')); u.voice = l.find((v) => (female ? /helena|laura|elvira|female|mónica/i : /pablo|alvaro|male|jorge/i).test(v.name)) || l[0] || null; u.lang = 'es-ES'; u.rate = 1.02; u.pitch = female ? 1.05 : 0.85; u.volume = this.vol.master; speechSynthesis.speak(u); }
}
