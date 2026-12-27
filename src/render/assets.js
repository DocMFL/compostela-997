// Carga de recursos fotográficos: texturas webp, modelos glb y mallas humanas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = import.meta.env?.BASE_URL ?? './';
/** Divisor de resolución de texturas: 1 = máxima, 2 = mitad. Se fija antes de cargar el mundo. */
export const CFG = { div: 1, aniso: 8 };
export const url = (p) => BASE + p;

/** Textura decodificada fuera del hilo principal y sin premultiplicar (el alfa guarda la altura del relieve). */
export async function loadTex(name, { srgb = false, size = 0, wrap = true, alpha = false } = {}) {
  const blob = await fetch(url(`tex/${name}.webp`)).then((r) => { if (!r.ok) throw new Error(`Falta tex/${name}.webp`); return r.blob(); });
  const opt = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  let bmp = await createImageBitmap(blob, opt); const w = size || bmp.width / (bmp.width > 512 ? CFG.div : 1);
  if (w < bmp.width) { const h = Math.round((bmp.height * w) / bmp.width); bmp.close(); bmp = await createImageBitmap(blob, { ...opt, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); }
  const t = new THREE.Texture(bmp); t.flipY = false; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = CFG.aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; t.onUpdate = () => { bmp.close(); t.onUpdate = null; }; return t;
}
export async function loadSet(name) { const [map, normalMap, arm] = await Promise.all([loadTex(`${name}_c`, { srgb: true }), loadTex(`${name}_n`), loadTex(`${name}_a`)]); return { map, normalMap, arm }; }

/** Modelos glb: MODEL[id] = [{ name, geo, mat }] con la geometría ya en espacio del modelo y en float. */
export const MODEL = {};
export async function loadModel(id) {
  const g = await new GLTFLoader().loadAsync(url(`models/${id}.glb`)), out = []; g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (!o.isMesh) return; const s = o.geometry, d = new THREE.BufferGeometry(), n = s.attributes.position.count, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), p = new Float32Array(n * 3), q = new Float32Array(n * 3), u = new Float32Array(n * 2);
    const hasN = !!s.attributes.normal, hasUV = !!s.attributes.uv;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(s.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(p, i * 3);
      if (hasN) v.fromBufferAttribute(s.attributes.normal, i).applyMatrix3(nm).normalize().toArray(q, i * 3);
      else { q[i * 3 + 1] = 1; }
      if (hasUV) { u[i * 2] = s.attributes.uv.getX(i); u[i * 2 + 1] = s.attributes.uv.getY(i); }
    }
    // la transformación de uv de KHR_texture_transform se hornea para poder fundir mallas
    const m = o.material, tr = m.map; if (tr?.matrixAutoUpdate) tr.updateMatrix(); if (tr && hasUV) { const w = new THREE.Vector2(); for (let i = 0; i < n; i++) { w.fromArray(u, i * 2).applyMatrix3(tr.matrix).toArray(u, i * 2); } }
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) { m[k].repeat.set(1, 1); m[k].offset.set(0, 0); m[k].rotation = 0; m[k].anisotropy = CFG.aniso; }
    d.setAttribute('position', new THREE.BufferAttribute(p, 3)); d.setAttribute('normal', new THREE.BufferAttribute(q, 3)); d.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    if (s.index) d.setIndex(new THREE.BufferAttribute(new Uint32Array(s.index.array), 1));
    else { const ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; d.setIndex(new THREE.BufferAttribute(ix, 1)); }
    if (!hasN) d.computeVertexNormals();
    d.computeBoundingBox();
    out.push({ name: o.name, geo: d, mat: m });
  });
  return (MODEL[id] = out);
}
/** Une en paralelo limitado una lista de tareas, avisando del progreso. */
export async function pool(tasks, onStep, k = 6) { let i = 0, done = 0; await Promise.all(Array.from({ length: k }, async () => { while (i < tasks.length) { const t = tasks[i++]; await t(); onStep(++done / tasks.length); } })); }
