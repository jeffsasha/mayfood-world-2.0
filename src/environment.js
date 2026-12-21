// Procedural HDR environments (no external HDRI files) and the lighting presets.
import * as THREE from 'three'; import { U } from './materials.js'; import { LITE } from './lite.js';
const skyMat = () => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, cloud: { value: 0 }, boxes: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
  fragmentShader: `varying vec3 d; uniform vec3 top,hor,gnd,sun,sunC; uniform float cloud,boxes;
  float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
  float bx(vec3 v,vec3 c,vec2 s){ c=normalize(c); vec3 u=normalize(cross(vec3(0,1,.01),c)),w=cross(c,u); float t=dot(v,c); if(t<=0.) return 0.; vec2 q=abs(vec2(dot(v,u),dot(v,w))/t); return smoothstep(s.x,s.x*.8,q.x)*smoothstep(s.y,s.y*.8,q.y); }
  void main(){ vec3 v=normalize(d); float y=v.y; vec3 c=y>0.?mix(hor,top,1.-exp(-3.4*max(y,0.))):mix(hor,gnd,smoothstep(0.,-.12,y));
   if(cloud>0.&&y>0.){ vec2 p=v.xz/(y+.12)*1.5; float k=smoothstep(.48,.82,fbm(p))*smoothstep(0.,.18,y)*cloud; c=mix(c,vec3(1.)*(hor*.55+sunC*.02+.28*length(hor)),k); }
   float s=max(0.,dot(v,normalize(sun))); c+=sunC*(pow(s,900.)*1.2+pow(s,24.)*.018);
   if(boxes>0.) c+=boxes*(vec3(1.,.98,.95)*3.2*bx(v,vec3(-.35,1.,.25),vec2(.75,.5))+vec3(.85,.92,1.)*1.5*bx(v,vec3(1.,.45,-.5),vec2(.3,.6))+vec3(1.,.96,.9)*1.5*bx(v,vec3(-1.,.35,.9),vec2(.5,.3)));
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }` });
const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
export const PRESETS = {
  studio: { label: 'Studio', top: C(0x3c444c, .55), hor: C(0x596068, .5), gnd: C(0x24272a, .5), bg: C(0x2f3133, 1.15), boxes: 1, cloud: 0, sunC: C(0xfff0dc), sunI: 6.6, sunD: [-.92, 1.02, -.16], env: .72, fade: [200, 400], int: .46, exp: .95, glow: 0 },
  day: { label: 'Daylight', top: C(0x1253b8, 1.25), hor: C(0xc3d6e6, 1.25), gnd: C(0x8d8a7e, .6), bg: C(0xb9d0e6, 1.4), boxes: 0, cloud: 1, sunC: C(0xfff1dd), sunI: 9, sunD: [.62, .86, .8], env: .9, fade: [360, 900], int: .3, exp: .8, glow: 3 },
  dusk: { label: 'Dusk', top: C(0x142540, .5), hor: C(0xb08570, .42), gnd: C(0x1a1a1e, .5), bg: C(0x4d4148, .42), boxes: 0, cloud: .5, sunC: C(0xffa76a), sunI: 1.0, sunD: [-1, .34, .62], env: 1.5, fade: [460, 900], int: .95, exp: 1.15, glow: .35 },
};
export class Environment {
  constructor(renderer, scene, shadowSize) {
    this.r = renderer; this.scene = scene; this.pm = new THREE.PMREMGenerator(renderer); this.cache = {};
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat()); this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); const s = this.sun.shadow; this.sun.castShadow = true; const mx = Math.min(renderer.capabilities.maxTextureSize, shadowSize); s.mapSize.set(mx, mx); Object.assign(s.camera, { left: -300, right: 300, top: 235, bottom: -235, near: 50, far: 1100 }); s.bias = -.0004; s.normalBias = .28; s.radius = 2.4; scene.add(this.sun, this.sun.target);
    if (LITE) { this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.hemi); } // phones: sky and bounce light without an environment map
  }
  shadowSize(n) { const s = this.sun.shadow; n = Math.min(this.r.capabilities.maxTextureSize, n); if (s.mapSize.x === n) return; s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
  set(name, sunD) { // sunD overrides the preset direction (the walkthrough puts the sun behind the dock wall)
    const p = { ...PRESETS[name] }; if (sunD) p.sunD = sunD; const u = this.sky.material.uniforms; this.name = name;
    const load = (m, vis) => { m.top.value = vis || name !== 'day' ? p.top : p.top.clone().lerp(C(0x8fa3b8, .8), .6); m.hor.value = p.hor; m.gnd.value = vis ? p.bg : p.gnd; if (vis) m.hor.value = p.bg; m.sun.value.set(...p.sunD); m.sunC.value.copy(p.sunC).multiplyScalar(name === 'studio' ? 0 : 6); m.cloud.value = p.cloud; m.boxes.value = p.boxes; };
    if (LITE) { const [a, b, k] = { studio: [0xf0eef0, 0x8f8a84, 2.1], day: [0xc3dcff, 0xb0a890, 3.4], dusk: [0xb79a98, 0x4a4650, 1.5] }[name]; this.hemi.color.set(a); this.hemi.groundColor.set(b); this.hemi.intensity = k; }
    else if (!this.cache[name]) { const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), skyMat()); load(q.material.uniforms); s.add(q); this.cache[name] = this.pm.fromScene(s, 0.012, 1, 100).texture; }
    load(u, true); this.sky.visible = LITE || name !== 'studio'; if (LITE && name === 'studio') { u.top.value = p.bg; u.boxes.value = 0; } this.scene.background = !LITE && name === 'studio' ? p.bg : null; this.scene.environment = this.cache[name] || null; this.scene.environmentIntensity = p.env;
    this.r.toneMappingExposure = p.exp; this.sun.color.copy(p.sunC); this.sun.intensity = p.sunI; this.sun.position.set(...p.sunD).normalize().multiplyScalar(560); U.uBg.value.copy(p.bg); U.uGlow.value.set(0xdde8f4).multiplyScalar(p.glow); U.uFade.value.set(...p.fade); return p;
  }
}
