import * as THREE from 'three';
import { Terrain, U } from './terrain.js';
import { Physics, Nav } from './physics.js';
import { Builder, DETAIL } from './builder.js';
import { buildCity } from './city.js';
import { buildVegetation, SMALL } from './vegetation.js';
import { Sky } from '../render/sky.js';
import { Fires, Particles, Rain, Shafts, Birds, Motes, GroundMist } from '../render/effects.js';
import { buildMaterials } from '../render/textures.js';
import { damp } from '../core/util.js';

/** Mundo completo: terreno, ciudad, vegetación, clima y sus actualizaciones por fotograma. */
export class World {
  constructor(renderer, camera = null) { this.renderer = renderer; this.camera = camera; this.scene = new THREE.Scene(); this.api = {}; this.inside = null; this.wheelT = 0; this.bellSwing = 0; }
  async build(progress) {
    DETAIL.length = 0; SMALL.length = 0;
    const step = async (p, msg) => { progress(p, msg); await new Promise((r) => setTimeout(r)); };
    await buildMaterials((k) => progress(k * 0.35, 'Trayendo granito de las canteras…'));
    this.terrain = new Terrain(); await this.terrain.build((k) => progress(0.35 + k * 0.3, 'Levantando los montes de Galicia…')); this.scene.add(this.terrain.group);
    await step(0.66, 'Alzando la muralla de Sisnando…'); this.phys = new Physics(this.terrain); const b = (this.b = new Builder(this.phys, this.terrain)); buildCity(b, this.api);
    this.terrain.clearGrass(b.interiors);
    await step(0.76, 'Techando casas y pallozas…'); b.flush(this.scene); for (const d of b.dynamic) this.scene.add(d); for (const d of b.doors) this.scene.add(d.group);
    await step(0.82, 'Plantando carballos…'); this.veg = buildVegetation(this.scene, this.terrain, this.phys);
    this.terrain.setMirrorHideLists(SMALL, DETAIL);
    await step(0.9, 'Trazando caminos…'); this.nav = new Nav(this.phys, this.terrain); for (const q of this.api.nav) this.openNav(q);
    this.sky = new Sky(this.scene, this.renderer, this.camera); this.sky.attachAll(this.scene);
    this.parts = new Particles(this.scene); this.fires = new Fires(this.scene, b.fires); this.rain = new Rain(this.scene); this.shafts = new Shafts(this.scene, b.shafts); this.birds = new Birds(this.scene, 12); this.motes = new Motes(this.scene); this.mist = new GroundMist(this.scene, this.terrain); this.doors = b.doors; this.interact = b.interact; this.interiors = b.interiors;
  }
  /** Los puentes cruzan celdas de agua que la rejilla había marcado como intransitables. */
  openNav({ x0, z0, x1, z1, w }) { const n = this.nav, L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L; for (let a = 0; a <= L; a += 0.3) for (let b = -w / 2; b <= w / 2; b += 0.3) n.block[n.i(z0 + uz * a + ux * b) * n.n + n.i(x0 + ux * a - uz * b)] = 0; }
  insideAt(x, y, z) { for (const i of this.interiors) { const dx = x - i.x, dz = z - i.z; if (Math.abs(dx * i.c - dz * i.s) < i.hx && Math.abs(dx * i.s + dz * i.c) < i.hz && y > i.y0 && y < i.y1) return i; } return null; }
  toggleDoor(d, from) { if (d.target) d.target = 0; else { const s = Math.sin(d.base), c = Math.cos(d.base), side = (from.x - d.group.position.x) * s + (from.z - d.group.position.z) * c; d.target = side > 0 ? 1 : -1; } }
  setGate(k, open) { for (const [i, d] of this.api.gates[k].entries()) d.target = open ? (i ? -1 : 1) : 0; }
  ringBells(k = 1) { this.bellSwing = Math.max(this.bellSwing, k); }
  update(dt, hour, cam) {
    U.uTime.value += dt; U.uCam.value.copy(cam); this.inside = this.insideAt(cam.x, cam.y, cam.z);
    this.sky.update(hour, cam, dt, this.inside ? (this.inside.big ? 0.82 : 1) : 0); this.terrain.updateWater(dt, this.sky, cam, !!this.inside); this.parts.light = 0.08 + this.sky.day * 0.9; this.fires.indoor = !!this.inside; this.fires.update(cam, dt, this.sky.night + this.sky.rain * 0.4, this.parts); this.parts.update(dt); this.rain.update(this.inside ? 0 : this.sky.rain, this.sky.day);
    this.shafts.update(this.sky.sunDir, this.sky.day, this.sky.cloud, Math.hypot(cam.x, cam.z + 10) < 40);
    this.birds?.update(this.sky.day, this.sky.siege, this.sky.night);
    this.motes?.update(this.sky.day, this.sky.night, this.sky.siege, this.sky.rain);
    this.mist?.update(cam, this.sky, !!this.inside);
    for (const d of this.doors) { if (Math.abs(d.open - d.target) < 0.001) continue; const o = d.open; d.open = damp(d.open, d.target, d.big ? 1.6 : 6, dt); if (Math.abs(d.open - d.target) < 0.002) d.open = d.target; d.group.rotation.y = d.base + d.open * 1.75; d.col.on = Math.abs(d.open) < 0.35 && !d.broken; }
    U.uWetV.value = U.uWet.value * (this.inside ? 0 : 1);
    if ((this.smallT = (this.smallT ?? 0) - dt) <= 0) {
      this.smallT = 0.25;
      for (const m of SMALL) m.visible = m.boundingSphere.distanceToPoint(cam) < 36;
      for (const m of DETAIL) m.visible = m.boundingSphere.distanceToPoint(cam) < (m.userData.cullDist || 42);
    }
    this.api.wheel.rotation.z += dt * 0.55; if (this.bellSwing > 0.001) { this.bellT = (this.bellT || 0) + dt; this.bellSwing *= Math.exp(-dt * 0.12); this.api.bells.forEach((g, i) => (g.rotation.z = Math.sin(this.bellT * 2.9 + i * 1.1) * 0.75 * Math.min(1, this.bellSwing))); }
  }
}
