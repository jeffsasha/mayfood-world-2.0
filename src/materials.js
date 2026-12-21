import * as THREE from 'three';
import { makeTextures, facade } from './textures.js'; import { Surfaces } from './pbr.js'; import { LITE } from './lite.js';
// uniforms shared by every patched material
export const U = {
  uIrr: { value: null }, uSkyV: { value: null }, uVolMin: { value: new THREE.Vector3() }, uVolSize: { value: new THREE.Vector3(1, 1, 1) },
  uMaxI: { value: 1 }, uMaxS: { value: 1 }, uInt: { value: 1 }, uIntCol: { value: new THREE.Color(1, .955, .89) }, uRoofOpen: { value: 1 },
  uPoche: { value: new THREE.Color(0x2b3034) }, uBg: { value: new THREE.Color(0x101214) }, uFade: { value: new THREE.Vector2(330, 620) }, uTime: { value: 0 }, uDim: { value: 0 }, uFlat: { value: 0 },
};
export const section = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e4), new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e4), new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4)];
// Moving objects are drawn into two extra depth maps every frame (src/shadows.js): uDyn along the sun, uTop straight down for
// the ceiling lights. The building's own shadow map can then stay static.
Object.assign(U, { uLite: { value: 0 }, uDyn: { value: null }, uDynM: { value: new THREE.Matrix4() }, uDynOn: { value: 0 }, uTop: { value: null }, uTopOn: { value: 0 },
  uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uDoors: { value: new Float32Array(15) }, uGlow: { value: new THREE.Color(0, 0, 0) }, uDetail: { value: 1 } });
const DIR_SHADOW = /(getShadow\( directionalShadowMap[^;]*);/;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(DIR_SHADOW, '$1; directLight.color *= dynSun();');
const DOORX = [33.6, 46.5, 59.6, 72.5, 85.6, 98.6, 254.6, 267.5, 280.4, 293.4, 306.5, 319.5, 332.6, 345.7, 121].map((x) => (x - 183).toFixed(1));
const FS_HEAD = `#include <common>
  precision highp sampler2DShadow;
  varying vec3 vWP,vLP,vLN; varying vec4 vEd; varying float vSeed;
  uniform highp sampler3D uIrr,uSkyV; uniform vec3 uVolMin,uVolSize,uIntCol,uPoche,uBg,uGlow; uniform float uLite,uMaxI,uMaxS,uInt,uRoofOpen,uDis,uTime,uDim,uFlat,uDynOn,uTopOn,uReflOn,uDetail,uDoors[15]; uniform vec2 uFade;
  uniform sampler2DShadow uDyn; uniform sampler2D uTop,uRefl; uniform mat4 uDynM,uReflM;
  float shE(vec4 t,float mx,vec3 n){ float l=t.r*t.r*mx; return max(0.,l*(1.+dot((t.gba-.5)*4.,n))); }
  float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn2(vec2 p){ vec2 i=floor(p),u=p-i; u=u*u*(3.-2.*u); return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x),mix(hash12(i+vec2(0,1)),hash12(i+1.),u.x),u.y); }
  float dynSun(){ if(uDynOn<.5) return 1.; vec4 c=uDynM*vec4(vWP,1.); c.z-=.0007; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.; float s=0.; vec2 t=1.25/vec2(textureSize(uDyn,0)); if(uLite>.5){ for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1))-.5; s+=texture(uDyn,vec3(c.xy+o*t*1.6,c.z)); } return s*.25; } /* phones: 4 filtered taps */ for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s+=texture(uDyn,vec3(c.xy+vec2(x,y)*t,c.z)); return s/9.; }
  // soft occlusion of the overhead fixtures by whatever moves below them: wider and lighter the higher the blocker
  float topShade(vec3 p,vec3 n){ if(uTopOn<.5) return 1.; float o=0.,w=0.; int N=uLite>.5?8:20; for(int i=0;i<20;i++){ if(i>=N) break; float r=sqrt((float(i)+.5)/float(N))*4.2,a=float(i)*2.39996; vec2 d=r*vec2(cos(a),sin(a)); vec2 q=(p.xz+d+n.xz*.3-vec2(-190.,-100.))/vec2(380.,200.); q.y=1.-q.y; float h=30.-texture2D(uTop,q).r*31.-p.y; float k=1./(1.+r*.9); w+=k; if(h>.22) o+=k*(1.-smoothstep(.35,1.,r/(.85*h+.55)))/(1.+h*.075); } return 1.-.82*clamp(o/w*1.35,0.,1.)*smoothstep(-.35,.5,n.y); }
  vec3 pNrm(vec3 sp,vec3 n,vec2 dh,float fd){ vec3 X=normalize(dFdx(sp)),Y=normalize(dFdy(sp)); X=dFdx(sp); Y=dFdy(sp); vec3 R1=cross(Y,n),R2=cross(n,X); float D=dot(X,R1)*fd; vec3 g=sign(D)*(dh.x*R1+dh.y*R2); return normalize(abs(D)*n-g); }
  mat3 cotan(vec3 N,vec3 p,vec2 uv){ vec3 a=dFdx(p),b=dFdy(p); vec2 c=dFdx(uv),d=dFdy(uv); vec3 e=cross(b,N),f=cross(N,a); vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y; float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); return mat3(T*m,B*m,N); }`;
// ── phone shader: colour map, sun with one soft shadow lookup, sky light, and the baked interior light volumes. No detail maps,
// normal maps, reflections or procedural wear. `discard` is compiled in only where a surface really dissolves or is cut: on
// Apple GPUs any shader that can discard loses hidden-surface removal, so every hidden layer behind it gets shaded too.
const LHEAD = `#include <common>
  varying vec3 vWP; uniform highp sampler3D uIrr,uSkyV; uniform vec3 uVolMin,uVolSize,uIntCol,uPoche,uBg; uniform float uMaxI,uMaxS,uInt,uRoofOpen,uDis,uDim,uFlat,uDetail; uniform vec2 uFade;
  float shE(vec4 t,float mx,vec3 n){ float l=t.r*t.r*mx; return max(0.,l*(1.+dot((t.gba-.5)*4.,n))); }
  float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }`;
const LVN = 'float vn2(vec2 p){ vec2 i=floor(p),u=p-i; u=u*u*(3.-2.*u); return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x),mix(hash12(i+vec2(0,1)),hash12(i+1.),u.x),u.y); }';
const all = []; let cutting = false;
export function sectionCut(on) { if (!LITE || on === cutting) return; cutting = on; for (const m of all) planesOf(m); } // clip planes join the shaders only while a section is in use
const planesOf = (m) => { const o = m.po; m.clippingPlanes = [...(cutting && !o.noClip ? section : []), ...(o.planes || [])]; };
function patchLite(m, o) {
  m.po = o; m.userData.dis = { value: 0 }; planesOf(m); m.clipShadows = true; all.push(m); if (o.poche) m.side = THREE.DoubleSide; const pe = !!o.person;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, { uDis: m.userData.dis }, o.uni || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;${pe ? 'varying vec3 vLP;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w_=vec4(transformed,1.);${pe ? ' vLP=position;' : ''}
      #ifdef USE_INSTANCING
      w_=instanceMatrix*w_;
      #endif
      vWP=(modelMatrix*w_).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', LHEAD + (pe ? 'varying vec3 vLP;' + LVN + (o.head || '') : ''))
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + (m.userData.fades ? '\nif(uDis>0. && hash12(gl_FragCoord.xy)<uDis) discard;' : ''))
      .replace('#include <map_fragment>', `#include <map_fragment>
      ${o.macro ? 'diffuseColor.rgb*=mix(1.,texture2D(map,vMapUv*.137).g*1.45,.55);' : ''}${pe ? 'vec4 dT_=vec4(.5);' + o.albedo : ''}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${o.leaf ? 'normal=normalize(vNormal);' : ''}`)
      .replace('#include <aomap_fragment>', `{ vec3 wn=inverseTransformDirection(normal,viewMatrix),p=vWP+wn*1.7;
        if(abs(p.x)<182.6&&abs(p.z)<92.1&&p.y>-.4&&p.y<37.){ float inB=1.-smoothstep(33.,37.,p.y); vec3 q=(p-uVolMin)/uVolSize; vec4 a=textureLod(uSkyV,q,0.),b=textureLod(uIrr,q,0.);
          float vis=clamp(shE(a,uMaxS,wn)/(.62+.5*wn.y),0.,1.15)*uRoofOpen+.015; vis=mix(1.,vis,inB*(1.-uFlat)); reflectedLight.indirectDiffuse*=vis;
          reflectedLight.indirectDiffuse+=shE(b,uMaxI,wn)*uInt*uIntCol*inB*BRDF_Lambert(diffuseColor.rgb); } }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      ${o.poche ? 'if(!gl_FrontFacing) gl_FragColor=vec4(uPoche,1.);' : ''}
      ${o.fade ? 'gl_FragColor.rgb=mix(gl_FragColor.rgb,uBg,smoothstep(uFade.x,uFade.y,length((vWP.xz-vec2(10.,-8.))*vec2(.86,1.)))); gl_FragColor.rgb=mix(gl_FragColor.rgb,uBg*.8,uDim);' : ''}`); };
  m.customProgramCacheKey = () => `L${+!!o.macro}${+!!o.leaf}${+!!o.poche}${+!!o.fade}${+pe}${+!!m.userData.fades}`; return m;
}
// the desktop material description reduced to what the phone shader reads
const lambert = (p) => { const k = {}; for (const n of ['name', 'color', 'map', 'transparent', 'opacity', 'depthWrite', 'side', 'alphaTest', 'vertexColors', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'emissive', 'emissiveIntensity']) if (p[n] !== undefined) k[n] = p[n]; return new THREE.MeshLambertMaterial(k); };
export function patch(m, o = {}) {
  if (LITE) return patchLite(m.isMeshLambertMaterial ? m : lambert(m), o);
  m.po = o; m.userData.dis = { value: 0 }; m.clippingPlanes = [...(o.noClip ? [] : section), ...(o.planes || [])]; m.clipShadows = true;
  if (o.poche) m.side = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uDis: m.userData.dis }); if (o.det) s.uniforms.uDet = { value: o.det }; if (o.uni) Object.assign(s.uniforms, o.uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _edge; varying vec3 vWP,vLP,vLN; varying vec4 vEd; varying float vSeed;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w_ = vec4(transformed,1.); vLP=position; vLN=normal; vEd=_edge; vSeed=0.;
      #ifdef USE_INSTANCING
      w_ = instanceMatrix*w_; vSeed=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.98,78.23,37.71)))*4375.85);
      #endif
      vWP = (modelMatrix*w_).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FS_HEAD + (o.det ? '\nuniform sampler2D uDet;' : '') )
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>' + (o.head || ''))
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if(uDis>0. && hash12(gl_FragCoord.xy)<uDis) discard;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      ${o.macro ? 'diffuseColor.rgb *= mix(1., texture2D(map, vMapUv*.137).g*1.45, .55);' : ''}
      ${o.leaf ? 'diffuseColor.rgb *= mix(vec3(1.),vec3(.82,.95,.8),hash12(floor(vWP.xz*.05)));' : ''}
      ${o.bev ? `float ed_=min(min(vEd.x,vEd.y),min(vEd.z,vEd.w))-1.,bR_=${o.bev.toFixed(4)},eF_=1.-smoothstep(.25,1.1,fwidth(ed_)/bR_); if(vEd.x<.5){ ed_=9.; eF_=0.; } float eM_=(1.-smoothstep(0.,bR_*1.3,ed_))*eF_*uDetail;` : ''}
      ${o.det ? `vec3 lA_=abs(vLN); vec2 dU_=(lA_.y>lA_.x&&lA_.y>lA_.z?vLP.xz:lA_.x>lA_.z?vLP.zy:vLP.xy)*${(1 / (o.ds || 2)).toFixed(4)}+vSeed*vec2(3.7,9.1); vec4 dT_=texture2D(uDet,dU_); diffuseColor.rgb*=1.+(dT_.a-.5)*${(o.dc ?? .5).toFixed(2)}*uDetail;` : ''}
      ${o.grime ? `{ float g_=smoothstep(${(+o.grime).toFixed(2)},0.,vWP.y)*smoothstep(.25,.8,vn2(vWP.xz*1.7+vWP.y*2.)*.6+vn2(vWP.xz*9.+vWP.y*5.)*.5); if(vWP.y>-.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.16,.145),g_*.24*uDetail); }` : ''}
      ${o.bev ? (o.wear ? 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+.03,eM_*.45);' : 'diffuseColor.rgb*=1.-eM_*.22;') : ''}
      ${o.albedo || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${o.det ? `roughnessFactor=clamp(roughnessFactor*(1.+(dT_.b-.5)*${(o.dr ?? 1).toFixed(2)}*uDetail),.04,1.);` : ''}${o.rough || ''}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      ${o.leaf ? 'normal=normalize(vNormal); nonPerturbedNormal=normal;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${o.det ? `{ vec2 q_=(dT_.rg*2.-1.)*${(o.dn ?? 1).toFixed(2)}*uDetail${o.dnv ? '*' + o.dnv : ''}; normal=normalize(cotan(normal,-vViewPosition,dU_)*vec3(q_,1.)); }` : ''}
      ${o.bev ? `{ float k_=max(0.,bR_-ed_); float h_=-k_*k_/(2.*bR_)*1.1*eF_*uDetail; normal=pNrm(-vViewPosition,normal,vec2(dFdx(h_),dFdy(h_)),faceDirection); }` : ''}
      ${o.normal || ''}`)
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 p=vWP+wn*1.7; float ao_=1.;
      #ifdef USE_AOMAP
        ao_=ambientOcclusion;
      #endif
        float inB=step(abs(p.x),182.6)*step(abs(p.z),92.1)*step(-.4,p.y)*(1.-smoothstep(33.,37.,p.y));
        if(inB>0.){ vec3 q=(p-uVolMin)/uVolSize; vec4 a=texture(uSkyV,q), b=texture(uIrr,q); float ts=uFlat>.5?1.:${o.self ? 'mix(1.,topShade(vWP,wn),.45)' : 'topShade(vWP,wn)'};
          float vis=clamp(shE(a,uMaxS,wn)/(.62+.5*wn.y),0.,1.15)*uRoofOpen+.015; vis=mix(1.,vis,inB*(1.-uFlat));
          reflectedLight.indirectDiffuse*=vis*mix(1.,ts,.75); reflectedLight.indirectSpecular*=mix(1.,min(1.,vis*1.1+.06*uInt),inB);
          vec3 e=shE(b,uMaxI,wn)*uInt*uIntCol*inB*ts;
          // daylight through open dock doors: rectangles 9 x 10 ft (drive-in 12 x 14) on the plane z=-92.5
          if(uGlow.r>0.&&vWP.z<-10.){ for(int i=0;i<15;i++){ float w=uDoors[i]; if(w<.02) continue; const float dx[15]=float[15](${DOORX.map((v) => (v.includes('.') ? v : v + '.')).join(',')}); float hh=i==14?14.:10.; vec3 c=vec3(dx[i],hh*w*.5,-92.); vec3 d=c-vWP; float r2=dot(d,d); vec3 l=d/sqrt(r2); e+=uGlow*w*(i==14?168.:90.)*max(0.,-l.z)*max(0.,dot(wn,l)*.85+.15)/(3.1416*r2+60.); } }
          reflectedLight.indirectDiffuse+=e*ao_*BRDF_Lambert(material.diffuseColor);
          reflectedLight.indirectSpecular+=e*material.specularColor*(1.-material.roughness)*.22; }
        ${o.refl ? `if(uReflOn>.01){ vec4 rc=uReflM*vec4(vWP,1.); vec2 ru=rc.xy/rc.w+wn.xz*vec2(.10,.16); float R=material.roughness; float cs=saturate(dot(normal,normalize(vViewPosition))); float F=.045+.80*pow(1.-cs,4.2); vec3 rl=textureLod(uRefl,ru,1.2+R*4.6).rgb*.55+textureLod(uRefl,ru+vec2(0.,.006),2.6+R*5.).rgb*.45; reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,rl*F*(1.-R*.55),uReflOn*step(.5,wn.y)); }` : ''} }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      ${o.glass ? `{ float f_=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.); gl_FragColor.a=clamp(gl_FragColor.a+(1.-gl_FragColor.a)*f_*.75+luminance(reflectedLight.indirectSpecular+reflectedLight.directSpecular)*.35,0.,1.); }` : ''}
      ${o.poche ? 'if(!gl_FrontFacing) gl_FragColor=vec4(uPoche,1.);' : ''}
      ${o.fade ? 'gl_FragColor.rgb=mix(gl_FragColor.rgb,uBg,smoothstep(uFade.x,uFade.y,length((vWP.xz-vec2(10.,-8.))*vec2(.86,1.)))); gl_FragColor.rgb=mix(gl_FragColor.rgb,uBg*.8,uDim);' : ''}`);
  };
  const { planes, det, uni, ...k } = o; m.customProgramCacheKey = () => JSON.stringify(k) + !!det; return m;
}
// shipping-carton print, tape and wear, placed from each face's own edges so every box reads as a real box
const CARTON = { head: `\nfloat boxId(){ return hash12(vColor.rg*431.+vSeed*17.); }`, albedo: `if(vEd.x>.5){ vec2 sz=vec2(vEd.x+vEd.z,vEd.y+vEd.w)-2.,f=vec2(vEd.x,vEd.y)-1.; vec2 u=f/sz; float id=boxId(); float side=step(abs(vLN.y),.5);
    float seam=1.-smoothstep(.0,.012,abs(u.y-.5)*sz.y); float tp=side*(smoothstep(.085,.078,abs(u.x-.5)*sz.x)*smoothstep(.20,.19,min(f.y,sz.y-f.y)))+(1.-side)*smoothstep(.085,.078,abs(u.y-.5)*sz.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.10,1.04,.93)+.012,tp*.7*uDetail); diffuseColor.rgb*=1.-(1.-side)*seam*.35*uDetail;
    vec2 lb=(u-vec2(.26,.60)-vec2(.36,0.)*step(.5,fract(id*7.)))*sz; float lab=side*step(.42,id)*step(abs(lb.x),.19)*step(abs(lb.y),.14); float bar=step(.45,hash12(vec2(floor(lb.x*90.),id*91.)))*step(abs(lb.x),.15)*step(-.02,lb.y)*step(lb.y,.10)+step(.4,hash12(floor(lb*vec2(70.,46.))+id))*step(abs(lb.x),.15)*step(-.11,lb.y)*step(lb.y,-.05);
    float px=1.-smoothstep(.004,.03,fwidth(lb.x)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66)*(1.-min(1.,bar)*.86*px),lab*.94);
    vec2 pr=(u-vec2(.72,.30))*sz; float ink=side*step(id,.62)*step(abs(pr.x),.22)*step(abs(pr.y),.06)*step(.36,vn2(floor(pr*vec2(26.,30.))+id*40.)); diffuseColor.rgb*=1.-ink*.45*px; diffuseColor.rgb*=1.-.16*smoothstep(.35,.0,f.y)*side*vn2(vLP.xz*5.+id*9.); }` };
let SX = null; export const surfaces = () => SX;
export function makeMaterials(renderer, q) {
  SX = new Surfaces(renderer); SX.render(q.tex, q.aniso); const T = makeTextures(), M = {}, S = (n, p, o) => (M[n] = patch(LITE ? lambert({ name: n, ...p }) : new THREE.MeshStandardMaterial({ name: n, roughness: .7, ...p }), o)), P = (n, p, o) => (M[n] = patch(LITE ? lambert({ name: n, ...p }) : new THREE.MeshPhysicalMaterial({ name: n, ...p }), o)), C = { poche: 1 }, X = (k) => SX.set(k), ns = (a) => ({ normalScale: new THREE.Vector2(a, a) });
  const paint = { det: SX.det('dPaint'), ds: 2, bev: .045, wear: 1 }, galv = { det: SX.det('dGalv'), ds: 1.6, bev: .035, wear: 1, dr: .9, dc: .7 }, poly = { det: SX.det('dPoly'), ds: 1, bev: .04 }, cloth = { det: SX.det('dCloth'), ds: .5, dc: .5, dn: 1.2 };
  S('floor', { ...X('floor'), color: 0xe6e3dd }, { ...C, macro: 1, refl: 1 }); S('floorCold', { ...X('floor'), color: 0xeef1f2, roughness: .88 }, { ...C, macro: 1, refl: 1 });
  S('carpet', { ...X('carpet'), color: 0xb3b8bd }, C); S('lvt', { ...X('plank'), color: 0xa9957b }, { ...C, refl: 1 }); S('tile', { ...X('tile'), color: 0xdcdedd }, { ...C, refl: 1 });
  S('gyp', { ...X('gyp'), color: 0xeae8e2 }, { ...C, grime: 1.1 }); S('cmu', { ...X('tilt'), color: 0xdedcd7 }, { ...C, grime: 1.4 }); S('imp', { ...X('panel'), color: 0xf2f4f4, metalness: .06 }, { ...C, grime: 1.3 });
  S('tiltIn', { ...X('tilt'), color: 0xf0ede8 }, { ...C, grime: 1.6 }); S('ceiling', { ...X('gyp'), color: 0xf6f5f1 }, C); S('slabEdge', { ...X('tilt'), color: 0xb5b2ac }, C);
  S('deck', { color: 0xb9bec1, metalness: .25, roughness: .5, bumpMap: T.deckB, bumpScale: 3 }, C); S('tpo', { ...X('tpo'), color: 0xdfe1e1 }, C); S('coping', { color: 0x4b5254, metalness: .6, roughness: .42 }, { ...C, ...paint });
  S('canopy', { color: 0x5a6366, metalness: .5, roughness: .46 }, { ...C, ...paint }); S('frameGrey', { ...X('tilt'), color: 0x737c7f }, C); S('pilaster', { ...X('tilt'), color: 0xd3d6d6 }, C);
  S('columnRed', { color: 0x6d2f25, roughness: .52, metalness: .1 }, { ...paint, bev: .07, grime: 2.4, dc: .6 }); S('joist', { color: 0x565c60, roughness: .55, metalness: .3 }, { ...paint, bev: .02 }); S('girder', { color: 0x4c5255, roughness: .55, metalness: .3 }, { ...paint, bev: .03 }); S('pipe', { color: 0x7a231b, roughness: .42, metalness: .2 }, paint);
  S('rackWhite', { color: 0xc9cdcd, roughness: .40, metalness: .12 }, { ...paint, grime: 1.5 }); S('rackBlue', { color: 0x1f4f8c, roughness: .38, metalness: .12 }, { ...paint, grime: 1.5 }); S('rackOrange', { color: 0xc9621f, roughness: .38, metalness: .12 }, paint); S('rackYellow', { color: 0xd9a21c, roughness: .46 }, { ...paint, grime: 1.2, dc: .9 });
  S('mullion', { color: 0x2c3133, metalness: .75, roughness: .38 }, paint); S('doorLeaf', { color: 0x8c9294, roughness: .46, metalness: .25 }, { ...paint, grime: .9 }); S('doorWood', { ...X('plank'), color: 0x8b6a49 }, { bev: .03 }); S('dockDoor', { color: 0xdadddd, roughness: .44, metalness: .2 }, { ...paint, bev: .06, grime: 1.6, dc: .7 }); S('rollDoor', { color: 0xc8d3d8, roughness: .42 }, { ...paint, bev: .06 }); S('slideDoor', { color: 0xeef0f0, roughness: .34, metalness: .3 }, { ...paint, bev: .06, grime: 1.1 });
  S('rubber', { color: 0x16181a, roughness: .9 }, { ...poly, dc: .9 }); S('steelPlate', { color: 0x737a7d, metalness: .85, roughness: .46 }, { ...galv, dc: 1, dr: 1.2 }); S('galv', { color: 0xaeb4b8, metalness: .85, roughness: .40 }, galv); S('steelGrey', { color: 0x7d8589, metalness: .6, roughness: .42 }, paint); S('concreteRaw', { ...X('tilt'), color: 0xb7b3ab }, { ...C, bev: .05 }); S('safety', { color: 0xd8a51e, roughness: .52 }, { ...paint, grime: 1.6, dc: .8 }); S('stripe', { color: 0xc99d2e, roughness: .62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { det: SX.det('dPaint'), ds: 5, dc: 1.3, dn: .2, refl: 1, albedo: 'if(vn2(vWP.xz*7.)*vn2(vWP.xz*.6)>.50) discard;' });
  const G = { fade: 1, noClip: 1 }; S('paving', { ...X('paving'), color: 0xd6d3cc }, { ...G, macro: 1 }); S('road', { ...X('road'), color: 0xbcb4a8 }, { ...G, macro: 1 }); S('grass', { ...X('grass'), color: 0xdbe2c0 }, { ...G, macro: 1 }); S('soil', { ...X('soil') }, { ...G, macro: 1 }); S('curb', { ...X('tilt'), color: 0xcac6bd }, { ...G, bev: .06 }); S('paint', { color: 0xe6e6e1, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { ...G, albedo: 'if(vn2(vWP.xz*8.)*vn2(vWP.xz*.9)>.52) discard; diffuseColor.rgb*=.82+.18*vn2(vWP.xz*3.);' }); S('fence', { color: 0x1d2123, roughness: .55, metalness: .5 }, G);
  S('water', { color: 0x39473f, roughness: .08, metalness: .1, bumpMap: T.noise, bumpScale: .5 }, G); S('context', { ...X('tilt'), color: 0x9a9c9c }, G); S('contextRoof', { ...X('tpo'), color: 0xa7a9a8 }, G);
  P('glass', { color: 0x8fa8a6, roughness: .03, metalness: 0, transparent: true, opacity: .13, envMapIntensity: 1.5, depthWrite: false, ior: 1.52 }, { glass: 1 }); P('glassExt', { color: 0x1a2528, roughness: .04, metalness: .15, transparent: true, opacity: .62, envMapIntensity: 1.7, ior: 1.52 }, { glass: 1 });
  // asset materials
  const V = { ...G, det: SX.det('dPaint'), ds: 3, bev: .05 }; P('carPaint', { color: 0xffffff, roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .05 }, { ...G, det: SX.det('dPaint'), ds: 3, dn: .12, dc: .16, dr: .5 }); S('glassDark', { color: 0x0a0e11, roughness: .06, metalness: .35 }, G); S('tire', { color: 0x151515, roughness: .9 }, { ...G, ...poly, dc: 1 }); S('rim', { color: 0x989c9f, metalness: .9, roughness: .30 }, { ...V, dn: .5 }); S('chrome', { color: 0xc6cacc, metalness: 1, roughness: .16 }, G); S('black', { color: 0x1a1c1d, roughness: .58 }, { ...G, ...poly }); S('lampW', { color: 0xe9edf2, roughness: .12 }, G); S('lampR', { color: 0x7c0f10, roughness: .2 }, G); S('trailer', { color: 0xe4e7e8, roughness: .38, metalness: .25 }, { ...V, dc: .5, albedo: 'diffuseColor.rgb*=1.-.22*smoothstep(7.5,3.6,vLP.y)*smoothstep(.2,.8,vn2(vLP.zy*vec2(.5,2.4)+vSeed*9.));' });
  S('trailerIn', { ...X('plank'), color: 0xc9b493 }, { ...G, bev: .03 }); S('yellow', { color: 0xd89a17, roughness: .40 }, { ...paint, dc: .45, dn: .6 }); S('reachRed', { color: 0x9c1f1a, roughness: .38 }, { ...paint, dc: .45, dn: .6 }); S('fabric', { color: 0x2c3034, roughness: .93 }, cloth); S('leaf', { map: T.leaf, color: 0x9aa47c, alphaTest: .42, side: THREE.DoubleSide, roughness: .9, vertexColors: true }, { ...G, leaf: 1 }); S('bark', { color: 0x5a4c3e, roughness: 1 }, { ...G, det: SX.det('dPoly'), ds: 3, dc: 1.4, dn: 2 });
  S('wood', { ...X('wood'), color: 0xa39179 }, { bev: .03 }); S('carton', { ...X('carton'), color: 0xbda27f, vertexColors: true }, { bev: .035, ...CARTON }); S('caseBody', { color: 0xe3e6e7, roughness: .32, metalness: .1 }, paint); S('caseDark', { color: 0x24282b, roughness: .4, metalness: .3 }, paint); S('white', { color: 0xeeeeea, roughness: .5 }, { ...poly, dc: .2, dn: .4 }); S('product', { color: 0xa8a8a8, roughness: .42, vertexColors: true }, { bev: .018, det: SX.det('dPoly'), ds: 1, dc: .5 }); S('laminate', { ...X('plank'), color: 0xd2c3a6 }, { bev: .03 }); S('screen', { color: 0x0a0c0e, roughness: .12 }); P('caseGlass', { color: 0xcfe2e6, roughness: .03, transparent: true, opacity: .07, depthWrite: false, envMapIntensity: 1.3 }, { glass: 1 });
  S('led', { color: 0x111111, emissive: 0xf3f7ff, emissiveIntensity: 5 }); S('fixture', { color: 0x222222, emissive: 0xfff1dc, emissiveIntensity: 6 }); S('produce', { color: 0xb4b4b4, roughness: .42 }, { ...poly, bev: 0, dc: .7 }); S('crate', { ...X('wood'), color: 0xa98355 }, { bev: .03 }); S('person', { color: 0x8a8f94 }, cloth); S('wrap', { color: 0xdfe6ea, roughness: .22, transparent: true, opacity: .2, depthWrite: false }, { ...poly, bev: 0 });
  if (LITE) { M.grass.color.set(0xd2cbb4); M.leaf.color.multiplyScalar(.66); S('mix', { color: 0xffffff, vertexColors: true }, G); M.carton.map = null; M.carton.color.set(0x9c8663); }
  for (const k of ['black', 'tire', 'rim', 'chrome', 'lampW', 'lampR', 'glassDark', ...(LITE ? ['mix'] : [])]) { const m = M[k].clone(); m.name = k; const { noClip, fade, ...o } = M[k].po; M[k + 'In'] = patch(m, o); } // clipped twins for anything inside the building
  return M;
}
export function facadeMaterial(side, L, planes, q) { const f = facade(side, L, LITE ? .5 : q); if (LITE) return patch(lambert({ name: 'facade-' + side, map: f.map }), { poche: 1, planes }); return patch(new THREE.MeshStandardMaterial({ name: 'facade-' + side, map: f.map, bumpMap: f.bump, bumpScale: 2.2, roughness: .82 }), { poche: 1, planes, det: SX.det('dPaint'), ds: 9, dc: .16, dn: 2.2, dr: .3 }); }
