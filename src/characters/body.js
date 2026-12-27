// Personajes: piel fotográfica sobre malla humana y ropa generada a medida a partir de las proporciones de cada fisonomía.
import * as THREE from 'three';
import { TEX, VN, GRAD, U } from '../render/textures.js';
import { applyCSM } from '../render/sky.js';
import { smooth, lerp, clamp, vnoise, makeRng } from '../core/util.js';
import { preset, skeleton, radius, geometry, topo, SKIN, BI } from './human.js';

const FAB = { lana: 0, lino: 1, cuero: 2, malla: 3, hierro: 4, oro: 5 };
const _c = new THREE.Color(), rgb = (h) => { _c.set(h); return [_c.r, _c.g, _c.b]; };

/* ---------- materiales ---------- */
const WRAP = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float dn=dot(geometryNormal,directLight.direction); float dotNL=saturate(dn); vec3 sss=clamp((dn+vec3(.48,.19,.11))/(1.+vec3(.48,.19,.11)),0.,1.); sss*=sss;')
  .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF', 'reflectedLight.directDiffuse += mix(irradiance,sss*directLight.color,.82) * diffuseBRDF');

function skinMaterial(set, o) {
  const m = new THREE.MeshStandardMaterial({ map: set.map, roughness: 0.52, metalness: 0 });
  const u = { tN: { value: set.normalMap }, uHairC: { value: new THREE.Color(o.hairC) }, uH: { value: new THREE.Vector4(...o.lines) }, uS: { value: new THREE.Vector3(o.scalp, o.stub, o.dirt ?? 0.3) }, uWet: U.uWetV };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB; uniform sampler2D tN; uniform vec3 uHairC,uS; uniform vec4 uH; uniform float uWet; ${VN} ${GRAD}`)
      .replace('#include <lights_physical_pars_fragment>', WRAP)
      .replace('#include <map_fragment>', `vec4 S=texture2D(map,vMapUv); vec3 c=S.rgb; float spk=vn(vMapUv*1400.), sp2=vn(vMapUv*520.);
        // uH: ojos y, mentón y, z delantera, z trasera de la cabeza
        float yh=uH.x+mix(-.055,.082,smoothstep(uH.w+.03,uH.z-.035,vB.z)); float sc=smoothstep(yh-.012,yh+.014,vB.y+(sp2-.5)*.014)*step(uH.y,vB.y); c=mix(c,uHairC*.8,sc*uS.x*(.5+.5*spk));
        float lip=uH.x-.0675; float jl=mix(uH.x-.02,uH.x-.05,smoothstep(uH.z-.09,uH.z-.03,vB.z)); float bd=smoothstep(jl+.012,jl-.034,vB.y+(sp2-.5)*.01)*smoothstep(uH.y-.055,uH.y-.02,vB.y); float mo=smoothstep(.03,.022,abs(vB.x))*smoothstep(.0125,.0085,abs(vB.y-lip))*step(uH.z-.06,vB.z); bd*=1.-mo; c=mix(c,mix(c*.55,uHairC*.55,.6),bd*uS.y*(.35+.65*step(.42,spk)));
        float dr=vn(vB.xy*14.+vB.z*9.)*.6+vn(vB.yz*46.)*.4; c*=mix(1.,.62+.5*dr,uS.z); c=mix(c,c*vec3(1.06,.95,.89),.44); diffuseColor.rgb*=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.58,.42,smoothstep(.02,.0,abs(vB.x)-.02)),.28,uWet)+(sp2-.5)*.16+uS.z*.09;')
      .replace('#include <normal_fragment_maps>', '{ vec3 N0=normalize(vNormal); frame(-vViewPosition,vMapUv,N0); vec3 nn=texture2D(tN,vMapUv).xyz*2.-1.; nn.xy+=vec2(vn(vMapUv*900.)-.5,vn(vMapUv*900.+31.)-.5)*.18; normal=normalize(N0+gT*nn.x*.95+gB*nn.y*.95); }');
  };
  m.customProgramCacheKey = () => 'piel'; m.userData.u = u; applyCSM(m); return m;
}
function detailMaterial(hairC, browC) {
  const m = new THREE.MeshStandardMaterial({ map: SKIN.detalles, roughness: 0.45, metalness: 0, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide });
  const u = { uHairC: { value: new THREE.Color(hairC) }, uBrowC: { value: new THREE.Color(browC) }, uWet: U.uWetV };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vK; uniform vec3 uHairC,uBrowC; uniform float uWet; ${VN}`)
      .replace('#include <map_fragment>', `vec4 S=texture2D(map,vMapUv); vec2 dx=dFdx(vMapUv)*4096.,dy=dFdy(vMapUv)*4096.; float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float eye=step(vK,.5), hair=step(2.5,vK);
        float l=S.r; vec3 hc=uHairC*(.3+l*l*4.2); if(eye>.5){ float lum=dot(S.rgb,vec3(.33)); diffuseColor=vec4(S.rgb*mix(vec3(.88),vec3(.78,.72,.68),step(.45,lum)),1.); } else if(vK<1.5) diffuseColor=vec4(vec3(.012),S.a); else diffuseColor=vec4(hair>.5?hc:uBrowC*(.3+l*1.4),S.a); if(eye<.5) diffuseColor.a=clamp(S.a*(1.+mip*.3)*(hair>.5?1.15:1.),0.,1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=eye>.5?.04:mix(.84-.12*l,.38,uWet);')
      .replace('#include <normal_fragment_maps>', 'if(eye<.5){ vec3 N0=normalize(vNormal); vec2 lg=vec2(dFdx(l),dFdy(l)); normal=normalize(N0-vec3(lg,0.)*(hair>.5?2.3:.65)); }');
  };
  m.customProgramCacheKey = () => 'detalle'; m.userData.u = u; applyCSM(m); return m;
}
let clothM = null;
function clothMaterial() {
  if (clothM) return clothM; const m = (clothM = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, vertexColors: true, side: THREE.DoubleSide }));
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWet: U.uWetV, tLC: { value: TEX.lana.map }, tLN: { value: TEX.lana.normalMap }, tIN: { value: TEX.lino.normalMap }, tCC: { value: TEX.cuero.map }, tCN: { value: TEX.cuero.normalMap }, tMC: { value: TEX.malla.map }, tMN: { value: TEX.malla.normalMap }, tHC: { value: TEX.hierro.map }, tHA: { value: TEX.hierro.arm } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aF; attribute float aX; varying float vX; varying float vF; varying vec3 vB; varying vec3 vBn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=aF; vX=aX; vB=position; vBn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vF; varying float vX; varying vec3 vB; varying vec3 vBn; uniform float uWet; uniform sampler2D tLC,tLN,tIN,tCC,tCN,tMC,tMN,tHC,tHA; ${VN}
      vec3 gGU,gGV,gT,gB; void frame2(vec3 P, vec2 s0, vec2 s1, vec3 N){ vec3 q0=dFdx(P),q1=dFdy(P); vec3 a=cross(q1,N),b=cross(N,q0); gT=normalize((a*s0.x+b*s1.x)*sign(dot(q0,a))+1e-9); gB=normalize((a*s0.y+b*s1.y)*sign(dot(q0,a))+1e-9); }
      float fold(vec2 q){ return vn(vec2(q.x*14.+vn(q*4.5)*2.2,q.y*3.8))*.62+vn(vec2(q.x*29.+q.y*10.,q.y*9.))*.38; }`)
      .replace('#include <color_fragment>', `
        if(vX<0.) discard;
        vec3 bw=abs(vBn), dX=dFdx(vB), dY=dFdy(vB); vec2 q,g0,g1; if(bw.x>bw.y&&bw.x>bw.z){ q=vB.zy; g0=dX.zy; g1=dY.zy; } else if(bw.y>bw.z){ q=vB.xz; g0=dX.xz; g1=dY.xz; } else { q=vB.xy; g0=dX.xy; g1=dY.xy; }
        float F=floor(vF+.5); vec3 col=vColor.rgb, tn=vec3(0.,0.,1.); float rg=.9, mt=0., fo=0.; frame2(-vViewPosition,g0,g1,normalize(vNormal)); float n1=vn(vB.xy*6.+vB.z*5.), n2=vn(vB.zy*23.+vB.x*17.), micro=vn(q*180.); float nv=abs(dot(normalize(vNormal),normalize(vViewPosition)));
        if(F<1.5){ float k=F<.5?4.6:5.6; float e=.005; float h0=fold(q),hx=fold(q+vec2(e,0.)),hy=fold(q+vec2(0.,e)); fo=h0; float am=.065; tn=textureGrad(tLN,q*k,g0*k,g1*k).xyz*2.-1.; if(F>.5) tn=textureGrad(tIN,q*k,g0*k,g1*k).xyz*2.-1.; tn.xy*=F<.5?2.1:1.35; tn.xy-=vec2(hx-h0,hy-h0)/e*am; float w=textureGrad(tLC,q*k,g0*k,g1*k).a; col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,.72); col=min(col,vec3(.68,.65,.6))*.94; col*=(.46+.92*h0)*mix(.64,1.22,w)*(.78+.42*n1)*(.92+.16*micro); col=mix(col,col*vec3(.72,.66,.56),smoothstep(.45,.8,vn(vB.xy*3.3+vB.z*4.1)*.7+n2*.3)*.55); float fuzz=pow(1.-nv,2.6); col+=col*fuzz*(F<.5?.52:.24)+vec3(.025,.022,.018)*fuzz; rg=mix(.95,.82,fuzz);
          float mud=smoothstep(.62,.05,vB.y)*(.35+.65*n1)*smoothstep(.25,.7,n2+.35*(1.-vB.y)); col=mix(col,vec3(.105,.078,.05),mud*.65); }
        else if(F<2.5){ float k=2.8; tn=textureGrad(tCN,q*k,g0*k,g1*k).xyz*2.-1.; tn.xy*=1.65; vec3 lc=textureGrad(tCC,q*k,g0*k,g1*k).rgb; col*=(.55+dot(lc,vec3(5.5,3.,0.)))*(.7+.6*n1); rg=.46+.32*n2; float mud=smoothstep(.2,.0,vB.y)*(.4+.6*n2); col=mix(col,vec3(.11,.082,.055),mud*.7); rg=mix(rg,.95,mud); }
        else if(F<3.5){ float k=5.5; vec4 mc=textureGrad(tMC,q*k,g0*k,g1*k); tn=textureGrad(tMN,q*k,g0*k,g1*k).xyz*2.-1.; float far=smoothstep(.0012,.004,length(g0)+length(g1)); col*=mix(mc.rgb,vec3(.28,.275,.27),far); tn.xy*=1.-far*.65; float hh=mc.a*1.7-.7; col*=mix(.35+.85*hh,1.,far); mt=mix(smoothstep(.12,.48,hh),.76,far); rg=.36+.14*n1; }
        else { float k=3.2; vec3 hc=textureGrad(tHC,q*k,g0*k,g1*k).rgb, ha=textureGrad(tHA,q*k,g0*k,g1*k).rgb; col*=F<4.5?hc*1.2:vec3(1.08,1.02,.88); mt=F<4.5?ha.b:.96; rg=F<4.5?ha.g*.88:.26+.18*n1; tn.xy+=vec2(n2-.5,n1-.5)*.14; }
        diffuseColor.rgb*=col*(1.-uWet*.35); rg=mix(rg,rg*.55,uWet);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rg;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mt;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(gT*tn.x*faceDirection+gB*tn.y*faceDirection+normal*max(tn.z,.25));');
  };
  m.customProgramCacheKey = () => 'tela'; applyCSM(m); return m;
}
let furM = null;
function furMaterial() {
  if (furM) return furM; const m = (furM = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, side: THREE.DoubleSide, vertexColors: true, alphaTest: 0.5 }));
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; varying vec4 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vS; ${VN}`).replace('#include <color_fragment>', `vec2 q=vS.xy*2300.; q+=vec2(vn(vS.xy*160.),vn(vS.xy*160.+9.))*vS.z*7.; vec2 ce=floor(q), f=fract(q)-.5; float r=h2(ce), r2=h2(ce+71.); f+=vec2(r-.5,r2-.5)*.4; float ok=step(r2,vS.w*1.15)*step(vS.z,.35+r*.7)*step(length(f),.6*(1.-vS.z*.6)); diffuseColor.rgb*=vColor.rgb*(.55+2.1*vS.z*vS.z)*(.5+1.1*r)*(.7+.6*vn(vS.xy*60.)); diffuseColor.rgb=min(diffuseColor.rgb,vec3(.6)); diffuseColor.a=vS.z<.02?0.:ok;`);
  };
  m.customProgramCacheKey = () => 'barba'; applyCSM(m); return m;
}

/* ---------- acumulador de prendas ---------- */
class Cloth {
  constructor(P) { this.P = P; this.p = []; this.n = []; this.c = []; this.f = []; this.x = []; this.si = []; this.sw = []; this.ix = []; }
  /** Añade una malla ya pesada. keep(i) filtra vértices; col(i) color; push(i) desplaza por la normal. */
  mesh(t, { col, fab = 0, push = null, keep = null, f = null, cut = null }) {
    const map = new Int32Array(t.n).fill(-1), base = this.p.length / 3; let k = 0;
    const use = (i) => { if (map[i] < 0) { map[i] = base + k++; const d = push ? push(i) : 0; for (let a = 0; a < 3; a++) { this.p.push(t.p[i * 3 + a] + t.nn[i * 3 + a] * d); this.n.push(t.nn[i * 3 + a]); } this.c.push(...col(i)); this.f.push(f ? f(i) : fab); this.x.push(cut ? cut(i) : 1); for (let a = 0; a < 4; a++) { this.si.push(t.si[i * 4 + a]); this.sw.push(t.sw[i * 4 + a]); } } return map[i]; };
    for (let i = 0; i < t.ix.length; i += 3) { const a = t.ix[i], b = t.ix[i + 1], c = t.ix[i + 2]; if (keep && !(keep(a) && keep(b) && keep(c))) continue; this.ix.push(use(a), use(b), use(c)); }
  }
  /** Rejilla nu×nv. fn(i,j) -> [x,y,z]; w(i,j,p) -> [[hueso,peso],…]; closed une las columnas. */
  grid(nu, nv, fn, w, { col, fab = 0, closed = true, flip = false }) {
    const base = this.p.length / 3, P = [], W = closed ? nv : nv + 1, N = []; for (let i = 0; i <= nu; i++) for (let j = 0; j < W; j++) P.push(fn(i, j));
    const at = (i, j) => P[Math.max(0, Math.min(nu, i)) * W + (closed ? (j + W) % W : Math.max(0, Math.min(nv, j)))], s = flip ? -1 : 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j < W; j++) { const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let n = [(u[1] * v[2] - u[2] * v[1]) * s, (u[2] * v[0] - u[0] * v[2]) * s, (u[0] * v[1] - u[1] * v[0]) * s]; const l = Math.hypot(...n); N.push(l > 1e-7 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 1, 0]); }
    for (let i = 0; i <= nu; i++) for (let j = 0; j < W; j++) { const k = i * W + j, p = P[k]; this.p.push(...p); this.n.push(...N[k]); this.c.push(...(typeof col === 'function' ? col(i, j, p) : col)); this.f.push(typeof fab === 'function' ? fab(i, j) : fab); this.x.push(1); this.weights(w(i, j, p)); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * W + j, b = base + i * W + ((j + 1) % W), c = a + W, d = b + W; if (flip) this.ix.push(a, b, c, b, d, c); else this.ix.push(a, c, b, b, c, d); }
  }
  weights(l) { l = l.filter((q) => q[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = l.reduce((a, b) => a + b[1], 0); let left = 255; for (let k = 0; k < 4; k++) { const v = k < l.length ? (k === l.length - 1 ? left : Math.round((l[k][1] / s) * 255)) : 0; left -= v; this.si.push(k < l.length ? BI[l[k][0]] : 0); this.sw.push(v); } }
  /** Copia los pesos del vértice de túnica más cercano. */
  near(p) { const t = (this.P._t ??= this.P.tunic(1)); let b = 0, bd = 1e9; for (let i = 0; i < t.n; i++) { const d = (t.p[i * 3] - p[0]) ** 2 + (t.p[i * 3 + 1] - p[1]) ** 2 + (t.p[i * 3 + 2] - p[2]) ** 2; if (d < bd) { bd = d; b = i; } } const o = []; for (let k = 0; k < 4; k++) if (t.sw[b * 4 + k]) o.push([BONE[t.si[b * 4 + k]], t.sw[b * 4 + k] / 255]); return o; }
  build() { const g = geometry(new Float32Array(this.p), new Float32Array(this.n), new Uint8Array(this.si), new Uint8Array(this.sw), this.p.length / 3 > 65535 ? new Uint32Array(this.ix) : new Uint16Array(this.ix)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(this.f, 1)); g.setAttribute('aX', new THREE.Float32BufferAttribute(this.x, 1)); return g; }
}
const BONE = Object.keys(BI);

/** Genera toda la ropa de un personaje. lod 0 = detalle, 1 = lejos. */
function dress(P, o, lod) {
  const C = new Cloth(P), S = P.e.shead, j = P.j, t = P.tunic(lod), r = makeRng(o.seed ?? 1), fem = P.sex === 'f', main = rgb(o.tunic ?? 0x7a6a4a), sl = rgb(o.sleeves ?? o.tunic ?? 0x7a6a4a), trim = o.trim && rgb(o.trim), fMain = o.mail ? 1 : o.lino ? 1 : 0, armor = o.mail;
  const armW = (i) => { let a = 0, f = 0; for (let k = 0; k < 4; k++) { const b = BONE[t.si[i * 4 + k]], w = t.sw[i * 4 + k] / 255; if (/^arm|^fore|^hand/.test(b)) a += w; if (/^fore|^hand/.test(b)) f += w; } return [a, f]; };
  const aw = Array.from({ length: t.n }, (_, i) => armW(i)), legY = j.legL[1], knee = j.shinL[1], beltY = j.spine[1] + 0.015 * S, handD = (i) => { const x = t.p[i * 3], h = x > 0 ? j.handL : j.handR; return Math.hypot(x - h[0], t.p[i * 3 + 1] - h[1], t.p[i * 3 + 2] - h[2]); };
  const base = armor ? rgb(o.gamb ?? 0x8a7a5c) : main, fat = o.puff ?? 0;
  // túnica
  C.mesh(t, { fab: fMain, keep: (i) => t.p[i * 3 + 1] > legY - 0.16, push: (i) => fat + (aw[i][0] > 0.5 ? (o.wide ? 0.006 : 0) : 0), col: () => (armor ? base : sl) });
  // cuerpo sobre las mangas y orillas de color: recortes suaves dentro del triángulo
  if (!armor && o.sleeves !== undefined) C.mesh(t, { fab: fMain, keep: (i) => t.p[i * 3 + 1] > legY - 0.16 && aw[i][0] < 0.97, cut: (i) => (o.vest ? 0.34 : 0.6) - aw[i][0], push: () => fat + 0.0045, col: () => main });
  if (trim && !armor) { C.mesh(t, { fab: fMain, keep: (i) => t.p[i * 3 + 1] > j.neck[1] - 0.11 && aw[i][0] < 0.6, cut: (i) => t.p[i * 3 + 1] - (j.neck[1] - 0.045), push: () => fat + 0.006, col: () => trim }); C.mesh(t, { fab: fMain, keep: (i) => aw[i][1] > 0.4 && handD(i) < 0.12, cut: (i) => 0.055 - handD(i), push: () => fat + 0.004, col: () => trim }); }
  // camisa de lino que asoma en cuello
  // cota de malla
  if (armor) C.mesh(t, { fab: 3, keep: (i) => t.p[i * 3 + 1] > legY - 0.1, cut: (i) => (aw[i][1] < 0.3 ? 1 : handD(i) - (o.mail === 'larga' ? 0.06 : 0.16)), push: () => 0.012 + fat, col: () => [1, 1, 1] });
  // faldón
  const [SR, SC] = P.skirtN, sk = P.skirt, colY = Array.from({ length: SC }, (_, c) => Array.from({ length: SR }, (_, q) => [sk[(q * SC + c) * 3], sk[(q * SC + c) * 3 + 1], sk[(q * SC + c) * 3 + 2]]));
  const skAt = (y, c) => { const c0 = Math.floor(c) % SC, c1 = (c0 + 1) % SC, f = c - Math.floor(c), one = (k) => { const l = colY[k]; let q = 0; while (q < SR - 2 && l[q + 1][1] > y) q++; const a = l[q], b = l[q + 1], u = clamp((a[1] - y) / (a[1] - b[1] || 1), 0, 1.3); return [lerp(a[0], b[0], u), lerp(a[2], b[2], u)]; }, A = one(c0), B = one(c1); return [lerp(A[0], B[0], f), lerp(A[1], B[1], f)]; };
  const legWeights = (x, y) => { const k = smooth(legY + 0.05, legY - 0.26, y) * 0.86, kn = smooth(knee + 0.08, knee - 0.28, y) * 0.6, s = clamp(0.5 + x / 0.2), out = [['hips', 1 - k]]; for (const [side, w] of [['L', s], ['R', 1 - s]]) out.push(['leg' + side, k * w * (1 - kn)], ['shin' + side, k * w * kn]); return out; };
  const skirt = (y0, y1, off, flare, fold, col, fab, seed) => {
    const nv = lod ? 24 : 72, nu = lod ? 6 : 16, sd = seed * 13.7;
    C.grid(nu, nv, (i, c) => { const u = i / nu, y = lerp(y0, y1, u), cc = (c / nv) * SC, [x0, z0] = skAt(y, cc), a = Math.atan2(x0, z0 + 0.0), rt = y > j.hips[1] - 0.07 ? radius(P, y, a) : null; let rr = Math.hypot(x0, z0 - 0.02), dx = x0 / rr, dz = (z0 - 0.02) / rr; if (rt && rt.r > 0) { const need = Math.hypot(dx * rt.r, rt.z - 0.02 + dz * rt.r); rr = Math.max(rr, need * smooth(j.hips[1] - 0.09, j.hips[1] + 0.02, y)); } const fd = (Math.sin(a * 9 + sd + vnoise(a * 2 + 9, seed, 3) * 5) * 0.6 + Math.sin(a * 17 + sd * 2 + u * 1.5) * 0.4) * fold * smooth(0.05, 0.7, u); rr += off + flare * u * u + flare * 0.35 * u + fd; const yy = y - (i === nu ? 0.006 * Math.sin(a * 5 + sd) : 0); return [dx * rr, yy, 0.02 + dz * rr]; },
      (i, c, p) => (p[1] > j.hips[1] ? C.near(p) : legWeights(p[0], p[1])), { col: (i) => (trim && fab !== 3 && i >= nu - (lod ? 0 : 1) ? trim : col), fab, flip: true });
  };
  const hem = (o.len ?? (o.robe ? 0.09 : fem ? 0.1 : 0.55)) * S;
  if (armor) { skirt(beltY, hem - 0.05 * S, 0.004, 0.05, 0.012, main, 0, 2); skirt(beltY + 0.01, (o.mail === 'larga' ? knee + 0.08 : legY - 0.2) * 1, 0.016, 0.05, 0.007, [1, 1, 1], 3, 1); }
  else skirt(beltY + 0.005, hem, 0.007 + fat, o.robe || fem ? 0.055 : 0.07, o.robe || fem ? 0.017 : 0.014, main, fMain, r() * 9);
  if (o.surcoat) { const sc = rgb(o.surcoat); C.mesh(t, { fab: 0, keep: (i) => t.p[i * 3 + 1] > legY - 0.1 && aw[i][0] < 0.5, push: () => 0.022, col: () => sc }); skirt(beltY + 0.01, knee + 0.02, 0.026, 0.07, 0.014, sc, 0, 5); }
  // calzas y zapatos
  const L = P.legs(), pn = rgb(o.pants ?? 0x4a4236), bt = rgb(o.boots ?? 0x5a3a24), bh = (o.bootH ?? 0.17) * S, wrap = o.wraps && rgb(o.wraps);
  C.mesh(L, { keep: (i) => L.p[i * 3 + 1] < hem + 0.16 || !fem, col: (i) => { const y = L.p[i * 3 + 1]; return y < bh ? bt : wrap && y < knee - 0.03 && Math.floor((y + L.p[i * 3] * 0.35) * 30) % 2 === 0 ? wrap : pn; }, f: (i) => (L.p[i * 3 + 1] < bh ? 2 : 0), push: (i) => (L.p[i * 3 + 1] < bh ? 0.007 : o.baggy ? 0.03 * smooth(0.12, 0.3, L.p[i * 3 + 1]) * smooth(0.75, 0.4, L.p[i * 3 + 1]) : 0.003) });
  if (!lod) for (const s of ['L', 'R']) { // vuelta de la bota
    const sh = j['shin' + s], ft = j['foot' + s], y = bh, u = clamp((y - ft[1]) / (sh[1] - ft[1]), 0, 1), cx = lerp(ft[0], sh[0], u), cz = lerp(ft[2], sh[2], u) - 0.012, rr = (0.043 + u * 0.03) * S; C.grid(3, 12, (i, k) => { const a = (k / 12) * 6.283, q = rr + [0, 0.008, 0.008, 0][i]; return [cx + Math.sin(a) * q, y + [-0.012, -0.008, 0.014, 0.016][i], cz + Math.cos(a) * q * 1.12]; }, () => [['shin' + s, 1]], { col: bt, fab: 2, flip: true }); }
  // cinto, bolsa y vaina
  if (!o.noBelt) {
    const bc = rgb(o.belt ?? 0x4a2e1c), nv = lod ? 16 : 40, hB = 0.021, ring = (i, k, y, e) => { const a = (k / nv) * 6.283, q = radius(P, y, a), out = (armor ? 0.03 : 0.013) + fat + (o.surcoat ? 0.024 : 0) + e; return [Math.sin(a) * (q.r + out), y, q.z + Math.cos(a) * (q.r + out)]; };
    C.grid(3, nv, (i, k) => ring(i, k, beltY + [-hB, -hB * 0.9, hB * 0.9, hB][i] + Math.sin((k / nv) * 6.283 * 3) * 0.002, [-0.006, 0.004, 0.004, -0.006][i]), (i, k, p) => C.near(p), { col: bc, fab: o.sash ? 0 : 2, flip: false });
    if (!lod) {
      const f = radius(P, beltY, 0), z = f.z + f.r + (armor ? 0.036 : 0.019) + fat + (o.surcoat ? 0.024 : 0), wb = C.near([0, beltY, z]);
      if (!o.sash) C.grid(4, 16, (i, k) => { const a = (k / 16) * 6.283, b = (i / 4) * 6.283, R = 0.022 + Math.cos(b) * 0.0035; return [Math.cos(a) * R + 0.008, beltY + Math.sin(a) * R * 1.1, z + Math.sin(b) * 0.0035]; }, () => wb, { col: rgb(0xa88848), fab: 5 });
      C.grid(6, 2, (i, k) => [0.03 + (k - 1) * 0.014 + i * 0.002, beltY - i * 0.032, z - 0.002 + Math.sin(i * 0.5) * 0.004 + i * 0.0025], () => wb, { col: bc, fab: o.sash ? 0 : 2, closed: false });
      const bag = (ang, w, h, d, color, bones) => { const q = radius(P, beltY - 0.05, ang), R = q.r + (armor ? 0.045 : 0.03) + d * 0.6 + fat; const cx = Math.sin(ang) * R, cz = q.z + Math.cos(ang) * R; C.grid(8, 14, (i, k) => { const u = i / 8, a = (k / 14) * 6.283, s = Math.pow(Math.sin(Math.min(1, u * 1.02) * Math.PI * 0.93 + 0.12), 0.6) * (0.75 + 0.35 * u); return [cx + Math.sin(a) * w * s, beltY - 0.005 - u * h, cz + Math.cos(a) * d * s]; }, () => bones, { col: rgb(color), fab: 2, flip: false }); };
      if (o.purse !== false) bag(-0.75, 0.042, 0.105, 0.026, 0x6b4426, [['hips', 0.7], ['legR', 0.3]]);
      if (o.knife) { const q = radius(P, beltY, 0.9), R = q.r + (armor ? 0.05 : 0.035), cx = Math.sin(0.9) * R, cz = q.z + Math.cos(0.9) * R; C.grid(6, 8, (i, k) => { const a = (k / 8) * 6.283, u = i / 6, w = [0.004, 0.016, 0.015, 0.013, 0.011, 0.008, 0.002][i]; return [cx + Math.sin(a) * w + u * 0.02, beltY + 0.03 - u * 0.24, cz + Math.cos(a) * w * 0.55 - u * 0.03]; }, () => [['hips', 0.7], ['legL', 0.3]], { col: rgb(0x3c2415), fab: 2 }); }
    }
  }
  // mangas anchas de hábito
  if (o.wide) for (const s of ['L', 'R']) { const a = new THREE.Vector3(...j['fore' + s]), b = new THREE.Vector3(...j['hand' + s]), d = b.clone().sub(a), l = d.length(); d.normalize(); const x = new THREE.Vector3(1, 0, 0).cross(d).normalize(), z = d.clone().cross(x), nu = lod ? 4 : 9, nv = lod ? 10 : 26; C.grid(nu, nv, (i, k) => { const u = i / nu, q = (k / nv) * 6.283, R = 0.056 + u * u * 0.055 + Math.sin(q * 5 + u * 3) * 0.006 * u, v = a.clone().addScaledVector(d, -0.03 + u * (l + 0.015)).addScaledVector(x, Math.cos(q) * R).addScaledVector(z, Math.sin(q) * R); v.y -= u * u * 0.03; return v.toArray(); }, (i) => [['fore' + s, smooth(-0.2, 0.25, i / nu)], ['arm' + s, 1 - smooth(-0.2, 0.25, i / nu)]], { col: sl, fab: fMain, flip: true }); }
  if (o.apron) { const ac = rgb(o.apron), nv = 14, nu = 14; C.grid(nu, nv, (i, k) => { const u = i / nu, y = lerp(o.bib ? j.chest[1] + 0.13 : beltY + 0.01, hem + (fem ? 0.22 : 0.1), u), a = (k / nv - 0.5) * (y > beltY ? 1.1 : 1.75); if (y > beltY - 0.02) { const q = radius(P, y, a); return [Math.sin(a) * (q.r + 0.018), y, q.z + Math.cos(a) * (q.r + 0.018)]; } const c = ((a + Math.PI) / 6.283) * SC, [x0, z0] = skAt(y, c), rr = Math.hypot(x0, z0 - 0.02), uu = clamp((beltY - y) / (beltY - hem)); const e = 0.028 + 0.075 * uu * uu + 0.025 * uu + Math.sin(a * 11) * 0.007 * uu; const k0 = (rr + e) / rr; return [x0 * k0, y, 0.02 + (z0 - 0.02) * k0]; }, (i, k, p) => (p[1] > j.hips[1] ? C.near(p) : legWeights(p[0], p[1])), { col: ac, fab: o.apron2 === 'cuero' ? 2 : 1, closed: false, flip: true }); }
  headgear(C, P, o, lod, t, aw);
  if (o.cloak) cloak(C, P, o, lod, t);
  return C.build();
}

function cloak(C, P, o, lod, t) {
  const j = P.j, S = P.e.shead, col = rgb(o.cloak), nu = lod ? 8 : 22, nv = lod ? 16 : 44, y1 = (o.cloakLen ?? 0.32) * S, legY = j.legL[1];
  const yn = j.neck[1], zn = j.neck[2] - 0.01, out = 0.02 + (o.mail ? 0.015 : 0) + (o.hood ? 0.014 : 0) + (o.coif === 'malla' || o.helmet === 'yelmo' ? 0.017 : 0), open = (y) => 0.42 + smooth(yn - 0.02, yn - 0.26, y) * 0.75;
  C.mesh(t, { fab: 0, keep: (i) => t.p[i * 3 + 1] > yn - 0.33, cut: (i) => Math.min((Math.abs(Math.atan2(t.p[i * 3], t.p[i * 3 + 2] - zn)) - open(t.p[i * 3 + 1])) * 0.1, t.p[i * 3 + 1] - (yn - 0.29)), push: (i) => out + smooth(yn - 0.1, yn - 0.3, t.p[i * 3 + 1]) * 0.022, col: () => col });
  C.grid(nu, nv, (i, k) => {
    const u = i / nu, v = k / nv - 0.5, y = lerp(yn - 0.15, y1, u), a = Math.PI + v * lerp(3.3, 3.5, u), dr = smooth(0, 1, u), q = radius(P, y, a), side = Math.abs(Math.sin(a));
    const R = (y > legY ? Math.max(q.r, 0.12) + out + 0.012 : 0.19) + side * 0.045 + dr * 0.1 + (Math.sin(a * 10 + 1) * 0.6 + Math.sin(a * 21 + u) * 0.4) * 0.02 * smooth(0, 0.6, u); const R2 = y > legY ? R : lerp(0.215 + side * 0.05, R + 0.03, 0.6);
    return [Math.sin(a) * R2, y, lerp(q.z ?? -0.01, -0.012, dr) + Math.cos(a) * R2 * 0.86];
  }, (i, k, p) => { const y = p[1], l = smooth(legY, 0.3, y) * 0.35, h = smooth(j.chest[1], legY, y); return [['chest', 1 - h], ['hips', h * (1 - l)], [p[0] > 0 ? 'legL' : 'legR', h * l]]; }, { col, fab: 0, closed: false });
  if (!lod) for (const s of [1, -1]) C.grid(4, 12, (i, k) => { const a = (k / 12) * 6.283, b = (i / 4) * Math.PI * 0.5; return [s * 0.062 + Math.cos(a) * 0.021 * Math.cos(b), j.neck[1] - 0.045 * S + Math.sin(a) * 0.021 * Math.cos(b), j.neck[2] + 0.088 + Math.sin(b) * 0.008 + (o.mail ? 0.016 : 0)]; }, () => [['chest', 1]], { col: rgb(0xb08c48), fab: 5 });
}

function headgear(C, P, o, lod, t, aw) {
  const [hw, topY, zf, zb, eyeY, chinY] = P.head, S = P.e.shead, j = P.j, zc = (zf + zb) / 2 - 0.004, cy = eyeY + 0.012, W = () => [['head', 1]], nV = lod ? 14 : 34, H = o.helmet || o.hat;
  /** Capucha/almófar: elipsoide con hueco para la cara. */
  const coif = (col, fab, off, open, peak = 0) => {
    const a = hw + off, up = topY - cy + off, dn = cy - chinY + off * 0.9, b = (zf - zb) / 2 + off, nu = lod ? 6 : 14;
    C.grid(nu, nV, (i, k) => { const th = (k / nV) * 6.283, ps = lerp(open, Math.PI, i / nu), s = Math.sin(ps), c = Math.sin(th), u = i / nu; const wr = fab === 3 ? 0 : (vnoise(th * 3 + 5, u * 5, 3) - 0.5) * 0.012; let y = c > 0 ? up * c : dn * c, x = a * Math.cos(th) * (c < 0 ? 1 + 0.05 * c : 1); const pk = peak * Math.pow(u, 3) * (0.4 + 0.6 * Math.max(0, c)); return [x * s * (1 + wr * 6), cy + y * s * (1 + wr * 6) + pk * 0.55 - (c < -0.2 ? smooth(0.2, 0.9, u) * 0.02 : 0), zc + b * Math.cos(ps) * (ps < 1.57 ? 0.9 : 1) - pk]; }, (i, k, p) => [['head', smooth(chinY - 0.01, chinY + 0.05, p[1])], ['neck', 1 - smooth(chinY - 0.01, chinY + 0.05, p[1])]], { col, fab, flip: true });
  };
  /** Gola que cubre cuello y hombros. */
  const gorget = (col, fab, off, drop) => {
    const y1 = j.neck[1], rings = [[chinY + 0.045, hw * 0.98 + off, (zf - zb) / 2 * 0.86 + off, zc - 0.012], [chinY + 0.005, hw * 0.88 + off, 0.074 * S + off, zc - 0.016], [y1 + 0.03, 0.07 * S + off, 0.074 * S + off, j.neck[2] + 0.012], [y1 - 0.012, 0.086 * S + off, 0.082 * S + off, j.neck[2] + 0.004], [y1 - 0.045, 0.125 * S + off, 0.096 * S + off, j.neck[2] - 0.004]]; const nu = (lod ? 1 : 3) * (rings.length - 1);
    C.grid(nu, nV, (i, k) => { const f = (i / nu) * (rings.length - 1), q = Math.min(rings.length - 2, Math.floor(f)), u = f - q, A = rings[q], B = rings[q + 1], a = (k / nV) * 6.283, L = (n) => lerp(A[n], B[n], u * u * (3 - 2 * u)), w = 1 + (fab === 3 ? 0 : Math.sin(a * 3 + i) * 0.035); return [Math.sin(a) * L(1) * w, L(0) + Math.sin(a * 2 + 1) * 0.004, L(3) + Math.cos(a) * L(2) * w]; }, (i, k, p) => { const h = smooth(chinY - 0.03, chinY + 0.04, p[1]), c = smooth(y1 + 0.04, y1 - 0.03, p[1]); return [['head', h], ['neck', (1 - h) * (1 - c)], ['chest', c]]; }, { col, fab, flip: false });
    C.mesh(t, { fab, keep: (i) => t.p[i * 3 + 1] > y1 - drop - 0.06, cut: (i) => t.p[i * 3 + 1] - (y1 - drop) - Math.abs(Math.sin(t.p[i * 3] * 40)) * 0.004 - Math.max(0, Math.abs(t.p[i * 3]) - 0.12) * 0.25, push: () => off + 0.014 + (o.mail ? 0.014 : 0) + (o.surcoat ? 0.014 : 0), col: () => col });
  };
  const band = (y, a, b, z, h, th, col, fab, tilt = 0) => C.grid(4, nV, (i, k) => { const q = (k / nV) * 6.283, [dy, dr] = [[-h, 0], [-h, th], [h, th], [h, 0], [-h, 0]][i], r = dr; return [Math.sin(q) * (a + r), y + dy + Math.cos(q) * tilt, z + Math.cos(q) * (b + r)]; }, W, { col, fab, flip: false });
  /** Vueltas de tela de un turbante. */
  const turban = (col, y0, n, fat) => { const rr = makeRng((o.seed ?? 1) * 7 + 3); for (let q = 0; q < n; q++) { const y = y0 + q * 0.0125 * S, til = (q % 2 ? 1 : -1) * (n > 2 ? 0.027 - q * 0.0028 : 0.008) + rr.range(-0.004, 0.004), k0 = 1.02 - Math.pow(q / n, 2) * 0.26, tr = fat * rr.range(0.88, 1.12), ph = rr() * 6; C.grid(lod ? 5 : 9, nV, (i, k) => { const a = (k / nV) * 6.283, b = (i / (lod ? 5 : 9)) * 6.283, w = 1 + 0.14 * Math.sin(a * 4 + ph) + 0.07 * Math.sin(b * 4 + a * 9 + ph), R = tr * w; return [Math.sin(a) * (hw * k0 + 0.012 + Math.cos(b) * R), y + Math.sin(a) * til + Math.cos(a) * 0.01 - Math.pow(Math.abs(Math.sin(a)), 6) * 0.006 + Math.sin(b) * R * 0.92, zc + Math.cos(a) * ((zf - zb) / 2 * k0 + 0.012 + Math.cos(b) * R)]; }, W, { col: () => col, fab: 1, flip: false }); } };
  const dome = (y0, h, off, col, fab, pw = 0.5, ridge = 0) => C.grid(lod ? 5 : 12, nV, (i, k) => { const u = i / (lod ? 5 : 12), a = (k / nV) * 6.283, s = Math.pow(Math.max(0, 1 - Math.pow(u, 1 / pw)), pw), rg = 1 + ridge * Math.pow(Math.abs(Math.cos(a * 2)), 24) * (1 - u); return [Math.sin(a) * (hw + off) * s * rg, y0 + u * h, zc + Math.cos(a) * ((zf - zb) / 2 + off) * s * rg]; }, W, { col, fab, flip: true });
  const steel = [1, 1, 1], brass = rgb(0xb08c48), brow = eyeY + 0.048 * S;
  if (o.hood) { const c = rgb(o.hood); coif(c, 0, 0.02, 0.98, 0.07); gorget(c, 0, 0.012, 0.13); }
  if (o.coif) { const m = o.coif === 'malla'; coif(m ? steel : rgb(o.coif), m ? 3 : 1, m ? 0.011 : 0.007, m ? 0.93 : 1.05); if (m) gorget(steel, 3, 0.012, 0.11); }
  if (H === 'nasal') { dome(brow, topY - brow + 0.045, 0.018, steel, 4, 0.62, 0.025); band(brow + 0.012, hw + 0.017, (zf - zb) / 2 + 0.017, zc, 0.015, 0.005, rgb(0xd8c8a0), 4); const z = zf + 0.022; C.grid(7, 6, (i, k) => { const u = i / 7, a = (k / 6) * 6.283; return [Math.cos(a) * lerp(0.011, 0.015, u), brow + 0.02 - u * 0.092 * S, z + 0.003 + Math.sin(a) * 0.0035 + Math.sin(u * 2.4) * 0.011]; }, W, { col: steel, fab: 4 }); }
  if (H === 'turbante') { dome(brow + 0.022, topY - brow + 0.012, 0.012, rgb(o.turban2 ?? 0x7a3a2c), 0, 0.5); turban(rgb(o.turban ?? 0xe0d8c4), brow + 0.006, 7, 0.0175); C.grid(8, 5, (i, k) => [hw * 0.55 + (k - 2) * 0.013, brow + 0.02 - i * 0.038, zb - 0.022 - Math.sin(i * 0.4) * 0.012], (i) => [['head', i < 4 ? 1 : 0.4], ['chest', i < 4 ? 0 : 0.6]], { col: rgb(o.turban ?? 0xe0d8c4), fab: 1, closed: false }); }
  if (H === 'yelmo') { dome(brow, topY - brow + 0.085, 0.017, steel, 4, 0.72, 0.02); band(brow + 0.012, hw + 0.016, (zf - zb) / 2 + 0.016, zc, 0.016, 0.005, brass, 5); gorget(steel, 3, 0.012, 0.09); turban(rgb(o.turban ?? 0xe0d8c4), brow + 0.03, 2, 0.019); }
  if (H === 'velo') { const c = rgb(o.veil ?? 0xe4dac4); coif(c, 1, 0.014, 0.99); gorget(c, 1, 0.01, 0.07); C.grid(lod ? 5 : 12, lod ? 12 : 28, (i, k) => { const nu = lod ? 5 : 12, nv = lod ? 12 : 28, u = i / nu, v = k / nv - 0.5, a = Math.PI + v * lerp(4.2, 2.7, u), R = 1 + u * 0.75 + Math.sin(a * 9) * 0.045 * u; const y = lerp(topY + 0.012, chinY - 0.15 * S, u); const s = u < 0.35 ? Math.sin(Math.acos(1 - u / 0.35) ) : 1; return [Math.sin(a) * (hw + 0.022) * R * Math.max(0.05, s), y, zc - 0.012 + Math.cos(a) * ((zf - zb) / 2 + 0.024) * Math.max(0.05, s) * (1 + u * 0.28)]; }, (i, k, p) => { const h = smooth(chinY - 0.03, chinY + 0.06, p[1]); return [['head', h], ['chest', 1 - h]]; }, { col: c, fab: 1, closed: false }); }
  if (H === 'gorro') { dome(brow + 0.012, topY - brow + 0.012, 0.012, rgb(o.hatC ?? 0x6b4a32), 0, 0.5); band(brow + 0.022, hw + 0.01, (zf - zb) / 2 + 0.01, zc, 0.014, 0.008, rgb(o.hatC ?? 0x6b4a32).map((x) => x * 0.8), 0, -0.006); }
  if (H === 'solideo') dome(topY - 0.045, 0.052, -0.018, rgb(o.hatC ?? 0x7c1f2a), 0, 0.5);
  if (H === 'mitra') { band(brow + 0.03, hw + 0.012, (zf - zb) / 2 + 0.01, zc, 0.02, 0.005, brass, 5); C.grid(10, nV, (i, k) => { const u = i / 10, a = (k / nV) * 6.283, hh = 0.04 + Math.pow(Math.abs(Math.cos(a)), 0.7) * 0.15; return [Math.sin(a) * (hw + 0.014) * (1 - u * 0.12), brow + 0.04 + u * hh, zc + Math.cos(a) * ((zf - zb) / 2 + 0.012) * lerp(1, 0.28, u * u)]; }, W, { col: (i, k) => (Math.abs(Math.sin((k / nV) * 6.283)) < 0.22 ? brass : rgb(0xe6dcc4)), fab: (i, k) => (Math.abs(Math.sin((k / nV) * 6.283)) < 0.22 ? 5 : 1), flip: true }); }
}

/** Barba por capas sobre la piel de la mandíbula. */
function beard(P, amount, color) {
  const [, , zf, , eyeY, chinY] = P.head, t = P.t0, p = P.p0, n = P.n0, mask = new Float32Array(t.n), lens = new Float32Array(t.n), lip = eyeY - 0.0675, hd = new Set([BI.head, BI.jaw, BI.neck]);
  for (let i = 0; i < t.n; i++) {
    if (!hd.has(t.si[i * 4])) continue; const x = Math.abs(p[i * 3]), y = p[i * 3 + 1], z = p[i * 3 + 2]; if (y > eyeY || y < chinY - 0.06 || x > 0.09) continue; const jl = lerp(eyeY - 0.012, eyeY - 0.054, smooth(zf - 0.085, zf - 0.035, z));
    let k = smooth(jl + 0.012, jl - 0.03, y) * smooth(chinY - 0.045, chinY - 0.012, y) * smooth(0.02, 0.045, z); k *= 1 - smooth(0.029, 0.021, x) * smooth(0.0125, 0.008, Math.abs(y - lip)) * smooth(zf - 0.05, zf - 0.035, z); if (y > eyeY - 0.05 && x < 0.03) k = 0;
    mask[i] = k * (0.45 + 0.6 * Math.sqrt(amount)); const chin = smooth(0.05, 0.012, x) * smooth(lip - 0.004, chinY + 0.012, y); lens[i] = 0.35 + chin * 0.85 - smooth(eyeY - 0.055, eyeY - 0.02, y) * 0.2;
  }
  const L = Math.round(8 + amount * 12), len = 0.004 + Math.pow(amount, 1.6) * 0.06, tri = []; for (let i = 0; i < t.ix.length; i += 3) if (mask[t.ix[i]] + mask[t.ix[i + 1]] + mask[t.ix[i + 2]] > 0.12) tri.push(t.ix[i], t.ix[i + 1], t.ix[i + 2]);
  const ids = [...new Set(tri)], mp = new Map(ids.map((v, i) => [v, i])), N = ids.length, Q = { p: [], n: [], s: [], si: [], sw: [], c: [], ix: [] }, c = rgb(color);
  for (let l = 0; l < L; l++) { const s = l / (L - 1); for (const i of ids) { const e = len * lens[i] * s, g = s * s * len * lens[i] * 0.75; Q.p.push(p[i * 3] * (1 - g * 2.2) + n[i * 3] * e * 0.8, p[i * 3 + 1] + n[i * 3 + 1] * e * 0.6 - g * (amount > 0.4 ? 1 : 0.4), p[i * 3 + 2] + n[i * 3 + 2] * e * 0.8 + 0.0006); Q.n.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); Q.s.push(t.uv[i * 2], t.uv[i * 2 + 1], s, mask[i]); for (let k = 0; k < 4; k++) { Q.si.push(t.si[i * 4 + k]); Q.sw.push(t.sw[i * 4 + k]); } Q.c.push(...c); } for (const v of tri) Q.ix.push(l * N + mp.get(v)); }
  const g = geometry(new Float32Array(Q.p), new Float32Array(Q.n), new Uint8Array(Q.si), new Uint8Array(Q.sw), N * L > 65535 ? new Uint32Array(Q.ix) : new Uint16Array(Q.ix)); g.setAttribute('aS', new THREE.Float32BufferAttribute(Q.s, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(Q.c, 3)); return g;
}

const DEF_SKIN = { nuno: 'joven', mezonzo: 'viejo', martino: 'viejo', ordono: 'maduro', lope: 'maduro', gonzalo: 'adulto', vimara: 'maduro', joven: 'joven', rudo: 'adulto', flaco: 'adulto', maduro: 'maduro', viejo: 'viejo', moro1: 'moreno', moro2: 'moreno', moro3: 'oscuro', caid: 'moreno', aldonza: 'mujer', tegra: 'mujer', xoana: 'vieja', elvira: 'moza', moza: 'moza', vieja: 'vieja' };
const SPH = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.35);

/**
 * Crea un personaje. Opciones: pre (fisonomía), hairC, bald, tonsure, beard 0..1, tunic, sleeves, pants, boots, bootH, belt, sash, trim, len, robe, wide, lino,
 * mail ('corta'|'larga'), gamb, surcoat, cloak, hood, coif, helmet ('nasal'|'yelmo'|'turbante'), hat ('velo'|'gorro'|'solideo'|'mitra'), apron, bib, knife, scale, seed
 */
export function makeBody(o, initLod = 0) {
  const P = preset(o.pre ?? 'joven'), { bones, skeleton: sk } = skeleton(P), root = new THREE.Group(), mesh = new THREE.Group(); root.add(mesh); mesh.add(bones.hips); mesh.updateMatrixWorld(true); const s = o.scale ?? 1; root.scale.setScalar(s);
  const covered = o.hood || o.coif || (o.helmet && o.helmet !== 'x') || ['velo', 'mitra'].includes(o.hat), hairC = o.hairC ?? 0x2e1d12, ident = new THREE.Matrix4(), [, , zf, zb, eyeY, chinY] = P.head;
  const add = (g, m) => { const q = new THREE.SkinnedMesh(g, m); q.boundingSphere = SPH; q.bind(sk, ident); q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; mesh.add(q); return q; };
  const skM = skinMaterial(SKIN[o.skin ?? DEF_SKIN[P.name]], { hairC, lines: [eyeY, chinY, zf, zb], scalp: o.bald ? 0.12 : covered && o.hat !== 'velo' ? 0.8 : 0.95, stub: o.beard ? 0.62 : P.sex === 'm' ? (o.shaven ? 0.1 : 0.38) : 0, dirt: o.dirt ?? 0.3 }), dM = detailMaterial(hairC, o.browC ?? hairC);
  const skin = add(P.skin, skM), D = P.detail(), hairOn = !o.bald && !covered && o.hat !== 'gorro', keepK = (k, i) => k < 3 || (hairOn && !(o.tonsure && (D.p[i * 3 + 1] > eyeY + 0.062 || D.p[i * 3 + 2] > zf - 0.07))), ix = []; for (let i = 0; i < D.ix.length; i += 3) { const a = D.ix[i], b = D.ix[i + 1], c = D.ix[i + 2]; if (keepK(D.k[a], a) && keepK(D.k[b], b) && keepK(D.k[c], c)) ix.push(a, b, c); }
  const dg = geometry(D.p, D.nn, D.si, D.sw, new Uint16Array(ix), D.uv); dg.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(D.k), 1)); const det = add(dg, dM); det.castShadow = hairOn;
  if (o.tonsure) skM.userData.u.uS.value.x = 0.35;
  const cloths = [null, null], clothOf = (l) => (cloths[l] ??= add(dress(P, o, l), clothMaterial())); let fur = null, lod = -1, fist = false;
  const body = {
    root, mesh, bones, scale: s, hipY: P.hipY, eyeH: P.eyeH * s, preset: P, opts: o, skin, det,
    setFist(v) { if (fist === v) return; fist = v; if (lod === 0) skin.geometry = v ? P.fist : P.skin; },
    /** 0 = cerca (barba en capas y malla alta), 1 = media distancia (malla ligera + sombra de ropa), 2 = lejos. */
    setLod(l) {
      if (l === lod) return; lod = l; const far = l >= 1 ? 1 : 0; skin.geometry = far ? P.lod : fist ? P.fist : P.skin;
      const cm = clothOf(far); cm.visible = true; cm.castShadow = l < 2;
      if (cloths[1 - far]) { cloths[1 - far].visible = false; cloths[1 - far].castShadow = false; }
      det.visible = l < 2; det.castShadow = false; skin.castShadow = l === 0;
      if (o.beard && l === 0 && !fur) { fur = add(beard(P, o.beard, o.beardC ?? hairC), furMaterial()); fur.castShadow = false; } if (fur) fur.visible = l === 0;
    },
    attach(obj, side = 'R') { obj.position.set(side === 'R' ? 0.022 : -0.022, -0.082, 0.004); bones['hand' + side].add(obj); return obj; },
    dispose() { root.removeFromParent(); for (const c of cloths) c?.geometry.dispose(); dg.dispose(); fur?.geometry.dispose(); skM.dispose(); dM.dispose(); sk.dispose(); },
  };
  body.setLod(initLod); return body;
}
export { FAB };

/* ---------- brazos en primera persona ---------- */
const ARM = new Set(['armR', 'foreR', 'handR', 'armL', 'foreL', 'handL'].map((b) => BI[b])), HAND = new Set([BI.handR, BI.handL, BI.foreR, BI.foreL]);
/** Copia de una malla con solo los triángulos gobernados por los huesos indicados. */
function onlyBones(g, set) {
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index.array, out = [], ok = (v) => { let k = 0; for (let i = 0; i < 4; i++) if (set.has(si.getComponent(v, i))) k += sw.getComponent(v, i); return k > (sw.array instanceof Uint8Array && !sw.normalized ? 127 : 0.5); };
  for (let i = 0; i < ix.length; i += 3) if (ok(ix[i]) && ok(ix[i + 1]) && ok(ix[i + 2])) out.push(ix[i], ix[i + 1], ix[i + 2]);
  const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(out); return q;
}
/** Solo brazos y mangas, para la cámara del jugador. Los huesos del tronco quedan en reposo. */
export function makeArms(o) {
  const P = preset(o.pre), { bones, skeleton: sk } = skeleton(P), root = new THREE.Group(), mesh = new THREE.Group(); root.add(mesh); mesh.add(bones.hips); mesh.updateMatrixWorld(true); const ident = new THREE.Matrix4();
  const add = (g, m) => { const q = new THREE.SkinnedMesh(g, m); q.frustumCulled = false; q.bind(sk, ident); q.matrixAutoUpdate = false; mesh.add(q); return q; };
  const open = onlyBones(P.skin, HAND), fist = onlyBones(P.fist, HAND), skM = skinMaterial(SKIN[o.skin ?? DEF_SKIN[P.name]], { hairC: 0x2e1d12, lines: [...P.head.slice(4, 6), P.head[2], P.head[3]], scalp: 0, stub: 0, dirt: 0.45 }), skin = add(fist, skM), full = dress(P, o, 0), sleeves = add(onlyBones(full, ARM), clothMaterial());
  return { root, mesh, bones, preset: P, skin, sleeves, setFist(v) { skin.geometry = v ? fist : open; }, attach(obj, side = 'R') { obj.position.set(side === 'R' ? 0.022 : -0.022, -0.082, 0.004); bones['hand' + side].add(obj); return obj; }, dispose() { root.removeFromParent(); open.dispose(); fist.dispose(); full.dispose(); sleeves.geometry.dispose(); skM.dispose(); sk.dispose(); } };
}
