import * as THREE from 'three';
// Debug performance overlay: add ?debug to the address (stays on until ?debug=0). Also exposes app.perf for scripted checks.
export class Perf {
  constructor(renderer) {
    const q = new URLSearchParams(location.search), d = q.get('debug'); try { if (d === '0') localStorage.removeItem('mf-debug'); else if (d !== null) localStorage.setItem('mf-debug', '1'); this.on = d !== '0' && (d !== null || localStorage.getItem('mf-debug') === '1'); } catch { this.on = d !== null && d !== '0'; }
    this.t0 = performance.timeOrigin ? 0 : performance.now(); this.marks = []; this.r = renderer; this.frames = []; this.cpu = 0; this.sim = 0; this.gpu = null; this.bytes = 0; this.last = 0;
    const gl = renderer.getContext(); this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.gl = gl; this.q = [];
    if (this.on) { const el = this.el = document.createElement('pre'); el.id = 'perf'; el.style.cssText = 'position:fixed;z-index:20;left:8px;top:104px;margin:0;padding:8px 10px;font:11px/1.45 ui-monospace,Menlo,monospace;color:#d7f7c8;background:rgba(8,10,12,.78);border-radius:8px;pointer-events:none;white-space:pre'; document.body.append(el); }
  }
  mark(n) { this.marks.push([n, Math.round(performance.now())]); }
  begin() { this.tc = performance.now(); if (this.ext && !this.active && this.q.length < 3) { const gl = this.gl, q = gl.createQuery(); gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.active = q; } }
  end(now) {
    this.cpu += (performance.now() - this.tc - this.cpu) * .1; this.frames.push(now); while (this.frames.length && now - this.frames[0] > 1000) this.frames.shift();
    const gl = this.gl; if (this.active) { gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.q.push(this.active); this.active = null; }
    while (this.q.length && gl.getQueryParameter(this.q[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.q.shift(); if (!gl.getParameter(this.ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.gpu = this.gpu == null ? ms : this.gpu + (ms - this.gpu) * .1; } gl.deleteQuery(q); }
  }
  get fps() { return this.frames.length; }
  show(app, now) {
    if (!this.on || now - this.last < 250) return; this.last = now; const r = this.r, b = r.getDrawingBufferSize(this.v ||= new THREE.Vector2()), i = r.info.render, f = this.frames, iv = f.length > 1 ? (f.at(-1) - f[0]) / (f.length - 1) : 0, M = this.marks;
    this.el.textContent = [`fps ${this.fps}  interval ${iv.toFixed(1)} ms  target ${app.target ?? '-'}`, `cpu draw ${this.cpu.toFixed(1)} ms  gpu ${this.gpu == null ? "n/a (no timer in this browser)" : "~" + this.gpu.toFixed(1) + " ms"}`, `ops ${this.sim.toFixed(2)} ms (sim ${(this.step || 0).toFixed(2)})`, `dpr ${app.stats.dpr.toFixed(2)} (${app.dprInfo ?? ''})  buffer ${b.x}x${b.y}`, `calls ${i.calls}  tris ${(i.triangles / 1e6).toFixed(2)} M`, `quality ${app.quality}  ${app.mode}`, `models ${app.assets ? `${app.assets.done}/${Object.keys(app.assets.A).length}  ${(app.assets.bytes / 1048576).toFixed(2)} of ${(app.assets.total / 1048576).toFixed(2)} MB` : '-'}`, ...M.map(([n, t], k) => `${n.padEnd(18)} ${String(t).padStart(6)} ms${k ? `  +${t - M[k - 1][1]}` : ''}`)].join('\n');
  }
}
