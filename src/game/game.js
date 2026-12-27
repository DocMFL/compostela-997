// Núcleo del juego: bucle, tiempo, interacción, delitos, misiones, escenas y guardado.
import * as THREE from 'three';
import { clamp, damp, lerp, makeRng, hashStr, wrapAngle, smooth } from '../core/util.js';
import { MODEL } from '../render/assets.js';
import { MAT } from '../render/textures.js';
import { makeWeapon } from '../characters/weapons.js';
import { PLACES, MARKERS, WALL, CITY_H } from '../world/layout.js';
import { inPolygon } from '../core/util.js';
import { Actor, dist2 } from './actor.js';
import { Player } from './player.js';
import { NPCS, CROWD, FOES, CHESTS, HERBS, ITEMS, at } from './data.js';
import { QUESTS, PROLOGO, talk, almanzorTalk, epilogo, ALMANZOR, siegeMoro, siegeGuard, rumor } from './story.js';
import { lockpick, dice, alchemy } from './minigames.js';
import { Cinematics } from './cinematics.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = Math.random, KEY = 'compostela997';
const LOCK = ['', 'sencilla', 'buena', 'difícil'];
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(`${KEY}.${k}`)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`${KEY}.${k}`, JSON.stringify(v)); return true; } catch { return false; } } };

export class Game {
  constructor({ world, post, renderer, cam, audio, ui, opt }) {
    Object.assign(this, { world, post, renderer, cam, audio, ui, opt }); ui.g = this; world.scene.add(cam); this.mode = 'menu'; this.time = 0; this.frame = 0; this.slow = 0; this.combat = 0; this.near = []; this.frustum = new THREE.Frustum(); this.arrows = []; this.herbs = []; this.timers = []; this.camHeld = false; this.noLock = false; this.fadeK = 1; this.barkT = 8;
    this.cinematics = new Cinematics(this);
    this.input = { keys: new Set(), hits: new Set(), dx: 0, dy: 0, lmb: false, rmb: false, hit: (k) => this.input.hits.has(k) }; this.exp = 1.65; this.placeHerbs(); this.binds(); const b = world.api.bells[0].position; world.interact.push({ type: 'campana', id: 'campana', x: b.x + 2.2, y: world.phys.ground(b.x + 2.2, b.z, CITY_H + 1, 0.5) + 1.2, z: -10 + 4.6, name: 'Soga de la campana' }); const c = at('moros', 0, 7); world.interact.push({ type: 'caldero', id: 'caldero', x: c[0], y: world.terrain.heightAt(c[0], c[1]) + 0.6, z: c[1], name: 'Caldero del campamento' }); this.rope(b);
    const L = world.interact.find((q) => q.type === 'documento'); this.letter = new THREE.Group(); const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), new THREE.MeshStandardMaterial({ color: 0xcdb98c, roughness: 0.95, side: THREE.DoubleSide })), wx = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.006, 12), new THREE.MeshStandardMaterial({ color: 0x1f5a2c, roughness: 0.4 })); pg.rotation.set(-Math.PI / 2, 0, 0.35); wx.position.set(0.02, 0.004, 0.09); this.letter.add(pg, wx); this.letter.position.set(L.x - 0.1, L.y - 0.05, L.z + 0.1); world.scene.add(this.letter);
    world.sky?.attachAll(world.scene);
    this.reset();
  }
  rope(b) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 9, 6), new THREE.MeshStandardMaterial({ color: 0x9a8258, roughness: 1 })); m.position.set(b.x + 2.2, CITY_H + 5.4, -5.4); this.world.scene.add(m); }
  crowdCap() { return { baja: 26, media: 50, alta: 72, ultra: 82 }[this.opt?.calidad] ?? 72; }
  applyCrowd() { const cap = this.crowdCap(); for (const a of this.actors || []) if (a.crowdIdx !== undefined) { const hide = !!this.flags?.exodo || a.crowdIdx >= cap; if (a.gone !== hide) { a.gone = hide; if (hide) a.dropBody(); } } }

  /* ================= partida ================= */
  reset() {
    this.cinematics?.stop(false);
    for (const a of this.actors || []) a.dropBody(); for (const a of this.arrows) a.m.removeFromParent(); this.arrows = []; this.timers = []; this.flags = {}; this.quests = {}; this.log = []; this.day = 1; this.hour = 9.2; this.reput = { ciudad: 0, guardia: 0, iglesia: 0 }; this.bounty = 0; this.wanted = false; this.wantedLevel = 0; this.wantEvading = false; this.asleep = false; this.truce = false; this.timeLock = false; this.siege = null; this.contest = null; this.spying = null; this.chests = {}; this.known = new Set(MARKERS.filter((m) => m.known).map((m) => m.id)); this.track = null; this.talkS = null; this.talk = null; this._afterTalk = null; this.slow = 0; this.combat = 0; this.cine = false; this.camHeld = false; this.barkT = 9;
    if (this.player) { this.player.body?.dispose(); this.player.arms?.dispose(); this.player.rig.removeFromParent(); if (this.player.torch) this.player.toggleTorch(); }
    this.player = new Player(this); this.player.pos.y = this.world.terrain.heightAt(-46, 288);
    const cap = this.crowdCap(), baseN = NPCS.length;
    this.actors = [
      ...NPCS.map((d, i) => new Actor(this, d, i)),
      ...CROWD.map((d, i) => { const a = new Actor(this, d, baseN + i); a.crowd = true; a.crowdIdx = i; if (i >= cap) a.gone = true; return a; }),
      ...FOES.map((d, i) => new Actor(this, d, baseN + CROWD.length + i)),
    ];
    for (const h of this.herbs) this.showHerb(h, true); for (const d of this.world.doors) { d.broken = false; d.barred = false; d.target = d.open = 0; d.unlocked = false; d.group.rotation.y = d.base; d.group.visible = true; d.col.on = true; } this.gate(false); this.world.sky.red = 0; this.world.sky.targetRain = 0; this.world.sky.targetCloud = 0.56;
  }
  gate(open, k) {
    for (const g of k ? [k] : ['sur', 'este']) { this.world.setGate(g, open); for (const d of this.world.api.gates[g]) d.barred = !open; }
    if (open && (!k || k === 'sur') && this.flags?.dentro && !this.flags.cinePuerta && (this.mode === 'talk' || this.mode === 'juego')) {
      this.flags.cinePuerta = 1;
      const run = () => this.cinematics.gateOpen(() => this.enter());
      if (this.mode === 'talk') this._afterTalk = run; else run();
    }
  }
  newGame() {
    this.ui.closeAll(); this.reset(); this.player.dress();
    this.cinematics.intro(PROLOGO, () => {
      this.stage('cenizas', 10); this.enter();
      this.ui.note('<b>WASD</b> moverse · <b>Mayús</b> correr · <b>C</b> agacharse · <b>E</b> interactuar', 'ayuda', 9);
      this.later(() => this.ui.note('<b>I</b> inventario · <b>J</b> diario · <b>M</b> mapa · <b>K</b> habilidades · <b>Esc</b> pausa', 'ayuda', 9), 9);
    });
  }
  enter() { this.mode = 'juego'; this.ui.hudOn(true); this.fadeK = Math.max(this.fadeK, 0.6); this.fadeTo = 0; this.lockMouse(); }
  lockMouse() { if (this.noLock || document.pointerLockElement === this.renderer.domElement) return; try { this.renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch {} }

  save(name, slot = 'manual') {
    if (this.siege || this.truce || this.flags.final || this.player.dead) { if (slot !== 'auto') this.ui.note('Ahora no se puede guardar.'); return false; } const s = { v: 1, name, t: Date.now(), flags: this.flags, quests: this.quests, log: this.log, day: this.day, hour: this.hour, reput: this.reput, bounty: this.bounty, chests: this.chests, known: [...this.known], track: this.track, lock: this.timeLock, asleep: this.asleep, p: this.player.save(), a: Object.fromEntries(this.actors.filter((a) => !a.temp && !a.crowd).map((a) => [a.id, a.save()])), h: this.herbs.map((h, i) => (h.out ? [i, h.back] : 0)).filter(Boolean), doors: this.world.doors.map((d, i) => (d.unlocked ? i : -1)).filter((i) => i >= 0) };
    const l = store.get('saves', []), cap = { auto: 2, manual: 6 }[slot]; l.unshift({ slot, ...s }); let n = 0; const keep = l.filter((q) => q.slot !== slot || ++n <= cap); if (!store.set('saves', keep)) { this.ui.note('No hay espacio para guardar.'); return false; } this.ui.note(slot === 'auto' ? 'Partida guardada' : `Partida guardada: ${name}`, 'guardado'); return true;
  }
  saves() { return store.get('saves', []); }
  load(i) {
    const s = this.saves()[i]; if (!s) return; this.ui.clean(); this.reset(); const c = structuredClone(s); for (const k of ['flags', 'quests', 'log', 'day', 'hour', 'reput', 'bounty', 'chests', 'track', 'asleep']) this[k] = c[k]; this.timeLock = c.lock; this.known = new Set(c.known); this.player.load(c.p); for (const a of this.actors) if (c.a[a.id]) a.load(c.a[a.id]); for (const [k, b] of c.h) { this.herbs[k].out = true; this.herbs[k].back = b; this.showHerb(this.herbs[k], false); } for (const k of c.doors) { const d = this.world.doors[k]; d.unlocked = true; } if (this.flags.dentro) this.gate(true); this.applyFlags(); this.player.dirty = false; this.player.dress(); this.fadeK = 1; this.ui.closeAll(); this.enter();
  }
  applyFlags() { const F = this.flags; if (F.elvira === 'ciudad') this.elviraCiudad(); if (F.elvira === 'fuera') this.npc('elvira').gone = true; if (this.asleep) this.sleepCamp(); if (F.exodo) this.emptyCity(); if (F.xan === 'reclutado') this.npc('xan').go({ x: 6, z: 70, yaw: 0, act: 'mirar' }); this.applyCrowd(); }

  /* ================= utilidades ================= */
  npc(id) { return this.actors.find((a) => a.id === id); }
  pick(l) { return l[Math.floor(R() * l.length)]; }
  later(f, t = 0.05) { this.timers.push({ t, f }); }
  rep(k, n) { this.reput[k] = clamp((this.reput[k] || 0) + n, -100, 100); }
  hint(p, yaw, f, y) { return [p.x + Math.sin(yaw) * f, p.y + y, p.z + Math.cos(yaw) * f]; }
  inView(p, r) { this.sph ??= new THREE.Sphere(); this.sph.center.set(p.x, p.y + 0.9, p.z); this.sph.radius = r; return this.frustum.intersectsSphere(this.sph); }
  surface(p) { const i = this.world.insideAt(p.x, p.y + 1, p.z); if (i) return i.id === 'basilica' || i.big ? 'paso_piedra' : 'paso_madera'; const k = this.world.terrain.kindAt(p.x, p.z); return k[2] > 0.5 ? 'paso_piedra' : k[1] > 0.5 ? 'paso_tierra' : 'paso_hierba'; }
  inCity(p = this.player.pos) { return inPolygon(WALL, p.x, p.z); }
  get maxAtk() { return this.opt.dif === 'historia' ? 1 : 2; }
  get diffDmg() { return ({ historia: 0.55, normal: 0.9, dura: 1.3 }[this.opt.dif] ?? 0.9) * (this.spying ? 0.3 : 1); }
  attackers(x) { let n = 0; for (const a of this.near) if (a !== x && a.alive && a.foe === this.player && a.state === 'lucha' && (a.atk || a.d < 2.4)) n++; return n; }
  get noCombat() { return this.cine || this.mode === 'talk'; }
  hostile(a, b) {
    if (b.isPlayer) [a, b] = [b, a]; if (a.isPlayer) { if (b.mad) return true; if (this.truce) return false; return b.fac === 'moros' || (b.fac === 'bandidos') || (this.wanted && b.fac === 'guardia'); }
    if (this.truce) return false; const s = new Set([a.fac, b.fac]); if (a.fac === b.fac || s.has('corte')) return false; if (s.has('guardia')) return s.has('moros') || s.has('bandidos'); if (s.has('moros')) return !!this.siege && (s.has('ciudad') || s.has('iglesia')); return false;
  }

  /* ================= misiones ================= */
  stage(q, v) {
    const cur = this.quests[q] ?? 0; if (v === undefined) return cur; if (v <= cur) return cur; this.quests[q] = v; const Q = QUESTS[q], st = Q.st[v]; if (st?.txt) this.log.push({ q, v, d: this.day, h: this.hour }); if (cur === 0) this.ui.quest('Nueva misión', Q.n); else if (v >= 100) { this.ui.quest('Misión cumplida', Q.n); this.player.xp('vitalidad', 25); } if (st?.obj) this.ui.note(st.obj, 'objetivo', 7); if (Q.main && v < 100) this.track = q; this.audio.play('mision');
    if (v === 100 && this.track === q) this.track = null; if (Q.main && v < 100 && !['campanas'].includes(q)) this.later(() => { if (this.mode === 'juego' && !this.combat) this.save(`${Q.n}`, 'auto'); }, 1.5); if (q === 'concha' && v === 20) this.player.xp('sigilo', 10); return v;
  }
  /** Puntos activos en brújula y mapa. */
  marks() { const o = []; for (const q in this.quests) { const v = this.quests[q], s = QUESTS[q].st[v]; if (!s || v >= 100) continue; let p = null; if (s.npc) { const a = this.npc(s.npc); if (a && !a.gone) p = [a.pos.x, a.pos.z]; } else if (typeof s.mark === 'function') p = s.mark(this); else p = s.mark; if (q === 'exodo' && v === 10) { const F = this.flags; if (!F.exBalsamo) o.push({ q, p: PLACES.antealtares, main: 1 }); if (!F.exHierro) o.push({ q, p: this.player.has('hierro_sar') ? PLACES.herreria : PLACES.bandidos, main: 1 }); if (!F.exPaio) o.push({ q, p: [this.npc('paio').pos.x, this.npc('paio').pos.z], main: 1 }); continue; } if (p) o.push({ q, p, main: QUESTS[q].main }); } return o; }
  clues() { const F = this.flags; return ['pistaLacre', 'pistaLetra', 'pistaSello', 'pistaRumor'].filter((k) => F[k]).length + (F.pistaLibrea ? 0.5 : 0); }
  clue(k, t) { if (this.flags[k]) return; this.flags[k] = 1; this.log.push({ q: 'judas', d: this.day, h: this.hour, t }); this.ui.note(`<b>Pista:</b> ${t}`, 'objetivo', 8); this.audio.play('mision'); this.player.xp('oratoria', 12); if (this.stage('judas') === 10 && this.clues() >= 2) this.stage('judas', 20); }
  checkExodo() { const F = this.flags; if (this.stage('exodo') === 10 && F.exBalsamo && F.exHierro && F.exPaio) this.stage('exodo', 20); }
  jailNpc(id) { const a = this.npc(id); a.gone = true; a.dropBody(); }
  elviraCiudad() { this.npc('elvira').go({ x: 11, z: 21.5, yaw: -1.2, act: 'mirar' }); }
  emptyCity() { for (const a of this.actors) if ((a.fac === 'ciudad' || a.fac === 'iglesia') && !['martino', 'guilhem', 'xan'].includes(a.id)) { a.gone = true; a.dropBody(); } if (!this.flags.guilhem) this.npc('guilhem').gone = true; if (this.flags.xan !== 'reclutado') this.npc('xan').gone = true; if (this.flags.guilhem) this.npc('guilhem').go({ x: -5, z: 71, yaw: 0, act: 'mirar' }); }

  /** Comprobaciones periódicas de la historia. */
  watch() {
    this.letter.visible = !this.flags.cartaCogida;
    const F = this.flags, P = this.player, p = P.pos, c = this.stage('cenizas'), dg = Math.hypot(p.x - PLACES.granja[0], p.z - PLACES.granja[1]), r = this.npc('raider');
    if (c === 10 && dg < 62) { this.stage('cenizas', 20); this.audio.play('quejido_f', { x: PLACES.granja[0], y: 6, z: PLACES.granja[1] }, 4); } if ((c === 10 || c === 20) && (r.dead || r.ko)) this.stage('cenizas', 30); if (c === 10 && Math.hypot(p.x, p.z - 90) < 9) this.quests.cenizas = 11, this.ui.note('Habla con Lope, el guardia.', 'objetivo');
    for (const m of MARKERS) if (!this.known.has(m.id)) { const q = PLACES[m.id]; if (Math.hypot(p.x - q[0], p.z - q[1]) < (m.id === 'moros' ? 60 : 24)) { this.known.add(m.id); this.ui.place(m.name); this.audio.play('papel'); } }
    if (P.has('hierro_sar') && !F.hierroSabe) F.hierroSabe = 1; const s = this.npc('sancho'); if (s.dead) F.sanchoMuerto = 1; if (s.ko) F.sanchoKo = 1;
    if (this.stage('niebla') === 10 && P.has('carta')) this.stage('niebla', 20); if (this.asleep && this.stage('niebla') > 10 && Math.hypot(p.x - PLACES.moros[0], p.z - PLACES.moros[1]) > 90) { this.asleep = false; for (const a of this.actors) if (a.fac === 'moros') { a.goal = null; if (a.state === 'rutina') a.arrived = false; } }
    if (this.bounty > 0 && !this.wanted && !this.siege && this.mode === 'juego') { const g = this.near.find((a) => a.fac === 'guardia' && a.alive && a.state === 'rutina' && a.d < 16 && (a.follow || a.sees(p, 1.5))); if (g) { g.follow = P; if (g.d < 2.7) { g.follow = null; this.startTalk(g, () => talk(this, '_arresto')); } } }
    // Sistema de persecución y enfriamiento estilo GTA IV (niveles 1..4)
    const chasing = this.near.some((a) => a.fac === 'guardia' && a.alive && (a.state === 'lucha' || a.state === 'alerta') && a.d < 34);
    this.wantEvading = !!(this.wanted && !chasing);
    if (this.wanted && !chasing) {
      this.wantT = (this.wantT || 0) + 0.25;
      const cool = 16 + (this.wantedLevel || 1) * 5;
      if (this.wantT > cool) {
        this.wantT = 0;
        this.wantedLevel = Math.max(0, (this.wantedLevel || 1) - 1);
        if (this.wantedLevel <= 1) {
          this.wanted = false; this.wantedLevel = this.bounty > 0 ? 1 : 0;
          for (const a of this.actors) if (a.fac === 'guardia') { a.mad = false; if (a.state === 'alerta') a.calm(); }
          this.ui.note('Has despistado a la guardia compostelana.', 'ayuda', 4.5);
        }
      }
    } else if (chasing) { this.wantT = 0; this.lastCrime = { x: p.x, z: p.z }; }
    if (this.siege) this.siegeTick(0.25); if (this.contest) this.contestTick();
  }

  /* ================= delitos y búsqueda estilo GTA IV ================= */
  witnesses(r = 16) { return this.near.filter((a) => a.alive && a.d < r && ['ciudad', 'guardia', 'iglesia'].includes(a.fac) && a.act !== 'dormir' && a.sees(this.player.pos, 1.4) && Math.abs(wrapAngle(Math.atan2(this.player.pos.x - a.pos.x, this.player.pos.z - a.pos.z) - a.yaw)) < 1.85); }
  setWanted(lvl) {
    const prev = this.wantedLevel || 0;
    this.wantedLevel = Math.max(prev, clamp(lvl, 0, 4));
    if (this.wantedLevel >= 2) this.wanted = true;
    this.wantT = 0;
    this.lastCrime = { x: this.player.pos.x, z: this.player.pos.z };
    if (this.wantedLevel > prev && this.wantedLevel >= 2) {
      this.audio.play('cuerno', this.player.pos, 1.3);
      if (this.wantedLevel >= 3) {
        this.world.ringBells(0.6);
        this.ui.note('<b>¡Alarma en Compostela!</b> La guardia acude a rodear la zona.', 'delito', 5.5);
        // Refuerzos de la guardia acuden hacia la última posición vista
        let sent = 0;
        for (const a of this.actors) {
          if (a.fac === 'guardia' && a.alive && !a.gone && a.state !== 'lucha' && a.d > 14 && a.d < 95 && sent < this.wantedLevel) {
            a.state = 'alerta'; a.alertT = 22; a.lastSeen = { ...this.lastCrime }; a.sus = 0.85; sent++;
          }
        }
      }
    }
  }
  panicCrowd(radius = 16) {
    let shouted = false;
    for (const c of this.near) {
      if (!c.alive || c.gone || c.d > radius || c.weapon || !['ciudad', 'iglesia'].includes(c.fac)) continue;
      c.flee(this.player);
      if (!shouted && c.d < 12) {
        shouted = true;
        c.barkT = 2.8;
        this.ui.bark(c.name, this.pick(['¡Guardias! ¡Socorro, un loco armado!', '¡Abrid paso! ¡Matan gente en la plaza!', '¡Por Santiago, llamad a Ordoño!']));
      }
    }
  }
  crime(amount, what, who) { const w = this.witnesses().filter((a) => a !== who); if (!w.length && !who?.alive) return false; this.bounty += amount; this.rep('ciudad', -amount / 8); this.rep('guardia', -amount / 8); this.setWanted(this.bounty >= 220 ? 4 : this.bounty >= 110 ? 3 : this.bounty >= 40 ? 2 : 1); this.ui.note(`Te han visto: ${what}. (+${amount} de multa)`, 'delito', 6); return true; }
  onAssault(a) { if (a.mad || a.spar || this.hostile(this.player, a)) return; a.mad = true; this.crime(40, 'agresión', a); this.setWanted(a.fac === 'guardia' ? 3 : 2); this.panicCrowd(17); if (a.weapon) a.engage(this.player); else a.flee(this.player); for (const g of this.near) if (g.fac === 'guardia' && g.alive && g !== a && g.d < 28) { this.wanted = true; g.engage(this.player); } if (a.fac === 'guardia') this.wanted = true; }
  resist() { this.setWanted(Math.max(2, (this.wantedLevel || 1) + 1)); this.panicCrowd(14); for (const g of this.near) if (g.fac === 'guardia' && g.d < 22) g.engage(this.player); }
  jail() { this.ui.black(['Un día y una noche en el calabozo de Ordoño. La paja es la misma que en la taberna; la conversación, mejor.'], () => { this.bounty = 0; this.wanted = false; this.wantedLevel = 0; this.wantEvading = false; this.addHours(24); const [x, z, y] = at('cuartel', -4, 4.6, Math.PI); this.teleport(x, z, y); this.player.food = Math.max(20, this.player.food - 30); for (const a of this.actors) { a.follow = null; a.mad = false; if (a.state !== 'muerto') a.calm(); } }); }
  onDeath(a, att) {
    const pl = att?.isPlayer; if (pl) { this.player.xp('vitalidad', 4); if (!['moros', 'bandidos', 'corte'].includes(a.fac)) { this.crime(150, 'asesinato'); this.setWanted(a.fac === 'guardia' ? 4 : 3); this.panicCrowd(22); this.rep('ciudad', -20); } } if (a.fac === 'moros' && this.siege) this.siege.kills++; if (a.foe?.isPlayer && !this.near.some((q) => q !== a && q.alive && q.state === 'lucha' && q.foe === this.player)) this.combat = Math.min(this.combat, 1.5);
  }
  onCombat(a) { this.combat = 7; if (!this.seenFight) { this.seenFight = 1; this.ui.note('<b>Clic izq.</b> golpear · <b>Clic der.</b> parar · mueve el ratón para elegir la dirección · <b>Tab</b> cambia de rival', 'ayuda', 10); } }

  /* ================= entrenamiento, duelo y dianas ================= */
  spar() { const b = this.npc('bermudo'), P = this.player; this.spying = b; b.spar = true; b.mad = true; b.yieldAt = this.stage('pastor') === 30 ? 0.6 : 0.3; b.skill = this.stage('pastor') === 30 ? 3 : 10; b.hp = b.maxHp; b.goal = null; P.hp = Math.max(P.hp, P.maxHp * 0.9); P.sta = P.maxSta; this.later(() => { P.sheath(true); b.engage(P); this.ui.flash('¡En guardia!'); }, 0.4); }
  endSpar(win) { const b = this.spying; if (!b) return; this.spying = null; b.spar = false; b.mad = false; b.yieldAt = 0; b.skill = 10; b.hp = b.maxHp; b.calm(); this.combat = 0; const P = this.player; P.hp = P.maxHp; P.bleed = 0; P.xp('espada', win ? 40 : 22); P.xp('defensa', win ? 30 : 18); this.ui.note(win ? 'Bermudo: «¡Basta, basta! Que cobro lo mismo si me matas».' : 'Bermudo: «Muerto. Levántate, que los muertos no aprenden».'); if (this.stage('pastor') === 30) this.stage('pastor', 40); P.sheath(false); }
  onYield(a) { if (a === this.spying) return this.endSpar(true); if (a.duel) { a.duel = false; a.mad = false; a.yieldAt = 0; a.calm(); a.hp = 40; this.combat = 0; this.flags.final = 'duelo'; this.later(() => this.ui.black(['#Suhayl suelta la espada antes de caer de rodillas. Nadie se mueve. Almanzor aplaude una sola vez, despacio.', '«Cien. Soltadlos hoy, antes de que me arrepienta de haberme divertido».'], () => this.epilogue()), 0.8); } }
  spare(att) {
    if (this.spying) { this.endSpar(false); return true; } const P = this.player; if (this.flags.final === 'duelo') { P.hp = 20; const s = this.npc('suhayl'); s.duel = s.mad = false; s.calm(); this.flags.final = 'cautivo'; this.combat = 0; this.later(() => this.ui.black(['#La hoja se detiene a un dedo de tu cuello.', '«Una promesa es una promesa», dice Almanzor. «Traed una soga para el campanero».'], () => this.epilogue()), 0.5); return true; }
    if (this.siege && this.stage('campanas') === 30) { P.hp = P.maxHp * 0.35; P.bleed = 0; this.ui.black(['#Alguien te arrastra por el cinturón. Oyes a Ordoño: «¡Al templo! ¡Al templo!». La puerta de la Mámoa ya no existe.'], () => { this.stage('campanas', 40); this.teleport(-6, 24, Math.PI); this.siege.ph = 'retirada'; }); return true; } return false;
  }
  almanzorDuel() {}
  duel() {
    const s = this.npc('suhayl'), P = this.player, x = -25, z = -14;
    this.teleport(x - 4, z, Math.PI / 2);
    s.place(x + 3, z, -Math.PI / 2); s.goal = { x: x + 3, z, yaw: -Math.PI / 2, act: 'idle' }; s.hp = s.maxHp; s.yieldAt = 0.25; s.duel = true; s.mad = true;
    P.hp = P.maxHp; P.sta = P.maxSta; P.bleed = 0;
    const al = this.npc('almanzor'), put = (a, r, q) => { const X = x + Math.cos(q) * r, Z = z + Math.sin(q) * r, y = Math.atan2(x - X, z - Z); a.place(X, Z, y); a.goal = { x: X, z: Z, yaw: y, act: a === al ? 'cruzado' : 'guardia' }; };
    if (al) put(al, 8.5, 0.55); this.actors.filter((a) => a.fac === 'corte' && a !== al && a !== s).forEach((a, i) => put(a, 9, i * 1.05 + 1));
    for (let i = 0; i < 8; i++) { const a = this.spawn({ ...siegeMoro(90 + i, x, z), fac: 'corte', name: 'Guerrero cordobés' }); put(a, 9.5, 1.3 + i * 0.6); }
    for (const a of this.actors) { a.d = dist2(a.pos, P.pos); this.bodyBudget = 16; a.ensureBody(a.d); }
    this.cinematics.duelIntro(() => { this.enter(); this.later(() => { P.sheath(true); s.engage(P); }, 0.35); });
  }
  startContest() { if (!this.player.equip.arco) return this.ui.note('Equípate un arco primero.'); if (!this.player.has('flecha', 5)) return this.ui.note('Necesitas al menos cinco flechas.'); this.contest = { left: 5, pts: 0, fly: 0 }; if (!this.player.bowOut) this.player.toggleBow(); this.ui.note('Cinco flechas desde donde estás. Centro <b>4</b>, anillo claro <b>3</b>, rojo <b>2</b>, paja <b>1</b>. Mantén clic izquierdo para tensar.', 'ayuda', 9); }
  contestTick() { const c = this.contest; if (this.player.pos.distanceTo(V(...this.targets()[0])) < 9 && c.left === 5 && !c.warn) { c.warn = 1; this.ui.note('Desde tan cerca acierta hasta Lope. Aléjate al menos diez pasos.'); } if (c.left <= 0 && !c.fly) { this.contest = null; this.ui.flash(`${c.pts} puntos`); if (this.stage('arqueria') === 10) { if (c.pts >= 12) { this.player.oro += 30; this.stage('arqueria', 100); this.ui.note('Bermudo te paga <b>30 monedas</b>. Las cuenta tres veces.'); } else this.ui.note('Bermudo se ríe. No está de más: lo hace poco.'); } } }
  targets() { return [[9.28, -3.4], [9.28, -0.8]].map(([x, z]) => { const p = at('cuartel', x, z); return [p[0], CITY_H + 1.2, p[1]]; }); }

  /* ================= flechas ================= */
  shootArrow(o, v, by, dmg) { const m = makeWeapon('flecha'); this.world.scene.add(m); m.position.copy(o); this.arrows.push({ m, p: o.clone(), v: v.clone(), by, dmg, t: 0, c: !!this.contest && by.isPlayer && this.contest.left > 0 }); if (this.contest && by.isPlayer && this.contest.left > 0) { this.contest.left--; this.contest.fly++; if (this.player.pos.distanceTo(V(...this.targets()[0])) < 9) this.contest.close = 1; } if (this.arrows.length > 60) this.arrows.shift().m.removeFromParent(); }
  flyArrows(dt) {
    for (const a of [...this.arrows]) {
      if (a.stuck) { a.t += dt; if (a.t > 0.6 && a.by.isPlayer && Math.hypot(a.p.x - this.player.pos.x, a.p.z - this.player.pos.z) < 1.1 && Math.abs(a.p.y - this.player.pos.y - 0.8) < 1.6) { this.player.give('flecha'); this.audio.play('coger', null, 0.5); a.m.removeFromParent(); this.arrows.splice(this.arrows.indexOf(a), 1); } else if (a.t > 240) { a.m.removeFromParent(); this.arrows.splice(this.arrows.indexOf(a), 1); } continue; }
      a.v.y -= 9.8 * dt; const n = a.p.clone().addScaledVector(a.v, dt); let hit = null, ht = 1; const r = this.world.phys.ray(a.p.x, a.p.y, a.p.z, n.x, n.y, n.z); if (r) { hit = 'muro'; ht = r.t; }
      const L = a.p.distanceTo(n), dir = a.v.clone().normalize(), foes = a.by.isPlayer ? this.actors : [this.player]; for (const q of foes) { if (!q.alive || q === a.by) continue; const dx = q.pos.x - a.p.x, dz = q.pos.z - a.p.z, k = clamp((dx * dir.x + dz * dir.z) / Math.max(1e-4, dir.x * dir.x + dir.z * dir.z), 0, L), x = a.p.x + dir.x * k, y = a.p.y + dir.y * k, z = a.p.z + dir.z * k; if (Math.hypot(x - q.pos.x, z - q.pos.z) < 0.34 && y > q.pos.y && y < q.pos.y + 1.85 && k / L < ht) { hit = q; ht = k / L; a.hy = y - q.pos.y; } }
      a.p.lerp(n, hit ? ht : 1); a.m.position.copy(a.p); a.m.lookAt(a.p.clone().add(a.v)); if (!hit && a.p.y < -5) hit = 'muro'; if (!hit) continue; a.stuck = true; a.t = 0; if (a.c) { this.contest && this.contest.fly--; a.c = 0; if (this.contest) { let b = 9; for (const t of this.targets()) b = Math.min(b, Math.hypot(a.p.y - t[1], a.p.x - t[0] > 9 ? 9 : 0, a.p.z - t[2])); const pt = b < 0.12 ? 4 : b < 0.28 ? 3 : b < 0.44 ? 2 : b < 0.62 ? 1 : 0; const q = this.contest.close ? 0 : pt; this.contest.pts += q; this.ui.flash(q ? `+${q}` : 'Fuera'); this.player.xp('arco', 2 + q * 2); } }
      if (hit === 'muro') { a.m.position.addScaledVector(dir, -0.55); a.p.copy(a.m.position); this.audio.play('flecha', a.p); } else { a.m.removeFromParent(); this.arrows.splice(this.arrows.indexOf(a), 1); hit.receive(a.by, { dir: 0, dmg: a.dmg, shot: true, pen: 0.3, head: a.hy > 1.5, poison: a.by.isPlayer && a.by.poison > 0 }); if (a.by.isPlayer) a.by.xp('arco', hit.dead ? 16 : 9); }
    }
  }

  /* ================= hierbas ================= */
  placeHerbs() {
    const r = makeRng(997), T = this.world.terrain, M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0); for (const [id, model, only, s] of HERBS) {
      const parts = (MODEL[model] || []).filter((p) => p.name.includes(only)), l = []; let guard = 0; while (l.length < 30 && guard++ < 6000) { const x = r.range(-280, 280), z = r.range(-270, 290), k = T.kindAt(x, z), y = T.heightAt(x, z); if (y < 2.4 || k[1] > 0.4 || k[2] > 0.05 || inPolygon(WALL, x, z) || this.world.phys.near(x, z).some((c) => Math.hypot(c.x - x, c.z - z) < Math.max(c.hx, c.hz) + 0.6)) continue; const wood = k[3]; if ((id === 'belladona' && wood < 0.45) || (['manzanilla', 'hiperico'].includes(id) && wood > 0.3) || !this.world.nav.free(x, z)) continue; l.push([x, y, z]); }
      const ims = parts.map((p) => { const g = p.geo; if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); g.computeBoundingBox(); const im = new THREE.InstancedMesh(g, MAT[p.key] ?? p.mat, l.length); im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; this.world.scene.add(im); const c = g.boundingBox.getCenter(V()); im.userData.off = [c.x, g.boundingBox.min.y, c.z]; const tint = { belladona: 0x9a7ab0, hiperico: 0xffd870, salvia: 0xc8d8c0 }[id]; if (tint) for (let i = 0; i < l.length; i++) im.setColorAt(i, new THREE.Color(tint)); return im; });
      l.forEach(([x, y, z], i) => { q.setFromAxisAngle(up, r() * 6.28); const k = s * r.range(0.85, 1.15), ms = ims.map((im) => { const o = im.userData.off; return new THREE.Matrix4().compose(V(x, y - 0.02, z), q, V(k, k, k)).multiply(M4.makeTranslation(-o[0], -o[1], -o[2])).clone(); }); this.herbs.push({ id, x, y, z, i, ims, ms }); });
    }
  }
  showHerb(h, v) { if (v) h.out = false; h.ims.forEach((im, k) => { im.setMatrixAt(h.i, v ? h.ms[k] : new THREE.Matrix4().makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true; }); }

  /* ================= interacción ================= */
  findTarget() {
    const P = this.player, c = this.cam, f = c.getWorldDirection(V()), e = c.position; let best = null, bs = 1e9; const test = (o, x, y, z, reach, w = 0, r = 0.5) => { const dx = x - e.x, dy = y - e.y, dz = z - e.z, d = Math.hypot(dx, dy, dz); if (d > reach) return; const a = Math.acos(clamp((dx * f.x + dy * f.y + dz * f.z) / Math.max(d, 0.01), -1, 1)); if (a > 0.32 + r / Math.max(d, 0.35)) return; const s = d * 0.5 + a * 2 + w; if (s < bs) { bs = s; best = o; } };
    if (this.combat > 0 && this.near.some((a) => a.alive && a.state === 'lucha' && a.foe === P && a.d < 8)) return null;
    for (const a of this.near) { if (a.gone || a.d > 3) continue; if (a.dead || a.ko) { if (a.body && !(a.looted && !Object.keys(a.loot).length)) test({ k: 'cuerpo', a }, a.pos.x, a.pos.y + 0.2, a.pos.z, 2.8, 0.2, 0.9); } else test({ k: 'actor', a }, a.pos.x, a.pos.y + 1.35, a.pos.z, 2.7, -0.3, 0.6); }
    for (const m of this.world.interact) { if (Math.abs(m.x - e.x) > 3 || Math.abs(m.z - e.z) > 3) continue; if (m.type === 'documento' && this.flags.cartaCogida) continue; if (m.type === 'caldero' && (!P.has('somnifero') || this.stage('niebla') !== 10)) continue; if (m.type === 'campana' && this.stage('campanas') !== 20) continue; test({ k: 'marca', m }, m.x, m.y, m.z, m.type === 'diana' ? 3 : 2.5, 0, 0.55); }
    for (const d of this.world.doors) if (!d.broken && Math.abs(d.x - e.x) < 3.4 && Math.abs(d.z - e.z) < 3.4) { const g = d.group.position, yaw = d.group.rotation.y, h = d.w * 0.75; test({ k: 'puerta', d }, g.x + Math.cos(yaw) * h, g.y + 1.1, g.z - Math.sin(yaw) * h, d.big ? 3.2 : 2.3, 0.35, 0.5); }
    for (const h of this.herbs) if (!h.out && Math.abs(h.x - e.x) < 2.4 && Math.abs(h.z - e.z) < 2.4) test({ k: 'hierba', h }, h.x, h.y + 0.25, h.z, 2.7, 0.1, 0.5); return best;
  }
  /** Acciones posibles sobre lo que se mira: [[tecla, texto, función], …]. */
  options(t) {
    const P = this.player, o = []; if (!t) return o; if (t.k === 'actor') { const a = t.a, host = this.hostile(P, a), beh = Math.abs(wrapAngle(Math.atan2(P.pos.x - a.pos.x, P.pos.z - a.pos.z) - a.yaw)) > 1.7; if (P.crouch && beh && a.state !== 'lucha' && a.d < 1.9) { if (a.id !== 'almanzor') { o.push(['KeyE', 'Dejar sin sentido', () => this.takedown(a, false)]); if (P.has('daga')) o.push(['KeyF', 'Apuñalar', () => this.takedown(a, true)]); if (!host) o.push(['KeyG', 'Robar la bolsa', () => this.pickpocket(a)]); } } else if (!host && a.state !== 'lucha' && a.state !== 'huir') { o.push(['KeyE', `Hablar con ${a.name}`, () => this.startTalk(a)]); if (P.crouch) o.push(['KeyF', 'Robar la bolsa', () => this.pickpocket(a)]); } }
    else if (t.k === 'cuerpo') { o.push(['KeyE', `Registrar a ${t.a.name}`, () => this.lootBody(t.a)]); if (t.a.ko && P.has('daga') && this.hostile(P, t.a)) o.push(['KeyF', 'Rematar', () => { t.a.ko = false; t.a.dead = true; this.audio.play('carne', t.a.pos); this.onDeath(t.a, P); }]); }
    else if (t.k === 'puerta') { const d = t.d; if (d.barred) o.push(['', `${d.name}: atrancada`]); else if (d.locked && !d.unlocked && !d.open) { o.push(['KeyE', `Forzar cerradura (${LOCK[d.locked] || 'maestra'})`, () => this.pickLock(d.locked, d.name, () => { d.unlocked = true; this.world.toggleDoor(d, P.pos); this.audio.play('puerta'); })]); } else if (!d.big || !this.siege) o.push(['KeyE', `${d.target ? 'Cerrar' : 'Abrir'}: ${d.name || 'Puerta'}`, () => { this.world.toggleDoor(d, P.pos); d.shut = 0; P.reach = 0.45; this.audio.play('puerta', { x: d.x, y: d.y + 1, z: d.z }); }]); }
    else if (t.k === 'hierba') o.push(['KeyE', `Coger ${ITEMS[t.h.id].n.toLowerCase()}`, () => { t.h.out = true; t.h.back = this.day * 24 + this.hour + 60; this.showHerb(t.h, false); const n = 1 + (R() < 0.35 ? 1 : 0); P.give(t.h.id, n); P.reach = 0.45; P.xp('alquimia', 3); this.audio.play('coger'); this.ui.note(`+${n} ${ITEMS[t.h.id].n}`, 'mini', 2.5); }]);
    else { const m = t.m, f = MARKS[m.type]; if (f) f(this, m, o); } return o;
  }
  takedown(a, kill) { const P = this.player, sk = P.lvl('sigilo') + P.lvl('fuerza') * 0.5, risk = kill ? 0 : clamp(0.32 - sk * 0.03 + (a.def.look.helmet ? 0.1 : 0)); P.sta -= 18; P.reach = 0.45; const crimeB = !this.hostile(P, a); if (R() < risk) { this.ui.note('¡Se ha zafado!'); a.sus = 1; if (crimeB) this.onAssault(a); a.engage(P); return; } if (crimeB) this.crime(kill ? 150 : 60, kill ? 'asesinato' : 'agresión'); this.audio.play(kill ? 'carne' : 'caida', a.pos); if (kill && !a.key) { a.kill(); this.world.parts.blood(a.pos.x, a.pos.y + 1.4, a.pos.z, 0, 0, 14); this.audio.play('muerte', a.pos, 0.25); this.onDeath(a, P); } else a.knock(); P.xp('sigilo', 22); P.xp(kill ? 'agilidad' : 'fuerza', 8); for (const q of this.near) if (q !== a && q.alive && q.d < 9 && q.fac === a.fac && q.sees(P.pos, 1)) { q.sus = 1; } }
  pickpocket(a) { const P = this.player, ch = clamp(0.35 + P.lvl('sigilo') * 0.05 - (Math.abs(wrapAngle(Math.atan2(P.pos.x - a.pos.x, P.pos.z - a.pos.z) - a.yaw)) < 1.2 ? 0.4 : 0), 0.03, 0.95); P.reach = 0.45; if (a.robbed) return this.ui.note('No le queda nada que merezca la pena.'); if (R() < ch) { const n = Math.min(a.oro, 3 + Math.floor(R() * 10)); a.oro -= n; a.robbed = true; P.oro += n; P.xp('sigilo', 14); this.audio.play('moneda'); this.ui.note(`Le quitas ${n} monedas.`); } else { this.crime(25, 'hurto', a); this.audio.play('murmullo', a.pos, 2); this.ui.note(`${a.name}: «¡Eh! ¡Esas manos!»`); } }
  pickLock(level, name, ok) { const P = this.player; if (!P.has('ganzua')) return this.ui.note('Cerrado con llave. Necesitas una ganzúa.'); if (this.crime(20, 'allanamiento')) return; lockpick(this, level, name, (r) => { if (r) ok(); this.world.near = null; }); }
  chest(m) { let c = this.chests[m.id]; if (!c) { const r = makeRng(hashStr(m.id)), base = CHESTS[m.id]; c = this.chests[m.id] = { open: !m.lock, it: {} }; if (base) c.it = { ...base }; else { c.it._oro = r.int(2, 14); for (const [id, p, n] of [['pan', 0.5, 2], ['queso', 0.35, 1], ['manzana', 0.5, 3], ['venda', 0.35, 2], ['ganzua', 0.3, 2], ['vino', 0.3, 1], ['flecha', 0.25, 8], ['antorcha', 0.3, 2], ['guantes', 0.1, 1], ['capucha', 0.12, 1], ['anillo', 0.09, 1], ['balsamo', 0.12, 1], ['salvia', 0.25, 2], ['piedra', 0.2, 1], ['hidromiel', 0.14, 1]]) if (r() < p) c.it[id] = r.int(1, n); } } return c; }
  openChest(m) { const c = this.chest(m), show = () => { c.open = true; this.audio.play('arca'); this.ui.loot(m.name, c.it, (id) => { const owned = m.owner && !(m.id === 'arca_cuartel' && this.stage('pastor') >= 100 && id === 'venda'); if (owned && !this.flags.exodo) { this.player.stolen = 1; if (R() < 0.6 && this.crime(Math.max(10, Math.round((ITEMS[id]?.v || 10) * 0.6)), 'robo')) this.ui.closePanel(); this.player.xp('sigilo', 1.5); } if (id === 'sello') { this.clue('pistaSello', 'En el arca de Gonzalo hay un sello y un cabo de lacre verde idénticos a los de la carta.'); } if (id === 'molde_castro') { if (!this.stage('castro')) this.quests.castro = 9; this.stage('castro', 20); } }); }; if (c.open) show(); else this.pickLock(m.lock, m.name, show); }
  lootBody(a) { a.looted = true; if (a.oro) { a.loot._oro = a.oro; a.oro = 0; } const key = a.fac === 'ciudad' || a.fac === 'guardia' || a.fac === 'iglesia'; this.audio.play('coger'); this.ui.loot(a.name, a.loot, () => { if (key) this.crime(20, 'saqueo'); }); }

  /* ================= diálogos ================= */
  startTalk(a, f) { const P = this.player; if (this.mode !== 'juego') return; this.mode = 'talk'; this.combat = 0; P.drawn && P.sheath(false); if (P.bowOut) P.toggleBow(); this.talk = { who: a, speaking: 0, shot: 0, camPos: null, camLook: null, cast: { [a.id]: a } }; if (a.state === 'alerta') a.calm(); this.talkCam(true, 0.016); this.ui.talkOn(true); this.node((f ?? (() => talk(this, a.id)))()); }
  node(n) { if (!n) return this.endTalk(); const T = this.talk; T.node = n; T.i = -1; this.nextLine(); }
  nextLine() {
    const T = this.talk, n = T.node; T.i++; if (T.i < n.l.length) { let t = n.l[T.i], who = T.who, name = T.who.name, title = T.who.title; T.nuno = false; if (t[0] === '>') { t = t.slice(1); T.nuno = true; name = 'Nuño'; title = ''; } else if (t[0] === '#') { t = t.slice(1); name = ''; title = ''; } else if (t[0] === '@') { const k = t.indexOf(' '), id = t.slice(1, k); t = t.slice(k + 1); who = this.npc(id); name = who.name; title = who.title; } T.focus = who; T.shot = (T.shot || 0) + 1; T.speaking = name ? clamp(t.length * 0.048, 1.4, 7) : 0; this.ui.line(name, title, t); const spkId = !name ? 'narrador' : T.nuno ? 'nuno' : (who?.id || 'vecino'); this.audio.say(t, { id: spkId, fem: !T.nuno && !!who?.fem }); this.talkCam(true, 0.016); return; }
    const o = (n.o || []).filter((q) => !q.if || q.if()); if (!o.length) return this.endTalk(); T.opts = o; this.ui.options(o.map((q) => { let t = q.t, cls = '', tag = ''; if (q.k) { const lv = this.player.lvl(q.k[0]), c = this.chance(q.k); tag = `${q.k[0] === 'oratoria' ? 'Oratoria' : 'Fuerza'} ${Math.round(c * 100)} %`; cls = c > 0.7 ? 'facil' : c > 0.35 ? 'medio' : 'dificil'; } if (q.cost && this.player.oro < q.cost) cls = 'no'; return { t, tag, cls }; }));
  }
  chance([k, d]) { const P = this.player; let l = P.lvl(k); if (k === 'oratoria') l += clamp(this.reput.ciudad / 25, -2, 2); if (k === 'fuerza') l += P.armor > 15 ? 2 : 0; return clamp(0.5 + (l - d) * 0.13, 0.05, 0.97); }
  choose(i) {
    const T = this.talk, q = T?.opts?.[i]; if (!q) return; if (q.cost) { if (this.player.oro < q.cost) { this.ui.note('No tienes tantas monedas.'); return; } this.player.oro -= q.cost; this.audio.play('moneda'); } T.opts = null; this.audio.play('clic', null, 0.5); if (q.trade) return this.ui.trade(T.who, () => { this.mode = 'talk'; this.node(talk(this, T.who.id)); });
    if (q.k) { const win = R() < this.chance(q.k); this.player.xp(q.k[0], win ? 14 : 5); this.ui.flash(win ? 'Convencido' : 'No funciona', win ? 'ok' : 'mal'); if (!win) return this.node(q.no()); }
    q.f?.(); if (q.end) return this.endTalk(); this.node(q.to ? q.to() : null);
  }
  endTalk() {
    const T = this.talk; if (!T) return;
    this.talk = null; this.ui.talkOn(false); this.player.show(false); T.who.path = null;
    this.world.sky.setPortraitLight(null, null, false, 1);
    const next = this._afterTalk; this._afterTalk = null;
    if (next) { this.audio.stopVoices(); next(); return; }
    if (!this.cinematics.playing) {
      this.audio.stopVoices(); this.camHeld = false;
      const u = this.post?.mOut?.uniforms; if (u?.dof) u.dof.value = 0;
      if (this.mode === 'talk') this.enter();
    }
    this.player.pitch = clamp(this.player.pitch, -0.3, 0.3);
  }
  /** Cinematografía de diálogo AAA: plano/contraplano suavizado, respiración manual, Bokeh DoF y luz de retrato. */
  talkCam(cut, dt = 0.016) {
    const T = this.talk, P = this.player; if (!T) return;
    this.camHeld = true;
    if (T.shown !== T.nuno) { T.shown = T.nuno; P.show(T.nuno); cut = true; }
    const a = T.focus || T.who, A = V(a.pos.x, (a.body ? a.pos.y + this.headY(a) : a.pos.y + 1.6), a.pos.z), B = V(P.pos.x, P.pos.y + 1.63, P.pos.z);
    P.yaw = Math.atan2(A.x - B.x, A.z - B.z);
    const [t, o] = T.nuno ? [B, A] : [A, B], d = t.clone().sub(o); d.y = 0; const L = Math.max(0.6, d.length()); d.normalize();
    const s = T.nuno ? 1 : -1, side = V(d.z * s, 0, -d.x * s);
    // Alterna suavemente entre primer plano íntimo y plano sobre el hombro
    const close = ((T.shot || 0) % 3) === 2;
    const back = Math.min(close ? 1.08 : 1.38, L - 0.12);
    const sideOff = close ? 0.22 : 0.36;
    const breathX = Math.sin(this.time * 0.72) * 0.016, breathY = Math.cos(this.time * 0.54) * 0.012;
    const c = t.clone().addScaledVector(d, -back).addScaledVector(side, sideOff + breathX);
    c.y = t.y + (close ? 0.02 : 0.06) + breathY;
    const r = this.world.phys.ray(t.x, t.y, t.z, c.x, c.y, c.z);
    if (r) c.lerpVectors(t, c, Math.max(0.38, r.t * 0.92));
    if (a.def?.id && ['herido'].includes(a.last)) c.y = Math.max(c.y + 0.25, a.pos.y + 0.9);
    const look = V(t.x, t.y - 0.14, t.z).addScaledVector(side, -0.07);
    if (cut || !T.camPos) { T.camPos = c.clone(); T.camLook = look.clone(); }
    else { T.camPos.lerp(c, 1 - Math.exp(-6.5 * dt)); T.camLook.lerp(look, 1 - Math.exp(-8 * dt)); }
    const C = this.cam;
    C.position.copy(T.camPos);
    const targetFov = close ? 31 : 35;
    C.fov = cut ? targetFov : damp(C.fov, targetFov, 5, dt);
    C.updateProjectionMatrix();
    C.lookAt(T.camLook);
    C.updateMatrixWorld(true);
    // Profundidad de campo cinematográfica (Bokeh DoF) enfocada en el rostro y luz de retrato 3 puntos
    const u = this.post?.mOut?.uniforms;
    if (u?.dof && u?.focus) {
      u.dof.value = cut ? 0.52 : damp(u.dof.value, 0.52, 6, dt);
      u.focus.value = clamp(C.position.distanceTo(t), 0.7, 8);
    }
    this.world.sky.setPortraitLight(t, C.position, true, dt);
  }
  headY(a) { const v = V(); a.body.bones.head.getWorldPosition(v); return clamp(v.y - a.pos.y + 0.09, 0.5, 1.9); }

  /* ================= tiempo ================= */
  addHours(h) { this.hour += h; while (this.hour >= 24) { this.hour -= 24; this.day++; } this.player.body_(0, h); for (const q of this.herbs) if (q.out && this.day * 24 + this.hour > q.back) this.showHerb(q, true); if (this.actors) for (const a of this.actors) { a.arrived = false; if (h > 0.4) { a.snap = true; a.path = null; if (a.d > 3) a.pendT = 1; } if (h >= 6 && a.stock && a.def.tienda) { for (const k in a.def.tienda) a.stock[k] = Math.max(a.stock[k] || 0, a.def.tienda[k]); a.oro = Math.max(a.oro, a.def.oro ?? 40); } if (h > 0.4) this.jump(a); } }
  /** Coloca de golpe a cada cual donde le toca a esta hora. */
  jump(a) { if (!a.alive || a.state !== 'rutina' || a.follow || a.def.ronda) return; let e; if (a.goal) e = [0, [a.goal.x, a.goal.z, a.goal.yaw]]; else { const l = a.def.rut; e = l[l.length - 1]; for (const q of l) if (q[0] <= this.hour && (q[0] > e[0] || e[0] > this.hour)) e = q; } a.place(e[1][0], e[1][1], e[1][2] || 0); }
  sleep(h, save) { const P = this.player; this.ui.black([`Duermes ${h} horas.`], () => { this.addHours(h); P.rest = Math.min(100, P.rest + h * 13); P.hp = Math.min(P.maxHp, P.hp + h * 11); P.bleed = 0; P.sta = P.maxSta; P.drunk = 0; if (save) this.save(`Jornada ${this.day}`); }, 1.6); }
  wait(h) { this.ui.black([`Esperas ${h} ${h === 1 ? 'hora' : 'horas'}.`], () => { this.addHours(h); this.player.hp = Math.min(this.player.maxHp, this.player.hp + h * 2); }, 1); }
  teleport(x, z, yaw) { const P = this.player; P.pos.set(x, 0, z); P.pos.y = this.world.phys.ground(x, z, this.world.terrain.heightAt(x, z) + 0.4, 0.5); P.vel.set(0, 0, 0); if (yaw !== undefined) P.yaw = yaw; P.pitch = 0; this.world.sky.envAt = -99; for (const a of this.actors) a.d = dist2(a.pos, P.pos); }
  travel(id) { const p = PLACES[id], P = this.player, m = MARKERS.find((q) => q.id === id), n = this.world.nav; if (this.siege || this.combat > 0 || this.near.some((a) => a.alive && this.hostile(a, P) && a.d < 25)) return this.ui.note('No puedes viajar con enemigos cerca.'); const L = Math.hypot(P.pos.x - p[0], P.pos.z - p[1]) * 1.3; const off = { basilica: [-22, 0], palacio: [0, 9], antealtares: [-9, 0], pinario: [0, 9], taberna: [0, -8], herreria: [-6, 0], cuartel: [0, -9], moros: [36, -44], bandidos: [0, 44], granja: [-12, 0], meiga: [6, 10], mamoa: [4, 10] }[id] || [0, 3]; const s = n.snap(p[0] + off[0], p[1] + off[1]), path = s && n.path(P.pos.x, P.pos.z, n.w(s[0]), n.w(s[1]), 160000); if (!path) return this.ui.note('No hay camino abierto hasta allí.'); this.ui.closeAll(); this.ui.black([`Caminas hacia ${m.name}.`], () => { this.addHours(Math.max(0.15, L / 260)); this.teleport(n.w(s[0]), n.w(s[1]), Math.atan2(p[0] - n.w(s[0]), p[1] - n.w(s[1]))); }, 1.2); }

  /* ================= actos finales ================= */
  sleepCamp() { this.asleep = true; for (const a of this.actors) if (a.fac === 'moros' && a.alive) { a.def0 ??= a.def.ronda; const q = a.def.ronda ? a.def.ronda[0] : [a.pos.x, a.pos.z]; a.goal = { x: q[0], z: q[1], yaw: a.yaw, act: 'dormir' }; a.calm(); a.place(q[0], q[1], a.yaw); } }
  exodus() {
    this.cinematics.exodus(() => {
      const F = this.flags; F.exodo = 1; this.stage('exodo', 100); this.hour = 20.6; this.day++; this.emptyCity(); this.gate(false, 'este');
      const o = this.npc('ordono'); o.go({ x: 2.6, z: 71, yaw: -2.6, act: 'cruzado' }); o.place(2.6, 71, -2.6);
      const b = this.npc('bermudo'); b.go({ x: -3.4, z: 72, yaw: 0.4, act: 'mirar' }); b.place(-3.4, 72, 0.4);
      this.teleport(3, 34, 0); this.stage('campanas', 10); this.player.rest = Math.max(60, this.player.rest);
      this.enter();
      this.later(() => this.save('Antes del asedio', 'auto'), 2);
    });
  }
  siegeNight() {
    const F = this.flags; this.siege = { ph: 'espera', t: 0, kills: 0, wave: 0, ram: 0, i: 0, foes: [] }; this.timeLock = true; this.hour = 22.6; this.world.sky.red = 0.85; this.world.sky.targetCloud = 0.7; this.world.sky.extraFog = 0.001; this.gate(false, 'sur');
    for (let k = 0; k < 3; k++) { const [x, z] = at('mamoa', -8 + k * 8, 9); this.world.fires.add({ x, y: this.world.terrain.heightAt(x, z) + 0.3, z, size: 2.6, light: 2, smoke: true, always: true }); }
    this.audio.play('cuerno', { x: -30, y: 20, z: 120 }, 3);
    for (let i = 0; i < 5; i++) this.spawn(siegeGuard(i, -4 + i * 2, 74 - (i % 2) * 2));
    this.npc('lope').go({ x: -1.6, z: 76, yaw: 0, act: 'guardia' }); this.npc('g_sur').go({ x: 1.6, z: 76, yaw: 0, act: 'guardia' });
    for (const id of ['lope', 'g_sur']) { const a = this.npc(id); a.place(a.goal.x, a.goal.z, 0); }
    for (const a of this.actors) if (a.fac === 'moros' && !a.temp) { a.gone = a.id !== 'suhayl' ? true : a.gone; a.dropBody(); }
    this.npc('suhayl').gone = true;
    const show = () => this.cinematics.siegeReveal(() => this.enter());
    if (this.talk) this._afterTalk = show; else show();
  }
  spawn(def) { const a = new Actor(this, def, 60 + this.actors.length); a.temp = true; this.actors.push(a); return a; }
  startSiege() { const s = this.siege; s.ph = 'ariete'; s.t = 0; this.world.ringBells(1); for (let i = 0; i < 7; i++) this.later(() => { this.world.ringBells(1); this.audio.play('campana', { x: -22, y: 30, z: -10 }, 3.2); }, i * 2.6); this.stage('campanas', 30); if (this.flags.traidor !== 'gonzalo') this.later(() => { this.ui.note('<b>¡La poterna!</b> ¡Han abierto la poterna!', 'delito', 6); this.audio.play('cuerno', { x: -20, y: 16, z: 74 }, 2); for (let i = 0; i < 3; i++) this.foe(-19 + i * 1.5, 71 - i, 5); }, 18); }
  foe(x, z, sk) { const s = this.siege, a = this.spawn(siegeMoro(s.i++, x, z, sk)); a.goal = { x: R() * 6 - 3, z: 70 - R() * 4, yaw: Math.PI, act: 'mirar', run: true }; s.foes.push(a); return a; }
  siegeTick(dt) {
    const s = this.siege, P = this.player; s.t += dt; const alive = s.foes.filter((a) => a.alive).length, G = { x: 0, y: CITY_H + 2, z: 82 };
    if (s.ph === 'ariete') { s.ram -= dt; if (s.ram <= 0 && s.t > 8) { s.ram = 4.2; s.hits = (s.hits || 0) + 1; this.audio.play('ariete', G, 3); this.world.parts.dust(0, CITY_H + 2.2, 80.8, 14, 2.5); P.shake = clamp(1.6 - Math.hypot(P.pos.x, P.pos.z - 80) / 50); for (const d of this.world.api.gates.sur) d.open = (R() - 0.5) * 0.05; if (s.hits >= 8) { s.ph = 'brecha'; s.t = 0; for (const d of this.world.api.gates.sur) { d.barred = false; d.broken = true; d.target = d === this.world.api.gates.sur[0] ? -1 : 1; d.open = d.target * 0.6; d.col.on = false; } this.audio.play('romper', G, 4); this.audio.play('ariete', G, 4); this.world.parts.dust(0, CITY_H + 1.5, 80, 40, 5); for (let i = 0; i < 24; i++) this.world.parts.spark(R() * 4 - 2, CITY_H + 2, 81); this.ui.flash('¡La puerta cede!'); } } }
    else if (s.ph === 'brecha') { if (alive <= 1 && s.wave < 3) { const n = [4, 5, 6][s.wave]; for (let i = 0; i < n; i++) this.foe(-4 + i * 1.7, 96 + (i % 3) * 2.5, 4 + s.wave); s.wave++; this.audio.play('grito', { x: 0, y: 15, z: 96 }, 3); } else if (s.wave >= 3 && alive === 0 || s.t > 260) { s.ph = 'retirada'; this.stage('campanas', 40); this.ui.note('Ordoño: «¡Son demasiados! ¡Al templo! ¡Todos al templo!»', 'objetivo', 7); this.audio.play('cuerno', G, 3); for (const a of this.actors) if (a.fac === 'guardia' && a.alive) a.go({ x: -21 + R() * 4, z: -12 + R() * 4, yaw: -1.5, act: 'mirar', run: true }); for (let i = 0; i < 6; i++) this.foe(-4 + i * 1.7, 104 + (i % 2) * 3, 7); } }
    else if (s.ph === 'retirada' && !s.done) { const B = PLACES.basilica; if (Math.hypot(P.pos.x - (B[0] - 16), P.pos.z - B[1]) < 7 || this.world.insideAt(P.pos.x, P.pos.y + 1, P.pos.z)?.id === 'basilica') { s.done = true; this.eightDays(); } }
  }
  eightDays() { const F = this.flags; F.guardiasVivos = this.actors.filter((a) => a.fac === 'guardia' && a.alive).length; this.ui.black(['Cerráis las puertas del templo y esperáis el golpe. No llega.', 'Al amanecer, un heraldo ofrece cuartel a quien deje las armas. Ordoño mira a los que quedan, uno por uno, y deja la suya en el suelo.', 'Después empieza el otro ruido: picos, cuñas, sogas. Ocho días. Primero la muralla; luego los monasterios; luego el tejado que tienes encima.', 'El último día no queda nadie más que Martiño, que no se ha levantado del suelo, y tú, que no has sabido irte.'], () => { this.siege = null; this.truce = true; this.timeLock = true; this.hour = 16.3; this.day += 8; const sk = this.world.sky; sk.red = 0.12; sk.targetCloud = 0.55; sk.extraFog = 0.004; for (const a of this.actors) if (a.id !== 'martino') { a.gone = true; a.dropBody(); } const m = this.npc('martino'); m.gone = false; m.go({ x: 11.4, z: -8.6, yaw: 0.9, act: 'rezar' }); m.place(11.4, -8.6, 0.9); this.teleport(7.4, -9, 1.5); this.combat = 0; this.player.hp = this.player.maxHp * 0.7; this.player.bleed = 0; this.player.drawn = false; this.player.items(); this.quests.campanas = 49; this.stage('campanas', 50); }); }
  almanzor() {
    const start = () => {
      const [bx, bz] = PLACES.basilica;
      const al = this.spawn(ALMANZOR), s = this.npc('suhayl');
      al.place(bx + 6.2, bz + 0.6, Math.PI / 2); al.goal = { x: bx + 6.2, z: bz + 0.6, yaw: Math.PI / 2, act: 'idle' };
      s.gone = false; s.dead = s.ko = false; s.hp = s.maxHp; s.state = 'rutina'; s.fac = 'corte';
      s.go({ x: bx + 4.4, z: bz + 2.4, yaw: Math.PI / 2, act: 'cruzado' }); s.place(bx + 4.4, bz + 2.4, Math.PI / 2);
      for (let i = 0; i < 4; i++) { const g = this.spawn({ ...siegeMoro(80 + i, bx - 3 - (i >> 1) * 2, bz + (i % 2 ? 1.5 : -1.5)), fac: 'corte', arma: 'lanza', name: 'Guardia de Almanzor' }); g.goal = { x: g.pos.x, z: g.pos.z, yaw: Math.PI / 2, act: 'guardia' }; }
      this.teleport(bx + 8.9, bz + 0.5, -Math.PI / 2);
      for (const a of this.actors) { a.d = dist2(a.pos, this.player.pos); this.bodyBudget = 12; a.ensureBody(a.d); }
      this.cinematics.almanzorArrival(() => { this.mode = 'juego'; this.startTalk(al, () => almanzorTalk(this)); });
    };
    if (this.talk) this._afterTalk = start; else this.later(start, 0.1);
  }
  epilogue() {
    this.stage('campanas', 100); this.ui.clean();
    this.cinematics.epilogueCine(
      [...epilogo(this), '<span class="fin">Compostela, 997</span><br><small>Gracias por jugar. Los hechos y las leyendas están en la <b>crónica</b> (tecla L).</small>'],
      () => { this.flags.fin = 1; this.ui.title(); this.mode = 'menu'; },
    );
  }
  onPlayerDeath() { this.audio.play('muerte', this.player.pos); this.mode = 'muerte'; this.cine = false; this.deadT = 0; this.later2 = setTimeout(() => this.ui.death(), 1700); }

  dice() { const b = this.npc('breixo'), P = this.player, stake = Math.min(10 + (this.flags.dadosG || 0) * 5, 25); if (P.oro < stake) return this.ui.note(`Breixo juega a partir de ${stake} monedas.`); P.oro -= stake; dice(this, 'Breixo', stake, (r) => { if (r === 'gana') { P.oro += stake * 2; this.audio.play('moneda'); this.flags.dadosG = (this.flags.dadosG || 0) + 1; P.xp('oratoria', 12); this.ui.note(`Ganas ${stake} monedas.`); if (this.flags.dadosG >= 3 && this.stage('dados') === 10) { this.stage('dados', 100); P.oro += 20; if (this.stage('judas') >= 10 && !this.flags.pistaRumor) this.clue('pistaRumor', 'Breixo: «Gonzalo, el mayordomo, me debía hasta la camisa. Me pagó de golpe, y con dinares de Córdoba».'); else this.ui.note('Breixo: «El mayordomo me paga peor que tú y juega más. Curioso, ¿eh?»'); } } else this.ui.note(r === 'pierde' ? `Pierdes ${stake} monedas.` : 'Dejas la partida y la apuesta.'); this.addHours(0.5); }); }

  /* ================= bucle ================= */
  binds() {
    const I = this.input, el = this.renderer.domElement; addEventListener('keydown', (e) => { if (e.code === 'Tab' || (this.mode === 'juego' && ['Space', 'ArrowUp', 'ArrowDown', 'KeyS'].includes(e.code))) e.preventDefault(); if (e.repeat) return; this.key(e.code); }); addEventListener('keyup', (e) => I.keys.delete(e.code)); addEventListener('blur', () => { I.keys.clear(); I.lmb = I.rmb = false; });
    addEventListener('mousedown', (e) => { if (this.mode !== 'juego') return; if (!this.noLock && !document.pointerLockElement) { this.lockMouse(); return; } if (e.button === 0) { I.lmb = true; I.hits.add('Mouse0'); } if (e.button === 2) I.rmb = true; }); addEventListener('mouseup', (e) => { if (e.button === 0) I.lmb = false; if (e.button === 2) I.rmb = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.mode === 'juego' && (document.pointerLockElement || this.noLock)) { I.dx += clamp(e.movementX, -160, 160); I.dy += clamp(e.movementY, -160, 160); } }); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.mode === 'juego' && !this.noLock) this.ui.pause(); });
  }
  key(code) {
    const I = this.input; this.audio.start(); if (this.ui.key(code)) return;
    if (this.mode === 'cine') { if (['Space', 'Enter', 'KeyE'].includes(code)) this.cinematics.nextShot(); else if (code === 'Escape') this.cinematics.skip(); return; }
    if (this.mode === 'talk') { if (['Space', 'Enter', 'KeyE'].includes(code) && !this.talk.opts) this.nextLine(); else if (/^Digit[1-9]$/.test(code)) this.choose(+code[5] - 1); return; }
    if (this.mode !== 'juego') return; I.keys.add(code); I.hits.add(code);
    const m = { KeyI: 'inventario', KeyJ: 'diario', KeyM: 'mapa', KeyK: 'habilidades', KeyL: 'cronica' }[code]; if (m) this.ui.tabs(m); if (code === 'Escape' || code === 'KeyP') this.ui.pause(); if (code === 'KeyZ') { if (this.combat > 0 || this.siege) this.ui.note('No es momento de esperar.'); else this.ui.waitPanel(); } if (code === 'F5') this.ui.note('Se guarda al dormir, con hidromiel de romero y al avanzar la historia.');
  }
  tick(real) {
    const dt0 = Math.min(real, 0.05), P = this.player, I = this.input; this.frame++; if (this.slow > 0) this.slow -= dt0; const dt = this.slow > 0 ? dt0 * 0.3 : dt0, play = this.mode === 'juego', sim = play || this.mode === 'talk' || this.mode === 'cine' || (this.mode === 'muerte' && dt0), W = this.world; this.pathBudget = 3; this.bodyBudget = 1;
    if (sim) {
      this.time += dt; for (const t of [...this.timers]) if ((t.t -= dt0) <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.f(); } if (play && !this.timeLock) { this.hour += dt / 120; if (this.hour >= 24) { this.hour -= 24; this.day++; } P.body_(dt, dt / 120); this.weather(dt); } else if (play) P.body_(dt, 0); this.combat = Math.max(0, this.combat - dt); if (this.near.some((a) => a.alive && a.state === 'lucha' && a.foe === P && a.d < 18)) this.combat = Math.max(this.combat, 3);
      if (this.mode === 'cine') this.cinematics.update(dt0);
      if (!this.camHeld || this.mode === 'talk') P.update(dt, play && !P.dead && !this.cine); for (const a of this.actors) a.update(dt); this.near = this.actors.filter((a) => !a.gone && a.d < 32); this.flyArrows(dt);
      if (this.talk) {
        this.talk.speaking -= dt; this.talkCam(false, dt0);
        const nunoSpk = this.talk.nuno && this.talk.speaking > 0;
        P.anim.talk = nunoSpk ? 1 : 0; P.anim.mouth = nunoSpk ? this.audio.mouth : 0;
      } else { P.anim.talk = 0; P.anim.mouth = 0; }
      if ((this.wt = (this.wt || 0) - dt) < 0) { this.wt = 0.25; this.watch(); for (const d of W.doors) if (d.shut > 0 && (d.shut -= 0.25) <= 0 && !this.near.some((a) => Math.hypot(a.pos.x - d.x, a.pos.z - d.z) < 1.4) && Math.hypot(P.pos.x - d.x, P.pos.z - d.z) > 1.4) { d.target = 0; } }
      if (play) { this.barkTick(dt0); if ((this.ft = (this.ft || 0) - dt) < 0) { this.ft = 0.08; this.target = this.findTarget(); this.opts = this.options(this.target); this.ui.prompt(this.opts); } for (const [k, , f] of this.opts || []) if (k && I.hit(k) && f) { this.opts = null; f(); break; } }
      if (this.mode === 'muerte') { this.deadT += dt0; this.cam.position.y = damp(this.cam.position.y, P.pos.y + 0.25, 3, dt0); this.cam.rotation.z = damp(this.cam.rotation.z, 1.1, 2.4, dt0); this.cam.updateMatrixWorld(); }
    }
    if (this.ui.mirror) { if (P.dirty) { P.dirty = false; P.dress(); P.show(true); } P.anim.combat = false; P.anim.speed = 0; P.anim.update(dt0); }
    I.hits.clear(); if (!play) I.dx = I.dy = 0; const C = this.cam; if (this.mode === 'menu') this.menuCam(dt0); this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse.copy(C.matrixWorld).invert())); W.update(sim || this.mode === 'menu' ? dt : dt0 * 0.15, this.hour, C.position);
    const u = this.post.mOut.uniforms, ins = W.inside, nt = W.sky.night, owl = P.buffs.curuxa ? 2.2 : 1; this.exp = damp(this.exp, (ins ? 2.3 : 1.65) * lerp(1, (P.torch ? (ins ? 0.75 : 1.7) : ins ? 1.5 : 2.6) * owl, nt) * this.opt.bright, 1.8, dt0); u.exp.value = this.exp; u.hurt.value = this.mode === 'menu' ? 0 : clamp(P.hurt * 0.9 + smooth(0.35, 0.05, P.hp / P.maxHp) * (0.5 + 0.14 * Math.sin(this.time * 5))); u.desat.value = clamp(smooth(0.4, 0.05, P.hp / P.maxHp) * 0.7 + (owl > 1 ? 0.35 : 0)); u.blur.value = this.ui.blur ? 2.2 : P.drunk > 30 ? (P.drunk - 30) / 40 : 0; u.time.value = this.time % 97; this.fadeK = damp(this.fadeK, this.fadeTo ?? 0, 3.2, dt0); u.fade.value = this.mode === 'menu' ? 0 : clamp(this.fadeK);
    if (!this.talk && this.mode !== 'cine') { if (u.dof) u.dof.value = damp(u.dof.value, 0, 6, dt0); W.sky.setPortraitLight(null, null, false, dt0); }
    if (this.mode !== 'menu') this.ui.hud(dt0); this.sound(dt0); this.post.render(W.scene, C, W.sky.sunDir, W.sky.day, W.sky.sunColor);
  }
  /** Pregones, saludos y conversaciones ambientales de los habitantes de Compostela. */
  barkTick(dt) {
    if (this.combat > 0 || this.flags.exodo || this.audio.isSpeaking) return;
    if ((this.barkT -= dt) > 0) return;
    this.barkT = 8.5 + R() * 7.5;
    const cand = this.near.filter((a) => a.alive && !a.gone && a.d > 2.2 && a.d < 13.5 && a.act !== 'dormir' && !this.hostile(this.player, a));
    if (!cand.length) return;
    const a = this.pick(cand);
    const cat = a.def.barkCat || (a.fac === 'guardia' ? 'guardia' : a.fac === 'iglesia' ? 'iglesia' : a.def.aldea ? 'aldea' : Math.hypot(a.pos.x - 1, a.pos.z - 26) < 28 ? 'mercado' : 'peregrino');
    const line = this.audio.bark(cat, { id: a.id, fem: a.fem, pos: a.pos });
    if (line) { a.barkT = 2.8; this.ui.bark(a.name, line); }
  }
  /** Cámara del inventario: el jugador visto de frente. */
  mirrorCam() { const P = this.player, C = this.cam; this.camHeld = true; P.anim.combat = false; P.show(true); const f = V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), s = V(f.z, 0, -f.x), t = V(P.pos.x, P.pos.y + 0.95, P.pos.z), r = this.world.phys.ray(t.x, t.y + 0.4, t.z, t.x + f.x * 3.4, t.y + 0.4, t.z + f.z * 3.4), d = r ? clamp(r.t * 3.4 - 0.25, 1.1, 3.1) : 3.1; C.fov = 42; C.updateProjectionMatrix(); C.position.copy(t).addScaledVector(f, d); C.position.y += 0.25; C.lookAt(t.x + s.x * d * 0.08, t.y, t.z + s.z * d * 0.08); C.updateMatrixWorld(true); }
  menuCam(dt) { this.menuT = (this.menuT || 0) + dt; const shots = this.menuShots ?? [[[-52, 24, 26], [-50, 21, 12], [-6, 21, -10]], [[7, 15.6, 61], [2, 15.5, 47], [1, 17, 10]], [[-30, 17, 128], [-6, 18, 112], [0, 22, 70]]], T = 16, k = Math.floor(this.menuT / T) % shots.length, f = (this.menuT % T) / T, [a, b, t] = shots[k], C = this.cam; this.hour = [7.6, 18.6, 7.2][k]; C.fov = 50; C.updateProjectionMatrix(); C.position.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)); C.lookAt(...t); C.updateMatrixWorld(true); this.ui.menuFade(Math.min(f * 6, (1 - f) * 6, 1)); }
  weather(dt) { const s = this.world.sky; if ((this.wx = (this.wx ?? 180) - dt) < 0) { this.wx = 140 + R() * 220; const r = R(); s.targetRain = r > 0.68 ? 0.4 + R() * 0.6 : 0; s.targetCloud = r > 0.68 ? 0.96 : 0.45 + R() * 0.35; } if (s.rain > 0.55 && R() < dt * 0.03) { s.triggerLightning(); this.later(() => this.audio.play('trueno'), 0.35 + R() * 0.5); } }
  sound(dt) {
    const W = this.world, C = this.cam, P = this.player, i = W.inside;
    let f = 0; for (const q of W.fires.vis || []) if (q.d < 7) f = Math.max(f, 1 - q.d / 7);
    if ((this.rt = (this.rt || 0) - dt) < 0) {
      this.rt = 0.5; const T = W.terrain; let r = 0;
      for (let k = 0; k < 8; k++) for (const d of [8, 18, 30]) if (T.heightAt(C.position.x + Math.cos(k * 0.785) * d, C.position.z + Math.sin(k * 0.785) * d) < 1.9) r = Math.max(r, 1 - d / 36);
      this.rv = r; this.cr = this.near.filter((a) => a.alive && a.d < 24).length / 12;
    }
    const mode = (this.mode === 'cine' || this.mode === 'slides') ? 'cinematica'
      : (this.combat > 0 || (this.siege && this.siege.ph !== 'espera')) ? 'combate'
      : (i?.id === 'basilica' || i?.id === 'antealtares' || i?.id === 'pinario') ? 'iglesia'
      : i?.id === 'taberna' ? 'taberna'
      : (this.inCity(C.position) && !this.flags.exodo && Math.hypot(C.position.x - 1, C.position.z - 26) < 42) ? 'mercado'
      : 'camino';
    this.audio.update(dt, { x: C.position.x, y: C.position.y, z: C.position.z, yaw: C.rotation.y }, { wind: 0.3 + W.sky.rain * 0.7, rain: W.sky.rain, fire: f, river: this.rv || 0, crowd: this.flags.exodo ? 0 : Math.min(1, this.cr || 0), night: W.sky.night, indoor: !!i, big: i?.big, mode });
  }
}

/* ================= puntos de interacción ================= */
const MARKS = {
  chest: (g, m, o) => { const c = g.chests[m.id], lk = m.lock && !c?.open; o.push(['KeyE', lk ? `Forzar: ${m.name} (${LOCK[m.lock]})` : `Abrir: ${m.name}`, () => g.openChest(m), m.owner && !g.flags.exodo]); },
  libro: (g, m, o) => o.push(['KeyE', m.id === 'scriptorium' ? 'Examinar los pergaminos' : 'Hojear los códices', () => { if (m.id === 'scriptorium' && g.stage('judas') >= 10 && !g.flags.pistaLetra) { g.addHours(0.5); g.clue('pistaLetra', 'La erre en gancho de la carta es la misma que firma los recibos del palacio: la letra del mayordomo Gonzalo.'); } else g.ui.tabs('cronica'); g.audio.play('papel'); }]),
  tumba: (g, m, o) => o.push(['KeyE', 'Rezar ante el sepulcro', () => { const F = g.flags; g.addHours(0.2); if (F.rezo !== g.day) { F.rezo = g.day; g.player.sta = g.player.maxSta; g.player.buffs.vigor = 300; g.player.xp('vitalidad', 8); g.ui.note('La losa está tibia. Te levantas con más fuerzas que al arrodillarte.'); } else g.ui.note('Ya has rezado hoy. Santiago también descansa.'); }]),
  documento: (g, m, o) => o.push(['KeyE', 'Coger la carta lacrada', () => { g.flags.cartaCogida = 1; g.player.give('carta'); g.audio.play('papel'); g.ui.note(ITEMS.carta.d, 'carta', 12); if (!g.stage('niebla')) { g.quests.niebla = 9; g.stage('niebla', 10); } }]),
  alquimia: (g, m, o) => o.push(['KeyE', m.name, () => alchemy(g, () => {})]),
  dados: (g, m, o) => { const b = g.npc('breixo'); if (b.alive && b.d < 5) o.push(['KeyE', 'Jugar a los dados', () => { if (!g.stage('dados')) g.stage('dados', 10); g.dice(); }]); },
  yunque: (g, m, o) => o.push(['KeyE', 'Yunque', () => { g.audio.play('yunque'); g.world.parts.clash(m.x, m.y + 0.1, m.z, 8); g.ui.note('Suena en si bemol. Tu padre habría dicho que desafina.'); }]),
  afilar: (g, m, o) => o.push(['KeyE', 'Afilar el arma', () => { const P = g.player, w = P.equip.arma; if (!w || w === 'baston') return g.ui.note('No llevas nada que afilar.'); g.audio.play('muela'); for (let i = 0; i < 12; i++) g.later(() => g.world.parts.clash(m.x, m.y + 0.2, m.z, 4), i * 0.12); P.filo[w] = 100; P.xp('espada', 1); g.addHours(0.2); g.ui.note('El filo vuelve a cantar.'); }]),
  diana: (g, m, o) => { if (!g.contest) o.push(['KeyE', 'Tirar cinco flechas', () => g.startContest()]); },
  bed: (g, m, o) => { const F = g.flags, ok = m.id === 'cama_taberna' ? F.cama >= g.day || F.exodo : m.id === 'cama_cuartel' ? g.stage('pastor') >= 100 : true; o.push(['KeyE', ok ? `Dormir (${m.name})` : `${m.name}: ${m.id === 'cama_taberna' ? 'habla con Aldonza' : 'solo para la guardia'}`, ok ? () => (g.siege ? g.ui.note('Nadie va a dormir esta noche.') : g.ui.waitPanel(true)) : null]); },
  campana: (g, m, o) => o.push(['KeyE', 'Tocar a rebato', () => { g.player.reach = 0.45; g.startSiege(); }]),
  caldero: (g, m, o) => o.push(['KeyE', 'Echar la adormidera', () => { g.player.take('somnifero'); g.player.xp('sigilo', 30); g.ui.black(['Te escondes entre las jaras y esperas a que cenen. Al cabo de una hora alguien se ríe solo. Luego, ya, nadie.'], () => { g.addHours(1.5); g.sleepCamp(); g.ui.note('El campamento duerme.'); }); }]),
  mamoa: (g, m, o) => {
    const F = g.flags, s = g.stage('moura');
    if (g.stage('berobreo') === 10 && !F.calcoMamoa) {
      o.push(['KeyF', 'Tomar calco de la losa (Breogán)', () => recordCalco(g, 'calcoMamoa', 'A Mámoa')]);
    }
    if (s >= 100) return;
    o.push(['KeyE', s && g.player.has('hidromiel') ? 'Dejar hidromiel en la losa' : 'Mirar bajo la losa', () => {
      const h = g.hour; if (!s) return g.ui.note('Piedra fría y musgo. Alguien ha dejado aquí flores, no hace mucho.'); if (!g.player.has('hidromiel')) return g.ui.note('Te falta el hidromiel. Aldonza lo vende.'); if (h > 5 && h < 23.5) return g.ui.note('A esta hora no hay nadie. Xoana dijo «pasada la medianoche».'); if (g.player.drawn) return g.ui.note('Sin hierro en la mano. Lo dijo dos veces.');
      g.player.take('hidromiel'); g.audio.play('campana', g.player.pos, 0.15); g.ui.black(['Dejas el cuenco en la losa y cierras los ojos, por educación.', 'Alguien canta muy bajo, muy cerca, en una lengua que no se parece a ninguna. Huele a miel y a tierra recién abierta.', 'Cuando miras, el cuenco está vacío. Dentro hay un torques de oro.'], () => { g.player.give('oro_moura'); g.stage('moura', 100); g.player.points++; g.ui.note('Has ganado un <b>talento</b> (K).', 'nivel'); });
    }]);
  },
  castro: (g, m, o) => {
    const F = g.flags;
    o.push(['KeyE', !F.calcoCastro ? 'Examinar y calcar la estela castrexa' : 'Mirar el trisquel del Castro Lupario', () => {
      g.known.add('castro');
      if (!F.calcoCastro) {
        recordCalco(g, 'calcoCastro', 'Castro de Lupario');
        g.ui.note('Tres espirales hondas talladas en granito hace mil años. Entre las cabañas redondas del este asoma un arca de bronce.', 'carta', 8);
      } else {
        g.ui.note('El trisquel del Castro de Lupario sigue intacto bajo el musgo atlántico.');
      }
    }]);
  },
  petroglifo: (g, m, o) => {
    const F = g.flags;
    o.push(['KeyE', !F.pedraCogida ? 'Examinar la Pena da Serpe' : 'Contemplar el petroglifo', () => {
      g.known.add('petroglifos');
      if (!F.pedraCogida) {
        F.pedraCogida = 1;
        g.player.give('pedra_raio');
        g.audio.play('coger');
        if (!g.stage('serpe')) g.quests.serpe = 9;
        g.stage('serpe', 20);
        g.known.add('santuario');
        g.player.xp('alquimia', 14);
        g.ui.note('Bajo los anillos del laberinto hallas una <b>pedra de raio</b> pulida. Lávala en la fuente del <b>Ara de Berobreo</b> (suroeste).', 'carta', 9);
      } else {
        g.ui.note('Los círculos concéntricos y la serpiente parecen moverse cuando cambia la luz sobre la piedra mojada.');
      }
    }]);
  },
  berobreo: (g, m, o) => {
    const F = g.flags;
    if (g.player.has('pedra_raio') && g.stage('serpe') < 100) {
      o.push(['KeyE', 'Sumergir la pedra de raio en la fuente de Berobreo', () => {
        g.known.add('santuario');
        g.player.take('pedra_raio');
        g.audio.play('campana', g.player.pos, 0.14);
        g.ui.black([
          'Sumerjes el hacha de piedra en la poza del crómlech. El agua está helada incluso en agosto.',
          'Al apartar el musgo del fondo, tus dedos rozan bronce antiguo: un trisquel sin herrumbre, como si alguien acabara de dejarlo.',
          'Al incorporarte, el viento entre los carballos huele a romero y a lluvia limpia.',
        ], () => {
          g.player.give('trisquel');
          g.stage('serpe', 100);
          g.player.buffs.vigor = 420;
          g.player.points++;
          g.player.xp('vitalidad', 24);
          g.ui.note('Recibes el <b>Trisquel de Berobreo</b> y <b>+1 talento</b> (K).', 'nivel', 7);
        });
      }]);
    } else {
      o.push(['KeyE', !F.calcoAra ? 'Examinar y calcar el Ara de Berobreo' : 'Beber de la fuente de Berobreo', () => {
        g.known.add('santuario');
        if (!F.calcoAra) {
          recordCalco(g, 'calcoAra', 'Ara de Berobreo');
          g.ui.note('«DEO LARI BEROBREO…». Las letras romanas se borran bajo el liquen del crómlech.', 'carta', 8);
        } else {
          g.player.sta = g.player.maxSta;
          g.player.hp = Math.min(g.player.maxHp, g.player.hp + 15);
          g.ui.note('El agua helada del santuario te despeja la cabeza y templa las fuerzas.');
        }
      }]);
    }
    if (g.player.has('pedra_raio') && !F.calcoAra) {
      o.push(['KeyF', 'Tomar calco del Ara (Breogán)', () => recordCalco(g, 'calcoAra', 'Ara de Berobreo')]);
    }
  },
};

function recordCalco(g, flag, nombre) {
  if (g.flags[flag]) return;
  g.flags[flag] = 1;
  g.audio.play('papel');
  const n = ['calcoMamoa', 'calcoCastro', 'calcoAra'].filter((k) => g.flags[k]).length;
  g.ui.note(`Calco tomado: <b>${nombre}</b> (${n}/3 piedras de Gallaecia).`, 'objetivo', 6);
  if (n >= 3 && g.stage('berobreo') === 10) g.stage('berobreo', 20);
}
export { rumor };
