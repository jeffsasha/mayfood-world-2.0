// Where conceptual operations happen. Every coordinate sits on open floor in the verified plan; flows and positions are illustrative.
import { interiorSolids, exteriorSolids, rackBays } from '../model/solids.js'; import { CASES, FRUIT, GRID_X, GRID_Y, RACKS, FORKLIFTS } from '../data/building.js'; import { TREE_BOXES } from '../data/xmas.js';
const PI = Math.PI, H = PI / 2;
export const SIDES = {
  dry: { docks: [46.5, 72.5, 98.6], yF: 163, yR: 133, ySlot: 147, slots: [40, 46.5, 53, 59.5, 79, 85.5, 92, 98.5].map((x) => [x, 147]), load: ['load_dry_a', 'load_dry_b'],
    fl: [{ home: [9.6, 175.4, 0], lane: 28 }, { home: [9.6, 169.4, 0], lane: 28 }, { home: [9.6, 157.4, 0], lane: 28 }], rt: [{ home: [125.6, 141, PI], lane: 112 }, { home: [125.6, 148.5, PI], lane: 112 }] },
  cold: { docks: [267.5, 293.4, 319.5], yF: 164.5, yR: 145, ySlot: 156, slots: [254.5, 261, 267.5, 274, 280.5, 287].map((x) => [x, 156]), load: ['load_cold_a', 'load_cold_b'],
    fl: [{ home: [240.6, 177, 0], lane: 255 }, { home: [240.6, 171, 0], lane: 255 }], rt: [{ home: [240.4, 145, 0], lane: 247.4 }] },
};
// reach-truck aisles: centre line and the rack faces served from it
export const AISLES = [
  ...[[36.55, 50], [50.7, 50], [69.65, 50], [88.6, 50], [102.85, 67], [121.8, 67]].map(([x, y0]) => ({ side: 'dry', x, y0: y0 + 4, y1: 122, mouth: 133 })),
  { side: 'cold', x: 271.1, y0: 65.8, y1: 106.8, cross: 86.1, door: 293 }, { side: 'cold', x: 251, y0: 65.8, y1: 106.8, cross: 86.1, door: 293 }, { side: 'cold', x: 328.6, y0: 65.8, y1: 106.8, cross: 86.1, door: 307.5 }, { side: 'cold', x: 349.8, y0: 65.8, y1: 106.8, cross: 86.1, door: 307.5 },
];
// rack positions from the plan: [k, x, y, elevation, alongY]
export function cells() { const out = []; for (const q of rackBays()) { const R = RACKS[q.k], ay = q.dir === 'y', len = ay ? q.d : q.w, n = q.short ? 1 : 2; for (const e of [0, ...R.beams]) for (let i = 0; i < n; i++) { const a = len * (i + .5) / n; out.push({ k: q.k, x: ay ? q.x + 1.75 : q.x + a, y: ay ? q.y + a : q.y + 1.75, e, ay }); } } return out; }
export function reachable(list) { const out = []; list.forEach((c, i) => { if (!c.ay || c.e > 20) return; for (const A of AISLES) { const d = c.x - A.x; if (Math.abs(d) > 6.2 && Math.abs(d) < 7.6 && c.y > A.y0 && c.y < A.y1 && (A.side === 'dry') === (c.k === 'A') && (A.side === 'dry' || c.k === 'C')) { if (A.side === 'cold' && c.y > 78 && c.y < 94) return; out.push({ i, c, A, side: A.side, d }); return; } } }); return out; }
// static obstacles for people: [x0, y0, x1, y1]
export function obstacles() {
  const b = []; for (const s of [...interiorSolids().flatMap((w) => w.s), ...['front', 'rear', 'side1', 'side9'].flatMap(exteriorSolids)]) if (s.e0 < 6 && s.e1 > .6) b.push([s.x0, s.y0, s.x1, s.y1]);
  for (const r of rackBays()) b.push(r.dir === 'y' ? [r.x - .3, r.y, r.x + r.w + .3, r.y + r.d] : [r.x, r.y - .3, r.x + r.w, r.y + r.d + .3]); for (const c of CASES) b.push(c.slice(1, 5)); b.push([FRUIT.x0 - .2, FRUIT.y0 - .2, FRUIT.x1 + .2, FRUIT.y1 + .2]); for (const x of GRID_X.slice(1, -1)) for (const y of GRID_Y.slice(1, -1)) b.push([x - .9, y - .9, x + .9, y + .9]);
  b.push(...TREE_BOXES); return b; }
export const keepOut = () => [ // people stay clear of these, vehicles do not
  ...TREE_BOXES.map((b) => [b[0] - 1.2, b[1] - 1.2, b[2] + 1.2, b[3] + 1.2]),
  ...Object.values(SIDES).flatMap((s) => s.slots.map(([x, y]) => [x - 1.9, y - 2.2, x + 1.9, y + 2.2])), ...FORKLIFTS.map(([, y]) => [0, y - 2.6, 17, y + 2.6]), [1, 115, 17, 181], [235, 167.6, 249, 180], [235, 141.6, 246.6, 148.4], [120.5, 138.4, 131, 151.6], [0, 174.5, 366, 185], ...FLOOR.map(([x, y]) => [x - 2.2, y - 2.3, x + 2.2, y + 2.3]), ...CARTS.map(([x, y]) => [x - 2.1, y - 1.9, x + 2.1, y + 1.9]),
  [105, 17, 131, 57.5], [131.6, 163, 235, 185], [63, 17, 78, 36], [211, 1, 235, 25], [272, 1, 365, 35]];
export const FLOOR = [...[0, 1, 2, 3, 4, 5].flatMap((i) => [0, 1].map((j) => [146 + i * 5, 152 + j * 4.7])), ...[0, 1, 2, 3].map((i) => [322 + i * 5, 141.6])]; // staged pallets that stay put
export const CARTS = [[104.2, 154.6], [71.5, 156.4], [196, 152.5], [206, 152.5], [332, 157], [155.5, 111.5], [209.5, 111.5]]; // mixed pallets built by hand
// hand-pick stops: person stands at x,y facing a, carton height e on the pallet in front
export const PICKS = [...[[38.6, 112], [38.6, 100], [34.6, 92], [48.6, 108], [52.8, 96], [52.8, 80], [67.6, 104], [71.8, 88], [71.8, 112], [86.6, 100], [90.8, 84], [90.8, 116], [101, 104], [104.8, 88], [119.8, 108], [119.8, 92]].map(([x, y]) => ({ z: 'dry', x: x + (x < 60 ? 0 : 0), y })),
  ...[[269, 100], [273.2, 72], [253, 98], [330.6, 102], [326.6, 70], [347.8, 100]].map(([x, y]) => ({ z: 'cold', x, y }))].map((p) => { const A = AISLES.reduce((m, a) => (Math.abs(a.x - p.x) < Math.abs(m.x - p.x) ? a : m)); const s = Math.sign(p.x - A.x) || 1; return { ...p, x: A.x + s * 3.15, a: s > 0 ? 0 : PI }; });
export const DROPS = { dry: [[104.2, 158.1, -H], [104.2, 151.1, H], [71.5, 152.9, H]], cold: [[332, 153.5, H], [332, 160.5, -H], [328.2, 157, 0]], retail: [[196, 156, -H], [206, 156, -H]] };
// supervisors and floor staff: places worth stopping at
export const LOOKS = { dry: [[37.5, 171.8, H], [56, 172.4, H], [84, 172.4, H], [109, 170, H], [29, 137.5, 0], [66, 140.6, H], [112, 157, PI], [128.4, 160, -H], [20, 112, 0], [20, 80, 0], [20, 96, 0], [20, 64, 0], [31, 150, 0], [66, 150, H], [120, 170, PI], [47, 154.8, H], [57, 154.8, H], [81, 155, H], [90, 155, -H], [121.5, 157.4, PI], [20, 50, 0], [98, 154.6, 0]], cold: [[261, 172.8, H], [275, 172.6, H], [301, 171, H], [313, 171, PI], [352, 168, PI], [355, 146, PI], [300.5, 130, -H], [300.5, 60, -H], [300.5, 100, PI], [303, 45, H], [303, 156, PI], [312, 155, PI], [343, 161, PI], [345, 173, H], [358, 156, PI], [330, 173, PI], [300.5, 80, -H], [300.5, 115, H]], staging: [[142, 146.5, 0], [176, 147, PI], [186, 158, PI], [226, 142, PI], [226, 134, PI], [160, 134, H], [190, 134, 0]],
  retail: [[154.2, 60, PI], [142, 92, PI], [166.5, 112, -H], [183, 99, H], [200, 112.2, -H], [212, 84, 0], [224, 70, 0], [226, 46, PI], [176, 12, H], [190, 14, H], [191, 30, 0], [140, 40, 0]], office: [[30, 13.8, 0], [52, 13.8, PI], [70, 13.8, 0], [84, 13.8, 0], [95.5, 13.8, PI], [14.5, 13.6, 0]], frontAisle: [[20, 42, H], [60, 42, H], [86, 42, H], [112, 62, H], [126, 62, H]] };
// beats walked by yard staff: open strips between dock positions, along the dock apron and beside the ramp
export const YARD = [[[59.5, 202], [59.5, 238]], [[85.5, 202], [85.5, 238]], [[280.4, 202], [280.4, 238]], [[306.4, 202], [306.4, 238]], [[156, 236], [156, 200], [188, 200]], [[30, 202], [30, 240]], [[333, 200], [333, 238]], [[204, 218], [204, 240], [170, 240]]];
