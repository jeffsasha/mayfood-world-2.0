// Tractor-trailer motion. Both units follow the no-slip rule, so backing into a dock is the exact reverse of pulling out of it.
import { route, pace, wrap, DT } from './tape.js';
export const RIG = { hitch: 7.6, pin: 23.5, L: 43.1 }; // hitch behind tractor origin; pin ahead of trailer centre; kingpin to trailer axles
export const DOCK_Y = 185, TRAILER_Y = 213.5, HITCH_Y = TRAILER_Y + RIG.pin, LANE = 284, PI = Math.PI;
// hitch path → [[tx, ty, th, rx, ry, rh, s]] where t = tractor origin, r = trailer centre
export function follow(D, th0) { let h = th0 ?? D[0][2], out = []; for (let i = 0; i < D.length; i++) { const [x, y, a] = D[i]; if (i) { const ds = Math.hypot(x - D[i - 1][0], y - D[i - 1][1]); h += Math.sin(wrap(a - h)) / RIG.L * ds; } out.push([x + Math.cos(a) * RIG.hitch, y + Math.sin(a) * RIG.hitch, a, x - Math.cos(h) * RIG.pin, y - Math.sin(h) * RIG.pin, h]); } return out; }
const smoothTurn = (D) => { // ease curvature in and out so the steering does not snap
  const w = 22, n = D.length, H = []; let acc = [D[0][2]]; for (let i = 1; i < n; i++) acc.push(acc[i - 1] + wrap(D[i][2] - D[i - 1][2])); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -w; k <= w; k++) { s += acc[Math.max(0, Math.min(n - 1, i + k))]; c++; } H.push(s / c); }
  const out = [[...D[0]]]; out[0][2] = H[0]; for (let i = 1; i < n; i++) { const ds = Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]), p = out[i - 1]; out.push([p[0] + Math.cos((H[i] + H[i - 1]) / 2) * ds, p[1] + Math.sin((H[i] + H[i - 1]) / 2) * ds, H[i], D[i][3]]); } return out; };
const path = (pts, r) => smoothTurn(route(pts, r, .5));
export function pullOut(xd, dir, run) { return path([[xd, HITCH_Y], [xd, LANE], [xd + dir * (34 + run), LANE]], 34); }
// paced sequence of rig poses: each frame = [tractor x,y,h, trailer x,y,h]
const take = (D, R, o) => { const out = []; for (const q of pace(D, o)) { const s = q[3]; let j = o._j || 0; while (j < D.length - 2 && o.S[j + 1] < s) j++; o._j = j; const u = Math.min(1, Math.max(0, (s - o.S[j]) / Math.max(1e-6, o.S[j + 1] - o.S[j]))), a = R[j], b = R[j + 1]; out.push(a.map((v, k) => (k === 2 || k === 5 ? v + wrap(b[k] - v) * u : v + (b[k] - v) * u))); } return out; };
const cum = (D) => { const S = [0]; for (let i = 1; i < D.length; i++) S.push(S[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1])); return S; };
const limited = (D, f) => D.map((d) => { const v = f(d[0], d[1]); return [d[0], d[1], d[2], Math.max(d[3], 2.4 / (v * v))]; }); // speed zones expressed as curvature limits
// Trailers use the back entrance only: down the side road from the north, through the rear gate, and out the same way. IN and OUT are the two gate lanes, SB and NB the two sides of the road; WIDE is the swing out before the right turn in.
export const FAR = 1080, SB = 530.5, NB = 543.5, WIDE = 538, IN = 262, OUT = 240;
const zone = (x, y) => (y > 360 ? 38 : x > 505 ? 14 : x > 400 ? 12 : 9.5);
export function arrival(xd, run = Math.min(84, xd - 3)) {
  const back = pullOut(xd, -1, run), Rb = follow(back, PI / 2), end = back.at(-1), res = wrap(Rb.at(-1)[5]);
  const D = path([[SB, FAR], [SB, 430], [WIDE, 372], [WIDE, IN], [452, IN], [400, LANE], [end[0], LANE]], 42), fix = [end[0] - D.at(-1)[0], end[1] - D.at(-1)[1]], S = cum(D), LN = S.at(-1); D.forEach((d, i) => { const k = Math.max(0, (S[i] - LN + 160) / 160); d[0] += fix[0] * k; d[1] += fix[1] * k; }); // land exactly on the set-up point
  const F = follow(D, -PI / 2); F.forEach((f, i) => { const k = Math.max(0, (S[i] - LN + 170) / 170), h = f[5] + (res - wrap(F.at(-1)[5])) * 0; f[5] = h; const a = wrap(f[5]) + (i === F.length - 1 ? 0 : 0); f._k = k; void a; }); const d0 = wrap(res - F.at(-1)[5]); F.forEach((f) => { const hx = f[0] - Math.cos(f[2]) * RIG.hitch, hy = f[1] - Math.sin(f[2]) * RIG.hitch; f[5] += d0 * f._k ** 1.3; f[3] = hx - Math.cos(f[5]) * RIG.pin; f[4] = hy - Math.sin(f[5]) * RIG.pin; delete f._k; });
  const Dz = limited(D, zone), A = take(Dz, F, { v: 38, acc: 2.6, lat: 2.4, v0: 37, S: cum(D) }), rb = [...back].reverse(), Rr = [...Rb].reverse(), bk = take(rb.map((d) => [d[0], d[1], d[2], 0]), Rr, { v: 3.9, acc: 1.1, S: cum(rb) }), rest = Array.from({ length: 10 }, () => [...F.at(-1)]);
  return { f: [...A, ...rest, ...bk], back: A.length + rest.length };
}
export function departure(xd) { const a = pullOut(xd, 1, 10), e = a.at(-1), D0 = path([[e[0], e[1]], [392, LANE], [452, OUT], [NB, OUT], [NB, FAR]], 40); D0.forEach((d) => { d[1] += 0; }); const D = [...a, ...D0.slice(1)], F = follow(D, PI / 2); return { f: take(limited(D, (x, y) => (Math.abs(x - xd) < 60 && y > 225 ? 6.5 : zone(x, y))), F, { v: 38, acc: 1.9, lat: 2.4, v1: 37, S: cum(D) }) }; }
export const quad = (x, y, h, f, b, w) => { const c = Math.cos(h), s = Math.sin(h); return [[f, w], [f, -w], [-b, -w], [-b, w]].map(([u, v]) => [x + c * u - s * v, y + s * u + c * v]); };
export const rigQuads = (f, m = 0) => [quad(f[0], f[1], f[2], 13 + m, 11 + m, 4.1 + m), quad(f[3], f[4], f[5], 26.5 + m, 26.6 + m, 4.35 + m)];
export const hits = (A, B) => { for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], ny = a[0] - b[0], pr = (R) => { let lo = 1e9, hi = -1e9; for (const p of R) { const d = p[0] * nx + p[1] * ny; lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; }, [l1, h1] = pr(P), [l2, h2] = pr(Q); if (h1 < l2 || h2 < l1) return false; } return true; };
export const docked = (xd, t = true) => [xd, HITCH_Y + RIG.hitch, PI / 2, xd, TRAILER_Y, PI / 2, t];
