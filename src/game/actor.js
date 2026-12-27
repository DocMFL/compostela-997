// Personajes no jugadores: rutinas, percepción, desplazamiento y combate.
import * as THREE from 'three';
import { clamp, damp, dampAngle, wrapAngle, lerp } from '../core/util.js';
import { makeBody } from '../characters/body.js';
import { Anim } from '../characters/anim.js';
import { makeWeapon } from '../characters/weapons.js';
import { ITEMS } from './data.js';

const R = Math.random, FEM = new Set(['aldonza', 'tegra', 'xoana', 'elvira', 'moza', 'vieja']);
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Actor {
  constructor(g, def, i = 0) {
    this.g = g; this.def = def; this.id = def.id; this.name = def.name; this.title = def.title; this.fac = def.fac; this.i = i; this.fem = FEM.has(def.look.pre); this.skill = def.skill ?? 2; this.maxHp = def.hp ?? 60; this.hp = this.maxHp; this.sta = 100; this.key = def.key;
    this.weapon = def.arma ? ITEMS[def.arma] : null; this.shield = !!(def.escudo || def.adarga); this.armor = (def.look.mail ? 15 : def.look.gamb ? 7 : 1) + (def.look.helmet ? 5 : 0) + (def.look.coif ? 2 : 0);
    const p = def.ronda ? [...def.ronda[0], 0] : def.rut[0][1]; this.pos = new THREE.Vector3(p[0], 0, p[1]); this.pos.y = this.floor(p[0], p[1]); this.yaw = p[2] || 0; this.speed = 0; this.vx = 0; this.vz = 0; this.path = null; this.state = 'rutina'; this.act = 'idle'; this.sus = 0; this.think = R() * 0.3; this.guard = 0; this.foe = null; this.atk = null; this.stun = 0; this.cool = 1 + R(); this.dead = false; this.ko = false; this.gone = false; this.loot = { ...(def.botin || {}) }; this.oro = def.oro ?? Math.floor(2 + R() * 6); if (def.arma && !def.key) this.loot[def.arma] = 1; if (def.tienda) this.stock = { ...def.tienda }; this.bleed = 0; this.ron = 0; this.follow = null; this.goal = null; this.lastSeen = null; this.slot = -1; this.snap = true; this.barkT = 0;
  }
  /** Suelo de la planta en la que debe estar (evita tejados y muros). */
  floor(x, z) { const g = this.g.world, t = g.terrain.heightAt(x, z); return g.phys.ground(x, z, t + 0.35, 0.5); }
  get alive() { return !this.dead && !this.ko && !this.gone; }
  get busy() { return this.g.talk?.who === this; }

  /* ---------- cuerpo ---------- */
  ensureBody(d) {
    if (this.body || this.gone) return; const g = this.g; if (g.bodyBudget <= 0 && d > 8) return; g.bodyBudget--;
    const initLod = d < 5.5 ? 0 : d < 16 ? 1 : 2;
    const b = (this.body = makeBody({ ...this.def.look, seed: this.def.look.seed ?? this.i + 3 }, initLod)); this.anim = new Anim(b, (this.i * 0.377) % 1); g.world.scene.add(b.root); this.anim.step = () => { if (this.d < 16) g.audio.play(g.surface(this.pos), this.pos, this.def.look.mail ? 1 : 0.8); if (this.def.look.mail && this.d < 7) g.audio.play('malla', this.pos); };
    if (this.weapon) { this.wep = makeWeapon(this.weapon.m); this.hold(this.weapon.m === 'lanza'); } if (this.def.item) { this.tool = makeWeapon(this.def.item); b.attach(this.tool); } if (this.shield) { this.sh = makeWeapon(this.def.adarga ? 'adarga' : 'escudo'); this.back(); } if (this.def.antorcha) { this.tor = makeWeapon('antorcha'); b.attach(this.tor, 'L'); this.fire = g.world.fires.add({ x: 0, y: -50, z: 0, size: 0.3, light: 0.8 }); }
    if (this.dead || this.ko) { this.anim.dead = 9; for (let k = 0; k < 30; k++) this.anim.update(0.1); } this.anim.first = !this.dead;
  }
  back() { this.sh.position.set(-0.05, 0.02, -0.17); this.sh.rotation.set(0, Math.PI / 2, 0); this.body.bones.chest.add(this.sh); this.shUp = false; }
  hold(v) { if (!this.wep || this.held === v) return; this.held = v; if (v) { this.body.attach(this.wep); this.wep.rotation.set(0, 0, 0); this.body.setFist(true); if (this.sh) { this.body.attach(this.sh, 'L'); this.sh.position.set(0.075, -0.03, 0.02); this.sh.rotation.set(0, 0, 0); } } else { this.wep.position.set(0.17, -0.02, 0.06); this.wep.rotation.set(Math.PI * 0.62, 0.1, 0); this.body.bones.hips.add(this.wep); if (this.sh) this.back(); if (!this.def.item) this.body.setFist(false); } if (this.tool) this.tool.visible = !v || !this.wep; }
  dropBody() { if (!this.body) return; if (this.fire) { this.g.world.fires.list.splice(this.g.world.fires.list.indexOf(this.fire), 1); this.fire = null; } this.body.dispose(); this.body = this.anim = this.wep = this.sh = this.tool = null; this.held = undefined; }

  /* ---------- órdenes ---------- */
  /** Meta impuesta por la historia: {x, z, yaw, act, run, cb}. */
  go(goal) { this.goal = goal; this.path = null; this.arrived = false; this.state = 'rutina'; }
  place(x, z, yaw = 0) { this.pos.set(x, this.floor(x, z), z); this.yaw = yaw; this.path = null; this.arrived = false; }
  kill() { this.hp = 0; this.dead = true; this.hold(false); this.state = 'muerto'; this.atk = null; this.t0 = this.g.time; if (this.anim) { this.anim.dead = 0.001; this.anim.combat = false; this.anim.phase = null; } if (this.fire) this.fire.on = false; }
  knock() { this.kill(); this.dead = false; this.ko = true; this.hp = 5; this.wake = this.g.day * 24 + this.g.hour + 5; }
  engage(foe) { if (!this.alive || this.state === 'lucha' && this.foe === foe) return; if (!this.weapon) { this.flee(foe); return; } this.state = 'lucha'; this.foe = foe; this.path = null; this.cool = 0.7 + R() * 0.8; this.hold(true); if (foe.isPlayer) this.g.onCombat(this); if (this.d < 40 && !this.shouted) { this.shouted = true; this.g.audio.play('grito', this.pos); } }
  flee(from) { this.state = 'huir'; this.foe = from; this.path = null; this.fleeT = 14; }
  calm() { this.state = 'rutina'; this.foe = null; this.atk = null; this.sus = 0; this.path = null; this.arrived = false; this.shouted = false; if (this.weapon?.m !== 'lanza') this.hold(false); }

  /* ---------- bucle ---------- */
  update(dt) {
    if (this.gone) return; const g = this.g, P = g.player; const ref = g.cine ? g.cam.position : P.pos; this.d = dist2(this.pos, ref); if (this.ko && g.day * 24 + g.hour > this.wake) { this.ko = false; this.hp = this.maxHp * 0.6; this.dropBody(); this.calm(); }
    if (this.d < 44) this.ensureBody(this.d); else if (this.d > 58 && this.body) this.dropBody();
    if (this.dead || this.ko) { if (this.body) this.pose(dt); return; }
    const near = this.d < 78; if (!near && (this.i + g.frame) % 14) return; if (!near) dt *= 14;
    if (this.barkT > 0) this.barkT = Math.max(0, this.barkT - dt);
    if (this.bleed > 0) { this.bleed -= dt * 0.12; this.hp -= dt * 0.9; if (this.hp <= 0) { this.die(this.foe); return; } } this.sta = Math.min(100, this.sta + dt * (this.state === 'lucha' ? 9 : 25)); this.stun = Math.max(0, this.stun - dt);
    let want = 0; this.act = 'idle';
    if (this.busy) { this.yaw = dampAngle(this.yaw, Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z), 5, dt); if (['rezar', 'sentado', 'beber', 'herido'].includes(this.last)) this.act = this.last === 'beber' ? 'sentado' : this.last === 'rezar' ? 'idle' : this.last; }
    else if (this.state === 'lucha') want = this.fight(dt); else if (this.state === 'huir') want = this.run(dt); else if (this.state === 'alerta') want = this.search(dt); else want = this.routine(dt);
    if (!this.busy && this.state !== 'lucha' && near) this.sense(dt);
    this.move(want, dt); if (this.body) this.pose(dt);
  }

  /** Avanza por la ruta. Devuelve la velocidad deseada. */
  along(x, z, sp, stop = 0.45) {
    const g = this.g; const far = Math.hypot(x - this.pos.x, z - this.pos.z); if (far < stop) { this.path = null; return 0; }
    if (!this.path || Math.hypot(this.px - x, this.pz - z) > 1.6 || this.blocked > 1.1) { if (this.d > 78 || (this.snap && this.d > 40)) { this.place(x, z, this.yaw); return 0; } if (g.pathBudget <= 0) return 0; g.pathBudget--; this.blocked = 0; this.px = x; this.pz = z; const p = g.world.nav.path(this.pos.x, this.pos.z, x, z); this.path = p ? p.slice(1) : []; if (this.path.length) this.path[this.path.length - 1] = [x, z]; else this.path = [[x, z]]; this.k = 0; }
    let q = this.path[this.k]; while (q && Math.hypot(q[0] - this.pos.x, q[1] - this.pos.z) < 0.5 && this.k < this.path.length - 1) q = this.path[++this.k]; if (!q) return 0;
    this.hx = q[0] - this.pos.x; this.hz = q[1] - this.pos.z; return sp;
  }
  routine(dt) {
    const g = this.g, T = this.goal; let x, z, yaw, act;
    if (this.follow) { const f = this.follow.pos; this.arrived = false; return this.along(f.x, f.z, dist2(this.pos, f) > 7 ? 4 : 1.5, 2.4); }
    if (T) ({ x, z, yaw, act } = T); else if (this.def.ronda) { const r = this.def.ronda; if (this.wait > 0) { this.wait -= dt; this.act = 'mirar'; return 0; } const q = r[this.ron % r.length]; const s = this.along(q[0], q[1], 1.15, 0.8); if (dist2(this.pos, { x: q[0], z: q[1] }) < 0.9) { this.ron++; this.path = null; this.wait = 1.5 + R() * 4; } return s; }
    else { const h = g.hour, l = this.def.rut; let e = l[l.length - 1]; for (const q of l) if (q[0] <= h && (q[0] > e[0] || e[0] > h)) e = q; [x, z, yaw] = e[1]; act = e[2]; if (this.cur !== e) { this.cur = e; this.arrived = false; } if (g.hour > 21 && this.def.fac === 'ciudad' && !this.def.key && !g.flags.asedio) act = act === 'mirar' ? 'idle' : act; }
    if (this.arrived && Math.hypot(x - this.pos.x, z - this.pos.z) > 1.4) this.arrived = false;
    if (!this.arrived) { const s = this.along(x, z, T?.run ? 3.9 : 1.3, 0.4); if (Math.hypot(x - this.pos.x, z - this.pos.z) < 0.45) { this.arrived = true; this.path = null; if (T?.cb) { const cb = T.cb; T.cb = null; cb(this); } } else if (s === 0 && !this.path) this.act = 'mirar'; return s; }
    if (['sentado', 'dormir', 'beber'].includes(act)) { this.pos.x = damp(this.pos.x, x, 4, dt); this.pos.z = damp(this.pos.z, z, 4, dt); this.still = true; } if (yaw !== undefined) this.yaw = dampAngle(this.yaw, yaw, 4, dt); this.act = act || 'mirar';
    if (act === 'martillar' && this.d < 40 && Math.sin((this.anim?.t || 0) * 4.2) > 0.985 && !this.clk) { this.clk = 1; g.audio.play('yunque', this.pos); g.world.parts.clash(...g.hint(this.pos, this.yaw, 0.75, 0.95), 5); } if (this.clk) { this.clk -= dt * 2; if (this.clk < 0) this.clk = 0; } return 0;
  }
  run(dt) { this.fleeT -= dt; const f = this.foe?.pos; if (!f || this.fleeT < 0) { this.calm(); return 0; } this.act = 'mirar'; if (dist2(this.pos, f) > 22) { this.act = 'miedo'; return 0; } if (!this.path || this.k >= this.path.length - 1) { const a = Math.atan2(this.pos.x - f.x, this.pos.z - f.z) + (R() - 0.5) * 1.4, s = this.g.world.nav.snap(this.pos.x + Math.sin(a) * 12, this.pos.z + Math.cos(a) * 12), n = this.g.world.nav; if (s) return this.along(n.w(s[0]), n.w(s[1]), 4.1); } return this.along(this.px, this.pz, 4.1); }
  search(dt) { this.alertT -= dt; const l = this.lastSeen; if (this.alertT < 0 || !l) { this.calm(); return 0; } this.act = 'mirar'; if (dist2(this.pos, l) < 1.2) return 0; return this.along(l.x, l.z, 1.7, 1); }

  /** Percepción de enemigos y del jugador que se esconde. */
  sense(dt) {
    this.think -= dt; if (this.think > 0) return; const step = 0.2; this.think = step; const g = this.g, P = g.player; if (this.act === 'dormir') return;
    for (const a of g.actors) { if (a === this || !a.alive || !g.hostile(this, a)) continue; const d = dist2(this.pos, a.pos); if (d < 13 && this.sees(a.pos, 1.5)) { this.engage(a); return; } }
    if (!P.alive || g.cine) return; const host = g.hostile(this, P); if (!host || this.spar) { this.sus = 0; return; }
    if (g.asleep && this.fac === 'moros') return; const v = this.visible(P); if (v > 0) { this.lastSeen = { x: P.pos.x, z: P.pos.z }; this.sus = Math.min(1, this.sus + v * step); } else { const noise = P.noise * (1 - clamp(this.d / (P.noise * 11 + 0.1))); if (noise > 0.15) { this.sus = Math.min(0.75, this.sus + noise * 0.5 * step); this.lastSeen = { x: P.pos.x, z: P.pos.z }; } else this.sus = Math.max(0, this.sus - 0.08 * step); }
    if (this.sus >= 1) { this.engage(P); for (const a of g.actors) if (a !== this && a.alive && a.fac === this.fac && g.hostile(a, P) && dist2(a.pos, this.pos) < 16 && a.state !== 'lucha') { a.sus = Math.max(a.sus, 0.7); a.lastSeen = this.lastSeen; if (a.sees(P.pos, 1.2) || dist2(a.pos, this.pos) < 9) a.engage(P); } } else if (this.sus > 0.42 && this.state === 'rutina') { this.state = 'alerta'; this.alertT = 9; this.path = null; if (this.d < 25) g.audio.play('murmullo', this.pos, 2); }
  }
  /** Rapidez con la que detecta al jugador (1/s). */
  visible(P) { const g = this.g, range = lerp(30, 9, g.world.sky.night) * (P.torch ? 2.2 : 1), d = this.d; if (d > range + 2) return 0; const a = Math.abs(wrapAngle(Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z) - this.yaw)); if (a > 1.15 && d > 1.6) return 0; if (!this.sees(P.pos, P.crouch ? 0.7 : 1.4)) return 0; const k = clamp(1 - d / range); return (0.25 + k * k * 4.2) * (P.crouch ? 0.42 : 1) * (1 - P.stealth * 0.035) * (P.bush ? 0.35 : 1); }
  sees(p, h) { const r = this.g.world.phys.ray(this.pos.x, this.pos.y + 1.55, this.pos.z, p.x, (p.y ?? this.pos.y) + h, p.z); return !r || r.t > 0.97; }

  /* ---------- combate ---------- */
  fight(dt) {
    const g = this.g, f = this.foe; if (!f || !(f.isPlayer ? f.alive : f.alive) || (f.isPlayer && g.truce && !this.mad) || (!f.isPlayer && !g.hostile(this, f))) { const o = g.actors.find((a) => a !== this && a.alive && g.hostile(this, a) && dist2(a.pos, this.pos) < 16); if (o) { this.foe = o; return 0; } if (f?.isPlayer || !g.hostile(this, g.player) || this.d > 20) { this.calm(); return 0; } this.foe = g.player; return 0; }
    const dx = f.pos.x - this.pos.x, dz = f.pos.z - this.pos.z, d = Math.hypot(dx, dz), alc = this.weapon?.alc ?? 1.6; if (f.isPlayer && (d > 46 || (g.noCombat && !this.duel))) { this.state = 'alerta'; this.alertT = 8; this.lastSeen = { x: f.pos.x, z: f.pos.z }; return 0; }
    const turn = this.atk?.ph === 'strike' ? 2 : this.stun ? 1 : 9; this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), turn, dt);
    if (this.atk) { this.swing(dt, d); return this.atk && this.atk.ph !== 'recover' && d > alc * 0.72 ? 1.9 : 0; }
    if (this.stun > 0) return 0; this.cool -= dt; this.strafe = (this.strafe ?? 0) - dt; if (this.strafe < 0) { this.strafe = 1 + R() * 1.8; this.side = R() < 0.4 ? 0 : R() < 0.5 ? 1 : -1; } this.gt = (this.gt ?? 0) - dt; if (this.gt < 0) { this.gt = 0.6 + R() * 1.6; this.guard = Math.floor(R() * 4); }
    const ring = f.isPlayer && g.attackers(this) >= g.maxAtk ? 3.6 : alc * 0.92; if (d > ring + 0.35) { if (d > 4 || !this.sees(f.pos, 1.2)) return this.along(f.pos.x, f.pos.z, d > 5 ? 4.3 : 2.6, ring); this.hx = dx; this.hz = dz; return 2; }
    if (this.cool <= 0 && this.sta > 22 && d < alc + 0.25 && !(f.isPlayer && g.attackers(this) >= g.maxAtk)) { this.start(Math.floor(R() * 4)); return 0; }
    if (d < ring - 0.45) { this.hx = -dx; this.hz = -dz; return 1.1; } if (this.side) { this.hx = dz * this.side; this.hz = -dx * this.side; return 0.85; } return 0;
  }
  start(dir, quick = 1) { this.guard = dir; this.atk = { ph: 'wind', dir, t: lerp(0.74, 0.44, clamp(this.skill / 14)) * quick / (this.weapon?.vel ?? 1), hit: false }; this.sta -= 15; }
  swing(dt, d) {
    const a = this.atk, f = this.foe; a.t -= dt; if (a.t > 0) return;
    if (a.ph === 'wind') { a.ph = 'strike'; a.t = 0.17; this.g.audio.play('tajo', this.pos); }
    else if (a.ph === 'strike') { if (!a.hit) { a.hit = true; const alc = (this.weapon?.alc ?? 1.6) + 0.35, ang = Math.abs(wrapAngle(Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z) - this.yaw)); if (d < alc && ang < 0.75) f.receive(this, { dir: a.dir, dmg: (this.weapon?.dmg ?? 8) * (0.75 + this.skill * 0.035) * (0.85 + R() * 0.3) * (f.isPlayer ? this.g.diffDmg : 1), pen: this.weapon?.pen ?? 0 }); } if (this.atk !== a) return; a.ph = 'recover'; a.t = 0.42; }
    else { this.atk = null; const combo = R() < this.skill * 0.035 && this.sta > 40; this.cool = combo ? 0.05 : lerp(2.3, 0.9, clamp(this.skill / 14)) * (0.7 + R() * 0.7); if (combo) this.start((a.dir + 1 + Math.floor(R() * 3)) % 4, 0.8); }
  }
  /** Recibe un golpe. Devuelve 'parado', 'herido' o 'muerto'. */
  receive(att, h) {
    if (!this.alive) return null; const g = this.g, pl = att.isPlayer, aware = this.state === 'lucha'; if (pl) g.onAssault(this); if (!this.alive) return null;
    const facing = Math.abs(wrapAngle(Math.atan2(att.pos.x - this.pos.x, att.pos.z - this.pos.z) - this.yaw)) < 1.3; let block = 0; if (aware && facing && !this.stun && this.weapon && this.sta > 12 && this.atk?.ph !== 'strike' && !h.master && !h.shot) { block = 0.16 + this.skill * 0.042 - (att.skillW ?? att.skill ?? 3) * 0.02 + (this.guard === h.dir ? 0.3 : -0.06) + (this.shield ? 0.14 : 0) - (this.atk ? 0.12 : 0) - (h.riposte ? 0.35 : 0) - (h.combo || 0) * 0.07; } if (h.shot && this.shield && facing && aware) block = 0.55;
    const py = this.pos.y + 1.25, mx = lerp(this.pos.x, att.pos.x, 0.3), mz = lerp(this.pos.z, att.pos.z, 0.3);
    if (R() < block) { this.sta -= h.dmg * 0.85; g.audio.play(this.shield && R() < 0.6 ? 'madera' : 'choque', this.pos); g.world.parts.clash(mx, py, mz, 12); this.atk = null; this.blk = 0.32; this.guard = h.dir; if (this.sta <= 0) { this.stun = 1.1; this.sta = 25; } else if (R() < this.skill * 0.022) this.cool = 0; return 'parado'; }
    const ar = this.armor * (1 - (h.pen || 0)) * (h.point ? 0.6 : 1); let dmg = h.dmg * (34 / (34 + ar)) * (aware || h.shot ? 1 : 1.7) * (h.master ? 1.7 : h.riposte ? 1.35 : 1) * (h.head ? 2.1 : 1); this.hp -= dmg; this.stun = Math.max(this.stun, h.master ? 0.9 : 0.36); this.atk = null; if (dmg > 13 && R() < 0.35) this.bleed = Math.max(this.bleed, 0.8); if (h.poison) this.bleed = Math.max(this.bleed, 4); if (this.anim) { this.anim.hit = 0.32; this.anim.hitDir = h.dir === 1 ? -1 : 1; }
    // Retroceso físico estilo GTA IV al recibir impacto pesado
    const kdx = this.pos.x - att.pos.x, kdz = this.pos.z - att.pos.z, kl = Math.hypot(kdx, kdz) || 1;
    const kb = clamp(dmg * 0.14, 1.1, 4.6); this.vx += (kdx / kl) * kb; this.vz += (kdz / kl) * kb;
    g.audio.play('carne', this.pos); if (this.hp > 0) g.audio.play(this.fem ? 'quejido_f' : 'quejido', this.pos); g.world.parts.blood(this.pos.x, py, this.pos.z, this.pos.x - att.pos.x, this.pos.z - att.pos.z, 10); if (ar > 12) g.world.parts.clash(mx, py, mz, 4);
    if (this.hp <= 0) { this.die(att); return 'muerto'; } if (this.yieldAt && this.hp < this.maxHp * this.yieldAt) { this.hp = Math.max(this.hp, 8); g.onYield(this); return 'herido'; }
    if (!aware) this.engage(att); else if (!pl && !this.foe?.alive) this.foe = att; return 'herido';
  }
  die(att) { if (this.dead) return; if (this.spar) { this.hp = 6; this.g.onYield(this); return; } this.kill(); this.g.audio.play('muerte', this.pos); this.g.audio.play('caida', this.pos); this.g.onDeath(this, att); }

  /* ---------- física y pose ---------- */
  move(want, dt) {
    const g = this.g, ph = g.world.phys; if (want && (this.hx || this.hz)) {
      let l = Math.hypot(this.hx, this.hz) || 1, ux = this.hx / l, uz = this.hz / l; for (const a of g.near) { if (a === this || !a.alive) continue; const ex = this.pos.x - a.pos.x, ez = this.pos.z - a.pos.z, d = Math.hypot(ex, ez); if (d < 0.95 && d > 0.01) { ux += (ex / d) * (0.95 - d) * 1.6 + (ez / d) * 0.25; uz += (ez / d) * (0.95 - d) * 1.6 - (ex / d) * 0.25; } }
      this.vx = damp(this.vx, ux * want, 8, dt); this.vz = damp(this.vz, uz * want, 8, dt); if (this.state !== 'lucha' || want > 2.2) this.yaw = dampAngle(this.yaw, Math.atan2(this.hx, this.hz), 7, dt);
      if ((this.dt = (this.dt || 0) - dt) < 0) { this.dt = 0.3; for (const o of g.world.doors) if (o.target === 0 && !o.broken && !(o.big && o.barred) && Math.abs(o.x - this.pos.x) < 1.7 && Math.abs(o.z - this.pos.z) < 1.7) { g.world.toggleDoor(o, this.pos); g.audio.play('puerta', { x: o.x, y: o.y, z: o.z }, 0.7); o.shut = 5; } }
    } else { this.vx = damp(this.vx, 0, 10, dt); this.vz = damp(this.vz, 0, 10, dt); }
    // Empujón físico estilo GTA IV si el jugador choca corriendo contra un peatón
    const P = g.player;
    if (this.d < 0.85 && !g.cine && !this.busy && this.alive && this.state === 'rutina') {
      const pSp = Math.hypot(P.vel.x, P.vel.z);
      if (pSp > 3.6 && (this.shoveCD || 0) <= 0) {
        this.shoveCD = 4.5;
        const ex = this.pos.x - P.pos.x, ez = this.pos.z - P.pos.z, el = Math.hypot(ex, ez) || 1;
        this.vx += (ex / el) * 3.8; this.vz += (ez / el) * 3.8;
        if (this.anim) { this.anim.hit = 0.28; this.anim.hitDir = R() < 0.5 ? -1 : 1; }
        g.audio.play(this.fem ? 'quejido_f' : 'quejido', this.pos, 0.55);
        const line = g.pick(['¡Eh! ¡Mira por dónde corres, bestia!', '¡Cuidado, pardiez! ¿Llevas al diablo detrás?', '¡Quita de encima, borracho!', '¡Vaya modos por la rúa!']);
        this.barkT = 2.4; g.ui.bark(this.name, line);
      }
    }
    if (this.shoveCD > 0) this.shoveCD -= dt;
    const ox = this.pos.x, oz = this.pos.z, v = Math.hypot(this.vx, this.vz); if (v > 0.02) { this.still = false; this.pos.x += this.vx * dt; this.pos.z += this.vz * dt; if (this.d < 60) { ph.resolve(this.pos, 0.27, this.pos.y); const pd = this.d; if (pd < 0.62 && !g.cine) { const k = 0.62 / Math.max(pd, 0.05); this.pos.x = P.pos.x + (this.pos.x - P.pos.x) * k; this.pos.z = P.pos.z + (this.pos.z - P.pos.z) * k; } } this.pos.y = damp(this.pos.y, ph.ground(this.pos.x, this.pos.z, this.pos.y, 0.6), 14, dt); const real = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4); this.blocked = want > 0.3 && real < want * 0.25 ? (this.blocked || 0) + dt : 0; this.speed = real; } else this.speed = 0;
    if (this.d < 50 || v) this.snap = false;
  }
  pose(dt) {
    const g = this.g, b = this.body, A = this.anim, P = g.player; b.root.position.copy(this.pos); b.root.rotation.y = this.yaw; const l = this.busy ? 0 : this.d < 5.5 ? 0 : this.d < 16 ? 1 : this.d < 36 ? 2 : 3; b.setLod(l); const vis = g.inView(this.pos, 1.6); b.root.visible = vis || this.d < 4; if (!b.root.visible && this.d > 6) { this.skip = (this.skip || 0) + dt; if (this.skip < 0.25) return; dt = this.skip; this.skip = 0; } else if (this.d > 26 && !this.busy) { this.skip = (this.skip || 0) + dt; if (this.skip < (this.d > 44 ? 0.08 : 0.045)) return; dt = this.skip; this.skip = 0; }
    A.speed = this.speed; A.act = this.act; if (!this.busy) this.last = this.act; A.combat = this.state === 'lucha'; A.dir = this.atk ? this.atk.dir : this.guard; A.phase = this.atk ? this.atk.ph : null; this.blk = Math.max(0, (this.blk || 0) - dt); A.block = this.blk > 0 ? 1 : 0; if (this.speed > 0.3 && this.weapon?.m === 'lanza' && this.state !== 'lucha') A.act = 'guardia';
    const see = this.d < 5.5 && !this.dead && this.act !== 'dormir' && this.act !== 'rezar', dy = wrapAngle(Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z) - this.yaw); A.lookY = damp(A.lookY, see && Math.abs(dy) < 1.5 ? clamp(dy, -1, 1) : 0, 5, dt); A.lookX = damp(A.lookX, see ? clamp(-Math.atan2(P.eye - 0 - (this.pos.y + b.eyeH), Math.max(0.6, this.d)), -0.5, 0.5) : 0, 5, dt);
    const speakingNow = (this.busy && !g.talk.nuno && g.talk.speaking > 0) || this.barkT > 0;
    A.talk = speakingNow ? 1 : 0;
    A.mouth = speakingNow ? (g.audio.mouth || 0) : 0;
    A.update(dt); if (this.act === 'dormir' && this.still) b.root.position.y = this.pos.y + 0.12;
    if (this.fire) { const w = new THREE.Vector3(0, 0.02, 0.5).applyMatrix4(this.tor.matrixWorld); this.fire.x = w.x; this.fire.y = w.y; this.fire.z = w.z; }
  }
  save() { return { d: this.dead ? 1 : 0, k: this.ko ? this.wake : 0, h: Math.round(this.hp), g: this.gone ? 1 : 0, l: this.loot, o: this.oro, s: this.stock, p: [+this.pos.x.toFixed(1), +this.pos.z.toFixed(1), +this.yaw.toFixed(2)] }; }
  load(s) { this.hp = s.h; this.gone = !!s.g; this.loot = s.l; this.oro = s.o; if (s.s) this.stock = s.s; this.place(...s.p); if (s.d) { this.dead = true; this.state = 'muerto'; } if (s.k) { this.ko = true; this.wake = s.k; } }
}
