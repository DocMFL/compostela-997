// Posprocesado AAA optimizado: SSAO multiescala rápido, rayos crepusculares, bloom a media resolución, FXAA + nitidez CAS, Bokeh DoF y gradación gótica estilo The Witcher 3.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const VS = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }';

export class Post {
  constructor(renderer) {
    this.r = renderer; this.quality = 'alta'; this.scale = 1;
    const ht = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...ht, samples: 0, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.ao = new THREE.WebGLRenderTarget(4, 4, { ...ht, depthBuffer: false }); this.ao2 = this.ao.clone();
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.34, 0.58, 0.86);
    this.mAO = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tD: { value: null }, tC: { value: null }, pi: { value: new THREE.Matrix4() }, p: { value: new THREE.Matrix4() },
        px: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3() }, rays: { value: 0 }, on: { value: 1 },
      },
      vertexShader: VS,
      fragmentShader: `varying vec2 vU; uniform sampler2D tD,tC; uniform mat4 pi,p; uniform vec2 px; uniform vec3 sun; uniform float rays,on;
        vec3 P(vec2 u){ vec4 q=pi*vec4(vec3(u,texture2D(tD,u).x)*2.-1.,1.); return q.xyz/q.w; }
        float ign(vec2 q){ return fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715)))); }
        void main(){
          float d=texture2D(tD,vU).x; float ao=1.; float j=ign(gl_FragCoord.xy);
          if(on>.5&&d<.99999){
            vec3 c=P(vU);
            if(-c.z<92.){
              vec3 r=P(vU+vec2(px.x,0.)),l=P(vU-vec2(px.x,0.)),t=P(vU+vec2(0.,px.y)),b=P(vU-vec2(0.,px.y));
              vec3 dx=abs(r.z-c.z)<abs(l.z-c.z)?r-c:c-l, dy=abs(t.z-c.z)<abs(b.z-c.z)?t-c:c-b;
              vec3 n=normalize(cross(dx,dy));
              float R=.96, sc=min(.13,R*p[1][1]*.5/-c.z), occ=0.;
              // Oclusión multiescala de 8 muestras con ruido IGN (contacto fino + volumen)
              for(int i=0;i<8;i++){
                float f=(float(i)+j)/8., a=float(i)*2.39996+j*6.283;
                float rad=(i<3?f*.42:f)*sc;
                vec2 o=vec2(cos(a),sin(a))*sqrt(max(rad,.0001))*vec2(px.x/px.y,1.);
                vec3 v=P(vU+o)-c; float L=length(v);
                float range=i<3?R*.68:R*1.85;
                occ+=max(0.,dot(n,v)/(L+.0001)-.07)*smoothstep(range,range*.18,L)*(i<3?1.45:1.05);
              }
              ao=1.-clamp(occ/8.*2.15,0.,.88);
              ao=mix(ao,1.,smoothstep(48.,92.,-c.z));
            }
          }
          float g=0.;
          if(rays>.008){
            vec2 s=(sun.xy-vU)*.92/14.; vec2 u=vU+s*j;
            for(int i=0;i<14;i++){
              if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){
                float sky=step(.99998,texture2D(tD,u).x);
                float w=pow(1.-float(i)/14.,1.3);
                g+=sky*w*min(dot(texture2D(tC,u).rgb,vec3(.36,.34,.30)),2.6);
              }
              u+=s;
            }
            g=g/14.*rays;
          }
          gl_FragColor=vec4(ao,g,0.,1.);
        }`,
    });
    this.mBlur = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { t: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(0.06, 2400) } },
      vertexShader: VS,
      fragmentShader: `varying vec2 vU; uniform sampler2D t,tD; uniform vec2 px,nf;
        float Z(vec2 u){ float d=texture2D(tD,u).x*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); }
        void main(){
          float z=Z(vU); float s=0., w=0., g=0.;
          for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
            vec2 u=vU+vec2(x,y)*px*1.35; vec2 v=texture2D(t,u).xy;
            float k=1./(.02+abs(Z(u)-z)/max(z,.05)*12.);
            s+=v.x*k; w+=k; g+=v.y;
          }
          gl_FragColor=vec4(s/w,g/9.,0.,1.);
        }`,
    });
    this.mOut = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        t: { value: null }, tA: { value: null }, tD: { value: null }, nf: { value: new THREE.Vector2(0.06, 2400) },
        time: { value: 0 }, exp: { value: 1 }, hurt: { value: 0 }, desat: { value: 0 }, blur: { value: 0 },
        fade: { value: 0 }, red: { value: 0 }, dof: { value: 0 }, focus: { value: 2.2 }, ca: { value: 0 },
        sunC: { value: new THREE.Color(1, 0.82, 0.56) }, res: { value: new THREE.Vector2() },
      },
      vertexShader: VS,
      fragmentShader: `varying vec2 vU; uniform sampler2D t,tA,tD; uniform vec2 nf,res;
        uniform float time,exp,hurt,desat,blur,fade,red,dof,focus,ca; uniform vec3 sunC;
        float Z(vec2 u){ float d=texture2D(tD,u).x*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); }
        float lum(vec3 x){ return dot(x,vec3(.299,.587,.114)); }
        vec3 aces(vec3 x){
          mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),
               b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
          x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(b*x,0.,1.);
        }
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          vec2 px=1./max(res,vec2(1.)), q=vU-.5; float v=dot(q,q);
          vec3 cM=texture2D(t,vU).rgb;
          vec3 cN=texture2D(t,vU+vec2(0.,px.y)).rgb, cS=texture2D(t,vU-vec2(0.,px.y)).rgb;
          vec3 cE=texture2D(t,vU+vec2(px.x,0.)).rgb, cW=texture2D(t,vU-vec2(px.x,0.)).rgb;
          // FXAA rápido en bordes de alto contraste + nitidez adaptativa (CAS) en texturas
          float lM=lum(cM), lN=lum(cN), lS=lum(cS), lE=lum(cE), lW=lum(cW);
          float lMin=min(lM,min(min(lN,lS),min(lE,lW))), lMax=max(lM,max(max(lN,lS),max(lE,lW)));
          float lRng=lMax-lMin;
          vec3 c=cM;
          if(lRng>max(.06,lMax*.18)){
            float horiz=abs(lN+lS-2.*lM), vert=abs(lE+lW-2.*lM);
            vec2 dir=horiz>=vert?vec2(0.,px.y):vec2(px.x,0.);
            float grad1=horiz>=vert?abs(lN-lM):abs(lE-lM);
            float grad2=horiz>=vert?abs(lS-lM):abs(lW-lM);
            vec2 off=(grad1>=grad2?dir:-dir)*.42;
            c=mix(cM,texture2D(t,vU+off).rgb,.65);
          } else {
            // Realce de micro-detalle en piedra, madera y cota de malla (Contrast Adaptive Sharpening)
            vec3 avg=(cN+cS+cE+cW)*.25;
            c=max(vec3(0.),cM+(cM-avg)*.48);
          }
          // Aberración cromática óptica sutil en impactos / cinemáticas
          float caAmt=(ca*.0035+hurt*.0065)*smoothstep(.05,.55,v);
          if(caAmt>.0002){
            vec2 dir=q*caAmt;
            c.r=texture2D(t,vU+dir).r;
            c.b=texture2D(t,vU-dir).b;
          }
          // Profundidad de campo cinematográfica (Bokeh DoF) para diálogos y cinemáticas
          float coc=0.;
          if(dof>.01){
            float zc=Z(vU);
            float farCoc=smoothstep(focus*1.12,focus*3.5+4.2,zc);
            float nearCoc=smoothstep(focus*.55,max(.12,focus*.18),zc)*.45;
            coc=clamp(max(farCoc,nearCoc),0.,1.)*dof;
          }
          float totBlur=max(blur,coc*2.4);
          if(totBlur>.02){
            vec3 s=c; float wsum=1.; vec2 asp=vec2(res.y/max(res.x,1.),1.);
            float rMax=totBlur*.0036;
            for(int i=1;i<11;i++){
              float fi=float(i); float a=fi*2.39996;
              vec2 off=vec2(cos(a),sin(a))*sqrt(fi/10.)*rMax*asp;
              vec2 uv2=clamp(vU+off,vec2(.001),vec2(.999));
              float w=1.;
              if(dof>.01&&blur<.02){ float z2=Z(uv2); w=smoothstep(focus*.88,focus*1.25,z2)+.15; }
              s+=texture2D(t,uv2).rgb*w; wsum+=w;
            }
            c=s/wsum;
          }
          // Oclusión ambiental profunda + haces crepusculares
          vec2 A=texture2D(tA,vU).xy;
          c*=mix(1.,A.x,.96);
          c+=sunC*A.y*1.28;
          // Curva fílmica ACES + gradación gótica oscura (estilo The Witcher 3: sombras pizarra/musgo frías, luces ámbar cálidas)
          c=aces(c*exp*1.04);
          c=pow(c,vec3(1./2.2));
          float l=lum(c);
          c=mix(vec3(l),c,.94-desat*.74);
          // Contraste dramático S-curve (negros góticos con detalle, highlights dorados)
          c=mix(c,c*c*(3.-2.*c),.38);
          c=mix(c*vec3(.86,.93,1.03),c*vec3(1.09,1.01,.88),smoothstep(.08,.70,l));
          // Viñeta gótica, sangre/daño y grano fílmico sutil
          c*=1.-v*.72;
          c=mix(c,vec3(.42,.01,.0)*(.35+l),hurt*smoothstep(.06,.5,v));
          c+=(h(vU*res+time)-.5)*.015;
          gl_FragColor=vec4(c*(1.-fade),1.);
        }`,
    });
    this.q = new FullScreenQuad();
  }
  setSize(w, h, quality) {
    this.quality = quality ?? this.quality;
    const k = { baja: 0.7, media: 0.84, alta: 0.96, ultra: 1.0 }[this.quality] ?? 0.96;
    const pr = Math.min(devicePixelRatio || 1, this.quality === 'ultra' ? 1.5 : 1.15) * k;
    this.r.setPixelRatio(pr); this.r.setSize(w, h);
    const W = Math.max(4, Math.floor(w * pr)), H = Math.max(4, Math.floor(h * pr));
    const ms = this.quality === 'ultra' ? 2 : 0;
    if (this.rt.samples !== ms) { this.rt.dispose(); this.rt.samples = ms; }
    this.rt.setSize(W, H);
    this.ao.setSize(Math.max(4, W >> 1), Math.max(4, H >> 1));
    this.ao2.setSize(Math.max(4, W >> 1), Math.max(4, H >> 1));
    this.bloom.setSize(Math.max(4, W >> 1), Math.max(4, H >> 1));
    this.mAO.uniforms.px.value.set(2 / W, 2 / H);
    this.mBlur.uniforms.px.value.set(2 / W, 2 / H);
    this.mOut.uniforms.res.value.set(W, H);
  }
  pass(m, target) { this.q.material = m; this.r.setRenderTarget(target); this.q.render(this.r); }
  render(scene, camera, sunDir, sunK, sunCol) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    const u = this.mAO.uniforms, s = sunDir.clone().multiplyScalar(500).add(camera.position).project(camera), front = sunDir.dot(camera.getWorldDirection(new THREE.Vector3()));
    u.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, 0);
    u.tD.value = this.rt.depthTexture; u.tC.value = this.rt.texture; u.pi.value.copy(camera.projectionMatrixInverse); u.p.value.copy(camera.projectionMatrix);
    u.on.value = this.quality === 'baja' ? 0 : 1;
    u.rays.value = this.quality === 'baja' ? 0 : Math.max(0, front - 0.1) * Math.max(0.18, sunK) * 0.68;
    if (this.quality !== 'baja') {
      this.pass(this.mAO, this.ao);
      this.mBlur.uniforms.t.value = this.ao.texture; this.mBlur.uniforms.tD.value = this.rt.depthTexture; this.mBlur.uniforms.nf.value.set(camera.near, camera.far);
      this.pass(this.mBlur, this.ao2);
      this.bloom.render(r, null, this.rt, 0, false);
    }
    const mo = this.mOut.uniforms;
    mo.t.value = this.rt.texture; mo.tA.value = this.quality === 'baja' ? this.ao.texture : this.ao2.texture; mo.tD.value = this.rt.depthTexture; mo.nf.value.set(camera.near, camera.far);
    if (sunCol) mo.sunC.value.copy(sunCol);
    this.pass(this.mOut, null);
  }
}
