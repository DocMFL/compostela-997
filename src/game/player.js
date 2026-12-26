// El jugador: movimiento, cámara, brazos en primera persona, combate, sigilo y estado físico.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';
import { makeBody, makeArms } from '../characters/body.js';
import { Anim } from '../characters/anim.js';
import { makeWeapon } from '../characters/weapons.js';
import { ITEMS, SKILLS } from './data.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random;
/** Dirección tal y como la ve quien está enfrente. */
export const MIRROR = [0, 3, 2, 1];
export const xpFor = (l) => Math.round(40 + 22 * l * l ** 0.35);

/* ---------- poses de brazos: h = mano (derecha, arriba, delante) respecto a la cámara; d = hacia dónde apunta la hoja ---------- */
const POSE = {
  baja: { h: [0.27, -0.4, 0.44], d: [-0.12, 0.62, 0.75] },
  guardia: [{ h: [0.2, -0.17, 0.44], d: [-0.3, 0.95, -0.05] }, { h: [0.33, -0.25, 0.44], d: [0.42, 0.85, 0.3] }, { h: [0.25, -0.33, 0.38], d: [-0.16, 0.22, 1] }, { h: [-0.04, -0.27, 0.46], d: [-0.62, 0.72, 0.3] }],
  carga: [{ h: [0.21, 0.1, 0.3], d: [-0.2, 0.75, -0.75] }, { h: [0.46, -0.06, 0.3], d: [0.75, 0.65, -0.3] }, { h: [0.3, -0.29, 0.2], d: [-0.12, 0.12, 1] }, { h: [-0.2, -0.06, 0.34], d: [-0.8, 0.6, -0.2] }],
  golpe: [{ h: [0.02, -0.34, 0.58], d: [-0.12, -0.35, 1] }, { h: [-0.2, -0.27, 0.54], d: [-0.95, -0.12, 0.45] }, { h: [0.07, -0.16, 0.72], d: [-0.06, 0.08, 1] }, { h: [0.4, -0.3, 0.5], d: [0.95, -0.15, 0.45] }],
  parada: [{ h: [0.24, -0.06, 0.46], d: [-0.96, 0.2, 0.2] }, { h: [0.3, -0.24, 0.46], d: [0.1, 1, 0.1] }, { h: [0.16, -0.24, 0.46], d: [-0.75, 0.62, 0.25] }, { h: [-0.12, -0.26, 0.46], d: [-0.1, 1, 0.1] }],
};
const ARMSC = 0.42;
/** Material invisible: el cuerpo del jugador solo proyecta sombra. */
const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export class Player {
  constructor(g) {
    this.g = g; this.isPlayer = true; this.name = 'Nuño'; this.fac = 'jugador'; this.pos = V(-46, 0, 288); this.vel = V(); this.vy = 0; this.yaw = 2.95; this.pitch = 0; this.eye = 1.6; this.h = 1.62; this.crouch = false; this.ground = true; this.bob = 0; this.noise = 0; this.stealth = 0; this.torch = false; this.dir = 1; this.mx = 0; this.my = 0;
    this.skills = Object.fromEntries(Object.keys(SKILLS).map((k) => [k, { l: k === 'oratoria' || k === 'alquimia' ? 2 : 1, xp: 0 }])); this.perks = new Set(); this.points = 0; this.gained = 0;
    this.inv = { baston: 1, daga: 1, tunica: 1, botas: 1, pan: 2, manzana: 3, venda: 2, antorcha: 1 }; this.oro = 24; this.equip = { arma: 'baston', torso: 'tunica', pies: 'botas' }; this.filo = {}; this.poison = 0;
    this.hp = 100; this.sta = 100; this.food = 72; this.rest = 78; this.drunk = 0; this.bleed = 0; this.buffs = {}; this.dead = false; this.drawn = false; this.bowOut = false; this.atk = null; this.block = false; this.blockT = 9; this.ripT = 0; this.stun = 0; this.combo = 0; this.comboT = 0; this.draw = 0; this.shake = 0; this.lock = null; this.hurt = 0;
    this.cur = { h: V(0.3, -0.7, 0.3), d: V(0, 1, 0.3), l: V(-0.3, -0.8, 0.2), ld: V(0, 1, 0) }; this.cam = g.cam; this.rig = new THREE.Group(); g.cam.add(this.rig); this.rig.scale.setScalar(ARMSC);
    this.trail = null;
  }
  get alive() { return !this.dead; }
  lvl(k) { return this.skills[k].l + (k === 'oratoria' ? (this.perks.has('pico') ? 3 : 0) + this.charm : 0) - (this.drunk > 55 ? 2 : 0); }
  get skillW() { return this.lvl('espada'); }
  get maxHp() { return 90 + this.skills.vitalidad.l * 10; }
  get maxSta() { return (80 + this.skills.vitalidad.l * 7) * lerp(0.6, 1, clamp(Math.min(this.food, this.rest) / 30)); }
  get charm() { let c = 0; for (const s of Object.values(this.equip)) c += ITEMS[s]?.car || 0; return Math.floor(c / 3); }
  get armor() { let a = 0; for (const [s, i] of Object.entries(this.equip)) if (i && !['arma', 'arco', 'escudo'].includes(s)) a += ITEMS[i].def || 0; return a; }
  get weight() { let w = 0; for (const [i, n] of Object.entries(this.inv)) w += ITEMS[i].w * n; return w; }
  get maxW() { return 34 + this.skills.fuerza.l * 3 + (this.perks.has('mula') ? 15 : 0); }
  get weapon() { return this.equip.arma ? ITEMS[this.equip.arma] : { m: null, dmg: 5, vel: 1.25, alc: 1.35, def: 2 }; }

  /* ---------- cuerpo y brazos ---------- */
  look() { const e = this.equip; return { pre: 'nuno', hairC: 0x3a2416, beard: 0.22, tunic: e.torso === 'gambeson' ? 0x5a4a34 : e.torso === 'sayo_rico' ? 0x5a2430 : 0x46573a, trim: e.torso === 'sayo_rico' ? 0xb08c48 : undefined, gamb: e.torso === 'gambeson' || e.cota ? 0x8a7a5a : undefined, sleeves: e.torso === 'gambeson' || e.cota ? undefined : 0xa89a7c, mail: e.cota === 'cota' ? 'larga' : e.cota ? 'corta' : undefined, helmet: e.cabeza === 'casco' ? 'nasal' : undefined, coif: e.cabeza === 'casco' || e.cabeza === 'almofar' ? 'malla' : undefined, hood: e.cabeza === 'capucha' ? 0x4a3f2e : undefined, cloak: e.capa ? 0x5a4c38 : undefined, pants: 0x4a4236, boots: e.pies ? 0x4a3020 : 0x6a5c44, bootH: 0.28, belt: 0x3a2415, knife: 1, purse: true, dirt: 0.35, seed: 4 }; }
  dress() {
    const g = this.g, o = this.look(); this.body?.dispose(); this.arms?.dispose(); this.body = makeBody(o); this.anim = new Anim(this.body, 0.3); g.world.scene.add(this.body.root); this.body.setLod(1); this.arms = makeArms(o); this.rig.add(this.arms.root); this.arms.root.rotation.y = Math.PI; const P = this.arms.preset, b = this.arms.bones; this.lu = P.off.foreR.length(); this.lf = P.off.handR.length(); this.arms.mesh.updateMatrixWorld(true);
    this.sh = {}; for (const s of ['R', 'L']) { const m = new THREE.Matrix4().copy(this.arms.root.matrixWorld).invert().multiply(b['arm' + s].matrixWorld); this.sh[s] = V().setFromMatrixPosition(m); }
    this.show(false); this.wid = undefined; this.items();
  }
  /** Muestra el cuerpo entero (inventario, escenas) o solo su sombra. */
show(v) { this.shown = v; this.body.root.traverse((m) => { if (!m.isSkinnedMesh) return; m.userData.mat ??= m.material; m.material = v ? m.userData.mat : GHOST; }); if (this.bwep) this.bwep.visible = v; this.body.setLod(v ? 0 : 1); if (v) this.body.root.traverse((m) => { if (m.isSkinnedMesh && m.userData.mat) m.material = m.userData.mat; }); this.rig.visible = !v; }
  items() {
    const id = this.bowOut ? 'arco' : this.drawn ? this.weapon.m : null, sh = this.drawn && !this.bowOut && this.equip.escudo && !this.torch, key = `${id}|${sh}|${this.torch}`; if (this.wid === key) return; this.wid = key;
    for (const o of [this.wep, this.lwep, this.bwep, this.arrow]) o?.removeFromParent(); this.wep = this.lwep = this.bwep = this.arrow = null; const noSh = (o) => (o.traverse((m) => { m.castShadow = false; m.frustumCulled = false; }), o);
    if (id === 'arco') { this.lwep = noSh(makeWeapon('arco')); this.arms.attach(this.lwep, 'L'); this.lwep.rotation.set(Math.PI / 2, 0, 0); this.arrow = noSh(makeWeapon('flecha')); this.rig.add(this.arrow); } else if (id) { this.wep = noSh(makeWeapon(id)); this.arms.attach(this.wep); if (id === 'lanza' || id === 'baston') this.wep.position.z -= 0.25; }
    if (sh) { this.lwep = noSh(makeWeapon('escudoAzul')); this.arms.attach(this.lwep, 'L'); this.lwep.position.set(0.075, -0.03, 0.02); } if (this.torch) { this.lwep = noSh(makeWeapon('antorcha')); this.arms.attach(this.lwep, 'L'); }
    if (this.equip.arma && this.weapon.m) { this.bwep = makeWeapon(this.weapon.m); this.bwep.position.set(0.17, -0.02, 0.06); this.bwep.rotation.set(Math.PI * 0.62, 0.1, 0); this.body.bones.hips.add(this.bwep); this.bwep.visible = !!this.shown; }
  }
  solve(side, h, d, pole, yh) {
    // cadena de dos huesos resuelta en el espacio del torso (x izquierda, y arriba, z delante)
    const b = this.arms.bones, S = this.sh[side], H = V(-h.x, h.y, h.z).add(this.base), D = V(-d.x, d.y, d.z).normalize(), t = H.clone().sub(S), L = clamp(t.length(), 0.08, (this.lu + this.lf) * 0.995); t.normalize(); H.copy(S).addScaledVector(t, L);
    const a = (this.lu * this.lu - this.lf * this.lf + L * L) / (2 * L), e = Math.sqrt(Math.max(0, this.lu * this.lu - a * a)), p = pole.clone().addScaledVector(t, -pole.dot(t)).normalize(), E = S.clone().addScaledVector(t, a).addScaledVector(p, e), dn = V(0, -1, 0);
    const u = E.clone().sub(S).normalize(), f = H.clone().sub(E).normalize(), qu = new THREE.Quaternion().setFromUnitVectors(dn, u), qf = new THREE.Quaternion().setFromUnitVectors(u, f).multiply(qu), y = yh ? yh.clone() : f.clone().negate().add(V(0, 0.3, -0.25)); y.addScaledVector(D, -y.dot(D)).normalize(); const qh = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, D), y, D));
    // el giro de la muñeca se reparte con el antebrazo
    const x0 = V(1, 0, 0).applyQuaternion(qf), xh = V(1, 0, 0).applyQuaternion(qh); xh.addScaledVector(f, -xh.dot(f)).normalize(); x0.addScaledVector(f, -x0.dot(f)).normalize(); const tw = Math.atan2(V().crossVectors(x0, xh).dot(f), x0.dot(xh)); qf.premultiply(new THREE.Quaternion().setFromAxisAngle(f, clamp(tw, -2.2, 2.2) * 0.7));
    const c = this.clavQ[side]; b['arm' + side].quaternion.copy(c).multiply(qu); b['fore' + side].quaternion.copy(qu.invert()).multiply(qf); b['hand' + side].quaternion.copy(qf.invert()).multiply(qh);
  }
  poseArms(dt) {
    const g = this.g, w = this.weapon, c = this.cur, A = this.atk, eyeRel = this.arms.preset.eyeH; this.base = V(0, eyeRel - 0.02, 0.02); this.clavQ ??= { R: new THREE.Quaternion(), L: new THREE.Quaternion() }; let T = POSE.baja, rate = 11, vis = this.drawn || this.bowOut || this.torch;
    if (this.drawn && !this.bowOut) { const fight = g.combat > 0 || this.block || A || this.lock; T = !fight ? POSE.baja : POSE.guardia[this.dir]; if (this.block) { T = POSE.parada[this.dir]; rate = 20; } if (A) { T = A.ph === 'wind' ? POSE.carga[A.dir] : POSE.golpe[A.dir]; rate = A.ph === 'wind' ? 14 : A.ph === 'strike' ? 30 : 9; } if (this.run && !A && !this.block) T = { h: [0.3, -0.42, 0.4], d: [0.2, 0.75, 0.6] }; }
    let h = V(...T.h), d = V(...T.d), l = V(-0.27, -0.62, 0.25), ld = V(0.1, 0.8, 0.5);
    if (!this.drawn || this.bowOut) { h.set(0.3, -0.75, 0.25); d.set(0, 0.5, 1); } else if (g.combat > 0 || this.block) l.set(-0.2, -0.44, 0.34); if (this.drawn && this.equip.escudo && !this.torch) { l.set(-0.27, this.block ? -0.2 : -0.36, 0.42); if (this.block) l.x = -0.13; ld.set(0.05, 1, 0.12); } if (this.torch) { l.set(-0.32, -0.27, 0.5); ld.set(-0.12, 1, 0.12); }
    if (this.bowOut) { const k = this.draw; l.set(-0.12 + 0.15 * k, -0.27 + 0.12 * smooth(0, 0.3, k), 0.6); ld.set(0.5 - 0.3 * k, 1, 0); h.set(lerp(0.08, 0.055, k), lerp(-0.36, -0.17, smooth(0, 0.3, k)), lerp(0.44, 0.29, k)); d.set(0.15, 1, 0.1); rate = 16; }
    if (this.reach > 0) { this.reach -= dt; const k = Math.sin(clamp(this.reach / 0.45) * Math.PI); vis = true; if (!this.torch) { l.set(-0.14, lerp(-0.6, -0.24, k), lerp(0.3, 0.62, k)); ld.set(0.3, 1, -0.2); } }
    const bx = Math.sin(this.bob) * 0.011 * this.amp, by = -Math.abs(Math.cos(this.bob)) * 0.014 * this.amp + Math.sin(g.time * 1.4) * 0.003; h.x += bx - this.sway.x; h.y += by + this.sway.y; l.x += bx - this.sway.x; l.y += by + this.sway.y; const k = 1 - Math.exp(-rate * dt), kl = 1 - Math.exp(-12 * dt); c.h.lerp(h, k); c.d.lerp(d.normalize(), k).normalize(); c.l.lerp(l, kl); c.ld.lerp(ld.normalize(), kl).normalize();
    this.rig.visible = !this.shown && !g.cine && g.mode !== 'menu' && (vis || this.hideT > 0); this.hideT = vis ? 0.4 : (this.hideT || 0) - dt; if (!this.rig.visible) return;
    const R0 = this.arms.root; R0.position.set(0, -this.base.y, -this.base.z * 0); this.solve('R', c.h, c.d, V(-0.55, -1, -0.25)); this.solve('L', c.l, c.ld, V(0.55, -1, -0.25), this.bowOut && V(0, 0, -1)); this.arms.setFist(true); if (this.bowOut) this.bowString();
    this.arms.sleeves.visible = this.arms.skin.visible = true; if (this.arrow) { this.arrow.visible = this.draw > 0.02; const a = V(-c.h.x + 0.01, c.h.y + 0.02, -c.h.z), b = V(c.l.x - 0.012, c.l.y + 0.035, -c.l.z); a.x = c.h.x - 0.01; this.arrow.position.copy(a); this.arrow.lookAt(this.rig.localToWorld(b)); }
  }

  /** La cuerda sigue a la mano derecha mientras se tensa. */
  bowString() {
    const s = this.lwep?.userData.string; if (!s) return; const p = s.geometry.attributes.position, m = V(0, 0, -0.17); if (this.draw > 0.02) { const c = this.cur; this.rig.updateWorldMatrix(true, true); m.copy(this.lwep.worldToLocal(this.rig.localToWorld(V(c.h.x - 0.02, c.h.y + 0.01, -c.h.z)))); } p.setXYZ(1, m.x, m.y, m.z); p.needsUpdate = true;
  }

  /* ---------- controles ---------- */
  control(dt) {
    const g = this.g, I = g.input, K = I.keys, sens = 0.0021 * g.opt.sens * (this.draw > 0.3 ? 0.55 : 1); let mx = I.dx * sens, my = I.dy * sens * (g.opt.invY ? -1 : 1); I.dx = I.dy = 0; this.stun = Math.max(0, this.stun - dt);
    // la dirección del ataque sigue el último gesto del ratón
    this.mx = damp(this.mx, 0, 7, dt) + mx * 60; this.my = damp(this.my, 0, 7, dt) + my * 60; if (Math.hypot(this.mx, this.my) > 1.6 && (!this.atk || this.atk.ph === 'recover')) { const d = Math.abs(this.mx) > Math.abs(this.my) ? (this.mx > 0 ? 1 : 3) : this.my > 0 ? 2 : 0; this.dir = d; }
    this.target(dt); if (this.lock && this.drawn && g.opt.lock) { const L = this.lock, a = Math.atan2(L.pos.x - this.pos.x, L.pos.z - this.pos.z), e = wrapAngle(a - this.yaw), dy = L.pos.y + 1.25 - this.eyeY, pt = Math.atan2(dy, Math.max(0.8, L.d)); this.yaw += e * (1 - Math.exp(-7 * dt)); this.pitch = damp(this.pitch, clamp(pt, -0.6, 0.5), 5, dt); mx *= 0.25; my *= 0.12; }
    this.yaw = wrapAngle(this.yaw - mx); this.pitch = clamp(this.pitch - my, -1.45, 1.4); this.sway ??= V(); this.sway.x = damp(this.sway.x, clamp(mx * 1.2, -0.05, 0.05), 9, dt); this.sway.y = damp(this.sway.y, clamp(my * 1.0, -0.04, 0.04), 9, dt);
    let f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0), s = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0); const mv = Math.hypot(f, s); if (mv > 1) { f /= mv; s /= mv; }
    if (I.hit('KeyC') || I.hit('ControlLeft')) this.crouch = !this.crouch; const over = this.weight > this.maxW, tired = this.sta < 3; this.run = K.has('ShiftLeft') && f > 0 && !this.crouch && !this.block && !(this.winded > 0) && !over && this.draw < 0.05 && mv > 0; if (this.run) { if (tired) this.winded = 1.6; this.sta -= dt * 8.5 * (this.perks.has('corredoira') ? 0.5 : 1) * (1 + this.armor * 0.007); this.xp('vitalidad', dt * 0.25); } this.winded = Math.max(0, (this.winded || 0) - dt);
    const sp = this.crouch ? (this.perks.has('furtivo') ? 1.75 : 1.25) : this.run ? 5.4 - this.armor * 0.012 : this.block || this.atk || this.lock ? 1.9 : this.draw > 0.05 ? 1.3 : 2.55, sl = over ? 0.45 : 1; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), tx = (fx * f - fz * s) * sp * sl, tz = (fz * f + fx * s) * sp * sl;
    const ac = this.ground ? 11 : 2; this.vel.x = damp(this.vel.x, tx, ac, dt); this.vel.z = damp(this.vel.z, tz, ac, dt); if (I.hit('Space') && this.ground && this.sta > 12 && !this.crouch && !over) { this.vy = 4.3; this.ground = false; this.sta -= 9; } else if (I.hit('Space')) this.crouch = false;
    if (I.hit('KeyR')) this.sheath(); if (I.hit('KeyB')) this.toggleBow(); if (I.hit('KeyT')) this.toggleTorch(); if (I.hit('KeyQ')) this.quick(); if (I.hit('Tab')) this.lockNext();
    if (this.bowOut) this.archery(dt, I); else this.melee(dt, I);
  }
  sheath(v = !this.drawn) { if (v && this.bowOut) this.bowOut = false; this.drawn = v; this.atk = null; this.block = false; this.g.audio.play(this.weapon.m && this.weapon.m !== 'baston' ? 'malla' : 'madera', null, 0.5); this.items(); }
  toggleBow() { if (!this.equip.arco) { this.g.ui.note('No llevas arco.'); return; } this.bowOut = !this.bowOut; this.drawn = false; this.draw = 0; if (this.bowOut && this.torch) this.toggleTorch(); this.items(); }
  toggleTorch() { const g = this.g; if (!this.torch && !this.inv.antorcha) { g.ui.note('No tienes antorchas.'); return; } this.torch = !this.torch; if (this.torch && this.bowOut) this.bowOut = false; if (this.torch) this.fire = g.world.fires.add({ x: this.pos.x, y: this.pos.y, z: this.pos.z, size: 0.085, light: 1.3, always: true, mine: true }); else if (this.fire) { const l = g.world.fires.list; l.splice(l.indexOf(this.fire), 1); this.fire.on = false; this.fire = null; } this.items(); }
  target(dt) { const g = this.g, ok = (a) => a && a.alive && a.state === 'lucha' && a.foe === this && a.d < 6.5; if (!ok(this.lock)) { this.lock = null; let b = 9; for (const a of g.near) { if (!ok(a)) continue; const e = Math.abs(wrapAngle(Math.atan2(a.pos.x - this.pos.x, a.pos.z - this.pos.z) - this.yaw)), s = a.d + e * 2.5; if (e < 1.1 && s < b) { b = s; this.lock = a; } } } }
  lockNext() { const l = this.g.near.filter((a) => a.alive && a.state === 'lucha' && a.foe === this && a.d < 8); if (l.length) this.lock = l[(l.indexOf(this.lock) + 1) % l.length]; }

  melee(dt, I) {
    const g = this.g, w = this.weapon, ag = this.skills.agilidad.l; this.ripT = Math.max(0, this.ripT - dt); this.comboT -= dt; if (this.comboT < 0) this.combo = 0; const wasB = this.block; this.block = I.rmb && this.drawn && !(this.atk && this.atk.ph !== 'recover') && this.stun <= 0 && this.sta > 2; if (this.block && !wasB) { this.blockT = 0; if (this.atk) this.atk = null; } else this.blockT += dt;
    if (I.hit('Mouse0') && this.stun <= 0) {
      if (!this.drawn) { this.sheath(true); return; } const free = !this.atk || (this.atk.ph === 'recover' && this.atk.t < 0.2);
      if (free && this.sta > 6) {
        let k = 'normal'; const L = this.lock; if (this.ripT > 0) k = 'riposte'; else if (this.skillW >= 5 && L?.atk && L.atk.ph === 'wind' && L.atk.t < 0.26 && this.dir === MIRROR[L.atk.dir] && w.m) k = 'master'; if (k === 'master') { L.atk = null; L.stun = 0.8; g.slow = 0.35; g.audio.play('perfecto', this.pos); g.ui.flash('¡Golpe maestro!'); this.xp('espada', 14); }
        const q = (k === 'normal' ? 1 : 0.55) / (w.vel * (1 + ag * 0.012)); this.atk = { ph: 'wind', t: 0.27 * q, dir: this.dir, k, hit: false }; this.block = false; this.ripT = 0; this.sta -= (k === 'normal' ? 12 : 5) * (1 - ag * 0.02);
      }
    }
    const A = this.atk; if (!A) return; A.t -= dt; if (A.t > 0) return;
    if (A.ph === 'wind') { A.ph = 'strike'; A.t = 0.13; g.audio.play('tajo', null, 0.8); } else if (A.ph === 'strike') { this.strike(A); A.ph = 'recover'; A.t = 0.32 / w.vel; } else this.atk = null;
  }
  strike(A) {
    const g = this.g, w = this.weapon, id = this.equip.arma, alc = w.alc + 0.5; let best = null, bs = 9; for (const a of g.near) { if (!a.alive || a.d > alc || (g.combat > 0 && !g.hostile(this, a))) continue; const e = Math.abs(wrapAngle(Math.atan2(a.pos.x - this.pos.x, a.pos.z - this.pos.z) - this.yaw)); if (e < 0.7 + 0.35 / Math.max(a.d, 0.4) && a.d + e < bs) { bs = a.d + e; best = a; } }
    if (!best) { const fx = Math.sin(this.yaw) * Math.cos(this.pitch), fz = Math.cos(this.yaw) * Math.cos(this.pitch), y = this.eyeY, r = g.world.phys.ray(this.pos.x, y, this.pos.z, this.pos.x + fx * alc * 0.8, y + Math.sin(this.pitch) * alc, this.pos.z + fz * alc * 0.8); if (r) { const k = r.t * alc * 0.8, p = { x: this.pos.x + fx * k, y: y + Math.sin(this.pitch) * r.t * alc, z: this.pos.z + fz * k }; if (g.hitWorld?.(p, r.who)) return; g.audio.play('madera', p, 0.7); if (w.m && w.m !== 'baston') g.world.parts.clash(p.x, p.y, p.z, 5); g.world.parts.dust(p.x, p.y, p.z, 3, 0.3); } return; }
    if (best.fac !== 'moros' && best.fac !== 'bandidos' && best.state !== 'lucha' && !best.sure) { best.sure = true; g.onAssault(best); }
    const fl = id ? (this.filo[id] ?? 100) / 100 : 1; let dmg = w.dmg * (0.62 + 0.38 * fl) * (0.8 + this.skills.fuerza.l * 0.035 + this.skillW * 0.022) * (0.9 + R() * 0.2) * (A.dir === 2 ? 0.92 : 1); if (A.k !== 'normal' && this.perks.has('verdugo')) dmg *= 1.15; const behind = best.state !== 'lucha';
    const r = best.receive(this, { dir: MIRROR[A.dir], dmg, pen: (w.pen || 0) + (A.dir === 2 ? 0.2 : 0), point: A.dir === 2, riposte: A.k === 'riposte', master: A.k === 'master', combo: this.combo, poison: this.poison > 0 }); if (!r) return; this.shake = 0.35; if (r !== 'parado') { this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 1.5; if (this.combo === 3) { g.ui.flash('Combinación'); this.xp('espada', 6); } if (this.poison > 0) this.poison--; this.xp('espada', 7 + (r === 'muerto' ? 12 : 0)); this.xp('fuerza', 3); this.xp('agilidad', 2); g.slow = Math.max(g.slow, r === 'muerto' ? 0.25 : 0.05); if (behind) this.xp('sigilo', 6); } else this.xp('espada', 2.5); if (id && w.m !== 'baston') this.filo[id] = Math.max(0, (this.filo[id] ?? 100) - (r === 'parado' ? 0.8 : 0.45));
  }
  archery(dt, I) {
    const g = this.g, n = this.inv.flecha || 0, lv = this.lvl('arco'); if (I.rmb && this.draw > 0) { this.draw = Math.max(0, this.draw - dt * 3); this.held = 0; this.tens = false; return; }
    if (I.lmb && n > 0 && this.sta > 4) { if (!this.tens) { this.tens = true; g.audio.play('arco_tensa', null); } this.draw = Math.min(1, this.draw + dt / lerp(1.5, 0.75, lv / 20)); this.held = (this.held || 0) + dt; if (this.draw >= 1) this.sta -= dt * lerp(9, 3, lv / 20) * (this.perks.has('halcon') ? 0.3 : 1); }
    else { if (this.tens && this.draw > 0.3) { this.shoot(lv); } this.draw = Math.max(0, this.draw - dt * 6); this.held = 0; this.tens = false; } if (I.hit('Mouse0') && !n) g.ui.note('No te quedan flechas.');
    if (this.draw > 0.1) { const k = lerp(0.016, 0.003, clamp(lv / 14)) * (1 + Math.max(0, this.held - 3) * 0.5) * (this.crouch ? 0.6 : 1), t = g.time; this.pitch += Math.sin(t * 2.1) * k * dt * 1.6; this.yaw += Math.cos(t * 1.63) * k * dt * 1.6; }
  }
  shoot(lv) { const g = this.g, c = this.cam, d = V(0, 0, -1).applyQuaternion(c.quaternion), o = c.position.clone().addScaledVector(d, 0.4); o.y -= 0.05; const v = lerp(22, 52, this.draw); this.take('flecha'); g.shootArrow(o, d.multiplyScalar(v), this, 32 * this.draw * (0.8 + lv * 0.04)); g.audio.play('arco_suelta', null); this.xp('arco', 2); }

  /** Recibe un golpe de un enemigo. */
  receive(att, h) {
    const g = this.g; if (this.dead || g.cine) return null; const ang = Math.abs(wrapAngle(Math.atan2(att.pos.x - this.pos.x, att.pos.z - this.pos.z) - this.yaw)), w = this.weapon, sh = this.equip.escudo && !this.torch; g.onCombat(att);
    if (h.shot ? this.block && sh && ang < 0.9 : this.block && ang < 1.25) {
      const win = (0.24 + this.skills.defensa.l * 0.012) * (this.perks.has('campanero') ? 1.3 : 1), p = this.pos, mx = lerp(p.x, att.pos.x, 0.35), mz = lerp(p.z, att.pos.z, 0.35), my = this.eyeY - 0.15; this.shake = 0.3;
      if (this.blockT < win && !h.shot) { this.ripT = 0.85; att.stun = Math.max(att.stun, 0.55); if (att.atk) att.atk = null; g.slow = Math.max(g.slow, 0.12); g.audio.play('perfecto', this.pos); g.world.parts.clash(mx, my, mz, 22); this.xp('defensa', 9); g.ui.flash('Parada perfecta'); this.sta = Math.min(this.maxSta, this.sta + 6); return 'parado'; }
      const c = h.dmg * 1.15 * (1 - (w.def + (sh ? 14 : 0)) * 0.018); this.sta -= c; g.audio.play(sh ? 'madera' : 'choque', this.pos); g.world.parts.clash(mx, my, mz, 12); this.xp('defensa', 4); if (this.sta > 0) return 'parado'; this.sta = 0; this.block = false; this.stun = 0.7; h = { ...h, dmg: h.dmg * 0.5 }; g.ui.flash('¡Guardia rota!');
    }
    const ar = this.armor * (1 - (h.pen || 0)); let dmg = h.dmg * (36 / (36 + ar)) * (this.perks.has('piel') ? 0.88 : 1); this.hp -= dmg; this.hurt = Math.min(1, this.hurt + dmg / 45); this.shake = 0.8; this.stun = Math.max(this.stun, 0.16); this.draw = 0; if (this.atk?.ph === 'wind') this.atk = null; if (dmg > 10 && R() < 0.28) { if (this.bleed <= 0) g.ui.note('Estás sangrando. Usa vendas (Q).'); this.bleed = 1; } this.pitch += (R() - 0.5) * 0.08; this.yaw += (R() - 0.5) * 0.12; g.audio.play('carne', this.pos); g.audio.play('quejido', this.pos, 0.7); g.world.parts.blood(this.pos.x, this.eyeY - 0.3, this.pos.z, 0, 0, 5); this.xp('vitalidad', dmg * 0.12); if (this.hp <= 0) this.fatal(att); return 'herido';
  }
  fatal(att) { const g = this.g; if (this.perks.has('santo') && g.flags.santo !== g.day) { g.flags.santo = g.day; this.hp = this.maxHp * 0.3; g.ui.flash('El Apóstol te sostiene'); return; } if (g.spare?.(att)) return; this.hp = 0; this.dead = true; g.onPlayerDeath(att); }

  /* ---------- inventario ---------- */
  give(id, n = 1) { if (id === '_oro') { this.oro += n; return; } this.inv[id] = (this.inv[id] || 0) + n; }
  take(id, n = 1) { if (!(this.inv[id] >= n)) return false; this.inv[id] -= n; if (this.inv[id] <= 0) { delete this.inv[id]; for (const s in this.equip) if (this.equip[s] === id) { delete this.equip[s]; this.dirty = true; } } return true; }
  has(id, n = 1) { return (this.inv[id] || 0) >= n; }
  toggleEquip(id) { const t = ITEMS[id].t; if (this.equip[t] === id) delete this.equip[t]; else this.equip[t] = id; this.dirty = true; this.g.audio.play(ITEMS[id].t === 'cota' ? 'malla' : 'coger'); }
  use(id) {
    const g = this.g, it = ITEMS[id]; if (!this.has(id)) return; if (['arma', 'arco', 'escudo', 'torso', 'cota', 'cabeza', 'manos', 'pies', 'capa'].includes(it.t)) return this.toggleEquip(id); const k = this.perks.has('botica') ? 1.4 : 1;
    if (it.t === 'comida' || it.t === 'pocion' || id === 'venda') { this.take(id); g.audio.play(it.t === 'pocion' || it.borracho ? 'beber' : id === 'venda' ? 'coger' : 'comer'); if (it.food) this.food = Math.min(100, this.food + it.food); if (it.hp) this.heal = (this.heal || 0) + it.hp * (it.t === 'pocion' ? k : 1); if (it.sta) this.sta = Math.min(this.maxSta, this.sta + it.sta); if (it.borracho) this.drunk = Math.min(100, this.drunk + it.borracho); if (it.buff) this.buffs[it.buff[0]] = it.buff[1]; if (it.stop || id === 'balsamo') this.bleed = 0; if (it.save) g.save('Hidromiel de romero'); }
    else if (it.t === 'veneno') { if (!this.equip.arma) return g.ui.note('Necesitas un arma en la mano.'); this.take(id); this.poison = 3; g.ui.note('El filo brilla con un verde poco cristiano.'); } else if (id === 'piedra') { const w = this.equip.arma; if (!w) return; this.take(id); this.filo[w] = Math.min(100, (this.filo[w] ?? 100) + 35); g.audio.play('muela'); g.ui.note('Afilas la hoja.'); } else if (id === 'antorcha') this.toggleTorch(); else g.ui.note(it.d);
  }
  quick() { if (this.bleed > 0 && this.has('venda')) return this.use('venda'); if (this.hp > this.maxHp - 8) return; if (this.has('balsamo')) return this.use('balsamo'); if (this.has('venda')) return this.use('venda'); this.g.ui.note('No te quedan bálsamos ni vendas.'); }
  xp(k, n) { const s = this.skills[k]; if (s.l >= 20) return; s.xp += n * (this.rest < 15 ? 0.6 : 1); const need = xpFor(s.l); if (s.xp >= need) { s.xp -= need; s.l++; this.gained++; const p = this.gained % 3 === 0; if (p) this.points++; this.g.audio.play('nivel'); this.g.ui.note(`<b>${SKILLS[k][0]}</b> sube a ${s.l}.${p ? ' Tienes un <b>talento</b> por elegir (K).' : ''}`, 'nivel'); } }

  /* ---------- bucle ---------- */
  get eyeY() { return this.pos.y + this.h; }
  /** Efectos corporales continuos. `hours`: horas de juego transcurridas. */
  body_(dt, hours) {
    this.food = Math.max(0, this.food - hours * 3.1); this.rest = Math.max(0, this.rest - hours * 3.6); this.drunk = Math.max(0, this.drunk - hours * 14 - dt * 0.05); for (const b in this.buffs) if ((this.buffs[b] -= dt) <= 0) delete this.buffs[b]; if (this.bleed > 0) { this.hp -= dt * 1.1; this.bleed -= dt * 0.012; if (this.hp <= 0) this.fatal(null); } if (this.food <= 0) this.hp = Math.max(8, this.hp - dt * 0.15); if (this.heal > 0) { const q = Math.min(this.heal, dt * 14); this.heal -= q; this.hp = Math.min(this.maxHp, this.hp + q); }
    const mv = Math.hypot(this.vel.x, this.vel.z); if (!this.run && !this.atk && this.draw < 0.9) this.sta = Math.min(this.maxSta, this.sta + dt * (this.block ? 5 : this.winded > 0 ? 10 : mv > 0.4 ? 14 : 20) * (this.buffs.vigor ? 1.7 : 1)); this.sta = clamp(this.sta, 0, this.maxSta); this.hurt = Math.max(0, this.hurt - dt * 0.8); if (this.dirty) { this.dirty = false; this.dress(); if (!this.equip.arco) this.bowOut = false; }
  }
  update(dt, active) {
    const g = this.g, ph = g.world.phys; if (active) this.control(dt); else { this.vel.x = damp(this.vel.x, 0, 12, dt); this.vel.z = damp(this.vel.z, 0, 12, dt); this.block = false; if (this.atk) this.melee(dt, { hit: () => false }); this.sway ??= V(); this.run = false; }
    const n = Math.ceil((Math.hypot(this.vel.x, this.vel.z) * dt) / 0.2) || 1; for (let i = 0; i < n; i++) { const ox = this.pos.x, oz = this.pos.z; this.pos.x += (this.vel.x * dt) / n; this.pos.z += (this.vel.z * dt) / n; ph.resolve(this.pos, 0.3, this.pos.y, this.crouch ? 1.15 : 1.75, this.ground ? 0.42 : 0.15); for (const a of g.near) { if (!a.alive || a.gone) continue; const dx = this.pos.x - a.pos.x, dz = this.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.001 && Math.abs(a.pos.y - this.pos.y) < 1.5) { this.pos.x += (dx / d) * (0.6 - d); this.pos.z += (dz / d) * (0.6 - d); } } if (g.world.terrain.heightAt(this.pos.x, this.pos.z) < 0.95 && ph.ground(this.pos.x, this.pos.z, this.pos.y, 0.5) < 0.95) { this.pos.x = ox; this.pos.z = oz; } const lim = 300; this.pos.x = clamp(this.pos.x, -lim, lim); this.pos.z = clamp(this.pos.z, -lim, lim); }
    const gy = ph.ground(this.pos.x, this.pos.z, this.pos.y, this.ground ? 0.46 : 0.12); if (this.ground && gy > this.pos.y - 0.42) { this.pos.y = Math.abs(gy - this.pos.y) > 0.02 ? damp(this.pos.y, gy, 16, dt) : gy; this.vy = 0; } else { this.vy -= 12.5 * dt; this.pos.y += this.vy * dt; this.ground = false; if (this.pos.y <= gy) { this.pos.y = gy; this.ground = true; const v = -this.vy; if (v > 9) { this.hp -= (v - 9) * 14; this.hurt = 0.6; g.audio.play('caida', this.pos); if (this.hp <= 0) this.fatal(null); } else if (v > 2.5) { g.audio.play(g.surface(this.pos), null, 1.2); this.dip = 0.09; } this.vy = 0; } }
    const v = Math.hypot(this.vel.x, this.vel.z); this.amp = damp(this.amp ?? 0, this.ground ? clamp(v / 2.6, 0, 1.7) : 0, 8, dt); const old = this.bob; this.bob += dt * (this.run ? 9.8 : this.crouch ? 5 : 6.9) * (v > 0.25 ? 1 : 0); if (this.ground && v > 0.4 && Math.floor(old / Math.PI) !== Math.floor(this.bob / Math.PI)) { g.audio.play(g.surface(this.pos), null, this.crouch ? 0.25 : this.run ? 1 : 0.55); if (this.equip.cota && !this.crouch) g.audio.play('malla', null, 0.35); if (g.world.sky.rain > 0.3 || this.run) g.world.parts.dust(this.pos.x, this.pos.y + 0.03, this.pos.z, 1, 0.25); }
    const sig = this.lvl('sigilo') + ['cabeza', 'pies'].reduce((a, s) => a + (ITEMS[this.equip[s]]?.sig || 0), 0); this.stealth = Math.min(20, sig); this.noise = v < 0.3 ? 0 : (this.crouch ? 0.28 : this.run ? 1.5 : 0.75) * (1 - this.stealth * 0.03) * (this.equip.cota ? 1.5 : 1) * (this.crouch && this.perks.has('furtivo') ? 0.6 : 1); const kd = g.world.terrain.kindAt(this.pos.x, this.pos.z); this.bush = this.crouch && kd[0] > 0.55; if (this.crouch && v > 0.4 && g.near.some((a) => a.alive && g.hostile(a, this) && a.d < 14 && a.sus < 0.4)) this.xp('sigilo', dt * 1.4);
    this.h = damp(this.h, this.crouch ? 1.02 : 1.66, 9, dt); this.dip = damp(this.dip || 0, 0, 7, dt); this.eye = this.eyeY; this.shake = Math.max(0, this.shake - dt * 2.6);
    if (!g.camHeld) { const c = this.cam, k = g.opt.bob ? this.amp : 0, t = g.time, dr = this.drunk > 20 ? (this.drunk - 20) / 80 : 0; c.position.set(this.pos.x + Math.sin(this.yaw) * 0.08, this.eyeY - this.dip + (-Math.abs(Math.sin(this.bob)) * 0.035 + 0.018) * k, this.pos.z + Math.cos(this.yaw) * 0.08); c.rotation.set(this.pitch + Math.sin(this.bob * 2) * 0.0022 * k + (R() - 0.5) * this.shake * 0.02 + Math.sin(t * 0.9) * 0.04 * dr, this.yaw + Math.PI + (R() - 0.5) * this.shake * 0.02 + Math.sin(t * 0.6) * 0.06 * dr, Math.cos(this.bob) * 0.003 * k + Math.sin(t * 0.7) * 0.06 * dr, 'YXZ'); const F = g.opt.fov + (this.run ? 5 : 0) - this.draw * 12; c.fov = damp(c.fov, F, 7, dt); c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
    if (this.fire) { this.fire.size = this.rig.visible ? 0.085 : 0.02; if (this.lwep) { this.lwep.updateWorldMatrix(true, false); const p = V(0, 0, 0.5).applyMatrix4(this.lwep.matrixWorld); this.fire.x = p.x; this.fire.y = p.y; this.fire.z = p.z; this.fire.ox = Math.sin(this.yaw) * 0.85; this.fire.oz = Math.cos(this.yaw) * 0.85; } }
    this.poseArms(dt); const A = this.anim, B = this.body; B.root.position.copy(this.pos); B.root.rotation.y = this.yaw; A.speed = v * (Math.cos(wrapAngle(Math.atan2(this.vel.x, this.vel.z) - this.yaw)) < -0.3 ? -1 : 1); A.combat = this.drawn && !this.shown; A.dir = this.dir; A.phase = this.atk?.ph ?? null; A.block = this.block ? 1 : 0; A.act = 'idle'; A.update(dt);
  }
  save() { const o = {}; for (const k of ['skills', 'points', 'gained', 'inv', 'oro', 'equip', 'filo', 'poison', 'hp', 'sta', 'food', 'rest', 'drunk', 'bleed', 'buffs', 'yaw']) o[k] = this[k]; o.perks = [...this.perks]; o.pos = this.pos.toArray().map((v) => +v.toFixed(2)); return structuredClone(o); }
  load(s) { for (const k in s) if (k === 'perks') this.perks = new Set(s.perks); else if (k === 'pos') this.pos.fromArray(s.pos); else this[k] = s[k]; this.dead = false; this.atk = null; this.lock = null; this.heal = 0; this.hurt = 0; this.vel.set(0, 0, 0); this.drawn = this.bowOut = false; if (this.torch) this.toggleTorch(); this.dirty = true; }
}
