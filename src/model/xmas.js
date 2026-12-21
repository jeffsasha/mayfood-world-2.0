// Christmas decorations: trees, wreaths, garlands and string lights. One file, one switch (`s: { xmas: 1 }` in main.js), so the season can be packed away again.
// Pieces fixed to a wall carry that wall's cut plane and disappear with it in Cutaway.
import * as THREE from 'three'; import { LITE } from '../lite.js'; import { Builder, M4, rng } from './geo.js'; import { EXT } from './solids.js'; import { patch, section } from '../materials.js'; import { LEVEL as L, W, D } from '../data/building.js'; import { TREES } from '../data/xmas.js';
const X = (x) => x - 183, Z = (y) => 92.5 - y, PI = Math.PI, UP = new THREE.Vector3(0, 1, 0), T = { value: 0 }, AMP = { value: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : .38 };
const WARM = [1, .56, .17], MIX = [[1, .04, .03], [.05, .72, .10], [1, .50, .08], [.05, .20, 1], [1, .22, .02]];
const GREENS = [[.055, .16, .065], [.07, .20, .08], [.045, .135, .06], [.09, .23, .10]], FROST = [.42, .52, .46];

const solids = (planes) => { const c = {}, S = (p) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, ...p }), { planes }); return (k) => (c[k] ||= k === 'needle' ? S({ name: k, roughness: .85 }) : k === 'glow' ? new THREE.MeshBasicMaterial({ name: k, color: new THREE.Color(3.4, 2.3, .8), clippingPlanes: [...section, ...planes] }) : S({ name: k, roughness: .32, metalness: .15 })); };
const bulbMaterial = (planes) => { const m = new THREE.MeshBasicMaterial({ name: 'bulbs', clippingPlanes: [...section, ...planes] }); m.onBeforeCompile = (s) => { s.uniforms.uT = T; s.uniforms.uAmp = AMP;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uAmp; varying float vTw;').replace('#include <project_vertex>', '#include <project_vertex>\n{ float h=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.98,78.23,37.71)))*4375.85); vTw=1.-uAmp+uAmp*sin(uT*(1.1+h*1.6)+h*40.); }');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTw;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vTw;'); }; return m; };

// a set collects solid geometry and bulbs that share one cut plane
class Decor {
  constructor(name, planes) { this.name = name; this.planes = planes; this.b = new Builder(); this.l = []; }
  bulb(x, y, z, r = .4, c = WARM) { this.l.push([x, y, z, r, c]); }
  put(geo, F, m, mat, col) { this.b.add(mat, geo, F ? F.clone().multiply(m) : m, col); }
  build(out) { const g = this.b.group(solids(this.planes), this.name); g.children.forEach((m) => { if (m.name === 'glow') m.castShadow = false; });
    if (this.l.length) { const im = new THREE.InstancedMesh(LITE ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 0), bulbMaterial(this.planes), this.l.length), c = new THREE.Color(); this.l.forEach(([x, y, z, r, k], i) => { im.setMatrixAt(i, M4(x, y, z, 0, 0, 0, r)); im.setColorAt(i, c.setRGB(k[0] * 3, k[1] * 3, k[2] * 3)); }); im.name = 'bulbs'; im.frustumCulled = false; g.add(im); }
    out.add(g); }
}
const RED = [.55, .02, .03], GOLD = [.85, .52, .12], WHITE = [.86, .86, .84], tuftGeo = new THREE.ConeGeometry(1, 1, 4, 1, true).translate(0, .5, 0), ball = new THREE.IcosahedronGeometry(1, 1);
const tuft = (s, F, p, d, len, w, col) => s.put(tuftGeo, F, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(w, len, w)), 'needle', col);
const pick = (r, frost = .1) => (r() < frost ? FROST : GREENS[(r() * 4) | 0]);
const starShape = () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, q = i % 2 ? .42 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false }).translate(0, 0, -.11); };

function tree(s, [x, y, e, H, R, seed], base) { // base = height the lowest boughs hang at
  const r = rng(seed), cx = X(x), cz = Z(y), h = H - base, big = Math.sqrt(R / 4.6), rows = Math.round((LITE ? 24 : 34) + h * .5), tiers = 9, gap = LITE ? .056 : .042;
  const rad = (f) => R * (1 - f) ** .8 * (.84 + .2 * (1 - (f * tiers) % 1));
  s.put(new THREE.CylinderGeometry(R * .06, R * .08, base + h * .3, 8), null, M4(cx, e + (base + h * .3) / 2, cz), 'gloss', [.10, .055, .03]); s.put(new THREE.ConeGeometry(R * .66, h * .9, 14), null, M4(cx, e + base + h * .47, cz), 'needle', [.02, .055, .025]);
  for (let i = 0; i < rows; i++) { const f = i / rows, q = rad(f), n = Math.max(5, Math.round(q / (R * gap) * (1 - f * .25))), len = R * (.3 - .15 * f); for (let j = 0; j < n; j++) { const a = (j + r() * .7 + (i % 2) * .5) / n * 2 * PI, k = q - len * (.8 + r() * .25); tuft(s, null, new THREE.Vector3(cx + Math.cos(a) * k, e + base + h * (f + r() * .02), cz + Math.sin(a) * k), new THREE.Vector3(Math.cos(a), -.45 + r() * .4 + f * .75, Math.sin(a)), len * (.9 + r() * .3), len * .23, pick(r, .07)); } }
  const turns = 7, n = Math.round(R * 34); for (let i = 0; i < n; i++) { const f = 1 - Math.sqrt(1 - i / n * .97), a = f * turns * 2 * PI + i * .02, q = rad(f) * 1.0 + .06; s.bulb(cx + Math.cos(a) * q, e + base + h * f, cz + Math.sin(a) * q, .13 * big + R * .009, i % 2 ? WARM : MIX[(r() * 5) | 0]); }
  const m = Math.round(24 + R * 5); for (let i = 0; i < m; i++) { const f = (1 - Math.sqrt(1 - (i + .5) / m)) * .94, a = i * 2.39996, q = rad(f) * .99, o = R * (.062 - .02 * f); s.put(ball, null, M4(cx + Math.cos(a) * q, e + base + h * f - o, cz + Math.sin(a) * q, 0, 0, 0, o), 'gloss', [RED, GOLD, WHITE, RED][i % 4]); }
  s.put(starShape(), null, M4(cx, e + H + R * .1, cz, 0, -.55, 0, R * .2), 'glow'); }

function gifts(s, x, y, e, list) { for (const [dx, dy, w, h, c, t, a] of list) { const F = M4(X(x + dx), e, Z(y + dy), 0, a), bx = (u, v, q, m, col) => s.put(new THREE.BoxGeometry(u, v, q), F, M4(0, m, 0), 'gloss', col); bx(w, h, w, h / 2, c); bx(w * .16, h + .04, w + .05, h / 2, t); bx(w + .05, h + .04, w * .16, h / 2, t); for (const k of [-1, 1]) s.put(new THREE.TorusGeometry(w * .15, w * .045, 5, 10), F, M4(k * w * .14, h + w * .1, 0, 0, 0, k * .5), 'gloss', t); } }
function bow(s, F, y, z, k) { for (const q of [-1, 1]) { s.put(ball, F, M4(q * k * .62, y + k * .12, z, 0, 0, q * .35, [k * .62, k * .36, k * .2]), 'gloss', RED); s.put(new THREE.BoxGeometry(k * .3, k * 1.5, k * .1), F, M4(q * k * .36, y - k * .85, z, 0, 0, q * .3), 'gloss', RED); } s.put(ball, F, M4(0, y, z + k * .1, 0, 0, 0, k * .24), 'gloss', GOLD); }
function wreath(s, F, R, seed) { // local frame: x along the wall, y up, z out from it
  const r = rng(seed), n = 46, c = new THREE.Vector3(); s.put(new THREE.TorusGeometry(R * .8, R * .13, 6, 22), F, M4(0, 0, R * .12), 'needle', [.03, .08, .035]);
  for (let i = 0; i < n * 2; i++) { const a = i / n * PI + r() * .1, o = i % 2 ? 1 : -.55; tuft(s, F, new THREE.Vector3(Math.cos(a) * R * .8, Math.sin(a) * R * .8, R * .14), new THREE.Vector3(Math.cos(a) * o - Math.sin(a) * .8, Math.sin(a) * o + Math.cos(a) * .8, .5), R * .34, R * .075, pick(r)); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + .2; c.set(Math.cos(a) * R * .8, Math.sin(a) * R * .8, R * .34); if (i % 3) { c.applyMatrix4(F); s.bulb(c.x, c.y, c.z, R * .055); } else s.put(ball, F, M4(c.x, c.y, c.z, 0, 0, 0, R * .1), 'gloss', i % 2 ? GOLD : RED); } bow(s, F, -R * .78, R * .42, R * .42); }
function garland(s, F, len, spans, sag, seed, k = 1) { const r = rng(seed), v = new THREE.Vector3(), at = (t) => { const u = t * spans % 1; return -sag * 4 * u * (1 - u); }, n = Math.round(len * 2.6); for (let i = 0; i <= n; i++) { const t = i / n, a = r() * 2 * PI; tuft(s, F, new THREE.Vector3(t * len, at(t), .1), new THREE.Vector3(r() < .5 ? -.6 : .6, Math.sin(a), Math.cos(a) * .8 + .3), .85 * k, .2 * k, pick(r, .06)); if (i % 4 === 2) { v.set(t * len, at(t), .5 * k).applyMatrix4(F); s.bulb(v.x, v.y, v.z, .16 * k); } } for (let i = 0; i <= spans; i++) bow(s, F.clone().multiply(M4(i / spans * len, .1, .35 * k)), 0, 0, .62 * k); }
function cane(s, x, y, e, h, a) { const F = M4(X(x), e, Z(y), 0, a), q = h * .17, P = []; for (let i = 0; i <= 8; i++) P.push([0, (h - q) * i / 8]); for (let i = 1; i <= 7; i++) { const t = PI - i / 7 * PI * 1.05; P.push([q + Math.cos(t) * q, h - q + Math.sin(t) * q]); }
  for (let i = 0; i < P.length - 1; i++) { const [a0, b0] = P[i], [a1, b1] = P[i + 1], l = Math.hypot(a1 - a0, b1 - b0); s.put(new THREE.CylinderGeometry(h * .035, h * .035, l * 1.06, 8), F, M4((a0 + a1) / 2, (b0 + b1) / 2, 0, 0, 0, -Math.atan2(a1 - a0, b1 - b0)), 'gloss', i % 2 ? WHITE : RED); } }
function banner(planes) { const c = document.createElement('canvas'); c.width = 1024; c.height = 288; const g = c.getContext('2d'); g.fillStyle = '#8f1218'; g.fillRect(0, 0, 1024, 288); g.strokeStyle = '#e2bd6a'; g.lineWidth = 8; g.strokeRect(18, 18, 988, 252); g.fillStyle = '#fff6e4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 700 124px Georgia, "Times New Roman", serif'; g.fillText('Merry Christmas', 512, 150, 930);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(22, 6.2), patch(new THREE.MeshStandardMaterial({ name: 'banner', map: t, roughness: .8 }), { planes })); m.position.set(X(144), 20.4, Z(-.35)); m.receiveShadow = true; return m; }

export function createXmas(cuts) {
  const g = new THREE.Group(); g.name = 'christmas'; const S = (k) => new Decor(k, k === 'site' ? [] : [cuts[k]]), site = S('site'), front = S('front'), rear = S('rear'), west = S('side1'), east = S('side9'), inside = S('interior');
  const on = { front: (a, d, e) => M4(X(a), e, Z(-d)), rear: (a, d, e) => M4(X(a), e, Z(D + d), 0, PI), side1: (a, d, e) => M4(X(-d), e, Z(a), 0, -PI / 2), side9: (a, d, e) => M4(X(W + d), e, Z(a), 0, PI / 2) }, v = new THREE.Vector3();
  // trees
  tree(site, TREES.street, 3.4); tree(site, TREES.market, 2); tree(site, TREES.reception, .9); tree(site, TREES.staging, 1.7);
  gifts(site, 155, 12, 0, [[-3, -3.2, 1.7, 1.5, RED, GOLD, .3], [-.6, -4, 1.3, 1.1, WHITE, RED, .9], [2.6, -3.4, 1.9, 1.2, [.05, .22, .10], GOLD, .1], [3.9, -.8, 1.4, 1.7, GOLD, RED, .5], [-4, .4, 1.5, 1, [.08, .14, .34], WHITE, 1.1]]); gifts(site, 142, 130.9, 0, [[-2.6, 2.4, 1.6, 1.3, RED, GOLD, .4], [.4, 3.4, 1.4, 1.1, [.05, .22, .10], WHITE, 1], [2.7, 2, 1.7, 1.5, WHITE, RED, .2], [-3.2, -.8, 1.3, 1, GOLD, RED, .7]]); gifts(site, 168, -49, -3.55, [[-3.4, 2.6, 2.4, 2, RED, GOLD, .3], [3.6, 2.4, 2.2, 1.7, WHITE, RED, .8], [-4, -2, 2, 1.6, GOLD, RED, .6], [3.4, -2.6, 2.6, 2.1, [.05, .22, .10], GOLD, .2]]);
  for (const [x, y, a] of [[104.6, -12.6, 0], [110.4, -12.6, PI], [215.6, -13, 0], [220.6, -13, PI], [153, -49, 0], [183, -49, PI]]) cane(site, x, y, -3.6, 9, a);
  // roofline lights, following the parapet steps
  for (const [k, s, len] of [['front', front, W], ['side1', west, D], ['side9', east, D], ['rear', rear, W]]) { const slots = EXT[k].o.filter((o) => o[4] === 'slot'); for (let a = 1.5; a < len; a += 3.6) { const low = slots.some((o) => a > o[0] && a < o[1]), e = (k === 'rear' && a > 27 && a < 339 ? L.roofRear : low ? L.slotTop : L.parapet) + .8; v.set(0, 0, 0).applyMatrix4(on[k](a, .1, e)); s.bulb(v.x, v.y, v.z, .5); } }
  // street front: wreaths on the entrance portals and corner frames, garlands along the canopies, banner between the portals
  wreath(front, on.front(122.5, .55, 18.6), 3.5, 11); wreath(front, on.front(183, .55, 18.6), 4.2, 12); for (const x of [9.6, 356.4]) wreath(front, on.front(x, .5, 19.8), 3.6, 13); for (const [k, s] of [['side1', west], ['side9', east]]) wreath(s, on[k](25.8, .5, 19.8), 3.6, 14);
  garland(front, on.front(112.6, 4.6, 11.9), 19.8, 3, 1.1, 21, 1.15); garland(front, on.front(162.6, 4.6, 11.9), 40.8, 6, 1.1, 22, 1.15);
  // truck court side: wreaths between the docks and lights along the canopy edge; swags inside above the doors
  for (const x of [40, 66, 92, 261, 287, 313, 339]) wreath(rear, on.rear(x, .55, 20.5), 2.7, 15 + x); for (const [a, z] of [[6, 106], [129, 359]]) for (let x = a; x <= z; x += 2.6) rear.bulb(X(x), 12, Z(D + 5.5), .24);
  const swag = (s, p, q, e, n, sag, step, r, c) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.round(l / step); for (let i = 0; i <= m; i++) { const t = i / m, u = t * n % 1; s.bulb(X(p[0] + (q[0] - p[0]) * t), e - sag * 4 * u * (1 - u), Z(p[1] + (q[1] - p[1]) * t), r, c ? MIX[i % 5] : WARM); } };
  swag(rear, [3, 183.4], [129, 183.4], 18, 9, 1.6, 2.6, .36, 1); swag(rear, [238, 183.2], [363, 183.2], 18, 9, 1.6, 2.6, .36, 1);
  swag(inside, [131.9, 4], [131.9, 123], 17, 8, 1.8, 2.6, .34, 1); swag(inside, [133, 124.1], [233, 124.1], 17, 7, 1.8, 2.6, .34, 1); swag(inside, [234.4, 4], [234.4, 123], 17, 8, 1.8, 2.6, .34, 1);
  for (const s of [site, front, rear, west, east, inside]) s.build(g); front.planes.length && g.getObjectByName('front').add(banner(front.planes));
  g.userData.step = (dt) => { T.value += dt; }; return g;
}
