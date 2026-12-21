// Procedural PBR surfaces, rendered on the GPU at load: albedo, tangent-space normal, and AO / roughness / metalness.
// Nothing is downloaded, and every map can be re-rendered at another size when the quality preset changes.
import * as THREE from 'three'; import { LITE } from './lite.js';
const LIB = `
precision highp float; varying vec2 vUv; uniform float uTexel; uniform int uOut;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p,vec2 f){ p*=f; vec2 i=floor(p),u=p-i; u=u*u*u*(u*(u*6.-15.)+10.); vec2 a=mod(i,f),b=mod(i+1.,f); return mix(mix(h1(a),h1(vec2(b.x,a.y)),u.x),mix(h1(vec2(a.x,b.y)),h1(b),u.x),u.y); }
float fb(vec2 p,vec2 f,int n){ float s=0.,a=.5,t=0.; for(int i=0;i<9;i++){ if(i>=n) break; s+=a*vn(p+float(i)*.137,f); t+=a; a*=.5; f*=2.; } return s/t; }
float fb(vec2 p,float f,int n){ return fb(p,vec2(f),n); }
vec3 vor(vec2 p,float f){ p*=f; vec2 i=floor(p),u=p-i; float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,f),o=h2(c+7.); float d=length(g+o-u); if(d<a){ b=a; a=d; id=h1(c+3.); } else if(d<b) b=d; } return vec3(a,b,id); }
float ln(float x,float c,float w){ x=abs(fract(x-c+.5)-.5); return 1.-smoothstep(w*.5,w*.5+uTexel*1.2,x); }
vec3 sr(float r,float g,float b){ return pow(vec3(r,g,b)/255.,vec3(2.2)); }
struct S { vec3 c; float h,r,m,ao; };
`;
const MAIN = `
void main(){ S s=surf(vUv);
 if(uOut==0) gl_FragColor=vec4(s.c,1.);
 else if(uOut==1){ float e=uTexel; float x=surf(vUv+vec2(e,0)).h-surf(vUv-vec2(e,0)).h, y=surf(vUv+vec2(0,e)).h-surf(vUv-vec2(0,e)).h; vec3 n=normalize(vec3(-x/(2.*e*FT),-y/(2.*e*FT),1.)); gl_FragColor=vec4(n*.5+.5,1.); }
 else if(uOut==2) gl_FragColor=vec4(clamp(s.ao,0.,1.),clamp(s.r,.02,1.),clamp(s.m,0.,1.),1.);
 else { float e=uTexel; float x=surf(vUv+vec2(e,0)).h-surf(vUv-vec2(e,0)).h, y=surf(vUv+vec2(0,e)).h-surf(vUv-vec2(0,e)).h; vec3 n=normalize(vec3(-x/(2.*e*FT),-y/(2.*e*FT),1.)); gl_FragColor=vec4(n.xy*.5+.5,clamp(s.r,0.,1.),clamp(s.c.r,0.,1.)); } }`;
// h is height in feet, so normals stay physically scaled whatever the resolution. ft = tile size in feet.
export const SURF = {
  // steel-trowelled warehouse slab: burnish mottling, hairline crazing, forklift scuffs, saw-cut joints at 12.5 ft
  floor: { ft: 25, big: 1, f: `S surf(vec2 p){ float a=fb(p,4.,6),b=fb(p+a*.06,11.,5),c=fb(p,90.,3),g=vn(p,vec2(512.)); vec2 w=vec2(fb(p,9.,4),fb(p+.37,9.,4))-.5;
    float tr=fb(p+w*.10,vec2(22.,22.),3); float cr=abs(fb(p+w*.03,7.,5)-.5); float crack=(1.-smoothstep(.0,.0035,cr))*smoothstep(.52,.66,fb(p+.21,5.,3));
    float sc=smoothstep(.70,.86,fb(p+w*.02,vec2(3.,70.),3))*smoothstep(.5,.68,fb(p+.5,4.,3))+smoothstep(.72,.86,fb(p+w*.02+.3,vec2(70.,3.),3))*smoothstep(.52,.7,fb(p+.8,4.,3));
    float st=smoothstep(.62,.78,fb(p+.11,6.,4)); float j=max(ln(p.x*2.,0.,.0034),ln(p.y*2.,0.,.0034)); float jh=max(ln(p.x*2.,0.,.016),ln(p.y*2.,0.,.016));
    float v=168.+(a-.5)*46.+(b-.5)*22.+(tr-.5)*12.+(c-.5)*9.+(g-.5)*5.; v-=sc*26.+crack*34.+st*9.+jh*5.; v=mix(v,74.,j*.85);
    S s; s.c=sr(v,v*.992,v*.968); s.h=-.018*j-.0012*crack+(c-.5)*.0008+(b-.5)*.0016; s.r=.40+(a-.5)*.36+(tr-.5)*.14+(c-.5)*.10+sc*.12+st*.10+j*.4; s.m=0.; s.ao=1.-.55*jh*j-.18*crack; return s; }` },
  paving: { ft: 30, big: 1, f: `S surf(vec2 p){ float a=fb(p,4.,6),b=fb(p,14.,5),c=fb(p,120.,3),g=vn(p,vec2(700.)); vec2 w=vec2(fb(p,9.,4),fb(p+.37,9.,4))-.5; float cr=abs(fb(p+w*.04,6.,5)-.5); float crack=(1.-smoothstep(0.,.004,cr))*smoothstep(.5,.62,fb(p+.6,4.,3));
    float tire=smoothstep(.62,.8,fb(p+w*.02,vec2(2.,44.),3))*.6; float oil=smoothstep(.70,.82,fb(p+.13,9.,4)); float j=max(ln(p.x*2.,0.,.005),ln(p.y*2.,0.,.005)),jh=max(ln(p.x*2.,0.,.03),ln(p.y*2.,0.,.03)); float br=sin(p.x*6.28318*190.)*.5+.5;
    float v=166.+(a-.5)*44.+(b-.5)*26.+(c-.5)*22.+(g-.5)*16.-tire*16.-oil*26.-crack*40.+jh*6.; v=mix(v,70.,j*.8); S s; s.c=sr(v,v*.985,v*.948); s.h=-.03*j-.004*crack+(c-.5)*.006+br*.0012; s.r=.9+(a-.5)*.14-oil*.22-tire*.06; s.m=0.; s.ao=1.-.5*j-.25*crack-(1.-c)*.12; return s; }` },
  road: { ft: 34, f: `S surf(vec2 p){ float a=fb(p,4.,6),b=fb(p,12.,5); vec3 v0=vor(p,300.); float g=1.-smoothstep(.1,.6,v0.x); float cr=abs(fb(p,6.,5)-.5); float crack=(1.-smoothstep(0.,.005,cr))*smoothstep(.5,.6,fb(p+.6,4.,3)); float v=138.+(a-.5)*52.+(b-.5)*26.+g*(v0.z-.3)*40.-crack*46.; S s; s.c=sr(v,v*.968,v*.915); s.h=g*.012-crack*.02; s.r=.92-g*.1; s.m=0.; s.ao=.75+.25*g; return s; }` },
  // painted tilt-up / masonry: roller stipple, faint form ghosts, dust runs
  tilt: { ft: 27, big: 2, f: `S surf(vec2 p){ float a=fb(p,3.,6),b=fb(p,10.,5),c=fb(p,160.,3); float run=fb(p,vec2(60.,3.),4); float pit=vor(p,130.).x; pit=(1.-smoothstep(.05,.11,pit))*step(.72,h1(floor(p*130.)));
    float v=203.+(a-.5)*26.+(b-.5)*11.+(c-.5)*5.-(1.-run)*7.-pit*24.; S s; s.c=sr(v,v*.996,v*.978); s.h=(c-.5)*.004-pit*.010+(b-.5)*.006; s.r=.86+(c-.5)*.12+(a-.5)*.08; s.m=0.; s.ao=1.-pit*.5; return s; }` },
  // insulated metal panel: 1.15 m modules, shallow embossed ribs, factory-painted steel
  panel: { ft: 15.1, f: `S surf(vec2 p){ float x=fract(p.x*4.); float seam=ln(p.x*4.,0.,.011),near=ln(p.x*4.,0.,.05); float rib=sin(p.x*6.28318*96.); float a=fb(p,3.,5),c=fb(p,180.,3); float sc=smoothstep(.78,.9,fb(p,vec2(90.,5.),3))*smoothstep(.55,.7,fb(p+.4,5.,3)); float oc=fb(p,vec2(8.,2.),3);
    float v=236.+(a-.5)*9.+(c-.5)*3.-sc*12.; v=mix(v,112.,seam*.8); S s; s.c=sr(v,v*1.002,v*.998); s.h=-.02*seam+smoothstep(-.4,.4,rib)*.0016*(1.-near)+(oc-.5)*.010+(c-.5)*.0004; s.r=.36+(a-.5)*.12+(c-.5)*.08+sc*.2+seam*.3; s.m=.0; s.ao=1.-seam*.6; return s; }` },
  carton: { ft: 1.3, f: `S surf(vec2 p){ float a=fb(p,3.,5),c=fb(p,vec2(40.,160.),4),g=fb(p,200.,2); float flute=sin(p.x*6.28318*52.)*.5+.5; vec3 fl=vor(p+vec2(fb(p,20.,3)*.05),70.); float fib=step(.965,fl.z)*(1.-smoothstep(.1,.3,fl.x)); float crush=fb(p,6.,4);
    float v=207.+(a-.5)*20.+(c-.5)*22.+(g-.5)*12.-fib*30.+(flute-.5)*4.; S s; s.c=sr(v,v*.985,v*.955); s.h=(flute-.5)*.0012+(crush-.5)*.012+(g-.5)*.0006; s.r=.84+(c-.5)*.16; s.m=0.; s.ao=1.; return s; }` },
  wood: { ft: 2, f: `S surf(vec2 p){ float w=fb(p,vec2(3.,2.),4); float y=p.y*26.+w*5.; float ring=abs(fract(y)-.5)*2.; float fi=fb(p,vec2(6.,220.),4); vec3 k=vor(p*vec2(1.,1.),5.); float kn=(1.-smoothstep(.03,.12,k.x))*step(.8,k.z); float v=206.+(ring-.5)*26.+(fi-.5)*44.-kn*90.; S s; s.c=sr(v,v*(.965-kn*.1),v*(.91-kn*.16)); s.h=(fi-.5)*.006+(ring-.5)*.002; s.r=.8+(fi-.5)*.2; s.m=0.; s.ao=1.-(1.-fi)*.15; return s; }` },
  // factory laminate and LVT, finer and calmer than pallet timber
  plank: { ft: 4, f: `S surf(vec2 p){ float row=floor(p.y*8.),x=p.x+h1(vec2(row,3.)); float b=h1(vec2(row,floor(x*1.)+9.)); float fi=fb(vec2(fract(x),p.y),vec2(4.,170.),4),w=fb(vec2(fract(x),p.y),vec2(2.,24.),4); float g=max(ln(p.y*8.,0.,.012),ln(x,0.,.0016)); float v=206.+(b-.5)*22.+(fi-.5)*26.+(w-.5)*26.; v=mix(v,110.,g*.7); S s; s.c=sr(v,v*.97,v*.92); s.h=(fi-.5)*.0012-g*.004; s.r=.46+(fi-.5)*.16; s.m=0.; s.ao=1.-g*.4; return s; }` },
  carpet: { ft: 4, f: `S surf(vec2 p){ vec3 k=vor(p,170.); float a=fb(p,5.,4); vec2 t=floor(p*2.); float d=h1(t+2.); float st=fb(p,d>.5?vec2(6.,120.):vec2(120.,6.),3); float v=96.+(k.z-.5)*46.+(st-.5)*46.+(a-.5)*14.+(d-.5)*8.; float g=max(ln(p.x*2.,0.,.004),ln(p.y*2.,0.,.004)); v-=g*14.; S s; s.c=sr(v,v*1.004,v*1.02); s.h=(1.-k.x)*.012; s.r=.97; s.m=0.; s.ao=.7+.3*(1.-k.x); return s; }` },
  gyp: { ft: 8, f: `S surf(vec2 p){ float c=fb(p,110.,3),a=fb(p,3.,5); float v=238.+(a-.5)*8.+(c-.5)*4.; S s; s.c=sr(v,v,v*.995); s.h=(c-.5)*.0035; s.r=.82+(c-.5)*.14; s.m=0.; s.ao=1.; return s; }` },
  tile: { ft: 4, f: `S surf(vec2 p){ vec2 t=floor(p*vec2(2.,4.)); float d=h1(t+5.); float a=fb(p+d,5.,6),c=fb(p,60.,4); float g=max(ln(p.x*2.,0.,.008),ln(p.y*4.,0.,.016)); float v=204.+(d-.5)*10.+(a-.5)*34.+(c-.5)*10.; v=mix(v,150.,g); S s; s.c=sr(v,v*.995,v*.98); s.h=-g*.006+(c-.5)*.0004; s.r=.26+(a-.5)*.12+g*.5; s.m=0.; s.ao=1.-g*.4; return s; }` },
  tpo: { ft: 20, f: `S surf(vec2 p){ float a=fb(p,4.,6),b=fb(p,20.,4); float lap=ln(p.y*2.,0.,.016),fall=smoothstep(.45,.7,a); float pond=smoothstep(.64,.74,fb(p+.2,5.,4)); float v=232.+(a-.5)*20.+(b-.5)*8.-pond*16.-lap*14.; S s; s.c=sr(v,v*.998,v*.985); s.h=lap*.012+(b-.5)*.01; s.r=.58+(a-.5)*.2+pond*.12; s.m=0.; s.ao=1.-lap*.1; return s; }` },
  grass: { ft: 46, f: `S surf(vec2 p){ float a=fb(p,3.,6),b=fb(p,12.,5),c=fb(p,220.,3),d=fb(p,vec2(330.,90.),2); float dry=smoothstep(.45,.7,fb(p+.3,6.,5)); float k=.66+a*.62; vec3 g=mix(vec3(82.,96.,50.),vec3(122.,116.,74.),dry*.6); g*=k*(.66+c*.68); g+=(d-.5)*22.; S s; s.c=sr(g.r,g.g,g.b); s.h=c*.16; s.r=.96; s.m=0.; s.ao=.55+.45*c; return s; }` },
  soil: { ft: 30, f: `S surf(vec2 p){ float a=fb(p,4.,6),b=fb(p,40.,5); float v=86.+(a-.5)*56.+(b-.5)*50.; S s; s.c=sr(v*1.03,v*.9,v*.74); s.h=b*.12; s.r=.97; s.m=0.; s.ao=.6+.4*b; return s; }` },
  // detail maps, projected by object position onto steel, plastic and rubber. c.r = tone, .5 neutral
  dPaint: { ft: 2, d: 1, f: `S surf(vec2 p){ float o=fb(p,60.,2),a=fb(p,3.,5); float sc=0.; for(int i=0;i<3;i++){ float an=float(i)*1.1+.3; vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*p; } sc=smoothstep(.80,.88,fb(p,vec2(120.,4.),2))*smoothstep(.55,.7,fb(p+.4,4.,3))+smoothstep(.80,.88,fb(p+.2,vec2(4.,120.),2))*smoothstep(.55,.7,fb(p+.7,4.,3)); S s; s.c=vec3(.5+(a-.5)*.34+sc*.10); s.h=(o-.5)*.0011-sc*.0005; s.r=.5+(a-.5)*.5+(o-.5)*.1+sc*.18; return s; }` },
  dGalv: { ft: 1.6, d: 1, f: `S surf(vec2 p){ vec3 k=vor(p+(fb(p,9.,3)-.5)*.02,26.); float a=fb(p,4.,5); S s; s.c=vec3(.5+(k.z-.5)*.22+(a-.5)*.22); s.h=(a-.5)*.002; s.r=.5+(k.z-.5)*.34+(a-.5)*.3; return s; }` },
  dPoly: { ft: 1, d: 1, f: `S surf(vec2 p){ vec3 k=vor(p,90.); float a=fb(p,5.,5),b=fb(p,vec2(5.,90.),3); S s; s.c=vec3(.5+(a-.5)*.3+(b-.5)*.1); s.h=(1.-k.x)*.0022; s.r=.5+(a-.5)*.44; return s; }` },
  dCloth: { ft: .5, d: 1, f: `S surf(vec2 p){ float x=sin(p.x*6.28318*46.),y=sin(p.y*6.28318*46.+3.14159*floor(p.x*46.)); float a=fb(p,4.,5); S s; s.c=vec3(.5+x*y*.10+(a-.5)*.2); s.h=x*y*.0007; s.r=.5; return s; }` },
};
export class Surfaces {
  constructor(renderer) { this.r = renderer; this.T = {}; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.scene.add(this.q);
    for (const [k, s] of Object.entries(SURF)) { const mk = (srgb) => { const t = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace }); t.texture.repeat.set(1 / s.ft, 1 / s.ft); t.texture.name = k; return t; };
      this.T[k] = LITE ? (s.d ? [] : [mk(true)]) : s.d ? [mk(false)] : [mk(true), mk(false), mk(false)]; } } // phones: colour maps only
  render(base, aniso) { // base = size of ordinary maps; hero surfaces get `big`
    const r = this.r, keep = r.getRenderTarget(), auto = r.autoClear;
    let made = 0; for (const [k, s] of Object.entries(SURF)) { if (!this.T[k].length) continue; const n = s.big ? Math.min(base.big, s.big === 2 ? 2048 : 8192) : base.std; this.T[k].forEach((t) => { if (t.texture.anisotropy !== aniso) { t.texture.anisotropy = aniso; t.texture.needsUpdate = true; } }); if (this.T[k][0].width === n) continue; made += this.T[k].length; /* unchanged size: keep the maps already on the GPU */ const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: LIB + s.f + `\n#define FT ${s.ft.toFixed(2)}\n` + MAIN, uniforms: { uTexel: { value: 1 / n }, uOut: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false }); this.q.material = m;
      this.T[k].forEach((t, i) => { t.setSize(n, n); t.texture.anisotropy = aniso; m.uniforms.uOut.value = s.d ? 3 : i; r.setRenderTarget(t); r.render(this.scene, this.cam); }); m.dispose(); }
    r.setRenderTarget(keep); r.autoClear = auto; return made; }
  set(k) { const [a, n, o] = this.T[k]; if (LITE) return { map: a.texture }; return { map: a.texture, normalMap: n.texture, roughnessMap: o.texture, aoMap: o.texture, roughness: 1 }; }
  det(k) { return this.T[k][0]?.texture; }
}
