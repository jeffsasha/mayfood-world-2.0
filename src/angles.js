// Camera angles for the Cutaway view: fixed close views of the working areas, and three that follow live activity.
// A follow angle moves camera and target together, so the visitor can still turn and zoom while it tracks.
import * as THREE from 'three';
const X = (x) => x - 183, Z = (y) => 92.5 - y, CUT = 3.3, FULL = 60, ALL = ['front', 'side1', 'rear', 'side9'], v = new THREE.Vector3(), d = new THREE.Vector3();
const at = (px, py, h, tx, ty, th, f = 32) => [[X(px), h, Z(py)], [X(tx), th, Z(ty)], f]; // plan feet
export const ANGLES = {
  overview: { label: 'Overview' },
  docks: { label: 'Loading docks', cam: at(130, 268, 92, 70, 166, 0), cut: ['rear'], note: 'Trailers unloading at the dry docks' },
  dry: { label: 'Dry storage', cam: at(-26, 176, 92, 66, 112, 2), cut: ['rear', 'side1'], note: 'Reach trucks and pickers in the aisles' },
  cold: { label: 'Cold dock', cam: at(330, 266, 92, 282, 160, 0), cut: ['rear'], note: 'Refrigerated loads at the cold docks' },
  retail: { label: 'Retail', cam: at(140, -44, 100, 184, 70, 0), cut: ['front'], note: 'Restocking the market floor' },
  court: { label: 'Truck court', cam: at(196, 330, 128, 112, 212, -4, 36), cut: ['rear'], note: 'Tractor-trailers arriving and leaving' },
  lift: { label: 'Follow lift truck', off: [9, 52, -36], f: 30, note: 'Following a lift truck. Tap again for another' },
  worker: { label: 'Follow worker', off: [3, 40, -25], f: 28, note: 'Following a worker. Tap again for another' },
  truck: { label: 'Follow trailer', off: [80, 88, -96], f: 34, note: 'Following a tractor-trailer. Tap again for another' },
};
// follow cameras look along the aisles from above, so racks do not hide the subject
export class Angles {
  constructor(app, { cam, ctl }) { Object.assign(this, { app, cam, ctl }); this.k = 'overview'; this.who = null; this.idle = 0; }
  get following() { return !!ANGLES[this.k]?.off; }
  clear() { this.k = 'overview'; this.who = null; this.ctl.minDistance = 45; } // the Cutaway mode sets its own camera and walls
  go(k) {
    const a = this.app, q = ANGLES[k]; if (!q) return; if (k === 'overview') { a.setMode('cutaway'); return; }
    const again = k === this.k; a.select(null); this.k = k; this.ctl.minDistance = 20; for (const w of ALL) a.s[w] = !q.cut || q.cut.includes(w) ? CUT : FULL;
    if (q.off) { this.who = this.pick(k, again ? this.who : null); this.fly(q, q.off); } else { this.who = null; a.flyTo(...q.cam, 1700, 1.5); }
    a.ui.sync(); a.invalidate(20);
  }
  list(k) { const s = this.app.ops?.sim; if (!s) return [];
    if (k === 'truck') { const near = s.docks.filter((o) => { const f = s.rig(o); return f && Math.abs(f[3] - 183) < 380; }), mov = near.filter((o) => o.st === 'in' || o.st === 'out'); return mov.length ? mov : near; }
    const L = s.agents.filter((o) => (k === 'worker' ? o.type === 'person' && o.job !== 'office' : o.type !== 'person')), busy = L.filter((o) => o.plan?.map && o.plan.map.length * .5 - (s.t - o.plan.s0 * .5) > 12); return busy.length ? busy : L; }
  pick(k, not) { const L = this.list(k).filter((o) => o !== not); this.idle = 0; return L.length ? L[Math.random() * L.length | 0] : not; }
  pos(out) { const w = this.who, s = this.app.ops.sim; if (w.pose) return out.set(X(w.pose[0]), (w.z === 'yard' ? -4 : 0) + (w.type === 'person' ? 3 : 4), Z(w.pose[1])); const f = s.rig(w); return f && out.set(X((f[0] + f[3]) / 2), 2, Z((f[1] + f[4]) / 2)); }
  fly(q, off) { if (!this.who || !this.pos(v)) return; this.app.flyTo([v.x + off[0], v.y + off[1], v.z + off[2]], v.toArray(), q.f, 1500, 1.5); }
  // called every frame once any camera flight has ended
  step(dt) {
    if (!this.following) return false; if (!this.who) { if (this.list(this.k).length) this.go(this.k); return false; }
    const w = this.who, busy = w.pose ? !!w.plan : (w.st === 'in' || w.st === 'out'); this.idle = busy ? 0 : this.idle + dt; const p = this.pos(v), far = !w.pose && p && Math.abs(p.x) > 420;
    if (!p || far || this.idle > (w.type === 'person' ? 14 : 9)) { const n = this.pick(this.k, w); if (n !== w) { this.who = n; if (this.pos(v)) { d.copy(this.cam.position).sub(this.ctl.target); this.app.flyTo([v.x + d.x, v.y + d.y, v.z + d.z], v.toArray(), this.cam.fov, 1700, 1); } } return false; }
    d.copy(p).sub(this.ctl.target).multiplyScalar(1 - Math.exp(-dt * 3.2)); this.ctl.target.add(d); this.cam.position.add(d); return true;
  }
}
