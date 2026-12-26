// Mallas humanas (MakeHuman, CC0): descodificación del binario, esqueleto y geometrías por fisonomía.
import * as THREE from 'three';
import { loadTex, url } from '../render/assets.js';

export const RIG = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', lid: 'head', jaw: 'head', eyeR: 'head', eyeL: 'head', clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR', clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', legR: 'hips', shinR: 'legR', footR: 'shinR', legL: 'hips', shinL: 'legL', footL: 'shinL' };
export const BONES = Object.keys(RIG);
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const V = (a, b, c) => new THREE.Vector3(a, b, c), TY = { int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array, float32: Float32Array };
let H = null, bin = null; const cache = new Map();
export const SKIN = {};

export async function loadHuman() { const [j, b] = await Promise.all([fetch(url('models/human.json')).then((r) => r.json()), fetch(url('models/human.bin')).then((r) => r.arrayBuffer())]); H = j; bin = b; }
const SKINS = ['joven', 'adulto', 'maduro', 'viejo', 'moreno', 'oscuro', 'moza', 'mujer', 'vieja'];
export const skinTasks = () => [...SKINS.map((k) => async () => (SKIN[k] = { map: await loadTex(`piel_${k}_c`, { srgb: true, wrap: false }), normalMap: await loadTex(`piel_${k}_n`, { wrap: false, size: 1024 }) })), async () => (SKIN.detalles = await loadTex('detalles', { srgb: true, wrap: false }))];

const raw = ([o, n, t]) => new TY[t](bin, o, n);
const pos = (r) => { const a = raw(r), f = new Float32Array(a.length), k = H.q / 32767; for (let i = 0; i < f.length; i++) f[i] = a[i] * k; return f; };
const nor = (r) => { const a = raw(r), f = new Float32Array(a.length); for (let i = 0; i < f.length; i++) f[i] = a[i] / 127; return f; };
export const topo = (k) => { const t = H.topo[k]; return { n: t.n, si: raw(t.si), sw: raw(t.sw), ix: raw(t.ix), uv: t.uv && raw(t.uv) }; };
export function geometry(p, n, si, sw, ix, uv) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, sw instanceof Uint8Array)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}

/** Marco de cada hueso en la pose de captura (A): la identidad local equivale a la extremidad colgando. */
function frames(j) {
  const v = (k) => V(...j[k]), R = {}, D = V(0, -1, 0); for (const b of BONES) R[b] = new THREE.Quaternion();
  for (const s of ['R', 'L']) {
    for (const [a, b, c] of [['arm', 'fore', 'hand'], ['leg', 'shin', 'foot']]) { const d1 = v(b + s).sub(v(a + s)).normalize(), d2 = v(c + s).sub(v(b + s)).normalize(); R[a + s].setFromUnitVectors(D, d1); R[b + s].setFromUnitVectors(d1, d2).multiply(R[a + s]); }
    const y = v('hand' + s).sub(v('k3' + s)).normalize(), z = v('k2' + s).sub(v('k5' + s)); z.addScaledVector(y, -z.dot(y)).normalize(); R['hand' + s].setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  }
  return R;
}

/** Datos compartidos por todos los personajes con la misma fisonomía. */
export function preset(name) {
  let P = cache.get(name); if (P) return P; const e = H.pre[name]; if (!e) throw new Error(`Fisonomía desconocida: ${name}`);
  const j = e.j, R = frames(j), inv = [], off = {}, v = (k) => V(...j[k]);
  for (const b of BONES) { inv.push(new THREE.Matrix4().compose(v(b), R[b], V(1, 1, 1)).invert()); const p = RIG[b]; off[b] = p ? v(b).sub(v(p)).applyQuaternion(R[p].clone().invert()) : v(b); }
  const len = (a, b) => v(a).distanceTo(v(b)), hipY = j.footL[1] + len('footL', 'shinL') + len('shinL', 'legL') - (j.legL[1] - j.hips[1]); off.hips.set(0, hipY, 0);
  P = { name, e, j, R, inv, off, hipY, sex: e.sex, head: e.head, ys: e.ys, prof: e.prof, skirtN: H.skirt, eyeH: hipY + (j.eyeL[1] - j.hips[1]) };
  P.t0 = topo('piel0'); P.p0 = pos(e.p0); P.n0 = nor(e.n0); P.skirt = pos(e.sk);
  let g0, gF, g1; Object.defineProperties(P, {
    skin: { get: () => (g0 ??= geometry(P.p0, P.n0, P.t0.si, P.t0.sw, P.t0.ix, P.t0.uv)) },
    fist: { get() { if (gF) return gF; const p = P.p0.slice(), n = P.n0.slice(), hi = raw(H.hand), hp = pos(e.hp), hn = nor(e.hn); for (let i = 0; i < hi.length; i++) for (let k = 0; k < 3; k++) { p[hi[i] * 3 + k] = hp[i * 3 + k]; n[hi[i] * 3 + k] = hn[i * 3 + k]; } return (gF = geometry(p, n, P.t0.si, P.t0.sw, P.t0.ix, P.t0.uv)); } },
    lod: { get() { if (g1) return g1; const t = topo('piel1' + e.sex); return (g1 = geometry(pos(e.p1), nor(e.n1), t.si, t.sw, t.ix, t.uv)); } },
    tunic: { value: (l) => { const t = topo('tunica' + l); return { ...t, p: pos(e['t' + l]), nn: nor(e['tn' + l]) }; } }, legs: { value: () => ({ ...topo('calzas'), p: pos(e.l), nn: nor(e.ln) }) },
    detail: { value: () => ({ n: e.d.n, p: pos(e.d.p), nn: nor(e.d.nn), uv: raw(e.d.uv), si: raw(e.d.si), sw: raw(e.d.sw), ix: raw(e.d.ix), k: raw(e.d.k) }) },
  });
  cache.set(name, P); return P;
}
/** Radio del torso (con túnica) a la altura y del marco de captura y ángulo a (0 = frente). -1 si no hay dato. */
export function radius(P, y, a) {
  const ys = P.ys, n = ys.length; let i = Math.max(0, Math.min(n - 2, Math.floor(((y - ys[0]) / (ys[n - 1] - ys[0])) * (n - 1)))); const t = Math.max(0, Math.min(1, (y - ys[i]) / (ys[i + 1] - ys[i]))), k = (((a / (Math.PI * 2)) * 24) % 24 + 24) % 24, k0 = Math.floor(k) % 24, k1 = (k0 + 1) % 24, f = k - Math.floor(k);
  const row = (r) => { const a0 = r[1 + k0], b0 = r[1 + k1]; return a0 < 0 ? b0 : b0 < 0 ? a0 : a0 + (b0 - a0) * f; }, A = row(P.prof[i]), B = row(P.prof[i + 1]); const z = P.prof[i][0] + (P.prof[i + 1][0] - P.prof[i][0]) * t; return { r: A < 0 ? B : B < 0 ? A : A + (B - A) * t, z };
}
export function skeleton(P) { const bones = {}, list = []; for (const b of BONES) { const q = new THREE.Bone(); q.name = b; q.position.copy(P.off[b]); if (RIG[b]) bones[RIG[b]].add(q); bones[b] = q; list.push(q); } return { bones, skeleton: new THREE.Skeleton(list, P.inv.map((m) => m.clone())) }; }
