// Draws the operations engine: workers, lift trucks, pallets, tractor-trailers and dock doors.
import * as THREE from 'three'; import { M4 } from '../model/geo.js'; import { TINTS } from '../model/building3d.js'; import { asMover } from '../movers.js'; import { U } from '../materials.js'; import { Sim } from './sim.js'; import { Person, look } from './people.js'; import { DRY_DOCKS, COLD_DOCKS } from '../data/building.js';
const X = (x) => x - 183, Z = (y) => 92.5 - y, G = -4, ZERO = new THREE.Matrix4().makeScale(0, 0, 0), ryOf = (h) => Math.atan2(-Math.cos(h), Math.sin(h)), PAINT = [[.82, .83, .84], [.78, .79, .8], [.07, .075, .08], [.24, .26, .28], [.30, .035, .04], [.06, .12, .24]], rand = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
// instanced copies of one asset, addressed by key; released slots are filled from the end
class Pool {
  constructor(asset, cap, tinted) { this.g = new THREE.Group(); this.ms = asset.map((c) => { const m = new THREE.InstancedMesh(c.geometry, c.material, cap); m.name = c.name; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (c.name === tinted) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); this.g.add(m); return m; }); this.ix = new Map(); this.keys = []; this.cap = cap; asMover(this.g); }
  set(k, mat, col) { let i = this.ix.get(k); if (i === undefined) { if (this.keys.length >= this.cap) return; i = this.keys.length; this.keys.push(k); this.ix.set(k, i); for (const m of this.ms) { m.count = i + 1; m.visible = true; } } for (const m of this.ms) { m.setMatrixAt(i, mat); m.instanceMatrix.needsUpdate = true; if (col && m.instanceColor) { m.instanceColor.setXYZ(i, ...col); m.instanceColor.needsUpdate = true; } } }
  del(k) { const i = this.ix.get(k); if (i === undefined) return; const n = this.keys.length - 1, last = this.keys[n]; for (const m of this.ms) { if (i !== n) { const a = m.instanceMatrix.array; a.copyWithin(i * 16, n * 16, n * 16 + 16); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) { m.instanceColor.array.copyWithin(i * 3, n * 3, n * 3 + 3); m.instanceColor.needsUpdate = true; } } m.count = n; m.visible = n > 0; } this.keys[i] = last; this.ix.set(last, i); this.keys.pop(); this.ix.delete(k); }
}
export class Ops {
  constructor(app, A, M, B, site, Q, mobile) {
    this.app = app; this.B = B; this.lodD = Q.lod; const g = this.group = new THREE.Group(); g.name = 'operations'; this.people = new THREE.Group(); this.goods = new THREE.Group(); this.placed = new THREE.Group(); g.add(this.people, this.goods); this.placed.name = 'placed'; this.still = [site.getObjectByName('still'), B.equipment.getObjectByName('still')];
    const cells = this.cells = B.racking.userData.cells, full = Array.from({ length: B.racking.userData.count }, (_, i) => !!cells[i]); const sim = this.sim = new Sim({ seed: 1 + (Math.random() * 900 | 0), people: mobile || Q.fps < 60 ? 12 : 22, full }); const r = rand(77);
    const P = (n, cap, t) => { const p = new Pool(A[n], cap, t); g.add(p.g); return p; }; this.p = {}; for (const n of ['forklift', 'fl_inner', 'fl_forks', 'reach', 'rt_mid', 'rt_top', 'rt_panto', 'rt_forks']) this.p[n] = P(n, 4); for (const n of ['pallet_jack', 'pj_handle']) this.p[n] = P(n, 2); for (const n of ['box1', 'tablet']) this.p[n] = P(n, 32); this.p.trailer = P('trailer', 4); this.p.tractor = P('tractor', 4, 'paint');
    const kinds = ['load_dry_a', 'load_dry_b', 'load_dry_c', 'load_cold_a', 'load_cold_b', 'load_retail_b']; this.pal = {}; this.put = {}; for (const k of kinds) { this.pal[k] = new Pool(A[k], 48, 'carton'); this.goods.add(this.pal[k].g); this.put[k] = new Pool(A[k], 160, 'carton'); this.placed.add(this.put[k].g); }
    this.where = new Map(); // rack cell → pallet put there by a reach truck
    const geo = { 1: [A.worker_hat[0].geometry, A.worker_hat_lo[0].geometry], 0: [A.worker_hair[0].geometry, A.worker_hair_lo[0].geometry] }; this.w = []; const add = (a, z, i) => { const l = look(i, z, r), p = new Person(geo[l.hasHat ? 1 : 0], l, { k: .94 + r() * .11, r }); p.a = a; asMover(p.mesh); this.people.add(p.mesh); this.w.push(p); };
    sim.agents.forEach((a, i) => { add(a, a.z || a.side, i); });
    sim.on('take', (i, p) => this.take(i, p)); sim.on('put', (i, p) => this.store(i, p)); sim.on('gone', (p) => { this.pal[p.kind]?.del(p.id); });
    this.on = true; this.m = new THREE.Matrix4(); this.n = new THREE.Matrix4(); this.door = new Float32Array(15); this.doorOf = [...DRY_DOCKS, ...COLD_DOCKS].reduce((o, x, i) => ({ ...o, [Math.round(x)]: i }), {}); for (const d of sim.docks) d.i = [...DRY_DOCKS, ...COLD_DOCKS].findIndex((x) => Math.abs(x - d.x) < .6);
    for (let t = 0; t < 14; t += .1) sim.step(.1); this.last = sim.agents.map((a) => [...a.pose]);
  }
  get allowed() { return !['structure', 'plan', 'opening'].includes(this.app.mode); }
  get visible() { return this.on && this.allowed; }
  setQuality(Q) { this.lodD = Q.lod; }
  // show or hide everything that moves; with activity off the model returns to its parked state
  apply() { const v = this.visible, a = this.app; this.group.visible = v; this.people.visible = !['exterior'].includes(a.mode); this.goods.visible = !!a.s.stock && !!a.s.racking; this.placed.visible = !!a.s.stock && !!a.s.racking; for (const s of this.still) s.visible = !v; if (!v) { this.B.doors.open.fill(0); this.B.doors.place(); U.uDoors.value.fill(0); this.door.fill(-1); } a.shadow(); }
  take(i, p) { const w = this.where.get(i), c = this.cells[i]; if (w) { this.put[w.kind].del(i); this.where.delete(i); Object.assign(p, { kind: w.kind, tint: w.tint, ro: w.ry - ryOf(p.a) }); } else if (c) { for (const m of c.g.children) { m.setMatrixAt(c.i, ZERO); m.instanceMatrix.needsUpdate = true; } p.kind = c.kind; p.tint = c.tint; p.ro = Math.PI / 2 - ryOf(p.a); this.app.shadow(); } }
  store(i, p) { const ry = ryOf(p.a) + (p.ro || 0); this.where.set(i, { kind: p.kind, tint: p.tint, ry }); this.put[p.kind].set(i, M4(X(p.x), p.e, Z(p.y), 0, ry), TINTS[p.tint]); }
  update(dt) {
    if (!this.visible) return false; const { sim, p, m, n } = this; sim.step(dt); const cam = this.app.cam.position, B = this.B;
    for (const q of sim.pal) { if (!this.pal[q.kind]) q.kind = 'load_dry_a'; m.makeRotationY(ryOf(q.a) + (q.ro || 0)).setPosition(X(q.x), q.e + (q.on ? 0 : .01), Z(q.y)); this.pal[q.kind].set(q.id, m, TINTS[q.tint]); }
    sim.agents.forEach((a, i) => {
      const o = a.pose, ry = ryOf(o[2]), L = this.last[i], w = this.w[i]; let dh = o[2] - L[2]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const om = dt > 0 ? dh / dt : 0; this.last[i] = [...o]; const part = (k, x, y, z, s) => { n.makeTranslation(x, y, z); if (s) n.scale(new THREE.Vector3(1, 1, s)); p[k].set(a.id, n.premultiply(m)); };
      if (a.type === 'person') {
        w.step(dt, { pose: o[5], box: a.box, v: a.speed, w: om }); w.at(X(o[0]), .03, Z(o[1]), ry); const d = w.mesh.position.distanceTo(cam); w.lod(d < this.lodD); m.makeRotationY(ry).setPosition(X(o[0]), .03, Z(o[1]));
        if (a.box) { const h = w.hand; n.makeTranslation(0, (h.y - .52) * w.k, (h.z - .22) * w.k); p.box1.set(i, n.premultiply(m)); } else p.box1.del(i);
        if (w.W.tab > .4 && d < 260) { n.makeRotationFromEuler(new THREE.Euler(.62, 0, 0)).setPosition(-.14 * w.k, 3.80 * w.k, -.92 * w.k); p.tablet.set(i, n.premultiply(m)); } else p.tablet.del(i);
        if (a.job === 'jack') { part('pallet_jack', 0, 0, -2.45); n.makeRotationX(.55).setPosition(0, .95, -2.43); p.pj_handle.set(a.id, n.premultiply(m)); n.makeRotationY(Math.PI / 2).setPosition(0, .36, -4.75); this.pal.load_retail_b.set('jack', n.premultiply(m), TINTS[0]); }
        return; }
      m.makeRotationY(ry).setPosition(X(o[0]), 0, Z(o[1])); const l = Math.max(.06, o[3]), e = o[4];
      if (a.type === 'fl') { part('forklift', 0, 0, 0); part('fl_inner', 0, l * .5, 0); part('fl_forks', 0, l, 0); w.step(dt, { pose: 'sit', v: 0, w: 0 }); w.at(X(o[0]), 0, Z(o[1]), ry); }
      else { const top = Math.max(0, l - 3.7); part('reach', 0, 0, 0); part('rt_mid', 0, top * .5, 0); part('rt_top', 0, top, 0); part('rt_panto', 0, l, -.1, Math.max(.12, e)); part('rt_forks', 0, l, -e); w.step(dt, { pose: 'stand', v: 0, w: 0 }); n.makeTranslation(0, .94, 2.55).premultiply(m); w.at(n.elements[12], .94, n.elements[14], ry); }
      w.lod(w.mesh.position.distanceTo(cam) < this.lodD); });
    for (const d of sim.docks) { const f = sim.rig(d); if (f) { m.makeRotationY(ryOf(f[2])).setPosition(X(f[0]), G, Z(f[1])); p.tractor.set(d.i, m, PAINT[(d.color ?? d.i) % PAINT.length]); m.makeRotationY(ryOf(f[5])).setPosition(X(f[3]), G, Z(f[4])); p.trailer.set(d.i, m); } else { p.tractor.del(d.i); p.trailer.del(d.i); } }
    let ch = 0; const D = this.door, set = (i, v) => { if (Math.abs(D[i] - v) > .002 || (v !== D[i] && (v === 0 || v === 1))) { if (v === 0 || v === 1 || D[i] < 0) ch = 2; else ch ||= 1; D[i] = v; B.doors.open[i] = v; } }; for (const d of sim.docks) { const v = d.open * d.open * (3 - 2 * d.open); set(d.i, v); U.uDoors.value[d.i] = v * .22; } set(14, 1); U.uDoors.value[14] = 1; if (ch) { B.doors.place(); if (ch > 1) this.app.shadow(); }
    return true; }
}
