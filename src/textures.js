// Procedural PBR textures, generated at load so the site ships no licensed imagery.
import * as THREE from 'three';
const N = 512; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const lattice = Float32Array.from({ length: 65536 }, rnd);
function fbm(x, y, base, oct) { let s = 0, a = .5, f = base; for (let o = 0; o < oct; o++) { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v), g = (p, q) => lattice[(((p % f) + f) % f + (((q % f) + f) % f) * 197 + o * 911) & 65535]; s += a * ((g(i, j) * (1 - U) + g(i + 1, j) * U) * (1 - V) + (g(i, j + 1) * (1 - U) + g(i + 1, j + 1) * U) * V); a *= .5; f *= 2; } return s; }
const field = (b, o) => { const a = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = fbm(x / N, y / N, b, o); return a; };
const F = { lo: field(3, 6), mid: field(9, 5), hi: field(48, 3) };
export const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: false })]; };
function paint(fn, size = N) { const [c, g] = cv(size), im = g.createImageData(size, size), d = im.data; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y % N) * N + (x % N), o = (y * size + x) * 4, p = fn(i, x / size, y / size); d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = p[3] ?? 255; } g.putImageData(im, 0, 0); return [c, g]; }
export function tex(c, ft, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (ft) t.repeat.set(1 / ft, 1 / (Array.isArray(ft) ? ft[1] : ft)); if (Array.isArray(ft)) t.repeat.x = 1 / ft[0]; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 12; return t; }
const gray = (fn) => paint((i, u, v) => { const q = fn(i, u, v); return [q, q, q]; });
const speck = () => (rnd() - .5);
function joints(g, n, w, col) { g.strokeStyle = col; g.lineWidth = w; for (let i = 0; i <= n; i++) { const p = i * g.canvas.width / n; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, g.canvas.width); g.moveTo(0, p); g.lineTo(g.canvas.width, p); g.stroke(); } }

export function makeTextures() {
  const T = {}; let c, g; // surface maps come from pbr.js; these are the shapes a canvas draws better
  T.deckB = tex((() => { const [a, h] = cv(256); const gr = h.createLinearGradient(0, 0, 64, 0); [[0, '#222'], [.3, '#222'], [.42, '#ddd'], [.88, '#ddd'], [1, '#222']].forEach(([p, q]) => gr.addColorStop(p, q)); for (let k = 0; k < 4; k++) { h.save(); h.translate(k * 64, 0); h.fillStyle = gr; h.fillRect(0, 0, 64, 256); h.restore(); } return a; })(), [2, 2], false);
  [c, g] = cv(256); for (let k = 0; k < 230; k++) { const x = 18 + rnd() * 220, y = 18 + rnd() * 220, q = 150 + rnd() * 105; g.save(); g.translate(x, y); g.rotate(rnd() * 6.28); g.fillStyle = `rgb(${q * .92},${q},${q * .72})`; g.beginPath(); g.ellipse(0, 0, 9 + rnd() * 5, 3.4 + rnd() * 2, 0, 0, 6.28); g.fill(); g.restore(); } T.leaf = tex(c, 0);
  T.noise = tex(gray((i) => F.mid[i] * 255)[0], 22, false);
  return T;
}

// ── painted tilt-wall elevations. x: feet along wall, e: feet above grade. Measured from A8.001, colors from the July 2026 aerial.
const COL = { white: '#dadbd8', band: '#a5abae', low: '#b9bec0', dark: '#4f585c', slot: '#3b4346', mid: '#8b9294' };
export function facade(side, L, hi = 1) {
  const H = 44.7, X = (L > 300 ? 4096 : 2048) * hi / L, Y = 20 * hi, [c, g] = cv(Math.round(L * X), Math.round(H * Y)), [b, h] = cv(Math.round(L * X / 2), Math.round(H * Y / 2));
  const R = (a, z, lo, hi, col) => { g.fillStyle = col; g.fillRect(a * X, (H - 1.5 - hi) * Y, (z - a) * X, (hi - lo) * Y); };
  const B = (a, z, lo, hi, v) => { h.fillStyle = `rgb(${v},${v},${v})`; h.fillRect(a * X / 2, (H - 1.5 - hi) * Y / 2, (z - a) * X / 2, (hi - lo) * Y / 2); };
  R(-9, L + 9, -2, 50, COL.white); B(-9, L + 9, -2, 50, 150);
  const ribs = (a, z, lo, hi, col, step = .7) => { R(a, z, lo, hi, col); for (let e = lo; e < hi; e += step) { R(a, z, e, e + .1, 'rgba(0,0,0,.4)'); R(a, z, e + .1, e + .16, 'rgba(255,255,255,.1)'); B(a, z, e, e + .14, 40); } };
  const joint = (x, lo = -2, hi = 50) => { R(x - .06, x + .06, lo, hi, 'rgba(50,54,56,.75)'); B(x - .08, x + .08, lo, hi, 20); };
  const line = (a, z, e) => { R(a, z, e - .04, e + .04, 'rgba(70,74,76,.55)'); B(a, z, e - .08, e + .08, 60); };
  const bands = (a, z) => { R(a, z, 28.1, 31.9, COL.band); R(a, z, 6.5, 12, COL.low); for (const e of [6.5, 12, 28.1, 31.9]) line(a, z, e); };
  const frame = (a, z, parts) => { R(a, z, 13.4, 31.6, COL.dark); R(a, z, 0, 13.4, COL.white); for (const [p, q, lo, hi, col] of parts) { R(p, q, lo, hi, col); if (hi - lo > 4) { B(p, q, lo, hi, 110); for (const v of [p + (q - p) / 3, p + 2 * (q - p) / 3]) joint(v, lo, hi); } } };
  if (side === 'rear') { bands(0, L); R(0, L, 6.5, 12, COL.white); ribs(130.5, 157, 17.6, 32, COL.mid); for (let x = 27; x < 340; x += 26) { R(x - .55, x + .55, -2, 36.2, COL.band); joint(x - .55); joint(x + .55); } for (let x = 40; x < 340; x += 26) joint(x); }
  else {
    bands(0, L); const wide = L > 300, j0 = wide ? 27 : 63.5, dj = wide ? 17.333 : 27; for (let x = j0; x < L - 2; x += dj) joint(x);
    const tower = (m) => { const P = (a, z, lo, hi, col) => m ? R(L - z, L - a, lo, hi, col) : R(a, z, lo, hi, col), w = wide ? 19.3 : 36.4, v = wide ? [[15.7, 19.3]] : [[14.8, 19.2], [32.2, 36.4]];
      P(0, wide ? 21 : 41.8, -2, 50, COL.white); P(0, w, 28.6, 31.6, COL.dark); P(0, w, 13.6, 19, COL.dark); for (const [a, z] of v) P(a, z, 0, 31.6, COL.dark); P(0, w, 16, 16.15, 'rgba(0,0,0,.45)'); P(0, w, 22.8, 22.9, 'rgba(60,64,66,.5)'); for (const a of wide ? [5.2, 10.4] : [5, 10, 23.6, 28]) P(a, a + .1, 19, 28.6, 'rgba(60,64,66,.5)'); };
    tower(false); if (wide) tower(true);
    const slots = wide ? [[21, 27], [156, 162], [204, 210], [339, 345]] : [[41.8, 47.5]]; for (const [a, z] of slots) ribs(a, z, 1.5, 50, COL.slot, .62);
    if (wide) { for (const [a, z] of [[152, 156], [210, 214]]) R(a, z, 0, 31.9, COL.band); R(162.2, 203.8, -2, 50, COL.white); frame(114, 131, []); ribs(117, 128, 17.4, 27.4, COL.mid); frame(164, 202, []); ribs(167.5, 198.6, 17.4, 27.4, '#d4d7d7', 1.1); joint(183, 27, 50); }
    else R(L - 4, L, 0, 31.9, COL.band);
  }
  const im = g.createLinearGradient(0, 0, 0, c.height); im.addColorStop(0, 'rgba(60,58,50,.07)'); im.addColorStop(.12, 'rgba(0,0,0,0)'); im.addColorStop(.9, 'rgba(0,0,0,0)'); im.addColorStop(1, 'rgba(70,60,45,.22)'); g.fillStyle = im; g.fillRect(0, 0, c.width, c.height);
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '60,60,56'},${rnd() * .022})`; g.fillRect(rnd() * c.width, rnd() * c.height, 20 + rnd() * 160, 60 + rnd() * 400); }
  const mk = (q, s) => { const t = tex(q, 0, s); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1 / L, 1 / H); t.offset.set(0, (1.5 + 4) / H); return t; }; // e=0 is finished floor, 4 ft above grade
  return { map: mk(c, true), bump: mk(b, false) };
}
