// Axis-aligned solids derived from the plan. Used for rendering, collision and light baking.
import * as B from '../data/building.js';
// split a wall into solid pieces around its openings. Returns plan-space boxes.
export function wallSolids([x1, y1, x2, y2], t, e0, e1, openings = []) {
  const alongX = Math.abs(x2 - x1) > Math.abs(y2 - y1), L = alongX ? x2 - x1 : y2 - y1, out = [];
  const put = (a, b, lo, hi) => { if (b - a < .01 || hi - lo < .01) return;
    out.push(alongX ? { x0: x1 + a, x1: x1 + b, y0: y1 - t / 2, y1: y1 + t / 2, e0: lo, e1: hi } : { x0: x1 - t / 2, x1: x1 + t / 2, y0: y1 + a, y1: y1 + b, e0: lo, e1: hi }); };
  const cuts = [0, L]; for (const o of openings) cuts.push(o[0], o[1]);
  const xs = [...new Set(cuts)].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], m = (a + b) / 2; let lo = e0;
    for (const o of openings.filter((o) => o[0] < m && o[1] > m).sort((p, q) => p[2] - q[2])) { put(a, b, lo, o[2] <= 0 && e0 < 0 ? Math.min(0, o[2]) : o[2]); lo = o[3]; }
    put(a, b, lo, e1);
  }
  return out;
}
export const topOf = (w) => (w.h === 'roof' ? 31.4 : w.h === 'cold' ? B.LEVEL.coldTop : w.h);
export const interiorSolids = () => B.WALLS.map((w) => ({ w, s: wallSolids(w.p, w.t, 0, topOf(w), w.o) }));
const T = B.EXT_T, { W, D, LEVEL } = B;
export const EXT = {
  front: { p: [0, T / 2, W, T / 2], o: B.FRONT }, rear: { p: [0, D - T / 2, W, D - T / 2], o: B.REAR },
  side1: { p: [T / 2, 0, T / 2, D], o: B.SIDE1 }, side9: { p: [W - T / 2, 0, W - T / 2, D], o: B.SIDE9 },
};
export function exteriorSolids(side) {
  const { p, o } = EXT[side];
  const s = wallSolids(p, T, LEVEL.grade - 1.5, side === 'rear' ? LEVEL.roofRear : LEVEL.parapet, o);
  if (side === 'rear') for (const [a, b] of [[0, 27], [339, 366]]) s.push({ x0: a, x1: b, y0: D - T, y1: D, e0: LEVEL.roofRear, e1: LEVEL.parapet });
  return s;
}
// every rack bay: {x,y (low corner), w, d, kind, short}
export function rackBays() {
  const out = [];
  for (const [k, R] of Object.entries(B.RACKS)) for (const [x, y, n, dir, short] of R.runs) {
    let o = 0; const len = (s) => (s ? 4.98 : B.BAY), list = [...(short ? [1] : []), ...Array(n).fill(0)];
    // short bays sit at the low-y end, below the full bays
    if (short) o = -4.98;
    for (const s of list) { const L = len(s); out.push(dir === 'y' ? { k, dir, x, y: y + o, w: B.RACK_D, d: L, short: s } : { k, dir, x: x + o, y, w: L, d: B.RACK_D, short: s }); o += L; }
  }
  return out;
}
// light fixtures: [x, y, e, intensity, kind]
export function fixtures() {
  const L = [], g = (x0, x1, nx, y0, y1, ny, e, I, k) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) L.push([x0 + (x1 - x0) * (i + .5) / nx, y0 + (y1 - y0) * (j + .5) / ny, e, I, k]); };
  for (const x of [18.5, 40.5, 59.5, 78.5, 97.5, 116.5]) for (const y of [48, 66, 84, 102, 120]) if (!(x > 104 && y < 60)) L.push([x, y, 27.6, 1, 'bay']);
  g(0, 131, 6, 127, 185, 3, 27.6, 1, 'bay'); g(131, 235, 5, 126, 162, 2, 27.6, 1, 'bay');
  g(131, 235, 6, 26, 112, 5, 22, 1, 'bay'); g(131, 210, 4, 2, 26, 1, 22, 1, 'bay');
  g(236, 365, 6, 138, 185, 3, 27.4, .9, 'cold'); g(287, 314, 1, 36, 137, 6, 27.4, .9, 'cold');
  for (const x of [236, 314]) for (const [a, b] of [[36, 61], [61, 112], [112, 137]]) g(x, x + 50, 3, a, b, b - a > 30 ? 3 : 1, 27.4, 1, 'cold');
  g(236, 365, 7, 25, 35, 1, 22, .7, 'bay'); g(273, 365, 5, 2, 25, 1, 22, .9, 'bay'); g(237, 271, 3, 2, 24, 2, 9.8, .16, 'panel');
  const P = (x0, x1, nx, y0, y1, ny) => g(x0, x1, nx, y0, y1, ny, 9.9, .14, 'panel');
  P(1, 26, 3, 1, 11, 1); for (const [a, b] of [[27, 37], [38, 48], [48, 58], [79, 89], [89, 98], [99, 111]]) P(a, b, 1, 1, 11, 1);
  P(59, 78, 2, 1, 25, 3); P(59, 78, 2, 26, 35, 1); P(80, 96, 2, 17, 35, 2); P(106, 130, 3, 17, 57, 5); P(112, 130, 2, 1, 16, 2);
  P(12, 58, 5, 11.5, 16, 1); P(79, 111, 3, 11.5, 16, 1); P(1, 14, 1, 17, 35, 2); P(16, 28, 1, 17, 35, 2); P(29, 41, 1, 17, 35, 2); P(42, 46, 1, 17, 35, 2); P(47, 58, 1, 17, 35, 2); P(97, 104, 1, 17, 35, 3);
  P(132, 144, 1, 163, 184, 2); P(145, 149, 1, 163, 184, 2); P(150, 157, 1, 163, 184, 2); P(158, 168, 1, 163, 184, 2); P(169, 191, 2, 163, 184, 2); P(192, 222, 2, 171, 184, 1);
  P(211, 235, 2, 1, 25, 2); P(219, 234, 2, 112, 125, 2);
  return L;
}
