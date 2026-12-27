// Modelos de armas y objetos de mano. La hoja apunta a +z y el origen está en la empuñadura.
import * as THREE from 'three';
import { TEX } from '../render/textures.js';
import { MODEL } from '../render/assets.js';
import { applyCSM } from '../render/sky.js';

let mats;
const M = () => {
  if (mats) return mats;
  mats = {
    acero: new THREE.MeshStandardMaterial({ color: 0xb4b8bb, metalness: 0.9, roughness: 0.4, normalMap: TEX.hierro.normalMap, normalScale: new THREE.Vector2(0.25, 0.25) }),
    hierro: new THREE.MeshStandardMaterial({ map: TEX.hierro.map, normalMap: TEX.hierro.normalMap, roughnessMap: TEX.hierro.arm, metalnessMap: TEX.hierro.arm, metalness: 1, roughness: 1, color: 0xb0aaa2 }), oro: new THREE.MeshStandardMaterial({ color: 0xc9963a, metalness: 0.95, roughness: 0.34 }),
    cuero: new THREE.MeshStandardMaterial({ map: TEX.cuero.map, normalMap: TEX.cuero.normalMap, color: 0xffffff, roughness: 0.75 }), palo: new THREE.MeshStandardMaterial({ map: TEX.madera.map, normalMap: TEX.madera.normalMap, roughness: 0.8, color: 0xffe2c0 }), rojo: new THREE.MeshStandardMaterial({ map: TEX.madera.map, normalMap: TEX.madera.normalMap, color: 0xd8483a, roughness: 0.75 }), azul: new THREE.MeshStandardMaterial({ map: TEX.madera.map, normalMap: TEX.madera.normalMap, color: 0x5a86a8, roughness: 0.75 }), piel: new THREE.MeshStandardMaterial({ map: TEX.cuero.map, normalMap: TEX.cuero.normalMap, color: 0xffffff, roughness: 0.8 }),
    hilo: new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 1 }), fuego: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.6, 0.3) }),
  };
  Object.values(mats).forEach(applyCSM);
  return mats;
};
const mesh = (g, m) => { applyCSM(m); const q = new THREE.Mesh(g, m); q.castShadow = true; return q; };
/** Hoja de sección romboidal con acanaladura y punta. */
function blade(L, w, t, curve = 0) {
  const n = 14, p = [], idx = []; for (let i = 0; i <= n; i++) { const f = i / n, z = f * L, k = f > 0.86 ? Math.max(0.02, 1 - Math.pow((f - 0.86) / 0.14, 1.4)) : 1 - f * 0.22, x = curve * f * f, W = w * k, T = t * (1 - f * 0.4) * Math.min(1, k * 1.6); for (const [a, b] of [[-1, 0], [-0.32, 1], [0, 0.55 + f * 0.4], [0.32, 1], [1, 0], [0.32, -1], [0, -0.55 - f * 0.4], [-0.32, -1]]) p.push(b * T, x + a * W, z); if (i < n) for (let k2 = 0; k2 < 8; k2++) { const a = i * 8 + k2, b = i * 8 + ((k2 + 1) % 8); idx.push(a, b, a + 8, b, b + 8, a + 8); } }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((p.length / 3) * 2).fill(0).map((_, i) => p[Math.floor(i / 2) * 3 + 1 + (i % 2)] * 2), 2)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
const rod = (r0, r1, L, z = 0, seg = 10) => new THREE.CylinderGeometry(r1, r0, L, seg).rotateX(Math.PI / 2).translate(0, 0, z + L / 2);

const BUILD = {
  espada(o = {}) {
    const g = new THREE.Group(), m = M(), h = o.fine ? m.oro : m.hierro; g.add(mesh(blade(o.L ?? 0.8, o.w ?? 0.027, 0.0042).translate(0, 0, 0.065), m.acero)); const gd = mesh(new THREE.CapsuleGeometry(0.0115, o.fine ? 0.15 : 0.1, 4, 8), h); gd.position.z = 0.06; gd.scale.x = 1.25; g.add(gd); g.add(mesh(rod(0.014, 0.0135, 0.1, -0.045), m.cuero));
    const po = mesh(new THREE.CapsuleGeometry(0.014, 0.035, 4, 8), h); po.position.z = -0.053; g.add(po); const p2 = mesh(new THREE.SphereGeometry(0.019, 10, 8), h); p2.position.z = -0.068; p2.scale.set(0.75, 1.1, 0.8); g.add(p2); return g;
  },
  jineta: () => BUILD.espada({ L: 0.76, w: 0.025, fine: true }),
  daga: () => BUILD.espada({ L: 0.3, w: 0.017 }),
  hacha() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.015, 0.013, 0.78, -0.12), m.palo)); const s = new THREE.Shape(); s.moveTo(0, -0.03); s.lineTo(0.05, -0.026); s.quadraticCurveTo(0.09, -0.06, 0.15, -0.095); s.quadraticCurveTo(0.185, 0, 0.15, 0.07); s.quadraticCurveTo(0.09, 0.04, 0.05, 0.026); s.lineTo(0, 0.03); s.closePath(); const b = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), m.acero); b.rotation.set(Math.PI / 2, 0, -Math.PI / 2); b.position.set(-0.005, 0, 0.6); b.rotation.set(0, -Math.PI / 2, -Math.PI / 2); b.position.set(0.005, 0, 0.6); g.add(b); return g; },
  maza() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.014, 0.013, 0.62, -0.1), m.palo)); const h = mesh(new THREE.IcosahedronGeometry(0.05, 0), m.hierro); h.position.z = 0.54; g.add(h); return g; },
  lanza() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.014, 0.012, 2.0, -0.85), m.palo)); g.add(mesh(blade(0.27, 0.024, 0.006).translate(0, 0, 1.14), m.acero)); return g; },
  martillo() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.012, 0.012, 0.34, -0.06), m.palo)); const h = mesh(new THREE.BoxGeometry(0.05, 0.12, 0.05), m.hierro); h.position.z = 0.28; g.add(h); return g; },
  antorcha() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.014, 0.02, 0.5, -0.1), m.palo)); g.add(mesh(rod(0.03, 0.036, 0.13, 0.36), m.cuero)); const f = mesh(new THREE.SphereGeometry(0.034, 8, 6), m.fuego); f.position.z = 0.49; f.castShadow = false; g.add(f); return g; },
  escoba() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.012, 0.012, 1.3, -0.5), m.palo)); g.add(mesh(rod(0.02, 0.08, 0.36, 0.75), m.hilo)); return g; },
  jarra() { const g = new THREE.Group(), m = M(), j = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.12, 12), m.palo); j.position.set(-0.05, 0.03, 0.03); g.add(j); return g; },
  baston() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.013, 0.015, 1.5, -1.0), m.palo)); return g; },
  baculo() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.012, 0.012, 1.55, -1.0), m.palo)); const t = mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 24, 5), m.oro); t.rotation.set(0, Math.PI / 2, 0); t.position.set(0, 0.0, 0.63); g.add(t); return g; },
  arco() {
    const g = new THREE.Group(), m = M(); g.userData.limbs = []; for (const s of [1, -1]) { const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(0, s * t * 0.72, -0.17 * t * t)); g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.0115, 7), m.palo)); } g.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 9), m.cuero));
    const sg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.72, -0.17), new THREE.Vector3(0, 0, -0.17), new THREE.Vector3(0, -0.72, -0.17)]); g.userData.string = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: 0xcfc3a5 })); g.add(g.userData.string); return g;
  },
  flecha() { const g = new THREE.Group(), m = M(); g.add(mesh(rod(0.0042, 0.0042, 0.72, 0, 6), m.palo)); g.add(mesh(rod(0.009, 0.001, 0.05, 0.72, 5), m.acero)); for (let i = 0; i < 3; i++) { const f = mesh(new THREE.PlaneGeometry(0.02, 0.1), m.hilo); f.material.side = THREE.DoubleSide; f.rotation.set(Math.PI / 2, 0, 0); const p = new THREE.Group(); f.position.set(0.013, 0, 0.07); p.add(f); p.rotation.z = (i * Math.PI * 2) / 3; g.add(p); } return g; },
  /** Escudo redondo: normal hacia +x local de la mano izquierda (hacia fuera). */
  escudo(o = {}) {
    const g = new THREE.Group(), m = M(), R = o.R ?? 0.36, c = mesh(new THREE.CylinderGeometry(R, R, 0.018, 28), o.mat ?? m.rojo); c.rotation.z = Math.PI / 2; g.add(c); const rim = mesh(new THREE.TorusGeometry(R, 0.012, 7, 32), o.cuero ? m.cuero : m.hierro); rim.rotation.y = Math.PI / 2; g.add(rim); const b = mesh(new THREE.SphereGeometry(0.072, 14, 8, 0, 6.3, 0, 1.5), o.cuero ? m.oro : m.hierro); b.rotation.z = -Math.PI / 2; b.position.x = 0.002; g.add(b);
    for (let i = 0; i < 8; i++) { const a = i * 0.785, s = mesh(new THREE.SphereGeometry(0.009, 6, 5), m.hierro); s.position.set(0.01, Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88); g.add(s); } return g;
  },
  escudoAzul: () => BUILD.escudo({ mat: M().azul }), adarga: () => BUILD.escudo({ mat: M().piel, cuero: true, R: 0.33 }),
};
/** Armas fotogramétricas: el mango del modelo va en +y y aquí pasa a +z. */
const PHOTO = { hacha: ['wooden_axe', '', 1.25, 0], maza: ['ornate_medieval_mace', '', 1.2, 0], martillo: ['cross_pein_hammer', '', 1.5, 0], daga: ['ornate_medieval_dagger', '_dagger', 1.15, 0] };
export function makeWeapon(id) {
  const q = PHOTO[id]; if (!q || !MODEL[q[0]]) return (BUILD[id] ?? BUILD.espada)();
  const g = new THREE.Group(); for (const p of MODEL[q[0]]) { if (q[1] ? !p.name.endsWith(q[1]) : false) continue; const m = mesh(p.geo, p.mat); m.scale.setScalar(q[2]); m.rotation.set(Math.PI / 2, 0, 0); if (!p.geo.attributes.color) p.geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.geo.attributes.position.count * 3).fill(1), 3)); g.add(m); } return g;
}
