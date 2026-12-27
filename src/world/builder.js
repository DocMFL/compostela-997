import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT } from '../render/textures.js';
import { MODEL } from '../render/assets.js';
import { makeRng, vnoise } from '../core/util.js';

/** Metros que cubre una repetición de cada textura. */
const TILE = { sillar: 2, marmol: 1.5, mamposteria: 2, laja: 2.5, revoco: 2.2, barro: 2, madera: 2, tablon: 1.8, viga: 2, porton: 2, paja: 2.5, losa: 2.6, tierra: 1.4, empedrado: 1.6, enlosado: 2, hierro: 0.6, oro: 0.5, tela: 0.3, lana: 0.3, saco: 0.3, cuero: 0.4, corteza: 1, hierba: 2, roca: 2, ascua: 1 };
const CH = 64, _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3(), _c = new THREE.Color();

/** Mallas de detalle fotogramétrico pequeño para recorte por distancia y exclusión del espejo del agua. */
export const DETAIL = [];

const NO_SHADOW_MODELS = new Set([
  'wooden_lantern_01', 'lantern_chandelier_01', 'metal_jug', 'ceramic_pot',
  'treasure_chest', 'wooden_candlestick', 'wooden_bowl_01', 'wooden_bucket_01',
  'wooden_bucket_02', 'wicker_basket_01', 'wooden_stool_01', 'wooden_table_02',
  'food_apple_01', 'wooden_bookshelf_worn', 'wooden_crate_01', 'wooden_crate_02',
  'wooden_ladder_02', 'wine_barrel_01', 'rock_moss_set_01', 'rock_moss_set_02',
  'stone_fire_pit',
]);

const DETAIL_MODELS = new Set([
  'wooden_lantern_01', 'lantern_chandelier_01', 'metal_jug', 'ceramic_pot',
  'treasure_chest', 'wooden_candlestick', 'wooden_bowl_01', 'wooden_bucket_01',
  'wooden_bucket_02', 'wicker_basket_01', 'wooden_stool_01', 'wooden_table_02',
  'food_apple_01', 'wooden_bookshelf_worn', 'wooden_crate_01', 'wooden_crate_02',
  'wooden_ladder_02', 'wine_barrel_01', 'stone_fire_pit',
]);

/**
 * Acumula geometría estática y la funde por material y zona.
 * Mantiene una pila de transformaciones y genera las colisiones a la vez.
 */
export class Builder {
  constructor(phys, terrain) {
    this.phys = phys; this.terrain = terrain; this.buckets = new Map(); this.m = new THREE.Matrix4(); this.rot = 0; this.stack = [];
    this.fires = []; this.doors = []; this.interact = []; this.interiors = []; this.shafts = []; this.dynamic = []; this.rng = makeRng(77);
  }
  /** Ejecuta fn dentro de un marco local girado sobre Y. */
  at(x, y, z, rot, fn) {
    this.stack.push([this.m, this.rot]);
    this.m = this.m.clone().multiply(new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z)); this.rot += rot;
    fn(this); [this.m, this.rot] = this.stack.pop();
  }
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }

  /** Registra un punto interactivo en el marco actual. */
  mark(type, id, x, y, z, o = {}) { const p = this.world(x, y, z); this.interact.push({ type, id, x: p.x, y: p.y, z: p.z, ...o }); }

  /** Añade una geometría de three (con uv) transformada por la pila y por `local`. */
  geo(mat, g, local, color = 0xffffff, grime = 0) {
    const M = local ? this.m.clone().multiply(local) : this.m, e = M.elements;
    const ch = mat.startsWith('glb:') && DETAIL_MODELS.has(mat.split(':')[1]) ? 36 : CH;
    const key = `${mat}|${Math.floor(e[12] / ch)}|${Math.floor(e[14] / ch)}`;
    let b = this.buckets.get(key); if (!b) this.buckets.set(key, (b = { mat, p: [], n: [], u: [], c: [], i: [] }));
    const base = b.p.length / 3, P = g.attributes.position, Nn = g.attributes.normal, UVv = g.attributes.uv; _m3.getNormalMatrix(M); _c.set(color);
    let y0 = Infinity, y1 = -Infinity; if (grime) for (let i = 0; i < P.count; i++) { y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); }
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); const k = grime && _v.y < y0 + 0.01 ? 1 - grime : 1; _v.applyMatrix4(M); b.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(Nn, i).applyMatrix3(_m3).normalize(); b.n.push(_n.x, _n.y, _n.z);
      b.u.push(UVv ? UVv.getX(i) : 0, UVv ? UVv.getY(i) : 0); b.c.push(_c.r * k, _c.g * k, _c.b * k);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(base + i);
  }

  /** Caja con centro en planta (x,z) y base en y. */
  box(mat, x, y, z, sx, sy, sz, o = {}) {
    const g = new THREE.BoxGeometry(sx, sy, sz), t = TILE[mat], P = g.attributes.position, uv = g.attributes.uv, Nn = g.attributes.normal;
    const ox = o.uo ?? x + z, oy = y, long = mat === 'viga' ? (sx >= sy && sx >= sz ? 0 : sz >= sy ? 2 : 1) : -1;
    for (let i = 0; i < P.count; i++) {
      const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), ax = Math.abs(Nn.getX(i)) > 0.5 ? 0 : Math.abs(Nn.getY(i)) > 0.5 ? 1 : 2;
      let u = ax === 0 ? pz : px, v = ax === 1 ? pz : py;
      if (long >= 0) { const q = [px, py, pz]; v = q[long]; u = q[(long + (ax === (long + 1) % 3 ? 2 : 1)) % 3]; u = u * 0.45 + ((x * 7.31 + z * 3.17 + y * 1.7) % 1) * t; }
      if (o.flip) [u, v] = [v, u];
      uv.setXY(i, (u + ox) / t, (v + oy) / t);
    }
    const L = new THREE.Matrix4().compose(new THREE.Vector3(x, y + sy / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
    this.geo(mat, g, L, o.color, o.grime); g.dispose();
    if (o.solid) this.solid(x, y, z, sx, sy, sz, o.ry || 0, o.col);
    return this;
  }
  /** Colisión sin geometría, en el marco actual. */
  solid(x, y, z, sx, sy, sz, ry = 0, opt) { const p = this.world(x, y, z); return this.phys.add(p.x, p.z, sx / 2, sz / 2, this.rot + ry, p.y, p.y + sy, opt); }

  cyl(mat, x, y, z, r0, r1, h, seg = 10, o = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, o.hs || 1, !!o.open), uv = g.attributes.uv, t = TILE[mat], per = Math.max(1, Math.round((6.28 * Math.max(r0, r1)) / t));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * per, (uv.getY(i) * h) / t);
    const L = new THREE.Matrix4().compose(new THREE.Vector3(x, y + (o.rx || o.rz ? 0 : h / 2), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
    this.geo(mat, g, L, o.color, o.grime); g.dispose(); if (o.solid) this.solid(x, y, z, r0 * 1.8, h, r0 * 1.8); return this;
  }
  ball(mat, x, y, z, rx, ry = rx, rz = rx, o = {}) {
    const g = new THREE.SphereGeometry(1, o.seg || 12, o.seg ? o.seg * 0.7 : 8); this.geo(mat, g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(rx, ry, rz)), o.color); g.dispose();
  }
  /** Muro en el plano XY local a partir de una THREE.Shape (metros), centrado en z. */
  shape(mat, shape, depth, x, y, z, ry = 0, o = {}) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }), uv = g.attributes.uv, t = TILE[mat];
    g.translate(0, 0, -depth / 2); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / t, uv.getY(i) / t);
    this.geo(mat, g, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), o.color, o.grime); g.dispose();
  }

  /** Pieza de un modelo glb. o: {ry, rx, rz, s, sx, sy, sz, only, skip, color, box:[sx,sy,sz]} */
  model(id, x, y, z, o = {}) {
    const L = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1));
    for (const p of MODEL[id]) { if ((o.only && !p.name.includes(o.only)) || (o.skip && p.name.includes(o.skip))) continue; this.geo(p.key, o.offset ? p.geo.clone().translate(...o.offset) : p.geo, L, o.color); }
    if (o.box) this.solid(x, y, z, o.box[0], o.box[1], o.box[2], o.ry || 0, o.col); return this;
  }
  /** Bulto blando (colchones, mantas, almohadas) con arrugas. */
  soft(mat, x, y, z, sx, sy, sz, o = {}) {
    const g = new RoundedBoxGeometry(sx, sy, sz, 6, Math.min(sx, sy, sz) * 0.46), P = g.attributes.position, N = g.attributes.normal, u = g.attributes.uv, t = TILE[mat], k = o.wrinkle ?? 0.018, sd = this.rng() * 50;
    for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), q = (vnoise(a * 7 + sd, c * 7 + b * 5, 3) - 0.5) * k * 2 + (vnoise(a * 19 + sd, c * 15, 8) - 0.5) * k; P.setXYZ(i, a + N.getX(i) * q, b + N.getY(i) * q, c + N.getZ(i) * q); const ny = Math.abs(N.getY(i)); u.setXY(i, (ny > 0.6 ? a : Math.abs(N.getX(i)) > 0.6 ? c : a) / t, (ny > 0.6 ? c : b) / t); }
    g.computeVertexNormals(); this.geo(mat, g, new THREE.Matrix4().compose(new THREE.Vector3(x, y + sy / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(1, 1, 1)), o.color); g.dispose();
  }
  /** Sólido de revolución: pts = [[r, y], …]; jitter deforma como tela o barro. */
  lathe(mat, x, y, z, pts, o = {}) {
    const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.seg || 14), P = g.attributes.position, u = g.attributes.uv, t = TILE[mat], R = Math.max(...pts.map((q) => q[0])), j = o.jitter || 0, sd = this.rng() * 40; let H = pts.at(-1)[1] - pts[0][1];
    for (let i = 0; i < P.count; i++) { u.setXY(i, u.getX(i) * Math.max(1, Math.round((6.28 * R) / t)), (P.getY(i)) / t); if (j) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), k = 1 + (vnoise(Math.atan2(c, a) * 1.5 + 5 + sd, b * 6, 4) - 0.5) * j; if (i % pts.length !== i && i < P.count - pts.length) P.setXYZ(i, a * k, b, c * k); } }
    if (j) g.computeVertexNormals(); this.geo(mat, g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(o.s || 1, o.s || 1, (o.s || 1) * (o.flat || 1))), o.color); g.dispose();
  }

  /**
   * Muro recto a lo largo de X local (centrado) con huecos.
   * openings: [{c, w, y0, y1}] ordenados por c.
   */
  wall(mat, x, y, z, len, h, t, ry = 0, openings = [], o = {}) {
    this.at(x, y, z, ry, () => {
      let a = -len / 2; const seg = (x0, x1, y0, y1) => { if (x1 - x0 > 0.01 && y1 - y0 > 0.01) this.box(mat, (x0 + x1) / 2, y0, 0, x1 - x0, y1 - y0, t, { solid: true, uo: (x0 + x1) / 2, grime: y0 === 0 ? 0.3 : 0, ...o }); };
      for (const q of openings) { seg(a, q.c - q.w / 2, 0, h); seg(q.c - q.w / 2, q.c + q.w / 2, 0, q.y0); seg(q.c - q.w / 2, q.c + q.w / 2, q.y1, h); a = q.c + q.w / 2; }
      seg(a, len / 2, 0, h);
    });
  }
  /** Tejado a dos aguas con cumbrera, cabrios vistos bajo el alero, guardamalletas y remate de losa. */
  roof(mat, y, w, d, rise, o = {}) {
    const oh = o.over ?? 0.52, th = o.th ?? 0.3, half = d / 2 + oh, ang = Math.atan2(rise, d / 2), L = half / Math.cos(ang) + 0.06, wall = o.wall;
    const roofW = w + oh * 2;
    for (const s of [1, -1]) {
      const cy = y + rise - Math.tan(ang) * (half / 2), cz = (s * half) / 2;
      this.box(mat, 0, cy - th / 2 + (th / 2) * Math.cos(ang), cz, roofW, th, L, { rx: s * ang, color: o.color });
      // Cabrios vistos (colas de viga) sobresaliendo bajo el alero
      const nRaf = Math.max(3, Math.round(roofW / 0.92));
      for (let i = 0; i <= nRaf; i++) {
        const rxp = -roofW / 2 + 0.18 + ((roofW - 0.36) * i) / nRaf;
        this.box('viga', rxp, y - 0.16 - Math.tan(ang) * (oh * 0.55), s * (d / 2 + oh * 0.45), 0.1, 0.12, oh * 1.15, { rx: s * ang });
      }
      // Guardamalletas (tablas de remate en ambos hastiales)
      for (const sx of [1, -1]) {
        this.box('viga', sx * (roofW / 2 - 0.04), cy - th * 0.62, cz, 0.11, 0.24, L + 0.08, { rx: s * ang });
      }
    }
    if (mat === 'paja') {
      this.cyl('paja', 0, y + rise + 0.1, 0, 0.28, 0.28, roofW + 0.12, 12, { rz: Math.PI / 2, color: o.color });
    } else {
      // Cumbrera de pizarra/losa y viga hilera saliente
      this.cyl('losa', 0, y + rise + 0.08, 0, 0.16, 0.16, roofW + 0.14, 7, { rz: Math.PI / 2, color: 0x707278 });
      this.box('viga', 0, y + rise - 0.26, 0, roofW + 0.26, 0.18, 0.18);
    }
    if (wall) for (const s of [1, -1]) { const S = new THREE.Shape(); S.moveTo(-d / 2, 0); S.lineTo(d / 2, 0); S.lineTo(0, rise); S.closePath(); this.shape(wall, S, 0.34, s * (w / 2 - 0.17), y, 0, Math.PI / 2, { color: o.wcolor }); }
    for (let k = 0; k < 3; k++) { const f = (k + 0.5) / 3; this.solid(0, y + rise * k / 3, 0, w, rise / 3, d * (1 - f) + 0.6, 0, { noNav: true }); }
  }
  fire(x, y, z, size = 1, o = {}) { const p = this.world(x, y, z); const f = { x: p.x, y: p.y, z: p.z, size, on: true, light: 1, ...o }; this.fires.push(f); return f; }
  /** Puerta batiente. Bisagra en (x,z), hoja hacia +X local. */
  door(x, y, z, w, h, ry, o = {}) {
    const g = new THREE.Group(), P = this.world(x, y, z); g.position.copy(P); g.rotation.y = this.rot + ry;
    const bl = new Builder(this.phys, this.terrain); bl.box('porton', w / 2, 0, 0, w - 0.02, h, 0.085, { color: o.color ?? 0xffffff, uo: (P.x * 0.37) % 1 });
    for (const yy of o.big ? [0.4, h * 0.5, h - 0.6] : [0.32, h - 0.42]) for (const s of [1, -1]) { bl.box('hierro', w * 0.44, yy, s * 0.047, w * 0.84, 0.065, 0.012); bl.ball('hierro', w * 0.86, yy + 0.03, s * 0.047, 0.055, 0.055, 0.012, { seg: 8 }); }
    if (o.big) for (const yy of [0.7, h * 0.65]) bl.box('viga', w / 2, yy, -0.12, w * 0.96, 0.22, 0.12);
    else for (const s of [1, -1]) { const rg = new THREE.TorusGeometry(0.075, 0.011, 6, 18); bl.geo('hierro', rg, new THREE.Matrix4().makeRotationX(s * 0.12).setPosition(w - 0.14, h * 0.47, s * 0.062)); bl.ball('hierro', w - 0.14, h * 0.47 + 0.075, s * 0.05, 0.028, 0.028, 0.014, { seg: 7 }); }
    bl.flush(g, { castShadow: !!o.big });
    const c = this.phys.add(P.x + Math.cos(g.rotation.y) * (w / 2), P.z - Math.sin(g.rotation.y) * (w / 2), w / 2, 0.08, g.rotation.y, P.y, P.y + h, { noNav: true });
    const d = { group: g, col: c, base: g.rotation.y, open: 0, target: 0, dir: o.dir ?? 1, w, x: c.x, y: P.y, z: c.z, locked: o.locked || 0, name: o.name, owner: o.owner, big: o.big, rear: o.rear };
    this.doors.push(d); return d;
  }
  flush(parent, { castShadow = true } = {}) {
    for (const b of this.buckets.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
      const m = new THREE.Mesh(g, MAT[b.mat]); if (!m.material) throw new Error('Sin material ' + b.mat);
      const glbId = b.mat.startsWith('glb:') ? b.mat.split(':')[1] : null;
      m.castShadow = castShadow && b.mat !== 'ascua' && (!glbId || !NO_SHADOW_MODELS.has(glbId));
      m.receiveShadow = true;
      m.matrixAutoUpdate = parent.isScene ? false : m.matrixAutoUpdate;
      if (parent.isScene && glbId && DETAIL_MODELS.has(glbId)) {
        g.computeBoundingSphere();
        m.boundingSphere = g.boundingSphere;
        m.userData.cullDist = 42;
        DETAIL.push(m);
      }
      parent.add(m);
    }
    this.buckets.clear();
  }
}
