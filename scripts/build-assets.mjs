// Generates modular GLB assets into public/models. Output is in metres and Y-up, so any file opens directly in Blender.
// Replace a GLB with a hand-modelled one of the same name and material names, and the site picks it up.
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Builder, M4, rng } from '../src/model/geo.js'; import { person } from './person.mjs';
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = 'data:;base64,' + Buffer.from(r).toString('base64'); this.onloadend(); }); } };

const COLORS = { paint: 0xffffff, glassDark: 0x0b0f12, tire: 0x141414, rim: 0x9a9da0, chrome: 0xcfd2d4, black: 0x1a1b1c, lampW: 0xf4f6ff, lampR: 0x8c1010, leaf: 0x3f5a2a, bark: 0x57493a, wood: 0xb08d5e, carton: 0xb98d5c, wrap: 0xdfe6ea, trailer: 0xe9ebec, trailerIn: 0xb99a6b, reachRed: 0x9c1f1a, person: 0xcccccc, yellow: 0xe0a31c, steelGrey: 0x8e9498, caseBody: 0xe4e6e7, caseDark: 0x24272a, caseGlass: 0xbfd4da, product: 0xffffff, led: 0xffffff, galv: 0xa9afb3, laminate: 0xcdbfa8, fabric: 0x33373b, screen: 0x0c0e10, white: 0xf1f1ee };
// --lite writes the phone set to public/models/lite: plain boxes instead of rounded ones, coarse cylinders, carton shells
// without hidden faces, few large leaf cards, and every untinted part merged into one vertex-coloured mesh ("mix").
const LITE = process.argv.includes('--lite'), OUT = `public/models/${LITE ? 'lite/' : ''}`;
const KEEP = new Set(['paint', 'carton', 'leaf', 'caseGlass', 'person', 'led']);
const MIX = { glassDark: 0x0a0e11, tire: 0x151515, rim: 0x989c9f, chrome: 0xb4b9bc, black: 0x1a1c1d, lampW: 0xe9edf2, lampR: 0x7c0f10, bark: 0x5a4c3e, wood: 0x84755f, trailer: 0xe4e7e8, trailerIn: 0xa39276, reachRed: 0x9c1f1a, yellow: 0xd89a17, steelGrey: 0x7d8589, caseBody: 0xe3e6e7, caseDark: 0x24282b, product: 0xa8a8a8, galv: 0xaeb4b8, laminate: 0xa99d85, fabric: 0x2c3034, screen: 0x0a0c0e, white: 0xeeeeea, concreteRaw: 0x928f89, wrap: 0xdfe6ea };
function lighten(b) { const o = new Map(), mix = { p: [], n: [], u: [], c: [], e: [], i: [] }; for (const [k, g] of b.m) { if (KEEP.has(k)) { o.set(k, { ...g, e: [], u: /leaf/.test(k) ? g.u : [] }); continue; } const c = new THREE.Color(MIX[k] ?? 0x888888), at = mix.p.length / 3; for (const v of g.p) mix.p.push(v); for (const v of g.n) mix.n.push(v); for (let j = 0; j < g.c.length; j += 3) mix.c.push(g.c[j] * c.r, g.c[j + 1] * c.g, g.c[j + 2] * c.b); for (const v of g.i) mix.i.push(v + at); } if (mix.p.length) o.set('mix', mix); b.m = o; }
const rb = (w, h, d, r = .1, s = 2) => (LITE ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, s, r));
const cyl = (r, h, n = 20, r2 = r) => new THREE.CylinderGeometry(r, r2, h, LITE ? Math.min(n, r > .8 ? 10 : 6) : n);
const save = (name, b) => new Promise((res, rej) => {
  const cache = {}, G = new THREE.Group(); G.name = name; if (LITE && !b.keep) lighten(b);
  for (const k of b.m.keys()) { const g = b.geometry(k); g.scale(.3048, .3048, .3048); if (LITE && k !== 'leaf') g.deleteAttribute('uv');
    const m = new THREE.Mesh(g, cache[k] ??= Object.assign(new THREE.MeshStandardMaterial({ color: COLORS[k] ?? 0x888888, roughness: .6, metalness: /chrome|rim|galv|steel/.test(k) ? .8 : 0, vertexColors: !!g.attributes.color }), { name: k })); m.name = `${name}_${k}`; G.add(m); }
  new GLTFExporter().parse(G, (r) => { fs.writeFileSync(`${OUT}${name}.glb`, Buffer.from(r)); let t = 0; G.children.forEach((m) => t += m.geometry.index.count / 3); console.log(name.padEnd(16), String(t).padStart(6), 'tris', (r.byteLength / 1024).toFixed(0) + ' KB'); res(); }, rej, { binary: true });
});

// ── loft: stations along length, each a superellipse ring
function loft(b, mat, st, N = LITE ? 12 : 24, cap = true) {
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
function trailer() { // 53 ft dry van: hollow, timber floor, scuff liner, swing doors folded back flat against the sides
  const b = new Builder(), w = 4.25, t = .14, L = 26.5; b.box(-w, 3.72, -L, w, 4, L, { all: 'trailer', py: 'trailerIn', ny: 'black' }); b.box(-w, 13.3, -L, w, 13.5, L, { all: 'trailer', ny: 'white' }); b.box(-w, 4, -L, w, 13.3, -L + t, { all: 'trailer', pz: 'white' });
  for (const s of [-1, 1]) { const x0 = s > 0 ? w - t : -w, x1 = s > 0 ? w : -w + t; b.box(x0, 4, -L, x1, 13.3, L, { all: 'trailer', [s > 0 ? 'nx' : 'px']: 'white' }); b.box(s * w - .06, 3.6, -L - .1, s * w + .06, 4.15, L + .06, 'steelGrey'); b.box(s * w - .06, 13.25, -L - .1, s * w + .06, 13.6, L + .06, 'steelGrey');
    for (let z = -25.5; z < 26; z += 1.33) { b.box(s * (w + .012) - .012, 4.2, z - .05, s * (w + .012) + .012, 13.25, z + .05, 'trailer'); b.box(s * (w - t - .02) - .02, 5.2, z - .05, s * (w - t - .02) + .02, 13.2, z + .05, 'white'); } b.box(s * (w - t - .03) - .03, 4, -L + t, s * (w - t - .03) + .03, 5.1, L - .1, 'trailerIn');
    for (let z = -24; z < 26; z += 6.6) b.box(s * (w + .03) - .012, 3.82, z, s * (w + .03) + .012, 3.98, z + 1.6, z % 13.2 < 6 ? 'lampR' : 'white'); // conspicuity tape
    for (const z of [17.5, 21.7]) wheel(b, s * 3.2, 1.7, z, 1.7, 1.8); b.box(s * 2.6 - .2, .6, -16.2, s * 2.6 + .2, 4, -15.8, 'steelGrey'); b.box(s * 2.6 - .42, .5, -16.45, s * 2.6 + .42, .62, -15.55, 'steelGrey'); b.box(s * 3.95 - .03, 1.5, -13, s * 3.95 + .03, 3.6, 12, 'trailer'); for (let z = -12; z < 12; z += 4) b.bar([s * 3.9, 1.8, z], [s * 2.4, 3.7, z], .12, 'steelGrey'); b.add('lampR', rb(.5, .3, .1, .03), M4(s * 3.6, 3.5, L + .04)); b.box(s * 3.6 - .9, .7, 23.8, s * 3.6 + .0, 2.6, 23.86, 'black');
    b.box(s * (w + .16) - .07, 4.05, L - 4.15, s * (w + .16) + .07, 13.2, L - .05, 'trailer'); for (const z of [L - 3.1, L - 1.1]) b.box(s * (w + .26) - .03, 4.2, z - .05, s * (w + .26) + .03, 13.1, z + .05, 'chrome'); b.box(s * w - .12, 4, L - .02, s * w + .12, 13.4, L + .1, 'steelGrey'); }
  b.box(-w, 13.15, L - .02, w, 13.55, L + .1, 'steelGrey'); b.box(-w, 3.6, L - .02, w, 3.98, L + .1, 'steelGrey'); for (const x of [-3, -1.6, 1.6, 3]) b.add('lampR', cyl(.16, .05, 12), M4(x, 3.78, L + .11, Math.PI / 2)); b.box(-3.6, 1.55, L - .1, 3.6, 1.95, L + .08, 'steelGrey'); for (const s of [-2, 2]) b.box(s - .12, 1.9, L - .1, s + .12, 3.7, L + .05, 'steelGrey');
  b.box(-1.8, 2.9, 14, 1.8, 3.72, 25, 'black'); for (let z = -24; z < 14; z += 1.6) b.box(-w + .2, 3.45, z - .08, w - .2, 3.72, z + .08, 'steelGrey');
  return b;
}
function forklift() {
  const b = new Builder(); // counterbalance truck, forks toward -z, ~3.9 ft wide. Carriage and inner mast are separate parts
  b.add('yellow', rb(3.7, 1.5, 3.2, .25, 4), M4(0, 2.1, 2.2)); b.add('black', rb(3.75, 2.5, 1.5, .42, 4), M4(0, 2.15, 3.75)); b.add('yellow', rb(3.5, .8, 5, .2, 3), M4(0, 1.25, .9)); b.add('yellow', rb(3.3, 1.5, .7, .18, 3), M4(0, 2.1, -1.15)); b.add('fabric', rb(1.9, .45, 1.8, .15, 3), M4(0, 3.05, 1.8)); b.add('fabric', rb(1.8, 1.5, .35, .15, 3), M4(0, 3.85, 2.62, -.14)); b.add('black', rb(3.2, .06, 1.5, .02), M4(0, 1.7, -.2)); b.add('chrome', cyl(.09, .9, 10), M4(1.5, 3.6, 3.6)); b.add('white', cyl(.48, 1.9, 22), M4(0, 3.78, 3.75, 0, 0, Math.PI / 2)); for (const x of [-.6, .6]) b.box(x - .04, 3.2, 3.2, x + .04, 4.3, 4.25, 'black');
  for (const s of [-1, 1]) { b.bar([s * 1.62, 2.6, -1.35], [s * 1.5, 6.9, -.5], .17, 'black', .24); b.bar([s * 1.62, 2.8, 3.5], [s * 1.5, 6.9, 2.5], .17, 'black', .24); b.bar([s * 1.5, 6.9, -.6], [s * 1.5, 6.9, 2.6], .17, 'black'); wheel(b, s * 1.55, 1.1, -1.2, 1.1, .85); wheel(b, s * 1.5, .9, 3, .9, .65); b.box(s * 1.16 - .12, .35, -2.42, s * 1.16 + .12, 7.2, -2.1, 'steelGrey'); b.add('lampW', rb(.36, .3, .2, .06), M4(s * 1.3, 6.65, -.72)); b.add('lampR', rb(.3, .2, .08, .03), M4(s * 1.4, 2.6, 4.5)); b.add('galv', cyl(.09, 5.6, 10), M4(s * .88, 3.4, -2.02)); }
  for (let i = 0; i < 6; i++) b.box(-1.5, 6.88, -.5 + i * .58, 1.5, 6.96, -.4 + i * .58, 'black'); for (const y of [.4, 6.95]) b.box(-1.2, y, -2.4, 1.2, y + .25, -2.12, 'black'); b.add('lampR', cyl(.1, .22, 12), M4(1.1, 7.07, 2.3));
  b.bar([0, 2.3, -.75], [0, 3.95, .38], .12, 'black'); b.add('black', new THREE.TorusGeometry(.46, .055, LITE ? 4 : 10, LITE ? 10 : 26), M4(0, 4, .42, -.95)); b.bar([-.42, 4, .42], [.42, 4, .42], .06, 'black'); for (let i = 0; i < 3; i++) b.add('black', cyl(.03, .5, 6), M4(.95 + i * .15, 3.3, .1)); return b;
}
function flInner() { const b = new Builder(); for (const s of [-1, 1]) b.box(s * .94 - .09, .45, -2.5, s * .94 + .09, 7.05, -2.18, 'steelGrey'); for (const y of [.5, 3.6, 6.8]) b.box(-.94, y, -2.45, .94, y + .22, -2.22, 'steelGrey'); for (const s of [-.35, .35]) b.box(s - .05, .7, -2.4, s + .05, 6.9, -2.34, 'black'); return b; } // inner mast with lift chains
function forks(sep = .85, len = 3.6, z0 = -2.7) { const b = new Builder(); for (const s of [-1, 1]) { b.box(s * sep - .2, 0, z0 - len, s * sep + .2, .13, z0, 'steelGrey'); b.box(s * sep - .2, .13, z0 - .16, s * sep + .2, 2, z0, 'steelGrey'); b.box(s * 1.5 - .05, .8, z0 + .02, s * 1.5 + .05, 4.1, z0 + .1, 'black'); } for (const y of [.7, 1.75]) b.box(-1.65, y, z0, 1.65, y + .24, z0 + .18, 'black'); for (const x of [-1, -.5, 0, .5, 1]) b.box(x - .035, 2, z0 + .03, x + .035, 4.1, z0 + .09, 'black'); b.box(-1.55, 4.05, z0 + .02, 1.55, 4.15, z0 + .1, 'black'); return b; }
function reach() { // stand-up reach truck for the 10.6 ft aisles, operator facing the forks
  const b = new Builder(); b.add('reachRed', rb(3.5, 4.3, 1.5, .28, 4), M4(0, 2.55, 1)); b.add('reachRed', rb(.5, 3.1, 1.9, .16, 3), M4(1.5, 1.95, 2.6)); b.add('reachRed', rb(.5, 3.1, 1.9, .16, 3), M4(-1.5, 1.95, 2.6)); b.add('black', rb(3.3, .5, 3.4, .12, 3), M4(0, .62, 1.9)); b.add('black', rb(2.4, .08, 1.6, .03), M4(0, .9, 2.55)); b.add('fabric', rb(1.9, 1.3, .22, .1, 3), M4(0, 3.6, 1.82)); b.add('black', rb(1.5, .25, .6, .08), M4(.2, 4.55, 1.45, .2)); b.add('screen', rb(.75, .5, .07, .03), M4(-.9, 5, 1.2, -.3)); b.add('black', new THREE.TorusGeometry(.26, .045, 8, 20), M4(-.75, 4.74, 1.55, Math.PI / 2 - .2));
  for (const s of [-1, 1]) { b.add('reachRed', rb(.42, .62, 3.9, .1, 3), M4(s * 1.97, .42, -1.75)); for (const z of [-3.2, -2.5]) { b.add('tire', cyl(.21, .3, 16), M4(s * 1.97, .22, z, 0, 0, Math.PI / 2)); } b.box(s * 1.15 - .12, .4, -.05, s * 1.15 + .12, 8.3, .25, 'steelGrey'); b.bar([s * 1.5, 4.5, .5], [s * 1.5, 7.4, .5], .16, 'black'); b.bar([s * 1.5, 3.4, 3.4], [s * 1.5, 7.4, 3.2], .16, 'black'); b.bar([s * 1.5, 7.4, .4], [s * 1.5, 7.4, 3.3], .16, 'black'); } b.add('tire', cyl(.55, .5, 18), M4(0, .55, 2.6, 0, 0, Math.PI / 2)); for (let i = 0; i < 6; i++) b.box(-1.5, 7.36, .55 + i * .5, 1.5, 7.44, .65 + i * .5, 'black'); for (const y of [.5, 8.05]) b.box(-1.15, y, 0, 1.15, y + .25, .2, 'black'); b.add('lampW', rb(.4, .26, .2, .06), M4(0, 7.25, .3)); return b;
}
function rtMid() { const b = new Builder(); for (const s of [-1, 1]) b.box(s * .93 - .09, .45, -.12, s * .93 + .09, 8.2, .16, 'steelGrey'); for (const y of [.6, 4.2, 7.9]) b.box(-.93, y, -.08, .93, y + .2, .1, 'steelGrey'); return b; }
function rtTop() { const b = new Builder(); for (const s of [-1, 1]) b.box(s * .74 - .08, .45, -.18, s * .74 + .08, 8.1, .08, 'steelGrey'); for (const y of [.6, 4.2, 7.8]) b.box(-.74, y, -.14, .74, y + .2, .04, 'steelGrey'); for (const s of [-.3, .3]) b.box(s - .04, .7, -.1, s + .04, 7.9, -.05, 'black'); return b; }
function rtPanto() { const b = new Builder(); for (const s of [-1, 1]) { b.bar([s * .62, 1.1, 0], [s * .62, 2.5, -1], .12, 'steelGrey', .2); b.bar([s * .62, 2.5, 0], [s * .62, 1.1, -1], .12, 'steelGrey', .2); } return b; } // unit length along -z, stretched to the reach distance
function palletJack() { // forks toward -z, handle toward +z
  const b = new Builder(); for (const s of [-1, 1]) { b.add('reachRed', rb(.52, .2, 3.9, .06), M4(s * .56, .24, -2.2)); b.add('tire', cyl(.13, .34, 14), M4(s * .56, .14, -3.75, 0, 0, Math.PI / 2)); b.add('tire', cyl(.29, .18, 16), M4(s * .18, .29, .1, 0, 0, Math.PI / 2)); } b.add('reachRed', rb(1.6, .7, .42, .1, 3), M4(0, .58, -.2)); b.add('steelGrey', cyl(.15, .9, 14), M4(0, .95, .02)); return b;
}
function pjHandle() { const b = new Builder(); b.bar([0, 0, 0], [0, 2.9, 0], .13, 'black'); b.add('black', new THREE.TorusGeometry(.3, .05, LITE ? 4 : 8, LITE ? 8 : 20), M4(0, 3.1, 0, 0, 0, 0, [1.25, .8, 1])); return b; }
function box1() { const b = new Builder(); b.box(-.72, 0, -.5, .72, .95, .5, 'carton', [1.02, 1, .97]); return b; }
function tablet() { const b = new Builder(); b.add('black', rb(.62, .05, .82, .03), M4()); b.add('screen', rb(.54, .02, .74, .01), M4(0, .03, 0)); return b; }
function tree(seed, H, R) {
  const b = new Builder(), r = rng(seed), L = b.buf('leaf'); b.add('bark', cyl(.45, H * .42, 9, .85), M4(0, H * .21, 0));
  const blobs = []; for (let i = 0; i < 15; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R * .68, y = H * (.5 + .34 * r()) - d * .12; blobs.push([Math.cos(a) * d, y, Math.sin(a) * d, R * (.34 + .2 * r())]); b.bar([0, H * (.26 + .12 * r()), 0], [blobs[i][0] * .85, y, blobs[i][2] * .85], .3, 'bark'); }
  const cards = LITE ? 210 : 1500; for (let i = 0; i < cards; i++) {
    const [cx, cy, cz, cr] = blobs[i % 15], u = r() * 2 - 1, a = r() * 6.28, s = Math.sqrt(1 - u * u), n = [s * Math.cos(a), u * .9 + .1, s * Math.sin(a)], k = cr * (.72 + .34 * r()), c = [cx + n[0] * k, cy + n[1] * k * .72, cz + n[2] * k];
    const q = M4(c[0], c[1], c[2], r() * 6.28, r() * 6.28, r() * 6.28), sz = (1.15 + .75 * r()) * (LITE ? 2.35 : 1), v = [[-sz, -sz, 0], [sz, -sz, 0], [sz, sz, 0], [-sz, sz, 0]].map((p) => new THREE.Vector3(...p).applyMatrix4(q)), o = L.p.length / 3;
    const nn = new THREE.Vector3(c[0] * .6, c[1] - H * .45, c[2] * .6).normalize().multiplyScalar(.55).add(new THREE.Vector3(...n).multiplyScalar(.6)).normalize(), sh = .55 + .45 * Math.min(1, Math.max(0, (c[1] - H * .4) / (H * .45))) * (.75 + .25 * r());
    v.forEach((p, j) => { L.p.push(p.x, p.y, p.z); L.n.push(nn.x, nn.y, nn.z); L.u.push(+(j === 1 || j === 2), +(j > 1)); L.c.push(sh, sh, sh); }); L.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return b;
}
function pallet(b, y = 0) { if (LITE) { for (const x of [-1.6, 1.6]) b.box(x - .09, y, -2, x + .09, y + .36, 2, { all: 'wood', py: null, ny: null }); b.box(-1.67, y + .3, -2.05, 1.67, y + .43, 2.05, { all: 'wood' }); return; } for (const x of [-1.6, 0, 1.6]) b.box(x - .09, y + .06, -2, x + .09, y + .36, 2, 'wood'); for (let i = 0; i < 6; i++) { const z = -1.9 + i * .76; b.box(-1.67, y + .36, z - .18, 1.67, y + .43, z + .18, 'wood'); } }
function load(seed, H, style) { // 40 x 48 in footprint; x = 40 in, z = 48 in
  const b = new Builder(), r = rng(seed); pallet(b); const top = H - .45, rows = style === 'bags' ? 5 : Math.max(2, Math.round(top / [1.05, .82, 1.25][seed % 3])), h = top / rows;
  for (let j = 0; j < rows; j++) for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) {
    const sw = j % 2 && style !== 'grid'; if (j === rows - 1 && style === 'loose' && r() < .35) continue; const g = .022 + r() * .02, sh = .86 + r() * .2, c = [sh, sh * (.97 + r() * .03), sh * (.93 + r() * .06)];
    const X = sw ? [-1.62 + i * 1.08, -1.62 + (i + 1) * 1.08, -1.95 + k * 1.95, -1.95 + (k + 1) * 1.95] : [-1.62 + k * 1.62, -1.62 + (k + 1) * 1.62, -1.95 + i * 1.3, -1.95 + (i + 1) * 1.3], y = .44 + j * h;
    if (LITE) { const [a, e, k0, k1] = [sw ? i : k, sw ? 2 : 1, sw ? k : i, sw ? 1 : 2]; b.box(X[0] + g, y, X[2] + g, X[1] - g, y + h - .02, X[3] - g, { all: 'carton', ny: null, py: j === rows - 1 || (style === 'loose' && j === rows - 2) ? 'carton' : null, nx: a === 0 ? 'carton' : null, px: a === e ? 'carton' : null, nz: k0 === 0 ? 'carton' : null, pz: k0 === k1 ? 'carton' : null }, c); continue; }
    if (style === 'bags') b.add('carton', rb(X[1] - X[0] - g, h * .98, X[3] - X[2] - g, .17, 1), M4((X[0] + X[1]) / 2, y + h / 2, (X[2] + X[3]) / 2), c); else { b.box(X[0] + g, y, X[2] + g, X[1] - g, y + h - .02, X[3] - g, { all: 'carton', ny: null }, c); }
  }
  return b;
}
const PAL = [[.72, .12, .08], [.9, .62, .1], [.12, .32, .6], [.16, .46, .2], [.88, .85, .78], [.78, .34, .08], [.5, .1, .2], [.85, .8, .3], [.1, .5, .55]];
function upright(L, doors, frozen) { // front toward +z, origin at centre bottom, depth 3
  const b = new Builder(), r = rng(L * 100 | 0), f = frozen ? 'caseBody' : 'caseDark', H = 6.76, x0 = -L / 2, x1 = L / 2;
  b.box(x0, 0, -1.5, x1, H, -1.3, f); b.box(x0, 0, -1.5, x1, .9, 1.45, f); b.box(x0, H - .75, -1.5, x1, H, 1.45, f); b.box(x0, 0, -1.5, x0 + .1, H, 1.4, f); b.box(x1 - .1, 0, -1.5, x1, H, 1.4, f); b.box(x0, .9, -1.3, x1, H - .75, -1.25, 'white');
  b.box(x0 + .1, H - .82, .9, x1 - .1, H - .75, 1.25, 'led');
  for (let s = 0; s < 4; s++) { const y = .92 + s * 1.28; b.box(x0 + .1, y, -1.25, x1 - .1, y + .05, .95, 'white'); for (let x = x0 + .18; x < x1 - .48;) { const w = .28 + r() * .34, c = PAL[r() * PAL.length | 0], h = .62 + r() * .44, n = 1 + (r() * 4 | 0); if (LITE) { const v = .85 + r() * .3, x9 = Math.min(x1 - .12, x + w * n * 1.3); b.box(x, y + .05, -.9, x9 - .05, y + .05 + h, .88, { pz: 'product', py: 'product' }, c.map((q) => q * v)); x = x9; continue; } for (let i = 0; i < n && x + w < x1 - .12; i++) { const v = .85 + r() * .3; b.box(x, y + .05, -.9, x + w - .025, y + .05 + h, .88, { all: 'product', nz: null, ny: null }, c.map((q) => q * v)); x += w; } } }
  const dw = L / doors; for (let i = 0; i <= doors; i++) b.box(x0 + i * dw - .06, .9, 1.22, x0 + i * dw + .06, H - .75, 1.36, f); for (let i = 0; i < doors; i++) b.box(x0 + i * dw + dw * .86, 2.6, 1.36, x0 + i * dw + dw * .9, 4.6, 1.5, 'chrome');
  b.quad('caseGlass', [x0, .95, 1.3], [x1, .95, 1.3], [x1, H - .78, 1.3], [x0, H - .78, 1.3]); b.box(x0, .05, 1.45, x1, .2, 1.55, 'chrome');
  return b;
}
function island(L, W) { // long axis z
  const b = new Builder(), r = rng(L * 77 | 0), H = 2.74, x = W / 2, z = L / 2; b.box(-x, .25, -z, x, 2.05, z, { all: 'caseDark', py: 'white' }); b.box(-x + .1, 0, -z, x - .1, .25, z, 'black'); for (const s of [-1, 1]) b.box(s * x - .08, 2.05, -z, s * x + .08, 2.2, z, 'chrome'); b.box(-x, 2.05, -z, x, 2.5, -z + .1, 'caseDark'); b.box(-x, 2.05, z - .1, x, 2.5, z, 'caseDark');
  for (let i = -x + .2; i < x - .4; i += LITE ? 1.24 : .62) for (let k = -z + .2; k < z - .4; k += LITE ? 1 : .5) { const c = PAL[r() * PAL.length | 0]; b.box(i, 2.05, k, i + (LITE ? 1.16 : .56), 2.12 + r() * .12, k + (LITE ? .92 : .44), LITE ? { py: 'product' } : { all: 'product', ny: null }, c); }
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
  case_cooler: upright(12.35, 6, false), case_freezer: upright(12.85, 5, true), case_freezer_s: upright(7.69, 3, true), island_a: island(7.5, 6.14), island_b: island(8.35, 3.5), condenser_s1: condenser(20.33), condenser_s2: condenser(15.5), chair: chair(), desk: desk(), fl_inner: flInner(), fl_forks: forks(), reach: reach(), rt_mid: rtMid(), rt_top: rtTop(), rt_panto: rtPanto(), rt_forks: forks(.75, 3.5, -.45), pallet_jack: palletJack(), pj_handle: pjHandle(), box1: box1(), tablet: tablet() };
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2).find((a) => !a.startsWith('--')); for (const [n, b] of Object.entries(jobs)) if (!only || new RegExp(only).test(n)) await save(n, b);
for (const [n, step, hat] of LITE ? [['worker_hat_lo', .165, 1], ['worker_hair_lo', .165, 0]] : [['worker_hat', .046, 1], ['worker_hair', .046, 0], ['worker_hat_lo', .105, 1], ['worker_hair_lo', .105, 0]]) if (!only || new RegExp(only).test(n)) { const g = person(step, hat); await save(n, { keep: 1, m: new Map([['person', 0]]), geometry: () => g }); }
