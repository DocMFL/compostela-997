import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { clamp, lerp, smooth, fbm, vnoise, distPolyline, inPolygon, makeRng } from '../core/util.js';
import { WORLD, CITY_H, WATER_Y, WALL, GATES, ROADS, STREETS, SQUARES, RIVERS, PLACES } from './layout.js';
import { TEX, MAT, U, HASH, VN, GRAD } from '../render/textures.js';
import { MODEL } from '../render/assets.js';
export { U, HASH };


const SEG = 512, CELL = (WORLD * 2) / SEG, W = SEG + 1;


const FLATS = [['meiga', 15, 30], ['bandidos', 17, 34], ['moros', 30, 56], ['granja', 15, 32], ['aldea', 30, 52], ['molino', 6, 16], ['castro', 20, 40], ['petroglifos', 13, 26], ['santuario', 15, 28]];

const coarse = (x, z) => {
  const r = Math.max(Math.abs(x), Math.abs(z));
  let h = 11 + (fbm(x / 130 + 40, z / 130 + 40, 4, 5) - 0.5) * 30;
  h += smooth(255, 480, r) * (18 + 60 * fbm(x / 210 + 9, z / 210 + 9, 3, 19));
  return Math.max(h, 4.4);
};
const flatH = Object.fromEntries(FLATS.map(([k]) => [k, coarse(...PLACES[k])]));
flatH.molino = 4.6;
flatH.castro = Math.max(flatH.castro + 4.5, 16.5);
flatH.petroglifos = Math.max(flatH.petroglifos + 2.5, 13.5);
flatH.santuario = Math.max(flatH.santuario, 7.5);

export const wallDist = (x, z) => { const d = distPolyline(WALL, x, z, true).d; return inPolygon(WALL, x, z) ? -d : d; };
const roadList = Object.values(ROADS);

function sample(x, z) {
  const inner = Math.hypot(x, z) < 190;
  const wd = inner ? wallDist(x, z) : 100;
  let road = 99, street = 99;
  if (wd > -4) for (const r of roadList) road = Math.min(road, distPolyline(r, x, z).d);
  if (wd < 4) {
    for (const s of STREETS) street = Math.min(street, distPolyline(s, x, z).d);
    for (const [sx, sz, sr] of SQUARES) street = Math.min(street, Math.max(0, Math.hypot(x - sx, z - sz) - sr + 3));
  }
  let river = 99; for (const r of RIVERS) river = Math.min(river, distPolyline(r, x, z).d);
  let h = coarse(x, z);
  const rough = (fbm(x / 26, z / 26, 3, 71) - 0.5) * 4.2 + (vnoise(x / 5, z / 5, 3) - 0.5) * 0.4;
  let flat = 0;
  for (const [k, r0, r1] of FLATS) {
    const t = smooth(r1, r0, Math.hypot(x - PLACES[k][0], z - PLACES[k][1]));
    if (t > 0) { h = lerp(h, flatH[k], t); flat = Math.max(flat, t); }
  }
  const city = smooth(62, 13, wd);
  h = lerp(h, CITY_H, city); flat = Math.max(flat, city);
  h += rough * (1 - flat) * smooth(2, 12, road);
  const md = Math.hypot(x - PLACES.mamoa[0], z - PLACES.mamoa[1]);
  h += 3.2 * smooth(17, 4, md);
  if (wd > 2 && wd < 14) {
    let g = 1; for (const k in GATES) g = Math.min(g, smooth(4.5, 8, Math.hypot(x - GATES[k].x, z - GATES[k].z) - 2.5));
    // el camino cruza el foso sobre un terraplén
    if (road < 4) g = Math.min(g, smooth(2.6, 4, road));
    h -= 3.1 * smooth(3, 5.8, wd) * smooth(13, 9, wd) * g;
  }
  if (river < 34) h = lerp(0.4, h, smooth(4.5, 30, river));
  if (street < 4) h -= 0.05 * smooth(4, 1, street);
  return { h, road, street, river, wd };
}

export class Terrain {
  constructor() {
    this.h = new Float32Array(W * W);
    this.kind = new Float32Array(W * W * 4); // césped, tierra, empedrado, hojarasca
    this.group = new THREE.Group();
  }

  async build(onStep) {
    for (let j = 0; j < W; j++) {
      for (let i = 0; i < W; i++) {
        const x = i * CELL - WORLD, z = j * CELL - WORLD, k = j * W + i, s = sample(x, z);
        this.h[k] = s.h;
        const n = fbm(x / 7, z / 7, 3, 44), n2 = fbm(x / 22, z / 22, 3, 45);
        let cob = smooth(3.4, 2.2, s.street + (n - 0.5) * 2.4);
        let dirt = Math.max(smooth(3.6, 1.4, s.road + (n - 0.5) * 2.6), s.wd < 0 ? 0.55 + smooth(0.3, 0.5, n2 * 0.6 + n * 0.4) * 0.45 : 0, smooth(8, 5, s.river));
        if (s.wd > 2 && s.wd < 14) dirt = Math.max(dirt, 0.55 * smooth(0.4, 0.6, n));
        for (const [name, r0] of FLATS) {
          const d = Math.hypot(x - PLACES[name][0], z - PLACES[name][1]);
          dirt = Math.max(dirt, smooth(r0, r0 * 0.35, d + (n - 0.5) * 12) * 0.9);
        }
        const wood = this.forest(x, z, s) * smooth(0.35, 0.55, n + 0.12);
        dirt = clamp(dirt) * (1 - cob);
        const leaf = clamp(wood) * (1 - cob) * (1 - dirt);
        this.kind.set([Math.max(0, 1 - cob - dirt - leaf), dirt, cob, leaf], k * 4);
      }
      if (j % 64 === 0) { onStep(j / W); await new Promise((r) => setTimeout(r)); }
    }
    this.makeMesh(); this.makeFar(); this.makeWater(); this.makeGrass();
  }

  /** Densidad de bosque 0..1 */
  forest(x, z, s) {
    s ??= sample(x, z);
    if (s.wd < 24 || s.road < 6 || s.river < 9) return 0;
    let d = smooth(0.44, 0.6, fbm(x / 60 + 5, z / 60 + 5, 3, 88) + (Math.hypot(x, z) > 215 ? 0.08 : 0));
    // campo despejado al sur (por donde llegará el ejército); espesura junto a la meiga y los bandidos
    d *= 1 - 0.9 * smooth(120, 60, Math.hypot(x + 10, z - 150));
    d = Math.max(d, smooth(75, 40, Math.hypot(x - PLACES.meiga[0], z - PLACES.meiga[1])), smooth(80, 45, Math.hypot(x - PLACES.bandidos[0], z - PLACES.bandidos[1])));
    for (const [k, r] of [['meiga', 13], ['bandidos', 15], ['moros', 34], ['granja', 20], ['aldea', 36], ['mamoa', 17], ['molino', 14]])
      d *= smooth(r - 2, r + 5, Math.hypot(x - PLACES[k][0], z - PLACES[k][1]));
    return d;
  }

  heightAt(x, z) {
    const fx = clamp((x + WORLD) / CELL, 0, SEG - 0.001), fz = clamp((z + WORLD) / CELL, 0, SEG - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * W + i;
    const a = this.h[k], b = this.h[k + 1], c = this.h[k + W], d = this.h[k + W + 1];
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  kindAt(x, z) {
    const i = clamp(Math.round((x + WORLD) / CELL), 0, SEG), j = clamp(Math.round((z + WORLD) / CELL), 0, SEG), k = (j * W + i) * 4;
    return this.kind.subarray(k, k + 4);
  }

  makeMesh() {
    const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, Object.fromEntries([['G', 'hierba'], ['D', 'tierra'], ['C', 'empedrado'], ['L', 'hojarasca'], ['M', 'suelo']].flatMap(([k, n]) => [[`t${k}`, { value: TEX[n].map }], [`n${k}`, { value: TEX[n].normalMap }]])));
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aKind; varying vec4 vKind; varying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind=aKind; vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vKind; varying vec3 vW; uniform sampler2D tG,tD,tC,tL,tM,nG,nD,nC,nL; uniform float uWet,uRelief; uniform vec3 uCam; float gP,gRo; vec3 gN;
        ${VN}
        mat2 R2=mat2(.8,-.6,.6,.8);
        vec4 two(sampler2D t, vec2 u, float k){ return mix(texture2D(t,u),texture2D(t,R2*u*.83+.37),k); }
        vec3 twoN(sampler2D t, vec2 u, float k){ vec3 a=texture2D(t,u).xyz*2.-1., b=texture2D(t,R2*u*.83+.37).xyz*2.-1.; b.xy=b.xy*R2; return mix(a,b,k); }`)
        .replace('#include <map_fragment>', `
        vec2 p=vW.xz; vec3 toC=uCam-vW; float dist=length(toC); vec3 V=toC/max(dist,.001); float mac=vn(p*.05)*.6+vn(p*.21)*.4, sw=smoothstep(.35,.65,vn(p*.37)*.7+vn(p*1.3)*.3);
        vec2 pc=p/1.6; vec2 cx=dFdx(pc),cy=dFdy(pc);
        if(vKind.z>.12&&uRelief>.01&&dist<11.5){ float Rr=.042*uRelief*(1.-smoothstep(6.,11.5,dist)); vec2 dv=-V.xz/max(V.y,.26)*Rr/1.6; float st=.2, d=0.,h=0.,ph=0.; vec2 q=pc; for(int i=0;i<5;i++){ h=1.-(textureGrad(tC,q,cx,cy).a*1.7-.7); if(d>=h) break; ph=h-d; d+=st; q+=dv*st; } float ov=d-h; pc=q-dv*st*clamp(ov/max(ov+ph,1e-4),0.,1.); }
        vec4 sg=vKind.x>.01?two(tG,p*.5,sw):vec4(.3,.4,.2,.5);
        vec4 sd=vKind.y>.01?two(tD,p*.45,sw):vec4(.35,.3,.25,.5);
        vec4 sc=vKind.z>.01?textureGrad(tC,pc,cx,cy):vec4(.4,.38,.36,.5);
        vec4 sl=vKind.w>.01?texture2D(tL,p*.34):vec4(.28,.24,.18,.5);
        vec4 sm=vKind.y>.01?texture2D(tM,p*.62):vec4(.25,.2,.16,.5);
        vec3 cg=sg.rgb*vec3(.46,.70,.42)*mix(.72,1.22,mac); cg=mix(cg,cg*vec3(1.22,1.02,.76),smoothstep(.5,.8,vn(p*.09+7.)));
        float mud=smoothstep(.32,.68,vn(p*.17+3.)*.7+vn(p*.9)*.3); vec3 cd=mix(sd.rgb*vec3(.62,.58,.52),sm.rgb*vec3(.88,.72,.58),mud)*mix(.72,1.18,mac);
        vec3 cc=sc.rgb*vec3(.56,.56,.54)*mix(.72,1.22,mac), cl=sl.rgb*vec3(.52,.48,.42)*mix(.68,1.15,mac);
        vec4 hh=vec4(sg.a,mix(sd.a,sm.a,mud),sc.a,sl.a)*1.7-.7; vec4 k=vKind; k=k*(.35+hh)+k*k*1.2; float mx=max(max(k.x,k.y),max(k.z,k.w)); k=max(k-(mx-.32),0.); k*=step(.004,vKind); k/=dot(k,vec4(1.))+1e-4;
        diffuseColor.rgb=cg*k.x+cd*k.y+cc*k.z+cl*k.w; float H=dot(hh,k);
        // Charcos reflectantes estilo The Witcher 3 en empedrado y caminos embarrados
        gP=clamp(uWet*1.15,0.,1.)*smoothstep(.44,.62,vn(p*.42)*.65+vn(p*1.6)*.25+(1.-H)*.28)*(1.-k.x*.85)*(1.-k.w*.55);
        diffuseColor.rgb*=(1.-uWet*.42-gP*.28)*mix(.7,1.06,H);
        vec3 ng=k.x>.01?twoN(nG,p*.5,sw):vec3(0.,0.,1.);
        vec3 nd=k.y>.01?mix(twoN(nD,p*.45,sw),vec3(0.,0.,1.),mud*.55):vec3(0.,0.,1.);
        vec3 nc=k.z>.01?(textureGrad(nC,pc,cx,cy).xyz*2.-1.):vec3(0.,0.,1.);
        vec3 nl=k.w>.01?(texture2D(nL,p*.34).xyz*2.-1.):vec3(0.,0.,1.);
        gN=ng*k.x+nd*k.y+nc*k.z+nl*k.w; gRo=mix(.94,.72,k.z);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(gRo,.42,uWet),.04,gP);')
        .replace('#include <normal_fragment_maps>', `
        vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz); wn=normalize(wn*max(gN.z,.25)+vec3(gN.x,0.,gN.y)*(1.-gP)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`);
    };
    this.material = mat;
    const CH = 64;
    for (let cj = 0; cj < SEG / CH; cj++) for (let ci = 0; ci < SEG / CH; ci++) {
      const n = CH + 1, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), kind = new Float32Array(n * n * 4), idx = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const gi = ci * CH + i, gj = cj * CH + j, k = gj * W + gi, o = j * n + i;
        const hl = this.h[gj * W + Math.max(0, gi - 1)], hr = this.h[gj * W + Math.min(SEG, gi + 1)], hu = this.h[Math.max(0, gj - 1) * W + gi], hd = this.h[Math.min(SEG, gj + 1) * W + gi];
        const v = new THREE.Vector3(hl - hr, 2 * CELL, hu - hd).normalize();
        pos.set([gi * CELL - WORLD, this.h[k], gj * CELL - WORLD], o * 3); nor.set([v.x, v.y, v.z], o * 3);
        kind.set(this.kind.subarray(k * 4, k * 4 + 4), o * 4);
        if (i < CH && j < CH) idx.push(o, o + n, o + 1, o + 1, o + n, o + n + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('aKind', new THREE.BufferAttribute(kind, 4)); g.setIndex(idx);
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m);
    }
  }

  /** Montes lejanos, con el Pico Sacro al sureste. */
  makeFar() {
    const S = 2600, n = 110, g = new THREE.PlaneGeometry(S, S, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.max(Math.abs(x), Math.abs(z));
      let h = coarse(x, z) - 1 + smooth(380, 1100, r) * 90 * fbm(x / 420 + 3, z / 420 + 3, 4, 7);
      h += 130 * Math.pow(smooth(420, 0, Math.hypot(x - 900, z - 700)), 1.5);
      if (r < WORLD + 14) h = Math.min(h, -30);
      p.setY(i, h);
      const f = 0.6 + fbm(x / 60, z / 60, 3, 9) * 0.8, o = smooth(0.5, 0.62, fbm(x / 150 + 7, z / 150, 3, 19)); col.set([lerp(0.055, 0.13, o) * f, lerp(0.078, 0.125, o) * f, lerp(0.032, 0.05, o) * f], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    this.far = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); this.group.add(this.far);
  }

  makeWater() {
    // Mapa de normales tileable 256×256 para ondas y reflejos reales en los ríos Sar y Sarela
    const S = 256, h = new Float32Array(S * S), nrm = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      h[y * S + x] = fbm(u * 8, v * 8, 4, 17, 8) * 0.65 + fbm(u * 20, v * 20, 3, 41, 20) * 0.35;
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const xm = (x + S - 1) % S, xp = (x + 1) % S, ym = (y + S - 1) % S, yp = (y + 1) % S;
      const dx = (h[y * S + xm] - h[y * S + xp]) * 4.5, dy = (h[ym * S + x] - h[yp * S + x]) * 4.5;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      nrm.set([(dx * inv * 0.5 + 0.5) * 255, (dy * inv * 0.5 + 0.5) * 255, (inv * 0.5 + 0.5) * 255, 255], (y * S + x) * 4);
    }
    const wn = new THREE.DataTexture(nrm, S, S, THREE.RGBAFormat);
    wn.wrapS = wn.wrapT = THREE.RepeatWrapping; wn.generateMipmaps = true; wn.minFilter = THREE.LinearMipmapLinearFilter; wn.needsUpdate = true;

    const geom = new THREE.PlaneGeometry(WORLD * 2 + 100, WORLD * 2 + 100);
    this.water = new Water(geom, {
      textureWidth: 256,
      textureHeight: 256,
      waterNormals: wn,
      sunDirection: new THREE.Vector3(0.4, 0.8, 0.3).normalize(),
      sunColor: 0xffe8c2,
      waterColor: 0x0b1f1c,
      distortionScale: 2.1,
      fog: true,
    });
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = WATER_Y;
    this.water.material.uniforms.size.value = 3.2;
    // Regulación inteligente: sólo recalcula el espejo planar fuera de la muralla y cerca de un río, ocultando detalle pequeño
    const origBefore = this.water.onBeforeRender;
    const terrain = this;
    this._waterFrame = 0;
    this._mirrorHide = [];
    this.water.userData.reflected = false;
    this.water.userData.skipReflect = false;
    this.water.onBeforeRender = function (renderer, scene, camera) {
      if (this.userData.reflected && this.userData.skipReflect) return;
      this.userData.reflected = true;
      const hidden = [];
      for (const list of terrain._mirrorHide) {
        for (const m of list) if (m.visible) { m.visible = false; hidden.push(m); }
      }
      origBefore.call(this, renderer, scene, camera);
      for (const m of hidden) m.visible = true;
    };
    this.group.add(this.water);
  }

  setMirrorHideLists(...lists) { this._mirrorHide = lists; }

  updateWater(dt, sky, cam, indoor) {
    if (!this.water?.material?.uniforms) return;
    const u = this.water.material.uniforms;
    u.time.value += dt * 0.42;
    u.sunDirection.value.copy(sky.lightDir);
    u.sunColor.value.copy(sky.sunColor).multiplyScalar(lerp(1.0, 0.35, sky.night || 0));
    u.waterColor.value.setRGB(
      lerp(0.035, 0.012, sky.night || 0) + (sky.red || 0) * 0.08,
      lerp(0.115, 0.032, sky.night || 0),
      lerp(0.105, 0.048, sky.night || 0),
    );
    const inCity = inPolygon(WALL, cam.x, cam.z);
    const dRiver = inCity ? 999 : Math.min(...RIVERS.map((r) => distPolyline(r, cam.x, cam.z).d));
    this._waterFrame = (this._waterFrame + 1) & 3;
    this.water.userData.skipReflect = indoor || inCity || dRiver > 75 || this._waterFrame !== 0;
  }

  /** Quita la hierba bajo los edificios. */
  clearGrass(list) {
    const d = this.heightTex.image.data;
    for (const q of list) {
      const R = Math.hypot(q.hx, q.hz) + 2; for (let z = q.z - R; z <= q.z + R; z += CELL) for (let x = q.x - R; x <= q.x + R; x += CELL) {
        const dx = x - q.x, dz = z - q.z; if (Math.abs(dx * q.c - dz * q.s) > q.hx + 0.9 || Math.abs(dx * q.s + dz * q.c) > q.hz + 0.9) continue;
        d[(Math.round((z + WORLD) / CELL) * W + Math.round((x + WORLD) / CELL)) * 4 + 1] = 0;
      }
    }
    this.heightTex.needsUpdate = true;
  }

  makeGrass() {
    const data = new Uint16Array(W * W * 4), f = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < W * W; i++) {
      const under = this.h[i] < WATER_Y + 0.35;
      data[i * 4] = f(this.h[i]); data[i * 4 + 1] = f(under ? 0 : clamp(this.kind[i * 4] * 1.15 - 0.12 + this.kind[i * 4 + 3] * 0.35));
      data[i * 4 + 2] = f(this.kind[i * 4 + 3]); data[i * 4 + 3] = f(1);
    }
    const hm = new THREE.DataTexture(data, W, W, THREE.RGBAFormat, THREE.HalfFloatType);
    hm.minFilter = hm.magFilter = THREE.LinearFilter; hm.needsUpdate = true; this.heightTex = hm;
    const L = 68, COUNT = 22000, rng = makeRng(8), pos = [], uv = [], idx = [];
    for (let q = 0; q < 3; q++) { const a = (q / 3) * Math.PI, c = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, o = (q - 1) * 0.12, base = pos.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push((u * 2 - 1) * c - z * o * 2, v, (u * 2 - 1) * z + c * o * 2); uv.push(u, v); } idx.push(base, base + 1, base + 2, base, base + 2, base + 3); }
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const off = new Float32Array(COUNT * 4); for (let i = 0; i < COUNT; i++) off.set([rng() * L, rng() * L, rng(), rng()], i * 4);
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = COUNT; this.grassMax = COUNT;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: TEX.f_hierba.map, alphaTest: 0.3, alphaToCoverage: true });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { tH: { value: hm } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aOff; uniform sampler2D tH; uniform vec3 uCam; uniform float uTime,uWind; varying vec3 vC; varying float vY;`)
        .replace('#include <begin_vertex>', `
        const float L=${L}.; vec2 w=uCam.xz+mod(aOff.xy-uCam.xz+L*.5,L)-L*.5; vec4 hh=texture2D(tH,((w+${WORLD}.)/${CELL}+.5)/${W}.);
        float dd=distance(w,uCam.xz), k=smoothstep(L*.5,L*.36,dd)*step(aOff.z,hh.g)*smoothstep(.02,.35,hh.g);
        float ca=cos(aOff.w*6.28),sa=sin(aOff.w*6.28), tip=uv.y; vec3 transformed=position; transformed.xz=mat2(ca,-sa,sa,ca)*transformed.xz;
        float gs=.62+aOff.w*.5+sin(w.x*.13)*sin(w.y*.17)*.28; transformed*=k*vec3(.95,.92*gs,.95);
        float ph=uTime*1.7+w.x*.35+w.y*.22; float bend=(sin(ph)+.5*sin(ph*2.3+aOff.w*6.))*.075*uWind*tip*tip; transformed.x+=bend*k; transformed.z+=bend*.6*k;
        transformed.y*=mix(.3,1.,smoothstep(.25,1.3,dd)); transformed+=vec3(w.x,hh.r-.035,w.y);
        float ce=floor(fract(aOff.z*17.3)*4.); vMapUv=(uv*vec2(.985,.99)+vec2(.0075,.002)+vec2(mod(ce,2.),floor(ce*.5)))*.5; vY=tip;
        vC=mix(vec3(.78,.98,.7),vec3(1.22,1.08,.72),fract(aOff.w*7.7+sin(w.x*.05)*.4))*mix(vec3(1.),vec3(1.35,1.02,.7),hh.b);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vY;')
        .replace('#include <map_fragment>', 'vec4 S=texture2D(map,vMapUv); vec2 dx=dFdx(vMapUv)*2048.,dy=dFdy(vMapUv)*2048.; float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); S.a=clamp(S.a*(1.+mip*.35),0.,1.); diffuseColor=vec4(S.rgb*vC*mix(.55,1.45,clamp(vY*2.2,0.,1.)),S.a);')
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\nnormal=normalize(vNormal);
        #if NUM_DIR_LIGHTS>0
        normal=normalize(normal+directionalLights[0].direction*.35);
        #endif`);
    };
    this.grass = new THREE.Mesh(g, m); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.group.add(this.grass);
  }
}
