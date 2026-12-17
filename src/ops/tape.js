// Motion tapes. A tape is a list of poses at a fixed time step: [x, y, heading, lift, reach, pose]. Plan feet, radians, 0 = +x.
export const DT = .25; const PI = Math.PI;
export const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
// polyline with rounded corners → dense points [x, y, heading, curvature] every ds
export function route(pts, r = 6, ds = .25) {
  const P = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > .05), out = [], n = P.length; if (n < 2) return out; let cur = P[0];
  const line = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) return; const h = Math.atan2(b[1] - a[1], b[0] - a[0]), m = Math.max(1, Math.round(L / ds)); for (let i = 0; i < m; i++) out.push([a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m, h, 0]); };
  for (let i = 1; i < n - 1; i++) { const A = P[i - 1], B = P[i], C = P[i + 1], l1 = Math.hypot(B[0] - A[0], B[1] - A[1]), l2 = Math.hypot(C[0] - B[0], C[1] - B[1]), h1 = Math.atan2(B[1] - A[1], B[0] - A[0]), h2 = Math.atan2(C[1] - B[1], C[0] - B[0]), t = wrap(h2 - h1); if (Math.abs(t) < .02) { line(cur, B); cur = B; continue; }
    let R = r, T = R * Math.tan(Math.abs(t) / 2); const mx = Math.min(Math.hypot(B[0] - cur[0], B[1] - cur[1]) * (i === 1 ? 1 : .98), l2 * (i === n - 2 ? 1 : .5)); if (T > mx) { T = mx; R = T / Math.tan(Math.abs(t) / 2); }
    const s = [B[0] - Math.cos(h1) * T, B[1] - Math.sin(h1) * T]; line(cur, s); const sg = Math.sign(t), c = [s[0] - Math.sin(h1) * R * sg, s[1] + Math.cos(h1) * R * sg], m = Math.max(2, Math.round(Math.abs(t) * R / ds)); for (let k = 0; k < m; k++) { const h = h1 + t * k / m; out.push([c[0] + Math.sin(h) * R * sg, c[1] - Math.cos(h) * R * sg, h, 1 / Math.max(.3, R)]); } cur = [B[0] + Math.cos(h2) * T, B[1] + Math.sin(h2) * T]; }
  line(cur, P[n - 1]); out.push([...P[n - 1], out.at(-1)?.[2] ?? 0, 0]); return out;
}
// time-parameterise dense points under speed, lateral and longitudinal limits → samples every DT
export function pace(D, { v = 5, acc = 2.2, lat = 2.4, v0 = 0, v1 = 0 }) {
  const n = D.length, V = D.map((d) => Math.min(v, d[3] ? Math.sqrt(lat / d[3]) : v)), S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]));
  V[0] = v0; V[n - 1] = v1; for (let i = 1; i < n; i++) V[i] = Math.min(V[i], Math.sqrt(V[i - 1] ** 2 + 2 * acc * (S[i] - S[i - 1]))); for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * acc * (S[i + 1] - S[i])));
  const T = [0]; for (let i = 1; i < n; i++) T.push(T[i - 1] + (S[i] - S[i - 1]) / Math.max(.25, (V[i] + V[i - 1]) / 2)); const m = Math.max(1, Math.ceil(T[n - 1] / DT)), k = T[n - 1] / (m * DT), out = []; let j = 0;
  for (let q = 1; q <= m; q++) { const t = q * DT * k; while (j < n - 2 && T[j + 1] < t) j++; const u = Math.min(1, (t - T[j]) / Math.max(1e-6, T[j + 1] - T[j])), a = D[j], b = D[j + 1]; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + wrap(b[2] - a[2]) * u, S[j] + (S[j + 1] - S[j]) * u]); } return out;
}
const ease = (t) => t * t * (3 - 2 * t);
export class Tape {
  constructor(p) { this.f = [[p[0], p[1], p[2], p[3] || 0, p[4] || 0, p[5] || 'idle']]; this.ev = []; }
  get c() { return this.f[this.f.length - 1]; }
  get sec() { return (this.f.length - 1) * DT; }
  on(fn) { this.ev.push([this.f.length - 1, fn]); return this; }
  drive(pts, o = {}) { const c = this.c, D = route([[c[0], c[1]], ...pts], o.r ?? 6); if (D.length < 2) return this; for (const p of pace(D, o)) this.f.push([p[0], p[1], o.rev ? wrap(p[2] + PI) : p[2], o.lift ?? this.c[3], this.c[4], o.pose || c[5]]); return this; }
  pivot(a, { w = .95, off = 0, pose } = {}) { const c = this.c, d = wrap(a - c[2]); if (Math.abs(d) < .01) return this; const px = c[0] + Math.cos(c[2]) * off, py = c[1] + Math.sin(c[2]) * off, n = Math.max(2, Math.ceil(Math.abs(d) / w * 1.25 / DT)); for (let i = 1; i <= n; i++) { const h = c[2] + d * ease(i / n); this.f.push([px - Math.cos(h) * off, py - Math.sin(h) * off, wrap(h), c[3], c[4], pose || c[5]]); } return this; }
  to(k, v, rate) { const c = this.c, d = v - c[k]; if (Math.abs(d) < .01) return this; const n = Math.max(2, Math.ceil(Math.abs(d) / rate * 1.2 / DT)); for (let i = 1; i <= n; i++) { const f = [...c]; f[k] = c[k] + d * ease(i / n); this.f.push(f); } return this; }
  lift(h, v = 1.35) { return this.to(3, h, v); }
  reach(e, v = .9) { return this.to(4, e, v); }
  wait(s, pose) { const c = [...this.c]; if (pose) c[5] = pose; for (let i = 0; i < Math.round(s / DT); i++) this.f.push([...c]); return this; }
}
