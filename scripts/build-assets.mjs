// Generates modular GLB assets into public/models. Output is in metres and Y-up, so any file opens directly in Blender.
// Replace a GLB with a hand-modelled one of the same name and material names, and the site picks it up.
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Builder, M4, rng } from '../src/model/geo.js';
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = 'data:;base64,' + Buffer.from(r).toString('base64'); this.onloadend(); }); } };

const COLORS = { paint: 0xffffff, glassDark: 0x0b0f12, tire: 0x141414, rim: 0x9a9da0, chrome: 0xcfd2d4, black: 0x1a1b1c, lampW: 0xf4f6ff, lampR: 0x8c1010, leaf: 0x3f5a2a, bark: 0x57493a, wood: 0xb08d5e, carton: 0xb98d5c, wrap: 0xdfe6ea, trailer: 0xe9ebec, yellow: 0xe0a31c, steelGrey: 0x8e9498, caseBody: 0xe4e6e7, caseDark: 0x24272a, caseGlass: 0xbfd4da, product: 0xffffff, led: 0xffffff, galv: 0xa9afb3, laminate: 0xcdbfa8, fabric: 0x33373b, screen: 0x0c0e10, white: 0xf1f1ee };
const rb = (w, h, d, r = .1, s = 2) => new RoundedBoxGeometry(w, h, d, s, r);
const cyl = (r, h, n = 20, r2 = r) => new THREE.CylinderGeometry(r, r2, h, n);
const save = (name, b) => new Promise((res, rej) => {
  const cache = {}, G = new THREE.Group(); G.name = name;
  for (const k of b.m.keys()) { const g = b.geometry(k); g.scale(.3048, .3048, .3048);
    const m = new THREE.Mesh(g, cache[k] ??= Object.assign(new THREE.MeshStandardMaterial({ color: COLORS[k] ?? 0x888888, roughness: .6, metalness: /chrome|rim|galv|steel/.test(k) ? .8 : 0, vertexColors: !!g.attributes.color }), { name: k })); m.name = `${name}_${k}`; G.add(m); }
  new GLTFExporter().parse(G, (r) => { fs.writeFileSync(`public/models/${name}.glb`, Buffer.from(r)); let t = 0; G.children.forEach((m) => t += m.geometry.index.count / 3); console.log(name.padEnd(16), String(t).padStart(6), 'tris', (r.byteLength / 1024).toFixed(0) + ' KB'); res(); }, rej, { binary: true });
});

// ── loft: stations along length, each a superellipse ring
function loft(b, mat, st, N = 24, cap = true) {
  const ring = ({ z, y0, y1, w, wt = w, e = 5 }) => Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (v) => Math.sign(v) * Math.abs(v) ** (2 / e), t = (k(s) + 1) / 2; return [k(c) * (w + (wt - w) * t) / 2, y0 + (y1 - y0) * t, z]; });
  const R = st.map(ring), pos = [], idx = [];
  R.forEach((r) => r.forEach((p) => pos.push(...p)));
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, c = j * N + (i + 1) % N, d = a + N, e = c + N; idx.push(a, c, d, c, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); b.add(mat, g);
  if (cap) for (const [r, f] of [[R[0], 1], [R.at(-1), 0]]) { const p = r.flat(), id = []; for (let i = 1; i < N - 1; i++) f ? id.push(0, i + 1, i) : id.push(0, i, i + 1); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(id); q.computeVertexNormals(); b.add(mat, q); }
}
const wheel = (b, x, y, z, r, w) => { const s = Math.sign(x); b.add('tire', cyl(r, w, 22), M4(x, y, z, 0, 0, Math.PI / 2)); b.add('rim', cyl(r * .64, .06, 16), M4(x + s * (w / 2 + .01), y, z, 0, 0, Math.PI / 2)); b.add('black', cyl(r * 1.16, w * .9, 20), M4(x - s * .12, y + .05, z, 0, 0, Math.PI / 2)); };

function car(kind) {
  const b = new Builder(), P = { sedan: { L: 15.9, W: 6.1, belt: 3.05, hood: 2.95, H: 4.75, g: .75, r: 1.08 }, suv: { L: 15.6, W: 6.4, belt: 3.7, hood: 3.6, H: 5.75, g: .95, r: 1.2 }, pickup: { L: 19.2, W: 6.65, belt: 4.15, hood: 4.1, H: 6.35, g: 1.25, r: 1.36 } }[kind], h = P.L / 2;
  const S = (z, y1, w, y0 = P.g) => ({ z, y0, y1, w, wt: w * .94, e: 6 });
  loft(b, 'paint', [S(-h, P.hood * .62, P.W * .78, P.g + .4), S(-h + .25, P.hood * .8, P.W * .9, P.g + .1), S(-h + .9, P.hood * .9, P.W * .98), S(-h + 2.2, P.hood * .95, P.W), S(-h + 4.2, P.hood, P.W), S(-h + 5.2, P.belt, P.W), S(1, P.belt + .05, P.W), S(h - 3, P.belt + .08, P.W), S(h - 1, P.belt, P.W * .98), S(h - .3, P.belt * .94, P.W * .92, P.g + .15), S(h, P.belt * .8, P.W * .84, P.g + .5)]);
  const a = -h + (kind === 'pickup' ? 5 : 4.1), c = kind === 'sedan' ? h - 2.1 : kind === 'suv' ? h - .5 : h - 7.2, top = kind === 'sedan' ? [a + 2.9, c - 2.6] : kind === 'suv' ? [a + 2.5, c - 1.1] : [a + 2.5, c - .7];
  const g = (z, t) => ({ z, y0: P.belt - .3, y1: P.belt - .28 + (P.H - P.belt + .16) * t, w: P.W * .93, wt: P.W * .93 - 1.15 * t, e: 7 });
  loft(b, 'glassDark', [g(a, .02), g(top[0], .95), g((top[0] + top[1]) / 2, 1), g(top[1], .96), g(c, .06)]);
  const rf = (z, w, y) => ({ z, y0: y - .14, y1: y + .06, w, wt: w * .95, e: 6 });
  loft(b, 'paint', [rf(top[0] - .1, P.W * .7, P.H - .2), rf(top[0] + .5, P.W * .765, P.H - .05), rf((top[0] + top[1]) / 2, P.W * .775, P.H), rf(top[1] - .3, P.W * .76, P.H - .05), rf(top[1] + .1, P.W * .7, P.H - .2)]);
  for (const s of [-1, 1]) { // pillars, mirrors, lamps
    const w0 = P.W * .455, w1 = P.W * .385;
    b.bar([s * w0, P.belt - .02, a + .25], [s * w1, P.H - .14, top[0] + .1], .17, 'paint'); b.bar([s * w0, P.belt, c - .3], [s * w1, P.H - .14, top[1]], kind === 'sedan' ? .2 : .36, 'paint');
    const m = (a + c) / 2 + .2; b.bar([s * (w0 + .03), P.belt, m], [s * (w1 + .02), P.H - .12, m], .2, 'black');
    b.add('paint', rb(.62, .42, .3, .1), M4(s * (P.W / 2 + .2), P.belt + .25, a + 1.1));
    b.add('lampW', rb(1.25, .34, .5, .1), M4(s * P.W * .34, P.hood * .72, -h + .28, 0, s * -.25)); b.add('lampR', rb(1, .42, .4, .1), M4(s * P.W * .36, P.belt * .84, h - .22, 0, s * .22));
    for (const z of [-h + 3.05, h - (kind === 'pickup' ? 4.1 : 3.1)]) wheel(b, s * (P.W / 2 - .42), P.r, z, P.r, .78);
  }
  b.add('black', rb(P.W * .58, .55, .3, .08), M4(0, P.hood * .55, -h + .1)); b.add('black', rb(P.W * .86, .35, .5, .1), M4(0, P.g + .22, -h + .4)); b.add('black', rb(P.W * .84, .4, .5, .1), M4(0, P.g + .3, h - .3));
  if (kind === 'pickup') b.box(-P.W / 2 + .42, P.belt - .15, c + .25, P.W / 2 - .42, P.belt + .1, h - .55, { all: 'black' });
  return b;
}
function tractor() {
  const b = new Builder(); // day cab + sleeper, nose toward -z
  loft(b, 'paint', [{ z: -13, y0: 2.2, y1: 4.6, w: 5.2, wt: 4.8, e: 6 }, { z: -12.4, y0: 1.8, y1: 5.2, w: 5.9, wt: 5.4, e: 6 }, { z: -8, y0: 1.8, y1: 6, w: 6.6, wt: 6.2, e: 6 }, { z: -7, y0: 1.8, y1: 6.2, w: 7.6, wt: 7.4, e: 8 }]);
  loft(b, 'paint', [{ z: -7.3, y0: 1.9, y1: 6.4, w: 7.7, wt: 7.6, e: 9 }, { z: -5.6, y0: 1.9, y1: 9.8, w: 8, wt: 7.3, e: 9 }, { z: -4.2, y0: 1.9, y1: 11.8, w: 8, wt: 7, e: 9 }, { z: 2.4, y0: 1.9, y1: 12.9, w: 8, wt: 7.4, e: 10 }]);
  b.bar([0, 6.45, -7.22], [0, 9.4, -5.72], 6.5, 'glassDark', .12); for (const s of [-1, 1]) { b.add('glassDark', rb(.08, 2.3, 3, .03), M4(s * 3.97, 7.7, -4.2)); b.add('chrome', cyl(.28, 9.5), M4(s * 3.6, 8, 2.9)); b.add('lampW', rb(.9, .6, .5, .12), M4(s * 2.5, 3.9, -12.6)); b.add('chrome', cyl(1.05, 5), M4(s * 3.35, 2.7, 0, Math.PI / 2)); b.add('black', rb(.4, 1.8, .8, .1), M4(s * 4.6, 7.6, -6.4)); wheel(b, s * 3.4, 1.7, -10, 1.7, 1); for (const z of [5.2, 9.5]) wheel(b, s * 3.2, 1.7, z, 1.7, 1.8); }
  b.add('black', rb(3.4, 2.4, .3, .08), M4(0, 3.5, -13)); b.add('chrome', rb(7.2, 1, .6, .15), M4(0, 2, -12.9)); b.box(-1.6, 2.3, 2, 1.6, 3.1, 12, 'black'); b.add('black', cyl(1.6, .35), M4(0, 3.6, 7.4));
  return b;
}
function trailer() {
  const b = new Builder(); b.box(-4.25, 4, -26.5, 4.25, 13.5, 26.5, 'trailer'); // 53 ft
  for (const s of [-1, 1]) { b.box(s * 4.25 - .06, 3.75, -26.6, s * 4.25 + .06, 4.15, 26.6, 'steelGrey'); b.box(s * 4.25 - .06, 13.3, -26.6, s * 4.25 + .06, 13.6, 26.6, 'steelGrey'); for (let z = -25; z < 26; z += 2) b.box(s * 4.27 - .015, 4.2, z - .03, s * 4.27 + .015, 13.3, z + .03, 'steelGrey'); for (const z of [17.5, 21.7]) wheel(b, s * 3.2, 1.7, z, 1.7, 1.8); b.box(s * 2.6 - .2, .5, -16.2, s * 2.6 + .2, 4, -15.8, 'steelGrey'); b.box(s * 3.9 - .05, 1.4, -13, s * 3.9 + .05, 3.8, 12, 'trailer'); b.add('lampR', rb(.5, .3, .1, .03), M4(s * 3.6, 3.7, 26.6)); }
  b.box(-1.8, 3, 14, 1.8, 4, 25, 'black'); b.box(-.03, 4.1, 26.5, .03, 13.3, 26.58, 'black'); for (const x of [-2.8, -1.4, 1.4, 2.8]) b.box(x - .05, 4.2, 26.5, x + .05, 13.2, 26.62, 'chrome');
  return b;
}
function forklift() {
  const b = new Builder(); // forks toward -z, ~3.9 ft wide
  b.add('yellow', rb(3.7, 1.7, 3.2, .25, 3), M4(0, 2, 2.4)); b.add('black', rb(3.75, 2.3, 1.5, .3, 3), M4(0, 2.1, 3.75)); b.add('yellow', rb(3.5, .9, 5, .2), M4(0, 1.2, .9)); b.add('fabric', rb(1.9, .45, 1.8, .15), M4(0, 3.05, 1.8)); b.add('fabric', rb(1.8, 1.7, .4, .15), M4(0, 3.9, 2.65, -.12));
  for (const s of [-1, 1]) { b.bar([s * 1.65, 1.6, -1.3], [s * 1.55, 6.9, -.5], .2, 'black'); b.bar([s * 1.65, 2.8, 3.6], [s * 1.55, 6.9, 2.6], .2, 'black'); b.bar([s * 1.55, 6.9, -.6], [s * 1.55, 6.9, 2.7], .2, 'black'); wheel(b, s * 1.55, 1.1, -1.2, 1.1, .85); wheel(b, s * 1.5, .9, 3, .9, .65); b.box(s * 1.15 - .13, .4, -2.45, s * 1.15 + .13, 7.2, -2.1, 'steelGrey'); b.box(s * .8 - .08, .5, -2.65, s * .8 + .08, 6.9, -2.4, 'black'); b.box(s * .85 - .2, .25, -6.4, s * .85 + .2, .4, -2.7, 'steelGrey'); b.box(s * .85 - .2, .25, -2.85, s * .85 + .2, 2.1, -2.68, 'steelGrey'); }
  for (let i = 0; i < 6; i++) b.box(-1.55, 6.86, -.5 + i * .6, 1.55, 6.96, -.4 + i * .6, 'black'); for (const y of [1, 2, 4, 6.9]) b.box(-1.2, y, -2.4, 1.2, y + .25, -2.15, 'black'); b.box(-1.7, .9, -2.85, 1.7, 1.15, -2.65, 'black'); b.box(-1.7, 1.9, -2.85, 1.7, 2.1, -2.65, 'black');
  b.bar([0, 2.6, -.6], [0, 3.6, -.1], .12, 'black'); b.add('black', new THREE.TorusGeometry(.48, .06, 8, 20), M4(0, 3.65, -.05, -.9)); b.add('lampW', rb(.4, .3, .2, .05), M4(1.2, 6.6, -.65));
  return b;
}
function tree(seed, H, R) {
  const b = new Builder(), r = rng(seed), L = b.buf('leaf'); b.add('bark', cyl(.45, H * .42, 9, .85), M4(0, H * .21, 0));
  const blobs = []; for (let i = 0; i < 15; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R * .68, y = H * (.5 + .34 * r()) - d * .12; blobs.push([Math.cos(a) * d, y, Math.sin(a) * d, R * (.34 + .2 * r())]); b.bar([0, H * (.26 + .12 * r()), 0], [blobs[i][0] * .85, y, blobs[i][2] * .85], .3, 'bark'); }
  for (let i = 0; i < 1500; i++) {
    const [cx, cy, cz, cr] = blobs[i % 15], u = r() * 2 - 1, a = r() * 6.28, s = Math.sqrt(1 - u * u), n = [s * Math.cos(a), u * .9 + .1, s * Math.sin(a)], k = cr * (.72 + .34 * r()), c = [cx + n[0] * k, cy + n[1] * k * .72, cz + n[2] * k];
    const q = M4(c[0], c[1], c[2], r() * 6.28, r() * 6.28, r() * 6.28), sz = 1.15 + .75 * r(), v = [[-sz, -sz, 0], [sz, -sz, 0], [sz, sz, 0], [-sz, sz, 0]].map((p) => new THREE.Vector3(...p).applyMatrix4(q)), o = L.p.length / 3;
    const nn = new THREE.Vector3(c[0] * .6, c[1] - H * .45, c[2] * .6).normalize().multiplyScalar(.55).add(new THREE.Vector3(...n).multiplyScalar(.6)).normalize(), sh = .55 + .45 * Math.min(1, Math.max(0, (c[1] - H * .4) / (H * .45))) * (.75 + .25 * r());
    v.forEach((p, j) => { L.p.push(p.x, p.y, p.z); L.n.push(nn.x, nn.y, nn.z); L.u.push(+(j === 1 || j === 2), +(j > 1)); L.c.push(sh, sh, sh); }); L.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return b;
}
function pallet(b, y = 0) { for (const x of [-1.6, 0, 1.6]) b.box(x - .09, y + .06, -2, x + .09, y + .36, 2, 'wood'); for (let i = 0; i < 6; i++) { const z = -1.9 + i * .76; b.box(-1.67, y + .36, z - .18, 1.67, y + .43, z + .18, 'wood'); } }
function load(seed, H, style) { // 40 x 48 in footprint; x = 40 in, z = 48 in
  const b = new Builder(), r = rng(seed); pallet(b); const top = H - .45, rows = style === 'bags' ? 5 : Math.max(2, Math.round(top / [1.05, .82, 1.25][seed % 3])), h = top / rows;
  for (let j = 0; j < rows; j++) for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) {
    const sw = j % 2 && style !== 'grid'; if (j === rows - 1 && style === 'loose' && r() < .35) continue; const g = .022 + r() * .02, sh = .86 + r() * .2, c = [sh, sh * (.97 + r() * .03), sh * (.93 + r() * .06)];
    const X = sw ? [-1.62 + i * 1.08, -1.62 + (i + 1) * 1.08, -1.95 + k * 1.95, -1.95 + (k + 1) * 1.95] : [-1.62 + k * 1.62, -1.62 + (k + 1) * 1.62, -1.95 + i * 1.3, -1.95 + (i + 1) * 1.3], y = .44 + j * h;
    if (style === 'bags') b.add('carton', rb(X[1] - X[0] - g, h * .98, X[3] - X[2] - g, .17, 1), M4((X[0] + X[1]) / 2, y + h / 2, (X[2] + X[3]) / 2), c); else { b.box(X[0] + g, y, X[2] + g, X[1] - g, y + h - .02, X[3] - g, { all: 'carton', ny: null }, c); }
  }
  return b;
}
const PAL = [[.72, .12, .08], [.9, .62, .1], [.12, .32, .6], [.16, .46, .2], [.88, .85, .78], [.78, .34, .08], [.5, .1, .2], [.85, .8, .3], [.1, .5, .55]];
function upright(L, doors, frozen) { // front toward +z, origin at centre bottom, depth 3
  const b = new Builder(), r = rng(L * 100 | 0), f = frozen ? 'caseBody' : 'caseDark', H = 6.76, x0 = -L / 2, x1 = L / 2;
  b.box(x0, 0, -1.5, x1, H, -1.3, f); b.box(x0, 0, -1.5, x1, .9, 1.45, f); b.box(x0, H - .75, -1.5, x1, H, 1.45, f); b.box(x0, 0, -1.5, x0 + .1, H, 1.4, f); b.box(x1 - .1, 0, -1.5, x1, H, 1.4, f); b.box(x0, .9, -1.3, x1, H - .75, -1.25, 'white');
  b.box(x0 + .1, H - .82, .9, x1 - .1, H - .75, 1.25, 'led');
  for (let s = 0; s < 4; s++) { const y = .92 + s * 1.28; b.box(x0 + .1, y, -1.25, x1 - .1, y + .05, .95, 'white'); for (let x = x0 + .18; x < x1 - .48;) { const w = .28 + r() * .34, c = PAL[r() * PAL.length | 0], h = .62 + r() * .44, n = 1 + (r() * 4 | 0); for (let i = 0; i < n && x + w < x1 - .12; i++) { const v = .85 + r() * .3; b.box(x, y + .05, -.9, x + w - .025, y + .05 + h, .88, { all: 'product', nz: null, ny: null }, c.map((q) => q * v)); x += w; } } }
  const dw = L / doors; for (let i = 0; i <= doors; i++) b.box(x0 + i * dw - .06, .9, 1.22, x0 + i * dw + .06, H - .75, 1.36, f); for (let i = 0; i < doors; i++) b.box(x0 + i * dw + dw * .86, 2.6, 1.36, x0 + i * dw + dw * .9, 4.6, 1.5, 'chrome');
  b.quad('caseGlass', [x0, .95, 1.3], [x1, .95, 1.3], [x1, H - .78, 1.3], [x0, H - .78, 1.3]); b.box(x0, .05, 1.45, x1, .2, 1.55, 'chrome');
  return b;
}
function island(L, W) { // long axis z
  const b = new Builder(), r = rng(L * 77 | 0), H = 2.74, x = W / 2, z = L / 2; b.box(-x, .25, -z, x, 2.05, z, { all: 'caseDark', py: 'white' }); b.box(-x + .1, 0, -z, x - .1, .25, z, 'black'); for (const s of [-1, 1]) b.box(s * x - .08, 2.05, -z, s * x + .08, 2.2, z, 'chrome'); b.box(-x, 2.05, -z, x, 2.5, -z + .1, 'caseDark'); b.box(-x, 2.05, z - .1, x, 2.5, z, 'caseDark');
  for (let i = -x + .2; i < x - .4; i += .62) for (let k = -z + .2; k < z - .4; k += .5) { const c = PAL[r() * PAL.length | 0]; b.box(i, 2.05, k, i + .56, 2.12 + r() * .12, k + .44, { all: 'product', ny: null }, c); }
  b.quad('caseGlass', [-x, 2.3, z], [0, H, z], [0, H, -z], [-x, 2.3, -z]); b.quad('caseGlass', [0, H, z], [x, 2.3, z], [x, 2.3, -z], [0, H, -z]); b.bar([0, H, -z], [0, H, z], .1, 'chrome'); for (let k = 0; k <= 3; k++) { const q = -z + k * L / 3; b.bar([-x, 2.32, q], [0, H, q], .07, 'chrome'); b.bar([0, H, q], [x, 2.32, q], .07, 'chrome'); } return b;
}
function condenser(L) { // S-1 / S-2 platform, 10 ft to top of steel, long axis z
  const b = new Builder(), W = 8.4, w = W / 2, z = L / 2; for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { b.box(s * w - .33, 0, k * z - .33, s * w + .33, 9.2, k * z + .33, 'steelGrey'); b.box(s * w - .75, 0, k * z - .75, s * w + .75, .6, k * z + .75, 'concreteRaw'); }
  for (const s of [-1, 1]) { b.box(s * w - .3, 9.2, -z - .3, s * w + .3, 9.9, z + .3, 'steelGrey'); for (const k of [-1, 0]) { b.bar([s * w, .6, k * z], [s * w, 9.2, (k + 1) * z], .16, 'steelGrey'); b.bar([s * w, 9.2, k * z], [s * w, .6, (k + 1) * z], .16, 'steelGrey'); } }
  for (let k = -z; k <= z; k += z / 2) b.box(-w, 9.2, k - .15, w, 9.8, k + .15, 'steelGrey'); b.box(-w - .3, 9.9, -z - .3, w + .3, 10, z + .3, 'galv'); const rail = (a, c) => { for (const y of [11.2, 12.3, 13.4]) b.bar([a[0], y, a[1]], [c[0], y, c[1]], .12, 'galv'); const n = Math.round(Math.hypot(a[0] - c[0], a[1] - c[1]) / 4) || 1; for (let i = 0; i <= n; i++) { const t = i / n, p = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; b.bar([p[0], 10, p[1]], [p[0], 13.4, p[1]], .12, 'galv'); } };
  rail([-w, -z], [w, -z]); rail([w, -z], [w, z]); rail([w, z], [-w, z]); rail([-w, z], [-w, -z + 3.2]);
  const u = z - 2.2; b.box(-2.8, 10.3, -u, 2.8, 17.3, u, 'galv'); b.box(-2.86, 11, -u + .4, -2.8, 13, u - .4, 'black'); b.box(2.8, 11, -u + .4, 2.86, 13, u - .4, 'black'); for (let y = 13.6; y < 17; y += .9) b.box(-2.84, y, -u - .03, 2.84, y + .06, u + .03, 'steelGrey');
  for (const k of [-.5, .5]) { b.add('galv', new THREE.CylinderGeometry(2.05, 2.2, 1.5, 28, 1, true), M4(0, 18, k * u)); b.add('black', cyl(2, .08, 28), M4(0, 18, k * u)); for (let i = 0; i < 5; i++) b.add('steelGrey', rb(3.9, .05, .5, .02), M4(0, 18.35, k * u, .25, i * .628)); b.add('black', cyl(.45, .6), M4(0, 18.5, k * u)); }
  for (let i = 0; i < 14; i++) b.box(-w - .9 - i * .86, 9.3 - i * .69, -z, -w - i * .86, 9.42 - i * .69, -z + 3, 'galv'); for (const k of [0, 3]) { b.bar([-w, 9.4, -z + k], [-w - 12, 0, -z + k], .5, 'steelGrey', .15); b.bar([-w, 12.8, -z + k], [-w - 12, 3.2, -z + k], .12, 'galv'); }
  return b;
}
const chair = () => { const b = new Builder(); b.add('fabric', rb(1.6, .28, 1.6, .12), M4(0, 1.5, 0)); b.add('fabric', rb(1.5, 1.9, .2, .09), M4(0, 2.6, .75, -.12)); b.add('black', cyl(.1, 1.2, 8), M4(0, .85, 0)); for (let i = 0; i < 5; i++) b.add('black', rb(1.9, .12, .14, .04), M4(Math.cos(i * 1.257) * .45, .25, Math.sin(i * 1.257) * .45, 0, -i * 1.257)); return b; };
const desk = () => { const b = new Builder(); b.add('laminate', rb(5.4, .12, 2.6, .04), M4(0, 2.42, 0)); for (const s of [-1, 1]) b.box(s * 2.5 - .06, 0, -1.2, s * 2.5 + .06, 2.36, 1.2, 'white'); b.box(-2.5, .8, -1.22, 2.5, 2.36, -1.16, 'white'); b.add('screen', rb(2, 1.15, .08, .03), M4(0, 3.5, -.5)); b.box(-.08, 2.45, -.55, .08, 3.1, -.48, 'black'); b.add('black', rb(1.4, .06, .45, .03), M4(0, 2.5, .3)); return b; };

const jobs = { sedan: car('sedan'), suv: car('suv'), pickup: car('pickup'), tractor: tractor(), trailer: trailer(), forklift: forklift(), oak_a: tree(3, 34, 18), oak_b: tree(11, 29, 15), oak_c: tree(29, 24, 12),
  load_dry_a: load(3, 4, 'grid'), load_dry_b: load(7, 4, 'cross'), load_dry_c: load(5, 4, 'bags'), load_cold_a: load(6, 5.33, 'grid'), load_cold_b: load(10, 5.33, 'cross'), load_retail_a: load(4, 3, 'grid'), load_retail_b: load(8, 3, 'loose'),
  case_cooler: upright(12.35, 6, false), case_freezer: upright(12.85, 5, true), case_freezer_s: upright(7.69, 3, true), island_a: island(7.5, 6.14), island_b: island(8.35, 3.5), condenser_s1: condenser(20.33), condenser_s2: condenser(15.5), chair: chair(), desk: desk() };
fs.mkdirSync('public/models', { recursive: true });
for (const [n, b] of Object.entries(jobs)) await save(n, b);
