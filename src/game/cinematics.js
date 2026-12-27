// Director de cinemáticas 3D en tiempo real: planos suaves, profundidad de campo, narración con voz y subtítulos.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/util.js';
import { CITY_H, PLACES } from '../world/layout.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const stripHtml = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

export class Cinematics {
  constructor(game) {
    this.g = game;
    this.active = null;
  }

  get playing() {
    return !!this.active;
  }

  /**
   * Reproduce una cinemática 3D real.
   * @param {{ title?: string, subtitle?: string, shots: Array<object>, onEnd?: Function }} def
   */
  play(def) {
    if (!def?.shots?.length) { def?.onEnd?.(); return; }
    const g = this.g;
    if (this.active) this.stop(false);
    this.prevMode = g.mode;
    this.prevHour = g.hour;
    this.prevLock = g.timeLock;
    this.prevFov = g.cam.fov;
    g.cine = true;
    g.camHeld = true;
    g.mode = 'cine';
    g.ui.hudOn(false);
    g.ui.cineOn(true, def.title || '', def.subtitle || '');
    globalThis.document?.exitPointerLock?.();

    this.active = {
      def,
      idx: -1,
      t: 0,
      dur: 6,
      shot: null,
      done: def.onEnd || (() => {}),
      restoreHour: !!def.restoreHour,
    };
    this.nextShot();
  }

  nextShot() {
    const A = this.active;
    if (!A) return;
    const g = this.g;
    A.idx++;
    if (A.idx >= A.def.shots.length) {
      this.stop(true);
      return;
    }
    const s = A.def.shots[A.idx];
    A.shot = s;
    A.t = 0;
    const text = s.text || '';
    const clean = stripHtml(text);
    const words = clean ? clean.split(/\s+/).length : 0;
    A.dur = s.dur ?? clamp(4.2 + words * 0.36, 4.5, 13.5);
    if (s.hour !== undefined) g.hour = s.hour;
    if (s.ringBells) {
      g.world.ringBells(1.1);
      g.audio.play('campana', { x: -20, y: 24, z: -10 }, 2.6);
    }
    if (s.horn) g.audio.play('cuerno', { x: -20, y: 18, z: 120 }, 2.8);
    if (s.onStart) s.onStart(g);

    g.ui.cineLine(s.speakerName || '', text, A.idx + 1, A.def.shots.length);
    if (clean) {
      g.audio.say(clean, { id: s.speaker || 'narrador', fem: !!s.fem });
    } else {
      g.audio.stopVoices();
    }
    g.fadeK = Math.max(g.fadeK, 0.45);
    g.fadeTo = 0;
  }

  skip() {
    if (!this.active) return;
    this.stop(true);
  }

  stop(runCallback = true) {
    const A = this.active;
    if (!A) return;
    const g = this.g;
    this.active = null;
    g.audio.stopVoices();
    g.cine = false;
    g.camHeld = false;
    g.ui.cineOn(false);
    g.cam.fov = g.opt.fov || 68;
    g.cam.updateProjectionMatrix();
    if (A.restoreHour && this.prevHour !== undefined) g.hour = this.prevHour;
    const u = g.post?.mOut?.uniforms;
    if (u?.dof) u.dof.value = 0;
    if (runCallback) A.done();
  }

  update(dt) {
    const A = this.active;
    if (!A || !A.shot) return;
    const g = this.g, s = A.shot, C = g.cam;
    A.t += dt;
    const u = clamp(A.t / Math.max(0.5, A.dur));
    const e = s.linear ? u : u * u * (3 - 2 * u);

    if (s.orbit) {
      const [cx, cy, cz] = s.orbit.center;
      const a = lerp(s.orbit.a0, s.orbit.a1, e);
      const r = lerp(s.orbit.r0, s.orbit.r1 ?? s.orbit.r0, e);
      const y = lerp(s.orbit.y0, s.orbit.y1 ?? s.orbit.y0, e);
      C.position.set(cx + Math.sin(a) * r, y + Math.sin(A.t * 0.7) * 0.08, cz + Math.cos(a) * r);
      C.lookAt(cx, cy, cz);
    } else {
      const [ax, ay, az] = s.from, [bx, by, bz] = s.to;
      const [lx0, ly0, lz0] = s.lookFrom, [lx1, ly1, lz1] = s.lookTo ?? s.lookFrom;
      const sway = Math.sin(A.t * 0.65) * 0.06;
      C.position.set(lerp(ax, bx, e), lerp(ay, by, e) + sway, lerp(az, bz, e));
      C.lookAt(lerp(lx0, lx1, e), lerp(ly0, ly1, e), lerp(lz0, lz1, e));
    }

    const fov = lerp(s.fov0 ?? 46, s.fov1 ?? (s.fov0 ?? 44), e);
    if (Math.abs(C.fov - fov) > 0.02) {
      C.fov = fov;
      C.updateProjectionMatrix();
    }
    C.updateMatrixWorld(true);

    // Profundidad de campo cinematográfica (Bokeh DoF)
    const pu = g.post?.mOut?.uniforms;
    if (pu?.dof && pu?.focus) {
      pu.dof.value = s.dof ?? 0.36;
      const target = s.orbit ? V(...s.orbit.center) : V(...(s.lookTo ?? s.lookFrom));
      pu.focus.value = clamp(C.position.distanceTo(target), 2.5, 160);
    }

    // Transición suave al siguiente plano cuando termina duración + voz
    const fadeOut = smooth(A.dur - 0.55, A.dur, A.t);
    if (fadeOut > 0 && !g.audio.isSpeaking) {
      g.fadeTo = fadeOut * 0.65;
    } else {
      g.fadeTo = 0;
    }
    if (A.t >= A.dur && (!g.audio.isSpeaking || A.t >= A.dur + 2.8)) {
      this.nextShot();
    }
  }

  /* ===================== Cinemáticas de la historia ===================== */

  intro(prologoLines, onEnd) {
    const H = CITY_H;
    const T = this.g.world.terrain;
    const startY = T.heightAt(-46, 288);
    this.play({
      title: 'Compostela, 997',
      subtitle: 'La campana de Airas',
      restoreHour: true,
      shots: [
        {
          // Plano 1: Gran grúa aérea sobre Compostela al alba brumosa
          from: [-74, H + 34, 96], to: [-38, H + 21, 56],
          lookFrom: [0, H + 9, -6], lookTo: [0, H + 7, 10],
          fov0: 50, fov1: 44, hour: 7.4, dof: 0.22,
          text: prologoLines[0],
        },
        {
          // Plano 2: Vuelo cinematográfico por el gran mercado medieval rebosante de vida
          from: [-13, H + 6.2, 42], to: [12, H + 3.6, 14],
          lookFrom: [1, H + 2.2, 26], lookTo: [-2, H + 2.0, 26],
          fov0: 46, fov1: 42, hour: 9.2, dof: 0.45,
          text: prologoLines[1],
        },
        {
          // Plano 3: Contrapicado hacia la espadaña de la Basílica mientras tañen las campanas de Airas
          from: [-46, H + 4.5, -14], to: [-28, H + 11.5, -9],
          lookFrom: [-16, H + 15.5, -10], lookTo: [-16, H + 16.8, -10],
          fov0: 44, fov1: 38, hour: 8.4, dof: 0.4, ringBells: true,
          text: prologoLines[2],
        },
        {
          // Plano 4: Descenso por la calzada romana hacia Nuño mirando Compostela a lo lejos
          from: [-58, startY + 9.5, 310], to: [-47.5, startY + 2.3, 294],
          lookFrom: [-38, startY + 3.5, 250], lookTo: [-2, H + 10, 80],
          fov0: 48, fov1: 58, hour: 9.2, dof: 0.3,
          text: prologoLines[3],
        },
      ],
      onEnd,
    });
  }

  gateOpen(onEnd) {
    const H = CITY_H;
    this.play({
      title: 'Puerta de la Mámoa',
      subtitle: 'La ciudad del Apóstol',
      shots: [
        {
          from: [0.2, H + 2.6, 97], to: [0.1, H + 2.3, 74],
          lookFrom: [0, H + 3.8, 72], lookTo: [1, H + 3.2, 28],
          fov0: 46, fov1: 52, dof: 0.35, dur: 5.5,
          text: 'Las hojas de roble se abren despacio. Ante ti se extiende Compostela: piedra húmeda, pregones, gaitas y el bronce lejano de la basílica.',
        },
      ],
      onEnd,
    });
  }

  exodus(onEnd) {
    const H = CITY_H;
    this.play({
      title: 'El Éxodo',
      subtitle: 'Puerta del Camino · Noche',
      shots: [
        {
          from: [-10, H + 5.2, 40], to: [8, H + 4.4, 15],
          lookFrom: [1, H + 1.8, 26], lookTo: [0, H + 2.2, 24],
          fov0: 44, fov1: 40, hour: 20.8, dof: 0.42,
          text: 'Salen de noche, por la Puerta del Camino. Primero los enfermos; luego los niños, las vacas y el pan.',
        },
        {
          from: [76, H + 4.5, -18], to: [104, H + 6.5, -10],
          lookFrom: [94, H + 3.2, -12], lookTo: [120, H + 2.5, -14],
          fov0: 42, fov1: 46, hour: 21.2, dof: 0.38,
          text: 'El obispo va a pie, entre dos mulas que cargan un cofre pequeño. Nadie canta. Alguien ha envuelto las ruedas en trapos.',
        },
        {
          from: [-44, H + 7.5, -24], to: [-28, H + 5.2, -10],
          lookFrom: [-14, H + 12.5, -10], lookTo: [-16, H + 9.5, -10],
          fov0: 46, fov1: 42, hour: 21.5, dof: 0.35,
          text: 'Cuando el último carro dobla la curva, Compostela se queda con veinte hombres, un viejo y un campanero.',
        },
      ],
      onEnd,
    });
  }

  siegeReveal(onEnd) {
    const H = CITY_H;
    const [mx, mz] = PLACES.mamoa;
    const my = this.g.world.terrain.heightAt(mx, mz);
    this.play({
      title: 'La noche de las campanas',
      subtitle: 'Tres hogueras en A Mámoa',
      shots: [
        {
          from: [-14, H + 8.6, 80], to: [10, H + 8.4, 80],
          lookFrom: [mx, my + 2.5, mz], lookTo: [mx, my + 3.5, mz],
          fov0: 42, fov1: 34, hour: 22.6, dof: 0.32, horn: true, dur: 6.2,
          text: 'Tres hogueras arden sobre el túmulo de A Mámoa. El cielo del sur se tiñe de brasa y los cuernos de Córdoba retumban contra el granito.',
        },
        {
          from: [-28, H + 6.5, -18], to: [-18, H + 14.5, -12],
          lookFrom: [-16, H + 15.5, -10], lookTo: [-16, H + 16.5, -10],
          fov0: 44, fov1: 40, hour: 22.6, dof: 0.4, dur: 5.2,
          text: 'La campana de tu padre espera en lo alto de la espadaña. Corre a la basílica y toca a rebato.',
        },
      ],
      onEnd,
    });
  }

  almanzorArrival(onEnd) {
    const [bx, bz] = PLACES.basilica;
    const H = CITY_H;
    this.play({
      title: 'Al-Mansur',
      subtitle: 'Octavo día en la basílica',
      shots: [
        {
          from: [bx - 13, H + 4.8, bz - 2.6], to: [bx + 3.2, H + 2.4, bz - 1.2],
          lookFrom: [bx + 11, H + 1.8, bz], lookTo: [bx + 6.4, H + 1.7, bz + 0.6],
          fov0: 44, fov1: 38, hour: 16.3, dof: 0.45, dur: 6.0,
          text: 'Cascos en el atrio. Voces en árabe. Luego, solo unos pasos firmes resonando sobre las losas de la basílica.',
        },
      ],
      onEnd,
    });
  }

  duelIntro(onEnd) {
    const H = CITY_H;
    this.play({
      title: 'Juicio de acero',
      subtitle: 'Ante el háyib de Córdoba',
      shots: [
        {
          orbit: { center: [-25, H + 1.4, -14], r0: 9.2, r1: 7.4, y0: H + 3.6, y1: H + 2.1, a0: -0.9, a1: 0.85 },
          fov0: 44, fov1: 38, dof: 0.48, dur: 5.8,
          text: 'La plaza está llena y en silencio. Los guerreros de Córdoba cierran el círculo mientras el caíd Suhayl desenvaina su jineta.',
        },
      ],
      onEnd,
    });
  }

  epilogueCine(lines, onEnd) {
    const H = CITY_H;
    const presets = [
      { from: [-42, H + 11, -18], to: [-28, H + 16, -6], lookFrom: [-8, H + 10, -10], lookTo: [0, H + 8, -10], hour: 18.8 },
      { from: [-10, H + 8, 44], to: [12, H + 12, 18], lookFrom: [1, H + 3, 24], lookTo: [0, H + 5, 16], hour: 19.3 },
      { from: [6, H + 10, 96], to: [0, H + 18, 124], lookFrom: [0, H + 8, 60], lookTo: [0, H + 9, 20], hour: 19.8 },
      { from: [-54, H + 24, 62], to: [-82, H + 38, 110], lookFrom: [0, H + 10, -6], lookTo: [0, H + 8, 0], hour: 20.2 },
    ];
    const shots = lines.map((text, i) => {
      const p = presets[i % presets.length];
      return { ...p, fov0: 46, fov1: 42, dof: 0.25, ringBells: i === lines.length - 1, text };
    });
    this.play({
      title: 'Compostela, 997',
      subtitle: 'Epílogo',
      shots,
      onEnd,
    });
  }
}
