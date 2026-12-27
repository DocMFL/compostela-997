// Mobiliario y utillaje. Todas las funciones reciben el Builder y dibujan en el marco local actual.
import * as THREE from 'three';
import { MODEL } from '../render/assets.js';
import { MAT } from '../render/textures.js';
import { DETAIL } from './builder.js';

export function inside(b, x, z, hx, hz, h, o = {}) {
  const p = b.world(x, 0, z);
  return { x: p.x, z: p.z, hx, hz, c: Math.cos(b.rot), s: Math.sin(b.rot), y0: p.y - 1, y1: p.y + h, ...o };
}

export const P = {
  table(b, x, z, w = 1.6, d = 0.8, ry = 0) {
    b.at(x, 0, z, ry, () => { const n = w > 2.3 ? 2 : 1; for (let i = 0; i < n; i++) b.model('wooden_table_02', (i - (n - 1) / 2) * (w / n), 0, 0, { sx: w / n / 1.14, sy: 0.975, sz: d / 0.7 }); b.solid(0, 0, 0, w, 0.78, d); });
  },
  bench(b, x, z, w = 1.5, ry = 0) {
    b.at(x, 0, z, ry, () => {
      b.box('tablon', 0, 0.41, 0, w, 0.06, 0.3, { uo: x * 1.3 }); for (const i of [-1, 1]) for (const k of [-1, 1]) b.cyl('viga', i * (w / 2 - 0.18), 0.21, k * 0.11, 0.028, 0.034, 0.43, 7, { ry: 0, rx: k * -0.12, rz: i * 0.1 });
      b.solid(0, 0, 0, w, 0.47, 0.32);
    });
  },
  stool(b, x, z) { b.model('wooden_stool_01', x, 0, z, { ry: x * 3.1 + z }); },
  bed(b, x, z, ry = 0, color = 0x7d5b42) {
    b.at(x, 0, z, ry, () => {
      for (const s of [-1, 1]) { b.box('viga', s * 0.5, 0.14, 0, 0.06, 0.2, 2.0); for (const k of [-1, 1]) b.box('viga', s * 0.5, 0, k * 1.0, 0.09, k < 0 ? 0.95 : 0.6, 0.09); }
      b.box('tablon', 0, 0.4, -1.0, 0.94, 0.42, 0.04); b.box('tablon', 0, 0.2, 1.0, 0.94, 0.3, 0.04); b.box('madera', 0, 0.2, 0, 0.94, 0.03, 1.94, { flip: true });
      b.soft('saco', 0, 0.22, 0, 0.96, 0.2, 1.92, { wrinkle: 0.03 }); b.soft('lana', 0, 0.27, 0.27, 1.08, 0.2, 1.42, { color, wrinkle: 0.045 }); b.soft('tela', 0, 0.35, -0.72, 0.64, 0.17, 0.36, { color: 0xe2d8c2, wrinkle: 0.03 }); b.soft('lana', 0, 0.42, -0.36, 1.06, 0.09, 0.24, { color: 0xb5a58a, wrinkle: 0.03 });
      b.solid(0, 0, 0, 1.05, 0.55, 2.05);
    });
  },
  chest(b, x, z, ry = 0) { b.model('treasure_chest', x, 0, z, { ry, sy: 1.05, box: [0.95, 0.66, 0.5] }); },
  barrel(b, x, z, y = 0) { b.model('wine_barrel_01', x, y, z, { ry: x * 5 + z * 3, box: [0.6, 0.86, 0.6] }); },
  crate(b, x, z, s = 0.7, ry = 0, y = 0) { const k = s / 0.62; b.model('wooden_crate_01', x, y, z, { ry, s: k, sy: k * 1.25, box: [0.8 * k, 0.43 * k, 0.4 * k] }); },
  sack(b, x, z, y = 0, c = 0xffffff) {
    b.lathe('saco', x, y, z, [[0.02, 0.0], [0.2, 0.015], [0.29, 0.1], [0.3, 0.24], [0.25, 0.4], [0.14, 0.52], [0.055, 0.57], [0.07, 0.6], [0.11, 0.66], [0.09, 0.67], [0.02, 0.62]], { color: c, jitter: 0.32, seg: 18, flat: 0.86, ry: x * 4 + z }); b.lathe('viga', x, y + 0.555, z, [[0.05, 0], [0.066, 0.012], [0.05, 0.026]], { seg: 9 });
  },
  hay(b, x, z, r = 1.5) {
    b.cyl('paja', x, 0, z, r, r * 0.8, r * 0.9, 14); b.cyl('paja', x, r * 0.9, z, r * 0.8, 0.12, r * 1.1, 14);
    b.cyl('viga', x, 0, z, 0.06, 0.05, r * 2.4, 6); b.solid(x, 0, z, r * 1.6, r * 1.6, r * 1.6);
  },
  shelf(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      for (const y of [0.5, 1.0, 1.5]) b.box('tablon', 0, y, 0, 1.3, 0.04, 0.32, { uo: y * 3 });
      for (const i of [-1, 1]) b.box('viga', i * 0.63, 0, 0, 0.06, 1.75, 0.32);
      for (let i = 0; i < 10; i++) {
        const y = [0.54, 1.04, 1.54][i % 3], px = -0.52 + (i * 0.115 + b.rng() * 0.05), k = b.rng();
        if (k < 0.55) P.jug(b, px, y, 0, 0.7 + b.rng() * 0.35); else if (k < 0.75) b.model('wooden_bowl_01', px, y, 0, { s: 0.75 }); else if (k < 0.88) b.model('food_apple_01', px, y, 0.05, {}); else P.candle(b, px, y, 0, { night: true, dead: true });
      }
      b.solid(0, 0, 0, 1.3, 1.75, 0.34);
    });
  },
  jug(b, x, y, z, s = 1) { b.lathe('barro', x, y, z, [[0.01, 0], [0.055, 0], [0.085, 0.05], [0.095, 0.11], [0.075, 0.18], [0.042, 0.22], [0.045, 0.255], [0.055, 0.265], [0.04, 0.25], [0.03, 0.2]], { s, color: b.rng.pick([0xffc29a, 0xe8a27a, 0xd9c9b8, 0x9a7a66]), seg: 16 }); },
  basket(b, x, y, z, fruit = true) { b.model('wicker_basket_01', x, y, z, { ry: x * 3 }); if (fruit) for (let i = 0; i < 7; i++) b.model('food_apple_01', x + (b.rng() - 0.5) * 0.2, y + 0.04 + (i > 4 ? 0.05 : 0), z + (b.rng() - 0.5) * 0.14, { ry: i, rx: i * 0.7 }); },
  hearth(b, x, z, lit = true) {
    b.model('stone_fire_pit', x, 0.03, z, { s: 0.82, ry: x * 2 + z });
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; b.cyl('corteza', x + Math.cos(a) * 0.17, 0.13, z + Math.sin(a) * 0.17, 0.055, 0.045, 0.55, 8, { ry: Math.PI / 2 - a, rx: 1.2, color: lit ? 0x55463a : 0x2e2a26 }); }
    if (!lit) return null;
    b.ball('ascua', x, 0.06, z, 0.24, 0.06, 0.24, { color: 0x77402f }); return b.fire(x, 0.12, z, 0.75);
  },
  pot(b, x, z) {
    for (let i = 0; i < 3; i++) { const a = i * 2.09; b.cyl('corteza', x + Math.cos(a) * 0.31, 0.83, z + Math.sin(a) * 0.31, 0.03, 0.026, 1.78, 6, { ry: Math.PI / 2 - a, rx: -0.36 }); }
    b.lathe('hierro', x, 0.52, z, [[0.01, 0], [0.13, 0.01], [0.22, 0.08], [0.25, 0.18], [0.23, 0.28], [0.2, 0.31], [0.225, 0.335], [0.205, 0.335], [0.19, 0.29], [0.01, 0.27]], { seg: 20, color: 0x4a4642 }); b.geo('hierro', new THREE.TorusGeometry(0.21, 0.009, 5, 16, Math.PI), new THREE.Matrix4().makeTranslation(x, 0.84, z), 0x4a4642); b.cyl('hierro', x, 1.05, z, 0.008, 0.008, 0.6, 5);
  },
  torch(b, x, y, z, ry = 0, o) {
    b.at(x, y, z, ry, () => {
      b.box('hierro', 0, 0, 0.05, 0.05, 0.2, 0.12, { color: 0x4a4540 });
      b.cyl('viga', 0, 0.22, 0.17, 0.03, 0.045, 0.6, 6, { rx: 0.35 });
      b.fire(0, 0.5, 0.28, 0.4, { torch: true, ...o });
    });
  },
  candle(b, x, y, z, o = {}) { b.model('wooden_candlestick', x, y, z, { s: 0.72 }); b.cyl('revoco', x, y + 0.155, z, 0.017, 0.015, 0.09, 9, { color: 0xffffff }); if (!o.dead) b.fire(x, y + 0.255, z, 0.075, { light: 0, ...o }); },
  brazier(b, x, z, o) {
    for (let i = 0; i < 3; i++) b.cyl('hierro', x + Math.cos(i * 2.09) * 0.2, 0, z + Math.sin(i * 2.09) * 0.2, 0.025, 0.02, 0.85, 5, { color: 0x3f3a36 });
    b.cyl('hierro', x, 0.75, z, 0.16, 0.3, 0.22, 10, { color: 0x3f3a36 }); b.ball('ascua', x, 0.95, z, 0.24, 0.06, 0.24, { color: 0xaa6650 });
    b.solid(x, 0, z, 0.5, 1, 0.5); return b.fire(x, 0.98, z, 0.6, o);
  },
  well(b, x, z) {
    b.lathe('laja', x, 0, z, [[1.0, -0.1], [0.98, 0.72], [0.94, 0.74]], { seg: 24 }); b.lathe('sillar', x, 0.72, z, [[1.04, 0], [1.05, 0.14], [1.02, 0.16], [0.72, 0.16], [0.7, 0.12], [0.7, -0.7]], { seg: 24 }); b.cyl('hierro', x, 0.3, z, 0.7, 0.7, 0.01, 16, { color: 0x05070a }); b.solid(x, 0, z, 1.9, 0.9, 1.9);
    for (const i of [-1, 1]) b.box('viga', x + i * 0.9, 0.3, z, 0.15, 2.0, 0.15);
    b.cyl('corteza', x, 2.0, z, 0.085, 0.08, 1.8, 10, { rz: Math.PI / 2 }); b.cyl('saco', x, 1.35, z, 0.013, 0.013, 0.65, 5, { color: 0xb09a6a }); b.cyl('saco', x, 1.93, z, 0.11, 0.11, 0.4, 10, { rz: Math.PI / 2, color: 0xb09a6a });
    b.model('wooden_bucket_01', x, 0.88, z, { s: 0.85 }); b.model('wooden_bucket_02', x + 1.35, 0, z + 0.4, {}); b.at(x, 0, z, 0, () => b.roof('losa', 2.25, 2.0, 1.6, 0.6, { th: 0.09, over: 0.2 }));
  },
  stall(b, x, z, ry, color) {
    b.at(x, 0, z, ry, () => {
      for (const i of [-1.35, 1.35]) { b.box('viga', i, 0, 0.78, 0.095, 2.05, 0.095); b.box('viga', i, 0, -0.78, 0.095, 2.52, 0.095); b.box('viga', i, 2.0, 0, 0.07, 0.07, 1.75, { rx: 0.27 }); }
      b.box('viga', 0, 2.02, 0.78, 2.86, 0.08, 0.08);
      b.box('tela', 0, 2.24, 0.05, 3.05, 0.035, 2.08, { rx: 0.27, color });
      // cenefa frontal de tela y ribete contrastado
      b.box('tela', 0, 1.84, 1.02, 3.04, 0.24, 0.025, { color });
      b.box('tela', 0, 1.78, 1.03, 3.04, 0.07, 0.025, { color: 0xe6d6b0 });
      b.box('tablon', 0, 0.8, 0.35, 2.75, 0.06, 0.98); b.box('tablon', 0, 0, 0.8, 2.75, 0.8, 0.05); b.box('lana', 0, 0.86, 0.38, 2.55, 0.02, 0.9, { color: 0xd8cab0 }); b.solid(0, 0, 0.35, 2.75, 0.87, 0.98);
      for (let i = 0; i < 18; i++) {
        const px = -1.18 + b.rng() * 2.36, k = b.rng.pick([0x9c3b22, 0xc79a3a, 0x6f7f35, 0xb5854c, 0xd9c08c, 0x5c3a62]);
        if (i < 4) P.basket(b, -1.08 + i * 0.65, 0.88, 0.16 + (i % 2) * 0.34, i !== 2); else if (i < 9) P.jug(b, px, 0.88, 0.68, 0.85 + b.rng() * 0.2); else if (i < 13) b.soft('lana', 0.95, 0.88 + (i - 9) * 0.085, 0.2, 0.42, 0.095, 0.32, { color: k, ry: 0.12 * i }); else if (i < 16) b.model('wooden_bowl_01', px, 0.88, 0.06, {});
      }
      P.crate(b, 0.92, -0.5, 0.55); P.sack(b, -1.0, -0.45); P.sack(b, -0.45, -0.55);
      // farolillo colgante fotogramétrico del puesto
      b.model('wooden_lantern_01', 1.24, 1.66, 0.85, { s: 0.78, ry: 0.4 });
      b.fire(1.24, 1.84, 0.85, 0.15, { night: true, light: 0.5 });
    });
  },
  cart(b, x, z, ry) {
    b.at(x, 0, z, ry, () => {
      b.box('madera', 0, 0.72, 0, 1.3, 0.08, 2.5);
      for (const s of [-1, 1]) {
        b.box('tablon', s * 0.65, 0.8, 0, 0.05, 0.42, 2.5); b.cyl('viga', s * 0.82, 0.6, 0, 0.6, 0.6, 0.1, 18, { rz: Math.PI / 2 });
        b.cyl('hierro', s * 0.83, 0.6, 0, 0.62, 0.62, 0.05, 18, { rz: Math.PI / 2, open: true, color: 0x4a4540 }); b.box('viga', s * 0.35, 0.68, 2.0, 0.09, 0.09, 2.0);
      }
      b.cyl('viga', 0, 0.6, 0, 0.06, 0.06, 1.7, 6, { rz: Math.PI / 2 }); b.solid(0, 0, 0, 1.7, 1.2, 2.5);
    });
  },
  wagon(b, x, z, ry, color = 0xd8ccb2) {
    b.at(x, 0, z, ry, () => {
      P.cart(b, 0, 0, 0);
      for (const dz of [-1.05, -0.35, 0.35, 1.05]) b.geo('viga', new THREE.TorusGeometry(0.76, 0.032, 6, 16, Math.PI), new THREE.Matrix4().makeTranslation(0, 1.2, dz));
      const g = new THREE.CylinderGeometry(0.79, 0.79, 2.35, 18, 1, true, 0, Math.PI);
      g.rotateZ(Math.PI / 2); g.rotateY(Math.PI / 2);
      b.geo('tela', g, new THREE.Matrix4().makeTranslation(0, 1.2, 0), color);
      P.barrel(b, 0.18, -0.55, 0.8); P.sack(b, -0.25, 0.45, 0.8);
    });
  },
  tent(b, x, z, ry, r = 2.4, color = 0xc9bb98, band = 0x7c1f1a) {
    b.at(x, 0, z, ry, () => {
      const seg = 28, g = new THREE.CylinderGeometry(r * 0.96, r, 1.5, seg, 1, true, 0.35, Math.PI * 2 - 0.7), c = new THREE.ConeGeometry(r * 1.08, 1.7, seg, 1, true);
      for (const q of [g, c]) { const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * 5); }
      b.geo('tela', g, new THREE.Matrix4().makeTranslation(0, 0.75, 0), color); b.geo('tela', c, new THREE.Matrix4().makeTranslation(0, 2.3, 0), color);
      b.cyl('tela', 0, 1.36, 0, r * 1.09, r * 1.06, 0.2, seg, { open: true, color: band }); b.cyl('viga', 0, 0, 0, 0.06, 0.05, 3.5, 6); b.ball('oro', 0, 3.5, 0, 0.09);
      for (let i = 0; i < 10; i++) { const a = 0.45 + (i / 9) * (6.28 - 0.9); b.solid(Math.sin(a) * r, 0, Math.cos(a) * r, 1.4, 1.8, 0.2, a); }
      b.interiors.push(inside(b, 0, 0, r * 0.8, r * 0.8, 3));
    });
  },
  rack(b, x, z, ry) {
    b.at(x, 0, z, ry, () => {
      for (const i of [-1, 1]) b.box('viga', i * 0.9, 0, 0, 0.1, 1.3, 0.1);
      for (const y of [0.45, 1.15]) b.box('viga', 0, y, 0, 1.9, 0.07, 0.07);
      b.solid(0, 0, 0, 2, 1.3, 0.4);
      for (let i = 0; i < 4; i++) {
        const px = -0.65 + i * 0.42;
        if (i % 2) { b.cyl('viga', px, 0, 0.1, 0.018, 0.018, 2.1, 5); b.cyl('hierro', px, 2.08, 0.1, 0.035, 0.002, 0.24, 4); }
        else { b.box('hierro', px, 0.25, 0.1, 0.05, 0.85, 0.012); b.box('hierro', px, 1.1, 0.1, 0.2, 0.04, 0.04, { color: 0x8a7a55 }); b.cyl('viga', px, 1.13, 0.1, 0.018, 0.018, 0.14, 5); }
      }
    });
  },
  dummy(b, x, z) {
    b.cyl('viga', x, 0, z, 0.06, 0.06, 1.7, 7); b.cyl('paja', x, 0.8, z, 0.24, 0.27, 0.65, 10); b.box('viga', x, 1.32, z, 1.1, 0.07, 0.07);
    b.ball('saco', x, 1.68, z, 0.15, 0.17, 0.15); b.solid(x, 0, z, 0.5, 1.8, 0.5);
  },
  target(b, x, z, ry) {
    b.at(x, 0, z, ry, () => {
      b.cyl('paja', 0, 1.2, 0, 0.6, 0.6, 0.24, 18, { rx: Math.PI / 2 });
      for (const [r, c, k] of [[0.42, 0x9c2b1a, 0], [0.26, 0xe0d2ac, 1], [0.1, 0x9c2b1a, 2]]) b.cyl('tela', 0, 1.2, 0.123 + k * 0.004, r, r, 0.005, 18, { rx: Math.PI / 2, color: c });
      for (const i of [-1, 1]) b.box('viga', i * 0.4, 0, -0.16, 0.08, 1.7, 0.08);
      b.solid(0, 0.4, 0, 1.2, 1.4, 0.3);
    });
  },
  fence(b, x0, z0, x1, z1) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.2)), ry = Math.atan2(-(z1 - z0), x1 - x0), l = L / n;
    const gy = (x, z) => { const p = b.world(x, 0, z); return b.terrain.heightAt(p.x, p.z) - p.y; };
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, y = gy(x, z); b.cyl('viga', x, y - 0.2, z, 0.06, 0.05, 1.35, 6);
      if (i === n) break;
      const xa = x + (x1 - x0) / n, za = z + (z1 - z0) / n, y2 = gy(xa, za), mx = (x + xa) / 2, mz = (z + za) / 2, my = (y + y2) / 2;
      for (const h of [0.45, 0.9]) b.box('viga', mx, my + h, mz, l + 0.1, 0.07, 0.05, { ry, rz: Math.atan2(y2 - y, l) });
      b.solid(mx, my - 0.3, mz, l, 1.35, 0.1, ry);
    }
  },
  cross(b, x, z, h = 2.6) {
    b.box('viga', x, 0, z, 0.16, h, 0.14); b.box('viga', x, h * 0.68, z, h * 0.42, 0.15, 0.13);
    for (let i = 0; i < 6; i++) b.model('rock_moss_set_01', x + Math.cos(i) * 0.3, 0.02, z + Math.sin(i) * 0.3, { only: 'rock02', offset: [-0.06, 0, 2.14], s: 0.28, ry: i * 2 });
    b.solid(x, 0, z, 0.3, h, 0.3);
  },
  /** Cruceiro gallego de piedra labrada sobre gradas. */
  marketCross(b, x, z) {
    b.at(x, 0, z, 0, () => {
      b.cyl('sillar', 0, 0, 0, 1.65, 1.55, 0.28, 8);
      b.cyl('sillar', 0, 0.28, 0, 1.25, 1.15, 0.28, 8);
      b.cyl('sillar', 0, 0.56, 0, 0.72, 0.62, 0.45, 8);
      b.cyl('sillar', 0, 1.0, 0, 0.22, 0.17, 3.1, 8);
      b.cyl('sillar', 0, 4.05, 0, 0.22, 0.38, 0.36, 8, { color: 0xefe2cc });
      b.box('sillar', 0, 4.4, 0, 0.2, 1.35, 0.18, { color: 0xf5ebd8 });
      b.box('sillar', 0, 5.15, 0, 0.95, 0.2, 0.18, { color: 0xf5ebd8 });
      b.solid(0, 0, 0, 2.6, 4.8, 2.6);
    });
  },
  grave(b, x, z, ry) {
    b.at(x, 0, z, ry, () => { b.box('sillar', 0, -0.1, 0, 0.75, 0.28, 1.9, { color: 0xcfc8ba }); b.box('sillar', 0, 0.05, -0.95, 0.6, 0.75, 0.14, { color: 0xbfb8aa }); });
  },
  banner(b, x, y, z, ry, color, w = 0.9, h = 2.4) {
    b.at(x, y, z, ry, () => { b.cyl('viga', 0, 0, 0, 0.025, 0.025, w + 0.2, 5, { rz: Math.PI / 2 }); b.box('lana', 0, -h, 0.02, w, h, 0.02, { color }); });
  },
  /** Guirnalda aérea de banderines medievales entre dos postes/fachadas. */
  pennantLine(b, x0, y0, z0, x1, y1, z1, colors = [0x9c2e22, 0xc89e3c, 0x385872, 0xe4d4b0, 0x4b6a3c]) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), seg = Math.max(6, Math.round(L / 1.05));
    const sag = Math.min(1.4, L * 0.075);
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg, tm = (t0 + t1) * 0.5;
      const ym = y0 + (y1 - y0) * tm - Math.sin(tm * Math.PI) * sag;
      const xm = x0 + dx * tm, zm = z0 + dz * tm;
      const dl = L / seg;
      b.box('saco', xm, ym, zm, dl + 0.04, 0.024, 0.024, { ry, color: 0x7b674b });
      if (i > 0 && i < seg - 1) {
        const c = colors[i % colors.length];
        b.box('tela', xm, ym - 0.42, zm, 0.34, 0.42, 0.02, { ry, color: c });
        b.box('tela', xm, ym - 0.58, zm, 0.18, 0.16, 0.02, { ry, color: c });
      }
    }
  },
  /** Farol medieval callejero sobre poste de roble. */
  lanternPost(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      b.box('sillar', 0, 0, 0, 0.46, 0.32, 0.46);
      b.cyl('viga', 0, 0.25, 0, 0.095, 0.075, 3.25, 7);
      b.box('viga', 0.32, 3.25, 0, 0.72, 0.08, 0.08);
      b.box('viga', 0.18, 2.95, 0, 0.06, 0.45, 0.06, { rz: -0.78 });
      b.cyl('hierro', 0.58, 2.86, 0, 0.11, 0.09, 0.26, 6, { color: 0x3b3632 });
      b.box('hierro', 0.58, 3.12, 0, 0.22, 0.06, 0.22, { color: 0x3b3632 });
      b.fire(0.58, 2.94, 0, 0.22, { night: true, light: 0.75 });
      b.solid(0, 0, 0, 0.42, 3.2, 0.42);
    });
  },
  /** Enseña colgante de taberna o gremio en fachada. */
  sign(b, x, y, z, ry = 0, color = 0x8a5c28) {
    b.at(x, y, z, ry, () => {
      b.box('hierro', 0, 0.3, 0.48, 0.04, 0.04, 0.96, { color: 0x3a3632 });
      b.box('hierro', 0, 0.14, 0.22, 0.03, 0.36, 0.03, { rx: 0.75, color: 0x3a3632 });
      b.box('tablon', 0, -0.26, 0.54, 0.06, 0.52, 0.68, { color });
      b.box('oro', 0, -0.08, 0.54, 0.08, 0.16, 0.24);
    });
  },
  /** Abrevadero de piedra con agua. */
  trough(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      b.box('sillar', 0, 0, 0, 1.9, 0.68, 0.85, { solid: true });
      b.box('hierro', 0, 0.66, 0, 1.62, 0.04, 0.58, { color: 0x1a3038 });
    });
  },
  /** Leñera apilada junto a las casas. */
  woodpile(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.cyl('corteza', (i - (3 - r) * 0.5) * 0.24, 0.11 + r * 0.2, 0, 0.1, 0.095, 0.85, 7, { rx: Math.PI / 2 });
      b.solid(0, 0, 0, 1.1, 0.7, 0.9);
    });
  },
  /** Chimenea de granito en tejado con humo suave. */
  chimney(b, x, y, z, smoke = false) {
    b.box('mamposteria', x, y, z, 0.72, 1.55, 0.72, { grime: 0.35 });
    b.box('losa', x, y + 1.55, z, 0.92, 0.12, 0.92);
    if (smoke) b.fire(x, y + 1.72, z, 0.32, { light: 0, smoke: true, smokeRate: 1.35 });
  },
  /** Picota / cepo medieval de madera y hierro en la plaza. */
  pillory(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      b.box('sillar', 0, 0, 0, 2.4, 0.24, 2.0, { solid: true, grime: 0.4 });
      for (const s of [-0.62, 0.62]) b.box('viga', s, 0.24, 0, 0.16, 1.65, 0.16);
      b.box('tablon', 0, 1.32, 0, 1.48, 0.44, 0.09);
      for (const s of [-0.42, 0, 0.42]) b.cyl('hierro', s, 1.52, 0, 0.09, 0.09, 0.11, 10, { rx: Math.PI / 2, color: 0x262422 });
      b.box('hierro', 0, 1.76, 0, 1.52, 0.05, 0.11, { color: 0x353230 });
      b.solid(0, 0, 0, 1.7, 1.8, 0.9);
    });
  },
  /** Poste de justicia con jaula de hierro colgante (estética oscura estilo The Witcher 3). */
  hangingCage(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      b.box('sillar', 0, 0, 0, 0.8, 0.38, 0.8, { solid: true, grime: 0.4 });
      b.cyl('viga', 0, 0.3, 0, 0.14, 0.11, 4.4, 8);
      b.box('viga', 0.72, 4.35, 0, 1.75, 0.14, 0.14);
      b.box('viga', 0.38, 3.85, 0, 0.1, 0.95, 0.1, { rz: -0.78 });
      // cadena y jaula de barrotes de hierro
      b.cyl('hierro', 1.38, 3.45, 0, 0.02, 0.02, 0.9, 5, { color: 0x2c2a2a });
      for (const y of [2.15, 2.78, 3.4]) b.geo('hierro', new THREE.TorusGeometry(0.36, 0.022, 5, 12), new THREE.Matrix4().makeTranslation(1.38, y, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), 0x2c2a2a);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.cyl('hierro', 1.38 + Math.cos(a) * 0.36, 2.15, Math.sin(a) * 0.36, 0.015, 0.015, 1.25, 5, { color: 0x2c2a2a }); }
      b.solid(0, 0, 0, 0.8, 4.2, 0.8);
    });
  },
  /** Pináculo gótico de granito labrado para contrafuertes y fachada. */
  gothicSpire(b, x, y, z, h = 1.9) {
    b.box('sillar', x, y, z, 0.56, 0.36, 0.56, { grime: 0.35 });
    b.cyl('sillar', x, y + 0.36, z, 0.24, 0.03, h, 4, { ry: Math.PI / 4, color: 0xc8c0b4 });
    b.ball('sillar', x, y + 0.36 + h, z, 0.08, 0.11, 0.08, { color: 0xd0c6b8 });
  },
  /** Cabaña circular castrexa en ruinas de granito en seco con lareira central. */
  castroHut(b, x, z, r = 2.6, ry = 0) {
    b.at(x, 0, z, ry, () => {
      const segs = 14;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        if (Math.abs(a - Math.PI) < 0.36) continue; // entrada orientada a +z/-z local
        const h = 1.05 + ((i * 37) % 5) * 0.24;
        b.box('mamposteria', Math.sin(a) * r, -0.15, Math.cos(a) * r, (2 * Math.PI * r) / segs + 0.18, h, 0.55, { ry: a, solid: true, grime: 0.55, color: 0x6f7368 });
      }
      // Jambas monolíticas en el acceso y lareira central
      for (const s of [-0.55, 0.55]) b.box('roca', s, -0.1, -r, 0.32, 1.55, 0.45, { solid: true, color: 0x767a6d });
      b.cyl('roca', 0, 0, 0, 0.62, 0.68, 0.16, 10, { color: 0x50524c });
    });
  },
  /** Menhir / pedra fita de granito cubierto de musgo con base de bolos fotogramétricos. */
  menhir(b, x, z, h = 2.6, ry = 0) {
    b.at(x, 0, z, ry, () => {
      b.cyl('roca', 0, -0.25, 0, 0.42, 0.22, h, 7, { rx: 0.04, rz: -0.03, color: 0x6c7266 });
      b.ball('roca', 0, h - 0.3, 0, 0.22, 0.18, 0.22, { seg: 6, color: 0x656c5e });
      b.model('rock_moss_set_02', 0.35, -0.06, 0.22, { s: 0.42, ry: ry + 1.2, only: '10' });
      b.solid(0, 0, 0, 0.85, h, 0.85);
    });
  },
  /** Estela castrexa con trisquel labrado en bajorrelieve (estilo Castro de Santa Trega / Lupario). */
  trisquelStele(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      b.box('roca', 0, -0.1, 0, 1.35, 0.32, 0.85, { solid: true, color: 0x6a6e63 });
      b.box('sillar', 0, 0.2, 0, 0.92, 2.05, 0.34, { solid: true, grime: 0.5, color: 0x7a7e72 });
      b.cyl('sillar', 0, 2.22, 0, 0.46, 0.46, 0.34, 14, { rx: Math.PI / 2, color: 0x7a7e72 });
      // Aro y tres espirales del trisquel en relieve
      b.geo('sillar', new THREE.TorusGeometry(0.32, 0.032, 6, 18), new THREE.Matrix4().makeTranslation(0, 1.52, 0.18), 0x9c9884);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + 0.3;
        b.geo('oro', new THREE.TorusGeometry(0.11, 0.022, 5, 12), new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.14, 1.52 + Math.sin(a) * 0.14, 0.19), 0x8a7d5a);
      }
      b.ball('oro', 0, 1.52, 0.19, 0.045, 0.045, 0.03, { color: 0x9b8c62 });
    });
  },
  /** Laja granítica inclinada con petroglifos concéntricos de laberinto y serpiente. */
  petroglyphSlab(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      b.box('roca', 0, -0.35, 0, 4.6, 0.95, 3.6, { rx: 0.12, solid: true, color: 0x6b6f65 });
      b.model('rock_moss_set_02', -2.4, -0.1, 1.2, { s: 0.72, ry: 0.8, only: '13' });
      b.model('rock_moss_set_02', 2.3, -0.1, -1.1, { s: 0.65, ry: 2.3, only: '10' });
      // Anillos concéntricos del petroglifo grabados en relieve suave
      for (const r of [0.24, 0.48, 0.74, 1.0]) {
        b.geo('sillar', new THREE.TorusGeometry(r, 0.028, 5, 22), new THREE.Matrix4().makeTranslation(-0.35, 0.64, -0.15).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 + 0.12)), 0x8f8a76);
      }
      // Motivo serpentiforme junto al laberinto
      for (let i = 0; i < 6; i++) {
        const sx = 0.95 + Math.sin(i * 1.15) * 0.24, sz = -0.85 + i * 0.34;
        b.ball('sillar', sx, 0.62 - sz * 0.12, sz, 0.09, 0.035, 0.14, { color: 0x8d8874 });
      }
      b.cyl('roca', -1.45, 0.56, 0.85, 0.24, 0.28, 0.14, 10, { color: 0x565a52 });
      b.fire(-1.45, 0.7, 0.85, 0.26, { night: true, light: 0.7, smoke: true, smokeRate: 0.8 });
    });
  },
  /** Ara votiva galaico-romana dedicada a Berobreo junto a una fuente sagrada circular. */
  celticAltar(b, x, z, ry = 0) {
    b.at(x, 0, z, ry, () => {
      // Poza circular de la fuente sagrada
      b.cyl('sillar', 0, -0.1, -1.5, 1.45, 1.55, 0.45, 16, { open: true, color: 0x6b7268 });
      b.cyl('hierro', 0, 0.18, -1.5, 1.38, 1.38, 0.04, 16, { color: 0x163834 });
      b.model('rock_moss_set_02', -1.65, -0.08, -1.8, { s: 0.55, ry: 1.4, only: '10' });
      b.model('rock_moss_set_02', 1.65, -0.08, -1.2, { s: 0.5, ry: 3.1, only: '13' });
      b.solid(0, 0, -1.5, 2.9, 0.5, 2.9);
      // Ara votiva escalonada
      b.box('sillar', 0, 0, 0.95, 1.05, 0.24, 0.95, { solid: true, grime: 0.45, color: 0x767a6e });
      b.box('sillar', 0, 0.24, 0.95, 0.62, 1.05, 0.56, { solid: true, grime: 0.45, color: 0x808478 });
      b.box('sillar', 0, 1.29, 0.95, 0.82, 0.2, 0.74, { color: 0x85897d });
      b.cyl('roca', 0, 1.49, 0.95, 0.18, 0.22, 0.08, 10, { color: 0x545850 });
      b.fire(0, 1.58, 0.95, 0.24, { always: true, light: 0.85, smoke: true, smokeRate: 0.6 });
    });
  },
  /** Escultura gótica de piedra fotogramétrica sobre pedestal escalonado. */
  gothicStatue(b, x, y, z, ry = 0, s = 1.05) {
    b.at(x, y, z, ry, () => {
      b.box('sillar', 0, 0, 0, 1.35 * s, 0.28, 1.35 * s, { solid: true, grime: 0.4, color: 0xd0c6b4 });
      b.box('sillar', 0, 0.28, 0, 1.05 * s, 0.72, 1.05 * s, { solid: true, grime: 0.35, color: 0xd8cebc });
      b.box('sillar', 0, 1.0, 0, 1.18 * s, 0.14, 1.18 * s, { color: 0xe2d8c6 });
      b.model('gothic_statue', 0, 1.14 + 1.21 * s, 0, { s, ry: 0, box: [1.1 * s, 1.9 * s, 1.1 * s] });
    });
  },
  /** Farol medieval de madera y hierro forjado colgado en brazo de pared. */
  wallLantern(b, x, y, z, ry = 0, o = {}) {
    b.at(x, y, z, ry, () => {
      b.box('hierro', 0, 0.24, 0.18, 0.045, 0.045, 0.42, { color: 0x2f2b28 });
      b.box('hierro', 0, 0.12, 0.08, 0.035, 0.24, 0.035, { rx: 0.65, color: 0x2f2b28 });
      b.model('wooden_lantern_01', 0, -0.18, 0.34, { s: 0.92 });
      b.fire(0, 0.02, 0.34, 0.17, { night: true, light: 0.65, ...o });
    });
  },
  /** Lámpara araña medieval de hierro colgada de las vigas (basílica, palacio, taberna). */
  chandelier(b, x, y, z, s = 1.15, o = {}) {
    b.at(x, y, z, 0, () => {
      b.cyl('hierro', 0, -0.45, 0, 0.018, 0.018, 0.9, 6, { color: 0x282522 });
      b.model('lantern_chandelier_01', 0, 0, 0, { s });
      b.fire(0, -1.0 * s, 0, 0.28, { always: true, light: 1.1, ...o });
    });
  },
  /** Estantería monástica de madera envejecida (scriptorium y palacio). */
  bookshelf(b, x, z, ry = 0) { b.model('wooden_bookshelf_worn', x, 0, z, { ry, s: 1.0, box: [1.35, 2.05, 0.56] }); },
  /** Caja de mercancías medieval fotogramétrica. */
  crateLarge(b, x, z, ry = 0, y = 0) { b.model('wooden_crate_02', x, y, z, { ry, s: 1.0, box: [0.55, 0.5, 1.18] }); },
  /** Escalera de mano apoyada contra fachada o muralla. */
  ladder(b, x, z, ry = 0, s = 1.15) { b.model('wooden_ladder_02', x, 0, z, { ry, s }); },
  /** Tinaja de barro fotogramétrica y jarra de peltre. */
  ceramicPot(b, x, y, z, s = 1.0) { b.model('ceramic_pot', x, y, z, { s, ry: x * 3 + z }); },
  metalJug(b, x, y, z, s = 0.88) { b.model('metal_jug', x, y, z, { s, ry: x * 5 + z }); },
  /** Bolo de granito musgoso y tronco caído fotogramétricos. */
  mossBoulder(b, x, z, s = 0.9, ry = 0) { b.model('rock_moss_set_02', x, -0.06, z, { s, ry, only: '14', box: [1.4 * s, 0.9 * s, 1.0 * s] }); },
  fallenLog(b, x, z, ry = 0, s = 1.0) {
    const p = b.world(x, -0.04, z), parts = MODEL.dead_tree_trunk || [];
    if (parts.length) {
      const g = new THREE.Group(); g.position.copy(p); g.rotation.y = b.rot + ry; g.scale.setScalar(s);
      for (const q of parts) { const m = new THREE.Mesh(q.geo, MAT[q.key] ?? q.mat); m.castShadow = false; m.receiveShadow = true; g.add(m); }
      g.boundingSphere = new THREE.Sphere(p.clone(), 3.2 * s);
      g.userData.cullDist = 38;
      DETAIL.push(g);
      b.dynamic.push(g);
    }
    b.solid(x, 0, z, 2.8 * s, 0.35 * s, 0.35 * s, ry);
  },
};
