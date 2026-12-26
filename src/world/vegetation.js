import * as THREE from 'three';
import { makeRng, fbm, smooth, distPolyline } from '../core/util.js';
import { WORLD, RIVERS, PLACES, ROADS } from './layout.js';
import { MAT, TEX, GRAD } from '../render/textures.js';
import { MODEL } from '../render/assets.js';
import { U, wallDist } from './terrain.js';

const REG = 5, RS = (WORLD * 2) / REG;

/** Une tubos (troncos y ramas) en una geometría. */
function tubes(list) {
  const p = [], n = [], u = [], idx = [], c = [];
  for (const { pts, r0, r1, seg } of list) {
    const base = p.length / 3, m = pts.length;
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)], d = b.clone().sub(a).normalize();
      const x = new THREE.Vector3(1, 0, 0).cross(d); if (x.lengthSq() < 0.01) x.set(0, 0, 1).cross(d); x.normalize(); const z = d.clone().cross(x), r = r0 + (r1 - r0) * t + (i === 0 && r0 > 0.2 ? r0 * 0.45 : 0);
      for (let k = 0; k <= seg; k++) { const q = (k / seg) * 6.2832, v = x.clone().multiplyScalar(Math.cos(q)).addScaledVector(z, Math.sin(q)); p.push(pts[i].x + v.x * r, pts[i].y + v.y * r, pts[i].z + v.z * r); n.push(v.x, v.y, v.z); u.push((k / seg) * Math.max(1, Math.round(r0 * 4)), t * 3); c.push(1, 1, 1); }
      if (i < m - 1) for (let k = 0; k < seg; k++) { const o = base + i * (seg + 1) + k; idx.push(o, o + seg + 1, o + 1, o + 1, o + seg + 1, o + seg + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}
/** Tarjetas de ramas: cada racimo brota de `pos` hacia `dir`; normales esféricas para un sombreado suave. */
function cards(clusters, center, r, quads = 2) {
  const p = [], n = [], u = [], idx = [], c = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), v = new THREE.Vector3(), nn = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const { pos, dir, s, cell } of clusters) {
    const ce = cell ?? Math.floor(r() * 4), cu = (ce % 2) * 0.5, cv = Math.floor(ce / 2) * 0.5; Y.copy(dir).normalize(); X.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(Y).normalize(); Z.crossVectors(X, Y);
    for (let k = 0; k < quads; k++) {
      const a = (k / quads) * Math.PI + r.range(-0.3, 0.3), ax = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a)), base = p.length / 3, fl = r() < 0.5 ? 1 : -1;
      for (const [x, y] of [[-1, 0], [1, 0], [1, 2], [-1, 2]]) { v.copy(pos).addScaledVector(ax, x * s).addScaledVector(Y, (y - 0.25) * s); nn.copy(v).sub(center).normalize().lerp(up, 0.3).normalize(); const sh = 0.5 + 0.5 * smooth(-0.5, 1, v.distanceTo(center) / center.r); p.push(v.x, v.y, v.z); n.push(nn.x, nn.y, nn.z); u.push(cu + 0.004 + ((fl * x + 1) / 2) * 0.492, cv + 0.004 + (y / 2) * 0.492); c.push(sh, sh, sh); }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Carballo: tronco retorcido, ramas principales y ramillas con follaje. */
function oak(seed, h, spread, nb, leafS) {
  const r = makeRng(seed), list = [], cl = [], th = h * r.range(0.3, 0.4), lean = V(r.range(-0.6, 0.6), 0, r.range(-0.6, 0.6));
  const trunk = [0, 0.12, 0.35, 0.6, 0.8, 1].map((t) => V(lean.x * t + r.range(-0.16, 0.16) * t, -0.4 + t * (th + 0.4), lean.z * t + r.range(-0.16, 0.16) * t)); list.push({ pts: trunk, r0: h * 0.04, r1: h * 0.027, seg: 10 });
  const top = trunk[5], C = V(lean.x, h * 0.66, lean.z); C.r = spread * 1.15;
  const limb = (s, d, L, r0, lvl) => {
    const m = s.clone().addScaledVector(d, L * 0.5).add(V(r.range(-0.12, 0.12) * L, r.range(-0.04, 0.1) * L, r.range(-0.12, 0.12) * L)), e = s.clone().addScaledVector(d, L).add(V(0, L * 0.08, 0)); list.push({ pts: [s, s.clone().lerp(m, 0.55).add(V(0, L * 0.02, 0)), m, e], r0, r1: r0 * 0.35, seg: lvl ? 5 : 7 });
    if (lvl < 1) { for (const [q, k] of [[s.clone().lerp(m, 0.7), 1], [m, 2], [e, 2]]) for (let i = 0; i < k; i++) limb(q, d.clone().add(V(r.range(-0.9, 0.9), r.range(-0.15, 0.75), r.range(-0.9, 0.9))).normalize(), L * r.range(0.42, 0.62), r0 * 0.42, 1); }
    else for (const q of [m, e, s.clone().lerp(m, 0.8)]) cl.push({ pos: q, dir: d.clone().add(V(r.range(-0.7, 0.7), r.range(-0.1, 0.7), r.range(-0.7, 0.7))), s: leafS * r.range(0.75, 1.2) });
  };
  for (let i = 0; i < nb; i++) { const a = (i / nb) * 6.28 + r() * 0.8, up = i % 3 === 0 ? r.range(1.0, 1.6) : r.range(0.35, 0.85); limb(trunk[i % 2 ? 4 : 5].clone().lerp(top, r()), V(Math.cos(a), up, Math.sin(a)).normalize(), spread * r.range(0.62, 0.9), h * 0.017, 0); }
  limb(top, V(lean.x * 0.2, 1, lean.z * 0.2).normalize(), h * 0.4, h * 0.02, 0);
  return { wood: tubes(list), leaf: cards(cl, C, r) };
}
function alder(seed, h) {
  const r = makeRng(seed), list = [{ pts: [0, 0.3, 0.65, 1].map((t) => V(r.range(-0.2, 0.2) * t * 2, -0.3 + t * h * 0.93, r.range(-0.2, 0.2) * t * 2)), r0: h * 0.019, r1: 0.04, seg: 7 }], cl = [], C = V(0, h * 0.6, 0); C.r = h * 0.3;
  for (let i = 0; i < 46; i++) { const t = 0.2 + (i / 46) * 0.76, w = Math.sin((1.12 - t) * 2.2) * h * 0.17, a = i * 2.4, d = V(Math.cos(a), 0.55 + t, Math.sin(a)).normalize(), s = V(0, h * t * 0.93, 0), e = s.clone().addScaledVector(d, w * r.range(0.4, 0.8)); if (i % 2) list.push({ pts: [s, s.clone().lerp(e, 0.5), e], r0: 0.045, r1: 0.015, seg: 4 }); cl.push({ pos: e, dir: d, s: r.range(0.7, 1.05) }); }
  return { wood: tubes(list), leaf: cards(cl, C, r) };
}
function bush(seed, w, h, n, s) { const r = makeRng(seed), cl = [], C = V(0, h * 0.2, 0); C.r = w; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * w * 0.55, b = V(Math.cos(a) * d, h * r.range(-0.05, 0.4), Math.sin(a) * d); cl.push({ pos: b, dir: V(Math.cos(a) * 0.8, r.range(0.5, 1.3), Math.sin(a) * 0.8), s: s * r.range(0.8, 1.2) }); } return { leaf: cards(cl, C, r) }; }

/** Follaje fotográfico: recorte con cobertura, normales de rama, luz a contraluz y viento. */
export function leafMaterial(set, color = 0xffffff) {
  const m = new THREE.MeshStandardMaterial({ map: set.map, color: Array.isArray(color) ? new THREE.Color(...color) : color, alphaTest: 0.32, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.72, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime; s.uniforms.uWind = U.uWind; s.uniforms.tN = { value: set.normalMap }; s.uniforms.uWet = U.uWet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip=vec3(0.);
      #ifdef USE_INSTANCING
      ip=instanceMatrix[3].xyz;
      #endif
      float ph=uTime*1.3+ip.x*.4+ip.z*.3; transformed.x+=(sin(ph+position.y*.35)*.07+sin(uTime*4.1+position.x*3.+position.z*2.)*.022)*uWind*min(1.,position.y*.35); transformed.z+=cos(ph*.8+position.x)*.045*uWind*min(1.,position.y*.35);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tN; uniform float uWet; ${GRAD}`)
      .replace('#include <map_fragment>', 'vec4 S=texture2D(map,vMapUv); vec2 dx=dFdx(vMapUv)*2048.,dy=dFdy(vMapUv)*2048.; float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); S.a=clamp(S.a*(1.+mip*.22),0.,1.); diffuseColor*=S;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.35,uWet);')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      { vec3 N0=normalize(vNormal); frame(-vViewPosition,vMapUv,N0); vec3 nn=texture2D(tN,vMapUv).xyz*2.-1.; normal=normalize(N0+(gT*nn.x+gB*nn.y)*.75);
      #if NUM_DIR_LIGHTS>0
      normal=normalize(normal+directionalLights[0].direction*.4);
      #endif
      }`);
  }; m.customProgramCacheKey = () => 'hoja';
  return m;
}
/** Sombra recortada de las hojas (el material de profundidad por defecto ya usa map y alphaTest). */

/** Mallas de detalle que se ocultan a distancia. */
export const SMALL = [];

export function buildVegetation(scene, terrain, phys) {
  const rng = makeRng(4242), lists = new Map(), put = (kind, x, z, s, tint, y) => { const k = `${kind}|${Math.floor((x + WORLD) / RS)}|${Math.floor((z + WORLD) / RS)}`; let l = lists.get(k); if (!l) lists.set(k, (l = [])); l.push([x, y ?? terrain.heightAt(x, z), z, s, rng() * 6.28, tint]); };
  const roads = Object.values(ROADS), okRoad = (x, z, m) => roads.every((r) => distPolyline(r, x, z).d > m), clearOf = (x, z, m) => Object.entries(PLACES).every(([k, p]) => ['inicio', 'puente'].includes(k) || Math.hypot(x - p[0], z - p[1]) > ({ mamoa: 11, moros: 27, aldea: 25, granja: 12, bandidos: 12, meiga: 8, molino: 8 }[k] || 0) + m);
  // bosque: muestreo en rejilla con desplazamiento
  for (let z = -WORLD + 4; z < WORLD - 3; z += 6.6) for (let x = -WORLD + 4; x < WORLD - 3; x += 6.6) {
    const px = x + rng.range(-2.8, 2.8), pz = z + rng.range(-2.8, 2.8); if (Math.abs(px) > WORLD - 2 || Math.abs(pz) > WORLD - 2) continue; const h = terrain.heightAt(px, pz); if (h < 2.7) continue;
    const edge = smooth(286, 312, Math.max(Math.abs(px), Math.abs(pz))), wd = wallDist(px, pz); if (wd < 20) continue; let d = terrain.forest(px, pz); if (edge && okRoad(px, pz, 6)) d = Math.max(d, edge * 0.8);
    if (rng() < d * 0.72) { const kind = rng.pick(['oakA', 'oakB', 'oakC', 'oakD']), s = rng.range(0.75, 1.3); put(kind, px, pz, s, rng()); phys.add(px, pz, 0.3 * s, 0.3 * s, 0, h - 1, h + 7, {}); }
    else if (rng() < 0.05 + d * 0.3 && okRoad(px, pz, 4) && clearOf(px, pz, 0)) put(d > 0.2 ? rng.pick(['fern', 'fern2', 'fern', 'zarza', 'tocon']) : rng.pick(['gorse', 'zarza', 'fern', 'ortiga']), px, pz, rng.range(0.7, 1.3), rng());
    else if (rng() < 0.03 && okRoad(px, pz, 4) && clearOf(px, pz, 2)) { const s = rng.range(0.4, 1.7); put(rng.pick(['rockA', 'rockB', 'rockC']), px, pz, s, rng(), h - s * 0.22); if (s > 0.6) phys.add(px, pz, s * 0.75, s * 0.75, 0, h - 1, h + s * 0.5); }
    else if (d < 0.1 && rng() < 0.012 && okRoad(px, pz, 6) && clearOf(px, pz, 5)) { put('oakA', px, pz, rng.range(0.9, 1.35), rng()); phys.add(px, pz, 0.35, 0.35, 0, h - 1, h + 7); }
  }
  // sotobosque de detalle: helechos, ortigas y dientes de león
  for (let i = 0; i < 5200; i++) { const x = rng.range(-WORLD + 4, WORLD - 4), z = rng.range(-WORLD + 4, WORLD - 4), h = terrain.heightAt(x, z); if (h < 2.8 || !okRoad(x, z, 2.6)) continue; const wd = wallDist(x, z); if (wd > -200 && wd < 3) continue; const f = terrain.forest(x, z), q = rng(); if (f > 0.3) { if (q < 0.85) put(q < 0.4 ? 'fern' : 'fern2', x, z, rng.range(0.6, 1.25), rng()); } else if (q < 0.25) put('diente', x, z, rng.range(0.8, 1.3), rng()); else if (q < 0.33) put('ortiga', x, z, rng.range(0.7, 1.2), rng()); else if (q < 0.4) put('fern', x, z, rng.range(0.5, 0.9), rng()); }
  // alisos en las riberas
  for (const rv of RIVERS) for (let i = 0; i < rv.length - 1; i++) for (const s of [1, -1]) for (let k = 0; k < 2; k++) { const a = rv[i], c = rv[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]), t = rng(), o = s * rng.range(9, 14), x = a[0] + (c[0] - a[0]) * t - ((c[1] - a[1]) / l) * o, z = a[1] + (c[1] - a[1]) * t + ((c[0] - a[0]) / l) * o; if (Math.abs(x) > 316 || Math.abs(z) > 316 || !okRoad(x, z, 5) || !clearOf(x, z, 0) || rng() < 0.3) continue; put('alder', x, z, rng.range(0.8, 1.2), rng()); phys.add(x, z, 0.2, 0.2, 0, 0, 14); }
  // unos pocos árboles dentro de la muralla
  for (const [x, z] of [[-40, -14], [-20, -52], [22, -44], [58, -12], [-70, -14], [-34, 48], [54, 40], [28, 68], [-14, 28], [-66, 44], [52, 6]]) { put('oakC', x, z, 0.75, rng(), 14); phys.add(x, z, 0.28, 0.28, 0, 13, 20); }

  const L1 = leafMaterial(TEX.f_hojas2, [0.95, 1.15, 0.85]), L2 = leafMaterial(TEX.f_hojas2, [1.15, 1.1, 0.8]), L3 = leafMaterial(TEX.f_hojas1, [0.95, 1.0, 0.7]), LG = leafMaterial(TEX.f_hojas2, [1.1, 1.0, 0.5]);
  const glb = (id, k, s = 1, lift = 0) => { const q = MODEL[id].find((m) => m.name.includes(k)) || MODEL[id][0], g = q.geo.clone(); g.computeBoundingBox(); const c = g.boundingBox.getCenter(V(0, 0, 0)); g.translate(-c.x, -g.boundingBox.min.y + lift, -c.z).scale(s, s, s); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return [{ rock: g }, null, MAT[q.key]]; };
  const kinds = {
    oakA: [oak(11, 11.5, 4.7, 7, 1.0), L1], oakB: [oak(23, 13.5, 4.3, 7, 1.0), L2], oakC: [oak(37, 9.5, 3.8, 6, 0.9), L1], oakD: [oak(51, 12, 4.4, 8, 1.05), L1], alder: [alder(5, 11), L3], gorse: [bush(3, 1.0, 1.2, 12, 0.5), LG], zarza: [bush(8, 1.1, 0.9, 12, 0.5), L3],
    fern: glb('fern_02', '02_b', 1.5), fern2: glb('fern_02', '02_c', 1.5), rockA: glb('rock_moss_set_01', 'rock01', 0.62), rockB: glb('rock_moss_set_01', 'rock04', 0.62), rockC: glb('namaqualand_boulder_04', '', 0.55), tocon: glb('tree_stump_01', '', 1), ortiga: glb('nettle_plant', 'tall_a', 3), diente: glb('dandelion_01', '_a_', 1.6),
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(), group = new THREE.Group(), small = new Set(['fern', 'fern2', 'ortiga', 'diente']); SMALL.length = 0;
  for (const [k, l] of lists) {
    const kind = k.split('|')[0], [g, lm, rm] = kinds[kind];
    for (const part of ['wood', 'leaf', 'rock']) {
      if (!g[part]) continue; const im = new THREE.InstancedMesh(g[part], part === 'leaf' ? lm : part === 'wood' ? MAT.corteza : rm, l.length);
      l.forEach(([x, y, z, s, r, t], i) => { M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(up, r), new THREE.Vector3(s, s * (0.9 + t * 0.2), s)); im.setMatrixAt(i, M); if (part === 'leaf') im.setColorAt(i, col.setRGB(0.78 + t * 0.4, 0.86 + ((t * 7) % 1) * 0.24, 0.75 + ((t * 13) % 1) * 0.3)); });
      im.castShadow = !small.has(kind); im.receiveShadow = true; im.computeBoundingSphere(); if (small.has(kind)) SMALL.push(im); group.add(im);
    }
  }
  scene.add(group); return group;
}
