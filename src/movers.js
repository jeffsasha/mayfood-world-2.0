// Depth maps for moving objects (layer 1), and the planar floor reflection used at eye level.
import * as THREE from 'three'; import { U } from './materials.js';
export const MOVER = 1;
export const asMover = (o) => { o.traverse((c) => { if (c.isMesh) { c.layers.enable(MOVER); c.castShadow = false; c.receiveShadow = true; c.frustumCulled = false; } }); return o; };
const depthRT = (w, h, cmp) => { const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.format = THREE.DepthFormat; if (cmp) { d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; } else d.minFilter = d.magFilter = THREE.NearestFilter; return new THREE.WebGLRenderTarget(w, h, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); };
const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
export class MoverShadows {
  constructor(r, scene) { this.r = r; this.scene = scene; this.mat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.sun = new THREE.OrthographicCamera(-330, 330, 250, -250, 60, 1100); this.top = new THREE.OrthographicCamera(-190, 190, 100, -100, 0, 31); this.top.position.set(0, 30, 0); this.top.up.set(0, 0, -1); this.top.lookAt(0, 0, 0); for (const c of [this.sun, this.top]) c.layers.set(MOVER); this.setSize(4096, 2048); }
  setSize(n, t) { if (this.a && this.a.width === n && this.b.width === t) return; this.a?.dispose(); this.b?.dispose(); this.a = depthRT(n, Math.round(n * 25 / 33), true); this.b = depthRT(t, Math.round(t / 1.9)); this.r.initRenderTarget(this.a); this.r.initRenderTarget(this.b); U.uDyn.value = this.a.depthTexture; U.uTop.value = this.b.depthTexture; }
  render(sunPos, sunOn, inside) { const { r, scene } = this, keep = r.getRenderTarget(), need = r.shadowMap.needsUpdate, bg = scene.background, om = scene.overrideMaterial; r.shadowMap.needsUpdate = false; scene.background = null; scene.overrideMaterial = this.mat;
    U.uDynOn.value = sunOn ? 1 : 0; U.uTopOn.value = inside ? 1 : 0; const go = (cam, rt) => { r.setRenderTarget(rt); r.clear(); r.render(scene, cam); };
    if (sunOn) { const c = this.sun; c.position.copy(sunPos); c.lookAt(0, 0, 0); c.updateMatrixWorld(); go(c, this.a); U.uDynM.value.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); } if (inside) go(this.top, this.b);
    scene.overrideMaterial = om; scene.background = bg; r.shadowMap.needsUpdate = need; r.setRenderTarget(keep); }
  off() { U.uDynOn.value = U.uTopOn.value = 0; }
}
// Mirror of the scene in the finished floor (y = 0). Sampled through mip levels so burnished concrete gives long soft reflections.
export class FloorReflection {
  constructor(r, scene) { this.r = r; this.scene = scene; this.cam = new THREE.PerspectiveCamera(); this.rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); U.uRefl.value = this.rt.texture; this.k = .5; }
  setSize(w, h) { this.rt.setSize(Math.max(8, Math.round(w * this.k)), Math.max(8, Math.round(h * this.k))); }
  render(cam, hide) { const { r, rt, cam: c } = this; cam.updateMatrixWorld(); const p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    c.position.set(p.x, -p.y, p.z); const t = new THREE.Vector3(p.x + d.x, -p.y - d.y, p.z + d.z); c.up.set(u.x, -u.y, u.z); c.lookAt(t); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    U.uReflM.value.copy(BIAS).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.02).applyMatrix4(c.matrixWorldInverse), v = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), m = c.projectionMatrix, e = m.elements, q = new THREE.Vector4((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; c.projectionMatrixInverse.copy(m).invert();
    const keep = r.getRenderTarget(), need = r.shadowMap.needsUpdate, on = U.uReflOn.value, vis = hide.map((o) => o.visible); r.shadowMap.needsUpdate = false; U.uReflOn.value = 0; hide.forEach((o) => { o.visible = false; }); r.setRenderTarget(rt); r.clear(); r.render(this.scene, c); r.setRenderTarget(keep); hide.forEach((o, i) => { o.visible = vis[i]; }); U.uReflOn.value = on; r.shadowMap.needsUpdate = need; }
}
