// Música gallega medieval de la época (siglos X-XIII): gaita galega, zanfona, pandeireta, arpa/laúd, coro mozárabe y percusión de asedio.
import { clamp, damp } from './util.js';

const R = Math.random;
// Frecuencias en modo dórico/mixolidio sobre Re (D3 = 146.83 Hz, afinación tradicional de gaita en Re)
const ROOT = 146.83;
const MODES = {
  dor: [0, 2, 3, 5, 7, 9, 10], // Dórico (Cantigas de Amigo, Alboradas)
  mix: [0, 2, 4, 5, 7, 9, 10], // Mixolidio (Muiñeiras, cantos de plaza)
  phr: [0, 1, 3, 5, 7, 8, 10], // Frigio / Andalusí (Asedio, tensión de Almanzor)
};

function hz(deg, mode = 'dor', oct = 0) {
  const sc = MODES[mode] || MODES.dor;
  const idx = ((deg % 7) + 7) % 7;
  const oc = Math.floor(deg / 7) + oct;
  return ROOT * Math.pow(2, sc[idx] / 12 + oc);
}

// Motivos melódicos tradicionales de inspiración galaico-portuguesa (Cantigas, Alboradas, Muiñeiras)
// Cada nota: [grado, duración_en_corcheas, ornamento?]  (-99 = silencio)
const ALBORADA_PHRASES = [
  [[4, 2, 1], [5, 1], [4, 2, 1], [3, 1], [2, 2], [0, 1], [2, 3, 1]],
  [[4, 1], [5, 1], [6, 1], [7, 2, 1], [5, 1], [4, 2, 1], [3, 1], [2, 3]],
  [[0, 2], [2, 1], [3, 2, 1], [4, 1], [5, 2], [4, 1], [2, 2], [0, 1]],
  [[7, 2, 1], [6, 1], [5, 2], [4, 1], [3, 1], [2, 1], [1, 1], [0, 3, 1]],
];

const MUINEIRA_PHRASES = [
  [[0, 1], [2, 1], [4, 1], [5, 1, 1], [4, 1], [2, 1], [4, 2, 1], [2, 1], [0, 3]],
  [[4, 1, 1], [5, 1], [6, 1], [7, 1, 1], [5, 1], [4, 1], [5, 2, 1], [3, 1], [2, 3]],
  [[7, 1], [6, 1], [5, 1], [4, 1, 1], [3, 1], [2, 1], [3, 1], [4, 1], [2, 1], [0, 3]],
  [[2, 1], [4, 1], [5, 1], [4, 1, 1], [2, 1], [1, 1], [0, 2, 1], [-1, 1], [0, 3]],
];

const CANTIGA_PHRASES = [
  [[0, 2], [2, 2], [3, 2, 1], [4, 4], [3, 2], [2, 4]],
  [[4, 2, 1], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [0, 4]],
  [[7, 3, 1], [6, 1], [5, 2], [4, 4], [2, 2], [3, 2], [2, 2]],
  [[3, 2], [2, 2], [1, 2], [0, 2], [-1, 2], [0, 6]],
];

const ASEDIO_PHRASES = [
  [[0, 2], [1, 1], [0, 1], [3, 2, 1], [2, 1], [1, 1], [0, 2], [-1, 2]],
  [[4, 2, 1], [5, 1], [4, 1], [3, 2], [1, 2], [2, 1], [1, 1], [0, 2]],
  [[7, 2, 1], [5, 1], [4, 1], [3, 2, 1], [1, 2], [0, 4]],
];

export class GalicianMusic {
  constructor(audio) {
    this.a = audio;
    this.next = 0;
    this.bar = 0;
    this.mode = 'camino';
    this.duck = 1;
    this.droneNodes = null;
    this.droneGain = null;
    this.droneTarget = 0;
    this.plCache = new Map();
  }

  init() {
    const c = this.a.ctx;
    if (!c || this.out) return;
    this.out = c.createGain();
    this.out.gain.value = 1;
    this.out.connect(this.a.mus);
    this.next = c.currentTime + 0.35;
    this.buildDrone();
  }

  /** Bordón continuo de gaita galega (ronco en Re2 + ronqueta en Re3 + quinta suave en La2). */
  buildDrone() {
    const c = this.a.ctx;
    const bus = c.createGain();
    bus.gain.value = 0.0001;
    // Resonador de madera del ronco
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;
    lp.Q.value = 1.4;
    const peak = c.createBiquadFilter();
    peak.type = 'peaking';
    peak.frequency.value = 295;
    peak.Q.value = 2.5;
    peak.gain.value = 5;

    const oscs = [];
    for (const [f, g, type] of [
      [ROOT * 0.5, 0.42, 'sawtooth'],        // Ronco (Re2)
      [ROOT * 0.5015, 0.18, 'sawtooth'],     // Ligero batimiento orgánico
      [ROOT * 0.749, 0.16, 'triangle'],      // Quinta (La2)
      [ROOT, 0.22, 'sawtooth'],              // Ronqueta (Re3)
      [ROOT * 0.998, 0.1, 'sawtooth'],
    ]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const og = c.createGain();
      og.gain.value = g;
      o.connect(og).connect(lp);
      o.start();
      oscs.push(o);
    }
    // LFO sutil simulando la presión del fol (fuelle)
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.42;
    const lfoG = c.createGain();
    lfoG.gain.value = 18;
    lfo.connect(lfoG).connect(lp.frequency);
    lfo.start();

    lp.connect(peak).connect(bus).connect(this.out);
    this.droneGain = bus;
    this.droneNodes = { oscs, lfo, lp };
  }

  /** Atenuación suave (ducking) cuando hablan los personajes. */
  setDucking(speaking, dt) {
    this.duck = damp(this.duck, speaking ? 0.30 : 1.0, speaking ? 8 : 2.5, dt);
    if (this.out) this.out.gain.value = this.duck;
  }

  update(dt, env, speaking) {
    if (!this.a.ctx || this.a.ctx.state !== 'running') return;
    if (!this.out) this.init();
    const c = this.a.ctx, T = c.currentTime;
    this.setDucking(speaking, dt);

    const m = env.mode || 'camino';
    if (m !== this.mode) {
      this.mode = m;
      // Acorta el cambio si pasamos a combate o cinemática
      if (m === 'combate' || m === 'cinematica') this.next = Math.min(this.next, T + 0.25);
    }

    // Nivel del bordón continuo de gaita / zanfona según contexto
    const wantDrone =
      m === 'mercado' ? 0.085 :
      m === 'taberna' ? 0.105 :
      m === 'combate' ? 0.09 :
      m === 'cinematica' ? 0.075 :
      m === 'camino' ? (env.night > 0.5 ? 0.032 : 0.055) :
      0.0001; // iglesia usa coro, no bordón de gaita
    this.droneTarget = damp(this.droneTarget, wantDrone, 1.4, dt);
    if (this.droneGain) this.droneGain.gain.setTargetAtTime(Math.max(0.0001, this.droneTarget), T, 0.12);

    if (T > this.next - 0.35) this.scheduleBar(env);
  }

  /** Punteiro de gaita galega con formantes de caña doble y picado (nota de adorno). */
  gaitaNote(t, dur, freq, vol = 0.15, ornament = false) {
    const c = this.a.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'square';
    o1.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(freq * 1.002, t);

    // Picado / mordente tradicional gallego al inicio de la nota
    if (ornament && dur > 0.16) {
      const grace = freq * 1.122; // segunda mayor superior rápida
      o1.frequency.setValueAtTime(grace, t);
      o1.frequency.setValueAtTime(freq, t + 0.034);
      o2.frequency.setValueAtTime(grace * 1.002, t);
      o2.frequency.setValueAtTime(freq * 1.002, t + 0.034);
    }

    // Vibrato expresivo sutil
    const vib = c.createOscillator(), vibG = c.createGain();
    vib.frequency.value = 5.6;
    vibG.gain.value = freq * 0.006;
    vib.connect(vibG).connect(o1.frequency);

    const mix = c.createGain();
    const g1 = c.createGain(); g1.gain.value = 0.72;
    const g2 = c.createGain(); g2.gain.value = 0.28;
    o1.connect(g1).connect(mix);
    o2.connect(g2).connect(mix);

    // Formantes de lengüeta doble de madera de buxo (boj)
    const outG = c.createGain();
    outG.gain.setValueAtTime(0.0001, t);
    outG.gain.linearRampToValueAtTime(vol, t + 0.022);
    outG.gain.setValueAtTime(vol * 0.92, t + Math.max(0.03, dur - 0.035));
    outG.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    for (const [ff, q, gain] of [[760, 3.2, 0.85], [1680, 4.2, 0.75], [3050, 5.0, 0.32]]) {
      const f = c.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = ff; f.Q.value = q;
      const fg = c.createGain(); fg.gain.value = gain;
      mix.connect(f).connect(fg).connect(outG);
    }
    outG.connect(this.out);
    o1.start(t); o2.start(t); vib.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  }

  /** Zanfona (hurdy-gurdy): cuerda frotada + zumbido rítmico de trompeta opcional. */
  zanfonaNote(t, dur, freq, vol = 0.11, buzz = false) {
    const c = this.a.ctx;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, t);
    const f1 = c.createBiquadFilter();
    f1.type = 'bandpass'; f1.frequency.value = Math.min(2200, freq * 2.4); f1.Q.value = 2.6;
    const f2 = c.createBiquadFilter();
    f2.type = 'lowpass'; f2.frequency.value = 2400;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.06, dur - 0.06));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f1).connect(f2).connect(g).connect(this.out);
    o.start(t); o.stop(t + dur + 0.06);

    // Trompeta (puente móvil vibrante de la zanfona)
    if (buzz) {
      const b = c.createOscillator(), bp = c.createBiquadFilter(), bg = c.createGain();
      b.type = 'sawtooth'; b.frequency.value = ROOT;
      bp.type = 'bandpass'; bp.frequency.value = 1350; bp.Q.value = 3.5;
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(vol * 0.55, t + 0.012);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.11, dur));
      b.connect(bp).connect(bg).connect(this.out);
      b.start(t); b.stop(t + 0.14);
    }
  }

  /** Flauta dulce medieval / frauta galega de madeira. */
  fluteNote(t, dur, freq, vol = 0.09) {
    const c = this.a.ctx;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);
    const vib = c.createOscillator(), vg = c.createGain();
    vib.frequency.value = 4.8; vg.gain.value = freq * 0.0045;
    vib.connect(vg).connect(o.frequency);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.055);
    g.gain.setValueAtTime(vol * 0.82, t + Math.max(0.06, dur - 0.08));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t); vib.start(t);
    o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
    // Soplo suave en el ataque
    this.a.burst(this.out, t, 0.045, freq * 2.2, freq * 1.4, 2.2, vol * 0.22, 'bandpass', 0.01);
  }

  /** Pandeireta galega: golpe grave en parche + ferreñas metálicas. */
  pandeireta(t, accent = 1, jingleOnly = false) {
    if (!jingleOnly) {
      this.a.tone(this.out, t, 0.13, 155 + accent * 25, 0.14 * accent, 'sine', 78);
      this.a.burst(this.out, t, 0.035, 720, 260, 1.3, 0.08 * accent, 'lowpass');
    }
    // Ferreñas (sonajas metálicas)
    this.a.burst(this.out, t + 0.005, 0.075, 6800, 4800, 1.8, 0.055 * accent, 'highpass', 0.004);
  }

  /** Bombo y tamboril medieval / de guerra. */
  warDrum(t, accent = 1) {
    this.a.tone(this.out, t, 0.36, 86, 0.34 * accent, 'sine', 40);
    this.a.tone(this.out, t, 0.16, 145, 0.14 * accent, 'triangle', 72);
    this.a.burst(this.out, t, 0.055, 1100, 280, 1.0, 0.15 * accent, 'lowpass');
  }

  /** Arpa medieval / laúd / oud pulsado (Karplus-Strong). */
  pluck(t, freq, vol = 0.15) {
    this.a.pluck(this.out, t, freq, vol);
  }

  /** Coro mozárabe / gregoriano polifónico (organum de quintas y octavas). */
  choir(t, dur, freq, vol = 0.038) {
    this.a.choir(this.out, t, dur, freq, vol);
  }

  /** Cuerno de batalla grave. */
  warHorn(t, dur, freq, vol = 0.07) {
    const c = this.a.ctx;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = freq * 5.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.32);
    g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.35, dur - 0.45));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const k of [0.997, 1, 1.003]) {
      const o = c.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq * k * 0.985, t);
      o.frequency.linearRampToValueAtTime(freq * k, t + 0.25);
      o.connect(lp); o.start(t); o.stop(t + dur + 0.08);
    }
    lp.connect(g).connect(this.out);
  }

  /** Planifica el siguiente compás según el estado musical activo. */
  scheduleBar(env) {
    const t = this.next;
    const m = this.mode;
    const bar = this.bar++;

    // 1. BASÍLICA / IGLESIA: Canto mozárabe e hispánico + organum + campana lejana ocasional
    if (m === 'iglesia') {
      const chords = [[0, 4, 7], [-1, 3, 6], [2, 4, 9], [0, 4, 7], [3, 7, 10], [2, 6, 9], [1, 4, 8], [0, 4, 7]];
      const ch = chords[bar % chords.length];
      for (const deg of ch) this.choir(t, 5.6, hz(deg, 'dor', -1), 0.036);
      // Voz solista modal sobre el organum
      const cantus = [4, 5, 4, 3, 2, 3, 2, 0][bar % 8];
      if (bar % 2 === 0) this.choir(t + 0.4, 4.4, hz(cantus, 'dor', 0), 0.022);
      // Acorde de arpa arpegiado muy suave
      if (bar % 2 === 1) ch.forEach((d, i) => this.pluck(t + i * 0.38, hz(d, 'dor', 0), 0.075));
      this.next = t + 4.8;
      return;
    }

    // 2. COMBATE / ASEDIO: Tambores de guerra, cuernos, gaita de guerra y oud frigio
    if (m === 'combate') {
      const b = 0.235; // pulso rápido marcial (8 corcheas = 1.88s)
      const pattern = [1.0, 0, 0.55, 0.78, 0, 0.85, 0.45, 0.65];
      for (let i = 0; i < 8; i++) {
        if (pattern[i]) this.warDrum(t + i * b, pattern[i]);
        if (i % 2 === 1) this.pandeireta(t + i * b, 0.5, true);
      }
      const phrase = ASEDIO_PHRASES[bar % ASEDIO_PHRASES.length];
      let cur = 0;
      for (const [deg, len, orn] of phrase) {
        if (cur >= 8) break;
        const d = Math.min(len, 8 - cur) * b;
        if (deg > -50) {
          if (bar % 2 === 0) this.gaitaNote(t + cur * b, d * 0.94, hz(deg, 'phr', 1), 0.135, !!orn);
          else this.zanfonaNote(t + cur * b, d * 0.95, hz(deg, 'phr', 1), 0.13, true);
          this.pluck(t + cur * b, hz(deg, 'phr', 0), 0.16);
        }
        cur += len;
      }
      if (bar % 4 === 0) this.warHorn(t, b * 7.5, hz([0, 0, -1, 0][(bar >> 2) % 4], 'phr', -1), 0.085);
      this.next = t + b * 8;
      return;
    }

    // 3. TABERNA: Muiñeira galega festiva en 6/8 (gaita + pandeireta + zanfona + laúd)
    if (m === 'taberna') {
      const e = 0.195; // corchea de 6/8 vivo (12 corcheas = 2 compases de 6/8)
      // Ritmo tradicional de pandeireta en 6/8: TÚN-ti-ca TÚN-ti-ca
      for (let i = 0; i < 12; i++) {
        const beat = i % 6;
        if (beat === 0) this.pandeireta(t + i * e, 1.0, false);
        else if (beat === 3) this.pandeireta(t + i * e, 0.78, false);
        else if (beat === 2 || beat === 5) this.pandeireta(t + i * e, 0.55, true);
      }
      const phrase = MUINEIRA_PHRASES[bar % MUINEIRA_PHRASES.length];
      let cur = 0;
      for (const [deg, len, orn] of phrase) {
        if (cur >= 12) break;
        const d = len * e;
        if (deg > -50) {
          this.gaitaNote(t + cur * e, d * 0.92, hz(deg, 'mix', 1), 0.13, !!orn);
          if (cur % 3 === 0) this.pluck(t + cur * e, hz(deg - 7, 'mix', 1), 0.14);
        }
        cur += len;
      }
      // Bajo rítmico de laúd en 6/8
      for (let i = 0; i < 4; i++) this.pluck(t + i * 3 * e, hz(i % 2 === 0 ? 0 : 4, 'mix', 0), 0.13);
      this.next = t + 12 * e;
      return;
    }

    // 4. MERCADO / CIUDAD DE DÍA: Alborada galega alegre en 6/8 (alternando gaita, frauta y arpa para respirar)
    if (m === 'mercado') {
      const e = 0.24; // 6/8 elegante (12 corcheas = 2.88s)
      const sec = (bar >> 2) % 3; // 0: Gaita + pandeireta, 1: Frauta + arpa, 2: Gaita + zanfona
      for (let i = 0; i < 12; i++) {
        const beat = i % 6;
        if (beat === 0) this.pandeireta(t + i * e, sec === 1 ? 0.45 : 0.78, sec === 1);
        else if (beat === 3) this.pandeireta(t + i * e, 0.55, sec === 1);
        else if (beat === 5 && sec !== 1) this.pandeireta(t + i * e, 0.35, true);
      }
      const phrase = ALBORADA_PHRASES[bar % ALBORADA_PHRASES.length];
      let cur = 0;
      for (const [deg, len, orn] of phrase) {
        if (cur >= 12) break;
        const d = len * e;
        if (deg > -50) {
          if (sec === 0) this.gaitaNote(t + cur * e, d * 0.93, hz(deg, 'dor', 1), 0.115, !!orn);
          else if (sec === 1) this.fluteNote(t + cur * e, d * 0.95, hz(deg, 'dor', 1), 0.105);
          else this.zanfonaNote(t + cur * e, d * 0.95, hz(deg, 'dor', 1), 0.105, cur % 6 === 0);
        }
        cur += len;
      }
      // Arpegio de arpa medieval / laúd
      const bass = [0, 4, 2, 4];
      for (let i = 0; i < 4; i++) {
        this.pluck(t + i * 3 * e, hz(bass[i], 'dor', 0), 0.12);
        this.pluck(t + (i * 3 + 1.5) * e, hz(bass[i] + 4, 'dor', 0), 0.08);
      }
      this.next = t + 12 * e;
      return;
    }

    // 5. CINEMÁTICA: Tema épico y emotivo «A Campana de Airas» (coro + gaita noble + arpa)
    if (m === 'cinematica') {
      const e = 0.27;
      const chords = [[0, 4, 7], [2, 6, 9], [3, 7, 10], [0, 4, 7]];
      const ch = chords[bar % 4];
      for (const d of ch) this.choir(t, 12 * e + 0.5, hz(d, 'dor', -1), 0.032);
      const phrase = ALBORADA_PHRASES[bar % ALBORADA_PHRASES.length];
      let cur = 0;
      for (const [deg, len, orn] of phrase) {
        if (cur >= 12) break;
        const d = len * e;
        if (deg > -50) this.gaitaNote(t + cur * e, d * 0.96, hz(deg, 'dor', 1), 0.115, !!orn);
        cur += len;
      }
      for (let i = 0; i < 6; i++) this.pluck(t + i * 2 * e, hz(ch[i % 3], 'dor', 0), 0.11);
      if (bar % 2 === 0) this.warDrum(t, 0.45);
      this.next = t + 12 * e;
      return;
    }

    // 6. CAMINO / EXPLORACIÓN / NOCHE: Cantiga de Amigo lírica (zanfona, arpa, flauta, gaita suave)
    const night = env.night > 0.5;
    const e = night ? 0.34 : 0.27; // pulso pausado de cantiga (16 corcheas)
    const sec = (bar >> 2) % 4;
    // Silencios respiratorios en la naturaleza cada 4 frases
    if (sec === 3) {
      // Solo arpa suave y bordón lejano para dejar oír pájaros, viento y río
      for (let i = 0; i < 4; i++) if (R() < 0.7) this.pluck(t + i * 4 * e, hz([0, 4, 2, 0][i], 'dor', 0), 0.09);
      this.next = t + 16 * e;
      return;
    }
    const phrase = CANTIGA_PHRASES[bar % CANTIGA_PHRASES.length];
    let cur = 0;
    for (const [deg, len, orn] of phrase) {
      if (cur >= 16) break;
      const d = len * e;
      if (deg > -50) {
        if (night || sec === 1) this.fluteNote(t + cur * e, d * 0.95, hz(deg, 'dor', 1), 0.088);
        else if (sec === 0) this.zanfonaNote(t + cur * e, d * 0.96, hz(deg, 'dor', 1), 0.092, cur % 8 === 0);
        else this.gaitaNote(t + cur * e, d * 0.94, hz(deg, 'dor', 1), 0.085, !!orn);
      }
      cur += len;
    }
    // Acompañamiento de arpa galega en acordes abiertos (quintas y octavas medievales)
    const roots = [0, 2, 3, 0];
    const rDeg = roots[bar % 4];
    for (let i = 0; i < 8; i++) {
      if (i % 2 === 0 || R() < 0.55) {
        const arp = [rDeg, rDeg + 4, rDeg + 7, rDeg + 4][i % 4];
        this.pluck(t + i * 2 * e + R() * 0.01, hz(arp, 'dor', i % 4 === 0 ? -1 : 0), 0.11 + R() * 0.03);
      }
    }
    if (!night && sec === 2) {
      this.pandeireta(t, 0.42, false);
      this.pandeireta(t + 8 * e, 0.32, false);
    }
    this.next = t + 16 * e;
  }
}
