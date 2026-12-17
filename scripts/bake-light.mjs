// Offline light bake. Path-traces the plan solids into two low-frequency volumes (L1 spherical harmonics):
//   interior.bin: luminaires + bounces, roof closed     sky.bin: open-roof sky visibility + bounce
import fs from 'node:fs'; import os from 'node:os'; import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import * as B from '../src/data/building.js'; import { interiorSolids, exteriorSolids, rackBays, fixtures } from '../src/model/solids.js';
const S = 3, NX = 124, NY = 64, NE = 13, X0 = -3, Y0 = -3, E0 = .6, N = NX * NY * NE;
const at = (i) => [X0 + (i % NX) * S, Y0 + (Math.floor(i / NX) % NY) * S, E0 + Math.floor(i / NX / NY) * S];
function scene(open) {
  const b = [], add = (s, a = .6) => b.push([s.x0, s.y0, s.e0, s.x1, s.y1, s.e1, a]);
  for (const { w, s } of interiorSolids()) s.forEach((q) => add(q, .72));
  for (const k of ['front', 'rear', 'side1', 'side9']) if (!open || k === 'rear' || k === 'side9') exteriorSolids(k).forEach((q) => add(q, .6));
  add({ x0: -200, x1: 566, y0: -200, y1: 400, e0: -6, e1: B.LEVEL.grade }, .35); add({ x0: 0, x1: 366, y0: 0, y1: 185, e0: -1, e1: 0 }, .42);
  for (const r of rackBays()) { const R = B.RACKS[r.k]; [0, ...R.beams].forEach((e, i) => add({ x0: r.x + .2, x1: r.x + r.w - .2, y0: r.y + .2, y1: r.y + r.d - .2, e0: e + .05, e1: e + R.load }, .4)); }
  for (const [t, x0, y0, x1, y1] of B.CASES) add({ x0, x1, y0, y1, e0: 0, e1: t === 'island' ? 2.6 : 6.7 }, .5);
  if (!open) { add({ x0: 0, x1: 366, y0: 0, y1: 185, e0: 32, e1: 33 }, .45); add({ x0: 235, x1: 365, y0: 35, y1: 184.5, e0: 28.1, e1: 28.5 }, .8); for (const [a, c, d, e] of [[.7, .7, 131, 35.8], [105, 35.8, 131, 57.7], [131, 162.8, 191.6, 184.5], [191, 171, 222.6, 184.5], [218, 112, 235, 125], [210.7, .7, 235, 25], [235.3, .7, 272, 25]]) add({ x0: a, y0: c, x1: d, y1: e, e0: 10.02, e1: 10.2 }, .8); }
  return b;
}
function bvh(b) { const nodes = []; const rec = (ids) => { const n = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }; for (const i of ids) for (let k = 0; k < 3; k++) { n.lo[k] = Math.min(n.lo[k], b[i][k]); n.hi[k] = Math.max(n.hi[k], b[i][k + 3]); } const me = nodes.push(n) - 1; if (ids.length <= 3) { n.ids = ids; return me; } const ax = [0, 1, 2].sort((p, q) => (n.hi[q] - n.lo[q]) - (n.hi[p] - n.lo[p]))[0]; ids.sort((p, q) => b[p][ax] + b[p][ax + 3] - b[q][ax] - b[q][ax + 3]); const m = ids.length >> 1; n.a = rec(ids.slice(0, m)); n.b = rec(ids.slice(m)); return me; }; rec(b.map((_, i) => i)); return nodes; }
const st = new Int32Array(96);
function cast(b, nodes, o, d, tmax) { // nearest hit → [t, id, axis]
  let best = tmax, id = -1, ax = 0, sp = 0; st[sp++] = 0; const iv = [1 / d[0], 1 / d[1], 1 / d[2]];
  while (sp) { const n = nodes[st[--sp]]; let t0 = 0, t1 = best; for (let k = 0; k < 3; k++) { let a = (n.lo[k] - o[k]) * iv[k], c = (n.hi[k] - o[k]) * iv[k]; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; } if (t0 > t1) continue;
    if (!n.ids) { st[sp++] = n.a; st[sp++] = n.b; continue; }
    for (const i of n.ids) { const q = b[i]; let u = 1e-4, v = best, A = -1; for (let k = 0; k < 3; k++) { let a = (q[k] - o[k]) * iv[k], c = (q[k + 3] - o[k]) * iv[k]; if (a > c) { const w = a; a = c; c = w; } if (a > u) { u = a; A = k; } if (c < v) v = c; } if (u <= v && A >= 0 && u < best) { best = u; id = i; ax = A; } } }
  return id < 0 ? null : [best, id, ax];
}
const RAYS = 192, dirs = Array.from({ length: RAYS }, (_, i) => { const z = 1 - 2 * (i + .5) / RAYS, a = i * 2.399963, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), s * Math.sin(a), z]; });
function sample(v, p, n) { const g = [(p[0] - X0) / S, (p[1] - Y0) / S, (p[2] - E0) / S], m = [NX, NY, NE], i = g.map((q, k) => Math.max(0, Math.min(m[k] - 1.001, q))), f = i.map(Math.floor), c = [0, 0, 0, 0]; for (let a = 0; a < 8; a++) { const q = [a & 1, a >> 1 & 1, a >> 2], w = q.reduce((s, e, k) => s * (e ? i[k] - f[k] : 1 - i[k] + f[k]), 1), j = ((f[2] + q[2]) * NY + f[1] + q[1]) * NX + f[0] + q[0]; for (let k = 0; k < 4; k++) c[k] += w * v[j * 4 + k]; } return Math.max(0, c[0] + c[1] * n[0] + c[2] * n[1] + c[3] * n[2]); }
const inside = (b, p) => b.some((q) => p[0] > q[0] && p[0] < q[3] && p[1] > q[1] && p[1] < q[4] && p[2] > q[2] && p[2] < q[5]);
if (!isMainThread) {
  const { open, a, z, prev, direct } = workerData, b = scene(open), nodes = bvh(b), out = new Float32Array((z - a) * 4), L = fixtures(), pv = prev && new Float32Array(prev);
  for (let i = a; i < z; i++) { const p = at(i), c = [0, 0, 0, 0]; if (inside(b, p)) { out[(i - a) * 4] = NaN; continue; } const acc = (e, w) => { c[0] += e / 4; for (let k = 0; k < 3; k++) c[k + 1] += e / 2 * w[k]; };
    if (direct) { if (!open) for (const l of L) { const d = [l[0] - p[0], l[1] - p[1], l[2] - .1 - p[2]], r2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; if (d[2] <= 0 || r2 > 120 ** 2) continue; const r = Math.sqrt(r2), w = d.map((q) => q / r), e = l[3] * 900 * w[2] / (r2 + 6); if (e < .004) continue; if (!cast(b, nodes, p, w, r)) acc(e, w); } }
    else for (const d of dirs) { const h = cast(b, nodes, p, d, 2000), w = 4 * Math.PI / RAYS; if (!h) { if (open && d[2] > 0) acc(w / Math.PI, d); continue; } const n = [0, 0, 0]; n[h[2]] = -Math.sign(d[h[2]]); const q = d.map((e, k) => p[k] + e * h[0] + n[k] * 1.6); if (pv && q[0] > X0 && q[0] < 369 && q[1] > Y0 && q[1] < 189 && q[2] > -2) acc(sample(pv, q, n) * b[h[1]][6] / Math.PI * w, d); else if (open && n[2] > 0) acc(.25 * w / Math.PI, d); }
    out.set(c, (i - a) * 4); }
  parentPort.postMessage(out, [out.buffer]);
} else {
  const run = (o) => { const T = os.cpus().length - 2, k = Math.ceil(N / T); return Promise.all(Array.from({ length: T }, (_, t) => new Promise((r, j) => { const w = new Worker(new URL(import.meta.url), { workerData: { ...o, a: t * k, z: Math.min(N, (t + 1) * k) } }); w.on('message', r); w.on('error', j); }))).then((R) => { const v = new Float32Array(N * 4); let q = 0; for (const r of R) { v.set(r, q); q += r.length; } return dilate(v); }); };
  const dilate = (v) => { for (let it = 0; it < 4; it++) { const s = v.slice(); for (let i = 0; i < N; i++) if (Number.isNaN(s[i * 4])) { const x = i % NX, y = Math.floor(i / NX) % NY, e = Math.floor(i / NX / NY), c = [0, 0, 0, 0]; let n = 0; for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]]) { const X = x + a, Y = y + b, E = e + d; if (X < 0 || Y < 0 || X >= NX || Y >= NY || E >= NE) continue; const j = ((E * NY + Y) * NX + X) * 4; if (Number.isNaN(s[j])) continue; for (let k = 0; k < 4; k++) c[k] += s[j + k]; n++; } if (n) for (let k = 0; k < 4; k++) v[i * 4 + k] = c[k] / n; } } for (let i = 0; i < v.length; i++) if (Number.isNaN(v[i])) v[i] = 0; return v; };
  const plus = (a, b) => a.map((q, i) => q + b[i]);
  fs.mkdirSync('public/baked', { recursive: true }); const meta = { S, NX, NY, NE, X0, Y0, E0 };
  for (const [name, open] of [['interior', false], ['sky', true]]) { console.time(name); let v;
    if (open) { v = await run({ open }); v = await run({ open, prev: v.buffer }); } else { const d = await run({ open, direct: true }); v = d; for (let i = 0; i < 3; i++) v = plus(d, await run({ open, prev: v.buffer })); }
    const l0 = Array.from({ length: N }, (_, i) => v[i * 4]).sort((a, b) => a - b), max = open ? .6 : l0[Math.floor(N * .998)], o = Buffer.alloc(N * 4);
    // world axes: x → x, elevation → y, -plan y → z
    for (let i = 0; i < N; i++) { const c = Math.max(1e-6, v[i * 4]), r = (k, s = 1) => Math.round(Math.max(0, Math.min(1, .5 + s * v[i * 4 + k] / c / 4)) * 255); o[i * 4] = Math.round(Math.sqrt(Math.min(1, c / max)) * 255); o[i * 4 + 1] = r(1); o[i * 4 + 2] = r(3); o[i * 4 + 3] = r(2, -1); }
    fs.writeFileSync(`public/baked/${name}.bin`, o); meta[name] = max; console.timeEnd(name); console.log(name, 'median', l0[N >> 1].toFixed(3), 'max', max.toFixed(3)); }
  fs.writeFileSync('public/baked/meta.json', JSON.stringify(meta));
}
