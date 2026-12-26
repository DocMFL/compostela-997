import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../core/util.js';
import { U, HASH } from '../world/terrain.js';

const C = (h) => new THREE.Color(h), mixc = (a, b, t) => a.clone().lerp(b, t);
const NIGHT = { zen: C(0x050914), hor: C(0x101a2c), sun: C(0x6f8fc8) }, DAWN = { zen: C(0x2c4570), hor: C(0xe08a4a), sun: C(0xff9a4e) }, DAY = { zen: C(0x2a62ad), hor: C(0xa9c6dd), sun: C(0xfff0d8) }, GREY = { zen: C(0x7d8790), hor: C(0xa3aaad) };

/** Ciclo solar (Compostela, 42.9° N, mediados de agosto), cielo, niebla y luz ambiental. */
export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.cloud = 0.42; this.rain = 0; this.targetRain = 0; this.targetCloud = 0.42; this.indoor = 0; this.sunDir = new THREE.Vector3(0, 1, 0); this.lightDir = new THREE.Vector3(0, 1, 0); this.red = 0;
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTime: U.uTime, sunDir: { value: this.sunDir }, moonDir: { value: new THREE.Vector3(0, 1, 0) }, zen: { value: C(0) }, hor: { value: C(0) }, sunC: { value: C(0) }, cloud: { value: 0.4 }, night: { value: 0 }, env: { value: 0 }, red: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sunDir,moonDir,zen,hor,sunC; uniform float uTime,cloud,night,env,red;
        ${HASH.replace('h2(', 'h(')}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float sd=max(dot(v,sunDir),0.);
          vec3 c=mix(hor,zen,pow(y,.48)); c+=sunC*(pow(sd,6.)*.16+pow(sd,48.)*.35)*(1.-night)*(1.-cloud*.6);
          float low=smoothstep(.35,0.,y); c=mix(c,vec3(.55,.13,.03),red*low*(.55+.45*sin(v.x*7.+uTime*.7)*sin(v.z*5.-uTime*.4)));
          if(env<.5){ c+=sunC*smoothstep(.99965,.99985,dot(v,sunDir))*22.*(1.-cloud*.7); float md=dot(v,moonDir); c+=vec3(.8,.86,1.)*smoothstep(.9996,.99972,md)*2.2*night*(.7+.3*n(v.xy*90.)); c+=vec3(.25,.33,.5)*pow(max(md,0.),90.)*.22*night;
            vec2 sp=v.xz/(1.+v.y)*190.; float st=h(floor(sp)); c+=vec3(.9,.93,1.)*step(.9955,st)*smoothstep(.45,.1,length(fract(sp)-.5))*night*(1.-cloud)*smoothstep(0.,.25,v.y)*(.6+.4*sin(uTime*3.+st*900.)); }
          if(v.y>.01){ vec2 p=v.xz/(v.y+.12)*1.15+uTime*.004; float q=fb(p+fb(p*1.7)*.6), k=smoothstep(1.-cloud*.98-.12,1.-cloud*.62+.16,q); float l=clamp((q-fb(p+sunDir.xz*.22+.0))*2.2+.55,0.,1.);
            vec3 lit=mix(hor*.75+zen*.2,sunC*.95+hor*.25,l); lit=mix(lit,vec3(.02,.028,.045)+hor*.25,night); lit=mix(lit,lit*.55,smoothstep(.75,1.,cloud)); c=mix(c,lit,k*smoothstep(.0,.16,v.y)*.94); }
          if(v.y<0.) c=mix(hor*.8,vec3(.055,.055,.035)*(1.-night*.85),smoothstep(0.,-.12,v.y)*(env>.5?1.:.4));
          gl_FragColor=vec4(c,1.); }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(3072, 3072); s.bias = -0.0004; s.normalBias = 0.05; Object.assign(s.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 1, far: 260 });
    scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x4a4030, 0.3); scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0x889999, 0.0025); this.pmrem = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), this.mat.clone()); this.envDome.material.uniforms = { ...this.mat.uniforms, env: { value: 1 } }; this.envScene.add(this.envDome); this.envAt = -99;
  }
  setShadow(size) { const s = this.sun.shadow; s.mapSize.set(size, size); s.map?.dispose(); s.map = null; }

  /** hour: 0..24; cam: posición de la cámara; indoor: 0..1 */
  update(hour, cam, dt, indoor) {
    this.rain = damp(this.rain, this.targetRain, 0.25, dt); this.cloud = damp(this.cloud, Math.max(this.targetCloud, this.targetRain * 0.97), 0.2, dt); this.indoor = damp(this.indoor, indoor, 2.6, dt);
    const lat = 0.749, dec = 0.262, H = ((hour - 12.35) / 24) * Math.PI * 2, el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
    let az = Math.acos(clamp((Math.sin(dec) - Math.sin(el) * Math.sin(lat)) / (Math.cos(el) * Math.cos(lat)), -1, 1)); if (H > 0) az = Math.PI * 2 - az; // desde el norte hacia el este
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const mh = H + Math.PI * 0.94, ml = 0.62 + 0.25 * Math.cos(mh), moon = this.mat.uniforms.moonDir.value.set(Math.sin(mh) * -0.8, ml, Math.cos(mh) * 0.55 + 0.3).normalize();
    const e = this.sunDir.y, day = smooth(-0.02, 0.32, e), tw = smooth(-0.2, 0.02, e), night = 1 - smooth(-0.19, 0.0, e), g = clamp((this.cloud - 0.45) * 1.8) * (1 - night), u = this.mat.uniforms;
    const zen = mixc(mixc(NIGHT.zen, DAWN.zen, tw), DAY.zen, day), hor = mixc(mixc(NIGHT.hor, DAWN.hor, tw), DAY.hor, day), sc = mixc(DAWN.sun, DAY.sun, smooth(0.02, 0.45, e));
    const gd = 0.12 + 0.88 * smooth(-0.1, 0.35, e); zen.lerp(GREY.zen.clone().multiplyScalar(gd * 0.62), g * 0.9); hor.lerp(GREY.hor.clone().multiplyScalar(gd * 0.8), g * 0.85);
    u.zen.value.copy(zen); u.hor.value.copy(hor); u.sunC.value.copy(sc); u.cloud.value = this.cloud; u.night.value = night; u.red.value = this.red; this.night = night; this.day = day;
    const useSun = e > -0.03, dir = this.lightDir.copy(useSun ? this.sunDir : moon); if (dir.y < 0.09) { dir.y = 0.09; dir.normalize(); }
    const sunI = 3.9 * smooth(-0.03, 0.16, e) * (1 - g * 0.82), moonI = 1.7 * smooth(-0.03, -0.16, e) * (1 - this.cloud * 0.55);
    this.sun.intensity = useSun ? sunI : moonI; this.sun.color.copy(useSun ? sc : NIGHT.sun);
    // el mapa de sombras sigue a la cámara ajustado al téxel para que no vibre
    const s = this.sun.shadow, tx = 116 / s.mapSize.x, right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up2 = dir.clone().cross(right), a = Math.round(cam.dot(right) / tx) * tx, b = Math.round(cam.dot(up2) / tx) * tx, c = cam.dot(dir);
    this.sun.target.position.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up2, b).addScaledVector(dir, c); this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 130); this.sun.target.updateMatrixWorld();
    const k = 1 - this.indoor * 0.62; this.scene.environmentIntensity = (1.25 + night * 0.6) * k; this.hemi.intensity = lerp(0.35, 0.8, day) * k * (1 - night * 0.35); this.hemi.color.copy(hor).lerp(C(0xffffff), 0.35 * (1 - night)); this.hemi.groundColor.set(0x3a2f22).multiplyScalar(0.25 + day * 0.75);
    const mist = smooth(8.6, 6.2, hour) * smooth(3.5, 5.5, hour); this.scene.fog.density = 0.0021 + this.rain * 0.0055 + mist * 0.006 + night * 0.0014 + (this.extraFog || 0); this.scene.fog.color.copy(hor).multiplyScalar(0.92).lerp(C(0x5a2412), this.red * 0.4);
    this.dome.position.copy(cam); U.uWet.value = damp(U.uWet.value, this.rain > 0.15 ? 1 : 0, this.rain > 0.15 ? 0.12 : 0.02, dt); U.uWind.value = 1 + this.rain * 1.6;
    if (Math.abs(hour - this.envAt) > 0.2 || Math.abs(this.cloud - (this.envCloud ?? 9)) > 0.08) { this.envAt = hour; this.envCloud = this.cloud; const old = this.env; this.env = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100, { size: 128 }); this.scene.environment = this.env.texture; old?.dispose(); }
  }
}
