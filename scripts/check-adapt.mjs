// Simulates the adaptive-resolution controller on a 60 Hz display with a 30 fps cap and GPUs of different speeds.
// Run: node scripts/check-adapt.mjs
import { Adapt } from '../src/adapt.js'; import { QUALITY } from '../src/quality.js';
const VS = 1000 / 60; let fail = 0;
function run(name, gpu, { fps = 30, Q = QUALITY.performance, mobile = true, secs = 300, dev = 3 } = {}) {
  const a = new Adapt(), { levels, start } = Adapt.ladder(Q, mobile, dev); a.set(levels, start, fps); let now = 0, changes = 0, last = 0; const T = 1000 / fps, seen = new Map();
  while (now < secs * 1000) { const L = a.level, cost = gpu(L), slots = Math.max(Math.ceil(T / VS - .01), Math.ceil(cost / VS)), iv = slots * VS; now += iv; if (a.frame(now, iv)) { changes++; last = now; } seen.set(a.i, (seen.get(a.i) || 0) + iv); }
  const L = a.level, fpsOut = 1000 / Math.max(T, Math.ceil(gpu(L) / VS) * VS); return { name, final: `dpr ${L.dpr} ao ${L.ao}`, fps: +fpsOut.toFixed(1), changes, settledAt: +(last / 1000).toFixed(1) };
}
// rendering cost model: fixed part + part that scales with pixel count (390x844 css px) + ambient occlusion share
const phone = (base, perMp, ao = .3) => (L) => base + perMp * (390 * 844 * L.dpr * L.dpr / 1e6) * (1 + (L.ao ? ao : 0));
const rows = [run('fast phone (6 ms at dpr 1)', phone(2, 12)), run('mid phone (20 ms at dpr 1)', phone(6, 40)), run('slow phone (32 ms at dpr 1)', phone(8, 70)), run('very slow phone', phone(14, 120)), run('noisy mid phone', (L) => phone(6, 40)(L) * (.85 + Math.random() * .4)),
  run('desktop High, fast GPU, 60 fps', (L) => 3 + 6 * L.dpr * L.dpr, { fps: 60, Q: QUALITY.high, mobile: false, dev: 2 }), run('desktop High, 1x screen', (L) => 3 + 6 * L.dpr * L.dpr, { fps: 60, Q: QUALITY.high, mobile: false, dev: 1 }), run('desktop High, weak GPU', (L) => 6 + 14 * L.dpr * L.dpr, { fps: 60, Q: QUALITY.high, mobile: false, dev: 2 })];
console.table(rows);
const r = Object.fromEntries(rows.map((x) => [x.name, x]));
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
ok(r['fast phone (6 ms at dpr 1)'].final === 'dpr 1.5 ao 1', 'fast phone should reach full sharpness'); ok(r['fast phone (6 ms at dpr 1)'].fps >= 29.9, 'fast phone at 30 fps');
ok(r['mid phone (20 ms at dpr 1)'].fps >= 29.9, 'mid phone holds 30 fps'); ok(rows.every((x) => x.changes <= 10), 'quality changes should settle (hysteresis)');
ok(r['desktop High, fast GPU, 60 fps'].final.startsWith('dpr 1.5'), 'desktop High keeps its resolution'); ok(r['desktop High, 1x screen'].final.startsWith('dpr 1 '), 'no supersampling past a 1x screen');
// the old rule: any average interval over 22 ms with activity on lowered resolution, so a steady 30 fps cap always fell to 0.55
{ let dpr = 1, avg = 14, n = 0; for (let f = 0; f < 3000; f++) { avg += (2 * VS - avg) * .08; if (n++ > 40) { if (avg > 22 && dpr > .55) { dpr = Math.max(.55, dpr * .86); n = 0; } } } console.log(`old rule, fast phone at a steady 30 fps: dpr ${dpr}`); }
console.log(fail ? `${fail} failed` : 'ok   adaptive resolution'); process.exit(fail ? 1 : 0);
