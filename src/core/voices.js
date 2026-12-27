// Sistema de voces de personajes: perfiles por personaje, síntesis en español/gallego, lip-sync y pregones ambientales.
import { clamp, damp } from './util.js';

/** Perfiles vocales de los personajes principales y arquetipos. */
export const VOICE_PROFILES = {
  narrador: { fem: false, pitch: 0.78, rate: 0.90, timbre: 112 },
  nuno:     { fem: false, pitch: 1.03, rate: 1.03, timbre: 145 },
  mezonzo:  { fem: false, pitch: 0.74, rate: 0.88, timbre: 108 },
  ordono:   { fem: false, pitch: 0.69, rate: 0.96, timbre: 102 },
  bermudo:  { fem: false, pitch: 0.78, rate: 0.99, timbre: 116 },
  gonzalo:  { fem: false, pitch: 0.96, rate: 1.05, timbre: 140 },
  almanzor: { fem: false, pitch: 0.66, rate: 0.85, timbre: 96  },
  suhayl:   { fem: false, pitch: 0.76, rate: 0.98, timbre: 114 },
  martino:  { fem: false, pitch: 0.86, rate: 0.83, timbre: 126 },
  lope:     { fem: false, pitch: 0.88, rate: 1.00, timbre: 128 },
  vimara:   { fem: false, pitch: 0.92, rate: 1.04, timbre: 134 },
  breixo:   { fem: false, pitch: 0.84, rate: 1.06, timbre: 124 },
  paio:     { fem: false, pitch: 0.79, rate: 0.91, timbre: 115 },
  guilhem:  { fem: false, pitch: 0.93, rate: 0.95, timbre: 132 },
  xan:      { fem: false, pitch: 1.08, rate: 1.12, timbre: 155 },
  ero:      { fem: false, pitch: 0.90, rate: 0.94, timbre: 130 },
  ramiro:   { fem: false, pitch: 0.85, rate: 0.93, timbre: 122 },
  aldonza:  { fem: true,  pitch: 1.04, rate: 1.04, timbre: 230 },
  tegra:    { fem: true,  pitch: 0.91, rate: 0.99, timbre: 205 },
  xoana:    { fem: true,  pitch: 0.80, rate: 0.84, timbre: 185 },
  elvira:   { fem: true,  pitch: 1.15, rate: 1.04, timbre: 255 },
  sabela:   { fem: true,  pitch: 1.10, rate: 1.06, timbre: 245 },
  breogan:  { fem: false, pitch: 0.80, rate: 0.90, timbre: 118 },
};

/** Pregones y murmullos de ciudad que se escuchan al pasear por Compostela. */
export const BARKS = {
  mercado: [
    '¡Empanada quente de congrio! ¡Recén saída do forno!',
    '¡Pan de centeo e queixo de tetilla! ¡Bo e barato!',
    '¡Paños de Flandes e lá da terra! ¡Achégate, bo home!',
    '¡Herbas de San Xoán e bálsamo de caléndula!',
    '¡Viño do Ulla! ¡A dous diñeiros a xerra!',
    '¡Conchas de vieira para o camiño! ¡Que o Apóstolo vos garde!',
    'Dicen que Almanzor xa pasou o Miño… Deus nos ampare.',
    'Vinde ver as mazás da ribeira do Sar!',
  ],
  peregrino: [
    '¡Ultreia! ¡Et suseia! ¡Deus adiuva nos!',
    'Por fin Compostela… cen leguas a pé desde Tolosa.',
    'O Apóstolo acolle a todos, pobres e señores.',
    'Que ben soa a campana grande desde a calzada.',
  ],
  guardia: [
    '¡Paso libre, cidadán! Non bloquees a calzada.',
    'Ollos abertos na muralla. Esta noite non se dorme.',
    'Se ves fume cara a A Mámoa, avisa ao capitán Ordoño.',
    'Todo en calma na porta… de momento.',
  ],
  taberna: [
    '¡Outra xerra de viño do Ulla, Aldonza!',
    '¡A túa saúde, camarada! ¡E que rebenten os de Córdoba!',
    '¡Toca outra muiñeira, gaiteiro, que a noite é nova!',
    'Xógovos cinco moedas aos dados.',
  ],
  iglesia: [
    'Dominus vobiscum… pax huic domui.',
    'Salve Regina, Mater misericordiae…',
    'O señor bispo non saíu da basílica desde o alba.',
    'Que o Apóstolo Santiago garde estas pedras e aos seus fillos.',
  ],
  aldea: [
    'O río Sar baixa moi baixo este agosto… mal sinal para o muíño.',
    'Viches o fume polo sur? Iso non é lume de rastroxo.',
    'Se Paio manda xuntar os carros, haberá que marchar cara á serra.',
    'Traio centeo fresco e castañas do val para o mercado.',
  ],
  combate: [
    '¡Por Santiago e por Galicia!',
    '¡Non pasarán a porta!',
    '¡Firmes os escudos! ¡Á brecha!',
    '¡Aguantade a muralla polos carros que marchan!',
  ],
};

const clean = (t) => String(t || '').replace(/<[^>]+>|\*/g, '').replace(/\s+/g, ' ').trim();

export class VoiceEngine {
  constructor(audio) {
    this.a = audio;
    this.enabled = true;
    this.speaking = false;
    this.mouth = 0;
    this.mouthTarget = 0;
    this.pulseT = 0;
    this.voices = [];
    this.token = 0;
    this.onDone = null;
    this.refreshVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this.refreshVoices());
    }
  }

  refreshVoices() {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const all = window.speechSynthesis.getVoices() || [];
    this.voices = all.filter((v) => /^(es|gl)/i.test(v.lang));
  }

  pickVoice(fem, seed = 0) {
    if (!this.voices.length) this.refreshVoices();
    if (!this.voices.length) return null;
    const femRe = /helena|laura|elvira|m[oó]nica|paulina|sabina|luc[ií]a|conchita|paloma|carmen|female|woman/i;
    const maleRe = /pablo|alvaro|[áa]lvaro|jorge|diego|raul|ra[uú]l|enrique|carlos|miguel|tomas|male|man/i;
    const pool = this.voices.filter((v) => (fem ? femRe.test(v.name) : maleRe.test(v.name)));
    const list = pool.length ? pool : this.voices;
    return list[Math.abs(seed) % list.length];
  }

  profile(id, fem = false) {
    if (id && VOICE_PROFILES[id]) return VOICE_PROFILES[id];
    // Genera variación determinista para los más de 100 vecinos, peregrinos y guardias
    let h = 0;
    for (let i = 0; i < (id || '').length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    const v = ((Math.abs(h) % 100) / 100 - 0.5) * 0.22;
    return {
      fem: !!fem,
      pitch: clamp((fem ? 1.08 : 0.86) + v, 0.65, 1.32),
      rate: clamp(0.98 + v * 0.35, 0.84, 1.15),
      timbre: (fem ? 235 : 122) + v * 45,
      seed: Math.abs(h),
    };
  }

  /** Pronuncia una línea de diálogo o narración con perfil de personaje y sincronización labial. */
  speak(text, { id = 'narrador', fem = false, volume = 1, onEnd = null, interrupt = true } = {}) {
    const txt = clean(text);
    if (!txt || !this.enabled) {
      this.speaking = false;
      onEnd?.();
      return;
    }
    const p = this.profile(id, fem);
    const tok = ++this.token;
    if (interrupt) this.stop(false);
    this.speaking = true;
    this.onDone = onEnd;
    this.pulseT = Math.max(1.2, txt.length * 0.055);

    const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    if (synth) {
      try {
        const u = new SpeechSynthesisUtterance(txt);
        const v = this.pickVoice(p.fem, p.seed ?? id.length);
        if (v) u.voice = v;
        u.lang = v?.lang || 'es-ES';
        u.pitch = p.pitch;
        u.rate = p.rate;
        u.volume = clamp((this.a.vol?.master ?? 0.8) * volume, 0, 1);
        u.onboundary = () => {
          if (this.token !== tok) return;
          this.mouthTarget = 0.65 + Math.random() * 0.35;
        };
        u.onstart = () => {
          if (this.token !== tok) return;
          this.speaking = true;
        };
        const finish = () => {
          if (this.token !== tok) return;
          this.speaking = false;
          this.mouthTarget = 0;
          this.pulseT = 0;
          const cb = this.onDone; this.onDone = null;
          cb?.();
        };
        u.onend = finish;
        u.onerror = () => {
          // Si falla speechSynthesis, reproduce cadencia vocal medieval por formantes
          if (this.token === tok) this.fallbackCadence(txt, p, null, 0.32);
          finish();
        };
        synth.speak(u);
        return;
      } catch {
        // continúa al fallback procedural
      }
    }
    this.fallbackCadence(txt, p, null, 0.32);
  }

  /** Pregón o frase ambiental espacializada (sin interrumpir diálogos ni cinemáticas). Devuelve el texto elegido. */
  bark(catOrText, posOrOpts = null, maybeOpts = null) {
    if (!this.enabled || this.speaking) return null;
    const pool = BARKS[catOrText];
    const line = pool ? pool[Math.floor(Math.random() * pool.length)] : clean(catOrText);
    if (!line) return null;
    const opts = maybeOpts || (posOrOpts && ('id' in posOrOpts || 'fem' in posOrOpts || 'pos' in posOrOpts) ? posOrOpts : {});
    const pos = opts.pos ?? (posOrOpts && 'x' in posOrOpts ? posOrOpts : null);
    const p = this.profile(opts.id || 'v0', !!opts.fem);
    if (this.a?.ctx && this.a.ctx.state === 'running') {
      const o = this.a.out(pos, 0.2, 13, 0.2);
      if (o) this.fallbackCadence(line.slice(0, 30), p, o, 0.9);
    }
    return line;
  }

  /** Síntesis prosódica por formantes cuando no hay motor TTS disponible o para voces lejanas. */
  fallbackCadence(text, p, outNode, vol = 0.28) {
    const c = this.a.ctx;
    if (!c || c.state !== 'running') return;
    const o = outNode || this.a.out(null, vol, 1, 0.18);
    if (!o) return;
    const syls = Math.min(10, Math.max(3, Math.floor(text.length / 7)));
    let t = c.currentTime + 0.01;
    const vows = 'aeo';
    for (let i = 0; i < syls; i++) {
      const d = 0.075 + Math.random() * 0.07;
      const f0 = p.timbre * (0.9 + Math.random() * 0.22);
      const f1 = f0 * (i === syls - 1 ? 0.84 : 0.94 + Math.random() * 0.14);
      this.a.voice(o, t, d, f0, f1, vows[(i + text.charCodeAt(i % text.length)) % 3]);
      t += d + 0.035;
    }
  }

  stop(resetToken = true) {
    if (resetToken) this.token++;
    this.speaking = false;
    this.mouthTarget = 0;
    this.pulseT = 0;
    this.onDone = null;
    try { window.speechSynthesis?.cancel?.(); } catch {}
  }

  /** Actualiza la apertura labial suave cada fotograma (0..1). */
  update(dt) {
    if (this.speaking) {
      this.pulseT = Math.max(0, this.pulseT - dt);
      const wave = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() * 0.015) * Math.cos(performance.now() * 0.0085));
      this.mouthTarget = damp(this.mouthTarget, wave, 14, dt);
      if (typeof window !== 'undefined' && window.speechSynthesis && !window.speechSynthesis.speaking && this.pulseT <= 0) {
        this.speaking = false;
        this.mouthTarget = 0;
      }
    } else {
      this.mouthTarget = 0;
    }
    this.mouth = damp(this.mouth, this.mouthTarget, 20, dt);
  }
}
