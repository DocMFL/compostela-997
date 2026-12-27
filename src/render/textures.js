// Materiales del mundo. Fotogrametría CC0 (Poly Haven) con relieve por paralaje, variación a gran escala, musgo y lluvia.
import * as THREE from 'three';
import { fbm, vnoise, clamp, lerp, smooth } from '../core/util.js';
import { loadSet, loadTex, loadModel, pool, MODEL } from './assets.js';
import { loadHuman, skinTasks } from '../characters/human.js';

export const TEX = {};
export const MAT = {};
/** Uniformes compartidos por los sombreadores del mundo. */
export const U = { uTime: { value: 0 }, uWet: { value: 0 }, uWetV: { value: 0 }, uWind: { value: 1 }, uCam: { value: new THREE.Vector3() }, uRelief: { value: 1 } };
/** Dispersión entera: la variante con fract() da costuras en algunas GPU por diferencias de redondeo. */
export const HASH = 'float h2(vec2 p){ uvec2 q=uvec2(ivec2(p)); uint n=q.x*1597334677u^q.y*3812015801u; n=(n^(n>>15u))*2246822519u; n^=n>>13u; return float(n)*2.3283064e-10; }';
export const VN = `${HASH} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;

/** Texturas pequeñas que siguen siendo procedurales: hierro forjado y cota de malla. */
function bake(fn, { size = 512, strength = 3 } = {}) {
  const col = new Uint8Array(size * size * 4), h = new Float32Array(size * size), nrm = new Uint8Array(size * size * 4), arm = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, o = fn(x / size, y / size); for (let k = 0; k < 3; k++) col[i * 4 + k] = clamp(o[k]) * 255; h[i] = o[3]; col[i * 4 + 3] = 105 + clamp(o[3]) * 150; arm.set([255, clamp(o[4]) * 255, clamp(o[5] ?? 0) * 255, 255], i * 4); }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, xm = (x + size - 1) % size, xp = (x + 1) % size, ym = (y + size - 1) % size, yp = (y + 1) % size, dx = (h[y * size + xm] - h[y * size + xp]) * strength * (size / 256), dy = (h[ym * size + x] - h[yp * size + x]) * strength * (size / 256), l = 1 / Math.sqrt(dx * dx + dy * dy + 1);
    nrm.set([(dx * l * 0.5 + 0.5) * 255, (dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], i * 4);
  }
  const mk = (data, cs) => { const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (cs) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(col, true), normalMap: mk(nrm), arm: mk(arm) };
}
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function mail(u, v) {
  const s = 26; let h = 0;
  for (const [ox, oy] of [[0, 0], [0.5, 0.5]]) { const x = ((u * s + ox) % 1) - 0.5, y = ((v * s + oy) % 1) - 0.5, r = Math.hypot(x, y * 1.15); h = Math.max(h, smooth(0.17, 0.02, Math.abs(r - 0.4)) * (0.75 + 0.25 * Math.sin(Math.atan2(y, x) + ox * 6))); }
  const n = fbm(u * 8, v * 8, 4, 5, 8), k = 0.12 + h * 0.62, c = mix3([k, k * 0.985, k * 0.97], [k * 0.72, k * 0.52, k * 0.38], smooth(0.55, 0.8, n) * 0.55); return [...c, h, 0.62 - h * 0.24 + n * 0.12, smooth(0.15, 0.5, h) * 0.95];
}
function iron(u, v) {
  const n = fbm(u * 8, v * 8, 5, 5, 8), s = vnoise(u * 12, v * 240, 6, 12), p = fbm(u * 60, v * 60, 2, 9, 60), k = 0.56 + (n - 0.5) * 0.3 + (s - 0.5) * 0.08 + (p - 0.5) * 0.12, rust = smooth(0.58, 0.8, n) * 0.55;
  const c = mix3([k, k * 0.985, k * 0.965], [0.3, 0.17, 0.09], rust); return [...c, n * 0.4 + s * 0.08 + p * 0.2, 0.36 + smooth(0.4, 0.8, n) * 0.35 + (p - 0.5) * 0.2, 1 - rust * 0.7];
}
function radial(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, col] of stops) gr.addColorStop(o, col); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Marco tangente a partir de derivadas: gradientes de u y v en unidades de uv por metro. */
export const GRAD = `
  vec3 gGU,gGV; vec3 gT,gB; 
  void frame(vec3 P, vec2 uv, vec3 N){ vec3 q0=dFdx(P),q1=dFdy(P); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),b=cross(N,q0); float D=dot(q0,a); D=abs(D)<1e-12?1e-12:D; gGU=(a*s0.x+b*s1.x)/D; gGV=(a*s0.y+b*s1.y)/D; gT=gGU/max(length(gGU),1e-6); gB=gGV/max(length(gGV),1e-6); }`;

/**
 * Convierte un MeshStandardMaterial en material fotográfico.
 * relief: profundidad del paralaje en metros; moss: musgo; macro: variación a gran escala; sat: saturación; nk: fuerza de normales.
 */
export function photo(set, o = {}) {
  const { relief = 0, moss = 0, macro = 0.35, sat = 1, nk = 1, rough = 1, wet = 1, tint = 0xffffff, instancedTint = false, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ map: set.map, roughness: 1, metalness: 1, vertexColors: true, color: Array.isArray(tint) ? new THREE.Color(...tint) : tint, ...rest });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWetV: U.uWetV, uRelief: U.uRelief, tN: { value: set.normalMap }, tA: { value: set.arm } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.); vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
      #endif
      vWp=(modelMatrix*wq).xyz; vWn=normalize(mat3(modelMatrix)*wn);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec3 vWn; uniform sampler2D tN,tA; uniform float uWetV,uRelief; vec3 gArm; float gWet; vec2 pUv,pDx,pDy; ${VN} ${GRAD}`)
      .replace('#include <map_fragment>', `
      { vec3 N0=normalize(vNormal); frame(-vViewPosition,vMapUv,N0); pUv=vMapUv; pDx=dFdx(vMapUv); pDy=dFdy(vMapUv); float dist=length(vViewPosition);
        ${relief ? `float R=${relief.toFixed(4)}*uRelief*(1.-smoothstep(5.5,11.,dist)); if(R>.0005){ vec3 V=vViewPosition/max(dist,.001); float nv=dot(N0,V); if(nv>.08){ vec3 lat=-(V-N0*nv)/max(nv,.3); vec2 dv=vec2(dot(gGU,lat),dot(gGV,lat))*R; float st=.2, d=0., h=0., ph=0.; vec2 uv=vMapUv; for(int i=0;i<5;i++){ h=1.-(textureGrad(map,uv,pDx,pDy).a*1.7-.7); if(d>=h) break; ph=h-d; d+=st; uv+=dv*st; } float over=d-h; pUv=uv-dv*st*clamp(over/max(over+ph,1e-4),0.,1.); } }` : ''}
        vec4 S=textureGrad(map,pUv,pDx,pDy); gArm=textureGrad(tA,pUv,pDx,pDy).rgb; vec3 c=S.rgb; vec3 avg=textureLod(map,pUv,10.).rgb;
        vec3 big=texture2D(map,vMapUv*.137+.31).rgb; c*=mix(vec3(1.),clamp(big/max(avg,vec3(.01)),.38,1.85),${macro.toFixed(2)}); float mac=vn(vWp.xz*.31+vWp.y*.27); c*=mix(1.,.68+mac*.58,${(macro * 1.25).toFixed(2)});
        // Envejecimiento gótico y humedad en grietas y zócalos
        float grimeH=smoothstep(2.4,0.,vWp.y)*smoothstep(.3,.8,mac)*.24; c*=1.-grimeH;
        c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,${sat.toFixed(2)});
        ${moss ? `float mm=vn(vWp.xz*.55+vWp.y*.8)*.6+vn(vWp.xy*2.5+vWp.z*2.1)*.4; mm=smoothstep(.48,.76,mm+max(vWn.y,0.)*.26+(1.-S.a)*.38)*${moss.toFixed(2)}; vec3 mc=vec3(.065,.088,.028)*(.45+1.25*dot(S.rgb,vec3(.33))/max(dot(avg,vec3(.33)),.01)); c=mix(c,mc,mm*.84); gArm.g=mix(gArm.g,.96,mm);` : ''}
        gWet=uWetV*${wet.toFixed(2)}; c*=1.-gWet*.42; diffuseColor.rgb*=c; }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(gArm.g*roughness*${rough.toFixed(2)}+.02,.04,1.); float pud=max(vWn.y,0.)*smoothstep(.52,.72,vn(vWp.xz*.55))*gWet; roughnessFactor=mix(mix(roughnessFactor,roughnessFactor*.38,gWet),.05,pud);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gArm.b*metalness;')
      .replace('#include <normal_fragment_maps>', `{ vec3 nn=textureGrad(tN,pUv,pDx,pDy).xyz*2.-1.; nn.xy*=${(nk * 1.18).toFixed(2)}; vec3 N0=normal; normal=normalize(gT*nn.x+gB*nn.y+N0*max(nn.z,.2)); }`)
      .replace('#include <aomap_fragment>', 'float ambientOcclusion=gArm.r; reflectedLight.indirectDiffuse*=ambientOcclusion; reflectedLight.indirectSpecular*=ambientOcclusion*ambientOcclusion; reflectedLight.directDiffuse*=mix(1.,ambientOcclusion,.42);');
  };
  m.customProgramCacheKey = () => JSON.stringify([relief, moss, macro, sat, nk, rough, wet]); return m;
}

const SETS = ['sillar', 'mamposteria', 'laja', 'revoco', 'barro', 'madera', 'tablon', 'porton', 'paja', 'losa', 'hierba', 'tierra', 'suelo', 'empedrado', 'enlosado', 'musgo', 'hojarasca', 'corteza', 'roca', 'lino', 'lana', 'arpillera', 'cuero'];
const MODELS = [
  'treasure_chest', 'ornate_medieval_mace', 'ornate_medieval_dagger', 'wooden_axe',
  'wine_barrel_01', 'wooden_crate_01', 'wooden_crate_02', 'wooden_table_02', 'wooden_stool_01',
  'wooden_bucket_01', 'wooden_bucket_02', 'wicker_basket_01', 'stone_fire_pit',
  'rock_moss_set_01', 'rock_moss_set_02', 'rock_07', 'rock_09', 'namaqualand_boulder_04',
  'fern_02', 'shrub_02', 'shrub_03', 'shrub_04', 'moss_01', 'dead_tree_trunk',
  'grass_medium_02', 'dandelion_01', 'nettle_plant', 'tree_stump_01',
  'wooden_candlestick', 'cross_pein_hammer', 'food_apple_01', 'wooden_bowl_01', 'large_castle_door',
  'gothic_statue', 'wooden_lantern_01', 'lantern_chandelier_01', 'wooden_bookshelf_worn',
  'wooden_ladder_02', 'ceramic_pot', 'metal_jug',
];

export async function buildMaterials(onStep) {
  const tasks = [...SETS.map((k) => async () => (TEX[k] = await loadSet(k))), ...MODELS.map((k) => () => loadModel(k)), loadHuman, ...skinTasks()];
  for (const k of ['hojas1', 'hojas2', 'hierba']) tasks.push(async () => (TEX[`f_${k}`] = { map: await loadTex(`f_${k}_c`, { srgb: true, wrap: false }), normalMap: await loadTex(`f_${k}_n`, { wrap: false }) }));
  await pool(tasks, onStep, 8); TEX.hierro = bake(iron, { strength: 1.25 }); TEX.malla = bake(mail, { strength: 2.5 });
  TEX.brillo = radial([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);
  const D = THREE.DoubleSide;
  // Paleta gótica atlántica (granito envejecido, pizarra oscura, roble curado, hierro pavonado)
  MAT.sillar = photo(TEX.sillar, { relief: 0.024, moss: 0.48, sat: 0.42, tint: [1.28, 1.24, 1.2], macro: 0.48, nk: 1.3 }); MAT.marmol = photo(TEX.barro, { sat: 0.2, tint: [2.7, 2.58, 2.42], rough: 0.65, macro: 0.6 });
  MAT.mamposteria = photo(TEX.mamposteria, { relief: 0.036, moss: 0.74, sat: 0.56, macro: 0.5, tint: [0.82, 0.79, 0.75], nk: 1.26 });
  MAT.laja = photo(TEX.laja, { relief: 0.044, moss: 0.76, sat: 0.48, macro: 0.52, tint: [0.82, 0.82, 0.84], nk: 1.28 });
  MAT.revoco = photo(TEX.revoco, { relief: 0.015, moss: 0.34, sat: 0.68, tint: [0.88, 0.84, 0.78] });
  MAT.barro = photo(TEX.barro, { sat: 0.72, tint: [0.9, 0.85, 0.8] });
  MAT.madera = photo(TEX.madera, { relief: 0.01, macro: 0.36, sat: 0.92, tint: [1.05, 0.92, 0.8], nk: 1.24 });
  MAT.viga = photo(TEX.madera, { macro: 0.32, sat: 0.88, tint: [0.8, 0.66, 0.54], nk: 1.42 });
  MAT.tablon = photo(TEX.tablon, { relief: 0.01, macro: 0.34, tint: [0.92, 0.84, 0.75] });
  MAT.porton = photo(TEX.porton, { relief: 0.02, macro: 0.28, tint: 0xa68e74, nk: 1.28 });
  MAT.paja = photo(TEX.paja, { relief: 0.042, moss: 0.48, macro: 0.54, tint: 0xb6a88e, side: D, nk: 1.38 });
  MAT.losa = photo(TEX.losa, { relief: 0.03, moss: 0.64, macro: 0.54, tint: 0x8d8e94, nk: 1.3 });
  MAT.tierra = photo(TEX.suelo, { relief: 0.012, tint: 0xd9c6ae, sat: 0.8 });
  MAT.empedrado = photo(TEX.empedrado, { relief: 0.042, tint: 0xb4aea4, sat: 0.65, nk: 1.3 });
  MAT.enlosado = photo(TEX.enlosado, { relief: 0.02, sat: 0.2, tint: [1.85, 1.72, 1.52], rough: 0.75, macro: 0.35, nk: 1.24 });
  MAT.corteza = photo(TEX.corteza, { moss: 0.68, macro: 0.28, tint: 0xd4c8b6, nk: 1.5 });
  MAT.hierba = photo(TEX.hierba, { sat: 0.82, tint: [0.85, 0.9, 0.82] }); MAT.roca = photo(TEX.roca, { relief: 0.022, moss: 0.85, sat: 0.3, tint: [2.1, 2.05, 1.98], macro: 0.4, nk: 1.3 });
  MAT.hierro = photo(TEX.hierro, { macro: 0, tint: 0x7c7b7e, rough: 0.7 }); MAT.oro = photo(TEX.hierro, { macro: 0, tint: 0xe6ad4c, rough: 0.55 });
  MAT.tela = photo(TEX.lino, { side: D, macro: 0.14, wet: 0.75, metalness: 0, sat: 0.86 }); MAT.lana = photo(TEX.lana, { side: D, macro: 0.14, wet: 0.75, metalness: 0, sat: 0.86 }); MAT.saco = photo(TEX.arpillera, { side: D, macro: 0.14, tint: 0xb0946c, metalness: 0 }); MAT.cuero = photo(TEX.cuero, { side: D, macro: 0.18, metalness: 0, tint: 0xd8cec2 });
  MAT.ascua = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.2, 1.9, 0.32), vertexColors: true });
  // modelos fotogramétricos
  for (const id in MODEL) MODEL[id].forEach((p, i) => {
    const m = p.mat, k = `glb:${id}`;
    m.vertexColors = true;
    m.envMapIntensity = 1.05;
    if (m.transmission > 0) {
      m.transmission = 0; m.thickness = 0; m.transparent = true; m.opacity = 0.36; m.roughness = 0.16; m.depthWrite = false;
    }
    if (m.alphaTest || m.transparent || /shrub|moss|fern|nettle|dandelion/.test(id)) {
      if (!/lantern/.test(id)) { m.transparent = false; m.alphaTest = Math.max(m.alphaTest || 0, 0.36); m.alphaToCoverage = true; m.side = D; }
    }
    MAT[k] ??= m;
    if (MAT[k] !== m) MAT[(p.key = `${k}:${i}`)] = m; else p.key = k;
    if (m === MAT[k]) p.key = k;
  });
}
