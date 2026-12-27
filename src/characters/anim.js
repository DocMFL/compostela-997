// Animación procedural: cada fotograma se calcula una pose objetivo y los huesos se amortiguan hacia ella.
import { damp, clamp, lerp, smooth } from '../core/util.js';
import { BONES } from './human.js';

const KEYS = BONES.filter((b) => !['lid', 'jaw', 'eyeR', 'eyeL', 'clavR', 'clavL'].includes(b));
/** Guardias por dirección de ataque: 0 arriba, 1 derecha, 2 abajo (estocada), 3 izquierda. */
const GUARD = [
  { armR: [-2.0, 0, -0.45], foreR: [-1.25, 0, 0], handR: [0.1, 0, 0], chest: [0, -0.18, 0] },
  { armR: [-0.75, 0, -1.05], foreR: [-1.3, 0, 0], handR: [0.2, 0, -0.2], chest: [0, -0.42, 0] },
  { armR: [0.45, 0, -0.25], foreR: [-1.5, 0, 0], handR: [1.0, 0, 0], chest: [0, -0.32, 0] },
  { armR: [-1.0, 0, 0.75], foreR: [-1.35, 0, 0.2], handR: [0.1, 0, 0.6], chest: [0, 0.42, 0] },
];
const WIND = [
  { armR: [-2.7, 0, -0.3], foreR: [-1.35, 0, 0], handR: [-0.2, 0, 0], chest: [-0.18, -0.25, 0], spine: [-0.1, 0, 0] },
  { armR: [-0.9, 0, -1.65], foreR: [-1.35, 0, 0], handR: [0.1, 0, -0.5], chest: [0, -0.85, 0], spine: [0, -0.2, 0] },
  { armR: [0.95, 0, -0.35], foreR: [-1.75, 0, 0], handR: [0.85, 0, 0], chest: [0, -0.65, 0], spine: [0.05, -0.15, 0] },
  { armR: [-1.35, 0, 1.15], foreR: [-1.6, 0, 0.3], handR: [0.1, 0, 0.8], chest: [0, 0.8, 0], spine: [0, 0.2, 0] },
];
const HIT = [
  { armR: [-0.75, 0, 0.1], foreR: [-0.2, 0, 0], handR: [0.75, 0, 0], chest: [0.35, 0.25, 0], spine: [0.22, 0, 0] },
  { armR: [-1.35, 0, 0.75], foreR: [-0.3, 0, 0], handR: [1.25, 0, 0.7], chest: [0.05, 0.75, 0], spine: [0.08, 0.2, 0] },
  { armR: [-1.5, 0, 0.05], foreR: [-0.08, 0, 0], handR: [1.55, 0, 0], chest: [0.12, 0.45, 0], spine: [0.15, 0.15, 0] },
  { armR: [-1.25, 0, -1.0], foreR: [-0.2, 0, 0], handR: [1.25, 0, -0.7], chest: [0.05, -0.6, 0], spine: [0.08, -0.15, 0] },
];

export class Anim {
  constructor(body, seed = 0) {
    this.b = body.bones; this.body = body; this.cur = Object.fromEntries(KEYS.map((k) => [k, [0, 0, 0]])); this.y = 0; this.ph = seed * 7; this.t = seed * 13; this.speed = 0; this.act = 'idle'; this.talk = 0; this.mouth = 0; this.dead = 0; this.hit = 0; this.hitDir = 1; this.combat = false; this.dir = 0; this.phase = null; this.block = 0; this.blink = 2 + seed; this.lookY = 0; this.lookX = 0; this.jaw = 0; this.carry = null; this.lie = 0; this.bow = 0; this.step = null; this.fall = seed % 1 > 0.5 ? 1 : -1; this.first = true;
  }
  update(dt) {
    const P = {}, set = (k, x, y = 0, z = 0) => { P[k] = [x, y, z]; }, addv = (k, x, y = 0, z = 0) => { const q = (P[k] ??= [0, 0, 0]); q[0] += x; q[1] += y; q[2] += z; }; const put = (o) => { for (const k in o) P[k] = [...o[k]]; };
    this.t += dt; const t = this.t, v = this.speed, m = smooth(0.05, 0.9, Math.abs(v)), run = smooth(2.0, 4.0, Math.abs(v)), old = this.ph; this.ph += dt * (v >= 0 ? 1 : -1) * (Math.abs(v) > 0.05 ? lerp(5.2, 9.6, run) * lerp(0.75, 1, Math.min(1, Math.abs(v) / 1.35)) : 0); const s = Math.sin(this.ph), c = Math.cos(this.ph); let rate = 13, y = 0;
    if (this.step && Math.floor(old / Math.PI) !== Math.floor(this.ph / Math.PI) && m > 0.3) this.step();
    // base: respiración y manos relajadas
    const br = Math.sin(t * 1.5) * 0.018; set('armR', 0.04, 0, -0.1 - br); set('armL', 0.04, 0, 0.1 + br); set('foreR', -0.22, 0, 0); set('foreL', -0.22, 0, 0); set('chest', br * 0.8, Math.sin(t * 0.37) * 0.03, 0); set('spine', 0.02); set('head', -br, 0, 0); set('hips', 0, 0, 0);
    if (m > 0.01) { // ciclo de marcha
      const A = lerp(0.46, 0.86, run) * m; set('legR', -s * A - run * 0.12, 0, 0); set('legL', s * A - run * 0.12, 0, 0); set('shinR', (0.12 + Math.max(0, c) * lerp(0.85, 1.65, run)) * m); set('shinL', (0.12 + Math.max(0, -c) * lerp(0.85, 1.65, run)) * m); set('footR', (s * 0.2 - Math.max(0, c) * 0.1) * m); set('footL', (-s * 0.2 - Math.max(0, -c) * 0.1) * m);
      set('armR', s * A * 0.75, 0, -0.1); set('armL', -s * A * 0.75, 0, 0.1); set('foreR', -0.25 - run * 1.1 - Math.max(0, -s) * 0.3 * m); set('foreL', -0.25 - run * 1.1 - Math.max(0, s) * 0.3 * m); set('spine', 0.03 + run * 0.16, 0, 0); set('chest', 0, s * 0.13 * m, 0); set('hips', 0, -s * 0.09 * m, c * 0.02); y = (Math.abs(c) * 0.035 - 0.03) * m * (1 + run * 0.5);
    }
    if (this.dead) { this.dead += dt; const f = Math.min(1, this.dead * 1.7), e = f * f; put({ legR: [0.25, 0, -0.12], legL: [-0.35, 0, 0.18], shinR: [0.35, 0, 0], shinL: [0.8, 0, 0], armR: [-0.4, 0, -1.25], armL: [-0.2, 0, 0.9], foreR: [-0.7, 0, 0], foreL: [-0.5, 0, 0], head: [0.1, 0.55, 0.15], chest: [0, 0.1, 0], spine: [0.05, 0, 0] }); this.lie = -this.fall * e; y = lerp(0, this.fall > 0 ? 0.15 : 0.15, e); rate = 7; }
    else if (this.combat) {
      const G = GUARD[this.dir]; put(G); set('armL', -0.75, 0, 0.35); set('foreL', -1.35, 0, 0); if (m < 0.3) { set('legR', 0.28, 0, -0.1); set('legL', -0.38, 0, 0.12); set('shinR', 0.42); set('shinL', 0.5); set('footL', -0.1); set('footR', -0.3, -0.3); } y -= 0.055; addv('head', 0.02, -(P.chest?.[1] || 0) * 0.8); addv('spine', 0.08); rate = 11;
      if (this.block) { put({ armR: [-1.25, 0, 0.35], foreR: [-1.15, 0, 0.35], handR: [0.1, 0, 0.75], chest: [0, 0.12, 0] }); set('armL', -1.35, 0, 0.25); set('foreL', -1.05, 0, -0.5); rate = 19; }
      if (this.phase === 'wind') { put(WIND[this.dir]); rate = 12; y -= 0.02; } else if (this.phase === 'strike') { put(HIT[this.dir]); addv('legL', -0.25); addv('shinL', 0.1); rate = 26; y -= 0.05; } else if (this.phase === 'recover') { put(HIT[this.dir]); rate = 8; }
      if (this.bow) { put({ armL: [-1.5, 0, 0.35], foreL: [-0.06, 0, 0], handL: [0, 0, 0], armR: [-1.45, 0, -0.55 - this.bow * 0.5], foreR: [-0.9 - this.bow * 1.35, 0, 0], chest: [0, -0.75, 0], head: [0, 0.65, 0] }); rate = 9; }
    } else this.activity(this.act, t, set, addv, put, m, (q) => { y = q; });
    if (this.hit > 0) { this.hit -= dt; const k = clamp(this.hit * 4); addv('chest', -0.3 * k, this.hitDir * 0.5 * k); addv('head', -0.25 * k, 0, this.hitDir * 0.2 * k); rate = 20; }
    if ((this.talk > 0 || this.mouth > 0.01) && !this.dead) {
      const e = Math.max(0, Math.sin(t * 1.9)) * Math.sin(t * 0.83);
      addv('armR', -0.52 * Math.max(0, e), 0, -0.14 * e); addv('foreR', -0.95 * Math.max(0, e), 0, 0.22 * e);
      addv('armL', -0.32 * Math.max(0, -e)); addv('foreL', -0.8 * Math.max(0, -e));
      addv('head', Math.sin(t * 2.5) * 0.04, Math.sin(t * 1.25) * 0.065);
      const jawTarget = this.mouth > 0.01 ? clamp(this.mouth * 0.22, 0.01, 0.2) : (0.02 + 0.13 * Math.abs(Math.sin(t * 9.3) * Math.sin(t * 5.1 + 1)));
      this.jaw = damp(this.jaw, jawTarget, 26, dt);
    } else this.jaw = damp(this.jaw, 0, 12, dt);
    if (!this.dead) { addv('head', this.lookX * 0.65, this.lookY * 0.6); addv('neck', this.lookX * 0.3, this.lookY * 0.3); }
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4; const lid = this.dead || this.act === 'dormir' ? 1 : this.blink < 0 ? 1 : this.act === 'rezar' ? 0.8 : 0.06;
    const f = this.first ? 1 : 1 - Math.exp(-rate * dt); for (const k of KEYS) { const q = this.cur[k], T = P[k] || [0, 0, 0]; for (let i = 0; i < 3; i++) q[i] += (T[i] - q[i]) * f; this.b[k].rotation.set(q[0], q[1], q[2]); }
    this.b.lid.rotation.x = lid * 0.36; this.sac = (this.sac ?? 0) - dt; if (this.sac < 0) { this.sac = 0.4 + Math.random() * 2.2; this.ex = (Math.random() - 0.5) * 0.16; this.ey = (Math.random() - 0.5) * 0.08; } const ex = clamp(this.lookY * 0.25 + (this.ex || 0), -0.4, 0.4), ey = clamp(this.lookX * 0.2 + (this.ey || 0), -0.25, 0.25); this.b.eyeR.rotation.set(ey, ex, 0); this.b.eyeL.rotation.set(ey, ex, 0);
    for (const [cl, ar, sg] of [['clavR', 'armR', -1], ['clavL', 'armL', 1]]) { const a = this.cur[ar], up = clamp((-a[0] - 0.7) * 0.22, 0, 0.42), ab = clamp(a[2] * sg, -0.4, 1.8); this.b[cl].rotation.set(0, sg * -clamp(-a[0], 0, 1.4) * 0.12, sg * (up + ab * 0.16)); }
     this.b.jaw.rotation.x = this.jaw; this.y = this.first ? y : damp(this.y, y, 14, dt); this.b.hips.position.y = this.body.hipY + (this.lie ? 0 : this.y); this.first = false;
    const mesh = this.body.mesh; mesh.rotation.x = this.lie * Math.PI * 0.5; mesh.position.y = this.lie ? (this.dead ? this.y : this.lieY || 0) : 0; if (this.dead) mesh.position.z = 0;
  }
  activity(a, t, set, addv, put, m, Y) {
    if (a !== 'dormir') this.lie = 0; if (m > 0.4) return;
    switch (a) {
      case 'sentado': set('legR', -1.5, 0, -0.12); set('legL', -1.45, 0, 0.14); set('shinR', 1.45); set('shinL', 1.35); set('foreR', -1.0, 0, 0.25); set('foreL', -1.0, 0, -0.25); set('armR', -0.35, 0, -0.08); set('armL', -0.35, 0, 0.08); set('spine', 0.12); Y(-0.4); break;
      case 'beber': this.activity('sentado', t, set, addv, put, m, Y); { const k = smooth(0.55, 0.95, Math.sin(t * 0.55)); set('armR', -0.4 - k * 0.9, 0, -0.1); set('foreR', -1.05 - k * 1.05, 0, 0.25); addv('head', -0.2 * k); } break;
      case 'dormir': this.lie = -1; put({ legR: [0, 0, -0.03], legL: [-0.06, 0, 0.04], shinL: [0.1, 0, 0], armR: [-0.12, 0, -0.1], armL: [-0.45, 0, 0.1], foreL: [-1.3, 0, -0.5], head: [0.1, 0.3, 0] }); break;
      case 'rezar': set('legR', 0.05); set('legL', 0.05); set('shinR', 1.55); set('shinL', 1.55); set('footR', 0.7); set('footL', 0.7); set('armR', -0.75, 0, 0.12); set('armL', -0.75, 0, -0.12); set('foreR', -1.5, 0, 0.42); set('foreL', -1.5, 0, -0.42); set('head', 0.38); set('spine', 0.1); Y(-0.41); break;
      case 'martillar': { const k = Math.pow(Math.max(0, Math.sin(t * 4.2)), 1.5); set('armR', -0.65 - k * 1.25, 0, -0.15); set('foreR', -0.75 - k * 0.8); set('handR', 0.5 - k * 0.4); set('armL', -0.7, 0, 0.1); set('foreL', -0.65); set('spine', 0.26 - k * 0.12); set('head', 0.22); set('legL', -0.2); set('legR', 0.18); break; }
      case 'barrer': { const k = Math.sin(t * 2.2); set('armR', -0.75, 0, 0.1 + k * 0.2); set('foreR', -0.7); set('armL', -0.6, 0, -0.1 + k * 0.2); set('foreL', -0.95); set('chest', 0.15, k * 0.3); set('spine', 0.15); set('handR', 1.9); break; }
      case 'guardia': set('armR', -0.5, 0, -0.16); set('foreR', -1.05, 0, 0); set('handR', 0, 0, 0); set('armL', 0.05, 0, 0.2); set('foreL', -0.5, 0, -0.3); set('legR', 0, 0, -0.06); set('legL', 0, 0, 0.06); set('head', 0, Math.sin(t * 0.3) * 0.3); break;
      case 'cruzado': set('armR', -0.55, 0, 0.12); set('armL', -0.5, 0, -0.12); set('foreR', -1.35, 0, 0.95); set('foreL', -1.5, 0, -0.95); set('legR', 0, 0, -0.05); set('legL', -0.06, 0, 0.07); break;
      case 'miedo': { const k = Math.sin(t * 17) * 0.02; set('legR', -1.5); set('legL', -1.4); set('shinR', 2.1); set('shinL', 2.0); set('armR', -2.1, 0, 0.35 + k); set('armL', -2.1, 0, -0.35 - k); set('foreR', -1.7); set('foreL', -1.7); set('spine', 0.55); set('head', 0.45); Y(-0.55); break; }
      case 'trabajar': { const k = Math.sin(t * 3); set('armR', -0.75 + k * 0.15, 0, 0); set('armL', -0.75 - k * 0.15, 0, 0); set('foreR', -0.75 + k * 0.2, 0, 0.2); set('foreL', -0.75 - k * 0.2, 0, -0.2); set('spine', 0.22); set('head', 0.25); break; }
      case 'herido': set('legR', -1.35, 0, -0.2); set('legL', -0.5, 0, 0.2); set('shinR', 1.5); set('shinL', 0.4); set('armR', -0.5, 0, 0.25); set('foreR', -1.5, 0, 0.5); set('armL', 0.3, 0, 0.3); set('spine', 0.35); set('head', 0.3 + Math.sin(t * 1.2) * 0.05, 0.1); Y(-0.78); break;
      case 'cocinar': { const k = t * 2; set('armR', -0.95 + Math.sin(k) * 0.12, 0, Math.cos(k) * 0.12); set('foreR', -0.55); set('spine', 0.18); set('head', 0.22); break; }
      case 'mirar': set('head', -0.02, Math.sin(t * 0.4) * 0.5); set('armR', 0.05, 0, -0.12); break;
      case 'predicar': { const k = Math.sin(t * 0.8); set('armR', -0.9 - k * 0.2, 0, -0.55); set('armL', -0.9 - k * 0.2, 0, 0.55); set('foreR', -0.75); set('foreL', -0.75); set('head', -0.08); break; }
      case 'pregonar': { const k = Math.sin(t * 2.4); set('armR', -1.15 - Math.max(0, k) * 0.45, 0, -0.35); set('foreR', -0.85, 0, 0.25); set('armL', -0.55 + Math.min(0, k) * 0.35, 0, 0.22); set('foreL', -0.95); set('chest', 0.05, k * 0.22); set('head', -0.06, Math.sin(t * 1.3) * 0.35); break; }
      case 'tocar': { const sway = Math.sin(t * 2.8), pulse = Math.sin(t * 5.6); set('armR', -0.92, 0, 0.18); set('foreR', -1.48, 0, 0.45 + pulse * 0.06); set('armL', -0.88, 0, -0.24); set('foreL', -1.32, 0, -0.35 - pulse * 0.05); set('chest', 0.04, sway * 0.14, sway * 0.05); set('head', 0.08, sway * 0.16, sway * 0.06); set('hips', 0, sway * 0.06, sway * 0.03); break; }
      case 'llevar': set('armR', -0.6); set('armL', -0.6); set('foreR', -0.95); set('foreL', -0.95); break;
      default: { const k = Math.sin(t * 0.21 + this.fall); set('hips', 0, 0, k * 0.03); set('legR', 0, 0, -0.03 - k * 0.03); set('legL', 0, 0, 0.03 - k * 0.03); set('head', 0, Math.sin(t * 0.43) * 0.14); }
    }
  }
}
