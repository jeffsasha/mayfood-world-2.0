import * as THREE from 'three';
import { makeTextures, facade } from './textures.js';
// uniforms shared by every patched material
export const U = {
  uIrr: { value: null }, uSkyV: { value: null }, uVolMin: { value: new THREE.Vector3() }, uVolSize: { value: new THREE.Vector3(1, 1, 1) },
  uMaxI: { value: 1 }, uMaxS: { value: 1 }, uInt: { value: 1 }, uIntCol: { value: new THREE.Color(1, .955, .89) }, uRoofOpen: { value: 1 },
  uPoche: { value: new THREE.Color(0x2b3034) }, uBg: { value: new THREE.Color(0x101214) }, uFade: { value: new THREE.Vector2(330, 620) }, uTime: { value: 0 }, uDim: { value: 0 }, uFlat: { value: 0 },
};
export const section = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e4), new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e4), new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4)];
export function patch(m, o = {}) {
  m.userData.dis = { value: 0 }; m.clippingPlanes = [...(o.noClip ? [] : section), ...(o.planes || [])]; m.clipShadows = true;
  if (o.poche) m.side = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uDis: m.userData.dis });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w_ = vec4(transformed,1.); 
      #ifdef USE_INSTANCING
      w_ = instanceMatrix*w_;
      #endif
      vWP = (modelMatrix*w_).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform highp sampler3D uIrr,uSkyV; uniform vec3 uVolMin,uVolSize,uIntCol,uPoche,uBg; uniform float uMaxI,uMaxS,uInt,uRoofOpen,uDis,uTime,uDim,uFlat; uniform vec2 uFade;
      float shE(vec4 t,float mx,vec3 n){ float l=t.r*t.r*mx; return max(0.,l*(1.+dot((t.gba-.5)*4.,n))); }
      float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if(uDis>0. && hash12(gl_FragCoord.xy)<uDis) discard;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      ${o.macro ? 'diffuseColor.rgb *= mix(1., texture2D(map, vMapUv*.137).g*1.45, .55);' : ''}
      ${o.leaf ? 'diffuseColor.rgb *= mix(vec3(1.),vec3(.82,.95,.8),hash12(floor(vWP.xz*.05)));' : ''}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      ${o.leaf ? 'normal=normalize(vNormal); nonPerturbedNormal=normal;' : ''}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 p=vWP+wn*1.7;
        float inB=step(abs(p.x),182.6)*step(abs(p.z),92.1)*step(-.4,p.y)*(1.-smoothstep(33.,37.,p.y));
        if(inB>0.){ vec3 q=(p-uVolMin)/uVolSize; vec4 a=texture(uSkyV,q), b=texture(uIrr,q);
          float vis=clamp(shE(a,uMaxS,wn)/(.62+.5*wn.y),0.,1.15)*uRoofOpen+.015; vis=mix(1.,vis,inB*(1.-uFlat));
          reflectedLight.indirectDiffuse*=vis; reflectedLight.indirectSpecular*=mix(1.,min(1.,vis*1.1+.06*uInt),inB);
          vec3 e=shE(b,uMaxI,wn)*uInt*uIntCol*inB; reflectedLight.indirectDiffuse+=e*BRDF_Lambert(material.diffuseColor);
          reflectedLight.indirectSpecular+=e*material.specularColor*(1.-material.roughness)*.22; } }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      ${o.poche ? 'if(!gl_FrontFacing) gl_FragColor=vec4(uPoche,1.);' : ''}
      ${o.fade ? 'gl_FragColor.rgb=mix(gl_FragColor.rgb,uBg,smoothstep(uFade.x,uFade.y,length((vWP.xz-vec2(10.,-8.))*vec2(.86,1.)))); gl_FragColor.rgb=mix(gl_FragColor.rgb,uBg*.8,uDim);' : ''}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([o.poche, o.fade, o.macro, o.leaf]); return m;
}
export function makeMaterials() {
  const T = makeTextures(), M = {}, S = (n, p, o) => (M[n] = patch(new THREE.MeshStandardMaterial({ name: n, roughness: .7, ...p }), o)), P = (n, p, o) => (M[n] = patch(new THREE.MeshPhysicalMaterial({ name: n, ...p }), o)), C = { poche: 1 };
  S('floor', { map: T.floor, roughnessMap: T.floorR, roughness: .72, color: 0xd9d7d2 }, { ...C, macro: 1 });
  S('floorCold', { map: T.floor, roughnessMap: T.floorR, roughness: .6, color: 0xe4e8ea }, { ...C, macro: 1 });
  S('carpet', { map: T.carpet, color: 0x8d9296, roughness: .95 }, C); S('lvt', { map: T.wood, color: 0xa9957b, roughness: .5 }, C); S('tile', { color: 0xbfc1c0, roughness: .35 }, C);
  S('gyp', { color: 0xdcdad4, roughness: .88 }, C); S('cmu', { color: 0xb9b8b3, roughness: .92 }, C); S('imp', { map: T.panel, bumpMap: T.panelB, bumpScale: .6, color: 0xf2f4f4, roughness: .38, metalness: .05 }, C);
  S('tiltIn', { map: T.tilt, roughness: .9, color: 0xf0ede8 }, C); S('ceiling', { color: 0xf0efeb, roughness: .92 }, C); S('slabEdge', { map: T.tilt, color: 0xb5b2ac, roughness: .95 }, C);
  S('deck', { color: 0xb9bec1, metalness: .1, roughness: .6, bumpMap: T.deckB, bumpScale: 3 }, C); S('tpo', { map: T.tpo, roughness: .62, color: 0xdfe1e1 }, C); S('coping', { color: 0x4b5254, metalness: .5, roughness: .45 }, C);
  S('canopy', { color: 0x5a6366, metalness: .4, roughness: .5 }, C); S('frameGrey', { map: T.tilt, color: 0x737c7f, roughness: .8 }, C); S('pilaster', { map: T.tilt, color: 0xd3d6d6, roughness: .85 }, C);
  S('columnRed', { color: 0x6d2f25, roughness: .62, metalness: .15 }); S('joist', { color: 0x4a4f52, roughness: .6, metalness: .2 }); S('girder', { color: 0x42474a, roughness: .6, metalness: .2 }); S('pipe', { color: 0x7a231b, roughness: .5, metalness: .3 });
  S('rackWhite', { color: 0xc9cdcd, roughness: .42, metalness: .25 }); S('rackBlue', { color: 0x1f4f8c, roughness: .42, metalness: .2 }); S('rackOrange', { color: 0xc9621f, roughness: .42, metalness: .2 }); S('rackYellow', { color: 0xd9a21c, roughness: .5 });
  S('mullion', { color: 0x2c3133, metalness: .6, roughness: .4 }); S('doorLeaf', { color: 0x8c9294, roughness: .5, metalness: .2 }); S('doorWood', { map: T.wood, color: 0x8b6a49, roughness: .55 }); S('dockDoor', { color: 0xdadddd, roughness: .5, metalness: .15 }); S('rollDoor', { color: 0xc8d3d8, roughness: .45 }); S('slideDoor', { color: 0xeef0f0, roughness: .35, metalness: .25 });
  S('rubber', { color: 0x16181a, roughness: .95 }); S('steelPlate', { color: 0x6f7679, metalness: .75, roughness: .42 }); S('galv', { color: 0xaeb4b8, metalness: .75, roughness: .42 }); S('steelGrey', { color: 0x7d8589, metalness: .55, roughness: .45 }); S('concreteRaw', { map: T.tilt, color: 0xb7b3ab, roughness: .95 }, C); S('safety', { color: 0xd8a51e, roughness: .6 }); S('stripe', { color: 0xc99d2e, roughness: .75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const G = { fade: 1, noClip: 1 }; S('paving', { map: T.paving, roughnessMap: T.rough, roughness: 1.25, color: 0xd6d3cc }, { ...G, macro: 1 }); S('road', { map: T.road, roughnessMap: T.rough, roughness: 1.25, color: 0xbcb4a8 }, { ...G, macro: 1 }); S('grass', { map: T.grass, roughness: 1, color: 0xcfd8ae }, { ...G, macro: 1 }); S('soil', { map: T.soil, roughness: 1 }, { ...G, macro: 1 }); S('curb', { map: T.tilt, color: 0xcac6bd, roughness: .95 }, G); S('paint', { color: 0xe6e6e1, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, G); S('fence', { color: 0x1d2123, roughness: .6, metalness: .4 }, G);
  S('water', { color: 0x39473f, roughness: .08, metalness: .1, bumpMap: T.noise, bumpScale: .5 }, G); S('context', { map: T.tilt, color: 0x9a9c9c, roughness: .9 }, G); S('contextRoof', { color: 0xa7a9a8, roughness: .85 }, G);
  P('glass', { color: 0x9fb4b8, roughness: .04, metalness: 0, transmission: 0, transparent: true, opacity: .26, envMapIntensity: 1.5, depthWrite: false }); P('glassExt', { color: 0x1c272b, roughness: .05, metalness: .2, transparent: true, opacity: .74, envMapIntensity: 1.7 });
  // asset materials
  P('carPaint', { color: 0xffffff, roughness: .34, metalness: .25, clearcoat: 1, clearcoatRoughness: .06 }, G); S('glassDark', { color: 0x0a0e11, roughness: .07, metalness: .35 }, G); S('tire', { color: 0x141414, roughness: .92 }, G); S('rim', { color: 0x989c9f, metalness: .85, roughness: .32 }, G); S('chrome', { color: 0xc6cacc, metalness: .9, roughness: .24 }, G); S('black', { color: 0x17191a, roughness: .65 }, G); S('lampW', { color: 0xe9edf2, roughness: .15 }, G); S('lampR', { color: 0x7c0f10, roughness: .25 }, G); S('trailer', { color: 0xe4e7e8, roughness: .42, metalness: .2 }, G);
  S('yellow', { color: 0xd89a17, roughness: .45 }, {}); S('fabric', { color: 0x2c3034, roughness: .95 }); S('leaf', { map: T.leaf, color: 0x9aa47c, alphaTest: .42, side: THREE.DoubleSide, roughness: .9, vertexColors: true }, { ...G, leaf: 1 }); S('bark', { color: 0x5a4c3e, roughness: 1 }, G);
  S('wood', { map: T.wood, color: 0xa39179, roughness: .85 }); S('carton', { map: T.carton, color: 0xb59a78, roughness: .88, vertexColors: true }); S('caseBody', { color: 0xe3e6e7, roughness: .35, metalness: .1 }); S('caseDark', { color: 0x24282b, roughness: .4, metalness: .3 }); S('white', { color: 0xeeeeea, roughness: .6 }); S('product', { color: 0xa8a8a8, roughness: .5, vertexColors: true }); S('laminate', { map: T.wood, color: 0xd2c3a6, roughness: .5 }); S('screen', { color: 0x0a0c0e, roughness: .15 }); P('caseGlass', { color: 0xcfe2e6, roughness: .03, transparent: true, opacity: .13, depthWrite: false, envMapIntensity: 1.3 });
  S('led', { color: 0x111111, emissive: 0xf3f7ff, emissiveIntensity: 5 }); S('fixture', { color: 0x222222, emissive: 0xfff1dc, emissiveIntensity: 6 }); S('produce', { color: 0xb4b4b4, roughness: .45 }); S('crate', { map: T.wood, color: 0xa98355, roughness: .9 });
  for (const k of ['black', 'tire', 'rim', 'chrome', 'lampW', 'lampR', 'glassDark']) { const m = M[k].clone(); m.name = k; M[k + 'In'] = patch(m, {}); } // clipped twins for anything inside the building
  return M;
}
export function facadeMaterial(side, L, planes) { const f = facade(side, L); return patch(new THREE.MeshStandardMaterial({ name: 'facade-' + side, map: f.map, bumpMap: f.bump, bumpScale: 2.2, roughness: .82 }), { poche: 1, planes }); }
