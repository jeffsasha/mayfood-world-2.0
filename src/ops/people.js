// Workers: one skinned model, procedural motion. Feet are locked to the floor while they carry weight (the gait is driven by
// distance actually travelled, not by time), legs and arms are solved with two-bone IK, and poses blend rather than switch.
import * as THREE from 'three'; import { BONES, BI } from './rig.js'; import { patch, surfaces } from '../materials.js'; import { LITE } from '../lite.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), E = new THREE.Euler(), PI = Math.PI, TAU = PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const J = BONES.map((b) => V(...b[2])), eu = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ'));
const HEAD = `
uniform vec3 uPc[6]; uniform vec4 uPf; float pR_=.9,cl_=1.;`;
// regions are read from the rest pose, in feet
const CLOTH = `{ float ax=abs(vLP.x),y=vLP.y,z=vLP.z; bool arm=ax>.60+(4.6-y)*.14&&y>2.&&y<4.86; float px=clamp(fwidth(y)*1.5,.004,.05); vec3 c=uPc[0];
  if(arm){ if(y<2.93+.02*sin(vLP.z*30.)){ c=uPf.z>.5?vec3(.055,.058,.062):uPc[4]; pR_=.72; cl_=uPf.z>.5?.6:.05; } else c*=1.-.25*smoothstep(.05,0.,abs(y-2.98)); }
  else if(y>4.93){ cl_=y>5.02?.05:1.; bool hair=uPf.x<.5&&y>5.44-max(0.,z-.02)*1.15&&!(z<-.2&&y<5.6-(abs(z)-.2)*.4); c=uPc[4]; pR_=.62;
    if(y>4.93&&y<5.02&&z>-.16) c=uPc[0];
    c*=1.-.16*smoothstep(5.32,5.16,y)*smoothstep(-.1,-.3,z); c=mix(c,c*vec3(1.12,.80,.74),smoothstep(.05,.0,length(vec2(ax,(y-5.195)*2.2))-.055)*step(z,-.24)*.55);
    float br=step(z,-.2)*smoothstep(.02,.008,abs(y-5.475-.02*smoothstep(.05,.17,ax)))*step(.045,ax)*step(ax,.165); c=mix(c,uPc[5],br*.8);
    vec2 ey=vec2(ax-.098,(y-5.405)*1.9); if(z<-.2&&length(ey)<.036){ c=mix(vec3(.34,.31,.29),vec3(.02),step(length(vec2(ax-.098,y-5.405)),.021)); pR_=.25; }
    if(uPf.x>.5&&y>5.517&&(ax>.27||y>5.56||z>.05||z<-.33)){ c=uPc[3]; pR_=.30; } else if(hair){ c=uPc[5]*(.75+.5*vn2(vLP.xy*38.+z*21.)); pR_=.7; } }
  else if(y<.52){ c=vec3(.036,.032,.029); if(y<.085) c=vec3(.016); pR_=.62; c*=.8+.4*vn2(vLP.xz*14.); }
  else if(y<3.22){ c=uPc[1]; if(y>3.10){ c=vec3(.02,.018,.016); pR_=.5; } c*=1.-.3*smoothstep(.014,.004,abs(z-.01))*step(.25,ax)*step(y,2.9); }
  else if(uPf.y>.5&&y>3.24&&y<4.76){ c=uPc[2]; pR_=.78; float band=max(smoothstep(.075+px,.075,abs(y-3.71)),smoothstep(.07+px,.07,abs(ax-.37))*step(3.78,y)); float edge=max(smoothstep(.135,.12,abs(y-3.71)),smoothstep(.125,.11,abs(ax-.37))*step(3.78,y));
    c=mix(c,uPc[2]*vec3(1.1,.55,.25),edge*.75); c=mix(c,vec3(.56,.58,.60),band); pR_=mix(pR_,.34,band); if(z<-.1&&ax<.014+px) c*=.3; }
  diffuseColor.rgb=c*(1.+(dT_.a-.5)*.5*uDetail*cl_); }`;
export function personMaterial(look) { const C = (h) => new THREE.Color(h), m = new THREE.MeshStandardMaterial({ name: 'person', color: 0xffffff, roughness: .9 }); return patch(m, { person: LITE, det: surfaces().det('dCloth'), ds: .5, dc: 0, dn: .9, dr: .3, head: HEAD, dnv: 'cl_', self: 1, albedo: CLOTH, rough: 'roughnessFactor=clamp(pR_*(.9+.2*dT_.b),.05,1.);', uni: { uPc: { value: [look.shirt, look.trouser, look.vest, look.hat, look.skin, look.hair].map(C) }, uPf: { value: new THREE.Vector4(look.hasHat ? 1 : 0, look.hasVest ? 1 : 0, look.gloves ? 1 : 0, 0) } } }); }
const SKIN = [0xc58c68, 0x8a5638, 0xe0ac88, 0x6b3f28, 0xb57a52, 0xd29a76, 0x53301f], HAIR = [0x17120f, 0x241a14, 0x3a291d, 0x0e0c0b, 0x55402c, 0x6e6a66], SHIRT = [0x46566a, 0x636c72, 0x87919a, 0x474e55, 0x77695a, 0x50687f], TROU = [0x3c4859, 0x4d5257, 0x6a6452, 0x414d63], OFF = [0xa9b4bf, 0xd2d2cc, 0x3f4e60, 0x6b747a, 0x8c8378, 0x39423e];
export function look(i, z, r) { const office = z === 'office' || z === 'retail', cold = z === 'cold', p = (a) => a[(r() * a.length) | 0]; return { shirt: cold ? p([0x35496a, 0x46525f, 0x4c6179]) : office ? p(OFF) : p(SHIRT), trouser: p(TROU), vest: i % 5 === 3 ? 0xd9571a : 0xb9cf1f, hat: i % 4 === 2 ? 0xd8a21e : 0xe9e9e4, skin: p(SKIN), hair: p(HAIR), hasHat: !office && i % 6 !== 5, hasVest: !office, gloves: cold || (!office && i % 3 === 0) }; }
// ── gait: ankle position ahead of the hip, ankle height and foot pitch, for leg phase p in 0..1
const ST = .6, flat = .32; const stance = (p, S, A) => { const F = S * ST * .43, hs = clamp(1 - p / .09) * .28 * A, q = clamp((p - .32) / (ST - .32)), w = .92 * q ** 1.6 * A, x = F - S * p; return [x + .62 - .62 * Math.cos(w) + .27 * Math.sin(w), .05 + .27 * Math.cos(w) + .62 * Math.sin(w) + hs * .12, hs - w]; };
function gait(p, S, A) { p -= Math.floor(p); if (p < ST) return stance(p, S, A); const t = (p - ST) / (1 - ST), a = stance(ST, S, A), b = stance(0, S, A), e = t * t * (3 - 2 * t); return [mix(a[0], b[0], e), mix(a[1], b[1], Math.min(1, t * 1.25)) + (.05 + .10 * A) * Math.sin(PI * t), mix(a[2], b[2], ss(0, .8, t))]; }
const L1 = 1.36, L2 = 1.32, A1 = J[BI.foreR].distanceTo(J[BI.armR]), A2 = J[BI.handR].distanceTo(J[BI.foreR]);
const q1 = Q(), q2 = Q(), q3 = Q(), qi = Q(), v1 = V(0, 0, 0), v2 = V(0, 0, 0), v3 = V(0, 0, 0), v4 = V(0, 0, 0), m4 = new THREE.Matrix4();
export class Person {
  constructor(geo, lk, o = {}) {
    this.geo = geo; this.b = BONES.map(([n, p], i) => { const b = new THREE.Bone(); b.name = n; b.position.copy(p < 0 ? J[i] : v1.copy(J[i]).sub(J[p])); return b; }); BONES.forEach(([, p], i) => { if (p >= 0) this.b[p].add(this.b[i]); });
    const m = this.mesh = new THREE.SkinnedMesh(geo[1], personMaterial(lk)); m.add(this.b[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(this.b), m.matrixWorld); m.frustumCulled = false; m.name = 'worker'; m.scale.setScalar(this.k = o.k || 1);
    this.ph = o.r ? o.r() : 0; this.seed = this.ph * 40; this.v = 0; this.w = 0; this.mv = 0; this.S = 2; this.W = { carry: 0, tab: 0, jack: 0, bend: 0, sit: 0, stand: 0 }; this.hand = V(0, 0, 0); this.t = this.seed; this.arm = { R: [Q(), Q()], L: [Q(), Q()] };
  }
  // s: { pose, box, v (signed ft/s), w (rad/s) }
  step(dt, s) {
    const W = this.W, b = this.b, k = Math.min(1, dt * 6), P = s.pose, tgt = { carry: s.box || P === 'carry' || P === 'pick' || P === 'lift' || P === 'place' ? 1 : 0, tab: P === 'tablet' ? 1 : P === 'tabwalk' ? .85 : 0, jack: P === 'jack' ? 1 : 0, bend: P === 'pick' || P === 'place' ? 1 : 0, sit: P === 'sit' ? 1 : 0, stand: P === 'stand' ? 1 : 0 };
    for (const n in W) W[n] += (tgt[n] - W[n]) * (n === 'bend' ? Math.min(1, dt * 3.6) : n === 'sit' || n === 'stand' ? 1 : k);
    const still = W.sit > .5 || W.stand > .5, sp = still ? 0 : Math.abs(s.v) / this.k, tw = still ? 0 : Math.abs(s.w); this.v += (sp - this.v) * Math.min(1, dt * 9); this.t += dt; const t = this.t, turn = sp < .5 && tw > .25;
    this.S = Math.max(turn ? .9 : .5, 1.15 + 3.05 * clamp(this.v / 4.4) ** .8); const A = clamp(this.S / 4.2); this.ph = (this.ph + (s.v >= 0 ? 1 : -1) * (sp * dt) / this.S + (turn ? tw * dt * .34 : 0)) % 1; const go = sp > .12 || turn ? 1 : 0; this.mv += (go - this.mv) * Math.min(1, dt * (go ? 8 : 5)); const M = this.mv, ph = this.ph, S = turn ? 0.02 : this.S, c = Math.cos(TAU * ph) * A * M, idle = 1 - M;
    // trunk
    const sway = Math.sin(t * .55 + this.seed) * .045 * idle * (still ? .3 : 1), bd = W.bend, br = Math.sin(t * 1.5 + this.seed) * .007; const pel = v4.set(sway + .055 * Math.cos(TAU * (ph - .3)) * A * M, 3.045 - .125 * A * M - .045 * A * M * Math.cos(2 * TAU * ph) - .62 * bd - .02 * idle, .02 + .42 * bd + .10 * W.jack);
    if (W.sit) pel.set(0, 3.55, 1.78); if (W.stand) pel.y = 3.02; const pq = eu(q1, -.22 * bd - .05 * W.jack + .10 * W.sit, .08 * c, sway * -.35 + .035 * Math.sin(TAU * ph) * A * M), B = b[0]; B.position.copy(pel); B.quaternion.copy(pq);
    const lean = -.30 * bd - .035 * A * M - .11 * W.jack + .05 * W.carry * (1 - bd) + br; eu(b[1].quaternion, lean, -.09 * c, sway * .4); eu(b[2].quaternion, lean * .9 + br, -.08 * c, 0); const look = Math.sin(t * .31 + this.seed * 3) * Math.sin(t * .17 + this.seed); eu(b[3].quaternion, -.10 * W.tab + .10 * bd, look * .18 * (1 - W.tab), 0); eu(b[4].quaternion, -.30 * W.tab - .06 * W.carry + .12 * bd + .03 * c * c, look * .30 * (1 - W.tab) * (1 - .6 * M) + .05 * c, 0);
    // legs
    const pitch = -.22 * bd - .05 * W.jack + .10 * W.sit; for (const [n, o, sx] of [['R', 0, 1], ['L', .5, -1]]) { const g = gait(ph + o, S, A * (turn ? .5 : 1)), th = BI['thigh' + n]; let f = g[0] * M, h = mix(flat, g[1], M), fp = g[2] * M; if (W.sit) { f = sx > 0 ? .05 : -.25; h = 2.06; fp = sx > 0 ? .12 : 0; } const hip = v1.copy(J[th]).sub(J[0]).applyQuaternion(pq).add(pel), dy = h - hip.y, dz = -f + .02 - hip.z, d = clamp(Math.hypot(dy, dz), .9, L1 + L2 - .012), a = Math.atan2(-dz, -dy), u = a + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), kn = PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)); eu(b[th].quaternion, u - .015 - pitch, W.sit ? 0 : -.05 * sx - .08 * c, W.sit ? sx * .10 : 0); eu(b[th + 1].quaternion, -kn + .045, 0, 0); eu(b[th + 2].quaternion, fp - (u - kn) - .03, 0, 0); }
    // arms: relaxed swing, then pulled toward a job-specific target by IK
    q2.copy(pq).multiply(b[1].quaternion); const sp0 = v2.copy(J[1]).sub(J[0]).applyQuaternion(pq).add(pel), ch = v3.copy(J[2]).sub(J[1]).applyQuaternion(q2).add(sp0).clone(), cq = q2.multiply(b[2].quaternion).clone(), ci = cq.clone().invert();
    const wk = Math.max(W.carry, W.tab, W.jack, W.sit, W.stand), low = bd; this.hand.set(0, mix(3.42, 2.42, low), mix(-1.02, -1.42, low));
    for (const [n, sx] of [['R', 1], ['L', -1]]) { const i = BI['arm' + n], a = this.arm[n]; eu(a[0], (n === 'R' ? -1 : 1) * .38 * c + .03 + .02 * Math.sin(t * .8 + sx), 0, -sx * .15); eu(a[1], .20 + .22 * A * M + (n === 'R' ? -1 : 1) * .20 * c, 0, -sx * .05);
      if (wk > .01) { const T = v1; if (W.sit) T.set(sx * .40, 4.0, sx > 0 ? .70 : .72); else if (W.stand) T.set(sx > 0 ? .34 : -.70, sx > 0 ? 3.80 : 3.96, -.74); else if (W.tab >= W.carry && W.tab >= W.jack) sx < 0 ? T.set(-.47, 3.66, -.62) : T.set(.20, 3.92 + .02 * Math.sin(t * 5) * Math.max(0, Math.sin(t * .9)), -.60); else if (W.jack > W.carry) T.set(sx * .34, 3.36, -.86); else T.set(sx * .70, this.hand.y, this.hand.z + .16);
        const sh = v2.copy(J[i]).sub(J[2]).applyQuaternion(cq).add(ch), d = T.sub(sh), D = clamp(d.length(), .5, A1 + A2 - .01); d.normalize(); const x = (A1 * A1 - A2 * A2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, A1 * A1 - x * x)), pole = v3.set(sx * .45, -1, .35); pole.addScaledVector(d, -pole.dot(d)).normalize(); const up = pole.multiplyScalar(hh).addScaledVector(d, x), fo = d.multiplyScalar(D).sub(up).normalize(); up.normalize(); q1.setFromUnitVectors(v2.copy(J[i + 1]).sub(J[i]).normalize(), up.applyQuaternion(ci)); q3.setFromUnitVectors(v2.copy(J[i + 2]).sub(J[i + 1]).normalize(), fo.applyQuaternion(ci)); q3.premultiply(qi.copy(q1).invert()); const e = ss(0, 1, wk); a[0].slerp(q1, e); a[1].slerp(q3, e); pq.copy(B.quaternion); }
      b[i].quaternion.copy(a[0]); b[i + 1].quaternion.copy(a[1]); eu(b[i + 2].quaternion, W.carry * .2, 0, sx * (.05 + .22 * W.carry)); }
  }
  at(x, y, z, ry) { this.mesh.position.set(x, y, z); this.mesh.rotation.y = ry; }
  lod(near) { const g = this.geo[near ? 0 : 1]; if (this.mesh.geometry !== g) this.mesh.geometry = g; }
}
