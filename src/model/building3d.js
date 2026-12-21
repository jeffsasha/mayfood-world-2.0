import * as THREE from 'three'; import { when } from '../assets.js'; import { LITE } from '../lite.js';
import * as B from '../data/building.js';
import { Builder, M4, rng } from './geo.js';
import { interiorSolids, exteriorSolids, rackBays, fixtures, EXT } from './solids.js';
import { facadeMaterial, patch } from '../materials.js'; import { FLOOR, CARTS } from '../ops/layout.js';
export const TINTS = [[1, 1, 1], [.85, .85, .88], [1.1, 1.15, 1.2], [.9, 1.0, 1.15], [1.4, 1.95, 3.0], [.62, .58, .56], [1.25, 1.65, 2.4], [.85, .72, .6], [.8, 1.1, 1.75]];
const { W, D, LEVEL: L, EXT_T: T } = B, G0 = L.grade, X = (x) => x - 183, Z = (y) => 92.5 - y;

// clones the material set so a group can carry its own clipping plane
const withPlanes = (M, planes) => { const c = {}; return (k) => { if (c[k]) return c[k]; const s = M[k], m = s.clone(); m.name = k; return (c[k] = patch(m, { ...s.po, planes })); }; };
export const cutPlane = () => new THREE.Plane(new THREE.Vector3(0, -1, 0), 60);

function opening(b, o, at, side, inward) { // at(along, depth, e) → world; depth + = inward from outer face
  const [a, z, lo, hi, kind] = o, box = (a0, a1, d0, d1, e0, e1, m) => { const p = at(a0, d0), q = at(a1, d1); b.box(Math.min(p[0], q[0]), e0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), e1, Math.max(p[1], q[1]), m); };
  const frame = (m, w = .2, d0 = .2, d1 = .55) => { box(a, a + w, d0, d1, lo, hi, m); box(z - w, z, d0, d1, lo, hi, m); box(a, z, d0, d1, hi - w, hi, m); if (lo > 0) box(a, z, d0, d1, lo, lo + w, m); };
  if (kind === 'window' || kind === 'glazing') { frame('mullion'); box(a, z, .34, .38, lo, hi, 'glassExt'); if (kind === 'glazing') for (let k = 1; k < 4; k++) { const x = a + (z - a) * k / 4; box(x - .09, x + .09, .2, .52, lo, hi, 'mullion'); } if (lo < 20) box(a - .1, z + .1, -.12, .1, lo - .2, lo, 'coping'); }
  else if (kind === 'louver') { frame('mullion', .15, .1, .5); for (let e = lo + .2; e < hi - .1; e += .4) box(a, z, .14, .42, e, e + .2, 'steelGrey'); box(a, z, .5, .55, lo, hi, 'blackIn'); }
  else if (kind === 'man') { frame('mullion', .16, .05, .6); box(a + .16, z - .16, .25, .42, 0, hi - .16, 'doorLeaf'); box(z - .55, z - .35, .1, .25, 3.1, 3.5, 'chromeIn'); }
  else if (kind === 'entry') { frame('mullion', .28, .15, .6); box(a, z, .34, .38, 0, hi, 'glassExt'); const w = (z - a); for (const f of [.24, .5, .76]) box(a + w * f - .12, a + w * f + .12, .15, .58, 0, hi, 'mullion'); box(a, z, .15, .58, 7.6, 7.85, 'mullion'); for (const s of [-.3, .3]) box(a + w / 2 + s - .05, a + w / 2 + s + .05, .02, .12, 2.6, 5, 'chromeIn'); }
  else if (kind === 'dock' || kind === 'drive') { const tr = kind === 'dock' ? hi * 2 + .3 : hi * 2 - .4; for (const x of [a - .42, z + .17]) { box(x, x + .25, .76, 1.12, 0, tr, 'galv'); for (let e = 2; e < tr; e += 3.2) box(x - .1, x + .35, .75, .8, e, e + .25, 'steelGrey'); } box(a - .3, z + .3, .8, 1.3, tr - .35, tr, 'steelGrey'); for (const x of [a + 1, z - 1.6]) box(x, x + .6, .86, 1.22, tr - .42, tr + .02, 'black' + 'In');
    if (kind === 'dock') { box(a - 1, a - .1, -.9, .05, 0, hi + .2, 'rubber'); box(z + .1, z + 1, -.9, .05, 0, hi + .2, 'rubber'); box(a - 1, z + 1, -.9, .05, hi - .4, hi + 1.6, 'rubber'); for (const x of [a + .6, z - 1.6]) box(x, x + 1, -.45, 0, -1.5, -.1, 'rubber'); box(a + 1.2, z - 1.2, .8, 9, -.02, .05, 'steelPlate'); for (const x of [a + .95, z - 1.2]) box(x, x + .25, .8, 9, 0, .06, 'safety'); for (const x of [a - .5, z + .2]) box(x, x + .3, 1.2, 1.5, 0, 3.5, 'safety'); } }
}

// Sectional doors on vertical-lift tracks. State lives in doors.open[i], 0 closed to 1 open.
function dockDoors(mat) {
  const g = new THREE.Group(); g.name = 'dockDoors'; const list = B.REAR.filter((o) => o[4] === 'dock' || o[4] === 'drive'), order = [...list.filter((o) => o[4] === 'dock'), ...list.filter((o) => o[4] === 'drive')], sets = [];
  for (const [w, h, n, from, to] of [[9, 10, 5, 0, 14], [12, 14, 7, 14, 15]]) { const b = new Builder(), q = h / n; for (let k = 0; k < n; k++) { b.box(-w / 2 - .15, k * q + .015, -.09, w / 2 + .15, (k + 1) * q - .015, .07, 'dockDoor'); for (const e of [.28, .72]) b.box(-w / 2 - .1, (k + e) * q - .05, .07, w / 2 + .1, (k + e) * q + .05, .1, 'dockDoor'); for (const x of [-w / 2 + .1, 0, w / 2 - .35]) b.box(x, (k + 1) * q - .2, .07, x + .22, (k + 1) * q + .2, .12, 'galv'); }
    for (const f of [-.22, .22]) { b.box(w * f - .75, 1.5 * q - .42, -.11, w * f + .75, 1.5 * q + .42, .11, 'mullion'); b.box(w * f - .66, 1.5 * q - .33, -.125, w * f + .66, 1.5 * q + .33, .125, 'glassExt'); } b.box(-w / 2 - .1, -.08, -.1, w / 2 + .1, .04, .08, 'rubber'); b.box(-.5, .35, .1, .5, .55, .2, 'black' + 'In');
    const G = b.group(mat); for (const m of G.children) { const im = new THREE.InstancedMesh(m.geometry, m.material, to - from); im.name = m.name; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); sets.push([im, from, to, h]); } }
  const open = new Float32Array(15), m4 = new THREE.Matrix4(); const place = () => { for (const [im, a, z, h] of sets) { for (let i = a; i < z; i++) { const o = order[i]; m4.makeTranslation(X((o[0] + o[1]) / 2), open[i] * (h - .35), Z(D - .9)); m4.multiply(new THREE.Matrix4().makeRotationY(0)); im.setMatrixAt(i - a, m4); } im.instanceMatrix.needsUpdate = true; } }; place(); return { group: g, open, place };
}

function envelope(M, cuts) {
  const out = {};
  for (const side of ['front', 'rear', 'side1', 'side9']) {
    const g = new THREE.Group(), pl = [cuts[side]], mat = withPlanes(M, pl), b = new Builder(), len = side.startsWith('side') ? D : W, fm = facadeMaterial(side === 'side9' ? 'side1' : side, len, pl);
    const uvOf = { front: 'pz', rear: 'nz', side1: 'nx', side9: 'px' }[side], tmp = new Builder();
    for (const s of exteriorSolids(side)) tmp.pbox(s.x0, s.y0, s.e0, s.x1, s.y1, s.e1, { all: 'tiltIn', [uvOf]: 'FACADE' });
    const fg = tmp.geometry('FACADE'), p = fg.attributes.position, u = fg.attributes.uv; // along-wall feet; side texture runs from the street corner
    for (let i = 0; i < p.count; i++) u.setXY(i, side === 'front' || side === 'rear' ? p.getX(i) + 183 : 92.5 - p.getZ(i), p.getY(i));
    const me = new THREE.Mesh(fg, fm); me.castShadow = me.receiveShadow = true; g.add(me); tmp.m.delete('FACADE');
    const at = { front: (a, d) => [X(a), Z(d)], rear: (a, d) => [X(a), Z(D - d)], side1: (a, d) => [X(d), Z(a)], side9: (a, d) => [X(W - d), Z(a)] }[side];
    const bx = (a0, a1, d0, d1, e0, e1, m) => { const q = at(a0, d0), r = at(a1, d1); b.box(Math.min(q[0], r[0]), e0, Math.min(q[1], r[1]), Math.max(q[0], r[0]), e1, Math.max(q[1], r[1]), m); };
    EXT[side].o.forEach((o) => o[4] === 'slot' ? 0 : opening(b, o, at));
    // coping follows the parapet steps
    if (side === 'rear') { bx(27, 339, -.15, T + .15, L.roofRear, L.roofRear + .35, 'coping'); for (const [a, z] of [[0, 27], [339, 366]]) { bx(a, z, -.15, T + .15, L.parapet, L.parapet + .35, 'coping'); } }
    else { const sl = EXT[side].o.filter((o) => o[4] === 'slot'); let c = 0; for (const o of [...sl, [len, len]]) { if (o[0] > c) bx(c, o[0], -.15, T + .15, L.parapet, L.parapet + .35, 'coping'); if (o[1] > o[0]) bx(o[0], o[1], -.05, T + .15, L.slotTop, L.slotTop + .3, 'coping'); c = o[1]; } }
    const fr = (a, z, lo, hi, d = .45, m = 'frameGrey') => bx(a, z, -d, 0, lo, hi, m); // projecting surrounds (finished-floor elevations)
    if (side === 'front') {
      for (const f of [(x) => x, (x) => W - x]) { const q = (a, z, lo, hi) => fr(Math.min(f(a), f(z)), Math.max(f(a), f(z)), lo, hi); q(-.45, 19.3, 24.6, 27.6); q(-.45, 19.3, 9.6, 15); q(15.7, 19.3, G0, 24.6); }
      for (const [a, z, i] of [[114, 131, 3], [164, 202, 3.5]]) { fr(a, a + i, 0, 27.6); fr(z - i, z, 0, 27.6); fr(a + i, z - i, 23.6, 27.6); bx(a - 1.6, z + 1.6, -4.4, 0, 11, 12.1, 'canopy'); bx(a - 1.6, z + 1.6, -4.45, -4.3, 10.8, 12.3, 'coping'); }
    }
    if (side.startsWith('side')) { fr(-.45, 36.4, 24.6, 27.6); fr(-.45, 36.4, 9.6, 15); fr(14.8, 19.2, G0, 24.6); fr(32.2, 36.4, G0, 24.6); }
    if (side === 'rear') {
      for (let x = 27; x < 340; x += 26) bx(x - .55, x + .55, -.5, 0, G0, L.roofRear, 'pilaster');
      for (const [a, z, e] of [[5, 107, 12.4], [128, 360, 12.4], [107, 128.5, 15.2]]) { bx(a, z, -5.2, 0, e, e + .8, 'canopy'); bx(a, z, -5.3, -5.1, e - .15, e + .95, 'coping'); for (let x = a + 2; x < z; x += 13) b.bar([X(x), e + 4, Z(D)], [X(x), e + .8, Z(D + 4.8)], .16, 'coping'); }
    }
    const t1 = tmp.group(mat), t2 = b.group(mat); g.add(t1, t2); g.name = 'ext-' + side; out[side] = g; if (side === 'rear') { out.doors = dockDoors(mat); g.add(out.doors.group); }
  }
  return out;
}

function partitions(M, cut) {
  const mat = withPlanes(M, [cut]), b = new Builder();
  for (const { w, s } of interiorSolids()) {
    for (const q of s) b.pbox(q.x0, q.y0, q.e0, q.x1, q.y1, q.e1, w.k);
    const [x1, y1, x2] = w.p, ax = x2 !== x1, t = w.t;
    for (const [a, z, lo, hi, kind] of w.o || []) {
      const bx = (a0, a1, d0, d1, e0, e1, m) => ax ? b.pbox(x1 + a0, y1 + d0, e0, x1 + a1, y1 + d1, e1, m) : b.pbox(x1 + d0, y1 + a0, e0, x1 + d1, y1 + a1, e1, m), h = t / 2 + .06;
      const fr = (m, f = .16) => { bx(a, a + f, -h, h, lo, hi, m); bx(z - f, z, -h, h, lo, hi, m); bx(a, z, -h, h, hi - f, hi, m); };
      if (kind === 'door' || kind === 'door2') { fr('mullion'); if (kind === 'door2') bx(a + .1, (a + z) / 2, -.07, .07, .04, hi - .16, 'doorLeaf'); // leaves shown open at 90 degrees
        const lf = kind === 'door' ? [[a + .16, z - a - .3, 1]] : [[z - .16, (z - a) / 2, -1]]; for (const [p, w0] of lf) bx(p - .07, p + .07, h, h + w0, .04, hi - .16, kind === 'door' ? 'doorWood' : 'doorLeaf'); }
      else if (kind === 'store') { fr('mullion', .14); bx(a, z, -h, h, lo, lo + .14, 'mullion'); bx(a, z, -.03, .03, lo, hi, 'glass'); const n = Math.max(1, Math.round((z - a) / 4)); for (let k = 1; k < n; k++) bx(a + (z - a) * k / n - .06, a + (z - a) * k / n + .06, -.14, .14, lo, hi, 'mullion'); }
      else if (kind === 'roll') { const o = .88; for (const s of [-1, 1]) { const d = s > 0 ? [t / 2, t / 2 + .5] : [-t / 2 - .5, -t / 2]; bx(a - .5, a, ...d, 0, hi + .4, 'steelGrey'); bx(z, z + .5, ...d, 0, hi + .4, 'steelGrey'); } bx(a - .6, z + .6, t / 2, t / 2 + 1.5, hi, hi + 1.7, 'galv'); bx(a, z, -.04, .04, hi * o, hi, 'rollDoor'); bx(a, z, -.1, .1, hi * o - .2, hi * o, 'safety'); for (const q of [a - 1.3, z + .9]) bx(q, q + .4, t / 2 + .8, t / 2 + 1.2, 0, 3.5, 'safety'); }
      else if (kind === 'slide') { const w0 = (z - a) / 2; for (const [p, q] of [[a - w0 * .62, a + w0 * .38], [z - w0 * .38, z + w0 * .62]]) bx(p, q, -t / 2 - .62, -t / 2 - .12, .05, hi + .2, 'slideDoor'); bx(a - w0 * .9, z + w0 * .9, -t / 2 - .7, -t / 2, hi + .2, hi + .75, 'galv'); }
      else if (kind === 'cold') { fr('galv', .25); bx(a + .25, z - .25, -.2, .2, .03, hi - .25, 'slideDoor'); bx(z - .8, z - .6, -.4, .4, 3.2, 3.6, 'chromeIn'); }
      else if (kind === 'open') fr('galv', .12);
    }
    if (w.k === 'imp') { const h = t / 2 + .04; ax ? b.pbox(x1, y1 - h, 0, x2, y1 + h, .42, 'galv') : b.pbox(x1 - h, y1, 0, x1 + h, w.p[3], .42, 'galv'); } // base angle
  }
  return b.group(mat, 'partitions');
}

function slab(M) {
  const b = new Builder(), f = (x0, y0, x1, y1, m, e = 0) => b.pbox(x0, y0, e - .02, x1, y1, e, { all: null, py: m });
  b.pbox(T, T, -.6, W - T, D - T, -.03, 'slabEdge'); f(T, T, 131, D - T, 'floor'); f(131, T, 235.3, D - T, 'floor'); f(235.3, T, W - T, D - T, 'floorCold');
  const base = b.group((k) => M[k], 'slab'); b.m.clear(); const e = .03; for (const r of [[.8, .8, 111.4, 35.5], [105.2, 16.8, 130.7, 57.4]]) f(...r, 'carpet', e); f(111.6, .8, 130.7, 16.4, 'tile', e + .02); f(58.6, .8, 78.8, 35.5, 'lvt', e + .01); f(.8, 16.8, 28.1, 35.5, 'tile', e + .01); f(.8, .8, 11.4, 16.4, 'lvt', e + .02); f(11.4, .8, 26.7, 11, 'lvt', e + .02); f(218.2, 112.2, 235, 124.6, 'tile', e); f(150.2, 163, 156.8, 179, 'tile', e); f(211, .8, 227, 17, 'tile', e);
  const s = (x0, y0, x1, y1) => f(x0, y0, x1, y1, 'stripe', .035); // aisle guide lines (conceptual)
  for (const x of [15.6, 24.8]) s(x, 62, x + .33, 184); s(25, 128, 130, 128.33); s(25, 170, 130, 170.33); for (let i = 0; i <= 10; i++) s(4.6, 178.2 - i * 6, 14.8, 178.4 - i * 6); s(236, 166, 364, 166.33); s(290, 36, 290.33, 137); s(310.4, 36, 310.73, 137); s(140, 138, 232, 138.33); s(140, 155, 232, 155.33);
  const fin = b.group((k) => M[k], 'finishes'); base.add(fin); return base;
}

function structure(M) {
  const g = {}, P = (x, y, e) => [X(x), e, Z(y)], under = (y) => B.roofAt(y) - .55;
  let b = new Builder(); // columns at every interior grid intersection
  for (const x of B.GRID_X.slice(1, -1)) for (const y of B.GRID_Y.slice(1, -1)) { b.pbox(x - .42, y - .42, 0, x + .42, y + .42, under(y) - .3, 'columnRed'); b.pbox(x - .85, y - .85, 0, x + .85, y + .85, .1, 'steelPlate'); b.pbox(x - .8, y - .8, under(y) - .4, x + .8, y + .8, under(y) - .3, 'columnRed'); if (x === 339 && y > 25 || x === 287 && y === 25 || x === 339 && y === 25) b.pbox(x - 1, y - 1, .1, x + 1, y + 1, 12, 'imp'); }
  g.columns = b.group((k) => M[k], 'columns');
  b = new Builder(); // joist girders on lines B, C, D. Depth assumed 4 ft
  for (const y of B.GRID_Y.slice(1, -1)) for (let i = 0; i < 8; i++) { const a = B.GRID_X[i] + (i ? 0 : T), z = B.GRID_X[i + 1] - (i === 7 ? T : 0), hi = under(y) - .3, lo = hi - 4, n = Math.round((z - a) / 5.78); for (const s of [-.32, .32]) { b.bar(P(a, y + s, hi), P(z, y + s, hi), .3, 'girder', .42); b.bar(P(a + 2, y + s, lo), P(z - 2, y + s, lo), .3, 'girder', .42); } for (let k = 0; k < n; k++) { const p = a + (z - a) * k / n, q = a + (z - a) * (k + 1) / n, m = (p + q) / 2; b.bar(P(p, y, hi), P(m, y, lo), .24, 'girder'); b.bar(P(m, y, lo), P(q, y, hi), .24, 'girder'); b.bar(P(q, y, hi), P(q, y, lo), .18, 'girder'); } }
  g.girders = b.group((k) => M[k], 'girders');
  b = new Builder(); // open-web joists front to back, 5 ft 9 in on centre (measured)
  const xs = []; for (let i = 0; i < 8; i++) { const a = B.GRID_X[i], w = B.GRID_X[i + 1] - a, n = Math.round(w / 5.78); for (let k = i ? 0 : 1; k < n; k++) xs.push(a + w * k / n); }
  for (const x of xs) for (let j = 0; j < 4; j++) { const a = j ? B.GRID_Y[j] : T, z = j === 3 ? D - T : B.GRID_Y[j + 1], d = j === 0 ? 1.8 : 2.6, n = Math.round((z - a) / 5), u = (y) => under(y) - .12; b.bar(P(x, a, u(a)), P(x, z, u(z)), .34, 'joist', .2); b.bar(P(x, a + 2.5, u(a) - d), P(x, z - 2.5, u(z) - d), .3, 'joist', .18); for (let k = 0; k < n; k++) { const p = a + (z - a) * k / n, q = a + (z - a) * (k + 1) / n, m = (p + q) / 2; b.bar(P(x, p, u(p)), P(x, m, u(m) - d), .1, 'joist'); b.bar(P(x, m, u(m) - d), P(x, q, u(q)), .1, 'joist'); } }
  for (const y of [42, 58, 92, 108, 145, 165]) b.bar(P(1, y, under(y) - 2.7), P(365, y, under(y) - 2.7), .12, 'joist');
  g.joists = b.group((k) => M[k], 'joists');
  b = new Builder(); // sprinkler mains (assumed routing)
  for (const y of [30, 80, 130]) b.bar(P(2, y, under(y) - 4.6), P(234, y, under(y) - 4.6), .5, 'pipe'); for (let x = 8; x < 234; x += 11.56) b.bar(P(x, 2, under(2) - 3.1), P(x, 183, under(183) - 3.1), .17, 'pipe'); g.pipes = b.group((k) => M[k], 'pipes');
  return g;
}

function roof(M) {
  const b = new Builder(), a = T, z = D - T, q = (e0, e1, m, up) => { const f = B.roofAt(a) + e0, r = B.roofAt(z) + e1, A = [X(T), f, Z(a)], Bb = [X(W - T), f, Z(a)], C = [X(W - T), r, Z(z)], Dd = [X(T), r, Z(z)]; up ? b.quad(m, A, Bb, C, Dd, [0, 0, 364, 0, 364, 184, 0, 184]) : b.quad(m, Dd, C, Bb, A, [0, 184, 364, 184, 364, 0, 0, 0]); };
  q(0, 0, 'tpo', true); q(-.5, -.5, 'deck', false);
  for (const [x, y] of [[208, 43], [208, 91]]) { const e = B.roofAt(y); b.pbox(x - 5.5, y - 3.2, e - .1, x + 5.5, y + 3.2, e + 1.1, 'tpo'); b.pbox(x - 5, y - 2.7, e + 1.1, x + 5, y + 2.7, e + 1.25, 'steelGrey'); } // curbs seen in aerial
  return b.group(withPlanes(M, []), 'roof');
}
function ceilings(M) {
  const b = new Builder(), c = (x0, y0, x1, y1, e0, e1, m) => b.pbox(x0, y0, e0, x1, y1, e1, m);
  c(235.6, 35.1, 364.9, 137.5, L.coldClear, L.coldTop, 'imp'); c(235.6, 137.5, 364.9, 184.2, L.coldClear, L.coldTop, 'imp'); // insulated lids
  for (const r of [[.8, .8, 130.7, 36], [105, 36, 130.7, 58], [131.4, 162.6, 191.6, 184.2], [191.7, 170.8, 222.6, 184.2], [218, 111.8, 235, 124.7], [210.5, .8, 235, 25.5], [235.7, .8, 272.2, 25.2]]) c(r[0], r[1], r[2], r[3], 10.02, 10.3, 'ceiling');
  return b.group(withPlanes(M, []), 'ceilings');
}
function lights(M) { // linear LED high-bays, vapour-tight strips in the cold rooms, lay-in panels in offices
  const b = new Builder(); for (const [x, y, e, , k] of fixtures()) {
    const p = (x0, y0, e0, x1, y1, e1, m) => b.pbox(x + x0, y + y0, e0, x + x1, y + y1, e1, m);
    if (k === 'panel') { p(-.94, -1.94, 9.97, .94, 1.94, 10.01, 'led'); for (const s of [-1, 1]) { p(s * .97 - .05, -2, 9.9, s * .97 + .05, 2, 10.02, 'white'); p(-.92, s * 1.97 - .05, 9.9, .92, s * 1.97 + .05, 10.02, 'white'); } continue; }
    if (k === 'cold') { p(-.2, -2, e, .2, 2, e + .05, 'led'); p(-.27, -2.08, e + .05, .27, 2.08, e + .3, 'white'); for (const s of [-1, 1]) { p(-.24, s * 2.1 - .06, e - .01, .24, s * 2.1 + .06, e + .3, 'steelGrey'); p(-.06, s * 1.4 - .04, e + .3, .06, s * 1.4 + .04, 28, 'galv'); } continue; }
    for (const s of [-1, 1]) { p(s * .31 - .2, -1.96, e, s * .31 + .2, 1.96, e + .035, 'fixture'); b.bar([X(x + s * .53), e + .1, Z(y - 2)], [X(x + s * .53), e + .1, Z(y + 2)], .03, 'white', .24); p(-.6, s * 2.02 - .03, e - .02, .6, s * 2.02 + .03, e + .2, 'white'); }
    p(-.58, -2, e + .035, .58, 2, e + .1, 'white'); for (let i = -4; i <= 4; i++) p(-.42, i * .4 - .02, e + .1, .42, i * .4 + .02, e + .24, 'steelGrey'); p(-.17, -1, e + .1, .17, 1, e + .42, 'steelGrey'); const t = B.roofAt(y) - 3.2; for (const s of [-1.6, 1.6]) { b.bar([X(x - .4), e + .12, Z(y + s)], [X(x), e + .9, Z(y + s)], .025, 'galv'); b.bar([X(x + .4), e + .12, Z(y + s)], [X(x), e + .9, Z(y + s)], .025, 'galv'); b.bar([X(x), e + .9, Z(y + s)], [X(x), t, Z(y + s)], .03, 'galv'); } b.bar([X(x), e + .42, Z(y)], [X(x + .3), t, Z(y)], .05, 'blackIn');
  } return b.group((k) => M[k], 'fixtures'); }

function racking(M, A) {
  const g = new THREE.Group(), b = new Builder(), r = rng(91); g.name = 'racking';
  const slots = { A: [], B: [], C: [] }, ends = {}, cells = []; let count = 0;
  const bays = rackBays();
  for (const q of bays) { const R = B.RACKS[q.k], post = q.k === 'C' ? 'rackBlue' : 'rackWhite', beam = q.k === 'C' ? 'rackOrange' : 'rackWhite', alongY = q.dir === 'y', len = alongY ? q.d : q.w;
    const P = (a, d, e) => alongY ? [X(q.x + d), e, Z(q.y + a)] : [X(q.x + a), e, Z(q.y + d)], key = (a) => { const p = P(a, 0, 0); return q.k + p[0].toFixed(1) + '|' + p[2].toFixed(1); };
    for (const a of [0, len]) { if (ends[key(a)]) continue; ends[key(a)] = 1; for (const d of [.15, 3.35]) { b.bar(P(a, d, 0), P(a, d, R.height), .3, post, .25); const f = P(a, d, 0); b.box(f[0] - .28, 0, f[2] - .28, f[0] + .28, .05, f[2] + .28, 'steelGrey'); } for (let e = .6, s = 0; e < R.height - 3; e += 3.6, s ^= 1) { b.bar(P(a, s ? .15 : 3.35, e), P(a, s ? 3.35 : .15, e + 3.6), .12, post); } for (const d of [-.16, 3.66]) if (q.k !== 'B') b.bar(P(a, d, 0), P(a, d, 1.3), .5, 'rackYellow', .1); }
    for (const e of R.beams) for (const d of [.15, 3.35]) b.bar(P(.15, d, e - .21), P(len - .15, d, e - .21), .16, beam, .42);
    const n = q.short ? 1 : 2; for (const e of [0, ...R.beams]) for (let i = 0; i < n; i++) { const c = P(len * (i + .5) / n, 1.75, e + .02); slots[q.k].push([c, alongY ? Math.PI / 2 : 0, count++]); } }
  g.add(b.group((k) => M[k], 'rack-steel'));
  const sets = { A: [['load_dry_a', .42], ['load_dry_b', .42], ['load_dry_c', .16]], B: [['load_retail_a', .6], ['load_retail_b', .4]], C: [['load_cold_a', .55], ['load_cold_b', .45]] }, stock = new THREE.Group(); stock.name = 'stock';
  for (const [k, list] of Object.entries(slots)) { const pick = Object.fromEntries(sets[k].map(([n]) => [n, []])); for (const s of list) { if (r() < .07) continue; let t = r(), n = sets[k][0][0]; for (const [m, w] of sets[k]) { if (t < w) { n = m; break; } t -= w; } pick[n].push(s); } for (const [n, L2] of Object.entries(pick)) { const ms = L2.map(([c, ry]) => M4(c[0] + (r() - .5) * .12, c[1], c[2] + (r() - .5) * .12, 0, ry + (r() - .5) * .03)), g2 = instances(A[n], ms, (i) => TINTS[(cells[L2[i][2]] = { kind: n, i, m: ms[i], tint: (r() * TINTS.length) | 0 }).tint], ['carton']); for (const s of L2) cells[s[2]].g = g2; stock.add(g2); } }
  g.userData.cells = cells; g.userData.count = count; // rack position index → its stock instance, for the operations view
  // floor-staged pallets (conceptual)
  const at = (l) => l.map(([x, y]) => M4(X(x), 0, Z(y), 0, (r() - .5) * .06)); stock.add(instances(A.load_dry_a, at(FLOOR.filter((_, i) => i % 2))), instances(A.load_cold_a, at(FLOOR.filter((_, i) => !(i % 2)))), instances(A.load_retail_b, at(CARTS)));
  g.add(stock); return g;
}
// instanced copies of a model. If the model has not arrived yet the group is returned empty and filled when it lands.
export function instances(asset, mats, color, only) { const g = new THREE.Group(), cols = color && mats.map((_, i) => color(i)); when(asset, () => fill(g, asset, mats, cols, only)); return g; } // colours are drawn now, so seeded layouts stay identical
function fill(g, asset, mats, cols, only) { const n = mats.length, color = cols; if (!n) return g; for (const c of asset) { const m = new THREE.InstancedMesh(c.geometry, c.material, n); mats.forEach((q, i) => m.setMatrixAt(i, q)); if (color && (!only || only.includes(c.name))) mats.forEach((_, i) => m.setColorAt(i, new THREE.Color(...cols[i]))); m.castShadow = m.receiveShadow = true; if (/glass/i.test(c.material?.name || '')) m.castShadow = false; m.name = c.name; g.add(m); } return g; }

function market(M, A) {
  const g = new THREE.Group(), r = rng(17), up = (n, list) => g.add(instances(A[n], list)), zc = (y) => Z(y); g.name = 'market';
  const run = (c, n, len, name, ry, short) => { const [, x0, y0, x1, y1] = c, h = Math.abs(x1 - x0) > Math.abs(y1 - y0), m = []; for (let i = 0; i < n; i++) { const q = (i + .5) * len; m.push(M4(h ? X(x0 + q) : X((x0 + x1) / 2), 0, h ? Z((y0 + y1) / 2) : Z(y0 + q), 0, ry)); } up(name, m); return n * len; };
  const C = B.CASES; run(C[0], 6, 12.35, 'case_cooler', 0); run(C[1], 4, 12.87, 'case_freezer', Math.PI / 2); const q = run(C[2], 5, 12.85, 'case_freezer', -Math.PI / 2); up('case_freezer_s', [M4(X(232.95), 0, Z(C[2][2] + q + 3.85), 0, -Math.PI / 2)]);
  run(C[3], 5, 7.5, 'island_a', 0); run(C[4], 5, 7.26, 'island_a', 0); run(C[5], 2, 8.35, 'island_b', 0);
  // fruit section: 10 x 2 crates, produce heaped
  const F = B.FRUIT, w = (F.x1 - F.x0) / F.nx, d = (F.y1 - F.y0) / F.ny, b = new Builder(), ps = [], cs = [], pal = [[.78, .09, .06], [.93, .45, .04], [.9, .75, .1], [.42, .6, .12], [.5, .07, .12], [.95, .58, .12], [.3, .45, .1], [.86, .3, .22]];
  for (let i = 0; i < F.nx; i++) for (let j = 0; j < F.ny; j++) { const x = F.x0 + (i + .5) * w, y = F.y0 + (j + .5) * d, c = pal[(i * 3 + j * 5) % 8]; b.pbox(x - 1.85, y - 1.85, 0, x + 1.85, y + 1.85, 2.3, 'crate'); b.pbox(x - 1.92, y - 1.92, 2.3, x + 1.92, y + 1.92, 2.6, 'caseDark'); for (let a = 0; a < 8; a++) for (let k = 0; k < 8; k++) { const u = (a - 3.5) / 3.5, v = (k - 3.5) / 3.5, h = 2.62 + .5 * (1 - u * u) * (1 - v * v) + r() * .08; ps.push(M4(X(x + u * 1.6), h, Z(y + v * 1.6), r() * 6, r() * 6, 0, .23 + r() * .04)); const s = .8 + r() * .35; cs.push(new THREE.Color((c[0] * s) ** 1.6, (c[1] * s) ** 1.6, (c[2] * s) ** 1.6)); } }
  g.add(b.group((k) => M[k])); const sp = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, LITE ? 0 : 2), M.produce, ps.length); ps.forEach((m, i) => { sp.setMatrixAt(i, m); sp.setColorAt(i, cs[i]); }); sp.castShadow = sp.receiveShadow = true; g.add(sp);
  return g;
}
function offices(M, A) {
  const g = new THREE.Group(), b = new Builder(), dk = [], ch = [], at = (x, y, ry = 0) => M4(X(x), .03, Z(y), 0, ry); g.name = 'office';
  for (const [x, f] of [[105, 1], [93.8, 1], [83.8, 1], [53, -1], [42.6, 1], [32.2, 1]]) { dk.push(at(x, 5.8, Math.PI)); ch.push(at(x, 3.6, 0)); for (const s of [-1.3, 1.3]) ch.push(at(x + s, 8.9, Math.PI)); }
  for (const y of [31.2, 21.8]) { dk.push(at(54, y, Math.PI / 2)); ch.push(at(56, y, Math.PI / 2)); for (const s of [-1.2, 1.2]) ch.push(at(50, y + s, -Math.PI / 2)); }
  for (const x of [109, 120.7]) for (const y of [52.8, 46.9, 34.9, 29, 23]) if (!(y === 23)) for (const s of [0, 1]) { dk.push(at(x + 1.3 + s * 3.1, y, s ? Math.PI / 2 : -Math.PI / 2)); ch.push(at(x - .8 + s * 7.3, y, s ? Math.PI / 2 : -Math.PI / 2)); }
  const tb = (x0, y0, x1, y1, e = 2.45, m = 'laminate') => { b.pbox(x0, y0, e - .14, x1, y1, e, m); b.pbox(x0 + .6, y0 + .6, 0, x1 - .6, y1 - .6, e - .14, 'caseDark'); };
  tb(85.8, 21, 90.6, 32.6); for (let i = 0; i < 5; i++) for (const s of [0, 1]) ch.push(at(s ? 92 : 84.4, 22.4 + i * 2.4, s ? Math.PI / 2 : -Math.PI / 2)); ch.push(at(88.2, 34, Math.PI), at(88.2, 19.6, 0));
  for (const x of [66, 74]) { tb(x - 1.5, 1.4, x + 1.5, 10.6); for (let i = 0; i < 4; i++) for (const s of [0, 1]) ch.push(at(x + (s ? 2.4 : -2.4), 2.6 + i * 2.3, s ? Math.PI / 2 : -Math.PI / 2)); }
  b.pbox(63.3, 17.4, 0, 73.4, 20.3, 3, 'laminate'); b.pbox(63.2, 17.3, 3, 73.5, 20.4, 3.12, 'tile'); b.pbox(63.3, 23.8, 0, 74.4, 25.7, 3, 'laminate'); b.pbox(63.3, 23.8, 3, 74.4, 25.8, 3.1, 'tile'); b.pbox(75.2, 23.4, 0, 77.6, 25.7, 6, 'galv'); b.pbox(64.8, 33, 0, 77.8, 35.3, 3, 'galv'); b.pbox(63, 26.6, 0, 76, 28.6, 3, 'galv');
  b.pbox(114.7, 5.8, 0, 117, 12.4, 3.5, 'laminate'); b.pbox(114.6, 5.7, 3.5, 117.2, 12.5, 3.65, 'tile'); ch.push(at(113.5, 7.8, -Math.PI / 2)); for (let i = 0; i < 5; i++) { b.pbox(128.8, 1.6 + i * 2.05, .6, 130.5, 3.55 + i * 2.05, 1.5, 'fabric'); b.pbox(130.1, 1.6 + i * 2.05, 1.5, 130.6, 3.55 + i * 2.05, 2.8, 'fabric'); }
  for (let i = 0; i < 6; i++) b.pbox(2 + i * 3.5, 3.4, .05, 4.1 + i * 3.5, 9.4, .1, ['rackBlue', 'fabric'][i % 2]); b.pbox(28.7, 26.4, 2.3, 33.4, 30.2, 2.45, 'laminate'); b.pbox(30, 27.5, 0, 32, 29, 2.3, 'caseDark'); for (const [x, y, a] of [[30, 31.4, Math.PI], [33.2, 31, Math.PI * .8], [33.2, 25.6, .5], [30, 25.2, 0]]) ch.push(at(x, y, a));
  for (let i = 0; i < 3; i++) b.pbox(30 + i * 3.4, 17.2, 0, 32.1 + i * 3.4, 20.4, 6.7, 'blackIn'); for (const [x, s] of [[1.3, 0], [26, 1]]) { b.pbox(x, 17.2, 2.6, x + 2, 28.5, 2.8, 'tile'); for (const y of [19, 23, 27]) b.pbox(x + .4, y - .8, 2.8, x + 1.6, y + .8, 2.95, 'white'); }
  for (const x of [11, 17.2]) for (const y of [25.5, 28.2, 33.4]) { b.pbox(x - 1, y - .6, 0, x + 1, y + .6, 1.35, 'white'); b.pbox(x > 14 ? 15.6 : 13, y - .8, 1.35, x > 14 ? 16.4 : 13.8, y + .8, 2.7, 'white'); }
  for (const y of [26.8, 29.8]) { b.pbox(9, y, .8, 13.8, y + .1, 7, 'steelGrey'); b.pbox(15.6, y, .8, 20.4, y + .1, 7, 'steelGrey'); }
  for (const y of [166.8, 176.6]) { tb(161.8, y, 167.6, y + 2.8); for (const s of [0, 1]) for (const x of [163.2, 165.9]) ch.push(at(x, y + (s ? 4 : -1.2), s ? Math.PI : 0)); } b.pbox(159, 163.2, 0, 167.8, 165.2, 3, 'laminate');
  for (const x of [133.5, 136.8, 140.1]) ch.push(at(x, 174, 0)); for (let i = 0; i < 5; i++) ch.push(at(133 + i * 2.3, 182.6, 0)); for (const x of [213, 216.5, 219.8]) ch.push(at(x, 11.2, 0)); for (let i = 0; i < 4; i++) ch.push(at(217.5 + i * 2.3, 2.2, Math.PI));
  b.pbox(195, 173, 0, 199, 180, 3.6, 'pipe'); b.pbox(200.5, 174, 0, 203, 177, 4.5, 'pipe'); for (let i = 0; i < 4; i++) b.pbox(212 + i * 2.4, 182, 0, 214.3 + i * 2.4, 184, 7, 'steelGrey');
  g.add(b.group((k) => M[k]), instances(A.desk, dk), instances(A.chair, ch)); return g;
}
function equipment(M, A) { const r = rng(5), m = B.FORKLIFTS.map(([x, y]) => M4(X(x), 0, Z(y), 0, -Math.PI / 2 + (r() - .5) * .08)); const still = [...m.splice(0, 2), ...m.splice(1, 1)]; still.push(M4(X(59), 0, Z(152), 0, .5), M4(X(301), 0, Z(150), 0, 2.6), M4(X(301), 0, Z(70), 0, .05)); /* replaced by the live trucks when activity is on */ const b = new Builder(); for (let i = 0; i < 10; i++) b.pbox(1.4, 174.6 - i * 6, 3, 2.6, 176.4 - i * 6, 5.2, 'steelGrey'); const g = new THREE.Group(); const fl = (l) => { const q = new THREE.Group(); q.add(instances(A.forklift, l), instances(A.fl_inner, l), instances(A.fl_forks, l.map((v) => v.clone().multiply(M4(0, .25, 0))))); return q; }, sg = fl(still); sg.name = 'still'; g.add(fl(m), sg, b.group((k) => M[k])); g.name = 'equipment';
  const e = new Builder(); for (const [cx, y0, y1] of [[261, 38, 59], [261, 66, 107], [261, 114, 134], [339, 38, 59], [339, 66, 107], [339, 114, 134]]) { const f = cx > 300, x = f ? 362 : 238.4; for (let y = y0 + 4; y < y1 - 3; y += 14) { e.pbox(x - 1.6, y, 24.6, x + 1.6, y + 9, 27.4, 'galv'); for (const q of [1.8, 4.5, 7.2]) e.pbox(f ? x - 1.72 : x + 1.6, y + q - 1, 25.1, f ? x - 1.6 : x + 1.72, y + q + 1, 27, 'blackIn'); } } const ev = e.group((k) => M[k]); ev.name = 'evaporators'; g.add(ev); return g; }

export function createBuilding(M, A) {
  const cuts = { front: cutPlane(), rear: cutPlane(), side1: cutPlane(), side9: cutPlane(), interior: cutPlane() }, st = structure(M), E = envelope(M, cuts), doors = E.doors; delete E.doors;
  return { cuts, ext: E, doors, partitions: partitions(M, cuts.interior), slab: slab(M), roof: roof(M), ceilings: ceilings(M), fixtures: lights(M), ...st, racking: racking(M, A), market: market(M, A), office: offices(M, A), equipment: equipment(M, A) };
}
