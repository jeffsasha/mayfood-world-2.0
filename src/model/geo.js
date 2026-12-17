// Geometry accumulator shared by the browser, the GLB asset generator and the light baker.
import * as THREE from 'three';
export const toWorld = (x, y, e = 0) => new THREE.Vector3(x - 183, e, 92.5 - y);

export class Builder {
  constructor() { this.m = new Map(); }
  buf(mat) { if (!this.m.has(mat)) this.m.set(mat, { p: [], n: [], u: [], c: [], e: [], i: [] }); return this.m.get(mat); }
  quad(mat, a, b, c, d, uv, col) { // CCW from outside
    const g = this.buf(mat), k = g.p.length / 3;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const q = [a, b, c, d], Lu = Math.hypot(ux, uy, uz) + 1, Lv = Math.hypot(vx, vy, vz) + 1; g.e.push(1, 1, Lu, Lv, Lu, 1, 1, Lv, Lu, Lv, 1, 1, 1, Lv, Lu, 1); // distance to each edge + 1; 0 = no edge data
    for (let j = 0; j < 4; j++) {
      g.p.push(...q[j]); g.n.push(nx, ny, nz);
      if (uv) g.u.push(uv[j * 2], uv[j * 2 + 1]);
      else if (Math.abs(ny) > .7) g.u.push(q[j][0], -q[j][2]);
      else if (Math.abs(nx) > .7) g.u.push(-q[j][2], q[j][1]);
      else g.u.push(q[j][0], q[j][1]);
      const cc = col || [1, 1, 1]; g.c.push(cc[0], cc[1], cc[2]);
    }
    g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // axis-aligned box in world feet. mats: string, or {px,nx,py,ny,pz,nz,all}; null face = skipped
  box(x0, y0, z0, x1, y1, z1, mats, col) {
    const M = (f) => typeof mats === 'string' ? mats : (f in mats ? mats[f] : mats.all); let t;
    if ((t = M('px'))) this.quad(t, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], null, col);
    if ((t = M('nx'))) this.quad(t, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], null, col);
    if ((t = M('py'))) this.quad(t, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], null, col);
    if ((t = M('ny'))) this.quad(t, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], null, col);
    if ((t = M('pz'))) this.quad(t, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], null, col);
    if ((t = M('nz'))) this.quad(t, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], null, col);
    return this;
  }
  // box given in plan coordinates
  pbox(x0, y0, e0, x1, y1, e1, mats, col) { return this.box(x0 - 183, e0, 92.5 - y1, x1 - 183, e1, 92.5 - y0, mats, col); }
  // square bar between two points
  bar(a, b, w, mat, h = w, col) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); d.normalize();
    const up = Math.abs(d.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const s = new THREE.Vector3().crossVectors(d, up).normalize().multiplyScalar(w / 2), t = new THREE.Vector3().crossVectors(s, d).normalize().multiplyScalar(h / 2);
    const P = (q, i, j) => [q.x + s.x * i + t.x * j, q.y + s.y * i + t.y * j, q.z + s.z * i + t.z * j], uv = [0, 0, L, 0, L, w, 0, w];
    this.quad(mat, P(A, 1, -1), P(B, 1, -1), P(B, 1, 1), P(A, 1, 1), uv, col); this.quad(mat, P(B, -1, -1), P(A, -1, -1), P(A, -1, 1), P(B, -1, 1), uv, col);
    this.quad(mat, P(A, 1, 1), P(B, 1, 1), P(B, -1, 1), P(A, -1, 1), uv, col); this.quad(mat, P(A, -1, -1), P(B, -1, -1), P(B, 1, -1), P(A, 1, -1), uv, col);
    this.quad(mat, P(B, 1, -1), P(B, -1, -1), P(B, -1, 1), P(B, 1, 1), null, col); this.quad(mat, P(A, -1, -1), P(A, 1, -1), P(A, 1, 1), P(A, -1, 1), null, col);
    return this;
  }
  add(mat, geo, mtx, col) { // any indexed or non-indexed three geometry
    const g = this.buf(mat), k = g.p.length / 3, G = geo.clone(); if (mtx) G.applyMatrix4(mtx);
    const p = G.attributes.position, n = G.attributes.normal, u = G.attributes.uv, c = col || [1, 1, 1];
    for (let j = 0; j < p.count; j++) { g.p.push(p.getX(j), p.getY(j), p.getZ(j)); g.n.push(n.getX(j), n.getY(j), n.getZ(j)); g.u.push(u ? u.getX(j) : 0, u ? u.getY(j) : 0); g.c.push(...c); g.e.push(0, 0, 0, 0); }
    if (G.index) for (const v of G.index.array) g.i.push(v + k); else for (let j = 0; j < p.count; j++) g.i.push(j + k);
    return this;
  }
  geometry(mat) {
    const g = this.m.get(mat), o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
    o.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
    if (g.e.length === g.p.length / 3 * 4 && g.e.some((v) => v)) o.setAttribute('_edge', new THREE.Float32BufferAttribute(g.e, 4));
    if (g.c.some((v) => v !== 1)) o.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3));
    o.setIndex(g.i); return o;
  }
  group(mats, name = '') { // mats: (name) => material
    const G = new THREE.Group(); G.name = name;
    for (const k of this.m.keys()) { const me = new THREE.Mesh(this.geometry(k), mats(k)); me.name = k; me.castShadow = me.receiveShadow = true; G.add(me); }
    return G;
  }
}
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
export const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0, (s ^ (s >>> 13)) >>> 0) / 4294967296);
