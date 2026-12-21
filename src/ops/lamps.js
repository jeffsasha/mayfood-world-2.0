// Truck lights for Dusk: headlamps with beams on the ground, amber cab and side markers, red tail lights.
// Lamps are small glowing cards that always face the viewer; one draw call per unit type, no real light sources, so phones carry it easily.
import * as THREE from 'three'; import { U } from '../materials.js'; import { LITE } from '../lite.js';
const WARM = [1, .86, .62], AMBER = [1, .42, .05], RED = [1, .035, .02], both = (f) => [-1, 1].flatMap(f);
// [x, y, z, facing x, y, z, radius, brightness, colour] in the unit's own frame: nose toward -z, y above the pavement
const TRACTOR = [...both((s) => [[s * 2.5, 3.95, -13.1, 0, 0, -1, 3, 3.4, WARM], [s * 3.1, 2.1, -13.3, 0, 0, -1, 1, 1.3, AMBER], [s * 4.1, 4.6, .4, s, 0, 0, .85, 1.2, AMBER], [s * 1.35, 2.8, 12.2, 0, 0, 1, 1.2, 1.5, RED]]), ...[-2.6, -1.3, 0, 1.3, 2.6].map((x) => [x, 12.05, -4.4, 0, .35, -1, .85, 1.3, AMBER])];
const TRAILER = [...both((s) => [[s * 3.6, 3.5, 26.75, 0, 0, 1, 1.9, 2, RED], [s * 3.95, 13.45, 26.7, 0, 0, 1, .8, 1.2, RED], [s * 4.45, 4.1, 25.4, s, 0, 0, .85, 1.2, RED], [s * 4.45, 4.1, 0, s, 0, 0, .8, 1.1, AMBER], [s * 4.45, 4.1, -25.4, s, 0, 0, .85, 1.2, AMBER], [s * 4.35, 13.45, -26, s, 0, -.6, .8, 1.1, AMBER]]), ...[-.7, 0, .7].map((x) => [x, 13.45, 26.75, 0, 0, 1, .7, 1.1, RED])];
const BASE = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: !LITE, defines: LITE ? { LITE: 1 } : {}, uniforms: { uFade: U.uFade } };
const FAR = 'float far(vec3 w){ return 1.-smoothstep(uFade.x,uFade.y,length((w.xz-vec2(10.,-8.))*vec2(.86,1.))); }'; // fades out with the trucks themselves
// phones blend after tone mapping, desktops before it in linear light, where the same amount of added light looks much stronger
const OUT = '\n#ifndef LITE\ngl_FragColor.a*=gl_FragColor.a*.8+.2*gl_FragColor.a*gl_FragColor.a;\n#endif\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const glow = new THREE.ShaderMaterial({ ...BASE, name: 'lamps',
  vertexShader: `attribute vec3 aDir,aCol; attribute vec4 aCard; varying vec2 vC; varying vec3 vCol; varying float vA; uniform vec2 uFade; ${FAR}
  void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vec3 e=cameraPosition-w.xyz; float d=length(e); e/=d; vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*aDir);
   vC=aCard.xy; vCol=aCol*aCard.w; vA=far(w.xyz)*smoothstep(-.12,.45,dot(n,e)); float r=aCard.z*(1.+clamp(d/650.,0.,1.6));
   vec4 v=viewMatrix*vec4(w.xyz+e*min(r*.55,d*.3),1.); v.xy+=aCard.xy*r; gl_Position=projectionMatrix*v; }`,
  fragmentShader: `varying vec2 vC; varying vec3 vCol; varying float vA; void main(){ float r=length(vC); if(r>1.) discard; float core=1.-smoothstep(.10,.24,r),halo=(1.-r)*(1.-r); float white=smoothstep(.2,.6,vCol.b/vCol.r); gl_FragColor=vec4(vCol*(.55+core*(.35+white*1.25))+core*.7*white,vA*min(1.,core+halo*mix(.8,.5,white))); ${OUT} }` });
const beam = new THREE.ShaderMaterial({ ...BASE, name: 'beams', polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
  vertexShader: `varying vec2 vP; varying float vA; uniform vec2 uFade; ${FAR} void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vP=vec2(position.x,-position.z-12.5); vA=far(w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec2 vP; varying float vA; float cone(float s){ float w=1.6+vP.y*.17,u=(vP.x-s*(2.5+vP.y*.04))/w; return exp(-u*u); }
  void main(){ float a=(cone(-1.)+cone(1.))*smoothstep(0.,9.,vP.y)*exp(-vP.y/30.)*(1.-smoothstep(48.,72.,vP.y)); gl_FragColor=vec4(vec3(1.,.80,.52)*1.1,vA*min(1.,a*.5)); ${OUT} }` });
function cards(L) {
  const g = new THREE.BufferGeometry(), P = [], D = [], C = [], K = [], I = []; L.forEach(([x, y, z, a, b, c, r, k, col], i) => { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, z); D.push(a, b, c); C.push(...col); K.push(u, v, r, k); } const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); A('position', P, 3); A('aDir', D, 3); A('aCol', C, 3); A('aCard', K, 4); g.setIndex(I); return g;
}
const pad = () => new THREE.PlaneGeometry(44, 74).rotateX(-Math.PI / 2).translate(0, .1, -49.5);
export const tractorLamps = () => [{ name: 'beams', geometry: pad(), material: beam }, { name: 'lamps', geometry: cards(TRACTOR), material: glow }];
export const trailerLamps = () => [{ name: 'lamps', geometry: cards(TRAILER), material: glow }];
