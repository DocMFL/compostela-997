import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { clamp, lerp, smooth, damp } from '../core/util.js';
import { U, HASH } from '../world/terrain.js';

let ACTIVE_CSM = null;

/** Aplica Cascaded Shadow Maps encadenando cualquier onBeforeCompile existente (PBR, terreno, piel, ropa, follaje). */
export function applyCSM(mat) {
  if (!ACTIVE_CSM || !mat || mat.userData?._csm) return;
  if (!(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial)) return;
  const prevCompile = mat.onBeforeCompile;
  const prevKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey.bind(mat) : null;
  ACTIVE_CSM.setupMaterial(mat);
  const csmCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = function (shader, renderer) {
    if (prevCompile && prevCompile !== csmCompile) prevCompile.call(this, shader, renderer);
    csmCompile.call(this, shader, renderer);
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : 'std'}|csm${ACTIVE_CSM.cascades}`;
  mat.userData = { ...mat.userData, _csm: true };
  mat.needsUpdate = true;
}

const C = (h) => new THREE.Color(h), mixc = (a, b, t) => a.clone().lerp(b, t);
const NIGHT = { zen: C(0x03060f), hor: C(0x0b1526), sun: C(0x789ed8) }, DAWN = { zen: C(0x1f3052), hor: C(0xd66d36), sun: C(0xff8a3c) }, DAY = { zen: C(0x1e4a7c), hor: C(0x96aebc), sun: C(0xffe8c2) }, GREY = { zen: C(0x4b5864), hor: C(0x74818a) };

/** Ciclo solar atlántico gótico (Compostela, 42.9° N), Vía Láctea, brétema galega, relámpagos, CSM de 3 cascadas y PMREM pre-horneado. */
export class Sky {
  constructor(scene, renderer, camera = null) {
    this.scene = scene; this.renderer = renderer; this.camera = camera; this.cloud = 0.56; this.rain = 0; this.targetRain = 0; this.targetCloud = 0.56; this.indoor = 0; this.sunDir = new THREE.Vector3(0, 1, 0); this.lightDir = new THREE.Vector3(0, 1, 0); this.red = 0; this.lightning = 0;
    this.sunColor = C(0xffe8c2);
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTime: U.uTime, sunDir: { value: this.sunDir }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, zen: { value: C(0) }, hor: { value: C(0) }, sunC: { value: C(0) }, cloud: { value: 0.56 }, night: { value: 0 }, env: { value: 0 }, red: { value: 0 }, flash: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sunDir,moonDir,zen,hor,sunC; uniform float uTime,cloud,night,env,red,flash;
        ${HASH.replace('h2(', 'h(')}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
        float starLayer(vec2 sp, float thresh, float sz){
          vec2 fl=floor(sp), fr=fract(sp)-.5;
          float r=h(fl);
          vec2 jit=(vec2(h(fl+13.7),h(fl+91.3))-.5)*.62;
          float dist=length(fr-jit);
          float tw=.65+.35*sin(uTime*(2.2+r*3.5)+r*700.);
          return step(thresh,r)*smoothstep(sz,sz*.12,dist)*tw;
        }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float sd=max(dot(v,sunDir),0.);
          vec3 c=mix(hor,zen,pow(y,.44));
          c+=sunC*(pow(sd,5.)*.24+pow(sd,36.)*.48+pow(sd,180.)*.7)*(1.-night)*(1.-cloud*.52);
          float low=smoothstep(.42,0.,y);
          c=mix(c,vec3(.72,.14,.03),red*low*(.55+.45*sin(v.x*7.+uTime*.7)*sin(v.z*5.-uTime*.4)));
          if(env<.5){
            c+=sunC*smoothstep(.99965,.99986,dot(v,sunDir))*24.*(1.-cloud*.68);
            float md=dot(v,moonDir);
            c+=vec3(.86,.92,1.)*smoothstep(.99960,.99974,md)*3.1*night*(.72+.28*n(v.xy*95.));
            c+=vec3(.22,.34,.58)*pow(max(md,0.),64.)*.34*night;
            if(night>.02 && v.y>0.){
              float vis=night*(1.-cloud*.85)*smoothstep(0.,.22,v.y);
              float mwAxis=abs(dot(v,normalize(vec3(.55,.35,-.75))));
              float mwBand=exp(-mwAxis*mwAxis*18.)*fb(v.xz/(1.+v.y)*4.5+vec2(2.1,7.3));
              c+=vec3(.16,.21,.34)*mwBand*vis*.85;
              vec2 uvS=v.xz/(1.+v.y);
              float s1=starLayer(uvS*380.,.9935,.22);
              float s2=starLayer(uvS*640.+41.2,.995,.18)*.65;
              float s3=starLayer(uvS*210.+17.8,.9975,.25)*1.4;
              vec3 sCol=mix(vec3(.82,.88,1.),vec3(1.,.91,.76),h(floor(uvS*380.)+5.));
              c+=sCol*(s1+s2+s3)*vis;
            }
          }
          // Nubes gallegas tormentosas y góticas con bordes plateados/dorados
          if(v.y>.008){
            vec2 p=v.xz/(v.y+.11)*1.22+vec2(uTime*.0055,uTime*.0018);
            float q=fb(p+fb(p*1.65)*.62), k=smoothstep(1.-cloud*.98-.14,1.-cloud*.56+.18,q);
            float qSun=fb(p+sunDir.xz*.19);
            float litK=clamp((q-qSun)*2.9+.48,0.,1.);
            float silver=pow(sd,7.)*smoothstep(.38,.04,k)*(1.-night)*.78;
            vec3 baseC=hor*.52+zen*.18;
            vec3 lit=mix(baseC,sunC*1.04+hor*.2,litK)+sunC*silver;
            lit=mix(lit,vec3(.018,.026,.048)+hor*.25,night);
            lit=mix(lit,lit*.46,smoothstep(.7,1.,cloud));
            lit+=vec3(.55,.68,.95)*flash*(.35+litK*.65);
            c=mix(c,lit,k*smoothstep(.0,.14,v.y)*.96);
          }
          c+=vec3(.3,.4,.62)*flash*.35;
          if(v.y<0.) c=mix(hor*.72,vec3(.045,.048,.032)*(1.-night*.85),smoothstep(0.,-.12,v.y)*(env>.5?1.:.4));
          gl_FragColor=vec4(c,1.); }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    if (camera) {
      this.csm = new CSM({
        maxFar: 165,
        cascades: 3,
        mode: 'practical',
        parent: scene,
        shadowMapSize: 1536,
        shadowBias: -0.00022,
        lightDirection: new THREE.Vector3(0.4, -0.8, 0.3).normalize(),
        lightIntensity: 3.2,
        lightMargin: 85,
        camera,
      });
      this.csm.fade = true;
      for (let i = 0; i < this.csm.lights.length; i++) {
        const s = this.csm.lights[i].shadow;
        s.bias = i === 0 ? -0.00018 : i === 1 ? -0.00032 : -0.0005;
        s.normalBias = i === 0 ? 0.022 : i === 1 ? 0.036 : 0.055;
      }
      ACTIVE_CSM = this.csm;
      this.sun = this.csm.lights[0];
    } else {
      this.sun = new THREE.DirectionalLight(0xffffff, 3.2); this.sun.castShadow = true;
      const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.00035; s.normalBias = 0.038; Object.assign(s.camera, { left: -54, right: 54, top: 54, bottom: -54, near: 1, far: 240 });
      scene.add(this.sun, this.sun.target);
    }
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x352c22, 0.32); scene.add(this.hemi);
    this.portraitKey = new THREE.PointLight(0xffd49e, 0, 7, 1.8);
    this.portraitRim = new THREE.PointLight(0x8bb6e8, 0, 7, 1.8);
    scene.add(this.portraitKey, this.portraitRim);
    scene.fog = new THREE.FogExp2(0x6e7b82, 0.003);
    // Pre-horneado de 5 mapas PMREM en el arranque para eliminar los tirones durante el juego
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(new THREE.SphereGeometry(40, 20, 14), this.mat.clone()); this.envDome.material.uniforms = { ...this.mat.uniforms, env: { value: 1 } }; this.envScene.add(this.envDome);
    this.envCache = {}; this.envKey = null;
    this.prebakeEnvs();
  }
  attachAll(root) {
    if (!this.csm) return;
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (Array.isArray(o.material)) o.material.forEach(applyCSM);
      else applyCSM(o.material);
    });
  }
  updateFrustums() {
    if (this.csm) this.csm.updateFrustums();
  }
  prebakeEnvs() {
    const u = this.mat.uniforms;
    const bakeSlot = (key, zen, hor, sunC, cloud, night, red = 0) => {
      u.zen.value.copy(zen); u.hor.value.copy(hor); u.sunC.value.copy(sunC); u.cloud.value = cloud; u.night.value = night; u.red.value = red; u.flash.value = 0;
      this.envCache[key] = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 80, { size: 64 });
    };
    bakeSlot('night', NIGHT.zen, NIGHT.hor, NIGHT.sun, 0.55, 1, 0);
    bakeSlot('dawn', DAWN.zen, DAWN.hor, DAWN.sun, 0.58, 0.15, 0);
    bakeSlot('day', DAY.zen, DAY.hor, DAY.sun, 0.52, 0, 0);
    bakeSlot('storm', GREY.zen.clone().multiplyScalar(0.55), GREY.hor.clone().multiplyScalar(0.68), DAY.sun, 0.92, 0.1, 0);
    bakeSlot('siege', NIGHT.zen, C(0x28120c), C(0xff6b2a), 0.72, 0.9, 0.85);
    this.scene.environment = this.envCache.day.texture;
    this.envKey = 'day';
  }
  triggerLightning() { this.lightning = 1.0; }
  setShadow(size) {
    if (this.csm) {
      const sz = Math.min(2048, Math.max(768, Math.round(size * 0.75)));
      this.csm.shadowMapSize = sz;
      for (const l of this.csm.lights) { l.shadow.mapSize.set(sz, sz); l.shadow.map?.dispose(); l.shadow.map = null; }
      this.csm.updateFrustums();
      return;
    }
    const s = this.sun.shadow; s.mapSize.set(size, size); s.map?.dispose(); s.map = null;
  }

  /** Iluminación de retrato de 3 puntos para diálogos y cinemáticas. */
  setPortraitLight(targetPos, camPos, active, dt) {
    const k = active ? 1 : 0;
    this.pK = damp(this.pK || 0, k, 7, dt);
    if (this.pK < 0.01) { this.portraitKey.intensity = this.portraitRim.intensity = 0; return; }
    if (targetPos && camPos) {
      const toCam = camPos.clone().sub(targetPos).normalize();
      const right = new THREE.Vector3(0, 1, 0).cross(toCam).normalize();
      this.portraitKey.position.copy(targetPos).addScaledVector(toCam, 1.35).addScaledVector(right, 0.95).add(new THREE.Vector3(0, 0.65, 0));
      this.portraitRim.position.copy(targetPos).addScaledVector(toCam, -1.1).addScaledVector(right, -1.0).add(new THREE.Vector3(0, 0.85, 0));
    }
    const mult = lerp(1.2, 2.35, this.night || 0);
    this.portraitKey.intensity = this.pK * 1.95 * mult;
    this.portraitRim.intensity = this.pK * 1.45 * mult;
  }

  /** hour: 0..24; cam: posición de la cámara; indoor: 0..1 */
  update(hour, cam, dt, indoor) {
    this.rain = damp(this.rain, this.targetRain, 0.25, dt); this.cloud = damp(this.cloud, Math.max(this.targetCloud, this.targetRain * 0.97), 0.2, dt); this.indoor = damp(this.indoor, indoor, 2.6, dt);
    if (this.lightning > 0) this.lightning = Math.max(0, this.lightning - dt * 4.5);
    const lat = 0.749, dec = 0.262, H = ((hour - 12.35) / 24) * Math.PI * 2, el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
    let az = Math.acos(clamp((Math.sin(dec) - Math.sin(el) * Math.sin(lat)) / (Math.cos(el) * Math.cos(lat)), -1, 1)); if (H > 0) az = Math.PI * 2 - az;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const mh = H + Math.PI * 0.94, ml = 0.62 + 0.25 * Math.cos(mh), moon = this.mat.uniforms.moonDir.value.set(Math.sin(mh) * -0.8, ml, Math.cos(mh) * 0.55 + 0.3).normalize();
    const e = this.sunDir.y, day = smooth(-0.02, 0.32, e), tw = smooth(-0.2, 0.02, e), night = 1 - smooth(-0.19, 0.0, e), g = clamp((this.cloud - 0.42) * 1.85) * (1 - night), u = this.mat.uniforms;
    const zen = mixc(mixc(NIGHT.zen, DAWN.zen, tw), DAY.zen, day), hor = mixc(mixc(NIGHT.hor, DAWN.hor, tw), DAY.hor, day), sc = mixc(DAWN.sun, DAY.sun, smooth(0.02, 0.45, e));
    const gd = 0.14 + 0.86 * smooth(-0.1, 0.35, e); zen.lerp(GREY.zen.clone().multiplyScalar(gd * 0.58), g * 0.92); hor.lerp(GREY.hor.clone().multiplyScalar(gd * 0.76), g * 0.88);
    u.zen.value.copy(zen); u.hor.value.copy(hor); u.sunC.value.copy(sc); u.cloud.value = this.cloud; u.night.value = night; u.red.value = this.red; u.flash.value = this.lightning; this.night = night; this.day = day; this.sunColor.copy(sc);
    const useSun = e > -0.03, dir = this.lightDir.copy(useSun ? this.sunDir : moon); if (dir.y < 0.09) { dir.y = 0.09; dir.normalize(); }
    const sunI = 4.55 * smooth(-0.03, 0.16, e) * (1 - g * 0.72), moonI = 2.05 * smooth(-0.03, -0.16, e) * (1 - this.cloud * 0.48);
    const lInt = (useSun ? sunI : moonI) + this.lightning * 3.8;
    const lCol = C(0).copy(useSun ? sc : NIGHT.sun).lerp(C(0xdbe8ff), this.lightning * 0.75);
    if (this.csm) {
      this.csm.lightDirection.copy(dir).negate();
      for (const l of this.csm.lights) { l.intensity = lInt; l.color.copy(lCol); }
      this.csm.update();
    } else {
      this.sun.intensity = lInt; this.sun.color.copy(lCol);
      const s = this.sun.shadow, tx = 108 / s.mapSize.x, right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up2 = dir.clone().cross(right), a = Math.round(cam.dot(right) / tx) * tx, b = Math.round(cam.dot(up2) / tx) * tx, c = cam.dot(dir);
      this.sun.target.position.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up2, b).addScaledVector(dir, c); this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 120); this.sun.target.updateMatrixWorld();
    }
    const k = 1 - this.indoor * 0.65; this.scene.environmentIntensity = (1.16 + night * 0.45 + this.lightning * 0.8) * k; this.hemi.intensity = lerp(0.28, 0.68, day) * k * (1 - night * 0.38) + this.lightning * 0.9; this.hemi.color.copy(hor).lerp(C(0xdde6f0), 0.25 * (1 - night)); this.hemi.groundColor.set(0x2c241b).multiplyScalar(0.26 + day * 0.74);
    // Brétema galega densa y gótica al alba, ocaso y bajo lluvia
    const mist = smooth(9.8, 6.2, hour) * smooth(3.2, 5.5, hour) + smooth(18.0, 20.8, hour) * smooth(23.5, 21.0, hour) * 0.65;
    this.scene.fog.density = 0.0029 + this.rain * 0.0062 + mist * 0.0068 + night * 0.0018 + (this.extraFog || 0);
    this.scene.fog.color.copy(hor).multiplyScalar(0.84).lerp(C(0x5a1d0d), this.red * 0.48);
    this.dome.position.copy(cam);
    // Humedad atlántica sutil constante + rocío + lluvia (realza los reflejos en el empedrado)
    const dew = 0.16 + smooth(9.5, 6.5, hour) * 0.28;
    U.uWet.value = damp(U.uWet.value, this.rain > 0.12 ? 1 : dew, this.rain > 0.12 ? 0.16 : 0.03, dt);
    U.uWind.value = 1.15 + this.rain * 1.9;
    // Selección instantánea de entorno pre-horneado (0 ms, sin parones)
    const nextKey = this.red > 0.4 ? 'siege' : night > 0.55 ? 'night' : this.rain > 0.3 || this.cloud > 0.82 ? 'storm' : day < 0.48 ? 'dawn' : 'day';
    if (nextKey !== this.envKey && this.envCache[nextKey]) { this.envKey = nextKey; this.scene.environment = this.envCache[nextKey].texture; }
  }
}
