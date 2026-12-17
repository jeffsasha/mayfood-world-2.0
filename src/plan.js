// Column grid and dimension strings for the floor plan. All values shown are printed on the drawings.
import * as THREE from 'three'; import { GRID_X, GRID_Y } from './data/building.js';
const X = (x) => x - 183, Z = (y) => 92.5 - y;
export const DIMS = [...GRID_X.slice(0, -1).map((a, i) => [(a + GRID_X[i + 1]) / 2, 205, `${GRID_X[i + 1] - a}'`]), [183, 217, `366'-0"`], ...GRID_Y.slice(0, -1).map((a, i) => [386, (a + GRID_Y[i + 1]) / 2, `${GRID_Y[i + 1] - a}'`, 1]), [398, 92.5, `185'-0"`, 1]];
export const BUBBLES = [...GRID_X.map((x, i) => [x, 229, String(i + 1)]), ...GRID_Y.map((y, i) => [-20, y, 'ABCDE'[i]])];
export function planOverlay() {
  const p = [], d = [], l = (a, x0, y0, x1, y1) => a.push(X(x0), 48, Z(y0), X(x1), 48, Z(y1)); for (const x of GRID_X) l(d, x, 0, x, 224); for (const y of GRID_Y) l(d, -15, y, 402, y);
  l(p, 0, 201, 366, 201); l(p, 0, 213, 366, 213); for (const x of GRID_X) l(p, x - 1.6, 199.4, x + 1.6, 202.6); for (const x of [0, 366]) l(p, x - 1.6, 211.4, x + 1.6, 214.6); l(p, 381, 0, 381, 185); l(p, 393, 0, 393, 185); for (const y of GRID_Y) l(p, 379.4, y - 1.6, 382.6, y + 1.6); for (const y of [0, 185]) l(p, 391.4, y - 1.6, 394.6, y + 1.6);
  const mk = (a, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const o = new THREE.LineSegments(g, m); o.computeLineDistances(); return o; }, G = new THREE.Group(); G.add(mk(d, new THREE.LineDashedMaterial({ color: 0xd9b36a, transparent: true, opacity: .34, dashSize: 7, gapSize: 3 })), mk(p, new THREE.LineBasicMaterial({ color: 0xc9ced2, transparent: true, opacity: .75 }))); G.visible = false; return G;
}
