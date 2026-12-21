// Exhibition camera for the Cutaway overview: an opening glide, then a slow orbit around the building centre.
// Stops the moment the visitor touches the model and returns after 15 s of quiet. Walls facing the camera are lowered as it
// travels, so the interior stays in view from every side (a view setting only; the model itself is unchanged).
import * as THREE from 'three';
const TURN = 105, RATE = 2 * Math.PI / TURN, IDLE = 15000, RAMP = 6, CUT = 3.3, FULL = 60, ss = (t) => t * t * (3 - 2 * t);
const FACE = { front: [0, 1], rear: [0, -1], side1: [-1, 0], side9: [1, 0] }; // outward normals, world x and z
export class Orbit {
  constructor(app, { cam, ctl, canvas, home }) {
    Object.assign(this, { app, cam, ctl, home }); this.u = 0; this.active = false; this.last = performance.now(); this.s = new THREE.Spherical(); this.v = new THREE.Vector3();
    let pref = null; try { pref = localStorage.getItem('mf-rotate'); } catch { /* private mode */ } this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; this.enabled = pref ? pref === '1' : !this.reduced;
    const touch = () => this.touch(); for (const e of ['pointerdown', 'pointerup', 'wheel']) canvas.addEventListener(e, touch, { passive: true }); canvas.addEventListener('pointermove', (e) => { if (e.buttons) touch(); }, { passive: true }); addEventListener('keydown', (e) => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) touch(); });
  }
  get speed() { return RATE * ss(this.u); }
  touch() { this.last = performance.now(); this.active = false; this.u = 0; }
  set(on, save) { this.enabled = on; if (save) try { localStorage.setItem('mf-rotate', on ? '1' : '0'); } catch { /* private mode */ } if (on) { this.last = -1e9; } else this.touch(); this.app.invalidate(4); }
  // on first load: a short glide from a wider, higher angle into the overview, then the orbit picks up from rest
  intro(fly, ms = 5200) { if (!this.enabled || this.reduced || this.app.mode !== 'cutaway') return; const { cam, ctl } = this, s = this.s.setFromVector3(this.v.copy(cam.position).sub(ctl.target)); s.theta -= .5; s.phi -= .1; s.radius *= 1.1; cam.position.setFromSpherical(s).add(ctl.target); cam.lookAt(ctl.target); const [p, t, f] = this.home(); fly(p, t, f, ms, 1); this.last = performance.now() - IDLE + ms; }
  step(dt, now) {
    const a = this.app; if (!this.enabled || a.mode !== 'cutaway' || a.angles.k !== 'overview' || a.zone || document.hidden) { this.active = false; this.u = 0; return false; }
    if (!this.active) { if (now - this.last < IDLE) return false; this.active = true; this.u = 0; }
    this.u = Math.min(1, this.u + dt / RAMP); const { cam, ctl } = this, [p, t, f] = this.home(), T = this.v.set(0, t[1], 0), R = Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]), phi = Math.acos((p[1] - t[1]) / R), k = 1 - Math.exp(-dt * .45 * ss(this.u));
    const s = this.s.setFromVector3(cam.position.clone().sub(ctl.target)); ctl.target.lerp(T, k); s.radius += (R - s.radius) * k; s.phi += (phi - s.phi) * k; s.theta += this.speed * dt; cam.fov += (f - cam.fov) * k; cam.updateProjectionMatrix(); cam.position.setFromSpherical(s).add(ctl.target); cam.lookAt(ctl.target);
    const dx = Math.sin(s.theta), dz = Math.cos(s.theta); let ch = false; for (const [w, n] of Object.entries(FACE)) { const d = dx * n[0] + dz * n[1], cut = a.s[w] < 10, want = d > .12 ? true : d < -.12 ? false : cut; if (want !== cut) { a.s[w] = want ? CUT : FULL; ch = true; } } if (ch) a.ui.sync();
    return true; }
}
