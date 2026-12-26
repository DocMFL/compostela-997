// Posprocesado propio: oclusión ambiental y rayos de sol a media resolución, resplandor y gradación de color.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const VS = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }';

export class Post {
  constructor(renderer) {
    this.r = renderer; this.quality = 'alta'; this.scale = 1;
    const ht = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...ht, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.ao = new THREE.WebGLRenderTarget(4, 4, { ...ht, depthBuffer: false }); this.ao2 = this.ao.clone(); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.32, 0.55, 0.95);
    this.mAO = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { tD: { value: null }, tC: { value: null }, pi: { value: new THREE.Matrix4() }, p: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3() }, rays: { value: 0 }, on: { value: 1 } },
      vertexShader: VS, fragmentShader: `varying vec2 vU; uniform sampler2D tD,tC; uniform mat4 pi,p; uniform vec2 px; uniform vec3 sun; uniform float rays,on;
        vec3 P(vec2 u){ vec4 q=pi*vec4(vec3(u,texture2D(tD,u).x)*2.-1.,1.); return q.xyz/q.w; } float ign(vec2 q){ return fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715)))); }
        void main(){ float d=texture2D(tD,vU).x; float ao=1.; float j=ign(gl_FragCoord.xy);
          if(on>.5&&d<.99999){ vec3 c=P(vU); vec3 r=P(vU+vec2(px.x,0.)),l=P(vU-vec2(px.x,0.)),t=P(vU+vec2(0.,px.y)),b=P(vU-vec2(0.,px.y)); vec3 dx=abs(r.z-c.z)<abs(l.z-c.z)?r-c:c-l, dy=abs(t.z-c.z)<abs(b.z-c.z)?t-c:c-b; vec3 n=normalize(cross(dx,dy));
            float R=.75, sc=min(.12,R*p[1][1]*.5/-c.z), occ=0.; for(int i=0;i<12;i++){ float f=(float(i)+j)/12., a=float(i)*2.39996+j*6.283; vec2 o=vec2(cos(a),sin(a))*sqrt(f)*sc*vec2(px.x/px.y,1.); vec3 v=P(vU+o)-c; float L=length(v); occ+=max(0.,dot(n,v)/(L+.0001)-.09)*smoothstep(R*1.6,R*.3,L); }
            ao=1.-clamp(occ/12.*1.7,0.,.8); ao=mix(ao,1.,smoothstep(45.,90.,-c.z)); }
          float g=0.; if(rays>.01){ vec2 s=(sun.xy-vU)*.9/20.; vec2 u=vU+s*j; for(int i=0;i<20;i++){ if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.) g+=step(.99999,texture2D(tD,u).x)*(1.-float(i)/20.)*min(dot(texture2D(tC,u).rgb,vec3(.33)),2.); u+=s; } g=g/20.*rays; }
          gl_FragColor=vec4(ao,g,0.,1.); }`,
    });
    this.mBlur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(0.06, 2400) } }, vertexShader: VS, fragmentShader: 'varying vec2 vU; uniform sampler2D t,tD; uniform vec2 px,nf; float Z(vec2 u){ float d=texture2D(tD,u).x*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); } void main(){ float z=Z(vU); vec2 s=vec2(0.); float w=0., g=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 u=vU+(vec2(x,y)+.5)*px; vec2 v=texture2D(t,u).xy; float k=1./(.02+abs(Z(u)-z)/z*12.); s.x+=v.x*k; w+=k; g+=v.y; } gl_FragColor=vec4(s.x/w,g/16.,0.,1.); }' });
    this.mOut = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { t: { value: null }, tA: { value: null }, time: { value: 0 }, exp: { value: 1 }, hurt: { value: 0 }, desat: { value: 0 }, blur: { value: 0 }, fade: { value: 0 }, red: { value: 0 }, sunC: { value: new THREE.Color(1, 0.8, 0.55) }, res: { value: new THREE.Vector2() } },
      vertexShader: VS, fragmentShader: `varying vec2 vU; uniform sampler2D t,tA; uniform float time,exp,hurt,desat,blur,fade,red; uniform vec3 sunC; uniform vec2 res;
        vec3 aces(vec3 x){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(b*x,0.,1.); }
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec2 q=vU-.5; vec3 c=texture2D(t,vU).rgb; if(blur>.01){ vec3 s=c; for(int i=1;i<9;i++){ float a=float(i)*2.4; s+=texture2D(t,vU+vec2(cos(a),sin(a))*sqrt(float(i))*blur*.0035).rgb; } c=s/9.; }
          vec2 A=texture2D(tA,vU).xy; c*=mix(1.,A.x,.9); c+=sunC*A.y; c=aces(c*exp*1.08); c=pow(c,vec3(1./2.2));
          float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,.93-desat*.75); c=mix(c,c*c*(3.-2.*c),.24); c=mix(c*vec3(.97,1.,1.045),c*vec3(1.045,1.005,.94),smoothstep(.1,.75,l));
          float v=dot(q,q); c*=1.-v*.62; c=mix(c,vec3(.35,.01,.0)*(.35+l),hurt*smoothstep(.08,.5,v)); c+=(h(vU*res+time)-.5)*.018; gl_FragColor=vec4(c*(1.-fade),1.); }`,
    });
    this.q = new FullScreenQuad();
  }
  setSize(w, h, quality) {
    this.quality = quality ?? this.quality; const k = { baja: 0.7, media: 0.9, alta: 1, ultra: 1 }[this.quality], pr = Math.min(devicePixelRatio, this.quality === 'ultra' ? 2 : 1.25) * k; this.r.setPixelRatio(pr); this.r.setSize(w, h);
    const W = Math.floor(w * pr), H = Math.floor(h * pr), ms = { baja: 0, media: 2, alta: 4, ultra: 4 }[this.quality]; if (this.rt.samples !== ms) { this.rt.dispose(); this.rt.samples = ms; } this.rt.setSize(W, H); this.ao.setSize(W >> 1, H >> 1); this.ao2.setSize(W >> 1, H >> 1); this.bloom.setSize(W, H);
    this.mAO.uniforms.px.value.set(2 / W, 2 / H); this.mBlur.uniforms.px.value.set(2 / W, 2 / H); this.mOut.uniforms.res.value.set(W, H);
  }
  pass(m, target) { this.q.material = m; this.r.setRenderTarget(target); this.q.render(this.r); }
  render(scene, camera, sunDir, sunK) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    const u = this.mAO.uniforms, s = sunDir.clone().multiplyScalar(500).add(camera.position).project(camera), front = sunDir.dot(camera.getWorldDirection(new THREE.Vector3())); u.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, 0);
    u.tD.value = this.rt.depthTexture; u.tC.value = this.rt.texture; u.pi.value.copy(camera.projectionMatrixInverse); u.p.value.copy(camera.projectionMatrix); u.on.value = this.quality === 'baja' ? 0 : 1; u.rays.value = this.quality === 'baja' ? 0 : Math.max(0, front - 0.25) * sunK * 0.42;
    this.pass(this.mAO, this.ao); this.mBlur.uniforms.t.value = this.ao.texture; this.mBlur.uniforms.tD.value = this.rt.depthTexture; this.mBlur.uniforms.nf.value.set(camera.near, camera.far); this.pass(this.mBlur, this.ao2);
    if (this.quality !== 'baja') this.bloom.render(r, null, this.rt, 0, false);
    this.mOut.uniforms.t.value = this.rt.texture; this.mOut.uniforms.tA.value = this.ao2.texture; this.pass(this.mOut, null);
  }
}
