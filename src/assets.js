// Progressive model loading. The building is shown before any model arrives; models stream in by visual importance,
// three downloads at a time, and at most one is uploaded to the GPU per drawn frame so nothing stalls.
// A[k] is an array that fills when its model lands; model code queues work on it through `when` (see instances()).
import { LITE } from './lite.js'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const STAGES = [
  ['racks', ['load_dry_a', 'load_dry_b', 'load_cold_a', 'load_cold_b', 'load_retail_a', 'load_retail_b', 'load_dry_c']],
  ['site', ['oak_a', 'oak_b', 'oak_c', 'trailer', 'tractor', 'condenser_s1', 'condenser_s2', 'sedan', 'suv', 'pickup']],
  ['interiors', ['case_cooler', 'case_freezer', 'case_freezer_s', 'island_a', 'island_b', 'desk', 'chair']],
  ['operations', ['forklift', 'fl_inner', 'fl_forks', 'reach', 'rt_mid', 'rt_top', 'rt_panto', 'rt_forks', 'pallet_jack', 'pj_handle', 'box1', 'tablet', 'worker_hat_lo', 'worker_hair_lo']],
  ['close-up workers', ['worker_hat', 'worker_hair']], // full-detail heads: only for close views
];
export const when = (asset, f) => { if (!asset || asset.ready !== false) f(); else asset.wait.push(f); };
export class Assets {
  constructor(base, M, { perf, sizes, lazy = [] }) {
    this.base = base; this.M = M; this.perf = perf; this.sizes = sizes || {}; this.loader = new GLTFLoader(); this.A = {}; this.q = []; this.apply = []; this.run = 0; this.max = 3; this.done = 0; this.got = {}; this.lazy = new Set(lazy); this.stage = {};
    for (const [s, ks] of STAGES) for (const k of ks) { this.A[k] = Object.assign([], { ready: false, wait: [], key: k }); this.stage[k] = s; }
    this.total = Object.keys(this.A).filter((k) => !this.lazy.has(k)).reduce((t, k) => t + (this.sizes[k] || 0), 0);
  }
  get bytes() { return Object.values(this.got).reduce((a, b) => a + b, 0); }
  start() { for (const [, ks] of STAGES) for (const k of ks) if (!this.lazy.has(k)) this.q.push(k); this.pump(); }
  need(k) { if (this.lazy.delete(k)) { this.total += this.sizes[k] || 0; this.q.push(k); this.pump(); } }
  // resolves once every model of the stage is on the GPU
  ready(stage) { const ks = STAGES.find(([s]) => s === stage)[1]; return Promise.all(ks.map((k) => this.A[k].ready ? 0 : new Promise((r) => this.A[k].wait.push(r)))); }
  pump() { while (this.run < this.max && this.q.length) this.fetch(this.q.shift()); }
  async fetch(k) {
    this.run++; const t = performance.now();
    try { const g = await this.loader.loadAsync(`${this.base}models/${LITE ? 'lite/' : ''}${k}.glb`, (e) => { this.got[k] = e.loaded; }), l = [], M = this.M;
      g.scene.traverse((o) => { if (!o.isMesh) return; const geo = o.geometry.clone().scale(1 / .3048, 1 / .3048, 1 / .3048), name = o.material.name; if (LITE && geo.attributes.__edge) geo.deleteAttribute('__edge'); if (geo.attributes.__edge) { geo.setAttribute('_edge', geo.attributes.__edge); geo.deleteAttribute('__edge'); } const m = M[name === 'paint' ? 'carPaint' : !/sedan|suv|pickup|trac|trail|oak|cond/.test(k) && M[name + 'In'] ? name + 'In' : name]; if (!m) console.warn('no material', name); l.push({ name, geometry: geo, material: m || M.white }); });
      this.got[k] = this.sizes[k] || this.got[k]; this.apply.push([k, l, performance.now() - t]); }
    catch (e) { console.warn('model failed', k, e); this.apply.push([k, [], 0]); }
    this.run--; this.pump(); }
  // called once per drawn frame: hands one finished model to the scene. Returns true when something changed.
  tick() { const x = this.apply.shift(); if (!x) return false; const [k, l] = x, a = this.A[k]; a.push(...l); a.ready = true; const w = a.wait; a.wait = []; for (const f of w) f(); this.done++; this.onload?.(k); return true; }
  get busy() { return this.q.length + this.run + this.apply.length > 0; }
}
