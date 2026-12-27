// Fuego, luces dinámicas, partículas, lluvia y haces de luz.
import * as THREE from 'three';
import { TEX } from './textures.js';
import { U, HASH } from '../world/terrain.js';
import { damp, lerp } from '../core/util.js';

export class Fires {
  constructor(scene, list) {
    this.scene = scene; this.list = list; this.pool = []; const max = 420, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    this.attr = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aP', this.attr); this.geo = g; this.max = max;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime },
      vertexShader: `attribute vec4 aP; varying vec2 vU; varying float vS; void main(){ vU=uv; vS=fract(aP.x*7.3+aP.z*3.1); float s=aP.w; vec4 c=viewMatrix*vec4(aP.xyz,1.); vec3 up=(viewMatrix*vec4(0,1,0,0)).xyz; c.xyz+=vec3(position.x*s*1.05,0.,0.)+normalize(vec3(up.xy,0.)+vec3(0.,.001,0.))*(position.y+.42)*s*1.75; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 vU; varying float vS; uniform float uTime; ${HASH.replace('h2(', 'h(')} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec2 u=vU; float t=uTime*2.1+vS*50.; float y=u.y; u.x+=(n(vec2(u.x*3.+vS*9.,y*3.-t))-.5)*.5*y; float w=mix(.34,.03,pow(y,.75)); float b=1.-smoothstep(w*.25,w+.05,abs(u.x-.5)); float f=n(vec2(u.x*6.,y*4.-t*1.5))*.6+n(vec2(u.x*13.,y*9.-t*2.3))*.4; float a=b*smoothstep(y*1.05-.25,y*1.05+.25,f+.12)*smoothstep(0.,.1,y)*(1.-smoothstep(.75,1.,y)); vec3 c=mix(vec3(1.9,.4,.05),vec3(3.6,2.1,.75),a*a*(1.-y*.6)); gl_FragColor=vec4(c*a,a); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    // 6 luces puntuales dinámicas (reduce a la mitad el bucle de luces en forward rendering)
    for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xff9848, 0, 26, 1.5); l.userData = { f: null, k: 0 }; scene.add(l); this.pool.push(l); } this.t = 0;
  }
  add(f) { this.list.push({ on: true, light: 1, ...f }); return this.list[this.list.length - 1]; }
  update(cam, dt, night, parts) {
    this.t -= dt; const lit = (f) => f.on && (!f.night || night > 0.32);
    if (this.t <= 0) {
      this.t = 0.28; const near = []; for (const f of this.list) { f.d = Math.hypot(f.x - cam.x, (f.y - cam.y) * 2, f.z - cam.z); if (f.d < 165 && lit(f)) near.push(f); } near.sort((a, b) => a.d - b.d); this.vis = near.slice(0, this.max);
      const want = near.filter((f) => f.light > 0 && f.d < 46).slice(0, this.pool.length); for (const l of this.pool) if (!want.includes(l.userData.f)) l.userData.out = true; else l.userData.out = false;
      this.wait = want.filter((f) => !this.pool.some((l) => l.userData.f === f));
    }
    const a = this.attr.array; let n = 0; for (const f of this.vis || []) if (lit(f)) { a[n * 4] = f.x; a[n * 4 + 1] = f.y; a[n * 4 + 2] = f.z; a[n * 4 + 3] = f.size; n++; if (f.smoke && f.d < 130 && Math.random() < dt * (f.smokeRate ?? 4)) parts.smoke(f.x, f.y + f.size, f.z, f.size); if (f.size > 0.45 && f.d < 24 && Math.random() < dt * 2.5) parts.spark(f.x, f.y + 0.4, f.z); }
    this.geo.instanceCount = n; this.attr.needsUpdate = true;
    for (const l of this.pool) { const u = l.userData; u.k = damp(u.k, u.f && !u.out && lit(u.f) ? 1 : 0, 7, dt); if ((!u.f || u.k < 0.03) && this.wait?.length) { u.f = this.wait.shift(); u.out = false; u.k = 0; } if (u.f) { const t = U.uTime.value * 9 + u.f.x; l.position.set(u.f.x + (u.f.ox || 0), u.f.y + 0.35 + u.f.size * 0.3, u.f.z + (u.f.oz || 0)); l.intensity = u.k * u.f.light * (this.indoor ? 1.15 : lerp(0.45, 1.35, Math.min(1, night))) * (12 + u.f.size * 20) * (0.86 + 0.11 * Math.sin(t) + 0.08 * Math.sin(t * 2.7 + 1)); } }
  }
}

/** Partículas por instancias: humo, chispas, sangre y polvo. */
export class Particles {
  constructor(scene) {
    const N = (this.N = 720), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); g.setAttribute('aP', this.p); g.setAttribute('aC', this.c); this.geo = g; this.live = [];
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: TEX.brillo } }, vertexShader: 'attribute vec4 aP,aC; varying vec2 vU; varying vec4 vC; void main(){ vU=uv; vC=aC; vec4 c=viewMatrix*vec4(aP.xyz,1.); c.xy+=position.xy*aP.w; gl_Position=projectionMatrix*c; }', fragmentShader: 'uniform sampler2D map; varying vec2 vU; varying vec4 vC; void main(){ float a=texture2D(map,vU).a*vC.a; if(a<.004) discard; gl_FragColor=vec4(vC.rgb,a); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); this.light = 1;
  }
  emit(o) { if (this.live.length >= this.N) this.live.shift(); this.live.push({ t: 0, vx: 0, vy: 0, vz: 0, g: 0, grow: 0, a: 1, ...o }); }
  smoke(x, y, z, s = 1) { const k = 0.09 + Math.random() * 0.06; this.emit({ x, y, z, vx: 0.35 + (Math.random() - 0.5) * 0.18, vy: 1 + Math.random() * 0.6, vz: 0.15 + (Math.random() - 0.5) * 0.15, s: s * 0.9, grow: 0.78, life: 7.5, a: 0.28, r: k, gr: k, b: k, lit: true }); }
  spark(x, y, z) { this.emit({ x: x + Math.random() * 0.3 - 0.15, y, z, vx: Math.random() - 0.5, vy: 1.5 + Math.random(), vz: Math.random() - 0.5, s: 0.035, life: 1.1, r: 5, gr: 1.8, b: 0.3 }); }
  clash(x, y, z, n = 14) { for (let i = 0; i < n; i++) this.emit({ x, y, z, vx: (Math.random() - 0.5) * 5, vy: Math.random() * 3.4, vz: (Math.random() - 0.5) * 5, g: 9, s: 0.028, life: 0.35 + Math.random() * 0.3, r: 7, gr: 4, b: 1.4 }); }
  blood(x, y, z, dx = 0, dz = 0, n = 12) { for (let i = 0; i < n; i++) this.emit({ x, y, z, vx: dx * 1.6 + (Math.random() - 0.5) * 2.2, vy: Math.random() * 2, vz: dz * 1.6 + (Math.random() - 0.5) * 2.2, g: 8, s: 0.05 + Math.random() * 0.07, life: 0.5, a: 0.9, r: 0.16, gr: 0.008, b: 0.006, lit: true }); }
  dust(x, y, z, n = 5, s = 0.5) { for (let i = 0; i < n; i++) this.emit({ x: x + (Math.random() - 0.5) * s, y, z: z + (Math.random() - 0.5) * s, vx: (Math.random() - 0.5) * 0.7, vy: 0.4, vz: (Math.random() - 0.5) * 0.7, s: 0.35 * s, grow: 0.9, life: 1.2, a: 0.25, r: 0.32, gr: 0.26, b: 0.19, lit: true }); }
  update(dt) {
    let n = 0; const P = this.p.array, K = this.c.array; this.live = this.live.filter((q) => (q.t += dt) < q.life);
    for (const q of this.live) { q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.s += q.grow * dt; const f = q.t / q.life, l = q.lit ? this.light : 1; P.set([q.x, q.y, q.z, q.s], n * 4); K.set([q.r * l, q.gr * l, q.b * l, q.a * Math.min(1, f * 6) * (1 - f)], n * 4); n++; }
    this.geo.instanceCount = n; this.p.needsUpdate = this.c.needsUpdate = true;
  }
}

export class Rain {
  constructor(scene) {
    const N = 5200, p = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random() * 28, y = Math.random() * 16, z = Math.random() * 28; p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uCam: U.uCam, k: { value: 0 }, col: { value: new THREE.Color(0.5, 0.55, 0.6) } }, vertexShader: 'attribute float e; uniform float uTime; uniform vec3 uCam; varying float a; void main(){ vec3 q=position; q.y-=uTime*13.; q.x-=uTime*1.8; vec3 B=vec3(28.,16.,28.); q=uCam+mod(q-uCam+B*.5,B)-B*.5; q+=e*vec3(.055,.42,0.); a=(1.-e*.7); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }', fragmentShader: 'uniform float k; uniform vec3 col; varying float a; void main(){ gl_FragColor=vec4(col,a*k*.34); }' });
    this.mesh = new THREE.LineSegments(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh);
  }
  update(k, light) { this.mesh.visible = k > 0.02; this.m.uniforms.k.value = k; this.m.uniforms.col.value.setRGB(0.6, 0.65, 0.7).multiplyScalar(0.12 + light * 0.9); }
}

/** Haces de luz que entran por el claristorio de la basílica. */
export class Shafts {
  constructor(scene, list) {
    this.list = list; this.group = new THREE.Group(); this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { col: { value: new THREE.Color() }, uTime: U.uTime }, vertexShader: 'varying vec2 vU; varying vec3 w; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying vec2 vU; varying vec3 w; uniform vec3 col; uniform float uTime; void main(){ float a=smoothstep(0.,.35,vU.x)*smoothstep(1.,.65,vU.x)*vU.y*vU.y; a*=.75+.25*sin(w.x*3.+w.y*2.+uTime*.4); gl_FragColor=vec4(col*a,1.); }' });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const s of list) for (const r of [0, Math.PI / 2]) { const m = new THREE.Mesh(g, this.mat); m.userData = { s, r }; m.matrixAutoUpdate = false; this.group.add(m); } scene.add(this.group);
  }
  update(sunDir, day, cloud, near) {
    const k = day * Math.max(0, 1 - cloud * 1.1) * 0.16; this.group.visible = near && k > 0.004; if (!this.group.visible) return; this.mat.uniforms.col.value.setRGB(1, 0.84, 0.56).multiplyScalar(k);
    const d = sunDir.clone().negate(), M = new THREE.Matrix4(); if (d.y > -0.25) d.y = -0.25; d.normalize();
    for (const m of this.group.children) { const { s, r } = m.userData, on = sunDir.z * s.s > 0.08; m.visible = on; if (!on) continue; const L = 9, up = d.clone().negate(), side = new THREE.Vector3(1, 0, 0).applyAxisAngle(up, r), z = side.clone().cross(up); M.makeBasis(side.multiplyScalar(1.2), up.multiplyScalar(L), z); M.setPosition(s.x + d.x * L, s.y + d.y * L, s.z + d.z * L); m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; }
  }
}

/** Bandadas de palomas y cuervos sobre la basílica, el mercado y las murallas. */
export class Birds {
  constructor(scene, cityY = 12) {
    const N = 46;
    const base = new THREE.BufferGeometry();
    // silueta de dos alas en V que aletean por shader según abs(position.x)
    const pos = new Float32Array([
      0, 0, 0.24,  0.48, 0.04, -0.04,  0, 0, -0.18,
      0, 0, 0.24,  0, 0, -0.18,  -0.48, 0.04, -0.04,
    ]);
    base.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const g = new THREE.InstancedBufferGeometry();
    g.attributes.position = base.attributes.position;
    const aOrbit = new Float32Array(N * 4); // cx, cz, radius, speed
    const aMeta = new Float32Array(N * 4);  // baseY, phase, scale, dark(0=paloma,1=cuervo)
    const centers = [[0, -6, 26, 17], [2, 26, 20, 13], [-32, -2, 28, 16], [42, 16, 30, 15], [6, 90, 38, 18]];
    for (let i = 0; i < N; i++) {
      const c = centers[i % centers.length];
      const dark = i >= 30 ? 1 : 0;
      aOrbit.set([c[0] + (Math.random() - 0.5) * 14, c[1] + (Math.random() - 0.5) * 14, c[2] * (0.6 + Math.random() * 0.7), (0.14 + Math.random() * 0.12) * (i % 2 ? 1 : -1)], i * 4);
      aMeta.set([cityY + c[3] + (Math.random() - 0.5) * 9, Math.random() * 6.283, 0.55 + Math.random() * 0.45, dark], i * 4);
    }
    g.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(aOrbit, 4));
    g.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));
    g.instanceCount = N;
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime: U.uTime, uLight: { value: 1 }, uSiege: { value: 0 } },
      vertexShader: `
        attribute vec4 aOrbit, aMeta; uniform float uTime; varying float vDark;
        void main() {
          vDark = aMeta.w;
          float ang = aMeta.y + uTime * aOrbit.w;
          float r = aOrbit.z + sin(uTime * 0.35 + aMeta.y * 2.) * 4.5;
          vec3 center = vec3(aOrbit.x + cos(ang) * r, aMeta.x + sin(uTime * 0.7 + aMeta.y * 3.) * 2.4, aOrbit.y + sin(ang) * r);
          float dir = aOrbit.w >= 0. ? 1. : -1.;
          vec3 fwd = normalize(vec3(-sin(ang) * dir, 0., cos(ang) * dir));
          vec3 right = vec3(fwd.z, 0., -fwd.x);
          vec3 p = position * aMeta.z;
          float flap = sin(uTime * (8.5 + aMeta.z * 3.5) + aMeta.y * 9.) * abs(position.x) * 0.62;
          p.y += flap;
          vec3 world = center + right * p.x + vec3(0., 1., 0.) * p.y + fwd * p.z;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
        }`,
      fragmentShader: `
        uniform float uLight, uSiege; varying float vDark;
        void main() {
          vec3 dove = vec3(0.76, 0.74, 0.70), crow = vec3(0.06, 0.06, 0.07);
          vec3 c = mix(dove, crow, max(vDark, uSiege * 0.85)) * (0.18 + uLight * 0.85);
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  update(light, siege, night) {
    this.mesh.visible = night < 0.75 || siege;
    this.mat.uniforms.uLight.value = light;
    this.mat.uniforms.uSiege.value = siege ? 1 : 0;
  }
}

/** Motas doradas de polvo al sol, luciérnagas nocturnas y pavesas en el asedio. */
export class Motes {
  constructor(scene) {
    const N = 420;
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    const aSeed = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) aSeed.set([Math.random() * 34, Math.random() * 10, Math.random() * 34, Math.random()], i * 4);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 4));
    g.instanceCount = N;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uCam: U.uCam, uCol: { value: new THREE.Color(1, 0.86, 0.56) }, uAlpha: { value: 0.45 }, uRise: { value: 0.15 } },
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime, uRise; uniform vec3 uCam; varying vec2 vU; varying float vTw;
        void main() {
          vU = uv;
          vec3 B = vec3(34., 10., 34.);
          vec3 p = aSeed.xyz;
          p.x += sin(uTime * 0.45 + aSeed.w * 20.) * 1.4 + uTime * 0.28;
          p.y += uTime * uRise + cos(uTime * 0.6 + aSeed.w * 15.) * 0.65;
          p.z += cos(uTime * 0.38 + aSeed.w * 13.) * 1.2;
          p = uCam + mod(p - uCam + B * 0.5, B) - B * 0.5;
          float d = distance(p, uCam);
          float fade = smoothstep(1.2, 3.5, d) * smoothstep(17., 10., d);
          vTw = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.8 + aSeed.w * 3.2) + aSeed.w * 40.), 2.)) * fade;
          float sz = (0.045 + aSeed.w * 0.055);
          vec4 c = viewMatrix * vec4(p, 1.);
          c.xy += position.xy * sz;
          gl_Position = projectionMatrix * c;
        }`,
      fragmentShader: `
        uniform vec3 uCol; uniform float uAlpha; varying vec2 vU; varying float vTw;
        void main() {
          float r = length(vU - 0.5) * 2.;
          float a = smoothstep(1., 0.1, r); a *= a;
          gl_FragColor = vec4(uCol * (a * vTw * uAlpha), a * vTw * uAlpha);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }
  update(day, night, siege, rain) {
    if (siege) {
      this.mat.uniforms.uCol.value.setRGB(3.2, 0.95, 0.22);
      this.mat.uniforms.uAlpha.value = 0.72 * (1 - rain * 0.6);
      this.mat.uniforms.uRise.value = 1.45;
    } else if (night > 0.45) {
      this.mat.uniforms.uCol.value.setRGB(1.4, 1.55, 0.45);
      this.mat.uniforms.uAlpha.value = 0.55 * (1 - rain * 0.7);
      this.mat.uniforms.uRise.value = 0.2;
    } else {
      this.mat.uniforms.uCol.value.setRGB(1.15, 0.96, 0.68);
      this.mat.uniforms.uAlpha.value = (0.2 + day * 0.26) * (1 - rain * 0.8);
      this.mat.uniforms.uRise.value = 0.14;
    }
    this.mesh.visible = this.mat.uniforms.uAlpha.value > 0.03;
  }
}

/** Bancos de bruma rasante gótica (brétema galega baja sobre calles, río y bosques). */
export class GroundMist {
  constructor(scene, terrain) {
    const N = 28;
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    q.rotateX(-Math.PI / 2);
    g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    const aSeed = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) aSeed.set([Math.random() * 68, Math.random() * 1.4, Math.random() * 68, Math.random()], i * 4);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 4));
    g.instanceCount = N;
    this.terrain = terrain;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: U.uTime, uCam: U.uCam, uCol: { value: new THREE.Color(0.55, 0.62, 0.68) }, uAlpha: { value: 0.16 }, uBaseY: { value: 12 } },
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime, uBaseY; uniform vec3 uCam; varying vec2 vU; varying float vF;
        void main() {
          vU = uv;
          vec2 B = vec2(68., 68.);
          vec2 xz = aSeed.xz + vec2(uTime * (0.35 + aSeed.w * 0.3), sin(uTime * 0.12 + aSeed.w * 12.) * 1.8);
          xz = uCam.xz + mod(xz - uCam.xz + B * 0.5, B) - B * 0.5;
          float d = length(xz - uCam.xz);
          vF = smoothstep(4., 13., d) * smoothstep(34., 22., d);
          float sz = 14. + aSeed.w * 16.;
          vec3 p = vec3(xz.x + position.x * sz, uBaseY + 0.35 + aSeed.y, xz.y + position.z * sz);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        uniform vec3 uCol; uniform float uAlpha, uTime; varying vec2 vU; varying float vF;
        ${HASH.replace('h2(', 'h(')}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main() {
          float r = length(vU - 0.5) * 2.;
          float edge = smoothstep(1., 0.12, r);
          float wisp = n(vU * 3.4 + vec2(uTime * 0.04, -uTime * 0.02)) * 0.65 + n(vU * 7.2 - uTime * 0.03) * 0.35;
          float a = edge * edge * smoothstep(0.28, 0.85, wisp) * vF * uAlpha;
          if (a < 0.004) discard;
          gl_FragColor = vec4(uCol, a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }
  update(cam, sky, indoor) {
    const dense = (0.12 + sky.rain * 0.24 + sky.night * 0.14 + (1 - sky.day) * 0.16) * (indoor ? 0 : 1);
    this.mesh.visible = dense > 0.04;
    if (!this.mesh.visible) return;
    this.mat.uniforms.uAlpha.value = Math.min(0.32, dense);
    this.mat.uniforms.uBaseY.value = this.terrain ? this.terrain.heightAt(cam.x, cam.z) : 12;
    this.mat.uniforms.uCol.value.copy(sky.scene.fog.color).multiplyScalar(1.08);
  }
}

