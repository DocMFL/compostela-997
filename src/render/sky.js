import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../core/util.js';
import { U, HASH } from '../world/terrain.js';

const C = (h) => new THREE.Color(h), mixc = (a, b, t) => a.clone().lerp(b, t);
const NIGHT = { zen: C(0x040814), hor: C(0x0e192c), sun: C(0x7ca2de) }, DAWN = { zen: C(0x284372), hor: C(0xec8e48), sun: C(0xff9b4a) }, DAY = { zen: C(0x245ea8), hor: C(0xb4cde0), sun: C(0xfff1d6) }, GREY = { zen: C(0x76828d), hor: C(0x9ea8ad) };

/** Ciclo solar (Compostela, 42.9° N, mediados de agosto), cielo con Vía Láctea, brétema galega y luz cinematográfica. */
export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.cloud = 0.42; this.rain = 0; this.targetRain = 0; this.targetCloud = 0.42; this.indoor = 0; this.sunDir = new THREE.Vector3(0, 1, 0); this.lightDir = new THREE.Vector3(0, 1, 0); this.red = 0;
    this.sunColor = C(0xfff1d6);
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTime: U.uTime, sunDir: { value: this.sunDir }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, zen: { value: C(0) }, hor: { value: C(0) }, sunC: { value: C(0) }, cloud: { value: 0.4 }, night: { value: 0 }, env: { value: 0 }, red: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sunDir,moonDir,zen,hor,sunC; uniform float uTime,cloud,night,env,red;
        ${HASH.replace('h2(', 'h(')}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
        float starLayer(vec2 sp, float thresh, float sz){
          vec2 fl=floor(sp), fr=fract(sp)-.5;
          float r=h(fl);
          vec2 jit=(vec2(h(fl+13.7),h(fl+91.3))-.5)*.62;
          float dist=length(fr-jit);
          float tw=.65+.35*sin(uTime*(2.2+r*3.5)+r*700.);
          return step(thresh,r)*smoothstep(sz,sz*.12,dist)*tw;
        }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float sd=max(dot(v,sunDir),0.);
          vec3 c=mix(hor,zen,pow(y,.46));
          // Halo atmosférico solar Mie
          c+=sunC*(pow(sd,5.)*.22+pow(sd,36.)*.44+pow(sd,180.)*.65)*(1.-night)*(1.-cloud*.55);
          // Resplandor de incendios / asedio en el horizonte
          float low=smoothstep(.38,0.,y);
          c=mix(c,vec3(.68,.16,.035),red*low*(.55+.45*sin(v.x*7.+uTime*.7)*sin(v.z*5.-uTime*.4)));
          if(env<.5){
            c+=sunC*smoothstep(.99965,.99986,dot(v,sunDir))*24.*(1.-cloud*.68);
            float md=dot(v,moonDir);
            c+=vec3(.84,.9,1.)*smoothstep(.99962,.99974,md)*2.6*night*(.72+.28*n(v.xy*95.));
            c+=vec3(.24,.36,.58)*pow(max(md,0.),72.)*.28*night;
            // Campus Stellae: Vía Láctea y cielo estrellado fino en varias capas
            if(night>.02 && v.y>0.){
              float vis=night*(1.-cloud*.88)*smoothstep(0.,.22,v.y);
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
          // Nubes gallegas con relieve de bordes plateados y luz dorada inferior
          if(v.y>.008){
            vec2 p=v.xz/(v.y+.11)*1.18+vec2(uTime*.0045,uTime*.0015);
            float q=fb(p+fb(p*1.65)*.58), k=smoothstep(1.-cloud*.98-.14,1.-cloud*.58+.18,q);
            float qSun=fb(p+sunDir.xz*.19);
            float litK=clamp((q-qSun)*2.6+.56,0.,1.);
            float silver=pow(sd,8.)*smoothstep(.35,.05,k)*(1.-night)*.65;
            vec3 lit=mix(hor*.7+zen*.22,sunC*1.04+hor*.24,litK)+sunC*silver;
            lit=mix(lit,vec3(.022,.032,.055)+hor*.28,night);
            lit=mix(lit,lit*.54,smoothstep(.75,1.,cloud));
            c=mix(c,lit,k*smoothstep(.0,.14,v.y)*.95);
          }
          if(v.y<0.) c=mix(hor*.82,vec3(.055,.058,.038)*(1.-night*.85),smoothstep(0.,-.12,v.y)*(env>.5?1.:.4));
          gl_FragColor=vec4(c,1.); }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 36, 22), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 3.2); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(3072, 3072); s.bias = -0.00035; s.normalBias = 0.04; Object.assign(s.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 260 });
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x4a4030, 0.35); scene.add(this.hemi);
    // Luces de retrato cinematográfico (se encienden suavemente en diálogos y primeros planos)
    this.portraitKey = new THREE.PointLight(0xffe0b2, 0, 7, 1.8);
    this.portraitRim = new THREE.PointLight(0x9bc4f0, 0, 7, 1.8);
    scene.add(this.portraitKey, this.portraitRim);
    scene.fog = new THREE.FogExp2(0x889999, 0.0024);
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), this.mat.clone()); this.envDome.material.uniforms = { ...this.mat.uniforms, env: { value: 1 } }; this.envScene.add(this.envDome); this.envAt = -99;
  }
  setShadow(size) { const s = this.sun.shadow; s.mapSize.set(size, size); s.map?.dispose(); s.map = null; }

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
    const mult = lerp(1.15, 2.2, this.night || 0);
    this.portraitKey.intensity = this.pK * 1.9 * mult;
    this.portraitRim.intensity = this.pK * 1.35 * mult;
  }

  /** hour: 0..24; cam: posición de la cámara; indoor: 0..1 */
  update(hour, cam, dt, indoor) {
    this.rain = damp(this.rain, this.targetRain, 0.25, dt); this.cloud = damp(this.cloud, Math.max(this.targetCloud, this.targetRain * 0.97), 0.2, dt); this.indoor = damp(this.indoor, indoor, 2.6, dt);
    const lat = 0.749, dec = 0.262, H = ((hour - 12.35) / 24) * Math.PI * 2, el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
    let az = Math.acos(clamp((Math.sin(dec) - Math.sin(el) * Math.sin(lat)) / (Math.cos(el) * Math.cos(lat)), -1, 1)); if (H > 0) az = Math.PI * 2 - az;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const mh = H + Math.PI * 0.94, ml = 0.62 + 0.25 * Math.cos(mh), moon = this.mat.uniforms.moonDir.value.set(Math.sin(mh) * -0.8, ml, Math.cos(mh) * 0.55 + 0.3).normalize();
    const e = this.sunDir.y, day = smooth(-0.02, 0.32, e), tw = smooth(-0.2, 0.02, e), night = 1 - smooth(-0.19, 0.0, e), g = clamp((this.cloud - 0.45) * 1.8) * (1 - night), u = this.mat.uniforms;
    const zen = mixc(mixc(NIGHT.zen, DAWN.zen, tw), DAY.zen, day), hor = mixc(mixc(NIGHT.hor, DAWN.hor, tw), DAY.hor, day), sc = mixc(DAWN.sun, DAY.sun, smooth(0.02, 0.45, e));
    const gd = 0.12 + 0.88 * smooth(-0.1, 0.35, e); zen.lerp(GREY.zen.clone().multiplyScalar(gd * 0.62), g * 0.9); hor.lerp(GREY.hor.clone().multiplyScalar(gd * 0.82), g * 0.85);
    u.zen.value.copy(zen); u.hor.value.copy(hor); u.sunC.value.copy(sc); u.cloud.value = this.cloud; u.night.value = night; u.red.value = this.red; this.night = night; this.day = day; this.sunColor.copy(sc);
    const useSun = e > -0.03, dir = this.lightDir.copy(useSun ? this.sunDir : moon); if (dir.y < 0.09) { dir.y = 0.09; dir.normalize(); }
    const sunI = 4.25 * smooth(-0.03, 0.16, e) * (1 - g * 0.78), moonI = 1.9 * smooth(-0.03, -0.16, e) * (1 - this.cloud * 0.5);
    this.sun.intensity = useSun ? sunI : moonI; this.sun.color.copy(useSun ? sc : NIGHT.sun);
    const s = this.sun.shadow, tx = 124 / s.mapSize.x, right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up2 = dir.clone().cross(right), a = Math.round(cam.dot(right) / tx) * tx, b = Math.round(cam.dot(up2) / tx) * tx, c = cam.dot(dir);
    this.sun.target.position.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up2, b).addScaledVector(dir, c); this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 130); this.sun.target.updateMatrixWorld();
    const k = 1 - this.indoor * 0.62; this.scene.environmentIntensity = (1.32 + night * 0.55) * k; this.hemi.intensity = lerp(0.32, 0.76, day) * k * (1 - night * 0.35); this.hemi.color.copy(hor).lerp(C(0xffffff), 0.32 * (1 - night)); this.hemi.groundColor.set(0x3a2f22).multiplyScalar(0.28 + day * 0.72);
    // Brétema galega suave al amanecer y atardecer
    const mist = smooth(9.2, 6.0, hour) * smooth(3.5, 5.5, hour) + smooth(18.5, 20.8, hour) * smooth(23.0, 21.0, hour) * 0.5;
    this.scene.fog.density = 0.0023 + this.rain * 0.0055 + mist * 0.0058 + night * 0.0014 + (this.extraFog || 0);
    this.scene.fog.color.copy(hor).multiplyScalar(0.94).lerp(C(0x632512), this.red * 0.42);
    this.dome.position.copy(cam);
    // Rocío sutil matutino además de la lluvia
    const dew = smooth(8.8, 6.5, hour) * 0.24;
    U.uWet.value = damp(U.uWet.value, this.rain > 0.15 ? 1 : dew, this.rain > 0.15 ? 0.14 : 0.03, dt);
    U.uWind.value = 1 + this.rain * 1.6;
    if (Math.abs(hour - this.envAt) > 0.2 || Math.abs(this.cloud - (this.envCloud ?? 9)) > 0.08) { this.envAt = hour; this.envCloud = this.cloud; const old = this.env; this.env = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100, { size: 128 }); this.scene.environment = this.env.texture; old?.dispose(); }
  }
}
